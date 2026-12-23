// Edge Function boletas-clave: envía el enlace para crear una contraseña nueva a quien lo acaba de pedir en la página.
// La llama la página después de bol_olvide, que ya limita los intentos. Sin secretos no envía: el caso queda en el portal administrativo.
// Correo: GMAIL_CLAVE_APP (contraseña de aplicación de info@leadershipgeamericas.com en Google Workspace) envía por
// smtp.gmail.com:465. Si no está, usa RESEND_API_KEY. Opcionales: GMAIL_USUARIO, BOLETAS_CORREO_DE, LA_APP_URL.
// Desplegar: supabase functions deploy boletas-clave --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2.99.3';
import nodemailer from 'npm:nodemailer@6.9.16';
import { enviar } from './logica.ts';

const env = (k: string) => Deno.env.get(k) || '';
const GMAIL = env('GMAIL_USUARIO') || 'info@leadershipgeamericas.com';
const DE = env('BOLETAS_CORREO_DE') || (env('GMAIL_CLAVE_APP') ? `Leadership Las Américas <${GMAIL}>` : '');
const smtp = env('GMAIL_CLAVE_APP') ? (() => {
  const t = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: GMAIL, pass: env('GMAIL_CLAVE_APP') } });
  return async (m: { para: string; asunto: string; html: string; texto: string }) => { await t.sendMail({ from: DE, to: m.para, subject: m.asunto, html: m.html, text: m.texto }); };
})() : undefined;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, apikey', 'Content-Type': 'application/json' };
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return new Response('{}', { status: 405, headers: CORS });
  try {
    const { correo } = await req.json();
    const sb = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });
    await enviar(String(correo || '').trim().toLowerCase().slice(0, 200), {
      enlace: async c => { const r = await sb.rpc('bol_clave_enlace', { p_correo: c }); if (r.error) throw r.error; return r.data; },
      clave: env('RESEND_API_KEY'), de: DE, smtp, app: (env('LA_APP_URL') || 'https://app.leadershipamericas.com/').replace(/\/?$/, '/'), fetch,
    });
  } catch (e) { console.error('boletas-clave', (e as Error)?.message || e); }
  return new Response('{"ok":true}', { headers: CORS });   // siempre igual: no revela quién tiene cuenta
});
