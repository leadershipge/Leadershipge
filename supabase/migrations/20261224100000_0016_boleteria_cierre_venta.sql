-- Fecha y hora en que se cierra la venta de la página. Vacía: la venta sigue hasta que empieza el evento.
alter table public.bol_eventos add column if not exists venta_hasta timestamptz;

-- ---------- Precio por etapas ----------
-- Ej.: $60.000 hasta el 1 de enero y $90.000 desde ahí. Cada pago vale según su fecha; cada pedido de la página, según cuándo se hizo.
alter table public.bol_eventos add column if not exists precio2 integer check (precio2 > 0), add column if not exists precio2_desde timestamptz;

create or replace function privado.bol_precio(p_evento text, p_cuando timestamptz) returns integer language sql stable security definer set search_path = public as $$
  select case when precio2 is not null and precio2_desde is not null and coalesce(p_cuando, now()) >= precio2_desde then precio2 else precio end from bol_eventos where id = p_evento;
$$;

-- Cierre de la venta y segundo precio, desde Ajustes.
drop function if exists public.bol_venta_hasta(text, timestamptz);
create or replace function public.bol_venta_ajustes(p_evento text, p_hasta timestamptz, p_precio2 integer, p_desde timestamptz) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entra con tu usuario'; end if;
  perform privado.bol_exige(p_evento);
  if (p_precio2 is null) <> (p_desde is null) then return '{"error":"Para cambiar de precio pon la fecha y el nuevo precio."}'; end if;
  if p_precio2 is not null and p_precio2 <= 0 then return '{"error":"Revisa el nuevo precio."}'; end if;
  if p_desde is not null and p_desde < now() and p_desde is distinct from (select precio2_desde from bol_eventos where id = p_evento) then
    return '{"error":"La fecha del nuevo precio ya pasó. Pon una fecha futura."}'; end if;
  update bol_eventos set venta_hasta = p_hasta, precio2 = p_precio2, precio2_desde = p_desde where id = p_evento;
  return '{"ok":true}';
end $$;
revoke all on function public.bol_venta_ajustes(text, timestamptz, integer, timestamptz) from public, anon;
grant execute on function public.bol_venta_ajustes(text, timestamptz, integer, timestamptz) to authenticated;

-- Un pedido de la página cobra el precio del momento en que se hace, y no entra después del cierre.
create or replace function privado.bol_cierre_venta() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.ref is not null then
    if exists (select 1 from bol_eventos where id = new.evento_id and venta_hasta is not null and now() >= venta_hasta) then
      raise exception 'La venta de este evento ya cerró.'; end if;
    new.total := new.cantidad * privado.bol_precio(new.evento_id, now());
  end if;
  return new;
end $$;

create or replace function public.bol_evento(p_evento text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('id', id, 'nombre', nombre, 'precio', privado.bol_precio(id, now()), 'lugar', lugar, 'inicio', inicio, 'dias', dias, 'arte', arte, 'ayuda', ayuda, 'abierto', privado.bol_abierto(id),
    'venta', venta and (inicio is null or now() < inicio) and (venta_hasta is null or now() < venta_hasta),
    'venta_hasta', venta_hasta, 'cerrada', venta_hasta is not null and now() >= venta_hasta,
    'sube', case when precio2_desde > now() then jsonb_build_object('precio', precio2, 'desde', precio2_desde) end,
    'agotado', privado.bol_ocupados(id) >= cupos,
    'demanda', case when avisos then (select case when v >= cupos * 0.9 then 'pocos' when v >= cupos * 0.7 then 'agotando' end
      from (select count(*) v from bol_cupos k join bol_compras c on c.id = k.compra_id where k.evento_id = bol_eventos.id and c.estado = 'pagada') t) end,
    'recientes', case when avisos then privado.bol_recientes(id) else '[]' end) from bol_eventos where id = p_evento), '{"no_existe":true}');
$$;

-- Los cupos de cada pago se cuentan con el precio de su fecha.
create or replace function privado.bol_meter(p_evento text, p_pagos jsonb, p_asistentes jsonb, p_fuente text) returns jsonb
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
    select ev.id, t.compra_id, g from (select compra_id, floor(sum(monto::numeric / privado.bol_precio(evento_id, pagado)) + 0.000001)::int q from bol_pagos where evento_id = ev.id and compra_id in (select id from bol_compras where ref is null) group by 1) t, generate_series(1, t.q::int) g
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

create or replace function public.bol_vincular(p_evento text, p_pago text, p_pedido uuid) returns jsonb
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
  select coalesce(floor(sum(monto::numeric / privado.bol_precio(evento_id, pagado)) + 0.000001)::int, 0) into v_quedan from bol_pagos where compra_id = v.id;
  if v.estado = 'pagada' then delete from bol_cupos where compra_id = v.id and n > v_quedan; end if;
  if v.estado = 'pagada' and not exists (select 1 from bol_pagos where compra_id = v.id) then delete from bol_importados where compra_id = v.id; delete from bol_compras where id = v.id; end if;
  if d.estado = 'pagada' then
    insert into bol_cupos (evento_id, compra_id, n) select p_evento, d.id, x from generate_series(1, (select floor(sum(monto::numeric / privado.bol_precio(evento_id, pagado)) + 0.000001)::int from bol_pagos where compra_id = d.id)::int) x on conflict (compra_id, n) do nothing;
    return '{"ok":true,"pagado":true}'; end if;
  return jsonb_build_object('ok', true, 'pagado', privado.bol_cerrar_pedido(d.id));
end $$;

create or replace function public.bol_reclamar(p_evento text, p_nombre text, p_monto integer, p_fecha timestamp, p_correo text, p_clave text, p_comprobante text default null, p_sesion text default null, p_celular text default null, p_autoriza boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_ses text := privado.bol_sesion(p_sesion); v_cor text := coalesce(privado.bol_sesion(p_sesion), privado.bol_correo(p_correo)); v_nom text := privado.bol_norm(p_nombre);
  v_cuando timestamptz := p_fecha at time zone 'America/Bogota';
  v_origen text := privado.bol_origen(); v_grupos text[]; v_ids uuid[]; v_tok text; v_ok integer; v_id uuid; e text;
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
  if (select count(*) from bol_reclamos where correo = v_cor and estado = 'pendiente') >= 3 then
    return '{"error":"Ya tienes pagos en revisión con este correo. Te avisamos cuando estén listos."}'; end if;
  insert into bol_reclamos (evento_id, nombre, monto, pagado, correo, comprobante)
    values (p_evento, btrim(p_nombre), p_monto, v_cuando, v_cor, p_comprobante) returning id into v_id;
  v_tok := case when v_ses is null then privado.bol_abrir_sesion(v_cor, p_clave, privado.bol_celular(p_celular)) else p_sesion end;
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
  return jsonb_build_object('estado', case when c.estado = 'pagada' then 'lista' when c.comprobante is not null and c.rechazo is null then 'verificando' else 'por_pagar' end,
    'titular', c.titular, 'revisado', ev.hoja_en, 'emitida', ev.emitida is not null, 'precio', coalesce(c.total / nullif(c.cantidad, 0), privado.bol_precio(ev.id, now())), 'abonado', (select coalesce(sum(monto), 0) from bol_pagos where compra_id = c.id),
    'abierto', privado.bol_abierto(c.evento_id), 'evento', jsonb_build_object('nombre', ev.nombre, 'hasta', ev.asignar_hasta, 'lugar', ev.lugar, 'inicio', ev.inicio, 'dias', ev.dias, 'ayuda', ev.ayuda, 'lineas', ev.lineas),
    'cupos', (select coalesce(jsonb_agg(jsonb_build_object('n', n, 'nombre', nombre, 'ciudad', ciudad, 'cargo', cargo, 'mesa', mesa, 'rango', rango, 'linea', linea, 'qr', qr, 'cor', privado.bol_tapa(correo),
        'enlace', enlace, 'listo', autoriza is not null, 'ingreso', ingreso is not null) order by n), '[]') from bol_cupos where compra_id = c.id))
    || case when c.estado = 'pendiente' then jsonb_build_object('ref', c.ref, 'cantidad', c.cantidad, 'total', c.total, 'vence', c.creado + interval '48 hours', 'llave', ev.llave_breb, 'qr_pago', ev.qr_pago, 'rechazo', c.rechazo) else '{}' end;
end $$;

-- Ningún pedido nuevo de la página después del cierre, aunque alguien tenga la página abierta.
drop trigger if exists bol_cierre_venta on public.bol_compras;
create trigger bol_cierre_venta before insert on public.bol_compras for each row execute function privado.bol_cierre_venta();

-- ---------- QR desde el primer momento ----------
-- Quien completa los datos recibe su QR de una vez. La puerta solo lo acepta cuando el pago está confirmado.
create or replace function privado.bol_guardar(p_cupo uuid, d jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare v_nom text := btrim(regexp_replace(coalesce(d->>'nombre',''), '\s+', ' ', 'g'));
  v_cor text := privado.bol_correo(d->>'correo');
  k bol_cupos; v_pagada boolean; v_otra boolean;
  v_ciu text := btrim(coalesce(d->>'ciudad','')); v_lin text := btrim(coalesce(d->>'linea',''));
  v_car text := coalesce(d->>'cargo',''); v_mes text := case when d->>'cargo' <> 'No tengo mesa' then nullif(d->>'mesa','') end;
begin
  select * into k from bol_cupos where id = p_cupo;
  select estado = 'pagada' into v_pagada from bol_compras where id = k.compra_id;
  if length(v_nom) > 100 or cardinality(string_to_array(privado.bol_norm(v_nom), ' ')) < 2 then return 'Escribe nombre y apellido.'; end if;
  if btrim(coalesce(d->>'correo','')) = '' then v_cor := k.correo; elsif v_cor is null then return 'Revisa el correo.'; end if;
  if v_cor is null then return 'Falta el correo.'; end if;
  if length(v_ciu) not between 2 and 60 then return 'Falta la ciudad.'; end if;
  if coalesce(d->>'rango','') not in ('Invitado','Aprendiz Elite','Elite','Constructor','Bronce','Plata','Oro','Platino','Diamante','Diamante Ejecutivo','Diamante Premier','Diamante Royal') then return 'Elige el rango.'; end if;
  -- Las mismas preguntas y opciones del pre-registro de leadershipamericas.com
  if v_car not in ('Mesa de diamantes','Capitán de zona','Capitán de mesa','Capitán de comité','Integrante','No tengo mesa') then return 'Elige el cargo.'; end if;
  if v_car <> 'No tengo mesa' and coalesce(v_mes,'') not in ('A','B','C') then return 'Elige la mesa de liderazgo.'; end if;
  if length(v_lin) < 3 then return 'Falta el Diamante Royal de la línea de auspicio.'; end if;
  if length(v_lin) > 100 then return 'El nombre del Diamante Royal es muy largo.'; end if;
  if (d->>'autoriza') is distinct from 'true' then return 'Falta autorizar el uso de los datos.'; end if;
  -- Otro correo, o un nombre sin ninguna palabra en común, es otra persona: nacen QR y enlace nuevos, y los anteriores
  -- dejan de servir. Corregir una parte del nombre, la ciudad o los demás datos conserva el mismo QR.
  v_otra := k.autoriza is not null and (v_cor <> k.correo or not string_to_array(privado.bol_norm(v_nom), ' ') && string_to_array(privado.bol_norm(k.nombre), ' '));
  -- Un pedido sin pagar no le quita el puesto a quien ya pagó
  if v_pagada then update bol_cupos q set autoriza = null from bol_compras c
    where c.id = q.compra_id and c.estado = 'pendiente' and q.evento_id = k.evento_id and q.correo = v_cor and q.autoriza is not null and q.id <> k.id; end if;
  update bol_cupos set nombre = v_nom, correo = v_cor, ciudad = v_ciu, cargo = v_car, mesa = v_mes, rango = d->>'rango',
    linea = v_lin, autoriza = now(), cambiado = now(), enlace = coalesce(case when not v_otra then enlace end, privado.bol_token()),
    qr = coalesce(case when not v_otra then qr end, privado.bol_token())
    where id = p_cupo;
  return null;
exception when unique_violation then return 'Ese correo ya tiene una entrada para este evento. Cada persona pone el suyo.';
end $$;

create or replace function privado.bol_cerrar_pedido(p_compra uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare c bol_compras;
begin
  select * into c from bol_compras where id = p_compra for update;
  if c.estado = 'pagada' or (select coalesce(sum(monto), 0) from bol_pagos where compra_id = c.id) < c.total then return false; end if;
  update bol_compras set estado = 'pagada', comprobante = null, rechazo = null where id = c.id;
  insert into bol_cupos (evento_id, compra_id, n) select c.evento_id, c.id, g from generate_series(1, c.cantidad) g on conflict (compra_id, n) do nothing;
  update bol_cupos set qr = privado.bol_token() where compra_id = c.id and autoriza is not null and qr is null;
  return true;
end $$;

-- Los QR de pedidos sin pago confirmado reciben uno aunque los datos ya estuvieran completos.
update bol_cupos set qr = privado.bol_token() where autoriza is not null and qr is null;

create or replace function public.bol_puerta(p_token text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('puerta', p.nombre, 'evento', e.nombre, 'dias', e.dias, 'lista',
      (select coalesce(jsonb_agg(jsonb_build_array(privado.bol_huella(qr), nombre, privado.bol_tapa(correo), case when privado.bol_dia(now()) < privado.bol_dia(e.inicio) then case when privado.bol_dia(ensayo) = privado.bol_dia(now()) then ensayo end when e.dias = 1 or privado.bol_dia(ingreso) = privado.bol_dia(now()) then ingreso end)), '[]') from bol_cupos where evento_id = e.id and qr is not null and compra_id in (select id from bol_compras where estado = 'pagada')),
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
  if (select estado from bol_compras where id = k.compra_id) <> 'pagada' then return jsonb_build_object('r', 'pendiente', 'nombre', k.nombre); end if;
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
