-- 0034 · Estadísticas para la administración: cómo se usa el bot, qué hace el asistente, recordatorios, plataforma y
-- boletería. Solo conteos: nunca nombres, números ni correos.

-- Lo que hace el asistente con sus herramientas (crear link, programar evento, recordar orador, pasar a una persona…).
-- «quien» es una huella del número (sha256), solo para contar personas distintas.
create table if not exists public.bot_acciones (
  id bigserial primary key,
  cuando timestamptz not null default now(),
  quien text,
  herramienta text not null,
  ok boolean not null default true
);
alter table public.bot_acciones enable row level security;
revoke all on public.bot_acciones from public, anon, authenticated;
create index if not exists bot_acciones_cuando on public.bot_acciones (cuando);

create or replace function public.bot_accion(p_tel text, p_herramienta text, p_ok boolean) returns void
language sql security definer set search_path = public as $$
  insert into bot_acciones (quien, herramienta, ok)
  values (encode(sha256(convert_to(regexp_replace(coalesce(p_tel, ''), '\D', '', 'g'), 'UTF8')), 'hex'), left(coalesce(p_herramienta, '?'), 60), coalesce(p_ok, true));
$$;
revoke all on function public.bot_accion(text, text, boolean) from public, anon, authenticated;
grant execute on function public.bot_accion(text, text, boolean) to service_role;

create or replace function public.estadisticas(p_dias int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_dias int := greatest(1, least(coalesce(p_dias, 30), 365));
  d timestamptz := now() - make_interval(days => v_dias);
  hoy date := (now() at time zone 'America/Bogota')::date;
begin
  if not privado.es_admin() then raise exception 'Solo la administración ve las estadísticas'; end if;
  return jsonb_build_object(
    'dias', v_dias,
    'bot', (select jsonb_build_object(
        'recibidos', count(*), 'personas', count(distinct de),
        'ia', count(*) filter (where nota = 'ia'), 'personas_ia', count(distinct de) filter (where nota = 'ia'),
        'menu', count(*) filter (where nota like 'ok%'),
        'registro', count(*) filter (where nota like 'registro%'),
        'clave', count(*) filter (where nota like 'clave%'),
        'imagenes', count(*) filter (where nota in ('flyer', 'foto de perfil')),
        'sin_atender', count(*) filter (where nota like 'ignorado%' or nota like 'desconocido%'),
        'errores', count(*) filter (where nota like 'error%'))
      from wa_entrantes where recibido >= d and wamid not like 'wamid.PRUEBA%'),
    'envios', (select jsonb_build_object(
        'total', count(*), 'personas', count(distinct para),
        'entregados', count(*) filter (where estado in ('delivered', 'read')),
        'leidos', count(*) filter (where estado = 'read'),
        'fallidos', count(*) filter (where estado = 'failed' or error is not null),
        'plantillas', count(*) filter (where plantilla <> 'libre'))
      from wa_envios where creado >= d),
    'por_dia', (select coalesce(jsonb_agg(jsonb_build_object('dia', g.dia,
        'recibidos', (select count(*) from wa_entrantes e where (e.recibido at time zone 'America/Bogota')::date = g.dia and e.wamid not like 'wamid.PRUEBA%'),
        'enviados', (select count(*) from wa_envios s where (s.creado at time zone 'America/Bogota')::date = g.dia),
        'ia', (select count(*) from wa_entrantes e where (e.recibido at time zone 'America/Bogota')::date = g.dia and e.nota = 'ia' and e.wamid not like 'wamid.PRUEBA%'))
        order by g.dia), '[]'::jsonb)
      from (select generate_series(hoy - least(v_dias, 30) + 1, hoy, interval '1 day')::date dia) g),
    'asistente', (select jsonb_build_object(
        'acciones', coalesce(jsonb_object_agg(herramienta, jsonb_build_object('veces', n, 'bien', k)), '{}'::jsonb),
        'a_una_persona', coalesce(sum(n) filter (where herramienta = 'avisar_equipo'), 0))
      from (select herramienta, count(*) n, count(*) filter (where ok) k from bot_acciones where cuando >= d group by 1) a),
    'recordatorios', (select coalesce(jsonb_object_agg(codigo, jsonb_build_object('enviados', env, 'respondidos', resp)), '{}'::jsonb)
      from (select data->>'codigo' codigo, count(*) filter (where data->>'enviado' is not null) env,
                   count(*) filter (where data->>'estado' = 'respondido') resp
              from docs where col = 'mensajes' and coalesce(data->>'dir', 'out') <> 'in'
               and coalesce(data->>'codigo', '') not in ('', 'LIBRE')
               and coalesce((data->>'cuando')::timestamptz, now()) >= d
             group by 1) r),
    'plataforma', jsonb_build_object(
        'registros', (select coalesce(jsonb_object_agg(rol, n), '{}'::jsonb) from (select rol, count(*) n from registros where confirmado is not null group by 1) x),
        'sin_confirmar', (select count(*) from registros where confirmado is null),
        'links_creados', (select count(*) from invitaciones where creado >= d),
        'links_usados', (select count(*) from invitaciones where creado >= d and usos > 0),
        'mesas', (select count(*) from docs where col = 'mesas'),
        'personas', (select count(*) from docs where col = 'personas'),
        'eventos', (select count(*) from docs where col = 'eventos'),
        'eventos_semanales', (select coalesce(sum(jsonb_array_length(coalesce(data->'series', '[]'::jsonb))), 0) from docs where col = 'mesas'),
        'flyers', (select coalesce(jsonb_object_agg(e, n), '{}'::jsonb) from (select data->'flyerAuto'->>'estado' e, count(*) n from docs where col = 'eventos' and data ? 'flyerAuto' group by 1) f),
        'oradores', (select count(*) from docs where col = 'oradores'),
        'oradores_con_foto', (select count(*) from docs where col = 'oradores' and coalesce(data->>'foto', '') <> '')),
    'boleteria', (select coalesce(jsonb_agg(jsonb_build_object(
        'evento', ev.nombre,
        'entradas', (select count(*) from bol_cupos k join bol_compras c on c.id = k.compra_id where c.evento_id = ev.id and c.estado = 'pagada'),
        'con_nombre', (select count(*) from bol_cupos k join bol_compras c on c.id = k.compra_id where c.evento_id = ev.id and c.estado = 'pagada' and k.nombre is not null),
        'con_qr', (select count(*) from bol_cupos k join bol_compras c on c.id = k.compra_id where c.evento_id = ev.id and c.estado = 'pagada' and k.qr is not null),
        'ingresos', (select coalesce(sum(p.monto), 0) from bol_pagos p where p.evento_id = ev.id and p.compra_id is not null),
        'comprobantes_ia', (select count(*) from bol_lecturas l where l.evento_id = ev.id and l.legible),
        'unidos_solos', (select count(*) from bol_registro r where r.evento_id = ev.id and r.texto ilike '%confirmado solo%'),
        'por_revisar', (select count(*) from bol_compras c where c.evento_id = ev.id and c.estado = 'pendiente' and c.comprobante is not null),
        'reclamos_abiertos', (select count(*) from bol_reclamos r where r.evento_id = ev.id and r.estado = 'pendiente'))
        order by ev.inicio desc nulls last), '[]'::jsonb) from bol_eventos ev)
  );
end $$;
revoke all on function public.estadisticas(int) from public, anon;
grant execute on function public.estadisticas(int) to authenticated;
