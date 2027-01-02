// Lectura del comprobante con IA (migración 0018 y Edge Function boletas-comprobante), sin llamar a Claude: la IA se simula.
// Uso: node pruebas/boletas-ia.mjs · Todos los nombres y pagos son inventados.
import {crearBase,U} from './boletas-base.mjs';
import {leerComprobante,manejar,datosDe,ESQUEMA} from '../supabase/functions/boletas-comprobante/logica.ts';
let ok=0,mal=0;const check=(c,m,d)=>{c?ok++:mal++;console.log((c?'PASS ':'FAIL ')+m+(!c&&d!=null?'  :: '+JSON.stringify(d).slice(0,300):''))};
const {db,rpc}=await crearBase();
const E='elite-2027',co=t=>'c'+t+'@ejemplo.co',cl=t=>'clave-'+t.slice(-3);
const FOTO=n=>'data:image/jpeg;base64,'+Buffer.from('foto-'+n).toString('base64');
const huella=async t=>(await db.query(`select privado.bol_huella($1) h`,[t])).rows[0].h;
const srv=async(f,a)=>{await db.exec('begin; set local role service_role');try{const k=Object.keys(a);const r=(await db.query(`select public.${f}(${k.map((x,i)=>`${x} => $${i+1}`).join(',')}) r`,k.map(x=>typeof a[x]==='object'&&a[x]?JSON.stringify(a[x]):a[x]))).rows[0].r;await db.exec('commit');return r}catch(e){await db.exec('rollback');return {fallo:e.message}}};
const permiso=async(n,o='ip1')=>srv('bol_lectura_permiso',{p_evento:E,p_origen:o,p_huella:await huella(FOTO(n))});
const guardar=async(n,d,o='ip1')=>srv('bol_lectura_guardar',{p_evento:E,p_origen:o,p_huella:await huella(FOTO(n)),p_datos:d});
const lee=(x={})=>({legible:true,exitosa:true,valor:60000,fecha:'2026-12-20',hora:'22:13',llave:'@LeadershipGE',operacion:'OP-1',banco:'Bancolombia',...x});
const recl=(n,c,x={})=>rpc(null,'bol_reclamar',{p_evento:E,p_nombre:n,p_monto:60000,p_fecha:'2026-12-20 22:13',p_correo:co(c),p_clave:cl(c),...x});
const conf=async t=>(await db.query(`select privado.bol_confirmada($1) c`,[t.split('.')[1]])).rows[0].c;

console.log('### Permisos');
let r=await permiso('a');check(/no está abierta/.test(r.error),'Con la asignación cerrada no lee nada',r);
r=await rpc(null,'bol_lectura_permiso',{p_evento:E,p_origen:'x',p_huella:'x'});check(r.fallo,'La página no puede llamar el permiso directo',r);
r=await rpc(null,'bol_lectura_guardar',{p_evento:E,p_origen:'x',p_huella:'x',p_datos:{}});check(r.fallo,'Ni guardar lecturas inventadas',r);
r=await rpc(U.royal,null,null,'select * from bol_lecturas');check(r.fallo,'Nadie lee la tabla de lecturas',r);
await rpc(U.royal,'bol_evento_guardar',{p:{id:E,nombre:'Élite Immersion 2027',precio:60000,cupos:2000,llave:'@leadershipge',venta:true,abierto:true}});
const bloque=Array.from({length:12},(_,i)=>({id:'b'+i,pagador:'Grupo Numero'+i+' Vivo',monto:60000,fecha:'2026-12-20 22:1'+(i%10),grupo:'Grupo Numero'+i+' Vivo'}));
r=await rpc(U.royal,'bol_cargar',{p_evento:E,p_pagos:bloque,p_asistentes:[]});check(r.pagos===12,'Carga 12 pagos en la misma media hora',r);
r=await permiso('a');check(r.ok,'Abierta, deja leer',r);

console.log('\n### Lectura');
const L1=await guardar('a',lee({hora:'22:13'}));check(L1.id&&L1.legible&&L1.llave_ok&&L1.valor===60000&&L1.fecha==='2026-12-20T22:13','Guarda la lectura y reconoce la llave sin importar mayúsculas',L1);
r=(await db.query(`select operacion from bol_lecturas where id=$1`,[L1.id])).rows[0];check(!('operacion' in L1)&&r.operacion==='OP-1','La página no recibe el número de operación',L1);
r=await permiso('a');check(r.lectura?.id===L1.id,'La misma foto no se vuelve a pagar: devuelve la lectura anterior',r);
r=await guardar('x',lee({fecha:'2026-13-45'}));check(r.id&&!r.legible,'Una fecha imposible no cuenta como legible',r);
r=await guardar('y',lee({llave:'@otra'}));check(r.llave_ok===false,'Otra llave no coincide',r);
r=await guardar('z',null);check(r.id&&!r.legible,'Si la IA no responde, queda guardada como no legible',r);

console.log('\n### «Ya pagué» con la lectura');
r=await recl('Grupo Numero3 Vivo','3005550103');check(r.revision,'Sin foto, la avalancha sigue pidiendo comprobante',r);
r=await recl('Grupo Numero3 Vivo','3005550103',{p_comprobante:FOTO('a'),p_lectura:L1.id});const T1=r.token;check(T1&&await conf(T1),'Foto leída que cuadra: aprobada sola, QR activo',r);
r=(await db.query(`select usada is not null u, compra_id is not null c from bol_lecturas where id=$1`,[L1.id])).rows[0];check(r.u&&r.c,'La lectura queda usada y ligada a la compra',r);
r=(await db.query(`select estado from bol_reclamos where compra_id=$1`,[T1.split('.')[1]])).rows[0];check(r?.estado==='aprobado','El caso no llega a «Por resolver»',r);
r=await permiso('a');check(/ya se usó/.test(r.error),'La misma foto ya no se puede leer otra vez',r);
const L2=await guardar('b',lee({hora:'22:14'}));check(L2.repetido,'Otra foto con el mismo número de operación sale como repetida',L2);
r=await recl('Grupo Numero4 Vivo','3005550104',{p_comprobante:FOTO('b'),p_lectura:L2.id,p_fecha:'2026-12-20 22:14'});check(/ya se usó/.test(r.error),'Y no sirve para otra compra',r);
const L3=await guardar('c',lee({hora:'22:14',operacion:'OP-3',valor:50000}));
r=await recl('Grupo Numero4 Vivo','3005550104',{p_comprobante:FOTO('c'),p_lectura:L3.id,p_fecha:'2026-12-20 22:14'});const T3=r.token;check(T3&&!await conf(T3),'Si el valor leído no es el escrito, va al equipo',r);
const L4=await guardar('d',lee({hora:'22:15',operacion:'OP-4'}));
r=await recl('Grupo Numero5 Vivo','3005550105',{p_comprobante:FOTO('otra'),p_lectura:L4.id,p_fecha:'2026-12-20 22:15'});const T4=r.token;check(T4&&!await conf(T4),'Si la foto subida no es la que se leyó, va al equipo',r);
const L5=await guardar('e',lee({hora:'22:16',operacion:'OP-5',exitosa:false}));
r=await recl('Grupo Numero6 Vivo','3005550106',{p_comprobante:FOTO('e'),p_lectura:L5.id,p_fecha:'2026-12-20 22:16'});const T5=r.token;check(T5&&!await conf(T5),'Un comprobante que no dice exitosa va al equipo',r);
const L6=await guardar('f',lee({hora:'22:27',operacion:'OP-6'}));
r=await recl('Grupo Numero7 Vivo','3005550107',{p_comprobante:FOTO('f'),p_lectura:L6.id,p_fecha:'2026-12-20 22:27'});const T6=r.token;check(T6&&!await conf(T6),'Si la hora leída está lejos del abono del archivo, va al equipo',r);
const L7=await guardar('g',lee({fecha:'2026-12-23',hora:'09:00',operacion:'OP-7',valor:120000}));
r=await rpc(null,'bol_reclamar',{p_evento:E,p_nombre:'Nadie Pago Aun',p_monto:120000,p_fecha:'2026-12-23 09:00',p_correo:co('3005550108'),p_clave:cl('3005550108'),p_comprobante:FOTO('g'),p_lectura:L7.id});const T7=r.token;
r=await rpc(null,'bol_compra',{p_token:T7});check(r.estado==='verificando'&&r.cupos.length===2,'Pago que aún no está en el archivo: pedido con sus cupos',r);
r=(await db.query(`select usada is not null u from bol_lecturas where id=$1`,[L7.id])).rows[0];check(r.u,'Y su comprobante ya no sirve para otra compra',r);

console.log('\n### Por WhatsApp');
{const sha=async b=>'wa'+Buffer.from(b).toString('hex');let n=0,D=lee({hora:'22:18',operacion:'OP-WA'});
const d={huella:sha,permiso:(e,o,h)=>srv('bol_lectura_permiso',{p_evento:e,p_origen:o,p_huella:h}),guardar:(e,o,h,x)=>srv('bol_lectura_guardar',{p_evento:e,p_origen:o,p_huella:h,p_datos:x}),leer:async()=>{n++;return D}};
const W=(b,m='image/jpeg')=>leerComprobante(E,'wa1',new Uint8Array(b),m,d);
r=await srv('asistente_boletas',{});check(r.find(e=>e.asignacion_abierta)?.id===E,'El servidor sabe cuál evento está abierto',r);
r=await W([1,2]);check(r.legible&&r.valor===60000&&!r.repetido&&n===1,'El bot lee la foto',r);
r=await W([1,2]);check(r.legible&&n===1,'La misma foto no se vuelve a pagar',n);
const P=await guardar('wa',D);check(P.legible&&!P.repetido,'Leerla por WhatsApp no impide subirla después en la página',P);
r=await recl('Grupo Numero8 Vivo','3005550109',{p_comprobante:FOTO('wa'),p_lectura:P.id,p_fecha:'2026-12-20 22:18'});check(r.token&&await conf(r.token),'Y la página la aprueba normal',r);
r=await W([1,2]);check(r.repetido,'Después, el bot dice que ya está registrada',r);
r=await W([1],'image/heic');check(/Solo puedo leer/.test(r.error),'Otro tipo de archivo: lo dice',r);}

console.log('\n### Límites');
for(let i=0;i<20;i++)await guardar('lim'+i,null,'ip-abuso');
r=await permiso('lim-nueva','ip-abuso');check(/muchos intentos/.test(r.error),'Más de 20 lecturas en una hora desde el mismo lugar se frenan',r);
r=await permiso('lim-nueva','ip-otra');check(r.ok,'Sin frenar a los demás',r);

console.log('\n### Función (sin Claude)');
const deps=(x={})=>{const v={llamadas:0};return [v,{huella:async t=>'h'+t.length,permiso:async()=>({ok:true}),guardar:async(e,o,h,d)=>({id:'L',legible:!!d?.legible,d}),leer:async()=>{v.llamadas++;return lee()},...x}]};
let [v,d]=deps();r=await manejar({evento:E,foto:'data:text/html;base64,AAAA'},'o',d);check(r.error&&v.llamadas===0,'Rechaza lo que no es una foto JPEG',r);
r=await manejar({evento:E,foto:'data:image/jpeg;base64,'+'A'.repeat(700001)},'o',d);check(r.error&&v.llamadas===0,'Y una foto demasiado grande',r);
[v,d]=deps({permiso:async()=>({error:'cerrado'})});r=await manejar({evento:E,foto:FOTO(1)},'o',d);check(r.error==='cerrado'&&v.llamadas===0,'Sin permiso no llama a la IA',r);
[v,d]=deps({permiso:async()=>({lectura:{id:'vieja'}})});r=await manejar({evento:E,foto:FOTO(1)},'o',d);check(r.id==='vieja'&&v.llamadas===0,'Foto ya leída: no se paga otra lectura',r);
[v,d]=deps();r=await manejar({evento:E,foto:FOTO(1)},'o',d);check(r.legible&&v.llamadas===1,'Foto nueva: la lee una vez y la guarda',r);
[v,d]=deps({leer:async()=>{throw new Error('caída')}});r=await manejar({evento:E,foto:FOTO(1)},'o',d);check(r.id&&!r.legible,'Si la IA falla, guarda sin datos y la página pide escribirlos',r);
const txt=o=>({stop_reason:'end_turn',content:[{type:'thinking',thinking:''},{type:'text',text:JSON.stringify(o)}]});
check(datosDe(txt(lee({valor:59999.6})))?.valor===60000,'Lee el JSON de la respuesta');
check(datosDe({stop_reason:'refusal',content:[]})===null,'Una negativa no da datos');
check(datosDe({stop_reason:'max_tokens',content:[{type:'text',text:'{"legible":tr'}]})===null,'Una respuesta cortada no da datos');
check(datosDe({stop_reason:'end_turn',content:[{type:'text',text:'hola'}]})===null,'Un texto suelto no da datos');
check(ESQUEMA.additionalProperties===false&&ESQUEMA.required.length===Object.keys(ESQUEMA.properties).length,'El esquema pide todos los campos y nada más');

console.log(`\nRESUMEN boletas-ia: ${ok} PASS · ${mal} FAIL`);process.exit(mal?1:0);
