// Flyer automático de los eventos semanales, de punta a punta sin Meta ni Supabase:
// pedir el diseño de fondo a Creativos → recibirlo → armar el flyer (imagescript de verdad) → mandarlo a aprobar →
// «Otro estilo» / «Aprobar» / «Lo hago yo» → avisar a Redes sociales. Y la foto del orador que llega por WhatsApp.
// Uso: node pruebas/flyer-auto.mjs
import { parseHTML } from 'linkedom';
import { readFileSync } from 'node:fs';
import { Image, TextLayout } from 'imagescript';
import { MARCADO, CODIGO } from '../supabase/functions/_compartido/portal.js';
import { crearMotor } from '../supabase/functions/_compartido/motor.ts';
import { armarFlyer, textosFlyer } from '../supabase/functions/_compartido/flyer.ts';
import { flyersPendientes, recibirImagen, fechaLarga, hora12 } from '../supabase/functions/_compartido/flyer-servicio.ts';

const R = []; const check = (c, m, d) => { R.push(!!c); console.log((c ? 'PASS ' : 'FAIL ') + m + (!c && d != null ? '  :: ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 400) : '')); };
const F = new URL('../node_modules/@expo-google-fonts/montserrat/', import.meta.url);
const fuentes = { fuerte: readFileSync(new URL('Montserrat_800ExtraBold.ttf', F)), media: readFileSync(new URL('Montserrat_500Medium.ttf', F)) };
const bog = new Date(Date.now() - 5 * 3600e3); const ymd = d => d.toISOString().slice(0, 10);
const DIA = new Date(bog.getTime() + 2 * 864e5).getUTCDay();

// Archivos «subidos» y «descargables» en memoria
const nube = new Map();
const png = async (w, h, c) => new Uint8Array(await new Image(w, h).fill(c).encode());
nube.set('https://pub/foto-ana.jpg', await png(500, 600, 0xe07a3fff));
const deps = {
  armar: (fo, ft, d) => armarFlyer({ Image, TextLayout }, fuentes, fo, ft, d),
  subir: async (ruta, bytes) => { const u = 'https://pub/flyers/' + ruta; nube.set(u, bytes); return u; },
  bajar: async u => nube.get(u) || null,
};
const media = (bytes, mime = 'image/png') => async () => ({ bytes, mime });

const CRE = '+573000000403', RED = '+573000000404', ORA = '+573000000409', CAP = '+573000000401';
const docs = {
  mesas: [{ id: 'leadership-digital', mesa_id: 'leadership-digital', data: { nombre: 'Mesa digital Leadership', ciudad: 'Virtual', pais: 'Colombia', clase: 'digital',
    series: [{ id: 'sA', nombre: 'Academia Global', dia: DIA, hora: '20:00', tipo: 'virtual', activa: true }, { id: 'sB', nombre: 'Mentoría VIP', dia: DIA, hora: '21:30', tipo: 'virtual', activa: true }] } }],
  personas: [
    { id: 'p-cap', mesa_id: 'leadership-digital', data: { mesaId: 'leadership-digital', nombre: 'Carla Capitana', rol: 'Capitán', telefono: CAP } },
    { id: 'p-cre', mesa_id: 'leadership-digital', data: { mesaId: 'leadership-digital', nombre: 'Cris Creativos', rol: 'Coordinador de comité', comite: 'Creativos', telefono: CRE } },
    { id: 'p-red', mesa_id: 'leadership-digital', data: { mesaId: 'leadership-digital', nombre: 'Rita Redes', rol: 'Coordinador de comité', comite: 'Redes sociales', telefono: RED } },
  ],
  oradores: [{ id: 'o-ana', mesa_id: 'leadership-digital', data: { nombre: 'Ana Pérez', whatsapp: '+573000000408', foto: 'https://pub/foto-ana.jpg' } },
             { id: 'o-sin', mesa_id: 'leadership-digital', data: { nombre: 'Beto Sinfoto', whatsapp: ORA } }],
};
const mo = await crearMotor({ parseHTML, marcado: MARCADO, codigo: CODIGO, docs, persistir: () => { }, app: 'https://app.ejemplo/' });
const ev = n => mo.S.eventos.find(e => e.serieId === n);
const msgs = (cod, id) => mo.S.mensajes.filter(m => m.codigo === cod && (!id || m.eventoId === id));
const ponerOrador = async (e, o) => { mo.aplicar([{ col: 'eventos', id: e.id, mesa_id: e.mesaId, data: (({ id: _x, ...d }) => ({ ...d, orador: o.nombre, oradorId: o.id }))(e) }]); };

// textos y fechas
check(fechaLarga('2027-01-05') === 'Martes 5 de enero' && hora12('20:00') === '8:00 p. m.' && hora12('09:05') === '9:05 a. m.', 'fecha y hora en español para el flyer');
check(textosFlyer({ evento: 'Academia Global', orador: 'Ana', fecha: 'Martes 5 de enero', hora: '8:00 p. m.' }).titulo === 'ACADEMIA GLOBAL', 'el nombre del evento va en mayúsculas');

await mo.sync();
const A = ev('sA'), B = ev('sB');
check(A && B, 'el motor creó los dos eventos semanales');
// 1) sin diseño de fondo: se lo pide a Creativos (una sola vez por mesa)
const p5 = msgs('SER-05');
check(p5.length === 1 && p5[0].telefono === CRE && /diseño de fondo/.test(p5[0].texto) && /1080 × 1350/.test(p5[0].texto), 'sin diseño de fondo, le pide el diseño al capitán de Creativos (una vez por mesa)', p5.map(m => m.paraNombre + ': ' + m.texto));
check((await flyersPendientes(mo, deps)).length === 0, 'sin fondo y sin orador no arma nada');
// 1b) si Creativos no manda el diseño: recordatorio a las 48 h y al capitán a las 72 h (una sola vez cada uno)
const atras = h => new Date(Date.now() - h * 3600e3).toISOString();
const sinVer = cod => mo.S.mensajes.filter(m => m.codigo === cod);
p5[0].cuando = atras(49); p5[0].enviado = atras(49); await mo.sync();
let r5 = sinVer('SER-05');
check(r5.length === 2 && r5[1].telefono === CRE && /Te recuerdo el diseño de fondo/.test(r5[1].texto), 'a las 48 h sin diseño, se lo recuerda a Creativos', r5.map(m => m.paraNombre + ': ' + m.texto.slice(0, 60)));
await mo.sync(); check(sinVer('SER-05').length === 2, 'el recordatorio del diseño sale una sola vez');
{ const m0 = sinVer('SER-05')[0]; m0.cuando = atras(73); m0.enviado = atras(73); } await mo.sync();
r5 = sinVer('SER-05');
check(r5.length === 3 && r5[2].telefono === CAP && /todavía no llega/.test(r5[2].texto), 'a las 72 h sin diseño, le avisa a la capitana de la mesa', r5.map(m => m.paraNombre));
// 2) una imagen de alguien a quien no se le pidió nada no es para los flyers
check((await recibirImagen('+573009999999', media(await png(10, 10, 0xff)), mo, deps)) === null, 'una foto de otra persona no se toma como diseño');
// 3) Creativos manda el diseño
const t1 = await recibirImagen(CRE, media(await png(1080, 1350, 0x1c3f8cff)), mo, deps);
const ms = mo.S.mesas.find(m => m.id === 'leadership-digital');
check(/Recibido el diseño/.test(t1 || '') && ms.flyer?.fondo?.startsWith('https://pub/flyers/fondos/'), 'el diseño que manda Creativos queda como el estilo de la mesa', { t1, flyer: ms.flyer });
check((await flyersPendientes(mo, deps)).length === 0, 'sin orador todavía no se arma el flyer');
// 4) con orador con foto: se arma, se sube y se manda a aprobar
await ponerOrador(A, { nombre: 'Ana Pérez', id: 'o-ana' });
const h1 = await flyersPendientes(mo, deps);
const fa1 = ev('sA').flyerAuto;
check(h1.length === 1 && fa1?.estado === 'por_aprobar' && fa1.version === 1 && nube.has(fa1.url), 'con orador y foto arma el flyer y lo sube', fa1);
const img = await Image.decode(nube.get(fa1.url));
check(img.width === 1080 && img.height === 1350, 'el flyer es de 1080 × 1350', [img.width, img.height]);
await mo.sync();
const p3 = msgs('SER-03', A.id);
check(p3.length === 1 && p3[0].telefono === CRE && p3[0].texto.includes(fa1.url) && p3[0].botones.map(b => b.t).join() === 'Aprobar,Otro estilo,Lo hago yo', 'se lo manda a Creativos con el link y tres botones', p3.map(m => m.texto + ' | ' + JSON.stringify(m.botones)));
check((await flyersPendientes(mo, deps)).length === 0, 'no lo vuelve a armar mientras espera la respuesta');
// 5) «Otro estilo» → manda el fondo nuevo → se rehace (versión 2) y se vuelve a mandar
await mo.boton(CRE, p3[0].id, 1);
check(ev('sA').flyerAuto.estado === 'otro_estilo', '«Otro estilo» deja el flyer esperando el diseño nuevo');
const t2 = await recibirImagen(CRE, media(await png(1200, 1500, 0x7a1c8cff), 'image/png'), mo, deps);
check(/Recibido el diseño/.test(t2 || '') && ev('sA').flyerAuto.estado === 'rehacer', 'con el diseño nuevo el flyer queda para rehacer', ev('sA').flyerAuto);
await flyersPendientes(mo, deps); await mo.sync();
const fa2 = ev('sA').flyerAuto; const p3b = msgs('SER-03', A.id);
check(fa2.version === 2 && fa2.estado === 'por_aprobar' && fa2.fondo === mo.S.mesas[0].flyer.fondo && p3b.length === 2, 'lo rehace con el estilo nuevo y lo manda otra vez', { fa2, n: p3b.length });
// 6) «Aprobar» → aprobado, tareas de Creativos hechas, aviso a Redes sociales
const ult = p3b.find(m => m.texto.includes(fa2.url));
await mo.boton(CRE, ult.id, 0); await mo.esperar();
const fa3 = ev('sA').flyerAuto;
const tc = mo.S.tareas.filter(t => t.eventoId === A.id && t.comite === 'Creativos' && /^Flyer/.test(t.titulo));
check(fa3.estado === 'aprobado' && fa3.aprobadoPor === 'Cris Creativos', '«Aprobar» deja el flyer aprobado', fa3);
check(tc.length === 2 && tc.every(t => t.estado === 'hecho'), 'y marca hechas las tareas del flyer de Creativos', tc.map(t => t.titulo + ':' + t.estado));
const p4 = msgs('SER-04', A.id);
check(p4.length === 1 && p4[0].telefono === RED && p4[0].texto.includes(fa2.url), 'y le pasa el flyer a Redes sociales para publicarlo', p4.map(m => m.paraNombre));
// 7) «Lo hago yo» en el otro evento → Creativos manda su flyer → queda oficial
await ponerOrador(B, { nombre: 'Ana Pérez', id: 'o-ana' });
await flyersPendientes(mo, deps); await mo.sync();
const pB = msgs('SER-03', B.id);
// 7a) si Creativos no aprueba: recordatorio a las 24 h y a la capitana a las 48 h, con los mismos botones
const ponerFa = (e, cambios) => { const x = ev(e); mo.aplicar([{ col: 'eventos', id: x.id, mesa_id: x.mesaId, data: (({ id: _x, ...d }) => ({ ...d, flyerAuto: { ...d.flyerAuto, ...cambios } }))(x) }]); };
await mo.sync(); check(msgs('SER-03', B.id).length === 1, 'recién enviado no recuerda nada');
ponerFa('sB', { cuando: atras(25) }); await mo.sync();
let r3 = msgs('SER-03', B.id);
check(r3.length === 2 && r3[1].telefono === CRE && /Te recuerdo el flyer/.test(r3[1].texto) && r3[1].botones.length === 3, 'a las 24 h sin aprobar, se lo recuerda a Creativos con los botones', r3.map(m => m.paraNombre + ': ' + m.texto.slice(0, 50)));
ponerFa('sB', { cuando: atras(49) }); await mo.sync();
r3 = msgs('SER-03', B.id);
check(r3.length === 3 && r3[2].telefono === CAP && /sigue sin aprobar/.test(r3[2].texto) && r3[2].botones[0].k === 'faOk', 'a las 48 h se lo pasa a la capitana, que también puede aprobarlo', r3.map(m => m.paraNombre));
await mo.sync(); check(msgs('SER-03', B.id).length === 3, 'cada aviso sale una sola vez');
await mo.boton(CRE, pB[0].id, 2);
check(ev('sB').flyerAuto.estado === 'propio', '«Lo hago yo» espera el flyer de Creativos');
const t3 = await recibirImagen(CRE, media(await png(1080, 1350, 0x222222ff), 'image/jpeg'), mo, deps);
const faB = ev('sB').flyerAuto;
check(/flyer oficial/.test(t3 || '') && faB.estado === 'aprobado' && faB.propio === true && /propio/.test(faB.url), 'el flyer que manda Creativos queda como el oficial', { t3, faB });
check(mo.S.mesas[0].flyer.fondo === fa2.fondo, 'un flyer propio no cambia el estilo de la mesa');
// 8) la foto del orador que no la tenía
const t4 = await recibirImagen(ORA, media(await png(400, 400, 0x00ff00ff), 'image/jpeg'), mo, deps);
const ob = mo.S.oradores.find(o => o.id === 'o-sin');
check(/Gracias, Beto/.test(t4 || '') && /^https:\/\/pub\/flyers\/oradores\//.test(ob.foto || ''), 'la foto que manda el orador queda en el banco de oradores', { t4, foto: ob.foto });
check((await recibirImagen(ORA, media(await png(10, 10, 0xff)), mo, deps)) === null, 'cuando ya tiene foto, otra imagen suya no se toma');
check((await recibirImagen(CRE, media(new Uint8Array([1, 2, 3]), 'application/pdf'), mo, deps)) === null, 'sin nada pendiente, una imagen de Creativos sigue su camino normal');

// Tope diario: si a Creativos ya le tocan 3 recordatorios de tareas, el pedido del flyer sale primero y lo que espera es un recordatorio
{
  const M = mo.M, S = mo.S, conv = 'p-cre', t0 = new Date('2027-01-04T20:00:00Z');   // 3:00 p. m. en Bogotá
  const base = { dir: 'out', estado: 'programado', conv, para: conv, telefono: CRE, mesaId: 'leadership-digital', cat: 'utility', cuando: '2027-01-04T19:00:00.000Z', texto: 'x' };
  mo.aplicar(S.mensajes.filter(m => m.conv === conv && m.dir === 'out').map(({ id, ...d }) => ({ col: 'mensajes', id, mesa_id: 'leadership-digital', data: { ...d, estado: 'viejo', enviado: null } })));
  const nuevos = [1, 2, 3].map(i => ({ ...base, id: 'tp-tar' + i, codigo: 'TAR-01', clave: 'tp-tar' + i })).concat([{ ...base, id: 'tp-ser', codigo: 'SER-05', clave: 'tp-ser', cuando: '2027-01-04T19:30:00.000Z' }]);
  mo.aplicar(nuevos.map(({ id, ...d }) => ({ col: 'mensajes', id, mesa_id: 'leadership-digital', data: d })));
  M.waDespachar(t0); await mo.esperar();
  const est = id => mo.S.mensajes.find(m => m.id === id)?.estado;
  check(M.waPrio({ codigo: 'SER-05' }) < M.waPrio({ codigo: 'TAR-01' }), 'el pedido del flyer tiene más prioridad que un recordatorio de tarea');
  check(est('tp-ser') === 'enviado' && nuevos.filter(m => est(m.id) === 'enviado').length === 3 && nuevos.filter(m => est(m.id) === 'programado').length === 1,
    'con el tope de 3 al día, sale el pedido del flyer y el recordatorio que sobra queda para mañana', nuevos.map(m => [m.id, est(m.id)]));
}

const ko = R.filter(x => !x).length; console.log(`RESUMEN flyer automático: ${R.length - ko} PASS · ${ko} FAIL`); process.exit(ko ? 1 : 0);
