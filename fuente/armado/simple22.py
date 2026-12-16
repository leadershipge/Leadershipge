#!/usr/bin/env python3
"""simple22 · Sprint de simplificación sobre src21.

Uso: python3 tools/simple22.py [app/src21.html] [app/src22.html]
Inserta tools/simple22.css al final del <head> y tools/simple22.js como la última envoltura de render(),
justo antes de addEventListener('hashchange',render). La línea de arranque (genDemo();…mix();render();)
queda intacta. src21 no se toca. Se puede correr las veces que haga falta: siempre parte de src21.
Decisiones en app/simple22.md.
"""
import os, sys

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(here)
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'app', 'src21.html')
dst = sys.argv[2] if len(sys.argv) > 2 else os.path.join(root, 'app', 'src22.html')
if os.path.abspath(src) == os.path.abspath(dst):
    sys.exit('ERROR: la salida debe ser un archivo distinto de la entrada.')
s = open(src, encoding='utf-8').read()
if 'simple22' in s:
    sys.exit('ERROR: la base ya tiene simple22.')
for req in ('Fix21', 'function masHTML18(', 'function wzPintar(', 'const renderDM0=render;'):
    if req not in s:
        sys.exit('ERROR: a la base le falta ' + req + ' (se espera src21).')
css = open(os.path.join(here, 'simple22.css'), encoding='utf-8').read()
js = open(os.path.join(here, 'simple22.js'), encoding='utf-8').read()
if '</script>' in js or '</style>' in css:
    sys.exit('ERROR: el JS/CSS no puede contener etiquetas de cierre.')


def rep(old, new, cnt=1):
    global s
    n = s.count(old)
    if n != cnt:
        sys.exit(f'ERROR: se esperaba {cnt} vez y aparece {n}: {old[:100]!r}')
    s = s.replace(old, new)


rep('</style>\n</head>', '</style>\n<style id="simple22">\n' + css + '\n</style>\n</head>')
rep("addEventListener('hashchange',render);\ngenDemo();",
    js + "\naddEventListener('hashchange',render);\ngenDemo();")
# velocidad: los registros de un evento salen de un índice por evento (antes: filtrar todos los registros por cada evento)
rep("const lgRegs=e=>S.registros.filter(r=>r.eventoId===e.id&&!r.anulada);",
    "const lgRegs=e=>{const R=S.registros;let c=lgRegs.c;if(!c||c.R!==R||c.n!==R.length){c=lgRegs.c={R,n:R.length,m:new Map()};for(const r of R){const a=c.m.get(r.eventoId);if(a)a.push(r);else c.m.set(r.eventoId,[r])}}return (c.m.get(e.id)||[]).filter(r=>!r.anulada)}; // simple22: índice por evento")
# velocidad: addDays y diff son funciones puras que se llaman miles de veces al armar los datos de ejemplo: se memorizan
rep("const addDays=(ymd,n)=>{const [y,m,d]=ymd.split('-').map(Number);const t=new Date(y,m-1,d+n);return t.getFullYear()+'-'+pad(t.getMonth()+1)+'-'+pad(t.getDate())};",
    "const AD22=new Map(),DF22=new Map(); // simple22: memorias de funciones puras\n"
    "const addDays=(ymd,n)=>{const k=ymd+'|'+n;let r=AD22.get(k);if(r===undefined){const [y,m,d]=ymd.split('-').map(Number);const t=new Date(y,m-1,d+n);r=t.getFullYear()+'-'+pad(t.getMonth()+1)+'-'+pad(t.getDate());if(AD22.size>50000)AD22.clear();AD22.set(k,r)}return r};")
rep("const diff=(a,b)=>{const p=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};return Math.round((p(a)-p(b))/864e5)};",
    "const diff=(a,b)=>{const k=a+'|'+b;let r=DF22.get(k);if(r===undefined){const p=s=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d)};r=Math.round((p(a)-p(b))/864e5);if(DF22.size>50000)DF22.clear();DF22.set(k,r)}return r};")
# el aviso «Inicia sesión…» no aplica dentro de una mesa de ejemplo (allí no se guarda nada)
rep("toast('Inicia sesión para usar la plataforma.');return}",
    "if(!(enMesa()&&isDemo(S.portal)))toast('Inicia sesión para usar la plataforma.');return} // simple22")
open(dst, 'w', encoding='utf-8').write(s)
print('ok', dst, len(s), 'bytes')
