// ===== Sprint 6: Asistente de WhatsApp (motor de mensajes, simulador, ventanilla del orador, sala del evento, reglas y asistente público) =====
// Módulo aislado. NO reemplaza funciones del código fuente: envuelve en tiempo de ejecución render() y masHTML18(),
// agrega las colecciones 'mensajes' y 'pedidosOrador' (como boletería agrega 'llaves'), y las acciones WA a A.
// Rutas nuevas: #asistente · #asistente/c/<conversación> · #asistente/ev/<eventoId> · #asistente-publico (público, sin portal).
// Prototipo: NADA sale por WhatsApp. En producción el envío va por la API oficial de WhatsApp Cloud (p. ej. BuilderBot con
// MetaProvider) con plantillas aprobadas por Meta, y el texto libre lo interpreta Claude con herramientas cerradas al dominio.
// Política de Meta (15 ene 2026): no hay chatbot de propósito general. Ambos asistentes solo atienden eventos de Leadership.

['mensajes','pedidosOrador'].forEach(c=>{if(!COLS.includes(c))COLS.push(c);D[c]=D[c]||[];S.R[c]=S.R[c]||[];S[c]=S[c]||[]});

// ---------- reglas y tarifas ----------
const WA={
 tarifa:{marketing:0.0144,utility:0.0009}, // Colombia, US$ por plantilla fuera de la ventana de 24 h (dentro de la ventana: gratis)
 silencio:[21,7],   // nada entre 9 p. m. y 7 a. m. (hora de la mesa)
 tope:3,            // máximo de mensajes del asistente por persona al día, salvo el día del evento
 ventanaH:24,       // ventana de servicio: tras un mensaje de la persona, las respuestas son gratis
 salaMax:8,         // grupo oficial creado por el sistema: capitán del evento + 7 coordinadores
 horaVentanilla:'09:00', horaCap:'07:00', ventanaGen:72 // horas hacia atrás que mira el motor de fechas
};
const WA_ITEMS={foto:['Foto en alta calidad','Comunicaciones'],titulo:['Título de la charla','Comunicaciones'],diapositivas:['Diapositivas de la charla','Audiovisuales'],cancion:['Canción de entrada','Audiovisuales'],vuelo:['Datos del vuelo y hora de llegada','Atención al orador'],bio:['Biografía corta para la presentación','Protocolo'],montaje:['Requerimientos de tarima y sonido','Logística']};
const WA_PIDEN=['Atención al orador','Audiovisuales','Logística','Comunicaciones','Protocolo'];

// ---------- plantillas (códigos fijos) ----------
// cat: utility = recordatorios, confirmaciones y avisos (barato); marketing = difusión del link de compra (el más caro).
// bot: [texto del botón, acción]. Las acciones están en waAccion(). Los botones 'url' abren un enlace.
const WA_T={
 'LAN-01':{n:'Lanzamiento · delegado de la semana',cat:'utility',para:'Delegado de la semana (o coordinador si no hay delegado)',vars:['nombre','comité','evento','fecha','tareas','primera tarea'],bot:[['¿Qué me falta?','faltan'],['No puedo esta semana','noPuedo']],adic:1},
 'LAN-02':{n:'Lanzamiento · copia al coordinador y al capitán',cat:'utility',para:'Coordinador del comité y capitán del evento',vars:['nombre','delegado','comité','evento','tareas'],bot:[['Ver tablero','verEv']],adic:1},
 'FIN-01':{n:'Presupuesto por aprobar',cat:'utility',para:'Finanzas de la mesa',vars:['nombre','evento','total','equilibrio'],bot:[['Aprobar','finOk'],['Devolver','finNo']],adic:1},
 'ORA-01':{n:'Invitación al orador',cat:'utility',para:'Orador',vars:['orador','ciudad','evento','fecha','hora','lugar'],bot:[['Confirmo','oraSi'],['No puedo','oraNo'],['Quiero hablar con alguien','humano']]},
 'ORA-02':{n:'Pedido de material',cat:'utility',para:'Orador',vars:['orador','fecha límite'],bot:[['Ya lo envío','oraMat'],['Necesito más tiempo','oraTiempo']]},
 'ORA-03':{n:'Tu encargado (Atención al orador)',cat:'utility',para:'Orador y su encargado',vars:['orador','encargado','WhatsApp del encargado'],bot:[['Recibido','ok']]},
 'ORA-04':{n:'Llegada',cat:'utility',para:'Orador',vars:['orador','evento','hora','lugar'],bot:[['Voy en camino','oraCamino'],['Llegué','oraLlego']]},
 'ORA-05':{n:'Itinerario de la Visita',cat:'utility',para:'Orador',vars:['orador','ciudad','itinerario'],bot:[['Recibido','ok'],['Tengo una pregunta','humano']]},
 'ORA-06':{n:'Cambio de orador',cat:'utility',para:'Suplente o nuevo titular; avisos a comités',vars:['orador','anterior','evento','fecha'],bot:[['Acepto','oraSi'],['No puedo','oraNo']]},
 'ORA-07':{n:'Pedidos del día (ventanilla única)',cat:'utility',para:'Orador',vars:['orador','evento','lista de pedidos'],bot:[['Envío todo hoy','venTodo'],['Necesito ayuda','humano']],adic:1},
 'ORA-08':{n:'Entrega del orador al comité',cat:'utility',para:'Comité que pidió',vars:['nombre','orador','lo que envió'],bot:[],adic:1},
 'COM-01':{n:'Flyer para aprobar',cat:'utility',para:'Comunicaciones',vars:['nombre','orador','evento'],bot:[['Aprobar flyer','flyOk'],['Pedir cambio','flyCambio']]},
 'VEN-01':{n:'Link de compra · al publicar',cat:'marketing',para:'Lista de difusión de la mesa (suscritos)',vars:['evento','orador','fecha','link'],bot:[['Comprar entrada','url'],['Dejar de recibir','baja']]},
 'VEN-02':{n:'Link de compra · día −7',cat:'marketing',para:'Lista de difusión',vars:['evento','orador','link'],bot:[['Comprar entrada','url'],['Dejar de recibir','baja']]},
 'VEN-03':{n:'Link de compra · día −3',cat:'marketing',para:'Lista de difusión',vars:['evento','cupos','link'],bot:[['Comprar entrada','url'],['Dejar de recibir','baja']]},
 'VEN-04':{n:'Link de compra · día −1',cat:'marketing',para:'Lista de difusión',vars:['evento','link'],bot:[['Comprar entrada','url'],['Dejar de recibir','baja']]},
 'VEN-05':{n:'Link de compra · día del evento',cat:'marketing',para:'Lista de difusión',vars:['evento','hora','lugar','link'],bot:[['Comprar entrada','url'],['Dejar de recibir','baja']]},
 'TAR-01':{n:'Recordatorio de tarea',cat:'utility',para:'Delegado de la semana',vars:['nombre','tarea','comité','evento'],bot:[['Listo','tarListo'],['No puedo esta semana','noPuedo'],['¿Qué me falta?','faltan']]},
 'TAR-02':{n:'Atraso',cat:'utility',para:'Coordinador y, 24 h después, capitán',vars:['nombre','tarea','comité','delegado','vence'],bot:[['Reasignar','reasignar'],['Ver tablero','verEv']]},
 'TAR-03':{n:'Reemplazo de delegado',cat:'utility',para:'Coordinador del comité',vars:['nombre','delegado','comité','evento','integrantes'],bot:[],adic:1},
 'CAP-01':{n:'Semáforo diario',cat:'utility',para:'Capitán de mesa (7 a. m.)',vars:['nombre','evento','semáforo','por aprobar','ventas'],bot:[['Aprobar listas','capAprobar'],['Ver tablero','verEv']]},
 'SAL-01':{n:'Resumen diario de la Sala del evento',cat:'utility',para:'Sala del evento (grupo de 8)',vars:['evento','semáforo','vence hoy'],bot:[],adic:1},
 'DIA-01':{n:'Minuto a minuto',cat:'utility',para:'Encargados (víspera) y Protocolo y Audiovisuales (10 min antes de cada bloque)',vars:['nombre','evento','bloques','llegada'],bot:[['Recibido','ok']]},
 'CIE-01':{n:'Encuesta',cat:'utility',para:'Orador y asistentes',vars:['nombre','evento'],bot:[['5 · Excelente','enc'],['4 · Bien','enc'],['3 o menos','enc']]},
 'CIE-02':{n:'Informe del evento',cat:'utility',para:'Capitán y Leadership',vars:['evento','asistencia','recaudo','tareas a tiempo'],bot:[['Ver informe','verInf']]},
 'HUM-01':{n:'Paso a una persona',cat:'utility',para:'Coordinador del comité',vars:['nombre','quién','mensaje'],bot:[],adic:1},
 'LIBRE':{n:'Respuesta libre dentro de la ventana',cat:'servicio',para:'Quien escribió en las últimas 24 h',vars:[],bot:[]}
};
const WA_CAT={utility:'Utilidad',marketing:'Marketing',servicio:'Servicio (gratis)'};

// ---------- reloj simulado y zona horaria de la mesa ----------
S.waOff=+(ls.get('la-wa-off')||0)||0;S.waTab=S.waTab||'bandeja';S.waF=S.waF||'todos';S.waPub=S.waPub||[];S.waSubs=S.waSubs||{};
const waNow=()=>new Date(Date.now()+S.waOff);
const waTz=ms=>TZ_PAIS[String(ms?.pais||'').trim().toLowerCase()]||'America/Bogota';
const waTzEv=e=>waTz(S.mesas.find(m=>m.id===e?.mesaId));
const WA_FMT={};
function waParts(d,tz){const f=WA_FMT[tz]||(WA_FMT[tz]=new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}));const o={};for(const p of f.formatToParts(d))o[p.type]=p.value;return{y:+o.year,mo:+o.month,d:+o.day,h:(+o.hour)%24,mi:+o.minute,s:+o.second}}
const waYmd=(d,tz)=>{const p=waParts(new Date(d),tz);return p.y+'-'+pad(p.mo)+'-'+pad(p.d)};
const waHoraL=(d,tz)=>{const p=waParts(new Date(d),tz);return p.h+p.mi/60};
function waAt(ymd,hm,tz){const [y,m,d]=ymd.split('-').map(Number);const [H,M]=String(hm||'08:00').split(':').map(Number);const g=Date.UTC(y,m-1,d,H||0,M||0);const p=waParts(new Date(g),tz);return new Date(g-(Date.UTC(p.y,p.mo-1,p.d,p.h,p.mi,p.s)-g))}
const waHM=(d,tz)=>{const p=waParts(new Date(d),tz);return h12(pad(p.h)+':'+pad(p.mi))};
const WA_DIA=['dom','lun','mar','mié','jue','vie','sáb'];
const waDiaTxt=ymd=>{const [y,m,d]=ymd.split('-').map(Number);return WA_DIA[new Date(y,m-1,d).getDay()]+' '+d+' '+MES[m-1]};
const waCuando=(d,tz)=>{const y=waYmd(d,tz),hoy=waYmd(waNow(),tz);return (y===hoy?'hoy':y===addDays(hoy,-1)?'ayer':y===addDays(hoy,1)?'mañana':waDiaTxt(y))+' · '+waHM(d,tz)};
const waUSD=n=>'US$ '+(Math.round((n||0)*10000)/10000).toLocaleString('es-CO',{minimumFractionDigits:n&&n<1?4:2,maximumFractionDigits:4});
const waHash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)};
const waNorm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
const waFirst=n=>String(n||'').replace(/^(diamante( ejecutivo| premier| royal)?|platino|oro)\s+/i,'').split(' ')[0]||'';

// ---------- quién es quién (destinatarios) ----------
const waP=(p,rol,comite)=>p?{para:p.id,paraNombre:p.nombre,telefono:p.telefono||'',rol,comite:comite||p.comite||''}:null;
function waOradorDe(e,nombre){const n=nombre||e.orador;if(!n)return null;const o=(nombre?null:oraDeEv(e))||oraPorNombre(n);return{para:'ora:'+(o?.id||waHash(waNorm(n))),paraNombre:n,telefono:o?.whatsapp||'',rol:'orador',comite:'Oradores',o}}
const waCoord=(e,c)=>waP(delegado(e.mesaId,c),'coordinador',c);
function waDelegados(e,c){const d=delsEv(e,c);if(d.length)return d.map(p=>waP(p,'delegado',c));const co=delegado(e.mesaId,c);return co?[waP(co,'coordinador',c)]:[]}
const waCapEv=e=>waP(capEv(e),'capitán del evento','');
function waSala(e){const out=[];const cp=capEv(e);if(cp)out.push({p:cp,rol:'Capitán del evento'});for(const c of comitesEv(e)){const co=delegado(e.mesaId,c);if(co&&!out.some(x=>x.p.id===co.id))out.push({p:co,rol:'Coordinador de '+c})}return out.slice(0,WA.salaMax)}
const waSubsN=ms=>ms?(ms.waSuscritos??Math.min(500,60+S.registros.filter(r=>r.mesaId===ms.id).length))+Object.values(S.waSubs).filter(v=>v===ms.id).length:0;
const waLink=e=>pagURL(e);
const waHoraEv=e=>e.hora||h12(e.horaInicio)||'';
const waRolGrupo=r=>({delegado:'Delegados',coordinador:'Coordinadores','capitán del evento':'Capitanes','capitán':'Capitanes',orador:'Oradores',finanzas:'Finanzas','difusión':'Difusión',sala:'Salas',asistentes:'Difusión'}[r]||'Otros');

// ---------- creación y guardado de mensajes ----------
function waMsg(o){const T=WA_T[o.codigo]||{};const pre=isDemo(o.mesaId)?'demo-':'';
 const bot=o.botones||(T.bot||[]).map(([t,k])=>k==='url'?{t,url:o.url||''}:{t,k});
 return Object.assign({dir:'out',cat:T.cat||'utility',estado:'programado',n:1,costoEstimado:0,creado:waNow().toISOString(),telefono:'',comite:''},o,{id:o.id||pre+'wa'+waHash(o.clave),botones:bot,cuando:new Date(o.cuando||waNow()).toISOString(),conv:o.conv||o.para})}
function waSet(col,o){if(isDemo(o.id)){const i=D[col].findIndex(x=>x.id===o.id);if(i>=0)D[col][i]=o;else D[col].push(o);return true}if(S.db){const c=Object.assign({},o);delete c.id;S.db.collection(col).doc(o.id).set(c).catch(()=>{});return true}return false}
function waPatch(col,o,ch){Object.assign(o,ch);if(isDemo(o.id)){const x=D[col].find(y=>y.id===o.id);if(x&&x!==o)Object.assign(x,ch);return}if(S.db)S.db.collection(col).doc(o.id).update(ch).catch(()=>{})}
S.waIds=S.waIds||new Set();
function waGuardar(lista){let n=0;for(const m of lista){if(S.waIds.has(m.id)&&!isDemo(m.id))continue;if(waSet('mensajes',m)){S.waIds.add(m.id);n++}}if(n)mix();return n}

// ---------- ventana de 24 h y conteo diario ----------
function waUltimaEntrada(conv){let t=0;for(const m of S.mensajes)if(m.dir==='in'&&m.conv===conv){const x=+new Date(m.cuando);if(x>t)t=x}return t}
const waVentana=(conv,now)=>{const t=waUltimaEntrada(conv);return t&&+now-t<WA.ventanaH*36e5&&+now>=t?t+WA.ventanaH*36e5:0};
function waEnviadosDia(conv,ymd,tz){return S.mensajes.filter(m=>m.dir==='out'&&m.conv===conv&&m.codigo!=='LIBRE'&&m.enviado&&!m.diaEvento&&waYmd(m.enviado,tz)===ymd).length}

// ---------- motor de reglas: decide si un mensaje sale ya, o cuándo ----------
// Devuelve {ok:true,costo,ventana} o {ok:false,motivo,hasta}. 'extra' cuenta los que ya salieron en este mismo lote.
function waReglas(m,now,extra){const tz=waTz(S.mesas.find(x=>x.id===m.mesaId));const h=waHoraL(now,tz);const ymd=waYmd(now,tz);
 if(m.codigo==='LIBRE')return{ok:true,costo:0,ventana:true};
 if((h>=WA.silencio[0]||h<WA.silencio[1])&&!m.urgente){const dia=h>=WA.silencio[0]?addDays(ymd,1):ymd;return{ok:false,motivo:'Horario de silencio (9 p. m. a 7 a. m.)',hasta:waAt(dia,'07:00',tz)}}
 const persona=!/^(lista|sala|asis):/.test(m.conv);
 if(persona&&!m.diaEvento){const n=waEnviadosDia(m.conv,ymd,tz)+(extra[m.conv+'|'+ymd]||0);if(n>=WA.tope)return{ok:false,motivo:`Tope de ${WA.tope} mensajes al día`,hasta:waAt(addDays(ymd,1),'07:00',tz)}}
 if(m.conv.startsWith('sala:')){const e=S.eventos.find(x=>x.id===m.eventoId);const mem=e?waSala(e):[];const fuera=mem.filter(x=>!waVentana(x.p.id,now)).length;return{ok:true,costo:fuera*(WA.tarifa[m.cat]||0),ventana:!fuera}}
 const v=persona?waVentana(m.conv,now):0;if(v)return{ok:true,costo:0,ventana:true};
 return{ok:true,costo:(WA.tarifa[m.cat]||0)*(m.n||1),ventana:false}}

// ---------- generador: de eventos de la plataforma a mensajes ----------
function waGenerar(now){const out=[];const tNow=+now;const desde=tNow-WA.ventanaGen*36e5;const ya=new Set(S.mensajes.map(m=>m.id));
 const add=o=>{if(!o||!o.para)return;const m=waMsg(o);if(ya.has(m.id)||out.some(x=>x.id===m.id))return;const t=+new Date(m.cuando);if(t>tNow)return;out.push(m)};
 const enVentana=t=>t>=desde&&t<=tNow; // disparadores por fecha: solo los que tocaron en las últimas 72 h
 const clamp=iso=>{const t=iso?+new Date(iso):tNow;return new Date(Math.min(tNow,Math.max(desde,isNaN(t)?tNow:t)))};
 const porEv={};for(const t of S.tareas)(porEv[t.eventoId]=porEv[t.eventoId]||[]).push(t);
 const avPorEv={};for(const a of S.avisos)(avPorEv[a.eventoId]=avPorEv[a.eventoId]||[]).push(a);
 const real=id=>isDemo(id)||!!S.db;
 for(const e of S.eventos){if(!e.fecha||!real(e.mesaId)||e.estado==='CANCELADO')continue;const ms=S.mesas.find(m=>m.id===e.mesaId);if(!ms)continue;const tz=waTz(ms);const hoy=waYmd(now,tz);
  if(e.fecha<addDays(hoy,-2)||e.fecha>addDays(hoy,60))continue;
  const base={eventoId:e.id,mesaId:e.mesaId};const ev=e.nombre||'el evento';const fch=waDiaTxt(e.fecha);
  // 0) presupuesto enviado a Finanzas
  if(e.estado==='BORRADOR'){if(e.envioFinanzas){const ps=aprobadores(e.mesaId).filter(p=>p.comite==='Finanzas'&&!envioMio(e,p));const p=ps[0];const q=equilibrio(e);
    if(p)add(Object.assign({},base,waP(p,'finanzas','Finanzas'),{clave:'fin01|'+e.id+'|'+e.envioFinanzas.cuando,codigo:'FIN-01',cuando:clamp(e.envioFinanzas.cuando),texto:`Hola, ${waFirst(p.nombre)}. ${e.envioFinanzas.por||'El capitán'} envió a Finanzas el presupuesto de «${ev}» (${fch}) para tu revisión. Total: ${monE(q.tot,e.moneda)}. ${q.ent!=null?'Punto de equilibrio: '+pl(q.ent,'entrada','entradas')+'.':'Entrada gratis.'} ${q.msg} ¿Lo apruebas? Toca un botón para responder.`}))}continue}
  if(!aprobadoEv(e))continue;
  const ts=porEv[e.id]||[];
  // 1) avisos de Sprint 1 (lanzamiento y cambio de orador) → WhatsApp al delegado, copia al coordinador y al capitán
  for(const a of avPorEv[e.id]||[]){const ta=+new Date(a.creado||0);if(!(ta>tNow-7*864e5))continue;const cu=clamp(a.creado);const cod=a.tipo==='cambio-orador'?'ORA-06':'LAN-01';
   const pers=t=>t.replace(/^(\(Sin delegado[^)]*\) )?/,'$1');
   if(a.comite==='Capitán del evento'){const d=waCapEv(e);if(d)add(Object.assign({},base,d,{clave:'av|'+a.id,codigo:cod==='ORA-06'?'ORA-06':'LAN-02',cuando:cu,texto:`Hola, ${waFirst(d.paraNombre)}. `+a.texto.replace(/^Hola, capitán del evento: /,''),botones:[{t:'Ver tablero',k:'verEv'}]}));continue}
   const c=a.comite;const dest=a.sinDelegado?[waCoord(e,c)].filter(Boolean):waDelegados(e,c);
   dest.forEach((d,i)=>add(Object.assign({},base,d,{clave:'av|'+a.id+'|'+i,codigo:cod,cuando:cu,texto:pers(a.texto).replace(/^Hola, (delegado|coordinador)/,'Hola, '+waFirst(d.paraNombre)+', $1'),botones:cod==='ORA-06'?[{t:'Recibido',k:'ok'}]:undefined})));
   if(!a.sinDelegado&&cod==='LAN-01'){const co=waCoord(e,c);if(co&&!dest.some(d=>d.para===co.para)){const n=ts.filter(t=>t.comite===c&&t.estado!=='hecho');const ult=n.map(t=>t.vence).sort().pop();
     add(Object.assign({},base,co,{clave:'av|'+a.id+'|copia',codigo:'LAN-02',cuando:cu,texto:`Hola, ${waFirst(co.paraNombre)}. Copia: esta semana ${dest.map(d=>waFirst(d.paraNombre)).join(' y ')||'nadie'} ${dest.length>1?'son delegados':'es el delegado'} de ${c} en «${ev}»; ${dest.length>1?'tienen':'tiene'} ${pl(n.length,'tarea','tareas')}${ult?' hasta el '+fdate(ult):''}. No tienes que hacer nada: te aviso si algo se atrasa.`}))}}}
  // 2) orador: invitación, cambio y confirmación
  const or=waOradorDe(e);const ok=oradorOK(e);
  if(or&&!ok&&e.oradorEstado!=='rechazo'){
   if(e.cambioOrador?.nuevo&&!e.cambioOrador.resuelto&&e.cambioOrador.nuevo===e.orador){add(Object.assign({},base,or,{clave:'ora06|'+e.id+'|'+e.orador,codigo:'ORA-06',cuando:clamp(e.cambioOrador.cuando),urgente:false,texto:`Hola, ${waFirst(or.paraNombre)}. ${e.cambioOrador.anterior||'El orador titular'} no puede estar en «${ev}» (${fch}, ${waHoraEv(e)}). ¿Puedes tomar el evento? Tienes ${VENTANA_CAMBIO_H} horas para responder.`}))}
   else{const inv=Object.assign({},base,or,{clave:'ora01|'+e.id+'|'+e.orador,codigo:'ORA-01',cuando:clamp(e.aprobado?.cuando),texto:`Hola, ${waFirst(or.paraNombre)}. La mesa de ${ms.ciudad||ms.nombre} te invita como orador en «${ev}», el ${fch} a las ${waHoraEv(e)}${e.lugar?' en '+e.lugar:''}. ¿Nos acompañas?`});add(inv);
    const m0=S.mensajes.find(m=>m.id===waMsg(inv).id);if(m0&&m0.enviado&&m0.estado!=='respondido'){const t2=+new Date(m0.enviado)+48*36e5;if(enVentana(t2)){add(Object.assign({},base,or,{clave:'ora01b|'+e.id+'|'+e.orador,codigo:'ORA-01',cuando:new Date(t2),texto:`Hola, ${waFirst(or.paraNombre)}, te escribimos de nuevo por «${ev}» (${fch}). ¿Puedes confirmarnos con un toque?`}));const co=waCoord(e,'Oradores');if(co)add(Object.assign({},base,co,{clave:'hum|ora48|'+e.id+'|'+e.orador,codigo:'HUM-01',cuando:new Date(t2),texto:`Hola, ${waFirst(co.paraNombre)}. ${or.paraNombre} lleva 48 horas sin responder la invitación a «${ev}». Le escribí otra vez; si no contesta, conviene llamarlo o pasar al suplente.`}))}}}}
  if(or&&ok){const tc=clamp(e.oradorConfirmadoPor?.cuando);const enc=waDelegados(e,'Atención al orador')[0];const lim=fdate(addDays(e.fecha,-10));
   add(Object.assign({},base,or,{clave:'ora02|'+e.id+'|'+e.orador,codigo:'ORA-02',cuando:tc,texto:`¡Gracias por confirmar, ${waFirst(or.paraNombre)}! Para el flyer y la tarima necesitamos tu foto en buena calidad, el título de tu charla y tus diapositivas, a más tardar el ${lim}. Puedes responder aquí mismo.`}));
   if(enc){add(Object.assign({},base,or,{clave:'ora03|'+e.id+'|'+e.orador,codigo:'ORA-03',cuando:tc,texto:`Hola, ${waFirst(or.paraNombre)}. Tu encargado de Atención al orador es ${enc.paraNombre}${enc.telefono?' (WhatsApp '+enc.telefono+')':''}. Coordina tu llegada, transporte y hospedaje. Lo que pidan los demás comités te llega por este chat, en un solo mensaje al día.`}));
    add(Object.assign({},base,enc,{clave:'ora03e|'+e.id+'|'+e.orador,codigo:'ORA-03',cuando:tc,texto:`Hola, ${waFirst(enc.paraNombre)}. ${or.paraNombre} confirmó para «${ev}». Eres su encargado: escríbele para coordinar llegada y hospedaje. Su WhatsApp: ${or.telefono||'está en la plataforma'}. Los demás comités le piden cosas solo por el asistente (ventanilla única).`}))}
   add(Object.assign({},base,{para:'sala:'+e.id,paraNombre:'Sala · '+ev,rol:'sala',clave:'salora|'+e.id+'|'+e.orador,codigo:'SAL-01',cuando:tc,texto:`Orador confirmado: ${or.paraNombre}. Comunicaciones ya puede armar el flyer.`}));
   if(comitesEv(e).includes('Comunicaciones')&&!flyerOK(e)){const d=waDelegados(e,'Comunicaciones')[0];if(d)add(Object.assign({},base,d,{clave:'com01|'+e.id+'|'+e.orador,codigo:'COM-01',cuando:tc,texto:`Hola, ${waFirst(d.paraNombre)}. ${or.paraNombre} confirmó y el flyer de «${ev}» está listo para revisar. ¿Lo apruebas para publicarlo en la Cartelera?`}))}
   if(e.visita){const t5=waAt(addDays(e.fecha,-10),'10:00',tz);add(Object.assign({},base,or,{clave:'ora05|'+e.id+'|'+e.orador,codigo:'ORA-05',cuando:new Date(Math.max(+tc,+t5)),texto:`Hola, ${waFirst(or.paraNombre)}. Este es tu itinerario para la Visita a ${ms.ciudad||ms.nombre}:\n• ${waDiaTxt(addDays(e.fecha,-1))}: llegada y recogida por ${enc?enc.paraNombre:'Atención al orador'}\n• ${fch}, ${h12(e.horaApertura)||'1 hora antes'}: prueba de sonido\n• ${fch}, ${waHoraEv(e)}: ${ev}${e.lugar?' en '+e.lugar:''}\n• ${waDiaTxt(addDays(e.fecha,1))}: regreso\nCada cambio te llega por aquí.`}))}
   const t4a=waAt(addDays(e.fecha,-1),'10:00',tz),t4b=waAt(e.fecha,'08:00',tz);
   if(enVentana(+t4a))add(Object.assign({},base,or,{clave:'ora04a|'+e.id+'|'+e.orador,codigo:'ORA-04',cuando:t4a,texto:`Hola, ${waFirst(or.paraNombre)}. Mañana es «${ev}». Apertura ${h12(e.horaApertura)||'—'}, tu intervención ${waHoraEv(e)}. Lugar: ${e.lugar||'por confirmar'}${e.direccion?', '+e.direccion:''}. ${enc?enc.paraNombre+' te espera.':''} Avísame cuando vayas en camino.`}));
   if(enVentana(+t4b))add(Object.assign({},base,or,{clave:'ora04b|'+e.id+'|'+e.orador,codigo:'ORA-04',cuando:t4b,diaEvento:true,texto:`Buenos días, ${waFirst(or.paraNombre)}. Hoy es «${ev}». Toca un botón cuando salgas y cuando llegues.`}))}
  // 3) rotación del link de compra (marketing, a la lista de difusión de la mesa)
  if(publicable(e)){const lista={para:'lista:'+e.mesaId,paraNombre:'Difusión · '+(ms.ciudad||ms.nombre),rol:'difusión',n:waSubsN(ms)};const link=waLink(e);const o=e.orador||'';const vend=S.registros.filter(r=>r.eventoId===e.id).reduce((a,r)=>a+(r.personas||1),0);const cupo=+e.cupos||+e.cupo||+e.capacidad||0;
   const rot=[['VEN-01',clamp(e.flyerAprob?.cuando),`¡Ya está a la venta! «${ev}»${o?' con '+o:''} · ${fch}, ${waHoraEv(e)}${e.lugar?' · '+e.lugar:''}. Entradas: ${link}\nNos vemos allá.`],
    ['VEN-02',waAt(addDays(e.fecha,-7),'10:00',tz),`Falta una semana para «${ev}»${o?' con '+o:''}. Asegura tu entrada: ${link}\nNos vemos allá.`],
    ['VEN-03',waAt(addDays(e.fecha,-3),'10:00',tz),`${cupo?'Quedan '+Math.max(cupo-vend,0)+' cupos':'Quedan pocos cupos'} para «${ev}», en 3 días. ${link}\nNos vemos allá.`],
    ['VEN-04',waAt(addDays(e.fecha,-1),'10:00',tz),`Mañana es «${ev}». Última oportunidad: ${link}\nNos vemos allá.`],
    ['VEN-05',waAt(e.fecha,'08:00',tz),`Hoy es «${ev}», ${waHoraEv(e)}. Te esperamos en ${e.lugar||'el lugar del evento'}. Entrada aquí: ${link}\nNos vemos allá.`]];
   for(const [cod,t,txt] of rot){if(cod!=='VEN-01'&&!enVentana(+t))continue;add(Object.assign({},base,lista,{clave:'ven|'+cod+'|'+e.id,codigo:cod,cuando:t,url:link,texto:txt,diaEvento:cod==='VEN-05'}))}
   const t3=waAt(addDays(e.fecha,-3),'10:00',tz);if(enVentana(+t3)&&+e.meta&&vend<+e.meta){const cp=waCapEv(e);if(cp)add(Object.assign({},base,cp,{clave:'ven3cap|'+e.id,codigo:'CAP-01',cuando:t3,texto:`Hola, ${waFirst(cp.paraNombre)}. A 3 días de «${ev}» van ${vend} de ${e.meta} entradas (faltan ${e.meta-vend}). Reenvía la tarjeta a los grupos de la mesa.`,botones:[{t:'Ver tablero',k:'verEv'}]}))}}
  // 4) recordatorios de tareas (TAR-01) y atrasos (TAR-02)
  for(const t of ts){if(t.estado==='hecho')continue;const c=t.comite;
   if(t.estado==='pendiente'){const t1=waAt(addDays(t.vence,-1),'08:00',tz);if(enVentana(+t1))waDelegados(e,c).forEach((d,i)=>add(Object.assign({},base,d,{clave:'tar01|'+t.id+'|'+t.vence+'|'+i,codigo:'TAR-01',cuando:t1,tareaId:t.id,texto:`Hola, ${waFirst(d.paraNombre)}. Te recuerdo que mañana vence la tarea «${t.titulo}» del comité ${c} para «${ev}». Cuando esté lista, toca Listo.`})))}
   if(t.vence<hoy){const del=nombres(encargados(e,c))||'el delegado';const a1=waAt(addDays(t.vence,1),'08:00',tz),a2=waAt(addDays(t.vence,2),'08:00',tz);const co=waCoord(e,c);
    if(co&&enVentana(+a1))add(Object.assign({},base,co,{clave:'tar02|'+t.id+'|'+t.vence,codigo:'TAR-02',cuando:a1,tareaId:t.id,texto:`Hola, ${waFirst(co.paraNombre)}. «${t.titulo}» de ${c} venció ayer (${fdate(t.vence)}) y ${del} no la ha marcado. ¿Le escribes o reasignamos?`}));
    const cp=waCapEv(e);if(cp&&enVentana(+a2))add(Object.assign({},base,cp,{clave:'tar02c|'+t.id+'|'+t.vence,codigo:'TAR-02',cuando:a2,tareaId:t.id,texto:`Hola, ${waFirst(cp.paraNombre)}. La tarea «${t.titulo}» del comité ${c} para «${ev}» lleva 2 días vencida. Delegado a cargo: ${del}${co?'; coordinador: '+co.paraNombre:''}. Puedes reasignarla o escribirle.`,botones:[{t:'Ver tablero',k:'verEv'}]}))}}
  // 5) Sala del evento: resumen diario a las 7 a. m.
  const t7=waAt(hoy,WA.horaCap,tz);
  if(['PLANEACIÓN','PRODUCCIÓN','VENTA','DÍA'].includes(estadoEv(e).k)&&e.fecha>=hoy&&tNow>=+t7)add(Object.assign({},base,{para:'sala:'+e.id,paraNombre:'Sala · '+ev,rol:'sala',clave:'sal01|'+e.id+'|'+hoy,codigo:'SAL-01',cuando:t7,diaEvento:e.fecha===hoy,texto:`Buenos días, equipo de «${ev}» (${e.fecha===hoy?'¡es hoy!':'faltan '+pl(diff(e.fecha,hoy),'día','días')}).\n${waSemTxt(e,hoy)}`}));
  // 6) día del evento: minuto a minuto
  const v1=waAt(addDays(e.fecha,-1),'18:00',tz);const bl=waBloques(e);
  if(enVentana(+v1)){const vistos=new Set();for(const c of comitesEv(e))for(const d of waDelegados(e,c)){if(vistos.has(d.para))continue;vistos.add(d.para);add(Object.assign({},base,d,{clave:'dia01v|'+e.id+'|'+d.para,codigo:'DIA-01',cuando:v1,texto:`Hola, ${waFirst(d.paraNombre)}. Mañana es «${ev}». Este es el minuto a minuto del evento:\n${bl.map(b=>'• '+h12(b.h)+' '+b.n).join('\n')}\nTu hora de llegada (${c}): ${h12(waMas(bl[0].h,-60))}. Si tienes una duda, escríbeme por aquí.`}))}}
  for(const b of bl){const tb=new Date(+waAt(e.fecha,b.h,tz)-10*6e4);if(!enVentana(+tb))continue;for(const c of ['Protocolo','Audiovisuales'])if(comitesEv(e).includes(c))waDelegados(e,c).forEach(d=>add(Object.assign({},base,d,{clave:'dia01|'+e.id+'|'+b.h+'|'+d.para,codigo:'DIA-01',cuando:tb,diaEvento:true,urgente:true,texto:`En 10 minutos: ${b.n} (${h12(b.h)}). ${(c==='Audiovisuales'?b.av:b.pr)||'Todo según el guion.'}\nSi algo falla, escribe *ayuda*.`})))}
  // 7) cierre: encuesta e informe (día +1)
  const c1=waAt(addDays(e.fecha,1),'10:00',tz),c2=waAt(addDays(e.fecha,1),'11:00',tz);
  if(enVentana(+c1)){if(or)add(Object.assign({},base,or,{clave:'cie01|'+e.id,codigo:'CIE-01',cuando:c1,texto:`Gracias, ${waFirst(or.paraNombre)}, por acompañarnos en «${ev}». ¿Cómo te atendimos?`}));const n=S.registros.filter(r=>r.eventoId===e.id).length;if(n)add(Object.assign({},base,{para:'asis:'+e.id,paraNombre:'Asistentes · '+ev,rol:'asistentes',n,clave:'cie01a|'+e.id,codigo:'CIE-01',cuando:c1,texto:`Gracias por venir a «${ev}». Califica el evento con un toque.`}))}
  if(enVentana(+c2)){const regs=S.registros.filter(r=>r.eventoId===e.id);const v=regs.reduce((a,r)=>a+(r.personas||1),0),l=regs.filter(r=>r.checkin).reduce((a,r)=>a+(r.personas||1),0);const tv=ts.filter(t=>t.vence<=e.fecha);const okT=tv.filter(t=>t.estado==='hecho'&&!isTarde(t)).length;
   const txt=`Informe de «${ev}»: ${l} asistentes${e.meta?' de una meta de '+e.meta:''} (${v} con entrada), recaudo ${e.moneda?monE(regs.reduce((a,r)=>a+(r.total||0),0),e.moneda):money(regs.reduce((a,r)=>a+(r.total||0),0))}, tareas a tiempo ${tv.length?Math.round(okT/tv.length*100):0}%. Lo vemos en la reunión de mesa.`;
   const cp=waCapEv(e);if(cp)add(Object.assign({},base,cp,{clave:'cie02|'+e.id,codigo:'CIE-02',cuando:c2,texto:`Hola, ${waFirst(cp.paraNombre)}. ${txt}`}));const ca=capitan(e.mesaId);if(ca&&ca.id!==cp?.para)add(Object.assign({},base,waP(ca,'capitán',''),{clave:'cie02m|'+e.id,codigo:'CIE-02',cuando:c2,texto:`Hola, ${waFirst(ca.nombre)}. ${txt}`}))}
 }
 // 8) semáforo diario al capitán de mesa (CAP-01, 7 a. m.) con su próximo evento
 for(const ms of S.mesas){if(!real(ms.id))continue;const tz=waTz(ms);const hoy=waYmd(now,tz);const t7=waAt(hoy,WA.horaCap,tz);if(tNow<+t7)continue;
  const nx=S.eventos.filter(e=>e.mesaId===ms.id&&aprobadoEv(e)&&e.estado!=='CANCELADO'&&e.fecha>=hoy&&e.fecha<=addDays(hoy,30)).sort((a,b)=>a.fecha<b.fecha?-1:1)[0];const ca=capitan(ms.id);if(!nx||!ca)continue;
  const rev=S.tareas.filter(t=>t.eventoId===nx.id&&t.estado==='revision').length;const v=S.registros.filter(r=>r.eventoId===nx.id).reduce((a,r)=>a+(r.personas||1),0);
  add({eventoId:nx.id,mesaId:ms.id,...waP(ca,'capitán',''),clave:'cap01|'+ms.id+'|'+hoy,codigo:'CAP-01',cuando:t7,texto:`Buenos días, ${waFirst(ca.nombre)}. Este es el semáforo de hoy para «${nx.nombre}» (${waDiaTxt(nx.fecha)}):\n${waSemTxt(nx,hoy)}${rev?`\nPor aprobar: ${pl(rev,'tarea','tareas')}.`:''}${+nx.meta?`\nVentas: ${v} de ${nx.meta}.`:''}\nEscribe *menú* para ver el detalle o toca un botón.`,botones:[rev?{t:`Aprobar listas (${rev})`,k:'capAprobar'}:null,{t:'Ver tablero',k:'verEv'}].filter(Boolean)})}
 // 9) ventanilla única: un solo mensaje al día al orador con todos los pedidos en cola (9 a. m.)
 out.push(...waLotes(now,false));
 return out}
const waMas=(hm,min)=>{const [H,M]=String(hm||'18:00').split(':').map(Number);const t=Math.max(0,H*60+M+min);return pad(Math.floor(t/60)%24)+':'+pad(t%60)};
function waBloques(e){const ini=e.horaInicio||'18:00';const ap=e.horaApertura||waMas(ini,-30);
 return [{h:ap,n:'Registro y apertura de puertas',pr:'Equipo de registro en la puerta con el escáner.',av:'Música de ambiente y pantalla con el flyer.'},{h:ini,n:'Bienvenida del maestro de ceremonias',pr:'Maestro de ceremonias a tarima.',av:'Micrófono 1 listo y video de entrada.'},{h:waMas(ini,15),n:'Intervención del orador',pr:'Presenta al orador con su biografía corta.',av:'Diapositivas del orador en pantalla y canción de entrada.'},{h:waMas(ini,120),n:'Cierre y foto de grupo',pr:'Agradecimientos y anuncio del próximo evento.',av:'Fotos y video del cierre.'}]}
function waSemTxt(e,hoy){const sem=comitesEv(e).map(c=>[c,semaforo(e,c)]);const r=sem.filter(([,s])=>s.k==='r').map(([c])=>c),a=sem.filter(([,s])=>s.k==='a').map(([c])=>c),v=sem.filter(([,s])=>s.k==='v').length;
 const hoyT=S.tareas.filter(t=>t.eventoId===e.id&&t.estado==='pendiente'&&t.vence===hoy).map(t=>t.titulo);const fv=faltaVenta(e);
 return `🟢 ${v} al día${a.length?` · 🟡 ${a.length} atención (${a.join(', ')})`:''}${r.length?` · 🔴 ${r.length} atrasado${r.length>1?'s':''} (${r.join(', ')})`:''}.${hoyT.length?`\nVence hoy: ${hoyT.slice(0,3).join('; ')}.`:''}${fv.length?`\nPara salir a la venta falta: ${fv.join(' y ')}.`:''}`}

// ---------- ventanilla única del orador ----------
function waLotes(now,forzar,soloEv){const out=[];const porEv={};for(const p of S.pedidosOrador)if(p.estado==='en cola'&&(!soloEv||p.eventoId===soloEv))(porEv[p.eventoId]=porEv[p.eventoId]||[]).push(p);
 for(const [eid,ps] of Object.entries(porEv)){const e=S.eventos.find(x=>x.id===eid);if(!e)continue;const or=waOradorDe(e);if(!or)continue;const tz=waTzEv(e);const hoy=waYmd(now,tz);const t9=waAt(hoy,WA.horaVentanilla,tz);
  if(waLoteHoy(e,hoy))continue;if(!forzar&&+now<+t9)continue;
  const lote='ora07|'+e.id+'|'+hoy;const lista=ps.map((p,i)=>`${i+1}) ${WA_ITEMS[p.item]?.[0]||p.item}${p.nota?' ('+p.nota+')':''} · ${p.comite}`).join('\n');
  out.push(waMsg(Object.assign({eventoId:e.id,mesaId:e.mesaId},or,{clave:lote,codigo:'ORA-07',cuando:forzar?now:t9,loteIds:ps.map(p=>p.id),texto:`Hola, ${waFirst(or.paraNombre)}. Para «${e.nombre}» los comités necesitan:\n${lista}\nRespóndeme por aquí con todo junto; yo se lo entrego a cada comité. Lo que ya enviaste no te lo vuelvo a pedir.`})))}
 return out}
const waLoteHoy=(e,hoy)=>S.mensajes.some(m=>m.codigo==='ORA-07'&&m.eventoId===e.id&&waYmd(m.cuando,waTzEv(e))===hoy);
const waRecibido=(eid,item)=>S.pedidosOrador.find(p=>p.eventoId===eid&&p.item===item&&p.estado==='recibido');
function waPedir(e,item,comite,por,nota){const r=waRecibido(e.id,item);if(r)return{k:'ya',p:r};const c=S.pedidosOrador.find(p=>p.eventoId===e.id&&p.item===item&&p.estado!=='recibido');if(c)return{k:'cola',p:c};
 const p={id:(isDemo(e.mesaId)?'demo-':'')+'pd'+uid(),eventoId:e.id,mesaId:e.mesaId,comite,item,nota:nota||'',porId:por?.id||'',porNombre:por?.nombre||comite,estado:'en cola',creado:waNow().toISOString()};waSet('pedidosOrador',p);mix();return{k:'nuevo',p}}

// ---------- despachador: aplica reglas a lo programado ----------
// whatsapp-real: con Supabase conectado, los mensajes reales los despacha solo el servidor (wa-cron / wa-webhook); el navegador sigue simulando las mesas de ejemplo
function waDespachar(now){const pend=S.mensajes.filter(m=>m.dir==='out'&&m.estado==='programado'&&+new Date(m.cuando)<=+now&&!(S.despachoServidor&&!isDemo(m.id))).sort((a,b)=>a.cuando<b.cuando?-1:a.cuando>b.cuando?1:a.id<b.id?-1:1);const extra={};let n=0;
 for(const m of pend){const r=waReglas(m,now,extra);
  if(r.ok){waPatch('mensajes',m,{estado:'enviado',enviado:now.toISOString(),costoEstimado:r.costo,ventana:r.ventana,retenido:m.retenido||null});n++;waAlEnviar(m)}
  else{const ch={cuando:r.hasta.toISOString(),retenido:r.motivo};if(m.cuando!==ch.cuando||m.retenido!==ch.retenido){waPatch('mensajes',m,ch);n++}}}
 return n}
// efecto en la plataforma cuando sale un mensaje
function waAlEnviar(m){const e=S.eventos.find(x=>x.id===m.eventoId);if(!e)return;
 if(m.codigo==='ORA-01'&&!e.oraInvitado&&(isDemo(e.id)||S.db))upd('eventos',e.id,{oraInvitado:m.enviado,oradorEstado:'invitado',oraInvPor:'Asistente de WhatsApp'});
 if(m.codigo==='ORA-07')for(const id of m.loteIds||[]){const p=S.pedidosOrador.find(x=>x.id===id);if(p&&p.estado==='en cola')waPatch('pedidosOrador',p,{estado:'enviado',lote:m.id,enviado:m.enviado})}}

// ---------- sincronía: generar + guardar + despachar (idempotente) ----------
function waSync(){if(!S.loaded||S.waBusy)return 0;S.waBusy=1;let n=0;try{const now=waNow();n+=waGuardar(waGenerar(now));n+=waDespachar(now);if(n)mix()}catch(err){console.warn('wa',err)}S.waBusy=0;return n}

// ---------- respuestas: botones y texto libre ----------
function waEntrada(m0,texto,extra){const now=waNow();const m=waMsg(Object.assign({eventoId:m0.eventoId,mesaId:m0.mesaId,para:m0.para,paraNombre:m0.paraNombre,rol:m0.rol,comite:m0.comite,telefono:m0.telefono||''},extra||{},{id:(isDemo(m0.mesaId)?'demo-':'')+'in'+uid(),clave:'in',dir:'in',codigo:'',cat:'',estado:'leído',texto,botones:[],cuando:now,enviado:now.toISOString()}));waSet('mensajes',m);mix();return m}
function waResponder(m0,texto,botones,extra){const now=waNow();const m=waMsg(Object.assign({eventoId:m0.eventoId,mesaId:m0.mesaId,para:m0.para,paraNombre:m0.paraNombre,rol:m0.rol,comite:m0.comite,telefono:m0.telefono||''},extra||{},{id:(isDemo(m0.mesaId)?'demo-':'')+'re'+uid(),clave:'re',codigo:'LIBRE',cat:'servicio',estado:'enviado',texto,botones:botones||[],cuando:now,enviado:now.toISOString(),costoEstimado:0,ventana:true}));waSet('mensajes',m);mix();return m}
// mensaje nuevo iniciado por el asistente hacia otra persona (pasa por las reglas)
function waNuevo(o){const m=waMsg(Object.assign({cuando:waNow()},o));if(S.mensajes.some(x=>x.id===m.id))return null;waSet('mensajes',m);mix();waDespachar(waNow());mix();return m}
const waEv=m=>S.eventos.find(x=>x.id===m.eventoId);
const waPersona=m=>S.personas.find(p=>p.id===m.para);
function waTareasDe(pid,mid){const p=S.personas.find(x=>x.id===pid);if(!p)return[];const hoy=waYmd(waNow(),waTz(S.mesas.find(m=>m.id===p.mesaId)));
 return S.tareas.filter(t=>t.mesaId===p.mesaId&&t.estado==='pendiente'&&(!mid||t.eventoId===mid)).filter(t=>{const e=S.eventos.find(x=>x.id===t.eventoId);return e&&aprobadoEv(e)&&e.estado!=='CANCELADO'&&e.fecha>=hoy&&encargados(e,t.comite).some(x=>x.id===pid)}).sort((a,b)=>a.vence<b.vence?-1:1)}
const waFaltaTxt=(pid)=>{const ts=waTareasDe(pid);if(!ts.length)return 'No tienes tareas pendientes. ¡Vas al día!';return `Tienes ${pl(ts.length,'tarea pendiente','tareas pendientes')}:\n`+ts.slice(0,3).map(t=>`• ${t.titulo} (${t.comite}) · vence ${fdate(t.vence)}${t.vence<today()?' · VENCIDA':''}`).join('\n')+(ts.length>3?`\n…y ${ts.length-3} más en «Mi día».`:'')};
function waHumano(m0,quien,texto,comite){const e=waEv(m0);if(!e)return null;let co=waCoord(e,comite||m0.comite||'Oradores');if(!co||co.para===m0.para)co=waCapEv(e);if(!co||co.para===m0.para)return null;
 waNuevo(Object.assign({eventoId:e.id,mesaId:e.mesaId},co,{clave:'hum|'+uid(),codigo:'HUM-01',texto:`Hola, ${waFirst(co.paraNombre)}. ${quien} pidió hablar con una persona sobre «${e.nombre}»: «${texto}». ¿Le escribes?`}));return co}
async function waConfirmaOrador(e,quien){if(oradorOK(e))return false;const q={por:quien+' (WhatsApp)',cuando:waNow().toISOString()};const ch={oradorEstado:'confirmado'};if(!e.oraInvitado)ch.oraInvitado=q.cuando;if(e.cambioOrador)ch.cambioOrador=Object.assign({},e.cambioOrador,{resuelto:q.cuando});await upd('eventos',e.id,ch);await confirmarOrador(Object.assign({},e,ch),q);return true}
async function waListo(m0,tk){const e=S.eventos.find(x=>x.id===tk.eventoId);if(tk.estado!=='pendiente')return `«${tk.titulo}» ya estaba ${tk.estado==='hecho'?'aprobada':'marcada como lista'}.`;
 if(flyBloq(tk,'revision'))return `Todavía no hay orador confirmado: «${tk.titulo}» se marca cuando confirme. Te aviso.`;
 await upd('tareas',tk.id,{estado:'revision',cambio:waNow().toISOString(),por:m0.paraNombre+' (WhatsApp)'});syncOrador(tk,'revision',m0.paraNombre);
 const cp=e&&capEv(e);return `¡Bien, ${waFirst(m0.paraNombre)}! Marqué «${tk.titulo}» como lista. ${cp?waFirst(cp.nombre)+' la aprueba en la plataforma.':'El capitán la aprueba en la plataforma.'}`}

// acciones de botones: cada una hace el cambio real en la plataforma
async function waAccion(m,b){const e=waEv(m);const k=b.k;const now=waNow().toISOString();let r=null,bts=null;
 const reqEv=()=>{if(!e)throw new Error('sin evento');if(!puede(e))throw new Error('sin permiso')};
 switch(k){
  case 'oraSi':{reqEv();if(e.oradorEstado==='rechazo'||waNorm(e.orador)!==waNorm(m.paraNombre)){r='Gracias. Este cupo ya cambió; el comité de Oradores te escribe si te necesita.';break}const ok=await waConfirmaOrador(e,m.paraNombre);r=ok?`¡Gracias, ${waFirst(m.paraNombre)}! Tu participación en «${e.nombre}» quedó confirmada. En un momento te llega lo que necesitamos y el contacto de tu encargado.`:'Tu participación ya estaba confirmada. ¡Gracias!';break}
  case 'oraNo':{reqEv();if(waNorm(e.orador)!==waNorm(m.paraNombre)){r='Entendido, gracias por avisar.';break}const sup=e.oradorSuplente;await cambioOrador(e,'Respondió «No puedo» por WhatsApp','Asistente de WhatsApp');r=`Entendido, ${waFirst(m.paraNombre)}. Gracias por avisar a tiempo. Le aviso al comité de Oradores${sup?' y al suplente':''}.`;break}
  case 'humano':{const co=waHumano(m,m.paraNombre,b.t,m.rol==='orador'?'Atención al orador':m.comite);r=co?`Listo. ${waFirst(co.paraNombre)} te escribe pronto.`:'Listo. Una persona de la mesa te escribe pronto.';break}
  case 'oraMat':{reqEv();await upd('eventos',e.id,{oraMaterialPrometido:now});r='¡Perfecto! Envíalo por aquí cuando lo tengas: foto, título y diapositivas. Yo se lo paso a cada comité.';break}
  case 'oraTiempo':{waHumano(m,m.paraNombre,'Necesita más tiempo para el material','Oradores');r='Sin problema. Le aviso al comité de Oradores para acordar una fecha nueva.';break}
  case 'oraCamino':case 'oraLlego':{reqEv();await upd('eventos',e.id,{oraLlegada:{estado:k==='oraLlego'?'llegó':'en camino',cuando:now}});const enc=waDelegados(e,'Atención al orador')[0];
   if(enc)waNuevo(Object.assign({eventoId:e.id,mesaId:e.mesaId},enc,{clave:'ora04x|'+e.id+'|'+k,codigo:'ORA-04',diaEvento:true,urgente:true,texto:`Hola, ${waFirst(enc.paraNombre)}. Aviso del asistente: ${m.paraNombre} ${k==='oraLlego'?'ya llegó a '+(e.lugar||'el lugar')+'. Sal a recibirlo y acompáñalo hasta su lugar':'va en camino'}.`,botones:[{t:'Recibido',k:'ok'}]}));
   r=k==='oraLlego'?'¡Te damos la bienvenida! Tu encargado ya sabe que llegaste.':'Gracias. Tu encargado ya sabe que vas en camino.';break}
  case 'venTodo':{reqEv();const ps=S.pedidosOrador.filter(p=>p.lote===m.id&&p.estado!=='recibido');for(const p of ps)waPatch('pedidosOrador',p,{estado:'recibido',recibido:now});mix();
   const porC={};ps.forEach(p=>(porC[p.comite]=porC[p.comite]||[]).push(WA_ITEMS[p.item]?.[0]||p.item));
   for(const [c,its] of Object.entries(porC)){const d=waDelegados(e,c)[0];if(d)waNuevo(Object.assign({eventoId:e.id,mesaId:e.mesaId},d,{clave:'ora08|'+m.id+'|'+c,codigo:'ORA-08',texto:`Hola, ${waFirst(d.paraNombre)}. ${m.paraNombre} envió lo que pidió ${c}: ${its.join(', ')}. Ya está en la plataforma.`}))}
   r=ps.length?`¡Gracias! Recibí ${pl(ps.length,'cosa','cosas')} y se las entregué a ${Object.keys(porC).join(', ')}.`:'Gracias. No había nada pendiente.';break}
  case 'flyOk':{reqEv();if(!oradorOK(e)){r='Aún no hay orador confirmado: el flyer no se aprueba sin él.';break}if(flyerOK(e)){r='El flyer ya estaba aprobado.';break}
   const ch=flyChecks(e).filter(c=>c[0]==='v');if(ch.length){r='Antes de aprobar falta: '+ch.map(c=>c[1]).join('; ')+'. Ábrelo en la plataforma.';break}
   await A.flyAprobar({dataset:{id:e.id}});const e2=S.eventos.find(x=>x.id===e.id);r=flyerOK(e2)?`Flyer aprobado. ${publicable(e2)?'«'+e2.nombre+'» ya está en la Cartelera y sale el link de compra.':'Sale a la venta cuando se cumpla lo demás.'}`:'No se pudo aprobar: revísalo en la plataforma.';break}
  case 'flyCambio':{r='Anotado. Abre el flyer en la plataforma y escribe el cambio de texto; el motor lo rehace solo.';bts=[{t:'Abrir el flyer',k:'irFlyer'}];break}
  case 'irFlyer':{if(e)A.flyIr({dataset:{id:e.id}});return}
  case 'tarListo':{const tk=S.tareas.find(t=>t.id===(b.arg||m.tareaId));if(!tk){r='No encontré esa tarea.';break}if(!puede(e||S.eventos.find(x=>x.id===tk.eventoId)))throw new Error('sin permiso');r=await waListo(m,tk);break}
  case 'faltan':{r=waFaltaTxt(m.para);break}
  case 'noPuedo':case 'reasignar':{reqEv();const c=m.comite;const del=k==='noPuedo'?m.paraNombre:(nombres(encargados(e,c))||'el delegado');const co=k==='noPuedo'?waCoord(e,c):{para:m.para,paraNombre:m.paraNombre,rol:m.rol,comite:c,telefono:m.telefono};
   const ints=integrantes(e.mesaId,c).filter(p=>p.id!==(k==='noPuedo'?m.para:'')&&!delsEv(e,c).some(x=>x.id===p.id)).slice(0,3);
   const bt=ints.map(p=>({t:p.nombre,k:'reemp',arg:p.id}));
   if(!co||co.para===m.para&&k==='noPuedo'){r='Le aviso al capitán del evento para que elija reemplazo.';waHumano(m,m.paraNombre,'No puede esta semana con '+c,c);break}
   if(k==='noPuedo'){waNuevo(Object.assign({eventoId:e.id,mesaId:e.mesaId},co,{clave:'tar03|'+e.id+'|'+c+'|'+uid(),codigo:'TAR-03',comite:c,texto:`Hola, ${waFirst(co.paraNombre)}. ${del} no puede esta semana con ${c} en «${e.nombre}». ¿Quién lo reemplaza?${bt.length?'':' No hay más integrantes: agrégalos en la plataforma.'}`,botones:bt}));r=`Sin problema, ${waFirst(m.paraNombre)}. Le pedí a ${waFirst(co.paraNombre)} que elija reemplazo esta semana.`}
   else{r=bt.length?`¿A quién le pasamos las tareas de ${c} en «${e.nombre}»?`:'No hay más integrantes en el comité: agrégalos en la plataforma.';bts=bt}break}
  case 'reemp':{reqEv();const p=S.personas.find(x=>x.id===b.arg);if(!p){r='No encontré a esa persona.';break}const c=m.comite||p.comite;await upd('eventos',e.id,{delegados:Object.assign({},e.delegados||{},{[c]:[p.id]})});
   const n=S.tareas.filter(t=>t.eventoId===e.id&&t.comite===c&&t.estado!=='hecho').length;
   waNuevo(Object.assign({eventoId:e.id,mesaId:e.mesaId},waP(p,'delegado',c),{clave:'reemp|'+e.id+'|'+c+'|'+p.id,codigo:'LAN-01',texto:`Hola, ${waFirst(p.nombre)}. Esta semana eres el delegado de ${c} en «${e.nombre}» (${waDiaTxt(e.fecha)}). Tienes ${pl(n,'tarea','tareas')} pendientes. Toca «¿Qué me falta?» para verlas.`}));
   r=`Listo: ${p.nombre} es el delegado de ${c} esta semana. Ya le escribí.`;break}
  case 'finOk':case 'finNo':{reqEv();const p=waPersona(m);const no=noAprueba(e,p);if(e.estado!=='BORRADOR'||!e.envioFinanzas){r='Este presupuesto ya no está pendiente.';break}if(no){r=no;break}
   if(k==='finOk'){await aprobarEv(e,{por:p.nombre,porId:p.id,rol:'Finanzas',cuando:now});r=`Aprobado. «${e.nombre}» pasó a Planeación: se crearon las tareas y aviso a los delegados y al capitán del evento.`}
   else{await upd('eventos',e.id,{envioFinanzas:null,devuelto:{por:p.nombre,porId:p.id,rol:'Finanzas',cuando:now,nota:'Devuelto por WhatsApp: revisar el presupuesto'}});r='Devuelto al capitán. Si quieres, escríbeme qué hay que corregir y se lo paso.'}break}
  case 'capAprobar':{reqEv();const ts=S.tareas.filter(t=>t.eventoId===e.id&&t.estado==='revision');for(const t of ts){if(flyBloq(t,'hecho'))continue;await upd('tareas',t.id,{estado:'hecho',cambio:now,por:m.paraNombre+' (WhatsApp)'});syncOrador(t,'hecho',m.paraNombre)}r=ts.length?`Aprobé ${pl(ts.length,'tarea','tareas')}: ${ts.map(t=>t.titulo).slice(0,3).join('; ')}${ts.length>3?'…':''}.`:'No había tareas por aprobar.';break}
  case 'verEv':{if(e)A.irEvento({dataset:{id:e.id}});return}
  case 'verInf':{if(e)A.verInforme({dataset:{id:e.id}});return}
  case 'enc':{waPatch('mensajes',m,{calificacion:b.t});r='¡Gracias por calificar!';break}
  case 'baja':{r='Listo, no te enviaré más avisos. Escribe «Hola» si quieres volver.';break}
  default:r=null}
 return {r,bts}}

// intención del texto libre (solo del dominio del evento).
// PRODUCCIÓN: aquí entra Claude (modelo rápido, instrucciones en caché) con herramientas cerradas: tareasDe(persona),
// marcarListo(tarea), pedirAlOrador(item), escalar(coordinador). Lo que no sea del evento se deriva a una persona.
// Este clasificador por palabras clave es solo del prototipo.
const WA_STOP=new Set(['esta','listo','lista','quedo','hecho','hecha','termine','ya','el','la','los','las','de','del','que','con','para','por','una','uno','todo','todos','esta','estan','tengo','sube','subi','subido']);
function waIntencion(txt){const n=waNorm(txt);
 if(/\b(telefono|celular|numero|whatsapp|correo|email|cedula|direccion de su casa|donde vive)\b/.test(n))return{k:'datos'};
 if(/\b(que me falta|que tengo|mis tareas|pendientes?)\b/.test(n))return{k:'faltan'};
 if(/\b(no puedo|no alcanzo|quien me ayuda|no voy a poder|me toca cancelar)\b/.test(n))return{k:'noPuedo'};
 if(/\b(como vamos|como va|semaforo|que falta)\b/.test(n))return{k:'comoVamos'};
 if(/\b(a que hora llega|cuando llega|itinerario|llegada del orador|hora del orador)\b/.test(n))return{k:'itinerario'};
 const item=/\b(presentacion|diapositiva|diapositivas|slides|ppt)\b/.test(n)?'diapositivas':/\bfoto\b/.test(n)&&/\borador\b/.test(n)?'foto':/\b(cancion|musica de entrada)\b/.test(n)?'cancion':/\b(vuelo|aterriza|aeropuerto)\b/.test(n)?'vuelo':/\b(titulo|tema de la charla)\b/.test(n)?'titulo':/\b(biografia|bio|hoja de vida)\b/.test(n)?'bio':/\b(tarima|rider|requerimientos|sonido que necesita)\b/.test(n)?'montaje':'';
 if(item&&/\b(necesito|necesitamos|pide|pidele|pedir|mandame|enviame|falta|me pasas|tienes)\b/.test(n))return{k:'pedido',item};
 if(/\b(listo|lista|ya esta|ya quedo|hecho|hecha|termine|terminamos|ya lo hice|ya subi|confirmado|reservado)\b/.test(n))return{k:'listo',words:n.split(' ').filter(w=>w.length>=4&&!WA_STOP.has(w))};
 if(/^(si|claro|confirmo|alla estare|cuenten conmigo|acepto|con gusto)\b/.test(n))return{k:'si'};
 if(/\b(llegue|ya estoy aqui|ya estoy en)\b/.test(n))return{k:'llegue'};
 if(/\b(en camino|voy saliendo|ya salgo|salgo ya)\b/.test(n))return{k:'camino'};
 if(/\b(te envio|te mando|aqui va|adjunto|ahi te va)\b/.test(n))return{k:'envio'};
 if(/^(hola|buenas|buenos dias|buenas tardes|buenas noches|menu|ayuda)\b/.test(n))return{k:'saludo'};
 if(/^(gracias|ok|okay|vale|perfecto|listo gracias)\b/.test(n))return{k:'gracias'};
 return{k:'fuera'}}
async function waTexto(conv,texto){const ult=S.mensajes.filter(m=>m.conv===conv&&m.dir==='out'&&m.eventoId).sort((a,b)=>a.cuando<b.cuando?1:-1)[0]||S.mensajes.filter(m=>m.conv===conv).sort((a,b)=>a.cuando<b.cuando?1:-1)[0];if(!ult)return;
 const m0=ult;waEntrada(m0,texto);const i=waIntencion(texto);const e=waEv(m0);let r=null,bts=null;const pid=m0.para;
 try{
 if(m0.rol==='orador'){
  if(i.k==='si'){const res=await waAccion(m0,{k:'oraSi',t:texto});r=res.r}
  else if(i.k==='noPuedo'){const res=await waAccion(m0,{k:'oraNo',t:texto});r=res.r}
  else if(i.k==='llegue'||i.k==='camino'){const res=await waAccion(m0,{k:i.k==='llegue'?'oraLlego':'oraCamino',t:texto});r=res.r}
  else if(i.k==='envio'){const lote=S.mensajes.filter(m=>m.conv===conv&&m.codigo==='ORA-07').sort((a,b)=>a.cuando<b.cuando?1:-1)[0];if(lote){const res=await waAccion(lote,{k:'venTodo',t:texto});r=res.r}else r='¡Gracias! Lo guardo y se lo paso al comité que corresponda.'}
  else if(i.k==='datos')r='Por privacidad no comparto datos de otras personas. Tu encargado de Atención al orador te escribe directo.';
  else if(i.k==='gracias'||i.k==='saludo')r=`Con gusto, ${waFirst(m0.paraNombre)}. Si necesitas algo del evento, escríbeme aquí.`;
  else{waHumano(m0,m0.paraNombre,texto,'Atención al orador');r='Gracias. Le paso tu mensaje a tu encargado de Atención al orador para que te responda.'}}
 else if(/^(lista|sala|asis):/.test(conv))r=null;
 else if(i.k==='faltan')r=waFaltaTxt(pid);
 else if(i.k==='listo'){const ts=waTareasDe(pid);const sc=ts.map(t=>({t,s:i.words.filter(w=>waNorm(t.titulo).includes(w)).length}));const mx=Math.max(0,...sc.map(x=>x.s));let cand=mx?sc.filter(x=>x.s===mx).map(x=>x.t):ts;const enCtx=cand.filter(t=>t.eventoId===m0.eventoId);if(enCtx.length)cand=enCtx;
  const evN=t=>S.eventos.find(x=>x.id===t.eventoId)?.nombre||'';
  if(cand.length===1)r=await waListo(m0,cand[0]);else if(cand.length){r='¿Cuál dejaste lista?';bts=cand.slice(0,3).map(t=>({t:(t.titulo+' · '+evN(t)).slice(0,40),k:'tarListo',arg:t.id}))}else r='No tienes tareas pendientes. ¡Vas al día!'}
 else if(i.k==='noPuedo'){const res=await waAccion(m0,{k:'noPuedo',t:texto});r=res.r}
 else if(i.k==='comoVamos')r=e?`«${e.nombre}»: ${waSemTxt(e,waYmd(waNow(),waTzEv(e)))}`:'No tengo un evento activo para ti.';
 else if(i.k==='itinerario'){if(!e)r='No tengo un evento activo para ti.';else{const ll=e.oraLlegada;r=ll?`${e.orador} ${ll.estado==='llegó'?'ya llegó':'va en camino'} (${waHM(ll.cuando,waTzEv(e))}).`:`${e.orador||'El orador'} llega a ${S.mesas.find(x=>x.id===e.mesaId)?.ciudad||'la ciudad'} el ${waDiaTxt(addDays(e.fecha,e.visita?-1:0))}. Prueba de sonido: ${h12(e.horaApertura)||'1 hora antes'}. Inicio: ${waHoraEv(e)}.`}}
 else if(i.k==='pedido'){if(!e||!e.orador)r='Este evento aún no tiene orador.';else{const p=waPersona(m0);const res=waPedir(e,i.item,m0.comite||p?.comite||'Atención al orador',p);const nm=WA_ITEMS[i.item][0];
  r=res.k==='ya'?`Ya lo tenemos: ${nm} llegó ${hace(res.p.recibido)}. En producción te reenvío el archivo aquí mismo; no se le vuelve a pedir al orador.`:res.k==='cola'?`${nm} ya está en la lista para ${waFirst(e.orador)}. Sale en el mensaje del día (9 a. m.).`:`Anotado: ${nm}. Al orador no se le escribe directo: lo junto con los demás pedidos y le llega en un solo mensaje mañana a las 9 a. m. (o hoy si aún no ha salido el del día). Te reenvío lo que mande.`}}
 else if(i.k==='datos')r='Por privacidad no comparto teléfonos ni datos personales. Al orador se le escribe solo por el asistente: dime qué necesitas y lo pido en el mensaje del día.';
 else if(i.k==='saludo')r=`Hola, ${waFirst(m0.paraNombre)}. Puedo decirte qué te falta, marcar una tarea como lista, pedirle algo al orador o avisar si no puedes esta semana.`;
 else if(i.k==='gracias')r='¡Con gusto!';
 else{const co=waHumano(m0,m0.paraNombre,texto,m0.comite);r=`Solo te ayudo con las tareas del evento. Le paso tu mensaje a ${co?waFirst(co.paraNombre):'tu coordinador'} para que te responda.`}
 }catch(err){r='No pude hacerlo desde aquí. Ábrelo en la plataforma.'}
 if(r)waResponder(m0,r,bts)}

// ---------- vistas ----------
function waRuta(){const h=decodeURIComponent(location.hash.slice(1));if(h==='asistente-publico')return{k:'pub'};if(h==='asistente')return{k:'in'};if(h.startsWith('asistente/c/'))return{k:'chat',v:h.slice(12)};if(h.startsWith('asistente/ev/'))return{k:'in',ev:h.slice(13)};return null}
const waScope=()=>enMesa()?S.portal:(S.waMesa||'');
const waVisible=m=>{const sc=waScope();return !sc||m.mesaId===sc};
function waConvs(){const map={};for(const m of S.mensajes){if(!waVisible(m))continue;if(S.waEv&&m.eventoId!==S.waEv)continue;const c=map[m.conv]=map[m.conv]||{conv:m.conv,ms:[],nombre:m.paraNombre,rol:m.rol,comite:m.comite,mesaId:m.mesaId};c.ms.push(m);if(m.dir==='out'&&m.rol)c.rol=m.rol}
 return Object.values(map).map(c=>{c.ms.sort((a,b)=>a.cuando<b.cuando?-1:a.cuando>b.cuando?1:0);const vis=c.ms.filter(m=>m.estado!=='programado');c.last=vis[vis.length-1]||c.ms[c.ms.length-1];c.noLeidos=c.ms.filter(m=>m.dir==='out'&&m.estado==='enviado').length;c.prog=c.ms.filter(m=>m.estado==='programado').length;c.pend=c.ms.filter(m=>m.dir==='out'&&m.estado!=='respondido'&&m.botones?.some(b=>b.k&&!['ok','baja','verEv','verInf'].includes(b.k))&&m.estado!=='programado').length;return c}).sort((a,b)=>a.last.cuando<b.last.cuando?1:-1)}
const waAv=c=>{const p=S.personas.find(x=>x.id===c.conv);if(p)return avatar(p);const ic=c.conv.startsWith('sala:')?'comites':c.conv.startsWith('lista:')||c.conv.startsWith('asis:')?'cartelera':'oradores';return `<span class="av wa-avi">${c.conv.startsWith('ora:')?esc(ini(waFirst(c.nombre)+' '+String(c.nombre||'').split(' ').slice(-1)[0])):sv18(ic,20)}</span>`};
const waRolTxt=c=>{const ms=S.mesas.find(x=>x.id===c.mesaId);return [({delegado:'Delegado de '+c.comite,coordinador:'Coordinador de '+c.comite,'capitán del evento':'Capitán del evento','capitán':'Capitán de mesa',orador:'Orador',finanzas:'Finanzas',sala:'Grupo oficial · máx. 8','difusión':'Lista de difusión',asistentes:'Asistentes del evento'})[c.rol]||c.rol,!enMesa()&&ms?ms.ciudad||ms.nombre:''].filter(Boolean).join(' · ')};
function waTotales(f){let o={n:0,gratis:0,util:0,mkt:0,usd:0,prog:0,ret:0,dest:0};for(const m of S.mensajes){if(m.dir!=='out'||!f(m))continue;if(m.estado==='programado'){o.prog++;if(m.retenido)o.ret++;continue}o.n++;o.dest+=m.n||1;o.usd+=m.costoEstimado||0;if(!m.costoEstimado)o.gratis++;else if(m.cat==='marketing')o.mkt++;else o.util++}return o}
function waReloj(){const ms=S.mesas.find(m=>m.id===(waScope()||mesaId));const tz=waTz(ms);const n=waNow();const h=waHoraL(n,tz);const sil=h>=WA.silencio[0]||h<WA.silencio[1];
 return `<section class="card wa-clk"><div class="wa-clk-t"><span class="t3 xs">Reloj del asistente${S.waOff?' (simulado)':''} · ${esc(tzLabel(ms))}</span><b>${esc(waDiaTxt(waYmd(n,tz)))} · ${esc(waHM(n,tz))}</b>${sil?'<span class="pill p-w">Horario de silencio</span>':'<span class="pill p-h">Puede enviar</span>'}</div>
 <div class="wa-clk-b" role="group" aria-label="Mover el reloj simulado">${[['+1h','+1 h'],['+1d','+1 día'],['2130','9:30 p. m.'],['0700','7:00 a. m.'],['real','Hora real']].map(([k,l])=>`<button type="button" class="btn s${k==='real'&&!S.waOff?' gh':''}" data-a="waReloj" data-id="${k}">${l}</button>`).join('')}</div></section>`}
function waCab(sub){const sc=waScope();const evf=S.waEv&&S.eventos.find(e=>e.id===S.waEv);const tot=waTotales(m=>waVisible(m)&&(!S.waEv||m.eventoId===S.waEv));
 return `<div class="eb g">Asistente de WhatsApp</div><div class="hrow"><h1>Mensajes del asistente</h1></div>
 <p class="t2 sm" style="margin:4px 0 14px">El asistente le habla a cada persona por WhatsApp y la plataforma queda como registro. <span class="t3">Prototipo: nada sale de verdad.</span></p>
 ${!enMesa()?`<div class="field" style="margin:0 0 12px"><label for="waMesaSel">Mesa</label><select id="waMesaSel"><option value="">Todas las mesas</option>${S.mesas.slice().sort((a,b)=>String(a.ciudad).localeCompare(b.ciudad)).map(m=>`<option value="${esc(m.id)}"${sc===m.id?' selected':''}>${esc(m.ciudad||m.nombre)}</option>`).join('')}</select></div>`:''}
 ${evf?`<div class="wa-evf"><span class="sm">Evento: <b>${esc(evf.nombre)}</b></span><button type="button" class="btn s gh" data-a="waQuitarEv" aria-label="Ver todos los eventos">Ver todos</button></div>`:''}
 ${waReloj()}
 <div class="wa-stats">${[['Enviados',num(tot.n),tot.gratis+' gratis'],['Programados',num(tot.prog),tot.ret?tot.ret+' retenidos':'—'],['Costo',waUSD(tot.usd),tot.mkt?tot.mkt+' de marketing':'solo utilidad']].map(([l,v,h])=>`<div><span class="t3 xs">${esc(l)}</span><b>${esc(v)}</b><span class="t2 xs">${esc(h)}</span></div>`).join('')}</div>
 ${tabs(S.waTab,[['bandeja','Bandeja'],['ventanilla','Ventanilla del orador'],['sala','Sala del evento'],['plantillas','Plantillas'],['reglas','Reglas y costos']],'waTab')}`}
function waBandeja(){const cs=waConvs();const g=['todos','Delegados','Coordinadores','Capitanes','Oradores','Finanzas','Salas','Difusión'];const cnt=k=>k==='todos'?cs.length:cs.filter(c=>waRolGrupo(c.rol)===k).length;
 const list=cs.filter(c=>S.waF==='todos'||waRolGrupo(c.rol)===S.waF);
 return `<div class="chips" style="margin:14px 0">${g.filter(k=>cnt(k)||k==='todos').map(k=>`<button aria-pressed="${S.waF===k}" data-a="waF" data-id="${esc(k)}">${esc(k==='todos'?'Todos':k)} ${cnt(k)}</button>`).join('')}</div>
 <section class="card wa-list">${list.length?list.map(c=>{const l=c.last;const tz=waTz(S.mesas.find(m=>m.id===c.mesaId));return `<a class="wa-cv" href="#asistente/c/${esc(encodeURIComponent(c.conv))}">${waAv(c)}<span class="wa-cvm"><span class="wa-cv1"><b>${esc(c.nombre||'Sin nombre')}</b><span class="t3 xs">${esc(waCuando(l.enviado||l.cuando,tz))}</span></span><span class="wa-cv2 t2 xs">${esc(waRolTxt(c))}</span><span class="wa-cv3 sm">${l.dir==='in'?'<span class="t3">Tú: </span>':l.codigo&&l.codigo!=='LIBRE'?`<span class="wa-code">${esc(l.codigo)}</span>`:''}${esc(String(l.texto||'').split('\n')[0].slice(0,90))}</span></span><span class="wa-cvb">${c.noLeidos?`<span class="wa-badge" aria-label="${c.noLeidos} sin leer">${c.noLeidos}</span>`:''}${c.prog?`<span class="wa-prog" title="Programados">${sv18('reloj',14)}${c.prog}</span>`:''}</span></a>`}).join(''):emptyBox('Sin conversaciones todavía','Cuando un evento se lance o cambie, el asistente escribe aquí. Prueba moviendo el reloj o aprobando un presupuesto.')}</section>
 <p class="t3 xs" style="margin-top:10px">${enMesa()?'Ves solo las conversaciones de tu mesa.':'Portal central: ves las conversaciones de todas las mesas.'}</p>`}
function waBurbuja(m,tz,grupo){const T=WA_T[m.codigo]||{};const out=m.dir==='out';const prog=m.estado==='programado';const resp=m.estado==='respondido';
 const tick=out?(m.estado==='enviado'?'<span class="wa-tk" aria-label="Enviado">✓</span>':m.estado==='leído'?'<span class="wa-tk" aria-label="Leído">✓✓</span>':resp?'<span class="wa-tk r" aria-label="Respondido">✓✓</span>':''):'';
 const costo=prog?`proyectado ${waUSD((WA.tarifa[m.cat]||0)*(m.n||1))}`:m.costoEstimado?waUSD(m.costoEstimado):'gratis'+(m.ventana?' · ventana 24 h':'');
 const bts=(m.botones||[]).map((b,i)=>b.url?`<a class="wa-bt" href="${esc(b.url.startsWith('http')||b.url.startsWith('#')?b.url:'#')}" target="_blank" rel="noopener">${esc(b.t)}</a>`:`<button type="button" class="wa-bt${m.respuesta===b.t?' on':''}" data-a="waBtn" data-id="${esc(m.id)}" data-i="${i}" ${prog||resp||!out?'disabled':''} aria-pressed="${m.respuesta===b.t}">${esc(b.t)}</button>`).join('');
 return `<div class="wa-m ${out?'bot':'yo'}${prog?' prog':''}"><div class="wa-b">${out&&m.codigo?`<div class="wa-tag"><span class="wa-code">${esc(m.codigo)}</span><span>${esc(WA_CAT[m.cat]||'')}${m.n>1?' · '+num(m.n)+' destinatarios':''} · ${esc(costo)}</span></div>`:''}${grupo&&!out?`<div class="wa-who">${esc(m.paraNombre)}</div>`:''}<div class="wa-tx">${esc(m.texto)}</div>${prog?`<div class="wa-ret">${sv18('reloj',13)} Programado: ${esc(waCuando(m.cuando,tz))}${m.retenido?' · '+esc(m.retenido):''}</div>`:''}<div class="wa-meta">${esc(waHM(m.enviado||m.cuando,tz))} ${tick}</div></div>${bts?`<div class="wa-bts">${bts}</div>`:''}</div>`}
function waHilo(ms,tz,grupo){let dia='';return ms.map(m=>{const d=waYmd(m.enviado||m.cuando,tz);const sep=d!==dia?`<div class="wa-day"><span>${esc(waDiaTxt(d))}</span></div>`:'';dia=d;return sep+waBurbuja(m,tz,grupo)}).join('')}
function waChat(conv){const all=S.mensajes.filter(m=>m.conv===conv);const ms=all.filter(waVisible).sort((a,b)=>(a.enviado||a.cuando)<(b.enviado||b.cuando)?-1:(a.enviado||a.cuando)>(b.enviado||b.cuando)?1:0);
 if(!ms.length)return `<a class="btn s gh" href="#asistente">← Bandeja</a>`+emptyBox('Conversación no encontrada',all.length?'Esta conversación es de otra mesa.':'No hay mensajes con esta persona.');
 for(const m of ms)if(m.dir==='out'&&m.estado==='enviado')waPatch('mensajes',m,{estado:'leído',leido:waNow().toISOString()});
 const c={conv,nombre:ms[ms.length-1].paraNombre,rol:(ms.find(m=>m.dir==='out')||ms[0]).rol,comite:ms[0].comite,mesaId:ms[0].mesaId};const tz=waTz(S.mesas.find(m=>m.id===c.mesaId));
 const v=waVentana(conv,waNow());const grupo=conv.startsWith('sala:');const masivo=/^(lista|asis):/.test(conv);const p=S.personas.find(x=>x.id===conv);
 const sug=c.rol==='orador'?['Sí, allá estaré','¿Qué necesitan de mí?','Ya llegué']:grupo?['¿Cómo vamos?','¿Qué falta?']:['¿Qué me falta?','Ya está el flyer','Necesito la presentación del orador','No puedo esta semana'];
 return `<div class="wa-chat"><header class="wa-ch"><a class="wa-back" href="#asistente" aria-label="Volver a la bandeja"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg></a>${waAv(c)}<span class="wa-chn"><b>${esc(c.nombre)}</b><span class="t2 xs">${esc(waRolTxt(c))}</span></span></header>
 <div class="wa-win ${v?'on':''}">${masivo?'Lista de difusión: solo plantillas, una por suscrito. No hay ventana de 24 h.':v?`Ventana abierta hasta ${esc(waHM(v,tz))}: las respuestas son gratis.`:'Fuera de la ventana de 24 h: el asistente solo puede enviar plantillas aprobadas (se cobran).'}</div>
 ${masivo?'':`<p class="t3 xs wa-note">Simulas el WhatsApp de ${esc(waFirst(c.nombre)||'esta persona')}${p&&p.telefono?' ('+esc(p.telefono)+')':''}. Los botones hacen el cambio real en la plataforma. El texto libre lo entiende aquí un clasificador simple; en producción, Claude, solo sobre el evento.</p>`}<div class="wa-body" id="waBody">${waHilo(ms,tz,grupo)}</div>
 ${masivo?'':`<form class="wa-comp" id="waForm" data-conv="${esc(conv)}" autocomplete="off"><div class="wa-sug">${sug.map(s=>`<button type="button" class="wa-chip" data-a="waSug" data-id="${esc(s)}">${esc(s)}</button>`).join('')}</div><div class="wa-inrow"><label class="wa-sr" for="waIn">Escribir como ${esc(c.nombre)}</label><input id="waIn" maxlength="300" placeholder="Escribe como ${esc(waFirst(c.nombre)||'la persona')}…"><button class="wa-send" type="submit" aria-label="Enviar"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M3 20l18-8L3 4v6l12 2-12 2z"/></svg></button></div></form>`}</div>`}
function waEvsScope(){const sc=waScope();const hoy=today();return S.eventos.filter(e=>(!sc||e.mesaId===sc)&&aprobadoEv(e)&&e.estado!=='CANCELADO'&&e.fecha>=addDays(hoy,-1)&&e.fecha<=addDays(hoy,60)).sort((a,b)=>a.fecha<b.fecha?-1:1)}
function waEvSel(lista,cur,act){return `<div class="field" style="margin:14px 0 12px"><label for="waEvSel">Evento</label><select id="waEvSel" data-act="${act}">${lista.map(e=>`<option value="${esc(e.id)}"${e.id===cur?' selected':''}>${esc(waDiaTxt(e.fecha)+' · '+e.nombre+(enMesa()?'':' · '+(S.mesas.find(m=>m.id===e.mesaId)?.ciudad||'')))}</option>`).join('')}</select></div>`}
function waVentanilla(){const evs=waEvsScope().filter(e=>e.orador);if(!evs.length)return emptyBox('Sin eventos con orador','Cuando un evento tenga orador asignado, aquí se juntan los pedidos.');
 const e=evs.find(x=>x.id===(S.waEv||S.waVEv))||evs.find(x=>S.pedidosOrador.some(p=>p.eventoId===x.id))||evs[0];const tz=waTzEv(e);const hoy=waYmd(waNow(),tz);
 const ps=S.pedidosOrador.filter(p=>p.eventoId===e.id);const cola=ps.filter(p=>p.estado==='en cola'),env=ps.filter(p=>p.estado==='enviado'),rec=ps.filter(p=>p.estado==='recibido');const hoyYa=waLoteHoy(e,hoy);
 const prev=waLotes(waNow(),true,e.id)[0];const lotes=S.mensajes.filter(m=>m.codigo==='ORA-07'&&m.eventoId===e.id).sort((a,b)=>a.cuando<b.cuando?1:-1);
 const row=p=>`<div class="rw" style="cursor:default"><span class="mn"><b style="font-weight:500">${esc(WA_ITEMS[p.item]?.[0]||p.item)}</b><span class="t2 xs" style="display:block">${esc(p.comite)} · pidió ${esc(p.porNombre||p.comite)} · ${esc(hace(p.creado))}${p.nota?' · '+esc(p.nota):''}</span></span><span class="pill p-${p.estado==='recibido'?'h':p.estado==='enviado'?'r':'w'}">${esc(p.estado==='en cola'?'En cola':p.estado==='enviado'?'Enviado':'Recibido')}</span></div>`;
 return `${waEvSel(evs,e.id,'waVEv')}<div class="wok" style="margin-bottom:14px"><b>Ventanilla única:</b> ningún delegado le escribe a ${esc(e.orador)}. Los pedidos se juntan y le llega <b>un solo mensaje al día</b> (9 a. m.). Lo que ya envió no se le vuelve a pedir.</div>
 <section class="card"><div class="ch"><h2>Pedir algo al orador</h2></div><div class="cpad wa-ped"><div class="field"><label for="waPC">Comité que pide</label><select id="waPC">${WA_PIDEN.filter(c=>comitesEv(e).includes(c)).map(c=>`<option>${esc(c)}</option>`).join('')}</select></div><div class="field"><label for="waPI">Qué necesita</label><select id="waPI">${Object.entries(WA_ITEMS).map(([k,[l]])=>`<option value="${k}">${esc(l)}${waRecibido(e.id,k)?' (ya llegó)':''}</option>`).join('')}</select></div><div class="field"><label for="waPN">Nota (opcional)</label><input id="waPN" maxlength="80" placeholder="Ej: formato 16:9"></div><button type="button" class="btn pri" data-a="waPedir" data-id="${esc(e.id)}">Agregar a la cola</button></div></section>
 <section class="card" style="margin-top:16px"><div class="ch" style="flex-wrap:wrap"><h2>Cola de hoy</h2><span class="t2 sm">${pl(cola.length,'pedido','pedidos')}</span></div><div class="lst">${cola.length?cola.map(row).join(''):'<div class="t3 sm" style="padding:12px 20px">Nada en cola.</div>'}</div></section>
 <section class="card" style="margin-top:16px"><div class="ch" style="flex-wrap:wrap"><h2>Mensaje combinado</h2><span class="t2 sm">ORA-07 · ${hoyYa?'hoy ya salió el del día':'sale a las 9:00 a. m.'}</span></div><div class="cpad">${prev?`<div class="wa-prev">${waBurbuja(Object.assign({},prev,{estado:'programado',cuando:(hoyYa?waAt(addDays(hoy,1),WA.horaVentanilla,tz):waAt(hoy,WA.horaVentanilla,tz)).toISOString(),retenido:'Vista previa'}),tz)}</div>`:`<div class="t3 sm">${cola.length?'':'Sin pedidos: hoy no se le escribe al orador.'}</div>`}<div class="wbtns"><button type="button" class="btn${cola.length&&!hoyYa?' pri':''}" data-a="waLote" data-id="${esc(e.id)}" ${!cola.length||hoyYa?'disabled':''}>Juntar y enviar ahora</button></div>${hoyYa&&cola.length?'<div class="t3 xs" style="margin-top:6px">Máximo 1 mensaje al día: lo de hoy sale mañana a las 9:00 a. m.</div>':''}</div></section>
 ${env.length||rec.length?`<section class="card" style="margin-top:16px"><div class="ch"><h2>Enviado y recibido</h2><span class="t2 sm">${pl(lotes.length,'mensaje','mensajes')} al orador</span></div><div class="lst">${env.concat(rec).map(row).join('')}</div>${lotes[0]?`<div class="cpad"><a class="btn s" href="#asistente/c/${esc(encodeURIComponent(lotes[0].conv))}">Ver el chat del orador</a></div>`:''}</section>`:''}`}
function waSalaV(){const evs=waEvsScope();if(!evs.length)return emptyBox('Sin eventos activos','La Sala se crea cuando el evento se lanza.');const e=evs.find(x=>x.id===(S.waEv||S.waSEv))||evs[0];const tz=waTzEv(e);const mem=waSala(e);const conv='sala:'+e.id;
 const ms=S.mensajes.filter(m=>m.conv===conv).sort((a,b)=>(a.enviado||a.cuando)<(b.enviado||b.cuando)?-1:1);const ms2=S.mesas.find(m=>m.id===e.mesaId);
 return `${waEvSel(evs,e.id,'waSEv')}<section class="card"><div class="ch" style="flex-wrap:wrap"><h2>Sala · ${esc(e.nombre)}</h2><span class="t2 sm">${mem.length} de ${WA.salaMax} · grupo oficial creado por el asistente</span></div>
 <div class="wa-mem">${mem.map(x=>`<div class="wa-mm">${avatar(x.p)}<span><b>${esc(x.p.nombre)}</b><span class="t2 xs">${esc(x.rol)}</span></span></div>`).join('')}<div class="wa-mm"><span class="av wa-avi" style="color:var(--g3)">LA</span><span><b>Asistente Leadership</b><span class="t2 xs">Administra el grupo y publica el resumen de las 7 a. m.</span></span></div></div>
 <div class="wa-body wa-body-s">${ms.length?waHilo(ms,tz,true):'<div class="t3 sm" style="padding:12px">El resumen diario sale a las 7:00 a. m.</div>'}</div>
 <form class="wa-comp wa-comp-s" id="waForm" data-conv="${esc(conv)}" autocomplete="off"><div class="wa-sug"><button type="button" class="wa-chip" data-a="waSug" data-id="¿Cómo vamos?">¿Cómo vamos?</button><button type="button" class="wa-chip" data-a="waSug" data-id="¿Qué falta?">¿Qué falta?</button></div><div class="wa-inrow"><label class="wa-sr" for="waIn">Escribir en la sala como ${esc(mem[0]?.p.nombre||'capitán')}</label><input id="waIn" maxlength="200" placeholder="Escribe en la sala…"><button class="wa-send" type="submit" aria-label="Enviar"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M3 20l18-8L3 4v6l12 2-12 2z"/></svg></button></div></form></section>
 <section class="card" style="margin-top:16px"><div class="ch" style="flex-wrap:wrap"><h2>Tarjeta para grupos grandes</h2><span class="t2 sm">el asistente no puede entrar a grupos de 100 o 500</span></div><div class="cpad">${waTarjetaHTML(e,ms2)}<div class="wbtns"><button type="button" class="btn" data-a="waCopiarT" data-id="${esc(e.id)}">Copiar texto</button><button type="button" class="btn" data-a="waPNG" data-id="${esc(e.id)}">Descargar imagen</button><a class="btn pri" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(waTarjetaTxt(e,ms2))}">Reenviar por WhatsApp</a></div><p class="t3 xs" style="margin:8px 0 0">El capitán o Comunicaciones la reenvía con un toque. Reenviar en grupos es gratis: así el marketing pago queda solo para los suscritos.</p></div></section>`}
function waTarjetaTxt(e,ms){const pub=publicable(e);const sem=comitesEv(e).map(c=>semaforo(e,c));const v=sem.filter(s=>s.k==='v').length;const vend=S.registros.filter(r=>r.eventoId===e.id).reduce((a,r)=>a+(r.personas||1),0);
 return pub?`${e.nombre} · ${ms?.ciudad||''}\n${waDiaTxt(e.fecha)} · ${waHoraEv(e)}${e.lugar?' · '+e.lugar:''}${e.orador?'\nCon '+e.orador:''}\nEntradas: ${waLink(e)}`:`Avance de ${e.nombre} (${waDiaTxt(e.fecha)})\n${v} de ${sem.length} comités al día${+e.meta?' · '+vend+' de '+e.meta+' entradas':''}\nFalta: ${faltaVenta(e).join(' y ')||'nada para salir a la venta'}`}
function waTarjetaHTML(e,ms){const pub=publicable(e);return `<div class="wa-card" role="img" aria-label="Tarjeta para reenviar"><div class="wa-card-h"><span>LEADERSHIP <b>LAS AMÉRICAS</b></span><span class="pill ${pub?'p-h':'p-g'}">${pub?'A la venta':'Avance'}</span></div><div class="wa-card-n">${esc(e.nombre)}</div><div class="wa-card-t">${esc(waTarjetaTxt(e,ms).split('\n').slice(1).join('\n'))}</div></div>`}
function waPNG(e){const ms=S.mesas.find(m=>m.id===e.mesaId);const c=document.createElement('canvas');c.width=1080;c.height=1080;const x=c.getContext('2d');const g=x.createLinearGradient(0,0,1080,1080);g.addColorStop(0,'#131316');g.addColorStop(1,'#0B0B0D');x.fillStyle=g;x.fillRect(0,0,1080,1080);
 x.strokeStyle='#C9A24B';x.lineWidth=6;x.strokeRect(40,40,1000,1000);x.fillStyle='#E2C27A';x.font='700 34px Inter,Arial';x.fillText('LEADERSHIP LAS AMÉRICAS',90,140);x.fillStyle='#F3F0EA';x.font='700 68px Inter,Arial';
 const wrap=(t,y,lh,max)=>{const w=String(t).split(' ');let l='';for(const p of w){const tt=l?l+' '+p:p;if(x.measureText(tt).width>max&&l){x.fillText(l,90,y);y+=lh;l=p}else l=tt}if(l){x.fillText(l,90,y);y+=lh}return y};
 let y=wrap(e.nombre,260,80,900);x.font='400 40px Inter,Arial';x.fillStyle='#A19E98';for(const l of waTarjetaTxt(e,ms).split('\n').slice(1))y=wrap(l,y+20,54,900);
 c.toBlob(b=>{if(!b)return;const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='tarjeta-'+(e.nombre||'evento').replace(/[^\w]+/g,'-').toLowerCase()+'.png';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);toast('Imagen descargada')},'image/png')}
function waPlantillas(){return `<div class="wa-tpl">${Object.entries(WA_T).map(([k,T])=>`<section class="card wa-tp"><div class="wa-tp-h"><span class="wa-code">${esc(k)}</span><span class="pill ${T.cat==='marketing'?'p-w':T.cat==='utility'?'p-r':'p-h'}">${esc(WA_CAT[T.cat])}</span>${T.adic?'<span class="pill p-p">Complementaria</span>':''}</div><b>${esc(T.n)}</b><div class="t2 xs">Para: ${esc(T.para)}</div>${T.vars.length?`<div class="t3 xs">Variables: ${esc(T.vars.map(v=>'{'+v+'}').join(' '))}</div>`:''}${T.bot.length?`<div class="wa-tpb">${T.bot.map(([t])=>`<span>${esc(t)}</span>`).join('')}</div>`:''}</section>`).join('')}</div><p class="t3 xs">Toda plantilla que inicia una conversación la aprueba Meta antes de usarse. «Complementaria» = propuesta en este sprint, no estaba en la tabla de códigos del diseño.</p>`}
function waReglasV(){const sc=waScope();const evs=S.eventos.filter(e=>(!sc||e.mesaId===sc)&&S.mensajes.some(m=>m.eventoId===e.id));const ret=S.mensajes.filter(m=>waVisible(m)&&m.estado==='programado').sort((a,b)=>a.cuando<b.cuando?-1:1);
 const filas=sc?evs.map(e=>[e.nombre,waTotales(m=>m.eventoId===e.id)]):S.mesas.map(m=>[m.ciudad||m.nombre,waTotales(x=>x.mesaId===m.id)]).filter(([,t])=>t.n||t.prog);
 return `<section class="card" style="margin-top:14px"><div class="ch"><h2>Reglas que aplica el asistente</h2></div><div class="lst">
 ${[['Horario de silencio','Nada entre 9 p. m. y 7 a. m. (hora de la mesa). Lo que toque en ese horario queda programado para las 7 a. m. Excepción: avisos del día del evento.'],[`Máximo ${WA.tope} al día por persona`,'Cuenta lo que inicia el asistente. Lo que pase del tope sale al día siguiente. El día del evento no hay tope.'],['Ventana de 24 horas','Si la persona escribió en las últimas 24 h, la respuesta es gratis y puede ser texto libre. Fuera de la ventana solo salen plantillas aprobadas.'],['Utilidad o marketing','Recordatorios, confirmaciones y avisos son utilidad (US$ 0,0009 en Colombia). La difusión del link de compra es marketing (US$ 0,0144) y solo va a suscritos.'],['Solo temas del evento','Desde el 15 de enero de 2026 Meta no permite chatbots de propósito general en la API. El asistente atiende solo las tareas y eventos de la mesa y pasa lo demás a una persona.'],['Ventanilla única del orador','Nadie le escribe directo al orador: un solo mensaje al día con todos los pedidos.']].map(([t,d])=>`<div class="rw" style="cursor:default;align-items:flex-start"><span class="mn"><b style="font-weight:600">${esc(t)}</b><span class="t2 sm" style="display:block">${esc(d)}</span></span></div>`).join('')}</div></section>
 <section class="card" style="margin-top:16px"><div class="ch" style="flex-wrap:wrap"><h2>Costo de WhatsApp ${sc?'por evento':'por mesa'}</h2><span class="t2 sm">tarifas de Colombia, fuera de la ventana</span></div><div class="tscroll"><table class="tbl"><thead><tr><th>${sc?'Evento':'Mesa'}</th><th class="num">Enviados</th><th class="num">Gratis</th><th class="num">Mkt</th><th class="num">Costo</th></tr></thead><tbody>${filas.map(([n,t])=>`<tr style="cursor:default"><td>${esc(n)}</td><td class="num">${t.n}</td><td class="num">${t.gratis}</td><td class="num">${t.mkt}</td><td class="num">${esc(waUSD(t.usd))}</td></tr>`).join('')||'<tr><td colspan="5" class="t3">Sin mensajes.</td></tr>'}</tbody></table></div></section>
 <section class="card" style="margin-top:16px"><div class="ch"><h2>Programados y retenidos</h2><span class="t2 sm">${ret.length}</span></div><div class="lst">${ret.slice(0,30).map(m=>`<a class="rw" href="#asistente/c/${esc(encodeURIComponent(m.conv))}"><span class="wa-code">${esc(m.codigo)}</span><span class="mn"><b style="font-weight:500">${esc(m.paraNombre)}</b><span class="t2 xs" style="display:block">${esc(waCuando(m.cuando,waTz(S.mesas.find(x=>x.id===m.mesaId))))}${m.retenido?' · '+esc(m.retenido):''}</span></span>${CHEV}</a>`).join('')||'<div class="t3 sm" style="padding:12px 20px">Nada retenido.</div>'}</div></section>`}
function waPagina(r){if(r.ev!=null&&r.ev!==S.waEvR){S.waEvR=r.ev;S.waEv=r.ev||'';if(S.waEv)S.waTab=S.waTab||'bandeja'}if(r.k==='in'&&r.ev==null&&S.waEvR!=null){S.waEvR=null;S.waEv=''}
 if(S.waEv){const e=S.eventos.find(x=>x.id===S.waEv);if(!e||evAjeno(e))S.waEv=''}
 const body={bandeja:waBandeja,ventanilla:waVentanilla,sala:waSalaV,plantillas:waPlantillas,reglas:waReglasV}[S.waTab]||waBandeja;
 return `<div class="wa-page">${waCab()}${body()}<p class="t3 xs" style="margin-top:18px">Producción: API oficial de WhatsApp Cloud (BuilderBot con MetaProvider), plantillas aprobadas por Meta y Claude para entender el texto libre. El asistente público usa un número separado.</p></div>`}

// ---------- asistente público (número separado; solo lee la Cartelera publicada) ----------
// PRODUCCIÓN: Claude con una sola herramienta de lectura sobre eventos publicados (sin personas, tareas ni finanzas).
const WA_TIPOS=[['super meeting','super-meeting'],['supermeeting','super-meeting'],['super sabado','super-sabado'],['academia','academia'],['seminario','seminario'],['induccion','seminario'],['master class','master-class'],['masterclass','master-class'],['coffee','coffee'],['panel','panel-salud'],['basicos','basicos'],['open','open']];
const WA_PAISES=['colombia','peru','ecuador','mexico','republica dominicana','panama','venezuela','chile','argentina','bolivia','guatemala','costa rica'];
function waPubEventos(){const hoy=today();return S.eventos.filter(e=>e.fecha&&e.fecha>=hoy&&publicable(e)).sort((a,b)=>a.fecha<b.fecha?-1:1)}
function waPubCiudad(n){for(const m of S.mesas){const c=waNorm(m.ciudad);if(c&&(' '+n+' ').includes(' '+c+' '))return{k:'ciudad',v:m.ciudad,c}}if(/\b(cdmx|df)\b/.test(n))return{k:'ciudad',v:'Ciudad de México',c:'ciudad de mexico'};for(const p of WA_PAISES)if((' '+n+' ').includes(' '+p+' '))return{k:'pais',v:p,c:p};return null}
function waPubResp(txt){const n=waNorm(txt);const now=Date.now();S.waPubT=(S.waPubT||[]).filter(t=>now-t<36e5);S.waPubT.push(now);
 if(S.waPubT.length>30)return{t:'Vas muy rápido. Espera un momento y vuelve a escribir.'};
 if(/\b(telefono|celular|numero de|numero del|whatsapp de|whatsapp del|correo|email|cedula|donde vive|direccion de (la casa|su casa)|datos de|contacto de|contacto del|quien compro|quienes compraron|lista de asistentes|cuanto (recaudaron|vendieron|gastaron|ganan)|presupuesto|finanzas)\b/.test(n))
  return{t:'Por privacidad no comparto datos personales ni internos: ni teléfonos ni correos de oradores, capitanes o delegados, ni compradores, ni finanzas. Si necesitas contactar a alguien, escribe «Leadership» y paso tu solicitud a una persona del equipo.'};
 if(/^(salir|stop|baja|cancelar suscripcion)\b/.test(n)){S.waSubs={};return{t:'Listo, ya no te enviaré avisos. Escribe «Avísame de <ciudad>» cuando quieras volver.'}}
 if(/^leadership\b|hablar con (una )?persona|asesor/.test(n))return{t:'Listo, una persona de Leadership Las Américas te escribe por este chat. Mientras tanto puedo mostrarte la agenda de eventos.'};
 if(/\b(abrir|crear|fundar) (una )?mesa\b/.test(n))return{t:'¡Qué bien! Para abrir una mesa en tu ciudad, Leadership necesita tu nombre, ciudad y rango. Escríbelos en un solo mensaje y se los paso al equipo.'};
 const lug=waPubCiudad(n);
 if(/\b(avisame|avisenme|suscrib|notifica)/.test(n)){if(!lug)return{t:'¿De qué ciudad quieres recibir avisos? Escribe, por ejemplo, «Avísame de Cali».'};const ms=S.mesas.find(m=>waNorm(m.ciudad)===lug.c);if(ms)S.waSubs['pub']=ms.id;return{t:`Listo: te aviso de los eventos de ${lug.v} cuando se publiquen (solo con tu permiso). Escribe «Salir» para dejar de recibirlos.`}}
 let mes=null;MESL.forEach((m,i)=>{if((' '+n+' ').includes(' '+waNorm(m)+' '))mes=i});const hoyD=new Date();let rango=null;
 if(/\beste mes\b/.test(n))mes=hoyD.getMonth();if(/\b(proximo mes|mes que viene)\b/.test(n))mes=(hoyD.getMonth()+1)%12;if(/\b(esta semana|estos dias)\b/.test(n))rango=[today(),addDays(today(),7)];if(/\bhoy\b/.test(n))rango=[today(),today()];if(/\bmanana\b/.test(n))rango=[addDays(today(),1),addDays(today(),1)];
 const tipo=(WA_TIPOS.find(([a])=>(' '+n+' ').includes(' '+a+' '))||[])[1]||null;
 const fly=/\b(flyer|flyers|imagen|afiche|poster|publicidad)\b/.test(n);const compra=/\b(comprar|compro|boleta|boletas|entrada|entradas|link|precio|cuanto vale|cuanto cuesta)\b/.test(n);const llegar=/\b(como llego|ubicacion|donde queda|direccion|mapa)\b/.test(n);
 const sobreEv=lug||mes!=null||rango||tipo||fly||compra||llegar||/\b(evento|eventos|agenda|cartelera|que hay|conferencia|charla|orador|oradores)\b/.test(n);
 if(!sobreEv){if(/^(hola|buenas|buenos dias|buenas tardes|buenas noches|menu|ayuda|info|informacion)\b/.test(n))return{t:'¡Hola! Soy el asistente de eventos de Leadership Las Américas. Pregúntame, por ejemplo: «eventos en Bogotá», «¿qué hay en diciembre?» o «flyer del Super Meeting».'};
  if(/^(gracias|ok|vale|perfecto)\b/.test(n))return{t:'¡Con gusto! Aquí estoy para la agenda de eventos.'};
  return{t:'Solo puedo ayudarte con la agenda de eventos de Leadership Las Américas: qué eventos hay, flyers, cómo comprar la entrada y cómo llegar. ¿Quieres que pase tu pregunta a una persona de Leadership? Escribe «Leadership».'}}
 let evs=waPubEventos();const desc=[];
 if(lug){evs=evs.filter(e=>{const m=S.mesas.find(x=>x.id===e.mesaId);return lug.k==='ciudad'?waNorm(m?.ciudad)===lug.c:waNorm(m?.pais)===lug.c});desc.push('en '+lug.v.replace(/^./,c=>c.toUpperCase()))}
 if(mes!=null){evs=evs.filter(e=>+e.fecha.slice(5,7)-1===mes);desc.push('en '+MESL[mes])}
 if(rango){evs=evs.filter(e=>e.fecha>=rango[0]&&e.fecha<=rango[1]);desc.push(rango[0]===rango[1]?(rango[0]===today()?'hoy':'mañana'):'esta semana')}
 if(tipo){evs=evs.filter(e=>e.tipo===tipo);desc.unshift('de '+(CATALOGO[tipo]?.n||tipo))}
 const d=desc.join(' ');
 if(!evs.length){const otros=waPubEventos().slice(0,3);return{t:`No hay eventos publicados ${d||'por ahora'}.${lug&&lug.k==='ciudad'?` ¿Quieres que te avise cuando se publique uno? Escribe «Avísame de ${lug.v}».`:''}${otros.length?' Estos son los próximos en América:':''}`,evs:otros}}
 if(fly)return{t:evs.length>1?`Te envío el flyer de ${evs.length>2?'los 2 primeros eventos':'los eventos'} ${d}:`:'Aquí está el flyer, listo para reenviar:',evs:evs.slice(0,2),fly:true};
 if(llegar)return{t:'Así llegas:',evs:evs.slice(0,2),mapa:true};
 return{t:`${evs.length===1?'Hay 1 evento publicado':'Hay '+evs.length+' eventos publicados'} ${d}:`.replace(/ :$/,':'),evs:evs.slice(0,5),compra}}
function waPubEvHTML(e,o){const m=S.mesas.find(x=>x.id===e.mesaId);const precio=e.modo==='gratis'?'Entrada gratis':+e.precio?monE(e.precio,e.moneda):e.entradas?.length?(e.moneda?monE:money)(Math.min(...e.entradas.map(t=>+t.precio||0)),e.moneda):'';
 const dir=[e.lugar,e.direccion,m?.ciudad].filter(Boolean).join(', ');
 return `<div class="wap-ev">${o.fly?`<div class="wap-fly">${flyerHTML(e)}</div>`:''}<b>${esc(e.nombre)}</b><span class="t2 xs">${esc([m?.ciudad,m?.pais].filter(Boolean).join(', '))}</span><span class="sm">${esc(waDiaTxt(e.fecha))} · ${esc(waHoraEv(e))}${e.lugar?' · '+esc(e.lugar):''}</span>${e.orador?`<span class="sm">Con ${esc(e.orador)}</span>`:''}${precio?`<span class="sm">${esc(precio)}</span>`:''}
 <span class="wap-evb">${o.mapa&&dir?`<a class="wa-bt" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(dir)}">Ver en el mapa</a>`:''}<a class="wa-bt" href="#pagina/${esc(encodeURIComponent(e.id))}">Comprar entrada</a>${o.fly?'':`<button type="button" class="wa-bt" data-a="waPubFly" data-id="${esc(e.id)}">Ver flyer</button>`}</span></div>`}
function waPubAdd(de,txt,r){S.waPub.push({de,t:txt,r,c:new Date().toISOString()})}
function waPublico(){if(!S.waPub.length)waPubAdd('bot','¡Hola! Soy el asistente de eventos de Leadership Las Américas. Te cuento qué eventos hay en tu ciudad, te paso el flyer y el link de compra.',null);
 const bub=x=>x.de==='yo'?`<div class="wa-m yo"><div class="wa-b"><div class="wa-tx">${esc(x.t)}</div><div class="wa-meta">${esc(horaC(x.c))}</div></div></div>`:`<div class="wa-m bot"><div class="wa-b"><div class="wa-tx">${esc(x.t)}</div>${x.r&&x.r.evs?.length?`<div class="wap-evs">${x.r.evs.map(e=>waPubEvHTML(e,x.r)).join('')}</div>`:''}<div class="wa-meta">${esc(horaC(x.c))}</div></div></div>`;
 return `<div class="wap"><header class="wap-h"><a class="wa-back" href="#cartelera" aria-label="Volver a la Cartelera"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg></a><span class="av wa-avi" style="color:var(--gink);background:var(--grad)">LA</span><span class="wa-chn"><b>Asistente Leadership</b><span class="t2 xs">Agenda de eventos · número público</span></span></header>
 <div class="wa-win">Solo responde sobre eventos publicados en la Cartelera. No ve ni comparte datos personales.</div>
 <div class="wa-body wap-body" id="waBody">${S.waPub.map(bub).join('')}</div>
 <form class="wa-comp wap-comp" id="waPubForm" autocomplete="off"><div class="wa-sug">${['Eventos en Bogotá','¿Qué hay en diciembre?','Flyer del Super Meeting','Avísame de Pereira'].map(s=>`<button type="button" class="wa-chip" data-a="waPubSug" data-id="${esc(s)}">${esc(s)}</button>`).join('')}</div><div class="wa-inrow"><label class="wa-sr" for="waPubIn">Escribe tu pregunta</label><input id="waPubIn" maxlength="200" placeholder="Escribe tu pregunta…"><button class="wa-send" type="submit" aria-label="Enviar"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M3 20l18-8L3 4v6l12 2-12 2z"/></svg></button></div>
 <p class="t3 xs wa-note">Simulador. En producción es un número de WhatsApp aparte, con un link y un QR en cada flyer («Hola, quiero saber de los eventos de Leadership»). Las respuestas a quien escribe primero son gratis durante 24 h.</p></form></div>`}
function waPubEnviar(t){t=String(t||'').trim().slice(0,200);if(!t)return;waPubAdd('yo',t);const r=waPubResp(t);waPubAdd('bot',r.t,r);render();waScroll()}
const waScroll=()=>setTimeout(()=>{const b=$('#waBody');if(!b)return;const last=b.lastElementChild;if(last)last.scrollIntoView({block:'end'});b.scrollTop=b.scrollHeight},30);

// ---------- tarjeta en el evento, costo en el portal central, accesos ----------
function waEventoCard(e){const t=waTotales(m=>m.eventoId===e.id);const ult=S.mensajes.filter(m=>m.eventoId===e.id&&m.dir==='out'&&m.estado!=='programado').sort((a,b)=>(a.enviado||'')<(b.enviado||'')?1:-1).slice(0,3);const tz=waTzEv(e);
 return `<section class="card wa-evc" style="margin-top:16px"><div class="ch" style="flex-wrap:wrap"><h2>Mensajes del asistente</h2><span class="t2 sm">${pl(t.n,'enviado','enviados')}${t.prog?' · '+t.prog+' programados':''} · ${esc(waUSD(t.usd))}</span></div><div class="lst">${ult.map(m=>`<a class="rw" href="#asistente/c/${esc(encodeURIComponent(m.conv))}"><span class="wa-code">${esc(m.codigo)}</span><span class="mn"><span class="sm" style="display:block">${esc(m.paraNombre)} · <span class="t2">${esc(waCuando(m.enviado,tz))}</span></span><span class="t2 xs" style="display:block">${esc(String(m.texto).split('\n')[0].slice(0,80))}</span></span>${CHEV}</a>`).join('')||'<div class="t3 sm" style="padding:12px 20px">Aún no hay mensajes de este evento.</div>'}</div><div class="cpad"><a class="btn s" href="#asistente/ev/${esc(encodeURIComponent(e.id))}">Abrir bandeja del evento</a></div></section>`}
function waCentralCard(){const filas=S.mesas.map(m=>[m,waTotales(x=>x.mesaId===m.id)]).filter(([,t])=>t.n||t.prog).sort((a,b)=>b[1].usd-a[1].usd);const tot=waTotales(()=>true);
 return `<section class="card wa-cen" style="margin-top:16px"><div class="ch" style="flex-wrap:wrap"><h2>WhatsApp del asistente</h2><span class="t2 sm">${pl(tot.n,'mensaje','mensajes')} · ${esc(waUSD(tot.usd))} estimado</span><span style="flex:1"></span><a class="btn s" href="#asistente">Abrir</a></div><div class="tscroll"><table class="tbl"><thead><tr><th>Mesa</th><th class="num">Enviados</th><th class="num">Gratis</th><th class="num">Costo</th></tr></thead><tbody>${filas.map(([m,t])=>`<tr style="cursor:default"><td>${esc(m.ciudad||m.nombre)}</td><td class="num">${t.n}</td><td class="num">${t.gratis}</td><td class="num">${esc(waUSD(t.usd))}</td></tr>`).join('')||'<tr><td colspan="4" class="t3">Sin mensajes todavía.</td></tr>'}</tbody></table></div></section>`}
function waNav(){const nav=$('#nav');if(nav&&!nav.querySelector('[data-v=asistente]'))nav.insertAdjacentHTML('beforeend',`<a href="#asistente" data-v="asistente">${sv18('wa',18)}Asistente de WhatsApp</a>`)}
function waDespues(){const v=view();const app=$('#app');if(!app)return;waNav();
 if(document.body.classList.contains('gate'))return;
 if(v==='evento'&&!document.body.classList.contains('pub')){const e=evento();if(e&&!evAjeno(e)){const q=app.querySelector('.evqa');if(q&&!q.querySelector('[data-wa]'))q.insertAdjacentHTML('beforeend',qrow18(`href="#asistente/ev/${esc(encodeURIComponent(e.id))}" data-wa="1"`,'wa','Mensajes del asistente','WhatsApp: conversaciones, programados y costo'));
  const st=app.querySelector('.estc');if(st&&!app.querySelector('.wa-evc')&&(aprobadoEv(e)||S.mensajes.some(m=>m.eventoId===e.id)))st.insertAdjacentHTML('afterend',waEventoCard(e))}}
 if(v==='interno'&&!enMesa()&&!app.querySelector('.wa-cen'))app.insertAdjacentHTML('beforeend',waCentralCard());
 if(v==='cartelera'&&!app.querySelector('.wa-cta')){const c=app.querySelector('.cart');if(c)c.insertAdjacentHTML('beforebegin',`<a class="wa-cta" href="#asistente-publico">${sv18('wa',20)}<span><b>¿Buscas un evento en tu ciudad?</b><span class="t2 xs">Pregúntale al asistente de WhatsApp</span></span>${CHEV}</a>`)}}

// ---------- envoltura de render() y de la hoja «Más» ----------
const renderWA0=render;
render=function(){const r=waRuta();
 if(S.loaded)waSync();
 if(!r){renderWA0();try{waDespues()}catch(err){console.warn('wa',err)}return}
 if(r.k==='pub'){document.body.classList.remove('gate');document.body.classList.add('pub');document.body.dataset.vista='asistente-publico';try{cerrarMas18()}catch(_){}
  $('#app').innerHTML=S.loaded?waPublico():'<p class="t2" style="padding:40px">Cargando…</p>';waScroll();return}
 // shell interno: se pinta con la vista #manual (barata) y luego se reemplaza el contenido; así la barra, pestañas y portal quedan como siempre
 const h=location.hash;history.replaceState(null,'','#manual');try{renderWA0()}finally{history.replaceState(null,'',h)}
 if(document.body.classList.contains('gate')||!S.loaded){waNav();return}
 document.body.dataset.vista='asistente';document.querySelectorAll('#nav a').forEach(a=>{const on=a.dataset.v==='asistente';a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});waNav();
 const nav=$('#nav [data-v=asistente]');if(nav){nav.classList.add('on');nav.setAttribute('aria-current','page')}
 $('#app').innerHTML=r.k==='chat'?waChat(r.v):waPagina(r);if(r.k==='chat')waScroll()};
const masHTML18WA=masHTML18;
masHTML18=function(){const h=masHTML18WA();const add=`<div class="shs">Asistente</div><div class="shg">${qrow18('href="#asistente"','wa','Asistente de WhatsApp','Bandeja, ventanilla del orador, sala y costos')}${qrow18('href="#asistente-publico"','cartelera','Asistente público','Lo que ve la comunidad: agenda de eventos')}</div>`;const i=h.indexOf('<div class="shs">Cuenta</div>');return i<0?h+add:h.slice(0,i)+add+h.slice(i)};

// ---------- acciones ----------
const AWA={
 waTab:el=>{S.waTab=el.dataset.id;render()},
 waF:el=>{S.waF=el.dataset.id;render()},
 waQuitarEv:()=>{S.waEv='';S.waEvR=null;location.hash='asistente'},
 waReloj:el=>{const k=el.dataset.id;const ms=S.mesas.find(m=>m.id===(waScope()||mesaId));const tz=waTz(ms);const n=waNow();let t=+n;
  if(k==='+1h')t+=36e5;else if(k==='+1d')t+=864e5;else if(k==='2130')t=+waAt(waYmd(n,tz),'21:30',tz);else if(k==='0700'){const h=waHoraL(n,tz);t=+waAt(h<7?waYmd(n,tz):addDays(waYmd(n,tz),1),'07:00',tz)}else t=Date.now();
  S.waOff=k==='real'?0:t-Date.now();ls.set('la-wa-off',String(S.waOff));const c=waSync();render();toast(k==='real'?'Reloj en hora real':'Reloj: '+waDiaTxt(waYmd(waNow(),tz))+' · '+waHM(waNow(),tz)+(c?' · '+pl(c,'cambio','cambios'):''))},
 waBtn:async el=>{const m=S.mensajes.find(x=>x.id===el.dataset.id);if(!m)return;const b=(m.botones||[])[+el.dataset.i];if(!b||m.estado==='respondido'||m.estado==='programado')return;
  if(!isDemo(m.id)&&!need())return;
  if(!['verEv','verInf','irFlyer'].includes(b.k)){waEntrada(m,b.t);waPatch('mensajes',m,{estado:'respondido',respuesta:b.t,respondido:waNow().toISOString()});mix()}
  try{const res=await waAccion(m,b);if(res&&res.r)waResponder(m,res.r,res.bts)}catch(err){waResponder(m,err.message==='sin permiso'?'Para hacerlo, inicia sesión en la plataforma.':'No pude hacerlo desde aquí. Ábrelo en la plataforma.')}
  waSync();render();waScroll()},
 waSug:el=>{const f=$('#waForm');if(!f)return;const i=$('#waIn');if(i)i.value=el.dataset.id;f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event('submit',{cancelable:true}))},
 waPedir:el=>{const e=S.eventos.find(x=>x.id===el.dataset.id);if(!e||!puede(e))return;const c=$('#waPC')?.value,it=$('#waPI')?.value,nota=$('#waPN')?.value.trim();const por=delsEv(e,c)[0]||delegado(e.mesaId,c);const r=waPedir(e,it,c,por,nota);
  toast(r.k==='ya'?'Ya lo envió el orador: se entrega desde el registro':r.k==='cola'?'Ya estaba en la cola':'Agregado a la cola del orador');render()},
 waLote:el=>{const e=S.eventos.find(x=>x.id===el.dataset.id);if(!e||!puede(e))return;const l=waLotes(waNow(),true,e.id);if(!l.length){toast('Hoy ya salió el mensaje del día');return}waGuardar(l);waDespachar(waNow());mix();render();toast('Mensaje combinado enviado al orador')},
 waCopiarT:el=>{const e=S.eventos.find(x=>x.id===el.dataset.id);if(e)copy(waTarjetaTxt(e,S.mesas.find(m=>m.id===e.mesaId)))},
 waPNG:el=>{const e=S.eventos.find(x=>x.id===el.dataset.id);if(e)waPNG(e)},
 waPubSug:el=>waPubEnviar(el.dataset.id),
 waPubFly:el=>{const e=waPubEventos().find(x=>x.id===el.dataset.id);if(!e)return;waPubAdd('yo','Ver flyer');waPubAdd('bot','Aquí está el flyer, listo para reenviar:',{evs:[e],fly:true});render();waScroll()}
};
Object.assign(A,AWA);
document.addEventListener('submit',async ev=>{const f=ev.target;if(f.id==='waPubForm'){ev.preventDefault();const i=$('#waPubIn');const t=i.value;i.value='';waPubEnviar(t);setTimeout(()=>$('#waPubIn')?.focus(),40);return}
 if(f.id!=='waForm')return;ev.preventDefault();const i=$('#waIn');const t=(i?.value||'').trim().slice(0,300);if(!t)return;const conv=f.dataset.conv;const m0=S.mensajes.find(m=>m.conv===conv);if(m0&&!isDemo(m0.id)&&!need())return;
 if(conv.startsWith('sala:')){const e=S.eventos.find(x=>x.id===conv.slice(5));if(!e)return;const cp=waSala(e)[0];const base={eventoId:e.id,mesaId:e.mesaId,para:conv,paraNombre:cp?.p.nombre||'Capitán',rol:'sala',comite:''};const mi=waEntrada(Object.assign({},base),t);
  const n=waNorm(t);const r=/como vamos|que falta|semaforo|como va/.test(n)?`«${e.nombre}»: ${waSemTxt(e,waYmd(waNow(),waTzEv(e)))}`:'Solo respondo sobre el evento: escriban «¿cómo vamos?» o «¿qué falta?». Lo demás lo resuelve el equipo aquí mismo.';waResponder(Object.assign({},base,{paraNombre:'Sala · '+e.nombre}),r)}
 else await waTexto(conv,t);
 waSync();render();waScroll();setTimeout(()=>$('#waIn')?.focus({preventScroll:true}),40)});
document.addEventListener('change',ev=>{const t=ev.target;if(t.id==='waMesaSel'){S.waMesa=t.value;S.waEv='';render()}else if(t.id==='waEvSel'){const k=t.dataset.act;S[k]=t.value;if(S.waEv&&S.waEv!==t.value){S.waEv='';S.waEvR=null;history.replaceState(null,'','#asistente')}render()}});
setInterval(()=>{if(!S.loaded||document.hidden||$('#dlg')?.open||document.activeElement?.matches?.('#app input,#app select'))return;if(waSync()){const r=waRuta();if(r&&r.k!=='pub'||!r&&['evento','interno'].includes(view()))render()}},60000);

// Acceso para pruebas automáticas (mismo estado que ya ve la página)
window.WA_API={S,WA,WA_T,sync:waSync,now:waNow,reglas:waReglas,intencion:waIntencion,pub:waPubResp,texto:waTexto,lotes:waLotes,setOff:ms=>{S.waOff=ms;ls.set('la-wa-off',String(ms))},at:waAt,tz:waTz};
