// WhatsApp Cloud API (Meta): firma del webhook, lectura de lo que llega y armado de lo que sale.
// Sin dependencias: corre igual en Deno (Supabase) y en Node (pruebas). Ver docs/whatsapp-real.md.

export const GRAPH = 'https://graph.facebook.com/v21.0';
// Límites reales de los mensajes interactivos (los mismos de LIM27 en el portal)
export const LIM = { bts: 3, btT: 20, filas: 10, filaT: 24, filaD: 72, listaBt: 20, secT: 24, cuerpo: 1024, texto: 4096, id: 200 };

const cut = (s: any, n: number) => { s = String(s ?? ''); return s.length <= n ? s : s.slice(0, n - 1).trimEnd() + '…'; };
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

// Meta firma cada POST con X-Hub-Signature-256: sha256=<HMAC del cuerpo con el App Secret>
export async function firmaMeta(secreto: string, firma: string | null, cuerpo: string): Promise<boolean> {
  if (!secreto || !firma || !firma.startsWith('sha256=')) return false;
  const llave = await crypto.subtle.importKey('raw', new TextEncoder().encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const esperada = hex(await crypto.subtle.sign('HMAC', llave, new TextEncoder().encode(cuerpo)));
  const dada = firma.slice(7).toLowerCase();
  if (dada.length !== esperada.length) return false;
  let d = 0; for (let i = 0; i < dada.length; i++) d |= dada.charCodeAt(i) ^ esperada.charCodeAt(i);
  return d === 0;
}

// Alta del webhook en Meta: GET ?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...
export function verificacion(params: URLSearchParams, tokenVerificacion: string): { status: number; body: string } {
  if (tokenVerificacion && params.get('hub.mode') === 'subscribe' && params.get('hub.verify_token') === tokenVerificacion)
    return { status: 200, body: params.get('hub.challenge') || '' };
  return { status: 403, body: 'No autorizado' };
}

// Número en formato de WhatsApp (solo dígitos, con indicativo). Un celular colombiano de 10 dígitos recibe el 57.
export function e164(tel: any): string {
  const d = String(tel || '').replace(/\D/g, '');
  if (d.length === 10 && d.startsWith('3')) return '57' + d;
  return d.length >= 8 && d.length <= 15 ? d : '';
}

export type Entrante = { wamid: string; de: string; nombre: string; cuando: string; tipo: string; inp: any; media?: { id: string; mime: string; nombre: string; tipo: 'foto' | 'doc' | 'video' } };
export type Estado = { wamid: string; estado: string; cuando: string; error: string };

// Lee el cuerpo del webhook: mensajes entrantes (texto, botón, lista, botón de plantilla, foto, video, documento) y estados de entrega.
export function leerWebhook(p: any): { mensajes: Entrante[]; estados: Estado[] } {
  const mensajes: Entrante[] = [], estados: Estado[] = [];
  for (const en of p?.entry || []) for (const ch of en?.changes || []) {
    const v = ch?.value || {};
    const nombres: Record<string, string> = {};
    for (const c of v.contacts || []) nombres[c.wa_id] = c.profile?.name || '';
    for (const m of v.messages || []) {
      const base = { wamid: String(m.id || ''), de: String(m.from || ''), nombre: nombres[m.from] || '', cuando: new Date(Number(m.timestamp || 0) * 1000 || Date.now()).toISOString() };
      if (!base.wamid || !base.de) continue;
      if (m.type === 'text') mensajes.push({ ...base, tipo: 'texto', inp: { txt: String(m.text?.body || '').trim().slice(0, 300) } });
      else if (m.type === 'interactive' && m.interactive?.type === 'button_reply') mensajes.push({ ...base, tipo: 'boton', inp: { id: m.interactive.button_reply.id, lbl: m.interactive.button_reply.title } });
      else if (m.type === 'interactive' && m.interactive?.type === 'list_reply') mensajes.push({ ...base, tipo: 'lista', inp: { id: m.interactive.list_reply.id, lbl: m.interactive.list_reply.title } });
      else if (m.type === 'button') mensajes.push({ ...base, tipo: 'plantilla', inp: { id: String(m.button?.payload || ''), lbl: String(m.button?.text || '') } });
      else if (m.type === 'image' || m.type === 'video' || m.type === 'document') {
        const x = m[m.type] || {};
        const tipo = m.type === 'image' ? 'foto' : m.type === 'video' || /^video\//.test(x.mime_type || '') ? 'video' : 'doc';
        mensajes.push({ ...base, tipo, inp: { caption: String(x.caption || '').slice(0, 300) }, media: { id: String(x.id || ''), mime: String(x.mime_type || ''), nombre: String(x.filename || (tipo === 'foto' ? 'foto.jpg' : tipo === 'video' ? 'video.mp4' : 'documento')), tipo } });
      } else mensajes.push({ ...base, tipo: 'otro', inp: { txt: '' } });
    }
    for (const s of v.statuses || []) estados.push({ wamid: String(s.id || ''), estado: String(s.status || ''), cuando: new Date(Number(s.timestamp || 0) * 1000 || Date.now()).toISOString(), error: (s.errors || []).map((e: any) => `${e.code} ${e.title || e.message || ''}`.trim()).join('; ') });
  }
  return { mensajes, estados };
}

// ---------- salida ----------
// Plantillas aprobadas: [nombre en Meta, código interno, categoría, cuerpo con {{n}}, ejemplo, botones, cuándo]
export type Plantilla = [string, string, string, string, string[], string[], string];

const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Los saltos de línea (y las viñetas) se vuelven « · »: Meta no acepta saltos de línea dentro de una variable
const parte = (s: string) => String(s || '').replace(/\r/g, '').replace(/[ \t]*\n+[ \t]*(?:[•·][ \t]*)?/g, ' · ').replace(/[ \t]{2,}/g, ' ');
const plano = (s: string) => parte(s).trim();
// El portal guarda el texto ya armado. Se sacan los valores de {{n}} comparándolo con el cuerpo aprobado por Meta.
export function variables(cuerpo: string, texto: string): string[] | null {
  const partes = cuerpo.split(/\{\{(\d+)\}\}/);
  let re = '^'; const orden: number[] = [];
  for (let i = 0; i < partes.length; i++) { if (i % 2) { re += '(.+?)'; orden.push(+partes[i]); } else re += escRe(parte(partes[i])); }
  const m = new RegExp(re + '$', 's').exec(plano(texto));
  if (!m) return null;
  const v: string[] = []; orden.forEach((n, i) => { v[n - 1] = m[i + 1].trim(); });
  return v.every(Boolean) ? v : null; // Meta no acepta variables vacías
}
// Avisos que se decidieron no enviar por WhatsApp (repetidos, informativos o que ya están en el portal o el correo).
// Siguen apareciendo en el portal; solo no salen al celular. El semáforo diario sale solo si hay algo atrasado (🔴).
export const PLANTILLAS_APAGADAS = new Set([
  'la_lanzamiento_aviso', 'la_lanzamiento_copia', 'la_sala_resumen', 'la_dia_bloque', 'la_informe_evento',
  'la_encuesta', 'la_entrega_orador', 'la_entrega_orador_chat', 'la_tarea_atraso_capitan',
]);
export function avisoApagado(m: any, plantillas: Plantilla[]): string | null {
  if (!m?.codigo || m.codigo === 'LIBRE') return null;
  const hit = plantillaDe(m, plantillas);
  if (!hit) return null;
  const n = hit.p[0];
  if (PLANTILLAS_APAGADAS.has(n)) return n;
  if (n === 'la_semaforo_diario' && !String(m.texto || '').includes('🔴')) return n;
  return null;
}

// Primera plantilla del catálogo con ese código cuyo cuerpo cuadra con el texto
export function plantillaDe(m: any, plantillas: Plantilla[]): { p: Plantilla; v: string[] } | null {
  for (const p of plantillas) if (p[1] === m.codigo) { const v = variables(p[3], m.texto); if (v) return { p, v }; }
  return null;
}

const url = (u: any) => /^https:\/\//.test(u || '');
const absoluta = (url: string, app: string) => !url ? '' : /^https?:\/\//.test(url) ? url : url.startsWith('#') ? app.replace(/\/?$/, '/') + url : '';

const plantillaCuerpo = (base: any, P: Plantilla, v: string[], m: any) => {
  const comps: any[] = [];
  if (v.length) comps.push({ type: 'body', parameters: v.map(t => ({ type: 'text', text: t })) });
  const bots: any[] = m.botones || [];
  P[5].forEach((b, i) => {
    if (!b.startsWith('QR:')) return;
    const t = b.slice(3);
    const j = P[1] === 'AVISO' ? -2 : bots.findIndex(x => x && !x.url && x.t === t);
    // tpl:<mensaje>:<botón> hace la acción del botón; ver:<mensaje> manda el texto completo; txt: se trata como si lo escribiera
    const payload = j === -2 ? `ver:${m.id}` : j >= 0 ? `tpl:${m.id}:${j}` : `txt:${t}`;
    comps.push({ type: 'button', sub_type: 'quick_reply', index: String(i), parameters: [{ type: 'payload', payload: cut(payload, 256) }] });
  });
  return { ...base, type: 'template', template: { name: P[0], language: { code: 'es_CO' }, components: comps } };
};
const primerNombre = (n: any) => String(n || '').replace(/^(diamante( ejecutivo| premier| royal)?|platino|oro)\s+/i, '').split(/[\s·]/)[0] || 'equipo';

// Un mensaje del portal (colección «mensajes», dir 'out') → cuerpo para POST /{phone-id}/messages.
//  · ventana = la persona escribió en las últimas 24 h: va como mensaje normal (texto, botones o lista), gratis.
//  · fuera de la ventana: plantilla aprobada; si el texto no cuadra con ninguna, la plantilla de respaldo
//    «la_mensaje_nuevo» (al tocar «Ver mensaje» llega el texto completo).
// Devuelve { error } si no se puede enviar (sin número, sin plantilla…).
export function aGraph(m: any, o: { plantillas: Plantilla[]; app: string; ventana?: boolean; evento?: string }): { cuerpo?: any; error?: string; plantilla?: string } {
  const to = e164(m.telefono);
  if (!to) return { error: 'sin_telefono' };
  const base = { messaging_product: 'whatsapp', recipient_type: 'individual', to };
  if (!o.ventana) {
    const hit = m.codigo && m.codigo !== 'LIBRE' ? plantillaDe(m, o.plantillas) : null;
    if (hit) return { cuerpo: plantillaCuerpo(base, hit.p, hit.v, m), plantilla: hit.p[0] };
    const av = o.plantillas.find(p => p[1] === 'AVISO');
    if (!av) return { error: 'fuera_de_ventana_sin_plantilla ' + (m.codigo || '') };
    return { cuerpo: plantillaCuerpo(base, av, [primerNombre(m.paraNombre), cut(o.evento || 'tu mesa', 60)], m), plantilla: av[0] };
  }
  let texto = String(m.texto || '');
  const it = m.i27;
  // Enlaces: WhatsApp no mezcla botones de respuesta con botones de enlace; van escritos al final del texto
  const enlaces: string[] = [];
  let resp: { id: string; t: string }[] = [];
  if (it && it.tipo === 'botones') for (const b of it.bts || []) { if (b.url) { const u = absoluta(b.url, o.app); if (u) enlaces.push(`${b.t}: ${u}`); } else resp.push({ id: String(b.id), t: b.t }); }
  else if (!it) (m.botones || []).forEach((b: any, i: number) => { if (b.url) { const u = absoluta(b.url, o.app); if (u) enlaces.push(`${b.t}: ${u}`); } else resp.push({ id: `tpl:${m.id}:${i}`, t: b.t }); });
  if (enlaces.length) texto += '\n\n' + enlaces.join('\n');
  if (it && it.tipo === 'lista') {
    const secs = (it.secs || []).map((s: any) => ({ title: cut(s.t || 'Opciones', LIM.secT), rows: (s.filas || []).map((f: any) => ({ id: cut(f.id, LIM.id), title: cut(f.t, LIM.filaT), ...(f.d ? { description: cut(f.d, LIM.filaD) } : {}) })) })).filter((s: any) => s.rows.length);
    let n = 0; for (const s of secs) { s.rows = s.rows.slice(0, Math.max(0, LIM.filas - n)); n += s.rows.length; }
    const sections = secs.filter((s: any) => s.rows.length);
    if (sections.length) return { cuerpo: { ...base, type: 'interactive', interactive: { type: 'list', body: { text: cut(texto, LIM.cuerpo) }, action: { button: cut(it.boton || 'Ver opciones', LIM.listaBt), sections } } } };
  }
  resp = resp.slice(0, LIM.bts);
  if (resp.length) return { cuerpo: { ...base, type: 'interactive', interactive: { type: 'button', ...(url(m.video) ? { header: { type: 'video', video: { link: m.video } } } : url(m.imagen) ? { header: { type: 'image', image: { link: m.imagen } } } : {}), body: { text: cut(texto, LIM.cuerpo) }, action: { buttons: resp.map(b => ({ type: 'reply', reply: { id: cut(b.id, LIM.id), title: cut(b.t, LIM.btT) } })) } } } };
  // Video o imagen sin botones: va el archivo con el texto al pie
  if (url(m.video)) return { cuerpo: { ...base, type: 'video', video: { link: m.video, caption: cut(texto, LIM.cuerpo) } } };
  if (url(m.imagen) && m.codigo === 'LIBRE') return { cuerpo: { ...base, type: 'image', image: { link: m.imagen, caption: cut(texto, LIM.cuerpo) } } };
  if (!texto.trim()) return { error: 'vacio' };
  return { cuerpo: { ...base, type: 'text', text: { body: cut(texto, LIM.texto), preview_url: /https?:\/\//.test(texto) } } };
}

type Fetch = (url: string, init?: any) => Promise<Response>;
// Envía y devuelve el id del mensaje en Meta (wamid) o el error
export async function enviar(cuerpo: any, o: { token: string; phoneId: string }, f: Fetch): Promise<{ wamid?: string; error?: string }> {
  const r = await f(`${GRAPH}/${o.phoneId}/messages`, { method: 'POST', headers: { Authorization: `Bearer ${o.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
  const t = await r.text().catch(() => '');
  let j: any = {}; try { j = JSON.parse(t); } catch { /* */ }
  if (!r.ok) return { error: `${r.status} ${j?.error?.message || t}`.slice(0, 500) };
  return { wamid: j?.messages?.[0]?.id || '' };
}

// Foto o documento que llega: se pide la URL temporal y se descarga con el token
export async function bajarMedia(id: string, o: { token: string }, f: Fetch): Promise<{ bytes: Uint8Array; mime: string } | null> {
  const r = await f(`${GRAPH}/${id}`, { headers: { Authorization: `Bearer ${o.token}` } });
  if (!r.ok) return null;
  const j: any = await r.json().catch(() => ({}));
  if (!j.url) return null;
  const b = await f(j.url, { headers: { Authorization: `Bearer ${o.token}` } });
  if (!b.ok) return null;
  return { bytes: new Uint8Array(await b.arrayBuffer()), mime: j.mime_type || b.headers.get('content-type') || '' };
}

// Interruptor general y lista de números de prueba (ajustes.whatsapp en la base). Apagado = no sale nada real.
export function puedeEnviar(aj: any, to: string): { ok: boolean; motivo?: string } {
  if (!aj || aj.envio_real !== true) return { ok: false, motivo: 'envio_real apagado' };
  const lista: string[] = (aj.solo_numeros || []).map(e164).filter(Boolean);
  if (lista.length && !lista.includes(e164(to))) return { ok: false, motivo: 'fuera de solo_numeros' };
  return { ok: true };
}

// Duración de un video MP4 o MOV en segundos (cabecera «mvhd»); 0 si no se puede leer
export function duracionVideo(b: Uint8Array): number {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  for (let i = 0; i + 36 < b.length; i++) if (b[i] === 0x6d && b[i + 1] === 0x76 && b[i + 2] === 0x68 && b[i + 3] === 0x64) {
    const v1 = b[i + 4] === 1; const esc = v.getUint32(i + (v1 ? 24 : 16)); if (!esc) return 0;
    return (v1 ? Number(v.getBigUint64(i + 28)) : v.getUint32(i + 20)) / esc;
  }
  return 0;
}
