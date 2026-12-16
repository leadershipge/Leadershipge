#!/usr/bin/env python3
"""design18: aplica el sistema de diseño (tema oscuro+oro con tokens, shell de celular, organigrama…)
Uso: python3 tools/design18.py app/src17.html app/src18.html
Lee app/design18.css y app/design18.js. Cada reemplazo exige un conteo exacto; si algo no calza, aborta sin escribir.
"""
import re, sys, os
src, dst = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.abspath(src))
s = open(src, encoding='utf-8').read()
css = open(os.path.join(here, 'design18.css'), encoding='utf-8').read()
js = open(os.path.join(here, 'design18.js'), encoding='utf-8').read()

def rep(old, new, n=1, regex=False):
    global s
    c = len(re.findall(old, s)) if regex else s.count(old)
    if c != n:
        sys.exit(f'ERROR: se esperaban {n} coincidencias y hay {c}: {old[:90]!r}')
    s = re.sub(old, lambda m: new, s) if regex else s.replace(old, new)

SV = lambda d: f'<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="{d}"/></svg>'
P = {
 'inicio': 'M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z',
 'yo': 'M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20a7.5 7.5 0 0115 0',
 'tablero': 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
 'eventos': 'M4 6a2 2 0 012-2h12a2 2 0 012 2v13a2 2 0 01-2 2H6a2 2 0 01-2-2zM4 10h16M9 2v4M15 2v4',
 'comites': 'M16 19v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M9.5 10a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM21 19v-1a4 4 0 00-3-3.9M16 3.1a3.5 3.5 0 010 6.8',
}
MAS = '<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg>'

# 1) cabecera: viewport con safe-area, color de barra, tema antes de pintar
rep('<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<meta name="theme-color" content="#0B0B0D">\n'
    '<script>try{if(localStorage.getItem(\'la-tema\')===\'light\'){document.documentElement.dataset.theme=\'light\';var m=document.querySelector(\'meta[name=theme-color]\');if(m)m.content=\'#F6F4EF\'}}catch(e){}</script>')
rep('Diseño blanco con acentos dorados, como un panel de operaciones premium',
    'Diseño negro con acentos dorados (tema claro opcional), como un panel de operaciones premium')

# 2) estilos: se agregan al final del <style> principal
rep('\n</style>\n</head>', '\n/* ===== design18 ===== */\n' + css + '\n</style>\n</head>')

# 3) barra superior en celular: botón de perfil que abre «Más»
rep('<div class="sfoot" id="sfoot"></div>',
    '<button type="button" class="mebtn" id="meBtn" data-a="mas" aria-label="Perfil y menú" aria-haspopup="dialog"></button>\n<div class="sfoot" id="sfoot"></div>')

# 4) barra de pestañas nueva (5 visibles: Inicio o Mi día, Tablero, Eventos, Comités, Más) + hoja «Más»
tab = ('<nav class="tabbar" id="tabbar" aria-label="Navegación principal">'
       f'<a href="#interno" data-v="interno">{SV(P["inicio"])}<span>Inicio</span></a>'
       f'<a href="#yo" data-v="yo">{SV(P["yo"])}<span>Mi día</span></a>'
       f'<a href="#capitan" data-v="capitan">{SV(P["tablero"])}<span>Tablero</span></a>'
       f'<a href="#flujo" data-v="flujo">{SV(P["eventos"])}<span>Eventos</span></a>'
       f'<a href="#comite" data-v="comite">{SV(P["comites"])}<span>Comités</span></a>'
       f'<button type="button" id="masBtn" data-a="mas" aria-haspopup="dialog" aria-expanded="false" aria-controls="mas">{MAS}<span>Más</span></button></nav>\n'
       '<div class="sheet" id="mas" aria-hidden="true"><div class="sheet-bg" data-a="masCerrar"></div>'
       '<div class="sheet-p" role="dialog" aria-modal="true" aria-label="Más opciones" id="masBody"></div></div>')
rep(r'<nav class="tabbar" id="tabbar">.*?</nav>', tab, regex=True)

# 5) JS: antes de registrar hashchange (tiene acceso a S, A, render y los renderers)
rep("\naddEventListener('hashchange',render);\ngenDemo();", '\n' + js + "\naddEventListener('hashchange',render);\ngenDemo();")

open(dst, 'w', encoding='utf-8').write(s)
print('ok', dst, len(s))
