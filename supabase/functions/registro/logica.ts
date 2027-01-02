// Registro por invitación: la lógica sin Supabase, para probarla en Node (pruebas/registro-funcion.mjs).
// La Edge Function index.ts le pasa las dependencias reales (Auth y RPC con el rol de servicio).

export type Entrada = {
  token?: string; nombre?: string; apellido?: string; telefono?: string; correo?: string; clave?: string;
  comite?: string; ciudades?: string[] | string;
  foto?: string; edificacion?: string;                               // solo Diamante Royal: foto (data:image/...;base64) y edificación
};
export type Deps = {
  ver(token: string): Promise<any>;                                  // invitacion_ver
  usuarioPorCorreo(correo: string): Promise<string | null>;          // usuario_por_correo
  claveValida(correo: string, clave: string): Promise<boolean>;      // inicio de sesión de prueba con la clave pública
  crearUsuario(correo: string, clave: string, meta: Record<string, string>): Promise<string>;
  borrarUsuario(id: string): Promise<void>;
  aplicar(a: Record<string, unknown>): Promise<any>;                 // registro_aplicar
  numeroAsistente(): Promise<string>;                                // ajustes.entrada.wa_numero
  guardarPerfil?(codigo: string, p: { bytes: Uint8Array; mime: string; edificacion: string; user: string }): Promise<void>; // foto y edificación del Royal
};
export type Salida = { status: number; body: any };

const limpia = (t: unknown, n = 80) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
export const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const FOTO_MAX = 5 * 1024 * 1024;
// Cargos que suben foto para flyers y edificación al registrarse: todos son oradores posibles (los delegados no)
export const CON_PERFIL = ['royal', 'lider_zona', 'capitan_zona', 'capitan_apoyo', 'capitan_mesa', 'capitan_comite'];
export const pidePerfil = (inv: any) => CON_PERFIL.includes(inv?.rol);
const MIMES = ['image/jpeg', 'image/png', 'image/webp'];
export function fotoDe(d: unknown): { bytes: Uint8Array; mime: string } | null {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(String(d ?? ''));
  if (!m || !MIMES.includes(m[1])) return null;
  try {
    const bin = atob(m[2].replace(/\s/g, '')); const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.length ? { bytes, mime: m[1] } : null;
  } catch { return null; }
}
export const edificacionDe = (t: unknown) => String(t ?? '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 2000);

export function validar(e: Entrada, inv: any): string | null {
  if (!limpia(e.nombre)) return 'Escribe tu nombre.';
  if (!limpia(e.apellido)) return 'Escribe tu apellido.';
  const tel = String(e.telefono ?? '').replace(/\D/g, '');
  if (tel.length < 10 || tel.length > 15) return 'Escribe tu número de WhatsApp completo, por ejemplo 300 123 4567.';
  if (!CORREO.test(limpia(e.correo, 200))) return 'Escribe un correo válido.';
  if (String(e.clave ?? '').length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
  if (inv?.pide_comite && !(inv.comites || []).includes(e.comite)) return 'Escoge tu comité.';
  if (pidePerfil(inv)) {
    const f = fotoDe(e.foto);
    if (!f) return 'Sube tu foto para los flyers (JPG, PNG o WebP).';
    if (f.bytes.length > FOTO_MAX) return 'La foto pesa mucho: máximo 5 MB.';
    if (edificacionDe(e.edificacion).length < 20) return 'Escribe tu edificación (cómo quieres que te presenten).';
  }
  if (inv?.pide_ciudades && !(inv.ciudades || []).length && !ciudadesDe(e.ciudades).length) return 'Crea al menos una mesa: escribe su ciudad.';
  return null;
}

export function ciudadesDe(c: unknown): string[] {
  // Una ciudad por campo; si alguien escribe varias juntas, también se separan («St. Louis» no)
  const l = (Array.isArray(c) ? c : [c]).flatMap(x => String(x ?? '').split(/[,\n;/]+|(?<=\p{L}{4})\.(?:\s+|$)/u));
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
      p_zona: null, p_ciudades: inv.pide_ciudades ? ciudadesDe(e.ciudades) : null });
    let foto_ok: boolean | undefined;
    if (pidePerfil(inv) && d.guardarPerfil) {
      const f = fotoDe(e.foto)!;
      try { await d.guardarPerfil(r.codigo, { ...f, edificacion: edificacionDe(e.edificacion), user: id }); foto_ok = true; }
      catch (err) { console.error('registro foto', (err as any)?.message || err); foto_ok = false; }
    }
    const num = String(await d.numeroAsistente() || '').replace(/\D/g, '');
    const wa = num ? `https://wa.me/${num}?text=${encodeURIComponent('CONFIRMAR ' + r.codigo)}` : null;
    return { status: 200, body: { ok: true, codigo: r.codigo, rol_nombre: r.rol_nombre, mesa: r.mesa, comite: r.comite, pendiente: !!r.pendiente, aprueba: r.aprueba || null, wa, cuenta_nueva: nuevo, foto_ok } };
  } catch (err: any) {
    if (nuevo) await d.borrarUsuario(id).catch(() => { });
    const m = String(err?.message || '');
    return { status: 400, body: { error: m && !/violates|syntax|function|permission/i.test(m) ? m : 'No pudimos completar el registro. Intenta de nuevo.' } };
  }
}
