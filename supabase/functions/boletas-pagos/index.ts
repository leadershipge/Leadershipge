// Edge Function boletas-pagos: lee cada 10 minutos el archivo de control de cada evento y confirma los pedidos que cuadran.
// La llama pg_cron (supabase/boletas-cron.sql) con x-cron-secreto = WA_CRON_SECRETO.
// Secretos: WA_CRON_SECRETO y GOOGLE_CUENTA_SERVICIO (el JSON de la cuenta de servicio). El archivo se comparte con ese correo como Lector.
// Desplegar: supabase functions deploy boletas-pagos --no-verify-jwt   (la protege el secreto del encabezado)
import { createClient } from 'npm:@supabase/supabase-js@2.99.3';
import { leer } from './logica.ts';

const env = (k: string) => Deno.env.get(k) || '';
Deno.serve(async req => {
  const sec = env('WA_CRON_SECRETO');
  if (req.method !== 'POST' || !sec || req.headers.get('x-cron-secreto') !== sec) return new Response('No autorizado', { status: 401 });
  const J = (b: any, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });
  if (!env('GOOGLE_CUENTA_SERVICIO')) return J({ omitido: 'falta GOOGLE_CUENTA_SERVICIO' });
  const sb = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });
  const rpc = async (f: string, a = {}) => { const r = await sb.rpc(f, a); if (r.error) throw r.error; return r.data; };
  try {
    const r = await leer({ hojas: () => rpc('bol_hojas'), leida: (e, p, a, x) => rpc('bol_hoja_leida', { p_evento: e, p_pagos: p, p_asistentes: a, p_error: x }), cuenta: JSON.parse(env('GOOGLE_CUENTA_SERVICIO')), fetch });
    // La respuesta queda en los registros de pg_net: solo cifras, sin nombres
    return J(Object.fromEntries(Object.entries(r).map(([k, v]: any) => [k, typeof v === 'string' ? v : v?.error ? { error: true } : { pagos: v?.pagos, cupos: v?.cupos, unidos: v?.unidos }])));
  } catch (e) { console.error('boletas-pagos', (e as Error)?.message || e); return J({ error: true }, 500); }
});
