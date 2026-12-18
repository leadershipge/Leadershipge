#!/usr/bin/env python3
"""supabase28 · conecta el portal a Supabase sin reescribirlo (sobre src27).

Uso: python fuente/armado/supabase28.py   (desde la raíz del repo)
- Inserta fuente/modulos/supabase28.js justo antes de addEventListener('hashchange',render).
- Cambia el arranque: primero intenta laDb() (Supabase con sesión) y, si no hay, la base del entorno de Claude.
  Sin clave, en file:// (pruebas) o sin sesión, sigue en modo demostración igual que antes.
- Cambia el aviso de "inicia sesión en Claude", que ya no aplica fuera de Claude.
A diferencia de los sprints anteriores, modifica fuente/src27.html en su lugar (las pruebas apuntan a src27).
Se niega a correr dos veces. Luego: node fuente/publicar.js para regenerar public/index.html.
"""
import os, sys

raiz = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ruta = os.path.join(raiz, 'fuente', 'src27.html')
s = open(ruta, encoding='utf-8').read()
if 'function dbSupabase(' in s:
    sys.exit('ERROR: src27 ya tiene supabase28.')
js = open(os.path.join(raiz, 'fuente', 'modulos', 'supabase28.js'), encoding='utf-8').read()
if '</script>' in js:
    sys.exit('ERROR: el JS no puede contener etiquetas de cierre.')

def una(s, viejo, nuevo):
    n = s.count(viejo)
    if n != 1:
        sys.exit('ERROR: se esperaba 1 vez y hay %d: %s' % (n, viejo[:80]))
    return s.replace(viejo, nuevo)

s = una(s, "\naddEventListener('hashchange',render);\n", "\n" + js + "addEventListener('hashchange',render);\n")
s = una(s, "let db=null;try{db=await claude.use('db')}catch(e){}",
        "let db=null;try{db=await laDb()}catch(e){console.error(e)}if(!db)try{db=await claude.use('db')}catch(e){}")
s = una(s, "Recarga la página o inicia sesión en Claude.", "Recarga la página o vuelve a entrar.")
open(ruta, 'w', encoding='utf-8', newline='').write(s)
print('OK supabase28 aplicado en', ruta)
