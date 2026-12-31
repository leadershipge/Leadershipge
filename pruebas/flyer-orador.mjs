// Flyer al confirmar el orador, de punta a punta sin Meta ni Supabase (datos ficticios): el orador toca «Sí» en WhatsApp →
// el servidor busca foto, nombre, rango y pin → arma el flyer con el diseño original → se lo manda a Comunicaciones para aprobar.
// Uso: node pruebas/flyer-orador.mjs
import { parseHTML } from 'linkedom';
import { existsSync, readFileSync } from 'node:fs';
import { Image, TextLayout } from 'imagescript';
import { MARCADO, CODIGO } from '../supabase/functions/_compartido/portal.js';
import { crearMotor } from '../supabase/functions/_compartido/motor.ts';
import { dibujarFlyer } from '../supabase/functions/_compartido/flyer.ts';
import { flyersAlConfirmar, recibirImagen } from '../supabase/functions/_compartido/flyer-servicio.ts';
import { aGraph } from '../supabase/functions/_compartido/meta.ts';

const R = []; const check = (c, m, d) => { R.push(!!c); console.log((c ? 'PASS ' : 'FAIL ') + m + (!c && d != null ? '  :: ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 500) : '')); };
const PUB = new URL('../public/', import.meta.url), SB = 'https://prueba.supabase.co/storage/v1/object/public/';
const dia = n => new Date(Date.now() - 5 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
const nube = new Map(); let recetas = [], fallar = false;
// Persona de mentira: cabeza y cuerpo sobre un fondo liso
const persona = async (fondo, ropa) => { const im = new Image(400, 500).fill(fondo); im.composite(new Image(240, 260).fill(ropa), 80, 240); im.composite(new Image(140, 170).fill(0xc98a5fff), 130, 80); return new Uint8Array(await im.encode()); };
nube.set(SB + 'oradores/ana.png', await persona(0xf4f4f4ff, 0x1c2f6bff)); nube.set(SB + 'oradores/perfil.png', await persona(0xf4f4f4ff, 0x7a1c3cff));
const deps = {
  subir: async (ruta, b) => { const u = SB + 'flyers/' + ruta; nube.set(u, b); return u; }, bajar: async u => nube.get(u) || null, armar: async () => { throw new Error('no se usa'); },
  dibujar: async (r, ay) => { if (fallar) throw new Error('sin red'); recetas.push(r); return dibujarFlyer({ Image, TextLayout }, r, async p => new Uint8Array(readFileSync(new URL(p, PUB))), deps.bajar, ay); },
  perfil: async t => t === '573000000512' ? { foto: SB + 'oradores/perfil.png', rango: 'Platino' } : null,
};
const COM = '+573000000501', T = { ana: '+573000000511', beto: '+573000000512', caro: '+573000000513', dani: '+573000000514' };
const M1 = 'mesa-x', ev = (id, o, x) => ({ id, mesa_id: M1, data: { mesaId: M1, tipo: 'super-meeting', nombre: 'Super Meeting ' + id, fecha: dia(20), horaApertura: '13:45', horaInicio: '14:00', hora: '2:00 PM', lugar: 'Auditorio Central', direccion: 'Calle 1 # 2-3', modo: 'valor', precio: 25000, moneda: 'COP', formato: 'Presencial', estado: 'PLANEACIÓN', aprobado: { por: 'Finanzas', cuando: new Date().toISOString() }, tareasCreadas: true, delegados: {}, oradorConfirmado: false, comites: ['Oradores', 'Comunicaciones'], orador: o?.[1] || '', oradorId: o?.[0] || '', ...x } });
const ora = (id, nombre, whatsapp, x) => ({ id, mesa_id: null, data: { nombre, whatsapp, ...x } });
const mo = await crearMotor({ parseHTML, marcado: MARCADO, codigo: CODIGO, persistir: () => { }, app: 'https://app.ejemplo/', docs: {
  mesas: [{ id: M1, mesa_id: M1, data: { nombre: 'Mesa de prueba', ciudad: 'Pereira', pais: 'Colombia', moneda: 'COP' } }],
  personas: [{ id: 'p-com', mesa_id: M1, data: { mesaId: M1, nombre: 'Cami Comunica', rol: 'Coordinador de comité', comite: 'Comunicaciones', telefono: COM } }],
  oradores: [ora('o-ana', 'Ana Pérez', T.ana, { rango: 'Diamante Royal', foto: SB + 'oradores/ana.png' }), ora('o-beto', 'Beto Ruiz', T.beto), ora('o-caro', 'Caro Díaz', T.caro, { rango: 'Oro' }), ora('o-dani', 'Dani Mora', T.dani, { rango: 'Plata', foto: 'https://otro-sitio.com/x.png' })],
  eventos: [ev('A', ['o-ana', 'Ana Pérez']), ev('B', ['o-beto', 'Beto Ruiz'], { tipo: 'academia', fecha: dia(21) }), ev('C', ['o-caro', 'Caro Díaz'], { tipo: 'seminario', fecha: dia(22) }), ev('D', ['o-dani', 'Dani Mora'], { fecha: dia(23), oradorConfirmado: true })],
} });
const E = id => mo.S.eventos.find(e => e.id === id), msgs = (c, id) => mo.S.mensajes.filter(m => m.codigo === c && m.eventoId === id);
const vuelta = async () => { const h = await flyersAlConfirmar(mo, deps); await mo.sync(); return h; };
const confirmar = async (id, t) => { const m = msgs('ORA-01', id)[0]; await mo.boton(t, m.id, 0); await mo.esperar(); };
const textos = r => r.ops.flatMap(o => (o.items || o.runs || [o]).map(t => t.s)).filter(Boolean);

await mo.sync();
check(msgs('ORA-01', 'A').length === 1, 'la invitación le llega al orador por WhatsApp', mo.S.mensajes.map(m => m.codigo + m.eventoId));
check((await vuelta()).length === 0 && !E('A').flyerListo, 'sin confirmación no se crea ningún flyer');
await confirmar('A', T.ana);
check(E('A').oradorConfirmado === true, 'el orador confirma con el botón', E('A'));
check(msgs('COM-01', 'A').length === 0, 'el aviso a Comunicaciones espera a que el flyer esté hecho');
check((await vuelta()).join() === 'A' && nube.has(E('A').flyerListo?.url), 'al confirmar se crea el flyer solo', E('A').flyerListo);
const ra = recetas.at(-1), ta = textos(ra), im = await Image.decode(nube.get(E('A').flyerListo.url));
check(im.width === 1080 && im.height === 1350, 'el flyer es de 1080 × 1350');
check(ra.ops.find(o => o.k === 'foto').src === SB + 'oradores/ana.png', 'usa la foto del banco de oradores');
check(ta.includes('Ana Pérez') && ta.includes('Diamante Royal'), 'lleva el nombre y el rango', ta);
check(ra.ops.some(o => o.src === 'flyer/pin-royal.png'), 'lleva el pin del rango (Royal)');
check(ta.includes('1:45 PM') && ta.includes('2:00 PM') && ta.includes('$25.000') && ta.includes('AUDITORIO CENTRAL') && ta.includes('P E R E I R A'), 'lleva ciudad, horas con AM/PM, precio y lugar', ta);
const c1 = msgs('COM-01', 'A');
check(c1.length === 1 && c1[0].telefono === COM && c1[0].imagen === E('A').flyerListo.url, 'Comunicaciones recibe el flyer para aprobar', c1);
const g = aGraph(c1[0], { plantillas: mo.M.WA27.CAT27, app: 'https://app.ejemplo/', ventana: true }).cuerpo;
check(g.interactive.header?.image?.link === c1[0].imagen && g.interactive.action.buttons.length === 2, 'en WhatsApp llega la imagen con los botones', g);
check(aGraph(c1[0], { plantillas: mo.M.WA27.CAT27, app: 'https://app.ejemplo/', ventana: false }).plantilla === 'la_flyer_aprobar', 'fuera de las 24 horas sigue saliendo con la plantilla aprobada');
check(E('A').flyerAprob == null && !mo.M.flyerOK(E('A')) , 'no se publica solo: queda esperando la aprobación');
check((await vuelta()).length === 0 && msgs('COM-01', 'A').length === 1, 'no lo repite si nada cambió');
// Sin foto ni rango en el banco: los trae del perfil de registro
await confirmar('B', T.beto);
check((await vuelta()).join() === 'B', 'si el banco no tiene la foto, la busca en el perfil de registro');
check(mo.S.oradores.find(o => o.id === 'o-beto').foto === SB + 'oradores/perfil.png' && recetas.at(-1).ops.some(o => o.src === 'flyer/pin-platino.png') && recetas.at(-1).bg === 'flyer/academia.jpg', 'con el rango del perfil, el pin y el diseño de Academia');
// Sin foto en ninguna parte
await confirmar('C', T.caro);
check((await vuelta()).length === 0 && msgs('ORA-02', 'C').some(m => /foto/.test(m.texto)), 'sin foto no inventa nada: se la pide al orador por WhatsApp', msgs('ORA-02', 'C'));
await recibirImagen(T.caro, async () => ({ bytes: await persona(0xffffffff, 0x223344ff), mime: 'image/png' }), mo, deps);
check((await vuelta()).join() === 'C' && recetas.at(-1).bg === 'flyer/seminario.jpg', 'cuando el orador manda la foto, el flyer sale en la vuelta siguiente', E('C').flyerListo);
check(!E('D').flyerListo, 'no baja fotos de sitios ajenos a la plataforma');
// Cambios después
await mo.M.upd('eventos', 'A', { lugar: 'Hotel Nuevo' });
check((await vuelta()).join() === 'A' && E('A').flyerListo.version === 2 && msgs('COM-01', 'A').length === 2, 'si cambia el lugar se rehace y se manda otra vez a aprobar', E('A').flyerListo);
await mo.M.upd('eventos', 'A', { precio: 30000 }); fallar = true; await vuelta(); fallar = false;
check(E('A').flyerFallo && (await vuelta()).length === 0, 'si falla, no insiste cada minuto');
await mo.M.upd('eventos', 'A', { flyerFallo: { ...E('A').flyerFallo, cuando: new Date(Date.now() - 2 * 3600e3).toISOString() } });
check((await vuelta()).join() === 'A' && !E('A').flyerFallo, 'y lo reintenta a la hora');
// Pines y recorte
for (const r of ['Bronce', 'Plata', 'Oro', 'Platino', 'Diamante', 'Diamante Ejecutivo', 'Diamante Premier', 'Diamante Royal']) { await mo.M.upd('oradores', 'o-ana', { rango: r }); const p = mo.M.flyOps(E('A')).ops.find(o => /pin-/.test(o.src || ''))?.src; check(p && existsSync(new URL(p, PUB)) && p.includes(r.split(' ').pop().toLowerCase()), 'pin de ' + r, p); }
const corte = async b => { const i = await Image.decode(b); return mo.M.flyCut(i.bitmap, i.width, i.height); };
check(await corte(nube.get(SB + 'oradores/ana.png')) === 'si', 'recorta la foto con fondo liso');
check(await corte(await persona(0xf4f4f4ff, 0xf4f4f4ff)) === 'no', 'si la ropa se confunde con el fondo, no la recorta (va en círculo)');
const ruido = new Image(300, 300); for (let i = 0; i < ruido.bitmap.length; i++) ruido.bitmap[i] = i % 4 === 3 ? 255 : (i * 7919) % 251;
check(await corte(new Uint8Array(await ruido.encode())) === 'no', 'con fondo cargado la foto va en círculo');

const ko = R.filter(x => !x).length; console.log(`RESUMEN flyer al confirmar: ${R.length - ko} PASS · ${ko} FAIL`); process.exit(ko ? 1 : 0);
