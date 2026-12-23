// Envío individual de la boletería: cada persona recibe su propia entrada con QR por WhatsApp y por correo.
// La base decide a quién y qué (bol_envios_tomar); aquí solo se arma el mensaje y se entrega.
// Sin dependencias: corre igual en Deno (Supabase) y en Node (pruebas). Ver docs/boleteria.md.
import { GRAPH, e164, enviar } from '../_compartido/meta.ts';

export type Envio = { id: string; clave: string; tipo: 'entrada' | 'recordatorio' | 'pago'; canal: 'correo' | 'whatsapp'; destino: string; nombre: string; evento: string; inicio: string | null; dias: number; lugar: string | null; arte: string | null; enlace: string | null; qr: string | null; cantidad: number | null };
export type Ctx = {
  tomar(canales: string[], solo: string[], max: number): Promise<Envio[]>;
  listo(id: string, r: { ref?: string; error?: string; despues?: boolean }): Promise<void>;
  registrarWa(e: Envio, wamid: string, plantilla: string): Promise<void>; // wa_envios: ahí llega el estado de entrega de Meta
  ajustesWa(): Promise<any>;               // ajustes.whatsapp: el mismo interruptor y lista de piloto del asistente
  png(qr: string): Promise<Uint8Array>;
  correo?: { clave: string; de: string; responder?: string };
  wa?: { token: string; phoneId: string };
  fetch: (u: string, i?: any) => Promise<Response>;
  app: string;                              // dirección pública, terminada en /
  pausa?: (ms: number) => Promise<void>;
};

const esc = (s: any) => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const linea = (s: any) => String(s ?? '').replace(/\s+/g, ' ').trim();
const primer = (n: string) => linea(n).split(' ')[0].toLowerCase().replace(/^\p{L}/u, c => c.toUpperCase());

// «16 y 17 de enero de 2027». A las 12:00 AM exactas la hora está por anunciar (igual que en la página)
export function fechas(e: { inicio: string | null; dias: number }): string {
  if (!e.inicio) return 'Fecha por anunciar';
  const f = (d: number, o: any) => new Date(d).toLocaleDateString('es-CO', { timeZone: 'America/Bogota', ...o });
  const a = Date.parse(e.inicio), n = e.dias || 1, fin = a + (n - 1) * 864e5, larga = { day: 'numeric', month: 'long', year: 'numeric' };
  const mismoMes = f(a, { month: 'long' }) === f(fin, { month: 'long' });
  const t = n < 2 ? f(a, { weekday: 'long', ...larga }) : `${f(a, mismoMes ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} ${n === 2 ? 'y' : 'al'} ${f(fin, larga)}`;
  const min = Math.floor(a / 6e4 + 1440 - 300) % 1440;
  if (!min) return t;
  const h = Math.floor(min / 60), m = min % 60;
  return `${t}, ${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
export const enlaceDe = (e: Envio, app: string) => `${app}boletas#${e.tipo === 'pago' ? 'mis' : 'entrada/' + e.enlace}`;

const textos = (e: Envio) => {
  const dias = e.dias > 1 ? 'El mismo QR sirve los ' + e.dias + ' días, una vez cada día.' : 'Sirve una sola vez.';
  if (e.tipo === 'pago') return { asunto: `Tu pago de ${linea(e.evento)} está confirmado`, titulo: 'Tu pago está confirmado', cuerpo: `Tienes ${e.cantidad} ${e.cantidad === 1 ? 'entrada' : 'entradas'} para ${linea(e.evento)}. Entra con tu celular y tu clave para revisar los nombres. Cada persona recibe su propia entrada y puede llegar por su cuenta.`, boton: 'Ver mis entradas' };
  const cuerpo = `Esta entrada es solo tuya: muéstrala al llegar, no necesitas ir con quien la compró. ${dias} En la puerta te preguntan los últimos 4 números de tu celular. No compartas el QR.`;
  return e.tipo === 'entrada' ? { asunto: `Tu entrada para ${linea(e.evento)}`, titulo: 'Tu entrada está lista', cuerpo, boton: 'Abrir mi entrada' }
    : { asunto: `Mañana: ${linea(e.evento)}. Aquí está tu entrada`, titulo: 'Nos vemos mañana', cuerpo, boton: 'Abrir mi entrada' };
};

export function correoHTML(e: Envio, app: string, cid = 'cid:qr'): { asunto: string; html: string; text: string } {
  const t = textos(e), url = enlaceDe(e, app), lug = linea(e.lugar) || 'Lugar por anunciar';
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(t.asunto)}</title></head><body style="margin:0;background:#060504;font-family:Inter,Arial,sans-serif;color:#f8f3e8">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#060504"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#14110b" style="max-width:520px;border:1px solid #8a6b2e;border-radius:20px;overflow:hidden">
${e.arte ? `<tr><td><img src="${esc(app + e.arte)}" width="520" alt="${esc(e.evento)}" style="display:block;width:100%;height:auto"></td></tr>` : ''}
<tr><td align="center" style="padding:28px 24px 8px"><h1 style="margin:0 0 6px;font-size:26px;line-height:1.2;color:#f0c96f">${esc(t.titulo)}</h1><p style="margin:0;font-size:18px"><b>${esc(e.nombre)}</b></p></td></tr>
<tr><td align="center" style="padding:8px 24px;font-size:16px;line-height:1.5;color:#d9cfb8">${esc(linea(e.evento))}<br>${esc(fechas(e))}<br>${esc(lug)}</td></tr>
${e.qr && e.tipo !== 'pago' ? `<tr><td align="center" style="padding:16px 24px"><img src="${esc(cid)}" width="240" height="240" alt="QR de ingreso de ${esc(e.nombre)}" style="display:block;background:#fff;padding:12px;border-radius:14px"></td></tr>` : ''}
<tr><td align="center" style="padding:8px 28px 20px;font-size:16px;line-height:1.5">${esc(t.cuerpo)}</td></tr>
<tr><td align="center" style="padding:0 24px 30px"><a href="${esc(url)}" style="display:inline-block;background:#e3b04b;color:#1c1302;font-weight:bold;font-size:17px;text-decoration:none;padding:15px 28px;border-radius:12px">${esc(t.boton)}</a></td></tr>
</table><p style="margin:18px 0 0;font-size:13px;color:#a99f88">Leadership Americas</p></td></tr></table></body></html>`;
  return { asunto: t.asunto, html, text: `${t.titulo}\n\n${e.nombre}\n${linea(e.evento)}\n${fechas(e)}\n${lug}\n\n${t.cuerpo}\n\n${t.boton}: ${url}` };
}

// Plantillas que hay que crear en Meta (categoría Utilidad, idioma es_CO). boleta_entrada y boleta_recordatorio llevan encabezado de imagen: el QR.
export const PLANTILLAS = {
  entrada: { nombre: 'boleta_entrada', cuerpo: 'Hola {{1}}. Esta es tu entrada para {{2}}: {{3}}, {{4}}. Es solo tuya, muestra este QR al llegar. Te preguntan los últimos 4 números de tu celular.', boton: 'Abrir mi entrada' },
  recordatorio: { nombre: 'boleta_recordatorio', cuerpo: 'Hola {{1}}. Mañana es {{2}}: {{3}}, {{4}}. Muestra este QR al llegar. Te preguntan los últimos 4 números de tu celular.', boton: 'Abrir mi entrada' },
  pago: { nombre: 'boleta_pago', cuerpo: 'Hola {{1}}. Confirmamos tu pago para {{2}}. Entradas: {{3}}. Entra con tu celular y tu clave para revisar los nombres.', boton: 'Ver mis entradas' },
};
export const variablesWa = (e: Envio) => e.tipo === 'pago' ? [primer(e.nombre), linea(e.evento), String(e.cantidad)] : [primer(e.nombre), linea(e.evento), fechas(e), linea(e.lugar) || 'lugar por anunciar'];
export function cuerpoWa(e: Envio, imagen?: string) {
  const c: any[] = [];
  if (imagen) c.push({ type: 'header', parameters: [{ type: 'image', image: { id: imagen } }] });
  c.push({ type: 'body', parameters: variablesWa(e).map(text => ({ type: 'text', text })) });
  // El botón de la entrada termina en {{1}}; el del pago es una dirección fija
  if (e.tipo !== 'pago') c.push({ type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: e.enlace }] });
  return { messaging_product: 'whatsapp', recipient_type: 'individual', to: e164(e.destino), type: 'template', template: { name: PLANTILLAS[e.tipo].nombre, language: { code: 'es_CO' }, components: c } };
}

const b64 = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
type Res = { ref?: string; error?: string; despues?: boolean };

async function porCorreo(e: Envio, ctx: Ctx): Promise<Res> {
  const m = correoHTML(e, ctx.app), qr = e.qr && e.tipo !== 'pago' ? await ctx.png(e.qr) : null;
  const r = await ctx.fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${ctx.correo!.clave}`, 'Content-Type': 'application/json', 'Idempotency-Key': e.clave },
    body: JSON.stringify({ from: ctx.correo!.de, to: [e.destino], subject: m.asunto, html: m.html, text: m.text, ...(ctx.correo!.responder ? { reply_to: ctx.correo!.responder } : {}), ...(qr ? { attachments: [{ filename: 'entrada-qr.png', content: b64(qr), content_id: 'qr' }] } : {}) }),
  });
  const j: any = await r.json().catch(() => ({}));
  return r.ok ? { ref: String(j.id || '') } : { error: `${r.status} ${j.message || ''}`.trim().slice(0, 300), despues: r.status === 429 };
}
async function porWhatsApp(e: Envio, ctx: Ctx): Promise<Res> {
  let imagen: string | undefined;
  if (e.tipo !== 'pago') {
    const f = new FormData(); f.set('messaging_product', 'whatsapp'); f.set('type', 'image/png'); f.set('file', new Blob([await ctx.png(e.qr!) as any], { type: 'image/png' }), 'entrada-qr.png');
    const r = await ctx.fetch(`${GRAPH}/${ctx.wa!.phoneId}/media`, { method: 'POST', headers: { Authorization: `Bearer ${ctx.wa!.token}` }, body: f });
    const j: any = await r.json().catch(() => ({}));
    if (!r.ok || !j.id) return { error: `${r.status} ${j?.error?.message || 'no subió el QR'}`.slice(0, 300), despues: r.status === 429 };
    imagen = j.id;
  }
  const r = await enviar(cuerpoWa(e, imagen), ctx.wa!, ctx.fetch);
  if (r.error) return { error: r.error.slice(0, 300), despues: r.error.startsWith('429') };
  await ctx.registrarWa(e, r.wamid || '', PLANTILLAS[e.tipo].nombre);
  return { ref: r.wamid };
}

// Una tanda. La llama pg_cron cada minuto; sin credenciales o con el evento apagado no sale nada.
export async function repartir(ctx: Ctx, max = 40) {
  const n = { enviados: 0, errores: 0, espera: 0 }, aj = ctx.wa?.token && ctx.wa.phoneId ? await ctx.ajustesWa() : null;
  const canales = [...(ctx.correo?.clave && ctx.correo.de ? ['correo'] : []), ...(aj?.envio_real === true ? ['whatsapp'] : [])];
  if (!canales.length) return { omitido: 'ningún canal encendido' };
  const lleno = new Set<string>();   // el proveedor pidió esperar: lo que falta de ese canal queda para después
  for (const e of await ctx.tomar(canales, (aj?.solo_numeros || []).map(e164).filter(Boolean), max)) {
    if (lleno.has(e.canal)) { await ctx.listo(e.id, { error: 'en espera', despues: true }); n.espera++; continue; }
    let r: Res; try { r = await (e.canal === 'correo' ? porCorreo : porWhatsApp)(e, ctx); } catch (x) { r = { error: String((x as any)?.message || x).slice(0, 300) }; }
    await ctx.listo(e.id, r);
    if (r.despues) { lleno.add(e.canal); n.espera++; } else if (r.error) n.errores++; else n.enviados++;
    await ctx.pausa?.(150);
  }
  return n;
}
