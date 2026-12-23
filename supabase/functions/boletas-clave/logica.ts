// Correo para crear una contraseña nueva. Sin dependencias: también lo corren las pruebas en Node.
const E = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export type Ctx = {
  enlace: (correo: string) => Promise<{ token?: string; nombre?: string; evento?: string }>;
  clave: string; de: string; app: string; fetch: typeof fetch;
  // Si viene, envía por SMTP (Gmail de Google Workspace) en vez de Resend
  smtp?: (m: { para: string; asunto: string; html: string; texto: string }) => Promise<void>;
};
export function correoClave(x: { nombre?: string; evento?: string }, u: string) {
  return {
    asunto: 'Crea tu contraseña nueva',
    html: `<!doctype html><html lang="es"><body style="margin:0;background:#0b0906;color:#f8f3e8;font-family:Arial,sans-serif;padding:32px 16px"><div style="max-width:480px;margin:auto"><p style="color:#d9a441;font-weight:bold">LEADERSHIP AMERICAS</p><h1 style="font-size:24px">Crea tu contraseña nueva</h1><p>Hola${x.nombre ? ' ' + E(x.nombre) : ''}. Pediste recuperar tu acceso a las entradas de ${E(x.evento)}.</p><p style="margin:28px 0"><a href="${E(u)}" style="background:#e3b04b;color:#1c1302;padding:14px 24px;border-radius:12px;text-decoration:none;font-weight:bold">Crear mi contraseña</a></p><p style="color:#c9c0ae">El enlace sirve una vez, durante 2 horas. Si no lo pediste, ignora este correo: tu contraseña no cambia.</p></div></body></html>`,
    texto: `Hola${x.nombre ? ' ' + x.nombre : ''}. Crea tu contraseña nueva aquí: ${u}\nEl enlace sirve una vez, durante 2 horas. Si no lo pediste, ignora este correo.`,
  };
}
// Solo hay enlace si esa persona lo acaba de pedir en la página. Nunca dice si el correo tiene cuenta.
export async function enviar(correo: string, c: Ctx) {
  if (!(c.smtp || c.clave) || !c.de) return { omitido: true };
  const x = await c.enlace(correo);
  if (!x?.token) return { ok: true };
  const m = correoClave(x, `${c.app}boletas#clave/${x.token}`);
  if (c.smtp) { await c.smtp({ para: correo, asunto: m.asunto, html: m.html, texto: m.texto }); return { ok: true }; }
  const r = await c.fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: 'Bearer ' + c.clave, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: c.de, to: [correo], subject: m.asunto, html: m.html, text: m.texto }),
  });
  if (!r.ok) throw new Error('Resend ' + r.status);
  return { ok: true };
}
