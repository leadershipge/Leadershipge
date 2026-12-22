// Edge Function wa-webhook: la URL que se registra en Meta (WhatsApp → Configuración → Webhook).
//  · GET: verificación del alta (hub.challenge) con WA_VERIFY_TOKEN.
//  · POST: mensajes y estados de entrega, firmados por Meta con WA_APP_SECRET (X-Hub-Signature-256).
//    Responde 200 de inmediato y procesa en segundo plano: motor del portal → respuesta por WhatsApp Cloud API.
// Desplegar: supabase functions deploy wa-webhook --no-verify-jwt   (la protege la firma de Meta, no un JWT)
import { firmaMeta, verificacion } from '../_compartido/meta.ts';
import { procesarWebhook } from '../_compartido/servidor.ts';
import { contexto, env } from '../_compartido/deno.ts';

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };

Deno.serve(async req => {
  const url = new URL(req.url);
  if (req.method === 'GET') { const v = verificacion(url.searchParams, env('WA_VERIFY_TOKEN')); return new Response(v.body, { status: v.status }); }
  if (req.method !== 'POST') return new Response('Método no permitido', { status: 405 });
  const cuerpo = await req.text();
  if (!(await firmaMeta(env('WA_APP_SECRET'), req.headers.get('x-hub-signature-256'), cuerpo))) return new Response('Firma no válida', { status: 401 });
  let p: unknown; try { p = JSON.parse(cuerpo); } catch { return new Response('JSON no válido', { status: 400 }); }
  const tarea = procesarWebhook(p, contexto()).then(r => console.log('wa-webhook', JSON.stringify(r))).catch(e => console.error('wa-webhook', e));
  EdgeRuntime.waitUntil(tarea);
  return new Response('ok', { status: 200 });
});
