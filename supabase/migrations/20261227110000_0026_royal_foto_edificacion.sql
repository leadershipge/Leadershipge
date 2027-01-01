-- Diamantes Royal: al registrarse suben su foto para los flyers y su edificación (cómo se les presenta en los eventos).
-- La foto queda en el bucket público «oradores» (carpeta royales/); aquí se guarda su link.
alter table public.registros add column if not exists foto text;
alter table public.registros add column if not exists edificacion text;

-- Lista de Diamantes Royal registrados con su foto y su edificación (solo la administración)
create or replace function public.royales_lista() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not privado.es_admin() then raise exception 'Solo la administración ve esta lista'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('nombre', r.nombre, 'foto', r.foto, 'edificacion', r.edificacion,
                                                      'confirmado', r.confirmado is not null, 'creado', r.creado) order by r.nombre)
                     from registros r where r.rol = 'royal'), '[]'::jsonb);
end $$;
revoke all on function public.royales_lista() from public, anon;
grant execute on function public.royales_lista() to authenticated;
