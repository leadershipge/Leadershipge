// Boletería (migraciones 0010 a 0012) en un Postgres real embebido: reglas de compra, reclamo, asignación, QR, puerta y permisos.
// Uso: node pruebas/boletas.mjs · Todos los nombres y pagos son inventados.
import {crearBase,U} from './boletas-base.mjs';
let ok=0,mal=0;const check=(c,m,d)=>{c?ok++:mal++;console.log((c?'PASS ':'FAIL ')+m+(!c&&d!=null?'  :: '+JSON.stringify(d).slice(0,300):''))};
const {db,rpc}=await crearBase();
const E='elite-2027',J=x=>JSON.stringify(x);
const co=t=>'c'+String(t).replace(/\D/g,'').slice(-10)+'@ejemplo.co';
const dat=(nombre,id,x={})=>({nombre,correo:id&&'p'+id+'@ejemplo.co',cargo:'Integrante',mesa:'A',ciudad:'Cali',rango:'Oro',linea:'Persona Ejemplo',autoriza:true,...x});
const ev=x=>({id:E,nombre:'Élite Immersion 2027',precio:60000,cupos:2000,llave:'@leadershipge',...x});
const pago=(id,pagador,monto,fecha,grupo=pagador)=>({id,pagador,monto,fecha,grupo});

console.log('### Todo nace apagado y nadie lee las tablas');
let r=await rpc(null,'bol_reclamar',{p_evento:E,p_nombre:'Rosa Prueba',p_monto:60000,p_fecha:'2026-12-18 10:00',p_correo:co('3005550100'),p_clave:'clave-100'});
check(/no está abierta/.test(r.error),'Reclamar está cerrado',r);
r=await rpc(null,'bol_pedir',{p_evento:E,p_nombre:'Rosa Prueba',p_correo:co('3005550100'),p_clave:'clave-100',p_cantidad:1});check(/no está abierta/.test(r.error),'Vender está cerrado',r);
for(const t of ['bol_eventos','bol_compras','bol_pagos','bol_cupos','bol_reclamos','bol_intentos','bol_puertas','bol_importados','bol_prerregistro','bol_cuentas','bol_sesiones','bol_registro','bol_fallas','bol_revisados','bol_mensajes','bol_claves'])for(const [u,q] of [[null,'anónimo'],[U.royal,'ROYAL']]){
 r=await rpc(u,null,null,`select * from ${t}`);check(r.fallo,`${t}: ${q} no puede leer la tabla directo`,r)}
for(const f of ['bol_equipo','bol_emitir'])for(const [u,q] of [[null,'anónimo'],[U.capCali,'capitán de Cali'],[U.nadie,'usuario sin mesa']]){r=await rpc(u,f,{p_evento:E});check(r.fallo,`${f}: ${q} no puede`,r)}
r=await rpc(U.capCali,'bol_cargar',{p_evento:E,p_pagos:[],p_asistentes:[]});check(r.fallo,'Capitán de una mesa no carga pagos del evento general',r);
r=await rpc(U.nadie,'bol_invitar',{p_compra:'00000000-0000-0000-0000-000000000000'});check(r.fallo,'Compra inexistente no da enlace',r);
r=await rpc(null,null,null,`select privado.bol_token()`);check(r.fallo,'Las ayudas internas no se pueden llamar',r);

console.log('\n### Eventos por mesa');
r=await rpc(U.capCali,'bol_evento_guardar',{p:{id:'academia-cali',nombre:'Academia Cali',precio:15000,cupos:2,mesa:'cali',venta:true,abierto:true}});check(r.fallo,'Un capitán de mesa no crea eventos de boletería (solo administración y ROYAL)',r);
r=await rpc(U.royal,'bol_evento_guardar',{p:{id:'academia-cali',nombre:'Academia Cali',precio:15000,cupos:2,mesa:'cali',venta:true,abierto:true}});check(r.ok,'ROYAL crea la boletería de la mesa de Cali',r);
r=await rpc(U.capCali,'bol_evento_guardar',{p:{id:'academia-cali',nombre:'Academia Cali',precio:15000,cupos:2,mesa:'cali',venta:true,abierto:true}});check(r.ok,'Y el capitán de Cali la maneja',r);
r=await rpc(U.capCali,'bol_evento_guardar',{p:{id:'otro',nombre:'Otro',precio:1,cupos:2,mesa:'pereira'}});check(r.fallo,'Y no la de Pereira',r);
r=await rpc(U.capPer,'bol_equipo',{p_evento:'academia-cali'});check(r.fallo,'Capitán de Pereira no ve la de Cali',r);
r=await rpc(U.logCali,'bol_equipo',{p_evento:'academia-cali'});check(r.fallo,'Delegado de Logística de Cali no la maneja',r);
r=await rpc(U.royal,'bol_mis_eventos',{});check(r.length===2,'ROYAL ve los dos eventos',r);
r=await rpc(U.capCali,'bol_mis_eventos',{});check(r.length===1&&r[0].id==='academia-cali','Capitán de Cali ve solo el suyo',r);
r=await rpc(null,'bol_pedir',{p_evento:'academia-cali',p_nombre:'Rosa Prueba',p_correo:co('3005550100'),p_clave:'clave-100',p_cantidad:3});check(/suficientes/.test(r.error),'No vende más que el cupo',r);

console.log('\n### Carga del archivo de control');
const bloque=Array.from({length:12},(_,i)=>pago('b'+i,'Grupo Numero'+i+' Vivo',60000,'2026-12-20 22:1'+(i%10)));
const pagos=[pago('p1','CAROLINA VEGA NUÑEZ',240000,'2026-12-18 18:42'),pago('p2','PEDRO LUNA SOTO',50000,'2026-12-17 12:11'),pago('p3','PEDRO LUNA SOTO',10000,'2026-12-17 14:00'),
 pago('p4','ELENA MORA PAZ',38000,'2026-12-17 08:00','JULIAN MESA RIOS'),pago('p5','JULIAN MESA RIOS',22000,'2026-12-19 09:00'),pago('p6','SARA GIL TORO',80000,'2026-12-19 15:00'),...bloque];
const asis=[{nombre:'Carolina Vega',pago:'p1',pagador:'CAROLINA VEGA NUÑEZ',ciudad:'Cali',linea:''},{nombre:'Sin Pago Conocido',pago:'zz',pagador:'NADIE',ciudad:''}];
r=await rpc(U.royal,'bol_cargar',{p_evento:E,p_pagos:pagos,p_asistentes:asis});
check(r.pagos===18&&r.cupos===4+1+1+1+12&&r.nombres===1&&r.sin_lugar.length===1,'Abonos se acumulan, el grupo suma y el sobrante no da cupo',r);
r=await rpc(U.royal,'bol_cargar',{p_evento:E,p_pagos:pagos,p_asistentes:asis});check(r.pagos===0&&r.cupos===0&&r.nombres===0,'Cargar otra vez no duplica nada',r);
r=await rpc(U.royal,'bol_cargar',{p_evento:E,p_pagos:[{...pagos[0],monto:300000}],p_asistentes:[]});check(r.distintos.length===1&&r.cupos===0,'Avisa si un pago ya cargado cambió de valor',r);
r=await rpc(U.royal,'bol_evento_guardar',{p:ev({precio:70000})});check(/Ya hay compras/.test(r.error),'No deja cambiar el precio con compras hechas',r);
r=await rpc(U.royal,'bol_evento_guardar',{p:ev({venta:true,abierto:true})});check(r.ok,'ROYAL abre venta y asignación',r);

console.log('\n### Reclamar un pago');
const recl=(n,m,f,c,x={})=>rpc(null,'bol_reclamar',{p_evento:E,p_nombre:n,p_monto:m,p_fecha:f,p_correo:co(c),p_clave:'clave-'+c.slice(-3),...x});
const f1=await recl('Carolina Vega',240000,'2026-12-18 12:00','3005550101'),f2=await recl('Persona Inventada',60000,'2026-12-18 12:00','3005550101');
check(f1.revision&&J(f1)===J(f2),'Si falla no dice qué dato falló ni si el pago existe',[f1,f2]);
r=await recl('Carolina',240000,'2026-12-18 18:42','3005550101');check(r.error,'Un solo nombre no basta',r);
r=await recl('carolina  vega nuñez',240000,'2026-12-18 18:40','300 555 0101');const T=r.token;check(T?.length===101,'Coincide sin tildes ni mayúsculas y entrega enlace',r);
r=await recl('Carolina Vega',240000,'2026-12-18 18:42','3005550999');check(r.revision,'El mismo pago no se reclama dos veces',r);
r=await recl('Elena Mora',38000,'2026-12-17 08:00','3005550102');check(r.revision,'Quien abonó a un grupo de otra persona pasa a revisión',r);
r=await recl('Grupo Numero3 Vivo',60000,'2026-12-20 22:13','3005550103');check(r.revision,'Pago hecho en la avalancha pide comprobante',r);
r=await recl('Grupo Numero3 Vivo',60000,'2026-12-20 22:13','3005550103',{p_comprobante:'data:text/html;base64,AAAA'});check(r.error,'El comprobante debe ser foto',r);
r=await recl('Grupo Numero3 Vivo',60000,'2026-12-20 22:13','3005550103',{p_comprobante:'data:image/jpeg;base64,AAAA'});const TR=r.token;check(TR,'Con foto queda en revisión',r);
r=await rpc(null,'bol_compra',{p_token:TR});check(r.estado==='verificando'&&r.cupos.length===1,'Con foto recibe de una vez sus cupos, en revisión',r);
const ra=await rpc(null,'bol_cupo_accion',{p_token:TR,p_n:1,p_accion:'escribir',p_datos:{nombre:'Grupo Numero Tres',correo:co('3005550103'),ciudad:'Cali',rango:'Oro',cargo:'No tengo mesa',linea:'Ana Royal',autoriza:true}});r=await rpc(null,'bol_compra',{p_token:TR});check(r.cupos[0].qr,'Y su QR sale de una vez',[ra,r.cupos]);
r=(await db.query(`select privado.bol_confirmada(compra_id) c from bol_reclamos where compra_id is not null`)).rows[0];check(r&&!r.c,'Ese QR no sirve en la puerta hasta que el equipo apruebe',r);
r=await recl('Nadie Pago Aun',120000,'2026-12-22 10:00','3005550106',{p_comprobante:'data:image/jpeg;base64,AAAA'});const TN=r.token;r=await rpc(null,'bol_compra',{p_token:TN});check(r.estado==='verificando'&&r.cupos.length===2,'Si el pago aún no está en el archivo, nace un pedido con 2 cupos pendientes',r);
await db.exec(`delete from bol_cupos where compra_id in (select id from bol_compras where grupo like 'YA PAGUE %'); delete from bol_compras where grupo like 'YA PAGUE %'`);
r=await rpc(U.royal,'bol_equipo',{p_evento:E});const caso=r.reclamos[0];check(caso?.sugerida&&!('comprobante'in caso),'El equipo ve el caso con el pago sugerido',caso);
r=await rpc(U.capCali,'bol_comprobante',{p_id:caso.id});check(r.fallo,'Capitán de otra mesa no ve el comprobante',r);
r=await rpc(U.royal,'bol_comprobante',{p_id:caso.id});check(/^data:image/.test(r),'ROYAL sí lo ve',r);
r=await rpc(U.capCali,'bol_resolver',{p_reclamo:caso.id,p_compra:caso.sugerida});check(r.fallo,'Capitán de otra mesa no lo aprueba',r);
r=await rpc(U.royal,'bol_resolver',{p_reclamo:caso.id,p_compra:caso.sugerida});check(r.ok,'ROYAL aprueba',r);
r=await rpc(null,'bol_compra',{p_token:TR});check(r.estado==='lista'&&r.cupos.length===1,'Y el mismo enlace del comprador ya funciona',r);
r=await rpc(U.royal,'bol_resolver',{p_reclamo:caso.id,p_compra:null});check(r.error,'Un caso resuelto no se vuelve a resolver',r);
for(let i=0;i<10;i++)await recl('Sara Gil',80000,'2026-12-01 0'+i+':00','3005550104');
r=await recl('Sara Gil',80000,'2026-12-19 15:00','3005550104');check(r.revision,'Tras 10 fallos con un nombre, ni el dato correcto entra sin revisión',r);
r=await recl('Gil Sara Sara',80000,'2026-12-19 15:00','3005550104');check(r.revision,'Y cambiar el orden o repetir palabras no reinicia la cuenta',r);
await db.exec(`insert into bol_intentos(origen,nombre) select privado.bol_huella('sin-origen'),'X' from generate_series(1,200)`);
r=await recl('Pedro Luna',50000,'2026-12-17 12:11','3005550105');check(/demasiados/.test(r.error),'Freno por origen',r);await db.exec('delete from bol_intentos');

console.log('\n### Repartir los cupos');
const cupo=(n,a,d,t=T)=>rpc(null,'bol_cupo_accion',{p_token:t,p_n:n,p_accion:a,p_datos:d??null});
r=await rpc(null,'bol_compra',{p_token:T});check(r.cupos.length===4&&r.cupos[0].nombre==='Carolina Vega'&&!r.cupos[0].listo,'Ve sus 4 cupos y el nombre que ya estaba',r);
check(!J(r).includes('documento'),'El panel del comprador no trae documentos',r);
r=await cupo(9,'enlace');check(r.error,'Cupo que no es suyo no existe',r);
const L=(await cupo(2,'enlace')).enlace;check(L?.length===64&&(await cupo(2,'enlace')).enlace===L,'El enlace del cupo se repite igual');
check((await rpc(null,'bol_cupo',{p_enlace:L})).invita==='CAROLINA VEGA NUÑEZ','El asistente ve quién lo invita');
const llenar=(l,d)=>rpc(null,'bol_llenar',{p_enlace:l,p_datos:d});
for(const [d,m] of [[dat('Ana','12345678'),'nombre incompleto'],[dat('Ana Ruiz','12345678',{correo:'ana@'}),'correo malo'],[dat('Ana Ruiz','12345678',{rango:'Rey'}),'rango inventado'],[dat('Ana Ruiz','12345678',{autoriza:false}),'sin autorización'],[dat('Ana Ruiz','12345678',{correo:''}),'sin correo'],[dat('Ana Ruiz','12345678',{linea:' '}),'sin línea de auspicio'],[dat('Ana Ruiz','12345678',{cargo:''}),'sin cargo'],[dat('Ana Ruiz','12345678',{mesa:''}),'con cargo y sin mesa']]){r=await llenar(L,d);check(r.error,'Rechaza '+m,r)}
r=await llenar(L,dat('Ana Ruiz','12345678'));check(r.ok,'El asistente llena sus datos',r);
r=await llenar(L,dat('Otra Persona','99999999'));check(r.error,'Y nadie los cambia con el mismo enlace',r);
r=await cupo(1,'escribir',dat('Carolina Vega','12345678'));check(/ya tiene una entrada/.test(r.error),'Un correo no tiene dos entradas',r);
r=await cupo(1,'escribir',dat('Carolina Vega','87654321'));check(r.ok,'El comprador escribe los suyos',r);
r=await cupo(2,'liberar');check(r.ok&&(await rpc(null,'bol_cupo',{p_enlace:L})).no_existe,'Al cambiar de persona el enlace viejo muere',r);
r=await rpc(U.royal,'bol_cargar',{p_evento:E,p_pagos:pagos,p_asistentes:asis});check(r.nombres===0,'Una carga posterior no revive nombres cambiados',r);
r=await cupo(2,'escribir',dat('Ana Ruiz','12345678'));check(r.ok,'El correo liberado se puede volver a usar',r);

console.log('\n### Venta en la página con la llave Bre-B');
r=await rpc(null,'bol_pedir',{p_evento:E,p_nombre:'Luis Campo',p_correo:co('3005550110'),p_clave:'clave-'+'3005550110'.slice(-3),p_cantidad:3});const P=r.token;check(P,'Hace el pedido',r);
r=await rpc(null,'bol_compra',{p_token:P});check(r.estado==='por_pagar'&&r.total===180000&&r.llave==='@leadershipge','Ve el valor exacto y la llave de siempre',r);
r=await rpc(null,'bol_pedir',{p_evento:E,p_nombre:'Luis Campo',p_correo:co('3005550110'),p_clave:'clave-'+'3005550110'.slice(-3),p_cantidad:21});check(r.error,'Máximo 20 por pedido',r);
const ahora=new Date(Date.now()-5*36e5+6e4).toISOString().slice(0,16).replace('T',' ');
r=await rpc(U.royal,'bol_cargar',{p_evento:E,p_pagos:[pago('n1','LUIS ALBERTO CAMPO RUIZ',180000,ahora)],p_asistentes:[]});check(r.unidos===1&&r.cupos===0,'El abono del banco se une solo al pedido',r);
r=await rpc(null,'bol_compra',{p_token:P});check(r.estado==='lista'&&r.cupos.length===3,'Y aparecen sus 3 cupos',r);
r=await rpc(null,'bol_pedir',{p_evento:E,p_nombre:'Marta Rey',p_correo:co('3005550111'),p_clave:'clave-'+'3005550111'.slice(-3),p_cantidad:1});const P2=r.token;
await rpc(U.royal,'bol_cargar',{p_evento:E,p_pagos:[pago('n2','EMPRESA DE MARTA',60000,ahora)],p_asistentes:[]});
r=await rpc(U.royal,'bol_equipo',{p_evento:E});const ped=r.compras.find(c=>c.titular==='Marta Rey');
let v=await rpc(U.royal,'bol_vincular',{p_evento:E,p_pago:'p1',p_pedido:ped.id});check(/en uso/.test(v.error),'Un pago ya usado no se pasa a otro pedido',v);
v=await rpc(U.royal,'bol_vincular',{p_evento:E,p_pago:'n2',p_pedido:ped.id});check(v.pagado,'Finanzas une a mano un pago de otro nombre',v);
r=await rpc(null,'bol_compra',{p_token:P2});check(r.estado==='lista'&&r.cupos.length===1,'Y el comprador recibe su cupo',r);
r=await rpc(U.royal,'bol_equipo',{p_evento:E});check(r.compras.reduce((a,c)=>a+c.cupos.length,0)===23,'Los cupos cuadran sin duplicarse',r.compras.map(c=>c.titular+c.cupos.length));
const ju=r.compras.find(c=>/PEDRO/.test(c.titular));v=await rpc(U.royal,'bol_invitar',{p_compra:ju.id});
check((await rpc(null,'bol_compra',{p_token:v.token})).estado==='no_existe','La invitación sola no abre la compra');
check((await rpc(null,'bol_invitacion',{p_token:v.token})).cupos===1,'La invitación dice de quién es y cuántos cupos tiene');
r=await rpc(null,'bol_crear_cuenta',{p_token:v.token,p_correo:co('3005550120'),p_clave:'123'});check(r.error,'Clave corta no sirve',r);
r=await rpc(null,'bol_crear_cuenta',{p_token:v.token,p_correo:co('3005550101'),p_clave:'clave-mala'});check(/ya tiene una cuenta/.test(r.error),'Una invitación no le quita la cuenta a otro correo',r);
r=await rpc(null,'bol_crear_cuenta',{p_token:v.token,p_correo:co('3005550120'),p_clave:'primera-clave'});check((await rpc(null,'bol_compra',{p_token:r.token})).cupos.length===1,'El comprador invitado crea su clave y ve sus cupos',r);const vieja=r.sesion;
r=await rpc(null,'bol_crear_cuenta',{p_token:v.token,p_correo:co('3005550120'),p_clave:'otra-clave'});check(r.error,'La invitación sirve una sola vez',r);
v=await rpc(U.royal,'bol_invitar',{p_compra:ju.id});r=await rpc(null,'bol_crear_cuenta',{p_token:v.token,p_correo:co('3005550120'),p_clave:'segunda-clave'});
check(r.sesion&&(await rpc(null,'bol_mis_compras',{p_sesion:vieja})).cerrada&&(await rpc(null,'bol_entrar',{p_correo:co('3005550120'),p_clave:'primera-clave'})).error,'Con una invitación nueva recupera la cuenta y la clave vieja muere',r);

console.log('\n### Entrar con correo y clave, subir comprobante y volver a modificar');
r=await rpc(null,'bol_pedir',{p_evento:E,p_nombre:'Nora Silva',p_correo:co('300 555 0130'),p_clave:'corta',p_cantidad:2});check(/mínimo 6/.test(r.error),'Al comprar crea una clave',r);
r=await rpc(null,'bol_pedir',{p_evento:E,p_nombre:'Nora Silva',p_correo:co('300 555 0130'),p_clave:'mi-clave-1',p_cantidad:2});const N=r.token;
r=await rpc(null,'bol_cupo_accion',{p_token:N,p_n:1,p_accion:'escribir',p_datos:dat('Nora Silva','70000001')});check(r.error,'Sin comprobante todavía no hay cupos',r);
r=await rpc(null,'bol_subir_comprobante',{p_token:N,p_foto:'data:image/svg+xml;base64,AAAA'});check(r.error,'El comprobante debe ser foto',r);
r=await rpc(null,'bol_subir_comprobante',{p_token:T,p_foto:'data:image/jpeg;base64,AAAA'});check(r.error,'No se sube a una compra ya pagada',r);
r=await rpc(null,'bol_subir_comprobante',{p_token:N,p_foto:'data:image/jpeg;base64,AAAA'});check(r.ok,'Sube el comprobante',r);
r=await rpc(null,'bol_compra',{p_token:N});check(r.estado==='verificando'&&r.cupos.length===2,'Queda en verificación con sus cupos listos para llenar',r);
r=await cupo(1,'escribir',dat('Nora Silva','70000001'),N);check(r.ok,'Pone los nombres sin esperar',r);
await rpc(null,'bol_salir',{p_sesion:N.split('.')[0]});check((await rpc(null,'bol_compra',{p_token:N})).estado==='no_existe','Al salir, la sesión muere');
r=await rpc(null,'bol_entrar',{p_correo:co('3005550130'),p_clave:'otra-cosa'});const r2=await rpc(null,'bol_entrar',{p_correo:co('3005559999'),p_clave:'otra-cosa'});check(r.error&&r.error===r2.error,'Si falla no dice si el correo existe',[r,r2]);
r=await rpc(null,'bol_entrar',{p_correo:co('+57 300 555 0130'),p_clave:'mi-clave-1'});const S2=r.sesion;check(S2?.length===64,'Vuelve a entrar con correo y clave',r);
r=await rpc(null,'bol_mis_compras',{p_sesion:S2});check(r.compras.length===1&&r.compras[0].estado==='verificando'&&r.compras[0].listos===1,'Ve sus compras',r);const N2=S2+'.'+r.compras[0].id;
r=await cupo(1,'escribir',{...dat('Nora Silva Díaz',''),ciudad:'Pereira'},N2);const kk=(await rpc(null,'bol_compra',{p_token:N2})).cupos[0];check(r.ok&&kk.nombre==='Nora Silva Díaz'&&/^p\d{0,2}•••\d+@ejemplo\.co$/.test(kk.cor)&&kk.ciudad==='Pereira','Corrige un dato sin volver a escribir el correo',[r,kk]);
r=await rpc(null,'bol_compra',{p_token:S2+'.'+T.split('.')[1]});check(r.estado==='no_existe','Con su sesión no abre la compra de otra persona',r);
let nora=(await rpc(U.royal,'bol_equipo',{p_evento:E})).compras.find(c=>/Nora/.test(c.titular));check(nora.comprobante===true,'El equipo ve que subió comprobante',nora);
r=await rpc(U.capCali,'bol_rechazar',{p_pedido:nora.id,p_motivo:'x'});check(r.fallo,'Capitán de otra mesa no lo rechaza',r);
r=await rpc(U.royal,'bol_rechazar',{p_pedido:nora.id,p_motivo:''});check((await rpc(null,'bol_compra',{p_token:N2})).rechazo,'Si no aparece en el banco, el comprador ve por qué y puede subir otro',r);
r=await cupo(4,'escribir',dat('Nora Silva','70000001'));check(r.ok,'Un pedido sin pagar no bloquea el correo de quien sí pagó',r);await cupo(4,'liberar');
await cupo(1,'escribir',dat('Nora Silva','70000001'),N2);await rpc(null,'bol_subir_comprobante',{p_token:N2,p_foto:'data:image/jpeg;base64,AAAA'});
for(let i=0;i<9;i++)r=await rpc(null,'bol_entrar',{p_correo:co('3005550130'),p_clave:'adivino'+i});check(/demasiados/.test(r.error),'Freno a quien adivina claves',r);await db.exec('delete from bol_intentos');

console.log('\n### Avisos que reenvía el correo de la wallet');
const srv=async(id,pagador,monto,fecha)=>(await db.query('select public.bol_avisos($1,$2) r',[E,J([pago(id,pagador,monto,fecha)])])).rows[0].r;
for(const [u,q] of [[null,'anónimo'],[U.royal,'ROYAL']]){r=await rpc(u,'bol_avisos',{p_evento:E,p_pagos:[]});check(r.fallo,`Avisos: ${q} no puede inventar un abono desde el navegador`,r)}
r=await rpc(null,'bol_pedir',{p_evento:E,p_nombre:'Iván Toro',p_correo:co('3005550160'),p_clave:'ivan-123',p_cantidad:1});const IV=r.token;await rpc(null,'bol_subir_comprobante',{p_token:IV,p_foto:'data:image/jpeg;base64,AAAA'});
r=await srv('correo-1','IVAN TORO MEJIA',60000,ahora);check(r.unidos===1&&(await rpc(null,'bol_compra',{p_token:IV})).estado==='lista','Llega el aviso, cuadra con lo que subió y se confirma solo',r);
r=await srv('correo-1','IVAN TORO MEJIA',60000,ahora);check(r.pagos===0,'El mismo correo dos veces no suma',r);
r=await rpc(U.royal,'bol_cargar',{p_evento:E,p_pagos:[pago('hoja-1','IVAN TORO MEJIA',60000,ahora)],p_asistentes:[]});check(r.pagos===0&&r.repetidos===1&&r.cupos===0,'El mismo abono por el archivo y por el correo cuenta una vez',r);
r=await rpc(null,'bol_pedir',{p_evento:E,p_nombre:'Olga Paz',p_correo:co('3005550161'),p_clave:'olga-123',p_cantidad:2});const OL=r.token;await rpc(null,'bol_subir_comprobante',{p_token:OL,p_foto:'data:image/jpeg;base64,AAAA'});
await srv('correo-2','OLGA PAZ DIAZ',60000,ahora);r=await rpc(null,'bol_compra',{p_token:OL});check(r.estado==='verificando'&&r.abonado===60000,'Si llega una parte no se confirma: queda faltando',r);
r=await srv('correo-3','OLGA PAZ DIAZ',60000,ahora);check(r.unidos===1&&(await rpc(null,'bol_compra',{p_token:OL})).estado==='lista','Con el segundo abono se completa solo',r);

console.log('\n### QR de pago y días');
const QP='00020101021126350014CO.COM.RBM.LLA0413@leadershipge6304ABCD';
r=await rpc(U.royal,'bol_evento_guardar',{p:ev({venta:true,abierto:true,qr_pago:QP.replace('@leadershipge','@otracuenta00')})});check(/no es de la llave/.test(r.error),'No acepta un QR de otra llave',r);
r=await rpc(U.royal,'bol_evento_guardar',{p:ev({venta:true,abierto:true,dias:9})});check(/1 a 7/.test(r.error),'Máximo 7 días');
await rpc(U.royal,'bol_evento_guardar',{p:ev({venta:true,abierto:true,qr_pago:QP})});await rpc(U.royal,'bol_evento_guardar',{p:ev({venta:true,abierto:true})});r=await rpc(U.royal,'bol_equipo',{p_evento:E});check(r.evento.qr_pago===QP,'Guarda el QR y no se pierde al editar otra cosa');
await rpc(U.royal,'bol_evento_guardar',{p:ev({venta:true,abierto:true,llave:'@nueva'})});r=await rpc(U.royal,'bol_equipo',{p_evento:E});check(r.evento.qr_pago===null,'Si cambia la llave, el QR viejo se quita');
await rpc(U.royal,'bol_evento_guardar',{p:ev({venta:true,abierto:true})});

console.log('\n### Pre-registro: contactos, no compras');
const pre=(nombre,celular,email,pedidos)=>({nombre,celular,email,mesa:'Mesa A',ciudad:'Cali',cargo:'Integrante',rango:'Oro',pedidos});
const antes=(await rpc(U.royal,'bol_equipo',{p_evento:E})).compras.reduce((a,c)=>a+c.cupos.length,0);
const filas=[pre('Sara Gil','3005550170','sara@ejemplo.co',4),pre('Nadie Compró Aún','+57 300 555 0171','nadie@ejemplo.co',3),pre('Luis Campo','3005550110','luis@ejemplo.co',1),pre('Sin Correo','3005550172','',1)];
r=await rpc(U.capCali,'bol_cargar_prerregistro',{p_evento:E,p_filas:filas});check(r.fallo,'Capitán de una mesa no lo carga',r);
await rpc(U.royal,'bol_cargar_prerregistro',{p_evento:E,p_filas:filas});r=await rpc(U.royal,'bol_cargar_prerregistro',{p_evento:E,p_filas:filas});check(r.filas===3,'Carga por correo y repetir no duplica',r);
r=await rpc(U.royal,'bol_equipo',{p_evento:E});check(r.prerregistro.total===3&&r.prerregistro.compraron===2&&r.prerregistro.faltan.length===1&&r.prerregistro.pidieron===3,'Separa a quien ya compró de quien no',r.prerregistro);
check(r.compras.reduce((a,c)=>a+c.cupos.length,0)===antes,'El pre-registro no crea cupos');
check(r.compras.find(c=>/SARA GIL/.test(c.titular)).contacto==='573005550170','Le encuentra el celular al comprador que no tenía',r.compras.find(c=>/SARA/.test(c.titular)));
await rpc(U.royal,'bol_cargar_prerregistro',{p_evento:E,p_filas:[pre('Sara Gil Toro','3005550179','sara2@ejemplo.co',1)]});r=await rpc(U.royal,'bol_equipo',{p_evento:E});check(!r.compras.find(c=>/SARA GIL/.test(c.titular)).contacto,'Si hay dos personas parecidas no adivina');

console.log('\n### QR y puerta');
r=await rpc(null,'bol_cupo',{p_enlace:(await rpc(null,'bol_compra',{p_token:T})).cupos[0].enlace});check(r.listo&&r.qr,'Con los datos completos ya tiene su QR, sin esperar autorización',r);
r=await rpc(U.royal,'bol_emitir',{p_evento:E});const qn=async()=>(await rpc(null,'bol_cupo',{p_enlace:(await rpc(null,'bol_compra',{p_token:N2})).cupos[0].enlace})).qr;check(await qn(),'Con foto y sin el abono en el banco ya tiene QR (la puerta lo frena)');{const hx=async v=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))).toString('hex');const pt=(await rpc(U.royal,'bol_puerta_guardar',{p_evento:E,p_nombre:'Prueba pendiente'})).token;const hq=await hx(await qn());const rp=await rpc(null,'bol_ingresar',{p_token:pt,p_que:hq});check(rp.r==='pendiente','En la puerta, un QR sin pago confirmado dice pendiente y no entra',rp);const ls=await rpc(null,'bol_puerta',{p_token:pt});check(!ls.lista.some(x=>x[0]===hq),'La lista sin internet no lleva QR sin pago confirmado');}
const em=r;await rpc(U.royal,'bol_cargar',{p_evento:E,p_pagos:[pago('n3','NORA SILVA DIAZ',120000,ahora)],p_asistentes:[]});check(await qn(),'Cuando el abono aparece, el QR sale solo');r=em;check(!r.error,'Autorizar ya no es un paso necesario y no falla',r);
const enl=(await rpc(null,'bol_compra',{p_token:T})).cupos;const q=(await rpc(null,'bol_cupo',{p_enlace:enl[0].enlace})).qr;check(q?.length===64,'El asistente ya tiene su QR');
await cupo(3,'escribir',dat('Tardía Llegada','55555555'));check((await rpc(null,'bol_cupo',{p_enlace:(await rpc(null,'bol_compra',{p_token:T})).cupos[2].enlace})).qr,'Quien completa después lo recibe al instante');
r=await rpc(U.royal,'bol_puerta_guardar',{p_evento:E,p_nombre:'Puerta 1'});const D=r.token;const D2=(await rpc(U.royal,'bol_puerta_guardar',{p_evento:E,p_nombre:'Puerta 2'})).token;
r=await rpc(null,'bol_puerta',{p_token:D});check(r.lista.length===5&&!J(r).includes(q)&&!J(r).includes('p87654321')&&r.lista.some(f=>f[2]==='p87•••321@ejemplo.co'),'La lista de puerta trae el correo tapado, no el QR ni el correo completo',r);
const h=await (async s=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))).toString('hex'))(q);
const entra=(t,x,c)=>rpc(null,'bol_ingresar',{p_token:t,p_que:x,p_cuando:c??null});
r=await entra(D,h);check(r.r==='ok'&&r.nombre==='Carolina Vega','Entra',r);
r=await entra(D2,h);check(r.r==='usada'&&r.puerta==='Puerta 1','La copia del QR no entra por la otra puerta',r);
r=await entra(D,'3002345678');check(r.r==='mal','Probar correos al azar no sirve en la puerta',r);
r=await entra(D,'f'.repeat(64));check(r.r==='mal','Un QR inventado no entra',r);
{ // el QR es de la persona: corregir lo conserva, cambiar de persona lo anula
 const hu=async s=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))).toString('hex'),lee=async()=>{const k=(await rpc(null,'bol_compra',{p_token:T})).cupos[2];return {k,qr:(await rpc(null,'bol_cupo',{p_enlace:k.enlace})).qr}};
 const a=await lee();r=await cupo(3,'escribir',dat('Tardía Llegada Gil',''));const c=await lee();check(r.ok&&!r.anulado&&c.qr===a.qr&&c.k.enlace===a.k.enlace&&c.k.nombre==='Tardía Llegada Gil','Corregir el nombre conserva el QR y el enlace',r);
 r=await cupo(3,'escribir',dat('Otra Persona','66666666'));const n=await lee();check(r.anulado&&n.qr?.length===64&&n.qr!==a.qr&&n.k.enlace!==a.k.enlace,'Otro correo: QR y enlace nuevos',r);
 r=await entra(D,await hu(a.qr));check(r.r==='mal','El QR de la persona anterior no entra, aunque lo tenga guardado',r);check((await rpc(null,'bol_cupo',{p_enlace:a.k.enlace})).no_existe,'Y su enlace no abre la entrada nueva');
 r=await cupo(3,'escribir',dat('Nadie Conocido',''));check(r.anulado&&(await lee()).qr!==n.qr,'Otro nombre con el mismo correo también anula el QR',r);
 await cupo(3,'escribir',dat('Tardía Llegada','55555555'));check(!J(await rpc(null,'bol_compra',{p_token:T})).includes('p55555555@'),'El panel del comprador muestra los correos tapados');}
{await db.query("update public.bol_eventos set dias=2 where id=$1",[E]);
 r=await entra(D2,h);check(r.r==='usada','Evento de dos días: el mismo día no entra dos veces',r);
 await db.query(`update public.bol_cupos set ingreso=ingreso-interval '1 day', ingresos=(select jsonb_agg(x||jsonb_build_object('dia',((x->>'dia')::date-1))) from jsonb_array_elements(ingresos) x) where evento_id=$1 and ingreso is not null`,[E]);
 r=await rpc(null,'bol_puerta',{p_token:D2});check(r.dias===2&&!r.lista.find(f=>f[0]===h)[3],'Al otro día la lista de la puerta empieza de cero');
 r=await entra(D2,h);check(r.r==='ok','Al otro día la misma entrada vuelve a servir',r);r=await entra(D,h);check(r.r==='usada','Y solo una vez ese día',r);
 r=await entra(D,h,new Date(Date.now()-864e5).toISOString());check(r.r==='usada','Un ingreso sin internet del día anterior no se cuenta doble',r);
 await db.query("update public.bol_eventos set dias=1 where id=$1",[E]);}
r=await cupo(1,'liberar');check(/ya ingres/.test(r.error),'No se revende un cupo que ya ingresó',r);
const vq=(await rpc(null,'bol_cupo',{p_enlace:(await rpc(null,'bol_compra',{p_token:T})).cupos[2].enlace})).qr;await cupo(3,'liberar');
r=await entra(D,Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(vq))).toString('hex'));check(r.r==='mal','Al cambiar de persona el QR anterior se anula',r);
const pu=(await rpc(U.royal,'bol_equipo',{p_evento:E})).puertas.find(p=>p.nombre!=='Prueba pendiente');await rpc(U.royal,'bol_puerta_guardar',{p_evento:E,p_nombre:null,p_id:pu.id,p_activa:false});
r=await rpc(null,'bol_puerta',{p_token:D});check(r.no_existe&&(await entra(D,h)).error,'Una puerta apagada deja de servir',r);
{const e=await rpc(null,'bol_evento',{p_evento:'elite-2027'});check(e.nombre&&!('cupos' in e)&&!/quedan|dispon|vendid|ocupad/i.test(Object.keys(e).join()),'La página pública no recibe cuántos cupos hay ni cuántos quedan',e)}
{ // avisos de demanda: solo compras reales, nombre solo con permiso
const D='demanda-26',ev=x=>rpc(U.royal,'bol_evento_guardar',{p:{id:D,nombre:'Evento con demanda',precio:60000,cupos:10,llave:'@x',venta:true,abierto:true,...x}});await ev();const ve=()=>rpc(null,'bol_evento',{p_evento:D});
const pide=(n,t,q,x)=>rpc(null,'bol_pedir',{p_evento:D,p_nombre:n,p_correo:co(t),p_clave:'clave-'+t.slice(-3),p_cantidad:q,...x}),paga=(id,n,m,h)=>rpc(U.royal,'bol_cargar',{p_evento:D,p_pagos:[{id,pagador:n,grupo:n,monto:m,fecha:new Date(Date.now()-5*36e5-h*36e5).toISOString().slice(0,16).replace('T',' ')}],p_asistentes:[]});
let e=await ve();check(e.recientes.length===0&&e.demanda===null,'Sin compras no muestra avisos ni dice que se agota',e);
let r=await pide('Andrea Salazar','3005550171',2,{p_ciudad:'<b>x</b>'});check(/ciudad/.test(r.error),'La ciudad solo lleva letras',r);
await pide('Andrea Salazar','3005550171',2,{p_ciudad:'Pereira',p_publica:true});e=await ve();check(e.recientes.length===0,'Un pedido sin pagar no sale como compra',e.recientes);
await paga('dd000001','ANDREA SALAZAR',120000,0);e=await ve();check(e.recientes.length===1&&e.recientes[0].nombre==='Andrea'&&e.recientes[0].ciudad==='Pereira'&&e.recientes[0].n===2&&e.recientes[0].min<5,'Con el pago confirmado sale primer nombre, ciudad y cantidad',e.recientes);
await pide('Berta Ruiz','3005550172',5,{p_ciudad:'Cali'});await paga('dd000002','BERTA RUIZ',300000,0);e=await ve();const b=e.recientes.find(x=>x.ciudad==='Cali');check(b&&b.nombre===null&&!/berta|ruiz|salazar/i.test(JSON.stringify(e)),'Sin permiso no sale el nombre, y nunca el apellido',e.recientes);
check(e.demanda==='agotando','Con el 70 % vendido dice que se está agotando',e.demanda);await paga('dd000003','CARLOS VIEJO',120000,96);e=await ve();check(e.demanda==='pocos'&&e.recientes.length===2,'Con el 90 % dice que quedan pocos, y lo de hace 4 días ya no sale',e);
await ev({avisos:false});e=await ve();check(e.demanda===null&&e.recientes.length===0,'El equipo puede apagar los avisos',e)}
{const D2='demanda-27';await rpc(U.royal,'bol_evento_guardar',{p:{id:D2,nombre:'Evento con pedidos sin pagar',precio:60000,cupos:10,llave:'@x',venta:true,abierto:true}});const q=await rpc(null,'bol_pedir',{p_evento:D2,p_nombre:'Zoe Paz',p_correo:'zoe@ejemplo.co',p_clave:'clave-zoe',p_cantidad:9});const e2=await rpc(null,'bol_evento',{p_evento:D2});check(q.token&&e2.demanda===null&&e2.agotado===false,'Pedidos sin pagar no hacen decir que se está agotando',[q,e2])}
{ console.log('\n### Lo que encontró la revisión crítica');
const D='critica-26',ini=x=>new Date(Date.now()-5*36e5+x*864e5).toISOString().slice(0,10)+'T00:00:00-05:00',ev=x=>rpc(U.royal,'bol_evento_guardar',{p:{id:D,nombre:'Evento de la crítica',precio:60000,cupos:900,llave:'@x',venta:true,abierto:true,inicio:ini(20),...x}});await ev();
const cl=t=>'clave-'+t.slice(-3),pide=(n,t,q)=>rpc(null,'bol_pedir',{p_evento:D,p_nombre:n,p_correo:co(t),p_clave:cl(t),p_cantidad:q}),f=m=>new Date(Date.now()-5*36e5+m*6e4).toISOString().slice(0,16).replace('T',' '),paga=(id,n,m)=>rpc(U.royal,'bol_cargar',{p_evento:D,p_pagos:[{id,pagador:n,grupo:n,monto:m,fecha:f(2)}],p_asistentes:[]}),mira=t=>rpc(null,'bol_compra',{p_token:t}),eq=()=>rpc(U.royal,'bol_equipo',{p_evento:D});
await db.exec('delete from bol_intentos');await paga('kk000001','ELENA PARRA GIL',120000);let r=await rpc(null,'bol_reclamar',{p_evento:D,p_nombre:'Elena Parra',p_monto:120000,p_fecha:f(2),p_correo:co('3005550180'),p_clave:cl('3005550180')});const V=r.token;check(V,'Compra anterior reclamada',r);
r=await pide('Elena Parra','3005550180',3);const N=r.token;await paga('kk000002','ELENA PARRA GIL',120000);check((await mira(V)).cupos.length===2,'El abono de un pedido nuevo no se mezcla con la compra vieja');
r=await mira(N);check(r.estado==='por_pagar'&&r.abonado===120000&&r.total===180000,'Con dinero incompleto el comprador ve cuánto falta',r);check((await rpc(null,'bol_mis_compras',{p_sesion:N.split('.')[0]})).compras.some(c=>c.estado==='incompleto'),'Y su portal dice que está incompleto');
await paga('kk000003','ELENA PARRA GIL',60000);r=await mira(N);check(r.estado==='lista'&&r.cupos.length===3&&r.abonado===180000,'Al llegar lo que falta queda pagado solo',r);
const o=(await pide('Elena Parra','3005550180',1)).token;await paga('kk000004','ELENA PARRA GIL',120000);r=await eq();const lib=r.pagos_lista.find(x=>x.id==='kk000004');check((await mira(o)).abonado===0&&(await mira(V)).cupos.length===2&&!r.compras.find(c=>c.id===lib.compra).reclamada,'Si paga de más queda libre para que el equipo lo una');
await paga('kk000005','OLGA MEDINA RUIZ',50000);r=await rpc(null,'bol_reclamar',{p_evento:D,p_nombre:'Olga Medina',p_monto:50000,p_fecha:f(2),p_correo:co('3005550182'),p_clave:cl('3005550182')});check(/50\.000.*60\.000.*Faltan \$10\.000/.test(r.error),'Quien pagó incompleto antes de la página sabe cuánto falta',r);
const a=await pide('Hugo Lara','3005550181',2),b=await pide('Hugo  Lara','3005550181',2);check(b.repetido&&a.token.split('.')[1]===b.token.split('.')[1],'Repetir el mismo pedido abre el que ya tenía',b);
const m=await rpc(null,'bol_mis_compras',{p_sesion:b.sesion});check(m.compras.length===1&&m.compras[0].ref&&m.compras[0].total===120000,'En su portal ve el número y el valor del pedido',m);
{const y=await rpc(null,'bol_pedir',{p_evento:D,p_nombre:'Hugo Lara',p_correo:'otro@ejemplo.co',p_clave:null,p_cantidad:1,p_sesion:b.sesion});check(y.sesion===b.sesion&&(await rpc(null,'bol_mis_compras',{p_sesion:b.sesion})).compras.length===2&&(await mira(y.token)).total===60000,'Con la sesión abierta compra más sin clave, siempre a su propia cuenta',y);
const z=await rpc(null,'bol_pedir',{p_evento:D,p_nombre:'Hugo Lara',p_correo:co('3005550181'),p_clave:'mala-clave',p_cantidad:1,p_sesion:'f'.repeat(64)});check(z.error,'Una sesión falsa no sirve',z)}
let mal=0;for(let i=0;i<30;i++)if((await pide('Persona Numero','30055502'+String(i).padStart(2,'0'),1)).error)mal++;check(mal===0,'30 personas compran desde el mismo wifi',mal);
const J='data:image/jpeg;base64,'+'A'.repeat(400);await rpc(null,'bol_subir_comprobante',{p_token:a.token,p_foto:J});const hid=a.token.split('.')[1];const vivo=(await mira(b.token)).estado;await rpc(U.royal,'bol_rechazar',{p_pedido:hid,p_motivo:''});
check(vivo==='verificando'&&(await mira(b.token)).estado==='por_pagar'&&typeof(await rpc(U.royal,'bol_comprobante',{p_id:hid}))==='string','Marcar «no está en el banco» conserva la foto',vivo);await rpc(U.royal,'bol_rechazar',{p_pedido:hid,p_motivo:'',p_deshacer:true});check((await mira(b.token)).estado==='verificando','Y se puede devolver a por confirmar');
r=await ev({ayuda:'12'});check(/ayuda/.test(r.error),'Revisa el WhatsApp de ayuda',r);await ev({ayuda:'300 555 0199'});check((await rpc(null,'bol_evento',{p_evento:D})).ayuda==='573005550199'&&(await mira(b.token)).evento.ayuda&&(await eq()).evento.ayuda,'El número de ayuda llega al público, al comprador y al equipo');
// ensayo y deshacer
const pon=(k,n,c)=>rpc(null,'bol_cupo_accion',{p_token:V,p_n:k,p_accion:'escribir',p_datos:{nombre:n,correo:c&&co(c),cargo:'No tengo mesa',ciudad:'Cali',rango:'Oro',linea:'Persona Ejemplo',autoriza:true}});await pon(1,'Elena Parra','3005550180');await rpc(U.royal,'bol_emitir',{p_evento:D});
const hu=async s=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))).toString('hex'),h=await hu((await mira(V)).cupos[0].qr),P1=(await rpc(U.royal,'bol_puerta_guardar',{p_evento:D,p_nombre:'P1'})).token,P2=(await rpc(U.royal,'bol_puerta_guardar',{p_evento:D,p_nombre:'P2'})).token,en=(p,c)=>rpc(null,'bol_ingresar',{p_token:p,p_que:h,p_cuando:c??null}),de=p=>rpc(null,'bol_deshacer',{p_token:p,p_que:h});
r=await en(P1);check(r.r==='ok'&&r.ensayo&&(await en(P2)).r==='usada','El ensayo funciona y rechaza el repetido',r);check(!(await mira(V)).cupos[0].ingreso&&(await pon(1,'Elena Parra Gil','')).ok,'Pero no gasta la entrada ni bloquea los cambios');
r=await rpc(null,'bol_puerta',{p_token:P1});check(r.faltan.some(x=>x[1]==='ELENA PARRA GIL'&&!x[2])&&!JSON.stringify(r.faltan).includes('@'),'La puerta sabe quién pagó y no completó sus datos',r.faltan);
await ev({inicio:ini(0)});r=await en(P1);check(r.r==='ok'&&!r.ensayo&&(await en(P2)).r==='usada','El día del evento la entrada sirve, aunque se usó en el ensayo',r);
check((await de(P2)).error,'Otra puerta no deshace ese ingreso');check((await de(P1)).ok&&!(await mira(V)).cupos[0].ingreso&&(await en(P2)).r==='ok','La misma puerta lo deshace y la persona puede entrar');
await db.query("update public.bol_cupos set ingresos=jsonb_set(ingresos,'{-1,hora}',to_jsonb(now()-interval '11 minutes')) where evento_id=$1 and ingreso is not null",[D]);check((await de(P2)).error,'Pasados 10 minutos ya no se deshace');
}
console.log('\n### Portal administrativo, mensajes y datos personales');
{const D='adm-26',R=U.royal,ev=x=>rpc(R,'bol_evento_guardar',{p:{id:D,nombre:'Evento del portal',precio:60000,cupos:50,llave:'@x',venta:true,abierto:true,inicio:new Date(Date.now()+864e6).toISOString(),...x}});await ev();
const h=(x={})=>rpc(R,'bol_historial',{p_evento:D,...x}),eq=()=>rpc(R,'bol_equipo',{p_evento:D}),F=()=>new Date(Date.now()-5*36e5).toISOString().slice(0,16).replace('T',' '),paga=(id,n,m)=>rpc(R,'bol_cargar',{p_evento:D,p_pagos:[{id,pagador:n,grupo:n,monto:m,fecha:F()}],p_asistentes:[]});
const ped={p_evento:D,p_nombre:'Rosa Lima',p_correo:'rosa@ejemplo.co',p_clave:'rosa-123',p_cantidad:2};
r=await rpc(null,'bol_pedir',{...ped,p_celular:'12',p_autoriza:true});check(/WhatsApp/.test(r.error),'Quien compra deja un WhatsApp válido',r);r=await rpc(null,'bol_pedir',{...ped,p_celular:'3005550190',p_autoriza:false});check(/autorizar/.test(r.error),'Y acepta la política de datos',r);
const v=await rpc(null,'bol_pedir',{...ped,p_celular:'300 555 0190',p_autoriza:true}),id=v.token.split('.')[1];const cu=(await db.query("select celular,autoriza,politica from public.bol_cuentas where correo='rosa@ejemplo.co'")).rows[0];check(cu.celular==='573005550190'&&cu.autoriza&&cu.politica,'Quedan guardados el número y la fecha de la autorización',cu);
r=await rpc(null,'bol_escribir',{p_sesion:v.sesion,p_evento:D,p_texto:'Pagué y no aparece'});check(r.ok&&(await rpc(null,'bol_escribir',{p_sesion:'x',p_evento:D,p_texto:'hola'})).error,'El comprador escribe desde su portal, y sin sesión no se puede',r);
r=(await eq()).mensajes[0];check(r.abierto&&r.celular==='573005550190'&&r.hilo[0].texto==='Pagué y no aparece','El equipo ve el mensaje con el WhatsApp',r);
check((await rpc(U.capCali,'bol_responder',{p_evento:D,p_correo:'rosa@ejemplo.co',p_texto:'x'})).fallo&&(await rpc(U.capCali,'bol_historial',{p_evento:D})).fallo&&(await rpc(null,'bol_historial',{p_evento:D})).fallo,'Quien no administra no responde ni ve el historial');
await rpc(R,'bol_responder',{p_evento:D,p_correo:'rosa@ejemplo.co',p_texto:'Ya lo unimos'});r=await rpc(null,'bol_mis_compras',{p_sesion:v.sesion});check(r.mensajes.length===2&&r.mensajes[1].nuevo&&!(await eq()).mensajes[0].abierto,'La respuesta le llega al portal y el caso se cierra',r.mensajes);await rpc(null,'bol_leido',{p_sesion:v.sesion});check(!(await rpc(null,'bol_mis_compras',{p_sesion:v.sesion})).mensajes[1].nuevo,'Al leerla deja de ser nueva');
{const o=await rpc(null,'bol_pedir',{...ped,p_correo:'otra@ejemplo.co',p_nombre:'Otra Persona',p_celular:'3005550191',p_autoriza:true});check((await rpc(null,'bol_mis_compras',{p_sesion:o.sesion})).mensajes.length===0,'Nadie ve los mensajes de otro comprador')}
await paga('ad000001','EMPRESA LIMA SAS',120000);r=await rpc(R,'bol_vincular',{p_evento:D,p_pago:'ad000001',p_pedido:id});check(r.pagado,'Une el pago de otra persona',r);
await paga('ad000002','PEDRO LIMA',60000);r=await rpc(R,'bol_vincular',{p_evento:D,p_pago:'ad000002',p_pedido:id});const m=()=>rpc(null,'bol_compra',{p_token:v.token});check(r.pagado&&(await m()).cupos.length===3,'Un pago adicional suma un cupo a una compra ya pagada',r);
check((await rpc(R,'bol_vincular',{p_evento:D,p_pago:'ad000002',p_pedido:id})).error,'No une dos veces el mismo pago');
const cc=(n,a,d)=>rpc(R,'bol_corregir_cupo',{p_compra:id,p_n:n,p_accion:a,p_datos:d??null}),P=(n,c)=>({nombre:n,correo:c,cargo:'No tengo mesa',ciudad:'Cali',rango:'Oro',linea:'Luz Mar',autoriza:true});await ev({abierto:false});
check((await cc(1,'escribir',P('Rosa Lima','rosa@ejemplo.co'))).ok,'El equipo corrige una persona aunque la asignación esté cerrada');check(!(await cc(1,'renovar')).error,'Se puede renovar el QR sin autorizar antes');await rpc(R,'bol_emitir',{p_evento:D});const q1=(await m()).cupos[0];r=await cc(1,'renovar');const q2=(await m()).cupos[0];check(r.anulado&&q1.qr!==q2.qr&&q1.enlace!==q2.enlace&&(await rpc(null,'bol_cupo',{p_enlace:q1.enlace})).no_existe,'Anular un QR perdido crea otro y el viejo no abre',r);
check((await rpc(U.capCali,'bol_corregir_cupo',{p_compra:id,p_n:1,p_accion:'liberar'})).fallo&&(await rpc(U.capCali,'bol_corregir_compra',{p_compra:id,p_titular:'Mala Fe',p_correo:'m@ejemplo.co'})).fallo,'Quien no administra no corrige');
r=await cc(1,'escribir',P('Rosa Lima','rosa2@ejemplo.co'));check(r.anulado,'Cambiar el correo anula el QR',r);await cc(1,'liberar');check(!(await m()).cupos[0].nombre,'Quitar a una persona deja el cupo libre');
r=await rpc(R,'bol_corregir_compra',{p_compra:id,p_titular:'Rosa Lima Paz',p_correo:'rosa.bien@ejemplo.co'});check(r.ok&&!r.cuenta&&(await m()).estado==='no_existe','Al corregir el correo, la compra sale de la cuenta anterior',r);
const t=(await rpc(R,'bol_invitar',{p_compra:id})).token;r=await rpc(null,'bol_crear_cuenta',{p_token:t,p_correo:'rosa.bien@ejemplo.co',p_clave:'nueva-12',p_celular:'3005550192',p_autoriza:true});check(r.token&&(await rpc(null,'bol_compra',{p_token:r.token})).cupos.length===3,'Y entra con el enlace de acceso',r);
{const O=c=>rpc(null,'bol_olvide',{p_evento:D,p_correo:c}),srv=async c=>{await db.exec('begin; set local role service_role');const x=(await db.query('select public.bol_clave_enlace($1) r',[c])).rows[0].r;await db.exec('commit');return x},nueva=(t,c)=>rpc(null,'bol_clave_nueva',{p_token:t,p_clave:c}),entra=c=>rpc(null,'bol_entrar',{p_correo:'rosa.bien@ejemplo.co',p_clave:c});
check(JSON.stringify(await O('nadie@ejemplo.co'))===JSON.stringify(await O('rosa.bien@ejemplo.co')),'Olvidé mi contraseña no revela quién tiene cuenta');check(!(await srv('nadie@ejemplo.co')).token&&(await rpc(null,'bol_clave_enlace',{p_correo:'rosa.bien@ejemplo.co'})).fallo,'El enlace solo lo saca el servidor');
check((await eq()).claves.length===1,'El equipo ve quién olvidó la contraseña');const s1=(await entra('nueva-12')).sesion,k=await srv('rosa.bien@ejemplo.co');check(k.token&&!(await srv('rosa.bien@ejemplo.co')).token,'Cada petición da un solo enlace');check((await nueva(k.token,'123')).error,'La contraseña nueva también tiene mínimo');r=await nueva(k.token,'otra-456');check(r.sesion&&(await rpc(null,'bol_mis_compras',{p_sesion:r.sesion})).compras.length===1,'Crea la contraseña y encuentra su compra',r);
check((await nueva(k.token,'otra-789')).error&&(await entra('nueva-12')).error&&(await rpc(null,'bol_mis_compras',{p_sesion:s1})).cerrada&&(await entra('otra-456')).sesion,'El enlace sirve una vez, la anterior deja de servir y se cierran las sesiones viejas');
check((await rpc(U.capCali,'bol_clave_equipo',{p_evento:D,p_correo:'rosa.bien@ejemplo.co'})).fallo,'Solo el equipo crea enlaces');r=await rpc(R,'bol_clave_equipo',{p_evento:D,p_correo:'rosa.bien@ejemplo.co'});check(r.token&&r.celular==='573005550192'&&(await nueva(r.token,'equipo-1')).sesion,'El equipo crea el enlace para el WhatsApp registrado',r);
await db.query("insert into public.bol_claves(evento_id,correo,token_hash,por,expira) values ($1,'rosa.bien@ejemplo.co',privado.bol_huella('viejo'),'correo',now()-interval '1 minute')",[D]);check((await nueva('viejo','abc-123')).error,'Un enlace vencido no sirve');
const {enviar}=await import('../supabase/functions/boletas-clave/logica.ts');let sale=[];const cx={enlace:async()=>({token:'tt',nombre:'<b>Rosa</b>',evento:'Élite'}),clave:'k',de:'x@ejemplo.co',app:'https://ejemplo.co/',fetch:async(u,o)=>{sale.push(JSON.parse(o.body));return Response.json({id:1})}};await enviar('rosa.bien@ejemplo.co',cx);check(sale.length===1&&sale[0].html.includes('https://ejemplo.co/boletas#clave/tt')&&!sale[0].html.includes('<b>Rosa'),'El correo lleva el enlace y nada que se ejecute',sale);await enviar('a@ejemplo.co',{...cx,clave:''});await enviar('a@ejemplo.co',{...cx,enlace:async()=>({})});check(sale.length===1,'Sin configurar, o si nadie lo pidió, no envía')}
for(let i=0;i<3;i++)await rpc(null,'bol_falla',{p_evento:D,p_donde:'Al ingresar',p_mensaje:'El correo o la clave no coinciden.',p_correo:'rosa@ejemplo.co',p_equipo:'iPhone'});r=(await eq()).fallas;check(r.length===1&&r[0].veces===3&&r[0].correo==='rosa@ejemplo.co','Las fallas repetidas se cuentan juntas',r);
for(let i=0;i<130;i++)await rpc(null,'bol_falla',{p_evento:D,p_donde:'x',p_mensaje:'m'+i});check((await db.query('select count(*)::int n from public.bol_fallas where evento_id=$1',[D])).rows[0].n<=100,'Nadie llena la lista de fallas desde una conexión');
check((await rpc(R,'bol_revisar',{p_evento:D,p_clave:'sobra:1',p_nota:'',p_caso:'x'})).error,'Cerrar un caso pide explicar qué se decidió');await rpc(R,'bol_revisar',{p_evento:D,p_clave:'sobra:1',p_nota:'Se devolvió',p_caso:'Sobra dinero: Rosa'});check((await eq()).revisados.includes('sobra:1')&&(await h({p_tipo:'revision'}))[0].texto==='Sobra dinero: Rosa. Se decidió: Se devolvió','El caso cerrado queda en el historial con su nota');
r=await h();const T=r.map(x=>x.texto).join('|');check(/Pedido \w+ de Rosa Lima: 2 por \$120\.000/.test(T)&&/EMPRESA LIMA SAS unido a la compra de Rosa Lima/.test(T)&&/QR anterior anulado/.test(T)&&/salió Rosa Lima y su QR quedó anulado/.test(T)&&/Asignación cerrada/.test(T)&&/correo rosa@ejemplo\.co cambió a rosa\.bien/.test(T),'El historial cuenta ventas, pagos, cambios y ajustes',T);
check((await h({p_buscar:'empresa lima'})).length>=2&&(await h({p_tipo:'ajuste'})).every(x=>x.tipo==='ajuste')&&(await h({p_antes:r.at(-1).id})).every(x=>x.id<r.at(-1).id),'Se busca, se filtra y se ve por páginas');check(r.some(x=>x.quien==='Comprador o asistente')&&r.some(x=>x.quien==='Equipo'),'Y dice quién lo hizo');
}
console.log('\n### Revisión de seguridad (0015)');
{const AC='academia-cali';await rpc(U.royal,'bol_evento_guardar',{p:{id:AC,nombre:'Academia Cali',precio:15000,cupos:2,mesa:'cali',venta:true,abierto:true}});
 const vic=(await db.query("select correo from public.bol_compras where evento_id='elite-2027' and correo is not null limit 1")).rows[0]?.correo;
 const pide=(c,n=1)=>rpc(null,'bol_pedir',{p_evento:AC,p_nombre:'Nora Paz Gil',p_correo:c,p_clave:'clave-777',p_cantidad:n});
 const p1=await pide('seg1@ejemplo.co');const id1=p1.token?.split('.')[1];check(id1&&vic,'Hay un pedido en la academia y un comprador de Élite',[p1,vic]);
 r=await rpc(U.capCali,'bol_corregir_compra',{p_compra:id1,p_titular:'Nora Paz Gil',p_correo:vic});check(/otro evento/.test(r.error),'El capitán de Cali no le pone a su pedido el correo de un comprador de Élite',r);
 r=await rpc(U.capCali,'bol_clave_equipo',{p_evento:AC,p_correo:vic});check(/otro evento/.test(r.error||r.fallo||''),'Ni pide un enlace de contraseña para ese correo',r);
 r=await rpc(U.capCali,'bol_corregir_compra',{p_compra:id1,p_titular:'Nora Paz Gil',p_correo:'seg1b@ejemplo.co'});check(r.ok,'Pero sí corrige el correo de su propio comprador',r);
 const p2=await pide('seg2@ejemplo.co');check(p2.token,'Segundo cupo apartado',p2);r=await pide('seg3@ejemplo.co');check(/suficientes/.test(r.error),'Con los 2 cupos apartados sin pagar, no hay más',r);
 await rpc(U.capCali,'bol_rechazar',{p_pedido:p2.token.split('.')[1],p_motivo:'No está en el banco'});r=await pide('seg3@ejemplo.co');check(r.token,'«No está en el banco» libera el cupo aunque no haya comprobante',r);
 await rpc(U.royal,'bol_evento_guardar',{p:{id:AC,nombre:'Academia Cali',precio:15000,cupos:500,mesa:'cali',venta:true,abierto:true}});
 const ip=(c,n)=>rpc(null,null,null,`select public.bol_pedir(p_evento=>'${AC}',p_nombre=>'Mario Paz Gil',p_correo=>'${c}',p_clave=>'clave-777',p_cantidad=>${n},p_celular=>'3001234567',p_autoriza=>true) r from (select set_config('request.headers','{"cf-connecting-ip":"9.9.9.9"}',true)) s`).then(x=>x[0]?.r||x);
 let todos=true;for(let i=0;i<5;i++){const x=await ip('lote'+i+'@ejemplo.co',20);todos=todos&&!!x.token}check(todos,'Una persona o grupo puede apartar muchas entradas (100 desde una conexión)');
 r=await ip('lote9@ejemplo.co',1);check(/muchas entradas apartadas/.test(r.error),'Pero desde la misma conexión no se aparta sin pagar más de 100',r);
}
{const {enviar}=await import('../supabase/functions/boletas-clave/logica.ts');const van=[];const r=await enviar('rosa@ejemplo.co',{enlace:async()=>({token:'tg',nombre:'Rosa'}),clave:'',de:'Leadership <info@x.co>',app:'https://ejemplo.co/',fetch:async()=>{throw new Error('no Resend')},smtp:async m=>{van.push(m)}});
 check(r.ok&&van.length===1&&van[0].para==='rosa@ejemplo.co'&&van[0].html.includes('boletas#clave/tg'),'Con Gmail configurado, el enlace sale por SMTP y no por Resend',van)}

console.log("\n### Pagos que llegaron antes que el pedido o con el nombre un poco distinto");
{const UE="unir-prueba";
 await db.exec(`insert into bol_eventos (id,nombre,precio,cupos,venta,abierto) values ('${UE}','Unir',60000,500,true,true)`);
 const ped=async(ref,tit,total,creado,lect)=>{const id=(await db.query(`insert into bol_compras (evento_id,grupo,titular,ref,estado,cantidad,total,correo,comprobante,comprobante_en,creado) values ('${UE}','PED ${ref}','${tit}','${ref}','pendiente',${total/60000},${total},'${ref.toLowerCase()}@ejemplo.co','data:image/png;base64,AA',now(),'${creado}-05') returning id`)).rows[0].id;
  if(lect)await db.exec(`insert into bol_lecturas (evento_id,origen,huella,legible,exitosa,valor,pagado,llave_ok,compra_id) values ('${UE}','o${ref}','h${ref}',true,true,${total},'${lect}-05',true,'${id}')`);return id};
 const est=async ref=>(await db.query(`select estado,(select count(*) from bol_cupos k where k.compra_id=c.id)::int cupos from bol_compras c where ref='${ref}'`)).rows[0];
 await ped("LAUR1","Laura Inés Pardo Ríos",60000,"2026-12-26 09:36","2026-12-20 22:17");
 await ped("RITA1","Rita Baza Ortiz",60000,"2026-12-26 11:40",null);
 await ped("TOMA1","Tomás Andrés Vidal",300000,"2026-12-26 12:06","2026-12-20 22:20");
 await ped("ANAG1","Ana Gil Paz",60000,"2026-12-26 12:30","2026-12-20 22:30");
 r=await rpc(U.royal,"bol_cargar",{p_evento:UE,p_pagos:[pago("u1","LAURA INES PARDO RIOS",60000,"2026-12-20 22:17"),pago("u2","OTRA PERSONA DISTINTA",300000,"2026-12-20 22:20"),
  pago("u3","ANA GIL PAZ",60000,"2026-12-20 22:30"),pago("u4","ANA GIL PAZ ROJAS",60000,"2026-12-20 22:31")],p_asistentes:[]});
 check(r.recuperados===1,"Al leer el archivo, se une solo el pago que coincide sin dudas",r);
 r=await est("LAUR1");check(r.estado==="pagada"&&r.cupos===1,"Pagó el 20 e hizo el pedido el 26: queda pagado con su cupo (hora leída por la IA)",r);
 r=(await db.query(`select count(*)::int n from bol_compras where evento_id='${UE}' and grupo='LAURA INES PARDO RIOS' and ref is null`)).rows[0];check(r.n===0,"La compra vacía que había creado el archivo desaparece",r);
 r=await est("TOMA1");check(r.estado==="pendiente","Pago desde la cuenta de otra persona: no se adivina, sigue para revisión",r);
 r=await est("ANAG1");check(r.estado==="pendiente","Dos pagos parecidos: no elige uno, sigue para revisión",r);
 await rpc(U.royal,"bol_cargar",{p_evento:UE,p_pagos:[pago("u5","CLARA NIETO RUIZ",60000,"2026-12-20 22:17")],p_asistentes:[]});
 await ped("CLAR1","Clara Nieto Ruiz",60000,"2026-12-26 11:06","2026-12-20 22:17");
 await db.exec(`update bol_compras set reclamada=now(),correo='otro@ejemplo.co' where evento_id='${UE}' and grupo='CLARA NIETO RUIZ'`);
 r=await rpc(U.royal,"bol_cargar",{p_evento:UE,p_pagos:[pago("u6","RITA BASA ORTIZ",60000,"2026-12-26 11:37")],p_asistentes:[]});
 check(r.recuperados===1,"Baza en el pedido y Basa en el banco: se une igual",r);
 r=await est("RITA1");check(r.estado==="pagada"&&r.cupos===1,"Rita queda pagada con su cupo",r);
 r=await est("CLAR1");check(r.estado==="pendiente","Un pago que otra cuenta ya reclamó no se le quita a nadie",r);
 r=(await db.query(`select count(*)::int n from bol_registro where evento_id='${UE}' and texto like '%confirmado solo%'`)).rows[0];check(r.n===2,"Queda anotado en el historial",r);
}
console.log("\n### Mismos nombres y otros apellidos (0035): no es la misma persona");
{const UE="unir-prueba";
 const ped=(ref,tit,lect)=>db.query(`insert into bol_compras (evento_id,grupo,titular,ref,estado,cantidad,total,correo,comprobante,comprobante_en,creado) values ('${UE}','PED ${ref}','${tit}','${ref}','pendiente',1,60000,'${ref.toLowerCase()}@ejemplo.co','data:image/png;base64,AAAA',now(),'2026-12-27 11:14-05') returning id`).then(x=>lect&&db.exec(`insert into bol_lecturas (evento_id,origen,huella,legible,exitosa,valor,pagado,llave_ok,compra_id) values ('${UE}','o${ref}','h${ref}',true,true,60000,'${lect}-05',true,'${x.rows[0].id}')`));
 const est=async ref=>(await db.query(`select estado from bol_compras where ref='${ref}'`)).rows[0].estado;
 await ped("OTRA1","Marta Elena Quintana Rueda");await ped("OTRA2","Gloria Ines Pabon","2026-12-27 15:00");await ped("OTRA3","Nubia Stella Florez Casas");
 await rpc(U.royal,"bol_cargar",{p_evento:UE,p_pagos:[pago("x1","MARTA ELENA BUSTOS SIERRA",60000,"2026-12-27 23:42"),pago("x2","GLORIA INES TOLOZA",60000,"2026-12-27 15:01"),pago("x3","NUBIA FLORES CASAS",60000,"2026-12-27 12:00")],p_asistentes:[]});
 check(await est("OTRA1")==="pendiente","Mismos nombres y apellidos distintos: el pago no se le da a otra persona");
 check(await est("OTRA2")==="pendiente","Tampoco cuando la hora del comprobante coincide: lo revisa el equipo");
 check(await est("OTRA3")==="pagada","Flórez y Flores, con un nombre de menos en el banco: se une igual");
 r=(await db.query("select privado.bol_otra_persona('Andres Gil M','ANDRES GIL MONTOYA') a, privado.bol_otra_persona('Nelly Munoz Ibanez','NELLY MUO IBAE') b")).rows[0];check(!r.a&&!r.b,"Una inicial o la ñ que corta el banco no cuentan como otra persona",r);
 await db.exec(`delete from bol_lecturas where huella='hOTRA2'; delete from bol_cupos where compra_id in (select id from bol_compras where ref in ('OTRA1','OTRA2')); delete from bol_compras where ref in ('OTRA1','OTRA2')`);
}
console.log("\n### Unir mejor (0032): ñ del banco, nombres del archivo, nombre completo, segunda compra y lectura al subir");
{const UE="unir-prueba";
 const ped=async(ref,tit,total,creado,correo)=>(await db.query(`insert into bol_compras (evento_id,grupo,titular,ref,estado,cantidad,total,correo,comprobante,comprobante_en,creado) values ('${UE}','PED ${ref}','${tit}','${ref}','pendiente',${total/60000},${total},'${correo||ref.toLowerCase()+'@ejemplo.co'}','data:image/png;base64,AAAA',now(),'${creado}-05') returning id`)).rows[0].id;
 const est=async ref=>(await db.query(`select estado,(select count(*) from bol_cupos k where k.compra_id=c.id)::int cupos,(select coalesce(sum(monto),0) from bol_pagos p where p.compra_id=c.id)::int pagado from bol_compras c where ref='${ref}'`)).rows[0];
 const unir=async()=>(await db.query(`select privado.bol_unir_pendientes('${UE}') n`)).rows[0].n;
 const pagoDirecto=(id,compra,pagador,monto,cuando)=>db.exec(`insert into bol_pagos (id,evento_id,compra_id,pagador,monto,pagado,hora_ok,fuente) values ('${id}','${UE}','${compra}','${pagador}',${monto},'${cuando}-05',true,'archivo')`);
 // la ñ que corta el banco
 await rpc(U.royal,"bol_cargar",{p_evento:UE,p_pagos:[pago("v1","NELLY MUO IBAE",180000,"2026-12-27 22:13")],p_asistentes:[]});
 await ped("UNE01","Nelly Munoz Ibanez",180000,"2026-12-27 22:10");
 // el archivo ya trajo el nombre de quien pagó, y el pedido también lo tiene
 await rpc(U.royal,"bol_cargar",{p_evento:UE,p_pagos:[pago("v2","RAFAEL ANTONIO QUIROGA SALAS",180000,"2026-12-27 18:46"),pago("v3","PEDRO RAMOS LARA",60000,"2026-12-27 18:50")],
  p_asistentes:[{nombre:"Rafael Antonio Quiroga Salas",pago:"v2",pagador:"RAFAEL ANTONIO QUIROGA SALAS",ciudad:"",linea:""},{nombre:"Lucia Fernandez Gil",pago:"v3",pagador:"PEDRO RAMOS LARA",ciudad:"",linea:""}]});
 const rafa=await ped("UNE02","Rafael A Quiroga S",180000,"2026-12-27 18:40");
 await db.exec(`insert into bol_cupos (evento_id,compra_id,n,nombre) values ('${UE}','${rafa}',1,'Rafael Antonio Quiroga Salas'),('${UE}','${rafa}',2,'Ana Ruiz Prado'),('${UE}','${rafa}',3,'Tomas Vega Rios')`);
 await ped("UNE03","Pedro Ramos Lara",60000,"2026-12-27 18:45");
 // nombre completo: pagó días antes de hacer el pedido y no hay lectura de la IA
 await rpc(U.royal,"bol_cargar",{p_evento:UE,p_pagos:[pago("v4","VALENTINA ANDREA ROJAS MEJIA",60000,"2026-12-22 20:04"),pago("v5","SOFIA RUIZ",60000,"2026-12-22 20:10")],p_asistentes:[]});
 await ped("UNE04","Valentina Andrea Rojas Mejia",60000,"2026-12-28 08:13");
 await ped("UNE05","Sofia Ruiz",60000,"2026-12-28 08:20");
 // segunda compra: su pago quedó sumado a la compra anterior, que ya estaba pagada sin él
 const m0=(await db.query(`insert into bol_compras (evento_id,grupo,titular,ref,estado,cantidad,total,correo,creado) values ('${UE}','CLARA INES DUARTE','Clara Ines Duarte Rincon','UNE06','pagada',1,60000,'clara@ejemplo.co','2026-12-26 09:50-05') returning id`)).rows[0].id;
 await pagoDirecto("w1",m0,"CLARA INES DUARTE",60000,"2026-12-26 10:05");await pagoDirecto("w2",m0,"CLARA INES DUARTE",60000,"2026-12-26 16:16");
 await ped("UNE07","Clara Ines Duarte Rincon",60000,"2026-12-26 16:10","clara@ejemplo.co");
 const l0=(await db.query(`insert into bol_compras (evento_id,grupo,titular,ref,estado,cantidad,total,correo,creado) values ('${UE}','LUISA PAZ GIL','Luisa Paz Gil','UNE08','pagada',1,60000,'luisa@ejemplo.co','2026-12-26 09:00-05') returning id`)).rows[0].id;
 await pagoDirecto("w3",l0,"LUISA PAZ GIL",60000,"2026-12-26 09:10");
 await ped("UNE09","Luisa Paz Gil",60000,"2026-12-26 11:00","luisa@ejemplo.co");
 r=await unir();check(r===2,"Cada lectura del archivo ya une lo que puede: esta pasada une los 2 que quedaban",r);
 r=await est("UNE01");check(r.estado==="pagada"&&r.cupos===3,"«MUO IBAE» del banco es «Muñoz Ibáñez»: queda pagado",r);
 r=await est("UNE02");check(r.estado==="pagada"&&r.cupos===3&&r.pagado===180000,"La compra del archivo con el nombre de quien pagó se une a su pedido",r);
 r=(await db.query(`select count(*)::int n from bol_importados where compra_id='${rafa}'`)).rows[0];check(r.n===1,"Ese nombre queda como importado del pedido",r);
 r=await rpc(U.royal,"bol_cargar",{p_evento:UE,p_pagos:[pago("v2","RAFAEL ANTONIO QUIROGA SALAS",180000,"2026-12-27 18:46")],p_asistentes:[{nombre:"Rafael Antonio Quiroga Salas",pago:"v2",pagador:"RAFAEL ANTONIO QUIROGA SALAS",ciudad:"",linea:""}]});
 check(r.nombres===0&&r.sin_lugar.length===0,"La próxima lectura del archivo no repite ni pierde ese nombre",r);
 r=await est("UNE03");check(r.estado==="pendiente","Si el archivo trae a otra persona en esa compra, no se une: sigue para revisión",r);
 r=await est("UNE04");check(r.estado==="pagada","Mismo nombre completo: se une aunque pagó antes de hacer el pedido",r);
 r=await est("UNE05");check(r.estado==="pendiente","Con solo dos palabras y pago anterior al pedido no se adivina",r);
 r=await est("UNE07");const r0=await est("UNE06");check(r.estado==="pagada"&&r.pagado===60000&&r0.estado==="pagada"&&r0.pagado===60000,"Segunda compra: su pago pasa al pedido nuevo y la primera sigue pagada",{r,r0});
 r=await est("UNE09");check(r.estado==="pendiente","Si la primera compra quedaría sin pagar, no se le quita el pago",r);
 r=(await db.query(`select count(*)::int n from bol_registro where evento_id='${UE}' and texto like '%compra anterior UNE06%'`)).rows[0];check(r.n===1,"Queda en el historial de dónde salió el pago",r);
 // subir el comprobante a un pedido ya hecho: con la lectura de la IA se une de una vez
 await rpc(U.royal,"bol_cargar",{p_evento:UE,p_pagos:[pago("v6","NORA LIMA",60000,"2026-12-20 21:05")],p_asistentes:[]});
 const pn=await rpc(null,"bol_pedir",{p_evento:UE,p_nombre:"Nora Lima",p_correo:"nora.lima@ejemplo.co",p_clave:"nora-1234",p_cantidad:1});
 const F1="data:image/jpeg;base64,Tk9SQQ==";
 const lec=(await db.query(`insert into bol_lecturas (evento_id,origen,huella,legible,exitosa,valor,pagado,llave_ok) values ('${UE}','oN',privado.bol_huella('${F1}'),true,true,60000,'2026-12-20 21:05-05',true) returning id`)).rows[0].id;
 r=await rpc(null,"bol_subir_comprobante",{p_token:pn.token,p_foto:F1,p_lectura:lec});
 check(r.ok&&r.pagada===true,"Al subir el comprobante con la lectura, el pedido queda pagado en ese momento",r);
 r=(await db.query(`select usada is not null u, compra_id is not null c from bol_lecturas where id='${lec}'`)).rows[0];check(r.u&&r.c,"La lectura queda usada y ligada al pedido",r);
 const pn2=await rpc(null,"bol_pedir",{p_evento:UE,p_nombre:"Otra Persona",p_correo:"otra.persona@ejemplo.co",p_clave:"otra-1234",p_cantidad:1});
 r=await rpc(null,"bol_subir_comprobante",{p_token:pn2.token,p_foto:F1});check(/ya se usó/.test(r.error||""),"El mismo comprobante no sirve para otra compra",r);
 r=await rpc(null,"bol_subir_comprobante",{p_token:pn2.token,p_foto:"data:image/jpeg;base64,T1RSQQ=="});check(r.ok&&r.pagada===false,"Sin lectura ni pago, el comprobante se sube y el pedido sigue pendiente",r);
}
console.log(`\nRESUMEN boletas: ${ok} PASS · ${mal} FAIL`);process.exit(mal?1:0);
