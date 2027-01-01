-- 0032 · Boletería: unir solos más pagos (casos reales del 28-dic que hubo que unir a mano)
-- 1. Subir el comprobante a un pedido ya hecho ahora pasa por la IA (como «Ya pagué»): la lectura queda en el pedido, se
--    rechaza un comprobante que ya se usó y se intenta unir el pago en ese mismo momento.
-- 2. La unión automática:
--    · acepta la compra que creó el archivo aunque ya traiga nombres, si esos nombres son del mismo pedido (el archivo
--      trajo el nombre de quien pagó y el pedido ya lo tenía); esos nombres quedan como importados del pedido;
--    · con el nombre completo igual (3 palabras o más) no exige que el pago sea posterior al pedido (aunque haya pagado días antes de hacer el pedido);
--    · reconoce la ñ que corta el banco: «MUÑOZ» llega como «MUO» y «IBAÑEZ» como «IBAE»;
--    · segunda compra de la misma persona: si su pago quedó sumado a su compra anterior (que ya estaba pagada sin él),
--      el pago pasa al pedido nuevo.
--    Pagos desde la cuenta de otra persona siguen para revisión: el nombre no dice nada y adivinar sería peligroso.

-- Dos palabras son la misma: iguales, o la del banco perdió la ñ (y la letra final) de la otra
create function privado.bol_palabra(a text, b text) returns boolean language sql immutable set search_path = '' as $$
  select a = b
      or (length(a) >= 3 and length(b) >= 4 and position('N' in b) > 0 and a = left(regexp_replace(b, 'N', ''), -1))
      or (length(b) >= 3 and length(a) >= 4 and position('N' in a) > 0 and b = left(regexp_replace(a, 'N', ''), -1));
$$;

-- Al menos 2 palabras en común (ahora con la regla de la ñ)
create or replace function privado.bol_parecido(a text, b text) returns boolean language sql immutable set search_path = '' as $$
  select (select count(distinct x) from unnest(string_to_array(privado.bol_norm(a), ' ')) x
           where length(x) > 1 and exists (select 1 from unnest(string_to_array(privado.bol_norm(b), ' ')) y where privado.bol_palabra(x, y))) >= 2;
$$;

-- El nombre completo: todas las palabras del nombre más corto están en el otro, y son 3 o más
create function privado.bol_mismo_titular(a text, b text) returns boolean language sql immutable set search_path = '' as $$
  with w as (select array(select x from unnest(string_to_array(privado.bol_norm(a), ' ')) x where length(x) > 1) a,
                    array(select x from unnest(string_to_array(privado.bol_norm(b), ' ')) x where length(x) > 1) b),
       c as (select case when cardinality(a) <= cardinality(b) then a else b end s, case when cardinality(a) <= cardinality(b) then b else a end l from w)
  select cardinality(s) >= 3 and not exists (select 1 from unnest(s) x where not exists (select 1 from unnest(l) y where privado.bol_palabra(x, y))) from c;
$$;

create or replace function privado.bol_unir_pendientes(p_evento text) returns int
language plpgsql security definer set search_path = public as $$
declare o bol_compras; l bol_lecturas; v_ids uuid[]; v_pagos text[]; s bol_compras; d bol_compras; n int := 0;
begin
  for o in select * from bol_compras where evento_id = p_evento and estado = 'pendiente' and coalesce(comprobante, '') <> '' and rechazo is null order by comprobante_en loop
    select * into l from bol_lecturas where compra_id = o.id and legible and exitosa and valor = o.total order by creado desc limit 1;
    -- A) La compra que creó el archivo con su pago
    select array_agg(c.id) into v_ids from bol_compras c
      where c.evento_id = p_evento and c.id <> o.id and c.ref is null and c.estado = 'pagada' and c.reclamada is null and c.correo is null
        and not exists (select 1 from bol_cupos k where k.compra_id = c.id and (k.enlace is not null or k.ingreso is not null
              or (k.nombre is not null and not privado.bol_parecido(k.nombre, o.titular)
                  and not exists (select 1 from bol_cupos x where x.compra_id = o.id and privado.bol_parecido(x.nombre, k.nombre)))))
        and (select sum(monto) from bol_pagos where compra_id = c.id) = o.total
        and exists (select 1 from bol_pagos p where p.compra_id = c.id and privado.bol_parecido(o.titular, p.pagador)
          and case when l.id is not null then p.pagado between l.pagado - interval '10 minutes' and l.pagado + interval '10 minutes'
                   else p.pagado >= o.creado - interval '10 minutes' or privado.bol_mismo_titular(o.titular, p.pagador) end);
    if cardinality(v_ids) = 1 then
      select * into s from bol_compras where id = v_ids[1] for update;
      update bol_pagos set compra_id = o.id where compra_id = s.id;
      update bol_registro set compra_id = o.id where compra_id = s.id;
      update bol_importados set compra_id = o.id where compra_id = s.id;
      delete from bol_cupos where compra_id = s.id;
      delete from bol_compras where id = s.id;
      update bol_compras set grupo = s.grupo where id = o.id;
      if privado.bol_cerrar_pedido(o.id) then
        n := n + 1;
        insert into bol_registro (evento_id, quien, tipo, texto, compra_id)
          values (p_evento, 'Sistema', 'venta', format('Pedido %s de %s confirmado solo: su pago de $%s ya estaba en el archivo a nombre de %s', o.ref, o.titular,
            translate(to_char(o.total, 'FM999,999,999'), ',', '.'), s.titular), o.id);
      end if;
      continue;
    end if;
    if cardinality(v_ids) > 1 then continue; end if;
    -- B) Segunda compra de la misma persona: el pago quedó sumado a su pedido anterior, que ya estaba pagado sin él
    select array_agg(p.id) into v_pagos from bol_pagos p join bol_compras c on c.id = p.compra_id
      where p.evento_id = p_evento and c.id <> o.id and c.ref is not null and c.estado = 'pagada' and p.monto = o.total
        and (lower(c.correo) = lower(o.correo) or privado.bol_parecido(c.titular, o.titular))
        and privado.bol_parecido(o.titular, p.pagador)
        and (select sum(monto) from bol_pagos x where x.compra_id = c.id) - p.monto >= c.total
        and case when l.id is not null then p.pagado between l.pagado - interval '10 minutes' and l.pagado + interval '10 minutes'
                 else p.pagado >= o.creado - interval '10 minutes' end;
    if cardinality(v_pagos) is distinct from 1 then continue; end if;
    select c.* into d from bol_compras c join bol_pagos p on p.compra_id = c.id where p.id = v_pagos[1] for update of c;
    update bol_pagos set compra_id = o.id where id = v_pagos[1];
    if privado.bol_cerrar_pedido(o.id) then
      n := n + 1;
      insert into bol_registro (evento_id, quien, tipo, texto, compra_id)
        values (p_evento, 'Sistema', 'venta', format('Pedido %s de %s confirmado solo: su pago de $%s había quedado sumado a su compra anterior %s', o.ref, o.titular,
          translate(to_char(o.total, 'FM999,999,999'), ',', '.'), d.ref), o.id);
    end if;
  end loop;
  return n;
end $$;

-- Subir el comprobante a un pedido: con la lectura de la IA (si la hay) y uniendo el pago de una vez
drop function public.bol_subir_comprobante(text, text);
create function public.bol_subir_comprobante(p_token text, p_foto text, p_lectura uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c bol_compras; v_cupos int; L bol_lecturas;
begin
  if not privado.bol_foto_ok(p_foto) then return '{"error":"No pudimos leer la foto del comprobante. Prueba con otra."}'; end if;
  select * into c from bol_compras where id = privado.bol_abre(p_token) and estado = 'pendiente';
  if not found then return '{"error":"Este pedido ya está pagado o no existe."}'; end if;
  select cupos into v_cupos from bol_eventos where id = c.evento_id for update;
  if privado.bol_ocupados(c.evento_id, c.id) + c.cantidad > v_cupos then return '{"error":"Tu pedido venció y ya no quedan cupos. Habla con el equipo del evento antes de pagar."}'; end if;
  -- El mismo comprobante (la misma foto o la misma operación) no sirve para dos compras
  if exists (select 1 from bol_lecturas x where x.usada is not null and x.compra_id is distinct from c.id and x.huella = privado.bol_huella(p_foto)) then
    return '{"error":"Este comprobante ya se usó para otra compra. Si es tuyo, escríbele al equipo del evento."}'; end if;
  if p_lectura is not null then
    select * into L from bol_lecturas where id = p_lectura and evento_id = c.evento_id and creado > now() - interval '1 day' and huella = privado.bol_huella(p_foto)
      and (usada is null or compra_id = c.id);
    if L.id is not null and L.operacion is not null and exists (select 1 from bol_lecturas x where x.usada is not null and x.id <> L.id
         and x.evento_id = L.evento_id and x.operacion = L.operacion and x.compra_id is distinct from c.id) then
      return '{"error":"Este comprobante ya se usó para otra compra. Si es tuyo, escríbele al equipo del evento."}'; end if;
    if L.id is not null then update bol_lecturas set usada = now(), compra_id = c.id, correo = c.correo where id = L.id; end if;
  end if;
  update bol_compras set comprobante = p_foto, comprobante_en = now(), rechazo = null where id = c.id and estado = 'pendiente';
  if found then insert into bol_cupos (evento_id, compra_id, n) select c.evento_id, c.id, g from generate_series(1, c.cantidad) g on conflict (compra_id, n) do nothing; end if;
  perform privado.bol_unir_pendientes(c.evento_id);
  return jsonb_build_object('ok', true, 'pagada', (select estado = 'pagada' from bol_compras where id = c.id));
end $$;

-- La compra trae el id del evento (la página lo necesita para leer el comprobante con la IA)
CREATE OR REPLACE FUNCTION public.bol_compra(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    'abierto', privado.bol_abierto(c.evento_id), 'evento', jsonb_build_object('id', ev.id, 'nombre', ev.nombre, 'hasta', ev.asignar_hasta, 'lugar', ev.lugar, 'inicio', ev.inicio, 'dias', ev.dias, 'ayuda', ev.ayuda, 'lineas', ev.lineas),
    'cupos', (select coalesce(jsonb_agg(jsonb_build_object('n', n, 'nombre', nombre, 'ciudad', ciudad, 'cargo', cargo, 'mesa', mesa, 'rango', rango, 'linea', linea, 'qr', qr, 'cor', privado.bol_tapa(correo),
        'enlace', enlace, 'listo', autoriza is not null, 'ingreso', ingreso is not null) order by n), '[]') from bol_cupos where compra_id = c.id))
    || case when c.estado = 'pendiente' then jsonb_build_object('ref', c.ref, 'cantidad', c.cantidad, 'total', c.total, 'vence', c.creado + interval '48 hours', 'llave', ev.llave_breb, 'qr_pago', ev.qr_pago, 'rechazo', c.rechazo) else '{}' end;
end $function$;

revoke all on function privado.bol_palabra(text, text), privado.bol_parecido(text, text), privado.bol_mismo_titular(text, text), privado.bol_unir_pendientes(text) from public, anon, authenticated;
revoke all on function public.bol_subir_comprobante(text, text, uuid) from public;
grant execute on function public.bol_subir_comprobante(text, text, uuid) to anon, authenticated;
