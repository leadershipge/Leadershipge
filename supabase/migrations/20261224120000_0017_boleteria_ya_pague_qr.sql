-- «Ya pagué» con comprobante entrega los cupos y los QR de una vez, como pago pendiente.
-- 1) El pago está en el archivo pero pide comprobante (muchos pagos en la misma media hora): la compra queda en la cuenta
--    del comprador con un caso «por revisar»; sus QR se activan cuando el equipo dice «Es el comprador».
-- 2) El pago todavía no está en el archivo: nace un pedido con el comprobante; se confirma solo cuando el abono llega.

-- Una compra cuenta como pagada en la puerta y en los QR solo si no tiene un comprobante esperando revisión
create or replace function privado.bol_confirmada(p_compra uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select estado = 'pagada' from bol_compras where id = p_compra), false)
    and not exists (select 1 from bol_reclamos where compra_id = p_compra and estado = 'pendiente');
$$;

-- Los pedidos que nacen de «Ya pagué» traen comprobante y el precio de la fecha del pago: no los toca el cierre de la venta
create or replace function privado.bol_cierre_venta() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.ref is not null and new.comprobante is null then
    if exists (select 1 from bol_eventos where id = new.evento_id and venta_hasta is not null and now() >= venta_hasta) then
      raise exception 'La venta de este evento ya cerró.'; end if;
    new.total := new.cantidad * privado.bol_precio(new.evento_id, now());
  end if;
  return new;
end $$;

create or replace function public.bol_reclamar(p_evento text, p_nombre text, p_monto integer, p_fecha timestamp, p_correo text, p_clave text, p_comprobante text default null, p_sesion text default null, p_celular text default null, p_autoriza boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_ses text := privado.bol_sesion(p_sesion); v_cor text := coalesce(privado.bol_sesion(p_sesion), privado.bol_correo(p_correo)); v_nom text := privado.bol_norm(p_nombre);
  v_cuando timestamptz := p_fecha at time zone 'America/Bogota';
  v_origen text := privado.bol_origen(); v_grupos text[]; v_ids uuid[]; v_tok text; v_ok integer; v_id uuid; e text; v_ref text; v_cant integer; v_pre integer;
begin
  if not privado.bol_abierto(p_evento) then return '{"error":"La asignación de boletas no está abierta en este momento."}'; end if;
  if length(v_nom) > 120 or cardinality(string_to_array(v_nom, ' ')) < 2 then return '{"error":"Escribe nombre y apellido de quien pagó."}'; end if;
  if coalesce(p_monto, 0) <= 0 then return '{"error":"Revisa el valor pagado."}'; end if;
  if v_cuando is null then return '{"error":"Falta la fecha y hora del pago."}'; end if;
  if v_cor is null then return '{"error":"Revisa el correo."}'; end if;
  delete from bol_intentos where creado < now() - interval '2 days';
  if (select count(*) from bol_intentos where origen = v_origen and creado > now() - interval '1 hour') >= 200 then
    return '{"error":"Hubo demasiados intentos. Espera una hora y vuelve a probar."}'; end if;
  if v_ses is null then e := coalesce(privado.bol_revisa_contacto(p_celular, p_autoriza), privado.bol_revisa_clave(v_cor, p_clave)); end if;
  if e is not null then return jsonb_build_object('error', e); end if;

  -- Los fallos se cuentan contra cada pagador al que apunta el nombre escrito, sin importar el orden ni las palabras
  -- repetidas: después de 10 en un día, ese pago ya solo se entrega con revisión
  select array_agg(distinct privado.bol_norm(p.pagador)) into v_grupos from bol_pagos p where p.evento_id = p_evento and privado.bol_mismo_nombre(p_nombre, p.pagador);
  if (select count(*) from bol_intentos where nombre = v_nom and creado > now() - interval '1 day') < 10
    and not exists (select 1 from unnest(v_grupos) g where (select count(*) from bol_intentos where nombre = 'PAGO ' || g and creado > now() - interval '1 day') >= 10) then
    select array_agg(distinct p.compra_id) into v_ids from bol_pagos p join bol_compras c on c.id = p.compra_id
      where p.evento_id = p_evento and p.hora_ok and p.monto = p_monto and p.pagado between v_cuando - interval '15 minutes' and v_cuando + interval '15 minutes'
        and privado.bol_mismo_nombre(p_nombre, p.pagador) and privado.bol_norm(p.pagador) = c.grupo;
    if cardinality(v_ids) = 1 and not exists (select 1 from bol_cupos where compra_id = v_ids[1]) then
      select format('Encontramos tu abono de $%s, pero una entrada vale $%s. Faltan $%s: paga la diferencia a la misma llave y con el mismo nombre, y vuelve a entrar.',
        translate(to_char(s, 'FM999,999,999'), ',', '.'), translate(to_char(p, 'FM999,999,999'), ',', '.'), translate(to_char(p - s, 'FM999,999,999'), ',', '.')) into e
        from (select sum(monto) s, privado.bol_precio(p_evento, v_cuando) p from bol_pagos where compra_id = v_ids[1]) t where s < p;
      if e is not null then return jsonb_build_object('error', e); end if;
    end if;
    if cardinality(v_ids) = 1 then
      update bol_compras set token_hash = null, correo = v_cor, reclamada = now()
        where id = v_ids[1] and reclamada is null and exists (select 1 from bol_cupos where compra_id = v_ids[1]);
      get diagnostics v_ok = row_count;
      if v_ok = 1 then v_tok := case when v_ses is null then privado.bol_abrir_sesion(v_cor, p_clave, privado.bol_celular(p_celular)) else p_sesion end; return jsonb_build_object('sesion', v_tok, 'token', v_tok || '.' || v_ids[1]); end if;
    end if;
  end if;

  insert into bol_intentos (origen, nombre) values (v_origen, v_nom);
  insert into bol_intentos (origen, nombre) select v_origen, 'PAGO ' || g from unnest(v_grupos) g limit 20;
  if p_comprobante is null then return '{"revision":true}'; end if;
  if not privado.bol_foto_ok(p_comprobante) then
    return '{"error":"No pudimos leer la foto del comprobante. Prueba con otra."}'; end if;
  if (select count(*) from bol_reclamos where correo = v_cor and estado = 'pendiente')
     + (select count(*) from bol_compras where correo = v_cor and estado = 'pendiente' and comprobante is not null and rechazo is null and ref like 'P%' and grupo like 'YA PAGUE %') >= 3 then
    return '{"error":"Ya tienes pagos en revisión con este correo. Te avisamos cuando estén listos."}'; end if;
  v_tok := case when v_ses is null then privado.bol_abrir_sesion(v_cor, p_clave, privado.bol_celular(p_celular)) else p_sesion end;
  -- 1) Con comprobante, el pago del archivo que coincide en nombre, valor y hora (aunque esa media hora pida revisión)
  select array_agg(distinct p.compra_id) into v_ids from bol_pagos p join bol_compras c on c.id = p.compra_id
    where p.evento_id = p_evento and p.monto = p_monto and p.pagado between v_cuando - interval '15 minutes' and v_cuando + interval '15 minutes'
      and privado.bol_mismo_nombre(p_nombre, p.pagador) and privado.bol_norm(p.pagador) = c.grupo and c.reclamada is null and c.estado = 'pagada'
      and exists (select 1 from bol_cupos where compra_id = c.id);
  if cardinality(v_ids) = 1 then
    update bol_compras set token_hash = null, correo = v_cor, reclamada = now() where id = v_ids[1] and reclamada is null;
    insert into bol_reclamos (evento_id, nombre, monto, pagado, correo, comprobante, compra_id)
      values (p_evento, btrim(p_nombre), p_monto, v_cuando, v_cor, p_comprobante, v_ids[1]);
    return jsonb_build_object('sesion', v_tok, 'token', v_tok || '.' || v_ids[1]);
  end if;
  -- 2) El pago aún no aparece: pedido con el comprobante y el precio de la fecha del pago. Se confirma solo cuando llega el abono.
  v_pre := privado.bol_precio(p_evento, v_cuando);
  v_cant := floor(p_monto::numeric / v_pre)::int;
  if v_cant < 1 then return jsonb_build_object('error', format('Con $%s no alcanza para una entrada ($%s). Si pagaste más, revisa el valor.',
    translate(to_char(p_monto, 'FM999,999,999'), ',', '.'), translate(to_char(v_pre, 'FM999,999,999'), ',', '.'))); end if;
  if v_cant > 20 then return '{"error":"Revisa el valor pagado."}'; end if;
  v_ref := 'P' || upper(substr(privado.bol_token(), 1, 7));
  -- La fecha del pedido va un día antes del pago, para que el abono del archivo lo encuentre aunque la hora no sea exacta
  insert into bol_compras (evento_id, grupo, titular, correo, reclamada, ref, estado, cantidad, total, comprobante, comprobante_en, creado)
    values (p_evento, 'YA PAGUE ' || v_ref, btrim(p_nombre), v_cor, now(), v_ref, 'pendiente', v_cant, p_monto, p_comprobante, now(), v_cuando - interval '1 day') returning id into v_id;
  insert into bol_cupos (evento_id, compra_id, n) select p_evento, v_id, g from generate_series(1, v_cant) g;
  return jsonb_build_object('sesion', v_tok, 'token', v_tok || '.' || v_id);
end $$;

create or replace function public.bol_compra(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c bol_compras; r bol_reclamos; ev bol_eventos;
begin
  select * into c from bol_compras where id = privado.bol_abre(p_token);
  if not found then
    select q.* into r from bol_reclamos q join bol_sesiones s on s.correo = q.correo and s.token_hash = privado.bol_huella(split_part(p_token, '.', 1)) and s.expira > now()
      where q.id::text = split_part(p_token, '.', 2) and q.estado <> 'aprobado';
    return jsonb_build_object('estado', coalesce(r.estado, 'no_existe'));
  end if;
  select * into ev from bol_eventos where id = c.evento_id;
  return jsonb_build_object('estado', case when privado.bol_confirmada(c.id) then 'lista' when c.estado = 'pagada' then 'verificando' when c.comprobante is not null and c.rechazo is null then 'verificando' else 'por_pagar' end,
    'titular', c.titular, 'revisado', ev.hoja_en, 'emitida', ev.emitida is not null, 'precio', coalesce(c.total / nullif(c.cantidad, 0), privado.bol_precio(ev.id, now())), 'abonado', (select coalesce(sum(monto), 0) from bol_pagos where compra_id = c.id),
    'abierto', privado.bol_abierto(c.evento_id), 'evento', jsonb_build_object('nombre', ev.nombre, 'hasta', ev.asignar_hasta, 'lugar', ev.lugar, 'inicio', ev.inicio, 'dias', ev.dias, 'ayuda', ev.ayuda, 'lineas', ev.lineas),
    'cupos', (select coalesce(jsonb_agg(jsonb_build_object('n', n, 'nombre', nombre, 'ciudad', ciudad, 'cargo', cargo, 'mesa', mesa, 'rango', rango, 'linea', linea, 'qr', qr, 'cor', privado.bol_tapa(correo),
        'enlace', enlace, 'listo', autoriza is not null, 'ingreso', ingreso is not null) order by n), '[]') from bol_cupos where compra_id = c.id))
    || case when c.estado = 'pendiente' then jsonb_build_object('ref', c.ref, 'cantidad', c.cantidad, 'total', c.total, 'vence', c.creado + interval '48 hours', 'llave', ev.llave_breb, 'qr_pago', ev.qr_pago, 'rechazo', c.rechazo) else '{}' end;
end $$;

create or replace function public.bol_mis_compras(p_sesion text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_cor text;
begin
  select correo into v_cor from bol_sesiones where token_hash = privado.bol_huella(p_sesion) and expira > now();
  if v_cor is null then return '{"cerrada":true}'; end if;
  return jsonb_build_object('correo', v_cor, 'mensajes', (select coalesce(jsonb_agg(jsonb_build_object('de', de, 'texto', texto, 'creado', creado, 'nuevo', de = 'equipo' and visto is null) order by id), '[]') from (select * from bol_mensajes where correo = v_cor order by id desc limit 60) t), 'compras', (select coalesce(jsonb_agg(x order by x->>'creado' desc), '[]') from (
    select jsonb_build_object('id', c.id, 'evento_id', c.evento_id, 'evento', e.nombre, 'titular', c.titular, 'creado', coalesce(c.reclamada, c.creado),
        'estado', case when privado.bol_confirmada(c.id) then 'pagada' when c.estado = 'pagada' then 'verificando' when c.comprobante is not null and c.rechazo is null then 'verificando' when exists (select 1 from bol_pagos where compra_id = c.id) then 'incompleto' when c.creado > now() - interval '48 hours' then 'por_pagar' else 'vencida' end,
        'ref', c.ref, 'total', c.total, 'cupos', coalesce(c.cantidad, (select count(*) from bol_cupos where compra_id = c.id)), 'listos', (select count(*) from bol_cupos where compra_id = c.id and autoriza is not null)) x
      from bol_compras c join bol_eventos e on e.id = c.evento_id where c.correo = v_cor
    union all
    select jsonb_build_object('id', r.id, 'evento', e.nombre, 'titular', r.nombre, 'creado', r.creado, 'estado', case r.estado when 'pendiente' then 'verificando' else 'rechazada' end)
      from bol_reclamos r join bol_eventos e on e.id = r.evento_id where r.correo = v_cor and r.estado <> 'aprobado' and r.compra_id is null) t));
end $$;

create or replace function public.bol_cupo(p_enlace text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('evento', e.nombre, 'invita', c.titular, 'abierto', privado.bol_abierto(e.id),
      'listo', k.autoriza is not null, 'nombre', k.nombre, 'ciudad', k.ciudad, 'cargo', k.cargo, 'mesa', k.mesa, 'rango', k.rango, 'linea', case when k.autoriza is null then k.linea end,
      'lugar', e.lugar, 'inicio', e.inicio, 'dias', e.dias, 'lineas', case when k.autoriza is null then e.lineas end, 'arte', e.arte, 'pagado', privado.bol_confirmada(c.id), 'qr', k.qr, 'ingreso', k.ingreso, 'cor', privado.bol_tapa(k.correo))
    from bol_cupos k join bol_compras c on c.id = k.compra_id join bol_eventos e on e.id = k.evento_id where k.enlace = p_enlace), '{"no_existe":true}');
$$;

create or replace function public.bol_puerta(p_token text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('puerta', p.nombre, 'evento', e.nombre, 'dias', e.dias, 'lista',
      (select coalesce(jsonb_agg(jsonb_build_array(privado.bol_huella(qr), nombre, privado.bol_tapa(correo), case when privado.bol_dia(now()) < privado.bol_dia(e.inicio) then case when privado.bol_dia(ensayo) = privado.bol_dia(now()) then ensayo end when e.dias = 1 or privado.bol_dia(ingreso) = privado.bol_dia(now()) then ingreso end)), '[]') from bol_cupos where evento_id = e.id and qr is not null and privado.bol_confirmada(compra_id)),
      'inicio', e.inicio,
      -- Pagó pero no tiene QR: en la puerta no es un colado, va a la mesa de ayuda
      'faltan', (select coalesce(jsonb_agg(jsonb_build_array(k.nombre, c.titular, k.autoriza is not null)), '[]') from bol_cupos k join bol_compras c on c.id = k.compra_id where k.evento_id = e.id and c.estado = 'pagada' and k.qr is null))
    from bol_puertas p join bol_eventos e on e.id = p.evento_id where p.token_hash = privado.bol_huella(p_token) and p.activa), '{"no_existe":true}');
$$;

create or replace function public.bol_ingresar(p_token text, p_que text, p_cuando timestamptz default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p bol_puertas; k bol_cupos; v_t timestamptz := least(coalesce(p_cuando, now()), now()); v_ya jsonb;
begin
  select * into p from bol_puertas where token_hash = privado.bol_huella(p_token) and activa;
  if not found then return '{"error":"Este enlace de puerta no está activo."}'; end if;
  select * into k from bol_cupos where evento_id = p.evento_id and qr is not null
    and privado.bol_huella(qr) = p_que for update;
  if not found then return '{"r":"mal"}'; end if;
  -- QR entregado con el pago sin confirmar: no entra, va a la mesa de ayuda
  if not privado.bol_confirmada(k.compra_id) then return jsonb_build_object('r', 'pendiente', 'nombre', k.nombre); end if;
  -- Antes del primer día es un ensayo: funciona igual, pero no gasta la entrada ni bloquea los cambios de la persona
  if privado.bol_dia(v_t) < (select privado.bol_dia(inicio) from bol_eventos where id = p.evento_id) then
    if privado.bol_dia(k.ensayo) = privado.bol_dia(v_t) then return jsonb_build_object('r', 'usada', 'nombre', k.nombre, 'ingreso', k.ensayo, 'ensayo', true); end if;
    update bol_cupos set ensayo = v_t where id = k.id;
    return jsonb_build_object('r', 'ok', 'nombre', k.nombre, 'cor', privado.bol_tapa(k.correo), 'ciudad', k.ciudad, 'rango', k.rango, 'ensayo', true);
  end if;
  select x into v_ya from jsonb_array_elements(k.ingresos) x
    where (select dias from bol_eventos where id = p.evento_id) = 1 or (x->>'dia')::date = privado.bol_dia(v_t) limit 1;
  if v_ya is not null then return jsonb_build_object('r', 'usada', 'nombre', k.nombre, 'ingreso', v_ya->'hora', 'puerta', v_ya->'puerta'); end if;
  update bol_cupos set ingreso = greatest(ingreso, v_t), puerta = p.nombre,
    ingresos = ingresos || jsonb_build_object('dia', privado.bol_dia(v_t), 'hora', v_t, 'puerta', p.nombre) where id = k.id;
  return jsonb_build_object('r', 'ok', 'nombre', k.nombre, 'cor', privado.bol_tapa(k.correo), 'ciudad', k.ciudad, 'rango', k.rango);
end $$;

create or replace function public.bol_resolver(p_reclamo uuid, p_compra uuid) returns jsonb   -- p_compra null: rechazar
language plpgsql security definer set search_path = public as $$
declare r bol_reclamos;
begin
  select * into r from bol_reclamos where id = p_reclamo and estado = 'pendiente' for update;
  if not found then return '{"error":"Ese caso ya se resolvió."}'; end if;
  perform privado.bol_exige(r.evento_id);
  if p_compra is null and r.compra_id is not null then
    update bol_cupos set enlace = null, qr = null, nombre = null, correo = null, ciudad = null, cargo = null, mesa = null, rango = null, linea = null, autoriza = null, cambiado = now()
      where compra_id = r.compra_id and ingreso is null;
    update bol_compras set correo = null, reclamada = null where id = r.compra_id and correo = r.correo;
  end if;
  if p_compra is not null and r.compra_id is not null and p_compra <> r.compra_id then
    return '{"error":"Este comprobante ya está unido a su compra. Si no corresponde, usa «No corresponde»."}';
  end if;
  if p_compra is not null then
    -- La compra pasa a la cuenta de quien mostró el comprobante
    update bol_compras set token_hash = null, correo = r.correo, reclamada = now() where id = p_compra and evento_id = r.evento_id and estado = 'pagada';
    if not found then return '{"error":"Elige el pago que corresponde."}'; end if;
  end if;
  update bol_reclamos set estado = case when p_compra is null then 'rechazado' else 'aprobado' end, compra_id = p_compra,
    comprobante = '', resuelto = now(), resuelto_por = auth.uid() where id = r.id;
  return '{"ok":true}';
end $$;

-- Los casos «Ya pagué» que esperaban revisión y cuyo pago está en el archivo: la compra pasa a su cuenta con QR pendientes
with m as (
  select r.id rid, r.correo, (array_agg(distinct c.id))[1] cid, count(distinct c.id) n
    from bol_reclamos r join bol_pagos p on p.evento_id = r.evento_id and p.monto = r.monto and p.pagado between r.pagado - interval '15 minutes' and r.pagado + interval '15 minutes'
      and privado.bol_mismo_nombre(r.nombre, p.pagador)
    join bol_compras c on c.id = p.compra_id and privado.bol_norm(p.pagador) = c.grupo and c.reclamada is null and c.estado = 'pagada'
    where r.estado = 'pendiente' and r.compra_id is null group by r.id, r.correo)
, u as (update bol_compras c set token_hash = null, correo = m.correo, reclamada = now() from m where m.n = 1 and c.id = m.cid returning c.id)
update bol_reclamos r set compra_id = m.cid from m where m.n = 1 and r.id = m.rid and m.cid in (select id from u);
