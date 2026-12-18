// Edge Function admin-usuarios: crea usuarios, les da mesa y rol, restablece claves y los desactiva.
// Solo responde a administradores (tabla public.admins). La llave de servicio la pone Supabase en el entorno.
// Desplegar: supabase functions deploy admin-usuarios
import { createClient } from 'npm:@supabase/supabase-js@2.99.3';
import { manejar } from './logica.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return new Response('Método no permitido', { status: 405, headers: cors });
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '') || null;
  let cuerpo: unknown = null;
  try { cuerpo = await req.json(); } catch { /* cuerpo vacío */ }
  const r = await manejar(token, cuerpo, { sb });
  return new Response(JSON.stringify(r.body), { status: r.status, headers: { ...cors, 'Content-Type': 'application/json' } });
});
