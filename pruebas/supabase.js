// Prueba del adaptador Supabase (supabase28) contra un Supabase falso en memoria dentro del navegador.
// Verifica que imita la base del prototipo: lectura por páginas, set/update/delete, lote, tiempo real,
// a qué mesa queda cada documento y que el portal guarda y ve un evento real a través del adaptador.
const L=require('./lib.js');(async()=>{const T=await L();const {ev,W,errs,check,step}=T;
const J=async s=>{const r=await ev('JSON.stringify('+s+')');return r===undefined?null:JSON.parse(r)};
// Supabase falso: tabla docs en memoria, consultas encadenables y un canal de tiempo real manual
await ev(`window.FK=(()=>{const rows=new Map(),k=(c,i)=>c+'|'+i;const log=[];let rt=null,st=null;
 const q=()=>{const f=[];let op='select',val=null,one=false,rg=null;const o={
  select(){return o},upsert(v){op='upsert';val=v;return o},update(v){op='update';val=v;return o},delete(){op='delete';return o},
  eq(c,v){f.push([c,v]);return o},order(){return o},range(a,b){rg=[a,b];return o},maybeSingle(){one=true;return o},
  then(res,rej){return Promise.resolve().then(()=>{log.push(op);
   if(FK.falla)return{data:null,error:{message:'falla simulada'}};
   const m=r=>f.every(([c,v])=>r[c]===v);
   if(op==='upsert'){for(const r of [].concat(val))rows.set(k(r.col,r.id),JSON.parse(JSON.stringify(r)));return{data:null,error:null}}
   if(op==='update'){for(const r of rows.values())if(m(r))Object.assign(r,JSON.parse(JSON.stringify(val)));return{data:null,error:null}}
   if(op==='delete'){for(const [kk,r] of [...rows])if(m(r))rows.delete(kk);return{data:null,error:null}}
   let a=[...rows.values()].filter(m).sort((x,y)=>x.id<y.id?-1:1);if(rg)a=a.slice(rg[0],rg[1]+1);
   a=JSON.parse(JSON.stringify(a));return{data:one?(a[0]||null):a,error:null}}).then(res,rej)}};return o};
 return{rows,log,from:()=>q(),channel(){const c={on(t,fl,cb){rt=cb;return c},subscribe(cb){st=cb;cb('SUBSCRIBED');return c}};return c},
  push:p=>rt(p),reconectar:()=>st('SUBSCRIBED')}})()`);

step('Lectura inicial por páginas');
await ev(`for(let i=0;i<2500;i++)FK.rows.set('registros|r'+String(i).padStart(5,'0'),{col:'registros',id:'r'+String(i).padStart(5,'0'),mesa_id:'m1',data:{mesaId:'m1',n:i}})`);
await ev(`window.DB=dbSupabase(FK);window.VISTO={};window.N={};for(const c of ['registros','eventos','tareas','mesas','oradores'])DB.collection(c).onSnapshot(s=>{VISTO[c]=docs(s);N[c]=(N[c]||0)+1})`);
await W(300);
check((await ev('VISTO.registros.length'))===2500,'Lee las 2.500 filas en páginas de 1.000',await ev('VISTO.registros&&VISTO.registros.length'));
check(await ev(`VISTO.registros[7].id==='r00007'&&VISTO.registros[7].n===7`),'Cada documento llega con su id y sus datos');
check((await ev('VISTO.eventos.length'))===0,'Colección vacía llega como lista vacía');

step('Escrituras y a qué mesa queda cada documento');
await ev(`DB.collection('eventos').doc('e1').set({mesaId:'cali',nombre:'Academia',estado:'borrador'})`);await W(50);
check(await ev(`FK.rows.get('eventos|e1').mesa_id==='cali'`),'Evento queda en su mesa (mesaId)');
check(await ev(`VISTO.eventos.length===1&&VISTO.eventos[0].nombre==='Academia'`),'El cambio se ve al instante en el portal');
await ev(`DB.collection('tareas').doc('t1').set({eventoId:'e1',titulo:'Sonido'})`);await W(50);
check(await ev(`FK.rows.get('tareas|t1').mesa_id==='cali'`),'Sin mesaId toma la mesa de su evento',await ev(`FK.rows.get('tareas|t1').mesa_id`));
await ev(`DB.collection('mesas').doc('pereira').set({ciudad:'Pereira'})`);await W(50);
check(await ev(`FK.rows.get('mesas|pereira').mesa_id==='pereira'`),'Una mesa es dueña de sí misma');
await ev(`DB.collection('oradores').doc('o1').set({nombre:'Orador de prueba'})`);await W(50);
check(await ev(`FK.rows.get('oradores|o1').mesa_id===null`),'Banco de oradores queda global (sin mesa)');
await ev(`DB.collection('eventos').doc('e1').update({estado:'aprobado'})`);await W(50);
check(await ev(`(r=>r.data.nombre==='Academia'&&r.data.estado==='aprobado'&&r.mesa_id==='cali')(FK.rows.get('eventos|e1'))`),'update mezcla campos sin borrar los demás y conserva la mesa');
check(await ev(`VISTO.eventos[0].estado==='aprobado'`),'update se ve en el portal');
await ev(`FK.rows.set('eventos|e9',{col:'eventos',id:'e9',mesa_id:'cali',data:{mesaId:'cali',nombre:'Otro'}})`);
await ev(`DB.collection('eventos').doc('e9').update({estado:'x'})`);await W(50);
check(await ev(`FK.rows.get('eventos|e9').data.nombre==='Otro'&&FK.rows.get('eventos|e9').data.estado==='x'`),'update de un documento que aún no está en memoria lo lee primero');
const noExiste=await ev(`DB.collection('eventos').doc('nada').update({a:1}).then(()=>'ok',e=>e.message)`);
check(/No existe/.test(noExiste),'update de algo que no existe falla con mensaje claro',noExiste);
await ev(`DB.collection('tareas').doc('t1').delete()`);await W(50);
check(await ev(`!FK.rows.has('tareas|t1')&&VISTO.tareas.length===0`),'delete borra en la base y en el portal');

step('Lote (crear tareas del evento)');
const antes=await ev('FK.log.filter(x=>x==="upsert").length');
await ev(`(async()=>{const b=DB.batch();for(let i=0;i<12;i++)b.set(DB.collection('tareas').doc('lt'+i),{eventoId:'e1',mesaId:'cali',titulo:'T'+i});await b.commit()})()`);await W(50);
check((await ev('FK.log.filter(x=>x==="upsert").length'))-antes===1,'Las 12 tareas se guardan en una sola llamada');
check(await ev(`VISTO.tareas.length===12&&[...FK.rows.values()].filter(r=>r.col==='tareas'&&r.mesa_id==='cali').length===12`),'Lote visible en el portal y cada tarea en su mesa');

step('Tiempo real (cambios hechos en otro celular)');
await ev(`FK.push({eventType:'INSERT',new:{col:'eventos',id:'e2',mesa_id:'cali',data:{mesaId:'cali',nombre:'Open'}}})`);
check(await ev(`VISTO.eventos.some(e=>e.id==='e2'&&e.nombre==='Open')`),'Llega un evento nuevo');
await ev(`FK.push({eventType:'UPDATE',new:{col:'eventos',id:'e2',mesa_id:'cali',data:{mesaId:'cali',nombre:'Open',estado:'listo'}}})`);
check(await ev(`VISTO.eventos.find(e=>e.id==='e2').estado==='listo'`),'Llega un cambio');
await ev(`FK.push({eventType:'DELETE',old:{col:'eventos',id:'e2'}})`);
check(await ev(`!VISTO.eventos.some(e=>e.id==='e2')`),'Llega un borrado');
await ev(`FK.rows.set('eventos|e3',{col:'eventos',id:'e3',mesa_id:'cali',data:{mesaId:'cali',nombre:'Perdido sin conexión'}})`);
await ev('FK.reconectar()');await W(200);
check(await ev(`VISTO.eventos.some(e=>e.id==='e3')`),'Al reconectar recarga y no se pierde lo que cambió mientras tanto');

step('Errores de la base');
await ev('FK.falla=true');
const err=await ev(`DB.collection('eventos').doc('e4').set({mesaId:'cali'}).then(()=>'ok',e=>e.message)`);
check(err==='falla simulada','Si la base rechaza (p. ej. otra mesa), la escritura falla y no se finge guardada',err);
check(await ev(`!VISTO.eventos.some(e=>e.id==='e4')`),'Lo rechazado no aparece en el portal');
await ev('FK.falla=false');

step('El portal completo sobre el adaptador');
// Mismo arranque que en producción, pero con el Supabase falso
await ev(`(()=>{S.db=dbSupabase(FK);for(const col of COLS)S.db.collection(col).onSnapshot(s=>{S.R[col]=docs(s);mix();render()},()=>{})})()`);await W(400);
await ev(`put('mesas','cali',{ciudad:'Cali',nombre:'Mesa Cali'})`);
await ev(`put('eventos','ev-real',{mesaId:'cali',nombre:'Academia real',tipo:'Academia',fecha:'2027-01-15',estado:'borrador'})`);await W(300);
check(await ev(`FK.rows.get('eventos|ev-real').mesa_id==='cali'`),'put() del portal guarda el evento real en Supabase');
check(await ev(`S.eventos.some(e=>e.id==='ev-real')`),'El portal ve el evento real (S.eventos)');
await ev(`upd('eventos','ev-real',{estado:'aprobado'})`);await W(200);
check(await ev(`FK.rows.get('eventos|ev-real').data.estado==='aprobado'&&FK.rows.get('eventos|ev-real').data.nombre==='Academia real'`),'upd() del portal actualiza sin perder campos');
check(await ev(`!S.R.eventos.some(e=>String(e.id).startsWith('demo-'))&&![...FK.rows.keys()].some(k=>k.includes('demo-'))`),'Los datos de demostración nunca se escriben en Supabase');

step('Sin clave o en archivo local sigue en modo demostración');
check(await ev(`LA_SB.key===''||location.protocol==='file:'`),'En las pruebas (file://) no intenta conectarse');
check((await ev('laDb()'))===null,'laDb() devuelve null y la plataforma sigue en demostración');

check(errs.length===0,'Sin errores en la consola',errs.join(' | '));
const R=T.R.filter(r=>!r.note);console.log(`\nRESUMEN supabase28: ${R.filter(r=>r.ok).length} PASS · ${R.filter(r=>!r.ok).length} FAIL`);
await T.b.close();process.exit(R.some(r=>!r.ok)?1:0)})();
