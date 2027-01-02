// Directriz de diseño: mide los diez flyers con 1, 2, 3 y 4 oradores, con textos cortos y largos.
// Uso: node pruebas/flyer-directriz.mjs (datos inventados)
import { parseHTML } from 'linkedom';
const { MARCADO, CODIGO } = await import('../supabase/functions/_compartido/portal.js');
const { crearMotor } = await import('../supabase/functions/_compartido/motor.ts');
let ok = 0, mal = 0; const check = (c, t, x) => { c ? ok++ : mal++; console.log((c ? 'PASS ' : 'FAIL ') + t + (c || x == null ? '' : '  :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
const DIEZ = ['super-meeting', 'academia', 'seminario', 'basicos', 'coffee', 'sala-vip', 'liderazgo-global', 'jueves-bienestar', 'master-wellness', 'master-financiera'], VIRT = ['sala-vip', 'liderazgo-global', 'jueves-bienestar'];
const G = { corto: [['Ana Paz', 'Oro'], ['Luis Gil', 'Platino'], ['Eva Ruiz', 'Diamante'], ['Juan Mora', 'Diamante Royal']],
  largo: [['Juan Sebastián Montealegre', 'Diamante Ejecutivo'], ['María Fernanda Castellanos', 'Diamante Ejecutivo'], ['Alejandro Villavicencio', 'Diamante Premier'], ['Valentina Bustamante Restrepo', 'Diamante Royal']] };
const X = { corto: { lugar: 'Hotel Dann', direccion: 'Calle 9 # 1-2', piso: '', precio: 25000, tema: 'Liderar' },
  largo: { lugar: 'Centro de Convenciones Casa Dann Carlton', direccion: 'Carrera 43A # 7-50, barrio El Poblado', piso: '12', precio: 1250000, tema: 'Un negocio altamente sostenible para toda la familia' } };
const oradores = Object.entries(G).flatMap(([g, L]) => L.map(([nombre, rango], i) => ({ id: g + i, mesa_id: null, data: { nombre, rango, foto: 'data:image/png;base64,AAAA', genero: i % 2 ? 'F' : 'M' } })));
const eventos = DIEZ.flatMap(tipo => Object.keys(G).flatMap(g => [1, 2, 3, 4].map(n => ({ id: [tipo, g, n].join('|'), mesa_id: 'm', data: { mesaId: 'm', tipo, nombre: tipo, fecha: g === 'largo' ? '2027-09-22' : '2027-01-16', horaApertura: VIRT.includes(tipo) ? '' : '12:45', horaInicio: '20:00', modo: 'valor', moneda: 'COP', estado: 'BORRADOR', formato: VIRT.includes(tipo) ? 'Virtual' : 'Presencial', ...X[g],
  ...(VIRT.includes(tipo) ? { lugar: 'Zoom', direccion: '', piso: '', modo: 'gratis', precio: 0 } : {}), ciudad: g === 'largo' ? 'San Pedro Sula' : 'Cali', pais: g === 'largo' ? 'Honduras' : 'Colombia', orador: G[g][0][0], oradorId: g + 0, oradoresMas: G[g].slice(1, n).map(([nombre], i) => ({ id: g + (i + 1), nombre, estado: 'confirmado' })) } }))));
const mo = await crearMotor({ parseHTML, marcado: MARCADO, codigo: CODIGO, docs: { mesas: [{ id: 'm', mesa_id: 'm', data: { nombre: 'Mesa', ciudad: 'Cali', pais: 'Colombia' } }], oradores, eventos }, app: 'https://x/' });
const M = mo.M, E = id => mo.S.eventos.find(e => e.id === id);
for (const t of DIEZ) for (const g of Object.keys(G)) { const r = [1, 2, 3, 4].map(n => [n, M.flyNormas(E([t, g, n].join('|')))]).filter(x => x[1].length); check(!r.length, `${t}: cumple la directriz con 1 a 4 oradores y textos ${g}s`, r.map(([n, L]) => n + ': ' + L.map(x => x.id + ' ' + x.regla).join(', ')).join(' | ')); }
// lo que se daña a mano se nota
const base = E('academia|corto|3'), D = 'academia3', con = ov => M.flyNormas({ ...base, flyerEd: { ov, mas: [], spk: [] } }).map(x => x.regla);
const P = (id, p) => ({ [id]: { p: { [D]: { dx: 0, dy: 0, k: 1, ...p } } } });
check(con(P('lugar', { dx: 160 })).includes('margen'), 'Avisa si un texto queda pegado al borde', con(P('lugar', { dx: 160 })));
check(con(P('boleta', { k: .4 })).includes('letra'), 'Avisa si la letra queda muy pequeña');
check(con(P('foto:corto1', { k: 1.3 })).includes('cara'), 'Avisa si una persona sale más grande que las demás');
check(con(P('foto:corto1', { dy: -40 })).includes('altura'), 'Avisa si una persona queda más arriba');
check(con(P('foto:corto1', { dx: 60 })).includes('columna'), 'Avisa si las personas no guardan la misma distancia');
check(con(P('fecha', { dy: 150 })).includes('cara-tapada'), 'Avisa si algo tapa una cara', con(P('fecha', { dy: 150 })));
check(con(P('tit0', { dy: 180 })).includes('choque'), 'Avisa si un texto se monta sobre otro');
check(con(P('inicio', { dx: -110 })).includes('bloques'), 'Avisa si dos datos quedan pegados', con(P('inicio', { dx: -110 })));
for (const [id, n] of [['academia|corto|3', 3], ['master-wellness|largo|4', 4], ['super-meeting|corto|2', 3]]) { const O = M.flyOps(E(id)).ops, ray = O.filter(o => o.id === 'lineas').map(o => o.x).sort((a, b) => a - b), L = ['apertura', 'inicio', 'boleta', 'lugar'].map(k => M.flyCajas(O.find(o => o.id === k && o.k === 'col')));
  check(ray.length === n && L.slice(1).every((c, i) => ray.some(x => x > Math.max(...L[i].map(q => q[2])) + 6 && x < Math.min(...c.map(q => q[0])) - 6)), id.split('|')[0] + ': hay una línea entre cada dato y el siguiente', [ray, L]); }
console.log(`RESUMEN directriz de diseño: ${ok} PASS · ${mal} FAIL`); process.exit(mal ? 1 : 0);
