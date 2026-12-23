// Edge Function boletas-envios: entrega a cada persona su entrada con QR, por correo (Resend). WhatsApp no sale solo: lo comparte el líder si quiere.
// La llama pg_cron cada minuto (supabase/boletas-cron.sql) con x-cron-secreto = WA_CRON_SECRETO.
// Secretos: WA_CRON_SECRETO; correo: RESEND_API_KEY, BOLETAS_CORREO_DE («Leadership Americas <boletas@…>»), opcional BOLETAS_CORREO_RESPONDER;
// Opcional: LA_APP_URL. Sin secretos no sale nada.
// Desplegar: supabase functions deploy boletas-envios --no-verify-jwt   (la protege el secreto del encabezado)
import { createClient } from 'npm:@supabase/supabase-js@2.99.3';
import QRCode from 'npm:qrcode@1.5.4';
import { repartir } from './logica.ts';

const env = (k: string) => Deno.env.get(k) || '';
Deno.serve(async req => {
  const sec = env('WA_CRON_SECRETO');
  if (req.method !== 'POST' || !sec || req.headers.get('x-cron-secreto') !== sec) return new Response('No autorizado', { status: 401 });
  const sb = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });
  const ok = (r: any) => { if (r.error) throw r.error; return r.data; };
  try {
    const r = await repartir({
      tomar: async max => ok(await sb.rpc('bol_envios_tomar', { p_max: max })),
      listo: async (id, x) => { ok(await sb.rpc('bol_envios_listo', { p_id: id, p_ref: x.ref ?? null, p_error: x.error ?? null, p_despues: !!x.despues })); },
      png: async qr => new Uint8Array(await QRCode.toBuffer(qr, { width: 720, margin: 3, errorCorrectionLevel: 'M' })),
      correo: { clave: env('RESEND_API_KEY'), de: env('BOLETAS_CORREO_DE'), responder: env('BOLETAS_CORREO_RESPONDER') || undefined },
      fetch, app: (env('LA_APP_URL') || 'https://leadershipge.vercel.app/').replace(/\/?$/, '/'), pausa: ms => new Promise(f => setTimeout(f, ms)),
    });
    return new Response(JSON.stringify(r), { headers: { 'Content-Type': 'application/json' } });
  } catch (e) {
    console.error('boletas-envios', e);
    return new Response(JSON.stringify({ error: String((e as Error)?.message || e) }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
});
