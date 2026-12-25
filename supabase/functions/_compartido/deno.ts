// Arranque común de wa-webhook y wa-cron en Supabase (Deno). La lógica está en servidor.ts y se prueba en Node.
// Secretos (supabase secrets set ...): WA_TOKEN, WA_PHONE_ID, WA_APP_SECRET, WA_VERIFY_TOKEN, WA_CRON_SECRETO. Opcional: LA_APP_URL.
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los pone Supabase solo.
import { createClient } from 'npm:@supabase/supabase-js@2.99.3';
import { parseHTML } from 'npm:linkedom@0.18.15';
import { MARCADO, CODIGO } from './portal.js';
import { crearMotor } from './motor.ts';
import { almacenSupabase, motorCompartido, type Ctx } from './servidor.ts';
import Anthropic from 'npm:@anthropic-ai/sdk@1.25.0';
import { responderIA } from './asistente.ts';

const env = (k: string) => Deno.env.get(k) || '';
let ctx: Ctx | null = null;
export function contexto(): Ctx {
  if (ctx) return ctx;
  const sb = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });
  const almacen = almacenSupabase(sb);
  const app = env('LA_APP_URL') || 'https://app.leadershipamericas.com/';
  const motor = motorCompartido((docs, persistir) => crearMotor({ parseHTML, marcado: MARCADO, codigo: CODIGO, docs, persistir, app }), almacen);
  // Asistente con IA (Claude): solo si hay clave de Anthropic
  let ia: Ctx['ia'];
  if (env('ANTHROPIC_API_KEY')) {
    const claude = new Anthropic({ apiKey: env('ANTHROPIC_API_KEY') });
    const rpc = async (f: string, a: Record<string, unknown>) => { const r = await sb.rpc(f, a); if (r.error) throw new Error(r.error.message); return r.data; };
    ia = (texto, tel) => responderIA(texto, tel, {
      claude: req => claude.beta.messages.create(req),
      perfil: t => rpc('asistente_perfil', { p_tel: t }),
      invitar: (u, rol, mesa, comite, ciudad) => rpc('asistente_invitar', { p_user: u, p_rol: rol, p_mesa: mesa, p_comite: comite, p_ciudad: ciudad }),
      ciudad: (t, c) => rpc('registro_ciudad', { p_tel: t, p_ciudad: c }),
      boletas: () => rpc('asistente_boletas', {}),
      ayuda: (t, nombre, correo, resumen) => rpc('bol_alerta_ayuda', { p_tel: t, p_nombre: nombre, p_correo: correo, p_resumen: resumen }),
      leer: k => almacen.sesion(k),
      guardar: (k, v) => almacen.guardarSesion(k, v),
      app,
    });
  }
  ctx = { almacen, motor, meta: { token: env('WA_TOKEN'), phoneId: env('WA_PHONE_ID') }, fetch, app, ia };
  return ctx;
}
export { env };
