-- 0028 · Los capitanes también son oradores posibles: se les pide foto para flyers y edificación (como a los Royal).
--  * perfil_faltan: Royal, capitanes de zona, de apoyo, de mesa y de comité (y oradores). Los delegados no.
--  * perfiles_lista: banco de oradores para la administración (foto, edificación y cargos de cada persona).

create or replace function privado.perfil_faltan(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  with pide as (select exists (select 1 from mesas_miembros where user_id = p_user
                                and rol in ('royal','capitan_zona','capitan_apoyo','capitan_mesa','capitan_comite','orador')) si),
       pf as (select foto, edificacion from perfiles where user_id = p_user)
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select 'foto' x from pide where si and coalesce((select foto from pf), '') = ''
    union all
    select 'edificacion' from pide where si and coalesce((select edificacion from pf), '') = '') t;
$$;

create or replace function public.perfiles_lista() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not privado.es_admin() then raise exception 'Solo la administración ve el banco de oradores'; end if;
  return coalesce((
    select jsonb_agg(x order by x->>'orden', x->>'nombre') from (
      select jsonb_build_object(
        'nombre', coalesce((select r.nombre from registros r where r.user_id = u.user_id order by r.creado limit 1), us.raw_user_meta_data->>'nombre', split_part(us.email, '@', 1)),
        'foto', pf.foto, 'edificacion', pf.edificacion,
        'confirmado', exists (select 1 from registros r where r.user_id = u.user_id and r.confirmado is not null),
        'cargos', (select coalesce(jsonb_agg(distinct privado.reg_nombre_rol(mm.rol)
                          || coalesce(' · ' || mm.comite, '') || coalesce(' · ' || (privado.reg_mesa(mm.mesa_id)->>'nombre'), '')), '[]'::jsonb)
                     from mesas_miembros mm where mm.user_id = u.user_id and mm.rol <> 'delegado'),
        'orden', case when exists (select 1 from mesas_miembros where user_id = u.user_id and rol = 'royal') then '1' else '2' end) x
      from (select distinct user_id from mesas_miembros
             where rol in ('royal','capitan_zona','capitan_apoyo','capitan_mesa','capitan_comite','orador')
            union select user_id from perfiles) u
      join auth.users us on us.id = u.user_id
      left join perfiles pf on pf.user_id = u.user_id) t), '[]'::jsonb);
end $$;
revoke all on function public.perfiles_lista() from public, anon;
grant execute on function public.perfiles_lista() to authenticated;
