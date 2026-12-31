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

// ---------- Diseño original (Super Meeting, Academia, Seminario) ----------
// El portal (flyOps en src27.html) dice qué va en cada lugar y aquí se dibuja con imagescript. El navegador dibuja lo mismo con canvas.
export type Receta = { bg: string; ops: any[] };
export type Ayudas = { flyCut: (p: Uint8ClampedArray, w: number, h: number) => 'ya' | 'si' | 'no'; flyEncaja: (o: any, p: Uint8ClampedArray, w: number, h: number) => { x: number; y: number; w: number; h: number }; flyLineas: (t: any, w: number, mide: (s: string) => number) => string[]; flyMedio?: (p: Uint8ClampedArray, w: number, h: number) => boolean | null; alMedir?: (src: string, medio: boolean | null) => void };
// ¿La foto llega a medio cuerpo? (para responderle al orador apenas la manda)
export async function fotoMedioCuerpo(Image: any, bytes: Uint8Array, ay: Ayudas): Promise<boolean | null> {
  let f = await Image.decode(bytes); const k = Math.min(1, 1000 / Math.max(f.width, f.height)); if (k < 1) f = f.resize(Math.round(f.width * k), Math.round(f.height * k));
  ay.flyCut(f.bitmap, f.width, f.height); return ay.flyMedio ? ay.flyMedio(f.bitmap, f.width, f.height) : null;
}

export async function dibujarFlyer(lib: LibImagen, r: Receta, pieza: (ruta: string) => Promise<Uint8Array>, bajar: (url: string) => Promise<Uint8Array | null>, ay: Ayudas): Promise<Uint8Array> {
  const { Image, TextLayout } = lib;
  const color = (c: string) => { const m = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(c); return m ? Image.rgbaToColor(+m[1], +m[2], +m[3], Math.round(+m[4] * 255)) : (parseInt(c.slice(1), 16) * 256 + 255) >>> 0; };
  // Lo del diseño sale de /flyer/; lo que se subió en el editor viene en el evento (data:) o en Storage
  const traer = async (s: string) => { if (!/^(data|https):/.test(s)) return pieza(s); const b = await bajar(s); if (!b) throw new Error('No se pudo leer una imagen del flyer'); return b; };
  const lienzo = new Image(ANCHO, ALTO);
  lienzo.composite((await Image.decode(await traer(r.bg))).resize(ANCHO, ALTO), 0, 0);
  const letras = new Map<string, Uint8Array>();
  for (const o of r.ops) for (const t of o.items || o.runs || [o]) if (t.f && !letras.has(t.f)) letras.set(t.f, await pieza('flyer/' + t.f + '.ttf'));
  const hoja = new TextLayout({ maxWidth: 100000, maxHeight: 100000 });
  const texto = (f: string, sz: number, s: string, c: number) => Image.renderText(letras.get(f)!, sz, s, c, hoja);
  // Línea base: hasta dónde llega la tinta de una «H» con esa letra y ese tamaño
  const bases = new Map<string, number>();
  const base = async (f: string, sz: number) => {
    const k = f + sz; let b = bases.get(k);
    if (b == null) { const im = await texto(f, sz, 'H', 0xffffffff); b = im.height; ver: for (let y = im.height; y > 0; y--) for (let x = 1; x <= im.width; x++) if ((im.getPixelAt(x, y) & 255) > 127) { b = y; break ver; } bases.set(k, b!); }
    return b!;
  };
  // El ancho se mide a 100 px con una marca al final, para que también cuenten los espacios de los bordes
  const anchos = new Map<string, number>();
  const cien = async (f: string, s: string) => { const k = f + '|' + s; let w = anchos.get(k); if (w == null) { w = (await texto(f, 100, s, 0xffffffff)).width; anchos.set(k, w!); } return w!; };
  const mide = async (f: string, sz: number, s: string) => ((/\s$/.test(s) ? await cien(f, s + '.') - await cien(f, '.') : await cien(f, s)) * sz) / 100;
  const linea = async (o: any, X: number, Y: number) => {
    const rs = o.runs || [o]; let sz = o.sz; let an: number[] = await Promise.all(rs.map((t: any) => t.s ? mide(t.f, sz, t.s) : 0)); let w = an.reduce((a: number, b: number) => a + b, 0);
    if (o.w && w > o.w) { sz = sz * o.w / w; an = await Promise.all(rs.map((t: any) => t.s ? mide(t.f, sz, t.s) : 0)); w = an.reduce((a: number, b: number) => a + b, 0); }
    let px = o.al === 'c' ? X - w / 2 : o.al === 'r' ? X - w : X;
    for (let i = 0; i < rs.length; i++) {
      const t = rs[i]; if (!t.s) continue;
      const im = await texto(t.f, sz, t.s, color(o.g ? '#FFFFFF' : t.c));
      if (o.g) { const [a, b] = o.g.map((c: string) => Image.colorToRGBA(color(c))), p = im.bitmap; for (let q = 0; q < p.length; q += 4) { const k = (q / 4 % im.width) / im.width; for (let z = 0; z < 3; z++) p[q + z] = a[z] + (b[z] - a[z]) * k; } }
      lienzo.composite(im, Math.round(px), Math.round(Y - await base(t.f, sz))); px += an[i];
    }
  };
  for (const o of r.ops) {
    if (o.k === 't') await linea(o, o.x, o.y);
    else if (o.k === 'img') lienzo.composite((await Image.decode(await traer(o.src))).resize(Math.round(o.w), Math.round(o.h)), Math.round(o.x), Math.round(o.y));
    else if (o.k === 'caja') {
      const w = Math.round(o.w), h = Math.round(o.h), c = color(o.c), R = o.r, im = new Image(w, h);
      im.fill((x: number, y: number) => { const dx = Math.max(R - x + .5, x - .5 - (w - R), 0), dy = Math.max(R - y + .5, y - .5 - (h - R), 0); const k = Math.max(0, Math.min(1, R - Math.hypot(dx, dy) + .5)); return ((c & 0xffffff00) >>> 0) + Math.round((c & 255) * k); });
      lienzo.composite(im, Math.round(o.x), Math.round(o.y));
    } else if (o.k === 'col') {
      let y = o.y;
      for (let j = 0; j < o.items.length; j++) {
        const t = o.items[j], sig = o.items[j + 1]; 
        const pal = new Map<string, number>(); if (t.n > 1) for (const w of ['x x', 'xx', ...t.s.split(/\s+/)]) pal.set(w, await mide(t.f, t.sz, w));
        const esp = (pal.get('x x') || 0) - (pal.get('xx') || 0);
        const L = ay.flyLineas(t, o.w, s => { const ws = s.split(/\s+/); return ws.reduce((a, w) => a + (pal.get(w) || 0), esp * (ws.length - 1)); });
        for (let i = 0; i < L.length; i++) await linea({ s: L[i], f: t.f, sz: t.sz, c: t.c, w: o.w, al: o.al }, o.x, y + i * t.sz * 1.12);
        y += (L.length - 1) * t.sz * 1.12 + (t.gap || 0) + (sig ? sig.sz * 1.02 : 0);
      }
    } else if (o.k === 'foto') {
      const b = o.src ? await bajar(o.src) : null; let ft = b ? await Image.decode(b) : null;
      if (ft) { const k = Math.min(1, 1000 / Math.max(ft.width, ft.height)); if (k < 1) ft = ft.resize(Math.round(ft.width * k), Math.round(ft.height * k)); }
      const rec = ft ? ft.clone() : null; if (ft && ay.alMedir && ay.flyMedio) { const m = ft.clone(); ay.flyCut(m.bitmap, m.width, m.height); ay.alMedir(o.src, ay.flyMedio(m.bitmap, m.width, m.height)); }
      if (rec && !o.cir && ay.flyCut(rec.bitmap, rec.width, rec.height) !== 'no') {
        let x0 = rec.width, x1 = 1, y0 = rec.height, y1 = 1;
        for (let y = 1; y <= rec.height; y++) for (let x = 1; x <= rec.width; x++) if (rec.bitmap[((y - 1) * rec.width + x - 1) * 4 + 3] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        let c = rec.crop(x0 - 1, y0 - 1, x1 - x0 + 1, y1 - y0 + 1); const z = ay.flyEncaja(o, c.bitmap, c.width, c.height); c = c.resize(Math.round(z.w), Math.round(z.h)); if (o.cara) { const alto = Math.round(Math.min(z.h, o.base + (o.dy || 0) - z.y)); if (alto > 0 && alto < c.height) c = c.crop(0, 0, c.width, alto); }
        if (o.fade) { const d = c.height * .72; for (let y = Math.floor(d); y < c.height; y++) { const q = 1 - (y - d) / (c.height - d); for (let x = 0; x < c.width; x++) c.bitmap[(y * c.width + x) * 4 + 3] *= q; } }
        lienzo.composite(c, Math.round(z.x), Math.round(z.y));
      } else {
        const D = Math.round(Math.min(o.w, o.h) * (o.esc || 1) * (o.cara ? .76 : .82)), cy = (o.cara ? o.top + Math.min(o.h, D / (o.esc || 1) * 1.3) / 2 : o.base - D / 2 - o.h * .13) + (o.dy || 0);
        lienzo.composite(new Image(D + 18, D + 18).fill(color(o.aro)).cropCircle(), Math.round(o.cx - D / 2 - 9), Math.round(cy - D / 2 - 9));
        let cara: any; if (ft) { const k = Math.max(D / ft.width, D / ft.height); const g = ft.resize(Math.ceil(ft.width * k), Math.ceil(ft.height * k)); cara = g.crop(Math.floor((g.width - D) / 2), Math.floor((g.height - D) * .18), D, D); } else cara = new Image(D, D).fill(0xf1f3f5ff);
        lienzo.composite(cara.cropCircle(), Math.round(o.cx - D / 2), Math.round(cy - D / 2));
        if (!ft) await linea({ s: o.ini || '?', f: 'montserrat-700', sz: D * .34, c: o.aro, al: 'c' }, o.cx, cy + D * .12);
      }
    }
  }
  return await lienzo.encodeJPEG(90);
}
