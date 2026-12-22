-- Programa el motor de fechas del asistente (wa-cron) cada minuto. Se corre UNA vez en el SQL Editor de Supabase,
-- después de desplegar wa-cron y de guardar el secreto WA_CRON_SECRETO en las funciones.
-- No es una migración: usa pg_cron, pg_net y Vault, que solo existen en el proyecto real (no en las pruebas).
-- Si ajustes.whatsapp.envio_real está apagado, wa-cron responde sin hacer nada.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 1) El mismo valor de WA_CRON_SECRETO, guardado en Vault (cámbialo por el real):
-- select vault.create_secret('PEGA_AQUI_EL_SECRETO', 'wa_cron_secreto');

-- 2) La tarea (si ya existe, la reemplaza):
select cron.unschedule('wa-cron') where exists (select 1 from cron.job where jobname = 'wa-cron');
select cron.schedule('wa-cron', '* * * * *', $$
  select net.http_post(
    url := 'https://rgcuaaxsmdiuuwjcfwjo.supabase.co/functions/v1/wa-cron',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secreto', (select decrypted_secret from vault.decrypted_secrets where name = 'wa_cron_secreto')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000);
$$);

-- Para pausarlo: select cron.unschedule('wa-cron');
-- Para ver las últimas corridas: select * from cron.job_run_details order by start_time desc limit 20;
