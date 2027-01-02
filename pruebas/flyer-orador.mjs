// Flyer al confirmar el orador, de punta a punta sin Meta ni Supabase (datos ficticios): el orador toca «Sí» en WhatsApp →
// el servidor busca foto, nombre, rango y pin → arma el flyer con el diseño original → se lo manda a Comunicaciones para aprobar.
// Uso: node pruebas/flyer-orador.mjs
import { parseHTML } from 'linkedom';
import { existsSync, readFileSync } from 'node:fs';
import { Image, TextLayout } from 'imagescript';
import { MARCADO, CODIGO } from '../supabase/functions/_compartido/portal.js';
import { crearMotor } from '../supabase/functions/_compartido/motor.ts';
import { alistarFoto, completarCuerpo, dibujarFlyer, fotoMedioCuerpo } from '../supabase/functions/_compartido/flyer.ts';
import { flyersAlConfirmar, recibirImagen } from '../supabase/functions/_compartido/flyer-servicio.ts';
import { aGraph } from '../supabase/functions/_compartido/meta.ts';
import { procesarCron } from '../supabase/functions/_compartido/servidor.ts';

const R = []; const check = (c, m, d) => { R.push(!!c); console.log((c ? 'PASS ' : 'FAIL ') + m + (!c && d != null ? '  :: ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 500) : '')); };
const PUB = new URL('../public/', import.meta.url), SB = 'https://prueba.supabase.co/storage/v1/object/public/';
const dia = n => new Date(Date.now() - 5 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
const nube = new Map(); let recetas = [], fallar = false, trabajos = 0;
// Persona de mentira: cabeza y cuerpo sobre un fondo liso
const persona = async (fondo, ropa) => { const im = new Image(400, 500).fill(fondo); im.composite(new Image(240, 260).fill(ropa), 80, 240); im.composite(new Image(140, 170).fill(0xc98a5fff), 130, 80); return new Uint8Array(await im.encode()); };
nube.set(SB + 'oradores/ana.png', await persona(0xf4f4f4ff, 0x1c2f6bff)); nube.set(SB + 'oradores/perfil.png', await persona(0xf4f4f4ff, 0x7a1c3cff));
const deps = {
  alistar: async (b, ay, cir) => { const r = await alistarFoto(Image, b, ay, cir); return { png: new Uint8Array(await r.img.encode(1)), corte: r.corte, medio: r.medio }; },
  subir: async (ruta, b) => { trabajos++; const u = SB + 'flyers/' + ruta; nube.set(u, b); return u; }, bajar: async u => nube.get(u) || null, armar: async () => { throw new Error('no se usa'); },
  dibujar: async (r, ay) => { if (fallar) throw new Error('sin red'); recetas.push(r); return dibujarFlyer({ Image, TextLayout }, r, async p => new Uint8Array(readFileSync(new URL(p, PUB))), deps.bajar, ay); },
  medir: (b, ay) => fotoMedioCuerpo(Image, b, ay),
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
const turno = async (d = deps) => { const t = trabajos, h = await flyersAlConfirmar(mo, d); await mo.sync(); return { h, n: trabajos - t }; };
// El servidor hace un trabajo por minuto (alistar una foto o dibujar): aquí se corren los turnos seguidos hasta que no queda nada
const vuelta = async d => { const H = []; for (let i = 0; i < 20; i++) { const { h, n } = await turno(d); H.push(...h); if (!n) break; } return H; };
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
check(ta.includes('Ana Pérez') && !/diamante/i.test(ta.join(' ')), 'la Super Meeting lleva el nombre, sin rango', ta);
check(!ra.ops.some(o => /pin-/.test(o.src || '')), 'y sin pin');
check(ta.includes('1:45 PM') && ta.includes('2:00 PM') && ta.includes('$25.000') && ta.includes('AUDITORIO CENTRAL') && ta.includes('P E R E I R A'), 'lleva ciudad, horas con AM/PM, precio y lugar', ta);
const c1 = msgs('COM-01', 'A');
check(c1.length === 1 && c1[0].telefono === COM && c1[0].imagen === E('A').flyerListo.url, 'Comunicaciones recibe el flyer para aprobar', c1);
const g = aGraph(c1[0], { plantillas: mo.M.WA27.CAT27, app: 'https://app.ejemplo/', ventana: true }).cuerpo;
check(g.interactive.header?.image?.link === c1[0].imagen && g.interactive.action.buttons.length === 2, 'en WhatsApp llega la imagen con los botones', g);
check(aGraph(c1[0], { plantillas: mo.M.WA27.CAT27, app: 'https://app.ejemplo/', ventana: false }).plantilla === 'la_flyer_aprobar_img', 'fuera de las 24 horas sale con la plantilla que lleva imagen');
{ const t = aGraph(c1[0], { plantillas: mo.M.WA27.CAT27, app: 'https://app.ejemplo/', ventana: false }).cuerpo.template;
  check(t.components[0].type === 'header' && t.components[0].parameters[0].image.link === c1[0].imagen && t.components.filter(c => c.type === 'button').length === 2, 'y Comunicaciones ve el flyer antes de aprobar', t);
  check(aGraph({ ...c1[0], imagen: '' }, { plantillas: mo.M.WA27.CAT27, app: 'https://app.ejemplo/', ventana: false }).plantilla === 'la_flyer_aprobar', 'si no hay imagen usa la de solo texto'); }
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
// Segundo orador: del banco, con la foto y el rango de su propio perfil; y alguien que no está en el banco
nube.set(SB + 'oradores/otra.png', await persona(0xf4f4f4ff, 0x225522ff));
await mo.M.upd('oradores', 'o-dani', { foto: '', rango: '', whatsapp: '+573000000599' });
const perfil0 = deps.perfil; deps.perfil = async t => t === '573000000599' ? { foto: SB + 'oradores/otra.png', rango: 'Oro' } : perfil0(t);
await mo.M.upd('eventos', 'A', { flyerOradores: ['o-dani'] });
check((await vuelta()).includes('A') && recetas.find(r => r.bg === 'flyer/grupo.jpg')?.ops.filter(o => o.k === 'foto').map(o => o.src).join() === [SB + 'oradores/ana.png', SB + 'oradores/otra.png'].join(), 'con un segundo orador se rehace con los dos, y la foto del segundo sale de su perfil', E('A').flyerListo);
// Lo que se cambia a mano en el editor también lo dibuja el servidor
const foto2 = 'data:image/png;base64,' + Buffer.from(await persona(0xffffffff, 0x883311ff)).toString('base64'); nube.set(foto2, Buffer.from(foto2.split(',')[1], 'base64'));
const hace = m => new Date(Date.now() - m * 6e4).toISOString();
const ed = { ov: { tit1: { t: { 0: { de: 'MEETING', a: 'NOCHE VIP' } }, c: '#1870B9' }, inicio: { t: { 1: { de: '2:00 PM', a: '2:00 en punto' } } }, tit2: { h: 1 }, 'foto:o-dani': { p: { meeting3: { dx: 40, dy: -30, k: 1.2 } } } }, mas: [{ id: 'mas1', k: 'col', x: 540, y: 640, w: 900, al: 'c', items: [{ j: 0, s: 'Traje formal', f: 'montserrat-700', sz: 44, c: '#C80000', n: 4 }] }], spk: [{ id: 'solo1', nombre: 'Eva Invitada', rango: 'Plata', genero: 'F', foto: foto2 }], cuando: hace(1) };
const base = mo.M.flyOps({ ...E('A'), flyerEd: { ov: {}, mas: [], spk: ed.spk } }).ops.find(o => o.id === 'foto:o-dani');
await mo.M.upd('eventos', 'A', { flyerEd: ed });
check((await vuelta()).length === 0, 'mientras lo están editando no lo manda: espera 10 minutos de quietud');
await mo.M.upd('eventos', 'A', { flyerEd: { ...ed, cuando: hace(11) } });
check((await vuelta()).join() === 'A', 'después lo arma con los cambios hechos a mano', E('A').flyerFallo);
const re = recetas.at(-1), te = textos(re), f2 = re.ops.find(o => o.id === 'foto:o-dani');
check(te.includes('NOCHE VIP') && te.includes('Traje formal') && te.includes('2:00 en punto') && !re.ops.some(o => o.id === 'tit2'), 'salen los textos cambiados y agregados, y no lo que se ocultó', te);
check(f2.cx === base.cx + 40 && f2.dy === -30 && f2.esc === 1.2, 'la foto queda donde la movieron y del tamaño que le dieron', [base, f2]);
check(te.includes('Eva Invitada') && re.ops.some(o => o.src === foto2) && mo.M.flyOps({ ...E('A'), tipo: 'academia' }).ops.filter(o => /pin-plata/.test(o.src || '')).length === 1, 'sale quien no estaba en el banco, con su foto (y su pin donde va)');
await mo.M.upd('eventos', 'A', { horaInicio: '15:00', hora: '3:00 PM' });
check(textos(mo.M.flyOps(E('A'))).includes('3:00 PM') && !textos(mo.M.flyOps(E('A'))).includes('2:00 en punto'), 'si cambia la hora del evento, manda la hora nueva y no la escrita a mano');
check(mo.M.flyOps({ ...E('A'), flyerEd: { ov: {}, bg: 'https://otro-sitio.com/x.jpg' } }).bg === 'flyer/grupo.jpg', 'no usa imágenes de sitios ajenos');
await mo.M.upd('eventos', 'A', { flyerEd: null, flyerOradores: [], horaInicio: '14:00', hora: '2:00 PM' });
// Los diez eventos con flyer propio (Hernán, 31 dic): cada uno con su diseño, y los que no hacemos no se arman
{ const { existsSync } = await import('node:fs'); const M = mo.M, V = { formato: 'Virtual', lugar: 'Zoom', direccion: '', horaInicio: '20:00', modo: 'gratis' }, fondos = new Set();
  // el de Sala VIP que mandó Hernán lleva el rango escrito, sin pin
  for (const [tipo, x] of [['super-meeting'], ['academia'], ['seminario'], ['basicos'], ['coffee'], ['master-wellness'], ['master-financiera'], ['sala-vip', V], ['liderazgo-global', V], ['jueves-bienestar', V]]) {
    const e = { ...E('A'), tipo, tema: 'Un tema de prueba', ...x }, r = M.flyOps(e), t = textos(r), falta = [r.bg, ...r.ops.filter(o => o.k === 'img').map(o => o.src), ...r.ops.flatMap(o => o.items || o.runs || [o]).filter(o => o.f).map(o => `flyer/${o.f}.ttf`)].filter(f => /^flyer\//.test(f) && !existsSync('public/' + f));
    fondos.add(r.bg); check(M.flyHace(e) && !falta.length && r.ops.some(o => o.k === 'foto') && r.ops.some(o => /pin-/.test(o.src || '')) === !['super-meeting', 'coffee', 'master-wellness', 'master-financiera', 'sala-vip'].includes(tipo) && !/undefined|NaN/.test(JSON.stringify(r)), 'flyer de ' + tipo + ': diseño completo, con pin solo donde va', falta);
    if (x) check(!t.includes('Edificio') && !t.includes('BOLETERÍA'), tipo + ' es virtual: sin salón ni boletería');
  }
  check(fondos.size === 10, 'los diez fondos son distintos', [...fondos]);
  check(!M.flyHace({ tipo: 'super-sabado' }) && !M.flyHace({ tipo: 'open' }), 'Súper Sábado y Open no los armamos');
  const husos = f => { const g = {}; for (const o of M.flyOps({ ...E('A'), tipo: 'jueves-bienestar', ...V, fecha: f }).ops) if (/^huso/.test(o.id)) { const k = g[o.id] = g[o.id] || { b: [] }; if (o.k === 't') k.t = o.s; if (o.k === 'img') k.b.push(o.src.slice(14, 16)); } return Object.fromEntries(Object.values(g).map(k => [k.t, k.b.join(' ')])); };
  const en = husos('2027-01-14'), ju = husos('2027-07-15');
  check(en['5:00 PM'] === 'us' && en['7:00 PM'] === 'mx sv gt hn cr us' && en['8:00 PM'] === 'pa ec pe ca us' && en['9:00 PM'] === 'pr do' && en['10:00 PM'] === 'cl br', 'horarios por país en enero: los del flyer de Hernán, con Honduras y Costa Rica', en);
  check(!JSON.stringify([en, M.flyOps({ ...E('A'), tipo: 'liderazgo-global', ...V }).ops]).match(/bandera-ni|\bni\b/), 'Nicaragua todavía no sale en los virtuales');
  // fuera de la ciudad de la mesa: manda la ciudad del evento
  const vir = (tipo, x) => { const g = {}; for (const o of M.flyOps({ ...E('A'), tipo, ...V, fecha: '2027-01-14', ...x }).ops) if (/^huso\d|^hora$/.test(o.id)) { const k = g[o.id] = g[o.id] || { b: [] }; if (o.k === 't') k.t = o.s; if (o.k === 'img') k.b.push(o.src.slice(14, 16)); } return Object.values(g).map(k => k.t + ' ' + k.b.join(' ')); };
  const ti = vir('jueves-bienestar', { ciudad: 'Tijuana', pais: 'México' }), ba = vir('liderazgo-global', { ciudad: 'Buenos Aires', pais: 'Argentina' });
  check(ti.includes('8:00 PM mx') && ti.includes('10:00 PM mx sv gt hn cr us') && ti.includes('11:00 PM pa ec pe ca co us'), 'evento de Tijuana: su hora y la de los demás, también la de Ciudad de México', ti);
  check(ba.includes('8:00 PM cl br ar') && ba.includes('6:00 PM co ec pe pa ca'), 'evento de Buenos Aires: aparece la bandera de Argentina con su hora', ba);
  const sj = M.flyOps({ ...E('A'), tipo: 'academia', ciudad: 'San José', pais: 'Costa Rica' });
  check(textos(sj).includes('S A N   J O S É') && M.flyClave(E('A')) !== M.flyClave({ ...E('A'), ciudad: 'San José', pais: 'Costa Rica' }), 'el flyer lleva la ciudad del evento y se vuelve a armar si cambia', textos(sj));
  check(['HORA DE TIJUANA', 'HORA DE COSTA RICA'].every((h, i) => JSON.stringify(M.flyOps({ ...E('A'), tipo: 'sala-vip', ...V, ...[{ ciudad: 'Tijuana', pais: 'México' }, { ciudad: 'San José', pais: 'Costa Rica' }][i] }).ops).includes(h)), 'Sala VIP dice de qué lugar es la hora');
  check(M.AMERICA.every(p => existsSync(`public/flyer/bandera-${p.c}.png`)), 'cada país del continente tiene su bandera');
  check(M.AMERICA.every(p => p.ciudades.length && p.ciudades.every(c => { try { new Intl.DateTimeFormat('es', { timeZone: c.z }); return true; } catch { return false; } })), 'y cada ciudad una zona horaria válida');
  check(ju['6:00 PM'] === 'us' && ju['9:00 PM'] === 'ca pr do cl us' && ju['10:00 PM'] === 'br', 'en julio se corren solos con el horario de verano', ju);
}
// Pulido del 31 dic: nombres del mismo tamaño, Coffee sin rango, ciudades de Estados Unidos y hora con su país
{ const M = mo.M, dos = [{ id: 'l1', nombre: 'Luis Fernando Prueba', rango: 'Diamante Royal', genero: 'M', foto: foto2 }, { id: 'l2', nombre: 'Eva Paz', rango: 'Diamante', genero: 'F', foto: foto2 }], V = { formato: 'Virtual', lugar: 'Zoom', direccion: '', horaInicio: '20:00', hora: '8:00 PM', modo: 'gratis', fecha: '2027-01-14' };
  const de = (tipo, spk, x) => M.flyOps({ ...E('A'), tipo, orador: '', oradoresIds: [], oradorId: '', ...x, flyerEd: { ov: {}, mas: [], spk } }).ops;
  const tam = ops => [...new Set(ops.flatMap(o => (o.items || o.runs || [o]).filter(i => /^(luis fernando prueba|eva paz)/i.test(i.s || '')).map(i => i.sz)))];
  for (const [tipo, x] of [['academia'], ['coffee'], ['sala-vip', V], ['liderazgo-global', V], ['jueves-bienestar', V]]) { const t = tam(de(tipo, dos, x)); check(t.length === 1 && t[0] > 15, tipo + ': los dos nombres salen del mismo tamaño', t); }
  for (const n of [1, 2]) { const o = de('coffee', dos.slice(0, n)); check(!o.some(k => /pin-/.test(k.src || '')) && !/diamante|royal/i.test(JSON.stringify(o.map(k => k.items || k.runs || k.s || ''))), `Coffee con ${n}: sin pin ni rango`); }
  const j = textos({ ops: de('jueves-bienestar', dos, V) }); check(['Los Ángeles', 'Chicago', 'Miami'].every(c => j.includes(c)), 'Jueves: cada bandera de Estados Unidos lleva su ciudad', j);
  check(textos({ ops: de('sala-vip', dos, V) }).some(s => /8:00 PM.*HORA DE COLOMBIA/.test(s)), 'Sala VIP dice de qué país es la hora');
  // brazo cortado de tajo por el borde de la foto: se desvanece; el otro lado queda igual
  const W = 200, H = 300, a = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (y < 100 ? Math.hypot(x - 90, y - 60) < 38 : x < 110 + (y - 100) * .3) a.set([40, 50, 80, 255], (y * W + x) * 4);
  M.flyCut(a, W, H); const al = (x, y) => a[(y * W + x) * 4 + 3]; check(al(0, 220) < 60 && al(60, 220) === 255 && al(120, 220) === 255, 'el brazo cortado por el borde de la foto se desvanece y el resto no se toca', [al(0, 220), al(60, 220), al(120, 220)]);
}
// Masterclass: es para invitados, así que nada de rangos, pines ni negocio
{ const M = mo.M; await M.upd('oradores', 'o-ana', { nombreFlyer: 'Diamante Ana Pérez' });
  for (const [tipo, base] of [['master-wellness', 'Educación en bienestar'], ['master-financiera', 'Educación financiera']]) {
    const t = textos(M.flyOps({ ...E('A'), tipo, orador: 'Diamante Ana Pérez' }));
    check(t.includes(base) && t.includes('Ana Pérez') && !/diamante|royal|negocio/i.test(t.join(' ')), tipo + ': sin tema dice «' + base + '» y no menciona rangos', t); }
}
// Medio cuerpo: si la foto solo trae cara y hombros se usa mientras tanto y se le pide otra al orador, una sola vez
{ const im = new Image(400, 300).fill(0xf4f4f4ff); im.composite(new Image(320, 90).fill(0x1c2f6bff), 40, 210); im.composite(new Image(140, 170).fill(0xc98a5fff), 130, 40); const cerca = new Uint8Array(await im.encode()); nube.set(SB + 'oradores/cerca.png', cerca);
  await mo.M.upd('oradores', 'o-caro', { foto: SB + 'oradores/cerca.png', fotoMedio: null }); await vuelta();
  const pide = () => msgs('ORA-02', 'C').filter(m => /solo muestra cara y hombros/.test(m.texto));
  check(pide().length === 1 && pide()[0].telefono === T.caro, 'si la foto solo trae cara y hombros, le pide una de medio cuerpo', [mo.S.oradores.find(o => o.id === 'o-caro').fotoMedio, msgs('ORA-02', 'C').map(m => m.texto)]);
  check(aGraph(pide()[0], { plantillas: mo.M.WA27.CAT27, app: 'https://app.ejemplo/', ventana: false }).plantilla === 'la_orador_foto', 'fuera de las 24 horas sale con su plantilla');
  const otra = await recibirImagen(T.caro, async () => ({ bytes: cerca, mime: 'image/png' }), mo, deps);
  check(/medio cuerpo/.test(otra || ''), 'si manda otra igual, se lo dice de una vez', otra);
  const buena = await recibirImagen(T.caro, async () => ({ bytes: await persona(0xffffffff, 0x223344ff), mime: 'image/png' }), mo, deps); await vuelta();
  check(/Con esta foto/.test(buena || '') && pide().length === 1 && mo.S.oradores.find(o => o.id === 'o-caro').fotoMedio?.ok === true, 'con la de medio cuerpo da las gracias y no insiste', buena);
  check((await recibirImagen(T.caro, async () => ({ bytes: cerca, mime: 'image/png' }), mo, deps)) === null, 'después de eso, otra imagen suya no reemplaza la buena');
}
// Foto corta completada con IA (aquí la IA es de mentira): una sola vez, sin tocar la original, y si cambia la cara no se usa
{ const M = mo.M, O = () => mo.S.oradores.find(o => o.id === 'o-caro'), im = new Image(400, 300).fill(0xf4f4f4ff); im.composite(new Image(320, 90).fill(0x1c2f6bff), 40, 210); im.composite(new Image(140, 170).fill(0xc98a5fff), 130, 40);
  const cerca = new Uint8Array(await im.encode()), U = SB + 'oradores/cerca2.png'; nube.set(U, cerca); let veces = 0, modo = 'bien';
  const ia = async png => { veces++; const g = await Image.decode(png); if (modo === 'falla') throw new Error('sin cupo'); g.composite(new Image(620, 560).fill(0x1c2f6bff), 202, 464); if (modo === 'cara') g.composite(new Image(300, 330).fill(0x40ff40ff), 362, 60); return new Uint8Array(await g.encode()); };
  const d2 = { ...deps, completar: (b, ay) => completarCuerpo(Image, b, ay, ia) }, corre = () => vuelta(d2);
  const pide = () => msgs('ORA-02', 'C').filter(m => /solo muestra cara y hombros/.test(m.texto)).length, antes = pide();
  await M.upd('oradores', 'o-caro', { foto: U, fotoMedio: null, fotoIA: null }); await corre();
  check(veces === 1 && O().foto === U && nube.has(O().fotoIA?.url) && nube.get(U) === cerca, 'una foto de cara y hombros se completa con IA y la original queda igual', O());
  check(recetas.at(-1).ops.find(o => o.k === 'foto').src === O().fotoIA.url && !M.flySoloCara(O()) && pide() === antes, 'el flyer usa la completada y no se le pide otra al orador');
  { const g = await Image.decode(nube.get(O().fotoIA.url)); check(M.flyMedio(g.bitmap, g.width, g.height) === true && Math.abs(g.bitmap[(200 * g.width + 512) * 4] - 0xc9) < 4, 'la completada llega a la cintura y la cara es la original'); }
  { const e = { ...E('C'), flyerEd: { ov: { 'foto:o-caro': { org: 1, luz: 0 } } } }, f = M.flyOps(e).ops.find(o => o.k === 'foto'); check(f.src === U && f.luz === 0, 'en el editor se puede volver a la original y apagar el ajuste de luz', f); }
  await M.upd('eventos', 'C', { fecha: dia(24) }); await corre(); check(veces === 1, 'no se vuelve a pagar por la misma foto');
  check(/inteligencia artificial/.test(await recibirImagen(T.caro, async () => ({ bytes: cerca, mime: 'image/png' }), mo, d2) || ''), 'si el orador manda otra corta, se le cuenta que se completa con IA');
  modo = 'cara'; veces = 0; const U3 = SB + 'oradores/cerca3.png'; nube.set(U3, cerca); await M.upd('oradores', 'o-caro', { foto: U3, fotoMedio: null }); await corre(); await corre();
  check(veces === 1 && !O().fotoIA.url && O().fotoIA.falla && M.flySoloCara(O()) && recetas.at(-1).ops.find(o => o.k === 'foto').src === U3, 'si la IA cambia la cara no se usa: sale la original y se le pide otra al orador', O());
  modo = 'falla'; const U4 = SB + 'oradores/cerca4.png'; nube.set(U4, cerca); await M.upd('oradores', 'o-caro', { foto: U4, fotoMedio: null }); await corre(); check((await corre()).includes('C') && /sin cupo/.test(O().fotoIA.falla), 'si la IA falla, el flyer sale igual', O().fotoIA);
}
// Luz pareja: quita el tinte y acerca la exposición sin llevar la piel a un tono fijo
{ const M = mo.M, foto = (camisa, piel) => { const i = new Image(100, 100).fill(0); i.composite(new Image(80, 50).fill(camisa), 10, 50); i.composite(new Image(40, 45).fill(piel), 30, 5); M.flyTono(i.bitmap, 100, 100); const p = (x, y) => [...i.bitmap.slice((y * 100 + x) * 4, (y * 100 + x) * 4 + 3)]; return { c: p(50, 80), s: p(50, 20) }; };
  const osc = foto(0x9698a8ff, 0x6b4630ff), cla = foto(0xf6f3eeff, 0xd9a07cff), q = c => Math.max(...c) - Math.min(...c), y = c => c[0] * .3 + c[1] * .59 + c[2] * .11;
  check(y(osc.c) > 175 && q(osc.c) < 10, 'una foto oscura y azulada queda con la camisa más clara y sin tinte', osc); check(Math.abs(y(cla.c) - 243) < 14, 'una foto bien iluminada casi no cambia', cla);
  check(y(cla.s) - y(osc.s) > 45, 'la piel de cada quien sigue siendo la suya', [osc.s, cla.s]);
  const neg = foto(0x15161aff, 0x6b4630ff); check(Math.abs(y(neg.s) - y([0x6b, 0x46, 0x30])) < 12, 'sin nada blanco de referencia casi no se toca', neg); }
// Aprobado y después cambia un dato: toca aprobar otra vez, sin frenar la venta; y el botón del mensaje viejo no aprueba el nuevo
{ const M = mo.M, com = () => msgs('COM-01', 'A'), toca = async m => { await mo.boton(COM, m.id, 0); await mo.esperar(); }, resp = () => mo.S.mensajes.at(-1)?.texto || '';
  mo.aplicar([{ col: 'tareas', id: 't-fly', mesa_id: M1, data: { mesaId: M1, eventoId: 'A', comite: 'Comunicaciones', titulo: 'Flyer del evento listo', vence: dia(15), estado: 'pendiente' } }]);
  await vuelta(); await M.upd('eventos', 'A', { lugar: 'Hotel Cuarto' }); await vuelta(); const m1 = com().at(-1); await toca(m1);
  check(M.flyAprobado27(E('A')) && M.flyerOK(E('A')), 'Comunicaciones aprueba desde WhatsApp', E('A').flyerAprob);
  for (const [k, c] of [['la hora', { horaInicio: '16:00', hora: '4:00 PM' }], ['el lugar', { lugar: 'Hotel Quinto' }], ['la fecha', { fecha: dia(26) }], ['el precio', { precio: 45000 }]]) {
    const n = com().length, viejo = com().at(-1); await M.upd('eventos', 'A', c);
    const sin = !M.flyAprobado27(E('A')) && M.flyerOK(E('A')); await toca(viejo); const terco = !M.flyAprobado27(E('A')); await vuelta(); const nuevo = com().at(-1);
    check(sin && terco && com().length === n + 1 && nuevo.imagen === E('A').flyerListo.url && /Cambiaron los datos/.test(nuevo.texto), 'si cambia ' + k + ' se pide aprobar otra vez sin frenar la venta, y el botón viejo no lo aprueba', { sin, terco, n: com().length - n, t: nuevo.texto });
    check(aGraph(nuevo, { plantillas: M.WA27.CAT27, app: 'https://app.ejemplo/', ventana: false }).plantilla === 'la_flyer_cambio_img', 'con su plantilla con imagen');
    await toca(nuevo); check(M.flyAprobado27(E('A')), 'y al aprobar el nuevo queda aprobado', E('A').flyerAprob); }
  // editado a mano y aprobado por el menú «flyer»
  await M.upd('eventos', 'A', { flyerEd: { ov: { tit2: { h: 1 } }, mas: [], spk: [], cuando: hace(20) } }); await vuelta();
  check(!M.flyAprobado27(E('A')), 'si se edita a mano toca aprobar otra vez');
  const r1 = await mo.entrada(COM, { txt: 'flyer' }, {}), r2 = await mo.entrada(COM, { id: 'fy:ok' }, r1?.ses); await mo.esperar();
  check(M.flyAprobado27(E('A')) && E('A').flyerAprob.ed === M.flyEdH(E('A')), 'un flyer editado a mano queda aprobado desde el menú de WhatsApp', { a: E('A').flyerAprob, r2: (r2?.salientes || []).map(m => m.texto) }); }
// Un solo trabajo pesado por vuelta, los recordatorios primero, y si la función se corta a la mitad no se repite cada minuto
{ const M = mo.M; for (const i of [1, 2, 3]) nube.set(SB + `oradores/f${i}.png`, await persona(0xf4f4f4ff, 0x112233ff + i * 0x10101000));
  for (const i of [1, 2, 3]) await M.upd('oradores', i === 1 ? 'o-ana' : i === 2 ? 'o-beto' : 'o-dani', { foto: SB + `oradores/f${i}.png` });
  await vuelta(); await M.upd('eventos', 'B', { flyerOradores: ['o-ana', 'o-dani'], flyerFotos: null }); const v = [], r0 = recetas.length;
  for (let i = 0; i < 6; i++) { const { h, n } = await turno(); v.push(n + h.join('')); }
  check(v.join() === '1,1,1,1B,0,0' && recetas.length === r0 + 1, 'con 3 oradores: una foto por vuelta y al final el dibujo', v);
  check((await turno()).n === 0 && E('B').flyerFotos.length === 3, 'las fotos ya recortadas quedan guardadas');
  await M.upd('eventos', 'B', { lugar: 'Otro salón' }); check((await turno()).h.join() === 'B', 'si cambia un dato no vuelve a recortar las fotos');
  const orden = [], almacen = { ajustes: async () => ({ envio_real: true }), ultimaEntrada: async () => new Date().toISOString(), envioNuevo: async () => true, envioListo: async () => { } };
  const ctx = { almacen, motor: async () => mo, app: 'https://app.ejemplo/', meta: { token: 't', phoneId: '1' }, fetch: async () => { orden.push('mensaje'); return new Response(JSON.stringify({ messages: [{ id: 'w' }] })); },
    flyer: { ...deps, dibujar: () => { orden.push('dibuja'); return new Promise(() => { }); } } };
  await M.upd('eventos', 'B', { lugar: 'Salón que se corta' }); M.waNuevo({ clave: 'x-rec', codigo: 'TAR-01', para: 'p-com', conv: 'p-com', paraNombre: 'Cami', telefono: COM, mesaId: M1, texto: 'Recordatorio', urgente: true });
  await Promise.race([procesarCron(ctx), new Promise(r => setTimeout(r, 1500))]);
  check(orden.includes('mensaje') && orden.at(-1) === 'dibuja', 'los mensajes salen antes de dibujar', orden);
  check(E('B').flyerFallo?.clave === M.flyClave(E('B')) && (await turno()).n === 0, 'si se corta a la mitad, el intento ya quedó guardado y espera una hora', E('B').flyerFallo); }
// Pines y recorte
// Dos fotos con encuadres distintos: las caras quedan del mismo ancho y arrancan a la misma altura
{ const M = mo.M, fig = async (W, H, cara) => { const i = new Image(W, H); i.composite(new Image(Math.round(cara * 2.2), H - Math.round(cara * 1.4)).fill(0x223344ff), Math.round(W / 2 - cara * 1.1), Math.round(cara * 1.4)); i.composite(new Image(cara, Math.round(cara * 1.4)).fill(0xc98a5fff), Math.round((W - cara) / 2), 0); return M.flyEncaja({ cx: 270, base: 1075, top: 578, min: 1005, w: 634, h: 497, cara: 190 }, i.bitmap, W, H).w / W * cara; };
  const a = await fig(603, 744, 220), b = await fig(376, 500, 150); check(Math.abs(a - b) < 6, 'dos fotos con encuadre distinto quedan con la cara del mismo tamaño', [a, b]); }
for (const r of ['Bronce', 'Plata', 'Oro', 'Platino', 'Diamante', 'Diamante Ejecutivo', 'Diamante Premier', 'Diamante Royal']) { await mo.M.upd('oradores', 'o-ana', { rango: r }); const p = mo.M.flyOps({ ...E('A'), tipo: 'academia' }).ops.find(o => /pin-/.test(o.src || ''))?.src; check(p && existsSync(new URL(p, PUB)) && p.includes(r.split(' ').pop().toLowerCase()), 'pin de ' + r, p); }
const corte = async b => { const i = await Image.decode(b); return mo.M.flyCut(i.bitmap, i.width, i.height); };
check(await corte(nube.get(SB + 'oradores/ana.png')) === 'si', 'recorta la foto con fondo liso');
check(await corte(await persona(0xf4f4f4ff, 0xf4f4f4ff)) === 'no', 'si la ropa se confunde con el fondo, no la recorta (va en círculo)');
const ruido = new Image(300, 300); for (let i = 0; i < ruido.bitmap.length; i++) ruido.bitmap[i] = i % 4 === 3 ? 255 : (i * 7919) % 251;
check(await corte(new Uint8Array(await ruido.encode())) === 'no', 'con fondo cargado la foto va en círculo');

const ko = R.filter(x => !x).length; console.log(`RESUMEN flyer al confirmar: ${R.length - ko} PASS · ${ko} FAIL`); process.exit(ko ? 1 : 0);
