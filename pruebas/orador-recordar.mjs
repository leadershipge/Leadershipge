// El orador no confirma: a las 48 h el asistente le pregunta al capitán de Oradores si le recuerda (no le insiste solo).
// «Sí, recuérdale» → le llega el recordatorio al orador → cuando confirma, se le avisa a quien lo pidió.
// También el recordatorio pedido por chat (data.oraRecordar, lo escribe asistente_accion 'orador_recordar').
// Uso: node pruebas/orador-recordar.mjs
import { parseHTML } from 'linkedom';
import { MARCADO, CODIGO } from '../supabase/functions/_compartido/portal.js';
import { crearMotor } from '../supabase/functions/_compartido/motor.ts';

const R = []; const check = (c, m, d) => { R.push(!!c); console.log((c ? 'PASS ' : 'FAIL ') + m + (!c && d != null ? '  :: ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 500) : '')); };
const bog = new Date(Date.now() - 5 * 3600e3);
const DIA = new Date(bog.getTime() + 5 * 864e5).getUTCDay(), DIA2 = new Date(bog.getTime() + 6 * 864e5).getUTCDay();
const ORA = '+573000000502', OR1 = '+573000000511', OR2 = '+573000000512';
const docs = {
  mesas: [{ id: 'leadership-digital', mesa_id: 'leadership-digital', data: { nombre: 'Mesa digital Leadership', ciudad: 'Virtual', pais: 'Colombia', clase: 'digital',
    series: [{ id: 'sA', nombre: 'Academia Global', dia: DIA, hora: '20:00', tipo: 'virtual', activa: true }, { id: 'sB', nombre: 'Mentoría VIP', dia: DIA2, hora: '21:00', tipo: 'virtual', activa: true }] } }],
  personas: [
    { id: 'p-cap', mesa_id: 'leadership-digital', data: { mesaId: 'leadership-digital', nombre: 'Carla Capitana', rol: 'Capitán', telefono: '+573000000501' } },
    { id: 'p-ora', mesa_id: 'leadership-digital', data: { mesaId: 'leadership-digital', nombre: 'Oscar Oradores', rol: 'Coordinador de comité', comite: 'Oradores', telefono: ORA } },
  ],
  oradores: [{ id: 'o-1', mesa_id: 'leadership-digital', data: { nombre: 'Juan Invitado', whatsapp: OR1 } },
             { id: 'o-2', mesa_id: 'leadership-digital', data: { nombre: 'Nora Nueva', whatsapp: OR2 } }],
};
const mo = await crearMotor({ parseHTML, marcado: MARCADO, codigo: CODIGO, docs, persistir: () => { }, app: 'https://app.ejemplo/' });
const ev = s => mo.S.eventos.find(e => e.serieId === s);
const poner = (e, cambios) => mo.aplicar([{ col: 'eventos', id: e.id, mesa_id: e.mesaId, data: (({ id: _x, ...d }) => ({ ...d, ...cambios }))(e) }]);
const msgs = (cod, tel, id) => mo.S.mensajes.filter(m => m.codigo === cod && (!tel || m.telefono === tel) && (!id || m.eventoId === id));
const atrasar = (m, h) => mo.aplicar([{ col: 'mensajes', id: m.id, mesa_id: m.mesaId, data: (({ id: _x, ...d }) => ({ ...d, enviado: new Date(Date.now() - h * 36e5).toISOString() }))(m) }]);

await mo.sync();
const A = ev('sA');
poner(A, { orador: 'Juan Invitado', oradorId: 'o-1', oradorConfirmado: false });
await mo.sync();
const inv = msgs('ORA-01', OR1, A.id);
check(inv.length === 1 && inv[0].enviado, 'con orador asignado le llega la invitación', inv.map(m => m.texto));
check(msgs('ORA-09').length === 0, 'recién invitado, todavía no le pregunta nada al de Oradores');
// 48 horas sin respuesta
atrasar(inv[0], 50); await mo.sync();
const p9 = msgs('ORA-09', ORA, A.id);
check(p9.length === 1 && /todavía no confirma/.test(p9[0].texto) && /¿Quieres que le recuerde\?/.test(p9[0].texto) && p9[0].botones?.map(b => b.t).join() === 'Sí, recuérdale,Lo llamo yo',
  'a las 48 h le pregunta al capitán de Oradores si le recuerda, con dos botones', p9.map(m => m.texto + ' | ' + JSON.stringify(m.botones)));
check(msgs('ORA-01', OR1, A.id).length === 1, 'y ya no le insiste solo al orador');
await mo.sync();
check(msgs('ORA-09', ORA, A.id).length === 1, 'la pregunta no se repite en cada vuelta');
// «Sí, recuérdale»
await mo.boton(ORA, p9[0].id, 0); await mo.esperar();
const rq = ev('sA').oraRecordar;
check(rq?.orador === 'Juan Invitado' && rq.para === 'p-ora' && rq.telefono === ORA, 'el botón deja pedido el recordatorio a nombre de quien lo pidió', rq);
await mo.sync();
const rec = msgs('ORA-01', OR1, A.id).filter(m => /de nuevo/.test(m.texto));
check(rec.length === 1 && /¿Puedes confirmarnos con un toque\?/.test(rec[0].texto), 'le llega el recordatorio al orador', msgs('ORA-01', OR1, A.id).map(m => m.texto));
check((rec[0]?.botones || []).some(b => b.k === 'oraSi'), 'el recordatorio trae el botón para confirmar', rec[0]?.botones);
// el orador confirma desde el recordatorio
await mo.boton(OR1, rec[0].id, 0); await mo.esperar(); await mo.sync();
check(ev('sA').oradorConfirmado === true, 'el orador confirma con el botón');
const ok9 = msgs('ORA-09', ORA, A.id).filter(m => /confirmó/.test(m.texto));
check(ok9.length === 1 && /Juan Invitado confirmó/.test(ok9[0].texto), 'a quien pidió el recordatorio le llega el aviso de que confirmó', msgs('ORA-09', ORA).map(m => m.texto));
const antes = msgs('ORA-01', OR1, A.id).length;
await mo.boton(ORA, p9[0].id, 0); await mo.esperar(); await mo.sync();
check(msgs('ORA-01', OR1, A.id).length === antes, 'si ya confirmó, el botón no le vuelve a escribir');
// pedido por chat (lo escribe la base) para otro evento, y el orador cambia antes de mandarlo
const B = ev('sB');
poner(B, { orador: 'Juan Invitado', oradorId: 'o-1', oradorConfirmado: false, oraRecordar: { orador: 'Juan Invitado', cuando: new Date().toISOString(), para: 'p-cap', paraNombre: 'Carla Capitana', telefono: '+573000000501' } });
await mo.sync();
check(msgs('ORA-01', OR1, B.id).some(m => /de nuevo/.test(m.texto)), 'el recordatorio pedido por chat le llega al orador');
poner(ev('sB'), { orador: 'Nora Nueva', oradorId: 'o-2' });
await mo.sync();
check(!msgs('ORA-01', OR2, B.id).some(m => /de nuevo/.test(m.texto)), 'si cambian el orador, el recordatorio viejo no le llega al nuevo', msgs('ORA-01', OR2, B.id).map(m => m.texto));

const ko = R.filter(x => !x).length; console.log(`RESUMEN recordar al orador: ${R.length - ko} PASS · ${ko} FAIL`); process.exit(ko ? 1 : 0);
