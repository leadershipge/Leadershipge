// Mesa digital en el portal: usa sus propios comités (Oradores, Creativos, Streaming, Redes sociales, Video)
// y las mesas de las ciudades siguen con los 7 de siempre.
const L=require('./lib.js');(async()=>{const T=await L();const {ev,act,check,errs,W}=T;
const J=async s=>{const r=await ev('JSON.stringify('+s+')');return r===undefined?null:JSON.parse(r)};
await T.desk();
await ev(`D.mesas.push({id:'demo-dig',nombre:'Mesa digital (ejemplo)',ciudad:'Virtual',pais:'Colombia',clase:'digital',demo:true});mix()`);
const dig=await J(`comitesM('demo-dig')`);
check(dig&&dig.join()==='Oradores,Creativos,Streaming,Redes sociales,Video','La mesa digital usa sus 5 comités',dig&&dig.join());
const loc=await J(`comitesM('demo-med')`);
check(loc&&loc.length===7&&loc.includes('Logística')&&!loc.includes('Creativos'),'Las mesas de ciudad siguen con sus 7 comités',loc&&loc.join());
const eq=await J(`equipo('demo-dig').map(x=>x.s)`);
check(eq&&eq.length===8&&eq.includes('Streaming')&&!eq.includes('Finanzas'),'Cargos de la mesa digital: capitán, subcapitán, Diamante y sus 5 comités',eq&&eq.join());
const def=await J(`comitesDef('super-meeting','demo-dig')`);
check(def&&def.join()===dig.join(),'Un evento nuevo de la mesa digital trae sus comités',def&&def.join());
const ev1=await J(`comitesEv({mesaId:'demo-dig'})`);
check(ev1&&ev1.join()===dig.join(),'comitesEv de un evento digital',ev1&&ev1.join());
const tareas=await J(`comitesM('demo-dig').map(c=>[c,checkEv({mesaId:'demo-dig',tipo:'super-meeting'},c).length])`);
check(tareas&&tareas.every(([,n])=>n>0),'Cada comité digital tiene su lista de tareas',JSON.stringify(tareas));
check(await J(`checkEv({mesaId:'demo-med'},'Comité inventado').length`)===0,'Un comité sin lista de tareas no rompe la creación de tareas');
await act('portal','demo-dig');await W(400);
const html=await ev(`renderMesa()`);
check(typeof html==='string'&&html.includes('Creativos')&&html.includes('Streaming')&&!html.includes('Logística'),'La página de la mesa digital muestra sus comités');
console.log('ERRORES JS:',errs.length?errs.join('\n'):'ninguno');check(!errs.length,'0 errores JS');
const ko=T.R.filter(r=>r.ok===false).length;console.log(`RESUMEN mesa digital (portal): ${T.R.filter(r=>r.ok).length} PASS · ${ko} FAIL`);await T.b.close();process.exit(ko?1:0)})();
