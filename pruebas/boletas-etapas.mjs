// Precio por etapas y cierre de la venta.
import {crearBase,U} from './boletas-base.mjs';
let ok=0,mal=0;const check=(c,n,x)=>{c?ok++:mal++;console.log((c?'PASS ':'FAIL ')+n+(c?'':' → '+JSON.stringify(x)))};
const {db,rpc}=await crearBase();const E='elite-2027';
const q=async s=>(await db.query(s)).rows;
await db.exec(`update bol_eventos set venta=true, abierto=true, precio=60000 where id='${E}'`);
let r=await rpc(U.capCali,'bol_venta_ajustes',{p_evento:E,p_hasta:null,p_precio2:90000,p_desde:'2030-01-01T00:00:00-05:00'});check(r.fallo,'Un capitán de mesa no cambia el precio del evento general',r);
r=await rpc(U.royal,'bol_venta_ajustes',{p_evento:E,p_hasta:null,p_precio2:90000,p_desde:null});check(/fecha/.test(r.error),'Nuevo precio sin fecha: pide la fecha',r);
r=await rpc(U.royal,'bol_venta_ajustes',{p_evento:E,p_hasta:null,p_precio2:90000,p_desde:'2020-01-01T00:00:00-05:00'});check(/ya pasó/.test(r.error),'No deja poner un cambio de precio en el pasado',r);
r=await rpc(U.royal,'bol_venta_ajustes',{p_evento:E,p_hasta:null,p_precio2:90000,p_desde:'2030-01-01T00:00:00-05:00'});check(r.ok,'Royal programa el nuevo precio',r);
r=await rpc(null,'bol_evento',{p_evento:E});check(r.precio===60000&&r.sube?.precio===90000,'La página muestra el precio de hoy y cuándo sube',r);
// el cambio ya rige: se corre la fecha (como si hubiera llegado el día)
await db.exec(`update bol_eventos set precio2_desde='2026-12-21 00:00-05' where id='${E}'`);
r=await rpc(null,'bol_evento',{p_evento:E});check(r.precio===90000&&!r.sube,'Después de la fecha la página cobra $90.000',r);
const P=(id,n,m,f)=>({id,pagador:n,monto:m,fecha:f,grupo:n});
r=await rpc(U.royal,'bol_cargar',{p_evento:E,p_pagos:[P('a1','ANA ANTES PAGO',120000,'2026-12-20 10:00'),P('d1','DIEGO DESPUES PAGO',180000,'2026-12-22 10:00'),P('d2','DORA DESPUES ABONO',120000,'2026-12-22 11:00')],p_asistentes:[]});
const cup=async n=>(await q(`select count(*)::int c from bol_cupos k join bol_compras c on c.id=k.compra_id where c.grupo='${n}'`))[0].c;
check(await cup('ANA ANTES PAGO')===2,'Pago de antes del cambio: $120.000 son 2 entradas',await cup('ANA ANTES PAGO'));
check(await cup('DIEGO DESPUES PAGO')===2,'Pago de después: $180.000 son 2 entradas',await cup('DIEGO DESPUES PAGO'));
check(await cup('DORA DESPUES ABONO')===1,'Pago de después: $120.000 es 1 entrada y queda abono',await cup('DORA DESPUES ABONO'));
r=await rpc(null,'bol_pedir',{p_evento:E,p_nombre:'Rosa Prueba',p_correo:'rosa@ejemplo.co',p_clave:'clave-rosa-1',p_cantidad:2});
const t=(await q(`select total from bol_compras where titular='Rosa Prueba'`))[0]?.total;check(t===180000,'Un pedido nuevo cobra el precio vigente',{r,t});
// cierre
r=await rpc(U.royal,'bol_venta_ajustes',{p_evento:E,p_hasta:'2026-12-23T00:00:00-05:00',p_precio2:90000,p_desde:'2026-12-21T00:00:00-05:00'});check(r.ok,'Se puede poner la fecha de cierre (sin tocar el precio ya vigente)',r);
r=await rpc(null,'bol_evento',{p_evento:E});check(r.venta===false&&r.cerrada===true,'Después del cierre la página dice que la venta cerró',r);
r=await rpc(null,'bol_pedir',{p_evento:E,p_nombre:'Luis Tarde',p_correo:'luis@ejemplo.co',p_clave:'clave-luis-1',p_cantidad:1});check(r.error||r.fallo,'Después del cierre no entran pedidos',r);
console.log(`\nRESUMEN boletas-etapas: ${ok} PASS · ${mal} FAIL`);process.exit(mal?1:0);
