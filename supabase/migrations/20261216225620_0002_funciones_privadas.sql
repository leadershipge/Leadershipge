-- Saca las funciones de apoyo del esquema público (no quedan expuestas por la API)
create schema if not exists privado;
grant usage on schema privado to authenticated;
alter function public.es_royal() set schema privado;
alter function public.en_mesa(text) set schema privado;
alter function privado.es_royal() set search_path = public;
alter function privado.en_mesa(text) set search_path = public;
