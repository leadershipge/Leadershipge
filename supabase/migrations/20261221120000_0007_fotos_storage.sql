-- Leadership Las Américas · 0007: mover las fotos a Storage.
-- Hoy las fotos (orador, capitán, lugar, recibo) van incrustadas en base64 dentro de public.docs.data.
-- Esto crea dos buckets con las mismas reglas que ya rigen docs:
--   * oradores: público, porque la foto del orador aparece en flyers y en la página pública del evento.
--     Solo quien tenga el permiso "oradores_crear" / "oradores_editar" / "oradores_borrar" (de ajustes.permisos) puede subir, cambiar o borrar.
--   * mesa: privado. Convención de nombres: <sub>/<mesa_id>/<id>.<ext>  (sub = personas | lugares | recibos).
--     Lee y escribe quien pertenece a esa mesa, ROYAL o admin.
-- No se cambia nada del portal: mientras tanto sigue guardando base64 en docs.
-- Siguiente paso (fuera de esta migración): adaptador del portal que suba a Storage y guarde solo la ruta.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('oradores', 'oradores', true,  5 * 1024 * 1024, array['image/jpeg','image/png','image/webp']),
  ('mesa',     'mesa',     false, 5 * 1024 * 1024, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ---------- oradores (público, permisos del banco nacional) ----------
drop policy if exists la_oradores_leer   on storage.objects;
drop policy if exists la_oradores_crear  on storage.objects;
drop policy if exists la_oradores_editar on storage.objects;
drop policy if exists la_oradores_borrar on storage.objects;

create policy la_oradores_leer on storage.objects for select to anon, authenticated
  using (bucket_id = 'oradores');

create policy la_oradores_crear on storage.objects for insert to authenticated
  with check (bucket_id = 'oradores' and privado.puede('oradores_crear'));

create policy la_oradores_editar on storage.objects for update to authenticated
  using      (bucket_id = 'oradores' and privado.puede('oradores_editar'))
  with check (bucket_id = 'oradores' and privado.puede('oradores_editar'));

create policy la_oradores_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'oradores' and privado.puede('oradores_borrar'));

-- ---------- mesa (privado, seguridad por mesa igual que en public.docs) ----------
drop policy if exists la_mesa_leer   on storage.objects;
drop policy if exists la_mesa_crear  on storage.objects;
drop policy if exists la_mesa_editar on storage.objects;
drop policy if exists la_mesa_borrar on storage.objects;

create policy la_mesa_leer on storage.objects for select to authenticated
  using (bucket_id = 'mesa'
    and (privado.es_royal() or privado.en_mesa(split_part(name, '/', 2))));

create policy la_mesa_crear on storage.objects for insert to authenticated
  with check (bucket_id = 'mesa'
    and (privado.es_royal() or privado.en_mesa(split_part(name, '/', 2))));

create policy la_mesa_editar on storage.objects for update to authenticated
  using      (bucket_id = 'mesa' and (privado.es_royal() or privado.en_mesa(split_part(name, '/', 2))))
  with check (bucket_id = 'mesa' and (privado.es_royal() or privado.en_mesa(split_part(name, '/', 2))));

create policy la_mesa_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'mesa' and (privado.es_royal() or privado.en_mesa(split_part(name, '/', 2))));
