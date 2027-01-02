// Edge Function registro: crea la cuenta de quien abre un link de invitación (o le suma el rol si ya tiene cuenta)
// y aplica la invitación con registro_aplicar. La lógica está en logica.ts (pruebas/registro-funcion.mjs).
// Desplegar: supabase functions deploy registro --no-verify-jwt   (la llama la página /r/<token> con la clave pública)
import { createClient } from 'npm:@supabase/supabase-js@2.99.3';
import { registrar } from './logica.ts';

const env = (k: string) => Deno.env.get(k) || '';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, apikey, authorization', 'Content-Type': 'application/json' };
const J = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: CORS });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return J({}, 405);
  try {
    const opc = { auth: { persistSession: false, autoRefreshToken: false } };
    const sb = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), opc);
    const rpc = async (f: string, a: Record<string, unknown>) => { const r = await sb.rpc(f, a); if (r.error) throw r.error; return r.data; };
    const r = await registrar(await req.json(), {
      ver: t => rpc('invitacion_ver', { p_token: t }),
      usuarioPorCorreo: c => rpc('usuario_por_correo', { p_correo: c }),
      claveValida: async (c, k) => {
        const pub = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), opc);
        const { data, error } = await pub.auth.signInWithPassword({ email: c, password: k });
        if (!error && data?.session) await pub.auth.signOut({ scope: 'local' }).catch(() => { });
        return !error && !!data?.session;
      },
      crearUsuario: async (c, k, meta) => {
        const { data, error } = await sb.auth.admin.createUser({ email: c, password: k, email_confirm: true, user_metadata: meta });
        if (error || !data?.user) throw new Error(error?.message?.includes('already') ? 'Ese correo ya tiene cuenta en Leadership.' : 'No pudimos crear la cuenta. Intenta de nuevo.');
        return data.user.id;
      },
      borrarUsuario: async id => { await sb.auth.admin.deleteUser(id); },
      aplicar: a => rpc('registro_aplicar', a),
      guardarPerfil: async (codigo, p) => {
        const ext = p.mime === 'image/png' ? 'png' : p.mime === 'image/webp' ? 'webp' : 'jpg';
        const ruta = `royales/${codigo}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
        const up = await sb.storage.from('oradores').upload(ruta, p.bytes, { contentType: p.mime, upsert: false });
        if (up.error) throw up.error;
        const url = sb.storage.from('oradores').getPublicUrl(ruta).data.publicUrl;
        const u = await sb.from('registros').update({ foto: url, edificacion: p.edificacion }).eq('codigo', codigo);
        if (u.error) throw u.error;
        const pf = await sb.rpc('perfil_guardar', { p_user: p.user, p_foto: url, p_edificacion: p.edificacion });
        if (pf.error) throw pf.error;
      },
      numeroAsistente: async () => { const d = await sb.from('ajustes').select('valor').eq('clave', 'entrada').maybeSingle(); return d.data?.valor?.wa_numero || ''; },
    });
    return J(r.body, r.status);
  } catch (e) {
    console.error('registro', e);
    return J({ error: 'No pudimos completar el registro. Intenta de nuevo.' }, 500);
  }
});
