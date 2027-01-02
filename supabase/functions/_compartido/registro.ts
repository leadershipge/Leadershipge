// Registro por invitación: lo que responde el asistente de WhatsApp.
// Formato de WhatsApp: *negrita*, _cursiva_. Mensajes cortos, con un paso por bloque.
// Cada link va en su propio mensaje, listo para reenviar: el del grupo dice «para el grupo» y el de un capitán dice para quién es.

const LINEA = '━━━━━━━━━━━━━━';
const raizDe = (app: string) => app.replace(/\/+$/, '');
const primero = (t: unknown) => String(t || '').trim().split(/\s+/)[0];

// Cargo y lugar en una frase: «capitán de la mesa de Pereira»
export function cargoDe(r: any): string {
  if (r.rol === 'lider_zona') return `Diamante de Zona · ${String(r.mesa || '').replace(/^Platinos y Diamantes · /, '')}`;
  if (r.rol === 'capitan_zona') return `capitán de la mesa de ${r.mesa || 'Platinos y Diamantes'}`;
  if (r.rol === 'capitan_mesa') return r.ciudad && r.ciudad !== 'Digital' ? `capitán de la mesa de ${r.ciudad}` : `capitán de ${r.mesa || 'la mesa'}`;
  return [r.rol_nombre, r.comite, r.mesa].filter(Boolean).join(' · ');
}

// El mensaje de un solo link, para reenviar tal cual
export function mensajeLink(x: any, r: any, app: string): string {
  const url = `${raizDe(app)}/r/${x.token}`;
  const donde = r.ciudad && r.ciudad !== 'Digital' ? r.ciudad : r.mesa || '';
  if (x.para === 'capitan_mesa') return `🔒 *SOLO PARA EL CAPITÁN DE LA MESA DE ${String(x.ciudad || '').toUpperCase()}*\n\n` +
    `Este link es solo para ti. *No lo compartas en grupos* ni lo reenvíes. Si no eres el capitán de esta mesa, no lo abras.\n\nRegístrate aquí:\n👉 ${url}`;
  if (x.para === 'capitan_apoyo') return `👥 *PARA EL GRUPO DE ${String(r.mesa || 'Platinos y Diamantes').toUpperCase()}*\n\n` +
    `Si vas a ser *capitán de apoyo*, regístrate aquí y escoge tu comité:\n👉 ${url}`;
  if (x.para === 'capitan_comite') return `👥 *PARA LOS CAPITANES DE COMITÉ DE ${String(donde).toUpperCase()}*\n\n` +
    `Si diriges un comité de la mesa, regístrate aquí y escoge tu comité:\n👉 ${url}`;
  return `👥 *PARA EL COMITÉ DE ${String(x.comite || r.comite || '').toUpperCase()} · ${String(donde).toUpperCase()}*\n\n` +
    `Si haces parte de este comité, regístrate aquí:\n👉 ${url}`;
}

// Respuesta a un cargo activo (r = registro_confirmar o registro_avisos): la bienvenida y un mensaje por cada link
export function mensajesConfirmado(r: any, app: string): string[] {
  const n = primero(r.nombre);
  const donde = r.rol === 'royal' ? 'Todas las mesas'
    : ['capitan_comite', 'delegado', 'capitan_apoyo'].includes(r.rol) ? [r.comite && `Comité de ${r.comite}`, r.mesa].filter(Boolean).join(' · ') : r.mesa || '';
  const L = (r.links || []) as any[];
  const grupo = L.filter(x => x.para !== 'capitan_mesa'), caps = L.filter(x => x.para === 'capitan_mesa');
  const cab = `🦁 *¡Hola${n ? ', ' + n : ''}! Tu registro quedó listo* ✅\n\nYa eres *${r.rol_nombre}*${donde ? `\n📍 ${donde}` : ''}`;
  let cuerpo = '';
  if (r.rol === 'royal') cuerpo = '📊 Desde la plataforma ves los resultados y las estadísticas de todas las mesas.';
  else if (r.rol === 'lider_zona') cuerpo = '📊 Desde la plataforma ves cómo van las mesas de tu zona.\n\nSi algún día entregas el cargo, entra a *Invitar a mi equipo* y crea el link del nuevo Diamante de Zona. Cuando lo apruebes, sales tú y entra esa persona.';
  else if (r.rol === 'capitan_zona') {
    cuerpo = `*Ahora arma tu equipo* 👇\nTe mando cada link en un mensaje aparte. Reenvíalo tal cual:`;
    if (grupo.length) cuerpo += '\n\n👥 *1 para el grupo*: tus capitanes de apoyo.';
    if (caps.length) cuerpo += `\n\n🔒 *${caps.length} por interno*: uno para cada capitán de mesa (${caps.map(x => x.ciudad).join(', ')}). *No los compartas en grupos.*\nCuando se registren, te pregunto si son ellos.`;
    cuerpo += '\n\n¿Falta una mesa? Escríbeme *CIUDAD* y el nombre: la creo y te mando su link.\nEjemplo: _CIUDAD Manizales_';
  } else if (r.rol === 'capitan_mesa') cuerpo = '*Ahora invita a tus capitanes de comité* 👇\nReenvía el siguiente mensaje al grupo de capitanes de tu mesa.';
  else if (r.rol === 'capitan_comite') cuerpo = `*Ahora invita a tu comité de ${r.comite}* 👇\nReenvía el siguiente mensaje al grupo de tu comité. El comité ya va en el link: nadie lo puede cambiar.`;
  else if (r.rol === 'capitan_apoyo') cuerpo = `🤝 Vas a apoyar al comité de ${r.comite} de las mesas locales de tu zona.`;
  else cuerpo = '🙌 Ya haces parte del equipo. Por aquí te voy a avisar de tus tareas y eventos.';
  const pie = (L.length ? '⏳ _Los links vencen en 30 días._\n' : '') + `🌐 Tu plataforma: ${raizDe(app)}`;
  // Antes de los links personales, un aviso aparte: es lo último que se lee antes de reenviarlos
  const aviso = caps.length ? [`🔒 *AHORA, LOS CAPITANES DE MESA*\n\n*No los compartas en grupos.* Envíaselo a cada uno por interno: cada link es para una sola persona.\n\n${caps.map(x => `• ${x.ciudad} → a su capitán, por interno`).join('\n')}\n\nAquí van 👇`] : [];
  return [`${cab}\n\n${LINEA}\n${cuerpo}\n${LINEA}\n\n${pie}`, ...grupo.map(x => mensajeLink(x, r, app)), ...aviso, ...caps.map(x => mensajeLink(x, r, app))];
}

// La persona confirmó su WhatsApp y falta el sí de quien la invitó
export function textoPendiente(r: any): string {
  if (r.rechazado) return `Tu solicitud para *${cargoDe(r)}* no fue aprobada.\n\nSi vas para un comité, pide en tu grupo el link de tu comité.`;
  const q = [...new Set(((r.aprobadores || []) as any[]).map(a => primero(a.nombre)).filter(Boolean))].join(' o ');
  return `✅ *WhatsApp confirmado${primero(r.nombre) ? ', ' + primero(r.nombre) : ''}*\n\nPediste registrarte como *${cargoDe(r)}*.\n\n⏳ Falta un paso: ${q || 'la administración'} tiene que decir que sí. Ya le pregunté y te aviso por aquí.\n\n_Si este no es tu cargo, no hagas nada: pide el link correcto en tu grupo._`;
}

// La pregunta a quien invitó (va con los botones Sí y No)
export function textoSolicitud(r: any): string {
  return `🔔 *${r.nombre}* quiere registrarse como *${cargoDe(r)}*.\n📱 +${String(r.telefono || '').replace(/\D/g, '')}\n\n¿Es la persona correcta?`;
}
export const botonesSolicitud = (codigo: string) => ({ tipo: 'botones', bts: [{ id: `apr:si:${codigo}`, t: 'Sí, es correcto' }, { id: `apr:no:${codigo}`, t: 'No es' }] });

// Lo que se le responde a quien decidió
export function textoDecidido(r: any): string {
  if (!r?.ok) return `⚠️ ${r?.motivo || 'No pude guardar tu respuesta. Intenta de nuevo.'}`;
  if (r.ya) return `Esa solicitud ya estaba respondida: *${r.nombre}* ${r.si ? 'sí quedó' : 'no quedó'} como ${cargoDe(r)}.`;
  return r.si ? `✅ Listo. *${r.nombre}* ya es ${cargoDe(r)}. Le estoy mandando sus links.`
    : `👍 Listo, *${r.nombre}* no queda como ${cargoDe(r)}. El link sigue sirviendo: envíaselo por interno a la persona correcta.`;
}

// Respuesta a «CIUDAD <nombre>» (r = registro_ciudad): la confirmación y, aparte, el mensaje para reenviar
export function mensajesCiudad(r: any, app: string): string[] {
  const c = r?.ciudad || 'esa ciudad';
  if (!r?.ok && r?.motivo === 'otra_zona') return [`⚠️ *${c}* ya hace parte de otra zona.\nSi es un error, escríbele a la administración.`];
  if (!r?.ok) return ['Escríbeme *CIUDAD* y el nombre de la ciudad.\nEjemplo: _CIUDAD Manizales_'];
  if (r.ya_tiene) return [`✅ La mesa local de *${c}* ya tiene capitán registrado.`];
  return [`📍 *Mesa local de ${c}* agregada a tu zona ✅\n\nEnvíale el siguiente mensaje *por interno* al capitán de esa mesa. *No lo compartas en grupos.*`, mensajeLink({ para: 'capitan_mesa', ciudad: c, token: r.token }, r, app)];
}
