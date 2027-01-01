-- 0031 · Recordarle al orador que confirme, pedido por WhatsApp
-- El capitán de la mesa o el de Oradores le dice al asistente «recuérdale al orador»: queda pedido en el evento
-- (data.oraRecordar) y el motor le manda el recordatorio al orador en la próxima vuelta (un minuto como mucho).
-- Cuando el orador confirma, el motor le avisa a quien lo pidió. La versión anterior queda en privado.asistente_accion_0029.

alter function public.asistente_accion(uuid, text, jsonb) rename to asistente_accion_0029;
alter function public.asistente_accion_0029(uuid, text, jsonb) set schema privado;
revoke all on function privado.asistente_accion_0029(uuid, text, jsonb) from public, anon, authenticated;

create or replace function public.asistente_accion(p_user uuid, p_accion text, p_args jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a jsonb := coalesce(p_args, '{}'::jsonb); e docs; v_pid text; v_nom text; v_tel text;
begin
  if p_accion = 'orador_recordar' then
    select * into e from docs where col = 'eventos' and id = a->>'evento_id';
    if e.id is null then raise exception 'No encontré ese evento'; end if;
    if not privado.puede_orador(p_user, e.mesa_id) then raise exception 'Solo el capitán de la mesa, el capitán de Oradores o la administración le recuerdan al orador'; end if;
    if coalesce(e.data->>'fecha','') < to_char(now() at time zone 'America/Bogota', 'YYYY-MM-DD') then raise exception 'Ese evento ya pasó'; end if;
    if coalesce(e.data->>'orador','') = '' then raise exception 'Ese evento todavía no tiene orador. Primero hay que asignarlo'; end if;
    if coalesce((e.data->>'oradorConfirmado')::boolean, false) then
      return jsonb_build_object('ok', true, 'ya_confirmo', true, 'orador', e.data->>'orador', 'evento', e.data->>'nombre');
    end if;
    -- Quien lo pide: para avisarle cuando el orador confirme
    select r.persona_id, r.nombre into v_pid, v_nom from registros r where r.user_id = p_user and r.confirmado is not null order by r.creado limit 1;
    if v_pid is not null then select coalesce(data->>'nombre', v_nom) into v_nom from docs where col = 'personas' and id = v_pid; end if;
    v_tel := regexp_replace(coalesce(a->>'_tel',''), '\D', '', 'g');
    update docs set data = data || jsonb_build_object('oraRecordar', jsonb_strip_nulls(jsonb_build_object(
        'orador', e.data->>'orador', 'cuando', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
        'para', coalesce(v_pid, 'u:' || p_user::text), 'paraNombre', v_nom,
        'telefono', case when v_tel <> '' then '+' || v_tel end, 'via', 'whatsapp')), 'actualizado', now()), actualizado = now()
     where col = 'eventos' and id = e.id;
    return jsonb_build_object('ok', true, 'orador', e.data->>'orador', 'evento', e.data->>'nombre', 'fecha', e.data->>'fecha',
      'nota', 'En un minuto le llega el recordatorio al orador por WhatsApp, con los botones para confirmar. Cuando confirme, te aviso.');
  end if;
  return privado.asistente_accion_0029(p_user, p_accion, a);
end $$;
revoke all on function public.asistente_accion(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.asistente_accion(uuid, text, jsonb) to service_role;
