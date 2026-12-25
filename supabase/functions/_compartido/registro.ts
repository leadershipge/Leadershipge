// Registro por invitación: lo que responde el asistente de WhatsApp.
// Formato de WhatsApp: *negrita*, _cursiva_. Mensajes cortos por bloque, con un paso por bloque.

const LINEA = '━━━━━━━━━━━━━━';

// Mensaje que el asistente responde a «CONFIRMAR <código>» (r = registro_confirmar)
export function textoConfirmado(r: any, app: string): string {
  const raiz = app.replace(/\/+$/, '');
  const base = raiz + '/r/';
  const n = String(r.nombre || '').split(/\s+/)[0];
  const donde = r.rol === 'royal' ? 'Todas las mesas'
    : r.rol === 'capitan_comite' || r.rol === 'delegado' || r.rol === 'capitan_apoyo'
      ? [r.comite && `Comité de ${r.comite}`, r.mesa].filter(Boolean).join(' · ')
      : r.mesa || '';
  const L = (r.links || []) as any[];
  const link = (x: any) => base + x.token;

  const cab = `🦁 *¡Hola${n ? ', ' + n : ''}! Tu registro quedó listo* ✅\n\n` +
    `Ya eres *${r.rol_nombre}*${donde ? `\n📍 ${donde}` : ''}`;

  let cuerpo = '';
  if (r.rol === 'royal') {
    cuerpo = `📊 Desde la plataforma ves los resultados y las estadísticas de todas las mesas.`;
  } else if (r.rol === 'capitan_zona') {
    const apoyo = L.find(x => x.para === 'capitan_apoyo'); const caps = L.filter(x => x.para === 'capitan_mesa');
    let paso = 1; const num = () => ['1️⃣', '2️⃣', '3️⃣', '4️⃣'][paso++ - 1];
    cuerpo = `*Ahora arma tu equipo* 👇`;
    if (apoyo) cuerpo += `\n\n${num()} *Capitanes de apoyo*\nReenvía este link al grupo de Platinos y Diamantes. Cada uno escoge su comité:\n👉 ${link(apoyo)}`;
    if (caps.length) cuerpo += `\n\n${num()} *Capitanes de mesa local*\nEnvíale a cada uno el link de su ciudad _(sirve para una sola persona)_:\n` +
      caps.map(x => `• ${x.ciudad}: ${link(x)}`).join('\n');
    cuerpo += `\n\n${num()} *¿Falta una ciudad de tu zona?*\nEscríbeme *CIUDAD* y el nombre.\nEjemplo: _CIUDAD Manizales_`;
  } else if (r.rol === 'capitan_mesa') {
    const c = L.find(x => x.para === 'capitan_comite');
    cuerpo = `*Ahora invita a tus capitanes de comité* 👇\n\nReenvía este link al grupo de capitanes de tu mesa. Cada uno escoge su comité al registrarse:\n👉 ${c ? link(c) : ''}`;
  } else if (r.rol === 'capitan_comite') {
    const c = L.find(x => x.para === 'delegado');
    cuerpo = `*Ahora invita a tu comité de ${r.comite}* 👇\n\nReenvía este link al grupo de tu comité para que se registren:\n👉 ${c ? link(c) : ''}`;
  } else if (r.rol === 'capitan_apoyo') {
    cuerpo = `🤝 Vas a apoyar al comité de ${r.comite} de las mesas locales de tu zona.`;
  } else {
    cuerpo = `🙌 Ya haces parte del equipo. Por aquí te voy a avisar de tus tareas y eventos.`;
  }

  const pie = (L.length ? `⏳ _Los links vencen en 30 días._\n` : '') + `🌐 Tu plataforma: ${raiz}`;
  return `${cab}\n\n${LINEA}\n${cuerpo}\n${LINEA}\n\n${pie}`;
}

// Respuesta a «CIUDAD <nombre>» del capitán de zona (r = registro_ciudad)
export function textoCiudad(r: any, app: string): string {
  const c = r?.ciudad || 'esa ciudad';
  if (!r?.ok && r?.motivo === 'otra_zona') return `⚠️ *${c}* ya hace parte de otra zona.\nSi es un error, escríbele a la administración.`;
  if (!r?.ok) return `Escríbeme *CIUDAD* y el nombre de la ciudad.\nEjemplo: _CIUDAD Manizales_`;
  if (r.ya_tiene) return `✅ La mesa local de *${c}* ya tiene capitán registrado.`;
  return `📍 *Mesa local de ${c}* agregada a tu zona ✅\n\n${LINEA}\nEnvíale este link al capitán de la mesa de ${c} _(sirve para una sola persona)_:\n👉 ${app.replace(/\/+$/, '')}/r/${r.token}\n${LINEA}\n\n⏳ _El link vence en 30 días._`;
}
