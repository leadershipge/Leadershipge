// Guía con botones: lo que más se repite se resuelve con botones y pasos, sin IA.
//  · Sin registro: 3 botones (Boletas, Registrarme, Pedir ayuda).
//  · Con cargo: la lista de sus pasos, según lo que le toca a cada quien.
// Devuelve null cuando no entiende lo que escribieron: solo entonces responde la IA (servidor.ts).
// No depende de Deno: se prueba en pruebas/guia.mjs.
import { ciudadesDe, mensajeLink, mensajesCiudad } from './registro.ts';

type Boton = { id: string; t: string };
type Seccion = { t: string; filas: { id: string; t: string; d?: string }[] };
export type Salida = string | { texto: string; botones: Boton[] } | { texto: string; boton: string; secs: Seccion[] };
export type DepsGuia = {
  perfil: (tel: string) => Promise<any | null>;
  boletas: () => Promise<any[]>;
  invitar: (user: string, rol: string, mesa: string | null, comite: string | null, ciudad: string | null, pais?: string | null) => Promise<any>;
  ciudad: (tel: string, ciudad: string) => Promise<any>;
  esperarFoto: (tel: string) => Promise<void>;
  ayuda: (tel: string, nombre: string, correo: string, resumen: string) => Promise<any>;
  leer: (k: string) => Promise<any>;
  guardar: (k: string, v: any) => Promise<void>;
  app: string;
  ahora?: () => number;
};
export type Entra = { txt: string; id: string; rol?: string; mesaId?: string; cargos?: number; enPaso?: boolean };

export const WEB_BOLETAS = 'https://boletas.leadershipamericas.com';
const ESPERA = 30 * 60e3;
const MENU: Boton = { id: 'g:menu', t: 'Ver menú' }, AYUDA: Boton = { id: 'g:ayuda', t: 'Hablar con alguien' };
const DE_ZONA = ['lider_zona', 'capitan_zona', 'capitan_apoyo'];
const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
const primero = (t: unknown) => String(t || '').trim().split(/\s+/)[0];
const cop = (n: unknown) => '$' + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const clave = (tel: string) => 'guia:' + tel.replace(/\D/g, '');
const corta = (t: string, n: number) => t.length > n ? t.slice(0, n - 1) + '…' : t;
const lugar = (r: any) => r.clase === 'local' && r.ciudad ? r.ciudad : String(r.mesa || '').replace(/^Platinos y Diamantes · /, '');

const SALUDO = /^((hola|buenas|buenos|buen|dias|dia|tardes|tarde|noches|noche|menu|inicio|opciones|hey|ola|que|tal|como|estas|esta|info|informacion|ayuda|ayudame|necesito|excelente|feliz|muy)( |$)){1,6}$/;
const EXPLICITO = /^(menu|inicio|opciones)$/;
const GRACIAS = /^(muchas |mil |ok |listo |vale |bueno )?gracias( mil| muchas)?$/;

// ---------- Sin registro ----------
export function menuVisitante(pre = ''): Salida {
  return { texto: `${pre || '¡Hola! 👋 Soy el asistente de *Leadership Las Américas*.'}\n\n¿En qué te ayudo? Toca un botón 👇`,
    botones: [{ id: 'g:boletas', t: '🎟️ Boletas' }, { id: 'g:registro', t: '🦁 Registrarme' }, { id: 'g:ayuda', t: '🙋 Pedir ayuda' }] };
}
// Tema de un mensaje corto de alguien sin registro. '' = no se entiende
export function temaVisitante(txt: string): string {
  const n = norm(txt);
  if (SALUDO.test(n)) return 'menu';
  if (GRACIAS.test(n)) return 'gracias';
  if (n.split(' ').length > 16) return '';
  if (/\b(hablar|comunicar\w*) con (alguien|una persona|un asesor|ustedes)\b|\basesor\b/.test(n)) return 'ayuda';
  // Reclamos y casos particulares: los botones no alcanzan
  if (/\b(doble|dos pagos|devol\w*|reembols\w*|error|no aparece|rechaz\w*|no he|no me llego|recibo|otra persona|cambiar)\b/.test(n)) return '';
  if (/\bno (me )?(puedo|pude|deja|dejo|logro) (entrar|ingresar|abrir|acceder)\b|\b(contrasena|clave)\b/.test(n)) return 'entrar';
  if (/\bya (pague|compre|hice el pago)\b|\bboletas? que compre\b|\b(mi|mis|el|los) qrs?\b/.test(n)) return 'pagada';
  if (/\b(comprar|compro|adquirir|precio|valor|cuanto (vale|valen|cuesta|cuestan))\b/.test(n)) return 'comprar';
  if (/^(las? |una? |mis? )?(boletas?|entradas?|boleteria)$/.test(n)) return 'boletas';
  if (/\b(registrar\w*|registro|inscribir\w*|link|enlace)\b/.test(n)) return 'registro';
  return '';
}
async function visitante(tema: string, d: DepsGuia): Promise<Salida[]> {
  if (tema === 'gracias') return ['¡Con mucho gusto! 🙌'];
  if (tema === 'boletas') return [{ texto: '🎟️ *Boletas*\n\n¿Qué necesitas?', botones: [{ id: 'g:comprar', t: 'Quiero comprar' }, { id: 'g:pagada', t: 'Ya pagué' }, { id: 'g:entrar', t: 'No puedo entrar' }] }];
  if (tema === 'comprar') {
    const ev = (await d.boletas()).filter(e => e.venta_abierta && !e.agotado);
    if (!ev.length) return [{ texto: 'En este momento no hay boletas a la venta. Cuando abramos un evento, lo encuentras aquí:\n' + WEB_BOLETAS, botones: [AYUDA, MENU] }];
    return [{ texto: `🎟️ *Comprar boletas*\n\n${ev.map(e => `*${e.nombre}*${e.lugar ? ' · ' + e.lugar : ''}\nHoy: *${cop(e.precio_hoy)}* por persona`).join('\n\n')}\n\n1️⃣ Entra aquí: ${WEB_BOLETAS}\n2️⃣ Toca *Comprar por primera vez* y di cuántas quieres.\n3️⃣ Escribe tu nombre *como sale en el banco*, tu correo y una contraseña.\n4️⃣ Paga con el QR o la llave que te muestra la página, desde tu propia cuenta.`,
      botones: [{ id: 'g:pagada', t: 'Ya pagué' }, AYUDA, MENU] }];
  }
  if (tema === 'pagada') return [{ texto: `✅ *Ya pagué: sacar mis QR*\n\n1️⃣ Entra aquí: ${WEB_BOLETAS}\n2️⃣ ¿Ya tienes usuario? Toca *Entrar a mi portal*. Si no, toca *Ya pagué y no tengo usuario* y sube la foto de tu comprobante.\n3️⃣ Escribe los datos de cada persona.\n4️⃣ Cada persona queda con su propio QR: muéstralo en la puerta.\n\nSi dice *pago pendiente*, espera: casi siempre se confirma en menos de 1 hora. No pagues otra vez.`,
    botones: [{ id: 'g:entrar', t: 'No puedo entrar' }, AYUDA, MENU] }];
  if (tema === 'entrar') return [{ texto: `🔑 *No puedo entrar a mis boletas*\n\n1️⃣ Entra aquí: ${WEB_BOLETAS}\n2️⃣ Toca *Entrar a mi portal* y usa el correo con que compraste.\n3️⃣ Si no recuerdas la contraseña, toca *Olvidé mi contraseña*: te llega un enlace al correo. Mira también en *spam*.\n\n¿Pagaste pero nunca creaste usuario? Toca *Ya pagué*.`,
    botones: [{ id: 'g:pagada', t: 'Ya pagué' }, AYUDA, MENU] }];
  return [{ texto: '🦁 *Registro en las mesas*\n\nEl registro es por invitación: tu líder te manda un link.\n\n1️⃣ Pídele el link a tu capitán.\n2️⃣ Ábrelo y llena tus datos.\n3️⃣ Al final, toca el botón para confirmar por este WhatsApp.\n\n¿Ya te registraste y no confirmaste? Escríbeme *CONFIRMAR* y tu código.', botones: [AYUDA, MENU] }];
}

// ---------- Comprobantes y audios ----------
export const SOLO_TEXTO: Record<string, string> = {
  audio: '🎙️ No puedo escuchar audios. Por favor no me envíes audios: *escríbeme solo texto* y con gusto te ayudo 🙏',
  video: '🎥 No puedo ver videos. Por favor *escríbeme solo texto* y con gusto te ayudo 🙏',
};
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const cuando = (f: unknown) => { const m = String(f || '').match(/^\d{4}-(\d\d)-(\d\d)T(\d\d):(\d\d)/); if (!m) return ''; const h = +m[3]; return `${+m[2]} ${MESES[+m[1] - 1]}, ${h % 12 || 12}:${m[4]} ${h < 12 ? 'a. m.' : 'p. m.'}`; };
// r = lectura de la foto (bol_lectura_ver) o { error }. Leerlo aquí no registra el pago: eso se hace en la página, con el usuario.
export function respuestaComprobante(r: any): Salida[] {
  const bts = [{ id: 'g:pagada', t: 'Sacar mis QR' }, AYUDA, MENU];
  if (r?.error) return [{ texto: '⚠️ ' + String(r.error).replace(/ o escribe los datos a mano| Escribe los datos a mano\./g, '').slice(0, 300), botones: [AYUDA, MENU] }];
  if (!r?.legible) return [{ texto: '🔎 No alcanzo a leer un comprobante de pago en esa imagen.\n\nSi es un comprobante, mándame otra foto donde se vean completos *el valor, la fecha y la hora*.\n\nSi es otra cosa, escríbeme en texto qué necesitas.', botones: bts }];
  const dato = `🧾 *Leí tu comprobante*\n\n💵 Valor: *${cop(r.valor)}*${cuando(r.fecha) ? `\n🗓️ Fecha: ${cuando(r.fecha)}` : ''}`;
  if (r.repetido) return [{ texto: `${dato}\n\n✅ Este comprobante *ya está registrado* en una compra. No pagues otra vez.\n\nPara ver tus QR entra a ${WEB_BOLETAS} y toca *Entrar a mi portal*.\n\n¿No lo registraste tú? Toca *Hablar con alguien*.`, botones: [{ id: 'g:entrar', t: 'No puedo entrar' }, AYUDA, MENU] }];
  const ojo = (r.exitosa ? '' : '\n\n⚠️ No dice que la transferencia fue *exitosa*. Revisa en tu banco que sí haya salido.') + (r.llave_ok ? '' : '\n\n⚠️ No veo la llave de Leadership en el comprobante. Revisa que el pago sí haya sido para nosotros.');
  return [{ texto: `${dato}${ojo}\n\n*Todavía falta registrarlo* para tener tus QR:\n1️⃣ Entra a ${WEB_BOLETAS}\n2️⃣ Si ya hiciste tu pedido, toca *Entrar a mi portal*. Si no, toca *Ya pagué y no tengo usuario*.\n3️⃣ Sube esta misma foto.\n\nNo pagues otra vez.`, botones: bts }];
}

// ---------- Con cargo ----------
// Los pasos que más repite cada cargo, en orden. go:… los atiende el motor de la plataforma.
function pasosDe(r: any, i: number, e: Entra): Seccion['filas'] {
  const motor = e.mesaId === r.mesa_id && !DE_ZONA.includes(r.rol);
  const P: Record<string, Seccion['filas']> = {
    royal: [{ id: 'g:ver', t: 'Ver resultados', d: 'Cómo van todas las mesas' }],
    lider_zona: [{ id: 'g:ver', t: 'Ver mi zona', d: 'Cómo van las mesas de tu zona' }, { id: `g:i:lider_zona:${r.mesa_id}`, t: 'Entregar mi cargo', d: 'Link para el nuevo Diamante de Zona' }],
    capitan_zona: [{ id: `g:caps:${i}`, t: 'Capitanes de mesa', d: 'Un link por ciudad, por interno' }, { id: `g:i:capitan_apoyo:${r.mesa_id}`, t: 'Capitanes de apoyo', d: 'El link para el grupo' }, { id: 'g:ciudad', t: 'Agregar una ciudad', d: 'Creo la mesa y te doy su link' }],
    capitan_apoyo: [{ id: 'g:ver', t: 'Ver mi zona', d: 'Entrar a la plataforma' }],
    capitan_mesa: [{ id: `g:i:capitan_comite:${r.mesa_id}`, t: 'Invitar a mi equipo', d: 'Link para tus capitanes de comité' }, { id: 'go:crear', t: 'Crear un evento', d: 'Te pregunto paso a paso' }, { id: 'go:semaforo', t: 'Ver cómo vamos', d: 'Semáforo de cada comité' }, { id: 'go:aprobar', t: 'Aprobar tareas', d: 'Las que tu equipo marcó listas' }],
    capitan_comite: [{ id: `g:d:${i}`, t: 'Invitar a mi comité', d: 'El link para tu grupo' }, { id: 'go:faltan', t: '¿Qué me falta?', d: 'Tareas pendientes del comité' }, { id: 'go:delegado', t: 'Asignar delegado', d: 'Delegado de la semana' }, { id: 'go:aprobar', t: 'Aprobar tareas', d: 'Las que tu equipo marcó listas' }],
    delegado: [{ id: 'go:faltan', t: '¿Qué me falta?', d: 'Tus tareas pendientes' }, { id: 'go:listo', t: 'Marcar tarea lista', d: 'Escoge la que terminaste' }, { id: 'go:evid', t: 'Enviar foto o prueba', d: 'Queda pegada a la tarea' }],
  };
  return (P[r.rol] || []).filter(x => motor || !x.id.startsWith('go:'));
}
export function menuCargo(p: any, e: Entra, pre = ''): Salida {
  const roles = (p.roles || []) as any[];
  const fin: Seccion['filas'] = [];
  if ((e.cargos || 1) > 1) fin.push({ id: 'cargo', t: 'Cambiar de cargo', d: `Tienes ${e.cargos} cargos` });
  if (e.rol && roles.some(r => r.mesa_id === e.mesaId && !DE_ZONA.includes(r.rol))) fin.push({ id: 'g:motor', t: 'Más opciones', d: 'Flyer, orador, gastos, ventas…' });
  if ((p.faltan || []).includes('foto')) fin.push({ id: 'g:foto', t: 'Mandar mi foto', d: 'Para los flyers' });
  fin.push({ id: 'g:clave', t: 'Olvidé mi contraseña', d: 'Te mando un link para cambiarla' }, { id: 'g:ayuda', t: 'Hablar con alguien', d: 'Le paso tu caso al equipo' });
  const secs: Seccion[] = []; let quedan = 10 - fin.length; const vistos = new Set<string>();
  const sec = (t: string, filas: Seccion['filas']) => {
    const f = filas.filter(x => !vistos.has(x.id)).slice(0, quedan); f.forEach(x => vistos.add(x.id)); quedan -= f.length;
    if (f.length) secs.push({ t: corta(t, 24), filas: f.map((x, n) => ({ ...x, t: corta(f.length > 1 ? `${n + 1}. ${x.t}` : x.t, 24) })) });
  };
  if (p.admin) sec('Administración', [{ id: 'g:inv', t: 'Invitar a alguien', d: 'Crear un link de registro' }]);
  // Primero el cargo con el que está trabajando
  const orden = roles.map((r, i) => ({ r, i })).sort((a, b) => Number(b.r.mesa_id === e.mesaId) - Number(a.r.mesa_id === e.mesaId));
  for (const { r, i } of orden) sec(roles.length > 1 ? [r.cargo, lugar(r)].filter(Boolean).join(' · ') : 'Tus pasos', pasosDe(r, i, e));
  secs.push({ t: 'Ayuda', filas: fin });
  const quien = [p.admin && 'Administración', ...roles.map(r => [r.cargo, r.comite, lugar(r)].filter(Boolean).join(' · '))].filter(Boolean).slice(0, 4).map(x => '📍 ' + x).join('\n');
  return { texto: `${pre || `¡Hola${p.nombre ? ', ' + primero(p.nombre) : ''}! 👋`}${quien ? '\n' + quien : ''}\n\nToca *Ver mis pasos* y escoge lo que necesitas hacer 👇`, boton: 'Ver mis pasos', secs };
}

const NOMBRE_ROL: Record<string, string> = { royal: 'Diamante Royal', lider_zona: 'Diamante de Zona', capitan_zona: 'Capitán de la mesa de Platinos y Diamantes', capitan_mesa: 'Capitán de mesa', capitan_comite: 'Capitanes de comité', capitan_apoyo: 'Capitanes de apoyo' };
function menuInvitar(p: any, e: Entra): Salida | null {
  if (p.admin) return { texto: '👥 *Invitar*\n\n¿A quién vas a invitar?', boton: 'Escoger cargo', secs: [{ t: 'Cargos', filas: [
    { id: 'g:i:royal:', t: 'Diamante Royal', d: 'Link para el grupo de Royales' }, { id: 'g:a:lider_zona', t: 'Diamante de Zona', d: 'Personal, por interno' },
    { id: 'g:a:capitan_zona', t: 'Platinos y Diamantes', d: 'Capitán de la mesa de zona · por interno' }, { id: 'g:a:capitan_mesa', t: 'Capitán de mesa', d: 'Mesa de una ciudad o digital · por interno' },
    { id: 'g:a:capitan_comite', t: 'Capitanes de comité', d: 'Link para el grupo de la mesa' }, { id: 'g:a:capitan_apoyo', t: 'Capitanes de apoyo', d: 'Link para el grupo de la zona' }] }] };
  const filas = (p.roles || []).flatMap((r: any, i: number) => pasosDe(r, i, e).filter(x => /^g:(i|d|caps|ciudad)/.test(x.id)).map(x => ({ ...x, d: corta([lugar(r), x.d].filter(Boolean).join(' · '), 72) })));
  return filas.length ? { texto: '👥 *Invitar a tu equipo*\n\n¿A quién vas a invitar?', boton: 'Escoger', secs: [{ t: 'Invitar', filas: filas.slice(0, 10) }] } : null;
}
// Mesas o zonas para el link que va a crear la administración
function escogerMesa(p: any, rol: string): Salida {
  const zona = DE_ZONA.includes(rol);
  const L = (p.mesas || []).filter((m: any) => (m.clase === 'zona') === zona);
  const nueva = rol === 'lider_zona' || rol === 'capitan_zona';
  const filas = L.slice(0, nueva ? 9 : 10).map((m: any) => ({ id: `g:i:${rol}:${m.mesa_id}`, t: corta(String(m.nombre || m.mesa_id).replace(/^(Platinos y Diamantes|Mesa local) · /, ''), 24) }));
  if (nueva) filas.push({ id: `g:nz:${rol}`, t: 'Crear una zona nueva' });
  if (!filas.length) return { texto: zona ? 'Todavía no hay zonas. Primero invita al capitán de Platinos y Diamantes de la zona.' : 'Todavía no hay mesas de ciudad. Las crea el capitán de Platinos y Diamantes cuando se registra.', botones: [{ id: 'g:inv', t: 'Invitar a alguien' }, MENU] };
  const resto = L.length > (nueva ? 9 : 10) ? '\n\n¿No aparece la tuya? Escríbeme a quién quieres invitar y de dónde.' : '';
  return { texto: `*${NOMBRE_ROL[rol]}*\n\n¿De cuál ${zona ? 'zona' : 'mesa'}?${resto}`, boton: zona ? 'Ver zonas' : 'Ver mesas', secs: [{ t: zona ? 'Zonas' : 'Mesas', filas }] };
}
async function crearLink(p: any, rol: string, mesa: string | null, comite: string | null, ciudad: string | null, pais: string | null, d: DepsGuia): Promise<Salida[]> {
  let r: any;
  try { r = await d.invitar(p.user_id, rol, mesa, comite, ciudad, pais); if (!r?.token) throw new Error('No pude crear el link. Intenta de nuevo en unos minutos.'); }
  catch (x) { return [{ texto: '⚠️ ' + String((x as any)?.message || x).replace(/^[A-Z0-9]{5}:\s*/, '').slice(0, 300), botones: [AYUDA, MENU] }]; }
  const url = `${d.app.replace(/\/+$/, '')}/r/${r.token}`;
  const propio = rol === 'royal' ? `👑 *PARA LOS DIAMANTES ROYAL*\n\nRegístrate aquí:\n👉 ${url}`
    : rol === 'lider_zona' || rol === 'capitan_zona' ? `🔒 *SOLO PARA ${rol === 'lider_zona' ? 'EL DIAMANTE DE ZONA' : 'EL CAPITÁN DE PLATINOS Y DIAMANTES'} · ${String(r.mesa || '').replace(/^Platinos y Diamantes · /, '').toUpperCase()}*\n\nEste link es solo para ti. *No lo compartas en grupos* ni lo reenvíes.\n\nRegístrate aquí:\n👉 ${url}`
    : mensajeLink({ para: rol, token: r.token, ciudad: r.ciudad && r.ciudad !== 'Digital' ? r.ciudad : r.mesa, comite }, r, d.app);
  return [r.un_uso ? '✅ Link listo. Reenvía el siguiente mensaje *por interno*, solo a esa persona. *No lo compartas en grupos*: sirve una sola vez y vence en 30 días.'
    : '✅ Link listo. Reenvía el siguiente mensaje *al grupo*. Vence en 30 días.', propio];
}

// Entrada única. Devuelve: mensajes · 'clave' (link de contraseña) · 'motor' (menú completo de la plataforma) · null (no entendió: IA)
export async function guiar(tel: string, e: Entra, d: DepsGuia): Promise<Salida[] | 'clave' | 'motor' | null> {
  const id = e.id === 'menu' ? 'g:menu' : e.id;
  if (id && !id.startsWith('g:')) return null;
  const p = await d.perfil(tel); const reg = !!p?.user_id;
  if (!reg && e.rol) return id === 'g:menu' ? 'motor' : null;   // orador o persona sin cuenta: lo atiende el motor
  const k = clave(tel), ahora = (d.ahora || Date.now)();
  const s = await d.leer(k) || {}; const viva = s.t && ahora - Date.parse(s.t) < ESPERA;
  const poner = (x: any) => d.guardar(k, { ...x, t: new Date(ahora).toISOString() });
  const menu = (pre = '') => reg ? menuCargo(p, e, pre) : menuVisitante(pre);
  const n = norm(e.txt);
  const pedirAyuda = async (): Promise<Salida[]> => { await poner({ espera: 'ayuda' }); return [{ texto: `🙋 Cuéntame en *un solo mensaje* qué pasa y se lo paso al equipo:\n\n• Tu nombre completo${reg ? '' : '\n• El correo con que compraste, si es por boletas'}\n• Qué necesitas`, botones: [MENU] }]; };

  if (!id && viva && s.espera && !EXPLICITO.test(n) && n !== 'cancelar') {
    if (s.espera === 'ayuda') {
      if (n.length < 12) return [{ texto: 'Cuéntame un poco más, en un solo mensaje: tu nombre y qué necesitas 🙏', botones: [MENU] }];
      await d.guardar(k, {});
      const correo = e.txt.match(/[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}/i)?.[0] || '';
      const r = await d.ayuda(tel, reg ? p.nombre || '' : '', correo, e.txt);
      return [{ texto: r?.ok ? '✅ Listo, el equipo ya tiene tu caso y te escribe por este WhatsApp.' : r?.motivo === 'ya_avisado' ? 'El equipo ya tiene tus mensajes de hoy y te va a escribir por este WhatsApp 🙌' : 'No pude pasar tu caso en este momento. Intenta de nuevo en unos minutos.', botones: [MENU] }];
    }
    if (reg && s.espera === 'ciudad') {
      await d.guardar(k, {}); const out: Salida[] = [];
      for (const c of ciudadesDe(e.txt)) { const r = await d.ciudad(tel, c); out.push(...mensajesCiudad(r, d.app)); }
      return out.length ? out : [menu()];
    }
    if (reg && String(s.espera).startsWith('zona:')) {
      const [z, pais, ...mas] = e.txt.split(',').map(x => x.trim()); const rol = String(s.espera).slice(5);
      if (!z || !pais || mas.length || z.length > 60 || pais.length > 40) return [{ texto: 'Escríbeme la zona y el país, separados por una coma.\nEjemplo: _Eje Cafetero, Colombia_', botones: [MENU] }];
      await poner({ zona: z, pais, rol });
      return [{ texto: `Voy a crear la zona *${z}* en *${pais}* y el link para ${rol === 'lider_zona' ? 'su Diamante de Zona' : 'su capitán de Platinos y Diamantes'}.\n\n¿Está bien escrito?`, botones: [{ id: 'g:zsi', t: '✅ Sí, créala' }, { id: `g:nz:${rol}`, t: 'Corregir' }, MENU] }];
    }
  }

  if (id) {
    const a = id.slice(2);
    if (s.espera) await d.guardar(k, {});
    if (a === 'menu') return [menu()];
    if (a === 'ayuda') return await pedirAyuda();
    if (!reg) return ['boletas', 'comprar', 'pagada', 'entrar', 'registro'].includes(a) ? await visitante(a, d) : [menu()];
    if (a === 'clave') return 'clave';
    if (a === 'motor') return 'motor';
    if (a === 'foto') { await d.esperarFoto(tel); return ['📸 Mándame tu foto por este chat en los próximos 30 minutos. Que sea una foto clara, de ti solo.']; }
    if (a === 'ver') return [{ texto: `📊 Entra a la plataforma con tu correo y tu contraseña:\n${d.app}`, botones: [{ id: 'g:clave', t: 'Olvidé mi contraseña' }, MENU] }];
    if (a === 'inv') return [menuInvitar(p, e) || menu('Con tu cargo no tienes links para crear.')];
    if (a === 'ciudad') { await poner({ espera: 'ciudad' }); return [{ texto: '📍 Escríbeme la ciudad. Si son varias, sepáralas con comas.\nEjemplo: _Pereira, Armenia, Manizales_', botones: [MENU] }]; }
    if (a === 'zsi') { if (!viva || !s.zona) return [menu()]; await d.guardar(k, {}); return await crearLink(p, s.rol, null, null, s.zona, s.pais, d); }
    let m = a.match(/^nz:(lider_zona|capitan_zona)$/);
    if (m && p.admin) { await poner({ espera: 'zona:' + m[1] }); return [{ texto: 'Escríbeme la zona y el país, separados por una coma.\nEjemplo: _Eje Cafetero, Colombia_', botones: [MENU] }]; }
    if ((m = a.match(/^a:(\w+)$/)) && p.admin && NOMBRE_ROL[m[1]]) return [escogerMesa(p, m[1])];
    if (m = a.match(/^caps:(\d+)$/)) {
      const L = (p.roles?.[+m[1]]?.ciudades_zona || []) as any[]; const libres = L.filter(c => !c.tiene_capitan);
      if (!libres.length) return [{ texto: L.length ? '✅ Todas las ciudades de tu zona ya tienen capitán registrado.' : 'Tu zona todavía no tiene ciudades.', botones: [{ id: 'g:ciudad', t: 'Agregar una ciudad' }, MENU] }];
      return [{ texto: '🔒 *Capitanes de mesa*\n\nEstas ciudades todavía no tienen capitán registrado. ¿De cuál necesitas el link?', boton: 'Ver ciudades', secs: [{ t: 'Ciudades', filas: [...libres.slice(0, 9).map(c => ({ id: `g:i:capitan_mesa:${c.mesa_id}`, t: corta(c.ciudad || c.mesa_id, 24) })), { id: 'g:ciudad', t: 'Agregar otra ciudad' }] }] }];
    }
    if (m = a.match(/^d:(\d+)$/)) { const r = p.roles?.[+m[1]]; return r?.rol === 'capitan_comite' ? await crearLink(p, 'delegado', r.mesa_id, r.comite, null, null, d) : [menu()]; }
    if ((m = a.match(/^i:(\w+):(.*)$/)) && NOMBRE_ROL[m[1]]) return await crearLink(p, m[1], m[2] || null, null, null, null, d);
    return [menu()];
  }

  if (!n) return null;
  if (EXPLICITO.test(n) || n === 'cancelar' && viva && s.espera) { if (s.espera) await d.guardar(k, {}); return [menu()]; }
  if (e.enPaso) return null;                                     // hay una pregunta abierta: la respuesta no es para el menú
  if (!reg) {
    const t = temaVisitante(e.txt); if (!t) return null;
    if (t === 'ayuda') return await pedirAyuda();
    // Si ya recibió esos pasos y vuelve a escribir de lo mismo, no le sirvieron: que le responda la IA
    if (!['menu', 'gracias'].includes(t)) { if (viva && s.ult === t) return null; await poner({ ult: t }); }
    return t === 'menu' ? [menu()] : await visitante(t, d);
  }
  if (SALUDO.test(n)) return [menu()];
  if (GRACIAS.test(n)) return ['¡Con mucho gusto! 🙌 Escribe *menú* cuando me necesites.'];
  if (/^(quiero |necesito )?(hablar con (alguien|una persona)|pedir ayuda)$/.test(n) && !e.rol) return await pedirAyuda();
  if (n.split(' ').length <= 10 && /\b(links?|enlaces?|invit\w+|registrar)\b/.test(n) && !/\b(gastos?|ventas?|boletas?|entradas?|asistencia|zoom|evento|reunion|flyer|orador|contrasena)\b/.test(n)) {
    if (p.admin && /\broyal(es)?\b/.test(n)) return await crearLink(p, 'royal', null, null, null, null, d);
    const x = menuInvitar(p, e); if (x) return [x];
  }
  return null;
}
