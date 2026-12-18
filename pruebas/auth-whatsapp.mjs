// Prueba del hook de código por WhatsApp: firma de Supabase, mensaje de Meta y errores. No envía nada real.
import { manejar, mensajeCodigo } from '../supabase/functions/auth-whatsapp/logica.ts';
import { createHmac } from 'node:crypto';
const R = []; const check = (c, m, d) => { R.push(!!c); console.log((c ? 'PASS ' : 'FAIL ') + m + (!c && d != null ? '  :: ' + JSON.stringify(d).slice(0, 300) : '')); };

const raw = Buffer.from('secreto-de-prueba-32-bytes-123456').toString('base64');
const env = { secreto: 'v1,whsec_' + raw, token: 'TOKEN', phoneId: '999' };
const firmar = (id, ts, body, sec = raw) => 'v1,' + createHmac('sha256', Buffer.from(sec, 'base64')).update(`${id}.${ts}.${body}`).digest('base64');
const cuerpo = JSON.stringify({ user: { phone: '573001234567' }, sms: { otp: '482913' } });
const ts = String(Math.floor(Date.now() / 1000));
let enviado = null; const ok = async (url, init) => { enviado = { url, init }; return new Response('{}', { status: 200 }) };

const r = await manejar({ id: 'msg_1', ts, firma: firmar('msg_1', ts, cuerpo) }, cuerpo, env, ok);
check(r.status === 200, 'Con firma válida responde 200', r);
check(enviado?.url === 'https://graph.facebook.com/v21.0/999/messages' && enviado.init.headers.Authorization === 'Bearer TOKEN', 'Llama a WhatsApp Cloud API con el número y el token');
const m = JSON.parse(enviado.init.body);
check(m.to === '573001234567' && m.template.name === 'la_verificar_numero' && m.template.language.code === 'es_CO', 'Usa la plantilla la_verificar_numero en es_CO');
check(m.template.components[0].parameters[0].text === '482913' && m.template.components[1].sub_type === 'url', 'Lleva el código y el botón «Copiar código»');

enviado = null;
check((await manejar({ id: 'msg_1', ts, firma: firmar('msg_1', ts, cuerpo, Buffer.from('otro').toString('base64')) }, cuerpo, env, ok)).status === 401 && !enviado, 'Firma falsa: 401 y no envía nada');
check((await manejar({ id: 'msg_1', ts, firma: firmar('msg_1', ts, cuerpo) }, cuerpo.replace('482913', '000000'), env, ok)).status === 401, 'Cuerpo alterado: 401');
const viejo = String(Math.floor(Date.now() / 1000) - 3600);
check((await manejar({ id: 'msg_1', ts: viejo, firma: firmar('msg_1', viejo, cuerpo) }, cuerpo, env, ok)).status === 401, 'Llamada vieja (repetida): 401');
check((await manejar({ id: null, ts, firma: null }, cuerpo, env, ok)).status === 401, 'Sin encabezados de firma: 401');
const malo = async () => new Response('{"error":"template not approved"}', { status: 400 });
const r2 = await manejar({ id: 'msg_2', ts, firma: firmar('msg_2', ts, cuerpo) }, cuerpo, env, malo);
check(r2.status === 500 && /correo/.test(r2.body.error.message), 'Si Meta rechaza, Supabase recibe un error que sugiere entrar con correo', r2);
let e = ''; try { mensajeCodigo('12', '1') } catch (x) { e = x.message } check(/no válido/.test(e), 'Celular o código no válidos: error');

const n = R.filter(Boolean).length; console.log(`\nRESUMEN auth-whatsapp: ${n} PASS · ${R.length - n} FAIL`); process.exit(n === R.length ? 0 : 1);
