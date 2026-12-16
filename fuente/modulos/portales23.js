// ======================================================================
// portales23 · La plataforma se divide en 4 portales que se eligen al inicio:
//   ROYAL (central, todas las mesas) · Capitán de mesa · Capitán de comité · Delegado de comité.
// Cada portal tiene su propia navegación y solo sus pantallas; lo que no le toca no se muestra ni se puede abrir.
// Va al final del módulo: es la última envoltura de render() (por fuera de simple22). No cambia datos ni reglas.
// Decisiones en app/portales23.md
// ======================================================================
document.body.classList.add('p23');
const P23={g:null,
 T:{royal:{n:'Portal Administrativo ROYAL',k:'ROYAL',c:'Leadership · todas las mesas',d:'Todas las mesas de América: resumen continental, eventos, oradores y costos.'},
  capmesa:{n:'Portal de capitán de mesa',k:'Capitán de mesa',c:'Capitán y subcapitanes',d:'Tu mesa: el próximo evento, lo que falta y tu equipo.'},
  capcom:{n:'Portal de capitán de comité',k:'Capitán de comité',c:'Coordinador de un comité',d:'Tu comité: lo que sigue, el evento desde tu lado y tu gente.'},
  deleg:{n:'Portal de delegado de comité',k:'Delegado',c:'Integrante de un comité',d:'Solo lo que te toca hoy y tus tareas. Nada más.'}},
 IC:{royal:'M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5zM5 19h14',
  capmesa:'M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.4 6.8 19.2l1-5.9L3.5 9.2l5.9-.8z',
  capcom:'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  deleg:'M9 11l3 3 8-8M20 12v6a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h9',
  check:'M9 11l3 3 8-8M20 12v6a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h9',
  ajustes:'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
  aprender:'M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5zM8 7h8M8 11h6',
  costos:'M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6',
  phone:'M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7c.1.9.4 1.8.7 2.7a2 2 0 01-.5 2.1L8 9.8a16 16 0 006 6l1.3-1.3a2 2 0 012.1-.4c.9.3 1.8.6 2.7.7a2 2 0 011.7 2z'}};
const MESA_T23=['capmesa','capcom','deleg'];
S.tipo=ls.get('la-tipo23')||'';S.com23=ls.get('la-com23')||'';
const ic23=(k,s=20)=>sv18(P23.IC[k]||k,s);
// portal en uso: el elegido en la entrada; si se entró por el camino viejo (A.portal), se deduce de la persona (como lo haría el login)
function tipo23(){if(!S.portal)return '';if(S.portal==='central')return 'royal';if(MESA_T23.includes(S.tipo))return S.tipo;
 const r=rol22(yo18());return r==='coord'||r==='fin'?'capcom':r==='del'?'deleg':'capmesa'}
function com23(){const p=yo18();return (p&&p.comite)||S.com23||''}
const h023=()=>{try{return decodeURIComponent(location.hash.slice(1)).split('/')[0]}catch(_){return location.hash.slice(1).split('/')[0]}};
const PUB23=['pagina','registro-orador','boleta','encuesta','asistente-publico'];
const NUEVAS23=['tareas','mesas','ajustes'];
// herramientas de cada comité (portal de capitán de comité)
const COMTOOLS23={'Oradores':['malla','oradores','evalua'],'Comunicaciones':['flyer','cartelera'],'Audiovisuales':['checklist'],'Logística':['escaner','entradas','lugares'],
 'Protocolo':['visita','checklist'],'Finanzas':['aprob','caja','entradas'],'Atención al orador':['visita','checklist']};
const COMRUTAS23={'Oradores':['malla','oradores'],'Logística':['escaner','lugares'],'Atención al orador':['visita'],'Protocolo':['visita'],'Comunicaciones':['cartelera']};
function permite23(t,h){if(!h||PUB23.includes(h))return true;
 if(t==='royal')return !['yo','tareas'].includes(h);
 if(t==='capmesa')return !['mesas','ajustes','tareas'].includes(h);
 if(t==='capcom')return ['yo','interno','evento','comite','manual'].concat(COMRUTAS23[com23()]||[]).includes(h);
 if(t==='deleg')return ['yo','interno','tareas','evento'].includes(h);
 return true}
const home23=t=>t==='royal'?'interno':'yo';
// pestañas del evento que ve cada comité
function tabsCom23(c){const t=['resumen','datos','comites','checklist','gastos','informe'];if(c==='Comunicaciones')t.push('flyer');if(c==='Finanzas'||c==='Logística')t.push('entradas');return t}
function evCom23(ms,c){if(!ms)return null;return proxEv22(ms,c)||S.eventos.filter(e=>e.mesaId===ms.id&&aprobadoEv(e)&&e.estado!=='CANCELADO'&&(!c||comitesEv(e).includes(c))).sort((a,b)=>a.fecha<b.fecha?1:-1)[0]||null}
function evUlt23(ms,c){const hoy=today();return S.eventos.filter(e=>e.mesaId===ms.id&&aprobadoEv(e)&&e.fecha<hoy&&(!c||comitesEv(e).includes(c))).sort((a,b)=>a.fecha<b.fecha?1:-1)[0]||null}

// ---------- entrada: 4 portales; luego mesa → (comité) → persona ----------
function entrar23(t,mid,pid,com){P23.g=null;S.gq='';
 if(t==='royal'){S.tipo='';ls.set('la-tipo23','');S.portal='central';ls.set('la-portal','central');S.fscope='region';ir23('interno');return}
 S.tipo=t;ls.set('la-tipo23',t);S.portal=mid;ls.set('la-portal',mid);mesaId=mid;ls.set('la-mesa',mid);S.fscope='mesa';
 if(pid)ls.set('la-yo-'+mid,pid);const p=S.personas.find(x=>x.id===pid);
 S.com23=t==='capcom'?(p&&p.comite||com||''):'';ls.set('la-com23',S.com23);if(S.com23){S.com=S.com23;ls.set('la-com',S.com)}
 const e=evento();if(e&&e.mesaId!==mid)eventoId='';S.evTab='resumen';ir23('yo')}
// entrar como una persona (pruebas y modo demostración): su portal según su cargo, sin cambiar de pantalla
P23.como=(pid,t)=>{const p=S.personas.find(x=>x.id===pid);if(!p)return;const r=rol22(p);t=t||(r==='cap'?'capmesa':r==='del'?'deleg':'capcom');P23.g=null;
 S.portal=p.mesaId;ls.set('la-portal',p.mesaId);mesaId=p.mesaId;ls.set('la-mesa',mesaId);S.fscope='mesa';S.tipo=t;ls.set('la-tipo23',t);ls.set('la-yo-'+p.mesaId,pid);
 S.com23=t==='capcom'?(p.comite||''):'';ls.set('la-com23',S.com23);if(S.com23){S.com=S.com23;ls.set('la-com',S.com)}render()};
function ir23(h){scrollTo(0,0);if(location.hash.slice(1)===h)render();else location.hash=h}
const lideres23=mid=>S.personas.filter(p=>p.mesaId===mid&&LIDER.includes(p.rol)).sort((a,b)=>LIDER.indexOf(a.rol)-LIDER.indexOf(b.rol)||a.nombre.localeCompare(b.nombre));
const gente23=mid=>S.personas.filter(p=>p.mesaId===mid&&p.comite&&!LIDER.includes(p.rol)).sort((a,b)=>a.nombre.localeCompare(b.nombre));
const coords23=(mid,c)=>S.personas.filter(p=>p.mesaId===mid&&p.comite===c&&p.rol==='Coordinador de comité');
const pcard23=(p,sub)=>`<button type="button" class="p23who" data-a="g23Yo" data-id="${esc(p.id)}">${avatar(p)}<span class="p23wt"><b>${esc(p.nombre)}</b><span>${esc(sub)}</span></span>${CHEV}</button>`;
const brand23=`<div class="p23brand"><img class="logo" alt="" src="data:image/jpeg;base64,LOGO_B64"><span>LEADERSHIP<br><em>LAS AMÉRICAS</em></span></div>`;
const pie23=`<p class="p23foot">Prototipo: aquí eliges tu portal. En producción cada persona entra con su usuario y la plataforma la lleva directo al suyo.</p>`;
const renderGate22=renderGate;
renderGate=function(){const g=P23.g;
 if(!g){const card=t=>{const T=P23.T[t];return `<button type="button" class="p23card p23-${t}" data-a="g23T" data-id="${t}"><span class="p23ic">${ic23(t,26)}</span><span class="p23ct"><span class="p23k">${esc(T.c)}</span><b>${esc(T.n)}</b><span>${esc(T.d)}</span></span>${CHEV}</button>`};
  return `<div class="gate-w p23g"><div class="p23in">${brand23}<h1>Entra a tu portal</h1><p class="p23sub">Elige el tuyo. Cada portal muestra solo lo que te toca.</p>
  <div class="p23cards">${card('royal')}${card('capmesa')}${card('capcom')}${card('deleg')}</div>
  <a class="p23pub" href="#cartelera">Ver la cartelera pública ${CHEV}</a>${pie23}</div></div>`}
 const T=P23.T[g.t];const ms=S.mesas.find(m=>m.id===g.mesa);const q=(S.gq||'').toLowerCase().trim();
 const pasos=g.t==='capcom'?['mesa','com','yo']:['mesa','yo'];const i=pasos.indexOf(g.paso);
 const head=(h,sub)=>`<div class="p23top"><button type="button" class="p23back" data-a="g23Atras">← ${i===0?'Portales':'Atrás'}</button><span class="p23chip p23-${g.t}">${ic23(g.t,15)}${esc(T.k)}</span></div>
  <div class="p23step">Paso ${i+1} de ${pasos.length}</div><h1>${esc(h)}</h1>${sub?`<p class="p23sub">${esc(sub)}</p>`:''}`;
 const buscar=ph=>`<div class="field p23q"><input id="gq" value="${esc(S.gq||'')}" placeholder="${esc(ph)}" aria-label="${esc(ph)}" autocomplete="off"></div>`;
 let body='';
 if(g.paso==='mesa'){const L=S.mesas.filter(m=>!q||(m.nombre+' '+m.ciudad+' '+m.pais).toLowerCase().includes(q)).sort((a,b)=>(a.demo?1:0)-(b.demo?1:0)||(a.ciudad||a.nombre).localeCompare(b.ciudad||b.nombre));
  body=head('¿De qué mesa?','Busca tu ciudad.')+buscar('Busca tu ciudad')+`<div class="p23list" id="gl">${L.map(m=>`<button type="button" class="gcard" data-a="g23Mesa" data-id="${esc(m.id)}"><span class="gic">${esc(m.tipo)}</span><span style="flex:1"><b style="font-weight:600;display:block">${esc(m.ciudad||m.nombre)}${ej(m)}</b><span class="t2 sm">${jn(m.nombre,m.pais)}</span></span>${CHEV}</button>`).join('')||'<div class="t2 sm">Ninguna mesa coincide.</div>'}</div>`}
 else if(g.paso==='com'){body=head('¿Qué comité?',(ms?ms.ciudad||ms.nombre:''))+`<div class="p23list">${COMITES.map(c=>{const co=coords23(g.mesa,c)[0];const n=S.personas.filter(p=>p.mesaId===g.mesa&&p.comite===c).length;
   return `<button type="button" class="gcard" data-a="g23Com" data-id="${esc(c)}"><span class="gic">${esc(c[0])}</span><span style="flex:1"><b style="font-weight:600;display:block">${esc(c)}</b><span class="t2 sm">${co?'Capitán: '+esc(co.nombre):'Sin capitán de comité'} · ${pl(n,'persona','personas')}</span></span>${CHEV}</button>`}).join('')}</div>`}
 else{const where=ms?(ms.ciudad||ms.nombre):'';let L=[],sub='';
  if(g.t==='capmesa'){L=lideres23(g.mesa).map(p=>[p,p.rol]);sub='Capitán y subcapitanes de '+where+'.'}
  else if(g.t==='capcom'){const co=coords23(g.mesa,g.com);L=co.map(p=>[p,'Capitán de '+g.com]);if(!co.length)L=S.personas.filter(p=>p.mesaId===g.mesa&&p.comite===g.com).map(p=>[p,'Integrante de '+g.com+' (a cargo)']);sub=g.com+' · '+where+'.'}
  else{L=gente23(g.mesa).map(p=>[p,p.comite+(p.rol==='Coordinador de comité'?' · capitán del comité':'')]);sub='Busca tu nombre en '+where+'.'}
  const L2=L.filter(([p])=>!q||p.nombre.toLowerCase().includes(q));
  body=head('¿Quién eres?',sub)+(g.t==='deleg'||L.length>8?buscar('Busca tu nombre'):'')+`<div class="p23list" id="gl">${L2.map(([p,s])=>pcard23(p,s)).join('')||'<div class="s22empty"><b>No hay nadie con ese nombre</b><span>Pídele a tu capitán que te agregue al equipo de la mesa.</span></div>'}</div>`}
 return `<div class="gate-w p23g"><div class="p23in">${brand23}${body}${pie23}</div></div>`};

// ---------- acciones ----------
{const portal0=A.portal,salir0=A.salirPortal,noSoy0=A.noSoyYo;
 Object.assign(A,{
  portal:el=>{P23.g=null;S.tipo='';ls.set('la-tipo23','');portal0(el)},
  salirPortal:()=>{P23.g=null;S.gq='';S.tipo='';ls.set('la-tipo23','');try{cerrarMas18()}catch(_){}if(location.hash)history.replaceState(null,'',location.pathname+location.search);salir0()},
  noSoyYo:el=>{const t=tipo23();if(!MESA_T23.includes(S.tipo)||!enMesa()){noSoy0(el);return}
   const mid=S.portal;ls.set('la-yo-'+mid,'');P23.g={t,paso:'yo',mesa:mid,com:com23()};S.gq='';S.portal='';ls.set('la-portal','');try{cerrarMas18()}catch(_){}render();scrollTo(0,0)},
  g23T:el=>{const t=el.dataset.id;S.gq='';if(t==='royal'){entrar23('royal');return}P23.g={t,paso:'mesa'};render();scrollTo(0,0)},
  g23Mesa:el=>{const g=P23.g;if(!g)return;g.mesa=el.dataset.id;g.paso=g.t==='capcom'?'com':'yo';S.gq='';render();scrollTo(0,0)},
  g23Com:el=>{const g=P23.g;if(!g)return;g.com=el.dataset.id;g.paso='yo';S.gq='';render();scrollTo(0,0)},
  g23Yo:el=>{const g=P23.g;if(!g)return;entrar23(g.t,g.mesa,el.dataset.id,g.com)},
  g23Atras:()=>{const g=P23.g;S.gq='';if(!g)return;if(g.paso==='yo'&&g.t==='capcom')g.paso='com';else if(g.paso!=='mesa')g.paso='mesa';else P23.g=null;render();scrollTo(0,0)},
  // atajos de herramientas: abren el evento del portal en la pestaña que corresponde
  p23Ev:el=>{const ms=mesa();const t=tipo23();const c=t==='capcom'?com23():null;const e=el.dataset.id?S.eventos.find(x=>x.id===el.dataset.id):(el.dataset.ult?evUlt23(ms,c):evCom23(ms,c));
   if(!e){toast('Todavía no hay un evento para abrir');return}try{cerrarMas18()}catch(_){}eventoId=e.id;ls.set('la-evento',e.id);S.evTab=el.dataset.tab||'resumen';S.q='';ir23('evento')},
  p23Esc:()=>{const ms=mesa();const e=evCom23(ms,tipo23()==='capcom'?com23():null);if(!e){toast('Todavía no hay un evento para escanear');return}try{cerrarMas18()}catch(_){}ir23('escaner/'+e.id)},
  p23Vis:()=>{const ms=mesa();const hoy=today();const e=S.eventos.filter(x=>x.mesaId===ms?.id&&aprobadoEv(x)&&x.fecha>=addDays(hoy,-1)&&(x.visita||vsDe(x))).sort((a,b)=>a.fecha<b.fecha?-1:1)[0];
   if(!e){toast('Ningún evento próximo tiene visita del orador');return}try{cerrarMas18()}catch(_){}ir23('visita/'+e.id)}});}

// ---------- navegación propia de cada portal ----------
const TAB23={royal:[['interno','inicio','Resumen'],['mesas','mesa','Mesas'],['flujo','eventos','Eventos']],
 capmesa:[['yo','inicio','Hoy'],['flujo','eventos','Eventos'],['mesa','equipo','Equipo']],
 capcom:[['yo','inicio','Hoy'],['evento','cal','Evento'],['comite','equipo','Equipo']],
 deleg:[['yo','inicio','Hoy'],['tareas','check','Mis tareas'],['evento','cal','Evento']]};
function cur23(t){const v=document.body.dataset.vista||view();
 if(t==='royal')return v==='interno'?'interno':['flujo','evento','visita'].includes(v)?'flujo':['mesas','capitan','mesa','comite'].includes(v)?'mesas':'mas';
 if(t==='capmesa')return ['yo','capitan'].includes(v)?'yo':['flujo','evento','visita','escaner'].includes(v)?'flujo':['mesa','comite'].includes(v)?'mesa':'mas';
 if(t==='capcom')return v==='yo'?'yo':['evento','visita','escaner'].includes(v)?'evento':v==='comite'?'comite':'mas';
 return ['yo','tareas','evento'].includes(v)?v:'yo'}
function tool23(k,t){const ms=mesa();const R={
  malla:['href="#malla"','malla','Malla de oradores'],
  oradores:['href="#oradores"','oradores',t==='royal'?'Oradores y niveles':t==='capmesa'?'Oradores de la mesa':'Banco de oradores'],
  lugares:['href="#lugares"','pin','Lugares y proveedores'],
  aprender:['href="#aprender"',P23.IC.aprender,'Aprender'],
  asistente:['href="#asistente"','wa',t==='royal'?'Asistente y costos':'Mensajes de WhatsApp'],
  ajustes:['href="#ajustes"',P23.IC.ajustes,'Ajustes'],
  caja:['href="#" data-a="p23Ev" data-tab="gastos"',P23.IC.costos,'Finanzas y caja'],
  cartelera:['href="#cartelera"','cartelera','Cartelera'],
  manual:['href="#manual"','manual','Manual'],
  checklist:['href="#manual"','manual','Checklist del comité'],
  tablero:['href="#capitan"','tablero','Tablero completo'],
  flyer:['href="#" data-a="p23Ev" data-tab="flyer"','cartelera','Flyer del próximo evento'],
  escaner:['href="#" data-a="p23Esc"','qr','Escáner de la puerta'],
  entradas:['href="#" data-a="p23Ev" data-tab="entradas"','ticket','Entradas y check-in'],
  aprob:['href="#yo"','tablero','Aprobaciones'],
  visita:['href="#" data-a="p23Vis"',(typeof VS_IC==='object'&&VS_IC.avion)||'pin','Visita del orador'],
  evalua:['href="#" data-a="p23Ev" data-ult="1" data-tab="informe"','oradores','Evaluar al orador']}[k];return R}
function tools23(t){if(t==='royal')return ['oradores','lugares','aprender','asistente','ajustes'];
 if(t==='capmesa')return ['tablero','malla','oradores','lugares','caja','cartelera','asistente','manual'];
 if(t==='capcom')return (COMTOOLS23[com23()]||['checklist']).concat(com23()==='Comunicaciones'||(COMTOOLS23[com23()]||[]).includes('checklist')?[]:['checklist']);
 return []}
const tabbar22_0=tabbar22;
tabbar22=function(){const t=tipo23();if(!t){tabbar22_0();return}const tb=$('#tabbar');if(!tb)return;
 const key=t+'|'+(t==='capcom'?com23():'');
 if(tb.dataset.p23!==key){tb.dataset.p23=key;tb.innerHTML=TAB23[t].map(([v,ic,l])=>`<a data-t23="${v}" href="#${v}">${sv18(ic in I18?ic:(P23.IC[ic]||ic),23)}<span>${esc(l)}</span></a>`).join('')+(t==='deleg'?'':`<button type="button" id="masBtn" data-a="mas" aria-haspopup="dialog" aria-expanded="false" aria-controls="mas">${sv18('mas',23)}<span>Más</span></button>`);
  tb.classList.toggle('p23-3',t==='deleg')}
 const cur=cur23(t);tb.querySelectorAll('[data-t23]').forEach(a=>{const on=a.dataset.t23===cur;a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 $('#masBtn')?.classList.toggle('on',cur==='mas')};
// «Evento» abre el próximo evento del comité (capitán de comité y delegado)
document.addEventListener('click',ev=>{const a=ev.target.closest('#tabbar [data-t23=evento],#nav [data-v23=evento]');if(!a)return;const t=tipo23();const ms=mesa();if(!ms)return;
 const c=t==='royal'||t==='capmesa'?null:com23();const e=evento();if(e&&e.mesaId===ms.id&&(!c||comitesEv(e).includes(c))&&e.fecha>=addDays(today(),-1))return;
 const nx=evCom23(ms,c);if(nx){eventoId=nx.id;ls.set('la-evento',nx.id);S.evTab='resumen'}},true);
const nav22_0=nav22;
nav22=function(){const t=tipo23();const nav=$('#nav');if(!nav)return;if(!t){nav22_0();return}
 const key=t+'|'+(t==='capcom'?com23():'');
 if(nav.dataset.p23!==key){nav.dataset.p23=key;const it=([v,ic,l])=>`<a href="#${v}" data-v="${v}" data-v23="${v}">${sv18(ic in I18?ic:(P23.IC[ic]||ic),18)}${esc(l)}</a>`;
  const extra=t==='royal'?[]:[];
  const tl=tools23(t).map(k=>{const r=tool23(k,t);const hv=(r&&r[0].match(/^href="#([a-z-]+)"/)||[])[1];return r?`<a ${r[0]}${hv?` data-v="${hv}"`:''} data-k23="${k}">${sv18(r[1] in I18?r[1]:r[1],18)}${esc(r[2])}</a>`:''}).join('');
  const lab={royal:'ROYAL',capmesa:'Tu mesa',capcom:com23()||'Tu comité',deleg:'Tu día'}[t];
  nav.innerHTML=`<div class="gl">${esc(lab)}</div>${TAB23[t].map(it).join('')}${tl?`<div class="gl">${t==='royal'?'Herramientas':t==='capcom'?'Herramientas del comité':'Herramientas'}</div>${tl}`:''}`}
 nav.querySelectorAll('a:not([data-k23]):not([data-v23])').forEach(a=>a.remove());
 const cur=cur23(t);const v=document.body.dataset.vista||view();
 nav.querySelectorAll('a').forEach(a=>{const on=a.dataset.v23?a.dataset.v23===cur:(a.getAttribute('href')==='#'+v);a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})};

// ---------- hoja «Más» (y menú del avatar): solo lo del portal ----------
masHTML18=function(){const t=tipo23();const ms=mesa();const p=yo18();const T=P23.T[t]||P23.T.royal;
 const tit=p?p.nombre:t==='royal'?'Leadership Las Américas':(ms?ms.ciudad||ms.nombre:'');
 const sub=t==='royal'?'Portal Administrativo ROYAL':[t==='capcom'?'Capitán de '+com23():t==='deleg'?'Delegado'+(p&&p.comite?' de '+p.comite:''):(p?p.rol:'Capitán de mesa'),ms&&(ms.ciudad||ms.nombre)].filter(Boolean).join(' · ');
 const rows=tools23(t).map(k=>{const r=tool23(k,t);return r?qrow18(r[0],r[1],r[2],''):''}).join('');
 const demo=(t==='royal'||t==='capmesa')?`<div class="shg">${qrow18('type="button" data-a="demoSim"','ver','Modo demostración','','button')}</div>`:'';
 return `<div class="sheet-grip" aria-hidden="true"></div><div class="shh">${meAv18()}<div style="min-width:0"><b>${esc(tit)}</b><span>${esc(sub)}</span></div></div>
 ${rows?`<div class="shs">${t==='capcom'?'Herramientas de '+esc(com23()):t==='royal'?'ROYAL':'Herramientas'}</div><div class="shg">${rows}</div>`:''}${demo}
 <div class="shs">Cuenta</div><div class="shg">${p&&t!=='royal'?qrow18('data-a="noSoyYo" type="button"','yo','No soy '+(p.nombre||'').split(' ')[0],'','button'):''}
 <button type="button" class="qrow" data-a="tema" aria-pressed="${tema18()==='light'}"><span class="qi">${sv18('tema',19)}</span><span class="qt"><b>Tema claro</b></span><span class="sw-tg${tema18()==='light'?' on':''}" aria-hidden="true"></span></button>
 ${qrow18('data-a="salirPortal" type="button"','portal','Cambiar de portal','','button')}</div>
 <p class="p23mfoot">Estás en el ${esc(T.n)}. En producción entras con tu usuario y llegas directo aquí.</p>`};

// ---------- pantallas nuevas ----------
// Delegado · «Mis tareas»: todo lo suyo, en filas con su botón (sin aprobaciones, presupuestos ni otros comités)
const SEC23={'Vencidas':'Vencidas','Esta semana':'Esta semana','Más adelante':'Más adelante','Compromisos e invitaciones':'Compromisos e invitaciones','Oradores':'Oradores'};
function filasDel23(){const F=filas22(renderYo21());return F.filter(f=>f.sec in SEC23&&!f.acts.some(a=>/^(aprobarEv|lgGasto)/.test(a.dataset.a||'')))}
function renderTareas23(){const ms=mesa();const p=yo18();if(!ms||!p)return renderYo();const F=filasDel23();
 const g={};F.forEach(f=>{(g[f.sec]=g[f.sec]||[]).push(f)});
 const secs=Object.keys(SEC23).filter(k=>g[k]).map(k=>`<h2 class="s22q">${esc(k)} <span class="s22n">${g[k].length}</span></h2><div class="s22list">${g[k].map(f=>`<div class="s22r${k==='Vencidas'?' urg':''}"><span class="s22rt"><b>${esc(f.t)}</b><span>${esc(jn(f.w&&k!=='Vencidas'?f.w:'',f.s))}</span></span>${f.acts.slice(0,2).map(a=>btn22(a,f.sec,false).replace('class="s22b"','class="s22b sm"')).join('')}</div>`).join('')}</div>`).join('');
 return `<div class="s22w p23t"><header class="s22h"><div class="s22ht"><span>${esc(p.comite||'')} · ${esc(ms.ciudad||ms.nombre)}</span><h1>Mis tareas</h1></div></header>${secs||`<div class="s22empty ok"><b>No tienes tareas pendientes</b><span>Cuando te asignen una, aparece aquí con su botón.</span></div>`}</div>`}
// Delegado · «Evento»: lo esencial del próximo evento de su comité
function renderEvDel23(){const ms=mesa();const p=yo18();if(!ms||!p)return renderYo();const c=p.comite;const hoy=today();
 let e=evento();if(!e||e.mesaId!==ms.id||(c&&!comitesEv(e).includes(c))||!aprobadoEv(e)||e.fecha<addDays(hoy,-1))e=proxEv22(ms,c);
 if(!e)return `<div class="s22w p23e"><header class="s22h"><div class="s22ht"><span>${esc(c||'')}</span><h1>Evento</h1></div></header><div class="s22empty"><b>No hay evento próximo</b><span>Cuando tu mesa programe uno, aquí ves la fecha, el lugar y a quién llamar.</span></div></div>`;
 const co=c?coords23(ms.id,c).find(x=>x.id!==p.id)||coords23(ms.id,c)[0]:null;const cap=capEv(e);const d=diff(e.fecha,hoy);
 const sem=(e.delegados&&e.delegados[c]||[]).includes(p.id);const mis=filasDel23().filter(f=>f.s.includes(corto22(e.nombre))).length;
 const hora=jn(e.horaApertura?'Apertura '+h12(e.horaApertura):'',e.horaInicio?'Inicio '+h12(e.horaInicio):e.hora||'');
 const dir=jn(e.lugar,e.direccion,e.piso);const map=dir?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(jn(dir,ms.ciudad)):'';
 const contacto=(x,i)=>{if(!x)return '';const w=wa(x.telefono);return `<div class="s22r"><span class="p23av">${avatar(x)}</span><span class="s22rt"><b>${esc(x.nombre)}</b><span>${esc(x.id===co?.id?'Capitán de '+c:'Capitán del evento')}</span></span>${w?`<a class="s22b sm${i?'':' pri'}" href="${esc(w)}" target="_blank" rel="noopener">WhatsApp</a>`:''}</div>`};
 const otros=S.eventos.filter(x=>x.mesaId===ms.id&&aprobadoEv(x)&&x.fecha>=hoy&&x.id!==e.id&&(!c||comitesEv(x).includes(c))).sort((a,b)=>a.fecha<b.fecha?-1:1).slice(0,2);
 return `<div class="s22w p23e"><header class="s22h"><div class="s22ht"><span>${esc(c?'Tu próximo evento · '+c:'Tu próximo evento')}</span><h1>${esc(corto22(e.nombre))}</h1></div></header>
 ${sem?`<div class="p23sem">${ic23('check',16)}<span>Eres delegado de la semana de ${esc(c)}</span></div>`:''}
 <section class="p23ess"><div class="p23row"><span class="p23l">Fecha</span><b>${esc(fdate(e.fecha))}</b><span class="p23s">${esc(enDias22(d))}</span></div>
 <div class="p23row"><span class="p23l">Hora</span><b>${esc(hora||'Por definir')}</b></div>
 <div class="p23row"><span class="p23l">Lugar</span><b>${esc(e.lugar||'Por definir')}</b>${e.direccion||e.piso?`<span class="p23s">${esc(jn(e.direccion,e.piso))}</span>`:''}${map?`<a class="s22lk" href="${esc(map)}" target="_blank" rel="noopener">Abrir en el mapa</a>`:''}</div></section>
 <h2 class="s22q">A quién llamar</h2><div class="s22list">${contacto(co,0)}${cap&&cap.id!==co?.id?contacto(cap,co?1:0):''}</div>
 <a class="s22team p23mis" href="#tareas"><span>${mis?`Tienes ${pl(mis,'tarea','tareas')} para este evento`:'Ver mis tareas'}</span>${CHEV}</a>
 ${otros.length?`<h2 class="s22q">Después</h2><div class="s22list">${otros.map(x=>`<div class="s22r"><span class="s22rt"><b>${esc(corto22(x.nombre))}</b><span>${esc(fdate(x.fecha))} · ${esc(enDias22(diff(x.fecha,hoy)))}</span></span></div>`).join('')}</div>`:''}</div>`}
// ROYAL · «Mesas»: todas, las que necesitan atención primero; tocar abre el tablero de esa mesa
function renderMesas23(){const hoy=today();const paises=[...new Set(S.mesas.map(m=>m.pais||'Sin país'))].sort();
 const ms=S.mesas.filter(m=>!S.pais||(m.pais||'Sin país')===S.pais);const ORD={v:0,w:1,n:2,h:3};
 const rows=ms.map(x=>{const sa=salud(x);const nx=S.eventos.filter(e=>e.mesaId===x.id&&e.fecha>=hoy&&e.estado!=='CANCELADO').sort((p,q)=>p.fecha<q.fecha?-1:1)[0];return{x,sa,nx,mm:metricas([x.id]),et:etapa(x)}}).sort((a,b)=>ORD[a.sa[0]]-ORD[b.sa[0]]||b.mm.ing-a.mm.ing);
 const cu=k=>rows.filter(r=>r.sa[0]===k).length;
 return `<div class="p23m"><div class="eb g">Portal Administrativo ROYAL</div><div class="hrow"><h1>Mesas</h1><span style="flex:1"></span><button class="btn s" data-a="nuevaMesa">Abrir mesa</button></div>
 <div class="t2">${pl(ms.length,'mesa','mesas')} · ${cu('v')?pl(cu('v'),'crítica','críticas')+' · ':''}${cu('w')} en atención · ${pl(cu('h'),'saludable','saludables')}${cu('n')?' · '+cu('n')+' en apertura':''}</div>
 <div class="chips" style="margin-top:16px"><button aria-pressed="${!S.pais}" data-a="pais" data-id="">Toda la región</button>${paises.map(p=>`<button aria-pressed="${S.pais===p}" data-a="pais" data-id="${esc(p)}">${esc(p)}</button>`).join('')}</div>
 <div class="p23mg">${rows.map(r=>`<button type="button" class="p23mc" data-a="irCap" data-id="${esc(r.x.id)}"><span class="p23mh"><span class="typ ${r.x.tipo==='A'?'A':''}">${esc(r.x.tipo)}</span><span class="p23mn"><b>${esc(r.x.ciudad||r.x.nombre)} ${ej(r.x)}</b><span>${esc(jn(r.x.pais,ETAPAS[r.et]))}</span></span>${saludPill(r.sa)}</span>
  <span class="p23ms"><span><b>${r.nx?esc(fdate(r.nx.fecha)):'—'}</b><small>${r.nx?esc(corto22(r.nx.nombre)):'sin evento próximo'}</small></span><span><b>${r.nx?vend(r.nx.id)+(r.nx.cupo?'<small> / '+r.nx.cupo+'</small>':''):'—'}</b><small>vendidas</small></span><span><b>${esc(money(r.mm.ing))}</b><small>ingresos</small></span></span></button>`).join('')||emptyBox('Sin mesas','Abre la primera mesa.','')}</div></div>`}
// ROYAL · «Ajustes»
function renderAjustes23(){const r=(a,ic,t,s,tag)=>qrow18(a,ic,t,s,tag);
 return `<div class="p23m p23aj"><div class="eb g">Portal Administrativo ROYAL</div><h1>Ajustes</h1>
 <div class="shs">Mesas</div><div class="shg">${r('data-a="nuevaMesa" type="button"','mesa','Abrir mesa nueva','Aprobar y crear el portal de una ciudad','button')}${r('href="#manual"','manual','Manual de apertura','Pasos, tipos de mesa y checklist por comité')}</div>
 <div class="shs">Demostración</div><div class="shg">${r('data-a="demoSim" type="button"','ver','Modo demostración','Simula un evento completo con datos de ejemplo','button')}${S.demo?'':r('data-a="demo" type="button"','demo','Ver con datos de ejemplo','','button')}${r('href="#cartelera"','cartelera','Cartelera','Lo que ve el público')}</div>
 <div class="shs">Apariencia y cuenta</div><div class="shg"><button type="button" class="qrow" data-a="tema" aria-pressed="${tema18()==='light'}"><span class="qi">${sv18('tema',19)}</span><span class="qt"><b>Tema claro</b></span><span class="sw-tg${tema18()==='light'?' on':''}" aria-hidden="true"></span></button>${r('data-a="salirPortal" type="button"','portal','Cambiar de portal','','button')}</div></div>`}

// ---------- ajustes por portal sobre las pantallas existentes ----------
function quitar23(app,sel){app.querySelectorAll(sel).forEach(x=>x.remove())}
function post23(t,v,app){const ms=mesa();const p=yo18();
 if(t==='deleg'&&v==='yo'){// Hoy: máximo 3 tarjetas; el resto vive en «Mis tareas»
  const n=filasDel23().length;app.querySelectorAll('.s22yo>details.s22more').forEach(d=>d.remove());
  const w=app.querySelector('.s22yo');if(w&&n)w.insertAdjacentHTML('beforeend',`<a class="s22team p23mis" href="#tareas"><span>Ver mis tareas</span><span class="s22n">${n}</span>${CHEV}</a>`);
  quitar23(app,'[data-a=irCom]')}
 if(t==='capcom'){const c=com23();
  if(v==='evento')evCom23post(app,c);
  if(v==='comite')comCom23post(app,c,ms);
  if(v==='yo'){app.querySelectorAll('.s22yo [data-a=irCom]').forEach(b=>{b.dataset.id=c})}}
 if(t==='capmesa'){
  if(v==='mesa'&&ms&&!app.querySelector('.s22org')){const nx=proxEv22(ms);let h=app.querySelector('h1');while(h&&h.parentNode!==app)h=h.parentNode;if(h&&h.nextElementSibling?.classList.contains('t2'))h=h.nextElementSibling;const box=document.createElement('div');box.className='p23org';box.innerHTML=dots22(ms,nx);(h||app.firstElementChild)?.after(box)}
  if(v==='flujo'&&ms&&!app.querySelector('.p23rep')){const rep=ultimoSemanal22(ms);const b=app.querySelector('[data-a=nuevoEvento]');if(rep&&b)b.insertAdjacentHTML('afterend',` <button type="button" class="btn s p23rep" data-a="s22Repetir" data-id="${esc(rep.id)}">↻ Repetir ${esc(CATALOGO[rep.tipo]?.n||'evento')} · ${esc(fdate(fechaRepetir22(rep)))}</button>`)}}
 if(t==='royal'&&v==='interno'){const eb=app.querySelector(':scope>.eb.g');if(eb)eb.textContent='Portal Administrativo ROYAL';const h1=app.querySelector(':scope>.hrow h1');if(h1)h1.textContent='Resumen continental'}}
// Capitán de comité · Evento: solo su comité y sus herramientas
function evCom23post(app,c){const e=evento();if(!e)return;
 quitar23(app,'[data-a=cancelarEv],[data-a=capEv],[data-a=fil]');app.querySelectorAll('[data-a=go]').forEach(b=>{if(b.dataset.id==='mesa'||/^←/.test(b.textContent.trim()))b.remove()});
 app.querySelectorAll('[data-a=asignar]').forEach(b=>{if(b.dataset.id!==c)b.closest('tr')?.remove()});
 if(c!=='Finanzas')quitar23(app,'[data-a=aprobarEv]');
 // pestañas: Ventas solo para Comunicaciones (flyer), Finanzas y Logística (entradas)
 const ok=tabsCom23(c);app.querySelectorAll('.s22evt [data-a=evTab],.s22sub [data-a=evTab]').forEach(b=>{const k=b.dataset.id;if(b.closest('.s22evt')&&k==='entradas'){if(!ok.includes('entradas')&&!ok.includes('flyer'))b.remove();else if(!ok.includes('entradas'))b.dataset.id='flyer';return}if(!ok.includes(k))b.remove()});
 const qa=app.querySelector('.evqa');if(qa){qa.querySelectorAll('.qrow').forEach(r=>{const a=r.dataset.a||'',id=r.dataset.id||'',h=r.getAttribute('href')||'';
   if(a==='evTab'&&id==='entradas'&&!ok.includes('entradas'))r.remove();else if((h.startsWith('#escaner/')||(a==='go'&&/^escaner/.test(id)))&&c!=='Logística')r.remove();else if(h.startsWith('#visita/')&&!['Atención al orador','Protocolo','Oradores'].includes(c))r.remove();else if(h.startsWith('#asistente'))r.remove()});
  const n=qa.querySelectorAll('.qrow').length;const s=app.querySelector('.s22acts summary .s22n');if(s)s.textContent=n;if(!n)app.querySelector('.s22acts')?.remove()}
 // WhatsApp de toda la mesa: no es de un comité
 app.querySelectorAll('details.s22more').forEach(d=>{if(d.querySelector('.wa-evc'))d.remove()});quitar23(app,'.wa-evc');
 // Equipo: solo la fila de su comité, abierta; sin «Aprobar» (eso es del capitán de mesa)
 app.querySelectorAll('details.s22com').forEach(d=>{const b=d.querySelector('summary b');if(b&&b.textContent.trim()!==c)d.remove();else d.open=true});
 app.querySelectorAll('[data-a=tarea][data-s=hecho]').forEach(b=>{if(/Aprobar/.test(b.textContent))b.remove()});
 app.querySelectorAll('.s22more').forEach(d=>{if(/Delegados por comité/.test(d.querySelector('summary')?.textContent||'')){d.querySelector('summary span').textContent='Delegado de la semana';d.open=true}});
 // ficha: el presupuesto solo lo ve Finanzas
 if(c!=='Finanzas')app.querySelectorAll('section,.card').forEach(s=>{const h=s.querySelector(':scope>.ch h2,:scope>h2,:scope>h3');if(h&&/^Presupuesto/i.test(h.textContent.trim()))s.remove()})}
// Capitán de comité · Equipo: su comité (integrantes, tablero) + delegado de la semana del próximo evento
function comCom23post(app,c,ms){app.querySelectorAll('[data-a=irCom]').forEach(b=>{if(b.closest('.tabs,.chips,.ctabs')||b.parentElement?.querySelectorAll('[data-a=irCom]').length>2)b.remove()});
 app.querySelectorAll('.tabs,.chips').forEach(x=>{if(!x.children.length)x.remove()});
 if(!ms||app.querySelector('.p23dls'))return;const e=evCom23(ms,c);if(!e||e.fecha<today())return;const d=delsEv(e,c);
 const box=`<section class="p23dls"><div class="p23dlh"><span><span class="p23l">Delegado de la semana</span><b>${esc(corto22(e.nombre))} · ${esc(fdate(e.fecha))}</b></span><button type="button" class="s22b sm${d.length?'':' pri'}" data-a="asignar" data-id="${esc(c)}" data-ev="${esc(e.id)}">${d.length?'Cambiar':'Asignar'}</button></div>${chipsP(d)}</section>`;
 const k=app.querySelector('.kpis');if(k)k.insertAdjacentHTML('afterend',box);else app.querySelector('h1')?.closest('div,header')?.insertAdjacentHTML('afterend',box)}

// ---------- envoltura final de render() ----------
const render23=render;
render=function(){const t=tipo23();const h=h023();const b=document.body;
 // en un portal de mesa con portal elegido, sin persona: se vuelve a «¿Quién eres?»
 if(S.loaded&&enMesa()&&MESA_T23.includes(S.tipo)&&!(typeof DM==='object'&&DM.on)&&S.mesas.some(m=>m.id===S.portal)){mesaId=S.portal;if(!yo18()){const mid=S.portal;P23.g={t:S.tipo,paso:'yo',mesa:mid,com:S.com23};S.portal='';ls.set('la-portal','')}}
 const T=tipo23();
 // cada portal solo abre sus pantallas
 if(S.loaded&&T&&!(typeof DM==='object'&&DM.on)&&!permite23(T,h)){history.replaceState(null,'','#'+home23(T))}
 const h2=h023();
 if(T==='capcom'&&S.loaded&&enMesa()){const c=com23();if(h2==='comite'&&c&&S.com!==c){S.com=c;ls.set('la-com',c)}
  if(h2==='evento'){const ms=mesa();const e=evento();if(ms&&(!e||e.mesaId!==ms.id||(c&&!comitesEv(e).includes(c)))){const nx=evCom23(ms,c);if(nx){eventoId=nx.id;ls.set('la-evento',nx.id)}}if(!tabsCom23(c).includes(S.evTab))S.evTab='resumen'}}
 const propia=S.loaded&&T&&(NUEVAS23.includes(h2)||(T==='deleg'&&h2==='evento'));
 if(propia){const hh=location.hash;history.replaceState(null,'','#manual');try{render23()}finally{history.replaceState(null,'',hh)}
  if(!b.classList.contains('gate')){b.dataset.vista=h2;const app=$('#app');
   app.innerHTML=h2==='tareas'?renderTareas23():h2==='mesas'?renderMesas23():h2==='ajustes'?renderAjustes23():renderEvDel23()}}
 else render23();
 try{const T2=tipo23();b.dataset.p23=T2||'';
  if(T2&&!b.classList.contains('gate')&&!b.classList.contains('pub')){tabbar22();nav22();
   const sw=$('#swTxt');if(sw){const ms=mesa();sw.innerHTML=`<span class="t3 xs" style="display:block">${esc(P23.T[T2].k)}${T2==='capcom'&&com23()?' · '+esc(com23()):''}</span><b>${esc(T2==='royal'?'Leadership Las Américas':ms?ms.ciudad||ms.nombre:'')}</b>`;$('#swBtn')?.classList.add('plock');const ch=$('#swBtn')?.lastElementChild;if(ch&&ch.tagName==='svg')ch.style.display='none'}
   const sf=$('#sfoot');if(sf&&!sf.querySelector('.p23sf'))sf.innerHTML=`<button class="btn s p23sf" data-a="salirPortal">Cambiar de portal</button><div class="t3 xs">Prototipo. En producción cada persona entra con su usuario y llega directo a su portal.</div>`;
   const app=$('#app');const v=b.dataset.vista||view();if(app&&!location.hash.slice(1).includes('/')||v==='evento')post23(T2,v,app)}
  else if(b.classList.contains('gate')){const tb=$('#tabbar');if(tb)tb.dataset.p23='';const nv=$('#nav');if(nv)nv.dataset.p23=''}
 }catch(err){console.warn('p23',err)}};

// ---------- modo demostración: cambia de portal a medida que avanza ----------
// cada paso lo hace quien le toca: capitán de mesa, Finanzas, Oradores, Atención al orador, Comunicaciones… y al final ROYAL
const DM23=['capmesa','capcom:Finanzas','capcom:Oradores','capcom:Atención al orador','capcom:Comunicaciones','capcom:Finanzas','capmesa','capcom:Logística','capcom:Finanzas','royal'];
{const dmIr0=dmIr,dmRest0=dmRestaurar,dmPanel0=dmPanel;
 const dmPortal23=()=>{const k=DM23[Math.max(0,Math.min(DM.i,DM23.length-1))];if(!k)return;const [t,c]=k.split(':');
  if(t==='royal'){S.portal='central';S.tipo='';S.fscope='region';return}const mid='demo-bog';if(!S.mesas.some(m=>m.id===mid))return;
  S.portal=mid;mesaId=mid;S.tipo=t;S.fscope='mesa';const p=t==='capmesa'?capitan(mid):coords23(mid,c)[0];if(p)ls.set('la-yo-'+mid,p.id);S.com23=c||'';if(c)S.com=c};
 dmIr=function(h,tab){if(DM.on)dmPortal23();return dmIr0(h,tab)};
 A.demoSim=(f=>el=>{DM.p23={tipo:S.tipo,com:S.com23,com0:S.com};f(el)})(A.demoSim);
 dmRestaurar=function(){const q=DM.p23;if(q){S.tipo=q.tipo;ls.set('la-tipo23',S.tipo);S.com23=q.com;ls.set('la-com23',S.com23||'');S.com=q.com0;DM.p23=null}dmRest0()};
 dmPanel=function(){dmPanel0();try{const el=$('#dm21');if(!el||!DM.on)return;const k=DM23[Math.max(0,Math.min(DM.i,DM23.length-1))]||'royal';const [t,c]=k.split(':');
  let x=el.querySelector('.p23dm');if(!x){x=document.createElement('div');x.className='p23dm';el.querySelector('.dm-l')?.before(x)}x.innerHTML=`${ic23(t,14)}<span>Ahora en: <b>${esc(P23.T[t].n)}${c?' · '+esc(c):''}</b></span>`}catch(_){}}}
