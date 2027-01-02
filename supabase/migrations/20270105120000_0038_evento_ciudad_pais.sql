-- 0038 · La ciudad y el país del evento salen en la copia pública.
-- Un evento se puede hacer fuera de la ciudad de su mesa; sin esto la Cartelera y la página pública mostrarían la ciudad de la mesa.
-- Es la misma función de la 0004 con dos campos más en la lista ('ciudad' y 'pais').
create or replace function privado.publicos_limpiar() returns trigger
language plpgsql set search_path = public as $$
declare permitidos text[];
begin
  if new.col = 'eventos' then
    permitidos := array['id','mesaId','nombre','tipo','fecha','hora','horaInicio','horaApertura','lugar','direccion','piso',
      'lugarCiudad','ciudad','pais','formato','orador','oradorConfirmado','entradas','moneda','precio','modo','cupo','cupos','capacidad',
      'estado','flyerPub','_publico','_venta'];
  else
    permitidos := array['id','nombre','ciudad','pais','moneda','intransferible','segmento','tipo','_publico'];
  end if;
  new.data := coalesce((select jsonb_object_agg(k, v) from jsonb_each(new.data) e(k, v) where k = any(permitidos)), '{}'::jsonb);
  new.actualizado := now();
  return new;
end $$;
