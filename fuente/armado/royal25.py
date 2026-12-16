#!/usr/bin/env python3
"""royal25 · ROYAL «Resumen continental»: tamaño y alcance de la red como cifras grandes (sobre src24).

Uso: python3 tools/royal25.py [app/src24.html] [app/src25.html]
- Inserta tools/royal25.css como <style id="royal25"> después de delegado24.
- Inserta tools/royal25.js justo antes de addEventListener('hashchange',render): es la ÚLTIMA envoltura de render().
src24 no se toca. Se puede correr las veces que haga falta: siempre parte de src24. Notas en app/portales23.md
"""
import os, sys

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(here)
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'app', 'src24.html')
dst = sys.argv[2] if len(sys.argv) > 2 else os.path.join(root, 'app', 'src25.html')
if os.path.abspath(src) == os.path.abspath(dst):
    sys.exit('ERROR: la salida debe ser un archivo distinto de la entrada.')
s = open(src, encoding='utf-8').read()
if 'royal25' in s:
    sys.exit('ERROR: la base ya tiene royal25.')
for req in ('<style id="delegado24">', 'const render23=render;', 'function universo(', 'function salud(', 'const bolEntraron='):
    if req not in s:
        sys.exit('ERROR: a la base le falta ' + req + ' (se espera src24).')
css = open(os.path.join(here, 'royal25.css'), encoding='utf-8').read()
js = open(os.path.join(here, 'royal25.js'), encoding='utf-8').read()
if '</script>' in js or '</style>' in css:
    sys.exit('ERROR: el JS/CSS no puede contener etiquetas de cierre.')


def rep(old, new, cnt=1):
    global s
    n = s.count(old)
    if n != cnt:
        sys.exit(f'ERROR: se esperaba {cnt} vez y aparece {n}: {old[:100]!r}')
    s = s.replace(old, new)


rep('</style>\n</head>', '</style>\n<style id="royal25">\n' + css + '\n</style>\n</head>')
rep("addEventListener('hashchange',render);\ngenDemo();", js + "\naddEventListener('hashchange',render);\ngenDemo();")

open(dst, 'w', encoding='utf-8').write(s)
print('ok', dst, len(s), 'bytes')
