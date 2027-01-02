// Editor del flyer en el navegador: segundo orador, tocar, mover, agrandar, textos, foto, deshacer, guardar y volver a aprobar.
// Sirve public/ por HTTP porque el diseño original carga de /flyer/. Datos de ejemplo. Uso: node pruebas/flyer-editor.js
const http=require('http'),fs=require('fs'),path=require('path');const PUB=path.join(__dirname,'..','public');
const TIPO={'.png':'image/png','.jpg':'image/jpeg','.ttf':'font/ttf'};
(async()=>{
 const pag=fs.readFileSync(new URL(require('./preparar.js')('src27','editor.html')),'utf8');
 const srv=http.createServer((q,r)=>{const u=decodeURI(q.url.split('?')[0]);if(u==='/plataforma'){r.setHeader('content-type','text/html; charset=utf-8');return r.end(pag)}
  fs.readFile(path.join(PUB,path.normalize(u)),(e,b)=>{if(e){r.statusCode=404;return r.end()}r.setHeader('content-type',TIPO[path.extname(u)]||'text/plain');r.end(b)})});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const T=await require('./lib.js')({url:`http://127.0.0.1:${srv.address().port}/plataforma`});const {p,ev,W,check,step}=T;await T.desk();
 const foto=await p.evaluate(()=>{const f=(c,r)=>{const k=document.createElement('canvas');k.width=300;k.height=380;const x=k.getContext('2d');x.fillStyle='#f4f4f4';x.fillRect(0,0,300,380);x.fillStyle=r;x.fillRect(50,170,200,210);x.fillStyle=c;x.fillRect(95,40,110,140);return k.toDataURL('image/png')};window.__f=[f('#b98055','#203a70'),f('#8a5a3a','#702030')];return window.__f});
 await ev(`(()=>{const e=S.eventos.find(e=>e.fecha>=today()&&e.tipo==='super-meeting'&&e.orador&&oradorOK(e)&&!(e.flyerOradores||[]).length);window.__id=e.id;(D.oradores.find(o=>o.id===e.oradorId)||oraPorNombre(e.orador)).foto=window.__f[0];
  const o=S.oradores.find(o=>esOradorL(o)&&!flySpeakers(e).some(s=>s.id===o.id));window.__o=o.id;D.oradores.find(x=>x.id===o.id).foto=window.__f[1];mix();S.portal='central';S.tipo='';AFLY.flyIr({dataset:{id:e.id}})})()`);await W(700);
 const E=`S.eventos.find(e=>e.id===window.__id)`;const o=await ev('window.__o');
 step('Segundo orador desde la pestaña del flyer');
 await p.selectOption('#flySpkSel',o);await ev('render()');await W(300);
 check(await p.$eval('#flySpkSel',x=>x.value)===o,'La persona elegida no se pierde si la página se actualiza sola');
 await p.click('[data-a=flySpkAdd]');await W(400);
 check(await ev(`${E}.flyerOradores.join()===window.__o&&flySpeakers(${E}).length===2`),'Queda agregado el segundo orador');
 await p.click('[data-a=flySpkDel]');await W(300);check(await ev(`flySpeakers(${E}).length===1`),'Y se puede quitar');
 await ev(`AFLY.flyAprobar({dataset:{id:window.__id}})`);await W(400);check(await ev(`flyAprobado(${E})`),'Flyer aprobado antes de editar');
 step('Editor');
 await p.click('[data-a=flyEditar]');await W(900);check(await T.has('#fyed canvas')===1&&await ev('FE.zonas.size>8'),'Abre el editor con las piezas del diseño');
 await p.selectOption('#fyed [data-c=mas]',o);await W(500);check(await ev(`flySpeakers(FE.e).length===2&&flySpeakers(${E}).length===1`),'Agrega el segundo orador en la copia, sin tocar todavía el evento');
 const zona=id=>ev(`JSON.stringify(FE.zonas.get('${id}'))`).then(JSON.parse);
 const pt=async(x,y)=>{const b=await (await p.$('#fyed canvas')).boundingBox();return[b.x+x*b.width/1080,b.y+y*b.height/1350]};
 const F='foto:'+o,z0=await zona(F);let [x,y]=await pt((z0[0]+z0[2])/2,z0[1]+60);await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x-30,y+20,{steps:4});await p.mouse.up();await W(300);
 const z1=await zona(F);check(await ev('FE.sel')===F&&z1[0]<z0[0]-20&&z1[1]>z0[1]+15,'La foto se mueve al arrastrarla',[z0,z1]);
 const a=await (await p.$('#fyed .fe-asa')).boundingBox();await p.mouse.move(a.x+12,a.y+12);await p.mouse.down();await p.mouse.move(a.x+50,a.y+50,{steps:4});await p.mouse.up();await W(300);
 const z2=await zona(F);check(z2[2]-z2[0]>(z1[2]-z1[0])*1.05,'La esquina la agranda',[z1,z2]);
 const zt=await zona('tit1');await p.mouse.click(...await pt((zt[0]+zt[2])/2,(zt[1]+zt[3])/2));await p.fill('#fyed [data-c=txt]','NOCHE VIP');await p.click('#fyed [data-f=color]:nth-child(3)');await W(300);
 check(await ev(`flyOps(FE.e).ops.some(o=>o.id==='tit1'&&o.s==='NOCHE VIP'&&o.c==='#C80000')`),'Cambia el texto y el color');
 await p.click('#fyed [data-f=atras]');await p.click('#fyed [data-f=atras]');await W(300);check(await ev(`flyOps(FE.e).ops.some(o=>o.id==='tit1'&&o.s==='MEETING')`),'Deshacer');
 await p.click('#fyed [data-f=adel]');await p.click('#fyed [data-f=adel]');await W(300);check(await ev(`flyOps(FE.e).ops.some(o=>o.id==='tit1'&&o.s==='NOCHE VIP')`),'Rehacer');
 await p.keyboard.press('Escape');await W(150);check(await ev(`FE.sel===''&&!!FE.el`),'Escape suelta la pieza sin cerrar el editor');
 await p.click('#fyed [data-f=nuevo]');await p.fill('#fyed [data-c=nnom]','Eva Invitada');await p.selectOption('#fyed [data-c=nran]','Plata');
 const [ch]=await Promise.all([p.waitForEvent('filechooser'),p.click('#fyed [data-f=nfoto]')]);await ch.setFiles({name:'eva.png',mimeType:'image/png',buffer:Buffer.from(foto[1].split(',')[1],'base64')});await W(500);await p.click('#fyed [data-f=nok]');await W(500);
 check(await ev(`flySpeakers(FE.e).length===3&&flySpeakers(FE.e)[2].foto.startsWith('data:image/')`),'Agrega a alguien que no está en el banco, con su foto');
 await p.click('#fyed [data-f=texto]');await p.fill('#fyed [data-c=txt]','Traje formal');await W(300);check(await ev(`flyOps(FE.e).ops.some(o=>/^mas/.test(o.id)&&o.items[0].s==='Traje formal')`),'Agrega un texto nuevo');
 await ev('render()');await W(200);check(await T.has('#fyed')===1&&await p.$eval('#fyed [data-c=txt]',x=>x.value)==='Traje formal','Si la página se actualiza sola, no se pierde lo que se está editando');
 step('Directriz de diseño en el editor');
 await ev(`(fePaso(),feOv('boleta').p={[feP('boleta')]:{dx:-700,dy:0,k:1}},FE.sel='',fePinta(),fePanel())`);await W(300);check(/borde/.test(await T.txt('#fyed .fe-no')),'Avisa lo que se sale de la directriz',await T.txt('#fyed .fe-no'));
 await p.click('#fyed [data-f=acomoda]');await W(300);check(await ev(`!flyNormas(FE.e).some(x=>x.regla==='margen')&&!FE.e.flyerEd.ov.boleta.p[feP('boleta')]`),'«Acomodar» lo devuelve a su sitio',await ev(`JSON.stringify(flyNormas(FE.e))`));
 await p.click('#fyed [data-f=guardar]');await W(500);check(await T.has('#fyed')===0&&await ev(`!!${E}.flyerEd&&flySpeakers(${E}).length===3`),'Guarda y cierra');
 check(await ev(`!flyAprobado(${E})&&flyPend(${E})`),'Un flyer aprobado que se edita queda para aprobar otra vez');
 await ev(`AFLY.flyAprobar({dataset:{id:window.__id}})`);await W(400);check(await ev(`flyAprobado(${E})`),'Y se aprueba con los cambios');
 step('Celular');
 await T.mobile();await ev(`AFLY.flyEditar({dataset:{id:window.__id}})`);await W(800);
 check(await p.evaluate(()=>{const c=document.querySelector('#fyed canvas').getBoundingClientRect(),g=document.querySelector('#fyed .fe-pan').getBoundingClientRect();return c.width>220&&c.right<=innerWidth&&g.top>=c.bottom-1&&g.bottom<=innerHeight+1&&document.querySelector('#fyed').scrollWidth<=innerWidth}),'En el celular caben el flyer arriba y las opciones abajo');
 await p.click('#fyed [data-f=cero]');await W(300);await p.click('#fyed [data-f=cerrar]');check(await T.has('#fyed')===1,'Cancelar con cambios pide un segundo toque');await p.click('#fyed [data-f=guardar]');await W(400);check(await ev(`${E}.flyerEd===null`),'Se puede volver al flyer automático');
 check(!T.errs.length,'Sin errores en la página',T.errs.join(' | '));
 const ko=T.R.filter(r=>!r.ok&&r.msg).length;console.log(`RESUMEN editor de flyer: ${T.R.length-ko} PASS · ${ko} FAIL`);await T.b.close();srv.close();process.exit(ko?1:0)
})().catch(e=>{console.error(e);process.exit(1)});
