// ===== Sprint 1: Ficha del evento (túnel tipo ERP), presupuesto, aprobación de Finanzas, estados y avisos =====
const TIPOS_EV=['super-sabado','open','super-meeting','academia','seminario','basicos','master-class','panel-salud','coffee'];
const MIN_DIAS={academia:7,open:7,coffee:7,seminario:14,basicos:14,'master-class':14,'panel-salud':14,'super-meeting':21};
const ORGS=['La mesa','Gano Excel'];
const FORMATOS=['Presencial','Virtual','Híbrido'];
const MODOS=[['valor','Con valor','Cada persona paga su entrada.'],['gratis','Gratis','Entrada libre; puede pedir registro.'],['cupos','Cupos limitados','Se vende hasta llenar un número fijo de cupos.'],['2x1','Promoción 2x1','Dos personas entran con una sola entrada.']];
const MONEDAS=['COP','USD','PEN','MXN','DOP','PAB'];
const PRES_ITEMS=[['lugar','Lugar'],['sonido','Sonido y pantalla'],['refrigerio','Refrigerio'],['transporte','Transporte del orador'],['hospedaje','Hospedaje del orador'],['impresos','Impresos y publicidad'],['otros','Otros']];
const ESTADOS=['BORRADOR','PLANEACIÓN','PRODUCCIÓN','VENTA','DÍA','CIERRE','CERRADO'];
const EST_L={BORRADOR:'Borrador','PLANEACIÓN':'Planeación','PRODUCCIÓN':'Producción',VENTA:'Venta','DÍA':'Día del evento',CIERRE:'Cierre',CERRADO:'Cerrado',CANCELADO:'Cancelado'};
const EST_P={BORRADOR:'p','PLANEACIÓN':'g','PRODUCCIÓN':'g',VENTA:'h','DÍA':'h',CIERRE:'r',CERRADO:'p',CANCELADO:'v'};
const TZ_PAIS={'colombia':'America/Bogota','perú':'America/Lima','peru':'America/Lima','ecuador':'America/Guayaquil','méxico':'America/Mexico_City','mexico':'America/Mexico_City','república dominicana':'America/Santo_Domingo','panamá':'America/Panama','venezuela':'America/Caracas','chile':'America/Santiago','argentina':'America/Argentina/Buenos_Aires','bolivia':'America/La_Paz','guatemala':'America/Guatemala','costa rica':'America/Costa_Rica','puerto rico':'America/Puerto_Rico','estados unidos':'America/New_York','españa':'Europe/Madrid'};
const comitesDef=t=>t==='super-sabado'?COMITES.filter(c=>c!=='Finanzas'):COMITES.slice();
const orgDef=t=>EMPRESA.includes(t)?'Gano Excel':'La mesa';
function tzLabel(ms){const z=TZ_PAIS[String(ms?.pais||'').trim().toLowerCase()];let off='';if(z){try{off=new Intl.DateTimeFormat('es',{timeZone:z,timeZoneName:'shortOffset'}).formatToParts(new Date()).find(p=>p.type==='timeZoneName')?.value||''}catch(_){off=''}}return 'Hora de '+(ms?.ciudad||ms?.pais||'la ciudad')+(off?' ('+off.replace('GMT','GMT ')+')':'')}
const h12=hm=>{if(!/^\d\d:\d\d$/.test(hm||''))return hm||'';const [H,M]=hm.split(':').map(Number);return ((H%12)||12)+':'+pad(M)+(H<12?' a. m.':' p. m.')};
const monE=(n,cur)=>(cur||'COP')+' '+Math.round(+n||0).toLocaleString('es-CO');
const needM=m=>(m&&isDemo(m.id))||need();
const nuevoFlujo=e=>!!(e&&e.estado);
const aprobadoEv=e=>!!e&&!['BORRADOR','CANCELADO'].includes(e.estado);
const tareaHecha=(e,t)=>S.tareas.some(x=>x.eventoId===e.id&&x.titulo===t&&x.estado==='hecho');
const oradorOK=e=>nuevoFlujo(e)?!!e.oradorConfirmado:(!!e.oradorConfirmado||tareaHecha(e,'Oradores confirmados'));
const flyerOK=e=>!comitesEv(e).includes('Comunicaciones')||tareaHecha(e,'Flyer del evento listo');
const faltaVenta=e=>[oradorOK(e)?'':'orador confirmado',flyerOK(e)?'':'flyer aprobado'].filter(Boolean);
function fichaFalta(e){const f=[];if(!e.tipo)f.push('tipo de evento');if(!e.organizador)f.push('organizador');if(!e.formato)f.push('formato');if(!e.fecha)f.push('fecha');if(!e.horaInicio)f.push('hora de inicio');
 if(e.formato!=='Virtual'){if(!e.lugar)f.push('lugar');if(!(+e.capacidad>0))f.push('capacidad')}else if(!e.lugar)f.push('enlace o plataforma');
 if(!(+e.meta>0))f.push('meta de asistentes');if(!e.modo)f.push('modo de boletería');if(e.modo&&e.modo!=='gratis'&&!(+e.precio>0))f.push('precio');if(e.modo==='cupos'&&!(+e.cupos>0))f.push('número de cupos');
 if(!e.orador)f.push('orador titular');if(!e.capitanEv)f.push('capitán del evento');if(!(e.comites||[]).length)f.push('comités');if(!e.presupuesto?.listo)f.push('presupuesto');return f}
const presTotal=e=>PRES_ITEMS.reduce((a,[k])=>a+(+(e.presupuesto?.items?.[k])||0),0);
function equilibrio(e){const tot=presTotal(e);const p=+e.precio||0;const per=e.modo==='2x1'?2:1;
 if(e.modo==='gratis'||!p)return{tot,ent:null,per:null,k:tot?'w':'h',msg:tot?'Entrada gratis: el costo no se recupera con boletería. Define quién lo cubre.':'Sin costos ni boletería.'};
 const ent=Math.ceil(tot/p);const pers=ent*per;const cap=e.modo==='cupos'?+e.cupos||0:+e.capacidad||0;const meta=+e.meta||0;
 let k='h',msg='La meta cubre los costos.';if(cap&&pers>cap){k='v';msg='No alcanza: necesitas más personas que la capacidad'+(e.modo==='cupos'?' (cupos)':'')+'.'}else if(meta&&pers>meta){k='w';msg='La meta no cubre los costos. Sube la meta o el precio, o baja costos.'}
 return{tot,ent,per:pers,k,msg,cap,meta}}
function estadoEv(e){
 if(!e)return{k:'BORRADOR',falta:[]};
 if(e.estado==='CANCELADO')return{k:'CANCELADO',falta:[]};
 if(e.estado==='BORRADOR'){const fal=fichaFalta(e);return{k:'BORRADOR',falta:fal,sub:e.envioFinanzas?'Esperando aprobación de Finanzas':fal.length?'Ficha incompleta':'Lista para enviar a Finanzas'}}
 if(e.estado==='CERRADO')return{k:'CERRADO',falta:[]};
 const hoy=today();const ts=S.tareas.filter(t=>t.eventoId===e.id);const fv=faltaVenta(e);
 if(!ts.length)return{k:'PLANEACIÓN',falta:fv,sub:'Creando tareas…'};
 const f=faseEv(e);
 if(f.i>=FASES.length)return{k:'CERRADO',falta:[]};
 if(e.fecha<hoy)return{k:'CIERRE',falta:[]};
 if(e.fecha===hoy||f.i===3)return{k:'DÍA',falta:[]};
 if(f.i===4)return{k:'CIERRE',falta:[]};
 if(f.i===0)return{k:'PLANEACIÓN',falta:fv};
 return fv.length?{k:'PRODUCCIÓN',falta:fv}:{k:'VENTA',falta:[]};
}
const publicable=e=>aprobadoEv(e)&&['VENTA','DÍA'].includes(estadoEv(e).k);
const estPill=e=>{const s=estadoEv(e);return `<span class="pill p-${EST_P[s.k]}">${esc(EST_L[s.k])}${s.k==='BORRADOR'&&e.envioFinanzas?' · por aprobar':''}</span>`};

// ---------- asistente (wizard) ----------
const WZ=[
 {t:'Tipo de evento',d:'¿Qué evento vas a hacer?'},
 {t:'Organizador',d:'¿Quién organiza?'},
 {t:'Formato',d:'¿Cómo se hace?'},
 {t:'Fecha y hora',d:'¿Cuándo es?'},
 {t:'Lugar',d:'¿Dónde es?'},
 {t:'Meta y boletería',d:'¿Cuántos esperan y cuánto cuesta?'},
 {t:'Orador',d:'¿Quién habla?'},
 {t:'Equipo',d:'¿Quién lo saca adelante?'},
 {t:'Presupuesto',d:'¿Cuánto cuesta?'},
 {t:'Revisar y enviar',d:'Revisa y envía a Finanzas.'}
];
const opt=(name,val,cur,title,desc)=>`<label class="wopt"><input type="radio" name="${name}" value="${esc(val)}" ${cur===val?'checked':''}><span><b>${esc(title)}</b>${desc?`<span class="t2 xs" style="display:block">${esc(desc)}</span>`:''}</span></label>`;
const wf=(k,l,v,t='text',x='')=>`<div class="field"><label for="w_${k}">${esc(l)}</label><input id="w_${k}" type="${t}" value="${esc(v??'')}" ${t==='number'?'min="0" step="any" inputmode="decimal"':''} ${x}></div>`;
function autoNombre(e){return (CATALOGO[e.tipo]?.n||'Evento')+(e.fecha?' · '+MESL[+e.fecha.slice(5,7)-1].replace(/^./,c=>c.toUpperCase()):'')}
function avisoPlazo(e){const min=MIN_DIAS[e.tipo];if(!min||!e.fecha)return '';const d=diff(e.fecha,today());if(d<0)return `<div class="wwarn v">Esa fecha ya pasó.</div>`;return d<min?`<div class="wwarn">Faltan ${pl(d,'día','días')}. Un ${esc(CATALOGO[e.tipo]?.n||'evento')} necesita al menos ${min} días de preparación. Puedes seguir, pero varias tareas nacen atrasadas.</div>`:`<div class="wok">Buen plazo: ${pl(d,'día','días')} para preparar (mínimo ${min}).</div>`}
function equiHTML(e){const q=equilibrio(e);return `<div class="weq ${q.k}"><div style="display:flex;justify-content:space-between;gap:12px"><span>Total</span><b>${esc(monE(q.tot,e.moneda))}</b></div>${q.ent!=null?`<div style="display:flex;justify-content:space-between;gap:12px;margin-top:6px"><span>Punto de equilibrio</span><b>${pl(q.ent,'entrada','entradas')}${e.modo==='2x1'?' · '+q.per+' personas':''}</b></div><div class="t2 xs" style="margin-top:4px">Meta: ${num(q.meta)} personas${q.cap?' · Capacidad: '+num(q.cap):''}${e.modo==='2x1'?' · cuenta 2 personas por entrada':''}</div>`:''}<div class="sm" style="margin-top:8px;font-weight:600">${esc(q.msg)}</div></div>`}
function resumenFicha(e){const ms=S.mesas.find(m=>m.id===e.mesaId);const cap=S.personas.find(p=>p.id===e.capitanEv);const md=MODOS.find(m=>m[0]===e.modo);
 const rows=[['Evento',CATALOGO[e.tipo]?.n],['Nombre',e.nombre],['Organiza',e.organizador],['Formato',e.formato],['Fecha',e.fecha?fdate(e.fecha):''],['Apertura',h12(e.horaApertura)],['Inicio',e.hora],['Zona horaria',e.tz||tzLabel(ms)],['Lugar',e.lugar],['Dirección',jn(e.direccion,e.piso?'piso '+e.piso:'').replace(/&amp;/g,'&')],['Capacidad',e.capacidad?num(+e.capacidad):''],['Meta',e.meta?pl(+e.meta,'persona','personas'):''],['Boletería',md?md[1]+(e.modo!=='gratis'&&e.precio?' · '+monE(e.precio,e.moneda):'')+(e.modo==='cupos'&&e.cupos?' · '+e.cupos+' cupos':''):''],['Orador titular',e.orador?e.orador+(e.visita?' (Visita)':''):''],['Suplente',e.oradorSuplente],['Capitán del evento',cap?.nombre],['Comités',(e.comites||[]).join(', ')]];
 return `<div class="fg">${rows.map(([k,v])=>`<div><div class="t2 xs">${esc(k)}</div><div>${v?esc(v):'<span class="t3">—</span>'}</div></div>`).join('')}</div>`}
function wzBody(e,p){const ms=S.mesas.find(m=>m.id===e.mesaId);
 if(p===0)return `<div class="wopts">${TIPOS_EV.map(t=>opt('tipo',t,e.tipo,CATALOGO[t].n,(CATALOGO[t].d||'')+(MIN_DIAS[t]?' Mínimo '+MIN_DIAS[t]+' días.':''))).join('')}</div>${wf('nombre','Nombre que verá el público',e.nombre||'','text','placeholder="Se arma solo con el tipo y el mes"')}`;
 if(p===1)return `<div class="wopts">${opt('organizador','La mesa',e.organizador,'La mesa','La mesa produce el evento completo.')}${opt('organizador','Gano Excel',e.organizador,'La compañía Gano Excel','La mesa apoya: oradores, atención al orador y parte de logística.')}</div>`;
 if(p===2)return `<div class="wopts">${opt('formato','Presencial',e.formato,'Presencial','En un salón.')}${opt('formato','Virtual',e.formato,'Virtual','Por Zoom, Meet o transmisión.')}${opt('formato','Híbrido',e.formato,'Híbrido','En salón y transmitido.')}</div>`;
 if(p===3)return `${wf('fecha','Fecha',e.fecha||'','date',`min="${today()}"`)}<div class="g2w">${wf('horaApertura','Apertura de puertas',e.horaApertura||'','time')}${wf('horaInicio','Inicio',e.horaInicio||'','time')}</div><div class="t2 sm">🕒 ${esc(tzLabel(ms))}</div><div id="wPlazo">${avisoPlazo(e)}</div>`;
 if(p===4){const v=e.formato==='Virtual';return `${wf('lugar',v?'Plataforma o enlace':'Lugar',e.lugar||'','text',v?'placeholder="Zoom, Meet, YouTube…"':'placeholder="Ej: Hotel Dann, salón Rubí"')}${v?'':`${wf('direccion','Dirección',e.direccion||'')}<div class="g2w">${wf('piso','Piso o salón',e.piso||'')}${wf('capacidad','Capacidad (personas)',e.capacidad||'','number')}</div>`}<div class="t3 xs">Pronto podrás elegir el lugar de un directorio de salones.</div>`}
 if(p===5)return `${wf('meta','Meta de asistentes',e.meta||'','number')}<div class="field"><span class="lb" style="display:block;font-size:13px;font-weight:500;margin-bottom:6px">Boletería</span><div class="wopts">${MODOS.map(([k,l,d])=>opt('modo',k,e.modo,l,d)).join('')}</div></div><div id="wPrecio" ${e.modo==='gratis'?'hidden':''}><div class="g2w">${wf('precio','Precio por entrada',e.precio||'','number')}<div class="field"><label for="w_moneda">Moneda</label><select id="w_moneda">${MONEDAS.map(m=>`<option ${(e.moneda||'COP')===m?'selected':''}>${m}</option>`).join('')}</select></div></div></div><div id="wCupos" ${e.modo==='cupos'?'':'hidden'}>${wf('cupos','Número de cupos',e.cupos||'','number')}</div>`;
 if(p===6){const dl=S.oradores.length?`<datalist id="dlOrW">${S.oradores.map(o=>`<option value="${esc(oraNombre(o))}">${esc(jn(o.rango,o.ciudad,o.pais).replace(/&amp;/g,'&'))}</option>`).join('')}</datalist>`:'';const x=S.oradores.length?'list="dlOrW" placeholder="Escribe o elige de la base de oradores"':'placeholder="Nombre del orador"';
  return `${dl}${wf('orador','Orador titular',e.orador||'','text',x)}${wf('oradorSuplente','Orador suplente',e.oradorSuplente||'','text',x)}<label class="wopt"><input type="checkbox" id="w_visita" ${e.visita?'checked':''}><span><b>Viene de otra ciudad (Visita)</b><span class="t2 xs" style="display:block">Atención al orador organiza transporte y hospedaje.</span></span></label>`}
 if(p===7){const g=S.personas.filter(x=>x.mesaId===e.mesaId);const cs=e.comites||comitesDef(e.tipo);
  return `<div class="field"><label for="w_capitanEv">Capitán del evento</label><select id="w_capitanEv"><option value="">Elige…</option>${g.filter(x=>LIDER.includes(x.rol)||x.rol==='Coordinador de comité').concat(g.filter(x=>!(LIDER.includes(x.rol)||x.rol==='Coordinador de comité'))).map(x=>`<option value="${esc(x.id)}" ${e.capitanEv===x.id?'selected':''}>${esc(x.nombre)} · ${esc(x.rol)}</option>`).join('')}</select></div>
  <div class="field"><span class="lb" style="display:block;font-size:13px;font-weight:500;margin-bottom:6px">Comités que participan</span><div class="cklist">${COMITES.map(c=>`<label class="ckrow"><input type="checkbox" name="wcom" value="${esc(c)}" ${cs.includes(c)?'checked':''}><span>${esc(c)}</span></label>`).join('')}</div><div class="hp">${e.tipo==='super-sabado'?'En Súper Sábado Finanzas no participa: la boletería es de la compañía.':'Si la mesa es pequeña, desmarca los comités que no tienes.'}</div></div>`}
 if(p===8){const it=e.presupuesto?.items||{};return `<div class="t2 sm">Valores en ${esc(e.moneda||'COP')}. Escribe 0 si no aplica.</div><div class="wpres">${PRES_ITEMS.map(([k,l])=>`<label class="wpr"><span>${esc(l)}${(k==='transporte'||k==='hospedaje')&&!e.visita?' <span class="t3 xs">(si viene de otra ciudad)</span>':''}</span><input id="wp_${k}" type="number" min="0" step="any" inputmode="decimal" value="${esc(it[k]??'')}" placeholder="0"></label>`).join('')}</div>${wf('presNota','Nota para Finanzas (opcional)',e.presupuesto?.nota||'')}<div id="wEq">${equiHTML(e)}</div>`}
 const fal=fichaFalta(e);
 return `${resumenFicha(e)}<div class="eb" style="margin-top:6px">Presupuesto</div>${equiHTML(e)}${avisoPlazo(e)}${fal.length?`<div class="wwarn v">Falta: ${esc(fal.join(', '))}.</div>`:`<div class="wok">La ficha está completa. Al enviarla, Finanzas la aprueba y el evento pasa a Planeación con sus tareas.</div>`}${e.devuelto?`<div class="wwarn">Finanzas la devolvió: «${esc(e.devuelto.nota||'sin nota')}» · ${esc(e.devuelto.por||'')}</div>`:''}`;
}
function wzLeer(){const W=S.wz;if(!W)return;const e=W.e;const f=$('#dlgForm');const v=k=>{const el=$('#w_'+k);return el?el.value.trim():undefined};const r=n=>f.querySelector(`input[name=${n}]:checked`)?.value;
 const p=W.p;
 if(p===0){const prev=autoNombre(e);const t=r('tipo');if(t&&t!==e.tipo){e.tipo=t;e.organizador=e.organizadorTocado?e.organizador:orgDef(t);if(!e.comitesTocados)e.comites=comitesDef(t)}const n=v('nombre');if(!n||n===prev){e.nombreAuto=true;e.nombre=autoNombre(e)}else{e.nombreAuto=false;e.nombre=n}}
 if(p===1){const o=r('organizador');if(o){e.organizador=o;e.organizadorTocado=true}}
 if(p===2){const o=r('formato');if(o)e.formato=o}
 if(p===3){e.fecha=v('fecha')||'';e.horaApertura=v('horaApertura')||'';e.horaInicio=v('horaInicio')||'';e.hora=h12(e.horaInicio);if(e.nombreAuto!==false)e.nombre=autoNombre(e)}
 if(p===4){e.lugar=v('lugar')||'';e.lugarId=e.lugarId||'';if(e.formato!=='Virtual'){e.direccion=v('direccion')||'';e.piso=v('piso')||'';e.capacidad=+v('capacidad')||0}}
 if(p===5){e.meta=+v('meta')||0;e.modo=r('modo')||e.modo||'';e.precio=e.modo==='gratis'?0:(+v('precio')||0);e.moneda=v('moneda')||e.moneda||'COP';e.cupos=e.modo==='cupos'?(+v('cupos')||0):0}
 if(p===6){e.orador=v('orador')||'';e.oradorSuplente=v('oradorSuplente')||'';e.visita=!!$('#w_visita')?.checked;const o1=oraPorNombre(e.orador),o2=oraPorNombre(e.oradorSuplente);e.oradorId=o1?.id||'';e.oradorSuplenteId=o2?.id||''}
 if(p===7){e.capitanEv=v('capitanEv')||'';const cs=[...f.querySelectorAll('input[name=wcom]:checked')].map(x=>x.value);if(cs.join()!==(e.comites||[]).join())e.comitesTocados=true;e.comites=cs}
 if(p===8){const items={};PRES_ITEMS.forEach(([k])=>{items[k]=+($('#wp_'+k)?.value||0)||0});e.presupuesto={items,total:PRES_ITEMS.reduce((a,[k])=>a+items[k],0),nota:v('presNota')||'',listo:true}}
}
function wzValida(e,p){
 if(p===0&&!e.tipo)return 'Elige el tipo de evento.';
 if(p===1&&!e.organizador)return 'Elige quién organiza.';
 if(p===2&&!e.formato)return 'Elige el formato.';
 if(p===3){if(!e.fecha)return 'Pon la fecha.';if(!e.horaInicio)return 'Pon la hora de inicio.';if(e.horaApertura&&e.horaApertura>e.horaInicio)return 'La apertura debe ser antes del inicio.'}
 if(p===4){if(!e.lugar)return e.formato==='Virtual'?'Escribe la plataforma o el enlace.':'Escribe el lugar.';if(e.formato!=='Virtual'&&!(e.capacidad>0))return 'Pon la capacidad del lugar.'}
 if(p===5){if(!(e.meta>0))return 'Pon la meta de asistentes.';if(!e.modo)return 'Elige el modo de boletería.';if(e.modo!=='gratis'&&!(e.precio>0))return 'Pon el precio.';if(e.modo==='cupos'&&!(e.cupos>0))return 'Pon el número de cupos.'}
 if(p===6&&!e.orador)return 'Escribe el orador titular.';
 if(p===7){if(!e.capitanEv)return 'Elige el capitán del evento.';if(!(e.comites||[]).length)return 'Marca al menos un comité.'}
 return '';
}
function wzEntradas(e){const p=+e.precio||0;if(e.modo==='gratis')return [{nombre:'Entrada libre',precio:0,personas:1}];if(e.modo==='2x1')return [{nombre:'Entrada general',precio:p,personas:1},{nombre:'Promoción 2x1',precio:p,personas:2}];return [{nombre:e.modo==='cupos'?'Cupo':'Entrada general',precio:p,personas:1}]}
async function wzGuardar(){const W=S.wz;if(!W)return;const e=W.e;e.fichaPaso=W.p;e.estado=e.estado||'BORRADOR';e.entradas=wzEntradas(e);e.cupo=e.modo==='cupos'?(+e.cupos||0):(+e.capacidad||+e.meta||0);e.tz=tzLabel(S.mesas.find(m=>m.id===e.mesaId));e.actualizado=new Date().toISOString();
 const o=Object.assign({},e);delete o.id;await put('eventos',W.id,o);W.guardado=true}
function wzPintar(){const W=S.wz;const e=W.e;const p=W.p;const f=$('#dlgForm');const n=WZ.length;
 f.innerHTML=`<div class="wzh"><div style="display:flex;align-items:center;gap:8px"><span class="eb g" style="flex:1">Ficha del evento · paso ${p+1} de ${n}</span><button type="button" class="btn s gh" data-wz="salir">Guardar y salir</button></div><div class="wzbar" role="progressbar" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${p+1}" aria-label="Avance de la ficha"><i style="width:${(p+1)/n*100}%"></i></div><h2 id="dlgT" style="font-size:22px;margin-top:14px">${esc(WZ[p].d)}</h2><div class="t2 xs">${esc(WZ[p].t)}${e.tipo&&p?' · '+esc(CATALOGO[e.tipo]?.n||''):''}</div></div>
 <div class="dbd wzb">${wzBody(e,p)}<div class="err" id="wErr" role="alert" style="color:var(--bad);font-size:13px"></div></div>
 <div class="df wzf">${p?'<button type="button" class="btn" data-wz="atras">Atrás</button>':'<button type="button" class="btn gh" data-wz="salir">Cancelar</button>'}<span style="flex:1"></span>${p<n-1?`<button type="submit" class="btn pri">Siguiente</button>`:(e.envioFinanzas?`<button type="button" class="btn pri" data-wz="salir">Listo</button>`:`<button type="submit" class="btn pri" ${fichaFalta(e).length?'disabled':''}>Enviar a Finanzas</button>`)}</div>`;
 const b=f.querySelector('.wzb');if(b)b.scrollTop=0;
}
async function wzIr(d){const W=S.wz;wzLeer();if(d>0){const er=wzValida(W.e,W.p);if(er){$('#wErr').textContent=er;return}}
 const n=WZ.length;
 if(d>0&&W.p===n-1){await wzEnviar();return}
 W.p=Math.max(0,Math.min(n-1,W.p+d));
 try{if(d>0||W.guardado)await wzGuardar()}catch(err){toast('No se pudo guardar el borrador.')}
 wzPintar()}
async function wzEnviar(){const W=S.wz;const e=W.e;const fal=fichaFalta(e);if(fal.length){$('#wErr').textContent='Falta: '+fal.join(', ');return}
 const ms=S.mesas.find(m=>m.id===e.mesaId);const yo0=yoMesa(ms);e.envioFinanzas={por:yo0?.nombre||capitan(e.mesaId)?.nombre||'Capitán',cuando:new Date().toISOString()};delete e.devuelto;
 try{await wzGuardar();$('#dlg').close();S.wz=null;eventoId=W.id;ls.set('la-evento',W.id);S.evTab='checklist';location.hash='evento';render();toast('Enviado a Finanzas para aprobar')}catch(err){toast('No se pudo enviar. Intenta de nuevo.')}}
function wzSalir(){const W=S.wz;wzLeer();const done=()=>{$('#dlg').close();S.wz=null;render()};
 if(W&&W.e.tipo){wzGuardar().then(()=>{toast('Borrador guardado');if(!W.ya){eventoId=W.id;ls.set('la-evento',W.id);location.hash='evento'}done()}).catch(()=>{toast('No se pudo guardar el borrador.');done()})}else done()}
const yoMesa=ms=>{if(!ms)return null;const id=ls.get('la-yo-'+ms.id);return S.personas.find(p=>p.id===id&&p.mesaId===ms.id)};
function abrirFicha(ev,paso){const m=ev?S.mesas.find(x=>x.id===ev.mesaId):mesa();if(!m){toast('Elige una mesa primero.');return}if(!needM(m))return;
 const id=ev?ev.id:(isDemo(m.id)?'demo-':'')+uid();
 const e=ev?Object.assign({},ev):{mesaId:m.id,estado:'BORRADOR',creado:today(),tareasCreadas:false,delegados:{},capitanEv:capitan(m.id)?.id||'',moneda:'COP',lugarId:'',oradorConfirmado:false,nombreAuto:true};
 S.wz={id,e,p:paso!=null?paso:(ev?Math.min(ev.fichaPaso||0,WZ.length-1):0),ya:!!ev,guardado:!!ev};
 const d=$('#dlg');d.classList.add('wzd');$('#dlgForm').onsubmit=null;wzPintar();if(!d.open)d.showModal()}
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-wz]');if(!b||!S.wz)return;ev.preventDefault();const a=b.dataset.wz;if(a==='atras')wzIr(-1);else if(a==='salir')wzSalir()});
document.addEventListener('submit',ev=>{if(ev.target.id!=='dlgForm'||!S.wz)return;ev.preventDefault();ev.stopImmediatePropagation();wzIr(1)},true);
document.addEventListener('change',ev=>{if(!S.wz||!ev.target.closest('#dlgForm'))return;const W=S.wz;const t=ev.target;
 if(t.type==='radio'&&W.p===0){wzLeer();const n=$('#w_nombre');if(n&&W.e.nombreAuto)n.value=W.e.nombre;return}
 if(t.type==='radio'&&(W.p===1||W.p===2)){wzLeer();setTimeout(()=>{if(S.wz===W)wzIr(1)},160);return}
 if(t.name==='modo'){wzLeer();const pr=$('#wPrecio'),cu=$('#wCupos');if(pr)pr.hidden=W.e.modo==='gratis';if(cu)cu.hidden=W.e.modo!=='cupos'}});
document.addEventListener('input',ev=>{if(!S.wz||!ev.target.closest('#dlgForm'))return;const W=S.wz;
 if(W.p===3&&ev.target.id==='w_fecha'){wzLeer();const x=$('#wPlazo');if(x)x.innerHTML=avisoPlazo(W.e)}
 if(W.p===8){wzLeer();const x=$('#wEq');if(x)x.innerHTML=equiHTML(W.e)}
 const er=$('#wErr');if(er)er.textContent=''});
$('#dlg').addEventListener('close',()=>{$('#dlg').classList.remove('wzd');if(S.wz){S.wz=null}});
$('#dlg').addEventListener('cancel',ev=>{if(S.wz){ev.preventDefault();wzSalir()}});

// ---------- aprobación, orador, avisos ----------
const tareaId=(e,c,t)=>{const x=(CHECK[c]||[]).find(([n])=>n===t);return x?e.id+'-'+c.slice(0,3)+'-'+t.length+x[1]:''};
function aprobadores(mid){return S.personas.filter(p=>p.mesaId===mid&&(p.comite==='Finanzas'||p.rol==='Capitán'||p.rol==='Subcapitán')).sort((a,b)=>(a.comite==='Finanzas'?0:1)-(b.comite==='Finanzas'?0:1))}
function quienForm(e,titulo,boton,nota,cb){const ps=aprobadores(e.mesaId);const yo0=yoMesa(S.mesas.find(m=>m.id===e.mesaId));const opts=ps.map(p=>p.nombre+' · '+(p.comite==='Finanzas'&&!LIDER.includes(p.rol)?'Finanzas':p.rol));const def=yo0&&ps.includes(yo0)?opts[ps.indexOf(yo0)]:opts[0];
 form(titulo,[{k:'quien',l:'¿Quién lo hace?',opts:opts.length?opts:['Capitán · Capitán'],v:def,hp:'Queda registrado con fecha y hora.'}].concat(nota?[{k:'nota',l:nota,req:1}]:[]),boton,async o=>{const i=opts.indexOf(o.quien);const p=ps[i];await cb({por:p?.nombre||'Capitán',rol:p?(p.comite==='Finanzas'&&!LIDER.includes(p.rol)?'Finanzas':p.rol):'Capitán',cuando:new Date().toISOString()},o.nota)})}
function textoAviso(e,c){const n=S.tareas.filter(t=>t.eventoId===e.id&&t.comite===c&&t.estado!=='hecho').sort((a,b)=>a.vence<b.vence?-1:1);const t0=n[0];
 return `Hola, delegado de ${c}: se lanzó «${e.nombre}» (${fdate(e.fecha)}${e.hora?', '+e.hora:''}${e.lugar?', '+e.lugar:''}). Tienes ${pl(n.length,'tarea','tareas')} en la plataforma${t0?`; la primera, «${t0.titulo}», vence el ${fdate(t0.vence)}`:''}. Revisa los detalles en la plataforma y avísame por aquí si necesitas ayuda.`}
async function aprobarEv(e,q){
 await upd('eventos',e.id,{estado:'PLANEACIÓN',aprobado:q});
 const e2=Object.assign({},e,{estado:'PLANEACIÓN',aprobado:q});
 if(!S.tareas.some(t=>t.eventoId===e.id))await crearTareas(e2);
 if(comitesEv(e2).includes('Finanzas')){const id=tareaId(e2,'Finanzas','Presupuesto aprobado');if(id&&S.tareas.some(t=>t.id===id))await upd('tareas',id,{estado:'hecho',cambio:q.cuando,por:q.por})}
 const creado=new Date().toISOString();
 for(const c of comitesEv(e2)){const co=delegado(e2.mesaId,c);await put('avisos',(isDemo(e2.mesaId)?'demo-':'')+uid(),{eventoId:e2.id,mesaId:e2.mesaId,comite:c,para:'delegado de la semana',copia:'coordinador',copiaNombre:co?.nombre||'',texto:textoAviso(e2,c),creado})}
}
async function confirmarOrador(e,q){await upd('eventos',e.id,{oradorConfirmado:true,oradorConfirmadoPor:q});const id=tareaId(e,'Oradores','Oradores confirmados');if(id&&S.tareas.some(t=>t.id===id&&t.estado!=='hecho'))await upd('tareas',id,{estado:'hecho',cambio:q.cuando,por:q.por})}
const A6={
 nuevoEvento:()=>abrirFicha(null),
 seguirFicha:el=>{const e=S.eventos.find(x=>x.id===el.dataset.id);if(e)abrirFicha(e,el.dataset.p!=null?+el.dataset.p:null)},
 aprobarEv:el=>{const e=S.eventos.find(x=>x.id===el.dataset.id);if(!e||!needM(S.mesas.find(m=>m.id===e.mesaId)))return;
  quienForm(e,'Aprobar presupuesto · '+e.nombre,'Aprobar y lanzar',null,async q=>{await aprobarEv(e,q);toast('Aprobado. Avisos enviados a los comités')})},
 devolverEv:el=>{const e=S.eventos.find(x=>x.id===el.dataset.id);if(!e||!needM(S.mesas.find(m=>m.id===e.mesaId)))return;
  quienForm(e,'Devolver ficha · '+e.nombre,'Devolver al capitán','¿Qué hay que corregir?',async (q,nota)=>{await upd('eventos',e.id,{envioFinanzas:null,devuelto:Object.assign(q,{nota})});toast('Ficha devuelta con tu nota')})},
 oradorOk:el=>{const e=S.eventos.find(x=>x.id===el.dataset.id);if(!e||!needM(S.mesas.find(m=>m.id===e.mesaId)))return;const ps=S.personas.filter(p=>p.mesaId===e.mesaId&&(p.comite==='Oradores'||LIDER.includes(p.rol)));
  form('Marcar orador confirmado',[{k:'quien',l:'¿Quién confirma? (comité de Oradores)',opts:ps.length?ps.map(p=>p.nombre):['Comité de Oradores']},{k:'orador',l:'Orador confirmado',v:e.orador,req:1}],'Confirmar orador',async o=>{const q={por:o.quien,cuando:new Date().toISOString()};if(o.orador&&o.orador!==e.orador)await upd('eventos',e.id,{orador:o.orador});await confirmarOrador(e,q);toast('Orador confirmado')})},
 cancelarEv:el=>{const e=S.eventos.find(x=>x.id===el.dataset.id);if(!e||!needM(S.mesas.find(m=>m.id===e.mesaId)))return;
  form('Cancelar evento',[{k:'motivo',l:'Motivo',req:1}],'Cancelar evento',async o=>{await upd('eventos',e.id,{estado:'CANCELADO',cancelado:{motivo:o.motivo,cuando:new Date().toISOString()}});toast('Evento cancelado')})},
 reactivarEv:el=>{const e=S.eventos.find(x=>x.id===el.dataset.id);if(!e||!needM(S.mesas.find(m=>m.id===e.mesaId)))return;upd('eventos',e.id,{estado:e.aprobado?'PLANEACIÓN':'BORRADOR',cancelado:null}).then(()=>toast('Evento reactivado'))}
};

// ---------- vistas ----------
function estadoBar(e){const s=estadoEv(e);const i=ESTADOS.indexOf(s.k);
 return `<div class="estb" role="list" aria-label="Estado del evento">${ESTADOS.map((k,j)=>`<span role="listitem" class="es${s.k==='CANCELADO'?'':j<i?' ok':j===i?' cur':''}">${esc(EST_L[k])}</span>`).join('')}</div>`}
function avisosCard(e){const av=S.avisos.filter(a=>a.eventoId===e.id).sort((a,b)=>a.comite<b.comite?-1:1);if(!av.length)return '';
 return `<section class="card" style="margin-top:16px"><div class="ch"><h2>Avisos enviados</h2><span class="t2 sm">${pl(av.length,'mensaje de WhatsApp','mensajes de WhatsApp')} · ${esc(hace(av[0].creado))}</span></div><div class="lst">${av.map(a=>`<div class="rw" style="cursor:default;align-items:flex-start"><span class="pill p-h" style="padding:0 6px" aria-hidden="true"></span><span class="mn"><span class="t2 xs" style="display:block"><b style="color:var(--t1);font-weight:600">${esc(a.comite)}</b> · para ${esc(a.para)} · copia al ${esc(a.copia)}${a.copiaNombre?' ('+esc(a.copiaNombre)+')':''}</span><span class="sm" style="display:block;margin-top:2px">${esc(a.texto)}</span></span></div>`).join('')}</div><p class="t3 xs" style="padding:0 20px 14px;margin:0">Prototipo: quedan registrados aquí. En producción salen por WhatsApp.</p></section>`}
function estadoCard(e){const s=estadoEv(e);let body='';const id=esc(e.id);
 if(s.k==='CANCELADO')body=`<div class="sm">Cancelado${e.cancelado?.motivo?': '+esc(e.cancelado.motivo):''}.</div><button class="btn s" style="margin-top:10px" data-a="reactivarEv" data-id="${id}">Reactivar</button>`;
 else if(s.k==='BORRADOR'){
  if(e.envioFinanzas)body=`<div class="sm">Enviado a Finanzas por <b>${esc(e.envioFinanzas.por)}</b> ${esc(hace(e.envioFinanzas.cuando))}. Lo aprueba el comité de Finanzas o el capitán.</div><div class="wbtns"><button class="btn pri" data-a="aprobarEv" data-id="${id}">Aprobar y lanzar</button><button class="btn" data-a="devolverEv" data-id="${id}">Devolver con nota</button><button class="btn gh" data-a="seguirFicha" data-id="${id}" data-p="9">Ver ficha</button></div>`;
  else body=`${e.devuelto?`<div class="wwarn">Finanzas la devolvió: «${esc(e.devuelto.nota||'')}» · ${esc(e.devuelto.por||'')}</div>`:''}<div class="sm">${s.falta.length?'Falta: '+esc(s.falta.join(', '))+'.':'La ficha está completa. Revisa el presupuesto y envíala a Finanzas.'}</div><div class="wbtns"><button class="btn pri" data-a="seguirFicha" data-id="${id}">${s.falta.length?'Continuar ficha':'Revisar y enviar'}</button></div>`;
 }else{
  const ap=e.aprobado?`<div class="t2 xs">Aprobado por ${esc(e.aprobado.por)}${e.aprobado.rol?' ('+esc(e.aprobado.rol)+')':''} ${esc(hace(e.aprobado.cuando))}.</div>`:'';
  const fv=faltaVenta(e);
  const gate=['PLANEACIÓN','PRODUCCIÓN'].includes(s.k)?(fv.length?`<div class="wwarn" style="margin-top:10px"><b>Para pasar a Venta y publicar en la Cartelera falta:</b> ${esc(fv.join(', '))}.</div>`:`<div class="wok" style="margin-top:10px">Orador confirmado y flyer aprobado. ${s.k==='PLANEACIÓN'?'Al cerrar Planeación pasa a Venta.':''}</div>`):s.k==='VENTA'?'<div class="wok" style="margin-top:10px">Publicado en la Cartelera y a la venta.</div>':'';
  body=`${ap}${gate}<div class="wbtns">${!oradorOK(e)?`<button class="btn s" data-a="oradorOk" data-id="${id}">Marcar orador confirmado</button>`:`<span class="t2 xs">✓ Orador confirmado${e.oradorConfirmadoPor?' por '+esc(e.oradorConfirmadoPor.por):''}</span>`}${!flyerOK(e)?`<button class="btn s gh" data-a="evTab" data-id="flyer">Ir al flyer</button>`:''}${['CERRADO','CIERRE'].includes(s.k)?'':`<button class="btn s gh" style="color:var(--bad)" data-a="cancelarEv" data-id="${id}">Cancelar evento</button>`}</div>`;
 }
 return `<section class="card estc" style="margin-top:16px"><div class="ch" style="flex-wrap:wrap"><h2>Estado</h2>${estPill(e)}${s.sub?`<span class="t2 sm">${esc(s.sub)}</span>`:''}</div><div class="cpad">${estadoBar(e)}<div style="margin-top:12px">${body}</div></div></section>`}
function presCard(e){if(!e.presupuesto)return '';const it=e.presupuesto.items||{};
 return card('Presupuesto',e.moneda||'COP',`<div class="wpres ro">${PRES_ITEMS.filter(([k])=>+it[k]).map(([k,l])=>`<div class="wpr"><span>${esc(l)}</span><b>${esc(monE(it[k],e.moneda))}</b></div>`).join('')||'<div class="t3 sm">Sin costos.</div>'}</div>${e.presupuesto.nota?`<div class="t2 sm" style="margin:8px 0">Nota: ${esc(e.presupuesto.nota)}</div>`:''}${equiHTML(e)}`)}
function borradorBody(e){return `<div class="grid g2" style="margin-top:16px;align-items:start">${card('Ficha del evento','',resumenFicha(e),e.envioFinanzas?'':`<button class="btn s" data-a="seguirFicha" data-id="${esc(e.id)}">Editar</button>`)}${presCard(e)||card('Presupuesto','','<div class="t3 sm">Aún no hay presupuesto.</div>')}</div>`}
function datosEv(e){const ms=S.mesas.find(m=>m.id===e.mesaId);
 return `<section class="card"><div class="ch"><h2>Ficha del evento</h2>${estPill(e)}</div><div class="cpad">${nuevoFlujo(e)?resumenFicha(e):`<div class="fg">${[['Evento',CATALOGO[e.tipo]?.n],['Fecha',fdate(e.fecha)],['Hora',e.hora||'—'],['Lugar',e.lugar],['Dirección',e.direccion||'—'],['Orador',e.orador||'—']].map(([k,v])=>`<div><div class="t2 xs">${esc(k)}</div><div>${esc(v)}</div></div>`).join('')}</div>`}</div><div class="sec eb">Entradas</div>${(e.entradas||[]).map(t=>`<div class="rw" style="cursor:default"><span class="mn">${esc(t.nombre)}<span class="t2 sm" style="display:block">${t.personas>1?'Entran '+t.personas+' con un QR':'Por persona'}</span></span><b style="font-weight:600">${esc(e.moneda?monE(t.precio,e.moneda):money(t.precio))}</b></div>`).join('')}</section>${presCard(e)?'<div style="margin-top:16px">'+presCard(e)+'</div>':''}`}
function pendFinanzas(mid){return S.eventos.filter(e=>e.mesaId===mid&&e.estado==='BORRADOR'&&e.envioFinanzas)}
function finanzasCard(ms){const ev=pendFinanzas(ms.id);const bor=S.eventos.filter(e=>e.mesaId===ms.id&&e.estado==='BORRADOR'&&!e.envioFinanzas);if(!ev.length&&!bor.length)return '';
 return `<section class="card" style="margin-top:16px"><div class="ch"><h2>Presupuestos por aprobar</h2><span class="t2 sm">${pl(ev.length,'evento','eventos')}</span></div><div class="lst">${ev.map(e=>{const q=equilibrio(e);return `<div class="rw" style="cursor:default;flex-wrap:wrap"><span class="mn" style="min-width:200px"><button class="lnk" data-a="irEvento" data-id="${esc(e.id)}">${esc(e.nombre)}</button><span class="t2 xs" style="display:block">${jn(fdate(e.fecha),monE(q.tot,e.moneda),q.ent!=null?'equilibrio '+pl(q.ent,'entrada','entradas'):'gratis')}</span></span><span class="pill p-${q.k}">${q.k==='h'?'Cubre costos':q.k==='w'?'Revisar':'No alcanza'}</span><button class="btn s" data-a="devolverEv" data-id="${esc(e.id)}">Devolver</button><button class="btn pri s" data-a="aprobarEv" data-id="${esc(e.id)}">Aprobar</button></div>`}).join('')}${bor.map(e=>`<div class="rw" style="cursor:default"><span class="mn"><span style="font-weight:500">${esc(e.nombre)}</span><span class="t2 xs" style="display:block">Borrador: el capitán aún no lo envía</span></span><span class="pill p-p">Borrador</span></div>`).join('')}</div></section>`}
function oradoresCard(ms){const ev=S.eventos.filter(e=>e.mesaId===ms.id&&aprobadoEv(e)&&e.fecha>=today()&&!oradorOK(e)).sort((a,b)=>a.fecha<b.fecha?-1:1);if(!ev.length)return '';
 return `<section class="card" style="margin-top:16px"><div class="ch"><h2>Oradores por confirmar</h2><span class="t2 sm">sin esto el evento no sale a la venta</span></div><div class="lst">${ev.map(e=>`<div class="rw" style="cursor:default;flex-wrap:wrap"><span class="mn" style="min-width:200px"><button class="lnk" data-a="irEvento" data-id="${esc(e.id)}">${esc(e.nombre)}</button><span class="t2 xs" style="display:block">${jn(fdate(e.fecha),e.orador||'sin orador',e.visita?'Visita':'')}</span></span><button class="btn pri s" data-a="oradorOk" data-id="${esc(e.id)}">Marcar orador confirmado</button></div>`).join('')}</div></section>`}
function yoAcciones(ms,p){if(!p)return '';const out=[];
 if(p.comite==='Finanzas'||p.rol==='Capitán'||p.rol==='Subcapitán')pendFinanzas(ms.id).forEach(e=>out.push(`<div class="mdt"><span class="mdtx"><b>Aprobar presupuesto</b><span class="xs t2">${esc(e.nombre)} · ${esc(monE(presTotal(e),e.moneda))}</span></span><button class="mdw r" style="border:0;cursor:pointer" data-a="aprobarEv" data-id="${esc(e.id)}">Aprobar</button></div>`));
 if(p.comite==='Oradores'||LIDER.includes(p.rol))S.eventos.filter(e=>e.mesaId===ms.id&&aprobadoEv(e)&&e.fecha>=today()&&!oradorOK(e)).forEach(e=>out.push(`<div class="mdt"><span class="mdtx"><b>Confirmar orador</b><span class="xs t2">${esc(e.orador||'sin orador')} · ${esc(e.nombre)}</span></span><button class="mdw r" style="border:0;cursor:pointer" data-a="oradorOk" data-id="${esc(e.id)}">Confirmar</button></div>`));
 if(LIDER.includes(p.rol))S.eventos.filter(e=>e.mesaId===ms.id&&e.estado==='BORRADOR'&&!e.envioFinanzas).forEach(e=>out.push(`<div class="mdt"><span class="mdtx"><b>Terminar ficha</b><span class="xs t2">${esc(e.nombre||'Evento sin nombre')}</span></span><button class="mdw w" style="border:0;cursor:pointer" data-a="seguirFicha" data-id="${esc(e.id)}">Seguir</button></div>`));
 return out.length?`<div class="mdsec">Eventos por mover<span>${out.length}</span></div><div class="mdlist">${out.join('')}</div>`:''}

// ---------- datos de ejemplo de la ficha ----------
function demoFicha(){const hoy=today();const ps=mid=>D.personas.filter(p=>p.mesaId===mid);
 const base=(mid,o)=>{const ms=D.mesas.find(m=>m.id===mid);const cap=ps(mid).find(p=>p.rol==='Capitán');return Object.assign({mesaId:mid,creado:addDays(hoy,-2),tareasCreadas:false,delegados:{},capitanEv:cap?.id||'',moneda:'COP',lugarId:'',oradorConfirmado:false,demo:true,tz:tzLabel(ms)},o)};
 const pres=(o)=>({items:Object.assign({lugar:0,sonido:0,refrigerio:0,transporte:0,hospedaje:0,impresos:0,otros:0},o),listo:true,total:Object.values(o).reduce((a,b)=>a+b,0),nota:''});
 // 1) borrador a medias (Cali)
 D.eventos.push(base('demo-cal',{id:'demo-f1',estado:'BORRADOR',fichaPaso:4,tipo:'master-class',organizador:'La mesa',formato:'Presencial',fecha:addDays(hoy,10),horaApertura:'17:30',horaInicio:'18:00',hora:'6:00 p. m.',nombre:'Master class · '+MESL[+addDays(hoy,10).slice(5,7)-1].replace(/^./,c=>c.toUpperCase()),lugar:'',comites:comitesDef('master-class'),entradas:[]}));
 // 2) enviado a Finanzas (Medellín)
 const f2=addDays(hoy,26);const p2=pres({lugar:1800000,sonido:900000,refrigerio:1200000,transporte:650000,hospedaje:420000,impresos:350000,otros:150000});
 D.eventos.push(base('demo-med',{id:'demo-f2',estado:'BORRADOR',fichaPaso:9,tipo:'super-meeting',organizador:'La mesa',formato:'Híbrido',fecha:f2,horaApertura:'14:00',horaInicio:'15:00',hora:'3:00 p. m.',nombre:'Super Meeting · '+MESL[+f2.slice(5,7)-1].replace(/^./,c=>c.toUpperCase()),lugar:'Hotel Intercontinental, salón Antioquia',direccion:'Calle 16 # 28-51, El Poblado',piso:'2',capacidad:220,meta:180,modo:'valor',precio:40000,cupo:220,orador:'Diamante Mariana Quintero',oradorId:'demo-or1',oradorSuplente:'Diamante Laura Restrepo',oradorSuplenteId:'demo-or3',visita:true,comites:comitesDef('super-meeting'),entradas:[{nombre:'Entrada general',precio:40000,personas:1}],presupuesto:p2,envioFinanzas:{por:'Capitán de Medellín',cuando:new Date(Date.now()-5*36e5).toISOString()}}));
 // 3) aprobado, en Planeación, con avisos y la puerta de venta pendiente (Bogotá)
 const f3=addDays(hoy,18);const e3=base('demo-bog',{id:'demo-f3',estado:'PLANEACIÓN',fichaPaso:9,tipo:'academia',organizador:'La mesa',formato:'Presencial',fecha:f3,horaApertura:'08:30',horaInicio:'09:00',hora:'9:00 a. m.',nombre:'Academia de liderazgo · '+MESL[+f3.slice(5,7)-1].replace(/^./,c=>c.toUpperCase()),lugar:'Centro de Convenciones Ágora, sala 3',direccion:'Cra. 40 # 22C-67',piso:'1',capacidad:120,meta:100,modo:'cupos',cupos:110,precio:60000,cupo:110,orador:'Diamante Santiago Montoya',oradorId:'demo-or0',oradorSuplente:'Diamante Carlos Paredes',oradorSuplenteId:'demo-or2',visita:true,comites:COMITES.slice(),entradas:[{nombre:'Cupo',precio:60000,personas:1}],presupuesto:pres({lugar:2500000,sonido:800000,refrigerio:1100000,transporte:700000,hospedaje:500000,impresos:300000,otros:0}),envioFinanzas:{por:'Capitán de Bogotá',cuando:addDays(hoy,-3)+'T10:00:00'},tareasCreadas:true});
 const fin=ps('demo-bog').find(p=>p.comite==='Finanzas');e3.aprobado={por:fin?.nombre||'Finanzas',rol:'Finanzas',cuando:addDays(hoy,-2)+'T16:20:00'};D.eventos.push(e3);
 for(const c of comitesEv(e3))for(const [t,o] of checkEv(e3,c)){const v=addDays(f3,o);const ph=Math.max(0,FASES.findIndex(F=>F[2].includes(t)));const x={id:e3.id+'-'+c.slice(0,3)+'-'+t.length+o,eventoId:e3.id,mesaId:e3.mesaId,comite:c,titulo:t,vence:v,estado:'pendiente'};
  if(ph===0&&t!=='Oradores confirmados'&&t!=='Diamantes e invitados especiales confirmados'){x.estado='hecho';x.cambio=addDays(hoy,-1)+'T11:00:00';x.por=t==='Presupuesto aprobado'?e3.aprobado.por:''}if(t==='Diamantes e invitados especiales confirmados'){x.estado='revision';x.cambio=hoy+'T09:10:00'}D.tareas.push(x)}
 for(const c of comitesEv(e3)){const co=D.personas.find(p=>p.mesaId===e3.mesaId&&p.comite===c&&p.rol==='Coordinador de comité');const n=D.tareas.filter(t=>t.eventoId===e3.id&&t.comite===c&&t.estado!=='hecho').sort((a,b)=>a.vence<b.vence?-1:1);
  D.avisos.push({id:'demo-av'+D.avisos.length,eventoId:e3.id,mesaId:e3.mesaId,comite:c,para:'delegado de la semana',copia:'coordinador',copiaNombre:co?.nombre||'',texto:`Hola, delegado de ${c}: se lanzó «${e3.nombre}» (${fdate(f3)}, ${e3.hora}, ${e3.lugar}). Tienes ${pl(n.length,'tarea','tareas')} en la plataforma${n[0]?`; la primera, «${n[0].titulo}», vence el ${fdate(n[0].vence)}`:''}. Revisa los detalles en la plataforma y avísame por aquí si necesitas ayuda.`,creado:e3.aprobado.cuando})}
}
