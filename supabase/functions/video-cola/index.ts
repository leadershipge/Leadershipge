// Edge Function video-cola: le entrega al editor de videos (video/trabajador.mjs) el siguiente video del orador y recibe el terminado.
// La protege el encabezado x-video-secreto = VIDEO_SECRETO (secreto propio: el editor no tiene la clave de la base).
// Desplegar: supabase functions deploy video-cola --no-verify-jwt
import { procesarVideo } from '../_compartido/servidor.ts';
import { contexto, env } from '../_compartido/deno.ts';

const json = (status: number, b: unknown) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });
Deno.serve(async req => {
  const sec = env('VIDEO_SECRETO');
  if (req.method !== 'POST' || !sec || req.headers.get('x-video-secreto') !== sec) return json(401, { error: 'No autorizado' });
  try { const r = await procesarVideo(await req.json().catch(() => ({})), contexto()); return json(r.status, r.body); }
  catch (e) { console.error('video-cola', e); return json(500, { error: 'No se pudo' }); }
});
