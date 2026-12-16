#!/usr/bin/env python3
"""Sprint 5 · Lugares, proveedores, gastos y cierre de caja.
Uso: python3 tools/merge_lugares.py ENTRADA.html SALIDA.html
Lee app/lugares.js y app/lugares.css. Cada inserción exige un conteo exacto; si algo no calza, aborta sin escribir.
Se niega a aplicarse dos veces.

No reemplaza el cuerpo de ninguna función. Inserciones de texto:
  1. view(): agrega 'lugares','aprender' a la lista de vistas (justo después de 'interno').
  2. render(): agrega lugares:renderLugares, aprender:renderAprender al despacho de vistas.
  3. renderEvento: pestaña ['gastos','Gastos y caja'] antes de ['datos','Ficha'] y su rama (body=cajaTab(e)).
  4. Arranque: demoLugares() después de demoFicha() (antes de demoMalla/demoFlyers, que ven el lugar ya del directorio).
  5. lugares.js antes de  addEventListener('hashchange',render);  (después de design18).
  6. lugares.css antes de  </style></head>  (después de design18.css, gana por orden).
lugares.js ENVUELVE (llama a la original y agrega): render, wzBody, wzLeer, yoAcciones, integrantesCard, masHTML18.
No toca avisos/WhatsApp (solo crea registros en la colección avisos). Se puede aplicar antes o después del módulo de WhatsApp.
"""
import re, sys, os

APP = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app')
if len(sys.argv) != 3:
    sys.exit(__doc__)
src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()
js = open(os.path.join(APP, 'lugares.js'), encoding='utf-8').read()
css = open(os.path.join(APP, 'lugares.css'), encoding='utf-8').read()
if 'Sprint 5: Lugares, proveedores' in s or 'function renderLugares(' in s:
    sys.exit('Este HTML ya tiene el módulo de lugares.')


def sub1(pat, repl, what, flags=0):
    """Reemplazo por regex que debe coincidir exactamente una vez."""
    global s
    n = len(re.findall(pat, s, flags))
    if n != 1:
        sys.exit(f'ERROR ({what}): se esperaba 1 coincidencia y hay {n}')
    s = re.sub(pat, repl, s, count=1, flags=flags)
    print('ok:', what)


# 1) view(): lista de vistas
sub1(r"(const view=\(\)=>\{[^\n]*?return \[)'interno',", r"\1'interno','lugares','aprender',", "view(): 'lugares','aprender'")
# 2) despacho de render()
sub1(r"\(\{interno:renderInterno,", "({interno:renderInterno,lugares:renderLugares,aprender:renderAprender,", 'render(): despacho')
# 3) pestaña y rama en renderEvento
sub1(r",\['datos','Ficha'\]\],'evTab'\)", ",['gastos','Gastos y caja'],['datos','Ficha']],'evTab')", 'renderEvento: pestaña')
sub1(r"\}else if\(S\.evTab==='informe'\)\{body=informeTab\(e\)", "}else if(S.evTab==='gastos'){body=cajaTab(e)}else if(S.evTab==='informe'){body=informeTab(e)", 'renderEvento: rama gastos')
# 4) arranque: datos de ejemplo
sub1(r"(?m)^(genDemo\(\);[^\n]*?demoFicha\(\);)", r"\1demoLugares();", 'arranque: demoLugares()')
# 5) JS
anchor = "\naddEventListener('hashchange',render);"
if s.count(anchor) != 1:
    sys.exit(f'ERROR: ancla hashchange: {s.count(anchor)}')
if 'function masHTML18(' not in s or s.index('function masHTML18(') > s.index(anchor):
    sys.exit('ERROR: falta design18 (masHTML18) antes del ancla: aplica design18.py primero')
s = s.replace(anchor, '\n' + js.rstrip() + '\n' + anchor)
print('ok: lugares.js')
# 6) CSS
a2 = '\n</style>\n</head>'
if s.count(a2) != 1:
    sys.exit(f'ERROR: ancla </style></head>: {s.count(a2)}')
s = s.replace(a2, '\n/* ===== lugares ===== */\n' + css.strip() + a2)
print('ok: lugares.css')

open(dst, 'w', encoding='utf-8').write(s)
print('ok', dst, len(s))
