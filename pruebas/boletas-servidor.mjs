// Sirve public/ y responde /rest/v1/rpc con la base embebida, para probar boletas.html de punta a punta. Lo usan las pruebas; no es producción.
import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';import {crearBase,U} from './boletas-base.mjs';
const pub=path.join(path.dirname(fileURLToPath(import.meta.url)),'..','public');
export async function servir(){
 const {db,rpc}=await crearBase();
 const s=http.createServer(async(q,r)=>{const u=new URL(q.url,'http://x');if(u.pathname==='/boletas'){r.setHeader('Content-Type','text/html');return r.end(fs.readFileSync(path.join(pub,'boletas.html'),'utf8'))}if(/^\/boletas-\w+\.jpg$/.test(u.pathname)){r.setHeader('Content-Type','image/jpeg');return r.end(fs.readFileSync(path.join(pub,u.pathname)))}r.statusCode=404;r.end()});
 await new Promise(o=>s.listen(0,o));return {db,rpc,U,url:`http://localhost:${s.address().port}/boletas`,cerrar:()=>s.close()};
}
