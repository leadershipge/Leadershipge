// De 1 a 4 oradores por evento: se escogen al crear (WhatsApp, evento rápido y ficha), el bot le confirma a cada uno y el flyer sale con todos.
// Uso: node pruebas/oradores-varios.js (datos de ejemplo). CAPTURAS=/carpeta guarda pantallazos.
const L=require('./lib.js');const URLO=require('./preparar.js')('src27','oradores-varios.html');
(async()=>{const T=await L({url:URLO});const {p,ev,W,check,step}=T;const H=require('./ayuda-wa.js')(T);const {J}=H;await T.desk();
 const shot=async n=>{if(process.env.CAPTURAS)await p.screenshot({path:process.env.CAPTURAS+'/'+n+'.png'})};
 const tap=async(s,ms=350)=>{await p.click(s);await W(ms)};const ult=async()=>(await H.ultimos(1))[0]||{t:''};
 const cap=await J(`S.personas.find(x=>x.mesaId==='demo-bog'&&x.rol==='Capitán').id`),tel=await ev(`S.personas.find(x=>x.id===${JSON.stringify(cap)}).telefono`);
 await ev(`P23.como(${JSON.stringify(cap)})`);await W(300);
 const B=await J(`S.oradores.filter(o=>esOradorL(o)&&oraNombre(o)&&!/Santiago Montoya/.test(oraNombre(o))).slice(0,3).map(o=>({id:o.id,n:oraNombre(o),c:o.nombre}))`);
 await ev(`${JSON.stringify(B)}.forEach((b,i)=>{const o=D.oradores.find(x=>x.id===b.id);o.whatsapp='+5730000077'+(10+i)});mix()`);
 step('Crear por WhatsApp con tres oradores');
 await H.abrir(tel);await H.escribir('crear evento');await H.fila('Super Meeting');await H.escribir('20 de enero');await H.escribir('7 pm');await H.fila('Hotel Tequendama');await H.fila('Santiago Montoya');
 await H.boton('Agregar otro');await H.escribir(B[0].n);let u=await ult();check(/Van 2 oradores/.test(u.t),'Va el segundo orador',u.t);
 await H.boton('Agregar otro');await H.escribir(B[0].n);check(!/Van 3/.test((await ult()).t),'No deja repetir a la misma persona',(await ult()).t);
 if(!/Van 3/.test((await ult()).t))await H.escribir(B[1].n);u=await ult();check(/Van 3 oradores/.test(u.t),'Va el tercero',u.t);await shot('whatsapp');
 await H.boton('Nadie más');u=await ult();if(/¿Cómo es la entrada/.test(u.t)){await H.boton('Con valor');await H.escribir('40 mil')}u=await ult();if(/presupuesto total/.test(u.t))await H.boton('Usar referencia');
 u=await ult();check([B[0].n,B[1].n].every(n=>u.t.includes(n)),'El resumen trae a los tres',u.t);await H.boton('Enviar a Finanzas');
 const id=await J(`(S.eventos.filter(e=>e.creadoPor&&e.creadoPor.via==='WhatsApp').pop()||{}).id`),E=`S.eventos.find(e=>e.id===${JSON.stringify(id)})`;
 check(await ev(`oraTodos(${E}).length`)===3,'El evento queda con tres oradores',await J(`oraTodos(${E})`));
 step('El bot le confirma a cada uno');
 await ev(`upd('eventos',${JSON.stringify(id)},{estado:'PLANEACIÓN',aprobado:{por:'Prueba',cuando:new Date().toISOString()}})`);await W(300);await ev('waSync()');await W(400);
 const inv=await J(`S.mensajes.filter(m=>m.eventoId===${JSON.stringify(id)}&&m.codigo==='ORA-01').map(m=>m.paraNombre)`);check(new Set(inv).size===3,'Cada orador recibe su propia invitación',inv);
 check(await ev(`!oradoresOK(${E})&&flyChecks(${E}).some(c=>c[0]==='v')`),'Sin confirmar no hay flyer');
 // las invitaciones programadas salen de una vez
 const salir=()=>ev(`Promise.all(S.mensajes.filter(m=>m.eventoId===${JSON.stringify(id)}&&/^ORA/.test(m.codigo||'')&&m.estado==='programado').map(m=>upd('mensajes',m.id,{estado:'enviado',enviado:new Date().toISOString()})))`);await salir();await W(300);
 for(const [i,t] of [await ev(`(D.oradores.find(o=>/Santiago Montoya/.test(oraNombre(o)))||{}).whatsapp`),'+573000007710'].entries()){await H.abrir(t);const ok=await H.boton('Confirmo');check(ok,'El orador '+(i+1)+' confirma desde su chat',await H.ultimos(2));await W(300)}
 check(await ev(`oradorOK(${E})&&!oradoresOK(${E})&&oraFaltan(${E}).length===1`),'Con dos de tres, todavía espera al que falta',await J(`oraFaltan(${E})`));
 check((await J(`flyChecks(${E})`)).some(c=>c[0]==='v'&&c[1].includes(B[1].n.split(' ').slice(-1)[0])),'Y dice quién falta por confirmar');
 await H.abrir('+573000007711');await H.boton('No puedo');check(await ev(`oradoresOK(${E})&&oraMasVa(${E}).length===1`),'Si uno no puede, sale de la lista y el flyer sigue con los otros dos',await J(`${E}.oradoresMas`));
 check((await J(`flySpeakers(${E}).map(s=>s.nombre)`)).length===2&&await ev(`flyOps(${E}).ops.filter(o=>o.k==='foto').length===2`),'El flyer trae a los dos confirmados');
 check(await ev(`flyNormas(${E}).length===0`),'Y cumple la directriz de diseño',await J(`flyNormas(${E})`));
 step('Evento rápido');
 await ev(`S.portal='central';location.hash='';P23.como(${JSON.stringify(cap)})`);await W(400);await ev(`mesaId='demo-bog';A.rap26()`);await W(400);await tap('#dlg [type=submit]');if(await T.has('#dlg input[name=r26lug]'))await tap('#dlg [type=submit]');
 check(await p.$$eval('#dlg input[name=r26n]',x=>x.length)===4,'Pregunta cuántos oradores, de 1 a 4');await p.check('#dlg input[name=r26n][value="4"]',{force:true});await W(300);
 check(await p.$$eval('#dlg [id^=r26o]',x=>x.length)===4,'Con 4 salen cuatro casillas');const cuatro=['Santiago Montoya',...B.map(b=>b.n)];for(let i=0;i<4;i++)await p.fill('#r26o'+(i?i+1:''),cuatro[i]);await shot('rapido-4');
 check(await ev(`(rapLeer26(),e=>oraTodos(e).length)(0)||1`)!==0&&(await J(`(rapLeer26(),oraTodos(rapEv26(S.mesas.find(m=>m.id==='demo-bog'))))`)).length===4,'El evento queda con los cuatro');
 await T.mobile();await W(300);check(await p.evaluate(()=>{const d=document.querySelector('#dlg');return d.scrollWidth<=d.clientWidth+1}),'Cabe en el celular');await shot('rapido-4-celular');await T.desk();await ev(`$('#dlg').close()`);await W(300);
 step('Ficha completa');
 await ev(`abrirFicha(${E},6)`);await W(400);check(await p.$eval('#dlg input[name=w_nora]:checked',x=>x.value)==='2','La ficha abre con los oradores que van');
 await p.check('#dlg input[name=w_nora][value="3"]',{force:true});await W(300);await p.fill('#w_ora3',B[2].n);await shot('ficha-3');await ev('wzSalir()');await W(400);
 check((await J(`oraTodos(${E})`)).length===3&&await ev(`${E}.oradoresMas.find(x=>x.nombre===${JSON.stringify(B[0].n)})?.estado`)==='confirmado','Agregar uno no borra la confirmación de los demás',await J(`${E}.oradoresMas`));
 check(await ev(`!oradoresOK(${E})`),'El nuevo también tiene que confirmar');
 check(!T.errs.length,'Sin errores en la página',T.errs.join(' | '));
 const ko=T.R.filter(r=>!r.ok&&r.msg).length;console.log(`RESUMEN oradores por evento: ${T.R.length-ko} PASS · ${ko} FAIL`);await T.b.close();process.exit(ko?1:0)
})().catch(e=>{console.error(e);process.exit(1)});
