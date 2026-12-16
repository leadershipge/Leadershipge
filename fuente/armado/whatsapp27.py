#!/usr/bin/env python3
"""whatsapp27 · WhatsApp como interfaz principal de cada rol (sobre src26).

Uso: python3 app/tools/whatsapp27.py [app/src26.html] [app/src27.html]
- Inserta tools/whatsapp27.css como <style id="whatsapp27"> después de arreglos26.
- Inserta tools/whatsapp27.js justo antes de addEventListener('hashchange',render): es la ÚLTIMA envoltura de render().
- Un ajuste exacto (con conteo): el botón de ORA-01 «Quiero hablar con alguien» (25 caracteres) pasa a
  «Hablar con alguien» (18), porque WhatsApp Cloud API limita el título de un botón a 20 caracteres.
src26 no se toca. Se puede correr las veces que haga falta: siempre parte de src26. Notas en app/whatsapp-produccion.md
"""
import os, sys

here = os.path.dirname(os.path.abspath(__file__))      # app/tools
app = os.path.dirname(here)                              # app
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(app, 'src26.html')
dst = sys.argv[2] if len(sys.argv) > 2 else os.path.join(app, 'src27.html')
if os.path.abspath(src) == os.path.abspath(dst):
    sys.exit('ERROR: la salida debe ser un archivo distinto de la entrada.')
s = open(src, encoding='utf-8').read()
if 'whatsapp27' in s:
    sys.exit('ERROR: la base ya tiene whatsapp27.')
for req in ('<style id="arreglos26">', 'const DEBUG26=', 'function rapEv26(', 'function waAccion(', 'function bolEmitir(', 'function waSync(', 'const P23={'):
    if req not in s:
        sys.exit('ERROR: a la base le falta ' + req + ' (se espera src26).')
css = open(os.path.join(here, 'whatsapp27.css'), encoding='utf-8').read()
js = open(os.path.join(here, 'whatsapp27.js'), encoding='utf-8').read()
if '</script>' in js or '</style>' in css:
    sys.exit('ERROR: el JS/CSS no puede contener etiquetas de cierre.')


def rep(old, new, cnt=1):
    global s
    n = s.count(old)
    if n != cnt:
        sys.exit(f'ERROR: se esperaba {cnt} vez y aparece {n}: {old[:100]!r}')
    s = s.replace(old, new)


# ---- límite de 20 caracteres por botón (Cloud API)
rep("['Quiero hablar con alguien','humano']", "['Hablar con alguien','humano']")

# ---- estilos y módulo
rep('</style>\n</head>', '</style>\n<style id="whatsapp27">\n' + css + '\n</style>\n</head>')
rep("addEventListener('hashchange',render);\ngenDemo();", js + "\naddEventListener('hashchange',render);\ngenDemo();")

open(dst, 'w', encoding='utf-8').write(s)
print('ok', dst, len(s), 'bytes')
