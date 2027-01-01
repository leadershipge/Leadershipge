-- 0030 · Flyers automáticos: carpeta pública «flyers» en Storage.
-- La escribe solo el servidor (wa-cron / wa-webhook con la llave de servicio): flyers armados, diseños de fondo que manda
-- Creativos, flyers propios y fotos de oradores que llegan por WhatsApp. Es pública para mandar el link por WhatsApp.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('flyers', 'flyers', true, 8 * 1024 * 1024, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
