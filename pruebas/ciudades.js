// Países y ciudades del continente: mesa, ficha del evento, evento rápido y creación por WhatsApp.
// Uso: node pruebas/ciudades.js (datos de ejemplo)
const L=require('./lib.js');const URLC=require('./preparar.js')('src27','ciudades.html');
(async()=>{const T=await L({url:URLC});const {p,ev,W,check,step}=T;const H=require('./ayuda-wa.js')(T);const {J}=H;await T.desk();
 const tap=async(s,ms=300)=>{await p.click(s);await W(ms)};const dlg=()=>T.txt('#dlg');const sug=id=>p.$$eval(`#${id}_l option`,x=>x.map(o=>o.value));
 const pais=async(id,v)=>{await p.selectOption('#'+id,v);await W(250)};const ciudad=async(id,v)=>{await p.fill('#'+id,v);await p.$eval('#'+id,x=>x.dispatchEvent(new Event('change',{bubbles:true})));await W(300)};
 const como=async id=>{await ev(`P23.como(${JSON.stringify(id)})`);await W(300)};
 step('Lista del continente');
 check(await ev('AMERICA.length')>=39&&await ev(`['Colombia','Costa Rica','Honduras','Nicaragua','Argentina','Canadá','Brasil','Haití','Trinidad y Tobago'].every(geoPais)`),'Están los países de América');
 check(await ev(`geoZona({pais:'México',ciudad:'Tijuana'})`)==='America/Tijuana'&&await ev(`geoZona({pais:'mexico',ciudad:'Un pueblo'})`)==='America/Mexico_City'&&await ev(`geoZona({pais:'Estados Unidos',ciudad:'los angeles'})`)==='America/Los_Angeles','La hora sale de la ciudad; si no está en la lista, del país');
 check(await ev(`[evSitio({mesaId:'demo-bog'}).ciudad,(e=>{ponSitio(e,'bogota','Colombia');return e.ciudad})({mesaId:'demo-bog',ciudad:'X'})].join()`)==='Bogotá,','Un evento en la ciudad de la mesa no guarda nada aparte');
 step('Mesa');
 const cap=await J(`S.personas.find(x=>x.mesaId==='demo-bog'&&x.rol==='Capitán').id`);await como(cap);
 await ev('A.editMesa()');await W(300);check(await p.$eval('#f_pais',x=>x.value)==='Colombia'&&await p.$eval('#f_ciudad',x=>x.value)==='Bogotá'&&(await sug('f_ciudad')).includes('Cali'),'Editar mesa trae su país, su ciudad y sugerencias');
 await pais('f_pais','Honduras');check(await p.$eval('#f_ciudad',x=>x.value)===''&&(await sug('f_ciudad')).includes('San Pedro Sula'),'Al cambiar el país cambian las ciudades');
 await p.fill('#f_ciudad','San Pedro Sula');await tap('#dlg [type=submit]',500);check(await ev(`(m=>m.ciudad+m.pais+waTz(m)+mon26(m))(S.mesas.find(m=>m.id==='demo-bog'))`)==='San Pedro SulaHondurasAmerica/TegucigalpaHNL','Se guarda, con su hora y su moneda');
 await ev(`upd('mesas','demo-bog',{ciudad:'Bogotá',pais:'Colombia'})`);await W(200);
 step('Ficha del evento');
 const id=await ev(`(()=>{const e=S.eventos.find(e=>e.mesaId==='demo-bog'&&e.fecha>today()&&e.tipo==='super-meeting')||S.eventos.find(e=>e.mesaId==='demo-bog'&&e.fecha>today());return e.id})()`);const E=`S.eventos.find(e=>e.id===${JSON.stringify(id)})`;
 const abrir=async()=>{await ev(`abrirFicha(${E},4)`);await W(400)};
 await abrir();check(await p.$eval('#w_pais',x=>x.value)==='Colombia'&&await p.$eval('#w_ciudad',x=>x.value)==='Bogotá','El lugar empieza con la ciudad de la mesa');
 await pais('w_pais','Costa Rica');check((await sug('w_ciudad')).includes('Alajuela'),'Ofrece las ciudades de Costa Rica');
 await tap('#dlg [type=submit]');check(/Pon la ciudad/.test(await dlg()),'Sin ciudad no deja seguir');
 await ciudad('w_ciudad','San José');const d1=await dlg();check(/Hora de San José \(GMT -6\)/.test(d1)&&/San José/.test(d1.split('directorio')[0]+d1),'Muestra la hora de San José y sus lugares',d1.slice(0,300));
 await p.fill('#w_lugar','Hotel de prueba');await p.fill('#w_capacidad','120');await tap('#dlg [type=submit]',500);
 check(await ev(`(e=>e.ciudad+'|'+e.pais+'|'+e.tz+'|'+flyData(e).ciudad+'|'+waTzEv(e))(${E})`)==='San José|Costa Rica|Hora de San José (GMT -6)|San José|America/Costa_Rica','Queda en el evento y en el flyer');
 await ev(`wzSalir()`);await W(300);check(/San José/.test(await ev(`evRow(${E})`)),'La lista de eventos muestra San José');
 await abrir();await pais('w_pais','Colombia');await ciudad('w_ciudad','Bogotá');await ev('wzSalir()');await W(400);check(await ev(`!${E}.ciudad&&!${E}.pais&&flyData(${E}).ciudad==='Bogotá'`),'Se puede devolver a la ciudad de la mesa');
 step('Evento rápido');
 await ev(`mesaId='demo-bog';A.rap26()`);await W(300);await tap('#dlg [type=submit]');check(!/Argentina/.test(await p.$eval('#dlg summary',x=>x.textContent)),'El paso del lugar trae «¿Es en otra ciudad o país?»');
 await tap('#dlg summary');await pais('r26pa','Argentina');await ciudad('r26ci','Rosario');check(/En Rosario, Argentina/.test(await dlg())&&!(await T.has('#dlg input[name=r26lug]:checked')),'Cambia a Rosario y no deja marcado un salón de Bogotá',(await dlg()).slice(0,200));
 await p.check('input[name=r26lug][value=otro]');await p.fill('#r26l','Salón de prueba');await p.fill('#r26c','80');await tap('#dlg [type=submit]');
 check(await ev(`(e=>e.ciudad+e.pais+e.lugar)(rapEv26(S.mesas.find(m=>m.id==='demo-bog')))`)==='RosarioArgentinaSalón de prueba','El evento queda en Rosario');await ev(`$('#dlg').close()`);
 step('Por WhatsApp');
 const tel=await ev(`S.personas.find(x=>x.id===${JSON.stringify(cap)}).telefono`);const ult=async()=>(await H.ultimos(1))[0]?.t||'';
 await H.abrir(tel);await H.escribir('crear evento');await H.fila('Academia');await H.escribir('20 de enero');await H.escribir('7 pm');check((await H.filas()).some(x=>/Otra ciudad/.test(x)),'El paso del lugar ofrece otra ciudad o país');
 await H.fila('Otra ciudad');await H.escribir('San José');check(/existe en/.test(await ult()),'San José hay en dos países: pregunta cuál',await ult());
 await H.escribir('san jose, costa rica');check(/San José/.test(await ult())&&/hora del evento es la de San José/.test(await ult()),'Entiende la ciudad y el país',await ult());
 await H.escribir('Hotel de prueba');await H.escribir('90');const f=await H.filas();await H.fila(f[0]);let u=await ult();if(/alguien más/.test(u)){await H.boton('Nadie más');u=await ult()}if(/tema/i.test(u)){await H.escribir('Liderar con el ejemplo');u=await ult()}
 check(/Hotel de prueba/.test(u)&&/San José, Costa Rica/.test(u),'El resumen dice la ciudad y el país',u);
 check(!T.errs.length,'Sin errores en la página',T.errs.join(' | '));
 const ko=T.R.filter(r=>!r.ok&&r.msg).length;console.log(`RESUMEN ciudades: ${T.R.length-ko} PASS · ${ko} FAIL`);await T.b.close();process.exit(ko?1:0)
})().catch(e=>{console.error(e);process.exit(1)});
