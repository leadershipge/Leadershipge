// Crea el primer administrador de la plataforma (o vuelve admin a alguien que ya existe) con una clave temporal.
// Se corre UNA vez desde un computador de confianza; la llave secreta solo vive en la variable de entorno.
//   PowerShell:  $env:SUPABASE_SERVICE_ROLE_KEY="..."; node supabase/crear-admin.mjs correo@dominio.com "Nombre Apellido"
// Al entrar, la plataforma le pide cambiar la clave. Después, los demás usuarios se crean desde #admin.
const URL = process.env.SUPABASE_URL || 'https://rgcuaaxsmdiuuwjcfwjo.supabase.co';
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const [email, nombre] = process.argv.slice(2);
if (!KEY) { console.error('Falta SUPABASE_SERVICE_ROLE_KEY en el entorno.'); process.exit(1); }
if (!email || !nombre) { console.error('Uso: node supabase/crear-admin.mjs correo@dominio.com "Nombre Apellido"'); process.exit(1); }
const h = { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' };
const abc = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
const clave = Array.from(crypto.getRandomValues(new Uint32Array(12)), n => abc[n % abc.length]).join('');

let r = await fetch(`${URL}/auth/v1/admin/users`, { method: 'POST', headers: h,
  body: JSON.stringify({ email: email.toLowerCase(), password: clave, email_confirm: true, user_metadata: { nombre, cambiar_clave: true } }) });
let u = await r.json();
let nueva = true;
if (!r.ok) {
  if (!/already|registered|exists/i.test(JSON.stringify(u))) { console.error('No se pudo crear:', u); process.exit(1); }
  // Ya existe: lo buscamos y le damos una clave temporal nueva
  nueva = false;
  const l = await (await fetch(`${URL}/auth/v1/admin/users?per_page=1000`, { headers: h })).json();
  u = (l.users || []).find(x => x.email === email.toLowerCase());
  if (!u) { console.error('El correo existe pero no lo encontré.'); process.exit(1); }
  r = await fetch(`${URL}/auth/v1/admin/users/${u.id}`, { method: 'PUT', headers: h,
    body: JSON.stringify({ password: clave, user_metadata: { ...(u.user_metadata || {}), nombre, cambiar_clave: true } }) });
  if (!r.ok) { console.error('No se pudo poner la clave:', await r.text()); process.exit(1); }
}
r = await fetch(`${URL}/rest/v1/admins?on_conflict=user_id`, { method: 'POST', headers: { ...h, Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ user_id: u.id }) });
if (!r.ok) { console.error('Usuario listo, pero no se pudo marcar como admin:', await r.text()); process.exit(1); }
console.log(`${nueva ? 'Administrador creado' : 'Usuario existente ahora es administrador'}: ${email}`);
console.log(`Clave temporal: ${clave}`);
console.log('Entra en https://app.leadershipamericas.com/#entrar — la plataforma te pide cambiarla.');
