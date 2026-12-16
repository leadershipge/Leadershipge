// ===== Sprint 8 · Modo demostración: simular un evento completo (Fix21) =====
// Recorre en pantalla el ciclo de un Super Meeting en la mesa de EJEMPLO de Bogotá: ficha, aprobación de Finanzas,
// orador titular que rechaza por WhatsApp y suplente que confirma, Visita, flyer y venta, boletas, comités, día del
// evento (escáner), cierre (gastos, caja, encuesta, evaluación, informe, reunión) y portal central.
// TODO va a la memoria del navegador: el evento y todo lo que cuelga de él tienen id «demo-…» y mesaId de ejemplo, así que
// put/upd/waSet/lgPut los guardan en D (nunca en la base). No cambia localStorage salvo la identidad de la mesa de ejemplo
// (que se restaura) y la lista sin internet del evento de ejemplo (que se borra al cerrar). Al cerrar se borra todo.
// No mueve el reloj: para el día del evento y el cierre corre la FECHA del evento de ejemplo (a hoy y luego a ayer).
const DM={on:false,pausa:false,cancel:false,i:-1,log:[],id:'',prev:null};
const DM_PASOS=[
 ['Ficha del evento','El capitán arma la ficha: lugar del directorio, boletería y presupuesto con referencias.'],
 ['Finanzas aprueba','Otra persona, de Finanzas, aprueba: se crean las tareas, los avisos y los WhatsApp.'],
 ['Oradores','El titular toca «No puedo» en WhatsApp; el suplente pasa a titular y toca «Acepto».'],
 ['Visita del orador','Atención al orador arma llegada, hotel, cena con los Diamantes y reunión privada.'],
 ['Flyer y venta','Comunicaciones aprueba el flyer: el evento entra en VENTA y sale en la Cartelera.'],
 ['Boletas','3 compras en línea y 1 venta por Nequi de Finanzas, todas con boleta firmada.'],
 ['Comités','Cada comité marca sus tareas; una llega tarde y el semáforo lo muestra.'],
 ['Día del evento','Escáner: 3 entradas, una YA USADA, una INVÁLIDA y una sin internet que se sincroniza.'],
 ['Cierre','Gastos aprobados, caja cerrada, calificaciones, encuesta, evaluación, informe y reunión.'],
 ['Portal central','Las métricas, tendencias, costos de WhatsApp y Aprender ya incluyen el evento.']];
class DMStop extends Error{}
const dmSleep=ms=>new Promise(r=>setTimeout(r,ms));
async function dmEspera(ms){let t=0;while(t<ms||DM.pausa){if(DM.cancel)throw new DMStop('stop');await dmSleep(100);if(!DM.pausa)t+=100}}
function dmPanel(){let el=$('#dm21');if(!el){el=document.createElement('aside');el.id='dm21';el.className='dm21';el.setAttribute('role','dialog');el.setAttribute('aria-label','Modo demostración');document.body.appendChild(el)}
 const fin=DM.i>=DM_PASOS.length;
 el.innerHTML=`<div class="dm-h"><span class="eb g">Modo demostración</span><span class="t3 xs">Mesa de ejemplo · en memoria</span></div>
 <ol class="dm-l">${DM_PASOS.map(([t,d],i)=>{const st=i<DM.i||fin?'ok':i===DM.i?'now':'next';return `<li class="dm-s ${st}"><span class="dm-i" aria-hidden="true">${st==='ok'?'✓':st==='now'?'<i></i>':i+1}</span><span><b>${esc(t)}</b>${st==='now'?`<span class="t2 xs">${esc(d)}</span>`:''}</span></li>`}).join('')}</ol>
 <div class="dm-c" aria-live="polite">${esc(DM.log[DM.log.length-1]||'')}</div>
 <div class="dm-b">${fin?`<button type="button" class="btn s pri" data-a="dmInforme">Ver el informe</button><button type="button" class="btn s" data-a="dmCerrar">Cerrar y borrar</button>`:`<button type="button" class="btn s" data-a="dmPausa">${DM.pausa?'Seguir':'Pausar'}</button><button type="button" class="btn s gh" data-a="dmCerrar">Detener</button>`}</div>`}
const dmDi=t=>{DM.log.push(t);dmPanel()};
function dmIr(h,tab){if(tab){eventoId=DM.id;S.evTab=tab}if(location.hash.slice(1)===h)render();else location.hash=h;setTimeout(()=>{render();scrollTo(0,0)},30)}
const dmEv=()=>S.eventos.find(e=>e.id===DM.id);
const dmTs=()=>S.tareas.filter(t=>t.eventoId===DM.id);
async function dmTap(m,label){if(!m)return;const i=(m.botones||[]).findIndex(b=>b.t===label);if(i<0)return;
 if(m.estado==='programado'&&isDemo(m.id))waPatch('mensajes',m,{estado:'enviado',enviado:waNow().toISOString()}); // solo mensajes de ejemplo: se «entregan» ya
 await A.waBtn({dataset:{id:m.id,i:String(i)}})}
async function dmHecho(t,por,tarde){await upd('tareas',t.id,Object.assign({estado:'hecho',por,cambio:tarde?addDays(t.vence,2)+'T10:00:00':(t.vence<today()?t.vence:today())+'T09:00:00'},tarde?{tarde:true}:{}))}
async function dmMoverFecha(f){const e=dmEv();const d=diff(f,e.fecha);await upd('eventos',e.id,{fecha:f});for(const t of dmTs()){const ch={vence:addDays(t.vence,d)};if(t.cambio)ch.cambio=addDays(String(t.cambio).slice(0,10),d)+String(t.cambio).slice(10);await upd('tareas',t.id,ch)}}

async function dmCorrer(){
 const ms=S.mesas.find(m=>m.id==='demo-bog')||S.mesas.find(m=>isDemo(m.id)&&m.tipo==='A');if(!ms)throw new Error('No hay mesa de ejemplo');
 const P=c=>S.personas.find(p=>p.mesaId===ms.id&&p.comite===c&&p.rol==='Coordinador de comité')||S.personas.find(p=>p.mesaId===ms.id&&p.comite===c);
 const cap=capitan(ms.id),fin=P('Finanzas');mesaId=ms.id;ls.set('la-yo-'+ms.id,cap?.id||'');
 // 1 · ficha
 DM.i=0;dmDi('El capitán '+(cap?.nombre||'')+' abre la ficha del evento.');dmIr('capitan');await dmEspera(1200);
 const lug=S.lugares.filter(l=>lgNorm(l.ciudad)===lgNorm(ms.ciudad)&&l.tipo!=='Virtual').sort((a,b)=>(+b.capacidad||0)-(+a.capacidad||0))[0];
 const ors=S.oradores.filter(o=>lgNorm(o.ciudad)!==lgNorm(ms.ciudad));const tit=ors[0],sup=ors[1];
 const ref=lgRefs({ciudad:ms.ciudad,tipo:'super-meeting',mon:'COP'});const items={};for(const [k] of PRES_ITEMS)items[k]=Math.round((ref.rub?.[k]?.avg||0)/1000)*1000;if(lug&&+lug.precioRef)items.lugar=+lug.precioRef;
 const fecha=addDays(today(),25);DM.id='demo-sim'+uid();
 const o={mesaId:ms.id,estado:'BORRADOR',creado:today(),tareasCreadas:false,delegados:{},capitanEv:cap?.id||'',moneda:'COP',tipo:'super-meeting',organizador:'La mesa',organizadorTocado:true,formato:'Presencial',nombre:'Super Meeting · Demostración',nombreAuto:false,fecha,horaApertura:'17:00',horaInicio:'18:00',hora:h12('18:00'),
  lugarId:lug?.id||'',lugar:lug?.nombre||'Salón de ejemplo',lugarCiudad:lug?.ciudad||ms.ciudad,direccion:lug?.direccion||'',piso:lug?.piso||'',capacidad:+lug?.capacidad||250,meta:200,modo:'valor',precio:40000,cupos:0,
  orador:tit?oraNombre(tit):'Orador de ejemplo',oradorId:tit?.id||'',oradorSuplente:sup?oraNombre(sup):'',oradorSuplenteId:sup?.id||'',visita:true,comites:COMITES.slice(),presupuesto:{items,total:PRES_ITEMS.reduce((a,[k])=>a+items[k],0),nota:'',listo:true},oradorConfirmado:false,demoSim:true};
 abrirFicha(Object.assign({id:DM.id},o),WZ.length-1);dmDi('Revisión de la ficha: lugar «'+o.lugar+'», 200 personas a COP 40.000, presupuesto '+monE(o.presupuesto.total,'COP')+'.');await dmEspera(2600);
 if(S.wz)await wzIr(1);else await put('eventos',DM.id,Object.assign({},o,{envioFinanzas:{por:cap?.nombre||'Capitán',porId:cap?.id||'',cuando:new Date().toISOString()}}));
 waSync();dmIr('evento','checklist');dmDi('Ficha enviada a Finanzas. WhatsApp FIN-01 a '+(fin?.nombre||'Finanzas')+'.');await dmEspera(1800);
 // 2 · Finanzas
 DM.i=1;dmPanel();let e=dmEv();await aprobarEv(e,{por:fin?.nombre||'Finanzas',porId:fin?.id||'',rol:'Finanzas',cuando:new Date().toISOString()});waSync();
 dmDi(`Aprobado por ${fin?.nombre||'Finanzas'}: ${pl(dmTs().length,'tarea','tareas')}, ${pl(S.avisos.filter(a=>a.eventoId===DM.id).length,'aviso','avisos')}, ${pl(S.mensajes.filter(m=>m.eventoId===DM.id).length,'WhatsApp','WhatsApp')}.`);dmIr('evento','checklist');await dmEspera(1800);
 S.waMesa=ms.id;dmIr('asistente/ev/'+DM.id);await dmEspera(2200);
 // 3 · Oradores
 DM.i=2;dmPanel();dmIr('malla');dmDi('Malla de oradores: '+(e.orador||'')+' invitado (ORA-01).');await dmEspera(1800);
 const m1=S.mensajes.find(m=>m.eventoId===DM.id&&m.codigo==='ORA-01');if(m1){dmIr('asistente/c/'+encodeURIComponent(m1.conv));await dmEspera(900);await dmTap(m1,'No puedo');dmDi(m1.paraNombre+' responde «No puedo» por WhatsApp.');await dmEspera(1800)}
 e=dmEv();const m6=S.mensajes.filter(m=>m.eventoId===DM.id&&m.codigo==='ORA-06'&&m.rol==='orador').pop();
 if(m6){dmIr('asistente/c/'+encodeURIComponent(m6.conv));await dmEspera(900);await dmTap(m6,'Acepto');dmDi(m6.paraNombre+' (suplente) pasa a titular y toca «Acepto»: orador confirmado.');await dmEspera(1800)}
 if(!oradorOK(dmEv()))await confirmarOrador(dmEv(),{por:'Demostración',cuando:new Date().toISOString()});
 // 4 · Visita
 DM.i=3;dmPanel();e=dmEv();const ao=encargados(e,'Atención al orador')[0];const hot=S.lugares.find(l=>l.tipo==='Hotel'&&lgNorm(l.ciudad)===lgNorm(ms.ciudad));
 await vsGuardar(e,{origen:vsOrador(e)?.ciudad||'',llegada:{medio:'Vuelo',detalle:'AV 9421',fecha:addDays(e.fecha,-1),hora:'15:20',lugar:'Aeropuerto, puerta 5',recogeId:ao?.id||'',costo:420000},hotel:{lugarId:hot?.id||'',nombre:hot?.nombre||'Hotel del orador',checkin:addDays(e.fecha,-1),checkout:addDays(e.fecha,1),confirmacion:'RES-5521',costo:450000},regreso:{medio:'Vuelo',detalle:'AV 9430',fecha:addDays(e.fecha,1),hora:'11:00',llevaId:ao?.id||'',costo:0}});
 dmIr('visita/'+DM.id);dmDi('Llegada, hotel y regreso listos.');await dmEspera(1500);
 const esp=[];const lid=S.personas.filter(p=>p.mesaId===ms.id&&LIDER.includes(p.rol)).slice(0,3).map(p=>p.id);
 for(const x of [{tipo:'cena',titulo:'Cena con los Diamantes',fecha:addDays(e.fecha,-1),hora:'19:30',lugar:'Restaurante de ejemplo',cupo:12,costo:900000,filtro:'diamantes',invitados:[]},{tipo:'reunion',titulo:'Reunión privada con el liderazgo',fecha:e.fecha,hora:'14:00',lugar:'Suite del hotel',cupo:0,costo:0,filtro:'',invitados:lid}]){
  const s=Object.assign({id:uid(),estado:'confirmado',comite:'Protocolo',lugarId:'',fin:'',notas:'',rsvp:{},avisados:[]},x);const av=await vsAvisar(e,s);if(av&&av.length)s.avisados=av;esp.push(s);await vsGuardar(dmEv(),{espacios:esp.slice()});dmIr('visita/'+DM.id);dmDi(s.titulo+(av&&av.length?' · '+pl(av.length,'invitado avisado','invitados avisados')+' (VIS-01)':'')+'.');await dmEspera(1500)}
 dmDi('El itinerario sale solo por WhatsApp (ORA-05) 10 días antes.');await dmEspera(1500);
 // 5 · flyer y venta
 DM.i=4;dmPanel();e=dmEv();for(const t of dmTs().filter(t=>faseT(t)===0&&t.estado!=='hecho'))await dmHecho(t,encargados(e,t.comite)[0]?.nombre||t.comite);
 dmIr('evento','flyer');dmDi('Planeación al 100%. Comunicaciones revisa el flyer generado.');await dmEspera(2200);
 await A.flyAprobar({dataset:{id:DM.id}});waSync();e=dmEv();dmDi('Flyer aprobado → estado '+EST_L[estadoEv(e).k]+'. Link de compra a la lista de difusión (VEN-01).');await dmEspera(1500);
 dmIr('cartelera');await dmEspera(2000);dmIr('pagina/'+DM.id);dmDi('Página pública del evento con el orador confirmado.');await dmEspera(1800);
 // 6 · boletas
 DM.i=5;dmPanel();e=dmEv();const tk=[];
 for(const [n,d,pago] of [['Ana María Rueda','10203040','linea'],['Jorge Pinilla','79888777','linea'],['Lina Cortés','52111222','linea'],['Pedro Nel Ospina','80123456','nequi']]){
  const r=await bolEmitir(e,{nombre:n,documento:d,telefono:'+57 300 000 0000',correo:'',entrada:'Entrada general',personas:1,total:40000,pago,referencia:pago==='nequi'?'NEQ-778812':'SIM-'+uid().toUpperCase(),pasarela:pago==='linea'?'simulada':'',recibio:pago==='nequi'?(fin?.nombre||''):'',clave:'dm-'+DM.id+'-'+d});tk.push(r);
  dmDi((pago==='nequi'?'Finanzas registra venta por Nequi: ':'Compra en línea: ')+n+' · '+r.codigoBoleta+' (firmada).');await dmEspera(700)}
 dmIr('evento','entradas');await dmEspera(2000);
 // 7 · comités
 DM.i=6;dmPanel();e=dmEv();let tarde=null;
 for(const t of dmTs().filter(t=>t.estado!=='hecho'&&faseT(t)<=2).sort((a,b)=>a.vence<b.vence?-1:1)){const late=!tarde&&t.comite==='Audiovisuales';if(late)tarde=t;await dmHecho(t,encargados(e,t.comite)[0]?.nombre||t.comite,late)}
 dmIr('evento','checklist');dmDi('Producción y venta al 100%. «'+(tarde?.titulo||'')+'» (Audiovisuales) llegó tarde: cuenta en «tareas a tiempo».');await dmEspera(2400);
 // 8 · día del evento
 DM.i=7;dmPanel();await dmMoverFecha(today());e=dmEv();dmIr('evento','entradas');dmDi('Hoy es el evento ('+EST_L[estadoEv(e).k]+'). Se abre el escáner de la puerta.');await dmEspera(1500);
 const esc1=async(t,txt)=>{const v=await bolVerificar(t,DM.id);const lab=v.k==='ok'?'VÁLIDA':v.k==='usa'?'YA USADA':'INVÁLIDA';if(v.k==='ok')await bolEntrar(v,1,DM.id);dmDi(txt+' → '+lab);dmPanel();await dmEspera(1100);return v};
 await esc1(tk[0].token,'Boleta de '+tk[0].nombre);await esc1(tk[1].codigoBoleta,'Código manual '+tk[1].codigoBoleta);await esc1(tk[0].token,'La misma boleta otra vez');
 await esc1(tk[2].token.slice(0,-3)+(tk[2].token.slice(-3)==='AAA'?'BBB':'AAA'),'Boleta alterada');
 await bolDescargar(DM.id);S.bolSimOff=true;try{await esc1(tk[2].token,'Sin internet (lista descargada): '+tk[2].nombre)}finally{S.bolSimOff=false}
 const ns=await bolSincronizar();dmDi('Vuelve la conexión: '+pl(ns,'registro sincronizado','registros sincronizados')+'.');
 for(const t of dmTs().filter(t=>t.estado!=='hecho'&&faseT(t)===3))await dmHecho(t,encargados(e,t.comite)[0]?.nombre||t.comite);dmIr('evento','entradas');await dmEspera(2000);
 // 9 · cierre
 DM.i=8;dmPanel();await dmMoverFecha(addDays(today(),-1));e=dmEv();const pre=vsPre(e);const now=new Date().toISOString();
 for(const [c,rub,val] of [['Logística','lugar',items.lugar||3200000],['Audiovisuales','sonido',750000],['Atención al orador','hospedaje',450000],['Protocolo','otros',880000]]){const p=encargados(e,c)[0];
  await lgPut('gastos',pre+uid(),{eventoId:e.id,mesaId:e.mesaId,rubro:rub,lugarId:rub==='lugar'?e.lugarId:'',proveedorId:'',proveedorNombre:rub==='lugar'?'':'Proveedor de ejemplo',valor:val,moneda:'COP',fecha:e.fecha,comite:c,descripcion:'Demostración',comprobante:'',porId:p?.id||'',porNombre:p?.nombre||c,creado:now,estado:'aprobado',aprobado:{por:fin?.nombre||'Finanzas',porId:fin?.id||'',cuando:now}})}
 dmIr('evento','gastos');dmDi('4 gastos con comprobante, aprobados por Finanzas.');await dmEspera(1800);
 const c=lgCaja(e);await lgPut('cierres',e.id,{eventoId:e.id,mesaId:e.mesaId,moneda:c.mon,ingresos:c.ing,gastos:c.gas,porRubro:c.rub,resultado:c.res,asistentes:c.asis,vendidas:c.vend,costoAsistente:c.costoAsis,eqPlan:c.eqPlan,eqReal:c.eqReal,presupuesto:c.pres,por:fin?.nombre||'Finanzas',porId:fin?.id||'',cuando:now});
 dmIr('evento','gastos');dmDi('Caja cerrada: ingresos '+monE(c.ing.total,c.mon)+', gastos '+monE(c.gas,c.mon)+', resultado '+monE(c.res,c.mon)+'.');await dmEspera(1800);
 const lg=encargados(e,'Logística')[0];if(e.lugarId)await lgPut('calificaciones',e.id+'-'+e.lugarId,{eventoId:e.id,mesaId:e.mesaId,tipo:'lugar',refId:e.lugarId,estrellas:5,nota:'Demostración',porId:lg?.id||'',porNombre:lg?.nombre||'',fecha:now});
 for(const [cal,g,m,v,k] of [[5,'El orador','El sonido','si','whatsapp'],[4,'La energía','La puntualidad','si','lider'],[5,'Todo','','si','instagram'],[3,'El tema','Las sillas','talvez','otro'],[4,'La cena','La fila de la entrada','si','whatsapp']])
  await put('encuestas',pre+uid(),{eventoId:e.id,mesaId:e.mesaId,cal,gusto:g,mejorar:m,volveria:v,canal:k,codigo:'',creado:now});
 const or=oraDeEv(e);if(or){const v={};for(const [k] of CRITERIOS)v[k]=5;await put('evaluaciones',uid(),Object.assign({oradorId:or.id,eventoId:e.id,mesaId:e.mesaId,por:P('Oradores')?.nombre||'Comité de Oradores',cuando:now,nota:'Demostración'},v))}
 for(const t of dmTs().filter(t=>t.estado!=='hecho'))await dmHecho(t,encargados(e,t.comite)[0]?.nombre||t.comite);
 dmIr('evento','informe');dmDi('Lugar calificado, 5 respuestas de la encuesta pública y evaluación interna del orador (no es pública). Informe automático.');await dmEspera(2600);
 await lgPut('reuniones',pre+'reu-'+String(e.id).replace(/^demo-/,''),{eventoId:e.id,mesaId:e.mesaId,cuando:now,actualizado:now,por:cap?.nombre||'',porId:cap?.id||'',revisado:VS_REV.map(x=>x[0]),funciono:'La Visita y la cena con los Diamantes',mejorar:'Sonido y puntualidad'});
 for(const [txt,c] of [['Probar sonido 2 horas antes','Audiovisuales'],['Abrir el check-in 45 minutos antes','Logística']]){const p=encargados(e,c)[0];await lgPut('compromisos',pre+uid(),{eventoId:e.id,mesaId:e.mesaId,texto:txt,responsableId:p?.id||'',responsableNombre:p?.nombre||'',vence:addDays(today(),14),estado:'pendiente',creado:now})}
 dmIr('evento','informe');dmDi('Reunión de mesa con 2 compromisos: salen en la ficha del próximo evento y en Mi día del responsable.');await dmEspera(2200);
 const nx=S.eventos.filter(x=>x.mesaId===ms.id&&x.fecha>=today()&&x.estado!=='CANCELADO'&&x.id!==DM.id).sort((a,b)=>a.fecha<b.fecha?-1:1)[0];
 if(nx){eventoId=nx.id;S.evTab='checklist';location.hash='evento';render();scrollTo(0,0);dmDi('Próximo evento: «'+nx.nombre+'» ya muestra los compromisos.');await dmEspera(2200)}
 // 10 · central
 DM.i=9;dmPanel();dmIr('interno');dmDi('Portal central: ingresos en US$ (COP convertidos), tendencias y salud de la mesa.');await dmEspera(2600);
 const tc=document.querySelector('.vs-cen');if(tc)tc.scrollIntoView({behavior:'smooth',block:'start'});await dmEspera(1800);
 S.waMesa=ms.id;S.waTab='costos';dmIr('asistente');const wt=waTotales(m=>m.eventoId===DM.id);dmDi(`WhatsApp del evento: ${pl(wt.n,'mensaje','mensajes')} · ${waUSD(wt.usd)}.`);await dmEspera(2200);
 dmIr('aprender');dmDi('Aprender: el Super Meeting de '+ms.ciudad+' ya es referencia de costos para la próxima ficha.');await dmEspera(2200);
 DM.i=DM_PASOS.length;dmDi('Listo: el evento recorrió los 10 pasos. Todo es de ejemplo y se borra al cerrar.')}

function dmBorrar(){const id=DM.id;if(!id||!isDemo(id))return;
 for(const col of Object.keys(D)){if(!Array.isArray(D[col]))continue;D[col]=D[col].filter(x=>x&&x.id!==id&&x.eventoId!==id)}
 try{localStorage.removeItem(bolLK(id))}catch(_){}delete BOL['L'+id];DM.id='';mix()}
function dmRestaurar(){const p=DM.prev;if(!p)return;S.portal=p.portal;mesaId=p.mesa;eventoId=p.ev;S.demo=p.demo;if(p.yoK)ls.set(p.yoK,p.yo||'');S.evTab=p.tab||'checklist';S.waMesa=p.waMesa;S.waTab=p.waTab;mix();DM.prev=null;location.hash=p.hash||'interno';render()}
function dmFin(){DM.on=false;DM.cerrar=false;dmBorrar();dmRestaurar();$('#dm21')?.remove();document.body.classList.remove('dm-on')}
function dmCerrar(){if(DM.on){DM.cancel=true;DM.cerrar=true;DM.pausa=false;dmDi('Deteniendo…');return}dmFin()}
const A_DM={
 demoSim:()=>{if(DM.on){toast('La demostración ya está corriendo');return}try{cerrarMas18()}catch(_){}if($('#dlg')?.open)$('#dlg').close();
  const ms0=S.mesas.find(m=>m.id==='demo-bog')||D.mesas.find(m=>m.tipo==='A');if(!ms0&&!D.mesas.length){toast('No hay datos de ejemplo para la demostración');return}
  DM.prev={portal:S.portal,mesa:mesaId,ev:eventoId,demo:S.demo,hash:location.hash.slice(1),tab:S.evTab,waMesa:S.waMesa,waTab:S.waTab,yoK:'la-yo-demo-bog',yo:ls.get('la-yo-demo-bog')};
  Object.assign(DM,{on:true,pausa:false,cancel:false,cerrar:false,i:-1,log:['Preparando la mesa de ejemplo…']});if(!S.demo){S.demo=true;mix()}S.portal='central';document.body.classList.add('dm-on');dmPanel();
  dmCorrer().then(()=>{DM.on=false;if(DM.cerrar)dmFin();else dmPanel()}).catch(err=>{DM.on=false;if(DM.cerrar||err instanceof DMStop){dmFin();return}console.warn('demo',err);dmDi('La demostración se detuvo: '+(err&&err.message||err));DM.i=Math.max(DM.i,0);const el=$('#dm21 .dm-b');if(el)el.innerHTML='<button type="button" class="btn s" data-a="dmCerrar">Cerrar y borrar</button>'})},
 dmPausa:()=>{DM.pausa=!DM.pausa;dmPanel()},
 dmCerrar:()=>dmCerrar(),
 dmInforme:()=>{if(!DM.id)return;eventoId=DM.id;S.evTab='informe';location.hash='evento';render();scrollTo(0,0)}};
Object.assign(A,A_DM);
// accesos: portal central (arriba del tablero) y hoja «Más»
const masHTML18DM=masHTML18;
masHTML18=function(){const h=masHTML18DM();const add=`<div class="shs">Demostración</div><div class="shg">${qrow18('type="button" data-a="demoSim"','ver','Modo demostración: simular un evento completo','Recorre los 10 pasos con datos de ejemplo','button')}</div>`;const i=h.indexOf('<div class="shs">Cuenta</div>');return i<0?h+add:h.slice(0,i)+add+h.slice(i)};
const renderDM0=render;
render=function(){renderDM0();try{if(S.loaded!==false&&S.portal&&!enMesa()&&view()==='interno'&&!location.hash.slice(1).includes('/')&&!document.getElementById('dm21Btn')){const app=$('#app');if(app)app.insertAdjacentHTML('afterbegin',`<section class="dm21-cta"><span class="dm21-ct"><b>Modo demostración</b><span class="t2 sm">Mira el ciclo completo de un evento en 1 minuto, con datos de ejemplo. No toca datos reales.</span></span><button type="button" class="btn pri" id="dm21Btn" data-a="demoSim">Modo demostración: simular un evento completo</button></section>`)}}catch(_){}};
