// Plantillas de WhatsApp para Meta, sacadas del catálogo del portal (CAT27 en fuente/src27.html).
// Uso:
//   node fuente/plantillas-meta.mjs            → resumen (no toca nada)
//   node fuente/plantillas-meta.mjs --md       → reescribe la tabla de docs/whatsapp-produccion.md (sección 4)
//   WA_WABA_ID=... WA_TOKEN=... node fuente/plantillas-meta.mjs --enviar
//                                              → crea en Meta las que falten (las que ya existen no se tocan)
// Antes de --md o --enviar: npm run publicar (para que portal.js tenga el catálogo al día).
import fs from 'node:fs';
import { parseHTML } from 'linkedom';
import { MARCADO, CODIGO } from '../supabase/functions/_compartido/portal.js';
import { crearMotor } from '../supabase/functions/_compartido/motor.ts';
import { GRAPH } from '../supabase/functions/_compartido/meta.ts';

const APP = process.env.LA_APP_URL || 'https://app.leadershipamericas.com/';
const mo = await crearMotor({ parseHTML, marcado: MARCADO, codigo: CODIGO, docs: {}, app: APP });
const CAT = mo.M.WA27.CAT27;

export function aMeta([nombre, , cat, cuerpo, ejemplo, botones, , cabeza], muestra = '') {
  if (cat === 'AUTHENTICATION') return { name: nombre, language: 'es_CO', category: 'AUTHENTICATION', components: [
    { type: 'BODY', add_security_recommendation: true }, { type: 'FOOTER', code_expiration_minutes: 10 },
    { type: 'BUTTONS', buttons: [{ type: 'OTP', otp_type: 'COPY_CODE', text: 'Copiar código' }] }] };
  const comps = cabeza === 'IMAGE' ? [{ type: 'HEADER', format: 'IMAGE', example: { header_handle: [muestra] } }] : [];
  comps.push({ type: 'BODY', text: cuerpo, ...(ejemplo.length ? { example: { body_text: [ejemplo] } } : {}) });
  const bts = botones.map(b => b.startsWith('URL:') ? { type: 'URL', text: b.slice(4), url: APP + '#cartelera' } : { type: 'QUICK_REPLY', text: b.replace(/^QR:/, '') });
  if (bts.length) comps.push({ type: 'BUTTONS', buttons: bts });
  return { name: nombre, language: 'es_CO', category: cat, components: comps };
}

const arg = process.argv[2] || '';
if (arg === '--md') {
  const f = 'docs/whatsapp-produccion.md';
  const s = fs.readFileSync(f, 'utf8');
  const a = s.indexOf('## 4.'), b = s.indexOf('## 5.');
  const cel = x => String(x).replace(/\|/g, '\\|').replace(/\n/g, '<br>');
  const filas = CAT.map(([n, c, cat, cu, ej, bt, cuando, p8]) => `| \`${n}\` | ${c} | ${cat} | ${p8 === 'IMAGE' ? '(imagen arriba)<br>' : ''}${cel(cu)} | ${cel(ej.map((v, i) => `{{${i + 1}}}=${v}`).join(' · '))} | ${cel(bt.join(' · ') || '—')} | ${cel(cuando)} |`);
  const sec = `## 4. Catálogo de plantillas para enviar a Meta (${CAT.length})\n\nGenerado con \`node fuente/plantillas-meta.mjs --md\` desde el catálogo del portal (CAT27). Todas en \`es_CO\`. Hay una plantilla por cada texto que arma el portal: el servidor saca los valores de {{n}} comparando el texto con el cuerpo, así que **el cuerpo aprobado debe quedar idéntico**. La prueba \`pruebas/wa-real.mjs\` (paso 14) falla si un texto del portal deja de cuadrar. \`la_mensaje_nuevo\` es el respaldo para avisos libres: al tocar «Ver mensaje» llega el texto completo. Botones: QR = respuesta rápida, URL = enlace, COPY_CODE = copiar código.\n\nPara crearlas todas en Meta de una vez: \`WA_WABA_ID=... WA_TOKEN=... node fuente/plantillas-meta.mjs --enviar\`.\n\n| Nombre | Código | Categoría | Cuerpo | Ejemplo de variables | Botones | Cuándo sale |\n|---|---|---|---|---|---|---|\n${filas.join('\n')}\n\n`;
  fs.writeFileSync(f, s.slice(0, a) + sec + s.slice(b));
  console.log(f + ': tabla con ' + CAT.length + ' plantillas');
} else if (arg === '--enviar') {
  const waba = process.env.WA_WABA_ID, token = process.env.WA_TOKEN;
  if (!waba || !token) { console.error('Faltan WA_WABA_ID y WA_TOKEN'); process.exit(1); }
  const h = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const ya = new Map();
  for (let url = `${GRAPH}/${waba}/message_templates?fields=name,status,language&limit=200`; url;) {
    const j = await (await fetch(url, { headers: h })).json();
    if (j.error) { console.error('Meta:', j.error.message); process.exit(1); }
    for (const t of j.data || []) if (t.language === 'es_CO') ya.set(t.name, t.status);
    url = j.paging?.next || '';
  }
  // Las plantillas con imagen piden una de muestra: se sube una vez (un fondo del diseño, sin personas)
  let muestra = '';
  const subirMuestra = async () => {
    const img = fs.readFileSync(new URL('../public/flyer/academia.jpg', import.meta.url));
    const app = process.env.WA_APP_ID || (await (await fetch(`${GRAPH}/app`, { headers: h })).json()).id;
    if (!app) throw new Error('falta WA_APP_ID (el id de la app de Meta)');
    const s = await (await fetch(`${GRAPH}/${app}/uploads?file_name=flyer.jpg&file_length=${img.length}&file_type=image/jpeg`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } })).json();
    if (!s.id) throw new Error(s.error?.message || 'Meta no recibió la imagen de muestra');
    const r = await (await fetch(`${GRAPH}/${s.id}`, { method: 'POST', headers: { Authorization: `OAuth ${token}`, file_offset: '0' }, body: img })).json();
    if (!r.h) throw new Error(r.error?.message || 'Meta no recibió la imagen de muestra');
    return r.h;
  };
  let n = 0;
  for (const p of CAT) {
    if (ya.has(p[0])) { console.log(`= ${p[0]} (${ya.get(p[0])})`); continue; }
    if (p[7] === 'IMAGE' && !muestra) try { muestra = await subirMuestra(); } catch (e) { console.log(`✗ ${p[0]}: ${e.message}`); continue; }
    const r = await fetch(`${GRAPH}/${waba}/message_templates`, { method: 'POST', headers: h, body: JSON.stringify(aMeta(p, muestra)) });
    const j = await r.json();
    console.log(r.ok ? `+ ${p[0]} → ${j.status || 'enviada'}` : `✗ ${p[0]}: ${j.error?.error_user_msg || j.error?.message}`);
    if (r.ok) n++;
  }
  console.log(`\n${n} plantillas enviadas a revisión. Meta suele responder en minutos u horas.`);
} else {
  const por = {}; for (const p of CAT) por[p[2]] = (por[p[2]] || 0) + 1;
  console.log(`${CAT.length} plantillas en es_CO:`, por);
  for (const p of CAT) console.log(`  ${p[0].padEnd(32)} ${p[1].padEnd(7)} ${p[5].join(' · ')}`);
}
process.exit(0);
