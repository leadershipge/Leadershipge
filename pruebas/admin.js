// Prueba de entrada, cuenta, acceso por rol, páginas públicas, copia pública y módulo #admin (supabase28 + admin28),
// con un Supabase falso en el navegador. No se conecta a nada real.
const L=require('./lib.js');(async()=>{const T=await L();const {p,ev,go,W,errs,check,step,shot}=T;
// Supabase falso: registra cada llamada y guarda publicos/ajustes en memoria
await ev(`window.FS=(()=>{const log=[];const tablas={publicos:new Map(),ajustes:new Map([['permisos',{}],['entrada',{}],['publico',{}]]),wa_envios:new Map([['m1',{msg_id:'m1',para:'573165055320',plantilla:'la_presupuesto_aprobar',estado:'read',error:null,actualizado:'2026-12-22T15:00:00Z'}],['m2',{msg_id:'m2',para:'573001112233',plantilla:'la_tarea_recordatorio',estado:'failed',error:'131047 Re-engagement message',actualizado:'2026-12-22T14:00:00Z'}]])};let rt=null;
 const q=t=>{const f=[];let op='select',val=null;const o={select(){return o},upsert(v){op='upsert';val=v;return o},update(v){op='update';val=v;return o},delete(){op='delete';return o},
  eq(c,v){f.push([c,v]);return o},order(){return o},range(){return o},limit(){return o},maybeSingle(){return o},
  then(res,rej){return Promise.resolve().then(()=>{log.push([t,op,val,f.slice()]);
   if(FS.niega&&FS.niega(t,op,val))return{data:null,error:{message:'RLS'}};
   const T=tablas[t]||new Map();const m=r=>f.every(([c,v])=>r[c]===v);
   if(t==='ajustes'&&op==='update'){const k=f[0][1];T.set(k,val.valor);return{data:[{clave:k}],error:null}}
   if(op==='upsert'){for(const r of [].concat(val))T.set(r.col+'|'+r.id,JSON.parse(JSON.stringify(r)));return{data:null,error:null}}
   if(op==='delete'){for(const [k,r] of [...T])if(m(r))T.delete(k);return{data:null,error:null}}
   return{data:[...T.values()].filter(m).map(r=>JSON.parse(JSON.stringify(r))),error:null}}).then(res,rej)}};return o};
 const fn=[];const usuarios=[{id:'u1',nombre:'Laura Cali',email:'laura@x.co',telefono:'+573001112233',activo:true,admin:false,cambiar_clave:true,miembros:[{mesa_id:'cali',rol:'capitan_comite',comite:'Oradores'}]}];
 return{log,tablas,fn,usuarios,from:q,rpc:async(n,a)=>{log.push(['rpc',n,a]);return{data:null,error:null}},
  channel(){const c={on(a,b,cb){rt=cb;return c},subscribe(){return c}};return c},push:x=>rt&&rt(x),
  functions:{invoke:async(n,{body})=>{fn.push(body);if(body.accion==='listar')return{data:{usuarios:FS.usuarios},error:null};
   if(body.accion==='crear'){if(body.email==='repetido@x.co')return{data:null,error:{context:{json:async()=>({error:'Ya existe un usuario con ese correo'})}}};
    FS.usuarios.push({id:'u9',nombre:body.nombre,email:body.email,telefono:body.telefono,activo:true,admin:!!body.admin,cambiar_clave:true,miembros:body.miembros});return{data:{id:'u9',clave_temporal:'Tmp7xQ2kLm9P'},error:null}}
   if(body.accion==='restablecer_clave')return{data:{id:body.id,clave_temporal:'Nva4kP9sWq2Z'},error:null};
   return{data:{id:body.id},error:null}}},
  auth:{calls:[],signInWithPassword:async a=>{FS.auth.calls.push(['clave',a]);return{error:a.password==='malaclave'?{message:'Invalid login credentials'}:null}},
   signInWithOtp:async a=>{FS.auth.calls.push(['otp',a]);return{error:null}},verifyOtp:async a=>{FS.auth.calls.push(['verify',a]);return{error:a.token==='000000'?{message:'expired'}:null}},
   resetPasswordForEmail:async (c,o)=>{FS.auth.calls.push(['reset',c]);return{error:null}},updateUser:async a=>{FS.auth.calls.push(['update',a]);return{error:null}},signOut:async()=>{FS.auth.calls.push(['salir'])}}}})()`);
const vis=s=>ev(`(()=>{const e=document.querySelector(${JSON.stringify(s)});return !!e&&!e.hidden&&!!e.offsetParent})()`);

step('Pantalla de entrada según los ajustes');
await ev(`LA.ajustes.entrada={correo_clave:true,correo_enlace:false,whatsapp:false,demo_sin_sesion:true};entrar28(FS,false)`);await W(100);
check(await vis('#sbEntrar #sbCor')&&!(await ev(`!!document.querySelector('#sbEntrar .sb-tabs')`)),'Solo correo y clave: un formulario, sin pestañas');
check(await ev(`!!document.querySelector('#sbEntrar .sb-x')`),'Con ejemplos permitidos se puede cerrar');
await shot('a_entrar');
await p.fill('#sbCor','laura@x.co');await p.fill('#sbCla','malaclave');await p.click('#sbEntrar [data-sbf=clave] .sb-b');await W(150);
check((await T.txt('#sbEntrar .sb-msg'))==='Correo o contraseña incorrectos.','Contraseña mala: «Correo o contraseña incorrectos.»',await T.txt('#sbEntrar .sb-msg'));
await p.fill('#sbCla','BuenaClave1');await p.click('#sbEntrar [data-sbf=clave] .sb-b');await W(150);
check(await ev(`FS.auth.calls.some(([k,a])=>k==='clave'&&a.email==='laura@x.co'&&a.password==='BuenaClave1')`),'Entra con correo y clave');
await p.fill('#sbCor','');await p.click('#sbEntrar [data-sb=olvide]');await W(100);
check(/Escribe tu correo/.test(await T.txt('#sbEntrar .sb-msg')),'«Olvidé mi clave» sin correo pide el correo');
await p.fill('#sbCor','laura@x.co');await p.click('#sbEntrar [data-sb=olvide]');await W(100);
check(await ev(`FS.auth.calls.some(([k,c])=>k==='reset'&&c==='laura@x.co')`)&&/te llegó un enlace/.test(await T.txt('#sbEntrar .sb-msg')),'«Olvidé mi clave» manda el enlace sin decir si el correo existe');
check(!(await ev(`!!document.querySelector('#sbEntrar [data-sb=olvide-wa]')`)),'Sin número del asistente, «Olvidé mi contraseña» es solo por correo');
await ev(`LA.ajustes.entrada={correo_clave:true,demo_sin_sesion:false,wa_numero:'+1 555 660 2644'};entrar28(FS,true)`);await W(80);
check(await ev(`(()=>{const a=document.querySelector('#sbEntrar a[data-sb=olvide-wa]');return !!a&&a.href==='https://wa.me/15556602644?text='+encodeURIComponent('Olvidé mi contraseña')&&a.target==='_blank'&&/noopener/.test(a.rel)})()`),'Con número del asistente, «Olvidé mi contraseña» abre el chat con el mensaje listo');
await p.fill('#sbCor','');await p.click('#sbEntrar [data-sb=olvide]');await W(100);
check(/o recibir el link en mi correo/.test(await T.txt('#sbEntrar .sb-msg')),'El correo queda como opción de respaldo',await T.txt('#sbEntrar .sb-msg'));
await ev(`LA.ajustes.entrada={correo_clave:true,correo_enlace:true,whatsapp:true,demo_sin_sesion:false};entrar28(FS,true)`);await W(100);
check((await ev(`document.querySelectorAll('#sbEntrar [data-sbt]').length`))===3,'Con las 3 formas activas, la persona escoge entre 3 pestañas');
check(!(await ev(`!!document.querySelector('#sbEntrar .sb-x')`)),'Si no se permiten ejemplos, la entrada no se puede cerrar');
check(await ev(`document.getElementById('sbEntrar').classList.contains('sb-solo')`),'Entrada obligatoria: fondo sólido, no se ven portales ni ejemplos detrás');
await p.click('#sbEntrar [data-sb=registro]');await W(80);
check(/por invitación/.test(await T.txt('#sbEntrar .sb-msg')),'«Registrarme» explica que el registro es por invitación del capitán');
await p.click('[data-sbt=wa]');await W(80);
check(await vis('#sbTel')&&!(await vis('#sbCor')),'Pestaña WhatsApp muestra el celular');
await shot('a_entrar_wa');
await p.fill('#sbTel','300 111 2233');await p.click('[data-sbf=wa] .sb-b');await W(150);
check(await ev(`FS.auth.calls.some(([k,a])=>k==='otp'&&a.phone==='+573001112233'&&a.options.shouldCreateUser===false)`),'Pide el código para +57 300… sin crear usuarios nuevos');
check(await vis('#sbCod'),'Aparece la casilla del código');
await p.fill('#sbCod','000000');await p.click('[data-sbf=wa] .sb-b');await W(150);
check(/incorrecto o vencido/.test(await T.txt('#sbEntrar .sb-msg')),'Código malo: mensaje claro');
await p.fill('#sbCod','482913');await p.click('[data-sbf=wa] .sb-b');await W(150);
check(await ev(`FS.auth.calls.some(([k,a])=>k==='verify'&&a.token==='482913'&&a.type==='sms')`),'Verifica el código');
await ev(`document.getElementById('sbEntrar').remove()`);

step('Primera entrada: cambiar la clave temporal');
await ev(`cambiarClave28(FS,true)`);await W(80);
check(!(await ev(`!!document.querySelector('#sbClave .sb-x')`)),'Obligatorio: no se puede cerrar');
check(await ev(`document.getElementById('sbClave').classList.contains('sb-solo')`),'Obligatorio: fondo sólido, no se ve la plataforma detrás');
await ev(`document.getElementById('sbClave').remove();cambiarClave28(FS,true,true)`);await W(60);
check(/contraseña nueva/i.test(await T.txt('#sbClave .sb-h'))&&await ev(`document.getElementById('sbClave').classList.contains('sb-solo')`),'Al llegar del enlace de recuperación: «Crea tu contraseña nueva», sin nada detrás');
await p.fill('#sbN1','ClaveNueva1');await p.fill('#sbN2','ClaveNueva2');await p.click('#sbClave .sb-b');await W(80);
check(/no son iguales/.test(await T.txt('#sbClave .sb-msg')),'Si no coinciden, lo dice');
await p.fill('#sbN2','ClaveNueva1');await p.click('#sbClave .sb-b');await W(150);
check(await ev(`FS.auth.calls.some(([k,a])=>k==='update'&&a.password==='ClaveNueva1'&&a.data.cambiar_clave===false)`)&&!(await ev(`!!document.getElementById('sbClave')`)),'Guarda la clave y quita la marca de clave temporal');

step('Cada persona entra directo a su portal');
await ev(`S.portal='';aplicarAcceso28({admin:false,miembros:[{mesa_id:'cali',rol:'capitan_comite',comite:'Oradores',persona_id:'p7'}]})`);
check(await ev(`S.portal==='cali'&&S.tipo==='capcom'&&S.com23==='Oradores'&&ls.get('la-yo-cali')==='p7'`),'Capitán de comité: su mesa, su comité y su persona');
await ev(`aplicarAcceso28({admin:false,miembros:[{mesa_id:'pereira',rol:'delegado',comite:'Logística'}]})`);
check(await ev(`S.portal==='pereira'&&S.tipo==='deleg'`),'Si el portal guardado no es suyo, lo cambia por el suyo');
await ev(`aplicarAcceso28({admin:false,miembros:[{mesa_id:'cali',rol:'delegado',comite:'Logística'},{mesa_id:'cali',rol:'capitan_mesa'}]})`);
check(await ev(`S.portal==='cali'&&S.tipo==='capmesa'`),'Con varios roles abre el más alto');
await ev(`S.portal='';aplicarAcceso28({admin:true,miembros:[]})`);
check(await ev(`S.portal==='central'`),'Admin o ROYAL: portal central');
await ev(`S.portal='';ls.set('la-portal','')`);

step('Páginas públicas desde un link de WhatsApp');
await ev(`FS.tablas.publicos.set('eventos|pv',{col:'eventos',id:'pv',mesa_id:'cali',data:{id:'pv',mesaId:'cali',nombre:'Academia Pública',tipo:'Academia',fecha:'2099-01-10',hora:'6:00 p. m.',lugar:'Salón Cali',direccion:'Calle 1',orador:'Orador Público',entradas:[{nombre:'General',precio:10000,personas:1}],moneda:'COP',estado:'APROBADO',_publico:true,_venta:true}});
 FS.tablas.publicos.set('eventos|pn',{col:'eventos',id:'pn',mesa_id:'cali',data:{id:'pn',mesaId:'cali',nombre:'Evento Sin Venta',fecha:'2099-01-11',estado:'APROBADO',_publico:true,_venta:false}});
 FS.tablas.publicos.set('mesas|cali',{col:'mesas',id:'cali',mesa_id:'cali',data:{id:'cali',nombre:'Mesa Cali',ciudad:'Cali',pais:'Colombia',_publico:true}});
 S.demo=false;S.db=dbPublico(FS);for(const c of COLS){S.R[c]=[];S.db.collection(c).onSnapshot(s=>{S.R[c]=docs(s);mix();render()},()=>{})}`);await W(300);
await go('cartelera');await W(300);
const cart=await T.txt();
check(cart.includes('Academia Pública'),'La Cartelera muestra el evento en venta',cart.slice(0,300));
check(!cart.includes('Evento Sin Venta'),'Un evento aprobado pero sin venta no sale en la Cartelera');
await shot('a_cartelera');
await go('pagina/pv');await W(300);const pag=await T.txt();
check(pag.includes('Academia Pública')&&pag.includes('Salón Cali')&&pag.includes('Orador Público'),'El link del evento abre su página con lugar y orador',pag.slice(0,300));
await shot('a_pagina');
await go('pagina/pn');await W(200);
check((await T.txt()).includes('aún no está disponible'),'El link de un evento sin venta dice que aún no está disponible');
await ev(`S.db.collection('encuestas').doc('enc1').set({eventoId:'pv',nota:5})`);
check(await ev(`FS.log.some(x=>x[0]==='rpc'&&x[1]==='publico_enviar'&&x[2].p_col==='encuestas'&&x[2].p_data.nota===5)`),'La encuesta se envía con publico_enviar');
const neg=await ev(`S.db.collection('eventos').doc('x').set({}).then(()=>'ok',e=>e.message)`);
check(/entrar/.test(neg),'Un visitante no puede escribir eventos',neg);
await ev(`FS.push({eventType:'INSERT',new:{col:'eventos',id:'pz',mesa_id:'cali',data:{id:'pz',mesaId:'cali',nombre:'Nuevo En Vivo',fecha:'2099-02-01',_publico:true,_venta:true}}})`);await go('cartelera');await W(200);
check((await T.txt()).includes('Nuevo En Vivo'),'Lo que se publica aparece en la Cartelera sin recargar');

step('Copia pública: el portal del miembro la mantiene');
await ev(`(()=>{FS.tablas.publicos.clear();FS.log.length=0;S.demo=true;mix();
 const e=D.eventos.find(e=>{try{return publicable(e)}catch(_){return false}});window.__base=e.id;
 const ne=Object.assign(JSON.parse(JSON.stringify(e)),{id:'real-ev',mesaId:'real-mesa',presupuesto:{total:999},telefonoCapitan:'3000000000'});
 const ts=D.tareas.filter(t=>t.eventoId===e.id).map((t,i)=>Object.assign({},t,{id:'rt'+i,eventoId:'real-ev',mesaId:'real-mesa'}));
 const borr=Object.assign({},ne,{id:'real-borr',estado:'BORRADOR'});
 S.R.eventos=[ne,borr];S.R.tareas=ts;S.R.mesas=[{id:'real-mesa',nombre:'Mesa Real',ciudad:'Cali',pais:'Colombia',telefono:'1'}];
 FS.tablas.publicos.set('eventos|viejo',{col:'eventos',id:'viejo',mesa_id:'real-mesa',data:{id:'viejo'}});
 S.db=dbSupabase(FS);S.loaded=true;mix();window.__pub=publicador28(FS);__pub()})()`);
await W(2600);
const pr=await ev(`JSON.stringify(FS.tablas.publicos.get('eventos|real-ev'))`);const pe=pr&&JSON.parse(pr);
check(pe&&pe.mesa_id==='real-mesa'&&pe.data._venta===true&&pe.data.nombre,'Publica el evento en venta con su mesa',pr);
check(pe&&!('presupuesto' in pe.data)&&!('telefonoCapitan' in pe.data),'La copia no lleva presupuesto ni teléfonos');
check(!(await ev(`FS.tablas.publicos.has('eventos|real-borr')`)),'Un borrador no se publica');
check(await ev(`FS.tablas.publicos.has('mesas|real-mesa')&&!('telefono' in FS.tablas.publicos.get('mesas|real-mesa').data)`),'Publica la mesa sin datos de contacto');
check(!(await ev(`FS.tablas.publicos.has('eventos|viejo')`)),'Quita la copia de un evento que ya no se publica');
const n1=await ev(`FS.log.filter(x=>x[0]==='publicos'&&x[1]==='upsert').length`);await ev('__pub()');await W(2600);
check((await ev(`FS.log.filter(x=>x[0]==='publicos'&&x[1]==='upsert').length`))===n1,'Si nada cambió, no vuelve a escribir');
await ev(`FS.niega=(t,op)=>t==='publicos'&&op==='upsert';S.R.eventos[0].nombre='Cambio sin permiso';__pub()`);await W(2600);
const n2=await ev(`FS.log.filter(x=>x[0]==='publicos'&&x[1]==='upsert').length`);await ev('__pub()');await W(2600);
check((await ev(`FS.log.filter(x=>x[0]==='publicos'&&x[1]==='upsert').length`))===n2,'Si la base lo rechaza (sin permiso), no insiste con lo mismo');
await ev(`FS.niega=null;S.db=null;S.R.eventos=[];S.R.tareas=[];S.R.mesas=[];mix()`);

step('Módulo de administración');
await ev(`LA.sb=FS;LA.user={id:'yo',email:'admin@x.co',user_metadata:{nombre:'Daniel'}};LA.acceso={admin:false,miembros:[]}`);
await go('admin');await W(200);
check((await T.txt('#sbAdmin')).includes('Solo para administradores'),'Sin rol de admin: «Solo para administradores»');
await go('');await ev(`LA.acceso={admin:true,miembros:[]};S.R.mesas=[{id:'cali',nombre:'Mesa Cali',ciudad:'Cali'},{id:'pereira',nombre:'Mesa Pereira',ciudad:'Pereira'}];S.R.personas=[{id:'p1',mesaId:'cali',nombre:'Laura Restrepo'}];
 LA.ajustes.permisos={oradores_crear:['royal','capitan_mesa','comite:Oradores'],oradores_editar:['royal'],oradores_borrar:['royal'],calificaciones_ver:['royal','capitan_mesa','comite:Oradores'],publicar_eventos:['royal','capitan_mesa']};
 LA.ajustes.entrada={correo_clave:true,correo_enlace:false,whatsapp:false,demo_sin_sesion:true,mostrar_demo:false};cuenta28(FS)`);
await p.click('#sbCuenta');await W(100);
check(await vis('#sbMenu a[href="#admin"]'),'El menú de cuenta del admin tiene «Administración»');
await p.click('#sbMenu a[href="#admin"]');await W(400);
check(await ev(`!!document.querySelector('#sbAdmin .sb-tabs a[href="/boletas#equipo"]')`),"Administración tiene la pestaña «Boletería»");
const lista=await T.txt('#sbAdmin');
check(lista.includes('Laura Cali')&&lista.includes('Mesa Cali · Capitán de comité · Oradores')&&lista.includes('Clave temporal'),'Lista de usuarios con mesa, rol, comité y estado',lista.slice(0,400));
await shot('a_admin_usuarios');
await p.fill('#admQ','pereira');await W(100);check((await T.txt('#sbAdmin')).includes('0 de 1'),'Buscar filtra (sin tildes ni mayúsculas)');await p.fill('#admQ','');
await p.click('[data-adm=nuevo]');await W(100);
await p.fill('#admN','Pedro Gómez');await p.fill('#admE','pedro@x.co');await p.fill('#admT','3005556677');
await p.selectOption('.sb-mrow[data-i="0"] [data-k=mesa_id]','cali');await W(100);
await p.selectOption('.sb-mrow[data-i="0"] [data-k=rol]','delegado');
await p.click('#admForm button.pri');await W(200);
check((await T.txt('#sbAdmin .sb-err')).includes('comité'),'Delegado sin comité: lo pide antes de enviar');
await p.selectOption('.sb-mrow[data-i="0"] [data-k=comite]','Logística');await p.selectOption('.sb-mrow[data-i="0"] [data-k=persona_id]','p1');
await p.click('[data-adm=agregarMesa]');await W(100);
check((await p.inputValue('#admN'))==='Pedro Gómez','Agregar otra mesa no borra lo escrito');
await p.selectOption('.sb-mrow[data-i="1"] [data-k=mesa_id]','pereira');await W(100);await p.selectOption('.sb-mrow[data-i="1"] [data-k=rol]','capitan_mesa');
await shot('a_admin_nuevo');
await p.click('#admForm button.pri');await W(400);
const cr=await ev(`JSON.stringify(FS.fn.find(x=>x.accion==='crear'))`);const c=JSON.parse(cr);
check(c.nombre==='Pedro Gómez'&&c.email==='pedro@x.co'&&c.miembros.length===2&&c.miembros[0].comite==='Logística'&&c.miembros[0].persona_id==='p1'&&c.miembros[1].rol==='capitan_mesa','Crea el usuario con sus 2 mesas, comité y persona',cr);
check((await T.txt('#sbAdmin .sb-clave')).includes('Tmp7xQ2kLm9P'),'Muestra la clave temporal una sola vez');
const wa=await ev(`document.querySelector('#sbAdmin .sb-clave a')?.href||''`);
check(wa.startsWith('https://wa.me/573005556677?text=')&&decodeURIComponent(wa).includes('Tmp7xQ2kLm9P'),'Botón para enviarle la clave por WhatsApp',wa.slice(0,80));
await shot('a_admin_clave');
await p.click('[data-adm=ocultarClave]');await W(100);
await p.click('[data-adm=nuevo]');await W(100);await p.fill('#admN','Otro');await p.fill('#admE','repetido@x.co');await p.click('#admForm button.pri');await W(300);
check((await T.txt('#sbAdmin .sb-err')).includes('Ya existe'),'Error del servidor se muestra tal cual («Ya existe…»)');
await p.click('[data-adm=cancelar]');await W(100);
await p.click('[data-adm=nuevaClave][data-id=u1]');await W(300);
check((await T.txt('#sbAdmin .sb-clave')).includes('Nva4kP9sWq2Z'),'«Nueva clave temporal» la muestra');
await p.click('[data-adm=ocultarClave]');await p.click('[data-adm=desactivar][data-id=u1]');await W(300);
check(await ev(`FS.fn.some(x=>x.accion==='desactivar'&&x.id==='u1')`),'Desactivar (con confirmación)');
await p.click('[data-adm=editar][data-id=u1]');await W(100);
check((await p.inputValue('#admN'))==='Laura Cali'&&(await p.inputValue('.sb-mrow[data-i="0"] [data-k=comite]'))==='Oradores','Editar trae los datos actuales');
await p.fill('#admN','Laura C. Restrepo');await p.click('#admForm button.pri');await W(300);
check(await ev(`FS.fn.some(x=>x.accion==='actualizar'&&x.id==='u1'&&x.nombre==='Laura C. Restrepo'&&x.miembros.length===1)`),'Guarda los cambios');

await p.click('[data-adm=tab][data-id=permisos]');await W(150);
check(await ev(`document.querySelector('[data-perm=oradores_crear][value="comite:Oradores"]').checked&&!document.querySelector('[data-perm=oradores_crear][value=delegado]').checked`),'Permisos muestran lo guardado');
await shot('a_admin_permisos');
await p.check('[data-perm=oradores_crear][value=delegado]');await p.check('[data-perm=oradores_editar][value=capitan_mesa]');await p.click('[data-adm=guardarPermisos]');await W(200);
const pm=JSON.parse(await ev(`JSON.stringify(FS.tablas.ajustes.get('permisos'))`));
check(pm.oradores_crear.includes('delegado')&&pm.oradores_editar.includes('capitan_mesa')&&pm.calificaciones_ver.length===3,'Guarda los permisos de oradores (y no toca los demás)',JSON.stringify(pm));

await p.click('[data-adm=tab][data-id=entrada]');await W(150);
await p.check('[data-aj=entrada][value=whatsapp]');await p.uncheck('[data-aj=entrada][value=demo_sin_sesion]');await p.click('[data-adm=guardarAjuste]');await W(200);
const en=JSON.parse(await ev(`JSON.stringify(FS.tablas.ajustes.get('entrada'))`));
check(en.whatsapp===true&&en.correo_clave===true&&en.demo_sin_sesion===false,'Activa WhatsApp y apaga los ejemplos sin sesión',JSON.stringify(en));
await shot('a_admin_entrada');
await p.uncheck('[data-aj=entrada][value=whatsapp]');await p.uncheck('[data-aj=entrada][value=correo_clave]');await p.click('[data-adm=guardarAjuste]');await W(200);
check((await T.txt('#sbAdmin .sb-err')).includes('al menos una'),'No deja apagar todas las formas de entrar');
await p.click('[data-adm=tab][data-id=publico]');await W(150);
await p.uncheck('[data-aj=publico][value=registro_orador]');await p.click('[data-adm=guardarAjuste]');await W(200);
check(await ev(`FS.tablas.ajustes.get('publico').registro_orador===false`),'Apaga el registro de oradores por link');
await p.click('[data-adm=tab][data-id=whatsapp]');await W(250);
check(await ev(`!document.getElementById('admWaOn').checked`)&&/Leído/.test(await T.txt('#sbAdmin'))&&/No llegó/.test(await T.txt('#sbAdmin'))&&/131047/.test(await T.txt('#sbAdmin')),'WhatsApp real: arranca apagado y muestra los últimos envíos con su estado y error');
await shot('a_admin_whatsapp');
await p.fill('#admWaNums','+57 316 505 5320\n300 111 2233, 12\n+57 316 505 5320');await ev(`window.confirm=()=>false`);await p.check('#admWaOn');await p.click('[data-adm=guardarWa]');await W(200);
check(await ev(`!(FS.tablas.ajustes.get('whatsapp')||{}).envio_real`),'Encender pide confirmación (si se cancela no cambia nada)');
await ev(`window.confirm=()=>true`);await p.click('[data-adm=guardarWa]');await W(200);
{const wa=JSON.parse(await ev(`JSON.stringify(FS.tablas.ajustes.get('whatsapp')||{})`));check(wa.envio_real===true&&(wa.solo_numeros||[]).join('|')==='+57 316 505 5320|300 111 2233','Enciende el envío real con los números del piloto (sin repetidos ni basura)',JSON.stringify(wa));}
await p.uncheck('#admWaOn');await p.click('[data-adm=guardarWa]');await W(200);
check(await ev(`FS.tablas.ajustes.get('whatsapp').envio_real===false`),'Apagarlo no pide confirmación');

step('Celular y escritorio');
await T.desk();await p.click('[data-adm=tab][data-id=usuarios]');await W(200);await shot('a_admin_desk');
check(await ev(`document.documentElement.scrollWidth<=innerWidth+1`),'Escritorio sin scroll horizontal');
await T.mobile();await W(200);
check(await ev(`document.getElementById('sbAdmin').scrollWidth<=innerWidth+1`),'Celular sin scroll horizontal');
{const chicos=await ev(`[...document.querySelectorAll('#sbAdmin button,#sbAdmin a.btn,#sbAdmin input,#sbAdmin select')].filter(e=>e.offsetParent&&e.type!=='checkbox'&&e.getBoundingClientRect().height<44).map(e=>e.outerHTML.slice(0,80)+' '+e.getBoundingClientRect().height).join(' | ')`);check(!chicos,'Botones y campos de 44 px o más',chicos)}
await go('');await W(150);
check(!(await ev(`!!document.getElementById('sbAdmin')`)),'Al salir de #admin se cierra el módulo');

step("Con sesión: sin restos del prototipo (rediseño fase 1)");
await ev(`S.demo=true;mix();LA.modo="miembro";LA.sb=FS;LA.acceso={admin:false,miembros:[{mesa_id:"demo-cal",rol:"capitan_mesa",persona_id:(S.personas.find(x=>x.mesaId==="demo-cal")||{}).id}]};S.portal="";aplicarAcceso28(LA.acceso)`);await go("yo");await W(200);
await ev(`A.mas()`);await W(200);
{const mas=await ev(`document.getElementById("mas")?.innerHTML||""`);
check(!/demoSim|data-a="demo"|salirPortal|noSoyYo|p23mfoot/.test(mas),"«Más» sin demostración, ejemplos ni cambiar de portal");
check(/data-a="clave29"/.test(mas)&&/data-a="salir29"/.test(mas),"«Más» tiene Cambiar contraseña y Salir");
check(!/href="#admin"/.test(mas),"Sin «Administración» para quien no es admin");
check(/href="\/boletas#equipo"/.test(mas),"El capitán de mesa tiene «Boletería» en «Más»")}
await ev(`cerrarMas18()`);await p.setViewportSize({width:1280,height:800});await go("yo");await W(200);
{const sf=await T.txt("#sfoot29");check(/Cambiar contraseña/.test(sf)&&/Salir/.test(sf)&&!/portal|ejemplo/i.test(sf),"Escritorio: el pie del menú dice Cambiar contraseña y Salir",sf)}
check(!(await ev(`!!document.querySelector("#app [data-a=demoSim],#app .dm21-cta")`)),"Sin botón de demostración en la pantalla");
await ev(`FS.auth.calls=[]`);await p.click("#sfoot29 [data-a=salir29]");await W(100);
check(await ev(`FS.auth.calls.some(([k])=>k==="salir")`),"Salir cierra la sesión");
await ev(`LA.acceso={admin:true,miembros:[]};S.portal="";aplicarAcceso28(LA.acceso)`);await go("interno");await W(250);
check(/Administración/.test(await T.txt("#sfoot29")),"El admin ve «Administración» en el menú");
check(/Boletería/.test(await T.txt("#sfoot29")),"El admin ve «Boletería» en el menú");
await ev(`LA.acceso={admin:false,miembros:[{mesa_id:"demo-cal",rol:"delegado",comite:"Logística"}]}`);check(!(await ev(`bol29()`)),"Un delegado de Logística no ve «Boletería»");await ev(`LA.acceso={admin:true,miembros:[]}`);
check(!(await ev(`!!document.querySelector("#app [data-a=demoSim],#app .dm21-cta,#app .r25demo")`)),"ROYAL sin «Simular un evento» ni aviso de ejemplos");
await ev(`render()`);await W(200);{const tx=await ev(`document.body.innerText`);check(!/Portal Administrativo ROYAL/.test(tx)&&/Administración/.test(tx),"El admin que no es Royal ve «Administración», no «ROYAL»",tx.slice(0,300));}
await ev(`LA.acceso={admin:true,miembros:[{mesa_id:"central",rol:"royal"}]}`);await go("mesas");await W(250);check(/Portal Administrativo ROYAL/.test(await T.txt("#app")),"Un Royal sigue viendo «ROYAL»");await ev(`LA.acceso={admin:true,miembros:[]}`);
await ev(`LA.modo="sin-sesion"`);await go("");await W(100);

step('Link de «Olvidé mi contraseña» por WhatsApp: abrir la página no gasta el token');
// Abre la copia de prueba como la abre el link, con supabase-js falso, y corre laDb() completo
const TK='a1b2c3d4'.repeat(7);const fsj=require('fs');const html=fsj.readFileSync(require('path').join(require('./preparar.js').SAL,'t.html'),'utf8');
const SBJS=`export const createClient=()=>{const C=window.__calls=[];let cb=()=>{};const q={select:()=>q,order:()=>q,then:r=>r({data:[{clave:'entrada',valor:{correo_clave:true,demo_sin_sesion:false}}],error:null})};
 return{from:()=>q,auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:f=>{cb=f},
  verifyOtp:async a=>{C.push(['verify',a]);if(window.__gastado)return{error:{status:403,message:'Email link is invalid or has expired'}};cb('PASSWORD_RECOVERY',{});return{error:null}},
  updateUser:async a=>{C.push(['update',a]);sessionStorage.setItem('calls',JSON.stringify(C));return{error:null}}}}}`;
const abre=async h=>{const q=await T.c.newPage();await q.route('**/*',r=>{const u=r.request().url();if(u.startsWith('http://portal.test/'))return r.fulfill({contentType:'text/html; charset=utf-8',body:html});
  if(/supabase-js/.test(u))return r.fulfill({contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:SBJS});return r.abort()});await q.goto('http://portal.test/'+h);await q.waitForSelector('.sb-capa',{timeout:8000}).catch(()=>{});await q.waitForTimeout(300);return q};
const tx=(q,s)=>q.evaluate(s=>document.querySelector(s)?.textContent||'',s);
{const q=await abre('#clave='+TK);
 check(/Crea tu contraseña nueva/.test(await tx(q,'#sbClave'))&&!(await q.$('#sbEntrar')),'El link abre «Crea tu contraseña nueva», no la entrada',await tx(q,'.sb-capa h2'));
 check(await q.evaluate(()=>(window.__calls||[]).length===0),'Abrir el link no gasta el token');
 if(await q.$('#sbN1')){await q.fill('#sbN1','ClaveNueva1');await q.fill('#sbN2','ClaveNueva1');await q.click('#sbClave .sb-b');await q.waitForTimeout(900)}
 const c=JSON.parse(await q.evaluate(()=>sessionStorage.getItem('calls')||'[]'));
 check(c.length===2&&c[0][0]==='verify'&&c[0][1].token_hash===TK&&c[0][1].type==='recovery'&&c[1][1].password==='ClaveNueva1','Al guardar, usa el token y pone la contraseña',JSON.stringify(c));
 check(!(await q.evaluate(()=>location.hash)),'El token no queda en la dirección');await q.close()}
{const q=await abre('#clave='+TK);await q.evaluate(()=>{window.__gastado=1});
 if(await q.$('#sbN1')){await q.fill('#sbN1','ClaveNueva1');await q.fill('#sbN2','ClaveNueva1');await q.click('#sbClave .sb-b');await q.waitForTimeout(400)}
 check(/ya se usó o venció/.test(await tx(q,'#sbEntrar .sb-msg')),'Link gastado: lo dice y deja pedir otro');await q.close()}
{const q=await abre('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid');
 check(/ya se usó o venció/.test(await tx(q,'#sbEntrar .sb-msg')),'Link viejo de Supabase con error: la entrada explica qué pasó',await tx(q,'#sbEntrar .sb-msg'));await q.close()}

check(errs.length===0,'Sin errores en la consola',errs.join(' | '));
const R=T.R.filter(r=>!r.note);console.log(`\nRESUMEN admin28: ${R.filter(r=>r.ok).length} PASS · ${R.filter(r=>!r.ok).length} FAIL`);
await T.b.close();process.exit(R.some(r=>!r.ok)?1:0)})();
