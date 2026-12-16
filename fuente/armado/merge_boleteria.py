#!/usr/bin/env python3
"""Sprint 4 · Boletería segura.
Uso: python3 merge_boleteria.py ENTRADA.html SALIDA.html
Reemplaza (cuerpo completo) las funciones:  regRows, renderPagina
Agrega boleteria.js antes de  addEventListener('hashchange',render);
  (sobrescribe la acción A.checkin y envuelve render() para #boleta/<token> y #escaner/<eventoId>;
   agrega las colecciones 'llaves' y 'rechazos' en tiempo de ejecución, sin editar COLS/D/S)
Agrega boleteria.css antes de </style>.
No toca flyerHTML, flyerPNG ni flyerTab (módulo de flyer). Se puede correr antes o después de ese módulo.
"""
import sys, os
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app')
if len(sys.argv) != 3:
    sys.exit(__doc__)
src, out = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()
js = open(os.path.join(A, 'boleteria.js'), encoding='utf-8').read()
css = open(os.path.join(A, 'boleteria.css'), encoding='utf-8').read()

if 'Sprint 4: Boletería segura' in s:
    sys.exit('La entrada ya tiene el módulo de boletería.')

def func_span(s, name):
    """Inicio y fin de 'function name(' a nivel de línea: termina donde empieza la siguiente
    declaración de primer nivel (línea que arranca con function/const/let/async function/document./addEventListener/// )."""
    key = '\nfunction ' + name + '('
    if s.count(key) != 1:
        sys.exit(f'función {name}: {s.count(key)} coincidencias')
    i = s.index(key) + 1
    j = i
    starts = ('function ', 'async function ', 'const ', 'let ', 'var ', 'document.', 'addEventListener', '//', '$(', 'Object.assign', '}\n</script>')
    while True:
        k = s.index('\n', j) + 1
        line = s[k:k + 40]
        if line.startswith(starts) or line.strip() == '':
            return i, k
        j = k

def take(js, name):
    key = 'function ' + name + '('
    i = js.index(key)
    j = i
    starts = ('function ', 'async function ', 'const ', 'let ', 'document.', 'addEventListener', '//', 'Object.assign', '[', 'window.')
    while True:
        k = js.index('\n', j) + 1
        if js[k:k + 40].startswith(starts) or js[k:k + 1] == '\n':
            return js[i:k], js[:i] + js[k:]
        j = k

REPL = ['regRows', 'renderPagina']
for name in REPL:
    body, js = take(js, name)
    i, k = func_span(s, name)
    s = s[:i] + body + s[k:]
    print('reemplazada:', name)

anchor = "addEventListener('hashchange',render);"
if s.count(anchor) != 1:
    sys.exit('ancla hashchange: %d' % s.count(anchor))
s = s.replace(anchor, js + '\n' + anchor)
if s.count('</style>') < 1:
    sys.exit('sin </style>')
i = s.index('</style>')
s = s[:i] + css + s[i:]
open(out, 'w', encoding='utf-8').write(s)
print('ok', out, len(s))
