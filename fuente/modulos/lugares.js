// ===== Sprint 5: Lugares, proveedores, gastos y cierre de caja =====
// Módulo aislado. Colecciones nuevas: lugares, proveedores, gastos, calificaciones, cierres (se agregan en tiempo de
// ejecución, sin editar COLS/D/S). Vistas nuevas: #lugares (directorio compartido) y #aprender (referencias de costos).
// No reemplaza el cuerpo de ninguna función: ENVUELVE (llama a la original y agrega) estas:
//   render, wzBody (paso Lugar y paso Presupuesto), wzLeer (paso Lugar), yoAcciones (Mi día),
//   integrantesCard (tablero de Finanzas y Logística), masHTML18 (hoja «Más»).
// merge_lugares.py además inserta, con conteo exacto: 'lugares','aprender' en view(); renderLugares/renderAprender en el
// despacho de render(); la pestaña «Gastos y caja» y su rama en renderEvento; demoLugares() en el arranque.
// No pinta avisos ni WhatsApp (eso es del módulo de avisos): solo crea registros en la colección avisos.
//
// Reglas del dueño: cada mesa es autónoma con su plata (su Finanzas aprueba, sin firma externa), pero TODO gasto queda
// en la base compartida para aprender. Gastos y cierres de una mesa solo los ve esa mesa y el portal central; las
// demás mesas solo ven promedios. El directorio de lugares y proveedores es de todos; edita quien lo agregó o central.

['lugares','proveedores','gastos','calificaciones','cierres'].forEach(c=>{if(!COLS.includes(c))COLS.push(c);D[c]=D[c]||[];S.R[c]=S.R[c]||[];S[c]=S[c]||[]});

const LG_TIPOS=['Salón','Oficina Gano Excel','Hotel','Auditorio','Centro de convenciones','Virtual'];
const LG_INCL=[['sonido','Sonido'],['pantalla','Pantalla'],['sillas','Sillas'],['parqueadero','Parqueadero']];
const PV_CATS=['Sonido','Refrigerio','Impresos','Transporte','Hotel','Fotografía','Decoración','Otro'];
const PV_UNI=['por evento','por persona','por día','por noche','por trayecto'];
// rubro del presupuesto (Sprint 1) → categorías de proveedor que le sirven
const LG_RUBRO_CAT={sonido:['Sonido'],refrigerio:['Refrigerio'],transporte:['Transporte'],hospedaje:['Hotel'],impresos:['Impresos'],otros:['Fotografía','Decoración','Otro','Sonido','Refrigerio','Impresos','Transporte','Hotel']};
// rubro → comité que normalmente lo gasta (solo para sugerir)
const LG_RUBRO_COM={lugar:'Logística',sonido:'Audiovisuales',refrigerio:'Protocolo',transporte:'Atención al orador',hospedaje:'Atención al orador',impresos:'Comunicaciones',otros:'Logística'};
// PROTOTIPO: tasas fijas de referencia para comparar eventos en monedas distintas (solo en promedios, marcados con ≈)
const LG_TASA={USD:1,PAB:1,COP:4000,PEN:3.75,MXN:18,DOP:60};
const LG_PAIS_MON={colombia:'COP','perú':'PEN',peru:'PEN','méxico':'MXN',mexico:'MXN','república dominicana':'DOP','panamá':'PAB',panama:'PAB',ecuador:'USD'};
const LG={tab:'lugares',q:'',ciudad:null,tipo:'',cap:0,cat:'',ap:{ciudad:null,tipo:'',mon:''},wzOtras:false};

// ---------- utilidades ----------
const lgNorm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
const lgAvg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const lgMed=a=>{if(!a.length)return null;const s=a.slice().sort((x,y)=>x-y);const m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const lgConv=(v,de,a)=>{const x=LG_TASA[de||'USD']||1,y=LG_TASA[a||'USD']||1;return (+v||0)/x*y};
const lgMonEv=e=>e?.moneda||'USD';
const lgMonMesa=ms=>LG_PAIS_MON[lgNorm(ms?.pais)]||'USD';
const lgF=(v,mon,aprox)=>(aprox?'≈ ':'')+monE(v,mon);
const lgUid=mid=>((isDemo(mid)||(!S.db&&S.demo))?'demo-':'')+uid();
const lgPuedeVer=mid=>!enMesa()||mid===S.portal;
const lgPuedeEditar=x=>!enMesa()||x.mesaId===S.portal;
const lgMesaN=mid=>mid==='central'?'Central':(S.mesas.find(m=>m.id===mid)?.ciudad||'otra mesa');
const lgEstrellas=(n,sz='')=>{const r=Math.round((+n||0)*2)/2;let h='';for(let i=1;i<=5;i++)h+=`<i class="${r>=i?'on':r>=i-.5?'half':''}">★</i>`;return `<span class="lg-st${sz?' '+sz:''}" aria-label="${esc(String(r).replace('.',','))} de 5">${h}</span>`};
const lgRat=n=>n==null?'':(Math.round(n*10)/10).toLocaleString('es-CO',{minimumFractionDigits:1});
const lgSvg=d=>`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const LG_IC={lugar:'M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6M9 10h.01M15 10h.01',prov:'M3 7h13v10H3zM16 10h4l1 3v4h-5M7 19.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM18 19.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3z',virtual:'M3 5h18v11H3zM8 20h8M12 16v4',plata:'M12 3v18M17 7.5c0-1.9-2.2-3-5-3s-5 1.1-5 3 2.2 2.6 5 3 5 1.3 5 3.3-2.2 3.2-5 3.2-5-1.2-5-3.2',foto:'M4 7h3l2-3h6l2 3h3v13H4zM12 17a4 4 0 100-8 4 4 0 000 8z',aprender:'M3 9l9-5 9 5-9 5zM7 11v5c3 2 7 2 10 0v-5'};
async function lgShrink(file,max=1000){if(!file)return null;return new Promise(res=>{const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas');const s=Math.min(1,max/Math.max(im.width,im.height));c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.72))};im.onerror=()=>res(null);im.src=r.result};r.onerror=()=>res(null);r.readAsDataURL(file)})}
const lgImg=u=>typeof u==='string'&&u.startsWith('data:image/')?u:'';
// guardar: en datos de ejemplo (o sin base, viendo ejemplos) queda en memoria; si no hay base y no es ejemplo, pide sesión
function lgPut(col,id,o){if(!isDemo(id)&&!isDemo(o.mesaId)&&!S.db){if(!need())return Promise.reject(new Error('sin base'))}return Promise.resolve(put(col,id,o))}
function lgUpd(col,id,o){if(!isDemo(id)&&!S.db){if(!need())return Promise.reject(new Error('sin base'))}return Promise.resolve(upd(col,id,o))}

// ---------- quién soy ----------
const lgYo=mid=>yoMesa(S.mesas.find(m=>m.id===mid));
const lgEsFin=(p,mid)=>!!p&&p.mesaId===mid&&p.comite==='Finanzas';
const lgEsLog=(p,mid)=>!!p&&p.mesaId===mid&&(p.comite==='Logística'||LIDER.includes(p.rol));
function lgNoAprueba(g,p){if(!p)return '';if(!lgEsFin(p,g.mesaId))return 'Solo Finanzas de la mesa aprueba gastos.';if(g.porId&&g.porId===p.id)return 'Tú registraste este gasto: lo aprueba otra persona de Finanzas.';return ''}
const lgPuedeAprobarG=g=>{const p=lgYo(g.mesaId);return !p||!lgNoAprueba(g,p)};

// ---------- cálculos ----------
const lgEv=id=>S.eventos.find(e=>e.id===id);
const lgRegs=e=>S.registros.filter(r=>r.eventoId===e.id&&!r.anulada);
const lgEntraron=r=>typeof bolEntraron==='function'?bolEntraron(r):(r.checkin?(r.personas||1):0);
const lgAsis=e=>lgRegs(e).reduce((a,r)=>a+lgEntraron(r),0);
const lgVend=e=>lgRegs(e).reduce((a,r)=>a+(r.personas||1),0);
const lgGastos=e=>S.gastos.filter(g=>g.eventoId===e.id).sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||'')||(b.creado||'').localeCompare(a.creado||''));
const lgCierre=e=>S.cierres.find(c=>c.eventoId===e.id&&!c.reabierto);
const lgPrecioPer=e=>{if(+e.precio>0)return +e.precio;const ps=(e.entradas||[]).filter(t=>+t.precio>0).map(t=>+t.precio/(t.personas||1));return ps.length?Math.min(...ps):0};
function lgIngresos(e){const o={linea:0,efectivo:0,nequi:0,daviplata:0,total:0,n:0};for(const r of lgRegs(e)){const k=['efectivo','nequi','daviplata'].includes(r.pago)?r.pago:'linea';o[k]+=+r.total||0;o.total+=+r.total||0;o.n++}return o}
function lgCaja(e){const mon=lgMonEv(e);const gs=lgGastos(e);const ap=gs.filter(g=>g.estado==='aprobado');const pe=gs.filter(g=>g.estado==='pendiente');
 const sum=l=>l.reduce((a,g)=>a+lgConv(g.valor,g.moneda||mon,mon),0);const rub={};PRES_ITEMS.forEach(([k])=>rub[k]=0);ap.forEach(g=>{rub[g.rubro]=(rub[g.rubro]||0)+lgConv(g.valor,g.moneda||mon,mon)});
 const ing=lgIngresos(e);const gas=sum(ap);const asis=lgAsis(e);const vend=lgVend(e);const pres=presTotal(e);
 const precio=vend?ing.total/vend:lgPrecioPer(e);const pp=lgPrecioPer(e);
 return{mon,ing,gas,pend:sum(pe),nPend:pe.length,rub,res:ing.total-gas,asis,vend,costoAsis:asis?gas/asis:null,pres,
  eqPlan:pres&&pp?Math.ceil(pres/pp):null,eqReal:gas&&precio?Math.ceil(gas/precio):null,precio}}
function lgCal(tipo,refId){const l=S.calificaciones.filter(c=>c.tipo===tipo&&c.refId===refId&&+c.estrellas>0).sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));return{avg:lgAvg(l.map(c=>+c.estrellas)),n:l.length,l}}
const lgEvHecho=e=>!!e&&e.fecha&&e.fecha<=today()&&e.estado!=='CANCELADO'&&e.estado!=='BORRADOR';
function lgStatsL(v){const mon=v.moneda||'COP';const evs=S.eventos.filter(e=>e.lugarId===v.id&&lgEvHecho(e)).sort((a,b)=>b.fecha.localeCompare(a.fecha));let conv=false;
 const asis=evs.map(lgAsis).filter(n=>n>0);
 const costos=evs.map(e=>{const gs=S.gastos.filter(g=>g.eventoId===e.id&&g.estado==='aprobado'&&g.rubro==='lugar');if(!gs.length)return null;return gs.reduce((a,g)=>{const m=g.moneda||lgMonEv(e);if(m!==mon)conv=true;return a+lgConv(g.valor,m,mon)},0)}).filter(x=>x!=null);
 return{evs,n:evs.length,asis:lgAvg(asis),costo:lgAvg(costos),nCosto:costos.length,conv,mon,cal:lgCal('lugar',v.id)}}
function lgStatsP(p){const mon=p.moneda||'COP';const by={};let conv=false;
 for(const g of S.gastos){if(g.proveedorId!==p.id||g.estado!=='aprobado')continue;const e=lgEv(g.eventoId);const m=g.moneda||lgMonEv(e);if(m!==mon)conv=true;by[g.eventoId]=(by[g.eventoId]||0)+lgConv(g.valor,m,mon)}
 const evs=Object.keys(by).map(lgEv).filter(Boolean).sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));
 return{evs,n:evs.length,costo:lgAvg(Object.values(by)),conv,mon,cal:lgCal('proveedor',p.id)}}
// ciudad donde se hizo el evento: la del lugar del directorio, la guardada en la ficha o la de la mesa
const lgCiudadEv=e=>{const v=S.lugares.find(l=>l.id===e.lugarId);return v?.ciudad||e.lugarCiudad||S.mesas.find(m=>m.id===e.mesaId)?.ciudad||''};
// referencias: solo promedios de gastos APROBADOS de todas las mesas (nunca gastos individuales de otra mesa)
function lgRefs(f){const mon=f.mon||'COP';const evs={};let conv=false;
 for(const g of S.gastos){if(g.estado!=='aprobado')continue;const e=lgEv(g.eventoId);if(!e||e.estado==='CANCELADO')continue;
  if(f.ciudad&&lgNorm(lgCiudadEv(e))!==lgNorm(f.ciudad))continue;if(f.tipo&&e.tipo!==f.tipo)continue;if(f.sin&&e.id===f.sin)continue;
  const m=g.moneda||lgMonEv(e);if(m!==mon)conv=true;const x=evs[e.id]=evs[e.id]||{e,rub:{},tot:0};const v=lgConv(g.valor,m,mon);x.rub[g.rubro]=(x.rub[g.rubro]||0)+v;x.tot+=v}
 const L=Object.values(evs);const rub={};
 for(const [k] of PRES_ITEMS){const a=L.map(x=>x.rub[k]||0).filter(v=>v>0);rub[k]={avg:lgAvg(a),n:a.length}}
 const ca=L.map(x=>{const a=lgAsis(x.e);return a?x.tot/a:null}).filter(v=>v!=null);
 return{n:L.length,L,rub,tot:lgAvg(L.map(x=>x.tot)),costoAsis:lgAvg(ca),nAsis:ca.length,lugar:lgMed(L.map(x=>x.rub.lugar||0).filter(v=>v>0)),conv,mon}}

// ---------- diálogo genérico ----------
function lgDlg(titulo,cuerpo,pie,onSubmit){const d=$('#dlg');const f=$('#dlgForm');d.classList.remove('wzd');S.wz=null;
 f.innerHTML=`<div class="dh"><h2 id="dlgT" style="font-size:20px">${esc(titulo)}</h2></div><div class="dbd lg-dbd">${cuerpo}</div><div class="df">${pie}</div>`;
 f.onsubmit=async ev=>{ev.preventDefault();if(!onSubmit){d.close();return}const b=f.querySelector('[type=submit]');if(b)b.disabled=true;
  try{const r=await onSubmit(f);if(r!==false)d.close()}catch(err){console.warn('lugares',err);if(err&&err.message!=='sin base')toast('No se pudo guardar. Intenta de nuevo.')}if(b)b.disabled=false};
 f.querySelectorAll('[data-close]').forEach(x=>x.onclick=()=>d.close());if(!d.open)d.showModal();const bd=f.querySelector('.dbd');if(bd)bd.scrollTop=0;return f}
const lgPie=(ok,cancel='Cancelar')=>`<button type="button" class="btn gh" data-close>${esc(cancel)}</button>${ok?`<button class="btn pri" type="submit">${esc(ok)}</button>`:''}`;
const lgFld=(id,l,v,t='text',x='')=>`<div class="field"><label for="${id}">${esc(l)}</label><input id="${id}" type="${t}" value="${esc(v??'')}" ${t==='number'?'min="0" step="any" inputmode="decimal"':''} ${x}></div>`;
const lgSel=(id,l,opts,v,x='')=>`<div class="field"><label for="${id}">${esc(l)}</label><select id="${id}" ${x}>${opts.map(o=>{const [k,t]=Array.isArray(o)?o:[o,o];return `<option value="${esc(k)}" ${String(k)===String(v??'')?'selected':''}>${esc(t)}</option>`}).join('')}</select></div>`;
const lgVal=id=>{const el=document.getElementById(id);return el?String(el.value||'').trim():''};
const lgCiudades=()=>[...new Set(S.lugares.map(l=>l.ciudad).concat(S.proveedores.map(p=>p.ciudad)).concat(S.mesas.map(m=>m.ciudad)).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));

// ======================================================================
// DIRECTORIO (#lugares)
// ======================================================================
function lgFiltrar(){const q=lgNorm(LG.q);const ci=LG.ciudad;
 if(LG.tab==='proveedores')return S.proveedores.filter(p=>(!ci||lgNorm(p.ciudad)===lgNorm(ci))&&(!LG.cat||p.categoria===LG.cat)&&(!q||lgNorm([p.nombre,p.categoria,p.ciudad,p.notas,p.contacto].join(' ')).includes(q)))
  .map(p=>({p,s:lgStatsP(p)})).sort((a,b)=>(b.s.cal.avg||0)-(a.s.cal.avg||0)||b.s.n-a.s.n||a.p.nombre.localeCompare(b.p.nombre));
 return S.lugares.filter(v=>(!ci||lgNorm(v.ciudad)===lgNorm(ci))&&(!LG.tipo||v.tipo===LG.tipo)&&(!LG.cap||(+v.capacidad||0)>=LG.cap)&&(!q||lgNorm([v.nombre,v.tipo,v.ciudad,v.direccion,v.piso,v.notas].join(' ')).includes(q)))
  .map(v=>({v,s:lgStatsL(v)})).sort((a,b)=>(b.s.cal.avg||0)-(a.s.cal.avg||0)||b.s.n-a.s.n||a.v.nombre.localeCompare(b.v.nombre))}
function lgItemL({v,s}){const ic=v.tipo==='Virtual'?LG_IC.virtual:LG_IC.lugar;
 return `<button class="lg-it" data-a="lgVer" data-id="${esc(v.id)}"><span class="lg-ic">${lgSvg(ic)}</span><span class="lg-tx"><b>${esc(v.nombre)}</b><span class="t2 xs">${jn(v.tipo,v.ciudad,v.capacidad?num(+v.capacidad)+' personas':'')}</span><span class="lg-m">${s.cal.n?lgEstrellas(s.cal.avg)+`<span>${esc(lgRat(s.cal.avg))} (${s.cal.n})</span>`:'<span class="t3">Sin calificar</span>'}<span>${pl(s.n,'evento','eventos')}</span>${+v.precioRef?`<span>${esc(monE(v.precioRef,v.moneda))}</span>`:v.tipo!=='Virtual'&&v.precioRef!==''&&+v.precioRef===0?'<span>Sin costo</span>':''}</span></span>${CHEV}</button>`}
function lgItemP({p,s}){return `<button class="lg-it" data-a="pvVer" data-id="${esc(p.id)}"><span class="lg-ic">${lgSvg(LG_IC.prov)}</span><span class="lg-tx"><b>${esc(p.nombre)}</b><span class="t2 xs">${jn(p.categoria,p.ciudad)}</span><span class="lg-m">${s.cal.n?lgEstrellas(s.cal.avg)+`<span>${esc(lgRat(s.cal.avg))} (${s.cal.n})</span>`:'<span class="t3">Sin calificar</span>'}<span>${pl(s.n,'evento','eventos')}</span>${+p.precioRef?`<span>${esc(monE(p.precioRef,p.moneda))} ${esc(p.unidad||'')}</span>`:''}</span></span>${CHEV}</button>`}
function lgLista(){const L=lgFiltrar();const pv=LG.tab==='proveedores';
 return L.length?L.map(pv?lgItemP:lgItemL).join(''):emptyBox(pv?'Ningún proveedor coincide':'Ningún lugar coincide','Cambia los filtros o agrégalo: así lo encuentran las demás mesas.','')}
function renderLugares(){const ms=enMesa()?mesa():null;if(LG.ciudad==null)LG.ciudad=ms?.ciudad||'';const pv=LG.tab==='proveedores';const ciu=lgCiudades();
 const tot=pv?S.proveedores.length:S.lugares.length;
 return `${demoBar()}<div class="lgv"><div class="eb g">Directorio compartido · todas las mesas</div><div class="hrow"><h1>Lugares y proveedores</h1><span style="flex:1"></span><button class="btn pri" data-a="${pv?'pvNuevo':'lgNuevo'}">${pv?'Agregar proveedor':'Agregar lugar'}</button></div>
 <div class="t2 sm" style="margin-top:6px">${pv?pl(tot,'proveedor','proveedores'):pl(tot,'lugar','lugares')} con historial y calificación de Logística. Cualquier mesa ve y agrega; edita quien lo agregó o central.</div>
 ${tabs(LG.tab,[['lugares','Lugares'],['proveedores','Proveedores']],'lgTab')}
 <div class="lg-fil"><div class="field lg-q"><label for="lgQ" class="lg-sr">Buscar</label><input id="lgQ" type="search" value="${esc(LG.q)}" placeholder="${pv?'Busca por nombre o categoría':'Busca por nombre, sala o dirección'}" autocomplete="off"></div>
 <div class="lg-fg">${lgSel('lgCiudad','Ciudad',[['','Todas']].concat(ciu),LG.ciudad)}${pv?lgSel('lgCat','Categoría',[['','Todas']].concat(PV_CATS),LG.cat):lgSel('lgTipo','Tipo',[['','Todos']].concat(LG_TIPOS),LG.tipo)+lgSel('lgCap','Capacidad',[['0','Cualquiera'],['50','50 o más'],['100','100 o más'],['200','200 o más'],['400','400 o más']],String(LG.cap))}</div></div>
 <section class="card lg-list" id="lgList">${lgLista()}</section>
 <div class="lg-foot"><a class="qrow" href="#aprender"><span class="qi">${lgSvg(LG_IC.aprender)}</span><span class="qt"><b>Aprender de los eventos</b><span>Cuánto cuesta un evento por ciudad y tipo</span></span>${CHEV}</a></div></div>`}

function lgKpis(items){return `<div class="lg-k">${items.map(([l,v,h])=>`<div><span class="t2 xs">${esc(l)}</span><b>${esc(v)}</b>${h?`<span class="t3 xs">${esc(h)}</span>`:''}</div>`).join('')}</div>`}
function lgResenas(c){return c.n?`<div class="eb" style="margin-top:4px">Calificaciones de Logística</div><div class="lg-rs">${c.l.slice(0,8).map(x=>`<div class="lg-r">${lgEstrellas(x.estrellas,'sm')}<span class="t2 xs">${jn(lgMesaN(x.mesaId),x.fecha?fdate(x.fecha.slice(0,10)):'')}</span>${x.nota?`<div class="sm">${esc(x.nota)}</div>`:''}</div>`).join('')}</div>`:''}
function lgHist(evs,extra){return evs.length?`<div class="eb" style="margin-top:4px">Historial</div><div class="lg-hs">${evs.slice(0,10).map(e=>{const mia=lgPuedeVer(e.mesaId);return `<div class="lg-h"><span class="mn"><b class="sm">${esc(e.nombre||'Evento')}</b><span class="t2 xs" style="display:block">${jn(fdate(e.fecha),'Mesa '+lgMesaN(e.mesaId))}${extra?' · '+esc(extra(e)):''}</span></span>${mia?`<button type="button" class="btn s gh" data-a="lgIrEv" data-id="${esc(e.id)}">Ver</button>`:''}</div>`}).join('')}</div>`:'<div class="t3 sm">Aún no hay eventos realizados aquí.</div>'}
function lgFicha(v){const s=lgStatsL(v);const w=wa(v.whatsapp);const incl=LG_INCL.filter(([k])=>v.incluye?.[k]);const fotos=(v.fotos||[]).map(lgImg).filter(Boolean);
 const body=`<div class="t2 sm" style="margin-top:-8px">${jn(v.tipo,v.ciudad,v.pais)}</div>
 ${fotos.length?`<div class="lg-fotos">${fotos.map(u=>`<img alt="Foto de ${esc(v.nombre)}" src="${esc(u)}">`).join('')}</div>`:''}
 ${lgKpis([['Eventos realizados',num(s.n)],['Asistencia promedio',s.asis!=null?num(Math.round(s.asis))+' personas':'Sin datos'],['Costo promedio',s.costo!=null?lgF(s.costo,s.mon,s.conv):'Sin datos',s.nCosto?pl(s.nCosto,'evento','eventos'):''],['Calificación',s.cal.n?lgRat(s.cal.avg)+' de 5':'Sin calificar',s.cal.n?pl(s.cal.n,'opinión','opiniones'):'']])}
 <div class="fg lg-fg2">${[['Dirección',v.direccion],['Piso o sala',v.piso],['Capacidad',v.capacidad?num(+v.capacidad)+' personas':''],['Precio de referencia',v.precioRef!==''&&v.precioRef!=null?(+v.precioRef?monE(v.precioRef,v.moneda):'Sin costo'):''],['Incluye',incl.map(x=>x[1]).join(', ')],['Contacto',v.contacto],['Agregado por','Mesa '+lgMesaN(v.mesaId)]].map(([k,x])=>`<div><div class="t2 xs">${esc(k)}</div><div>${x?esc(x):'<span class="t3">—</span>'}</div></div>`).join('')}</div>
 ${v.notas?`<div class="lg-nota">${esc(v.notas)}</div>`:''}
 ${w?`<a class="btn lg-wa" target="_blank" rel="noopener" href="${esc(w+'?text='+encodeURIComponent('Hola'+(v.contacto?' '+v.contacto.split(' ')[0]:'')+', le escribimos de Leadership Las Américas por '+v.nombre+'.'))}">${lgSvg('M3 21l1.6-4.7A8.5 8.5 0 1112 20.5a8.4 8.4 0 01-4.3-1.2z')} WhatsApp de ${esc(v.contacto||'contacto')}</a>`:''}
 ${lgResenas(s.cal)}${lgHist(s.evs,e=>{const a=lgAsis(e);return a?a+' llegaron':''})}`;
 lgDlg(v.nombre,body,`<button type="button" class="btn gh" data-close>Cerrar</button>${lgPuedeEditar(v)?`<button type="button" class="btn" data-a="lgEditar" data-id="${esc(v.id)}">Editar</button>`:''}`)}
function pvFicha(p){const s=lgStatsP(p);const w=wa(p.whatsapp);
 const body=`<div class="t2 sm" style="margin-top:-8px">${jn(p.categoria,p.ciudad,p.pais)}</div>
 ${lgKpis([['Eventos atendidos',num(s.n)],['Costo promedio',s.costo!=null?lgF(s.costo,s.mon,s.conv):'Sin datos','por evento'],['Calificación',s.cal.n?lgRat(s.cal.avg)+' de 5':'Sin calificar',s.cal.n?pl(s.cal.n,'opinión','opiniones'):''],['Precio de referencia',+p.precioRef?monE(p.precioRef,p.moneda):'—',p.unidad||'']])}
 <div class="fg lg-fg2">${[['Contacto',p.contacto],['Agregado por','Mesa '+lgMesaN(p.mesaId)]].map(([k,x])=>`<div><div class="t2 xs">${esc(k)}</div><div>${x?esc(x):'<span class="t3">—</span>'}</div></div>`).join('')}</div>
 ${p.notas?`<div class="lg-nota">${esc(p.notas)}</div>`:''}
 ${w?`<a class="btn lg-wa" target="_blank" rel="noopener" href="${esc(w)}">${lgSvg('M3 21l1.6-4.7A8.5 8.5 0 1112 20.5a8.4 8.4 0 01-4.3-1.2z')} WhatsApp de ${esc(p.contacto||'contacto')}</a>`:''}
 ${lgResenas(s.cal)}${lgHist(s.evs)}`;
 lgDlg(p.nombre,body,`<button type="button" class="btn gh" data-close>Cerrar</button>${lgPuedeEditar(p)?`<button type="button" class="btn" data-a="pvEditar" data-id="${esc(p.id)}">Editar</button>`:''}`)}

function lgForm(v,cb){const ms=enMesa()?mesa():null;v=v||{};const nuevo=!v.id;const mon=v.moneda||lgMonMesa(ms)||'COP';
 const body=`${lgFld('lgf_nombre','Nombre del lugar *',v.nombre,'text','required placeholder="Ej: Hotel Dann Carlton"')}
 ${lgSel('lgf_tipo','Tipo *',LG_TIPOS,v.tipo||'Salón')}
 <div class="g2w">${lgFld('lgf_ciudad','Ciudad *',v.ciudad??(ms?.ciudad||''),'text','list="lgCiuL" required')}${lgFld('lgf_pais','País',v.pais??(ms?.pais||'Colombia'))}</div><datalist id="lgCiuL">${lgCiudades().map(c=>`<option value="${esc(c)}">`).join('')}</datalist>
 ${lgFld('lgf_dir','Dirección',v.direccion)}
 <div class="g2w">${lgFld('lgf_piso','Piso o sala',v.piso)}${lgFld('lgf_cap','Capacidad (personas)',v.capacidad||'','number')}</div>
 <div class="g2w">${lgFld('lgf_precio','Precio de referencia',v.precioRef??'','number','placeholder="0 si no cuesta"')}${lgSel('lgf_mon','Moneda',MONEDAS,mon)}</div>
 <div class="field"><span class="lg-lb">Qué incluye</span><div class="lg-chk">${LG_INCL.map(([k,l])=>`<label><input type="checkbox" name="lgf_inc" value="${k}" ${v.incluye?.[k]?'checked':''}><span>${esc(l)}</span></label>`).join('')}</div></div>
 <div class="g2w">${lgFld('lgf_contacto','Contacto (nombre)',v.contacto)}${lgFld('lgf_wa','WhatsApp del contacto',v.whatsapp,'tel','inputmode="tel" placeholder="+57 300 000 0000"')}</div>
 <div class="field"><label for="lgf_fotos">Fotos (opcional, hasta 3)</label><input id="lgf_fotos" type="file" accept="image/*" multiple>${(v.fotos||[]).length?`<div class="hp">Ya tiene ${pl(v.fotos.length,'foto','fotos')}. Si eliges nuevas, se reemplazan.</div>`:''}</div>
 <div class="field"><label for="lgf_notas">Notas</label><textarea id="lgf_notas" class="lg-ta" rows="3" placeholder="Ej: pedir el salón con 2 semanas; el parqueadero se paga aparte">${esc(v.notas||'')}</textarea></div>`;
 lgDlg(nuevo?'Agregar lugar':'Editar lugar',body,lgPie(nuevo?'Agregar al directorio':'Guardar'),async f=>{
  const o={nombre:lgVal('lgf_nombre'),tipo:lgVal('lgf_tipo'),ciudad:lgVal('lgf_ciudad'),pais:lgVal('lgf_pais'),direccion:lgVal('lgf_dir'),piso:lgVal('lgf_piso'),capacidad:+lgVal('lgf_cap')||0,precioRef:lgVal('lgf_precio')===''?'':+lgVal('lgf_precio')||0,moneda:lgVal('lgf_mon')||'COP',contacto:lgVal('lgf_contacto'),whatsapp:lgVal('lgf_wa'),notas:lgVal('lgf_notas'),incluye:{}};
  LG_INCL.forEach(([k])=>o.incluye[k]=!!f.querySelector(`input[name=lgf_inc][value=${k}]:checked`));
  if(!o.nombre||!o.ciudad&&o.tipo!=='Virtual'){toast('Escribe el nombre y la ciudad.');return false}
  const dup=nuevo&&S.lugares.find(x=>lgNorm(x.nombre)===lgNorm(o.nombre)&&lgNorm(x.ciudad)===lgNorm(o.ciudad));if(dup){toast('Ese lugar ya está en el directorio.');return false}
  const fs=[...($('#lgf_fotos')?.files||[])].slice(0,3);o.fotos=fs.length?(await Promise.all(fs.map(x=>lgShrink(x,800)))).filter(Boolean):(v.fotos||[]);
  const mid=nuevo?(enMesa()?S.portal:'central'):v.mesaId;o.mesaId=mid;o.creado=v.creado||new Date().toISOString();o.actualizado=new Date().toISOString();
  const id=nuevo?lgUid(mid):v.id;const x=Object.assign({},v,o);delete x.id;await lgPut('lugares',id,x);toast(nuevo?'Lugar agregado al directorio':'Lugar actualizado');if(cb)setTimeout(()=>cb(id),0)})}
function pvForm(p,cb){const ms=enMesa()?mesa():null;p=p||{};const nuevo=!p.id;
 const body=`${lgFld('pvf_nombre','Nombre del proveedor *',p.nombre,'text','required')}
 ${lgSel('pvf_cat','Categoría *',PV_CATS,p.categoria||'Sonido')}
 <div class="g2w">${lgFld('pvf_ciudad','Ciudad *',p.ciudad??(ms?.ciudad||''),'text','list="lgCiuL2" required')}${lgFld('pvf_pais','País',p.pais??(ms?.pais||'Colombia'))}</div><datalist id="lgCiuL2">${lgCiudades().map(c=>`<option value="${esc(c)}">`).join('')}</datalist>
 <div class="g2w">${lgFld('pvf_contacto','Contacto (nombre)',p.contacto)}${lgFld('pvf_wa','WhatsApp',p.whatsapp,'tel','inputmode="tel" placeholder="+57 300 000 0000"')}</div>
 <div class="g2w">${lgFld('pvf_precio','Precio de referencia',p.precioRef??'','number')}${lgSel('pvf_uni','Unidad',PV_UNI,p.unidad||'por evento')}</div>
 ${lgSel('pvf_mon','Moneda',MONEDAS,p.moneda||lgMonMesa(ms)||'COP')}
 <div class="field"><label for="pvf_notas">Notas</label><textarea id="pvf_notas" class="lg-ta" rows="3">${esc(p.notas||'')}</textarea></div>`;
 lgDlg(nuevo?'Agregar proveedor':'Editar proveedor',body,lgPie(nuevo?'Agregar al directorio':'Guardar'),async()=>{
  const o={nombre:lgVal('pvf_nombre'),categoria:lgVal('pvf_cat'),ciudad:lgVal('pvf_ciudad'),pais:lgVal('pvf_pais'),contacto:lgVal('pvf_contacto'),whatsapp:lgVal('pvf_wa'),precioRef:+lgVal('pvf_precio')||0,unidad:lgVal('pvf_uni'),moneda:lgVal('pvf_mon')||'COP',notas:lgVal('pvf_notas')};
  if(!o.nombre||!o.ciudad){toast('Escribe el nombre y la ciudad.');return false}
  const dup=nuevo&&S.proveedores.find(x=>lgNorm(x.nombre)===lgNorm(o.nombre)&&lgNorm(x.ciudad)===lgNorm(o.ciudad));if(dup){toast('Ese proveedor ya está en el directorio.');return false}
  const mid=nuevo?(enMesa()?S.portal:'central'):p.mesaId;o.mesaId=mid;o.creado=p.creado||new Date().toISOString();o.actualizado=new Date().toISOString();
  const id=nuevo?lgUid(mid):p.id;const x=Object.assign({},p,o);delete x.id;await lgPut('proveedores',id,x);toast(nuevo?'Proveedor agregado al directorio':'Proveedor actualizado');if(cb)setTimeout(()=>cb(id),0)})}

// ======================================================================
// FICHA DEL EVENTO · paso «Lugar» (elegir del directorio o agregar) y paso «Presupuesto» (referencias)
// ======================================================================
function lgWzCiudad(e){return S.mesas.find(m=>m.id===e.mesaId)?.ciudad||''}
function lgWzPicker(e){const vir=e.formato==='Virtual';const ciu=lgWzCiudad(e);const sel=S.lugares.find(l=>l.id===e.lugarId);
 let L=S.lugares.filter(v=>vir?v.tipo==='Virtual':v.tipo!=='Virtual');const enCiu=L.filter(v=>lgNorm(v.ciudad)===lgNorm(ciu));
 if(!vir&&!LG.wzOtras)L=enCiu;
 L=L.map(v=>({v,s:lgStatsL(v)})).sort((a,b)=>(a.v.id===e.lugarId?-1:b.v.id===e.lugarId?1:0)||(b.s.cal.avg||0)-(a.s.cal.avg||0)||b.s.n-a.s.n).slice(0,8);
 const it=({v,s})=>{const on=v.id===e.lugarId;return `<button type="button" class="lg-pk${on?' on':''}" data-a="lgWzPick" data-id="${esc(v.id)}" aria-pressed="${on}"><span class="lg-tx"><b>${esc(v.nombre)}</b><span class="t2 xs">${jn(v.tipo,vir?'':v.ciudad,v.piso,v.capacidad?num(+v.capacidad)+' personas':'')}</span><span class="lg-m">${s.cal.n?lgEstrellas(s.cal.avg)+`<span>${esc(lgRat(s.cal.avg))}</span>`:''}<span>${pl(s.n,'evento','eventos')}</span>${+v.precioRef?`<span>${esc(monE(v.precioRef,v.moneda))}</span>`:''}</span></span>${on?'<span class="pill p-h">Elegido</span>':''}</button>`};
 const nOtras=S.lugares.filter(v=>v.tipo!=='Virtual').length-enCiu.length;
 return `<div class="lg-wz"><div class="lg-wzh"><span class="eb g">Del directorio${vir?' · virtual':ciu?' · '+esc(ciu):''}</span>${sel?`<button type="button" class="btn s gh" data-a="lgWzQuitar">Quitar</button>`:''}</div>
 ${L.length?`<div class="lg-pks">${L.map(it).join('')}</div>`:`<div class="t2 sm">${vir?'Aún no hay plataformas en el directorio.':'Aún no hay lugares de '+esc(ciu||'esta ciudad')+' en el directorio.'}</div>`}
 ${!vir&&nOtras>0?`<button type="button" class="btn s gh lg-more" data-a="lgWzOtras">${LG.wzOtras?'Solo '+esc(ciu||'mi ciudad'):'Ver lugares de otras ciudades ('+nOtras+')'}</button>`:''}
 ${sel&&!vir&&lgNorm(sel.ciudad)!==lgNorm(ciu)?`<div class="wwarn">Este lugar está en ${esc(sel.ciudad)} y la mesa es de ${esc(ciu)}. El flyer lo va a advertir.</div>`:''}
 <details class="lg-add"${S.wz?.lgAdd?' open':''}><summary>¿No está? Agrégalo al directorio</summary><div class="lg-addb">
 ${lgFld('lgw_nombre','Nombre del lugar',sel?'':(e.lugar||''))}${lgSel('lgw_tipo','Tipo',LG_TIPOS,vir?'Virtual':'Salón')}
 <div class="g2w">${lgFld('lgw_ciudad','Ciudad',vir?'':ciu,'text','list="lgCiuW"')}${lgFld('lgw_cap','Capacidad',e.capacidad||'','number')}</div><datalist id="lgCiuW">${lgCiudades().map(c=>`<option value="${esc(c)}">`).join('')}</datalist>
 ${vir?'':lgFld('lgw_dir','Dirección',sel?'':e.direccion||'')}${vir?'':lgFld('lgw_piso','Piso o sala',sel?'':e.piso||'')}
 <div class="g2w">${lgFld('lgw_precio','Precio de referencia',(e.presupuesto?.items?.lugar)||'','number')}${lgFld('lgw_wa','WhatsApp del contacto','','tel','inputmode="tel"')}</div>
 <button type="button" class="btn pri" data-a="lgWzNuevo" style="width:100%">Guardar en el directorio y usarlo</button></div></details></div>`}
function lgUsarLugar(e,v){e.lugarId=v.id;e.lugar=v.nombre;e.lugarCiudad=v.ciudad||'';if(v.tipo!=='Virtual'){e.direccion=v.direccion||'';e.piso=v.piso||'';if(+v.capacidad)e.capacidad=+v.capacidad}}
function lgHint(e,k){if(!e.tipo)return '';const ciu=lgCiudadEv(e);if(!ciu)return '';const mon=e.moneda||'COP';const rl=(PRES_ITEMS.find(x=>x[0]===k)||[])[1]||k;
 let r=lgRefs({ciudad:ciu,tipo:e.tipo,mon,sin:S.wz?.id});let quien='un '+(CATALOGO[e.tipo]?.n||'evento');
 if(!r.rub[k].n){r=lgRefs({ciudad:ciu,mon,sin:S.wz?.id});quien='un evento'}if(!r.rub[k].n)return '';
 const v=Math.round(r.rub[k].avg/1000)*1000||Math.round(r.rub[k].avg);
 return `<div class="lg-hint"><span>En ${esc(ciu)} ${esc(quien)} cuesta en promedio <b>${esc(lgF(v,mon,r.conv))}</b> en ${esc(rl.toLowerCase())} (${pl(r.rub[k].n,'evento','eventos')}).</span><button type="button" class="btn s" data-a="lgUsarRef" data-k="${esc(k)}" data-v="${v}" aria-label="Usar ${esc(lgF(v,mon))} en ${esc(rl)}">Usar</button></div>`}
const wzBody16=wzBody;
wzBody=function(e,p){let h=wzBody16(e,p);
 if(p===4){h=h.replace(/<div class="t3 xs">Pronto podrás elegir el lugar de un directorio de salones\.<\/div>/,'');return lgWzPicker(e)+h}
 if(p===8){for(const [k] of PRES_ITEMS){const i=h.indexOf(`id="wp_${k}"`);if(i<0)continue;const j=h.indexOf('</label>',i);if(j<0)continue;const hint=lgHint(e,k);if(hint)h=h.slice(0,j+8)+hint+h.slice(j+8)}
  const ciu=lgCiudadEv(e);const r=e.tipo&&ciu?lgRefs({ciudad:ciu,tipo:e.tipo,mon:e.moneda||'COP',sin:S.wz?.id}):null;
  if(r&&r.n)h=`<div class="lg-hint top"><span>${esc(CATALOGO[e.tipo]?.n||'Evento')} en ${esc(ciu)}: en promedio <b>${esc(lgF(r.tot,r.mon,r.conv))}</b> en total${r.costoAsis?' · '+esc(lgF(r.costoAsis,r.mon,r.conv))+' por asistente':''} (${pl(r.n,'evento','eventos')}). <a href="#aprender" data-a="lgAprenderDe" data-c="${esc(ciu)}" data-t="${esc(e.tipo)}">Ver referencias</a></span></div>`+h}
 return h};
const wzLeer16=wzLeer;
wzLeer=function(){wzLeer16();const W=S.wz;if(!W||W.p!==4)return;const e=W.e;if(!e.lugarId)return;const v=S.lugares.find(l=>l.id===e.lugarId);
 if(!v||lgNorm(e.lugar)!==lgNorm(v.nombre)){e.lugarId='';e.lugarCiudad=''}else e.lugarCiudad=v.ciudad||''};

// ======================================================================
// GASTOS, CIERRE DE CAJA Y CALIFICACIÓN (pestaña «Gastos y caja» del evento)
// ======================================================================
const lgRubroL=k=>(PRES_ITEMS.find(x=>x[0]===k)||[k,k])[1];
const lgRefNombre=g=>g.lugarId?(S.lugares.find(l=>l.id===g.lugarId)?.nombre||'Lugar'):g.proveedorId?(S.proveedores.find(p=>p.id===g.proveedorId)?.nombre||'Proveedor'):(g.proveedorNombre||'');
const lgEstG={pendiente:['w','Por aprobar'],aprobado:['h','Aprobado'],rechazado:['v','Devuelto']};
function lgGastoRow(g,e,cerr){const [k,l]=lgEstG[g.estado]||lgEstG.pendiente;const foto=lgImg(g.comprobante);const pa=g.estado==='pendiente'&&!cerr&&lgPuedeAprobarG(g);
 return `<div class="lg-g"><button type="button" class="lg-gb" data-a="lgGastoVer" data-id="${esc(g.id)}"><span class="lg-gi">${foto?`<img alt="" src="${esc(foto)}">`:lgSvg(LG_IC.plata)}</span><span class="mn"><b>${esc(lgRubroL(g.rubro))}${lgRefNombre(g)?' · '+esc(lgRefNombre(g)):''}</b><span class="t2 xs" style="display:block">${jn(fdate(g.fecha),g.porNombre,g.comite)}</span></span><span class="lg-gv"><b>${esc(monE(g.valor,g.moneda||lgMonEv(e)))}</b><span class="pill p-${k}">${esc(l)}</span></span></button>${pa?`<div class="lg-ga"><button type="button" class="btn s" data-a="lgGastoDev" data-id="${esc(g.id)}">Devolver</button><button type="button" class="btn pri s" data-a="lgGastoOk" data-id="${esc(g.id)}">Aprobar</button></div>`:''}</div>`}
function lgPvsR(e,c){const it=e.presupuesto?.items||{};const rows=PRES_ITEMS.filter(([k])=>+it[k]||c.rub[k]);
 if(!rows.length)return '<div class="t3 sm">Sin presupuesto ni gastos todavía.</div>';
 return `<div class="lg-pr">${rows.map(([k,l])=>{const p=+it[k]||0,r=c.rub[k]||0;const pc=p?Math.round(r/p*100):null;const cls=!p?'w':r>p*1.05?'v':r>=p*.6?'h':'p';
  return `<div class="lg-pri"><div class="lg-prh"><span>${esc(l)}</span><b>${esc(monE(r,c.mon))}</b></div><div class="lg-bar ${cls}"><i style="width:${p?Math.min(100,r/p*100):r?100:0}%"></i></div><div class="t2 xs lg-prf"><span>Presupuesto ${esc(p?monE(p,c.mon):'—')}</span><span>${!p?'No estaba en el presupuesto':pc>105?'Se pasó '+esc(monE(r-p,c.mon)):pc+'% usado'}</span></div></div>`}).join('')}
 <div class="lg-prt"><span>Total</span><b>${esc(monE(c.gas,c.mon))}</b><span class="t2 xs">de ${esc(monE(c.pres,c.mon))} presupuestados</span></div></div>`}
function lgCierreHTML(e,c,ci){const fz=ci||null;const v=fz?{ing:fz.ingresos,gas:fz.gastos,res:fz.resultado,asis:fz.asistentes,vend:fz.vendidas,costoAsis:fz.costoAsistente,eqPlan:fz.eqPlan,eqReal:fz.eqReal,mon:fz.moneda}:{ing:c.ing,gas:c.gas,res:c.res,asis:c.asis,vend:c.vend,costoAsis:c.costoAsis,eqPlan:c.eqPlan,eqReal:c.eqReal,mon:c.mon};
 const m=x=>monE(x,v.mon);const ln=(l,x,cls='')=>`<div class="lg-cl ${cls}"><span>${l}</span><b>${esc(x)}</b></div>`;
 const eqTxt=v.eqPlan!=null||v.eqReal!=null?`<div class="lg-eq"><div><span class="t2 xs">Equilibrio planeado</span><b>${v.eqPlan!=null?esc(pl(v.eqPlan,'persona','personas')):'—'}</b><span class="t3 xs">con el presupuesto</span></div><div><span class="t2 xs">Equilibrio real</span><b>${v.eqReal!=null?esc(pl(v.eqReal,'persona','personas')):'—'}</b><span class="t3 xs">con los gastos aprobados</span></div><div><span class="t2 xs">Con entrada</span><b>${esc(pl(v.vend,'persona','personas'))}</b><span class="t3 xs">${v.eqReal!=null?(v.vend>=v.eqReal?'cubrió los gastos':'faltaron '+(v.eqReal-v.vend)):''}</span></div></div>`:'';
 return `<div class="lg-cj">${ln('Boletería en línea',m(v.ing.linea))}${v.ing.efectivo?ln('Efectivo en puerta',m(v.ing.efectivo)):''}${v.ing.nequi?ln('Nequi',m(v.ing.nequi)):''}${v.ing.daviplata?ln('Daviplata',m(v.ing.daviplata)):''}${ln('Ingresos',m(v.ing.total),'sub')}${ln('Gastos aprobados','− '+m(v.gas))}${ln('Resultado',(v.res<0?'− ':'')+m(Math.abs(v.res)),'tot '+(v.res<0?'neg':'pos'))}</div>
 <div class="lg-k2">${[['Asistentes (check-in)',num(v.asis)],['Costo por asistente',v.costoAsis!=null?m(v.costoAsis):'Sin datos']].map(([l,x])=>`<div><span class="t2 xs">${esc(l)}</span><b>${esc(x)}</b></div>`).join('')}</div>${eqTxt}<div class="t3 xs" style="margin-top:8px">Ingresos sin boletas anuladas. Los gastos por aprobar no entran.</div>`}
function lgRateCard(e){if(e.fecha>today())return '';const yaL=e.lugarId?S.calificaciones.find(c=>c.eventoId===e.id&&c.tipo==='lugar'):null;const pvs=lgPvsEv(e);const yaP=pvs.filter(p=>S.calificaciones.some(c=>c.eventoId===e.id&&c.refId===p.id));
 if(!e.lugarId&&!pvs.length)return card('Calificar lugar y proveedores','Logística','<div class="t3 sm">Este evento no tiene lugar del directorio ni proveedores registrados en sus gastos.</div>');
 const hecho=(!e.lugarId||yaL)&&yaP.length===pvs.length;const v=S.lugares.find(l=>l.id===e.lugarId);
 const items=(v?[[v.nombre,'lugar',yaL]]:[]).concat(pvs.map(p=>[p.nombre,p.categoria,S.calificaciones.find(c=>c.eventoId===e.id&&c.refId===p.id)]));
 return card('Calificar lugar y proveedores','Logística',`<div class="lg-rl">${items.map(([n,t,c])=>`<div class="lg-rli"><span class="mn"><b class="sm">${esc(n)}</b><span class="t2 xs" style="display:block">${esc(t)}${c?' · '+esc(c.porNombre||''):''}</span></span>${c?lgEstrellas(c.estrellas,'sm'):'<span class="pill p-w">Sin calificar</span>'}</div>`).join('')}</div><button type="button" class="btn ${hecho?'':'pri'} lg-full" data-a="lgCalificar" data-id="${esc(e.id)}">${hecho?'Cambiar calificación':'Calificar ahora'}</button><div class="t3 xs" style="margin-top:8px">La calificación alimenta el directorio que ven todas las mesas.</div>`)}
function lgPvsEv(e){const ids=[...new Set(S.gastos.filter(g=>g.eventoId===e.id&&g.proveedorId&&g.estado!=='rechazado').map(g=>g.proveedorId))];return ids.map(id=>S.proveedores.find(p=>p.id===id)).filter(Boolean)}
function cajaTab(e){if(!lgPuedeVer(e.mesaId))return emptyBox('Solo para la mesa','Los gastos y la caja de un evento los ve su mesa y el portal central.','');
 const c=lgCaja(e);const ci=lgCierre(e);const gs=lgGastos(e);const pas=e.fecha<=today();const fin=comitesEv(e).includes('Finanzas');
 const kp4=`<div class="kpis lg-kp">${kp('Resultado',(c.res<0?'− ':'')+monE(Math.abs(c.res),c.mon),hx(ci?'caja cerrada':'ingresos − gastos aprobados'),1)}${kp('Ingresos',monE(c.ing.total,c.mon),hx(pl(c.ing.n,'compra','compras')))}${kp('Gastos aprobados',monE(c.gas,c.mon),hx(c.pres?Math.round(c.gas/c.pres*100)+'% del presupuesto':'sin presupuesto'))}${kp('Por aprobar',monE(c.pend,c.mon),hx(pl(c.nPend,'gasto','gastos')))}${kp('Costo por asistente',c.costoAsis!=null?monE(c.costoAsis,c.mon):'Sin datos',hx(pl(c.asis,'asistente','asistentes')))}</div>`;
 const lista=`<section class="card" style="margin-top:16px"><div class="ch"><h2>Gastos</h2><span class="t2 sm">${pl(gs.length,'registro','registros')}</span><span style="flex:1"></span>${ci?'':`<button class="btn pri s" data-a="lgGastoNuevo" data-id="${esc(e.id)}">Registrar gasto</button>`}</div>${gs.length?`<div class="lg-gl">${gs.map(g=>lgGastoRow(g,e,!!ci)).join('')}</div>`:emptyBox('Sin gastos registrados','El comité que paga algo lo registra aquí con la foto del comprobante. Finanzas de la mesa lo aprueba.','')}<p class="t3 xs" style="padding:0 20px 14px;margin:0">Cada gasto queda en la base compartida para aprender cuánto cuesta un evento. Las otras mesas solo ven promedios.</p></section>`;
 const yo0=lgYo(e.mesaId);const puedeCerrar=!yo0||lgEsFin(yo0,e.mesaId);
 const cierre=`<section class="card" style="margin-top:16px"><div class="ch"><h2>Cierre de caja</h2>${ci?'<span class="pill p-h">Cerrada</span>':pas?'<span class="pill p-w">Pendiente</span>':'<span class="pill p-p">Después del evento</span>'}</div><div class="cpad">${lgCierreHTML(e,c,ci)}
 ${ci?`<div class="wok" style="margin-top:12px">Caja cerrada por <b>${esc(ci.por)}</b> (Finanzas) ${esc(hace(ci.cuando))}. Los números quedaron congelados.</div>${Math.round(ci.resultado)!==Math.round(c.res)?`<div class="t3 xs" style="margin-top:6px">Con los datos de hoy el resultado sería ${esc(monE(c.res,c.mon))}.</div>`:''}${puedeCerrar?`<button type="button" class="btn s gh lg-full" style="margin-top:8px" data-a="lgReabrir" data-id="${esc(e.id)}">Reabrir caja</button>`:''}`
  :pas?`${c.nPend?`<div class="wwarn" style="margin-top:12px">Hay ${pl(c.nPend,'gasto por aprobar','gastos por aprobar')}: apruébalos o devuélvelos antes de cerrar.</div>`:''}${puedeCerrar?`<button type="button" class="btn pri lg-full" style="margin-top:12px" data-a="lgCerrar" data-id="${esc(e.id)}" ${c.nPend?'disabled':''}>Cerrar caja</button>`:`<div class="t3 xs" style="margin-top:10px">La cierra Finanzas de la mesa.</div>`}${fin?'':'<div class="t3 xs" style="margin-top:6px">Este evento no tiene comité de Finanzas en la ficha.</div>'}`
  :'<div class="t2 sm" style="margin-top:12px">La caja se cierra después del evento. Mientras tanto ves cómo van los números.</div>'}</div></section>`;
 return `${kp4}<div class="grid g2 lg-g2">${card('Presupuesto vs real','por rubro · '+c.mon,lgPvsR(e,c))}<div class="grid" style="align-content:start">${pas?lgRateCard(e):''}${cierre.replace('style="margin-top:16px"','')}</div></div>${lista}`}

// formulario rápido de gasto (celular primero)
function lgGastoForm(e,p,g){g=g||{};const mon=lgMonEv(e);const rub=g.rubro||(p&&Object.entries(LG_RUBRO_COM).find(([,c])=>c===p.comite)?.[0])||'lugar';const ciu=lgCiudadEv(e);
 const opts=k=>{if(k==='lugar'){const L=S.lugares.filter(v=>v.tipo!=='Virtual'&&(lgNorm(v.ciudad)===lgNorm(ciu)||v.id===e.lugarId));return [['','Sin lugar del directorio']].concat(L.map(v=>['l:'+v.id,v.nombre+(v.id===e.lugarId?' (lugar del evento)':'')]))}
  const cats=LG_RUBRO_CAT[k]||PV_CATS;const P=S.proveedores.filter(x=>cats.includes(x.categoria)).sort((a,b)=>(lgNorm(b.ciudad)===lgNorm(ciu))-(lgNorm(a.ciudad)===lgNorm(ciu))||a.nombre.localeCompare(b.nombre));return [['','Sin proveedor del directorio']].concat(P.map(x=>['p:'+x.id,x.nombre+' · '+x.ciudad]))};
 const cur=g.lugarId?'l:'+g.lugarId:g.proveedorId?'p:'+g.proveedorId:(rub==='lugar'&&e.lugarId?'l:'+e.lugarId:'');
 const body=`<div class="t2 sm" style="margin-top:-8px">${esc(e.nombre)} · ${esc(fdate(e.fecha))}</div>
 <div class="field"><span class="lg-lb">Rubro</span><div class="lg-rub">${PRES_ITEMS.map(([k,l])=>`<label><input type="radio" name="lgg_rub" value="${k}" ${k===rub?'checked':''}><span>${esc(l)}</span></label>`).join('')}</div></div>
 <div class="field"><label for="lgg_val">Valor (${esc(mon)}) *</label><input id="lgg_val" class="lg-big" type="number" min="0" step="any" inputmode="decimal" required value="${esc(g.valor??'')}" placeholder="0"></div>
 <div id="lggRef">${lgSel('lgg_ref',rub==='lugar'?'Lugar':'Proveedor',opts(rub),cur)}</div>
 <div class="field" id="lggOtro"><label for="lgg_otro">Si no está en el directorio, ¿a quién se le pagó?</label><input id="lgg_otro" value="${esc(g.proveedorNombre||'')}" placeholder="Nombre del proveedor"><div class="hp">Para agregarlo con contacto y precio, usa Lugares y proveedores.</div></div>
 <div class="g2w">${lgFld('lgg_fecha','Fecha del pago',g.fecha||today(),'date')}${lgSel('lgg_com','Comité que pagó',COMITES.concat(['Capitán']),g.comite||(p?(LIDER.includes(p.rol)?'Capitán':p.comite):'')||LG_RUBRO_COM[rub])}</div>
 ${lgFld('lgg_desc','Detalle (opcional)',g.descripcion,'text','placeholder="Ej: anticipo del 50%"')}
 <label class="lg-foto" for="lgg_foto"><span class="lg-gi" id="lggPrev">${lgImg(g.comprobante)?`<img alt="" src="${esc(g.comprobante)}">`:lgSvg(LG_IC.foto)}</span><span><b>Foto del comprobante</b><span class="t2 xs" style="display:block">Factura, recibo o pantallazo de la transferencia.</span></span><input id="lgg_foto" type="file" accept="image/*" capture="environment"></label>
 <div class="t3 xs">Lo registra ${esc(p?.nombre||'')}. Finanzas de la mesa lo aprueba.</div>`;
 const f=lgDlg(g.id?'Corregir gasto':'Registrar gasto',body,lgPie(g.id?'Guardar':'Registrar gasto'),async()=>{
  const rb=f.querySelector('input[name=lgg_rub]:checked')?.value||'otros';const val=+lgVal('lgg_val');if(!(val>0)){toast('Escribe el valor del gasto.');$('#lgg_val')?.focus();return false}
  const ref=lgVal('lgg_ref');const file=$('#lgg_foto')?.files?.[0];const foto=file?await lgShrink(file,1000):(g.comprobante||'');
  const o={eventoId:e.id,mesaId:e.mesaId,rubro:rb,lugarId:ref.startsWith('l:')?ref.slice(2):'',proveedorId:ref.startsWith('p:')?ref.slice(2):'',proveedorNombre:ref?'':lgVal('lgg_otro'),valor:val,moneda:mon,fecha:lgVal('lgg_fecha')||today(),comite:lgVal('lgg_com'),descripcion:lgVal('lgg_desc'),comprobante:foto||'',
   porId:g.porId||p?.id||'',porNombre:g.porNombre||p?.nombre||'',creado:g.creado||new Date().toISOString(),estado:'pendiente',aprobado:null};
  const id=g.id||(isDemo(e.mesaId)?'demo-':'')+uid();const x=Object.assign({},o);await lgPut('gastos',id,x);
  if(!g.id){const a=destAviso(e,'Finanzas');await lgPut('avisos',(isDemo(e.mesaId)?'demo-':'')+uid(),Object.assign({eventoId:e.id,mesaId:e.mesaId,comite:'Finanzas',tipo:'gasto',gastoId:id,texto:`Nuevo gasto por aprobar en «${e.nombre}»: ${lgRubroL(rb)} ${monE(val,mon)}${o.proveedorNombre||lgRefNombre(o)?' ('+(o.proveedorNombre||lgRefNombre(o))+')':''}, registrado por ${o.porNombre||'la mesa'}. Revísalo en la plataforma para aprobarlo o devolverlo.`,creado:new Date().toISOString()},a)).catch(()=>{})}
  toast(g.id?'Gasto corregido: vuelve a Finanzas':'Gasto registrado. Finanzas lo aprueba.')});
 const sync=()=>{const k=f.querySelector('input[name=lgg_rub]:checked')?.value||'otros';const box=$('#lggRef');if(box){box.innerHTML=lgSel('lgg_ref',k==='lugar'?'Lugar':'Proveedor',opts(k),k==='lugar'&&e.lugarId?'l:'+e.lugarId:'');$('#lgg_ref').onchange=otro}const cm=$('#lgg_com');if(cm&&!g.comite&&!p)cm.value=LG_RUBRO_COM[k];otro()};
 const otro=()=>{const o=$('#lggOtro');if(o)o.hidden=!!lgVal('lgg_ref')};
 f.querySelectorAll('input[name=lgg_rub]').forEach(r=>r.onchange=sync);$('#lgg_ref').onchange=otro;otro();
 const fi=$('#lgg_foto');if(fi)fi.onchange=async()=>{const d=await lgShrink(fi.files[0],400);if(d)$('#lggPrev').innerHTML=`<img alt="" src="${d}">`};
 setTimeout(()=>{if(!g.id)$('#lgg_val')?.focus({preventScroll:true})},60)}
function lgGastoVer(g){const e=lgEv(g.eventoId);if(!e||!lgPuedeVer(g.mesaId))return;const [k,l]=lgEstG[g.estado]||lgEstG.pendiente;const foto=lgImg(g.comprobante);const ci=lgCierre(e);const pa=g.estado==='pendiente'&&!ci;
 const body=`<div style="display:flex;gap:10px;align-items:center;margin-top:-8px"><b style="font-size:24px">${esc(monE(g.valor,g.moneda||lgMonEv(e)))}</b><span class="pill p-${k}">${esc(l)}</span></div>
 <div class="fg lg-fg2">${[['Evento',e.nombre],['Rubro',lgRubroL(g.rubro)],[g.lugarId?'Lugar':'Proveedor',lgRefNombre(g)],['Fecha',fdate(g.fecha)],['Comité',g.comite],['Registró',g.porNombre],['Detalle',g.descripcion],['Aprobación',g.aprobado?.por?(g.estado==='aprobado'?'Aprobó ':'Devolvió ')+g.aprobado.por+' · '+hace(g.aprobado.cuando):'']].map(([kk,x])=>`<div><div class="t2 xs">${esc(kk)}</div><div>${x?esc(x):'<span class="t3">—</span>'}</div></div>`).join('')}</div>
 ${g.estado==='rechazado'&&g.nota?`<div class="wwarn">Devuelto: «${esc(g.nota)}»</div>`:''}
 ${foto?`<img class="lg-comp" alt="Comprobante" src="${esc(foto)}">`:'<div class="t3 sm">Sin foto del comprobante.</div>'}
 ${pa&&!lgPuedeAprobarG(g)?`<div class="t3 xs">${esc(lgNoAprueba(g,lgYo(g.mesaId)))}</div>`:''}`;
 const ap=pa&&lgPuedeAprobarG(g);const corr=!ci&&g.estado!=='aprobado';
 lgDlg('Gasto',body,`<button type="button" class="btn gh" data-close>Cerrar</button>${corr?`<button type="button" class="btn" data-a="lgGastoCorr" data-id="${esc(g.id)}">Corregir</button>`:''}${ap?`<button type="button" class="btn" data-a="lgGastoDev" data-id="${esc(g.id)}">Devolver</button><button type="button" class="btn pri" data-a="lgGastoOk" data-id="${esc(g.id)}">Aprobar</button>`:''}`)}
function lgCalForm(e,p){const v=S.lugares.find(l=>l.id===e.lugarId);const pvs=lgPvsEv(e);const items=(v?[['lugar',v]]:[]).concat(pvs.map(x=>['proveedor',x]));
 const row=([t,x],i)=>{const c=S.calificaciones.find(z=>z.eventoId===e.id&&z.refId===x.id);const cur=+c?.estrellas||0;
  return `<fieldset class="lg-rate"><legend><b>${esc(x.nombre)}</b><span class="t2 xs">${esc(t==='lugar'?'Lugar · '+(x.tipo||''):x.categoria)}</span></legend><div class="lg-stars" role="radiogroup" aria-label="Calificación de ${esc(x.nombre)}">${[1,2,3,4,5].map(n=>`<label><input type="radio" name="lgr_${i}" value="${n}" ${cur===n?'checked':''}><span aria-hidden="true">★</span><span class="lg-sr">${n} de 5</span></label>`).join('')}</div><input id="lgr_n${i}" class="lg-in" value="${esc(c?.nota||'')}" placeholder="Nota (opcional): qué salió bien o mal" aria-label="Nota sobre ${esc(x.nombre)}"></fieldset>`};
 const f=lgDlg('Calificar lugar y proveedores',`<div class="t2 sm" style="margin-top:-8px">${esc(e.nombre)} · ${esc(fdate(e.fecha))}. Califica de 1 a 5. Lo ven todas las mesas en el directorio.</div>${items.map(row).join('')}`,lgPie('Guardar calificación'),async()=>{
  let n=0;for(const [i,[t,x]] of items.entries()){const s=+f.querySelector(`input[name=lgr_${i}]:checked`)?.value||0;if(!s)continue;const nota=lgVal('lgr_n'+i);
   await lgPut('calificaciones',e.id+'-'+x.id,{eventoId:e.id,mesaId:e.mesaId,tipo:t,refId:x.id,estrellas:s,nota,porId:p?.id||'',porNombre:p?.nombre||'',fecha:new Date().toISOString()});n++}
  if(!n){toast('Toca las estrellas para calificar.');return false}toast('Calificación guardada en el directorio')})}

// ---------- tarjetas para Mi día y tableros de comité ----------
function lgPendientes(ms){const hoy=today();const evs=S.eventos.filter(e=>e.mesaId===ms.id&&aprobadoEv(e));
 const gp=S.gastos.filter(g=>g.mesaId===ms.id&&g.estado==='pendiente'&&evs.some(e=>e.id===g.eventoId&&!lgCierre(e)));
 const cj=evs.filter(e=>e.fecha<=hoy&&diff(hoy,e.fecha)<=60&&comitesEv(e).includes('Finanzas')&&!lgCierre(e)&&(S.gastos.some(g=>g.eventoId===e.id)||e.presupuesto)).sort((a,b)=>a.fecha<b.fecha?-1:1);
 const cal=evs.filter(e=>e.fecha<=hoy&&diff(hoy,e.fecha)<=45&&(e.lugarId&&!S.calificaciones.some(c=>c.eventoId===e.id&&c.tipo==='lugar')||lgPvsEv(e).some(x=>!S.calificaciones.some(c=>c.eventoId===e.id&&c.refId===x.id))));
 const act=evs.filter(e=>e.fecha>=addDays(hoy,-5)&&e.fecha<=addDays(hoy,60)&&!lgCierre(e)).sort((a,b)=>Math.abs(diff(a.fecha,hoy))-Math.abs(diff(b.fecha,hoy))).slice(0,2);
 return{gp,cj,cal,act}}
const yoAcciones17=yoAcciones;
yoAcciones=function(ms,p){let h=yoAcciones17(ms,p);if(!p||!ms)return h;const P=lgPendientes(ms);const out=[];
 if(lgEsFin(p,ms.id)){P.gp.filter(g=>!lgNoAprueba(g,p)).slice(0,5).forEach(g=>{const e=lgEv(g.eventoId);out.push(`<div class="mdt"><span class="mdtx"><b>Aprobar gasto · ${esc(lgRubroL(g.rubro))}</b><span class="xs t2">${esc(monE(g.valor,g.moneda||lgMonEv(e)))} · ${esc(e?.nombre||'')}${g.porNombre?' · '+esc(g.porNombre):''}</span></span><button class="mdw r lg-mdw" data-a="lgGastoVer" data-id="${esc(g.id)}">Revisar</button></div>`)});
  P.cj.forEach(e=>out.push(`<div class="mdt"><span class="mdtx"><b>Cerrar caja</b><span class="xs t2">${esc(e.nombre)} · ${esc(fdate(e.fecha))}</span></span><button class="mdw w lg-mdw" data-a="lgIrCaja" data-id="${esc(e.id)}">Abrir</button></div>`))}
 if(lgEsLog(p,ms.id))P.cal.slice(0,3).forEach(e=>out.push(`<div class="mdt"><span class="mdtx"><b>Calificar lugar y proveedores</b><span class="xs t2">${esc(e.nombre)} · ${esc(fdate(e.fecha))}</span></span><button class="mdw r lg-mdw" data-a="lgCalificar" data-id="${esc(e.id)}">Calificar</button></div>`));
 P.act.forEach(e=>out.push(`<div class="mdt"><span class="mdtx"><b>Registrar un gasto</b><span class="xs t2">${esc(e.nombre)} · con foto del comprobante</span></span><button class="mdw r lg-mdw" data-a="lgGastoNuevo" data-id="${esc(e.id)}">Registrar</button></div>`));
 return h+(out.length?`<div class="mdsec">Gastos y caja<span>${out.length}</span></div><div class="mdlist">${out.join('')}</div>`:'')};
function lgFinCard(ms){const P=lgPendientes(ms);if(!P.gp.length&&!P.cj.length)return '';
 return `<section class="card" style="margin-top:16px"><div class="ch"><h2>Gastos y caja</h2><span class="t2 sm">${pl(P.gp.length,'gasto por aprobar','gastos por aprobar')} · ${pl(P.cj.length,'caja por cerrar','cajas por cerrar')}</span></div><div class="lst">${P.gp.map(g=>{const e=lgEv(g.eventoId);return `<button class="rw" data-a="lgGastoVer" data-id="${esc(g.id)}"><span class="mn"><span style="display:block;font-weight:500">${esc(lgRubroL(g.rubro))} · ${esc(monE(g.valor,g.moneda||lgMonEv(e)))}</span><span class="t2 xs">${jn(e?.nombre,g.porNombre,fdate(g.fecha))}</span></span><span class="pill p-w">Por aprobar</span>${CHEV}</button>`}).join('')}${P.cj.map(e=>`<button class="rw" data-a="lgIrCaja" data-id="${esc(e.id)}"><span class="mn"><span style="display:block;font-weight:500">Cerrar caja · ${esc(e.nombre)}</span><span class="t2 xs">${esc(fdate(e.fecha))}</span></span><span class="pill p-r">Cierre</span>${CHEV}</button>`).join('')}</div></section>`}
function lgLogCard(ms){const P=lgPendientes(ms);
 return `<section class="card" style="margin-top:16px"><div class="ch"><h2>Lugares y proveedores</h2><span class="t2 sm">${P.cal.length?pl(P.cal.length,'evento por calificar','eventos por calificar'):'todo calificado'}</span></div><div class="lst">${P.cal.map(e=>`<button class="rw" data-a="lgCalificar" data-id="${esc(e.id)}"><span class="mn"><span style="display:block;font-weight:500">Calificar · ${esc(e.nombre)}</span><span class="t2 xs">${jn(fdate(e.fecha),e.lugar)}</span></span><span class="pill p-w">Pendiente</span>${CHEV}</button>`).join('')}<a class="rw" href="#lugares"><span class="mn"><span style="display:block;font-weight:500">Directorio de lugares y proveedores</span><span class="t2 xs">Compartido por todas las mesas</span></span>${CHEV}</a></div></section>`}
const integrantesCard17=integrantesCard;
integrantesCard=function(ms,c){const h=integrantesCard17(ms,c);if(c==='Finanzas')return lgFinCard(ms)+h;if(c==='Logística')return lgLogCard(ms)+h;return h};

// ======================================================================
// APRENDER (#aprender) · referencias por ciudad y tipo de evento
// ======================================================================
function lgBarras(rows,m){const mx=Math.max(1,...rows.map(r=>r.v));return rows.length?`<div class="lg-pr">${rows.map(r=>`<div class="lg-pri"><div class="lg-prh"><span>${esc(r.l)}</span><b>${esc(m(r.v))}</b></div><div class="lg-bar"><i style="width:${Math.round(r.v/mx*100)}%"></i></div><div class="t3 xs">${esc(r.t||'')}</div></div>`).join('')}</div>`:'<div class="t3 sm">Sin datos.</div>'}
function renderAprender(){const ms=enMesa()?mesa():null;const F=LG.ap;if(F.ciudad==null)F.ciudad=ms?.ciudad||'';const mon=F.mon||(ms?lgMonMesa(ms):'COP');
 const todos=lgRefs({mon});const ciuD=[...new Set(todos.L.map(x=>lgCiudadEv(x.e)).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));const tipD=[...new Set(todos.L.map(x=>x.e.tipo).filter(Boolean))];
 const r=lgRefs({ciudad:F.ciudad,tipo:F.tipo,mon});const m=x=>lgF(x,mon,r.conv);
 const rub=PRES_ITEMS.map(([k,l])=>({l,v:r.rub[k].avg||0,t:pl(r.rub[k].n,'evento','eventos')})).filter(x=>x.v>0);
 const porC=ciuD.map(c=>{const x=lgRefs({ciudad:c,tipo:F.tipo,mon});return{c,x}}).filter(o=>o.x.n).sort((a,b)=>b.x.n-a.x.n);
 const lug=S.lugares.filter(v=>(!F.ciudad||lgNorm(v.ciudad)===lgNorm(F.ciudad))&&v.tipo!=='Virtual').map(v=>({v,s:lgStatsL(v)})).filter(o=>o.s.cal.n).sort((a,b)=>b.s.cal.avg-a.s.cal.avg||b.s.n-a.s.n).slice(0,5);
 const pv=S.proveedores.filter(p=>!F.ciudad||lgNorm(p.ciudad)===lgNorm(F.ciudad)).map(p=>({p,s:lgStatsP(p)})).filter(o=>o.s.cal.n).sort((a,b)=>b.s.cal.avg-a.s.cal.avg||b.s.n-a.s.n).slice(0,5);
 const tit=(F.tipo?CATALOGO[F.tipo]?.n||'Evento':'Eventos')+(F.ciudad?' en '+F.ciudad:' en todas las ciudades');
 return `${demoBar()}<div class="lgv"><div class="eb g">Aprender · ${ms?'referencias para tu mesa':'portal central'}</div><div class="hrow"><h1>¿Cuánto cuesta un evento?</h1></div>
 <div class="t2 sm" style="margin-top:6px">Promedios de los gastos aprobados de todas las mesas. No se muestra ningún gasto individual de otra mesa.</div>
 <div class="lg-fg lg-apf">${lgSel('apCiudad','Ciudad',[['','Todas']].concat(ciuD),F.ciudad)}${lgSel('apTipo','Tipo de evento',[['','Todos']].concat(tipD.map(t=>[t,CATALOGO[t]?.n||t])),F.tipo)}${lgSel('apMon','Ver en',MONEDAS,mon)}</div>
 <h2 class="lg-h2">${esc(tit)}</h2>
 ${r.n?`<div class="kpis lg-kp">${kp('Costo promedio por evento',m(r.tot),hx(pl(r.n,'evento','eventos')+' con gastos aprobados'),1)}${kp('Costo por asistente',r.costoAsis!=null?m(r.costoAsis):'Sin datos',hx(r.nAsis?'con check-in en '+pl(r.nAsis,'evento','eventos'):''))}${kp('Precio típico del lugar',r.lugar!=null?m(r.lugar):'Sin datos',hx('mediana de lo pagado'))}${kp('Eventos',num(r.n))}</div>
 <div class="grid g2 lg-g2">${card('Promedio por rubro','lo que se gastó, '+mon,lgBarras(rub,m))}${card('Por ciudad',F.tipo?CATALOGO[F.tipo]?.n:'todos los tipos',porC.length?`<div class="lg-cs">${porC.map(({c,x})=>`<button type="button" class="rw" data-a="lgApCiudad" data-id="${esc(c)}"><span class="mn"><span style="display:block;font-weight:500">${esc(c)}</span><span class="t2 xs">${jn(pl(x.n,'evento','eventos'),x.costoAsis!=null?m(x.costoAsis)+' por asistente':'',x.lugar!=null?'lugar '+m(x.lugar):'')}</span></span><b class="sm">${esc(m(x.tot))}</b></button>`).join('')}</div>`:'<div class="t3 sm">Sin datos.</div>')}</div>`
 :`<div class="card" style="margin-top:16px">${emptyBox('Todavía no hay datos','Cuando las mesas registren y aprueben gastos de sus eventos, aquí salen los promedios.','')}</div>`}
 <div class="grid g2 lg-g2" style="margin-top:16px">${card('Lugares mejor calificados',F.ciudad||'todas las ciudades',lug.length?`<div class="lg-cs">${lug.map(lgItemL).join('')}</div>`:'<div class="t3 sm">Aún no hay calificaciones.</div>')}${card('Proveedores mejor calificados',F.ciudad||'todas las ciudades',pv.length?`<div class="lg-cs">${pv.map(lgItemP).join('')}</div>`:'<div class="t3 sm">Aún no hay calificaciones.</div>')}</div>
 ${r.conv?`<p class="t3 xs" style="margin-top:12px">≈ Incluye eventos en otra moneda, convertidos con una tasa fija de referencia del prototipo (1 USD = ${LG_TASA.COP.toLocaleString('es-CO')} COP).</p>`:''}</div>`}

// ======================================================================
// ACCIONES
// ======================================================================
const lgReq=(e,cb,motivo)=>{const ms=S.mesas.find(m=>m.id===e.mesaId);if(!ms)return;if(!needM(ms))return;conIdentidad(ms,cb,motivo)};
const A_LG={
 lgTab:el=>{LG.tab=el.dataset.id;render()},
 lgVer:el=>{const v=S.lugares.find(x=>x.id===el.dataset.id);if(v)lgFicha(v)},
 pvVer:el=>{const p=S.proveedores.find(x=>x.id===el.dataset.id);if(p)pvFicha(p)},
 lgNuevo:()=>lgForm(null),pvNuevo:()=>pvForm(null),
 lgEditar:el=>{const v=S.lugares.find(x=>x.id===el.dataset.id);if(!v)return;if(!lgPuedeEditar(v)){toast('Solo la mesa que lo agregó o central puede editarlo.');return}lgForm(v)},
 pvEditar:el=>{const p=S.proveedores.find(x=>x.id===el.dataset.id);if(!p)return;if(!lgPuedeEditar(p)){toast('Solo la mesa que lo agregó o central puede editarlo.');return}pvForm(p)},
 lgIrEv:el=>{$('#dlg').close();A.irEvento(el)},
 lgIrCaja:el=>{const d=$('#dlg');if(d.open)d.close();A.irEvento(el);S.evTab='gastos';render()},
 lgApCiudad:el=>{LG.ap.ciudad=el.dataset.id;render();scrollTo(0,0)},
 lgAprenderDe:el=>{LG.ap.ciudad=el.dataset.c||'';LG.ap.tipo=el.dataset.t||'';const d=$('#dlg');if(S.wz){wzSalir()}else if(d.open)d.close();location.hash='aprender'},
 // ficha del evento
 lgWzPick:el=>{const W=S.wz;if(!W)return;wzLeer();const v=S.lugares.find(x=>x.id===el.dataset.id);if(!v)return;lgUsarLugar(W.e,v);wzPintar()},
 lgWzQuitar:()=>{const W=S.wz;if(!W)return;wzLeer();W.e.lugarId='';W.e.lugarCiudad='';wzPintar()},
 lgWzOtras:()=>{const W=S.wz;if(!W)return;wzLeer();LG.wzOtras=!LG.wzOtras;wzPintar()},
 lgWzNuevo:async()=>{const W=S.wz;if(!W)return;const e=W.e;const o={nombre:lgVal('lgw_nombre'),tipo:lgVal('lgw_tipo')||'Salón',ciudad:lgVal('lgw_ciudad'),pais:S.mesas.find(m=>m.id===e.mesaId)?.pais||'',direccion:lgVal('lgw_dir'),piso:lgVal('lgw_piso'),capacidad:+lgVal('lgw_cap')||0,precioRef:lgVal('lgw_precio')===''?'':+lgVal('lgw_precio')||0,moneda:e.moneda||'COP',contacto:'',whatsapp:lgVal('lgw_wa'),notas:'',incluye:{},fotos:[]};
  const err=$('#wErr');if(!o.nombre||(!o.ciudad&&o.tipo!=='Virtual')){if(err)err.textContent='Escribe el nombre y la ciudad del lugar.';return}
  const dup=S.lugares.find(x=>lgNorm(x.nombre)===lgNorm(o.nombre)&&lgNorm(x.ciudad)===lgNorm(o.ciudad));if(dup){lgUsarLugar(e,dup);W.lgAdd=false;wzPintar();toast('Ya estaba en el directorio: quedó elegido');return}
  o.mesaId=e.mesaId;o.creado=o.actualizado=new Date().toISOString();const id=(isDemo(e.mesaId)?'demo-':'')+uid();
  try{await lgPut('lugares',id,o)}catch(x){return}
  wzLeer();const v=Object.assign({id},o);lgUsarLugar(e,v);W.lgAdd=false;wzPintar();toast('Lugar agregado al directorio y elegido')},
 lgUsarRef:el=>{const i=$('#wp_'+el.dataset.k);if(!i)return;i.value=el.dataset.v;i.dispatchEvent(new Event('input',{bubbles:true}))},
 // gastos
 lgGastoNuevo:el=>{const e=lgEv(el.dataset.id);if(!e||!lgPuedeVer(e.mesaId))return;if(lgCierre(e)){toast('La caja de este evento ya se cerró.');return}lgReq(e,p=>lgGastoForm(e,p),'Para registrar un gasto, dinos quién eres.')},
 lgGastoVer:el=>{const g=S.gastos.find(x=>x.id===el.dataset.id);if(g)lgGastoVer(g)},
 lgGastoCorr:el=>{const g=S.gastos.find(x=>x.id===el.dataset.id);if(!g)return;const e=lgEv(g.eventoId);if(!e)return;lgReq(e,p=>lgGastoForm(e,p,g))},
 lgGastoOk:el=>{const g=S.gastos.find(x=>x.id===el.dataset.id);if(!g)return;const e=lgEv(g.eventoId);if(!e)return;if(lgCierre(e)){toast('La caja ya se cerró.');return}
  lgReq(e,async p=>{const no=lgNoAprueba(g,p);if(no){toast(no);return}try{await lgUpd('gastos',g.id,{estado:'aprobado',aprobado:{por:p.nombre,porId:p.id,cuando:new Date().toISOString()}});const d=$('#dlg');if(d.open)d.close();toast('Gasto aprobado')}catch(x){}},'Aprueba Finanzas de la mesa.')},
 lgGastoDev:el=>{const g=S.gastos.find(x=>x.id===el.dataset.id);if(!g)return;const e=lgEv(g.eventoId);if(!e)return;
  lgReq(e,p=>{const no=lgNoAprueba(g,p);if(no){toast(no);return}
   lgDlg('Devolver gasto',`<div class="t2 sm">${esc(lgRubroL(g.rubro))} · ${esc(monE(g.valor,g.moneda||lgMonEv(e)))} · ${esc(g.porNombre||'')}</div>${lgFld('lgd_nota','¿Qué hay que corregir?','','text','required placeholder="Ej: falta la foto de la factura"')}`,lgPie('Devolver'),async()=>{const nota=lgVal('lgd_nota');if(!nota){toast('Escribe la nota.');return false}
    await lgUpd('gastos',g.id,{estado:'rechazado',nota,aprobado:{por:p.nombre,porId:p.id,cuando:new Date().toISOString()}});
    const c=COMITES.includes(g.comite)?g.comite:'Finanzas';const a=destAviso(e,c);await lgPut('avisos',(isDemo(e.mesaId)?'demo-':'')+uid(),Object.assign({eventoId:e.id,mesaId:e.mesaId,comite:c,tipo:'gasto-devuelto',gastoId:g.id,texto:`Finanzas devolvió el gasto de ${lgRubroL(g.rubro)} (${monE(g.valor,g.moneda||lgMonEv(e))}) de «${e.nombre}»: ${nota}`,creado:new Date().toISOString()},a)).catch(()=>{});
    toast('Gasto devuelto con nota')})},'Devuelve Finanzas de la mesa.')},
 // caja
 lgCerrar:el=>{const e=lgEv(el.dataset.id);if(!e)return;if(e.fecha>today()){toast('La caja se cierra después del evento.');return}
  lgReq(e,p=>{if(!lgEsFin(p,e.mesaId)){toast('La caja la cierra Finanzas de la mesa.');return}const c=lgCaja(e);if(c.nPend){toast('Primero aprueba o devuelve los gastos pendientes.');return}
   lgDlg('Cerrar caja',`<div class="t2 sm">${esc(e.nombre)} · ${esc(fdate(e.fecha))}</div>${lgCierreHTML(e,c,null)}<div class="wwarn">Al cerrar, estos números quedan congelados y la tarea «Cierre de caja» queda hecha. No se pueden registrar más gastos.</div>`,lgPie('Cerrar caja'),async()=>{
    const ahora=new Date().toISOString();await lgPut('cierres',e.id,{eventoId:e.id,mesaId:e.mesaId,moneda:c.mon,ingresos:c.ing,gastos:c.gas,porRubro:c.rub,resultado:c.res,asistentes:c.asis,vendidas:c.vend,costoAsistente:c.costoAsis,eqPlan:c.eqPlan,eqReal:c.eqReal,presupuesto:c.pres,por:p.nombre,porId:p.id,cuando:ahora});
    const tid=tareaId(e,'Finanzas','Cierre de caja');if(tid&&S.tareas.some(t=>t.id===tid))await lgUpd('tareas',tid,{estado:'hecho',cambio:ahora,por:p.nombre}).catch(()=>{});
    const cp=capEv(e);await lgPut('avisos',(isDemo(e.mesaId)?'demo-':'')+uid(),{eventoId:e.id,mesaId:e.mesaId,comite:'Capitán del evento',para:'capitán del evento',paraNombre:cp?.nombre||'',copia:'',copiaNombre:'',tipo:'cierre-caja',texto:`Finanzas cerró la caja de «${e.nombre}»: ingresos ${monE(c.ing.total,c.mon)}, gastos ${monE(c.gas,c.mon)}, resultado ${monE(c.res,c.mon)}. El cierre completo quedó en la plataforma.`,creado:ahora}).catch(()=>{});
    toast('Caja cerrada')})},'La caja la cierra Finanzas de la mesa.')},
 lgReabrir:el=>{const e=lgEv(el.dataset.id);const ci=e&&lgCierre(e);if(!ci)return;
  lgReq(e,p=>{if(!lgEsFin(p,e.mesaId)){toast('Solo Finanzas de la mesa reabre la caja.');return}
   lgDlg('Reabrir caja',`<div class="t2 sm">Se pierde la foto congelada y la tarea «Cierre de caja» vuelve a pendiente.</div>${lgFld('lgro_nota','Motivo','','text','required placeholder="Ej: llegó una factura tarde"')}`,lgPie('Reabrir'),async()=>{const nota=lgVal('lgro_nota');if(!nota){toast('Escribe el motivo.');return false}
    await lgUpd('cierres',ci.id,{reabierto:{por:p.nombre,porId:p.id,cuando:new Date().toISOString(),nota}});const tid=tareaId(e,'Finanzas','Cierre de caja');if(tid&&S.tareas.some(t=>t.id===tid))await lgUpd('tareas',tid,{estado:'pendiente',cambio:new Date().toISOString(),por:p.nombre}).catch(()=>{});toast('Caja reabierta')})},'Solo Finanzas de la mesa reabre la caja.')},
 lgCalificar:el=>{const e=lgEv(el.dataset.id);if(!e||!lgPuedeVer(e.mesaId))return;lgReq(e,p=>{if(!lgEsLog(p,e.mesaId)){toast('Califica Logística o el liderazgo de la mesa.');return}lgCalForm(e,p)},'Califica Logística de la mesa.')}
};
Object.assign(A,A_LG);

// filtros del directorio y de Aprender (sin perder el foco al escribir)
document.addEventListener('input',ev=>{const t=ev.target;if(t.id==='lgQ'){LG.q=t.value;const l=$('#lgList');if(l)l.innerHTML=lgLista()}});
document.addEventListener('change',ev=>{const t=ev.target;const k={lgCiudad:'ciudad',lgTipo:'tipo',lgCat:'cat',lgCap:'cap'}[t.id];
 if(k){LG[k]=k==='cap'?+t.value||0:t.value;const l=$('#lgList');if(l)l.innerHTML=lgLista();return}
 const a={apCiudad:'ciudad',apTipo:'tipo',apMon:'mon'}[t.id];if(a){LG.ap[a]=t.value;render()}});

// hoja «Más» y barra lateral: accesos al directorio y a Aprender
const masHTML17=masHTML18;
masHTML18=function(){const h=masHTML17();const r=qrow18('href="#lugares"',LG_IC.lugar,'Lugares y proveedores','Directorio compartido con calificaciones')+qrow18('href="#aprender"',LG_IC.aprender,'Aprender','Cuánto cuesta un evento por ciudad');
 const k='<div class="shs">Cuenta</div>';return h.includes(k)?h.replace(k,`<div class="shs">Recursos</div><div class="shg">${r}</div>`+k):h+`<div class="shg">${r}</div>`};
(function(){const nav=$('#nav');if(!nav||nav.querySelector('[data-v=lugares]'))return;const mk=(v,t,d)=>{const a=document.createElement('a');a.href='#'+v;a.dataset.v=v;a.innerHTML=`<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>${esc(t)}`;return a};
 const ref=nav.querySelector('a[data-v=manual]');const a1=mk('lugares','Lugares y proveedores',LG_IC.lugar),a2=mk('aprender','Aprender',LG_IC.aprender);if(ref){nav.insertBefore(a1,ref);nav.insertBefore(a2,ref)}else{nav.append(a1,a2)}})();

// render: en el evento, la pestaña «Gastos y caja» usa todo el ancho; el resto lo pinta el módulo base
const render18=render;
render=function(){render18();const v=view();document.body.classList.toggle('lg-on',v==='lugares'||v==='aprender')};

// ======================================================================
// DATOS DE EJEMPLO (solo memoria): ~14 lugares, 11 proveedores, gastos de eventos pasados, cierres y calificaciones
// ======================================================================
function demoLugares(){let s=29;const rnd=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
 const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1));const hoy=today();const ahora=new Date().toISOString();
 const LUG=[
  ['bog','Centro de Convenciones Ágora','Centro de convenciones','Bogotá','Cra. 40 # 22C-67','Sala 3',120,2500000,{sonido:1,pantalla:1,sillas:1,parqueadero:1},'Paula Cárdenas','+57 310 555 0101','Pedir la sala con 3 semanas. El parqueadero se paga aparte.'],
  ['bog','Hotel Tequendama','Hotel','Bogotá','Cra. 10 # 26-21','Salón Bolívar',250,3200000,{sonido:1,pantalla:1,sillas:1},'Andrés Rojas','+57 311 555 0102','Incluye estación de café. Montaje desde las 7 a. m.'],
  ['bog','Oficina Gano Excel Bogotá','Oficina Gano Excel','Bogotá','Calle 100 # 19-61','Piso 2',80,0,{pantalla:1,sillas:1},'Recepción Gano Excel','+57 312 555 0103','Sin costo para eventos de la mesa. Reservar con la oficina.'],
  ['med','Hotel Intercontinental Medellín','Hotel','Medellín','Calle 16 # 28-51, El Poblado','Salón Antioquia',220,1800000,{sonido:1,pantalla:1,sillas:1,parqueadero:1},'Camila Mejía','+57 313 555 0104','Tarifa especial si se toma refrigerio del hotel.'],
  ['med','Plaza Mayor','Centro de convenciones','Medellín','Calle 41 # 55-80','Salón Río',400,4500000,{sonido:1,sillas:1,parqueadero:1},'Juan Salazar','+57 314 555 0105','Para eventos grandes. Exigen póliza.'],
  ['cal','Hotel Spiwak Chipichape','Hotel','Cali','Av. 6D # 36N-18','Salón Farallones',180,1600000,{sonido:1,pantalla:1,sillas:1,parqueadero:1},'Daniela Ortiz','+57 315 555 0106',''],
  ['cal','Auditorio Comfandi','Auditorio','Cali','Calle 8 # 6-23','Auditorio principal',150,900000,{sonido:1,sillas:1},'Felipe Ríos','+57 316 555 0107','La pantalla se alquila aparte.'],
  ['per','Hotel Movich Pereira','Hotel','Pereira','Cra. 13 # 15-73','Salón Otún',140,1300000,{sonido:1,pantalla:1,sillas:1},'Natalia Torres','+57 317 555 0108',''],
  ['per','Centro de Convenciones Armenia','Centro de convenciones','Armenia','Av. Bolívar # 1-45','Auditorio principal',300,1500000,{sonido:1,sillas:1,parqueadero:1},'Mateo Quintero','+57 318 555 0109','Buena opción para eventos del Eje Cafetero.'],
  ['per','Teatro Los Fundadores','Auditorio','Manizales','Cra. 22 # 33-10','Sala menor',250,1400000,{sonido:1,pantalla:1,sillas:1},'Sofía Navarro','+57 319 555 0110',''],
  ['bog','Hotel Estelar Altamira','Hotel','Ibagué','Cra. 5 # 60-30','Salón Tolima',120,1100000,{sonido:1,sillas:1,parqueadero:1},'Ricardo Fuentes','+57 320 555 0111',''],
  ['bog','Hotel Del Llano','Hotel','Villavicencio','Cra. 30 # 49-77','Salón Llanero',160,1200000,{sonido:1,pantalla:1,sillas:1,parqueadero:1},'Lucía Paredes','+57 321 555 0112','Aire acondicionado incluido.'],
  ['baq','Hotel El Prado','Hotel','Barranquilla','Cra. 54 # 70-10','Salón Caribe',200,1700000,{sonido:1,pantalla:1,sillas:1,parqueadero:1},'Javier Herrera','+57 322 555 0113',''],
  ['baq','Puerta de Oro Centro de Eventos','Centro de convenciones','Barranquilla','Vía 40 # 79B-06','Salón 2',350,3000000,{sillas:1,parqueadero:1},'Isabel Castillo','+57 323 555 0114','Sonido y pantalla con proveedor externo.'],
  ['bog','Zoom de la región','Virtual','','','',1000,0,{},'Soporte Leadership','','Licencia de la región: pedir el enlace con 48 h.']];
 LUG.forEach(([m,nombre,tipo,ciudad,dir,piso,cap,precio,inc,contacto,wa0,notas],i)=>D.lugares.push({id:'demo-lg'+i,mesaId:'demo-'+m,nombre,tipo,ciudad,pais:'Colombia',direccion:dir,piso,capacidad:cap,precioRef:precio,moneda:'COP',incluye:inc,contacto,whatsapp:wa0,notas,fotos:[],creado:addDays(hoy,-120+i)+'T10:00:00'}));
 const PRV=[
  ['bog','Sonido Pro Andino','Sonido','Bogotá',750000,'por evento','Hernán Gómez'],['bog','Refrigerios La Abuela','Refrigerio','Bogotá',9500,'por persona','Martha Ruiz'],['bog','Impresos Rápidos 24','Impresos','Bogotá',300000,'por evento','Diego Vargas'],
  ['med','Audio Eventos Paisa','Sonido','Medellín',850000,'por evento','Carolina Restrepo'],['med','Catering Montaña','Refrigerio','Medellín',11000,'por persona','Óscar Morales'],['med','Hotel Estelar Medellín','Hotel','Medellín',380000,'por noche','Reservas'],
  ['cal','Transportes Ejecutivos del Valle','Transporte','Cali',180000,'por trayecto','Sebastián Mejía'],['baq','Foto & Video Caribe','Fotografía','Barranquilla',600000,'por evento','Valentina Ríos'],
  ['per','Decoraciones Eje','Decoración','Pereira',400000,'por evento','Juliana Cárdenas'],['bog','Taxi Aeropuerto Express','Transporte','Bogotá',90000,'por trayecto','Central de reservas'],['per','Litografía Cafetera','Impresos','Pereira',250000,'por evento','Alejandro Torres']];
 PRV.forEach(([m,nombre,cat,ciudad,precio,uni,contacto],i)=>D.proveedores.push({id:'demo-pv'+i,mesaId:'demo-'+m,nombre,categoria:cat,ciudad,pais:'Colombia',contacto,whatsapp:'+57 30'+(i%10)+' 555 02'+String(i).padStart(2,'0'),precioRef:precio,unidad:uni,moneda:'COP',notas:'',creado:addDays(hoy,-110+i)+'T10:00:00'}));
 const pv=(ciudad,cat)=>D.proveedores.filter(p=>p.ciudad===ciudad&&p.categoria===cat);
 const ppl=(mid,c)=>D.personas.filter(p=>p.mesaId===mid&&p.comite===c);
 const NOTAS_L=['Puntuales con el montaje y buen sonido.','El aire acondicionado falló a mitad del evento.','Excelente atención; el parqueadero se llenó rápido.','Buena ubicación, pero la sala quedó pequeña.','Todo como se pactó.',''];
 const NOTAS_P=['Llegaron a tiempo.','Buen precio, calidad regular.','Muy recomendados.','Se demoraron con la entrega.',''];
 // eventos pasados de las mesas de Colombia (los de la compañía no generan gastos de la mesa)
 const CO=['demo-bog','demo-med','demo-cal','demo-baq','demo-per'];
 for(const mid of CO){const ms=D.mesas.find(m=>m.id===mid);if(!ms)continue;const ciudad=ms.ciudad;const Ls=D.lugares.filter(l=>l.ciudad===ciudad&&l.tipo!=='Virtual');if(!Ls.length)continue;
  const evs=D.eventos.filter(e=>e.mesaId===mid&&e.fecha<hoy&&!e.estado&&!esEmpresa(e)).sort((a,b)=>a.fecha<b.fecha?-1:1);
  const fin=ppl(mid,'Finanzas');const aprob=fin.find(p=>p.rol==='Coordinador de comité')||fin[0];
  evs.forEach((e,i)=>{const v=Ls[i%Ls.length];e.lugarId=v.id;e.lugar=v.nombre;e.direccion=v.direccion;e.piso=v.piso;e.lugarCiudad=v.ciudad;e.capacidad=v.capacidad;e.moneda='USD';
   const reciente=diff(hoy,e.fecha)<=7;const sold=D.registros.filter(r=>r.eventoId===e.id).reduce((a,r)=>a+(r.personas||1),0)||60;
   const base={lugar:Math.round(v.precioRef/4000*(0.85+rnd()*.3)/10)*10,sonido:ri(150,260),refrigerio:Math.round(sold*(2+rnd()*1.2)),transporte:rnd()<.6?ri(40,140):0,hospedaje:rnd()<.45?ri(60,130):0,impresos:ri(40,110),otros:rnd()<.5?ri(20,70):0};
   e.presupuesto={items:Object.fromEntries(PRES_ITEMS.map(([k])=>[k,base[k]?Math.round(base[k]*(0.9+rnd()*.2)/10)*10:0])),listo:true,nota:''};e.presupuesto.total=presTotal(e);
   let n=0;for(const [k] of PRES_ITEMS){const val=base[k];if(!val)continue;const cats=k==='lugar'?null:(LG_RUBRO_CAT[k]||[]);const P=cats?cats.flatMap(c=>pv(ciudad,c)):[];const prov=P.length?P[ri(0,P.length-1)]:null;
    const com=LG_RUBRO_COM[k];const who=ppl(mid,com);const reg=who.length?who[ri(0,who.length-1)]:aprob;
    const pend=reciente&&(k==='refrigerio'||k==='otros'||k==='impresos'&&rnd()<.5);
    D.gastos.push({id:'demo-g'+D.gastos.length,eventoId:e.id,mesaId:mid,rubro:k,lugarId:k==='lugar'?v.id:'',proveedorId:prov?prov.id:'',proveedorNombre:!prov&&k!=='lugar'?({sonido:'Sonido del salón',refrigerio:'Panadería del barrio',transporte:'Taxi',hospedaje:'Hotel del orador',impresos:'Papelería local',otros:'Varios'}[k]):'',
     valor:val,moneda:'USD',fecha:addDays(e.fecha,k==='lugar'?-ri(10,20):-ri(0,6)),comite:com,descripcion:k==='lugar'?'Alquiler del salón':'',comprobante:'',porId:reg?.id||'',porNombre:reg?.nombre||'',creado:addDays(e.fecha,-ri(0,8))+'T12:00:00',
     estado:pend?'pendiente':'aprobado',aprobado:pend?null:{por:aprob?.nombre||'Finanzas',porId:aprob?.id||'',cuando:addDays(e.fecha,ri(1,2))+'T18:00:00'}});n++}
   if(reciente){const t=D.tareas.find(t=>t.eventoId===e.id&&t.comite==='Finanzas'&&t.titulo==='Cierre de caja');if(t){t.estado='pendiente';delete t.cambio;delete t.tarde}return}
   // cierre congelado con los números de ese momento
   const c=lgCajaDemo(e);D.cierres.push(Object.assign({id:e.id,eventoId:e.id,mesaId:mid,por:aprob?.nombre||'Finanzas',porId:aprob?.id||'',cuando:addDays(e.fecha,2)+'T19:00:00'},c));
   // calificaciones de Logística (no todas: algunas quedan por calificar)
   const lg=ppl(mid,'Logística');const quien=lg.find(p=>p.rol==='Coordinador de comité')||lg[0];if(!quien||rnd()<.15)return;
   const cal=(tipo,ref,st,nota)=>D.calificaciones.push({id:e.id+'-'+ref,eventoId:e.id,mesaId:mid,tipo,refId:ref,estrellas:st,nota,porId:quien.id,porNombre:quien.nombre,fecha:addDays(e.fecha,ri(1,3))+'T20:00:00'});
   cal('lugar',v.id,Math.max(2,Math.min(5,Math.round(3.2+rnd()*2))),NOTAS_L[ri(0,NOTAS_L.length-1)]);
   [...new Set(D.gastos.filter(g=>g.eventoId===e.id&&g.proveedorId).map(g=>g.proveedorId))].forEach(pid=>{if(rnd()<.8)cal('proveedor',pid,Math.max(2,Math.min(5,Math.round(3+rnd()*2.2))),NOTAS_P[ri(0,NOTAS_P.length-1)])})})}
 // fichas nuevas (Sprint 1): la de Bogotá ya tiene lugar del directorio y anticipos; la de Medellín también usa el directorio
 const f3=D.eventos.find(e=>e.id==='demo-f3');const ag=D.lugares.find(l=>l.nombre==='Centro de Convenciones Ágora');
 if(f3&&ag){f3.lugarId=ag.id;f3.lugarCiudad=ag.ciudad;const fin=ppl('demo-bog','Finanzas');const ap=fin.find(p=>p.rol==='Coordinador de comité')||fin[0];const lgp=ppl('demo-bog','Logística')[0];const cm=ppl('demo-bog','Comunicaciones')[0];
  D.gastos.push({id:'demo-g'+D.gastos.length,eventoId:f3.id,mesaId:'demo-bog',rubro:'lugar',lugarId:ag.id,proveedorId:'',proveedorNombre:'',valor:1250000,moneda:'COP',fecha:addDays(hoy,-1),comite:'Logística',descripcion:'Anticipo del 50% de la sala',comprobante:'',porId:lgp?.id||'',porNombre:lgp?.nombre||'',creado:addDays(hoy,-1)+'T10:00:00',estado:'aprobado',aprobado:{por:ap?.nombre||'Finanzas',porId:ap?.id||'',cuando:addDays(hoy,-1)+'T16:00:00'}});
  const imp=D.proveedores.find(p=>p.nombre==='Impresos Rápidos 24');
  D.gastos.push({id:'demo-g'+D.gastos.length,eventoId:f3.id,mesaId:'demo-bog',rubro:'impresos',lugarId:'',proveedorId:imp?.id||'',proveedorNombre:'',valor:180000,moneda:'COP',fecha:hoy,comite:'Comunicaciones',descripcion:'Volantes y pendón',comprobante:'',porId:cm?.id||'',porNombre:cm?.nombre||'',creado:hoy+'T09:00:00',estado:'pendiente',aprobado:null})}
 const f2=D.eventos.find(e=>e.id==='demo-f2');const ic=D.lugares.find(l=>l.nombre==='Hotel Intercontinental Medellín');if(f2&&ic){f2.lugarId=ic.id;f2.lugarCiudad=ic.ciudad}
}
function lgCajaDemo(e){const S0={gastos:S.gastos,lugares:S.lugares,registros:S.registros};S.gastos=D.gastos;S.registros=D.registros;S.lugares=D.lugares;
 try{const c=lgCaja(e);return{moneda:c.mon,ingresos:c.ing,gastos:c.gas,porRubro:c.rub,resultado:c.res,asistentes:c.asis,vendidas:c.vend,costoAsistente:c.costoAsis,eqPlan:c.eqPlan,eqReal:c.eqReal,presupuesto:c.pres}}finally{Object.assign(S,S0)}}

// Acceso para pruebas automáticas
window.LG_API={LG,lgCaja,lgRefs,lgStatsL,lgStatsP,lgCiudadEv,lgPendientes,demoLugares};
