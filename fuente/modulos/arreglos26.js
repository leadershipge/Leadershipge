// ================= arreglos26 · arreglos del informe crítico de UX (ver app/arreglos26.md) =================
// Va al final del módulo, después de royal25: es la ÚLTIMA envoltura de render(), de mix() y de varias pantallas.
// 1 moneda por mesa · 2 ROYAL › Mesas · 3 buscar sin tildes · 4–5 flyer (aprobar ahí, pedir por WhatsApp, compartir la imagen)
// 6 «Hoy» por fase · 7 deshabilitado con motivo · 8 evento rápido · 9 sin jerga · 10 toques de 44 px, carga y WhatsApp ya escrito
const DEBUG26=/[?&]debug=1(&|$)/.test(location.search);
function fold26(s){return String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase()}
const frame26=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));
const wa26=(tel,txt)=>(wa(tel)||'https://wa.me/')+'?text='+encodeURIComponent(txt);
const nom26=p=>String(p?.nombre||'').replace(/^(Diamante|Platino|Oro)\s+/,'').split(' ')[0];

// ---------------------------------------------------------------- 1 · MONEDA DE LA MESA
Object.assign(LG_TASA,{GTQ:7.8,CRC:510,CLP:950,BOB:6.9,HNL:24.7,NIO:36.6,EUR:.92,ARS:1000,UYU:40,PYG:7300,BRL:5.5});
Object.assign(LG_PAIS_MON,{'estados unidos':'USD',usa:'USD',eeuu:'USD','ee. uu.':'USD','el salvador':'USD','puerto rico':'USD',venezuela:'USD',guatemala:'GTQ','costa rica':'CRC',chile:'CLP',bolivia:'BOB',honduras:'HNL',nicaragua:'NIO',espana:'EUR',argentina:'ARS',uruguay:'UYU',paraguay:'PYG',brasil:'BRL'});
['GTQ','CRC','CLP','BOB','HNL','NIO','EUR','ARS','UYU','PYG','BRL'].forEach(m=>{if(!MONEDAS.includes(m))MONEDAS.push(m)});
const MON26={COP:'pesos colombianos',USD:'dólares',PEN:'soles',MXN:'pesos mexicanos',DOP:'pesos dominicanos',PAB:'balboas',GTQ:'quetzales',CRC:'colones',CLP:'pesos chilenos',BOB:'bolivianos',HNL:'lempiras',NIO:'córdobas',EUR:'euros',ARS:'pesos argentinos',UYU:'pesos uruguayos',PYG:'guaraníes',BRL:'reales'};
// la moneda de una mesa: la que eligió el capitán o ROYAL; si no, la de su país
function mon26(ms){if(!ms)return 'USD';return ms.moneda&&MONEDAS.includes(ms.moneda)?ms.moneda:lgMonMesa(ms)}
const monMesaId26=mid=>mon26(S.mesas.find(m=>m.id===mid));
const monTxt26=m=>m+(MON26[m]?' · '+MON26[m]:'');
const r26=v=>Math.round((+v||0)*100)/100;
// umbral de foto obligatoria: el equivalente a US$ 20, redondeado
function umbral26(mon){const v=lgConv(20,'USD',mon);const p=Math.pow(10,Math.max(0,String(Math.round(v)).length-2));return Math.round(v/p)*p}
// Todo evento queda en la moneda de su mesa. Los de ejemplo traían precios en US$ (sin moneda o con 'USD'):
// se convierten una sola vez a la moneda de la mesa (precios, entradas, presupuesto, boletas, gastos y cierres).
function norm26(){const mm={};for(const m of S.mesas)mm[m.id]=mon26(m);const evM={};
 for(const e of S.eventos){evM[e.id]=e;const a=mm[e.mesaId];if(!a)continue;
  if(!e.moneda){if(isDemo(e.id)&&a!=='USD')cv26(e,'USD',a);else e.moneda=a}
  else if(e.moneda!==a&&isDemo(e.id)&&!e.demoSim&&!e._mon26)cv26(e,e.moneda,a)}
 for(const r of S.registros){if(r.moneda)continue;const e=evM[r.eventoId];if(!e)continue;const de=e._mon26||e.moneda;r.moneda=e.moneda;if(de&&de!==e.moneda&&isDemo(r.id))r.total=r26(lgConv(r.total,de,e.moneda))}
 for(const g of S.gastos||[]){const e=evM[g.eventoId];if(!e||!isDemo(g.id))continue;const de=g.moneda||e._mon26||e.moneda;if(de!==e.moneda){g.valor=r26(lgConv(g.valor,de,e.moneda));g.moneda=e.moneda}}
 for(const c of S.cierres||[]){const e=evM[c.eventoId];if(!e||!c.moneda||c.moneda===e.moneda||!isDemo(e.id))continue;const f=v=>v==null?v:r26(lgConv(v,c.moneda,e.moneda));
  if(c.ingresos&&typeof c.ingresos==='object')for(const k of Object.keys(c.ingresos))if(k!=='n')c.ingresos[k]=f(c.ingresos[k]);
  for(const k of ['gastos','resultado','costoAsistente','presupuesto'])if(typeof c[k]==='number')c[k]=f(c[k]);
  if(c.porRubro)for(const k of Object.keys(c.porRubro))c.porRubro[k]=f(c.porRubro[k]);c.moneda=e.moneda}}
function cv26(e,de,a){const f=v=>r26(lgConv(v,de,a));if(+e.precio)e.precio=f(e.precio);(e.entradas||[]).forEach(t=>{if(+t.precio)t.precio=f(t.precio)});
 if(e.presupuesto&&e.presupuesto.items){const it=e.presupuesto.items;for(const k of Object.keys(it))if(+it[k])it[k]=f(it[k]);e.presupuesto.total=PRES_ITEMS.reduce((s,[k])=>s+(+it[k]||0),0)}
 e._mon26=de;e.moneda=a}
{const mix25=mix;mix=function(){mix25();try{norm26()}catch(err){console.warn('mon26',err)}}}

// ---------- gasto: el valor en la moneda de la mesa, aviso de monto raro y foto obligatoria ----------
function anom26(e,rub,val){const mon=lgMonEv(e);const out=[];if(!(val>0))return out;
 const ciu=lgCiudadEv(e);const r=ciu?lgRefs({ciudad:ciu,mon,sin:e.id}):null;const avg0=r&&r.rub[rub]?r.rub[rub].avg:0;const avg=avg0>=10000?Math.round(avg0/1000)*1000:Math.round(avg0);
 if(avg&&val>3*avg)out.push({k:'v',t:`Es más de 3 veces lo normal: en ${ciu} ${lgRubroL(rub).toLowerCase()} cuesta en promedio ${monE(avg,mon)} por evento.`});
 const pl0=+(e.presupuesto?.items?.[rub])||0;
 if(pl0&&val>pl0)out.push({k:val>3*pl0?'v':'w',t:`Supera lo presupuestado para ${lgRubroL(rub).toLowerCase()}: ${monE(pl0,mon)}.`});
 return out}
const G26={};
function pintaG26(){const e=G26.e;const inp=$('#lgg_val');const box=$('#g26w');if(!e||!inp||!box)return [];const mon=lgMonEv(e);const val=+inp.value||0;const an=anom26(e,rubG26(),val);const ok=$('#g26ok')?.checked;
 box.innerHTML=(val>0?`<div class="g26eco">Vas a registrar <b>${esc(monE(val,mon))}</b></div>`:'')+(an.length?`<div class="wwarn${an.some(x=>x.k==='v')?' v':''}">${an.map(x=>`<div>${esc(x.t)}</div>`).join('')}<div>¿Lo escribiste bien? Revisa los ceros${mon==='COP'?' (150.000 son ciento cincuenta mil pesos)':''}.</div>${an.some(x=>x.k==='v')?`<label class="ck26"><input type="checkbox" id="g26ok" ${ok?'checked':''}><span>Revisé el valor: es correcto</span></label>`:''}</div>`:'')+(val>=G26.um&&!hayG26()?`<div class="g26f">Este valor necesita la foto del comprobante.</div>`:'');return an}
const rubG26=()=>$('#dlgForm')?.querySelector('input[name=lgg_rub]:checked')?.value||'otros';
const hayG26=()=>!!($('#lgg_foto')?.files?.length||lgImg(G26.g?.comprobante));
document.addEventListener('input',ev=>{if(ev.target.id==='lgg_val')pintaG26();if(ev.target.id==='cj26_n')pintaCj26()});
document.addEventListener('change',ev=>{if(ev.target.name==='lgg_rub'||ev.target.id==='lgg_foto'){pintaG26();if(ev.target.id==='lgg_foto')ev.target.closest('label')?.classList.remove('err26')}});
{const gf0=lgGastoForm;
 lgGastoForm=function(e,p,g){const r=gf0(e,p,g);const f=$('#dlgForm');if(!f||!$('#lgg_val'))return r;const mon=lgMonEv(e);const um=umbral26(mon);Object.assign(G26,{e,g:g||{},um});
  const lab=f.querySelector('label[for=lgg_val]');if(lab)lab.textContent=`Valor en ${MON26[mon]||mon} (${mon}) *`;
  const inp=$('#lgg_val');const w=document.createElement('div');w.className='m26in';inp.replaceWith(w);w.innerHTML=`<span class="m26cur" aria-hidden="true">${esc(mon)}</span>`;w.append(inp);
  w.insertAdjacentHTML('afterend',`<div id="g26w" class="g26w" aria-live="polite"></div>`);
  const ft=f.querySelector('label.lg-foto');if(ft){const s=ft.querySelector('.t2.xs');if(s)s.textContent=`Factura, recibo o pantallazo. Obligatoria desde ${monE(um,mon)}.`}
  const sub0=f.onsubmit;
  f.onsubmit=async ev=>{ev.preventDefault();const val=+$('#lgg_val').value||0;
   if(val>=um&&!hayG26()){pintaG26();toast('Falta la foto del comprobante');$('#lgg_foto')?.closest('label')?.classList.add('err26');return}
   const an=anom26(e,rubG26(),val);if(an.some(x=>x.k==='v')&&!$('#g26ok')?.checked){pintaG26();toast('Revisa el valor y confirma que es correcto');$('#g26w')?.scrollIntoView({block:'center'});return}
   return sub0.call(f,ev)};
  return r}}

// ---------- cierre de caja: conteo del efectivo y alto si los números no tienen sentido ----------
const CJ26={};
function pintaCj26(){const v=lgVal('cj26_n');const d=$('#cj26_d');const nw=$('#cj26_nw');if(!d)return;if(v===''){d.innerHTML='';if(nw)nw.hidden=true;return}const dif=r26(+v-CJ26.reg);
 d.innerHTML=dif===0?`<span class="ok26">Cuadra: contado = registrado</span>`:`<span class="${dif<0?'bad26':'warn26'}">${dif<0?'Falta':'Sobra'} ${esc(monE(Math.abs(dif),CJ26.mon))}</span>`;if(nw)nw.hidden=dif===0}
function absurdo26(e,c){const out=[];const cap=+e.capacidad||+e.cupo||+e.cupos||+e.meta||0;
 if(c.eqReal!=null&&cap&&c.eqReal>5*cap)out.push(`Para cubrir los gastos harían falta ${Math.round(c.eqReal).toLocaleString('es-CO')} personas: más de 5 veces la capacidad (${Math.round(cap).toLocaleString('es-CO')}).`);
 if(c.gas>5*Math.max(c.ing.total,1)&&(!c.pres||c.gas>1.5*c.pres))out.push(`Los gastos (${monE(c.gas,c.mon)}) son más de 5 veces los ingresos (${monE(c.ing.total,c.mon)})${c.pres?' y se pasan del presupuesto':''}.`);
 if(c.pres&&c.gas>5*c.pres)out.push(`Los gastos son más de 5 veces el presupuesto (${monE(c.pres,c.mon)}).`);
 return [...new Set(out)]}
A.lgCerrar=el=>{const e=lgEv(el.dataset.id);if(!e)return;if(e.fecha>today()){toast('La caja se cierra después del evento.');return}
 lgReq(e,p=>{if(!lgEsFin(p,e.mesaId)){toast('La caja la cierra Finanzas de la mesa.');return}const c=lgCaja(e);if(c.nPend){toast('Primero aprueba o devuelve los gastos pendientes.');return}
  const reg=c.ing.efectivo||0;const abs=absurdo26(e,c);const m=x=>monE(x,c.mon);
  const conteo=`<section class="cj26"><h3>1 · Cuenta el efectivo</h3>${reg?`<div class="t2 sm">Registrado en efectivo: <b>${esc(m(reg))}</b>. Cuenta los billetes y escribe cuánto hay.</div>`:`<div class="t2 sm">No hay ventas en efectivo registradas. Si recibiste efectivo, escríbelo.</div>`}
   <div class="field"><label for="cj26_n">Efectivo contado (${esc(c.mon)})${reg?' *':''}</label><div class="m26in"><span class="m26cur" aria-hidden="true">${esc(c.mon)}</span><input id="cj26_n" type="number" min="0" step="any" inputmode="decimal" placeholder="${reg?'0':'0 (opcional)'}"></div></div>
   <div id="cj26_d" class="cj26d" aria-live="polite"></div><div class="field" id="cj26_nw" hidden><label for="cj26_nota">¿Por qué no cuadra? *</label><input id="cj26_nota" placeholder="Ej: devolvimos 1 entrada en efectivo"></div></section>`;
  const alerta=abs.length?`<section class="cj26 v"><h3>2 · Estos números no parecen correctos</h3><ul>${abs.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><div class="t2 sm">Revisa si algún gasto tiene ceros de más o está en otra moneda. Si los números están bien, explica por qué.</div>
   <div class="field"><label for="cj26_mot">Motivo *</label><input id="cj26_mot" placeholder="Ej: el salón lo pagamos completo y vendimos poco"></div><label class="ck26"><input type="checkbox" id="cj26_ok"><span>Revisé los gastos y los números son correctos</span></label></section>`:'';
  const f=lgDlg('Cerrar caja',`<div class="t2 sm">${esc(e.nombre)} · ${esc(fdate(e.fecha))}</div>${conteo}${alerta}<h3 class="cj26h">${abs.length?'3':'2'} · Revisa y cierra</h3>${lgCierreHTML(e,c,null)}<div class="wwarn">Al cerrar, estos números quedan congelados y la tarea «Cierre de caja» queda hecha. No se pueden registrar más gastos.</div>`,lgPie('Cerrar caja'),async()=>{
   const nRaw=lgVal('cj26_n');const n=nRaw===''?null:+nRaw;
   if(reg&&n==null){toast('Escribe cuánto efectivo contaste.');$('#cj26_n')?.focus();return false}
   const dif=n==null?0:r26(n-reg);if(dif&&!lgVal('cj26_nota')){toast('Explica por qué no cuadra el efectivo.');$('#cj26_nota')?.focus();return false}
   if(abs.length&&(!lgVal('cj26_mot')||!$('#cj26_ok')?.checked)){toast('Escribe el motivo y confirma que revisaste los gastos.');$('#cj26_mot')?.focus();return false}
   const ahora=new Date().toISOString();
   await lgPut('cierres',e.id,{eventoId:e.id,mesaId:e.mesaId,moneda:c.mon,ingresos:c.ing,gastos:c.gas,porRubro:c.rub,resultado:c.res,asistentes:c.asis,vendidas:c.vend,costoAsistente:c.costoAsis,eqPlan:c.eqPlan,eqReal:c.eqReal,presupuesto:c.pres,por:p.nombre,porId:p.id,cuando:ahora,
    efectivo:{registrado:reg,contado:n,diferencia:dif,nota:lgVal('cj26_nota')},alertas:abs,motivoAlertas:abs.length?lgVal('cj26_mot'):''});
   const tid=tareaId(e,'Finanzas','Cierre de caja');if(tid&&S.tareas.some(t=>t.id===tid))await lgUpd('tareas',tid,{estado:'hecho',cambio:ahora,por:p.nombre}).catch(()=>{});
   const cp=capEv(e);await lgPut('avisos',(isDemo(e.mesaId)?'demo-':'')+uid(),{eventoId:e.id,mesaId:e.mesaId,comite:'Capitán del evento',para:'capitán del evento',paraNombre:cp?.nombre||'',copia:'',copiaNombre:'',tipo:'cierre-caja',texto:`Finanzas cerró la caja de «${e.nombre}»: ingresos ${monE(c.ing.total,c.mon)}, gastos ${monE(c.gas,c.mon)}, resultado ${monE(c.res,c.mon)}.${dif?` Efectivo: contado ${monE(n,c.mon)} de ${monE(reg,c.mon)} registrado (${lgVal('cj26_nota')}).`:''}${abs.length?' Revisado: '+lgVal('cj26_mot')+'.':''} El cierre completo quedó en la plataforma.`,creado:ahora}).catch(()=>{});
   toast('Caja cerrada')});
  CJ26.reg=reg;CJ26.mon=c.mon;},'La caja la cierra Finanzas de la mesa.')};

// ---------------------------------------------------------------- 4 y 5 · FLYER: aprobar ahí, pedir aprobación, compartir la imagen
function msgFly26(e){const ms=S.mesas.find(m=>m.id===e.mesaId);return e.nombre+' · '+fdate(e.fecha)+(e.hora?' · '+e.hora:'')+(e.lugar?' · '+e.lugar:'')+(ms?.ciudad?', '+ms.ciudad:'')+(publicable(e)?'\nEntradas: '+pagURL(e):'')}
function bajar26(nombre,blob){if(typeof claude==='object'&&claude&&typeof claude.use==='function'){guardar(nombre,blob);return}
 const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=nombre;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}
// comparte el PNG del flyer con el menú del teléfono (WhatsApp, Instagram…); si no se puede, lo descarga y abre WhatsApp con el texto
async function share26(e,b){if(b){b.classList.add('busy26');b.disabled=true}await frame26();
 try{const cv=await flyRender(e,'feed',1);const blob=await new Promise(r=>cv.toBlob(r,'image/png'));const file=new File([blob],flyFile(e,'feed')+'.png',{type:'image/png'});const text=msgFly26(e);
  if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],text,title:e.nombre});return 'share'}catch(err){if(err&&err.name==='AbortError')return 'abort';throw err}}
  bajar26(file.name,blob);const u='https://wa.me/?text='+encodeURIComponent(text);const w=window.open(u,'_blank','noopener');
  const x=$('#f26x');if(x)x.innerHTML=`<div class="d24nota">Se descargó la imagen. En WhatsApp tócala con el clip 📎 y elige la foto «${esc(file.name)}».${w?'':` <a href="${esc(u)}" target="_blank" rel="noopener">Abrir WhatsApp</a>`}</div>`;
  toast('Imagen descargada. Adjúntala en WhatsApp');return 'fallback'}
 catch(err){console.warn('share26',err);toast('No se pudo compartir la imagen. Usa «Descargar».');return 'error'}
 finally{if(b){b.classList.remove('busy26');b.disabled=false}}}
const puedeAprobarFly26=p=>!!p&&((p.comite==='Comunicaciones'&&p.rol==='Coordinador de comité')||LIDER.includes(p.rol));
function flyBox26(e,p,soy){const ms=S.mesas.find(m=>m.id===e.mesaId);const id=esc(e.id);const ok=flyAprobado(e);const pub=publicable(e);
 const co=coords23(e.mesaId,'Comunicaciones').find(x=>x.id!==p?.id)||coords23(e.mesaId,'Comunicaciones')[0];const oc=coords23(e.mesaId,'Oradores')[0];
 const yoN=p?p.nombre:'el delegado de Comunicaciones';const ciu=ms?.ciudad||'';
 if(ok){return `<div class="d24fb"><button type="button" class="d24b" data-a="f26Share" data-id="${id}">${sv18('wa',18)} Compartir imagen del flyer</button>${pub?`<button type="button" class="d24b gh" data-a="copiar" data-id="${id}">Copiar enlace de compra</button>`:''}
  <button type="button" class="d24b gh" data-a="flyDesc" data-id="${id}" data-s="feed">Descargar para el feed</button><button type="button" class="d24b gh" data-a="flyDesc" data-id="${id}" data-s="historia">Descargar para historias</button></div><div id="f26x"></div>
  ${pub?'':`<p class="d24nota">El enlace de compra sale cuando el evento esté a la venta. ${esc(porQue26(e)[1])}.</p>`}`}
 if(!oradorOK(e)){const txt=`Hola${oc?' '+nom26(oc):''}, soy ${yoN} de Comunicaciones${ciu?' de '+ciu:''}. Para aprobar y publicar el flyer de «${corto22(e.nombre)}» (${fdate(e.fecha)}) falta que el orador${e.orador?' '+e.orador:''} esté confirmado en la plataforma. ¿Me avisas cuando confirme? Gracias.`;
  return `<div class="d24aviso"><b>El flyer está en espera: el orador no ha confirmado</b><span>Sin orador confirmado no se publica. Lo confirma el comité de Oradores${oc?` (capitán: ${esc(oc.nombre)})`:''}.</span></div>
  <div class="d24fb"><a class="d24b" href="${esc(wa26(oc?.telefono,txt))}" target="_blank" rel="noopener">${sv18('wa',18)} Avisar a Oradores por WhatsApp</a></div>`}
 const blk=flyChecks(e).filter(c=>c[0]==='v');
 if(blk.length){const cp=capEv(e);const txt=`Hola${cp?' '+nom26(cp):''}, soy ${yoN} de Comunicaciones. Para aprobar el flyer de «${corto22(e.nombre)}» falta: ${blk.map(c=>c[1].replace(/\.$/,'').toLowerCase()).join('; ')}. ¿Lo completas en la ficha? Gracias.`;
  return `<div class="d24aviso"><b>Falta información para el flyer</b><span>${esc(blk.map(c=>c[1]).join(' '))} Lo completa el capitán del evento${cp?` (${esc(cp.nombre)})`:''}.</span></div><div class="d24fb"><a class="d24b" href="${esc(wa26(cp?.telefono,txt))}" target="_blank" rel="noopener">${sv18('wa',18)} Avisar al capitán por WhatsApp</a></div>`}
 if(puedeAprobarFly26(p))return `<div class="d24aviso ok26b"><b>Listo para aprobar</b><span>Eres ${LIDER.includes(p.rol)?'capitán de la mesa':'capitán de Comunicaciones'}: puedes aprobarlo aquí mismo.</span></div><div class="d24fb"><button type="button" class="d24b" data-a="flyAprobar" data-id="${id}">Aprobar flyer</button></div>`;
 const txt=`Hola${co?' '+nom26(co):''}, el flyer de «${corto22(e.nombre)}» (${fdate(e.fecha)}) está listo para aprobar. Lo ves y lo apruebas en la plataforma, en Flyer y difusión. Gracias. — ${yoN}`;
 return `<div class="d24aviso"><b>Listo para aprobar</b><span>Lo aprueba ${co?esc(co.nombre)+', capitán de Comunicaciones':'el capitán de Comunicaciones'}. Pídeselo con un toque.</span></div><div class="d24fb"><a class="d24b" href="${esc(wa26(co?.telefono,txt))}" target="_blank" rel="noopener">${sv18('wa',18)} Pedir aprobación por WhatsApp</a></div>`}
{const lab0=laborDel24;
 laborDel24=function(ms,c){const k=d24Sub();const e=evDel24(ms,c);if(k!=='flyer'||!e||D24TOOL[c]!=='flyer')return lab0(ms,c);
  const p=idDel24().p;return `<div class="s22w d24">${headDel24(ms,c,e,1)}<h2 class="d24t">Flyer</h2><div class="d24fly">${flyerHTML(e,true)}</div>${flyBox26(e,p)}</div>`}}
{const tl0=toolsDel24;
 toolsDel24=function(c,e){let h=tl0(c,e);if(!e)return h;const hoy=today();
  if(c==='Comunicaciones'&&!flyAprobado(e)){const p=idDel24().p;const s=!oradorOK(e)?'En espera: el orador no ha confirmado':puedeAprobarFly26(p)?'Listo: puedes aprobarlo tú':'Pide la aprobación por WhatsApp';h=h.replace(/Aún sin aprobar · lo aprueba el capitán de Comunicaciones/,esc(s))}
  if(c==='Finanzas'&&!publicable(e)&&e.fecha>=hoy&&!h.includes('data-a="bolManual"')){const [m,q]=porQue26(e);h=dis26(P23.IC.costos,'Registrar venta en efectivo/Nequi',m,q)+h}
  if(c==='Logística'&&!aprobadoEv(e))h=dis26('qr','Registro en puerta','La ficha espera la aprobación de Finanzas','Se abre cuando Finanzas apruebe el presupuesto')+h;
  return h}}

// ---------------------------------------------------------------- 7 · DESHABILITADO, CON EL MOTIVO Y QUIÉN LO DESBLOQUEA
function porQue26(e){const k=estadoEv(e).k;const oc=coords23(e.mesaId,'Oradores')[0],cc=coords23(e.mesaId,'Comunicaciones')[0];
 if(k==='BORRADOR')return ['La ficha espera la aprobación de Finanzas','Se abre cuando Finanzas apruebe el presupuesto'];
 if(k==='CIERRE'||k==='CERRADO'||k==='CANCELADO')return ['La venta ya cerró',''];
 const q=[];if(!oradorOK(e))q.push('Oradores confirme al orador'+(oc?' ('+oc.nombre+')':''));if(!flyerOK(e))q.push('Comunicaciones apruebe el flyer'+(cc?' ('+cc.nombre+')':''));
 if(k==='PLANEACIÓN'){const f=faseEv(e);const n=(f.next||[]).find(t=>t.titulo!=='Oradores confirmados');return ['El evento está en Planeación','Se abre cuando '+q.concat(n?[`terminen la planeación (falta «${n.titulo}», de ${n.comite})`]:[]).join(', ').replace(/, ([^,]*)$/,' y $1')||'Se abre cuando terminen la planeación']}
 if(q.length)return ['Todavía no está a la venta','Se abre cuando '+q.join(' y ')];
 return ['Todavía no está a la venta','Se abre cuando el evento pase a Venta']}
const dis26=(ic,t,m,q)=>`<button type="button" class="d24tool dis26" disabled aria-disabled="true"><span class="d24ti">${sv18(ic,22)}</span><span class="d24tt"><b>${esc(t)}</b><span class="dis26m">${esc(m)}</span>${q?`<span class="dis26q">${esc(q)}</span>`:''}</span></button>`;
const bolNo26=e=>{if(e.fecha<today())return '';const [m,q]=porQue26(e);return `<button class="btn s dis26b" disabled aria-disabled="true" title="${esc(m+'. '+q)}">Registrar venta manual</button><span class="dis26t">${esc(m)}. ${esc(q)}.</span>`};

// ---------------------------------------------------------------- 6 · «HOY» ORDENADO POR FASE: DESPUÉS DEL EVENTO, PRIMERO EL CIERRE
function evCierre26(ms,c){const hoy=today();return S.eventos.filter(e=>e.mesaId===ms.id&&aprobadoEv(e)&&e.estado!=='CANCELADO'&&e.fecha<hoy&&e.fecha>=addDays(hoy,-14)&&(!c||comitesEv(e).includes(c))).sort((a,b)=>a.fecha<b.fecha?1:-1)}
function estCierre26(e){const pvs=lgPvsEv(e);const tieneCal=!!e.lugarId||pvs.length>0;
 const yaL=!e.lugarId||S.calificaciones.some(c=>c.eventoId===e.id&&c.tipo==='lugar');const yaP=pvs.every(p=>S.calificaciones.some(c=>c.eventoId===e.id&&c.refId===p.id));
 return{caja:comitesEv(e).includes('Finanzas')?!!lgCierre(e):null,pend:S.gastos.filter(g=>g.eventoId===e.id&&g.estado==='pendiente').length,
  eval:oraDeEv(e)?S.evaluaciones.some(x=>x.eventoId===e.id):null,cal:tieneCal?(yaL&&yaP):null,enc:S.encuestas?S.encuestas.filter(x=>x.eventoId===e.id).length:0,encEnv:!!e.encuesta26}}
const encURL26=e=>APP_URL+'#encuesta/'+encodeURIComponent(e.id);
function filasCierre26(e,quien,p){const st=estCierre26(e);const id=esc(e.id);const R=[];const ms=S.mesas.find(m=>m.id===e.mesaId);
 const fila=(t,s,b,hecho)=>R.push({t,s,b,hecho});
 const fin=quien==='Finanzas'||quien==='cap',or=quien==='Oradores'||quien==='cap',lg=quien==='Logística'||quien==='cap',enc=quien==='Comunicaciones'||quien==='cap';
 if(st.caja!=null&&fin){if(st.caja)fila('Caja cerrada','Finanzas ya cerró los números','',1);
  else if(quien==='cap'){const fc=coords23(e.mesaId,'Finanzas')[0];const txt=`Hola${fc?' '+nom26(fc):''}, ¿me ayudas a cerrar la caja de «${corto22(e.nombre)}» (${fdate(e.fecha)})? Es contar el efectivo y confirmar los gastos en la plataforma. Gracias.`;fila('Cerrar caja','La cierra Finanzas'+(fc?' · '+fc.nombre:''),`<a class="s22b sm" href="${esc(wa26(fc?.telefono,txt))}" target="_blank" rel="noopener">${sv18('wa',16)} Pedir a Finanzas</a>`)}
  else if(st.pend)fila(`Cerrar caja · primero ${pl(st.pend,'gasto','gastos')} por aprobar`,'Apruébalos o devuélvelos y cierra',`<button type="button" class="s22b pri" data-a="p23Ev" data-id="${id}" data-tab="gastos">Revisar gastos</button>`);
  else fila('Cerrar caja','Cuenta el efectivo y congela los números',`<button type="button" class="s22b pri" data-a="lgCerrar" data-id="${id}">Cerrar caja</button>`)}
 if(st.eval!=null&&or)fila(st.eval?'Orador evaluado':'Evaluar al orador',st.eval?'Ya quedó la evaluación':(e.orador||'')+' · 5 preguntas, 1 minuto',st.eval?'':`<button type="button" class="s22b${quien==='Oradores'?' pri':''}" data-a="evalOr" data-id="${id}">Evaluar</button>`,st.eval);
 if(st.cal!=null&&lg)fila(st.cal?'Lugar calificado':'Calificar lugar y proveedores',st.cal?'Gracias: ayuda a las otras mesas':(e.lugar||'Lugar')+' · estrellas de 1 a 5',st.cal?'':`<button type="button" class="s22b${quien==='Logística'?' pri':''}" data-a="lgCalificar" data-id="${id}">Calificar</button>`,st.cal);
 if(enc){const txt=`¡Gracias por venir a «${corto22(e.nombre)}»! Cuéntanos en 1 minuto cómo te fue: ${encURL26(e)}`;const hecho=st.enc>0;
  fila(hecho?`Encuesta · ${pl(st.enc,'respuesta','respuestas')}`:'Enviar la encuesta a los asistentes',hecho?'Sigue llegando: compártela otra vez si quieres':'Un enlace por WhatsApp, 1 minuto para responder',`<a class="s22b${hecho?'':quien==='Comunicaciones'?' pri':''}" data-a="enc26" data-id="${id}" href="${esc('https://wa.me/?text='+encodeURIComponent(txt))}" target="_blank" rel="noopener">${sv18('wa',16)} ${hecho?'Compartir':'Enviar'}</a>`,hecho&&st.encEnv)}
 return R}
function bloqueCierre26(ms,quien,p,c){const evs=evCierre26(ms,c);for(const e of evs){const R=filasCierre26(e,quien,p);const pend=R.filter(r=>!r.hecho);if(!pend.length)continue;
  const d=diff(today(),e.fecha);
  return `<section class="cierre26" aria-label="Cierre del evento"><div class="c26k">Primero · cierre del evento</div><h2>${esc(corto22(e.nombre))} <span>${esc(fdate(e.fecha))} · hace ${pl(d,'día','días')}</span></h2>
  <div class="c26l">${R.map((r,i)=>`<div class="c26r${r.hecho?' ok':''}"><span class="c26i" aria-hidden="true">${r.hecho?'✓':i+1}</span><span class="c26t"><b>${esc(r.t)}</b><span>${esc(r.s)}</span></span>${r.b||''}</div>`).join('')}</div></section>`}
 return ''}
// tareas que vencen hoy o ya vencieron: nunca quedan escondidas en «Ver todo lo demás»
function vencen26(ms,c,excl){const hoy=today();const ev=new Map(S.eventos.filter(e=>e.mesaId===ms.id&&aprobadoEv(e)&&e.estado!=='CANCELADO').map(e=>[e.id,e]));
 return S.tareas.filter(t=>t.comite===c&&ev.has(t.eventoId)&&t.estado==='pendiente'&&t.vence&&t.vence<=hoy&&!excl.has(t.titulo)).map(t=>({t,e:ev.get(t.eventoId)})).sort((a,b)=>String(a.t.vence).localeCompare(String(b.t.vence)))}
function venceTxt26(v){const d=diff(today(),v);return d<=0?'Vence hoy':d===1?'Venció ayer':'Venció hace '+d+' días'}
function hoy26(app){const t=tipo23();const ms=mesa();if(!ms)return;const p=yo18();
 if(t==='capcom'){const w=app.querySelector('.s22yo');if(!w||w.dataset.h26)return;w.dataset.h26=1;const c=com23();
  const quien=c;const blk=bloqueCierre26(ms,quien,p,c);const hd=w.querySelector('header.s22h');if(blk&&hd)hd.insertAdjacentHTML('afterend',blk);
  const vis=new Set([...w.querySelectorAll('.s22c h3,.s22r b')].map(x=>x.textContent.trim()));if(blk)vis.add('Cierre de caja');
  const V=vencen26(ms,c,vis);if(V.length){const h=`<h2 class="s22q">También vence${V.length>1?'n':''} <span class="s22n">${V.length}</span></h2><div class="s22list v26">${V.map(({t,e})=>`<div class="s22r urg"><span class="s22rt"><b>${esc(t.titulo)}</b><span>${esc(venceTxt26(t.vence))} · ${esc(corto22(e.nombre))}</span></span><button type="button" class="s22b sm" data-a="p23Ev" data-id="${esc(e.id)}" data-tab="checklist">Abrir</button></div>`).join('')}</div>`;
   const more=w.querySelector(':scope>details.s22more');if(more)more.insertAdjacentHTML('beforebegin',h);else w.insertAdjacentHTML('beforeend',h)}}
 else if(t==='capmesa'){const w=[...app.children].find(x=>x.querySelector&&x.querySelector('header'));if(!w||w.dataset.h26)return;w.dataset.h26=1;const blk=bloqueCierre26(ms,'cap',p,null);const hd=w.querySelector('header');if(blk&&hd)hd.insertAdjacentHTML('afterend',blk);
  // perseguir a un comité atrasado: WhatsApp ya escrito con las tareas vencidas
  w.querySelectorAll('.s22r.tap.urg[data-a=irCom]').forEach(b=>{const c=b.dataset.id;const x=chase26(ms,c);if(x)b.insertAdjacentHTML('afterend',`<div class="s22r ch26"><span class="s22rt"><span>${esc(x.s)}</span></span><a class="s22b sm" href="${esc(x.u)}" target="_blank" rel="noopener">${sv18('wa',16)} Escribir a ${esc(nom26(x.p))}</a></div>`)})}
 else if(t==='deleg'){const w=app.querySelector('.s22w.d24');if(!w||w.dataset.h26||location.hash.slice(1).split('/')[0]!=='yo'&&location.hash)return;w.dataset.h26=1;const c=com23();
  const blk=bloqueCierre26(ms,['Finanzas','Oradores','Logística','Comunicaciones'].includes(c)?c:'-',p,c);const anc=w.querySelector('.d24tools')||w.querySelector('h2.d24q');if(blk&&anc)anc.insertAdjacentHTML('beforebegin',blk);
  const vis=new Set([...w.querySelectorAll('.d24c h3')].map(x=>x.textContent.trim()));if(blk)vis.add('Cierre de caja');
  const V=vencen26(ms,c,vis);if(V.length){const all=w.querySelector('.d24all');const h=`<h2 class="d24q">También vence${V.length>1?'n':''} <span class="s22n">${V.length}</span></h2><div class="d24list v26">${V.map(({t,e})=>cardT24(t,e,1,evDel24(ms,c)?.id!==e.id)).join('')}</div>`;if(all)all.insertAdjacentHTML('beforebegin',h);else w.insertAdjacentHTML('beforeend',h)}}}
function chase26(ms,c){const hoy=today();const co=coords23(ms.id,c)[0];if(!co)return null;const ev=new Map(S.eventos.filter(e=>e.mesaId===ms.id&&aprobadoEv(e)&&e.estado!=='CANCELADO').map(e=>[e.id,e]));
 const V=S.tareas.filter(t=>t.comite===c&&ev.has(t.eventoId)&&t.estado==='pendiente'&&t.vence<hoy).sort((a,b)=>a.vence<b.vence?-1:1);if(!V.length)return null;
 const yo0=yo18();const e0=ev.get(V[0].eventoId);
 const txt=V.length===1?`Hola ${nom26(co)}, el *${V[0].titulo}* venció el ${fdate(V[0].vence)} (${corto22(e0.nombre)} · ${fdate(e0.fecha)}). ¿Me ayudas a ponerlo al día? Si ya está, márcalo en la plataforma. Gracias.${yo0?' — '+nom26(yo0):''}`
  :`Hola ${nom26(co)}, en ${c} tenemos ${V.length} tareas vencidas:\n${V.slice(0,6).map(t=>`• *${t.titulo}* (venció el ${fdate(t.vence)} · ${corto22(ev.get(t.eventoId).nombre)})`).join('\n')}${V.length>6?'\n…y '+(V.length-6)+' más':''}\n¿Me ayudas a ponerlas al día? Si ya están, márcalas en la plataforma. Gracias.${yo0?' — '+nom26(yo0):''}`;
 return {p:co,u:wa26(co.telefono,txt),s:`${pl(V.length,'tarea vencida','tareas vencidas')} · mensaje ya escrito`,txt}}

// ---------------------------------------------------------------- 8 · EVENTO RÁPIDO (3 pasos) Y SUGERENCIAS DE ORADOR
// quien crea el evento queda como capitán del evento (si es líder o capitán de comité); si no, el capitán de la mesa
function capCreador26(m){const p=yoMesa(m);return p&&(LIDER.includes(p.rol)||p.rol==='Coordinador de comité')?p.id:(capitan(m.id)?.id||'')}
// oradores que rechazaron o cancelaron: en el evento que se edita y en la mesa los últimos 14 días
function declinaron26(e){const lim=new Date(Date.now()-14*864e5).toISOString();const out=new Set();
 for(const x of S.eventos){if(!x.cambioOrador?.anterior)continue;if(x.id===S.wz?.id||x.id===e?.id||(x.mesaId===e?.mesaId&&(x.cambioOrador.cuando||'')>=lim))out.add(fold26(x.cambioOrador.anterior).replace(/^(diamante|platino|oro|plata)\s+/,''))}
 return out}
const declOra26=(o,D)=>[o.nombre,oraNombre(o)].some(n=>{const f=fold26(n).replace(/^(diamante|platino|oro|plata)\s+/,'');return D.has(f)});
function sugRows26(e,sel){const D=declinaron26(e);const L=bancoOrd(e).filter(x=>!declOra26(x.o,D));const sg=(L.filter(x=>x.sug).length?L.filter(x=>x.sug):L).slice(0,4);
 return sg.length?`<div class="sug26"><div class="sug26h">Sugeridos${NIVEL_PREF[e.tipo]?' · Nivel '+esc(NIVEL_PREF[e.tipo].join(' o ')):''}</div>${sg.map(({o,n})=>`<button type="button" class="sug26r${sel&&fold26(sel)===fold26(oraNombre(o))?' on':''}" data-a="${S.wz?'wzSug':'rap26Or'}" data-n="${esc(oraNombre(o))}"><span class="sug26a">${avOra(o,36)}</span><span class="sug26t"><b>${esc(o.nombre)}</b><span>${esc(jn(o.rango,o.ciudad,verNivel()&&n?.k&&n.k!=='Nuevo'?'Nivel '+n.k:''))}</span></span><span class="sug26u">Usar</span></button>`).join('')}</div>`:''}
{const wb0=wzBody;
 wzBody=function(e,p){let h=wb0(e,p);
  if(p===5){const mon=lgMonEv(e);h=h.replace(/<div class="field"><label for="w_moneda">Moneda<\/label><select id="w_moneda">[\s\S]*?<\/select><\/div>/,`<div class="field"><label for="w_moneda">Moneda</label><input id="w_moneda" value="${esc(mon)}" readonly aria-readonly="true"><div class="hp">${esc(MON26[mon]||mon)} · la de la mesa</div></div>`).replace('>Precio por entrada<',`>Precio por entrada (${esc(mon)})<`)}
  if(p===6){h=h.replace(/<div class="t2 xs">Sugeridos[\s\S]*?<\/div>/,'');h=sugRows26(e,e.orador)+h}
  if(p===8)h=h.replace(/Valores en ([A-Z]{3})\./,(m,c)=>`Valores en ${c} (${MON26[c]||c}).`);
  return h}}
const R26={};
function rapUlt26(ms,tipo){const L=S.eventos.filter(x=>x.mesaId===ms.id&&x.estado!=='CANCELADO'&&x.fecha&&(!tipo||x.tipo===tipo)&&x.id!==R26.id).sort((a,b)=>a.fecha<b.fecha?1:-1);return L.find(x=>x.estado!=='BORRADOR')||L[0]||null}
// primero los semanales que la mesa ya hace (Academia, Open), luego los que produce la mesa, al final los de la compañía
function rapTipos26(ms){const usados=[...new Set(S.eventos.filter(x=>x.mesaId===ms.id&&x.tipo&&x.fecha).sort((a,b)=>a.fecha<b.fecha?1:-1).map(x=>x.tipo))];
 const rk=t=>(SEMANAL22.includes(t)?0:2)+(usados.includes(t)?0:1)+(EMPRESA.includes(t)?4:0);
 return TIPOS_EV.filter(t=>usados.includes(t)||!EMPRESA.includes(t)).sort((a,b)=>rk(a)-rk(b)||usados.indexOf(a)-usados.indexOf(b))}
function rapFecha26(ms,tipo){const b=rapUlt26(ms,tipo);if(b&&SEMANAL22.includes(tipo))return fechaRepetir22(b);let f=addDays(today(),Math.max(7,MIN_DIAS[tipo]||7));if(b){const dw=new Date(b.fecha+'T12:00').getDay();while(new Date(f+'T12:00').getDay()!==dw)f=addDays(f,1)}return f}
function rapNuevo26(ms){const tipo=rapTipos26(ms)[0]||'academia';R26.ms=ms.id;R26.id=(isDemo(ms.id)?'demo-':'')+uid();R26.p=0;
 const b=rapUlt26(ms,tipo);R26.e={tipo,fecha:rapFecha26(ms,tipo),horaInicio:b?.horaInicio||'18:00',horaApertura:b?.horaApertura||'',lugarK:lugK26(ms,b),lugar:'',capacidad:'',orador:''}}
// el lugar de la última vez: la fila del directorio si está ahí; si no, «el de la última vez»
function lugK26(ms,b){if(!b||!b.lugar)return '';const v=b.lugarId&&S.lugares.find(x=>x.id===b.lugarId&&x.tipo!=='Virtual'&&lgNorm(x.ciudad)===lgNorm(ms.ciudad));return v?'l:'+v.id:'ult'}
function rapPintar26(){const f=$('#dlgForm');const ms=S.mesas.find(m=>m.id===R26.ms);if(!ms)return;const e=R26.e;const p=R26.p;const b=rapUlt26(ms,e.tipo);
 const T=['¿Qué evento y cuándo?','¿Dónde es?','¿Quién habla?'];let body='';
 if(p===0){body=`<div class="rap26t" role="radiogroup" aria-label="Tipo de evento">${rapTipos26(ms).slice(0,6).map(t=>`<label class="rap26c"><input type="radio" name="r26tipo" value="${t}" ${t===e.tipo?'checked':''}><span>${esc(CATALOGO[t].n)}</span></label>`).join('')}</div>
  <div class="g2w">${wf('r26f','Fecha',e.fecha,'date',`min="${today()}"`).replace(/w_r26f/g,'r26f')}${wf('r26h','Hora de inicio',e.horaInicio,'time').replace(/w_r26h/g,'r26h')}</div>
  <div id="r26plazo">${avisoPlazo({tipo:e.tipo,fecha:e.fecha})}</div>`}
 if(p===1){const L=S.lugares.filter(v=>v.tipo!=='Virtual'&&lgNorm(v.ciudad)===lgNorm(ms.ciudad)).sort((a,c)=>(c.id===b?.lugarId)-(a.id===b?.lugarId)||String(a.nombre).localeCompare(c.nombre));
  const row=(k,t,s)=>`<label class="rap26l"><input type="radio" name="r26lug" value="${esc(k)}" ${e.lugarK===k?'checked':''}><span><b>${esc(t)}</b>${s?`<span>${esc(s)}</span>`:''}</span></label>`;
  body=`<div class="rap26ls">${b&&b.lugar&&!L.some(v=>v.id===b.lugarId)?row('ult',b.lugar,jn('El de la última vez',b.capacidad?num(+b.capacidad)+' personas':'')):''}${L.slice(0,6).map(v=>row('l:'+v.id,v.nombre,jn(v.id===b?.lugarId?'El de la última vez':'',v.direccion,v.capacidad?num(+v.capacidad)+' personas':''))).join('')}${row('otro','Otro lugar','Escribe el nombre y la capacidad')}</div>
  <div id="r26otro" ${e.lugarK==='otro'?'':'hidden'}><div class="g2w">${wf('r26l','Lugar',e.lugar,'text','placeholder="Ej: Hotel Dann, salón Rubí"').replace(/w_r26l/g,'r26l')}${wf('r26c','Capacidad (personas)',e.capacidad,'number').replace(/w_r26c/g,'r26c')}</div></div>`}
 if(p===2){const ev={tipo:e.tipo,mesaId:ms.id};const dl=`<datalist id="r26dl">${bancoOrd(ev).map(({o})=>`<option value="${esc(oraNombre(o))}"></option>`).join('')}</datalist>`;
  const her=rapEv26(ms);const cap=S.personas.find(x=>x.id===her.capitanEv);
  body=`${sugRows26(ev,e.orador)}${dl}${wf('r26o','O escribe el nombre',e.orador,'text','list="r26dl" placeholder="Nombre del orador"').replace(/w_r26o/g,'r26o')}
  <details class="rap26h"><summary>Lo demás se copia ${b?'de «'+esc(corto22(b.nombre))+'» ('+esc(fdate(b.fecha))+')':'con valores por defecto'}</summary><div class="fg">${[['Formato',her.formato],['Boletería',her.modo==='gratis'?'Gratis':her.precio?monE(her.precio,her.moneda):'Por definir'],['Meta',her.meta?pl(+her.meta,'persona','personas'):'Por definir'],['Comités',pl((her.comites||[]).length,'comité','comités')],['Capitán del evento',cap?.nombre||'—'],['Presupuesto',her.presupuesto?.listo?monE(presTotal(her),her.moneda):'Por definir']].map(([k,v])=>`<div><div class="t2 xs">${esc(k)}</div><div>${esc(v)}</div></div>`).join('')}</div><button type="button" class="btn s" data-a="rap26Full">Cambiar algo en la ficha completa</button></details>`}
 f.innerHTML=`<div class="wzh"><div style="display:flex;align-items:center;gap:8px"><span class="eb g" style="flex:1;white-space:nowrap">Evento rápido · ${p+1} de 3</span><button type="button" class="btn s gh" data-a="rap26Full">Ficha completa</button></div><div class="wzbar" role="progressbar" aria-valuemin="1" aria-valuemax="3" aria-valuenow="${p+1}" aria-label="Avance"><i style="width:${(p+1)/3*100}%"></i></div><h2 id="dlgT" style="font-size:22px;margin-top:14px">${esc(T[p])}</h2></div>
 <div class="dbd wzb">${body}<div class="err" id="wErr" role="alert" style="color:var(--bad);font-size:14px"></div></div>
 <div class="df wzf">${p?'<button type="button" class="btn" data-a="rap26Atras">Atrás</button>':'<button type="button" class="btn gh" data-close>Cancelar</button>'}<span style="flex:1"></span><button type="submit" class="btn pri">${p<2?'Siguiente':'Enviar a Finanzas'}</button></div>`;
 f.querySelector('[data-close]')?.addEventListener('click',()=>$('#dlg').close());
 f.onsubmit=async ev=>{ev.preventDefault();rapLeer26();const er=rapValida26();if(er){$('#wErr').textContent=er;return}if(R26.p<2){R26.p++;rapPintar26();return}await rapEnviar26()}}
function rapLeer26(){const f=$('#dlgForm');const e=R26.e;const v=id=>{const x=$('#'+id);return x?x.value.trim():undefined};
 if(R26.p===0){const t=f.querySelector('input[name=r26tipo]:checked')?.value;if(t)e.tipo=t;if(v('r26f')!==undefined)e.fecha=v('r26f');if(v('r26h')!==undefined)e.horaInicio=v('r26h')}
 if(R26.p===1){const k=f.querySelector('input[name=r26lug]:checked')?.value;if(k)e.lugarK=k;if(v('r26l')!==undefined)e.lugar=v('r26l');if(v('r26c')!==undefined)e.capacidad=v('r26c')}
 if(R26.p===2){if(v('r26o')!==undefined)e.orador=v('r26o')}}
function rapValida26(){const e=R26.e;
 if(R26.p===0){if(!e.tipo)return 'Elige el tipo de evento.';if(!e.fecha)return 'Pon la fecha.';if(e.fecha<today())return 'Esa fecha ya pasó.';if(!e.horaInicio)return 'Pon la hora de inicio.'}
 if(R26.p===1){if(!e.lugarK)return 'Elige el lugar.';if(e.lugarK==='otro'){if(!e.lugar)return 'Escribe el nombre del lugar.';if(!(+e.capacidad>0))return 'Pon la capacidad del lugar.'}}
 if(R26.p===2&&!e.orador)return 'Elige o escribe el orador.';return ''}
// el evento completo: lo de los 3 pasos + lo heredado del último evento de ese tipo (o valores por defecto)
function rapEv26(ms){const r=R26.e;const b=rapUlt26(ms,r.tipo);const b2=b||rapUlt26(ms,null);const mon=mon26(ms);
 const e={mesaId:ms.id,estado:'BORRADOR',creado:today(),tareasCreadas:false,delegados:{},moneda:mon,oradorConfirmado:false,nombreAuto:true,tipo:r.tipo,organizador:orgDef(r.tipo),organizadorTocado:true,formato:'Presencial',rapido26:true};
 if(b){for(const k of ['organizador','meta','modo','precio','cupos','comites','visita'])if(b[k]!==undefined)e[k]=JSON.parse(JSON.stringify(b[k]));if(b.formato&&b.formato!=='Virtual')e.formato=b.formato;e.repiteDe=b.id}
 else if(b2){for(const k of ['meta','modo','precio'])if(b2[k]!==undefined)e[k]=b2[k]}
 if(!e.comites)e.comites=comitesDef(r.tipo);if((b?.moneda||b2?.moneda)&&(b||b2).moneda!==mon&&e.precio)e.precio=r26(lgConv(e.precio,(b||b2).moneda,mon));
 e.fecha=r.fecha;e.horaInicio=r.horaInicio;e.hora=h12(r.horaInicio);
 const ap=b?.horaApertura&&b?.horaInicio?(()=>{const m=x=>{const [H,M]=x.split(':').map(Number);return H*60+M};const d=m(b.horaInicio)-m(b.horaApertura);const t=Math.max(0,m(r.horaInicio)-d);return pad(Math.floor(t/60))+':'+pad(t%60)})():(()=>{const [H,M]=r.horaInicio.split(':').map(Number);const t=Math.max(0,H*60+M-30);return pad(Math.floor(t/60))+':'+pad(t%60)})();e.horaApertura=ap;
 if(r.lugarK==='ult'&&b){for(const k of ['lugar','direccion','piso','capacidad','lugarId','lugarCiudad'])if(b[k]!==undefined)e[k]=b[k];
  if(!(+e.capacidad>0)){const v=S.lugares.find(x=>x.id===b.lugarId)||S.lugares.find(x=>lgNorm(x.nombre)===lgNorm(b.lugar));e.capacidad=+v?.capacidad||+b.cupo||+b.cupos||+b.meta||0}}
 else if(r.lugarK&&r.lugarK.startsWith('l:')){const v=S.lugares.find(x=>x.id===r.lugarK.slice(2));if(v){e.lugarId=v.id;e.lugar=v.nombre;e.lugarCiudad=v.ciudad||'';e.direccion=v.direccion||'';e.piso=v.piso||'';e.capacidad=+v.capacidad||0}}
 else if(r.lugarK==='otro'){e.lugar=r.lugar;e.capacidad=+r.capacidad||0;e.lugarId=''}
 if(!e.meta&&e.capacidad)e.meta=Math.round(e.capacidad*.8);
 e.orador=r.orador;const o=oraPorNombre(r.orador);e.oradorId=o?.id||'';e.oradorSuplente='';e.oradorSuplenteId='';if(o&&o.ciudad)e.visita=lgNorm(o.ciudad)!==lgNorm(ms.ciudad);
 e.capitanEv=capCreador26(ms);
 if(b?.presupuesto)e.presupuesto={items:Object.assign({},b.presupuesto.items||{}),listo:true,total:presTotal(b),nota:''};
 else{const ref=lgRefs({ciudad:ms.ciudad,tipo:r.tipo,mon});const items={};for(const [k] of PRES_ITEMS)items[k]=ref.n&&ref.rub[k]?.avg?Math.round(ref.rub[k].avg/1000)*1000:0;e.presupuesto=ref.n?{items,listo:true,total:Object.values(items).reduce((a,x)=>a+x,0),nota:'Referencia del promedio de la ciudad'}:{items,listo:false,total:0,nota:''}}
 if(e.presupuesto&&b&&b.moneda&&b.moneda!==mon){for(const k of Object.keys(e.presupuesto.items))e.presupuesto.items[k]=r26(lgConv(e.presupuesto.items[k],b.moneda,mon));e.presupuesto.total=PRES_ITEMS.reduce((a,[k])=>a+(+e.presupuesto.items[k]||0),0)}
 e.nombre=autoNombre(e);return e}
const PASO26={'tipo de evento':0,organizador:1,formato:2,fecha:3,'hora de inicio':3,lugar:4,capacidad:4,'enlace o plataforma':4,'meta de asistentes':5,'modo de boletería':5,precio:5,'número de cupos':5,'orador titular':6,'capitán del evento':7,'comités':7,presupuesto:8};
async function rapEnviar26(){const ms=S.mesas.find(m=>m.id===R26.ms);if(!ms)return;const e=rapEv26(ms);const fal=fichaFalta(e);
 S.wz={id:R26.id,e,p:WZ.length-1,ya:false,guardado:false};
 if(fal.length){const p=Math.min(...fal.map(x=>PASO26[x]??9));S.wz.p=p;$('#dlg').classList.add('wzd');wzPintar();$('#wErr').textContent='Falta: '+fal.join(', ')+'. Complétalo aquí y sigue.';return}
 await wzEnviar()}
Object.assign(A,{
 rap26:()=>{const ms=mesa();if(!ms){toast('Elige una mesa primero.');return}if(!needM(ms))return;rapNuevo26(ms);const d=$('#dlg');d.classList.remove('wzd');S.wz=null;rapPintar26();if(!d.open)d.showModal()},
 rap26Atras:()=>{rapLeer26();R26.p=Math.max(0,R26.p-1);rapPintar26()},
 rap26Or:el=>{const i=$('#r26o');if(i)i.value=el.dataset.n;R26.e.orador=el.dataset.n;$('#dlgForm').querySelectorAll('.sug26r').forEach(b=>b.classList.toggle('on',b===el));const er=$('#wErr');if(er)er.textContent=''},
 rap26Full:()=>{const ms=S.mesas.find(m=>m.id===R26.ms);if(!ms)return;rapLeer26();const e=rapEv26(ms);S.wz={id:R26.id,e,p:Math.min(R26.p*3+3,WZ.length-1),ya:false,guardado:false};$('#dlg').classList.add('wzd');wzPintar()},
 f26Share:el=>{const e=S.eventos.find(x=>x.id===el.dataset.id);if(e)share26(e,el)},
 enc26:el=>{const e=S.eventos.find(x=>x.id===el.dataset.id);if(e&&!e.encuesta26&&(isDemo(e.id)||S.db))upd('eventos',e.id,{encuesta26:{cuando:new Date().toISOString()}}).catch(()=>{})},
 esc26Pick:el=>{if(BOL.esc)BOL.esc.res=null;escProcesar(el.dataset.id)}});
document.addEventListener('change',ev=>{const t=ev.target;if(!t.closest||!t.closest('#dlgForm')||S.wz)return;
 if(t.name==='r26lug'){R26.e.lugarK=t.value;const o=$('#r26otro');if(o)o.hidden=t.value!=='otro';if(t.value==='otro')$('#r26l')?.focus()}
 if(t.name==='r26tipo'){const ms=S.mesas.find(m=>m.id===R26.ms);R26.e.tipo=t.value;if(ms){R26.e.fecha=rapFecha26(ms,t.value);const b=rapUlt26(ms,t.value);if(b?.horaInicio)R26.e.horaInicio=b.horaInicio;R26.e.lugarK=lugK26(ms,b);const fi=$('#r26f'),hi=$('#r26h');if(fi)fi.value=R26.e.fecha;if(hi)hi.value=R26.e.horaInicio}const x=$('#r26plazo');if(x)x.innerHTML=avisoPlazo({tipo:R26.e.tipo,fecha:R26.e.fecha})}
 if(t.id==='r26f'){R26.e.fecha=t.value;const x=$('#r26plazo');if(x)x.innerHTML=avisoPlazo({tipo:R26.e.tipo,fecha:t.value})}});
// en la ficha completa también: sugerencias como filas grandes (wzSug ya existe y llena el campo)
document.addEventListener('click',ev=>{const b=ev.target.closest&&ev.target.closest('#dlgForm .sug26r[data-a=wzSug]');if(!b)return;setTimeout(()=>{$('#dlgForm').querySelectorAll('.sug26r').forEach(x=>x.classList.toggle('on',x===b))},0)});

// ---------------------------------------------------------------- 10 · CARGA VISIBLE Y ESCRITURAS EN LOTE
// cualquier diálogo: al enviar, el botón muestra un indicador y se bloquea hasta que termina (se pinta antes del trabajo pesado)
document.addEventListener('submit',ev=>{const f=ev.target;if(f.id!=='dlgForm'||S.wz)return;const h=f.onsubmit;if(typeof h!=='function'||h.__w26)return;
 const b=ev.submitter||f.querySelector('[type=submit]');
 const w=async function(e2){e2.preventDefault();if(b){b.classList.add('busy26');b.setAttribute('aria-busy','true')}await frame26();try{return await h.call(this,e2)}finally{if(b){b.classList.remove('busy26');b.removeAttribute('aria-busy')}if(f.onsubmit===w)f.onsubmit=h}};
 w.__w26=1;f.onsubmit=w},true);
// «Aprobar y lanzar»: las ~60 tareas y los avisos se escriben en lote; se mezcla y se pinta UNA vez al final
const B26={on:false};
{const ap0=aprobarEv,cr0=crearTareas;
 crearTareas=async function(e){
  if(!isDemo(e.id)&&!isDemo(e.mesaId)&&S.db&&typeof S.db.batch==='function'){const hoy=today();const max=Math.max(1,...comitesEv(e).flatMap(c=>checkEv(e,c).map(([,o])=>-o)));const bt=S.db.batch();
   for(const c of comitesEv(e))for(const [t,o] of checkEv(e,c))bt.set(S.db.collection('tareas').doc(e.id+'-'+c.slice(0,3)+'-'+t.length+o),{eventoId:e.id,mesaId:e.mesaId,comite:c,titulo:t,vence:venceTarea(e,o,max,hoy),estado:'pendiente'});
   await bt.commit();await upd('eventos',e.id,{tareasCreadas:true})}
  else await cr0(e);
  if(B26.on&&B26.mix)B26.mix()};
 aprobarEv=async function(e,q){if(B26.on)return ap0(e,q);const r0=render,m0=mix;B26.on=true;B26.mix=m0;render=function(){};mix=function(){};
  try{return await ap0(e,q)}finally{mix=m0;render=r0;B26.on=false;B26.mix=null;mix();setTimeout(render)}}}

// ---------------------------------------------------------------- puerta: buscar la boleta por nombre o documento; lector QR guardado para sin internet
document.addEventListener('submit',ev=>{if(ev.target.id!=='escMan')return;const i=$('#escIn');const t=(i?.value||'').trim();if(!t)return;
 if(/^(LA-?)?[A-HJ-NP-Z2-9]{6}$/i.test(t)&&/\d/.test(t)&&!/^\d+$/.test(t)){if(!/^LA-/i.test(t))i.value='LA-'+t.replace(/^LA/i,'');return}
 if(/^LA-|boleta\/|^https?:|#/i.test(t)||t.length>30)return;
 ev.preventDefault();ev.stopImmediatePropagation();const root=$('#esc');const eid=root?.dataset.eid;if(!eid)return;const q=fold26(t).replace(/\s+/g,' ');const dig=t.replace(/\D/g,'');
 let L=S.registros.filter(r=>r.eventoId===eid).map(r=>({n:r.nombre,d:String(r.documento||''),c:r.codigoBoleta,an:!!r.anulada,dentro:bolEntraron(r),p:r.personas||1,k:r.entrada}));
 if(bolOffline()){const Lb=bolLista(eid);if(Lb)L=Object.values(Lb.items).map(x=>({n:x.n||'',d:String(x.d||''),c:x.c,an:!!x.a,dentro:x.x?0:0,p:x.p||1,k:x.k||''}))}
 const M=L.filter(x=>/^\d{3,}$/.test(t.replace(/[\s.]/g,''))?(dig.length>=3&&x.d.replace(/\D/g,'').endsWith(dig.slice(-Math.min(dig.length,6)))):fold26(x.n).includes(q)||q.split(' ').every(w=>w&&fold26(x.n).includes(w))).slice(0,8);
 if(BOL.esc)BOL.esc.res=null;const box=$('#escRes');if(!box)return;
 box.innerHTML=M.length?`<div class="escres bus26"><div class="escn">${pl(M.length,'boleta encontrada','boletas encontradas')} para «${esc(t)}»</div><div class="escd">Pide el documento y verifica que sea la persona.</div>${M.map(x=>`<button type="button" class="bus26r" data-a="esc26Pick" data-id="${esc(x.c)}"${x.an?' disabled':''}><span><b>${esc(x.n)}</b><span>${esc(jn(x.d?'Doc. ···'+last4(x.d):'',x.k,x.an?'ANULADA':x.dentro?'ya entró':'no ha entrado'))}</span></span><span class="bus26b">${x.an?'Anulada':'Verificar'}</span></button>`).join('')}</div>`
  :`<div class="escres bus26 no"><div class="escn">No encontramos a nadie con «${esc(t)}» en este evento</div><div class="escd">Revisa cómo se escribe o busca por el número de documento. Si pagó en efectivo, pregúntale a Finanzas.</div><button class="btn gh escbtn2" data-a="escOtra">Buscar otra vez</button></div>`},true);
{const JQ='https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js';
 const cargar=()=>{if(window.jsQR)return;try{const c=localStorage.getItem('la-jsqr26');if(c){const s=document.createElement('script');s.textContent=c;document.head.appendChild(s)}}catch(_){}};
 const guardar=()=>{if('BarcodeDetector' in window||!navigator.onLine)return;try{if(localStorage.getItem('la-jsqr26'))return}catch(_){return}fetch(JQ).then(r=>r.ok?r.text():'').then(t=>{if(t&&t.length>1000)try{localStorage.setItem('la-jsqr26',t)}catch(_){}}).catch(()=>{})};
 P23.qr26={cargar,guardar};
 const bd0=A.bolDescargar;A.bolDescargar=async el=>{guardar();return bd0(el)}}

// ---------------------------------------------------------------- 9 y 10 · TEXTOS, TOQUES, ETIQUETAS (después de pintar)
const TXT26=[[/Malla de oradores propuesta/g,'Propuesta de oradores por evento'],[/Malla de oradores/g,'Oradores por evento'],[/\bMalla\b/g,'Oradores por evento'],[/Túnel de procesos/g,'Avance del evento'],[/Panel de salud/g,'Charla de bienestar'],[/\bD(-|−)(\d+)\b/g,'$2 días antes']];
function txt26(root){if(!root||!/Malla|Túnel|Panel de salud|\bD[-−]\d/.test(root.textContent||''))return;const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);const L=[];while(w.nextNode())L.push(w.currentNode);
 for(const n of L){let v=n.nodeValue;if(!/Malla|Túnel|Panel de salud|D[-−]\d/.test(v))continue;for(const [a,b] of TXT26)v=v.replace(a,b);n.nodeValue=v}}
function post26(app){const t=tipo23();const b=document.body;const v=h023();
 b.classList.toggle('m26',MESA_T23.includes(t)&&enMesa());b.classList.toggle('dbg26',DEBUG26);
 // WhatsApp solo con ícono: con su palabra
 app.querySelectorAll('a[aria-label^="WhatsApp"]').forEach(a=>{if(!a.textContent.trim()&&!a.querySelector('.wa26t')){a.insertAdjacentHTML('beforeend','<span class="wa26t">WhatsApp</span>');a.classList.add('wa26')}});
 // pestañas del evento con el nombre de lo que tienen
 const evt=app.querySelector('.s22evt');if(evt){const sub=app.querySelector('.s22sub');const ks=sub?[...sub.querySelectorAll('[data-a=evTab]')].map(x=>x.dataset.id):[];
  evt.querySelectorAll('[data-a=evTab]').forEach(x=>{const k=x.dataset.id;if(k==='entradas'||k==='flyer'){const hasF=ks.includes('flyer')||k==='flyer',hasE=ks.includes('entradas')||(k==='entradas'&&!ks.length);x.textContent=hasF&&hasE?'Entradas y flyer':hasF?'Flyer y difusión':'Entradas'}});
  if(sub){sub.querySelectorAll('[data-a=evTab][data-id=flyer]').forEach(x=>x.textContent='Flyer y difusión');if(sub.querySelectorAll('[data-a=evTab]').length<2&&evt.querySelector('[aria-selected=true]')?.textContent!=='Cierre')sub.remove()}}
 // flyer del capitán de Comunicaciones: compartir la imagen
 app.querySelectorAll('.fy-btns').forEach(x=>{const e=evento();if(!e||x.querySelector('[data-a=f26Share]')||!x.querySelector('[data-a=flyDesc],[data-a=flyIr],[data-a=flyAprobar],label input#upFly'))return;if(flyAprobado(e))x.insertAdjacentHTML('afterbegin',`<button type="button" class="btn pri s" data-a="f26Share" data-id="${esc(e.id)}">Compartir imagen</button>`)});
 // perseguir comité desde su tablero: WhatsApp con las tareas vencidas
 if(v==='comite'&&enMesa()){const ms=mesa();const c=S.com;if(ms&&c){const x=chase26(ms,c);if(x)app.querySelectorAll('a.igw,a.wa26').forEach(a=>{const card=a.closest('.igc,.rw');if(card&&card.textContent.includes(x.p.nombre))a.href=x.u})}}
 // evento rápido junto a «crear evento»
 if(t==='capmesa'||(t==='capcom'&&false)){app.querySelectorAll('[data-a=nuevoEvento]').forEach(n=>{if(n.previousElementSibling?.dataset?.a==='rap26'||n.dataset.r26)return;n.dataset.r26=1;const pri=n.classList.contains('pri');
  n.insertAdjacentHTML('beforebegin',`<button type="button" class="${pri?'btn pri s22pri':n.className.includes('s22lk')?'s22lk r26b':'btn s pri'}" data-a="rap26">⚡ Evento rápido · 3 pasos</button>`);
  if(pri){n.classList.remove('pri');n.classList.add('r26sec')}if(/Crear evento|Nuevo evento|\+ Crear evento/i.test(n.textContent))n.textContent='Ficha completa'})}
 // ROYAL › Mesas: el tipo de mesa con su nombre
 app.querySelectorAll('.p23mc .typ').forEach(x=>{if(/^[ABC]$/.test(x.textContent.trim())){x.title='Tipo de mesa '+x.textContent.trim();x.textContent='Tipo '+x.textContent.trim()}});
 if(!DEBUG26){app.querySelectorAll('[data-a=flyWebm],[data-bol=simoff]').forEach(x=>(x.closest('label')||x).remove());app.querySelectorAll('.fy-vw .t3.xs').forEach(x=>{if(/Remotion/.test(x.textContent))x.remove()})}
 if(v==='escaner'){const l=app.querySelector('label[for=escIn]');if(l)l.textContent='¿No lee el QR? Escribe el código, el nombre o el documento';const i=$('#escIn');if(i){i.placeholder='LA-XXXXXX, nombre o documento';i.setAttribute('autocapitalize','off')}P23.qr26.cargar();P23.qr26.guardar()}
 txt26(app);txt26($('#nav'));txt26($('#tabbar'))}
new MutationObserver(()=>{txt26($('#dlgForm'));if(!DEBUG26)$('#dlgForm')?.querySelectorAll('[data-bol=simoff]').forEach(x=>(x.closest('label')||x).remove())}).observe($('#dlgForm'),{childList:true});
A.editMesa=()=>{const m=mesa();if(!m||!(isDemo(m.id)||need()))return;const MO=['Según el país ('+lgMonMesa(m)+')'].concat(MONEDAS.map(monTxt26));
 form('Editar mesa',[{k:'nombre',l:'Nombre',v:m.nombre,req:1},{k:'ciudad',l:'Ciudad',v:m.ciudad},{k:'pais',l:'País',v:m.pais},{k:'moneda',l:'Moneda de la mesa',opts:MO,v:m.moneda?monTxt26(m.moneda):MO[0],hp:'Gastos, boletería, caja, presupuesto y flyer usan esta moneda. ROYAL la convierte a US$ para los totales. Los eventos ya creados conservan la suya.'},{k:'tipo',l:'Tipo de mesa',opts:['A','B','C'],v:m.tipo,hp:'A: ciudades donde la compañía hace Súper Sábado y Open. B y C: la mesa produce sus eventos.'},{k:'segmento',l:'¿Quiénes conforman la mesa?',opts:SEGMENTOS,v:m.segmento||SEGMENTOS[0]},{k:'diamante',l:'Diamante responsable',v:m.diamante}],'Guardar',async o=>{o.moneda=o.moneda.startsWith('Según')?'':o.moneda.slice(0,3);await upd('mesas',m.id,o);toast('Mesa actualizada · moneda '+mon26(Object.assign({},m,o)))})};
{const mas0=masHTML18;masHTML18=function(){let h=mas0();const t=tipo23();const ms=mesa();
  if(t==='capmesa'&&ms)h=h.replace('<div class="shs">Cuenta</div>',`<div class="shs">Mesa</div><div class="shg">${qrow18('type="button" data-a="editMesa"',P23.IC.costos,'Moneda de la mesa · '+mon26(ms),MON26[mon26(ms)]||'','button')}</div><div class="shs">Cuenta</div>`);
  return h}}

// ---------- envoltura final de render() ----------
{const render25b=render;
 render=function(){render25b();
  try{const b=document.body;if(!S.loaded||b.classList.contains('gate')||b.classList.contains('pub'))return;const app=$('#app');if(!app)return;
   post26(app);if(h023()==='yo'||!location.hash)hoy26(app)}catch(err){console.warn('r26',err)}}}
