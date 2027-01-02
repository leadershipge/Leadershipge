// Orquestación del WhatsApp real: lo que llega de Meta → motor del portal → lo que sale por Meta.
// Todo lo que toca la base pasa por un «almacén» (en Supabase: almacenSupabase; en las pruebas: uno en memoria).
import { avisoApagado, aGraph, bajarMedia, e164, enviar, leerWebhook, puedeEnviar, type Entrante, type Plantilla } from './meta.ts';
import type { Escritura } from './motor.ts';
import { ciudadesDe, mensajesApoyo, mensajesCiudad, mensajesConfirmado, YA_ENVIE, type Mensaje } from './registro.ts';
import { guiar, menuVisitante, respuestaComprobante, SOLO_TEXTO, type DepsGuia, type Salida } from './guia.ts';
import { flyersPendientes, recibirImagen, type DepsFlyer } from './flyer-servicio.ts';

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
  usuariosPorTelefono?(tel: string): Promise<{ email: string; nombre: string }[]>; // «olvidé mi contraseña»: cuentas con ese WhatsApp
  linkRecuperacion?(email: string, volver: string): Promise<string | null>;          // link de un solo uso para poner contraseña nueva
  confirmarRegistro?(codigo: string, tel: string): Promise<any>;                     // registro_confirmar: número confirmado + links de la cadena
  ciudadZona?(tel: string, ciudad: string): Promise<any>;                            // registro_ciudad: el capitán de zona suma una ciudad
};
type Motor = Awaited<ReturnType<typeof import('./motor.ts').crearMotor>>;
export type Ctx = { almacen: Almacen; motor: () => Promise<Motor>; meta: { token: string; phoneId: string }; fetch: (u: string, i?: any) => Promise<Response>; app: string; ahora?: () => number;
  ia?: (texto: string, tel: string) => Promise<string | null>;     // asistente con IA (Claude) para el texto libre
  fotoPerfil?: (tel: string, bajar: () => Promise<{ bytes: Uint8Array; mime: string } | null>) => Promise<string | null>; // foto para flyers que la persona manda por WhatsApp
  comprobante?: (tel: string, bytes: Uint8Array, mime: string) => Promise<any>;   // lee el comprobante de pago que manda quien no tiene cargo
  guia?: DepsGuia;                                           // botones y pasos de lo que más se repite: va antes que la IA
  flyer?: DepsFlyer };                                       // flyers automáticos de los eventos semanales // foto para flyers que la persona manda por WhatsApp

const H24 = 24 * 3600e3 - 5 * 60e3; // margen de 5 minutos antes de que cierre la ventana
const DESCONOCIDO = 'Hola. Este número no está registrado en Leadership Las Américas. Pídele a tu capitán de mesa que te agregue con este celular.';
// «Olvidé mi contraseña» por WhatsApp: la persona escribe desde su número (eso prueba que es suyo) y recibe un link de un solo uso.
const OLVIDO = /(olvid|recuper|cambi|perd|restablec|reset)\S*\s+(de\s+)?(mi\s+|la\s+)?(contrase|clave|password)/i;
const CLAVE_ESPERA = 10 * 60e3;
async function recuperarClave(e: Entrante, ctx: Ctx, aj: any): Promise<string> {
  const mo = await ctx.motor();
  const tel = e164(e.de); const k = 'clave:' + tel; const ahora = (ctx.ahora || Date.now)();
  const di = (texto: string, sufijo: string) => mandar({ id: 'clave-' + sufijo + '-' + e.wamid, telefono: e.de, codigo: 'LIBRE', texto }, ctx, mo, aj, true);
  const s = await ctx.almacen.sesion(k) || {};
  if (s.enviado && ahora - Date.parse(s.enviado) < CLAVE_ESPERA) { await di('Ya te mandé un link hace unos minutos: búscalo en el mensaje anterior. Si no te sirvió, vuelve a pedirlo en 10 minutos.', 'espera'); return 'clave: espera'; }
  const us = ctx.almacen.usuariosPorTelefono ? await ctx.almacen.usuariosPorTelefono(tel) : [];
  if (us.length !== 1) {
    await di(us.length ? 'Este número aparece en más de una cuenta, así que no puedo saber cuál es la tuya. Pídele ayuda a la administración de Leadership.' : 'No encuentro una cuenta de la plataforma con este número de WhatsApp. Si te registraste con otro número, pídele ayuda a tu capitán.\n\n🎟️ Si es la contraseña de tus *boletas*, entra a https://boletas.leadershipamericas.com, toca *Entrar a mi portal* y luego *Olvidé mi contraseña*: te llega un enlace al correo.', us.length ? 'varias' : 'nadie');
    return us.length ? 'clave: varias cuentas' : 'clave: sin cuenta';
  }
  const link = ctx.almacen.linkRecuperacion ? await ctx.almacen.linkRecuperacion(us[0].email, ctx.app) : null;
  if (!link) { await di('No pude crear el link en este momento. Intenta de nuevo en unos minutos.', 'error'); return 'clave: error'; }
  await ctx.almacen.guardarSesion(k, { enviado: new Date(ahora).toISOString() });
  const n = (us[0].nombre || '').trim().split(/\s+/)[0];
  await di(`Hola${n ? ', ' + n : ''}. Este es tu link para crear una contraseña nueva en Leadership. Sirve una sola vez y vence en 1 hora:\n${link}\n\nSi no lo pediste tú, ignora este mensaje: tu contraseña no cambia.`, 'link');
  return 'clave: link enviado';
}

// Registro por invitación: la persona le escribe «CONFIRMAR <código>» desde su WhatsApp (eso prueba que el número es suyo).
// Responde aunque el número no esté todavía en la lista del piloto: registro_confirmar lo agrega.
const CONFIRMA = /\bconfirmar\s+([A-Za-z0-9]{6})\b/i;
const CIUDAD = /^\s*ciudad(?:es)?\s+(.{2,300}?)\s*$/i;
async function confirmarRegistro(e: Entrante, ctx: Ctx, aj: any): Promise<string> {
  const cod = (e.inp?.txt || '').match(CONFIRMA)![1].toUpperCase();
  const r = await ctx.almacen.confirmarRegistro!(cod, e164(e.de));
  const mo = await ctx.motor();
  const abierto = { ...(aj || {}), solo_numeros: [] };
  const textos = !r?.ok ? ['🤔 No encuentro ese código de registro.\n\nRevisa que esté escrito igual al de la página, o abre otra vez el link que te mandaron.']
    : mensajesConfirmado(r, ctx.app);
  await enSerie(textos, 'reg-' + e.wamid, e.de, ctx, mo, abierto, true);
  return r?.ok ? 'registro: confirmado ' + r.rol : 'registro: código no existe';
}
async function enSerie(textos: (Mensaje | Salida)[], id: string, tel: string, ctx: Ctx, mo: Motor, aj: any, ventana = false) {
  for (let i = 0; i < textos.length; i++) {
    const x = textos[i];
    await mandar({ id: i ? id + '-' + i : id, telefono: tel, codigo: 'LIBRE', ...(typeof x === 'string' ? { texto: x } : 'secs' in x ? { texto: x.texto, i27: { tipo: 'lista', boton: x.boton, secs: x.secs } } : { texto: x.texto, i27: { tipo: 'botones', bts: x.botones } }) }, ctx, mo, aj, ventana);
  }
}
// El capitán de zona escribe «CIUDAD Manizales»: se crea la mesa local y recibe el link para su capitán.
async function sumarCiudad(e: Entrante, ctx: Ctx, aj: any): Promise<string | null> {
  const ciudades = ciudadesDe((e.inp?.txt || '').match(CIUDAD)![1]), rs: any[] = [];
  for (const c of ciudades) { const r = await ctx.almacen.ciudadZona!(e164(e.de), c); rs.push(r); if (!r?.ok && r?.motivo === 'no_zona') break; }
  if (!rs.length || rs[0]?.motivo === 'no_zona') return null;   // no es capitán de zona: sigue el flujo normal
  const mo = await ctx.motor();
  await enSerie(rs.flatMap(r => mensajesCiudad(r, ctx.app)), 'ciu-' + e.wamid, e.de, ctx, mo, { ...(aj || {}), solo_numeros: [] }, true);
  return 'registro: ciudad ' + rs.map((r, n) => r?.ciudad || ciudades[n]).join(', ');
}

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

async function mandarAudio(e: Entrante, ctx: Ctx, aj: any): Promise<string> {
  const a = aj?.audios?.[String(e.inp.id).slice(6)];
  if (!a?.media) return 'audio: no configurado';
  const r = await enviar({ messaging_product: 'whatsapp', to: e.de, type: 'audio', audio: { id: a.media } }, ctx.meta, ctx.fetch);
  if (a.texto) await enviar({ messaging_product: 'whatsapp', to: e.de, type: 'text', text: { body: a.texto } }, ctx.meta, ctx.fetch);
  return r.error ? 'audio: error ' + r.error : 'audio: enviado';
}

async function atender(e: Entrante, ctx: Ctx): Promise<string> {
  let aj = await ctx.almacen.ajustes();
  // Botón de una plantilla de convocatoria (payload «audio:clave»): al tocarlo se abre la ventana de 24 h y le llega el audio
  // guardado en ajustes.whatsapp.audios[clave] = { media, texto? }. Lo pidió la persona, así que no depende de la lista del piloto.
  if (e.tipo === 'plantilla' && /^audio:/.test(e.inp?.id || '')) return await mandarAudio(e, ctx, aj);
  // Interruptor general y lista de números del piloto: quien no está, no usa el asistente (ni se procesa nada suyo)
  if (e.tipo === 'texto' && ctx.almacen.confirmarRegistro && CONFIRMA.test(e.inp?.txt || '')) return await confirmarRegistro(e, ctx, aj);
  if (e.tipo === 'texto' && ctx.almacen.ciudadZona && CIUDAD.test(e.inp?.txt || '')) { const n = await sumarCiudad(e, ctx, aj); if (n) return n; }
  if (YA_ENVIE.test(String(e.inp?.id || ''))) {
    await enSerie(mensajesApoyo(String(e.inp!.id), ctx.app), 'apoyo-' + e.wamid, e.de, ctx, await ctx.motor(), { ...(aj || {}), solo_numeros: [] }, true);
    return 'registro: link de apoyo';
  }
  const pase = puedeEnviar(aj, e.de);
  // Fuera de la lista del piloto, con el envío real encendido, el asistente atiende a las personas registradas y
  // responde con IA el texto libre de cualquiera (ayuda de la boletería). Las respuestas a quien escribe salen;
  // lo que el motor envíe a otras personas sigue sujeto a la lista del piloto.
  if (!pase.ok && aj?.envio_real !== true) return 'ignorado: ' + pase.motivo;
  const abierto = pase.ok ? aj : { ...(aj || {}), solo_numeros: [] };
  const libre = e.tipo === 'texto' && !e.media && !e.inp?.id ? String(e.inp?.txt || '').trim() : '';
  // Audios y videos, de cualquier persona: solo texto (un aviso por minuto aunque mande varios seguidos)
  if (SOLO_TEXTO[e.tipo]) {
    const k = 'audio:' + e164(e.de), t = (ctx.ahora || Date.now)(), s = await ctx.almacen.sesion(k);
    if (s?.t && t - Date.parse(s.t) < 60e3) return e.tipo + ': ya avisado';
    await ctx.almacen.guardarSesion(k, { t: new Date(t).toISOString() });
    await mandar({ id: 'solotexto-' + e.wamid, telefono: e.de, codigo: 'LIBRE', texto: SOLO_TEXTO[e.tipo] }, ctx, await ctx.motor(), abierto, true);
    return e.tipo + ': solo texto';
  }
  if (e.tipo === 'texto' && OLVIDO.test(e.inp?.txt || '')) return await recuperarClave(e, ctx, abierto);
  const mo = await ctx.motor();
  // Varios cargos con el mismo WhatsApp: se recuerda con cuál está trabajando. Un botón de un aviso es del cargo de ese aviso.
  const kCargo = 'cargo:' + e164(e.de);
  if ((mo as any).cargos?.(e.de) > 1) {
    const idB = String(e.inp?.id || ''); const mB = idB.startsWith('tpl:') ? mo.S.mensajes.find((x: any) => x.id === idB.slice(4, idB.lastIndexOf(':'))) : null;
    (mo as any).ponerCargo(e.de, mB?.para, (await ctx.almacen.sesion(kCargo))?.id);
  }
  const q = mo.quien(e.de);
  // Imagen para los flyers automáticos: diseño de fondo de Creativos, flyer propio o foto del orador que faltaba
  if (e.media?.tipo === 'foto' && e.media.id && ctx.flyer) {
    const t = await recibirImagen(e.de, () => bajarMedia(e.media!.id!, ctx.meta, ctx.fetch), mo as any, ctx.flyer, (ctx.ahora || Date.now)());
    if (t) { await mandar({ id: 'flyer-' + e.wamid, telefono: e.de, codigo: 'LIBRE', texto: t }, ctx, mo, abierto, true); return 'flyer'; }
  }
  // Foto para los flyers: si a la persona le falta (o pidió cambiarla), la foto que manda queda en su perfil
  if (e.media?.tipo === 'foto' && e.media.id && ctx.fotoPerfil) {
    const t = await ctx.fotoPerfil(e164(e.de), () => bajarMedia(e.media!.id!, ctx.meta, ctx.fetch));
    if (t) { await mandar({ id: 'foto-' + e.wamid, telefono: e.de, codigo: 'LIBRE', texto: t }, ctx, mo, abierto, true); return 'foto de perfil'; }
  }
  // Foto o PDF de alguien sin cargo: casi siempre es el comprobante de sus boletas
  if (!q && e.media?.id && ctx.comprobante) {
    const b = await bajarMedia(e.media.id, ctx.meta, ctx.fetch);
    const r = b ? await ctx.comprobante(e164(e.de), b.bytes, b.mime || e.media.mime).catch(err => { console.error('comprobante', (err as any)?.message || err); return null; }) : null;
    await enSerie(r ? respuestaComprobante(r) : ['No pude leer la imagen en este momento. Mándamela otra vez en unos minutos 🙏'], 'comp-' + e.wamid, e.de, ctx, mo, abierto, true);
    return 'comprobante: ' + (!r ? 'no se pudo leer' : r.error ? 'error' : !r.legible ? 'no legible' : r.repetido ? 'ya registrado' : 'leído');
  }
  const idG = String(e.inp?.id || '');
  if (!pase.ok && !q && !((ctx.ia || ctx.guia) && libre) && !(ctx.guia && (idG === 'menu' || idG.startsWith('g:')))) return 'ignorado: ' + pase.motivo;
  const ajPiloto = aj;
  aj = abierto;
  // ¿El asistente con IA acaba de preguntar algo? La respuesta corta («sí», «el martes») es para él, no para el menú
  const sesIA = (ctx.ia || ctx.guia) && q ? await ctx.almacen.sesion(q.conv) : null;
  const memIA = ctx.ia && libre && !sesIA?.flow ? await ctx.almacen.sesion('ia:' + String(e.de).replace(/\D/g, '')) : null;
  const ult = memIA?.historia?.[memIA.historia.length - 1];
  const preguntoIA = !!(ult && ult.r === 'assistant' && memIA.t && (ctx.ahora || Date.now)() - Date.parse(memIA.t) < 30 * 60e3
    && /\?/.test(String(ult.c).replace(/\n\n\[Acciones hechas[^\]]*\]\s*$/, '').trim().split('\n').pop() || ''));   // la última línea pregunta (aunque termine en emoji: «¿Lo programo así? ✅»)
  // Primero los botones y los pasos de lo que más se repite, sin IA. Si la guía no entiende (null), sigue el camino de siempre
  let aMotor = false;
  if (ctx.guia && (libre || idG === 'menu' || idG.startsWith('g:'))) {
    let g: Awaited<ReturnType<typeof guiar>> = null;
    try { g = await guiar(e164(e.de), { txt: libre, id: idG, rol: q?.rol, mesaId: q?.mesaId, cargos: q ? (mo as any).cargos?.(e.de) : 0, enPaso: preguntoIA || !!sesIA?.flow }, ctx.guia); }
    catch (err) { console.error('guia', (err as any)?.message || err); if (idG.startsWith('g:')) g = ['No pude hacerlo en este momento. Intenta de nuevo en unos minutos o escribe *menú*.']; }
    if (g === 'clave') return await recuperarClave(e, ctx, abierto);
    if (g === 'motor') aMotor = true;
    else if (g) {
      if (q && sesIA?.flow) await ctx.almacen.guardarSesion(q.conv, { ...sesIA, flow: null, paso: null, d: null });
      await enSerie(g, 'guia-' + e.wamid, e.de, ctx, mo, aj, true); return 'guia';
    }
  }
  // Texto libre que el motor no entiende (o de una persona registrada que el motor aún no ve): lo responde la IA
  if (ctx.ia && libre) {
    if (!q || preguntoIA || (mo as any).paraIA?.(e.de, libre, sesIA)) {
      let t: string | null = null;
      try { t = await ctx.ia(libre, e164(e.de)); } catch (err) { console.error('asistente-ia', (err as any)?.message || err); }
      if (t) {
        if (q && sesIA?.flow) await ctx.almacen.guardarSesion(q.conv, { ...sesIA, flow: null, paso: null, d: null });   // el paso que estaba abierto ya no aplica
        await mandar({ id: 'ia-' + e.wamid, telefono: e.de, codigo: 'LIBRE', texto: t }, ctx, mo, aj, true); return 'ia';
      }
    }
  }
  if (!q) {
    const k = 'anon:' + e164(e.de); const s = await ctx.almacen.sesion(k) || {}; const ahora = (ctx.ahora || Date.now)();
    // Ni los botones ni la IA supieron qué responder: se ofrece el menú (máximo 5 veces al día, por si es otro bot)
    if (ctx.guia) {
      const dia = new Date(ahora - 5 * 3600e3).toISOString().slice(0, 10), n = s.dia === dia ? s.n || 0 : 0;
      if (n >= 5) return 'desconocido (tope del menú)';
      await ctx.almacen.guardarSesion(k, { ...s, dia, n: n + 1 });
      await enSerie([menuVisitante('No te entendí bien 🙏')], 'anon-' + e.wamid, e.de, ctx, mo, aj, true); return 'desconocido: menú';
    }
    if (s.avisado && ahora - Date.parse(s.avisado) < 24 * 3600e3) return 'desconocido (ya avisado)';
    await ctx.almacen.guardarSesion(k, { avisado: new Date(ahora).toISOString() });
    await mandar({ id: 'anon-' + e.wamid, telefono: e.de, codigo: 'LIBRE', texto: DESCONOCIDO }, ctx, mo, aj);
    return 'desconocido';
  }
  const ses = await ctx.almacen.sesion(q.conv);
  const id = aMotor ? 'menu' : idG;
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
  if (id.startsWith('cargo:')) await ctx.almacen.guardarSesion(kCargo, { id: id.slice(6) });
  // Fuera del piloto: sale la respuesta a quien escribió; a los demás, solo si están en la lista del piloto
  await despachar(r?.salientes || [], ctx, mo, pase.ok ? aj : { ...ajPiloto, solo_numeros: [...(ajPiloto?.solo_numeros || []), e164(e.de)] });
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
  const apagado = avisoApagado(m, plantillas);
  if (apagado) { if (await ctx.almacen.envioNuevo(m.id, to, apagado)) await ctx.almacen.envioListo(m.id, null, 'apagado: ' + apagado); return 'omitidos'; }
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
    // Flyers de los eventos semanales que ya tienen orador con foto (el motor los manda a aprobar en esta misma vuelta)
    if (ctx.flyer) { try { await flyersPendientes(mo as any, ctx.flyer, (ctx.ahora || Date.now)()); } catch (err) { console.error('flyers', err); } }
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
    confirmarRegistro: async (codigo: string, tel: string) => ok(await sb.rpc('registro_confirmar', { p_codigo: codigo, p_tel: tel })),
    ciudadZona: async (tel: string, ciudad: string) => ok(await sb.rpc('registro_ciudad', { p_tel: tel, p_ciudad: ciudad })),
    usuariosPorTelefono: async (tel: string) => ok(await sb.rpc('usuario_por_telefono', { tel })) || [],
    linkRecuperacion: async (email: string, volver: string) => {
      const { data, error } = await sb.auth.admin.generateLink({ type: 'recovery', email, options: { redirectTo: volver } });
      if (error) { console.error('linkRecuperacion', error.message); return null; }
      // No se manda action_link: la vista previa de WhatsApp lo abre y gasta el token antes que la persona.
      // El token va después del # del portal, que lo usa solo al guardar la contraseña nueva (linkClave28 en src27.html).
      const t = data?.properties?.hashed_token;
      if (!t) return null;
      const u = new URL(volver); u.hash = 'clave=' + t;
      return u.toString();
    },
    subirMedia: async (ruta: string, bytes: Uint8Array, mime: string) => {
      ok(await sb.storage.from('mesa').upload(ruta, bytes, { contentType: mime || 'application/octet-stream', upsert: true }));
      const d = ok(await sb.storage.from('mesa').createSignedUrl(ruta, 365 * 24 * 3600));
      return d.signedUrl;
    },
  };
}
