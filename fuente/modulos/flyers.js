// ===== Sprint 3: Motor de flyers (todo en el navegador con canvas, sin servicios externos) =====
// Reemplaza flyerHTML, flyerPNG, flyerTab y la constante flyerOK. Agrega flyersCard (comité de Comunicaciones y capitán),
// demoFlyers, comunicado oficial, vista previa de video (WebM con MediaRecorder) y las acciones AFLY.
// Tres familias basadas en los diseños de Canva de las mesas: Meeting (claro, rojo), Academia (azul/turquesa) y Seminario (azul profundo).
// Producción: el render puede pasar a Satori y los videos finales a Remotion. Aquí no se usan fotos de stock: fondos con degradados y formas.
const FLY_SIZES={feed:[1080,1350,'Feed','1080 × 1350'],historia:[1080,1920,'Historia','1080 × 1920'],pantalla:[1920,1080,'Pantalla','1920 × 1080']};
const FLY_FAM={'super-meeting':'meeting','super-sabado':'meeting',seminario:'seminario'};// el resto usa la familia academia
const FLY_TIT={'super-meeting':['SUPER','MEETING','EVENTO EMPRESARIAL'],'super-sabado':['SÚPER','SÁBADO','EVENTO EMPRESARIAL'],academia:['ACADEMIA DE','LIDERAZGO'],basicos:['ESCUELA DE','BÁSICOS'],'master-class':['MASTER','CLASS'],'panel-salud':['PANEL DE','SALUD'],open:['GANO EXCEL','OPEN'],coffee:['COFFEE','GRUPAL'],seminario:['SEMINARIO DE','INDUCCIÓN','Y BIENVENIDA']};
const FLY_TAG='conexión • inspiración • liderazgo';
const FLY_TASK='Flyer del evento listo';
const FLY_MES=['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'];
const FLY_DIA=['DOMINGO','LUNES','MARTES','MIÉRCOLES','JUEVES','VIERNES','SÁBADO'];
const FLY_SANS='Montserrat, Inter, Arial, sans-serif',FLY_INT='Inter, Arial, sans-serif';
const FLY_ST={
 meeting:{light:true,acc:'#D7141A',acc2:'#8E0A0F',ink:'#1E1E22',sub:'#55555E',lbl:'#D7141A',bar:'rgba(255,255,255,.9)',shape1:'arch'},
 academia:{acc:'#2EE6C5',acc2:'#0A8FB0',ink:'#FFFFFF',sub:'rgba(214,234,247,.85)',lbl:'#2EE6C5',bar:'rgba(3,16,34,.80)',shape1:'circle'},
 seminario:{acc:'#7CC4FF',acc2:'#1F6FE0',ink:'#FFFFFF',sub:'rgba(214,228,250,.86)',lbl:'#8CCBFF',bar:'rgba(3,12,36,.80)',shape1:'cut'}
};
const FLY_KEYS=[['orador','Orador'],['lugar','Lugar'],['hora','Hora'],['fecha','Fecha']];

// ---------- datos del flyer (evento + banco de líderes) ----------
const flyNorm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const flyRangoTxt=n=>{const m=String(n||'').match(/^(diamante (ejecutivo|premier|royal)|diamante|platino|oro)\s+/i);return m?m[1]:''};
const flySinRango=n=>String(n||'').replace(/^(diamante( ejecutivo| premier| royal)?|platino|oro)\s+/i,'').trim();
const flyEv=el=>S.eventos.find(x=>x.id===el?.dataset?.id);
const flyTask=e=>S.tareas.find(x=>x.eventoId===e.id&&x.titulo===FLY_TASK);
function flySpk(o,nombre){const nm=o?.nombre||flySinRango(nombre)||nombre||'';const g=flyNorm(o?.genero);
 return{o,nombre:nm,rango:o?.rango||flyRangoTxt(nombre)||'',foto:oraFoto(o),ini:ini(nm),fem:/^(f|mujer)/.test(g)}}
function flySpeakers(e){const out=[];if(e.orador){const o=(e.oradorId&&S.oradores.find(x=>x.id===e.oradorId))||oraPorNombre(e.orador);out.push(flySpk(o,e.orador))}
 for(const id of e.flyerOradores||[]){const o=S.oradores.find(x=>x.id===id);if(o&&!out.some(s=>s.o&&s.o.id===o.id))out.push(flySpk(o,oraNombre(o)))}
 return out.slice(0,4)}
const flyLabel=sp=>sp.length>1?(sp.every(s=>s.fem)?'SPEAKERS INVITADAS':'SPEAKERS INVITADOS'):(sp[0]?.fem?'SPEAKER INVITADA':'SPEAKER INVITADO');
// Hora con AM/PM. ok=false cuando el texto no deja claro si es mañana o tarde.
function flyHora(hm,txt){if(/^\d\d:\d\d$/.test(hm||'')){const [H,M]=hm.split(':').map(Number);return{t:((H%12)||12)+':'+pad(M)+(H<12?' AM':' PM'),ok:true}}
 const s=String(txt||'').trim();if(!s)return{t:'',ok:false};const m=s.match(/^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s*m\.?$/i);
 if(m)return{t:+m[1]+':'+(m[2]||'00')+' '+m[3].toUpperCase()+'M',ok:true};return{t:s,ok:/\b[ap]\.?\s*m\b/i.test(s)}}
function flyBol(e){let modo=e.modo,p=+e.precio||0;const cur=e.moneda||'COP';
 if(!modo){const ps=(e.entradas||[]).map(t=>+t.precio||0).filter(Boolean);p=ps.length?Math.min(...ps):0;modo=p?'valor':'gratis'}
 const val=p?'$'+Math.round(p).toLocaleString('es-CO')+' '+cur:'';
 if(modo==='gratis')return{modo,l:'BOLETERÍA',v:'ENTRADA GRATIS',s:''};
 if(modo==='cupos')return{modo,l:'CUPOS LIMITADOS',v:val||'Con registro',s:''};
 if(modo==='2x1')return{modo,l:'BOLETERÍA 2x1',v:val||'2x1',s:'Entran 2 personas'};
 return{modo,l:'BOLETERÍA',v:val||'Por confirmar',s:''}}
function flyData(e){const ms=S.mesas.find(m=>m.id===e.mesaId)||{};const [Y,M,D]=String(e.fecha||'').split('-').map(Number);const dt=Y&&M&&D?new Date(Y,M-1,D):null;
 const fam=FLY_FAM[e.tipo]||'academia';const tit=FLY_TIT[e.tipo]||['EVENTO',String(CATALOGO[e.tipo]?.n||e.nombre||'Leadership').toUpperCase()];
 return{e,fam,tit,ciudad:ms.ciudad||'',pais:ms.pais||'',dia:dt?String(D):'',mes:dt?FLY_MES[M-1]:'',sem:dt?FLY_DIA[dt.getDay()]:'',
  ap:flyHora(e.horaApertura),ini:flyHora(e.horaInicio,e.hora),virtual:e.formato==='Virtual',lugar:e.lugar||'',dir:[e.direccion,e.piso?'Piso '+e.piso:''].filter(Boolean).join(' · '),
  bol:flyBol(e),spk:flySpeakers(e),link:APP_URL+'#pagina'}}
// Lo que se compara para "cambió después de aprobar" (no depende de S: sirve también en demoFlyers)
function flyDatos(e){const ap=flyHora(e.horaApertura),ini=flyHora(e.horaInicio,e.hora);
 const ex=(e.flyerOradores||[]).map(id=>{const o=(S.oradores.length?S.oradores:D.oradores).find(x=>x.id===id);return o?oraNombre(o):''}).filter(Boolean);
 return{orador:[e.orador||'',...ex].filter(Boolean).join(' · '),lugar:[e.lugar,e.direccion,e.piso?'piso '+e.piso:''].filter(Boolean).join(', '),hora:[ap.t?'Apertura '+ap.t:'',ini.t?'Inicio '+ini.t:''].filter(Boolean).join(' · '),fecha:e.fecha?fdate(e.fecha):''}}
// Re-aprobación: el orador cambió (Sprint 2 marca flyerRehacer) o los speakers no son los aprobados
function flyPend(e){if(!e)return false;if(e.flyerRehacer)return true;const a=e.flyerAprob?.datos;return !!a&&a.orador!==flyDatos(e).orador}
function flyCambios(e){const a=e?.flyerPub;if(!a)return[];const n=flyDatos(e);return FLY_KEYS.filter(([k])=>(a[k]||'')!==(n[k]||'')).map(([k,l])=>({k,l,antes:a[k]||'',ahora:n[k]||''}))}
// Reemplaza flyerOK de Sprint 1 (compuerta de Venta): tarea aprobada y sin cambio de orador pendiente
const flyerOK=e=>!comitesEv(e).includes('Comunicaciones')||(tareaHecha(e,FLY_TASK)&&!flyPend(e));
function flyAprobado(e){const t=flyTask(e);return (t?t.estado==='hecho':!!e.flyerAprob)&&!flyPend(e)}
function flyEstado(e){if(flyPend(e))return['v','Rehacer: cambió el orador'];const t=flyTask(e);if(flyAprobado(e))return['h','Aprobado'];if(t&&t.estado==='revision')return['r','Por aprobar'];return['p','Sin aprobar']}
function flyVenueCity(e){const v=(S.lugares||[]).find(l=>l.id&&l.id===e.lugarId);if(v&&v.ciudad)return v.ciudad;if(e.lugarCiudad)return e.lugarCiudad;
 const txt=' '+flyNorm((e.lugar||'')+' '+(e.direccion||'')).replace(/[^a-z0-9]+/g,' ')+' ';const own=flyNorm(S.mesas.find(m=>m.id===e.mesaId)?.ciudad);if(own&&txt.includes(' '+own+' '))return '';
 return [...new Set(S.mesas.map(m=>m.ciudad).filter(Boolean))].find(c=>{const n=flyNorm(c);return n&&n!==own&&txt.includes(' '+n.replace(/[^a-z0-9]+/g,' ')+' ')})||''}
// Revisión antes de aprobar: 'v' bloquea, 'w' avisa
function flyChecks(e){const d=flyData(e);const out=[];
 if(!e.orador)out.push(['v','Falta el orador.']);else if(!oradorOK(e))out.push(['w','El orador no ha confirmado. El evento no pasa a Venta hasta que confirme.']);
 if(!e.fecha)out.push(['v','Falta la fecha.']);if(!e.lugar)out.push(['v',d.virtual?'Falta la plataforma o el enlace.':'Falta el lugar.']);
 const vc=d.virtual?'':flyVenueCity(e);if(vc&&d.ciudad&&flyNorm(vc)!==flyNorm(d.ciudad))out.push(['w',`El lugar parece estar en ${vc} y el evento es en ${d.ciudad}.`]);
 if(!d.ini.t)out.push(['v','Falta la hora de inicio.']);else if(!d.ini.ok)out.push(['w',`La hora de inicio (${d.ini.t}) no dice AM o PM.`]);
 if(!d.ap.t)out.push(['w','Falta la hora de apertura de puertas.']);else if(!d.ap.ok)out.push(['w',`La apertura (${d.ap.t}) no dice AM o PM.`]);
 d.spk.forEach(s=>{if(!s.foto)out.push(['w',`Falta la foto de ${s.nombre}: sale con sus iniciales.`]);if(!s.rango)out.push(['w',`${s.nombre} no tiene rango en el banco de líderes.`])});
 return out}

// ---------- utilidades de dibujo ----------
let FLY_C=null;
async function flyFont(){if(FLY_C)return FLY_C;
 try{await Promise.race([Promise.all(['700 100px Oswald','300 40px Inter','900 40px Inter','700 40px Montserrat','600 40px Montserrat'].map(f=>document.fonts.load(f))),new Promise(r=>setTimeout(r,1500))])}catch(_){}
 const osw=!!document.fonts&&[...document.fonts].some(f=>/oswald/i.test(f.family)&&f.status==='loaded');
 const C=osw?{c:'Oswald, Inter, sans-serif',cw:700,sx:1}:{c:'Inter, Arial, sans-serif',cw:900,sx:.78};
 const x=document.createElement('canvas').getContext('2d');x.font=`${C.cw} 100px ${C.c}`;C.cap=(x.measureText('H').actualBoundingBoxAscent||72)/100;if(osw)FLY_C=C;return C}
const flyRnd=s=>()=>(s=(s*16807)%2147483647)/2147483647;
function flyRR(x,X,Y,w,h,r){r=Math.max(0,Math.min(r,w/2,h/2));x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+w,Y,X+w,Y+h,r);x.arcTo(X+w,Y+h,X,Y+h,r);x.arcTo(X,Y+h,X,Y,r);x.arcTo(X,Y,X+w,Y,r);x.closePath()}
const flyLS=(x,v)=>{if('letterSpacing' in x)x.letterSpacing=v+'px'};
// Una línea: se encoge (y si hace falta se comprime) para no pasar de maxW. Y es la línea base.
function flyT(x,s,X,Y,o){s=String(s??'');let sz=o.sz,sx=o.sx||1;const fam=o.f||FLY_SANS;
 const set=()=>{x.font=`${o.w||600} ${sz}px ${fam}`;flyLS(x,o.ls?o.ls*sz:0)};const mw=()=>Math.max(0,x.measureText(s).width-(o.ls&&s?o.ls*sz:0))*sx;
 set();let w=mw();if(o.maxW&&w>o.maxW){sz=Math.max(o.minSz||sz*.62,sz*o.maxW/w);set();w=mw();if(w>o.maxW){sx*=o.maxW/w;w=o.maxW}}
 if(!o.dry&&s){const X0=o.al==='center'?X-w/2:o.al==='right'?X-w:X;x.save();x.translate(X0,Y);x.scale(sx,1);x.textAlign='left';x.textBaseline='alphabetic';x.fillStyle=typeof o.c==='function'?o.c(x,w/sx,sz):(o.c||'#fff');if(o.shadow){x.shadowColor=o.shadow;x.shadowBlur=sz*.25;x.shadowOffsetY=sz*.04}x.fillText(s,0,0);x.restore()}
 flyLS(x,0);return{w,sz,sx}}
function flyWrap(x,s,maxW){const ws=String(s||'').split(/\s+/).filter(Boolean);const L=[];let l='';for(const w of ws){const t=l?l+' '+w:w;if(l&&x.measureText(t).width>maxW){L.push(l);l=w}else l=t}if(l)L.push(l);return L}
// Párrafo: hasta o.lines líneas; baja el tamaño hasta minSz y si aún no cabe corta con "…". Devuelve el alto desde la primera línea base.
function flyP(x,s,X,Y,o){let sz=o.sz;const min=o.minSz||Math.round(sz*.72),n=o.lines||2,fam=o.f||FLY_SANS;let L;
 for(;;){x.font=`${o.w||500} ${sz}px ${fam}`;flyLS(x,o.ls?o.ls*sz:0);L=flyWrap(x,s,o.maxW);if(L.length<=n||sz<=min)break;sz=Math.max(min,sz-2)}
 if(L.length>n){L=L.slice(0,n);let l=L[n-1];while(l.length>1&&x.measureText(l+'…').width>o.maxW)l=l.slice(0,-1);L[n-1]=l.replace(/[\s,·]+$/,'')+'…'}
 flyLS(x,0);const lh=sz*(o.lh||1.16);if(!o.dry)L.forEach((l,i)=>flyT(x,l,X,Y+i*lh,Object.assign({},o,{sz,minSz:sz*.8})));
 return{n:L.length,sz,lh,h:L.length?(L.length-1)*lh:0}}
function flyIcon(x,k,cx,cy,s,col,lw){x.save();x.strokeStyle=col;x.fillStyle=col;x.lineWidth=lw||Math.max(2,s*.08);x.lineCap='round';x.lineJoin='round';const r=s/2;
 if(k==='clock'){x.beginPath();x.arc(cx,cy,r*.8,0,7);x.stroke();x.beginPath();x.moveTo(cx,cy-r*.45);x.lineTo(cx,cy);x.lineTo(cx+r*.35,cy+r*.2);x.stroke()}
 else if(k==='door'){x.beginPath();x.rect(cx-r*.5,cy-r*.75,r,r*1.5);x.stroke();x.beginPath();x.arc(cx+r*.25,cy,r*.08,0,7);x.fill();x.beginPath();x.moveTo(cx-r*.85,cy+r*.75);x.lineTo(cx+r*.85,cy+r*.75);x.stroke()}
 else if(k==='ticket'){x.save();x.translate(cx,cy);x.rotate(-.35);x.beginPath();x.moveTo(-r*.8,-r*.42);x.lineTo(r*.8,-r*.42);x.lineTo(r*.8,-r*.14);x.arc(r*.8,0,r*.14,-Math.PI/2,Math.PI/2,true);x.lineTo(r*.8,r*.42);x.lineTo(-r*.8,r*.42);x.lineTo(-r*.8,r*.14);x.arc(-r*.8,0,r*.14,Math.PI/2,-Math.PI/2,true);x.closePath();x.stroke();x.setLineDash([s*.06,s*.06]);x.beginPath();x.moveTo(r*.2,-r*.3);x.lineTo(r*.2,r*.3);x.stroke();x.restore()}
 else if(k==='pin'){x.beginPath();x.arc(cx,cy-r*.2,r*.5,Math.PI*.85,Math.PI*.15);x.lineTo(cx,cy+r*.8);x.closePath();x.stroke();x.beginPath();x.arc(cx,cy-r*.2,r*.17,0,7);x.stroke()}
 else if(k==='web'){x.beginPath();x.arc(cx,cy,r*.8,0,7);x.stroke();x.beginPath();x.ellipse(cx,cy,r*.35,r*.8,0,0,7);x.stroke();x.beginPath();x.moveTo(cx-r*.8,cy);x.lineTo(cx+r*.8,cy);x.stroke()}
 x.restore()}
function flyBadge(x,txt,cx,cy,h,maxW){txt=String(txt||'').toUpperCase();if(!txt)return 0;const n=flyNorm(txt);
 const pal=/oro/.test(n)&&!/diamante/.test(n)?['#FFF1C2','#E3B85A','#A87B25','#3A2905']:/platino/.test(n)?['#FBFCFD','#C4CAD2','#8E97A3','#1F242B']:['#FFFFFF','#CFDCEE','#8EA6C6','#132340'];
 const sz=h*.42,dw=h*.42,padX=h*.5;x.font=`700 ${sz}px ${FLY_SANS}`;flyLS(x,sz*.08);let tw=x.measureText(txt).width;flyLS(x,0);let w=Math.min(maxW||9999,tw+dw+padX*2+h*.18);
 const X=cx-w/2,Y=cy-h/2;x.save();x.shadowColor='rgba(0,0,0,.28)';x.shadowBlur=h*.35;x.shadowOffsetY=h*.08;const g=x.createLinearGradient(0,Y,0,Y+h);g.addColorStop(0,pal[0]);g.addColorStop(.55,pal[1]);g.addColorStop(1,pal[2]);x.fillStyle=g;flyRR(x,X,Y,w,h,h/2);x.fill();x.restore();
 x.save();x.strokeStyle='rgba(255,255,255,.75)';x.lineWidth=Math.max(1.5,h*.05);flyRR(x,X+h*.06,Y+h*.06,w-h*.12,h-h*.12,h/2);x.stroke();x.restore();
 const dx=X+padX*.75+dw/2;x.save();x.fillStyle=pal[3];x.beginPath();x.moveTo(dx,cy-dw*.48);x.lineTo(dx+dw*.42,cy-dw*.1);x.lineTo(dx,cy+dw*.5);x.lineTo(dx-dw*.42,cy-dw*.1);x.closePath();x.fill();x.restore();
 flyT(x,txt,dx+dw*.7,cy+sz*.36,{sz,w:700,ls:.08,c:pal[3],maxW:w-(dx+dw*.7-X)-padX*.7});return w}
function flyPhoto(x,img,X,Y,w,h,shape,st,txt){x.save();const r=w/2;x.beginPath();
 if(shape==='circle')x.arc(X+r,Y+r,r,0,7);else if(shape==='arch'){x.moveTo(X,Y+h);x.lineTo(X,Y+r);x.arc(X+r,Y+r,r,Math.PI,0);x.lineTo(X+w,Y+h);x.closePath()}else flyRR(x,X,Y,w,h,w*.18);
 x.save();x.shadowColor='rgba(0,0,0,.35)';x.shadowBlur=w*.08;x.shadowOffsetY=w*.03;x.fillStyle=st.light?'#fff':'#0b1f3d';x.fill();x.restore();x.clip();
 if(img){const k=Math.max(w/img.width,h/img.height);const iw=img.width*k,ih=img.height*k;x.drawImage(img,X+(w-iw)/2,Y-(ih-h)*.18,iw,ih)}
 else{const g=x.createLinearGradient(X,Y,X+w,Y+h);g.addColorStop(0,st.acc);g.addColorStop(1,st.acc2);x.fillStyle=g;x.fillRect(X,Y,w,h);x.fillStyle='rgba(255,255,255,.14)';x.beginPath();x.arc(X+w/2,Y+h*1.02,w*.46,Math.PI,0);x.fill();
  flyT(x,txt,X+w/2,Y+h*.5+w*.13,{sz:w*.34,w:700,c:'#fff',al:'center',maxW:w*.8})}
 if(shape==='cut'){const g=x.createLinearGradient(0,Y+h*.68,0,Y+h);g.addColorStop(0,'rgba(6,22,58,0)');g.addColorStop(1,'rgba(6,22,58,.92)');x.fillStyle=g;x.fillRect(X,Y+h*.6,w,h*.4)}
 x.restore();
 if(shape!=='cut'){x.save();x.lineWidth=Math.max(3,w*.022);x.strokeStyle=st.light?st.acc:st.acc;x.beginPath();if(shape==='circle')x.arc(X+r,Y+r,r+x.lineWidth*.6,0,7);else{const o=x.lineWidth*.6;x.moveTo(X-o,Y+h);x.lineTo(X-o,Y+r);x.arc(X+r,Y+r,r+o,Math.PI,0);x.lineTo(X+w+o,Y+h)}x.stroke();x.restore()}}
function flyQRfake(t){const c=document.createElement('canvas');const n=25;c.width=c.height=n;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,n,n);let h=0;for(const ch of t)h=(h*31+ch.charCodeAt(0))>>>0;const r=flyRnd(h%2147483646+1);x.fillStyle='#000';
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(r()>.52)x.fillRect(i,j,1,1);for(const [a,b] of [[0,0],[n-7,0],[0,n-7]]){x.fillStyle='#fff';x.fillRect(a-1<0?0:a-1,b-1<0?0:b-1,9,9);x.fillStyle='#000';x.fillRect(a,b,7,7);x.fillStyle='#fff';x.fillRect(a+1,b+1,5,5);x.fillStyle='#000';x.fillRect(a+2,b+2,3,3)}return c}
const FLY_QR={};
function flyQR(t){if(FLY_QR[t])return FLY_QR[t];let c=null;try{if(window.QRCode){const dv=document.createElement('div');new QRCode(dv,{text:t,width:256,height:256});c=dv.querySelector('canvas')}}catch(_){c=null}return FLY_QR[t]=c||flyQRfake(t)}
const FLY_IMG=new Map();
function flyImg(src){if(!src)return Promise.resolve(null);if(FLY_IMG.has(src))return FLY_IMG.get(src);const p=new Promise(r=>{const im=new Image();im.onload=()=>r(im.naturalWidth?im:null);im.onerror=()=>r(null);im.src=src});FLY_IMG.set(src,p);return p}
async function flyAssets(d){const lg=document.querySelector('img.logo');const [logo,...fotos]=await Promise.all([flyImg(lg?lg.src:''),...d.spk.map(s=>flyImg(s.foto))]);return{logo,fotos,qr:flyQR(d.link)}}

// ---------- fondos (se dibujan una vez por familia y tamaño) ----------
const FLY_AM=[[.05,.08],[.2,.03],[.4,.02],[.6,.04],[.72,.1],[.66,.16],[.6,.22],[.56,.3],[.48,.36],[.44,.42],[.42,.46],[.5,.49],[.62,.53],[.72,.58],[.7,.66],[.62,.74],[.56,.82],[.5,.92],[.46,1],[.43,.96],[.44,.86],[.42,.74],[.38,.62],[.4,.54],[.38,.5],[.33,.46],[.26,.4],[.22,.32],[.16,.24],[.08,.18],[.02,.12]];
function flyIn(px,py){let c=false;for(let i=0,j=FLY_AM.length-1;i<FLY_AM.length;j=i++){const [xi,yi]=FLY_AM[i],[xj,yj]=FLY_AM[j];if((yi>py)!==(yj>py)&&px<(xj-xi)*(py-yi)/(yj-yi)+xi)c=!c}return c}
function flyMap(x,bx,by,bw,bh,rgb,step,alpha){let row=0;
 for(let Y=by;Y<by+bh;Y+=step,row++)for(let X=bx+(row%2?step/2:0);X<bx+bw;X+=step)if(flyIn((X-bx)/bw,(Y-by)/bh)){x.fillStyle=`rgba(${rgb},${(alpha*(1.15-(X-bx)/bw*.7)).toFixed(3)})`;x.beginPath();x.arc(X,Y,step*.2,0,7);x.fill()}
 const N=[[.3,.2],[.58,.14],[.46,.4],[.6,.62],[.48,.86],[.14,.16]].map(([a,b])=>[bx+a*bw,by+b*bh]);
 x.strokeStyle=`rgba(${rgb},.28)`;x.lineWidth=step*.13;for(let i=0;i<N.length-1;i++){const [a,b]=N[i],[c,d]=N[i+1];x.beginPath();x.moveTo(a,b);x.quadraticCurveTo((a+c)/2+step*4,(b+d)/2-step*3,c,d);x.stroke()}
 for(const [X,Y] of N){const g=x.createRadialGradient(X,Y,0,X,Y,step*3.2);g.addColorStop(0,`rgba(${rgb},.5)`);g.addColorStop(1,`rgba(${rgb},0)`);x.fillStyle=g;x.beginPath();x.arc(X,Y,step*3.2,0,7);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(X,Y,step*.35,0,7);x.fill()}}
function flyTower(x,cx,top,bw,H,rgb,a){const h=H-top;let y=H;for(const [wf,hf] of [[1,.42],[.86,.24],[.72,.15],[.56,.1],[.38,.06]]){const w=bw*wf,th=h*hf*.97;const g=x.createLinearGradient(cx-w/2,0,cx+w/2,0);g.addColorStop(0,`rgba(${rgb},${a*.6})`);g.addColorStop(.45,`rgba(${rgb},${a})`);g.addColorStop(1,`rgba(${rgb},${a*.4})`);x.fillStyle=g;x.fillRect(cx-w/2,y-th,w,th);x.fillStyle=`rgba(${rgb},${a*.45})`;for(let yy=y-th+6;yy<y;yy+=12)x.fillRect(cx-w/2,yy,w,1.5);y-=th}
 x.fillStyle=`rgba(${rgb},${a})`;x.fillRect(cx-2,y-h*.07,4,h*.07)}
function flyBgMeeting(x,W,H){const P=H>W;let g=x.createLinearGradient(0,0,W*.4,H);g.addColorStop(0,'#FFFFFF');g.addColorStop(1,'#EAECF1');x.fillStyle=g;x.fillRect(0,0,W,H);
 const tw=P?W*.1:H*.11;for(const [cx,t] of P?[[W*.8,H*.2],[W*.94,H*.13]]:[[W*.8,H*.12],[W*.92,H*.05]])flyTower(x,cx,t,tw,H,'70,76,92',.13);
 flyMap(x,P?-W*.08:-W*.02,P?H*.16:H*.08,P?W*.74:W*.44,P?H*.78:H*.9,'215,20,26',P?14:13,.26);
 const t1=P?[W*.78,H*.8]:[W*.84,H*.74];x.beginPath();x.moveTo(t1[0],H);x.lineTo(W,t1[1]);x.lineTo(W,H);x.closePath();g=x.createLinearGradient(t1[0],H,W,t1[1]);g.addColorStop(0,'rgba(215,20,26,.15)');g.addColorStop(.4,'#D7141A');g.addColorStop(1,'#7E080D');x.fillStyle=g;x.fill();
 x.beginPath();x.moveTo(t1[0]-W*.05,H);x.lineTo(W,t1[1]-H*.06);x.lineTo(W,t1[1]-H*.045);x.lineTo(t1[0]-W*.02,H);x.closePath();x.fillStyle='rgba(215,20,26,.35)';x.fill()}
function flyBgAcademia(x,W,H){const P=H>W;let g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0A2140');g.addColorStop(.45,'#0F4A68');g.addColorStop(.72,'#0C3550');g.addColorStop(1,'#061528');x.fillStyle=g;x.fillRect(0,0,W,H);
 g=x.createRadialGradient(W*.5,H*.42,0,W*.5,H*.42,Math.max(W,H)*.6);g.addColorStop(0,'rgba(140,225,255,.30)');g.addColorStop(1,'rgba(140,225,255,0)');x.fillStyle=g;x.fillRect(0,0,W,H);
 const r=flyRnd(7),hz=H*(P?.62:.66);let X=-10;while(X<W){const bw=(34+r()*70)*(W/1080),bh=H*(P?.06:.08)+r()*H*(P?.24:.34);x.fillStyle=`rgba(150,215,245,${(.05+r()*.06).toFixed(3)})`;x.fillRect(X,hz-bh,bw-5,bh+H);x.fillStyle='rgba(200,240,255,.09)';for(let yy=hz-bh+10;yy<hz;yy+=18)for(let xx=X+6;xx<X+bw-12;xx+=14)if(r()>.5)x.fillRect(xx,yy,5,7);X+=bw}
 const tw=P?W*.09:H*.09;for(const [cx,t] of P?[[W*.82,H*.08],[W*.95,H*.03]]:[[W*.86,H*.05],[W*.95,H*.01]])flyTower(x,cx,t,tw,H*.98,'170,225,250',.16);
 x.lineWidth=(P?12:10);for(let i=0;i<7;i++){x.strokeStyle=`rgba(190,240,255,${(.07-i*.008).toFixed(3)})`;x.beginPath();x.ellipse(W*.5,H*1.02,W*(.25+i*.12),H*(.12+i*.045),0,Math.PI,0);x.stroke()}
 g=x.createLinearGradient(0,0,W,0);g.addColorStop(0,'rgba(46,230,197,0)');g.addColorStop(.5,'rgba(46,230,197,.35)');g.addColorStop(1,'rgba(46,230,197,0)');x.fillStyle=g;x.fillRect(0,hz,W,3);
 g=x.createLinearGradient(0,H*.72,0,H);g.addColorStop(0,'rgba(4,14,28,0)');g.addColorStop(1,'rgba(4,14,28,.85)');x.fillStyle=g;x.fillRect(0,H*.72,W,H*.28)}
function flyBgSeminario(x,W,H){const P=H>W;let g=x.createRadialGradient(W*.5,H*.36,0,W*.5,H*.36,Math.max(W,H)*.85);g.addColorStop(0,'#2C66BC');g.addColorStop(.35,'#143F80');g.addColorStop(.7,'#09214F');g.addColorStop(1,'#041232');x.fillStyle=g;x.fillRect(0,0,W,H);
 for(let i=-3;i<=3;i++){x.beginPath();x.moveTo(W*.5+i*W*.03,-20);x.lineTo(W*.5+i*W*.2-W*.06,H*.8);x.lineTo(W*.5+i*W*.2+W*.06,H*.8);x.closePath();g=x.createLinearGradient(0,0,0,H*.8);g.addColorStop(0,'rgba(170,210,255,.12)');g.addColorStop(1,'rgba(170,210,255,0)');x.fillStyle=g;x.fill()}
 const r=flyRnd(11);for(let i=0;i<70;i++){const X=r()*W,Y=H*(.45+r()*.5),rr=(8+r()*34)*(W/1080);x.fillStyle=`rgba(160,205,255,${(.03+r()*.08).toFixed(3)})`;x.beginPath();x.arc(X,Y,rr,0,7);x.fill()}
 for(let row=0;row<5;row++){const y0=H*(P?.76:.72)+row*H*.04,sz=(22+row*7)*(W/1080);x.fillStyle=`rgba(2,10,32,${(.18+row*.07).toFixed(2)})`;for(let X=-sz;X<W+sz;X+=sz*(1.5+r()*.6)){const yy=y0+(r()-.5)*sz*.5;x.beginPath();x.arc(X,yy,sz*.42,0,7);x.fill();x.beginPath();x.ellipse(X,yy+sz*1.15,sz*.95,sz*.75,0,Math.PI,0);x.fill();x.fillRect(X-sz*.95,yy+sz*1.15,sz*1.9,H)}}
 const tw=P?W*.08:H*.08;for(const [cx,t] of P?[[W*.86,H*.1],[W*.96,H*.06]]:[[W*.88,H*.06],[W*.96,H*.02]])flyTower(x,cx,t,tw,H*.9,'180,215,255',.12);
 x.lineWidth=P?5:4;for(let i=0;i<3;i++){g=x.createLinearGradient(0,0,W,0);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,`rgba(220,236,255,${.5-i*.14})`);g.addColorStop(1,'rgba(255,255,255,0)');x.strokeStyle=g;x.beginPath();x.moveTo(-W*.1,H*(.86+i*.015));x.quadraticCurveTo(W*.5,H*(.74+i*.02),W*1.1,H*(.84+i*.015));x.stroke()}
 g=x.createLinearGradient(0,H*.8,0,H);g.addColorStop(0,'rgba(3,10,30,0)');g.addColorStop(1,'rgba(3,10,30,.8)');x.fillStyle=g;x.fillRect(0,H*.8,W,H*.2)}
const FLY_BG=new Map();
function flyBg(fam,W,H){const k=fam+W+'x'+H;if(FLY_BG.has(k))return FLY_BG.get(k);const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');({meeting:flyBgMeeting,academia:flyBgAcademia,seminario:flyBgSeminario})[fam](x,W,H);FLY_BG.set(k,c);return c}

// ---------- piezas del flyer (cada una agrega "ops" con su tiempo de entrada para el video) ----------
function fLogo(R,X,Y,s,onDark){const {A,st}=R;R.op(.15,x=>{if(A.logo&&onDark){x.save();x.globalCompositeOperation='screen';const k=Math.min(s/A.logo.width,s/A.logo.height);x.drawImage(A.logo,X+(s-A.logo.width*k)/2,Y+(s-A.logo.height*k)/2,A.logo.width*k,A.logo.height*k);x.restore()}
 else{x.save();x.shadowColor='rgba(0,0,0,.25)';x.shadowBlur=s*.12;x.fillStyle='#0B0A08';x.beginPath();x.arc(X+s/2,Y+s/2,s/2,0,7);x.fill();x.restore();x.save();x.beginPath();x.arc(X+s/2,Y+s/2,s/2,0,7);x.clip();
  if(A.logo){const k=Math.min(s*.78/A.logo.width,s*.78/A.logo.height);x.drawImage(A.logo,X+(s-A.logo.width*k)/2,Y+(s-A.logo.height*k)/2,A.logo.width*k,A.logo.height*k)}else flyT(x,'LA',X+s/2,Y+s*.62,{sz:s*.36,w:700,c:'#D4AF5F',al:'center'});x.restore();
  x.strokeStyle='#C9A24E';x.lineWidth=Math.max(2,s*.03);x.beginPath();x.arc(X+s/2,Y+s/2,s/2-x.lineWidth/2,0,7);x.stroke()}
 const c=st.light?'#8A6420':'#E9CD87';flyT(x,'LEADERSHIP',X+s/2,Y+s+s*.17,{sz:s*.12,w:700,ls:.22,c,al:'center',maxW:s*1.5});flyT(x,'LAS AMÉRICAS',X+s/2,Y+s+s*.33,{sz:s*.1,w:600,ls:.22,c,al:'center',maxW:s*1.5})});return Y+s+s*.36}
function fCity(R,cx,y,maxW,col,al){const {d,st}=R;const sz=40;R.op(.3,x=>{const r=flyT(x,d.ciudad.toUpperCase(),cx,y,{sz,w:700,ls:.42,c:col||st.acc,al:al||'center',maxW});if(d.pais)flyT(x,d.pais.toUpperCase(),cx,y+r.sz*.6+26,{sz:20,w:600,ls:.4,c:st.sub,al:al||'center',maxW})},{l:1})}
function fDate(R,X,Y,col){const {d,C}=R;if(!d.dia)return Y;const s1=112,s2=84;const y1=Y+s1*C.cap,y2=y1+14+s2*C.cap;
 R.op(.45,x=>{flyT(x,d.dia,X,y1,{sz:s1,w:C.cw,f:C.c,sx:C.sx,c:col,maxW:190});flyT(x,d.mes,X,y2,{sz:s2,w:C.cw,f:C.c,sx:C.sx,c:col,maxW:190})},{l:1});return y2}
const flyAcc=s=>/[ÁÉÍÓÚÑ]/.test(s||'')?.17:0;
function fTitle(R,X,Y,w,k,al){const {d,C,st}=R;const fam=d.fam,t=d.tit;
 if(fam==='meeting'){const s1=Math.round(250*k);const r1=flyT(R.x,t[0],0,0,{sz:s1,w:C.cw,f:C.c,sx:C.sx,maxW:w,dry:1});const y1=Y+r1.sz*(C.cap+flyAcc(t[0]));const tw=Math.max(r1.w,w*.5);
  let s2=Math.round(100*k);const m2=flyT(R.x,t[1]||'',0,0,{sz:s2,w:300,f:FLY_INT,ls:.14,dry:1});s2=Math.min(Math.round(140*k),s2*tw/Math.max(1,m2.w));const y2=y1+24*k+s2*.73;const y3=y2+36*k+30*k*.73;
  R.op(.6,x=>flyT(x,t[0],X,y1,{sz:s1,w:C.cw,f:C.c,sx:C.sx,maxW:w,c:st.acc,al}),{z:[X+tw/2,y1-r1.sz*C.cap/2]});
  if(t[1])R.op(.95,x=>flyT(x,t[1],X,y2,{sz:s2,w:300,f:FLY_INT,ls:.14,maxW:w,c:st.ink,al}));
  if(t[2])R.op(1.25,x=>flyT(x,t[2],X,y3,{sz:Math.round(30*k),w:600,ls:.42,maxW:Math.min(w,tw),c:st.ink,al}));return y3+10*k}
 const grad=(a,b)=>(x,w,sz)=>{const g=x.createLinearGradient(0,-sz*C.cap,0,0);g.addColorStop(0,a);g.addColorStop(1,b);return g};
 if(fam==='seminario'){const s2=Math.round(210*k);const m2=flyT(R.x,t[1],0,0,{sz:s2,w:C.cw,f:C.c,sx:C.sx,maxW:w,dry:1});const L=al==='center'?X-m2.w/2:X,Rr=L+m2.w;const s1=Math.round(58*k);const y1=Y+s1*.73,y2=y1+20*k+m2.sz*(C.cap+flyAcc(t[1])*.6),y3=y2+24*k+s1*.73;
  R.op(.6,x=>flyT(x,t[0],L,y1,{sz:s1,w:700,ls:.02,c:'#fff',maxW:w}),{l:1});R.op(.9,x=>flyT(x,t[1],L,y2,{sz:s2,w:C.cw,f:C.c,sx:C.sx,maxW:w,c:grad('#BFE3FF','#3D8BF2'),shadow:'rgba(0,0,0,.35)'}),{z:[L+m2.w/2,y2-m2.sz*C.cap/2]});
  R.op(1.2,x=>flyT(x,t[2]||'',Rr,y3,{sz:s1,w:700,ls:.02,c:'#fff',al:'right',maxW:w}),{l:1});return y3+12*k}
 // academia y demás
 const s1=Math.round(116*k),s2=Math.round(222*k);const one=!t[1];const m2=flyT(R.x,one?t[0]:t[1],0,0,{sz:s2,w:C.cw,f:C.c,sx:C.sx,maxW:w,dry:1});const y1=one?Y:Y+s1*(C.cap+flyAcc(t[0])),y2=y1+(one?0:16*k)+m2.sz*(C.cap+flyAcc(one?t[0]:t[1]));
 if(!one)R.op(.6,x=>flyT(x,t[0],X,y1,{sz:s1,w:C.cw,f:C.c,sx:C.sx,maxW:w,c:'#fff',al,shadow:'rgba(0,0,0,.3)'}));
 R.op(.9,x=>flyT(x,one?t[0]:t[1],X,y2,{sz:s2,w:C.cw,f:C.c,sx:C.sx,maxW:w,c:grad('#6FF5DA','#13A9C6'),al,shadow:'rgba(0,0,0,.3)'}),{z:[al==='center'?X:X+m2.w/2,y2-m2.sz*C.cap/2]});
 let y3=y2;if(d.dia){const sz=Math.round(50*k);y3=y2+34*k+sz*.73;R.op(1.25,x=>{const parts=[[d.sem+'   ',500,'#fff'],[d.dia+' ',700,'#fff'],[d.mes,800,st.acc]];x.font=`600 ${sz}px ${FLY_SANS}`;let tw=0;const ws=parts.map(([s,wg])=>{x.font=`${wg} ${sz}px ${FLY_SANS}`;flyLS(x,sz*.06);const m=x.measureText(s).width;tw+=m;return m});flyLS(x,0);const f=Math.min(1,w/tw);let px=al==='center'?X-tw*f/2:X;parts.forEach(([s,wg,c],i)=>{flyT(x,s,px,y3,{sz:sz*f,w:wg,ls:.06,c});px+=ws[i]*f})})}
 return y3+12*k}
// Speakers: 1, 2 o 4 (3 usa la grilla de 4). Calcula la grilla que deja la foto más grande sin pisar el texto.
function fSpk(R,b,o={}){const {d,st,A}=R;const sp=d.spk.length?d.spk:[{nombre:'Por confirmar',rango:'',ini:'?',fem:false,none:1}];const n=sp.length;const shape=n===1?(o.shape1||st.shape1):'circle';const asp=shape==='circle'?1:.84;
 const hd=n>1?Math.round(Math.min(34,b.w/18)):0,hdG=n>1?hd*1.1:0;let best=null;
 for(let cols=1;cols<=n;cols++){if(n===4&&cols===3)continue;const rows=Math.ceil(n/cols);const gap=Math.round(Math.min(b.w,b.h)*.05);const cw=(b.w-gap*(cols-1))/cols,ch=(b.h-hd-hdG-gap*(rows-1))/rows;
  const nsz=Math.max(24,Math.min(n===1?54:42,cw/(n===1?8.5:7.2)));const lsz=n===1?Math.max(20,Math.round(nsz*.5)):0;const bh=Math.round(Math.max(30,Math.min(48,nsz*.95)));
  const txt=bh/2+16+(lsz?lsz*.74+14:0)+nsz*.74+nsz*1.14+8;const s=Math.min(cw*.94/asp,ch-txt,n===1?b.h*.8:9e9);if(s>0&&(!best||s>best.s))best={cols,rows,gap,cw,ch,nsz,lsz,bh,txt,s}}
 if(!best)return;const {cols,rows,gap,cw,nsz,lsz,bh,txt,s}=best;const ph=Math.floor(s),pw=Math.floor(s*asp);const gh=rows*(ph+txt)+(rows-1)*gap;let y0=b.y+hd+hdG+Math.max(0,(b.h-hd-hdG-gh)/2)*(o.top?0:1);
 if(n>1)R.op(1.6,x=>flyT(x,flyLabel(sp),b.x+b.w/2,y0-hdG,{sz:hd*.8,w:700,ls:.3,c:st.lbl,al:'center',maxW:b.w}));
 sp.forEach((p,i)=>{const r=Math.floor(i/cols),c=i%cols;const inRow=Math.min(cols,n-r*cols);const rowW=inRow*cw+(inRow-1)*gap;const cx=b.x+(b.w-rowW)/2+c*(cw+gap)+cw/2;const py=y0+r*(ph+txt+gap);const at=1.8+i*.35;
  if(shape==='cut')R.op(at-.1,x=>{const g=x.createRadialGradient(cx,py+ph*.55,0,cx,py+ph*.55,pw*.95);g.addColorStop(0,'rgba(140,200,255,.45)');g.addColorStop(1,'rgba(140,200,255,0)');x.fillStyle=g;x.fillRect(cx-pw,py-ph*.1,pw*2,ph*1.3)});
  R.op(at,x=>flyPhoto(x,A.fotos[i],cx-pw/2,py,pw,ph,shape,st,p.ini),{z:[cx,py+ph/2]});
  const by=py+ph-(shape==='circle'?bh*.15:bh*.5);if(p.rango)R.op(at+.25,x=>flyBadge(x,p.rango,cx,by,bh,cw*.98),{z:[cx,by]});
  let ty=by+bh/2+16;R.op(at+.35,x=>{let yy=ty;if(lsz){flyT(x,flyLabel(sp),cx,yy+lsz*.74,{sz:lsz,w:700,ls:.22,c:st.lbl,al:'center',maxW:cw});yy+=lsz*.74+14}
   flyP(x,p.nombre,cx,yy+nsz*.74,{sz:nsz,w:700,c:p.none?st.sub:st.ink,al:'center',maxW:cw*.98,lines:2,lh:1.1,minSz:nsz*.56})})})}
// Filas con ícono (familia Meeting)
function fRows(R,b,cols){const {d,st}=R;const it=[['door','APERTURA',d.ap.t||'Por confirmar'],['clock','INICIO',d.ini.t||'Por confirmar'],['ticket',d.bol.l,d.bol.v,d.bol.s],[d.virtual?'web':'pin',d.virtual?'EN LÍNEA':'LUGAR',d.lugar||'Por confirmar',d.virtual?'':d.dir]];
 const groups=cols===2?[[it[0],it[1]],[it[2],it[3]]]:[it];const cw=(b.w-(cols-1)*40)/cols;
 const lay=k=>groups.map(g=>{let h=0;const rows=g.map(r=>{const is=Math.round(50*k),tw=cw-is-22*k;const ls=26*k,vs=34*k,ss=25*k;const v=flyP(R.x,r[2],0,0,{sz:vs,w:700,maxW:tw,lines:r[0]==='pin'||r[0]==='web'?2:1,dry:1,minSz:vs*.6});const sb=r[3]?flyP(R.x,r[3],0,0,{sz:ss,w:500,f:FLY_INT,maxW:tw,lines:2,dry:1}):null;const rh=ls*.73+12*k+v.h+vs*.73+(sb?12*k+sb.h+ss*.73:0);const o={r,is,tw,ls,vs,ss,rh,y:h};h+=rh+28*k;return o});return{rows,h:h-28*k}});
 let k=1,L=lay(k);while(Math.max(...L.map(g=>g.h))>b.h&&k>.55){k-=.05;L=lay(k)}
 let i=0;L.forEach((g,gi)=>{const gx=b.x+gi*(cw+40);g.rows.forEach(o=>{const y=b.y+o.y;const at=3.2+(i++)*.25;R.op(at,x=>{x.save();x.fillStyle='rgba(215,20,26,.08)';x.beginPath();x.arc(gx+o.is/2,y+o.is/2,o.is/2,0,7);x.fill();x.restore();flyIcon(x,o.r[0],gx+o.is/2,y+o.is/2,o.is*.62,st.acc);
   const tx=gx+o.is+22*k;let yy=y+o.ls*.73;flyT(x,o.r[1],tx,yy,{sz:o.ls,w:700,ls:.06,c:st.acc,maxW:o.tw});yy+=12*k+o.vs*.73;const ml=o.r[0]==='pin'||o.r[0]==='web';const v=ml?flyP(x,o.r[2],tx,yy,{sz:o.vs,w:700,c:st.ink,maxW:o.tw,lines:2,minSz:o.vs*.6}):(flyT(x,o.r[2],tx,yy,{sz:o.vs,w:700,c:st.ink,maxW:o.tw,minSz:o.vs*.6}),{h:0});
   if(o.r[3])flyP(x,o.r[3],tx,yy+v.h+12*k+o.ss*.73,{sz:o.ss,w:500,f:FLY_INT,c:st.sub,maxW:o.tw,lines:ml?2:1})},{l:1})})})}
// Barra inferior (Academia y Seminario): celdas con ícono + QR de compra a la derecha
function fBar(R,b,items){const {st,A}=R;const pad=Math.round(b.h*.15),qs=b.h-pad*2,capW=Math.round(qs*.2);const cellsW=b.w-qs-capW-pad*2.6;const wsum=items.reduce((a,t)=>a+(t[4]||1),0);
 R.op(3,x=>{x.save();x.shadowColor='rgba(0,0,0,.35)';x.shadowBlur=30;x.fillStyle=st.bar;flyRR(x,b.x,b.y,b.w,b.h,b.h*.16);x.fill();x.restore();const g=x.createLinearGradient(b.x,0,b.x+b.w,0);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,st.acc);g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(b.x+b.h*.16,b.y,b.w-b.h*.32,3)});
 let cx=b.x+pad;items.forEach((t,i)=>{const cw=cellsW*(t[4]||1)/wsum;const is=Math.round(Math.min(b.h*.3,50));const tx=cx+is+16,tw=cw-is-16-pad*.7;const ml=t[0]==='pin'||t[0]==='web';
  const lay=k=>{const ls=21*k,vs=33*k,ss=21*k;const v=ml?flyP(R.x,t[2],0,0,{sz:vs,w:700,maxW:tw,lines:2,dry:1,minSz:vs*.75}):{h:0};const s=t[3]?(ml?flyP(R.x,t[3],0,0,{sz:ss,w:500,f:FLY_INT,maxW:tw,lines:2,dry:1}):{h:0}):null;return{ls,vs,ss,h:ls*.73+8*k+v.h+vs*.73+(s?8*k+s.h+ss*.73:0)}};
  let k=1,L=lay(k);while(L.h>b.h-pad*1.3&&k>.55){k-=.05;L=lay(k)}const x0=cx,last=i===items.length-1;
  R.op(3.3+i*.25,x=>{flyIcon(x,t[0],x0+is/2,b.y+b.h/2,is,st.acc,Math.max(2.5,is*.07));let yy=b.y+(b.h-L.h)/2+L.ls*.73;flyT(x,t[1],tx,yy,{sz:L.ls,w:700,ls:.08,c:st.acc,maxW:tw});yy+=8*k+L.vs*.73;
   const v=ml?flyP(x,t[2],tx,yy,{sz:L.vs,w:700,c:'#fff',maxW:tw,lines:2,minSz:L.vs*.75}):(flyT(x,t[2],tx,yy,{sz:L.vs,w:700,c:'#fff',maxW:tw,minSz:L.vs*.6}),{h:0});
   if(t[3]){const y3=yy+v.h+8*k+L.ss*.73;ml?flyP(x,t[3],tx,y3,{sz:L.ss,w:500,f:FLY_INT,c:st.sub,maxW:tw,lines:2}):flyT(x,t[3],tx,y3,{sz:L.ss,w:500,f:FLY_INT,c:st.sub,maxW:tw,minSz:L.ss*.7})}
   x.fillStyle='rgba(255,255,255,.16)';x.fillRect(x0+cw-pad*.35,b.y+pad*.8,1.5,b.h-pad*1.6)},{l:1});cx+=cw});
 const qx=b.x+b.w-pad-qs;R.op(4.2,x=>{x.save();x.translate(qx-capW*.35,b.y+b.h/2);x.rotate(-Math.PI/2);flyT(x,'COMPRA AQUÍ',0,0,{sz:Math.min(17,capW*.62),w:700,ls:.14,c:st.acc,al:'center',maxW:qs});x.restore();fQRd(x,A.qr,qx,b.y+pad,qs)},{z:[qx+qs/2,b.y+b.h/2]})}
function fQRd(x,qr,X,Y,s){x.save();x.fillStyle='#fff';flyRR(x,X,Y,s,s,s*.08);x.fill();x.imageSmoothingEnabled=false;const p=s*.08;x.drawImage(qr,X+p,Y+p,s-2*p,s-2*p);x.restore()}
function fTag(R,X,Y,al,col,maxW){R.op(4.6,x=>flyT(x,FLY_TAG,X,Y,{sz:24,w:600,ls:.2,c:col,al,maxW}))}
function fFootMeeting(R,y,m){const {W,st,A}=R;const qs=136;const qx=W-m-qs,qy=y;R.op(4.2,x=>{fQRd(x,A.qr,qx,qy,qs);flyT(x,'COMPRA TU ENTRADA',qx-18,qy+qs*.42,{sz:20,w:700,ls:.1,c:st.ink,al:'right',maxW:260});flyT(x,'escanea el código',qx-18,qy+qs*.42+30,{sz:18,w:500,f:FLY_INT,c:st.sub,al:'right',maxW:260})},{z:[qx+qs/2,qy+qs/2]});
 fTag(R,m,qy+qs-6,'left',st.acc,W-2*m-qs-300)}

// ---------- composición por familia y tamaño ----------
function lMeeting(R,sz){const {W,H,st}=R;const m=64;
 if(sz==='pantalla'){fDate(R,m,m,st.acc);fCity(R,(m+260+1000)/2,m+48,680);fLogo(R,W-m-118,m-8,118,false);const ty=fTitle(R,m,300,940,.98,'left');
  fRows(R,{x:m,y:ty+44,w:960,h:H-m-60-(ty+44)},2);fSpk(R,{x:1080,y:250,w:W-m-1080,h:H-m-136-30-250});fFootMeeting(R,H-m-136,m);return}
 fDate(R,m,m,st.acc);fCity(R,W/2,m+48,W-2*m-2*230);fLogo(R,W-m-118,m-8,118,false);
 if(sz==='historia'){const ty=fTitle(R,m,330,W-2*m,1.12,'left');const qs=136,fy=H-m-qs;const ry=fy-30-300;fSpk(R,{x:m,y:ty+50,w:W-2*m,h:ry-40-(ty+50)});fRows(R,{x:m,y:ry,w:W-2*m,h:300},2);fFootMeeting(R,fy,m);return}
 const ty=fTitle(R,m,300,W-2*m,1,'left');const fy=H-m-136;const by=ty+44,bh=fy-30-by;fRows(R,{x:m,y:by,w:470,h:bh},1);fSpk(R,{x:m+500,y:by,w:W-m-(m+500),h:bh});fFootMeeting(R,fy,m)}
function lAcademia(R,sz){const {W,H,d,st}=R;const m=64;const items=[[d.virtual?'web':'pin',d.virtual?'EN LÍNEA':'LUGAR',d.lugar||'Por confirmar',d.virtual?'':d.dir,1.7],['clock','INICIO',d.ini.t||'Por confirmar',d.ap.t?'Apertura '+d.ap.t:''],['ticket',d.bol.l,d.bol.v,d.bol.s,1.15]];
 if(sz==='pantalla'){fCity(R,m,m+40,720,'#fff','left');fLogo(R,1000-124,m-18,124,true);const ty=fTitle(R,m,250,940,.98,'left');fTag(R,m,ty+60,'left',st.sub,900);const bh=150,by=H-m-bh;fBar(R,{x:m,y:by,w:W-2*m,h:bh},items);fSpk(R,{x:1060,y:m,w:W-m-1060,h:by-40-m});return}
 const tall=sz==='historia';fCity(R,W/2,m+52,W-2*m-2*190,'#fff');fLogo(R,W-m-124,m-18,124,true);const ty=fTitle(R,W/2,tall?300:240,W-2*m,tall?1.15:.96,'center');
 const bh=tall?190:160,tgY=H-m+(tall?-8:4),by=tgY-40-bh;fTag(R,W/2,tgY,'center',st.sub,W-2*m);fBar(R,{x:m*.45,y:by,w:W-m*.9,h:bh},items);fSpk(R,{x:m,y:ty+(tall?60:36),w:W-2*m,h:by-(tall?50:28)-(ty+(tall?60:36))})}
function lSeminario(R,sz){const {W,H,d,st}=R;const m=64;const items=[['ticket',d.bol.l,d.bol.v,d.bol.s,1.1],[d.virtual?'web':'pin',d.virtual?'EN LÍNEA':'LUGAR',d.lugar||'Por confirmar',d.virtual?'':d.dir,1.7],['door','APERTURA',d.ap.t||d.ini.t||'Por confirmar',d.ap.t&&d.ini.t?'Inicio '+d.ini.t:'']];
 if(sz==='pantalla'){fDate(R,m,m,'#fff');fCity(R,(m+220+860)/2,m+48,600,'#fff');fLogo(R,1000-124,m-18,124,true);const ty=fTitle(R,m+20,290,900,.95,'left');fTag(R,m+20,ty+70,'left',st.sub,880);const bh=150,by=H-m-bh;fBar(R,{x:m,y:by,w:W-2*m,h:bh},items);fSpk(R,{x:1060,y:m,w:W-m-1060,h:by-30-m});return}
 const tall=sz==='historia';fDate(R,m,m,'#fff');fCity(R,W/2,m+48,W-2*m-2*230,'#fff');fLogo(R,W-m-124,m-18,124,true);const ty=fTitle(R,W/2,tall?330:268,W-2*m,tall?1.1:.9,'center');
 const bh=tall?190:160,tgY=H-m+(tall?-8:4),by=tgY-40-bh;fTag(R,W/2,tgY,'center',st.sub,W-2*m);fBar(R,{x:m*.45,y:by,w:W-m*.9,h:bh},items);fSpk(R,{x:m,y:ty+(tall?50:20),w:W-2*m,h:by-(tall?40:16)-(ty+(tall?50:24))})}
function flyBuild(x,d,sz,A,C){const [W,H]=FLY_SIZES[sz];const ops=[];const R={x,d,A,C,st:FLY_ST[d.fam],W,H,op:(at,fn,fx)=>ops.push({at,fn,fx})};({meeting:lMeeting,academia:lAcademia,seminario:lSeminario})[d.fam](R,sz);return{W,H,bg:flyBg(d.fam,W,H),ops}}
// t = segundos desde el inicio. Estático: t grande y sin animación.
function flyPaint(x,F,t,anim){const {W,H}=F;x.save();x.fillStyle='#000';x.fillRect(0,0,W,H);
 if(anim){const z=1+.06*Math.min(t,10)/10;x.save();x.globalAlpha=Math.min(1,t/.5);x.translate(W/2,H/2);x.scale(z,z);x.translate(-W/2,-H/2);x.drawImage(F.bg,0,0,W,H);x.restore()}else x.drawImage(F.bg,0,0,W,H);
 for(const o of F.ops){const at=anim?o.at:0;if(t<at)continue;const p=anim?Math.min(1,(t-at)/.7):1,q=1-Math.pow(1-p,3);x.save();x.globalAlpha=q;
  if(p<1){if(o.fx&&o.fx.z){const [cx,cy]=o.fx.z,s=.8+.2*q;x.translate(cx,cy);x.scale(s,s);x.translate(-cx,-cy)}else if(o.fx&&o.fx.l)x.translate(-(1-q)*70,0);else x.translate(0,(1-q)*40)}o.fn(x);x.restore()}
 if(anim&&t>6.2&&t<7.8){const p=(t-6.2)/1.6,bx=-W*.4+p*W*1.8;const g=x.createLinearGradient(bx-W*.15,0,bx+W*.15,H*.3);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,'rgba(255,255,255,.22)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,W,H)}
 x.restore()}
async function flyRender(e,sz,k=1,cv,t=99){sz=FLY_SIZES[sz]?sz:'feed';const d=flyData(e);const C=await flyFont();const A=await flyAssets(d);const [W,H]=FLY_SIZES[sz];cv=cv||document.createElement('canvas');cv.width=Math.round(W*k);cv.height=Math.round(H*k);
 const x=cv.getContext('2d');const F=flyBuild(x,d,sz,A,C);x.setTransform(k,0,0,k,0,0);flyPaint(x,F,t,t<99);x.setTransform(1,0,0,1,0,0);return cv}
const flyFile=(e,s)=>String(e.nombre||'flyer').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w\-]+/g,'-').replace(/-+/g,'-').toLowerCase()+'-'+s;
async function flyerPNG(e,sz){sz=FLY_SIZES[sz]?sz:'feed';try{const cv=await flyRender(e,sz,1);cv.toBlob(b=>guardar(flyFile(e,sz)+'.png',b),'image/png')}catch(err){toast('No se pudo generar el flyer')}}

// ---------- comunicado oficial ----------
async function flyComRender(e,cv,k=1){const C=await flyFont();const ms=S.mesas.find(m=>m.id===e.mesaId)||{};const lg=document.querySelector('img.logo');const logo=await flyImg(lg?lg.src:'');const W=1080,H=1350,m=80;
 cv=cv||document.createElement('canvas');cv.width=Math.round(W*k);cv.height=Math.round(H*k);const x=cv.getContext('2d');x.setTransform(k,0,0,k,0,0);
 let g=x.createLinearGradient(0,0,W*.3,H);g.addColorStop(0,'#0B1A33');g.addColorStop(1,'#132C55');x.fillStyle=g;x.fillRect(0,0,W,H);x.save();x.globalAlpha=.35;flyMap(x,W*.35,H*.1,W*.8,H*.85,'201,162,78',16,.2);x.restore();
 x.strokeStyle='rgba(212,175,95,.7)';x.lineWidth=3;flyRR(x,36,36,W-72,H-72,18);x.stroke();
 const ch=flyCambios(e).length?flyCambios(e):(e.flyerComunicado?.cambios||[]);const n=flyDatos(e);
 if(logo){x.save();x.globalCompositeOperation='screen';const s=110,kk=Math.min(s/logo.width,s/logo.height);x.drawImage(logo,W/2-logo.width*kk/2,m,logo.width*kk,logo.height*kk);x.restore()}else flyT(x,'LEADERSHIP LAS AMÉRICAS',W/2,m+60,{sz:26,w:700,ls:.3,c:'#E9CD87',al:'center'});
 let y=m+130+150*C.cap;flyT(x,'COMUNICADO',W/2,y,{sz:150,w:C.cw,f:C.c,sx:C.sx,c:'#fff',al:'center',maxW:W-2*m});y+=64;flyT(x,'OFICIAL',W/2,y,{sz:44,w:700,ls:.6,c:'#E9CD87',al:'center',maxW:W-2*m});
 y+=58;flyT(x,[ms.nombre,ms.ciudad&&!String(ms.nombre||'').includes(ms.ciudad)?ms.ciudad:'',ms.pais].filter(Boolean).join(' · ').toUpperCase(),W/2,y,{sz:24,w:600,ls:.18,c:'rgba(255,255,255,.75)',al:'center',maxW:W-2*m});
 y+=40;x.fillStyle='rgba(212,175,95,.55)';x.fillRect(W/2-90,y,180,2);y+=66;const r=flyP(x,e.nombre||'Evento',W/2,y,{sz:46,w:700,c:'#fff',al:'center',maxW:W-2*m,lines:2});y+=r.h+70;
 flyT(x,'CAMBIOS EN EL EVENTO',m+10,y,{sz:22,w:700,ls:.3,c:'#E9CD87',maxW:W-2*m});y+=26;
 const fit=(kk,dry)=>{let yy=y;for(const c of ch){const bx=m,bw=W-2*m,pad=26*kk;let h=pad+22*kk*.73;const a=flyP(x,c.antes||'—',0,0,{sz:26*kk,w:400,f:FLY_INT,maxW:bw-2*pad-110,lines:2,dry:1});const b=flyP(x,c.ahora||'Por confirmar',0,0,{sz:34*kk,w:700,maxW:bw-2*pad-110,lines:2,dry:1});
   const yA=yy+h+16*kk+26*kk*.73,yB=yA+a.h+20*kk+34*kk*.73;h=yB+b.h+pad-yy;
   if(!dry){x.fillStyle='rgba(255,255,255,.07)';flyRR(x,bx,yy,bw,h,16);x.fill();flyT(x,c.l.toUpperCase(),bx+pad,yy+pad+22*kk*.73,{sz:22*kk,w:700,ls:.2,c:'#E9CD87'});
    flyT(x,'Antes',bx+pad,yA,{sz:20*kk,w:600,c:'rgba(255,255,255,.55)'});const ra=flyP(x,c.antes||'—',bx+pad+110,yA,{sz:26*kk,w:400,f:FLY_INT,c:'rgba(255,255,255,.6)',maxW:bw-2*pad-110,lines:2});
    x.font=`400 ${ra.sz}px ${FLY_INT}`;flyWrap(x,c.antes||'—',bw-2*pad-110).slice(0,2).forEach((l,i)=>{const w=Math.min(x.measureText(l).width,bw-2*pad-110);x.fillStyle='rgba(255,120,120,.8)';x.fillRect(bx+pad+110,yA+i*ra.lh-ra.sz*.3,w,2)});
    flyT(x,'Ahora',bx+pad,yB,{sz:20*kk,w:700,c:'#fff'});flyP(x,c.ahora||'Por confirmar',bx+pad+110,yB,{sz:34*kk,w:700,c:'#fff',maxW:bw-2*pad-110,lines:2})}
   yy+=h+18*kk}return yy};
 let kk=1;while(fit(kk,1)>H-300&&kk>.6)kk-=.06;y=fit(kk,0)+14;
 const nd=[['Fecha',n.fecha],['Hora',n.hora],['Lugar',n.lugar],['Orador',n.orador]].filter(z=>z[1]);if(y<H-250){flyT(x,'DATOS ACTUALIZADOS',m+10,y+22,{sz:20,w:700,ls:.3,c:'#E9CD87'});y+=50;for(const [l,v] of nd){if(y>H-180)break;flyT(x,l+':',m+10,y,{sz:22,w:700,c:'rgba(255,255,255,.7)'});const rr=flyP(x,v,m+130,y,{sz:22,w:500,f:FLY_INT,c:'#fff',maxW:W-2*m-140,lines:1});y+=rr.h+34}}
 flyT(x,'Las entradas ya compradas siguen válidas.',W/2,H-122,{sz:26,w:600,c:'#fff',al:'center',maxW:W-2*m});flyT(x,FLY_TAG,W/2,H-80,{sz:20,w:600,ls:.2,c:'#E9CD87',al:'center',maxW:W-2*m});
 x.setTransform(1,0,0,1,0,0);return cv}
async function flyComPNG(e){try{const cv=await flyComRender(e,null,1);cv.toBlob(b=>guardar(flyFile(e,'comunicado')+'.png',b),'image/png')}catch(err){toast('No se pudo generar el comunicado')}}

// ---------- vista previa de video (10 s) ----------
const flyRecOK=()=>typeof MediaRecorder!=='undefined'&&!!HTMLCanvasElement.prototype.captureStream;
let FLY_ANIM=0;
async function flyAnim(cv,e,mirror){const tok=++FLY_ANIM;const d=flyData(e);const C=await flyFont();const A=await flyAssets(d);const k=mirror?1:(+cv.dataset.k||.5);const [W,H]=FLY_SIZES.feed;cv.width=Math.round(W*k);cv.height=Math.round(H*k);
 const x=cv.getContext('2d');const F=flyBuild(x,d,'feed',A,C);const mx=mirror?.getContext('2d');const t0=performance.now();
 return new Promise(res=>{const tick=now=>{const t=Math.min(10,(now-t0)/1000);x.setTransform(k,0,0,k,0,0);flyPaint(x,F,t,true);x.setTransform(1,0,0,1,0,0);if(mx)mx.drawImage(cv,0,0,mirror.width,mirror.height);
  if(t<10&&(mirror||tok===FLY_ANIM))requestAnimationFrame(tick);else res()};requestAnimationFrame(tick)})}
async function flyWebm(e){if(!flyRecOK()){toast('Este navegador no exporta video');return}const types=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];const mt=types.find(t=>!MediaRecorder.isTypeSupported||MediaRecorder.isTypeSupported(t))||'';
 const c=document.createElement('canvas');c.width=1080;c.height=1350;const st=c.captureStream(30);let mr;try{mr=new MediaRecorder(st,mt?{mimeType:mt,videoBitsPerSecond:6e6}:{})}catch(err){toast('Este navegador no exporta video');return}
 const ch=[];mr.ondataavailable=ev=>{if(ev.data&&ev.data.size)ch.push(ev.data)};const done=new Promise(r=>mr.onstop=r);toast('Grabando la vista previa (10 s)…');mr.start(250);FLY_ANIM++;
 await flyAnim(c,e,$('#flyVid'));mr.stop();await done;const b=new Blob(ch,{type:'video/webm'});S.flyLastWebm=b.size;await guardar(flyFile(e,'video')+'.webm',b);return b}

// ---------- pintar los <canvas data-fly> después de cada render ----------
const FLY_CACHE=new Map();
const flyKey=e=>JSON.stringify([e.tipo,e.fecha,e.horaApertura,e.horaInicio,e.hora,e.lugar,e.direccion,e.piso,e.modo,e.precio,e.moneda,e.formato,e.orador,e.oradorId,e.flyerOradores,(e.entradas||[]).map(t=>t.precio),S.mesas.find(m=>m.id===e.mesaId)?.ciudad,flySpeakers(e).map(s=>[s.rango,s.fem,s.foto.length,s.foto.slice(-24)])]);
async function flyPaintCanvas(cv){const e=S.eventos.find(x=>x.id===cv.dataset.fly);if(!e)return;const k=+cv.dataset.k||.5;
 if(cv.dataset.com){await flyComRender(e,cv,k);return}const sz=FLY_SIZES[cv.dataset.s]?cv.dataset.s:'feed';const key=flyKey(e)+sz+k;const hit=FLY_CACHE.get(key);
 if(hit){cv.width=hit.width;cv.height=hit.height;cv.getContext('2d').drawImage(hit,0,0);return}
 await flyRender(e,sz,k,cv);const c2=document.createElement('canvas');c2.width=cv.width;c2.height=cv.height;c2.getContext('2d').drawImage(cv,0,0);FLY_CACHE.set(key,c2);if(FLY_CACHE.size>40)FLY_CACHE.delete(FLY_CACHE.keys().next().value)}
async function flyHydrate(){const cs=[...document.querySelectorAll('canvas[data-fly]:not([data-st])')];for(const cv of cs){cv.dataset.st='1';try{await flyPaintCanvas(cv)}catch(err){console.warn('flyer',err)}}}
const flyMO=new MutationObserver(()=>{if(flyMO.p)return;flyMO.p=setTimeout(()=>{flyMO.p=0;flyHydrate()},16)});flyMO.observe(document.body,{childList:true,subtree:true});

// ---------- HTML (reemplazos) ----------
function flyerHTML(e,big){if(e.flyer&&String(e.flyer).startsWith('data:image/'))return `<div class="fly"><img src="${esc(e.flyer)}" alt="Flyer de ${esc(e.nombre)}" style="width:100%;height:100%;object-fit:cover"></div>`;
 const k=big?.5:.4;return `<div class="fly fly2${big?' big':''}"><canvas data-fly="${esc(e.id)}" data-s="feed" data-k="${k}" width="${1080*k}" height="${1350*k}" role="img" aria-label="Flyer de ${esc(e.nombre)}"></canvas></div>`}
// Sincroniza el checklist: si el orador cambió después de aprobar, la tarea vuelve a "Por aprobar"
function flySync(e){if(!flyPend(e))return;const t=flyTask(e);if(!t||t.estado!=='hecho'||!(isDemo(e.id)||S.db))return;S.flyS=S.flyS||{};if(S.flyS[t.id])return;S.flyS[t.id]=1;setTimeout(()=>{Promise.resolve(upd('tareas',t.id,{estado:'revision',cambio:new Date().toISOString(),por:'Cambio de orador'})).catch(()=>{})},0)}
function flyerTab(e){const t=flyTask(e),ch=flyChecks(e),blk=ch.filter(c=>c[0]==='v'),pend=flyPend(e),com=flyCambios(e),est=flyEstado(e),ok=flyAprobado(e);const del=encargados(e,'Comunicaciones')[0];const me=yo();const puedeAp=!me||me.comite==='Comunicaciones'||LIDER.includes(me.rol);const id=esc(e.id);flySync(e);
 const fig=(s,cls)=>{const [W,H,l,dim]=FLY_SIZES[s];const k=s==='pantalla'?.4:.5;return `<figure class="fy-fig ${cls||''}"><canvas data-fly="${id}" data-s="${s}" data-k="${k}" width="${Math.round(W*k)}" height="${Math.round(H*k)}" role="img" aria-label="Flyer ${esc(l.toLowerCase())} de ${esc(e.nombre)}"></canvas><figcaption class="fy-cap"><span><b>${esc(l)}</b> <span class="t3 xs">${esc(dim)}</span></span><button class="btn s" data-a="flyDesc" data-id="${id}" data-s="${s}">Descargar PNG</button></figcaption></figure>`};
 const sp=flySpeakers(e),extra=e.flyerOradores||[];const opts=S.oradores.filter(o=>esOradorL(o)&&o.id!==e.oradorId&&!extra.includes(o.id)&&!sp.some(s=>s.o&&s.o.id===o.id)).sort((a,b)=>String(a.nombre).localeCompare(String(b.nombre)));
 const spRow=(s,i)=>`<div class="fy-sp">${avOra(s.o||{nombre:s.nombre},40)}<span class="mn"><b>${esc(s.nombre)}</b><span class="t2 xs">${esc([s.rango||'Sin rango',i?'invitado al flyer':'orador titular',s.foto?'':'sin foto'].filter(Boolean).join(' · '))}</span></span>${i&&s.o?`<button class="btn s gh" data-a="flySpkDel" data-id="${id}" data-o="${esc(s.o.id)}">Quitar</button>`:''}</div>`;
 return `<div class="fy-w"><div class="fy-l">
 ${pend?`<div class="wwarn fy-al"><b>El orador cambió: flyer regenerado.</b> ${e.orador?'Ahora sale '+esc(e.orador)+'. ':'Falta elegir el orador nuevo. '}Revísalo y apruébalo otra vez.</div>`:''}
 <div class="fy-sizes">${fig('feed')}${fig('historia')}${fig('pantalla','fy-wide')}</div>
 <section class="card" style="margin-top:16px"><div class="ch"><h2>Vista previa de video</h2><span class="t2 sm">10 segundos · formato feed</span></div><div class="cpad fy-vw"><div class="fy-vid"><canvas id="flyVid" data-fly="${id}" data-s="feed" data-k=".5" width="540" height="675" role="img" aria-label="Vista previa de video del flyer"></canvas></div>
 <div><div class="t2 sm">Los elementos entran en orden: fondo, título, fecha, speakers, datos y código de compra.</div><div class="fy-btns"><button class="btn s pri" data-a="flyPlay" data-id="${id}">Reproducir</button>${flyRecOK()?`<button class="btn s" data-a="flyWebm" data-id="${id}">Exportar WebM</button>`:'<span class="t3 xs">Este navegador no exporta video.</span>'}</div><div class="t3 xs" style="margin-top:10px">Es una vista previa. El video final se hace en Remotion.</div></div></div></section>
 </div><div class="grid" style="align-content:start">
 <section class="card"><div class="ch"><h2>Flyer del evento</h2><span class="pill p-${est[0]}">${esc(est[1])}</span></div><div class="cpad">
 <div class="t2 sm">${e.flyer?'Comunicaciones subió un flyer propio: ese sale en la Cartelera. Los tamaños de aquí son los automáticos.':'Se arma solo con los datos del evento y del banco de líderes. Sale en la Cartelera cuando se aprueba y el orador confirma.'}</div>
 <div class="eb" style="margin-top:16px">Revisión antes de aprobar</div><ul class="fy-chk">${ch.length?ch.map(([k,m])=>`<li class="${k}"><i aria-hidden="true"></i><span>${esc(m)}</span></li>`).join(''):'<li class="ok"><i aria-hidden="true"></i><span>Todo en orden.</span></li>'}</ul>
 ${ok&&e.flyerAprob?`<div class="t2 xs" style="margin-top:10px">Aprobado por ${esc(e.flyerAprob.por)} ${esc(hace(e.flyerAprob.cuando))}.</div>`:''}
 <div class="t2 sm" style="margin-top:10px">Encargado: <b style="color:var(--t1);font-weight:500">${del?esc(del.nombre):'sin delegado de Comunicaciones'}</b></div>
 <div class="fy-btns">${puedeAp&&!ok?`<button class="btn pri s" data-a="flyAprobar" data-id="${id}"${blk.length?' disabled':''}>${ch.length&&!blk.length?'Aprobar con '+pl(ch.length,'aviso','avisos'):'Aprobar flyer'}</button>`:''}${t&&t.estado==='pendiente'&&!ok?`<button class="btn s" data-a="flyListo" data-id="${id}">Marcar listo</button>`:''}<label class="btn s" style="cursor:pointer">Subir flyer propio<input type="file" accept="image/*" id="upFly" style="position:absolute;opacity:0;width:1px;height:1px"></label>${e.flyer?'<button class="btn s gh" data-a="quitarFlyer">Usar el automático</button>':''}</div>
 ${blk.length?'<div class="t3 xs" style="margin-top:8px">Completa lo marcado en rojo en la ficha del evento para aprobar.</div>':''}${!puedeAp?'<div class="t3 xs" style="margin-top:8px">Lo aprueban Comunicaciones o el capitán.</div>':''}</div></section>
 <section class="card"><div class="ch"><h2>Speakers en el flyer</h2><span class="t2 sm">${sp.length} de 4</span></div><div class="cpad">${sp.length?sp.map(spRow).join(''):'<div class="t2 sm">Aún no hay orador titular.</div>'}
 ${sp.length&&sp.length<4&&opts.length?`<div class="fy-add"><select id="flySpkSel" class="osel" aria-label="Agregar speaker del banco"><option value="">Agregar speaker del banco…</option>${opts.map(o=>`<option value="${esc(o.id)}">${esc(o.nombre)}${o.rango?' · '+esc(o.rango):''}</option>`).join('')}</select><button class="btn s" data-a="flySpkAdd" data-id="${id}">Agregar</button></div>`:''}
 <div class="t3 xs" style="margin-top:10px">El diseño se ajusta a 1, 2 o 4 speakers. Foto, rango y género salen del banco de líderes.</div></div></section>
 ${com.length?`<section class="card fy-com"><div class="ch"><h2>Comunicado oficial</h2><span class="pill p-w">Por publicar</span></div><div class="cpad"><div class="t2 sm">Cambió después de publicar el flyer:</div><ul class="fy-chk">${com.map(c=>`<li class="w"><i aria-hidden="true"></i><span><b>${esc(c.l)}:</b> ${esc(c.antes||'—')} → ${esc(c.ahora||'—')}</span></li>`).join('')}</ul>
 <canvas class="fy-comc" data-fly="${id}" data-com="1" data-k=".4" width="432" height="540" role="img" aria-label="Comunicado oficial"></canvas><div class="fy-btns"><button class="btn pri s" data-a="flyCom" data-id="${id}">Descargar comunicado</button><button class="btn s gh" data-a="flyComOk" data-id="${id}">Ya lo publicamos</button></div></div></section>`:''}
 </div></div>`}
// Tarjeta para el comité de Comunicaciones (todos los eventos) y para el capitán (solo lo que pide acción)
function flyersCard(ms,cap){const hoy=today();const evs=S.eventos.filter(e=>e.mesaId===ms.id&&e.fecha&&e.fecha>=hoy&&aprobadoEv(e)&&e.estado!=='CANCELADO'&&comitesEv(e).includes('Comunicaciones')).sort((a,b)=>a.fecha<b.fecha?-1:1);
 const rows=evs.map(e=>({e,st:flyEstado(e),com:flyCambios(e).length})).filter(r=>!cap||r.st[0]!=='h'||r.com).slice(0,cap?5:8);if(cap&&!rows.length)return '';
 return `<section class="card" style="margin-top:16px"><div class="ch"><h2>Flyers</h2><span class="t2 sm">${cap?'por aprobar o con cambios':'próximos eventos'}</span></div><div class="lst">${rows.length?rows.map(({e,st,com})=>`<div class="rw" style="cursor:default;flex-wrap:wrap"><span class="dblk"><b>${esc(+e.fecha.slice(8))}</b><span>${esc(MES[+e.fecha.slice(5,7)-1])}</span></span><span class="mn" style="min-width:180px"><b style="font-weight:500">${esc(e.nombre)}</b><span class="t2 xs" style="display:block">${esc([CATALOGO[e.tipo]?.n,e.orador||'sin orador'].filter(Boolean).join(' · '))}${com?' · <span style="color:var(--warn)">comunicado por publicar</span>':''}</span></span><span class="pill p-${st[0]}">${esc(st[1])}</span><button class="btn s${st[0]==='h'&&!com?' gh':''}" data-a="flyIr" data-id="${esc(e.id)}">Abrir flyer</button></div>`).join(''):'<div class="t3 sm" style="padding:12px 20px">Sin eventos próximos.</div>'}</div></section>`}

// ---------- datos de ejemplo ----------
function demoFlyers(){const F=['Mariana Quintero','Laura Restrepo','Valentina Ríos','Juliana Cárdenas','Paula Mejía','Natalia Herrera','Carolina Vargas','Isabel Castillo'];
 D.oradores.forEach(o=>{if(o.demo&&!o.genero)o.genero=F.includes(o.nombre)?'F':'M'});const hoy=today();const now=Date.now();
 const up=D.eventos.filter(e=>e.fecha>=hoy&&e.estado!=='CANCELADO').sort((a,b)=>a.fecha<b.fecha?-1:1);const tk=e=>D.tareas.find(x=>x.eventoId===e.id&&x.titulo===FLY_TASK);
 const s2=up.find(e=>e.id==='demo-f3');if(s2)s2.flyerOradores=['demo-or9'];
 const s4=up.find(e=>e.tipo==='seminario'&&e.orador&&e.id!=='demo-f3');if(s4)s4.flyerOradores=['demo-or6','demo-or1','demo-or10'];
 for(const e of up){const t=tk(e);const cuando=new Date(now-3*864e5).toISOString();
  if(e.flyerRehacer&&e.cambioOrador?.anterior){const dt=Object.assign(flyDatos(e),{orador:e.cambioOrador.anterior});e.flyerAprob={cuando,por:'Capitán',datos:dt};e.flyerPub=dt;if(t){t.estado='hecho';t.cambio=cuando}continue}
  if(t&&t.estado==='hecho'){const dt=flyDatos(e);e.flyerAprob={cuando,por:'Capitán',datos:dt};e.flyerPub=dt}}
 // un cambio de lugar y hora después de aprobar, para ver el comunicado
 const c=up.find(e=>e.flyerPub&&!e.flyerRehacer&&e.mesaId==='demo-bog')||up.find(e=>e.flyerPub&&!e.flyerRehacer);if(c)c.flyerPub=Object.assign({},c.flyerPub,{lugar:'Hotel Tequendama, salón Bolívar, Cra. 10 # 26-21',hora:'Apertura 2:00 PM · Inicio 2:30 PM'})}

const AFLY={
 flyDesc:el=>{const e=flyEv(el);if(e)flyerPNG(e,el.dataset.s)},
 flyAprobar:async el=>{const e=flyEv(el);if(!puede(e))return;const ch=flyChecks(e);if(ch.some(c=>c[0]==='v')){toast('Completa lo que falta antes de aprobar');return}
  const now=new Date().toISOString();const por=yo()?.nombre||capEv(e)?.nombre||'Capitán';const datos=flyDatos(e);const t=flyTask(e);if(S.flyS&&t)delete S.flyS[t.id];
  const o={flyerRehacer:false,flyerAprob:{cuando:now,por,datos,avisos:ch.map(c=>c[1])}};if(!e.flyerPub)o.flyerPub=datos;await upd('eventos',e.id,o);
  if(t&&t.estado!=='hecho')await upd('tareas',t.id,{estado:'hecho',cambio:now,por});toast(flyCambios(Object.assign({},e,o)).length?'Flyer aprobado. Falta publicar el comunicado oficial':'Flyer aprobado')},
 flyListo:async el=>{const e=flyEv(el);if(!puede(e))return;const t=flyTask(e);if(t)await upd('tareas',t.id,{estado:'revision',cambio:new Date().toISOString(),por:delegado(e.mesaId,'Comunicaciones')?.nombre||'Comunicaciones'});toast('Enviado al capitán para aprobar')},
 flySpkAdd:async el=>{const e=flyEv(el);const v=$('#flySpkSel')?.value;if(!v){toast('Elige un speaker del banco');return}if(!puede(e))return;await upd('eventos',e.id,{flyerOradores:[...(e.flyerOradores||[]),v].slice(0,3)});toast('Speaker agregado al flyer')},
 flySpkDel:async el=>{const e=flyEv(el);if(!puede(e))return;await upd('eventos',e.id,{flyerOradores:(e.flyerOradores||[]).filter(x=>x!==el.dataset.o)});toast('Speaker quitado del flyer')},
 flyPlay:el=>{const e=flyEv(el);const cv=$('#flyVid');if(e&&cv)flyAnim(cv,e)},
 flyWebm:el=>{const e=flyEv(el);if(e)flyWebm(e)},
 flyCom:el=>{const e=flyEv(el);if(e)flyComPNG(e)},
 flyComOk:async el=>{const e=flyEv(el);if(!puede(e))return;await upd('eventos',e.id,{flyerPub:flyDatos(e),flyerComunicado:{cuando:new Date().toISOString(),por:yo()?.nombre||'Comunicaciones',cambios:flyCambios(e)}});toast('Comunicado marcado como publicado')},
 flyIr:el=>{const e=flyEv(el);if(!e)return;eventoId=e.id;ls.set('la-evento',e.id);mesaId=e.mesaId;ls.set('la-mesa',e.mesaId);S.evTab='flyer';location.hash='evento';window.scrollTo(0,0);render()}
};
Object.assign(A,AFLY);
