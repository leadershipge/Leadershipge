// utilidades del simulador de WhatsApp para las pruebas
module.exports=(T)=>{const {p,ev,W}=T;
 const J=async s=>{const r=await ev('JSON.stringify('+s+')');return r===undefined?null:JSON.parse(r)};
 const abrir=async tel=>{await p.evaluate(h=>{location.hash=h},'wa/'+String(tel).replace(/\D/g,''));await W(350)};
 const ultimos=async(n=3)=>J(`(()=>{const r=decodeURIComponent(location.hash.slice(1));const Q=WA27.q27(r.slice(3));return S.mensajes.filter(m=>m.conv===Q.conv&&m.estado!=='programado').sort((a,b)=>(a.enviado||a.cuando)<(b.enviado||b.cuando)?-1:1).slice(-${n}).map(m=>({dir:m.dir,t:m.texto,cod:m.codigo,i:m.i27?{tipo:m.i27.tipo,bts:(m.i27.bts||[]).map(b=>b.t),filas:(m.i27.secs||[]).flatMap(s=>s.filas.map(f=>f.t))}:null,old:(m.botones||[]).map(b=>b.t)}))})()`);
 const bot=async()=>{const L=await ultimos(6);const o=L.filter(m=>m.dir==='out');return o.map(m=>m.t).join(' ¶ ')};
 const escribir=async t=>{await p.fill('#w27In',t);await p.press('#w27In','Enter');await W(500)};
 const boton=async lbl=>{const ok=await p.evaluate(l=>{const b=[...document.querySelectorAll('#w27Body [data-a=w27Btn]:not([disabled]),#w27Body [data-a=w27Old]:not([disabled])')].filter(x=>x.textContent.trim()===l||x.textContent.trim().startsWith(l)).pop();if(!b)return false;b.scrollIntoView({block:'center'});return true},lbl);
  if(!ok)return false;const loc=p.locator('#w27Body [data-a=w27Btn]:not([disabled]),#w27Body [data-a=w27Old]:not([disabled])').filter({hasText:lbl}).last();await loc.click({timeout:3000});await W(600);return true};
 const fila=async lbl=>{const ok=await p.evaluate(()=>{const b=[...document.querySelectorAll('#w27Body [data-a=w27Lista]:not([disabled])')].pop();if(!b)return false;b.click();return true});if(!ok)return false;await W(300);
  const r=p.locator('.w27sheet [data-a=w27Fila]').filter({hasText:lbl}).first();if(!(await r.count()))return false;await r.click({timeout:3000});await W(600);return true};
 const filas=async()=>{await p.evaluate(()=>{const b=[...document.querySelectorAll('#w27Body [data-a=w27Lista]:not([disabled])')].pop();if(b)b.click()});await W(250);const t=await p.$$eval('.w27sheet [data-a=w27Fila] b',x=>x.map(e=>e.textContent));await p.evaluate(()=>document.querySelector('.w27sheet .w27x')?.click());await W(150);return t};
 const foto=async()=>{await p.click('[data-a=w27Clip]');await W(200);await p.click('[data-a=w27Adj][data-id=foto]');await W(700)};
 return {J,abrir,ultimos,bot,escribir,boton,fila,filas,foto}};
