-- 0035 · Boletería: dos personas con los mismos nombres y apellidos distintos no son la misma
-- La unión automática pedía solo dos palabras en común: «Sandra Milena A B» se quedaba con el pago de «Sandra Milena C D».
-- Ahora, si a cada nombre le queda una palabra que no se parece a ninguna del otro, el pago sigue para revisión del equipo.
-- Un error de escritura (Flórez y Flores, Galvis y Galviz) o un nombre de menos en el banco se siguen uniendo solos.
-- No cambia nada de lo ya unido.

-- Parecidas: la misma palabra (con la regla de la ñ), o empiezan igual y su largo difiere en una letra como máximo
create function privado.bol_palabra_parecida(a text, b text) returns boolean language sql immutable set search_path = '' as $$
  select privado.bol_palabra(a, b) or (left(a, 2) = left(b, 2) and abs(length(a) - length(b)) <= 1);
$$;

create function privado.bol_otra_persona(a text, b text) returns boolean language sql immutable set search_path = '' as $$
  with w as (select string_to_array(privado.bol_norm(a), ' ') a, string_to_array(privado.bol_norm(b), ' ') b)
  select exists (select 1 from unnest(w.a) x where length(x) > 2 and not exists (select 1 from unnest(w.b) y where privado.bol_palabra_parecida(x, y)))
     and exists (select 1 from unnest(w.b) y where length(y) > 2 and not exists (select 1 from unnest(w.a) x where privado.bol_palabra_parecida(x, y)))
    from w;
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
        and exists (select 1 from bol_pagos p where p.compra_id = c.id and privado.bol_parecido(o.titular, p.pagador) and not privado.bol_otra_persona(o.titular, p.pagador)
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
        and privado.bol_parecido(o.titular, p.pagador) and not privado.bol_otra_persona(o.titular, p.pagador)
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

revoke all on function privado.bol_palabra_parecida(text, text), privado.bol_otra_persona(text, text) from public, anon, authenticated;
