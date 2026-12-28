-- 0033 · El cargo «capitan_mesa» se llama «Capitán de mesa» (sirve para la mesa local de una ciudad y para la mesa digital;
-- el nombre de la mesa ya dice cuál es). Antes decía «Capitán de mesa local» y confundía en los links de la mesa digital.
create or replace function privado.reg_nombre_rol(r text) returns text language sql immutable set search_path = '' as $$
  select case r when 'royal' then 'Diamante Royal' when 'capitan_zona' then 'Capitán de zona'
                when 'capitan_apoyo' then 'Capitán de apoyo' when 'capitan_mesa' then 'Capitán de mesa'
                when 'capitan_comite' then 'Capitán de comité' when 'delegado' then 'Delegado' else r end;
$$;
