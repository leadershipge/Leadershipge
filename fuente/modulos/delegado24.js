// ======================================================================
// delegado24 · Portal de delegado de comité: «Marca delegado de qué comité y ciudad y ya entra directo a su labor.»
// Entrada: ciudad → comité (7 botones) → directo a la labor del próximo evento de ese comité. El nombre NO es un paso:
// si el comité tiene delegado de la semana, «Hoy eres: <nombre> · No soy yo»; si no, un «¿Cómo te llamas?» opcional.
// Inicio = «Tu labor hoy»: tareas del comité para ese evento (máx. 3 + «Ver todas») y UNA herramienta del comité.
// Barra: Hoy · Evento · Cambiar. Va después de portales23 (última envoltura de render()). Notas en app/portales23.md
// ======================================================================
const D24IC={'Oradores':'M12 2a3 3 0 00-3 3v6a3 3 0 006 0V5a3 3 0 00-3-3zM19 10v1a7 7 0 01-14 0v-1M12 18v4M8 22h8',
 'Comunicaciones':'M3 11v2a1 1 0 001 1h2l5 4V6L6 10H4a1 1 0 00-1 1zM15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13',
 'Audiovisuales':'M3 5h18v12H3zM8 21h8M12 17v4M10 8.5v5l4-2.5z',
 'Logística':'M3 7.5l9-4.5 9 4.5v9L12 21l-9-4.5zM3 7.5l9 4.5 9-4.5M12 12v9',
 'Protocolo':'M9 3h6v3H9zM7 4.5H5V21h14V4.5h-2M8.5 11h7M8.5 15h5',
 'Finanzas':'M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6',
 'Atención al orador':'M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 00-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 000-7.8z'};
const DEL24R=['yo','tareas','evento','labor'];
// la herramienta (pantalla #labor/<k>) de cada comité; Logística usa el escáner y Finanzas abre sus formularios directo
const D24TOOL={'Comunicaciones':'flyer','Oradores':'orador','Atención al orador':'itinerario','Audiovisuales':'equipos','Protocolo':'minuto'};
function d24Key(mid,c){return 'la-d24-'+mid+'-'+c}
const d24Sub=()=>{try{return decodeURIComponent(location.hash.slice(1)).split('/')[1]||''}catch(_){return ''}};
function permDel24(h){const c=com23();if(['yo','interno','tareas','evento'].includes(h))return true;
 if(h==='labor')return !!c&&D24TOOL[c]===d24Sub();
 if(h==='escaner')return c==='Logística';return false}
// el evento del delegado: el próximo de su comité (o uno de hace ≤ 3 días que aún tiene tareas suyas)
function evDel24(ms,c){if(!ms||!c)return null;const nx=proxEv22(ms,c);if(nx)return nx;const hoy=today();
 return S.eventos.filter(e=>e.mesaId===ms.id&&aprobadoEv(e)&&e.estado!=='CANCELADO'&&e.fecha>=addDays(hoy,-3)&&comitesEv(e).includes(c)&&S.tareas.some(t=>t.eventoId===e.id&&t.comite===c&&t.estado==='pendiente')).sort((a,b)=>a.fecha<b.fecha?1:-1)[0]||null}
// quién es: elegido (yo), delegado de la semana (sem), anónimo (anon) o por preguntar (ask)
function idDel24(){const ms=mesa();const c=com23();if(!ms)return{p:null,m:'anon'};
 if(S.tipo!=='deleg'){const p=yo18();return{p,m:p?'yo':'anon'}}
 const v=ls.get(d24Key(ms.id,c))||'';
 if(v==='-')return{p:null,m:'anon'};if(v==='?')return{p:null,m:'ask'};
 if(v){const p=S.personas.find(x=>x.id===v&&x.mesaId===ms.id);if(p)return{p,m:'yo'}}
 const e=evDel24(ms,c);const d=e?delsEv(e,c)[0]:null;return d?{p:d,m:'sem'}:{p:null,m:'ask'}}
// yo() de la plataforma (acciones existentes: tareas, gastos, compromisos) = la persona del delegado, o nadie
function syncYoDel24(){const ms=mesa();if(!ms)return;const {p}=idDel24();const k='la-yo-'+ms.id;const w=p?p.id:'';if((ls.get(k)||'')!==w)ls.set(k,w)}
const gente24=(mid,c)=>S.personas.filter(p=>p.mesaId===mid&&p.comite===c).sort((a,b)=>(a.rol==='Coordinador de comité'?1:0)-(b.rol==='Coordinador de comité'?1:0)||a.nombre.localeCompare(b.nombre));

// ---------- datos de su labor ----------
function tareasDel24(ms,c){const hoy=today();const evs=new Map(S.eventos.filter(e=>e.mesaId===ms.id&&aprobadoEv(e)&&e.estado!=='CANCELADO'&&e.fecha>=addDays(hoy,-30)&&comitesEv(e).includes(c)).map(e=>[e.id,e]));
 return S.tareas.filter(t=>t.comite===c&&evs.has(t.eventoId)&&(t.estado==='pendiente'||t.estado==='revision')).map(t=>({t,e:evs.get(t.eventoId)})).sort((a,b)=>String(a.t.vence).localeCompare(String(b.t.vence)))}
function comprDel24(ms,c){const ids=new Set(S.personas.filter(p=>p.mesaId===ms.id&&p.comite===c).map(p=>p.id));
 return (S.compromisos||[]).filter(x=>x.mesaId===ms.id&&x.estado!=='hecho'&&ids.has(x.responsableId)).sort((a,b)=>String(a.vence).localeCompare(String(b.vence)))}
// una tarea como tarjeta grande (inicio) o como fila (ver todas)
function cardT24(t,e,fila,otro,pri){const hoy=today();const [k,l]=cuando(t.vence,hoy);const rev=t.estado==='revision';
 const b=rev?(fila?'':`<span class="d24ok">Enviada · la aprueba el capitán</span>`):`<button type="button" class="d24b${fila?' sm':''}${!fila&&pri?'':' gh'}" data-a="yoTarea" data-id="${esc(t.id)}" data-s="revision" aria-label="Ya la hice: ${esc(t.titulo)}">Ya la hice</button>`;
 if(fila)return `<div class="d24r${k==='v'&&!rev?' urg':''}"><span class="d24rt"><b>${esc(t.titulo)}</b><span class="d24w ${rev?'r':k}">${esc(rev?'En revisión':l)}${otro?' · '+esc(corto22(e.nombre)):''}</span></span>${b}</div>`;
 return `<article class="d24c${k==='v'?' urg':''}"><span class="d24w ${k}">${esc(l)}</span><h3>${esc(t.titulo)}</h3>${b}</article>`}
function cardC24(x,fila,pri){const [k,l]=cuando(x.vence,today());const p=S.personas.find(q=>q.id===x.responsableId);const s='Compromiso'+(p?' · '+p.nombre.split(' ')[0]:'');
 const b=`<button type="button" class="d24b${fila?' sm':''}${!fila&&pri?'':' gh'}" data-a="vsComprOk" data-id="${esc(x.id)}">Hecho</button>`;
 if(fila)return `<div class="d24r${k==='v'?' urg':''}"><span class="d24rt"><b>${esc(x.texto)}</b><span class="d24w ${k}">${esc(s+' · '+l)}</span></span>${b}</div>`;
 return `<article class="d24c${k==='v'?' urg':''}"><span class="d24w ${k}">${esc(s+' · '+l)}</span><h3>${esc(x.texto)}</h3>${b}</article>`}

// ---------- piezas comunes ----------
function headDel24(ms,c,e,back){const hoy=today();const d=e?diff(e.fecha,hoy):0;
 const hora=e?(e.horaInicio?h12(e.horaInicio):e.hora||''):'';
 return `<header class="d24h">${back?`<a class="d24back" href="#yo">← Hoy</a>`:''}<div class="d24k"><span class="d24ki">${sv18(D24IC[c]||'check',16)}</span>${esc(jn(ms.ciudad||ms.nombre,c))}</div>
 <h1>${esc(e?corto22(e.nombre):'Sin evento próximo')}</h1>${e?`<div class="d24d">${esc(jn(fdate(e.fecha),hora))} · <b>${esc(enDias22(d))}</b></div>`:''}</header>`}
function idHTML24(ms,c){const {p,m}=idDel24();if(S.tipo!=='deleg')return p?`<div class="d24id"><span>Hoy eres: <b>${esc(p.nombre)}</b></span></div>`:'';
 if(m==='ask'){const g=gente24(ms.id,c);
  return `<section class="d24ask"><div class="d24ah"><b>¿Cómo te llamas?</b><span>Opcional: así tus tareas quedan con tu nombre.</span></div>
  ${g.length?`<div class="d24ns">${g.map(x=>`<button type="button" class="d24n" data-a="d24Soy" data-id="${esc(x.id)}">${esc(x.nombre)}</button>`).join('')}</div>`:''}
  <button type="button" class="d24skip" data-a="d24Saltar">Saltar · entrar como delegado de ${esc(c)}</button></section>`}
 if(m==='anon')return `<div class="d24id"><span>Entras como <b>delegado de ${esc(c)}</b></span><button type="button" class="d24lk" data-a="d24NoSoy">Decir mi nombre</button></div>`;
 return `<div class="d24id"><span>Hoy eres: <b>${esc(p.nombre)}</b></span><button type="button" class="d24lk" data-a="d24NoSoy">No soy yo</button></div>`}
const tool24=(href,ic,t,s,pri,extra)=>`<${href?'a':'button type="button"'} class="d24tool${pri?' pri':''}" ${href?`href="${esc(href)}"`:''}${extra||''}><span class="d24ti">${sv18(ic,22)}</span><span class="d24tt"><b>${esc(t)}</b>${s?`<span>${esc(s)}</span>`:''}</span>${CHEV}</${href?'a':'button'}>`;
// UNA herramienta del comité (Finanzas: venta y gasto), solo cuando aplica
function toolsDel24(c,e){if(!e)return '';const hoy=today();const id=e.id;
 if(c==='Logística'){if(!aprobadoEv(e))return '';return e.fecha===hoy?tool24('#escaner/'+encodeURIComponent(id),'qr','Abrir escáner','Valida las boletas en la puerta',1):tool24('#escaner/'+encodeURIComponent(id),'qr','Registro en puerta','Prepara la puerta: descarga la lista y prueba el escáner')}
 if(c==='Comunicaciones'){const ok=flyAprobado(e);return tool24('#labor/flyer','cartelera','Ver flyer y compartir',ok?'Aprobado: listo para compartir':'Aún sin aprobar · lo aprueba el capitán de Comunicaciones',ok)}
 if(c==='Oradores')return tool24('#labor/orador',D24IC.Oradores,'Confirmar orador / recordatorio',jn(e.orador||'Sin orador',oradorOK(e)?'confirmado':'sin confirmar'),!oradorOK(e));
 if(c==='Atención al orador')return (vsDe(e)||e.visita)?tool24('#labor/itinerario','pin','Itinerario del orador',e.orador||''):'';
 if(c==='Audiovisuales')return tool24('#labor/equipos',D24IC.Audiovisuales,'Presentación y equipos','Lo que falta y qué poner en cada momento');
 if(c==='Protocolo')return tool24('#labor/minuto','reloj','Minuto a minuto','Quién sale y qué se dice en cada momento');
 if(c==='Finanzas'){const v=publicable(e)?tool24('',P23.IC.costos,'Registrar venta en efectivo/Nequi','Emite la boleta del comprador',0,` data-a="bolManual" data-id="${esc(id)}"`):'';
  const g=lgCierre(e)?'':tool24('',P23.IC.costos,'Registrar gasto','Con la foto de la factura',0,` data-a="lgGastoNuevo" data-id="${esc(id)}"`);return v+g}
 return ''}

// ---------- pantallas ----------
function homeDel24(ms,c){const e=evDel24(ms,c);const hoy=today();
 if(!e)return `<div class="s22w d24">${headDel24(ms,c,null)}${idHTML24(ms,c)}<div class="s22empty"><b>Tu comité no tiene evento próximo</b><span>Cuando la mesa programe uno con ${esc(c)}, aquí aparece tu labor.</span></div></div>`;
 const T=tareasDel24(ms,c);const mias=T.filter(x=>x.e.id===e.id);const pend=mias.filter(x=>x.t.estado==='pendiente');const rev=mias.filter(x=>x.t.estado==='revision');
 const cm=comprDel24(ms,c);
 const items=pend.map(x=>({v:x.t.vence,h:i=>cardT24(x.t,e,0,0,!i)})).concat(cm.map(x=>({v:x.vence,h:i=>cardC24(x,0,!i)}))).sort((a,b)=>String(a.v).localeCompare(String(b.v)));
 const total=T.filter(x=>x.t.estado==='pendiente').length+cm.length;
 const tl=toolsDel24(c,e);
 return `<div class="s22w d24">${headDel24(ms,c,e)}${idHTML24(ms,c)}
 ${tl?`<div class="d24tools">${tl}</div>`:''}
 <h2 class="d24q">Tu labor hoy${items.length?` <span class="s22n">${items.length}</span>`:''}</h2>
 ${items.length?items.slice(0,3).map((x,i)=>x.h(i)).join(''):`<div class="s22empty ok"><b>Vas al día</b><span>Nada pendiente de ${esc(c)} para este evento.</span></div>`}
 ${total>Math.min(3,items.length)||rev.length?`<a class="d24all" href="#tareas"><span>Ver todas</span><span class="s22n">${total}</span>${CHEV}</a>`:''}
 ${rev.length?`<div class="d24rev">${pl(rev.length,'tarea enviada','tareas enviadas')}, esperando que el capitán la${rev.length>1?'s':''} apruebe.</div>`:''}
</div>`}
function todasDel24(ms,c){const e=evDel24(ms,c);const hoy=today();const T=tareasDel24(ms,c);const cm=comprDel24(ms,c);
 const de=T.filter(x=>e&&x.e.id===e.id&&x.t.estado==='pendiente');const otros=T.filter(x=>(!e||x.e.id!==e.id)&&x.t.estado==='pendiente');const rev=T.filter(x=>x.t.estado==='revision');
 const sec=(t,l,cls)=>l?`<h2 class="d24q${cls?' '+cls:''}">${esc(t)}</h2><div class="d24list">${l}</div>`:'';
 const venc=de.filter(x=>x.t.vence<hoy),sem=de.filter(x=>x.t.vence>=hoy&&x.t.vence<=addDays(hoy,7)),luego=de.filter(x=>x.t.vence>addDays(hoy,7));
 const f=L=>L.map(x=>cardT24(x.t,x.e,1)).join('');
 // invitaciones de la visita del orador (solo si dijo quién es)
 const {p}=idDel24();let inv='';if(p){try{inv=filas22(yoAcciones(ms,p)).filter(r=>r.acts.some(a=>a.dataset.a==='vsRsvp')).map(r=>`<div class="d24r"><span class="d24rt"><b>${esc(r.t)}</b><span class="d24w p">${esc(r.s)}</span></span>${r.acts.slice(0,2).map(a=>btn22(a,r.sec,false).replace('class="s22b"','class="s22b sm"')).join('')}</div>`).join('')}catch(_){}}
 const n=de.length+otros.length+cm.length;
 return `<div class="s22w d24">${headDel24(ms,c,e,1)}<h2 class="d24t">Todas tus tareas${n?` <span class="s22n">${n}</span>`:''}</h2>
 ${sec('Vencidas',f(venc),'urg')}${sec('Esta semana',f(sem))}${sec('Más adelante',f(luego))}${sec('Compromisos',cm.map(x=>cardC24(x,1)).join(''))}${sec('Invitaciones',inv)}
 ${sec('Otros eventos',otros.map(x=>cardT24(x.t,x.e,1,1)).join(''))}${sec('Enviadas, esperando aprobación',f(rev))}
 ${n||rev.length||inv?'':`<div class="s22empty ok"><b>No tienes tareas pendientes</b><span>Cuando haya una de ${esc(c)}, aparece aquí con su botón.</span></div>`}</div>`}
function eventoDel24(ms,c){const e=evDel24(ms,c);if(!e)return homeDel24(ms,c);
 const hora=jn(e.horaApertura?'Apertura '+h12(e.horaApertura):'',e.horaInicio?'Inicio '+h12(e.horaInicio):e.hora||'');
 const dir=jn(e.lugar,e.direccion,e.piso);const map=dir?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(jn(dir,ms.ciudad)):'';
 const co=coords23(ms.id,c)[0];const cap=capEv(e);const x=co||cap;const w=x&&wa(x.telefono);const tel=x&&String(x.telefono||'').replace(/[^\d+]/g,'');
 return `<div class="s22w d24">${headDel24(ms,c,e)}
 <section class="p23ess"><div class="p23row"><span class="p23l">Fecha</span><b>${esc(fdate(e.fecha))}</b><span class="p23s">${esc(enDias22(diff(e.fecha,today())))}</span></div>
 <div class="p23row"><span class="p23l">Hora</span><b>${esc(hora||'Por definir')}</b></div>
 <div class="p23row"><span class="p23l">Lugar</span><b>${esc(e.lugar||'Por definir')}</b>${e.direccion||e.piso?`<span class="p23s">${esc(jn(e.direccion,e.piso))}</span>`:''}${map?`<a class="s22lk" href="${esc(map)}" target="_blank" rel="noopener">Abrir en el mapa</a>`:''}</div></section>
 <h2 class="d24q">Contacto</h2>${x?`<div class="d24ct">${avatar(x)}<span class="d24rt"><b>${esc(x.nombre)}</b><span>${esc(co?'Capitán de '+c:'Capitán del evento')}</span></span><span class="d24cbt">${w?`<a class="d24b" href="${esc(w)}" target="_blank" rel="noopener">WhatsApp</a>`:''}${tel?`<a class="d24b gh" href="tel:${esc(tel)}">Llamar</a>`:''}</span></div>`:`<div class="s22empty"><b>Sin capitán de comité</b><span>Pregúntale al capitán de la mesa.</span></div>`}</div>`}
// herramientas de cada comité
function laborDel24(ms,c){const k=d24Sub();const e=evDel24(ms,c);if(!e||D24TOOL[c]!==k)return homeDel24(ms,c);const id=esc(e.id);const hoy=today();
 const top=headDel24(ms,c,e,1);let body='';
 if(k==='flyer'){const ok=flyAprobado(e);const pub=publicable(e);const co=coords23(ms.id,c)[0];
  const msg=e.nombre+' · '+fdate(e.fecha)+(e.lugar?' · '+e.lugar:'')+(pub?' · Entradas: '+pagURL(e):'');
  body=`<h2 class="d24t">Flyer</h2><div class="d24fly">${flyerHTML(e,true)}</div>
  ${ok?`<div class="d24fb">${pub?`<a class="d24b" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">Compartir por WhatsApp</a><button type="button" class="d24b gh" data-a="copiar" data-id="${id}">Copiar enlace de compra</button>`:''}
   <button type="button" class="d24b gh" data-a="flyDesc" data-id="${id}" data-s="feed">Descargar para el feed</button><button type="button" class="d24b gh" data-a="flyDesc" data-id="${id}" data-s="historia">Descargar para historias</button></div>
   ${pub?'':'<p class="d24nota">El enlace de compra sale cuando el evento esté a la venta.</p>'}`
  :`<div class="d24aviso"><b>Todavía no está aprobado</b><span>Lo aprueba ${co?esc(co.nombre)+', capitán de Comunicaciones':'el capitán de Comunicaciones'}. Cuando lo apruebe, aquí lo compartes.</span></div>`}`}
 else if(k==='orador'){const o=vsOrador(e);const ok=oradorOK(e);const w=o&&wa(o.whatsapp||o.telefono);
  const hora=e.horaInicio?h12(e.horaInicio):e.hora||'';const txt=`Hola, ${String(e.orador||'').replace(/^Diamante\s+/,'').split(' ')[0]}. Te recordamos «${corto22(e.nombre)}» el ${fdate(e.fecha)}${hora?' a las '+hora:''}${e.lugar?' en '+e.lugar:''}${ms.ciudad?', '+ms.ciudad:''}. ¿Nos confirmas tu asistencia?`;
  body=`<h2 class="d24t">Orador</h2><div class="d24ct">${o?avOra(o,48):''}<span class="d24rt"><b>${esc(e.orador||'Sin orador')}</b><span>${esc(jn(o?.rango,e.oradorSuplente?'Suplente: '+e.oradorSuplente:''))}</span></span><span class="pill p-${ok?'h':'w'}">${ok?'Confirmado':'Sin confirmar'}</span></div>
  <div class="d24fb">${!ok&&e.orador?`<button type="button" class="d24b" data-a="oradorOk" data-id="${id}">Confirmar orador</button>`:''}${e.orador?`<a class="d24b${ok?'':' gh'}" href="${esc((w||'https://wa.me/')+'?text='+encodeURIComponent(txt))}" target="_blank" rel="noopener">Enviar recordatorio por WhatsApp</a>`:''}</div>
  ${e.orador?'':'<p class="d24nota">El capitán de Oradores todavía no ha elegido orador para este evento.</p>'}`}
 else if(k==='itinerario'){const v=vsDe(e);const it=v?vsItems(e,v).sort((a,b)=>String(a.f+a.h).localeCompare(String(b.f+b.h))):[];let dia='';
  body=`<h2 class="d24t">Itinerario del orador</h2>${it.length?`<div class="d24list">${it.map(x=>{const hd=x.f!==dia?`<div class="d24dia">${esc(vsDia(x.f))}</div>`:'';dia=x.f;return hd+`<div class="d24r"><span class="d24h12">${esc(h12(x.h)||'—')}</span><span class="d24rt"><b>${esc(x.t)}</b><span>${esc(jn(x.lug,x.det,x.quien))}</span></span></div>`}).join('')}</div>`:`<div class="s22empty"><b>Aún no hay itinerario</b><span>El capitán de Atención al orador arma la visita; aquí la ves cuando esté.</span></div>`}`}
 else if(k==='minuto'||k==='equipos'){const bl=waBloques(e);const av=k==='equipos';
  const ts=av?tareasDel24(ms,c).filter(x=>x.e.id===e.id&&x.t.estado==='pendiente'):[];
  body=`${av?`<h2 class="d24t">Presentación y equipos</h2>${ts.length?`<div class="d24list">${ts.map(x=>cardT24(x.t,x.e,1)).join('')}</div>`:'<div class="s22empty ok"><b>Todo listo</b><span>No hay tareas pendientes de presentación ni equipos.</span></div>'}<h2 class="d24q">En el evento</h2>`:`<h2 class="d24t">Minuto a minuto</h2>`}
  <div class="d24list">${bl.map(b=>`<div class="d24r"><span class="d24h12">${esc(h12(b.h))}</span><span class="d24rt"><b>${esc(b.n)}</b><span>${esc(av?b.av:b.pr)}</span></span></div>`).join('')}</div><p class="d24nota">${esc(e.fecha===hoy?'Es hoy.':'El día del evento')} te llega por WhatsApp 10 minutos antes de cada momento.</p>`}
 return `<div class="s22w d24">${top}${body}</div>`}
function renderDel24(h){const ms=mesa();const c=com23();if(!ms||!c)return renderYo();
 return h==='tareas'?todasDel24(ms,c):h==='evento'?eventoDel24(ms,c):h==='labor'?laborDel24(ms,c):homeDel24(ms,c)}
// entrada · paso 2: el comité, 7 botones grandes con ícono
function comGateDel24(g,ms,head){return head('¿De qué comité eres?',ms?(ms.ciudad||ms.nombre):'')+`<div class="d24cg">${COMITES.map(c=>`<button type="button" class="d24cb" data-a="g23Com" data-id="${esc(c)}"><span class="d24ci">${sv18(D24IC[c]||'check',26)}</span><b>${esc(c)}</b></button>`).join('')}</div>`}
function noSoyDel24(){const ms=mesa();if(!ms)return;ls.set(d24Key(ms.id,com23()),'?');try{cerrarMas18()}catch(_){}ir23('yo')}

// ---------- acciones ----------
{const yt0=A.yoTarea,esc0=A.escSalir;
 Object.assign(A,{
  d24Soy:el=>{const ms=mesa();if(!ms)return;ls.set(d24Key(ms.id,com23()),el.dataset.id);render();toast('Listo. Tus tareas quedan con tu nombre')},
  d24Saltar:()=>{const ms=mesa();if(!ms)return;ls.set(d24Key(ms.id,com23()),'-');render()},
  d24NoSoy:()=>noSoyDel24(),
  d24Cambiar:()=>{try{cerrarMas18()}catch(_){}const mid=S.portal;P23.g={t:'deleg',paso:'mesa',mesa:mid};S.gq='';S.portal='';ls.set('la-portal','');if(location.hash)history.replaceState(null,'',location.pathname+location.search);render();scrollTo(0,0)},
  // sin nombre: la tarea queda como «delegado de <comité>»
  yoTarea:async el=>{if(tipo23()!=='deleg'||yo18())return yt0(el);const t=S.tareas.find(x=>x.id===el.dataset.id);if(!t)return;if(!isDemo(el.dataset.id)&&!need())return;
   const s2=el.dataset.s;if(flyBloq(t,s2))return;el.classList.add('on');const por='delegado de '+com23();
   await upd('tareas',t.id,{estado:s2,cambio:new Date().toISOString(),por});syncOrador(t,s2,por);toast(s2==='hecho'?'¡Listo! Tarea hecha':'Enviada para aprobar')},
  escSalir:el=>{if(tipo23()==='deleg'&&!(typeof DM==='object'&&DM.on)){escPararCam();location.hash='yo';scrollTo(0,0);return}return esc0(el)}})}

// ---------- envoltura final de render() ----------
{const render24=render;
 render=function(){
  if(S.loaded&&S.tipo==='deleg'&&enMesa()&&!(typeof DM==='object'&&DM.on)&&S.mesas.some(m=>m.id===S.portal)){mesaId=S.portal;
   if(!S.com23){P23.g={t:'deleg',paso:'com',mesa:S.portal};S.portal='';ls.set('la-portal','')}else syncYoDel24()}
  render24()}}
