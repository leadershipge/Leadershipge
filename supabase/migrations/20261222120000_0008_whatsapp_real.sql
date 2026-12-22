-- Leadership Las Américas · 0008: WhatsApp real (wa-webhook y wa-cron).
-- 1) wa_entrantes: cada mensaje que llega de Meta, una sola vez (Meta reintenta: la llave es su id, wamid).
--    También da la ventana de 24 h: si la persona escribió hace menos de 24 h, se le responde sin plantilla.
-- 2) wa_envios: cada mensaje del portal que sale por WhatsApp, una sola vez (llave: id del mensaje en docs),
--    con el id de Meta y su estado de entrega (enviado, entregado, leído, error).
-- 3) wa_sesiones: el paso en que va cada conversación del asistente (crear evento, registrar gasto…).
-- 4) ajustes.whatsapp: interruptor general (apagado) y lista de números del piloto.
-- 5) bucket mesa: también recibe documentos (diapositivas, PDF) que llegan por WhatsApp, hasta 50 MB.
-- Solo el servidor (rol de servicio) escribe en estas tablas; la administración puede leerlas.

create table if not exists public.wa_entrantes (
  wamid     text primary key,
  de        text not null,
  nombre    text,
  tipo      text not null,
  contenido jsonb not null default '{}'::jsonb,
  recibido  timestamptz not null default now(),
  procesado timestamptz,
  nota      text
);
create index if not exists wa_entrantes_de on public.wa_entrantes (de, recibido desc);

create table if not exists public.wa_envios (
  msg_id     text primary key,
  para       text not null,
  plantilla  text,
  wamid      text,
  estado     text not null default 'enviando',
  error      text,
  creado     timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index if not exists wa_envios_wamid on public.wa_envios (wamid);

create table if not exists public.wa_sesiones (
  conv  text primary key,
  ses   jsonb not null default '{}'::jsonb,
  actualizado timestamptz not null default now()
);

alter table public.wa_entrantes enable row level security;
alter table public.wa_envios    enable row level security;
alter table public.wa_sesiones  enable row level security;

drop policy if exists wa_entrantes_admin on public.wa_entrantes;
drop policy if exists wa_envios_admin    on public.wa_envios;
create policy wa_entrantes_admin on public.wa_entrantes for select to authenticated using (privado.es_admin());
create policy wa_envios_admin    on public.wa_envios    for select to authenticated using (privado.es_admin());
grant select on public.wa_entrantes, public.wa_envios to authenticated;
-- wa_sesiones: sin políticas, nadie la lee desde el navegador

-- Apagado hasta que Hernán dé el visto bueno. solo_numeros: si tiene números, solo esos usan el asistente.
insert into public.ajustes (clave, valor, publico) values
 ('whatsapp', '{"envio_real":false,"solo_numeros":[]}', false)
on conflict (clave) do nothing;
-- ajustes.whatsapp lleva celulares de varias mesas: solo la administración lo lee (los demás ajustes siguen igual)
-- (dos políticas: el visitante sin sesión no puede llamar a privado.es_admin)
drop policy if exists ajustes_leer on public.ajustes;
drop policy if exists ajustes_leer_anon on public.ajustes;
create policy ajustes_leer_anon on public.ajustes for select to anon using (publico);
create policy ajustes_leer on public.ajustes for select to authenticated
  using (publico or clave <> 'whatsapp' or privado.es_admin());

update storage.buckets
   set file_size_limit = 50 * 1024 * 1024,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf','video/mp4',
         'application/vnd.openxmlformats-officedocument.presentationml.presentation','application/vnd.ms-powerpoint',
         'application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword']
 where id = 'mesa';
