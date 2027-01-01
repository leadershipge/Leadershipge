// Flyer automático (servidor): sobre el diseño de fondo que manda el comité de Creativos pone la foto del orador,
// el nombre del evento, el orador y la fecha. Corre igual en Deno (Supabase) y en Node (pruebas): la librería de
// imágenes (imagescript) y las fuentes llegan como dependencias.
// Formato feed 1080 × 1350. El fondo se ajusta cubriendo todo; abajo se oscurece para que el texto se lea.

export type LibImagen = { Image: any; TextLayout: any };
export type Fuentes = { fuerte: Uint8Array; media: Uint8Array };
export type DatosFlyer = { evento: string; orador?: string; fecha: string; hora?: string; pie?: string; acento?: number };

export const ANCHO = 1080, ALTO = 1350;
const BLANCO = 0xffffffff;
const ORO = 0xf5c542ff;

// Lo que se escribe: el evento en mayúsculas, «con <orador>» y la fecha con la hora
export function textosFlyer(d: DatosFlyer) {
  return {
    titulo: String(d.evento || '').trim().toUpperCase().slice(0, 70),
    orador: d.orador ? 'con ' + String(d.orador).trim().slice(0, 50) : '',
    cuando: [d.fecha, d.hora].filter(Boolean).join(' · ').slice(0, 60),
    pie: (d.pie || 'Leadership Las Américas').slice(0, 50),
  };
}

export async function armarFlyer(lib: LibImagen, f: Fuentes, fondo: Uint8Array, foto: Uint8Array | null, d: DatosFlyer): Promise<Uint8Array> {
  const { Image, TextLayout } = lib;
  const lienzo = new Image(ANCHO, ALTO).fill(0x101418ff);
  const bg = await Image.decode(fondo);
  lienzo.composite(bg.cover(ANCHO, ALTO), 0, 0);
  // Degradado oscuro en la parte de abajo (45 %), para que el texto blanco se lea sobre cualquier diseño
  const alto = Math.round(ALTO * 0.45), y0 = ALTO - alto;
  const sombra = new Image(ANCHO, alto);
  for (let y = 0; y < alto; y++) { const a = Math.round(215 * Math.pow(y / alto, 0.8)); sombra.drawBox(1, y + 1, ANCHO, 1, Image.rgbaToColor(0, 0, 0, a)); }
  lienzo.composite(sombra, 0, y0);
  // Foto del orador en círculo con aro blanco
  if (foto) {
    const D = 540, aro = 14, cx = ANCHO / 2, cy = 470;
    const circulo = new Image(D + aro * 2, D + aro * 2).fill(BLANCO).cropCircle();
    lienzo.composite(circulo, cx - (D / 2 + aro), cy - (D / 2 + aro));
    const ft = (await Image.decode(foto)).cover(D, D).cropCircle();
    lienzo.composite(ft, cx - D / 2, cy - D / 2);
  }
  const t = textosFlyer(d);
  const capa = (fuente: Uint8Array, px: number, txt: string, color: number, maxW = 960) =>
    Image.renderText(fuente, px, txt, color, new TextLayout({ maxWidth: maxW, wrapStyle: 'word', verticalAlign: 'center', horizontalAlign: 'top' }));  // en imagescript «vertical» es la alineación de cada línea
  let y = foto ? 790 : 560;
  const poner = (img: any, gap: number) => { lienzo.composite(img, Math.round((ANCHO - img.width) / 2), y); y += img.height + gap; };
  if (t.titulo) poner(await capa(f.fuerte, t.titulo.length > 28 ? 70 : 84, t.titulo, BLANCO), 26);
  if (t.orador) poner(await capa(f.fuerte, 52, t.orador, d.acento || ORO), 22);
  if (t.cuando) poner(await capa(f.media, 44, t.cuando, BLANCO), 22);
  const pie = await capa(f.media, 30, t.pie, 0xffffffcc);
  lienzo.composite(pie, Math.round((ANCHO - pie.width) / 2), ALTO - pie.height - 44);
  return await lienzo.encode(1);
}
