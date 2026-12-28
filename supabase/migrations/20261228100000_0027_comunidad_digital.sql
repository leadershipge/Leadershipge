-- 0027 · Comunidad digital: comités por clase de mesa, la mesa digital oficial de Leadership,
-- perfiles (foto y edificación guardadas una sola vez) y acciones del asistente de WhatsApp en la plataforma.
--  * Las mesas locales comparten sus comités; la administración puede agregar comités nuevos (quedan para todas).
--  * La mesa digital tiene los suyos: Oradores, Creativos, Streaming, Redes sociales y Video.
--  * asistente_accion: lo que el asistente hace en la plataforma a nombre de quien escribe, con sus mismos permisos.

-- ---------- 1) Comités por clase de mesa ----------
create table if not exists public.comites (
  clase  text not null check (clase in ('local','digital')),
  nombre text not null check (length(btrim(nombre)) between 2 and 40),
  orden  int  not null default 100,
  creado timestamptz not null default now(),
  primary key (clase, nombre)
);
alter table public.comites enable row level security;
revoke all on public.comites from public, anon, authenticated;
grant select on public.comites to authenticated;
grant select, insert, update, delete on public.comites to service_role;
drop policy if exists comites_leer on public.comites;
create policy comites_leer on public.comites for select to authenticated using (true);
insert into public.comites (clase, nombre, orden) values
  ('local','Oradores',1),('local','Comunicaciones',2),('local','Audiovisuales',3),('local','Logística',4),
  ('local','Protocolo',5),('local','Finanzas',6),('local','Atención al orador',7),
  ('digital','Oradores',1),('digital','Creativos',2),('digital','Streaming',3),('digital','Redes sociales',4),('digital','Video',5)
on conflict do nothing;

-- Clase de comités de una mesa: la digital tiene los suyos; las locales y las de zona usan los de las mesas locales
create or replace function privado.reg_clase_comites(p_mesa text) returns text
language sql stable security definer set search_path = public as $$
  select case when privado.reg_mesa(p_mesa)->>'clase' = 'digital' then 'digital' else 'local' end;
$$;
create or replace function privado.reg_comites() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(nombre order by orden, nombre), '{}') from comites where clase = 'local';
$$;
create or replace function privado.reg_comites(p_mesa text) returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(nombre order by orden, nombre), '{}') from comites where clase = privado.reg_clase_comites(p_mesa);
$$;

-- ---------- 2) La mesa digital oficial ----------
insert into public.docs (col, id, mesa_id, data)
values ('mesas', 'leadership-digital', 'leadership-digital',
        jsonb_build_object('clase','digital','nombre','Mesa digital Leadership','ciudad','Digital','pais','Colombia','tipo','D',
                           'descripcion','Comunidad digital oficial: eventos virtuales semanales, flyers, streaming y oradores.'))
on conflict do nothing;

-- ---------- 3) Funciones que validan comités: ahora según la mesa ----------
CREATE OR REPLACE FUNCTION public.invitacion_crear(p_rol text, p_mesa text DEFAULT NULL::text, p_comite text DEFAULT NULL::text, p_ciudad text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    if p_comite is null or not (p_comite = any(privado.reg_comites(v_mesa))) then raise exception 'Escoge el comité'; end if;
    if not (adm or exists (select 1 from mesas_miembros where user_id = u and mesa_id = v_mesa and rol in ('capitan_mesa','capitan_comite') and (rol = 'capitan_mesa' or comite = p_comite))) then
      raise exception 'Solo el capitán de ese comité invita a sus delegados'; end if;
  end if;
  t := privado.reg_invitar(p_rol, v_mesa, case when p_rol = 'delegado' then p_comite end, v_max, u);
  return jsonb_build_object('token', t, 'rol', p_rol, 'rol_nombre', privado.reg_nombre_rol(p_rol), 'mesa_id', v_mesa,
                            'mesa', privado.reg_mesa(v_mesa)->>'nombre', 'comite', case when p_rol = 'delegado' then p_comite end,
                            'un_uso', v_max = 1);
end $function$;

CREATE OR REPLACE FUNCTION public.invitacion_ver(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare i invitaciones; m jsonb; z jsonb;
begin
  select * into i from invitaciones where huella = privado.bol_huella(p_token);
  if not found then return jsonb_build_object('ok', false, 'motivo', 'Este link no existe. Pídele uno nuevo a quien te invitó.'); end if;
  if not i.activa or i.vence < now() then return jsonb_build_object('ok', false, 'motivo', 'Este link ya venció. Pídele uno nuevo a quien te invitó.'); end if;
  if i.max_usos is not null and i.usos >= i.max_usos then return jsonb_build_object('ok', false, 'motivo', 'Este link ya se usó. Si eres tú, entra a la plataforma con tu correo y contraseña.'); end if;
  m := privado.reg_mesa(i.mesa_id);
  z := privado.reg_mesa(m->>'zona');
  return jsonb_build_object('ok', true, 'rol', i.rol, 'rol_nombre', privado.reg_nombre_rol(i.rol),
    'mesa', m->>'nombre', 'ciudad', m->>'ciudad', 'zona', coalesce(z->>'nombre', case when m->>'clase' = 'zona' then m->>'nombre' end),
    'comite', i.comite, 'pide_comite', i.rol in ('capitan_comite','capitan_apoyo'), 'pide_zona', i.rol = 'capitan_zona',
    'comites', to_jsonb(privado.reg_comites(i.mesa_id)), 'vence', i.vence);
end $function$;

CREATE OR REPLACE FUNCTION public.registro_aplicar(p_token text, p_user uuid, p_nombre text, p_telefono text, p_comite text DEFAULT NULL::text, p_zona text DEFAULT NULL::text, p_ciudades text[] DEFAULT NULL::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare i invitaciones; v_mesa text; v_com text; v_rol_p text; v_pid text; v_cod text; c text; v_tel text := regexp_replace(coalesce(p_telefono,''), '\D', '', 'g');
begin
  select * into i from invitaciones where huella = privado.bol_huella(p_token) for update;
  if not found or not i.activa or i.vence < now() then raise exception 'Este link ya no sirve. Pídele uno nuevo a quien te invitó.'; end if;
  if i.max_usos is not null and i.usos >= i.max_usos then raise exception 'Este link ya se usó.'; end if;
  if btrim(coalesce(p_nombre,'')) = '' then raise exception 'Escribe tu nombre'; end if;
  if length(v_tel) = 10 then v_tel := '57' || v_tel; end if;
  if length(v_tel) < 11 or length(v_tel) > 15 then raise exception 'Escribe tu número de WhatsApp con indicativo, por ejemplo 300 123 4567'; end if;
  v_mesa := i.mesa_id; v_com := i.comite;
  if i.rol in ('capitan_comite','capitan_apoyo') then
    if p_comite is null or not (p_comite = any(privado.reg_comites(v_mesa))) then raise exception 'Escoge tu comité'; end if;
    v_com := p_comite;
  end if;
  if i.rol = 'royal' then v_mesa := 'central';
  elsif i.rol = 'capitan_zona' then
    if btrim(coalesce(p_zona,'')) = '' then raise exception 'Escribe el nombre de tu zona'; end if;
    if coalesce(array_length(p_ciudades, 1), 0) = 0 then raise exception 'Escribe al menos una ciudad de tu zona'; end if;
    v_mesa := 'zona-' || privado.reg_slug(p_zona);
    insert into docs (col, id, mesa_id, data, actualizado_por)
    values ('mesas', v_mesa, v_mesa, jsonb_build_object('clase','zona','nombre','Platinos y Diamantes · '||initcap(btrim(p_zona)),'zona_nombre',initcap(btrim(p_zona)),
            'pais','Colombia','creada', to_char(now() at time zone 'America/Bogota','YYYY-MM-DD')), null)
    on conflict (col, id) do nothing;
    foreach c in array p_ciudades loop
      if btrim(coalesce(c,'')) <> '' then perform privado.reg_mesa_local(c, v_mesa); end if;
    end loop;
    update docs set data = data || jsonb_build_object('ciudades', (select coalesce(jsonb_agg(d.data->>'ciudad' order by d.data->>'ciudad'), '[]'::jsonb) from docs d where d.col = 'mesas' and d.data->>'zona' = v_mesa))
     where col = 'mesas' and id = v_mesa;
  end if;
  -- La persona en la mesa (el asistente de WhatsApp la reconoce por este celular)
  if i.rol <> 'royal' then
    v_rol_p := case i.rol when 'capitan_mesa' then 'Capitán' when 'capitan_zona' then 'Capitán' when 'delegado' then 'Miembro de comité' else 'Coordinador de comité' end;
    select id into v_pid from docs where col = 'personas' and mesa_id = v_mesa and data->>'user_id' = p_user::text limit 1;
    if v_pid is null then
      v_pid := 'u-' || substr(md5(p_user::text || v_mesa), 1, 12);
      insert into docs (col, id, mesa_id, data, actualizado_por)
      values ('personas', v_pid, v_mesa, jsonb_build_object('nombre', btrim(p_nombre), 'telefono', '+' || v_tel, 'rol', v_rol_p, 'comite', coalesce(v_com,''),
              'mesaId', v_mesa, 'user_id', p_user::text, 'registro', to_char(now() at time zone 'America/Bogota','YYYY-MM-DD')), null)
      on conflict (col, id) do nothing;
    elsif v_rol_p = 'Capitán' then
      update docs set data = data || jsonb_build_object('rol', 'Capitán'), actualizado = now() where col = 'personas' and id = v_pid;
    end if;
  end if;
  insert into mesas_miembros (mesa_id, user_id, rol, comite, persona_id) values (v_mesa, p_user, i.rol, v_com, v_pid)
  on conflict (mesa_id, user_id, rol) do update set comite = excluded.comite, persona_id = coalesce(excluded.persona_id, mesas_miembros.persona_id);
  update invitaciones set usos = usos + 1 where id = i.id;
  loop
    v_cod := upper(substr(translate(encode(extensions.gen_random_bytes(8), 'base64'), '+/=0O1IL', ''), 1, 6));
    exit when length(v_cod) = 6 and not exists (select 1 from registros where codigo = v_cod);
  end loop;
  insert into registros (codigo, user_id, invitacion_id, rol, mesa_id, comite, persona_id, nombre, telefono)
  values (v_cod, p_user, i.id, i.rol, v_mesa, v_com, v_pid, btrim(p_nombre), v_tel);
  return jsonb_build_object('codigo', v_cod, 'rol', i.rol, 'rol_nombre', privado.reg_nombre_rol(i.rol), 'mesa', privado.reg_mesa(v_mesa)->>'nombre', 'comite', v_com);
end $function$;

CREATE OR REPLACE FUNCTION public.invitar_opciones()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'admin', privado.es_admin(),
    'comites', to_jsonb(privado.reg_comites()),
    'comites_digital', to_jsonb(privado.reg_comites('leadership-digital')),
    'mesas', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nombre', data->>'nombre', 'clase', coalesce(data->>'clase','local'), 'ciudad', data->>'ciudad', 'zona', data->>'zona') order by data->>'nombre')
                       from docs where col = 'mesas' and coalesce((data->>'prueba')::boolean, false) = false
                         and (privado.es_admin() or privado.en_mesa(id))), '[]'::jsonb),
    'roles', coalesce((select jsonb_agg(jsonb_build_object('mesa_id', mesa_id, 'rol', rol, 'comite', comite)) from mesas_miembros where user_id = auth.uid()), '[]'::jsonb));
$function$;

-- ---------- 4) Perfiles: foto y edificación, guardadas una sola vez ----------
create table if not exists public.perfiles (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  foto        text,
  edificacion text,
  actualizado timestamptz not null default now()
);
alter table public.perfiles enable row level security;
revoke all on public.perfiles from public, anon, authenticated;
grant select on public.perfiles to authenticated;
grant select, insert, update, delete on public.perfiles to service_role;
drop policy if exists perfiles_leer on public.perfiles;
create policy perfiles_leer on public.perfiles for select to authenticated
  using (user_id = auth.uid() or privado.es_admin());
-- Lo que ya subieron los Royal al registrarse
insert into public.perfiles (user_id, foto, edificacion)
  select distinct on (user_id) user_id, foto, edificacion from public.registros
   where user_id is not null and (foto is not null or edificacion is not null) order by user_id, creado desc
on conflict (user_id) do nothing;

-- Guarda la foto o la edificación de una persona (lo usan el registro y el asistente; solo el servidor)
create or replace function public.perfil_guardar(p_user uuid, p_foto text default null, p_edificacion text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_edi text := nullif(left(btrim(coalesce(p_edificacion,'')), 2000), '');
begin
  if p_user is null then raise exception 'Falta la persona'; end if;
  insert into perfiles (user_id, foto, edificacion) values (p_user, nullif(p_foto,''), v_edi)
  on conflict (user_id) do update set foto = coalesce(nullif(excluded.foto,''), perfiles.foto),
                                      edificacion = coalesce(excluded.edificacion, perfiles.edificacion), actualizado = now();
  return (select jsonb_build_object('foto', foto is not null, 'edificacion', edificacion is not null) from perfiles where user_id = p_user);
end $$;
revoke all on function public.perfil_guardar(uuid, text, text) from public, anon, authenticated;
grant execute on function public.perfil_guardar(uuid, text, text) to service_role;

-- Datos que la plataforma necesita de una persona según sus cargos y que todavía no tiene
create or replace function privado.perfil_faltan(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select 'foto' x where exists (select 1 from mesas_miembros where user_id = p_user and rol in ('royal','orador'))
                      and coalesce((select foto from perfiles where user_id = p_user), '') = ''
    union all
    select 'edificacion' where exists (select 1 from mesas_miembros where user_id = p_user and rol in ('royal','orador'))
                      and coalesce((select edificacion from perfiles where user_id = p_user), '') = '') t;
$$;

-- Lista de Diamantes Royal (administración): ahora lee la foto y la edificación del perfil
create or replace function public.royales_lista() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not privado.es_admin() then raise exception 'Solo la administración ve esta lista'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('nombre', r.nombre, 'foto', coalesce(pf.foto, r.foto),
                                                      'edificacion', coalesce(pf.edificacion, r.edificacion),
                                                      'confirmado', r.confirmado is not null, 'creado', r.creado) order by r.nombre)
                     from registros r left join perfiles pf on pf.user_id = r.user_id where r.rol = 'royal'), '[]'::jsonb);
end $$;

-- ---------- 5) Perfil para el asistente: también lo que falta, sus próximos eventos y los comités ----------
create or replace function public.asistente_perfil(p_tel text) returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare v_tel text := regexp_replace(coalesce(p_tel,''), '\D', '', 'g'); u uuid; v_nombre text; v_rango text; roles jsonb; adm boolean; evs jsonb;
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
revoke all on function public.asistente_perfil(text) from public, anon, authenticated;
grant execute on function public.asistente_perfil(text) to service_role;

-- ---------- 6) Acciones del asistente en la plataforma (a nombre de quien escribe, con sus permisos) ----------
create or replace function privado.ev_tipo_nombre(t text) returns text language sql immutable set search_path = '' as $$
  select case t when 'super-sabado' then 'Súper Sábado' when 'open' then 'Open' when 'super-meeting' then 'Super Meeting'
                when 'coffee' then 'Coffee grupal' when 'academia' then 'Academia de liderazgo' when 'seminario' then 'Seminario de inducción y bienvenida'
                when 'basicos' then 'Básicos' when 'master-class' then 'Master class' when 'panel-salud' then 'Panel de salud'
                when 'virtual' then 'Evento virtual' else null end;
$$;
-- ¿Puede esta persona crear o cambiar eventos de la mesa? Administración, su capitán de mesa o el capitán de zona de esa mesa.
create or replace function privado.puede_eventos(p_user uuid, p_mesa text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = p_user)
      or exists (select 1 from mesas_miembros where user_id = p_user and mesa_id = p_mesa and rol = 'capitan_mesa')
      or exists (select 1 from mesas_miembros mm where mm.user_id = p_user and mm.rol = 'capitan_zona' and mm.mesa_id = privado.reg_mesa(p_mesa)->>'zona');
$$;

create or replace function public.asistente_accion(p_user uuid, p_accion text, p_args jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a jsonb := coalesce(p_args, '{}'::jsonb); adm boolean := exists (select 1 from admins where user_id = p_user);
        v_mesa text; v_tipo text; v_fecha date; v_hora text; v_nom text; v_id text; e docs; v_clase text; mes text[] := array['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
begin
  if p_user is null then raise exception 'Falta la persona'; end if;

  if p_accion = 'comite_crear' then
    if not adm then raise exception 'Solo la administración crea comités'; end if;
    v_clase := case when a->>'para' = 'mesa_digital' then 'digital' else 'local' end;
    v_nom := initcap(btrim(coalesce(a->>'nombre','')));
    if length(v_nom) < 2 or length(v_nom) > 40 then raise exception 'Escribe el nombre del comité'; end if;
    if exists (select 1 from comites where clase = v_clase and lower(nombre) = lower(v_nom)) then raise exception 'Ese comité ya existe'; end if;
    insert into comites (clase, nombre, orden) values (v_clase, v_nom, (select coalesce(max(orden),0) + 1 from comites where clase = v_clase));
    return jsonb_build_object('ok', true, 'comite', v_nom, 'para', case v_clase when 'digital' then 'la mesa digital' else 'todas las mesas locales' end,
                              'comites', to_jsonb(array(select nombre from comites where clase = v_clase order by orden, nombre)));

  elsif p_accion = 'evento_crear' then
    v_mesa := nullif(btrim(coalesce(a->>'mesa_id','')), '');
    if v_mesa is null or privado.reg_mesa(v_mesa) is null then raise exception 'Escoge la mesa del evento'; end if;
    if privado.reg_mesa(v_mesa)->>'clase' = 'zona' then raise exception 'Los eventos van en una mesa local o en la mesa digital'; end if;
    if not privado.puede_eventos(p_user, v_mesa) then raise exception 'Solo el capitán de la mesa, su capitán de zona o la administración crean eventos'; end if;
    v_tipo := coalesce(nullif(a->>'tipo',''), case when privado.reg_mesa(v_mesa)->>'clase' = 'digital' then 'virtual' end);
    if privado.ev_tipo_nombre(v_tipo) is null then raise exception 'Tipo de evento no válido'; end if;
    begin v_fecha := (a->>'fecha')::date; exception when others then raise exception 'Escribe la fecha como AAAA-MM-DD'; end;
    if v_fecha is null then raise exception 'Falta la fecha'; end if;
    if v_fecha < (now() at time zone 'America/Bogota')::date then raise exception 'Esa fecha ya pasó'; end if;
    v_hora := nullif(btrim(coalesce(a->>'hora','')), '');
    if v_hora is not null and v_hora !~ '^([01]?\d|2[0-3]):[0-5]\d$' then raise exception 'Escribe la hora en formato 24 h, por ejemplo 19:30'; end if;
    v_nom := coalesce(nullif(btrim(a->>'nombre'),''), privado.ev_tipo_nombre(v_tipo) || ' · ' || initcap(mes[extract(month from v_fecha)::int]));
    v_id := 'wa-' || replace(gen_random_uuid()::text, '-', '');
    insert into docs (col, id, mesa_id, data) values ('eventos', v_id, v_mesa, jsonb_strip_nulls(jsonb_build_object(
      'mesaId', v_mesa, 'tipo', v_tipo, 'nombre', v_nom, 'nombreAuto', a->>'nombre' is null, 'fecha', to_char(v_fecha,'YYYY-MM-DD'),
      'horaInicio', v_hora, 'hora', v_hora, 'lugar', nullif(btrim(coalesce(a->>'lugar','')), ''),
      'formato', case when privado.reg_mesa(v_mesa)->>'clase' = 'digital' or a->>'virtual' = 'true' then 'virtual' end,
      'estado', 'BORRADOR', 'creado', to_char(now() at time zone 'America/Bogota','YYYY-MM-DD'), 'fichaPaso', 0, 'tareasCreadas', false,
      'delegados', '{}'::jsonb, 'oradorConfirmado', false, 'actualizado', now(), 'origen', 'whatsapp', 'creadoPor', p_user)));
    return jsonb_build_object('ok', true, 'evento_id', v_id, 'nombre', v_nom, 'fecha', to_char(v_fecha,'YYYY-MM-DD'), 'hora', v_hora,
                              'lugar', a->>'lugar', 'mesa', privado.reg_mesa(v_mesa)->>'nombre', 'estado', 'borrador');

  elsif p_accion = 'evento_cambiar' then
    select * into e from docs where col = 'eventos' and id = a->>'evento_id';
    if e.id is null then raise exception 'No encontré ese evento'; end if;
    if not privado.puede_eventos(p_user, e.mesa_id) then raise exception 'Solo el capitán de la mesa, su capitán de zona o la administración cambian eventos'; end if;
    if a ? 'fecha' then
      begin v_fecha := (a->>'fecha')::date; exception when others then raise exception 'Escribe la fecha como AAAA-MM-DD'; end;
      if v_fecha < (now() at time zone 'America/Bogota')::date then raise exception 'Esa fecha ya pasó'; end if;
    end if;
    v_hora := nullif(btrim(coalesce(a->>'hora','')), '');
    if v_hora is not null and v_hora !~ '^([01]?\d|2[0-3]):[0-5]\d$' then raise exception 'Escribe la hora en formato 24 h, por ejemplo 19:30'; end if;
    update docs set data = data || jsonb_strip_nulls(jsonb_build_object(
        'fecha', to_char(v_fecha,'YYYY-MM-DD'), 'horaInicio', v_hora, 'hora', v_hora, 'lugar', nullif(btrim(coalesce(a->>'lugar','')), ''),
        'nombre', nullif(btrim(coalesce(a->>'nombre','')), ''), 'actualizado', now())), actualizado = now()
     where col = 'eventos' and id = e.id returning * into e;
    return jsonb_build_object('ok', true, 'evento_id', e.id, 'nombre', e.data->>'nombre', 'fecha', e.data->>'fecha', 'hora', e.data->>'horaInicio', 'lugar', e.data->>'lugar');

  elsif p_accion = 'perfil_edificacion' then
    if length(btrim(coalesce(a->>'edificacion',''))) < 20 then raise exception 'La edificación está muy corta'; end if;
    return public.perfil_guardar(p_user, null, a->>'edificacion') || jsonb_build_object('ok', true);

  elsif p_accion = 'mesa_crear' then
    if not adm then raise exception 'Solo la administración crea mesas'; end if;
    v_mesa := privado.reg_mesa_local(a->>'ciudad', nullif(a->>'zona_id',''));
    return jsonb_build_object('ok', true, 'mesa_id', v_mesa, 'mesa', privado.reg_mesa(v_mesa)->>'nombre');
  end if;
  raise exception 'Acción no disponible';
end $$;
revoke all on function public.asistente_accion(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.asistente_accion(uuid, text, jsonb) to service_role;
