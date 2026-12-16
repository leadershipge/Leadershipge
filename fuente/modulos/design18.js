// ===== design18: tema por tokens, shell de celular (barra superior, pestañas, hoja «Más»), organigrama y héroe del evento =====
// Solo presentación: no cambia datos ni reglas. Las acciones siguen pasando por A[data-a].
const I18={
 inicio:'M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z',
 yo:'M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20a7.5 7.5 0 0115 0',
 tablero:'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
 eventos:'M4 6a2 2 0 012-2h12a2 2 0 012 2v13a2 2 0 01-2 2H6a2 2 0 01-2-2zM4 10h16M9 2v4M15 2v4',
 comites:'M16 19v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M9.5 10a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM21 19v-1a4 4 0 00-3-3.9M16 3.1a3.5 3.5 0 010 6.8',
 mas:'M5 12h.01M12 12h.01M19 12h.01',
 oradores:'M12 2a3 3 0 00-3 3v6a3 3 0 006 0V5a3 3 0 00-3-3zM19 10v1a7 7 0 01-14 0v-1M12 18v4',
 malla:'M3 5h18M3 12h18M3 19h18M8 3v18',
 cartelera:'M4 4h16v12H4zM8 20h8M12 16v4',
 manual:'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19V5M8 7h7',
 equipo:'M17 20v-2a4 4 0 00-4-4H7a4 4 0 00-4 4v2M10 10a4 4 0 100-8 4 4 0 000 8zM21 8v6M18 11h6',
 portal:'M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3',
 mesa:'M12 21s-7-5.5-7-11a7 7 0 0114 0c0 5.5-7 11-7 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
 tema:'M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z',
 demo:'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z',
 enlace:'M10 14a5 5 0 007 0l3-3a5 5 0 00-7-7l-1 1M14 10a5 5 0 00-7 0l-3 3a5 5 0 007 7l1-1',
 wa:'M3 21l1.6-4.7A8.5 8.5 0 1112 20.5a8.4 8.4 0 01-4.3-1.2z',
 ver:'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
 ticket:'M3 8a2 2 0 002-2h14a2 2 0 002 2v2a2 2 0 000 4v2a2 2 0 01-2 2H5a2 2 0 01-2-2v-2a2 2 0 000-4zM13 6v12',
 qr:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18h2M18 18h2v2',
 cal:'M4 6a2 2 0 012-2h12a2 2 0 012 2v13a2 2 0 01-2 2H6a2 2 0 01-2-2zM4 10h16M9 2v4M15 2v4',
 reloj:'M12 21a9 9 0 110-18 9 9 0 010 18zM12 7v5l3 2',
 pin:'M12 21s-7-5.5-7-11a7 7 0 0114 0c0 5.5-7 11-7 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z'
};
const sv18=(k,s=20,w=1.8)=>`<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="${I18[k]||k}"/></svg>`;
const avR=(p,k)=>`<span class="avr${k?' st-'+k:''}">${p?avatar(p):'<span class="av">+</span>'}</span>`;
const qrow18=(attrs,ic,t,s,tag='a')=>`<${tag} class="qrow" ${attrs}><span class="qi">${sv18(ic,19)}</span><span class="qt"><b>${esc(t)}</b>${s?`<span>${esc(s)}</span>`:''}</span>${CHEV}</${tag}>`;

// ---------- tema ----------
const tema18=()=>document.documentElement.dataset.theme==='light'?'light':'dark';
function setTema18(t){document.documentElement.dataset.theme=t;ls.set('la-tema',t);const m=document.querySelector('meta[name=theme-color]');if(m)m.content=t==='light'?'#F6F4EF':'#0B0B0D'}
const temaBtn18=()=>`<button type="button" class="thsw" data-a="tema" aria-pressed="${tema18()==='light'}">${sv18('tema',18)}<span>Tema claro</span><span class="sw-tg${tema18()==='light'?' on':''}" aria-hidden="true"></span></button>`;

// ---------- quién soy (para avatar y hoja) ----------
function yo18(){if(!enMesa())return null;try{return yo()}catch(e){return null}}
function meAv18(){const p=yo18();return p?avR(p):`<span class="avr"><span class="av" style="font-size:12px;color:var(--g3)">LA</span></span>`}

// ---------- hoja «Más» ----------
function masHTML18(){const ms=mesa();const p=yo18();const cen=!enMesa();
 const tit=p?p.nombre:cen?'Portal central':(ms?ms.ciudad||ms.nombre:'Mi mesa');
 const sub=p?[LIDER.includes(p.rol)?p.rol:(p.comite||p.rol),ms&&(ms.ciudad||ms.nombre)].filter(Boolean).join(' · '):cen?'Leadership Las Américas · todas las mesas':'Portal de mesa';
 const r=(h,ic,t,s)=>qrow18(`href="#${h}"`,ic,t,s);
 return `<div class="sheet-grip" aria-hidden="true"></div><div class="shh">${meAv18()}<div style="min-width:0"><b>${esc(tit)}</b><span>${esc(sub)}</span></div></div>
 <div class="shs">${cen?'Región':'Mesa'}</div><div class="shg">${r('oradores','oradores','Oradores','Banco de líderes y evaluación')}${r('malla','malla','Malla de oradores','Quién habla en cada evento')}${r('cartelera','cartelera','Cartelera','Eventos publicados y flyers')}${r('mesa','equipo','Equipo y eventos','Personas, cargos y eventos de la mesa')}${r('manual','manual','Manual','Cómo abrir y operar una mesa')}</div>
 <div class="shs">Cuenta</div><div class="shg">${cen?qrow18('data-a="masMesa" type="button"','mesa','Cambiar de mesa',ms?'Ahora: '+(ms.ciudad||ms.nombre):'Elige la mesa que quieres ver','button'):''}${p?qrow18('data-a="noSoyYo" type="button"','yo','No soy '+(p.nombre||'').split(' ')[0],'Elegir otra persona en este celular','button'):''}
 <button type="button" class="qrow" data-a="tema" aria-pressed="${tema18()==='light'}"><span class="qi">${sv18('tema',19)}</span><span class="qt"><b>Tema claro</b><span>${tema18()==='light'?'Activo · blanco y oro':'Apagado · negro y oro'}</span></span><span class="sw-tg${tema18()==='light'?' on':''}" aria-hidden="true"></span></button>
 ${S.demo?'':qrow18('data-a="demo" type="button"','demo','Ver con datos de ejemplo','Mesas de muestra para recorrer el portal','button')}
 ${qrow18('data-a="salirPortal" type="button"','portal',cen?'Cambiar de portal':'Salir del portal',cen?'Volver a la entrada de portales':'Volver a la entrada de portales','button')}</div>
 <p class="shx">Prototipo. En producción cada capitán y delegado entra con su propio login.</p>`}
function abrirMas18(){const s=$('#mas');if(!s)return;$('#masBody').innerHTML=masHTML18();s.classList.add('open');s.setAttribute('aria-hidden','false');document.body.classList.add('sheet-on');$('#masBtn')?.setAttribute('aria-expanded','true');setTimeout(()=>s.querySelector('.qrow')?.focus({preventScroll:true}),60)}
function cerrarMas18(){const s=$('#mas');if(!s||!s.classList.contains('open'))return;s.classList.remove('open');s.setAttribute('aria-hidden','true');document.body.classList.remove('sheet-on');$('#masBtn')?.setAttribute('aria-expanded','false')}
const A18={
 mas:()=>{$('#mas')?.classList.contains('open')?cerrarMas18():abrirMas18()},
 masCerrar:()=>cerrarMas18(),
 masMesa:()=>{cerrarMas18();setTimeout(()=>$('#swBtn').click(),30)},
 tema:()=>{setTema18(tema18()==='light'?'dark':'light');if($('#mas')?.classList.contains('open'))$('#masBody').innerHTML=masHTML18();pie18()}
};
// las acciones del sistema que se lanzan desde la hoja también la cierran
for(const k of ['salirPortal','demo','noSoyYo']){const f=A[k];if(f)A18[k]=el=>{cerrarMas18();return f(el)}}
Object.assign(A,A18);
document.addEventListener('click',ev=>{if(ev.target.closest('#mas a[href^="#"]'))cerrarMas18()});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape')cerrarMas18()});

// ---------- pie de la barra lateral (escritorio): perfil + tema ----------
function pie18(){const f=$('#sfoot');if(!f)return;f.querySelector('.d18')?.remove();const p=yo18();const ms=mesa();
 const box=document.createElement('div');box.className='d18';box.style.cssText='display:grid;gap:8px;order:-1';
 box.innerHTML=temaBtn18()+`<div class="sprof">${p?avatar(p):'<span class="av" style="color:var(--g3)">LA</span>'}<div style="min-width:0"><b>${esc(p?p.nombre:enMesa()?(ms?.ciudad||'Mi mesa'):'Portal central')}</b><span>${esc(p?(LIDER.includes(p.rol)?p.rol:(p.comite||p.rol)):enMesa()?'Portal de mesa':'Leadership Las Américas')}</span></div></div>`;
 f.prepend(box)}

// ---------- organigrama de comités (reemplaza la cuadrícula del semáforo) ----------
semaforoCard=function(ms,nx){
 const sem=COMITES.map(c=>[c,semaforo(nx,c)]);const cuenta=k=>sem.filter(([,s])=>s.k===k).length;
 const cap=capitan(ms.id);const me=yo18();
 const pillK={v:'h',a:'w',r:'v',n:'p',g:'p'};
 const kids=sem.map(([c,s])=>{const gente=S.personas.filter(p=>p.mesaId===ms.id&&p.comite===c);const coord=gente.find(p=>p.rol==='Coordinador de comité');const dls=nx?delsEv(nx,c):[];
  const pct=s.ts.length?Math.round(s.h/s.ts.length*100):0;
  const del=s.k==='n'?`<span class="oc-del">${esc(s.nota||'No participa')}</span>`:nx?`<span class="oc-del">${dls.length?`★ Delegado: <b>${esc(nombres(dls))}</b>`:'<span style="color:var(--warn)">Sin delegado esta vez</span>'}</span>`:'';
  return `<button class="oc-n st-${s.k}" data-a="irCom" data-id="${esc(c)}" aria-label="${esc(c)}: ${esc(s.l)}">${avR(coord,s.k)}<span class="oc-tx"><span class="oc-c">${esc(c)}</span><span class="oc-p${coord?'':' oc-vac'}">${coord?esc(coord.nombre):'Coordinador vacante'}</span></span><span class="pill p-${pillK[s.k]||'p'}">${esc(s.l)}</span>${del}${s.ts.length?`<span class="oc-bw"><span class="oc-bar"><i style="width:${pct}%"></i></span><span class="oc-pct">${s.h} de ${s.ts.length} listas</span></span>`:''}</button>`}).join('');
 const capTxt=cap?esc(cap.nombre):'Capitán sin asignar';
 return `<section class="card occ" style="margin-top:16px"><div class="ch" style="flex-wrap:wrap;gap:10px"><h2>Semáforo de comités</h2><span class="t2 sm">${nx?esc(nx.nombre):'sin evento próximo'}</span><span style="flex:1"></span><span class="smleg"><span><i class="g-v"></i>${cuenta('v')} al día</span><span><i class="g-a"></i>${cuenta('a')} atención</span><span><i class="g-r"></i>${cuenta('r')} atrasados</span></span></div>
 <div class="org"><div class="org-top"><a class="oc-cap" href="#mesa" aria-label="Capitán: ${capTxt}"><span class="oc-badge">Capitán</span>${avR(cap)}<span class="oc-in"><b>${capTxt}</b>${cap&&me&&me.id===cap.id?'<span class="oc-you">Tú</span>':`<span class="t2 sm">${esc(ms.ciudad||ms.nombre)} · Mesa tipo ${esc(ms.tipo)}</span>`}<span class="oc-ev">${sv18('cal',15)}${nx?esc(nx.nombre)+' · '+esc(fdate(nx.fecha)):'Sin evento próximo'}</span><span class="oc-sum"><span class="pill p-h">${cuenta('v')} al día</span>${cuenta('a')?`<span class="pill p-w">${cuenta('a')} atención</span>`:''}${cuenta('r')?`<span class="pill p-v">${cuenta('r')} atrasados</span>`:''}</span></span></a></div><div class="org-stem" aria-hidden="true"></div><div class="org-kids">${kids}</div></div>
 ${nx?`<div class="org-flow"><div class="eb" style="margin-bottom:14px">Flujo del evento</div>${tunelEv(nx)}</div><div style="height:18px"></div>`:''}</section>`};

// ---------- evento: héroe con flyer + acciones rápidas ----------
function evHero18(){const app=$('#app');const e=evento();if(!e||evAjeno(e))return;
 const back=app.firstElementChild;if(!back||back.dataset.a!=='go'||back.dataset.id!=='mesa')return;
 const eb=back.nextElementSibling,row=eb&&eb.nextElementSibling,lug=row&&row.nextElementSibling;const h1=row&&row.querySelector('h1');if(!h1)return;
 const acts=[...row.children].filter(x=>x!==h1);
 const wrap=document.createElement('div');wrap.className='evtop';
 const hero=document.createElement('header');hero.className='evhero';
 hero.innerHTML=`<div class="evh-f">${flyerHTML(e)}</div><div class="evh-m"></div><div class="evh-meta">${e.fecha?`<span>${sv18('cal',15)}${esc(fdate(e.fecha))}</span>`:''}${e.hora?`<span>${sv18('reloj',15)}${esc(e.hora)}</span>`:''}${e.lugar?`<span>${sv18('pin',15)}${esc(e.lugar)}</span>`:''}</div>`;
 back.classList.add('evh-back');back.style.cssText='';const m=hero.querySelector('.evh-m');m.append(back,eb,h1);
 const sub={copiar:'Enlace público del evento',irPagina:publicable(e)?'Así la ve el público':'Aún no es pública: solo vista previa'};
 const qa=document.createElement('section');qa.className='card qa evqa';qa.innerHTML='<div class="ch"><h2>Acciones rápidas</h2></div>';
 for(const a of acts){const n=document.createElement(a.tagName==='A'?'a':'button');for(const at of a.attributes)if(!['class','style'].includes(at.name))n.setAttribute(at.name,at.value);if(n.tagName==='BUTTON')n.type='button';n.className='qrow';
  const k=a.dataset.a||(String(a.getAttribute('href')).includes('wa.me')?'wa':'');const ic=k==='copiar'?'enlace':k==='wa'?'wa':'ver';
  n.innerHTML=`<span class="qi">${sv18(ic,19)}</span><span class="qt"><b>${esc(a.textContent.trim())}</b><span>${esc(sub[k]||(k==='wa'?'Mensaje listo con fecha, lugar y enlace':''))}</span></span>${CHEV}`;qa.append(n)}
 if(aprobadoEv(e)){qa.insertAdjacentHTML('beforeend',qrow18('data-a="evTab" data-id="entradas" type="button"','ticket','Entradas y check-in','Ventas, lista de asistentes y registro en puerta','button')+qrow18(`href="#escaner/${esc(encodeURIComponent(e.id))}"`,'qr','Escáner de la puerta','Abre la cámara para validar boletas'))}
 lug&&lug.remove();row.remove();wrap.append(hero,qa);app.prepend(wrap)}

// ---------- envoltura de render(): estado del shell ----------
const TAB18={yo:'yo',interno:'interno',capitan:'capitan',mesa:'capitan',flujo:'flujo',evento:'flujo',comite:'comite'};
const render17=render;
render=function(){render17();
 const v=view();document.body.dataset.vista=v;cerrarMas18();
 const t=TAB18[v]||'mas';document.querySelectorAll('#tabbar a').forEach(a=>{const on=a.dataset.v===t;a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 $('#masBtn')?.classList.toggle('on',t==='mas');
 const mb=$('#meBtn');if(mb)mb.innerHTML=meAv18();
 if(!document.body.classList.contains('gate')&&!document.body.classList.contains('pub'))pie18();
 if(v==='evento'&&!document.body.classList.contains('pub'))try{evHero18()}catch(err){console.warn('evHero',err)}
};
