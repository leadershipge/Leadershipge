import re,sys
A='/home/claude/la/app/'
s=open(A+'src14.html').read()
js=open(A+'lideres.js').read()
css=open(A+'lideres.css').read()
def rep(old,new,cnt=1):
    global s
    n=s.count(old)
    if n!=cnt: sys.exit(f'count {n}!={cnt} for: {old[:80]}')
    s=s.replace(old,new)
# 1) quitar el bloque viejo de oradores (consts y funciones) hasta A4; insertar el módulo nuevo
i=s.index('// ===== Oradores: base de datos y registro por link =====')
j=s.index('const A4={',i)
s=s[:i]+js+'\n'+s[j:]
# 2) colecciones
rep("const COLS=['mesas','personas','eventos','tareas','registros','oradores','avisos'];","const COLS=['mesas','personas','eventos','tareas','registros','oradores','avisos','evaluaciones'];")
rep("const D={mesas:[],personas:[],eventos:[],tareas:[],registros:[],oradores:[],avisos:[]};S.R={mesas:[],personas:[],eventos:[],tareas:[],registros:[],oradores:[],avisos:[]};",
    "const D={mesas:[],personas:[],eventos:[],tareas:[],registros:[],oradores:[],avisos:[],evaluaciones:[]};S.R={mesas:[],personas:[],eventos:[],tareas:[],registros:[],oradores:[],avisos:[],evaluaciones:[]};")
rep("const S={mesas:[],personas:[],eventos:[],tareas:[],registros:[],oradores:[],avisos:[],","const S={mesas:[],personas:[],eventos:[],tareas:[],registros:[],oradores:[],avisos:[],evaluaciones:[],")
# 3) ruta malla
rep("'manual','oradores','registro-orador'].includes(h)","'manual','oradores','malla','registro-orador'].includes(h)")
rep("manual:renderManual,oradores:renderOradores})[v]()","manual:renderManual,oradores:renderOradores,malla:renderMalla})[v]()")
rep("bindOraForm(null,async d=>{await put('oradores',uid(),d);S.oraEnviado=true;render();scrollTo(0,0)});return}","bindOraForm(null,async d=>{await put('oradores',uid(),d);S.oraEnviado=true;render();scrollTo(0,0)},true);return}")
# nav: enlace Malla después de Oradores
m=re.search(r'(<a href="#oradores" data-v="oradores">.*?</a>)',s)
navMalla='<a href="#malla" data-v="malla"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h3M8 17h6"/></svg>Malla de oradores</a>'
s=s[:m.end()]+navMalla+s[m.end():]
# 4) comité de Oradores, capitán, Mi día
rep("c==='Oradores'?oradoresCard(ms):''","c==='Oradores'?oradoresCard(ms)+evalCard(ms)+mallaResumen(ms):''")
rep("${finanzasCard(ms)}${semaforoCard(ms,nx)}","${finanzasCard(ms)}${semaforoCard(ms,nx)}${evalCard(ms)}${mallaResumen(ms)}")
rep("${hero}${acc?`<div class=\"mdacc\">${acc}</div>`:''}${yoAcciones(ms,p)}","${hero}${acc?`<div class=\"mdacc\">${acc}</div>`:''}${yoAcciones(ms,p)}${yoOradores(ms,p)}")
# 5) asistente paso 6: banco ordenado por nivel sugerido
old="S.oradores.map(o=>`<option value=\"${esc(oraNombre(o))}\">${esc(jn(o.rango,o.ciudad,o.pais).replace(/&amp;/g,'&'))}</option>`).join('')"
rep(old,"bancoOrd(e).map(({o,n,sug})=>`<option value=\"${esc(oraNombre(o))}\">${esc(['Nivel '+n.k+(sug&&NIVEL_PREF[e.tipo]?' · sugerido':''),o.rango,o.ciudad].filter(Boolean).join(' · '))}</option>`).join('')")
rep("const x=S.oradores.length?'list=\"dlOrW\" placeholder=\"Escribe o elige de la base de oradores\"'","const sg=bancoOrd(e).filter(x=>x.sug).slice(0,4);const x=S.oradores.length?'list=\"dlOrW\" placeholder=\"Escribe o elige del banco de líderes\"'")
rep("return `${dl}${wf('orador','Orador titular',e.orador||'','text',x)}","return `${dl}${sg.length?`<div class=\"t2 xs\">Sugeridos${NIVEL_PREF[e.tipo]?' (nivel '+esc(NIVEL_PREF[e.tipo].join(' o '))+')':''}: ${sg.map(({o,n})=>`<button type=\"button\" class=\"lnk xs\" data-a=\"wzSug\" data-n=\"${esc(oraNombre(o))}\">${esc(o.nombre)} (${esc(n.k)})</button>`).join(' · ')}</div>`:''}${wf('orador','Orador titular',e.orador||'','text',x)}")
# 6) init y acciones
rep("genDemo();demoOradores();demoFicha();mix();render();","genDemo();demoOradores();demoFicha();demoMalla();mix();render();")
rep("Object.assign(A,A2,A3,A4,A5,A6);","Object.assign(A,A2,A3,A4,A5,A6,A7);")
# 7) css
rep("</style>",css+"</style>")
open(A+'src15.html','w').write(s)
print('ok',len(s))
