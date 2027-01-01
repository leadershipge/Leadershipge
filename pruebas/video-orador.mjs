// Video del orador, de punta a punta sin Meta, Supabase ni GitHub (datos ficticios): el asistente lo pide con qué decir según
// el evento → el orador lo manda por WhatsApp → pasa por la cola de edición → Comunicaciones lo corrige, lo aprueba y recibe todo.
// Uso: node pruebas/video-orador.mjs
import { parseHTML } from 'linkedom';
import { MARCADO, CODIGO } from '../supabase/functions/_compartido/portal.js';
import { crearMotor } from '../supabase/functions/_compartido/motor.ts';
import { aGraph, duracionVideo, leerWebhook } from '../supabase/functions/_compartido/meta.ts';
import { procesarCron, procesarVideo, procesarWebhook } from '../supabase/functions/_compartido/servidor.ts';
import { alertas, aplicarCambios, corregir, subtitulos, tramos } from '../video/montaje.mjs';
import { ancho, camara, enumeracion, momentos, ubicar } from '../video/direccion.mjs';
import { contraste, tintas } from '../video/composicion.mjs';

const R = []; const check = (c, m, d) => { R.push(!!c); console.log((c ? 'PASS ' : 'FAIL ') + m + (!c && d != null ? '  :: ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 700) : '')); };
// Reloj fijo: miércoles 6 de enero de 2027, 11:00 a. m. en Colombia
const RD = Date; let T0 = RD.parse('2027-01-06T16:00:00Z') - RD.now(); const ahora = () => RD.now() + T0; const pasa = h => { T0 += h * 36e5; };
globalThis.Date = class extends RD { constructor(...a) { a.length ? super(...a) : super(RD.now() + T0); } static now() { return RD.now() + T0; } };
const iso = h => new Date(Date.now() + h * 36e5).toISOString();
// MP4 de mentira: solo la cabecera con la duración
const mp4 = seg => { const b = new Uint8Array(200), v = new DataView(b.buffer); b.set([0x6d, 0x76, 0x68, 0x64], 60); v.setUint32(76, 1000); v.setUint32(80, seg * 1000); return b; };

const M1 = 'mesa-x', M2 = 'mesa-y', T = { ana: '573000000611', beto: '573000000612', caro: '573000000613', com: '573000000601', com2: '573000000602', log: '573000000603' };
const ev = (id, tipo, o, fecha, x) => ({ id, mesa_id: M1, data: { mesaId: M1, tipo, nombre: 'Evento ' + id, fecha, horaApertura: '13:45', horaInicio: '14:00', hora: '2:00 PM', lugar: 'Auditorio Central', orador: o[1], oradorId: o[0], estado: 'PLANEACION', aprobado: { por: 'x', cuando: iso(-200) }, oradorConfirmado: true, oradorEstado: 'confirmado', oradorConfirmadoPor: { por: o[1], cuando: iso(-24) }, ...x } });
const pers = (id, mesaId, nombre, comite, telefono) => ({ id, mesa_id: mesaId, data: { mesaId, nombre, rol: 'Coordinador de comité', comite, telefono: '+' + telefono } });
const docs = {
  mesas: [{ id: M1, mesa_id: M1, data: { nombre: 'Mesa de prueba', ciudad: 'Pereira', pais: 'Colombia' } }, { id: M2, mesa_id: M2, data: { nombre: 'Otra mesa', ciudad: 'Cali', pais: 'Colombia' } }],
  personas: [pers('p-com', M1, 'Cami Comunica', 'Comunicaciones', T.com), pers('p-com2', M2, 'Otra Comunica', 'Comunicaciones', T.com2), pers('p-log', M1, 'Lalo Logística', 'Logística', T.log)],
  oradores: [['o-ana', 'Ana Pérez', T.ana, 'Diamante'], ['o-beto', 'Beto Ruiz', T.beto, 'Oro'], ['o-caro', 'Caro Díaz', T.caro, 'Platino']].map(([id, nombre, w, rango]) => ({ id, mesa_id: null, data: { nombre, whatsapp: '+' + w, rango } })),
  eventos: [ev('A', 'super-meeting', ['o-ana', 'Ana Pérez'], '2027-01-23'), ev('B', 'academia', ['o-beto', 'Beto Ruiz'], '2027-01-26'), ev('C', 'super-sabado', ['o-caro', 'Caro Díaz'], '2027-01-30')],
};
const mo = await crearMotor({ parseHTML, marcado: MARCADO, codigo: CODIGO, docs, persistir: () => { }, app: 'https://app.ejemplo/' });
const E = id => mo.S.eventos.find(e => e.id === id), msgs = (c, id) => mo.S.mensajes.filter(m => m.codigo === c && m.eventoId === id);
// Meta y almacén de mentira
const graph = [], media = new Map(), nube = new Map(), ses = new Map(), entr = [], env = new Set(); let nW = 0;
const almacen = {
  entranteNuevo: async e => { entr.push(e); return true; }, entranteListo: async (_w, n) => { ultNota = n; }, ultimaEntrada: async t => entr.filter(e => e.de === t).at(-1)?.cuando || null,
  sesion: async c => ses.get(c) || null, guardarSesion: async (c, s) => { ses.set(c, JSON.parse(JSON.stringify(s))); }, envioNuevo: async id => !env.has(id) && !!env.add(id), envioListo: async () => { }, estadoEnvio: async () => { },
  ajustes: async () => ({ envio_real: true }), subirMedia: async (r, b, mime) => { nube.set(r, { b, mime }); return 'https://nube.ejemplo/' + r; },
  linksVideo: async r => ({ subir: 'https://nube.ejemplo/subir/' + r }), linkLectura: async r => nube.has(r) ? 'https://nube.ejemplo/' + r : null,
}; let ultNota = '';
const ctx = { almacen, motor: async () => mo, meta: { token: 't', phoneId: '1' }, app: 'https://app.ejemplo/', ahora, ia: async () => 'RESPUESTA DE LA IA', fetch: async (u, i) => {
  if (i?.method === 'POST') { graph.push(JSON.parse(i.body)); return new Response(JSON.stringify({ messages: [{ id: 'w' + graph.length }] })); }
  const k = u.split('/').pop(); return u.includes('graph.facebook') ? new Response(JSON.stringify({ url: 'https://media.ejemplo/' + k, mime_type: media.get(k).mime })) : new Response(media.get(k).b);
} };
const llega = async (de, m) => { const n = graph.length; await procesarWebhook({ entry: [{ changes: [{ value: { messages: [{ id: 'in' + ++nW, from: de, timestamp: Math.floor(Date.now() / 1000), ...m }] } }] }] }, ctx); return graph.slice(n); };
const texto = (de, t) => llega(de, { type: 'text', text: { body: t } });
const video = (de, seg, x = {}) => { const id = 'v' + nW; media.set(id, { b: x.b || mp4(seg), mime: x.mime || 'video/mp4' }); return llega(de, x.doc ? { type: 'document', document: { id, mime_type: x.mime || 'video/mp4', filename: 'clip.mov' } } : { type: 'video', video: { id, mime_type: 'video/mp4' } }); };
// Toca un botón del último mensaje que recibió esa persona (interactivo o plantilla)
const toca = (de, t) => { for (const g of graph.filter(x => x.to === de).reverse()) {
  if (g.type === 'interactive') { const b = g.interactive.action.buttons?.find(b => b.reply.title === t); if (b) return llega(de, { type: 'interactive', interactive: { type: 'button_reply', button_reply: { id: b.reply.id, title: t } } }); }
  if (g.type === 'template') { const P = mo.M.WA27.CAT27.find(p => p[0] === g.template.name), i = P[5].indexOf('QR:' + t); const c = i >= 0 && g.template.components.find(c => c.type === 'button' && c.index === String(i)); if (c) return llega(de, { type: 'button', button: { payload: c.parameters[0].payload, text: t } }); } }
  throw new Error('no hay botón ' + t); };
const cron = async () => { const n = graph.length; await procesarCron(ctx); return graph.slice(n); };
const cola = b => procesarVideo(b, ctx);
const termina = async (t, r = {}) => { nube.set(t.subir.split('/subir/')[1], { b: new Uint8Array(9) }); return cola({ accion: 'entregar', id: t.id, version: t.version, resultado: { segundos: 26.3, original: 30, texto: 'Hola, soy Ana Pérez. Nos vemos en la Super Metin de Pereira, o sea, va a estar muy bueno.', alertas: [], notas: [], ...r } }); };
const cuerpo = g => g.text?.body || g.interactive?.body?.text || g.video?.caption || g.image?.caption || (g.template ? g.template.name : '');

// 1) Se lo pide con el contexto de cada evento
await cron(); await cron();
check(!msgs('ORA-10', 'C').length, 'Súper Sábado no lo hacemos nosotros: no pide video');
const pA = msgs('ORA-10', 'A')[0], pB = msgs('ORA-10', 'B')[0];
check(pA && /socios e invitados/.test(pA.texto) && pB && /socios solamente/.test(pB.texto), 'al día siguiente de confirmar le pide el video: Super Meeting para socios e invitados, Academia solo socios', [pA?.texto, pB?.texto]);
if (!graph.some(g => g.to === T.ana && /orador_video/.test(cuerpo(g)))) { pasa(21); await cron(); }
check(graph.some(g => g.to === T.ana && g.template?.name === 'la_orador_video'), 'sale con su plantilla de Meta', graph.filter(g => g.to === T.ana).map(cuerpo));
let r = await toca(T.ana, 'Ver qué decir'); let t = cuerpo(r[0]);
check(/sábado 23 de enero a las 2:00 p\. m\./.test(t) && /Auditorio Central, Pereira/.test(t) && /socios e invitados/.test(t) && /Ana Pérez/.test(t) && /30 segundos/.test(t) && /No prometas ingresos/.test(t) && t.length < 4096, 'le explica qué decir: fecha con AM/PM, lugar, para quién y ejemplo', t);
r = await toca(T.beto, 'Ver qué decir'); check(/No es para invitados/.test(cuerpo(r[0])) && !/trae a esa persona/.test(cuerpo(r[0])), 'el de Academia le habla solo a los socios', cuerpo(r[0]));
check(/Guadalajara/.test(JSON.stringify(mo.M.vidGuion({ ...E('A'), ciudad: 'Guadalajara', pais: 'México' }))) && !/Pereira/.test(JSON.stringify(mo.M.vidGuion({ ...E('A'), ciudad: 'Guadalajara', pais: 'México' }))), 'si el evento es en otra ciudad, el guion dice esa y no la de la mesa', mo.M.vidGuion({ ...E('A'), ciudad: 'Guadalajara', pais: 'México' }));
const tipos = Object.keys(mo.M.VID_TIPOS), G = tp => mo.M.vidGuion({ ...E('A'), tipo: tp, tema: 'Un tema' });
check(tipos.length === 11 && new Set(tipos.map(G)).size === 11 && tipos.every(k => !/undefined|NaN/.test(G(k))), 'cada tipo de evento tiene su propio guion', tipos);
check(tipos.every(k => { const n = G(k).split('_')[1].split(/\s+/).length; return n > 40 && n < 85; }), 'los ejemplos caben en 30 segundos', tipos.map(k => k + ' ' + G(k).split('_')[1].split(/\s+/).length));
check(['master-wellness', 'jueves-bienestar'].every(k => /cura, trata o previene/.test(G(k))), 'en los de bienestar avisa que no se habla de curas');
check(['master-wellness', 'master-financiera', 'master-class'].every(k => /Es para invitados y es educación/.test(G(k)) && !/negocio|diamante|\brango/i.test(G(k).replace(/• Es para invitados.*/, ''))), 'las Masterclass son educación para invitados: ni negocio ni rangos');
check(/ni menciones tu rango/.test(G('super-meeting')) && !/Diamante/.test(G('super-meeting')), 'en Super Meeting el guion pide no mencionar el rango');
check(/Zoom/.test(G('sala-vip')) && !/Pereira/.test(G('sala-vip')) && /Oro en adelante/.test(G('sala-vip')), 'Sala VIP: virtual y de Oro en adelante', G('sala-vip'));

// 2) Recibe el video
check(duracionVideo(mp4(24)) === 24 && duracionVideo(new Uint8Array(50)) === 0, 'lee cuánto dura el video');
check(leerWebhook({ entry: [{ changes: [{ value: { messages: [{ id: 'x', from: '57', type: 'document', document: { id: '1', mime_type: 'video/quicktime' } }] } }] }] }).mensajes[0].media.tipo === 'video', 'también lo recibe si lo mandan como documento');
r = await video(T.ana, 75); check(/dura 75 segundos/.test(cuerpo(r[0])) && !E('A').video, 'si dura más de la cuenta, pide uno más corto', cuerpo(r[0]));
r = await video(T.ana, 28); check(/Recibido, Ana/.test(cuerpo(r[0])) && E('A').video?.estado === 'en_cola' && E('A').video.seg === 28, 'recibe el video y lo pone en cola', [cuerpo(r[0]), E('A').video]);
check([...nube.keys()].every(k => k.split('/')[1] === M1) && [...nube.values()][0].mime === 'video/mp4', 'queda guardado en la carpeta de su mesa', [...nube.keys()]);
check(!E('A').oraMaterial27, 'no lo confunde con las diapositivas');
r = await video(T.log, 20); check(/solo recibo el video de los oradores/.test(cuerpo(r[0])), 'a quien no es orador le explica', cuerpo(r[0]));
r = await video(T.com2, 20); check(/solo recibo/.test(cuerpo(r[0])), 'Comunicaciones de otra mesa no puede meter un video aquí');

// 3) Cola de edición
check((await cola({ accion: 'hay' })).body.hay === true && E('A').video.estado === 'en_cola', 'el editor puede mirar si hay trabajo sin tomarlo');
let tr = (await cola({ accion: 'tomar' })).body.trabajo;
check(tr?.id === 'A' && tr.pedido.titulo === 'Super Meeting Pereira' && tr.pedido.fecha.dia === '23' && tr.pedido.orador === 'Ana Pérez' && tr.pedido.rango === '' && !JSON.stringify(tr.pedido).includes('Diamante') && tr.pedido.titular.a === 'SÚPER' && tr.pedido.fecha.horaSola === '2:00 PM' && tr.pedido.apertura === '1:45 PM' && tr.pedido.color.acento === '#D7141A' && tr.pedido.nota === 'Socios e invitados', 'el editor recibe el pedido con los datos y el color del evento', tr);
check((await cola({ accion: 'tomar' })).body.trabajo === null, 'no se edita dos veces a la vez');
check((await cola({ accion: 'entregar', id: 'A', version: tr.version, resultado: {} })).status === 409, 'sin archivo no se da por entregado');
check((await termina(tr)).status === 200 && E('A').video.estado === 'por_aprobar', 'el video editado queda por aprobar', E('A').video);
check((await termina({ ...tr, version: 9 })).status === 409, 'una versión vieja no reemplaza a la nueva');
r = await cron(); let c = graph.filter(g => g.to === T.com).at(-1);
check(msgs('COM-02', 'A').length === 1 && msgs('COM-02', 'A')[0].telefono === '+' + T.com, 'le avisa a Comunicaciones de esa mesa', msgs('COM-02', 'A'));
check(!graph.some(g => g.to === T.com2 && /video_aprobar/.test(cuerpo(g))), 'y no a la otra mesa');
check(c?.template?.name === 'la_video_aprobar', 'fuera de las 24 horas sale con plantilla', c);
const v2 = aGraph(msgs('COM-02', 'A')[0], { plantillas: mo.M.WA27.CAT27, app: '', ventana: true }).cuerpo;
check(v2.interactive?.header?.video?.link === E('A').video.url && v2.interactive.action.buttons.length === 3, 'dentro de la conversación llega el video con los tres botones', v2);

// 4) Pide un cambio y lo aprueba
r = await toca(T.com, 'Pedir cambio'); check(/Super Metin/.test(cuerpo(r[0])), 'al pedir cambio le muestra lo que dice el video', cuerpo(r[0]));
r = await texto(T.com, 'ponle música de fondo por favor y que se vea más alegre'); check(/no lo sé hacer solo/.test(cuerpo(r[0])) && E('A').video.estado === 'por_aprobar', 'lo que no sabe hacer lo dice claro (y no lo contesta la IA)', cuerpo(r[0]));
r = await texto(T.com, 'donde dice Super Metin debe decir Super Meeting'); check(/«Super Metin» queda «Super Meeting»/.test(cuerpo(r[0])) && E('A').video.estado === 'en_cola' && E('A').video.version === 2, 'entiende la corrección y lo manda a editar otra vez', [cuerpo(r[0]), E('A').video]);
tr = (await cola({ accion: 'tomar' })).body.trabajo; check(tr.pedido.cambios.reemplazos[0].a === 'Super Meeting', 'el editor recibe la corrección', tr.pedido.cambios);
await termina(tr, { texto: 'Hola, soy Ana Pérez.' }); await cron(); check(msgs('COM-02', 'A').length === 2, 'le manda la versión nueva para aprobar');
r = await toca(T.com, 'Aprobar video'); check(E('A').video.estado === 'aprobado' && /Falta aprobar el flyer/.test(cuerpo(r[0])), 'aprueba el video; el paquete espera al flyer', cuerpo(r[0]));
// Flyer listo y aprobado
const fl = async v => { const e = E('A'); await mo.M.upd('eventos', 'A', { flyerListo: { url: 'https://nube.ejemplo/flyer' + v + '.png', clave: mo.M.flyClave(e), version: v, cuando: iso(0) } }); };
await fl(1); await mo.M.upd('eventos', 'A', { flyerAprob: { por: 'Cami', cuando: iso(0), datos: null } });
for (const x of mo.S.tareas.filter(x => x.eventoId === 'A')) await mo.M.upd('tareas', x.id, { estado: 'hecho' });
check((await cola({ accion: 'tomar' })).body.trabajo === null && E('A').video.estado === 'aprobado', 'cuando el flyer sale después, el video aprobado sigue sirviendo');
pasa(24); await cron(); r = await toca(T.com, 'Recibir todo');
check(r.some(g => g.type === 'video' && g.video.link === E('A').video.url) && r.some(g => g.type === 'image' && /flyer1/.test(g.image.link)), 'al aprobar recibe el video y el flyer', r);
t = cuerpo(r.at(-1)); check(/Super Meeting Pereira/.test(t) && !/Diamante/.test(t) && /Sábado 23 de enero, 2:00 p\. m\./.test(t) && /socios e invitados/.test(t), 'y el texto listo para publicar', t);
await cron(); check(msgs('COM-03', 'A').length === 1, 'no se lo manda dos veces', msgs('COM-03', 'A'));
check(!graph.some(g => g.type === 'video' && g.to !== T.com), 'el video no le llega a nadie más: nada se publica solo');
await mo.M.upd('eventos', 'A', { lugar: 'Hotel Nuevo' }); await fl(2);
tr = (await cola({ accion: 'tomar' })).body.trabajo; check(tr?.version === 3 && tr.pedido.lugar === 'Hotel Nuevo' && !E('A').video.aprobado, 'si cambia el lugar se rehace y toca aprobarlo otra vez', tr); await termina(tr);

// 5) Lo que puede salir mal
await video(T.beto, 25); tr = (await cola({ accion: 'tomar' })).body.trabajo; await cola({ accion: 'fallo', id: tr.id, version: tr.version, motivo: 'sin_audio' }); r = await cron();
check(E('B').video.estado === 'repetir' && msgs('ORA-10', 'B').some(m => /llegó sin sonido/.test(m.texto)), 'si llegó sin sonido, le pide otra toma al orador', msgs('ORA-10', 'B').map(m => m.texto));
await video(T.beto, 25); for (let i = 0; i < 4; i++) { const x = (await cola({ accion: 'tomar' })).body.trabajo; if (x) await cola({ accion: 'fallo', id: x.id, version: x.version, motivo: 'edicion' }); }
await cron(); check(E('B').video.estado === 'fallo' && msgs('COM-02', 'B').some(m => /no se pudo editar/.test(m.texto)), 'si la edición falla tres veces, avisa a Comunicaciones', E('B').video);
await video(T.beto, 25); tr = (await cola({ accion: 'tomar' })).body.trabajo; pasa(1); tr = (await cola({ accion: 'tomar' })).body.trabajo; check(tr?.id === 'B', 'si el editor se cae a la mitad, otro lo retoma a los 45 minutos');
await termina(tr, { alertas: ['Habla de ingresos: revísalo.'] }); await cron(); check(msgs('COM-02', 'B').some(m => /Habla de ingresos/.test(m.texto)), 'avisa si el orador prometió ingresos o curas');
await mo.M.upd('eventos', 'B', { orador: 'Caro Díaz', oradorId: 'o-caro' }); check(!mo.M.vidDe(E('B')) , 'si cambia el orador, el video viejo ya no vale');
const sinPlantilla = mo.S.mensajes.filter(m => /^(ORA-10|COM-0[23])$/.test(m.codigo)).filter(m => !aGraph(m, { plantillas: mo.M.WA27.CAT27, app: '', ventana: false }).plantilla?.match(/video/)); check(!sinPlantilla.length, 'todos los avisos cuadran con su plantilla de Meta', sinPlantilla.map(m => m.texto));

// 6) Cortes y subtítulos
const W = (s, t0 = 0) => s.split(' ').map((t, i) => ({ t, i: t0 + i * .3, f: t0 + i * .3 + .28 }));
check(corregir(W('en la super metin de medellin'), ['Super Meeting', 'Medellín']).map(x => x.t).join(' ') === 'en la Super Meeting de Medellín', 'corrige los nombres propios con los datos del evento', corregir(W('en la super metin de medellin'), ['Super Meeting', 'Medellín']).map(x => x.t).join(' '));
const cam = aplicarCambios(W('hola o sea nos vemos en Cali'), { reemplazos: [{ de: 'Cali', a: 'Pereira' }], quitar: ['o sea'] });
check(cam.palabras.filter(p => !p.x && !p.fuera && !p.quitar).map(p => p.t).join(' ').includes('Pereira'), 'aplica las correcciones pedidas', cam);
const TT = tramos([...W('uno dos tres cuatro'), ...W('cinco seis siete ocho', 4)], [{ i: 1.2, f: 3.95 }], 5.5); check(TT.reduce((a, x) => a + x.f - x.i, 0) < 3.6, 'corta los silencios largos', TT);
check(subtitulos(W('vamos a hablar de negocio y de equipo'), ['negocio']).every(g => g.w.length <= 5 && g.w.map(x => x.t).join(' ').length <= 24), 'los subtítulos van de pocas palabras', subtitulos(W('vamos a hablar de negocio y de equipo'), ['negocio']));
check(alertas(W('vas a ganar 5 millones al mes')).length && !alertas(W('nos vemos el sábado en Medellín')).length, 'detecta promesas de ingresos');

check(alertas(W('soy diamante y te hablo del negocio'), { educacion: true }).length === 1 && alertas(W('hola soy diamante'), { rango: '' }).length === 1 && !alertas(W('hola soy diamante'), { rango: 'Diamante' }).length, 'avisa si hablan de rango o de negocio donde no va');
check(corregir(W('My nombre es Ana el 19 de December,')).map(x => x.t).join(' ') === 'Mi nombre es Ana el 19 de diciembre,', 'corrige palabras que el reconocedor devuelve en inglés', corregir(W('My nombre es Ana el 19 de December,')).map(x => x.t).join(' '));

// 7) Dirección: qué se vuelve grande, cuándo y dónde
const D1 = W('En el 2027 vamos a construir patrimonio. Mi nombre es Ana Pérez y te invito a la Super Meeting donde hablaremos de activos, ingresos pasivos, residuales. Nos vemos el 23 de enero en Pereira. No se trata de cuánto dinero ganas sino de una vida en libertad.').map(x => ({ ...x, i: x.i * 1.35, f: x.f * 1.35 })), pD = { orador: 'Ana Pérez', nombres: ['Super Meeting'], fecha: { dia: '23', mes: 'enero' }, titular: { arriba: 'EVENTO', a: 'SÚPER', b: 'MEETING' }, destacar: [] }, dD = D1.at(-1).f + 1.2;
const lis = enumeracion(D1); check(lis?.filas.map(x => x.t).join('|') === 'Activos|Ingresos pasivos|Residuales', 'cuando enumera tres cosas arma la lista', lis);
const MM = momentos(D1, dD, pD), gr = MM.filter(m => /titulo|fecha|palabra/.test(m.tipo)); check(['titulo', 'fecha', 'nombre', 'lista'].every(k => MM.filter(m => m.tipo === k).length === 1) && gr.some(m => m.grande === '2027') && gr.some(m => m.grande === 'PATRIMONIO' || m.grande === 'LIBERTAD'), 'saca en grande el evento, la fecha y las palabras con fuerza', MM.map(m => [m.tipo, m.grande, m.i, m.f]));
check(gr.every((m, k) => !k || m.i >= gr[k - 1].f) && gr.every(m => m.f <= dD), 'las palabras grandes no se pisan', gr.map(m => [m.i, m.f]));
check(!MM.some(m => /DINERO|GANAS/.test(m.grande || '')), 'nunca resalta plata ganada');
const cm = camara(D1, [0], dD, MM), med = top => Array.from({ length: 200 }, (_, k) => ({ t: k / 6, top, ancho: 330, luz: 190, var: 20 }));
check(cm.every((c, k) => !k || c.i >= cm[k - 1].f - .001) && cm.slice(1).every(c => !gr.some(m => c.i > m.i && c.i < m.f)), 'la cámara no salta con una palabra grande en pantalla', cm);
const lejos = ubicar(MM, med(560), cm, pD).filter(m => m.modo), cerca = ubicar(MM, med(150), cm, pD).filter(m => m.modo);
check(lejos.every(m => m.modo === 'atras' && m.y >= 140) && cerca.length === 2 && cerca.every(m => m.modo === 'pecho' && m.y > 1300), 'con aire arriba va detrás de la cabeza; en un plano cerrado va en el pecho', [lejos, cerca].map(L => L.map(m => [m.modo, m.y])));
check(lejos.filter(m => m.grande).every(m => ancho(m.grande) * m.fs <= 1000), 'la palabra grande cabe en el ancho');
check(tipos.every(k => { const [a, b] = mo.M.VID_TIPOS[k].color, c = tintas({ fondo: a, acento: b }); return contraste(c.papel, '#F6F6F7') >= 3.9 && contraste(c.oscuro, '#26282C') >= 3.3; }), 'el color de cada evento se lee en el cierre y sobre el video');

const ko = R.filter(x => !x).length; console.log(`RESUMEN video del orador: ${R.length - ko} PASS · ${ko} FAIL`); process.exit(ko ? 1 : 0);
