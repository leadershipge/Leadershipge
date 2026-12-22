// ===== Adaptador Supabase · imita la base del prototipo (collection/doc/onSnapshot/batch) sobre public.docs =====
// Tres modos:
//  · miembro con sesión → dbSupabase: lee y escribe sus mesas (RLS) y mantiene la copia pública de sus eventos.
//  · visitante sin sesión en una página pública (link de WhatsApp) → dbPublico: solo la copia pública,
//    y solo puede enviar encuestas y registros de orador (función publico_enviar).
//  · sin clave, en file:// (pruebas) o sin sesión en el portal → modo demostración, como antes.
// La clave "publishable/anon" es pública por diseño: lo que protege los datos es la seguridad por mesa (RLS).
const LA_SB={url:'https://rgcuaaxsmdiuuwjcfwjo.supabase.co',key:'sb_publishable_3QBrvhY7J1zMp1XUhWqzjQ_PPINElA7',lib:'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.99.3/+esm'};
// Lo que se ve sin ajustes cargados (mismos valores por defecto que la migración 0004)
const LA={sb:null,modo:'',user:null,acceso:null,ajustes:{
 entrada:{correo_clave:true,correo_enlace:false,whatsapp:false,demo_sin_sesion:true,mostrar_demo:false},
 publico:{cartelera:true,pagina_evento:true,encuesta:true,registro_orador:true,asistente_publico:true},permisos:{}}};
// Campos que salen en la copia pública (el servidor vuelve a filtrar con la misma lista)
const PUB_EV28=['id','mesaId','nombre','tipo','fecha','hora','horaInicio','horaApertura','lugar','direccion','piso','lugarCiudad','formato','orador','oradorConfirmado','entradas','moneda','precio','modo','cupo','cupos','capacidad','estado','flyerPub'];
const PUB_EV_MIN28=['id','mesaId','nombre','tipo','fecha','estado'];
const PUB_MESA28=['id','nombre','ciudad','pais','moneda','intransferible','segmento','tipo'];
const elige28=(o,ks)=>{const r={};for(const k of ks)if(o[k]!==undefined)r[k]=o[k];return r};
const canon28=v=>Array.isArray(v)?'['+v.map(canon28).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon28(v[k])).join(',')+'}':JSON.stringify(v);

function dbSupabase(sb){
 const cache={},subs={},cargadas=new Set();
 const mapa=col=>cache[col]||(cache[col]=new Map());
 const snap=col=>({metadata:{fromCache:false},docs:[...mapa(col)].map(([id,r])=>({id,data:()=>r.data}))});
 const emit=col=>{for(const [cb] of subs[col]||[])try{cb(snap(col))}catch(e){console.error(e)}try{LA.alCambiar&&LA.alCambiar(col)}catch(e){console.error(e)}};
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

// Visitante sin sesión: solo la copia pública (eventos y mesas) y dos envíos permitidos
function dbPublico(sb){
 const cache={eventos:new Map(),mesas:new Map()},subs={};
 const snap=col=>({metadata:{fromCache:false},docs:[...(cache[col]||new Map())].map(([id,d])=>({id,data:()=>d}))});
 const emit=col=>{for(const cb of subs[col]||[])try{cb(snap(col))}catch(e){console.error(e)}};
 const ok=r=>{if(r.error)throw r.error;return r.data};
 const cargar=async col=>{if(!cache[col]){emit(col);return}const m=new Map();for(let i=0;;i+=1000){const d=ok(await sb.from('publicos').select('id,data').eq('col',col).order('id').range(i,i+999));for(const r of d)m.set(r.id,r.data);if(d.length<1000)break}cache[col]=m;emit(col)};
 sb.channel('publicos').on('postgres_changes',{event:'*',schema:'public',table:'publicos'},p=>{
  if(p.eventType==='DELETE'){const o=p.old||{};if(cache[o.col]){cache[o.col].delete(o.id);emit(o.col)}return}
  const n=p.new;if(n&&cache[n.col]){cache[n.col].set(n.id,n.data);emit(n.col)}}).subscribe();
 const no=()=>Promise.reject(new Error('Para esto necesitas entrar a la plataforma.'));
 const ref=(col,id)=>({col,id:String(id),
  set:async o=>{if(col!=='encuestas'&&col!=='oradores')return no();ok(await sb.rpc('publico_enviar',{p_col:col,p_id:String(id),p_data:o}))},
  update:no,delete:no});
 return{collection:col=>({doc:id=>ref(col,id),onSnapshot:(cb,err)=>{(subs[col]=subs[col]||[]).push(cb);cargar(col).catch(e=>{console.error(e);if(err)err(e)});return()=>{}}}),
  batch:()=>({set(){},commit:no})};
}

// Copia pública: cada miembro con sesión mantiene la de los eventos que puede ver (idempotente, solo escribe diferencias)
function publicador28(sb){
 let t=0,hay=null;const fallo=new Map();// lo que la base rechazó (p. ej. sin permiso) no se reintenta hasta que cambie
 const correr=async()=>{if(!S.loaded||!S.db)return;
  if(!hay){hay=new Map();const d=await sb.from('publicos').select('col,id,mesa_id,data');if(d.error){hay=null;return}for(const r of d.data)hay.set(r.col+'|'+r.id,r)}
  const quiero=new Map(),mesasCon=new Set();
  for(const e of S.R.eventos||[]){if(!e.mesaId||isDemo(e.id)||!aprobadoEv(e))continue;let v=false;try{v=publicable(e)}catch(_){}
   quiero.set('eventos|'+e.id,{col:'eventos',id:String(e.id),mesa_id:String(e.mesaId),data:Object.assign(elige28(e,v?PUB_EV28:PUB_EV_MIN28),{id:String(e.id),_publico:true,_venta:v})});mesasCon.add(String(e.mesaId))}
  for(const m of S.R.mesas||[])if(mesasCon.has(String(m.id)))quiero.set('mesas|'+m.id,{col:'mesas',id:String(m.id),mesa_id:String(m.id),data:Object.assign(elige28(m,PUB_MESA28),{id:String(m.id),_publico:true})});
  const veo=new Set((S.R.mesas||[]).map(m=>String(m.id)));
  const sube=[...quiero].filter(([k,f])=>(!hay.has(k)||canon28(hay.get(k).data)!==canon28(f.data))&&fallo.get(k)!==canon28(f.data)).map(([,f])=>f);
  const quita=[...hay].filter(([k,r])=>!quiero.has(k)&&veo.has(r.mesa_id)&&fallo.get(k)!=='borrar').map(([,r])=>r);
  for(const f of sube){const k=f.col+'|'+f.id;const r=await sb.from('publicos').upsert(f);if(r.error)fallo.set(k,canon28(f.data));else{hay.set(k,f);fallo.delete(k)}}
  for(const r of quita){const k=r.col+'|'+r.id;const x=await sb.from('publicos').delete().eq('col',r.col).eq('id',r.id);if(x.error)fallo.set(k,'borrar');else{hay.delete(k);fallo.delete(k)}}};
 return()=>{clearTimeout(t);t=setTimeout(()=>{correr().catch(e=>console.error(e))},2000)};
}

// Al entrar, cada persona va directo a su mesa, su rol y su comité (mesas_miembros)
function aplicarAcceso28(a){
 const ms=(a&&a.miembros)||[];const royal=!!(a&&a.admin)||ms.some(m=>m.rol==='royal');
 const vale=p=>p&&(royal||(p!=='central'&&ms.some(m=>m.mesa_id===p)));
 if(vale(S.portal))return;
 if(royal){S.portal='central';S.tipo='';ls.set('la-portal','central');ls.set('la-tipo23','');return}
 const orden=['capitan_mesa','capitan_comite','delegado','orador'];const m=ms.slice().sort((x,y)=>orden.indexOf(x.rol)-orden.indexOf(y.rol))[0];
 if(!m){S.portal='';ls.set('la-portal','');return}
 const t={capitan_mesa:'capmesa',capitan_comite:'capcom',delegado:'deleg'}[m.rol]||'';
 S.portal=m.mesa_id;ls.set('la-portal',m.mesa_id);S.tipo=t;ls.set('la-tipo23',t);
 if(m.comite){S.com23=m.comite;ls.set('la-com23',m.comite)}if(m.persona_id)ls.set('la-yo-'+m.mesa_id,m.persona_id)}

// ----- Pantallas de entrada y cuenta -----
const rutaPublica28=()=>{const h=(location.hash||'').slice(1).split('/')[0];return h==='cartelera'||PUB23.includes(h)};
function capa28(id,html,cerrable){let d=document.getElementById(id);if(d)d.remove();d=document.createElement('div');d.id=id;d.className='sb-capa';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
 d.innerHTML=`<div class="sb-caja">${cerrable?'<button type="button" class="sb-x" data-sb="cerrar" aria-label="Cerrar">×</button>':''}<div class="sb-marca"><img class="logo" alt="" src="data:image/jpeg;base64,LOGO_B64"><span>LEADERSHIP<br><em>LAS AMÉRICAS</em></span></div>${html}</div>`;
 document.body.appendChild(d);d.addEventListener('click',ev=>{if(ev.target.closest('[data-sb=cerrar]')){d.remove();if(location.hash==='#entrar')history.replaceState(null,'',location.pathname+location.search)}});return d}
function entrar28(sb,obligatoria){
 const E=LA.ajustes.entrada;const met=[E.correo_clave&&['clave','Correo y clave'],E.whatsapp&&['wa','Código por WhatsApp'],E.correo_enlace&&['enlace','Enlace al correo']].filter(Boolean);
 if(!met.length)met.push(['clave','Correo y clave']);
 const tabs=met.length>1?`<div class="sb-tabs" role="tablist">${met.map(([k,n],i)=>`<button type="button" role="tab" class="sb-tab" aria-selected="${i===0}" data-sbt="${k}">${n}</button>`).join('')}</div>`:'';
 const campo=(id,l,t,extra)=>`<label class="sb-l" for="${id}">${l}</label><input id="${id}" class="sb-in" type="${t}" ${extra||''}>`;
 const f={clave:`<form data-sbf="clave" class="sb-f">${campo('sbCor','Correo','email','required autocomplete="email"')}${campo('sbCla','Clave','password','required autocomplete="current-password" minlength="6"')}<button class="btn pri sb-b">Entrar</button><button type="button" class="sb-link" data-sb="olvide">Olvidé mi clave</button></form>`,
  wa:`<form data-sbf="wa" class="sb-f">${campo('sbTel','Tu WhatsApp','tel','required autocomplete="tel" inputmode="tel" placeholder="300 000 0000"')}<div class="sb-cod" hidden>${campo('sbCod','Código que te llegó','text','inputmode="numeric" autocomplete="one-time-code" maxlength="10"')}</div><button class="btn pri sb-b">Enviarme el código</button></form>`,
  enlace:`<form data-sbf="enlace" class="sb-f">${campo('sbCorE','Correo','email','required autocomplete="email"')}<button class="btn pri sb-b">Enviarme el enlace</button></form>`};
 const d=capa28('sbEntrar',`<h2 class="sb-h">Entrar</h2><p class="sb-p">Usa los datos que te dio la administración de Leadership.</p>${tabs}${met.map(([k],i)=>`<div data-sbp="${k}" ${i?'hidden':''}>${f[k]}</div>`).join('')}<p class="sb-msg" role="status" aria-live="polite"></p>${obligatoria?'':'<p class="sb-p sb-xs">Sin entrar puedes ver la plataforma con datos de ejemplo.</p>'}`,!obligatoria);
 const msg=t=>{d.querySelector('.sb-msg').textContent=t};
 d.addEventListener('click',async ev=>{const t=ev.target.closest('[data-sbt]');if(t){d.querySelectorAll('[data-sbt]').forEach(b=>b.setAttribute('aria-selected',b===t));d.querySelectorAll('[data-sbp]').forEach(p=>p.hidden=p.dataset.sbp!==t.dataset.sbt);msg('');return}
  if(ev.target.closest('[data-sb=olvide]')){const c=d.querySelector('#sbCor').value.trim();if(!c){msg('Escribe tu correo y vuelve a tocar «Olvidé mi clave».');return}
   const {error}=await sb.auth.resetPasswordForEmail(c,{redirectTo:location.origin+location.pathname});msg(error?'No pudimos enviar el correo. Intenta en un momento.':'Si ese correo está registrado, te llegó un enlace para poner una clave nueva.')}});
 d.addEventListener('submit',async ev=>{ev.preventDefault();const fm=ev.target;const b=fm.querySelector('.sb-b');const txt=b.textContent;b.disabled=true;b.textContent='Un momento…';msg('');
  try{const k=fm.dataset.sbf;
   if(k==='clave'){const {error}=await sb.auth.signInWithPassword({email:fm.querySelector('#sbCor').value.trim(),password:fm.querySelector('#sbCla').value});if(error)msg(/invalid/i.test(error.message)?'Correo o clave incorrectos.':'No pudimos entrar. Intenta de nuevo.');else msg('Entrando…')}
   if(k==='enlace'){const {error}=await sb.auth.signInWithOtp({email:fm.querySelector('#sbCorE').value.trim(),options:{emailRedirectTo:location.origin+location.pathname,shouldCreateUser:false}});msg(error?'No pudimos enviar el enlace. Revisa el correo o pídele acceso a tu capitán.':'Listo. Abre el enlace que te llegó al correo desde este mismo celular.')}
   if(k==='wa'){const tel=fm.querySelector('#sbTel').value.replace(/[^\d+]/g,'');const phone=tel.startsWith('+')?tel:(/^3\d{9}$/.test(tel)?'+57'+tel:'+'+tel);const cod=fm.querySelector('.sb-cod');
    if(cod.hidden){const {error}=await sb.auth.signInWithOtp({phone,options:{shouldCreateUser:false,channel:'sms'}});if(error){msg('No pudimos enviar el código. Revisa el número o entra con tu correo.')}else{cod.hidden=false;b.textContent='Entrar';fm.querySelector('#sbCod').focus();msg('Te enviamos un código por WhatsApp.');b.disabled=false;return}}
    else{const {error}=await sb.auth.verifyOtp({phone,token:fm.querySelector('#sbCod').value.trim(),type:'sms'});msg(error?'Código incorrecto o vencido.':'Entrando…');if(!error)return}}
  }catch(e){console.error(e);msg('No pudimos conectarnos. Revisa tu internet.')}
  b.disabled=false;b.textContent=txt});
 setTimeout(()=>d.querySelector('.sb-in')?.focus(),30)}
function cambiarClave28(sb,obligatoria){
 const d=capa28('sbClave',`<h2 class="sb-h">${obligatoria?'Crea tu clave':'Cambiar mi clave'}</h2><p class="sb-p">${obligatoria?'Es tu primera vez o te dieron una clave temporal. Escoge una clave tuya para seguir.':'Escribe tu clave nueva.'}</p>
  <form class="sb-f"><label class="sb-l" for="sbN1">Clave nueva</label><input id="sbN1" class="sb-in" type="password" required minlength="8" autocomplete="new-password"><label class="sb-l" for="sbN2">Repítela</label><input id="sbN2" class="sb-in" type="password" required minlength="8" autocomplete="new-password"><p class="sb-p sb-xs">Mínimo 8 caracteres.</p><button class="btn pri sb-b">Guardar mi clave</button></form><p class="sb-msg" role="status" aria-live="polite"></p>`,!obligatoria);
 d.addEventListener('submit',async ev=>{ev.preventDefault();const a=d.querySelector('#sbN1').value,b=d.querySelector('#sbN2').value;const m=d.querySelector('.sb-msg');
  if(a!==b){m.textContent='Las dos claves no son iguales.';return}if(a.length<8){m.textContent='Mínimo 8 caracteres.';return}
  const btn=d.querySelector('.sb-b');btn.disabled=true;const {error}=await sb.auth.updateUser({password:a,data:{cambiar_clave:false}});btn.disabled=false;
  if(error){m.textContent=/different|same/i.test(error.message)?'Usa una clave distinta a la temporal.':'No pudimos guardarla. Intenta de nuevo.';return}
  d.remove();toast('Clave guardada')});
 setTimeout(()=>d.querySelector('#sbN1')?.focus(),30)}
function cuenta28(sb){
 let b=document.getElementById('sbCuenta');if(!b){b=document.createElement('button');b.id='sbCuenta';b.type='button';document.body.appendChild(b)}
 const con=!!LA.user;const n=(LA.user?.user_metadata?.nombre||LA.user?.email||'').trim();
 b.className='sb-cuenta'+(con?' on':'');b.setAttribute('aria-label',con?'Mi cuenta':'Entrar');
 b.innerHTML=con?esc(n.split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase()||'Yo'):'Entrar';
 b.onclick=()=>{if(!con){entrar28(sb,false);return}
  const d=capa28('sbMenu',`<h2 class="sb-h">${esc(n||'Mi cuenta')}</h2><p class="sb-p">${esc(LA.user.email||LA.user.phone||'')}</p><div class="sb-f">${LA.acceso?.admin?'<a class="btn sb-b" href="#admin" data-sb="cerrar">Administración</a>':''}<button type="button" class="btn sb-b" data-sb="clave">Cambiar mi clave</button><button type="button" class="btn sb-b" data-sb="salir">Salir</button></div>`,true);
  d.addEventListener('click',async ev=>{if(ev.target.closest('[data-sb=clave]')){d.remove();cambiarClave28(sb,false)}if(ev.target.closest('[data-sb=salir]')){ls.set('la-portal','');ls.set('la-tipo23','');await sb.auth.signOut()}})}}

async function laDb(){
 if(!LA_SB.key||location.protocol==='file:')return null;
 const {createClient}=await import(LA_SB.lib);
 const sb=LA.sb=createClient(LA_SB.url,LA_SB.key);
 try{const r=await sb.from('ajustes').select('clave,valor');for(const x of r.data||[])LA.ajustes[x.clave]=Object.assign({},LA.ajustes[x.clave],x.valor)}catch(e){console.error(e)}
 const {data:{session}}=await sb.auth.getSession();LA.user=session?.user||null;
 sb.auth.onAuthStateChange((e,s)=>{if(e==='PASSWORD_RECOVERY'){cambiarClave28(sb,true);return}if((e==='SIGNED_IN'&&!LA.user)||e==='SIGNED_OUT')location.reload()});
 addEventListener('hashchange',()=>{if(location.hash==='#entrar'&&!LA.user)entrar28(sb,false)});
 const demo=v=>{S.demo=!!v;mix()};
 if(session){
  LA.modo='miembro';S.despachoServidor=true;try{const r=await sb.rpc('mi_acceso');LA.acceso=r.data||{admin:false,miembros:[]}}catch(e){LA.acceso={admin:false,miembros:[]}}
  aplicarAcceso28(LA.acceso);demo(LA.ajustes.entrada.mostrar_demo);cuenta28(sb);
  if(LA.user.user_metadata?.cambiar_clave)cambiarClave28(sb,true);
  if(!LA.acceso.admin&&!LA.acceso.miembros.length)toast('Tu usuario aún no tiene mesa. Pídele acceso a la administración.');
  const db=dbSupabase(sb);LA.alCambiar=publicador28(sb);setTimeout(admRender28);return db}
 if(rutaPublica28()){LA.modo='publico';demo(false);return dbPublico(sb)}
 LA.modo='sin-sesion';cuenta28(sb);setTimeout(admRender28);
 if(location.hash==='#entrar'||!LA.ajustes.entrada.demo_sin_sesion)entrar28(sb,!LA.ajustes.entrada.demo_sin_sesion);
 return null}
// ===== fin adaptador Supabase =====
