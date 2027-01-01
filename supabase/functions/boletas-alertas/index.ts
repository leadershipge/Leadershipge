// Edge Function boletas-alertas: cada 2 minutos manda al equipo un correo por cada caso nuevo de la boletería.
// La llama pg_cron (supabase/boletas-cron.sql) con x-cron-secreto = WA_CRON_SECRETO.
// Secretos: WA_CRON_SECRETO, GMAIL_CLAVE_APP y BOLETAS_ALERTAS_PARA (correos separados por coma). Opcionales: GMAIL_USUARIO, LA_APP_URL.
// Desplegar: supabase functions deploy boletas-alertas --no-verify-jwt   (la protege el secreto del encabezado)
import { createClient } from 'npm:@supabase/supabase-js@2.99.3';
import nodemailer from 'npm:nodemailer@6.9.16';
import { procesar } from './logica.ts';

const env = (k: string) => Deno.env.get(k) || '';
const GMAIL = env('GMAIL_USUARIO') || 'info@leadershipgeamericas.com';
Deno.serve(async req => {
  const sec = env('WA_CRON_SECRETO');
  if (req.method !== 'POST' || !sec || req.headers.get('x-cron-secreto') !== sec) return new Response('No autorizado', { status: 401 });
  const J = (b: any, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });
  if (!env('GMAIL_CLAVE_APP')) return J({ omitido: 'falta GMAIL_CLAVE_APP' });
  const sb = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });
  const rpc = async (f: string, a = {}) => { const r = await sb.rpc(f, a); if (r.error) throw r.error; return r.data; };
  const t = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: GMAIL, pass: env('GMAIL_CLAVE_APP') } });
  try {
    const r = await procesar({
      pendientes: () => rpc('bol_alertas_por_enviar'),
      marcar: async (claves, error) => { await rpc('bol_alertas_enviadas', { p_claves: claves, p_error: error }); },
      enviar: async m => { await t.sendMail({ from: `Alertas Leadership <${GMAIL}>`, to: m.para.join(', '), subject: m.asunto, html: m.html, text: m.texto }); },
      para: env('BOLETAS_ALERTAS_PARA').split(',').map(x => x.trim()).filter(Boolean),
      panel: (env('LA_APP_URL') || 'https://app.leadershipamericas.com/').replace(/\/?$/, '/') + 'boletas#equipo',
    });
    return J(r);
  } catch (e) { console.error('boletas-alertas', (e as Error)?.message || e); return J({ error: true }, 500); }
});
