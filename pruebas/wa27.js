// src27 · Un evento completo SOLO por el simulador de WhatsApp (#wa). Cada paso se verifica en la base y en el portal.
// Uso: node pruebas/wa27.js [src27]  (el reloj se fija solo a las 04:40 UTC; LA_OFF lo cambia)
// Capitán crea por chat → Finanzas aprueba (plantilla FIN-01) → Oradores confirma → Comunicaciones aprueba y comparte el flyer →
// delegados marcan tareas (con foto) → capitán aprueba → Finanzas vende (efectivo y Nequi) y registra un gasto con comprobante →
// otra persona de Finanzas lo aprueba → puerta (check-in) → cierre de caja con conteo → informe y calificación del orador.
const L=require('./lib.js');const fs=require('fs');const SRC=process.argv[2]||'src27';
const URLW=require('./preparar.js')(SRC,'t27wa.html');
const OUT=require('path').join(require('./preparar.js').SAL,'wa')+'/';const SH=OUT;fs.mkdirSync(OUT,{recursive:true});fs.mkdirSync(SH,{recursive:true});
(async()=>{const T=await L({url:URLW});const {p,ev,W,errs,step,check,R}=T;const H=require('./ayuda-wa.js')(T);const {J}=H;
const shot=async n=>{await p.screenshot({path:SH+n+'.png'})};
const setDay=async(d,h)=>{await T.setDay(d,h)};
const TEL={cap:'+57 316 505 5320',fin:'+57 308 274 6688',fin2:'+57 307 294 2016',ora:'+57 307 412 5981',com:'+57 317 370 5993',log:'+57 312 746 3834',lucia:'+57 326 100 5464',pro:'+57 300 997 6515',orador:'+57 300 000 0010',av:'+57 315 193 6037',aten:'+57 321 887 5251'};
const E=()=>J(`S.eventos.find(e=>e.id===${JSON.stringify(X.id)})`);const X={};
const ult=async()=>(await H.ultimos(1))[0]||{};const txtUlt=async()=>(await ult()).t||'';
const portal=async(pid,tab)=>{await ev(`P23.como(${JSON.stringify(pid)});eventoId=${JSON.stringify(X.id)};ls.set('la-evento',eventoId);S.evTab=${JSON.stringify(tab||'resumen')};location.hash='evento';render()`);await W(500);return T.txt()};
const hoy0=await ev('today()');await setDay(hoy0,'10:00');

// ------------------------------------------------------------------ 0
step('0. ¿Quién eres? por número de teléfono');
await p.evaluate(()=>{location.hash='wa'});await W(500);
check(await T.has('#w27NumIn'),'Pantalla «¿Quién eres?» con campo de número');await shot('10_quien_eres');
await p.fill('#w27NumIn','316 505 5320');await p.click('#w27Num [type=submit]');await W(500);
check((await ev('location.hash'))==='#wa/3165055320','El número abre el chat de esa persona (sin login)',await ev('location.hash'));
await p.evaluate(()=>{location.hash='wa'});await W(300);await p.fill('#w27NumIn','+57 999 000 1111');await p.click('#w27Num [type=submit]');await W(300);
check(/no está registrado/.test(await T.txt('#w27NumErr')),'Un número desconocido no entra');
check(await J(`WA27.q27('3165055320').rol`)==='capmesa'&&await J(`WA27.q27('+57 308 274 6688').com`)==='Finanzas'&&await J(`WA27.q27('+57 999 000 1111')`)===null,'Identidad por número: rol y comité');
check(await J(`WA27.q27('+57 300 000 0010').rol`)==='orador','El orador se reconoce por su WhatsApp del banco de líderes');

// ------------------------------------------------------------------ 1
step('1. Capitán de mesa crea el evento por chat (pasos guiados)');
await H.abrir(TEL.cap);await H.escribir('hola');let u=await ult();
check(u.i&&u.i.tipo==='lista'&&u.i.filas.includes('Crear evento'),'«hola» → menú de lista del capitán',JSON.stringify(u.i));
check(u.i.filas.length<=10,'El menú respeta 10 filas',u.i.filas.length);
await H.escribir('crear evento');u=await ult();check(u.i&&u.i.filas.some(f=>/Super Meeting/.test(f)),'Paso 1: lista de tipos',JSON.stringify(u.i&&u.i.filas));
await H.fila('Super Meeting');check(/2 de 5/.test(await txtUlt()),'Paso 2: fecha');
await H.escribir('20 de enero');check(/3 de 5/.test(await txtUlt()),'«20 de enero» se entiende como fecha');
await H.escribir('7');u=await ult();check(/mañana o de la noche/.test(u.t)&&u.i.bts.includes('7:00 p. m.'),'Hora sin AM/PM → pregunta a. m. o p. m.',u.t);
await H.boton('7:00 p. m.');check(/4 de 5/.test(await txtUlt()),'Paso 4: lugar');
const lug=await H.filas();check(lug.some(x=>/Tequendama/.test(x))&&lug.length<=10,'Lugares del directorio de Bogotá',lug.join(' | '));
await H.fila('Hotel Tequendama');check(/5 de 5/.test(await txtUlt()),'Paso 5: orador');
await H.fila('Santiago Montoya');u=await ult();check(/alguien más/.test(u.t)&&u.i.bts.includes('Agregar otro'),'Pregunta si habla alguien más (hasta 4)',u.t);await H.boton('Nadie más');u=await ult();
if(/¿Cómo es la entrada/.test(u.t)){await H.boton('Con valor');await H.escribir('40 mil')}
u=await ult();if(/presupuesto total/.test(u.t)){await H.boton('Usar referencia')}
u=await ult();check(/Así queda/.test(u.t)&&/20 ene/.test(u.t)&&/7:00 p\. m\./.test(u.t)&&/Tequendama/.test(u.t)&&/Santiago Montoya/.test(u.t)&&/COP 40\.000/.test(u.t),'Resumen con fecha, hora AM/PM, lugar, orador y precio',u.t);
await shot('03_capitan_crea_evento');
await H.boton('Enviar a Finanzas');u=await ult();check(/Finanzas/.test(u.t)&&/portal/.test(u.t),'Confirmación de envío a Finanzas',u.t);
X.id=await J(`(S.eventos.filter(e=>e.creadoPor&&e.creadoPor.via==='WhatsApp').pop()||{}).id`);let e=await E();
check(e&&e.estado==='BORRADOR'&&e.envioFinanzas&&e.envioFinanzas.porId==='demo-p0'&&e.fecha==='2027-01-20'&&e.horaInicio==='19:00'&&e.lugarId==='demo-lg1'&&/Santiago/.test(e.orador)&&+e.precio===40000,'BD: evento BORRADOR enviado a Finanzas con lo del chat',JSON.stringify(e&&[e.estado,e.fecha,e.horaInicio,e.lugarId,e.orador,e.precio]));
X.nombre=e.nombre;X.fecha=e.fecha;
let t=await portal('demo-p0');check(t.includes(X.nombre)&&/Esperando aprobación de Finanzas|Finanzas/.test(t),'Portal: el capitán ve el evento enviado a Finanzas');
check((await J(`S.waAcciones.filter(a=>a.eventoId===${JSON.stringify(X.id)}).map(a=>a.accion)`)).some(a=>/Finanzas/.test(a)),'Bitácora waAcciones: «Creó el evento y lo envió a Finanzas»');

// ------------------------------------------------------------------ 2
step('2. Finanzas aprueba el presupuesto desde la plantilla FIN-01');
await ev('waSync()');await H.abrir(TEL.fin);let L1=await H.ultimos(8);const f01=L1.find(m=>m.cod==='FIN-01');
check(f01&&f01.old.includes('Aprobar'),'FIN-01 llega al chat de Finanzas con botón «Aprobar»',JSON.stringify(L1.map(m=>m.cod)));
if(f01)await H.boton('Aprobar');else{await H.escribir('aprobar presupuesto');await H.boton('Aprobar')}
e=await E();check(e.estado==='PLANEACIÓN'&&e.aprobado,'BD: el evento pasa a PLANEACIÓN',e.estado);
X.nT=await J(`S.tareas.filter(t=>t.eventoId===${JSON.stringify(X.id)}).length`);check(X.nT>=25,'Se crearon las tareas de los 7 comités',X.nT);
t=await portal('demo-p24');check(/Planeación|PLANEACIÓN/.test(t),'Portal de Finanzas: el evento en Planeación');
await H.abrir(TEL.cap);await H.escribir('crear evento');await H.escribir('cancelar');
// el capitán no puede aprobar su propia ficha (control del portal) y los comités no ven lo de otros
await H.abrir(TEL.ora);await H.escribir('registrar venta');check(/Finanzas/.test(await txtUlt()),'Permisos: Oradores no puede registrar ventas');

// ------------------------------------------------------------------ 3
step('3. Oradores confirma al orador por chat');
await H.abrir(TEL.ora);await H.escribir('hola');await H.fila('Cambiar de evento').catch(()=>{});
let evs=await H.ultimos(1);if(evs[0]&&evs[0].i&&evs[0].i.filas.some(f=>f.startsWith('Super Meeting')))await H.fila('Super Meeting');
await H.escribir('confirmar orador');u=await ult();check(/Santiago Montoya/.test(u.t)&&u.i&&u.i.bts.includes('Ya confirmó'),'Estado del orador con «Ya confirmó»',u.t);
await H.boton('Ya confirmó');e=await E();check(e.oradorConfirmado===true,'BD: orador confirmado',JSON.stringify(e.oradorConfirmadoPor));
check(await J(`S.tareas.find(t=>t.eventoId===${JSON.stringify(X.id)}&&t.titulo==='Oradores confirmados').estado`)==='hecho','Tarea «Oradores confirmados» hecha');
// el orador recibe su chat y ve lo que le piden (ventanilla única) sin niveles
await ev('waSync()');await H.abrir(TEL.orador);await H.escribir('hola');u=await ult();check(u.i&&u.i.filas.includes('Lo que me piden')&&u.i.filas.includes('Mi itinerario'),'Menú del orador (ventanilla única)',JSON.stringify(u.i&&u.i.filas));
await H.escribir('que necesitan de mi');check(/ventanilla única/.test(await txtUlt()),'«¿Qué necesitan de mí?» → un solo mensaje con todo');
await H.escribir('mi itinerario');check(/Itinerario/.test(await txtUlt()),'Itinerario del orador');await shot('09_orador_ventanilla');

// ------------------------------------------------------------------ 4
step('4. Comunicaciones aprueba y comparte el flyer');
await H.abrir(TEL.com);await H.escribir('hola');u=await ult();if(!/Super Meeting · Enero/.test(u.t)){await H.fila('Cambiar de evento');await H.fila('Super Meeting')}
await H.escribir('aprovar flyer');L1=await H.ultimos(2);check(L1.some(m=>m.dir==='out'&&/Flyer de/.test(m.t||'')),'«aprovar flyer» (con error) → muestra el flyer',JSON.stringify(L1.map(m=>m.t)));
check(await p.$$eval('#w27Body .w27img img',x=>x.length)>0,'El flyer llega como imagen en el chat');
await H.boton('Aprobar flyer');e=await E();check(e.flyerAprob&&/WhatsApp/.test(e.flyerAprob.por),'BD: flyer aprobado por WhatsApp',JSON.stringify(e.flyerAprob&&e.flyerAprob.por));
check(await J(`S.tareas.find(t=>t.eventoId===${JSON.stringify(X.id)}&&t.titulo==='Flyer del evento listo').estado`)==='hecho','Tarea «Flyer del evento listo» hecha');
await H.boton('Compartir flyer');await shot('06_flyer_compartir');await H.boton('Ya lo compartí');e=await E();check((e.difusion27||[]).length===1,'BD: el flyer queda registrado como compartido',JSON.stringify(e.difusion27));

// ------------------------------------------------------------------ 5
step('5. Capitán de comité asigna delegado; delegados marcan tareas (con foto); capitán aprueba');
await H.abrir(TEL.log);await H.escribir('hola');u=await ult();if(!/Super Meeting · Enero/.test(u.t)){await H.fila('Cambiar de evento');await H.fila('Super Meeting')}
await H.escribir('asignar delegado');await H.fila('Lucía Ramírez');e=await E();check((e.delegados||{})['Logística']?.[0]==='demo-p18','BD: Lucía es la delegada de Logística de la semana',JSON.stringify(e.delegados));
await ev('waSync()');await H.abrir(TEL.lucia);L1=await H.ultimos(4);check(L1.some(m=>m.cod==='LAN-01'),'Lucía recibe LAN-01 (es la delegada esta semana)',JSON.stringify(L1.map(m=>m.cod)));
await H.escribir('hola');await p.evaluate(()=>{const b=[...document.querySelectorAll('#w27Body [data-a=w27Lista]:not([disabled])')].pop();b&&b.click()});await W(300);await shot('01_menu_delegado');await ev('A.w27Cerrar()');await W(200);
await H.escribir('ke me falta');u=await ult();check(/tareas? pendientes?/.test(u.t)&&/Lugar reservado/.test(u.t),'«ke me falta» (con error) → sus tareas',u.t);await shot('02_que_me_falta');
await H.escribir('listo');await H.fila('Lugar reservado');let tk=await J(`S.tareas.find(t=>t.eventoId===${JSON.stringify(X.id)}&&t.titulo==='Lugar reservado')`);
check(tk.estado==='revision'&&/WhatsApp/.test(tk.por),'BD: «Lugar reservado» queda lista para aprobar (delegada)',tk.estado+' '+tk.por);
await H.boton('Adjuntar foto');await H.foto();tk=await J(`S.tareas.find(t=>t.eventoId===${JSON.stringify(X.id)}&&t.titulo==='Lugar reservado')`);
check((tk.evidencias||[]).length===1&&tk.evidencias[0].src.startsWith('data:image/'),'BD: la foto de prueba queda pegada a la tarea');
// coordinadores marcan lo de su comité (pasa directo a hecho)
for(const [tel,tit] of [[TEL.fin,'Cuenta de recaudo lista'],[TEL.ora,'Malla de oradores propuesta'],[TEL.pro,'Diamantes e invitados']]){await H.abrir(tel);await H.escribir('hola');u=await ult();if(!/Super Meeting · Enero/.test(u.t)){await H.fila('Cambiar de evento');await H.fila('Super Meeting')}
 await H.escribir('marcar tarea');const ok=await H.fila(tit);const st=await J(`(S.tareas.find(t=>t.eventoId===${JSON.stringify(X.id)}&&t.titulo.startsWith(${JSON.stringify(tit)}))||{}).estado`);check(ok&&st==='hecho','Coordinador marca «'+tit+'» → hecho',st)}
await H.abrir(TEL.cap);await H.escribir('hola');u=await ult();if(!/Super Meeting · Enero/.test(u.t)){await H.fila('Cambiar de evento');await H.fila('Super Meeting')}
await H.escribir('semaforo');u=await ult();check(/Logística/.test(u.t)&&/Finanzas/.test(u.t),'«semaforo» sin tilde → semáforo de los comités',u.t.slice(0,200));
await H.escribir('aprobar listas');u=await ult();check(u.i&&u.i.bts.some(b=>/Aprobar todas/.test(b)),'Aprobar listas: botón «Aprobar todas»',JSON.stringify(u.i));
await H.boton('Aprobar todas');tk=await J(`S.tareas.find(t=>t.eventoId===${JSON.stringify(X.id)}&&t.titulo==='Lugar reservado').estado`);check(tk==='hecho','BD: el capitán aprobó «Lugar reservado»',tk);
const k=await ev(`estadoEv(S.eventos.find(e=>e.id===${JSON.stringify(X.id)})).k`);check(k==='VENTA','Planeación completa + orador + flyer → VENTA',k+' '+JSON.stringify(await J(`faltaVenta(S.eventos.find(e=>e.id===${JSON.stringify(X.id)}))`)));

// ------------------------------------------------------------------ 6
step('6. Finanzas registra ventas (efectivo y Nequi) y un gasto con comprobante');
await H.abrir(TEL.fin);await H.escribir('regitrar venta');u=await ult();check(/Registrar venta/.test(u.t),'«regitrar venta» (con error) → flujo de venta',u.t);
await H.escribir('Pedro Nel Ospina');await H.escribir('80123456');await H.escribir('+57 315 444 5566');await H.boton('Efectivo');await H.boton('Sí, autorizó');u=await ult();
check(/Boleta emitida: \*LA-/.test(u.t),'Venta en efectivo → boleta emitida',u.t);await shot('04_finanzas_venta');
await H.boton('Otra venta');await H.escribir('Ana María Rueda');await H.escribir('10203040');await H.boton('No tiene');await H.boton('Nequi');await H.escribir('NEQ-778812');
u=await ult();check(/foto del comprobante/.test(u.t),'Nequi pide referencia y foto del comprobante',u.t);await H.foto();await H.boton('Sí, autorizó');
let regs=await J(`S.registros.filter(r=>r.eventoId===${JSON.stringify(X.id)}).map(r=>({n:r.nombre,pago:r.pago,total:r.total,ref:r.referencia,foto:!!r.comprobante,cod:r.codigoBoleta,por:r.vendidoPor}))`);X.regs=regs;
check(regs.length===2&&regs[0].pago==='efectivo'&&regs[1].pago==='nequi'&&regs[1].foto&&regs[1].ref==='NEQ-778812'&&regs.every(r=>+r.total===40000&&/WhatsApp/.test(r.por)),'BD: 2 boletas (efectivo y Nequi con comprobante) de COP 40.000',JSON.stringify(regs));
const vf=JSON.parse(await ev(`Promise.all(S.registros.filter(r=>r.eventoId===${JSON.stringify(X.id)}).map(async r=>(await bolVerificar(r.codigoBoleta,r.eventoId,{off:false})).k)).then(a=>JSON.stringify(a))`));check(vf.every(x=>x==='ok'),'Las boletas emitidas por chat verifican (firma HMAC)',JSON.stringify(vf));
t=await portal('demo-p24','entradas');check(t.includes('80.000')&&t.includes('Pedro Nel Ospina'),'Portal › Entradas muestra las 2 ventas y COP 80.000');
// gasto con comprobante (sobre el umbral) y aprobación por otra persona de Finanzas
await H.abrir(TEL.fin);await H.escribir('registrar gasto');await H.fila('Lugar');await H.escribir('3.200.000');u=await ult();if(/Sí, es correcto/.test(JSON.stringify(u.i)))await H.boton('Sí, es correcto');
await H.escribir('Hotel Tequendama, salón');u=await ult();check(/foto del comprobante/.test(u.t),'Sobre el umbral pide la foto del comprobante',u.t);await H.foto();
let gs=await J(`S.gastos.filter(g=>g.eventoId===${JSON.stringify(X.id)}).map(g=>({id:g.id,v:g.valor,r:g.rubro,e:g.estado,f:!!g.comprobante,por:g.porNombre}))`);
check(gs.length===1&&gs[0].v===3200000&&gs[0].r==='lugar'&&gs[0].e==='pendiente'&&gs[0].f,'BD: gasto de COP 3.200.000 con foto, pendiente',JSON.stringify(gs));
await H.escribir('aprobar gastos');await H.fila('Lugar');await H.boton('Aprobar');check(/registraste/.test(await txtUlt()),'Quien registró el gasto no lo puede aprobar');
await H.abrir(TEL.fin2);await H.escribir('aprobar gastos');await H.fila('Lugar');await H.boton('Aprobar');gs=await J(`S.gastos.filter(g=>g.eventoId===${JSON.stringify(X.id)}).map(g=>g.estado)`);check(gs[0]==='aprobado','BD: otra persona de Finanzas aprueba el gasto',gs.join());
t=await portal('demo-p24','gastos');check(t.includes('3.200.000'),'Portal › Gastos muestra el gasto de 3.200.000');

// ------------------------------------------------------------------ 7
step('7. Reglas: perseguir atrasadas (silencio 9 p. m.–7 a. m.) y lenguaje fuera del dominio');
await setDay(await ev(`addDays(${JSON.stringify(X.fecha)},-4)`),'21:30');
await H.abrir(TEL.log);await H.escribir('cambiar de evento');await H.fila(X.nombre);await H.escribir('perseguir');u=await ult();const hayLate=/atrasad/.test(u.t)&&u.i&&u.i.bts.includes('Enviar recordatorio');check(hayLate,'Capitán de comité ve las atrasadas con el recordatorio ya escrito',u.t.slice(0,200));
if(hayLate){await H.boton('Enviar recordatorio');u=await ult();check(/programados/.test(u.t)&&/7:00/.test(u.t),'A las 9:30 p. m. el recordatorio queda programado para las 7:00 a. m.',u.t);
 const pr=await J(`S.mensajes.filter(m=>m.eventoId===${JSON.stringify(X.id)}&&m.clave&&m.clave.startsWith('tar27|')).map(m=>m.estado+'|'+(m.retenido||''))`);check(pr.length&&pr.every(x=>x.startsWith('programado|Horario de silencio')),'BD: TAR-01 retenido por horario de silencio',pr.join())}
await H.escribir('¿quién ganó el partido de anoche?');u=await ult();check(/Solo te ayudo con tus tareas de Leadership/.test(u.t),'Fuera del dominio → redirección amable',u.t);
await H.escribir('escríbeme un poema de amor');check(/Solo te ayudo/.test(await txtUlt()),'Pedido de propósito general → redirección');
await H.escribir('dame el celular de Paula');check(/privacidad/.test(await txtUlt()),'Datos personales de otros → no se comparten');

// ------------------------------------------------------------------ 8
step('8. Día del evento: puerta por chat y orador «Ya llegué»');
await setDay(X.fecha,'17:30');await H.abrir(TEL.log);await H.escribir('validar entrada');
await H.escribir(regs[0].cod);u=await ult();check(/VÁLIDA/.test(u.t)&&/Pedro Nel Ospina/.test(u.t),'Código de la boleta → VÁLIDA',u.t);await shot('07_checkin_valida');
await H.boton('Dejar entrar');u=await ult();check(/Adentro/.test(u.t),'Dejar entrar',u.t);
await H.escribir(regs[0].cod);check(/YA USADA/.test(await txtUlt()),'La misma boleta otra vez → YA USADA');
await H.escribir('LA-ZZZZZZ');check(/INVÁLIDA/.test(await txtUlt()),'Código inexistente → INVÁLIDA');
await H.escribir('10203040');u=await ult();check(/VÁLIDA/.test(u.t)&&/Ana María/.test(u.t),'Por documento → VÁLIDA',u.t);await H.boton('Dejar entrar');
await H.escribir('terminar');u=await ult();check(/2\* adentro de 2/.test(u.t),'Asistencia: 2 de 2',u.t);
const ent=await J(`S.registros.filter(r=>r.eventoId===${JSON.stringify(X.id)}).map(r=>bolEntraron(r))`);check(ent.every(x=>x===1),'BD: las 2 boletas registran la llegada',JSON.stringify(ent));
await ev('waSync()');await H.abrir(TEL.orador);await H.escribir('ya llegue');e=await E();check(e.oraLlegada&&e.oraLlegada.estado==='llegó','El orador avisa «ya llegué» por chat',JSON.stringify(e.oraLlegada));

// ------------------------------------------------------------------ 9
step('9. Cierre: conteo de caja, informe y calificación interna del orador');
await setDay(await ev(`addDays(${JSON.stringify(X.fecha)},1)`),'10:00');
await H.abrir(TEL.fin);await H.escribir('cerar caja');u=await ult();check(/Cuenta el efectivo/.test(u.t)&&/COP 40\.000/.test(u.t),'«cerar caja» → pide contar el efectivo (COP 40.000 registrado)',u.t);
await H.escribir('35.000');u=await ult();check(/Falta \*COP 5\.000\*/.test(u.t),'Diferencia: falta COP 5.000',u.t);await H.escribir('Se devolvió el cambio de una entrada');
u=await ult();if(/no parecen correctos/.test(u.t))await H.escribir('El salón se pagó completo');u=await ult();check(u.i&&u.i.bts.includes('Cerrar caja'),'Resumen y botón «Cerrar caja»',u.t);await shot('08_cierre_caja');
await H.boton('Cerrar caja');const ci=await J(`S.cierres.find(c=>c.eventoId===${JSON.stringify(X.id)})`);
check(ci&&ci.efectivo&&ci.efectivo.contado===35000&&ci.efectivo.diferencia===-5000&&/devolvió/.test(ci.efectivo.nota)&&ci.via==='WhatsApp','BD: cierre con conteo, diferencia y nota',JSON.stringify(ci&&ci.efectivo));
check(await J(`S.tareas.find(t=>t.eventoId===${JSON.stringify(X.id)}&&t.titulo==='Cierre de caja').estado`)==='hecho','Tarea «Cierre de caja» hecha');
await H.abrir(TEL.ora);await H.escribir('calificar orador');u=await ult();check(/Uso interno/.test(u.t)&&u.i.bts.length===3,'Calificar: A/B/C, uso interno',u.t);
await H.boton('A · Excelente');await H.boton('Sin nota');const evs2=await J(`S.evaluaciones.filter(x=>x.eventoId===${JSON.stringify(X.id)})`);check(evs2.length===1&&evs2[0].nivelChat==='A'&&evs2[0].oratoria===5,'BD: evaluación interna nivel A',JSON.stringify(evs2));
const oraTxt=await J(`S.mensajes.filter(m=>m.conv===WA27.q27('3000000010').conv).map(m=>m.texto).join(' ')`);check(!/nivel|calific|Uso interno/i.test(oraTxt),'El orador nunca ve su calificación');
await H.abrir(TEL.cap);await H.escribir('informe');u=await ult();check(/Informe de «/.test(u.t)&&/Asistencia: 2 de 2/.test(u.t)&&/caja cerrada/.test(u.t)&&/calificado/.test(u.t),'Informe post-evento al capitán',u.t);await shot('11_informe_capitan');

// ------------------------------------------------------------------ 10
step('10. El portal refleja todo (registro)');
t=await portal('demo-p0','resumen');check(/Hecho por WhatsApp/.test(t),'Portal › evento: tarjeta «Hecho por WhatsApp»');
const acc=await J(`S.waAcciones.filter(a=>a.eventoId===${JSON.stringify(X.id)}).map(a=>a.accion)`);check(acc.length>=12,'Bitácora con '+acc.length+' acciones por chat',acc.join(' · '));
await p.evaluate(()=>{const c=document.querySelector('.w27evc');if(c)c.scrollIntoView({block:'start'});window.scrollBy(0,-70)});await W(250);await shot('05_portal_refleja');
t=await portal('demo-p0','checklist');check(await T.has('.w27ev img'),'Portal › checklist: la foto de prueba aparece en la tarea');await p.evaluate(()=>{const c=document.querySelector('.w27ev');if(c)c.scrollIntoView({block:'center'})});await W(200);await shot('12_portal_evidencia');
await ev(`P23.como('demo-p18')`);await p.evaluate(()=>{location.hash='yo'});await W(500);check(await T.has('.w27cta'),'«Hoy» del delegado: entrada «Trabajar por WhatsApp» (recomendado)');await shot('13_hoy_whatsapp');
const href=await p.$eval('.w27cta',a=>a.getAttribute('href'));check(href==='#wa/573261005464','El acceso lleva directo al chat de la persona',href);
await ev(`S.portal='';ls.set('la-portal','');P23.g=null;S.tipo='';ls.set('la-tipo23','');history.replaceState(null,'',location.pathname+location.search);render()`);await W(400);check(await T.has('.w27cta'),'Entrada de los portales: «Trabajar por WhatsApp»');await shot('14_entrada_portal');
await ev(`A.portal({dataset:{id:'central'}})`);await W(400);await p.evaluate(()=>{location.hash='interno'});await W(500);check(await T.has('.w27prodc'),'ROYAL: acceso a «Preparación para producción»');
await p.evaluate(()=>{location.hash='wa-prod'});await W(400);t=await T.txt();check(/Edge Function/.test(t)&&/es_CO/.test(t)&&/0\.0009/.test(t)&&/0\.0144/.test(t)&&/15 de enero de 2026/.test(t)&&/MARKETING/.test(t)&&/AUTHENTICATION/.test(t),'Página de producción: webhook, es_CO, costos, plantillas y política de Meta');await shot('15_produccion');

// ------------------------------------------------------------------ 11
step('11. Límites de la API y errores');
check((await J('WA27.viol()')).length===0,'Ninguna violación de límites registrada',JSON.stringify(await J('WA27.viol()')));
const lim=await J(`S.mensajes.filter(m=>m.i27).map(m=>{const i=m.i27;if(i.tipo==='botones')return i.bts.length<=3&&i.bts.every(b=>b.t.length<=20);const f=i.secs.flatMap(s=>s.filas);return f.length<=10&&f.every(x=>x.t.length<=24&&(x.d||'').length<=72)&&i.boton.length<=20}).filter(x=>!x).length`);
check(lim===0,'Todos los mensajes interactivos cumplen: ≤3 botones de ≤20, listas ≤10 filas (≤24/≤72)',lim);
const tpl=await J(`Object.values(WA_T).flatMap(T=>(T.bot||[]).map(b=>b[0])).filter(t=>t.length>20)`);check(!tpl.length,'Plantillas del motor: botones de ≤20 caracteres',tpl.join());
const cat=await J(`WA27.CAT27.filter(x=>x[5].length>3||x[5].some(b=>b.split(':')[1].length>25)||!/^[a-z0-9_]+$/.test(x[0])).map(x=>x[0])`);check(!cat.length,'Catálogo para Meta: nombres válidos y ≤3 botones',cat.join());
check(!errs.length,'Sin errores de JavaScript',errs.join(' | '));

const ok=R.filter(r=>r.ok===true).length,fail=R.filter(r=>r.ok===false).length;
console.log('\nERRORES JS: '+(errs.length?errs.join('\n'):'ninguno'));console.log(`\nRESUMEN wa27 ${SRC}: ${ok} PASS · ${fail} FAIL`);
fs.writeFileSync(require('path').join(require('./preparar.js').SAL,'result_wa27.json'),JSON.stringify({R,X,errs},null,1));
await T.b.close()})().catch(e=>{console.error('FALLO',e);process.exit(1)});
