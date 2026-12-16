// ======================================================================
// simple22 · Sprint de simplificación: qué se muestra y cuándo, y velocidad.
// Va al final del módulo (envuelve render() por fuera de todos los demás). No cambia datos ni reglas:
// las acciones siguen pasando por A[data-a]; lo secundario queda detrás de «Ver más» (en el DOM, cerrado).
// Decisiones en app/simple22.md
// ======================================================================
const S22={v:0,lazy:{}};
document.body.classList.add('s22');

// ---------- velocidad: memorias por versión de datos (se invalidan en cada mix() y en cada render) ----------
const mix22=mix;mix=function(){mix22();S22.v++};
for(const t of ['click','submit','change','input'])document.addEventListener(t,()=>{S22.v++},true);
function memo22(fn,keyf){const c=new Map();let ver=-1,day='';return function(...a){const d=today();if(ver!==S22.v||day!==d){c.clear();ver=S22.v;day=d}const k=keyf(...a);if(c.has(k))return c.get(k);const r=fn.apply(this,a);c.set(k,r);return r}}
metricas=memo22(metricas,ids=>ids?ids.join(','):'*');
alertas=memo22(alertas,fm=>fm||'*');
semaforo=memo22(semaforo,(nx,c)=>(nx?nx.id+':'+(nx.comites||[]).join(','):'-')+'|'+c);
// tzLabel creaba un Intl.DateTimeFormat por llamada (≈60 ms al arrancar con CPU lenta): una vez por zona horaria y hora
{const C={};tzLabel=function(ms){const z=TZ_PAIS[String(ms?.pais||'').trim().toLowerCase()];let off='';if(z){const k=z+'|'+new Date().getHours();if(!(k in C)){try{C[k]=new Intl.DateTimeFormat('es',{timeZone:z,timeZoneName:'shortOffset'}).formatToParts(new Date()).find(p=>p.type==='timeZoneName')?.value||''}catch(_){C[k]=''}}off=C[k]}return 'Hora de '+(ms?.ciudad||ms?.pais||'la ciudad')+(off?' ('+off.replace('GMT','GMT ')+')':'')}}

// usdR buscaba el evento de cada registro recorriendo todos los eventos: índice por id (se rehace si cambia la lista)
{let EM=null,EA=null,EN=-1;const evMap=()=>{if(EA!==S.eventos||EN!==S.eventos.length){EA=S.eventos;EN=EA.length;EM=new Map(EA.map(e=>[e.id,e]))}return EM};
 usdR=function(r){const t=+r.total||0;const m=r.moneda||evMap().get(r.eventoId)?.moneda;return m&&m!=='USD'&&typeof lgConv==='function'?lgConv(t,m,'USD'):t}}

// ---------- utilidades ----------
const rol22=p=>!p?'':LIDER.includes(p.rol)?'cap':p.comite==='Finanzas'?'fin':p.rol==='Coordinador de comité'?'coord':'del';
const ini22=n=>String(n||'?').replace(/^Diamante\s+/,'').split(' ').filter(Boolean).map(w=>w[0]).slice(0,2).join('').toUpperCase();
const tpl22=h=>{const t=document.createElement('template');t.innerHTML=h;return t.content};
const corto22=n=>String(n||'').split(' · ')[0];
const tip22=t=>`<button type="button" class="s22tip" data-a="s22Tip" data-t="${esc(t)}" aria-label="Ayuda">?</button>`;
const proxEv22=(ms,c)=>{const hoy=today();return S.eventos.filter(e=>e.mesaId===ms.id&&aprobadoEv(e)&&e.fecha>=hoy&&(!c||comitesEv(e).includes(c))).sort((a,b)=>a.fecha<b.fecha?-1:1)[0]};
const enDias22=d=>d<=0?'hoy':d===1?'mañana':'en '+d+' días';
// eventos semanales que se repiten (Academia y Open): el último de la mesa
const SEMANAL22=['academia','open'];
function ultimoSemanal22(ms){if(!ms)return null;return S.eventos.filter(e=>e.mesaId===ms.id&&SEMANAL22.includes(e.tipo)&&e.estado!=='CANCELADO'&&e.fecha).sort((a,b)=>a.fecha<b.fecha?1:-1)[0]||null}
function fechaRepetir22(e){let f=addDays(e.fecha,7);const hoy=today();while(f<hoy)f=addDays(f,7);return f}
const ultimoIgual22=e=>S.eventos.filter(x=>x.mesaId===e.mesaId&&x.tipo===e.tipo&&x.id!==S.wz?.id&&x.estado!=='CANCELADO'&&x.fecha).sort((a,b)=>a.fecha<b.fecha?1:-1)[0]||null;

// ---------- filas de «Mi día»: se reusan las del módulo base (mismas acciones, mismos data-a) ----------
const RANK22={'Por aprobar':0,'Eventos por mover':1,'Vencidas':2,'Compromisos e invitaciones':3,'Oradores':4,'Esta semana':5,'Más adelante':6};
function filas22(html){const out=[];let sec='';
 tpl22(html).querySelectorAll('.mdsec,.mdt').forEach(el=>{
  if(el.classList.contains('mdsec')){sec=(el.firstChild&&el.firstChild.nodeType===3?el.firstChild.textContent:el.textContent).trim();return}
  if(!(sec in RANK22))return;
  const acts=[...el.querySelectorAll('button[data-a],a[data-a],a.mdw,a.mdlk')].filter(a=>!a.closest('.mdtx'));if(!acts.length)return;
  const b=el.querySelector('.mdtx b');const sub=el.querySelector('.mdtx .xs');const w=el.querySelector('span.mdw');
  out.push({sec,r:RANK22[sec],t:b?b.textContent.trim():'',s:sub?sub.textContent.trim():'',w:w?w.textContent.trim():'',wk:w?[...w.classList].find(k=>k.length===1)||'':'',acts})});
 return out.sort((a,b)=>a.r-b.r)}
function btn22(a,sec,pri){const n=a.cloneNode(true);n.removeAttribute('style');n.className='s22b'+(pri?' pri':'');
 if(a.classList.contains('mdck')){n.textContent=a.dataset.s==='hecho'&&sec==='Por aprobar'?'Aprobar':a.dataset.s==='hecho'?'Marcar como hecha':'Ya la hice';n.setAttribute('aria-label',(a.getAttribute('aria-label')||n.textContent))}
 else if(!n.textContent.trim())n.textContent='Abrir';
 return n.outerHTML}
const kick22=f=>{const urg=f.sec==='Vencidas'||f.wk==='v';return `<div class="s22k${urg?' urg':''}">${esc(f.sec==='Vencidas'||f.sec==='Esta semana'||f.sec==='Más adelante'?(f.w||f.sec):f.sec==='Eventos por mover'?'Pendiente':f.sec)}</div>`};
function card22(f,pri){return `<article class="s22c">${kick22(f)}<h3>${esc(f.t)}</h3>${f.s?`<p>${esc(f.s)}</p>`:''}<div class="s22ba">${f.acts.slice(0,2).map((a,i)=>btn22(a,f.sec,pri&&!i)).join('')}</div></article>`}
function rowAct22(f){return `<div class="s22r"><span class="s22rt"><b>${esc(f.t)}</b>${f.s?`<span>${esc(f.s)}</span>`:''}</span>${f.acts.slice(0,2).map(a=>btn22(a,f.sec,false).replace('class="s22b"','class="s22b sm"')).join('')}</div>`}
// lo que queda del «Mi día» original, sin cabecera, héroe ni atajos: va detrás de «Ver todo»
function resto22(html){const c=tpl22(html);c.querySelectorAll('.mdhead,.mdalert,.mdok,.mdev,.mdacc,.demo,.mdempty').forEach(x=>x.remove());const md=c.querySelector('.md');if(md){const l=md.lastElementChild;if(l&&l.tagName==='P')l.remove()}const d=document.createElement('div');d.append(c);return d.innerHTML}
const verTodo22=(n,h,t)=>h&&n?`<details class="s22more"><summary><span>${esc(t||'Ver todo')}</span><span class="s22n">${n}</span></summary><div class="s22in">${h}</div></details>`:'';
const head22=(p,ms,sub)=>`<header class="s22h">${avatar(p)}<div class="s22ht"><h1>Hola, ${esc((p.nombre||'').split(' ')[0])}</h1><span>${esc(sub)}</span></div><button type="button" class="s22lk" data-a="noSoyYo">Cambiar</button></header>`;

// ---------- Mi día por rol ----------
const renderYo21=renderYo;
renderYo=function(){const ms=mesa();const p=ms&&yo();if(!ms||!p)return renderYo21();
 const r=rol22(p);if(r==='cap')return capHome22(ms,p,true);
 const full=renderYo21();const F=filas22(full);const sub=(p.comite||p.rol)+' · '+(ms.ciudad||ms.nombre);
 let top='',usados=0;
 if(r==='fin'){
  // Finanzas: solo la bandeja de aprobaciones
  const ap=F.filter(f=>f.acts.some(a=>a.dataset.a==='aprobarEv')||f.sec==='Por aprobar');
  const gs=(S.gastos||[]).filter(g=>g.estado==='pendiente'&&S.eventos.find(e=>e.id===g.eventoId)?.mesaId===ms.id);
  const gRows=gs.slice(0,6).map(g=>{const e=S.eventos.find(x=>x.id===g.eventoId);return `<div class="s22r"><span class="s22rt"><b>Gasto · ${esc((typeof lgRubroL==='function'?lgRubroL(g.rubro):g.rubro)||'gasto')}</b><span>${esc(jn(monE(g.valor,e?.moneda),corto22(e?.nombre),g.porNombre))}</span></span><button type="button" class="s22b sm" data-a="lgGastoVer" data-id="${esc(g.id)}">Revisar</button></div>`}).join('');
  usados=ap.length;const n=ap.length+gs.length;
  top=`<h2 class="s22q">Por aprobar${n?` <span class="s22n">${n}</span>`:''}</h2>${n?`<div class="s22list">${ap.map((f,i)=>i===0?card22(f,true):rowAct22(f)).join('')}${gRows}</div>`:`<div class="s22empty"><b>Nada por aprobar</b><span>Cuando el capitán envíe una ficha o un comité registre un gasto, llega aquí.</span></div>`}`;
 }else{
  const tres=F.slice(0,3);usados=tres.length;
  if(r==='coord'){const nx=proxEv22(ms,p.comite);const gente=S.personas.filter(x=>x.mesaId===ms.id&&x.comite===p.comite);
   let st='';if(nx){const rt=ritmo(nx,p.comite);const d=diff(nx.fecha,today());st=`<button type="button" class="s22st k-${rt.venc?'r':rt.ts.length&&rt.h===rt.ts.length?'v':'v'}" data-a="irEvento" data-id="${esc(nx.id)}"><i></i><span><b>${esc(p.comite)}: ${rt.h} de ${rt.ts.length} listas</b> · ${esc(corto22(nx.nombre))} ${esc(enDias22(d))}${rt.venc?` · <em>${pl(rt.venc,'atrasada','atrasadas')}</em>`:''}</span></button>`}
   top=st+`<h2 class="s22q">Lo que sigue</h2>`+(tres.length?tres.map((f,i)=>card22(f,!i)).join(''):`<div class="s22empty"><b>Tu comité va al día</b><span>Nada pendiente por ahora.</span></div>`)+
    `<button type="button" class="s22team" data-a="irCom" data-id="${esc(p.comite)}"><span class="s22avs">${gente.slice(0,6).map(x=>avatar(x)).join('')}${gente.length>6?`<span class="av">+${gente.length-6}</span>`:''}</span><span>Tu equipo · ${pl(gente.length,'persona','personas')}</span>${CHEV}</button>`;
  }else{
   top=`<h2 class="s22q">Lo que te toca hoy</h2>`+(tres.length?tres.map((f,i)=>card22(f,!i)).join(''):`<div class="s22empty"><b>No tienes nada pendiente</b><span>Cuando te asignen una tarea, aparece aquí con un botón para marcarla.</span></div>`);
  }
 }
 const rest=resto22(full);const n=Math.max(0,F.length-usados);
 return `<div class="s22w s22yo">${head22(p,ms,sub)}${top}${verTodo22(n||(r==='fin'?1:0),rest,n?'Ver todo lo demás':'Ver mis tareas')}</div>`};

// ---------- Capitán: 3 números + lo que falta + un botón; comités en una fila de puntos ----------
function falta22(ms,p,nx){const it=[];
 filas22(yoAcciones(ms,p)).forEach(f=>it.push({t:f.t,s:f.s,h:f.acts.slice(0,1).map(a=>btn22(a,f.sec,false).replace('class="s22b"','class="s22b sm"')).join('')}));
 const evs=S.eventos.filter(e=>e.mesaId===ms.id&&aprobadoEv(e)&&e.fecha>=addDays(today(),-3));
 const rev=evs.map(e=>({e,n:S.tareas.filter(t=>t.eventoId===e.id&&t.estado==='revision').length})).filter(x=>x.n).sort((a,b)=>b.n-a.n);
 rev.forEach(({e,n})=>it.push({t:`Aprobar ${pl(n,'tarea lista','tareas listas')}`,s:corto22(e.nombre),go:`data-a="s22Ev" data-id="${esc(e.id)}" data-tab="checklist" data-f="aprobar"`}));
 if(nx){for(const c of comitesEv(nx)){const s=semaforo(nx,c);
   if(s.k==='r')it.push({t:`${c}: ${s.l}`,s:'Toca para ver el comité',go:`data-a="irCom" data-id="${esc(c)}"`,urg:1});
   else if(s.l==='Sin delegados')it.push({t:`Elegir delegado de ${c}`,s:corto22(nx.nombre),go:`data-a="s22Ev" data-id="${esc(nx.id)}" data-tab="checklist"`})}
  const v=vend(nx.id),meta=+nx.meta||+nx.cupo||0,d=diff(nx.fecha,today());if(meta&&d<=14&&v<meta*.5)it.push({t:`Ventas bajas: ${v} de ${meta}`,s:corto22(nx.nombre)+' · '+enDias22(d),go:`data-a="s22Ev" data-id="${esc(nx.id)}" data-tab="entradas"`})}
 equipo(ms.id).filter(x=>!x.p).forEach(({s})=>it.push({t:COMITES.includes(s)?`Falta coordinador de ${s}`:`Falta ${s.toLowerCase()}`,s:'Cargo vacante',go:`data-a="nuevaPersona" data-rol="${esc(COMITES.includes(s)?'Coordinador de comité':s)}" data-com="${esc(COMITES.includes(s)?s:'')}"`}));
 return it}
const fila22=x=>x.go?`<button type="button" class="s22r tap${x.urg?' urg':''}" ${x.go}><span class="s22rt"><b>${esc(x.t)}</b>${x.s?`<span>${esc(x.s)}</span>`:''}</span>${CHEV}</button>`:`<div class="s22r"><span class="s22rt"><b>${esc(x.t)}</b>${x.s?`<span>${esc(x.s)}</span>`:''}</span>${x.h||''}</div>`;
function dots22(ms,nx){const sem=COMITES.map(c=>[c,semaforo(nx,c)]);const cu=k=>sem.filter(([,s])=>s.k===k).length;
 const d=sem.map(([c,s])=>{const co=S.personas.find(p=>p.mesaId===ms.id&&p.comite===c&&p.rol==='Coordinador de comité');return `<span class="s22dot k-${s.k}" title="${esc(c+': '+s.l)}"><span>${esc(co?ini22(co.nombre):c[0])}</span></span>`}).join('');
 const res=[cu('v')?cu('v')+' al día':'',cu('a')?cu('a')+' atención':'',cu('r')?pl(cu('r'),'atrasado','atrasados'):''].filter(Boolean).join(' · ')||'sin evento próximo';
 return `<details class="s22org"><summary><span class="s22dots">${d}</span><span class="s22os"><b>Comités</b><span>${esc(res)}</span></span>${CHEV}</summary><div class="s22in">${semaforoCard(ms,nx)}</div></details>`}
function capHome22(ms,p,hoyV){const hoy=today();const nx=proxEv22(ms);const rep=ultimoSemanal22(ms);
 const d=nx?diff(nx.fecha,hoy):null;const v=nx?vend(nx.id):0;const meta=nx?(+nx.meta||+nx.cupo||0):0;const coms=nx?comitesEv(nx):[];const ok=coms.filter(c=>semaforo(nx,c).k==='v').length;
 const nums=nx?`<section class="s22nums"><div class="s22big"><b>${d}</b><span>${d===1?'día':'días'} para el evento</span></div><div><b>${v}${meta?`<small> / ${meta}</small>`:''}</b><span>${meta?'vendidas / meta':'vendidas'}</span></div><div><b>${ok}<small> / ${coms.length}</small></b><span>comités al día</span></div><p class="s22cpt">${esc(nx.nombre)} · ${esc(fdate(nx.fecha))}</p></section>`
  :`<div class="s22empty"><b>No hay evento próximo</b><span>Crea el siguiente; el checklist de los 7 comités se arma solo.</span></div>`;
 const it=falta22(ms,p,nx);const max=5;
 const falta=`<h2 class="s22q">Lo que falta${it.length?` <span class="s22n">${it.length}</span>`:''}</h2>${it.length?`<div class="s22list">${it.slice(0,max).map(fila22).join('')}${it.length>max?`<div class="s22x">y ${it.length-max} más en el tablero</div>`:''}</div>`:`<div class="s22empty ok"><b>Todo al día</b><span>Ningún comité tiene tareas atrasadas.</span></div>`}`;
 const pri=nx?`<button type="button" class="btn pri s22pri" data-a="irEvento" data-id="${esc(nx.id)}">Abrir ${esc(corto22(nx.nombre))}</button>`:`<button type="button" class="btn pri s22pri" data-a="nuevoEvento">Crear evento</button>`;
 const sec=`<div class="s22sec">${nx?'<button type="button" class="s22lk" data-a="nuevoEvento">+ Crear evento</button>':''}${rep?`<button type="button" class="s22lk" data-a="s22Repetir" data-id="${esc(rep.id)}">↻ Repetir ${esc(CATALOGO[rep.tipo]?.n||'evento')} · ${esc(fdate(fechaRepetir22(rep)))}</button>`:''}</div>`;
 const headH=hoyV?head22(p,ms,(p.rol)+' · '+(ms.ciudad||ms.nombre)):`<header class="s22h"><div class="s22ht"><span>Tablero del capitán</span><h1>${esc(ms.ciudad||ms.nombre)}${ej(ms)}</h1></div>${tip22('Arriba lo urgente. El tablero completo (ventas, alertas, cargos, WhatsApp e historial) está al final, en «Ver tablero completo».')}</header>`;
 let resto='';
 if(hoyV){const full=renderYo21();const n=filas22(full).length;resto=verTodo22(n,resto22(full),'Mis tareas y aprobaciones')}
 else resto=lazy22('capitan','Ver tablero completo','ventas · alertas · cargos');
 return `<div class="s22w s22capw">${headH}${nums}${pri}${sec}${dots22(ms,nx)}${falta}${resto}</div>`}
const renderCapitan21=renderCapitan;
renderCapitan=function(){const ms=mesa();if(!ms)return renderCapitan21();return capHome22(ms,yo18(),false)};
// carga perezosa: lo pesado y secundario solo se arma al abrirlo (y se recuerda abierto entre renders)
S22.openL=new Set();
function lazy22(k,t,sub,cls=''){const o=S22.openL.has(k);let h='';if(o){try{h=LAZY22[k]()}catch(err){console.warn('lazy',err)}}
 return `<details class="s22more ${cls}" data-lazy="${k}"${o?' open data-ok="1"':''}><summary><span>${esc(t)}</span><span class="s22n">${esc(sub)}</span></summary><div class="s22in">${h}</div></details>`}
const vsTend21=vsTendCard;
vsTendCard=function(){return enMesa()?vsTend21():lazy22('tend','Tendencias de los últimos eventos','asistencia · resultado · recomendación','vs-cen')};
const LAZY22={tend:()=>vsTend21(),capitan:()=>{const c=tpl22(renderCapitan21());const k=[...c.children];
 for(const el of k){if(el.classList.contains('demo')||el.classList.contains('eb')||el.classList.contains('hrow')||(el.classList.contains('t2')&&el.classList.contains('sm'))||el.classList.contains('kpis')||el.classList.contains('occ')||el.querySelector?.('.nx'))el.remove()}
 c.querySelectorAll('.occ').forEach(x=>x.remove());const d=document.createElement('div');d.append(c);return d.innerHTML}};
document.addEventListener('toggle',ev=>{const d=ev.target;if(!(d instanceof HTMLDetailsElement))return;const k=d.dataset.lazy;if(!k)return;if(!d.open){S22.openL.delete(k);return}S22.openL.add(k);if(d.dataset.ok)return;const t0=performance.now();
 try{d.querySelector('.s22in').innerHTML=LAZY22[k]();d.dataset.ok='1'}catch(err){console.warn('lazy',err)}S22.lazy[k]=Math.round(performance.now()-t0)},true);

// ---------- acciones ----------
Object.assign(A,{
 s22Tip:el=>toast(el.dataset.t),
 s22Ev:el=>{eventoId=el.dataset.id;ls.set('la-evento',eventoId);S.evTab=el.dataset.tab||'resumen';S.f=el.dataset.f||'todas';S.q='';if(view()!=='evento')location.hash='evento';render();scrollTo(0,0)},
 s22Repetir:async el=>{const b=S.eventos.find(e=>e.id===el.dataset.id);if(!b)return;const m=S.mesas.find(x=>x.id===b.mesaId);if(!needM(m))return;
  const K=['tipo','organizador','formato','horaApertura','horaInicio','hora','lugar','direccion','piso','capacidad','lugarId','meta','modo','precio','moneda','cupos','cupo','orador','oradorId','oradorSuplente','oradorSuplenteId','visita','comites','capitanEv','entradas','tz'];
  const o={};for(const k of K)if(b[k]!==undefined)o[k]=JSON.parse(JSON.stringify(b[k]));
  const f=fechaRepetir22(b);Object.assign(o,{mesaId:b.mesaId,estado:'BORRADOR',fichaPaso:WZ.length-1,creado:today(),tareasCreadas:false,delegados:{},oradorConfirmado:false,fecha:f,nombreAuto:true,repiteDe:b.id,actualizado:new Date().toISOString()});
  o.nombre=autoNombre(o);if(b.presupuesto)o.presupuesto={items:Object.assign({},b.presupuesto.items||{}),listo:true,total:presTotal(b),nota:''};
  const id=(isDemo(m.id)?'demo-':'')+uid();try{await put('eventos',id,o)}catch(err){toast('No se pudo crear. Intenta de nuevo.');return}
  const e=S.eventos.find(x=>x.id===id)||Object.assign({id},o);toast('Copiado de la semana pasada. Revisa y envía.');abrirFicha(e,WZ.length-1)},
 s22Last:el=>{const W=S.wz;if(!W)return;wzLeer();const b=ultimoIgual22(W.e);if(!b)return;const p=+el.dataset.p;
  const K={3:['horaApertura','horaInicio'],4:['lugar','direccion','piso','capacidad','lugarId'],5:['meta','modo','precio','moneda','cupos'],6:['orador','oradorId','oradorSuplente','oradorSuplenteId','visita'],8:[]}[p]||[];
  for(const k of K)if(b[k]!==undefined)W.e[k]=JSON.parse(JSON.stringify(b[k]));
  if(p===8&&b.presupuesto)W.e.presupuesto=Object.assign({},W.e.presupuesto||{},{items:Object.assign({},b.presupuesto.items||{})});
  wzPintar();toast('Copiado de '+fdate(b.fecha))}
});
// entrar a un evento abre «Resumen» (antes: la lista de 28 tareas)
{const ir0=A.irEvento;A.irEvento=el=>{ir0(el);if(S.evTab==='checklist'){S.evTab='resumen';render()}}}

// ---------- ficha: un paso, una decisión; «Usar lo de la última vez» y repetir la semanal ----------
const wzPintar21=wzPintar;
wzPintar=function(){wzPintar21();const W=S.wz;if(!W)return;const e=W.e,p=W.p;const f=$('#dlgForm');const bd=f&&f.querySelector('.wzb');if(!bd)return;
 if(p===0){// descripciones cortas: solo lo que decide
  bd.querySelectorAll('.wopt').forEach(l=>{const v=l.querySelector('input')?.value;const x=l.querySelector('.t2');if(!x||!v)return;x.textContent=EMPRESA.includes(v)?'Lo organiza Gano Excel':MIN_DIAS[v]?'Mínimo '+MIN_DIAS[v]+' días':''});
  const ms=S.mesas.find(m=>m.id===e.mesaId);const rep=!W.ya&&ultimoSemanal22(ms);
  if(rep)bd.insertAdjacentHTML('afterbegin',`<button type="button" class="s22rep" data-a="s22Repetir" data-id="${esc(rep.id)}"><span class="s22ri">↻</span><span><b>Repetir ${esc(CATALOGO[rep.tipo]?.n||'evento')} una semana después</b><span>${esc(jn(fdate(fechaRepetir22(rep)),h12(rep.horaInicio)||rep.hora))} · mismo lugar, hora y precio</span></span></button><div class="s22or">o elige otro tipo</div>`)}
 if([3,4,5,6,8].includes(p)&&e.tipo){const b=ultimoIgual22(e);if(b){
  if(p===3&&!e.horaInicio&&b.horaInicio){const a=$('#w_horaApertura'),i=$('#w_horaInicio');if(i&&!i.value){i.value=b.horaInicio;if(a&&!a.value&&b.horaApertura)a.value=b.horaApertura}}
  bd.insertAdjacentHTML('afterbegin',`<button type="button" class="s22last" data-a="s22Last" data-p="${p}">Usar lo de la última vez <span>${esc(CATALOGO[b.tipo]?.n||'')} · ${esc(fdate(b.fecha))}</span></button>`)}}
};

// ---------- hoja «Más»: corta, con «Herramientas» aparte ----------
masHTML18=function(){const ms=mesa();const p=yo18();const cen=!enMesa();const lid=!p||LIDER.includes(p.rol);
 const tit=p?p.nombre:cen?'Portal central':(ms?ms.ciudad||ms.nombre:'Mi mesa');
 const sub=p?[LIDER.includes(p.rol)?p.rol:(p.comite||p.rol),ms&&(ms.ciudad||ms.nombre)].filter(Boolean).join(' · '):cen?'Todas las mesas':'Portal de mesa';
 const r=(h,ic,t)=>qrow18(`href="#${h}"`,ic,t,'');const ICL=typeof LG_IC==='object'?LG_IC:{};
 return `<div class="sheet-grip" aria-hidden="true"></div><div class="shh">${meAv18()}<div style="min-width:0"><b>${esc(tit)}</b><span>${esc(sub)}</span></div></div>
 <div class="shs">${cen?'Región':'Tu mesa'}</div><div class="shg">${lid&&!cen?r('capitan','tablero','Tablero de la mesa'):''}${r('mesa','equipo','Equipo y eventos')}${lid?r('comite','comites','Comités'):''}${r('cartelera','cartelera','Cartelera')}</div>
 <div class="shs">Herramientas</div><div class="shg s22tools">${r('oradores','oradores','Oradores')}${r('malla','malla','Malla de oradores')}${r('lugares',ICL.lugar||'pin','Lugares y proveedores')}${r('aprender',ICL.aprender||'manual','Aprender')}${r('asistente','wa','Asistente de WhatsApp')}${r('asistente-publico','cartelera','Asistente público')}${r('manual','manual','Manual')}</div>
 <div class="shg">${qrow18('type="button" data-a="demoSim"','ver','Modo demostración','','button')}</div>
 <div class="shs">Cuenta</div><div class="shg">${cen?qrow18('data-a="masMesa" type="button"','mesa','Cambiar de mesa','','button'):''}${p?qrow18('data-a="noSoyYo" type="button"','yo','No soy '+(p.nombre||'').split(' ')[0],'','button'):''}
 <button type="button" class="qrow" data-a="tema" aria-pressed="${tema18()==='light'}"><span class="qi">${sv18('tema',19)}</span><span class="qt"><b>Tema claro</b></span><span class="sw-tg${tema18()==='light'?' on':''}" aria-hidden="true"></span></button>
 ${S.demo?'':qrow18('data-a="demo" type="button"','demo','Ver con datos de ejemplo','','button')}
 ${qrow18('data-a="salirPortal" type="button"','portal',cen?'Cambiar de portal':'Salir del portal','','button')}</div>`};

// ---------- barra inferior: 4 pestañas (Hoy, Evento, Equipo, Más) ----------
function tabbar22(){const tb=$('#tabbar');if(!tb)return;
 if(!tb.querySelector('[data-t]')){const mb=$('#masBtn');tb.innerHTML=[['hoy','inicio','Hoy'],['evento','eventos','Evento'],['equipo','comites','Equipo']].map(([t,ic,l])=>`<a data-t="${t}" href="#yo">${sv18(ic,23)}<span>${l}</span></a>`).join('');
  if(mb){mb.innerHTML=sv18('mas',23)+'<span>Más</span>';tb.append(mb)}else tb.insertAdjacentHTML('beforeend',`<button type="button" id="masBtn" data-a="mas" aria-haspopup="dialog" aria-expanded="false" aria-controls="mas">${sv18('mas',23)}<span>Más</span></button>`)}
 const em=enMesa();const p=em?yo18():null;const r=rol22(p);
 const href={hoy:em?'#yo':'#interno',evento:'#evento',equipo:em?(r==='coord'||r==='del'||r==='fin'?'#comite':'#mesa'):'#capitan'};
 const v=view();const vis=document.body.dataset.vista||v;
 const cur=['yo','interno'].includes(v)||(v==='capitan'&&em)?'hoy':['evento','flujo'].includes(v)||vis==='visita'?'evento':['mesa','comite'].includes(v)||(v==='capitan'&&!em)?'equipo':'mas';
 tb.querySelectorAll('[data-t]').forEach(a=>{a.setAttribute('href',href[a.dataset.t]);const on=a.dataset.t===cur;a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');a.style.display=''});
 const eq=tb.querySelector('[data-t=equipo] span');if(eq)eq.textContent=em?'Equipo':'Mesas';
 $('#masBtn')?.classList.toggle('on',cur==='mas')}
document.addEventListener('click',ev=>{const a=ev.target.closest('#tabbar [data-t]');if(!a)return;const t=a.dataset.t;const em=enMesa();
 if(t==='equipo'&&em){const p=yo18();if(p&&p.comite&&!LIDER.includes(p.rol)){S.com=p.comite;ls.set('la-com',S.com)}}
 if(t==='evento'){const ms=mesa();const e=evento();if(ms&&(!e||e.mesaId!==ms.id||!em)){const p=em?yo18():null;const nx=proxEv22(ms,p&&!LIDER.includes(p.rol)?p.comite:null)||S.eventos.filter(x=>x.mesaId===ms.id&&x.estado!=='CANCELADO').sort((a,b)=>a.fecha<b.fecha?1:-1)[0];
  if(nx){eventoId=nx.id;ls.set('la-evento',nx.id);S.evTab='resumen'}else{ev.preventDefault();location.hash='flujo'}}}},true);

// ---------- barra lateral (escritorio): lo de todos los días arriba, el resto en «Herramientas» ----------
function nav22(){const nav=$('#nav');if(!nav||nav.querySelector('.s22tools'))return;
 const d=document.createElement('details');d.className='s22tools';d.innerHTML='<summary class="gl">Herramientas</summary>';
 for(const v of ['oradores','malla','cartelera','lugares','aprender','manual','asistente']){const a=nav.querySelector(`a[data-v=${v}]`);if(a)d.append(a)}
 nav.querySelectorAll('.gl').forEach(g=>{if(!g.closest('details')&&/Operaci|Recursos|Asistente/i.test(g.textContent))g.remove()});nav.append(d)}

// ---------- evento: 4 pestañas (Resumen, Equipo, Ventas, Cierre); las acciones en un solo menú ----------
const GR22={resumen:'resumen',datos:'resumen',comites:'resumen',checklist:'equipo',flyer:'ventas',entradas:'ventas',gastos:'cierre',informe:'cierre'};
function ev22(app){const e=evento();if(!e||evAjeno(e))return;
 const q=app.querySelector('.evqa');if(q&&!q.closest('details')){const d=document.createElement('details');d.className='s22acts';const n=q.querySelectorAll('.qrow').length;
  d.innerHTML=`<summary>${sv18('mas',18)}<span>Acciones</span><span class="s22n">${n}</span></summary>`;q.querySelector('.ch')?.remove();q.parentNode.insertBefore(d,q);d.append(q)}
 if(!aprobadoEv(e))return;
 const tabs=[...app.children].find(x=>x.classList.contains('tabs')&&x.querySelector('[data-a=evTab]'));if(!tabs)return;
 const g=GR22[S.evTab]||'resumen';const pastEv=e.fecha<today();
 const T=[['resumen','Resumen','resumen'],['equipo','Equipo','checklist'],['ventas','Ventas','entradas'],['cierre','Cierre',pastEv?'informe':'gastos']];
 const sub={ventas:[['entradas','Entradas'],['flyer','Flyer']],cierre:[['gastos','Gastos y caja'],['informe','Informe']]}[g];
 const nt=document.createElement('div');nt.className='s22evt';nt.setAttribute('role','tablist');
 nt.innerHTML=T.map(([k,l,t])=>`<button type="button" role="tab" aria-selected="${g===k}" data-a="evTab" data-id="${t}">${l}</button>`).join('');
 const b0=tabs.nextElementSibling;const top=[];let el=tabs.previousElementSibling;while(el&&!el.classList.contains('evtop')){top.push(el);el=el.previousElementSibling}
 tabs.replaceWith(nt);if(el)el.after(nt);if(sub)nt.insertAdjacentHTML('afterend',`<div class="s22sub">${sub.map(([k,l])=>`<button type="button" aria-pressed="${S.evTab===k}" data-a="evTab" data-id="${k}">${l}</button>`).join('')}</div>`);
 top.reverse();
 const tun=top.find(x=>x.querySelector('.tun'));const tab=top.find(x=>x.querySelector('.tscroll'));
 if(g==='resumen'){tun&&tun.remove();tab&&tab.remove();
  const wac=app.querySelector('.wa-evc');if(wac){const d=document.createElement('details');d.className='s22more';d.innerHTML=`<summary><span>Mensajes de WhatsApp</span><span class="s22n">${esc(wac.querySelector('.ch .t2')?.textContent||'')}</span></summary><div class="s22in"></div>`;wac.replaceWith(d);d.querySelector('.s22in').append(wac)}
  // la ficha completa y los avisos, detrás de «Ver ficha»
  const rest=[];let x=b0;while(x){rest.push(x);x=x.nextElementSibling}
  if(rest.length){const d=document.createElement('details');d.className='s22more';d.innerHTML='<summary><span>Ficha del evento</span><span class="s22n">lugar · orador · presupuesto</span></summary><div class="s22in"></div>';app.append(d);d.querySelector('.s22in').append(...rest)}
  }
 else{for(const x of top){if(x.classList.contains('estc')){x.classList.add('s22mini');continue}if(g!=='equipo'||(x!==tab&&!x.classList.contains('vs-cc')))x.remove()}
  if(S.evTab==='entradas'){const k=app.querySelector('.kpis');if(k)[...k.children].forEach((c,i)=>{if(i>2)c.remove()});
   const rg=app.querySelector('#regs');if(rg&&!rg.closest('details')){const n=rg.querySelectorAll('.rg:not(.hd)').length;const d=document.createElement('details');d.className='s22more';d.id='s22regs';if(S.q)d.open=true;d.innerHTML=`<summary><span>Lista de asistentes</span><span class="s22n">${n}</span></summary><div class="s22in"></div>`;rg.before(d);d.querySelector('.s22in').append(rg)}}
  if(g==='equipo'){
   // cada comité plegado: abierto solo si tiene algo que hacer (vencida o por aprobar)
   const grid=[...app.children].find(c=>c.classList.contains('grid')&&c.querySelector('.task'));
   if(grid)for(const sec of [...grid.children]){const h=sec.querySelector('.ch h2');if(!h)continue;const ch=sec.querySelector('.ch');
    const urg=sec.querySelector('.ck.r')||[...sec.querySelectorAll('.task')].some(t=>/Vencida|Atrasada/.test(t.textContent));
    const d=document.createElement('details');d.className='s22com';if(urg)d.open=true;
    d.innerHTML=`<summary><b>${esc(h.textContent)}</b><span class="s22n">${esc(ch.querySelector('.sm:not(.t2)')?.textContent||'')}</span>${urg?'<i class="s22u"></i>':''}</summary>`;
    const body=document.createElement('div');body.className='s22in';ch.querySelector('h2')?.remove();body.append(...sec.childNodes);d.append(body);sec.replaceWith(d)}
   if(tab){const d=document.createElement('details');d.className='s22more';d.innerHTML='<summary><span>Delegados por comité</span><span class="s22n">asignar · avance</span></summary><div class="s22in"></div>';d.querySelector('.s22in').append(tab);(grid||nt).after(d)}}}
}
document.addEventListener('input',ev=>{if(ev.target.id==='q'){const d=$('#s22regs');if(d&&ev.target.value)d.open=true}});
// ---------- comité: equipo y tareas; estadísticas detrás de «Ver más» ----------
function com22(app){const k=app.querySelector('.kpis');if(k)[...k.children].slice(3).forEach(x=>x.remove());
 const kb=app.querySelector('.kb');if(!kb)return;const eb=kb.previousElementSibling;
 const after=[];let x=kb.nextElementSibling;while(x){after.push(x);x=x.nextElementSibling}
 const ig=[...app.children].find(c=>c.querySelector&&c.querySelector('.ig'));
 const mid=[];x=(ig||k)?.nextElementSibling;while(x&&x!==eb&&x!==kb){mid.push(x);x=x.nextElementSibling}
 const all=mid.concat(after);if(all.length){const d=document.createElement('details');d.className='s22more';d.innerHTML='<summary><span>Más del comité</span><span class="s22n">eventos · estadísticas</span></summary><div class="s22in"></div>';app.append(d);d.querySelector('.s22in').append(...all)}
 if(ig&&eb)eb.before(ig);app.querySelector('.demo')?.remove();
 // tablero de tareas: sin columnas vacías; «Hechas» plegada
 for(const col of [...kb.querySelectorAll(':scope>.kc')]){const h=col.querySelector('h3');const n=+(h?.querySelector('.t3')?.textContent||0);const t=(h?.textContent||'').trim();
  if(!n&&kb.children.length>1){col.remove();continue}
  if(/^Hechas/.test(t)){const d=document.createElement('details');d.className='s22more s22hechas';d.innerHTML=`<summary><span>Hechas</span><span class="s22n">${n}</span></summary><div class="s22in"></div>`;h.remove();col.replaceWith(d);d.querySelector('.s22in').append(col)}}}
// ---------- portal central: 4 cifras + mapa + mesas que necesitan atención ----------
function cen22(app){if(app.querySelector('.s22att'))return;const k=app.querySelector('.kpis');const uni=app.querySelector('.uni');if(!k||!uni)return;
 [...k.children].slice(4).forEach(x=>x.remove());k.classList.add('s22k4');
 const btn=app.querySelector('#dm21Btn');const cta=app.querySelector('.dm21-cta');const hrow=app.querySelector('.hrow');
 if(btn&&hrow){btn.className='btn s';btn.textContent='Simular un evento';hrow.insertBefore(btn,hrow.lastElementChild)}cta&&cta.remove();
 const rows=[...app.querySelectorAll('tr[data-a=irCap]')];
 const att=rows.map(r=>{const pill=r.querySelector('td:last-child .pill');const t=pill?pill.textContent.trim():'';return{r,t,k:pill?[...pill.classList].find(c=>c.startsWith('p-')):''}}).filter(x=>x.k&&!['p-h','p-p'].includes(x.k));
 att.sort((a,b)=>(a.k==='p-v'?0:1)-(b.k==='p-v'?0:1));const list=att.slice(0,6).map(({r,t,k})=>{const td=r.querySelectorAll('td');const city=td[0]?.querySelector('b')?.textContent||'';const pais=td[0]?.querySelector('.t2')?.textContent||'';return `<button type="button" class="s22r tap" data-a="irCap" data-id="${esc(r.dataset.id)}"><span class="s22dot k-${k==='p-v'?'r':'a'}"><span></span></span><span class="s22rt"><b>${esc(city)}</b><span>${esc(t)} · ${esc(pais)} · próximo: ${esc(td[3]?.textContent||'—')}</span></span>${CHEV}</button>`}).join('');
 const box=document.createElement('section');box.className='card s22att';box.innerHTML=`<div class="ch"><h2>Necesitan atención</h2><span class="s22n">${att.length} de ${rows.length}</span></div><div class="s22list">${list?list+(att.length>6?`<div class="s22x">y ${att.length-6} más en «Ver análisis completo»</div>`:''):'<div class="s22empty ok"><b>Todas las mesas al día</b><span>Nada que atender hoy.</span></div>'}</div>`;
 const wrap=document.createElement('div');wrap.className='s22cg';uni.before(k);uni.replaceWith(wrap);wrap.append(uni,box);
 const after=[];let x=wrap.nextElementSibling;while(x){after.push(x);x=x.nextElementSibling}
 const demo=app.querySelector(':scope > .demo');if(demo)after.push(demo);
 if(after.length){const d=document.createElement('details');d.className='s22more';d.innerHTML='<summary><span>Ver análisis completo</span><span class="s22n">todas las mesas · tendencias · WhatsApp</span></summary><div class="s22in"></div>';app.append(d);d.querySelector('.s22in').append(...after)}}

// ---------- párrafos explicativos de cabecera → botón «?» (el texto sigue ahí, a un toque) ----------
function tips22(app){if(app.querySelector('.s22tip'))return;const h1=app.querySelector('h1');if(!h1)return;
 const kids=[...app.querySelectorAll(':scope>p, :scope>div.t2, :scope>.lg-w>p, :scope>div>p.t2')].slice(0,3);
 for(const el of kids){const t=el.textContent.replace(/\s+/g,' ').trim();if(t.length<70||el.querySelector('button,a,input,select'))continue;
  h1.insertAdjacentHTML('beforeend',' '+tip22(t));el.remove();break}}
// ---------- envoltura final de render() ----------
const render22=render;
render=function(){const t0=performance.now();render22();
 try{const app=$('#app');const v=view();const b=document.body;tabbar22();nav22();
  if(app&&!b.classList.contains('gate')&&!b.classList.contains('pub')&&!location.hash.slice(1).includes('/')){
   const vi=b.dataset.vista||v;
   if(vi==='evento')ev22(app);else if(vi==='comite')com22(app);else if(vi==='interno'&&!enMesa())cen22(app);
   if(['oradores','malla','lugares','aprender','cartelera','mesa','flujo','comite','asistente'].includes(vi))tips22(app)}
 }catch(err){console.warn('s22',err)}
 S22.ms=Math.round(performance.now()-t0)};
