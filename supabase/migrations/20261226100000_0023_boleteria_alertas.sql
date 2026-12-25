-- 0023 · Boletería: alertas por correo y ayuda por WhatsApp
-- Cada 2 minutos la Edge Function boletas-alertas pide las alertas nuevas y manda un correo por cada una al equipo.
-- Una alerta es un caso que alguien tiene que resolver: lo mismo que «Por resolver» del panel, más los mensajes de
-- compradores sin responder y las solicitudes de ayuda que el asistente de WhatsApp pasa al equipo.
-- La clave de cada alerta lleva lo que la hace distinta: si el caso cambia (por ejemplo, entra otro abono), vuelve a avisar.

create table public.bol_alertas (
  clave     text primary key,
  evento_id text,
  tipo      text not null,               -- archivo, cupos, revisar, pago, mensaje, clave, falla, ayuda
  titulo    text not null,
  detalle   text,
  creado    timestamptz not null default now(),
  enviado   timestamptz,
  intentos  integer not null default 0,
  error     text
);
create index bol_alertas_pendientes on public.bol_alertas (creado) where enviado is null;
alter table public.bol_alertas enable row level security;
revoke all on public.bol_alertas from public, anon, authenticated;

create function privado.bol_cop(v bigint) returns text language sql immutable set search_path = '' as $$
  select '$' || replace(to_char(coalesce(v, 0), 'FM999,999,999,990'), ',', '.');
$$;

-- Los casos abiertos en este momento
create function privado.bol_alertas_actuales() returns table (clave text, evento_id text, tipo text, titulo text, detalle text)
language sql stable security definer set search_path = public as $$
  select 'hoja:' || e.id || ':' || md5(e.hoja_error), e.id, 'archivo', 'El archivo de control de pagos tiene un error',
         e.hoja_error || E'\nMientras se corrige, los pagos nuevos no entran solos.'
    from bol_eventos e where e.hoja is not null and e.hoja_error is not null
  union all
  select 'vieja:' || e.id || ':' || to_char(e.hoja_en at time zone 'UTC', 'YYYYMMDDHH24MI'), e.id, 'archivo', 'La lectura de pagos está detenida',
         'La última lectura buena del archivo fue el ' || to_char(e.hoja_en at time zone 'America/Bogota', 'DD/MM "a las" HH12:MI AM') ||
         E'.\nMientras tanto, los pagos se pueden cargar a mano en la pestaña Pagos del panel.'
    from bol_eventos e where e.hoja is not null and (e.venta or e.abierto) and e.hoja_en < now() - interval '45 minutes'
  union all
  select 'cupos:' || e.id || ':' || privado.bol_ocupados(e.id), e.id, 'cupos', 'Hay más entradas que cupos',
         'Están ocupados ' || privado.bol_ocupados(e.id) || ' cupos de ' || e.cupos || '. Amplía los cupos en Ajustes o devuelve el dinero de las últimas compras.'
    from bol_eventos e where privado.bol_ocupados(e.id) > e.cupos
  union all
  select 'reclamo:' || r.id, r.evento_id, 'revisar', 'Comprobante por revisar: ' || r.nombre,
         'Usó «Ya pagué»: ' || privado.bol_cop(r.monto) || ', pagado el ' || to_char(r.pagado at time zone 'America/Bogota', 'DD/MM "a las" HH12:MI AM') ||
         '. Correo: ' || r.correo || coalesce('. WhatsApp: ' || (select celular from bol_cuentas where correo = r.correo), '') ||
         E'.\nRevisa la foto en Por resolver y toca «Es el comprador» o «No corresponde».'
    from bol_reclamos r where r.estado = 'pendiente'
  union all
  select 'comprobante:' || c.id, c.evento_id, 'revisar', 'Subió comprobante y el pago no aparece: ' || c.titular,
         'Pedido ' || coalesce(c.ref, '') || ' por ' || privado.bol_cop(c.total) || '. Subió el comprobante el ' ||
         to_char(c.comprobante_en at time zone 'America/Bogota', 'DD/MM "a las" HH12:MI AM') || ' y el pago todavía no está en el archivo de control.' ||
         coalesce(E'\nCorreo: ' || c.correo, '') || coalesce('. WhatsApp: ' || (select celular from bol_cuentas where correo = c.correo), '')
    from bol_compras c where c.estado = 'pendiente' and coalesce(c.comprobante, '') <> '' and c.rechazo is null and c.comprobante_en < now() - interval '2 hours'
  union all
  select 'suelto:' || c.id || ':' || coalesce((select sum(monto) from bol_pagos p where p.compra_id = c.id), 0), c.evento_id, 'pago', 'Pago sin pedido claro: ' || c.titular,
         'Pagó ' || privado.bol_cop((select sum(monto) from bol_pagos p where p.compra_id = c.id)) ||
         E'. Tiene varios pedidos o pagó un valor distinto.\nElige a qué compra corresponde en Por resolver.'
    from bol_compras c where strpos(c.grupo, ' ABONO ') > 0
  union all
  select 'falta:' || c.id || ':' || c.ab, c.evento_id, 'pago', 'Dinero incompleto: ' || c.titular,
         'Pagó ' || privado.bol_cop(c.ab) || ' de ' || privado.bol_cop(c.total) || '. Faltan ' || privado.bol_cop(c.total - c.ab) ||
         '. El comprador ya ve este aviso en su portal.'
    from (select c.*, (select sum(monto) from bol_pagos p where p.compra_id = c.id) ab from bol_compras c where c.estado = 'pendiente') c where c.ab > 0
  union all
  select 'chat:' || m.correo || ':' || max(m.id), m.evento_id, 'mensaje', 'Mensaje de un comprador sin responder: ' || m.correo,
         string_agg('«' || m.texto || '»', E'\n' order by m.id) || coalesce(E'\nWhatsApp: ' || (select celular from bol_cuentas where correo = m.correo), '') ||
         E'\nResponde en el panel, pestaña Por resolver.'
    from bol_mensajes m where m.de = 'comprador' and m.visto is null group by m.evento_id, m.correo
  union all
  select 'clave:' || k.id, k.evento_id, 'clave', 'Olvidó su contraseña y el correo no salió: ' || k.correo,
         coalesce('WhatsApp: ' || (select celular from bol_cuentas where correo = k.correo) || '. ', '') ||
         'Envíale el enlace desde el panel, pestaña Por resolver.'
    from bol_claves k where k.creado > now() - interval '3 days' and k.creado < now() - interval '10 minutes' and k.usado is null and k.por is null
      and not exists (select 1 from bol_claves x where x.correo = k.correo and x.id > k.id and (x.usado is not null or x.por = 'equipo'))
  union all
  select 'falla:' || f.id, f.evento_id, 'falla', 'Error en la página: ' || f.donde,
         f.mensaje || coalesce(E'\nCorreo: ' || f.correo, '') || E'\nVeces: ' || f.veces
    from bol_fallas f where f.ultima > now() - interval '1 day';
$$;
revoke all on function privado.bol_alertas_actuales() from public, anon, authenticated;

-- Para la Edge Function: guarda las alertas nuevas y devuelve las que faltan por enviar (sin repetir las ya enviadas)
create function public.bol_alertas_por_enviar() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  insert into bol_alertas (clave, evento_id, tipo, titulo, detalle)
    select a.clave, a.evento_id, a.tipo, a.titulo, a.detalle from privado.bol_alertas_actuales() a
    on conflict (clave) do nothing;
  return (select coalesce(jsonb_agg(jsonb_build_object('clave', clave, 'evento', evento_id, 'tipo', tipo, 'titulo', titulo, 'detalle', detalle, 'creado', creado) order by creado), '[]')
    from (select * from bol_alertas where enviado is null and intentos < 5 order by creado limit 40) x);
end $$;

create function public.bol_alertas_enviadas(p_claves text[], p_error text default null) returns void
language sql security definer set search_path = public as $$
  update bol_alertas set enviado = case when p_error is null then now() end, intentos = intentos + 1, error = p_error where clave = any(p_claves);
$$;

-- El asistente de WhatsApp pasa al equipo un caso que no puede resolver. Máximo 4 por número al día.
create function public.bol_alerta_ayuda(p_tel text, p_nombre text, p_correo text, p_resumen text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t text := regexp_replace(coalesce(p_tel, ''), '\D', '', 'g');
begin
  if t = '' or coalesce(trim(p_resumen), '') = '' then return jsonb_build_object('ok', false, 'motivo', 'falta_resumen'); end if;
  if (select count(*) from bol_alertas where tipo = 'ayuda' and clave like 'ayuda:' || t || ':%' and creado > now() - interval '1 day') >= 4 then
    return jsonb_build_object('ok', false, 'motivo', 'ya_avisado');
  end if;
  insert into bol_alertas (clave, evento_id, tipo, titulo, detalle)
  values ('ayuda:' || t || ':' || floor(extract(epoch from clock_timestamp()) * 1000)::bigint, null, 'ayuda',
          'Pide ayuda por WhatsApp: ' || coalesce(nullif(left(trim(p_nombre), 80), ''), '+' || t),
          left(trim(p_resumen), 1500) || E'\nWhatsApp: +' || t || coalesce(E'\nCorreo: ' || nullif(left(trim(p_correo), 120), ''), '') ||
          E'\nEscríbele por WhatsApp a ese número.');
  return jsonb_build_object('ok', true);
end $$;

-- Lo que el asistente sabe de los eventos con venta o asignación abierta
create function public.asistente_boletas() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'nombre', e.nombre, 'lugar', e.lugar, 'dias', e.dias,
    'inicio', to_char(e.inicio at time zone 'America/Bogota', 'YYYY-MM-DD'),
    'precio_hoy', privado.bol_precio(e.id, now()), 'precio', e.precio,
    'precio2', e.precio2, 'precio2_desde', to_char(e.precio2_desde at time zone 'America/Bogota', 'YYYY-MM-DD'),
    'venta_hasta', to_char(e.venta_hasta at time zone 'America/Bogota', 'YYYY-MM-DD HH24:MI'),
    'asignar_hasta', to_char(e.asignar_hasta at time zone 'America/Bogota', 'YYYY-MM-DD HH24:MI'),
    'llave_breb', e.llave_breb, 'venta_abierta', e.venta, 'asignacion_abierta', e.abierto,
    'agotado', privado.bol_ocupados(e.id) >= e.cupos) order by e.inicio), '[]')
  from bol_eventos e where e.venta or e.abierto;
$$;

revoke all on function public.bol_alertas_por_enviar() from public, anon, authenticated;
revoke all on function public.bol_alertas_enviadas(text[], text) from public, anon, authenticated;
revoke all on function public.bol_alerta_ayuda(text, text, text, text) from public, anon, authenticated;
revoke all on function public.asistente_boletas() from public, anon, authenticated;
grant execute on function public.bol_alertas_por_enviar() to service_role;
grant execute on function public.bol_alertas_enviadas(text[], text) to service_role;
grant execute on function public.bol_alerta_ayuda(text, text, text, text) to service_role;
grant execute on function public.asistente_boletas() to service_role;
