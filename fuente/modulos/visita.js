// ===== Sprint 7: Visita del orador, informe automático, encuesta al público y mejora continua =====
// Módulo aislado. Colecciones nuevas: visitas, encuestas, reuniones, compromisos (se agregan en tiempo de ejecución, sin
// editar COLS/D/S, igual que lugares y WhatsApp). Rutas nuevas: #visita/<eventoId> (interna) y #encuesta/<eventoId> (pública).
// No reemplaza el cuerpo de ninguna función: ENVUELVE (llama a la original y agrega) estas:
//   render (rutas nuevas, accesos en el evento, compromisos en la ficha, tendencias en el portal central),
//   informeTab (informe automático después del evento; antes del evento sigue el informe parcial de siempre, que
//              también queda al final del informe nuevo como «Detalle»), yoAcciones (Mi día: compromisos e invitaciones),
//   histEval (ficha del orador: «Resultado con el público»), waGenerar (ORA-05 sale con el itinerario real).
// Agrega 'planeado' a lgEstG (gasto planeado por la Visita: no suma en la caja hasta que se registra el gasto real),
// la plantilla VIS-01 a WA_T y los títulos de las tareas de la Visita a la fase Producción de FASES (si no, faseT las
// pondría en Planeación y frenarían el flujo del evento). merge_visita.py inserta vsArranque() en el arranque.
// Permisos: todo lo del evento lo ve su mesa y central (evAjeno). La evaluación interna del orador solo con verNivel().
// La encuesta es pública y no pide datos personales (el código del líder es opcional).

['visitas','encuestas','reuniones','compromisos'].forEach(c=>{if(!COLS.includes(c))COLS.push(c);D[c]=D[c]||[];S.R[c]=S.R[c]||[];S[c]=S[c]||[]});

// ---------- catálogos ----------
const VS_T={
 cena:{l:'Cena',c:'Protocolo',r:'otros'},
 almuerzo:{l:'Almuerzo',c:'Protocolo',r:'otros'},
 desayuno:{l:'Desayuno',c:'Protocolo',r:'otros'},
 reunion:{l:'Reunión privada',c:'Protocolo',r:'otros'},
 inmersion:{l:'Inmersión en un negocio',c:'Atención al orador',r:'transporte'},
 fotos:{l:'Sesión de fotos',c:'Comunicaciones',r:'otros'},
 entrevista:{l:'Entrevista',c:'Comunicaciones',r:'otros'},
 otro:{l:'Otro espacio',c:'Atención al orador',r:'otros'}};
const VS_TAREA=k=>'Visita: '+(VS_T[k]||VS_T.otro).l.toLowerCase()+' lista';
const VS_TAR_LLEGADA='Visita: recogida del orador coordinada',VS_TAR_HOTEL='Visita: hotel del orador confirmado';
const VS_EST={propuesto:['p','Por confirmar'],confirmado:['h','Confirmado'],hecho:['h','Hecho'],cancelado:['v','Cancelado']};
const VS_FIL=[['','Solo las personas que marques'],['diamantes','Diamantes de la mesa'],['platinos','Platinos y Diamantes'],['lideres','Liderazgo de la mesa'],['coordinadores','Coordinadores de comité'],['todos','Toda la mesa']];
const VS_FIL_CORTO={diamantes:'los Diamantes de la mesa',platinos:'Platinos y Diamantes',lideres:'el liderazgo de la mesa',coordinadores:'los coordinadores',todos:'la mesa'};
const VS_MEDIOS=['Vuelo','Bus','Carro','Otro'];
const VS_CANAL=[['whatsapp','WhatsApp'],['instagram','Instagram'],['lider','Me invitó un líder'],['otro','Otro']];
const VS_VOLV=[['si','Sí'],['talvez','Tal vez'],['no','No']];
const VS_REV=[['asistencia','Asistencia frente a la meta'],['plata','Caja: ingresos, gastos y resultado'],['comites','Cumplimiento de cada comité'],['encuesta','Lo que dijo el público'],['orador','Orador y Visita']];
// temas de «qué mejorar» (plantilla; en producción Claude agrupa los comentarios)
const VS_TEMAS=[['el sonido',/sonido|microfono|audio|escuch/],['la puntualidad',/puntual|tarde|hora|empez|demor/],['el espacio y las sillas',/silla|espacio|calor|aire|lleno|pequen/],['el refrigerio',/refrigerio|comida|cafe|bebida|snack/],['el parqueadero',/parqueadero|parqueo/],['la duración',/largo|corto|duracion|tiempo/],['el registro en la entrada',/fila|registro|entrada|check/]];
const VS={tm:'asis',dia:''};
const vsSvg=d=>`<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const VS_IC={avion:'M2 16l20-6-20-6 4 6-4 6zM6 10h8',hotel:'M3 20V8l9-4 9 4v12M3 20h18M8 20v-5h8v5M8 11h.01M12 11h.01M16 11h.01',mic:'M12 2a3 3 0 00-3 3v6a3 3 0 006 0V5a3 3 0 00-3-3zM19 10v1a7 7 0 01-14 0v-1M12 18v4',copa:'M8 3h8l-1 7a3 3 0 01-6 0zM12 13v6M8 21h8',cam:'M4 7h3l2-3h6l2 3h3v13H4zM12 17a4 4 0 100-8 4 4 0 000 8z',neg:'M3 21h18M5 21V9l7-5 7 5v12M10 21v-6h4v6',reu:'M16 19v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M9.5 10a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM21 19v-1a4 4 0 00-3-3.9',sale:'M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3',enc:'M12 2l3 6 6 .9-4.5 4.3 1 6.3L12 16.6 6.5 19.5l1-6.3L3 8.9 9 8z',inf:'M4 20V10M10 20V4M16 20v-7M22 20H2'};
const vsIcK=x=>x.k==='llegada'?VS_IC.avion:x.k==='hotel'?VS_IC.hotel:x.k==='evento'||x.k==='prueba'?VS_IC.mic:x.k==='regreso'?VS_IC.sale:{cena:VS_IC.copa,almuerzo:VS_IC.copa,desayuno:VS_IC.copa,fotos:VS_IC.cam,entrevista:VS_IC.cam,inmersion:VS_IC.neg,reunion:VS_IC.reu}[x.tipo]||VS_IC.reu;

// ---------- utilidades ----------
const vsPre=e=>isDemo(e.id)||isDemo(e.mesaId)?'demo-':'';
const vsEv=id=>S.eventos.find(e=>e.id===id);
const vsDe=e=>e?S.visitas.find(v=>v.eventoId===e.id):null;
const vsP=id=>S.personas.find(p=>p.id===id);
const VS_DIA=['dom','lun','mar','mié','jue','vie','sáb'],VS_DIAL=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const vsYmdD=ymd=>{const [y,m,d]=String(ymd).split('-').map(Number);return new Date(y,m-1,d)};
const vsDia=ymd=>{if(!ymd)return '';const t=vsYmdD(ymd);return VS_DIA[t.getDay()]+' '+t.getDate()+' '+MES[t.getMonth()]};
const vsDiaL=ymd=>{if(!ymd)return '';const t=vsYmdD(ymd);const s=VS_DIAL[t.getDay()]+' '+t.getDate()+' de '+MESL[t.getMonth()];return s[0].toUpperCase()+s.slice(1)};
// hora de inicio del evento en HH:MM (fichas nuevas: horaInicio; datos viejos: «3:30 p. m.»)
function vsHM(e){if(/^\d\d:\d\d$/.test(e?.horaInicio||''))return e.horaInicio;const m=String(e?.hora||'').toLowerCase().match(/(\d{1,2})(?::(\d\d))?\s*([ap])/);if(!m)return '';let H=+m[1]%12;if(m[3]==='p')H+=12;return pad(H)+':'+(m[2]||'00')}
const vsMas=(hm,min)=>{if(!/^\d\d:\d\d$/.test(hm||''))return '';const [H,M]=hm.split(':').map(Number);const t=Math.max(0,Math.min(1439,H*60+M+min));return pad(Math.floor(t/60))+':'+pad(t%60)};
const vsOrador=e=>(e.oradorId&&S.oradores.find(o=>o.id===e.oradorId))||oraPorNombre(e.orador)||null;
const vsNomP=id=>vsP(id)?.nombre||'';
const vsFirst=n=>String(n||'').replace(/^(diamante( ejecutivo| premier| royal)?|platino|oro)\s+/i,'').split(' ')[0]||'';
// pts: diferencia en puntos (para porcentajes, notas y recomendación); si no, variación en %
const vsArrow=(a,b,menosMejor,pts)=>{if(a==null||b==null||!isFinite(a)||!isFinite(b))return '<span class="vs-ar t3">—</span>';const dec=pts==='dec';const d=pts?(dec?Math.round((a-b)*10)/10:Math.round(a-b)):b?Math.round((a-b)/Math.abs(b)*100):(a>b?100:a<b?-100:0);const up=a>b,eq=pts?Math.abs(d)<(dec?.1:1):Math.abs(d)<2;const good=eq?'eq':(up!==!!menosMejor)?'up':'dn';const t=pts?(dec?vsF1(Math.abs(d)):Math.abs(d))+' pts':Math.abs(d)+'%';return `<span class="vs-ar ${good}" aria-label="${eq?'igual':(up?'subió ':'bajó ')+t}">${eq?'＝':(up?'▲ ':'▼ ')+t}</span>`};
const vsF1=x=>x==null?'—':(Math.round(x*10)/10).toLocaleString('es-CO',{minimumFractionDigits:1});
function vsPuede(e){return !!e&&!evAjeno(e)}

// ---------- invitados ----------
function vsFiltro(mid,k){const g=S.personas.filter(p=>p.mesaId===mid);if(!k)return [];
 if(k==='diamantes')return g.filter(p=>/^Diamante/.test(p.rango||''));if(k==='platinos')return g.filter(p=>/^(Diamante|Platino)/.test(p.rango||''));
 if(k==='lideres')return g.filter(p=>LIDER.includes(p.rol));if(k==='coordinadores')return g.filter(p=>p.rol==='Coordinador de comité');return g}
function vsInvitados(e,s){const ids=new Set(s.invitados||[]);vsFiltro(e.mesaId,s.filtro).forEach(p=>ids.add(p.id));return [...ids].map(vsP).filter(Boolean)}
const vsSi=s=>Object.values(s.rsvp||{}).filter(x=>x==='si').length;

// ---------- itinerario ----------
function vsTitulo(s){const T=VS_T[s.tipo]||VS_T.otro;if(s.titulo)return s.titulo;return T.l+(s.filtro&&['cena','almuerzo','desayuno','reunion'].includes(s.tipo)?' con '+VS_FIL_CORTO[s.filtro]:'')}
const vsLugarN=s=>s.lugarId?(S.lugares.find(l=>l.id===s.lugarId)?.nombre||s.lugar||''):(s.lugar||'');
function vsItems(e,v,conCancel){const it=[];const hm=vsHM(e);v=v||{};
 const L=v.llegada||{};if(L.fecha)it.push({k:'llegada',f:L.fecha,h:L.hora||'',t:'Llegada'+(L.medio?' en '+L.medio.toLowerCase():''),lug:L.lugar||'',det:L.detalle||'',quien:L.recogeId?'Recoge: '+vsNomP(L.recogeId):'',quienOr:L.recogeId?'Te recoge '+vsNomP(L.recogeId):''});
 const H=v.hotel||{};const hn=H.lugarId?(S.lugares.find(l=>l.id===H.lugarId)?.nombre||H.nombre):H.nombre;if(hn)it.push({k:'hotel',f:H.checkin||L.fecha||addDays(e.fecha,-1),h:H.hora||'',t:'Hotel · check-in',lug:hn,det:H.confirmacion?'Reserva '+H.confirmacion:'',quien:H.checkout?'Salida: '+vsDia(H.checkout):''});
 const ap=e.horaApertura&&e.horaApertura<hm?vsMas(e.horaApertura,-30):vsMas(hm,-90);if(hm)it.push({k:'prueba',f:e.fecha,h:ap,t:'Prueba de sonido',lug:e.lugar||'',quien:'Audiovisuales'});
 it.push({k:'evento',f:e.fecha,h:hm,t:e.nombre||'Evento',lug:e.lugar||'',det:e.direccion||'',quien:'Evento principal'});
 for(const s of v.espacios||[]){if(s.estado==='cancelado'&&!conCancel)continue;const inv=vsInvitados(e,s);
  it.push({k:'esp',id:s.id,tipo:s.tipo,f:s.fecha||e.fecha,h:s.hora||'',fin:s.fin||'',t:vsTitulo(s),lug:vsLugarN(s),det:s.notas||'',quien:'Responsable: '+(s.comite||'—'),est:s.estado||'propuesto',inv:inv.length,si:vsSi(s),cupo:+s.cupo||0,costo:+s.costo||0,s})}
 const R=v.regreso||{};if(R.fecha)it.push({k:'regreso',f:R.fecha,h:R.hora||'',t:'Regreso'+(R.medio?' en '+R.medio.toLowerCase():''),lug:R.lugar||'',det:R.detalle||'',quien:R.llevaId?'Lo lleva: '+vsNomP(R.llevaId):'',quienOr:R.llevaId?'Te lleva '+vsNomP(R.llevaId):''});
 return it.sort((a,b)=>a.f<b.f?-1:a.f>b.f?1:(a.h||'99')<(b.h||'99')?-1:(a.h||'99')>(b.h||'99')?1:0)}
const vsDias=items=>[...new Set(items.map(x=>x.f))].sort();
const vsLinea=x=>`${x.h?h12(x.h):'Hora por definir'} · ${x.t}${x.lug&&x.k!=='hotel'?' · '+x.lug:x.k==='hotel'?': '+x.lug:''}${x.det&&['llegada','regreso','hotel'].includes(x.k)?' ('+x.det+')':''}${x.quienOr?'. '+x.quienOr:''}`;
// texto del itinerario para el orador (WhatsApp ORA-05, copiar y compartir). Sin costos ni nombres de invitados.
function vsTextoOrador(e,v){const ms=S.mesas.find(m=>m.id===e.mesaId);const o=vsOrador(e);const nom=vsFirst(o?.nombre||e.orador)||'orador';const items=vsItems(e,v);
 const enc=encargados(e,'Atención al orador')[0];
 let t=`Hola, ${nom}. Este es tu itinerario para la Visita a ${ms?.ciudad||ms?.nombre||'la mesa'}:`;
 for(const d of vsDias(items)){t+=`\n\n${vsDiaL(d)}`;for(const x of items.filter(y=>y.f===d))t+=`\n• ${vsLinea(x)}`}
 if(enc)t+=`\n\nTu encargado: ${enc.nombre}${enc.telefono?' ('+enc.telefono+')':''}.`;
 return t+'\nCada cambio te llega por aquí.'}

// ---------- guardar ----------
function vsDocId(e){return vsPre(e)+'vis-'+String(e.id).replace(/^demo-/,'')}
async function vsGuardar(e,patch){const v=vsDe(e);const ahora=new Date().toISOString();
 if(v)await lgUpd('visitas',v.id,Object.assign({actualizado:ahora},patch));else await lgPut('visitas',vsDocId(e),Object.assign({eventoId:e.id,mesaId:e.mesaId,llegada:{},hotel:{},regreso:{},espacios:[],creado:ahora,actualizado:ahora},patch));
 mix();await vsSync(e);vsRefrescarORA05(e)}
// tareas para los comités y gastos planeados (alimentan «Gastos y caja» sin sumar hasta que se pague)
async function vsSync(e){const v=vsDe(e);if(!v)return;const hoy=today();const pre=vsPre(e);const ci=lgCierre(e);const mon=e.moneda||'COP';
 const venc=f=>{const x=addDays(f,-2);return x<hoy&&f>=hoy?hoy:x};
 const tarea=async(id,c,t,f,activa)=>{const x=S.tareas.find(y=>y.id===id);if(!activa){if(x&&x.estado==='pendiente')await del('tareas',id);return}
  if(!x)await put('tareas',id,{eventoId:e.id,mesaId:e.mesaId,comite:c,titulo:t,vence:venc(f),estado:'pendiente',visita:true});else if(x.comite!==c||x.titulo!==t)await upd('tareas',id,{comite:c,titulo:t})};
 const gasto=async(id,rubro,val,c,desc,f)=>{if(ci)return;const g=S.gastos.find(y=>y.id===id);if(!(val>0)){if(g&&g.estado==='planeado')await del('gastos',id);return}
  const o={eventoId:e.id,mesaId:e.mesaId,rubro,lugarId:'',proveedorId:'',proveedorNombre:'',valor:val,moneda:mon,fecha:f||e.fecha,comite:c,descripcion:'Visita · '+desc,comprobante:'',porId:'',porNombre:'Visita del orador',creado:new Date().toISOString(),estado:'planeado',aprobado:null,visita:true};
  if(!g)await put('gastos',id,o);else if(g.estado==='planeado'&&(+g.valor!==val||g.descripcion!==o.descripcion))await upd('gastos',id,{valor:val,descripcion:o.descripcion,comite:c,rubro})};
 const base=e.id+'-vis-';const gb=pre+'gvis-'+String(e.id).replace(/^demo-/,'')+'-';
 for(const s of v.espacios||[]){const act=s.estado!=='cancelado';await tarea(base+s.id,s.comite||VS_T[s.tipo]?.c||'Atención al orador',VS_TAREA(s.tipo),s.fecha||e.fecha,act);await gasto(gb+s.id,VS_T[s.tipo]?.r||'otros',act?+s.costo||0:0,s.comite||'Atención al orador',vsTitulo(s),s.fecha)}
 const L=v.llegada||{},H=v.hotel||{},R=v.regreso||{};
 await tarea(base+'llegada','Atención al orador',VS_TAR_LLEGADA,L.fecha||e.fecha,!!L.fecha);
 await tarea(base+'hotel','Atención al orador',VS_TAR_HOTEL,addDays(H.checkin||e.fecha,-3),!!(H.nombre||H.lugarId));
 await gasto(gb+'hotel','hospedaje',+H.costo||0,'Atención al orador','hotel del orador',H.checkin);
 await gasto(gb+'trans','transporte',(+L.costo||0)+(+R.costo||0),'Atención al orador','llegada y regreso del orador',L.fecha)}
// ORA-05 ya programado (aún sin salir) se actualiza con el itinerario nuevo
function vsRefrescarORA05(e){if(typeof waPatch!=='function')return;const v=vsDe(e);if(!v)return;for(const m of S.mensajes.filter(x=>x.codigo==='ORA-05'&&x.eventoId===e.id&&x.estado==='programado'))waPatch('mensajes',m,{texto:vsTextoOrador(e,v)})}
// aviso a los invitados nuevos: registro en avisos (comité «Invitados», que el motor de lanzamiento ignora) + VIS-01 por WhatsApp
async function vsAvisar(e,s){const inv=vsInvitados(e,s);const ya=new Set(s.avisados||[]);const nuevos=inv.filter(p=>!ya.has(p.id));if(!nuevos.length||s.estado==='cancelado')return 0;
 const o=vsOrador(e);const quien=o?.nombre||e.orador||'el orador';const cu=`${vsDia(s.fecha)}${s.hora?', '+h12(s.hora):''}${vsLugarN(s)?', '+vsLugarN(s):''}`;
 const lista=nuevos.slice(0,6).map(p=>p.nombre).join(', ')+(nuevos.length>6?' y '+(nuevos.length-6)+' más':'');
 await lgPut('avisos',vsPre(e)+uid(),{eventoId:e.id,mesaId:e.mesaId,comite:'Invitados',tipo:'visita-invitacion',espacioId:s.id,para:'invitados',paraNombre:lista,copia:'',copiaNombre:'',texto:`Invitación: ${vsTitulo(s)} con ${quien} · ${cu}. Confirma en Mi día.${s.cupo?' Cupo: '+s.cupo+'.':''}`,creado:new Date().toISOString()}).catch(()=>{});
 if(typeof waNuevo==='function'&&WA_T['VIS-01'])for(const p of nuevos){try{waNuevo(Object.assign({eventoId:e.id,mesaId:e.mesaId},waP(p,'invitado',s.comite),{clave:'vis01|'+e.id+'|'+s.id+'|'+p.id,codigo:'VIS-01',texto:`Hola, ${vsFirst(p.nombre)}. Te invitamos a ${vsTitulo(s).toLowerCase()} con ${quien} durante su Visita: ${cu}. Confirma en Mi día de la plataforma.`}))}catch(err){}}
 return nuevos.map(p=>p.id)}

// ======================================================================
// VISITA (#visita/<eventoId>)
// ======================================================================
function vsItemHTML(x,edita,mon){const [pk,pl0]=x.est?VS_EST[x.est]||VS_EST.propuesto:['',''];const can=x.k==='esp'&&x.est==='cancelado';
 const tags=[x.k==='esp'&&pl0?`<span class="pill p-${pk}">${esc(pl0)}</span>`:'',x.k==='esp'&&(x.inv||x.cupo)?`<span class="vs-tg">${x.cupo?esc(x.si+' de '+x.cupo+' cupos'):esc(pl(x.inv,'invitado','invitados'))}</span>`:'',x.k==='esp'&&x.costo?`<span class="vs-tg">${esc(monE(x.costo,mon))}</span>`:''].join('');
 const inner=`<span class="vs-h">${x.h?esc(h12(x.h)):'—'}${x.fin?`<span class="t3 xs">${esc(h12(x.fin))}</span>`:''}</span><span class="vs-dot" aria-hidden="true">${vsSvg(vsIcK(x))}</span><span class="vs-b"><b>${esc(x.t)}</b>${x.lug?`<span class="t2 xs">${esc(x.lug)}</span>`:''}${x.det&&x.k!=='evento'?`<span class="t3 xs">${esc(x.det)}</span>`:''}${x.quien?`<span class="t2 xs">${esc(x.quien)}</span>`:''}${tags?`<span class="vs-tags">${tags}</span>`:''}</span>`;
 const cls=`vs-it k-${x.k}${can?' can':''}`;
 if(x.k==='esp'&&edita)return `<button type="button" class="${cls}" data-a="vsEsp" data-id="${esc(x.id)}">${inner}${CHEV}</button>`;
 if(['llegada','hotel','regreso'].includes(x.k)&&edita)return `<button type="button" class="${cls}" data-a="vsLleg">${inner}${CHEV}</button>`;
 return `<div class="${cls}">${inner}</div>`}
function vsTimeline(e,v,edita){const items=vsItems(e,v,true);const dias=vsDias(items);const mon=e.moneda||'COP';
 return dias.map(d=>`<div class="vs-day"><div class="vs-dh"><b>${esc(vsDiaL(d))}</b>${d===e.fecha?'<span class="pill p-h">Día del evento</span>':`<span class="t3 xs">${esc(d<e.fecha?pl(diff(e.fecha,d),'día antes','días antes'):pl(diff(d,e.fecha),'día después','días después'))}</span>`}</div><div class="vs-tl">${items.filter(x=>x.f===d).map(x=>vsItemHTML(x,edita,mon)).join('')}</div></div>`).join('')}
function vsResumen(e,v){const es=(v?.espacios||[]).filter(s=>s.estado!=='cancelado');const costo=es.reduce((a,s)=>a+(+s.costo||0),0)+(+v?.hotel?.costo||0)+(+v?.llegada?.costo||0)+(+v?.regreso?.costo||0);const items=vsItems(e,v);const d=vsDias(items);return{es,costo,dias:d,items}}
function vsORA05(e,v){const ms=S.mensajes?.filter(m=>m.codigo==='ORA-05'&&m.eventoId===e.id)||[];const m=ms.sort((a,b)=>(b.enviado||b.cuando||'').localeCompare(a.enviado||a.cuando||''))[0];
 const st=m?m.estado==='programado'?['r','Programado · '+vsDia(String(m.cuando).slice(0,10))]:['h','Enviado '+hace(m.enviado||m.cuando)]:oradorOK(e)?['p','Sale 10 días antes del evento']:['p','Sale cuando el orador confirme'];
 return `<section class="card vs-ora5"><div class="ch" style="flex-wrap:wrap"><h2>Itinerario por WhatsApp</h2><span class="wa-code">ORA-05</span><span class="pill p-${st[0]}">${esc(st[1])}</span></div><div class="cpad"><div class="vs-bub">${esc(vsTextoOrador(e,v)).replace(/\n/g,'<br>')}</div><div class="t3 xs" style="margin-top:8px">El asistente usa este mismo texto. Si cambias algo antes de que salga, el mensaje programado se actualiza solo.</div></div></section>`}
function vsPagina(id){const e=vsEv(id);
 if(!e||evAjeno(e))return emptyBox('Evento no encontrado','Este evento no está en tu mesa.','<button class="btn" style="margin-top:12px" data-a="go" data-id="capitan">Volver a mi mesa</button>');
 const v=vsDe(e);const o=vsOrador(e);const ms=S.mesas.find(m=>m.id===e.mesaId);const enc=encargados(e,'Atención al orador')[0];const edita=vsPuede(e);
 const back=`<button class="btn s gh vs-back" data-a="irEvento" data-id="${esc(e.id)}">← ${esc(e.nombre||'Evento')}</button>`;
 if(!e.visita&&!v)return `${back}<div class="eb g">Visita del orador</div><h1>${esc(e.orador||'Orador por definir')}</h1>${emptyBox('Este evento no tiene Visita','Activa la Visita cuando el orador viene de otra ciudad: llegada, hotel y espacios con la mesa.',edita?`<button class="btn pri" style="margin-top:12px" data-a="vsActivar" data-id="${esc(e.id)}">Activar Visita</button>`:'')}`;
 const r=vsResumen(e,v);const mon=e.moneda||'COP';const ori=v?.origen||o?.ciudad||'';
 const head=`${back}<div class="eb g">Visita del orador · ${esc(ms?.ciudad||'')}</div><h1 class="vs-h1">${esc(e.orador||'Orador por definir')}</h1><div class="t2 sm">${jn(ori?'Viene de '+ori:'',r.dias.length?vsDia(r.dias[0])+' – '+vsDia(r.dias[r.dias.length-1]):'',pl(r.es.length,'espacio','espacios'))}</div>
 <div class="vs-k">${[['Días',String(r.dias.length||1)],['Espacios',String(r.es.length)],['Invitados',String(r.es.reduce((a,s)=>a+vsInvitados(e,s).length,0))],['Costo planeado',monE(r.costo,mon)]].map(([l,x])=>`<div><span class="t2 xs">${esc(l)}</span><b>${esc(x)}</b></div>`).join('')}</div>`;
 const oc=`<section class="card vs-oc"><div class="cpad" style="display:flex;gap:14px;align-items:center">${o?avOra(o,52):`<span class="av" style="width:52px;height:52px">${esc(ini(e.orador))}</span>`}<div style="min-width:0;flex:1"><b>${esc(o?.nombre||e.orador||'')}</b><div class="t2 xs">${o?rank(o.rango)+' ':''}${esc(jn(o?.ciudad,o?.pais))}</div><div class="t2 xs" style="margin-top:4px">Atención al orador: <b style="color:var(--t1)">${esc(enc?.nombre||'sin encargado')}</b></div></div></div></section>`;
 const acc=`<section class="card qa vs-acc"><div class="ch"><h2>Para el orador</h2></div>${qrow18(`data-a="vsCompartir" data-id="${esc(e.id)}" type="button"`,'wa','Enviar itinerario por WhatsApp','Abre WhatsApp con el texto listo','button')}${qrow18(`data-a="vsPNG" data-id="${esc(e.id)}" type="button"`,'ver','Descargar imagen del itinerario','PNG para el celular del orador','button')}${qrow18(`data-a="vsCopiar" data-id="${esc(e.id)}" type="button"`,'enlace','Copiar texto','Para pegarlo donde quieras','button')}</section>`;
 const lleg=`<section class="card"><div class="ch"><h2>Llegada, hotel y regreso</h2><span style="flex:1"></span>${edita?`<button class="btn s" data-a="vsLleg">Editar</button>`:''}</div><div class="cpad vs-lh">${(()=>{const L=v?.llegada||{},H=v?.hotel||{},R=v?.regreso||{};const hn=H.lugarId?(S.lugares.find(l=>l.id===H.lugarId)?.nombre||H.nombre):H.nombre;
  const row=(t,a,b)=>`<div class="vs-lr"><span class="t2 xs">${esc(t)}</span><b>${a?esc(a):'<span class="t3">Sin definir</span>'}</b>${b?`<span class="t2 xs">${esc(b)}</span>`:''}</div>`;
  return row('Llegada',L.fecha?jn(vsDia(L.fecha),h12(L.hora),L.medio):'',jn(L.detalle,L.lugar,L.recogeId?'recoge '+vsNomP(L.recogeId):''))+row('Hotel',hn||'',jn(H.checkin?'entra '+vsDia(H.checkin):'',H.checkout?'sale '+vsDia(H.checkout):'',H.costo?monE(H.costo,mon):''))+row('Regreso',R.fecha?jn(vsDia(R.fecha),h12(R.hora),R.medio):'',jn(R.detalle,R.llevaId?'lo lleva '+vsNomP(R.llevaId):''))})()}</div></section>`;
 const tl=`<section class="card vs-tlc"><div class="ch" style="flex-wrap:wrap"><h2>Itinerario</h2><span class="t2 sm">día por día</span><span style="flex:1"></span>${edita?`<button class="btn pri s" data-a="vsEspNuevo" data-id="${esc(e.id)}">Agregar espacio</button>`:''}</div><div class="cpad">${vsTimeline(e,v,edita)}<div class="t3 xs" style="margin-top:10px">Cada espacio crea una tarea para su comité y un gasto planeado en «Gastos y caja». Los invitados reciben un aviso y confirman en Mi día.</div></div></section>`;
 S.vsEid=e.id;
 return `<div class="vs-pg">${head}<div class="vs-g">${tl}<div class="vs-side">${oc}${acc}${lleg}${vsORA05(e,v)}</div></div></div>`}

// diálogos de edición
function vsPersonasOpts(mid,first){const g=S.personas.filter(p=>p.mesaId===mid).sort((a,b)=>(a.comite===first?0:1)-(b.comite===first?0:1)||String(a.nombre).localeCompare(String(b.nombre)));return [['','Sin asignar']].concat(g.map(p=>[p.id,p.nombre+' · '+(LIDER.includes(p.rol)?p.rol:(p.comite||p.rol))]))}
function vsLugaresOpts(e,tipo){const ciu=S.mesas.find(m=>m.id===e.mesaId)?.ciudad||'';const L=S.lugares.filter(l=>l.tipo!=='Virtual'&&(!ciu||lgNorm(l.ciudad)===lgNorm(ciu))&&(!tipo||l.tipo===tipo));return [['','Otro (escríbelo abajo)']].concat(L.map(l=>[l.id,l.nombre+(l.tipo?' · '+l.tipo:'')]))}
function vsLlegForm(e){const v=vsDe(e)||{};const L=v.llegada||{},H=v.hotel||{},R=v.regreso||{};const o=vsOrador(e);const mon=e.moneda||'COP';
 const body=`<div class="t2 sm" style="margin-top:-8px">${esc(e.orador||'')} · ${esc(e.nombre)}</div>
 ${lgFld('vsl_ori','Ciudad de donde viene',v.origen||o?.ciudad||'')}
 <div class="eb">Llegada</div><div class="g2w">${lgSel('vsl_med','Cómo llega',VS_MEDIOS,L.medio||'Vuelo')}${lgFld('vsl_det','Vuelo o bus',L.detalle,'text','placeholder="Ej: LA 4123 desde Pereira"')}</div>
 <div class="g2w">${lgFld('vsl_f','Fecha',L.fecha||addDays(e.fecha,-1),'date')}${lgFld('vsl_h','Hora de llegada',L.hora,'time')}</div>
 ${lgFld('vsl_lug','Dónde lo recogen',L.lugar,'text','placeholder="Ej: Aeropuerto El Dorado, puerta 5"')}${lgSel('vsl_rec','Quién lo recoge (Atención al orador)',vsPersonasOpts(e.mesaId,'Atención al orador'),L.recogeId||encargados(e,'Atención al orador')[0]?.id||'')}
 <div class="eb">Hotel</div>${lgSel('vsl_hl','Hotel del directorio',vsLugaresOpts(e,'Hotel'),H.lugarId||'')}${lgFld('vsl_hn','Si no está en el directorio, ¿cuál?',H.lugarId?'':H.nombre)}
 <div class="g2w">${lgFld('vsl_hi','Entra',H.checkin||L.fecha||addDays(e.fecha,-1),'date')}${lgFld('vsl_ho','Sale',H.checkout||addDays(e.fecha,1),'date')}</div>
 <div class="g2w">${lgFld('vsl_hc','Reserva',H.confirmacion)}${lgFld('vsl_hv','Costo del hotel ('+mon+')',H.costo||'','number')}</div>
 <div class="eb">Regreso</div><div class="g2w">${lgSel('vsl_rm','Cómo regresa',VS_MEDIOS,R.medio||L.medio||'Vuelo')}${lgFld('vsl_rd','Vuelo o bus',R.detalle)}</div>
 <div class="g2w">${lgFld('vsl_rf','Fecha',R.fecha||addDays(e.fecha,1),'date')}${lgFld('vsl_rh','Hora',R.hora,'time')}</div>
 ${lgSel('vsl_rl','Quién lo lleva',vsPersonasOpts(e.mesaId,'Atención al orador'),R.llevaId||'')}${lgFld('vsl_tc','Costo de transporte, ida y vuelta ('+mon+')',(+L.costo||0)+(+R.costo||0)||'','number')}
 <div class="t3 xs">El hotel y el transporte quedan como gastos planeados. Atención al orador recibe la tarea de recogida.</div>`;
 lgDlg('Llegada, hotel y regreso',body,lgPie('Guardar'),async()=>{const hl=lgVal('vsl_hl');
  await vsGuardar(e,{origen:lgVal('vsl_ori'),llegada:{medio:lgVal('vsl_med'),detalle:lgVal('vsl_det'),fecha:lgVal('vsl_f'),hora:lgVal('vsl_h'),lugar:lgVal('vsl_lug'),recogeId:lgVal('vsl_rec'),costo:+lgVal('vsl_tc')||0},
   hotel:{lugarId:hl,nombre:hl?(S.lugares.find(l=>l.id===hl)?.nombre||''):lgVal('vsl_hn'),checkin:lgVal('vsl_hi'),checkout:lgVal('vsl_ho'),confirmacion:lgVal('vsl_hc'),costo:+lgVal('vsl_hv')||0},
   regreso:{medio:lgVal('vsl_rm'),detalle:lgVal('vsl_rd'),fecha:lgVal('vsl_rf'),hora:lgVal('vsl_rh'),llevaId:lgVal('vsl_rl'),costo:0}});toast('Itinerario actualizado')})}
function vsEspForm(e,s){const v=vsDe(e)||{};const nuevo=!s;s=s||{tipo:'cena',fecha:addDays(e.fecha,-1),hora:'19:30',estado:'propuesto',comite:'Protocolo',invitados:[],filtro:'',cupo:'',costo:''};const mon=e.moneda||'COP';
 const g=S.personas.filter(p=>p.mesaId===e.mesaId).sort((a,b)=>RANGOS.indexOf(b.rango)-RANGOS.indexOf(a.rango)||String(a.nombre).localeCompare(String(b.nombre)));const cur=new Set(s.invitados||[]);
 const body=`<div class="t2 sm" style="margin-top:-8px">${esc(e.orador||'')} · ${esc(e.nombre)}</div>
 ${lgSel('vse_t','Tipo de espacio',Object.entries(VS_T).map(([k,T])=>[k,T.l]),s.tipo)}${lgFld('vse_ti','Nombre (opcional)',s.titulo,'text','placeholder="Ej: Cena de bienvenida"')}
 <div class="g2w">${lgFld('vse_f','Fecha',s.fecha,'date')}${lgFld('vse_h','Hora',s.hora,'time')}</div><div class="g2w">${lgFld('vse_fin','Termina',s.fin,'time')}${lgSel('vse_es','Estado',Object.entries(VS_EST).map(([k,[,l]])=>[k,l]),s.estado||'propuesto')}</div>
 ${lgSel('vse_l','Lugar del directorio',vsLugaresOpts(e,''),s.lugarId||'')}${lgFld('vse_ln','Si no está en el directorio, ¿dónde?',s.lugarId?'':s.lugar,'text','placeholder="Ej: Restaurante Andrés Carne de Res"')}
 <div class="g2w">${lgSel('vse_c','Comité responsable',COMITES,s.comite||VS_T[s.tipo]?.c)}${lgFld('vse_cu','Cupo',s.cupo,'number')}</div>
 ${lgFld('vse_co','Costo ('+mon+')',s.costo,'number')}
 ${lgSel('vse_fil','Invitar por rango o cargo',VS_FIL,s.filtro||'')}
 <div class="field"><span class="lg-lb">Y estas personas de la mesa</span><div class="vs-ck" role="group" aria-label="Invitados">${g.map(p=>`<label class="ckrow"><input type="checkbox" name="vse_inv" value="${esc(p.id)}" ${cur.has(p.id)?'checked':''}>${avatar(p)}<span style="flex:1;min-width:0"><b style="font-weight:500;display:block">${esc(p.nombre)}</b><span class="t2 xs">${jn(p.rango,LIDER.includes(p.rol)?p.rol:p.comite)}</span></span></label>`).join('')}</div></div>
 ${lgFld('vse_n','Notas',s.notas,'text','placeholder="Ej: mesa para 12, menú sin cerdo"')}
 <div class="t3 xs">Al guardar: tarea para el comité, gasto planeado si tiene costo y aviso a los invitados nuevos.</div>`;
 const pie=`${nuevo?'':`<button type="button" class="btn gh" data-a="vsEspQuitar" data-ev="${esc(e.id)}" data-id="${esc(s.id)}" style="color:var(--bad)">Quitar</button>`}${lgPie(nuevo?'Agregar':'Guardar')}`;
 const f=lgDlg(nuevo?'Nuevo espacio de la Visita':'Espacio de la Visita',body,pie,async()=>{const lid=lgVal('vse_l');
  const o=Object.assign({},s,{id:s.id||uid(),tipo:lgVal('vse_t'),titulo:lgVal('vse_ti'),fecha:lgVal('vse_f')||e.fecha,hora:lgVal('vse_h'),fin:lgVal('vse_fin'),estado:lgVal('vse_es'),lugarId:lid,lugar:lid?(S.lugares.find(l=>l.id===lid)?.nombre||''):lgVal('vse_ln'),comite:lgVal('vse_c'),cupo:+lgVal('vse_cu')||0,costo:+lgVal('vse_co')||0,filtro:lgVal('vse_fil'),invitados:[...f.querySelectorAll('input[name=vse_inv]:checked')].map(x=>x.value),notas:lgVal('vse_n'),rsvp:s.rsvp||{},avisados:s.avisados||[]});
  const av=e.fecha>=today()||o.fecha>=today()?await vsAvisar(e,o):0;if(av&&av.length)o.avisados=(o.avisados||[]).concat(av);
  const es=(v.espacios||[]).filter(x=>x.id!==o.id).concat([o]);await vsGuardar(e,{espacios:es});toast(nuevo?'Espacio agregado'+(av&&av.length?' · '+pl(av.length,'invitado avisado','invitados avisados'):''):'Espacio guardado')});
 const t=$('#vse_t');if(t)t.onchange=()=>{const c=$('#vse_c');if(c&&nuevo)c.value=VS_T[t.value]?.c||c.value}}

// imagen del itinerario (PNG 1080 de ancho, alto según el contenido)
function vsPNG(e){const v=vsDe(e);const items=vsItems(e,v);const dias=vsDias(items);const ms=S.mesas.find(m=>m.id===e.mesaId);const W=1080;
 const c=document.createElement('canvas');const x=c.getContext('2d');const lines=[];x.font='400 34px Inter,Arial';
 const wrap=(t,max,font)=>{x.font=font;const w=String(t).split(' ');const out=[];let l='';for(const p of w){const tt=l?l+' '+p:p;if(x.measureText(tt).width>max&&l){out.push(l);l=p}else l=tt}if(l)out.push(l);return out};
 for(const d of dias){lines.push(['dia',vsDiaL(d)]);for(const it of items.filter(y=>y.f===d)){lines.push(['h',it.h?h12(it.h):'—',wrap(it.t,700,'600 36px Inter,Arial'),wrap([it.lug,it.quienOr].filter(Boolean).join(' · '),700,'400 30px Inter,Arial')])}}
 let H=330;for(const l of lines)H+=l[0]==='dia'?90:50+l[2].length*46+l[3].length*40;H+=160;c.width=W;c.height=Math.max(1080,H);
 const g=x.createLinearGradient(0,0,W,c.height);g.addColorStop(0,'#131316');g.addColorStop(1,'#0B0B0D');x.fillStyle=g;x.fillRect(0,0,W,c.height);x.strokeStyle='#C9A24B';x.lineWidth=6;x.strokeRect(36,36,W-72,c.height-72);
 x.fillStyle='#E2C27A';x.font='700 30px Inter,Arial';x.fillText('LEADERSHIP LAS AMÉRICAS · VISITA A '+String(ms?.ciudad||'').toUpperCase(),84,120);x.fillStyle='#F3F0EA';x.font='700 60px Inter,Arial';x.fillText(String(e.orador||'Orador').slice(0,30),84,200);x.fillStyle='#A19E98';x.font='400 32px Inter,Arial';x.fillText(String(e.nombre||'').slice(0,48),84,252);
 let y=330;for(const l of lines){if(l[0]==='dia'){x.fillStyle='#E2C27A';x.font='700 34px Inter,Arial';x.fillText(l[1].toUpperCase(),84,y+40);x.fillStyle='rgba(201,162,75,.35)';x.fillRect(84,y+58,W-168,2);y+=90;continue}
  x.fillStyle='#E2C27A';x.font='600 30px Inter,Arial';x.fillText(l[1],84,y+34);let yy=y+34;x.fillStyle='#F3F0EA';x.font='600 36px Inter,Arial';for(const t of l[2]){x.fillText(t,300,yy);yy+=46}x.fillStyle='#A19E98';x.font='400 30px Inter,Arial';for(const t of l[3]){x.fillText(t,300,yy-6);yy+=40}y=yy+10}
 x.fillStyle='#74716C';x.font='400 26px Inter,Arial';x.fillText('Cada cambio te llega por WhatsApp. ¡Bienvenido!',84,c.height-80);
 c.toBlob(b=>{if(!b)return;const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='itinerario-'+String(e.orador||'orador').replace(/[^\w]+/g,'-').toLowerCase()+'.png';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);toast('Imagen descargada')},'image/png');vsAgendaLista(e)}
// compartir el itinerario cuenta como «Agenda del orador enviada» (queda lista para aprobar)
function vsAgendaLista(e){const tid=tareaId(e,'Atención al orador','Agenda del orador enviada');const t=tid&&S.tareas.find(x=>x.id===tid);if(t&&t.estado==='pendiente'&&(isDemo(t.id)||S.db))upd('tareas',t.id,{estado:'revision',cambio:new Date().toISOString(),por:yoMesa(S.mesas.find(m=>m.id===e.mesaId))?.nombre||'Atención al orador'}).catch(()=>{})}

// ======================================================================
// ENCUESTA AL PÚBLICO (#encuesta/<eventoId>, pública)
// ======================================================================
const vsEncURL=e=>APP_URL+'#encuesta/'+encodeURIComponent(e.id);
function vsEncRes(ids){const set=new Set(ids);const l=S.encuestas.filter(x=>set.has(x.eventoId)&&+x.cal>=1&&+x.cal<=5);const n=l.length;if(!n)return{n:0,l};
 const dist=[1,2,3,4,5].map(k=>l.filter(x=>+x.cal===k).length);const avg=l.reduce((a,x)=>a+ +x.cal,0)/n;const nps=Math.round((dist[4]-dist[0]-dist[1]-dist[2])/n*100);
 const vo={si:0,talvez:0,no:0};l.forEach(x=>{if(vo[x.volveria]!=null)vo[x.volveria]++});const ca={};l.forEach(x=>{if(x.canal)ca[x.canal]=(ca[x.canal]||0)+1});
 const nv=vo.si+vo.talvez+vo.no;return{n,l,dist,avg,nps,vo,volv:nv?vo.si/nv*100:null,ca,gusto:l.filter(x=>x.gusto).map(x=>x.gusto),mejorar:l.filter(x=>x.mejorar).map(x=>x.mejorar)}}
function vsTema(lista){const c=VS_TEMAS.map(([t,re])=>[t,lista.filter(x=>re.test(lgNorm(x))).length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);return c[0]||null}
function vsEncuestaPub(id){const e=vsEv(id);const ms=e&&S.mesas.find(m=>m.id===e.mesaId);
 const top=`<div class="cpub vs-pub"><div class="cpubh"><span class="cpubb">LEADERSHIP <span style="color:var(--g5)">LAS AMÉRICAS</span></span><a class="btn s gh" href="#cartelera">Ver eventos</a></div>`;
 if(!e||e.estado==='BORRADOR'||e.estado==='CANCELADO')return top+`<div class="vs-pw">${emptyBox('Encuesta no disponible','Revisa el enlace que te compartieron.','')}</div></div>`;
 const hd=`<div class="eb g">${esc(ms?.ciudad||'')} · ${esc(fdate(e.fecha))}</div><h1 class="vs-ph">${esc(e.nombre)}</h1>`;
 if(e.fecha>today())return top+`<div class="vs-pw">${hd}${emptyBox('La encuesta se abre el día del evento','Vuelve después del evento: son 5 preguntas y no pide tus datos.','')}</div></div>`;
 if(ls.get('la-enc-'+e.id)||S.vsEncOk===e.id)return top+`<div class="vs-pw">${hd}<section class="card vs-gr"><div style="font-size:40px" aria-hidden="true">🙏</div><h2>¡Gracias por tu respuesta!</h2><p class="t2 sm">La mesa de ${esc(ms?.ciudad||'tu ciudad')} la lee para el próximo evento.</p><a class="btn pri" href="#cartelera">Ver próximos eventos</a></section></div></div>`;
 const radios=(n,opts,cls)=>`<div class="vs-op ${cls||''}">${opts.map(([k,l])=>`<label><input type="radio" name="${n}" value="${esc(k)}" required><span>${esc(l)}</span></label>`).join('')}</div>`;
 return top+`<div class="vs-pw">${hd}<p class="t2" style="margin:6px 0 18px">Cuéntanos cómo te fue. Son 5 preguntas, menos de un minuto. No pedimos tu nombre ni tu teléfono.</p>
 <form id="vsEncForm" class="card vs-ef" data-id="${esc(e.id)}" novalidate>
 <fieldset><legend>1. ¿Cómo calificas el evento?</legend><div class="vs-stars" role="radiogroup" aria-label="Calificación de 1 a 5">${[1,2,3,4,5].map(n=>`<label><input type="radio" name="vsc" value="${n}" required aria-label="${n} de 5"><span aria-hidden="true">★</span></label>`).join('')}</div><div class="t3 xs vs-sl"><span>1 · Malo</span><span>5 · Excelente</span></div></fieldset>
 <div class="field"><label for="vsg">2. ¿Qué te gustó?</label><textarea id="vsg" class="lg-ta" maxlength="400" rows="2" placeholder="Opcional"></textarea></div>
 <div class="field"><label for="vsm">3. ¿Qué podemos mejorar?</label><textarea id="vsm" class="lg-ta" maxlength="400" rows="2" placeholder="Opcional"></textarea></div>
 <fieldset><legend>4. ¿Volverías a un evento de la mesa?</legend>${radios('vsv',VS_VOLV,'c3')}</fieldset>
 <fieldset><legend>5. ¿Cómo te enteraste?</legend>${radios('vsk',VS_CANAL,'c2')}<div class="field" id="vsCodW" hidden><label for="vscod">Código de tu líder (opcional)</label><input id="vscod" autocomplete="off" maxlength="30" placeholder="Ej: BOG-LAURA"></div></fieldset>
 <div class="err" id="vsErr" role="alert"></div><button class="btn pri vs-send" type="submit">Enviar respuesta</button><p class="t3 xs" style="margin:0">Respuesta anónima. Prototipo: se guarda en la base de la plataforma.</p></form></div></div>`}

// ======================================================================
// INFORME AUTOMÁTICO (envuelve informeTab)
// ======================================================================
function vsMet(e){const ci=lgCierre(e);const c=lgCaja(e);const z=ci?{mon:ci.moneda,vend:ci.vendidas,asis:ci.asistentes,ing:ci.ingresos?.total||0,gas:ci.gastos,res:ci.resultado,ca:ci.costoAsistente}:{mon:c.mon,vend:c.vend,asis:c.asis,ing:c.ing.total,gas:c.gas,res:c.res,ca:c.costoAsis};
 const sinCaja=!ci&&!S.gastos.some(g=>g.eventoId===e.id&&g.estado!=='planeado')&&esEmpresa(e);if(sinCaja){z.res=null;z.ca=null;z.gas=null}
 const meta=+e.meta||+e.cupos||+e.cupo||+e.capacidad||0;const cc=cumpleCom(e.mesaId,[e.id]).filter(r=>comitesEv(e).includes(r.c));const n=cc.reduce((a,r)=>a+r.n,0),ok=cc.reduce((a,r)=>a+r.ok,0);
 return Object.assign(z,{cerrada:!!ci,ci,meta,pctAsis:z.vend?z.asis/z.vend*100:null,pctMeta:meta?z.asis/meta*100:null,cc,cumpl:n?ok/n*100:null,en:vsEncRes([e.id])})}
function vsPrevios(e,tipo){return S.eventos.filter(x=>x.mesaId===e.mesaId&&x.id!==e.id&&x.fecha<e.fecha&&(!tipo||x.tipo===e.tipo)&&!['BORRADOR','CANCELADO'].includes(x.estado)).sort((a,b)=>a.fecha<b.fecha?1:-1).slice(0,3)}
function vsCompara(e,m){let prev=vsPrevios(e,true);let mismo=true;if(!prev.length){prev=vsPrevios(e,false);mismo=false}if(!prev.length)return null;
 const ms=prev.map(x=>({e:x,m:vsMet(x)}));const avg=f=>{const a=ms.map(f).filter(x=>x!=null&&isFinite(x));return a.length?a.reduce((p,q)=>p+q,0)/a.length:null};const cv=(x,mm)=>x==null?null:lgConv(x,mm.mon,m.mon);
 return{mismo,n:prev.length,prev,asis:avg(x=>x.m.asis),pctAsis:avg(x=>x.m.pctAsis),res:avg(x=>cv(x.m.res,x.m)),ca:avg(x=>cv(x.m.ca,x.m)),cumpl:avg(x=>x.m.cumpl),cal:avg(x=>x.m.en.n?x.m.en.avg:null),nps:avg(x=>x.m.en.n?x.m.en.nps:null)}}
// Destacados: plantilla. En producción los redacta Claude con estos mismos datos (sin datos personales).
function vsDestacados(e,m,cmp){const out=[];const T=CATALOGO[e.tipo]?.n||'evento';const mon=m.mon;
 if(m.vend)out.push(`Llegaron ${num(m.asis)} de ${num(m.vend)} personas con entrada (${Math.round(m.pctAsis)}%)${m.meta?`, ${m.asis>=m.meta?'por encima de':'por debajo de'} la meta de ${num(m.meta)}`:''}.`);
 if(m.res!=null)out.push(`La caja ${m.cerrada?'cerró':'va'} con un resultado ${m.res>=0?'positivo':'negativo'} de ${monE(Math.abs(m.res),mon)}${m.ca!=null?`; cada asistente costó ${monE(m.ca,mon)}`:''}.`);
 if(cmp&&cmp.asis!=null&&m.asis!=null){const d=cmp.asis?Math.round((m.asis-cmp.asis)/cmp.asis*100):0;out.push(`Frente ${cmp.mismo?(cmp.n>1?`al promedio de los ${cmp.n} eventos anteriores de tipo ${T}`:`al ${T} anterior`):`al promedio de los últimos ${pl(cmp.n,'evento','eventos')}`} de la mesa, la asistencia ${Math.abs(d)<2?'se mantuvo':d>0?'subió '+d+'%':'bajó '+(-d)+'%'}.`)}
 const ok=m.cc.filter(r=>r.st[0]==='h'),mal=m.cc.filter(r=>r.st[0]==='v').sort((a,b)=>(b.tar+b.no)-(a.tar+a.no));if(m.cc.length)out.push(`${ok.length} de ${m.cc.filter(r=>r.n).length} comités entregaron todo a tiempo${mal[0]?`; ${mal[0].c} quedó con ${pl(mal[0].tar+mal[0].no,'entrega tarde o sin hacer','entregas tarde o sin hacer')}`:''}.`);
 if(m.en.n){const t=vsTema(m.en.mejorar);out.push(`El público lo calificó con ${vsF1(m.en.avg)} de 5 (${pl(m.en.n,'respuesta','respuestas')})${m.en.volv!=null?` y el ${Math.round(m.en.volv)}% volvería`:''}${t?`; lo que más pidieron mejorar: ${t[0]}`:''}.`)}
 return out.slice(0,5)}
function vsCumpleHTML(rows){return `<div class="vs-cum">${rows.map(r=>`<div class="vs-cr"><div class="vs-crh"><b>${esc(r.c)}</b><span class="pill p-${r.st[0]}">${esc(r.st[1])}</span></div><div class="vs-crb"><span class="bar" style="flex:1"><i style="width:${r.p||0}%"></i></span><span class="sm">${r.p==null?'—':r.p+'%'}</span></div><div class="t2 xs">${r.ok} a tiempo · ${r.tar} tarde · ${r.no} sin hacer${r.del?' · '+esc(r.del.nombre):''}</div></div>`).join('')}</div>`}
function vsRow(l,a,b,menos,fmt,pts){return `<div class="vs-cmp"><span>${esc(l)}</span><b>${a==null?'—':esc(fmt(a))}</b><span class="t2 xs">${b==null?'—':esc(fmt(b))}</span>${vsArrow(a,b,menos,pts)}</div>`}
function vsOradorRes(o){if(!o)return{n:0};const evs=S.eventos.filter(x=>(x.oradorId===o.id||(!x.oradorId&&oraPorNombre(x.orador)?.id===o.id))&&x.fecha<=today()&&!evAjeno(x));const r=vsEncRes(evs.map(x=>x.id));r.evs=evs.filter(x=>S.encuestas.some(y=>y.eventoId===x.id)).length;return r}
function vsOradorHTML(e){if(!verNivel())return `<div class="t3 sm">La evaluación del orador es interna: la ven el comité de Oradores, el capitán, el subcapitán y central.</div>`;
 const o=vsOrador(e);const ev=S.evaluaciones.filter(x=>x.eventoId===e.id&&(!o||x.oradorId===o.id));const pub=vsEncRes([e.id]);const tot=vsOradorRes(o);
 const crit=ev[0]?`<div class="vs-crit">${CRITERIOS.map(([k,l])=>`<div class="${+ev[0][k]===1?'bad':''}"><span class="t2 xs">${esc(l)}</span><b>${esc(ev[0][k])}</b></div>`).join('')}<div class="res"><span class="t2 xs">Resultado (público)</span><b>${pub.n?esc(vsF1(pub.avg)):'—'}</b></div></div>${ev[0].nota?`<div class="sm vs-q">«${esc(ev[0].nota)}» <span class="t3 xs">· ${esc(ev[0].por||'')}</span></div>`:''}`:`<div class="t2 sm">Aún no lo evalúa el comité de Oradores.${o?` <button class="lnk" data-a="evalOr" data-id="${esc(e.id)}">Evaluar ahora</button>`:''}</div>`;
 return `<div class="vs-orh">${o?avOra(o,44):''}<div style="min-width:0"><b>${esc(e.orador||'Sin orador')}</b><div class="t2 xs">${o?nivelBadge(o):''} ${ev[0]?'Promedio interno '+esc(vsF1(promEval(ev[0])))+' de 5':''}</div></div></div>${crit}${tot.n?`<div class="t2 xs" style="margin-top:8px">Resultado con el público en todos sus eventos: <b style="color:var(--t1)">${esc(vsF1(tot.avg))} de 5</b> · ${pl(tot.evs,'evento','eventos')} · ${pl(tot.n,'respuesta','respuestas')}</div>`:''}<div class="t3 xs" style="margin-top:6px">Uso interno · el orador no la ve.</div>`}
function vsProvHTML(e){const cs=S.calificaciones.filter(c=>c.eventoId===e.id);if(!cs.length)return `<div class="t3 sm">Logística aún no califica el lugar ni los proveedores.</div><button type="button" class="btn s lg-full" style="margin-top:8px" data-a="lgCalificar" data-id="${esc(e.id)}">Calificar ahora</button>`;
 return `<div class="vs-pv">${cs.map(c=>{const n=c.tipo==='lugar'?S.lugares.find(l=>l.id===c.refId)?.nombre:S.proveedores.find(p=>p.id===c.refId)?.nombre;const t=c.tipo==='lugar'?'Lugar':S.proveedores.find(p=>p.id===c.refId)?.categoria||'Proveedor';return `<div class="vs-pvr"><span class="mn"><b class="sm">${esc(n||'—')}</b><span class="t2 xs" style="display:block">${esc(t)}${c.nota?' · «'+esc(c.nota)+'»':''}</span></span>${lgEstrellas(c.estrellas,'sm')}</div>`}).join('')}</div>`}
function vsEncHTML(e,r){const link=vsEncURL(e);const share=`https://wa.me/?text=${encodeURIComponent('¿Cómo te fue en «'+e.nombre+'»? Cuéntanos en 1 minuto (anónimo): '+link)}`;
 const acc=`<div class="vs-encb noprint"><a class="btn s" target="_blank" rel="noopener" href="${esc(share)}">Compartir encuesta</a><button type="button" class="btn s gh" data-a="vsCopiarEnc" data-id="${esc(e.id)}">Copiar enlace</button><a class="btn s gh" href="#encuesta/${esc(encodeURIComponent(e.id))}">Ver como público</a></div>`;
 if(!r.n)return `<div class="t2 sm">Aún no hay respuestas. Comparte el enlace con los asistentes (por la lista de difusión o en la pantalla al final del evento).</div>${acc}`;
 const tm=vsTema(r.mejorar);const pick=(a,n)=>a.slice(0,n).map(x=>`<li>«${esc(x)}»</li>`).join('');
 return `<div class="vs-k vs-k3">${[['Respuestas',num(r.n)],['Calificación',vsF1(r.avg)+' de 5'],['Recomienda',(r.nps>0?'+':'')+r.nps]].map(([l,x])=>`<div><span class="t2 xs">${esc(l)}</span><b>${esc(x)}</b></div>`).join('')}</div>
 <div class="eb" style="margin-top:14px">Calificación</div>${hbars([5,4,3,2,1].map(k=>({l:'★'.repeat(k),v:r.dist[k-1]})))}
 <div class="eb" style="margin-top:14px">¿Volvería?</div>${hbars(VS_VOLV.map(([k,l])=>({l,v:r.vo[k]})))}
 <div class="eb" style="margin-top:14px">¿Cómo se enteró?</div>${hbars(VS_CANAL.map(([k,l])=>({l,v:r.ca[k]||0})).filter(x=>x.v).sort((a,b)=>b.v-a.v))}
 <div class="vs-com"><div><div class="eb">Lo que gustó</div><ul>${pick(r.gusto,3)||'<li class="t3">—</li>'}</ul></div><div><div class="eb">Qué mejorar${tm?` · sobre todo ${esc(tm[0])}`:''}</div><ul>${pick(r.mejorar,3)||'<li class="t3">—</li>'}</ul></div></div>
 <div class="t3 xs">Recomendación = % que da 5 menos % que da 3 o menos (de −100 a +100).</div>${acc}`}
function vsMsgHTML(e,m){if(typeof waTotales!=='function')return '<div class="t3 sm">Sin módulo de WhatsApp.</div>';const t=waTotales(x=>x.eventoId===e.id);if(!t.n&&!t.prog)return '<div class="t3 sm">El asistente no envió mensajes para este evento.</div>';
 return `<div class="vs-k">${[['Enviados',num(t.n)],['Personas alcanzadas',num(t.dest)],['Costo',money(t.usd)],['Por asistente',m.asis?money(t.usd/m.asis):'—']].map(([l,x])=>`<div><span class="t2 xs">${esc(l)}</span><b>${esc(x)}</b></div>`).join('')}</div><div class="t2 xs" style="margin-top:8px">${num(t.gratis)} gratis (dentro de la ventana de 24 h) · ${num(t.util)} de servicio · ${num(t.mkt)} de difusión${t.prog?' · '+pl(t.prog,'programado','programados'):''}. Costo estimado con tarifas de Meta para Colombia.</div><a class="btn s gh noprint" style="margin-top:8px" href="#asistente/ev/${esc(encodeURIComponent(e.id))}">Ver mensajes</a>`}
function vsReunionHTML(e){const r=S.reuniones.find(x=>x.eventoId===e.id);const cs=S.compromisos.filter(c=>c.eventoId===e.id);const ci=lgCierre(e);
 if(!r)return `<div class="t2 sm">Después del cierre, la mesa se reúne 30 minutos: qué funcionó, qué mejorar y de 1 a 3 compromisos con responsable y fecha. Los compromisos aparecen en la ficha del próximo evento y en Mi día del responsable.</div>${ci?'':'<div class="t3 xs" style="margin-top:6px">La caja aún no está cerrada: puedes hacer la reunión igual.</div>'}<button type="button" class="btn pri lg-full noprint" style="margin-top:10px" data-a="vsReunion" data-id="${esc(e.id)}">Hacer la reunión de mesa</button>`;
 return `<div class="t2 xs">Reunión del ${esc(fdate(String(r.cuando).slice(0,10)))} · ${esc(r.por||'')}${r.revisado?.length?' · revisaron '+r.revisado.length+' de '+VS_REV.length+' puntos':''}</div><div class="vs-com"><div><div class="eb">Qué funcionó</div><p class="sm">${esc(r.funciono||'—')}</p></div><div><div class="eb">Qué mejorar</div><p class="sm">${esc(r.mejorar||'—')}</p></div></div><div class="eb">Compromisos</div>${vsComprLista(cs,true)}<button type="button" class="btn s gh noprint" style="margin-top:8px" data-a="vsReunion" data-id="${esc(e.id)}">Editar reunión</button>`}
function vsComprLista(cs,ver){if(!cs.length)return '<div class="t3 sm">Sin compromisos.</div>';const hoy=today();
 return `<div class="vs-cl">${cs.slice().sort((a,b)=>(a.estado==='hecho')-(b.estado==='hecho')||String(a.vence).localeCompare(String(b.vence))).map(c=>{const late=c.estado!=='hecho'&&c.vence<hoy;return `<div class="vs-ci${c.estado==='hecho'?' ok':''}"><button type="button" class="ck ${c.estado==='hecho'?'h':late?'r':''}" data-a="vsComprOk" data-id="${esc(c.id)}" aria-label="${esc((c.estado==='hecho'?'Reabrir: ':'Marcar hecho: ')+c.texto)}">${c.estado==='hecho'?'<svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#0A0A0B" stroke-width="3.5"><path d="M5 12l5 5 9-10"/></svg>':''}</button><span class="mn"><span class="sm" style="display:block">${esc(c.texto)}</span><span class="t2 xs">${esc(c.responsableNombre||vsNomP(c.responsableId)||'Sin responsable')} · ${c.estado==='hecho'?'hecho':late?'venció el '+esc(fdate(c.vence)):'hasta el '+esc(fdate(c.vence))}</span></span></div>`}).join('')}</div>`}
function vsInforme(e){const ms=S.mesas.find(m=>m.id===e.mesaId);const m=vsMet(e);const cmp=vsCompara(e,m);const mon=m.mon;const v=vsDe(e);const hl=vsDestacados(e,m,cmp);const fM=x=>monE(x,mon);
 const kp2=(l,x,h)=>`<div><span class="t2 xs">${esc(l)}</span><b>${esc(x)}</b>${h?`<span class="t3 xs">${esc(h)}</span>`:''}</div>`;
 const k=`<div class="vs-k">${kp2('Vendidas',num(m.vend),e.cupo?Math.round(m.vend/e.cupo*100)+'% del cupo':'')}${kp2('Check-in',num(m.asis),m.meta?'meta '+num(m.meta)+' · '+Math.round(m.pctMeta)+'%':'')}${kp2('Asistencia',m.pctAsis!=null?Math.round(m.pctAsis)+'%':'—','de los que compraron')}${kp2('Ingresos',fM(m.ing),'')}${kp2('Gastos',m.gas!=null?fM(m.gas):'—',m.cerrada?'caja cerrada':'caja abierta')}${kp2('Resultado',m.res!=null?(m.res<0?'− ':'')+fM(Math.abs(m.res)):'—','')}${kp2('Costo por asistente',m.ca!=null?fM(m.ca):'—','')}${kp2('Calificación del público',m.en.n?vsF1(m.en.avg)+' / 5':'—',m.en.n?pl(m.en.n,'respuesta','respuestas'):'sin respuestas')}</div>`;
 const T=CATALOGO[e.tipo]?.n||'eventos';
 const comp=cmp?`<div class="t2 xs" style="margin-bottom:8px">${cmp.mismo?`Contra el promedio de ${pl(cmp.n,'evento','eventos')} anterior${cmp.n>1?'es':''} de tipo ${esc(T)}`:`No hay ${esc(T)} anteriores: contra los últimos ${pl(cmp.n,'evento','eventos')} de la mesa`} (${esc(cmp.prev.map(x=>fdate(x.fecha)).join(', '))}).</div><div class="vs-cmp h"><span></span><span class="t3 xs">Este</span><span class="t3 xs">Antes</span><span></span></div>${vsRow('Asistentes',m.asis,cmp.asis,false,num)}${vsRow('Asistencia',m.pctAsis,cmp.pctAsis,false,x=>Math.round(x)+'%',1)}${vsRow('Resultado',m.res,cmp.res,false,fM)}${vsRow('Costo por asistente',m.ca,cmp.ca,true,fM)}${vsRow('Tareas a tiempo',m.cumpl,cmp.cumpl,false,x=>Math.round(x)+'%',1)}${vsRow('Calificación',m.en.n?m.en.avg:null,cmp.cal,false,vsF1,'dec')}${vsRow('Recomendación',m.en.n?m.en.nps:null,cmp.nps,false,x=>(x>0?'+':'')+Math.round(x),1)}`:'<div class="t3 sm">Es el primer evento de la mesa: el próximo informe ya tendrá con qué comparar.</div>';
 const vis=v?(()=>{const r=vsResumen(e,v);return `<div class="t2 sm">${pl(r.dias.length,'día','días')} · ${pl(r.es.length,'espacio','espacios')} (${esc(r.es.map(s=>vsTitulo(s)).join(', '))}) · ${esc(monE(r.costo,e.moneda||mon))} planeados.</div><a class="btn s gh noprint" style="margin-top:8px" href="#visita/${esc(encodeURIComponent(e.id))}">Ver itinerario</a>`})():'';
 const sec=(t,sub,b,cls='')=>`<section class="card vs-sec ${cls}"><div class="ch" style="flex-wrap:wrap"><h2>${esc(t)}</h2>${sub?`<span class="t2 sm">${esc(sub)}</span>`:''}</div><div class="cpad">${b}</div></section>`;
 return `<div class="informe vs-inf"><section class="card vs-ih"><div class="cpad"><div class="eb g">Informe automático · ${m.cerrada?'cierre':'después del evento'}</div><div class="vs-it1">${esc(e.nombre)}</div><div class="t2 sm">${jn(ms?.nombre,fdate(e.fecha),e.lugar,e.orador)}</div>
 <div class="vs-ib noprint"><button type="button" class="btn s pri" data-a="vsInfPNG" data-id="${esc(e.id)}">Descargar imagen</button><button type="button" class="btn s" data-a="imprimir">Imprimir o PDF</button></div>
 <div class="vs-hl"><div class="vs-hlh"><b>Lo más importante</b><span class="vs-ai" title="En producción este resumen lo redacta Claude con los mismos datos">Texto automático · en producción lo escribe Claude</span></div><ul>${hl.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>${k}</div></section>
 <div class="vs-ig">${sec('Comparación','frente a la historia de la mesa',comp)}${sec('Cumplimiento por comité','tareas a tiempo, tarde y sin hacer',vsCumpleHTML(m.cc))}${sec('Orador','evaluación interna',vsOradorHTML(e))}${sec('Lugar y proveedores','calificación de Logística',vsProvHTML(e))}${sec('Encuesta al público','anónima',vsEncHTML(e,m.en))}${sec('Mensajes del asistente','WhatsApp',vsMsgHTML(e,m))}${v?sec('Visita del orador','',vis):''}${sec('Reunión de mesa','mejora continua',vsReunionHTML(e),'vs-reu')}</div>
 <details class="card vs-det noprint"><summary>Detalle de ventas y tareas</summary>${informeTabVS(e)}</details></div>`}
// imagen del informe (PNG 1080 × 1350, para el grupo de la mesa)
function vsInfPNG(e){const m=vsMet(e);const cmp=vsCompara(e,m);const hl=vsDestacados(e,m,cmp);const ms=S.mesas.find(x=>x.id===e.mesaId);const W=1080,H=1350;const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
 const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,'#131316');g.addColorStop(1,'#0B0B0D');x.fillStyle=g;x.fillRect(0,0,W,H);x.strokeStyle='#C9A24B';x.lineWidth=6;x.strokeRect(36,36,W-72,H-72);
 const wrap=(t,X,y,lh,max)=>{const w=String(t).split(' ');let l='';for(const p of w){const tt=l?l+' '+p:p;if(x.measureText(tt).width>max&&l){x.fillText(l,X,y);y+=lh;l=p}else l=tt}if(l){x.fillText(l,X,y);y+=lh}return y};
 x.fillStyle='#E2C27A';x.font='700 28px Inter,Arial';x.fillText('INFORME DEL EVENTO · '+String(ms?.ciudad||'').toUpperCase(),84,116);x.fillStyle='#F3F0EA';x.font='700 54px Inter,Arial';let y=wrap(e.nombre,84,186,62,900);x.fillStyle='#A19E98';x.font='400 30px Inter,Arial';y=wrap([fdate(e.fecha),e.orador].filter(Boolean).join(' · '),84,y+4,40,900);
 const box=[['Check-in',num(m.asis)+(m.meta?' / '+num(m.meta):'')],['Asistencia',m.pctAsis!=null?Math.round(m.pctAsis)+'%':'—'],['Resultado',m.res!=null?monE(m.res,m.mon):'—'],['Costo/asistente',m.ca!=null?monE(m.ca,m.mon):'—'],['Tareas a tiempo',m.cumpl!=null?Math.round(m.cumpl)+'%':'—'],['Público',m.en.n?vsF1(m.en.avg)+' / 5':'—']];
 y+=30;box.forEach(([l,v],i)=>{const cx=84+(i%2)*460,cy=y+Math.floor(i/2)*150;x.fillStyle='rgba(255,255,255,.05)';x.fillRect(cx,cy,436,128);x.fillStyle='#A19E98';x.font='400 26px Inter,Arial';x.fillText(l,cx+24,cy+44);x.fillStyle='#F3F0EA';x.font='700 44px Inter,Arial';x.fillText(String(v),cx+24,cy+100)});
 y+=470;x.fillStyle='#E2C27A';x.font='700 28px Inter,Arial';x.fillText('LO MÁS IMPORTANTE',84,y);y+=48;x.fillStyle='#F3F0EA';x.font='400 30px Inter,Arial';for(const h of hl.slice(0,4)){if(y>H-120)break;y=wrap('• '+h,84,y,40,912)+10}
 x.fillStyle='#74716C';x.font='400 22px Inter,Arial';x.fillText('Leadership Las Américas · uso interno de la mesa',84,H-70);
 c.toBlob(b=>{if(!b)return;const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='informe-'+String(e.nombre||'evento').replace(/[^\w]+/g,'-').toLowerCase()+'.png';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);toast('Imagen descargada')},'image/png')}
const informeTabVS=informeTab;
informeTab=function(e){if(!e||!e.fecha||e.fecha>=today()||e.estado==='CANCELADO')return `${e&&e.fecha&&e.fecha>=today()?`<div class="wok" style="margin-bottom:12px">El informe automático se arma solo cuando termina el evento: asistencia, caja, comités, encuesta y comparación con la historia de la mesa.</div>`:''}${informeTabVS(e)}`;
 try{return vsInforme(e)}catch(err){console.warn('visita',err);return informeTabVS(e)}};

// reunión de mesa (diálogo)
function vsReunionForm(e,p){const r=S.reuniones.find(x=>x.eventoId===e.id)||{};const cs=S.compromisos.filter(c=>c.eventoId===e.id);const opts=vsPersonasOpts(e.mesaId,'');const hoy=today();
 const fila=i=>{const c=cs[i]||{};return `<div class="vs-cf"><div class="eb">Compromiso ${i+1}${i?' (opcional)':''}</div>${lgFld('vsr_t'+i,'Qué se va a hacer',c.texto,'text',i?'':'required placeholder="Ej: abrir el check-in 45 minutos antes"')}<div class="g2w">${lgSel('vsr_p'+i,'Responsable',opts,c.responsableId||'')}${lgFld('vsr_f'+i,'Para cuándo',c.vence||addDays(hoy,14),'date')}</div></div>`};
 const body=`<div class="t2 sm" style="margin-top:-8px">${esc(e.nombre)} · ${esc(fdate(e.fecha))}</div><div class="field"><span class="lg-lb">Qué revisaron</span><div class="lg-chk">${VS_REV.map(([k,l])=>`<label><input type="checkbox" name="vsr_rev" value="${k}" ${(r.revisado||VS_REV.map(x=>x[0])).includes(k)?'checked':''}><span>${esc(l)}</span></label>`).join('')}</div></div>
 <div class="field"><label for="vsr_ok">Qué funcionó</label><textarea id="vsr_ok" class="lg-ta" maxlength="600">${esc(r.funciono||'')}</textarea></div><div class="field"><label for="vsr_me">Qué mejorar</label><textarea id="vsr_me" class="lg-ta" maxlength="600">${esc(r.mejorar||'')}</textarea></div>${[0,1,2].map(fila).join('')}<div class="t3 xs">Los compromisos salen en la ficha del próximo evento y en Mi día de cada responsable.</div>`;
 lgDlg('Reunión de mesa',body,lgPie('Guardar reunión'),async f=>{const ahora=new Date().toISOString();const pre=vsPre(e);
  const nv=[0,1,2].map(i=>({i,texto:lgVal('vsr_t'+i),rid:lgVal('vsr_p'+i),vence:lgVal('vsr_f'+i)})).filter(x=>x.texto);if(!nv.length){toast('Escribe al menos un compromiso.');return false}
  if(nv.some(x=>!x.rid)){toast('Cada compromiso necesita un responsable.');return false}
  await lgPut('reuniones',r.id||pre+'reu-'+String(e.id).replace(/^demo-/,''),{eventoId:e.id,mesaId:e.mesaId,cuando:r.cuando||ahora,actualizado:ahora,por:r.por||p?.nombre||'',porId:r.porId||p?.id||'',revisado:[...f.querySelectorAll('input[name=vsr_rev]:checked')].map(x=>x.value),funciono:lgVal('vsr_ok'),mejorar:lgVal('vsr_me')});
  for(let i=0;i<3;i++){const x=nv.find(y=>y.i===i);const c=cs[i];if(!x){if(c)await del('compromisos',c.id);continue}
   const o={eventoId:e.id,mesaId:e.mesaId,texto:x.texto,responsableId:x.rid,responsableNombre:vsNomP(x.rid),vence:x.vence||addDays(today(),14),estado:c?.estado||'pendiente',creado:c?.creado||ahora};if(c)await lgUpd('compromisos',c.id,o);else await lgPut('compromisos',pre+uid(),o)}
  toast('Reunión guardada')})}
// compromisos visibles en un evento: los de la reunión más reciente de un evento anterior de la mesa
function vsComprPrev(e){const evs=S.eventos.filter(x=>x.mesaId===e.mesaId&&x.fecha<e.fecha&&S.reuniones.some(r=>r.eventoId===x.id)).sort((a,b)=>a.fecha<b.fecha?1:-1);const o=evs[0];return o?{o,cs:S.compromisos.filter(c=>c.eventoId===o.id)}:null}
function vsComprCard(e){const r=vsComprPrev(e);if(!r||!r.cs.length)return '';const pend=r.cs.filter(c=>c.estado!=='hecho').length;
 return `<section class="card vs-cc" style="margin-top:16px"><div class="ch" style="flex-wrap:wrap"><h2>Compromisos de la reunión anterior</h2><span class="t2 sm">${esc(r.o.nombre)} · ${pend?pl(pend,'pendiente','pendientes'):'todos hechos'}</span></div><div class="cpad">${vsComprLista(r.cs)}</div></section>`}
function vsVisitaCard(e){const v=vsDe(e);if(!e.visita&&!v)return '';const r=vsResumen(e,v);const hoy=today();const prox=r.items.filter(x=>x.f>=hoy).slice(0,3);const L=prox.length?prox:r.items.slice(0,3);
 return `<section class="card vs-vc" style="margin-top:16px"><div class="ch" style="flex-wrap:wrap"><h2>Visita del orador</h2><span class="t2 sm">${esc(jn(r.dias.length?vsDia(r.dias[0])+' – '+vsDia(r.dias[r.dias.length-1]):'',pl(r.es.length,'espacio','espacios')))}</span><span style="flex:1"></span><a class="btn s" href="#visita/${esc(encodeURIComponent(e.id))}">Itinerario</a></div><div class="cpad"><div class="vs-tl vs-mini">${v?L.map(x=>vsItemHTML(x,false,e.moneda)).join(''):'<div class="t2 sm">Aún no hay itinerario: arma la llegada, el hotel y los espacios con la mesa.</div>'}</div></div></section>`}
function vsEncDlg(e){const link=vsEncURL(e);lgDlg('Encuesta al público',`<div class="t2 sm" style="margin-top:-8px">${esc(e.nombre)}</div><div class="vs-lnk">${esc(link)}</div>${window.QRCode?'<div id="vsQR" class="vs-qr"></div>':''}<div class="t2 sm">5 preguntas, anónima, menos de un minuto. Ponla en la pantalla al final del evento o compártela por la lista de difusión. Las respuestas alimentan el informe y el «Resultado» del orador.</div><a class="btn pri lg-full" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('¿Cómo te fue en «'+e.nombre+'»? Cuéntanos en 1 minuto (anónimo): '+link)}">Compartir por WhatsApp</a><button type="button" class="btn lg-full" data-a="vsCopiarEnc" data-id="${esc(e.id)}">Copiar enlace</button>`,lgPie('','Cerrar'));const q=$('#vsQR');if(q&&window.QRCode)try{new QRCode(q,{text:link,width:180,height:180})}catch(err){}}

// ======================================================================
// PORTAL CENTRAL · tendencias por mesa y por región
// ======================================================================
const VS_TM={asis:['Asistencia','% de los que compraron que llegó',x=>Math.round(x)+'%',m=>m.pctAsis],cumpl:['Cumplimiento','% de tareas a tiempo',x=>Math.round(x)+'%',m=>m.cumpl],res:['Resultado','caja por evento, en US$ aprox.',x=>'US$ '+fk(x),m=>m.res==null?null:lgConv(m.res,m.mon,'USD')],nps:['Recomendación','encuesta: % de 5 menos % de 3 o menos',x=>(x>0?'+':'')+Math.round(x),m=>m.en.n?m.en.nps:null]};
function vsTendCard(){const hoy=today();const ms=S.mesas.filter(m=>!S.pais||(m.pais||'Sin país')===S.pais);const ids=new Set(ms.map(m=>m.id));const [tl,sub,fmt,get]=VS_TM[VS.tm]||VS_TM.asis;
 const evs=S.eventos.filter(e=>ids.has(e.mesaId)&&e.fecha&&e.fecha<hoy&&e.fecha>=addDays(hoy,-190)&&!['BORRADOR','CANCELADO'].includes(e.estado)).sort((a,b)=>a.fecha<b.fecha?-1:1);
 const val=new Map(evs.map(e=>[e.id,get(vsMet(e))]));const avg=a=>{a=a.filter(x=>x!=null&&isFinite(x));return a.length?a.reduce((p,q)=>p+q,0)/a.length:null};
 const meses=[];const d=new Date();for(let i=5;i>=0;i--){const t=new Date(d.getFullYear(),d.getMonth()-i,1);const k=t.getFullYear()+'-'+pad(t.getMonth()+1);const a=avg(evs.filter(e=>e.fecha.slice(0,7)===k).map(e=>val.get(e.id)));meses.push({l:MES[t.getMonth()],tl:MESL[t.getMonth()],v:a==null?0:Math.max(0,a),t:a==null?'sin eventos':fmt(a)})}
 const filas=ms.map(m=>{const l=evs.filter(e=>e.mesaId===m.id).map(e=>({e,v:val.get(e.id)})).filter(x=>x.v!=null);const u=l.slice(-5);return{m,u,last:u[u.length-1]?.v??null,prev:u[u.length-2]?.v??null}}).filter(r=>r.u.length).sort((a,b)=>(b.last??-1e9)-(a.last??-1e9));
 const paises=[...new Set(ms.map(m=>m.pais||'Sin país'))];const reg=paises.map(p=>({l:p,v:Math.max(0,avg(evs.filter(e=>(S.mesas.find(m=>m.id===e.mesaId)?.pais||'Sin país')===p).map(e=>val.get(e.id)))||0)})).filter(r=>r.v>0).sort((a,b)=>b.v-a.v);
 const spark=u=>{const mx=Math.max(1e-9,...u.map(x=>Math.abs(x.v)));return `<span class="vs-sp" aria-hidden="true">${u.map(x=>`<i class="${x.v<0?'neg':''}" style="height:${Math.max(8,Math.abs(x.v)/mx*100)}%" title="${esc(fdate(x.e.fecha)+': '+fmt(x.v))}"></i>`).join('')}</span>`};
 return `<section class="card vs-cen" style="margin-top:16px"><div class="ch" style="flex-wrap:wrap"><h2>Tendencias de los últimos eventos</h2><span class="t2 sm">${esc(sub)}</span></div><div class="cpad"><div class="chips vs-chips" role="group" aria-label="Indicador">${Object.entries(VS_TM).map(([k,[l]])=>`<button aria-pressed="${VS.tm===k}" data-a="vsTm" data-id="${k}">${esc(l)}</button>`).join('')}</div>
 <div class="vs-cg"><div><div class="eb">Región · promedio por mes</div>${vbars(meses,fmt)}</div>${!S.pais&&reg.length>1?`<div><div class="eb">Por país</div>${hbars(reg,fmt)}</div>`:''}</div>
 <div class="eb" style="margin-top:16px">Por mesa · últimos 5 eventos</div><div class="vs-tm">${filas.length?filas.map(r=>`<button type="button" class="vs-tr" data-a="irCap" data-id="${esc(r.m.id)}"><span class="mn"><b>${esc(r.m.ciudad||r.m.nombre)}</b>${ej(r.m)}<span class="t2 xs" style="display:block">${esc(r.m.pais||'')} · ${pl(r.u.length,'evento','eventos')}</span></span>${spark(r.u)}<span class="vs-tv"><b>${esc(fmt(r.last))}</b>${vsArrow(r.last,r.prev,false,VS.tm==='res'?0:1)}</span></button>`).join(''):'<div class="t3 sm">Sin eventos pasados con este dato.</div>'}</div><div class="t3 xs" style="margin-top:8px">La flecha compara el último evento de cada mesa con el anterior. Resultado convertido a US$ con tasas de referencia (≈).</div></div></section>`}

// ======================================================================
// MI DÍA: compromisos e invitaciones (envuelve yoAcciones)
// ======================================================================
const yoAccionesVS=yoAcciones;
yoAcciones=function(ms,p){let h=yoAccionesVS(ms,p);if(!p||!ms)return h;const hoy=today();const out=[];
 S.compromisos.filter(c=>c.mesaId===ms.id&&c.responsableId===p.id&&c.estado!=='hecho').sort((a,b)=>String(a.vence).localeCompare(String(b.vence))).forEach(c=>{const e=vsEv(c.eventoId);const [k,l]=cuando(c.vence,hoy);out.push(`<div class="mdt"><span class="mdtx"><b>${esc(c.texto)}</b><span class="xs t2">Compromiso · reunión de ${esc(e?.nombre||'la mesa')} · <span class="vs-w${k==='v'?' v':''}">${esc(l)}</span></span></span><button class="mdw r vs-mdw" data-a="vsComprOk" data-id="${esc(c.id)}">Hecho</button></div>`)});
 for(const v of S.visitas.filter(x=>x.mesaId===ms.id)){const e=vsEv(v.eventoId);if(!e||e.estado==='CANCELADO')continue;for(const s of v.espacios||[]){if(s.estado==='cancelado'||(s.fecha||e.fecha)<hoy)continue;if(!(s.avisados||[]).includes(p.id)||!vsInvitados(e,s).some(x=>x.id===p.id))continue;const r=(s.rsvp||{})[p.id];const lleno=s.cupo&&vsSi(s)>=s.cupo&&r!=='si';
  out.push(`<div class="mdt"><span class="mdtx"><b>${esc(vsTitulo(s))} con ${esc(vsFirst(e.orador)||'el orador')}</b><span class="xs t2">${esc(jn(vsDia(s.fecha),h12(s.hora),vsLugarN(s)))}${r?` · <span class="vs-w ${r==='si'?'ok':''}">${r==='si'?'Confirmaste':'No vas'}</span>`:''}</span></span>${r?`<button class="mdw vs-mdw" data-a="vsRsvp" data-ev="${esc(e.id)}" data-id="${esc(s.id)}" data-r="">Cambiar</button>`:lleno?'<span class="mdw w">Cupo lleno</span>':`<button class="mdw r vs-mdw" data-a="vsRsvp" data-ev="${esc(e.id)}" data-id="${esc(s.id)}" data-r="si">Voy</button><button class="mdw vs-mdw" data-a="vsRsvp" data-ev="${esc(e.id)}" data-id="${esc(s.id)}" data-r="no">No puedo</button>`}</div>`)}}
 return h+(out.length?`<div class="mdsec">Compromisos e invitaciones<span>${out.length}</span></div><div class="mdlist vs-md">${out.join('')}</div>`:'')};

// ficha del orador: «Resultado con el público» al lado de la calificación interna (envuelve histEval, que ya respeta verNivel)
const histEvalVS=histEval;
histEval=function(o){const h=histEvalVS(o);if(!h)return h;const r=vsOradorRes(o);if(!r.n)return h;
 return h+`<div class="evint vs-ores"><div class="eb" style="margin-top:0">Resultado con el público <span class="t3 xs" style="letter-spacing:0;text-transform:none;font-weight:500">· encuesta anónima de sus eventos${enMesa()?' de esta mesa':''}</span></div><div style="display:flex;gap:14px;align-items:baseline"><b style="font-size:26px">${esc(vsF1(r.avg))}</b><span class="t2 sm">de 5 · ${pl(r.evs,'evento','eventos')} · ${pl(r.n,'respuesta','respuestas')}${r.volv!=null?' · '+Math.round(r.volv)+'% volvería':''}</span></div></div>`};

// WhatsApp: ORA-05 con el itinerario real y plantilla VIS-01 (invitación a un espacio)
if(typeof WA_T==='object'&&!WA_T['VIS-01'])WA_T['VIS-01']={n:'Invitación a un espacio de la Visita',cat:'utility',para:'Invitados del espacio (personas de la mesa)',vars:['nombre','espacio','orador','fecha','hora','lugar'],bot:[['Recibido','ok']],adic:1};
const waGenerarVS=waGenerar;
waGenerar=function(now){const out=waGenerarVS(now);for(const m of out){if(m.codigo!=='ORA-05')continue;const e=vsEv(m.eventoId);const v=vsDe(e);if(v)m.texto=vsTextoOrador(e,v)}return out};
if(typeof lgEstG==='object'&&!lgEstG.planeado)lgEstG.planeado=['p','Planeado'];

// ======================================================================
// RUTAS Y ENVOLTURA DE render()
// ======================================================================
function vsRuta(){const h=decodeURIComponent(location.hash.slice(1));if(h.startsWith('encuesta/'))return{k:'enc',id:h.slice(9)};if(h.startsWith('visita/'))return{k:'vis',id:h.slice(7)};return null}
function vsDespues(){const v=view();const app=$('#app');if(!app||document.body.classList.contains('gate')||document.body.classList.contains('pub'))return;
 if(v==='evento'){const e=evento();if(!e||evAjeno(e)||!aprobadoEv(e))return;const q=app.querySelector('.evqa');
  if(q&&!q.querySelector('[data-vs]')){let add='';if(e.visita||vsDe(e))add+=qrow18(`href="#visita/${esc(encodeURIComponent(e.id))}" data-vs="1"`,VS_IC.avion,'Visita del orador','Itinerario, hotel y espacios con la mesa');
   if(e.fecha<today())add+=qrow18('data-a="evTab" data-id="informe" type="button" data-vs="1"',VS_IC.inf,'Informe automático','Asistencia, caja, comités, encuesta y comparación','button');
   if(e.fecha<=addDays(today(),1))add+=qrow18(`data-a="vsEncuesta" data-id="${esc(e.id)}" type="button" data-vs="1"`,VS_IC.enc,'Encuesta al público','Enlace anónimo de 5 preguntas','button');
   q.insertAdjacentHTML('beforeend',add)}
  const st=app.querySelector('.estc');if(st&&!app.querySelector('.vs-cc,.vs-vc'))st.insertAdjacentHTML('afterend',vsComprCard(e)+vsVisitaCard(e))}
 if(v==='interno'&&!enMesa()&&!app.querySelector('.vs-cen')&&S.mesas.length){const w=app.querySelector('.wa-cen');const h=vsTendCard();if(w)w.insertAdjacentHTML('beforebegin',h);else app.insertAdjacentHTML('beforeend',h)}}
const renderVS0=render;
render=function(){const r=vsRuta();
 if(!r){renderVS0();try{vsDespues()}catch(err){console.warn('visita',err)}return}
 if(r.k==='enc'){document.body.classList.remove('gate');document.body.classList.add('pub');document.body.dataset.vista='encuesta';try{cerrarMas18()}catch(_){}
  $('#app').innerHTML=S.loaded?vsEncuestaPub(r.id):'<p class="t2" style="padding:40px">Cargando…</p>';return}
 // #visita/<id>: se pinta el shell con #manual (como el asistente) y luego se reemplaza el contenido
 const h=location.hash;history.replaceState(null,'','#manual');try{renderVS0()}finally{history.replaceState(null,'',h)}
 if(document.body.classList.contains('gate')||!S.loaded)return;
 document.body.dataset.vista='visita';const mark=(sel,k)=>document.querySelectorAll(sel).forEach(a=>{const on=a.dataset.v===k;a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});mark('#nav a','mesa');mark('#tabbar a','flujo');
 $('#masBtn')?.classList.remove('on');$('#app').innerHTML=vsPagina(r.id)};

// ---------- acciones ----------
const vsEvEl=el=>vsEv(el.dataset.ev||el.dataset.id||S.vsEid);
const A_VS={
 vsActivar:el=>{const e=vsEv(el.dataset.id);if(!e||!vsPuede(e))return;lgReq(e,async()=>{await lgUpd('eventos',e.id,{visita:true});await vsGuardar(e,{origen:vsOrador(e)?.ciudad||''});toast('Visita activada')},'Para editar la Visita, dinos quién eres.')},
 vsLleg:()=>{const e=vsEv(S.vsEid);if(!e||!vsPuede(e))return;lgReq(e,()=>vsLlegForm(e),'Para editar la Visita, dinos quién eres.')},
 vsEspNuevo:el=>{const e=vsEv(el.dataset.id);if(!e||!vsPuede(e))return;lgReq(e,()=>vsEspForm(e,null),'Para editar la Visita, dinos quién eres.')},
 vsEsp:el=>{const e=vsEv(S.vsEid);const s=vsDe(e)?.espacios?.find(x=>x.id===el.dataset.id);if(!e||!s||!vsPuede(e))return;lgReq(e,()=>vsEspForm(e,s),'Para editar la Visita, dinos quién eres.')},
 vsEspQuitar:async el=>{const e=vsEv(el.dataset.ev);const v=vsDe(e);if(!e||!v)return;const s=v.espacios.find(x=>x.id===el.dataset.id);if(!s)return;const d=$('#dlg');
  const es=s.avisados?.length||e.fecha<today()?v.espacios.map(x=>x.id===s.id?Object.assign({},x,{estado:'cancelado'}):x):v.espacios.filter(x=>x.id!==s.id);try{await vsGuardar(e,{espacios:es});if(d.open)d.close();toast(s.avisados?.length?'Espacio cancelado (los invitados ya tenían aviso)':'Espacio quitado')}catch(err){}},
 vsCompartir:el=>{const e=vsEv(el.dataset.id);if(!e)return;const o=vsOrador(e);const w=o?.whatsapp?wa(o.whatsapp):'https://wa.me/';window.open((w||'https://wa.me/')+'?text='+encodeURIComponent(vsTextoOrador(e,vsDe(e))),'_blank','noopener');vsAgendaLista(e)},
 vsCopiar:el=>{const e=vsEv(el.dataset.id);if(!e)return;copy(vsTextoOrador(e,vsDe(e)));vsAgendaLista(e)},
 vsPNG:el=>{const e=vsEv(el.dataset.id);if(e)vsPNG(e)},
 vsInfPNG:el=>{const e=vsEv(el.dataset.id);if(e&&!evAjeno(e))vsInfPNG(e)},
 vsEncuesta:el=>{const e=vsEv(el.dataset.id);if(e&&!evAjeno(e))vsEncDlg(e)},
 vsCopiarEnc:el=>{const e=vsEv(el.dataset.id);if(e)copy(vsEncURL(e))},
 vsReunion:el=>{const e=vsEv(el.dataset.id);if(!e||evAjeno(e))return;if(e.fecha>=today()){toast('La reunión de mesa es después del evento.');return}lgReq(e,p=>vsReunionForm(e,p),'Para registrar la reunión, dinos quién eres.')},
 vsComprOk:el=>{const c=S.compromisos.find(x=>x.id===el.dataset.id);if(!c)return;const ms=S.mesas.find(m=>m.id===c.mesaId);if(!ms||(enMesa()&&c.mesaId!==S.portal))return;if(!needM(ms))return;
  conIdentidad(ms,async p=>{const h=c.estado==='hecho';await lgUpd('compromisos',c.id,{estado:h?'pendiente':'hecho',hecho:h?null:{por:p.nombre,porId:p.id,cuando:new Date().toISOString()}}).catch(()=>{});toast(h?'Compromiso reabierto':'¡Compromiso cumplido!')},'Para marcar el compromiso, dinos quién eres.')},
 vsRsvp:async el=>{const e=vsEv(el.dataset.ev);const v=vsDe(e);const s=v?.espacios?.find(x=>x.id===el.dataset.id);if(!s)return;const ms=S.mesas.find(m=>m.id===e.mesaId);const p=yoMesa(ms);if(!p||!needM(ms))return;const r=el.dataset.r;
  if(r==='si'&&s.cupo&&vsSi(s)>=s.cupo){toast('El cupo ya está lleno.');return}const rs=Object.assign({},s.rsvp||{});if(r)rs[p.id]=r;else delete rs[p.id];
  await lgUpd('visitas',v.id,{espacios:v.espacios.map(x=>x.id===s.id?Object.assign({},x,{rsvp:rs}):x)}).catch(()=>{});toast(r==='si'?'¡Confirmado! Te esperamos':r==='no'?'Listo, avisamos que no vas':'Puedes volver a responder')},
 vsTm:el=>{VS.tm=el.dataset.id;render()}
};
Object.assign(A,A_VS);
// encuesta pública: mostrar el código del líder y enviar
document.addEventListener('change',ev=>{const t=ev.target;if(t.name==='vsk'){const w=$('#vsCodW');if(w)w.hidden=t.value!=='lider'}});
document.addEventListener('submit',async ev=>{const f=ev.target;if(f.id!=='vsEncForm')return;ev.preventDefault();const e=vsEv(f.dataset.id);if(!e)return;const g=n=>f.querySelector(`input[name=${n}]:checked`)?.value||'';
 const cal=+g('vsc');const err=$('#vsErr');if(!cal){if(err)err.textContent='Elige de 1 a 5 estrellas.';return}if(!g('vsv')||!g('vsk')){if(err)err.textContent='Responde las preguntas 4 y 5.';return}
 const o={eventoId:e.id,mesaId:e.mesaId,cal,gusto:String($('#vsg')?.value||'').trim().slice(0,400),mejorar:String($('#vsm')?.value||'').trim().slice(0,400),volveria:g('vsv'),canal:g('vsk'),codigo:g('vsk')==='lider'?String($('#vscod')?.value||'').trim().toUpperCase().slice(0,30):'',creado:new Date().toISOString()};
 if(!isDemo(e.id)&&!S.db){if(err)err.textContent='No se pudo guardar: la plataforma está sin conexión. Intenta más tarde.';return}
 const b=f.querySelector('[type=submit]');if(b)b.disabled=true;try{await put('encuestas',vsPre(e)+uid(),o);ls.set('la-enc-'+e.id,'1');S.vsEncOk=e.id;render();scrollTo(0,0)}catch(x){if(err)err.textContent='No se pudo guardar. Intenta de nuevo.';if(b)b.disabled=false}});

// ======================================================================
// ARRANQUE Y DATOS DE EJEMPLO (solo memoria)
// ======================================================================
function vsArranque(){Object.keys(VS_T).map(VS_TAREA).concat([VS_TAR_LLEGADA,VS_TAR_HOTEL]).forEach(t=>{if(!FASES[1][2].includes(t))FASES[1][2].push(t)});try{demoVisita()}catch(err){console.warn('demoVisita',err)}}
function demoVisita(){mix();let s=73;const rnd=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
 const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1));const pick=a=>a[Math.floor(rnd()*a.length)];const hoy=today();
 const P=(mid,f)=>D.personas.filter(p=>p.mesaId===mid&&f(p));const co=(mid,c)=>P(mid,p=>p.comite===c&&p.rol==='Coordinador de comité')[0]||P(mid,p=>p.comite===c)[0];
 const GUS=['La energía del orador','Los testimonios','Muy bien organizado','El networking con otros líderes','La puntualidad','El contenido práctico','La música y el ambiente','Que explicaron el plan paso a paso','El espacio para preguntas',''];
 const MEJ=['El sonido al fondo del salón','Empezar a la hora','Más sillas, se llenó','Que el refrigerio alcance para todos','La fila del registro fue lenta','Más tiempo para preguntas','El parqueadero','El aire acondicionado','','',''];
 const encs=(e,n,base,spread,codes)=>{for(let i=0;i<n;i++){const c=Math.max(1,Math.min(5,Math.round(base+(rnd()-.45)*spread)));const can=pick(['whatsapp','whatsapp','instagram','lider','lider','otro']);
   D.encuestas.push({id:'demo-enc'+D.encuestas.length,eventoId:e.id,mesaId:e.mesaId,cal:c,gusto:c>=4?pick(GUS):'',mejorar:c<=4?pick(MEJ):'',volveria:c>=4?(rnd()<.92?'si':'talvez'):c===3?(rnd()<.5?'talvez':'si'):(rnd()<.5?'no':'talvez'),canal:can,codigo:can==='lider'&&codes.length?pick(codes):'',creado:addDays(e.fecha,ri(0,2))+'T'+pad(ri(18,23))+':'+pad(ri(0,59))+':00'})}};
 // 1) encuestas para los eventos pasados (últimos 6 meses) de todas las mesas de ejemplo
 const fac={};D.mesas.forEach(m=>fac[m.id]=3.5+rnd()*1.1);
 for(const e of D.eventos.filter(x=>x.fecha<hoy&&x.fecha>=addDays(hoy,-190)&&!x.estado&&x.id!=='demo-e4')){const asis=D.registros.filter(r=>r.eventoId===e.id&&r.checkin).reduce((a,r)=>a+(r.personas||1),0);const codes=[...new Set(D.registros.filter(r=>r.eventoId===e.id&&r.codigo).map(r=>r.codigo))];encs(e,Math.min(45,Math.round(asis*(.08+rnd()*.1))),fac[e.mesaId]+(rnd()-.5)*.6,2.4,codes)}
 // 2) Bogotá: dos Master class anteriores para comparar (con ventas, tareas, gastos y cierre)
 const bog='demo-bog';const e4=D.eventos.find(e=>e.id==='demo-e4');if(!e4)return;const cap=P(bog,p=>p.rol==='Capitán')[0];const fin=co(bog,'Finanzas');
 const lideres=[...new Set(D.registros.filter(r=>r.mesaId===bog&&r.codigo).map(r=>r.codigo))];
 [[-305,168,.71,3.8,'Oro Paula Mejía'],[-215,192,.77,4.0,'Platino Ricardo Salazar']].forEach(([dd,sold,chk,cal,ora],j)=>{const fecha=addDays(hoy,dd);const id='demo-vh'+j;
  const e=Object.assign({},e4,{id,fecha,nombre:'Master class · '+MESL[+fecha.slice(5,7)-1].replace(/^./,c=>c.toUpperCase()),orador:ora,oradorId:'',creado:addDays(fecha,-35),visita:false,meta:0,delegados:{}});delete e.meta;D.eventos.push(e);
  let n=0;while(n<sold){const g=rnd()<.07;D.registros.push({id:'demo-vr'+D.registros.length,eventoId:id,mesaId:bog,nombre:'Asistente',telefono:'',entrada:g?'Entrada de grupo':'Entrada general',personas:g?6:1,total:g?50:10,codigo:rnd()<.5?pick(lideres):'',codigoBoleta:'LA-V'+j+D.registros.length,checkin:rnd()<chk,creado:addDays(fecha,-ri(0,25))+'T12:00:00',pago:'simulado'});n+=g?6:1}
  for(const c of comitesEv(e))for(const [tt,o] of checkEv(e,c)){const t={id:id+'-'+c.slice(0,3)+'-'+tt.length+o,eventoId:id,mesaId:bog,comite:c,titulo:tt,vence:addDays(fecha,o),estado:'hecho'};if(rnd()<(j?.12:.2))t.tarde=true;t.cambio=addDays(fecha,o+(t.tarde?ri(1,3):-ri(0,2)))+'T10:00:00';D.tareas.push(t)}
  [['lugar',0],['sonido',ri(160,200)],['refrigerio',Math.round(sold*2.3)],['impresos',ri(50,80)],['hospedaje',ri(60,90)]].forEach(([k,val])=>{if(val)D.gastos.push({id:'demo-g'+D.gastos.length,eventoId:id,mesaId:bog,rubro:k,lugarId:'',proveedorId:'',proveedorNombre:'Varios',valor:val,moneda:'USD',fecha:addDays(fecha,-3),comite:LG_RUBRO_COM[k],descripcion:'',comprobante:'',porId:'',porNombre:'',creado:addDays(fecha,-3)+'T12:00:00',estado:'aprobado',aprobado:{por:fin?.nombre||'Finanzas',porId:fin?.id||'',cuando:addDays(fecha,1)+'T18:00:00'}})});
  D.cierres.push(Object.assign({id,eventoId:id,mesaId:bog,por:fin?.nombre||'Finanzas',porId:fin?.id||'',cuando:addDays(fecha,2)+'T19:00:00'},lgCajaDemo(e)));
  encs(e,ri(18,26),cal,2.2,lideres)});
 // 3) la Master class de noviembre: Visita completa de 3 días, encuesta, mensajes, reunión y compromisos
 const ora=D.oradores.find(o=>o.id===e4.oradorId);e4.visita=true;e4.meta=260;e4.horaInicio='15:30';e4.horaApertura='14:30';const F=e4.fecha;const ac=co(bog,'Atención al orador');const ac2=P(bog,p=>p.comite==='Atención al orador'&&p.id!==ac?.id)[0];
 const hot=D.lugares.find(l=>l.nombre==='Hotel Tequendama');const ag=D.lugares.find(l=>l.nombre==='Centro de Convenciones Ágora');
 const dia=P(bog,p=>/^Diamante/.test(p.rango||''));const lid=P(bog,p=>LIDER.includes(p.rol));const nuevos=P(bog,p=>p.rango==='Platino');
 const rs=(l,f)=>Object.fromEntries(l.map(id=>[id,f(id)]));
 const esp=[
  {id:'e4a',tipo:'almuerzo',titulo:'Almuerzo de bienvenida',fecha:addDays(F,-1),hora:'13:00',fin:'14:30',lugar:'Restaurante Club Colombia, Zona G',lugarId:'',comite:'Protocolo',filtro:'lideres',invitados:[],cupo:8,costo:180,estado:'hecho',notas:'Mesa reservada a nombre de la mesa de Bogotá'},
  {id:'e4b',tipo:'cena',titulo:'',fecha:addDays(F,-1),hora:'19:30',fin:'22:00',lugar:'Hotel Tequendama, restaurante La Sabana',lugarId:'',comite:'Protocolo',filtro:'diamantes',invitados:[cap?.id].filter(Boolean),cupo:12,costo:420,estado:'hecho',notas:'Menú de 3 tiempos'},
  {id:'e4c',tipo:'entrevista',titulo:'Entrevista en vivo para Instagram',fecha:F,hora:'09:30',fin:'10:15',lugar:'Hotel Tequendama, lobby',lugarId:'',comite:'Comunicaciones',filtro:'',invitados:[co(bog,'Comunicaciones')?.id].filter(Boolean),cupo:0,costo:0,estado:'hecho',notas:''},
  {id:'e4d',tipo:'fotos',titulo:'Sesión de fotos para redes',fecha:F,hora:'11:00',fin:'12:00',lugar:ag?.nombre||'Centro de Convenciones Ágora',lugarId:ag?.id||'',comite:'Comunicaciones',filtro:'',invitados:[],cupo:0,costo:60,estado:'hecho',notas:'Fotógrafo de la mesa'},
  {id:'e4e',tipo:'reunion',titulo:'Reunión privada con nuevos Platinos',fecha:F,hora:'18:30',fin:'19:30',lugar:'Oficina Gano Excel Bogotá, sala de juntas',lugarId:'',comite:'Protocolo',filtro:'platinos',invitados:[],cupo:10,costo:0,estado:'hecho',notas:''},
  {id:'e4f',tipo:'inmersion',titulo:'Inmersión: visita al centro de distribución de un líder',fecha:addDays(F,1),hora:'09:00',fin:'11:30',lugar:'Centro de distribución, barrio Galerías',lugarId:'',comite:'Atención al orador',filtro:'',invitados:[cap?.id,ac?.id].filter(Boolean),cupo:6,costo:35,estado:'hecho',notas:'Transporte ida y vuelta'}];
 esp.forEach(x=>{const e={mesaId:bog};const inv=[...new Set((x.invitados||[]).concat(vsFiltro0(x.filtro)))];x.avisados=inv;x.rsvp=rs(inv,()=>rnd()<.85?'si':'no')});
 function vsFiltro0(k){if(!k)return [];if(k==='diamantes')return dia.map(p=>p.id);if(k==='lideres')return lid.map(p=>p.id);if(k==='platinos')return P(bog,p=>/^(Diamante|Platino)/.test(p.rango||'')).map(p=>p.id);return []}
 D.visitas.push({id:'demo-vis-e4',eventoId:'demo-e4',mesaId:bog,origen:ora?.ciudad||'Pereira',creado:addDays(F,-20)+'T10:00:00',actualizado:addDays(F,-2)+'T10:00:00',
  llegada:{medio:'Vuelo',detalle:'LA 4123 desde Pereira',fecha:addDays(F,-1),hora:'10:40',lugar:'Aeropuerto El Dorado, puerta 5',recogeId:ac?.id||'',costo:95},
  hotel:{lugarId:hot?.id||'',nombre:hot?.nombre||'Hotel Tequendama',checkin:addDays(F,-1),checkout:addDays(F,1),confirmacion:'TQ-88231',costo:140,hora:'12:00'},
  regreso:{medio:'Vuelo',detalle:'LA 4128 a Pereira',fecha:addDays(F,1),hora:'14:10',lugar:'Aeropuerto El Dorado',llevaId:ac2?.id||ac?.id||'',costo:0},espacios:esp});
 // tareas de la Visita (hechas) y gastos aprobados; luego se rehace el cierre congelado con esos gastos
 const tz=(c,t,f,id,tarde)=>D.tareas.push({id:'demo-e4-vis-'+id,eventoId:'demo-e4',mesaId:bog,comite:c,titulo:t,vence:addDays(f,-2),estado:'hecho',visita:true,cambio:addDays(f,tarde?-1:-3)+'T11:00:00',tarde:!!tarde});
 esp.forEach((x,i)=>tz(x.comite,VS_TAREA(x.tipo),x.fecha,x.id,i===3));tz('Atención al orador',VS_TAR_LLEGADA,addDays(F,-1),'llegada');tz('Atención al orador',VS_TAR_HOTEL,addDays(F,-4),'hotel');
 const gv=(id,rubro,val,c,desc,f)=>D.gastos.push({id:'demo-gvis-e4-'+id,eventoId:'demo-e4',mesaId:bog,rubro,lugarId:'',proveedorId:'',proveedorNombre:desc,valor:val,moneda:'USD',fecha:f,comite:c,descripcion:'Visita · '+desc,comprobante:'',porId:'',porNombre:'Visita del orador',creado:f+'T12:00:00',estado:'aprobado',aprobado:{por:fin?.nombre||'Finanzas',porId:fin?.id||'',cuando:addDays(F,1)+'T18:00:00'},visita:true});
 esp.filter(x=>x.costo).forEach(x=>gv(x.id,VS_T[x.tipo].r,x.costo,x.comite,vsTitulo(x),x.fecha));gv('trans','transporte',95,'Atención al orador','tiquete Pereira–Bogotá',addDays(F,-6));gv('hotel','hospedaje',140,'Atención al orador','Hotel Tequendama, 2 noches',addDays(F,-1));
 const ci=D.cierres.findIndex(c=>c.eventoId==='demo-e4');const c0=ci>=0?D.cierres[ci]:{id:'demo-e4',eventoId:'demo-e4',mesaId:bog,por:fin?.nombre||'Finanzas',porId:fin?.id||'',cuando:addDays(F,2)+'T19:00:00'};const nc=Object.assign({},c0,lgCajaDemo(e4));if(ci>=0)D.cierres[ci]=nc;else D.cierres.push(nc);
 // encuesta de la Master class (42 respuestas con comentarios reales)
 const C4=[[5,'La historia de Paula con su familia, muy real','Que empiece a la hora','si','whatsapp'],[5,'Los testimonios con el producto','','si','lider'],[4,'Muy práctica, salí con tareas claras','El sonido se oía bajo atrás','si','instagram'],[5,'La energía de toda la mesa','Más sillas, mucha gente de pie','si','lider'],[3,'El networking','Empezó 25 minutos tarde','talvez','whatsapp'],[4,'Que explicaron el plan paso a paso','El sonido al fondo del salón','si','whatsapp'],[5,'Me encantó la dinámica de preguntas','','si','lider'],[2,'','La fila del registro fue muy lenta y empezó tarde','no','otro'],[4,'El lugar, fácil de llegar','El aire acondicionado','si','instagram'],[5,'Todo','','si','whatsapp'],[4,'El contenido de producto','Que la presentación se vea mejor en la pantalla','si','lider'],[3,'La música','Empezar a la hora','talvez','whatsapp']];
 const e4c=[...new Set(D.registros.filter(r=>r.eventoId==='demo-e4'&&r.codigo).map(r=>r.codigo))];
 for(let i=0;i<42;i++){const b=C4[i%C4.length];const c=i<C4.length?b[0]:Math.max(2,Math.min(5,Math.round(4.35+(rnd()-.5)*2.1)));D.encuestas.push({id:'demo-enc'+D.encuestas.length,eventoId:'demo-e4',mesaId:bog,cal:c,gusto:i<C4.length?b[1]:(c>=4?pick(GUS):''),mejorar:i<C4.length?b[2]:(c<=4?pick(MEJ):''),volveria:i<C4.length?b[3]:(c>=4?'si':c===3?'talvez':'no'),canal:i<C4.length?b[4]:pick(['whatsapp','instagram','lider','lider']),codigo:(i<C4.length?b[4]:'')==='lider'&&e4c.length?pick(e4c):'',creado:addDays(F,ri(0,2))+'T'+pad(ri(18,23))+':'+pad(ri(0,59))+':00'})}
 // mensajes del asistente que salieron para ese evento (WhatsApp; costo con tarifas de Colombia)
 if(D.mensajes&&typeof waMsg==='function'){const T=WA.tarifa;const mk=(o,dd,hh)=>{const cu=waAt(addDays(F,dd),hh,'America/Bogota');const m=waMsg(Object.assign({eventoId:'demo-e4',mesaId:bog},o,{cuando:cu}));m.estado='enviado';m.enviado=cu.toISOString();m.costoEstimado=o.gratis?0:(T[m.cat]||0)*(m.n||1);m.ventana=!!o.gratis;D.mensajes.push(m)};
  const or={para:'ora:'+(ora?.id||'x'),paraNombre:e4.orador,rol:'orador',comite:'Oradores',telefono:ora?.whatsapp||''};
  mk(Object.assign({},or,{clave:'d4o1',codigo:'ORA-01',texto:`Hola, Paula. La mesa de Bogotá te invita como orador en «${e4.nombre}».`}),-30,'10:00');mk(Object.assign({},or,{clave:'d4o2',codigo:'ORA-02',gratis:1,texto:'¡Gracias por confirmar, Paula! Necesitamos tu foto, el título y tus diapositivas.'}),-29,'10:05');mk(Object.assign({},or,{clave:'d4o3',codigo:'ORA-03',gratis:1,texto:`Paula, tu encargado de Atención al orador es ${ac?.nombre||'Atención al orador'}.`}),-29,'10:06');
  mk(Object.assign({},or,{clave:'d4o5',codigo:'ORA-05',texto:vsTextoOrador(e4,D.visitas[D.visitas.length-1])}),-10,'10:00');mk(Object.assign({},or,{clave:'d4o4',codigo:'ORA-04',gratis:1,texto:'Paula, mañana es la Master class. Te esperamos.'}),-1,'10:00');
  COMITES.forEach((c,i)=>{const p=co(bog,c);if(!p)return;mk({para:p.id,paraNombre:p.nombre,rol:'delegado',comite:c,clave:'d4l'+i,codigo:'LAN-01',texto:`Hola, ${vsFirst(p.nombre)}: se lanzó «${e4.nombre}». Tienes tareas en la plataforma.`},-34,'09:00');if(i%2)mk({para:p.id,paraNombre:p.nombre,rol:'delegado',comite:c,clave:'d4t'+i,codigo:'TAR-01',texto:'Recordatorio de tarea.'},-8+i,'09:00')});
  esp.forEach((x,i)=>{(x.avisados||[]).slice(0,6).forEach((pid,k)=>{const p=D.personas.find(y=>y.id===pid);if(p)mk({para:p.id,paraNombre:p.nombre,rol:'invitado',comite:x.comite,clave:'d4v'+i+'-'+k,codigo:'VIS-01',texto:`Hola, ${vsFirst(p.nombre)}. Te invitamos a ${vsTitulo(x).toLowerCase()} con Paula Mejía.`},-12,'11:00')})});
  [['VEN-01',-14],['VEN-02',-7],['VEN-03',-3],['VEN-04',-1],['VEN-05',0]].forEach(([cd,dd])=>mk({para:'lista:'+bog,paraNombre:'Difusión · Bogotá',rol:'difusión',n:640,clave:'d4'+cd,codigo:cd,texto:`«${e4.nombre}» · entradas: ${pagURL(e4)}`},dd,dd?'10:00':'08:00'))}
 // reunión de mesa y compromisos (aparecen en el próximo evento y en Mi día)
 const lg=co(bog,'Logística'),or1=co(bog,'Oradores');
 D.reuniones.push({id:'demo-reu-e4',eventoId:'demo-e4',mesaId:bog,cuando:addDays(F,4)+'T19:00:00',por:cap?.nombre||'Capitán',porId:cap?.id||'',revisado:VS_REV.map(x=>x[0]),funciono:'La Visita de 3 días: la cena con los Diamantes y la inmersión dejaron 4 nuevos Platinos comprometidos. Las ventas por código de líder.',mejorar:'Empezamos 25 minutos tarde por la fila del registro. La presentación de la oradora llegó el mismo día. El sonido no alcanzó al fondo.'});
 [['Abrir el check-in 45 minutos antes y con dos filas',lg,addDays(hoy,4),'pendiente'],['Pedir las diapositivas al orador 10 días antes, por la ventanilla del asistente',or1,addDays(hoy,-3),'hecho'],['Conseguir 2 patrocinios de refrigerio para el Panel de salud',cap,addDays(hoy,5),'pendiente']].forEach(([t,p,v,st],i)=>D.compromisos.push({id:'demo-cmp'+i,eventoId:'demo-e4',mesaId:bog,texto:t,responsableId:p?.id||'',responsableNombre:p?.nombre||'',vence:v,estado:st,creado:addDays(F,4)+'T19:30:00',hecho:st==='hecho'?{por:p?.nombre||'',porId:p?.id||'',cuando:addDays(hoy,-4)+'T09:00:00'}:null}));
 // 4) Academia de Bogotá (ficha nueva, en 18 días): Visita en preparación, con tareas y gastos planeados
 const f3=D.eventos.find(e=>e.id==='demo-f3');if(f3){const G=f3.fecha;const o3=D.oradores.find(o=>o.id===f3.oradorId);const pr=co(bog,'Protocolo');
  const e3s=[{id:'f3a',tipo:'cena',titulo:'Cena con los Diamantes de la mesa',fecha:addDays(G,-1),hora:'19:30',fin:'',lugar:'Restaurante Leo, La Macarena',lugarId:'',comite:'Protocolo',filtro:'diamantes',invitados:[cap?.id].filter(Boolean),cupo:10,costo:1600000,estado:'confirmado',notas:'Reservar salón privado'},
   {id:'f3b',tipo:'entrevista',titulo:'',fecha:G,hora:'07:30',fin:'08:00',lugar:'Centro de Convenciones Ágora',lugarId:ag?.id||'',comite:'Comunicaciones',filtro:'',invitados:[],cupo:0,costo:0,estado:'propuesto',notas:'Historia para Instagram'},
   {id:'f3c',tipo:'reunion',titulo:'Reunión privada con el liderazgo',fecha:addDays(G,1),hora:'09:00',fin:'10:30',lugar:'Oficina Gano Excel Bogotá',lugarId:D.lugares.find(l=>l.nombre==='Oficina Gano Excel Bogotá')?.id||'',comite:'Protocolo',filtro:'lideres',invitados:[],cupo:8,costo:0,estado:'propuesto',notas:''}];
  e3s.forEach(x=>{const inv=[...new Set((x.invitados||[]).concat(vsFiltro0(x.filtro)))];x.avisados=x.estado==='confirmado'?inv:[];x.rsvp=x.estado==='confirmado'?Object.fromEntries(inv.slice(0,3).map(id=>[id,'si'])):{}});
  D.visitas.push({id:'demo-vis-f3',eventoId:'demo-f3',mesaId:bog,origen:o3?.ciudad||'Medellín',creado:addDays(hoy,-1)+'T10:00:00',actualizado:hoy+'T08:00:00',llegada:{medio:'Vuelo',detalle:'AV 9341 desde Medellín',fecha:addDays(G,-1),hora:'16:20',lugar:'Aeropuerto El Dorado',recogeId:ac?.id||'',costo:420000},hotel:{lugarId:hot?.id||'',nombre:hot?.nombre||'',checkin:addDays(G,-1),checkout:addDays(G,1),confirmacion:'',costo:520000},regreso:{medio:'Vuelo',detalle:'',fecha:addDays(G,1),hora:'',llevaId:'',costo:0},espacios:e3s});
  const tp=(c,t,f,id)=>D.tareas.push({id:'demo-f3-vis-'+id,eventoId:'demo-f3',mesaId:bog,comite:c,titulo:t,vence:addDays(f,-2),estado:'pendiente',visita:true});
  e3s.forEach(x=>tp(x.comite,VS_TAREA(x.tipo),x.fecha,x.id));tp('Atención al orador',VS_TAR_LLEGADA,addDays(G,-1),'llegada');tp('Atención al orador',VS_TAR_HOTEL,addDays(G,-4),'hotel');
  const gp=(id,rubro,val,c,desc,f)=>D.gastos.push({id:'demo-gvis-f3-'+id,eventoId:'demo-f3',mesaId:bog,rubro,lugarId:'',proveedorId:'',proveedorNombre:'',valor:val,moneda:'COP',fecha:f,comite:c,descripcion:'Visita · '+desc,comprobante:'',porId:'',porNombre:'Visita del orador',creado:hoy+'T08:00:00',estado:'planeado',aprobado:null,visita:true});
  gp('f3a','otros',1600000,'Protocolo','Cena con los Diamantes de la mesa',addDays(G,-1));gp('hotel','hospedaje',520000,'Atención al orador','hotel del orador',addDays(G,-1));gp('trans','transporte',420000,'Atención al orador','llegada y regreso del orador',addDays(G,-1));
  D.avisos.push({id:'demo-avvis0',eventoId:'demo-f3',mesaId:bog,comite:'Invitados',tipo:'visita-invitacion',espacioId:'f3a',para:'invitados',paraNombre:(e3s[0].avisados||[]).map(id=>D.personas.find(p=>p.id===id)?.nombre).filter(Boolean).join(', '),copia:'',copiaNombre:'',texto:`Invitación: Cena con los Diamantes de la mesa con ${f3.orador} · ${vsDia(addDays(G,-1))}, 7:30 p. m., Restaurante Leo. Confirma en Mi día. Cupo: 10.`,creado:hoy+'T08:00:00'})}
}

// Acceso para pruebas automáticas
window.VS_API={VS,vsItems,vsTextoOrador,vsMet,vsCompara,vsDestacados,vsEncRes,vsDe,vsTendCard,demoVisita};
