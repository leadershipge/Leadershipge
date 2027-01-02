-- 0037 · Registro personalizado y con aprobación.
--  * Estructura: Diamante de Zona (lider_zona) → Capitán de Mesa de Platinos y Diamantes (capitan_zona) → capitanes de apoyo
--    → capitán de mesa local → capitanes de comité → delegados. Cada zona tiene una sola mesa de Platinos y Diamantes.
--  * El Diamante de Zona solo mira su zona; lo único que cambia es a quién le entrega el cargo. Al activarse el nuevo, el anterior sale.
--  * Cargos de una sola persona (lider_zona, capitan_zona, capitan_mesa): abrir el link o llenar el formulario crea una solicitud.
--    El cargo se activa cuando quien invitó (o la administración) dice que sí. Con un no, el link sigue sirviendo.
--  * El link trae todo fijo: zona, mesa y (para los delegados) comité.
--  * Todos los países: la zona tiene país y sus mesas lo heredan. Dos ciudades con el mismo nombre en países distintos son dos mesas.

-- ---------- 1) Roles ----------
alter table public.mesas_miembros drop constraint if exists mesas_miembros_rol_check;
alter table public.mesas_miembros add constraint mesas_miembros_rol_check
  check (rol in ('royal','lider_zona','capitan_zona','capitan_apoyo','capitan_mesa','capitan_comite','delegado','orador'));
alter table public.invitaciones drop constraint if exists invitaciones_rol_check;
alter table public.invitaciones add constraint invitaciones_rol_check
  check (rol in ('royal','lider_zona','capitan_zona','capitan_apoyo','capitan_mesa','capitan_comite','delegado'));

create or replace function privado.reg_nombre_rol(r text) returns text language sql immutable set search_path = '' as $$
  select case r when 'royal' then 'Diamante Royal' when 'lider_zona' then 'Diamante de Zona'
                when 'capitan_zona' then 'Capitán de Mesa de Platinos y Diamantes'
                when 'capitan_apoyo' then 'Capitán de apoyo' when 'capitan_mesa' then 'Capitán de mesa'
                when 'capitan_comite' then 'Capitán de comité' when 'delegado' then 'Delegado' else r end;
$$;
-- Cargos de una sola persona: necesitan el sí de quien invitó
create or replace function privado.reg_personal(r text) returns boolean language sql immutable set search_path = '' as $$
  select r in ('lider_zona','capitan_zona','capitan_mesa');
$$;

-- El Diamante de Zona ve (sin editar) su zona y las mesas locales de su zona
create or replace function privado.ve_zona(m text) returns boolean
language sql stable security definer set search_path = public as $$
  select m is not null and exists (
    select 1 from mesas_miembros mm where mm.user_id = auth.uid() and mm.rol = 'lider_zona'
      and (mm.mesa_id = m or exists (select 1 from docs d where d.col = 'mesas' and d.id = m and d.data->>'zona' = mm.mesa_id)));
$$;
revoke all on function privado.ve_zona(text) from public, anon;
grant execute on function privado.ve_zona(text) to authenticated;
drop policy if exists docs_leer_zona on public.docs;
create policy docs_leer_zona on public.docs for select to authenticated using (privado.ve_zona(mesa_id));
drop policy if exists la_mesa_leer_zona on storage.objects;
create policy la_mesa_leer_zona on storage.objects for select to authenticated
  using (bucket_id = 'mesa' and privado.ve_zona(split_part(name, '/', 2)));

-- en_mesa también da permiso de escribir: el Diamante de Zona no cuenta ahí
create or replace function privado.en_mesa(m text) returns boolean
language sql stable security definer set search_path = public as $$
  select m is not null and (
    exists (select 1 from mesas_miembros where user_id = auth.uid() and mesa_id = m and rol <> 'lider_zona')
    or exists (select 1 from mesas_miembros mm
                 join docs d on d.col = 'mesas' and d.id = m and d.data->>'zona' = mm.mesa_id
               where mm.user_id = auth.uid() and mm.rol in ('capitan_zona','capitan_apoyo')));
$$;

-- ---------- 2) Solicitudes ----------
alter table public.registros add column if not exists requiere boolean not null default false;
alter table public.registros add column if not exists aprobado timestamptz;
alter table public.registros add column if not exists rechazado timestamptz;
alter table public.registros add column if not exists decidido_por uuid;
alter table public.registros add column if not exists avisado timestamptz;      -- cuándo se le contó la decisión por WhatsApp
alter table public.registros add column if not exists ciudades text[];

-- Países donde hay o habrá mesas (la misma lista de public/registro.html). Sin país es Colombia.
create or replace function privado.reg_pais(p text) returns text language plpgsql immutable set search_path = '' as $$
declare v text;
begin
  if btrim(coalesce(p,'')) = '' then return 'Colombia'; end if;
  select x into v from unnest(array['Colombia','México','Perú','Ecuador','Panamá','República Dominicana','Estados Unidos','Venezuela','Chile','Argentina',
    'Bolivia','Guatemala','Costa Rica','Puerto Rico','España','Malasia','El Salvador','Honduras','Nicaragua','Paraguay','Uruguay','Brasil','Canadá']) x
   where privado.reg_slug(x) = privado.reg_slug(p);
  if v is null then raise exception 'Ese país no está en la lista'; end if;
  return v;
end $$;
revoke all on function privado.reg_pais(text) from public, anon, authenticated;

-- El id de una zona o mesa: el nombre, y con el país al final si ese nombre ya lo usa otro país
create or replace function privado.reg_id_pais(p_id text, p_pais text) returns text
language sql stable security definer set search_path = public as $$
  select case when exists (select 1 from docs where col = 'mesas' and id = p_id
                            and privado.reg_slug(coalesce(nullif(data->>'pais',''),'Colombia')) <> privado.reg_slug(p_pais))
              then p_id || '-' || privado.reg_slug(p_pais) else p_id end;
$$;
revoke all on function privado.reg_id_pais(text, text) from public, anon, authenticated;

-- Crea la mesa local de una ciudad si no existe. El país es el de su zona.
drop function if exists privado.reg_mesa_local(text, text);
create or replace function privado.reg_mesa_local(p_ciudad text, p_zona text default null, p_pais text default null) returns text
language plpgsql security definer set search_path = public as $$
declare v_base text := privado.reg_slug(p_ciudad); v_id text; v_c text := initcap(btrim(p_ciudad)); v_p text;
begin
  if v_base = '' then raise exception 'Escribe el nombre de la ciudad'; end if;
  if v_base in ('central','zona') or v_base like 'zona-%' then raise exception 'Ese nombre de ciudad no se puede usar'; end if;
  if p_zona is not null and coalesce(privado.reg_mesa(p_zona)->>'clase','') <> 'zona' then raise exception 'Escoge la zona'; end if;
  v_p := privado.reg_pais(case when p_zona is not null then privado.reg_mesa(p_zona)->>'pais' else p_pais end);
  v_id := privado.reg_id_pais(v_base, v_p);
  insert into docs (col, id, mesa_id, data, actualizado_por)
  values ('mesas', v_id, v_id, jsonb_build_object('clase','local','ciudad',v_c,'nombre','Mesa local · '||v_c||case when v_id <> v_base then ' ('||v_p||')' else '' end,'pais',v_p,
          'creada', to_char(now() at time zone 'America/Bogota','YYYY-MM-DD')) || case when p_zona is null then '{}'::jsonb else jsonb_build_object('zona', p_zona) end, null)
  on conflict (col, id) do update set data = case when p_zona is not null and coalesce(docs.data->>'zona','') = ''
                                                  then docs.data || jsonb_build_object('zona', p_zona) else docs.data end,
                                      actualizado = now();
  return v_id;
end $$;
revoke all on function privado.reg_mesa_local(text, text, text) from public, anon, authenticated;

-- La zona por su nombre y su país (la crea si no existe)
create or replace function privado.reg_zona(p_nombre text, p_pais text default null) returns text
language plpgsql security definer set search_path = public as $$
declare v_n text := initcap(btrim(coalesce(p_nombre,''))); v_base text := 'zona-' || privado.reg_slug(p_nombre); v_p text := privado.reg_pais(p_pais); v_id text;
begin
  if v_base = 'zona-' then raise exception 'Escribe el nombre de la zona'; end if;
  v_id := privado.reg_id_pais(v_base, v_p);
  if v_id <> v_base then v_n := v_n || ' (' || v_p || ')'; end if;
  insert into docs (col, id, mesa_id, data, actualizado_por)
  values ('mesas', v_id, v_id, jsonb_build_object('clase','zona','nombre','Platinos y Diamantes · '||v_n,'zona_nombre',v_n,
          'pais',v_p,'creada', to_char(now() at time zone 'America/Bogota','YYYY-MM-DD')), null)
  on conflict (col, id) do nothing;
  return v_id;
end $$;
revoke all on function privado.reg_zona(text, text) from public, anon, authenticated;

create or replace function privado.reg_ocupada(p_rol text, p_mesa text, p_user uuid default null) returns boolean
language sql stable security definer set search_path = public as $$
  select p_rol in ('capitan_zona','capitan_mesa')
     and exists (select 1 from mesas_miembros where mesa_id = p_mesa and rol = p_rol and user_id is distinct from p_user);
$$;
revoke all on function privado.reg_ocupada(text, text, uuid) from public, anon, authenticated;

-- ¿Quién puede aprobar? La administración, o quien creó el link si todavía tiene el cargo con que invitó.
create or replace function privado.reg_aprueba(p_user uuid, p_inv uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = p_user)
      or exists (select 1 from invitaciones i join mesas_miembros mm on mm.user_id = p_user
                  where i.id = p_inv and i.creada_por = p_user
                    and ((i.rol = 'lider_zona' and mm.rol = 'lider_zona' and mm.mesa_id = i.mesa_id)
                      or (i.rol = 'capitan_mesa' and mm.rol = 'capitan_zona' and mm.mesa_id = privado.reg_mesa(i.mesa_id)->>'zona')));
$$;
revoke all on function privado.reg_aprueba(uuid, uuid) from public, anon, authenticated;

create or replace function privado.reg_nombre_de(p_user uuid) returns text
language sql stable security definer set search_path = public, auth as $$
  select coalesce((select nombre from registros where user_id = p_user order by creado limit 1),
                  (select coalesce(raw_user_meta_data->>'nombre', 'la administración') from auth.users where id = p_user), 'la administración');
$$;
revoke all on function privado.reg_nombre_de(uuid) from public, anon, authenticated;

-- A quién se le pregunta por WhatsApp: quien invitó; si no tiene número guardado, la administración.
create or replace function privado.reg_aprobadores(p_inv uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  with q as (select creada_por u from invitaciones where id = p_inv),
  suyo as (select coalesce((select a.telefono from admins a, q where a.user_id = q.u),
                           (select r.telefono from registros r, q where r.user_id = q.u and r.confirmado is not null order by r.confirmado desc limit 1)) tel,
                  (select u from q) u),
  todos as (select tel, privado.reg_nombre_de(u) nombre from suyo where tel is not null and privado.reg_aprueba(u, p_inv)
            union all
            select a.telefono, privado.reg_nombre_de(a.user_id) from admins a
             where a.telefono is not null and not exists (select 1 from suyo where tel is not null and privado.reg_aprueba(u, p_inv)))
  select coalesce(jsonb_agg(jsonb_build_object('telefono', tel, 'nombre', nombre)), '[]'::jsonb) from todos;
$$;
revoke all on function privado.reg_aprobadores(uuid) from public, anon, authenticated;

-- ---------- 3) Crear links ----------
-- p_pais: el país de una zona nueva, o de una mesa nueva sin zona. p_zona: la zona de una mesa nueva (solo la administración escoge).
drop function if exists public.invitacion_crear(text, text, text, text);
create or replace function public.invitacion_crear(p_rol text, p_mesa text default null, p_comite text default null, p_ciudad text default null,
                                                   p_pais text default null, p_zona text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); adm boolean := privado.es_admin(); v_mesa text := nullif(btrim(coalesce(p_mesa,'')),''); v_zona text; v_max int; t text;
begin
  if u is null then raise exception 'Entra a la plataforma para crear invitaciones'; end if;
  if p_rol not in ('royal','lider_zona','capitan_zona','capitan_apoyo','capitan_mesa','capitan_comite','delegado') then raise exception 'Rol no válido'; end if;
  if p_rol = 'royal' then
    if not adm then raise exception 'Solo la administración invita a Diamantes Royal'; end if;
    v_mesa := null;
  elsif p_rol in ('lider_zona','capitan_zona') then
    -- p_ciudad trae el nombre de una zona nueva (solo la administración)
    if not adm and not (p_rol = 'lider_zona' and v_mesa is not null
                        and exists (select 1 from mesas_miembros where user_id = u and mesa_id = v_mesa and rol = 'lider_zona')) then
      raise exception '%', case p_rol when 'lider_zona' then 'Solo la administración o el Diamante de Zona actual invitan al nuevo Diamante de Zona'
                                      else 'Solo la administración invita al capitán de la mesa de Platinos y Diamantes' end; end if;
    if v_mesa is null then v_mesa := privado.reg_zona(p_ciudad, p_pais);
    elsif coalesce(privado.reg_mesa(v_mesa)->>'clase','') <> 'zona' then raise exception 'Escoge la zona'; end if;
  elsif p_rol = 'capitan_apoyo' then
    if v_mesa is null or coalesce(privado.reg_mesa(v_mesa)->>'clase','') <> 'zona' then raise exception 'Escoge la zona'; end if;
    if not (adm or exists (select 1 from mesas_miembros where user_id = u and mesa_id = v_mesa and rol = 'capitan_zona')) then
      raise exception 'Solo el capitán de esa mesa de Platinos y Diamantes invita a sus capitanes de apoyo'; end if;
  elsif p_rol = 'capitan_mesa' then
    if v_mesa is null and nullif(btrim(coalesce(p_ciudad,'')),'') is null then raise exception 'Escoge la mesa o escribe la ciudad'; end if;
    v_zona := case when v_mesa is not null then privado.reg_mesa(v_mesa)->>'zona' end;
    if not adm then
      if v_mesa is null then
        select mesa_id into v_zona from mesas_miembros where user_id = u and rol = 'capitan_zona' order by creado limit 1;
        if v_zona is null then raise exception 'Solo la administración o el capitán de la mesa de Platinos y Diamantes agregan ciudades'; end if;
      elsif not exists (select 1 from mesas_miembros where user_id = u and mesa_id = v_zona and rol = 'capitan_zona') then
        raise exception 'Solo la administración o el capitán de la mesa de Platinos y Diamantes invitan al capitán de una mesa local'; end if;
    end if;
    if v_mesa is null then
      if adm then v_zona := nullif(btrim(coalesce(p_zona,'')),''); end if;
      v_mesa := privado.reg_mesa_local(p_ciudad, v_zona, p_pais);
      if v_zona is not null and coalesce(privado.reg_mesa(v_mesa)->>'zona','') <> v_zona then raise exception 'Esa ciudad ya está en otra zona'; end if;
    elsif privado.reg_mesa(v_mesa) is null or privado.reg_mesa(v_mesa)->>'clase' = 'zona' then raise exception 'Escoge la mesa local'; end if;
  elsif p_rol = 'capitan_comite' then
    if v_mesa is null or coalesce(privado.reg_mesa(v_mesa)->>'clase','local') = 'zona' or privado.reg_mesa(v_mesa) is null then raise exception 'Escoge la mesa local'; end if;
    if not (adm or exists (select 1 from mesas_miembros where user_id = u and mesa_id = v_mesa and rol = 'capitan_mesa')
                or exists (select 1 from mesas_miembros where user_id = u and rol = 'capitan_zona' and mesa_id = privado.reg_mesa(v_mesa)->>'zona')) then
      raise exception 'Solo el capitán de la mesa invita a los capitanes de comité'; end if;
  elsif p_rol = 'delegado' then
    if v_mesa is null or privado.reg_mesa(v_mesa) is null or coalesce(privado.reg_mesa(v_mesa)->>'clase','local') = 'zona' then raise exception 'Escoge la mesa local'; end if;
    if p_comite is null or not (p_comite = any(privado.reg_comites(v_mesa))) then raise exception 'Escoge el comité'; end if;
    if not (adm or exists (select 1 from mesas_miembros where user_id = u and mesa_id = v_mesa and rol in ('capitan_mesa','capitan_comite') and (rol = 'capitan_mesa' or comite = p_comite))) then
      raise exception 'Solo el capitán de ese comité invita a sus delegados'; end if;
  end if;
  if privado.reg_ocupada(p_rol, v_mesa) then raise exception 'Esa mesa ya tiene capitán. Si va a cambiar, primero la administración le quita el cargo al actual.'; end if;
  v_max := case when privado.reg_personal(p_rol) then 1 end;
  t := privado.reg_invitar(p_rol, v_mesa, case when p_rol = 'delegado' then p_comite end, v_max, u);
  return jsonb_build_object('token', t, 'rol', p_rol, 'rol_nombre', privado.reg_nombre_rol(p_rol), 'mesa_id', v_mesa,
                            'mesa', privado.reg_mesa(v_mesa)->>'nombre', 'ciudad', privado.reg_mesa(v_mesa)->>'ciudad',
                            'pais', privado.reg_mesa(v_mesa)->>'pais',
                            'comite', case when p_rol = 'delegado' then p_comite end, 'un_uso', coalesce(v_max = 1, false));
end $$;
revoke all on function public.invitacion_crear(text, text, text, text, text, text) from public, anon;
grant execute on function public.invitacion_crear(text, text, text, text, text, text) to authenticated;

-- El asistente crea links y mesas de cualquier país
drop function if exists public.asistente_invitar(uuid, text, text, text, text);
create or replace function public.asistente_invitar(p_user uuid, p_rol text, p_mesa text default null, p_comite text default null, p_ciudad text default null, p_pais text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform set_config('request.jwt.claim.sub', p_user::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  return public.invitacion_crear(p_rol, p_mesa, p_comite, p_ciudad, p_pais);
end $$;
revoke all on function public.asistente_invitar(uuid, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.asistente_invitar(uuid, text, text, text, text, text) to service_role;
do $do$
declare f text := pg_get_functiondef('privado.asistente_accion_0027(uuid,text,jsonb)'::regprocedure);
        v text := $t$privado.reg_mesa_local(a->>'ciudad', nullif(a->>'zona_id',''))$t$;
begin
  if position(v in f) = 0 then raise exception 'asistente_accion cambió: revisa mesa_crear'; end if;
  execute replace(f, v, $t$privado.reg_mesa_local(a->>'ciudad', nullif(a->>'zona_id',''), a->>'pais')$t$);
end $do$;

-- ---------- 4) Lo que ve quien abre el link ----------
create or replace function public.invitacion_ver(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare i invitaciones; m jsonb; z jsonb; cs jsonb;
begin
  select * into i from invitaciones where huella = privado.bol_huella(p_token);
  if not found then return jsonb_build_object('ok', false, 'motivo', 'Este link no existe. Pídele uno nuevo a quien te invitó.'); end if;
  if not i.activa or i.vence < now() then return jsonb_build_object('ok', false, 'motivo', 'Este link ya venció. Pídele uno nuevo a quien te invitó.'); end if;
  if (i.max_usos is not null and i.usos >= i.max_usos) or privado.reg_ocupada(i.rol, i.mesa_id) then
    return jsonb_build_object('ok', false, 'motivo', 'Esta mesa ya tiene capitán. Si eres tú, entra a la plataforma con tu correo y contraseña. Si vas para un comité, pide el link de tu comité en el grupo.'); end if;
  m := privado.reg_mesa(i.mesa_id);
  z := privado.reg_mesa(m->>'zona');
  if i.rol = 'capitan_zona' then
    select coalesce(jsonb_agg(d.data->>'ciudad' order by d.data->>'ciudad'), '[]'::jsonb) into cs from docs d where d.col = 'mesas' and d.data->>'zona' = i.mesa_id;
  end if;
  return jsonb_build_object('ok', true, 'rol', i.rol, 'rol_nombre', privado.reg_nombre_rol(i.rol),
    'mesa', m->>'nombre', 'ciudad', m->>'ciudad', 'zona', coalesce(z->>'nombre', case when m->>'clase' = 'zona' then m->>'nombre' end),
    'zona_nombre', coalesce(m->>'zona_nombre', z->>'zona_nombre'), 'pais', coalesce(nullif(m->>'pais',''), 'Colombia'),
    'comite', i.comite, 'pide_comite', i.rol in ('capitan_comite','capitan_apoyo'),
    'personal', privado.reg_personal(i.rol), 'invita', privado.reg_nombre_de(i.creada_por),
    'pide_ciudades', i.rol = 'capitan_zona', 'ciudades', cs,
    'comites', to_jsonb(privado.reg_comites(i.mesa_id)), 'vence', i.vence);
end $$;

-- ---------- 5) Registro ----------
-- Entrega el cargo de un registro: la persona en la mesa y su permiso.
create or replace function privado.reg_colocar(p_codigo text) returns void
language plpgsql security definer set search_path = public as $$
declare r registros; v_rol_p text; v_pid text; c text;
begin
  select * into strict r from registros where codigo = p_codigo for update;
  if r.rol = 'capitan_zona' then
    foreach c in array coalesce(r.ciudades, '{}') loop
      if btrim(coalesce(c,'')) <> '' then perform privado.reg_mesa_local(c, r.mesa_id); end if;
    end loop;
    update docs set data = data || jsonb_build_object('ciudades', (select coalesce(jsonb_agg(d.data->>'ciudad' order by d.data->>'ciudad'), '[]'::jsonb) from docs d where d.col = 'mesas' and d.data->>'zona' = r.mesa_id)),
                    actualizado = now() where col = 'mesas' and id = r.mesa_id;
  end if;
  -- El Diamante de Zona entrega el cargo: el anterior sale cuando entra el nuevo
  if r.rol = 'lider_zona' then delete from mesas_miembros where mesa_id = r.mesa_id and rol = 'lider_zona' and user_id <> r.user_id; end if;
  -- La persona en la mesa (el asistente la reconoce por este celular). Royal y Diamante de Zona solo miran: no van como persona.
  if r.rol not in ('royal','lider_zona') then
    v_rol_p := case r.rol when 'capitan_mesa' then 'Capitán' when 'capitan_zona' then 'Capitán' when 'delegado' then 'Miembro de comité' else 'Coordinador de comité' end;
    select id into v_pid from docs where col = 'personas' and mesa_id = r.mesa_id and data->>'user_id' = r.user_id::text limit 1;
    if v_pid is null then
      v_pid := 'u-' || substr(md5(r.user_id::text || r.mesa_id), 1, 12);
      insert into docs (col, id, mesa_id, data, actualizado_por)
      values ('personas', v_pid, r.mesa_id, jsonb_build_object('nombre', r.nombre, 'telefono', '+' || r.telefono, 'rol', v_rol_p, 'comite', coalesce(r.comite,''),
              'mesaId', r.mesa_id, 'user_id', r.user_id::text, 'registro', to_char(now() at time zone 'America/Bogota','YYYY-MM-DD')), null)
      on conflict (col, id) do nothing;
    elsif v_rol_p = 'Capitán' then
      update docs set data = data || jsonb_build_object('rol', 'Capitán'), actualizado = now() where col = 'personas' and id = v_pid;
    end if;
  end if;
  insert into mesas_miembros (mesa_id, user_id, rol, comite, persona_id) values (r.mesa_id, r.user_id, r.rol, r.comite, v_pid)
  on conflict (mesa_id, user_id, rol) do update set comite = excluded.comite, persona_id = coalesce(excluded.persona_id, mesas_miembros.persona_id);
  update registros set persona_id = v_pid, aprobado = coalesce(aprobado, now()) where codigo = r.codigo;
  update invitaciones set usos = usos + 1 where id = r.invitacion_id;
end $$;
revoke all on function privado.reg_colocar(text) from public, anon, authenticated;

create or replace function public.registro_aplicar(p_token text, p_user uuid, p_nombre text, p_telefono text,
                                                   p_comite text default null, p_zona text default null, p_ciudades text[] default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare i invitaciones; v_mesa text; v_com text; v_cod text; v_req boolean; v_tel text := regexp_replace(coalesce(p_telefono,''), '\D', '', 'g');
begin
  select * into i from invitaciones where huella = privado.bol_huella(p_token) for update;
  if not found or not i.activa or i.vence < now() then raise exception 'Este link ya no sirve. Pídele uno nuevo a quien te invitó.'; end if;
  if i.max_usos is not null and i.usos >= i.max_usos then raise exception 'Este link ya se usó.'; end if;
  if privado.reg_ocupada(i.rol, i.mesa_id, p_user) then raise exception 'Esta mesa ya tiene capitán.'; end if;
  if btrim(coalesce(p_nombre,'')) = '' then raise exception 'Escribe tu nombre'; end if;
  if length(v_tel) = 10 then v_tel := '57' || v_tel; end if;
  if length(v_tel) < 11 or length(v_tel) > 15 then raise exception 'Escribe tu número de WhatsApp con indicativo, por ejemplo 300 123 4567'; end if;
  v_mesa := case when i.rol = 'royal' then 'central' else i.mesa_id end; v_com := i.comite;
  if v_mesa is null then raise exception 'Este link ya no sirve. Pídele uno nuevo a quien te invitó.'; end if;
  if i.rol in ('capitan_comite','capitan_apoyo') then
    if p_comite is null or not (p_comite = any(privado.reg_comites(v_mesa))) then raise exception 'Escoge tu comité'; end if;
    v_com := p_comite;
  end if;
  if i.rol = 'capitan_zona' and coalesce(array_length(p_ciudades, 1), 0) = 0
     and not exists (select 1 from docs where col = 'mesas' and data->>'zona' = v_mesa) then raise exception 'Escribe al menos una ciudad de tu zona'; end if;
  -- La administración no necesita que otro la apruebe
  v_req := privado.reg_personal(i.rol) and not exists (select 1 from admins where user_id = p_user);
  -- Si llena el formulario otra vez, queda solo la última solicitud
  delete from registros where user_id = p_user and invitacion_id = i.id and requiere and aprobado is null;
  loop
    v_cod := upper(substr(translate(encode(extensions.gen_random_bytes(8), 'base64'), '+/=0O1IL', ''), 1, 6));
    exit when length(v_cod) = 6 and not exists (select 1 from registros where codigo = v_cod);
  end loop;
  insert into registros (codigo, user_id, invitacion_id, rol, mesa_id, comite, nombre, telefono, requiere, ciudades)
  values (v_cod, p_user, i.id, i.rol, v_mesa, v_com, btrim(p_nombre), v_tel, v_req, case when i.rol = 'capitan_zona' then p_ciudades end);
  if not v_req then perform privado.reg_colocar(v_cod); end if;
  return jsonb_build_object('codigo', v_cod, 'rol', i.rol, 'rol_nombre', privado.reg_nombre_rol(i.rol), 'mesa', privado.reg_mesa(v_mesa)->>'nombre', 'comite', v_com,
                            'pendiente', v_req, 'aprueba', case when v_req then privado.reg_nombre_de(i.creada_por) end);
end $$;

-- ---------- 6) Confirmar por WhatsApp y links de la cadena ----------
create or replace function privado.reg_respuesta(p_codigo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r registros; links jsonb := '[]'::jsonb; m record;
begin
  select * into strict r from registros where codigo = p_codigo;
  if r.rol = 'capitan_zona' then
    links := links || jsonb_build_object('para', 'capitan_apoyo', 'token', privado.reg_invitar('capitan_apoyo', r.mesa_id, null, null, r.user_id));
    for m in select d.id, d.data->>'ciudad' ciudad from docs d where d.col = 'mesas' and d.data->>'zona' = r.mesa_id
               and not exists (select 1 from mesas_miembros mm where mm.mesa_id = d.id and mm.rol = 'capitan_mesa') order by 2 loop
      links := links || jsonb_build_object('para', 'capitan_mesa', 'ciudad', m.ciudad, 'token', privado.reg_invitar('capitan_mesa', m.id, null, 1, r.user_id));
    end loop;
  elsif r.rol = 'capitan_mesa' then
    links := links || jsonb_build_object('para', 'capitan_comite', 'token', privado.reg_invitar('capitan_comite', r.mesa_id, null, null, r.user_id));
  elsif r.rol = 'capitan_comite' then
    links := links || jsonb_build_object('para', 'delegado', 'comite', r.comite, 'token', privado.reg_invitar('delegado', r.mesa_id, r.comite, null, r.user_id));
  end if;
  return jsonb_build_object('nombre', r.nombre, 'rol', r.rol, 'rol_nombre', privado.reg_nombre_rol(r.rol),
    'mesa', privado.reg_mesa(r.mesa_id)->>'nombre', 'ciudad', privado.reg_mesa(r.mesa_id)->>'ciudad', 'comite', r.comite, 'links', links);
end $$;
revoke all on function privado.reg_respuesta(text) from public, anon, authenticated;

create or replace function public.registro_confirmar(p_codigo text, p_tel text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r registros; v_tel text := regexp_replace(coalesce(p_tel,''), '\D', '', 'g'); ya boolean;
begin
  select * into r from registros where codigo = upper(btrim(coalesce(p_codigo,''))) for update;
  if not found then return jsonb_build_object('ok', false); end if;
  ya := r.confirmado is not null;
  -- Un código ya confirmado solo le responde al mismo WhatsApp
  if ya and r.telefono <> v_tel then return jsonb_build_object('ok', false); end if;
  if not ya then
    update registros set confirmado = now(), telefono = v_tel where codigo = r.codigo;
    if r.persona_id is not null then
      update docs set data = data || jsonb_build_object('telefono', '+' || v_tel), actualizado = now() where col = 'personas' and id = r.persona_id;
    end if;
    update auth.users set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('telefono', v_tel) where id = r.user_id;
    -- Si el asistente está en piloto con lista de números, quien se registra entra a la lista
    update ajustes set valor = jsonb_set(valor, '{solo_numeros}', (valor->'solo_numeros') || to_jsonb(v_tel))
     where clave = 'whatsapp' and jsonb_array_length(coalesce(valor->'solo_numeros', '[]'::jsonb)) > 0
       and not (valor->'solo_numeros') ? v_tel;
  end if;
  if r.requiere and r.aprobado is null then
    return jsonb_build_object('ok', true, 'ya', ya, 'pendiente', r.rechazado is null, 'rechazado', r.rechazado is not null, 'codigo', r.codigo,
      'nombre', r.nombre, 'telefono', v_tel, 'rol', r.rol, 'rol_nombre', privado.reg_nombre_rol(r.rol), 'mesa', privado.reg_mesa(r.mesa_id)->>'nombre',
      'ciudad', privado.reg_mesa(r.mesa_id)->>'ciudad', 'aprobadores', privado.reg_aprobadores(r.invitacion_id), 'links', '[]'::jsonb);
  end if;
  return privado.reg_respuesta(r.codigo) || jsonb_build_object('ok', true, 'ya', ya);
end $$;

-- ---------- 7) El sí o el no ----------
create or replace function privado.reg_decidir(p_codigo text, p_user uuid, p_si boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r registros; i invitaciones; o jsonb;
begin
  select * into r from registros where codigo = upper(btrim(coalesce(p_codigo,''))) and requiere for update;
  if not found then raise exception 'No encontré esa solicitud'; end if;
  if p_user is null or not privado.reg_aprueba(p_user, r.invitacion_id) then raise exception 'Solo quien invitó o la administración puede responder esta solicitud'; end if;
  o := jsonb_build_object('codigo', r.codigo, 'nombre', r.nombre, 'telefono', r.telefono, 'rol', r.rol, 'rol_nombre', privado.reg_nombre_rol(r.rol),
                          'mesa', privado.reg_mesa(r.mesa_id)->>'nombre', 'ciudad', privado.reg_mesa(r.mesa_id)->>'ciudad');
  if r.aprobado is not null or r.rechazado is not null then
    return o || jsonb_build_object('ok', true, 'ya', true, 'si', r.aprobado is not null); end if;
  if r.confirmado is null then raise exception 'Esa persona todavía no ha confirmado su WhatsApp'; end if;
  if p_si then
    -- En fila: dos solicitudes para la misma mesa no pasan a la vez
    perform 1 from docs where col = 'mesas' and id = r.mesa_id for update;
    select * into i from invitaciones where id = r.invitacion_id for update;
    if i.id is null or (i.max_usos is not null and i.usos >= i.max_usos) or privado.reg_ocupada(r.rol, r.mesa_id, r.user_id) then
      raise exception 'Ese cargo ya lo tiene otra persona'; end if;
    perform privado.reg_colocar(r.codigo);
  else
    update registros set rechazado = now() where codigo = r.codigo;
  end if;
  update registros set decidido_por = p_user where codigo = r.codigo;
  return o || jsonb_build_object('ok', true, 'ya', false, 'si', p_si);
end $$;
revoke all on function privado.reg_decidir(text, uuid, boolean) from public, anon, authenticated;

-- Quien escribe por WhatsApp: primero la administración (igual que el perfil del asistente)
create or replace function privado.reg_quien(p_tel text) returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce((select user_id from admins where telefono = t limit 1),
                  (select user_id from registros where telefono = t and confirmado is not null and (not requiere or aprobado is not null) order by creado limit 1))
    from (select regexp_replace(coalesce(p_tel,''), '\D', '', 'g') t) x where t <> '';
$$;
revoke all on function privado.reg_quien(text) from public, anon, authenticated;

create or replace function public.registro_decidir_wa(p_codigo text, p_tel text, p_si boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  return privado.reg_decidir(p_codigo, privado.reg_quien(p_tel), p_si);
exception when raise_exception then return jsonb_build_object('ok', false, 'motivo', sqlerrm);
end $$;
create or replace function public.registro_decidir(p_codigo text, p_si boolean) returns jsonb
language sql security definer set search_path = public as $$ select privado.reg_decidir(p_codigo, auth.uid(), p_si); $$;

-- Solicitudes que esperan el sí de esta persona
create or replace function privado.reg_pendientes(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('codigo', r.codigo, 'nombre', r.nombre, 'telefono', r.telefono, 'rol', r.rol, 'rol_nombre', privado.reg_nombre_rol(r.rol),
           'mesa', privado.reg_mesa(r.mesa_id)->>'nombre', 'ciudad', privado.reg_mesa(r.mesa_id)->>'ciudad', 'confirmado', r.confirmado is not null, 'creado', r.creado) order by r.creado), '[]'::jsonb)
    from registros r where r.requiere and r.aprobado is null and r.rechazado is null and p_user is not null and privado.reg_aprueba(p_user, r.invitacion_id);
$$;
revoke all on function privado.reg_pendientes(uuid) from public, anon, authenticated;
create or replace function public.registro_pendientes() returns jsonb
language sql stable security definer set search_path = public as $$ select privado.reg_pendientes(auth.uid()); $$;
create or replace function public.registro_pendientes_wa(p_tel text) returns jsonb
language sql stable security definer set search_path = public as $$ select privado.reg_pendientes(privado.reg_quien(p_tel)); $$;

-- Decisiones que faltan por contarle a la persona (las toma una vez; las manda wa-webhook o wa-cron)
create or replace function public.registro_avisos(p_codigo text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record; l jsonb := '[]'::jsonb;
begin
  for r in select codigo, telefono, aprobado is not null si, rol, mesa_id, nombre from registros
            where requiere and confirmado is not null and (aprobado is not null or rechazado is not null) and avisado is null
              and (p_codigo is null or codigo = p_codigo) order by creado limit 20 for update skip locked loop
    update registros set avisado = now() where codigo = r.codigo;
    l := l || (case when r.si then privado.reg_respuesta(r.codigo)
                    else jsonb_build_object('nombre', r.nombre, 'rol', r.rol, 'rol_nombre', privado.reg_nombre_rol(r.rol), 'mesa', privado.reg_mesa(r.mesa_id)->>'nombre') end
               || jsonb_build_object('codigo', r.codigo, 'telefono', r.telefono, 'si', r.si));
  end loop;
  return l;
end $$;

revoke all on function public.registro_decidir(text, boolean) from public, anon;
grant execute on function public.registro_decidir(text, boolean) to authenticated;
revoke all on function public.registro_pendientes() from public, anon;
grant execute on function public.registro_pendientes() to authenticated;
revoke all on function public.registro_decidir_wa(text, text, boolean) from public, anon, authenticated;
grant execute on function public.registro_decidir_wa(text, text, boolean) to service_role;
revoke all on function public.registro_pendientes_wa(text) from public, anon, authenticated;
grant execute on function public.registro_pendientes_wa(text) to service_role;
revoke all on function public.registro_avisos(text) from public, anon, authenticated;
grant execute on function public.registro_avisos(text) to service_role;

-- Página «Invitar»: el Diamante de Zona también ve su zona para entregar el cargo
create or replace function public.invitar_opciones() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'admin', privado.es_admin(),
    'comites', to_jsonb(privado.reg_comites()),
    'comites_digital', to_jsonb(privado.reg_comites('leadership-digital')),
    'mesas', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nombre', data->>'nombre', 'clase', coalesce(data->>'clase','local'), 'ciudad', data->>'ciudad', 'zona', data->>'zona', 'pais', data->>'pais',
                               'zona_nombre', data->>'zona_nombre', 'con_capitan', privado.reg_ocupada(case when data->>'clase' = 'zona' then 'capitan_zona' else 'capitan_mesa' end, id)) order by data->>'nombre')
                       from docs where col = 'mesas' and coalesce((data->>'prueba')::boolean, false) = false
                         and (privado.es_admin() or privado.en_mesa(id) or privado.ve_zona(id))), '[]'::jsonb),
    'roles', coalesce((select jsonb_agg(jsonb_build_object('mesa_id', mesa_id, 'rol', rol, 'comite', comite)) from mesas_miembros where user_id = auth.uid()), '[]'::jsonb));
$$;
