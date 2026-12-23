// ================= whatsapp27 · WhatsApp como interfaz PRINCIPAL (ver app/whatsapp-produccion.md) =================
// «La idea es que corra toda por WhatsApp como un asistente». Cada rol hace su trabajo completo desde un chat;
// el portal web queda como registro y respaldo. PROTOTIPO: nada sale de verdad, no hay servicios externos.
// Se monta SOBRE el módulo de WhatsApp (whatsapp.js: plantillas, motor de reglas, ventanilla del orador, sala, costos):
//  · las respuestas del asistente son mensajes 'LIBRE' (dentro de la ventana de 24 h: gratis) en la colección 'mensajes';
//  · los avisos que el asistente inicia hacia otra persona pasan por waNuevo()/waSync() → reglas (silencio 9 p. m.–7 a. m., tope 3/día);
//  · cada acción escribe en las MISMAS colecciones que usa el portal (eventos, tareas, registros, gastos, cierres, evaluaciones)
//    y deja una línea en 'waAcciones' (bitácora que el portal muestra en el evento).
// Rutas: #wa (¿quién eres? por número) · #wa/<número> (el chat de esa persona) · #wa-prod (preparación para producción, ROYAL)
// Identidad = número de teléfono (sin login), como en WhatsApp Cloud API: el webhook trae el número del remitente (wa_id).

['waAcciones'].forEach(c=>{if(!COLS.includes(c))COLS.push(c);D[c]=D[c]||[];S.R[c]=S.R[c]||[];S[c]=S[c]||[]});
// Límites reales de los mensajes interactivos de WhatsApp Cloud API
const LIM27={bts:3,btT:20,filas:10,filaT:24,filaD:72,listaBt:20,secT:24,cuerpo:1024,texto:4096};
S.wa27=S.wa27||{ses:{},viol:[],sheet:null,clip:false,draft:{},mesa:'',q:''};

// ---------- utilidades ----------
const f27=s=>String(s??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9ñ:\/\-., ]+/g,' ').replace(/\s+/g,' ').trim();
const dig27=s=>String(s||'').replace(/\D/g,'');
const cut27=(s,n)=>{s=String(s||'');return s.length<=n?s:s.slice(0,n-1).trimEnd()+'…'};
const nom27=n=>String(n||'').replace(/^(diamante( ejecutivo| premier| royal)?|platino|oro)\s+/i,'').split(' ')[0];
const sinRango27=n=>String(n||'').replace(/^(Diamante( Ejecutivo| Premier| Royal)?|Platino|Oro)\s+/,'');
function lev27(a,b){if(a===b)return 0;const m=a.length,n=b.length;if(Math.abs(m-n)>2)return 9;let p=Array.from({length:n+1},(_,i)=>i);
 for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}
// palabras comunes que NO se corrigen (evita «con gusto» → gasto, «vence» → venta)
const COMUN27=new Set(['gusto','vence','vencio','casa','cosa','cuanta','gasta','caja','foto','orden','salon','canto','lista','vista','pido','mesa','misa','meta']);
function wm27(tok,w){if(tok===w)return true;if(COMUN27.has(tok)||tok.length<3||w.length<4)return false;const d=lev27(tok,w);return d<=(w.length>=8?2:1)}
function hoyTz27(ms){return waYmd(waNow(),waTz(ms))}
const fch27=ymd=>{if(!ymd)return '';return waDiaTxt(ymd)};
const rolTxt27={capmesa:'capitán',capcom:'coordinador',deleg:'delegado',orador:'orador'};

// importes en la moneda de la mesa: «150.000», «150 mil», «1,5 millones», «$ 80000»
function plata27(t){const n=f27(t);const m=n.match(/\d[\d.,]*/);if(!m)return null;let s=m[0].replace(/[.,]$/,'');let mult=1;
 const rest=n.slice(m.index+m[0].length);if(/^\s*(millon(es)?|mill?ones|mm|palos?)\b/.test(rest))mult=1e6;else if(/^\s*(mil|k|lucas?)\b/.test(rest))mult=1e3;
 let v;if(mult>1){const x=s.replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.');v=parseFloat(x)}else{v=parseFloat(s.replace(/\./g,'').replace(',','.'))}
 if(!isFinite(v))return null;return Math.round(v*mult)}
// fechas: «15/01», «15-01-2027», «15 de enero», «el sábado», «mañana»
const MES27=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];const DIA27=['domingo','lunes','martes','miercoles','jueves','viernes','sabado'];
function fecha27(t,hoy){const n=f27(t);const mk=(y,m,d)=>{const dt=new Date(Date.UTC(y,m-1,d));if(dt.getUTCMonth()!==m-1||dt.getUTCDate()!==d)return null;return y+'-'+pad(m)+'-'+pad(d)};
 const fix=(m,d,y)=>{let Y=y?(+y<100?2000+ +y:+y):+hoy.slice(0,4);let r=mk(Y,m,d);if(r&&!y&&r<hoy)r=mk(Y+1,m,d);return r};
 if(/\bpasado manana\b/.test(n))return addDays(hoy,2);if(/^(manana|para manana)\b/.test(n))return addDays(hoy,1);
 let m=n.match(/\b(\d{1,2})\s*[\/\-]\s*(\d{1,2})(?:\s*[\/\-]\s*(\d{2,4}))?\b/);if(m)return fix(+m[2],+m[1],m[3]);
 m=n.match(/\b(\d{1,2})\s*(?:de\s*)?(ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)[a-z]*(?:\s*(?:de|del)?\s*(\d{4}))?/);if(m){const mo=m[2]==='set'?9:MES27.indexOf(m[2])+1;return fix(mo,+m[1],m[3])}
 for(let i=0;i<7;i++)if(new RegExp('\\b'+DIA27[i]+'\\b').test(n)){let d=addDays(hoy,1);for(let k=0;k<7;k++){if(new Date(d+'T12:00').getDay()===i)return d;d=addDays(d,1)}}
 if(/\bhoy\b/.test(n))return hoy;return null}
// horas con AM/PM: «7pm», «7:30 p. m.», «19:00», «7 de la noche». Sin AM/PM y entre 1 y 12 → pregunta.
function hora27(t){const n=f27(t).replace(/\./g,'').replace(/\s+/g,' ');if(/\bmediodia\b/.test(n)&&!/\d/.test(n))return{hm:'12:00'};
 const m=n.match(/\b(\d{1,2})(?:\s*[:h]\s*(\d{2}))?\b/);if(!m)return null;let H=+m[1],M=+(m[2]||0);if(H>23||M>59)return null;
 const pm=/\b(pm|p m|tarde|noche)\b/.test(n),am=/\b(am|a m|manana|madrugada)\b/.test(n);
 if(H>12||H===0)return{hm:pad(H)+':'+pad(M)};
 if(pm)return{hm:pad(H===12?12:H+12)+':'+pad(M)};if(am)return{hm:pad(H===12?0:H)+':'+pad(M)};
 return{amb:true,H,M}}

// ---------- identidad: el número de teléfono (sin login) ----------
function q27(num){const d=dig27(num);if(d.length<7)return null;const k=d.slice(-10);
 const p=S.personas.find(x=>x.telefono&&dig27(x.telefono).slice(-10)===k);
 if(p){const ms=S.mesas.find(m=>m.id===p.mesaId);const rol=LIDER.includes(p.rol)?'capmesa':p.rol==='Coordinador de comité'?'capcom':'deleg';return{k:'p',p,ms,rol,com:LIDER.includes(p.rol)?'':(p.comite||''),conv:p.id,nombre:p.nombre,dig:d}}
 const o=S.oradores.find(x=>x.whatsapp&&dig27(x.whatsapp).slice(-10)===k);
 if(o){const Q={k:'o',o,rol:'orador',com:'',conv:'ora:'+o.id,nombre:oraNombre(o),dig:d};const e=evsOra27(o)[0];Q.ms=e?S.mesas.find(m=>m.id===e.mesaId):null;return Q}
 return null}
const esOra27=(e,o)=>!!e&&!!o&&(e.oradorId===o.id||waNorm(e.orador)===waNorm(oraNombre(o))||waNorm(sinRango27(e.orador))===waNorm(o.nombre));
function evsOra27(o){const hoy=today();return S.eventos.filter(e=>e.estado!=='CANCELADO'&&aprobadoEv(e)&&e.fecha>=addDays(hoy,-3)&&esOra27(e,o)).sort((a,b)=>a.fecha<b.fecha?-1:1)}
// eventos con los que puede trabajar la persona
function evs27(Q){if(Q.k==='o')return evsOra27(Q.o);const ms=Q.ms;if(!ms)return[];const hoy=today();
 return S.eventos.filter(e=>e.mesaId===ms.id&&e.estado!=='CANCELADO'&&e.fecha&&e.fecha>=addDays(hoy,-10)&&e.fecha<=addDays(hoy,120)&&(Q.rol==='capmesa'||aprobadoEv(e))&&(!Q.com||comitesEv(e).includes(Q.com))&&!(estadoEv(e).k==='CERRADO'&&e.fecha<addDays(hoy,-3)))
  .sort((a,b)=>a.fecha<b.fecha?-1:1)}
// el evento de la conversación: el que eligió, el del último mensaje (7 días) o el más cercano (hoy › recién pasado sin cerrar › próximo)
function ev27(Q){const L=evs27(Q);const ses=Q.ses;if(ses.evId){const e=L.find(x=>x.id===ses.evId)||S.eventos.find(x=>x.id===ses.evId&&x.mesaId===Q.ms?.id);if(e)return e}
 const hoy=today();const t0=+waNow()-7*864e5;const ult=S.mensajes.filter(m=>m.conv===Q.conv&&m.eventoId&&+new Date(m.enviado||m.cuando)>t0&&m.estado!=='programado').sort((a,b)=>(a.enviado||a.cuando)<(b.enviado||b.cuando)?1:-1)[0];
 if(ult){const e=L.find(x=>x.id===ult.eventoId);if(e)return e}
 const ap=L.filter(e=>e.estado!=='BORRADOR');return ap.find(e=>e.fecha===hoy)||ap.filter(e=>e.fecha<hoy&&!lgCierre(e)).pop()||ap.find(e=>e.fecha>hoy)||L.find(e=>e.fecha>=hoy)||null}
function ctx27(num){const Q=q27(num);if(!Q)return null;Q.ses=S.wa27.ses[Q.conv]=S.wa27.ses[Q.conv]||{flow:null,paso:'',d:{}};Q.e=ev27(Q);if(Q.e&&!Q.ms)Q.ms=S.mesas.find(m=>m.id===Q.e.mesaId);return Q}

// ---------- mensajes (colección 'mensajes', la misma de la bandeja del asistente) ----------
function base27(Q){return{conv:Q.conv,para:Q.conv,paraNombre:Q.nombre,rol:Q.k==='o'?'orador':(Q.rol==='capmesa'?'capitán':Q.rol==='capcom'?'coordinador':'delegado'),comite:Q.k==='o'?'Oradores':Q.com,mesaId:Q.e?.mesaId||Q.ms?.id||'',eventoId:Q.e?.id||'',telefono:Q.p?.telefono||Q.o?.whatsapp||''}}
// valida y recorta a los límites de Cloud API; cada violación queda en S.wa27.viol (las pruebas exigen 0)
function lim27(i){if(!i)return null;const v=S.wa27.viol;
 if(i.tipo==='botones'){if(i.bts.length>LIM27.bts)v.push('más de 3 botones: '+i.bts.map(b=>b.t).join('|'));i.bts=i.bts.slice(0,LIM27.bts).map(b=>{if(b.t.length>LIM27.btT)v.push('botón largo: '+b.t);return Object.assign({},b,{t:cut27(b.t,LIM27.btT)})})}
 if(i.tipo==='lista'){let n=0;i.secs=i.secs.map(s=>{if((s.t||'').length>LIM27.secT)v.push('sección larga: '+s.t);return{t:cut27(s.t||'',LIM27.secT),filas:s.filas.filter(()=>++n<=LIM27.filas).map(f=>{let t=f.t,d=f.d||'';if(t.length>LIM27.filaT){d=jn(t,d);t=cut27(t,LIM27.filaT)}return{id:f.id,t,d:cut27(d,LIM27.filaD)}})}}).filter(s=>s.filas.length);
  if(n>LIM27.filas)v.push('lista con '+n+' filas');i.boton=cut27(i.boton||'Ver opciones',LIM27.listaBt)}
 return i}
function out27(Q,texto,inter,extra){const now=waNow();texto=String(texto||'');if(texto.length>(inter?LIM27.cuerpo:LIM27.texto)){S.wa27.viol.push('cuerpo largo '+texto.length);texto=cut27(texto,inter?LIM27.cuerpo:LIM27.texto)}
 const m=waMsg(Object.assign(base27(Q),extra||{},{id:(isDemo(Q.ms?.id||Q.e?.mesaId)?'demo-':'')+'w27o'+uid(),clave:'w27',codigo:'LIBRE',cat:'servicio',dir:'out',estado:'enviado',texto,botones:[],i27:lim27(inter),cuando:now,enviado:now.toISOString(),costoEstimado:0,ventana:true}));
 waSet('mensajes',m);return m}
function in27(Q,texto,extra){const now=waNow();const m=waMsg(Object.assign(base27(Q),extra||{},{id:(isDemo(Q.ms?.id||Q.e?.mesaId)?'demo-':'')+'w27i'+uid(),clave:'in',dir:'in',codigo:'',cat:'',estado:'leído',texto,botones:[],cuando:now,enviado:now.toISOString()}));waSet('mensajes',m);return m}
const bts27=(...b)=>({tipo:'botones',bts:b.filter(Boolean).map(x=>Array.isArray(x)?{id:x[0],t:x[1]}:x)});
const lista27=(boton,secs)=>({tipo:'lista',boton,secs});
// bitácora de lo que se hizo por WhatsApp (el portal la muestra en el evento)
function log27(Q,e,accion,detalle){const o={eventoId:e?.id||'',mesaId:e?.mesaId||Q.ms?.id||'',porId:Q.p?.id||Q.conv,porNombre:Q.nombre,rol:Q.rol,comite:Q.com||'',accion,detalle:detalle||'',cuando:waNow().toISOString(),via:'WhatsApp'};
 const id=(isDemo(o.mesaId)?'demo-':'')+'wl'+uid();if(isDemo(id))memSet('waAcciones',id,o);else if(S.db)S.db.collection('waAcciones').doc(id).set(o).catch(()=>{})}
// foto simulada (en producción: media_id del webhook → descarga con el token y se guarda en Storage)
function foto27(t1,t2){const c=document.createElement('canvas');c.width=320;c.height=240;const x=c.getContext('2d');const g=x.createLinearGradient(0,0,320,240);g.addColorStop(0,'#2a2f33');g.addColorStop(1,'#11161a');x.fillStyle=g;x.fillRect(0,0,320,240);
 x.strokeStyle='#D4AF5F';x.lineWidth=3;x.strokeRect(14,14,292,212);x.fillStyle='#D4AF5F';x.font='bold 22px sans-serif';x.fillText(cut27(t1||'Foto',22),28,60);x.fillStyle='#e9edef';x.font='16px sans-serif';x.fillText(cut27(t2||'',30),28,92);
 x.fillStyle='#8696a0';x.font='13px sans-serif';x.fillText('Foto simulada · '+waHM(waNow(),'America/Bogota'),28,206);x.beginPath();x.arc(250,140,34,0,7);x.strokeStyle='#8696a0';x.stroke();return c.toDataURL('image/jpeg',.7)}

// ---------- menú por rol (mensaje de lista: máximo 10 filas) ----------
const COM_FIN='Finanzas',COM_LOG='Logística',COM_COM='Comunicaciones',COM_ORA='Oradores';
function filas27(Q){const e=Q.e;const c=Q.com;const R=[];const add=(id,t,d,s)=>R.push({id,t,d,s});const hoy=today();const post=e&&e.fecha<=hoy;
 if(Q.k==='o'){const ok=e&&oradorOK(e);
  if(e&&!ok)add('go:confirmo','Confirmar','Confirmo mi participación','Mi participación');
  add('go:pedidos','Lo que me piden','Todo junto en un solo mensaje','Mi participación');add('go:material','Enviar material','Foto, título o diapositivas','Mi participación');
  add('go:itinerario','Mi itinerario','Llegada, hotel, prueba de sonido','Mi viaje');if(e&&e.fecha===hoy){add('go:camino','Voy en camino','Le aviso a mi encargado','Mi viaje');add('go:llegue','Ya llegué','Le aviso a mi encargado','Mi viaje')}
  if(e&&!ok)add('go:noPuedo','No puedo asistir','Aviso a Oradores para el cambio','Mi participación');add('go:humano','Hablar con alguien','Mi encargado me escribe','Ayuda');return R}
 if(Q.rol==='capmesa'){add('go:crear','Crear evento','Tipo, fecha, hora, lugar y orador','Eventos');add('go:semaforo','Semáforo de comités','Cómo va cada comité','Eventos');
  add('go:aprobar','Aprobar listas','Tareas que marcaron listas','Eventos');add('go:ventas','Ventas','Boletas y recaudo','Eventos');add('go:perseguir','Perseguir atrasadas','Recordatorio ya escrito','Eventos');
  add('go:informe','Informe del evento','Asistencia, plata y tareas','Después del evento');add('go:calificar','Calificar orador','A, B o C · uso interno','Después del evento');add('go:flyer','Flyer','Ver, aprobar y compartir','Eventos')}
 else{add('go:faltan','¿Qué me falta?','Tus tareas pendientes','Mis tareas');add('go:listo','Marcar tarea lista','Elige la tarea','Mis tareas');add('go:evid','Enviar foto o prueba','Queda pegada a la tarea','Mis tareas')}
 if(Q.rol==='capcom'){add('go:estado','Estado del comité','Semáforo y pendientes',c);add('go:delegado','Asignar delegado','Delegado de la semana',c);add('go:perseguir','Perseguir atrasadas','Recordatorio ya escrito',c);add('go:aprobar','Aprobar listas','Lo que marcó tu equipo',c)}
 const fin=c===COM_FIN,log=c===COM_LOG;
 if(c===COM_COM)add('go:flyer',Q.rol==='capcom'?'Aprobar flyer':'Flyer','Ver, aprobar y compartir',c);
 if(c===COM_ORA){add('go:orador','Orador del evento','Confirmar o cambiar',c);if(Q.rol==='capcom')add('go:calificar','Calificar orador','A, B o C · uso interno',c)}
 if(fin){const pend=e&&e.estado==='BORRADOR'&&e.envioFinanzas;if(pend)add('go:presupuesto','Aprobar presupuesto','Evento enviado por el capitán',c);
  add('go:venta','Registrar venta','Efectivo, Nequi o Daviplata',c);add('go:gastosOk','Aprobar gastos','Gastos con comprobante',c);if(post)add('go:caja','Cerrar caja','Conteo del efectivo',c);else add('go:ventas','Ventas','Boletas y recaudo',c)}
 if(log){add('go:checkin','Validar entrada','Código de la boleta',c);add('go:asistencia','Asistencia','Cuántos han entrado',c)}
 if(Q.rol!=='capmesa')add('go:gasto','Registrar gasto','Con foto del comprobante',fin||log?c:'Mis tareas');
 if(Q.rol==='deleg'){add('go:ayuda','Pedir ayuda','Le escribo a tu coordinador','Ayuda');add('go:noPuedo','No puedo esta semana','Pido reemplazo','Ayuda')}
 if(Q.rol==='capcom')add('go:ayuda','Pedir ayuda','Le escribo al capitán','Ayuda');
 return R}
function menu27(Q,pre){const e=Q.e;const L=evs27(Q);let R=filas27(Q);if(L.length>1)R.push({id:'go:eventos',t:'Cambiar de evento',d:L.length+' eventos activos',s:'Evento'});
 // prioridad: lo que más se usa queda dentro de las 10 filas
 if(R.length>LIM27.filas){const ev=R.find(r=>r.id==='go:eventos');R=R.filter(r=>r.id!=='go:eventos').slice(0,ev?9:10);if(ev)R.push(ev)}
 const secs=[];for(const r of R){let s=secs.find(x=>x.t===r.s);if(!s)secs.push(s={t:r.s,filas:[]});s.filas.push({id:r.id,t:r.t,d:r.d})}
 const ms=Q.ms;const quien=Q.k==='o'?'orador':(Q.rol==='capmesa'?Q.p.rol:Q.rol==='capcom'?'capitán de '+Q.com:'delegado de '+Q.com);
 const evT=e?`\nEvento: *${e.nombre}* · ${fch27(e.fecha)}${e.estado==='BORRADOR'?' (borrador)':''}`:'\nNo tienes un evento activo.';
 return out27(Q,(pre?pre+'\n\n':`Hola, ${nom27(Q.nombre)} 👋 Soy el asistente de Leadership Las Américas${ms?' · '+(ms.ciudad||ms.nombre):''}. Te reconozco como ${quien}.`)+evT+'\n¿Qué quieres hacer?',lista27('Ver opciones',secs))}

// ---------- intención del texto libre (solo del dominio) ----------
// PRODUCCIÓN: aquí se llama a Claude Haiku (modelo rápido, instrucciones en caché) como CLASIFICADOR con salida JSON cerrada:
//  {"intent": uno de INT27, "args": {...}} y temperatura 0. Guardas: lista blanca de intenciones por rol, sin herramientas
//  de propósito general, sin datos de otras personas, máx. 300 caracteres de entrada, y si no es del dominio → 'fuera'
//  (política de Meta desde el 15 ene 2026: nada de chatbots de propósito general). Este emparejador por palabras
//  (sin tildes y tolerante a errores de tipeo, distancia de edición ≤1/2) es el respaldo sin red y el del prototipo.
const INT27=[
 ['menu',['hola','menu','buenas','buenos dias','buenas tardes','buenas noches','inicio','opciones','ayuda','que puedo hacer']],
 ['cancelar',['cancelar','cancela','salir','olvidalo','dejalo asi']],
 ['faltan',['que me falta','me falta','mis tareas','pendientes','que tengo pendiente','que debo hacer']],
 ['listo',['listo','ya termine','ya esta','marcar tarea','termine','tarea lista','ya quedo','ya lo hice','hecho']],
 ['evid',['enviar foto','mandar foto','evidencia','prueba de la tarea','subir foto','adjuntar foto']],
 ['ayuda',['necesito ayuda','hablar con alguien','hablar con una persona','escalar','ayudenme','tengo un problema']],
 ['noPuedo',['no puedo','no alcanzo','no voy a poder','me toca cancelar']],
 ['estado',['como vamos','como va','estado del comite','avance','como esta el comite']],
 ['semaforo',['semaforo','semaforo de comites','como van los comites']],
 ['crear',['crear evento','nuevo evento','evento nuevo','programar evento','armar evento','crear un evento']],
 ['venta',['registrar venta','vender entrada','venta','vendi','vendimos una','vender boleta']],
 ['gasto',['registrar gasto','gasto','factura','pague','recibo de pago','comprobante']],
 ['caja',['cerrar caja','cierre de caja','arqueo','contar la plata','cuadre de caja']],
 ['gastosOk',['aprobar gastos','gastos pendientes','gastos por aprobar']],
 ['presupuesto',['aprobar presupuesto','presupuesto']],
 ['checkin',['validar entrada','validar boleta','check in','checkin','codigo de la boleta','escanear','registro en puerta','validar']],
 ['asistencia',['asistencia','cuantos llegaron','cuantos han entrado','aforo','cuantos entraron']],
 ['flyer',['flyer','afiche','aprobar flyer','ver flyer','pieza grafica']],
 ['compartir',['compartir flyer','compartir','difundir','reenviar flyer']],
 ['orador',['orador','confirmar orador','conferencista','speaker']],
 ['cambiarOrador',['cambiar orador','cambio de orador','otro orador']],
 ['calificar',['calificar orador','calificar','evaluar orador','evaluar','calificacion']],
 ['informe',['informe','reporte','como nos fue','resultado del evento']],
 ['delegado',['asignar delegado','delegado de la semana','cambiar delegado']],
 ['perseguir',['perseguir','recordatorio','atrasadas','atrasados','vencidas','recordarle']],
 ['aprobar',['aprobar listas','aprobar tareas','por aprobar']],
 ['ventas',['ventas','cuanto vendimos','recaudo','como van las ventas','cuantas boletas']],
 ['itinerario',['itinerario','agenda','a que hora','hotel','vuelo','recogida']],
 ['pedidos',['que necesitan','que me piden','pedidos','que necesitan de mi','que les envio']],
 ['material',['te envio','aqui va','adjunto','material','diapositivas','presentacion']],
 ['camino',['en camino','voy saliendo','ya salgo','voy para alla']],
 ['llegue',['llegue','ya estoy aqui','ya llegue','estoy en el lugar']],
 ['confirmo',['confirmo','si acepto','alla estare','cuenten conmigo','acepto','si voy']],
 ['eventos',['cambiar de evento','otro evento','mis eventos']],
 ['gracias',['gracias','muchas gracias','ok','perfecto','vale','listo gracias','con gusto']],
 ['datos',['telefono de','celular de','numero de','correo de','cedula de','donde vive']]];
// sesgo por rol: la misma palabra significa cosas distintas según quién escribe
const BIAS27={venta:{fin:2},checkin:{log:3},gasto:{},caja:{fin:2},flyer:{com:2},orador:{ora:2,o:-9},material:{o:3},pedidos:{o:3},confirmo:{o:4},llegue:{o:3},camino:{o:3},itinerario:{o:2},noPuedo:{o:1}};
function int27(txt,Q){const n=f27(txt).replace(/[:\/\-.,]/g,' ').replace(/\s+/g,' ').trim();const tk=n.split(' ').filter(Boolean);if(!tk.length)return{k:'fuera'};
 let best={k:'fuera',s:0};
 for(const [k,fr] of INT27)for(const f of fr){const ws=f.split(' ');const used=new Set();let ok=true,s=0;
  for(const w of ws){const i=tk.findIndex((t,j)=>!used.has(j)&&(w.length<=3?t===w:wm27(t,w)));if(i<0){ok=false;break}used.add(i);s+=w.length+(tk[i]===w?1:0)}
  if(!ok)continue;const b=BIAS27[k]||{};s+=(Q&&Q.com===COM_FIN?b.fin||0:0)+(Q&&Q.com===COM_LOG?b.log||0:0)+(Q&&Q.com===COM_COM?b.com||0:0)+(Q&&Q.com===COM_ORA?b.ora||0:0)+(Q&&Q.k==='o'?b.o||0:0);
  if(s>best.s)best={k,s}}
 // «gracias» solo cuando es casi todo el mensaje
 if(best.k==='gracias'&&tk.length>4)return{k:'fuera'};return best}

// ---------- permisos: qué puede hacer cada rol por chat (lo mismo que en el portal) ----------
function perm27(Q,k){const c=Q.com;const lid=Q.rol==='capmesa';const cap=Q.rol==='capcom';const o=Q.k==='o';
 const oraK=['confirmo','pedidos','material','itinerario','camino','llegue','humano','noPuedo','menu','eventos','gracias','cancelar','datos'];
 if(o)return oraK.includes(k)?'':'Por aquí te ayudo con tu participación como orador: confirmar, lo que te piden, tu itinerario y avisar cuando llegas.';
 if(['confirmo','pedidos','material','camino','llegue','itinerario'].includes(k)&&!(k==='itinerario'&&(c==='Atención al orador'||c===COM_ORA||lid)))return 'Eso es del chat del orador. Escribe *menú* para ver lo tuyo.';
 const solo={crear:['capmesa'],semaforo:['capmesa'],informe:['capmesa'],delegado:['capcom'],estado:['capcom'],aprobar:['capmesa','capcom'],perseguir:['capmesa','capcom']};
 if(solo[k]&&!solo[k].includes(Q.rol))return({crear:'Crear eventos lo hace el capitán de mesa.',semaforo:'El semáforo de todos los comités lo ve el capitán de mesa. Escribe *¿cómo vamos?* si eres capitán de comité.',informe:'El informe del evento lo recibe el capitán de mesa.',delegado:'El delegado de la semana lo asigna el capitán del comité.',estado:'El estado del comité lo lleva su capitán. Escribe *¿qué me falta?* para ver lo tuyo.',aprobar:'Aprobar tareas lo hacen el capitán de comité y el capitán de mesa.',perseguir:'Perseguir tareas atrasadas lo hacen el capitán de comité y el capitán de mesa.'})[k];
 if(['venta','caja','gastosOk','presupuesto'].includes(k)&&c!==COM_FIN)return 'Eso lo hace el comité de Finanzas. Escribe *menú* para ver lo tuyo.';
 if(k==='ventas'&&c!==COM_FIN&&!lid)return 'Las ventas las lleva Finanzas y las ve el capitán de mesa.';
 if(['checkin','asistencia'].includes(k)&&c!==COM_LOG&&!lid)return 'Validar entradas lo hace Logística en la puerta.';
 if(['flyer','compartir'].includes(k)&&c!==COM_COM&&!lid)return 'El flyer lo maneja Comunicaciones.';
 if(['orador','cambiarOrador'].includes(k)&&c!==COM_ORA&&!lid)return 'El orador lo maneja el comité de Oradores.';
 if(k==='calificar'&&!(lid||(cap&&c===COM_ORA)))return 'Calificar al orador lo hace el capitán de Oradores o el capitán de mesa.';
 if(['faltan','listo','evid'].includes(k)&&lid)return 'Como capitán de mesa no tienes tareas propias: usa *semáforo*, *aprobar listas* o *perseguir atrasadas*.';
 if(k==='gasto'&&lid)return 'Los gastos los registra cada comité con su comprobante.';
 return ''}

// ---------- tareas ----------
const tEv27=e=>S.tareas.filter(t=>t.eventoId===e.id);
function misT27(Q){const e=Q.e;if(!e||Q.k==='o')return[];const c=Q.com;
 return tEv27(e).filter(t=>t.estado==='pendiente'&&(Q.rol==='capcom'?t.comite===c:t.comite===c&&encargados(e,c).some(x=>x.id===Q.p.id))).sort((a,b)=>a.vence<b.vence?-1:1)}
const filaT27=t=>({id:'t:'+t.id,t:t.titulo,d:`${t.comite} · vence ${fdate(t.vence)}${t.vence<today()?' · VENCIDA':''}`});
async function listo27(Q,t){const e=S.eventos.find(x=>x.id===t.eventoId);if(t.estado!=='pendiente')return `«${t.titulo}» ya estaba ${t.estado==='hecho'?'hecha':'marcada como lista'}.`;
 if(t.titulo===FLY_TASK&&e&&!oradorOK(e))return `Todavía no hay orador confirmado: «${t.titulo}» se marca cuando confirme.`;
 const s2=esLider(Q.p)?'hecho':'revision';const por=Q.nombre+' (WhatsApp)';await upd('tareas',t.id,{estado:s2,cambio:waNow().toISOString(),por});syncOrador(S.tareas.find(x=>x.id===t.id)||t,s2,Q.nombre);
 log27(Q,e,s2==='hecho'?'Tarea hecha':'Tarea lista para aprobar',t.titulo);
 const cp=e&&capEv(e);return s2==='hecho'?`✅ Listo: «${t.titulo}» quedó *hecha*. Ya se ve en el portal.`:`✅ Marqué «${t.titulo}» como lista. ${cp?nom27(cp.nombre)+' (o tu coordinador) la aprueba':'El capitán la aprueba'}; ya aparece en el portal.`}
async function aprobarT27(Q,ts){let n=0;for(const t of ts){if(t.titulo===FLY_TASK&&!oradorOK(S.eventos.find(x=>x.id===t.eventoId)))continue;await upd('tareas',t.id,{estado:'hecho',cambio:waNow().toISOString(),por:Q.nombre+' (WhatsApp)'});syncOrador(t,'hecho',Q.nombre);n++}if(n)log27(Q,Q.e,'Aprobó tareas',pl(n,'tarea','tareas'));return n}

// ---------- flujos guiados ----------
const FL27={};
const sin27=Q=>out27(Q,'No tienes un evento activo para esto. Escribe *menú*.');
const fin27=Q=>{Q.ses.flow=null;Q.ses.paso='';Q.ses.d={}};
const set27=(Q,flow,paso,d)=>{Q.ses.flow=flow;Q.ses.paso=paso;if(d)Q.ses.d=d};

// ===== Capitán de mesa: crear evento en pasos =====
const TIP27={'seminario':'Seminario de inducción','super-sabado':'Súper Sábado','super-meeting':'Super Meeting','panel-salud':'Charla de bienestar','master-class':'Master class','coffee':'Coffee grupal','academia':'Academia de liderazgo','basicos':'Básicos','open':'Open'};
FL27.crear={ini(Q){const ms=Q.ms;set27(Q,'crear','tipo',{});const ts=rapTipos26(ms).slice(0,LIM27.filas);
  return out27(Q,'Vamos a crear el evento. Son 5 pasos cortos y al final lo mandas a Finanzas.\n\n*1 de 5 · ¿Qué evento es?*',lista27('Elegir tipo',[{t:'Tipo de evento',filas:ts.map(t=>({id:'tipo:'+t,t:TIP27[t]||CATALOGO[t].n,d:(SEMANAL22.includes(t)?'Semanal · ':'')+(EMPRESA.includes(t)?'Lo organiza Gano Excel':'Lo produce la mesa')}))}]))},
 pregFecha(Q){const d=Q.ses.d;const ms=Q.ms;const f=rapFecha26(ms,d.tipo);d.sug=f;Q.ses.paso='fecha';
  return out27(Q,`*2 de 5 · ¿Qué día?* Escribe la fecha (ej.: *15/01* o *15 de enero*) o toca la sugerida.${MIN_DIAS[d.tipo]?`\nUn ${TIP27[d.tipo]||CATALOGO[d.tipo].n} necesita al menos ${MIN_DIAS[d.tipo]} días de preparación.`:''}`,bts27(['f:'+f,fch27(f)],['f:'+addDays(f,7),fch27(addDays(f,7))],['f:otra','Otra fecha']))},
 pregHora(Q){const d=Q.ses.d;const b=rapUlt26(Q.ms,d.tipo);const h0=b?.horaInicio||'18:00';const h1=h0==='19:00'?'18:00':'19:00';Q.ses.paso='hora';
  return out27(Q,'*3 de 5 · ¿A qué hora empieza?* Escribe la hora con a. m. o p. m. (ej.: *7 pm* o *7:30 p. m.*).',bts27(['h:'+h0,h12(h0)],['h:'+h1,h12(h1)],['h:otra','Otra hora']))},
 pregLugar(Q){const d=Q.ses.d;const ms=Q.ms;const b=rapUlt26(ms,d.tipo);Q.ses.paso='lugar';
  const L=S.lugares.filter(v=>v.tipo!=='Virtual'&&lgNorm(v.ciudad)===lgNorm(ms.ciudad)).sort((a,c)=>(c.id===b?.lugarId)-(a.id===b?.lugarId)||String(a.nombre).localeCompare(c.nombre)).slice(0,8);
  const F=L.map(v=>({id:'lug:l:'+v.id,t:v.nombre,d:jn(v.id===b?.lugarId?'El de la última vez':'',v.direccion,v.capacidad?num(+v.capacidad)+' personas':'')}));
  if(b&&b.lugar&&!L.some(v=>v.id===b.lugarId))F.unshift({id:'lug:ult',t:b.lugar,d:'El de la última vez'});F.push({id:'lug:otro',t:'Otro lugar',d:'Escribes el nombre y la capacidad'});
  return out27(Q,`*4 de 5 · ¿Dónde es?* Estos son los lugares del directorio de ${ms.ciudad}.`,lista27('Elegir lugar',[{t:'Lugares',filas:F.slice(0,LIM27.filas)}]))},
 pregOrador(Q){const d=Q.ses.d;Q.ses.paso='orador';const L=bancoOrd({tipo:d.tipo,mesaId:Q.ms.id}).slice(0,9);
  return out27(Q,'*5 de 5 · ¿Quién habla?* Elige del banco de líderes (primero los de nivel recomendado para este evento) o escribe el nombre.',lista27('Elegir orador',[{t:'Banco de líderes',filas:L.map(({o})=>({id:'ora:'+o.id,t:sinRango27(oraNombre(o)),d:jn(o.rango,o.ciudad,'Nivel '+nivelDe(o).k)})).concat([{id:'ora:otro',t:'Escribir otro nombre',d:'Si no está en la lista'}])}]))},
 resumen(Q){const d=Q.ses.d;Q.ses.paso='confirmar';const e=this.armar(Q);const fal=fichaFalta(e);d.e=e;
  return out27(Q,`Así queda:\n• *${e.nombre}*\n• ${fch27(e.fecha)} · ${h12(e.horaInicio)} (apertura ${h12(e.horaApertura)})\n• ${e.lugar||'Lugar por definir'}${e.capacidad?' · '+num(+e.capacidad)+' personas':''}\n• Orador: ${e.orador}\n• Entrada: ${e.modo==='gratis'?'gratis':e.precio?monE(e.precio,e.moneda)+(e.modo==='2x1'?' (2x1)':''):'por definir'}${+e.meta?' · meta '+e.meta+' personas':''}\n• Presupuesto: ${e.presupuesto?.listo?monE(presTotal(e),e.moneda):'por definir'}\n• ${rapUlt26(Q.ms,e.tipo)?'Comités y capitán del evento se copian del último '+(TIP27[e.tipo]||'evento')+'.':'Comités: los 7 · capitán del evento: tú.'}${fal.length?`\n⚠️ Falta: ${fal.join(', ')}. Se guarda como borrador y lo completas en el portal.`:''}\n\n¿Lo envío a Finanzas para aprobar el presupuesto?`,
   bts27(['c:enviar',fal.length?'Guardar borrador':'Enviar a Finanzas'],['c:cambiar','Cambiar algo'],['c:cancelar','Cancelar']))},
 armar(Q){const d=Q.ses.d;const ms=Q.ms;R26.ms=ms.id;R26.id=d.id=d.id||(isDemo(ms.id)?'demo-':'')+uid();R26.e={tipo:d.tipo,fecha:d.fecha,horaInicio:d.hora,horaApertura:'',lugarK:d.lugarK,lugar:d.lugar||'',capacidad:d.capacidad||'',orador:d.orador};
  const e=rapEv26(ms);e.capitanEv=Q.p.id;if(d.oradorId){e.oradorId=d.oradorId}
  if(d.modo){e.modo=d.modo;if(d.modo==='gratis')e.precio=0}if(d.precio)e.precio=d.precio;if(d.meta)e.meta=d.meta;
  if(d.pres){const items={};for(const [k] of PRES_ITEMS)items[k]=Math.round(+d.pres[k]||0);e.presupuesto={items,listo:true,total:PRES_ITEMS.reduce((a,[k])=>a+items[k],0),nota:d.presNota||'Por WhatsApp'}}
  return e},
 ref(Q){const ms=Q.ms;const mon=mon26(ms);const r=lgRefs({ciudad:ms.ciudad,mon});if(!r||!r.n)return null;const it={};for(const [k] of PRES_ITEMS)it[k]=r.rub[k]?.avg?Math.round(r.rub[k].avg/1000)*1000:0;const t=PRES_ITEMS.reduce((a,[k])=>a+it[k],0);return t?{it,t,mon}:null},
 // lo que la ficha necesita y no se pudo copiar de un evento anterior se pregunta aquí (modo, precio, meta, presupuesto)
 siguiente(Q){const d=Q.ses.d;const e=this.armar(Q);const fal=fichaFalta(e);const mon=mon26(Q.ms);
  if(fal.includes('modo de boletería')){Q.ses.paso='modo';return out27(Q,'Este tipo de evento es nuevo en la mesa. ¿Cómo es la entrada?',bts27(['md:valor','Con valor'],['md:gratis','Gratis'],['md:2x1','Promoción 2x1']))}
  if(fal.includes('precio')){Q.ses.paso='precio';return out27(Q,`¿Cuánto vale la entrada? Escribe el valor en ${MON26[mon]||mon} (ej.: *40.000*).`)}
  if(fal.includes('meta de asistentes')){const m=Math.round((+e.capacidad||100)*.8);Q.ses.paso='meta';return out27(Q,'¿Cuál es la meta de asistentes?',bts27(['mt:'+m,m+' personas'],['mt:'+Math.round(m*.6),Math.round(m*.6)+' personas']))}
  if(fal.includes('presupuesto')){const r=this.ref(Q);Q.ses.paso='pres';return out27(Q,`¿Cuál es el presupuesto total del evento? Escribe el valor en ${MON26[mon]||mon}.${r?`
Referencia de ${Q.ms.ciudad} (promedio por rubro de los eventos cerrados): *${monE(r.t,mon)}*.`:''}`,r?bts27(['pr:ref','Usar referencia']):null)}
  return this.resumen(Q)},
 async enviar(Q){const d=Q.ses.d;const ms=Q.ms;const e=this.armar(Q);const fal=fichaFalta(e);const id=d.id;
  e.fichaPaso=WZ.length-1;e.entradas=wzEntradas(e);e.cupo=e.modo==='cupos'?(+e.cupos||0):(+e.capacidad||+e.meta||0);e.tz=tzLabel(ms);e.actualizado=new Date().toISOString();e.creadoPor={por:Q.nombre,porId:Q.p.id,via:'WhatsApp',cuando:waNow().toISOString()};
  if(!fal.length)e.envioFinanzas={por:Q.nombre,porId:Q.p.id,cuando:new Date().toISOString()};const o=Object.assign({},e);delete o.id;await put('eventos',id,o);mix();
  const ev=S.eventos.find(x=>x.id===id);fin27(Q);Q.ses.evId=id;Q.e=ev;log27(Q,ev,fal.length?'Creó un borrador':'Creó el evento y lo envió a Finanzas',e.nombre);
  const fz=aprobadores(ms.id).find(p=>p.comite==='Finanzas'&&p.id!==Q.p.id);waSync();
  return out27(Q,fal.length?`Guardé «${e.nombre}» como *borrador* en el portal. Falta: ${fal.join(', ')}. Complétalo en la ficha y lo envías a Finanzas.`:`✅ Listo. «${e.nombre}» ya está en el portal y se envió a Finanzas${fz?' ('+fz.nombre+')':''} para aprobar el presupuesto. Te escribo cuando lo aprueben y se lancen las tareas a los comités.`,bts27(['go:semaforo','Ver semáforo'],['menu','Menú']))},
 async paso(Q,inp){const d=Q.ses.d;const p=Q.ses.paso;const id=inp.id||'';const tx=inp.txt||'';const hoy=hoyTz27(Q.ms);
  if(p==='tipo'){let t=id.startsWith('tipo:')?id.slice(5):'';if(!t&&tx){const n=f27(tx);t=(WA_TIPOS.find(([w])=>n.includes(w))||[])[1]||Object.keys(TIP27).find(k=>wm27(n,f27(TIP27[k]))||f27(TIP27[k]).split(' ').some(w=>w.length>4&&n.split(' ').some(x=>wm27(x,w))))||''}
   if(!t||!CATALOGO[t])return out27(Q,'No reconocí el tipo. Elige uno de la lista.');d.tipo=t;return d.vuelve?this.resumen(Q):this.pregFecha(Q)}
  if(p==='fecha'){let f=id.startsWith('f:')&&id!=='f:otra'?id.slice(2):'';if(id==='f:otra')return out27(Q,'Escribe la fecha, por ejemplo *15/01* o *15 de enero*.');
   if(!f&&tx)f=fecha27(tx,hoy);if(!f)return out27(Q,'No entendí la fecha. Escríbela así: *15/01* o *15 de enero*.');if(f<hoy)return out27(Q,'Esa fecha ya pasó. Escribe otra.');
   d.fecha=f;const md=MIN_DIAS[d.tipo]||0;const pre=md&&diff(f,hoy)<md?`⚠️ Faltan ${pl(diff(f,hoy),'día','días')}: el checklist pide ${md}. Las fechas de las tareas se comprimen.\n`:'';
   if(d.vuelve)return this.resumen(Q);if(pre)out27(Q,pre.trim());return this.pregHora(Q)}
  if(p==='hora'||p==='ampm'){let h=id.startsWith('h:')&&id!=='h:otra'?id.slice(2):'';if(id==='h:otra')return out27(Q,'Escribe la hora con a. m. o p. m., por ejemplo *7 pm*.');
   if(!h&&tx){const r=hora27(tx);if(!r)return out27(Q,'No entendí la hora. Escríbela así: *7 pm* o *19:00*.');if(r.amb){Q.ses.paso='ampm';const a=pad(r.H===12?0:r.H)+':'+pad(r.M),b=pad(r.H===12?12:r.H+12)+':'+pad(r.M);return out27(Q,`¿${r.H}:${pad(r.M)} de la mañana o de la noche?`,bts27(['h:'+a,h12(a)],['h:'+b,h12(b)]))}h=r.hm}
   if(!h)return out27(Q,'Elige la hora o escríbela con a. m. o p. m.');d.hora=h;return d.vuelve?this.resumen(Q):this.pregLugar(Q)}
  if(p==='lugar'){let k=id.startsWith('lug:')?id.slice(4):'';if(!k&&tx){const n=f27(tx);const v=S.lugares.find(l=>l.tipo!=='Virtual'&&lgNorm(l.ciudad)===lgNorm(Q.ms.ciudad)&&(f27(l.nombre).includes(n)||n.includes(f27(l.nombre))));if(v)k='l:'+v.id;else{d.lugar=tx.trim().slice(0,80);d.lugarK='otro';Q.ses.paso='capacidad';return out27(Q,`¿Cuántas personas caben en «${d.lugar}»? Escribe solo el número.`)}}
   if(k==='otro'){Q.ses.paso='lugarNom';return out27(Q,'Escribe el nombre del lugar (ej.: *Hotel Dann, salón Rubí*).')}
   if(!k)return out27(Q,'Elige el lugar de la lista.');d.lugarK=k;return d.vuelve?this.resumen(Q):this.pregOrador(Q)}
  if(p==='lugarNom'){if(!tx.trim())return out27(Q,'Escribe el nombre del lugar.');d.lugar=tx.trim().slice(0,80);d.lugarK='otro';Q.ses.paso='capacidad';return out27(Q,`¿Cuántas personas caben en «${d.lugar}»? Escribe solo el número.`)}
  if(p==='capacidad'){const v=plata27(tx);if(!(v>0))return out27(Q,'Escribe la capacidad como número, por ejemplo *150*.');d.capacidad=String(v);return d.vuelve?this.resumen(Q):this.pregOrador(Q)}
  if(p==='orador'){if(id==='ora:otro'){Q.ses.paso='oradorNom';return out27(Q,'Escribe el nombre del orador.')}
   let o=id.startsWith('ora:')?S.oradores.find(x=>x.id===id.slice(4)):null;if(!o&&tx){o=oraPorNombre(tx);if(!o){d.orador=tx.trim().slice(0,80);d.oradorId='';return d.vuelve?this.resumen(Q):this.siguiente(Q)}}
   if(!o)return out27(Q,'Elige el orador de la lista o escribe el nombre.');d.orador=oraNombre(o);d.oradorId=o.id;return d.vuelve?this.resumen(Q):this.siguiente(Q)}
  if(p==='oradorNom'){if(!tx.trim())return out27(Q,'Escribe el nombre del orador.');const o=oraPorNombre(tx);d.orador=o?oraNombre(o):tx.trim().slice(0,80);d.oradorId=o?.id||'';return d.vuelve?this.resumen(Q):this.siguiente(Q)}
  if(p==='modo'){const m=id.startsWith('md:')?id.slice(3):/grat/.test(f27(tx))?'gratis':/2x1|dos por uno/.test(f27(tx))?'2x1':/valor|pag|precio/.test(f27(tx))?'valor':'';if(!m)return out27(Q,'Toca una opción.');d.modo=m;return this.siguiente(Q)}
  if(p==='precio'){const v=plata27(tx);if(!(v>0))return out27(Q,'Escribe el precio como número, por ejemplo *40.000*.');d.precio=v;return this.siguiente(Q)}
  if(p==='meta'){const v=id.startsWith('mt:')?+id.slice(3):plata27(tx);if(!(v>0))return out27(Q,'Escribe la meta como número.');d.meta=v;return this.siguiente(Q)}
  if(p==='pres'){if(id==='pr:ref'){const r=this.ref(Q);if(r){d.pres=r.it;d.presNota='Referencia del promedio de '+Q.ms.ciudad+' (por WhatsApp)';return this.siguiente(Q)}}
   const v=plata27(tx);if(!(v>0))return out27(Q,'Escribe el total como número, por ejemplo *7.300.000* o *7,3 millones*.');const r=this.ref(Q);
   if(r){const k=v/r.t;d.pres={};for(const [x] of PRES_ITEMS)d.pres[x]=Math.round(r.it[x]*k/1000)*1000;const dd=v-PRES_ITEMS.reduce((a,[x])=>a+d.pres[x],0);d.pres.otros=(d.pres.otros||0)+dd}else d.pres={otros:v};
   d.presNota='Total escrito por WhatsApp; repartido como el promedio de la ciudad. Finanzas lo revisa.';return this.siguiente(Q)}
  if(p==='confirmar'){if(id==='c:enviar'||/^(si|enviar|dale|ok|listo)/.test(f27(tx)))return this.enviar(Q);if(id==='c:cancelar'){fin27(Q);return out27(Q,'Listo, no creé nada.',bts27(['menu','Menú']))}
   if(id==='c:cambiar'){Q.ses.paso='cambiar';return out27(Q,'¿Qué quieres cambiar?',lista27('Elegir',[{t:'Cambiar',filas:[['tipo','Tipo de evento'],['fecha','Fecha'],['hora','Hora'],['lugar','Lugar'],['orador','Orador']].map(([k,t])=>({id:'cb:'+k,t,d:''}))}]))}
   return out27(Q,'Toca *Enviar a Finanzas*, *Cambiar algo* o *Cancelar*.')}
  if(p==='cambiar'){const k=id.startsWith('cb:')?id.slice(3):'';d.vuelve=true;if(k==='tipo'){Q.ses.paso='tipo';return out27(Q,'Escribe el tipo de evento (ej.: *Academia*, *Super Meeting*).')}
   if(k==='fecha')return this.pregFecha(Q);if(k==='hora')return this.pregHora(Q);if(k==='lugar')return this.pregLugar(Q);if(k==='orador')return this.pregOrador(Q);return this.resumen(Q)}
  return false}};

// ===== Tareas: ¿qué me falta?, marcar lista, evidencia =====
FL27.faltan={ini(Q){const ts=misT27(Q);fin27(Q);if(!Q.e)return sin27(Q);
  if(!ts.length){const rv=tEv27(Q.e).filter(t=>t.estado==='revision'&&t.comite===Q.com).length;return out27(Q,`No tienes tareas pendientes en «${Q.e.nombre}». ¡Vas al día! 🙌${rv?`\n${pl(rv,'tarea espera','tareas esperan')} aprobación.`:''}`,bts27(['menu','Menú']))}
  return out27(Q,`Tienes ${pl(ts.length,'tarea pendiente','tareas pendientes')} en «${Q.e.nombre}»:\n`+ts.slice(0,8).map(t=>`• ${t.titulo} · vence ${fdate(t.vence)}${t.vence<today()?' · *VENCIDA*':''}`).join('\n')+(ts.length>8?`\n…y ${ts.length-8} más.`:''),bts27(['go:listo','Marcar una lista'],['go:evid','Enviar foto'],['menu','Menú']))}};
FL27.listo={ini(Q,arg){if(!Q.e)return sin27(Q);const ts=misT27(Q);
  if(arg&&arg.words&&arg.words.length){const sc=ts.map(t=>({t,s:arg.words.filter(w=>f27(t.titulo).split(' ').some(x=>wm27(w,x)||x===w)).length}));const mx=Math.max(0,...sc.map(x=>x.s));if(mx){const c=sc.filter(x=>x.s===mx).map(x=>x.t);if(c.length===1){fin27(Q);return listo27(Q,c[0]).then(r=>out27(Q,r,bts27(['go:listo','Otra tarea'],['ad:'+c[0].id,'Adjuntar foto'],['menu','Menú'])))}}}
  if(!ts.length){fin27(Q);return out27(Q,'No tienes tareas pendientes. ¡Vas al día! 🙌',bts27(['menu','Menú']))}
  set27(Q,'listo','elegir',{});return out27(Q,'¿Cuál dejaste lista?',lista27('Elegir tarea',[{t:'Pendientes',filas:ts.slice(0,LIM27.filas).map(filaT27)}]))},
 async paso(Q,inp){const id=inp.id||'';if(!id.startsWith('t:'))return false;const t=S.tareas.find(x=>x.id===id.slice(2));if(!t)return out27(Q,'No encontré esa tarea.');fin27(Q);const r=await listo27(Q,t);
  return out27(Q,r,bts27(['go:listo','Otra tarea'],['ad:'+t.id,'Adjuntar foto'],['menu','Menú']))}};
FL27.evid={ini(Q,arg){if(!Q.e)return sin27(Q);const ts=misT27(Q).concat(tEv27(Q.e).filter(t=>t.comite===Q.com&&t.estado!=='pendiente').slice(-3));
  if(arg&&arg.tarea){set27(Q,'evid','foto',{tid:arg.tarea});const t=S.tareas.find(x=>x.id===arg.tarea);return out27(Q,`Envíame la foto de «${t?.titulo||'la tarea'}»: toca 📎 y elige *Foto*.`)}
  if(arg&&arg.adj&&ts.length===1){return this.guardar(Q,ts[0],arg.adj)}
  if(!ts.length)return out27(Q,'No tienes tareas para adjuntar una prueba.',bts27(['menu','Menú']));set27(Q,'evid','elegir',{adj:arg&&arg.adj||null});
  return out27(Q,arg&&arg.adj?'Recibí la foto. ¿De qué tarea es?':'¿De qué tarea es la foto?',lista27('Elegir tarea',[{t:'Tareas',filas:ts.slice(0,LIM27.filas).map(filaT27)}]))},
 async guardar(Q,t,adj){const ev=(t.evidencias||[]).concat([{src:adj.src,nombre:adj.nombre||'foto.jpg',porId:Q.p.id,por:Q.nombre,cuando:waNow().toISOString(),via:'WhatsApp'}]).slice(-6);
  await upd('tareas',t.id,{evidencias:ev});fin27(Q);log27(Q,S.eventos.find(x=>x.id===t.eventoId),'Envió foto de prueba',t.titulo);
  const pend=S.tareas.find(x=>x.id===t.id)?.estado==='pendiente';Q.ses.d={tid:t.id};
  return out27(Q,`📎 Guardé la foto en «${t.titulo}». Ya se ve en el portal, en la tarea.${pend?'\n¿La marco como lista?':''}`,pend?bts27(['lt:'+t.id,'Sí, márcala lista'],['menu','Todavía no']):bts27(['menu','Menú']))},
 async paso(Q,inp){const d=Q.ses.d;if(Q.ses.paso==='elegir'&&inp.id&&inp.id.startsWith('t:')){const t=S.tareas.find(x=>x.id===inp.id.slice(2));if(!t)return out27(Q,'No encontré esa tarea.');if(d.adj)return this.guardar(Q,t,d.adj);set27(Q,'evid','foto',{tid:t.id});return out27(Q,`Envíame la foto de «${t.titulo}»: toca 📎 y elige *Foto*.`)}
  if(Q.ses.paso==='foto'){if(inp.adj){const t=S.tareas.find(x=>x.id===d.tid);if(t)return this.guardar(Q,t,inp.adj)}return out27(Q,'Toca 📎 y elige *Foto* para enviarla.')}
  return false}};
FL27.ayuda={ini(Q){set27(Q,'ayuda','texto',{});return out27(Q,`Cuéntame en un mensaje qué pasa y se lo paso a ${Q.rol==='capcom'?'el capitán del evento':'tu coordinador'}.`)},
 paso(Q,inp){if(!inp.txt)return false;fin27(Q);const e=Q.e;if(!e)return out27(Q,'Te pongo en contacto con tu coordinador.');
  const co=waHumano(Object.assign(base27(Q),{eventoId:e.id,mesaId:e.mesaId}),Q.nombre,inp.txt,Q.rol==='capcom'?'__capitan':Q.com);log27(Q,e,'Pidió ayuda',inp.txt);
  return out27(Q,co?`Listo. Le escribí a ${co.paraNombre}; te responde pronto por aquí o por su WhatsApp.`:'Listo. Una persona de la mesa te escribe pronto.',bts27(['menu','Menú']))}};
FL27.noPuedo={async ini(Q){const e=Q.e;if(Q.k==='o'){if(!e)return sin27(Q);set27(Q,'noPuedo','conf',{});return out27(Q,`¿Confirmas que *no puedes* estar en «${e.nombre}» (${fch27(e.fecha)})? Le aviso al comité de Oradores para buscar a otra persona.`,bts27(['np:si','Sí, no puedo'],['np:no','Me equivoqué']))}
  if(!e)return sin27(Q);const m0=Object.assign(base27(Q),{eventoId:e.id,mesaId:e.mesaId,para:Q.p.id,paraNombre:Q.nombre,rol:'delegado',comite:Q.com});const r=await waAccion(m0,{k:'noPuedo',t:'No puedo esta semana'});log27(Q,e,'No puede esta semana',Q.com);
  return out27(Q,r.r||'Le aviso a tu coordinador.',bts27(['menu','Menú']))},
 async paso(Q,inp){if(Q.k!=='o')return false;const e=Q.e;fin27(Q);if(inp.id!=='np:si')return out27(Q,'Perfecto, sigues confirmado. 🙌');const sup=e.oradorSuplente;await cambioOrador(e,'Respondió «No puedo» por WhatsApp','Asistente de WhatsApp');log27(Q,e,'El orador no puede asistir','');
  return out27(Q,`Entendido, ${nom27(Q.nombre)}. Gracias por avisar a tiempo. Le avisé al comité de Oradores${sup?' y al suplente':''}.`)}};

// ===== Capitán de comité: estado, delegado, perseguir, aprobar =====
FL27.estado={ini(Q){const e=Q.e;if(!e)return sin27(Q);fin27(Q);const c=Q.com;const s=semaforo(e,c);const ts=tEv27(e).filter(t=>t.comite===c);const hoy=today();
  const late=ts.filter(t=>t.estado==='pendiente'&&t.vence<hoy),rv=ts.filter(t=>t.estado==='revision'),pend=ts.filter(t=>t.estado==='pendiente').sort((a,b)=>a.vence<b.vence?-1:1);const del=delsEv(e,c);
  const ico={v:'🟢',a:'🟡',r:'🔴',n:'⚪',g:'⚪'}[s.k]||'⚪';
  return out27(Q,`${ico} *${c}* en «${e.nombre}»: ${s.l}.\n${s.h} de ${ts.length} hechas · ${rv.length} por aprobar · ${late.length} atrasadas.\nDelegado de la semana: ${del.length?del.map(p=>p.nombre).join(', '):'*sin asignar*'}.${pend.length?'\nLo que sigue:\n'+pend.slice(0,4).map(t=>`• ${t.titulo} · ${fdate(t.vence)}${t.vence<hoy?' · VENCIDA':''}`).join('\n'):''}`,
   bts27(late.length?['go:perseguir','Perseguir atrasadas']:null,rv.length?['go:aprobar',`Aprobar listas (${rv.length})`]:null,['go:delegado',del.length?'Cambiar delegado':'Asignar delegado']))}};
FL27.semaforo={ini(Q){const e=Q.e;if(!e)return sin27(Q);fin27(Q);if(e.estado==='BORRADOR')return out27(Q,`«${e.nombre}» está en borrador${e.envioFinanzas?', esperando que Finanzas apruebe el presupuesto':''}. El semáforo arranca cuando se aprueba.`,bts27(['menu','Menú']));
  const hoy=today();const ic={v:'🟢',a:'🟡',r:'🔴',n:'⚪',g:'⚪'};const L=comitesEv(e).map(c=>{const s=semaforo(e,c);return `${ic[s.k]||'⚪'} ${c}: ${s.l}`});const rv=tEv27(e).filter(t=>t.estado==='revision').length;const k=estadoEv(e).k;
  const late=tEv27(e).filter(t=>t.estado==='pendiente'&&t.vence<hoy).length;
  return out27(Q,`*${e.nombre}* · ${fch27(e.fecha)} · ${k}${diff(e.fecha,hoy)>0?' · faltan '+pl(diff(e.fecha,hoy),'día','días'):''}\n${L.join('\n')}${rv?`\nPor aprobar: ${pl(rv,'tarea','tareas')}.`:''}`,bts27(rv?['go:aprobar',`Aprobar listas (${rv})`]:null,late?['go:perseguir','Perseguir atrasadas']:null,['go:ventas','Ventas']))}};
FL27.delegado={ini(Q){const e=Q.e;if(!e)return sin27(Q);const c=Q.com;const ints=integrantes(e.mesaId,c).filter(p=>p.rol!=='Coordinador de comité');const cur=delsEv(e,c).map(p=>p.id);
  if(!ints.length){fin27(Q);return out27(Q,`${c} no tiene integrantes. Agrégalos en el portal (Equipo).`)}set27(Q,'delegado','elegir',{});
  return out27(Q,`¿Quién es el delegado de ${c} esta semana para «${e.nombre}»? Le llegan las tareas y los recordatorios por WhatsApp.`,lista27('Elegir delegado',[{t:'Integrantes',filas:ints.slice(0,LIM27.filas).map(p=>({id:'dl:'+p.id,t:p.nombre,d:(cur.includes(p.id)?'Delegado actual · ':'')+(p.rango||'')+(p.telefono?' · '+p.telefono:'')}))}]))},
 async paso(Q,inp){if(!inp.id||!inp.id.startsWith('dl:'))return false;const e=Q.e;const m0=Object.assign(base27(Q),{eventoId:e.id,mesaId:e.mesaId,comite:Q.com});fin27(Q);const r=await waAccion(m0,{k:'reemp',arg:inp.id.slice(3)});
  const p=S.personas.find(x=>x.id===inp.id.slice(3));log27(Q,e,'Asignó delegado de la semana',(p?.nombre||'')+' · '+Q.com);return out27(Q,r.r||'Listo.',bts27(['go:estado','Estado del comité'],['menu','Menú']))}};
function late27(Q){const e=Q.e;const hoy=today();return tEv27(e).filter(t=>t.estado==='pendiente'&&t.vence<hoy&&(Q.rol==='capmesa'||t.comite===Q.com)).sort((a,b)=>a.vence<b.vence?-1:1)}
function nudge27(e,t){const d=encargados(e,t.comite)[0];return{d,txt:`Hola, ${nom27(d?.nombre)}. La tarea *${t.titulo}* (${t.comite}) de «${e.nombre}» venció el ${fdate(t.vence)}. ¿Me confirmas hoy si quedó lista? Responde *listo* o *no puedo*.`}}
FL27.perseguir={ini(Q){const e=Q.e;if(!e)return sin27(Q);const L=late27(Q);if(!L.length){fin27(Q);return out27(Q,`Nadie está atrasado en «${e.nombre}». 🙌`,bts27(['menu','Menú']))}
  const g={};for(const t of L){const {d}=nudge27(e,t);if(!d)continue;(g[d.id]=g[d.id]||{d,ts:[]}).ts.push(t)}const G=Object.values(g);set27(Q,'perseguir','conf',{ids:L.map(t=>t.id)});
  const ej=nudge27(e,L[0]).txt;return out27(Q,`«${e.nombre}»: hay ${pl(L.length,'tarea atrasada','tareas atrasadas')} con ${pl(G.length,'responsable','responsables')}:\n${G.map(x=>`• ${x.d.nombre}: ${x.ts.map(t=>t.titulo).join(', ')}`).join('\n')}\n\nLes envío este recordatorio (ya escrito):\n_${ej}_`,bts27(['pg:si','Enviar recordatorio'],['pg:no','Cancelar']))},
 async paso(Q,inp){if(Q.ses.paso!=='conf'||!inp.id)return false;const ids=Q.ses.d.ids||[];fin27(Q);if(inp.id!=='pg:si')return out27(Q,'Listo, no envié nada.');const e=Q.e;let env=0,ret=0;let motivo='';
  for(const id of ids){const t=S.tareas.find(x=>x.id===id);if(!t)continue;const {d,txt}=nudge27(e,t);if(!d)continue;const m=waNuevo(Object.assign({eventoId:e.id,mesaId:e.mesaId},waP(d,d.rol==='Coordinador de comité'?'coordinador':'delegado',t.comite),{clave:'tar27|'+t.id+'|'+hoyTz27(Q.ms),codigo:'TAR-01',tareaId:t.id,texto:txt,botones:[{t:'Listo',k:'tarListo'},{t:'No puedo esta semana',k:'noPuedo'},{t:'¿Qué me falta?',k:'faltan'}]}));
   const mm=m&&S.mensajes.find(x=>x.id===m.id);if(mm&&mm.estado==='programado'){ret++;motivo=mm.retenido||''}else if(m)env++}
  log27(Q,e,'Persiguió tareas atrasadas',pl(ids.length,'tarea','tareas'));mix();
  return out27(Q,`Enviado: ${env}${ret?` · ${ret} programados (${motivo||'reglas del asistente'}; salen a las 7:00 a. m.)`:''}. Cuando marquen *Listo* lo verás en el semáforo.`,bts27(['menu','Menú']))}};
FL27.aprobar={ini(Q){const e=Q.e;if(!e)return sin27(Q);const rv=tEv27(e).filter(t=>t.estado==='revision'&&(Q.rol==='capmesa'||t.comite===Q.com));if(!rv.length){fin27(Q);return out27(Q,'No hay tareas esperando aprobación.',bts27(['menu','Menú']))}
  set27(Q,'aprobar','elegir',{});return out27(Q,`${pl(rv.length,'tarea espera','tareas esperan')} tu aprobación:\n${rv.slice(0,8).map(t=>`• ${t.titulo} (${t.comite}) · ${t.por||''}`).join('\n')}`,bts27(['ap:todas',`Aprobar todas (${rv.length})`],rv.length>1?['ap:una','Una por una']:null,['menu','Menú']))},
 async paso(Q,inp){const e=Q.e;const id=inp.id||'';const rv=tEv27(e).filter(t=>t.estado==='revision'&&(Q.rol==='capmesa'||t.comite===Q.com));
  if(id==='ap:todas'){fin27(Q);const n=await aprobarT27(Q,rv);return out27(Q,`✅ Aprobé ${pl(n,'tarea','tareas')}. El semáforo ya cambió en el portal.`,bts27(['go:'+(Q.rol==='capmesa'?'semaforo':'estado'),'Ver semáforo'],['menu','Menú']))}
  if(id==='ap:una')return out27(Q,'Elige la tarea que apruebas:',lista27('Elegir tarea',[{t:'Por aprobar',filas:rv.slice(0,LIM27.filas).map(filaT27)}]));
  if(id.startsWith('t:')){const t=rv.find(x=>x.id===id.slice(2));if(!t)return out27(Q,'Esa tarea ya no está por aprobar.');await aprobarT27(Q,[t]);const q=rv.length-1;if(!q)fin27(Q);return out27(Q,`✅ Aprobada: «${t.titulo}».${q?` Quedan ${q}.`:''}`,q?bts27(['ap:una','Siguiente'],['ap:todas',`Aprobar todas (${q})`]):bts27(['menu','Menú']))}
  return false}};

// ===== Comunicaciones: flyer (aprobar y compartir) =====
async function flyImg27(e){try{const cv=await Promise.race([flyRender(e,'feed',1),new Promise((_,r)=>setTimeout(()=>r(new Error('lento')),5000))]);const k=360/cv.width;const c=document.createElement('canvas');c.width=360;c.height=Math.round(cv.height*k);c.getContext('2d').drawImage(cv,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.72)}catch(err){return foto27('Flyer · '+cut27(e.nombre,18),fch27(e.fecha)+' · '+(e.lugar||''))}}
const puedeFly27=Q=>Q.rol==='capmesa'||(Q.rol==='capcom'&&Q.com===COM_COM);
FL27.flyer={async ini(Q){const e=Q.e;if(!e)return sin27(Q);fin27(Q);
  if(!e.orador||!oradorOK(e)){return out27(Q,`El flyer de «${e.nombre}» todavía no sale: ${e.orador?nom27(e.orador)+' no ha confirmado':'no hay orador'}. Sin orador confirmado no hay flyer ni publicidad.`,bts27(['fy:avisar','Avisar a Oradores'],['menu','Menú']))}
  const img=await flyImg27(e);const ok=flyAprobado27(e);const ch=flyChecks(e);const v=ch.filter(c=>c[0]==='v'),w=ch.filter(c=>c[0]==='w');
  if(ok){out27(Q,`Flyer de «${e.nombre}» · *aprobado*${publicable(e)?' y a la venta':''}.`,null,{adj:{tipo:'foto',src:img,nombre:'flyer.jpg'}});return out27(Q,'¿Lo compartes?',bts27(['go:compartir','Compartir flyer'],['menu','Menú']))}
  out27(Q,`Flyer de «${e.nombre}» listo para revisar.${v.length?'\n⛔ Falta: '+v.map(c=>c[1]).join(' '):''}${w.length?'\nOjo: '+w.map(c=>c[1]).join(' '):''}`,null,{adj:{tipo:'foto',src:img,nombre:'flyer.jpg'}});
  if(!puedeFly27(Q))return out27(Q,'Lo aprueba el capitán de Comunicaciones. ¿Le pido que lo revise?',bts27(['fy:pedir','Pedir aprobación'],['menu','Menú']));
  set27(Q,'flyer','conf',{});return out27(Q,v.length?'Completa lo que falta en el portal y vuelve a escribir *flyer*.':'¿Lo apruebas? Al aprobarlo queda en la Cartelera y, si lo demás está listo, sale a la venta.',v.length?bts27(['menu','Menú']):bts27(['fy:ok','Aprobar flyer'],['fy:cambio','Pedir cambio'],['menu','Menú']))},
 async paso(Q,inp){const e=Q.e;const id=inp.id||'';
  if(id==='fy:ok'){fin27(Q);if(!puedeFly27(Q))return out27(Q,'El flyer lo aprueba el capitán de Comunicaciones o el capitán de mesa.');const ch=flyChecks(e);if(ch.some(c=>c[0]==='v'))return out27(Q,'Todavía falta algo antes de aprobar: '+ch.filter(c=>c[0]==='v').map(c=>c[1]).join(' '));
   const now=new Date().toISOString();const datos=flyDatos(e);const t=flyTask(e);if(S.flyS&&t)delete S.flyS[t.id];const o={flyerRehacer:false,flyerAprob:{cuando:now,por:Q.nombre+' (WhatsApp)',datos,avisos:ch.map(c=>c[1])}};if(!e.flyerPub)o.flyerPub=datos;
   await upd('eventos',e.id,o);if(t&&t.estado!=='hecho')await upd('tareas',t.id,{estado:'hecho',cambio:now,por:Q.nombre+' (WhatsApp)'});log27(Q,e,'Aprobó el flyer','');mix();waSync();const e2=S.eventos.find(x=>x.id===e.id);
   return out27(Q,`✅ Flyer aprobado. ${publicable(e2)?'«'+e2.nombre+'» ya está en la Cartelera y sale el link de compra a la lista de difusión.':'Queda en la Cartelera; sale a la venta cuando la planeación esté completa ('+(faltaVenta(e2).join(', ')||'tareas de planeación')+').'}`,bts27(['go:compartir','Compartir flyer'],['menu','Menú']))}
  if(id==='fy:cambio'){set27(Q,'flyer','cambio',{});return out27(Q,'Escribe qué hay que cambiar (texto, hora, lugar…). Lo dejo anotado en el flyer y le aviso al equipo.')}
  if(Q.ses.paso==='cambio'&&inp.txt){fin27(Q);await upd('eventos',e.id,{flyerCambio27:{texto:inp.txt.slice(0,300),por:Q.nombre,cuando:waNow().toISOString()}});log27(Q,e,'Pidió cambio al flyer',inp.txt);return out27(Q,'Anotado. El cambio queda en el portal (pestaña Flyer) para quien lo edite.',bts27(['menu','Menú']))}
  if(id==='fy:avisar'||id==='fy:pedir'){fin27(Q);const co=waHumano(Object.assign(base27(Q),{eventoId:e.id,mesaId:e.mesaId}),Q.nombre,id==='fy:avisar'?'¿Ya confirmó el orador? Necesitamos el flyer.':'Por favor revisa y aprueba el flyer.',id==='fy:avisar'?COM_ORA:COM_COM);return out27(Q,co?`Listo, le escribí a ${co.paraNombre}.`:'Listo, le avisé al equipo.',bts27(['menu','Menú']))}
  return false}};
const flyAprobado27=e=>!!e.flyerAprob&&!e.flyerRehacer&&flyerOK(e);
FL27.compartir={async ini(Q){const e=Q.e;if(!e)return sin27(Q);if(!flyAprobado27(e)){fin27(Q);return out27(Q,'Primero hay que aprobar el flyer. Escribe *flyer*.',bts27(['go:flyer','Ver flyer']))}
  const img=await flyImg27(e);set27(Q,'compartir','conf',{});out27(Q,msgFly26(e),null,{adj:{tipo:'foto',src:img,nombre:'flyer.jpg'}});
  return out27(Q,'👆 Mantén presionada la imagen y toca *Reenviar* para mandarla a tus grupos y estados. ¿Ya la compartiste?',bts27(['cp:si','Ya lo compartí'],['menu','Después']))},
 async paso(Q,inp){if(inp.id!=='cp:si')return false;const e=Q.e;fin27(Q);const L=(e.difusion27||[]).concat([{por:Q.nombre,porId:Q.p?.id||'',cuando:waNow().toISOString(),via:'WhatsApp'}]);await upd('eventos',e.id,{difusion27:L});log27(Q,e,'Compartió el flyer','Grupos y estados');
  return out27(Q,`¡Gracias! Quedó registrado: el flyer se ha compartido ${pl(L.length,'vez','veces')} desde WhatsApp.`,bts27(['menu','Menú']))}};

// ===== Oradores: confirmar, cambiar, calificar (A/B/C interno) =====
FL27.orador={ini(Q){const e=Q.e;if(!e)return sin27(Q);const ok=oradorOK(e);const est=ok?'✅ confirmado':e.oradorEstado==='rechazo'?'❌ no puede (falta reemplazo)':e.oraInvitado?'⏳ invitado, sin responder':'sin invitar';
  set27(Q,'orador','conf',{});return out27(Q,`Orador de «${e.nombre}»: *${e.orador||'sin orador'}* · ${est}.${e.oradorSuplente?'\nSuplente: '+e.oradorSuplente+'.':''}${e.cambioOrador&&!e.cambioOrador.resuelto&&e.cambioOrador.nuevo?'\nCambio en curso: '+e.cambioOrador.anterior+' → '+e.cambioOrador.nuevo+'.':''}`,
   ok?bts27(['or:cambiar','Cambiar orador'],['menu','Menú']):bts27(e.orador?['or:si','Ya confirmó']:null,['or:cambiar','Cambiar orador'],['menu','Menú']))},
 async paso(Q,inp){const e=Q.e;const id=inp.id||'';
  if(id==='or:si'){fin27(Q);const ok=await waConfirmaOrador(e,Q.nombre);log27(Q,e,'Confirmó al orador',e.orador);waSync();return out27(Q,ok?`✅ ${e.orador} quedó *confirmado*. Le llega por WhatsApp lo que necesitamos y el contacto de su encargado; Comunicaciones ya puede aprobar el flyer.`:'Ya estaba confirmado.',bts27(['menu','Menú']))}
  if(id==='or:cambiar'){Q.ses.paso='nuevo';const L=bancoOrd(e,e.orador).filter(({o})=>!esOra27(e,o)).slice(0,8);
   return out27(Q,`¿Quién reemplaza a ${e.orador||'el orador'}?${e.oradorSuplente?' El suplente es '+e.oradorSuplente+'.':''}`,lista27('Elegir orador',[{t:'Banco de líderes',filas:(e.oradorSuplente?[{id:'or:sup',t:sinRango27(e.oradorSuplente),d:'Suplente del evento'}]:[]).concat(L.map(({o})=>({id:'or:o:'+o.id,t:sinRango27(oraNombre(o)),d:jn(o.rango,o.ciudad,'Nivel '+nivelDe(o).k)}))).slice(0,LIM27.filas)}]))}
  if(Q.ses.paso==='nuevo'&&(id==='or:sup'||id.startsWith('or:o:'))){Q.ses.d.nuevo=id;Q.ses.paso='motivo';return out27(Q,'¿Por qué el cambio? (una línea; queda en el registro)',bts27(['mt:No puede asistir','No puede asistir'],['mt:Cambio de agenda','Cambio de agenda']))}
  if(Q.ses.paso==='motivo'&&(inp.txt||id.startsWith('mt:'))){const mot=id.startsWith('mt:')?id.slice(3):inp.txt.slice(0,200);const nv=Q.ses.d.nuevo;fin27(Q);
   if(nv.startsWith('or:o:')){const o=S.oradores.find(x=>x.id===nv.slice(5));if(o)await upd('eventos',e.id,{oradorSuplente:oraNombre(o),oradorSuplenteId:o.id})}
   const e1=S.eventos.find(x=>x.id===e.id);await cambioOrador(e1,mot+' (WhatsApp)',Q.nombre);log27(Q,e,'Cambió el orador',mot);waSync();const e2=S.eventos.find(x=>x.id===e.id);
   return out27(Q,`Listo: el nuevo orador es *${e2.orador}*. Le llegó la invitación por WhatsApp (tiene ${VENTANA_CAMBIO_H} horas para responder) y avisé a Comunicaciones y Atención al orador.`,bts27(['menu','Menú']))}
  return false}};
FL27.cambiarOrador={ini(Q){FL27.orador.ini(Q);Q.ses.flow='orador';return FL27.orador.paso(Q,{id:'or:cambiar'})}};
function evPost27(Q){const hoy=today();return Q.e&&Q.e.fecha<=hoy?Q.e:evs27(Q).filter(e=>e.fecha<=hoy&&e.estado!=='BORRADOR').pop()||null}
FL27.calificar={ini(Q){const e=evPost27(Q);if(!e){fin27(Q);return out27(Q,'Se califica al orador después del evento.',bts27(['menu','Menú']))}const o=oraDeEv(e)||oraPorNombre(e.orador);if(!o){fin27(Q);return out27(Q,'Este evento no tiene un orador del banco para calificar.')}
  const ya=S.evaluaciones.find(x=>x.eventoId===e.id&&x.oradorId===o.id);set27(Q,'calificar','nivel',{eid:e.id,oid:o.id});
  return out27(Q,`🔒 *Uso interno*: ${oraNombre(o)} nunca ve esta calificación.\n¿Cómo estuvo en «${e.nombre}»?${ya?'\n(Ya tiene una calificación de este evento; esta se suma.)':''}`,bts27(['nv:A','A · Excelente'],['nv:B','B · Bien'],['nv:C','C · Por mejorar']))},
 async paso(Q,inp){const d=Q.ses.d;const id=inp.id||'';
  if(Q.ses.paso==='nivel'){const k=id.startsWith('nv:')?id.slice(3):(/^\s*([abc])\b/i.exec(inp.txt||'')||[])[1];if(!k)return out27(Q,'Toca A, B o C.');d.k=k.toUpperCase();Q.ses.paso='nota';return out27(Q,'¿Una nota privada? (qué funcionó, qué no). O toca *Sin nota*.',bts27(['nt:','Sin nota']))}
  if(Q.ses.paso==='nota'){const nota=id==='nt:'?'':(inp.txt||'').slice(0,600);const e=S.eventos.find(x=>x.id===d.eid);const o=S.oradores.find(x=>x.id===d.oid);fin27(Q);
   const v={A:5,B:4,C:3}[d.k];const c={};for(const [k] of CRITERIOS)c[k]=v;await put('evaluaciones',(isDemo(e.mesaId)?'demo-':'')+uid(),Object.assign({oradorId:o.id,eventoId:e.id,mesaId:e.mesaId,por:Q.nombre,porId:Q.p.id,cuando:waNow().toISOString(),nota,via:'WhatsApp',nivelChat:d.k},c));mix();
   log27(Q,e,'Calificó al orador (interno)','Nivel '+d.k);return out27(Q,`Guardado. ${sinRango27(oraNombre(o))} queda en *nivel ${nivelDe(o).k}* (promedio de sus últimas evaluaciones). Solo lo ven Oradores y los capitanes.`,bts27(['menu','Menú']))}
  return false}};

// ===== Finanzas: presupuesto, venta, gastos, caja =====
FL27.presupuesto={ini(Q){const e=S.eventos.find(x=>x.mesaId===Q.ms.id&&x.estado==='BORRADOR'&&x.envioFinanzas&&(x.id===Q.ses.evId||true));if(!e){fin27(Q);return out27(Q,'No hay presupuestos esperando aprobación.',bts27(['menu','Menú']))}
  Q.ses.evId=e.id;Q.e=e;const q=equilibrio(e);set27(Q,'presupuesto','conf',{eid:e.id});
  return out27(Q,`${e.envioFinanzas.por} envió «${e.nombre}» (${fch27(e.fecha)}).\nPresupuesto: *${monE(q.tot,lgMonEv(e))}*. ${q.ent!=null?'Punto de equilibrio: '+pl(q.ent,'entrada','entradas')+'.':'Entrada gratis.'}\n¿Lo apruebas? Al aprobar se crean las tareas y se avisa a los comités.`,bts27(['ps:ok','Aprobar'],['ps:no','Devolver']))},
 async paso(Q,inp){const e=S.eventos.find(x=>x.id===Q.ses.d.eid);const id=inp.id||'';
  if(Q.ses.paso==='conf'&&(id==='ps:ok'||id==='ps:no')){const no=noAprueba(e,Q.p);if(no){fin27(Q);return out27(Q,no)}
   if(id==='ps:ok'){fin27(Q);await aprobarEv(e,{por:Q.nombre,porId:Q.p.id,rol:'Finanzas',cuando:waNow().toISOString(),via:'WhatsApp'});mix();log27(Q,e,'Aprobó el presupuesto','');waSync();return out27(Q,`✅ Aprobado. «${e.nombre}» pasó a Planeación: se crearon las tareas y les avisé a los comités y al capitán.`,bts27(['menu','Menú']))}
   Q.ses.paso='nota';return out27(Q,'¿Qué hay que corregir? Escríbelo y se lo paso al capitán.')}
  if(Q.ses.paso==='nota'&&inp.txt){fin27(Q);await upd('eventos',e.id,{envioFinanzas:null,devuelto:{por:Q.nombre,porId:Q.p.id,rol:'Finanzas',cuando:waNow().toISOString(),nota:inp.txt.slice(0,300)}});log27(Q,e,'Devolvió el presupuesto',inp.txt);return out27(Q,'Devuelto al capitán con tu nota.',bts27(['menu','Menú']))}
  return false}};
FL27.venta={ini(Q){const e=Q.e;if(!e)return sin27(Q);if(!publicable(e)){fin27(Q);const f=faltaVenta(e);return out27(Q,`Todavía no se puede vender «${e.nombre}»: la venta se abre cuando el capitán aprueba la ficha, se completa la planeación y Comunicaciones aprueba el flyer${f.length?' (falta: '+f.join(', ')+')':''}.`,bts27(['menu','Menú']))}
  const ents=e.entradas||[];if(!ents.length){fin27(Q);return out27(Q,'El evento no tiene entradas configuradas. Revísalo en el portal.')}set27(Q,'venta','',{ent:0,clave:uid()});
  if(ents.length>1){Q.ses.paso='entrada';return out27(Q,'Registrar venta. ¿Qué entrada?',lista27('Elegir entrada',[{t:'Entradas',filas:ents.slice(0,LIM27.filas).map((x,i)=>({id:'en:'+i,t:x.nombre,d:monE(x.precio,lgMonEv(e))+(x.personas>1?' · entran '+x.personas:'')}))}]))}
  Q.ses.paso='nombre';return out27(Q,`Registrar venta · ${ents[0].nombre} · ${monE(ents[0].precio,lgMonEv(e))}.\n¿Nombre completo del comprador?`)},
 async paso(Q,inp){const e=Q.e;const d=Q.ses.d;const p=Q.ses.paso;const tx=(inp.txt||'').trim();const id=inp.id||'';const mon=lgMonEv(e);
  if(p==='entrada'){if(!id.startsWith('en:'))return out27(Q,'Elige la entrada de la lista.');d.ent=+id.slice(3);Q.ses.paso='nombre';return out27(Q,'¿Nombre completo del comprador?')}
  if(p==='nombre'){if(tx.split(' ').length<2)return out27(Q,'Escribe nombre y apellido.');d.nombre=tx.slice(0,80);Q.ses.paso='doc';return out27(Q,'¿Número de documento?')}
  if(p==='doc'){const v=dig27(tx);if(v.length<4)return out27(Q,'Escribe el documento completo (solo números).');d.doc=v;Q.ses.paso='tel';return out27(Q,'¿WhatsApp del comprador? (ahí le llega la boleta)',bts27(['tel:no','No tiene']))}
  if(p==='tel'){if(id!=='tel:no'){const v=dig27(tx);if(v.length<7)return out27(Q,'Escribe el número con indicativo, por ejemplo *+57 300 000 0000*.');d.tel=tx.slice(0,20)}else d.tel='';Q.ses.paso='medio';return out27(Q,'¿Cómo pagó?',bts27(['md:efectivo','Efectivo'],['md:nequi','Nequi'],['md:daviplata','Daviplata']))}
  if(p==='medio'){const m=id.startsWith('md:')?id.slice(3):(['efectivo','nequi','daviplata'].find(x=>wm27(f27(tx),x))||'');if(!m)return out27(Q,'Toca Efectivo, Nequi o Daviplata.');d.medio=m;
   if(m==='efectivo'){Q.ses.paso='aut';return this.pregAut(Q)}Q.ses.paso='ref';return out27(Q,`¿Referencia de la transferencia ${MEDIO_L[m]||m}?`)}
  if(p==='ref'){if(tx.length<4)return out27(Q,'Escribe la referencia del pago.');if(S.registros.some(r=>r.eventoId===e.id&&r.pago===d.medio&&String(r.referencia||'').toLowerCase()===tx.toLowerCase()))return out27(Q,'Esa referencia ya se usó en otra boleta de este evento. Revisa el número.');
   d.ref=tx.slice(0,40);Q.ses.paso='foto';return out27(Q,'Envíame la foto del comprobante: toca 📎 y elige *Foto*.')}
  if(p==='foto'){if(!inp.adj)return out27(Q,'Falta la foto del comprobante (obligatoria para Nequi y Daviplata). Toca 📎.');d.foto=inp.adj.src;Q.ses.paso='aut';return this.pregAut(Q)}
  if(p==='aut'){if(id!=='au:si')return out27(Q,'Sin autorización no se emite la boleta. Toca *Sí, autorizó* o escribe *cancelar*.');
   const t=(e.entradas||[])[d.ent]||e.entradas[0];try{const r=await bolEmitir(e,{nombre:d.nombre,documento:d.doc,telefono:d.tel||'',correo:'',entrada:t.nombre,personas:t.personas||1,total:t.precio,pago:d.medio,referencia:d.ref||'',comprobante:d.foto||'',vendidoPor:Q.nombre+' (WhatsApp)',vendidoPorId:Q.p.id,clave:d.clave,autorizaDatos:{cuando:new Date().toISOString(),texto:'Autorización tomada por Finanzas en venta por WhatsApp'}});
    fin27(Q);mix();log27(Q,e,'Registró una venta',`${d.nombre} · ${MEDIO_L[d.medio]||d.medio} · ${monE(t.precio,mon)}`);const v=S.registros.filter(x=>x.eventoId===e.id&&!x.anulada);
    return out27(Q,`🎟️ Boleta emitida: *${r.codigoBoleta}*\n${d.nombre} · ${t.nombre} · ${monE(t.precio,mon)} · ${MEDIO_L[d.medio]||d.medio}.${d.tel?'\nLe llega al WhatsApp '+d.tel+'.':''}\nVan ${v.reduce((a,x)=>a+(x.personas||1),0)} entradas · ${monE(v.reduce((a,x)=>a+(+x.total||0),0),mon)}.`,bts27(['go:venta','Otra venta'],['go:ventas','Ver ventas'],['menu','Menú']))}
   catch(err){fin27(Q);return out27(Q,'No pude emitir la boleta: '+(err.message||'intenta de nuevo')+'.')}}
  return false},
 pregAut(Q){const d=Q.ses.d;return out27(Q,`Resumen: ${d.nombre} · doc. …${String(d.doc).slice(-4)} · ${MEDIO_L[d.medio]||d.medio}${d.ref?' · ref. '+d.ref:''}.\n¿El comprador autorizó usar sus datos para emitir la boleta y avisarle del evento?`,bts27(['au:si','Sí, autorizó'],['menu','Cancelar']))}};
FL27.ventas={ini(Q){const e=Q.e;if(!e)return sin27(Q);fin27(Q);const mon=lgMonEv(e);const R=S.registros.filter(r=>r.eventoId===e.id&&!r.anulada);const por={};R.forEach(r=>{const k=r.pago||'linea';por[k]=(por[k]||0)+(+r.total||0)});
  const v=R.reduce((a,r)=>a+(r.personas||1),0);return out27(Q,`Ventas de «${e.nombre}»: *${v} entradas* · ${monE(R.reduce((a,r)=>a+(+r.total||0),0),mon)}${+e.meta?` (meta ${e.meta})`:''}.\n${Object.entries(por).map(([k,x])=>`• ${MEDIO_L[k]||(k==='linea'?'En línea':k)}: ${monE(x,mon)}`).join('\n')||'Aún no hay ventas.'}`,bts27(Q.com===COM_FIN?['go:venta','Registrar venta']:null,['menu','Menú']))}};
const RUB27=['lugar','sonido','refrigerio','transporte','hospedaje','impresos','otros'];
FL27.gasto={ini(Q,arg){const e=Q.e;if(!e)return sin27(Q);if(lgCierre(e)){fin27(Q);return out27(Q,'La caja de este evento ya se cerró: no se pueden registrar más gastos.')}
  set27(Q,'gasto','rubro',{adj:arg&&arg.adj||null});const def=Object.entries(LG_RUBRO_COM).find(([,c])=>c===Q.com)?.[0];
  return out27(Q,`Registrar gasto de «${e.nombre}». ¿De qué es?`,lista27('Elegir rubro',[{t:'Rubro',filas:RUB27.map(k=>({id:'rb:'+k,t:lgRubroL(k),d:(k===def?'El de tu comité · ':'')+(+e.presupuesto?.items?.[k]?'presupuestado '+monE(+e.presupuesto.items[k],lgMonEv(e)):'')}))}]))},
 async paso(Q,inp){const e=Q.e;const d=Q.ses.d;const p=Q.ses.paso;const id=inp.id||'';const tx=(inp.txt||'').trim();const mon=lgMonEv(e);const um=umbral26(mon);
  if(p==='rubro'){const k=id.startsWith('rb:')?id.slice(3):RUB27.find(r=>wm27(f27(tx),f27(lgRubroL(r)))||f27(tx).includes(r));if(!k)return out27(Q,'Elige el rubro de la lista.');d.rub=k;Q.ses.paso='valor';return out27(Q,`¿Cuánto fue? Escribe el valor en ${MON26[mon]||mon} (ej.: *150.000* o *150 mil*).`)}
  if(p==='valor'||p==='revisar'){if(p==='revisar'&&id==='vr:ok'){d.ok=true;return this.pregDesc(Q)}if(p==='revisar'&&id==='vr:no'){Q.ses.paso='valor';return out27(Q,'Escribe el valor otra vez.')}
   const v=plata27(tx);if(!(v>0))return out27(Q,'Escribe el valor como número, por ejemplo *150.000*.');d.val=v;const an=anom26(e,d.rub,v);
   if(an.some(x=>x.k==='v')){Q.ses.paso='revisar';return out27(Q,`Vas a registrar *${monE(v,mon)}*.\n⚠️ ${an.map(x=>x.t).join(' ')}\n¿Lo escribiste bien? Revisa los ceros${mon==='COP'?' (150.000 son ciento cincuenta mil pesos)':''}.`,bts27(['vr:ok','Sí, es correcto'],['vr:no','Corregir valor']))}
   if(an.length)out27(Q,'Ojo: '+an.map(x=>x.t).join(' '));return this.pregDesc(Q)}
  if(p==='desc'){d.desc=id==='ds:no'?'':tx.slice(0,120);if(d.val>=um&&!d.adj){Q.ses.paso='foto';return out27(Q,`Desde ${monE(um,mon)} se necesita la foto del comprobante. Toca 📎 y elige *Foto* de la factura o el recibo.`)}return this.guardar(Q)}
  if(p==='foto'){if(!inp.adj)return out27(Q,'Falta la foto del comprobante. Toca 📎 y elige *Foto*.');d.adj=inp.adj;return this.guardar(Q)}
  return false},
 pregDesc(Q){const d=Q.ses.d;Q.ses.paso='desc';return out27(Q,`Vas a registrar *${monE(d.val,lgMonEv(Q.e))}* de ${lgRubroL(d.rub).toLowerCase()}. ¿A quién se le pagó o qué fue? (una línea)`,bts27(['ds:no','Omitir']))},
 async guardar(Q){const e=Q.e;const d=Q.ses.d;const mon=lgMonEv(e);const id=(isDemo(e.mesaId)?'demo-':'')+uid();
  const o={eventoId:e.id,mesaId:e.mesaId,rubro:d.rub,lugarId:d.rub==='lugar'&&e.lugarId?e.lugarId:'',proveedorId:'',proveedorNombre:d.desc||'',valor:d.val,moneda:mon,fecha:today(),comite:Q.com||LG_RUBRO_COM[d.rub]||'Logística',descripcion:d.desc||'',comprobante:d.adj?.src||'',porId:Q.p.id,porNombre:Q.nombre,creado:new Date().toISOString(),estado:'pendiente',aprobado:null,via:'WhatsApp',revisado26:!!d.ok};
  await lgPut('gastos',id,o);const a=destAviso(e,'Finanzas');await lgPut('avisos',(isDemo(e.mesaId)?'demo-':'')+uid(),Object.assign({eventoId:e.id,mesaId:e.mesaId,comite:'Finanzas',tipo:'gasto',gastoId:id,texto:`Nuevo gasto por aprobar en «${e.nombre}»: ${lgRubroL(d.rub)} ${monE(d.val,mon)}${d.desc?' ('+d.desc+')':''}, registrado por ${Q.nombre} por WhatsApp. Revísalo en la plataforma para aprobarlo o devolverlo.`,creado:new Date().toISOString()},a)).catch(()=>{});
  fin27(Q);mix();log27(Q,e,'Registró un gasto',`${lgRubroL(d.rub)} · ${monE(d.val,mon)}${d.adj?' · con comprobante':''}`);
  return out27(Q,`🧾 Gasto registrado: ${lgRubroL(d.rub)} · *${monE(d.val,mon)}*${d.adj?' · con foto del comprobante':''}. Queda *pendiente* hasta que Finanzas lo apruebe; ya está en el portal (pestaña Gastos).`,bts27(['go:gasto','Otro gasto'],['menu','Menú']))}};
// los gastos pendientes de TODOS los eventos abiertos de la mesa (primero los del evento de la conversación)
FL27.gastosOk={ini(Q){const e=Q.e;const ms=Q.ms;const G=S.gastos.filter(g=>g.mesaId===ms.id&&g.estado==='pendiente'&&S.eventos.some(x=>x.id===g.eventoId&&!lgCierre(x))).sort((a,b)=>(b.eventoId===e?.id)-(a.eventoId===e?.id)||(a.creado<b.creado?-1:1));
  if(!G.length){fin27(Q);return out27(Q,'No hay gastos pendientes por aprobar.',bts27(['menu','Menú']))}
  set27(Q,'gastosOk','elegir',{});const evN=id=>S.eventos.find(x=>x.id===id)?.nombre||'';const ne=new Set(G.map(g=>g.eventoId)).size;
  return out27(Q,`${pl(G.length,'gasto espera','gastos esperan')} aprobación${ne>1?' en '+ne+' eventos':' en «'+evN(G[0].eventoId)+'»'}.`,lista27('Ver gastos',[{t:'Pendientes',filas:G.slice(0,LIM27.filas).map(g=>({id:'g:'+g.id,t:lgRubroL(g.rubro)+' · '+monE(g.valor,g.moneda||lgMonEv(S.eventos.find(x=>x.id===g.eventoId))).replace(/^[A-Z]{3} /,''),d:jn(g.porNombre,g.descripcion||g.proveedorNombre,lgImg(g.comprobante)?'con foto':'sin foto',ne>1?evN(g.eventoId):'')}))}]))},
 async paso(Q,inp){const id=inp.id||'';const e=Q.e;const mon=lgMonEv(e);
  if(id.startsWith('g:')){const g=S.gastos.find(x=>x.id===id.slice(2));if(!g)return out27(Q,'No encontré ese gasto.');Q.ses.evId=g.eventoId;Q.e=S.eventos.find(x=>x.id===g.eventoId)||Q.e;Q.ses.d.gid=g.id;Q.ses.paso='conf';
   if(lgImg(g.comprobante))out27(Q,'Comprobante',null,{adj:{tipo:'foto',src:g.comprobante,nombre:'comprobante.jpg'}});
   return out27(Q,`${lgRubroL(g.rubro)} · *${monE(g.valor,g.moneda||mon)}* · ${g.porNombre||''}${g.descripcion?' · '+g.descripcion:''}${lgImg(g.comprobante)?'':'\n⚠️ Sin foto del comprobante.'}`,bts27(['ga:ok','Aprobar'],['ga:no','Devolver'],['ga:otro','Ver otros']))}
  const g=S.gastos.find(x=>x.id===Q.ses.d.gid);if(id==='ga:otro')return this.ini(Q);
  if(Q.ses.paso==='conf'&&g&&(id==='ga:ok'||id==='ga:no')){const no=lgNoAprueba(g,Q.p);if(no)return out27(Q,no,bts27(['ga:otro','Ver otros'],['menu','Menú']));if(lgCierre(e))return out27(Q,'La caja ya se cerró.');
   if(id==='ga:ok'){await lgUpd('gastos',g.id,{estado:'aprobado',aprobado:{por:Q.nombre,porId:Q.p.id,cuando:new Date().toISOString(),via:'WhatsApp'}});mix();log27(Q,e,'Aprobó un gasto',lgRubroL(g.rubro)+' · '+monE(g.valor,mon));
    const q=S.gastos.filter(x=>x.eventoId===e.id&&x.estado==='pendiente').length;if(!q)fin27(Q);return out27(Q,`✅ Gasto aprobado.${q?` Quedan ${q}.`:' No quedan gastos pendientes.'}`,q?bts27(['ga:otro','Siguiente'],['menu','Menú']):bts27(e.fecha<=today()?['go:caja','Cerrar caja']:null,['menu','Menú']))}
   Q.ses.paso='nota';return out27(Q,'¿Qué hay que corregir? (ej.: falta la factura)')}
  if(Q.ses.paso==='nota'&&g&&inp.txt){await lgUpd('gastos',g.id,{estado:'rechazado',nota:inp.txt.slice(0,200),aprobado:{por:Q.nombre,porId:Q.p.id,cuando:new Date().toISOString(),via:'WhatsApp'}});mix();fin27(Q);log27(Q,e,'Devolvió un gasto',inp.txt);
   const c=COMITES.includes(g.comite)?g.comite:'Finanzas';const a=destAviso(e,c);await lgPut('avisos',(isDemo(e.mesaId)?'demo-':'')+uid(),Object.assign({eventoId:e.id,mesaId:e.mesaId,comite:c,tipo:'gasto-devuelto',gastoId:g.id,texto:`Finanzas devolvió el gasto de ${lgRubroL(g.rubro)} (${monE(g.valor,mon)}) de «${e.nombre}»: ${inp.txt}`,creado:new Date().toISOString()},a)).catch(()=>{});
   return out27(Q,'Devuelto con tu nota. Le avisé a quien lo registró.',bts27(['menu','Menú']))}
  return false}};
FL27.caja={ini(Q){const e=evPost27(Q);if(!e){fin27(Q);return out27(Q,'La caja se cierra después del evento.',bts27(['menu','Menú']))}Q.e=e;Q.ses.evId=e.id;if(lgCierre(e)){fin27(Q);const ci=lgCierre(e);return out27(Q,`La caja de «${e.nombre}» ya está cerrada (${ci.por}): resultado ${monE(ci.resultado,ci.moneda)}.`,bts27(['menu','Menú']))}
  const c=lgCaja(e);if(c.nPend){fin27(Q);return out27(Q,`Primero aprueba o devuelve ${pl(c.nPend,'gasto pendiente','gastos pendientes')}.`,bts27(['go:gastosOk','Aprobar gastos'],['menu','Menú']))}
  const reg=c.ing.efectivo||0;set27(Q,'caja','conteo',{eid:e.id,reg});const m=x=>monE(x,c.mon);
  return out27(Q,`Cierre de caja de «${e.nombre}».\nIngresos ${m(c.ing.total)} · gastos aprobados ${m(c.gas)} · resultado *${m(c.res)}*.\n\n*1 · Cuenta el efectivo.* ${reg?`Registrado en efectivo: *${m(reg)}*. Cuenta los billetes y escribe cuánto hay.`:'No hay ventas en efectivo registradas: escribe 0 si no recibiste efectivo.'}`,reg?null:bts27(['n:0','No hubo efectivo']))},
 async paso(Q,inp){const d=Q.ses.d;const e=S.eventos.find(x=>x.id===d.eid);const c=lgCaja(e);const m=x=>monE(x,c.mon);const id=inp.id||'';const tx=(inp.txt||'').trim();
  if(Q.ses.paso==='conteo'){const n=id==='n:0'?0:plata27(tx);if(n==null||n<0)return out27(Q,'Escribe el efectivo contado como número, por ejemplo *80.000*.');d.n=n;d.dif=r26(n-d.reg);
   if(d.dif){Q.ses.paso='nota';return out27(Q,`${d.dif<0?'Falta':'Sobra'} *${m(Math.abs(d.dif))}* (contado ${m(n)} de ${m(d.reg)} registrado). ¿Por qué no cuadra? (una línea)`)}return this.alerta(Q,'✅ Cuadra: contado = registrado.')}
  if(Q.ses.paso==='nota'){if(!tx)return out27(Q,'Escribe por qué no cuadra.');d.nota=tx.slice(0,200);return this.alerta(Q,'Anotado.')}
  if(Q.ses.paso==='motivo'){if(!tx)return out27(Q,'Escribe el motivo.');d.mot=tx.slice(0,200);return this.conf(Q,'')}
  if(Q.ses.paso==='conf'){if(id!=='cj:si'){fin27(Q);return out27(Q,'No cerré la caja. Cuando quieras, escribe *cerrar caja*.')}
   const p=Q.p;const ahora=new Date().toISOString();const abs=absurdo26(e,c);
   await lgPut('cierres',e.id,{eventoId:e.id,mesaId:e.mesaId,moneda:c.mon,ingresos:c.ing,gastos:c.gas,porRubro:c.rub,resultado:c.res,asistentes:c.asis,vendidas:c.vend,costoAsistente:c.costoAsis,eqPlan:c.eqPlan,eqReal:c.eqReal,presupuesto:c.pres,por:p.nombre,porId:p.id,cuando:ahora,via:'WhatsApp',
    efectivo:{registrado:d.reg,contado:d.n,diferencia:d.dif,nota:d.nota||''},alertas:abs,motivoAlertas:abs.length?d.mot||'':''});
   const tid=tareaId(e,'Finanzas','Cierre de caja');if(tid&&S.tareas.some(t=>t.id===tid))await lgUpd('tareas',tid,{estado:'hecho',cambio:ahora,por:p.nombre+' (WhatsApp)'}).catch(()=>{});
   const cp=capEv(e);await lgPut('avisos',(isDemo(e.mesaId)?'demo-':'')+uid(),{eventoId:e.id,mesaId:e.mesaId,comite:'Capitán del evento',para:'capitán del evento',paraNombre:cp?.nombre||'',copia:'',copiaNombre:'',tipo:'cierre-caja',texto:`Finanzas cerró la caja de «${e.nombre}»: ingresos ${m(c.ing.total)}, gastos ${m(c.gas)}, resultado ${m(c.res)}.${d.dif?` Efectivo: contado ${m(d.n)} de ${m(d.reg)} registrado (${d.nota}).`:''} El cierre completo quedó en la plataforma.`,creado:ahora}).catch(()=>{});
   fin27(Q);mix();log27(Q,e,'Cerró la caja',`Resultado ${m(c.res)} · efectivo ${m(d.n)}`);return out27(Q,`🔒 Caja cerrada. Resultado *${m(c.res)}*. Los números quedan congelados en el portal y le avisé al capitán.`,bts27(['menu','Menú']))}
  return false},
 alerta(Q,pre){const d=Q.ses.d;const e=S.eventos.find(x=>x.id===d.eid);const c=lgCaja(e);const abs=absurdo26(e,c);if(abs.length){Q.ses.paso='motivo';return out27(Q,`${pre}\n\n*2 · Estos números no parecen correctos:*\n${abs.map(x=>'• '+x).join('\n')}\nRevisa si algún gasto tiene ceros de más. Si están bien, escribe el motivo.`)}return this.conf(Q,pre)},
 conf(Q,pre){const d=Q.ses.d;const e=S.eventos.find(x=>x.id===d.eid);const c=lgCaja(e);const m=x=>monE(x,c.mon);Q.ses.paso='conf';
  return out27(Q,`${pre?pre+'\n\n':''}*Revisa y cierra:* ingresos ${m(c.ing.total)} · gastos ${m(c.gas)} · resultado *${m(c.res)}* · ${c.asis} asistentes.\nAl cerrar, los números quedan congelados y la tarea «Cierre de caja» queda hecha.`,bts27(['cj:si','Cerrar caja'],['cj:no','Todavía no']))}};

// ===== Logística: validar entrada y asistencia =====
FL27.checkin={ini(Q){const e=Q.e;if(!e)return sin27(Q);set27(Q,'checkin','codigo',{});return out27(Q,`Puerta de «${e.nombre}». Escribe el *código de la boleta* (LA-XXXXXX), el documento o el nombre. Escribe *terminar* para salir.`)},
 async paso(Q,inp){const e=Q.e;const d=Q.ses.d;const id=inp.id||'';const tx=(inp.txt||'').trim();
  if(id==='ck:fin'||/^(terminar|salir|fin)$/.test(f27(tx))){fin27(Q);return FL27.asistencia.ini(Q)}
  if(id.startsWith('ck:in:')){const v=d.v;if(!v){Q.ses.paso='codigo';return out27(Q,'Escribe el siguiente código.')}const n=+id.slice(6)||1;const res=await bolEntrar(v,n,e.id);d.v=null;Q.ses.paso='codigo';mix();
   if(res&&res.ok){log27(Q,e,'Validó una entrada',(v.r?.nombre||'')+' · '+pl(n,'persona','personas'));const a=asis27(e);return out27(Q,`✅ Adentro. Van *${a.ent}* de ${a.vend} con entrada. Siguiente código:`,bts27(['ck:fin','Terminar']))}
   return out27(Q,'No se pudo registrar la entrada. Intenta de nuevo.')}
  if(id==='ck:otra'){d.v=null;Q.ses.paso='codigo';return out27(Q,'Escribe el siguiente código.')}
  if(!tx)return false;let q=tx.toUpperCase().replace(/\s+/g,'');let cod='';
  if(/^LA-?[A-Z0-9]{4,}$/.test(q))cod=q.startsWith('LA-')?q:'LA-'+q.slice(2);
  else{const n=f27(tx);const dg=dig27(tx);const R=S.registros.filter(r=>r.eventoId===e.id&&!r.anulada&&((dg.length>=4&&dig27(r.documento).endsWith(dg))||(n.length>=4&&!dg&&f27(r.nombre).includes(n))));
   if(!R.length)return out27(Q,`No encontré a nadie con «${tx}». Revisa el código (LA-XXXXXX) o pide el documento.`,bts27(['ck:fin','Terminar']));
   if(R.length>1)return out27(Q,`Hay ${R.length} coincidencias: ${R.slice(0,5).map(r=>r.nombre+' ('+r.codigoBoleta+')').join(', ')}. Escribe el código exacto.`);cod=R[0].codigoBoleta}
  const v=await bolVerificar(cod,e.id,{off:false});const r=v.r||S.registros.find(x=>x.eventoId===e.id&&String(x.codigoBoleta).toUpperCase()===cod.toUpperCase());
  if(v.k==='ok'){d.v=v;const P=r?.personas||1;const ya=r?bolEntraron(r):0;const quedan=v.quedan!=null?v.quedan:P-ya;Q.ses.paso='entrar';
   return out27(Q,`🟢 *VÁLIDA* · ${r?.nombre||''} · ${r?.entrada||''}${P>1?` · entran ${quedan} de ${P}`:''}.`,bts27(['ck:in:1','Dejar entrar'],quedan>1?['ck:in:'+quedan,`Entran todos (${quedan})`]:null,['ck:otra','Otra boleta']))}
  log27(Q,e,v.k==='usa'?'Boleta ya usada':'Boleta inválida',cod);
  return out27(Q,v.k==='usa'?`🟠 *YA USADA* · ${r?.nombre||''}. Esta boleta ya entró. No dejes pasar sin revisar con Finanzas.`:`🔴 *INVÁLIDA* · ${({noexiste:'el código no existe en este evento',firma:'la firma no coincide',anulada:'la boleta fue anulada',evento:'es de otro evento',formato:'el código no tiene el formato correcto'})[v.motivo]||'no se pudo validar'}.`,bts27(['ck:otra','Otra boleta'],['ck:fin','Terminar']))}};
function asis27(e){const R=S.registros.filter(r=>r.eventoId===e.id&&!r.anulada);return{ent:R.reduce((a,r)=>a+bolEntraron(r),0),vend:R.reduce((a,r)=>a+(r.personas||1),0),cap:+e.capacidad||+e.cupo||0}}
FL27.asistencia={ini(Q){const e=Q.e;if(!e)return sin27(Q);fin27(Q);const a=asis27(e);
  return out27(Q,`Asistencia de «${e.nombre}»: *${a.ent}* adentro de ${a.vend} con entrada${a.cap?` · capacidad ${a.cap} (${Math.round(a.ent/a.cap*100)}%)`:''}. Faltan por llegar ${Math.max(0,a.vend-a.ent)}.`,bts27(Q.com===COM_LOG?['go:checkin','Validar entrada']:null,['menu','Menú']))}};

// ===== Capitán de mesa: informe del evento =====
FL27.informe={ini(Q){const e=evPost27(Q)||Q.e;if(!e)return sin27(Q);fin27(Q);const mon=lgMonEv(e);const a=asis27(e);const ci=lgCierre(e);const c=lgCaja(e);const ts=tEv27(e);const tv=ts.filter(t=>t.vence<=e.fecha);const okT=tv.filter(t=>t.estado==='hecho'&&!isTarde(t)).length;
  const o=oraDeEv(e)||oraPorNombre(e.orador);const ev=S.evaluaciones.filter(x=>x.eventoId===e.id);const enc=(S.encuestas||[]).filter(x=>x.eventoId===e.id);const pr=enc.length?(enc.reduce((s,x)=>s+(+x.general||+x.nps||+x.estrellas||0),0)/enc.length):0;
  const r=ci?ci.resultado:c.res;
  return out27(Q,`📊 *Informe de «${e.nombre}»* · ${fch27(e.fecha)}\n• Asistencia: ${a.ent} de ${a.vend} con entrada${+e.meta?` · meta ${e.meta}`:''}\n• Ingresos ${monE(ci?ci.ingresos?.total||0:c.ing.total,mon)} · gastos ${monE(ci?ci.gastos:c.gas,mon)} · resultado *${monE(r,mon)}*${ci?' (caja cerrada)':' (caja abierta)'}\n• Tareas a tiempo: ${tv.length?Math.round(okT/tv.length*100):0}% (${okT} de ${tv.length})\n• Orador: ${e.orador||'—'}${ev.length?' · calificado ('+ev.map(x=>x.nivelChat||'').filter(Boolean).join(', ')+')':' · sin calificar'}${enc.length?`\n• Encuestas: ${enc.length}${pr?' · promedio '+f1(pr):''}`:''}\nEl informe completo está en el portal.`,
   {tipo:'botones',bts:[{id:'go:calificar',t:'Calificar orador'},{id:'url:inf',t:'Ver en el portal',url:'#evento',ev:e.id},{id:'menu',t:'Menú'}]})}};
FL27.eventos={ini(Q){const L=evs27(Q);set27(Q,'eventos','elegir',{});return out27(Q,'¿Con qué evento trabajamos?',lista27('Elegir evento',[{t:'Eventos',filas:L.slice(0,LIM27.filas).map(e=>({id:'ev:'+e.id,t:cut27(e.nombre,LIM27.filaT),d:cut27(fch27(e.fecha)+' · '+estadoEv(e).k+(e.id===Q.e?.id?' · actual':''),LIM27.filaD)}))}]))},
 paso(Q,inp){if(!inp.id||!inp.id.startsWith('ev:'))return false;return false}};

// ===== Orador: ventanilla única =====
FL27.confirmo={async ini(Q){const e=Q.e;fin27(Q);if(!e)return out27(Q,'No tengo eventos tuyos activos. Si te invitaron, el comité de Oradores te escribe.');if(oradorOK(e))return out27(Q,'Tu participación ya estaba confirmada. ¡Gracias! 🙌',bts27(['go:pedidos','Lo que me piden'],['go:itinerario','Mi itinerario']));
  const ok=await waConfirmaOrador(e,Q.nombre);log27(Q,e,'El orador confirmó','');waSync();return out27(Q,ok?`¡Gracias, ${nom27(Q.nombre)}! Tu participación en «${e.nombre}» quedó confirmada. Te escribo una sola vez al día con lo que necesiten los comités.`:'Listo.',bts27(['go:pedidos','Lo que me piden'],['go:itinerario','Mi itinerario']))}};
FL27.pedidos={ini(Q){const e=Q.e;fin27(Q);if(!e)return out27(Q,'No tienes eventos activos.');const P=S.pedidosOrador.filter(p=>p.eventoId===e.id&&p.estado!=='recibido');const ok=oradorOK(e);
  const base=ok&&!e.oraMaterial27?['Foto en alta calidad (para el flyer)','Título de tu charla','Diapositivas']:[];
  if(P.some(p=>p.estado==='en cola')&&!waLoteHoy(e,hoyTz27(Q.ms))){const l=waLotes(waNow(),true,e.id);if(l.length){waGuardar(l);waDespachar(waNow());mix()}}
  const items=[...new Set(base.concat(P.map(p=>(WA_ITEMS[p.item]?.[0]||p.item)+' · '+p.comite)))];
  return out27(Q,items.length?`Para «${e.nombre}» te pedimos, todo junto (ventanilla única: nadie más te escribe por esto):\n${items.map((x,i)=>`${i+1}) ${x}`).join('\n')}\nEnvíalo por aquí cuando lo tengas y yo se lo entrego a cada comité.`:`Por ahora no te falta nada para «${e.nombre}». 🙌`,items.length?bts27(['go:material','Enviar material'],['go:humano','Hablar con alguien']):null)}};
FL27.material={ini(Q){const e=Q.e;if(!e)return out27(Q,'No tienes eventos activos.');set27(Q,'material','adj',{});return out27(Q,'Toca 📎 y envíame la foto, el documento o las diapositivas. Puedes enviar varios.')},
 async paso(Q,inp){const e=Q.e;if(!inp.adj)return false;const now=waNow().toISOString();const P=S.pedidosOrador.filter(p=>p.eventoId===e.id&&p.estado!=='recibido');for(const p of P)waPatch('pedidosOrador',p,{estado:'recibido',recibido:now,via:'WhatsApp'});
  const L=(e.oraMaterial27||[]).concat([{nombre:inp.adj.nombre,tipo:inp.adj.tipo,cuando:now}]).slice(-10);await upd('eventos',e.id,{oraMaterial27:L,oraMaterialPrometido:now});mix();
  const porC={};P.forEach(p=>(porC[p.comite]=porC[p.comite]||[]).push(WA_ITEMS[p.item]?.[0]||p.item));if(!P.length)porC[COM_COM]=['Material del orador'];
  for(const [c,its] of Object.entries(porC)){const d=waDelegados(e,c)[0];if(d)waNuevo(Object.assign({eventoId:e.id,mesaId:e.mesaId},d,{clave:'ora08|w27|'+e.id+'|'+c+'|'+L.length,codigo:'ORA-08',texto:`Hola, ${waFirst(d.paraNombre)}. ${Q.nombre} envió ${its.join(', ')} por WhatsApp. Ya está en la plataforma.`}))}
  log27(Q,e,'El orador envió material',inp.adj.nombre);return out27(Q,`¡Gracias! Recibí «${inp.adj.nombre}» y se lo entregué a ${Object.keys(porC).join(', ')}. ¿Algo más? Si no, escribe *listo*.`,bts27(['menu','Eso es todo']))}};
FL27.itinerario={ini(Q){const e=Q.e;fin27(Q);if(!e)return out27(Q,'No tienes eventos activos.');let it=[];try{it=vsItems(e,vsDe(e)||{})}catch(_){it=[]}
  const ms=S.mesas.find(m=>m.id===e.mesaId);const L=it.length?it.slice(0,8).map(x=>`• ${fch27(x.f)}${x.h?', '+h12(x.h):''}: ${x.t}${x.lug?' · '+x.lug:''}${x.quienOr?' · '+x.quienOr:''}`):[`• ${fch27(e.fecha)}, ${h12(e.horaInicio)}: ${e.nombre}${e.lugar?' · '+e.lugar:''}`];
  const enc=encargados(e,'Atención al orador')[0];
  return out27(Q,`🗓️ Itinerario${e.visita?' de tu Visita a '+(ms?.ciudad||''):''} · «${e.nombre}»\n${L.join('\n')}${enc?`\nTu encargado: ${enc.nombre}.`:''}\nCada cambio te llega por aquí.`,bts27(['go:humano','Hablar con alguien'],['menu','Menú']))}};
FL27.camino={async ini(Q){return oraLlega27(Q,'oraCamino')}};FL27.llegue={async ini(Q){return oraLlega27(Q,'oraLlego')}};
async function oraLlega27(Q,k){const e=Q.e;fin27(Q);if(!e)return out27(Q,'No tienes eventos hoy.');const now=waNow().toISOString();await upd('eventos',e.id,{oraLlegada:{estado:k==='oraLlego'?'llegó':'en camino',cuando:now,via:'WhatsApp'}});
 const enc=waDelegados(e,'Atención al orador')[0];if(enc)waNuevo(Object.assign({eventoId:e.id,mesaId:e.mesaId},enc,{clave:'ora04x|w27|'+e.id+'|'+k,codigo:'ORA-04',diaEvento:true,urgente:true,texto:`Hola, ${waFirst(enc.paraNombre)}. Aviso del asistente: ${Q.nombre} ${k==='oraLlego'?'ya llegó a '+(e.lugar||'el lugar')+'. Sal a recibirlo y acompáñalo hasta su lugar':'va en camino'}.`,botones:[{t:'Recibido',k:'ok'}]}));
 log27(Q,e,k==='oraLlego'?'El orador llegó':'El orador va en camino','');return out27(Q,k==='oraLlego'?'¡Bienvenido! Tu encargado ya sabe que llegaste.':'Gracias. Tu encargado ya sabe que vas en camino.')}
FL27.humano={ini(Q){const e=Q.e;fin27(Q);if(!e)return out27(Q,'Una persona de Leadership te escribe pronto.');const co=waHumano(Object.assign(base27(Q),{eventoId:e.id,mesaId:e.mesaId}),Q.nombre,'Pidió hablar con una persona por WhatsApp','Atención al orador');log27(Q,e,'Pidió hablar con una persona','');
  return out27(Q,co?`Listo. ${co.paraNombre} te escribe pronto.`:'Listo. Una persona de la mesa te escribe pronto.')}};

// ---------- enrutador ----------
// fuera del dominio: se redirige con amabilidad (política de Meta: asistente de tareas, no de propósito general)
function fuera27(Q){return out27(Q,`Solo te ayudo con tus tareas de Leadership Las Américas (eventos, tareas${Q.com===COM_FIN?', ventas y caja':Q.com===COM_LOG?', puerta y asistencia':''}${Q.k==='o'?', tu participación como orador':''}). Para lo demás no te puedo ayudar por aquí 🙏\nEscribe *menú* para ver lo que puedo hacer.`,bts27(['menu','Ver menú']))}
async function go27(Q,k,arg){const no=perm27(Q,k);if(no){fin27(Q);return out27(Q,no,bts27(['menu','Ver menú']))}
 if(k==='menu'){fin27(Q);return menu27(Q)}if(k==='gracias'){fin27(Q);return out27(Q,'¡Con gusto! 🙌 Escribe *menú* cuando me necesites.')}
 if(k==='datos'){fin27(Q);return out27(Q,'Por privacidad no comparto teléfonos ni datos personales de otras personas. Si necesitas a alguien, escribe *pedir ayuda* y le aviso.')}
 if(k==='cancelar'){fin27(Q);return out27(Q,'Listo, cancelado.',bts27(['menu','Menú']))}
 const F=FL27[k];if(!F){fin27(Q);return fuera27(Q)}fin27(Q);return F.ini(Q,arg)}
async function p27(Q,inp){const ses=Q.ses;const id=inp.id||'';
 if(id==='menu'){fin27(Q);return menu27(Q)}
 if(id.startsWith('go:'))return go27(Q,id.slice(3));
 if(id.startsWith('ev:')&&S.eventos.some(e=>e.id===id.slice(3))){fin27(Q);ses.evId=id.slice(3);Q.e=S.eventos.find(e=>e.id===ses.evId);return menu27(Q,`Listo, ahora trabajamos con «${Q.e.nombre}».`)}
 if(id.startsWith('ad:')){const t=S.tareas.find(x=>x.id===id.slice(3));if(t)return FL27.evid.ini(Q,{tarea:t.id})}
 if(id.startsWith('lt:')){const t=S.tareas.find(x=>x.id===id.slice(3));fin27(Q);if(t)return out27(Q,await listo27(Q,t),bts27(['go:listo','Otra tarea'],['menu','Menú']))}
 if(inp.txt&&!id){const k=int27(inp.txt,Q).k;if(k==='menu'&&/^(menu|inicio|hola)\b/.test(f27(inp.txt))){fin27(Q);return menu27(Q)}if(k==='cancelar'&&ses.flow){fin27(Q);return out27(Q,'Listo, cancelado.',bts27(['menu','Menú']))}}
 if(ses.flow&&FL27[ses.flow]?.paso){const r=await FL27[ses.flow].paso(Q,inp);if(r!==false)return r}
 if(inp.adj){if(Q.k==='o'){set27(Q,'material','adj',{});return FL27.material.paso(Q,inp)}const no=perm27(Q,'evid');if(!no)return FL27.evid.ini(Q,{adj:inp.adj});return out27(Q,'Recibí la foto. ¿Es de un gasto? Escribe *registrar gasto* y te la pido en el paso del comprobante.')}
 if(inp.txt){const it=int27(inp.txt,Q);if(it.k==='fuera')return fuera27(Q);
  if(it.k==='listo'&&Q.k!=='o'){const n=f27(inp.txt).split(' ').filter(w=>w.length>=4&&!['listo','lista','termine','hecho','hecha','quedo','esta','tarea','marcar'].includes(w));return go27(Q,'listo',{words:n})}
  if(it.k==='listo'&&Q.k==='o')return out27(Q,'¡Gracias! 🙌');
  if(it.k==='noPuedo'&&Q.k!=='o'&&Q.rol==='capmesa')return out27(Q,'Entendido. Si no puedes estar en el evento, avísale al subcapitán y cambia el capitán del evento en el portal.');
  return go27(Q,it.k)}
 return fuera27(Q)}
// entrada única de la persona: texto, botón, fila de lista o adjunto
async function entrada27(num,inp){const Q=ctx27(num);if(!Q)return null;
 const lbl=inp.lbl||inp.txt||(inp.adj?'':'');in27(Q,lbl,inp.adj?{adj:inp.adj}:inp.id?{r27:inp.id}:null);
 try{await p27(Q,inp)}catch(err){console.warn('wa27',err);out27(Q,'No pude hacerlo desde aquí. Ábrelo en el portal o escribe *menú*.')}
 mix();try{waSync()}catch(_){}return Q}

// ---------- vistas ----------
const WA27_IC={back:'<path d="M15 18l-6-6 6-6"/>',clip:'<path d="M21.4 11.1l-9.2 9.2a6 6 0 01-8.5-8.5l9.2-9.2a4 4 0 015.7 5.7l-9.2 9.2a2 2 0 01-2.8-2.8l8.5-8.5"/>',send:'<path d="M3 20l18-8L3 4l3 8-3 8zM6 12h15"/>',lista:'<path d="M4 6h16M4 12h16M4 18h10"/>',cam:'<path d="M3 8h4l2-3h6l2 3h4v12H3zM12 17a4 4 0 100-8 4 4 0 000 8z"/>',doc:'<path d="M6 2h9l5 5v15H6zM14 2v6h6"/>',lock:'<path d="M6 11h12v10H6zM8 11V7a4 4 0 018 0v4"/>'};
const ic27=(k,s=22)=>`<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${WA27_IC[k]}</svg>`;
const fmt27=t=>esc(t).replace(/\*([^*\n]+)\*/g,'<b>$1</b>').replace(/(^|\s)_([^_\n]+)_/g,'$1<i>$2</i>');
function ruta27(){const h=decodeURIComponent(location.hash.slice(1));if(h==='wa')return{k:'quien'};if(h.startsWith('wa/'))return{k:'chat',num:h.slice(3)};if(h==='wa-prod')return{k:'prod'};return null}
function quien27(){const sc=S.wa27.mesa||(enMesa()?S.portal:'')||'demo-bog';const ms=S.mesas.find(m=>m.id===sc)||S.mesas[0];if(!ms)return '<p class="t2" style="padding:40px">Cargando…</p>';
 const q=fold26(S.wa27.q||'');const g=S.personas.filter(p=>p.mesaId===ms.id&&p.telefono&&(!q||fold26(p.nombre+' '+p.comite+' '+p.rol+' '+p.telefono).includes(q)));
 const lid=g.filter(p=>LIDER.includes(p.rol)).sort((a,b)=>LIDER.indexOf(a.rol)-LIDER.indexOf(b.rol));const cap=COMITES.map(c=>g.find(p=>p.comite===c&&p.rol==='Coordinador de comité')).filter(Boolean);
 const del=COMITES.flatMap(c=>g.filter(p=>p.comite===c&&p.rol!=='Coordinador de comité').slice(0,2));
 const evO=S.eventos.filter(e=>e.mesaId===ms.id&&aprobadoEv(e)&&e.fecha>=today()&&e.orador).sort((a,b)=>a.fecha<b.fecha?-1:1).slice(0,3);const ors=[...new Map(evO.map(e=>[e.id,oraDeEv(e)||oraPorNombre(e.orador)]).filter(([,o])=>o&&o.whatsapp&&(!q||fold26(oraNombre(o)).includes(q)))).values()].filter((o,i,a)=>a.indexOf(o)===i);
 const row=(nombre,sub,tel,av)=>`<a class="w27p" href="#wa/${esc(dig27(tel))}">${av}<span class="w27pt"><b>${esc(nombre)}</b><span>${esc(sub)}</span></span><span class="w27tel">${esc(tel)}</span></a>`;
 const sec=(t,L)=>L.length?`<div class="w27sh">${esc(t)}</div>${L.join('')}`:'';
 return `<div class="w27q"><header class="w27qh"><a class="w27back" href="${enMesa()?'#yo':'#'}" aria-label="Volver al portal">${ic27('back')}</a><span class="w27logo">LA</span><span class="w27ht"><b>WhatsApp · Leadership</b><span>Simulador del asistente</span></span></header>
 <div class="w27qb"><h1>¿Quién eres?</h1><p class="t2 sm">En WhatsApp no hay usuario ni contraseña: el asistente te reconoce por tu <b>número de teléfono</b>. Escríbelo o elige una persona de ejemplo.</p>
 <form id="w27Num" class="w27num"><input id="w27NumIn" inputmode="tel" autocomplete="tel" placeholder="+57 300 000 0000" aria-label="Tu número de WhatsApp"><button class="btn pri" type="submit">Abrir chat</button></form><div id="w27NumErr" class="w27err" role="alert"></div>
 <div class="w27qf"><div class="field"><label for="w27Mesa">Mesa</label><select id="w27Mesa">${S.mesas.slice().sort((a,b)=>String(a.ciudad).localeCompare(b.ciudad)).map(m=>`<option value="${esc(m.id)}"${m.id===ms.id?' selected':''}>${esc(m.ciudad||m.nombre)}</option>`).join('')}</select></div><div class="field"><label for="w27Q">Buscar</label><input id="w27Q" value="${esc(S.wa27.q||'')}" placeholder="Nombre o comité" autocomplete="off"></div></div>
 <div class="w27pl">${sec('Capitán de mesa',lid.map(p=>row(p.nombre,p.rol,p.telefono,avatar(p))))}${sec('Capitanes de comité',cap.map(p=>row(p.nombre,'Capitán de '+p.comite,p.telefono,avatar(p))))}${sec('Delegados',del.map(p=>row(p.nombre,'Delegado · '+p.comite,p.telefono,avatar(p))))}${sec('Oradores de los próximos eventos',ors.map(o=>row(oraNombre(o),'Orador · '+(o.ciudad||''),o.whatsapp,`<span class="av">${esc(ini(sinRango27(oraNombre(o))))}</span>`)))}</div>
 ${(S.portal==='central'||DEBUG26)?`<a class="w27prodlk" href="#wa-prod">${ic27('doc',18)}<span><b>Preparación para producción</b><span>Webhook, plantillas para Meta, ventana de 24 h y costos</span></span></a>`:''}
 <p class="t3 xs" style="margin:18px 0 30px">Prototipo: ningún mensaje sale de verdad. Todo lo que hagas aquí queda en el portal, que es el registro.</p></div></div>`}
function burb27(m,tz,Q){const out=m.dir==='out';const it=m.i27;const resp=m.r27u;
 let bts='';
 if(it&&it.tipo==='botones')bts=`<div class="w27bts">${it.bts.map((b,i)=>b.url?`<a class="w27bt" href="${esc(b.url)}" data-a="w27Url" data-id="${esc(m.id)}" data-i="${i}">${esc(b.t)}</a>`:`<button type="button" class="w27bt" data-a="w27Btn" data-id="${esc(m.id)}" data-i="${i}" ${resp?'disabled':''}>${esc(b.t)}</button>`).join('')}</div>`;
 else if(it&&it.tipo==='lista')bts=`<div class="w27bts"><button type="button" class="w27bt" data-a="w27Lista" data-id="${esc(m.id)}" ${resp?'disabled':''}>${ic27('lista',18)} ${esc(it.boton)}</button></div>`;
 else if(out&&m.botones&&m.botones.length){const B=m.botones;const ok=B.length<=LIM27.bts&&B.every(b=>String(b.t).length<=LIM27.btT);const used=m.estado==='respondido';
  bts=ok?`<div class="w27bts">${B.map((b,i)=>b.url?`<a class="w27bt" href="${esc(b.url.startsWith('http')||b.url.startsWith('#')?b.url:'#')}" target="_blank" rel="noopener">${esc(b.t)}</a>`:`<button type="button" class="w27bt" data-a="w27Old" data-id="${esc(m.id)}" data-i="${i}" ${used?'disabled':''}>${esc(b.t)}</button>`).join('')}</div>`
   :`<div class="w27bts"><button type="button" class="w27bt" data-a="w27Lista" data-id="${esc(m.id)}" ${used?'disabled':''}>${ic27('lista',18)} Ver opciones</button></div>`}
 const adj=m.adj?`<div class="w27img"><img alt="${esc(m.adj.nombre||'Imagen')}" src="${esc(m.adj.src)}"></div>`:'';
 const tag=out&&m.codigo&&m.codigo!=='LIBRE'?`<div class="w27tpl">Plantilla ${esc(m.codigo)}</div>`:'';
 const tk=out?'':`<span class="w27tk" aria-label="Leído">✓✓</span>`;
 return `<div class="w27m ${out?'in':'me'}"><div class="w27b${adj?' hasimg':''}">${tag}${adj}${m.texto?`<div class="w27tx">${fmt27(m.texto)}</div>`:''}<div class="w27meta">${esc(waHM(m.enviado||m.cuando,tz))}${tk}</div></div>${bts}</div>`}
function chat27(num){const Q=ctx27(num);if(!Q)return `<div class="w27q"><header class="w27qh"><a class="w27back" href="#wa" aria-label="Volver">${ic27('back')}</a><span class="w27ht"><b>Número no registrado</b></span></header><div class="w27qb">${emptyBox('No encontramos ese número','Este número no está en ninguna mesa ni en el banco de oradores. En producción el asistente responde: «Hola, este número no está registrado en Leadership Las Américas. Pídele a tu capitán que te agregue.»')}<a class="btn" href="#wa">Elegir otra persona</a></div></div>`;
 const tz=waTz(Q.ms);const ms=S.mensajes.filter(m=>m.conv===Q.conv&&m.estado!=='programado').sort((a,b)=>(a.enviado||a.cuando)<(b.enviado||b.cuando)?-1:(a.enviado||a.cuando)>(b.enviado||b.cuando)?1:0);
 for(const m of ms)if(m.dir==='out'&&m.estado==='enviado'&&m.codigo!=='LIBRE')waPatch('mensajes',m,{estado:'leído',leido:waNow().toISOString()});
 let dia='';const hilo=ms.map(m=>{const d=waYmd(m.enviado||m.cuando,tz);const sep=d!==dia?`<div class="w27day"><span>${esc(d===waYmd(waNow(),tz)?'Hoy':waDiaTxt(d))}</span></div>`:'';dia=d;return sep+burb27(m,tz,Q)}).join('');
 const v=waVentana(Q.conv,waNow());const h=waHoraL(waNow(),tz);const sil=h>=WA.silencio[0]||h<WA.silencio[1];
 const sub=Q.k==='o'?'Orador':Q.rol==='capmesa'?Q.p.rol+' · '+(Q.ms?.ciudad||''):Q.rol==='capcom'?'Capitán de '+Q.com:'Delegado · '+Q.com;
 const sug=Q.k==='o'?['Hola','¿Qué necesitan de mí?','Mi itinerario']:Q.rol==='capmesa'?['Hola','Crear evento','Semáforo','Informe']:Q.com===COM_FIN?['Hola','Registrar venta','Registrar gasto','Cerrar caja']:Q.com===COM_LOG?['Hola','Validar entrada','Asistencia']:Q.rol==='capcom'?['Hola','¿Cómo vamos?','Perseguir atrasadas']:['Hola','¿Qué me falta?','Listo','Pedir ayuda'];
 const sh=S.wa27.sheet&&S.mensajes.find(m=>m.id===S.wa27.sheet);
 return `<div class="w27c"><header class="w27ch"><a class="w27back" href="#wa" aria-label="Cambiar de persona">${ic27('back')}</a><span class="w27logo">LA</span><span class="w27ht"><b>Asistente Leadership</b><span>${sil?'Horario de silencio · respondo igual':'en línea'}</span></span><a class="w27port" href="#" data-a="w27Portal" data-id="${esc(num)}" title="Ver el registro en el portal">Portal</a></header>
 <div class="w27who"><span>Tú: <b>${esc(Q.nombre)}</b> · ${esc(sub)} · ${esc(Q.p?.telefono||Q.o?.whatsapp||'')}</span></div>
 <div class="w27body" id="w27Body"><div class="w27sys">${ic27('lock',13)} Los mensajes de este chat quedan registrados en el portal de Leadership. Nada sale de verdad: es un simulador.</div>${v?'<div class="w27sys ok">Ventana de 24 h abierta: las respuestas del asistente son gratis.</div>':''}${hilo||'<div class="w27sys">Escribe <b>hola</b> para empezar.</div>'}</div>
 <div class="w27sug" aria-label="Sugerencias para probar">${sug.map(s=>`<button type="button" data-a="w27Sug" data-id="${esc(s)}">${esc(s)}</button>`).join('')}</div>
 <form class="w27f" id="w27Form" data-num="${esc(num)}"><button type="button" class="w27clip" data-a="w27Clip" aria-label="Adjuntar">${ic27('clip')}</button><input id="w27In" autocomplete="off" placeholder="Mensaje" aria-label="Escribe un mensaje" value="${esc(S.wa27.draft[num]||'')}" maxlength="300"><button class="w27send" type="submit" aria-label="Enviar">${ic27('send')}</button></form>
 ${S.wa27.clip?`<div class="w27sheet" role="dialog" aria-label="Adjuntar"><div class="w27sbg" data-a="w27Cerrar"></div><div class="w27sp"><div class="w27grab"></div><div class="w27att"><button type="button" data-a="w27Adj" data-id="foto"><span class="w27ai cam">${ic27('cam')}</span>Foto</button><button type="button" data-a="w27Adj" data-id="doc"><span class="w27ai doc">${ic27('doc')}</span>Documento</button></div><p class="t3 xs" style="text-align:center;margin:10px 0 0">Simulado: se adjunta una imagen de prueba.</p></div></div>`:''}
 ${sh?sheet27(sh):''}</div>`}
function sheet27(m){let secs;if(m.i27&&m.i27.tipo==='lista')secs=m.i27.secs;else secs=[{t:'Opciones',filas:(m.botones||[]).map((b,i)=>({id:'old:'+i,t:cut27(b.t,LIM27.filaT),d:''}))}];
 return `<div class="w27sheet" role="dialog" aria-label="${esc(m.i27?.boton||'Opciones')}"><div class="w27sbg" data-a="w27Cerrar"></div><div class="w27sp"><div class="w27grab"></div><div class="w27sth"><button type="button" class="w27x" data-a="w27Cerrar" aria-label="Cerrar">✕</button><b>${esc(m.i27?.boton||'Opciones')}</b></div>
 ${secs.map(s=>`<div class="w27ss">${esc(s.t)}</div>${s.filas.map(f=>`<button type="button" class="w27row" data-a="w27Fila" data-id="${esc(m.id)}" data-r="${esc(f.id)}"><span><b>${esc(f.t)}</b>${f.d?`<span>${esc(f.d)}</span>`:''}</span><i class="w27rad" aria-hidden="true"></i></button>`).join('')}`).join('')}</div></div>`}
const scroll27=()=>setTimeout(()=>{const b=$('#w27Body');if(b)b.scrollTop=b.scrollHeight},20);

// ---------- preparación para producción (ROYAL o ?debug=1) ----------
/*CAT27*/
const CAT27=[
 // [nombre en Meta, código interno, categoría, cuerpo con {{n}}, ejemplo de variables, botones, cuándo sale]
 // Una plantilla por cada texto que arma el portal (el servidor saca las variables comparando el texto con el cuerpo).
 ["la_lanzamiento_delegado","LAN-01","UTILITY","Hola, {{1}}. Esta semana eres el delegado de {{2}} en «{{3}}» ({{4}}). Tienes {{5}} pendientes. Toca «¿Qué me falta?» para verlas.",["Laura", "Logística", "Super Meeting · Enero", "sáb 9 ene", "4 tareas"],["QR:¿Qué me falta?", "QR:No puedo esta semana"],"Al aprobar el evento o al lanzar la semana"],
 ["la_lanzamiento_aviso","LAN-01","UTILITY","Hola, {{1}}, {{2}}: se lanzó «{{3}}» ({{4}}). Tienes {{5}} en la plataforma; la primera, «{{6}}», vence el {{7}}. Revisa los detalles en la plataforma y avísame por aquí si necesitas ayuda.",["Laura", "delegado de Logística", "Super Meeting · Enero", "sáb 9 ene, 6:00 p. m., Hotel Tequendama", "4 tareas", "Lugar reservado", "19 dic"],["QR:¿Qué me falta?", "QR:No puedo esta semana"],"Al aprobar el evento (aviso de lanzamiento a cada delegado)"],
 ["la_delegado_asignado","LAN-01","UTILITY","Hola, {{1}}. Eres delegado de {{2}} en «{{3}}» ({{4}}). Tienes {{5}} pendientes. Toca «¿Qué me falta?» para verlas.",["Laura", "Logística", "Super Meeting · Enero", "sáb 9 ene", "4 tareas"],["QR:¿Qué me falta?", "QR:No puedo esta semana"],"Cuando el coordinador asigna un delegado en el portal"],
 ["la_lanzamiento_copia","LAN-02","UTILITY","Hola, {{1}}. Copia: esta semana {{2}} de {{3}} en «{{4}}»; {{5}}. No tienes que hacer nada: te aviso si algo se atrasa.",["Mateo", "Laura es el delegado", "Logística", "Super Meeting · Enero", "tiene 4 tareas hasta el 8 ene"],["QR:Ver tablero"],"Al lanzar el evento (coordinador)"],
 ["la_presupuesto_aprobar","FIN-01","UTILITY","Hola, {{1}}. {{2}} envió a Finanzas el presupuesto de «{{3}}» ({{4}}) para tu revisión. Total: {{5}}. {{6}} ¿Lo apruebas? Toca un botón para responder.",["Juan", "Paula Gómez", "Super Meeting · Enero", "sáb 9 ene", "COP 7.313.000", "Punto de equilibrio: 183 entradas. La meta cubre los costos."],["QR:Aprobar", "QR:Devolver"],"Cuando el capitán envía la ficha"],
 ["la_orador_invitacion","ORA-01","UTILITY","Hola, {{1}}. La mesa de {{2}} te invita como orador en «{{3}}», el {{4}} a las {{5}}. ¿Nos acompañas?",["Santiago", "Bogotá", "Super Meeting · Enero", "sáb 9 ene", "6:00 p. m. en Hotel Tequendama"],["QR:Confirmo", "QR:No puedo", "QR:Hablar con alguien"],"Al aprobar el evento"],
 ["la_orador_recordatorio","ORA-01","UTILITY","Hola, {{1}}, te escribimos de nuevo por «{{2}}» ({{3}}). ¿Puedes confirmarnos con un toque?",["Santiago", "Super Meeting · Enero", "sáb 9 ene"],["QR:Confirmo", "QR:No puedo", "QR:Hablar con alguien"],"48 h sin respuesta del orador"],
 ["la_orador_material","ORA-02","UTILITY","¡Gracias por confirmar, {{1}}! Para el flyer y la tarima necesitamos tu foto en buena calidad, el título de tu charla y tus diapositivas, a más tardar el {{2}}. Puedes responder aquí mismo.",["Santiago", "30 dic"],["QR:Ya lo envío", "QR:Necesito más tiempo"],"Al confirmar el orador"],
 ["la_orador_encargado","ORA-03","UTILITY","Hola, {{1}}. Tu encargado de Atención al orador es {{2}}. Coordina tu llegada, transporte y hospedaje. Lo que pidan los demás comités te llega por este chat, en un solo mensaje al día.",["Santiago", "Sofía Castillo (WhatsApp +57 300 000 0000)"],["QR:Recibido"],"Al confirmar el orador"],
 ["la_encargado_orador","ORA-03","UTILITY","Hola, {{1}}. {{2}} confirmó para «{{3}}». Eres su encargado: escríbele para coordinar llegada y hospedaje. Su WhatsApp: {{4}}. Los demás comités le piden cosas solo por el asistente (ventanilla única).",["Sofía", "Santiago Montoya", "Super Meeting · Enero", "+57 300 000 0010"],["QR:Recibido"],"Al confirmar el orador (a su encargado)"],
 ["la_orador_llegada","ORA-04","UTILITY","Hola, {{1}}. Mañana es «{{2}}». Apertura {{3}}, tu intervención {{4}}. Lugar: {{5}} Avísame cuando vayas en camino.",["Santiago", "Super Meeting · Enero", "5:30 p. m.", "6:00 p. m.", "Hotel Tequendama, Cra. 10 #26-21. Sofía Castillo te espera."],["QR:Voy en camino", "QR:Llegué"],"Víspera del evento, 10 a. m."],
 ["la_orador_dia","ORA-04","UTILITY","Buenos días, {{1}}. Hoy es «{{2}}». Toca un botón cuando salgas y cuando llegues.",["Santiago", "Super Meeting · Enero"],["QR:Voy en camino", "QR:Llegué"],"Día del evento, 8 a. m."],
 ["la_orador_en_camino","ORA-04","UTILITY","Hola, {{1}}. Aviso del asistente: {{2}} va en camino.",["Sofía", "Santiago Montoya"],[],"Cuando el orador toca «Voy en camino» (a su encargado)"],
 ["la_orador_llego","ORA-04","UTILITY","Hola, {{1}}. Aviso del asistente: {{2}} ya llegó a {{3}}. Sal a recibirlo y acompáñalo hasta su lugar.",["Sofía", "Santiago Montoya", "Hotel Tequendama"],[],"Cuando el orador toca «Llegué» (a su encargado)"],
 ["la_orador_itinerario","ORA-05","UTILITY","Hola, {{1}}. Este es tu itinerario para la Visita a {{2}}:\n{{3}}\nCada cambio te llega por aquí.",["Santiago", "Bogotá", "vie 8 ene: llegada · sáb 9 ene, 4:30 p. m.: prueba de sonido · sáb 9 ene, 6:00 p. m.: evento"],["QR:Recibido", "QR:Tengo una pregunta"],"Día −10 (Visita)"],
 ["la_orador_cambio","ORA-06","UTILITY","Hola, {{1}}. {{2}} no puede estar en «{{3}}» ({{4}}). ¿Puedes tomar el evento? Tienes {{5}} horas para responder.",["Mariana", "Carolina Vargas", "Super Meeting · Enero", "sáb 9 ene, 6:00 p. m.", "48"],["QR:Acepto", "QR:No puedo"],"Cambio de orador (al suplente)"],
 ["la_orador_pedidos_dia","ORA-07","UTILITY","Hola, {{1}}. Para «{{2}}» los comités necesitan:\n{{3}}\nRespóndeme por aquí con todo junto; yo se lo entrego a cada comité. Lo que ya enviaste no te lo vuelvo a pedir.",["Santiago", "Super Meeting · Enero", "1) Diapositivas · Audiovisuales · 2) Canción de entrada · Audiovisuales"],["QR:Envío todo hoy", "QR:Necesito ayuda"],"Ventanilla única: máx. 1 al día, 9 a. m."],
 ["la_entrega_orador","ORA-08","UTILITY","Hola, {{1}}. {{2}} envió lo que pidió {{3}}: {{4}}. Ya está en la plataforma.",["Andrés", "Santiago Montoya", "Audiovisuales", "Diapositivas"],[],"Cuando el orador responde la ventanilla"],
 ["la_entrega_orador_chat","ORA-08","UTILITY","Hola, {{1}}. {{2}} envió {{3}} por WhatsApp. Ya está en la plataforma.",["Andrés", "Santiago Montoya", "sus diapositivas"],[],"Cuando el orador manda material por el asistente"],
 ["la_flyer_aprobar","COM-01","UTILITY","Hola, {{1}}. {{2}} confirmó y el flyer de «{{3}}» está listo para revisar. ¿Lo apruebas para publicarlo en la Cartelera?",["Andrés", "Santiago Montoya", "Super Meeting · Enero"],["QR:Aprobar flyer", "QR:Pedir cambio"],"Al confirmar el orador"],
 ["la_tarea_recordatorio","TAR-01","UTILITY","Hola, {{1}}. Te recuerdo que mañana vence la tarea «{{2}}» del comité {{3}} para «{{4}}». Cuando esté lista, toca Listo.",["Laura", "Montaje confirmado", "Logística", "Super Meeting · Enero"],["QR:Listo", "QR:No puedo esta semana", "QR:¿Qué me falta?"],"Día antes del vencimiento"],
 ["la_tarea_vencida","TAR-01","UTILITY","Hola, {{1}}. La tarea *{{2}}* ({{3}}) de «{{4}}» venció el {{5}}. ¿Me confirmas hoy si quedó lista? Responde *listo* o *no puedo*.",["Laura", "Montaje confirmado", "Logística", "Super Meeting · Enero", "4 ene"],["QR:Listo", "QR:No puedo esta semana", "QR:¿Qué me falta?"],"Cuando un capitán toca «Perseguir atrasadas»"],
 ["la_tarea_atraso","TAR-02","UTILITY","Hola, {{1}}. «{{2}}» de {{3}} venció ayer ({{4}}) y {{5}} no la ha marcado. ¿Le escribes o reasignamos?",["Mateo", "Montaje confirmado", "Logística", "4 ene", "Laura"],["QR:Reasignar", "QR:Ver tablero"],"Día +1 al coordinador"],
 ["la_tarea_atraso_capitan","TAR-02","UTILITY","Hola, {{1}}. La tarea «{{2}}» del comité {{3}} para «{{4}}» lleva 2 días vencida. Delegado a cargo: {{5}}. Puedes reasignarla o escribirle.",["Paula", "Montaje confirmado", "Logística", "Super Meeting · Enero", "Laura; coordinador: Mateo Salazar"],["QR:Reasignar", "QR:Ver tablero"],"Día +2 al capitán"],
 ["la_tarea_reemplazo","TAR-03","UTILITY","Hola, {{1}}. {{2}} no puede esta semana con {{3}} en «{{4}}». ¿Quién lo reemplaza?",["Mateo", "Laura", "Logística", "Super Meeting · Enero"],[],"Cuando el delegado responde «No puedo»"],
 ["la_tarea_reemplazo_sin_equipo","TAR-03","UTILITY","Hola, {{1}}. {{2}} no puede esta semana con {{3}} en «{{4}}». ¿Quién lo reemplaza? No hay más integrantes: agrégalos en la plataforma.",["Mateo", "Laura", "Logística", "Super Meeting · Enero"],[],"«No puedo» y el comité no tiene más integrantes"],
 ["la_semaforo_diario","CAP-01","UTILITY","Buenos días, {{1}}. Este es el semáforo de hoy para «{{2}}» ({{3}}):\n{{4}}\nEscribe *menú* para ver el detalle o toca un botón.",["Paula", "Super Meeting · Enero", "sáb 9 ene", "🟢 5 al día · 🔴 1 atrasado (Audiovisuales) · Por aprobar: 3 tareas. · Ventas: 64 de 150."],["QR:Aprobar listas", "QR:Ver tablero"],"7 a. m. al capitán de mesa"],
 ["la_venta_3_dias","CAP-01","UTILITY","Hola, {{1}}. A 3 días de «{{2}}» van {{3}} de {{4}} entradas (faltan {{5}}). Reenvía la tarjeta a los grupos de la mesa.",["Paula", "Super Meeting · Enero", "64", "150", "86"],["QR:Aprobar listas", "QR:Ver tablero"],"Día −3 si las ventas van por debajo de la meta"],
 ["la_sala_resumen","SAL-01","UTILITY","Buenos días, equipo de «{{1}}» ({{2}}).\n{{3}}\nEscribe *menú* para ver el detalle.",["Super Meeting · Enero", "faltan 12 días", "🟢 5 al día · 🔴 Audiovisuales"],[],"Grupo oficial (≤8) a las 7 a. m. · la API de Meta no escribe a grupos: queda en el portal"],
 ["la_dia_minuto","DIA-01","UTILITY","Hola, {{1}}. Mañana es «{{2}}». Este es el minuto a minuto del evento:\n{{3}}\nTu hora de llegada ({{4}}): {{5}}. Si tienes una duda, escríbeme por aquí.",["Laura", "Super Meeting · Enero", "5:30 p. m. apertura · 6:00 p. m. bienvenida · 6:15 p. m. orador", "Logística", "4:30 p. m."],["QR:Recibido"],"Víspera, 6 p. m."],
 ["la_dia_bloque","DIA-01","UTILITY","En 10 minutos: {{1}} ({{2}}). {{3}}\nSi algo falla, escribe *ayuda*.",["Bienvenida", "6:00 p. m.", "Micrófono 1 listo y luces de tarima"],["QR:Recibido"],"10 min antes de cada bloque del día"],
 ["la_encuesta_orador","CIE-01","UTILITY","Gracias, {{1}}, por acompañarnos en «{{2}}». ¿Cómo te atendimos?",["Santiago", "Super Meeting · Enero"],["QR:5 · Excelente", "QR:4 · Bien", "QR:3 o menos"],"Día +1, 10 a. m. (orador)"],
 ["la_encuesta","CIE-01","UTILITY","Gracias por venir a «{{1}}». Califica el evento con un toque.",["Super Meeting · Enero"],["QR:5 · Excelente", "QR:4 · Bien", "QR:3 o menos"],"Día +1, 10 a. m. (asistentes; envío a listas: pendiente)"],
 ["la_informe_evento","CIE-02","UTILITY","Hola, {{1}}. Informe de «{{2}}»: {{3}}. Lo vemos en la reunión de mesa.",["Paula", "Super Meeting · Enero", "131 asistentes de una meta de 150 (140 con entrada), recaudo COP 5.240.000, tareas a tiempo 86%"],["QR:Ver informe"],"Día +1, 11 a. m."],
 ["la_orador_sin_respuesta","HUM-01","UTILITY","Hola, {{1}}. {{2}} lleva 48 horas sin responder la invitación a «{{3}}». Le escribí otra vez; si no contesta, conviene llamarlo o pasar al suplente.",["Andrés", "Santiago Montoya", "Super Meeting · Enero"],[],"48 h sin respuesta del orador (al coordinador de Oradores)"],
 ["la_paso_persona","HUM-01","UTILITY","Hola, {{1}}. {{2}} pidió hablar con una persona sobre «{{3}}»: «{{4}}». ¿Le escribes?",["Mateo", "Laura", "Super Meeting · Enero", "No encuentro el contacto del salón"],[],"Escalamiento"],
 ["la_visita_invitacion","VIS-01","UTILITY","Hola, {{1}}. Te invitamos a {{2}} con {{3}} durante su Visita: {{4}}. Confirma en Mi día de la plataforma.",["Laura", "la cena con los Diamantes", "Santiago Montoya", "dom 10 ene, 7:30 p. m."],["QR:Recibido"],"Visita: invitación a un momento del itinerario"],
 ["la_mensaje_nuevo","AVISO","UTILITY","Hola, {{1}}. Tienes un mensaje nuevo sobre «{{2}}» en Leadership Las Américas. Toca «Ver mensaje» para leerlo aquí.",["Laura", "Super Meeting · Enero"],["QR:Ver mensaje"],"Respaldo: cualquier aviso que no cuadra con otra plantilla (cambio de orador por comité, avisos del capitán). Al tocar, llega el texto completo"],
 ['la_venta_lanzamiento','VEN-01','MARKETING','¡Ya está a la venta! «{{1}}» con {{2}} · {{3}}, {{4}}. Entradas: {{5}}\nNos vemos allá.',['Super Meeting · Enero','Santiago Montoya','sáb 9 ene','6:00 p. m.','https://…/pagina/…'],['URL:Comprar entrada','QR:Dejar de recibir'],'Al aprobar el flyer (lista de difusión, solo suscritos)'],
 ['la_venta_semana','VEN-02','MARKETING','Falta una semana para «{{1}}» con {{2}}. Asegura tu entrada: {{3}}\nNos vemos allá.',['Super Meeting · Enero','Santiago Montoya','https://…'],['URL:Comprar entrada','QR:Dejar de recibir'],'Día −7'],
 ['la_venta_cupos','VEN-03','MARKETING','Quedan {{1}} cupos para «{{2}}», en 3 días. {{3}}\nNos vemos allá.',['42','Super Meeting · Enero','https://…'],['URL:Comprar entrada','QR:Dejar de recibir'],'Día −3'],
 ['la_venta_manana','VEN-04','MARKETING','Mañana es «{{1}}». Última oportunidad: {{2}}\nNos vemos allá.',['Super Meeting · Enero','https://…'],['URL:Comprar entrada','QR:Dejar de recibir'],'Día −1'],
 ['la_venta_hoy','VEN-05','MARKETING','Hoy es «{{1}}», {{2}}. Te esperamos en {{3}}. Entrada aquí: {{4}}\nNos vemos allá.',['Super Meeting · Enero','6:00 p. m.','Hotel Tequendama','https://…'],['URL:Comprar entrada','QR:Dejar de recibir'],'Día del evento 8 a. m.'],
 ['la_boleta','BOL-01','UTILITY','Hola, {{1}}. Tu boleta para «{{2}}» ({{3}}) es la {{4}}. Muéstrala en la puerta.',['Pedro','Super Meeting · Enero','sáb 9 ene','LA-7K2M9Q'],['URL:Ver boleta'],'Al emitir una boleta (en línea o venta de Finanzas)'],
 ['la_caja_cerrada','CAJ-01','UTILITY','Hola, {{1}}. Finanzas cerró la caja de «{{2}}»: ingresos {{3}}, gastos {{4}}, resultado {{5}}. El cierre completo quedó en la plataforma.',['Paula','Super Meeting · Enero','COP 5.240.000','COP 4.100.000','COP 1.140.000'],['URL:Ver cierre'],'Al cerrar la caja'],
 ['la_gasto_aprobar','GAS-01','UTILITY','Hola, {{1}}. Nuevo gasto por aprobar en «{{2}}»: {{3}}, registrado por {{4}}. Revísalo en la plataforma para aprobarlo o devolverlo.',['Juan','Super Meeting · Enero','Lugar COP 3.200.000 (Hotel Tequendama)','Mateo Salazar'],[],'Al registrar un gasto'],
 ['la_verificar_numero','AUT-01','AUTHENTICATION','{{1}} es tu código para vincular este número a Leadership Las Américas.',['482913'],['COPY_CODE:Copiar código'],'Alta de un número nuevo (opcional)']];
/*FIN_CAT27*/
const INTL27=()=>INT27.map(([k,fr])=>[k,fr]);
function prod27(){const t=WA.tarifa;const row=x=>`<tr><td><code>${esc(x[0])}</code><div class="t3 xs">${esc(x[1])}</div></td><td><span class="pill ${x[2]==='MARKETING'?'p-w':x[2]==='AUTHENTICATION'?'p-h':'p-r'}">${esc(x[2])}</span></td><td>${esc(x[3])}<div class="t3 xs">Ej.: ${esc(x[4].map((v,i)=>'{{'+(i+1)+'}}='+v).join(' · '))}</div></td><td>${esc(x[5].map(b=>b.replace(/^(QR|URL|COPY_CODE):/,(m,k)=>({QR:'Respuesta: ',URL:'Enlace: ',COPY_CODE:'Copiar código: '})[k])).join(' · ')||'—')}</td><td class="t2 xs">${esc(x[6])}</td></tr>`;
 const ok=S.portal==='central'||DEBUG26;
 return `<div class="w27prod"><header class="w27qh"><a class="w27back" href="#wa" aria-label="Volver">${ic27('back')}</a><span class="w27logo">LA</span><span class="w27ht"><b>Preparación para producción</b><span>WhatsApp como interfaz principal</span></span></header><div class="w27pb">
 ${ok?'':`<div class="wwarn">Esta página es para el portal ROYAL (o con <code>?debug=1</code>).</div>`}
 <h1>WhatsApp en producción</h1><p class="t2">Lo que hay que montar y enviar a Meta para que el asistente funcione de verdad. Versión en texto: <code>whatsapp-produccion.md</code>.</p>
 <h2>1 · Arquitectura (webhook)</h2><ol class="w27ol"><li><b>WhatsApp Cloud API</b> (número de Leadership verificado en Meta Business) envía cada mensaje entrante al <b>webhook</b>.</li><li><b>Supabase Edge Function</b> <code>wa-webhook</code>: verifica la firma <code>X-Hub-Signature-256</code> con el App Secret, responde 200 en &lt; 5 s y encola el trabajo (tabla <code>wa_entrantes</code>, idempotente por <code>message.id</code>).</li><li><b>Identidad = número</b>: <code>wa_id</code> del remitente → <code>personas.telefono</code> / <code>oradores.whatsapp</code> normalizados a E.164. Número desconocido → respuesta fija «pídele a tu capitán que te agregue». Sin login.</li><li><b>Intención</b>: botones y filas de lista traen su <code>id</code> (sin IA). El texto libre pasa por <b>Claude Haiku</b> como clasificador con salida JSON cerrada (lista blanca de intenciones por rol); si no es del dominio, respuesta fija.</li><li><b>Acción</b>: la misma lógica del portal escribe en las mismas tablas (eventos, tareas, registros, gastos, cierres, evaluaciones) + bitácora <code>wa_acciones</code>. El portal se actualiza en tiempo real (Supabase Realtime).</li><li><b>Salida</b>: <code>POST /{phone-number-id}/messages</code>. Respuestas dentro de la ventana de 24 h = texto o interactivos (gratis). Fuera de la ventana = solo plantillas aprobadas. Un <b>cron</b> (pg_cron cada 5 min) corre el motor de fechas (recordatorios, semáforo 7 a. m., ventanilla 9 a. m.) con las reglas de silencio y tope.</li><li><b>Medios</b>: fotos de comprobantes y evidencias llegan como <code>media_id</code>; la función las descarga con el token y las guarda en Supabase Storage (bucket privado, URL firmada en el portal).</li></ol>
 <h2>2 · Reglas</h2><ul class="w27ol"><li><b>Ventana de 24 h</b>: después de que la persona escribe, todo lo que responde el asistente es gratis y puede ser texto libre o interactivo (botones ≤3 de ≤20 caracteres; listas ≤10 filas, título de fila ≤24, descripción ≤72). Fuera de la ventana solo plantillas.</li><li><b>Horario de silencio</b>: ${WA.silencio[0]-12}:00 p. m. a ${WA.silencio[1]}:00 a. m. hora de la mesa; lo programado se corre a las 7:00 a. m. (salvo el día del evento).</li><li><b>Tope</b>: ${WA.tope} plantillas por persona al día (no cuentan las respuestas dentro de la ventana ni el día del evento).</li><li><b>Ventanilla única</b> al orador: un solo mensaje combinado al día (9 a. m.).</li><li><b>Sala del evento</b>: máximo ${WA.salaMax} personas.</li><li><b>Idioma</b> de todas las plantillas: <code>es_CO</code>.</li><li><b>Política de Meta</b>: desde el <b>15 de enero de 2026</b> WhatsApp Business no permite chatbots de IA de propósito general. Este asistente es de tareas: solo eventos de Leadership; lo demás se redirige.</li></ul>
 <h2>3 · Costos por mensaje (Colombia)</h2><table class="w27t"><tr><th>Tipo</th><th>Precio</th></tr><tr><td>Plantilla de utilidad fuera de la ventana</td><td>US$ ${t.utility}</td></tr><tr><td>Plantilla de marketing</td><td>US$ ${t.marketing}</td></tr><tr><td>Plantilla de utilidad dentro de la ventana de 24 h</td><td>Gratis</td></tr><tr><td>Respuestas del asistente (texto, botones, listas) dentro de la ventana</td><td>Gratis</td></tr><tr><td>Autenticación</td><td>Según tabla vigente de Meta</td></tr></table><p class="t3 xs">Precios por mensaje entregado; revisar la tabla de Meta antes de lanzar.</p>
 <h2>4 · Plantillas para enviar a Meta (${CAT27.length})</h2><div class="w27tw"><table class="w27t"><tr><th>Nombre</th><th>Categoría</th><th>Cuerpo (es_CO)</th><th>Botones</th><th>Cuándo</th></tr>${CAT27.map(row).join('')}</table></div>
 <h2>5 · Intenciones del asistente (${INT27.length})</h2><div class="w27tw"><table class="w27t"><tr><th>Intención</th><th>Frases de ejemplo</th></tr>${INTL27().map(([k,f])=>`<tr><td><code>${esc(k)}</code></td><td class="t2 sm">${esc(f.slice(0,6).join(' · '))}</td></tr>`).join('')}</table></div>
 <h2>6 · Pendiente antes de lanzar</h2><ul class="w27ol"><li>Verificar el negocio en Meta y registrar el número (no puede estar en la app de WhatsApp).</li><li>Enviar las ${CAT27.length} plantillas y esperar aprobación (24–48 h).</li><li>Cargar los números de todas las personas en formato E.164 y pedir su aceptación (opt-in) para recibir mensajes.</li><li>Lista de difusión: solo personas que se suscribieron; botón «Dejar de recibir» en cada marketing.</li><li>Pruebas con el número de prueba de Meta antes del número real.</li></ul></div></div>`}

// ---------- el portal también lleva a WhatsApp (recomendado) ----------
function cta27(p,txt){const tel=p?.telefono||'';return `<a class="w27cta" href="#wa${tel?'/'+esc(dig27(tel)):''}">${sv18('wa',22)}<span><i class="w27rec">Recomendado</i><b>Trabajar por WhatsApp</b><span>${esc(txt||'Tu asistente te avisa y tú respondes desde el chat. El portal queda como registro.')}</span></span><span class="w27go" aria-hidden="true">›</span></a>`}
function evCard27(e){const L=S.waAcciones.filter(x=>x.eventoId===e.id).sort((a,b)=>a.cuando<b.cuando?1:-1);if(!L.length)return '';const tz=waTzEv(e);
 return `<section class="card w27evc"><div class="ch"><h2>Hecho por WhatsApp</h2><span class="pill p-h">${L.length}</span></div><div class="w27evl">${L.slice(0,8).map(x=>`<div class="w27evr"><b>${esc(x.accion)}</b><span class="t2 xs">${esc(jn(x.porNombre,x.detalle))} · ${esc(waCuando(x.cuando,tz))}</span></div>`).join('')}</div></section>`}
function post27(){const app=$('#app');if(!app)return;const b=document.body;
 if(b.classList.contains('gate')){if(!app.querySelector('.w27cta')){const h=app.querySelector('h1');const tgt=h?h.parentElement:app.firstElementChild;if(tgt)(h||tgt).insertAdjacentHTML(h?'afterend':'afterbegin',cta27(null,'Escribe al asistente desde tu número y haz todo por chat. Sin usuario ni contraseña.'))}return}
 if(b.classList.contains('pub'))return;const v=h023();
 if(v==='yo'&&enMesa()&&!app.querySelector('.w27cta')){const p=yo18();const hd=app.querySelector('.s22h');const nx=hd&&hd.nextElementSibling;if(hd)(nx&&nx.classList.contains('cierre26')?nx:hd).insertAdjacentHTML('afterend',cta27(p));else app.insertAdjacentHTML('afterbegin',cta27(p))}
 if(v==='interno'&&!enMesa()&&!app.querySelector('.w27prodc'))app.insertAdjacentHTML('beforeend',`<a class="w27cta w27prodc" href="#wa-prod">${ic27('doc',22)}<span><b>WhatsApp · preparación para producción</b><span>Webhook, identidad por número, plantillas para Meta, ventana de 24 h, silencio y costos</span></span></a>`);
 if(v==='evento'){const e=evento();if(e&&!evAjeno(e)){if(!app.querySelector('.w27evc')){const c=evCard27(e);const st=app.querySelector('.wa-evc')||app.querySelector('.estc');if(c&&st)st.insertAdjacentHTML('afterend',c)}
   // evidencias por WhatsApp pegadas a cada tarea
   for(const t of tEv27(e)){if(!t.evidencias||!t.evidencias.length)continue;const el=app.querySelector(`[data-id="${CSS.escape(t.id)}"]`);const row=el&&(el.closest('.rw,.tk,li,.s22t,.d24t,.ckr')||el.parentElement);if(row&&!row.querySelector('.w27ev'))row.insertAdjacentHTML('beforeend',`<span class="w27ev">${t.evidencias.slice(-3).map(x=>`<img alt="Prueba enviada por WhatsApp" src="${esc(x.src)}">`).join('')}<span class="t2 xs">${pl(t.evidencias.length,'foto','fotos')} por WhatsApp</span></span>`)}}}}

// ---------- envoltura final de render() ----------
{const render26=render;
 render=function(){const r=ruta27();const b=document.body;
  if(!r){b.classList.remove('wa27');render26();try{if(S.loaded)post27()}catch(err){console.warn('w27',err)}return}
  b.classList.remove('gate');b.classList.add('pub','wa27');b.dataset.vista='wa';try{cerrarMas18()}catch(_){}
  if(!S.loaded){$('#app').innerHTML='<p class="t2" style="padding:40px">Cargando…</p>';return}
  try{waSync()}catch(_){}
  $('#app').innerHTML=r.k==='quien'?quien27():r.k==='prod'?prod27():chat27(r.num);if(r.k==='chat'){scroll27();S.wa27.n=S.mensajes.length}}}

// ---------- acciones ----------
async function tap27(num,inp){const ses=S.wa27;ses.sheet=null;ses.clip=false;await entrada27(num,inp);render();scroll27()}
const num27=()=>{const r=ruta27();return r&&r.k==='chat'?r.num:''};
Object.assign(A,{
 w27Btn:async el=>{const m=S.mensajes.find(x=>x.id===el.dataset.id);const b=m?.i27?.bts?.[+el.dataset.i];if(!b||m.r27u)return;waPatch('mensajes',m,{r27u:b.t});await tap27(num27(),{id:b.id,lbl:b.t})},
 w27Url:el=>{const m=S.mensajes.find(x=>x.id===el.dataset.id);const b=m?.i27?.bts?.[+el.dataset.i];if(!b)return;const Q=ctx27(num27());if(Q&&Q.p)P23.como(Q.p.id);if(b.ev){eventoId=b.ev;ls.set('la-evento',b.ev);S.evTab='informe'}location.hash=(b.url||'#evento').replace(/^#/,'');scrollTo(0,0)},
 w27Lista:el=>{S.wa27.sheet=el.dataset.id;render()},
 w27Cerrar:()=>{S.wa27.sheet=null;S.wa27.clip=false;render()},
 w27Fila:async el=>{const m=S.mensajes.find(x=>x.id===el.dataset.id);if(!m)return;const r=el.dataset.r;
  if(r.startsWith('old:')){S.wa27.sheet=null;return A.w27Old({dataset:{id:m.id,i:r.slice(4)}})}
  const f=m.i27?.secs?.flatMap(s=>s.filas).find(x=>x.id===r);if(!f)return;waPatch('mensajes',m,{r27u:f.t});await tap27(num27(),{id:f.id,lbl:f.t})},
 // botones de las plantillas del motor (LAN-01, TAR-01, FIN-01, ORA-01…): hacen la acción real de whatsapp.js
 w27Old:async el=>{const m=S.mensajes.find(x=>x.id===el.dataset.id);if(!m)return;const b=(m.botones||[])[+el.dataset.i];if(!b||m.estado==='respondido')return;S.wa27.sheet=null;
  if(['verEv','verInf','irFlyer'].includes(b.k)){const Q=ctx27(num27());if(Q&&Q.p)P23.como(Q.p.id);const e=S.eventos.find(x=>x.id===m.eventoId);if(e){eventoId=e.id;ls.set('la-evento',e.id);S.evTab=b.k==='verInf'?'informe':b.k==='irFlyer'?'flyer':'resumen'}location.hash='evento';return}
  waEntrada(m,b.t);waPatch('mensajes',m,{estado:'respondido',respuesta:b.t,respondido:waNow().toISOString()});mix();
  try{const res=await waAccion(m,b);if(res&&res.r){const re=waResponder(m,res.r,res.bts);if(res.bts&&res.bts.length){}}const Q=ctx27(num27());if(Q&&m.eventoId)Q.ses.evId=m.eventoId;if(Q&&res&&res.r)log27(Q,S.eventos.find(x=>x.id===m.eventoId),'Respondió «'+b.t+'»',m.codigo)}catch(err){waResponder(m,'No pude hacerlo desde aquí. Ábrelo en la plataforma.')}
  mix();waSync();render();scroll27()},
 w27Sug:el=>{const i=$('#w27In');if(i)i.value=el.dataset.id;const f=$('#w27Form');if(f)f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event('submit',{cancelable:true}))},
 w27Clip:()=>{S.wa27.clip=!S.wa27.clip;render()},
 w27Adj:async el=>{const num=num27();const Q=ctx27(num);if(!Q)return;const k=el.dataset.id;const t=Q.ses.flow==='gasto'||Q.ses.flow==='venta'?'Comprobante':Q.k==='o'?'Material del orador':'Prueba de tarea';
  const adj=k==='foto'?{tipo:'foto',src:foto27(t,Q.nombre),nombre:'IMG-'+uid().slice(-5).toUpperCase()+'.jpg'}:{tipo:'doc',src:foto27('Documento','presentacion.pdf'),nombre:'presentacion.pdf'};await tap27(num,{adj})},
 w27Portal:el=>{const Q=ctx27(el.dataset.id);if(Q&&Q.p){P23.como(Q.p.id);const e=Q.e;if(e){eventoId=e.id;ls.set('la-evento',e.id);S.evTab='resumen';location.hash='evento'}else location.hash='yo'}else location.hash=enMesa()?'yo':'interno';scrollTo(0,0)}});
document.addEventListener('submit',async ev=>{const f=ev.target;
 if(f.id==='w27Num'){ev.preventDefault();const v=$('#w27NumIn')?.value||'';const Q=q27(v);if(!Q){const er=$('#w27NumErr');if(er)er.textContent='Ese número no está registrado en ninguna mesa ni en el banco de oradores.';return}location.hash='wa/'+dig27(v);return}
 if(f.id!=='w27Form')return;ev.preventDefault();const i=$('#w27In');const t=(i?.value||'').trim().slice(0,300);if(!t)return;const num=f.dataset.num;S.wa27.draft[num]='';i.value='';await tap27(num,{txt:t});setTimeout(()=>$('#w27In')?.focus({preventScroll:true}),30)});
document.addEventListener('input',ev=>{if(ev.target.id==='w27In'){const f=$('#w27Form');if(f)S.wa27.draft[f.dataset.num]=ev.target.value}if(ev.target.id==='w27Q'){S.wa27.q=ev.target.value;const c=ev.target.selectionStart;render();const x=$('#w27Q');if(x){x.focus();try{x.setSelectionRange(c,c)}catch(_){}}}});
document.addEventListener('change',ev=>{if(ev.target.id==='w27Mesa'){S.wa27.mesa=ev.target.value;render()}});
// si llega algo nuevo mientras el chat está abierto (motor de fechas cada minuto), se pinta
setInterval(()=>{const r=ruta27();if(!r||r.k!=='chat'||!S.loaded||document.hidden)return;try{waSync()}catch(_){}if(S.mensajes.length!==S.wa27.n&&document.activeElement?.id!=='w27In')render()},15000);

// Acceso para pruebas automáticas
window.WA27={S,LIM27,CAT27,INT27,q27,ctx27,int27,entrada:entrada27,plata:plata27,fecha:fecha27,hora:hora27,lim:lim27,viol:()=>S.wa27.viol.slice(),reset:()=>{S.wa27.ses={};S.wa27.viol=[]}};
