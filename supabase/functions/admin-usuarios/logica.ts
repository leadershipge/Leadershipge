// Lógica del módulo admin de usuarios (sin dependencias, para poder probarla en Node).
// La usa index.ts con un cliente de Supabase con la llave de servicio, que vive solo en el servidor.

export const ROLES = ['royal', 'lider_zona', 'capitan_zona', 'capitan_apoyo', 'capitan_mesa', 'capitan_comite', 'delegado', 'orador'];
export const COMITES = ['Oradores', 'Comunicaciones', 'Audiovisuales', 'Logística', 'Protocolo', 'Finanzas', 'Atención al orador'];

type Miembro = { mesa_id: string; rol: string; comite?: string | null; persona_id?: string | null };
type Respuesta = { status: number; body: Record<string, unknown> };

export class ErrorUsuario extends Error {
  status: number;
  constructor(msg: string, status = 400) { super(msg); this.status = status; }
}

// Clave temporal: 12 caracteres sin letras que se confunden (0/O, 1/l/I)
export function claveTemporal(azar: (n: number) => number = n => crypto.getRandomValues(new Uint32Array(1))[0] % n): string {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < 12; i++) s += abc[azar(abc.length)];
  return s;
}

// Celular a formato internacional (+57 por defecto, Colombia)
export function telefonoE164(t?: string | null): string | null {
  if (!t) return null;
  const d = String(t).replace(/[^\d+]/g, '');
  if (!d) return null;
  if (d.startsWith('+')) return /^\+\d{8,15}$/.test(d) ? d : bad('Celular no válido');
  if (/^3\d{9}$/.test(d)) return '+57' + d;
  if (/^57\d{10}$/.test(d)) return '+' + d;
  return bad('Celular no válido: escríbelo con indicativo, por ejemplo +57 300 000 0000');
}
function bad(m: string): never { throw new ErrorUsuario(m); }

export function validarMiembros(ms: unknown): Miembro[] {
  if (ms == null) return [];
  if (!Array.isArray(ms)) bad('miembros debe ser una lista');
  return (ms as Miembro[]).map(m => {
    const mesa_id = String(m?.mesa_id || '').trim();
    if (!mesa_id) bad('Falta la mesa');
    if (!ROLES.includes(m.rol)) bad('Rol no válido: ' + m.rol);
    const comite = m.comite ? String(m.comite) : null;
    if ((m.rol === 'capitan_comite' || m.rol === 'capitan_apoyo' || m.rol === 'delegado') && !comite) bad('Falta el comité para ' + m.rol);
    if (comite && !COMITES.includes(comite)) bad('Comité no válido: ' + comite);
    return { mesa_id, rol: m.rol, comite, persona_id: m.persona_id ? String(m.persona_id) : null };
  });
}

// deps.sb: cliente de Supabase con llave de servicio (auth.admin + from)
export async function manejar(token: string | null, cuerpo: any, deps: { sb: any; azar?: (n: number) => number }): Promise<Respuesta> {
  const sb = deps.sb;
  try {
    if (!token) throw new ErrorUsuario('Falta la sesión', 401);
    const { data: u, error: eu } = await sb.auth.getUser(token);
    if (eu || !u?.user) throw new ErrorUsuario('Sesión no válida', 401);
    const yo = u.user.id;
    const { data: adm } = await sb.from('admins').select('user_id').eq('user_id', yo);
    if (!adm?.length) throw new ErrorUsuario('Solo un administrador puede hacer esto', 403);

    const accion = cuerpo?.accion;
    const ok = (body: Record<string, unknown>) => ({ status: 200, body });
    const chk = (r: any) => { if (r?.error) throw new ErrorUsuario(r.error.message || String(r.error)); return r?.data; };
    const ponerMiembros = async (id: string, ms: Miembro[]) => {
      chk(await sb.from('mesas_miembros').delete().eq('user_id', id));
      if (ms.length) chk(await sb.from('mesas_miembros').insert(ms.map(m => ({ ...m, user_id: id }))));
    };
    const ponerAdmin = async (id: string, si: boolean) => {
      if (!si && id === yo) bad('No puedes quitarte a ti mismo el rol de administrador');
      if (!si) { chk(await sb.from('admins').delete().eq('user_id', id)); return; }
      // Si ya es administrador no se toca la fila: ahí está el WhatsApp con que lo reconoce el asistente
      const ya = chk(await sb.from('admins').select('user_id').eq('user_id', id));
      if (!ya?.length) chk(await sb.from('admins').insert({ user_id: id }));
    };

    if (accion === 'listar') {
      const usuarios: any[] = [];
      for (let page = 1; ; page++) {
        const d = chk(await sb.auth.admin.listUsers({ page, perPage: 1000 }));
        usuarios.push(...(d?.users || []));
        if (!d?.users || d.users.length < 1000) break;
      }
      const ms = chk(await sb.from('mesas_miembros').select('user_id,mesa_id,rol,comite,persona_id')) || [];
      const ads = new Set((chk(await sb.from('admins').select('user_id')) || []).map((a: any) => a.user_id));
      return ok({
        usuarios: usuarios.map(x => ({
          id: x.id, email: x.email || null, telefono: x.phone ? '+' + String(x.phone).replace(/^\+/, '') : null,
          nombre: x.user_metadata?.nombre || '', cambiar_clave: !!x.user_metadata?.cambiar_clave,
          activo: !x.banned_until || new Date(x.banned_until) < new Date(), ultimo_ingreso: x.last_sign_in_at || null,
          admin: ads.has(x.id), miembros: ms.filter((m: any) => m.user_id === x.id).map(({ user_id, ...m }: any) => m),
        })).sort((a, b) => (a.nombre || a.email || '').localeCompare(b.nombre || b.email || '')),
      });
    }

    if (accion === 'crear') {
      const email = cuerpo.email ? String(cuerpo.email).trim().toLowerCase() : null;
      const telefono = telefonoE164(cuerpo.telefono);
      if (!email && !telefono) bad('Escribe un correo o un celular');
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) bad('Correo no válido');
      const nombre = String(cuerpo.nombre || '').trim();
      if (!nombre) bad('Escribe el nombre');
      const miembros = validarMiembros(cuerpo.miembros);
      const clave = cuerpo.clave ? String(cuerpo.clave) : claveTemporal(deps.azar);
      if (clave.length < 8) bad('La clave debe tener al menos 8 caracteres');
      const d = chk(await sb.auth.admin.createUser({
        email: email || undefined, phone: telefono || undefined, password: clave,
        email_confirm: !!email, phone_confirm: !!telefono,
        user_metadata: { nombre, cambiar_clave: true },
      }));
      const id = d.user.id;
      await ponerMiembros(id, miembros);
      if (cuerpo.admin) await ponerAdmin(id, true);
      return ok({ id, clave_temporal: clave });
    }

    const id = String(cuerpo?.id || '');
    if (!id) bad('Falta el usuario');

    if (accion === 'actualizar') {
      const cambios: Record<string, unknown> = {};
      if ('email' in cuerpo) { cambios.email = cuerpo.email ? String(cuerpo.email).trim().toLowerCase() : undefined; cambios.email_confirm = true; }
      if ('telefono' in cuerpo) { cambios.phone = telefonoE164(cuerpo.telefono) || undefined; cambios.phone_confirm = true; }
      if ('nombre' in cuerpo) {
        const actual = chk(await sb.auth.admin.getUserById(id));
        cambios.user_metadata = { ...(actual?.user?.user_metadata || {}), nombre: String(cuerpo.nombre || '').trim() };
      }
      if (Object.keys(cambios).length) chk(await sb.auth.admin.updateUserById(id, cambios));
      if ('miembros' in cuerpo) await ponerMiembros(id, validarMiembros(cuerpo.miembros));
      if ('admin' in cuerpo) await ponerAdmin(id, !!cuerpo.admin);
      return ok({ id });
    }

    if (accion === 'restablecer_clave') {
      const clave = claveTemporal(deps.azar);
      const actual = chk(await sb.auth.admin.getUserById(id));
      chk(await sb.auth.admin.updateUserById(id, { password: clave, user_metadata: { ...(actual?.user?.user_metadata || {}), cambiar_clave: true } }));
      return ok({ id, clave_temporal: clave });
    }

    if (accion === 'desactivar' || accion === 'activar') {
      if (id === yo) bad('No puedes desactivarte a ti mismo');
      chk(await sb.auth.admin.updateUserById(id, { ban_duration: accion === 'desactivar' ? '876000h' : 'none' }));
      return ok({ id, activo: accion === 'activar' });
    }

    bad('Acción no válida');
  } catch (e: any) {
    if (e instanceof ErrorUsuario) return { status: e.status, body: { error: e.message } };
    console.error(e);
    return { status: 500, body: { error: 'Error interno' } };
  }
}
