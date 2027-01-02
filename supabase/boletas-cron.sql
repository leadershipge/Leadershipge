-- Programa la lectura de pagos (boletas-pagos). Se corre UNA vez en el SQL Editor de Supabase, después de
-- supabase/wa-cron.sql (usa el mismo secreto de Vault) y de desplegar la función.
-- No es una migración: usa pg_cron, pg_net y Vault, que solo existen en el proyecto real (no en las pruebas).

create extension if not exists pg_cron;
create extension if not exists pg_net;


-- Los pagos: lee el archivo de control cada minuto, para confirmar apenas el pago aparece allí (Hernán, 24 dic)
select cron.unschedule('boletas-pagos') where exists (select 1 from cron.job where jobname = 'boletas-pagos');
select cron.schedule('boletas-pagos', '* * * * *', $$
  select net.http_post(
    url := 'https://rgcuaaxsmdiuuwjcfwjo.supabase.co/functions/v1/boletas-pagos',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secreto', (select decrypted_secret from vault.decrypted_secrets where name = 'wa_cron_secreto')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000);
$$);

-- Para pausarlo: select cron.unschedule('boletas-pagos');
-- Para ver las últimas corridas: select * from cron.job_run_details order by start_time desc limit 20;

-- Las alertas: cada 2 minutos manda al equipo un correo por cada caso nuevo (boletas-alertas)
select cron.unschedule('boletas-alertas') where exists (select 1 from cron.job where jobname = 'boletas-alertas');
select cron.schedule('boletas-alertas', '*/2 * * * *', $$
  select net.http_post(
    url := 'https://rgcuaaxsmdiuuwjcfwjo.supabase.co/functions/v1/boletas-alertas',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secreto', (select decrypted_secret from vault.decrypted_secrets where name = 'wa_cron_secreto')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000);
$$);
