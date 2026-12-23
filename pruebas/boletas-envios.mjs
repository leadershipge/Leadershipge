// Envío individual de entradas: la base real embebida decide a quién, y un Resend y un Meta falsos guardan lo que saldría.
// Uso: node pruebas/boletas-envios.mjs
import {crearBase,U} from './boletas-base.mjs';import {repartir,correoHTML,cuerpoWa,fechas} from '../supabase/functions/boletas-envios/logica.ts';
const R=[];const check=(c,m,d)=>{R.push(!!c);console.log((c?'PASS ':'FAIL ')+m+(!c&&d!=null?'  :: '+JSON.stringify(d).slice(0,500):''))};
const {db,rpc}=await crearBase();const E='elite-2027';const q=async(s,p)=>(await db.query(s,p)).rows;
const ev=x=>rpc(U.royal,'bol_evento_guardar',{p:{id:E,nombre:'Élite Immersion 2027',precio:60000,cupos:2000,lugar:'Bogotá',inicio:'2027-01-16T00:00:00-05:00',dias:2,llave:'@leadershipge',venta:true,abierto:true,...x}});
await db.query("update public.bol_eventos set inicio=now()+interval '20 days' where id=$1",[E]);
let N=0,salen=[],falla=null,aj={envio_real:true,solo_numeros:[]};
const ctx=x=>({tomar:async(c,s,m)=>(await q('select public.bol_envios_tomar($1::text[],$2::text[],$3) r',[c,s,m]))[0].r,
 listo:async(id,r)=>{await q('select public.bol_envios_listo($1,$2,$3,$4)',[id,r.ref??null,r.error??null,!!r.despues])},
 registrarWa:async(e,w,p)=>{await q("insert into public.wa_envios(msg_id,para,plantilla,wamid,estado) values($1,$2,$3,$4,'enviado')",['bol:'+e.id,e.destino,p,w])},
 ajustesWa:async()=>aj,png:async t=>new TextEncoder().encode('PNG'+t),correo:{clave:'re_x',de:'Boletas <b@ejemplo.co>'},wa:{token:'t',phoneId:'9'},app:'https://ejemplo.co/',
 fetch:async(u,i)=>{if(falla){const f=falla(u);if(f)return new Response(JSON.stringify({message:'no',error:{message:'no'}}),{status:f})}if(u.endsWith('/media'))return Response.json({id:'img1'});const b=JSON.parse(i.body);salen.push({u,b,h:i.headers});N++;return Response.json(u.includes('resend')?{id:'c'+N}:{messages:[{id:'w'+N}]})},...x});
const tanda=async x=>{salen=[];return repartir(ctx(x))};const mail=()=>salen.filter(s=>s.u.includes('resend')),wa=()=>salen.filter(s=>!s.u.includes('resend'));

console.log('\n### Preparar: una compra de tres, dos con datos');
await ev({});await db.query("update public.bol_eventos set inicio=now()+interval '20 days' where id=$1",[E]);
let r=await rpc(null,'bol_pedir',{p_evento:E,p_nombre:'Luisa Prado',p_celular:'3005550140',p_clave:'secreta1',p_cantidad:3,p_correo:'no es correo'});check(/correo/.test(r.error),'Rechaza un correo mal escrito',r);
r=await rpc(null,'bol_pedir',{p_evento:E,p_nombre:'Luisa Prado',p_celular:'3005550140',p_clave:'secreta1',p_cantidad:3,p_correo:'Luisa@Ejemplo.co'});const T=r.token;
await rpc(null,'bol_subir_comprobante',{p_token:T,p_foto:'data:image/jpeg;base64,'+'A'.repeat(400)});
const D=(nombre,documento,celular,correo)=>({nombre,documento,celular,correo,cargo:'No tengo mesa',ciudad:'Cali',rango:'Oro',linea:'Persona Ejemplo',autoriza:true});const pon=(n,d)=>rpc(null,'bol_cupo_accion',{p_token:T,p_n:n,p_accion:'escribir',p_datos:d});
await pon(1,D('Luisa Prado','10000001','3005550140','luisa@ejemplo.co'));await pon(2,D('Mario Sol','10000002','3005550141','mario@ejemplo.co'));
r=await tanda();check(salen.length===0,'Con el envío apagado no sale nada',salen);
await ev({envios:true});await db.query("update public.bol_eventos set inicio=now()+interval '20 days' where id=$1",[E]);
r=await tanda();check(salen.length===0,'Sin pago confirmado no sale nada',salen);

console.log('\n### Se confirma el pago');
const hoy=new Date(Date.now()-5*36e5).toISOString().slice(0,16).replace('T',' ');
await rpc(U.royal,'bol_cargar',{p_evento:E,p_pagos:[{id:'z1',pagador:'LUISA PRADO',monto:180000,fecha:hoy,grupo:'LUISA PRADO'}],p_asistentes:[]});
r=await tanda();check(mail().length===1&&wa().length===1&&/confirmado/.test(mail()[0].b.subject)&&wa()[0].b.template.name==='boleta_pago','El comprador recibe la confirmación por los dos canales',salen);
await rpc(U.royal,'bol_emitir',{p_evento:E});r=await tanda();
check(mail().length===2&&wa().length===2,'Al autorizar los QR, cada persona recibe su entrada',salen.map(s=>s.b.to));
const cu=await q('select nombre,qr,enlace from public.bol_cupos where documento is not null order by n');const de=t=>mail().find(s=>s.b.to[0]===t).b;
check(atob(de('mario@ejemplo.co').attachments[0].content)==='PNG'+cu[1].qr&&atob(de('luisa@ejemplo.co').attachments[0].content)==='PNG'+cu[0].qr,'Cada correo lleva el QR de esa persona y no el de otra');
check(de('mario@ejemplo.co').html.includes('#entrada/'+cu[1].enlace)&&!de('mario@ejemplo.co').html.includes(cu[0].enlace)&&/no necesitas ir con quien/.test(de('mario@ejemplo.co').text),'Lleva solo su enlace y dice que puede llegar por su cuenta');
let w=wa().find(s=>s.b.to==='573005550141').b.template;check(w.components[0].parameters[0].image.id==='img1'&&w.components[2].parameters[0].text===cu[1].enlace&&w.components[1].parameters[0].text==='Mario','WhatsApp lleva el QR como imagen y el botón a su entrada',w);
r=await tanda();check(salen.length===0,'No se repite');

console.log('\n### Cambios');
r=await pon(3,D('Ana Ríos','10000003','3005550142',''));check(/Falta el correo/.test(r.error),'El correo es obligatorio',r);await pon(3,D('Ana Ríos','10000003','3005550142','ana@ejemplo.co'));r=await tanda();check(mail().length===1&&wa().length===1&&wa()[0].b.to==='573005550142','Apenas completa sus datos le llega por WhatsApp y correo',salen);
await pon(3,D('Ana Ríos','','',''));r=await tanda();check(mail().length===0&&wa().length===0,'Guardar sin cambios no repite el envío',salen);
await pon(2,D('Mario Sol','','','mario2@ejemplo.co'));r=await tanda();check(mail().length===1&&mail()[0].b.to[0]==='mario2@ejemplo.co'&&wa().length===0,'Si corrige el correo, se envía al nuevo');
await rpc(null,'bol_cupo_accion',{p_token:T,p_n:2,p_accion:'liberar'});await pon(2,D('Nora Paz','10000004','3005550143','nora@ejemplo.co'));r=await tanda();check(salen.length===2&&salen.every(s=>/nora|0143/.test(JSON.stringify(s.b.to))),'Al cambiar de persona, la nueva recibe un QR propio');
r=await rpc(null,'bol_cupo',{p_enlace:cu[0].enlace});check(r.cor==='lu…@ejemplo.co','La página no muestra el correo completo',r.cor);

console.log('\n### Fallas, límites y piloto');
await db.exec("delete from bol_envios where tipo<>'pago'");falla=u=>u.includes('resend')?429:0;r=await tanda();check(r.espera===3&&r.enviados===3,'Si el correo llega a su límite del día, espera y WhatsApp sigue',r);
let f=await q("select estado,intentos from bol_envios where canal='correo' and tipo='entrada'");check(f.every(x=>x.estado==='pendiente'&&x.intentos===0),'La espera no gasta intentos',f);
falla=null;r=await tanda();check(mail().length===3,'Al día siguiente salen los que faltaban',r);
await db.exec("delete from bol_envios where tipo<>'pago'");falla=()=>500;for(let i=0;i<3;i++){await db.exec("update bol_envios set actualizado=now()-interval '1 hour'");await tanda()}
r=await rpc(U.royal,'bol_equipo',{p_evento:E});check(r.envios.errores.length===6&&r.envios.pendientes===0,'Tras 3 intentos el equipo ve quién no lo recibió',r.envios);
falla=null;r=await rpc(U.capCali,'bol_reintentar',{p_evento:E});check(r.fallo,'Capitán de una mesa no reintenta',r);r=await rpc(U.royal,'bol_reintentar',{p_evento:E});await tanda();check(r.envios===6&&salen.length===6,'Volver a intentar los envía',r);
await db.exec("update wa_envios set estado='failed' where wamid=(select ref from bol_envios where canal='whatsapp' and tipo='entrada' limit 1)");r=await rpc(U.royal,'bol_equipo',{p_evento:E});check(r.envios.errores.length===1,'Si Meta avisa que no entregó, también aparece',r.envios);
await db.exec("delete from bol_envios where tipo<>'pago'");aj={envio_real:true,solo_numeros:['3005550140']};await tanda({correo:undefined});check(wa().length===1&&wa()[0].b.to==='573005550140','En piloto, WhatsApp solo sale a los números de la lista',salen);
aj={envio_real:false};r=await tanda({correo:undefined});check(r.omitido,'Con WhatsApp apagado y sin correo no toma nada',r);aj={envio_real:true};await tanda();
r=await rpc(null,'bol_envios_tomar',{p_canales:['correo']});check(r.fallo,'Un visitante no puede pedir la lista de envíos',r);r=await rpc(U.royal,'bol_envios_tomar',{p_canales:['correo']});check(r.fallo,'Ni con sesión',r);

console.log('\n### El día antes');
await db.exec("update bol_cupos set cambiado=now()-interval '3 days'");await db.query("update bol_eventos set inicio=((now() at time zone 'America/Bogota')::date+1)::timestamp at time zone 'America/Bogota' where id=$1",[E]);
const h=+(await q("select extract(hour from now() at time zone 'America/Bogota') h"))[0].h;r=await tanda();check(salen.length===(h>=9?6:0)&&(h<9||/Mañana/.test(mail()[0].b.subject)),'Recordatorio a cada persona desde las 9:00 AM, una vez',{h,n:salen.length});r=await tanda();check(!salen.length,'No se repite el recordatorio');
await db.query("update bol_eventos set inicio=now()-interval '5 days' where id=$1",[E]);await db.exec('delete from bol_envios');await tanda();check(!salen.length,'Terminado el evento no sale nada');

console.log('\n### Textos');
check(fechas({inicio:'2027-01-16T05:00:00Z',dias:2})==='16 y 17 de enero de 2027'&&/, 2:30 PM$/.test(fechas({inicio:'2027-01-16T19:30:00Z',dias:1})),'Fechas y horas con AM y PM',fechas({inicio:'2027-01-16T19:30:00Z',dias:1}));
const x=correoHTML({tipo:'entrada',nombre:'<img src=x onerror=1>',evento:'E',inicio:null,dias:1,lugar:null,enlace:'k',qr:'q'},'https://ejemplo.co/');check(!x.html.includes('<img src=x'),'Un nombre con código no se ejecuta en el correo');
console.log(`\nRESUMEN boletas-envios: ${R.filter(Boolean).length} PASS · ${R.filter(x=>!x).length} FAIL`);process.exit(R.every(Boolean)?0:1);
