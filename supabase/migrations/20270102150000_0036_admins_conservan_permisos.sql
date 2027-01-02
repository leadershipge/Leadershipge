-- 0036 · La administración conserva sus permisos aunque también se registre como capitán o en un comité.
--  * El asistente busca primero el WhatsApp entre los administradores y después entre los registros.
--  * Un número de administración solo se registra con la cuenta de administración: así el cargo se suma a esa cuenta
--    y no queda en una segunda cuenta sin permisos.

-- ---------- 1) El asistente reconoce primero a la administración ----------
create or replace function privado.asistente_perfil_0027(p_tel text) returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare v_tel text := regexp_replace(coalesce(p_tel,''), '\D', '', 'g'); u uuid; v_nombre text; v_rango text; roles jsonb; adm boolean; evs jsonb;
begin
  if v_tel = '' then return null; end if;
  -- Primero la administración: un registro con otra cuenta no le quita los permisos
  select a.user_id, coalesce(us.raw_user_meta_data->>'nombre', split_part(us.email, '@', 1)) into u, v_nombre
    from admins a join auth.users us on us.id = a.user_id where a.telefono = v_tel limit 1;
  if u is null then
    select r.user_id, r.nombre into u, v_nombre from registros r where r.telefono = v_tel and r.confirmado is not null order by r.creado limit 1;
  end if;
  if u is null then
    select (d.data->>'user_id')::uuid, d.data->>'nombre' into u, v_nombre from docs d
     where d.col = 'personas' and regexp_replace(coalesce(d.data->>'telefono',''), '\D', '', 'g') = v_tel and d.data->>'user_id' is not null limit 1;
  end if;
  if u is null then return null; end if;
  adm := exists (select 1 from admins a where a.user_id = u);
  select d.data->>'rango' into v_rango from docs d where d.col = 'personas' and d.data->>'user_id' = u::text and coalesce(d.data->>'rango','') <> '' limit 1;
  select coalesce(jsonb_agg(jsonb_build_object(
           'rol', mm.rol, 'cargo', privado.reg_nombre_rol(mm.rol), 'mesa_id', mm.mesa_id,
           'mesa', privado.reg_mesa(mm.mesa_id)->>'nombre', 'ciudad', privado.reg_mesa(mm.mesa_id)->>'ciudad',
           'clase', privado.reg_mesa(mm.mesa_id)->>'clase', 'comite', mm.comite,
           'zona', privado.reg_mesa(privado.reg_mesa(mm.mesa_id)->>'zona')->>'nombre',
           'ciudades_zona', case when mm.rol = 'capitan_zona' then (select jsonb_agg(jsonb_build_object('mesa_id', d.id, 'ciudad', d.data->>'ciudad',
                                 'tiene_capitan', exists (select 1 from mesas_miembros x where x.mesa_id = d.id and x.rol = 'capitan_mesa')) order by d.data->>'ciudad')
                                 from docs d where d.col = 'mesas' and d.data->>'zona' = mm.mesa_id) end
         ) order by mm.creado), '[]'::jsonb)
    into roles from mesas_miembros mm where mm.user_id = u;
  -- Próximos eventos de sus mesas (o de todas, si es de la administración)
  select coalesce(jsonb_agg(jsonb_build_object('evento_id', e.id, 'mesa_id', e.mesa_id, 'nombre', e.data->>'nombre', 'fecha', e.data->>'fecha',
                                               'hora', e.data->>'horaInicio', 'lugar', e.data->>'lugar', 'estado', e.data->>'estado') order by e.data->>'fecha'), '[]'::jsonb)
    into evs from (select * from docs e where e.col = 'eventos' and coalesce(e.data->>'fecha','') >= to_char(now() at time zone 'America/Bogota', 'YYYY-MM-DD')
                     and (adm or e.mesa_id in (select mm.mesa_id from mesas_miembros mm where mm.user_id = u)
                          or e.mesa_id in (select d.id from docs d join mesas_miembros mm on mm.user_id = u and mm.rol in ('capitan_zona','capitan_apoyo')
                                            where d.col = 'mesas' and d.data->>'zona' = mm.mesa_id))
                   order by e.data->>'fecha' limit 12) e;
  return jsonb_build_object('user_id', u, 'nombre', v_nombre, 'rango', v_rango, 'admin', adm, 'roles', roles,
    'faltan', privado.perfil_faltan(u), 'eventos', evs,
    'comites', jsonb_build_object('mesas_locales', to_jsonb(privado.reg_comites()), 'mesa_digital', to_jsonb(privado.reg_comites('leadership-digital'))),
    'mesas', case when adm then (select coalesce(jsonb_agg(jsonb_build_object('mesa_id', id, 'nombre', data->>'nombre', 'clase', coalesce(data->>'clase','local')) order by data->>'nombre'), '[]'::jsonb)
                                   from docs where col = 'mesas') end);
end $$;
revoke all on function privado.asistente_perfil_0027(text) from public, anon, authenticated;

-- ---------- 2) Un administrador no se registra con una segunda cuenta ----------
create or replace function privado.reg_cuenta_admin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from admins where telefono = new.telefono and user_id <> new.user_id) then
    raise exception 'Este WhatsApp ya es de una cuenta de administración. Regístrate con el correo y la contraseña de esa cuenta para conservar tus permisos.';
  end if;
  return new;
end $$;
revoke all on function privado.reg_cuenta_admin() from public, anon, authenticated;
drop trigger if exists registros_cuenta_admin on public.registros;
create trigger registros_cuenta_admin before insert on public.registros
  for each row execute function privado.reg_cuenta_admin();
