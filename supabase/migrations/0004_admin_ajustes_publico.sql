-- Leadership Las Américas · 0004: administradores, ajustes configurables, permisos y vía pública.
-- 1) admins: el equipo que administra la plataforma (crea usuarios, cambia ajustes). Ve todo, como ROYAL.
-- 2) ajustes: entrada (login), páginas públicas y permisos, editables desde el módulo #admin.
-- 3) permisos configurables: quién crea/edita/borra oradores del banco nacional y quién ve calificaciones.
-- 4) publicos: copia limpia (sin datos personales) de eventos y mesas para la cartelera y los links de WhatsApp.
-- 5) publico_enviar(): lo único que un visitante sin sesión puede escribir (encuesta y registro de orador).
-- 6) mi_acceso(): con qué mesas y roles entra la persona, para abrirle directo su portal.

-- ---------- 1) administradores ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  creado  timestamptz not null default now()
);
alter table public.admins enable row level security;

create or replace function privado.es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;
-- ROYAL ve todas las mesas; el admin también (misma función, así todas las políticas existentes lo incluyen)
create or replace function privado.es_royal() returns boolean
language sql stable security definer set search_path = public as $$
  select privado.es_admin() or exists (select 1 from mesas_miembros where user_id = auth.uid() and rol = 'royal');
$$;

create policy admins_leer on public.admins for select to authenticated
  using (user_id = auth.uid() or privado.es_admin());
create policy admins_admin on public.admins for all to authenticated
  using (privado.es_admin()) with check (privado.es_admin());
grant select, insert, update, delete on public.admins to authenticated;

-- La persona del portal (personas.id) con la que entra cada usuario en esa mesa
alter table public.mesas_miembros add column if not exists persona_id text;

-- ---------- 2) ajustes ----------
create table if not exists public.ajustes (
  clave   text primary key,
  valor   jsonb not null default '{}'::jsonb,
  publico boolean not null default false,          -- true: lo puede leer un visitante sin sesión
  actualizado timestamptz not null default now(),
  actualizado_por uuid default auth.uid()
);
alter table public.ajustes enable row level security;
create policy ajustes_leer on public.ajustes for select to anon, authenticated
  using (publico or auth.uid() is not null);
create policy ajustes_admin on public.ajustes for all to authenticated
  using (privado.es_admin()) with check (privado.es_admin());
grant select on public.ajustes to anon, authenticated;
grant insert, update, delete on public.ajustes to authenticated;

insert into public.ajustes (clave, valor, publico) values
 ('entrada', '{"correo_clave":true,"correo_enlace":false,"whatsapp":false,"demo_sin_sesion":true,"mostrar_demo":false}', true),
 ('publico', '{"cartelera":true,"pagina_evento":true,"encuesta":true,"registro_orador":true,"asistente_publico":true}', true),
 ('permisos', '{
   "oradores_crear":["royal","capitan_mesa","comite:Oradores"],
   "oradores_editar":["royal","capitan_mesa","comite:Oradores"],
   "oradores_borrar":["royal"],
   "calificaciones_ver":["royal","capitan_mesa","comite:Oradores"],
   "publicar_eventos":["royal","capitan_mesa","capitan_comite","delegado"]
 }', false)
on conflict (clave) do nothing;

create or replace function privado.ajuste_bool(k text, c text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (valor->>c)::boolean from ajustes where clave = k), false);
$$;

-- ¿El usuario tiene permiso para esta acción? (en la mesa m, o en cualquiera si m es null)
-- Cada permiso es una lista de: royal, capitan_mesa, capitan_comite, delegado, orador o comite:<Nombre>. El admin siempre puede.
create or replace function privado.puede(accion text, m text default null) returns boolean
language sql stable security definer set search_path = public as $$
  select privado.es_admin() or exists (
    select 1 from mesas_miembros mm
      join ajustes a on a.clave = 'permisos'
      cross join lateral jsonb_array_elements_text(coalesce(a.valor->accion, '[]'::jsonb)) p(x)
    where mm.user_id = auth.uid()
      and (m is null or mm.mesa_id = m or mm.rol = 'royal')
      and (p.x = mm.rol or (mm.comite is not null and p.x = 'comite:' || mm.comite)));
$$;

grant usage on schema privado to anon;
revoke execute on function privado.es_admin() from public;
revoke execute on function privado.puede(text, text) from public;
revoke execute on function privado.ajuste_bool(text, text) from public;
grant execute on function privado.es_admin() to authenticated;
grant execute on function privado.puede(text, text) to authenticated;
grant execute on function privado.ajuste_bool(text, text) to anon, authenticated;

-- ---------- 3) permisos configurables ----------
-- Banco nacional de oradores (global, mesa_id null): según la lista de permisos
create policy docs_oradores_crear on public.docs for insert to authenticated
  with check (col = 'oradores' and mesa_id is null and privado.puede('oradores_crear'));
create policy docs_oradores_editar on public.docs for update to authenticated
  using (col = 'oradores' and mesa_id is null and privado.puede('oradores_editar'))
  with check (col = 'oradores' and mesa_id is null and privado.puede('oradores_editar'));
create policy docs_oradores_borrar on public.docs for delete to authenticated
  using (col = 'oradores' and mesa_id is null and privado.puede('oradores_borrar'));

-- Calificaciones de oradores: quién las ve sale de la lista de permisos (antes fijo en el código)
drop policy if exists docs_calif_restringe on public.docs;
create policy docs_calif_restringe on public.docs as restrictive for select to authenticated
  using (col <> 'calificaciones' or privado.puede('calificaciones_ver', mesa_id));

-- ---------- 4) copia pública ----------
create table if not exists public.publicos (
  col     text not null check (col in ('eventos','mesas')),
  id      text not null,
  mesa_id text not null,
  data    jsonb not null default '{}'::jsonb,
  actualizado timestamptz not null default now(),
  primary key (col, id)
);
alter table public.publicos enable row level security;

-- Solo pasan los campos de esta lista, aunque el navegador mande más (defensa en el servidor)
create or replace function privado.publicos_limpiar() returns trigger
language plpgsql set search_path = public as $$
declare permitidos text[];
begin
  if new.col = 'eventos' then
    permitidos := array['id','mesaId','nombre','tipo','fecha','hora','horaInicio','horaApertura','lugar','direccion','piso',
      'lugarCiudad','formato','orador','oradorConfirmado','entradas','moneda','precio','modo','cupo','cupos','capacidad',
      'estado','flyerPub','_publico','_venta'];
  else
    permitidos := array['id','nombre','ciudad','pais','moneda','intransferible','segmento','tipo','_publico'];
  end if;
  new.data := coalesce((select jsonb_object_agg(k, v) from jsonb_each(new.data) e(k, v) where k = any(permitidos)), '{}'::jsonb);
  new.actualizado := now();
  return new;
end $$;
create trigger publicos_limpiar before insert or update on public.publicos
  for each row execute function privado.publicos_limpiar();

create policy publicos_leer on public.publicos for select to anon, authenticated
  using (privado.ajuste_bool('publico','cartelera') or privado.ajuste_bool('publico','pagina_evento')
      or privado.ajuste_bool('publico','encuesta') or privado.ajuste_bool('publico','asistente_publico'));
create policy publicos_crear on public.publicos for insert to authenticated
  with check (privado.puede('publicar_eventos', mesa_id));
create policy publicos_editar on public.publicos for update to authenticated
  using (privado.puede('publicar_eventos', mesa_id)) with check (privado.puede('publicar_eventos', mesa_id));
create policy publicos_borrar on public.publicos for delete to authenticated
  using (privado.puede('publicar_eventos', mesa_id));
grant select on public.publicos to anon, authenticated;
grant insert, update, delete on public.publicos to authenticated;
alter publication supabase_realtime add table public.publicos;

-- ---------- 5) lo que puede escribir un visitante sin sesión ----------
create or replace function public.publico_enviar(p_col text, p_id text, p_data jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare ev public.publicos;
begin
  if p_id is null or length(p_id) > 80 or p_data is null or jsonb_typeof(p_data) <> 'object' or pg_column_size(p_data) > 300000 then
    raise exception 'Datos no válidos';
  end if;
  if p_col = 'encuestas' then
    if not privado.ajuste_bool('publico','encuesta') then raise exception 'La encuesta no está disponible'; end if;
    select * into ev from public.publicos where col = 'eventos' and id = p_data->>'eventoId';
    if not found then raise exception 'Evento no encontrado'; end if;
    insert into public.docs (col, id, mesa_id, data, actualizado_por)
      values ('encuestas', p_id, ev.mesa_id, p_data || jsonb_build_object('mesaId', ev.mesa_id, 'origen', 'publico'), null)
      on conflict (col, id) do nothing;
  elsif p_col = 'oradores' then
    if not privado.ajuste_bool('publico','registro_orador') then raise exception 'El registro de oradores no está disponible'; end if;
    insert into public.docs (col, id, mesa_id, data, actualizado_por)
      values ('oradores', p_id, null, p_data || jsonb_build_object('origen', 'registro-publico', 'pendiente', true), null)
      on conflict (col, id) do nothing;
  else
    raise exception 'No permitido';
  end if;
end $$;
revoke execute on function public.publico_enviar(text, text, jsonb) from public;
grant execute on function public.publico_enviar(text, text, jsonb) to anon, authenticated;

-- ---------- 6) con qué entra la persona ----------
create or replace function public.mi_acceso() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'admin', privado.es_admin(),
    'miembros', coalesce((select jsonb_agg(jsonb_build_object('mesa_id', mesa_id, 'rol', rol, 'comite', comite, 'persona_id', persona_id) order by mesa_id)
                          from mesas_miembros where user_id = auth.uid()), '[]'::jsonb));
$$;
revoke execute on function public.mi_acceso() from public, anon;
grant execute on function public.mi_acceso() to authenticated;
