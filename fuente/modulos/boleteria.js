// ===== Sprint 4: Boletería segura (boletas firmadas, vista de boleta, escáner, modo sin internet, ventas manuales) =====
// Reemplaza regRows y renderPagina. Envuelve render() para las rutas #boleta/<token> y #escaner/<eventoId>
// y para pintar el panel de boletería en Evento › Entradas y check-in. Sobrescribe la acción A.checkin.
// No toca flyerHTML, flyerPNG ni flyerTab (son del módulo de flyer).
//
// SEGURIDAD — LEER ANTES DE PASAR A PRODUCCIÓN
// · Cada boleta lleva un token = base64url(JSON del contenido) + "." + firma HMAC-SHA256 (Web Crypto).
// · En este PROTOTIPO el secreto de cada evento se guarda en la colección "llaves" de la base y la firma y la
//   verificación ocurren en el navegador. Eso NO es seguro: cualquiera que lea la base podría firmar boletas.
// · En PRODUCCIÓN el secreto vive solo en el servidor (Edge Function / variable secreta), nunca se envía al
//   navegador, y emitir, firmar, verificar y registrar la entrada son llamadas a esa función.
// · El modo sin internet solo guarda el hash de cada token (no el secreto): sirve para detectar boletas alteradas
//   sin poder fabricar boletas nuevas.

// Colecciones nuevas sin reescribir COLS/D/S (así no choca con otros módulos que editan esas líneas)
['llaves','rechazos'].forEach(c=>{if(!COLS.includes(c))COLS.push(c);D[c]=D[c]||[];S.R[c]=S.R[c]||[];S[c]=S[c]||[]});
const BOL={claves:{},crypto:{},tok:{},vista:{},esc:null,stream:null,busy:false};
const MEDIOS=[['efectivo','Efectivo'],['nequi','Nequi'],['daviplata','Daviplata']];
const MEDIO_L={efectivo:'Efectivo',nequi:'Nequi',daviplata:'Daviplata',linea:'En línea'};
const MOTIVO_L={formato:'No se pudo leer la boleta',firma:'La firma no coincide: boleta alterada o falsa',evento:'Es de otro evento',noexiste:'La boleta no existe',anulada:'Boleta anulada',sinlista:'Sin lista para modo sin internet',sincro:'Entrada duplicada al sincronizar'};

// ---------- utilidades de cifrado ----------
const b64u=bytes=>{const a=new Uint8Array(bytes);let s='';for(let i=0;i<a.length;i++)s+=String.fromCharCode(a[i]);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const unb64u=s=>{s=String(s).replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const b=atob(s);return Uint8Array.from(b,c=>c.charCodeAt(0))};
const enc=s=>new TextEncoder().encode(s);
const last4=d=>String(d||'').replace(/\D/g,'').slice(-4);
const sha=async s=>b64u(await crypto.subtle.digest('SHA-256',enc(s)));
const bolCod=()=>{const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';const r=crypto.getRandomValues(new Uint8Array(6));return 'LA-'+Array.from(r,x=>A[x%A.length]).join('')};
const bolUrl=tok=>APP_URL+'#boleta/'+tok;
const bolDisp=()=>ls.get('la-bol-disp')||'Puerta 1';
const bolOffline=()=>!!S.bolSimOff||!navigator.onLine;
// upd/put lanzan error síncrono si no hay base (sin sesión): esto lo vuelve una promesa que no rompe
const bolSeguro=f=>{try{return Promise.resolve(f()).catch(()=>{})}catch(e){return Promise.resolve()}};
const horaHM=iso=>{try{return new Date(iso).toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit',hour12:false})}catch(e){return ''}};

// Secreto por evento. PROTOTIPO: en producción esto NO existe en el cliente (ver nota arriba).
async function bolClave(eid,crear){
 let sec=BOL.claves[eid]||S.llaves.find(k=>k.eventoId===eid)?.secreto;
 if(!sec){if(!crear)return null;
  if(!BOL.claves['p'+eid])BOL.claves['p'+eid]=(async()=>{const e=S.eventos.find(x=>x.id===eid);const s=b64u(crypto.getRandomValues(new Uint8Array(32)));
   await put('llaves',eid,{eventoId:eid,mesaId:e?.mesaId||'',secreto:s,creado:new Date().toISOString()});BOL.claves[eid]=s;return s})();
  sec=await BOL.claves['p'+eid]}
 const ck=eid+'|'+sec;if(!BOL.crypto[ck])BOL.crypto[ck]=crypto.subtle.importKey('raw',unb64u(sec),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
 return BOL.crypto[ck];
}
const bolPayload=r=>({t:r.id,e:r.eventoId,n:r.nombre||'',d:last4(r.documento),p:r.personas||1,k:r.entrada||'',i:Math.floor(Date.parse(r.creado||0)/1000)||0});
async function bolFirmar(p){const key=await bolClave(p.e,true);const b=b64u(enc(JSON.stringify(p)));return b+'.'+b64u(await crypto.subtle.sign('HMAC',key,enc(b)))}
// Token de un registro: el guardado o, para boletas anteriores al Sprint 4, uno determinístico con los mismos datos.
async function bolToken(r){if(r.token)return r.token;const k=r.id+'|'+(BOL.claves[r.eventoId]||S.llaves.find(x=>x.eventoId===r.eventoId)?.secreto||'');if(!BOL.tok[k])BOL.tok[k]=bolFirmar(bolPayload(r));return BOL.tok[k]}
function bolParse(tok){try{tok=String(tok||'').trim();const i=tok.indexOf('.');if(i<1)return null;const b=tok.slice(0,i),sig=tok.slice(i+1);if(!/^[A-Za-z0-9_-]+$/.test(b)||!/^[A-Za-z0-9_-]{20,}$/.test(sig))return null;const p=JSON.parse(new TextDecoder().decode(unb64u(b)));if(!p||typeof p!=='object'||!p.t||!p.e)return null;return{b,sig,p}}catch(e){return null}}
async function bolFirmaOK(x,eid){const key=await bolClave(eid,false);if(!key)return false;try{return await crypto.subtle.verify('HMAC',key,unb64u(x.sig),enc(x.b))}catch(e){return false}}
// Del texto leído (enlace completo, token o código LA-XXXXXX) saca el token
const bolExtraer=v=>{v=String(v||'').trim();const i=v.indexOf('#boleta/');if(i>=0)v=v.slice(i+8);try{v=decodeURIComponent(v)}catch(e){}return v};

// ---------- estado de una boleta ----------
const bolEntraron=r=>r.entraron!=null?+r.entraron:(r.checkin?(r.personas||1):0);
const bolUsos=r=>(r.ingresos||[]).slice().reverse();
const bolUltimo=r=>bolUsos(r)[0]||(r.checkin&&typeof r.checkin==='object'?r.checkin:null);
function bolEstado(r){if(!r)return{k:'mal',l:'No válida'};if(r.anulada)return{k:'mal',l:'Anulada'};const n=bolEntraron(r),p=r.personas||1;const u=bolUltimo(r);
 if(n>=p)return{k:'usa',l:'Usada'+(u?.cuando?' a las '+horaHM(u.cuando):'')};if(n>0)return{k:'par',l:'Entraron '+n+' de '+p};return{k:'ok',l:'Válida'}}

// ---------- emisión ----------
// Pasarela en línea: STUB. Pendiente elegir Wompi o Mercado Pago. En producción se crea la transacción en el
// servidor, el comprador paga en la pasarela y el webhook de pago confirmado llama a la Edge Function que emite
// la boleta firmada y la envía por WhatsApp (plantilla de utilidad) y correo.
async function cobrarEnLinea(e,entrada,comprador){
 await new Promise(r=>setTimeout(r,250));
 return{ok:true,pasarela:'simulada',ref:'SIM-'+Date.now().toString(36).toUpperCase(),monto:entrada.precio,moneda:e.moneda||'USD'};
}
// Emite una boleta firmada. "clave" evita duplicados si el formulario se envía dos veces.
async function bolEmitir(e,o){
 if(!e||!publicable(e))throw new Error('El evento no está a la venta.');
 if(o.clave){const ya=S.registros.find(r=>r.clave===o.clave&&r.eventoId===e.id);if(ya)return ya}
 const demo=isDemo(e.id)||isDemo(e.mesaId);const id=(demo?'demo-b':'b')+uid();
 const r=Object.assign({eventoId:e.id,mesaId:e.mesaId,nombre:'',documento:'',telefono:'',correo:'',codigo:'',aporte:'',entrada:'',personas:1,total:0,moneda:e.moneda||'',codigoBoleta:bolCod(),checkin:false,entraron:0,escaneos:0,creado:new Date().toISOString(),pago:'linea'},o,{id});
 r.token=await bolFirmar(bolPayload(r));delete r.id;
 await put('registros',id,r);
 return Object.assign({id},r);
}

// ---------- verificación ----------
// Resultado: {k:'ok'|'usa'|'mal', motivo, p (contenido), r (registro), tok, off}
async function bolVerificar(input,eid,opt={}){
 const off=opt.off!=null?opt.off:bolOffline();let tok=bolExtraer(input);
 if(/^LA-[A-Z0-9]{4,}$/i.test(tok)){const c=tok.toUpperCase();
  if(off){const L=bolLista(eid);const it=L&&Object.entries(L.items).find(([,x])=>x.c===c);if(!it)return{k:'mal',motivo:L?'noexiste':'sinlista',off};tok=it[1].tk||''}
  else{const r=S.registros.find(x=>x.eventoId===eid&&String(x.codigoBoleta).toUpperCase()===c);if(!r)return{k:'mal',motivo:'noexiste',off};tok=await bolToken(r)}}
 const x=bolParse(tok);if(!x)return{k:'mal',motivo:'formato',tok,off};const p=x.p;
 if(off){const L=bolLista(eid);if(!L)return{k:'mal',motivo:'sinlista',p,tok,off};
  if(p.e!==eid)return{k:'mal',motivo:'evento',p,tok,off,otro:S.eventos.find(z=>z.id===p.e)?.nombre||''};
  const it=L.items[p.t];if(!it)return{k:'mal',motivo:'noexiste',p,tok,off};
  if(await sha(tok)!==it.h)return{k:'mal',motivo:'firma',p,tok,off};
  if(it.a)return{k:'mal',motivo:'anulada',p,tok,off};
  if(it.x>=it.p)return{k:'usa',p,tok,off,it,quedan:0};
  return{k:'ok',p,tok,off,it,quedan:it.p-it.x}}
 if(p.e!==eid){const ok=await bolFirmaOK(x,p.e);return{k:'mal',motivo:ok?'evento':'firma',p,tok,off,otro:ok?(S.eventos.find(z=>z.id===p.e)?.nombre||''):''}}
 if(!await bolFirmaOK(x,eid))return{k:'mal',motivo:'firma',p,tok,off};
 const r=S.registros.find(z=>z.id===p.t);if(!r)return{k:'mal',motivo:'noexiste',p,tok,off};
 if(r.eventoId!==eid)return{k:'mal',motivo:'evento',p,r,tok,off};
 if(r.anulada)return{k:'mal',motivo:'anulada',p,r,tok,off};
 const n=bolEntraron(r),P=r.personas||1;if(n>=P)return{k:'usa',p,r,tok,off,quedan:0};
 return{k:'ok',p,r,tok,off,quedan:P-n};
}
// Escaneo completo: verifica, cuenta el escaneo y deja rastro de los rechazos
async function bolEscanear(input,eid){
 const v=await bolVerificar(input,eid);const ahora=new Date().toISOString(),por=bolDisp();
 const leido=v.p?'':String(input||'').trim().slice(0,24);
 if(v.off){if(v.it){v.it.s=(v.it.s||0)+1;bolGuardarLista(eid);bolCola({tipo:'escaneo',eventoId:eid,t:v.p.t,cuando:ahora,por})}if(v.k==='mal')bolCola({tipo:'rechazo',eventoId:eid,motivo:v.motivo,t:v.p?.t||'',n:v.p?.n||'',leido,cuando:ahora,por})}
 else{if(v.r){v.r.escaneos=(v.r.escaneos||0)+1;bolSeguro(()=>upd('registros',v.r.id,{escaneos:v.r.escaneos,ultimoEscaneo:{cuando:ahora,por}}))}
  if(v.k==='mal')bolRechazo({eventoId:eid,motivo:v.motivo,t:v.p?.t||'',n:v.p?.n||'',leido,cuando:ahora,por})}
 return v;
}
function bolRechazo(o){const e=S.eventos.find(x=>x.id===o.eventoId);const id=(isDemo(o.eventoId)?'demo-x':'x')+uid();return bolSeguro(()=>put('rechazos',id,Object.assign({mesaId:e?.mesaId||''},o)))}
// Registra la entrada de n personas (un solo uso; en boletas de grupo permite entrada parcial)
async function bolEntrar(v,n,eid){
 const ahora=new Date().toISOString(),por=bolDisp();n=Math.max(1,n|0);
 if(v.off){const L=bolLista(eid);const it=L&&L.items[v.p.t];if(!it||it.x+n>it.p)return{ok:false};it.x+=n;it.u={cuando:ahora,por};bolGuardarLista(eid);bolCola({tipo:'entrada',eventoId:eid,t:v.p.t,n,cuando:ahora,por});return{ok:true,off:true}}
 const r=S.registros.find(z=>z.id===v.p.t);if(!r||r.anulada)return{ok:false};const ya=bolEntraron(r),P=r.personas||1;if(ya+n>P)return{ok:false,usada:true};
 if(!isDemo(r.id)&&!need())return{ok:false};
 const ing=(r.ingresos||[]).concat([{cuando:ahora,por,n}]);
 await upd('registros',r.id,{entraron:ya+n,checkin:r.checkin&&typeof r.checkin==='object'?r.checkin:{cuando:ahora,por},ingresos:ing});
 return{ok:true};
}

// ---------- modo sin internet ----------
const bolLK=eid=>'la-bol-off-'+eid;
function bolLista(eid){if(BOL['L'+eid])return BOL['L'+eid];try{const L=JSON.parse(ls.get(bolLK(eid))||'null');if(L)BOL['L'+eid]=L;return L}catch(e){return null}}
function bolGuardarLista(eid){const L=BOL['L'+eid];if(L)ls.set(bolLK(eid),JSON.stringify(L))}
async function bolDescargar(eid){
 const regs=S.registros.filter(r=>r.eventoId===eid);const items={};
 for(const r of regs){const tk=await bolToken(r);items[r.id]={h:await sha(tk),c:String(r.codigoBoleta||'').toUpperCase(),n:r.nombre||'',d:last4(r.documento),p:r.personas||1,k:r.entrada||'',x:bolEntraron(r),a:r.anulada?1:0,s:r.escaneos||0,tk}}
 // tk: el token se guarda solo para poder resolver la entrada por código manual sin internet; no contiene el secreto.
 const L={eventoId:eid,creado:new Date().toISOString(),por:bolDisp(),items};BOL['L'+eid]=L;bolGuardarLista(eid);return L;
}
const bolColaGet=()=>{try{return JSON.parse(ls.get('la-bol-cola')||'[]')}catch(e){return[]}};
const bolCola=o=>{const q=bolColaGet();q.push(o);ls.set('la-bol-cola',JSON.stringify(q))};
async function bolSincronizar(){
 if(bolOffline())return 0;const q=bolColaGet();if(!q.length)return 0;const rest=[];let n=0;
 for(const o of q){try{
  if(o.tipo==='rechazo'){const x=Object.assign({},o);delete x.tipo;await bolRechazo(x);n++;continue}
  const r=S.registros.find(z=>z.id===o.t);if(!r){rest.push(o);continue}
  if(!isDemo(r.id)&&!S.db){rest.push(o);continue}
  if(o.tipo==='escaneo'){r.escaneos=(r.escaneos||0)+1;await bolSeguro(()=>upd('registros',r.id,{escaneos:r.escaneos,ultimoEscaneo:{cuando:o.cuando,por:o.por}}));continue}
  const ya=bolEntraron(r),P=r.personas||1;
  if(ya+o.n>P){await bolRechazo({eventoId:o.eventoId,motivo:'sincro',t:o.t,n:r.nombre,cuando:o.cuando,por:o.por});n++;continue}
  await upd('registros',r.id,{entraron:ya+o.n,checkin:r.checkin&&typeof r.checkin==='object'?r.checkin:{cuando:o.cuando,por:o.por},ingresos:(r.ingresos||[]).concat([{cuando:o.cuando,por:o.por,n:o.n,sinInternet:true}])});
  r.entraron=ya+o.n;n++;
 }catch(e){rest.push(o)}}
 ls.set('la-bol-cola',JSON.stringify(rest));return n;
}
addEventListener('online',()=>{bolSincronizar().then(n=>{if(n)toast(pl(n,'entrada sincronizada','entradas sincronizadas'))})});

// ---------- página pública del evento (compra) ----------
function renderPagina(){
 const e=evento();if(!e)return `<div style="padding:40px">${emptyBox('Evento no encontrado','Vuelve al panel.','<button class="btn" style="margin-top:12px" data-a="go" data-id="mesa">Volver</button>')}</div>`;
 const mE=n=>e.moneda?monE(n,e.moneda):money(n);const venta=publicable(e);const ms=S.mesas.find(m=>m.id===e.mesaId);const ents=e.entradas||[];const t=ents[S.pick]||ents[0];const d=diff(e.fecha,today());
 if(!S.bolForm)S.bolForm=uid();
 const back=`<div style="display:flex;justify-content:space-between;align-items:center;padding:12px max(5vw,16px);border-bottom:1px solid var(--b);background:var(--s1)"><span class="t3 xs">Vista del asistente</span><button class="btn s gh" data-a="go" data-id="evento">Volver al panel</button></div>`;
 return back+`<header class="hero"><div class="eb g">${esc(ms?.nombre||'Leadership Las Américas')}</div><h1>${esc(e.nombre)}</h1><div class="tag">${esc(CATALOGO[e.tipo]?.d||'Liderazgo con Visión Global')}</div><div class="facts"><span>${esc(fdate(e.fecha))}</span>${e.hora?`<span>${esc(e.hora)}</span>`:''}${d>=0?`<span style="border-color:var(--bg2);color:var(--g3)">${d===0?'Es hoy':'Faltan '+pl(d,'día','días')}</span>`:''}</div></header>
 <div class="pubg"><div class="grid" style="gap:20px">${e.orador?`<section class="card" style="padding:20px;display:flex;gap:16px;align-items:center"><span class="av" style="width:64px;height:64px;font-size:18px;border:1px solid var(--bg2);color:var(--g3)">${esc(e.orador.replace(/^Diamante\s+/,'').split(' ').map(w=>w[0]).slice(0,2).join(''))}</span><div><div class="eb">Orador</div><div style="font-size:20px;font-weight:600;margin-top:4px">${esc(e.orador)}</div></div></section>`:''}
 <section class="card"><div class="ch"><h2>Lugar</h2></div><div style="padding:16px 20px"><div style="font-weight:500">${esc(e.lugar)}</div><div class="t2 sm">${esc(e.direccion)}</div><a class="btn s" style="margin-top:12px" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((e.lugar||'')+' '+(e.direccion||''))}">Cómo llegar</a></div></section>
 <section class="card" style="padding:16px 20px"><div class="t2 sm">Precio final, sin cargos escondidos. Tu boleta llega a tu WhatsApp y a tu correo con un QR firmado que sirve una sola vez${ms?.intransferible?'. Es personal e intransferible: en la entrada te piden tu documento':''}.</div></section></div>
 <aside class="card buybox" style="padding:20px">${venta?'':`<div class="wwarn" style="margin-bottom:14px">Este evento aún no está a la venta.${aprobadoEv(e)&&faltaVenta(e).length?' Falta: '+esc(faltaVenta(e).join(', '))+'.':''}</div>`}<div class="eb" style="margin-bottom:14px">Escoge tu entrada</div>${ents.map((x,i)=>`<button class="tk" aria-pressed="${i===S.pick}" data-a="pick" data-id="${i}"><span><span style="display:block;font-weight:600">${esc(x.nombre)}</span><span class="t2 xs">${x.personas>1?'Entran '+x.personas+' con un solo QR · '+esc(mE(x.precio/x.personas))+' c/u':'Por persona'}</span></span><span class="pr">${esc(mE(x.precio))}</span></button>`).join('')}
 <form id="bolBuy" class="grid" style="gap:12px;margin-top:8px"><div class="field"><label for="bn">Nombre completo</label><input id="bn" required autocomplete="name"></div><div class="field"><label for="bd">Documento de identidad</label><input id="bd" required inputmode="numeric" autocomplete="off" minlength="4"><div class="hp">En la boleta solo se ven los últimos 4 dígitos.</div></div><div class="field"><label for="bt">WhatsApp</label><input id="bt" required inputmode="tel" autocomplete="tel" placeholder="+57 300 000 0000"></div><div class="field"><label for="be">Correo</label><input id="be" type="email" required autocomplete="email"><div class="hp">Ahí y a tu WhatsApp te llega la boleta.</div></div><div class="field"><label for="bc">Código de tu líder (opcional)</label><input id="bc" autocomplete="off"></div><div class="field"><label for="ba">¿Traes algo al compartir? (opcional)</label><select id="ba"><option value="">Nada esta vez</option><option>Bebidas</option><option>Pasabocas</option><option>Postre</option><option>Desechables</option></select></div>
 <label class="bolchk"><input type="checkbox" id="bau" required><span>Autorizo a Leadership Las Américas a usar mis datos para emitir mi boleta y avisarme sobre este evento.</span></label>
 <button class="btn pri" type="submit" style="height:48px;font-size:15px" ${t&&venta?'':'disabled'}>Pagar · ${t?esc(mE(t.precio)):''}</button><p class="t3 xs" style="margin:0">Prototipo: el pago en línea se simula (pasarela por definir: Wompi o Mercado Pago). No se cobra nada.</p></form></aside></div>`;
}
document.addEventListener('submit',async ev=>{if(ev.target.id!=='bolBuy')return;ev.preventDefault();if(BOL.busy)return;const e=evento();
 if(!e||!publicable(e)){toast('Este evento aún no está a la venta.');return}if(!isDemo(e.id)&&!need())return;
 const t=(e.entradas||[])[S.pick]||(e.entradas||[])[0];if(!t)return;const v=id=>$('#'+id).value.trim();
 if(last4(v('bd')).length<4){toast('Escribe tu documento completo.');return}if(!$('#bau').checked){toast('Falta autorizar el uso de tus datos.');return}
 const b=ev.target.querySelector('[type=submit]');b.disabled=true;BOL.busy=true;
 try{const comprador={nombre:v('bn'),documento:v('bd'),telefono:v('bt'),correo:v('be')};
  const pago=await cobrarEnLinea(e,t,comprador);if(!pago.ok)throw new Error('pago');
  const r=await bolEmitir(e,Object.assign(comprador,{codigo:v('bc').toUpperCase(),aporte:v('ba'),entrada:t.nombre,personas:t.personas||1,total:t.precio,pago:'linea',pasarela:pago.pasarela,referencia:pago.ref,clave:S.bolForm,autorizaDatos:{cuando:new Date().toISOString(),texto:'Emisión de boleta y avisos del evento'}}));
  S.bolForm=null;S.lastReg=null;location.hash='boleta/'+r.token;window.scrollTo(0,0);toast('Pago aprobado. Boleta emitida.')
 }catch(err){b.disabled=false;toast('No se pudo completar la compra.')}finally{BOL.busy=false}});

// ---------- lista de entradas del evento ----------
function regRows(regs){const q=S.q.toLowerCase();const f=regs.filter(r=>!q||(r.nombre+' '+r.codigoBoleta+' '+r.telefono+' '+(r.documento||'')).toLowerCase().includes(q));
 return f.length?`<div class="rg hd"><span>Asistente</span><span class="x">Entrada</span><span>Código</span><span class="x">Líder</span><span class="x num">Total</span><span></span></div>${f.map(r=>{const st=bolEstado(r);const n=bolEntraron(r),P=r.personas||1;
  return `<div class="rg${r.checkin?' in':''}${r.anulada?' anu':''}"><span><b style="font-weight:500">${esc(r.nombre)}</b><span class="t2 xs" style="display:block">${jn(r.documento?'Doc. ···'+last4(r.documento):'',r.telefono,r.pago&&MEDIO_L[r.pago]&&r.pago!=='linea'?MEDIO_L[r.pago]+(r.referencia?' '+r.referencia:''):'',r.escaneos?pl(r.escaneos,'escaneo','escaneos'):'',r.aporte?'trae '+r.aporte.toLowerCase():'')}</span></span><span class="x">${esc(r.entrada)}${P>1?' · '+P:''}</span><span class="mono sm">${esc(r.codigoBoleta)}</span><span class="x mono sm">${esc(r.codigo||'—')}</span><span class="x num">${esc(r.moneda?monE(r.total,r.moneda):money(r.total))}</span><span class="ci num bolci">${r.anulada?'<span class="pill p-v">Anulada</span>':n>=P?`<span class="pill p-h">${esc(st.l.replace('Usada','Llegó'))}</span>`:`${n?`<span class="pill p-w">${n} de ${P}</span>`:''}<button class="btn s" data-a="checkin" data-id="${esc(r.id)}">Registrar llegada</button>`}<span class="bolact"><button class="lnk xs" data-a="bolVer" data-id="${esc(r.id)}">Boleta</button>${r.anulada?'':`<button class="lnk xs" data-a="bolAnular" data-id="${esc(r.id)}">Anular</button>`}</span></span></div>`}).join('')}`:emptyBox(regs.length?'Sin resultados':'Aún no hay entradas',regs.length?'Prueba con otro nombre, documento o código.':'Comparte la página del evento para empezar a vender.')}

// ---------- panel de boletería en el evento (auditoría) ----------
function boleteriaPanel(e){
 const regs=S.registros.filter(r=>r.eventoId===e.id);const vivas=regs.filter(r=>!r.anulada);const ms=S.mesas.find(m=>m.id===e.mesaId);
 const per=vivas.reduce((a,r)=>a+(r.personas||1),0);const ent=vivas.reduce((a,r)=>a+bolEntraron(r),0);const usadas=vivas.filter(r=>bolEntraron(r)>=(r.personas||1)).length;
 const rech=S.rechazos.filter(x=>x.eventoId===e.id).sort((a,b)=>a.cuando<b.cuando?1:-1);const L=bolLista(e.id);const cola=bolColaGet().filter(o=>o.eventoId===e.id).length;
 const ult=vivas.filter(r=>r.ingresos&&r.ingresos.length).map(r=>({r,u:bolUltimo(r)})).sort((a,b)=>a.u.cuando<b.u.cuando?1:-1).slice(0,6);
 return `<section class="card bolp" id="bolPanel"><div class="ch" style="flex-wrap:wrap"><h2>Boletería segura</h2><span class="t2 sm">QR firmado · un solo uso</span><span style="flex:1"></span><button class="btn pri s" data-a="go" data-id="escaner/${esc(e.id)}">Abrir escáner</button></div><div class="cpad">
 <div class="kpis">${kpi('Emitidas',vivas.length,pl(per,'persona','personas'))}${kpi('Usadas',usadas,ent+' de '+per+' personas entraron')}${kpi('Anuladas',regs.length-vivas.length)}${kpi('Rechazos',rech.length,'en puerta')}</div>
 <div class="bolbar"><button class="btn s" data-a="bolDescargar" data-id="${esc(e.id)}">Descargar lista para modo sin internet</button>${publicable(e)?`<button class="btn s" data-a="bolManual" data-id="${esc(e.id)}">Registrar venta manual</button>`:''}${cola?`<button class="btn s" data-a="bolSync">Sincronizar ${pl(cola,'entrada','entradas')}</button>`:''}
 <label class="bolchk sm"><input type="checkbox" data-bol="intrans" data-id="${esc(ms?.id||'')}" ${ms?.intransferible?'checked':''}><span>Boletas intransferibles (en puerta se pide documento)</span></label></div>
 <div class="t3 xs">${L?`Lista sin internet descargada ${esc(fdate(L.creado.slice(0,10)))} ${esc(horaHM(L.creado))} · ${pl(Object.keys(L.items).length,'boleta','boletas')}. Las anulaciones posteriores no aparecen hasta descargarla de nuevo.`:'Aún no hay lista para modo sin internet en este dispositivo.'}${publicable(e)?'':' Venta manual disponible cuando el evento esté en Venta.'}</div>
 <div class="bolaud"><div><div class="eb">Rechazos en puerta</div>${rech.length?rech.slice(0,8).map(x=>`<div class="bolli"><span class="pill p-v">${esc(MOTIVO_L[x.motivo]||x.motivo)}</span><span class="sm">${esc(x.n||x.leido||'Sin nombre')}</span><span class="t3 xs">${esc(horaHM(x.cuando))} · ${esc(x.por||'')}</span></div>`).join(''):'<div class="t3 sm">Sin rechazos.</div>'}</div>
 <div><div class="eb">Últimas entradas</div>${ult.length?ult.map(({r,u})=>`<div class="bolli"><span class="pill p-h">${bolEntraron(r)}/${r.personas||1}</span><span class="sm">${esc(r.nombre)}</span><span class="t3 xs">${esc(horaHM(u.cuando))} · ${esc(u.por||'')} · ${pl(r.escaneos||0,'escaneo','escaneos')}</span></div>`).join(''):'<div class="t3 sm">Nadie ha entrado con el escáner.</div>'}</div></div>
 </div></section>`;
}

// ---------- vista de la boleta (#boleta/<token>) ----------
function renderBoleta(tok){
 const x=bolParse(tok);const back=`<div class="bolback"><button class="btn s gh" data-a="bolSalir">Volver</button></div>`;
 if(!x)return back+`<div class="bolw"><article class="pass"><div style="padding:28px 22px;text-align:center"><div class="bolst mal">Boleta no válida</div><p class="t2 sm">El enlace está incompleto o fue modificado. Ábrelo de nuevo desde tu WhatsApp o correo.</p></div></article></div>`;
 const p=x.p;const e=S.eventos.find(z=>z.id===p.e);const r=S.registros.find(z=>z.id===p.t);const ms=e&&S.mesas.find(m=>m.id===e.mesaId);
 const ver=BOL.vista[tok];if(ver==null&&S.loaded){BOL.vista[tok]='…';bolFirmaOK(x,p.e).then(ok=>{BOL.vista[tok]=ok?'ok':'mal';if(location.hash.slice(1)==='boleta/'+tok)render()})}
 const st=ver==='mal'||!e||!r?{k:'mal',l:'No válida'}:ver!=='ok'?{k:'pen',l:'Verificando…'}:bolEstado(r);
 const url=bolUrl(tok);const tel=r?.telefono||'';const msg=`Hola ${p.n}, esta es tu boleta para ${e?.nombre||'el evento'}${e?' ('+fdate(e.fecha)+(e.hora?', '+e.hora:'')+')':''}. Muéstrala en la entrada: ${url}`;
 const waL=(wa(tel)||'https://wa.me/')+'?text='+encodeURIComponent(msg);const mail='mailto:'+encodeURIComponent(r?.correo||'')+'?subject='+encodeURIComponent('Tu boleta · '+(e?.nombre||'Leadership Las Américas'))+'&body='+encodeURIComponent(msg);
 return back+`<div class="bolw"><article class="pass bol"><div class="ph"><div style="display:flex;align-items:center;gap:10px"><img class="logo" alt="" src="data:image/jpeg;base64,LOGO_B64" style="width:28px;height:28px"><span style="font:700 11px Montserrat;letter-spacing:.18em">LEADERSHIP AMÉRICAS</span></div><div style="font-size:22px;font-weight:600;margin-top:14px;letter-spacing:-.01em">${esc(e?.nombre||'Evento')}</div><div style="font-size:13px;opacity:.8">${e?jn(fdate(e.fecha),e.hora,e.lugar):''}</div></div><div class="perf"></div>
 <div style="padding:6px 22px 22px;text-align:center"><div class="bolst ${st.k}" id="bolEstado">${esc(st.l)}</div>
 <div id="bolQr" class="bolqr" data-url="${esc(url)}" ${st.k==='mal'?'hidden':''}></div><div class="mono bolcod">${esc(r?.codigoBoleta||'')}</div>
 <div class="bolfg"><span>Nombre</span><b>${esc(p.n)}</b><span>Documento</span><b>···${esc(p.d||'—')}</b><span>Entrada</span><b>${esc(p.k)}</b><span>Personas</span><b>${esc(p.p)}${r&&bolEntraron(r)&&bolEntraron(r)<(r.personas||1)?' · entraron '+bolEntraron(r):''}</b></div>
 ${ms?.intransferible?'<div class="bolintr">Intransferible · se pide documento en la entrada</div>':''}
 ${st.k==='mal'?'':`<div style="display:grid;gap:8px;margin-top:18px"><a class="btn pri" target="_blank" rel="noopener" href="${esc(waL)}">Enviar a mi WhatsApp</a><a class="btn" href="${esc(mail)}">Enviar a mi correo</a><button class="btn s gh" data-a="bolCopiar" data-id="${esc(url)}">Copiar enlace de la boleta</button></div>
 <p class="t3 xs" style="margin:12px 0 0">En producción la boleta llega sola al WhatsApp (plantilla de utilidad) y al correo apenas se confirma el pago. Estos botones sirven para reenviarla; reenviar no crea otra boleta.</p>`}
 </div></article></div>`;
}
function bolPintarQR(){const q=$('#bolQr');if(!q||q.hidden||q.dataset.ok)return;q.dataset.ok=1;
 if(window.QRCode){try{q.textContent='';new QRCode(q,{text:q.dataset.url,width:260,height:260,correctLevel:QRCode.CorrectLevel.M});return}catch(e){}}
 q.innerHTML='<div class="t3 sm" style="padding:40px 10px">No se pudo dibujar el QR sin conexión. En la entrada pueden escribir el código de abajo.</div>'}

// ---------- escáner de Logística (#escaner/<eventoId>) ----------
function escStats(e){const vivas=S.registros.filter(r=>r.eventoId===e.id&&!r.anulada);const L=bolLista(e.id);
 const per=vivas.reduce((a,r)=>a+(r.personas||1),0);const ent=bolOffline()&&L?Object.values(L.items).reduce((a,x)=>a+(x.a?0:x.x),0):vivas.reduce((a,r)=>a+bolEntraron(r),0);
 const cola=bolColaGet().filter(o=>o.eventoId===e.id&&o.tipo==='entrada').length;
 return `<b>${ent}</b> de ${per} personas adentro · <span class="${bolOffline()?'escoff':'escon'}">${bolOffline()?'Sin internet'+(L?' · usando lista':' · sin lista'):'En línea'}</span>${cola?` · ${pl(cola,'entrada por sincronizar','entradas por sincronizar')}`:''}`}
function escResHTML(e){const v=BOL.esc?.res;if(!v)return '';const p=v.p||{};const r=v.r;const it=v.it;
 if(v.k==='hecho')return `<div class="escres ok"><div class="escbig">ENTRADA REGISTRADA</div><div class="escn">${esc(p.n||'')}</div><div class="escd">${esc(v.msg||'')}</div><button class="btn escbtn" data-a="escOtra">Escanear otra</button></div>`;
 if(v.k==='ok'){const P=p.p||1,q=v.quedan;const ms=S.mesas.find(m=>m.id===e.mesaId);const sc=r?r.escaneos:it?.s;
  return `<div class="escres ok"><div class="escbig">VÁLIDA</div><div class="escn">${esc(p.n)}</div><div class="escd">Documento termina en <b>${esc(p.d||'—')}</b>${ms?.intransferible?' · Intransferible: pide el documento':''}</div><div class="escd">${esc(p.k)} · ${P>1?(q<P?'Quedan '+q+' de '+P:'Entran '+P):'1 persona'}${sc>1?' · escaneada '+sc+' veces':''}${v.off?' · verificada sin internet':''}</div>
  ${q>1?`<label class="escsel">Entran ahora <select id="escN">${Array.from({length:q},(_,i)=>`<option ${i===q-1?'selected':''}>${i+1}</option>`).join('')}</select></label>`:''}<button class="btn escbtn" data-a="escEntrar">Registrar entrada</button><button class="btn gh escbtn2" data-a="escOtra">Cancelar</button></div>`}
 if(v.k==='usa'){const u=r?bolUltimo(r):it?.u;const sc=r?r.escaneos:it?.s;
  return `<div class="escres usa"><div class="escbig">YA USADA</div><div class="escn">${esc(p.n||'')}</div><div class="escd">${u?`Entró a las <b>${esc(horaHM(u.cuando))}</b>${u.por?' · '+esc(u.por):''}`:'Ya registró su entrada'}${(p.p||1)>1?' · '+esc(p.p)+' de '+esc(p.p)+' personas':''}</div><div class="escd">Escaneada ${esc(sc||1)} ${sc===1?'vez':'veces'}. No dejes pasar.</div><button class="btn escbtn" data-a="escOtra">Escanear otra</button></div>`}
 return `<div class="escres mal"><div class="escbig">INVÁLIDA</div><div class="escn">${esc(MOTIVO_L[v.motivo]||'Boleta no válida')}${v.motivo==='evento'&&v.otro?': '+esc(v.otro):''}</div>${p.n?`<div class="escd">A nombre de ${esc(p.n)}</div>`:''}<div class="escd">No dejes pasar. Si la persona insiste, llama a Finanzas.</div><button class="btn escbtn" data-a="escOtra">Escanear otra</button></div>`}
function renderEscaner(eid){
 const e=S.eventos.find(x=>x.id===eid);if(!e)return `<div style="padding:40px">${emptyBox('Evento no encontrado','Abre el escáner desde el evento.','<button class="btn" style="margin-top:12px" data-a="bolSalir">Volver</button>')}</div>`;
 if(!BOL.esc||BOL.esc.eid!==eid)BOL.esc={eid,res:null};
 return `<div class="escw" id="esc" data-eid="${esc(eid)}"><div class="esch"><button class="btn s gh" data-a="escSalir">← Volver</button><div style="flex:1;min-width:0"><div class="eb">Escáner de entradas · Logística</div><div class="escev">${esc(e.nombre)}</div></div></div>
 <div class="escst" id="escSt">${escStats(e)}</div>
 <div class="esccam"><video id="escV" playsinline muted></video><div class="escmsg" id="escMsg">Apunta la cámara al QR de la boleta.</div><button class="btn pri" id="escCamB" data-a="escCam">Abrir cámara</button></div>
 <form id="escMan" class="escman"><label for="escIn" class="sm">¿No lee el QR? Escribe el código de la boleta o pega el enlace</label><div style="display:flex;gap:8px"><input id="escIn" autocomplete="off" autocapitalize="characters" placeholder="LA-XXXXXX"><button class="btn pri" type="submit">Verificar</button></div></form>
 <div class="esctools"><label class="sm">Este dispositivo <input id="escDisp" value="${esc(bolDisp())}" maxlength="30"></label><button class="btn s" data-a="bolDescargar" data-id="${esc(eid)}">Descargar lista para modo sin internet</button><button class="btn s" data-a="bolSync">Sincronizar</button><label class="bolchk sm"><input type="checkbox" data-bol="simoff" ${S.bolSimOff?'checked':''}><span>Simular sin internet</span></label></div>
 <div id="escRes">${escResHTML(e)}</div></div>`;
}
function escRefresh(){const root=$('#esc');if(!root)return;const e=S.eventos.find(x=>x.id===root.dataset.eid);if(!e)return;$('#escSt').innerHTML=escStats(e);$('#escRes').innerHTML=escResHTML(e)}
async function escProcesar(txt){const root=$('#esc');if(!root||!BOL.esc||BOL.esc.res||BOL.esc.trabajando)return;BOL.esc.trabajando=true;
 try{const v=await bolEscanear(txt,root.dataset.eid);BOL.esc.res=v;try{navigator.vibrate&&navigator.vibrate(v.k==='ok'?80:[60,60,60])}catch(e){}}finally{BOL.esc.trabajando=false}escRefresh()}
function escPararCam(){if(BOL.stream){BOL.stream.getTracks().forEach(t=>t.stop());BOL.stream=null}BOL.camLoop=null}
const bolJsQR=()=>window.jsQR?Promise.resolve(true):new Promise(res=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js';s.onload=()=>res(!!window.jsQR);s.onerror=()=>res(false);document.head.appendChild(s)});
async function escCamara(){const v=$('#escV'),m=$('#escMsg');if(!v)return;
 if(!navigator.mediaDevices?.getUserMedia){m.textContent='Este navegador no deja usar la cámara. Usa el código manual.';return}
 let det=null;try{if('BarcodeDetector' in window){const f=await BarcodeDetector.getSupportedFormats();if(f.includes('qr_code'))det=new BarcodeDetector({formats:['qr_code']})}}catch(e){det=null}
 if(!det&&!await bolJsQR()){m.textContent='No se pudo cargar el lector de QR. Usa el código manual.';return}
 try{escPararCam();BOL.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});v.srcObject=BOL.stream;await v.play()}catch(e){m.textContent='No hay permiso para la cámara. Usa el código manual.';return}
 $('#escCamB').style.display='none';m.textContent='Buscando QR…';const cv=document.createElement('canvas');const cx=cv.getContext('2d',{willReadFrequently:true});const id=BOL.camLoop={};let t0=0;
 const loop=async ts=>{if(BOL.camLoop!==id||!document.body.contains(v))return escPararCam();
  if(ts-t0>180&&!BOL.esc?.res&&v.readyState>=2){t0=ts;try{let txt='';
   if(det){const c=await det.detect(v);txt=c[0]?.rawValue||''}else{const w=v.videoWidth,h=v.videoHeight;if(w&&h){cv.width=w;cv.height=h;cx.drawImage(v,0,0,w,h);const c=jsQR(cx.getImageData(0,0,w,h).data,w,h,{inversionAttempts:'dontInvert'});txt=c?.data||''}}
   // mismo QR justo después de cerrar el resultado: se ignora 4 s para no marcar YA USADA por error
   const u=BOL.esc?.ultimo;if(txt&&!(u&&u.txt===txt&&Date.now()<u.hasta)){BOL.esc.ultimo={txt,hasta:0};await escProcesar(txt)}}catch(e){}}
  requestAnimationFrame(loop)};requestAnimationFrame(loop)}
document.addEventListener('submit',ev=>{if(ev.target.id!=='escMan')return;ev.preventDefault();const i=$('#escIn');const t=i.value.trim();if(!t)return;if(BOL.esc)BOL.esc.res=null;escProcesar(t).then(()=>{i.value=''})});
document.addEventListener('change',ev=>{if(ev.target.id==='escDisp'){ls.set('la-bol-disp',ev.target.value.trim()||'Puerta 1');toast('Dispositivo guardado')}});

// ---------- venta manual (Finanzas): efectivo, Nequi o Daviplata ----------
const bolFoto=file=>new Promise(res=>{if(!file)return res(null);const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas');const s=Math.min(1,1000/Math.max(im.width,im.height));c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.72))};im.onerror=()=>res(null);im.src=r.result};r.onerror=()=>res(null);r.readAsDataURL(file)});
function bolVentaManual(e){
 if(!publicable(e)){toast('Este evento aún no está a la venta.');return}if(!isDemo(e.id)&&!need())return;
 const ents=e.entradas||[];if(!ents.length){toast('El evento no tiene entradas configuradas.');return}const clave=uid();const f=$('#dlgForm');
 f.innerHTML=`<div class="dh"><h2 id="dlgT" style="font-size:20px">Registrar venta manual</h2><div class="t2 sm">Finanzas · emite la misma boleta firmada que la compra en línea.</div></div><div class="dbd">
 <div class="field"><label for="vmE">Entrada</label><select id="vmE">${ents.map((x,i)=>`<option value="${i}">${esc(x.nombre)} · ${esc(e.moneda?monE(x.precio,e.moneda):money(x.precio))}${x.personas>1?' · entran '+x.personas:''}</option>`).join('')}</select></div>
 <div class="field"><label for="vmN">Nombre completo</label><input id="vmN" required></div><div class="field"><label for="vmD">Documento de identidad</label><input id="vmD" required inputmode="numeric" minlength="4"></div>
 <div class="field"><label for="vmT">WhatsApp</label><input id="vmT" required inputmode="tel" placeholder="+57 300 000 0000"></div><div class="field"><label for="vmC">Correo</label><input id="vmC" type="email"></div>
 <div class="field"><span class="lb sm" style="display:block;font-weight:500;margin-bottom:6px">Medio de pago</span><div class="bolmed">${MEDIOS.map(([k,l],i)=>`<label><input type="radio" name="vmM" value="${k}" ${i===1?'checked':''}><span>${esc(l)}</span></label>`).join('')}</div></div>
 <div class="field"><label for="vmR">Referencia del pago</label><input id="vmR" autocomplete="off" placeholder="Número de la transferencia o recibo"><div class="hp">Obligatoria para Nequi y Daviplata.</div></div>
 <label class="drop" for="vmF"><span class="av" id="vmP">Foto</span><span><b style="font-weight:600">Comprobante</b><span class="t2 xs" style="display:block">Foto o captura del pago. Obligatoria para Nequi y Daviplata.</span></span><input id="vmF" type="file" accept="image/*" style="position:absolute;opacity:0;width:1px;height:1px"></label>
 <div class="field"><label for="vmQ">Recibió el pago</label><input id="vmQ" value="${esc(yo()?.nombre||'Finanzas')}"></div>
 <label class="bolchk"><input type="checkbox" id="vmA" required><span>El comprador autorizó el uso de sus datos para emitir la boleta y avisarle sobre el evento.</span></label><div class="err" id="vmErr" style="color:var(--bad);font-size:13px"></div></div>
 <div class="df"><button type="button" class="btn gh" data-close>Cancelar</button><button class="btn pri" type="submit">Emitir boleta</button></div>`;
 let foto=null;$('#vmF').onchange=async()=>{foto=await bolFoto($('#vmF').files[0]);$('#vmP').innerHTML=foto?`<img alt="" src="${foto}" style="width:64px;height:64px;object-fit:cover;border-radius:10px">`:'Foto'};
 f.querySelector('[data-close]').onclick=()=>$('#dlg').close();
 f.onsubmit=async ev=>{ev.preventDefault();const v=id=>$('#'+id).value.trim();const err=t=>{$('#vmErr').textContent=t};const medio=f.querySelector('[name=vmM]:checked')?.value||'efectivo';
  if(last4(v('vmD')).length<4)return err('Escribe el documento completo.');
  if(medio!=='efectivo'&&!v('vmR'))return err('Falta la referencia del pago.');if(medio!=='efectivo'&&!foto)return err('Falta la foto del comprobante.');
  if(v('vmR')&&S.registros.some(r=>r.eventoId===e.id&&r.pago===medio&&String(r.referencia||'').toLowerCase()===v('vmR').toLowerCase()))return err('Esa referencia ya se usó en otra boleta de este evento.');
  const t=ents[+$('#vmE').value]||ents[0];const b=f.querySelector('[type=submit]');b.disabled=true;
  try{const r=await bolEmitir(e,{nombre:v('vmN'),documento:v('vmD'),telefono:v('vmT'),correo:v('vmC'),entrada:t.nombre,personas:t.personas||1,total:t.precio,pago:medio,referencia:v('vmR'),comprobante:foto||'',vendidoPor:v('vmQ')||'Finanzas',clave,autorizaDatos:{cuando:new Date().toISOString(),texto:'Autorización tomada por Finanzas en venta manual'}});
   $('#dlg').close();toast('Boleta emitida · '+MEDIO_L[medio]);location.hash='boleta/'+r.token;window.scrollTo(0,0)}
  catch(e2){b.disabled=false;err('No se pudo emitir la boleta. Intenta de nuevo.')}};
 $('#dlg').showModal();
}

// ---------- acciones ----------
const A_BOL={
 checkin:async el=>{const r=S.registros.find(x=>x.id===el.dataset.id);if(!r||r.anulada)return;if(!isDemo(r.id)&&!need())return;const P=r.personas||1,n=P-bolEntraron(r);if(n<=0){toast('Esta boleta ya se usó');return}
  const res=await bolEntrar({p:{t:r.id},off:false},n,r.eventoId);toast(res.ok?'Llegada registrada':'No se pudo registrar')},
 bolVer:async el=>{const r=S.registros.find(x=>x.id===el.dataset.id);if(!r)return;location.hash='boleta/'+await bolToken(r);window.scrollTo(0,0)},
 bolAnular:el=>{const r=S.registros.find(x=>x.id===el.dataset.id);if(!r||r.anulada)return;if(!isDemo(r.id)&&!need())return;
  form('Anular boleta',[{k:'motivo',l:'Motivo',opts:['Reembolso','Cancelación del comprador','Pago no recibido','Fraude o duplicada','Otro']},{k:'nota',l:'Nota (opcional)'}],'Anular boleta',async o=>{await upd('registros',r.id,{anulada:{cuando:new Date().toISOString(),por:yo()?.nombre||'Finanzas',motivo:o.motivo,nota:o.nota||''}});toast('Boleta anulada: ya no sirve en la entrada')},`<div class="wwarn v">${esc(r.nombre)} · ${esc(r.codigoBoleta)}. Al anularla, el QR queda inválido en el escáner. No se puede deshacer.</div>`)},
 bolDescargar:async el=>{const eid=el.dataset.id;try{const L=await bolDescargar(eid);toast('Lista guardada: '+pl(Object.keys(L.items).length,'boleta','boletas'));render()}catch(e){toast('No se pudo descargar la lista.')}},
 bolSync:async()=>{if(bolOffline()){toast('Sin internet: se sincroniza al volver la conexión.');return}const n=await bolSincronizar();toast(n?pl(n,'registro sincronizado','registros sincronizados'):'Nada pendiente');render()},
 bolManual:el=>{const e=S.eventos.find(x=>x.id===el.dataset.id);if(e)bolVentaManual(e)},
 bolCopiar:el=>copy(el.dataset.id),
 bolSalir:()=>{if(history.length>1)history.back();else location.hash=evento()?'pagina':'interno'},
 escSalir:()=>{escPararCam();const eid=BOL.esc?.eid;if(eid){eventoId=eid;ls.set('la-evento',eid);S.evTab='entradas'}location.hash='evento';window.scrollTo(0,0)},
 escCam:()=>escCamara(),
 escOtra:()=>{if(BOL.esc){BOL.esc.res=null;if(BOL.esc.ultimo)BOL.esc.ultimo.hasta=Date.now()+4000}escRefresh();const i=$('#escIn');if(i&&!BOL.stream)i.focus()},
 escEntrar:async()=>{const v=BOL.esc?.res;if(!v||v.k!=='ok')return;const n=+($('#escN')?.value||v.quedan||1);const res=await bolEntrar(v,n,BOL.esc.eid);
  if(res.ok){BOL.esc.res={k:'hecho',p:v.p,msg:(n>1?pl(n,'persona','personas')+' · ':'')+horaHM(new Date().toISOString())+(res.off?' · se sincroniza al volver internet':'')}}else{BOL.esc.res=Object.assign({},v,{k:'usa'})}escRefresh()}
};
Object.assign(A,A_BOL);
// Casillas: van por 'change' (el manejador global de clics hace preventDefault en [data-a])
document.addEventListener('change',async ev=>{const k=ev.target.dataset?.bol;if(!k)return;const el=ev.target;
 if(k==='simoff'){S.bolSimOff=el.checked;if(!S.bolSimOff){const n=await bolSincronizar();if(n)toast(pl(n,'entrada sincronizada','entradas sincronizadas'))}escRefresh();return}
 if(k==='intrans'){const m=S.mesas.find(x=>x.id===el.dataset.id);if(!m)return;if(!isDemo(m.id)&&!need()){el.checked=!!m.intransferible;return}await bolSeguro(()=>upd('mesas',m.id,{intransferible:el.checked}));toast(el.checked?'Boletas intransferibles':'Boletas transferibles')}});

// ---------- rutas: envoltura de render() ----------
const bolRuta=()=>{const h=decodeURIComponent(location.hash.slice(1));const i=h.indexOf('/');if(i<0)return null;const k=h.slice(0,i);return['boleta','escaner'].includes(k)?{k,v:h.slice(i+1)}:null};
const renderBase=render;
render=function(){
 const rt=bolRuta();
 if(!rt){if(BOL.stream)escPararCam();renderBase();
  if(view()==='evento'&&S.evTab==='entradas'){const e=evento();const box=$('#regs');if(e&&box&&!$('#bolPanel')&&aprobadoEv(e))box.insertAdjacentHTML('beforebegin',boleteriaPanel(e))}return}
 document.body.classList.remove('gate');document.body.classList.add('pub');
 if(!S.loaded){$('#app').innerHTML=S.err?emptyBox('Sin conexión',S.err):'<p class="t2" style="padding:40px">Cargando…</p>';return}
 if(rt.k==='escaner'){if($('#esc')&&$('#esc').dataset.eid===rt.v){escRefresh();return}escPararCam();$('#app').innerHTML=renderEscaner(rt.v);if(!('BarcodeDetector' in window))bolJsQR();return} // precarga el lector para cuando se caiga internet
 if(BOL.stream)escPararCam();
 $('#app').innerHTML=renderBoleta(rt.v);bolPintarQR();
};

// Acceso para pruebas automáticas (sin datos sensibles nuevos: es el mismo estado que ya ve la página)
window.BOL_API={S,BOL,parse:bolParse,token:bolToken,verificar:bolVerificar,escanear:bolEscanear,entrar:bolEntrar,emitir:bolEmitir,descargar:bolDescargar,sincronizar:bolSincronizar,lista:bolLista,cola:bolColaGet,publicable,cobrarEnLinea};
