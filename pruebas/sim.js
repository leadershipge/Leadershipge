// Sprint 8 · Operador simulador: un Super Meeting nuevo de punta a punta en la mesa demo de Bogotá.
// Uso: node pruebas/sim.js [src27] [hasta-paso]
// Reloj: pruebas/lib.js reemplaza Date con un desplazamiento (window.__setOff) ANTES de que cargue la app:
// mover el reloj = mover today(), las fechas de la plataforma y el reloj de WhatsApp (waNow = Date.now()+waOff, waOff=0).
const L=require('./lib.js');const fs=require('fs');
const SRC=process.argv[2]||'src27';const HASTA=+(process.argv[3]||99);
const URL0=require('./preparar.js')(SRC);
(async()=>{const T=await L(/^src2[6-9]/.test(SRC)?{url:URL0+'?debug=1'}:{url:URL0});/* src26: «Simular sin internet» solo con ?debug=1 */const {p,ev,act,go,txt,shot,mobile,desk,setDay:setDay1,step,check,note,click,has,W,errs,R}=T;
const setDay=async(d,h)=>{X.hoyActual=d;await setDay1(d,h)};const J=async s=>{const r=await ev('JSON.stringify('+s+')');return r===undefined?null:JSON.parse(r)};
const X={};const addD=(ymd,n)=>{const [y,m,d]=ymd.split('-').map(Number);const t=new Date(Date.UTC(y,m-1,d+n));return t.toISOString().slice(0,10)};const MESA='demo-bog',OTRA='demo-med';
await setDay(await ev('today()'),'09:30');const HOY0=await ev('today()');X.hoy0=HOY0;X.fecha=await ev(`addDays(today(),25)`);
const persona=async(c,rol='Coordinador de comité')=>J(`S.personas.find(p=>p.mesaId==='${MESA}'&&p.comite===${JSON.stringify(c)}&&p.rol===${JSON.stringify(rol)})`);
const P23=async()=>ev("typeof P23==='object'&&typeof entrar23==='function'");
// src23: cada persona entra a SU portal (capitán de mesa, capitán de comité o delegado) según su cargo
const soy=async(id,tipo)=>{if(await P23())await ev(`P23.como(${JSON.stringify(id)}${tipo?','+JSON.stringify(tipo):''})`);else await ev(`ls.set('la-yo-${MESA}',${JSON.stringify(id)});render()`);await W(200)};
// src23: lo que es de un comité (flyer, escáner, gastos, calificar) lo hace su capitán de comité, desde su portal
const capCom=async c=>{const pc=await persona(c);return pc};
// src23: la bandeja de WhatsApp y los botones del teléfono simulado viven en el portal del capitán de mesa
const comoCapMesa=async()=>{if(await P23()&&X.cap)await soy(X.cap.id,'capmesa')};
const today0=()=>X.hoyActual;const E=()=>J(`S.eventos.find(e=>e.id===${JSON.stringify(X.id)})`);
const est=()=>ev(`estadoEv(S.eventos.find(e=>e.id===${JSON.stringify(X.id)})).k`);
const btns=async(sel='#app')=>p.$$eval(sel+' [data-a]',x=>x.map(e=>e.dataset.a+(e.dataset.id?':'+e.dataset.id:'')+'['+e.textContent.trim().replace(/\s+/g,' ').slice(0,30)+']'));
const iso=async(label,fn)=>{ // aislamiento: desde el portal de otra mesa el evento no aparece
 await act('portal',OTRA);const r=[];for(const h of ['yo','capitan','mesa','cartelera','asistente','lugares','aprender','malla']){await go(h);const t=await txt();if(X.nombre&&t.includes(X.nombre))r.push(h)}
 await go('evento');await ev(`eventoId=${JSON.stringify(X.id)};render()`);await W(200);const t=await txt();const leak=t.includes('Carolina Vargas')&&!t.includes('no está en tu mesa')&&!t.includes('Evento no encontrado');
 const pub=fn?await fn():true;
 await act('portal',MESA);check(!r.length&&!leak,'Aislamiento ('+label+'): el evento no se ve desde '+OTRA,r.join(',')+(leak?' evento-directo':''));return r};
const pasos=[];
// ------------------------------------------------------------------ 1
pasos.push(async()=>{step('1. Capitán crea el evento con la Ficha');await mobile();
 await act('portal',MESA);const cap=await J(`capitan('${MESA}')`);X.cap=cap;
 await go('yo');await click(`[data-a=soyYo][data-id="${cap.id}"]`,400);
 check((await txt()).includes('Hola, '+cap.nombre.split(' ')[0]),'Mi día saluda al capitán');
 await click('[data-a=nuevoEvento]',400);
 const next=async()=>{await click('#dlg [type=submit]',350);const e=(await p.textContent('#wErr').catch(()=>''))||'';if(e)note('Menor','Error en la ficha: '+e)};
 await p.check('input[name=tipo][value=super-meeting]');await W(150);await p.fill('#w_nombre','Super Meeting Bogotá · Liderazgo sin límites');await next();
 await p.check('input[name=organizador][value="La mesa"]');await W(600);
 await p.check('input[name=formato][value=Presencial]');await W(600);
 await p.fill('#w_fecha',X.fecha);await p.fill('#w_horaApertura','17:00');await p.fill('#w_horaInicio','18:00');await next();
 const pk=await p.$$eval('[data-a=lgWzPick]',x=>x.map(e=>e.dataset.id+'|'+e.textContent));check(pk.length>=2,'El paso Lugar ofrece el directorio de Bogotá',pk.length);
 X.lugarId=pk.find(x=>x.includes('Tequendama')).split('|')[0];
 await click(`[data-a=lgWzPick][data-id="${X.lugarId}"]`,400);
 check(await p.$eval('#w_capacidad',e=>e.value)==='250','Elegir del directorio llena lugar, dirección y capacidad');
 await next();
 await p.fill('#w_meta','200');await p.check('input[name=modo][value=valor]');await W(100);await p.fill('#w_precio','40000');await next();
 await p.fill('#w_orador','Carolina Vargas');await p.fill('#w_oradorSuplente','Santiago Montoya');await p.check('#w_visita');await next();
 check(await p.$eval('#w_capitanEv',e=>e.value)===cap.id,'El capitán del evento viene preseleccionado');await next();
 const sug=await p.$$eval('[data-a=lgUsarRef]',x=>x.map(e=>e.dataset.k+'='+e.dataset.v));check(sug.length>=5,'El presupuesto muestra referencias (sugerencias) por rubro',sug.join(' '));
 X.presLugarPre=await p.$eval('#wp_lugar',e=>e.value);
 if(!X.presLugarPre)note('Menor','El lugar elegido del directorio tiene precio de referencia (COP 3.200.000) pero el rubro «Lugar» del presupuesto queda vacío; la sugerencia es el promedio de la ciudad.');
 for(const k of ['sonido','refrigerio','transporte','hospedaje','impresos'])await click(`[data-a=lgUsarRef][data-k=${k}]`,120);
 await p.fill('#wp_lugar','3200000');await p.fill('#wp_otros','0');await W(150);
 X.presVals=await p.$$eval('.wpres input',x=>x.map(e=>e.id+'='+e.value).join(' '));
 check(!X.presVals.includes('wp_sonido=,'),'«Usar» copia la sugerencia al campo',X.presVals);
 await next();await shot('01_revisar');
 const rv=await txt('#dlg');check(rv.includes('La ficha está completa'),'Revisión: ficha completa',rv.slice(0,300));
 await click('#dlg [type=submit]',600);
 X.id=await ev('eventoId');const e=await E();X.nombre=e.nombre;
 check(e&&e.estado==='BORRADOR'&&e.envioFinanzas&&e.envioFinanzas.porId===cap.id,'Enviado a Finanzas (BORRADOR · por aprobar), enviado por el capitán',JSON.stringify(e&&e.envioFinanzas));
 check(e.lugarId===X.lugarId&&e.visita===true&&e.oradorId,'La ficha guarda lugarId, visita y el orador del banco',[e.lugarId,e.visita,e.oradorId].join());
 X.presTotal=await ev(`presTotal(S.eventos.find(e=>e.id===eventoId))`);
 console.log('evento',X.id,X.nombre,e.fecha,'pres',X.presTotal,e.moneda);
 await shot('01_evento');
 const fin1=await J(`S.mensajes.filter(m=>m.eventoId===${JSON.stringify(X.id)}).map(m=>m.codigo+'|'+m.paraNombre+'|'+m.estado)`);
 check(fin1.some(x=>x.startsWith('FIN-01')),'WhatsApp FIN-01 a Finanzas generado',fin1.join(' ; '));
 await iso('borrador');
});
// ------------------------------------------------------------------ 2
pasos.push(async()=>{step('2. Finanzas (otra persona) aprueba');
 const fin=await persona('Finanzas');X.fin=fin;
 await go('yo');await click('[data-a=noSoyYo]',300);await click(`[data-a=soyYo][data-id="${fin.id}"]`,400);
 const b=await btns();const ap=b.find(x=>x.startsWith('aprobarEv:'+X.id));
 check(ap,'Mi día de Finanzas muestra «Aprobar» del nuevo evento',b.filter(x=>/aprobar|Aprobar/.test(x)).join(' '));
 await shot('02_midia_fin');
 // el capitán NO puede aprobar (control)
 X.capNoAp=await ev(`noAprueba(S.eventos.find(e=>e.id===${JSON.stringify(X.id)}),capitan('${MESA}'))`);check(X.capNoAp,'El capitán no puede aprobar su propia ficha',X.capNoAp);
 if(ap)await click(`#app [data-a=aprobarEv][data-id="${X.id}"]`,400);else{await act('aprobarEv',X.id)}
 const dl=await txt('#dlg');check(dl.includes('Apruebas como '+fin.nombre),'Diálogo «Apruebas como <Finanzas>»',dl.slice(0,200));
 await click('#dlg [type=submit]',900);
 const e=await E();check(e.estado!=='BORRADOR','El evento sale de BORRADOR',e.estado);
 const k=await est();check(k==='PLANEACIÓN','Estado PLANEACIÓN',k);
 const nt=await ev(`S.tareas.filter(t=>t.eventoId===${JSON.stringify(X.id)}).length`);X.nTareas=nt;
 const vs=await ev(`S.tareas.filter(t=>t.eventoId===${JSON.stringify(X.id)}&&/Visita|itinerario|Diamantes/i.test(t.titulo)).map(t=>t.comite+':'+t.titulo).join(' ; ')`);
 check(nt>=25,'Tareas creadas para los 7 comités',nt+' tareas · visita: '+vs);
 const av=await J(`S.avisos.filter(a=>a.eventoId===${JSON.stringify(X.id)}).map(a=>a.comite+'|'+(a.paraNombre||'')+'|'+(a.copiaNombre||''))`);
 check(av.length>=7,'Avisos a los comités ('+av.length+')',av.join(' ; '));
 await ev('waSync()');
 const ms=await J(`S.mensajes.filter(m=>m.eventoId===${JSON.stringify(X.id)}).map(m=>m.codigo+'|'+m.paraNombre+'|'+m.estado+'|'+(m.cuando||'').slice(0,16))`);
 console.log('mensajes',ms.length,ms.join('\n  '));
 const lan=ms.filter(x=>x.startsWith('LAN-01')).length;check(lan>=6,'LAN-01 a los delegados de cada comité',lan);
 // bandeja del asistente
 await desk();await comoCapMesa();await go('asistente');const t=await txt();check(t.includes(X.nombre)||t.includes('Super Meeting'),'La bandeja del asistente muestra los mensajes del evento');await shot('02_bandeja');await mobile();
 const fin01=await J(`S.mensajes.find(m=>m.eventoId===${JSON.stringify(X.id)}&&m.codigo==='FIN-01')`);
 X.fin01=fin01;
 check(fin01&&fin01.paraNombre===fin.nombre,'FIN-01 iba a la persona de Finanzas que aprobó',fin01&&fin01.paraNombre);
 // el capitán asigna delegados de la semana a Logística y Comunicaciones (checklist › comités)
 await soy(X.cap.id);await go('evento');await ev(`eventoId=${JSON.stringify(X.id)};S.evTab='comites';render()`);await W(300);
 const ab=(await btns()).filter(x=>x.startsWith('asignar'));if(!ab.length){await ev(`S.evTab='checklist';render()`);await W(200)}
 for(const c of ['Logística','Comunicaciones']){const sel=`[data-a=asignar][data-id="${c}"]`;if(!(await has(sel))){check(false,'Botón «Asignar delegados» de '+c,(await btns()).filter(x=>/asign|Asign/.test(x)).join());continue}
  await click(sel,400);if(!(await ev(`$('#dlg').open`))){check(false,'Se abre el diálogo «Delegados de '+c+'»',await txt('#toast'));continue}const op=await p.$$eval('#dlgForm input[name=dl]',x=>x.map(e=>e.value));
  if(op.length){const mid=await ev(`S.personas.find(p=>p.id===${JSON.stringify(op[op.length-1])}).rol`);await p.check(`#dlgForm input[name=dl][value="${op[op.length-1]}"]`);}
  await click('#dlg [type=submit]',500);if(await ev(`$('#dlg').open`))await ev(`$('#dlg').close()`);
  const d=await J(`(S.eventos.find(e=>e.id===${JSON.stringify(X.id)}).delegados||{})[${JSON.stringify(c)}]||[]`);check(d.length,'El capitán asigna un delegado de '+c,await txt('#toast'));}
 await iso('aprobado');
});
// ------------------------------------------------------------------ 3
pasos.push(async()=>{step('3. Oradores: malla, invitación, rechazo del titular y suplente');
 const co=await persona('Oradores');X.coOra=co;await soy(co.id);
 await go('malla');const t=await txt();check(t.includes(X.nombre),'El evento aparece en la malla');
 const b=(await btns()).filter(x=>x.includes(X.id));await shot('03_malla',true);
 let e=await E();check(e.oradorEstado==='invitado'||e.oraInvitado,'Al aprobar, el titular queda Invitado (ORA-01 automático)',e.oradorEstado+'|'+e.oraInvitado);
 if(!e.oraInvitado){await click(`[data-a=mlInv][data-id="${X.id}"]`);}
 const waBtn=async(codigo,para,label)=>{await comoCapMesa();const m=await J(`S.mensajes.filter(m=>m.eventoId===${JSON.stringify(X.id)}&&m.codigo==='${codigo}'&&m.paraNombre===${JSON.stringify(para)}).pop()`);
  if(!m){check(false,`Mensaje ${codigo} a ${para} existe`);return null}
  await go('asistente/c/'+encodeURIComponent(m.conv));await W(300);const i=m.botones.findIndex(b=>b.t===label);
  const sel=`[data-a=waBtn][data-id="${m.id}"][data-i="${i}"]`;const n=await has(sel);check(n,`Botón «${label}» visible en ${codigo} (${para})`,m.estado);
  if(n)await click(sel,700);else await act('waBtn',m.id,{i:String(i)});await ev('waSync()');return m};
 X.waBtn=waBtn;
 await desk();await waBtn('ORA-01','Carolina Vargas','No puedo');await shot('03_ora01_nopuedo');
 e=await E();check(/Santiago Montoya/.test(e.orador),'El suplente pasa a titular',e.orador+' | sup='+e.oradorSuplente);
 check(e.cambioOrador&&!e.oradorConfirmado,'Cambio de orador registrado, sin confirmar',JSON.stringify(e.cambioOrador));
 const ms=await J(`S.mensajes.filter(m=>m.eventoId===${JSON.stringify(X.id)}&&/ORA-0[16]|CAM|HUM/.test(m.codigo)).map(m=>m.codigo+'|'+m.paraNombre+'|'+m.estado)`);console.log('  ',ms.join(' ; '));
 check(ms.some(x=>x.startsWith('ORA-06|')&&/Santiago/.test(x)),'ORA-06 al suplente');
 await waBtn('ORA-06',e.orador,'Acepto');await shot('03_ora06_acepto');
 e=await E();check(e.oradorConfirmado===true,'El suplente confirmó por WhatsApp → orador confirmado',e.oradorEstado);
 const tk=await J(`S.tareas.filter(t=>t.eventoId===${JSON.stringify(X.id)}&&t.comite==='Oradores').map(t=>t.titulo+':'+t.estado)`);console.log('  tareas Oradores',tk.join(' ; '));
 check(tk.some(x=>x==='Oradores confirmados:hecho'),'Tarea «Oradores confirmados» hecha');
 const ms2=await J(`S.mensajes.filter(m=>m.eventoId===${JSON.stringify(X.id)}).map(m=>m.codigo+'|'+m.paraNombre)`);
 const dd=await J(`(()=>{const a=S.mensajes.filter(m=>m.eventoId===${JSON.stringify(X.id)}&&m.dir==='out');const k=m=>m.codigo+'|'+m.para+'|'+m.texto;return a.filter((m,i)=>a.findIndex(x=>k(x)===k(m))!==i).map(m=>m.codigo+'|'+m.paraNombre+'|'+m.texto.slice(0,90))})()`);
 if(dd.length)note('Importante','Mensajes repetidos: '+dd.join(' // '));
 console.log('  SAL',JSON.stringify(await J(`S.mensajes.filter(m=>m.eventoId===${JSON.stringify(X.id)}&&m.codigo==='SAL-01').map(m=>[m.id,m.clave,m.texto.slice(0,80),m.para])`)));
 console.log('  msgs tras confirmar',ms2.filter(x=>/ORA|COM/.test(x)).join(' ; '));
 await mobile();await go('malla');await shot('03_malla2');
});
// ------------------------------------------------------------------ 4
pasos.push(async()=>{step('4. Atención al orador arma la Visita');await mobile();
 const ao=await persona('Atención al orador');X.ao=ao;await soy(ao.id);
 await go('evento');await ev(`eventoId=${JSON.stringify(X.id)};render()`);await W(200);
 const eb=await btns();const acc=eb.filter(x=>/visita|Visita/.test(x));check(acc.length||(await p.$$('a[href^="#visita/"]')).length,'El evento ofrece el acceso a la Visita',eb.join(' | '));
 await go('visita/'+X.id);let t=await txt();console.log(' VIS',t.slice(0,600));console.log(' btns',(await btns()).join(' | '));
 if(await has('[data-a=vsActivar]'))await click('[data-a=vsActivar]',500);
 await click('[data-a=vsLleg]',400);console.log(' dlg',(await txt('#dlg')).slice(0,300));
 await shot('04_lleg');
 await p.fill('#vsl_det','AV 9421 desde Medellín');await p.fill('#vsl_h','15:20');await p.fill('#vsl_lug','Aeropuerto El Dorado, puerta 5');
 const hot=await p.$$eval('#vsl_hl option',x=>x.map(o=>o.value+'|'+o.textContent));console.log(' hoteles',hot.join(' ; '));
 if(hot.length>1)await p.selectOption('#vsl_hl',hot[1].split('|')[0]);else await p.fill('#vsl_hn','Hotel Tequendama');
 await p.fill('#vsl_hc','RES-5521');await p.fill('#vsl_hv','450000');await p.fill('#vsl_rd','AV 9430');await p.fill('#vsl_rh','11:00');await p.fill('#vsl_tc','420000');
 await click('#dlg [type=submit]',600);
 // cena con los Diamantes
 await click(`[data-a=vsEspNuevo]`,400);await p.selectOption('#vse_t','cena');await p.fill('#vse_ti','Cena con los Diamantes');await p.fill('#vse_h','19:30');
 await p.fill('#vse_ln','Restaurante Harry Sasson');await p.fill('#vse_cu','12');await p.fill('#vse_co','900000');await p.selectOption('#vse_fil','diamantes');await p.selectOption('#vse_es','confirmado');
 await shot('04_cena');await click('#dlg [type=submit]',600);
 await click(`[data-a=vsEspNuevo]`,400);await p.selectOption('#vse_t','reunion');await p.fill('#vse_ti','Reunión privada con el liderazgo');
 await p.fill('#vse_f',await ev(`S.eventos.find(e=>e.id===${JSON.stringify(X.id)}).fecha`));await p.fill('#vse_h','14:00');await p.fill('#vse_ln','Suite del hotel');
 const ids=await p.$$eval('input[name=vse_inv]',x=>x.slice(0,3).map(e=>e.value));for(const i of ids)await p.check(`input[name=vse_inv][value="${i}"]`);
 await click('#dlg [type=submit]',600);
 const v=await J(`vsDe(S.eventos.find(e=>e.id===${JSON.stringify(X.id)}))`);X.visita=v;
 check(v&&v.espacios&&v.espacios.length===2,'Visita con 2 espacios (cena + reunión)',JSON.stringify(v&&v.espacios&&v.espacios.map(s=>s.tipo+':'+(s.invitados||[]).length+':'+(s.avisados||[]).length)));
 check(v&&v.hotel&&v.hotel.costo===450000,'Hotel y transporte guardados',JSON.stringify(v&&v.hotel));
 const vt=await J(`S.tareas.filter(t=>t.eventoId===${JSON.stringify(X.id)}&&/^Visita/.test(t.titulo)).map(t=>t.comite+':'+t.titulo+':'+t.estado)`);
 check(vt.length>=3,'Tareas de la Visita creadas',vt.join(' ; '));
 const vis=await J(`S.mensajes.filter(m=>m.eventoId===${JSON.stringify(X.id)}&&m.codigo==='VIS-01').map(m=>m.paraNombre)`);
 const dia=await J(`S.personas.filter(p=>p.mesaId==='${MESA}'&&/Diamante/.test(p.rango)).map(p=>p.nombre)`);
 check(vis.length>=dia.length&&dia.length,'VIS-01 a los Diamantes invitados ('+vis.length+')','diamantes '+dia.join(',')+' | vis '+vis.join(','));
 const gp=await J(`(S.gastos||[]).filter(g=>g.eventoId===${JSON.stringify(X.id)}).map(g=>JSON.stringify(g))`);console.log(' gastos planeados',gp.join(' ; '));
 check(gp.length>=2,'Gastos planeados por la Visita (cena, hotel, transporte)',gp.join(' ; '));
 t=await txt();check(/ORA-05/.test(t),'La Visita muestra el itinerario ORA-05');X.ora05est=(t.match(/ORA-05\s*(\S+[^.]*?)(Hola|$)/)||[])[1];console.log(' ora05:',X.ora05est);
 await shot('04_visita',true);
 // Mi día de un Diamante invitado: RSVP
 X.diam=await J(`S.personas.find(p=>p.mesaId==='${MESA}'&&/Diamante/.test(p.rango)&&p.rol!=='Capitán')`);
 await soy(X.diam.id);await go('yo');const yb=(await btns()).filter(x=>x.startsWith('vsRsvp'));check(yb.length,'Mi día del Diamante invitado muestra la invitación (RSVP)',yb.join(' | '));
 if(yb.length){const b1=await p.$$('[data-a=vsRsvp]');await b1[0].click();await W(500)}
 await iso('visita',async()=>{await go('visita/'+X.id);const t=await txt();check(!t.includes('Harry Sasson'),'La Visita no se ve desde otra mesa')});
});
// helpers de tareas
const tareas=()=>J(`S.tareas.filter(t=>t.eventoId===${JSON.stringify(X.id)}).map(t=>({id:t.id,c:t.comite,t:t.titulo,v:t.vence,s:t.estado,f:faseT(t),cambio:t.cambio,por:t.por,tarde:isTarde(t)}))`);
const encDe=async c=>J(`encargados(S.eventos.find(e=>e.id===${JSON.stringify(X.id)}),${JSON.stringify(c)}).map(p=>({id:p.id,nombre:p.nombre,rol:p.rol}))`);
const listoMiDia=async(tk)=>{const en=(await encDe(tk.c))[0];await soy(en.id);await go('yo');const sel=`[data-a=yoTarea][data-id="${tk.id}"]`;
 let n=await has(sel);if(!n&&await P23()){await go('tareas');n=await has(sel)}if(!n){check(false,`Mi día de ${en.nombre} (${tk.c}) muestra «${tk.t}»`);return false}
 const s2=await p.$eval(sel,e=>e.dataset.s);await click(sel,500);const st=await ev(`S.tareas.find(t=>t.id===${JSON.stringify(tk.id)}).estado`);
 check(st==='revision'||st==='hecho',`${en.nombre} marca «${tk.t}» Listo desde Mi día → ${st}`,s2);return true};
const listoWA=async(tk,frase)=>{const en=(await encDe(tk.c))[0];await comoCapMesa();const m=await J(`S.mensajes.filter(m=>m.eventoId===${JSON.stringify(X.id)}&&m.para===${JSON.stringify(en.id)}).pop()`);
 const conv=m?m.conv:en.id;await go('asistente/c/'+encodeURIComponent(conv));if(!(await has('#waIn'))){check(false,'Conversación de '+en.nombre+' con caja de texto');return}
 await p.fill('#waIn',frase);await p.press('#waIn','Enter');await W(700);const st=await ev(`S.tareas.find(t=>t.id===${JSON.stringify(tk.id)}).estado`);
 const r=await J(`S.mensajes.filter(m=>m.conv===${JSON.stringify(conv)}).slice(-1)[0].texto`);
 check(st==='revision'||st==='hecho',`${en.nombre} escribe «${frase}» por WhatsApp → «${tk.t}» ${st}`,r);return st};
const aprobarCap=async()=>{const cap=X.cap;await soy(cap.id);await go('evento');await ev(`eventoId=${JSON.stringify(X.id)};S.evTab='checklist';render()`);await W(300);
 const rv=(await tareas()).filter(t=>t.s==='revision');let n=0;for(const t of rv){const sel=`[data-a=tarea][data-id="${t.id}"][data-s=hecho]`;if(await has(sel)){await click(sel,300);n++}else{const s2=`[data-a=yoTarea][data-id="${t.id}"][data-s=hecho]`;if(await has(s2)){await click(s2,300);n++}}}
 const left=(await tareas()).filter(t=>t.s==='revision').length;check(!left,`El capitán aprueba ${n} tareas por aprobar desde el checklist`,left+' quedan');};
X.h={tareas,encDe,listoMiDia,listoWA,aprobarCap};
// ------------------------------------------------------------------ 5
pasos.push(async()=>{step('5. Planeación completa, flyer de Comunicaciones y VENTA');await mobile();
 let ts=await tareas();const pl0=ts.filter(t=>t.f===0&&t.s!=='hecho');console.log(' planeación pendiente',pl0.map(t=>t.c+':'+t.t+':'+t.s).join(' ; '));
 await desk();let i=0;for(const t of pl0){if(i++===1)await listoWA(t,'listo '+t.t.toLowerCase());else await listoMiDia(t)}await mobile();
 await aprobarCap();
 ts=await tareas();check(!ts.some(t=>t.f===0&&t.s!=='hecho'),'Planeación al 100%',ts.filter(t=>t.f===0&&t.s!=='hecho').map(t=>t.t).join(','));
 let k=await est();check(k==='PRODUCCIÓN','Estado PRODUCCIÓN (falta el flyer)',k);
 const cm=await P23()?await capCom('Comunicaciones'):(await encDe('Comunicaciones'))[0];await soy(cm.id);await go('evento');await ev(`eventoId=${JSON.stringify(X.id)};S.evTab='flyer';render()`);await W(800);
 const ft=await txt();await shot('05_flyer');const chk=await J(`flyChecks(S.eventos.find(e=>e.id===${JSON.stringify(X.id)}))`);console.log(' checks',JSON.stringify(chk));
 check(!chk.some(c=>c[0]==='v'),'Chequeos del flyer sin bloqueos',JSON.stringify(chk));
 check(/Santiago Montoya/.test(ft),'El flyer usa al orador nuevo (suplente)');const spk=await J(`flyData(S.eventos.find(e=>e.id===${JSON.stringify(X.id)})).spk.map(s=>s.nombre)`);check(!spk.some(n=>/Carolina/.test(n)),'El flyer ya no menciona al titular que rechazó',spk.join());
 const ap=`[data-a=flyAprobar][data-id="${X.id}"]`;check(await has(ap),'Botón Aprobar flyer');if(await has(ap))await click(ap,800);
 k=await est();check(k==='VENTA','El evento entra en VENTA',k+' falta '+JSON.stringify(await J(`faltaVenta(S.eventos.find(e=>e.id===${JSON.stringify(X.id)}))`)));
 await ev('waSync()');const v1=await J(`S.mensajes.filter(m=>m.eventoId===${JSON.stringify(X.id)}&&/VEN-0|COM-01/.test(m.codigo)).map(m=>m.codigo+'|'+m.paraNombre+'|'+m.estado)`);
 check(v1.some(x=>x.startsWith('VEN-01')),'VEN-01 (link de compra) a la lista de difusión',v1.join(' ; '));
 // Cartelera pública (sin portal)
 await desk();await ev(`S.portal='';ls.set('la-portal','');render()`);await go('cartelera');let t=await txt();check(t.includes(X.nombre),'El evento aparece en la Cartelera pública');await shot('05_cartelera');
 check(!/Carolina Vargas/.test(t),'La Cartelera no muestra al orador que rechazó');
 await go('pagina/'+X.id);t=await txt();check(/Santiago Montoya/.test(t)&&!/no está disponible/.test(t),'La página pública del evento abre con el orador confirmado');await shot('05_pagina');
 // asistente público
 await go('asistente-publico');await W(300);const ciudad='Bogotá';
 if(await has('#waPubIn')){await p.fill('#waPubIn','eventos en '+ciudad);await p.press('#waPubIn','Enter');await W(700)}
 t=await txt();const resp=await J(`(S.waPub||[]).slice(-1)[0]`);check(t.includes(X.nombre)||JSON.stringify(resp).includes(X.nombre),'El asistente público responde «eventos en Bogotá» con el evento',JSON.stringify(resp).slice(0,300));
 await shot('05_asist_pub');
 await mobile();await act('portal',MESA);
});
// ------------------------------------------------------------------ 6
pasos.push(async()=>{step('6. Ventas: 3 compras en línea + 1 venta Nequi de Finanzas; boletas firmadas');await mobile();
 X.tokens=[];const compradores=[['Ana María Rueda','10203040','+57 300 111 2233','ana@correo.co','BOG-LAURA'],['Jorge Pinilla','79888777','+57 301 222 3344','jorge@correo.co',''],['Lina Cortés','52111222','+57 310 333 4455','lina@correo.co','']];
 await ev(`S.portal='';ls.set('la-portal','');render()`);
 for(const [n,d,t,c,cod] of compradores){await go('pagina/'+X.id);await W(300);
  if(!(await has('#bolBuy'))){const b=await btns();check(false,'Formulario de compra en la página pública',b.join(' | '));break}
  await p.fill('#bn',n);await p.fill('#bd',d);await p.fill('#bt',t);if(c)await p.fill('#be',c);if(cod&&await has('#bc'))await p.fill('#bc',cod);await p.check('#bau');
  await click('#bolBuy [type=submit]',1200);const h=await ev('location.hash');check(h.startsWith('#boleta/'),'Compra en línea de '+n+' → boleta emitida',h.slice(0,40));X.tokens.push(decodeURIComponent(h.slice(8)));}
 await shot('06_boleta');const bt=await txt();check(/LA-|Boleta|boleta/.test(bt),'La boleta se muestra con su código');
 await act('portal',MESA);const fin=X.fin;await soy(fin.id);await desk();
 await go('evento');await ev(`eventoId=${JSON.stringify(X.id)};S.evTab='entradas';render()`);await W(400);
 const bm=`[data-a=bolManual][data-id="${X.id}"]`;check(await has(bm),'Finanzas ve «Registrar venta manual»');await click(bm,400);
 const med=await p.$$eval('input[name=vmM]',x=>x.map(e=>e.value));console.log(' medios',med.join());
 await p.fill('#vmN','Pedro Nel Ospina');await p.fill('#vmD','80123456');await p.fill('#vmT','+57 315 444 5566');
 const nq=med.find(m=>/nequi/i.test(m));if(nq)await p.check(`input[name=vmM][value="${nq}"]`);await p.fill('#vmR','NEQ-778812');
 await p.setInputFiles('#vmF',require('path').join(__dirname,'fixtures','qr.png'));await W(600);await p.check('#vmA');await shot('06_manual');await click('#dlg [type=submit]',1200);
 const er=await txt('#vmErr').catch(()=>'');if(er)console.log(' vmErr',er);
 const regs=await J(`S.registros.filter(r=>r.eventoId===${JSON.stringify(X.id)}).map(r=>({id:r.id,n:r.nombre,pago:r.pago,medio:r.medio,total:r.total,cod:r.codigoBoleta,firma:!!(r.firma||r.sig),codigo:r.codigo,mon:r.moneda}))`);
 console.log(' registros',JSON.stringify(regs));X.regs=regs;
 check(regs.length===4,'4 boletas registradas',regs.length);check(regs.some(r=>/nequi/i.test(r.medio||r.pago||'')),'La venta manual queda con medio Nequi',JSON.stringify(regs[3]));
 const tot=regs.reduce((a,r)=>a+(+r.total||0),0);check(tot===160000,'Recaudo = 4 × 40.000 = 160.000',tot);
 // firma: verificar cada boleta con la función de verificación de la app
 const vf=JSON.parse(await ev(`Promise.all(S.registros.filter(r=>r.eventoId===${JSON.stringify(X.id)}).map(async r=>{const t=await bolToken(r);const v=await bolVerificar(t,r.eventoId,{off:false});return v.k})).then(a=>JSON.stringify(a))`));
 check(vf&&vf.every(k=>k==='ok'),'Cada boleta tiene un token firmado que verifica (HMAC)',JSON.stringify(vf));
 await go('evento');await ev(`eventoId=${JSON.stringify(X.id)};S.evTab='entradas';render()`);await W(400);
 const et=await txt();check(et.includes('160.000')||et.includes('160000'),'La pestaña Entradas muestra el recaudo 160.000',et.match(/Recaud[^A-Z]{0,60}/)?.[0]);
 await shot('06_entradas',true);
 const usd=(et.match(/US\$ ?[\d.,]+/g)||[]).filter(x=>!/,\d/.test(x));check(!usd.length,'Evento en COP: la pestaña Entradas no muestra montos en US$',usd.join(' '));
 console.log(' montos:',(et.match(/(COP|US\$) ?[\d.,]+/g)||[]).join(' | '));
 // panel del capitán
 await soy(X.cap.id);await go('capitan');const ct=await txt();console.log(' capitan:',ct.slice(0,400));
 await mobile();
});
// ------------------------------------------------------------------ 7
pasos.push(async()=>{step('7. Cada comité completa sus tareas (algunas tarde) · semáforo y ritmo');await mobile();
 const F=X.fecha;const hacer=async(pred)=>{const ts=(await tareas()).filter(t=>t.s==='pendiente'&&pred(t));for(const t of ts)await listoMiDia(t);await aprobarCap();return ts};
 const dbg=async()=>J(`(()=>{const e=S.eventos.find(e=>e.id===${JSON.stringify(X.id)});return COMITES.map(c=>c+':'+semaforo(e,c).k+':'+semaforo(e,c).l+' | ritmo '+ritmo(e,c).k[1])})()`);
 // D-15: comunicaciones, oradores, atención al orador (a tiempo)
 await setDay(await ev(`addDays(${JSON.stringify(F)},-15)`),'10:00');
 await hacer(t=>t.v<=addD(F,-9)&&t.c!=='Audiovisuales');
 // D-10: sale el itinerario ORA-05
 await setDay(await ev(`addDays(${JSON.stringify(F)},-10)`),'10:30');await ev('waSync()');
 let o5=await J(`S.mensajes.filter(m=>m.eventoId===${JSON.stringify(X.id)}&&m.codigo==='ORA-05').map(m=>m.estado+'|'+m.paraNombre+'|'+m.texto.slice(0,400))`);
 check(o5.some(x=>/^enviado\|Santiago/.test(x)),'ORA-05 (itinerario de la Visita) sale al orador el día −10',o5.join(' // '));
 check(o5.some(x=>/Harry Sasson|Cena con los Diamantes/.test(x)),'ORA-05 lleva el itinerario real (cena)');X.o5=o5;
 const ag=await J(`S.tareas.find(t=>t.eventoId===${JSON.stringify(X.id)}&&t.titulo==='Agenda del orador enviada').estado`);
 if(ag==='pendiente')note('Importante','Al salir el ORA-05 (itinerario por WhatsApp) la tarea «Agenda del orador enviada» sigue pendiente: solo avanza si alguien toca «Copiar» o «Compartir» en la Visita.');
 await hacer(t=>t.v<=addD(F,-6)&&t.c!=='Audiovisuales'&&t.c!=='Logística');
 // D-4: nuestro evento ya es el próximo de la mesa; Audiovisuales está atrasado a propósito
 await setDay(await ev(`addDays(${JSON.stringify(F)},-4)`),'09:00');
 const nx=await ev(`(()=>{const hoy=today();return S.eventos.filter(e=>e.mesaId==='${MESA}'&&e.fecha>=hoy&&e.estado!=='CANCELADO').sort((a,b)=>a.fecha<b.fecha?-1:1)[0]?.id})()`);
 check(nx===X.id,'El evento es el próximo de la mesa (día −4)',nx);
 const sm=await dbg();console.log('  '+sm.join('\n  '));
 check(sm.some(x=>/^Audiovisuales:r:/.test(x)),'Semáforo: Audiovisuales en rojo (atrasada)',sm.join(' ; '));
 check(sm.some(x=>/^Audiovisuales.*ritmo Atrasado/.test(x)),'Ritmo de Audiovisuales: Atrasado');
 await soy(X.cap.id);await go('capitan');await shot('07_capitan_semaforo',true);
 const oc=await p.$$eval('.oc-n',x=>x.map(e=>e.dataset.id+':'+e.className.replace('oc-n ','')));console.log('  organigrama',oc.join(' '));
 check(oc.some(x=>/Audiovisuales:st-r/.test(x)),'Organigrama: Audiovisuales en rojo',oc.join(' '));
 const ct=await txt();check(ct.includes(X.nombre),'El tablero del capitán muestra el evento como próximo');
 // TAR-02 atraso
 await ev('waSync()');const t2=await J(`S.mensajes.filter(m=>m.eventoId===${JSON.stringify(X.id)}&&m.codigo==='TAR-02').map(m=>m.paraNombre+'|'+m.estado+'|'+m.texto.slice(0,100))`);
 check(t2.length,'WhatsApp TAR-02 (atraso) al coordinador',t2.join(' // '));
 // Audiovisuales se pone al día tarde
 const late=await hacer(t=>t.c==='Audiovisuales'&&t.v<today0());
 const ts2=await tareas();const lt=ts2.filter(t=>late.some(l=>l.id===t.id));check(lt.length&&lt.every(t=>t.s==='hecho'&&t.tarde),'Las tareas hechas tarde quedan marcadas como tarde',JSON.stringify(lt.map(t=>[t.t,t.s,t.tarde,t.cambio])));
 const sm2=await dbg();check(!sm2.some(x=>/^Audiovisuales:r:/.test(x)),'Semáforo de Audiovisuales sale del rojo al ponerse al día',sm2.join(' ; '));
 // el resto de Producción y Venta a tiempo (incluye Logística el último día)
 await hacer(t=>t.f<=2&&t.v<=addD(F,-1));
 await setDay(await ev(`addDays(${JSON.stringify(F)},-1)`),'11:00');await hacer(t=>t.f<=3&&t.v<=addD(F,-1)&&t.c!=='Atención al orador'&&t.c!=='Protocolo');
 const left=(await tareas()).filter(t=>t.s!=='hecho'&&t.f<=2);check(!left.length,'Producción y Venta al 100% antes del evento',left.map(t=>t.t).join(','));
 const mt=await J(`metricas(['${MESA}'])`);X.metAntes=mt;console.log('  metricas',JSON.stringify(mt).slice(0,300));
 const k=await est();check(k==='VENTA','Estado sigue en VENTA el día −1',k);
});
// ------------------------------------------------------------------ 8
pasos.push(async()=>{step('8. Día del evento: escáner, YA USADA, INVÁLIDA, modo sin internet');await mobile();
 await setDay(X.fecha,'16:30');let k=await est();check(k==='DÍA','Estado DÍA el día del evento',k);
 check(await ev(`publicable(S.eventos.find(e=>e.id===${JSON.stringify(X.id)}))`),'Sigue a la venta el día del evento');
 const lg=await P23()?await capCom('Logística'):(await encDe('Logística'))[0];await soy(lg.id);
 await go('evento');await ev(`eventoId=${JSON.stringify(X.id)};S.evTab='entradas';render()`);await W(300);
 await go('escaner/'+X.id);await W(400);check(await has('#escIn'),'Abre el escáner de la puerta');
 await click(`[data-a=bolDescargar][data-id="${X.id}"]`,800);
 const toks=JSON.parse(await ev(`Promise.all(S.registros.filter(r=>r.eventoId===${JSON.stringify(X.id)}).map(r=>bolToken(r))).then(a=>JSON.stringify(a))`));
 const cods=await J(`S.registros.filter(r=>r.eventoId===${JSON.stringify(X.id)}).map(r=>r.codigoBoleta)`);
 const scan=async(v,entrar=true)=>{if(await has('[data-a=escOtra]'))await click('[data-a=escOtra]',250);await p.fill('#escIn',v);await p.press('#escIn','Enter');await W(900);const t=await txt('#esc');
  if(entrar&&await has('[data-a=escEntrar]')){await click('[data-a=escEntrar]',700)}return t};
 let r=await scan(toks[0]);check(/VÁLIDA|Válida|Puede entrar|BIENVENID/i.test(r)&&!/USADA|INVÁLIDA/i.test(r),'Boleta 1 (QR) → válida',r.slice(0,160));await shot('08_valida');
 r=await scan(cods[1]);check(/VÁLIDA|Válida|Puede entrar/i.test(r)&&!/USADA|INVÁLIDA/i.test(r),'Boleta 2 (código manual) → válida',r.slice(0,160));
 r=await scan(toks[0],false);check(/YA USADA/i.test(r),'Boleta 1 otra vez → YA USADA',r.slice(0,160));await shot('08_usada');
 const bad=toks[2].slice(0,-3)+(toks[2].slice(-3)==='AAA'?'BBB':'AAA');r=await scan(bad);check(/INVÁLIDA/i.test(r),'Token alterado → INVÁLIDA',r.slice(0,160));await shot('08_invalida');
 // modo sin internet
 const sw='input[data-bol=simoff]';check(await has(sw),'Interruptor «sin internet» en el escáner');
 if(await has(sw)){await p.$eval(sw,e=>{e.checked=true;e.dispatchEvent(new Event('change',{bubbles:true}))});await W(400)}
 r=await scan(toks[2]);check(/VÁLIDA|Válida|Puede entrar/i.test(r)&&!/INVÁLIDA|USADA/i.test(r),'Sin internet: boleta 3 → válida (lista descargada)',r.slice(0,200));await shot('08_offline');
 const cola=await ev(`bolColaGet().length`);check(cola>=1,'Queda en cola para sincronizar',cola);
 console.log('  res antes',await ev(`JSON.stringify(BOL.esc.res&&{k:BOL.esc.res.k,m:BOL.esc.res.motivo})`));r=await scan(toks[0],false);console.log('  res',await ev(`JSON.stringify(BOL.esc.res&&{k:BOL.esc.res.k,m:BOL.esc.res.motivo,off:BOL.esc.res.off})`));check(/YA USADA/i.test(r),'Sin internet: boleta 1 (entró en línea en este mismo celular) sigue YA USADA',r.slice(0,400));
 await p.$eval(sw,e=>{e.checked=false;e.dispatchEvent(new Event('change',{bubbles:true}))});await W(900);
 const c2=await ev(`bolColaGet().filter(o=>o.tipo!=='rechazo').length`);check(c2===0,'Al volver la conexión la cola se sincroniza',c2);
 const ent=await J(`S.registros.filter(r=>r.eventoId===${JSON.stringify(X.id)}).map(r=>bolEntraron(r))`);check(ent.filter(x=>x>0).length===3,'3 personas registradas como llegadas',JSON.stringify(ent));
 const rech=await J(`(S.rechazos||[]).length`).catch(()=>null);
 await click('[data-a=escSalir]',400);
 // orador llega (ORA-04) y tareas del día
 await ev('waSync()');const o4=await J(`S.mensajes.filter(m=>m.eventoId===${JSON.stringify(X.id)}&&m.codigo==='ORA-04'&&m.rol==='orador').map(m=>m.estado)`);console.log('  ORA-04',o4.join());
 if(o4.length){await desk();await X.waBtn('ORA-04',(await E()).orador,'Llegué');await mobile();const e=await E();check(e.oraLlegada&&e.oraLlegada.estado==='llegó','El orador avisa «Llegué» por WhatsApp',JSON.stringify(e.oraLlegada))}
 const ts=(await tareas()).filter(t=>t.f===3&&t.s==='pendiente');for(const t of ts)await listoMiDia(t);await aprobarCap();
 await soy(X.cap.id);await go('evento');await ev(`eventoId=${JSON.stringify(X.id)};S.evTab='entradas';render()`);await W(300);const et=await txt();
 check(/3/.test(et)&&/Llegaron|llegaron|Ya llegaron/.test(et),'Entradas y check-in muestran las llegadas');await shot('08_entradas');
});
// ------------------------------------------------------------------ 9
pasos.push(async()=>{step('9. Cierre: gastos, caja, calificaciones, encuesta, evaluación, informe y reunión');await mobile();
 const F=X.fecha;await setDay(addD(F,1),'10:00');let k=await est();check(k==='CIERRE','Estado CIERRE el día después',k);
 check(!(await ev(`publicable(S.eventos.find(e=>e.id===${JSON.stringify(X.id)}))`)),'Ya no está a la venta');
 const evTab=async t=>{await go('evento');await ev(`eventoId=${JSON.stringify(X.id)};S.evTab=${JSON.stringify(t)};render()`);await W(300)};
 const G=[['Logística','lugar',3200000,'l:'],['Audiovisuales','sonido',750000,'p:'],['Atención al orador','hospedaje',450000,''],['Protocolo','otros',880000,''],['Atención al orador','transporte',420000,'']];
 for(const [c,rub,val,ref] of G){const per=await P23()?await capCom(c):(await encDe(c))[0];await soy(per.id);await evTab('gastos');
  const sel=`[data-a=lgGastoNuevo][data-id="${X.id}"]`;if(!(await has(sel))){check(false,c+': botón Registrar gasto',(await btns()).join('|').slice(0,300));continue}
  await click(sel,400);await p.check(`input[name=lgg_rub][value=${rub}]`);await W(150);await p.fill('#lgg_val',String(val));
  if(ref){const o=await p.$$eval('#lgg_ref option',x=>x.map(e=>e.value));const v=o.find(x=>x.startsWith(ref));if(v)await p.selectOption('#lgg_ref',v)}else if(await p.$eval('#lggOtro',e=>!e.hidden))await p.fill('#lgg_otro','Proveedor '+rub);
  await p.setInputFiles('#lgg_foto',require('path').join(__dirname,'fixtures','qr.png'));await W(500);await click('#dlg [type=submit]',700)}
 let gs=await J(`S.gastos.filter(g=>g.eventoId===${JSON.stringify(X.id)}).map(g=>({id:g.id,r:g.rubro,v:g.valor,e:g.estado,c:g.comite,por:g.porNombre,foto:!!g.comprobante}))`);console.log('  gastos',JSON.stringify(gs));
 check(gs.filter(g=>g.e==='pendiente').length===5,'5 gastos registrados por los comités, con foto',gs.filter(g=>g.e==='pendiente').length);
 const plan=gs.filter(g=>g.e==='planeado');if(plan.length)console.log('  planeados que siguen:',plan.map(g=>g.r+':'+g.v).join());
 await soy(X.fin.id);await evTab('gastos');await shot('09_gastos',true);
 for(const g of gs.filter(g=>g.e==='pendiente')){const sv=`[data-a=lgGastoVer][data-id="${g.id}"]`;if(await has(sv)){await click(sv,300);await click(`[data-a=lgGastoOk][data-id="${g.id}"]`,500)}else await act('lgGastoOk',g.id)}
 gs=await J(`S.gastos.filter(g=>g.eventoId===${JSON.stringify(X.id)}).map(g=>({r:g.rubro,v:g.valor,e:g.estado}))`);
 check(gs.filter(g=>g.e==='aprobado').length===5,'Finanzas aprueba los 5 gastos',JSON.stringify(gs));
 const caja=await J(`(()=>{const c=lgCaja(S.eventos.find(e=>e.id===${JSON.stringify(X.id)}));return {ing:c.ing.total,gas:c.gas,res:c.res,nPend:c.nPend,asis:c.asis,vend:c.vend,mon:c.mon}})()`);console.log('  caja',JSON.stringify(caja));
 const gasEsp=5700000;check(caja.ing===160000&&caja.gas===gasEsp,'Caja: ingresos 160.000 y gastos 5.700.000 (los planeados no suman doble)',JSON.stringify(caja));
 const cb=`[data-a=lgCerrar][data-id="${X.id}"]`;check(await has(cb),'Botón Cerrar caja para Finanzas');if(await has(cb)){await click(cb,400);await shot('09_cerrar');await click('#dlg [type=submit]',700)}
 const ci=await J(`lgCierre(S.eventos.find(e=>e.id===${JSON.stringify(X.id)}))`);check(ci&&ci.resultado===160000-gasEsp,'Caja cerrada con resultado −5.540.000',JSON.stringify(ci&&{r:ci.resultado,a:ci.asistentes}));
 check((await tareas()).find(t=>t.t==='Cierre de caja').s==='hecho','Tarea «Cierre de caja» hecha');
 // Logística califica lugar y proveedores
 const lg=await P23()?await capCom('Logística'):(await encDe('Logística'))[0];await soy(lg.id);await evTab('gastos');
 const cal=`[data-a=lgCalificar][data-id="${X.id}"]`;check(await has(cal),'Logística ve «Calificar lugar y proveedores»');
 if(await has(cal)){await click(cal,400);const n=await p.$$eval('fieldset.lg-rate',x=>x.length);for(let i=0;i<n;i++){await p.$eval(`input[name=lgr_${i}][value="${i?4:5}"]`,e=>{e.checked=true});}await p.fill('#lgr_n0','Excelente servicio, sonido del salón regular');await click('#dlg [type=submit]',600);
  const cs=await J(`S.calificaciones.filter(c=>c.eventoId===${JSON.stringify(X.id)}).map(c=>c.tipo+':'+c.estrellas)`);check(cs.length===n&&n>=2,'Calificaciones guardadas (lugar + proveedor)',cs.join())}
 // encuesta pública ×5
 await ev(`S.portal='';ls.set('la-portal','');render()`);
 const RESP=[[5,'El orador, muy inspirador','El sonido','si','whatsapp',''],[4,'La energía','La puntualidad, empezó tarde','si','lider','BOG-LAURA'],[5,'Todo','','si','instagram',''],[3,'El tema','Las sillas y el calor','talvez','otro',''],[4,'La cena previa','El registro en la entrada, mucha fila','si','whatsapp','']];
 for(const [c,g,m,v,kk,cod] of RESP){/* cada respuesta es otro celular */await ev(`localStorage.removeItem('la-enc-'+${JSON.stringify(X.id)});S.vsEncOk=''`);await go('cartelera');await go('encuesta/'+X.id);await W(300);if(!(await has('#vsEncForm'))){check(false,'Encuesta pública abre',(await txt()).slice(0,200));break}
  await p.$eval(`input[name=vsc][value="${c}"]`,e=>e.click());await p.fill('#vsg',g);await p.fill('#vsm',m);await p.$eval(`input[name=vsv][value="${v}"]`,e=>e.click());await p.$eval(`input[name=vsk][value="${kk}"]`,e=>{e.click();e.dispatchEvent(new Event('change',{bubbles:true}))});if(cod)await p.fill('#vscod',cod);
  await click('#vsEncForm [type=submit]',600)}
 await shot('09_encuesta');const en=await J(`S.encuestas.filter(x=>x.eventoId===${JSON.stringify(X.id)}).length`);check(en===5,'5 respuestas de la encuesta pública',en);
 const pt=await txt();check(!/Santiago Montoya.*(\d[.,]\d)\s*\/\s*5/.test(pt),'');
 await act('portal',MESA);
 // Oradores evalúa al orador (interno)
 await soy(X.coOra.id);await evTab('informe');
 if(await has(`[data-a=evalOr][data-id="${X.id}"]`))await click(`[data-a=evalOr][data-id="${X.id}"]`,400);else await act('evalOr',X.id);
 const crit=await p.$$eval('#dlgForm fieldset.evr',x=>x.length);for(let i=0;i<crit;i++)await p.$$eval('#dlgForm fieldset.evr',(x,i)=>{x[i].querySelector('input[value="'+(i%2?4:5)+'"]').click()},i);
 await p.fill('#ev_nota','Gran cierre; se extendió 10 minutos.').catch(()=>{});await click('#dlg [type=submit]',600);
 const evl=await J(`S.evaluaciones.filter(x=>x.eventoId===${JSON.stringify(X.id)}).map(x=>x.oradorId+':'+(x.prom||x.promedio||''))`);check(evl.length===1,'Oradores evalúa al orador',JSON.stringify(evl));
 X.oraId=await ev(`oraDeEv(S.eventos.find(e=>e.id===${JSON.stringify(X.id)}))?.id`);
 // informe
 await soy(X.cap.id);await evTab('informe');const inf=await txt();await shot('09_informe',true);X.inf=inf.slice(0,3000);
 check(/3/.test(inf)&&/(asistentes|llegaron|Asistencia)/i.test(inf),'Informe: asistencia');
 check(/160\.000/.test(inf),'Informe: ingresos 160.000',(inf.match(/(COP|US\$)\s?[\d.]+/g)||[]).slice(0,10).join(' '));
 check(/5\.700\.000/.test(inf),'Informe: gastos 5.700.000');
 const encR=await J(`vsEncRes([${JSON.stringify(X.id)}])`);console.log('  encRes',JSON.stringify(encR).slice(0,300));check(/5 respuestas/.test(inf),'Informe: encuesta con 5 respuestas',(inf.match(/.{60}respuestas.{20}/g)||[]).join(' // '));
 check(/sonido|puntualidad/i.test(inf),'Informe: temas a mejorar');
 const usd=(inf.match(/US\$ ?[\d.,]+/g)||[]).filter(x=>!/,\d/.test(x));check(!usd.length,'Informe sin montos (no WhatsApp) en US$ para un evento en COP',usd.join(' '));
 // reunión de mesa con 2 compromisos
 const rb=`[data-a=vsReunion][data-id="${X.id}"]`;check(await has(rb),'Botón «Reunión de mesa» en el informe');
 if(await has(rb)){await click(rb,400);await p.fill('#vsr_ok','La Visita y la cena con Diamantes');await p.fill('#vsr_me','Sonido y puntualidad');
  const op=await p.$$eval('#vsr_p0 option',x=>x.map(o=>o.value).filter(Boolean));
  await p.fill('#vsr_t0','Probar sonido 2 horas antes');await p.selectOption('#vsr_p0',X.h?(await encDe('Audiovisuales'))[0].id:op[0]).catch(async()=>p.selectOption('#vsr_p0',op[0]));
  await p.fill('#vsr_t1','Abrir el check-in 45 minutos antes');await p.selectOption('#vsr_p1',(await encDe('Logística'))[0].id).catch(async()=>p.selectOption('#vsr_p1',op[1]));
  await click('#dlg [type=submit]',700)}
 const cm=await J(`S.compromisos.filter(c=>c.eventoId===${JSON.stringify(X.id)}).map(c=>({t:c.texto,r:c.responsableNombre||c.responsableId,v:c.vence,e:c.estado}))`);X.cm=cm;
 check(cm.length===2,'Reunión guardada con 2 compromisos',JSON.stringify(cm));
 // el próximo evento de la mesa muestra los compromisos
 const nx=await ev(`(()=>{const hoy=today();return S.eventos.filter(e=>e.mesaId==='${MESA}'&&e.fecha>=hoy&&e.estado!=='CANCELADO').sort((a,b)=>a.fecha<b.fecha?-1:1)[0]?.id})()`);X.nx=nx;
 await go('evento');await ev(`eventoId=${JSON.stringify(nx)};S.evTab='checklist';render()`);await W(300);const nt=await txt();
 check(nt.includes('Probar sonido 2 horas antes')&&nt.includes('Abrir el check-in 45 minutos antes'),'El próximo evento ('+nx+') muestra los 2 compromisos',nt.slice(0,200));await shot('09_proximo');
 const au=(await encDe('Audiovisuales'))[0];await soy(au.id);await go('yo');check((await txt()).includes('Probar sonido 2 horas antes'),'Mi día del responsable muestra su compromiso');
 // la evaluación del orador no es pública
 await ev(`S.portal='';ls.set('la-portal','');render()`);const pubTxt=[];for(const h of ['cartelera','pagina/'+X.id,'encuesta/'+X.id,'asistente-publico','registro-orador']){await go(h);pubTxt.push(await txt())}
 const ev1=await J(`S.evaluaciones.find(x=>x.eventoId===${JSON.stringify(X.id)})`);
 check(!pubTxt.some(t=>/Gran cierre|evaluaci[oó]n interna|Nivel [ABC]/.test(t)),'La evaluación del orador no aparece en ninguna vista pública');
 await act('portal',MESA);
});
// ------------------------------------------------------------------ 10
pasos.push(async()=>{step('10. Portal central: métricas, tendencias, costos de WhatsApp y Aprender');await desk();
 await act('portal','central');await go('interno');let t=await txt();await shot('10_central',true);
 console.log('  CENTRAL',t.slice(0,1500));
 const mb=await J(`metricas(['${MESA}'])`);console.log('  metricas bog',JSON.stringify(mb).slice(0,200));
 const ing=await J(`S.registros.filter(r=>r.mesaId==='${MESA}').reduce((a,r)=>a+(r.total||0),0)`);
 X.cen=t.slice(0,4000);
 const demoUSD=await ev(`S.registros.filter(r=>r.mesaId==='${MESA}'&&r.eventoId!==${JSON.stringify(X.id)}).reduce((a,r)=>a+(typeof usdR==='function'?usdR(r):(r.total||0)),0)`); // src26: los de ejemplo ya vienen en la moneda de la mesa (COP)
 check(Math.abs(mb.ing-(demoUSD+160000/4000))<1,'Ingresos de la mesa en US$: los 160.000 COP suman ≈ US$ 40 (no US$ 160.000)',mb.ing+' vs '+(demoUSD+40));
 await p.$$eval('details[data-lazy]',ds=>ds.forEach(d=>{d.open=true})).catch(()=>{});await W(400); // src22: lo secundario se arma al abrirlo (como lo haría el usuario)
 const ct=await txt();check(/Tendencias de los últimos eventos/.test(ct)&&/Bogotá/.test((await p.textContent('.vs-cen').catch(()=>''))||''),'Tendencias del portal central incluyen a Bogotá');
 check(t.includes('Bogotá'),'El portal central lista la mesa de Bogotá');
 // tendencias
 const tend=/Tendencia|tendencia/.test(t);check(tend,'El portal central muestra tendencias');
 // WhatsApp: costos
 await go('asistente');await W(300);if(await has('#waMesaSel')){await p.selectOption('#waMesaSel','${MESA}'.replace('$'+'{MESA}',MESA)).catch(()=>{})}
 await ev(`S.waMesa='${MESA}';S.waTab='costos';render()`).catch(()=>{});await W(300);
 const wt=await txt();await shot('10_wa_costos',true);
 const cost=await J(`(()=>{const ms=S.mensajes.filter(m=>m.eventoId===${JSON.stringify(X.id)}&&m.enviado);return {n:ms.length,usd:ms.reduce((a,m)=>a+(+m.costoEstimado||0),0),mk:ms.filter(m=>m.cat==='marketing').length}})()`);console.log('  wa costo evento',JSON.stringify(cost));
 check(cost.n>20&&cost.usd>0,'Mensajes enviados del evento con costo en US$',JSON.stringify(cost));
 const wtt=await J(`typeof waTotales==='function'?waTotales(m=>m.eventoId===${JSON.stringify(X.id)}):null`).catch(e=>String(e));console.log('  waTotales',JSON.stringify(wtt).slice(0,300));
 check(/US\$/.test(wt),'La vista de WhatsApp muestra costos en US$');
 // Aprender: referencias de Bogotá incluyen este evento
 await go('aprender');await W(300);const ap=await txt();await shot('10_aprender',true);
 const ref=await J(`(()=>{const r=lgRefs({ciudad:'Bogotá',tipo:'super-meeting',mon:'COP'});return {n:r.n,tot:r.tot,ids:(r.L||[]).map(x=>x.e?.id||x.id||x.eventoId)}})()`).catch(e=>String(e));console.log('  lgRefs',JSON.stringify(ref).slice(0,400));
 check(ref&&ref.n>=1,'Aprender: hay referencias de Super Meeting en Bogotá',JSON.stringify(ref));
 check(JSON.stringify(ref).includes(X.id)||ap.includes(X.nombre),'Aprender incluye este evento como referencia',JSON.stringify(ref).slice(0,200));
 // calificación del lugar en el directorio
 const lr=await J(`lgStatsL(S.lugares.find(l=>l.id===${JSON.stringify(X.lugarId)}))`).catch(e=>String(e));console.log('  lugar stats',JSON.stringify(lr).slice(0,200));
 check(lr&&lr.n>=2,'El directorio cuenta este evento en el lugar',JSON.stringify(lr).slice(0,150));
 // informe visible desde central
 await go('evento');await ev(`eventoId=${JSON.stringify(X.id)};S.evTab='informe';render()`);await W(300);check((await txt()).includes('160.000'),'Central ve el informe del evento');
 await iso('final');
 await act('portal',MESA);
});
let n=0;for(const f of pasos){n++;if(n>HASTA)break;try{await f()}catch(err){check(false,'EXCEPCIÓN en el paso: '+err.message.split('\n')[0]);await shot('err_'+n)}}
console.log('\nERRORES JS:',errs.length?errs.join('\n'):'ninguno');
const ok=R.filter(r=>r.ok===true).length,ko=R.filter(r=>r.ok===false).length;console.log(`\nRESUMEN ${SRC}: ${ok} PASS · ${ko} FAIL · ${R.filter(r=>r.note).length} notas`);
fs.writeFileSync(require('path').join(require('./preparar.js').SAL,'result_'+SRC+'.json'),JSON.stringify({X,R,errs},null,1));
await T.b.close()})();
