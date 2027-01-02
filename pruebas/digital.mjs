// Comunidad digital (migración 0027): comités por clase de mesa, la mesa digital, perfiles (foto y edificación)
// y las acciones del asistente en la plataforma con los permisos de quien escribe.
// Uso: node pruebas/digital.mjs · Todos los nombres y números son inventados.
import {crearBase} from './boletas-base.mjs';
let ok=0,mal=0;const check=(c,m,d)=>{c?ok++:mal++;console.log((c?'PASS ':'FAIL ')+m+(!c&&d!=null?'  :: '+JSON.stringify(d).slice(0,300):''))};
const {db,rpc}=await crearBase();
const ADM='00000000-0000-0000-0000-0000000000a1';
const nu=n=>'00000000-0000-0000-0000-0000000002'+String(n).padStart(2,'0');
await db.exec(`insert into auth.users(id,email) values ('${ADM}','admin@ejemplo.co'); insert into admins(user_id,telefono) values ('${ADM}','573000000099');`);
for(let i=1;i<=12;i++)await db.exec(`insert into auth.users(id,email) values ('${nu(i)}','d${i}@ejemplo.co')`);
const srv=async(f,a)=>{await db.exec('begin; set local role service_role');try{const k=Object.keys(a);const r=(await db.query(`select public.${f}(${k.map((x,i)=>`${x} => $${i+1}`).join(',')}) r`,k.map(x=>Array.isArray(a[x])?a[x]:(typeof a[x]==='object'&&a[x]?JSON.stringify(a[x]):a[x])))).rows[0].r;await db.exec('commit');return r}catch(e){await db.exec('rollback');return {fallo:e.message}}};
const q=async s=>(await db.query(s)).rows;
const aplicar=(t,u,x={})=>srv('registro_aplicar',{p_token:t,p_user:u,p_nombre:'Persona '+u.slice(-2),p_telefono:'300 000 02'+u.slice(-2),...x});
// Los cargos de una sola persona se activan con el sí de la administración (0037)
const aprobar=async(r,u)=>{const c=await srv('registro_confirmar',{p_codigo:r.codigo,p_tel:'5730000002'+u.slice(-2)});await rpc(ADM,'registro_decidir',{p_codigo:r.codigo,p_si:true});return r};
const accion=(u,a,args={})=>srv('asistente_accion',{p_user:u,p_accion:a,p_args:args});
const hoy=new Date(Date.now()-5*3600e3);const fechaMas=d=>new Date(hoy.getTime()+d*864e5).toISOString().slice(0,10);

// ---- Comités por clase de mesa ----
const op=await rpc(ADM,'invitar_opciones',{});
check(op.comites.length===7&&op.comites.includes('Logística'),'las mesas locales tienen sus 7 comités',op.comites);
check(['Oradores','Creativos','Streaming','Redes sociales','Video'].every(c=>op.comites_digital.includes(c))&&op.comites_digital.length===5,'la mesa digital tiene sus 5 comités',op.comites_digital);
check(op.mesas.some(m=>m.id==='leadership-digital'&&m.clase==='digital'),'existe la mesa digital oficial',op.mesas);

// ---- Registro en la mesa digital ----
const capD=await rpc(ADM,'invitacion_crear',{p_rol:'capitan_mesa',p_mesa:'leadership-digital'});
check(capD.token,'la administración invita al capitán de la mesa digital',capD);
check((await aprobar(await aplicar(capD.token,nu(1)),nu(1))).codigo,'el capitán de la mesa digital se registra');
const comD=await rpc(nu(1),'invitacion_crear',{p_rol:'capitan_comite',p_mesa:'leadership-digital'});
const verD=await rpc(null,'invitacion_ver',{p_token:comD.token});
check(verD.comites?.includes('Streaming')&&!verD.comites.includes('Logística'),'el link de comité de la mesa digital muestra sus comités',verD.comites);
check((await aplicar(comD.token,nu(2),{p_comite:'Logística'})).fallo,'en la mesa digital no se puede escoger un comité de las mesas locales');
check((await aplicar(comD.token,nu(2),{p_comite:'Creativos'})).codigo,'el capitán de Creativos se registra en la mesa digital');
check((await rpc(nu(2),'invitacion_crear',{p_rol:'delegado',p_mesa:'leadership-digital',p_comite:'Creativos'})).token,'el capitán de Creativos invita a los de su comité');
check((await rpc(nu(2),'invitacion_crear',{p_rol:'delegado',p_mesa:'leadership-digital',p_comite:'Video'})).fallo,'pero no a los de otro comité');
check((await rpc(nu(1),'invitacion_crear',{p_rol:'capitan_mesa',p_ciudad:'Pereira'})).fallo,'el capitán de la mesa digital no crea mesas locales');

// ---- Comités nuevos (solo la administración) ----
check((await accion(nu(1),'comite_crear',{nombre:'Podcast',para:'mesa_digital'})).fallo,'un capitán no crea comités');
const cn=await accion(ADM,'comite_crear',{nombre:'podcast',para:'mesa_digital'});
check(cn.ok&&cn.comite==='Podcast'&&cn.comites.includes('Podcast'),'la administración crea un comité en la mesa digital',cn);
const cl=await accion(ADM,'comite_crear',{nombre:'Bienvenida',para:'mesas_locales'});
check(cl.ok&&(await rpc(ADM,'invitar_opciones',{})).comites.includes('Bienvenida'),'y uno para todas las mesas locales',cl);
check((await accion(ADM,'comite_crear',{nombre:'Bienvenida'})).fallo?.includes('ya existe'),'no se repite un comité');
check(!(await rpc(ADM,'invitar_opciones',{})).comites_digital.includes('Bienvenida'),'el comité local no aparece en la mesa digital');

// ---- Eventos por WhatsApp ----
await accion(ADM,'mesa_crear',{ciudad:'Pereira'});
await db.exec(`delete from mesas_miembros where mesa_id='pereira' and rol='capitan_mesa'`);   // la mesa de prueba ya traía capitán
const capP=await rpc(ADM,'invitacion_crear',{p_rol:'capitan_mesa',p_mesa:'pereira'});await aprobar(await aplicar(capP.token,nu(3)),nu(3));
const ev=await accion(nu(3),'evento_crear',{mesa_id:'pereira',tipo:'open',fecha:fechaMas(10),hora:'19:30',lugar:'Hotel Central'});
check(ev.ok&&ev.estado==='borrador'&&/^Open · /.test(ev.nombre),'el capitán de mesa crea un evento de su mesa (queda en borrador)',ev);
const evDoc=(await q(`select mesa_id, data from docs where col='eventos' and id='${ev.evento_id}'`))[0];
check(evDoc?.mesa_id==='pereira'&&evDoc.data.estado==='BORRADOR'&&evDoc.data.horaInicio==='19:30'&&evDoc.data.origen==='whatsapp','el evento queda en la plataforma con sus datos',evDoc);
check((await accion(nu(3),'evento_crear',{mesa_id:'leadership-digital',fecha:fechaMas(5)})).fallo,'pero no en otra mesa');
check((await accion(nu(2),'evento_crear',{mesa_id:'leadership-digital',fecha:fechaMas(5)})).fallo,'un capitán de comité no crea eventos');
const evD=await accion(nu(1),'evento_crear',{mesa_id:'leadership-digital',fecha:fechaMas(3),hora:'20:00',nombre:'Masterclass digital'});
check(evD.ok&&evD.nombre==='Masterclass digital'&&(await q(`select data->>'formato' f from docs where id='${evD.evento_id}'`))[0]?.f==='virtual','el capitán de la mesa digital crea un evento virtual',evD);
check((await accion(nu(3),'evento_crear',{mesa_id:'pereira',tipo:'open',fecha:'2020-01-01'})).fallo?.includes('pasó'),'no deja crear eventos en fechas pasadas');
check((await accion(nu(3),'evento_crear',{mesa_id:'pereira',tipo:'open',fecha:fechaMas(4),hora:'7pm'})).fallo?.includes('24 h'),'la hora debe ir en formato 24 h');
const cam=await accion(nu(3),'evento_cambiar',{evento_id:ev.evento_id,hora:'18:00',lugar:'Club Campestre'});
check(cam.ok&&cam.hora==='18:00'&&cam.lugar==='Club Campestre'&&cam.fecha===ev.fecha,'el capitán cambia la hora y el lugar sin tocar la fecha',cam);
check((await accion(nu(1),'evento_cambiar',{evento_id:ev.evento_id,hora:'10:00'})).fallo,'otro capitán no cambia eventos de una mesa ajena');

// ---- Perfil: foto y edificación, una sola vez ----
const roy=await rpc(ADM,'invitacion_crear',{p_rol:'royal'});await aplicar(roy.token,nu(4),{p_telefono:'3000000204'});
await db.exec(`update registros set confirmado=now() where user_id='${nu(4)}'`);
let pr=await srv('asistente_perfil',{p_tel:'573000000204'});
check(pr?.faltan?.includes('foto')&&pr.faltan.includes('edificacion'),'el asistente sabe que al Royal le faltan la foto y la edificación',pr);
check((await accion(nu(4),'perfil_edificacion',{edificacion:'corta'})).fallo,'una edificación muy corta no se guarda');
check((await accion(nu(4),'perfil_edificacion',{edificacion:'Diamante Royal desde 2019, más de diez años en el negocio.'})).ok,'el Royal guarda su edificación por WhatsApp');
await srv('perfil_guardar',{p_user:nu(4),p_foto:'https://x/perfiles/r.jpg',p_edificacion:null});
pr=await srv('asistente_perfil',{p_tel:'573000000204'});
check(pr?.faltan?.length===0,'con foto y edificación ya no le falta nada (no se le vuelven a pedir)',pr?.faltan);
check((await q(`select edificacion from perfiles where user_id='${nu(4)}'`))[0]?.edificacion?.startsWith('Diamante'),'guardar la foto no borra la edificación');
const rl=await rpc(ADM,'royales_lista',{});
check(Array.isArray(rl)&&rl.some(r=>r.foto==='https://x/perfiles/r.jpg'&&r.edificacion?.startsWith('Diamante')),'la lista de Royal lee el perfil',rl);
const otro=await rpc(nu(3),null,{},`select count(*)::int n from perfiles where user_id='${nu(4)}'`);
check(Array.isArray(otro)&&otro[0]?.n===0,'un capitán no lee el perfil de otra persona',otro);
check((await srv('asistente_perfil',{p_tel:'573000000099'}))?.mesas?.some(m=>m.mesa_id==='leadership-digital'),'la administración ve las mesas en su perfil');
await db.exec(`update registros set confirmado=now() where user_id='${nu(3)}'`);
const pc=await srv('asistente_perfil',{p_tel:'573000000203'});
check(pc?.eventos?.some(e=>e.evento_id===ev.evento_id&&e.hora==='18:00'),'el perfil del capitán trae sus próximos eventos',pc);

// ---- Capitanes: también foto y edificación (oradores posibles); delegados no ----
const pcap=await srv('asistente_perfil',{p_tel:'573000000203'});
check(pcap?.faltan?.includes('foto')&&pcap.faltan.includes('edificacion'),'al capitán de mesa también se le piden foto y edificación',pcap?.faltan);
const del=await rpc(nu(2),'invitacion_crear',{p_rol:'delegado',p_mesa:'leadership-digital',p_comite:'Creativos'});await aplicar(del.token,nu(5));
await db.exec(`update registros set confirmado=now() where user_id='${nu(5)}'`);
check((await srv('asistente_perfil',{p_tel:'573000000205'}))?.faltan?.length===0,'a un delegado no se le piden');
const banco=await rpc(ADM,'perfiles_lista',{});
check(Array.isArray(banco)&&banco[0]?.cargos?.some(c=>/Royal/.test(c))&&banco.some(b=>b.cargos.some(c=>/Capitán de mesa/.test(c))),'el banco de oradores trae a los Royal primero y a los capitanes',banco);
check(!banco.some(b=>b.cargos.some(c=>/Delegado/.test(c))),'los delegados no salen en el banco',banco);
check((await rpc(nu(3),'perfiles_lista',{})).fallo,'un capitán no ve el banco de oradores');

// ---- Eventos semanales y orador por WhatsApp ----
const se=await accion(nu(1),'serie_crear',{mesa_id:'leadership-digital',nombre:'Academia Global',dia:'martes',hora:'20:00',lugar:'https://zoom.us/j/1'});
check(se.ok&&se.serie_id&&/martes a las 20:00/.test(se.cuando),'el capitán de la mesa digital programa un evento semanal',se);
const serDoc=(await q(`select data->'series' s from docs where col='mesas' and id='leadership-digital'`))[0].s;
check(serDoc.length===1&&serDoc[0].dia===2&&serDoc[0].hora==='20:00'&&serDoc[0].tipo==='virtual'&&serDoc[0].activa===true,'la serie queda en la mesa: martes (2), 20:00, virtual',serDoc);
check((await accion(nu(1),'serie_crear',{mesa_id:'leadership-digital',nombre:'academia global',dia:'2',hora:'21:00'})).fallo,'no se programa dos veces el mismo evento el mismo día');
check((await accion(nu(1),'serie_crear',{mesa_id:'leadership-digital',nombre:'Mentoría VIP',dia:'juevs',hora:'20:00'})).fallo,'un día mal escrito da error claro');
check((await accion(nu(1),'serie_crear',{mesa_id:'leadership-digital',nombre:'Mentoría VIP',dia:'jueves',hora:'8pm'})).fallo,'la hora va en 24 h');
const se2=await accion(nu(1),'serie_crear',{mesa_id:'leadership-digital',nombre:'Mentoría VIP',dia:'miércoles',hora:'7:30'});
check(se2.ok&&(await q(`select data->'series'->1->>'hora' h from docs where col='mesas' and id='leadership-digital'`))[0].h==='07:30','acepta «miércoles» con tilde y guarda la hora con dos dígitos');
check((await accion(nu(2),'serie_crear',{mesa_id:'leadership-digital',nombre:'Otra',dia:'lunes',hora:'20:00'})).fallo,'un capitán de comité no programa eventos');
check((await accion(nu(3),'serie_crear',{mesa_id:'leadership-digital',nombre:'Otra',dia:'lunes',hora:'20:00'})).fallo,'el capitán de otra mesa tampoco');
const qs=await accion(nu(1),'serie_quitar',{mesa_id:'leadership-digital',serie_id:se2.serie_id});
check(qs.ok&&(await q(`select data->'series'->1->>'activa' a from docs where col='mesas' and id='leadership-digital'`))[0].a==='false','quitar un evento semanal lo deja inactivo (no lo borra)');
check((await accion(nu(1),'serie_quitar',{mesa_id:'leadership-digital',serie_id:'s-no-existe'})).fallo,'quitar uno que no existe da error');
// orador: lo asigna el capitán de la mesa o el de Oradores; si es una persona registrada, se copian su foto y su edificación
const ora=await accion(nu(1),'evento_orador',{evento_id:evD.evento_id,nombre:'Ana Royal',telefono:'300 000 0204'});
check(ora.ok&&ora.tiene_foto&&ora.tiene_edificacion,'el orador registrado llega con su foto y su edificación',ora);
const evO=(await q(`select data from docs where col='eventos' and id='${evD.evento_id}'`))[0].data;
const oDoc=(await q(`select data from docs where col='oradores' and id='${evO.oradorId}'`))[0]?.data;
check(evO.orador==='Ana Royal'&&evO.oradorConfirmado===false&&oDoc?.whatsapp==='+573000000204'&&oDoc.foto==='https://x/perfiles/r.jpg','el evento queda con su orador y el banco de oradores con su WhatsApp y foto',{evO,oDoc});
const ora2=await accion(nu(1),'evento_orador',{evento_id:evD.evento_id,nombre:'Ana R.',telefono:'+57 300 000 0204'});
check(ora2.ok&&(await q(`select count(*)::int n from docs where col='oradores' and data->>'whatsapp'='+573000000204'`))[0].n===1,'el mismo WhatsApp no crea otro orador en el banco');
check((await accion(nu(1),'evento_orador',{evento_id:evD.evento_id,nombre:'Sin número',telefono:'123'})).fallo,'sin un WhatsApp válido no se asigna');
check((await accion(nu(2),'evento_orador',{evento_id:evD.evento_id,nombre:'Pedro',telefono:'3001112233'})).fallo,'el capitán de Creativos no asigna oradores');
const comO=await rpc(nu(1),'invitacion_crear',{p_rol:'capitan_comite',p_mesa:'leadership-digital'});await aplicar(comO.token,nu(6),{p_comite:'Oradores'});
const ora3=await accion(nu(6),'evento_orador',{evento_id:evD.evento_id,nombre:'Pedro Nuevo',telefono:'3001112233'});
check(ora3.ok&&!ora3.tiene_foto,'el capitán de Oradores sí asigna; un orador nuevo queda sin foto (se la pide después)',ora3);
// recordarle al orador: lo pide el capitán de la mesa o el de Oradores, y queda a nombre de quien lo pidió
await db.exec(`update registros set confirmado=now() where user_id='${nu(6)}'`);
const rr=await accion(nu(6),'orador_recordar',{evento_id:evD.evento_id,_tel:'+57 300 000 0299'});
const evR=(await q(`select data from docs where col='eventos' and id='${evD.evento_id}'`))[0].data;
const pid6=(await q(`select persona_id from registros where user_id='${nu(6)}'`))[0]?.persona_id;
check(rr.ok&&rr.orador==='Pedro Nuevo'&&evR.oraRecordar?.orador==='Pedro Nuevo'&&evR.oraRecordar.para===pid6&&evR.oraRecordar.telefono==='+573000000299'&&/^\d{4}-\d{2}-\d{2}T/.test(evR.oraRecordar.cuando||''),'el capitán de Oradores pide recordarle al orador y queda a su nombre',{rr,r:evR.oraRecordar,pid6});
check((await accion(nu(2),'orador_recordar',{evento_id:evD.evento_id})).fallo,'el capitán de Creativos no le recuerda al orador');
check((await accion(nu(1),'orador_recordar',{evento_id:'no-existe'})).fallo,'un evento que no existe da error');
await db.exec(`update docs set data=data||'{"oradorConfirmado":true}' where col='eventos' and id='${evD.evento_id}'`);
const rr2=await accion(nu(1),'orador_recordar',{evento_id:evD.evento_id});
check(rr2.ok&&rr2.ya_confirmo===true,'si el orador ya confirmó, lo dice y no pide nada',rr2);
await db.exec(`update docs set data=data||'{"oradorConfirmado":false}' where col='eventos' and id='${evD.evento_id}'`);
// el asistente ve las series y el orador de cada evento
await db.exec(`update registros set confirmado=now() where user_id='${nu(1)}'`);
const pse=await srv('asistente_perfil',{p_tel:'573000000201'});
check(pse.eventos_semanales?.length===1&&pse.eventos_semanales[0].nombre==='Academia Global'&&pse.eventos_semanales[0].dia==='martes','el asistente ve los eventos semanales que el capitán puede programar',pse.eventos_semanales);
check(pse.eventos?.some(e=>e.evento_id===evD.evento_id&&e.orador==='Pedro Nuevo'),'y el orador de cada próximo evento',pse.eventos);
check(pse.roles?.length>=1&&pse.faltan,'el perfil sigue trayendo lo de antes (cargos y lo que le falta)');
check((await srv('asistente_perfil',{p_tel:'573000000203'})).eventos_semanales.length===0,'el capitán de Pereira no ve las series de la mesa digital');

// ---- Seguridad ----
check((await rpc(nu(3),'asistente_accion',{p_user:ADM,p_accion:'comite_crear',p_args:{nombre:'X'}})).fallo,'desde el navegador nadie usa las acciones del asistente');
check((await rpc(nu(3),'perfil_guardar',{p_user:nu(3),p_foto:'x'})).fallo,'ni guarda perfiles directo');
check((await accion(ADM,'borrar_todo',{})).fallo?.includes('no disponible'),'una acción que no existe no hace nada');

console.log(`\nRESUMEN digital: ${ok} PASS · ${mal} FAIL`);process.exit(mal?1:0);
