-- Permisos de tabla para usuarios con sesión (RLS decide qué filas ve cada uno). Anónimos: sin acceso.
grant select, insert, update, delete on public.docs to authenticated;
grant select, insert, update, delete on public.mesas_miembros to authenticated;
