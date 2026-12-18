// "Send SMS hook" de Supabase Auth: en vez de SMS, manda el código de entrada por WhatsApp Cloud API
// con la plantilla de autenticación la_verificar_numero (AUT-01 en docs/whatsapp-produccion.md).
// Supabase firma cada llamada con Standard Webhooks; se verifica antes de enviar nada.

const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const deB64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

// secreto: "v1,whsec_<base64>" tal como lo muestra Supabase al crear el hook
export async function firmaValida(secreto: string, h: { id: string | null; ts: string | null; firma: string | null }, cuerpo: string, ahora = Date.now()): Promise<boolean> {
  if (!h.id || !h.ts || !h.firma) return false;
  const ts = Number(h.ts);
  if (!Number.isFinite(ts) || Math.abs(ahora / 1000 - ts) > 300) return false; // máximo 5 minutos de diferencia
  const llave = await crypto.subtle.importKey('raw', deB64(secreto.replace(/^v1,/, '').replace(/^whsec_/, '')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const esperada = b64(await crypto.subtle.sign('HMAC', llave, new TextEncoder().encode(`${h.id}.${h.ts}.${cuerpo}`)));
  return h.firma.split(' ').some(p => { const [v, s] = p.split(','); return v === 'v1' && s === esperada; });
}

export function mensajeCodigo(telefono: string, codigo: string, plantilla = 'la_verificar_numero') {
  const to = String(telefono).replace(/\D/g, '');
  if (!/^\d{8,15}$/.test(to)) throw new Error('Celular no válido');
  if (!/^\d{4,10}$/.test(String(codigo))) throw new Error('Código no válido');
  return {
    messaging_product: 'whatsapp', to, type: 'template',
    template: {
      name: plantilla, language: { code: 'es_CO' },
      components: [
        { type: 'body', parameters: [{ type: 'text', text: String(codigo) }] },
        { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: String(codigo) }] },
      ],
    },
  };
}

type Env = { secreto: string; token: string; phoneId: string; plantilla?: string };
export async function manejar(h: { id: string | null; ts: string | null; firma: string | null }, cuerpo: string, env: Env, enviar: (url: string, init: RequestInit) => Promise<Response>) {
  if (!(await firmaValida(env.secreto, h, cuerpo))) return { status: 401, body: { error: { http_code: 401, message: 'Firma no válida' } } };
  let p: any;
  try { p = JSON.parse(cuerpo); } catch { return { status: 400, body: { error: { http_code: 400, message: 'JSON no válido' } } }; }
  const tel = p?.user?.phone, otp = p?.sms?.otp;
  let msg;
  try { msg = mensajeCodigo(tel, otp, env.plantilla); } catch (e: any) { return { status: 400, body: { error: { http_code: 400, message: e.message } } }; }
  const r = await enviar(`https://graph.facebook.com/v21.0/${env.phoneId}/messages`, {
    method: 'POST', headers: { Authorization: `Bearer ${env.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(msg),
  });
  if (!r.ok) {
    console.error('WhatsApp rechazó el envío', r.status, await r.text().catch(() => ''));
    return { status: 500, body: { error: { http_code: 500, message: 'No pudimos enviar el código por WhatsApp. Intenta con tu correo.' } } };
  }
  return { status: 200, body: {} };
}
