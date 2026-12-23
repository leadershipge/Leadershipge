// Arranque común de wa-webhook y wa-cron en Supabase (Deno). La lógica está en servidor.ts y se prueba en Node.
// Secretos (supabase secrets set ...): WA_TOKEN, WA_PHONE_ID, WA_APP_SECRET, WA_VERIFY_TOKEN, WA_CRON_SECRETO. Opcional: LA_APP_URL.
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los pone Supabase solo.
import { createClient } from 'npm:@supabase/supabase-js@2.99.3';
import { parseHTML } from 'npm:linkedom@0.18.15';
import { MARCADO, CODIGO } from './portal.js';
import { crearMotor } from './motor.ts';
import { almacenSupabase, motorCompartido, type Ctx } from './servidor.ts';

const env = (k: string) => Deno.env.get(k) || '';
let ctx: Ctx | null = null;
export function contexto(): Ctx {
  if (ctx) return ctx;
  const sb = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });
  const almacen = almacenSupabase(sb);
  const app = env('LA_APP_URL') || 'https://app.leadershipamericas.com/';
  const motor = motorCompartido((docs, persistir) => crearMotor({ parseHTML, marcado: MARCADO, codigo: CODIGO, docs, persistir, app }), almacen);
  ctx = { almacen, motor, meta: { token: env('WA_TOKEN'), phoneId: env('WA_PHONE_ID') }, fetch, app };
  return ctx;
}
export { env };
