// Flyers automáticos en el servidor (wa-cron y wa-webhook), alrededor del motor del portal:
//  · flyersPendientes: para cada evento semanal de los próximos días con orador y foto, y con el diseño de fondo de la mesa,
//    arma el flyer (flyer.ts), lo sube y deja evento.flyerAuto = { url, estado: 'por_aprobar', version }. El motor (SER-03)
//    se lo manda a Creativos para aprobar.
//  · recibirImagen: una imagen que llega por WhatsApp puede ser el diseño de fondo que se le pidió a Creativos (SER-05 u
//    «Otro estilo»), el flyer terminado que Creativos hizo («Lo hago yo») o la foto del orador que todavía no tenía.
import { e164 } from './meta.ts';
import type { DatosFlyer } from './flyer.ts';

export type DepsFlyer = {
  armar: (fondo: Uint8Array, foto: Uint8Array | null, d: DatosFlyer) => Promise<Uint8Array>;
  subir: (ruta: string, bytes: Uint8Array, mime: string) => Promise<string>;   // link público
  bajar: (url: string) => Promise<Uint8Array | null>;
};
type Motor = { S: any; M: any; esperar: () => Promise<void> };

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export function fechaLarga(ymd: string): string {
  const [y, m, d] = String(ymd).split('-').map(Number);
  if (!y || !m || !d) return '';
  const dia = DIAS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return dia[0].toUpperCase() + dia.slice(1) + ' ' + d + ' de ' + MESES[m - 1];
}
export function hora12(hm: string): string {
  const x = /^(\d{1,2}):(\d{2})$/.exec(String(hm || ''));
  if (!x) return '';
  const H = +x[1];
  return ((H % 12) || 12) + ':' + x[2] + (H < 12 ? ' a. m.' : ' p. m.');
}
const ymdBogota = (t: number) => new Date(t - 5 * 3600e3).toISOString().slice(0, 10);
const dias = (a: string, b: string) => Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 864e5);
const VENTANA_DIAS = 6, MAX_POR_VUELTA = 2;

export async function flyersPendientes(mo: Motor, d: DepsFlyer, ahora = Date.now()): Promise<string[]> {
  const S = mo.S, hoy = ymdBogota(ahora), hechos: string[] = [];
  for (const e of S.eventos) {
    if (hechos.length >= MAX_POR_VUELTA) break;
    if (!e.serieId || e.estado === 'CANCELADO' || !e.orador) continue;
    const fa = e.flyerAuto || {};
    if (fa.estado && fa.estado !== 'rehacer') continue;
    const n = dias(e.fecha, hoy); if (n < 0 || n > VENTANA_DIAS) continue;
    const ms = S.mesas.find((m: any) => m.id === e.mesaId); const fondoUrl = ms?.flyer?.fondo; if (!fondoUrl) continue;
    const o = S.oradores.find((x: any) => x.id === e.oradorId); if (!o?.foto) continue;
    try {
      const [fondo, foto] = await Promise.all([d.bajar(fondoUrl), d.bajar(o.foto)]);
      if (!fondo) continue;
      const png = await d.armar(fondo, foto, { evento: e.nombre, orador: o.nombreFlyer || e.orador, fecha: fechaLarga(e.fecha), hora: hora12(e.horaInicio) || e.hora || '' });
      const version = (fa.version || 0) + 1;
      const url = await d.subir(`${e.mesaId}/${e.id}-v${version}.png`, png, 'image/png');
      await mo.M.upd('eventos', e.id, { flyerAuto: { url, estado: 'por_aprobar', version, fondo: fondoUrl, cuando: new Date(ahora).toISOString() } });
      hechos.push(e.id);
    } catch (err) { console.error('flyer', e.id, (err as any)?.message || err); }
  }
  if (hechos.length) await mo.esperar();
  return hechos;
}

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const H = 3600e3;
// Devuelve el texto para responderle a la persona, o null si la imagen no es para los flyers
export async function recibirImagen(tel: string, bajarMedia: () => Promise<{ bytes: Uint8Array; mime: string } | null>, mo: Motor, d: DepsFlyer, ahora = Date.now()): Promise<string | null> {
  const S = mo.S, M = mo.M, t = e164(tel), iso = new Date(ahora).toISOString();
  const reciente = (x: any, horas: number) => x && e164(x.tel) === t && ahora - Date.parse(x.cuando) < horas * H;
  // 1) «Lo hago yo»: el flyer terminado de un evento
  const evPropio = S.eventos.find((e: any) => e.flyerAuto?.estado === 'propio' && reciente(e.flyerAuto.esperaPropio, 48));
  // 2) diseño de fondo: después de «Otro estilo», o porque se le pidió (SER-05) en los últimos 3 días
  const evEstilo = !evPropio && S.eventos.find((e: any) => e.flyerAuto?.estado === 'otro_estilo' && reciente(e.flyerAuto.esperaFondo, 48));
  const pedido = !evPropio && !evEstilo && S.mensajes.filter((m: any) => m.dir === 'out' && m.codigo === 'SER-05' && e164(m.telefono) === t && m.enviado && ahora - Date.parse(m.enviado) < 72 * H)
    .find((m: any) => !S.mesas.find((x: any) => x.id === m.mesaId)?.flyer?.fondo);
  // 3) la foto del orador que todavía no la tenía
  const orador = !evPropio && !evEstilo && !pedido && S.oradores.find((o: any) => e164(o.whatsapp || '') === t && !o.foto);
  if (!evPropio && !evEstilo && !pedido && !orador) return null;
  const b = await bajarMedia();
  const mime = b ? String(b.mime || '').split(';')[0] : '';
  if (!b || !EXT[mime]) return 'No pude abrir esa imagen. Mándala otra vez como foto (JPG o PNG).';
  if (b.bytes.length > 8 * 1024 * 1024) return 'Esa imagen pesa más de 8 MB. Mándala en un tamaño más liviano.';
  const rnd = Math.random().toString(36).slice(2, 8);
  if (evPropio) {
    const url = await d.subir(`${evPropio.mesaId}/${evPropio.id}-propio-${rnd}.${EXT[mime]}`, b.bytes, mime);
    const fa = { ...evPropio.flyerAuto, url, propio: true };
    const red = await M.faAprobado(evPropio, fa, evPropio.flyerAuto.esperaPropio?.nombre || 'Creativos');
    await mo.esperar();
    return `¡Recibido! Quedó como el flyer oficial de «${evPropio.nombre}».${red ? ' Ya se lo pasé a Redes sociales para publicarlo.' : ''}`;
  }
  if (evEstilo || pedido) {
    const mesaId = evEstilo ? evEstilo.mesaId : pedido.mesaId;
    const url = await d.subir(`fondos/${mesaId}-${rnd}.${EXT[mime]}`, b.bytes, mime);
    await M.upd('mesas', mesaId, { flyer: { fondo: url, cuando: iso, tel: t } });
    // Los flyers de la mesa que esperaban este fondo se rehacen con él en la próxima vuelta
    for (const e of S.eventos.filter((x: any) => x.mesaId === mesaId && x.serieId && ['otro_estilo', 'por_aprobar'].includes(x.flyerAuto?.estado)))
      await M.upd('eventos', e.id, { flyerAuto: { ...e.flyerAuto, estado: 'rehacer', esperaFondo: null } });
    await mo.esperar();
    return '¡Recibido el diseño! Con este estilo armo los flyers de la mesa. En unos minutos te mando el primero para que lo apruebes.';
  }
  const url = await d.subir(`oradores/${orador.id}-${rnd}.${EXT[mime]}`, b.bytes, mime);
  await M.upd('oradores', orador.id, { foto: url, fotoCuando: iso });
  await mo.esperar();
  return `¡Gracias, ${String(orador.nombre || '').split(' ')[0]}! Con esta foto armamos el flyer del evento.`;
}
