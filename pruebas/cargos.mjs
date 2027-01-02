// Varios cargos en la misma persona (portal y WhatsApp) y página de registro con link personal.
// Uso: node pruebas/cargos.mjs · Todos los nombres y números son inventados.
import fs from 'fs';import {createRequire} from 'module';import {parseHTML} from 'linkedom';
import {crearMotor} from '../supabase/functions/_compartido/motor.ts';import {MARCADO,CODIGO} from '../supabase/functions/_compartido/portal.js';
let ok=0,mal=0;const check=(c,m,d)=>{c?ok++:mal++;console.log((c?'PASS ':'FAIL ')+m+(!c&&d!=null?'  :: '+JSON.stringify(d).slice(0,400):''))};
const TEL='+573001234567';
const docs={mesas:[{id:'zona-eje',mesa_id:'zona-eje',data:{clase:'zona',nombre:'Platinos y Diamantes · Eje'}},{id:'pereira',mesa_id:'pereira',data:{clase:'local',ciudad:'Pereira',nombre:'Mesa local · Pereira',zona:'zona-eje'}}],
 personas:[{id:'p-apoyo',mesa_id:'zona-eje',data:{nombre:'Ana Ruiz',telefono:TEL,rol:'Coordinador de comité',comite:'Protocolo',mesaId:'zona-eje',user_id:'u1'}},{id:'p-com',mesa_id:'pereira',data:{nombre:'Ana Ruiz',telefono:TEL,rol:'Coordinador de comité',comite:'Logística',mesaId:'pereira',user_id:'u1'}},
  {id:'p-uno',mesa_id:'pereira',data:{nombre:'Leo Gil',telefono:'+573007654321',rol:'Capitán',comite:'',mesaId:'pereira'}}]};
// ---- WhatsApp ----
{
  const mo=await crearMotor({parseHTML,marcado:MARCADO,codigo:CODIGO,docs,app:'https://app.ejemplo.co/'});
  check(mo.cargos(TEL)===2&&mo.cargos('+573007654321')===1,'reconoce cuántos cargos tiene un número');
  mo.ponerCargo(TEL,undefined,undefined);
  let r=await mo.entrada(TEL,{txt:'menú'});let m=r.salientes.at(-1);
  const filas=m.i27.secs.flatMap(s=>s.filas);
  check(filas.map(f=>f.id).join()==='cargo:p-apoyo,cargo:p-com','con dos cargos, el menú pregunta primero con cuál trabajar',m);
  r=await mo.entrada(TEL,{id:'cargo:p-com',lbl:'Capitán de Logística'});m=r.salientes.at(-1);
  check(/Capitán de Logística/.test(m.texto)&&/Pereira/.test(m.texto)&&mo.quien(TEL).mesaId==='pereira','al escoger, trabaja con esa mesa',m.texto);
  check(m.i27.secs.flatMap(s=>s.filas).some(f=>f.id==='cargo'),'el menú trae «Cambiar de cargo»');
  check(mo.paraIA(TEL,'cambiar de cargo')===false,'«cambiar de cargo» lo responde el menú, no la IA');
  r=await mo.entrada(TEL,{txt:'cambiar de cargo'});check(r.salientes.at(-1).i27.secs[0].filas.length===2,'y vuelve a preguntar');
  mo.ponerCargo(TEL,'p-apoyo','p-com');check(mo.quien(TEL).mesaId==='zona-eje','un botón de un aviso se responde con el cargo de ese aviso');
  r=await mo.entrada('+573007654321',{txt:'menú'});check(!r.salientes.at(-1).i27.secs.flatMap(s=>s.filas).some(f=>f.id.startsWith('cargo')),'con un solo cargo no aparece nada nuevo');
}
// ---- Portal ----
const T=await createRequire(import.meta.url)('./lib.js')();const {p,ev,W}=T;
await ev(`LA.modo='miembro';LA.user={id:'u1',email:'ana@ejemplo.co'};LA.acceso={admin:true,miembros:[{mesa_id:'demo-bog',rol:'capitan_apoyo',comite:'Protocolo',persona_id:null},{mesa_id:'demo-bog',rol:'capitan_comite',comite:'Logística',persona_id:S.personas.find(p=>p.mesaId==='demo-bog'&&p.comite==='Logística'&&p.rol==='Coordinador de comité').id}]};aplicarAcceso28(LA.acceso);render()`);await W(150);
check(await ev(`cargos29().map(c=>c.t).join('|')`)==='Administración|Capitán de apoyo · Protocolo|Capitán de comité · Logística','el portal lista la administración y los dos cargos',await ev(`cargos29().map(c=>c.t)`));
await ev('A.cargos29()');await W(80);await p.click('[data-cargo29="2"]');await W(200);
check(await ev(`S.portal==='demo-bog'&&S.tipo==='capcom'&&S.com23==='Logística'`),'al escoger un comité, entra a ese comité',await ev('[S.portal,S.tipo,S.com23]'));
await ev('A.cargos29()');await W(80);await p.click('[data-cargo29="0"]');await W(200);
check(await ev(`S.portal==='central'`),'y puede volver a la administración');
await ev(`LA.acceso={admin:false,miembros:[{mesa_id:'demo-bog',rol:'capitan_mesa',comite:null}]}`);
check(await ev('cargos29().length')===1&&!(await ev('masHTML18()')).includes('cargos29'),'con un solo cargo no aparece el botón');
await ev(`LA.acceso={admin:false,miembros:[{mesa_id:'zona-x',rol:'lider_zona',comite:null}]};S.portal='';aplicarAcceso28(LA.acceso)`);
check(await ev(`S.portal==='central'&&cargos29()[0].t==='Diamante de Zona'`),'el Diamante de Zona entra a la vista de resultados');
// ---- Página de registro ----
const nav=p.context().browser();const c=await nav.newContext({viewport:{width:390,height:844}});const g=await c.newPage();const llam=[];
const INV={ok:true,rol:'capitan_mesa',rol_nombre:'Capitán de mesa',mesa:'Mesa local · Pereira',ciudad:'Pereira',personal:true,invita:'Juan Pérez',comites:[]};
await g.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname==='app.prueba.co'&&!u.pathname.includes('.'))return r.fulfill({contentType:'text/html',body:fs.readFileSync(new URL('../public/registro.html',import.meta.url),'utf8')});
 if(u.pathname.includes('/rpc/')){const f=u.pathname.split('/').pop();llam.push([f,r.request().postDataJSON()]);const R={invitacion_ver:g.inv||INV,invitar_opciones:{admin:true,comites:['Protocolo'],roles:[],mesas:[{id:'zona-eje',nombre:'Platinos y Diamantes · Eje',clase:'zona',con_capitan:true},{id:'pereira',nombre:'Mesa local · Pereira',clase:'local',zona:'zona-eje',con_capitan:false},{id:'armenia',nombre:'Mesa local · Armenia',clase:'local',zona:'zona-eje',con_capitan:true}]},
   registro_pendientes:[{codigo:'ABC234',nombre:'Ana Ruiz',telefono:'573001234567',rol_nombre:'Capitán de mesa',mesa:'Mesa local · Pereira',confirmado:true}],registro_decidir:{ok:true,si:false,nombre:'Ana Ruiz'},invitacion_crear:{token:'tk1',rol:'capitan_mesa',rol_nombre:'Capitán de mesa',mesa:'Mesa local · Pereira',un_uso:true}};return r.fulfill({json:R[f]})}
 if(u.hostname==='cdn.jsdelivr.net')return r.fulfill({contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:"export const createClient=()=>({auth:{getSession:async()=>({data:{session:{access_token:'x'}}})}})"});
 return r.fulfill({status:204,body:''})});
await g.goto('https://app.prueba.co/r/abc123');await g.waitForSelector('#gno');
check(/¿Eres el capitán de la mesa de Pereira\?/.test(await g.innerText('h1')),'el link personal pregunta primero si es la persona');
if(process.env.FOTOS)await g.screenshot({path:process.env.FOTOS+'/gate.png'});
check(/solo para el capitán de la mesa de Pereira/.test(await g.innerText('.quien'))&&/No te registres aquí/.test(await g.innerText('.quien')),'dice para quién es el registro y que los demás no se registren');
await g.click('#gno');check(/no es para ti/.test(await g.innerText('h1'))&&!(await g.$('#F')),'quien dice que no, no llega al formulario');
await g.goto('https://app.prueba.co/r/abc123');await g.click('#gsi');check(!!(await g.waitForSelector('#F')),'quien dice que sí, ve el formulario');
g.inv={ok:true,rol:'delegado',rol_nombre:'Delegado',mesa:'Mesa local · Pereira',comite:'Protocolo',comites:['Protocolo','Finanzas']};
await g.goto('https://app.prueba.co/r/abc124');await g.waitForSelector('#F');
check(!(await g.$('#fcom'))&&/comité de Protocolo/.test(await g.innerText('#V')),'en el link de un comité, el comité va fijo y no se puede cambiar');
check(/solo para los delegados del comité de Protocolo de la mesa Local · Pereira|solo para los delegados del comité de Protocolo/i.test(await g.innerText('.quien')),'en los links de grupo también dice para quién es');
if(process.env.FOTOS)await g.screenshot({path:process.env.FOTOS+'/delegado.png',fullPage:true});
// El capitán de Platinos y Diamantes crea las mesas de su zona, en su país
g.inv={ok:true,rol:'capitan_zona',rol_nombre:'Capitán de Mesa de Platinos y Diamantes',mesa:'Platinos y Diamantes · Norte',zona:'Platinos y Diamantes · Norte',zona_nombre:'Norte',pais:'Perú',personal:true,invita:'Juan Pérez',comites:[],pide_ciudades:true,ciudades:['Piura']};
await g.goto('https://app.prueba.co/r/abc125');await g.click('#gsi');await g.waitForSelector('#F');
await g.fill('.ciu','Trujillo');await g.click('#fmas');await g.fill('.ciu >> nth=1','Chiclayo');
for(const [k,x] of [['fnom','Ana'],['fape','Ruiz'],['ftel','987 654 321'],['fcor','ana@ejemplo.co'],['fcla','clave-larga'],['fedi','Diamante con muchos años en el negocio']])await g.fill('#'+k,x);
await g.setInputFiles('#ffoto',{name:'a.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64')});
await g.waitForFunction(()=>/Lista/.test(document.getElementById('ftxt').textContent));
if(process.env.FOTOS)await g.screenshot({path:process.env.FOTOS+'/zona.png',fullPage:true});
const env=g.waitForRequest(r=>r.url().endsWith('/functions/v1/registro')&&r.method()==='POST');await g.click('#fbt');const cu=(await env).postDataJSON();
check(cu.ciudades.join()==='Trujillo,Chiclayo'&&cu.telefono==='51987654321','crea una mesa por casilla y el WhatsApp lleva el indicativo del país',[cu.ciudades,cu.telefono]);
check(await g.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'el formulario no se sale de la pantalla del celular');
await g.goto('https://app.prueba.co/invitar');await g.waitForSelector('[data-apr]');
if(process.env.FOTOS)await g.screenshot({path:process.env.FOTOS+'/invitar.png',fullPage:true});
await g.click('[data-apr]:not([data-si])');await g.waitForSelector('#ipen [role=status]');
check(llam.some(([f,a])=>f==='registro_decidir'&&a.p_codigo==='ABC234'&&a.p_si===false),'desde «Invitar» se responde la solicitud');
const op=await g.$$eval('#irol option',o=>o.map(x=>x.textContent));await g.selectOption('#irol',{label:'Capitán de mesa local'});
const mesas=await g.$$eval('#imes option',o=>o.map(x=>x.value));
check(op.includes('Diamante de Zona')&&mesas.includes('pereira')&&!mesas.includes('armenia'),'solo ofrece las mesas que no tienen capitán',[op,mesas]);
await g.click('#I button.pr');await g.waitForSelector('#ires .box');
check(/No lo compartas en grupos/.test(await g.innerText('#ires')),'al crear el link personal dice que no va en grupos');
await c.close();
console.log(`\nRESUMEN cargos: ${ok} PASS · ${mal} FAIL`);process.exit(mal?1:0);
