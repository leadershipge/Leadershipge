-- Leadership Las Américas · esquema base (fase 1)
-- Aplicado el 16 dic 2026 en el proyecto de Leadership (Supabase).
-- Paso 1 de la migración: una tabla de documentos con la misma forma que la base del prototipo
-- (colección + id + datos JSON), con seguridad por mesa. Así el portal funciona sin reescribirlo.
-- Paso 2 (después del piloto): pasar las colecciones grandes (eventos, tareas, registros, gastos) a tablas propias.

create table if not exists public.mesas_miembros (
  mesa_id   text not null,
  user_id   uuid not null references auth.users(id) on delete cascade,
  rol       text not null check (rol in ('royal','capitan_mesa','capitan_comite','delegado','orador')),
  comite    text,
  creado    timestamptz not null default now(),
  primary key (mesa_id, user_id, rol)
);

create table if not exists public.docs (
  col         text not null,
  id          text not null,
  mesa_id     text,                -- null = dato global (catálogos, banco nacional de oradores)
  data        jsonb not null default '{}'::jsonb,
  actualizado timestamptz not null default now(),
  actualizado_por uuid default auth.uid(),
  primary key (col, id)
);
create index if not exists docs_mesa_col on public.docs (mesa_id, col);

-- ¿El usuario es ROYAL (ve todas las mesas)?
create or replace function public.es_royal() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from mesas_miembros where user_id = auth.uid() and rol = 'royal');
$$;

-- ¿El usuario pertenece a esta mesa?
create or replace function public.en_mesa(m text) returns boolean
language sql stable security definer set search_path = public as $$
  select m is not null and exists (select 1 from mesas_miembros where user_id = auth.uid() and mesa_id = m);
$$;

alter table public.docs enable row level security;
alter table public.mesas_miembros enable row level security;

create policy docs_leer on public.docs for select to authenticated
  using (mesa_id is null or public.es_royal() or public.en_mesa(mesa_id));
create policy docs_crear on public.docs for insert to authenticated
  with check (public.es_royal() or public.en_mesa(mesa_id));
create policy docs_editar on public.docs for update to authenticated
  using (public.es_royal() or public.en_mesa(mesa_id))
  with check (public.es_royal() or public.en_mesa(mesa_id));
create policy docs_borrar on public.docs for delete to authenticated
  using (public.es_royal() or public.en_mesa(mesa_id));

create policy miembros_leer on public.mesas_miembros for select to authenticated
  using (user_id = auth.uid() or public.es_royal() or public.en_mesa(mesa_id));
-- El alta de miembros la hace ROYAL o una función del servidor (no el navegador).
create policy miembros_royal on public.mesas_miembros for all to authenticated
  using (public.es_royal()) with check (public.es_royal());

-- Datos privados que nunca deben llegar al navegador de otra mesa:
-- calificaciones de oradores solo para el comité de Oradores de la mesa y ROYAL.
create policy docs_calif_restringe on public.docs as restrictive for select to authenticated
  using (col <> 'calificaciones' or public.es_royal() or exists (
    select 1 from mesas_miembros mm where mm.user_id = auth.uid() and mm.mesa_id = docs.mesa_id
      and (mm.rol = 'capitan_mesa' or mm.comite = 'Oradores')));

-- Tiempo real para que el portal y el asistente se vean al instante
alter publication supabase_realtime add table public.docs;

-- Las funciones de apoyo no se llaman desde afuera
revoke execute on function public.es_royal() from public, anon;
revoke execute on function public.en_mesa(text) from public, anon;
grant execute on function public.es_royal() to authenticated;
grant execute on function public.en_mesa(text) to authenticated;
