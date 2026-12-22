// ===== Módulo de administración (#admin) · solo para la tabla public.admins =====
// Usuarios (crear con clave temporal, mesas y roles, nueva clave, desactivar), permisos, formas de entrar y páginas públicas.
// Los usuarios se manejan con la función admin-usuarios (la llave de servicio nunca llega al navegador);
// los ajustes se guardan directo en public.ajustes (RLS: solo admins escriben).
const ADM28={tab:'usuarios',usuarios:null,q:'',err:'',ed:null,clave:null,ocupado:false};
const ACC28=[['oradores_crear','Agregar oradores al banco nacional'],['oradores_editar','Editar oradores del banco nacional'],['oradores_borrar','Borrar oradores del banco nacional'],['calificaciones_ver','Ver la calificación interna de oradores (A/B/C)'],['publicar_eventos','Publicar eventos en la Cartelera y los links']];
const ROLES28=[['royal','ROYAL'],['capitan_mesa','Capitán de mesa'],['capitan_comite','Capitán de comité'],['delegado','Delegado'],['orador','Orador']];
const COMITES28=['Oradores','Comunicaciones','Audiovisuales','Logística','Protocolo','Finanzas','Atención al orador'];
const ENT28=[['correo_clave','Correo y clave','La forma principal. Tú creas el usuario con una clave temporal y la persona escoge la suya al entrar.'],
 ['whatsapp','Código por WhatsApp','La persona escribe su celular y le llega un código de 6 dígitos. Necesita el número verificado en Meta, la plantilla aprobada y el hook activo (ver docs/admin28.md).'],
 ['correo_enlace','Enlace al correo','Le llega un enlace al correo y entra sin clave.'],
 ['demo_sin_sesion','Mostrar ejemplos a quien no ha entrado','Si lo apagas, la plataforma pide entrar antes de mostrar algo. Las páginas públicas siguen abiertas.'],
 ['mostrar_demo','Mostrar las mesas de ejemplo a quien ya entró','Sirve para capacitar. Apágalo en la operación real.']];
const PUBA28=[['cartelera','Cartelera de eventos','La lista de próximos eventos de todas las mesas.'],['pagina_evento','Página de cada evento','El link que se comparte por WhatsApp: fecha, lugar, orador y entradas.'],['encuesta','Encuesta al público','Se abre desde el día del evento.'],['registro_orador','Registro de oradores por link','Llegan al banco nacional marcados como pendientes de revisión.'],['asistente_publico','Asistente público','Responde dónde y cuándo hay eventos. No da datos personales.']];
const rolN28=r=>(ROLES28.find(x=>x[0]===r)||[r,r])[1];
const mesaN28=id=>id==='central'?'Leadership (todas)':((S.R.mesas||[]).find(m=>m.id===id)?.nombre||(S.R.mesas||[]).find(m=>m.id===id)?.ciudad||id);
async function admFn28(body){const {data,error}=await LA.sb.functions.invoke('admin-usuarios',{body});
 if(error){let m='No se pudo completar. Revisa tu conexión.';try{const j=await error.context.json();if(j&&j.error)m=j.error}catch(_){}throw new Error(m)}if(data&&data.error)throw new Error(data.error);return data}
async function admCargar28(){ADM28.err='';try{ADM28.usuarios=(await admFn28({accion:'listar'})).usuarios}catch(e){ADM28.err=e.message;ADM28.usuarios=ADM28.usuarios||[]}admRender28()}
async function admAjuste28(clave,valor){const r=await LA.sb.from('ajustes').update({valor}).eq('clave',clave).select('clave');
 if(r.error||!(r.data||[]).length)throw new Error('No se pudo guardar el ajuste.');LA.ajustes[clave]=valor}
// whatsapp-real: interruptor general, números del piloto y últimos envíos (tablas wa_envios / ajustes.whatsapp)
const WA28={envios:null,cargando:false};
async function admWaCargar28(){try{const r=await LA.sb.from('wa_envios').select('msg_id,para,plantilla,estado,error,actualizado').order('actualizado',{ascending:false}).limit(25);if(r.error)throw r.error;WA28.envios=r.data||[]}catch(e){WA28.envios=[];ADM28.err='No se pudo leer el registro de envíos de WhatsApp.'}admRender28()}
const numsWa28=t=>[...new Set(String(t||'').split(/[\n,;]+/).map(x=>x.trim()).filter(x=>x.replace(/\D/g,'').length>=8))];
function admWa28(){const A=LA.ajustes.whatsapp||{};if(WA28.envios===null&&!WA28.cargando){WA28.cargando=true;admWaCargar28().finally(()=>{WA28.cargando=false})}
 const est={enviando:'Enviando',enviado:'Enviado',sent:'Enviado',delivered:'Entregado',read:'Leído',error:'Error',failed:'No llegó'};
 const L=WA28.envios||[];
 return `<p class="sb-p">El asistente de WhatsApp de verdad. Apagado no procesa ni envía nada (el simulador #wa sigue igual). Antes de encenderlo: número verificado en Meta, plantillas aprobadas y secretos cargados en Supabase (ver docs/whatsapp-real.md).</p>
  <div class="sb-lista"><label class="card sb-sw"><input type="checkbox" role="switch" id="admWaOn" ${A.envio_real?'checked':''}><span><span class="sb-un">Envío real por WhatsApp</span><span class="sb-p sb-xs">Encendido: el asistente responde y los recordatorios salen de verdad, con horario de silencio y tope diario.</span></span></label></div>
  <label class="sb-l" for="admWaNums">Números del piloto (uno por línea)</label><textarea class="sb-in" id="admWaNums" rows="5" placeholder="+57 300 000 0000">${esc((A.solo_numeros||[]).join('\n'))}</textarea>
  <p class="sb-p sb-xs">Con números aquí, solo esas personas usan el asistente y solo a ellas les sale algo. Vacío: todas las personas registradas con celular.</p>
  <div class="sb-acc sb-fin"><button type="button" class="btn pri" data-adm="guardarWa">Guardar</button></div>
  <h3 class="sb-h3">Últimos envíos</h3>${WA28.envios===null?'<p class="sb-p">Cargando…</p>':L.length?`<div class="sb-lista">${L.map(x=>`<article class="card sb-u"><div class="sb-u1"><div><div class="sb-un">${esc(x.plantilla||'Mensaje normal')} · ${esc(x.para)}</div><div class="sb-p sb-xs">${esc(horaC(x.actualizado))} · ${esc(fdate(String(x.actualizado||'').slice(0,10)))}</div></div><div class="sb-chips"><span class="sb-chip${x.estado==='error'||x.estado==='failed'?' bad':''}">${esc(est[x.estado]||x.estado)}</span></div></div>${x.error?`<div class="sb-p sb-xs">${esc(x.error)}</div>`:''}</article>`).join('')}</div>`:'<p class="sb-p sb-xs">Todavía no ha salido nada por WhatsApp.</p>'}`}

function admUsuarios28(){
 if(ADM28.usuarios===null)return '<p class="sb-p">Cargando usuarios…</p>';
 const q=(ADM28.q||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
 const us=ADM28.usuarios.filter(u=>!q||[u.nombre,u.email,u.telefono,...u.miembros.map(m=>mesaN28(m.mesa_id))].join(' ').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().includes(q));
 const clave=ADM28.clave?`<section class="card sb-clave" role="status"><div class="eb g">Clave temporal de ${esc(ADM28.clave.nombre)}</div><div class="sb-clv">${esc(ADM28.clave.clave)}</div>
  <p class="sb-p sb-xs">Solo se muestra esta vez. Al entrar, la plataforma le pide escoger su propia clave.</p><div class="sb-acc"><button type="button" class="btn" data-adm="copiar">Copiar</button>${ADM28.clave.wa?`<a class="btn" target="_blank" rel="noopener" href="${esc(ADM28.clave.wa)}">Enviar por WhatsApp</a>`:''}<button type="button" class="btn gh" data-adm="ocultarClave">Listo</button></div></section>`:'';
 const form=ADM28.ed?admForm28():'';
 return clave+(form||`<div class="sb-bar"><input class="sb-in" id="admQ" type="search" placeholder="Buscar por nombre, correo o mesa" value="${esc(ADM28.q)}" aria-label="Buscar usuarios"><button type="button" class="btn pri" data-adm="nuevo">+ Nuevo usuario</button></div>
  <p class="sb-p sb-xs">${us.length} de ${ADM28.usuarios.length} usuarios</p><div class="sb-lista">${us.map(u=>`<article class="card sb-u"><div class="sb-u1"><div><div class="sb-un">${esc(u.nombre||u.email||u.telefono)}</div><div class="sb-p sb-xs">${esc([u.email,u.telefono].filter(Boolean).join(' · '))}</div></div>
   <div class="sb-chips">${u.admin?'<span class="sb-chip g">Admin</span>':''}${u.activo?'':'<span class="sb-chip bad">Desactivado</span>'}${u.cambiar_clave?'<span class="sb-chip">Clave temporal</span>':''}</div></div>
   <div class="sb-chips">${u.miembros.length?u.miembros.map(m=>`<span class="sb-chip">${esc(mesaN28(m.mesa_id))} · ${esc(rolN28(m.rol))}${m.comite?' · '+esc(m.comite):''}</span>`).join(''):'<span class="sb-p sb-xs">Sin mesa: entra pero no ve nada.</span>'}</div>
   <div class="sb-acc"><button type="button" class="btn s" data-adm="editar" data-id="${esc(u.id)}">Editar</button><button type="button" class="btn s" data-adm="nuevaClave" data-id="${esc(u.id)}">Nueva clave temporal</button><button type="button" class="btn s gh" data-adm="${u.activo?'desactivar':'activar'}" data-id="${esc(u.id)}">${u.activo?'Desactivar':'Activar'}</button></div></article>`).join('')||emptyBox('Sin resultados','Prueba con otro nombre o crea un usuario nuevo.','')}</div>`)}
function admForm28(){const e=ADM28.ed;const mesas=[{id:'central',nombre:'Leadership (todas las mesas)'},...(S.R.mesas||[]).filter(m=>!isDemo(m.id))];
 const op=(v,n,sel)=>`<option value="${esc(v)}" ${v===sel?'selected':''}>${esc(n)}</option>`;
 const fila=(m,i)=>{const ps=(S.R.personas||[]).filter(p=>p.mesaId===m.mesa_id);return `<div class="sb-mrow" data-i="${i}">
  <label class="sb-l">Mesa<select class="sb-in" data-k="mesa_id">${op('','Escoge…',m.mesa_id)}${mesas.map(x=>op(x.id,x.nombre||x.ciudad||x.id,m.mesa_id)).join('')}</select></label>
  <label class="sb-l">Rol<select class="sb-in" data-k="rol">${ROLES28.map(([v,n])=>op(v,n,m.rol)).join('')}</select></label>
  <label class="sb-l">Comité<select class="sb-in" data-k="comite">${op('','Ninguno',m.comite||'')}${COMITES28.map(c=>op(c,c,m.comite||'')).join('')}</select></label>
  <label class="sb-l">Es la persona<select class="sb-in" data-k="persona_id">${op('','Sin enlazar',m.persona_id||'')}${ps.map(p=>op(p.id,p.nombre,m.persona_id||'')).join('')}</select></label>
  <button type="button" class="btn s gh" data-adm="quitarMesa" data-i="${i}" aria-label="Quitar esta mesa">Quitar</button></div>`};
 return `<form class="card sb-form" id="admForm"><h2 class="sb-h">${e.id?'Editar usuario':'Nuevo usuario'}</h2>
  <label class="sb-l" for="admN">Nombre completo</label><input class="sb-in" id="admN" required value="${esc(e.nombre||'')}">
  <div class="sb-2"><div><label class="sb-l" for="admE">Correo</label><input class="sb-in" id="admE" type="email" value="${esc(e.email||'')}" autocomplete="off"></div>
  <div><label class="sb-l" for="admT">Celular (WhatsApp)</label><input class="sb-in" id="admT" type="tel" inputmode="tel" placeholder="+57 300 000 0000" value="${esc(e.telefono||'')}"></div></div>
  <p class="sb-p sb-xs">Con correo entra con correo y clave. Con celular puede entrar con código por WhatsApp cuando lo actives.</p>
  ${e.id?'':`<label class="sb-l" for="admC">Clave temporal (opcional)</label><input class="sb-in" id="admC" type="text" minlength="8" autocomplete="off" placeholder="Si la dejas vacía, se genera una"><p class="sb-p sb-xs">Al entrar la primera vez, la plataforma le pide cambiarla.</p>`}
  <label class="sb-chk"><input type="checkbox" id="admA" ${e.admin?'checked':''}> Administrador de la plataforma (ve todo y entra a este módulo)</label>
  <h3 class="sb-h3">Mesas y roles</h3><div id="admMs">${(e.miembros||[]).map(fila).join('')||'<p class="sb-p sb-xs">Sin mesa todavía.</p>'}</div>
  <button type="button" class="btn s" data-adm="agregarMesa">+ Agregar mesa</button>
  <div class="sb-acc sb-fin"><button type="button" class="btn gh" data-adm="cancelar">Cancelar</button><button class="btn pri" ${ADM28.ocupado?'disabled':''}>${ADM28.ocupado?'Guardando…':e.id?'Guardar cambios':'Crear usuario'}</button></div></form>`}
function admLeerForm28(){const f=document.getElementById('admForm');if(!f||!ADM28.ed)return;const v=id=>f.querySelector('#'+id)?.value??'';
 Object.assign(ADM28.ed,{nombre:v('admN'),email:v('admE'),telefono:v('admT'),clave:v('admC'),admin:!!f.querySelector('#admA')?.checked,
  miembros:[...f.querySelectorAll('.sb-mrow')].map(r=>{const o={};r.querySelectorAll('[data-k]').forEach(s=>o[s.dataset.k]=s.value||null);return o})})}
function admPermisos28(){const P=LA.ajustes.permisos||{};const cols=[...ROLES28.filter(([r])=>r!=='orador'),...COMITES28.map(c=>['comite:'+c,'Comité de '+c])];
 return `<p class="sb-p">Marca quién puede hacer cada cosa. El admin siempre puede todo. «Comité de…» incluye a cualquier rol de ese comité en su mesa.</p>
  <div class="sb-perm">${ACC28.map(([k,n])=>`<fieldset class="card sb-pf"><legend class="sb-un">${esc(n)}</legend><div class="sb-pg">${cols.map(([v,l])=>`<label class="sb-chk"><input type="checkbox" data-perm="${k}" value="${esc(v)}" ${(P[k]||[]).includes(v)?'checked':''}> ${esc(l)}</label>`).join('')}</div></fieldset>`).join('')}</div>
  <div class="sb-acc sb-fin"><button type="button" class="btn pri" data-adm="guardarPermisos">Guardar permisos</button></div>`}
function admInter28(lista,clave,tit){const A=LA.ajustes[clave]||{};
 return `<p class="sb-p">${tit}</p><div class="sb-lista">${lista.map(([k,n,d])=>`<label class="card sb-sw"><input type="checkbox" role="switch" data-aj="${clave}" value="${k}" ${A[k]?'checked':''}><span><span class="sb-un">${esc(n)}</span><span class="sb-p sb-xs">${esc(d)}</span></span></label>`).join('')}</div>
  <div class="sb-acc sb-fin"><button type="button" class="btn pri" data-adm="guardarAjuste" data-id="${clave}">Guardar</button></div>`}
function admRender28(){
 const abierto=location.hash==='#admin';let d=document.getElementById('sbAdmin');
 if(!abierto){if(d){d.remove();document.documentElement.classList.remove('sb-fija')}return}
 if(!d){d=document.createElement('div');d.id='sbAdmin';d.className='sb-adm';document.body.appendChild(d);document.documentElement.classList.add('sb-fija');admEventos28(d)}
 const top=`<header class="sb-admh"><div><div class="eb g">Administración</div><h1 class="sb-h1">Plataforma Leadership</h1></div><a class="btn" href="#">Volver a la plataforma</a></header>`;
 if(!LA.sb||!LA.user){d.innerHTML=top+`<div class="sb-admm">${emptyBox('Entra para administrar','La administración funciona en la plataforma publicada, con tu usuario de administrador.','<a class="btn pri" href="#entrar">Entrar</a>')}</div>`;return}
 if(!LA.acceso?.admin){d.innerHTML=top+`<div class="sb-admm">${emptyBox('Solo para administradores','Tu usuario no tiene permiso para entrar aquí.','')}</div>`;return}
 if(ADM28.tab==='usuarios'&&ADM28.usuarios===null&&!ADM28.cargando){ADM28.cargando=true;admCargar28().finally(()=>{ADM28.cargando=false})}
 const T=[['usuarios','Usuarios'],['permisos','Permisos'],['entrada','Formas de entrar'],['publico','Páginas públicas'],['whatsapp','WhatsApp']];
 const foco=document.activeElement?.id;const pos=foco==='admQ'?document.activeElement.selectionStart:null;
 d.innerHTML=top+`<nav class="sb-tabs" role="tablist">${T.map(([k,n])=>`<button type="button" role="tab" class="sb-tab" aria-selected="${ADM28.tab===k}" data-adm="tab" data-id="${k}">${n}</button>`).join('')}</nav>
  <div class="sb-admm">${ADM28.err?`<div class="sb-err" role="alert">${esc(ADM28.err)}</div>`:''}${ADM28.tab==='usuarios'?admUsuarios28():ADM28.tab==='permisos'?admPermisos28():ADM28.tab==='whatsapp'?admWa28():ADM28.tab==='entrada'?admInter28(ENT28,'entrada','Escoge cómo pueden entrar las personas. Puedes dejar varias: la persona escoge en la pantalla de entrada.'):admInter28(PUBA28,'publico','Lo que se puede abrir sin entrar, por ejemplo desde un link de WhatsApp. Solo se muestra lo publicado: nunca teléfonos, correos, finanzas ni tareas.')}</div>`;
 if(foco==='admQ'){const q=d.querySelector('#admQ');if(q){q.focus();try{q.setSelectionRange(pos,pos)}catch(_){}}}}
function admEventos28(d){
 d.addEventListener('input',ev=>{if(ev.target.id==='admQ'){ADM28.q=ev.target.value;admRender28()}});
 d.addEventListener('change',ev=>{if(ev.target.closest('.sb-mrow')&&ev.target.dataset.k==='mesa_id'){admLeerForm28();admRender28()}});
 d.addEventListener('submit',async ev=>{if(ev.target.id!=='admForm')return;ev.preventDefault();admLeerForm28();const e=ADM28.ed;
  const ms=(e.miembros||[]).filter(m=>m.mesa_id);if(ms.some(m=>(m.rol==='capitan_comite'||m.rol==='delegado')&&!m.comite)){ADM28.err='Escoge el comité para los capitanes de comité y los delegados.';admRender28();return}
  ADM28.ocupado=true;ADM28.err='';admRender28();
  try{const base={nombre:e.nombre,email:e.email||null,telefono:e.telefono||null,admin:e.admin,miembros:ms};
   if(e.id){await admFn28(Object.assign({accion:'actualizar',id:e.id},base));toast('Usuario actualizado')}
   else{const r=await admFn28(Object.assign({accion:'crear',clave:e.clave||undefined},base));ADM28.clave=admClave28(e.nombre,e.telefono,e.email,r.clave_temporal)}
   ADM28.ed=null;await admCargar28()}catch(x){ADM28.err=x.message}ADM28.ocupado=false;admRender28();d.scrollTo(0,0)});
 d.addEventListener('click',async ev=>{const b=ev.target.closest('[data-adm]');if(!b)return;const a=b.dataset.adm,id=b.dataset.id;
  const u=id&&(ADM28.usuarios||[]).find(x=>x.id===id);
  if(a==='tab'){ADM28.tab=id;ADM28.err='';ADM28.ed=null;WA28.envios=null;admRender28();return}
  if(a==='nuevo'){ADM28.ed={miembros:[{mesa_id:'',rol:'capitan_mesa'}]};ADM28.clave=null;admRender28();return}
  if(a==='editar'){ADM28.ed=JSON.parse(JSON.stringify(u));ADM28.clave=null;admRender28();return}
  if(a==='cancelar'){ADM28.ed=null;ADM28.err='';admRender28();return}
  if(a==='agregarMesa'){admLeerForm28();ADM28.ed.miembros.push({mesa_id:'',rol:'delegado'});admRender28();return}
  if(a==='quitarMesa'){admLeerForm28();ADM28.ed.miembros.splice(+b.dataset.i,1);admRender28();return}
  if(a==='ocultarClave'){ADM28.clave=null;admRender28();return}
  if(a==='copiar'){try{await navigator.clipboard.writeText(ADM28.clave.clave);toast('Clave copiada')}catch(_){toast('Cópiala a mano')}return}
  const conf=(t)=>confirm(t);
  try{
   if(a==='nuevaClave'){if(!conf('¿Darle una clave temporal nueva a '+(u.nombre||u.email)+'? La que tiene deja de servir.'))return;const r=await admFn28({accion:'restablecer_clave',id});ADM28.clave=admClave28(u.nombre,u.telefono,u.email,r.clave_temporal);await admCargar28();return}
   if(a==='desactivar'){if(!conf('¿Desactivar a '+(u.nombre||u.email)+'? No podrá entrar hasta que lo actives.'))return;await admFn28({accion:'desactivar',id});toast('Usuario desactivado');await admCargar28();return}
   if(a==='activar'){await admFn28({accion:'activar',id});toast('Usuario activado');await admCargar28();return}
   if(a==='guardarWa'){const A=LA.ajustes.whatsapp||{};const on=!!d.querySelector('#admWaOn')?.checked;const nums=numsWa28(d.querySelector('#admWaNums')?.value);
    if(on&&!A.envio_real&&!conf('¿Encender el envío real por WhatsApp? Desde ahora el asistente responde y los recordatorios salen de verdad a '+(nums.length?pl(nums.length,'número del piloto','números del piloto'):'todas las personas registradas con celular')+'.'))return;
    await admAjuste28('whatsapp',Object.assign({},A,{envio_real:on,solo_numeros:nums}));ADM28.err='';toast(on?'WhatsApp real encendido':'Guardado');admRender28();return}
   if(a==='guardarPermisos'){const v={};for(const [k] of ACC28)v[k]=[...d.querySelectorAll(`[data-perm="${k}"]:checked`)].map(x=>x.value);await admAjuste28('permisos',Object.assign({},LA.ajustes.permisos,v));toast('Permisos guardados');return}
   if(a==='guardarAjuste'){const v=Object.assign({},LA.ajustes[id]);d.querySelectorAll(`[data-aj="${id}"]`).forEach(x=>v[x.value]=x.checked);
    if(id==='entrada'&&!v.correo_clave&&!v.whatsapp&&!v.correo_enlace){ADM28.err='Deja al menos una forma de entrar.';admRender28();return}
    await admAjuste28(id,v);ADM28.err='';toast('Guardado');admRender28();return}
  }catch(x){ADM28.err=x.message;admRender28()}})}
function admClave28(nombre,tel,email,clave){const t=String(tel||'').replace(/\D/g,'');const n=(nombre||'').split(' ')[0];
 const msg=`Hola ${n}. Ya tienes usuario en la plataforma de Leadership Las Américas.\nEntra en ${location.origin}/#entrar\nUsuario: ${email||tel}\nClave temporal: ${clave}\nAl entrar te pide escoger tu propia clave.`;
 return{nombre,clave,wa:t?'https://wa.me/'+(t.length===10?'57'+t:t)+'?text='+encodeURIComponent(msg):''}}
addEventListener('hashchange',admRender28);
// ===== fin módulo de administración =====
