// Alertas de la boletería: qué casos se detectan en la base, que cada uno se avisa una sola vez, y los correos.
import {crearBase} from './boletas-base.mjs';
import {procesar, correoDe} from '../supabase/functions/boletas-alertas/logica.ts';
let ok=0,mal=0;const check=(c,m,x)=>{if(c){ok++;console.log('PASS',m)}else{mal++;console.log('FAIL',m,x===undefined?'':JSON.stringify(x).slice(0,500))}};
const {db,rpc}=await crearBase();
const srv=async(sql,p=[])=>{await db.exec('begin; set local role service_role');try{const r=await db.query(sql,p);await db.exec('commit');return r.rows}catch(e){await db.exec('rollback');return {fallo:e.message}}};
const E='alertas-2027';
await db.exec(`insert into bol_eventos(id,nombre,precio,cupos,venta,abierto,hoja,hoja_en,hoja_error,lugar,inicio,dias,llave_breb)
  values ('${E}','Evento Alertas',60000,3,true,true,'abcdefghijklmnopqrstuvwxyz','${new Date(Date.now()-3600e3).toISOString()}','Falta la hoja «Pagos»','Bogotá','2027-01-16 05:00+00',2,'@llave');
 insert into bol_cuentas(correo,clave,celular) values ('ana@x.com','x','3001112233');
 insert into bol_compras(id,evento_id,grupo,titular,correo,ref,estado,cantidad,total,comprobante,comprobante_en) values
  ('00000000-0000-0000-0000-00000000a001','${E}','ANA RUIZ','Ana Ruiz','ana@x.com','PANA0001','pendiente',2,120000,'data:image/jpeg;base64,x','${new Date(Date.now()-3*3600e3).toISOString()}'),
  ('00000000-0000-0000-0000-00000000a002','${E}','LUIS PAZ','Luis Paz',null,'PLUI0002','pendiente',1,60000,null,null),
  ('00000000-0000-0000-0000-00000000a003','${E}','JOSE ABONO X','Jose Mora',null,null,'pagada',null,null,null,null);
 insert into bol_pagos(id,evento_id,compra_id,pagador,monto,pagado) values
  ('p1','${E}','00000000-0000-0000-0000-00000000a002','LUIS PAZ',20000,now()),
  ('p2','${E}','00000000-0000-0000-0000-00000000a003','JOSE MORA',45000,now());
 insert into bol_reclamos(evento_id,nombre,monto,pagado,correo,comprobante) values ('${E}','Marta Gil',60000,now(),'marta@x.com','data:x');
 insert into bol_mensajes(evento_id,correo,de,texto) values ('${E}','ana@x.com','comprador','No me sale el QR'),('${E}','ana@x.com','comprador','¿Me ayudan?');
 insert into bol_fallas(evento_id,donde,mensaje,origen) values ('${E}','portal','TypeError: x is undefined','o1');`);

// Permisos
let r=await rpc(null,'bol_alertas_por_enviar',{});check(r.fallo,'Anónimo no puede pedir las alertas',r);
r=await rpc('00000000-0000-0000-0000-00000000000b','bol_alertas_por_enviar',{});check(r.fallo,'Un usuario de la plataforma tampoco',r);
r=await rpc(null,'bol_alerta_ayuda',{p_tel:'1',p_nombre:'x',p_correo:'',p_resumen:'x'});check(r.fallo,'Anónimo no puede crear avisos de ayuda',r);

// Detección
r=(await srv(`select public.bol_alertas_por_enviar() r`))[0].r;
const tipos=r.map(a=>a.clave.split(':')[0]).sort();
check(['chat','comprobante','falla','falta','hoja','reclamo','suelto','vieja'].every(t=>tipos.includes(t)),'Detecta archivo con error, lectura detenida, comprobantes, pagos y mensajes',tipos);
const falta=r.find(a=>a.clave.startsWith('falta:'));
check(/Pagó \$20\.000 de \$60\.000\. Faltan \$40\.000/.test(falta?.detalle),'Dinero incompleto con valores en pesos',falta);
const chat=r.find(a=>a.clave.startsWith('chat:'));
check(/No me sale el QR/.test(chat?.detalle)&&/¿Me ayudan\?/.test(chat?.detalle)&&/3001112233/.test(chat?.detalle),'El mensaje del comprador trae el texto y su WhatsApp',chat);
const comp=r.find(a=>a.clave.startsWith('comprobante:'));
check(/PANA0001/.test(comp?.detalle)&&/\$120\.000/.test(comp?.detalle),'Comprobante sin pago después de 2 horas',comp);
check(!r.some(a=>a.clave.startsWith('cupos:')),'Sin exceso de cupos no avisa');

// Una sola vez
await srv(`select public.bol_alertas_enviadas($1::text[], null)`,[r.map(a=>a.clave)]);
r=(await srv(`select public.bol_alertas_por_enviar() r`))[0].r;check(r.length===0,'Lo ya avisado no se repite',r.map(a=>a.clave));
// Cambia el caso: vuelve a avisar
await db.exec(`insert into bol_pagos(id,evento_id,compra_id,pagador,monto,pagado) values ('p3','${E}','00000000-0000-0000-0000-00000000a002','LUIS PAZ',20000,now());
 insert into bol_mensajes(evento_id,correo,de,texto) values ('${E}','ana@x.com','comprador','¿Hola?');`);
r=(await srv(`select public.bol_alertas_por_enviar() r`))[0].r;
check(r.length===2&&r.some(a=>/Faltan \$20\.000/.test(a.detalle))&&r.some(a=>/¿Hola\?/.test(a.detalle)),'Nuevo abono o nuevo mensaje: avisa otra vez',r.map(a=>a.titulo));
// Error al enviar: se reintenta
await srv(`select public.bol_alertas_enviadas($1::text[], 'smtp caído')`,[r.map(a=>a.clave)]);
r=(await srv(`select public.bol_alertas_por_enviar() r`))[0].r;check(r.length===2,'Si el correo falló, se intenta otra vez',r.length);
await srv(`select public.bol_alertas_enviadas($1::text[], null)`,[r.map(a=>a.clave)]);

// Ayuda desde WhatsApp
for(let i=0;i<4;i++){r=(await srv(`select public.bol_alerta_ayuda('+57 300 999 8877','Ana Ruiz','ana@x.com','Pagó y no aparece') r`))[0].r;}
check(r.ok===true,'El asistente pasa casos al equipo',r);
r=(await srv(`select public.bol_alerta_ayuda('573009998877','Ana Ruiz','','otra') r`))[0].r;check(r.ok===false&&r.motivo==='ya_avisado','Máximo 4 avisos por número al día',r);
r=(await srv(`select public.bol_alerta_ayuda('573001110000','','',' ') r`))[0].r;check(r.ok===false,'Sin resumen no avisa',r);
r=(await srv(`select public.bol_alertas_por_enviar() r`))[0].r;
const ay=r.filter(a=>a.tipo==='ayuda');check(ay.length===4&&/WhatsApp: \+573009998877/.test(ay[0].detalle)&&/Ana Ruiz/.test(ay[0].titulo),'Los avisos de ayuda llegan con nombre y WhatsApp',ay[0]);

// Datos del evento para el asistente
r=(await srv(`select public.asistente_boletas() r`))[0].r;
check(r.length===1&&r[0].precio_hoy===60000&&r[0].llave_breb==='@llave'&&r[0].inicio==='2027-01-16','El asistente conoce el evento abierto, el precio de hoy y la llave',r);

// Correos
{
  const env=[],marcas=[];
  const lista=n=>Array.from({length:n},(_,i)=>({clave:'ayuda:573001234567:'+i,tipo:'ayuda',titulo:'Pide ayuda: Ana <b>',detalle:'Pagó y no aparece'}));
  let x=await procesar({pendientes:async()=>lista(2),marcar:async(c,e)=>marcas.push([c,e]),enviar:async m=>env.push(m),para:['a@x.com','b@x.com'],panel:'https://app/boletas#equipo'});
  check(x.enviadas===2&&env.length===2&&env[0].para.length===2,'Un correo por alerta, a todo el equipo',x);
  check(/wa\.me\/573001234567/.test(env[0].html)&&/&lt;b&gt;/.test(env[0].html)&&/🆘/.test(env[0].asunto),'El correo de ayuda trae el botón de WhatsApp y escapa el texto',env[0].asunto);
  env.length=0;x=await procesar({pendientes:async()=>lista(9),marcar:async(c,e)=>marcas.push([c,e]),enviar:async m=>env.push(m),para:['a@x.com'],panel:'p'});
  check(env.length===1&&/9 casos/.test(env[0].asunto),'Si llegan más de 5 a la vez, van en un solo correo',env[0]?.asunto);
  marcas.length=0;x=await procesar({pendientes:async()=>lista(1),marcar:async(c,e)=>marcas.push([c,e]),enviar:async()=>{throw new Error('SMTP caído')},para:['a@x.com'],panel:'p'});
  check(x.errores===1&&marcas[0][1]==='SMTP caído','Si el correo falla, queda marcado con el error',marcas);
  x=await procesar({pendientes:async()=>lista(1),marcar:async()=>{},enviar:async()=>{},para:[],panel:'p'});
  check(x.omitido,'Sin destinatarios no hace nada',x);
  const c=correoDe({clave:'reclamo:1',tipo:'revisar',titulo:'Comprobante por revisar: Marta',detalle:'x'},'https://app/boletas#equipo');
  check(/Abrir el panel/.test(c.html)&&/boletas#equipo/.test(c.html),'Los demás casos traen el botón al panel');
}
console.log(`\nRESUMEN alertas: ${ok} PASS · ${mal} FAIL`);process.exit(mal?1:0);
