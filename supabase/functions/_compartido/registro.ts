// Registro por invitación: lo que responde el asistente de WhatsApp a «CONFIRMAR <código>».
// Mensaje que el asistente responde a «CONFIRMAR <código>» (r = registro_confirmar)
export function textoConfirmado(r: any, app: string): string {
  const base = app.replace(/\/+$/, '') + '/r/';
  const n = String(r.nombre || '').split(/\s+/)[0];
  const donde = r.rol === 'royal' ? '' : r.rol === 'capitan_comite' || r.rol === 'delegado' || r.rol === 'capitan_apoyo'
    ? ` de ${r.comite}${r.mesa ? ' · ' + r.mesa : ''}` : r.mesa ? ` · ${r.mesa}` : '';
  const cab = `✅ ¡Listo${n ? ', ' + n : ''}! Quedaste registrado como *${r.rol_nombre}*${donde}.`;
  const L = (r.links || []) as any[];
  const link = (x: any) => base + x.token;
  let cuerpo = '';
  if (r.rol === 'royal') cuerpo = `Desde la plataforma ves los resultados de todas las mesas: ${app}`;
  else if (r.rol === 'capitan_zona') {
    const apoyo = L.find(x => x.para === 'capitan_apoyo'); const caps = L.filter(x => x.para === 'capitan_mesa');
    cuerpo = `Ahora arma tu equipo:\n\n1️⃣ Envía este link al grupo de la mesa de Platinos y Diamantes para que se registren los capitanes de apoyo. Cada uno escoge su comité:\n${apoyo ? link(apoyo) : ''}`;
    if (caps.length) cuerpo += `\n\n2️⃣ Envíale a cada capitán de mesa local el link de su ciudad (cada link sirve para una sola persona):\n` + caps.map(x => `• ${x.ciudad}: ${link(x)}`).join('\n');
  } else if (r.rol === 'capitan_mesa') {
    const c = L.find(x => x.para === 'capitan_comite');
    cuerpo = `Invita a tus capitanes de comité: envía este link al grupo de capitanes de tu mesa. Cada uno escoge su comité al registrarse:\n${c ? link(c) : ''}`;
  } else if (r.rol === 'capitan_comite') {
    const c = L.find(x => x.para === 'delegado');
    cuerpo = `Envíale este link a los integrantes de tu comité de ${r.comite} para que se registren:\n${c ? link(c) : ''}`;
  } else cuerpo = `Ya haces parte del equipo. Entra a la plataforma cuando quieras: ${app}`;
  const pie = L.length ? '\n\nLos links vencen en 30 días. Cuando alguien se registre, entra a la plataforma para ver tu equipo.' : '';
  return `${cab}\n\n${cuerpo}${pie}`;
}
