// Recorrido completo de boletas.html en un celular de 390 px contra la base embebida. Uso: node pruebas/boletas-pagina.mjs
import {createRequire} from 'module';import fs from 'fs';import {servir} from './boletas-servidor.mjs';
const require=createRequire(import.meta.url);const {chromium}=(()=>{try{const p=require('playwright-core');if(fs.existsSync(p.chromium.executablePath()))return p}catch(e){}return require('playwright')})();
let ok=0,mal=0;const check=(c,m,d)=>{c?ok++:mal++;console.log((c?'PASS ':'FAIL ')+m+(!c&&d!=null?'  :: '+String(d).slice(0,300):''))};
const S=await servir(),b=await chromium.launch(),SAL=process.env.SAL;const errs=[];
const abrir=async(ruta,uid,w=390)=>{const c=await b.newContext({viewport:{width:w,height:844},deviceScaleFactor:1.5,timezoneId:'America/Bogota',locale:'es-CO'});const p=await c.newPage();p.setDefaultTimeout(6000);p.on('pageerror',e=>errs.push(e.message));
 await p.exposeFunction('__rpc',(f,a)=>S.rpc(uid||null,f,a));await p.route(/googleapis|gstatic/,r=>r.abort());
 await p.route(/qrcode\.min\.js/,r=>r.fulfill({contentType:'text/javascript',body:'window.QRCode=function(e,o){e.dataset.qr=o.text;e.textContent="QR"};QRCode.CorrectLevel={M:0,L:1}'}));
 await p.addInitScript(u=>{window.BOL_API={rpc:async(f,a={})=>{if(window.__sinRed)throw 1;const r=await window.__rpc(f,a);return r?.fallo?{error:r.fallo}:r},entrar:async()=>!!u,ruta:()=>decodeURIComponent(location.hash.slice(1)),ir:r=>{location.hash=r},base:()=>location.origin+location.pathname}},uid||null);
 await p.goto(S.url+'#'+ruta);await p.waitForTimeout(250);return p};
const txt=p=>p.innerText('#v'),toca=async(p,t,i=0)=>{await p.getByRole('button',{name:t}).nth(i).click();await p.waitForTimeout(350)},cap=(p,n)=>SAL&&p.screenshot({path:`${SAL}/${n}.png`,fullPage:true});
const ancho=async(p,n)=>check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Sin desplazamiento lateral: '+n);
const JPG=Buffer.from(await (async()=>{const p=await b.newPage();const u=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=600;c.height=900;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,600,900);x.fillStyle='#222';x.font='40px sans-serif';x.fillText('Comprobante de ejemplo',60,120);return c.toDataURL('image/jpeg')});await p.close();return u.split(',')[1]})(),'base64');
const llena=async(p,k,n,d)=>{await p.fill(`#${k}n`,n);await p.fill(`#${k}d`,d);await p.fill(`#${k}t`,'300 555 0177');await p.fill(`#${k}c`,'Cali');await p.selectOption(`#${k}r`,'Oro');await p.check(`#${k}ok`)};

let p=await abrir('elite-2027');check(/no está abierto/.test(await txt(p)),'Antes de abrir, la página avisa');
const eq=await abrir('equipo',S.U.royal,1100);await toca(eq,'Evento',1);await eq.check('#ea');await eq.check('#ev');await toca(eq,'Guardar');await toca(eq,'Resumen');check(/venta abierta/.test(await txt(eq)),'El equipo abre la venta y la asignación');

const QP='00020101021126350014CO.COM.RBM.LLA0413@leadershipge6304ABCD';await S.db.query('update public.bol_eventos set qr_pago=$1',[QP]);
console.log('\n### Comprar, subir comprobante, poner nombres y volver');
p=await abrir('elite-2027');await ancho(p,'inicio');await cap(p,'1-inicio');
await toca(p,'Quiero comprar');await toca(p,'Agregar una entrada');check(/120\.000/.test(await txt(p)),'Calcula el total');await ancho(p,'cantidad');await cap(p,'1b-cantidad');await toca(p,'Continuar');await p.fill('#cn','Luisa Prado');await p.fill('#ct','300 555 0140');await p.fill('#ck','luisa-123');await cap(p,'1c-datos');await toca(p,'Seguir al pago');
check(await p.getAttribute('#qp','data-qr')===QP,'Pinta el QR de pago del banco');let t=await txt(p);check(/@leadershipge/.test(t)&&/120\.000/.test(t),'Muestra la llave y el valor',t);await ancho(p,'pago');await cap(p,'2-pago');
await p.setInputFiles('#sf',{name:'c.jpg',mimeType:'image/jpeg',buffer:JPG});await toca(p,'Subir comprobante');await p.waitForTimeout(300);t=await txt(p);check(/confirmando tu pago/i.test(t)&&/Cupo 2/.test(t),'Sube la foto y ya puede poner nombres',t);
await toca(p,'Escribir los datos');await llena(p,'f','Luisa Prado','1.000.001');await cap(p,'3-datos');await toca(p,'Guardar');check(/1 de 2 con datos/.test(await txt(p)),'Pone sus datos');
await toca(p,'Enviar enlace');const u=(await p.innerText('.sale p')).trim();check(/#entrada\/[0-9a-f]{64}$/.test(u),'Crea el enlace del segundo cupo',u);await ancho(p,'cupos');await cap(p,'4-cupos');
const a=await abrir(u.split('#')[1]);check(/Luisa Prado te reservó/.test(await txt(a)),'El invitado abre su enlace');await llena(a,'a','Mario Sol','1000001');await toca(a,'Confirmar mi entrada');check(/ya tiene una entrada/.test(await txt(a)),'No deja repetir documento');await a.fill('#ad','2000002');await toca(a,'Confirmar mi entrada');check(/Entrada reservada/.test(await txt(a)),'Queda reservada');await ancho(a,'entrada');
await toca(p,'Mis compras');await toca(p,'Salir de mi cuenta');await p.goto(S.url+'#elite-2027');await p.waitForTimeout(300);await toca(p,'Ya hice mi compra');await cap(p,'1d-ya');await toca(p,'Sí, quiero entrar');await p.fill('#ic','3005550140');await p.fill('#ik','mala-clave');await toca(p,'Entrar');check(/no coinciden/.test(await txt(p)),'Clave equivocada no entra');
await p.fill('#ik','luisa-123');await toca(p,'Entrar');await cap(p,'5-mis-compras');await toca(p,'Abrir');check(/2 de 2 con datos/.test(await txt(p)),'Vuelve a entrar y todo sigue ahí');
await toca(p,'Corregir datos');check(await p.inputValue('#fn')==='Luisa Prado'&&/termina en 0001/.test(await txt(p)),'Al corregir ve lo que ya había');await p.fill('#fn','Luisa Prado Gil');await toca(p,'Guardar');check(/Luisa Prado Gil/.test(await txt(p)),'Modifica el nombre',await txt(p));

console.log('\n### Equipo: carga, revisa e invita');
const cab=['','Fecha del pago','Pagador / titular','Correo del comprador','Monto (COP)','Referencia bancaria','N.º de entradas','Pago confirmado','Entrega confirmada','Fecha de entrega','Comprobante en Drive','ID del correo','Estado del aviso','','','','','','','','','','Grupo de compra (para el cálculo)'];
const f=(d,n,m,i,g=n)=>{const r=Array(23).fill('');r[1]=d;r[2]=n;r[4]=m;r[11]=i;r[12]='Producción';r[22]=g;return r};
const hoy=new Date(Date.now()+6e4).toLocaleString('es-CO',{timeZone:'America/Bogota',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).replace(',','');
const tsv=[['','Pagos'],cab,[],f(hoy,'LUISA PRADO GIL','$120.000,00','id0000001'),f('18/12/2026 18:42','CARLOS VEGA NIÑO','$180.000,00','id0000002')].map(r=>r.join('\t')).join('\r\n');
const as=[['Fecha recepción','Nombre asistente/comprador','Pagador según banco','Ciudad','Entradas solicitadas','Entradas vinculadas','ID(s) avisos de pago','Captura en Drive','Pago relacionado','Observaciones','ID captura','Línea de auspicio'],['','Carlos Vega','CARLOS VEGA NIÑO','Cali','','','id0000002','','','"dos\nlíneas"','',''],['','Pendiente por asignar','CARLOS VEGA NIÑO','','','','id0000002']].map(r=>r.join('\t')).join('\n');
await toca(eq,'Actualizar');await toca(eq,'Pagos');check(/Subió comprobante/.test(await txt(eq)),'Ve el pedido con comprobante');await toca(eq,'Ver comprobante');check(await eq.locator('img.foto').count()===1,'Y abre la foto');
await eq.fill('#tp','cualquier cosa');await toca(eq,'Cargar');check(/No reconocí/.test(await txt(eq)),'Avisa si pegan otra cosa');
await eq.fill('#tp',tsv);await eq.fill('#ta',as);await toca(eq,'Cargar');t=await txt(eq);check(/Pagos nuevos: 2\. Cupos nuevos: 3\. Nombres: 1\. Pedidos confirmados: 1/.test(t),'Pega las dos hojas y el pedido se confirma solo',t);await toca(eq,'Resumen');await cap(eq,'6-equipo');
await toca(eq,'QR y puertas');await toca(eq,'Autorizar los QR');await toca(eq,'Sí, autorizar ahora');check(/2 entradas con QR/.test(await txt(eq)),'Autoriza los QR',await txt(eq));
await toca(eq,'Pre-registro');await eq.setInputFiles('#pf',{name:'p.csv',mimeType:'text/csv',buffer:Buffer.from('fecha,nombre,telefono,email,mesa,ciudad,cargo,rango,cupos_pedidos,estado\n2026,Carlos Vega,3005550150,c@ejemplo.co,Mesa A,"Bogotá, D.C.",Integrante,Oro,4,Pendiente\n2026,Zoe Luna,3005550151,z@ejemplo.co,Mesa B,Cali,Integrante,Elite,2,Pendiente\n')});await toca(eq,'Cargar archivo');t=await txt(eq);check(/2 personas/.test(t)&&/Zoe Luna/.test(t)&&!/Carlos Vega/.test(t),'Carga el pre-registro y muestra a quién invitar',t);await cap(eq,'9-pre');await toca(eq,'Compradores');await eq.fill('#bu','carlos');await toca(eq,'Invitar a poner los nombres');const inv=(await eq.innerText('#co .sale p')).trim();const i=await abrir(inv.split('#')[1]);check(/3 cupos pagados/.test(await txt(i)),'El invitado ve sus cupos',await txt(i));await i.fill('#nc','3005550150');await i.fill('#nk','carlos-1');await toca(i,'Crear y entrar');check(/Cupo 1: Carlos Vega/.test(await txt(i)),'Crea su clave y encuentra el nombre que ya estaba',await txt(i));
await a.reload();await a.waitForTimeout(300);check(/Muestra este QR/.test(await txt(a)),'El asistente ya ve su QR');const qr=await a.getAttribute('#qr','data-qr');await cap(a,'7-entrada');

console.log('\n### Puerta');
await toca(eq,'QR y puertas');await eq.fill('#pn','Puerta 1');await toca(eq,'Crear puerta');const pu=(await eq.innerText('#px .sale p')).trim().split('#')[1];const d=await abrir(pu);const lee=async x=>{await d.evaluate(x=>window.BOL_leer(x),x);await d.waitForTimeout(250);return d.innerText('#res')};
check(/Puede entrar/.test(await lee(qr)),'Acepta el QR');await cap(d,'8-puerta');check(/No es válida/.test(await lee('falso')),'Rechaza uno falso');check(/Ya ingresó/.test(await lee(qr)),'Rechaza el repetido');
await d.evaluate(()=>{window.__sinRed=1});await d.fill('#bus','luisa');await toca(d,'Vi su documento');t=await txt(d);check(/sin internet/i.test(t)&&/1 por sincronizar/.test(t),'Sin internet sigue recibiendo gente',t);check(/No es válida/.test(await lee('falso2')),'Sin internet también rechaza uno falso');await ancho(d,'puerta');
await d.evaluate(()=>{window.__sinRed=0});await d.waitForTimeout(20500);check(!/por sincronizar/.test(await txt(d)),'Al volver la conexión se sincroniza');
check((await S.rpc(S.U.royal,'bol_equipo',{p_evento:'elite-2027'})).compras.flatMap(c=>c.cupos).filter(k=>k.ingreso).length===2,'Los dos ingresos quedaron guardados');
const n=await abrir('equipo');check(/Entra con tu usuario/.test(await txt(n)),'Sin sesión no se ve la administración');
check(!errs.length,'Sin errores en la página',errs.join(' | '));
await b.close();S.cerrar();console.log(`\nRESUMEN boletas-pagina: ${ok} PASS · ${mal} FAIL`);process.exit(mal?1:0);
