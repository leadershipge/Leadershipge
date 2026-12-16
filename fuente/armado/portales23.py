#!/usr/bin/env python3
"""portales23 · La plataforma dividida en 4 portales que se eligen al inicio (sobre src22).

Uso: python3 tools/portales23.py [app/src22.html] [app/src23.html]
Inserta tools/portales23.css al final del <head> (después de simple22) y tools/portales23.js como la ÚLTIMA envoltura
de render(), justo antes de addEventListener('hashchange',render). La línea de arranque (genDemo();…mix();render();)
queda intacta. src22 no se toca. Se puede correr las veces que haga falta: siempre parte de src22.
Decisiones en app/portales23.md
"""
import os, sys

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(here)
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'app', 'src22.html')
dst = sys.argv[2] if len(sys.argv) > 2 else os.path.join(root, 'app', 'src23.html')
if os.path.abspath(src) == os.path.abspath(dst):
    sys.exit('ERROR: la salida debe ser un archivo distinto de la entrada.')
s = open(src, encoding='utf-8').read()
if 'portales23' in s:
    sys.exit('ERROR: la base ya tiene portales23.')
for req in ('<style id="simple22">', 'const render22=render;', 'function renderGate(', 'function capHome22(', 'function dmIr('):
    if req not in s:
        sys.exit('ERROR: a la base le falta ' + req + ' (se espera src22).')
css = open(os.path.join(here, 'portales23.css'), encoding='utf-8').read()
js = open(os.path.join(here, 'portales23.js'), encoding='utf-8').read()
if '</script>' in js or '</style>' in css:
    sys.exit('ERROR: el JS/CSS no puede contener etiquetas de cierre.')


def rep(old, new, cnt=1):
    global s
    n = s.count(old)
    if n != cnt:
        sys.exit(f'ERROR: se esperaba {cnt} vez y aparece {n}: {old[:100]!r}')
    s = s.replace(old, new)


rep('</style>\n</head>', '</style>\n<style id="portales23">\n' + css + '\n</style>\n</head>')
rep("addEventListener('hashchange',render);\ngenDemo();",
    js + "\naddEventListener('hashchange',render);\ngenDemo();")
# el aviso «Inicia sesión…» tampoco sale en la entrada de portales (ahí todavía no se ha elegido nada)
rep("if(!(enMesa()&&isDemo(S.portal)))toast('Inicia sesión para usar la plataforma.');return} // simple22",
    "if(S.portal&&!(enMesa()&&isDemo(S.portal)))toast('Inicia sesión para usar la plataforma.');return} // simple22 · portales23")
open(dst, 'w', encoding='utf-8').write(s)
print('ok', dst, len(s), 'bytes')
