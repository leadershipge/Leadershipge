-- 0038 · El bot lee comprobantes por WhatsApp: necesita saber el id del evento con asignación abierta.
-- Igual a la de 0023, con el id del evento. Solo la llama el servidor.
create or replace function public.asistente_boletas() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', e.id,
    'nombre', e.nombre, 'lugar', e.lugar, 'dias', e.dias,
    'inicio', to_char(e.inicio at time zone 'America/Bogota', 'YYYY-MM-DD'),
    'precio_hoy', privado.bol_precio(e.id, now()), 'precio', e.precio,
    'precio2', e.precio2, 'precio2_desde', to_char(e.precio2_desde at time zone 'America/Bogota', 'YYYY-MM-DD'),
    'venta_hasta', to_char(e.venta_hasta at time zone 'America/Bogota', 'YYYY-MM-DD HH24:MI'),
    'asignar_hasta', to_char(e.asignar_hasta at time zone 'America/Bogota', 'YYYY-MM-DD HH24:MI'),
    'llave_breb', e.llave_breb, 'venta_abierta', e.venta, 'asignacion_abierta', e.abierto,
    'agotado', privado.bol_ocupados(e.id) >= e.cupos) order by e.inicio), '[]')
  from bol_eventos e where e.venta or e.abierto;
$$;

revoke all on function public.asistente_boletas() from public, anon, authenticated;
grant execute on function public.asistente_boletas() to service_role;
