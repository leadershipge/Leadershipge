#!/usr/bin/env python3
"""arreglos26 · arreglos del informe crítico de UX (sobre src25).

Uso: python3 tools/arreglos26.py [app/src25.html] [app/src26.html]
- Reemplazos exactos (con conteo) en el código de src25: moneda, búsqueda sin tildes, ROYAL › Mesas,
  nombres sin jerga, venta deshabilitada con motivo.
- Inserta tools/arreglos26.css como <style id="arreglos26"> después de royal25.
- Inserta tools/arreglos26.js justo antes de addEventListener('hashchange',render): es la ÚLTIMA envoltura de render().
src25 no se toca. Se puede correr las veces que haga falta: siempre parte de src25. Notas en app/arreglos26.md
"""
import os, re, sys

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(here)
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'app', 'src25.html')
dst = sys.argv[2] if len(sys.argv) > 2 else os.path.join(root, 'app', 'src26.html')
if os.path.abspath(src) == os.path.abspath(dst):
    sys.exit('ERROR: la salida debe ser un archivo distinto de la entrada.')
s = open(src, encoding='utf-8').read()
if 'arreglos26' in s:
    sys.exit('ERROR: la base ya tiene arreglos26.')
for req in ('<style id="royal25">', 'const render25=render;', 'function renderRoyal25(', 'function laborDel24(', 'function lgGastoForm('):
    if req not in s:
        sys.exit('ERROR: a la base le falta ' + req + ' (se espera src25).')
css = open(os.path.join(here, 'arreglos26.css'), encoding='utf-8').read()
js = open(os.path.join(here, 'arreglos26.js'), encoding='utf-8').read()
if '</script>' in js or '</style>' in css:
    sys.exit('ERROR: el JS/CSS no puede contener etiquetas de cierre.')


def rep(old, new, cnt=1):
    global s
    n = s.count(old)
    if n != cnt:
        sys.exit(f'ERROR: se esperaba {cnt} vez y aparece {n}: {old[:100]!r}')
    s = s.replace(old, new)


# ---- 2 · ROYAL › Mesas: el resumen solo reemplaza la vista cuando el hash es exactamente «interno» (o vacío)
rep("if(tipo23()!=='royal'||enMesa()||view()!=='interno'||location.hash.slice(1).includes('/'))return;",
    "if(tipo23()!=='royal'||enMesa()||!['','interno'].includes(h023())||location.hash.slice(1).includes('/'))return;")

# ---- 3 · buscar sin tildes ni mayúsculas (todas las búsquedas: puerta de los portales, oradores, personas, boletas, mesas)
n0 = len(re.findall(r"const q=(.{1,40}?)\.toLowerCase\(\)(\.trim\(\))?;", s))
s, n = re.subn(r"const q=(.{1,40}?)\.toLowerCase\(\)(\.trim\(\))?;", r"const q=fold26(\1)\2;", s)
if n != 7 or n0 != 7:
    sys.exit(f'ERROR: se esperaban 7 búsquedas (const q=…toLowerCase()) y hay {n}')
rep(".toLowerCase().includes(q)", ".toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').includes(q)", 6)
rep("b.dataset.n.includes(q)", "fold26(b.dataset.n).includes(q)", 2)

# ---- 1 · moneda de la mesa en todo lo de la mesa
rep("capitanEv:capitan(m.id)?.id||'',moneda:'COP'", "capitanEv:capCreador26(m),moneda:mon26(m)")
rep("const lgMonEv=e=>e?.moneda||'USD';", "const lgMonEv=e=>e?.moneda||mon26(S.mesas.find(m=>m.id===e?.mesaId));")
rep("const monEv=(e,n)=>e&&e.moneda?monE(n,e.moneda):money(n);", "const monEv=(e,n)=>e?monE(n,lgMonEv(e)):money(n);")
rep("${esc(e.moneda?monE(x.precio,e.moneda):money(x.precio))}", "${esc(monE(x.precio,lgMonEv(e)))}")
rep("const cur=e.moneda||'COP';", "const cur=lgMonEv(e);")
rep("moneda:e.moneda||'USD'};", "moneda:lgMonEv(e)};")
rep("moneda:e.moneda||'',codigoBoleta", "moneda:lgMonEv(e),codigoBoleta")

# ---- 7 · venta manual: deshabilitada con el motivo y quién la desbloquea
rep("${publicable(e)?`<button class=\"btn s\" data-a=\"bolManual\" data-id=\"${esc(e.id)}\">Registrar venta manual</button>`:''}",
    "${publicable(e)?`<button class=\"btn s\" data-a=\"bolManual\" data-id=\"${esc(e.id)}\">Registrar venta manual</button>`:bolNo26(e)}")

# ---- 9 · sin jerga
rep("'panel-salud':{n:'Panel de salud'", "'panel-salud':{n:'Charla de bienestar'")
rep("'panel-salud':['PANEL DE','SALUD']", "'panel-salud':['CHARLA DE','BIENESTAR']")
rep("const WA_TIPOS=[", "const WA_TIPOS=[['charla de bienestar','panel-salud'],['bienestar','panel-salud'],")
rep("<b>D${x.d}</b>", "<b>${x.d<0?(-x.d)+' días antes':x.d>0?x.d+' días después':'El día'}</b>")
rep('<span class="gic">${esc(m.tipo)}</span>', '<span class="gic">${sv18(\'pin\',18)}</span>', 2)
rep('<label class="bolchk sm"><input type="checkbox" data-bol="simoff" ${S.bolSimOff?\'checked\':\'\'}><span>Simular sin internet</span></label>',
    '${DEBUG26?`<label class="bolchk sm"><input type="checkbox" data-bol="simoff" ${S.bolSimOff?\'checked\':\'\'}><span>Simular sin internet</span></label>`:\'\'}')
rep("${flyRecOK()?`<button class=\"btn s\" data-a=\"flyWebm\" data-id=\"${id}\">Exportar WebM</button>`:'<span class=\"t3 xs\">Este navegador no exporta video.</span>'}",
    "${DEBUG26&&flyRecOK()?`<button class=\"btn s\" data-a=\"flyWebm\" data-id=\"${id}\">Exportar WebM</button>`:''}")
rep('<div class="t3 xs" style="margin-top:10px">Es una vista previa. El video final se hace en Remotion.</div>',
    '${DEBUG26?\'<div class="t3 xs" style="margin-top:10px">Es una vista previa. El video final se hace en Remotion.</div>\':\'\'}')

# ---- estilos y módulo
rep('</style>\n</head>', '</style>\n<style id="arreglos26">\n' + css + '\n</style>\n</head>')
rep("addEventListener('hashchange',render);\ngenDemo();", js + "\naddEventListener('hashchange',render);\ngenDemo();")

open(dst, 'w', encoding='utf-8').write(s)
print('ok', dst, len(s), 'bytes')
