// Página HTML que HyperFrames convierte en video. Estilo: palabras gigantes detrás de la cabeza, subtítulo pequeño en el pecho y cierre animado.
import { plano } from './montaje.mjs';
import { EJE, VACIAS } from './direccion.mjs';
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const CIERRE = 4.4;

// Color: el del evento, pero siempre legible sobre lo que tenga detrás
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = v => '#' + v.map(x => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
const lum = h => { const [r, g, b] = rgb(h).map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
const mezcla = (a, b, t) => { const A = rgb(a), B = rgb(b); return hex(A.map((x, i) => x + (B[i] - x) * t)); };
export function tintas({ fondo, acento }) {
  const sobre = (base, meta, hacia) => { let c = contraste(acento, base) >= meta ? acento : contraste(fondo, base) >= meta ? fondo : acento; for (let i = 0; i < 12 && contraste(c, base) < meta; i++) c = mezcla(c, hacia, .12); return c; };
  return { claro: sobre('#B9C6D2', 3, '#000000'), oscuro: sobre('#26282C', 3.4, '#FFFFFF'), papel: sobre('#F6F6F7', 4, '#000000') };
}

export function componer({ dur, subt, cam, momentos: M, capas = [], ySub = 1500, pedido: p, emblema }) {
  const c = tintas({ fondo: '#0B0B0D', acento: '#D4AF5F', ...(p.color || {}) }), total = +(dur + CIERRE).toFixed(3), js = [], n = x => (+x).toFixed(3);
  const T0 = p.titular || { a: p.titulo || '', b: '' };
  const entra = (q, t, d = .42) => js.push(`tl.fromTo("${q}",{opacity:0,filter:"blur(20px)",y:26},{opacity:1,filter:"blur(0px)",y:0,duration:${d},ease:"power3.out"},${n(t)});`);
  const sale = (q, t) => js.push(`tl.to("${q}",{opacity:0,filter:"blur(16px)",duration:.26,ease:"power2.in"},${n(Math.max(0, t - .26))});`);

  // Cámara: el video y la persona recortada se mueven igual
  cam.forEach((s, k) => js.push(`tl.fromTo(".cam",{scale:${s.z0}},{scale:${s.z1},duration:${n(s.f - s.i)},ease:"none",immediateRender:${k === 0}},${n(s.i)});`));

  // Momentos grandes
  const html = { atras: [], pecho: [] }, tapan = [];
  M.forEach((m, k) => {
    const id = 'm' + k;
    if (m.tipo === 'nombre') {
      tapan.push([m.i, m.f]);
      html.pecho.push(`<div class="nom" id="${id}" style="top:${ySub - 60}px"><small id="${id}s">${e(p.rotulo || 'SPEAKER INVITADO')}</small><b id="${id}b">${e(p.orador)}</b>${p.rango ? `<i id="${id}r">${e(p.rango)}</i>` : ''}<u id="${id}l"></u></div>`);
      entra(`#${id}s`, m.i, .35); entra(`#${id}b`, m.i + .1); if (p.rango) entra(`#${id}r`, m.i + .22);
      js.push(`tl.fromTo("#${id}l",{scaleX:0},{scaleX:1,duration:.9,ease:"power3.inOut"},${n(m.i + .2)});`); sale('#' + id, m.f); return;
    }
    if (m.tipo === 'lista') {
      tapan.push([m.i, m.f]); const h = 96;
      html.pecho.push(`<div class="lis" id="${id}" style="top:${ySub - 150}px"><u id="${id}l" style="height:${m.filas.length * h - 30}px"></u>${m.filas.map((x, j) => `<p id="${id}f${j}" style="top:${j * h}px"><b>0${j + 1}</b>${e(x.t)}</p>`).join('')}</div>`);
      m.filas.forEach((x, j) => { entra(`#${id}f${j}`, x.i - .06, .34); js.push(`tl.fromTo("#${id}l",{scaleY:${n(j / m.filas.length)}},{scaleY:${n((j + 1) / m.filas.length)},duration:.4,ease:"power3.out",immediateRender:${j === 0}},${n(x.i - .06)});`); }); sale('#' + id, m.f); return;
    }
    if (m.modo === 'pecho') tapan.push([m.i, m.f]);
    const tinta = m.claro ? '#0F1216' : '#FFFFFF', ac = m.claro ? c.claro : c.oscuro, til = /[ÁÉÍÓÚÑÜ]/, g = m.k || 1; let y = 0, h = '';
    const linea = (cls, txt, fs, color, extra = '') => { h += `<div class="${cls}" style="top:${Math.round(y)}px;font-size:${Math.round(fs)}px;color:${color}"${extra}>${txt}</div>`; };
    if (m.tipo === 'palabra') {
      if (m.sobre.length) { linea('kic', m.sobre.map((w, j) => `<span id="${id}s${j}">${e(w.t)}</span>`).join(' '), 31, tinta); m.sobre.forEach((w, j) => entra(`#${id}s${j}`, w.i - .05, .3)); y += 26 + 34; }
      if (til.test(m.grande)) y += m.fs * .17;
      linea('gig', e(m.grande), m.fs, tinta, ` id="${id}g"`); entra(`#${id}g`, m.g, .4);
    } else if (m.tipo === 'fecha') {
      linea('gig', e(p.fecha.dia), m.fs, m.modo === 'pecho' ? tinta : ac, ` id="${id}g"`); y += m.fs * .7 + 48; linea('kic anc', e(['DE ' + String(p.fecha.mes).toUpperCase(), String(p.ciudad || '').toUpperCase()].filter(Boolean).join(' · ')), 38, tinta, ` id="${id}s"`);
      entra(`#${id}g`, m.i); entra(`#${id}s`, m.i + .16);
    } else {
      linea('kic', `<u></u>${e(T0.arriba || 'EVENTO')}<u></u>`, 28, tinta, ` id="${id}s" data-c="1"`); y += 26 + 34; if (til.test(T0.a)) y += m.fs * .17;
      linea('gig', e(T0.a), m.fs, m.modo === 'pecho' ? tinta : ac, ` id="${id}g"`); y += m.fs * .7 + 34; if (T0.b) linea('med', e(T0.b), m.fb, tinta, ` id="${id}b"`);
      entra(`#${id}s`, m.i + .2); entra(`#${id}g`, m.i); if (T0.b) entra(`#${id}b`, m.i + .12);
    }
    html[m.modo].push(`<div class="mom${m.claro || m.modo === 'pecho' ? '' : ' som'}" id="${id}" style="top:${m.y}px;--ac:${ac}">${h}</div>`);
    js.push(`tl.fromTo("#${id}",{scale:1},{scale:1.03,duration:${n(m.f - m.i)},ease:"none"},${n(m.i)});`); sale('#' + id, m.f);
    if (m.modo === 'pecho') js.push(`tl.to("#velo2",{opacity:1,duration:.35},${n(m.i)});tl.to("#velo2",{opacity:0,duration:.3},${n(m.f - .3)});`);
    if (!m.claro && m.modo === 'atras') js.push(`tl.to("#velo",{opacity:1,duration:.4},${n(m.i)});tl.to("#velo",{opacity:0,duration:.3},${n(m.f - .3)});`);
  });

  // Subtítulos: palabra por palabra, con una palabra en color. Descansan mientras hay nombre, lista o palabra en el pecho.
  const grandes = M.filter(m => m.tipo === 'palabra').map(m => ({ ...m, x: plano(m.grande) })), S = subt.filter(g => !tapan.some(([a, b]) => g.i < b - .15 && g.fin > a + .15));
  S.forEach((g, k) => {
    js.push(`tl.set("#g${k}",{visibility:"visible"},${n(g.i)});`);
    g.w.forEach((w, j) => js.push(`tl.fromTo("#g${k}w${j}",{opacity:0,filter:"blur(9px)"},{opacity:1,filter:"blur(0px)",duration:.2,ease:"power2.out"},${n(Math.max(0, w.i - .05))});`));
    js.push(`tl.set("#g${k}",{visibility:"hidden"},${n(Math.min(g.fin, dur))});`);
  });
  const enc = (g, w) => w.d && g.w.length > 1 && !VACIAS.has(plano(w.t)) && !grandes.some(m => m.x === plano(w.t) && g.i < m.f && g.fin > m.i) && !M.some(m => m.tipo === 'fecha' && /\d/.test(w.t) && g.i < m.f && g.fin > m.i);

  // Cierre: la pieza del evento, animada
  const D = dur, F = p.fecha || {}, dat = [p.apertura && ['APERTURA', p.apertura], F.horaSola && ['INICIO', F.horaSola], p.precio && ['BOLETERÍA', p.precio], !p.apertura && F.sem && ['DÍA', F.sem]].filter(Boolean).slice(0, 3);
  const w1 = Math.min(400, 800 / Math.max(1, [...T0.a].length * .405)), w2 = T0.b ? Math.min(128, 800 / ([...T0.b].length * .8)) : 0, fA = 510, fK = fA + w1 * .7 + (w2 ? 62 + w2 * .7 : 0) + 52, fO = Math.round(Math.max(1085, fK + 100));
  const [cta1, cta2] = (() => { const m = /^(.*?\s)(a quien .*|a tu .*|con tu .*|a tus .*|en la .*|desde .*)$/.exec(p.cta || ''); return m ? [m[1], m[2]] : ['', p.cta || '']; })();
  ['fd', 'fc', 'fe'].forEach((x, k) => entra('#' + x, D + .1 + k * .07, .45));
  js.push(`tl.fromTo("#fin",{opacity:0},{opacity:1,duration:.3,ease:"power2.out"},${n(D - .22)});`, `tl.fromTo("#fdl",{scaleY:0},{scaleY:1,duration:.6,ease:"power3.inOut"},${n(D + .1)});`);
  entra('#fa', D + .2, .5); if (T0.b) entra('#fb', D + .32, .5); entra('#fk', D + .46);
  js.push(`tl.fromTo("#fk u",{scaleX:0},{scaleX:1,duration:.6,ease:"power3.inOut"},${n(D + .5)});`); entra('#fo', D + .6); js.push(`tl.fromTo("#fo u",{scaleX:0},{scaleX:1,duration:.6,ease:"power3.inOut"},${n(D + .75)});`);
  dat.forEach((_, k) => entra('#fx' + k, D + .74 + k * .09)); entra('#fl', D + 1.02); entra('#ft', D + 1.16); entra('#fn', D + 1.3);
  js.push(`tl.fromTo("#esq",{xPercent:100,yPercent:40},{xPercent:0,yPercent:0,duration:.9,ease:"power4.out"},${n(D + .15)});`, `tl.fromTo("#fz",{scale:1},{scale:1.018,duration:${CIERRE},ease:"none"},${n(D)});`);

  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>Video del orador</title><script src="gsap.min.js"></script>
<style>
@font-face{font-family:"LA Bebas";src:url("bebas.ttf")}
@font-face{font-family:"LA Media";src:url("media.ttf")}
@font-face{font-family:"LA Fuerte";src:url("fuerte.ttf")}
@font-face{font-family:"LA Extra";src:url("extra.ttf")}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1920px;overflow:hidden;background:#000}
#root{position:relative;width:1080px;height:1920px;overflow:hidden;background:#000;color:#fff;font-family:"LA Media"}
.cam{position:absolute;inset:0;transform-origin:540px ${EJE}px}
.cam video{position:absolute;left:0;top:0;width:1080px}
#v{height:1920px;object-fit:cover}
#velo{position:absolute;inset:0;opacity:0;background:linear-gradient(180deg,rgba(6,8,12,.62) 0,rgba(6,8,12,.42) 30%,rgba(6,8,12,0) 58%)}
#velo2{position:absolute;inset:0;opacity:0;background:linear-gradient(180deg,rgba(6,8,12,0) 60%,rgba(6,8,12,.55) 74%,rgba(6,8,12,.78) 100%)}
.luz{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 58%,rgba(0,0,0,.24) 80%,rgba(0,0,0,.5) 100%)}
.mom{position:absolute;left:0;width:1080px;height:10px;transform-origin:540px 200px}
.mom>div{position:absolute;left:0;width:1080px;text-align:center;white-space:nowrap;line-height:.7em}
.gig{font-family:"LA Bebas";padding-top:.05em}
.med{font-family:"LA Media";letter-spacing:.02em}
.kic{font-family:"LA Fuerte";letter-spacing:.2em;padding-left:.2em}
.kic span{display:inline-block}
.kic.anc{letter-spacing:.24em}
.kic u{display:inline-block;width:46px;height:3px;background:var(--ac);vertical-align:.27em;margin:0 22px 0 18px}
.som{text-shadow:0 4px 40px rgba(0,0,0,.45)}
.sub{position:absolute;left:70px;width:940px;top:${ySub}px;height:80px}
.sub p{position:absolute;left:0;right:0;top:0;visibility:hidden;text-align:center;white-space:nowrap;font-family:"LA Fuerte";font-size:47px;line-height:80px;letter-spacing:-.012em;text-shadow:0 2px 14px rgba(0,0,0,.55),0 0 2px rgba(0,0,0,.35)}
.sub span{display:inline-block;opacity:0}
.sub .d{font-family:"LA Bebas";font-size:70px;letter-spacing:.005em;color:${c.oscuro};vertical-align:-.045em;line-height:80px}
.nom{position:absolute;left:84px}
.nom small{display:block;font-family:"LA Fuerte";font-size:25px;letter-spacing:.2em;color:${c.oscuro};line-height:1.2}
.nom b{display:block;font-family:"LA Extra";font-weight:400;font-size:${Math.min(68, Math.round(1500 / Math.max(14, String(p.orador || '').length)))}px;letter-spacing:-.025em;line-height:1.3;white-space:nowrap;text-shadow:0 2px 18px rgba(0,0,0,.5)}
.nom i{display:block;font-style:normal;font-size:34px;line-height:1.35}
.nom u{display:block;width:300px;height:5px;margin-top:14px;background:${c.oscuro};transform-origin:0 50%}
.lis{position:absolute;left:84px;width:940px}
.lis u{position:absolute;left:0;top:-4px;width:5px;background:${c.oscuro};transform-origin:50% 0}
.lis p{position:absolute;left:32px;white-space:nowrap;font-family:"LA Fuerte";font-size:52px;line-height:62px;letter-spacing:-.02em;text-shadow:0 2px 16px rgba(0,0,0,.55)}
.lis b{display:inline-block;width:78px;font-family:"LA Bebas";font-weight:400;font-size:50px;color:${c.oscuro};letter-spacing:.02em}
#fin{position:absolute;inset:0;background:linear-gradient(170deg,#fff 0,#F4F4F6 62%,#E9E9ED 100%);color:#15171B;overflow:hidden}
#fz{position:absolute;inset:0}
#fz>div{position:absolute}
#fd{left:92px;top:200px;height:214px;padding-left:34px;font-family:"LA Bebas";font-size:122px;line-height:107px}
#fdl{position:absolute;left:0;top:0;width:6px;height:214px;background:${c.papel}}
#fc{left:300px;width:480px;top:284px;text-align:center;font-family:"LA Fuerte";font-size:30px;letter-spacing:.24em;color:${c.papel}}
#fe{right:88px;top:200px;width:190px;text-align:center}
#fe img{width:178px;display:block;margin:0 auto}
#fa,#fb,#fk,#fo,#fl,#ft,#fn{left:60px;width:960px;text-align:center}
#fa{top:${fA}px;font-family:"LA Bebas";font-size:${Math.round(w1)}px;line-height:.7em;padding-top:.05em;color:${c.papel};white-space:nowrap}
#fb{top:${Math.round(fA + w1 * .7 + 62)}px;font-size:${Math.round(w2)}px;line-height:.7em;letter-spacing:.02em;white-space:nowrap}
#fk{top:${Math.round(fK)}px;font-family:"LA Fuerte";font-size:27px;letter-spacing:.2em;white-space:nowrap}
#fk u,#fo u{display:inline-block;height:4px;background:${c.papel}}
#fk u{width:52px;vertical-align:.26em;margin:0 22px 0 18px}
#fo{top:${fO}px;font-family:"LA Fuerte";font-size:21px;letter-spacing:.18em}
#fo b{display:block;font-family:"LA Extra";font-weight:400;font-size:50px;letter-spacing:-.02em;line-height:1.35;color:${c.papel}}
#fo i{display:block;font-family:"LA Media";font-style:normal;font-size:29px;letter-spacing:0}
#fo u{width:70px;display:block;margin:12px auto 0}
#fx{left:90px;width:900px;top:${fO + (p.rango ? 215 : 178)}px;display:flex;justify-content:center}
#fx div{flex:1;max-width:300px;text-align:center;font-family:"LA Fuerte";font-size:21px;letter-spacing:.16em;line-height:1.5}
#fx div+div{border-left:2px solid #CFCFD6}
#fx b{display:block;font-family:"LA Extra";font-weight:400;font-size:38px;letter-spacing:-.01em;color:${c.papel};white-space:nowrap}
#fl{top:${fO + 340}px;font-family:"LA Fuerte";font-size:32px;line-height:1.35;text-wrap:balance}
#ft{top:${fO + 450}px;font-size:36px;line-height:1.35;text-wrap:balance}
#ft b{font-family:"LA Extra";font-weight:400;color:${c.papel}}
#fn{top:${fO + 562}px;font-family:"LA Fuerte";font-size:23px;letter-spacing:.22em;color:#5B5E66;text-transform:uppercase}
#esq{position:absolute;right:0;bottom:0;width:230px;height:290px;background:linear-gradient(160deg,${c.papel},${mezcla(c.papel, '#000000', .28)});clip-path:polygon(38% 9%,100% 0,100% 100%,0 100%)}
</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${total}" data-width="1080" data-height="1920">
 <div class="cam"><video id="v" src="base.mp4" playsinline data-has-audio="true" data-start="0" data-duration="${dur}" data-track-index="0"></video></div>
 <div id="velo"></div>
 <div data-layout-allow-overlap>${html.atras.join('\n')}</div>
 ${capas.map((x, k) => `<div class="cam"><video id="p${k}" src="${x.src}" muted playsinline data-start="${n(x.i)}" data-duration="${n(x.f - x.i)}" data-track-index="${k + 2}" style="height:${x.alto}px"></video></div>`).join('\n ')}
 <div class="luz"></div><div id="velo2"></div>
 <div data-layout-allow-overlap>${html.pecho.join('\n')}</div>
 <div class="sub" data-layout-allow-overlap>${S.map((g, k) => `<p id="g${k}">${g.w.map((w, j) => { const d = enc(g, w); return `<span id="g${k}w${j}"${d ? ' class="d"' : ''}>${e(d ? w.t.toUpperCase() : w.t)}</span>`; }).join(' ')}</p>`).join('')}</div>
 <div id="fin"><div id="esq"></div><div id="fz">
  <div id="fd"><span id="fdl"></span>${e(F.dia)}<br>${e(String(F.mes || '').slice(0, 3).toUpperCase())}</div><div id="fc">${e(String(p.ciudad || (p.virtual ? 'VIRTUAL' : '')).toUpperCase())}</div><div id="fe">${emblema ? '<img src="emblema.png" alt="">' : ''}</div>
  <div id="fa">${e(T0.a)}</div>${T0.b ? `<div id="fb">${e(T0.b)}</div>` : ''}<div id="fk"><u></u>${e(T0.arriba || 'EVENTO')}<u></u></div>
  <div id="fo">${e(p.rotulo || 'SPEAKER INVITADO')}<b>${e(p.orador)}</b>${p.rango ? `<i>${e(p.rango)}</i>` : ''}<u></u></div>
  <div id="fx">${dat.map(([a, b], k) => `<div id="fx${k}">${a}<b>${e(b)}</b></div>`).join('')}</div>
  <div id="fl">${e(p.lugar)}</div><div id="ft">${e(cta1)}<b>${e(cta2)}</b></div><div id="fn">${e(p.nota)}</div>
 </div></div>
</div>
<script>
const tl=gsap.timeline({paused:true});
${js.join('\n')}
window.__timelines=window.__timelines||{};window.__timelines["main"]=tl;
</script></body></html>`;
}
