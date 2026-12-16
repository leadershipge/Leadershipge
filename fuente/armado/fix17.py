#!/usr/bin/env python3
"""Fix17 · correcciones del revisor de flujo sobre src16 (src15 + boletería + flyers).

Uso: python3 fix17.py ENTRADA.html SALIDA.html      (normalmente src16.html -> src17.html)
Cada cambio es un reemplazo exacto con conteo verificado; si algo no aparece, se detiene sin escribir.
La lista de cambios por función está en app/fixes17.md.
"""
import sys

if len(sys.argv) != 3:
    sys.exit(__doc__)
src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()
if 'Fix17' in s:
    sys.exit('Este HTML ya tiene Fix17.')


def rep(old, new, cnt=1):
    global s
    n = s.count(old)
    if n != cnt:
        sys.exit(f'Se esperaba {cnt} vez y aparece {n}: {old[:100]}')
    s = s.replace(old, new)


# ---------------------------------------------------------------- 3 · rutas #pagina/<id>
rep("const view=()=>{const h=location.hash.slice(1);return [",
    "const view=()=>{const h=decodeURIComponent(location.hash.slice(1)).split('/')[0];return [")
rep("const evento=()=>S.eventos.find(e=>e.id===eventoId);",
    "const evento=()=>S.eventos.find(e=>e.id===eventoId);\n"
    "// Fix17: enlace público con el id del evento (#pagina/<id>); #pagina sin id sigue usando el evento abierto\n"
    "const pagURL=e=>APP_URL+'#pagina/'+encodeURIComponent(e?.id||'');\n"
    "const pagEv=()=>S.pagId?(S.eventos.find(x=>x.id===S.pagId)||null):evento();\n"
    "// Fix17: en un portal de mesa, un evento de otra mesa no existe para las vistas internas\n"
    "const evAjeno=e=>!!e&&enMesa()&&e.mesaId!==S.portal;")

# ---------------------------------------------------------------- 1 · aislamiento de renderEvento
rep("const e=evento();if(!e)return emptyBox('Elige un evento','Entra a Mi mesa › Eventos.','');",
    "const e=evento();if(!e)return emptyBox('Elige un evento','Entra a Mi mesa › Eventos.','');"
    "if(evAjeno(e))return emptyBox('Evento no encontrado','Este evento no está en tu mesa. Vuelve a tu panel.','<button class=\"btn\" style=\"margin-top:12px\" data-a=\"go\" data-id=\"capitan\">Volver a mi mesa</button>');")

# 3 + 6 · encabezado del evento: compartir solo si es publicable, enlace con id
rep("""<button class="btn s" data-a="copiar">Copiar enlace</button><a class="btn s" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(e.nombre+' · '+fdate(e.fecha)+' · '+(e.lugar||'')+' · Entradas: '+APP_URL+'#pagina')}">Compartir por WhatsApp</a><button class="btn pri s" data-a="go" data-id="pagina">Ver página del evento</button>""",
    """${publicable(e)?`<button class="btn s" data-a="copiar" data-id="${esc(e.id)}">Copiar enlace</button><a class="btn s" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(e.nombre+' · '+fdate(e.fecha)+' · '+(e.lugar||'')+' · Entradas: '+pagURL(e))}">Compartir por WhatsApp</a>`:''}<button class="btn pri s" data-a="irPagina" data-id="${esc(e.id)}">${publicable(e)?'Ver página del evento':'Vista previa de la página'}</button>""")

# 1 + 3 + 6 · página pública
rep("""const e=evento();if(!e)return `<div style="padding:40px">${emptyBox('Evento no encontrado','Vuelve al panel.','<button class="btn" style="margin-top:12px" data-a="go" data-id="mesa">Volver</button>')}</div>`;""",
    """const e=pagEv();const own=!!e&&!!S.portal&&!evAjeno(e);const aCart='<button class="btn" style="margin-top:12px" data-a="go" data-id="cartelera">Ver la Cartelera</button>';
 if(!e)return `<div style="padding:40px">${emptyBox('Evento no encontrado','Revisa el enlace o busca el evento en la Cartelera.',aCart)}</div>`;
 if(!own&&!publicable(e))return `<div style="padding:40px">${emptyBox('Este evento aún no está disponible','Pronto abrimos la venta. Mira los próximos eventos en la Cartelera.',aCart)}</div>`;""")
rep("""<span class="t3 xs">Vista del asistente</span><button class="btn s gh" data-a="go" data-id="evento">Volver al panel</button></div>`;""",
    """<span class="t3 xs">${own?'Vista del asistente':'Leadership Las Américas'}</span>${own?`<button class="btn s gh" data-a="irEvento" data-id="${esc(e.id)}">Volver al panel</button>`:'<button class="btn s gh" data-a="go" data-id="cartelera">← Cartelera</button>'}</div>`;""")
rep("""${venta?'':`<div class="wwarn" style="margin-bottom:14px">Este evento aún no está a la venta.${aprobadoEv(e)&&faltaVenta(e).length?' Falta: '+esc(faltaVenta(e).join(', '))+'.':''}</div>`}""",
    """${venta?'':`<div class="wwarn" style="margin-bottom:14px">Este evento aún no está disponible.${own?' Vista previa: el público todavía no puede comprar.':''}</div>`}""")

# 3 + 4 · router: id de la página y rutas públicas
rep("const pubV=v==='pagina'||v==='registro-orador';",
    "if(v==='pagina'){const pid=decodeURIComponent(location.hash.slice(1)).split('/')[1]||'';if(pid!==(S.pagId||'')){S.pagId=pid;S.pick=0;S.lastReg=null}}\n"
    " const pubV=v==='pagina'||v==='registro-orador'||(v==='cartelera'&&!S.portal);")
rep("irPagina:el=>{eventoId=el.dataset.id;ls.set('la-evento',eventoId);S.lastReg=null;location.hash='pagina';window.scrollTo(0,0)},",
    "irPagina:el=>{S.lastReg=null;location.hash='pagina/'+encodeURIComponent(el.dataset.id);window.scrollTo(0,0)},")
rep("copiar:()=>copy(APP_URL+'#pagina'),",
    "copiar:el=>{const e=S.eventos.find(x=>x.id===el?.dataset?.id)||evento();if(!e)return;if(!publicable(e)){toast('El enlace se comparte cuando el evento está a la venta.');return}copy(pagURL(e))},")
rep("if(ev.target.id!=='bolBuy')return;ev.preventDefault();if(BOL.busy)return;const e=evento();",
    "if(ev.target.id!=='bolBuy')return;ev.preventDefault();if(BOL.busy)return;const e=pagEv();")
rep("if(ev.target.id!=='buy')return;ev.preventDefault();const e=evento();",
    "if(ev.target.id!=='buy')return;ev.preventDefault();const e=pagEv();")
rep("bolSalir:()=>{if(history.length>1)history.back();else location.hash=evento()?'pagina':'interno'},",
    "bolSalir:()=>{if(history.length>1)history.back();else location.hash=S.pagId?'pagina/'+encodeURIComponent(S.pagId):evento()?'pagina':'cartelera'},")
rep("link:APP_URL+'#pagina'}}", "link:pagURL(e)}}")
rep("const e=S.eventos.find(x=>x.id===eid);if(!e)return `<div style=\"padding:40px\">${emptyBox('Evento no encontrado','Abre el escáner desde el evento.'",
    "const e=S.eventos.find(x=>x.id===eid);if(!e||evAjeno(e))return `<div style=\"padding:40px\">${emptyBox('Evento no encontrado','Abre el escáner desde el evento.'")

# 4 · Cartelera pública (sin portal)
rep("""return `${enMesa()?'':demoBar()}<div class="eb g">Cartelera · comunidad Leadership Las Américas</div><div class="hrow"><h1>Próximos eventos en América</h1><span style="flex:1"></span>${mesa()?'<button class="btn pri s" data-a="nuevoEvento">Crear evento</button>':''}</div>""",
    """const pub=!S.portal;return `${pub?'<div class="cpub"><div class="cpubh"><span class="cpubb">LEADERSHIP <span style="color:var(--g5)">LAS AMÉRICAS</span></span><a class="btn s gh" href="#interno">Entrar al panel</a></div>':''}${enMesa()||pub?'':demoBar()}<div class="eb g">Cartelera · comunidad Leadership Las Américas</div><div class="hrow"><h1>Próximos eventos en América</h1><span style="flex:1"></span>${mesa()&&!pub?'<button class="btn pri s" data-a="nuevoEvento">Crear evento</button>':''}</div>""")
rep("emptyBox('Sin eventos próximos','Cuando una mesa cree un evento, su flyer aparece aquí.','')}</div>`}",
    "emptyBox('Sin eventos próximos','Cuando una mesa cree un evento, su flyer aparece aquí.','')}</div>${pub?'</div>':''}`}")
rep("""href="https://wa.me/?text=${encodeURIComponent(e.nombre+' · '+fdate(e.fecha)+' · '+(m?.ciudad||''))}">Compartir</a>""",
    """href="https://wa.me/?text=${encodeURIComponent(e.nombre+' · '+fdate(e.fecha)+' · '+(m?.ciudad||'')+' · Entradas: '+pagURL(e))}">Compartir</a>""")
rep("""<button class="btn s pri" data-a="irPagina" data-id="${esc(e.id)}">Comprar entrada</button>""",
    """<a class="btn s pri" href="#pagina/${esc(encodeURIComponent(e.id))}" data-a="irPagina" data-id="${esc(e.id)}">Comprar entrada</a>""")

# ---------------------------------------------------------------- 2 + 6 · flyer y orador
rep("async function reabrirTareaOrador(e){",
    "// Fix17: un cambio de orador reabre también la tarea del flyer (el flyer viejo no vuelve a salir)\n"
    "async function reabrirTareaFlyer(e){const id=tareaId(e,'Comunicaciones','Flyer del evento listo');const t=id&&S.tareas.find(x=>x.id===id);if(t&&t.estado!=='pendiente')await upd('tareas',id,{estado:'pendiente',cambio:new Date().toISOString(),por:'Cambio de orador'})}\n"
    "async function reabrirTareaOrador(e){")
rep("await upd('eventos',e.id,ch);await reabrirTareaOrador(e);\n const pre=",
    "await upd('eventos',e.id,ch);await reabrirTareaOrador(e);await reabrirTareaFlyer(e);\n const pre=")
rep("if(e.orador&&e.flyer)ch.flyerRehacer=true;await reabrirTareaOrador(e)}",
    "if(e.orador&&(e.flyer||e.flyerAprob||tareaHecha(e,'Flyer del evento listo'))){ch.flyerRehacer=true;await reabrirTareaFlyer(e)}await reabrirTareaOrador(e)}")
rep("if(t){t.estado='hecho';t.cambio=cuando}continue}",
    "if(t){t.estado='pendiente';delete t.cambio}continue}")
rep("else if(!oradorOK(e))out.push(['w','El orador no ha confirmado. El evento no pasa a Venta hasta que confirme.']);",
    "else if(!oradorOK(e))out.push(['v','El orador no ha confirmado: sin orador confirmado no hay flyer ni publicidad.']);")
rep("flyListo:async el=>{const e=flyEv(el);if(!puede(e))return;",
    "flyListo:async el=>{const e=flyEv(el);if(!puede(e))return;if(!oradorOK(e)){toast('Primero tiene que confirmar el orador');return}")
rep("const A6={",
    "// Fix17: la tarea del flyer no se marca ni se aprueba sin orador confirmado\n"
    "const flyBloq=(tk,s2)=>{if(!tk||tk.titulo!=='Flyer del evento listo'||s2==='pendiente')return false;const e=S.eventos.find(x=>x.id===tk.eventoId);if(e&&!oradorOK(e)){toast('Sin orador confirmado no hay flyer: se marca cuando confirme');return true}return false};\n"
    "const A6={")
rep("tarea:async el=>{if(!isDemo(el.dataset.id)&&!need())return;const tk=S.tareas.find(x=>x.id===el.dataset.id);const s2=el.dataset.s;",
    "tarea:async el=>{if(!isDemo(el.dataset.id)&&!need())return;const tk=S.tareas.find(x=>x.id===el.dataset.id);const s2=el.dataset.s;if(flyBloq(tk,s2))return;")
rep("yoTarea:async el=>{if(!isDemo(el.dataset.id)&&!need())return;const p=yo();const s2=el.dataset.s;",
    "yoTarea:async el=>{if(!isDemo(el.dataset.id)&&!need())return;const p=yo();const s2=el.dataset.s;if(flyBloq(S.tareas.find(x=>x.id===el.dataset.id),s2))return;")
rep("mlFly:async el=>{const e=evDe(el);if(!puede(e))return;await upd('eventos',e.id,{flyerRehacer:false});toast('Flyer marcado como regenerado')},",
    "mlFly:el=>{const e=evDe(el);if(!e)return;eventoId=e.id;ls.set('la-evento',e.id);S.evTab='flyer';location.hash='evento';window.scrollTo(0,0);render()},")
rep("""acts.push(`<button class="btn s gh" data-a="mlFly" data-id="${id}">Flyer regenerado</button>`)""",
    """acts.push(`<button class="btn s gh" data-a="mlFly" data-id="${id}">Revisar flyer</button>`)""")
rep("""data-a="mlFly" data-id="${esc(e.id)}">Listo</button>""", """data-a="mlFly" data-id="${esc(e.id)}">Revisar</button>""")

# ---------------------------------------------------------------- 7 · estado vs fase
rep("const publicable=e=>aprobadoEv(e)&&['VENTA','DÍA'].includes(estadoEv(e).k);",
    "const publicable=e=>{if(!aprobadoEv(e))return false;const k=estadoEv(e).k;return k==='VENTA'||(k==='DÍA'&&!faltaVenta(e).length)}; // Fix17: también el día del evento exige la compuerta\n"
    "// Fix17: la fase que se pinta sale del mismo estado que la píldora\n"
    "const EST_FASE={'PLANEACIÓN':0,'PRODUCCIÓN':1,VENTA:2,'DÍA':3,CIERRE:4,CERRADO:5};\n"
    "const faseVis=e=>{const k=estadoEv(e).k;return EST_FASE[k]==null?faseEv(e).i:EST_FASE[k]};")
old_tunel = s[s.index('function eventoTunel(e){'):]
old_tunel = old_tunel[:old_tunel.index('\n')]
rep(old_tunel,
    r"""function eventoTunel(e){const f=faseEv(e);const s=estadoEv(e);const ix=faseVis(e);
 if(ix>=FASES.length)return `<section class="card" style="margin-top:20px;padding:18px 20px">${tunel(null,ix)}<div class="fnow"><div class="eb g">Evento cerrado</div><div class="t2 sm" style="margin-top:4px">Todas las fases están completas.</div></div></section>`;
 const gate=ix<2&&s.falta&&s.falta.length?'Para pasar a Venta falta: '+s.falta.join(', ')+'.':'';
 const cap=f.i>=FASES.length?'':f.i===ix?`${f.done} de ${f.ts.length} entregas listas.${gate&&ix===1?'':' Para pasar a '+esc(FN[ix+1])+' falta:'}`:f.i<ix?`Quedan entregas de ${esc(FASES[f.i][0])} (${f.done} de ${f.ts.length} listas):`:`Entregas de ${esc(FASES[f.i][0])} (${f.done} de ${f.ts.length} listas):`;
 const rows=f.i<FASES.length?f.next.map(t=>{const st=tState(t,e);return `<div class="task" style="padding-left:0;padding-right:0"><span class="tt">${esc(t.titulo)}<span class="t2 xs" style="display:block">${esc(t.comite)}</span></span><span class="pill p-${st.k}">${esc(st.lab)}</span><span class="due${st.late?' late':''}">${esc(fdate(t.vence))}</span><span class="act">${t.estado==='revision'?`<button class="btn pri s" data-a="tarea" data-id="${esc(t.id)}" data-s="hecho">Aprobar</button>`:`<button class="btn s" data-a="tarea" data-id="${esc(t.id)}" data-s="revision">Marcar listo</button>`}</span></div>`}).join(''):'';
 return `<section class="card" style="margin-top:20px;padding:18px 20px">${tunel(null,ix)}<div class="fnow"><div><div class="eb g">Fase actual · ${esc(FASES[ix][0])}</div>${gate?`<div class="sm" style="margin-top:4px;color:var(--warn);font-weight:600">${esc(gate)}</div>`:''}${cap?`<div class="t2 sm" style="margin-top:4px">${cap}</div>`:''}</div>${rows?`<div class="lst" style="margin-top:8px">${rows}</div>`:''}</div></section>`}""")
rep("function tunelEv(nx){const f=faseEv(nx);", "function tunelEv(nx){const f={i:faseVis(nx)};")
rep("const st=i<f.i||(ts.length&&h===ts.length)?'ok':i===f.i?'now':'next';",
    "const st=i===f.i?'now':(ts.length&&h===ts.length)||(i<f.i&&!ts.length)?'ok':'next';")
rep("const F=evs.filter(aprobadoEv).map(e=>({e,f:faseEv(e)}));const counts=FN.map((n,i)=>F.filter(x=>x.f.i===i).length);",
    "const F=evs.filter(aprobadoEv).map(e=>({e,f:faseEv(e),v:faseVis(e)}));const counts=FN.map((n,i)=>F.filter(x=>x.v===i).length);")
rep("const L=F.filter(x=>x.f.i===i);", "const L=F.filter(x=>x.v===i);")

# ---------------------------------------------------------------- 8 · fechas comprimidas
rep("async function crearTareas(e){for(const c of comitesEv(e))for(const [t,o] of checkEv(e,c)){await put('tareas',e.id+'-'+c.slice(0,3)+'-'+t.length+o,{eventoId:e.id,mesaId:e.mesaId,comite:c,titulo:t,vence:addDays(e.fecha,o),estado:'pendiente'})}await upd('eventos',e.id,{tareasCreadas:true})}",
    "// Fix17: con menos anticipación que el checklist estándar, las fechas se comprimen entre hoy y el evento (nunca antes de hoy). El id conserva el offset estándar.\n"
    "function venceTarea(e,o,max,hoy){if(o>=0)return addDays(e.fecha,o);const L=Math.max(0,diff(e.fecha,hoy));if(L>=max)return addDays(e.fecha,o);return addDays(e.fecha,-Math.round(-o*L/max))}\n"
    "async function crearTareas(e){const hoy=today();const max=Math.max(1,...comitesEv(e).flatMap(c=>checkEv(e,c).map(([,o])=>-o)));for(const c of comitesEv(e))for(const [t,o] of checkEv(e,c)){await put('tareas',e.id+'-'+c.slice(0,3)+'-'+t.length+o,{eventoId:e.id,mesaId:e.mesaId,comite:c,titulo:t,vence:venceTarea(e,o,max,hoy),estado:'pendiente'})}await upd('eventos',e.id,{tareasCreadas:true})}")
rep("const VENTANA_CAMBIO_H=2;",
    "const VENTANA_CAMBIO_H=2;\n"
    "// Fix17: si entre la creación del evento y su fecha hay menos de 30 días, la cadencia se comprime (nunca antes del día en que se creó)\n"
    "const cadF=(e,d)=>{const c=String(e.creado||'').slice(0,10);const top=-CADENCIA[0][0];const L=c&&e.fecha?diff(e.fecha,c):top;if(L>=top)return addDays(e.fecha,d);return addDays(e.fecha,-Math.round(-d*Math.max(L,0)/top))};\n"
    "const vencioCambio=e=>!!(e.cambioOrador?.limite&&!e.cambioOrador.resuelto&&new Date(e.cambioOrador.limite)<new Date()&&!oradorOK(e));")
rep("CADENCIA.map(([d,l,k])=>{const f=addDays(e.fecha,d);", "CADENCIA.map(([d0,l,k])=>{const f=cadF(e,d0);const d=diff(f,e.fecha);")
rep("if(e.fecha&&today()>addDays(e.fecha,-10))return['v','Sin respuesta']", "if(e.fecha&&today()>cadF(e,-10))return['v','Sin respuesta']")
rep("¿Nos confirmas antes del ${fdate(addDays(e.fecha,-10))}?`;", "¿Nos confirmas antes del ${fdate(cadF(e,-10))}?`;")
rep("¿Nos confirmas tu participación antes del ${fdate(addDays(e.fecha,-10))}?`;", "¿Nos confirmas tu participación antes del ${fdate(cadF(e,-10))}?`;")
rep("y la fecha límite para confirmar es 10 días antes.", "y la fecha límite para confirmar es 10 días antes (si el evento se crea con menos de 30 días, las fechas se comprimen).")

# ---------------------------------------------------------------- 15 · venció la ventana del suplente
rep("""if(!e.orador)acts.push(`<button class="btn pri s" data-a="pkOpen" data-id="${id}" data-slot="t">Elegir titular</button>`);""",
    """if(!e.orador)acts.push(`<button class="btn pri s" data-a="pkOpen" data-id="${id}" data-slot="t">Elegir titular</button>`);
  else if(vencioCambio(e))acts.push(`<button class="btn pri s" data-a="pkOpen" data-id="${id}" data-slot="t">Buscar en el banco</button>`);""")
rep("Elijan un suplente nuevo.`:'No había suplente: elijan un titular del banco.'}",
    "Elijan un suplente nuevo.${vencioCambio(e)?' <b>Se venció el plazo sin respuesta:</b> busquen otro titular en el banco.':''}`:'No había suplente: elijan un titular del banco.'}")
rep("""<span class="xs t2">${esc(e.nombre)} · ${c.limite&&!c.resuelto?'responde antes de las '+esc(horaC(c.limite)):esc(c.anterior||'')+' no puede'}</span></span><a class="mdw v" href="#malla">Ver malla</a></div>`)}""",
    """<span class="xs t2">${esc(e.nombre)} · ${vencioCambio(e)?'se venció el plazo de '+VENTANA_CAMBIO_H+' horas':c.limite&&!c.resuelto?'responde antes de las '+esc(horaC(c.limite)):esc(c.anterior||'')+' no puede'}</span></span>${vencioCambio(e)?`<button class="mdw v" style="border:0;cursor:pointer" data-a="pkOpen" data-id="${esc(e.id)}" data-slot="t">Buscar en el banco</button>`:'<a class="mdw v" href="#malla">Ver malla</a>'}</div>`)}""")

# ---------------------------------------------------------------- 9 · avisos
rep("function textoAviso(e,c){const n=S.tareas.filter(t=>t.eventoId===e.id&&t.comite===c&&t.estado!=='hecho').sort((a,b)=>a.vence<b.vence?-1:1);const t0=n[0];\n return `Hola, delegado de ${c}: se lanzó",
    "// Fix17: a quién va el aviso. Sin delegado del evento en el comité: al coordinador, con copia al capitán del evento, y se marca «Sin delegado»\n"
    "function destAviso(e,c){const d=delsEv(e,c);const co=delegado(e.mesaId,c);const cp=capEv(e);if(d.length)return{para:'delegado del evento',paraNombre:nombres(d),copia:'coordinador',copiaNombre:co?.nombre||'',sinDelegado:false};return{para:'coordinador',paraNombre:co?.nombre||'',copia:'capitán del evento',copiaNombre:cp?.nombre||'',sinDelegado:true}}\n"
    "function textoCapitan(e,sin){const n=S.tareas.filter(t=>t.eventoId===e.id&&t.estado!=='hecho').sort((a,b)=>a.vence<b.vence?-1:1);const t0=n[0];\n"
    " return `Hola, capitán del evento: se lanzó «${e.nombre}» (${fdate(e.fecha)}${e.hora?', '+e.hora:''}${e.lugar?', '+e.lugar:''}). Hay ${pl(n.length,'tarea','tareas')} en ${pl(comitesEv(e).length,'comité','comités')}${t0?`; la primera, «${t0.titulo}» (${t0.comite}), vence el ${fdate(t0.vence)}`:''}.${sin&&sin.length?` Sin delegado: ${sin.join(', ')}. Se avisó a su coordinador; asígnalos en el checklist.`:''}`}\n"
    "function textoAviso(e,c,sin){const n=S.tareas.filter(t=>t.eventoId===e.id&&t.comite===c&&t.estado!=='hecho').sort((a,b)=>a.vence<b.vence?-1:1);const t0=n[0];\n"
    " if(sin)return `Hola, coordinador de ${c}: se lanzó «${e.nombre}» (${fdate(e.fecha)}${e.hora?', '+e.hora:''}${e.lugar?', '+e.lugar:''}). Tu comité no tiene delegado en este evento: asígnalo hoy en la plataforma. Hay ${pl(n.length,'tarea','tareas')}${t0?`; la primera, «${t0.titulo}», vence el ${fdate(t0.vence)}`:''}.`;\n"
    " return `Hola, delegado de ${c}: se lanzó")
rep(" for(const c of comitesEv(e2)){const co=delegado(e2.mesaId,c);await put('avisos',(isDemo(e2.mesaId)?'demo-':'')+uid(),{eventoId:e2.id,mesaId:e2.mesaId,comite:c,para:'delegado de la semana',copia:'coordinador',copiaNombre:co?.nombre||'',texto:textoAviso(e2,c),creado})}\n}",
    " const pre=isDemo(e2.mesaId)?'demo-':'';const sin=[];\n"
    " for(const c of comitesEv(e2)){const a=destAviso(e2,c);if(a.sinDelegado)sin.push(c);await put('avisos',pre+uid(),Object.assign({eventoId:e2.id,mesaId:e2.mesaId,comite:c,texto:textoAviso(e2,c,a.sinDelegado),creado},a))}\n"
    " const cp=capEv(e2);await put('avisos',pre+uid(),{eventoId:e2.id,mesaId:e2.mesaId,comite:'Capitán del evento',para:'capitán del evento',paraNombre:cp?.nombre||'',copia:'',copiaNombre:'',texto:textoCapitan(e2,sin),creado});\n"
    " await upd('eventos',e.id,{sinDelegado:sin});\n}")
rep("""function textoCambio(e,c,ant,nuevo,motivo){const cab=`Cambio de orador en «${e.nombre}» (${fdate(e.fecha)}): ${ant||'el orador'} no puede${motivo?' ('+motivo+')':''}.`;""",
    """function textoCambio(e,c,ant,nuevo,motivo,sin){const cab=`${sin?'(Sin delegado en este evento: te llega como coordinador.) ':''}Cambio de orador en «${e.nombre}» (${fdate(e.fecha)}): ${ant||'el orador'} no puede${motivo?' ('+motivo+')':''}.`;
 if(c==='Atención al orador')return `${cab} ${nuevo?`Ahora habla ${nuevo}. Ajusten transporte, hospedaje, agenda y recibimiento para el orador nuevo y cancelen lo que estaba a nombre de ${ant||'el anterior'}.`:'Aún no hay orador nuevo: frenen reservas de transporte y hospedaje hasta que se confirme.'}`;
 if(c==='Capitán del evento')return `${cab} ${nuevo?`${nuevo} pasa a titular y tiene ${VENTANA_CAMBIO_H} horas para confirmar.`:'No había suplente: hay que elegir un titular del banco.'} El evento sale de la Cartelera hasta que el orador confirme y se apruebe el flyer nuevo.`;""")
rep(" for(const c of ['Oradores','Comunicaciones']){const co=delegado(e.mesaId,c);await put('avisos',pre+uid(),{eventoId:e.id,mesaId:e.mesaId,comite:c,para:'delegado de la semana',copia:'coordinador',copiaNombre:co?.nombre||'',tipo:'cambio-orador',texto:textoCambio(e,c,ant,nuevo,motivo),creado:ahora.toISOString()})}}",
    " for(const c of ['Oradores','Comunicaciones','Atención al orador']){const a=destAviso(e,c);await put('avisos',pre+uid(),Object.assign({eventoId:e.id,mesaId:e.mesaId,comite:c,tipo:'cambio-orador',texto:textoCambio(e,c,ant,nuevo,motivo,a.sinDelegado),creado:ahora.toISOString()},a))}\n"
    " const cp=capEv(e);await put('avisos',pre+uid(),{eventoId:e.id,mesaId:e.mesaId,comite:'Capitán del evento',para:'capitán del evento',paraNombre:cp?.nombre||'',copia:'',copiaNombre:'',tipo:'cambio-orador',texto:textoCambio(e,'Capitán del evento',ant,nuevo,motivo),creado:ahora.toISOString()})}")
rep("""<b style="color:var(--t1);font-weight:600">${esc(a.comite)}</b> · para ${esc(a.para)} · copia al ${esc(a.copia)}${a.copiaNombre?' ('+esc(a.copiaNombre)+')':''}</span>""",
    """<b style="color:var(--t1);font-weight:600">${esc(a.comite)}</b> · para ${esc(a.para)}${a.paraNombre?' ('+esc(a.paraNombre)+')':''}${a.copia?' · copia al '+esc(a.copia)+(a.copiaNombre?' ('+esc(a.copiaNombre)+')':''):''}${a.sinDelegado?' <span class="pill p-v" style="padding:0 6px">Sin delegado</span>':''}</span>""")
rep("Se avisó a Oradores y Comunicaciones.</div>`:'';",
    "Se avisó a Oradores, Comunicaciones, Atención al orador y al capitán del evento.</div>`:'';")
rep("Se avisa a Oradores y a Comunicaciones para regenerar el flyer.</div>`)},",
    "Se avisa a Oradores, a Comunicaciones (flyer nuevo), a Atención al orador y al capitán del evento.</div>`)},")
rep("toast(e.oradorSuplente?'Cambio hecho. Avisos enviados a Oradores y Comunicaciones':'Registrado. Elige un titular nuevo')",
    "toast(e.oradorSuplente?'Cambio hecho. Avisos a Oradores, Comunicaciones, Atención al orador y capitán':'Registrado. Elige un titular nuevo')")
# bandera «Sin delegado» en el estado del evento
rep("  const fv=faltaVenta(e);\n  const gate=",
    "  const fv=faltaVenta(e);const sd=e.fecha>=today()&&!['CERRADO','CIERRE'].includes(s.k)?comitesEv(e).filter(c=>!delsEv(e,c).length):[];\n"
    "  const sdw=sd.length?`<div class=\"wwarn\" style=\"margin-top:10px\"><b>Sin delegado:</b> ${esc(sd.join(', '))}. Los avisos van al coordinador del comité; asigna delegados en el checklist.</div>`:'';\n"
    "  const gate=")
rep("  body=`${ap}${gate}<div class=\"wbtns\">", "  body=`${ap}${gate}${sdw}<div class=\"wbtns\">")

# ---------------------------------------------------------------- 5 · aprobación del presupuesto
rep("const ms=S.mesas.find(m=>m.id===e.mesaId);const yo0=yoMesa(ms);e.envioFinanzas={por:yo0?.nombre||capitan(e.mesaId)?.nombre||'Capitán',cuando:new Date().toISOString()};",
    "const ms=S.mesas.find(m=>m.id===e.mesaId);const yo0=yoMesa(ms);e.envioFinanzas={por:yo0?.nombre||capitan(e.mesaId)?.nombre||'Capitán',porId:(yo0||capitan(e.mesaId))?.id||'',cuando:new Date().toISOString()};")
rep("function textoAviso(e,c,sin){",
    "// Fix17: el presupuesto lo aprueba solo Finanzas de la mesa y nunca quien lo envió. La identidad es la de Mi día (la-yo-<mesa>).\n"
    "const envioMio=(e,p)=>!!(e.envioFinanzas&&p)&&(e.envioFinanzas.porId?e.envioFinanzas.porId===p.id:e.envioFinanzas.por===p.nombre);\n"
    "function noAprueba(e,p){if(!p)return '';if(p.mesaId!==e.mesaId||p.comite!=='Finanzas')return 'Solo el comité de Finanzas de la mesa aprueba el presupuesto.';if(envioMio(e,p))return 'Tú enviaste esta ficha: la aprueba otra persona de Finanzas.';return ''}\n"
    "const puedeAprobar=e=>{const p=yoMesa(S.mesas.find(m=>m.id===e.mesaId));return !p||!noAprueba(e,p)}; // sin identificar: se pregunta al tocar\n"
    "function conIdentidad(ms,cb,motivo){const p=yoMesa(ms);if(p){cb(p);return}const g=S.personas.filter(x=>x.mesaId===ms.id).sort((a,b)=>(a.comite==='Finanzas'?0:1)-(b.comite==='Finanzas'?0:1)||String(a.nombre).localeCompare(String(b.nombre)));\n"
    " if(!g.length){toast('Primero agrega personas a la mesa');return}\n"
    " const lab=x=>x.nombre+' · '+(LIDER.includes(x.rol)?x.rol:(x.comite||x.rol));const opts=['Elige tu nombre…'].concat(g.map(lab));let elegido=null;\n"
    " form('¿Quién eres?',[{k:'yo',l:'Tu nombre',opts,v:opts[0],hp:'Se pregunta una sola vez en este dispositivo. Es la misma identidad de Mi día.'}],'Continuar',async o=>{const i=opts.indexOf(o.yo)-1;if(i<0)throw new Error('elige');elegido=g[i];ls.set('la-yo-'+ms.id,elegido.id)},motivo?`<div class=\"t2 sm\">${esc(motivo)}</div>`:'');\n"
    " const sl=$('#f_yo');if(sl){sl.options[0].value='';sl.required=true}\n"
    " $('#dlg').addEventListener('close',()=>{if(elegido)setTimeout(()=>{render();cb(elegido)},0)},{once:true})}\n"
    "function textoAviso(e,c,sin){")
rep("""aprobarEv:el=>{const e=S.eventos.find(x=>x.id===el.dataset.id);if(!e||!needM(S.mesas.find(m=>m.id===e.mesaId)))return;
  quienForm(e,'Aprobar presupuesto · '+e.nombre,'Aprobar y lanzar',null,async q=>{await aprobarEv(e,q);toast('Aprobado. Avisos enviados a los comités')})},""",
    """aprobarEv:el=>{const e=S.eventos.find(x=>x.id===el.dataset.id);const ms=e&&S.mesas.find(m=>m.id===e.mesaId);if(!e||!needM(ms))return;
  conIdentidad(ms,p=>{const no=noAprueba(e,p);if(no){toast(no);render();return}
   form('Aprobar presupuesto · '+e.nombre,[],'Aprobar y lanzar',async()=>{await aprobarEv(e,{por:p.nombre,porId:p.id,rol:'Finanzas',cuando:new Date().toISOString()});toast('Aprobado. Avisos enviados a los comités y al capitán del evento')},`<div class="sm">Apruebas como <b>${esc(p.nombre)}</b> (Finanzas). Queda registrado con fecha y hora.</div><div class="t3 xs" style="margin-top:8px">¿No eres tú? <button type="button" class="lnk xs" data-a="noSoyYoM" data-id="${esc(ms.id)}">Cambiar de persona</button></div>`)},'Para aprobar el presupuesto, dinos quién eres.')},
 noSoyYoM:el=>{ls.set('la-yo-'+el.dataset.id,'');if($('#dlg').open)$('#dlg').close();render();toast('Listo. Vuelve a tocar el botón y elige tu nombre')},""")
rep("""devolverEv:el=>{const e=S.eventos.find(x=>x.id===el.dataset.id);if(!e||!needM(S.mesas.find(m=>m.id===e.mesaId)))return;
  quienForm(e,'Devolver ficha · '+e.nombre,'Devolver al capitán','¿Qué hay que corregir?',async (q,nota)=>{await upd('eventos',e.id,{envioFinanzas:null,devuelto:Object.assign(q,{nota})});toast('Ficha devuelta con tu nota')})},""",
    """devolverEv:el=>{const e=S.eventos.find(x=>x.id===el.dataset.id);const ms=e&&S.mesas.find(m=>m.id===e.mesaId);if(!e||!needM(ms))return;
  conIdentidad(ms,p=>{const no=noAprueba(e,p);if(no){toast(no);render();return}
   form('Devolver ficha · '+e.nombre,[{k:'nota',l:'¿Qué hay que corregir?',req:1}],'Devolver al capitán',async o=>{await upd('eventos',e.id,{envioFinanzas:null,devuelto:{por:p.nombre,porId:p.id,rol:'Finanzas',cuando:new Date().toISOString(),nota:o.nota}});toast('Ficha devuelta con tu nota')},`<div class="sm">Devuelves como <b>${esc(p.nombre)}</b> (Finanzas).</div>`)},'Para revisar el presupuesto, dinos quién eres.')},""")
rep("""Lo aprueba el comité de Finanzas o el capitán.</div><div class="wbtns"><button class="btn pri" data-a="aprobarEv" data-id="${id}">Aprobar y lanzar</button><button class="btn" data-a="devolverEv" data-id="${id}">Devolver con nota</button><button class="btn gh" data-a="seguirFicha" data-id="${id}" data-p="9">Ver ficha</button></div>`;""",
    """Lo aprueba el comité de Finanzas de la mesa; no puede aprobarlo quien lo envió.</div><div class="wbtns">${puedeAprobar(e)?`<button class="btn pri" data-a="aprobarEv" data-id="${id}">Aprobar y lanzar</button><button class="btn" data-a="devolverEv" data-id="${id}">Devolver con nota</button>`:''}<button class="btn gh" data-a="seguirFicha" data-id="${id}" data-p="9">Ver ficha</button></div>${puedeAprobar(e)?'':`<div class="t3 xs" style="margin-top:6px">${esc(noAprueba(e,yoMesa(S.mesas.find(m=>m.id===e.mesaId))))}</div>`}`;""")
rep("""<button class="btn s" data-a="devolverEv" data-id="${esc(e.id)}">Devolver</button><button class="btn pri s" data-a="aprobarEv" data-id="${esc(e.id)}">Aprobar</button></div>`}""",
    """${puedeAprobar(e)?`<button class="btn s" data-a="devolverEv" data-id="${esc(e.id)}">Devolver</button><button class="btn pri s" data-a="aprobarEv" data-id="${esc(e.id)}">Aprobar</button>`:'<span class="t3 xs">Lo aprueba otra persona de Finanzas</span>'}</div>`}""")
rep("if(p.comite==='Finanzas'||p.rol==='Capitán'||p.rol==='Subcapitán')pendFinanzas(ms.id).forEach(e=>out.push(",
    "if(p.comite==='Finanzas')pendFinanzas(ms.id).filter(e=>!noAprueba(e,p)).forEach(e=>out.push(")

# ---------------------------------------------------------------- 10 · calificación interna y edición del banco
rep("const quienYo=()=>yo()?.nombre||'Comité de Oradores';",
    "const quienYo=()=>yo()?.nombre||'Comité de Oradores';\n"
    "// Fix17: la calificación la ve central o, en un portal de mesa, quien está identificado como comité de Oradores, capitán o subcapitán.\n"
    "// Desde una mesa solo se ve el detalle (notas, evaluador, evento) de las evaluaciones de esa mesa; de otras mesas, solo la letra.\n"
    "const verNivel=()=>{if(!enMesa())return true;const p=yo();return !!p&&(p.comite==='Oradores'||p.rol==='Capitán'||p.rol==='Subcapitán')};\n"
    "// Fix17: la ficha del banco la edita central o el comité de Oradores de la mesa del líder\n"
    "const editaOrador=o=>{if(!enMesa())return true;const p=yo();return !!p&&p.comite==='Oradores'&&!!o&&o.mesaRef===S.portal};")
rep("const nivelBadge=(o,big)=>{const n=nivelDe(o);", "const nivelBadge=(o,big)=>{if(!verNivel())return '';const n=nivelDe(o);")
rep("""return `<span class="nv nv-${n.k==='Nuevo'?'N':n.k}${big?' big':''}" title="${esc(t)}" aria-label="${esc(t)}">""",
    """const t2=enMesa()&&n.k!=='Nuevo'?'Nivel '+n.k+' (interno)':t;return `<span class="nv nv-${n.k==='Nuevo'?'N':n.k}${big?' big':''}" title="${esc(t2)}" aria-label="${esc(t2)}">""")
rep("function histEval(o){const n=nivelDe(o);const list=evalsDe(o.id);",
    "function histEval(o){if(!verNivel())return '';const n=nivelDe(o);const all=evalsDe(o.id);const list=enMesa()?all.filter(v=>v.mesaId===S.portal):all;const otras=all.length-list.length;const verProm=!enMesa()||!otras;")
rep("<div class=\"t2 xs\">${n.prom!=null?'Promedio '+f1(n.prom)+' de 5 · ':''}${pl(n.n,'evaluación','evaluaciones')}",
    "<div class=\"t2 xs\">${n.prom!=null&&verProm?'Promedio '+f1(n.prom)+' de 5 · ':''}${pl(n.n,'evaluación','evaluaciones')}")
rep(""":'<div class="t3 sm">Aún no tiene evaluaciones. Después de cada evento, el comité de Oradores lo califica.</div>'}</div>`}""",
    """:(otras?'':'<div class="t3 sm">Aún no tiene evaluaciones. Después de cada evento, el comité de Oradores lo califica.</div>')}${otras?`<div class="t3 xs" style="margin-top:8px">${pl(otras,'evaluación','evaluaciones')} de otras mesas: cuentan para el nivel; el detalle lo ve cada mesa y central.</div>`:''}</div>`}""")
rep("const evs=S.eventos.filter(e=>e.oradorId===o.id||e.oradorSuplenteId===o.id||(!e.oradorId&&!isDemo(e.id)&&oraPorNombre(e.orador)?.id===o.id)).sort(",
    "const evs=S.eventos.filter(e=>(e.oradorId===o.id||e.oradorSuplenteId===o.id||(!e.oradorId&&!isDemo(e.id)&&oraPorNombre(e.orador)?.id===o.id))&&!evAjeno(e)).sort(")
rep("""<button type="button" class="btn pri s" data-a="editarOrador" data-id="${esc(o.id)}">Editar ficha</button></div>`;""",
    """${editaOrador(o)?`<button type="button" class="btn pri s" data-a="editarOrador" data-id="${esc(o.id)}">Editar ficha</button>`:'<span class="t3 xs" style="max-width:200px">La ficha la edita el comité de Oradores de su mesa o central.</span>'}</div>`;""")
rep("editarOrador:el=>{const o=S.oradores.find(x=>x.id===el.dataset.id);if(!o)return;",
    "editarOrador:el=>{const o=S.oradores.find(x=>x.id===el.dataset.id);if(!o)return;if(!editaOrador(o)){toast('Esta ficha la edita el comité de Oradores de su mesa o central');return}", 2)
rep("${sel('nivel',['A','B','C','Nuevo'],'Todos los niveles')}", "${verNivel()?sel('nivel',['A','B','C','Nuevo'],'Todos los niveles'):''}")
rep("""<div class="kpi"><div class="l">Oradores nivel A</div><div class="v">${nA}</div><div class="h">promedio ≥ ${f1(NIVEL.A)}</div></div>""",
    """${verNivel()?`<div class="kpi"><div class="l">Oradores nivel A</div><div class="v">${nA}</div><div class="h">promedio ≥ ${f1(NIVEL.A)}</div></div>`:''}""")
rep("const pe=pendEval(null);", "const pe=pendEval(enMesa()?S.portal:null);")
rep("(!f.nivel||(esOradorL(o)&&nv[o.id].k===f.nivel))", "(!f.nivel||!verNivel()||(esOradorL(o)&&nv[o.id].k===f.nivel))")
rep("${esc(['Nivel '+n.k+(sug&&NIVEL_PREF[e.tipo]?' · sugerido':''),o.rango,o.ciudad].filter(Boolean).join(' · '))}",
    "${esc([verNivel()?'Nivel '+n.k+(sug&&NIVEL_PREF[e.tipo]?' · sugerido':''):(sug&&NIVEL_PREF[e.tipo]?'Sugerido':''),o.rango,o.ciudad].filter(Boolean).join(' · '))}")
rep("${esc(o.nombre)} (${esc(n.k)})</button>", "${esc(o.nombre)}${verNivel()?' ('+esc(n.k)+')':''}</button>")

# ---------------------------------------------------------------- 13 · wizard paso 2 sin preselección
rep("${opt('organizador','La mesa',e.organizador,", "${opt('organizador','La mesa',wzOrg(e),")
rep("${opt('organizador','Gano Excel',e.organizador,", "${opt('organizador','Gano Excel',wzOrg(e),")
rep("function wzBody(e,p){",
    "// Fix17: el organizador no viene marcado (como el formato): tocar una opción avanza\n"
    "const wzOrg=e=>e.organizadorTocado||S.wz?.ya?e.organizador||'':'';\n"
    "function wzBody(e,p){")
rep("if(p===1){const o=r('organizador');if(o){e.organizador=o;e.organizadorTocado=true}}",
    "if(p===1){const o=r('organizador');if(o){e.organizador=o;e.organizadorTocado=true}else if(!e.organizadorTocado&&!W.ya)e.organizador=''}")

# ---------------------------------------------------------------- 11 + 12 · celular
rep("""<div class="eb g" style="font-size:10px">Próximo evento · """, """<div class="eb g" style="font-size:12px">Próximo evento · """)
rep("""<div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="kpi"><div class="l">Eventos</div>""",
    """<div class="kpis mlk" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="kpi"><div class="l">Eventos</div>""")
rep("""<a href="#malla" style="color:var(--g3)">Malla</a>""", """<a class="mdlk" href="#malla" style="color:var(--g3)">Malla</a>""")
rep("</style>", """/* Fix17 */
.cpub{padding:20px max(5vw,16px) 48px;max-width:1240px;margin:0 auto}
.cpubh{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:20px}
.cpubb{font:700 12px/1.3 Montserrat,sans-serif;letter-spacing:.18em}
button.mdw,a.mdw{min-height:40px;display:inline-flex;align-items:center;justify-content:center;padding:0 14px}
.mdsec a.mdlk{min-height:40px;display:inline-flex;align-items:center;padding:0 10px;margin-right:-10px}
@media(max-width:640px){
 .kpis.mlk{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))!important;overflow:visible;margin:16px 0;padding:0;gap:8px}
 .kpis.mlk .kpi{padding:12px 10px;min-width:0}.kpis.mlk .kpi .v{font-size:22px}.kpis.mlk .kpi .l{font-size:12px}.kpis.mlk .kpi .h{display:none}
 .mll .lnk{min-height:40px;display:inline-flex;align-items:center}
 .slot .mn b{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
 .eb{font-size:12px}.mld span{font-size:12px}.nv i{font-size:12px}
}
</style>""")

open(dst, 'w', encoding='utf-8').write(s)
print('OK', dst, len(s), 'bytes')
