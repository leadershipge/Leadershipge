// Editor de videos del orador: toma los pendientes de la cola, los edita y los devuelve. Lo corre .github/workflows/video-orador.yml.
//   node video/trabajador.mjs --hay   → solo mira si hay trabajo (no toma nada): escribe hay=si|no en GITHUB_OUTPUT
//   node video/trabajador.mjs         → edita hasta 4 videos
// Variables: VIDEO_COLA_URL, VIDEO_SECRETO, VIDEO_MODELO. El repositorio es público: aquí NUNCA se imprime nada de las personas.
import { appendFileSync, createWriteStream, mkdtempSync, openAsBlob, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const { VIDEO_COLA_URL: COLA, VIDEO_SECRETO: SEC } = process.env;
const cola = async b => {
  const r = await fetch(COLA, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-video-secreto': SEC }, body: JSON.stringify(b) });
  if (!r.ok && r.status !== 409) throw new Error('cola ' + r.status);
  return r.json();
};
const bajar = async (url, a) => { const r = await fetch(url); if (!r.ok) throw new Error('bajar ' + r.status); await pipeline(Readable.fromWeb(r.body), createWriteStream(a)); return a; };

if (!COLA || !SEC) { console.log('Sin configurar: faltan VIDEO_COLA_URL y VIDEO_SECRETO.'); if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'hay=no\n'); process.exit(0); }
if (process.argv.includes('--hay')) {
  const { hay } = await cola({ accion: 'hay' });
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `hay=${hay ? 'si' : 'no'}\n`);
  console.log(hay ? 'Hay videos por editar.' : 'No hay videos por editar.'); process.exit(0);
}
const { editar } = await import('./editar.mjs');
let malos = 0;
for (let n = 1; n <= 4; n++) {
  const { trabajo: t } = await cola({ accion: 'tomar' });
  if (!t) { console.log(n === 1 ? 'No había videos.' : 'Cola vacía.'); break; }
  const dir = mkdtempSync(join(tmpdir(), 'video-'));
  try {
    const p = { ...t.pedido, video: await bajar(t.pedido.video, join(dir, 'crudo.mp4')) };
    const r = await editar(p, join(dir, 'sal'));
    const up = await fetch(t.subir, { method: 'PUT', headers: { 'Content-Type': 'video/mp4', 'x-upsert': 'true' }, body: await openAsBlob(join(dir, 'sal', 'video.mp4')) });
    if (!up.ok) throw new Error('subir ' + up.status);
    const { ok } = await cola({ accion: 'entregar', id: t.id, version: t.version, resultado: r });
    console.log(`Video ${n}: ${ok ? 'editado y entregado' : 'llegó uno más nuevo, este se descarta'}.`);
  } catch (e) {
    const motivo = /^(sin_audio|sin_voz|sin_video)$/.test(e?.message) ? e.message : 'edicion';
    console.log(`Video ${n}: no se pudo (${motivo}${/^(bajar|subir|cola) \d+$|^video_final/.test(e?.message) ? ', ' + e.message : ''}).`);
    await cola({ accion: 'fallo', id: t.id, version: t.version, motivo }).catch(() => { });
    if (motivo === 'edicion') { malos++; break; }   // que lo reintente la siguiente vuelta, no de inmediato
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
process.exit(malos ? 1 : 0);
