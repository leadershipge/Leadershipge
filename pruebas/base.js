// Prueba de la base en un Postgres real embebido (PGlite), sin Docker ni Supabase.
// Imita lo que Supabase trae de fábrica: roles anon/authenticated, auth.users, auth.uid(), storage y la publicación de Realtime.
const fs=require('fs'),path=require('path');const {PGlite}=require('@electric-sql/pglite');const {pgcrypto}=require('@electric-sql/pglite/contrib/pgcrypto');
const R=[];const check=(c,m,d)=>{R.push(!!c);console.log((c?'PASS ':'FAIL ')+m+(!c&&d!=null?'  :: '+String(d).slice(0,300):''))};
const U={admin:'00000000-0000-0000-0000-00000000000a',royal:'00000000-0000-0000-0000-00000000000b',capCali:'00000000-0000-0000-0000-00000000000c',
 oraCali:'00000000-0000-0000-0000-00000000000d',logCali:'00000000-0000-0000-0000-00000000000e',capPer:'00000000-0000-0000-0000-00000000000f',nadie:'00000000-0000-0000-0000-000000000010'};
(async()=>{const db=new PGlite({extensions:{pgcrypto}});
await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
 create schema auth; create table auth.users(id uuid primary key, email text, phone text, raw_user_meta_data jsonb, banned_until timestamptz);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
 grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
 create schema storage;
 create table storage.buckets(id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
 create table storage.objects(bucket_id text references storage.buckets(id), name text, owner uuid, primary key(bucket_id, name));
 alter table storage.objects enable row level security;
 grant usage on schema storage to anon, authenticated;
 grant select, insert, update, delete on storage.objects to authenticated;
 grant select on storage.objects to anon;
 create publication supabase_realtime;`);
const dir=path.join(__dirname,'..','supabase','migrations');
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.sql')).sort()){try{await db.exec(fs.readFileSync(path.join(dir,f),'utf8'));check(true,'Migración '+f+' aplica')}catch(e){check(false,'Migración '+f+' aplica',e.message);process.exit(1)}}
// Datos de prueba (como superusuario, igual que la carga inicial)
await db.exec(`insert into auth.users(id) values ${Object.values(U).map(u=>`('${u}')`).join(',')};
 insert into admins values ('${U.admin}');
 insert into mesas_miembros(mesa_id,user_id,rol,comite) values ('central','${U.royal}','royal',null),('cali','${U.capCali}','capitan_mesa',null),
  ('cali','${U.oraCali}','capitan_comite','Oradores'),('cali','${U.logCali}','delegado','Logística'),('pereira','${U.capPer}','capitan_mesa',null);
 insert into docs(col,id,mesa_id,data) values ('eventos','ec','cali','{"nombre":"Academia Cali"}'),('eventos','ep','pereira','{"nombre":"Open Pereira"}'),
  ('calificaciones','qc','cali','{"nota":5}'),('calificaciones','qp','pereira','{"nota":4}'),('oradores','o1',null,'{"nombre":"Orador"}');`);
// Ejecuta como un usuario (o anónimo) dentro de una transacción que se deshace
const como=async(u,sql,params)=>{await db.exec('begin');try{await db.exec(u?`set local role authenticated; select set_config('request.jwt.claim.sub','${u}',true)`:`set local role anon; select set_config('request.jwt.claim.sub','',true)`);
 const r=await db.query(sql,params);return r.rows}catch(e){return {error:e.message}}finally{await db.exec('rollback')}};
const ids=r=>Array.isArray(r)?r.map(x=>x.id).sort().join(','):'ERROR '+r.error;

console.log('\n### Seguridad por mesa (lo de antes sigue igual)');
check(ids(await como(U.logCali,`select id from docs where col='eventos'`))==='ec','Delegado de Cali solo ve Cali');
check(ids(await como(U.logCali,`select id from docs where col='calificaciones'`))==='','Delegado de Logística no ve calificaciones');
check(ids(await como(U.oraCali,`select id from docs where col='calificaciones'`))==='qc','Comité de Oradores de Cali ve las de Cali');
check(ids(await como(U.capPer,`select id from docs where col='calificaciones'`))==='qp','Capitán de Pereira ve las de Pereira y no las de Cali');
check(ids(await como(U.royal,`select id from docs where col='eventos'`))==='ec,ep','ROYAL ve todas las mesas');
check(ids(await como(U.admin,`select id from docs where col in ('eventos','calificaciones')`))==='ec,ep,qc,qp','Admin ve todo, como ROYAL');
check(ids(await como(U.nadie,`select id from docs where col='eventos'`))==='','Usuario sin mesa no ve eventos');
check((await como(null,`select id from docs`)).error,'Anónimo no puede leer docs');
check(ids(await como(U.nadie,`select id from docs where col='oradores'`))==='','Usuario sin mesa (p. ej. creado fuera del admin) no ve el banco de oradores');
check(ids(await como(U.logCali,`select id from docs where col='oradores'`))==='o1','Miembro de cualquier mesa sí ve el banco de oradores');
const ins=(u,col,id,mesa)=>como(u,`insert into docs(col,id,mesa_id,data) values($1,$2,$3,'{}') returning id`,[col,id,mesa]);
check(!(await ins(U.logCali,'eventos','x','cali')).error,'Miembro de Cali crea en Cali');
check((await ins(U.logCali,'eventos','x','pereira')).error,'Miembro de Cali no puede crear en Pereira');

console.log('\n### Banco de oradores con permisos configurables');
check(!(await ins(U.capCali,'oradores','o2',null)).error,'Capitán de mesa puede agregar oradores (permiso por defecto)');
check(!(await ins(U.oraCali,'oradores','o2',null)).error,'Comité de Oradores puede agregar oradores');
check((await ins(U.logCali,'oradores','o2',null)).error,'Delegado de Logística no puede (no está en la lista)');
check(!(await como(U.capCali,`update docs set data='{"nombre":"Editado"}' where col='oradores' and id='o1' returning id`)).error&&ids(await como(U.capCali,`update docs set data='{"a":1}' where col='oradores' and id='o1' returning id`))==='o1','Capitán de mesa edita un orador');
check(ids(await como(U.capCali,`delete from docs where col='oradores' and id='o1' returning id`))==='','Capitán de mesa no borra oradores (solo ROYAL por defecto)');
check(ids(await como(U.royal,`delete from docs where col='oradores' and id='o1' returning id`))==='','ROYAL es de solo lectura: no borra oradores');
check(ids(await como(U.admin,`delete from docs where col='oradores' and id='o1' returning id`))==='o1','La administración borra oradores');
check(!!(await ins(U.capCali,'eventos','g1',null)).error,'Nadie salvo la administración crea otros datos globales');
// Cambiar el permiso desde el admin
check(!(await como(U.admin,`update ajustes set valor=jsonb_set(valor,'{oradores_crear}','["royal","capitan_mesa","comite:Oradores","delegado"]') where clave='permisos' returning clave`)).error,'Admin cambia el permiso');
await db.exec(`update ajustes set valor=jsonb_set(valor,'{oradores_crear}','["royal","capitan_mesa","comite:Oradores","delegado"]') where clave='permisos'`);
check(!(await ins(U.logCali,'oradores','o3',null)).error,'Con el permiso nuevo, el delegado ya puede agregar oradores');
await db.exec(`update ajustes set valor=jsonb_set(valor,'{calificaciones_ver}','["royal"]') where clave='permisos'`);
check(ids(await como(U.capPer,`select id from docs where col='calificaciones'`))==='','Si solo ROYAL ve calificaciones, el capitán deja de verlas');
await db.exec(`update ajustes set valor=jsonb_set(valor,'{calificaciones_ver}','["royal","capitan_mesa","comite:Oradores"]') where clave='permisos'`);

console.log('\n### Ajustes');
check((await como(U.capCali,`update ajustes set valor='{}' where clave='entrada' returning clave`)).length===0,'Un capitán no puede cambiar ajustes');
check(ids(await como(null,`select clave as id from ajustes`))==='entrada,publico','Anónimo lee solo los ajustes públicos (entrada y páginas públicas)');
check(ids(await como(U.logCali,`select clave as id from ajustes`))==='entrada,permisos,publico','Con sesión se leen los ajustes (menos el de WhatsApp)');
check(ids(await como(U.admin,`select clave as id from ajustes`))==='entrada,permisos,publico,whatsapp','La administración también lee ajustes.whatsapp (celulares del piloto)');
check((await como(U.admin,`select valor from ajustes where clave='whatsapp'`))[0]?.valor?.envio_real===false,'WhatsApp real arranca apagado');

console.log('\n### WhatsApp real (tablas del servidor)');
await db.exec(`insert into wa_entrantes(wamid,de,tipo) values('w1','573001112233','texto'); insert into wa_envios(msg_id,para) values('m1','573001112233'); insert into wa_sesiones(conv) values('p1')`);
check((await como(U.capCali,`select wamid from wa_entrantes`)).length===0&&(await como(U.royal,`select msg_id from wa_envios`)).length===0,'Capitán y ROYAL no leen los mensajes de WhatsApp de nadie');
check((await como(U.admin,`select msg_id from wa_envios`)).length===1&&(await como(U.admin,`select wamid from wa_entrantes`)).length===1,'La administración ve entrantes y envíos (para revisar entregas)');
check((await como(U.admin,`select conv from wa_sesiones`)).error||(await como(U.admin,`select conv from wa_sesiones`)).length===0,'Las sesiones del asistente no se leen desde el navegador');
check((await como(U.admin,`insert into wa_envios(msg_id,para) values('m2','57300') returning msg_id`)).error,'Nadie escribe en esas tablas desde el navegador (solo el servidor)');
check((await como(null,`select wamid from wa_entrantes`)).error||(await como(null,`select wamid from wa_entrantes`)).length===0,'Anónimo no ve nada');
check((await db.query(`select file_size_limit, 'application/pdf'=any(allowed_mime_types) pdf from storage.buckets where id='mesa'`)).rows[0]?.pdf===true,'El bucket mesa recibe documentos (diapositivas, PDF) hasta 50 MB');
check((await como(U.capCali,`insert into admins values ('${U.capCali}') returning user_id`)).error,'Un capitán no puede volverse admin');
check((await como(U.capCali,`insert into mesas_miembros(mesa_id,user_id,rol) values ('pereira','${U.capCali}','capitan_mesa') returning rol`)).error,'Un capitán no puede darse acceso a otra mesa');

console.log('\n### Copia pública (cartelera y links de WhatsApp)');
const pub=(u,id,mesa,data)=>como(u,`insert into publicos(col,id,mesa_id,data) values('eventos',$1,$2,$3) returning data`,[id,mesa,data]);
const r1=await pub(U.logCali,'ec','cali',JSON.stringify({nombre:'Academia Cali',fecha:'2027-01-15',presupuesto:{total:5},telefonoCapitan:'300',_publico:true,_venta:true}));
check(!r1.error&&r1[0].data.nombre==='Academia Cali','Miembro de Cali publica un evento de Cali',r1.error);
check(!r1.error&&!('presupuesto' in r1[0].data)&&!('telefonoCapitan' in r1[0].data),'El servidor quita lo que no es público (presupuesto, teléfonos)',JSON.stringify(r1[0]&&r1[0].data));
check((await pub(U.logCali,'ep','pereira','{}')).error,'Miembro de Cali no puede publicar por Pereira');
await db.exec(`insert into publicos(col,id,mesa_id,data) values ('eventos','ec','cali','{"nombre":"Academia Cali","_publico":true,"_venta":true}')`);
check(ids(await como(null,`select id from publicos`))==='ec','Anónimo ve la copia pública (desde el link de WhatsApp)');
await db.exec(`update ajustes set valor='{"cartelera":false,"pagina_evento":false,"encuesta":false,"registro_orador":false,"asistente_publico":false}' where clave='publico'`);
check(ids(await como(null,`select id from publicos`))==='','Si el admin apaga las páginas públicas, no se ve nada');
await db.exec(`update ajustes set valor='{"cartelera":true,"pagina_evento":true,"encuesta":true,"registro_orador":true,"asistente_publico":true}' where clave='publico'`);

console.log('\n### Lo que puede enviar un visitante sin sesión');
const env=(col,id,data)=>como(null,`select publico_enviar($1,$2,$3)`,[col,id,JSON.stringify(data)]);
check(!(await env('encuestas','en1',{eventoId:'ec',nota:5})).error,'Encuesta de un evento publicado');
await db.exec(`select publico_enviar('encuestas','en1','{"eventoId":"ec","nota":5}')`);
check((await db.query(`select mesa_id,data->>'origen' o from docs where col='encuestas' and id='en1'`)).rows[0]?.mesa_id==='cali','La encuesta queda en la mesa del evento');
check((await env('encuestas','en2',{eventoId:'ep'})).error,'Encuesta de un evento no publicado: rechazada');
check(!(await env('oradores','or9',{nombre:'Nuevo orador'})).error,'Registro de orador por link');
await db.exec(`select publico_enviar('oradores','or9','{"nombre":"Nuevo"}')`);
check((await db.query(`select data->>'pendiente' p from docs where col='oradores' and id='or9'`)).rows[0]?.p==='true','El orador registrado por link queda pendiente de revisión');
await db.exec(`select publico_enviar('oradores','ec','{"hack":1}')`).catch(()=>{});
check((await db.query(`select data->>'nombre' n from docs where col='eventos' and id='ec'`)).rows[0]?.n==='Academia Cali','No puede pisar un documento existente');
check((await env('eventos','zz',{})).error,'No puede escribir eventos ni otras colecciones');
check((await env('encuestas','x'.repeat(200),{eventoId:'ec'})).error,'Rechaza ids gigantes');
await db.exec(`update ajustes set valor=jsonb_set(valor,'{registro_orador}','false') where clave='publico'`);
check((await env('oradores','or10',{nombre:'x'})).error,'Con el registro apagado en el admin, se rechaza');

console.log('\n### La llave de servicio (función admin-usuarios)');
const srv=async sql=>{await db.exec('begin');try{await db.exec('set local role service_role');return (await db.query(sql)).rows}catch(e){return {error:e.message}}finally{await db.exec('rollback')}};
const s1=await srv(`insert into admins values ('${U.nadie}') returning user_id`);check(!s1.error,'Puede crear administradores',s1.error);
const s2=await srv(`insert into mesas_miembros(mesa_id,user_id,rol) values ('cali','${U.nadie}','delegado') returning rol`);check(!s2.error,'Puede dar mesas y roles',s2.error);
const s3=await srv(`select count(*) from mesas_miembros`);check(!s3.error,'Puede listar miembros',s3.error);
const s4=await srv(`insert into wa_entrantes(wamid,de,tipo) values('ws1','573001112233','texto') on conflict (wamid) do nothing returning wamid`);check(!s4.error&&s4.length===1,'wa-webhook guarda lo que llega (wa_entrantes)',s4.error);
const s5=await srv(`update wa_entrantes set procesado=now(), nota='ok' where wamid='w1' returning wamid`);check(!s5.error,'wa-webhook marca lo atendido',s5.error);
const s6=await srv(`insert into wa_envios(msg_id,para) values('ms1','573001112233') returning msg_id`);const s7=await srv(`update wa_envios set estado='enviado' where msg_id='m1' returning msg_id`);check(!s6.error&&!s7.error,'El servidor registra y actualiza envíos (wa_envios)',s6.error||s7.error);
const s8=await srv(`insert into wa_sesiones(conv,ses) values('ps1','{}') on conflict (conv) do update set ses=excluded.ses returning conv`);const s9=await srv(`select ses from wa_sesiones where conv='p1'`);check(!s8.error&&!s9.error,'El servidor guarda y lee las sesiones del asistente',s8.error||s9.error);

console.log('\n### «Olvidé mi contraseña» por WhatsApp: buscar la cuenta por el número');
await db.exec(`update auth.users set email='cap@x.co', raw_user_meta_data='{"nombre":"Capi Cali","telefono":"+57 300 111 2233"}' where id='${U.capCali}';
 update auth.users set email='ora@x.co' where id='${U.oraCali}'; update mesas_miembros set persona_id='po' where user_id='${U.oraCali}';
 insert into docs(col,id,mesa_id,data) values ('personas','po','cali','{"nombre":"Ora","telefono":"3004445566"}');
 update auth.users set email='per@x.co', phone='573007778899', banned_until=now()+interval '1 day' where id='${U.capPer}';`);
const t1=await srv(`select * from usuario_por_telefono('573001112233')`);check(!t1.error&&t1.length===1&&t1[0].email==='cap@x.co'&&t1[0].nombre==='Capi Cali','Encuentra la cuenta por el teléfono guardado en la cuenta',JSON.stringify(t1));
const t2=await srv(`select * from usuario_por_telefono('+57 300 444 5566')`);check(!t2.error&&t2.length===1&&t2[0].email==='ora@x.co','Encuentra la cuenta por el teléfono de su persona en la mesa',JSON.stringify(t2));
const t3=await srv(`select * from usuario_por_telefono('573007778899')`);check(!t3.error&&t3.length===0,'Una cuenta suspendida no recibe link',JSON.stringify(t3));
const t4=await srv(`select * from usuario_por_telefono('123')`);check(!t4.error&&t4.length===0,'Un número incompleto no encuentra nada',JSON.stringify(t4));
check((await como(U.capCali,`select * from usuario_por_telefono('573001112233')`)).error&&(await como(null,`select * from usuario_por_telefono('573001112233')`)).error,'Ni usuarios ni anónimos pueden buscar correos por teléfono');

console.log('\n### Con qué entra cada persona');
const acc=async u=>(await como(u,`select mi_acceso() a`))[0]?.a;
const a1=await acc(U.oraCali);check(a1&&a1.admin===false&&a1.miembros.length===1&&a1.miembros[0].comite==='Oradores','Capitán de comité: su mesa, rol y comité',JSON.stringify(a1));
const a2=await acc(U.admin);check(a2&&a2.admin===true,'Admin sabe que es admin');
check((await como(null,`select mi_acceso()`)).error,'Anónimo no puede preguntar accesos');

const ok=R.filter(Boolean).length;console.log(`\nRESUMEN base: ${ok} PASS · ${R.length-ok} FAIL`);process.exit(ok===R.length?0:1)})();
