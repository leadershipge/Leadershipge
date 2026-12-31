// El director: con lo que dijo el orador (palabras y tiempos) y dónde está su cabeza, decide qué palabra se vuelve grande, cuándo y dónde.
// Todo es puro (entran datos, salen datos) para poder probarlo en pruebas/video-orador.mjs.
import { plano } from './montaje.mjs';

// Ancho de las letras (milésimas del tamaño), para que las palabras grandes llenen el cuadro sin salirse
const ANCHO = {
  bebas: { A: 401, B: 404, C: 383, D: 406, E: 363, F: 344, G: 391, H: 420, I: 192, J: 265, K: 414, L: 344, M: 538, N: 427, O: 400, P: 386, Q: 400, R: 403, S: 372, T: 364, U: 402, V: 382, W: 557, X: 406, Y: 394, Z: 362, ' ': 160 },
  mont: { A: 732, B: 757, C: 713, D: 826, E: 670, F: 635, G: 772, H: 812, I: 310, J: 513, K: 719, L: 594, M: 955, N: 812, O: 840, P: 722, Q: 840, R: 727, S: 621, T: 587, U: 791, V: 712, W: 1126, X: 673, Y: 647, Z: 657, ' ': 269 } };
const sinTilde = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
export const ancho = (s, f = 'bebas') => [...sinTilde(s)].reduce((a, c) => a + (ANCHO[f][c] ?? (f === 'bebas' ? 400 : 650)), 0) / 1000;
const TILDE = /[ÁÉÍÓÚÑÜ]/;

export const VACIAS = new Set('a al ante aquella aquello asi como con cual cuando de del desde donde el ella ellos en entonces es ese esa eso esta estas este esto estos estoy fue ha hay he la las le les lo los mas me mi mis muy ni no nos o para pero por porque pues que quien se sea ser si siempre sin sobre solo solamente son soy su sus tambien te tu tus un una uno unos va vamos van voy y ya yo'.split(' '));
// Palabras que valen por sí solas en pantalla grande. No hay ninguna de plata ganada ni de salud curada: eso no se resalta nunca.
const FUERZA = { patrimonio: 9, libertad: 9, liderazgo: 9, lider: 6, lideres: 7, negocio: 7, bienestar: 9, finanzas: 9, oportunidad: 8, equipo: 7, equipos: 6, vision: 8, futuro: 8, proposito: 8, energia: 7, habitos: 7, salud: 6, decisiones: 7, decision: 7, comunidad: 7, familia: 7, crecer: 6, crecimiento: 7, aprender: 5, empezar: 5, cambio: 6, inspiracion: 7, conexion: 7, estrategia: 6, ahorro: 7, deudas: 6, presupuesto: 6, activos: 6, emprender: 7, mentalidad: 8, metas: 7, suenos: 7, historias: 6, preguntas: 6, cafe: 6, productos: 5, educacion: 7, claridad: 6, orden: 5, invitado: 5, invitados: 5, principios: 6 };
const NUNCA = /^(gana|ganas|ganar|ganancia|ganancias|dinero|plata|millones|rico|ricos|riqueza|ingresos?|cura|curar|curan|sana|sanar|gratis)$/;
const DIAS = /^(lunes|martes|miercoles|jueves|viernes|sabado|domingo|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|buenos|buenas|saludo|saludos|quiero|invitarte|invitarlos)$/;
const NUM = 'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve treinta'.split(' ');
const cierra = t => /[.!?…:;]$/.test(t), pausa = t => /[.,!?…:;]$/.test(t);
const limpio = t => t.replace(/[^\p{L}\p{N}$%-]/gu, '');

// «hablaremos de activos, ingresos pasivos y residuales.» → tres renglones numerados
export function enumeracion(P) {
  for (let i = 0; i < P.length; i++) {
    if (!/,$/.test(P[i].t)) continue;
    let a = i; while (a > 0 && i - a < 2 && !pausa(P[a - 1].t) && !VACIAS.has(plano(P[a - 1].t))) a--;
    const L = [[a, i]]; let k = i + 1;
    while (k < P.length && L.length < 4) {
      let s = k, fin = -1; if (/^(y|e|o)$/.test(plano(P[s].t))) s++;
      for (let q = s; q < Math.min(P.length, s + 4); q++) if (pausa(P[q].t)) { fin = q; break; }
      if (fin < 0) break;
      const w = P.slice(s, fin + 1).map(x => plano(x.t)); if (w.filter(x => !VACIAS.has(x)).length > 3 || !w.some(x => x.length > 3 && !VACIAS.has(x)) || w.some(x => /^\d+$/.test(x)) || w.length > 3) break;
      L.push([s, fin]); k = fin + 1; if (cierra(P[fin].t)) break;
    }
    if (L.length >= 3 && P[L[0][0]] && !L.some(([x, y]) => P.slice(x, y + 1).some(p => NUNCA.test(plano(p.t)) && y === x)))
      return { tipo: 'lista', i: P[L[0][0]].i - .05, f: P[L.at(-1)[1]].f + .9, w: [L[0][0], L.at(-1)[1]], filas: L.map(([x, y]) => { const s = P.slice(x, y + 1).filter((p, n) => n || !/^(el|la|los|las|un|una|de)$/.test(plano(p.t))).map(p => limpio(p.t)).join(' '); return { t: s[0].toUpperCase() + s.slice(1), i: P[x].i }; }) };
  }
  return null;
}

const buscarF = (P, frase) => { const F = plano(frase).split(' ').filter(Boolean); for (let i = 0; F.length && i + F.length <= P.length; i++) if (F.every((x, k) => plano(P[i + k].t) === x)) return i; return -1; };
// Momentos grandes del video, sin que se pisen
export function momentos(P, dur, p, cortes = []) {
  const M = [], libre = (a, b, h = .3) => a >= 0 && b <= dur && !M.some(m => m.tipo !== 'nombre' && m.tipo !== 'lista' && a < m.f + h && b > m.i - h);
  const hueco = (desde, hasta, d) => { for (let t = desde; t + d <= hasta; t += .2) if (libre(t, t + d)) return t; return -1; };
  const lis = enumeracion(P); if (lis) M.push(lis);
  // Nombre: cuando se presenta; si no lo dice, al comienzo
  const nom = plano(p.orador).split(' ')[0]; let k = P.findIndex((x, j) => x.i < dur * .6 && plano(x.t) === nom && /^(soy|es|llamo|habla|saluda)$/.test(plano(P[j - 1]?.t || ''))); if (k < 0) k = P.findIndex(x => x.i < dur * .4 && plano(x.t) === nom);
  let ni = k >= 0 ? Math.max(.1, P[k].i - .15) : .6; if (lis && ni < lis.f && ni + 2.6 > lis.i) ni = lis.f + .2;
  if (p.orador && ni + 2 < dur) M.push({ tipo: 'nombre', i: ni, f: Math.min(ni + 2.8, dur - .2) });
  // Evento y fecha: cuando los dice; si no, en el primer hueco
  let j = -1; for (const n of p.nombres || []) { j = buscarF(P, n); if (j >= 0) break; }
  if (j < 0) j = P.findIndex(x => /^(encuentro|evento|academia|seminario|clase|masterclass|taller|experiencia|coffee)$/.test(plano(x.t)));
  if (j >= 0 && libre(P[j].i, P[j].i + 1.6)) M.push({ tipo: 'titulo', i: P[j].i - .05, f: Math.min(P[j].i + 2.5, dur - .1), w: [j, j] });
  const dia = p.fecha?.dia, mes = plano(p.fecha?.mes || '');
  let q = P.findIndex((x, n) => { const w = plano(x.t); return dia && (w === dia || w === NUM[+dia]) && P.slice(n + 1, n + 4).some(y => plano(y.t) === mes); }); if (q < 0) q = P.findIndex(x => dia && plano(x.t) === dia); if (q < 0 && mes) q = P.findIndex(x => plano(x.t) === mes);
  if (q >= 0 && P[q].i > .05) { const i = P[q].i - .05; for (const m of M) if (m.tipo === 'titulo' && m.i < i && m.f > i - .3 && i - m.i > 1.3) m.f = i - .3; if (libre(i, i + 1.5)) { const sig = M.filter(m => m.tipo === 'titulo' && m.i > i).map(m => m.i - .3); M.push({ tipo: 'fecha', i, f: Math.min(i + 2.6, dur - .1, ...sig), w: [q, q] }); } }
  if (!M.some(m => m.tipo === 'titulo')) { const t = hueco(Math.min(3, dur * .2), dur - .3, 2.2); if (t >= 0) M.push({ tipo: 'titulo', i: t, f: t + 2.2 }); }
  if (dia && !M.some(m => m.tipo === 'fecha')) { const t = hueco(dur * .55, dur - .2, 2.2); if (t >= 0) M.push({ tipo: 'fecha', i: t, f: t + 2.2 }); }
  // Palabras con fuerza: con lo que venía diciendo encima, en letra pequeña
  const pide = new Set((p.destacar || []).flatMap(d => plano(d).split(' ')).filter(x => x.length > 4 && !VACIAS.has(x)));
  const C = P.map((x, n) => { const w = plano(x.t); if (NUNCA.test(w) || (p.educacion && /^(negocio|oportunidad|equipos?|lider(es)?|liderazgo|emprender)$/.test(w))) return null; const v = /^20\d\d$/.test(w) ? 10 : FUERZA[w] || (pide.has(w) ? 5 : 0); return v && { n, w, v }; }).filter(Boolean);
  if (!C.some(c => P[c.n].i < 3.2)) { const g = P.map((x, n) => ({ n, w: plano(x.t), i: x.i })).filter(x => x.i < 3.2 && x.w.length > 5 && !VACIAS.has(x.w) && !NUNCA.test(x.w) && !DIAS.test(x.w) && !plano(p.orador).split(' ').includes(x.w)).sort((a, b) => b.w.length - a.w.length)[0]; if (g) C.push({ n: g.n, w: g.w, v: 4 }); }
  C.forEach(c => { if (P[c.n].i < 3.2) c.v += 6; });
  let cupo = Math.max(2, Math.round(dur / 5.5));
  for (const c of C.sort((a, b) => b.v - a.v || a.n - b.n)) {
    if (!cupo || M.some(m => m.x === c.w && Math.abs(m.g - P[c.n].i) < 9)) continue;   // la misma palabra puede volver, pero no seguida
    if (lis && c.n >= lis.w[0] && c.n <= lis.w[1]) continue;
    let a = c.n; const letras = () => P.slice(a, c.n).map(x => limpio(x.t)).join(' ').length;
    while (a > 0 && c.n - a < 6 && !pausa(P[a - 1].t) && P[a].i - P[a - 1].f < .45 && letras() + P[a - 1].t.length < 27) a--;
    while (a < c.n && VACIAS.has(plano(P[a].t)) && !/^(para|sin)$/.test(plano(P[a].t))) a++;
    // si la frase quedó cortada a la mitad («clara para construir»), empieza en la siguiente parte entera
    if (a > 0 && !pausa(P[a - 1].t) && !VACIAS.has(plano(P[a - 1].t))) { let b = a + 1; while (b < c.n && !(VACIAS.has(plano(P[b - 1].t)) && !VACIAS.has(plano(P[b].t)))) b++; if (b < c.n) a = b; }
    if (a < c.n && P.slice(a, c.n).every(x => VACIAS.has(plano(x.t)))) a = c.n;
    const i = Math.max(0, P[a].i - .05), g = Math.max(.05, P[c.n].i - .06); let f = Math.min(g + 2.1, dur - .1);
    const sig = M.filter(m => /titulo|fecha|palabra/.test(m.tipo) && m.i > g).map(m => m.i - .3); f = Math.min(f, ...sig);
    const antes = M.find(m => m.tipo === 'palabra' && m.i < i && m.f > i - .3); if (f - g >= 1.05 && antes && i - .3 - antes.g >= .85 && !M.some(m => m !== antes && /titulo|fecha|palabra/.test(m.tipo) && i < m.f + .28 && f > m.i - .28)) antes.f = i - .3;   // la anterior le da paso si ya se alcanzó a leer
    if (f - g < 1.05 || !libre(i, f, .28)) continue;
    M.push({ tipo: 'palabra', x: c.w, i, f, g, grande: limpio(P[c.n].t).toUpperCase(), sobre: P.slice(a, c.n).map(x => ({ t: limpio(x.t).toUpperCase(), i: x.i })), w: [a, c.n] }); cupo--;
  }
  // no queda colgada de la toma siguiente: si hay un corte cerca del final, sale con él
  for (const m of M) if (/titulo|fecha|palabra/.test(m.tipo)) { const c = cortes.find(c => c > (m.g ?? m.i) + .75 && c < m.f); if (c) m.f = c; }
  return M.sort((a, b) => a.i - b.i).map(m => ({ ...m, i: +m.i.toFixed(3), f: +m.f.toFixed(3) }));
}

// Cámara: en cada corte cambia el plano. Si grabó de corrido, se acerca al empezar una frase. Mientras hay palabra grande no salta.
export function camara(P, cortes, dur, M) {
  const grande = t => M.some(m => /titulo|fecha|palabra/.test(m.tipo) && t > m.i - .1 && t < m.f + .05), S = [0];
  const F = P.filter((x, k) => k && cierra(P[k - 1].t)).map(x => +(x.i - .06).toFixed(3));
  for (const t of [...cortes.slice(1), ...F].sort((a, b) => a - b)) if (t - S.at(-1) > 2.4 && t < dur - 1.2 && !grande(t)) S.push(t);
  const real = cortes.slice(1).filter(t => !S.some(s => Math.abs(s - t) < .05));
  const T = [...S.map(t => ({ t, c: 1 })), ...real.map(t => ({ t, c: 0 }))].sort((a, b) => a.t - b.t);
  let n = -1; const hay = (a, b) => M.some(m => /titulo|fecha|palabra/.test(m.tipo) && m.i < b && m.f > a);
  return T.map((x, k) => { const f = T[k + 1]?.t ?? dur; n++; const cerca = n % 2 === 1; const z = hay(x.t, f) ? (cerca ? 1.045 : 1) : cerca ? 1.12 : 1.02; return { i: x.t, f, z0: z, z1: +(z + Math.min(.035, .007 * (f - x.t))).toFixed(4) }; });
}
export const EJE = 730;
const sube = (y, z) => EJE + (y - EJE) * z;

// Dónde y de qué tamaño va cada momento. Detrás de la cabeza si hay aire arriba; si el plano es muy cerrado, en el pecho y sin tapar la cara.
export function ubicar(M, med, cam, p) {
  const alto = 140;
  const L = M.map(m => {
    if (!/titulo|fecha|palabra/.test(m.tipo)) return m;
    const D = med.filter(d => d.t >= m.i - .2 && d.t <= m.f + .2), con = D.filter(d => d.top != null);
    const z = Math.max(...cam.filter(c => c.i < m.f && c.f > m.i).map(c => c.z1), 1);
    const top = con.length ? Math.min(...con.map(d => sube(d.top, z))) : 900, luz = D.length ? D.reduce((a, d) => a + d.luz, 0) / D.length : 60, vari = D.length ? D.reduce((a, d) => a + d.var, 0) / D.length : 60;
    const claro = luz > 138 && vari < 62;
    const medida = tope => {
      if (m.tipo === 'palabra') { const fs = Math.min(990 / ancho(m.grande), 440), s = m.sobre.length ? 26 + 34 + (TILDE.test(m.grande) ? fs * .17 : 0) : TILDE.test(m.grande) ? fs * .17 : 0; return { fs, h: s + fs * .7, tapa: .2 * fs * .7 }; }
      if (m.tipo === 'fecha') { const fs = 400; return { fs, h: fs * .7 + 48 + 28, tapa: -34 }; }
      const a = p.titular?.a || '', b = p.titular?.b || '', fs = Math.min(860 / ancho(a), 370), fb = b ? Math.min(820 / (ancho(b, 'mont') + b.length * .02), 128) : 0; return { fs, fb, h: 26 + 34 + (TILDE.test(a) ? fs * .17 : 0) + fs * .7 + (b ? 34 + fb * .7 : 0), tapa: b ? .22 * fb * .7 : .16 * fs * .7 };
    };
    let q = medida(), k = 1; const cabe = () => top + q.tapa * k - q.h * k >= alto;
    while (!cabe() && k > .5) k -= .04;
    if (cabe() && !(m.tipo === 'palabra' && q.fs * k < 190)) { let y = top + q.tapa * k - q.h * k; const aire = y - 430; if (aire > 0) y -= Math.min(aire * .6, 260); return { ...m, modo: 'atras', y: Math.round(y), k: +k.toFixed(2), fs: Math.round(q.fs * k), fb: q.fb && Math.round(q.fb * k), claro, toca: y + q.h * k > top - 6 }; }
    if (m.tipo === 'palabra') return null;                 // en un plano cerrado taparía media pantalla: queda solo en el subtítulo
    k = Math.min(1, 270 / q.h); return { ...m, modo: 'pecho', y: Math.round(1610 - q.h * k), k: +k.toFixed(2), fs: Math.round(q.fs * k), fb: q.fb && Math.round(q.fb * k), claro: false, toca: false };
  }).filter(Boolean);
  // el nombre y lo que va en el pecho comparten sitio: se turnan
  for (const n of L.filter(m => m.tipo === 'nombre')) for (const m of L.filter(m => m.modo === 'pecho')) if (n.i < m.f && n.f > m.i) { if (m.i - n.i > 1.4) n.f = m.i - .1; else { n.i = m.f + .1; n.f = n.i + 2.4; } }
  return L;
}
// Altura de los subtítulos: en el pecho, nunca sobre la boca
export function alturaSub(med, cam) {
  const Q = med.filter(d => d.top != null).map(d => { const z = cam.find(c => d.t >= c.i && d.t < c.f)?.z1 || 1; return sube(d.top + d.ancho * 1.5, z); }).sort((a, b) => a - b);
  const barba = Q.length ? Q[Math.floor(Q.length * .9)] : 1100; return Math.round(Math.min(1590, Math.max(1470, barba + 90)));
}
