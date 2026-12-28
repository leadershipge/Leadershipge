// Genera supabase/functions/_compartido/fuentes-flyer.ts con las fuentes del flyer automático en base64
// (Montserrat, licencia SIL Open Font License, del paquete @expo-google-fonts/montserrat).
// Uso: node fuente/fuentes-flyer.js
const fs=require('fs'),path=require('path');
const dir=path.join(__dirname,'..','node_modules','@expo-google-fonts','montserrat');
const b=f=>fs.readFileSync(path.join(dir,f)).toString('base64');
fs.writeFileSync(path.join(__dirname,'..','supabase','functions','_compartido','fuentes-flyer.ts'),
 '// GENERADO por fuente/fuentes-flyer.js. Montserrat (SIL Open Font License 1.1). No editar a mano.\n'+
 'export const FUERTE = '+JSON.stringify(b('Montserrat_800ExtraBold.ttf'))+';\n'+
 'export const MEDIA = '+JSON.stringify(b('Montserrat_500Medium.ttf'))+';\n');
console.log('fuentes-flyer.ts generado');
