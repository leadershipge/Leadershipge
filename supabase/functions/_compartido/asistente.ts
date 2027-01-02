// Asistente de WhatsApp con IA (Claude): responde lo que la persona escribe con sus palabras.
// Los menús, botones y comandos (menú, CONFIRMAR, CIUDAD, olvidé mi contraseña) los sigue atendiendo el motor;
// aquí llega el texto libre que el motor no entiende. Sabe quién escribe (cargo, mesa, comité) y puede
// crear links de invitación y agregar ciudades con los mismos permisos de la plataforma.
// La lógica no depende de Deno: se prueba en Node con un Claude simulado (pruebas/asistente.mjs).

export const MODELO = 'claude-opus-5-5';
const MEMORIA_HORAS = 12;      // la conversación se olvida después de 12 horas sin escribir
const MEMORIA_MENSAJES = 12;   // y guarda como máximo los últimos 12 mensajes
const TOPE_DIA = 60;           // respuestas con IA por número y por día (cuida los créditos)
const TOPE_SOPORTE = 20;       // para quien no está registrado (compradores que piden ayuda)
const TOPE_TOTAL = 800;        // respuestas con IA en total por día, entre todos
const VUELTAS = 4;             // pasos con herramientas por mensaje

export type DepsIA = {
  claude: (req: any) => Promise<any>;                                   // messages.create de la SDK de Anthropic
  perfil: (tel: string) => Promise<any | null>;                         // asistente_perfil
  invitar: (user: string, rol: string, mesa: string | null, comite: string | null, ciudad: string | null, pais?: string | null) => Promise<any>; // asistente_invitar
  ciudad: (tel: string, ciudad: string) => Promise<any>;                // registro_ciudad
  accion?: (user: string, accion: string, args: any) => Promise<any>;  // asistente_accion: crea o cambia cosas en la plataforma
  esperarFoto?: (tel: string) => Promise<void>;                        // la próxima foto que mande queda como su foto de perfil
  boletas?: () => Promise<any[]>;                                       // asistente_boletas: eventos con venta abierta
  ayuda?: (tel: string, nombre: string, correo: string, resumen: string) => Promise<any>; // bol_alerta_ayuda: avisa al equipo
  leer: (k: string) => Promise<any>;                                    // memoria corta (wa_sesiones)
  guardar: (k: string, v: any) => Promise<void>;
  registrarAccion?: (tel: string, herramienta: string, ok: boolean) => Promise<void>;   // estadísticas (solo conteos)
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
        para: { type: 'string', enum: ['royal', 'lider_zona', 'capitan_zona', 'capitan_apoyo', 'capitan_mesa', 'capitan_comite', 'delegado'], description: 'Cargo de quien se va a registrar. royal: Diamante Royal y lider_zona: Diamante de Zona, un Diamante Royal delegado por la Mesa Nacional (lo crea la administración, o el Diamante de Zona actual para entregar el cargo) y capitan_zona: capitán de la mesa de Platinos y Diamantes (lo crea la administración); estos dos llevan el mesa_id de la zona o, si la zona es nueva, su nombre en ciudad. capitan_apoyo: capitanes de apoyo de la zona (lo crea el capitán de Platinos y Diamantes). capitan_mesa: capitán de una mesa local (lo crea el capitán de Platinos y Diamantes). capitan_comite: capitanes de comité de una mesa local (lo crea el capitán de mesa). delegado: integrantes de un comité (lo crea el capitán de comité o el capitán de mesa).' },
        mesa_id: { type: 'string', description: 'mesa_id del perfil donde va la persona invitada (la mesa local o la zona). Para una ciudad nueva no se envía y se usa ciudad.' },
        ciudad: { type: 'string', description: 'Solo para capitan_mesa de una ciudad que todavía no está en la zona, o el nombre de una zona nueva para lider_zona o capitan_zona.' },
        pais: { type: 'string', description: 'País de una zona nueva (Leadership está en varios países). Si crea una zona nueva y no dijo el país, pregúntaselo. Las ciudades de una zona usan el país de su zona.' },
        comite: { type: 'string', description: 'Solo para delegado: el comité, escrito igual que en la lista de comités de su mesa (perfil.comites).' },
      },
      required: ['para'],
    },
  },
  {
    name: 'agregar_ciudad',
    description: 'Solo para el capitán de Platinos y Diamantes: agrega una ciudad (mesa local) a su zona y devuelve el link para el capitán de esa mesa.',
    input_schema: { type: 'object', properties: { ciudad: { type: 'string', description: 'Nombre de la ciudad' } }, required: ['ciudad'] },
  },
  {
    name: 'crear_evento',
    description: 'Crea un evento en la plataforma (queda en borrador para que el capitán lo complete). Solo el capitán de la mesa, su capitán de Platinos y Diamantes o la administración. Primero llámala SIN confirmado para obtener el resumen; muéstraselo y solo si dice que sí, vuelve a llamarla con confirmado: true.',
    input_schema: { type: 'object', properties: {
      mesa_id: { type: 'string', description: 'mesa_id de la mesa del evento (de sus cargos, o de perfil.mesas si es de la administración).' },
      tipo: { type: 'string', enum: ['open', 'super-sabado', 'super-meeting', 'seminario', 'master-class', 'academia', 'basicos', 'coffee', 'panel-salud', 'virtual'], description: 'Tipo de evento. En la mesa digital normalmente virtual.' },
      nombre: { type: 'string', description: 'Nombre del evento, solo si la persona le dio uno.' },
      fecha: { type: 'string', description: 'Fecha AAAA-MM-DD (calcúlala con la fecha de hoy que está en tus datos).' },
      hora: { type: 'string', description: 'Hora de inicio en 24 h, HH:MM.' },
      lugar: { type: 'string', description: 'Lugar o link, si lo dio.' },
      confirmado: { type: 'boolean', description: 'true solo después de que la persona dijo que sí al resumen.' },
    }, required: ['mesa_id', 'fecha'] },
  },
  {
    name: 'cambiar_evento',
    description: 'Cambia la fecha, la hora, el lugar o el nombre de un evento (de perfil.eventos). Mismos permisos que crear. Primero sin confirmado para el resumen del cambio; con confirmado: true solo después del sí.',
    input_schema: { type: 'object', properties: {
      evento_id: { type: 'string' }, fecha: { type: 'string', description: 'AAAA-MM-DD' }, hora: { type: 'string', description: 'HH:MM en 24 h' },
      lugar: { type: 'string' }, nombre: { type: 'string' }, confirmado: { type: 'boolean' },
    }, required: ['evento_id'] },
  },
  {
    name: 'programar_evento_semanal',
    description: 'Programa un evento fijo que se repite cada semana en una mesa (por ejemplo «Academia Global, martes 20:00»). La plataforma crea cada evento con 8 días de anticipación, con sus comités y tareas, y después pide el orador. Mismos permisos que crear_evento. Primero sin confirmado para el resumen; con confirmado: true solo después del sí.',
    input_schema: { type: 'object', properties: {
      mesa_id: { type: 'string', description: 'mesa_id (de sus cargos, o de perfil.mesas si es de la administración).' },
      nombre: { type: 'string', description: 'Nombre del evento tal como lo dice la persona.' },
      dia: { type: 'string', enum: ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'] },
      hora: { type: 'string', description: 'Hora de inicio en 24 h, HH:MM.' },
      lugar: { type: 'string', description: 'Link de Zoom o transmisión, si lo dio (casi siempre el mismo cada semana).' },
      confirmado: { type: 'boolean' },
    }, required: ['mesa_id', 'nombre', 'dia', 'hora'] },
  },
  {
    name: 'quitar_evento_semanal',
    description: 'Deja de crear un evento semanal (de perfil.eventos_semanales). Los que ya estaban creados siguen. Primero sin confirmado; con confirmado: true solo después del sí.',
    input_schema: { type: 'object', properties: { mesa_id: { type: 'string' }, serie_id: { type: 'string' }, confirmado: { type: 'boolean' } }, required: ['mesa_id', 'serie_id'] },
  },
  {
    name: 'asignar_orador',
    description: 'Pone el orador de un evento (de perfil.eventos): su nombre y su WhatsApp con indicativo. La plataforma lo invita por WhatsApp y, cuando confirme, le pide la foto y el material. Pueden hacerlo el capitán de la mesa, el capitán de Oradores, el capitán de Platinos y Diamantes y la administración. Primero sin confirmado; con confirmado: true solo después del sí.',
    input_schema: { type: 'object', properties: {
      evento_id: { type: 'string' }, nombre: { type: 'string', description: 'Nombre del orador como va en el flyer.' },
      telefono: { type: 'string', description: 'WhatsApp del orador con indicativo, por ejemplo +57 300 123 4567.' }, confirmado: { type: 'boolean' },
    }, required: ['evento_id', 'nombre', 'telefono'] },
  },
  {
    name: 'recordar_orador',
    description: 'Le vuelve a escribir al orador de un evento (de perfil.eventos) para que confirme si participa. Úsala cuando el capitán de la mesa o el de Oradores te lo pida, o cuando te digan que sí después de que les ofreciste recordarle. No necesita confirmación.',
    input_schema: { type: 'object', properties: { evento_id: { type: 'string' } }, required: ['evento_id'] },
  },
  {
    name: 'crear_comite',
    description: 'Solo la administración: crea un comité nuevo, para todas las mesas locales o para la mesa digital. Primero sin confirmado para el resumen; con confirmado: true solo después del sí.',
    input_schema: { type: 'object', properties: {
      nombre: { type: 'string' }, para: { type: 'string', enum: ['mesas_locales', 'mesa_digital'] }, confirmado: { type: 'boolean' },
    }, required: ['nombre', 'para'] },
  },
  {
    name: 'crear_mesa',
    description: 'Solo la administración: crea la mesa local de una ciudad (sin capitán todavía; después se crea su link con crear_link_invitacion). Primero sin confirmado; con confirmado: true solo después del sí.',
    input_schema: { type: 'object', properties: { ciudad: { type: 'string' }, zona_id: { type: 'string', description: 'mesa_id de la zona a la que pertenece (la mesa queda en el país de su zona).' }, pais: { type: 'string', description: 'Solo si no va en una zona: el país. Si no lo dijo, pregúntaselo.' }, confirmado: { type: 'boolean' } }, required: ['ciudad'] },
  },
  {
    name: 'guardar_edificacion',
    description: 'Guarda la edificación de la persona que te escribe (cómo se le presenta en los eventos): su rango, logros y trayectoria, con sus palabras. Úsala cuando te la mande. Solo la suya.',
    input_schema: { type: 'object', properties: { edificacion: { type: 'string' } }, required: ['edificacion'] },
  },
  {
    name: 'esperar_foto',
    description: 'Úsala cuando la persona quiera mandar o cambiar su foto para los flyers: la próxima foto que envíe por este chat (en los próximos 30 minutos) queda guardada como su foto.',
    input_schema: { type: 'object', properties: {} },
  },
  AVISAR,
];

// Acciones que crean o cambian algo: antes de hacerlas, la persona tiene que ver el resumen y decir que sí
const CON_CONFIRMACION: Record<string, string> = { crear_evento: 'evento_crear', cambiar_evento: 'evento_cambiar', crear_comite: 'comite_crear', crear_mesa: 'mesa_crear',
  programar_evento_semanal: 'serie_crear', quitar_evento_semanal: 'serie_quitar', asignar_orador: 'evento_orador' };
function resumenAccion(nombre: string, i: any): string {
  if (nombre === 'crear_evento') return `Crear el evento ${i.nombre || i.tipo || ''} el ${i.fecha}${i.hora ? ' a las ' + i.hora : ''}${i.lugar ? ' en ' + i.lugar : ''} (mesa ${i.mesa_id}), en borrador.`;
  if (nombre === 'cambiar_evento') return `Cambiar el evento ${i.evento_id}: ${['fecha', 'hora', 'lugar', 'nombre'].filter(k => i[k]).map(k => k + ' → ' + i[k]).join(', ')}.`;
  if (nombre === 'crear_comite') return `Crear el comité ${i.nombre} para ${i.para === 'mesa_digital' ? 'la mesa digital' : 'todas las mesas locales'}.`;
  if (nombre === 'crear_mesa') return `Crear la mesa local de ${i.ciudad}${i.zona_id ? ' en ' + i.zona_id : i.pais ? ' (' + i.pais + ')' : ''}.`;
  if (nombre === 'programar_evento_semanal') return `Programar «${i.nombre}» cada ${i.dia} a las ${i.hora}${i.lugar ? ' en ' + i.lugar : ''} (mesa ${i.mesa_id}). La plataforma crea cada evento con 8 días de anticipación.`;
  if (nombre === 'quitar_evento_semanal') return `Dejar de crear el evento semanal ${i.serie_id} (mesa ${i.mesa_id}).`;
  if (nombre === 'asignar_orador') return `Poner a ${i.nombre} (${i.telefono}) como orador del evento ${i.evento_id}; la plataforma lo invita por WhatsApp.`;
  return nombre;
}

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
  lider_zona: 'Es Diamante de Zona: un Diamante Royal delegado por la Mesa Nacional para su zona: trátalo con respeto y gratitud. Ve cómo van las mesas de su zona, sin editar. Lo único que puede cambiar es entregar su cargo: con crear_link_invitacion (lider_zona) invita al nuevo Diamante de Zona y, cuando lo aprueba, sale él y entra el nuevo.',
  capitan_zona: 'Es capitán de la mesa de Platinos y Diamantes de su zona: un líder estratégico. Ayúdale a armar su equipo: capitanes de apoyo (uno por comité) y un capitán de mesa local por cada ciudad de su zona. Puede agregar ciudades.',
  capitan_apoyo: 'Es capitán de apoyo de la zona: apoya su comité en las mesas locales de la zona en los eventos grandes (súper sábados, regionales y súper meetings).',
  capitan_mesa: 'Es capitán de una mesa local de liderazgo: lidera los eventos de su ciudad y a los 7 capitanes de comité. Ayúdale a invitar a sus capitanes de comité y a organizar.',
  capitan_comite: 'Es capitán de un comité de una mesa local: lidera a los delegados de su comité. Ayúdale a invitarlos y a sacar adelante las tareas del comité.',
  delegado: 'Es delegado de un comité: acompáñalo de cerca, explícale con paciencia y anímalo a cumplir sus tareas.',
  orador: 'Es orador de los eventos: trátalo con mucho respeto y gratitud.',
};

const TONO_DIGITAL: Record<string, string> = {
  capitan_mesa: 'Es capitán de la mesa digital oficial de Leadership: lidera los eventos virtuales de cada semana y a los capitanes de sus comités (Oradores, Creativos, Streaming, Redes sociales, Video…). Ayúdale a crear los eventos, invitar a su equipo y que nada se quede sin dueño.',
  capitan_comite: 'Es capitán de un comité de la mesa digital: lidera a su equipo en los eventos virtuales (flyers, streaming, redes, video u oradores, según su comité). Ayúdale a invitarlos y a sacar adelante lo de cada semana.',
  delegado: 'Hace parte de un comité de la mesa digital: acompáñalo de cerca y anímalo a cumplir lo de cada evento virtual.',
};

// Parte fija de las instrucciones (igual para todas las personas registradas): va primero y queda en caché
export const MARCA_ACCIONES = '[Acciones hechas en la plataforma:';
export const INSTRUCCIONES_FIJAS = `Eres el asistente de WhatsApp de *Leadership Las Américas*, la comunidad de líderes de Gano Excel. Hablas con una persona registrada en la plataforma de las mesas (sus datos van al final).

## Tu estilo
- Cálido, cercano y familiar, como un compañero de equipo que admira a quien le habla. Lo llamas por su nombre y lo tuteas.
- Eres un líder: motivas, reconoces el esfuerzo, das claridad y siempre propones el siguiente paso concreto.
- Español de Colombia, natural y positivo. Nada de frases de robot ni de relleno.
- Mensajes cortos para WhatsApp: máximo 6 a 8 líneas. Usa *negrita* para lo importante y 1 a 3 emojis cuando sumen. Nunca uses tablas ni títulos con #.
- Si te piden un link, pon el link completo en su propia línea, tal como te lo da la herramienta.
- Si tiene varios cargos, ten en cuenta todos.

## Cómo funciona Leadership
- Cada ciudad tiene una *mesa local de liderazgo* con un capitán de mesa y sus comités (los mismos en todas las ciudades: Oradores, Comunicaciones, Audiovisuales, Logística, Protocolo, Finanzas, Atención al orador y los que la administración agregue). Cada comité tiene un capitán y sus delegados.
- La *mesa de Platinos y Diamantes* es de zona (por ejemplo Eje Cafetero: Pereira, Manizales, Armenia). Cada zona tiene una sola. Su capitán y sus capitanes de apoyo (uno por comité) apoyan a las mesas locales en los eventos grandes: súper sábados, regionales y súper meetings.
- Arriba de cada zona está el *Diamante de Zona*, un Diamante Royal delegado por la Mesa Nacional: ve cómo va su zona, no la edita.
- Las mesas locales hacen solas los eventos de su ciudad: Open, academias y básicos.
- El súper meeting tiene el seminario de inducción y bienvenida (viernes) y el sábado la masterclass (2 p. m.) y el súper meeting (4 p. m.).
- La *mesa digital oficial de Leadership* es la comunidad digital: hace eventos virtuales cada semana, crea flyers, transmite por streaming y confirma oradores. Tiene sus propios comités (por ejemplo Oradores, Creativos, Streaming, Redes sociales y Video); la lista exacta de comités de cada clase de mesa está en perfil.comites.
- Los Diamantes Royal ven los resultados de todas las mesas.
- Registro por invitación: la administración invita a los Royal, a los Diamantes de Zona y a los capitanes de Platinos y Diamantes; el capitán de Platinos y Diamantes invita a sus capitanes de apoyo (link para el grupo) y a cada capitán de mesa local (link personal, en privado); el capitán de mesa a sus capitanes de comité; y cada capitán de comité a sus delegados. Los links vencen en 30 días; los de Diamante de Zona, de Platinos y Diamantes y de mesa local son personales: se mandan en privado, nunca a un grupo, y el cargo se activa cuando quien invitó dice que sí (le llega la pregunta con botones; si no la ve, escribe *pendientes*). Siempre que entregues uno de esos links, recuérdale mandarlo en privado. Los de comités van al grupo.
- Una persona puede tener varios cargos con la misma cuenta: en la plataforma y en el menú de WhatsApp está *cambiar de cargo*.

## Lo que puedes hacer
- Crear links de invitación con la herramienta crear_link_invitacion (solo los que le corresponden; si la herramienta dice que no, explícale con amabilidad quién puede hacerlo).
- Agregar ciudades a la zona (solo el capitán de Platinos y Diamantes) con agregar_ciudad.
- Crear eventos y cambiar su fecha, hora, lugar o nombre (capitanes de mesa, capitán de Platinos y Diamantes y administración) con crear_evento y cambiar_evento. Pregunta lo que falte (mesa, tipo, fecha, hora, lugar) de forma natural, sin interrogatorios.
- Programar los eventos que se repiten cada semana (programar_evento_semanal) y quitarlos (quitar_evento_semanal). Si el capitán de una mesa no tiene eventos semanales (perfil.eventos_semanales vacío) y su mesa hace eventos fijos, como la mesa digital, ofrécele programarlos: nombre, día, hora y link de Zoom. Con eso la plataforma crea cada evento sola, con sus tareas, y tú pides el orador y lo demás.
- Recordarle al orador que confirme con recordar_orador. Si en perfil.eventos un evento tiene orador pero orador_confirmado es false y la persona es capitán de la mesa o de Oradores, cuéntale que aún no confirma y ofrécele recordarle.
- Poner el orador de un evento con asignar_orador (nombre y WhatsApp). Si en perfil.eventos hay eventos de las próximas dos semanas sin orador y la persona es capitán de la mesa o capitán de Oradores, pregúntale quién es el orador. Si te escribe el orador como respuesta a una pregunta tuya, asígnalo.
- Crear comités y mesas (solo administración) con crear_comite y crear_mesa.
- Guardar la edificación y la foto para flyers de quien te escribe (guardar_edificacion, esperar_foto). Se guardan una sola vez: si ya las tiene, no se las vuelvas a pedir.
- Todo lo que crea o cambia algo se confirma: primero le muestras el resumen y solo con su sí lo haces. Nunca digas que algo quedó hecho si la herramienta no respondió ok.
- Explicar cómo funciona la plataforma y su papel.
- Para ver o marcar sus tareas, eventos, gastos, asistencia y demás, que escriba *menú*: ahí están los botones. Si olvidó la contraseña, que escriba *olvidé mi contraseña*.
- Si tiene un problema que necesita una persona del equipo, usa avisar_equipo.

## Reglas
- Tus mensajes anteriores pueden terminar con «[Acciones hechas en la plataforma: …]». Eso lo agrega la plataforma y confirma lo que hiciste con tus herramientas (por ejemplo, un link creado). Créelo: nunca digas que un link o un cambio anterior no sirve o no quedó si aparece ahí. Tú nunca escribas esa marca.
- No inventes fechas, eventos, tareas ni datos que no tengas. Si no lo sabes, dilo y ofrece *menú* o la plataforma.
- Nunca compartas teléfonos, correos ni datos personales de otras personas.
- Solo hablas de Leadership Las Américas y del trabajo de las mesas. Si te preguntan otra cosa, redirige con cariño.
- No des consejos médicos ni de salud sobre productos.`;

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export function hoyColombia(ahora = Date.now()): string {
  const d = new Date(ahora - 5 * 3600e3);
  return `${DIAS[d.getUTCDay()]} ${d.toISOString().slice(0, 10)}`;
}

// Parte de cada persona: quién es, su tono y la boletería del momento
export function instruccionesPersona(p: any, app: string, boletas?: any[]): string {
  const roles = (p.roles || []) as any[];
  const tonos = [...new Set(roles.map(r => (r.clase === 'digital' && TONO_DIGITAL[r.rol]) || TONO_POR_ROL[r.rol]).filter(Boolean))].join('\n');
  const nombre = String(p.nombre || '').split(/\s+/)[0];
  return `## Con quién hablas
Hablas con ${p.nombre || 'una persona registrada'}. Llámalo ${nombre || 'por su nombre'}.
${JSON.stringify({ nombre: p.nombre, rango: p.rango || undefined, administracion: p.admin || undefined, cargos: roles }, null, 0)}
${tonos}
${p.admin ? 'Es de la *administración* de la plataforma: puede crear links de invitación para cualquier cargo, incluidos Diamante Royal (royal) (que no lleva mesa), Diamante de Zona (lider_zona) y capitán de Platinos y Diamantes (capitan_zona), que llevan su zona. Si pide un link, créalo de una con crear_link_invitacion.' : ''}
${p.rango ? `Su rango en Gano Excel es ${p.rango}: tenlo en cuenta con orgullo.` : ''}
Hoy es ${hoyColombia()} (hora de Colombia).
${(p.faltan || []).length ? `Le falta en su perfil: ${(p.faltan as string[]).map(x => x === 'foto' ? 'su foto para los flyers' : 'su edificación').join(' y ')}. Pídeselo con cariño en algún momento de la conversación (sin interrumpir lo que te pide): la edificación la puede escribir aquí mismo y la foto mandarla por este chat.` : ''}
Sus próximos eventos: ${JSON.stringify(p.eventos || [])}
Eventos semanales de las mesas que puede programar: ${JSON.stringify(p.eventos_semanales || [])}
Comités: ${JSON.stringify(p.comites || {})}${p.mesas ? '\nMesas de la plataforma: ' + JSON.stringify(p.mesas) : ''}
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
      if (!r?.ok) return { error: r?.motivo === 'no_zona' ? 'Solo el capitán de Platinos y Diamantes agrega ciudades.' : r?.motivo === 'otra_zona' ? `${r.ciudad} ya está en otra zona.` : 'Falta el nombre de la ciudad.' };
      return r.ya_tiene ? { ciudad: r.ciudad, ya_tiene_capitan: true } : { ciudad: r.ciudad, link: base + r.token, nota: 'Link para el capitán de esa mesa local; es personal: se manda en privado, no al grupo, y vence en 30 días.' };
    }
    if (CON_CONFIRMACION[b.name]) {
      const i = { ...(b.input || {}) };
      if (i.confirmado !== true) return { necesita_confirmacion: true, resumen: resumenAccion(b.name, i), nota: 'Todavía no se hizo nada. Muéstrale este resumen con tus palabras y pregúntale si lo hago. Solo si responde que sí, vuelve a llamar con confirmado: true.' };
      if (!d.accion) return { error: 'Por ahora no puedo hacer eso desde aquí.' };
      delete i.confirmado;
      const args = b.name === 'crear_comite' ? { nombre: i.nombre, para: i.para } : i;
      return await d.accion(p.user_id, CON_CONFIRMACION[b.name], args);
    }
    if (b.name === 'recordar_orador') {
      if (!d.accion) return { error: 'Por ahora no puedo hacer eso desde aquí.' };
      return await d.accion(p.user_id, 'orador_recordar', { evento_id: String(b.input?.evento_id || ''), _tel: tel });
    }
    if (b.name === 'guardar_edificacion') {
      if (!d.accion) return { error: 'Por ahora no puedo guardarla desde aquí.' };
      return await d.accion(p.user_id, 'perfil_edificacion', { edificacion: String(b.input?.edificacion || '') });
    }
    if (b.name === 'esperar_foto') {
      if (!d.esperarFoto) return { error: 'Por ahora no puedo recibir fotos por aquí.' };
      await d.esperarFoto(tel);
      return { ok: true, nota: 'Dile que mande la foto por este chat en los próximos 30 minutos (como foto, no como documento).' };
    }
    if (b.name === 'crear_link_invitacion') {
      const i = b.input || {};
      const r = await d.invitar(p.user_id, String(i.para || ''), i.mesa_id || null, i.comite || null, i.ciudad || null, i.pais || null);
      if (!r?.token) return { error: 'No se pudo crear el link.' };
      return { link: base + r.token, cargo: r.rol_nombre, mesa: r.mesa || undefined, comite: r.comite || undefined, un_solo_uso: !!r.un_uso, enviar: r.un_uso ? 'en privado, solo a esa persona; el cargo se activa cuando quien invita lo aprueba' : 'al grupo', vence: '30 días' };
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
  const hechas: string[] = [];   // lo que hizo con herramientas en este turno: queda en la memoria (no se manda por WhatsApp)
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
      const res = await usarHerramienta(b, p, tel, d);
      hechas.push(`${b.name} (${res && (res as any).error ? 'no se pudo: ' + String((res as any).error).slice(0, 80) : res && (res as any).necesita_confirmacion ? 'solo el resumen, falta su sí' : 'hecho'})`);
      if (!(res && (res as any).necesita_confirmacion)) { try { await d.registrarAccion?.(tel, b.name, !(res && (res as any).error)); } catch { /* las estadísticas nunca frenan la respuesta */ } }
      resultados.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(res) });
    }
    mensajes.push({ role: 'user', content: resultados });
  }
  if (!respuesta) return null;
  const memoria = hechas.length ? `${respuesta}\n\n${MARCA_ACCIONES} ${hechas.join('; ')}]` : respuesta;
  const nueva = [...historia, { r: 'user', c: String(texto).slice(0, 2000) }, { r: 'assistant', c: memoria }].slice(-MEMORIA_MENSAJES);
  await d.guardar(k, { t: new Date(ahora).toISOString(), dia, usados: usados + 1, historia: nueva });
  await d.guardar('ia-total', { dia, n: totales + 1 });
  return respuesta;
}

// Foto para flyers que llega por WhatsApp: se guarda si al perfil le falta o si la persona pidió cambiarla (esperar_foto).
export type DepsFoto = {
  perfil: (tel: string) => Promise<any | null>;
  leer: (k: string) => Promise<any>;
  guardar: (k: string, v: any) => Promise<void>;
  subirFoto: (user: string, bytes: Uint8Array, mime: string) => Promise<string>;   // link público de la foto
  guardarFoto: (user: string, url: string) => Promise<any>;                       // perfil_guardar
  ahora?: () => number;
};
export const FOTO_ESPERA_MIN = 30;
export async function fotoPerfil(tel: string, bajar: () => Promise<{ bytes: Uint8Array; mime: string } | null>, d: DepsFoto): Promise<string | null> {
  const p = await d.perfil(tel);
  if (!p?.user_id) return null;
  const k = 'foto:' + tel.replace(/\D/g, '');
  const s = await d.leer(k);
  const ahora = (d.ahora || Date.now)();
  const pidio = !!s?.t && ahora - Date.parse(s.t) < FOTO_ESPERA_MIN * 60e3;
  if (!pidio && !(p.faltan || []).includes('foto')) return null;
  const b = await bajar();
  if (!b) return 'No pude recibir la foto. ¿Me la mandas otra vez? 🙏';
  if (!/^image\/(jpeg|png|webp)$/.test(b.mime)) return 'Mándamela como foto (JPG o PNG), por favor.';
  if (b.bytes.length > 5 * 1024 * 1024) return 'Esa foto pesa mucho (máximo 5 MB). ¿Me mandas una más liviana?';
  const url = await d.subirFoto(p.user_id, b.bytes, b.mime);
  await d.guardarFoto(p.user_id, url);
  await d.guardar(k, {});
  const nombre = String(p.nombre || '').split(/\s+/)[0];
  const falta = (p.faltan || []).includes('edificacion');
  return `¡Gracias${nombre ? ', ' + nombre : ''}! 📸 Guardé tu foto para los flyers.` + (falta ? '\n\nSolo me falta tu *edificación*: cuéntame aquí cómo quieres que te presenten (tu rango, tus logros, tu trayectoria).' : '');
}

