// Edge Function boletas-clave: envía el enlace para crear una contraseña nueva a quien lo acaba de pedir en la página.
// La llama la página después de bol_olvide, que ya limita los intentos. Sin secretos no envía: el caso queda en el portal administrativo.
// Secretos: RESEND_API_KEY y BOLETAS_CORREO_DE («Leadership Americas <boletas@…>»). Opcional: LA_APP_URL.
// Desplegar: supabase functions deploy boletas-clave --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2.99.3';
import { enviar } from './logica.ts';

const env = (k: string) => Deno.env.get(k) || '';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, apikey', 'Content-Type': 'application/json' };
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return new Response('{}', { status: 405, headers: CORS });
  try {
    const { correo } = await req.json();
    const sb = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });
    await enviar(String(correo || '').trim().toLowerCase().slice(0, 200), {
      enlace: async c => { const r = await sb.rpc('bol_clave_enlace', { p_correo: c }); if (r.error) throw r.error; return r.data; },
      clave: env('RESEND_API_KEY'), de: env('BOLETAS_CORREO_DE'), app: (env('LA_APP_URL') || 'https://app.leadershipamericas.com/').replace(/\/?$/, '/'), fetch,
    });
  } catch (e) { console.error('boletas-clave', (e as Error)?.message || e); }
  return new Response('{"ok":true}', { headers: CORS });   // siempre igual: no revela quién tiene cuenta
});
