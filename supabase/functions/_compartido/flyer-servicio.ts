// Flyers automáticos en el servidor (wa-cron y wa-webhook), alrededor del motor del portal:
//  · flyersPendientes: para cada evento semanal de los próximos días con orador y foto, y con el diseño de fondo de la mesa,
//    arma el flyer (flyer.ts), lo sube y deja evento.flyerAuto = { url, estado: 'por_aprobar', version }. El motor (SER-03)
//    se lo manda a Creativos para aprobar.
//  · recibirImagen: una imagen que llega por WhatsApp puede ser el diseño de fondo que se le pidió a Creativos (SER-05 u
//    «Otro estilo»), el flyer terminado que Creativos hizo («Lo hago yo») o la foto del orador que todavía no tenía.
import { e164 } from './meta.ts';
import { claveFoto, type Ayudas, type DatosFlyer, type Receta } from './flyer.ts';

export type DepsFlyer = {
  armar: (fondo: Uint8Array, foto: Uint8Array | null, d: DatosFlyer) => Promise<Uint8Array>;
  subir: (ruta: string, bytes: Uint8Array, mime: string) => Promise<string>;   // link público
  bajar: (url: string) => Promise<Uint8Array | null>;
  dibujar?: (r: Receta, ay: Ayudas) => Promise<Uint8Array>;                    // diseño original (eventos de las mesas)
  alistar?: (bytes: Uint8Array, ay: Ayudas, cir: boolean) => Promise<{ png: Uint8Array; corte: string; medio: boolean | null }>;  // foto recortada
  medir?: (bytes: Uint8Array, ay: Ayudas) => Promise<boolean | null>;          // ¿la foto llega a medio cuerpo?
  completar?: (bytes: Uint8Array, ay: Ayudas) => Promise<Uint8Array | null>;   // con IA, hasta la cintura (solo si hay clave)
  perfil?: (tel: string) => Promise<{ foto?: string; rango?: string } | null>; // foto y rango que la persona subió al registrarse
};
const ayudas = (M: any): Ayudas => ({ flyCut: M.flyCut, flyLineas: M.flyLineas, flyEncaja: M.flyEncaja, flyMedio: M.flyMedio, flyTono: M.flyTono, flyCara: M.flyCara });
// Foto que solo trae cara y hombros: se completa con IA una sola vez por foto. La original queda intacta en el banco; si no sale bien
// queda anotado y ORA-02 le pide al orador una de medio cuerpo, como siempre.
async function completarFoto(mo: Motor, d: DepsFlyer, o: any, ahora: number): Promise<boolean> {
  const M = mo.M; if (!d.completar || !d.medir || !o?.foto || o.fotoIA?.de === M.flyHuella(o.foto)) return false;
  const de = M.flyHuella(o.foto), cuando = new Date(ahora).toISOString(), b = await d.bajar(o.foto); if (!b) return false;
  const ok = o.fotoMedio?.de === de && typeof o.fotoMedio.ok === 'boolean' ? o.fotoMedio.ok : await d.medir(b, ayudas(M)).catch(() => null);
  if (ok !== false) return false;
  let url = '', falla = '';
  await M.upd('oradores', o.id, { fotoIA: { de, falla: 'sin terminar', cuando } }); await mo.esperar();   // si se corta a la mitad, no se repite
  try { const r = await d.completar(b, ayudas(M)); if (r) url = await d.subir(`oradores/${o.id}-ia-${Math.random().toString(36).slice(2, 8)}.png`, r, 'image/png'); else falla = 'no quedó bien'; }
  catch (err) { falla = String((err as any)?.message || err).slice(0, 160); console.error('completar foto', o.id, falla); }
  await M.upd('oradores', o.id, { fotoIA: url ? { de, url, cuando } : { de, falla, cuando }, ...(o.fotoMedio?.de === de ? {} : { fotoMedio: { de, ok: false, cuando } }) });
  await mo.esperar();
  return true;
}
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
const H = 3600e3;
const enEspera = (f: any, clave: string, ahora: number) => !!f && f.clave === clave && ahora - Date.parse(f.cuando) < H;
const intento = async (mo: Motor, id: string, clave: string, ahora: number) => { await mo.M.upd('eventos', id, { flyerFallo: { clave, cuando: new Date(ahora).toISOString() } }); await mo.esperar(); };
const VENTANA_DIAS = 6, MAX_POR_VUELTA = 1;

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
    const clave = mo.M.flyHuella(fondoUrl) + '|' + mo.M.flyHuella(o.foto); if (enEspera(e.flyerFallo, clave, ahora)) continue;
    try {
      await intento(mo, e.id, clave, ahora);
      const [fondo, foto] = await Promise.all([d.bajar(fondoUrl), d.bajar(o.foto)]);
      if (!fondo) continue;
      const png = await d.armar(fondo, foto, { evento: e.nombre, orador: o.nombreFlyer || e.orador, fecha: fechaLarga(e.fecha), hora: hora12(e.horaInicio) || e.hora || '' });
      const version = (fa.version || 0) + 1;
      const url = await d.subir(`${e.mesaId}/${e.id}-v${version}.png`, png, 'image/png');
      await mo.M.upd('eventos', e.id, { flyerAuto: { url, estado: 'por_aprobar', version, fondo: fondoUrl, cuando: new Date(ahora).toISOString() }, flyerFallo: null });
      hechos.push(e.id);
    } catch (err) { console.error('flyer', e.id, (err as any)?.message || err); }
  }
  if (hechos.length) await mo.esperar();
  return hechos;
}

// Eventos de las mesas (Super Meeting, Academia, Seminario…): apenas confirman todos los oradores (de 1 a 4), por WhatsApp o en el portal, se busca
// su foto, nombre y rango en el banco de oradores (y si le faltan, en su perfil de registro) y se arma el flyer con el diseño
// original y el pin de su rango. Queda en evento.flyerListo = { url, clave, version, cuando } y COM-01 se lo manda a
// Comunicaciones para aprobar. Si luego cambia el orador, la foto, la fecha, el lugar o el precio, se arma de nuevo.
// Sin foto no se arma: ORA-02 ya se la pide al orador y, cuando la manda, sale en la vuelta siguiente.
// Cada vuelta hace un solo trabajo pesado: alistar una foto (evento.flyerFotos = [{ k, url, corte }]) o dibujar. Así un flyer de 4 oradores
// sale en unas 5 vueltas de un minuto sin pasarse del procesador que da Supabase. El intento se guarda antes de empezar (flyerFallo):
// si la función se corta a la mitad, no se repite cada minuto sino a la hora.
const REPOSO = 10 * 60e3;
const DE_LA_CASA = /^(data:image\/|https:\/\/[\w-]+\.supabase\.co\/storage\/v1\/object\/public\/)/;
export async function flyersAlConfirmar(mo: Motor, d: DepsFlyer, ahora = Date.now()): Promise<string[]> {
  const S = mo.S, M = mo.M, hoy = ymdBogota(ahora), hechos: string[] = [];
  if (!d.dibujar) return hechos;
  for (const e0 of [...S.eventos].sort((a: any, b: any) => String(a.fecha) < String(b.fecha) ? -1 : 1)) {
    if (hechos.length >= MAX_POR_VUELTA) break;
    let e = e0;
    if (e.serieId || e.demo || e.flyer || !M.flyHace(e) || !e.orador || !e.fecha || e.fecha < hoy || e.estado === 'CANCELADO' || !M.aprobadoEv(e) || !M.oradoresOK(e) || !M.comitesEv(e).includes('Comunicaciones')) continue;
    if (M.flyListo(e)) continue;
    if (e.flyerEd?.cuando && ahora - Date.parse(e.flyerEd.cuando) < REPOSO) continue;   // lo están editando: se arma y se avisa una sola vez
    if (enEspera(e.flyerFallo, M.flyClave(e), ahora)) continue;   // si falló, reintenta cada hora
    try {
      const o1 = M.flySpeakers(e)[0]?.o; if (!o1 || M.flySpeakers(e).some((s: any) => s.o?.autoriza === false)) continue;
      // Foto y rango de todos los que salen en el flyer, no solo del titular
      for (const { o } of M.flySpeakers(e)) if (o && (!o.foto || !o.rango) && d.perfil && e164(o.whatsapp || '') && !(o.perfilVisto && ahora - Date.parse(o.perfilVisto) < H)) {
        const p = await d.perfil(e164(o.whatsapp)); const c: any = { perfilVisto: new Date(ahora).toISOString() };
        if (!o.foto && DE_LA_CASA.test(p?.foto || '')) c.foto = p!.foto;
        if (!o.rango && p?.rango) c.rango = p.rango;
        await M.upd('oradores', o.id, c); await mo.esperar();
      }
      for (const { o } of M.flySpeakers(e)) if (o && await completarFoto(mo, d, S.oradores.find((x: any) => x.id === o.id), ahora)) return hechos;
      e = S.eventos.find((x: any) => x.id === e0.id) || e;
      const sp = M.flySpeakers(e); if (!sp.length || !sp[0].foto || sp.some((s: any) => s.mas && !s.foto)) continue;   // de los que hablan se espera la foto de todos
      const receta: Receta = M.flyOps(e), fotos = receta.ops.filter((o: any) => o.k === 'foto' && o.src), k = (o: any) => (o.cir ? 'c:' : '') + M.flyHuella(o.src);
      const listas = (e.flyerFotos || []).filter((x: any) => fotos.some((o: any) => k(o) === x.k)), falta = d.alistar && fotos.find((o: any) => !listas.some((x: any) => x.k === k(o)));
      await intento(mo, e.id, M.flyClave(e), ahora);
      if (falta) {
        const b = await d.bajar(falta.src); if (!b) throw new Error('No se pudo bajar la foto de un orador');
        const r = await d.alistar!(b, ayudas(M), !!falta.cir);
        const url = await d.subir(`recortes/${e.id}-${Math.random().toString(36).slice(2, 10)}.png`, r.png, 'image/png');
        // Si la foto solo trae cara y hombros queda anotado y el motor (ORA-02) le pide al orador una de medio cuerpo
        for (const { o } of M.flySpeakers(e)) if (o?.foto === falta.src && typeof r.medio === 'boolean' && o.fotoMedio?.de !== M.flyHuella(o.foto))
          await M.upd('oradores', o.id, { fotoMedio: { de: M.flyHuella(o.foto), ok: r.medio, cuando: new Date(ahora).toISOString() } });
        await M.upd('eventos', e.id, { flyerFotos: [...listas, { k: k(falta), url, corte: r.corte }], flyerFallo: null });
        await mo.esperar(); return hechos;
      }
      const jpg = await d.dibujar(receta, { ...ayudas(M), listas: new Map(fotos.flatMap((o: any) => { const x = listas.find((y: any) => y.k === k(o)); return x ? [[claveFoto(o), x]] : []; })) });
      const version = (e.flyerListo?.version || 0) + 1, clave = M.flyClave(e);
      const url = await d.subir(`${e.mesaId}/${e.id}-v${version}-${clave}.jpg`, jpg, 'image/jpeg');
      await M.upd('eventos', e.id, { flyerListo: { url, clave, version, cuando: new Date(ahora).toISOString() }, flyerFallo: null });
      hechos.push(e.id);
    } catch (err) {
      console.error('flyer al confirmar', e.id, (err as any)?.message || err);
      await intento(mo, e.id, M.flyClave(e), ahora); break;
    }
  }
  await mo.esperar();
  return hechos;
}

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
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
  // 3) la foto del orador que todavía no la tenía, o la de medio cuerpo que se le pidió
  const orador = !evPropio && !evEstilo && !pedido && S.oradores.find((o: any) => e164(o.whatsapp || '') === t && (!o.foto || M.flyFotoCorta(o)));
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
  const medio = d.medir ? await d.medir(b.bytes, ayudas(M)).catch(() => null) : null;
  await M.upd('oradores', orador.id, { foto: url, fotoCuando: iso, fotoMedio: medio === null ? null : { de: M.flyHuella(url), ok: medio, cuando: iso, dicho: !d.completar } });
  await mo.esperar();
  if (medio === false && d.completar) return `¡Gracias, ${String(orador.nombre || '').split(' ')[0]}! La guardé. Como solo se ven cara y hombros, la completamos hasta la cintura con inteligencia artificial para el flyer, sin tocar tu cara. Si tienes una de medio cuerpo, mándamela y usamos esa.`;
  if (medio === false) return `¡Gracias, ${String(orador.nombre || '').split(' ')[0]}! La guardé, pero solo se ven cara y hombros. ¿Me mandas una de medio cuerpo? De frente, de la cabeza a la cintura, con buena luz y fondo liso.`;
  return `¡Gracias, ${String(orador.nombre || '').split(' ')[0]}! Con esta foto armamos el flyer del evento.`;
}
