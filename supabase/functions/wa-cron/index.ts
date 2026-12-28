// Edge Function wa-cron: motor de fechas del asistente (recordatorios, semáforo de las 7 a. m., ventanilla del orador).
// La llama pg_cron cada minuto (ver supabase/wa-cron.sql) con el encabezado x-cron-secreto = WA_CRON_SECRETO.
// Si ajustes.whatsapp.envio_real está apagado no hace nada.
// Desplegar: supabase functions deploy wa-cron --no-verify-jwt   (la protege el secreto del encabezado)
import { procesarCron } from '../_compartido/servidor.ts';
import { contexto, env, probarFlyer } from '../_compartido/deno.ts';

Deno.serve(async req => {
  const sec = env('WA_CRON_SECRETO');
  if (req.method !== 'POST' || !sec || req.headers.get('x-cron-secreto') !== sec) return new Response('No autorizado', { status: 401 });
  try {
    // {"salud":true}: arranca el motor con los datos reales y cuenta, sin enviar nada (para revisar un despliegue)
    const b = await req.json().catch(() => ({}));
    if (b?.flyerPrueba) return new Response(JSON.stringify({ ok: true, bytes: await probarFlyer() }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (b?.salud) {
      const t0 = Date.now(); const mo = await contexto().motor();
      return new Response(JSON.stringify({ ok: true, ms: Date.now() - t0, mesas: mo.S.mesas.length, personas: mo.S.personas.length, eventos: mo.S.eventos.length, plantillas: mo.M.WA27.CAT27.length, app: mo.M.APP_URL }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    const r = await procesarCron(contexto());
    return new Response(JSON.stringify(r), { status: 200, headers: { 'Content-Type': 'application/json' } });
  } catch (e) {
    console.error('wa-cron', e);
    return new Response(JSON.stringify({ error: String((e as Error)?.message || e) }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
});
