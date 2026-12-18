// Regenera public/index.html (lo que publica Vercel) = fuente/src27.html con el logo incrustado.
// Uso: node fuente/publicar.js   ·   npm run publicar
const fs=require('fs'),path=require('path');
const raiz=path.join(__dirname,'..');
const src=fs.readFileSync(path.join(__dirname,'src27.html'),'utf8');
const logo=fs.readFileSync(path.join(__dirname,'logo.b64'),'utf8').trim();
if(!src.includes('LOGO_B64'))throw new Error('src27.html no tiene LOGO_B64');
fs.writeFileSync(path.join(raiz,'public','index.html'),src.split('LOGO_B64').join(logo));
console.log('public/index.html regenerado');
