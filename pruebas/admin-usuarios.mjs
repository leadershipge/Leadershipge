// Prueba de la lógica de la función admin-usuarios con un Supabase falso (Node 22.6+ corre el .ts directo).
import { manejar, telefonoE164, claveTemporal } from '../supabase/functions/admin-usuarios/logica.ts';
const R = []; const check = (c, m, d) => { R.push(!!c); console.log((c ? 'PASS ' : 'FAIL ') + m + (!c && d != null ? '  :: ' + JSON.stringify(d).slice(0, 300) : '')); };

// Supabase falso: auth.admin + tablas admins y mesas_miembros
function falso() {
  const users = new Map(); const tablas = { admins: [], mesas_miembros: [] }; let n = 0;
  const tokens = { 'tok-admin': 'u-admin', 'tok-cap': 'u-cap' };
  users.set('u-admin', { id: 'u-admin', email: 'admin@x.co', user_metadata: { nombre: 'Admin' } });
  users.set('u-cap', { id: 'u-cap', email: 'cap@x.co', user_metadata: { nombre: 'Capitán' } });
  tablas.admins.push({ user_id: 'u-admin' });
  const q = t => { const f = []; let op = 'select', val; const o = {
    select() { return o }, insert(v) { op = 'insert'; val = v; return o }, delete() { op = 'delete'; return o }, eq(c, v) { f.push([c, v]); return o },
    then(res) { const m = r => f.every(([c, v]) => r[c] === v); let data = null;
      if (op === 'select') data = tablas[t].filter(m).map(r => ({ ...r }));
      if (op === 'insert') tablas[t].push(...[].concat(val).map(r => ({ ...r })));
      if (op === 'delete') tablas[t] = tablas[t].filter(r => !m(r));
      return Promise.resolve({ data, error: null }).then(res) } }; return o };
  return { users, tablas, sb: {
    from: q,
    auth: { getUser: async t => tokens[t] ? { data: { user: users.get(tokens[t]) }, error: null } : { data: null, error: { message: 'jwt' } },
      admin: {
        listUsers: async () => ({ data: { users: [...users.values()] }, error: null }),
        getUserById: async id => ({ data: { user: users.get(id) }, error: null }),
        createUser: async a => { if ([...users.values()].some(u => a.email && u.email === a.email)) return { data: null, error: { message: 'Ya existe un usuario con ese correo' } };
          const id = 'u' + (++n); users.set(id, { id, email: a.email, phone: a.phone && a.phone.slice(1), password: a.password, user_metadata: a.user_metadata }); return { data: { user: users.get(id) }, error: null } },
        updateUserById: async (id, a) => { const u = users.get(id); if (a.password) u.password = a.password; if (a.user_metadata) u.user_metadata = a.user_metadata;
          if (a.ban_duration) u.banned_until = a.ban_duration === 'none' ? null : '2999-01-01T00:00:00Z'; if (a.email) u.email = a.email; return { data: { user: u }, error: null } },
      } } } };
}

console.log('### Quién puede usarla');
let F = falso();
check((await manejar(null, { accion: 'listar' }, F)).status === 401, 'Sin sesión: 401');
check((await manejar('tok-malo', { accion: 'listar' }, F)).status === 401, 'Sesión falsa: 401');
check((await manejar('tok-cap', { accion: 'listar' }, F)).status === 403, 'Un capitán (no admin): 403');

console.log('### Crear usuario con clave temporal');
const c = await manejar('tok-admin', { accion: 'crear', nombre: 'Laura Cali', email: 'Laura@Correo.com', telefono: '300 123 4567',
  miembros: [{ mesa_id: 'cali', rol: 'capitan_comite', comite: 'Oradores', persona_id: 'p1' }] }, F);
check(c.status === 200 && c.body.clave_temporal?.length === 12, 'Crea el usuario y devuelve una clave temporal de 12', c.body);
const u = F.users.get(c.body.id);
check(u.email === 'laura@correo.com' && u.phone === '573001234567', 'Correo en minúsculas y celular +57', u);
check(u.user_metadata.cambiar_clave === true && u.password === c.body.clave_temporal, 'Queda marcado para cambiar la clave al entrar');
check(F.tablas.mesas_miembros.some(m => m.user_id === c.body.id && m.mesa_id === 'cali' && m.comite === 'Oradores' && m.persona_id === 'p1'), 'Queda en su mesa, rol y comité');
check((await manejar('tok-admin', { accion: 'crear', nombre: 'Otra', email: 'laura@correo.com' }, F)).body.error?.includes('Ya existe'), 'Correo repetido: error claro');
check((await manejar('tok-admin', { accion: 'crear', nombre: 'Sin datos' }, F)).status === 400, 'Sin correo ni celular: 400');
check((await manejar('tok-admin', { accion: 'crear', nombre: 'X', email: 'x@x.co', miembros: [{ mesa_id: 'cali', rol: 'delegado' }] }, F)).body.error?.includes('comité'), 'Delegado sin comité: error claro');
check((await manejar('tok-admin', { accion: 'crear', nombre: 'X', email: 'x@x.co', miembros: [{ mesa_id: 'cali', rol: 'jefe' }] }, F)).body.error?.includes('Rol'), 'Rol inventado: error');
const c2 = await manejar('tok-admin', { accion: 'crear', nombre: 'Dani', email: 'dani@x.co', clave: 'MiClave2026!', admin: true }, F);
check(c2.body.clave_temporal === 'MiClave2026!' && F.tablas.admins.some(a => a.user_id === c2.body.id), 'Admin puede poner la clave y crear otro admin');
F.tablas.admins.find(a => a.user_id === c2.body.id).telefono = '573000000077';
await manejar('tok-admin', { accion: 'actualizar', id: c2.body.id, admin: true, miembros: [{ mesa_id: 'cali', rol: 'capitan_mesa' }] }, F);
check(F.tablas.admins.filter(a => a.user_id === c2.body.id).length === 1 && F.tablas.admins.find(a => a.user_id === c2.body.id).telefono === '573000000077', 'Editar a un administrador conserva su WhatsApp y su permiso');

console.log('### Listar, cambiar roles, restablecer y desactivar');
const l = await manejar('tok-admin', { accion: 'listar' }, F);
const lau = l.body.usuarios.find(x => x.email === 'laura@correo.com');
check(lau && lau.nombre === 'Laura Cali' && lau.telefono === '+573001234567' && lau.miembros.length === 1 && lau.cambiar_clave && lau.activo, 'La lista trae nombre, celular, mesas y estado', lau);
check(!JSON.stringify(l.body).includes(c.body.clave_temporal), 'La lista nunca trae claves');
await manejar('tok-admin', { accion: 'actualizar', id: c.body.id, nombre: 'Laura R.', miembros: [{ mesa_id: 'cali', rol: 'capitan_mesa' }, { mesa_id: 'pereira', rol: 'delegado', comite: 'Logística' }] }, F);
check(F.tablas.mesas_miembros.filter(m => m.user_id === c.body.id).length === 2 && F.users.get(c.body.id).user_metadata.nombre === 'Laura R.' && F.users.get(c.body.id).user_metadata.cambiar_clave === true, 'Actualizar reemplaza las mesas y conserva el resto');
const r = await manejar('tok-admin', { accion: 'restablecer_clave', id: c.body.id }, F);
check(r.body.clave_temporal && F.users.get(c.body.id).password === r.body.clave_temporal && F.users.get(c.body.id).user_metadata.nombre === 'Laura R.', 'Restablecer da otra clave temporal sin borrar el nombre');
await manejar('tok-admin', { accion: 'desactivar', id: c.body.id }, F);
check(!(await manejar('tok-admin', { accion: 'listar' }, F)).body.usuarios.find(x => x.id === c.body.id).activo, 'Desactivar le quita la entrada');
await manejar('tok-admin', { accion: 'activar', id: c.body.id }, F);
check((await manejar('tok-admin', { accion: 'listar' }, F)).body.usuarios.find(x => x.id === c.body.id).activo, 'Activar se la devuelve');
check((await manejar('tok-admin', { accion: 'desactivar', id: 'u-admin' }, F)).status === 400, 'Un admin no puede desactivarse a sí mismo');
check((await manejar('tok-admin', { accion: 'actualizar', id: 'u-admin', admin: false }, F)).status === 400, 'Ni quitarse el rol de admin');
check((await manejar('tok-admin', { accion: 'borrar_todo' }, F)).status === 400, 'Acción desconocida: 400');

console.log('### Utilidades');
check(telefonoE164('+57 300-123-4567') === '+573001234567' && telefonoE164('573001234567') === '+573001234567', 'Celulares en varios formatos');
let err = ''; try { telefonoE164('123') } catch (e) { err = e.message } check(/no válido/.test(err), 'Celular corto: error');
check(!/[0O1lI]/.test(claveTemporal()) && claveTemporal() !== claveTemporal(), 'Claves temporales sin caracteres confusos y distintas cada vez');

const ok = R.filter(Boolean).length; console.log(`\nRESUMEN admin-usuarios: ${ok} PASS · ${R.length - ok} FAIL`); process.exit(ok === R.length ? 0 : 1);
