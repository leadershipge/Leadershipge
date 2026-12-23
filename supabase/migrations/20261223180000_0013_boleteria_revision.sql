-- Leadership Las Américas · 0013: boletería, dos correcciones de la revisión final (23 dic 2026).
-- 1) bol_reclamar: el freno de 10 intentos se contaba por el texto escrito, así que «JUAN PEREZ» y «PEREZ JUAN» sumaban aparte.
--    Ahora cada fallo se anota también contra el pagador al que apunta el nombre, y el freno mira ese contador.
-- 2) bol_evento: «se están agotando» y «quedan pocos» cuentan solo cupos pagados, no pedidos sin pagar.
-- No cambia tablas ni permisos: create or replace conserva los que dio la 0012.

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
        from (select sum(monto) s, (select precio from bol_eventos where id = p_evento) p from bol_pagos where compra_id = v_ids[1]) t where s < p;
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

create or replace function public.bol_evento(p_evento text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('id', id, 'nombre', nombre, 'precio', precio, 'lugar', lugar, 'inicio', inicio, 'dias', dias, 'arte', arte, 'ayuda', ayuda, 'abierto', privado.bol_abierto(id),
    'venta', venta and (inicio is null or now() < inicio), 'agotado', privado.bol_ocupados(id) >= cupos,
    -- El público no recibe cifras: solo si de verdad se está agotando (70 %) o quedan pocos (90 %), contando lo PAGADO.
    -- «agotado» sí cuenta los pedidos en curso, para no vender de más.
    'demanda', case when avisos then (select case when v >= cupos * 0.9 then 'pocos' when v >= cupos * 0.7 then 'agotando' end
      from (select count(*) v from bol_cupos k join bol_compras c on c.id = k.compra_id where k.evento_id = bol_eventos.id and c.estado = 'pagada') t) end,
    'recientes', case when avisos then privado.bol_recientes(id) else '[]' end) from bol_eventos where id = p_evento), '{"no_existe":true}');
$$;
