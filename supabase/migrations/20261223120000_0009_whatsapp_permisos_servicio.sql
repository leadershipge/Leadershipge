-- Leadership Las Américas · 0009: permisos de tabla de la llave de servicio (service_role) para las tablas de WhatsApp real.
-- 0008 creó wa_entrantes, wa_envios y wa_sesiones, pero los proyectos nuevos de Supabase no dan permisos de tabla
-- por defecto (lo mismo que se arregló en 0003 y 0005). Sin esto, wa-webhook y wa-cron fallan con
-- «permission denied» y ningún mensaje entrante queda guardado. El navegador sigue sin poder escribir en ellas.
grant select, insert, update, delete on public.wa_entrantes, public.wa_envios, public.wa_sesiones to service_role;
