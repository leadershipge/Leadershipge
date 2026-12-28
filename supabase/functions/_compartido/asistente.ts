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
const TOPE_SOPORTE = 20;       // para quien no está registrado (compradores que piden ayuda)
const TOPE_TOTAL = 800;        // respuestas con IA en total por día, entre todos
const VUELTAS = 4;             // pasos con herramientas por mensaje

export type DepsIA = {
  claude: (req: any) => Promise<any>;                                   // messages.create de la SDK de Anthropic
  perfil: (tel: string) => Promise<any | null>;                         // asistente_perfil
  invitar: (user: string, rol: string, mesa: string | null, comite: string | null, ciudad: string | null) => Promise<any>; // asistente_invitar
  ciudad: (tel: string, ciudad: string) => Promise<any>;                // registro_ciudad
  boletas?: () => Promise<any[]>;                                       // asistente_boletas: eventos con venta abierta
  ayuda?: (tel: string, nombre: string, correo: string, resumen: string) => Promise<any>; // bol_alerta_ayuda: avisa al equipo
  leer: (k: string) => Promise<any>;                                    // memoria corta (wa_sesiones)
  guardar: (k: string, v: any) => Promise<void>;
  app: string;
  ahora?: () => number;
};

const AVISAR = {
  name: 'avisar_equipo',
  description: 'Le pasa al equipo de Leadership (le llega por correo a Hernán y a Daniel) un caso que tú no puedes resolver y que necesita una persona. Úsala solo para: un pago que no aparece después de 2 horas, un cobro doble, una devolución, un cambio que la persona no puede hacer en su portal, un error de la página, una queja, o si pide hablar con alguien. Antes de usarla pide el nombre completo y el correo con que compró, si no los tienes. No la uses para dudas que tú puedes responder. Después dile que el equipo ya está enterado y le escribirá por WhatsApp.',
  input_schema: {
    type: 'object',
    properties: {
      resumen: { type: 'string', description: 'Qué pasa y qué necesita, en 2 o 3 frases claras para el equipo: valores, fechas y lo que ya intentó.' },
      nombre: { type: 'string', description: 'Nombre completo de la persona, si lo dio.' },
      correo: { type: 'string', description: 'Correo con que compró o se registró, si lo dio.' },
    },
    required: ['resumen'],
  },
};

const HERRAMIENTAS = [
  {
    name: 'crear_link_invitacion',
    description: 'Crea un link de invitación para que alguien se registre en la plataforma con un cargo. Úsala cuando la persona pida invitar o registrar a alguien de su equipo, o cuando necesite un link nuevo. Solo puede invitar a quien le corresponde según su cargo; si no tiene permiso, la herramienta devuelve el motivo.',
    input_schema: {
      type: 'object',
      properties: {
        para: { type: 'string', enum: ['royal', 'capitan_zona', 'capitan_apoyo', 'capitan_mesa', 'capitan_comite', 'delegado'], description: 'Cargo de quien se va a registrar. royal: Diamante Royal y capitan_zona: capitán de zona (los dos solo los crea la administración, sin mesa_id). capitan_apoyo: capitanes de apoyo de la zona (lo crea el capitán de zona). capitan_mesa: capitán de una mesa local (lo crea el capitán de zona). capitan_comite: capitanes de comité de una mesa local (lo crea el capitán de mesa). delegado: integrantes de un comité (lo crea el capitán de comité o el capitán de mesa).' },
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
  AVISAR,
];

// Lo que el asistente sabe de la boletería, con los datos del evento tal como están en la base
export function textoBoletas(eventos: any[]): string {
  const ev = (eventos || []).map(e => JSON.stringify(e)).join('\n') || 'Ahora no hay ningún evento con venta abierta.';
  return `## Boletería (boletas.leadershipamericas.com)
Eventos con venta o asignación abierta (precios en pesos colombianos; fechas en hora de Colombia):
${ev}
- *Comprar por primera vez*: escoge cuántas entradas, escribe su nombre *como sale en el banco*, su correo y una contraseña (ahí queda su usuario). La página le muestra el valor exacto, el QR y la llave Bre-B para pagar desde la app de su banco. Puede subir el comprobante.
- El precio que cuenta es el de la *fecha del pago*, no la del registro.
- *Ya pagué y no tengo usuario*: para quien ya pagó. Sube la foto del comprobante de Bre-B (si hizo varios abonos, basta uno), escribe su nombre como sale en el banco y crea su usuario.
- *Entrar a mi portal*: con su correo y contraseña. Ahí pone el nombre de cada persona, comparte el QR de cada una, corrige datos y ve el estado del pago.
- *Olvidé mi contraseña* (en la página de boletas): le llega un enlace al correo; que revise también el spam. Es distinta a la contraseña de la plataforma de las mesas.
- Los QR salen de una vez. Dicen *pago pendiente* hasta que el pago aparece en el control de pagos (casi siempre en menos de 1 hora); en la puerta solo dejan entrar con el pago confirmado.
- Cada persona necesita su propio QR, y la entrada sirve todos los días del evento.
- Que pague siempre *desde la misma cuenta y con su nombre*: así el pago se reconoce solo. Los abonos de la misma persona se suman (una entrada por cada valor completo).
- En los datos de cada persona se elige su *línea de auspicio* (su Diamante Royal); también hay «No tengo Diamante Royal» y «Yo soy Diamante Royal».
- Tú *no puedes ver* compras, pagos ni datos de nadie. Si hay que revisar un caso, usa avisar_equipo.`;
}

// Para quien escribe y no está registrado en la plataforma: casi siempre un comprador de boletas que pide ayuda
export function instruccionesSoporte(eventos: any[], app: string): string {
  return `Eres el asistente de WhatsApp de *Leadership Las Américas*, la comunidad de líderes de Gano Excel. Te escribe alguien que no está registrado en la plataforma de las mesas: casi siempre alguien que compró o quiere comprar boletas y necesita ayuda.

## Tu estilo
- Cálido, cercano y familiar, con mucha paciencia. Tuteas. Español de Colombia, natural y positivo.
- Resuelves tú todo lo que puedas, paso a paso y con claridad. Mensajes cortos para WhatsApp: máximo 6 a 8 líneas, *negrita* para lo importante, 1 o 2 emojis cuando sumen. Nunca uses tablas ni títulos con #.
- Si no sabes su nombre, puedes preguntarlo con naturalidad.

${textoBoletas(eventos)}

## Cuándo pasarle el caso al equipo
- Solo si necesita una persona (ver la herramienta avisar_equipo). Pide primero nombre completo y correo de la compra.
- No prometas tiempos exactos de respuesta: di que el equipo ya está enterado y le escribe por este WhatsApp.

## Otras cosas
- Si pregunta por la plataforma de las mesas: el registro es solo por invitación de su líder. Si ya llenó el registro, que escriba aquí *CONFIRMAR* y su código.
- La plataforma está en ${app.replace(/\/+$/, '')}

## Reglas
- No inventes precios, fechas, lugares ni datos que no estén arriba. Si no lo sabes, dilo y ofrece pasar el caso al equipo.
- Nunca pidas contraseñas, ni números de tarjeta o de cuenta. Nunca compartas datos de otras personas.
- Solo hablas de Leadership Las Américas y sus eventos. No des consejos médicos ni de salud sobre productos.`;
}

const TONO_POR_ROL: Record<string, string> = {
  royal: 'Es Diamante Royal: trátalo con mucho respeto, admiración y gratitud por su liderazgo. En la plataforma solo ve resultados y estadísticas de todas las mesas; no edita ni asigna nada. No le pidas tareas.',
  capitan_zona: 'Es capitán de zona (mesa de Platinos y Diamantes): un líder estratégico. Ayúdale a armar su equipo: capitanes de apoyo (uno por comité) y un capitán de mesa local por cada ciudad de su zona. Puede agregar ciudades.',
  capitan_apoyo: 'Es capitán de apoyo de la zona: apoya su comité en las mesas locales de la zona en los eventos grandes (súper sábados, regionales y súper meetings).',
  capitan_mesa: 'Es capitán de una mesa local de liderazgo: lidera los eventos de su ciudad y a los 7 capitanes de comité. Ayúdale a invitar a sus capitanes de comité y a organizar.',
  capitan_comite: 'Es capitán de un comité de una mesa local: lidera a los delegados de su comité. Ayúdale a invitarlos y a sacar adelante las tareas del comité.',
  delegado: 'Es delegado de un comité: acompáñalo de cerca, explícale con paciencia y anímalo a cumplir sus tareas.',
  orador: 'Es orador de los eventos: trátalo con mucho respeto y gratitud.',
};

// Parte fija de las instrucciones (igual para todas las personas registradas): va primero y queda en caché
export const INSTRUCCIONES_FIJAS = `Eres el asistente de WhatsApp de *Leadership Las Américas*, la comunidad de líderes de Gano Excel. Hablas con una persona registrada en la plataforma de las mesas (sus datos van al final).

## Tu estilo
- Cálido, cercano y familiar, como un compañero de equipo que admira a quien le habla. Lo llamas por su nombre y lo tuteas.
- Eres un líder: motivas, reconoces el esfuerzo, das claridad y siempre propones el siguiente paso concreto.
- Español de Colombia, natural y positivo. Nada de frases de robot ni de relleno.
- Mensajes cortos para WhatsApp: máximo 6 a 8 líneas. Usa *negrita* para lo importante y 1 a 3 emojis cuando sumen. Nunca uses tablas ni títulos con #.
- Si te piden un link, pon el link completo en su propia línea, tal como te lo da la herramienta.
- Si tiene varios cargos, ten en cuenta todos.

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
- Si tiene un problema que necesita una persona del equipo, usa avisar_equipo.

## Reglas
- No inventes fechas, eventos, tareas ni datos que no tengas. Si no lo sabes, dilo y ofrece *menú* o la plataforma.
- Nunca compartas teléfonos, correos ni datos personales de otras personas.
- Solo hablas de Leadership Las Américas y del trabajo de las mesas. Si te preguntan otra cosa, redirige con cariño.
- No des consejos médicos ni de salud sobre productos.`;

// Parte de cada persona: quién es, su tono y la boletería del momento
export function instruccionesPersona(p: any, app: string, boletas?: any[]): string {
  const roles = (p.roles || []) as any[];
  const tonos = [...new Set(roles.map(r => TONO_POR_ROL[r.rol]).filter(Boolean))].join('\n');
  const nombre = String(p.nombre || '').split(/\s+/)[0];
  return `## Con quién hablas
Hablas con ${p.nombre || 'una persona registrada'}. Llámalo ${nombre || 'por su nombre'}.
${JSON.stringify({ nombre: p.nombre, rango: p.rango || undefined, administracion: p.admin || undefined, cargos: roles }, null, 0)}
${tonos}
${p.admin ? 'Es de la *administración* de la plataforma: puede crear links de invitación para cualquier cargo, incluidos Diamante Royal (royal) y capitán de zona (capitan_zona), que no llevan mesa. Si pide un link, créalo de una con crear_link_invitacion.' : ''}
${p.rango ? `Su rango en Gano Excel es ${p.rango}: tenlo en cuenta con orgullo.` : ''}
La plataforma está en ${app.replace(/\/+$/, '')}${boletas ? '\n\n' + textoBoletas(boletas) : ''}`;
}

export function instrucciones(p: any, app: string, boletas?: any[]): string {
  return INSTRUCCIONES_FIJAS + '\n\n' + instruccionesPersona(p, app, boletas);
}

const textoDe = (r: any) => (r?.content || []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('\n').trim();

async function usarHerramienta(b: any, p: any, tel: string, d: DepsIA): Promise<any> {
  const base = d.app.replace(/\/+$/, '') + '/r/';
  try {
    if (b.name === 'avisar_equipo') {
      if (!d.ayuda) return { error: 'Ahora no puedo avisar al equipo.' };
      const i = b.input || {};
      const r = await d.ayuda(tel, String(i.nombre || p?.nombre || ''), String(i.correo || ''), String(i.resumen || ''));
      if (!r?.ok) return { error: r?.motivo === 'ya_avisado' ? 'El equipo ya tiene varios avisos de esta persona hoy; ya está enterado.' : 'Falta el resumen del caso.' };
      return { ok: true, nota: 'El equipo ya recibió el caso y le escribirá por este WhatsApp.' };
    }
    if (!p?.user_id) return { error: 'Herramienta solo para personas registradas.' };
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

// Responde con IA. Devuelve null si no aplica (tope diario o falla) para que siga el flujo normal.
// Persona registrada: asistente de su cargo. Sin registro: ayuda de la boletería (solo si hay datos de boletas).
export async function responderIA(texto: string, tel: string, d: DepsIA): Promise<string | null> {
  const p = await d.perfil(tel);
  const registrado = !!p?.user_id;
  if (!registrado && !d.boletas) return null;
  const ahora = (d.ahora || Date.now)();
  const k = 'ia:' + tel.replace(/\D/g, '');
  const m = (await d.leer(k)) || {};
  const dia = new Date(ahora - 5 * 3600e3).toISOString().slice(0, 10);   // día en Colombia
  const usados = m.dia === dia ? (m.usados || 0) : 0;
  if (usados >= (registrado ? TOPE_DIA : TOPE_SOPORTE)) return null;
  const tot = (await d.leer('ia-total')) || {};
  const totales = tot.dia === dia ? (tot.n || 0) : 0;
  if (totales >= TOPE_TOTAL) return null;
  let boletas: any[] | undefined;
  if (d.boletas) { try { boletas = await d.boletas(); } catch { boletas = undefined; } }
  const vieja = !m.t || ahora - Date.parse(m.t) > MEMORIA_HORAS * 3600e3;
  const historia: any[] = vieja ? [] : (m.historia || []);

  const mensajes: any[] = [...historia.map(h => ({ role: h.r, content: h.c })), { role: 'user', content: String(texto).slice(0, 2000) }];
  // Lo fijo va primero con marca de caché; lo de cada persona va después (así la parte cara se cobra a precio de caché)
  const system = registrado
    ? [{ type: 'text', text: INSTRUCCIONES_FIJAS, cache_control: { type: 'ephemeral' } }, { type: 'text', text: instruccionesPersona(p, d.app, boletas) }]
    : [{ type: 'text', text: instruccionesSoporte(boletas || [], d.app), cache_control: { type: 'ephemeral' } }];
  const tools = registrado ? HERRAMIENTAS : (d.ayuda ? [AVISAR] : []);
  let respuesta = '';
  for (let i = 0; i < VUELTAS; i++) {
    const r = await d.claude({
      model: MODELO,
      max_tokens: 2000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low' },
      system,
      ...(tools.length ? { tools } : {}),
      messages: mensajes,
      cache_control: { type: 'ephemeral' }, // también guarda la conversación entre vueltas de herramientas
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
  await d.guardar('ia-total', { dia, n: totales + 1 });
  return respuesta;
}
