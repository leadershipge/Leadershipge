#!/usr/bin/env python3
"""Sprint 3 · motor de flyers. Aplica flyers.js y flyers.css sobre un HTML base (src15 o src15 + boletería).

Uso: python3 merge_flyers.py ENTRADA.html SALIDA.html

Reemplaza (borra la definición vieja; la nueva va en flyers.js):
  - function flyerHTML   - function flyerPNG   - function flyerTab   - const flyerOK
Inserta (sin tocar el resto de la función):
  - renderComite: tarjeta flyersCard(ms) en el comité de Comunicaciones
  - renderCapitan: tarjeta flyersCard(ms,1) después de mallaResumen(ms)
  - arranque: demoFlyers() después de demoMalla()
  - <head>: fuentes Oswald e Inter 300/800/900 (Google Fonts; sin red se usa Inter comprimida)
  - flyers.js antes de "Object.assign(A,A2,..." y flyers.css antes del primer </style>
No toca renderPagina, registros, check-in, boleta QR ni renderEvento.
"""
import re, sys, os

APP = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app')
if len(sys.argv) != 3:
    sys.exit(__doc__)
src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()
js = open(os.path.join(APP, 'flyers.js'), encoding='utf-8').read()
css = open(os.path.join(APP, 'flyers.css'), encoding='utf-8').read()
if 'Sprint 3: Motor de flyers' in s:
    sys.exit('Este HTML ya tiene el módulo de flyers.')


def rep(old, new, cnt=1):
    global s
    n = s.count(old)
    if n != cnt:
        sys.exit(f'Se esperaba {cnt} vez y aparece {n}: {old[:90]}')
    s = s.replace(old, new)


def quitar_funcion(nombre, prefijo='function '):
    """Borra una definición de nivel superior: su primera línea y las de continuación (empiezan con espacio)."""
    global s
    m = re.search(r'(?m)^(async )?' + re.escape(prefijo + nombre) + r'\b', s)
    if not m:
        sys.exit(f'No encontré {prefijo}{nombre}')
    i = m.start()
    j = s.index('\n', i) + 1
    while j < len(s) and s[j] == ' ':
        j = s.index('\n', j) + 1
    bloque = s[i:j]
    if not bloque.rstrip().endswith(('}', ';', '`')):
        sys.exit(f'El bloque de {nombre} no termina como se esperaba')
    if s.count(prefijo + nombre + '(') + s.count(prefijo + nombre + '=') > 1:
        sys.exit(f'{nombre} está definida más de una vez')
    s = s[:i] + s[j:]
    return len(bloque)


hechos = []
for f in ('flyerHTML', 'flyerPNG', 'flyerTab'):
    hechos.append(f'{f} ({quitar_funcion(f)} bytes)')
hechos.append(f'flyerOK ({quitar_funcion("flyerOK", "const ")} bytes)')

# comité de Comunicaciones y capitán
rep("c==='Oradores'?oradoresCard(ms)", "c==='Comunicaciones'?flyersCard(ms):c==='Oradores'?oradoresCard(ms)")
rep("${evalCard(ms)}${mallaResumen(ms)}", "${evalCard(ms)}${mallaResumen(ms)}${flyersCard(ms,1)}")
# datos de ejemplo
m = re.search(r'(?m)^genDemo\(\);[^\n]*?demoMalla\(\);', s)
if not m:
    sys.exit('No encontré la línea de arranque con demoMalla()')
s = s[:m.end()] + 'demoFlyers();' + s[m.end():]
# fuentes
if 'family=Oswald' not in s:
    m = re.search(r'<link href="https://fonts\.googleapis\.com/css2[^>]*>', s)
    if not m:
        sys.exit('No encontré el link de Google Fonts')
    s = s[:m.end()] + '\n<link href="https://fonts.googleapis.com/css2?family=Oswald:wght@400;700&family=Inter:wght@300;800;900&display=swap" rel="stylesheet">' + s[m.end():]
# módulo JS antes de Object.assign(A,A2,...)
m = re.search(r'\nObject\.assign\(A,A2,[^\n]*\);', s)
if not m:
    sys.exit('No encontré Object.assign(A,A2,...)')
s = s[:m.start()] + '\n' + js.rstrip() + s[m.start():]
# CSS
i = s.index('</style>')
s = s[:i] + css + s[i:]

open(dst, 'w', encoding='utf-8').write(s)
print('ok', dst, len(s))
print('Reemplazadas:', ', '.join(hechos))
print('Insertadas: flyersCard en renderComite (Comunicaciones) y renderCapitan; demoFlyers() en el arranque; fuentes; flyers.js; flyers.css')
