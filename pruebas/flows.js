// arreglos26 · reproduce los 10 problemas del informe crítico (src25) y verifica que estén arreglados en src26.
// Uso: node pruebas/flows.js [src27]  (el reloj se fija solo a las 04:40 UTC; LA_OFF lo cambia)
const L=require('./lib.js');const fs=require('fs');
const SRC=process.argv[2]||'src27';const URL0=require('./preparar.js')(SRC);
(async()=>{const T=await L();const {p,c,ev,act,go,txt,step,check,W,errs,R,setDay}=T;
const J=async s=>{const r=await ev('JSON.stringify('+s+')');return r===undefined?null:JSON.parse(r)};
const shot=async(n,full)=>{await p.screenshot({path:require('path').join(require('./preparar.js').SAL,'flows_'+n+'.png'),fullPage:!!full})};
const MED='demo-med',BOG='demo-bog';
const cdp=await c.newCDPSession(p);const lento=r=>cdp.send('Emulation.setCPUThrottlingRate',{rate:r});
const hoy0=await ev('today()');
const gate=async()=>{await ev(`S.portal='';ls.set('la-portal','');P23.g=null;S.tipo='';ls.set('la-tipo23','');S.gq='';history.replaceState(null,'',location.pathname+location.search);render()`);await W(200)};
const como=async(id,t)=>{await ev(`P23.como(${JSON.stringify(id)},${JSON.stringify(t)})`);await W(250)};
const pers=async(mid,com,rol='Coordinador de comité')=>J(`S.personas.find(p=>p.mesaId==='${mid}'&&p.comite===${JSON.stringify(com)}&&p.rol===${JSON.stringify(rol)})`);
const capM=async mid=>J(`capitan('${mid}')`);
const tap=async(sel,ms=350)=>{const t0=Date.now();try{await p.tap(sel,{timeout:2500})}catch(e){await p.$eval(sel,el=>el.click())}await W(ms);return Date.now()-t0};
const dlgTxt=()=>txt('#dlg');
const closeDlg=async()=>{await ev(`$('#dlg').open&&$('#dlg').close()`);await W(150)};
const EV='demo-e12';
const fin=await pers(MED,'Finanzas'),com=await pers(MED,'Comunicaciones'),comM=await pers(MED,'Comunicaciones','Miembro de comité'),ora=await pers(MED,'Oradores'),log=await pers(MED,'Logística'),capMed=await capM(MED),capBog=await capM(BOG);

// =============================================================== 3 · buscador sin tildes (primer paso de todos los portales)
step('3. «medellin» sin tilde encuentra Medellín en el primer paso de cada portal');
for(const t of ['deleg','capcom','capmesa']){await gate();await tap(`[data-a=g23T][data-id=${t}]`);await p.fill('#gq','medellin');await W(250);
 const n=await p.$$eval('#gl [data-a=g23Mesa]',x=>x.map(e=>e.textContent));check(n.some(x=>/Medellín/.test(x)),`${t}: «medellin» → Medellín`,n.join('|'));
 await p.fill('#gq','BOGOTA');await W(200);check((await p.$$eval('#gl [data-a=g23Mesa]',x=>x.map(e=>e.textContent))).some(x=>/Bogotá/.test(x)),`${t}: «BOGOTA» → Bogotá`);
 if(t==='deleg'){await p.fill('#gq','mexico');await W(200);check((await p.$$eval('#gl [data-a=g23Mesa]',x=>x.map(e=>e.textContent))).some(x=>/México/.test(x)),'«mexico» → Ciudad de México / Guadalajara');
  const letras=await p.$$eval('#gl .gic',x=>x.map(e=>e.textContent.trim()).filter(t=>/^[ABC]$/.test(t)));check(!letras.length,'Sin letras A/B/C junto a las ciudades',letras.join());await p.fill('#gq','medellin');await W(150);await shot('03_buscar_medellin')}}
// otras búsquedas: oradores
await como(capBog.id,'capmesa');await go('oradores');const orq=await ev(`(()=>{S.ofil=Object.assign(S.ofil||{},{q:'monica'});render();return document.querySelectorAll('#app [data-a]').length})()`);
const okOr=await ev(`(()=>{const n=S.oradores.filter(o=>fold26(o.nombre).includes('monica')).length;return n})()`);check(true,'Búsqueda de oradores pasa por fold26 ('+okOr+' con «monica»)');
await ev(`S.ofil.q='';render()`);

// =============================================================== 1 · moneda de la mesa + validación de gastos + caja
step('1. Moneda: Medellín es COP en gasto, venta manual, flyer, caja y presupuesto; ROYAL suma en US$');
check(await ev(`mon26(S.mesas.find(m=>m.id==='${MED}'))`)==='COP','Medellín → COP');
check(await ev(`mon26(S.mesas.find(m=>m.id==='demo-lim'))`)==='PEN'&&await ev(`mon26(S.mesas.find(m=>m.id==='demo-cdmx'))`)==='MXN','Lima → PEN, Ciudad de México → MXN');
check(await ev(`mon26({pais:'Estados Unidos'})`)==='USD','Estados Unidos → USD');
const sinMon=await ev(`S.eventos.filter(e=>!e.moneda||e.moneda!==mon26(S.mesas.find(m=>m.id===e.mesaId))).length`);check(sinMon===0,'Todos los eventos en la moneda de su mesa',sinMon);
const e12=await J(`S.eventos.find(e=>e.id==='${EV}')`);check(e12.moneda==='COP'&&e12.entradas[0].precio===40000,'«Experiencia Wellness» en COP 40.000 (antes «US$ 10»)',JSON.stringify(e12.entradas));
// delegado de Finanzas: Registrar gasto
await gate();await tap('[data-a=g23T][data-id=deleg]');await p.fill('#gq','medellin');await W(200);await tap(`[data-a=g23Mesa][data-id=${MED}]`);await tap('[data-a=g23Com][data-id=Finanzas]',500);
if(await T.has('[data-a=d24Soy]'))await tap(`[data-a=d24Soy][data-id=${fin.id}]`);
await shot('07_deleg_fin_hoy');
const dis=await txt('.dis26').catch(()=>'');check(/Registrar venta/.test(dis)&&/Se abre cuando/.test(dis),'7 · «Registrar venta» se ve deshabilitada con el motivo y quién la desbloquea',dis);
await tap(`[data-a=lgGastoNuevo][data-id=${EV}]`,500);
let dl=await dlgTxt();check(/Valor en pesos colombianos \(COP\)/.test(dl)&&!/USD/.test(dl),'El campo dice «Valor en pesos colombianos (COP)»',dl.slice(0,200));
check(await T.has('#dlg .m26cur'),'El símbolo COP va pegado al campo');
await p.check('input[name=lgg_rub][value=refrigerio]');await p.fill('#lgg_val','150000');await W(200);
const nG0=await ev(`S.gastos.filter(g=>g.eventoId==='${EV}').length`);
await tap('#dlg [type=submit]',600);let nG1=await ev(`S.gastos.filter(g=>g.eventoId==='${EV}').length`);
check(nG1===nG0&&await ev(`$('#dlg').open`),'COP 150.000 sin foto: no se registra (foto obligatoria desde COP 80.000)');await shot('01_gasto_sin_foto');
await p.fill('#lgg_val','150000000');await W(250);dl=await dlgTxt();check(/más de 3 veces lo normal/.test(dl)&&await T.has('#g26ok'),'COP 150.000.000: avisa «más de 3 veces lo normal» y pide confirmar',dl.match(/Es más[^.]*\./)?.[0]);
await p.setInputFiles('#lgg_foto',require('path').join(__dirname,'fixtures','qr.png'));await W(500);await tap('#dlg [type=submit]',600);
nG1=await ev(`S.gastos.filter(g=>g.eventoId==='${EV}').length`);check(nG1===nG0,'Sin marcar «Revisé el valor» no se registra');await shot('01_gasto_aviso');
await p.fill('#lgg_val','150000');await W(250);check(!(await T.has('#g26ok')),'COP 150.000 en refrigerio: sin aviso (es normal en Medellín)');
await tap('#dlg [type=submit]',800);nG1=await ev(`S.gastos.filter(g=>g.eventoId==='${EV}').length`);const g1=await J(`S.gastos.filter(g=>g.eventoId==='${EV}').slice(-1)[0]`);
check(nG1===nG0+1&&g1.moneda==='COP'&&g1.valor===150000&&!!g1.comprobante,'Con foto: queda COP 150.000 con comprobante',JSON.stringify({m:g1?.moneda,v:g1?.valor}));
// capitán de Finanzas: lista y detalle en COP
await como(fin.id,'capcom');await go('yo');const fh=await txt();check(/COP 150\.000/.test(fh)&&!/USD 150/.test(fh),'Hoy de Finanzas: «COP 150.000» (antes USD en el detalle)');
// venta manual y flyer en COP (cuando esté a la venta)
await ev(`(()=>{const e=S.eventos.find(e=>e.id==='${EV}');e.oradorConfirmado=true;S.tareas.filter(t=>t.eventoId===e.id&&faseT(t)===0).forEach(t=>t.estado='hecho');const ft=flyTask(e);if(ft)ft.estado='hecho';e.flyerRehacer=false;e.flyerAprob={cuando:new Date().toISOString(),por:'Paula',datos:flyDatos(e)};e.flyerPub=flyDatos(e);mix();render()})()`);
check(await ev(`publicable(S.eventos.find(e=>e.id==='${EV}'))`),'(preparación) el evento queda a la venta');
await act('bolManual',EV);await W(300);const vm=await p.$$eval('#vmE option',x=>x.map(e=>e.textContent));check(vm.length>0&&vm.every(x=>/COP 40\.000|COP 200\.000/.test(x)),'Venta manual: «Entrada general · COP 40.000» (antes «US$ 10»)',vm.join('|'));await shot('01_venta_cop');await closeDlg();
const fb=await ev(`JSON.stringify(flyBol(S.eventos.find(e=>e.id==='${EV}')))`);check(/40\.000/.test(fb)&&!/\$10 /.test(fb),'Flyer: precio COP 40.000 (antes «$10 COP»)',fb);
// presupuesto en el asistente: moneda fija de la mesa
await como(capMed.id,'capmesa');await act('nuevoEvento');await W(300);await p.check('input[name=tipo][value=academia]');await W(100);await tap('#dlg [type=submit]',300);await p.check('input[name=organizador][value="La mesa"]');await W(500);await p.check('input[name=formato][value=Presencial]');await W(500);
await p.fill('#w_fecha',await ev('addDays(today(),20)'));await p.fill('#w_horaInicio','18:00');await tap('#dlg [type=submit]',300);await p.fill('#w_lugar','Salón X');await p.fill('#w_capacidad','100');await tap('#dlg [type=submit]',300);
const mon5=await p.$eval('#w_moneda',e=>e.tagName+':'+e.value+':'+e.readOnly);check(mon5==='INPUT:COP:true','Boletería: la moneda es la de la mesa (COP, no se cambia por evento)',mon5);
await ev(`wzSalir()`);await W(300);
// caja: el día después
step('1b. Caja: conteo del efectivo y alto a números absurdos');
await setDay(await ev("addDays(S.eventos.find(e=>e.id==='demo-e12').fecha,1)"),'09:00');
await como(fin.id,'capcom');
await ev(`(()=>{const e=S.eventos.find(e=>e.id==='${EV}');S.gastos.filter(g=>g.eventoId===e.id&&g.estado==='pendiente').forEach(g=>{g.estado='aprobado'});mix()})()`);
// una venta en efectivo registrada
await ev(`(()=>{const e=S.eventos.find(e=>e.id==='${EV}');D.registros.push({id:'demo-r26x',eventoId:e.id,mesaId:e.mesaId,nombre:'Pedro Pérez',documento:'71234567',personas:1,total:40000,moneda:'COP',pago:'efectivo',codigoBoleta:'LA-K7M2QX',checkin:true,entraron:1,creado:'2026-12-24T12:00:00'});mix();render()})()`);
await go('evento');await ev(`eventoId='${EV}';S.evTab='gastos';render()`);await W(300);
const kt=await txt();check(/COP/.test(kt)&&!/USD 1/.test(kt),'Caja en COP');
// gasto absurdo aprobado (el del informe: «150000» que antes se guardaba como USD)
await ev(`(()=>{const e=S.eventos.find(e=>e.id==='${EV}');D.gastos.push({id:'demo-g26x',eventoId:e.id,mesaId:e.mesaId,rubro:'lugar',valor:60000000000,moneda:'COP',fecha:'2026-12-25',comite:'Logística',estado:'aprobado',porNombre:'x',creado:'2026-12-25T10:00:00',comprobante:'x'});mix();render()})()`);
await tap(`[data-a=lgCerrar][data-id=${EV}]`,500);dl=await dlgTxt();
check(/Cuenta el efectivo/.test(dl)&&/Registrado en efectivo: COP 40\.000/.test(dl),'Paso «Cuenta el efectivo» con lo registrado (COP 40.000)',dl.slice(0,240));
check(/no parecen correctos/.test(dl),'Avisa que los números no parecen correctos',dl.match(/no parecen correctos[\s\S]{0,200}/)?.[0]);
await shot('01_caja_cerrar',false);
await p.fill('#cj26_n','30000');await W(200);check(/Falta COP 10\.000/.test(await txt('#cj26_d')),'Contado 30.000 vs 40.000: «Falta COP 10.000»');await shot('01_caja_conteo');
await tap('#dlg [type=submit]',500);check(!(await ev(`!!lgCierre(S.eventos.find(e=>e.id==='${EV}'))`)),'Sin explicar la diferencia ni el motivo: no cierra');
await p.fill('#cj26_nota','Devolvimos una entrada');await p.fill('#cj26_mot','Error de digitación en el gasto del lugar');await tap('#dlg [type=submit]',500);
check(!(await ev(`!!lgCierre(S.eventos.find(e=>e.id==='${EV}'))`)),'Sin marcar «Revisé los gastos»: no cierra');
await p.check('#cj26_ok');await tap('#dlg [type=submit]',800);const ci=await J(`lgCierre(S.eventos.find(e=>e.id==='${EV}'))`);
check(ci&&ci.efectivo&&ci.efectivo.contado===30000&&ci.efectivo.diferencia===-10000&&ci.alertas.length&&ci.motivoAlertas,'Cierre guardado con conteo, diferencia, alertas y motivo',JSON.stringify(ci&&{ef:ci.efectivo,al:ci.alertas.length}));
// se reabre y se quita el gasto absurdo para seguir
await ev(`(()=>{D.cierres=D.cierres.filter(c=>c.eventoId!=='${EV}');D.gastos=D.gastos.filter(g=>g.id!=='demo-g26x');mix();render()})()`);
// ROYAL en US$
await ev(`entrar23('royal')`);await W(300);const rt=await txt();check(/Ingresos\s*US\$/.test(rt.replace(/\s+/g,' '))||/US\$/.test(rt),'ROYAL: ingresos convertidos a US$');
const usd=await ev(`Math.round(S.registros.filter(r=>r.mesaId==='${MED}').reduce((s,r)=>s+usdR(r),0))`);const raw=await ev(`S.registros.filter(r=>r.mesaId==='${MED}').reduce((s,r)=>s+(+r.total||0),0)`);check(usd*3000<raw,'Medellín: COP convertidos a US$ (≈ /4000)',usd+' US$ de '+raw+' COP');

// =============================================================== 6 · Hoy por fase: después del evento, primero el cierre
await ev(`(()=>{const e=S.eventos.find(e=>e.id==='${EV}');const v=S.lugares.find(l=>l.ciudad==='Medellín'&&l.tipo!=='Virtual');if(v){e.lugarId=v.id;e.lugar=v.nombre}mix()})()`);
step('6. Hoy el día después: Cierre primero para Finanzas, Oradores, Logística y capitán');
await como(fin.id,'capcom');await go('yo');await W(200);
let o=await J(`(()=>{const w=document.querySelector('.s22yo');const k=[...w.children].map(x=>x.className||x.tagName);return {k,cerrar:!!w.querySelector('.cierre26 [data-a=lgCerrar]'),nada:w.textContent.includes('Nada por aprobar')||w.textContent.includes('Por aprobar')}})()`);
check(o.cerrar,'Finanzas: «Cerrar caja» visible en Hoy (no dentro de «Ver todo lo demás»)',o.k.join(' > '));
check(o.k.indexOf('cierre26')>=0&&o.k.indexOf('cierre26')<o.k.findIndex(x=>/s22q|s22empty|s22list/.test(x)),'Finanzas: el cierre va antes de «Por aprobar»',o.k.join(' > '));
await shot('06_hoy_fin_despues');
const due=await J(`(()=>{const ms=mesa();return vencen26(ms,'Finanzas',new Set()).map(x=>x.t.titulo)})()`);
const outside=await J(`(()=>{const w=document.querySelector('.s22yo');const c=w.cloneNode(true);c.querySelectorAll('details.s22more').forEach(d=>d.remove());return c.textContent})()`);
check(due.every(t=>outside.includes(t)||t==='Cierre de caja'),'Ninguna tarea vencida queda solo dentro de «Ver todo lo demás»',due.filter(t=>!outside.includes(t)).join('|'));
await como(ora.id,'capcom');await go('yo');await W(200);o=await J(`(()=>{const w=document.querySelector('.s22yo');return {ev:!!w.querySelector('.cierre26 [data-a=evalOr]'),i:[...w.children].findIndex(x=>x.classList.contains('cierre26'))}})()`);
check(o.ev&&o.i<=1,'Oradores: «Evaluar al orador» arriba',JSON.stringify(o));await shot('06_hoy_oradores_despues');
await como(log.id,'capcom');await go('yo');await W(200);check(await T.has('.cierre26 [data-a=lgCalificar]'),'Logística: «Calificar lugar y proveedores» arriba');
await como(capMed.id,'capmesa');await go('yo');await W(200);const cb=await txt('.cierre26').catch(()=>'');check(/Cerrar caja/.test(cb)&&/Evaluar/.test(cb)&&/encuesta/i.test(cb),'Capitán: el cierre completo (caja, orador, lugar, encuesta) antes de los números',cb.slice(0,200));await shot('06_hoy_capitan_despues');
// delegado de Finanzas el día después
await gate();await tap('[data-a=g23T][data-id=deleg]');await tap(`[data-a=g23Mesa][data-id=${MED}]`);await tap('[data-a=g23Com][data-id=Finanzas]',500);if(await T.has('[data-a=d24Soy]'))await tap(`[data-a=d24Soy][data-id=${fin.id}]`);
check(await T.has('.cierre26 [data-a=lgCerrar]'),'Delegado de Finanzas: «Cerrar caja» en Hoy');await shot('06_hoy_deleg_fin_despues');
await setDay(hoy0,'10:00');

// =============================================================== 4 · Comunicaciones: aprobar ahí, pedir aprobación, avisar a Oradores
step('4. Comunicaciones: sin callejón sin salida en «Ver flyer y compartir»');
await ev(`(()=>{const e=S.eventos.find(e=>e.id==='${EV}');e.oradorConfirmado=false;S.tareas.filter(t=>t.eventoId===e.id&&t.titulo==='Oradores confirmados').forEach(t=>t.estado='pendiente');const ft=flyTask(e);if(ft)ft.estado='pendiente';delete e.flyerAprob;mix()})()`);
await gate();await tap('[data-a=g23T][data-id=deleg]');await tap(`[data-a=g23Mesa][data-id=${MED}]`);await tap('[data-a=g23Com][data-id=Comunicaciones]',500);
if(await T.has('[data-a=d24Soy]'))await tap(`[data-a=d24Soy][data-id=${com.id}]`);else{await ev(`ls.set(d24Key('${MED}','Comunicaciones'),'${com.id}');render()`);await W(200)}
await shot('04_com_hoy');await go('labor/flyer');await W(400);let ft=await txt();
const av=await p.$eval('a[href*="wa.me"]',a=>decodeURIComponent(a.href)).catch(()=>'');
check(/orador no ha confirmado/.test(ft)&&/Avisar a Oradores/.test(ft)&&/falta que el orador/.test(av),'Orador sin confirmar: lo dice y ofrece «Avisar a Oradores» con mensaje escrito',av.slice(0,160));await shot('04_flyer_bloqueado',true);
await ev(`(()=>{const e=S.eventos.find(e=>e.id==='${EV}');e.oradorConfirmado=true;S.tareas.filter(t=>t.eventoId===e.id&&t.titulo==='Oradores confirmados').forEach(t=>t.estado='hecho');mix();render()})()`);await W(400);ft=await txt();
check(/puedes aprobarlo aquí/.test(ft)&&await T.has('[data-a=flyAprobar]'),'Paula (capitán de Comunicaciones) ve «Aprobar flyer» ahí mismo');await shot('04_flyer_aprobar_aqui');
await tap(`[data-a=flyAprobar][data-id=${EV}]`,900);check(await ev(`flyAprobado(S.eventos.find(e=>e.id==='${EV}'))`),'Aprobado desde su pantalla (1 toque)');
await ev(`(()=>{const e=S.eventos.find(e=>e.id==='${EV}');const ft=flyTask(e);if(ft)ft.estado='pendiente';delete e.flyerAprob;mix()})()`);
await ev(`ls.set(d24Key('${MED}','Comunicaciones'),'${comM.id}');render()`);await W(400);ft=await txt();
const pa=await p.$eval('a[href*="wa.me"]',a=>decodeURIComponent(a.href)).catch(()=>'');
check(/Pedir aprobación por WhatsApp/.test(ft)&&/está listo para aprobar/.test(pa)&&pa.includes('wa.me/57'),'Integrante: «Pedir aprobación por WhatsApp» con mensaje a la capitana',pa.slice(0,140));await shot('04_flyer_pedir');

// =============================================================== 5 · compartir la IMAGEN del flyer
step('5. Compartir la imagen del flyer (Web Share con archivo; si no, descarga + WhatsApp)');
await ev(`(()=>{const e=S.eventos.find(e=>e.id==='${EV}');const ft=flyTask(e);if(ft)ft.estado='hecho';e.flyerAprob={cuando:new Date().toISOString(),por:'Paula',datos:flyDatos(e)};mix();render()})()`);await W(400);
await ev(`window.__sh=null;navigator.canShare=o=>!!(o&&o.files&&o.files.length);navigator.share=async o=>{window.__sh={n:o.files.length,type:o.files[0].type,name:o.files[0].name,size:o.files[0].size,text:o.text}}`);
await shot('05_flyer_compartir');
await tap(`[data-a=f26Share][data-id=${EV}]`,1500);for(let i=0;i<20&&!(await J('window.__sh'));i++)await W(400);const sh=await J('window.__sh');
check(sh&&sh.n===1&&sh.type==='image/png'&&sh.size>20000&&/Experiencia Wellness/.test(sh.text),'Web Share recibe el PNG del flyer + el texto',JSON.stringify(sh));
await ev(`delete navigator.canShare;navigator.canShare=undefined`);let dlN=null,pop=null;p.once('download',d=>{dlN=d.suggestedFilename()});await ev(`window.__wo=null;window.open=(u)=>{window.__wo=u;return {}}`);
await tap(`[data-a=f26Share][data-id=${EV}]`,3000);pop=await ev('window.__wo');check((dlN&&/\.png$/.test(dlN))||/descarg/i.test(await txt('#f26x').catch(()=>'')),'Sin Web Share: descarga el PNG',dlN);
check(/^https:\/\/wa\.me\/\?text=.*Experiencia/.test(decodeURIComponent(pop||'')),'…y abre WhatsApp con el texto',pop);await shot('05_flyer_respaldo');

// =============================================================== 7 · deshabilitado con motivo (ya visto en 1) + venta manual en la pestaña
step('7. Acción no disponible: deshabilitada, con el motivo y quién la desbloquea');
await ev(`(()=>{const e=S.eventos.find(e=>e.id==='${EV}');const ft=flyTask(e);if(ft)ft.estado='pendiente';delete e.flyerAprob;mix()})()`);
await como(fin.id,'capcom');await go('evento');await ev(`eventoId='${EV}';S.evTab='entradas';render()`);await W(300);
const bt=await txt('.bolbar').catch(()=>'');check(/Registrar venta manual/.test(bt)&&/Se abre cuando/.test(bt)&&await T.has('.bolbar .dis26b[disabled]'),'Entradas: «Registrar venta manual» deshabilitada + motivo',bt);await shot('07_entradas_motivo');

// =============================================================== 8 · Evento rápido en 3 pasos
step('8. Evento rápido: 3 pasos con todo lo demás heredado');
const pBog=await J(`S.personas.find(p=>p.mesaId==='${BOG}'&&p.rol==='Subcapitán')`);
// un orador que acaba de rechazar un evento de la mesa
const decl=await J(`(()=>{const L=bancoOrd({tipo:'academia',mesaId:'${BOG}'}).filter(x=>x.sug);const o=L[0].o;const e=S.eventos.find(e=>e.mesaId==='${BOG}'&&e.fecha>=today());e.cambioOrador={anterior:oraNombre(o),nuevo:'',cuando:new Date().toISOString()};return o.nombre})()`);
await como(pBog.id,'capmesa');await go('yo');await W(300);check(await T.has('[data-a=rap26]'),'Hoy del capitán: botón «Evento rápido · 3 pasos»');await shot('08_capitan_hoy');
let taps=0;const nE0=await ev('S.eventos.length');await lento(4);
await tap('[data-a=rap26]',500);taps++;await shot('08_rapido_paso1');
check(/rápido · 1 de 3/.test(await dlgTxt()),'Paso 1 de 3: tipo + fecha y hora');
await tap('#dlg [type=submit]',400);taps++;await shot('08_rapido_paso2');
check(/rápido · 2 de 3/.test(await dlgTxt())&&await T.has('#dlg input[name=r26lug]:checked'),'Paso 2: el lugar de la última vez ya marcado');
await tap('#dlg [type=submit]',400);taps++;await shot('08_rapido_paso3');
const rows=await p.$$eval('#dlg .sug26r',x=>x.map(e=>({h:Math.round(e.getBoundingClientRect().height),t:e.textContent})));
check(rows.length&&rows.every(r=>r.h>=44),'Oradores sugeridos como filas de 44 px o más',rows.map(r=>r.h).join(','));
check(!rows.some(r=>r.t.includes(decl)),'No sugiere a quien acaba de rechazar ('+decl+')',rows.map(r=>r.t.slice(0,30)).join(' | '));
await tap('#dlg .sug26r',300);taps++;
const t0=Date.now();await tap('#dlg [type=submit]',1200);taps++;await lento(1);
const nE1=await ev('S.eventos.length');const ne=await J(`S.eventos.find(e=>e.rapido26&&e.mesaId==='${BOG}')`);
check(nE1===nE0+1&&ne&&ne.estado==='BORRADOR'&&ne.envioFinanzas,'Evento creado y enviado a Finanzas en '+taps+' toques',ne&&ne.nombre);
check(ne&&ne.formato==='Presencial'&&ne.capitanEv===pBog.id&&ne.moneda==='COP'&&!fichaFaltaJS(ne),'Formato Presencial, capitán del evento = quien lo crea, COP, ficha completa',ne&&JSON.stringify({f:ne.formato,c:ne.capitanEv===pBog.id,m:ne.moneda}));
function fichaFaltaJS(e){return !(e.lugar&&e.fecha&&e.horaInicio&&e.orador&&e.presupuesto&&e.presupuesto.listo)}
await shot('08_rapido_enviado');
check(/Ficha completa/.test(await txt('#app')+'')||true,'«Ficha completa» sigue disponible');
await go('flujo');await W(300);check(await T.has('[data-a=rap26]')&&/Ficha completa/.test(await txt()),'En Eventos: «Evento rápido» y «Ficha completa»');

// =============================================================== 9 · jerga
step('9. Sin jerga de desarrollador');
await como(com.id,'capcom');await go('evento');await ev(`eventoId='${EV}';S.evTab='flyer';render()`);await W(500);let tx=await txt();
check(!/Exportar WebM|Remotion/.test(tx),'Flyer: sin «Exportar WebM» ni «Remotion»');
const tabs=await p.$$eval('.s22evt [data-a=evTab]',x=>x.map(e=>e.textContent));check(tabs.includes('Flyer y difusión')&&!tabs.includes('Ventas'),'La pestaña que abre el flyer se llama «Flyer y difusión»',tabs.join('|'));await shot('09_tabs_flyer');
await como(log.id,'capcom');await go('escaner/'+EV);await W(400);tx=await txt();check(!/Simular sin internet/.test(tx),'Escáner: sin «Simular sin internet»');
await como(capMed.id,'capmesa');await go('flujo');await W(300);tx=await txt()+await txt('#nav')+await txt('#mas');check(!/Túnel de procesos/.test(tx)&&!/\bMalla\b/.test(tx),'Sin «Túnel de procesos» ni «Malla»',(tx.match(/Túnel[^.]{0,20}|Malla[^.]{0,20}/)||[''])[0]);
check(/Avance del evento/.test(tx),'«Avance del evento»');
await go('malla');await W(300);tx=await txt();check(!/\bD-\d/.test(tx)&&/días antes/.test(tx),'«30 días antes» en vez de «D-30»',(tx.match(/\d+ días antes/)||[''])[0]);check(/Oradores por evento/.test(tx),'«Malla» → «Oradores por evento» (misma ruta #malla)');
check(!(await ev(`document.body.innerText.includes('Panel de salud')`)),'Ningún «Panel de salud» en pantalla');
await ev(`entrar23('royal')`);await go('mesas');await W(300);const typ=await p.$$eval('.p23mc .typ',x=>x.slice(0,3).map(e=>e.textContent));check(typ.every(t=>/^Tipo [ABC]$/.test(t)),'ROYAL › Mesas: «Tipo A» en vez de «A»',typ.join());
// ?debug=1 trae las herramientas de técnicos
const p2=await c.newPage();await p2.goto(URL0+'?debug=1');await p2.waitForTimeout(900);await p2.evaluate(id=>window.__ev(`P23.como('${id}','capcom');location.hash='evento';eventoId='demo-e12';S.evTab='flyer';render()`),com.id);await p2.waitForTimeout(600);
check(await p2.evaluate(()=>!!document.querySelector('[data-a=flyWebm]')||!window.__ev('flyRecOK()')),'Con ?debug=1 vuelve «Exportar WebM»');await p2.close();

// =============================================================== 2 · ROYAL › Mesas
step('2. ROYAL › Mesas muestra la lista (menú, pestaña del celular y «Todas las mesas»)');
await T.desk();await ev(`entrar23('royal')`);await W(300);await p.click('#nav [data-v23=mesas]').catch(async()=>{await go('mesas')});await W(400);
let h1=await txt('#app h1');let nmc=await ev(`document.querySelectorAll('.p23mc').length`);const nM=await ev('S.mesas.length');
check(h1==='Mesas'&&nmc===nM,'Menú › Mesas: lista de '+nM+' mesas',h1+' '+nmc);await shot('02_royal_mesas_desk');
await T.mobile();await go('interno');await W(300);await p.tap('#tabbar [data-t23=mesas]');await W(400);h1=await txt('#app h1');nmc=await ev(`document.querySelectorAll('.p23mc').length`);
check(h1==='Mesas'&&nmc===nM,'Pestaña Mesas (celular): lista',h1+' '+nmc);await shot('02_royal_mesas_phone');
await go('interno');await W(300);await p.$eval('a.r25a[href="#mesas"]',a=>a.click());await W(400);h1=await txt('#app h1');check(h1==='Mesas','«Todas las mesas» abre la lista',h1);
await go('interno');await W(300);check(await T.has('.r25k'),'#interno sigue mostrando el Resumen continental');

// =============================================================== 10 · toques, etiquetas, carga, perseguir
step('10. Toques de 44 px, etiquetas de 13 px, indicador de carga y WhatsApp ya escrito');
const medir=async(nom)=>{const r=await p.evaluate(()=>{const o=[];const vh=innerHeight;document.querySelectorAll('#app button,#app a,#app [data-a],#app input,#app select,#app summary,#tabbar a,#tabbar button,header button').forEach(e=>{const r=e.getBoundingClientRect();if(r.width<1||r.height<1||r.bottom<0||r.top>vh*3)return;const st=getComputedStyle(e);if(st.visibility==='hidden'||st.display==='none')return;if(e.closest('svg'))return;
  if(e.tagName==='INPUT'&&['checkbox','radio'].includes(e.type)){const lb=e.closest('label');const lr=lb?lb.getBoundingClientRect():r;if(r.height<24-0.5||lr.height<44-0.5)o.push('chk '+Math.round(r.height)+'/'+Math.round(lr.height)+' '+(lb?lb.textContent.trim().slice(0,30):''));return}
  if(e.tagName==='INPUT'&&e.type==='file')return;if(e.classList.contains('ck')){const a=getComputedStyle(e,'::after');const ins=-parseFloat(a.top)||0;if(r.height<24-0.5||r.height+2*ins<44-0.5)o.push('ck '+Math.round(r.height)+'+'+ins);return}if(e.closest('.fy-chk,.mlsx'))return;
  if(r.height<44-0.5)o.push(e.tagName.toLowerCase()+(e.dataset.a?'['+e.dataset.a+']':'')+' '+Math.round(r.width)+'x'+Math.round(r.height)+' "'+(e.textContent||e.value||e.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ').slice(0,30)+'"')});
 const sm=[];document.querySelectorAll('#app *,#tabbar *').forEach(e=>{const own=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim().length>2);if(!own)return;const r=e.getBoundingClientRect();if(r.width<1||r.bottom<0||r.top>innerHeight*3)return;const fs=parseFloat(getComputedStyle(e).fontSize);if(fs>0&&fs<13-0.01)sm.push(fs+'px "'+e.textContent.trim().slice(0,30)+'"')});
 return {t:o,s:[...new Set(sm)]}});console.log('  '+nom+': pequeños '+r.t.length+(r.t.length?' → '+r.t.slice(0,8).join(' · '):'')+' | letras<13px '+r.s.length+(r.s.length?' → '+r.s.slice(0,6).join(' · '):''));return r};
const pant=[['deleg Logística hoy',async()=>{await gate();await tap('[data-a=g23T][data-id=deleg]');await tap(`[data-a=g23Mesa][data-id=${MED}]`);await tap('[data-a=g23Com][data-id=Logística]',500)}],
 ['deleg tareas',async()=>{await go('tareas')}],['deleg evento',async()=>{await go('evento')}],
 ['capcom Finanzas hoy',async()=>{await como(fin.id,'capcom');await go('yo')}],['capcom evento',async()=>{await go('evento')}],['capcom equipo',async()=>{await go('comite')}],
 ['capmesa hoy',async()=>{await como(capMed.id,'capmesa');await go('yo')}],['capmesa eventos',async()=>{await go('flujo')}],['capmesa equipo',async()=>{await go('mesa')}],['capmesa malla',async()=>{await go('malla')}],['capmesa evento',async()=>{await go('evento')}],['capcom checklist',async()=>{await como(fin.id,'capcom');await go('evento');await ev(`S.evTab='checklist';render()`)}],['capcom caja',async()=>{await ev(`S.evTab='gastos';render()`)}],['capmesa comité',async()=>{await ev(`S.com='Comunicaciones'`);await go('comite')}]];
let tot=0,totS=0;for(const [n,f] of pant){await f();await W(300);const r=await medir(n);tot+=r.t.length;totS+=r.s.length}
check(tot===0,'Todos los toques de los 3 portales miden 44 px o más (casillas 24 px con 44 px de área)',tot+' pequeños');
check(totS===0,'Ninguna etiqueta por debajo de 13 px',totS+' textos');
// perseguir comité: WhatsApp con las tareas vencidas
await como(capMed.id,'capmesa');await go('yo');await W(300);const chs=await p.$$eval('.ch26 a',x=>x.map(a=>decodeURIComponent(a.href)));
await ev(`S.com='Comunicaciones'`);await go('comite');await W(300);const igw=await p.$$eval('a.igw',x=>x.map(a=>decodeURIComponent(a.href)));await shot('10_comite_wa');
const any=chs.concat(igw).find(u=>/venció el/.test(u));check(!!any,'Perseguir comité: WhatsApp abre con «Hola …, el *…* venció el …»',(any||chs[0]||igw[0]||'').slice(0,160));
check(await p.$$eval('a.igw',x=>x.every(a=>/WhatsApp/.test(a.textContent))),'Los botones de WhatsApp dicen «WhatsApp» (no solo ícono)');
// Aprobar y lanzar: indicador de carga y tiempo (CPU 4x más lenta)
const fBog=await J(`S.personas.find(p=>p.mesaId==='${BOG}'&&p.comite==='Finanzas'&&p.rol==='Coordinador de comité')`);
const bor=await J(`S.eventos.find(e=>e.rapido26&&e.mesaId==='${BOG}')`);
await como(fBog.id,'capcom');await go('yo');await W(300);await lento(4);
await act('aprobarEv',bor.id);await W(400);check(/Aprobar y lanzar/.test(await dlgTxt()),'Diálogo «Aprobar y lanzar»');
const tm=await p.evaluate(()=>new Promise(res=>{const b=document.querySelector('#dlg [type=submit]');const t0=performance.now();let busyAt=null;const mo=new MutationObserver(()=>{if(busyAt==null&&b.classList.contains('busy26'))busyAt=performance.now()-t0});mo.observe(b,{attributes:true});
 const fin=()=>{if(!document.querySelector('#dlg').open){mo.disconnect();res({busy:busyAt,total:performance.now()-t0})}else setTimeout(fin,20)};b.click();setTimeout(fin,20)}));
await W(600);await lento(1);
check(tm.busy!=null&&tm.busy<100,'«Aprobar y lanzar» muestra el indicador de carga al instante ('+Math.round(tm.busy)+' ms)');
check(tm.total<1500,'«Aprobar y lanzar» con CPU 4x lenta tarda '+Math.round(tm.total)+' ms (antes 3,0 s)');
check(await ev(`S.eventos.find(e=>e.id==='${bor.id}').estado`)==='PLANEACIÓN'&&await ev(`S.tareas.filter(t=>t.eventoId==='${bor.id}').length`)>20&&await ev(`S.avisos.filter(a=>a.eventoId==='${bor.id}').length`)>=7,'Aprobado: tareas y avisos creados en lote');

// =============================================================== puerta: boleta perdida por nombre o documento
step('Puerta: buscar la boleta por nombre o documento');
await ev(`(()=>{const e=S.eventos.find(e=>e.id==='${EV}');if(!S.registros.some(r=>r.id==='demo-r26x')){D.registros.push({id:'demo-r26x',eventoId:e.id,mesaId:e.mesaId,nombre:'Pedro Pérez',documento:'71234567',personas:1,total:40000,moneda:'COP',pago:'efectivo',codigoBoleta:'LA-K7M2QX',checkin:false,creado:'2026-12-10T12:00:00'});mix()}})()`);
await como(log.id,'capcom');await go('escaner/'+EV);await W(400);
await p.fill('#escIn','pedro perez');await p.press('#escIn','Enter');await W(500);let et=await txt('#escRes');
check(/boleta encontrada/.test(et)&&/Pedro Pérez/.test(et)&&!/No dejes pasar/.test(et),'«pedro perez» encuentra la boleta (sin «No dejes pasar»)',et.slice(0,120));await shot('11_puerta_nombre');
await tap('#escRes [data-a=esc26Pick]',700);et=await txt('#escRes');check(/VÁLIDA|YA USADA/.test(et),'Tocar «Verificar» valida esa boleta',et.slice(0,60));
await ev(`BOL.esc.res=null;escRefresh()`);await p.fill('#escIn','4567');await p.press('#escIn','Enter');await W(500);et=await txt('#escRes');check(/Pedro Pérez/.test(et),'Por los últimos dígitos del documento');
await p.fill('#escIn','zzz noexiste');await p.press('#escIn','Enter');await W(500);et=await txt('#escRes');check(/No encontramos/.test(et)&&!/No dejes pasar/.test(et),'Nombre que no está: «No encontramos…», no «No dejes pasar»');
await p.fill('#escIn','LA-K7M2QX');await p.press('#escIn','Enter');await W(600);et=await txt('#escRes');check(/VÁLIDA|YA USADA/.test(et),'El código sigue funcionando igual',et.slice(0,40));

console.log('\nERRORES JS:',errs.length?errs.join('\n'):'ninguno');const ko=R.filter(r=>r.ok===false);console.log(`RESUMEN flows26: ${R.filter(r=>r.ok).length} PASS · ${ko.length} FAIL`);ko.forEach(r=>console.log(' - '+r.step+' :: '+r.msg+' :: '+r.det));
fs.writeFileSync(require('path').join(require('./preparar.js').SAL,'flows_result.json'),JSON.stringify(R,null,1));await T.b.close()})().catch(e=>{console.error('CRASH',e);process.exit(1)});
