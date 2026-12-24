-- 0018 · Boletería: la IA lee el comprobante de «Ya pagué»
-- La Edge Function boletas-comprobante manda la foto a Claude, que lee valor, fecha y hora, si fue exitosa, la llave que recibió
-- y el número de operación. Aquí se guarda cada lectura. Si cuadra con el abono del archivo (mismo valor y mismo minuto), la
-- compra se aprueba sola y sus QR quedan activos. Un comprobante (la misma foto o el mismo número de operación) sirve una sola vez.

create table public.bol_lecturas (
  id         uuid primary key default gen_random_uuid(),
  evento_id  text not null references public.bol_eventos(id),
  origen     text not null,                -- huella de la IP, para limitar intentos
  huella     text not null,                -- sha256 de la foto tal como se sube
  legible    boolean not null default false,
  exitosa    boolean, valor integer, pagado timestamptz, llave text, llave_ok boolean, operacion text, banco text,
  creado     timestamptz not null default now(),
  usada      timestamptz, compra_id uuid references public.bol_compras(id), correo text
);
create index bol_lecturas_creado on public.bol_lecturas (creado);
create index bol_lecturas_huella on public.bol_lecturas (huella);
create unique index bol_lecturas_huella_usada on public.bol_lecturas (huella) where usada is not null;
create unique index bol_lecturas_operacion_usada on public.bol_lecturas (evento_id, operacion) where usada is not null and operacion is not null;
alter table public.bol_lecturas enable row level security;
revoke all on public.bol_lecturas from public, anon, authenticated;

create or replace function privado.bol_llave(t text) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(lower(coalesce(t, '')), '[^a-z0-9]', '', 'g');
$$;

-- Antes de leer: evento abierto, límite de intentos y foto ya usada. Si esa misma foto ya se leyó, devuelve esa lectura (no se paga dos veces).
create function public.bol_lectura_permiso(p_evento text, p_origen text, p_huella text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare L bol_lecturas;
begin
  if not exists (select 1 from bol_eventos where id = p_evento) or not privado.bol_abierto(p_evento) then
    return '{"error":"La asignación de boletas no está abierta en este momento."}'; end if;
  if exists (select 1 from bol_lecturas where huella = p_huella and usada is not null) then
    return '{"error":"Este comprobante ya se usó para registrar otra compra. Si es tuyo, escríbele al equipo del evento."}'; end if;
  select * into L from bol_lecturas where huella = p_huella and evento_id = p_evento and creado > now() - interval '1 day' order by creado desc limit 1;
  if L.id is not null then return jsonb_build_object('lectura', privado.bol_lectura_ver(L)); end if;
  delete from bol_lecturas where creado < now() - interval '30 days' and usada is null;
  if (select count(*) from bol_lecturas where origen = p_origen and creado > now() - interval '1 hour') >= 20 then
    return '{"error":"Hiciste muchos intentos. Espera una hora o escribe los datos a mano."}'; end if;
  if (select count(*) from bol_lecturas where creado > now() - interval '1 day') >= 1500 then
    return '{"error":"Ahora no podemos leer comprobantes. Escribe los datos a mano."}'; end if;
  return '{"ok":true}';
end $$;

-- Lo que ve la página de una lectura: nunca el número de operación completo
create function privado.bol_lectura_ver(L public.bol_lecturas) returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object('id', L.id, 'legible', L.legible, 'exitosa', L.exitosa, 'valor', L.valor, 'llave_ok', L.llave_ok,
    'fecha', to_char(L.pagado at time zone 'America/Bogota', 'YYYY-MM-DD"T"HH24:MI'),
    'repetido', L.operacion is not null and exists (select 1 from bol_lecturas x where x.usada is not null and x.id <> L.id and x.evento_id = L.evento_id and x.operacion = L.operacion));
$$;

-- Después de leer: guarda lo que devolvió la IA. p_datos: {legible, exitosa, valor, fecha "AAAA-MM-DD", hora "HH:MM", llave, operacion, banco}
create function public.bol_lectura_guardar(p_evento text, p_origen text, p_huella text, p_datos jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare L bol_lecturas; v_t timestamptz; v_llave text; d jsonb := coalesce(p_datos, '{}');
begin
  select llave_breb into v_llave from bol_eventos where id = p_evento;
  begin v_t := ((d->>'fecha') || ' ' || (d->>'hora'))::timestamp at time zone 'America/Bogota'; exception when others then v_t := null; end;
  if v_t is not null and (v_t > now() + interval '1 day' or v_t < now() - interval '1 year') then v_t := null; end if;
  insert into bol_lecturas (evento_id, origen, huella, legible, exitosa, valor, pagado, llave, llave_ok, operacion, banco)
    values (p_evento, p_origen, p_huella,
      coalesce((d->>'legible')::boolean, false) and v_t is not null and coalesce((d->>'valor')::numeric, 0) between 1 and 100000000,
      (d->>'exitosa')::boolean, nullif(round(coalesce((d->>'valor')::numeric, 0)), 0)::integer, v_t, left(d->>'llave', 120),
      privado.bol_llave(v_llave) <> '' and privado.bol_llave(d->>'llave') like '%' || privado.bol_llave(v_llave) || '%',
      nullif(left(regexp_replace(coalesce(d->>'operacion', ''), '\s', '', 'g'), 80), ''), left(d->>'banco', 60))
    returning * into L;
  return privado.bol_lectura_ver(L);
end $$;

revoke execute on function public.bol_lectura_permiso(text, text, text), public.bol_lectura_guardar(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.bol_lectura_permiso(text, text, text), public.bol_lectura_guardar(text, text, text, jsonb) to service_role;
revoke execute on function privado.bol_lectura_ver(public.bol_lecturas), privado.bol_llave(text) from public, anon, authenticated;

-- «Ya pagué» recibe la lectura
drop function public.bol_reclamar(text, text, integer, timestamp, text, text, text, text, text, boolean);
create or replace function public.bol_reclamar(p_evento text, p_nombre text, p_monto integer, p_fecha timestamp, p_correo text, p_clave text, p_comprobante text default null, p_sesion text default null, p_celular text default null, p_autoriza boolean default false, p_lectura uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_ses text := privado.bol_sesion(p_sesion); v_cor text := coalesce(privado.bol_sesion(p_sesion), privado.bol_correo(p_correo)); v_nom text := privado.bol_norm(p_nombre);
  v_cuando timestamptz := p_fecha at time zone 'America/Bogota';
  v_origen text := privado.bol_origen(); v_grupos text[]; v_ids uuid[]; v_tok text; v_ok integer; v_id uuid; e text; v_ref text; v_cant integer; v_pre integer; L bol_lecturas; v_auto boolean := false;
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
  -- Lectura del comprobante hecha por la IA (boletas-comprobante). Solo cuenta si es la misma foto que se sube ahora.
  if p_lectura is not null and p_comprobante is not null then
    select * into L from bol_lecturas where id = p_lectura and evento_id = p_evento and creado > now() - interval '1 day' and usada is null and huella = privado.bol_huella(p_comprobante);
    if L.id is not null and exists (select 1 from bol_lecturas x where x.usada is not null and x.id <> L.id and (x.huella = L.huella or (L.operacion is not null and x.evento_id = L.evento_id and x.operacion = L.operacion))) then
      return '{"error":"Este comprobante ya se usó para registrar otra compra. Si es tuyo, escríbele al equipo del evento."}'; end if;
    v_auto := L.id is not null and L.legible and L.exitosa and L.llave_ok and L.valor = p_monto and L.pagado between v_cuando - interval '2 minutes' and v_cuando + interval '2 minutes';
  end if;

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
      if v_ok = 1 then update bol_lecturas set usada = now(), compra_id = v_ids[1], correo = v_cor where id = L.id; v_tok := case when v_ses is null then privado.bol_abrir_sesion(v_cor, p_clave, privado.bol_celular(p_celular)) else p_sesion end; return jsonb_build_object('sesion', v_tok, 'token', v_tok || '.' || v_ids[1]); end if;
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
    -- La IA leyó un comprobante exitoso a la llave del evento, por ese valor y en el mismo minuto que el abono del archivo: se aprueba solo
    v_auto := v_auto and exists (select 1 from bol_pagos where compra_id = v_ids[1] and monto = L.valor and pagado between L.pagado - interval '3 minutes' and L.pagado + interval '3 minutes');
    update bol_compras set token_hash = null, correo = v_cor, reclamada = now() where id = v_ids[1] and reclamada is null;
    insert into bol_reclamos (evento_id, nombre, monto, pagado, correo, comprobante, compra_id, estado, resuelto)
      values (p_evento, btrim(p_nombre), p_monto, v_cuando, v_cor, p_comprobante, v_ids[1], case when v_auto then 'aprobado' else 'pendiente' end, case when v_auto then now() end);
    update bol_lecturas set usada = now(), compra_id = v_ids[1], correo = v_cor where id = L.id;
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
  update bol_lecturas set usada = now(), compra_id = v_id, correo = v_cor where id = L.id;
  return jsonb_build_object('sesion', v_tok, 'token', v_tok || '.' || v_id);
end $$;
revoke execute on function public.bol_reclamar(text, text, integer, timestamp, text, text, text, text, text, boolean, uuid) from public;
grant execute on function public.bol_reclamar(text, text, integer, timestamp, text, text, text, text, text, boolean, uuid) to anon, authenticated;
