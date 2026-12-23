-- Leadership Las Américas · 0015: arreglos de seguridad de la boletería (revisión del PR #12).
-- 1. Solo administración y Diamantes Royal crean eventos de boletería. Antes un capitán de mesa o Finanzas podía
--    crear uno por RPC y, desde ahí, ponerle a una compra el correo de otra persona y quedarse con su cuenta.
-- 2. El equipo de un evento no cambia correos, celulares ni contraseñas de alguien que tiene compras en otro evento
--    que no maneja. Y una invitación ya no borra la cuenta de un correo que tiene compras en otros eventos.
-- 3. «No está en el banco» (rechazo) libera los cupos siempre, también los de pedidos sin comprobante.
-- 4. Apartar cupos sin pagar: máximo 100 entradas por conexión (sin límite por persona: alguien puede comprar muchas).
alter table public.bol_compras add column if not exists origen text;

-- ¿El correo tiene compras o reclamos en otro evento que quien llama no maneja? (sin sesión: cualquier otro evento)
create or replace function privado.bol_correo_fuera(cor text, ev text) returns boolean language sql stable security definer set search_path = public as $$
  select cor is not null and (
    exists (select 1 from bol_compras where correo = cor and evento_id <> ev and not privado.bol_gestiona(evento_id))
    or exists (select 1 from bol_reclamos where correo = cor and evento_id <> ev and not privado.bol_gestiona(evento_id)));
$$;
revoke all on function privado.bol_correo_fuera(text, text) from public, anon, authenticated;

create or replace function public.bol_evento_guardar(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id text := p->>'id'; v_mesa text := nullif(p->>'mesa','');
begin
  if auth.uid() is null then raise exception 'Entra con tu usuario'; end if;
  if coalesce(v_id,'') !~ '^[a-z0-9-]{3,40}$' then return '{"error":"El código del evento lleva solo letras minúsculas, números y guiones."}'; end if;
  if length(btrim(coalesce(p->>'nombre',''))) not between 3 and 100 or coalesce((p->>'precio')::int,0) <= 0 or coalesce((p->>'cupos')::int,0) <= 0 then
    return '{"error":"Revisa el nombre, el precio y los cupos."}'; end if;
  if coalesce((p->>'dias')::int, 1) not between 1 and 7 then return '{"error":"El evento puede durar de 1 a 7 días."}'; end if;
  if coalesce(p->>'qr_pago','') <> '' and (left(p->>'qr_pago', 6) <> '000201' or length(p->>'qr_pago') > 1000 or coalesce(btrim(p->>'llave'),'') = '' or strpos(lower(p->>'qr_pago'), lower(btrim(p->>'llave'))) = 0) then
    return '{"error":"Ese QR no es de la llave Bre-B del evento."}'; end if;
  if coalesce(p->>'ayuda','') <> '' and privado.bol_celular(p->>'ayuda') is null then return '{"error":"Revisa el WhatsApp de ayuda."}'; end if;
  if coalesce(p->>'hoja','') <> '' and p->>'hoja' !~ '^[A-Za-z0-9_-]{20,100}$' then return '{"error":"Pega el enlace completo del archivo de control de Google."}'; end if;
  if exists (select 1 from bol_eventos where id = v_id) then
    perform privado.bol_exige(v_id);   -- la mesa de un evento ya creado no se cambia
    if (p->>'precio')::int <> (select precio from bol_eventos where id = v_id) and exists (select 1 from bol_compras where evento_id = v_id) then
      return '{"error":"Ya hay compras con este precio. Cambiarlo daña la cuenta de cupos."}'; end if;
    update bol_eventos set nombre = btrim(p->>'nombre'), precio = (p->>'precio')::int, cupos = (p->>'cupos')::int, lugar = nullif(btrim(p->>'lugar'),''),
      ayuda = case when p ? 'ayuda' then privado.bol_celular(p->>'ayuda') else ayuda end, inicio = (p->>'inicio')::timestamptz, dias = coalesce((p->>'dias')::int, 1), llave_breb = nullif(btrim(p->>'llave'),''),
      qr_pago = case when coalesce(p->>'qr_pago','') <> '' then p->>'qr_pago' when lower(llave_breb) = lower(btrim(p->>'llave')) then qr_pago end, venta = coalesce((p->>'venta')::boolean, false),
      hoja = case when p ? 'hoja' then nullif(p->>'hoja','') else hoja end, hoja_error = case when p ? 'hoja' and nullif(p->>'hoja','') is distinct from hoja then null else hoja_error end,
      lineas = case when jsonb_typeof(p->'lineas') = 'array' then (select coalesce(array_agg(n order by n), '{}') from (select distinct left(btrim(x), 100) n from jsonb_array_elements_text(p->'lineas') x where length(btrim(x)) > 2 limit 200) t) else lineas end,
      avisos = coalesce((p->>'avisos')::boolean, avisos), abierto = coalesce((p->>'abierto')::boolean, false), asignar_hasta = (p->>'hasta')::timestamptz where id = v_id;
  else
    if not privado.es_royal() then raise exception 'Solo la administración y los Diamantes Royal crean eventos de boletería'; end if;
    insert into bol_eventos (id, nombre, precio, cupos, mesa_id, lugar, inicio, dias, llave_breb, qr_pago, venta, abierto, asignar_hasta)
      values (v_id, btrim(p->>'nombre'), (p->>'precio')::int, (p->>'cupos')::int, v_mesa, nullif(btrim(p->>'lugar'),''), (p->>'inicio')::timestamptz, coalesce((p->>'dias')::int, 1),
        nullif(btrim(p->>'llave'),''), nullif(p->>'qr_pago',''), coalesce((p->>'venta')::boolean, false), coalesce((p->>'abierto')::boolean, false), (p->>'hasta')::timestamptz);
  end if;
  return '{"ok":true}';
end $$;

create or replace function public.bol_corregir_compra(p_compra uuid, p_titular text, p_correo text, p_celular text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c bol_compras; v_cor text := privado.bol_correo(p_correo); v_nom text := btrim(regexp_replace(coalesce(p_titular,''), '\s+', ' ', 'g'));
begin
  select * into c from bol_compras where id = p_compra for update;
  perform privado.bol_exige(c.evento_id);
  if v_cor is not null and (v_cor is distinct from c.correo or btrim(coalesce(p_celular,'')) <> '') and privado.bol_correo_fuera(v_cor, c.evento_id) then
    return '{"error":"Ese correo tiene compras en otro evento que no manejas. Pídele el cambio a la administración."}'; end if;
  if length(v_nom) not between 3 and 100 then return '{"error":"Revisa el nombre."}'; end if;
  if v_cor is null and (btrim(coalesce(p_correo,'')) <> '' or c.correo is not null) then return '{"error":"Revisa el correo."}'; end if;
  if btrim(coalesce(p_celular,'')) <> '' then
    if privado.bol_celular(p_celular) is null then return '{"error":"Revisa el número de WhatsApp."}'; end if;
    update bol_cuentas set celular = privado.bol_celular(p_celular) where correo = v_cor; end if;
  update bol_compras set titular = v_nom, correo = v_cor, reclamada = case when v_cor is null then null else coalesce(reclamada, now()) end,
    token_hash = case when v_cor is distinct from correo then null else token_hash end where id = c.id;
  return jsonb_build_object('ok', true, 'cuenta', exists (select 1 from bol_cuentas where correo = v_cor));
end $$;

create or replace function public.bol_clave_equipo(p_evento text, p_correo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t text := privado.bol_token(); u bol_cuentas;
begin
  perform privado.bol_exige(p_evento);
  if privado.bol_correo_fuera(p_correo, p_evento) then return '{"error":"Ese correo tiene compras en otro evento que no manejas. Pídele el enlace a la administración."}'; end if;
  select * into u from bol_cuentas where correo = p_correo and (exists (select 1 from bol_compras where correo = p_correo and evento_id = p_evento) or exists (select 1 from bol_reclamos where correo = p_correo and evento_id = p_evento));
  if not found then return '{"error":"Ese correo no tiene cuenta en este evento."}'; end if;
  insert into bol_claves (evento_id, correo, token_hash, por, expira) values (p_evento, p_correo, privado.bol_huella(t), 'equipo', now() + interval '24 hours');
  perform privado.bol_anota(p_evento, 'persona', 'Enlace de contraseña nueva creado para ' || p_correo);
  return jsonb_build_object('token', t, 'celular', u.celular);
end $$;

create or replace function public.bol_crear_cuenta(p_token text, p_correo text, p_clave text, p_celular text default null, p_autoriza boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c bol_compras; v_cor text := privado.bol_correo(p_correo); e text; t text;
begin
  select * into c from bol_compras where token_hash = privado.bol_huella(p_token) for update;
  if not found then return '{"error":"Esta invitación ya se usó. Entra con tu correo y tu contraseña."}'; end if;
  if v_cor is null then return '{"error":"Revisa el correo."}'; end if;
  if length(coalesce(p_clave,'')) < 6 then return '{"error":"Crea una contraseña de mínimo 6 caracteres."}'; end if;
  e := privado.bol_revisa_contacto(p_celular, p_autoriza); if e is not null then return jsonb_build_object('error', e); end if;
  if c.correo = v_cor and not privado.bol_correo_fuera(v_cor, c.evento_id) then delete from bol_cuentas where correo = v_cor;   -- el equipo ya sabe que es suyo: clave nueva
  else e := privado.bol_revisa_clave(v_cor, p_clave); if e is not null then return jsonb_build_object('error', e); end if; end if;
  t := privado.bol_abrir_sesion(v_cor, p_clave, privado.bol_celular(p_celular));
  update bol_compras set correo = v_cor, token_hash = null, reclamada = coalesce(reclamada, now()) where id = c.id;
  return jsonb_build_object('sesion', t, 'token', t || '.' || c.id);
end $$;

create or replace function privado.bol_ocupados(ev text, menos uuid default null) returns bigint language sql stable security definer set search_path = public as $$
  select (select count(*) from bol_cupos k join bol_compras c on c.id = k.compra_id where k.evento_id = ev and c.estado = 'pagada')
    + (select coalesce(sum(cantidad), 0) from bol_compras where evento_id = ev and estado = 'pendiente' and id is distinct from menos
        and ((comprobante is not null and rechazo is null) or (creado > now() - interval '48 hours' and rechazo is null) or exists (select 1 from bol_pagos where compra_id = bol_compras.id)));
$$;

create or replace function public.bol_pedir(p_evento text, p_nombre text, p_correo text, p_clave text, p_cantidad integer, p_ciudad text default null, p_publica boolean default false, p_sesion text default null, p_celular text default null, p_autoriza boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ev bol_eventos; v_ses text := privado.bol_sesion(p_sesion); v_cor text := coalesce(privado.bol_sesion(p_sesion), privado.bol_correo(p_correo)); v_tok text; v_ref text; v_o text := privado.bol_origen(); e text; v_id uuid;
begin
  select * into ev from bol_eventos where id = p_evento for update;
  if not found or not ev.venta or (ev.inicio is not null and now() >= ev.inicio) then return '{"error":"La venta no está abierta en este momento."}'; end if;
  if length(p_nombre) > 100 or cardinality(string_to_array(privado.bol_norm(p_nombre), ' ')) < 2 then return '{"error":"Escribe nombre y apellido de quien va a pagar."}'; end if;
  if v_cor is null then return '{"error":"Revisa el correo."}'; end if;
  if btrim(coalesce(p_ciudad,'')) <> '' and btrim(p_ciudad) !~ '^[[:alpha:] .]{3,40}$' then return '{"error":"Revisa la ciudad."}'; end if;
  if coalesce(p_cantidad, 0) not between 1 and 20 then return '{"error":"Puedes pedir entre 1 y 20 entradas."}'; end if;
  if v_ses is null then e := coalesce(privado.bol_revisa_contacto(p_celular, p_autoriza), privado.bol_revisa_clave(v_cor, p_clave)); end if;
  if e is not null then return jsonb_build_object('error', e); end if;
  -- El mismo pedido otra vez (se devolvió o volvió a entrar): se abre el que ya tenía
  select id into v_id from bol_compras where evento_id = ev.id and correo = v_cor and estado = 'pendiente' and cantidad = p_cantidad and comprobante is null
    and creado > now() - interval '47 hours' and privado.bol_norm(titular) = privado.bol_norm(p_nombre) order by creado desc limit 1;
  if found then v_tok := case when v_ses is null then privado.bol_abrir_sesion(v_cor, p_clave, privado.bol_celular(p_celular)) else p_sesion end; return jsonb_build_object('sesion', v_tok, 'token', v_tok || '.' || v_id, 'repetido', true); end if;
  -- El límite por conexión es alto: en una reunión muchos compran desde el mismo wifi
  if (select count(*) from bol_intentos where origen = v_o and nombre = 'PEDIDO' and creado > now() - interval '1 hour') >= 200 then
    return '{"error":"Hay demasiados pedidos desde esta conexión. Usa los datos del celular o espera unos minutos."}'; end if;
  if (select count(*) from bol_compras where evento_id = ev.id and correo = v_cor and estado = 'pendiente' and creado > now() - interval '48 hours') >= 3 then
    return '{"error":"Ya tienes varios pedidos sin pagar. Paga uno o espera a que venzan."}'; end if;
  -- Una persona puede comprar muchas entradas; lo que se frena es apartar cupos sin pagar en masa desde una misma conexión
  if v_o is distinct from privado.bol_huella('sin-origen') and (select coalesce(sum(cantidad), 0) from bol_compras where evento_id = ev.id and origen = v_o and estado = 'pendiente'
      and comprobante is null and rechazo is null and creado > now() - interval '48 hours') + p_cantidad > 100 then
    return '{"error":"Desde esta conexión ya hay muchas entradas apartadas sin pagar. Paga o sube el comprobante de esos pedidos, o usa los datos del celular."}'; end if;
  if privado.bol_ocupados(ev.id) + p_cantidad > ev.cupos then return '{"error":"No quedan suficientes cupos."}'; end if;
  v_ref := upper(substr(privado.bol_token(), 1, 8));
  insert into bol_intentos (origen, nombre) values (v_o, 'PEDIDO');
  insert into bol_compras (evento_id, grupo, titular, correo, reclamada, ref, estado, cantidad, total, ciudad, publica, origen)
    values (ev.id, 'PEDIDO ' || v_ref, btrim(p_nombre), v_cor, now(), v_ref, 'pendiente', p_cantidad, p_cantidad * ev.precio, nullif(btrim(p_ciudad),''), coalesce(p_publica, false), v_o) returning id into v_id;
  v_tok := case when v_ses is null then privado.bol_abrir_sesion(v_cor, p_clave, privado.bol_celular(p_celular)) else p_sesion end;
  return jsonb_build_object('sesion', v_tok, 'token', v_tok || '.' || v_id);
end $$;
