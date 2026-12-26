-- 0024 · Boletería: unir solos los pagos que llegaron antes que el pedido (o con el nombre un poco distinto)
-- Caso real: la persona pagó, el archivo creó una compra a nombre del banco, y después hizo su pedido en la página y subió
-- el comprobante. El pago ya estaba "usado" en la compra del archivo, así que el pedido quedaba pendiente para siempre.
-- También: el pedido dice «Ana María Ruiz Pardo» y el banco «ANA MARIA RUIZ», o «Baza» y «Basa».
-- Después de cada lectura del archivo, cada pedido pendiente con comprobante busca UNA compra del archivo que:
--   · nadie haya reclamado ni usado (sin nombres, enlaces ni ingresos),
--   · sume exactamente el total del pedido,
--   · tenga un pago con al menos 2 palabras del nombre en común,
--   · y a la hora que leyó la IA en el comprobante (±10 min); si no hay lectura, después de hecho el pedido.
-- Si hay una sola, sus pagos pasan al pedido, el pedido queda pagado con sus QR y la compra vacía se borra. Si hay varias o
-- ninguna, no toca nada: sigue la alerta para que lo revise una persona.

create function privado.bol_parecido(a text, b text) returns boolean language sql immutable set search_path = '' as $$
  select (select count(*) from (select unnest(string_to_array(privado.bol_norm(a), ' ')) intersect select unnest(string_to_array(privado.bol_norm(b), ' '))) w
    where length(w.unnest) > 1) >= 2;
$$;

create function privado.bol_unir_pendientes(p_evento text) returns int
language plpgsql security definer set search_path = public as $$
declare o bol_compras; l bol_lecturas; v_ids uuid[]; s bol_compras; n int := 0;
begin
  for o in select * from bol_compras where evento_id = p_evento and estado = 'pendiente' and coalesce(comprobante, '') <> '' and rechazo is null order by comprobante_en loop
    select * into l from bol_lecturas where compra_id = o.id and legible and exitosa and valor = o.total order by creado desc limit 1;
    select array_agg(c.id) into v_ids from bol_compras c
      where c.evento_id = p_evento and c.id <> o.id and c.ref is null and c.estado = 'pagada' and c.reclamada is null
        and not exists (select 1 from bol_cupos k where k.compra_id = c.id and (k.nombre is not null or k.enlace is not null or k.ingreso is not null))
        and not exists (select 1 from bol_importados i where i.compra_id = c.id)
        and (select sum(monto) from bol_pagos where compra_id = c.id) = o.total
        and exists (select 1 from bol_pagos p where p.compra_id = c.id and privado.bol_parecido(o.titular, p.pagador)
          and case when l.id is not null then p.pagado between l.pagado - interval '10 minutes' and l.pagado + interval '10 minutes'
                   else p.pagado >= o.creado - interval '10 minutes' end);
    if cardinality(v_ids) is distinct from 1 then continue; end if;
    select * into s from bol_compras where id = v_ids[1] for update;
    update bol_pagos set compra_id = o.id where compra_id = s.id;
    update bol_registro set compra_id = o.id where compra_id = s.id;
    delete from bol_cupos where compra_id = s.id;
    delete from bol_compras where id = s.id;
    update bol_compras set grupo = s.grupo where id = o.id;
    if privado.bol_cerrar_pedido(o.id) then
      n := n + 1;
      insert into bol_registro (evento_id, quien, tipo, texto, compra_id)
        values (p_evento, 'Sistema', 'venta', format('Pedido %s de %s confirmado solo: su pago de $%s ya estaba en el archivo a nombre de %s', o.ref, o.titular,
          translate(to_char(o.total, 'FM999,999,999'), ',', '.'), s.titular), o.id);
    end if;
  end loop;
  return n;
end $$;

create or replace function public.bol_cargar(p_evento text, p_pagos jsonb, p_asistentes jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  perform privado.bol_exige(p_evento);
  v := privado.bol_meter(p_evento, p_pagos, p_asistentes, 'archivo');
  return v || jsonb_build_object('recuperados', privado.bol_unir_pendientes(p_evento));
end $$;

create or replace function public.bol_avisos(p_evento text, p_pagos jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  v := privado.bol_meter(p_evento, p_pagos, '[]'::jsonb, 'aviso');
  return v || jsonb_build_object('recuperados', privado.bol_unir_pendientes(p_evento));
end $$;

create or replace function public.bol_hoja_leida(p_evento text, p_pagos jsonb, p_asistentes jsonb, p_error text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb; v_faltan text; v_dist text;
begin
  if jsonb_array_length(p_pagos) = 0 then update bol_eventos set hoja_error = coalesce(p_error, 'El archivo llegó vacío.') where id = p_evento; return '{"error":true}'; end if;
  v := privado.bol_meter(p_evento, p_pagos, p_asistentes, 'archivo');
  v := v || jsonb_build_object('recuperados', privado.bol_unir_pendientes(p_evento));
  select string_agg(pagador, ', ') into v_faltan from (select pagador from bol_pagos where evento_id = p_evento and fuente = 'archivo'
    and id not in (select x->>'id' from jsonb_array_elements(p_pagos) x where x->>'id' is not null) order by pagado limit 10) t;
  select string_agg(x, ', ') into v_dist from jsonb_array_elements_text(v->'distintos') x;
  update bol_eventos set hoja_en = now(), hoja_error = nullif(concat_ws(' ', p_error, 'Ya no están en el archivo: ' || v_faltan || '.', 'Cambió el valor de: ' || v_dist || '.',
    case when (v->>'excede')::int > 0 then 'Hay ' || (v->>'excede') || ' cupos de más sobre el total del evento.' end), '') where id = p_evento;
  return v;
end $$;

revoke all on function privado.bol_parecido(text, text) from public, anon, authenticated;
revoke all on function privado.bol_unir_pendientes(text) from public, anon, authenticated;
revoke execute on function public.bol_cargar(text, jsonb, jsonb) from public, anon;
revoke all on function public.bol_avisos(text, jsonb) from public, anon, authenticated;
revoke all on function public.bol_hoja_leida(text, jsonb, jsonb, text) from public, anon, authenticated;
