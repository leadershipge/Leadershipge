-- Leadership Las Américas · 0006: los datos globales (mesa_id null, p. ej. el banco nacional de oradores con sus
-- WhatsApp) solo los ve quien tiene al menos una mesa o es ROYAL/admin. Antes bastaba con tener sesión: si alguien
-- lograba crear una cuenta sin pasar por el admin, habría visto el banco. Defensa además de apagar el registro abierto.
create or replace function privado.tiene_mesa() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from mesas_miembros where user_id = auth.uid());
$$;
revoke execute on function privado.tiene_mesa() from public;
grant execute on function privado.tiene_mesa() to authenticated;

drop policy if exists docs_leer on public.docs;
create policy docs_leer on public.docs for select to authenticated
  using ((mesa_id is null and (privado.tiene_mesa() or privado.es_royal())) or privado.es_royal() or privado.en_mesa(mesa_id));
