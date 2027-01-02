// Motor del asistente en el servidor: corre EL MISMO código del portal (fuente/src27.html) sin navegador.
// Así el WhatsApp real responde exactamente como el simulador #wa que cubren las pruebas (wa27: 94).
// El portal se carga con un DOM liviano (linkedom) y una base en memoria que se llena desde public.docs
// y avisa cada escritura (persistir) para guardarla en Supabase. Corre en Deno (Supabase) y en Node (pruebas).

type Fila = { id: string; mesa_id: string | null; data: any };
export type Escritura = { op: 'set' | 'delete'; col: string; id: string; mesa_id: string | null; data?: any };
type Opciones = {
  parseHTML: (html: string) => { window: any; document: any };
  marcado: string; codigo: string;
  docs: Record<string, Fila[]>;
  persistir?: (e: Escritura) => Promise<void> | void;
  demo?: boolean;      // true solo en pruebas: deja las mesas de ejemplo
  app?: string;        // URL pública del portal (links en los mensajes)
};

// Lo que se saca del portal para usarlo desde afuera (todo vive dentro de su bloque { ... })
const EXPORTA = ['S', 'D', 'COLS', 'mix', 'entrada27', 'ctx27', 'q27', 'waEntrada', 'waAccion', 'waResponder', 'waPatch', 'waSync', 'waDespachar', 'waPrio', 'log27', 'isDemo', 'APP_URL', 'waNow', 'int27', 'FL27', 'seriesGen', 'upd', 'faAprobado', 'waNuevo'];

export async function crearMotor(o: Opciones) {
  const t0 = Date.now();
  const { window, document } = o.parseHTML(o.marcado);
  // canvas y dialog no existen en linkedom: el portal los usa para dibujar y para ventanas
  const lienzo = () => new Proxy({}, { get: (_t, k) => k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() { } }) : k === 'getImageData' ? () => ({ data: [] }) : () => { } });
  const crear = document.createElement.bind(document);
  document.createElement = (t: string) => { const el = crear(t); const n = String(t).toLowerCase(); if (n === 'canvas') { el.getContext = lienzo; el.toDataURL = () => 'data:image/png;base64,'; } if (n === 'dialog') { el.showModal = () => { el.open = true; }; el.close = () => { el.open = false; }; } return el; };

  const ls: Record<string, string> = { 'la-demo': o.demo ? '1' : '0' };
  const pend: Promise<unknown>[] = [];
  const escrituras: Escritura[] = [];
  const db = crearDb(o.docs, e => { escrituras.push(e); const p = Promise.resolve().then(() => o.persistir?.(e)); pend.push(p); return p; });
  const timers = (f: any, ms?: number) => { const t: any = setTimeout(f, ms); t?.unref?.(); return t; };
  const sh: Record<string, any> = {
    window, document,
    localStorage: { getItem: (k: string) => ls[k] ?? null, setItem: (k: string, v: any) => { ls[k] = String(v); }, removeItem: (k: string) => { delete ls[k]; } },
    location: { hash: '', protocol: 'file:', host: 'servidor', hostname: 'servidor', origin: o.app || '', href: 'file:///servidor', search: '', pathname: '/', reload() { } },
    history: { replaceState() { }, pushState() { } }, navigator: { userAgent: 'motor-leadership', clipboard: {}, onLine: true },
    matchMedia: () => ({ matches: false, addEventListener() { }, removeEventListener() { }, addListener() { } }),
    requestAnimationFrame: (f: any) => timers(f, 0), cancelAnimationFrame() { },
    setTimeout: timers, setInterval: () => 0, clearInterval() { },
    addEventListener() { }, removeEventListener() { }, dispatchEvent() { }, scrollTo() { }, alert() { }, confirm: () => true, prompt: () => null, open() { },
    IntersectionObserver: class { observe() { } unobserve() { } disconnect() { } }, ResizeObserver: class { observe() { } disconnect() { } }, MutationObserver: class { observe() { } disconnect() { } },
    fetch: async () => { throw new Error('El portal no sale a la red desde el servidor'); },
    claude: { use: async (k: string) => k === 'db' ? db : null },
    LA_APP_URL: o.app || '', QRCode: function () { },
  };
  const nombres = Object.keys(sh);
  const codigo = o.codigo.replace(/\}\s*$/, `;return {${EXPORTA.map(k => `${k}:typeof ${k}!=='undefined'?${k}:undefined`).join(',')},WA27:window.WA27};}`);
  const M: any = new Function(...nombres, codigo)(...nombres.map(k => sh[k]));
  // El portal se suscribe a sus colecciones en una tarea aparte: se espera a que termine de cargar
  for (let i = 0; i < 200 && !M.S.loaded; i++) await new Promise(r => setTimeout(r, 5));
  if (!M.S.loaded) throw new Error('El portal no terminó de cargar en el servidor');
  const S = M.S, W = M.WA27;

  const esperar = async () => { for (let i = 0; i < 5; i++) { await new Promise(r => setTimeout(r, 0)); const p = pend.splice(0); if (!p.length) break; await Promise.all(p); } };
  const estados = () => new Map<string, string>(S.mensajes.filter((m: any) => m.dir === 'out').map((m: any) => [m.id, m.estado]));
  // Lo que el asistente «envió» durante esta operación (en el simulador queda en estado 'enviado')
  const nuevos = (antes: Map<string, string>) => S.mensajes.filter((m: any) => m.dir === 'out' && m.estado === 'enviado' && antes.get(m.id) !== 'enviado').map((m: any) => JSON.parse(JSON.stringify(m)));

  async function con<T>(conv: string | null, ses: any, f: () => Promise<T>) {
    if (conv && ses) S.wa27.ses[conv] = ses;
    const antes = estados();
    const r = await f();
    await esperar();
    return { r, salientes: nuevos(antes), ses: conv ? (S.wa27.ses[conv] || null) : null };
  }

  return {
    M, S, escrituras, ms: Date.now() - t0,
    // ¿Quién escribe? (por número). null = número que no está en ninguna mesa ni en el banco de oradores
    quien(num: string) { const Q = W.q27(num); return Q ? { conv: Q.conv, nombre: Q.nombre, rol: Q.rol, comite: Q.com || '', mesaId: Q.ms?.id || Q.e?.mesaId || '' } : null; },
    // Varios cargos con el mismo número: cuántos son y con cuál se trabaja (el primero de la lista que exista)
    cargos(num: string) { return W.cargos27 ? W.cargos27(num).length : 1; },
    ponerCargo(num: string, ...ids: (string | undefined)[]) { const L = W.cargos27(num); const p = ids.map(i => L.find((x: any) => x.id === i)).find(Boolean); W.ponCargo27(num, p ? p.id : ''); },
    // ¿Este texto libre lo responde la IA? Sí cuando no hay un paso en curso y el motor no reconoce lo que pide
    paraIA(num: string, txt: string, ses?: any) {
      const n = String(txt).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ\s]/g, ' ').split(/\s+/).filter(Boolean);
      // Con un paso en curso (fecha, lugar…) las respuestas cortas son del paso; una frase larga es otra cosa: la IA
      // (el servidor cierra ese paso para que no quede trabado)
      if (ses?.flow) return n.length >= 8;
      const Q = M.ctx27(num); if (!Q || typeof M.int27 !== 'function') return false;
      const it = M.int27(txt, Q) || {}; const k = it.k;
      if (W.cargos27?.(num).length > 1 && /^(cambiar )?(de )?cargos?$/.test(n.join(' '))) return false;   // «cambiar de cargo»: lo responde el menú
      if (k === 'fuera') return true;
      // Frases largas («¿cómo invito a…?», «programa el evento semanal…», «el orador es…»): el motor reconoce palabras
      // sueltas y se confunde; si lo que reconoce es una parte pequeña de la frase, mejor la IA (pregunta u orden)
      const letras = n.join('').length || 1;
      if (n.length >= 6 && (it.s || 0) / letras < 0.5) return true;
      return !(M.FL27 && M.FL27[k]) && !['menu', 'gracias', 'datos', 'cancelar', 'listo', 'noPuedo'].includes(k);
    },
    // Texto, botón o fila de lista del asistente, o adjunto: lo mismo que hace el simulador
    async entrada(num: string, inp: any, ses?: any) {
      const q = W.q27(num); if (!q) return { r: null, salientes: [], ses: null };
      return con(q.conv, ses, () => M.entrada27(num, inp));
    },
    // Botón de una plantilla del motor (FIN-01, TAR-01, ORA-01…) o de una respuesta con botones: lo que hace w27Old en el simulador
    async boton(num: string, mensajeId: string, i: number, ses?: any) {
      const q = W.q27(num); if (!q) return { r: null, salientes: [], ses: null };
      return con(q.conv, ses, async () => {
        const m = S.mensajes.find((x: any) => x.id === mensajeId);
        const b = m && (m.botones || [])[i];
        if (!m || !b) return M.entrada27(num, { txt: 'menú' });
        if (m.estado === 'respondido') return M.entrada27(num, { txt: b.t });
        if (['verEv', 'verInf', 'irFlyer'].includes(b.k)) {
          const tab = b.k === 'verInf' ? 'informe' : b.k === 'irFlyer' ? 'flyer' : 'resumen';
          M.waResponder(m, `Ábrelo en la plataforma: ${M.APP_URL}#evento\n(Pestaña: ${tab})`); return null;
        }
        M.waEntrada(m, b.t); M.waPatch('mensajes', m, { estado: 'respondido', respuesta: b.t, respondido: M.waNow().toISOString() }); M.mix();
        try {
          const res = await M.waAccion(m, b);
          if (res && res.r) M.waResponder(m, res.r, res.bts);
          const Q = M.ctx27(num); if (Q && m.eventoId) Q.ses.evId = m.eventoId;
          if (Q && res && res.r) M.log27(Q, S.eventos.find((x: any) => x.id === m.eventoId), 'Respondió «' + b.t + '»', m.codigo);
        } catch (_e) { M.waResponder(m, 'No pude hacerlo desde aquí. Ábrelo en la plataforma.'); }
        M.mix(); M.waSync(); return null;
      });
    },
    // Motor de fechas (recordatorios, semáforo, ventanilla del orador): genera y «despacha» con silencio y tope
    // Antes: los eventos semanales de la próxima semana (con sus tareas), para que el motor ya los vea
    async sync() { return con(null, null, async () => { if (typeof M.seriesGen === 'function') { try { await M.seriesGen(M.waNow()); } catch (e) { console.error('series', e); } } return M.waSync(); }); },
    // Cambios hechos por otros (portal, otro servidor) desde la última carga
    aplicar(filas: (Fila & { col: string; borrado?: boolean })[]) { db.aplicar(filas); },
    esperar,
  };
}

// Base en memoria con la misma interfaz que usa el portal (collection/doc/onSnapshot/batch), como dbSupabase en supabase28.js
function crearDb(docs: Record<string, Fila[]>, persistir: (e: Escritura) => Promise<unknown>) {
  const cache: Record<string, Map<string, { mesa_id: string | null; data: any }>> = {};
  const subs: Record<string, ((s: any) => void)[]> = {};
  const mapa = (col: string) => cache[col] || (cache[col] = new Map());
  for (const [col, filas] of Object.entries(docs || {})) for (const f of filas) mapa(col).set(String(f.id), { mesa_id: f.mesa_id ?? null, data: f.data });
  const snap = (col: string) => ({ metadata: { fromCache: false }, docs: [...mapa(col)].map(([id, r]) => ({ id, data: () => r.data })) });
  const emit = (col: string) => { for (const cb of subs[col] || []) try { cb(snap(col)); } catch (e) { console.error(e); } };
  // A qué mesa pertenece el documento: su mesaId; la mesa misma; lo que ya tenía; la mesa de su evento; o global
  const mesaDe = (col: string, id: string, o: any, prev: any): string | null => {
    if (o && o.mesaId) return String(o.mesaId);
    if (col === 'mesas') return String(id);
    if (prev && prev.mesa_id) return prev.mesa_id;
    const ev = o && o.eventoId && mapa('eventos').get(String(o.eventoId));
    return ev ? (ev.mesa_id || ev.data?.mesaId || null) : null;
  };
  const poner = (col: string, id: string, data: any) => { const k = String(id); const mesa_id = mesaDe(col, k, data, mapa(col).get(k)); mapa(col).set(k, { mesa_id, data }); return { op: 'set' as const, col, id: k, mesa_id, data }; };
  const ref = (col: string, id: string) => ({
    col, id: String(id),
    set: (o: any) => { const e = poner(col, id, o); emit(col); return persistir(e); },
    update: (o: any) => { const prev = mapa(col).get(String(id)); if (!prev) return Promise.reject(new Error('No existe ' + col + '/' + id)); const e = poner(col, id, Object.assign({}, prev.data, o)); emit(col); return persistir(e); },
    delete: () => { mapa(col).delete(String(id)); emit(col); return persistir({ op: 'delete', col, id: String(id), mesa_id: null }); },
  });
  return {
    collection: (col: string) => ({ doc: (id: string) => ref(col, id), onSnapshot: (cb: any) => { (subs[col] = subs[col] || []).push(cb); cb(snap(col)); return () => { subs[col] = subs[col].filter(x => x !== cb); }; } }),
    batch: () => {
      const ops: (() => Escritura)[] = [];
      return {
        set: (r: any, o: any) => { ops.push(() => poner(r.col, r.id, o)); },
        update: (r: any, o: any) => { ops.push(() => poner(r.col, r.id, Object.assign({}, mapa(r.col).get(r.id)?.data, o))); },
        delete: (r: any) => { ops.push(() => { mapa(r.col).delete(r.id); return { op: 'delete', col: r.col, id: r.id, mesa_id: null }; }); },
        commit: async () => { const es = ops.map(f => f()); for (const c of new Set(es.map(e => e.col))) emit(c); await Promise.all(es.map(persistir)); },
      };
    },
    aplicar(filas: (Fila & { col: string; borrado?: boolean })[]) {
      const cols = new Set<string>();
      for (const f of filas) { if (f.borrado) mapa(f.col).delete(String(f.id)); else mapa(f.col).set(String(f.id), { mesa_id: f.mesa_id ?? null, data: f.data }); cols.add(f.col); }
      for (const c of cols) emit(c);
    },
  };
}
