// Edge Function auth-whatsapp: Supabase Auth la llama (Send SMS hook) y manda el código de entrada por WhatsApp.
// Secretos (supabase secrets set ...): AUTH_WA_HOOK_SECRET, WA_TOKEN, WA_PHONE_ID. Opcional: WA_PLANTILLA_CODIGO.
// Desplegar: supabase functions deploy auth-whatsapp --no-verify-jwt   (la protege la firma del hook, no un JWT)
import { manejar } from './logica.ts';

Deno.serve(async req => {
  if (req.method !== 'POST') return new Response('Método no permitido', { status: 405 });
  const cuerpo = await req.text();
  const r = await manejar(
    { id: req.headers.get('webhook-id'), ts: req.headers.get('webhook-timestamp'), firma: req.headers.get('webhook-signature') },
    cuerpo,
    { secreto: Deno.env.get('AUTH_WA_HOOK_SECRET')!, token: Deno.env.get('WA_TOKEN')!, phoneId: Deno.env.get('WA_PHONE_ID')!, plantilla: Deno.env.get('WA_PLANTILLA_CODIGO') || undefined },
    fetch,
  );
  return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'Content-Type': 'application/json' } });
});
