// Regenera lo que sale de fuente/src27.html:
//  · public/plataforma.html (lo que publica Vercel) = src27.html con el logo incrustado.
//  · supabase/functions/_compartido/portal.js = el código del portal para el motor del asistente en el servidor
//    (wa-webhook y wa-cron corren el mismo código que el simulador #wa). Sin estilos ni logo: no hacen falta.
// Uso: node fuente/publicar.js   ·   npm run publicar
const fs=require('fs'),path=require('path');
const raiz=path.join(__dirname,'..');
const src=fs.readFileSync(path.join(__dirname,'src27.html'),'utf8');
const logo=fs.readFileSync(path.join(__dirname,'logo.b64'),'utf8').trim();
if(!src.includes('LOGO_B64'))throw new Error('src27.html no tiene LOGO_B64');
fs.writeFileSync(path.join(raiz,'public','plataforma.html'),src.split('LOGO_B64').join(logo));
console.log('public/plataforma.html regenerado');

const i0=src.lastIndexOf('<script>'),i1=src.lastIndexOf('</script>');
if(i0<0||i1<i0)throw new Error('src27.html: no se encontró el script principal');
const codigo=src.slice(i0+8,i1);
const marcado=src.slice(0,i0).replace(/<script[\s\S]*?<\/script>/g,'').replace(/<style[\s\S]*?<\/style>/g,'').replace(/LOGO_B64/g,'')+'</body></html>';
fs.writeFileSync(path.join(raiz,'supabase','functions','_compartido','portal.js'),
 '// GENERADO por fuente/publicar.js desde fuente/src27.html. No editar a mano.\n'+
 'export const MARCADO = '+JSON.stringify(marcado)+';\n'+
 'export const CODIGO = '+JSON.stringify(codigo)+';\n');
console.log('supabase/functions/_compartido/portal.js regenerado');
