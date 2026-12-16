#!/usr/bin/env python3
"""Fix21 · Sprint 8 · correcciones del operador simulador sobre src20 (src17 + design18 + lugares + WhatsApp + Visita)
y el «Modo demostración: simular un evento completo».

Uso: python3 tools/fix21.py app/src20.html app/src21.html
Cada cambio es un reemplazo exacto con conteo verificado; si algo no calza, se detiene sin escribir. src20 no se toca.
La lista de cambios está en app/fixes21.md. El recorrido de prueba está en /tmp/op/sim.js.
"""
import os, sys

if len(sys.argv) != 3:
    sys.exit(__doc__)
src, dst = sys.argv[1], sys.argv[2]
if os.path.abspath(src) == os.path.abspath(dst):
    sys.exit('ERROR: la salida debe ser un archivo distinto de la entrada.')
s = open(src, encoding='utf-8').read()
if 'Fix21' in s:
    sys.exit('Este HTML ya tiene Fix21.')
for req in ('Sprint 7: Visita del orador', 'function waGenerar(', 'function lgCaja(', 'function bolEntrar('):
    if req not in s:
        sys.exit('ERROR: a la base le falta ' + req + ' (se espera src20).')


def rep(old, new, cnt=1):
    global s
    n = s.count(old)
    if n != cnt:
        sys.exit(f'ERROR: se esperaba {cnt} vez y aparece {n}: {old[:110]!r}')
    s = s.replace(old, new)


# ---------------------------------------------------------------- C1 · monedas: agregados en US$, cada evento en su moneda
rep("const money=n=>'US$ '+(Math.round((n||0)*100)/100).toLocaleString('es-CO');",
    "const money=n=>'US$ '+(Math.round((n||0)*100)/100).toLocaleString('es-CO');\n"
    "// Fix21: un registro vale en US$ según la moneda de su boleta (o de su evento). Los totales de mesa, país y región suman en US$.\n"
    "function usdR(r){const t=+r.total||0;const m=r.moneda||S.eventos.find(e=>e.id===r.eventoId)?.moneda;return m&&m!=='USD'&&typeof lgConv==='function'?lgConv(t,m,'USD'):t}\n"
    "// Fix21: un monto de UN evento se muestra en la moneda del evento\n"
    "const monEv=(e,n)=>e&&e.moneda?monE(n,e.moneda):money(n);")
# metricas() (mesa, país, región)
rep("const lleg=regs.filter(r=>r.checkin).reduce((a,r)=>a+(r.personas||1),0);const ing=regs.reduce((a,r)=>a+(r.total||0),0);const venc=",
    "const lleg=regs.filter(r=>r.checkin).reduce((a,r)=>a+(r.personas||1),0);const ing=regs.reduce((a,r)=>a+usdR(r),0);const venc=")
# serie mensual del portal central
rep("ing:rs.reduce((a,r)=>a+(r.total||0),0),per:rs.reduce((a,r)=>a+(r.personas||1),0)})",
    "ing:rs.reduce((a,r)=>a+usdR(r),0),per:rs.reduce((a,r)=>a+(r.personas||1),0)})")
# «Recaudo por evento» del tablero de la mesa (barras en US$)
rep("v:S.registros.filter(r=>r.eventoId===e.id).reduce((a,r)=>a+(r.total||0),0)})),mny)",
    "v:S.registros.filter(r=>r.eventoId===e.id).reduce((a,r)=>a+usdR(r),0)})),mny)")
# pestaña Entradas del evento
rep("kpi('Recaudo',money(regs.reduce((a,r)=>a+(r.total||0),0)),pl(regs.length,'compra','compras'),1)",
    "kpi('Recaudo',monEv(e,regs.reduce((a,r)=>a+(r.total||0),0)),pl(regs.length,'compra','compras'),1)")
# próximo evento (tablero del capitán)
rep('<div class="t2 xs">Recaudo</div><b>${esc(money(ing))}</b>',
    '<div class="t2 xs">Recaudo</div><b>${esc(monEv(nx,ing))}</b>')
# informe del evento
rep("kp('Recaudo',money(ing),hx(pl(regs.length,'compra','compras')),1)",
    "kp('Recaudo',monEv(e,ing),hx(pl(regs.length,'compra','compras')),1)")
rep('<td class="num">${o.p}</td><td class="num">${esc(money(o.s))}</td>',
    '<td class="num">${o.p}</td><td class="num">${esc(monEv(e,o.s))}</td>')

# ---------------------------------------------------------------- C2 · estado: antes de la fecha nunca es «Día» ni «Cierre»
rep(""" if(f.i>=FASES.length)return{k:'CERRADO',falta:[]};
 if(e.fecha<hoy)return{k:'CIERRE',falta:[]};
 if(e.fecha===hoy||f.i===3)return{k:'DÍA',falta:[]};
 if(f.i===4)return{k:'CIERRE',falta:[]};""",
    """ // Fix21: el estado depende de la fecha. Un equipo adelantado (tareas del día o del cierre hechas antes) sigue en VENTA
 if(f.i>=FASES.length&&e.fecha<=hoy)return{k:'CERRADO',falta:[]};
 if(e.fecha<hoy)return{k:'CIERRE',falta:[]};
 if(e.fecha===hoy)return{k:'DÍA',falta:[]};""")

# ---------------------------------------------------------------- C3 · asignar delegados también en la mesa de ejemplo
rep("asignar:el=>{if(!need())return;const c=el.dataset.id;const e=S.eventos.find(x=>x.id===el.dataset.ev);if(!e)return;",
    "asignar:el=>{const c=el.dataset.id;const e=S.eventos.find(x=>x.id===el.dataset.ev);if(!e||!needM(S.mesas.find(m=>m.id===e.mesaId)))return; // Fix21: needM (antes need() bloqueaba la mesa de ejemplo)\n ")

# el delegado nuevo recibe su aviso (como cuando se reemplaza por WhatsApp)
rep("await upd('eventos',e.id,{delegados:Object.assign({},e.delegados||{},{[c]:ids})});toast('Delegados asignados')},",
    "await upd('eventos',e.id,{delegados:Object.assign({},e.delegados||{},{[c]:ids})});"
    "if(typeof waNuevo==='function'&&aprobadoEv(e))for(const pid of ids.filter(x=>!cur.has(x))){const p=S.personas.find(x=>x.id===pid);if(!p)continue;const n=S.tareas.filter(t=>t.eventoId===e.id&&t.comite===c&&t.estado!=='hecho').length;"
    "try{waNuevo(Object.assign({eventoId:e.id,mesaId:e.mesaId},waP(p,'delegado',c),{clave:'asig|'+e.id+'|'+c+'|'+p.id,codigo:'LAN-01',texto:`Hola, ${waFirst(p.nombre)}. Eres delegado de ${c} en «${e.nombre}» (${waDiaTxt(e.fecha)}). Tienes ${pl(n,'tarea','tareas')} pendientes. Toca «¿Qué me falta?» para verlas.`}))}catch(_){}} // Fix21: aviso al delegado nuevo\n"
    " toast('Delegados asignados')},")

# ---------------------------------------------------------------- C4 · escáner: la lista sin internet no se queda vieja
rep(" await upd('registros',r.id,{entraron:ya+n,checkin:r.checkin&&typeof r.checkin==='object'?r.checkin:{cuando:ahora,por},ingresos:ing});\n return{ok:true};",
    " await upd('registros',r.id,{entraron:ya+n,checkin:r.checkin&&typeof r.checkin==='object'?r.checkin:{cuando:ahora,por},ingresos:ing});\n"
    " // Fix21: si este celular ya tiene la lista sin internet, también la actualiza (si no, al perder la señal la boleta volvía a valer)\n"
    " const L0=bolLista(eid);if(L0&&L0.items&&L0.items[r.id]){L0.items[r.id].x=ya+n;L0.items[r.id].u={cuando:ahora,por};bolGuardarLista(eid)}\n"
    " return{ok:true};")
rep(" if(k==='simoff'){S.bolSimOff=el.checked;",
    " if(k==='simoff'){if(el.checked&&!bolOffline()&&BOL.esc?.eid&&bolLista(BOL.esc.eid)){try{await bolDescargar(BOL.esc.eid)}catch(_){}} // Fix21: refresca la lista justo antes de quedar sin internet\n  S.bolSimOff=el.checked;")

# ---------------------------------------------------------------- C5 · ORA-05 enviado → «Agenda del orador enviada» por aprobar
rep("\naddEventListener('hashchange',render);",
    "\n// Fix21: cuando el asistente envía el itinerario (ORA-05), la tarea «Agenda del orador enviada» pasa a «por aprobar»\n"
    "const waSync20=waSync;\n"
    "waSync=function(){const n=waSync20();try{for(const m of S.mensajes){if(m.codigo!=='ORA-05'||m.estado!=='enviado'||m.rol!=='orador')continue;const e=S.eventos.find(x=>x.id===m.eventoId);if(!e)continue;const tid=tareaId(e,'Atención al orador','Agenda del orador enviada');const t=tid&&S.tareas.find(x=>x.id===tid);\n"
    " if(t&&t.estado==='pendiente'&&(isDemo(t.id)||S.db)){t.estado='revision';upd('tareas',t.id,{estado:'revision',cambio:m.enviado||new Date().toISOString(),por:'Asistente de WhatsApp (ORA-05)'}).catch(()=>{})}}}catch(_){}return n};\n"
    "addEventListener('hashchange',render);")

# ---------------------------------------------------------------- M1 · el lugar del directorio propone su precio en el presupuesto
rep("function lgUsarLugar(e,v){e.lugarId=v.id;e.lugar=v.nombre;e.lugarCiudad=v.ciudad||'';",
    "function lgUsarLugar(e,v){e.lugarId=v.id;e.lugar=v.nombre;e.lugarCiudad=v.ciudad||'';"
    "if(+v.precioRef&&!(+e.presupuesto?.items?.lugar)&&(v.moneda||'COP')===(e.moneda||'COP'))e.presupuesto=Object.assign({},e.presupuesto,{items:Object.assign({},e.presupuesto?.items,{lugar:+v.precioRef})}); // Fix21\n ")

# ---------------------------------------------------------------- M2 · quien aprueba una tarea queda registrado con su nombre
rep("const por=tk?(s2==='hecho'?(capitan(tk.mesaId)?.nombre||'Capitán')",
    "const por=tk?(s2==='hecho'?(yo()?.nombre||capitan(tk.mesaId)?.nombre||'Capitán')")

# ---------------------------------------------------------------- D · Modo demostración (app/demo21.js + app/demo21.css)
APP = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app')
js = open(os.path.join(APP, 'demo21.js'), encoding='utf-8').read()
css = open(os.path.join(APP, 'demo21.css'), encoding='utf-8').read()
for dep in ('function vsGuardar(', 'function vsAvisar(', 'function bolEmitir(', 'function masHTML18(', 'const qrow18='):
    if dep not in s:
        sys.exit('ERROR: el modo demostración necesita ' + dep)
rep("\naddEventListener('hashchange',render);", '\n' + js.rstrip() + "\naddEventListener('hashchange',render);")
rep('\n</style>\n</head>', '\n' + css.strip() + '\n</style>\n</head>')

s = s.replace("<script>\n{\nconst COMITES=", "<script>\n{\n// Fix21 · Sprint 8 (operador simulador): ver app/fixes21.md\nconst COMITES=", 1)
if s.count('Fix21 · Sprint 8') != 1:
    sys.exit('ERROR: no se pudo poner la marca Fix21.')
open(dst, 'w', encoding='utf-8').write(s)
print('ok', dst, len(s))
