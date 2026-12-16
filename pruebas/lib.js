const { chromium } = (()=>{try{return require("playwright-core")}catch(e){return require("/opt/node-tools/node_modules/playwright-core/index.js")}})();
const fs=require('fs');
const ign=m=>/LOGO_B64|qrcode|QRCode|ERR_|net::|Failed to load resource|cdn|jsdelivr|unpkg|cdnjs|firebase|gstatic/i.test(m);
module.exports=async(opt={})=>{
 const b=await chromium.launch();
 const c=await b.newContext({viewport:{width:390,height:844},isMobile:false,hasTouch:true,deviceScaleFactor:1,timezoneId:'America/Bogota',locale:'es-CO'});
 // Reloj simulado de la plataforma: Date desplazado por window.__off (ms). No toca la app.
 await c.addInitScript((off0)=>{const RD=Date;let off=off0;window.__setOff=ms=>{off=ms};window.__getOff=()=>off;
  class FD extends RD{constructor(...a){if(a.length)super(...a);else super(RD.now()+off)}static now(){return RD.now()+off}}
  window.Date=FD;},+(process.env.LA_OFF||require('./preparar.js').offset()));
 const p=await c.newPage();const errs=[];
 p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error'&&!ign(m.text()))errs.push('CONSOLE '+m.text())});
 p.on('dialog',d=>d.accept());
 await p.goto(opt.url||require('./preparar.js')());await p.waitForTimeout(900);
 const ev=s=>p.evaluate(s=>window.__ev(s),s);
 const W=ms=>p.waitForTimeout(ms);
 const go=async h=>{await p.evaluate(h=>{location.hash=h},h);await W(300)};
 const act=async(a,id,extra={})=>{await p.evaluate(([a,id,extra])=>{const el=document.createElement('button');el.dataset.a=a;if(id)el.dataset.id=id;Object.assign(el.dataset,extra);document.getElementById('app').appendChild(el);el.click();el.remove()},[a,id,extra]);await W(350)};
 const txt=async(sel='#app')=>((await p.textContent(sel).catch(()=>''))||'').replace(/\s+/g,' ').trim();
 const shot=async(n,full)=>{await p.screenshot({path:require('path').join(require('./preparar.js').SAL,n+'.png'),fullPage:!!full})};
 const mobile=()=>p.setViewportSize({width:390,height:844});const desk=()=>p.setViewportSize({width:1440,height:900});
 // mueve el reloj de la plataforma a un día (YYYY-MM-DD) y hora local
 const setDay=async(ymd,hm='10:00')=>{await p.evaluate(([ymd,hm])=>{const RD=Object.getPrototypeOf(Date);const [y,m,d]=ymd.split('-').map(Number);const [H,M]=hm.split(':').map(Number);const t=new RD(y,m-1,d,H,M).getTime();window.__setOff(t-RD.now())},[ymd,hm]);await ev('try{waSync()}catch(e){};render()');await W(300)};
 const R=[];let cur='';
 const step=n=>{cur=n;console.log('\n### '+n)};
 const check=(cond,msg,det)=>{R.push({step:cur,ok:!!cond,msg,det:det==null?'':String(det).slice(0,300)});console.log((cond?'PASS ':'FAIL ')+msg+(det!=null&&!cond?'  :: '+String(det).slice(0,300):''))};
 const note=(sev,msg)=>{R.push({step:cur,note:sev,msg});console.log('NOTE['+sev+'] '+msg)};
 const click=async(sel,ms=350)=>{try{await p.click(sel,{timeout:2500})}catch(e){console.log('  (clic no visible, se dispara por código: '+sel+')');await p.$eval(sel,el=>el.click())}await W(ms)};
 const has=async sel=>(await p.$$(sel)).length;
 return {b,c,p,ev,go,act,txt,shot,mobile,desk,setDay,step,check,note,click,has,W,errs,R};
};
