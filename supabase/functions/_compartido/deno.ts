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
import { armarFlyer } from './flyer.ts';
import { leerComprobante, INSTRUCCIONES, ESQUEMA, datosDe } from '../boletas-comprobante/logica.ts';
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
      invitar: (u, rol, mesa, comite, ciudad, pais) => rpc('asistente_invitar', { p_user: u, p_rol: rol, p_mesa: mesa, p_comite: comite, p_ciudad: ciudad, p_pais: pais || null }),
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
  // Comprobantes de boletas por WhatsApp: la misma lectura, los mismos límites y la misma tabla que la página
  let comprobante: Ctx['comprobante'];
  if (env('ANTHROPIC_API_KEY')) {
    const claude = new Anthropic({ apiKey: env('ANTHROPIC_API_KEY') });
    const hex = async (x: Uint8Array) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', x as BufferSource))).map(b => b.toString(16).padStart(2, '0')).join('');
    comprobante = async (tel, bytes, mime) => {
      const ev = ((await rpcS('asistente_boletas', {})) as any[] || []).find(e => e.asignacion_abierta);
      return await leerComprobante(ev?.id || '', await hex(new TextEncoder().encode('wa:' + tel)), bytes, mime, {
        huella: hex,
        permiso: (e, o, h) => rpcS('bol_lectura_permiso', { p_evento: e, p_origen: o, p_huella: h }),
        guardar: (e, o, h, d) => rpcS('bol_lectura_guardar', { p_evento: e, p_origen: o, p_huella: h, p_datos: d }),
        leer: async (data, media_type) => datosDe(await claude.beta.messages.create({
          model: 'claude-opus-5-5', max_tokens: 4000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
          output_config: { effort: 'low', format: { type: 'json_schema', schema: ESQUEMA } }, system: INSTRUCCIONES,
          messages: [{ role: 'user', content: [{ type: media_type === 'application/pdf' ? 'document' : 'image', source: { type: 'base64', media_type, data } }, { type: 'text', text: 'Lee este comprobante.' }] }],
        } as any)),
      });
    };
  }
  const guia: Ctx['guia'] = {
    perfil: t => rpcS('asistente_perfil', { p_tel: t }),
    boletas: () => rpcS('asistente_boletas', {}),
    invitar: (u, rol, mesa, comite, ciudad, pais) => rpcS('asistente_invitar', { p_user: u, p_rol: rol, p_mesa: mesa, p_comite: comite, p_ciudad: ciudad, p_pais: pais || null }),
    ciudad: (t, c) => rpcS('registro_ciudad', { p_tel: t, p_ciudad: c }),
    esperarFoto: t => almacen.guardarSesion('foto:' + t.replace(/\D/g, ''), { t: new Date().toISOString() }),
    ayuda: (t, nombre, correo, resumen) => rpcS('bol_alerta_ayuda', { p_tel: t, p_nombre: nombre, p_correo: correo, p_resumen: resumen }),
    leer: k => almacen.sesion(k),
    guardar: (k, v) => almacen.guardarSesion(k, v),
    app,
  };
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
  const flyer: DepsFlyer = {
    armar: async (fondo, foto, d) => { const k = await kitFlyer(); return armarFlyer(k.lib, k.fuentes, fondo, foto, d); },
    subir: async (ruta, bytes, mime) => {
      const up = await sb.storage.from('flyers').upload(ruta, bytes, { contentType: mime, upsert: true });
      if (up.error) throw up.error;
      return sb.storage.from('flyers').getPublicUrl(ruta).data.publicUrl;
    },
    bajar: async url => { const r = await fetch(url); return r.ok ? new Uint8Array(await r.arrayBuffer()) : null; },
  };
  ctx = { almacen, motor, meta: { token: env('WA_TOKEN'), phoneId: env('WA_PHONE_ID') }, fetch, app, ia, guia, comprobante, fotoPerfil: fp, flyer };
  return ctx;
}
// Revisión de un despliegue: arma un flyer de prueba en memoria (sin subir nada) y devuelve su tamaño
export async function probarFlyer(): Promise<number> {
  const { Image } = (await kitFlyer()).lib;
  const bg = new Image(1080, 1350).fill(0x1c3f8cff); const ft = new Image(600, 600).fill(0xe07a3fff);
  const png = await contexto().flyer!.armar(await bg.encode(), await ft.encode(), { evento: 'Prueba', orador: 'Orador de prueba', fecha: 'Martes 6 de enero', hora: '8:00 p. m.' });
  return png.length;
}
export { env };
