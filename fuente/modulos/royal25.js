// ================= royal25 · ROYAL «Resumen continental»: tamaño y alcance de la red (ver app/portales23.md) =================
// Última envoltura de render(): en el portal ROYAL, vista #interno, reemplaza el contenido por el resumen nuevo.
// Todo sale de los datos (S.mesas, S.eventos, S.registros, S.personas, S.oradores) ya mezclados con los de ejemplo
// según el interruptor «Ejemplo» (mix()). Eventos en borrador o cancelados no cuentan como «con evento».
const R25={per:ls.get('la-per25')||'mes',sort:{k:'mesas',d:-1}};
if(!['semana','mes','anio'].includes(R25.per))R25.per='mes';
const PER25={semana:['Esta semana','esta semana'],mes:['Este mes','este mes'],anio:['Este año','este año']};
// rango [desde, hasta] (YYYY-MM-DD, inclusive) del período, a partir de today()
function rango25(per,hoy=today()){const [y,m,d]=hoy.split('-').map(Number);
 if(per==='semana'){const dw=(new Date(y,m-1,d).getDay()+6)%7;const a=addDays(hoy,-dw);return [a,addDays(a,6)]}
 if(per==='anio')return [y+'-01-01',y+'-12-31'];
 const last=new Date(y,m,0).getDate();return [y+'-'+pad(m)+'-01',y+'-'+pad(m)+'-'+pad(last)]}
const ciudad25=m=>((m.ciudad||m.nombre||'').trim().toLowerCase())+'|'+((m.pais||'').trim().toLowerCase());
const pais25=m=>(m.pais||'').trim()||'Sin país';
// cifras de un conjunto de mesas en un período
function stats25(ms,per,pais){const [a,b]=rango25(per);const hoy=today();const ids=new Set(ms.map(m=>m.id));const byId={};ms.forEach(m=>byId[m.id]=m);
 const evs=S.eventos.filter(e=>ids.has(e.mesaId)&&aprobadoEv(e));
 const evP=evs.filter(e=>e.fecha>=a&&e.fecha<=b);const evIds=new Set(evP.map(e=>e.id));
 const mesasEv=new Set(evP.map(e=>e.mesaId));
 const ciud=new Set(ms.map(ciudad25));const ciudEv=new Set(ms.filter(m=>mesasEv.has(m.id)).map(ciudad25));
 const regs=S.registros.filter(r=>ids.has(r.mesaId));
 const regP=regs.filter(r=>{const c=(r.creado||'').slice(0,10);return c>=a&&c<=b});
 const asis=regs.filter(r=>evIds.has(r.eventoId)).reduce((s,r)=>s+bolEntraron(r),0);
 const lid=S.oradores.filter(o=>!pais||(o.pais||'')===pais).length;
 return {a,b,paises:new Set(ms.map(pais25)).size,ciudades:ciud.size,mesas:ms.length,ciudEv:ciudEv.size,eventos:evP.length,
  activas:ms.filter(m=>etapa(m)===4).length,personas:S.personas.filter(p=>ids.has(p.mesaId)&&COMITES.includes(p.comite)).length,equipo:S.personas.filter(p=>ids.has(p.mesaId)).length,lideres:lid,
  prox:evs.filter(e=>e.fecha>=hoy&&e.fecha<=addDays(hoy,30)).length,
  vend:regP.reduce((s,r)=>s+(r.personas||1),0),asis,ing:regP.reduce((s,r)=>s+usdR(r),0),mesasEv}}
const n25=n=>Math.round(n||0).toLocaleString('es-CO');
const usd25=n=>{n=Math.round(n||0);return n>=100000?'US$ '+(Math.round(n/100)/10).toLocaleString('es-CO')+' k':'US$ '+n.toLocaleString('es-CO')};
// mapa: mesas como puntos dorados; con evento en el período = brillante, sin evento = tenue
function mapa25(ms,conEv,lab){const pts=ms.map(m=>{const p=posMesa(m);return p?{m,x:p[0],y:p[1],on:conEv.has(m.id),v:metricas([m.id]).vend}:null}).filter(Boolean);
 let vb='-210 150 1180 760';let sc=1;
 if(pts.length){const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);const pd=S.pais?70:110;const x0=Math.min(...xs)-pd,x1=Math.max(...xs)+pd,y0=Math.min(...ys)-pd,y1=Math.max(...ys)+pd;const w=Math.max(x1-x0,S.pais?560:640),h=Math.max(y1-y0,S.pais?460:520);vb=`${((x0+x1)/2-w/2).toFixed(0)} ${((y0+y1)/2-h/2).toFixed(0)} ${w.toFixed(0)} ${h.toFixed(0)}`;sc=Math.max(.5,Math.min(1,w/1000))}const lbl=[];pts.slice().sort((p,q)=>(q.on-p.on)||(q.v-p.v)).forEach(p=>{if(lbl.length<(S.pais?20:9)&&lbl.every(q=>Math.hypot(q.x-p.x,q.y-p.y)>(S.pais?14:30)))lbl.push(p)});
 const nodes=pts.sort((p,q)=>p.on-q.on).map(p=>{const r=(p.on?8:5.5)*sc;const tip=`${p.m.ciudad||p.m.nombre} · ${p.on?'con evento '+lab:'sin evento '+lab}${p.m.demo?' · ejemplo':''}`;
  return `<g class="nd r25${p.on?' on':' off'}" data-a="irCap" data-id="${esc(p.m.id)}" data-tip="${esc(tip)}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><title>${esc(tip)}</title>${p.on?`<circle class="pu" r="${(r*1.9).toFixed(1)}"/><circle class="gl" r="${(r*2.6).toFixed(1)}"/>`:''}<circle class="co" r="${r.toFixed(1)}"/>${lbl.includes(p)?`<text x="${(r+6*sc).toFixed(1)}" y="${(4*sc).toFixed(1)}" style="font-size:${(13*sc).toFixed(1)}px">${esc(p.m.ciudad||p.m.nombre)}</text>`:''}</g>`}).join('');
 const on=pts.filter(p=>p.on).length;
 return `<section class="uni r25map"><svg viewBox="${vb}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mapa con ${pl(pts.length,'mesa','mesas')}, ${on} con evento ${esc(lab)}"><defs><radialGradient id="ug" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#F3DDA3" stop-opacity=".55"/><stop offset="1" stop-color="#D4AF5F" stop-opacity="0"/></radialGradient><linearGradient id="la" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EFE8D8"/><stop offset="1" stop-color="#E6DCC6"/></linearGradient></defs><g class="stars">${STARS}</g><path class="land" d="${MAPA.d}"/>${nodes}</svg>
 <div class="r25lg"><span><i class="on"></i>Con evento ${esc(lab)} <b>${on}</b></span><span><i class="off"></i>Sin evento <b>${pts.length-on}</b></span></div></section>`}
// tabla «Por país»
const COLS25=[['pais','País'],['ciudades','Ciudades'],['mesas','Mesas'],['ciudEv','Con evento','Con ev.'],['eventos','Eventos','Even.'],['asis','Asistentes','Asist.']];
function porPais25(per){const ps=[...new Set(S.mesas.map(pais25))];
 const rows=ps.map(p=>{const ms=S.mesas.filter(m=>pais25(m)===p);const s=stats25(ms,per,p);return{pais:p,ciudades:s.ciudades,mesas:s.mesas,ciudEv:s.ciudEv,eventos:s.eventos,asis:s.asis}});
 const {k,d}=R25.sort;rows.sort((x,y)=>d*(k==='pais'?x.pais.localeCompare(y.pais,'es'):x[k]-y[k])||x.pais.localeCompare(y.pais,'es'));
 const th=([c,l,sh])=>`<th class="${c==='pais'?'':'num'}"><button type="button" class="r25th${k===c?' on':''}" data-a="r25Sort" data-id="${c}" aria-sort="${k===c?(d<0?'descending':'ascending'):'none'}" aria-label="Ordenar por ${esc(l)}">${sh?`<span class="r25lgL">${esc(l)}</span><span class="r25sh">${esc(sh)}</span>`:esc(l)}${k===c?`<span aria-hidden="true">${d<0?'↓':'↑'}</span>`:''}</button></th>`;
 return `<section class="card r25pp"><div class="ch"><h2>Por país</h2><span class="t2 sm">${esc(PER25[R25.per][1])} · toca un país para filtrar</span>${S.pais?`<span style="flex:1"></span><button type="button" class="s22lk" data-a="pais" data-id="">Ver toda la región</button>`:''}</div>
 <div class="tscroll"><table class="tbl r25t"><thead><tr>${COLS25.map(th).join('')}</tr></thead><tbody>${rows.map(r=>`<tr data-a="pais" data-id="${S.pais===r.pais?'':esc(r.pais)}" tabindex="0" class="${S.pais===r.pais?'sel':''}" aria-selected="${S.pais===r.pais}"><td><b>${esc(r.pais)}</b></td><td class="num">${n25(r.ciudades)}</td><td class="num">${n25(r.mesas)}</td><td class="num">${n25(r.ciudEv)}<span class="t3"> / ${n25(r.ciudades)}</span></td><td class="num">${n25(r.eventos)}</td><td class="num">${n25(r.asis)}</td></tr>`).join('')}</tbody></table></div></section>`}
// «Mesas que necesitan atención»
function atencion25(ms){const hoy=today();const rows=ms.map(x=>({x,sa:salud(x)})).filter(r=>r.sa[0]==='v'||r.sa[0]==='w').sort((a,b)=>(a.sa[0]==='v'?0:1)-(b.sa[0]==='v'?0:1));
 const list=rows.slice(0,6).map(({x,sa})=>{const nx=S.eventos.filter(e=>e.mesaId===x.id&&e.fecha>=hoy&&aprobadoEv(e)).sort((p,q)=>p.fecha<q.fecha?-1:1)[0];
  return `<button type="button" class="s22r tap" data-a="irCap" data-id="${esc(x.id)}"><span class="s22dot k-${sa[0]==='v'?'r':'a'}"><span></span></span><span class="s22rt"><b>${esc(x.ciudad||x.nombre)}</b><span>${esc(sa[1])} · ${esc(pais25(x))} · próximo: ${nx?esc(fdate(nx.fecha)):'—'}</span></span>${CHEV}</button>`}).join('');
 return `<section class="card s22att r25att"><div class="ch"><h2>Mesas que necesitan atención</h2><span class="s22n">${rows.length} de ${ms.length}</span></div><div class="s22list">${list?list+(rows.length>6?`<a class="s22x" href="#mesas">y ${rows.length-6} más en «Mesas»</a>`:''):'<div class="s22empty ok"><b>Todas las mesas al día</b><span>Nada que atender hoy.</span></div>'}</div></section>`}
function tile25(l,v,s,cls=''){return `<div class="r25k ${cls}"><span class="r25l">${esc(l)}</span><b class="r25v">${v}</b>${s?`<span class="r25s">${s}</span>`:''}</div>`}
function renderRoyal25(){const per=R25.per;const lab=PER25[per][1];
 const ms=S.mesas.filter(m=>!S.pais||pais25(m)===S.pais);const st=stats25(ms,per,S.pais);
 const fr=st.a===st.b?fdate(st.a):`${fdate(st.a)} – ${fdate(st.b)}`;
 const seg=`<div class="r25seg" role="group" aria-label="Período">${Object.entries(PER25).map(([k,[l]])=>`<button type="button" data-a="r25Per" data-id="${k}" aria-pressed="${per===k}">${esc(l)}</button>`).join('')}</div>`;
 const nEj=ms.filter(m=>m.demo).length;
 const demo=S.demo&&nEj?`<div class="demo r25demo"><span>Incluye ${pl(nEj,'mesa','mesas')} de ejemplo (dicen «Ejemplo» y no se guardan).</span><button type="button" class="btn s" data-a="demo">Ocultar ejemplos</button></div>`:'';
 const head=`${demo}<div class="eb g">Portal Administrativo ROYAL</div><div class="hrow r25h"><h1>Resumen continental</h1><span style="flex:1"></span><button type="button" class="btn s" id="dm21Btn" data-a="demoSim">Simular un evento</button><button class="btn s" data-a="nuevaMesa">Abrir mesa</button></div>
 <div class="r25bar">${seg}<span class="t2 sm r25fr">${esc(fr)}</span>${S.pais?`<span class="r25f">${esc(S.pais)}<button type="button" data-a="pais" data-id="" aria-label="Quitar filtro de país">✕</button></span>`:'<span class="t3 sm">Toda la región</span>'}</div>`;
 const row1=`<div class="r25g r25g1">${tile25('Países',n25(st.paises),S.pais?esc(S.pais):'en la red')}${tile25('Ciudades',n25(st.ciudades),'con mesa')}${tile25('Mesas',n25(st.mesas),pl(st.activas,'activa','activas'))}${tile25('Ciudades con evento',`${n25(st.ciudEv)}<small> / ${n25(st.ciudades)}</small>`,esc(lab),'gold')}${tile25('Eventos',n25(st.eventos),esc(lab))}${tile25('Personas en comités',n25(st.personas),`${n25(st.lideres)} líderes registrados`)}</div>`;
 const row2=`<div class="r25g r25g2">${tile25('Próximos eventos',n25(st.prox),'próximos 30 días')}${tile25('Entradas vendidas',n25(st.vend),esc(lab))}${tile25('Asistentes',n25(st.asis),'check-in · '+esc(lab))}${tile25('Ingresos',usd25(st.ing),'convertidos a US$ · '+esc(lab))}</div>`;
 const links=[['#mesas','mesa','Todas las mesas','salud, etapa y ventas de cada mesa'],['#flujo','eventos','Eventos','flujo regional de eventos'],['#oradores','oradores','Oradores y niveles','banco de líderes y malla'],['#lugares','pin','Lugares y proveedores','directorio por ciudad'],['#asistente','wa','Asistente y costos','WhatsApp y costos en US$'],['#aprender',P23.IC.aprender||'manual','Aprender','referencias de costos'],['#ajustes',P23.IC.ajustes||'tema','Ajustes','demostración, ejemplos, tema']];
 const lk=`<h2 class="s22q r25q">Ver más</h2><div class="r25links">${links.map(([h,ic,t,s])=>`<a class="r25a" href="${h}"><span class="r25ai">${sv18(ic,18)}</span><span><b>${esc(t)}</b><span>${esc(s)}</span></span>${CHEV}</a>`).join('')}</div>`;
 return `<div class="r25">${head}${row1}${row2}<div class="r25mid">${mapa25(ms,st.mesasEv,lab)}${porPais25(per)}</div>${atencion25(ms)}${lk}</div>`}
Object.assign(A,{
 r25Per:el=>{R25.per=el.dataset.id;ls.set('la-per25',R25.per);render()},
 r25Sort:el=>{const k=el.dataset.id;R25.sort=R25.sort.k===k?{k,d:-R25.sort.d}:{k,d:k==='pais'?1:-1};render()}});
const render25=render;
render=function(){render25();
 try{const b=document.body;if(!S.loaded||!S.mesas.length||b.classList.contains('gate')||b.classList.contains('pub'))return;
  if(tipo23()!=='royal'||enMesa()||view()!=='interno'||location.hash.slice(1).includes('/'))return;
  const app=$('#app');if(!app)return;
  // lo que había (análisis completo, tendencias, WhatsApp) queda a un toque, plegado al final
  const od=app.querySelector(':scope>details.s22more:not([data-lazy])');const old=od?[...od.querySelector('.s22in').children]:[...app.querySelectorAll(':scope>details.s22more')];
  old.forEach(x=>{if(x.classList.contains('demo')||x.classList.contains('dm21-cta'))x.remove()});const keep=old.filter(x=>x.isConnected);
  app.innerHTML=renderRoyal25();
  if(keep.length){const d=document.createElement('details');d.className='s22more r25old';d.innerHTML='<summary><span>Análisis completo</span><span class="s22n">tendencias · todas las mesas · WhatsApp</span></summary><div class="s22in"></div>';d.querySelector('.s22in').append(...keep);app.append(d)}
  b.dataset.vista='interno'}catch(err){console.warn('r25',err)}};
