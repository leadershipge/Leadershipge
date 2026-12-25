-- El capitán de zona agrega ciudades (mesas locales) después de registrarse: en /invitar o por WhatsApp.
create or replace function public.invitacion_crear(p_rol text, p_mesa text default null, p_comite text default null, p_ciudad text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); adm boolean := privado.es_admin(); v_mesa text := nullif(btrim(coalesce(p_mesa,'')),''); v_zona text; v_max int; t text;
begin
  if u is null then raise exception 'Entra a la plataforma para crear invitaciones'; end if;
  if p_rol not in ('royal','capitan_zona','capitan_apoyo','capitan_mesa','capitan_comite','delegado') then raise exception 'Rol no válido'; end if;
  if p_rol = 'royal' or p_rol = 'capitan_zona' then
    if not adm then raise exception 'Solo la administración invita a Diamantes Royal y capitanes de zona'; end if;
    v_mesa := null;
    v_max := case when p_rol = 'capitan_zona' then 1 end;
  elsif p_rol = 'capitan_apoyo' then
    if v_mesa is null or coalesce(privado.reg_mesa(v_mesa)->>'clase','') <> 'zona' then raise exception 'Escoge la zona'; end if;
    if not (adm or exists (select 1 from mesas_miembros where user_id = u and mesa_id = v_mesa and rol = 'capitan_zona')) then
      raise exception 'Solo el capitán de esa zona invita a sus capitanes de apoyo'; end if;
  elsif p_rol = 'capitan_mesa' then
    if v_mesa is null and nullif(btrim(coalesce(p_ciudad,'')),'') is null then raise exception 'Escoge la mesa o escribe la ciudad'; end if;
    v_zona := case when v_mesa is not null then privado.reg_mesa(v_mesa)->>'zona' end;
    if not adm then
      if v_mesa is null then
        -- Ciudad nueva: el capitán de zona la suma a su zona
        select mesa_id into v_zona from mesas_miembros where user_id = u and rol = 'capitan_zona' order by creado limit 1;
        if v_zona is null then raise exception 'Solo la administración o el capitán de la zona agregan ciudades'; end if;
      elsif not exists (select 1 from mesas_miembros where user_id = u and mesa_id = v_zona and rol = 'capitan_zona') then
        raise exception 'Solo la administración o el capitán de la zona invitan al capitán de una mesa local'; end if;
    end if;
    if v_mesa is null then
      v_mesa := privado.reg_mesa_local(p_ciudad, case when adm then null else v_zona end);
      if not adm and coalesce(privado.reg_mesa(v_mesa)->>'zona','') <> v_zona then raise exception 'Esa ciudad ya está en otra zona'; end if;
    elsif privado.reg_mesa(v_mesa) is null then raise exception 'Esa mesa no existe'; end if;
    v_max := 1;
  elsif p_rol = 'capitan_comite' then
    if v_mesa is null or coalesce(privado.reg_mesa(v_mesa)->>'clase','local') = 'zona' or privado.reg_mesa(v_mesa) is null then raise exception 'Escoge la mesa local'; end if;
    if not (adm or exists (select 1 from mesas_miembros where user_id = u and mesa_id = v_mesa and rol = 'capitan_mesa')
                or exists (select 1 from mesas_miembros where user_id = u and rol = 'capitan_zona' and mesa_id = privado.reg_mesa(v_mesa)->>'zona')) then
      raise exception 'Solo el capitán de la mesa invita a los capitanes de comité'; end if;
  elsif p_rol = 'delegado' then
    if v_mesa is null or privado.reg_mesa(v_mesa) is null or coalesce(privado.reg_mesa(v_mesa)->>'clase','local') = 'zona' then raise exception 'Escoge la mesa local'; end if;
    if p_comite is null or not (p_comite = any(privado.reg_comites())) then raise exception 'Escoge el comité'; end if;
    if not (adm or exists (select 1 from mesas_miembros where user_id = u and mesa_id = v_mesa and rol in ('capitan_mesa','capitan_comite') and (rol = 'capitan_mesa' or comite = p_comite))) then
      raise exception 'Solo el capitán de ese comité invita a sus delegados'; end if;
  end if;
  t := privado.reg_invitar(p_rol, v_mesa, case when p_rol = 'delegado' then p_comite end, v_max, u);
  return jsonb_build_object('token', t, 'rol', p_rol, 'rol_nombre', privado.reg_nombre_rol(p_rol), 'mesa_id', v_mesa,
                            'mesa', privado.reg_mesa(v_mesa)->>'nombre', 'comite', case when p_rol = 'delegado' then p_comite end,
                            'un_uso', v_max = 1);
end $$;


-- «CIUDAD <nombre>» por WhatsApp: el capitán de zona suma una ciudad y recibe el link para su capitán de mesa local.
create or replace function public.registro_ciudad(p_tel text, p_ciudad text) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare v_tel text := regexp_replace(coalesce(p_tel,''), '\D', '', 'g'); u uuid; v_zona text; v_mesa text; t text;
begin
  select mm.user_id, mm.mesa_id into u, v_zona from mesas_miembros mm
    join registros r on r.user_id = mm.user_id and r.rol = 'capitan_zona' and r.mesa_id = mm.mesa_id and r.confirmado is not null
   where mm.rol = 'capitan_zona' and r.telefono = v_tel order by mm.creado limit 1;
  if u is null then return jsonb_build_object('ok', false, 'motivo', 'no_zona'); end if;
  if nullif(btrim(coalesce(p_ciudad,'')),'') is null then return jsonb_build_object('ok', false, 'motivo', 'sin_ciudad'); end if;
  v_mesa := privado.reg_mesa_local(p_ciudad, v_zona);
  if coalesce(privado.reg_mesa(v_mesa)->>'zona','') <> v_zona then
    return jsonb_build_object('ok', false, 'motivo', 'otra_zona', 'ciudad', privado.reg_mesa(v_mesa)->>'ciudad'); end if;
  if exists (select 1 from mesas_miembros where mesa_id = v_mesa and rol = 'capitan_mesa') then
    return jsonb_build_object('ok', true, 'ya_tiene', true, 'ciudad', privado.reg_mesa(v_mesa)->>'ciudad'); end if;
  t := privado.reg_invitar('capitan_mesa', v_mesa, null, 1, u);
  return jsonb_build_object('ok', true, 'ciudad', privado.reg_mesa(v_mesa)->>'ciudad', 'zona', privado.reg_mesa(v_zona)->>'nombre', 'token', t);
end $$;
revoke all on function public.registro_ciudad(text, text) from public, anon, authenticated;
grant execute on function public.registro_ciudad(text, text) to service_role;
