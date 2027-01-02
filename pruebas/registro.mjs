// Registro por invitación en cadena (migración 0019): links por rol, registro, confirmación por WhatsApp y permisos.
// Uso: node pruebas/registro.mjs · Todos los nombres y números son inventados.
import {crearBase,U} from './boletas-base.mjs';
import {registrar,ciudadesDe} from '../supabase/functions/registro/logica.ts';
import {mensajesConfirmado,mensajesCiudad,textoPendiente,textoSolicitud,textoDecidido} from '../supabase/functions/_compartido/registro.ts';
let ok=0,mal=0;const check=(c,m,d)=>{c?ok++:mal++;console.log((c?'PASS ':'FAIL ')+m+(!c&&d!=null?'  :: '+JSON.stringify(d).slice(0,300):''))};
const {db,rpc}=await crearBase();
const ADM='00000000-0000-0000-0000-0000000000a1';
const nu=n=>'00000000-0000-0000-0000-0000000001'+String(n).padStart(2,'0');
await db.exec(`insert into auth.users(id,email) values ('${ADM}','admin@ejemplo.co'); insert into admins(user_id) values ('${ADM}');`);
for(let i=1;i<=12;i++)await db.exec(`insert into auth.users(id,email) values ('${nu(i)}','p${i}@ejemplo.co')`);
const srv=async(f,a)=>{await db.exec('begin; set local role service_role');try{const k=Object.keys(a);const r=(await db.query(`select public.${f}(${k.map((x,i)=>`${x} => $${i+1}`).join(',')}) r`,k.map(x=>Array.isArray(a[x])?a[x]:(typeof a[x]==='object'&&a[x]?JSON.stringify(a[x]):a[x])))).rows[0].r;await db.exec('commit');return r}catch(e){await db.exec('rollback');return {fallo:e.message}}};
const q=async s=>(await db.query(s)).rows;
const aplicar=(t,u,x={})=>srv('registro_aplicar',{p_token:t,p_user:u,p_nombre:'Persona '+u.slice(-2),p_telefono:'300 000 00'+u.slice(-2),...x});

// ---- Links que crea la administración ----
const royal=await rpc(ADM,'invitacion_crear',{p_rol:'royal'});
check(royal.token&&royal.rol_nombre==='Diamante Royal','admin crea link de Royal',royal);
const zona=await rpc(ADM,'invitacion_crear',{p_rol:'capitan_zona',p_ciudad:'eje cafetero'});
check(zona.token&&zona.un_uso===true,'link de capitán de zona es de un solo uso',zona);
const capMed=await rpc(ADM,'invitacion_crear',{p_rol:'capitan_mesa',p_ciudad:'medellín'});
check(capMed.mesa_id==='medellin'&&capMed.mesa==='Mesa local · Medellín','link de capitán de mesa con ciudad nueva crea la mesa local',capMed);
check((await q(`select data->>'clase' c from docs where col='mesas' and id='medellin'`))[0]?.c==='local','la mesa nueva queda como mesa local');
check((await rpc(U.capCali,'invitacion_crear',{p_rol:'royal'})).fallo,'un capitán no puede crear links de Royal');
check((await rpc(null,'invitacion_crear',{p_rol:'royal'})).fallo,'sin sesión no se crean links');

// ---- Lo que ve quien abre el link ----
const v=await rpc(null,'invitacion_ver',{p_token:capMed.token});
check(v.ok&&v.rol_nombre==='Capitán de mesa'&&v.ciudad==='Medellín'&&!v.pide_comite,'el link muestra rol y ciudad sin sesión',v);
check((await rpc(null,'invitacion_ver',{p_token:'no-existe'})).ok===false,'un link inventado no sirve');
check((await rpc(null,'invitacion_ver',{p_token:zona.token})).zona_nombre==='Eje Cafetero','el link de Platinos y Diamantes ya trae la zona');
check((await rpc(ADM,'invitacion_crear',{p_rol:'capitan_zona'})).fallo,'sin zona no se crea el link de Platinos y Diamantes');

// ---- Registro de un Royal ----
const rr=await aplicar(royal.token,nu(1));
check(rr.codigo?.length===6&&rr.rol==='royal','registro de Royal da código de confirmación',rr);
check((await q(`select rol,mesa_id from mesas_miembros where user_id='${nu(1)}'`))[0]?.mesa_id==='central','el Royal queda con acceso a todas las mesas');
check((await rpc(null,'invitacion_ver',{p_token:royal.token})).ok,'el link de Royal sirve para varios (grupo)');
await aplicar(royal.token,nu(2));
check((await q(`select count(*)::int n from mesas_miembros where rol='royal'`))[0].n===3,'dos Royals registrados con el mismo link');

// ---- Royal: solo lectura ----
await db.exec(`insert into docs(col,id,mesa_id,data) values ('eventos','ev1','cali','{"nombre":"Open"}')`);
const leeR=await rpc(nu(1),null,{},`select count(*)::int n from docs where col='eventos'`);
check(leeR[0]?.n>=1,'el Royal ve los eventos de las mesas',leeR);
const escR=await rpc(nu(1),null,{},`update docs set data='{"nombre":"X"}' where id='ev1' returning id`);
check(Array.isArray(escR)&&escR.length===0,'el Royal no puede editar eventos',escR);
const creaR=await rpc(nu(1),null,{},`insert into docs(col,id,mesa_id,data) values ('eventos','ev2','cali','{}') returning id`);
check(creaR.fallo,'el Royal no puede crear eventos',creaR);
const escA=await rpc(ADM,null,{},`update docs set data='{"nombre":"Open 2"}' where id='ev1' returning id`);
check(escA.length===1,'la administración sí edita',escA);

// ---- Capitán de zona arma su zona ----
check((await aplicar(zona.token,nu(3))).fallo,'el capitán de Platinos y Diamantes tiene que escribir las ciudades de su zona');
// La persona equivocada abre el link primero: queda como solicitud y no gasta el link
const mala=await aplicar(zona.token,nu(4),{p_ciudades:['Cartago']});
check(mala.pendiente===true&&!(await q(`select 1 from mesas_miembros where user_id='${nu(4)}'`)).length,'llenar el formulario de un link personal no entrega el cargo',mala);
check((await rpc(ADM,'registro_decidir',{p_codigo:mala.codigo,p_si:true})).fallo,'no se aprueba a quien no ha confirmado su WhatsApp');
const malaC=await srv('registro_confirmar',{p_codigo:mala.codigo,p_tel:'573000000004'});
check(malaC.pendiente===true&&malaC.links.length===0,'al confirmar queda esperando el sí y no recibe links',malaC);
check((await rpc(nu(4),'registro_decidir',{p_codigo:mala.codigo,p_si:true})).fallo,'nadie se aprueba a sí mismo');
check((await rpc(ADM,'registro_decidir',{p_codigo:mala.codigo,p_si:false})).si===false,'quien invitó dice que no');
check(!(await q(`select 1 from docs where id='cartago'`)).length&&(await rpc(null,'invitacion_ver',{p_token:zona.token})).ok,'con un no, el link sigue sirviendo y no se crean mesas');
const avN=await srv('registro_avisos',{});
check(avN.length===1&&avN[0].si===false&&!avN[0].links,'la decisión se le cuenta a la persona',avN);
check((await srv('registro_avisos',{})).length===0,'y se le cuenta una sola vez');
check((await srv('registro_confirmar',{p_codigo:mala.codigo,p_tel:'573000000004'})).rechazado===true,'si insiste con el código, no recibe nada');
const rz=await aplicar(zona.token,nu(3),{p_ciudades:['Dosquebradas','Manizales','Armenia']});
check(rz.rol==='capitan_zona'&&rz.mesa==='Platinos y Diamantes · Eje Cafetero','capitán de zona registrado con su zona',rz);
const czP=await srv('registro_confirmar',{p_codigo:rz.codigo,p_tel:'573000000003'});
check(czP.pendiente===true&&!czP.links.length,'la persona correcta también espera el sí',czP);
check((await rpc(ADM,'registro_decidir',{p_codigo:rz.codigo,p_si:true})).si===true,'la administración aprueba al capitán de Platinos y Diamantes');
check((await aplicar(zona.token,nu(4),{p_ciudades:['y']})).fallo,'con el cargo entregado, el link ya no sirve');
check((await rpc(ADM,'invitacion_crear',{p_rol:'capitan_zona',p_mesa:'zona-eje-cafetero'})).fallo,'una zona tiene una sola mesa de Platinos y Diamantes con un capitán');
const zm=await q(`select id, data->>'zona' z from docs where col='mesas' and data->>'zona'='zona-eje-cafetero' order by id`);
check(zm.map(x=>x.id).join()==='armenia,dosquebradas,manizales','las ciudades de la zona quedan como mesas locales de esa zona',zm);
check((await q(`select data->'ciudades' c from docs where id='zona-eje-cafetero'`))[0].c.length===3,'la zona guarda sus ciudades');
const cz=await srv('registro_confirmar',{p_codigo:rz.codigo,p_tel:'573000000003'});
check(cz.ok&&cz.links.length===4&&cz.links[0].para==='capitan_apoyo','al confirmar, el capitán de zona recibe el link de apoyo y uno por ciudad',cz);
check(cz.links.slice(1).map(l=>l.ciudad).join()==='Armenia,Dosquebradas,Manizales','un link de capitán de mesa por cada ciudad sin capitán',cz.links);
const zonaVe=await rpc(nu(3),null,{},`select count(*)::int n from docs where col='mesas' and data->>'zona'='zona-eje-cafetero'`);
check(zonaVe[0]?.n===3,'el capitán de zona ve las mesas de su zona',zonaVe);
const zonaNoVe=await rpc(nu(3),null,{},`select count(*)::int n from docs where mesa_id='medellin'`);
check(zonaNoVe[0]?.n===0,'el capitán de zona no ve mesas de otra zona',zonaNoVe);
check((await rpc(nu(3),'invitacion_crear',{p_rol:'capitan_mesa',p_mesa:'dosquebradas'})).token,'el capitán de zona invita al capitán de una mesa de su zona');
check((await rpc(nu(3),'invitacion_crear',{p_rol:'capitan_mesa',p_mesa:'medellin'})).fallo,'pero no al de una mesa de otra zona');
// Ciudades nuevas después del registro
const nueva=await rpc(nu(3),'invitacion_crear',{p_rol:'capitan_mesa',p_ciudad:'Santa Rosa'});
check(nueva.token&&nueva.mesa_id==='santa-rosa','en /invitar el capitán de zona agrega una ciudad nueva',nueva);
check((await q(`select data->>'zona' z from docs where col='mesas' and id='santa-rosa'`))[0]?.z==='zona-eje-cafetero','la ciudad nueva queda en su zona');
const wc=await srv('registro_ciudad',{p_tel:'+57 300 000 0003',p_ciudad:'La Virginia'});
check(wc.ok&&wc.token&&wc.ciudad==='La Virginia','por WhatsApp (CIUDAD La Virginia) el capitán de zona agrega la ciudad y recibe el link',wc);
check((await q(`select data->>'zona' z from docs where col='mesas' and id='la-virginia'`))[0]?.z==='zona-eje-cafetero','la ciudad de WhatsApp queda en su zona');
check((await rpc(null,'invitacion_ver',{p_token:wc.token})).rol==='capitan_mesa','el link de la ciudad nueva es de capitán de mesa');
check((await srv('registro_ciudad',{p_tel:'573999999999',p_ciudad:'Cali'})).motivo==='no_zona','quien no es capitán de zona no agrega ciudades por WhatsApp');
check((await rpc(U.capCali,'invitacion_crear',{p_rol:'capitan_mesa',p_ciudad:'Jamundí'})).fallo,'un capitán de mesa no agrega ciudades');
// Todos los países: la zona tiene país y sus mesas lo heredan
{
  const zp=await rpc(ADM,'invitacion_crear',{p_rol:'capitan_zona',p_ciudad:'norte',p_pais:'Perú'});
  check(zp.pais==='Perú'&&zp.mesa_id==='zona-norte','zona nueva en Perú',zp);
  const zm2=await rpc(ADM,'invitacion_crear',{p_rol:'capitan_zona',p_ciudad:'norte',p_pais:'México'});
  check(zm2.mesa_id==='zona-norte-mexico'&&/México/.test(zm2.mesa),'otra zona Norte en México es otra zona',zm2);
  check((await rpc(null,'invitacion_ver',{p_token:zp.token})).pais==='Perú','el link muestra el país de la zona');
  const t=await rpc(ADM,'invitacion_crear',{p_rol:'capitan_mesa',p_ciudad:'Trujillo',p_zona:'zona-norte',p_pais:'Chile'});
  check(t.mesa_id==='trujillo'&&t.pais==='Perú','la mesa nueva queda en el país de su zona',t);
  const a=await rpc(ADM,'invitacion_crear',{p_rol:'capitan_mesa',p_ciudad:'Armenia',p_zona:'zona-norte-mexico'});
  check(a.mesa_id==='armenia-mexico'&&/\(México\)/.test(a.mesa),'una ciudad con el mismo nombre en otro país es otra mesa',a);
  check((await q(`select data->>'zona' z from docs where id='armenia'`))[0].z==='zona-eje-cafetero','y la de Colombia no cambia');
  check((await rpc(ADM,'invitacion_crear',{p_rol:'capitan_mesa',p_ciudad:'Trujillo',p_zona:'zona-norte-mexico'})).mesa_id==='trujillo-mexico','Trujillo de México no se cruza con el de Perú');
  check((await rpc(ADM,'invitacion_crear',{p_rol:'capitan_zona',p_ciudad:'x',p_pais:'Narnia'})).fallo,'un país que no existe no se acepta');
  check((await rpc(ADM,'invitacion_crear',{p_rol:'capitan_mesa',p_ciudad:'Pasto',p_zona:'armenia'})).fallo,'una mesa local no sirve como zona');
  const ac=await srv('asistente_accion',{p_user:ADM,p_accion:'mesa_crear',p_args:{ciudad:'Quito',pais:'ecuador'}});
  check(ac.ok&&(await q(`select data->>'pais' p from docs where id='quito'`))[0]?.p==='Ecuador','el asistente crea una mesa en otro país',ac);
}
// Asistente con IA: perfil por número y links a nombre de quien escribe
const perf=await srv('asistente_perfil',{p_tel:'573000000003'});
const rz2=(perf?.roles||[]).find(r=>r.rol==='capitan_zona');
check(perf?.user_id===nu(3)&&rz2&&rz2.ciudades_zona.some(c=>c.ciudad==='La Virginia'),'el asistente sabe quién escribe: capitán de zona con sus ciudades',perf);
check((await srv('asistente_perfil',{p_tel:'573999999999'}))===null,'un número sin registro no tiene perfil');
const ai=await srv('asistente_invitar',{p_user:nu(3),p_rol:'capitan_apoyo',p_mesa:'zona-eje-cafetero',p_comite:null,p_ciudad:null});
check(ai?.token&&ai.rol==='capitan_apoyo','el asistente crea el link de apoyo a nombre del capitán de zona',ai);
check((await srv('asistente_invitar',{p_user:nu(3),p_rol:'royal',p_mesa:null,p_comite:null,p_ciudad:null})).fallo,'pero no un link de Royal (mismos permisos que en la plataforma)');
await db.exec(`update admins set telefono='573000000099' where user_id='${ADM}'`);
const pa=await srv('asistente_perfil',{p_tel:'+57 300 000 0099'});
check(pa?.user_id===ADM&&pa.admin===true,'el asistente reconoce a la administración por su WhatsApp',pa);
const ar=await srv('asistente_invitar',{p_user:ADM,p_rol:'royal',p_mesa:null,p_comite:null,p_ciudad:null});
check(ar?.token&&ar.rol==='royal','y la administración crea por WhatsApp el link de Royal',ar);

// ---- Capitán de apoyo (escoge comité) ----
const apoyo=cz.links[0].token;
check((await aplicar(apoyo,nu(5))).fallo,'el capitán de apoyo tiene que escoger comité');
const ra=await aplicar(apoyo,nu(5),{p_comite:'Protocolo'});
check(ra.rol==='capitan_apoyo'&&ra.comite==='Protocolo','capitán de apoyo de Protocolo',ra);

// ---- Capitán de mesa local → capitanes de comité → delegados ----
const pereira=cz.links.find(l=>l.ciudad==='Dosquebradas').token;
const rc=await aplicar(pereira,nu(6));
const intruso=await aplicar(pereira,nu(5));await srv('registro_confirmar',{p_codigo:intruso.codigo,p_tel:'573000000005'});
const esp=await srv('registro_confirmar',{p_codigo:rc.codigo,p_tel:'573111111106'});
check(esp.pendiente&&esp.aprobadores.length===1&&esp.aprobadores[0].telefono==='573000000003','se le pregunta al capitán de Platinos y Diamantes que mandó el link',esp);
check((await srv('registro_confirmar',{p_codigo:rc.codigo,p_tel:'573999999999'})).ok===false,'un código confirmado no le responde a otro WhatsApp');
check((await srv('registro_pendientes_wa',{p_tel:'573000000003'})).length===2,'ve las dos solicitudes para la misma mesa');
check((await srv('registro_decidir_wa',{p_codigo:rc.codigo,p_tel:'573000000005',p_si:true})).ok===false,'un capitán de apoyo no aprueba');
const dc=await srv('registro_decidir_wa',{p_codigo:rc.codigo,p_tel:'573000000003',p_si:true});
check(dc.ok&&dc.si,'aprueba por WhatsApp',dc);
check((await srv('registro_decidir_wa',{p_codigo:intruso.codigo,p_tel:'573000000003',p_si:true})).motivo==='Ese cargo ya lo tiene otra persona','no puede quedar un segundo capitán en la misma mesa');
await srv('registro_decidir_wa',{p_codigo:intruso.codigo,p_tel:'573000000003',p_si:false});
const avS=await srv('registro_avisos',{p_codigo:rc.codigo});
check(avS[0]?.telefono==='573111111106'&&avS[0].links[0]?.para==='capitan_comite','al aprobar, el capitán de mesa recibe su link para los comités',avS);
check(rc.rol==='capitan_mesa'&&rc.mesa==='Mesa local · Dosquebradas','capitán de la mesa local de Pereira',rc);
const pe=await q(`select data from docs where col='personas' and mesa_id='dosquebradas'`);
check(pe.length===1&&pe[0].data.rol==='Capitán'&&pe[0].data.telefono==='+573111111106','queda como persona de la mesa con su WhatsApp (el asistente la reconoce)',pe);
const cc=await srv('registro_confirmar',{p_codigo:rc.codigo,p_tel:'573111111106'});
check(cc.links.length===1&&cc.links[0].para==='capitan_comite','el capitán de mesa recibe el link para sus capitanes de comité',cc);
check((await q(`select data->>'telefono' t from docs where col='personas' and mesa_id='dosquebradas'`))[0].t==='+573111111106','el número que confirma por WhatsApp queda como su número');
const cc2=await srv('registro_confirmar',{p_codigo:rc.codigo,p_tel:'573111111106'});
check(cc2.ok&&cc2.ya===true,'confirmar dos veces no rompe nada (vuelve a dar links)',cc2);
check((await srv('registro_confirmar',{p_codigo:'ZZZZZZ',p_tel:'1'})).ok===false,'un código inventado no confirma nada');

const rl=await aplicar(cc.links[0].token,nu(7),{p_comite:'Logística'});
check(rl.rol==='capitan_comite'&&rl.comite==='Logística','capitán de comité de Logística',rl);
const cl=await srv('registro_confirmar',{p_codigo:rl.codigo,p_tel:'573000000007'});
check(cl.links[0]?.para==='delegado'&&cl.links[0].comite==='Logística','el capitán de comité recibe el link de delegados de su comité',cl);
const vd=await rpc(null,'invitacion_ver',{p_token:cl.links[0].token});
check(vd.comite==='Logística'&&!vd.pide_comite,'el link de delegado ya trae el comité',vd);
const rd=await aplicar(cl.links[0].token,nu(8));
check(rd.rol==='delegado'&&rd.comite==='Logística','delegado de Logística',rd);
check((await rpc(nu(7),'invitacion_crear',{p_rol:'delegado',p_mesa:'dosquebradas',p_comite:'Logística'})).token,'el capitán de comité invita delegados de su comité');
check((await rpc(nu(7),'invitacion_crear',{p_rol:'delegado',p_mesa:'dosquebradas',p_comite:'Finanzas'})).fallo,'pero no de otro comité');
check((await rpc(nu(8),'invitacion_crear',{p_rol:'delegado',p_mesa:'dosquebradas',p_comite:'Logística'})).fallo,'un delegado no invita');

// ---- Una cuenta, dos roles ----
const otra=await rpc(ADM,'invitacion_crear',{p_rol:'capitan_comite',p_mesa:'dosquebradas'});
await aplicar(otra.token,nu(5),{p_comite:'Protocolo'});
const roles5=await q(`select rol from mesas_miembros where user_id='${nu(5)}' order by rol`);
check(roles5.map(r=>r.rol).join()==='capitan_apoyo,capitan_comite','la misma cuenta suma el rol de capitán de comité al de apoyo',roles5);

// ---- Opciones de la página «Invitar» ----
const op=await rpc(nu(6),'invitar_opciones',{});
check(op.mesas.some(m=>m.id==='dosquebradas')&&!op.admin,'el capitán de mesa ve su mesa en «Invitar»',op);
const opA=await rpc(ADM,'invitar_opciones',{});
check(opA.admin&&opA.mesas.length>=5,'la administración ve todas las mesas',opA.mesas?.length);

// ---- Piloto: quien confirma entra a la lista de números ----
await db.exec(`insert into ajustes(clave,valor,publico) values ('whatsapp','{"envio_real":true,"solo_numeros":["573215966681"]}',false) on conflict (clave) do update set valor=excluded.valor`);
const rn=await aplicar(royal.token,nu(9));
await srv('registro_confirmar',{p_codigo:rn.codigo,p_tel:'573209999999'});
check((await q(`select valor->'solo_numeros' s from ajustes where clave='whatsapp'`))[0].s.includes('573209999999'),'el número confirmado entra a la lista del piloto');

// ---- Diamante de Zona: mira su zona y solo entrega el cargo (0037) ----
{
  await db.exec(`insert into auth.users(id,email) values ('${nu(13)}','p13@ejemplo.co'),('${nu(14)}','p14@ejemplo.co')`);
  check((await rpc(nu(3),'invitacion_crear',{p_rol:'lider_zona',p_mesa:'zona-eje-cafetero'})).fallo,'el capitán de Platinos y Diamantes no nombra al Diamante de Zona');
  const l1=await rpc(ADM,'invitacion_crear',{p_rol:'lider_zona',p_mesa:'zona-eje-cafetero'});
  const r1=await aplicar(l1.token,nu(13));await srv('registro_confirmar',{p_codigo:r1.codigo,p_tel:'573000000013'});await rpc(ADM,'registro_decidir',{p_codigo:r1.codigo,p_si:true});
  const ve=await rpc(nu(13),null,{},`select count(*)::int n from docs where col='mesas'`);
  const suyas=(await q(`select count(*)::int n from docs where col='mesas' and (id='zona-eje-cafetero' or data->>'zona'='zona-eje-cafetero')`))[0].n;
  check(ve[0].n===suyas,'el Diamante de Zona ve su zona y nada más',[ve,suyas]);
  const edz=await rpc(nu(13),null,{},`update docs set data=data where col='mesas' returning id`);
  check(edz.length===0,'pero no edita nada',edz);
  check((await rpc(nu(13),'invitacion_crear',{p_rol:'capitan_mesa',p_mesa:'manizales'})).fallo&&(await rpc(nu(13),'invitacion_crear',{p_rol:'capitan_zona',p_mesa:'zona-eje-cafetero'})).fallo,'ni nombra otros capitanes');
  const l2=await rpc(nu(13),'invitacion_crear',{p_rol:'lider_zona',p_mesa:'zona-eje-cafetero'});
  const r2=await aplicar(l2.token,nu(14));const c2=await srv('registro_confirmar',{p_codigo:r2.codigo,p_tel:'573000000014'});
  check(c2.aprobadores[0]?.telefono==='573000000013','al entregar el cargo, se le pregunta al Diamante de Zona actual',c2);
  check((await q(`select user_id u from mesas_miembros where rol='lider_zona'`))[0].u===nu(13),'mientras no apruebe, sigue él');
  await srv('registro_decidir_wa',{p_codigo:r2.codigo,p_tel:'573000000013',p_si:true});
  check((await q(`select user_id u from mesas_miembros where rol='lider_zona'`)).map(x=>x.u).join()===nu(14),'al aprobar, entra el nuevo y sale el anterior');
  check((await rpc(nu(13),null,{},`select count(*)::int n from docs where col='mesas'`))[0].n===0,'y el anterior deja de ver la zona');
}

// ---- La administración conserva sus permisos (0036) ----
{
  const deAdmin=await rpc(ADM,'invitacion_crear',{p_rol:'capitan_comite',p_mesa:'medellin'});
  const cta=await aplicar(deAdmin.token,ADM,{p_telefono:'3000000099',p_comite:'Finanzas'});
  check(cta.codigo&&(await rpc(ADM,'mi_acceso',{})).admin===true,'un administrador se registra en un comité con su cuenta y sigue siendo administrador',cta);
  await srv('registro_confirmar',{p_codigo:cta.codigo,p_tel:'573000000099'});
  const pa2=await srv('asistente_perfil',{p_tel:'573000000099'});
  check(pa2?.user_id===ADM&&pa2.admin===true&&pa2.roles.some(r=>r.comite==='Finanzas'),'por WhatsApp conserva la administración y suma el cargo',pa2);
  const usos=async()=>(await q(`select sum(usos)::int n from invitaciones`))[0].n;const antes=await usos();
  const dup=await aplicar(deAdmin.token,nu(10),{p_telefono:'300 000 0099',p_comite:'Oradores'});
  check(/cuenta de administración/.test(dup.fallo||''),'el número de un administrador no se registra con una segunda cuenta',dup);
  check(await usos()===antes&&!(await q(`select 1 from mesas_miembros where user_id='${nu(10)}'`)).length,'y ese intento no gasta el link ni deja un cargo');
  await db.exec(`insert into registros(codigo,user_id,rol,telefono,nombre,confirmado) values ('VIEJO1','${nu(10)}','royal','573000000088','Otra cuenta',now()); update admins set telefono='573000000088' where user_id='${ADM}'`);
  const pa3=await srv('asistente_perfil',{p_tel:'573000000088'});
  check(pa3?.user_id===ADM&&pa3.admin===true,'si ya había una segunda cuenta con ese número, el asistente reconoce la de administración',pa3);
}

// ---- Seguridad: el navegador no aplica registros ni lee invitaciones ----
check((await rpc(null,'registro_aplicar',{p_token:royal.token,p_user:nu(10),p_nombre:'X',p_telefono:'3000000000'})).fallo,'sin el servidor no se puede aplicar un registro');
check((await rpc(nu(6),null,{},`select count(*) from invitaciones`)).fallo,'nadie lee la tabla de invitaciones desde el navegador');
check((await rpc(nu(6),'registro_confirmar',{p_codigo:rc.codigo,p_tel:'1'})).fallo,'confirmar solo lo hace el asistente (servidor)');

// ---- Edge Function «registro» (lógica, con Auth simulado) ----
{
  const cuentas=new Map([['ya@ejemplo.co',{id:nu(11),clave:'clave-vieja-1'}]]);let borrados=[],creados=[];
  const deps=(x={})=>({ver:t=>rpc(null,'invitacion_ver',{p_token:t}),usuarioPorCorreo:async c=>cuentas.get(c)?.id||null,
    claveValida:async(c,k)=>cuentas.get(c)?.clave===k,crearUsuario:async(c,k,m)=>{const id=nu(12);creados.push([c,m]);return id},
    borrarUsuario:async id=>{borrados.push(id)},aplicar:a=>srv('registro_aplicar',a).then(r=>{if(r.fallo)throw new Error(r.fallo);return r}),numeroAsistente:async()=>'573225878309',...x});
  const inv=await rpc(ADM,'invitacion_crear',{p_rol:'capitan_comite',p_mesa:'medellin'});
  const PNG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const EDI='Diamante Royal desde 2019, más de 10 años en Gano Excel.';
  const base={token:inv.token,nombre:'Ana',apellido:'Ruiz',telefono:'300 555 1212',correo:'Nueva@Ejemplo.co',clave:'una-clave-8',comite:'Finanzas',foto:PNG,edificacion:EDI};
  check((await registrar({...base,comite:''},deps())).status===400,'sin comité no registra');
  check((await registrar({...base,clave:'corta'},deps())).status===400,'contraseña corta: error claro');
  check((await registrar({...base,token:'xx'},deps())).body.error?.includes('no existe'),'link inventado: error claro');
  const r1=await registrar(base,deps());
  check(r1.status===200&&r1.body.wa==='https://wa.me/573225878309?text=CONFIRMAR%20'+r1.body.codigo&&creados[0][0]==='nueva@ejemplo.co','cuenta nueva: crea el usuario y devuelve el botón de WhatsApp con el código',r1);
  const r2=await registrar({...base,correo:'ya@ejemplo.co',clave:'otra-clave-99'},deps());
  check(r2.status===409&&r2.body.existe,'correo con cuenta y contraseña equivocada: pide la contraseña de esa cuenta',r2);
  const r3=await registrar({...base,correo:'ya@ejemplo.co',clave:'clave-vieja-1',comite:'Oradores'},deps());
  check(r3.status===200&&r3.body.cuenta_nueva===false,'correo con cuenta y su contraseña: le suma el rol',r3);
  const inv2=await rpc(ADM,'invitacion_crear',{p_rol:'capitan_mesa',p_mesa:'medellin'});
  await registrar({...base,token:inv2.token,correo:'x1@ejemplo.co'},deps());
  borrados=[];const r4=await registrar({...base,token:inv2.token,correo:'x2@ejemplo.co'},deps({ver:async()=>({ok:true}),aplicar:async()=>{throw new Error('Este link ya se usó.')}}));
  check(r4.status===400&&borrados.length===1,'si la invitación falla al aplicar, se borra la cuenta recién creada',r4);
  // Diamante Royal: foto para flyers y edificación
  const baseR={token:royal.token,nombre:'Rosa',apellido:'Díaz',telefono:'300 555 3434',correo:'rosa@ejemplo.co',clave:'una-clave-8'};
  check((await registrar({...baseR,edificacion:EDI},deps())).body.error?.includes('foto'),'Royal sin foto: pide la foto');
  check((await registrar({...baseR,foto:'data:text/html;base64,PGI+',edificacion:EDI},deps())).body.error?.includes('foto'),'Royal con un archivo que no es imagen: lo rechaza');
  check((await registrar({...baseR,foto:PNG,edificacion:'corta'},deps())).body.error?.includes('edificación'),'Royal sin edificación: la pide');
  let perfil=null;
  const rR=await registrar({...baseR,foto:PNG,edificacion:EDI},deps({guardarPerfil:async(c,p)=>{perfil={c,...p};await db.exec(`update registros set foto='https://x/royales/${c}.png', edificacion='${p.edificacion}' where codigo='${c}'`)}}));
  check(rR.status===200&&rR.body.foto_ok===true&&perfil?.mime==='image/png'&&perfil.bytes.length>0&&perfil.edificacion===EDI,'Royal con foto y edificación: se registra y guarda las dos',rR);
  const rl=await rpc(ADM,'royales_lista',{});
  check(Array.isArray(rl)&&rl.some(r=>r.nombre==='Rosa Díaz'&&r.foto&&r.edificacion===EDI),'la administración ve la lista de Royal con foto y edificación',rl);
  check((await rpc(nu(3),'royales_lista',{})).fallo,'un capitán no ve la lista de Royal');
  const rF=await registrar({...baseR,correo:'rosa2@ejemplo.co',foto:PNG,edificacion:EDI},deps({guardarPerfil:async()=>{throw new Error('storage caído')}}));
  check(rF.status===200&&rF.body.foto_ok===false,'si la foto no se guarda, el registro sigue y lo avisa',rF);
  check((await registrar({...base,correo:'sinfoto@ejemplo.co',foto:undefined},deps())).body.error?.includes('foto'),'al capitán de comité también se le pide la foto');
  check((await registrar({...base,correo:'confoto@ejemplo.co',foto:PNG,edificacion:EDI},deps())).status===200,'con foto y edificación el capitán de comité se registra');
  const invDel=await rpc(ADM,'invitacion_crear',{p_rol:'delegado',p_mesa:'medellin',p_comite:'Finanzas'});
  check((await registrar({...base,token:invDel.token,correo:'deleg@ejemplo.co',comite:undefined},deps())).status===200,'al delegado no se le piden foto ni edificación');
  check(ciudadesDe('Pereira, pereira; Manizales\nArmenia').join()==='Pereira,Manizales,Armenia','las ciudades se separan y no se repiten');
  const ms=mensajesConfirmado({nombre:'Juan Pérez',rol:'capitan_zona',rol_nombre:'Capitán de zona',mesa:'Platinos y Diamantes · Eje Cafetero',links:[{para:'capitan_apoyo',token:'A1'},{para:'capitan_mesa',ciudad:'Pereira',token:'B2'}]},'https://app.leadershipamericas.com/');
  const t=ms[0];
  check(ms.length===4&&/Juan/.test(t)&&!t.includes('/r/'),'la bienvenida va sin links: cada link va en su propio mensaje',ms);
  check(/PARA EL GRUPO/.test(ms[1])&&ms[1].includes('/r/A1')&&!ms[1].includes('/r/B2'),'el mensaje del grupo trae solo el link de apoyo',ms[1]);
  check(/SOLO PARA EL CAPITÁN DE LA MESA DE PEREIRA/.test(ms[3])&&/No lo compartas en grupos/.test(ms[3])&&ms[3].includes('/r/B2')&&!ms[3].includes('/r/A1'),'el del capitán de Pereira va aparte y dice que es personal',ms[3]);
  check(/No los compartas en grupos/.test(ms[2])&&/a cada uno por interno/.test(ms[2])&&!ms[2].includes('/r/'),'antes de los links personales va el aviso: a cada uno por interno',ms[2]);
  check(ciudadesDe(['Medellin. Bello. Rionegro','St. Louis','Lima, Cusco']).join()==='Medellin,Bello,Rionegro,St. Louis,Lima,Cusco','varias ciudades en una casilla también se separan',ciudadesDe(['Medellin. Bello. Rionegro','St. Louis','Lima, Cusco']));
  const sol={nombre:'Ana Ruiz',rol:'capitan_mesa',mesa:'Mesa local · Pereira',ciudad:'Pereira',telefono:'573001112233',aprobadores:[{nombre:'Juan Pérez'}]};
  check(/Juan tiene que decir que sí/.test(textoPendiente(sol))&&/Ana Ruiz/.test(textoSolicitud(sol))&&/mesa de Pereira/.test(textoSolicitud(sol))&&/sigue sirviendo/.test(textoDecidido({...sol,ok:true,si:false})),'los textos de la solicitud dicen quién, para qué y qué sigue');
  check(t.includes('CIUDAD Manizales'),'el mensaje del capitán de zona explica cómo agregar ciudades',t);
  const tcs=mensajesCiudad({ok:true,ciudad:'La Virginia',token:'C3'},'https://app.leadershipamericas.com/');
  const tc=tcs[1];check(tcs.length===2&&/LA VIRGINIA/.test(tc)&&tc.includes('https://app.leadershipamericas.com/r/C3'),'la respuesta a CIUDAD trae el link del capitán de la mesa nueva',tc);
  check(/ya tiene capitán/.test(mensajesCiudad({ok:true,ya_tiene:true,ciudad:'Pereira'},'x')[0]),'si la mesa ya tiene capitán, lo dice');
}

// ---- Estadísticas (0034): solo conteos, solo la administración ----
{
  await srv('bot_accion',{p_tel:'+57 300 000 0001',p_herramienta:'crear_link_invitacion',p_ok:true});
  await srv('bot_accion',{p_tel:'+57 300 000 0001',p_herramienta:'avisar_equipo',p_ok:true});
  await db.exec(`insert into wa_entrantes(wamid,de,tipo,contenido,recibido,procesado,nota) values ('wamid.R1','573000000001','texto','{}',now(),now(),'ia'),('wamid.R2','573000000002','texto','{}',now(),now(),'ok · 1 salientes'),('wamid.PRUEBA1','573000000003','texto','{}',now(),now(),'ia')`);
  const e=await rpc(ADM,'estadisticas',{p_dias:30});
  check(e&&e.bot.recibidos===2&&e.bot.ia===1&&e.bot.menu===1&&e.bot.personas===2,'la administración ve cuántos escribieron y quién respondió (sin contar las pruebas)',e&&e.bot);
  check(e.asistente.acciones.crear_link_invitacion.veces===1&&e.asistente.a_una_persona===1,'y lo que hizo el asistente, con los casos pasados a una persona',e.asistente);
  check(Array.isArray(e.por_dia)&&e.por_dia.length===30&&e.plataforma.registros&&Array.isArray(e.boleteria),'trae el uso por día, la plataforma y la boletería',Object.keys(e));
  check(!JSON.stringify(e).includes('573000000001'),'no trae números de teléfono');
  const r=await rpc(nu(1),'estadisticas',{p_dias:30});
  check(/administración/.test(r?.fallo||''),'alguien que no es de la administración no las ve',r);
  const t=(await q(`select quien from bot_acciones limit 1`))[0].quien;
  check(/^[0-9a-f]{64}$/.test(t),'del número solo queda una huella (no el número)',t);
}

console.log(`\nRESUMEN registro: ${ok} PASS · ${mal} FAIL`);process.exit(mal?1:0);
