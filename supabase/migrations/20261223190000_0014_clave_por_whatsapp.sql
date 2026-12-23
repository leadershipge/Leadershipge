-- Leadership Las Américas · 0014: «Olvidé mi contraseña» por WhatsApp.
-- La persona le escribe al asistente desde su WhatsApp («Olvidé mi contraseña»). Como el mensaje sale de su número,
-- eso prueba que el número es suyo. wa-webhook busca la cuenta con esta función y responde con un link de
-- recuperación de un solo uso (auth.admin.generateLink). Solo la llave de servicio puede llamarla: nunca el navegador.
-- Coincide por los últimos 10 dígitos contra: el teléfono de la cuenta, user_metadata.telefono, o el teléfono de la
-- persona del portal enlazada en mesas_miembros. Devuelve hasta 2 filas: si hay más de una cuenta, el bot no elige.
create or replace function public.usuario_por_telefono(tel text)
returns table(email text, nombre text)
language sql
stable
security definer
set search_path = public, auth
as $$
  with t as (select right(regexp_replace(coalesce(tel, ''), '\D', '', 'g'), 10) as k)
  select u.email::text, coalesce(u.raw_user_meta_data->>'nombre', '')::text
  from auth.users u, t
  where length(t.k) = 10
    and u.email is not null
    and (u.banned_until is null or u.banned_until < now())
    and (
      right(regexp_replace(coalesce(u.phone, ''), '\D', '', 'g'), 10) = t.k
      or right(regexp_replace(coalesce(u.raw_user_meta_data->>'telefono', ''), '\D', '', 'g'), 10) = t.k
      or exists (
        select 1 from public.mesas_miembros m
        join public.docs d on d.col = 'personas' and d.id = m.persona_id
        where m.user_id = u.id
          and right(regexp_replace(coalesce(d.data->>'telefono', ''), '\D', '', 'g'), 10) = t.k
      )
    )
  limit 2;
$$;

revoke all on function public.usuario_por_telefono(text) from public, anon, authenticated;
grant execute on function public.usuario_por_telefono(text) to service_role;
