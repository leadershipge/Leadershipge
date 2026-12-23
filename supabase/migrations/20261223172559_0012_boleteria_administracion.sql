-- Leadership Las Américas · 0012: boletería, tercera parte. Portal administrativo (historial, fallas, casos revisados, mensajes,
-- contraseña olvidada, correcciones) y los permisos de todas las funciones de la boletería.

-- ---------- portal administrativo ----------
create function privado.bol_quien() returns text language sql stable security definer set search_path = public as $$
  select case when auth.uid() is not null then coalesce((select email from auth.users where id = auth.uid()), 'Equipo')
    when current_setting('role', true) = 'anon' then 'Comprador o asistente' else 'Automático' end;
$$;
create function privado.bol_pesos(n bigint) returns text language sql immutable set search_path = '' as $$
  select '$' || replace(to_char(coalesce(n, 0), 'FM999,999,999,990'), ',', '.');
$$;
create function privado.bol_anota(ev text, tp text, tx text, c uuid default null, q text default null) returns void language sql security definer set search_path = public as $$
  insert into bol_registro (evento_id, quien, tipo, texto, compra_id) values (ev, coalesce(q, privado.bol_quien()), tp, tx, c);
$$;
create function privado.bol_historia() returns trigger language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if tg_table_name = 'bol_compras' then
    if tg_op = 'INSERT' then
      if new.ref is not null then perform privado.bol_anota(new.evento_id, 'venta', format('Pedido %s de %s: %s por %s', new.ref, new.titular, new.cantidad, privado.bol_pesos(new.total)), new.id); end if;
      return null; end if;
    if old.estado = 'pendiente' and new.estado = 'pagada' then perform privado.bol_anota(new.evento_id, 'venta', format('Pedido %s de %s confirmado', new.ref, new.titular), new.id);
    elsif new.comprobante_en is distinct from old.comprobante_en then perform privado.bol_anota(new.evento_id, 'venta', format('%s subió el comprobante', new.titular), new.id);
    elsif new.rechazo is distinct from old.rechazo then perform privado.bol_anota(new.evento_id, 'venta', format(case when new.rechazo is null then 'El pedido de %s volvió a por confirmar' else 'Pago de %s marcado: no está en el banco' end, new.titular), new.id); end if;
    if new.titular <> old.titular then perform privado.bol_anota(new.evento_id, 'persona', format('Comprador corregido: %s pasó a %s', old.titular, new.titular), new.id); end if;
    if new.correo is distinct from old.correo then perform privado.bol_anota(new.evento_id, 'persona', format('Compra de %s: correo %s', new.titular, coalesce(old.correo || ' cambió a ', '') || coalesce(new.correo, 'sin correo')), new.id);
    elsif new.token_hash is distinct from old.token_hash and new.token_hash is not null then perform privado.bol_anota(new.evento_id, 'persona', format('Enlace de acceso creado para %s', new.titular), new.id); end if;
  elsif tg_table_name = 'bol_pagos' then
    if tg_op = 'INSERT' then perform privado.bol_anota(new.evento_id, 'pago', format('Entró un pago de %s de %s', privado.bol_pesos(new.monto), new.pagador), new.compra_id);
    elsif new.compra_id <> old.compra_id then
      select titular into t from bol_compras where id = new.compra_id;
      perform privado.bol_anota(new.evento_id, 'pago', format('Pago de %s de %s unido a la compra de %s', privado.bol_pesos(new.monto), new.pagador, t), new.compra_id); end if;
  elsif tg_table_name = 'bol_cupos' then
    if jsonb_array_length(new.ingresos) > jsonb_array_length(old.ingresos) then perform privado.bol_anota(new.evento_id, 'ingreso', format('%s ingresó por %s', new.nombre, new.puerta), new.compra_id, 'Puerta');
    elsif jsonb_array_length(new.ingresos) < jsonb_array_length(old.ingresos) then perform privado.bol_anota(new.evento_id, 'ingreso', format('Se deshizo el ingreso de %s', new.nombre), new.compra_id, 'Puerta');
    elsif old.nombre is not null and new.nombre is null then perform privado.bol_anota(new.evento_id, 'persona', format('Cupo %s libre: salió %s%s', new.n, old.nombre, case when old.qr is not null then ' y su QR quedó anulado' else '' end), new.compra_id);
    elsif old.autoriza is not null and (new.nombre, new.correo) is distinct from (old.nombre, old.correo) and new.autoriza is not null then
      perform privado.bol_anota(new.evento_id, 'persona', format('Cupo %s: %s (%s) cambió a %s (%s)%s', new.n, old.nombre, old.correo, new.nombre, new.correo, case when old.qr is not null and new.qr is distinct from old.qr then ', QR anterior anulado' else '' end), new.compra_id);
    elsif old.autoriza is null and new.autoriza is not null then perform privado.bol_anota(new.evento_id, 'persona', format('Cupo %s: datos completos de %s', new.n, new.nombre), new.compra_id);
    elsif old.qr is not null and new.qr is distinct from old.qr then perform privado.bol_anota(new.evento_id, 'persona', format('Cupo %s: QR de %s anulado y creado de nuevo', new.n, new.nombre), new.compra_id); end if;
  elsif tg_table_name = 'bol_eventos' then
    t := concat_ws(', ', case when new.venta <> old.venta then case when new.venta then 'venta abierta' else 'venta cerrada' end end,
      case when new.abierto <> old.abierto then case when new.abierto then 'asignación abierta' else 'asignación cerrada' end end,
      case when old.emitida is null and new.emitida is not null then 'QR autorizados' end, case when new.cupos <> old.cupos then format('cupos de %s a %s', old.cupos, new.cupos) end,
      case when new.precio <> old.precio then format('precio de %s a %s', privado.bol_pesos(old.precio), privado.bol_pesos(new.precio)) end,
      case when new.llave_breb is distinct from old.llave_breb or new.qr_pago is distinct from old.qr_pago then 'forma de pago cambiada' end,
      case when new.hoja is distinct from old.hoja then 'archivo de control cambiado' end,
      case when (new.nombre, new.lugar, new.inicio, new.dias, new.asignar_hasta, new.ayuda) is distinct from (old.nombre, old.lugar, old.inicio, old.dias, old.asignar_hasta, old.ayuda) then 'datos del evento cambiados' end);
    if t <> '' then perform privado.bol_anota(new.id, 'ajuste', upper(left(t, 1)) || substr(t, 2)); end if;
  end if;
  return null;
end $$;
create trigger bol_historia after insert or update on public.bol_compras for each row execute function privado.bol_historia();
create trigger bol_historia after insert or update on public.bol_pagos for each row execute function privado.bol_historia();
create trigger bol_historia after update on public.bol_cupos for each row execute function privado.bol_historia();
create trigger bol_historia after update on public.bol_eventos for each row execute function privado.bol_historia();
-- La página avisa cada vez que alguien ve un error. Lo escribe cualquiera: va corto, con límite y se muestra como lo que es, un aviso.
create function public.bol_falla(p_evento text, p_donde text, p_mensaje text, p_correo text default null, p_equipo text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_o text := privado.bol_origen(); v_d text := left(btrim(coalesce(p_donde,'')), 40); v_m text := left(btrim(coalesce(p_mensaje,'')), 200); v_c text := left(privado.bol_correo(p_correo), 120);
begin
  if v_m = '' or not exists (select 1 from bol_eventos where id = p_evento) then return; end if;
  delete from bol_fallas where ultima < now() - interval '60 days';
  update bol_fallas set veces = least(veces + 1, 999), ultima = now() where id = (select id from bol_fallas where origen = v_o and evento_id = p_evento and donde = v_d and mensaje = v_m
    and correo is not distinct from v_c and ultima > now() - interval '1 day' limit 1);
  if found or (select count(*) from bol_fallas where origen = v_o and ultima > now() - interval '1 hour') >= 100 then return; end if;
  insert into bol_fallas (evento_id, donde, mensaje, correo, equipo, origen) values (p_evento, v_d, v_m, v_c, left(p_equipo, 60), v_o);
end $$;
create function public.bol_historial(p_evento text, p_buscar text default '', p_tipo text default '', p_antes bigint default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform privado.bol_exige(p_evento);
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'cuando', cuando, 'quien', quien, 'tipo', tipo, 'texto', texto) order by id desc), '[]') from (
    select * from bol_registro where evento_id = p_evento and (p_antes is null or id < p_antes) and (coalesce(p_tipo,'') = '' or tipo = p_tipo)
      and (coalesce(p_buscar,'') = '' or strpos(privado.bol_norm(texto || ' ' || quien), privado.bol_norm(p_buscar)) > 0) order by id desc limit 60) t);
end $$;
create function public.bol_revisar(p_evento text, p_clave text, p_nota text, p_caso text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform privado.bol_exige(p_evento);
  if length(btrim(coalesce(p_nota,''))) < 3 then return '{"error":"Escribe qué pasó o qué se decidió."}'; end if;
  insert into bol_revisados (evento_id, clave, nota, quien) values (p_evento, left(p_clave, 120), left(btrim(p_nota), 300), auth.uid())
    on conflict (evento_id, clave) do update set nota = excluded.nota, quien = excluded.quien, cuando = now();
  perform privado.bol_anota(p_evento, 'revision', left(btrim(p_caso), 200) || '. Se decidió: ' || left(btrim(p_nota), 300));
  return '{"ok":true}';
end $$;
-- Pide recuperar el acceso. La respuesta es la misma exista o no la cuenta.
create function public.bol_olvide(p_evento text, p_correo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_cor text := privado.bol_correo(p_correo); v_o text := privado.bol_origen();
begin
  if v_cor is null then return '{"error":"Revisa el correo."}'; end if;
  if (select count(*) from bol_intentos where origen = v_o and nombre = 'OLVIDE' and creado > now() - interval '1 hour') >= 60 then
    return '{"error":"Hubo demasiados intentos. Espera una hora y vuelve a probar."}'; end if;
  insert into bol_intentos (origen, nombre) values (v_o, 'OLVIDE');
  if exists (select 1 from bol_cuentas where correo = v_cor) and exists (select 1 from bol_eventos where id = p_evento)
    and (select count(*) from bol_claves where correo = v_cor and por is distinct from 'equipo' and creado > now() - interval '1 day') < 5 then
    insert into bol_claves (evento_id, correo) values (p_evento, v_cor); end if;
  return '{"ok":true}';
end $$;
-- Solo el servidor (función boletas-clave): convierte en enlace una petición de los últimos 10 minutos
create function public.bol_clave_enlace(p_correo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k bol_claves; t text := privado.bol_token();
begin
  select * into k from bol_claves where correo = privado.bol_correo(p_correo) and token_hash is null and creado > now() - interval '10 minutes' order by id desc limit 1 for update;
  if not found then return '{}'; end if;
  update bol_claves set token_hash = privado.bol_huella(t), por = 'correo', expira = now() + interval '2 hours' where id = k.id;
  return jsonb_build_object('token', t, 'evento', (select nombre from bol_eventos where id = k.evento_id), 'nombre', (select titular from bol_compras where correo = k.correo order by creado desc limit 1));
end $$;
-- El equipo crea el enlace y lo envía al WhatsApp que la persona registró, nunca a otro
create function public.bol_clave_equipo(p_evento text, p_correo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t text := privado.bol_token(); u bol_cuentas;
begin
  perform privado.bol_exige(p_evento);
  select * into u from bol_cuentas where correo = p_correo and (exists (select 1 from bol_compras where correo = p_correo and evento_id = p_evento) or exists (select 1 from bol_reclamos where correo = p_correo and evento_id = p_evento));
  if not found then return '{"error":"Ese correo no tiene cuenta en este evento."}'; end if;
  insert into bol_claves (evento_id, correo, token_hash, por, expira) values (p_evento, p_correo, privado.bol_huella(t), 'equipo', now() + interval '24 hours');
  perform privado.bol_anota(p_evento, 'persona', 'Enlace de contraseña nueva creado para ' || p_correo);
  return jsonb_build_object('token', t, 'celular', u.celular);
end $$;
-- Crea la contraseña nueva. Cierra las sesiones abiertas y los demás enlaces.
create function public.bol_clave_nueva(p_token text, p_clave text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k bol_claves;
begin
  select * into k from bol_claves where token_hash = privado.bol_huella(p_token) and usado is null and expira > now() for update;
  if not found then return '{"error":"Este enlace ya se usó o venció. Pide otro en «Olvidé mi contraseña»."}'; end if;
  if length(coalesce(p_clave,'')) < 6 then return '{"error":"Crea una contraseña de mínimo 6 caracteres."}'; end if;
  update bol_cuentas set clave = extensions.crypt(left(p_clave, 72), extensions.gen_salt('bf', 8)) where correo = k.correo;
  delete from bol_sesiones where correo = k.correo;
  delete from bol_intentos where nombre = 'CLAVE ' || k.correo;
  update bol_claves set usado = now(), token_hash = case when id = k.id then token_hash end where correo = k.correo and usado is null;
  perform privado.bol_anota(k.evento_id, 'persona', 'Contraseña nueva de ' || k.correo, null, 'Comprador o asistente');
  return jsonb_build_object('sesion', privado.bol_abrir_sesion(k.correo, p_clave));
end $$;
-- El comprador escribe desde su portal
create function public.bol_escribir(p_sesion text, p_evento text, p_texto text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_cor text := privado.bol_sesion(p_sesion); v_t text := btrim(coalesce(p_texto,''));
begin
  if v_cor is null then return '{"cerrada":true,"error":"Tu sesión se cerró. Vuelve a entrar."}'; end if;
  if length(v_t) < 3 then return '{"error":"Escribe tu mensaje."}'; end if;
  if length(v_t) > 1000 then return '{"error":"El mensaje es muy largo."}'; end if;
  if not exists (select 1 from bol_eventos where id = p_evento) then return '{"error":"Evento no encontrado."}'; end if;
  if (select count(*) from bol_mensajes where correo = v_cor and de = 'comprador' and creado > now() - interval '1 day') >= 30 then return '{"error":"Ya enviaste muchos mensajes hoy. El equipo los está leyendo."}'; end if;
  insert into bol_mensajes (evento_id, correo, de, texto) values (p_evento, v_cor, 'comprador', v_t);
  return '{"ok":true}';
end $$;
create function public.bol_leido(p_sesion text) returns void language sql security definer set search_path = public as $$
  update bol_mensajes set visto = now() where correo = privado.bol_sesion(p_sesion) and de = 'equipo' and visto is null;
$$;
-- El equipo contesta y el caso sale de la lista. Sin texto: solo lo marca como atendido.
create function public.bol_responder(p_evento text, p_correo text, p_texto text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_t text := btrim(coalesce(p_texto,''));
begin
  perform privado.bol_exige(p_evento);
  if not exists (select 1 from bol_mensajes where evento_id = p_evento and correo = p_correo) then return '{"error":"No encontramos esa conversación."}'; end if;
  if length(v_t) > 1000 then return '{"error":"El mensaje es muy largo."}'; end if;
  update bol_mensajes set visto = now() where evento_id = p_evento and correo = p_correo and de = 'comprador' and visto is null;
  if v_t <> '' then insert into bol_mensajes (evento_id, correo, de, texto) values (p_evento, p_correo, 'equipo', v_t); end if;
  perform privado.bol_anota(p_evento, 'revision', case when v_t = '' then 'Mensaje de ' || p_correo || ' marcado como atendido' else 'Respuesta a ' || p_correo || ': ' || left(v_t, 200) end);
  return '{"ok":true}';
end $$;
-- Corrige quién compró. Si el correo cambia, la compra pasa a esa cuenta y el anterior deja de verla.
create function public.bol_corregir_compra(p_compra uuid, p_titular text, p_correo text, p_celular text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c bol_compras; v_cor text := privado.bol_correo(p_correo); v_nom text := btrim(regexp_replace(coalesce(p_titular,''), '\s+', ' ', 'g'));
begin
  select * into c from bol_compras where id = p_compra for update;
  perform privado.bol_exige(c.evento_id);
  if length(v_nom) not between 3 and 100 then return '{"error":"Revisa el nombre."}'; end if;
  if v_cor is null and (btrim(coalesce(p_correo,'')) <> '' or c.correo is not null) then return '{"error":"Revisa el correo."}'; end if;
  if btrim(coalesce(p_celular,'')) <> '' then
    if privado.bol_celular(p_celular) is null then return '{"error":"Revisa el número de WhatsApp."}'; end if;
    update bol_cuentas set celular = privado.bol_celular(p_celular) where correo = v_cor; end if;
  update bol_compras set titular = v_nom, correo = v_cor, reclamada = case when v_cor is null then null else coalesce(reclamada, now()) end,
    token_hash = case when v_cor is distinct from correo then null else token_hash end where id = c.id;
  return jsonb_build_object('ok', true, 'cuenta', exists (select 1 from bol_cuentas where correo = v_cor));
end $$;
-- El equipo corrige a una persona con las mismas reglas del comprador, aunque la asignación ya esté cerrada
create function public.bol_corregir_cupo(p_compra uuid, p_n integer, p_accion text, p_datos jsonb default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k bol_cupos; e text;
begin
  select * into k from bol_cupos where compra_id = p_compra and n = p_n for update;
  if not found then return '{"error":"No encontramos ese cupo."}'; end if;
  perform privado.bol_exige(k.evento_id);
  if k.ingreso is not null then return '{"error":"Esa persona ya ingresó al evento."}'; end if;
  if p_accion = 'liberar' then
    update bol_cupos set enlace = null, qr = null, nombre = null, correo = null, ciudad = null, cargo = null, mesa = null, rango = null, linea = null, autoriza = null, cambiado = now() where id = k.id;
  elsif p_accion = 'renovar' then   -- el QR se perdió o lo tiene otra persona
    if k.qr is null then return '{"error":"Esta entrada todavía no tiene QR."}'; end if;
    update bol_cupos set qr = privado.bol_token(), enlace = privado.bol_token(), cambiado = now() where id = k.id;
  elsif p_accion = 'escribir' then
    e := privado.bol_guardar(k.id, p_datos);
    if e is not null then return jsonb_build_object('error', e); end if;
  else return '{"error":"Acción no válida."}'; end if;
  return jsonb_build_object('ok', true, 'anulado', k.qr is not null and exists (select 1 from bol_cupos where id = k.id and qr is distinct from k.qr), 'enlace', (select enlace from bol_cupos where id = k.id));
end $$;

-- ---------- permisos ----------
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public','privado') and p.proname like 'bol\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;
grant execute on function public.bol_evento(text), public.bol_pedir(text, text, text, text, integer, text, boolean, text, text, boolean), public.bol_reclamar(text, text, integer, timestamp, text, text, text, text, text, boolean),
  public.bol_entrar(text, text), public.bol_salir(text), public.bol_mis_compras(text), public.bol_invitacion(text), public.bol_crear_cuenta(text, text, text, text, boolean), public.bol_escribir(text, text, text), public.bol_leido(text), public.bol_olvide(text, text), public.bol_clave_nueva(text, text), public.bol_subir_comprobante(text, text),
  public.bol_compra(text), public.bol_cupo_accion(text, integer, text, jsonb), public.bol_cupo(text), public.bol_llenar(text, jsonb),
  public.bol_falla(text, text, text, text, text), public.bol_puerta(text), public.bol_ingresar(text, text, timestamptz), public.bol_deshacer(text, text) to anon, authenticated;
grant execute on function public.bol_equipo(text), public.bol_mis_eventos(), public.bol_evento_guardar(jsonb), public.bol_emitir(text), public.bol_resolver(uuid, uuid),
  public.bol_vincular(text, text, uuid), public.bol_puerta_guardar(text, text, uuid, boolean), public.bol_comprobante(uuid), public.bol_rechazar(uuid, text, boolean), public.bol_invitar(uuid), public.bol_cargar(text, jsonb, jsonb), public.bol_cargar_prerregistro(text, jsonb),
  public.bol_historial(text, text, text, bigint), public.bol_revisar(text, text, text, text), public.bol_corregir_compra(uuid, text, text, text), public.bol_responder(text, text, text), public.bol_clave_equipo(text, text), public.bol_corregir_cupo(uuid, integer, text, jsonb) to authenticated;
grant execute on function public.bol_clave_enlace(text), public.bol_avisos(text, jsonb), public.bol_hojas(), public.bol_hoja_leida(text, jsonb, jsonb, text) to service_role;
