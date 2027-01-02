// Lectura automática del archivo de control contra la base embebida, con un Google falso. Uso: node pruebas/boletas-pagos.mjs
import fs from 'fs';import {generateKeyPairSync,createVerify} from 'crypto';import {crearBase,U} from './boletas-base.mjs';import {leer,pagosDe,asistentesDe} from '../supabase/functions/boletas-pagos/logica.ts';
const R=[];const check=(c,m,d)=>{R.push(!!c);console.log((c?'PASS ':'FAIL ')+m+(!c&&d!=null?'  :: '+JSON.stringify(d).slice(0,500):''))};
const {db,rpc}=await crearBase(),E='elite-2027',HOJA='hoja-de-ejemplo-000000000';const eq=()=>rpc(U.royal,'bol_equipo',{p_evento:E});
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});const cuenta={client_email:'lector@ejemplo.iam',private_key:privateKey.export({type:'pkcs8',format:'pem'})};
const f=ms=>{const d=new Date(Date.now()-5*36e5+ms).toISOString();return `${d.slice(8,10)}/${d.slice(5,7)}/${d.slice(0,4)} ${d.slice(11,16)}`};
const T=['Fecha del pago','Pagador','Monto (COP)','Grupo de compra','ID del correo','Estado del aviso'];let pagos=[['Control de pagos'],T,['18/12/2026 9:05','CARLOS VEGA','$120.000','','aviso00001','Recibido'],['18/12/2026 9:06','PRUEBA','$1.000','','aviso00002','Prueba'],['','SIN FECHA','$60.000','','aviso00003','']],asis=[['Nombre asistente','Pagador según banco','Ciudad','ID(s) avisos','Línea de auspicio'],['Zoe Luna','CARLOS VEGA','Cali','aviso00001',''],['Pendiente','CARLOS VEGA','','aviso00001','']];
let estado=200,pedidos=[];const ctx={cuenta,hojas:async()=>(await db.query('select public.bol_hojas() r')).rows[0].r,leida:async(...a)=>(await db.query('select public.bol_hoja_leida($1,$2,$3,$4) r',[a[0],JSON.stringify(a[1]),JSON.stringify(a[2]),a[3]])).rows[0].r,
 fetch:async(u,i={})=>{pedidos.push([i.method||'GET',u,i]);return u.includes('oauth2')?Response.json({access_token:'tk'}):estado!==200?new Response('{}',{status:estado}):Response.json({valueRanges:[{values:pagos},{values:asis}]})}};
const ev=x=>rpc(U.royal,'bol_evento_guardar',{p:{id:E,nombre:'Élite Immersion 2027',precio:60000,cupos:2000,llave:'@leadershipge',venta:true,abierto:true,...x}});

let r=await leer(ctx);check(r.omitido&&!pedidos.length,'Sin archivo configurado no llama a Google',r);
r=await ev({hoja:'x'});check(/enlace completo/.test(r.error),'Rechaza un enlace que no es del archivo',r);await ev({hoja:HOJA});
r=await rpc(null,'bol_pedir',{p_evento:E,p_nombre:'Luisa Prado',p_correo:'luisa@ejemplo.co',p_clave:'secreta1',p_cantidad:2});const tk=r.token;
r=await leer(ctx);let e=await eq();check(e.pagos===1&&e.recaudo===120000,'Carga el pago y deja fuera la prueba y la fila sin fecha',e.recaudo);
check(e.compras.find(c=>c.titular==='CARLOS VEGA').cupos.map(k=>k.nombre).join()==='Zoe Luna,','Trae el nombre que ya estaba y deja el otro cupo libre');check(/SIN FECHA/.test(e.evento.hoja_error)&&e.evento.hoja_en,'El panel dice qué fila hay que corregir',e.evento.hoja_error);
const [h,c,s]=new URLSearchParams(pedidos[0][2].body).get('assertion').split('.');check(createVerify('RSA-SHA256').update(h+'.'+c).verify(publicKey,s,'base64url')&&/spreadsheets\.readonly/.test(Buffer.from(c,'base64url')),'Entra con permiso de solo lectura, bien firmado');
check(pedidos.every(p=>p[0]==='GET'||p[1].includes('oauth2')),'Nunca escribe en el archivo');
pagos=[pagos[0],T,pagos[2],[f(6e4),'LUISA MARIA PRADO GIL','$120.000','','aviso00004','Recibido']];await leer(ctx);r=await rpc(null,'bol_compra',{p_token:tk});check(r.estado==='lista'&&r.cupos.length===2,'El pedido de la página se confirma solo cuando el abono aparece en el archivo',r);
e=await eq();check(e.evento.hoja_error===null,'Corregido el archivo, el aviso se quita');await leer(ctx);r=await eq();check(r.pagos===2&&r.recaudo===e.recaudo,'Leerlo otra vez no duplica');
pagos=[pagos[0],T,['18/12/2026 9:05','CARLOS VEGA','$60.000','','aviso00001','']];await leer(ctx);e=await eq();check(e.pagos===2&&/Ya no están en el archivo: LUISA/.test(e.evento.hoja_error)&&/Cambió el valor de: CARLOS/.test(e.evento.hoja_error),'Si borran o cambian un pago, avisa y no quita cupos',e.evento.hoja_error);
const antes=e.evento.hoja_en;estado=403;await leer(ctx);e=await eq();check(/permiso/.test(e.evento.hoja_error)&&e.evento.hoja_en===antes&&e.pagos===2,'Si pierde el permiso, avisa y conserva todo',e.evento.hoja_error);
estado=200;pagos=[['otra cosa']];await leer(ctx);e=await eq();check(/títulos/.test(e.evento.hoja_error)&&e.pagos===2,'Si cambian los títulos, no carga nada',e.evento.hoja_error);
await ev({});e=await eq();check(e.evento.hoja===HOJA,'Editar otra cosa del evento no suelta el archivo');
for(const u of [null,U.royal]){r=await rpc(u,'bol_hoja_leida',{p_evento:E,p_pagos:[],p_asistentes:[],p_error:'x'});check(r.fallo,'Solo el servidor entrega lecturas: '+(u?'ROYAL':'anónimo'),r)}
await db.query("update public.bol_eventos set inicio=now()-interval '9 days' where id=$1",[E]);pedidos=[];await leer(ctx);check(!pedidos.length,'Pasado el evento deja de leer');

// La página y el servidor leen igual
const H=fs.readFileSync(new URL('../public/boletas.html',import.meta.url),'utf8');const cod=H.slice(H.indexOf('export function tabla'),H.indexOf('let evAct=null')).replace(/export /g,'');const {leerPagos,leerAsistentes}=new Function('const dig=s=>String(s).replace(/\\D/g,"");'+cod+'return {leerPagos,leerAsistentes}')();
const V=[['x'],T,['1/2/2027 7:05','ANA "LA" RÍOS','$1.260.000,00','GRUPO','id1',''],['','B','$1','','id2',''],['2/2/2027 17:05:33','C D','60000','','id3',''],['46380,59028','E F','$60.000,00','','id4',''],['46380','G H','$60.000','','id5','']],tsv=v=>v.map(r=>r.map(c=>/["\t\n]/.test(c)?'"'+c.replace(/"/g,'""')+'"':c).join('\t')).join('\n');
check(JSON.stringify(leerPagos(tsv(V)))===JSON.stringify(pagosDe(V))&&JSON.stringify(leerAsistentes(tsv(asis)))===JSON.stringify(asistentesDe(asis)),'La página y el servidor leen la hoja igual',[leerPagos(tsv(V)),pagosDe(V)]);
check(pagosDe(V).pagos.filter(p=>/id[45]/.test(p.id)).map(p=>p.fecha).join()==='2026-12-24 14:10,2026-12-24 00:00','Lee la fecha aunque la celda haya perdido el formato',pagosDe(V));
console.log(`\nRESUMEN boletas-pagos: ${R.filter(Boolean).length} PASS · ${R.filter(x=>!x).length} FAIL`);process.exit(R.every(Boolean)?0:1);
