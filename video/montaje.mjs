// Decisiones de edición, sin tocar archivos: qué se corta, cómo se escriben los subtítulos y qué debe revisar una persona.
// Todo es puro (entra texto y tiempos, salen texto y tiempos) para poder probarlo en pruebas/video-orador.mjs.
export const plano = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ ]/g, '').trim();
const MULETA = new Set(['eh', 'ehh', 'ehm', 'em', 'emm', 'mm', 'mmm', 'uh', 'um', 'ah']);

function distancia(a, b) {
  const m = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) m[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return m[a.length][b.length];
}
const cola = t => (/[.,;:!?…]+$/.exec(t) || [''])[0];

// Nombres propios que el reconocedor oye mal («SuperMetin» → «Super Meeting»): se comparan 1 a 3 palabras seguidas con el glosario
// y de paso las palabras cortas que a veces devuelve en inglés («my nombre es» → «mi nombre es»)
const INGLES = { my: 'mi', for: 'por', that: 'que', and: 'y', the: 'la', of: 'de', with: 'con', who: 'que', where: 'donde', because: 'porque', is: 'es', name: 'nombre', january: 'enero', february: 'febrero', march: 'marzo', april: 'abril', may: 'mayo', june: 'junio', july: 'julio', august: 'agosto', september: 'septiembre', october: 'octubre', november: 'noviembre', december: 'diciembre' };
export function corregir(palabras, glosario = []) {
  palabras = palabras.map(p => { const x = INGLES[plano(p.t)]; return x ? { ...p, t: (/^[A-Z]/.test(p.t) && !/^[A-Z][a-z]+ber$|^(January|February|March|April|May|June|July|August)$/.test(p.t.replace(/\W/g, '')) ? x[0].toUpperCase() + x.slice(1) : x) + cola(p.t) } : p; });
  const G = [...new Set(glosario.map(g => String(g || '').trim()).filter(g => plano(g).length >= 5))];
  const out = [];
  const junto = x => plano(x).replace(/ /g, '');
  for (let i = 0; i < palabras.length;) {
    let mejor = null;
    for (const n of [1, 2, 3]) {
      const g = palabras.slice(i, i + n); if (g.length < n || (n > 1 && g.slice(0, -1).some(p => cola(p.t)))) continue;
      const a = junto(g.map(p => p.t).join('')); if (a.length < 5) continue;
      for (const x of G) {
        const b = junto(x); if (Math.abs(a.length - b.length) > 3 || a[0] !== b[0]) continue;
        const d = distancia(a, b); if (d <= Math.floor(b.length * .28) && (!mejor || d < mejor.d)) mejor = { d, n, x };   // con empate gana el que usa menos palabras
      }
    }
    if (!mejor) { out.push(palabras[i++]); continue; }
    const g = palabras.slice(i, i + mejor.n), W = mejor.x.split(/\s+/), ini = g[0].i, fin = g[g.length - 1].f, c = cola(g[g.length - 1].t);
    W.forEach((t, k) => out.push({ t: t + (k === W.length - 1 ? c : ''), i: ini + (fin - ini) * k / W.length, f: ini + (fin - ini) * (k + 1) / W.length }));
    i += mejor.n;
  }
  return out;
}

// Lo que pidió Comunicaciones: cambiar palabras del subtítulo ({de, a}) y quitar frases del video (texto)
const buscar = (P, frase) => { const F = plano(frase).split(' ').filter(Boolean); if (!F.length) return null; for (let i = 0; i + F.length <= P.length; i++) if (F.every((x, k) => plano(P[i + k].t) === x)) return [i, i + F.length]; return null; };
export function aplicarCambios(palabras, cambios = {}) {
  let P = palabras.slice(); const noHallado = [];
  for (const r of cambios.reemplazos || []) {
    let b = buscar(P, r.de); if (!b) { noHallado.push(r.de); continue; }
    for (let v = 0; b && v < 20; v++) {
      const g = P.slice(b[0], b[1]), W = String(r.a).trim().split(/\s+/), ini = g[0].i, fin = g[g.length - 1].f, c = cola(g[g.length - 1].t);
      const N = W.map((t, k) => ({ t: t + (k === W.length - 1 && !cola(t) ? c : ''), i: ini + (fin - ini) * k / W.length, f: ini + (fin - ini) * (k + 1) / W.length, fijo: 1 }));
      P = [...P.slice(0, b[0]), ...N, ...P.slice(b[1])];
      const s = buscar(P.slice(b[0] + W.length), r.de); b = s && [s[0] + b[0] + W.length, s[1] + b[0] + W.length];
    }
  }
  for (const q of cambios.quitar || []) { const b = buscar(P, q); if (b) P.splice(b[0], b[1] - b[0], ...P.slice(b[0], b[1]).map(p => ({ ...p, fuera: 1 }))); else noHallado.push(q); }
  return { palabras: P, noHallado };
}

// Tramos que se quedan: solo donde habla. Se van silencios, muletillas y lo que pidieron quitar.
export function tramos(palabras, silencios = [], total = 0, { hueco = .5, antes = .09, despues = .14 } = {}) {
  const T = []; let fuera = 0, ult = null, malo = null;
  const callado = (a, b) => silencios.find(s => s.f - s.i >= hueco && s.i > a.i && s.i > a.f - .45 && s.f < b.i + .45);
  for (const p of palabras) {
    if (p.fuera || MULETA.has(plano(p.t))) { fuera = 1; malo = p; continue; }
    const u = T[T.length - 1];
    if (u && !fuera && p.i - ult.f <= hueco && !callado(ult, p)) u.b = p;
    else { if (u && fuera && !u.tope) u.tope = palabras[palabras.indexOf(u.b) + 1].i; T.push({ a: p, b: p, piso: fuera ? malo.f : 0 }); }
    ult = p; fuera = 0;
  }
  if (fuera && T.length) { const u = T[T.length - 1]; u.tope = palabras[palabras.indexOf(u.b) + 1].i; }
  // los tiempos de las palabras son aproximados: el borde fino lo pone el silencio de verdad
  const R = T.map(t => {
    const s0 = silencios.find(s => s.f > t.a.i - .3 && s.f < Math.min(t.a.i + .45, t.a.f) && s.i < t.a.i), s1 = silencios.find(s => s.i > Math.max(t.b.i, t.b.f - .45) && s.i < t.b.f + .6);
    return { i: Math.max(0, t.piso, (s0 ? s0.f : t.a.i) - antes), f: Math.min((s1 ? s1.i : t.b.f + .15) + despues, t.tope ?? Infinity, total || Infinity) };
  });
  for (let k = 1; k < R.length; k++) if (R[k].i < R[k - 1].f) R[k].i = R[k - 1].f;
  return R.filter(t => t.f - t.i > .08).map(({ i, f }) => ({ i: +i.toFixed(3), f: +f.toFixed(3) }));
}
export function recolocar(palabras, T) {
  const out = []; let base = 0;
  for (const t of T) { for (const p of palabras) if (!p.fuera && !MULETA.has(plano(p.t)) && p.i >= t.i - .5 && p.i < t.f && (p.i >= t.i - .02 || !T.some(u => u !== t && p.i >= u.i && p.i < u.f))) out.push({ t: p.t, i: +(base + Math.max(0, p.i - t.i)).toFixed(3), f: +(base + Math.min(p.f, t.f) - t.i).toFixed(3) }); base += t.f - t.i; }
  return out;
}

// Renglones de subtítulo: 2 a 4 palabras, cortan en los signos y en las pausas; una palabra destacada como máximo
const VACIAS = new Set('a al ante aquella aquello como con cual cuando de del desde donde el ella ellos en ese esa eso esta este esto estoy hay la las le lo los mas me mi muy no nos o para pero por porque que quien se si siempre sin sobre soy su sus te tu un una uno va vamos voy y ya'.split(' '));
const SOSAS = /^(compart\w+|espacio|hablar\w*|invit(o|a|ar|arte|amos)|persona|solamente|entonces|tambien|puedes|podemos|quiero|queremos|adquirir|vamos|estamos|estaremos|nosotros|ustedes|nuestr[oa]s?|realmente|simplemente)$/;   // largas, pero no dicen nada solas
export function subtitulos(P, destacar = [], max = 20) {
  const G = []; let g = null;
  for (const p of P) {
    const pausa = g && p.i - g.f > .5, largo = g && (g.w.map(x => x.t).join(' ') + ' ' + p.t).length > max;
    if (!g || g.cierra || pausa || largo || g.w.length >= 4) { g = { i: p.i, f: p.f, w: [], cierra: false }; G.push(g); }
    g.w.push({ t: p.t, i: p.i, f: p.f }); g.f = p.f; g.cierra = /[.!?…:;]$/.test(p.t) || (/,$/.test(p.t) && g.w.length >= 2);
  }
  // una palabra suelta de enlace no se queda sola en pantalla
  for (let k = G.length - 1; k > 0; k--) if (G[k - 1].w.length === 1 && VACIAS.has(plano(G[k - 1].w[0].t)) && !/[.!?]$/.test(G[k - 1].w[0].t)) { G[k].w = [...G[k - 1].w, ...G[k].w]; G[k].i = G[k - 1].i; G.splice(k - 1, 1); }
  // ni cierra un renglón: «sábado 24 | de enero», no «sábado 24 de | enero»
  for (let k = 0; k < G.length - 1; k++) while (G[k].w.length > 1 && VACIAS.has(plano(G[k].w.at(-1).t)) && !/[.,!?…:;]$/.test(G[k].w.at(-1).t) && G[k + 1].i - G[k].f < .5 && G[k + 1].w.length < 5 && G[k + 1].w.map(w => w.t).join(' ').length < max + 5) { const w = G[k].w.pop(); G[k + 1].w.unshift(w); G[k + 1].i = w.i; G[k].f = G[k].w.at(-1).f; }
  const D = new Set(destacar.flatMap(d => plano(d).split(' ')).filter(x => x.length > 3 && !VACIAS.has(x)));
  G.forEach((g, k) => {
    const pts = g.w.map(w => { const x = plano(w.t); return VACIAS.has(x) || SOSAS.test(x) ? 0 : D.has(x) ? 50 + x.length : /\d/.test(x) ? 40 : x.length >= 6 ? x.length : 0; });
    const m = Math.max(...pts); if (m >= 40 || (m >= 7 && !G.slice(Math.max(0, k - 2), k).some(x => x.w.some(w => w.d)))) g.w[pts.indexOf(m)].d = 1;
    const sig = G[k + 1]; g.fin = +(sig ? Math.min(sig.i, g.f + .7) : g.f + .5).toFixed(3); delete g.cierra;
    g.w.forEach(w => { w.t = w.t.replace(/[.,;:]+$/, ''); });
  });
  return G;
}

// Frases delicadas para que Comunicaciones las mire antes de aprobar. No se cortan solas: decide una persona.
const DELICADO = [
  [/\b(cura|curan|curar|curo|sana|sanar|sanan)\b/, 'dice que algo cura o sana'],
  [/\b(cancer|diabetes|diabetico|hipertension|artritis|tumor|alzheimer|enfermedad(es)?)\b/, 'nombra una enfermedad'],
  [/\b(dej\w+|sin) (de tomar )?(el|la|los|las|tus|sus)? ?(medicamentos?|medicinas?|tratamiento)\b/, 'habla de dejar medicamentos'],
  [/\b(garantiz\w+|asegur\w+|seguro que) .{0,30}\b(gana\w*|ingres\w+|plata|dinero|millones)\b/, 'promete ingresos'],
  [/\b(gana\w*|ingres\w+|factur\w+) .{0,25}\b(\d+|millones|dolares|pesos)\b/, 'menciona cifras de ingresos'],
  [/\b(hacerse|volverte|hazte|seras) (rico|millonari[oa])\b/, 'promete riqueza'],
];
// Las Masterclass son para invitados: educación, sin negocio ni rangos
const SOLO_EDUCA = [/\b(negocio|oportunidad|multinivel|gano excel|diamante|platino|rangos?|pines?|red de mercadeo)\b/, 'habla del negocio o de rangos, y esta clase es para invitados'];
const RANGO = [/\b(soy|como) (un |una )?(diamante|platino|oro|elite)\b/, 'menciona su rango'];
export function alertas(P, p = {}) { const t = plano(P.map(p => p.t).join(' ')); return [...DELICADO, ...(p.educacion ? [SOLO_EDUCA] : p.rango === '' ? [RANGO] : [])].filter(([r]) => r.test(t)).map(([, m]) => m); }
export const leerSilencios = err => { const S = []; for (const l of String(err).split('\n')) { let m = /silence_start: (-?[\d.]+)/.exec(l); if (m) S.push({ i: Math.max(0, +m[1]), f: Infinity }); m = /silence_end: ([\d.]+)/.exec(l); if (m && S.length) S[S.length - 1].f = +m[1]; } return S; };
