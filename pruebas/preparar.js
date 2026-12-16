// Prepara la copia de prueba: fuente/<src>.html con el gancho window.__ev (solo para pruebas).
const fs=require('fs'),path=require('path');
const RAIZ=path.join(__dirname,'..');const SAL=path.join(__dirname,'.salida');
module.exports=(src='src27',nombre='t.html')=>{fs.mkdirSync(SAL,{recursive:true});
 const s=fs.readFileSync(path.join(RAIZ,'fuente',src+'.html'),'utf8').replace(/^(genDemo\(\);.*mix\(\);render\(\);)$/m,'$1window.__ev=s=>eval(s);');
 if(!s.includes('window.__ev'))throw new Error('No se encontró el punto de arranque en '+src);
 const f=path.join(SAL,nombre);fs.writeFileSync(f,s);return 'file://'+f};
module.exports.SAL=SAL;
// Reloj fijo: las pruebas corren como si fueran las 04:40 UTC (11:40 p. m. en Bogotá del día anterior)
// para que el horario de silencio y el tope diario de WhatsApp no bloqueen la simulación.
module.exports.offset=()=>{const n=new Date();const t=new Date(Date.UTC(n.getUTCFullYear(),n.getUTCMonth(),n.getUTCDate(),4,40));return t-n};
