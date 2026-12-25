// Asistente de WhatsApp con IA (Claude): responde lo que la persona escribe con sus palabras.
// Los menús, botones y comandos (menú, CONFIRMAR, CIUDAD, olvidé mi contraseña) los sigue atendiendo el motor;
// aquí llega el texto libre que el motor no entiende. Sabe quién escribe (cargo, mesa, comité) y puede
// crear links de invitación y agregar ciudades con los mismos permisos de la plataforma.
// La lógica no depende de Deno: se prueba en Node con un Claude simulado (pruebas/asistente.mjs).

export const MODELO = 'claude-opus-5-5';
const COMITES = ['Oradores', 'Comunicaciones', 'Audiovisuales', 'Logística', 'Protocolo', 'Finanzas', 'Atención al orador'];
const MEMORIA_HORAS = 12;      // la conversación se olvida después de 12 horas sin escribir
const MEMORIA_MENSAJES = 12;   // y guarda como máximo los últimos 12 mensajes
const TOPE_DIA = 60;           // respuestas con IA por número y por día (cuida los créditos)
const VUELTAS = 4;             // pasos con herramientas por mensaje

export type DepsIA = {
  claude: (req: any) => Promise<any>;                                   // messages.create de la SDK de Anthropic
  perfil: (tel: string) => Promise<any | null>;                         // asistente_perfil
  invitar: (user: string, rol: string, mesa: string | null, comite: string | null, ciudad: string | null) => Promise<any>; // asistente_invitar
  ciudad: (tel: string, ciudad: string) => Promise<any>;                // registro_ciudad
  leer: (k: string) => Promise<any>;                                    // memoria corta (wa_sesiones)
  guardar: (k: string, v: any) => Promise<void>;
  app: string;
  ahora?: () => number;
};

const HERRAMIENTAS = [
  {
    name: 'crear_link_invitacion',
    description: 'Crea un link de invitación para que alguien se registre en la plataforma con un cargo. Úsala cuando la persona pida invitar o registrar a alguien de su equipo, o cuando necesite un link nuevo. Solo puede invitar a quien le corresponde según su cargo; si no tiene permiso, la herramienta devuelve el motivo.',
    input_schema: {
      type: 'object',
      properties: {
        para: { type: 'string', enum: ['capitan_apoyo', 'capitan_mesa', 'capitan_comite', 'delegado'], description: 'Cargo de quien se va a registrar. capitan_apoyo: capitanes de apoyo de la zona (lo crea el capitán de zona). capitan_mesa: capitán de una mesa local (lo crea el capitán de zona). capitan_comite: capitanes de comité de una mesa local (lo crea el capitán de mesa). delegado: integrantes de un comité (lo crea el capitán de comité o el capitán de mesa).' },
        mesa_id: { type: 'string', description: 'mesa_id del perfil donde va la persona invitada (la mesa local o la zona). Para una ciudad nueva no se envía y se usa ciudad.' },
        ciudad: { type: 'string', description: 'Solo para capitan_mesa de una ciudad que todavía no está en la zona.' },
        comite: { type: 'string', enum: COMITES, description: 'Solo para delegado: el comité.' },
      },
      required: ['para'],
    },
  },
  {
    name: 'agregar_ciudad',
    description: 'Solo para el capitán de zona: agrega una ciudad (mesa local) a su zona y devuelve el link para el capitán de esa mesa.',
    input_schema: { type: 'object', properties: { ciudad: { type: 'string', description: 'Nombre de la ciudad' } }, required: ['ciudad'] },
  },
];

const TONO_POR_ROL: Record<string, string> = {
  royal: 'Es Diamante Royal: trátalo con mucho respeto, admiración y gratitud por su liderazgo. En la plataforma solo ve resultados y estadísticas de todas las mesas; no edita ni asigna nada. No le pidas tareas.',
  capitan_zona: 'Es capitán de zona (mesa de Platinos y Diamantes): un líder estratégico. Ayúdale a armar su equipo: capitanes de apoyo (uno por comité) y un capitán de mesa local por cada ciudad de su zona. Puede agregar ciudades.',
  capitan_apoyo: 'Es capitán de apoyo de la zona: apoya su comité en las mesas locales de la zona en los eventos grandes (súper sábados, regionales y súper meetings).',
  capitan_mesa: 'Es capitán de una mesa local de liderazgo: lidera los eventos de su ciudad y a los 7 capitanes de comité. Ayúdale a invitar a sus capitanes de comité y a organizar.',
  capitan_comite: 'Es capitán de un comité de una mesa local: lidera a los delegados de su comité. Ayúdale a invitarlos y a sacar adelante las tareas del comité.',
  delegado: 'Es delegado de un comité: acompáñalo de cerca, explícale con paciencia y anímalo a cumplir sus tareas.',
  orador: 'Es orador de los eventos: trátalo con mucho respeto y gratitud.',
};

export function instrucciones(p: any, app: string): string {
  const roles = (p.roles || []) as any[];
  const tonos = [...new Set(roles.map(r => TONO_POR_ROL[r.rol]).filter(Boolean))].join('\n');
  const nombre = String(p.nombre || '').split(/\s+/)[0];
  return `Eres el asistente de WhatsApp de *Leadership Las Américas*, la comunidad de líderes de Gano Excel. Hablas con ${p.nombre || 'una persona registrada'}.

## Tu estilo
- Cálido, cercano y familiar, como un compañero de equipo que admira a quien le habla. Lo llamas por su nombre (${nombre || 'su nombre'}) y lo tuteas.
- Eres un líder: motivas, reconoces el esfuerzo, das claridad y siempre propones el siguiente paso concreto.
- Español de Colombia, natural y positivo. Nada de frases de robot ni de relleno.
- Mensajes cortos para WhatsApp: máximo 6 a 8 líneas. Usa *negrita* para lo importante y 1 a 3 emojis cuando sumen. Nunca uses tablas ni títulos con #.
- Si te piden un link, pon el link completo en su propia línea, tal como te lo da la herramienta.

## Con quién hablas
${JSON.stringify({ nombre: p.nombre, rango: p.rango || undefined, administracion: p.admin || undefined, cargos: roles }, null, 0)}
${tonos}
${p.rango ? `Su rango en Gano Excel es ${p.rango}: tenlo en cuenta con orgullo.` : ''}
Si tiene varios cargos, ten en cuenta todos.

## Cómo funciona Leadership
- Cada ciudad tiene una *mesa local de liderazgo* con un capitán de mesa y 7 comités: Oradores, Comunicaciones, Audiovisuales, Logística, Protocolo, Finanzas y Atención al orador. Cada comité tiene un capitán y sus delegados.
- La *mesa de Platinos y Diamantes* es de zona (por ejemplo Eje Cafetero: Pereira, Manizales, Armenia). Su capitán de zona y sus capitanes de apoyo (uno por comité) apoyan a las mesas locales en los eventos grandes: súper sábados, regionales y súper meetings.
- Las mesas locales hacen solas los eventos de su ciudad: Open, academias y básicos.
- El súper meeting tiene el seminario de inducción y bienvenida (viernes) y el sábado la masterclass (2 p. m.) y el súper meeting (4 p. m.).
- Los Diamantes Royal ven los resultados de todas las mesas.
- Registro por invitación: la administración invita a los Royal y a los capitanes de zona; el capitán de zona invita a sus capitanes de apoyo y a los capitanes de mesa local; el capitán de mesa a sus capitanes de comité; y cada capitán de comité a sus delegados. Los links vencen en 30 días; los de capitán de zona y de mesa sirven una sola vez.

## Lo que puedes hacer
- Crear links de invitación con la herramienta crear_link_invitacion (solo los que le corresponden; si la herramienta dice que no, explícale con amabilidad quién puede hacerlo).
- Agregar ciudades a la zona (solo el capitán de zona) con agregar_ciudad.
- Explicar cómo funciona la plataforma y su papel.
- Para ver o marcar sus tareas, eventos, gastos, asistencia y demás, que escriba *menú*: ahí están los botones. Si olvidó la contraseña, que escriba *olvidé mi contraseña*.
- La plataforma está en ${app.replace(/\/+$/, '')}

## Reglas
- No inventes fechas, eventos, tareas ni datos que no tengas. Si no lo sabes, dilo y ofrece *menú* o la plataforma.
- Nunca compartas teléfonos, correos ni datos personales de otras personas.
- Solo hablas de Leadership Las Américas y del trabajo de las mesas. Si te preguntan otra cosa, redirige con cariño.
- No des consejos médicos ni de salud sobre productos.`;
}

const textoDe = (r: any) => (r?.content || []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('\n').trim();

async function usarHerramienta(b: any, p: any, tel: string, d: DepsIA): Promise<any> {
  const base = d.app.replace(/\/+$/, '') + '/r/';
  try {
    if (b.name === 'agregar_ciudad') {
      const r = await d.ciudad(tel, String(b.input?.ciudad || ''));
      if (!r?.ok) return { error: r?.motivo === 'no_zona' ? 'Solo el capitán de zona agrega ciudades.' : r?.motivo === 'otra_zona' ? `${r.ciudad} ya está en otra zona.` : 'Falta el nombre de la ciudad.' };
      return r.ya_tiene ? { ciudad: r.ciudad, ya_tiene_capitan: true } : { ciudad: r.ciudad, link: base + r.token, nota: 'Link para el capitán de esa mesa local; sirve para una sola persona y vence en 30 días.' };
    }
    if (b.name === 'crear_link_invitacion') {
      const i = b.input || {};
      const r = await d.invitar(p.user_id, String(i.para || ''), i.mesa_id || null, i.comite || null, i.ciudad || null);
      if (!r?.token) return { error: 'No se pudo crear el link.' };
      return { link: base + r.token, cargo: r.rol_nombre, mesa: r.mesa || undefined, comite: r.comite || undefined, un_solo_uso: !!r.un_uso, vence: '30 días' };
    }
    return { error: 'Herramienta desconocida' };
  } catch (e) {
    return { error: String((e as any)?.message || e).replace(/^.*?:\s*/, '').slice(0, 200) };
  }
}

// Responde con IA. Devuelve null si no aplica (no es una persona registrada, tope diario, o falla) para que siga el flujo normal.
export async function responderIA(texto: string, tel: string, d: DepsIA): Promise<string | null> {
  const p = await d.perfil(tel);
  if (!p?.user_id) return null;
  const ahora = (d.ahora || Date.now)();
  const k = 'ia:' + tel.replace(/\D/g, '');
  const m = (await d.leer(k)) || {};
  const dia = new Date(ahora - 5 * 3600e3).toISOString().slice(0, 10);   // día en Colombia
  const usados = m.dia === dia ? (m.usados || 0) : 0;
  if (usados >= TOPE_DIA) return null;
  const vieja = !m.t || ahora - Date.parse(m.t) > MEMORIA_HORAS * 3600e3;
  const historia: any[] = vieja ? [] : (m.historia || []);

  const mensajes: any[] = [...historia.map(h => ({ role: h.r, content: h.c })), { role: 'user', content: String(texto).slice(0, 2000) }];
  const system = instrucciones(p, d.app);
  let respuesta = '';
  for (let i = 0; i < VUELTAS; i++) {
    const r = await d.claude({
      model: MODELO,
      max_tokens: 2000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low' },
      system,
      tools: HERRAMIENTAS,
      messages: mensajes,
    });
    if (r?.stop_reason === 'refusal') return null;
    mensajes.push({ role: 'assistant', content: r.content });
    if (r.stop_reason !== 'tool_use') { respuesta = textoDe(r); break; }
    const resultados = [];
    for (const b of r.content.filter((x: any) => x.type === 'tool_use')) {
      resultados.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(await usarHerramienta(b, p, tel, d)) });
    }
    mensajes.push({ role: 'user', content: resultados });
  }
  if (!respuesta) return null;
  const nueva = [...historia, { r: 'user', c: String(texto).slice(0, 2000) }, { r: 'assistant', c: respuesta }].slice(-MEMORIA_MENSAJES);
  await d.guardar(k, { t: new Date(ahora).toISOString(), dia, usados: usados + 1, historia: nueva });
  return respuesta;
}
