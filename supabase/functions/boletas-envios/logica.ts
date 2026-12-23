// Envío individual de la boletería: cada persona recibe su propia entrada con QR por correo.
// La base decide a quién y qué (bol_envios_tomar); aquí solo se arma el mensaje y se entrega.
// Sin dependencias: corre igual en Deno (Supabase) y en Node (pruebas). Ver docs/boleteria.md.
export type Envio = { id: string; clave: string; tipo: 'entrada' | 'recordatorio' | 'pago'; destino: string; nombre: string; evento: string; inicio: string | null; dias: number; lugar: string | null; arte: string | null; enlace: string | null; qr: string | null; cantidad: number | null };
export type Ctx = {
  tomar(max: number): Promise<Envio[]>;
  listo(id: string, r: { ref?: string; error?: string; despues?: boolean }): Promise<void>;
  png(qr: string): Promise<Uint8Array>;
  correo?: { clave: string; de: string; responder?: string };
  fetch: (u: string, i?: any) => Promise<Response>;
  app: string;                              // dirección pública, terminada en /
  pausa?: (ms: number) => Promise<void>;
};

const esc = (s: any) => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const linea = (s: any) => String(s ?? '').replace(/\s+/g, ' ').trim();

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
  if (e.tipo === 'pago') return { asunto: `Tu pago de ${linea(e.evento)} está confirmado`, titulo: 'Tu pago está confirmado', cuerpo: `Tienes ${e.cantidad} ${e.cantidad === 1 ? 'entrada' : 'entradas'} para ${linea(e.evento)}. Entra con tu correo y tu clave para revisar los nombres. Cada persona recibe su propia entrada y puede llegar por su cuenta.`, boton: 'Ver mis entradas' };
  const cuerpo = `Esta entrada es solo tuya: muéstrala al llegar, no necesitas ir con quien la compró. ${dias} En la puerta te preguntan tu correo. No compartas el QR.`;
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
// Una tanda. La llama pg_cron cada minuto; sin credenciales o con el evento apagado no sale nada.
export async function repartir(ctx: Ctx, max = 40) {
  const n = { enviados: 0, errores: 0, espera: 0 };
  if (!ctx.correo?.clave || !ctx.correo.de) return { omitido: 'el correo no está configurado' };
  let lleno = false;   // el proveedor pidió esperar: lo que falta queda para después
  for (const e of await ctx.tomar(max)) {
    if (lleno) { await ctx.listo(e.id, { error: 'en espera', despues: true }); n.espera++; continue; }
    let r: Res; try { r = await porCorreo(e, ctx); } catch (x) { r = { error: String((x as any)?.message || x).slice(0, 300) }; }
    await ctx.listo(e.id, r);
    if (r.despues) { lleno = true; n.espera++; } else if (r.error) n.errores++; else n.enviados++;
    await ctx.pausa?.(150);
  }
  return n;
}
