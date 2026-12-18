-- Leadership Las Américas · 0005: permisos de tabla para la llave de servicio (service_role).
-- Los proyectos nuevos de Supabase no los dan por defecto (igual que pasó con authenticated en 0003).
-- Los usa la función admin-usuarios (admins, mesas_miembros) y supabase/crear-admin.mjs. Nunca el navegador.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.admins, public.mesas_miembros, public.ajustes, public.publicos, public.docs to service_role;
