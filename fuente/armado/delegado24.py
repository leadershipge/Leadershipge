#!/usr/bin/env python3
"""delegado24 · Portal de delegado de comité: ciudad → comité → directo a su labor (sobre src23).

Uso: python3 tools/delegado24.py [app/src23.html] [app/src24.html]
- Inserta tools/delegado24.css como <style id="delegado24"> después de portales23.
- Inserta tools/delegado24.js justo antes de addEventListener('hashchange',render): es la ÚLTIMA envoltura de render().
- Ajusta el bloque portales23 con reemplazos exactos (cada uno con conteo) para que el delegado entre por ciudad + comité,
  sin paso de nombre, y tenga su propia barra (Hoy · Evento · Cambiar). Los otros portales no cambian.
src23 no se toca. Se puede correr las veces que haga falta: siempre parte de src23. Notas en app/portales23.md
"""
import os, sys

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(here)
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'app', 'src23.html')
dst = sys.argv[2] if len(sys.argv) > 2 else os.path.join(root, 'app', 'src24.html')
if os.path.abspath(src) == os.path.abspath(dst):
    sys.exit('ERROR: la salida debe ser un archivo distinto de la entrada.')
s = open(src, encoding='utf-8').read()
if 'delegado24' in s:
    sys.exit('ERROR: la base ya tiene delegado24.')
for req in ('<style id="portales23">', 'const render23=render;', 'function permite23(', 'P23.como='):
    if req not in s:
        sys.exit('ERROR: a la base le falta ' + req + ' (se espera src23).')
css = open(os.path.join(here, 'delegado24.css'), encoding='utf-8').read()
js = open(os.path.join(here, 'delegado24.js'), encoding='utf-8').read()
if '</script>' in js or '</style>' in css:
    sys.exit('ERROR: el JS/CSS no puede contener etiquetas de cierre.')


def rep(old, new, cnt=1):
    global s
    n = s.count(old)
    if n != cnt:
        sys.exit(f'ERROR: se esperaba {cnt} vez y aparece {n}: {old[:100]!r}')
    s = s.replace(old, new)


# --- estilos y módulo ---
rep('</style>\n</head>', '</style>\n<style id="delegado24">\n' + css + '\n</style>\n</head>')
rep("addEventListener('hashchange',render);\ngenDemo();", js + "\naddEventListener('hashchange',render);\ngenDemo();")

# --- portales23: el delegado se define por mesa + comité (la persona es opcional) ---
rep("deleg:{n:'Portal de delegado de comité',k:'Delegado',c:'Integrante de un comité',d:'Solo lo que te toca hoy y tus tareas. Nada más.'}",
    "deleg:{n:'Portal de delegado de comité',k:'Delegado',c:'Integrante de un comité',d:'Marca tu ciudad y tu comité y entras directo a tu labor.'}")
rep("function com23(){const p=yo18();",
    "function com23(){if(S.tipo==='deleg'&&S.com23)return S.com23;const p=yo18();")
rep("if(t==='deleg')return ['yo','interno','tareas','evento'].includes(h);",
    "if(t==='deleg')return permDel24(h);")
rep("S.com23=t==='capcom'?(p&&p.comite||com||''):''",
    "S.com23=t==='capcom'||t==='deleg'?(p&&p.comite||com||''):''")
rep("S.com23=t==='capcom'?(p.comite||''):'';ls.set('la-com23',S.com23);",
    "S.com23=t==='capcom'||t==='deleg'?(p.comite||''):'';ls.set('la-com23',S.com23);if(t==='deleg'&&p.comite)ls.set(d24Key(p.mesaId,p.comite),pid);")
# entrada: ciudad → comité (sin «¿Quién eres?»)
rep("const pasos=g.t==='capcom'?['mesa','com','yo']:['mesa','yo'];",
    "const pasos=g.t==='capcom'?['mesa','com','yo']:g.t==='deleg'?['mesa','com']:['mesa','yo'];")
rep("body=head('¿De qué mesa?','Busca tu ciudad.')",
    "body=head(g.t==='deleg'?'¿De qué ciudad?':'¿De qué mesa?','Busca tu ciudad.')")
rep(" else if(g.paso==='com'){body=head(",
    " else if(g.paso==='com'&&g.t==='deleg'){body=comGateDel24(g,ms,head)}\n else if(g.paso==='com'){body=head(")
rep("g.paso=g.t==='capcom'?'com':'yo';", "g.paso=g.t==='capcom'||g.t==='deleg'?'com':'yo';")
rep("g23Com:el=>{const g=P23.g;if(!g)return;g.com=el.dataset.id;g.paso='yo';",
    "g23Com:el=>{const g=P23.g;if(!g)return;g.com=el.dataset.id;if(g.t==='deleg'){entrar23('deleg',g.mesa,null,g.com);return}g.paso='yo';")
# «No soy yo» del delegado: vuelve al «¿Cómo te llamas?» opcional, no a la entrada
rep("noSoyYo:el=>{const t=tipo23();if(",
    "noSoyYo:el=>{const t=tipo23();if(t==='deleg'&&S.tipo==='deleg'&&enMesa()){noSoyDel24();return}if(")
# barra: Hoy · Evento · Cambiar
rep("deleg:[['yo','inicio','Hoy'],['tareas','check','Mis tareas'],['evento','cal','Evento']]};",
    "deleg:[['yo','inicio','Hoy'],['evento','cal','Evento']]};")
rep("+(t==='deleg'?'':`<button type=\"button\" id=\"masBtn\"",
    "+(t==='deleg'?`<button type=\"button\" id=\"d24Cambiar\" data-a=\"d24Cambiar\">${sv18('portal',23)}<span>Cambiar</span></button>`:`<button type=\"button\" id=\"masBtn\"")
rep(" return ['yo','tareas','evento'].includes(v)?v:'yo'}", " return v==='evento'?'evento':'yo'}")
rep("nav.innerHTML=`<div class=\"gl\">${esc(lab)}</div>${TAB23[t].map(it).join('')}",
    "nav.innerHTML=`<div class=\"gl\">${esc(lab)}</div>${TAB23[t].map(it).join('')}${t==='deleg'?`<a href=\"#\" data-a=\"d24Cambiar\" data-k23=\"cambiar\">${sv18('portal',18)}Cambiar</a>`:''}")
rep("const key=t+'|'+(t==='capcom'?com23():'');", "const key=t+'|'+(t==='capcom'||t==='deleg'?com23():'');", 2)
rep("capcom:com23()||'Tu comité',deleg:'Tu día'}[t];", "capcom:com23()||'Tu comité',deleg:com23()||'Tu labor'}[t];")
rep("t==='deleg'?'Delegado'+(p&&p.comite?' de '+p.comite:'')", "t==='deleg'?'Delegado de '+com23()")
# sin persona, el delegado NO vuelve a «¿Quién eres?»
rep("if(S.loaded&&enMesa()&&MESA_T23.includes(S.tipo)&&!(typeof DM",
    "if(S.loaded&&enMesa()&&MESA_T23.includes(S.tipo)&&S.tipo!=='deleg'&&!(typeof DM")
# pantallas propias del delegado: Hoy, Ver todas, Evento y la herramienta de su comité
rep("const propia=S.loaded&&T&&(NUEVAS23.includes(h2)||(T==='deleg'&&h2==='evento'));",
    "const propia=S.loaded&&T&&(NUEVAS23.includes(h2)||(T==='deleg'&&DEL24R.includes(h2)));")
rep("app.innerHTML=h2==='tareas'?renderTareas23():", "app.innerHTML=T==='deleg'?renderDel24(h2):h2==='tareas'?renderTareas23():")
rep("${T2==='capcom'&&com23()?' · '+esc(com23()):''}", "${(T2==='capcom'||T2==='deleg')&&com23()?' · '+esc(com23()):''}")

open(dst, 'w', encoding='utf-8').write(s)
print('ok', dst, len(s), 'bytes')
