// Prueba royal25: ROYAL «Resumen continental» (cifras, períodos, mapa, Por país, filtro, ejemplos)
const L=require('./lib.js');(async()=>{const T=await L({});const {p,ev,act,go,W,errs,check,step}=T;
const J=async s=>JSON.parse(await ev('JSON.stringify('+s+')'));
const shot=n=>p.screenshot({path:require('path').join(require('./preparar.js').SAL,'royal_'+n+'.png')});const full=n=>p.screenshot({path:require('path').join(require('./preparar.js').SAL,'royal_'+n+'.png'),fullPage:true});
// cálculo independiente (no usa funciones de royal25)
const indep=`((per,pais)=>{const hoy=today();const [y,m,d]=hoy.split('-').map(Number);const D0=new Date(Date.UTC(y,m-1,d));let a,b;
 const iso=t=>t.toISOString().slice(0,10);
 if(per==='semana'){const dw=(D0.getUTCDay()+6)%7;const A=new Date(D0);A.setUTCDate(d-dw);const B=new Date(A);B.setUTCDate(A.getUTCDate()+6);a=iso(A);b=iso(B)}
 else if(per==='anio'){a=y+'-01-01';b=y+'-12-31'}else{a=hoy.slice(0,7)+'-01';b=iso(new Date(Date.UTC(y,m,0)))}
 const ms=S.mesas.filter(x=>!pais||(x.pais||'Sin país')===pais);const ids=ms.map(x=>x.id);
 const ok=e=>e.estado!=='BORRADOR'&&e.estado!=='CANCELADO';
 const evP=S.eventos.filter(e=>ids.includes(e.mesaId)&&ok(e)&&e.fecha>=a&&e.fecha<=b);
 const ck=x=>(x.ciudad||x.nombre).toLowerCase()+'|'+(x.pais||'').toLowerCase();
 const cities=new Set(ms.map(ck));const cEv=new Set(ms.filter(x=>evP.some(e=>e.mesaId===x.id)).map(ck));
 const rIn=S.registros.filter(r=>ids.includes(r.mesaId)&&(r.creado||'').slice(0,10)>=a&&(r.creado||'').slice(0,10)<=b);
 const ingr=rIn.reduce((s,r)=>{const ev=S.eventos.find(e=>e.id===r.eventoId);const mo=r.moneda||ev?.moneda;return s+(mo&&mo!=='USD'?lgConv(+r.total||0,mo,'USD'):(+r.total||0))},0);
 const asis=S.registros.filter(r=>evP.some(e=>e.id===r.eventoId)).reduce((s,r)=>s+(r.entraron!=null?+r.entraron:(r.checkin?(r.personas||1):0)),0);
 const h30=new Date(D0);h30.setUTCDate(d+30);
 return {a,b,paises:new Set(ms.map(x=>x.pais||'Sin país')).size,ciudades:cities.size,mesas:ms.length,ciudEv:cEv.size,eventos:evP.length,
  personas:S.personas.filter(x=>ids.includes(x.mesaId)&&COMITES.includes(x.comite)).length,lideres:S.oradores.filter(o=>!pais||o.pais===pais).length,
  prox:S.eventos.filter(e=>ids.includes(e.mesaId)&&ok(e)&&e.fecha>=hoy&&e.fecha<=iso(h30)).length,
  vend:rIn.reduce((s,r)=>s+(r.personas||1),0),asis,ing:Math.round(ingr)}})`;
const leer=async()=>p.$$eval('.r25k',ks=>Object.fromEntries(ks.map(k=>[k.querySelector('.r25l').textContent.trim(),k.querySelector('.r25v').textContent.replace(/\s+/g,' ').trim()])));
const num=s=>+String(s).replace(/US\$|\s|\.|k/g,'').split('/')[0];
const comparar=async(per,pais,tag)=>{const x=await J(indep+`(${JSON.stringify(per)},${JSON.stringify(pais||'')})`);const v=await leer();
 const exp={'Países':x.paises,'Ciudades':x.ciudades,'Mesas':x.mesas,'Eventos':x.eventos,'Personas en comités':x.personas,'Próximos eventos':x.prox,'Entradas vendidas':x.vend,'Asistentes':x.asis};
 const bad=Object.entries(exp).filter(([k,e])=>num(v[k])!==e).map(([k,e])=>k+': ve '+v[k]+' espera '+e);
 const ce=v['Ciudades con evento'];if(ce!==x.ciudEv+' / '+x.ciudades)bad.push('Ciudades con evento: '+ce+' espera '+x.ciudEv+' / '+x.ciudades);
 const ingTxt=v['Ingresos'];const ingV=/k$/.test(ingTxt)?Math.round(+ingTxt.replace(/US\$|\s|k/g,'').replace(/\./g,'').replace(',','.')*1000):num(ingTxt);
 if(Math.abs(ingV-x.ing)>(x.ing>=100000?60:1))bad.push('Ingresos: ve '+ingTxt+' espera '+x.ing);
 const lid=await p.$eval('.r25g1 .r25k:last-child .r25s',e=>e.textContent);if(!lid.startsWith(x.lideres+' '))bad.push('Líderes: '+lid+' espera '+x.lideres);
 // mapa: brillantes = mesas con evento en el período
 
 check(!bad.length,`${tag}: cifras = cálculo independiente (${per}${pais?' · '+pais:''}) ${JSON.stringify(x)}`,bad.join(' | '));return x};
await T.desk();await act('portal','central');await go('interno');await W(500);
const tipo=await ev('tipo23()');check(tipo==='royal','Entra como ROYAL',tipo);
step('Escritorio');
for(const per of ['semana','mes','anio']){await p.click(`[data-a=r25Per][data-id=${per}]`);await W(500);
 await comparar(per,'','1440');await shot('royal_1440_'+per);
 const mesasOn=await J(`S.mesas.filter(m=>S.eventos.some(e=>e.mesaId===m.id&&!['BORRADOR','CANCELADO'].includes(e.estado)&&e.fecha>=${JSON.stringify((await J(indep+`('${per}','')`)).a)}&&e.fecha<=${JSON.stringify((await J(indep+`('${per}','')`)).b)})).length`);
 const on=await p.$$eval('.r25map .nd.on',n=>n.length);const off=await p.$$eval('.r25map .nd.off',n=>n.length);
 check(on===mesasOn&&on+off===await ev('S.mesas.length'),`Mapa ${per}: ${on} brillantes (con evento) y ${off} tenues`,on+' vs '+mesasOn)}
await p.click('[data-a=r25Per][data-id=mes]');await W(300);await full('royal_1440_mes_full');
// orden de la tabla
await p.click('[data-a=r25Per][data-id=mes]');await W(300);
await p.click('[data-a=r25Sort][data-id=eventos]');await W(300);
let col=await p.$$eval('.r25t tbody tr td:nth-child(5)',t=>t.map(x=>+x.textContent.replace(/\D/g,'')));check(col.every((v,i)=>!i||col[i-1]>=v),'Ordena por Eventos (desc)',col.join(','));
await p.click('[data-a=r25Sort][data-id=eventos]');await W(300);
col=await p.$$eval('.r25t tbody tr td:nth-child(5)',t=>t.map(x=>+x.textContent.replace(/\D/g,'')));check(col.every((v,i)=>!i||col[i-1]<=v),'Segundo toque: Eventos (asc)',col.join(','));
// cada fila de la tabla cuadra con el cálculo por país
const filas=await p.$$eval('.r25t tbody tr',t=>t.map(r=>[...r.children].map(c=>c.textContent.trim())));
let badP=[];for(const f of filas){const x=await J(indep+`('mes',${JSON.stringify(f[0])})`);const asisP=x.asis;const got=[+f[1],+f[2],f[3].replace(/\s/g,''),+f[4].replace(/\D/g,''),+f[5].replace(/\D/g,'')];const e=[x.ciudades,x.mesas,x.ciudEv+'/'+x.ciudades,x.eventos,asisP];if(JSON.stringify(got)!==JSON.stringify(e))badP.push(f[0]+' '+JSON.stringify(got)+' vs '+JSON.stringify(e))}
check(!badP.length,'Tabla «Por país» = cálculo independiente ('+filas.length+' países)',badP.join(' | '));
// filtro por país
await p.click('.r25t tbody tr:has-text("Colombia")');await W(500);
check(await ev('S.pais')==='Colombia','Tocar Colombia filtra');await comparar('mes','Colombia','Filtro');
const nd=await p.$$eval('.r25map .nd',n=>n.length);check(nd===await ev(`S.mesas.filter(m=>m.pais==='Colombia').length`),'El mapa solo muestra las mesas de Colombia',nd);
const att=await p.$$eval('.r25att [data-a=irCap]',b=>b.map(x=>x.dataset.id));check(att.every(id=>id.startsWith('demo-')&&['demo-bog','demo-med','demo-cal','demo-baq','demo-per','demo-buc'].includes(id)),'«Necesitan atención» filtrado por país',att.join(','));
await shot('royal_1440_colombia');
await p.click('.r25f button');await W(400);check(await ev('S.pais')==='','✕ quita el filtro');
// lo que no es resumen ya no está a la vista
const vis=await p.$$eval('#app > *',x=>x.map(e=>e.className));console.log('  hijos de #app:',vis.join(' | '));
check(!(await p.$('#app > .kpis'))&&!(await p.$('#app > .grid'))&&!(await p.$('#app > .chips')),'Sin las cifras/gráficas viejas en el inicio');
check(await T.has('#dm21Btn'),'Sigue el botón de la demostración');
// sin ejemplos
await act('demo');await W(400);const real=await ev('S.mesas.length');console.log('  mesas reales:',real);
if(real){await comparar('mes','','Sin ejemplos')}else check(!(await p.$('.r25k')),'Sin ejemplos y sin mesas reales: no hay cifras inventadas');
await shot('royal_1440_sin_ejemplos');await act('demo');await W(400);
// celular
step('Celular');await W(3200);await T.mobile();await go('interno');await W(400);
for(const per of ['semana','mes','anio']){await p.click(`[data-a=r25Per][data-id=${per}]`);await W(400);await comparar(per,'','390');await shot('royal_390_'+per)}
await p.click('[data-a=r25Per][data-id=mes]');await W(300);await full('royal_390_mes_full');
const ov=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);check(!ov,'390: sin desplazamiento horizontal');
console.log('\nERRORES JS:',errs.length?errs.join('\n'):'ninguno');check(!errs.length,'0 errores JS',errs.join('|'));
const R=T.R.filter(r=>r.ok!==undefined);console.log(`\nRESUMEN royal25: ${R.filter(r=>r.ok).length} PASS · ${R.filter(r=>!r.ok).length} FAIL`);await T.b.close()})();
