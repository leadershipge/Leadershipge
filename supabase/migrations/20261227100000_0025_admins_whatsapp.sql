-- Administradores reconocidos por su WhatsApp: el asistente los identifica por el número guardado aquí
-- (las cuentas de administración no pasan por el registro con invitación, así que no tienen registro con teléfono).
alter table public.admins add column if not exists telefono text;
create unique index if not exists admins_telefono_uq on public.admins (telefono) where telefono is not null;

create or replace function public.asistente_perfil(p_tel text) returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare v_tel text := regexp_replace(coalesce(p_tel,''), '\D', '', 'g'); u uuid; v_nombre text; v_rango text; roles jsonb;
begin
  if v_tel = '' then return null; end if;
  select r.user_id, r.nombre into u, v_nombre from registros r where r.telefono = v_tel and r.confirmado is not null order by r.creado limit 1;
  if u is null then
    select (d.data->>'user_id')::uuid, d.data->>'nombre' into u, v_nombre from docs d
     where d.col = 'personas' and regexp_replace(coalesce(d.data->>'telefono',''), '\D', '', 'g') = v_tel and d.data->>'user_id' is not null limit 1;
  end if;
  if u is null then
    select a.user_id, coalesce(us.raw_user_meta_data->>'nombre', split_part(us.email, '@', 1)) into u, v_nombre
      from admins a join auth.users us on us.id = a.user_id where a.telefono = v_tel limit 1;
  end if;
  if u is null then return null; end if;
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
  return jsonb_build_object('user_id', u, 'nombre', v_nombre, 'rango', v_rango,
    'admin', exists (select 1 from admins a where a.user_id = u), 'roles', roles);
end $$;

revoke all on function public.asistente_perfil(text) from public, anon, authenticated;
grant execute on function public.asistente_perfil(text) to service_role;
