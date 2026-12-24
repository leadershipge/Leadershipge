// Lee el archivo de control de Google (solo lectura) y entrega pagos y asistentes a la base. La base decide qué es nuevo
// y qué pedidos se confirman. Sin dependencias: corre igual en Deno (Supabase) y en Node (pruebas). Ver docs/boleteria.md.
export type Cuenta = { client_email: string; private_key: string };
type Fetch = (u: string, i?: any) => Promise<Response>;
export type Ctx = {
  hojas(): Promise<{ id: string; hoja: string }[]>;
  leida(evento: string, pagos: any[], asistentes: any[], error: string | null): Promise<any>;
  cuenta: Cuenta; fetch: Fetch; ahora?: () => number;
};

const limpio = (s: any) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const digitos = (s: any) => String(s ?? '').replace(/\D/g, '');
const b64u = (b: Uint8Array | string) => btoa(typeof b === 'string' ? unescape(encodeURIComponent(b)) : String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// Los títulos no siempre están en la primera fila: se buscan por nombre, así mover columnas no daña la lectura
function titulos(v: any[][], ...n: string[]) {
  const i = v.findIndex(r => n.every(x => r.some(c => limpio(c).startsWith(x)))); if (i < 0) return null;
  const h = v[i].map(limpio); return { filas: v.slice(i + 1).map(r => r.map(c => String(c ?? ''))), col: (x: string) => h.findIndex(c => c.startsWith(x)) };
}
// Si la celda pierde el formato de fecha, Google entrega el número de días desde 1899 («46380,59028»)
const fechaHoja = (x: any) => {
  const t = String(x || '').trim(), n = /^\d{5}([.,]\d+)?$/.test(t) && new Date(Math.round((+t.replace(',', '.') - 25569) * 1440) * 6e4).toISOString();
  return n ? [n, n.slice(8, 10), n.slice(5, 7), n.slice(0, 4), n.slice(11, 13), n.slice(14, 16)] : /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})/.exec(t);
};
// Las mismas reglas de leerPagos y leerAsistentes de public/boletas.html (la prueba compara las dos)
export function pagosDe(v: any[][]): { pagos: any[]; malas: string[] } | null {
  const f = titulos(v, 'fecha del pago', 'pagador', 'id del correo'); if (!f) return null;
  const [p, m, d, i, g, e] = ['pagador', 'monto', 'fecha del pago', 'id del correo', 'grupo de compra', 'estado del aviso'].map(f.col); const pagos: any[] = [], malas: string[] = [];
  for (const r of f.filas) {
    if (!r[p]?.trim() || /prueba/i.test(r[e] || '')) continue;
    const a = fechaHoja(r[d]), monto = +digitos((r[m] || '').replace(/,\d{1,2}$/, '')), id = (r[i] || '').trim();
    if (!a || !monto || !id) { malas.push(r[p].trim()); continue; }
    const z = (x: string) => x.padStart(2, '0'); pagos.push({ id, pagador: r[p].trim(), monto, fecha: `${a[3]}-${z(a[2])}-${z(a[1])} ${z(a[4])}:${a[5]}`, grupo: (r[g] || '').trim() || r[p].trim() });
  }
  return { pagos, malas };
}
export function asistentesDe(v: any[][]): any[] | null {
  const f = titulos(v, 'nombre asistente', 'pagador segun banco'); if (!f) return null;
  const [n, p, c, i, l] = ['nombre asistente', 'pagador segun banco', 'ciudad', 'id(s) avisos', 'linea de auspicio'].map(f.col);
  return f.filas.filter(r => r[n]?.trim() && !/pendiente|por asignar/i.test(r[n])).map(r => ({ nombre: r[n].trim(), pagador: (r[p] || '').trim(), ciudad: (r[c] || '').trim(), linea: (r[l] || '').trim(), pago: ((r[i] || '').match(/[0-9a-z]{8,}/i) || [''])[0] }));
}

// Permiso de una hora para leer hojas, firmado con la cuenta de servicio
export async function permiso(c: Cuenta, f: Fetch, ahora: number): Promise<string> {
  const s = Math.floor(ahora / 1000), cuerpo = `${b64u('{"alg":"RS256","typ":"JWT"}')}.${b64u(JSON.stringify({ iss: c.client_email, scope: 'https://www.googleapis.com/auth/spreadsheets.readonly', aud: 'https://oauth2.googleapis.com/token', iat: s, exp: s + 3600 }))}`;
  const der = Uint8Array.from(atob(c.private_key.replace(/-----[^-]+-----|\s/g, '')), x => x.charCodeAt(0));
  const k = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const firma = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k, new TextEncoder().encode(cuerpo)));
  const r = await f('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${cuerpo}.${b64u(firma)}` }).toString() });
  const j: any = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Error(`Google no dio permiso: ${r.status} ${j.error || ''}`.trim());
  return j.access_token;
}
async function valores(hoja: string, token: string, f: Fetch): Promise<any[][][]> {
  const q = ['Pagos', 'Asistentes y ciudades'].map(x => 'ranges=' + encodeURIComponent(`'${x}'`)).join('&');
  const r = await f(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(hoja)}/values:batchGet?${q}&valueRenderOption=FORMATTED_VALUE`, { headers: { Authorization: `Bearer ${token}` } });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(r.status === 403 || r.status === 404 ? 'No tenemos permiso para leer el archivo de control, o ya no existe.' : r.status === 400 ? 'Cambió el nombre de la hoja «Pagos» o «Asistentes y ciudades».' : `Google respondió ${r.status}.`);
  return (j.valueRanges || []).map((x: any) => x.values || []);
}

// La llama pg_cron cada minuto. Si algo no cuadra no carga nada de ese evento y deja el motivo en el panel.
export async function leer(ctx: Ctx) {
  const hojas = await ctx.hojas(); if (!hojas.length) return { omitido: 'ningún evento con archivo' };
  const out: Record<string, any> = {}; let token = '';
  for (const h of hojas) {
    try {
      token ||= await permiso(ctx.cuenta, ctx.fetch, (ctx.ahora || Date.now)());
      const [vp, va] = await valores(h.hoja, token, ctx.fetch), p = pagosDe(vp || []), a = asistentesDe(va || []);
      if (!p) throw new Error('Cambiaron los títulos de la hoja «Pagos».');
      if (!a) throw new Error('Cambiaron los títulos de la hoja «Asistentes y ciudades».');
      if (!p.pagos.length) throw new Error('La hoja «Pagos» llegó vacía.');
      out[h.id] = await ctx.leida(h.id, p.pagos, a, p.malas.length ? `Sin fecha, valor o ID: ${p.malas.join(', ').slice(0, 300)}.` : null);
    } catch (e) { const m = String((e as any)?.message || e).slice(0, 300); out[h.id] = { error: m }; await ctx.leida(h.id, [], [], m); }
  }
  return out;
}
