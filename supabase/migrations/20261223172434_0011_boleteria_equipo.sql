-- Leadership Las Américas · 0011: boletería, segunda parte. Lo que usa el equipo, la venta en la página, la puerta y la carga de pagos.
-- Sigue a 0010 (tablas, cuentas, comprador y asistente). Los permisos de todas las funciones se dan al final de 0012.

-- ---------- lo que usa el equipo ----------
create function public.bol_equipo(p_evento text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform privado.bol_exige(p_evento);
  return jsonb_build_object(
    'evento', (select to_jsonb(e) from bol_eventos e where id = p_evento),
    'recaudo', (select coalesce(sum(monto), 0) from bol_pagos where evento_id = p_evento),
    'pagos', (select count(*) from bol_pagos where evento_id = p_evento),
    'compras', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'titular', c.titular, 'correo', c.correo, 'celular', (select celular from bol_cuentas where correo = c.correo), 'reclamada', c.reclamada, 'abonado', coalesce(x.abonado, 0),
        'contacto', case when c.correo is null then (select min(q.celular) from bol_prerregistro q where q.evento_id = p_evento and privado.bol_parecidos(q.palabras, c.palabras) having count(distinct q.celular) = 1) end,
        'ref', c.ref, 'suelto', strpos(c.grupo, ' ABONO ') > 0, 'estado', c.estado, 'cantidad', c.cantidad, 'total', c.total, 'creado', c.creado, 'comprobante', c.comprobante is not null, 'rechazo', c.rechazo,
        'cupos', (select coalesce(jsonb_agg(jsonb_build_object('n', n, 'nombre', nombre, 'listo', autoriza is not null, 'correo', correo, 'ciudad', ciudad, 'cargo', cargo, 'mesa', mesa, 'rango', rango, 'linea', linea, 'enviado', enlace is not null, 'ingreso', ingreso, 'dias', (select jsonb_agg(x->'dia') from jsonb_array_elements(ingresos) x)) order by n), '[]') from bol_cupos where compra_id = c.id)) order by c.titular), '[]')
      from (select *, privado.bol_palabras(titular) palabras from bol_compras where evento_id = p_evento offset 0) c left join (select compra_id, sum(monto) abonado from bol_pagos group by 1) x on x.compra_id = c.id where c.evento_id = p_evento),
    'pagos_lista', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'pagador', pagador, 'monto', monto, 'pagado', pagado, 'compra', compra_id) order by pagado desc), '[]') from bol_pagos where evento_id = p_evento),
    'prerregistro', (select jsonb_build_object('total', count(*), 'compraron', count(*) filter (where compro), 'pidieron', coalesce(sum(pedidos) filter (where not compro), 0),
        'faltan', coalesce(jsonb_agg(jsonb_build_object('nombre', nombre, 'celular', celular, 'ciudad', ciudad, 'mesa', mesa, 'cargo', cargo, 'rango', rango, 'pedidos', pedidos) order by pedidos desc, nombre) filter (where not compro), '[]'))
      from (with ya as materialized (select correo, privado.bol_palabras(titular) palabras from bol_compras where evento_id = p_evento and estado = 'pagada'
              union all select correo, privado.bol_palabras(nombre) from bol_cupos where evento_id = p_evento and nombre is not null)
            select q.*, exists (select 1 from ya where ya.correo = q.email or privado.bol_parecidos(ya.palabras, q.palabras)) compro from bol_prerregistro q where q.evento_id = p_evento) t),
    'mensajes', (select coalesce(jsonb_agg(jsonb_build_object('correo', correo, 'abierto', abierto, 'celular', (select celular from bol_cuentas where correo = m.correo), 'hilo', hilo) order by abierto desc, ultimo desc), '[]')
      from (select correo, bool_or(de = 'comprador' and visto is null) abierto, max(id) ultimo, jsonb_agg(jsonb_build_object('de', de, 'texto', texto, 'creado', creado) order by id) hilo from bol_mensajes where evento_id = p_evento group by correo) m),
    'claves', (select coalesce(jsonb_agg(jsonb_build_object('correo', correo, 'creado', creado, 'celular', (select celular from bol_cuentas where correo = t.correo)) order by creado desc), '[]')
      from (select correo, max(creado) creado from bol_claves k where evento_id = p_evento and creado > now() - interval '3 days' and usado is null and por is null
        and not exists (select 1 from bol_claves x where x.correo = k.correo and x.id > k.id and (x.usado is not null or x.por = 'equipo')) group by correo) t),
    'fallas', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'donde', donde, 'mensaje', mensaje, 'correo', correo, 'equipo', equipo, 'veces', veces, 'ultima', ultima) order by ultima desc), '[]')
      from (select * from bol_fallas where evento_id = p_evento and ultima > now() - interval '15 days' order by ultima desc limit 100) f),
    'revisados', (select coalesce(jsonb_agg(clave), '[]') from bol_revisados where evento_id = p_evento),
    'ocupados', privado.bol_ocupados(p_evento),
    'puertas', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'activa', activa) order by nombre), '[]') from bol_puertas where evento_id = p_evento),
    'reclamos', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'monto', monto, 'pagado', pagado, 'correo', correo, 'celular', (select celular from bol_cuentas where correo = r.correo),
        'sugerida', (select min(p.compra_id::text) from bol_pagos p join bol_compras c on c.id = p.compra_id where p.evento_id = r.evento_id and p.monto = r.monto and privado.bol_mismo_nombre(r.nombre, p.pagador)
          and c.estado = 'pagada' having count(distinct p.compra_id) = 1)) order by creado), '[]')
      from bol_reclamos r where evento_id = p_evento and estado = 'pendiente'));
end $$;
-- p_id: un pago en revisión o un pedido
create function public.bol_comprobante(p_id uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare v_ev text; v_f text;
begin
  select evento_id, comprobante into v_ev, v_f from (select id, evento_id, comprobante from bol_reclamos union all select id, evento_id, comprobante from bol_compras) x where id = p_id;
  perform privado.bol_exige(v_ev);
  return v_f;
end $$;
-- La foto se conserva: si el abono aparece después, el equipo la vuelve a ver y puede devolver el pedido a «por confirmar».
create function public.bol_rechazar(p_pedido uuid, p_motivo text, p_deshacer boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c bol_compras;
begin
  select * into c from bol_compras where id = p_pedido and estado = 'pendiente' for update;
  if not found then return '{"error":"Ese pedido ya está pagado o no existe."}'; end if;
  perform privado.bol_exige(c.evento_id);
  update bol_compras set rechazo = case when not p_deshacer then coalesce(nullif(btrim(left(p_motivo, 200)), ''), 'Todavía no vemos ese pago en el banco.') end where id = c.id;
  return '{"ok":true}';
end $$;
-- Invitación para un comprador que el equipo ya conoce, o que olvidó su clave. La anterior deja de servir.
create function public.bol_invitar(p_compra uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c bol_compras; t text := privado.bol_token();
begin
  select * into c from bol_compras where id = p_compra;
  perform privado.bol_exige(c.evento_id);
  update bol_compras set token_hash = privado.bol_huella(t) where id = c.id;
  return jsonb_build_object('token', t);
end $$;

create function public.bol_resolver(p_reclamo uuid, p_compra uuid) returns jsonb   -- p_compra null: rechazar
language plpgsql security definer set search_path = public as $$
declare r bol_reclamos;
begin
  select * into r from bol_reclamos where id = p_reclamo and estado = 'pendiente' for update;
  if not found then return '{"error":"Ese caso ya se resolvió."}'; end if;
  perform privado.bol_exige(r.evento_id);
  if p_compra is not null then
    -- La compra pasa a la cuenta de quien mostró el comprobante
    update bol_compras set token_hash = null, correo = r.correo, reclamada = now() where id = p_compra and evento_id = r.evento_id and estado = 'pagada';
    if not found then return '{"error":"Elige el pago que corresponde."}'; end if;
  end if;
  update bol_reclamos set estado = case when p_compra is null then 'rechazado' else 'aprobado' end, compra_id = p_compra,
    comprobante = '', resuelto = now(), resuelto_por = auth.uid() where id = r.id;
  return '{"ok":true}';
end $$;

-- Crea o cambia un evento. p: id, nombre, precio, cupos, mesa, lugar, inicio, dias, llave, qr_pago, venta, abierto, avisos, hoja, hasta
-- qr_pago solo se cambia si viene, y tiene que ser de la misma llave: así nadie deja un QR que paga a otra cuenta por error
create function public.bol_evento_guardar(p jsonb) returns jsonb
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
    if not (case when v_mesa is null then privado.es_royal() else privado.puede('boletas_gestionar', v_mesa) end) then raise exception 'No tienes permiso para crear este evento'; end if;
    insert into bol_eventos (id, nombre, precio, cupos, mesa_id, lugar, inicio, dias, llave_breb, qr_pago, venta, abierto, asignar_hasta)
      values (v_id, btrim(p->>'nombre'), (p->>'precio')::int, (p->>'cupos')::int, v_mesa, nullif(btrim(p->>'lugar'),''), (p->>'inicio')::timestamptz, coalesce((p->>'dias')::int, 1),
        nullif(btrim(p->>'llave'),''), nullif(p->>'qr_pago',''), coalesce((p->>'venta')::boolean, false), coalesce((p->>'abierto')::boolean, false), (p->>'hasta')::timestamptz);
  end if;
  return '{"ok":true}';
end $$;
create function public.bol_mis_eventos() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre) order by inicio nulls last, nombre), '[]') from bol_eventos where privado.bol_gestiona(id);
$$;

-- Autoriza los QR: crea el de cada cupo con datos completos. Los que se completen después lo reciben al instante.
create function public.bol_emitir(p_evento text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform privado.bol_exige(p_evento);
  update bol_eventos set emitida = coalesce(emitida, now()) where id = p_evento;
  update bol_cupos k set qr = privado.bol_token() from bol_compras c where c.id = k.compra_id and c.estado = 'pagada' and k.evento_id = p_evento and k.autoriza is not null and k.qr is null;
  get diagnostics n = row_count;
  return jsonb_build_object('emitidas', n);
end $$;

-- ---------- venta en la página ----------
-- Compras confirmadas de los últimos 3 días. Siempre reales; el nombre solo sale si la persona lo autorizó.
create function privado.bol_recientes(ev text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('nombre', nombre, 'ciudad', ciudad, 'n', n, 'min', min) order by min), '[]') from (
    select case when c.publica then initcap(split_part(btrim(c.titular), ' ', 1)) end as nombre,
      coalesce(c.ciudad, (select k.ciudad from bol_cupos k where k.compra_id = c.id and k.ciudad ~ '^[[:alpha:] .]{3,40}$' order by k.n limit 1)) as ciudad,
      (select count(*) from bol_cupos k where k.compra_id = c.id) as n, greatest(0, extract(epoch from now() - g.cuando)::int / 60) as min
    from bol_compras c join (select compra_id, max(pagado) as cuando from bol_pagos where evento_id = ev group by 1) g on g.compra_id = c.id
    where c.evento_id = ev and c.estado = 'pagada' and g.cuando between now() - interval '3 days' and now() + interval '1 hour'
      and exists (select 1 from bol_cupos k where k.compra_id = c.id)
    order by g.cuando desc limit 12) t;
$$;
create function public.bol_evento(p_evento text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('id', id, 'nombre', nombre, 'precio', precio, 'lugar', lugar, 'inicio', inicio, 'dias', dias, 'arte', arte, 'ayuda', ayuda, 'abierto', privado.bol_abierto(id),
    'venta', venta and (inicio is null or now() < inicio), 'agotado', privado.bol_ocupados(id) >= cupos,
    -- El público no recibe cifras: solo si de verdad se está agotando (70 %) o quedan pocos (90 %)
    'demanda', case when avisos then case when privado.bol_ocupados(id) >= cupos * 0.9 then 'pocos' when privado.bol_ocupados(id) >= cupos * 0.7 then 'agotando' end end,
    'recientes', case when avisos then privado.bol_recientes(id) else '[]' end) from bol_eventos where id = p_evento), '{"no_existe":true}');
$$;
-- p_nombre: quien hace la transferencia, como sale en su banco. Así el pago se une solo al pedido.
create function public.bol_pedir(p_evento text, p_nombre text, p_correo text, p_clave text, p_cantidad integer, p_ciudad text default null, p_publica boolean default false, p_sesion text default null, p_celular text default null, p_autoriza boolean default false) returns jsonb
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
  if privado.bol_ocupados(ev.id) + p_cantidad > ev.cupos then return '{"error":"No quedan suficientes cupos."}'; end if;
  v_ref := upper(substr(privado.bol_token(), 1, 8));
  insert into bol_intentos (origen, nombre) values (v_o, 'PEDIDO');
  insert into bol_compras (evento_id, grupo, titular, correo, reclamada, ref, estado, cantidad, total, ciudad, publica)
    values (ev.id, 'PEDIDO ' || v_ref, btrim(p_nombre), v_cor, now(), v_ref, 'pendiente', p_cantidad, p_cantidad * ev.precio, nullif(btrim(p_ciudad),''), coalesce(p_publica, false)) returning id into v_id;
  v_tok := case when v_ses is null then privado.bol_abrir_sesion(v_cor, p_clave, privado.bol_celular(p_celular)) else p_sesion end;
  return jsonb_build_object('sesion', v_tok, 'token', v_tok || '.' || v_id);
end $$;
-- Une a mano un pago del banco con un pedido o con otra compra del mismo comprador, si nadie ha usado ese pago
create function public.bol_vincular(p_evento text, p_pago text, p_pedido uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g bol_pagos; v bol_compras; d bol_compras; v_precio int; v_quedan int;
begin
  perform privado.bol_exige(p_evento);
  select precio into v_precio from bol_eventos where id = p_evento for update;
  select * into d from bol_compras where id = p_pedido and evento_id = p_evento for update;
  if not found then return '{"error":"Esa compra no existe."}'; end if;
  select * into g from bol_pagos where evento_id = p_evento and id = p_pago for update;
  if not found then return '{"error":"Elige el pago."}'; end if;
  select * into v from bol_compras where id = g.compra_id for update;
  if v.id = d.id then return '{"error":"Ese pago ya está en esa compra."}'; end if;
  if v.estado = 'pagada' and (v.reclamada is not null or exists (select 1 from bol_cupos where compra_id = v.id and (nombre is not null or enlace is not null))) then
    return '{"error":"Ese pago ya tiene cupos en uso."}'; end if;
  update bol_pagos set compra_id = d.id where evento_id = p_evento and id = g.id;
  select coalesce(sum(monto), 0) / v_precio into v_quedan from bol_pagos where compra_id = v.id;
  if v.estado = 'pagada' then delete from bol_cupos where compra_id = v.id and n > v_quedan; end if;
  if v.estado = 'pagada' and not exists (select 1 from bol_pagos where compra_id = v.id) then delete from bol_importados where compra_id = v.id; delete from bol_compras where id = v.id; end if;
  if d.estado = 'pagada' then
    insert into bol_cupos (evento_id, compra_id, n) select p_evento, d.id, x from generate_series(1, (select sum(monto) / v_precio from bol_pagos where compra_id = d.id)::int) x on conflict (compra_id, n) do nothing;
    return '{"ok":true,"pagado":true}'; end if;
  return jsonb_build_object('ok', true, 'pagado', privado.bol_cerrar_pedido(d.id));
end $$;

-- ---------- puerta ----------
create function public.bol_puerta_guardar(p_evento text, p_nombre text, p_id uuid default null, p_activa boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t text := privado.bol_token();
begin
  perform privado.bol_exige(p_evento);
  if p_id is not null then update bol_puertas set activa = p_activa where id = p_id and evento_id = p_evento; return '{"ok":true}'; end if;
  if length(btrim(coalesce(p_nombre,''))) not between 2 and 40 then return '{"error":"Ponle nombre a la puerta."}'; end if;
  insert into bol_puertas (evento_id, nombre, token_hash) values (p_evento, btrim(p_nombre), privado.bol_huella(t));
  return jsonb_build_object('token', t);
end $$;
-- La lista sin internet lleva la huella del QR, no el QR: con ella no se puede fabricar una entrada
create function public.bol_puerta(p_token text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('puerta', p.nombre, 'evento', e.nombre, 'dias', e.dias, 'lista',
      (select coalesce(jsonb_agg(jsonb_build_array(privado.bol_huella(qr), nombre, privado.bol_tapa(correo), case when privado.bol_dia(now()) < privado.bol_dia(e.inicio) then case when privado.bol_dia(ensayo) = privado.bol_dia(now()) then ensayo end when e.dias = 1 or privado.bol_dia(ingreso) = privado.bol_dia(now()) then ingreso end)), '[]') from bol_cupos where evento_id = e.id and qr is not null),
      'inicio', e.inicio,
      -- Pagó pero no tiene QR: en la puerta no es un colado, va a la mesa de ayuda
      'faltan', (select coalesce(jsonb_agg(jsonb_build_array(k.nombre, c.titular, k.autoriza is not null)), '[]') from bol_cupos k join bol_compras c on c.id = k.compra_id where k.evento_id = e.id and c.estado = 'pagada' and k.qr is null))
    from bol_puertas p join bol_eventos e on e.id = p.evento_id where p.token_hash = privado.bol_huella(p_token) and p.activa), '{"no_existe":true}');
$$;
-- p_que: huella del QR. Marca el ingreso en el mismo paso: dos puertas no pueden aceptar el mismo QR.
-- Si el evento dura varios días, la entrada vale una vez cada día.
create function public.bol_ingresar(p_token text, p_que text, p_cuando timestamptz default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p bol_puertas; k bol_cupos; v_t timestamptz := least(coalesce(p_cuando, now()), now()); v_ya jsonb;
begin
  select * into p from bol_puertas where token_hash = privado.bol_huella(p_token) and activa;
  if not found then return '{"error":"Este enlace de puerta no está activo."}'; end if;
  select * into k from bol_cupos where evento_id = p.evento_id and qr is not null
    and privado.bol_huella(qr) = p_que for update;
  if not found then return '{"r":"mal"}'; end if;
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
-- Se tocó a la persona equivocada: la misma puerta puede deshacer su ingreso durante 10 minutos
create function public.bol_deshacer(p_token text, p_que text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p bol_puertas; k bol_cupos; v_u jsonb;
begin
  select * into p from bol_puertas where token_hash = privado.bol_huella(p_token) and activa;
  if not found then return '{"error":"Este enlace de puerta no está activo."}'; end if;
  select * into k from bol_cupos where evento_id = p.evento_id and qr is not null and privado.bol_huella(qr) = p_que for update;
  if not found then return '{"error":"No encontramos esa entrada."}'; end if;
  if privado.bol_dia(now()) < (select privado.bol_dia(inicio) from bol_eventos where id = p.evento_id) then update bol_cupos set ensayo = null where id = k.id; return '{"ok":true}'; end if;
  v_u := k.ingresos->-1;
  if v_u is null or v_u->>'puerta' <> p.nombre or (v_u->>'hora')::timestamptz < now() - interval '10 minutes' then
    return '{"error":"Solo se deshace el último ingreso de esta puerta, durante 10 minutos."}'; end if;
  update bol_cupos set ingresos = ingresos - -1, ingreso = (ingresos->-2->>'hora')::timestamptz, puerta = ingresos->-2->>'puerta' where id = k.id;
  return '{"ok":true}';
end $$;

-- Carga el archivo de control las veces que haga falta: solo agrega lo nuevo, nunca borra ni pisa lo que ya llenó la gente.
create function privado.bol_meter(p_evento text, p_pagos jsonb, p_asistentes jsonb, p_fuente text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ev bol_eventos; x jsonb; v_compra uuid; v_prev bol_pagos; v_nom text; v_cupo uuid;
  nuevos int := 0; nombres int := 0; creados int := 0; unidos int := 0; v_ids uuid[]; v_f timestamptz; distintos text[] := '{}'; sin_lugar text[] := '{}'; repetidos int := 0;
begin
  select * into ev from bol_eventos where id = p_evento for update;
  if not found then return '{"error":"Evento no encontrado."}'; end if;
  for x in select * from jsonb_array_elements(p_pagos) loop
    select * into v_prev from bol_pagos where evento_id = ev.id and id = x->>'id';
    if found then
      if v_prev.monto <> (x->>'monto')::int then distintos := distintos || (x->>'pagador'); end if;
      continue;
    end if;
    v_f := (x->>'fecha')::timestamp at time zone 'America/Bogota';
    -- El mismo abono puede llegar por el archivo y por el correo de la wallet con otro id: se cuenta una vez
    if exists (select 1 from bol_pagos where evento_id = ev.id and fuente <> p_fuente and monto = (x->>'monto')::int
      and privado.bol_norm(pagador) = privado.bol_norm(x->>'pagador') and pagado between v_f - interval '5 minutes' and v_f + interval '5 minutes') then
      repetidos := repetidos + 1; continue; end if;
    -- ¿Es el pago de un pedido de la página? Mismo nombre y valor, después del pedido, y que sea uno solo
    select array_agg(id) into v_ids from bol_compras where evento_id = ev.id and estado = 'pendiente' and total = (x->>'monto')::int
      and v_f between creado - interval '10 minutes' and creado + interval '3 days' and privado.bol_mismo_nombre(titular, x->>'pagador');
    -- O un abono parcial de su único pedido: el comprador ve cuánto falta
    if cardinality(v_ids) is distinct from 1 then
      select array_agg(c.id) into v_ids from bol_compras c cross join lateral (select coalesce(sum(monto), 0) s from bol_pagos where compra_id = c.id) a where c.evento_id = ev.id and c.estado = 'pendiente'
        and v_f between c.creado - interval '10 minutes' and c.creado + case when a.s > 0 then interval '30 days' else interval '3 days' end and privado.bol_mismo_nombre(c.titular, x->>'pagador');
      if cardinality(v_ids) = 1 and (x->>'monto')::int > (select c.total - coalesce((select sum(monto) from bol_pagos where compra_id = c.id), 0) from bol_compras c where c.id = v_ids[1]) then v_ids := v_ids || v_ids; end if;
    end if;
    if cardinality(v_ids) = 1 then v_compra := v_ids[1];
    -- Varios pedidos sin pagar, o pagó de más: queda libre para que el equipo lo una, sin mezclarlo con otra compra suya
    elsif cardinality(v_ids) > 1 then
      insert into bol_compras (evento_id, grupo, titular) values (ev.id, privado.bol_norm(x->>'grupo') || ' ABONO ' || (x->>'id'), btrim(x->>'grupo')) returning id into v_compra;
    else
      insert into bol_compras (evento_id, grupo, titular) values (ev.id, privado.bol_norm(x->>'grupo'), btrim(x->>'grupo'))
        on conflict (evento_id, grupo) do update set grupo = excluded.grupo returning id into v_compra;
    end if;
    insert into bol_pagos (id, evento_id, compra_id, pagador, monto, pagado, hora_ok, fuente)
      values (x->>'id', ev.id, v_compra, btrim(x->>'pagador'), (x->>'monto')::int, v_f, true, p_fuente);
    if privado.bol_cerrar_pedido(v_compra) then unidos := unidos + 1; end if;
    nuevos := nuevos + 1;
  end loop;
  -- Si más de 10 personas pagaron en la misma media hora, cualquiera adivina la hora: esos pagos piden comprobante
  update bol_pagos a set hora_ok = (select count(*) from bol_pagos b where b.evento_id = a.evento_id and b.pagado between a.pagado - interval '15 minutes' and a.pagado + interval '15 minutes') <= 10
    where a.evento_id = ev.id;
  insert into bol_cupos (evento_id, compra_id, n)
    select ev.id, t.compra_id, g from (select compra_id, sum(monto) / ev.precio q from bol_pagos where evento_id = ev.id and compra_id in (select id from bol_compras where ref is null) group by 1) t, generate_series(1, t.q::int) g
    on conflict (compra_id, n) do nothing;
  get diagnostics creados = row_count;
  for x in select * from jsonb_array_elements(p_asistentes) loop
    v_nom := privado.bol_norm(x->>'nombre');
    select compra_id into v_compra from bol_pagos where evento_id = ev.id and id = x->>'pago';
    if v_compra is null then select id into v_compra from bol_compras where evento_id = ev.id and grupo = privado.bol_norm(x->>'pagador'); end if;
    if v_compra is null then sin_lugar := sin_lugar || (x->>'nombre'); continue; end if;
    if exists (select 1 from bol_importados where compra_id = v_compra and nombre = v_nom)
      or exists (select 1 from bol_cupos where compra_id = v_compra and privado.bol_norm(nombre) = v_nom) then continue; end if;
    select id into v_cupo from bol_cupos where compra_id = v_compra and nombre is null and enlace is null order by n limit 1;
    if v_cupo is null then sin_lugar := sin_lugar || (x->>'nombre'); continue; end if;
    update bol_cupos set nombre = btrim(x->>'nombre'), ciudad = nullif(btrim(x->>'ciudad'), ''), linea = nullif(btrim(x->>'linea'), ''), cambiado = now() where id = v_cupo;
    insert into bol_importados values (v_compra, v_nom);
    nombres := nombres + 1;
  end loop;
  return jsonb_build_object('excede', greatest(0, privado.bol_ocupados(ev.id) - ev.cupos), 'unidos', unidos, 'repetidos', repetidos, 'pagos', nuevos, 'cupos', creados, 'nombres', nombres, 'distintos', to_jsonb(distintos), 'sin_lugar', to_jsonb(sin_lugar));
end $$;

create function public.bol_cargar(p_evento text, p_pagos jsonb, p_asistentes jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform privado.bol_exige(p_evento);
  return privado.bol_meter(p_evento, p_pagos, p_asistentes, 'archivo');
end $$;
-- Pre-registro: se puede repetir la carga; actualiza por correo y nunca crea cupos
create function public.bol_cargar_prerregistro(p_evento text, p_filas jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform privado.bol_exige(p_evento);
  insert into bol_prerregistro (evento_id, email, nombre, palabras, celular, ciudad, mesa, cargo, rango, pedidos)
    select distinct on (lower(btrim(x->>'email'))) p_evento, lower(btrim(x->>'email')), btrim(x->>'nombre'), privado.bol_palabras(x->>'nombre'), privado.bol_celular(x->>'celular'),
      nullif(btrim(x->>'ciudad'),''), nullif(btrim(x->>'mesa'),''), nullif(btrim(x->>'cargo'),''), nullif(btrim(x->>'rango'),''), coalesce((x->>'pedidos')::int, 0)
    from jsonb_array_elements(p_filas) x where coalesce(btrim(x->>'email'),'') <> '' and coalesce(btrim(x->>'nombre'),'') <> ''
    order by 2
  on conflict (evento_id, email) do update set nombre = excluded.nombre, palabras = excluded.palabras, celular = excluded.celular, ciudad = excluded.ciudad,
    mesa = excluded.mesa, cargo = excluded.cargo, rango = excluded.rango, pedidos = excluded.pedidos;
  get diagnostics n = row_count;
  return jsonb_build_object('filas', n);
end $$;
-- Los avisos de abono que reenvía el correo de la wallet. Solo el servidor (rol de servicio): p_pagos = [{id, pagador, monto, fecha, grupo}]
create function public.bol_avisos(p_evento text, p_pagos jsonb) returns jsonb
language sql security definer set search_path = public as $$
  select privado.bol_meter(p_evento, p_pagos, '[]'::jsonb, 'aviso');
$$;

-- ---------- lectura del archivo de control (solo servidor) ----------
create function public.bol_hojas() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'hoja', hoja)), '[]') from bol_eventos
    where hoja is not null and (inicio is null or privado.bol_dia(now()) < privado.bol_dia(inicio) + dias);
$$;
-- Nunca borra: si un pago ya cargado cambió de valor o desapareció del archivo, lo deja y avisa para que alguien decida
create function public.bol_hoja_leida(p_evento text, p_pagos jsonb, p_asistentes jsonb, p_error text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb; v_faltan text; v_dist text;
begin
  if jsonb_array_length(p_pagos) = 0 then update bol_eventos set hoja_error = coalesce(p_error, 'El archivo llegó vacío.') where id = p_evento; return '{"error":true}'; end if;
  v := privado.bol_meter(p_evento, p_pagos, p_asistentes, 'archivo');
  select string_agg(pagador, ', ') into v_faltan from (select pagador from bol_pagos where evento_id = p_evento and fuente = 'archivo'
    and id not in (select x->>'id' from jsonb_array_elements(p_pagos) x where x->>'id' is not null) order by pagado limit 10) t;
  select string_agg(x, ', ') into v_dist from jsonb_array_elements_text(v->'distintos') x;
  update bol_eventos set hoja_en = now(), hoja_error = nullif(concat_ws(' ', p_error, 'Ya no están en el archivo: ' || v_faltan || '.', 'Cambió el valor de: ' || v_dist || '.',
    case when (v->>'excede')::int > 0 then 'Hay ' || (v->>'excede') || ' cupos de más sobre el total del evento.' end), '') where id = p_evento;
  return v;
end $$;


-- Hasta la última parte (0012) ninguna función de la boletería queda abierta al público
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public','privado') and p.proname like 'bol\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;
