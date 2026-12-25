// Asistente de WhatsApp con IA: lógica de responderIA con un Claude simulado (sin red, sin créditos).
const txt = s => Array.isArray(s) ? s.map(b => b.text).join('\n') : String(s);
import { responderIA, instrucciones, instruccionesSoporte, MODELO } from '../supabase/functions/_compartido/asistente.ts';

let ok = 0, mal = 0;
const check = (c, m, x) => { if (c) ok++; else { mal++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } if (c) console.log('PASS', m); };
const APP = 'https://app.leadershipamericas.com/';
const PERFIL = { user_id: 'u-1', nombre: 'Laura Gómez', roles: [{ rol: 'capitan_mesa', cargo: 'Capitán de mesa local', mesa_id: 'pereira', mesa: 'Mesa local · Pereira', ciudad: 'Pereira', clase: 'local' }] };

function deps(respuestas, extra = {}) {
  const mem = {}; const pedidos = []; const invitaciones = [];
  const d = {
    claude: async req => { pedidos.push(JSON.parse(JSON.stringify(req))); const r = respuestas.shift(); if (r instanceof Error) throw r; return r; },
    perfil: async tel => tel === '573001112233' ? PERFIL : null,
    invitar: async (u, rol, mesa, comite, ciudad) => { invitaciones.push([u, rol, mesa, comite, ciudad]); if (rol === 'royal') throw new Error('P0001: Solo la administración crea links de Royal'); return { token: 'TOK9', rol_nombre: 'Capitanes de comité', mesa: 'Mesa local · Pereira', un_uso: false }; },
    ciudad: async () => ({ ok: false, motivo: 'no_zona' }),
    leer: async k => mem[k] || null,
    guardar: async (k, v) => { mem[k] = v; },
    app: APP, ahora: () => Date.parse('2026-12-26T15:00:00Z'),
    ...extra,
  };
  return { d, mem, pedidos, invitaciones };
}
const texto = t => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: t }] });

// 1. Instrucciones según la persona
{
  const s = instrucciones(PERFIL, APP);
  check(s.includes('Laura') && s.includes('capitán de una mesa local') && s.includes('Mesa local · Pereira'), 'Las instrucciones conocen el nombre, el cargo y la mesa');
  const r = instrucciones({ user_id: 'x', nombre: 'Juan Royal', roles: [{ rol: 'royal' }] }, APP);
  check(/Diamante Royal/.test(r) && /respeto/.test(r), 'Con un Royal, el tono es de respeto y gratitud');
  check(/menú/.test(s) && /No inventes/.test(s) && /datos personales/.test(s), 'Reglas: no inventar, privacidad y remitir a menú');
}

// 2. No es una persona registrada: no responde (sigue el aviso normal)
{
  const { d, pedidos } = deps([texto('hola')]);
  check((await responderIA('hola', '573009999999', d)) === null && pedidos.length === 0, 'Sin perfil no llama a Claude');
}

// 3. Respuesta simple, parámetros del pedido y memoria
{
  const { d, pedidos, mem } = deps([texto('¡Hola Laura! 🙌 ¿En qué te ayudo?'), texto('Con gusto.')]);
  const r = await responderIA('Hola, ¿qué puedo hacer aquí?', '573001112233', d);
  check(r === '¡Hola Laura! 🙌 ¿En qué te ayudo?', 'Devuelve el texto de Claude', r);
  const q = pedidos[0];
  check(q.model === MODELO && q.model === 'claude-opus-5-5' && q.fallbacks === 'default' && q.betas.includes('server-side-fallback-2026-07-01') && q.output_config.effort === 'low', 'Usa Claude Opus 5.5, con respaldo y esfuerzo bajo', q);
  check(q.tools.map(t => t.name).join() === 'crear_link_invitacion,agregar_ciudad,avisar_equipo' && q.messages.length === 1, 'Le da las herramientas y el mensaje', q.messages);
  await responderIA('gracias', '573001112233', d);
  check(pedidos[1].messages.length === 3 && pedidos[1].messages[0].content === 'Hola, ¿qué puedo hacer aquí?', 'Recuerda la conversación anterior', pedidos[1].messages);
  check(mem['ia:573001112233'].usados === 2, 'Cuenta las respuestas del día', mem);
}

// 4. Herramienta: crear el link de invitación
{
  const { d, pedidos, invitaciones } = deps([
    { stop_reason: 'tool_use', content: [{ type: 'text', text: 'Ya te lo creo.' }, { type: 'tool_use', id: 'tu1', name: 'crear_link_invitacion', input: { para: 'capitan_comite', mesa_id: 'pereira' } }] },
    texto('¡Listo, Laura! 🚀 Reenvía este link a tus capitanes de comité:\nhttps://app.leadershipamericas.com/r/TOK9'),
  ]);
  const r = await responderIA('necesito el link para mis capitanes de comité', '573001112233', d);
  check(invitaciones[0].join('|') === 'u-1|capitan_comite|pereira||', 'Crea el link a nombre de quien escribe', invitaciones);
  const res = pedidos[1].messages.at(-1).content[0];
  check(res.type === 'tool_result' && res.tool_use_id === 'tu1' && JSON.parse(res.content).link === APP + 'r/TOK9', 'Le pasa a Claude el link completo', res);
  check(pedidos[1].messages.at(-2).content[1].type === 'tool_use', 'Devuelve el turno de Claude sin cambiarlo');
  check(r.includes('/r/TOK9'), 'La respuesta trae el link', r);
}

// 5. Sin permiso: la herramienta devuelve el motivo y Claude lo explica
{
  const { d, pedidos } = deps([
    { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'tu2', name: 'crear_link_invitacion', input: { para: 'royal' } }] },
    texto('Ese link lo crea la administración. 🙏'),
  ]);
  const r = await responderIA('dame un link de royal', '573001112233', d);
  const res = JSON.parse(pedidos[1].messages.at(-1).content[0].content);
  check(/administración/.test(res.error) && !/P0001/.test(res.error), 'El error llega limpio a Claude', res);
  check(/administración/.test(r), 'Claude explica quién lo puede hacer', r);
}

// 6. Tope diario, rechazo y fallas
{
  const { d, pedidos } = deps([texto('x')]);
  await d.guardar('ia:573001112233', { dia: '2026-12-26', usados: 60, t: '2026-12-26T14:00:00Z', historia: [] });
  check((await responderIA('hola', '573001112233', d)) === null && pedidos.length === 0, 'Pasado el tope del día, no gasta créditos');
  const b = deps([{ stop_reason: 'refusal', content: [] }]);
  check((await responderIA('algo', '573001112233', b.d)) === null, 'Si Claude se niega, sigue el asistente normal');
  const c = deps([new Error('sin red')]);
  let err = null; try { await responderIA('algo', '573001112233', c.d); } catch (e) { err = e; }
  check(err && /sin red/.test(err.message), 'Una falla de red sube al servidor (que responde con el asistente normal)');
}

// 7. La memoria se olvida después de 12 horas
{
  const { d, pedidos } = deps([texto('nuevo')]);
  await d.guardar('ia:573001112233', { dia: '2026-12-25', usados: 3, t: '2026-12-25T20:00:00Z', historia: [{ r: 'user', c: 'viejo' }, { r: 'assistant', c: 'viejo' }] });
  await responderIA('hola de nuevo', '573001112233', d);
  check(pedidos[0].messages.length === 1, 'Conversación de hace más de 12 horas: empieza de cero', pedidos[0].messages);
}

// 10. Ayuda de la boletería para quien no está registrado
const EVENTOS = [{ nombre: 'Élite Immersion 2027', lugar: 'Bogotá', dias: 2, inicio: '2027-01-16', precio_hoy: 60000, precio2: 90000, precio2_desde: '2027-01-01', llave_breb: '@leadershipge', venta_abierta: true }];
{
  const s = instruccionesSoporte(EVENTOS, APP);
  check(s.includes('Élite Immersion 2027') && s.includes('@leadershipge') && /Ya pagué y no tengo usuario/.test(s) && /avisar_equipo/.test(s), 'Las instrucciones de ayuda traen el evento, la llave y los pasos de la página');
  check(/Nunca pidas contraseñas/.test(s) && /no puedes ver/.test(s), 'Reglas de ayuda: no pide contraseñas y no inventa datos de compras');
  const ayudas = [];
  const { d, pedidos, mem } = deps([
    { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'avisar_equipo', input: { resumen: 'Pagó $120.000 hace 3 horas y no aparece.', nombre: 'Ana Ruiz', correo: 'ana@x.com' } }] },
    texto('Listo Ana, el equipo ya está enterado 🙌'),
  ], { boletas: async () => EVENTOS, ayuda: async (...a) => { ayudas.push(a); return { ok: true }; } });
  const r = await responderIA('pagué hace 3 horas y no me aparece nada', '573009999999', d);
  check(r === 'Listo Ana, el equipo ya está enterado 🙌', 'Sin registro y con boletería: responde la IA', r);
  check(pedidos[0].tools.map(t => t.name).join() === 'avisar_equipo' && /no está registrado/.test(txt(pedidos[0].system)), 'Modo ayuda: solo la herramienta de avisar al equipo', pedidos[0].tools.map(t => t.name));
  check(ayudas.length === 1 && ayudas[0][0] === '573009999999' && ayudas[0][1] === 'Ana Ruiz' && ayudas[0][2] === 'ana@x.com' && /no aparece/.test(ayudas[0][3]), 'Avisa al equipo con el número, el nombre, el correo y el resumen', ayudas);
  check(JSON.parse(pedidos[1].messages.at(-1).content[0].content).ok === true, 'Claude recibe la confirmación del aviso');
  check(mem['ia-total']?.n === 1, 'Cuenta el total del día', mem['ia-total']);
}
{
  const { d } = deps([texto('x')], { boletas: async () => EVENTOS, ayuda: async () => ({ ok: false, motivo: 'ya_avisado' }) });
  d.claude = async req => req.messages.length === 1
    ? { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'avisar_equipo', input: { resumen: 'otra vez' } }] }
    : (globalThis.__ultimo = JSON.parse(JSON.stringify(req)), texto('Ya están enterados.'));
  await responderIA('ayuda', '573009999999', d);
  check(/ya está enterado/.test(JSON.parse(globalThis.__ultimo.messages.at(-1).content[0].content).error), 'Si ya avisó varias veces hoy, Claude lo sabe');
}
{
  const { d, pedidos } = deps([texto('x')], { boletas: async () => EVENTOS, ayuda: async () => ({ ok: true }) });
  d.leer = async k => k === 'ia:573009999999' ? { dia: '2026-12-26', usados: 20 } : null;
  check((await responderIA('hola', '573009999999', d)) === null && pedidos.length === 0, 'Sin registro: máximo 20 respuestas al día');
  d.leer = async k => k === 'ia-total' ? { dia: '2026-12-26', n: 800 } : null;
  check((await responderIA('hola', '573001112233', d)) === null && pedidos.length === 0, 'Tope total del día entre todos: no llama a Claude');
}
{
  const { d, pedidos } = deps([texto('Hola Laura')], { boletas: async () => EVENTOS });
  await responderIA('cuánto vale la boleta?', '573001112233', d);
  check(txt(pedidos[0].system).includes('Élite Immersion 2027') && txt(pedidos[0].system).includes('Laura'), 'A una persona registrada también le sabe responder de la boletería');
}

console.log(`\nRESUMEN asistente: ${ok} PASS · ${mal} FAIL`); process.exit(mal ? 1 : 0);
