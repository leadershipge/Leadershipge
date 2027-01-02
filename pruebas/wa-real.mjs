// WhatsApp real (wa-webhook y wa-cron) sin Meta y sin red: almacén en memoria y un Meta falso que guarda lo que se le enviaría.
// Corre el MISMO motor del portal (datos de ejemplo) que usarán las funciones de Supabase.
// Uso: node pruebas/wa-real.mjs
import { parseHTML } from 'linkedom';
import { createHmac } from 'node:crypto';
import { MARCADO, CODIGO } from '../supabase/functions/_compartido/portal.js';
import { crearMotor } from '../supabase/functions/_compartido/motor.ts';
import { firmaMeta, verificacion, leerWebhook, aGraph, variables, plantillaDe, e164, puedeEnviar } from '../supabase/functions/_compartido/meta.ts';
import { procesarWebhook, procesarCron, despachar, motorCompartido, almacenSupabase } from '../supabase/functions/_compartido/servidor.ts';

const R = []; const check = (c, m, d) => { R.push(!!c); console.log((c ? 'PASS ' : 'FAIL ') + m + (!c && d != null ? '  :: ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 400) : '')); };
const step = t => console.log('\n== ' + t);
const APP = 'https://leadershipge.vercel.app/';

// ---------- almacén en memoria ----------
function almacenMemoria() {
  const A = { entrantes: new Map(), envios: new Map(), sesiones: new Map(), docs: [], ajustes: { envio_real: true, solo_numeros: [] }, media: [], escrituras: [] };
  A.api = {
    docs: async () => A.docs, docsDesde: async () => [],
    guardarDoc: async e => { A.escrituras.push(e); },
    entranteNuevo: async e => { if (A.entrantes.has(e.wamid)) return false; A.entrantes.set(e.wamid, { ...e, de: e164(e.de), recibido: e.cuando }); return true; },
    entranteListo: async (w, nota) => { const x = A.entrantes.get(w); if (x) { x.procesado = true; x.nota = nota; } },
    ultimaEntrada: async tel => { let u = null; for (const x of A.entrantes.values()) if (x.de === e164(tel) && (!u || x.recibido > u)) u = x.recibido; return u; },
    sesion: async c => A.sesiones.has(c) ? JSON.parse(JSON.stringify(A.sesiones.get(c))) : null,
    guardarSesion: async (c, s) => { A.sesiones.set(c, JSON.parse(JSON.stringify(s))); },
    envioNuevo: async (id, to, p) => { if (A.envios.has(id)) return false; A.envios.set(id, { to, plantilla: p, estado: 'enviando' }); return true; },
    envioListo: async (id, w, err) => { Object.assign(A.envios.get(id), { wamid: w, estado: err ? 'error' : 'enviado', error: err }); },
    estadoEnvio: async (w, est) => { for (const x of A.envios.values()) if (x.wamid === w) x.estado = est; },
    ajustes: async () => A.ajustes,
    subirMedia: async (ruta, bytes, mime) => { A.media.push({ ruta, n: bytes.length, mime }); return 'https://firmado/' + ruta; },
  };
  return A;
}
// ---------- Meta falso ----------
const META = { token: 'TOKEN', phoneId: '999' };
let enviados = [], nW = 0;
const fetchMeta = async (url, init) => {
  if (url.endsWith('/999/messages')) { const b = JSON.parse(init.body); enviados.push(b); return new Response(JSON.stringify({ messages: [{ id: 'wamid.S' + (++nW) }] }), { status: 200 }); }
  if (url.endsWith('/MEDIA1')) return new Response(JSON.stringify({ url: 'https://lookaside.fbsbx.com/x', mime_type: 'image/jpeg' }), { status: 200 });
  if (url.startsWith('https://lookaside.fbsbx.com/')) return new Response(new Uint8Array([255, 216, 255, 0, 1, 2]), { status: 200, headers: { 'content-type': 'image/jpeg' } });
  return new Response('{"error":{"message":"no"}}', { status: 404 });
};
const ts = () => String(Math.floor(Date.now() / 1000));
let nM = 0;
const msg = (from, extra) => ({ from, id: 'wamid.E' + (++nM), timestamp: ts(), ...extra });
const txt = (from, body) => msg(from, { type: 'text', text: { body } });
const fila = (from, id, title) => msg(from, { type: 'interactive', interactive: { type: 'list_reply', list_reply: { id, title } } });
const boton = (from, id, title) => msg(from, { type: 'interactive', interactive: { type: 'button_reply', button_reply: { id, title } } });
const btnPlantilla = (from, payload, text) => msg(from, { type: 'button', button: { payload, text } });
const wh = (msgs, statuses = []) => ({ object: 'whatsapp_business_account', entry: [{ id: 'WABA', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { phone_number_id: '999' }, contacts: msgs.map(m => ({ wa_id: m.from, profile: { name: 'Prueba' } })), messages: msgs, statuses } }] }] });
const ultimo = to => [...enviados].reverse().find(b => b.to === to);
const cuerpoDe = b => b?.text?.body || b?.interactive?.body?.text || '';

// ======================================================================
step('1. Firma de Meta, alta del webhook y lectura de lo que llega');
const secreto = 'app-secret-de-prueba';
const cuerpo = JSON.stringify(wh([txt('573165055320', 'hola')]));
const firma = 'sha256=' + createHmac('sha256', secreto).update(cuerpo).digest('hex');
check(await firmaMeta(secreto, firma, cuerpo), 'Firma X-Hub-Signature-256 válida');
check(!(await firmaMeta(secreto, firma, cuerpo.replace('hola', 'hoLa'))), 'Cuerpo alterado: firma no válida');
check(!(await firmaMeta('', firma, cuerpo)) && !(await firmaMeta(secreto, null, cuerpo)), 'Sin secreto configurado o sin firma: se rechaza (falla cerrado)');
check(verificacion(new URLSearchParams('hub.mode=subscribe&hub.verify_token=VT&hub.challenge=123'), 'VT').body === '123', 'Alta del webhook: devuelve hub.challenge con el token correcto');
check(verificacion(new URLSearchParams('hub.mode=subscribe&hub.verify_token=otro&hub.challenge=123'), 'VT').status === 403 && verificacion(new URLSearchParams('hub.mode=subscribe&hub.verify_token=&hub.challenge=1'), '').status === 403, 'Token equivocado o sin configurar: 403');
const L = leerWebhook(wh([txt('573001', ' Hola  '), fila('573001', 'go:crear', 'Crear evento'), boton('573001', 'tpl:abc:1', 'No puedo'), btnPlantilla('573001', 'tpl:m1:0', 'Aprobar'), msg('573001', { type: 'image', image: { id: 'MEDIA1', mime_type: 'image/jpeg', caption: 'recibo' } }), msg('573001', { type: 'sticker', sticker: {} })], [{ id: 'wamid.S1', status: 'delivered', timestamp: ts() }, { id: 'wamid.S2', status: 'failed', timestamp: ts(), errors: [{ code: 131047, title: 'Re-engagement message' }] }]));
check(L.mensajes.map(m => m.tipo).join() === 'texto,lista,boton,plantilla,foto,otro', 'Tipos: texto, fila de lista, botón, botón de plantilla, foto y otros', L.mensajes.map(m => m.tipo));
check(L.mensajes[0].inp.txt === 'Hola' && L.mensajes[1].inp.id === 'go:crear' && L.mensajes[3].inp.id === 'tpl:m1:0' && L.mensajes[4].media.id === 'MEDIA1', 'Texto, ids y media se leen bien');
check(L.estados.length === 2 && L.estados[1].estado === 'failed' && /131047/.test(L.estados[1].error), 'Estados de entrega con su error');
check(e164('+57 316 505 5320') === '573165055320' && e164('3165055320') === '573165055320' && e164('12') === '', 'Números a formato de WhatsApp (57 + celular)');
check(!puedeEnviar({ envio_real: false }, '573001').ok && !puedeEnviar({}, '573001').ok && puedeEnviar({ envio_real: true }, '573001').ok, 'Interruptor general: apagado o sin ajuste = no sale nada');
check(!puedeEnviar({ envio_real: true, solo_numeros: ['+57 316 505 5320'] }, '573001112233').ok && puedeEnviar({ envio_real: true, solo_numeros: ['+57 316 505 5320'] }, '573165055320').ok, 'Lista de números del piloto');

// ======================================================================
step('2. Motor del portal en el servidor');
const mo = await crearMotor({ parseHTML, marcado: MARCADO, codigo: CODIGO, docs: {}, demo: true, app: APP });
check(mo.S.loaded && mo.S.personas.length > 50, 'El portal carga sin navegador', mo.ms + ' ms');
check(mo.M.APP_URL === APP, 'Los links de los mensajes apuntan al portal publicado', mo.M.APP_URL);
const CAT = mo.M.WA27.CAT27;
check(CAT.some(p => p[0] === 'la_mensaje_nuevo') && CAT.every(p => /^[a-z0-9_]+$/.test(p[0]) && p[3].split('{{').length - 1 === p[4].length), 'Catálogo: plantilla de respaldo y un ejemplo por cada variable');
check(CAT.filter(p => p[2] !== 'AUTHENTICATION').every(p => !/^\{\{|\}\}$/.test(p[3].trim())), 'Ninguna plantilla empieza ni termina con una variable (Meta las rechaza)', CAT.filter(p => /^\{\{|\}\}$/.test(p[3].trim())).map(p => p[0]));
check(new Set(CAT.map(p => p[0])).size === CAT.length, 'Nombres de plantilla únicos');
const A = almacenMemoria();
const ctx = { almacen: A.api, motor: async () => mo, meta: META, fetch: fetchMeta, app: APP };
const CAP = '573165055320', FIN = '573082746688';

// ======================================================================
step('3. El capitán escribe «hola» → menú de lista real');
let r = await procesarWebhook(wh([txt(CAP, 'hola')]), ctx);
let b = ultimo(CAP);
check(r[0].startsWith('ok') && b?.type === 'interactive' && b.interactive.type === 'list', 'Responde con una lista interactiva', r);
const filas = b.interactive.action.sections.flatMap(s => s.rows);
check(filas.some(f => f.id === 'go:crear' && f.title === 'Crear evento') && filas.length <= 10 && filas.every(f => f.title.length <= 24 && (f.description || '').length <= 72), 'Filas del capitán con los límites de WhatsApp');
check(/Paula/.test(b.interactive.body.text) && b.to === CAP, 'Saluda por el nombre al número que escribió');
check(A.envios.size === 1 && [...A.envios.values()][0].plantilla === 'libre', 'Dentro de la ventana de 24 h: mensaje normal, sin plantilla');

step('4. Conversación guiada que sobrevive a un reinicio del servidor');
await procesarWebhook(wh([fila(CAP, 'go:crear', 'Crear evento')]), ctx);
b = ultimo(CAP); check(/1 de 5/.test(cuerpoDe(b)) && b.interactive?.type === 'list', 'Paso 1 de 5: lista de tipos', cuerpoDe(b));
const tipo = b.interactive.action.sections.flatMap(s => s.rows).find(f => /Super Meeting|Academia/.test(f.title));
check(A.sesiones.get('demo-p0')?.flow === 'crear', 'La sesión queda guardada en la base', A.sesiones.get('demo-p0'));
const mo2 = await crearMotor({ parseHTML, marcado: MARCADO, codigo: CODIGO, docs: {}, demo: true, app: APP });
const ctx2 = { ...ctx, motor: async () => mo2 };
await procesarWebhook(wh([fila(CAP, tipo.id, tipo.title)]), ctx2);
check(/2 de 5/.test(cuerpoDe(ultimo(CAP))), 'Otro servidor (arranque en frío) sigue en el paso 2 de 5', cuerpoDe(ultimo(CAP)));
await procesarWebhook(wh([txt(CAP, 'cancelar')]), ctx2);
check(/cancelado/i.test(cuerpoDe(ultimo(CAP))) && !A.sesiones.get('demo-p0')?.flow, '«cancelar» sale del paso guiado');

step('5. Meta reintenta el mismo mensaje: se procesa una sola vez');
const rep = txt(CAP, 'menú'); const n0 = enviados.length;
await procesarWebhook(wh([rep]), ctx); await procesarWebhook(wh([rep]), ctx);
check(enviados.length === n0 + 1, 'Un solo envío para el mismo wamid', enviados.length - n0);

step('6. Número desconocido');
await procesarWebhook(wh([txt('573009998877', 'hola')]), ctx);
check(/no está registrado/.test(cuerpoDe(ultimo('573009998877'))), 'Responde que pida al capitán que lo agregue');
const n1 = enviados.length; await procesarWebhook(wh([txt('573009998877', 'hola?')]), ctx);
check(enviados.length === n1, 'No le repite el aviso el mismo día');

step('7. Interruptor apagado y lista del piloto');
A.ajustes = { envio_real: false }; const n2 = enviados.length; const w0 = mo.escrituras.length;
r = await procesarWebhook(wh([txt(CAP, 'semáforo')]), ctx);
check(enviados.length === n2 && /ignorado/.test(r[0]) && mo.escrituras.length === w0, 'Apagado: no procesa ni envía nada', r);
A.ajustes = { envio_real: true, solo_numeros: [FIN] };
r = await procesarWebhook(wh([txt(CAP, 'semáforo')]), ctx);
check(/^ok/.test(r[0]) && enviados.length > n2 && enviados.slice(n2).every(m => e164(m.to) === CAP), 'Persona registrada fuera de la lista del piloto: se le responde solo a ella', r);
const n3 = enviados.length;
r = await procesarWebhook(wh([txt('573001112233', 'hola, necesito ayuda con mis boletas')]), ctx);
check(enviados.length === n3 && /solo_numeros/.test(r[0]), 'Número sin registro fuera de la lista y sin IA: ignorado', r);
A.ajustes = { envio_real: true, solo_numeros: [] };

step('8. Plantilla fuera de la ventana y su botón (Finanzas aprueba el presupuesto)');
const fin01 = mo.S.mensajes.find(m => m.codigo === 'FIN-01' && m.estado !== 'respondido' && m.telefono);
check(!!fin01, 'Hay un FIN-01 pendiente en los datos de ejemplo');
const tFin = e164(fin01.telefono);
await despachar([fin01], ctx, mo);
b = ultimo(tFin);
check(b?.type === 'template' && b.template.name === 'la_presupuesto_aprobar' && b.template.language.code === 'es_CO', 'Sale con la plantilla la_presupuesto_aprobar en es_CO', b);
const prm = b.template.components.find(c => c.type === 'body').parameters.map(p => p.text);
check(prm.length === 6 && prm.every(Boolean) && prm.every(p => !/\n/.test(p)), 'Seis variables, ninguna vacía ni con saltos de línea', prm);
const qr = b.template.components.filter(c => c.type === 'button');
const iAprobar = fin01.botones.findIndex(x => x.t === 'Aprobar');
check(qr.length >= 2 && qr[0].parameters[0].payload === `tpl:${fin01.id}:${iAprobar}`, 'Botón «Aprobar» lleva tpl:<mensaje>:<botón>', qr);
const nfin = enviados.length;
await procesarWebhook(wh([btnPlantilla(tFin, qr[0].parameters[0].payload, 'Aprobar')]), ctx);
const fin01b = mo.S.mensajes.find(m => m.id === fin01.id);
check(fin01b.estado === 'respondido' && fin01b.respuesta === 'Aprobar', 'El toque hace la acción del portal (mensaje respondido)', fin01b.estado);
check(enviados.length > nfin && enviados.slice(nfin).some(x => x.to === tFin), 'Finanzas recibe la confirmación', enviados.slice(nfin).map(x => x.to + ' ' + (x.template?.name || x.type)));
const otros = enviados.slice(nfin).filter(x => x.to !== tFin);
check(otros.every(x => x.type === 'template'), 'Lo que sale a otras personas (que no han escrito) va como plantilla', otros.map(x => x.type));

step('9. Respaldo: un aviso que no cuadra con ninguna plantilla');
const aviso = mo.S.mensajes.find(m => m.dir === 'out' && m.telefono && m.codigo && m.codigo !== 'LIBRE' && !plantillaDe(m, CAT) && !A.envios.has(m.id) && e164(m.telefono) !== CAP);
check(!!aviso, 'Hay un aviso libre (p. ej. cambio de orador por comité)', aviso?.codigo);
const tAv = e164(aviso.telefono);
await despachar([aviso], ctx, mo);
b = ultimo(tAv);
check(b?.template?.name === 'la_mensaje_nuevo' && b.template.components.find(c => c.type === 'button').parameters[0].payload === 'ver:' + aviso.id, 'Sale «la_mensaje_nuevo» con el botón «Ver mensaje»', b?.template);
await procesarWebhook(wh([btnPlantilla(tAv, 'ver:' + aviso.id, 'Ver mensaje')]), ctx);
b = ultimo(tAv);
check(b?.type !== 'template' && cuerpoDe(b).startsWith(aviso.texto.slice(0, 40)), 'Al tocar llega el texto completo', cuerpoDe(b).slice(0, 80));

step('10. Foto que llega por WhatsApp');
const DEL = e164(mo.S.personas.find(p => p.mesaId === 'demo-bog' && p.rol === 'Coordinador de comité' && p.telefono)?.telefono);
const nm = enviados.length;
await procesarWebhook(wh([msg(DEL, { type: 'image', image: { id: 'MEDIA1', mime_type: 'image/jpeg' } })]), ctx);
check(A.media.length === 1 && /^whatsapp\/demo-bog\/wamid\.E\d+\.jpg$/.test(A.media[0].ruta) && A.media[0].n === 6, 'Se baja de Meta y se guarda en Storage (bucket mesa, carpeta de su mesa)', A.media);
check(enviados.length > nm && ultimo(DEL), 'El asistente responde a la foto', cuerpoDe(ultimo(DEL)).slice(0, 120));

step('11. Estados de entrega');
const unEnvio = [...A.envios.values()].find(x => x.wamid);
await procesarWebhook(wh([], [{ id: unEnvio.wamid, status: 'read', timestamp: ts() }]), ctx);
check(unEnvio.estado === 'read', 'El «leído» de Meta queda en wa_envios');

step('12. Motor de fechas (wa-cron)');
A.ajustes = { envio_real: false };
check((await procesarCron(ctx)).omitido, 'Con el interruptor apagado no corre');
A.ajustes = { envio_real: true };
const nc = enviados.length; mo.S.waOff = 3 * 864e5 + 2 * 36e5;
const c1 = await procesarCron(ctx);
const nuevos = enviados.slice(nc);
check(c1.enviados > 0 && nuevos.length === c1.enviados, 'Recordatorios del día salen por WhatsApp', c1);
check(nuevos.every(x => x.type === 'template' || A.envios.size), 'Fuera de la ventana salen como plantilla', nuevos.map(x => x.type + ':' + (x.template?.name || '')).slice(0, 8));
const c2 = await procesarCron(ctx);
check(c2.enviados === 0, 'La siguiente pasada no repite envíos', c2);
mo.S.waOff = 0;

step('13. Motor compartido: carga una vez y luego solo lo que cambió');
let cargas = 0, desde = 0;
const alm2 = { ...A.api, docs: async () => { cargas++; return [{ col: 'mesas', id: 'm1', mesa_id: 'm1', data: { nombre: 'Mesa real', ciudad: 'Cali' }, actualizado: '2026-12-01T00:00:00Z' }]; }, docsDesde: async m => { desde++; return [{ col: 'mesas', id: 'm2', mesa_id: 'm2', data: { nombre: 'Pereira', ciudad: 'Pereira' }, actualizado: '2026-12-02T00:00:00Z' }]; } };
let reloj = 0;
const comp = motorCompartido((docs, persistir) => crearMotor({ parseHTML, marcado: MARCADO, codigo: CODIGO, docs, persistir, app: APP }), alm2, () => reloj);
const m1 = await comp(); const m2 = await comp();
check(m1 === m2 && cargas === 1 && desde === 1, 'Segunda llamada reutiliza el motor y trae solo lo nuevo', { cargas, desde });
check(m1.S.mesas.map(x => x.nombre).sort().join() === 'Mesa real,Pereira', 'Sin datos de ejemplo en producción y con el cambio aplicado', m1.S.mesas.map(x => x.nombre));
reloj = 11 * 60e3; await comp(); check(cargas === 2, 'Cada 10 minutos recarga todo');
await m1.entrada('573165055320', { txt: 'hola' });
check(m1.quien('573165055320') === null, 'En producción el número de una persona de ejemplo no entra');

step('14. Cada texto que arma el portal cuadra con una plantilla del catálogo (40 días simulados)');
{
  const ms = await crearMotor({ parseHTML, marcado: MARCADO, codigo: CODIGO, docs: {}, demo: true, app: APP });
  const vistos = new Map(); const junta = () => { for (const m of ms.S.mensajes) if (m.dir === 'out' && m.telefono && m.codigo && m.codigo !== 'LIBRE' && !/^d4/.test(m.clave || '')) vistos.set(m.id, m); };
  junta(); for (let d = -10; d <= 40; d++) for (const h of [0, 6, 12, 18]) { ms.S.waOff = d * 864e5 + h * 36e5; try { ms.M.waSync(); } catch (_) { } junta(); }
  const sin = {}, usadas = new Set(); let n = 0;
  for (const m of vistos.values()) { n++; const h = plantillaDe(m, CAT); if (h) usadas.add(h.p[0]); else (sin[m.codigo] = sin[m.codigo] || []).push(m.texto.slice(0, 120)); }
  check(n > 500, 'El motor de fechas genera mensajes de todo tipo', n);
  // ORA-06 por comité (cambio de orador) y ORA-09 (¿le recuerdo al orador?) son texto libre: salen con la plantilla de respaldo
  check(Object.keys(sin).every(k => k === 'ORA-06' || k === 'ORA-09'), 'Todo lo que sale a un celular cuadra con su plantilla (salvo los avisos libres de cambio de orador y la pregunta de recordarle)', sin);
  // 18: a las 48 h ya no salen solos el recordatorio al orador (la_orador_confirmar) ni el aviso al de Oradores (HUM-01);
  // ahora se le pregunta (ORA-09) y el recordatorio sale solo si dice que sí (lo prueba pruebas/orador-recordar.mjs)
  check(usadas.size >= 18, 'Se usan ' + usadas.size + ' plantillas distintas', [...usadas].join(', '));
}

step('15. «Olvidé mi contraseña» por WhatsApp: link de un solo uso');
{
  const AC = almacenMemoria(); let reloj = Date.parse('2027-01-10T15:00:00Z'); const links = [];
  const CUENTAS = { '3001112233': [{ email: 'laura@x.co', nombre: 'Laura Gómez' }], '3004445566': [{ email: 'a@x.co', nombre: 'A' }, { email: 'b@x.co', nombre: 'B' }] };
  AC.api.usuariosPorTelefono = async tel => CUENTAS[tel.slice(-10)] || [];
  AC.api.linkRecuperacion = async (email, volver) => { links.push([email, volver]); return 'https://auth.example/verify?token=UNO-' + links.length; };
  const cx = { ...ctx, almacen: AC.api, ahora: () => reloj };
  const L = '573001112233';
  let rr = await procesarWebhook(wh([txt(L, 'Olvidé mi contraseña')]), cx);
  check(rr[0] === 'clave: link enviado' && links.length === 1 && links[0][0] === 'laura@x.co' && links[0][1] === APP, 'Número con una cuenta: pide el link de recuperación para ese correo y vuelve al portal', [rr, links]);
  check(/Hola, Laura\./.test(cuerpoDe(ultimo(L))) && /token=UNO-1/.test(cuerpoDe(ultimo(L))) && /una sola vez/.test(cuerpoDe(ultimo(L))), 'Le llega el link por WhatsApp con su nombre', cuerpoDe(ultimo(L)));
  check(![...AC.envios.values()].some(x => JSON.stringify(x).includes('token=')), 'El link no queda guardado en wa_envios');
  rr = await procesarWebhook(wh([txt(L, 'olvide mi clave')]), cx);
  check(rr[0] === 'clave: espera' && links.length === 1 && /Ya te mandé un link/.test(cuerpoDe(ultimo(L))), 'Si lo vuelve a pedir antes de 10 minutos, no genera otro link', rr);
  reloj += 11 * 60e3;
  rr = await procesarWebhook(wh([txt(L, 'quiero recuperar mi contraseña')]), cx);
  check(rr[0] === 'clave: link enviado' && links.length === 2, 'Pasados 10 minutos sí puede pedir uno nuevo', rr);
  rr = await procesarWebhook(wh([txt('573009998877', 'Olvidé mi contraseña')]), cx);
  check(rr[0] === 'clave: sin cuenta' && /No encuentro una cuenta/.test(cuerpoDe(ultimo('573009998877'))) && links.length === 2, 'Número sin cuenta: no hay link, le dice que pida ayuda', rr);
  rr = await procesarWebhook(wh([txt('573004445566', 'perdí la clave')]), cx);
  check(rr[0] === 'clave: varias cuentas' && links.length === 2, 'Número en dos cuentas: no adivina cuál, no manda link', rr);
  AC.ajustes = { envio_real: true, solo_numeros: ['573000000000'] };
  rr = await procesarWebhook(wh([txt(L, 'Olvidé mi contraseña')]), cx);
  check(/^clave/.test(rr[0]) && links.length === 2, 'Fuera de la lista del piloto, quien tiene cuenta sí puede recuperar la contraseña (con el mismo límite)', rr);
  AC.ajustes = { envio_real: true, solo_numeros: [] };
  rr = await procesarWebhook(wh([txt(CAP, 'olvidé el evento de mañana')]), cx);
  check(!/^clave/.test(rr[0]), 'Otros textos con «olvidé» siguen al asistente normal', rr);
  // La vista previa de WhatsApp abre el link antes que la persona: no puede ser el de Supabase (/verify), que se gasta al abrirlo
  const T = 'a1b2c3d4'.repeat(7); const sbF = { auth: { admin: { generateLink: async () => ({ data: { properties: { action_link: 'https://x.supabase.co/auth/v1/verify?token=' + T, hashed_token: T } }, error: null }) } } };
  const lk = await almacenSupabase(sbF).linkRecuperacion('laura@x.co', 'https://app.leadershipamericas.com/');
  check(lk === 'https://app.leadershipamericas.com/#clave=' + T, 'El link abre el portal con el token después del #: la vista previa de WhatsApp no lo gasta', lk);
}

step('15b. Link personal: se le pregunta a quien invitó y el cargo se entrega con su sí');
{
  const AC = almacenMemoria(); AC.ajustes = { envio_real: true, solo_numeros: ['573215966681'] };
  const N = '573001230001', J = '573001230002'; const dec = []; let avisos = [];
  const sol = { ok: true, pendiente: true, codigo: 'ABC234', nombre: 'Ana Ruiz', telefono: N, rol: 'capitan_mesa', rol_nombre: 'Capitán de mesa', mesa: 'Mesa local · Pereira', ciudad: 'Pereira', aprobadores: [{ telefono: J, nombre: 'Juan Pérez' }] };
  AC.api.confirmarRegistro = async () => sol;
  AC.api.decidirRegistro = async (c, tel, si) => { dec.push([c, tel, si]); if (tel !== J) return { ok: false, motivo: 'Solo quien invitó o la administración puede responder esta solicitud' }; avisos = [{ ...sol, si, links: [{ para: 'capitan_comite', token: 'TK9' }] }]; return { ...sol, ok: true, ya: false, si }; };
  AC.api.avisosRegistro = async () => { const a = avisos; avisos = []; return a; };
  AC.api.pendientesRegistro = async tel => tel === J ? [{ ...sol, confirmado: true }] : [];
  const cx = { ...ctx, almacen: AC.api };
  await procesarWebhook(wh([txt(J, 'hola')]), cx);
  let rr = await procesarWebhook(wh([txt(N, 'CONFIRMAR ABC234')]), cx);
  const pide = enviados.filter(x => x.to === J).at(-1);
  check(rr[0] === 'registro: solicitud capitan_mesa' && /Falta un paso/.test(cuerpoDe(ultimo(N))) && !/\/r\//.test(cuerpoDe(ultimo(N))), 'La persona queda esperando y no recibe links', rr);
  check(pide.interactive?.action?.buttons?.map(b => b.reply.id).join() === 'apr:si:ABC234,apr:no:ABC234', 'A quien invitó le llega la pregunta con dos botones', pide);
  rr = await procesarWebhook(wh([{ ...txt(N, ''), type: 'interactive', text: undefined, interactive: { type: 'button_reply', button_reply: { id: 'apr:si:ABC234', title: 'Sí' } } }]), cx);
  check(rr[0] === 'registro: decisión no válida' && !/TK9/.test(cuerpoDe(ultimo(N))), 'La misma persona no se puede aprobar', rr);
  rr = await procesarWebhook(wh([txt(J, 'pendientes')]), cx);
  check(rr[0] === 'registro: 1 pendientes', 'Con «pendientes» vuelve a ver la pregunta', rr);
  rr = await procesarWebhook(wh([{ ...txt(J, ''), type: 'interactive', text: undefined, interactive: { type: 'button_reply', button_reply: { id: 'apr:si:ABC234', title: 'Sí' } } }]), cx);
  check(rr[0] === 'registro: aprobada' && dec.at(-1)[2] === true && /TK9/.test(cuerpoDe(ultimo(N))), 'Con el sí, la persona recibe su link para los comités', rr);
}

step('16. Registro por invitación: «CONFIRMAR <código>» confirma el número y entrega el link de la cadena');
{
  const AC = almacenMemoria(); const pedidos = [];
  AC.api.confirmarRegistro = async (c, tel) => { pedidos.push([c, tel]); return c === 'ABC234'
    ? { ok: true, ya: false, nombre: 'Laura Gómez', rol: 'capitan_mesa', rol_nombre: 'Capitán de mesa local', mesa: 'Mesa local · Pereira', links: [{ para: 'capitan_comite', token: 'TOK1' }] }
    : { ok: false }; };
  AC.ajustes = { envio_real: true, solo_numeros: ['573215966681'] };
  const cx = { ...ctx, almacen: AC.api };
  const N = '573001239876';
  let rr = await procesarWebhook(wh([txt(N, 'CONFIRMAR abc234')]), cx);
  check(rr[0] === 'registro: confirmado capitan_mesa' && pedidos[0][0] === 'ABC234' && pedidos[0][1] === N, 'Confirma el código desde su número aunque no esté todavía en la lista del piloto', [rr, pedidos]);
  const t = enviados.filter(x => x.to === N).slice(-2).map(cuerpoDe).join('\n');
  check(/Hola, Laura/.test(t) && /Capitán de mesa local/.test(t) && t.includes(APP.replace(/\/+$/, '') + '/r/TOK1'), 'Le responde con su rol y el link para invitar a sus capitanes de comité', t);
  rr = await procesarWebhook(wh([txt(N, 'confirmar ZZZ999')]), cx);
  check(rr[0] === 'registro: código no existe' && /No encuentro ese código/.test(cuerpoDe(ultimo(N))), 'Código inventado: le dice que revise', rr);
  AC.ajustes = { envio_real: false };
  const antes = enviados.length;
  rr = await procesarWebhook(wh([txt(N, 'CONFIRMAR ABC234')]), cx);
  check(enviados.length === antes, 'Con el WhatsApp real apagado no sale nada', rr);
}

step('17. Asistente con IA: el texto libre que el motor no entiende lo responde Claude');
{
  const AC = almacenMemoria(); AC.ajustes = { envio_real: true, solo_numeros: [] };
  const vistos = [];
  const cx = { ...ctx, almacen: AC.api, ia: async (t, tel) => { vistos.push([t, tel]); return tel === CAP ? '¡Claro que sí! 🙌 Aquí tienes el link.' : null; } };
  let rr = await procesarWebhook(wh([txt(CAP, 'oye, va a entrar alguien nuevo a mi equipo, cómo lo invito?')]), cx);
  check(rr[0] === 'ia' && vistos.length === 1 && /Aquí tienes el link/.test(cuerpoDe(ultimo(CAP))), 'Texto libre del capitán: responde la IA', [rr, vistos]);
  rr = await procesarWebhook(wh([txt(CAP, 'menú')]), cx);
  check(rr[0] !== 'ia' && vistos.length === 1, '«menú» sigue con los botones del motor, no pasa por la IA', rr);
  rr = await procesarWebhook(wh([txt('573009990000', 'hola, quién eres?')]), cx);
  check(rr[0] !== 'ia' && vistos.length === 2, 'Número sin registro: la IA no responde y sigue el aviso normal', rr);
  const cx2 = { ...cx, ia: async () => { throw new Error('sin créditos'); } };
  rr = await procesarWebhook(wh([txt(CAP, 'cuéntame algo del súper meeting por favor')]), cx2);
  check(rr[0] !== 'ia' && !/^error/.test(rr[0]), 'Si la IA falla, responde el asistente normal', rr);
  // Órdenes largas (no solo preguntas) van a la IA, y una frase larga no se queda trabada en un paso del menú
  const n0 = vistos.length;
  rr = await procesarWebhook(wh([txt(CAP, 'Programa el evento semanal Academia Global todos los martes a las 8 de la noche')]), cx);
  check(rr[0] === 'ia' && vistos.length === n0 + 1, 'Una orden larga («Programa el evento semanal…») la responde la IA, no el formulario del menú', rr);
  rr = await procesarWebhook(wh([txt(CAP, 'crear evento')]), cx);
  check(rr[0] !== 'ia', '«crear evento» corto sigue abriendo el formulario del menú', rr);
  rr = await procesarWebhook(wh([txt(CAP, 'El orador de esta semana es Pedro Pérez y su WhatsApp es 3001234567')]), cx);
  check(rr[0] === 'ia' && vistos.length === n0 + 2, 'Con el formulario abierto, una frase larga que no es la respuesta va a la IA', rr);
  const sesCap = [...AC.sesiones?.values?.() || []].find(x => x && 'flow' in x) || null;
  check(!sesCap || !sesCap.flow, 'Y el formulario que estaba abierto se cierra (no queda trabado)', sesCap);
  // Si el asistente acaba de preguntar (¿lo confirmo?), la respuesta corta es para él, no para el menú
  const ahoraT = (cx.ahora || Date.now)();
  const kIA = 'ia:' + CAP.replace(/\D/g, '');
  await AC.api.guardarSesion(kIA, { t: new Date(ahoraT).toISOString(), historia: [{ r: 'user', c: 'programa la academia' }, { r: 'assistant', c: 'Queda los martes a las 8:00 p. m.\n\n¿Lo programo así? ✅\n\n[Acciones hechas en la plataforma: programar_evento_semanal (solo el resumen, falta su sí)]' }] });
  const n2 = vistos.length;
  rr = await procesarWebhook(wh([txt(CAP, 'Sí, confirmado')]), cx);
  check(rr[0] === 'ia' && vistos.length === n2 + 1, '«Sí, confirmado» después de una pregunta del asistente: lo recibe la IA', rr);
  await AC.api.guardarSesion(kIA, { t: new Date(ahoraT - 2 * 3600e3).toISOString(), historia: [{ r: 'assistant', c: '¿Lo confirmo?' }] });
  rr = await procesarWebhook(wh([txt(CAP, 'menú')]), cx);
  check(rr[0] !== 'ia', 'Pregunta vieja (2 horas): «menú» vuelve a los botones', rr);
  await AC.api.guardarSesion(kIA, { t: new Date(ahoraT).toISOString(), historia: [{ r: 'assistant', c: 'Listo, quedó programado ✅' }] });
  rr = await procesarWebhook(wh([txt(CAP, 'menú')]), cx);
  check(rr[0] !== 'ia', 'Si el asistente no preguntó nada, «menú» sigue en los botones', rr);
}

step('18. Ayuda fuera de la lista del piloto: compradores y personas registradas');
{
  const AC = almacenMemoria(); AC.ajustes = { envio_real: true, solo_numeros: [FIN] };
  const COMPRADOR = '573007778899';
  const cx = { ...ctx, almacen: AC.api, ia: async (t, tel) => tel === COMPRADOR ? 'Hola 🙌 Te explico cómo sacar tu QR.' : null };
  const n0 = enviados.length;
  let rr = await procesarWebhook(wh([txt(COMPRADOR, 'hola, no me sale el QR de mis boletas')]), cx);
  check(rr[0] === 'ia' && enviados.length === n0 + 1 && e164(enviados.at(-1).to) === COMPRADOR, 'Comprador sin registro y fuera del piloto: le responde la IA', rr);
  const n1 = enviados.length;
  rr = await procesarWebhook(wh([{ ...txt(COMPRADOR, ''), type: 'image', image: { id: 'm1', mime_type: 'image/jpeg' }, text: undefined }]), cx);
  check(/^ignorado/.test(rr[0]) && enviados.length === n1, 'Comprador fuera del piloto que no escribe texto: no se procesa', rr);
  AC.ajustes = { envio_real: false, solo_numeros: [] };
  rr = await procesarWebhook(wh([txt(COMPRADOR, 'hola')]), cx);
  check(/^ignorado/.test(rr[0]) && enviados.length === n1, 'Con el interruptor general apagado no responde a nadie', rr);
}

console.log('\n### Botón de una convocatoria: le llega el audio');
{ const antes = A.ajustes; A.ajustes = { envio_real: true, solo_numeros: [], audios: { conv: { media: 'MEDIA123', texto: '¡Te esperamos!' } } };
  const n = enviados.length; const r = await procesarWebhook(wh([btnPlantilla('573001112233', 'audio:conv', 'Quiero escucharlo')]), ctx);
  const van = enviados.slice(n);
  check(r[0] === 'audio: enviado' && van[0]?.type === 'audio' && van[0].audio.id === 'MEDIA123' && van[1]?.text?.body === '¡Te esperamos!' && van.every(m => m.to === '573001112233'), 'Toca el botón y le llega el audio y el texto, aunque no esté en el piloto', { r, van });
  const m = enviados.length; const r2 = await procesarWebhook(wh([btnPlantilla('573001112233', 'audio:otro', 'X')]), ctx);
  check(r2[0] === 'audio: no configurado' && enviados.length === m, 'Un audio que no existe no envía nada', r2);
  A.ajustes = antes; }
const ok = R.filter(Boolean).length; console.log(`\n${ok} PASS · ${R.length - ok} FAIL`);
process.exit(ok === R.length ? 0 : 1);
