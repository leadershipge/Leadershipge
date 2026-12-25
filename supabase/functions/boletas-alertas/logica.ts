// Alertas de la boletería: un correo por cada caso nuevo que alguien del equipo tiene que resolver.
// Si llegan más de 5 a la vez (por ejemplo, la primera vez), van juntas en un solo correo para no llenar la bandeja.
// La lógica no depende de Deno: se prueba en Node (pruebas/boletas-alertas.mjs).

export type Alerta = { clave: string; evento?: string | null; tipo: string; titulo: string; detalle?: string | null; creado?: string };
export type DepsAlertas = {
  pendientes: () => Promise<Alerta[]>;                                     // bol_alertas_por_enviar
  marcar: (claves: string[], error: string | null) => Promise<void>;        // bol_alertas_enviadas
  enviar: (m: { para: string[]; asunto: string; html: string; texto: string }) => Promise<void>;
  para: string[];
  panel: string;                                                            // enlace al panel de la boletería
};

const ICONO: Record<string, string> = { ayuda: '🆘', mensaje: '💬', archivo: '📄', cupos: '🎟️', revisar: '🧾', pago: '💰', clave: '🔑', falla: '⚠️' };
const JUNTAS = 5;
const esc = (s: string) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);
const telDe = (a: Alerta) => a.tipo === 'ayuda' ? (a.clave.split(':')[1] || '') : '';

function bloque(a: Alerta, panel: string) {
  const tel = telDe(a);
  const boton = tel
    ? `<a href="https://wa.me/${tel}" style="display:inline-block;background:#25D366;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:bold">Escribirle por WhatsApp</a>`
    : `<a href="${esc(panel)}" style="display:inline-block;background:#111;color:#e6c068;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:bold">Abrir el panel</a>`;
  return `<div style="border:1px solid #e6c068;border-radius:10px;padding:14px 16px;margin:0 0 14px">
<p style="margin:0 0 8px;font-size:16px"><b>${ICONO[a.tipo] || '•'} ${esc(a.titulo)}</b></p>
<p style="margin:0 0 12px;white-space:pre-line;color:#333">${esc(a.detalle || '')}</p>${boton}</div>`;
}
const marco = (cuerpo: string) => `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto">
<p style="color:#8a6d1f;font-weight:bold;margin:0 0 12px">Leadership Las Américas · Boletería</p>${cuerpo}
<p style="color:#888;font-size:12px;margin-top:18px">Aviso automático: se revisa cada 2 minutos y cada caso se avisa una sola vez.</p></div>`;

export function correoDe(a: Alerta, panel: string) {
  const tel = telDe(a);
  return {
    asunto: `${ICONO[a.tipo] || '⚠️'} Boletería: ${a.titulo}`.slice(0, 180),
    html: marco(bloque(a, panel)),
    texto: `${a.titulo}\n\n${a.detalle || ''}\n\n${tel ? 'https://wa.me/' + tel : panel}`,
  };
}

export function correoVarias(lista: Alerta[], panel: string) {
  return {
    asunto: `⚠️ Boletería: ${lista.length} casos por resolver`,
    html: marco(lista.map(a => bloque(a, panel)).join('')),
    texto: lista.map(a => `• ${a.titulo}\n${a.detalle || ''}`).join('\n\n') + '\n\n' + panel,
  };
}

export async function procesar(d: DepsAlertas) {
  const para = d.para.filter(x => /@/.test(x));
  if (!para.length) return { omitido: 'sin destinatarios' };
  const lista = await d.pendientes();
  if (!lista.length) return { enviadas: 0 };
  const grupos = lista.length > JUNTAS ? [lista] : lista.map(a => [a]);
  let enviadas = 0, errores = 0;
  for (const g of grupos) {
    const m = g.length === 1 ? correoDe(g[0], d.panel) : correoVarias(g, d.panel);
    const claves = g.map(a => a.clave);
    try { await d.enviar({ para, ...m }); await d.marcar(claves, null); enviadas += g.length; }
    catch (e) { await d.marcar(claves, String((e as any)?.message || e).slice(0, 300)); errores += g.length; }
  }
  return { enviadas, errores };
}
