// ===== Adaptador Supabase · imita la base del prototipo (collection/doc/onSnapshot/batch) sobre public.docs =====
// Se activa solo en la web publicada (no en file://), con clave pública configurada y con sesión iniciada.
// Si falta algo de eso, la plataforma sigue en modo demostración como antes.
// La clave "publishable/anon" es pública por diseño: lo que protege los datos es la seguridad por mesa (RLS).
const LA_SB={url:'https://rgcuaaxsmdiuuwjcfwjo.supabase.co',key:'',lib:'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.99.3/+esm'};
function dbSupabase(sb){
 const cache={},subs={},cargadas=new Set();
 const mapa=col=>cache[col]||(cache[col]=new Map());
 const snap=col=>({metadata:{fromCache:false},docs:[...mapa(col)].map(([id,r])=>({id,data:()=>r.data}))});
 const emit=col=>{for(const [cb] of subs[col]||[])try{cb(snap(col))}catch(e){console.error(e)}};
 // A qué mesa pertenece el documento: su mesaId; la mesa misma; la mesa de su evento; o global (null, p. ej. el banco de oradores)
 const mesaDe=(col,id,o,prev)=>{if(o&&o.mesaId)return String(o.mesaId);if(col==='mesas')return String(id);if(prev&&prev.mesa_id)return prev.mesa_id;const ev=o&&o.eventoId&&cache.eventos?.get(String(o.eventoId));return ev?ev.mesa_id:null};
 const fila=(col,id,data,prev)=>({col,id:String(id),mesa_id:mesaDe(col,id,data,prev),data,actualizado:new Date().toISOString()});
 const local=f=>mapa(f.col).set(f.id,{mesa_id:f.mesa_id,data:f.data});
 const ok=r=>{if(r.error)throw r.error;return r.data};
 const ref=(col,id)=>({col,id:String(id),
  set:async o=>{const f=fila(col,id,o,mapa(col).get(String(id)));ok(await sb.from('docs').upsert(f));local(f);emit(col)},
  update:async o=>{const k=String(id);let prev=mapa(col).get(k);
   if(!prev)prev=ok(await sb.from('docs').select('mesa_id,data').eq('col',col).eq('id',k).maybeSingle());
   if(!prev)throw new Error('No existe '+col+'/'+k);
   const f=fila(col,k,Object.assign({},prev.data,o),prev);ok(await sb.from('docs').update({mesa_id:f.mesa_id,data:f.data,actualizado:f.actualizado}).eq('col',col).eq('id',k));local(f);emit(col)},
  delete:async()=>{ok(await sb.from('docs').delete().eq('col',col).eq('id',String(id)));mapa(col).delete(String(id));emit(col)}});
 // Lee la colección completa en páginas de 1000 (RLS ya filtra lo que este usuario puede ver)
 const cargar=async col=>{const m=new Map();for(let i=0;;i+=1000){const d=ok(await sb.from('docs').select('id,mesa_id,data').eq('col',col).order('id').range(i,i+999));for(const r of d)m.set(r.id,{mesa_id:r.mesa_id,data:r.data});if(d.length<1000)break}cache[col]=m;cargadas.add(col);emit(col)};
 // Tiempo real: un solo canal para toda la tabla; al reconectar se recarga lo abierto para no perder cambios
 let conectado=false;
 sb.channel('docs').on('postgres_changes',{event:'*',schema:'public',table:'docs'},p=>{
  if(p.eventType==='DELETE'){const o=p.old||{};if(!o.col)return;mapa(o.col).delete(o.id);emit(o.col);return}
  const n=p.new;if(!n||!n.col)return;local({col:n.col,id:n.id,mesa_id:n.mesa_id,data:n.data});emit(n.col)
 }).subscribe(st=>{if(st!=='SUBSCRIBED')return;if(conectado)for(const c of cargadas)cargar(c).catch(()=>{});conectado=true});
 return{
  collection:col=>({doc:id=>ref(col,id),onSnapshot:(cb,err)=>{(subs[col]=subs[col]||[]).push([cb,err]);cargar(col).catch(e=>{console.error(e);if(err)err(e)});return()=>{subs[col]=subs[col].filter(x=>x[0]!==cb)}}}),
  batch:()=>{const ops=[];return{set:(r,o)=>{ops.push(fila(r.col,r.id,o,mapa(r.col).get(r.id)))},commit:async()=>{if(!ops.length)return;ok(await sb.from('docs').upsert(ops));ops.forEach(local);new Set(ops.map(f=>f.col)).forEach(emit)}}}
 };
}
// Entrada provisional por enlace al correo (mientras Hernán decide el login por WhatsApp). Se abre con #entrar.
function entrarSb(sb){
 let d=document.getElementById('sbEntrar');
 if(!d){d=document.createElement('dialog');d.id='sbEntrar';d.style.cssText='border:1px solid var(--b2);border-radius:14px;background:var(--s1);color:var(--t1);padding:20px;max-width:360px;width:calc(100% - 32px)';
  d.innerHTML='<form method="dialog" style="display:grid;gap:12px"><h2 style="font-size:20px;margin:0">Entrar</h2><p style="margin:0;color:var(--t2);font-size:14px">Escribe tu correo y te enviamos un enlace para entrar.</p><input type="email" required autocomplete="email" placeholder="tu@correo.com" style="height:44px;border-radius:10px;border:1px solid var(--b2);background:var(--s2);color:var(--t1);padding:0 12px;font-size:16px"><p class="sbMsg" style="margin:0;font-size:14px;color:var(--t2)"></p><div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn" value="no">Cerrar</button><button class="btn pri">Enviarme el enlace</button></div></form>';
  document.body.appendChild(d);const f=d.querySelector('form'),msg=d.querySelector('.sbMsg');
  f.querySelector('[value=no]').onclick=()=>{d.close();if(location.hash==='#entrar')location.hash=''};
  f.onsubmit=async ev=>{ev.preventDefault();const b=f.querySelector('.pri');b.disabled=true;msg.textContent='Enviando…';
   const {error}=await sb.auth.signInWithOtp({email:f.querySelector('input').value.trim(),options:{emailRedirectTo:location.origin+location.pathname,shouldCreateUser:false}});
   b.disabled=false;msg.textContent=error?'No pudimos enviar el enlace. Revisa el correo o pide acceso a tu capitán.':'Listo. Abre el enlace que te llegó al correo desde este mismo celular.'}}
 d.showModal()}
async function laDb(){
 if(!LA_SB.key||location.protocol==='file:')return null;
 const {createClient}=await import(LA_SB.lib);
 const sb=createClient(LA_SB.url,LA_SB.key);
 const abrir=()=>{if(location.hash==='#entrar')entrarSb(sb)};addEventListener('hashchange',abrir);abrir();
 const {data:{session}}=await sb.auth.getSession();
 sb.auth.onAuthStateChange((e,s)=>{if((e==='SIGNED_IN'&&!session)||e==='SIGNED_OUT')location.reload()});
 return session?dbSupabase(sb):null}
// ===== fin adaptador Supabase =====
