#!/usr/bin/env python3
"""supabase28 · conecta el portal a Supabase sin reescribirlo (sobre src27), con entrada, admin y vía pública.

Uso: python fuente/armado/supabase28.py   (desde la raíz del repo; luego: npm run publicar)
- Inserta fuente/modulos/supabase28.js + admin28.js justo antes de addEventListener('hashchange',render).
- Inserta fuente/modulos/supabase28.css como <style id="supabase28"> después de <style id="whatsapp27">.
- Arranque: primero laDb() (Supabase), si no, la base del entorno de Claude; si no, modo demostración.
- publicable(): una copia pública (_publico) ya trae calculado si está en venta (_venta), porque el
  visitante no ve las tareas con las que se calcula.
A diferencia de los sprints anteriores, modifica fuente/src27.html en su lugar (las pruebas apuntan a src27).
Se puede correr las veces que haga falta: reemplaza lo que ya puso.
"""
import os, re, sys

raiz = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ruta = os.path.join(raiz, 'fuente', 'src27.html')
mod = os.path.join(raiz, 'fuente', 'modulos')
s = open(ruta, encoding='utf-8').read()
js = open(os.path.join(mod, 'supabase28.js'), encoding='utf-8').read() + open(os.path.join(mod, 'admin28.js'), encoding='utf-8').read()
css = open(os.path.join(mod, 'supabase28.css'), encoding='utf-8').read()
if '</script>' in js or '</style>' in css:
    sys.exit('ERROR: el JS/CSS no puede contener etiquetas de cierre.')

def una(s, viejo, nuevo, ya=None):
    if ya and ya in s:
        return s
    n = s.count(viejo)
    if n != 1:
        sys.exit('ERROR: se esperaba 1 vez y hay %d: %s' % (n, viejo[:80]))
    return s.replace(viejo, nuevo)

# JS: quita la versión anterior (si existe) y pone la nueva
ini, fin = '// ===== Adaptador Supabase', '// ===== fin módulo de administración =====\n'
fin_viejo = '// ===== fin adaptador Supabase =====\n'
if ini in s:
    a = s.index(ini)
    b = s.find(fin, a)
    b = b + len(fin) if b >= 0 else s.index(fin_viejo, a) + len(fin_viejo)
    s = s[:a] + s[b:]
s = una(s, "\naddEventListener('hashchange',render);\n", "\n" + js + "addEventListener('hashchange',render);\n")

# CSS
s = re.sub(r'<style id="supabase28">.*?</style>\n?', '', s, flags=re.S)
m = re.search(r'<style id="whatsapp27">.*?</style>\n?', s, flags=re.S)
if not m:
    sys.exit('ERROR: falta <style id="whatsapp27">')
s = s[:m.end()] + '<style id="supabase28">\n' + css + '</style>\n' + s[m.end():]

# Arranque y aviso
s = una(s, "let db=null;try{db=await claude.use('db')}catch(e){}",
        "let db=null;try{db=await laDb()}catch(e){console.error(e)}if(!db)try{db=await claude.use('db')}catch(e){}", ya='db=await laDb()')
s = una(s, "Recarga la página o inicia sesión en Claude.", "Recarga la página o vuelve a entrar.", ya='Recarga la página o vuelve a entrar.')
# Copia pública: el visitante no tiene tareas; la venta viene calculada por el miembro que publicó
s = una(s, "const publicable=e=>{if(!aprobadoEv(e))return false;", "const publicable=e=>{if(e&&e._publico)return !!e._venta;if(!aprobadoEv(e))return false;", ya='if(e&&e._publico)return !!e._venta;')
open(ruta, 'w', encoding='utf-8', newline='').write(s)
print('OK supabase28 aplicado en', ruta)
