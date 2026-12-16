// ===== Sprint 2: Banco de líderes, calificación interna del orador y malla de oradores =====
// Reemplaza demoOradores, renderOradores, fichaOrador, oraForm, bindOraForm y renderRegistroOrador de oradores.js.
// La calificación (nivel A/B/C) es INTERNA: solo se pinta en el banco (central), el comité de Oradores, el capitán y la malla.
// Nunca en #registro-orador, Cartelera, página pública del evento ni en nada que vea el orador.
const RANGOS_LID=['Oro','Platino','Diamante','Diamante Ejecutivo','Diamante Premier','Diamante Royal'];
// Umbrales del nivel en un solo lugar
const NIVEL={A:4.3,B:3.5,minEval:2,ultimas:5,ventanaEval:30};
const CRITERIOS=[['oratoria','Oratoria','Voz, claridad, manejo de tarima'],['contenido','Contenido','Aporta, está preparado'],['publico','Conexión con el público','Energía, la gente respondió'],['cumplimiento','Cumplimiento','Llegó a tiempo, respetó su tiempo'],['alineacion','Alineación','Mensaje de la compañía y la mesa']];
// Nivel sugerido por tipo de evento (null = cualquiera)
const NIVEL_PREF={'super-sabado':['A'],'super-meeting':['A'],academia:['A','B'],seminario:['A','B'],basicos:['A','B'],'master-class':['A','B'],'panel-salud':['A','B'],coffee:null,open:null};
// Cadencia de invitación: días antes del evento
const CADENCIA=[[-30,'Invitación','inv'],[-20,'Recordatorio','r20'],[-14,'Recordatorio','r14'],[-10,'Fecha límite','lim']];
const VENTANA_CAMBIO_H=2;
Object.assign(S,{evaluaciones:S.evaluaciones||[]});
S.ofil=Object.assign({q:'',pais:'',ciudad:'',rango:'',ora:'',nivel:''},S.ofil||{});

const PRODUCTOS=['Ganocafé 3 en 1','Ganocafé Clásico','Gano Mocha','Gano Cappuccino','Gano Schokolade','Oleaf Gano Rooibos','Cápsulas de Ganoderma','Excelium','Spirulina','Cordyceps','Línea Ganozhi (cuidado personal)','Otro'];
const TEMAS=['Liderazgo','Duplicación','Inducción a nuevos','Producto y testimonio','Ventas y cierre','Motivación','Plan de compensación','Finanzas personales','Mentalidad','Redes sociales','Historia de vida'];
const IDIOMAS=['Español','Inglés','Portugués'];
const PAISES_OR=['Colombia','México','Perú','Ecuador','Panamá','República Dominicana','Estados Unidos','Venezuela','Chile','Argentina','Bolivia','Guatemala','Costa Rica','Puerto Rico','España','Malasia','Otro'];
const oraPct=o=>{const k=['nombre','pais','ciudad','rango','whatsapp','correo','foto','edificacion','temas','productos','redes'];return Math.round(k.filter(x=>{const v=x==='redes'?(o.instagram||o.facebook||o.tiktok||o.youtube):o[x];return Array.isArray(v)?v.length:!!v}).length/k.length*100)};
const oraNombre=o=>o.nombreFlyer||o.nombre||'';
const oraPorNombre=n=>{if(!n)return null;const k=String(n).toLowerCase().replace(/^(diamante( ejecutivo| premier| royal)?|platino|oro)\s+/,'').trim();return S.oradores.find(o=>[o.nombre,o.nombreFlyer].some(x=>x&&x.toLowerCase().trim()===k)||(o.nombre&&String(n).toLowerCase().includes(o.nombre.toLowerCase())))||null};
const oraFoto=o=>o?.foto&&String(o.foto).startsWith('data:image/')?o.foto:'';
const ini=n=>String(n||'?').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase();
const avOra=(o,sz=56)=>oraFoto(o)?`<img alt="" src="${esc(oraFoto(o))}" style="width:${sz}px;height:${sz}px;border-radius:50%;object-fit:cover;flex:none;border:2px solid var(--bg2)">`:`<span class="av" style="width:${sz}px;height:${sz}px;font-size:${Math.round(sz/3)}px;flex:none;border:1px solid var(--bg2);color:var(--g3)">${esc(ini(o.nombre))}</span>`;
// Recorte centrado en retrato 4:5 (sirve para flyer y avatar)
const cropRetrato=(file,W=640,H=800)=>new Promise(res=>{if(!file)return res(null);const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const k=W/H;let sw=im.width,sh=im.height;if(sw/sh>k)sw=sh*k;else sh=sw/k;const sx=(im.width-sw)/2,sy=(im.height-sh)/2;const c=document.createElement('canvas');c.width=Math.round(Math.min(W,sw));c.height=Math.round(c.width/k);c.getContext('2d').drawImage(im,sx,sy,sw,sh,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.85))};im.onerror=()=>res(null);im.src=r.result};r.onerror=()=>res(null);r.readAsDataURL(file)});
const APP_URL='https://claude.ai/artifact/DctoHjtpKFx1LNDH72KbWh';const linkRegistro=()=>APP_URL+'#registro-orador';
const esOradorL=o=>!!o&&o.esOrador!==false;
const horaC=iso=>{try{return new Date(iso).toLocaleTimeString('es-CO',{hour:'numeric',minute:'2-digit'})}catch(e){return ''}};
const quienYo=()=>yo()?.nombre||'Comité de Oradores';

// ---------- nivel interno ----------
const promEval=v=>CRITERIOS.reduce((a,[k])=>a+(+v[k]||0),0)/CRITERIOS.length;
const evalsDe=id=>S.evaluaciones.filter(x=>x.oradorId===id).sort((a,b)=>String(b.cuando||'').localeCompare(String(a.cuando||'')));
const bajar=k=>k==='A'?'B':k==='B'?'C':k;
function nivelCalc(list){
 if(list.length<NIVEL.minEval)return{k:'Nuevo',prom:list.length?promEval(list[0]):null,n:list.length,penal:false};
 const u=list.slice(0,NIVEL.ultimas);const prom=u.reduce((a,v)=>a+promEval(v),0)/u.length;
 let k=prom>=NIVEL.A?'A':prom>=NIVEL.B?'B':'C';const base=k;const penal=+list[0].cumplimiento===1&&k!=='C';if(+list[0].cumplimiento===1)k=bajar(k);
 return{k,base,prom,n:list.length,penal}}
function nivelDe(o){if(!o)return{k:'Nuevo',prom:null,n:0};const list=evalsDe(o.id);const n=nivelCalc(list);
 if(list.length>=NIVEL.minEval){const prev=list.slice(1);const pp=prev.slice(0,NIVEL.ultimas).reduce((a,v)=>a+promEval(v),0)/prev.slice(0,NIVEL.ultimas).length;const d=n.prom-pp;n.trend=d>=.1?'up':d<=-.1?'down':'eq';n.prev=nivelCalc(prev).k}
 return n}
const f1=x=>x==null?'—':(Math.round(x*10)/10).toLocaleString('es-CO',{minimumFractionDigits:1});
const nivelBadge=(o,big)=>{const n=nivelDe(o);const ar=n.trend==='up'?'↑':n.trend==='down'?'↓':n.trend==='eq'?'→':'';const t=n.k==='Nuevo'?(n.n?'Nuevo: solo 1 evaluación':'Nuevo: sin evaluaciones'):`Nivel ${n.k} · promedio ${f1(n.prom)} de 5 en las últimas ${Math.min(n.n,NIVEL.ultimas)} evaluaciones${n.penal?' · bajó un nivel por cumplimiento':''}`;
 return `<span class="nv nv-${n.k==='Nuevo'?'N':n.k}${big?' big':''}" title="${esc(t)}" aria-label="${esc(t)}">${esc(n.k)}${ar?`<i aria-hidden="true">${ar}</i>`:''}</span>`};
function bancoOrd(e,excl){const pref=NIVEL_PREF[e?.tipo];const rk={A:0,B:1,C:2,Nuevo:3};
 return S.oradores.filter(o=>esOradorL(o)&&o.id!==excl).map(o=>{const n=nivelDe(o);return{o,n,sug:!pref||pref.includes(n.k)}}).sort((a,b)=>(b.sug-a.sug)||(rk[a.n.k]-rk[b.n.k])||String(a.o.nombre).localeCompare(String(b.o.nombre)))}

// ---------- vínculo evento ↔ orador ----------
const oraDeEv=(e,sup)=>{const id=sup?e.oradorSuplenteId:e.oradorId;if(id)return S.oradores.find(o=>o.id===id)||null;const n=sup?e.oradorSuplente:e.orador;return n&&!isDemo(e.id)?oraPorNombre(n):null};
function pendEval(mid){const hoy=today();const out=[];
 for(const e of S.eventos){if(mid&&e.mesaId!==mid)continue;if(!e.fecha||e.fecha>=hoy||diff(hoy,e.fecha)>NIVEL.ventanaEval||!aprobadoEv(e))continue;const o=oraDeEv(e);if(!o)continue;
  if(!S.evaluaciones.some(x=>x.eventoId===e.id&&x.oradorId===o.id))out.push({e,o})}
 return out.sort((a,b)=>a.e.fecha<b.e.fecha?1:-1)}
function oraEst(e){
 if(oradorOK(e))return['h','Confirmado'];
 if(!e.orador)return['v',e.oradorEstado==='rechazo'?'Rechazó':'Sin orador'];
 if(e.oradorEstado==='rechazo')return['v','Rechazó'];
 if(e.oraInvitado){if(e.cambioOrador?.limite&&!e.cambioOrador.resuelto&&new Date(e.cambioOrador.limite)<new Date())return['v','Sin respuesta'];if(e.fecha&&today()>addDays(e.fecha,-10))return['v','Sin respuesta'];return['r','Invitado']}
 return['p','Por invitar']}
function cadencia(e){const hoy=today();const ok=oradorOK(e);
 return CADENCIA.map(([d,l,k])=>{const f=addDays(e.fecha,d);const done=ok||(k==='inv'?!!e.oraInvitado:k==='lim'?false:!!(e.oraRec&&e.oraRec[k])||!!(e.oraInvitado&&String(e.oraInvitado).slice(0,10)>=f));return{k,l,d,f,done,late:!done&&f<hoy}})}
const eventosMalla=(mid,dias=60)=>{const hoy=today();return S.eventos.filter(e=>e.mesaId===mid&&e.estado!=='CANCELADO'&&e.fecha&&e.fecha>=hoy&&e.fecha<=addDays(hoy,dias)).sort((a,b)=>a.fecha<b.fecha?-1:1)};
async function reabrirTareaOrador(e){const id=tareaId(e,'Oradores','Oradores confirmados');const t=id&&S.tareas.find(x=>x.id===id);if(t&&t.estado!=='pendiente')await upd('tareas',id,{estado:'pendiente',cambio:new Date().toISOString(),por:'Cambio de orador'})}
function textoCambio(e,c,ant,nuevo,motivo){const cab=`Cambio de orador en «${e.nombre}» (${fdate(e.fecha)}): ${ant||'el orador'} no puede${motivo?' ('+motivo+')':''}.`;
 if(c==='Comunicaciones')return `${cab} ${nuevo?`Ahora habla ${nuevo}. Hay que regenerar el flyer con su foto y su nombre, y cambiar las piezas que ya salieron.`:'Hay que regenerar el flyer cuando se confirme el nuevo orador. No publiquen piezas con el orador anterior.'}`;
 return `${cab} ${nuevo?`${nuevo}, que era suplente, pasa a titular. Tiene ${VENTANA_CAMBIO_H} horas para confirmar. Elijan un suplente nuevo.`:'No había suplente: elijan un titular nuevo del banco hoy mismo.'}`}
async function cambioOrador(e,motivo,por){const ahora=new Date();const ant=e.orador||'';const nuevo=e.oradorSuplente||'';
 const ch={oradorConfirmado:false,oradorConfirmadoPor:null,flyerRehacer:true,oraRec:{}};
 if(nuevo)Object.assign(ch,{orador:nuevo,oradorId:e.oradorSuplenteId||'',oradorSuplente:'',oradorSuplenteId:'',oradorEstado:'invitado',oraInvitado:ahora.toISOString(),cambioOrador:{anterior:ant,nuevo,motivo:motivo||'',por,cuando:ahora.toISOString(),limite:new Date(+ahora+VENTANA_CAMBIO_H*36e5).toISOString()}});
 else Object.assign(ch,{orador:'',oradorId:'',oradorEstado:'rechazo',oraInvitado:'',cambioOrador:{anterior:ant,nuevo:'',motivo:motivo||'',por,cuando:ahora.toISOString()}});
 await upd('eventos',e.id,ch);await reabrirTareaOrador(e);
 const pre=isDemo(e.mesaId)?'demo-':'';
 for(const c of ['Oradores','Comunicaciones']){const co=delegado(e.mesaId,c);await put('avisos',pre+uid(),{eventoId:e.id,mesaId:e.mesaId,comite:c,para:'delegado de la semana',copia:'coordinador',copiaNombre:co?.nombre||'',tipo:'cambio-orador',texto:textoCambio(e,c,ant,nuevo,motivo),creado:ahora.toISOString()})}}

// ---------- datos de ejemplo ----------
function demoOradores(){
 const M={'Bogotá':'demo-bog','Medellín':'demo-med','Cali':'demo-cal','Barranquilla':'demo-baq','Pereira':'demo-per','Bucaramanga':'demo-buc'};
 D.oradores=[
  ['Santiago Montoya','Diamante Royal','Colombia','Medellín','Internacional',['Liderazgo','Duplicación','Historia de vida'],['Ganocafé Clásico','Cápsulas de Ganoderma'],'Empezó en Gano Excel hace 14 años con una caja de Ganocafé y hoy lidera una organización en 9 países. Conferencista en eventos de la compañía en Colombia, México y Estados Unidos.'],
  ['Mariana Quintero','Diamante Premier','México','Guadalajara','Internacional',['Producto y testimonio','Inducción a nuevos'],['Gano Mocha','Oleaf Gano Rooibos'],'Nutricionista. Ha formado a más de 2.000 distribuidores en conocimiento de producto y testimonio.'],
  ['Carlos Paredes','Diamante Ejecutivo','Perú','Lima','Internacional',['Ventas y cierre','Plan de compensación'],['Ganocafé 3 en 1','Excelium'],'Ingeniero comercial. Experto en plan de compensación y en arrancar equipos nuevos en ciudades sin mesa.'],
  ['Laura Restrepo','Diamante','Colombia','Bogotá','Nacional',['Mentalidad','Motivación'],['Gano Cappuccino'],'Madre emprendedora. Pasó de Oro a Diamante en 18 meses. Habla de constancia y hábitos.'],
  ['Andrés Navarro','Platino','Ecuador','Quito','Nacional',['Redes sociales','Duplicación'],['Ganocafé Clásico','Spirulina'],'Creador de contenido. Enseña a prospectar con redes sin perder el trato personal.'],
  ['Valentina Ríos','Diamante','República Dominicana','Santo Domingo','Nacional',['Inducción a nuevos','Producto y testimonio'],['Gano Schokolade'],'Lidera los seminarios de inducción de su mesa desde 2024.'],
  ['Juliana Cárdenas','Diamante Ejecutivo','Colombia','Cali','Nacional',['Liderazgo','Plan de compensación'],['Ganocafé Clásico'],'Contadora. Explica el plan de compensación con ejemplos de la vida real.'],
  ['Ricardo Salazar','Platino','Colombia','Barranquilla','Nacional',['Ventas y cierre','Motivación'],['Gano Mocha'],'Vendedor de toda la vida. Arma equipos rápido en la Costa.'],
  ['Paula Mejía','Oro','Colombia','Pereira','Nacional',['Producto y testimonio'],['Spirulina','Excelium'],'Enfermera. Cuenta su testimonio con el producto y el de su familia.'],
  ['Felipe Ortiz','Diamante Premier','Colombia','Bogotá','Nacional',['Duplicación','Mentalidad','Historia de vida'],['Cápsulas de Ganoderma'],'Ingeniero. De Oro a Diamante Premier en cinco años con un equipo en tres países.'],
  ['Natalia Herrera','Platino','Colombia','Bucaramanga','Nacional',['Inducción a nuevos','Redes sociales'],['Oleaf Gano Rooibos'],'Lidera la inducción de nuevos en Santander.'],
  ['Óscar Fuentes','Oro','Colombia','Medellín','Nacional',['Finanzas personales'],['Ganocafé 3 en 1'],'Asesor financiero. Habla de orden con la plata del negocio.'],
  ['Carolina Vargas','Diamante','Colombia','Medellín','Nacional',['Liderazgo','Motivación'],['Gano Cappuccino','Línea Ganozhi (cuidado personal)'],'Abogada. Coordina el comité de oradores de su organización.'],
  ['Mateo Torres','Oro','Colombia','Cali','',['Producto y testimonio'],['Ganocafé Clásico'],'Recién llegado a Oro. Apoya la logística de los eventos de su mesa.'],
  ['Isabel Castillo','Platino','Colombia','Barranquilla','',['Redes sociales'],['Gano Schokolade'],'Diseñadora. Ayuda con las piezas de su equipo.'],
  ['Diego Morales','Diamante','Colombia','Cartagena','Nacional',['Ventas y cierre','Historia de vida'],['Excelium'],'Empresario turístico. Nuevo en tarima.']
 ].map(([nombre,rango,pais,ciudad,alcance,temas,productos,edificacion],i)=>{const w=nombre.split(' ');const pre=i<6?'Diamante':rango.startsWith('Diamante')?'Diamante':rango;
  return {id:'demo-or'+i,nombre,nombreFlyer:pre+' '+w[0]+' '+w[1],rango,pais,ciudad,alcance,temas,productos,edificacion,perfil:'',whatsapp:'+57 300 000 00'+(10+i),correo:'',idiomas:i%2?['Español','Inglés']:['Español'],modalidad:i%3?'Presencial y virtual':'Presencial',mesaRef:M[ciudad]||'',mesaNombre:M[ciudad]?'Mesa de Liderazgo '+ciudad:'',esOrador:!(i===13||i===14),autoriza:true,autorizaDatos:i>=6,creado:'2026-11-'+pad(10+(i%18)),demo:true}});
}
// Asigna oradores a eventos de ejemplo, evaluaciones (para que salgan A, B, C y Nuevo) y un cambio de orador en curso
function demoMalla(){const hoy=today();D.evaluaciones=[];
 const L=id=>D.oradores.find(o=>o.id===id);const setT=(e,id)=>{const o=L(id);e.orador=oraNombre(o);e.oradorId=id};const setS=(e,id)=>{const o=L(id);e.oradorSuplente=oraNombre(o);e.oradorSuplenteId=id};
 const COL=['demo-bog','demo-med','demo-cal','demo-baq','demo-per','demo-buc'];
 const past=D.eventos.filter(e=>COL.includes(e.mesaId)&&e.fecha<hoy).sort((a,b)=>a.fecha<b.fecha?-1:1);
 const pend=past.filter(e=>diff(hoy,e.fecha)<=NIVEL.ventanaEval&&(e.mesaId==='demo-cal'||e.mesaId==='demo-bog'));
 const ev=past.filter(e=>!pend.includes(e));
 // perfil: [id, base, n.º de evaluaciones, tendencia por evaluación, castigo de cumplimiento en la última]
 const P=[['demo-or0',4.7,4,0],['demo-or3',4.5,3,0],['demo-or6',3.9,3,.4],['demo-or7',3.8,3,0],['demo-or8',2.9,3,0],['demo-or9',4.8,3,0,1],['demo-or10',4.2,1,0],['demo-or11',3.4,2,-.4],['demo-or12',4.4,2,0]];
 const seq=[];for(let r=0;r<4;r++)for(const p of P)if(p[2]>r)seq.push([p,r]);
 const OFF=[[.3,-.3,0,.4,-.4],[0,.3,-.3,0,.2],[-.2,0,.3,-.3,.1],[.2,-.1,0,.1,-.2]];
 const cl=x=>Math.max(1,Math.min(5,Math.round(x)));
 const NOTAS=['Muy buena energía, la gente se quedó hasta el final.','Se pasó 10 minutos de su tiempo.','Buen contenido, le faltó conectar con los nuevos.','Llegó tarde y sin la presentación.','Excelente cierre con testimonio.','Repetir en Súper Sábado.'];
 ev.forEach((e,i)=>{const it=seq[i];if(!it)return;const [[id,base,n,tr,pen],r]=it;setT(e,id);const b=base+(r-(n-1))*tr;const o=OFF[(i+r)%4];const v={};CRITERIOS.forEach(([k],j)=>v[k]=cl(b+o[j]));if(pen&&r===n-1)v.cumplimiento=1;
  const por=D.personas.find(p=>p.mesaId===e.mesaId&&p.comite==='Oradores'&&p.rol==='Coordinador de comité')||D.personas.find(p=>p.mesaId===e.mesaId&&p.rol==='Capitán');
  D.evaluaciones.push(Object.assign({id:'demo-ev'+D.evaluaciones.length,oradorId:id,eventoId:e.id,mesaId:e.mesaId,por:por?.nombre||'Comité de Oradores',cuando:addDays(e.fecha,1)+'T10:00:00',nota:v.cumplimiento===1?'Llegó una hora tarde; casi se cae la agenda.':NOTAS[i%NOTAS.length]},v))});
 pend.forEach((e,i)=>setT(e,e.mesaId==='demo-cal'?'demo-or6':'demo-or15'));
 // malla de los próximos 60 días
 const A=['demo-or0','demo-or3','demo-or12','demo-or9'],B=['demo-or6','demo-or7','demo-or11','demo-or10','demo-or15'];
 const up=D.eventos.filter(e=>COL.includes(e.mesaId)&&e.fecha>=hoy&&e.fecha<=addDays(hoy,60)&&e.estado!=='CANCELADO').sort((a,b)=>a.fecha<b.fecha?-1:1);
 let cambio=false,rech=false,sinR=false,ia=0,ib=0;
 for(const e of up){if(['demo-f1','demo-f2','demo-f3'].includes(e.id)){if(e.id==='demo-f3'){e.oraInvitado=addDays(e.fecha,-30)+'T10:00:00';e.oradorEstado='invitado'}continue}
  const pref=NIVEL_PREF[e.tipo];const lst=pref&&pref.length===1?A:B;const k=lst===A?ia++:ib++;setT(e,lst[k%lst.length]);setS(e,lst[(k+1)%lst.length]);
  const tid=tareaId(e,'Oradores','Oradores confirmados');const tk=D.tareas.find(t=>t.id===tid);const d=diff(e.fecha,hoy);
  if(!cambio&&e.mesaId==='demo-med'){cambio=true;const ahora=Date.now();const ant='Diamante Laura Restrepo';setT(e,'demo-or12');e.oradorSuplente='';e.oradorSuplenteId='';e.oradorConfirmado=false;e.oradorEstado='invitado';e.oraInvitado=new Date(ahora-35*6e4).toISOString();e.oraRec={};e.flyerRehacer=true;
   e.cambioOrador={anterior:ant,nuevo:e.orador,motivo:'le cruzó un viaje de la compañía',por:'Coordinador de Oradores',cuando:new Date(ahora-35*6e4).toISOString(),limite:new Date(ahora+85*6e4).toISOString()};
   if(tk){tk.estado='pendiente';delete tk.cambio;delete tk.tarde}
   for(const c of ['Oradores','Comunicaciones']){const co=D.personas.find(p=>p.mesaId===e.mesaId&&p.comite===c&&p.rol==='Coordinador de comité');D.avisos.push({id:'demo-av'+D.avisos.length,eventoId:e.id,mesaId:e.mesaId,comite:c,para:'delegado de la semana',copia:'coordinador',copiaNombre:co?.nombre||'',tipo:'cambio-orador',texto:textoCambio(e,c,ant,e.orador,e.cambioOrador.motivo),creado:e.cambioOrador.cuando})}
   continue}
  if(!rech&&e.mesaId==='demo-cal'&&d>=10){rech=true;e.orador='';e.oradorId='';e.oradorSuplente='';e.oradorSuplenteId='';e.oradorEstado='rechazo';e.oradorConfirmado=false;e.cambioOrador={anterior:'Platino Ricardo Salazar',nuevo:'',motivo:'tiene cirugía esa semana',por:'Comité de Oradores',cuando:addDays(hoy,-1)+'T18:00:00'};if(tk){tk.estado='pendiente';delete tk.cambio;delete tk.tarde}continue}
  if(!sinR&&d<10&&d>=1){sinR=true;e.oradorConfirmado=false;e.oradorEstado='invitado';e.oraInvitado=addDays(e.fecha,-30)+'T10:00:00';e.oraRec={r20:addDays(e.fecha,-20)+'T10:00:00'};if(tk){tk.estado='pendiente';delete tk.cambio;delete tk.tarde}continue}
  if(tk&&tk.estado==='hecho'){e.oradorConfirmado=true;e.oradorEstado='confirmado';e.oraInvitado=addDays(e.fecha,-30)+'T10:00:00';e.oraRec={r20:addDays(e.fecha,-20)+'T10:00:00'};continue}
  if(addDays(e.fecha,-30)<=hoy){e.oraInvitado=addDays(e.fecha,-30)+'T10:00:00';e.oradorEstado='invitado';if(addDays(e.fecha,-20)<hoy&&d%2)e.oraRec={r20:addDays(e.fecha,-20)+'T10:00:00'}}
 }
}

// ---------- banco de líderes ----------
function renderOradores(){
 const f=S.ofil;const q=(f.q||'').toLowerCase();
 const all=S.oradores.slice().sort((a,b)=>(a.nombre||'').localeCompare(b.nombre||''));
 const nv={};all.forEach(o=>nv[o.id]=nivelDe(o));
 const xs=all.filter(o=>(!q||[o.nombre,o.nombreFlyer,o.ciudad,o.pais,o.mesaNombre,(o.temas||[]).join(' ')].join(' ').toLowerCase().includes(q))&&(!f.pais||o.pais===f.pais)&&(!f.ciudad||o.ciudad===f.ciudad)&&(!f.rango||o.rango===f.rango)&&(!f.ora||(f.ora==='Quiere ser orador')===esOradorL(o))&&(!f.nivel||(esOradorL(o)&&nv[o.id].k===f.nivel)));
 const paises=[...new Set(all.map(o=>o.pais).filter(Boolean))].sort();
 const ciudades=[...new Set(all.filter(o=>!f.pais||o.pais===f.pais).map(o=>o.ciudad).filter(Boolean))].sort();
 const rangos=RANGOS_LID.concat([...new Set(all.map(o=>o.rango).filter(r=>r&&!RANGOS_LID.includes(r)))]);
 const ora=all.filter(esOradorL);const nA=ora.filter(o=>nv[o.id].k==='A').length;const pe=pendEval(null);
 const sel=(k,opts,l)=>`<select class="osel" data-ofil="${k}" aria-label="${l}"><option value="">${l}</option>${opts.map(o=>`<option ${f[k]===o?'selected':''}>${esc(o)}</option>`).join('')}</select>`;
 return `${enMesa()?'':demoBar()}<div class="eb g">Banco de líderes · Leadership Las Américas</div><div class="hrow"><h1>Líderes y oradores</h1><span style="flex:1"></span><button class="btn s" data-a="copiarRegOr">Copiar link de registro</button><button class="btn s" data-a="go" data-id="malla">Malla de oradores</button><button class="btn pri s" data-a="nuevoOrador">Agregar líder</button></div>
 <p class="t2" style="margin:-4px 0 18px;max-width:760px">Diamantes, Platinos y Oros de todo el país, y líderes internacionales. Cada uno llena su ficha desde el link de registro. El nivel <b>A, B o C</b> es interno: sale de las evaluaciones del comité de Oradores y el líder nunca lo ve.</p>
 <div class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr))"><div class="kpi"><div class="l">Líderes en el banco</div><div class="v">${all.length}</div><div class="h">${pl(all.filter(o=>o.pais&&o.pais!=='Colombia').length,'internacional','internacionales')}</div></div><div class="kpi"><div class="l">Quieren ser oradores</div><div class="v">${ora.length}</div></div><div class="kpi"><div class="l">Oradores nivel A</div><div class="v">${nA}</div><div class="h">promedio ≥ ${f1(NIVEL.A)}</div></div><div class="kpi"><div class="l">Por evaluar</div><div class="v">${pe.length}</div><div class="h">eventos de los últimos ${NIVEL.ventanaEval} días</div></div></div>
 <section class="card orlink"><div><b>Link de registro de líderes</b><div class="t2 sm">Envíalo por WhatsApp o correo. El líder llena su ficha sin entrar al panel.</div></div><code>${esc(linkRegistro())}</code><button class="btn s" data-a="copiarRegOr">Copiar</button><a class="btn s" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Hola, te invitamos a registrarte en el banco de líderes de Leadership Las Américas. Llena tu ficha con foto y datos aquí: '+linkRegistro())}">Enviar por WhatsApp</a><button class="btn s gh" data-a="go" data-id="registro-orador">Ver formulario</button></section>
 <div class="ofl"><input class="osel" style="flex:1;min-width:200px" type="search" placeholder="Buscar por nombre, ciudad, mesa o tema" value="${esc(f.q)}" data-ofil="q" aria-label="Buscar líder">${sel('pais',paises,'Todos los países')}${sel('ciudad',ciudades,'Todas las ciudades')}${sel('rango',rangos,'Todos los rangos')}${sel('ora',['Quiere ser orador','Solo líder'],'Orador o no')}${sel('nivel',['A','B','C','Nuevo'],'Todos los niveles')}</div>
 <div class="t3 xs" style="margin:-6px 0 12px">${pl(xs.length,'líder','líderes')}${xs.length!==all.length?' de '+all.length:''}</div>
 ${xs.length?`<div class="ogrid">${xs.map(o=>{const p=oraPct(o);const so=esOradorL(o);return `<button class="ocard" data-a="verOrador" data-id="${esc(o.id)}">${avOra(o,64)}<span class="ob"><span style="display:flex;gap:8px;align-items:flex-start"><b style="flex:1">${esc(o.nombre)}</b>${so?nivelBadge(o):''}</span>${ej(o)}<span class="t2 sm" style="display:block;margin-top:2px">${rank(o.rango)} ${jn(o.ciudad,o.pais)}</span><span class="otags">${so?'<span class="pill p-g">Orador</span>':'<span class="pill p-p">Solo líder</span>'}${(o.temas||[]).slice(0,2).map(t=>`<span class="pill p-p">${esc(t)}</span>`).join('')}</span><span class="ofill"><i style="width:${p}%"></i></span><span class="t3 xs">Ficha ${p}%</span></span></button>`}).join('')}</div>`:emptyBox(all.length?'Sin resultados':'Aún no hay líderes',all.length?'Prueba con otro filtro.':'Comparte el link de registro o agrega el primero.')}`;
}

function histEval(o){const n=nivelDe(o);const list=evalsDe(o.id);
 const tr=n.trend==='up'?'subiendo':n.trend==='down'?'bajando':n.trend==='eq'?'estable':'';
 return `<div class="evint"><div class="eb" style="margin-top:0">Calificación interna <span class="t3 xs" style="letter-spacing:0;text-transform:none;font-weight:500">· solo comité de Oradores, capitán y central</span></div>
 <div style="display:flex;gap:14px;align-items:center">${nivelBadge(o,true)}<div><div style="font-weight:600">${n.k==='Nuevo'?'Nuevo':'Nivel '+esc(n.k)}${tr?` <span class="t2 sm" style="font-weight:400">· ${tr}${n.prev&&n.prev!==n.k?' (antes '+esc(n.prev)+')':''}</span>`:''}</div><div class="t2 xs">${n.prom!=null?'Promedio '+f1(n.prom)+' de 5 · ':''}${pl(n.n,'evaluación','evaluaciones')}${n.k==='Nuevo'?` · necesita ${NIVEL.minEval} para tener nivel`:''}</div>${n.penal||(n.k!=='Nuevo'&&list[0]&&+list[0].cumplimiento===1)?`<div class="xs" style="color:var(--bad);margin-top:2px">Bajó un nivel: cumplimiento 1 en la última evaluación. Se recupera con la siguiente.</div>`:''}</div></div>
 ${list.length?`<div class="evh">${list.slice(0,8).map(v=>{const e=S.eventos.find(x=>x.id===v.eventoId);const ms=S.mesas.find(m=>m.id===v.mesaId);return `<div class="evhr"><div style="display:flex;gap:8px;align-items:baseline"><b style="flex:1;font-weight:500">${esc(e?e.nombre:'Evento')}</b><span class="nvp">${f1(promEval(v))}</span></div><div class="t2 xs">${jn(e?fdate(e.fecha):'',ms?.ciudad,v.por?'evaluó '+v.por:'')}</div><div class="evc">${CRITERIOS.map(([k,l])=>`<span class="${+v[k]===1?'bad':''}" title="${esc(l)}">${esc(l.split(' ')[0])} <b>${esc(v[k])}</b></span>`).join('')}</div>${v.nota?`<div class="sm" style="margin-top:4px;white-space:pre-wrap">«${esc(v.nota)}»</div>`:''}</div>`}).join('')}</div>`:'<div class="t3 sm">Aún no tiene evaluaciones. Después de cada evento, el comité de Oradores lo califica.</div>'}</div>`}

function fichaOrador(o){
 const red=[['Instagram',o.instagram],['Facebook',o.facebook],['TikTok',o.tiktok],['YouTube',o.youtube]].filter(x=>x[1]);
 const evs=S.eventos.filter(e=>e.oradorId===o.id||e.oradorSuplenteId===o.id||(!e.oradorId&&!isDemo(e.id)&&oraPorNombre(e.orador)?.id===o.id)).sort((a,b)=>a.fecha<b.fecha?1:-1);
 const wa=String(o.whatsapp||'').replace(/[^\d]/g,'');
 const row=(k,v)=>v&&(!Array.isArray(v)||v.length)?`<div><div class="t2 xs">${esc(k)}</div><div>${esc(Array.isArray(v)?v.join(', '):v)}</div></div>`:'';
 const so=esOradorL(o);
 return `<div class="dh" style="display:flex;gap:16px;align-items:center">${avOra(o,84)}<div style="min-width:0"><h2 id="dlgT" style="font-size:22px;margin:0">${esc(o.nombre)}</h2><div class="t2 sm">${rank(o.rango)} ${jn(o.ciudad,o.pais)}</div><div class="t3 xs">${so?'Quiere ser orador':'Solo líder (no quiere ser orador)'}${o.mesaNombre?' · '+esc(o.mesaNombre):''}${o.nombreFlyer?' · En el flyer: '+esc(o.nombreFlyer):''}</div></div></div>
 <div class="dbd">${so?histEval(o):''}
 ${o.edificacion?`<div class="eb">Edificación</div><p style="margin:0;white-space:pre-wrap">${esc(o.edificacion)}</p>`:''}
 ${o.perfil?`<div class="eb">Perfil</div><p style="margin:0;white-space:pre-wrap">${esc(o.perfil)}</p>`:''}
 <div class="fg">${row('Temas',o.temas)}${row('Producto favorito',o.productos)}${row('Idiomas',o.idiomas)}${row('Modalidad',o.modalidad)}${row('Alcance',o.alcance)}${row('Años en Gano Excel',o.anios)}${row('Profesión',o.profesion)}${row('WhatsApp',o.whatsapp)}${row('Correo',o.correo)}${red.map(([k,v])=>row(k,v)).join('')}${row('Requerimientos para su charla',o.requerimientos)}</div>
 ${o.testimonio?`<div class="eb">Testimonio con el producto</div><p style="margin:0;white-space:pre-wrap">${esc(o.testimonio)}</p>`:''}
 ${evs.length?`<div class="eb">Eventos</div>${evs.slice(0,8).map(e=>`<div class="t2 sm">${esc(fdate(e.fecha))} · ${esc(e.nombre)}${e.oradorSuplenteId===o.id?' (suplente)':''}</div>`).join('')}`:''}
 <div class="t3 xs">${o.autoriza?'Autorizó el uso de su imagen en flyers y redes de Leadership Las Américas.':'No ha autorizado el uso de su imagen.'}${o.autorizaDatos?' Autorizó el tratamiento de sus datos.':''}</div></div>
 <div class="df">${wa?`<a class="btn s" target="_blank" rel="noopener" href="https://wa.me/${wa}">WhatsApp</a>`:''}${oraFoto(o)?`<button type="button" class="btn s" data-a="bajarFotoOr" data-id="${esc(o.id)}">Descargar foto</button>`:''}<span style="flex:1"></span><button type="button" class="btn gh s" data-close>Cerrar</button><button type="button" class="btn pri s" data-a="editarOrador" data-id="${esc(o.id)}">Editar ficha</button></div>`;
}

// Formulario del líder (registro público y edición desde el panel). Sin nada de calificación.
function oraForm(o,pub){
 o=o||{};const ck=(name,opts,vals)=>`<div class="ochips">${opts.map(x=>`<label><input type="checkbox" name="${name}" value="${esc(x)}" ${(vals||[]).includes(x)?'checked':''}><span>${esc(x)}</span></label>`).join('')}</div>`;
 const fld=(k,l,t='text',ph='',req=false,hp='')=>`<div class="field"><label for="o_${k}">${esc(l)}${req?' *':''}</label><input id="o_${k}" type="${t}" value="${esc(o[k]||'')}" ${ph?`placeholder="${esc(ph)}"`:''} ${req?'required':''} ${t==='tel'?'inputmode="tel"':''}>${hp?`<div class="hp">${esc(hp)}</div>`:''}</div>`;
 const sel=(k,l,opts,req,vacio='Elige…')=>`<div class="field"><label for="o_${k}">${esc(l)}${req?' *':''}</label><select id="o_${k}" ${req?'required':''}><option value="">${esc(vacio)}</option>${opts.map(x=>Array.isArray(x)?`<option value="${esc(x[0])}" ${o[k]===x[0]?'selected':''}>${esc(x[1])}</option>`:`<option ${o[k]===x?'selected':''}>${esc(x)}</option>`).join('')}</select></div>`;
 const ta=(k,l,ph,req,hp,rows=4)=>`<div class="field"><label for="o_${k}">${esc(l)}${req?' *':''}</label><textarea id="o_${k}" rows="${rows}" ${req?'required':''} placeholder="${esc(ph||'')}" maxlength="1500">${esc(o[k]||'')}</textarea>${hp?`<div class="hp">${esc(hp)}</div>`:''}</div>`;
 const rangos=RANGOS_LID.concat(o.rango&&!RANGOS_LID.includes(o.rango)?[o.rango]:[]);
 const mesas=S.mesas.slice().sort((a,b)=>String(a.ciudad||a.nombre).localeCompare(String(b.ciudad||b.nombre))).map(m=>[m.id,(m.ciudad||m.nombre)+(m.pais&&m.pais!=='Colombia'?' · '+m.pais:'')+' · '+m.nombre]);
 const esO=o.esOrador===undefined?(o.id?true:null):o.esOrador;
 return `<form id="oraF" class="oform" novalidate>
 <div class="eb">Foto profesional</div>
 <label class="drop ofoto" for="o_foto"><span id="o_prev">${fotoPrev(oraFoto(o))}</span><span><b>${oraFoto(o)?'Cambiar foto':'Sube una foto profesional'}${pub?' *':''}</b><span class="t2 xs" style="display:block">De frente, buena luz, fondo limpio. La recortamos en formato retrato para los flyers.</span></span><input id="o_foto" type="file" accept="image/*" style="position:absolute;opacity:0;width:1px;height:1px"></label>
 <div class="eb">Tus datos</div>
 <div class="g2">${fld('nombre','Nombre completo','text','',true)}${sel('rango','Rango',rangos,true)}${sel('pais','País',PAISES_OR,true)}${fld('ciudad','Ciudad','text','',true)}${sel('mesaRef','Mesa (opcional)',mesas,false,'No pertenezco a una mesa')}${fld('nombreFlyer','Cómo apareces en el flyer','text','Ej: Diamante Santiago Montoya')}${fld('whatsapp','WhatsApp con indicativo','tel','+57 300 000 0000',true)}${fld('correo','Correo','email')}</div>
 <div class="eb">Como líder</div>
 ${ta('edificacion','Edificación o perfil corto','Tu trayectoria en 3 o 4 líneas, como quieres que te presenten.',false,'Si vas a ser orador, el maestro de ceremonias la lee al presentarte.',3)}
 <div class="field"><span class="lb">Temas que dominas</span>${ck('temas',TEMAS,o.temas)}</div>
 <div class="field"><span class="lb">Producto favorito</span>${ck('productos',PRODUCTOS,o.productos)}</div>
 <div class="eb">Redes sociales</div>
 <div class="g2">${fld('instagram','Instagram','text','@usuario')}${fld('facebook','Facebook','text','Nombre o link')}${fld('tiktok','TikTok','text','@usuario')}${fld('youtube','YouTube','text','Canal o link')}</div>
 <div class="eb">¿Quieres ser orador? *</div>
 <div class="osn" role="radiogroup" aria-label="¿Quieres ser orador?"><label><input type="radio" name="o_esOrador" value="si" ${esO===true?'checked':''}><span><b>Sí, quiero</b><span class="t2 xs">El comité de Oradores me puede invitar a eventos.</span></span></label><label><input type="radio" name="o_esOrador" value="no" ${esO===false?'checked':''}><span><b>Por ahora no</b><span class="t2 xs">Solo quiero estar en el banco de líderes.</span></span></label></div>
 <details class="omas"${o.testimonio||o.perfil||o.requerimientos?' open':''}><summary>Más datos para tarima (opcional)</summary>
 ${ta('testimonio','Tu testimonio con el producto','Qué producto usas, desde cuándo y qué cambió.')}
 ${ta('perfil','Perfil personal y profesional','Profesión, familia, lo que te mueve.')}
 <div class="g2">${fld('profesion','Profesión u ocupación')}${fld('anios','Años en Gano Excel','number')}${sel('alcance','Alcance como orador',['Nacional','Internacional'])}${sel('modalidad','Modalidad',['Presencial','Virtual','Presencial y virtual'])}</div>
 <div class="field"><span class="lb">Idiomas</span>${ck('idiomas',IDIOMAS,o.idiomas||['Español'])}</div>
 ${ta('requerimientos','Requerimientos para tu charla','Tiempo, proyector, micrófono de solapa, música de entrada…')}</details>
 <div class="eb">Autorizaciones</div>
 <label class="ok-auth"><input type="checkbox" id="o_autorizaDatos" ${o.autorizaDatos?'checked':''}><span>Autorizo a Leadership Las Américas a tratar mis datos personales para organizar eventos y contactarme. Puedo pedir que los corrijan o borren cuando quiera. *</span></label>
 <label class="ok-auth"><input type="checkbox" id="o_autoriza" ${o.autoriza?'checked':''}><span>Autorizo el uso de mi foto, nombre y edificación en flyers, redes y presentaciones de los eventos. *</span></label>
 <div class="err" id="oErr" role="alert"></div>
 <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:8px">${pub?'':'<button type="button" class="btn gh" data-close>Cancelar</button>'}<button class="btn pri" type="submit">${pub?'Enviar mi registro':'Guardar ficha'}</button></div>
 </form>`;
}
const fotoPrev=src=>src?`<span class="ofp"><img alt="Vista previa de la foto en retrato" src="${esc(src)}" class="ofr"><img alt="" src="${esc(src)}" class="ofc"></span>`:'<span class="ofr ofv" aria-hidden="true">+</span>';
function bindOraForm(o,onDone,pub){
 o=o||{};let foto=oraFoto(o);const F=$('#oraF')||$('#dlgForm');F.noValidate=true;
 $('#o_foto').onchange=async()=>{const d=await cropRetrato($('#o_foto').files[0]);if(d){foto=d;$('#o_prev').innerHTML=fotoPrev(d)}else toast('No se pudo leer esa imagen')};
 F.onsubmit=async ev=>{ev.preventDefault();
  const v=k=>($('#o_'+k)?.value||'').trim();const cks=n=>[...F.querySelectorAll(`input[name=${n}]:checked`)].map(x=>x.value);
  const r=F.querySelector('input[name=o_esOrador]:checked')?.value;const mesaRef=v('mesaRef');const ms=S.mesas.find(m=>m.id===mesaRef);
  const d={nombre:v('nombre'),nombreFlyer:v('nombreFlyer'),rango:v('rango'),pais:v('pais'),ciudad:v('ciudad'),mesaRef,mesaNombre:ms?ms.nombre:'',whatsapp:v('whatsapp'),correo:v('correo'),edificacion:v('edificacion'),temas:cks('temas'),productos:cks('productos'),instagram:v('instagram'),facebook:v('facebook'),tiktok:v('tiktok'),youtube:v('youtube'),esOrador:r==='si'?true:r==='no'?false:null,testimonio:v('testimonio'),perfil:v('perfil'),profesion:v('profesion'),anios:v('anios'),alcance:v('alcance'),modalidad:v('modalidad'),idiomas:cks('idiomas'),requerimientos:v('requerimientos'),autorizaDatos:$('#o_autorizaDatos').checked,autoriza:$('#o_autoriza').checked,foto};
  if(!d.alcance&&d.pais)d.alcance=d.pais==='Colombia'?'Nacional':'Internacional';
  const req=[['nombre','nombre'],['rango','rango'],['pais','país'],['ciudad','ciudad'],['whatsapp','WhatsApp']].concat(pub?[['foto','foto']]:[]).concat([['esOrador','si quieres ser orador']]).concat(d.esOrador?[['edificacion','edificación'],['temas','temas']]:[]).concat([['autorizaDatos','autorización de datos'],['autoriza','autorización de imagen']]);
  const falta=req.filter(([k])=>Array.isArray(d[k])?!d[k].length:d[k]===null||d[k]===''||d[k]===false||d[k]===undefined);
  if(falta.length){$('#oErr').textContent='Falta: '+falta.map(x=>x[1]).join(', ');return}
  if(d.whatsapp.replace(/\D/g,'').length<7){$('#oErr').textContent='Revisa el WhatsApp: escribe el número con indicativo.';return}
  if(!o.id&&!pub&&!need())return;if(pub&&!S.db){$('#oErr').textContent='No hay conexión para guardar. Intenta más tarde.';return}
  const b=F.querySelector('[type=submit]');b.disabled=true;
  try{d.actualizado=new Date().toISOString();if(!o.id)d.creado=today();await onDone(d)}catch(err){$('#oErr').textContent='No se pudo guardar. Intenta de nuevo.'}
  b.disabled=false};
}
function renderRegistroOrador(){
 const top=`<div class="pubtop"><img alt="" src="${esc($('.logo').src)}"><b>LEADERSHIP<br><span style="color:var(--g5)">LAS AMÉRICAS</span></b></div>`;
 if(S.oraEnviado)return `<div class="pubwrap">${top}<section class="card" style="padding:36px;text-align:center"><div class="av" style="width:64px;height:64px;margin:0 auto 12px;font-size:28px;color:var(--g3)">✓</div><h1 style="font-size:28px">¡Gracias! Tu registro quedó guardado</h1><p class="t2">El equipo de Leadership Las Américas te tendrá en cuenta para los próximos eventos y te contactará por WhatsApp.</p><button class="btn" data-a="oraOtra">Registrar a otro líder</button></section></div>`;
 return `<div class="pubwrap">${top}
 <div class="eb g">Oros, Platinos y Diamantes · nacionales e internacionales</div><h1 style="font-size:clamp(28px,4vw,40px);margin:6px 0 10px">Registro de líderes</h1>
 <p class="t2" style="margin:0 0 20px">Queremos conocer a los líderes de todo el país. Con esta ficha te tenemos en cuenta para eventos y, si quieres, para hablar en tarima. Toma unos 5 minutos. Los campos con * son obligatorios.</p>
 <section class="card" style="padding:22px">${oraForm(null,true)}</section><p class="t3 xs" style="margin-top:14px">Tus datos solo los ve el equipo organizador de Leadership Las Américas.</p></div>`;
}

// ---------- evaluación (formulario rápido de celular) ----------
function evalForm(e,o){const f=$('#dlgForm');const ps=S.personas.filter(p=>p.mesaId===e.mesaId&&(p.comite==='Oradores'||LIDER.includes(p.rol))).sort((a,b)=>(a.comite==='Oradores'?0:1)-(b.comite==='Oradores'?0:1));const me=yo();
 f.innerHTML=`<div class="dh"><div class="eb g" style="margin:0 0 6px">Uso interno · el orador no la ve</div><h2 id="dlgT" style="font-size:20px;margin:0">Evaluar a ${esc(o.nombre)}</h2><div class="t2 sm">${esc(e.nombre)} · ${esc(fdate(e.fecha))}</div></div>
 <div class="dbd evf">${CRITERIOS.map(([k,l,h])=>`<fieldset class="evr"><legend>${esc(l)} <span class="t3 xs">${esc(h)}</span></legend><div class="evb">${[1,2,3,4,5].map(n=>`<label><input type="radio" name="ev_${k}" value="${n}" aria-label="${esc(l)}: ${n}"><span>${n}</span></label>`).join('')}</div></fieldset>`).join('')}
 <div class="t3 xs" style="margin-top:-6px">1 = muy mal · 5 = excelente</div>
 <div class="field"><label for="ev_por">¿Quién evalúa?</label><select id="ev_por">${(ps.length?ps:[{nombre:'Comité de Oradores'}]).map(p=>`<option ${me&&me.nombre===p.nombre?'selected':''}>${esc(p.nombre)}</option>`).join('')}</select></div>
 <div class="field"><label for="ev_nota">Nota privada (opcional)</label><textarea id="ev_nota" rows="2" maxlength="600" placeholder="Qué funcionó, qué no" style="width:100%;border:1px solid var(--b2);border-radius:10px;padding:10px 12px;font:inherit;background:var(--s2);color:var(--t1)"></textarea></div>
 <div class="err" id="evErr" role="alert"></div></div>
 <div class="df"><button type="button" class="btn gh" data-close>Cancelar</button><button class="btn pri" type="submit">Guardar evaluación</button></div>`;
 f.querySelector('[data-close]').onclick=()=>$('#dlg').close();
 f.onsubmit=async ev=>{ev.preventDefault();const v={};for(const [k] of CRITERIOS){const x=f.querySelector(`input[name=ev_${k}]:checked`);if(!x){$('#evErr').textContent='Califica los 5 puntos.';return}v[k]=+x.value}
  const b=f.querySelector('[type=submit]');b.disabled=true;
  try{await put('evaluaciones',uid(),Object.assign({oradorId:o.id,eventoId:e.id,mesaId:e.mesaId,por:$('#ev_por').value,cuando:new Date().toISOString(),nota:$('#ev_nota').value.trim()},v));$('#dlg').close();toast('Evaluación guardada. Nivel: '+nivelDe(o).k)}catch(err){$('#evErr').textContent='No se pudo guardar. Intenta de nuevo.'}
  b.disabled=false};
 $('#dlg').showModal()}

// ---------- tarjetas para comité de Oradores, capitán y Mi día ----------
function evalCard(ms){const pe=pendEval(ms.id);if(!pe.length)return '';
 return `<section class="card" style="margin-top:16px"><div class="ch"><h2>Evaluar oradores</h2><span class="t2 sm">uso interno · el orador no lo ve</span></div><div class="lst">${pe.map(({e,o})=>`<div class="rw" style="cursor:default;flex-wrap:wrap">${avOra(o,36)}<span class="mn" style="min-width:180px"><b style="font-weight:500">Evaluar a ${esc(o.nombre)}</b><span class="t2 xs" style="display:block">${jn(e.nombre,fdate(e.fecha))}</span></span>${nivelBadge(o)}<button class="btn pri s" data-a="evalOr" data-id="${esc(e.id)}">Evaluar</button></div>`).join('')}</div></section>`}
function mallaResumen(ms){const evs=eventosMalla(ms.id);const late=evs.filter(e=>cadencia(e).some(s=>s.late)).length;
 return `<section class="card" style="margin-top:16px"><div class="ch" style="flex-wrap:wrap"><h2>Malla de oradores</h2><span class="t2 sm">próximos 60 días${late?` · <span style="color:var(--bad)">${pl(late,'evento atrasado','eventos atrasados')}</span>`:''}</span><span style="flex:1"></span><button class="btn s" data-a="go" data-id="malla">Abrir malla</button></div><div class="lst">${evs.length?evs.slice(0,5).map(e=>{const o=oraDeEv(e);const [k,l]=oraEst(e);return `<div class="rw" style="cursor:default">${o?avOra(o,32):'<span class="av" style="width:32px;height:32px;border:1px dashed var(--b2)">?</span>'}<span class="mn"><b style="font-weight:500">${esc(e.orador||'Sin orador')}</b>${o?' '+nivelBadge(o):''}<span class="t2 xs" style="display:block">${jn(fdate(e.fecha),e.nombre)}</span></span><span class="pill p-${k}">${esc(l)}</span></div>`}).join(''):'<div class="t3 sm" style="padding:14px 20px">No hay eventos en los próximos 60 días.</div>'}</div></section>`}
function yoOradores(ms,p){if(!p)return '';const out=[];const ora=p.comite==='Oradores'||LIDER.includes(p.rol);
 if(ora){
  for(const e of eventosMalla(ms.id))if(e.cambioOrador&&!oradorOK(e)){const c=e.cambioOrador;out.push(`<div class="mdt"><span class="mdtx"><b>${c.nuevo?'Cambio de orador: confirmar a '+esc(c.nuevo):'Falta orador'}</b><span class="xs t2">${esc(e.nombre)} · ${c.limite&&!c.resuelto?'responde antes de las '+esc(horaC(c.limite)):esc(c.anterior||'')+' no puede'}</span></span><a class="mdw v" href="#malla">Ver malla</a></div>`)}
  for(const {e,o} of pendEval(ms.id))out.push(`<div class="mdt">${avOra(o,40)}<span class="mdtx"><b>Evaluar a ${esc(o.nombre)}</b><span class="xs t2">del ${esc(e.nombre)} · ${esc(fdate(e.fecha))}</span></span><button class="mdw r" style="border:0;cursor:pointer" data-a="evalOr" data-id="${esc(e.id)}">Evaluar</button></div>`);
  const late=eventosMalla(ms.id).filter(e=>!e.cambioOrador&&cadencia(e).some(s=>s.late));if(late.length)out.push(`<div class="mdt"><span class="mdtx"><b>Malla: ${pl(late.length,'evento atrasado','eventos atrasados')}</b><span class="xs t2">Invitaciones o recordatorios sin hacer</span></span><a class="mdw w" href="#malla">Ver malla</a></div>`)}
 if(p.comite==='Comunicaciones'||LIDER.includes(p.rol))for(const e of eventosMalla(ms.id))if(e.flyerRehacer)out.push(`<div class="mdt"><span class="mdtx"><b>Regenerar flyer</b><span class="xs t2">${esc(e.nombre)}: ${e.orador?'ahora habla '+esc(e.orador):'cambió el orador'}</span></span><button class="mdw r" style="border:0;cursor:pointer" data-a="mlFly" data-id="${esc(e.id)}">Listo</button></div>`);
 return out.length||ora?`<div class="mdsec">Oradores<span>${ora?'<a href="#malla" style="color:var(--g3)">Malla</a>':''}</span></div>${out.length?`<div class="mdlist">${out.join('')}</div>`:'<div class="t3 sm" style="padding:0 2px">Nada pendiente con los oradores.</div>'}`:''}

// ---------- vista Malla ----------
function renderMalla(){
 const ms=mesa();if(!ms)return emptyBox('Elige una mesa','Usa el selector de mesa.','');
 const hoy=today();const evs=eventosMalla(ms.id);
 const st=evs.map(e=>({e,s:oraEst(e),c:cadencia(e)}));
 const conf=st.filter(x=>x.s[1]==='Confirmado').length;const late=st.filter(x=>x.c.some(y=>y.late)).length;
 const slot=(e,lab,sup)=>{const n=sup?e.oradorSuplente:e.orador;const o=oraDeEv(e,sup);const pref=NIVEL_PREF[e.tipo];const nk=o&&nivelDe(o).k;
  return `<div class="slot">${o?avOra(o,40):`<span class="av" style="width:40px;height:40px;border:1px dashed var(--b2)">${n?esc(ini(n)):'+'}</span>`}<span class="mn"><span class="t3 xs" style="display:block">${lab}</span><b style="font-weight:600">${esc(n||'Sin asignar')}</b>${o?`<span class="t2 xs" style="display:block">${jn(o.rango,o.ciudad)}</span>`:n?'<span class="t3 xs" style="display:block">No está en el banco</span>':''}${o&&pref&&!sup&&!pref.includes(nk)?`<span class="xs" style="display:block;color:var(--warn)">Para ${esc(CATALOGO[e.tipo]?.n||'este evento')} se sugiere nivel ${pref.join(' o ')}</span>`:''}</span>${o?nivelBadge(o):''}<button type="button" class="btn s" data-a="pkOpen" data-id="${esc(e.id)}" data-slot="${sup?'s':'t'}">${n?'Cambiar':'Elegir'}</button></div>`};
 const fila=({e,s,c})=>{const o=oraDeEv(e);const ok=s[1]==='Confirmado';const d=diff(e.fecha,hoy);const id=esc(e.id);const pref=NIVEL_PREF[e.tipo];
  const w=o&&String(o.whatsapp||'').replace(/\D/g,'');const nom=(o?.nombre||e.orador||'').split(' ')[0];
  const nextRec=c.find(x=>(x.k==='r20'||x.k==='r14')&&!x.done&&x.f<=addDays(hoy,3));
  const msgInv=`Hola ${nom}, te invitamos a hablar en «${e.nombre}» el ${fdate(e.fecha)}${e.hora?' a las '+e.hora:''}${e.lugar?' en '+e.lugar:''}. ¿Nos confirmas antes del ${fdate(addDays(e.fecha,-10))}?`;
  const msgRec=`Hola ${nom}, te recordamos «${e.nombre}» el ${fdate(e.fecha)}. ¿Nos confirmas tu participación antes del ${fdate(addDays(e.fecha,-10))}?`;
  const cb=e.cambioOrador&&!ok?`<div class="wwarn" style="margin:0"><b>Cambio de orador.</b> ${esc(e.cambioOrador.anterior||'El orador')} no puede${e.cambioOrador.motivo?' ('+esc(e.cambioOrador.motivo)+')':''}. ${e.cambioOrador.nuevo?`${esc(e.cambioOrador.nuevo)} pasó de suplente a titular y tiene ${VENTANA_CAMBIO_H} horas para confirmar${e.cambioOrador.limite?` (hasta las <b>${esc(horaC(e.cambioOrador.limite))}</b>)`:''}. Elijan un suplente nuevo.`:'No había suplente: elijan un titular del banco.'} Se avisó a Oradores y Comunicaciones.</div>`:'';
  const acts=[];
  if(!e.orador)acts.push(`<button class="btn pri s" data-a="pkOpen" data-id="${id}" data-slot="t">Elegir titular</button>`);
  else if(!ok){
   if(!e.oraInvitado){acts.push(`<button class="btn pri s" data-a="mlInv" data-id="${id}">Marcar invitado</button>`);if(w)acts.push(`<a class="btn s" target="_blank" rel="noopener" href="https://wa.me/${w}?text=${encodeURIComponent(msgInv)}">Invitar por WhatsApp</a>`)}
   else if(nextRec){acts.push(`<button class="btn s" data-a="mlRec" data-id="${id}" data-k="${nextRec.k}">Recordatorio enviado</button>`);if(w)acts.push(`<a class="btn s gh" target="_blank" rel="noopener" href="https://wa.me/${w}?text=${encodeURIComponent(msgRec)}">Recordar por WhatsApp</a>`)}
   acts.push(`<button class="btn pri s" data-a="mlOk" data-id="${id}">Confirmó</button>`);
  }
  if(e.orador)acts.push(`<button class="btn s gh" style="color:var(--bad)" data-a="mlNo" data-id="${id}">Rechazó / no puede</button>`);
  if(e.flyerRehacer)acts.push(`<button class="btn s gh" data-a="mlFly" data-id="${id}">Flyer regenerado</button>`);
  return `<section class="card mll${c.some(x=>x.late)?' late':''}"><div class="mlh"><div class="mld"><b>${+e.fecha.slice(8)}</b><span>${MES[+e.fecha.slice(5,7)-1]}</span></div><div style="flex:1;min-width:0"><button class="lnk" data-a="irEvento" data-id="${id}">${esc(e.nombre||'Evento')}</button><div class="t2 xs">${d===0?'hoy':'en '+pl(d,'día','días')}${e.hora?' · '+esc(e.hora):''} · ${pref?'sugerido nivel '+esc(pref.join(' o ')):'cualquier nivel'}${e.estado==='BORRADOR'?' · borrador':''}</div></div><span class="pill p-${s[0]}">${esc(s[1])}</span></div>
  ${cb}${e.flyerRehacer?`<div class="t2 xs" style="color:var(--warn)">Comunicaciones: hay que regenerar el flyer con el orador nuevo.</div>`:''}
  <div class="mls">${slot(e,'Titular',false)}${slot(e,'Suplente',true)}</div>
  <div class="cad" role="list" aria-label="Cadencia de invitación">${c.map(x=>`<div role="listitem" class="${x.done?'ok':x.late?'late':''}"><b>D${x.d}</b> ${esc(x.l)}<span>${esc(fdate(x.f))}</span><span>${x.done?'✓ Hecho':x.late?(x.k==='lim'?'Vencida':'Atrasado'):'Pendiente'}</span></div>`).join('')}</div>
  ${acts.length?`<div class="wbtns" style="margin:0">${acts.join('')}</div>`:''}</section>`};
 return `${demoBar()}<div class="eb g">Malla de oradores · ${esc(ms.nombre)}</div><div class="hrow"><h1>Malla de oradores</h1><span style="flex:1"></span><button class="btn s" data-a="go" data-id="oradores">Banco de líderes</button></div>
 <p class="t2" style="margin:-4px 0 16px;max-width:760px">Titular y suplente de cada evento de los próximos 60 días. Se invita 30 días antes, se recuerda a los 20 y a los 14, y la fecha límite para confirmar es 10 días antes. Si el titular no puede, el suplente pasa a titular.</p>
 <div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="kpi"><div class="l">Eventos</div><div class="v">${evs.length}</div></div><div class="kpi"><div class="l">Confirmados</div><div class="v">${conf}</div></div><div class="kpi"><div class="l">Atrasados</div><div class="v" style="${late?'color:var(--bad)':''}">${late}</div><div class="h">pasos de la cadencia vencidos</div></div></div>
 ${evalCard(ms)}
 <div class="mlg" style="margin-top:16px">${st.length?st.map(fila).join(''):emptyBox('Sin eventos próximos','Cuando la mesa programe eventos para los próximos 60 días, aparecen aquí.','')}</div>`;
}

// ---------- buscador del banco ----------
function abrirPicker(e,slot){const f=$('#dlgForm');const sup=slot==='s';const otro=sup?e.oradorId:e.oradorSuplenteId;const cur=sup?e.oradorSuplenteId:e.oradorId;const L=bancoOrd(e,otro);const pref=NIVEL_PREF[e.tipo];
 const ocup=id=>S.eventos.find(x=>x.id!==e.id&&x.fecha===e.fecha&&x.estado!=='CANCELADO'&&(x.oradorId===id||x.oradorSuplenteId===id));
 f.innerHTML=`<div class="dh"><div class="eb g" style="margin:0 0 6px">${sup?'Suplente':'Titular'} · ${esc(e.nombre||'')}</div><h2 id="dlgT" style="font-size:20px;margin:0">Elegir del banco</h2><div class="t2 sm">${pref?`Para ${esc(CATALOGO[e.tipo]?.n||'este evento')} se sugiere nivel ${esc(pref.join(' o '))}. Salen primero.`:'Para este evento sirve cualquier nivel.'}</div></div>
 <div class="dbd"><input class="osel" style="height:46px;font-size:16px" id="pkQ" type="search" placeholder="Buscar por nombre, ciudad, rango o tema" aria-label="Buscar líder"><div id="pkL">${L.map(({o,n,sug})=>{const oc=ocup(o.id);return `<button type="button" class="mdp pk${o.id===cur?' on':''}" data-a="pkSel" data-id="${esc(o.id)}" data-ev="${esc(e.id)}" data-slot="${slot}" data-n="${esc([o.nombre,o.nombreFlyer,o.ciudad,o.pais,o.rango,(o.temas||[]).join(' ')].join(' ').toLowerCase())}">${avOra(o,40)}<span><b>${esc(o.nombre)}</b><span class="t2 xs">${jn(o.rango,o.ciudad,o.pais)}</span>${oc?`<span class="xs" style="color:var(--warn)">Ya está en ${esc(oc.nombre)} ese día</span>`:''}</span>${pref&&sug?'<span class="mdw h">Sugerido</span>':''}${nivelBadge(o)}</button>`}).join('')||'<div class="t3 sm">No hay líderes que quieran ser oradores.</div>'}</div><div id="pkE" class="t3 sm" style="display:none">Nadie coincide con esa búsqueda.</div></div>
 <div class="df">${cur?`<button type="button" class="btn s gh" style="color:var(--bad)" data-a="pkSel" data-id="" data-ev="${esc(e.id)}" data-slot="${slot}">Quitar ${sup?'suplente':'titular'}</button>`:''}<span style="flex:1"></span><button type="button" class="btn gh s" data-close>Cerrar</button></div>`;
 f.onsubmit=ev=>ev.preventDefault();f.querySelector('[data-close]').onclick=()=>$('#dlg').close();if(!$('#dlg').open)$('#dlg').showModal()}
document.addEventListener('input',ev=>{if(ev.target.id!=='pkQ')return;const q=ev.target.value.trim().toLowerCase();let n=0;document.querySelectorAll('#pkL .pk').forEach(b=>{const s=!q||b.dataset.n.includes(q);b.style.display=s?'':'none';if(s)n++});const em=$('#pkE');if(em)em.style.display=n?'none':''});

const evDe=el=>S.eventos.find(x=>x.id===el.dataset.id||x.id===el.dataset.ev);
const puede=e=>!!e&&(isDemo(e.id)||need());
const A7={
 nuevoOrador:()=>{if(!need())return;const f=$('#dlgForm');f.innerHTML=`<div class="dh"><h2 id="dlgT" style="font-size:20px">Agregar líder</h2></div><div class="dbd">${oraForm(null,false)}</div>`;f.onsubmit=null;$('#dlg').showModal();f.querySelector('[data-close]').onclick=()=>$('#dlg').close();bindOraForm(null,async d=>{await put('oradores',uid(),d);$('#dlg').close();toast('Líder agregado')})},
 verOrador:el=>{const o=S.oradores.find(x=>x.id===el.dataset.id);if(!o)return;const f=$('#dlgForm');f.onsubmit=ev=>ev.preventDefault();f.innerHTML=fichaOrador(o);$('#dlg').showModal();f.querySelector('[data-close]').onclick=()=>$('#dlg').close()},
 editarOrador:el=>{const o=S.oradores.find(x=>x.id===el.dataset.id);if(!o)return;if(!isDemo(o.id)&&!need())return;const f=$('#dlgForm');f.innerHTML=`<div class="dh"><h2 id="dlgT" style="font-size:20px">Editar ficha de ${esc(o.nombre)}</h2></div><div class="dbd">${oraForm(o,false)}<button type="button" class="btn s gh" style="color:var(--bad);margin-top:8px" id="delOr">Quitar del banco</button></div>`;if(!$('#dlg').open)$('#dlg').showModal();f.querySelector('[data-close]').onclick=()=>$('#dlg').close();$('#delOr').onclick=async()=>{await del('oradores',o.id);$('#dlg').close();toast('Líder quitado')};bindOraForm(o,async d=>{await put('oradores',o.id,Object.assign({},o,d));$('#dlg').close();toast('Ficha actualizada')})},
 oraOtra:()=>{S.oraEnviado=false;render();scrollTo(0,0)},
 evalOr:el=>{const e=evDe(el);if(!puede(e))return;const o=oraDeEv(e);if(!o){toast('Este evento no tiene orador del banco.');return}evalForm(e,o)},
 pkOpen:el=>{const e=evDe(el);if(!puede(e))return;abrirPicker(e,el.dataset.slot)},
 pkSel:async el=>{const e=evDe(el);if(!puede(e))return;const o=el.dataset.id?S.oradores.find(x=>x.id===el.dataset.id):null;const sup=el.dataset.slot==='s';let ch;
  if(sup)ch={oradorSuplente:o?oraNombre(o):'',oradorSuplenteId:o?.id||''};
  else{if(o&&o.id===e.oradorId){$('#dlg').close();return}ch={orador:o?oraNombre(o):'',oradorId:o?.id||'',oradorEstado:'',oraInvitado:'',oraRec:{},oradorConfirmado:false,oradorConfirmadoPor:null};if(e.cambioOrador)ch.cambioOrador=Object.assign({},e.cambioOrador,{resuelto:new Date().toISOString()});if(o&&o.id===e.oradorSuplenteId)Object.assign(ch,{oradorSuplente:'',oradorSuplenteId:''});if(e.orador&&e.flyer)ch.flyerRehacer=true;await reabrirTareaOrador(e)}
  await upd('eventos',e.id,ch);$('#dlg').close();toast(o?(sup?'Suplente: ':'Titular: ')+o.nombre:'Quitado')},
 mlInv:async el=>{const e=evDe(el);if(!puede(e))return;await upd('eventos',e.id,{oraInvitado:new Date().toISOString(),oradorEstado:'invitado',oraInvPor:quienYo()});toast('Marcado como invitado')},
 mlRec:async el=>{const e=evDe(el);if(!puede(e))return;await upd('eventos',e.id,{oraRec:Object.assign({},e.oraRec,{[el.dataset.k]:new Date().toISOString()})});toast('Recordatorio registrado')},
 mlOk:async el=>{const e=evDe(el);if(!puede(e))return;const q={por:quienYo(),cuando:new Date().toISOString()};const ch={oradorEstado:'confirmado'};if(!e.oraInvitado)ch.oraInvitado=q.cuando;if(e.cambioOrador)ch.cambioOrador=Object.assign({},e.cambioOrador,{resuelto:q.cuando});await upd('eventos',e.id,ch);await confirmarOrador(e,q);toast('Orador confirmado')},
 mlNo:el=>{const e=evDe(el);if(!puede(e))return;
  form('Cambio de orador',[{k:'motivo',l:'¿Qué pasó? (opcional)',ph:'Ej: viaje, salud, agenda'}],e.oradorSuplente?'Pasar suplente a titular':'Registrar rechazo',async o=>{await cambioOrador(e,o.motivo,quienYo());toast(e.oradorSuplente?'Cambio hecho. Avisos enviados a Oradores y Comunicaciones':'Registrado. Elige un titular nuevo')},
  `<div class="${e.oradorSuplente?'wwarn':'wwarn v'}" style="margin:0">${esc(e.orador)} sale de «${esc(e.nombre)}».${e.oradorSuplente?` <b>${esc(e.oradorSuplente)}</b> (suplente) pasa a titular con estado Invitado y ${VENTANA_CAMBIO_H} horas para confirmar.`:' No hay suplente: el evento queda sin orador.'} Se avisa a Oradores y a Comunicaciones para regenerar el flyer.</div>`)},
 mlFly:async el=>{const e=evDe(el);if(!puede(e))return;await upd('eventos',e.id,{flyerRehacer:false});toast('Flyer marcado como regenerado')},
 wzSug:el=>{const a=$('#w_orador'),b=$('#w_oradorSuplente');const t=a&&!a.value.trim()?a:b&&!b.value.trim()&&a.value.trim()!==el.dataset.n?b:a;if(t){t.value=el.dataset.n;t.focus()}}
};
