-- 0019 · Registro por invitación en cadena (fase 2 y 3 del plan de registro).
-- * Roles nuevos: capitán de zona (mesa de Platinos y Diamantes) y capitán de apoyo (uno por comité en la zona).
-- * Las mesas locales guardan su zona en docs(mesas).data.zona; el capitán de zona y los de apoyo ven las mesas de su zona.
-- * Los Diamantes Royal pasan a ser de solo lectura: ven todo, no escriben nada (la administración sí).
-- * Invitaciones: links por rol con vencimiento; el registro lo hace la Edge Function «registro» (rol de servicio),
--   y el número se confirma escribiéndole «CONFIRMAR <código>» al asistente de WhatsApp.

-- ---------- 1) roles ----------
alter table public.mesas_miembros drop constraint if exists mesas_miembros_rol_check;
alter table public.mesas_miembros add constraint mesas_miembros_rol_check
  check (rol in ('royal','capitan_zona','capitan_apoyo','capitan_mesa','capitan_comite','delegado','orador'));

-- ¿El usuario pertenece a esta mesa? También si es capitán de zona o de apoyo de la zona de esa mesa.
create or replace function privado.en_mesa(m text) returns boolean
language sql stable security definer set search_path = public as $$
  select m is not null and (
    exists (select 1 from mesas_miembros where user_id = auth.uid() and mesa_id = m)
    or exists (select 1 from mesas_miembros mm
                 join docs d on d.col = 'mesas' and d.id = m and d.data->>'zona' = mm.mesa_id
               where mm.user_id = auth.uid() and mm.rol in ('capitan_zona','capitan_apoyo')));
$$;

-- Permisos configurables: el capitán de zona cuenta como capitán de mesa en su zona y el de apoyo como capitán de comité.
create or replace function privado.puede(accion text, m text default null) returns boolean
language sql stable security definer set search_path = public as $$
  select privado.es_admin() or exists (
    select 1 from mesas_miembros mm
      join ajustes a on a.clave = 'permisos'
      cross join lateral jsonb_array_elements_text(coalesce(a.valor->accion, '[]'::jsonb)) p(x)
    where mm.user_id = auth.uid()
      and (m is null or mm.mesa_id = m or mm.rol = 'royal'
           or (mm.rol in ('capitan_zona','capitan_apoyo')
               and exists (select 1 from docs d where d.col = 'mesas' and d.id = m and d.data->>'zona' = mm.mesa_id)))
      and (p.x = case mm.rol when 'capitan_zona' then 'capitan_mesa' when 'capitan_apoyo' then 'capitan_comite' else mm.rol end
           or (mm.comite is not null and p.x = 'comite:' || mm.comite)));
$$;

-- ---------- 2) Royal de solo lectura ----------
drop policy if exists docs_crear on public.docs;
drop policy if exists docs_editar on public.docs;
drop policy if exists docs_borrar on public.docs;
create policy docs_crear on public.docs for insert to authenticated
  with check (privado.es_admin() or privado.en_mesa(mesa_id));
create policy docs_editar on public.docs for update to authenticated
  using (privado.es_admin() or privado.en_mesa(mesa_id))
  with check (privado.es_admin() or privado.en_mesa(mesa_id));
create policy docs_borrar on public.docs for delete to authenticated
  using (privado.es_admin() or privado.en_mesa(mesa_id));

drop policy if exists miembros_royal on public.mesas_miembros;
drop policy if exists miembros_admin on public.mesas_miembros;
create policy miembros_admin on public.mesas_miembros for all to authenticated
  using (privado.es_admin()) with check (privado.es_admin());

drop policy if exists la_mesa_crear  on storage.objects;
drop policy if exists la_mesa_editar on storage.objects;
drop policy if exists la_mesa_borrar on storage.objects;
create policy la_mesa_crear on storage.objects for insert to authenticated
  with check (bucket_id = 'mesa' and (privado.es_admin() or privado.en_mesa(split_part(name, '/', 2))));
create policy la_mesa_editar on storage.objects for update to authenticated
  using      (bucket_id = 'mesa' and (privado.es_admin() or privado.en_mesa(split_part(name, '/', 2))))
  with check (bucket_id = 'mesa' and (privado.es_admin() or privado.en_mesa(split_part(name, '/', 2))));
create policy la_mesa_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'mesa' and (privado.es_admin() or privado.en_mesa(split_part(name, '/', 2))));

-- Los permisos que escriben ya no incluyen a los Royal (ver calificaciones y la boletería se quedan como estaban).
update public.ajustes set valor = (
  select jsonb_object_agg(k, case when k in ('calificaciones_ver','boletas_gestionar') then v
                                  else coalesce((select jsonb_agg(x) from jsonb_array_elements(v) x where x <> '"royal"'::jsonb), '[]'::jsonb) end)
  from jsonb_each(valor) e(k, v))
where clave = 'permisos';

-- ---------- 3) invitaciones y registros ----------
create table if not exists public.invitaciones (
  id         uuid primary key default gen_random_uuid(),
  huella     text not null unique,            -- sha256 del token: el link nunca se guarda en claro
  rol        text not null check (rol in ('royal','capitan_zona','capitan_apoyo','capitan_mesa','capitan_comite','delegado')),
  mesa_id    text,                            -- zona (capitan_apoyo) o mesa local (capitan_mesa, capitan_comite, delegado)
  comite     text,                            -- fijo para delegados
  max_usos   int,                             -- null = sin límite (links para grupos)
  usos       int not null default 0,
  creada_por uuid,
  creado     timestamptz not null default now(),
  vence      timestamptz not null default now() + interval '30 days',
  activa     boolean not null default true
);
create table if not exists public.registros (
  codigo        text primary key,             -- lo que la persona le escribe al asistente: CONFIRMAR <codigo>
  user_id       uuid not null references auth.users(id) on delete cascade,
  invitacion_id uuid references public.invitaciones(id) on delete set null,
  rol           text not null,
  mesa_id       text,
  comite        text,
  persona_id    text,
  nombre        text,
  telefono      text,
  creado        timestamptz not null default now(),
  confirmado    timestamptz
);
alter table public.invitaciones enable row level security;
alter table public.registros enable row level security;
revoke all on public.invitaciones, public.registros from public, anon, authenticated;
grant select, insert, update, delete on public.invitaciones, public.registros to service_role;

create or replace function privado.reg_comites() returns text[] language sql immutable set search_path = '' as $$
  select array['Oradores','Comunicaciones','Audiovisuales','Logística','Protocolo','Finanzas','Atención al orador'];
$$;
create or replace function privado.reg_slug(t text) returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(lower(translate(coalesce(t,''), 'ÁÀÄÂÉÈËÊÍÌÏÎÓÒÖÔÚÙÜÛÑáàäâéèëêíìïîóòöôúùüûñ', 'AAAAEEEEIIIIOOOOUUUUNaaaaeeeeiiiioooouuuun')), '[^a-z0-9]+', '-', 'g'), '-');
$$;
create or replace function privado.reg_nombre_rol(r text) returns text language sql immutable set search_path = '' as $$
  select case r when 'royal' then 'Diamante Royal' when 'capitan_zona' then 'Capitán de zona'
                when 'capitan_apoyo' then 'Capitán de apoyo' when 'capitan_mesa' then 'Capitán de mesa local'
                when 'capitan_comite' then 'Capitán de comité' when 'delegado' then 'Delegado' else r end;
$$;
create or replace function privado.reg_mesa(m text) returns jsonb language sql stable security definer set search_path = public as $$
  select data || jsonb_build_object('id', id) from docs where col = 'mesas' and id = m;
$$;

-- Crea la mesa local de una ciudad si no existe (y la deja en la zona, si se da y la mesa no tenía zona).
create or replace function privado.reg_mesa_local(p_ciudad text, p_zona text default null) returns text
language plpgsql security definer set search_path = public as $$
declare v_id text := privado.reg_slug(p_ciudad); v_c text := initcap(btrim(p_ciudad));
begin
  if v_id = '' then raise exception 'Escribe el nombre de la ciudad'; end if;
  if v_id in ('central','zona') or v_id like 'zona-%' then raise exception 'Ese nombre de ciudad no se puede usar'; end if;
  insert into docs (col, id, mesa_id, data, actualizado_por)
  values ('mesas', v_id, v_id, jsonb_build_object('clase','local','ciudad',v_c,'nombre','Mesa local · '||v_c,'pais','Colombia',
          'creada', to_char(now() at time zone 'America/Bogota','YYYY-MM-DD')) || case when p_zona is null then '{}'::jsonb else jsonb_build_object('zona', p_zona) end, null)
  on conflict (col, id) do update set data = case when p_zona is not null and coalesce(docs.data->>'zona','') = ''
                                                  then docs.data || jsonb_build_object('zona', p_zona) else docs.data end,
                                      actualizado = now();
  return v_id;
end $$;

-- Nueva invitación (devuelve el token en claro una sola vez).
create or replace function privado.reg_invitar(p_rol text, p_mesa text, p_comite text, p_max int, p_por uuid) returns text
language plpgsql volatile security definer set search_path = public as $$
declare t text := privado.bol_token();
begin
  insert into invitaciones (huella, rol, mesa_id, comite, max_usos, creada_por)
  values (privado.bol_huella(t), p_rol, p_mesa, p_comite, p_max, p_por);
  return t;
end $$;

-- ¿Quién puede crear qué invitación?
--   admin: todas · capitán de zona: apoyo de su zona y capitán de mesa de sus ciudades
--   capitán de mesa local: capitanes de comité de su mesa · capitán de comité: delegados de su comité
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
      if v_mesa is null or not exists (select 1 from mesas_miembros where user_id = u and mesa_id = v_zona and rol = 'capitan_zona') then
        raise exception 'Solo la administración o el capitán de la zona invitan al capitán de una mesa local'; end if;
    end if;
    if v_mesa is null then v_mesa := privado.reg_mesa_local(p_ciudad, null);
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

-- Qué invitaciones puede crear la persona (para la página «Invitar»)
create or replace function public.invitar_opciones() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'admin', privado.es_admin(),
    'comites', to_jsonb(privado.reg_comites()),
    'mesas', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nombre', data->>'nombre', 'clase', coalesce(data->>'clase','local'), 'ciudad', data->>'ciudad', 'zona', data->>'zona') order by data->>'nombre')
                       from docs where col = 'mesas' and coalesce((data->>'prueba')::boolean, false) = false
                         and (privado.es_admin() or privado.en_mesa(id))), '[]'::jsonb),
    'roles', coalesce((select jsonb_agg(jsonb_build_object('mesa_id', mesa_id, 'rol', rol, 'comite', comite)) from mesas_miembros where user_id = auth.uid()), '[]'::jsonb));
$$;

-- Lo que ve quien abre un link (sin sesión)
create or replace function public.invitacion_ver(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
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
    'comites', to_jsonb(privado.reg_comites()), 'vence', i.vence);
end $$;

-- La Edge Function «registro», ya con el usuario creado o comprobado, aplica la invitación.
create or replace function public.registro_aplicar(p_token text, p_user uuid, p_nombre text, p_telefono text,
                                                   p_comite text default null, p_zona text default null, p_ciudades text[] default null)
returns jsonb language plpgsql security definer set search_path = public as $$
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
    if p_comite is null or not (p_comite = any(privado.reg_comites())) then raise exception 'Escoge tu comité'; end if;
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
end $$;

-- El asistente recibe «CONFIRMAR <código>» desde el celular de la persona: el número queda confirmado
-- y se crean los links que esa persona debe reenviar (la cadena).
create or replace function public.registro_confirmar(p_codigo text, p_tel text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r registros; v_tel text := regexp_replace(coalesce(p_tel,''), '\D', '', 'g'); links jsonb := '[]'::jsonb; m record; ya boolean;
begin
  select * into r from registros where codigo = upper(btrim(coalesce(p_codigo,''))) for update;
  if not found then return jsonb_build_object('ok', false); end if;
  ya := r.confirmado is not null;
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
  return jsonb_build_object('ok', true, 'ya', ya, 'nombre', r.nombre, 'rol', r.rol, 'rol_nombre', privado.reg_nombre_rol(r.rol),
    'mesa', privado.reg_mesa(r.mesa_id)->>'nombre', 'ciudad', privado.reg_mesa(r.mesa_id)->>'ciudad', 'comite', r.comite, 'links', links);
end $$;

-- Usuario existente por correo (para sumar el rol nuevo en vez de crear otra cuenta)
create or replace function public.usuario_por_correo(p_correo text) returns uuid
language sql stable security definer set search_path = public, auth as $$
  select id from auth.users where lower(email) = lower(btrim(coalesce(p_correo,''))) limit 1;
$$;

revoke all on function public.invitacion_crear(text, text, text, text) from public, anon;
grant execute on function public.invitacion_crear(text, text, text, text) to authenticated;
revoke all on function public.invitar_opciones() from public, anon;
grant execute on function public.invitar_opciones() to authenticated;
revoke all on function public.invitacion_ver(text) from public;
grant execute on function public.invitacion_ver(text) to anon, authenticated;
revoke all on function public.registro_aplicar(text, uuid, text, text, text, text, text[]) from public, anon, authenticated;
grant execute on function public.registro_aplicar(text, uuid, text, text, text, text, text[]) to service_role;
revoke all on function public.registro_confirmar(text, text) from public, anon, authenticated;
grant execute on function public.registro_confirmar(text, text) to service_role;
revoke all on function public.usuario_por_correo(text) from public, anon, authenticated;
grant execute on function public.usuario_por_correo(text) to service_role;
revoke all on function privado.reg_invitar(text, text, text, int, uuid) from public, anon, authenticated;
revoke all on function privado.reg_mesa_local(text, text) from public, anon, authenticated;
