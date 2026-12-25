// Registro por invitación: la lógica sin Supabase, para probarla en Node (pruebas/registro-funcion.mjs).
// La Edge Function index.ts le pasa las dependencias reales (Auth y RPC con el rol de servicio).

export type Entrada = {
  token?: string; nombre?: string; apellido?: string; telefono?: string; correo?: string; clave?: string;
  comite?: string; zona?: string; ciudades?: string[] | string;
};
export type Deps = {
  ver(token: string): Promise<any>;                                  // invitacion_ver
  usuarioPorCorreo(correo: string): Promise<string | null>;          // usuario_por_correo
  claveValida(correo: string, clave: string): Promise<boolean>;      // inicio de sesión de prueba con la clave pública
  crearUsuario(correo: string, clave: string, meta: Record<string, string>): Promise<string>;
  borrarUsuario(id: string): Promise<void>;
  aplicar(a: Record<string, unknown>): Promise<any>;                 // registro_aplicar
  numeroAsistente(): Promise<string>;                                // ajustes.entrada.wa_numero
};
export type Salida = { status: number; body: any };

const limpia = (t: unknown, n = 80) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
export const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validar(e: Entrada, inv: any): string | null {
  if (!limpia(e.nombre)) return 'Escribe tu nombre.';
  if (!limpia(e.apellido)) return 'Escribe tu apellido.';
  const tel = String(e.telefono ?? '').replace(/\D/g, '');
  if (tel.length < 10 || tel.length > 15) return 'Escribe tu número de WhatsApp completo, por ejemplo 300 123 4567.';
  if (!CORREO.test(limpia(e.correo, 200))) return 'Escribe un correo válido.';
  if (String(e.clave ?? '').length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
  if (inv?.pide_comite && !(inv.comites || []).includes(e.comite)) return 'Escoge tu comité.';
  if (inv?.pide_zona) {
    if (!limpia(e.zona)) return 'Escribe el nombre de tu zona.';
    if (!ciudadesDe(e.ciudades).length) return 'Escribe al menos una ciudad de tu zona.';
  }
  return null;
}

export function ciudadesDe(c: unknown): string[] {
  const l = Array.isArray(c) ? c : String(c ?? '').split(/[,\n;]+/);
  const vistas = new Set<string>(); const r: string[] = [];
  for (const x of l) { const t = limpia(x, 40); const k = t.toLowerCase(); if (t && !vistas.has(k)) { vistas.add(k); r.push(t); } }
  return r.slice(0, 20);
}

export async function registrar(e: Entrada, d: Deps): Promise<Salida> {
  const token = limpia(e.token, 200);
  if (!token) return { status: 400, body: { error: 'Falta el link de invitación.' } };
  const inv = await d.ver(token);
  if (!inv?.ok) return { status: 400, body: { error: inv?.motivo || 'Este link no sirve.' } };
  const mal = validar(e, inv);
  if (mal) return { status: 400, body: { error: mal } };
  const correo = limpia(e.correo, 200).toLowerCase();
  const nombre = limpia(e.nombre) + ' ' + limpia(e.apellido);
  const telefono = String(e.telefono).replace(/\D/g, '');
  let id = await d.usuarioPorCorreo(correo); let nuevo = false;
  if (id) {
    if (!(await d.claveValida(correo, String(e.clave)))) {
      return { status: 409, body: { error: 'Ese correo ya tiene cuenta en Leadership. Escribe la contraseña de esa cuenta para sumarle este rol, o usa otro correo.', existe: true } };
    }
  } else {
    id = await d.crearUsuario(correo, String(e.clave), { nombre, telefono });
    nuevo = true;
  }
  try {
    const r = await d.aplicar({ p_token: token, p_user: id, p_nombre: nombre, p_telefono: telefono, p_comite: inv.pide_comite ? e.comite : null,
      p_zona: inv.pide_zona ? limpia(e.zona) : null, p_ciudades: inv.pide_zona ? ciudadesDe(e.ciudades) : null });
    const num = String(await d.numeroAsistente() || '').replace(/\D/g, '');
    const wa = num ? `https://wa.me/${num}?text=${encodeURIComponent('CONFIRMAR ' + r.codigo)}` : null;
    return { status: 200, body: { ok: true, codigo: r.codigo, rol_nombre: r.rol_nombre, mesa: r.mesa, comite: r.comite, wa, cuenta_nueva: nuevo } };
  } catch (err: any) {
    if (nuevo) await d.borrarUsuario(id).catch(() => { });
    const m = String(err?.message || '');
    return { status: 400, body: { error: m && !/violates|syntax|function|permission/i.test(m) ? m : 'No pudimos completar el registro. Intenta de nuevo.' } };
  }
}
