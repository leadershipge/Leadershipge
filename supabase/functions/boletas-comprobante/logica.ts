// Lógica de boletas-comprobante, separada para probarla en Node sin Deno ni Claude.
export type Datos = { legible: boolean; exitosa: boolean; valor: number; fecha: string; hora: string; llave: string; operacion: string; banco: string };
export type Deps = {
  huella: (t: string) => Promise<string>;
  permiso: (evento: string, origen: string, huella: string) => Promise<any>;
  guardar: (evento: string, origen: string, huella: string, datos: Datos | null) => Promise<any>;
  leer: (jpegBase64: string) => Promise<Datos | null>;
};
const FOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;

export async function manejar(entrada: { evento?: unknown; foto?: unknown }, origen: string, d: Deps) {
  const evento = typeof entrada?.evento === 'string' ? entrada.evento.slice(0, 80) : '';
  const foto = typeof entrada?.foto === 'string' ? entrada.foto : '';
  if (!evento || foto.length > 700000 || !FOTO.test(foto)) return { error: 'No pudimos leer la foto del comprobante. Prueba con otra.' };
  const h = await d.huella(foto);
  const p = await d.permiso(evento, origen, h);
  if (p?.error) return { error: p.error };
  if (p?.lectura) return p.lectura;
  let datos: Datos | null = null;
  try { datos = await d.leer(foto.slice(foto.indexOf(',') + 1)); } catch (e) { console.error('boletas-comprobante leer', (e as Error)?.message || e); }
  return await d.guardar(evento, origen, h, datos);
}

export const INSTRUCCIONES = `Te llega la foto o captura de un comprobante de pago colombiano (Bre-B, transferencia de Bancolombia, Nequi, Daviplata u otro banco).
Lee solo lo que se ve en la imagen. No adivines ni completes datos que no aparecen.
- legible: true si es un comprobante de pago y se leen el valor, la fecha y la hora. false si no es un comprobante, está cortado o no se lee.
- exitosa: true solo si el comprobante dice que la transferencia fue exitosa o aprobada. false si dice rechazada, pendiente, en proceso, o no lo dice.
- valor: el valor transferido en pesos colombianos, como número entero sin puntos ni signos (por ejemplo 240000). 0 si no se ve.
- fecha: la fecha del pago en formato AAAA-MM-DD. "" si no se ve.
- hora: la hora del pago en formato de 24 horas HH:MM (10:19 p. m. es 22:19). "" si no se ve.
- llave: la llave, alias, celular o cuenta que RECIBIÓ el dinero, tal como aparece (por ejemplo @leadershipge). "" si no se ve.
- operacion: el número de operación, comprobante, referencia o aprobación del banco, sin espacios. "" si no se ve.
- banco: el banco o app que emitió el comprobante. "" si no se ve.`;

export const ESQUEMA = {
  type: 'object',
  properties: {
    legible: { type: 'boolean' }, exitosa: { type: 'boolean' }, valor: { type: 'integer' },
    fecha: { type: 'string' }, hora: { type: 'string' }, llave: { type: 'string' }, operacion: { type: 'string' }, banco: { type: 'string' },
  },
  required: ['legible', 'exitosa', 'valor', 'fecha', 'hora', 'llave', 'operacion', 'banco'],
  additionalProperties: false,
};

// Convierte la respuesta de Claude en Datos, o null si se negó, se cortó o no trae el JSON esperado
export function datosDe(r: any): Datos | null {
  if (!r || r.stop_reason === 'refusal' || r.stop_reason === 'max_tokens') return null;
  const t = (r.content || []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
  try {
    const j = JSON.parse(t);
    if (typeof j?.legible !== 'boolean' || typeof j?.valor !== 'number') return null;
    return { legible: j.legible, exitosa: !!j.exitosa, valor: Math.round(j.valor), fecha: String(j.fecha || ''), hora: String(j.hora || ''),
      llave: String(j.llave || ''), operacion: String(j.operacion || ''), banco: String(j.banco || '') };
  } catch { return null; }
}
