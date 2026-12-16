#!/usr/bin/env python3
"""Sprint 7 · Visita del orador, informe automático, encuesta al público y mejora continua.
Aplica app/visita.js y app/visita.css sobre un HTML base (src19 o posterior: design18 + lugares + WhatsApp).

Uso: python3 tools/merge_visita.py ENTRADA.html SALIDA.html

Cada inserción exige un conteo exacto; si algo no calza, aborta sin escribir. Se niega a aplicarse dos veces.
No reemplaza el cuerpo de ninguna función del código fuente. Inserciones de texto:
  1. visita.js justo antes de  addEventListener('hashchange',render);  (después de lugares y WhatsApp, que envuelve)
  2. visita.css al final del <style> principal (antes de '\\n</style>\\n</head>')
  3. Arranque: vsArranque() después de demoFlyers(); (agrega las tareas de la Visita a la fase Producción y los datos
     de ejemplo: Visita de 3 días, encuestas, mensajes, reunión de mesa y compromisos)
En tiempo de ejecución visita.js ENVUELVE (llama a la original y agrega): render, informeTab, yoAcciones, histEval,
waGenerar. Agrega 'planeado' a lgEstG, la plantilla VIS-01 a WA_T y las colecciones visitas, encuestas, reuniones y
compromisos a COLS/D/S.R.
"""
import os, re, sys

APP = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app')
MARCA = 'Sprint 7: Visita del orador'
if len(sys.argv) != 3:
    sys.exit(__doc__)
src, dst = sys.argv[1], sys.argv[2]
if os.path.abspath(src) == os.path.abspath(dst):
    sys.exit('ERROR: la salida debe ser un archivo distinto de la entrada.')
s = open(src, encoding='utf-8').read()
js = open(os.path.join(APP, 'visita.js'), encoding='utf-8').read()
css = open(os.path.join(APP, 'visita.css'), encoding='utf-8').read()

if MARCA in s or 'function vsArranque(' in s:
    sys.exit('ERROR: esta entrada ya tiene el módulo de la Visita (no se aplica dos veces).')

# dependencias que el módulo usa por nombre (mismo bloque del <script>)
REQ = ['function informeTab(', 'function cumpleCom(', 'function yoAcciones(', 'function histEval(', 'function vbars(',
       'function hbars(', 'const FASES=', 'const verNivel=', 'const CRITERIOS=', 'function masHTML18(', 'const qrow18=',
       'function evHero18(',                                   # design18
       'function lgCaja(', 'const lgEstG=', 'function lgDlg(', 'function lgCajaDemo(', 'function demoLugares(',  # lugares
       'function waGenerar(', 'const WA_T=', 'function waTotales(', 'function waNuevo(', 'function waPatch(',     # WhatsApp
       'const COLS=', 'function conIdentidad(', 'const tareaId=']
falta = [r for r in REQ if r not in s]
if falta:
    sys.exit('ERROR: a la base le falta: ' + ', '.join(falta))

ANCLA_JS = "\naddEventListener('hashchange',render);"
ANCLA_CSS = '\n</style>\n</head>'
for a in (ANCLA_JS, ANCLA_CSS):
    n = s.count(a)
    if n != 1:
        sys.exit(f'ERROR: el ancla {a.strip()!r} aparece {n} veces (se esperaba 1).')
# el módulo tiene que quedar después de WhatsApp y lugares (envuelve sus funciones)
for dep in ('function waGenerar(', 'function lgCaja('):
    if s.index(dep) > s.index(ANCLA_JS):
        sys.exit(f'ERROR: {dep} está después del ancla; aplica primero lugares y WhatsApp.')

ARR = re.compile(r"(?m)^(genDemo\(\);[^\n]*?demoFlyers\(\);)")
n = len(ARR.findall(s))
if n != 1:
    sys.exit(f'ERROR: arranque con demoFlyers(): se esperaba 1 coincidencia y hay {n}.')

s = s.replace(ANCLA_JS, '\n' + js.rstrip() + '\n' + ANCLA_JS)
s = s.replace(ANCLA_CSS, '\n' + css.strip() + ANCLA_CSS)
s = ARR.sub(r'\1vsArranque();', s, count=1)

if s.count(MARCA) != 1 or s.count('vsArranque();') != 1:
    sys.exit('ERROR: la marca o el arranque del módulo no quedaron exactamente una vez.')
open(dst, 'w', encoding='utf-8').write(s)
print('ok', dst, len(s))
print('Funciones reemplazadas en el código fuente: ninguna.')
print('Envueltas en tiempo de ejecución: render, informeTab, yoAcciones, histEval, waGenerar.')
print('Colecciones nuevas: visitas, encuestas, reuniones, compromisos. Rutas: #visita/<id>, #encuesta/<id> (pública).')
