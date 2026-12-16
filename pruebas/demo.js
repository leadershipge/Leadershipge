// Prueba del «Modo demostración» (Parte D): portal central en escritorio y hoja «Más» en celular.
const L=require('/tmp/op/lib.js');(async()=>{const T=await L();const {p,ev,act,go,txt,shot,W,errs,check}=T;
const J=async s=>{const r=await ev('JSON.stringify('+s+')');return r===undefined?null:JSON.parse(r)};
await T.desk();await act('portal','central');await go('interno');
check(await T.has('#dm21Btn'),'Botón «Modo demostración» en el portal central');await shot('d0_central');
const antes=await J(`{ev:S.eventos.length,reg:S.registros.length,msg:S.mensajes.length,R:Object.values(S.R).reduce((a,x)=>a+(x?x.length:0),0)}`);
await p.click('#dm21Btn');const t0=Date.now();let last=-2,k=0;const PT=new Set();
while(Date.now()-t0<150000){const i=await ev('DM.i');const on=await ev('DM.on');if(i!==last){last=i;await shot('d'+(++k)+'_paso'+i);const pt=await ev("typeof tipo23==='function'?tipo23()+(tipo23()==='capcom'?':'+com23():''):''");if(pt)PT.add(pt);console.log('paso',i,pt,(await txt('#dm21')).slice(-160))}if(!on)break;await W(500)}
if(await ev("typeof tipo23==='function'"))check(PT.size>=4&&PT.has('royal')&&PT.has('capmesa')&&[...PT].some(x=>x.startsWith('capcom:')),'src23: la demostración cambia de portal a medida que avanza',[...PT].join(' → '));
const fin=await ev('DM.i');check(fin===10,'La demostración completa los 10 pasos',fin+' · '+(await txt('#dm21')));
const id=await ev('DM.id');const e=await J(`S.eventos.find(e=>e.id===DM.id)`);
check(e&&e.oradorConfirmado&&/Santiago|Mariana|Carlos/.test(e.orador),'El suplente quedó como titular confirmado',e&&e.orador);
const res=await J(`(()=>{const e=S.eventos.find(e=>e.id===DM.id);return {est:estadoEv(e).k,reg:S.registros.filter(r=>r.eventoId===e.id).length,ent:S.registros.filter(r=>r.eventoId===e.id&&bolEntraron(r)>0).length,ci:!!lgCierre(e),enc:S.encuestas.filter(x=>x.eventoId===e.id).length,cm:S.compromisos.filter(x=>x.eventoId===e.id).length,vis:(vsDe(e)?.espacios||[]).length,tarde:S.tareas.filter(t=>t.eventoId===e.id&&isTarde(t)).length,pend:S.tareas.filter(t=>t.eventoId===e.id&&t.estado!=='hecho').length,real:S.R.eventos.length+S.R.registros.length}})()`);
console.log(JSON.stringify(res));
check(res.reg===4&&res.ent===3&&res.ci&&res.enc===5&&res.cm===2&&res.vis===2&&res.tarde>=1,'Resultados del recorrido: 4 boletas, 3 entradas, caja cerrada, 5 encuestas, 2 compromisos, 2 espacios, 1 tarea tarde',JSON.stringify(res));
check(res.est==='CERRADO','El evento de demostración termina CERRADO',res.est);
await p.click('[data-a=dmInforme]');await W(600);await shot('d_informe',true);check((await txt()).includes('Super Meeting · Demostración'),'«Ver el informe» abre el informe');
await p.click('[data-a=dmCerrar]');await W(600);
const desp=await J(`{ev:S.eventos.length,reg:S.registros.length,msg:S.mensajes.length,R:Object.values(S.R).reduce((a,x)=>a+(x?x.length:0),0),resto:Object.keys(D).reduce((a,c)=>a+(Array.isArray(D[c])?D[c].filter(x=>x&&(x.eventoId===${JSON.stringify(id)}||x.id===${JSON.stringify(id)})).length:0),0)}`);
console.log(JSON.stringify(antes),JSON.stringify(desp));
check(desp.resto===0&&desp.ev===antes.ev&&desp.reg===antes.reg,'Al cerrar se borra todo lo de la demostración',JSON.stringify(desp));
check(desp.R===antes.R,'No se tocó ningún dato real (S.R)',antes.R+' → '+desp.R);
check(await ev('S.portal')==='central'&&!(await T.has('#dm21')),'Vuelve al portal central y se cierra el panel');
// celular: desde la hoja «Más» de otra mesa
await T.mobile();await act('portal','demo-med');await go('yo');
await ev(`document.querySelector('#masBtn')?.click()`);await W(500);
check(await T.has('#mas [data-a=demoSim]'),'«Modo demostración» en la hoja «Más»');await shot('d_mas');
await p.$eval('#mas [data-a=demoSim]',e=>e.click());await W(4000);await shot('d_mobile_corriendo');
check(await ev('DM.on')&&await ev(`$('#mas').classList.contains('open')`)===false,'Desde «Más» arranca y cierra la hoja');
await ev(`A.dmPausa()`);await W(800);const i1=await ev('DM.i');await W(2500);check(await ev('DM.i')===i1&&await ev('DM.pausa'),'Pausar detiene el recorrido');
await p.click('[data-a=dmCerrar]');await W(3000);check(!(await ev('DM.on'))&&await ev('S.portal')==='demo-med','Detener a la mitad borra y vuelve al portal de la mesa',await ev('S.portal'));
check(await ev(`Object.keys(D).every(c=>!Array.isArray(D[c])||!D[c].some(x=>x&&String(x.eventoId||'').startsWith('demo-sim')))`),'Detener a la mitad no deja restos');
console.log('ERRORES JS:',errs.length?errs.join('\n'):'ninguno');const ko=T.R.filter(r=>r.ok===false).length;console.log(`RESUMEN demo: ${T.R.filter(r=>r.ok).length} PASS · ${ko} FAIL`);await T.b.close()})();
