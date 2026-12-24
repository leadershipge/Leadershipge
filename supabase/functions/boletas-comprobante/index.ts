// Edge Function boletas-comprobante: lee con Claude la foto del comprobante que sube quien usa «Ya pagué».
// Devuelve el valor, la fecha y la hora para llenar el formulario, y guarda la lectura en bol_lecturas.
// bol_reclamar aprueba sola la compra si la lectura cuadra con el abono del archivo, y no deja usar el mismo comprobante dos veces.
// Secreto: ANTHROPIC_API_KEY. Sin él responde {sin_ia:true} y la página pide los datos a mano.
// Desplegar: supabase functions deploy boletas-comprobante --no-verify-jwt   (la llama la página con la clave pública)
import { createClient } from 'npm:@supabase/supabase-js@2.99.3';
import Anthropic from 'npm:@anthropic-ai/sdk@1.25.0';
import { manejar, INSTRUCCIONES, ESQUEMA, datosDe } from './logica.ts';

const env = (k: string) => Deno.env.get(k) || '';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, apikey', 'Content-Type': 'application/json' };
const J = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: CORS });
const hex = async (t: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))).map(b => b.toString(16).padStart(2, '0')).join('');
const claude = env('ANTHROPIC_API_KEY') ? new Anthropic({ apiKey: env('ANTHROPIC_API_KEY') }) : null;

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return J({}, 405);
  if (!claude) return J({ sin_ia: true });
  try {
    const sb = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });
    const rpc = async (f: string, a: Record<string, unknown>) => { const r = await sb.rpc(f, a); if (r.error) throw r.error; return r.data; };
    const ip = req.headers.get('cf-connecting-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'sin-origen';
    const r = await manejar(await req.json(), await hex(ip), {
      huella: hex,
      permiso: (e, o, h) => rpc('bol_lectura_permiso', { p_evento: e, p_origen: o, p_huella: h }),
      guardar: (e, o, h, d) => rpc('bol_lectura_guardar', { p_evento: e, p_origen: o, p_huella: h, p_datos: d }),
      leer: async data => datosDe(await claude.beta.messages.create({
        model: 'claude-opus-5-5',
        max_tokens: 4000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'low', format: { type: 'json_schema', schema: ESQUEMA } },
        system: INSTRUCCIONES,
        messages: [{ role: 'user', content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } },
          { type: 'text', text: 'Lee este comprobante.' },
        ] }],
      } as any)),
    });
    return J(r);
  } catch (e) { console.error('boletas-comprobante', (e as Error)?.message || e); return J({ error: 'No pudimos leer el comprobante ahora. Escribe los datos a mano.' }, 500); }
});
