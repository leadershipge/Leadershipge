-- Programa el envío de entradas (boletas-envios) y la lectura de pagos (boletas-pagos). Se corre UNA vez en el SQL Editor de Supabase,
-- después de supabase/wa-cron.sql (usa el mismo secreto de Vault) y de desplegar las dos funciones.
-- No es una migración: usa pg_cron, pg_net y Vault, que solo existen en el proyecto real (no en las pruebas).
-- Solo salen mensajes de los eventos con «Enviar las entradas solas» encendido y de los canales con secretos.

create extension if not exists pg_cron;
create extension if not exists pg_net;


-- La tarea (si ya existe, la reemplaza):
select cron.unschedule('boletas-envios') where exists (select 1 from cron.job where jobname = 'boletas-envios');
select cron.schedule('boletas-envios', '* * * * *', $$
  select net.http_post(
    url := 'https://rgcuaaxsmdiuuwjcfwjo.supabase.co/functions/v1/boletas-envios',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secreto', (select decrypted_secret from vault.decrypted_secrets where name = 'wa_cron_secreto')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000);
$$);

-- Los pagos: lee el archivo de control cada 10 minutos (el archivo se actualiza cada 30)
select cron.unschedule('boletas-pagos') where exists (select 1 from cron.job where jobname = 'boletas-pagos');
select cron.schedule('boletas-pagos', '*/10 * * * *', $$
  select net.http_post(
    url := 'https://rgcuaaxsmdiuuwjcfwjo.supabase.co/functions/v1/boletas-pagos',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secreto', (select decrypted_secret from vault.decrypted_secrets where name = 'wa_cron_secreto')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000);
$$);

-- Para pausarlo: select cron.unschedule('boletas-envios');
-- Para ver las últimas corridas: select * from cron.job_run_details order by start_time desc limit 20;
