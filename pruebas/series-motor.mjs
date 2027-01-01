// Eventos semanales en el motor del servidor (wa-cron): crea el evento de la semana con sus tareas, una sola vez,
// y pide el orador al capitán de Oradores (SER-01). Con orador asignado, el motor lo invita (ORA-01).
// Uso: node pruebas/series-motor.mjs
import { parseHTML } from 'linkedom';
import { MARCADO, CODIGO } from '../supabase/functions/_compartido/portal.js';
import { crearMotor } from '../supabase/functions/_compartido/motor.ts';
import { aGraph } from '../supabase/functions/_compartido/meta.ts';

const R = []; const check = (c, m, d) => { R.push(!!c); console.log((c ? 'PASS ' : 'FAIL ') + m + (!c && d != null ? '  :: ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 400) : '')); };
const bog = new Date(Date.now() - 5 * 3600e3);
const ymd = d => d.toISOString().slice(0, 10);
const manana = new Date(bog.getTime() + 864e5);
const DIA = manana.getUTCDay();
const docs = {
  mesas: [
    { id: 'leadership-digital', mesa_id: 'leadership-digital', data: { nombre: 'Mesa digital Leadership', ciudad: 'Virtual', pais: 'Colombia', clase: 'digital',
      series: [{ id: 'sAcad', nombre: 'Academia Global', dia: DIA, hora: '20:00', tipo: 'virtual', lugar: 'https://zoom.us/j/1', activa: true, desde: ymd(bog) },
               { id: 'sVieja', nombre: 'Ya no va', dia: DIA, hora: '19:00', tipo: 'virtual', activa: false }] } },
  ],
  personas: [
    { id: 'p-cap', mesa_id: 'leadership-digital', data: { mesaId: 'leadership-digital', nombre: 'Carla Capitana', rol: 'Capitán', telefono: '+573000000301' } },
    { id: 'p-ora', mesa_id: 'leadership-digital', data: { mesaId: 'leadership-digital', nombre: 'Oscar Oradores', rol: 'Coordinador de comité', comite: 'Oradores', telefono: '+573000000302' } },
    { id: 'p-cre', mesa_id: 'leadership-digital', data: { mesaId: 'leadership-digital', nombre: 'Cris Creativos', rol: 'Coordinador de comité', comite: 'Creativos', telefono: '+573000000303' } },
  ],
};
const escrituras = [];
const mo = await crearMotor({ parseHTML, marcado: MARCADO, codigo: CODIGO, docs, persistir: e => { escrituras.push(e); }, app: 'https://app.ejemplo/' });

await mo.sync();
const id = 'serie-sAcad-' + ymd(manana);
const ev = mo.S.eventos.find(e => e.id === id);
check(ev, 'crea el evento semanal de mañana', mo.S.eventos.map(e => e.id));
check(ev && ev.estado === 'PLANEACIÓN' && ev.formato === 'Virtual' && ev.horaInicio === '20:00' && ev.lugar === 'https://zoom.us/j/1' && ev.serieId === 'sAcad', 'aprobado, virtual, a las 20:00, con el link de Zoom', ev);
check(ev && ev.comites.join() === 'Oradores,Creativos,Streaming,Redes sociales,Video', 'con los comités de la mesa digital', ev?.comites);
const ts = mo.S.tareas.filter(t => t.eventoId === id);
check(ts.length >= 10 && ['Creativos', 'Streaming', 'Redes sociales', 'Video', 'Oradores'].every(c => ts.some(t => t.comite === c)), 'con tareas para cada comité', ts.map(t => t.comite + ':' + t.titulo));
check(escrituras.some(e => e.col === 'eventos' && e.id === id) && escrituras.some(e => e.col === 'tareas'), 'el evento y las tareas se guardan en la base');
check(!mo.S.eventos.some(e => e.serieId === 'sVieja'), 'una serie inactiva no crea eventos');
const n1 = mo.S.eventos.filter(e => e.serieId === 'sAcad').length;
await mo.sync(); await mo.sync();
check(mo.S.eventos.filter(e => e.serieId === 'sAcad').length === n1, 'correr el motor otra vez no duplica el evento', n1);
check(n1 >= 1 && n1 <= 2, 'solo crea los de los próximos 8 días', n1);

const ser = mo.S.mensajes.filter(m => m.codigo === 'SER-01' && m.eventoId === id);
check(ser.length === 1 && ser[0].paraNombre === 'Oscar Oradores' && /no tiene orador/.test(ser[0].texto) && /nombre y su WhatsApp/.test(ser[0].texto), 'le pide el orador al capitán de Oradores', ser.map(m => m.paraNombre + ': ' + m.texto));
const PL = [['la_mensaje_nuevo', 'AVISO', 'UTILITY', 'Hola, {{1}}. Tienes un mensaje nuevo sobre «{{2}}» en Leadership Las Américas. Toca «Ver mensaje» para leerlo aquí.', ['a', 'b'], ['QR:Ver mensaje']]];
const g = ser[0] && aGraph(ser[0], { plantillas: PL, app: 'https://app.ejemplo/', ventana: false, evento: 'Academia Global' });
check(g?.plantilla === 'la_mensaje_nuevo' && JSON.stringify(g.cuerpo).includes('ver:' + ser[0].id), 'si no ha escrito en 24 h, sale por la plantilla aprobada «mensaje nuevo» y al tocar «Ver mensaje» le llega la pregunta', g);
const g2 = ser[0] && aGraph(ser[0], { plantillas: PL, app: 'https://app.ejemplo/', ventana: true });
check(g2?.cuerpo?.type === 'text' && /no tiene orador/.test(g2.cuerpo.text.body), 'dentro de las 24 h le llega como texto normal', g2);
const esc = mo.S.mensajes.filter(m => m.codigo === 'SER-02' && m.eventoId === id);
check(esc.length === 1 && esc[0].paraNombre === 'Carla Capitana', 'a un día del evento y sin orador, también le avisa a la capitana', esc.map(m => m.paraNombre));
const nMsg = mo.S.mensajes.filter(m => /^SER-/.test(m.codigo || '')).length;
await mo.sync();
check(mo.S.mensajes.filter(m => /^SER-/.test(m.codigo || '')).length === nMsg, 'no repite la pregunta en cada vuelta');

// El asistente asigna el orador (asistente_accion evento_orador escribe en la base); el motor lo ve y lo invita
mo.aplicar([
  { col: 'oradores', id: 'wa-o1', mesa_id: 'leadership-digital', data: { nombre: 'Ana Oradora', whatsapp: '+573000000309', mesaId: 'leadership-digital' } },
  { col: 'eventos', id, mesa_id: 'leadership-digital', data: (({ id: _x, ...d }) => ({ ...d, orador: 'Ana Oradora', oradorId: 'wa-o1', oradorConfirmado: false }))(mo.S.eventos.find(e => e.id === id)) },
]);
await mo.sync();
const inv = mo.S.mensajes.filter(m => m.codigo === 'ORA-01' && m.eventoId === id);
check(inv.length === 1 && inv[0].telefono === '+573000000309' && /Academia Global/.test(inv[0].texto), 'con el orador asignado, el motor lo invita por WhatsApp', inv.map(m => m.telefono + ' ' + m.texto));
const otros = mo.S.eventos.filter(e => e.serieId === 'sAcad' && e.id !== id && !e.orador).length;
check(mo.S.mensajes.filter(m => m.codigo === 'SER-01' && m.eventoId === id).length === 1, 'ya con orador no se lo vuelve a pedir', otros);

const ko = R.filter(x => !x).length; console.log(`RESUMEN series (motor): ${R.length - ko} PASS · ${ko} FAIL`); process.exit(ko ? 1 : 0);
