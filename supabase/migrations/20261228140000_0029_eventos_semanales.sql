-- 0029 · Eventos semanales y orador por WhatsApp
-- · La mesa programa sus eventos fijos (p. ej. «Academia Global, martes 8 p. m.»). Se guardan en el documento de la mesa
--   (docs mesas → data.series) y el motor del asistente (portal en el servidor) crea cada semana el evento con sus tareas.
-- · El asistente asigna el orador de un evento (nombre y WhatsApp): lo busca o lo crea en el banco de oradores; si es una
--   persona registrada, copia su foto para flyers y su edificación. El motor le manda la invitación (ORA-01).
-- · asistente_perfil suma las series de las mesas que la persona puede programar y el orador de cada evento.
-- Las versiones anteriores quedan en privado.*_0027 y las nuevas las llaman para todo lo demás.

alter function public.asistente_accion(uuid, text, jsonb) rename to asistente_accion_0027;
alter function public.asistente_accion_0027(uuid, text, jsonb) set schema privado;
alter function public.asistente_perfil(text) rename to asistente_perfil_0027;
alter function public.asistente_perfil_0027(text) set schema privado;
revoke all on function privado.asistente_accion_0027(uuid, text, jsonb) from public, anon, authenticated;
revoke all on function privado.asistente_perfil_0027(text) from public, anon, authenticated;

-- ¿Puede asignar el orador? Quien programa eventos, o el capitán del comité de Oradores de esa mesa.
create or replace function privado.puede_orador(p_user uuid, p_mesa text) returns boolean
language sql stable security definer set search_path = public as $$
  select privado.puede_eventos(p_user, p_mesa)
      or exists (select 1 from mesas_miembros where user_id = p_user and mesa_id = p_mesa and rol = 'capitan_comite' and comite = 'Oradores');
$$;

-- Día de la semana: número 0-6 (domingo = 0) o su nombre en español
create or replace function privado.dia_semana(p text) returns int
language sql immutable as $$
  select case
    when btrim(coalesce(p,'')) ~ '^[0-6]$' then btrim(p)::int
    else array_position(array['domingo','lunes','martes','miercoles','jueves','viernes','sabado'],
           translate(lower(btrim(coalesce(p,''))), 'áéíóú', 'aeiou')) - 1 end;
$$;

create or replace function public.asistente_accion(p_user uuid, p_accion text, p_args jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a jsonb := coalesce(p_args, '{}'::jsonb); m docs; e docs; v_dia int; v_hora text; v_nom text; v_sid text; v_series jsonb;
        v_tel text; v_oid text; v_foto text; v_edi text; v_user uuid;
        dias text[] := array['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
begin
  if p_user is null then raise exception 'Falta la persona'; end if;

  if p_accion = 'serie_crear' then
    select * into m from docs where col = 'mesas' and id = nullif(btrim(coalesce(a->>'mesa_id','')), '');
    if m.id is null then raise exception 'Escoge la mesa'; end if;
    if m.data->>'clase' = 'zona' then raise exception 'Los eventos van en una mesa local o en la mesa digital'; end if;
    if not privado.puede_eventos(p_user, m.id) then raise exception 'Solo el capitán de la mesa, su capitán de zona o la administración programan eventos'; end if;
    v_nom := btrim(coalesce(a->>'nombre',''));
    if length(v_nom) < 3 or length(v_nom) > 80 then raise exception 'Escribe el nombre del evento'; end if;
    v_dia := privado.dia_semana(a->>'dia');
    if v_dia is null then raise exception 'Escribe el día de la semana (lunes a domingo)'; end if;
    v_hora := btrim(coalesce(a->>'hora',''));
    if v_hora !~ '^([01]?\d|2[0-3]):[0-5]\d$' then raise exception 'Escribe la hora en formato 24 h, por ejemplo 20:00'; end if;
    v_hora := lpad(split_part(v_hora, ':', 1), 2, '0') || ':' || split_part(v_hora, ':', 2);
    v_series := coalesce(m.data->'series', '[]'::jsonb);
    if exists (select 1 from jsonb_array_elements(v_series) s where coalesce((s->>'activa')::boolean, true)
                 and lower(s->>'nombre') = lower(v_nom) and (s->>'dia')::int = v_dia) then
      raise exception 'Ese evento ya está programado ese día'; end if;
    if (select count(*) from jsonb_array_elements(v_series) s where coalesce((s->>'activa')::boolean, true)) >= 14 then
      raise exception 'La mesa ya tiene 14 eventos semanales'; end if;
    v_sid := 's' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
    v_series := v_series || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'id', v_sid, 'nombre', v_nom, 'dia', v_dia, 'hora', v_hora,
      'tipo', case when m.data->>'clase' = 'digital' then 'virtual' else coalesce(nullif(a->>'tipo',''), 'virtual') end,
      'lugar', nullif(btrim(coalesce(a->>'lugar','')), ''), 'activa', true,
      'desde', to_char(now() at time zone 'America/Bogota', 'YYYY-MM-DD'), 'creadoPor', p_user)));
    update docs set data = data || jsonb_build_object('series', v_series, 'actualizado', now()), actualizado = now()
     where col = 'mesas' and id = m.id;
    return jsonb_build_object('ok', true, 'serie_id', v_sid, 'mesa', m.data->>'nombre', 'nombre', v_nom,
      'cuando', 'cada ' || dias[v_dia + 1] || ' a las ' || v_hora,
      'nota', 'La plataforma crea cada evento con 8 días de anticipación, con sus tareas por comité.');

  elsif p_accion = 'serie_quitar' then
    select * into m from docs where col = 'mesas' and id = nullif(btrim(coalesce(a->>'mesa_id','')), '');
    if m.id is null then raise exception 'Escoge la mesa'; end if;
    if not privado.puede_eventos(p_user, m.id) then raise exception 'Solo el capitán de la mesa, su capitán de zona o la administración cambian la programación'; end if;
    if not exists (select 1 from jsonb_array_elements(coalesce(m.data->'series','[]'::jsonb)) s where s->>'id' = a->>'serie_id') then
      raise exception 'No encontré ese evento semanal'; end if;
    update docs set data = data || jsonb_build_object('series',
        (select jsonb_agg(case when s->>'id' = a->>'serie_id' then s || '{"activa":false}'::jsonb else s end) from jsonb_array_elements(m.data->'series') s),
        'actualizado', now()), actualizado = now()
     where col = 'mesas' and id = m.id;
    return jsonb_build_object('ok', true, 'serie_id', a->>'serie_id',
      'nota', 'Ya no se crean más eventos de esta serie. Los que ya estaban creados siguen; si no van, cámbialos o cancélalos.');

  elsif p_accion = 'evento_orador' then
    select * into e from docs where col = 'eventos' and id = a->>'evento_id';
    if e.id is null then raise exception 'No encontré ese evento'; end if;
    if not privado.puede_orador(p_user, e.mesa_id) then raise exception 'Solo el capitán de la mesa, el capitán de Oradores o la administración asignan el orador'; end if;
    if coalesce(e.data->>'fecha','') < to_char(now() at time zone 'America/Bogota', 'YYYY-MM-DD') then raise exception 'Ese evento ya pasó'; end if;
    v_nom := btrim(coalesce(a->>'nombre',''));
    if length(v_nom) < 3 then raise exception 'Escribe el nombre del orador'; end if;
    v_tel := regexp_replace(coalesce(a->>'telefono',''), '\D', '', 'g');
    if length(v_tel) = 10 and v_tel ~ '^3' then v_tel := '57' || v_tel; end if;
    if length(v_tel) < 11 or length(v_tel) > 15 then raise exception 'Escribe el WhatsApp del orador con indicativo, por ejemplo +57 300 123 4567'; end if;
    -- ¿Es una persona registrada? Se usa su foto para flyers y su edificación
    select r.user_id into v_user from registros r where r.telefono = v_tel and r.confirmado is not null order by r.creado limit 1;
    if v_user is not null then select p.foto, p.edificacion into v_foto, v_edi from perfiles p where p.user_id = v_user; end if;
    select id into v_oid from docs where col = 'oradores' and regexp_replace(coalesce(data->>'whatsapp',''), '\D', '', 'g') = v_tel limit 1;
    if v_oid is null then
      v_oid := 'wa-' || replace(gen_random_uuid()::text, '-', '');
      insert into docs (col, id, mesa_id, data) values ('oradores', v_oid, e.mesa_id, jsonb_strip_nulls(jsonb_build_object(
        'nombre', v_nom, 'whatsapp', '+' || v_tel, 'mesaId', e.mesa_id, 'foto', v_foto, 'edificacion', v_edi,
        'origen', 'whatsapp', 'creado', now(), 'actualizado', now())));
    elsif v_foto is not null or v_edi is not null then
      update docs set data = data || jsonb_strip_nulls(jsonb_build_object(
          'foto', case when coalesce(data->>'foto','') = '' then v_foto end,
          'edificacion', case when coalesce(data->>'edificacion','') = '' then v_edi end, 'actualizado', now())), actualizado = now()
       where col = 'oradores' and id = v_oid;
    end if;
    select data->>'foto', data->>'edificacion' into v_foto, v_edi from docs where col = 'oradores' and id = v_oid;
    update docs set data = (data - 'oradorEstado' - 'cambioOrador') || jsonb_build_object('orador', v_nom, 'oradorId', v_oid, 'oradorConfirmado', false,
        'oradorAsignado', jsonb_build_object('por', p_user, 'cuando', now(), 'via', 'whatsapp'), 'actualizado', now()), actualizado = now()
     where col = 'eventos' and id = e.id;
    return jsonb_build_object('ok', true, 'evento', e.data->>'nombre', 'fecha', e.data->>'fecha', 'orador', v_nom,
      'tiene_foto', coalesce(v_foto,'') <> '', 'tiene_edificacion', coalesce(v_edi,'') <> '',
      'nota', 'El asistente le escribe al orador para invitarlo; cuando confirme le pide la foto y el material que falte.');
  end if;
  return privado.asistente_accion_0027(p_user, p_accion, a);
end $$;
revoke all on function public.asistente_accion(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.asistente_accion(uuid, text, jsonb) to service_role;

create or replace function public.asistente_perfil(p_tel text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare p jsonb := privado.asistente_perfil_0027(p_tel); u uuid; evs jsonb; ser jsonb;
begin
  if p is null then return null; end if;
  u := (p->>'user_id')::uuid;
  -- El orador y la serie de cada próximo evento
  select coalesce(jsonb_agg(x || jsonb_strip_nulls(jsonb_build_object(
           'orador', d.data->>'orador', 'orador_confirmado', coalesce((d.data->>'oradorConfirmado')::boolean, false),
           'semanal', d.data->>'serieId' is not null)) order by t.i), '[]'::jsonb)
    into evs from jsonb_array_elements(coalesce(p->'eventos','[]'::jsonb)) with ordinality as t(x, i)
    left join docs d on d.col = 'eventos' and d.id = x->>'evento_id';
  -- Eventos semanales de las mesas que la persona puede programar
  select coalesce(jsonb_agg(jsonb_build_object('mesa_id', m.id, 'mesa', m.data->>'nombre', 'serie_id', s->>'id', 'nombre', s->>'nombre',
                                               'dia', (array['domingo','lunes','martes','miércoles','jueves','viernes','sábado'])[(s->>'dia')::int + 1],
                                               'hora', s->>'hora', 'lugar', s->>'lugar') order by m.data->>'nombre', (s->>'dia')::int, s->>'hora'), '[]'::jsonb)
    into ser from docs m cross join lateral jsonb_array_elements(coalesce(m.data->'series','[]'::jsonb)) s
   where m.col = 'mesas' and coalesce((s->>'activa')::boolean, true) and privado.puede_eventos(u, m.id);
  return p || jsonb_build_object('eventos', evs, 'eventos_semanales', ser);
end $$;
revoke all on function public.asistente_perfil(text) from public, anon, authenticated;
grant execute on function public.asistente_perfil(text) to service_role;
