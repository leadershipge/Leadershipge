// Base de prueba para la boletería: Postgres embebido (PGlite) con todas las migraciones y usuarios inventados.
import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';import {PGlite} from '@electric-sql/pglite';import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
const u=n=>'00000000-0000-0000-0000-0000000000'+n;
export const U={royal:u('0b'),capCali:u('0c'),logCali:u('0e'),capPer:u('0f'),nadie:u('10')};
export const SUPA=`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
 create schema auth; create table auth.users(id uuid primary key, email text, phone text, raw_user_meta_data jsonb, banned_until timestamptz);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
 grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
 create schema storage; create table storage.buckets(id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
 create table storage.objects(bucket_id text references storage.buckets(id), name text, owner uuid, primary key(bucket_id, name));
 alter table storage.objects enable row level security; grant usage on schema storage to anon, authenticated;
 grant select, insert, update, delete on storage.objects to authenticated; grant select on storage.objects to anon; create publication supabase_realtime;`;
const dir=path.join(path.dirname(fileURLToPath(import.meta.url)),'..','supabase','migrations');
export const migraciones=()=>fs.readdirSync(dir).filter(f=>f.endsWith('.sql')).sort().map(f=>fs.readFileSync(path.join(dir,f),'utf8'));
export const USUARIOS=`insert into auth.users(id) values ${Object.values(U).map(x=>`('${x}')`).join(',')};
 insert into mesas_miembros(mesa_id,user_id,rol,comite) values ('central','${U.royal}','royal',null),('cali','${U.capCali}','capitan_mesa',null),('cali','${U.logCali}','delegado','Logística'),('pereira','${U.capPer}','capitan_mesa',null);`;
export async function crearBase(){
 const db=new PGlite({extensions:{pgcrypto}});await db.exec(SUPA);for(const m of migraciones())await db.exec(m);await db.exec(USUARIOS);
 let cola=Promise.resolve();
 // Llama una función como lo haría el navegador: con el rol anónimo o el de un usuario
 // El WhatsApp y la autorización del comprador solo se escriben donde se prueban
 const CONTACTO=['bol_pedir','bol_reclamar','bol_crear_cuenta'];
 const rpc=(uid,fn,args,sql)=>cola=cola.then(async()=>{if(CONTACTO.includes(fn)&&!('p_celular' in args))args={...args,p_celular:'3001234567',p_autoriza:true};await db.exec('begin');try{
   await db.exec(`set local role ${uid?'authenticated':'anon'}; select set_config('request.jwt.claim.sub','${uid||''}',true)`);
   const k=Object.keys(args||{});const r=await db.query(sql||`select public.${fn}(${k.map((x,i)=>`${x} => $${i+1}`).join(',')}) as r`,k.map(x=>args[x]!==null&&typeof args[x]==='object'?JSON.stringify(args[x]):args[x]));
   await db.exec('commit');return sql?r.rows:r.rows[0].r}catch(e){await db.exec('rollback');return {fallo:e.message}}});
 return {db,rpc};
}
