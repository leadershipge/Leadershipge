#!/usr/bin/env node
// Edita el video de un orador: node video/editar.mjs pedido.json carpeta-de-salida
// pedido = { video, titular:{arriba,a,b}, nombres:[], ciudad, lugar, fecha:{dia,mes,sem,horaSola}, apertura, precio, orador, rango, color:{fondo,acento}, cta, nota, glosario:[], destacar:[], cambios:{reemplazos,quitar} }
//   (video: archivo local o https). Deja video.mp4 (menos de 16 MB, para WhatsApp), portada.jpg y resultado.json.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { copyFile, mkdir, readFile, stat, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { alertas, aplicarCambios, corregir, leerSilencios, recolocar, subtitulos, tramos } from './montaje.mjs';
import { CIERRE, componer } from './composicion.mjs';
import { alturaSub, camara, momentos, ubicar } from './direccion.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url)), REPO = path.join(AQUI, '..'), FLY = path.join(REPO, 'public/flyer/');
const correr = promisify(execFile);
const sh = (c, a, o = {}) => correr(c, a, { maxBuffer: 64e6, ...o });
export const MODELO = process.env.VIDEO_MODELO || path.join(AQUI, 'modelo');
const sonda = async f => JSON.parse((await sh('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', f])).stdout);

async function traer(origen, destino) {
  if (/^https:\/\//.test(origen)) { const r = await fetch(origen); if (!r.ok) throw new Error('No se pudo bajar el archivo: ' + r.status); await writeFile(destino, Buffer.from(await r.arrayBuffer())); }
  else await copyFile(origen, destino);
}

export async function editar(p, dir) {
  const d = path.resolve(dir), f = n => path.join(d, 'obra', n);
  await rm(path.join(d, 'obra'), { recursive: true, force: true }); await mkdir(path.join(d, 'obra'), { recursive: true });
  await traer(p.video, f('crudo.mp4'));
  const s = await sonda(f('crudo.mp4')), v = s.streams.find(x => x.codec_type === 'video'), a = s.streams.find(x => x.codec_type === 'audio');
  if (!v) throw new Error('sin_video'); if (!a) throw new Error('sin_audio');
  const giro = Math.abs(+(v.side_data_list || []).find(x => x.rotation != null)?.rotation || 0) % 180 === 90;
  const an = giro ? v.height : v.width, al = giro ? v.width : v.height;
  const notas = []; if (an > al) notas.push('lo grabó acostado: se recortó al centro'); if (Math.min(an, al) < 480) notas.push('llegó con poca calidad de imagen');

  // Voz limpia y pareja; con ella se transcribe y se buscan los silencios
  await sh('ffmpeg', ['-v', 'error', '-y', '-i', f('crudo.mp4'), '-vn', '-af', 'aresample=48000,highpass=f=85,afftdn=nr=12:nf=-42,equalizer=f=280:t=q:w=1:g=-2.5,equalizer=f=3200:t=q:w=1:g=2.5,acompressor=threshold=-22dB:ratio=3:attack=8:release=140,loudnorm=I=-14:TP=-1.5:LRA=9,aresample=48000', '-ac', '1', f('voz.wav')]);
  // se transcribe el audio original: limpiarlo antes hace que oiga palabras en inglés donde no las hay
  await sh('ffmpeg', ['-v', 'error', '-y', '-i', f('crudo.mp4'), '-vn', '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', f('oir.wav')]);
  const [asr, sil] = await Promise.all([
    sh(process.env.PYTHON || 'python3', ['-I', path.join(AQUI, 'transcribir.py'), MODELO, f('oir.wav')]),
    sh('ffmpeg', ['-hide_banner', '-i', f('voz.wav'), '-af', 'silencedetect=noise=-34dB:d=0.25', '-f', 'null', '-'])]);
  const oido = JSON.parse(asr.stdout); if (oido.length < 5) throw new Error('sin_voz');
  const total = +(await sonda(f('voz.wav'))).format.duration;
  const { palabras, noHallado } = aplicarCambios(corregir(oido, [p.orador, ...(p.glosario || [])]), p.cambios);
  const T = tramos(palabras, leerSilencios(sil.stderr), total); if (!T.length) throw new Error('sin_voz');
  const P = recolocar(palabras, T);

  // Montaje: se unen los tramos en un solo archivo (vertical, 30 cuadros por segundo)
  const N = T.length, sel = T.map((t, k) => `[v${k}]trim=${t.i}:${t.f},setpts=PTS-STARTPTS[a${k}];[w${k}]atrim=${t.i}:${t.f},asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st=${Math.max(0, t.f - t.i - .015).toFixed(3)}:d=0.015[b${k}]`).join(';');
  const fc = `[0:v]fps=30,scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,setsar=1,format=yuv420p,eq=contrast=1.05:saturation=1.07,unsharp=5:5:0.35,split=${N}${T.map((_, k) => `[v${k}]`).join('')};[1:a]asplit=${N}${T.map((_, k) => `[w${k}]`).join('')};${sel};${T.map((_, k) => `[a${k}][b${k}]`).join('')}concat=n=${N}:v=1:a=1[v][a]`;
  await sh('ffmpeg', ['-v', 'error', '-y', '-i', f('crudo.mp4'), '-i', f('voz.wav'), '-filter_complex', fc, '-map', '[v]', '-map', '[a]', '-r', '30', '-c:v', 'libx264', '-crf', '15', '-preset', 'veryfast', '-g', '15', '-c:a', 'aac', '-b:a', '192k', f('base.mp4')]);
  const dur = Math.floor(+(await sonda(f('base.mp4'))).streams.find(x => x.codec_type === 'video').duration * 30) / 30;
  let b = 0; const cortes = T.map(t => { const x = b; b += t.f - t.i; return x; }).filter((x, k) => k === 0 || x < dur - .5);

  // El director: qué palabra se vuelve grande, cuándo, y si cabe detrás de la cabeza
  const py = process.env.PYTHON || 'python3', REC = path.join(AQUI, 'recortar.py'), rvm = path.join(MODELO, 'rvm.onnx');
  const { med, tomas } = JSON.parse((await sh(py, ['-I', REC, 'medir', f('base.mp4'), rvm])).stdout);
  for (const t of tomas) if (!cortes.some(c => Math.abs(c - t) < .1)) cortes.push(t); cortes.sort((a, b) => a - b);   // si ya venía con cambios de toma, se respetan
  const M0 = momentos(P, dur, p, cortes), cam = camara(P, cortes, dur, M0), M = ubicar(M0, med, cam, p);
  const G = []; for (const m of M.filter(m => m.modo === 'atras' && m.toca)) { const i = Math.max(0, Math.floor(m.i * 30) / 30), x = Math.min(dur, Math.ceil(m.f * 30) / 30), u = G.at(-1); if (u && i - u.f < .4) u.f = x; else G.push({ i, f: x }); }
  const altoP = 1100, capas = G.map((g, k) => ({ ...g, alto: altoP, src: `persona${k}.webm` }));
  const tareas = capas.map(x => () => sh(py, ['-I', REC, 'recortar', f('base.mp4'), rvm, x.i, x.f, altoP, f(x.src)]));
  await Promise.all([0, 1].map(async () => { for (let t; (t = tareas.shift());) await t(); }));

  const req = createRequire(import.meta.url), hf = path.dirname(req.resolve('hyperframes/package.json'));
  await Promise.all([copyFile(req.resolve('gsap/dist/gsap.min.js'), f('gsap.min.js')), ...[['bebas-400', 'bebas'], ['montserrat-500', 'media'], ['montserrat-700', 'fuerte'], ['montserrat-800', 'extra']].map(([a, b]) => copyFile(FLY + a + '.ttf', f(b + '.ttf')))]);
  const emblema = existsSync(path.join(AQUI, 'emblema.png')); if (emblema) await copyFile(path.join(AQUI, 'emblema.png'), f('emblema.png'));
  const subt = subtitulos(P, p.destacar, 25);
  await writeFile(f('index.html'), componer({ dur, subt, cam, momentos: M, capas, ySub: alturaSub(med, cam), pedido: p, emblema }));
  if (process.env.VIDEO_SOLO_PAGINA) return { M, cam, capas, dur };
  await sh(process.execPath, [path.join(hf, 'bin/hyperframes.mjs'), 'render', path.join(d, 'obra'), '-o', f('alta.mp4'), '-f', '30', '--quality', 'high', '--quiet', '--no-best-effort'], { env: { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1', DO_NOT_TRACK: '1' } });

  // Sonido: un aire suave en cada palabra grande y un toque en cada renglón de la lista, muy por debajo de la voz
  const aire = 'anoisesrc=d=0.55:c=pink:r=48000:a=0.6:s=7,highpass=f=500,lowpass=f=5200,afade=t=in:d=0.2:curve=exp,afade=t=out:st=0.22:d=0.33', toque = 'anoisesrc=d=0.05:c=white:r=48000:a=0.5:s=3,highpass=f=1800,lowpass=f=7000,afade=t=out:d=0.05:curve=exp';
  const E = [...M.filter(m => m.modo || m.tipo === 'nombre').map(m => [aire, (m.g ?? m.i) - .18, m.tipo === 'nombre' ? .1 : .17]), ...M.filter(m => m.tipo === 'lista').flatMap(m => m.filas.map(x => [toque, x.i - .05, .2])), [aire, dur - .3, .2]];
  await sh('ffmpeg', ['-v', 'error', '-y', '-i', f('alta.mp4'), ...E.flatMap(([q]) => ['-f', 'lavfi', '-i', q]), '-filter_complex', E.map(([, t, v], k) => `[${k + 1}:a]volume=${v},adelay=${Math.max(0, Math.round(t * 1000))}:all=1[e${k}]`).join(';') + `;[0:a]${E.map((_, k) => `[e${k}]`).join('')}amix=inputs=${E.length + 1}:duration=first:normalize=0,alimiter=limit=0.89:level=0[a]`, '-map', '[a]', '-ac', '2', '-ar', '48000', '-c:a', 'pcm_s16le', f('sonido.wav')]);

  // WhatsApp: MP4 H.264 + AAC de menos de 16 MB, sin cuadros B (recomendación de Meta para Android)
  const pm = M.find(m => m.tipo === 'titulo') || M.find(m => m.modo), portada = pm ? +((pm.i + pm.f) / 2 + .2).toFixed(2) : 1.6;
  const seg = dur + CIERRE, kb = Math.min(5200, Math.floor(14.2 * 8192 / seg) - 140), fin = path.join(d, 'video.mp4');
  await sh('ffmpeg', ['-v', 'error', '-y', '-i', f('alta.mp4'), '-i', f('sonido.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-profile:v', 'main', '-bf', '0', '-pix_fmt', 'yuv420p', '-preset', 'medium', '-b:v', kb + 'k', '-maxrate', Math.round(kb * 1.25) + 'k', '-bufsize', kb * 2 + 'k', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-movflags', '+faststart', fin]);
  await sh('ffmpeg', ['-v', 'error', '-y', '-ss', String(portada), '-i', fin, '-frames:v', '1', '-q:v', '3', path.join(d, 'portada.jpg')]);
  const z = await sonda(fin), zv = z.streams.find(x => x.codec_type === 'video'), bytes = (await stat(fin)).size;
  if (zv.width !== 1080 || zv.height !== 1920 || Math.abs(+z.format.duration - seg) > .3 || bytes > 16e6 || !z.streams.some(x => x.codec_type === 'audio')) throw new Error('video_final_no_cuadra');
  if (noHallado.length) notas.push('no encontré en el video: ' + noHallado.map(x => '«' + x + '»').join(', '));
  if (dur > 31) notas.push(`dura ${Math.round(dur)} segundos hablando, más de los 30 pedidos`);
  const r = { segundos: +seg.toFixed(1), original: +(+s.format.duration).toFixed(1), quitado: +(+s.format.duration - dur).toFixed(1), cortes: N - 1, bytes, texto: P.map(x => x.t).join(' '), alertas: alertas(P, p), notas };
  await writeFile(path.join(d, 'resultado.json'), JSON.stringify(r, null, 1));
  return r;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [ped, dir] = process.argv.slice(2);
  const t = Date.now(); const r = await editar(JSON.parse(await readFile(ped, 'utf8')), dir); console.log(JSON.stringify(r, null, 1), Math.round((Date.now() - t) / 1000) + ' s');
}
