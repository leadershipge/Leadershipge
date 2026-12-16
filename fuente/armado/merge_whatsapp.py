#!/usr/bin/env python3
"""Sprint 6 · Asistente de WhatsApp. Aplica app/whatsapp.js y app/whatsapp.css sobre un HTML base (src18 o posterior).

Uso: python3 tools/merge_whatsapp.py ENTRADA.html SALIDA.html

No reemplaza ninguna función del código fuente. En tiempo de ejecución el módulo:
  - envuelve render()      (rutas #asistente, #asistente/c/<conv>, #asistente/ev/<id>, #asistente-publico;
                            tarjeta «Mensajes del asistente» en el evento, costo por mesa en el portal central,
                            acceso al asistente público en la Cartelera, enlace en la barra lateral)
  - envuelve masHTML18()   (grupo «Asistente» en la hoja «Más» del celular)
  - agrega las colecciones 'mensajes' y 'pedidosOrador' a COLS/D/S.R (sin editar sus definiciones)
  - agrega las acciones AWA a A
Inserta:
  - whatsapp.js justo antes de  addEventListener('hashchange',render);  (después de design18 y boletería)
  - whatsapp.css al final del <style> principal (antes de '\\n</style>\\n</head>')
Exige: design18 (masHTML18, qrow18, sv18), Sprint 1 (avisos, aprobarEv, cambioOrador), flyers (flyerHTML, flyAprobar).
No toca lugares, gastos, presupuesto ni proveedores (módulo paralelo).
Se niega a aplicarse dos veces.
"""
import os, sys

APP = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app')
MARCA = 'Sprint 6: Asistente de WhatsApp'
if len(sys.argv) != 3:
    sys.exit(__doc__)
src, dst = sys.argv[1], sys.argv[2]
if os.path.abspath(src) == os.path.abspath(dst):
    sys.exit('ERROR: la salida debe ser un archivo distinto de la entrada.')
s = open(src, encoding='utf-8').read()
js = open(os.path.join(APP, 'whatsapp.js'), encoding='utf-8').read()
css = open(os.path.join(APP, 'whatsapp.css'), encoding='utf-8').read()

if MARCA in s:
    sys.exit('ERROR: esta entrada ya tiene el módulo de WhatsApp (no se aplica dos veces).')

# dependencias que el módulo usa por nombre (todas viven en el mismo bloque del <script>)
REQ = ['function masHTML18(', 'const qrow18=', 'const sv18=', 'async function aprobarEv(', 'async function cambioOrador(',
       'async function confirmarOrador(', 'function flyerHTML(', 'flyAprobar:', "const COLS=", 'function semaforo(',
       'const TZ_PAIS=', 'function equilibrio(', 'const publicable=', 'function cerrarMas18(']
falta = [r for r in REQ if r not in s]
if falta:
    sys.exit('ERROR: a la base le falta: ' + ', '.join(falta))

ANCLA_JS = "\naddEventListener('hashchange',render);"
ANCLA_CSS = '\n</style>\n</head>'
for a in (ANCLA_JS, ANCLA_CSS):
    n = s.count(a)
    if n != 1:
        sys.exit(f'ERROR: el ancla {a.strip()!r} aparece {n} veces (se esperaba 1).')

s = s.replace(ANCLA_JS, '\n' + js.rstrip() + '\n' + ANCLA_JS)
s = s.replace(ANCLA_CSS, '\n' + css.strip() + ANCLA_CSS)

if s.count(MARCA) != 1:
    sys.exit('ERROR: la marca del módulo no quedó exactamente una vez.')
open(dst, 'w', encoding='utf-8').write(s)
print('ok', dst, len(s))
print('Funciones reemplazadas en el código fuente: ninguna.')
print('Envueltas en tiempo de ejecución: render, masHTML18. Colecciones nuevas: mensajes, pedidosOrador.')
