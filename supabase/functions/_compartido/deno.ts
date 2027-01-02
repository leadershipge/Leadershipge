// Arranque común de wa-webhook y wa-cron en Supabase (Deno). La lógica está en servidor.ts y se prueba en Node.
// Secretos (supabase secrets set ...): WA_TOKEN, WA_PHONE_ID, WA_APP_SECRET, WA_VERIFY_TOKEN, WA_CRON_SECRETO. Opcional: LA_APP_URL.
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los pone Supabase solo.
import { createClient } from 'npm:@supabase/supabase-js@2.99.3';
import { parseHTML } from 'npm:linkedom@0.18.15';
import { MARCADO, CODIGO } from './portal.js';
import { crearMotor } from './motor.ts';
import { almacenSupabase, motorCompartido, type Ctx } from './servidor.ts';
import Anthropic from 'npm:@anthropic-ai/sdk@1.25.0';
import { responderIA, fotoPerfil } from './asistente.ts';
import { alistarFoto, armarFlyer, completarCuerpo, dibujarFlyer, fotoMedioCuerpo, PEDIDO_CUERPO } from './flyer.ts';
import type { DepsFlyer } from './flyer-servicio.ts';

const env = (k: string) => Deno.env.get(k) || '';
let ctx: Ctx | null = null;
// La librería de imágenes y las fuentes se cargan solo cuando se arma un flyer, nunca al arrancar:
// si algo de eso falla, falla ese flyer y el bot sigue funcionando.
let kit: Promise<{ lib: any; fuentes: { fuerte: Uint8Array; media: Uint8Array } }> | null = null;
function kitFlyer() {
  return kit ||= (async () => {
    const [lib, f] = await Promise.all([import('https://deno.land/x/imagescript@1.3.0/mod.ts'), import('./fuentes-flyer.ts')]);
    const b64 = (t: string) => Uint8Array.from(atob(t), c => c.charCodeAt(0));
    return { lib: { Image: lib.Image, TextLayout: lib.TextLayout }, fuentes: { fuerte: b64(f.FUERTE), media: b64(f.MEDIA) } };
  })().catch(e => { kit = null; throw e; });
}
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
      accion: (u, nombre, args) => rpc('asistente_accion', { p_user: u, p_accion: nombre, p_args: args }),
      esperarFoto: t => almacen.guardarSesion('foto:' + t.replace(/\D/g, ''), { t: new Date().toISOString() }),
      boletas: () => rpc('asistente_boletas', {}),
      ayuda: (t, nombre, correo, resumen) => rpc('bol_alerta_ayuda', { p_tel: t, p_nombre: nombre, p_correo: correo, p_resumen: resumen }),
      registrarAccion: async (t, h, ok) => { await rpc('bot_accion', { p_tel: t, p_herramienta: h, p_ok: ok }); },
      leer: k => almacen.sesion(k),
      guardar: (k, v) => almacen.guardarSesion(k, v),
      app,
    });
  }
  const rpcS = async (f: string, a: Record<string, unknown>) => { const r = await sb.rpc(f, a); if (r.error) throw new Error(r.error.message); return r.data; };
  const fp: Ctx['fotoPerfil'] = (tel, bajar) => fotoPerfil(tel, bajar, {
    perfil: t => rpcS('asistente_perfil', { p_tel: t }),
    leer: k => almacen.sesion(k),
    guardar: (k, v) => almacen.guardarSesion(k, v),
    subirFoto: async (user, bytes, mime) => {
      const ruta = `perfiles/${user}-${crypto.randomUUID().slice(0, 8)}.${mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg'}`;
      const up = await sb.storage.from('oradores').upload(ruta, bytes, { contentType: mime, upsert: false });
      if (up.error) throw up.error;
      return sb.storage.from('oradores').getPublicUrl(ruta).data.publicUrl;
    },
    guardarFoto: (user, url) => rpcS('perfil_guardar', { p_user: user, p_foto: url, p_edificacion: null }),
  });
  const piezas = new Map<string, Uint8Array>();
  const pieza = async (ruta: string) => {
    let b = piezas.get(ruta);
    if (!b) { const r = await fetch(app.replace(/\/?$/, '/') + ruta); if (!r.ok) throw new Error('No se pudo bajar ' + ruta); b = new Uint8Array(await r.arrayBuffer()); piezas.set(ruta, b); }
    return b;
  };
  const flyer: DepsFlyer = {
    armar: async (fondo, foto, d) => { const k = await kitFlyer(); return armarFlyer(k.lib, k.fuentes, fondo, foto, d); },
    subir: async (ruta, bytes, mime) => {
      const up = await sb.storage.from('flyers').upload(ruta, bytes, { contentType: mime, upsert: true });
      if (up.error) throw up.error;
      return sb.storage.from('flyers').getPublicUrl(ruta).data.publicUrl;
    },
    bajar: async url => { const r = await fetch(url); return r.ok ? new Uint8Array(await r.arrayBuffer()) : null; },
    // Fondos, pines y letras del diseño original: los publica el portal en /flyer/ (se guardan mientras viva la instancia)
    alistar: async (bytes, ay, cir) => { const k = await kitFlyer(); const r = await alistarFoto(k.lib.Image, bytes, ay, cir); return { png: await r.img.encode(1), corte: r.corte, medio: r.medio }; },
    medir: async (bytes, ay) => { const k = await kitFlyer(); return fotoMedioCuerpo(k.lib.Image, bytes, ay); },
    // Completar fotos con IA: solo si hay clave de Gemini (secreto GEMINI_API_KEY). Cada foto se intenta una sola vez.
    ...(env('GEMINI_API_KEY') ? { completar: async (bytes: Uint8Array, ay: any) => { const k = await kitFlyer(); return completarCuerpo(k.lib.Image, bytes, ay, generarConGemini); } } : {}),
    dibujar: async (receta, ay) => { const k = await kitFlyer(); return dibujarFlyer(k.lib, receta, pieza, flyer.bajar, ay); },
    perfil: async tel => {
      const p = await rpcS('asistente_perfil', { p_tel: tel }) as any; if (!p?.user_id) return null;
      const r = await sb.from('perfiles').select('foto').eq('user_id', p.user_id).maybeSingle(); if (r.error) throw r.error;
      return { foto: r.data?.foto || '', rango: p.rango || '' };
    },
  };
  ctx = { almacen, motor, meta: { token: env('WA_TOKEN'), phoneId: env('WA_PHONE_ID') }, fetch, app, ia, fotoPerfil: fp, flyer };
  return ctx;
}
async function generarConGemini(png: Uint8Array): Promise<Uint8Array | null> {
  let s = ''; for (let i = 0; i < png.length; i += 8192) s += String.fromCharCode(...png.subarray(i, i + 8192));
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${env('GEMINI_MODELO') || 'gemini-3.1-flash-image'}:generateContent`, {
    method: 'POST', headers: { 'x-goog-api-key': env('GEMINI_API_KEY'), 'content-type': 'application/json' }, signal: AbortSignal.timeout(60000),
    body: JSON.stringify({ contents: [{ parts: [{ text: PEDIDO_CUERPO }, { inline_data: { mime_type: 'image/png', data: btoa(s) } }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: '1:1', imageSize: '1K' } } }),
  });
  if (!r.ok) throw new Error('Gemini respondió ' + r.status);
  const d = (await r.json())?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
  return d ? Uint8Array.from(atob(d), c => c.charCodeAt(0)) : null;
}
// Revisión de un despliegue: arma un flyer de prueba en memoria (sin subir nada) y devuelve su tamaño
export async function probarFlyer(): Promise<number> {
  const { Image } = (await kitFlyer()).lib;
  const bg = new Image(1080, 1350).fill(0x1c3f8cff); const ft = new Image(600, 600).fill(0xe07a3fff);
  const png = await contexto().flyer!.armar(await bg.encode(), await ft.encode(), { evento: 'Prueba', orador: 'Orador de prueba', fecha: 'Martes 6 de enero', hora: '8:00 p. m.' });
  return png.length;
}
export { env };
