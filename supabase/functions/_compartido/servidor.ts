// Orquestación del WhatsApp real: lo que llega de Meta → motor del portal → lo que sale por Meta.
// Todo lo que toca la base pasa por un «almacén» (en Supabase: almacenSupabase; en las pruebas: uno en memoria).
import { aGraph, bajarMedia, e164, enviar, leerWebhook, puedeEnviar, type Entrante, type Plantilla } from './meta.ts';
import type { Escritura } from './motor.ts';

type Fila = { col: string; id: string; mesa_id: string | null; data: any; actualizado?: string };
export type Almacen = {
  docs(): Promise<Fila[]>;
  docsDesde(marca: string): Promise<Fila[]>;
  guardarDoc(e: Escritura): Promise<void>;
  entranteNuevo(e: Entrante): Promise<boolean>;            // false si ese wamid ya llegó (Meta reintenta)
  entranteListo(wamid: string, nota?: string): Promise<void>;
  ultimaEntrada(tel: string): Promise<string | null>;       // para la ventana de 24 h
  sesion(conv: string): Promise<any>;
  guardarSesion(conv: string, ses: any): Promise<void>;
  envioNuevo(msgId: string, to: string, plantilla: string): Promise<boolean>; // false si ya se envió (idempotencia)
  envioListo(msgId: string, wamid: string | null, error: string | null): Promise<void>;
  estadoEnvio(wamid: string, estado: string, error: string): Promise<void>;
  ajustes(): Promise<any>;                                  // ajustes.whatsapp: { envio_real, solo_numeros }
  subirMedia(ruta: string, bytes: Uint8Array, mime: string): Promise<string>; // devuelve un link para el portal
};
type Motor = Awaited<ReturnType<typeof import('./motor.ts').crearMotor>>;
export type Ctx = { almacen: Almacen; motor: () => Promise<Motor>; meta: { token: string; phoneId: string }; fetch: (u: string, i?: any) => Promise<Response>; app: string; ahora?: () => number };

const H24 = 24 * 3600e3 - 5 * 60e3; // margen de 5 minutos antes de que cierre la ventana
const DESCONOCIDO = 'Hola. Este número no está registrado en Leadership Las Américas. Pídele a tu capitán de mesa que te agregue con este celular.';
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf', 'video/mp4': 'mp4', 'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx', 'application/vnd.ms-powerpoint': 'ppt', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx', 'application/msword': 'doc' };

// Una cosa a la vez por instancia: el motor guarda estado en memoria
let cola: Promise<unknown> = Promise.resolve();
const enFila = <T>(f: () => Promise<T>): Promise<T> => { const p = cola.then(f, f); cola = p.catch(() => { }); return p; };

export function procesarWebhook(p: any, ctx: Ctx) {
  return enFila(async () => {
    const { mensajes, estados } = leerWebhook(p);
    for (const s of estados) if (s.wamid) await ctx.almacen.estadoEnvio(s.wamid, s.estado, s.error);
    const r: string[] = [];
    for (const e of mensajes.sort((a, b) => a.cuando < b.cuando ? -1 : 1)) {
      if (!(await ctx.almacen.entranteNuevo(e))) { r.push('repetido'); continue; }
      try { const nota = await atender(e, ctx); await ctx.almacen.entranteListo(e.wamid, nota); r.push(nota || 'ok'); }
      catch (err) { console.error('wa-webhook', err); await ctx.almacen.entranteListo(e.wamid, 'error: ' + String((err as any)?.message || err).slice(0, 300)); r.push('error'); }
    }
    return r;
  });
}

async function atender(e: Entrante, ctx: Ctx): Promise<string> {
  const aj = await ctx.almacen.ajustes();
  // Interruptor general y lista de números del piloto: quien no está, no usa el asistente (ni se procesa nada suyo)
  const pase = puedeEnviar(aj, e.de);
  if (!pase.ok) return 'ignorado: ' + pase.motivo;
  const mo = await ctx.motor();
  const q = mo.quien(e.de);
  if (!q) {
    const k = 'anon:' + e164(e.de); const s = await ctx.almacen.sesion(k) || {}; const ahora = (ctx.ahora || Date.now)();
    if (s.avisado && ahora - Date.parse(s.avisado) < 24 * 3600e3) return 'desconocido (ya avisado)';
    await ctx.almacen.guardarSesion(k, { avisado: new Date(ahora).toISOString() });
    await mandar({ id: 'anon-' + e.wamid, telefono: e.de, codigo: 'LIBRE', texto: DESCONOCIDO }, ctx, mo, aj);
    return 'desconocido';
  }
  const ses = await ctx.almacen.sesion(q.conv);
  const id = String(e.inp?.id || '');
  let r: any;
  if (id.startsWith('ver:')) {
    // Tocó «Ver mensaje» en la plantilla de respaldo: la ventana ya se abrió, llega el texto completo
    const m = mo.S.mensajes.find((x: any) => x.id === id.slice(4));
    if (m) await mandar({ ...m, id: m.id + ':ver' }, ctx, mo, aj, true);
    return 'ver';
  }
  if (id.startsWith('tpl:')) { const k = id.lastIndexOf(':'); r = await mo.boton(e.de, id.slice(4, k), +id.slice(k + 1), ses); }
  else if (id.startsWith('txt:')) r = await mo.entrada(e.de, { txt: id.slice(4) }, ses);
  else if (id) r = await mo.entrada(e.de, { id, lbl: e.inp.lbl }, ses);
  else if (e.media) {
    const b = e.media.id ? await bajarMedia(e.media.id, ctx.meta, ctx.fetch) : null;
    if (!b) { await mandar({ id: 'nomedia-' + e.wamid, telefono: e.de, codigo: 'LIBRE', texto: 'No pude recibir el archivo. ¿Me lo mandas otra vez?' }, ctx, mo, aj, true); return 'media sin bajar'; }
    const mime = b.mime || e.media.mime; const ext = EXT[mime] || (e.media.tipo === 'foto' ? 'jpg' : 'bin');
    const src = await ctx.almacen.subirMedia(`whatsapp/${q.mesaId || 'sin-mesa'}/${e.wamid.replace(/[^\w.-]/g, '_')}.${ext}`, b.bytes, mime);
    r = await mo.entrada(e.de, { adj: { tipo: e.media.tipo, src, nombre: e.media.nombre, mime } }, ses);
  } else if (e.tipo === 'otro' || !e.inp?.txt) {
    await mandar({ id: 'otro-' + e.wamid, telefono: e.de, codigo: 'LIBRE', texto: 'Por ahora entiendo texto, botones, fotos y documentos. Escribe *menú* para ver lo que puedo hacer.' }, ctx, mo, aj, true);
    return 'tipo no soportado';
  } else r = await mo.entrada(e.de, { txt: e.inp.txt }, ses);
  await mo.esperar();
  if (r?.ses) await ctx.almacen.guardarSesion(q.conv, r.ses);
  await despachar(r?.salientes || [], ctx, mo, aj);
  return 'ok · ' + (r?.salientes?.length || 0) + ' salientes';
}

// Envía lo que el asistente «envió» en el portal. Cada mensaje sale una sola vez (wa_envios).
export async function despachar(salientes: any[], ctx: Ctx, mo: Motor, aj?: any) {
  aj = aj || await ctx.almacen.ajustes();
  const n = { enviados: 0, omitidos: 0, errores: 0 };
  for (const m of salientes) { const r = await mandar(m, ctx, mo, aj); n[r]++; }
  return n;
}

async function mandar(m: any, ctx: Ctx, mo: Motor, aj: any, forzarVentana = false): Promise<'enviados' | 'omitidos' | 'errores'> {
  const to = e164(m.telefono);
  if (!to) return 'omitidos'; // grupos, listas de difusión: no salen por la API
  const pase = puedeEnviar(aj, to);
  const ult = forzarVentana ? 'ya' : await ctx.almacen.ultimaEntrada(to);
  const ahora = (ctx.ahora || Date.now)();
  const ventana = forzarVentana || (!!ult && ahora - Date.parse(ult) < H24);
  const ev = mo.S.eventos.find((x: any) => x.id === m.eventoId);
  const plantillas: Plantilla[] = mo.M.WA27.CAT27;
  const g = aGraph(m, { plantillas, app: ctx.app, ventana, evento: ev?.nombre });
  if (!(await ctx.almacen.envioNuevo(m.id, to, g.plantilla || (ventana ? 'libre' : '')))) return 'omitidos';
  if (g.error) { await ctx.almacen.envioListo(m.id, null, g.error); return 'errores'; }
  if (!pase.ok) { await ctx.almacen.envioListo(m.id, null, 'no enviado: ' + pase.motivo); return 'omitidos'; }
  const r = await enviar(g.cuerpo, ctx.meta, ctx.fetch);
  await ctx.almacen.envioListo(m.id, r.wamid || null, r.error || null);
  return r.error ? 'errores' : 'enviados';
}

// Motor de fechas (cada minuto desde pg_cron): recordatorios, semáforo, ventanilla del orador…
export function procesarCron(ctx: Ctx) {
  return enFila(async () => {
    const aj = await ctx.almacen.ajustes();
    if (!aj || aj.envio_real !== true) return { omitido: 'envio_real apagado' };
    const mo = await ctx.motor();
    const r = await mo.sync();
    // Respaldo: plantillas que el servidor marcó como enviadas pero no alcanzó a enviar (caída entre pasos)
    const ahora = (ctx.ahora || Date.now)();
    const ids = new Set(r.salientes.map((m: any) => m.id));
    const pend = mo.S.mensajes.filter((m: any) => m.dir === 'out' && m.estado === 'enviado' && m.codigo && m.codigo !== 'LIBRE' && !ids.has(m.id) && m.enviado && ahora - Date.parse(m.enviado) < 2 * 3600e3);
    return despachar([...r.salientes, ...pend], ctx, mo, aj);
  });
}

// Motor compartido entre llamadas de la misma instancia: carga todo una vez y luego solo lo que cambió
export function motorCompartido(crear: (docs: Record<string, any[]>, persistir: (e: Escritura) => Promise<void>) => Promise<Motor>, almacen: Almacen, ahora: () => number = Date.now) {
  let mo: Motor | null = null, cargado = 0, marca = '';
  const subirMarca = (f: Fila[]) => { for (const x of f) if (x.actualizado && x.actualizado > marca) marca = x.actualizado; };
  return async () => {
    if (!mo || ahora() - cargado > 10 * 60e3) {
      const filas = await almacen.docs(); subirMarca(filas);
      const docs: Record<string, any[]> = {};
      for (const f of filas) (docs[f.col] = docs[f.col] || []).push(f);
      mo = await crear(docs, e => almacen.guardarDoc(e)); cargado = ahora();
    } else if (marca) {
      const f = await almacen.docsDesde(marca); if (f.length) { mo.aplicar(f); subirMarca(f); }
    }
    return mo;
  };
}

// ---------- almacén sobre Supabase (rol de servicio: salta la seguridad por mesa, solo corre en el servidor) ----------
export function almacenSupabase(sb: any): Almacen {
  const ok = (r: any) => { if (r.error) throw r.error; return r.data; };
  const pagina = async (q: () => any) => { const out: any[] = []; for (let i = 0; ; i += 1000) { const d = ok(await q().range(i, i + 999)); out.push(...d); if (d.length < 1000) break; } return out; };
  return {
    docs: () => pagina(() => sb.from('docs').select('col,id,mesa_id,data,actualizado').order('col').order('id')),
    docsDesde: (m: string) => pagina(() => sb.from('docs').select('col,id,mesa_id,data,actualizado').gt('actualizado', m).order('actualizado')),
    guardarDoc: async (e: Escritura) => {
      if (e.op === 'delete') ok(await sb.from('docs').delete().eq('col', e.col).eq('id', e.id));
      else ok(await sb.from('docs').upsert({ col: e.col, id: e.id, mesa_id: e.mesa_id, data: e.data, actualizado: new Date().toISOString(), actualizado_por: null }));
    },
    entranteNuevo: async (e: Entrante) => {
      const d = ok(await sb.from('wa_entrantes').upsert({ wamid: e.wamid, de: e164(e.de), nombre: e.nombre, tipo: e.tipo, contenido: { inp: e.inp, media: e.media || null }, recibido: e.cuando }, { onConflict: 'wamid', ignoreDuplicates: true }).select('wamid'));
      return d.length > 0;
    },
    entranteListo: async (w: string, nota?: string) => { ok(await sb.from('wa_entrantes').update({ procesado: new Date().toISOString(), nota: nota || null }).eq('wamid', w)); },
    ultimaEntrada: async (tel: string) => { const d = ok(await sb.from('wa_entrantes').select('recibido').eq('de', e164(tel)).order('recibido', { ascending: false }).limit(1)); return d[0]?.recibido || null; },
    sesion: async (c: string) => { const d = ok(await sb.from('wa_sesiones').select('ses').eq('conv', c).maybeSingle()); return d?.ses || null; },
    guardarSesion: async (c: string, s: any) => { ok(await sb.from('wa_sesiones').upsert({ conv: c, ses: s, actualizado: new Date().toISOString() })); },
    envioNuevo: async (id: string, to: string, p: string) => { const d = ok(await sb.from('wa_envios').upsert({ msg_id: id, para: to, plantilla: p || null, estado: 'enviando' }, { onConflict: 'msg_id', ignoreDuplicates: true }).select('msg_id')); return d.length > 0; },
    envioListo: async (id: string, w: string | null, err: string | null) => { ok(await sb.from('wa_envios').update({ wamid: w, estado: err ? 'error' : 'enviado', error: err, actualizado: new Date().toISOString() }).eq('msg_id', id)); },
    estadoEnvio: async (w: string, est: string, err: string) => { ok(await sb.from('wa_envios').update({ estado: est, error: err || null, actualizado: new Date().toISOString() }).eq('wamid', w)); },
    ajustes: async () => { const d = ok(await sb.from('ajustes').select('valor').eq('clave', 'whatsapp').maybeSingle()); return d?.valor || {}; },
    subirMedia: async (ruta: string, bytes: Uint8Array, mime: string) => {
      ok(await sb.storage.from('mesa').upload(ruta, bytes, { contentType: mime || 'application/octet-stream', upsert: true }));
      const d = ok(await sb.storage.from('mesa').createSignedUrl(ruta, 365 * 24 * 3600));
      return d.signedUrl;
    },
  };
}
