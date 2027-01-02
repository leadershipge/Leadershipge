// Guía con botones del WhatsApp: menú de quien no está registrado y pasos de cada cargo, sin IA.
// Uso: node pruebas/guia.mjs · Todos los nombres y números son inventados.
import { parseHTML } from 'linkedom';
import { MARCADO, CODIGO } from '../supabase/functions/_compartido/portal.js';
import { crearMotor } from '../supabase/functions/_compartido/motor.ts';
import { procesarWebhook } from '../supabase/functions/_compartido/servidor.ts';
import { temaVisitante } from '../supabase/functions/_compartido/guia.ts';
let ok = 0, mal = 0; const check = (c, m, d) => { c ? ok++ : mal++; console.log((c ? 'PASS ' : 'FAIL ') + m + (!c && d != null ? '  :: ' + JSON.stringify(d).slice(0, 600) : '')); };

const mo = await crearMotor({ parseHTML, marcado: MARCADO, codigo: CODIGO, docs: {}, demo: true, app: 'https://app.ejemplo.co/' });
const CAP = '573165055320', mesaCap = mo.quien(CAP).mesaId;
const V = '573009990001', ADM = '573009990002', ZON = '573009990003', COM = '573009990004', ROY = '573009990005';
const rol = (rol, cargo, mesa_id, x = {}) => ({ rol, cargo, mesa_id, mesa: 'Mesa local · Pereira', ciudad: 'Pereira', clase: 'local', ...x });
const PERF = {
  [CAP]: { user_id: 'u1', nombre: 'Laura Gómez', roles: [rol('capitan_mesa', 'Capitán de mesa', mesaCap)], faltan: ['foto'] },
  [ADM]: { user_id: 'u2', nombre: 'Andrés Admin', admin: true, roles: [], mesas: [{ mesa_id: 'zona-eje', nombre: 'Platinos y Diamantes · Eje', clase: 'zona' }, { mesa_id: 'pereira', nombre: 'Mesa local · Pereira', clase: 'local' }] },
  [ZON]: { user_id: 'u3', nombre: 'Carlos Zona', roles: [rol('capitan_zona', 'Capitán de Platinos y Diamantes', 'zona-eje', { mesa: 'Platinos y Diamantes · Eje', ciudad: null, clase: 'zona', ciudades_zona: [{ mesa_id: 'pereira', ciudad: 'Pereira', tiene_capitan: true }, { mesa_id: 'armenia', ciudad: 'Armenia', tiene_capitan: false }] })] },
  [COM]: { user_id: 'u4', nombre: 'Comité Uno', roles: [rol('capitan_comite', 'Capitán de comité', 'pereira', { comite: 'Finanzas' })] },
  [ROY]: { user_id: 'u5', nombre: 'Rosa Royal', roles: [rol('royal', 'Diamante Royal', 'central', { mesa: 'Todas las mesas', ciudad: null, clase: null })] },
};
const ses = new Map(), vistos = new Set(), inv = [], ciu = [], ayudas = [], ia = []; let env = [], n = 0, iaR = 'Respuesta de la IA', claves = 0, fotos = 0;
const almacen = {
  docs: async () => [], docsDesde: async () => [], guardarDoc: async () => { }, entranteNuevo: async e => !vistos.has(e.wamid) && !!vistos.add(e.wamid), entranteListo: async () => { }, ultimaEntrada: async () => new Date().toISOString(),
  sesion: async k => ses.has(k) ? structuredClone(ses.get(k)) : null, guardarSesion: async (k, v) => { ses.set(k, structuredClone(v)); }, envioNuevo: async () => true, envioListo: async () => { }, estadoEnvio: async () => { },
  ajustes: async () => ({ envio_real: true, solo_numeros: ['573000000000'] }), subirMedia: async () => '', usuariosPorTelefono: async () => { claves++; return []; },
};
const ctx = { almacen, motor: async () => mo, meta: { token: 'T', phoneId: '9' }, app: 'https://app.ejemplo.co/', ia: async t => { ia.push(t); return iaR; },
  fetch: async (_u, i) => { env.push(JSON.parse(i.body)); return new Response(JSON.stringify({ messages: [{ id: 'w' + ++n }] }), { status: 200 }); },
  guia: { perfil: async t => PERF[t] || null, boletas: async () => [{ nombre: 'Evento de prueba', lugar: 'Bogotá', precio_hoy: 90000, venta_abierta: true }],
    invitar: async (...a) => { inv.push(a); if (a[2] === 'llena') throw new Error('Esa mesa ya tiene capitán.'); return { token: 'TOK', rol: a[1], mesa: a[4] ? 'Platinos y Diamantes · ' + a[4] : 'Mesa local · Pereira', ciudad: 'Pereira', un_uso: ['lider_zona', 'capitan_zona', 'capitan_mesa'].includes(a[1]) }; },
    ciudad: async (t, c) => { ciu.push(c); return { ok: true, ciudad: c, token: 'C' + c }; }, esperarFoto: async () => { fotos++; }, ayuda: async (...a) => { ayudas.push(a); return { ok: true }; },
    leer: almacen.sesion, guardar: almacen.guardarSesion, app: 'https://app.ejemplo.co/' } };
const manda = async (de, x) => { env = []; const m = { from: de, id: 'e' + ++n, timestamp: String(Math.floor(Date.now() / 1000)), ...(x.id ? { type: 'interactive', interactive: { type: 'button_reply', button_reply: { id: x.id, title: 'x' } } } : { type: 'text', text: { body: x } }) };
  const r = await procesarWebhook({ entry: [{ changes: [{ value: { contacts: [], messages: [m] } }] }] }, ctx); return r[0]; };
const B = id => ({ id });
const cuerpo = () => env.map(b => b.text?.body || b.interactive?.body?.text || '').join('\n---\n');
const ids = () => env.flatMap(b => b.interactive?.action?.buttons?.map(x => x.reply.id) || b.interactive?.action?.sections?.flatMap(s => s.rows.map(x => x.id)) || []);
// Lo que se manda cabe en los límites de Meta (si no, aGraph recorta con «…»)
const limites = () => env.every(b => (b.interactive?.action?.sections || []).every(s => s.title.length <= 24 && s.rows.every(f => f.title.length <= 24)) && (b.interactive?.action?.sections || []).flatMap(s => s.rows).length <= 10 && (b.interactive?.body?.text || '').length <= 1024 && !(b.interactive?.action?.buttons || []).some(x => x.reply.title.endsWith('…')) && !(b.interactive?.body?.text || '').endsWith('…'));

console.log('\n== Sin registro');
let r = await manda(V, 'Hola, buenas tardes');
check(r === 'guia' && ids().join() === 'g:boletas,g:registro,g:ayuda' && !ia.length && limites(), '«hola» → 3 botones, sin IA y aunque no esté en la lista del piloto', [r, env]);
await manda(V, B('g:boletas')); check(ids().join() === 'g:comprar,g:pagada,g:entrar' && limites(), 'Boletas → 3 botones', env);
await manda(V, B('g:comprar')); check(/\$90\.000/.test(cuerpo()) && /1️⃣/.test(cuerpo()) && limites(), 'Comprar: precio de la base y pasos', env);
for (const t of ['g:pagada', 'g:entrar', 'g:registro']) { await manda(V, B(t)); check(/1️⃣/.test(cuerpo()) && limites(), t + ': pasos', env); }
for (const [t, k] of [['hola. no puedo entrar a mi compra de entradas', 'entrar'], ['voy a comprar', 'comprar'], ['cuánto vale la boleta?', 'comprar'], ['ya pagué, ¿y mi QR?', 'pagada'], ['hola. no puedo entrar a registrar la boleta qué compre', 'entrar'], ['gracias mil', 'gracias'], ['me pasas el link para registrarme', 'registro'],
  ['el recibo ya se usó en otro pago y no sé por qué', ''], ['así es dos pagos 2 referencias distintas', ''], ['yo no he comprado', ''], ['¿el evento tiene parqueadero?', '']]) check(temaVisitante(t) === k, `«${t}» → ${k || 'IA'}`, temaVisitante(t));
check(!ia.length, 'Hasta aquí no se usó la IA ni una vez', ia);
ses.clear();
r = await manda(V, 'no puedo entrar'); check(r === 'guia', 'Primera vez: pasos');
r = await manda(V, 'sigo igual, no puedo entrar'); check(r === 'ia' && ia.length === 1, 'Si vuelve con lo mismo, los pasos no sirvieron: IA', r);
r = await manda(V, '¿el evento tiene parqueadero?'); check(r === 'ia', 'Algo que el bot no entiende: IA', r);
iaR = null; r = await manda(V, 'blablá raro'); check(/menú/.test(r) && ids().length === 3, 'Si la IA tampoco puede: el menú, no un «no estás registrado»', r);
for (let i = 0; i < 5; i++) r = await manda(V, 'blablá raro'); check(/tope/.test(r) && !env.length, 'Máximo 5 menús de respaldo al día', r); iaR = 'Respuesta de la IA';
const nIA = ia.length;
await manda(V, B('g:ayuda')); r = await manda(V, 'hola'); check(!ayudas.length && /un poco más/.test(cuerpo()), 'Ayuda: un «hola» no se pasa al equipo', env);
r = await manda(V, 'Soy Ana Prueba, ana@ejemplo.co, pagué dos veces'); check(ayudas.length === 1 && ayudas[0][2] === 'ana@ejemplo.co' && /equipo ya tiene/.test(cuerpo()) && ia.length === nIA, 'Ayuda: el caso llega al equipo sin IA', [ayudas, env]);
await manda(V, B('g:ayuda')); await manda(V, 'menú'); check(ids().length === 3 && ayudas.length === 1, '«menú» sale de la ayuda', env);
ses.set('ia:' + V, { t: new Date().toISOString(), historia: [{ r: 'assistant', c: '¿Cuál es tu correo?' }] });
r = await manda(V, 'mi clave es de ana@ejemplo.co'); check(r === 'ia', 'Si la IA preguntó, la respuesta es para la IA', r); ses.clear();
await manda(V, 'olvidé mi contraseña'); check(/boletas\.leadershipamericas\.com/.test(cuerpo()), 'Olvidó la contraseña y no tiene cuenta: también explica la de boletas', env);
await manda(V, B('g:i:royal:')); check(!inv.length && ids().length === 3, 'Sin registro no crea links aunque mande el id de un botón', env);

console.log('\n== Comprobantes y audios');
const fotoDe = (de, type = 'image', mime = 'image/jpeg') => ({ media: { type, [type]: { id: 'M1', mime_type: mime } } });
const mandaM = async (de, type, mime) => { env = []; const x = fotoDe(de, type, mime).media; const r = await procesarWebhook({ entry: [{ changes: [{ value: { messages: [{ from: de, id: 'e' + ++n, timestamp: String(Math.floor(Date.now() / 1000)), ...x }] } }] }] }, ctx); return r[0]; };
const red = ctx.fetch; ctx.fetch = async (u, i) => i?.body ? red(u, i) : /M1$/.test(u) ? new Response(JSON.stringify({ url: 'https://x/f', mime_type: 'image/jpeg' })) : new Response(new Uint8Array([1, 2, 3]));
let L = { legible: true, exitosa: true, llave_ok: true, repetido: false, valor: 60000, fecha: '2026-12-28T19:31' }; const leidos = [];
ctx.comprobante = async (...a) => { leidos.push(a); if (L instanceof Error) throw L; return L; };
ia.length = 0; r = await mandaM(V, 'image'); check(r === 'comprobante: leído' && /\$60\.000/.test(cuerpo()) && /28 dic, 7:31 p\. m\./.test(cuerpo()) && /falta registrarlo/.test(cuerpo()) && !/⚠️/.test(cuerpo()) && leidos[0][0] === V && limites(), 'Foto de quien no está registrado (y fuera del piloto): lee valor y fecha, y dice qué sigue', [r, env]);
L = { ...L, exitosa: false, llave_ok: false }; await mandaM(V, 'document', 'application/pdf'); check(/exitosa/.test(cuerpo()) && /llave de Leadership/.test(cuerpo()) && limites(), 'Avisa si no fue exitosa o no va a la llave', env);
L = { ...L, repetido: true }; await mandaM(V, 'image'); check(/ya está registrado/.test(cuerpo()) && !/falta registrarlo/.test(cuerpo()) && limites(), 'Ya usado en una compra: lo dice y manda al portal', env);
L = { legible: false }; await mandaM(V, 'image'); check(/No alcanzo a leer/.test(cuerpo()) && limites(), 'No es un comprobante o está cortado', env);
L = { error: 'Hiciste muchos intentos. Espera una hora o escribe los datos a mano.' }; await mandaM(V, 'image'); check(/Espera una hora$/.test(cuerpo()) || /Espera una hora/.test(cuerpo()) && !/a mano/.test(cuerpo()), 'Límite de intentos', env);
L = new Error('sin créditos'); r = await mandaM(V, 'image'); check(/Mándamela otra vez/.test(cuerpo()), 'Si la lectura falla, lo dice', [r, env]);
const nl = leidos.length; await mandaM(CAP, 'image'); check(leidos.length === nl, 'La foto de un capitán sigue siendo de sus tareas', env);
for (const t of [V, CAP]) { r = await mandaM(t, 'audio'); check(r === 'audio: solo texto' && /no me envíes audios/.test(cuerpo()) && env.length === 1, 'Audio: solo texto', [r, env]); }
r = await mandaM(V, 'audio'); check(!env.length, 'Varios audios seguidos: un solo aviso', r);
r = await mandaM(V, 'sticker'); check(!env.length, 'Un sticker de alguien sin registro no se responde', r);
check(!ia.length, 'Nada de esto pasa por el asistente con IA');

console.log('\n== Con cargo'); ia.length = 0;
r = await manda(CAP, 'hola'); check(r === 'guia' && ids()[0] === `g:i:capitan_comite:${mesaCap}` && ids().includes('go:crear') && ids().includes('g:foto') && limites(), 'Capitán de mesa: sus pasos', [r, env]);
await manda(CAP, B(ids()[0])); check(inv.at(-1)[1] === 'capitan_comite' && env.length === 2 && /al grupo/.test(cuerpo()) && /\/r\/TOK/.test(cuerpo()), 'Un toque: link de sus capitanes de comité', env);
r = await manda(CAP, B('go:crear')); check(/1 de 5/.test(cuerpo()), 'Crear evento: sigue el paso a paso de la plataforma', env);
r = await manda(CAP, 'menú'); check(r === 'guia' && !ses.get(mo.quien(CAP).conv)?.flow, '«menú» cierra el paso abierto', r);
await manda(CAP, B('g:motor')); check(ids().includes('go:ventas'), 'Más opciones: el menú completo', env);
await manda(CAP, B('g:foto')); check(fotos === 1, 'Mandar mi foto');
await manda(CAP, B('g:clave')); check(claves > 0 && env.length === 1, 'Olvidé mi contraseña desde el menú');
r = await manda(CAP, 'semáforo'); check(/^ok/.test(r), 'Las palabras de siempre siguen en el motor', r);
await manda(ZON, 'hola'); check(ids().slice(0, 3).join() === 'g:caps:0,g:i:capitan_apoyo:zona-eje,g:ciudad' && limites(), 'Platinos y Diamantes: sus 3 pasos', env);
await manda(ZON, B('g:caps:0')); check(ids().join() === 'g:i:capitan_mesa:armenia,g:ciudad', 'Solo ciudades sin capitán', env);
await manda(ZON, B('g:i:capitan_mesa:armenia')); check(/por interno/.test(cuerpo()) && /No lo compartas en grupos/.test(cuerpo()), 'El link del capitán de mesa: por interno', env);
await manda(ZON, B('g:ciudad')); await manda(ZON, 'Manizales, Cartago'); check(ciu.join() === 'Manizales,Cartago' && env.length === 4, 'Agrega varias ciudades con comas', [ciu, env]);
await manda(COM, 'hola'); check(ids()[0] === 'g:d:0', 'Capitán de comité: invitar a su comité', env);
await manda(COM, B('g:d:0')); check(inv.at(-1).slice(1, 4).join() === 'delegado,pereira,Finanzas' && /FINANZAS/.test(cuerpo()), 'El link lleva su comité', inv.at(-1));
await manda(ROY, 'hola'); check(ids().join() === 'g:ver,g:clave,g:ayuda' && limites(), 'Royal: ver resultados', env);
await manda(ADM, 'pásame el link para los Royales'); check(inv.at(-1)[1] === 'royal' && /ROYAL/.test(cuerpo()), 'Administración: «link para los Royales» lo crea de una', env);
await manda(ADM, B('g:inv')); check(ids().length === 6 && limites(), 'Administración: escoge el cargo', env);
await manda(ADM, B('g:a:capitan_zona')); check(ids().join() === 'g:i:capitan_zona:zona-eje,g:nz:capitan_zona', 'Escoge la zona o crea una', env);
await manda(ADM, B('g:nz:capitan_zona')); await manda(ADM, 'Antioquia'); check(/separados por una coma/.test(cuerpo()), 'Sin país lo vuelve a pedir', env);
const k0 = inv.length; await manda(ADM, 'Antioquia, Colombia'); check(inv.length === k0 && ids()[0] === 'g:zsi', 'Antes de crear la zona, confirma', env);
await manda(ADM, B('g:zsi')); check(inv.at(-1).slice(1).join() === 'capitan_zona,,,Antioquia,Colombia' && /ANTIOQUIA/.test(cuerpo()), 'Crea la zona y el link', [inv.at(-1), env]);
await manda(ADM, B('g:zsi')); check(inv.length === k0 + 1, 'Tocar dos veces no la crea otra vez');
await manda(ADM, B('g:i:capitan_mesa:llena')); check(/ya tiene capitán/.test(cuerpo()), 'Si no se puede, dice por qué', env);
check(!ia.length, 'Ningún cargo gastó IA en lo que más se repite', ia);
r = await manda(COM, 'registrar gasto'); check(r !== 'guia', '«registrar gasto» no se confunde con invitar', r);
r = await manda(ROY, '¿qué mesa creció más este mes y por qué?'); check(r === 'ia', 'Pregunta distinta: IA', r);
console.log(`\n${ok} PASS, ${mal} FAIL`); process.exit(mal ? 1 : 0);
