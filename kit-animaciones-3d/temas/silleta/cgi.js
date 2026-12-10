'use strict';
/* SILLETA · CGI REALISTA DE DÍA EN UN CRUCE URBANO (SDF / ray marching por CPU), con el acabado del tema TRÁFICO (barniz que refleja el
   entorno, luces con halo, oclusión ambiental, asfalto con grano). Unidades: METROS. Ejes: X, Y arriba, Z (mundo «zurdo» como reventon).
   Cruce de dos calles en el origen: calle A a lo largo de Z (calzada |x| < 5, un carril por sentido: +Z por x > 0), calle B a lo largo de X
   (calzada |z| < 5: −X por z > 0). Aceras de 4 m con bordillo (radio 3 m en las esquinas), pasos de cebra, líneas de detención, semáforos
   sin texto en las cuatro esquinas, árboles en las aceras y manzanas de 4–6 plantas con balcones; skyline lejano en la niebla.
   Coches: tipo 'corte' (coche abierto por arriba, cortado.js, con sillas), 'turismo' (coche.js entero) y 'camion' (caja blanca sin marca).
   API: trazar(P, w, h, filas, t) -> {col, depth} · post(P, w, h, col, depth, t) -> Uint8 RGB (+ marcas ✗/✓) · camara(P, w, h)
   P = { pos, mira, fov, arriba, coches: [...], particulas, flechas: [{tris, col, a}], marcas2d: [{tipo:'x'|'v', p, a, r}], semaforo: {A, B} } */
const R = require('../reventon/cgi.js'), CO = require('../reventon/coche.js'), CT = require('./cortado.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a)), nrm = a => mul(a, 1 / (len(a) || 1));
const h2 = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453), h1 = x => fract(Math.sin(x * 91.3 + 7.1) * 43758.5453);
function n2(x, y) { const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  return mix(mix(h2(ix, iy), h2(ix + 1, iy), fx), mix(h2(ix, iy + 1), h2(ix + 1, iy + 1), fx), fy); }
const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * n2(x, y); n += a; a *= 0.5; x *= 2.03; y *= 2.03; } return s / n; };
function n3(x, y, z) { return (n2(x + z * 1.7, y - z * 0.6) + n2(y * 1.3 - z, z + x * 0.7)) * 0.5; }
function box3(dx, dy, dz) { const mx = dx > 0 ? dx : 0, my = dy > 0 ? dy : 0, mz = dz > 0 ? dz : 0; return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(dx, dy, dz), 0); }
const rbox = (x, y, z, bx, by, bz, r) => box3(Math.abs(x) - bx + r, Math.abs(y) - by + r, Math.abs(z) - bz + r) - r;
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

// ============================================================================ luz de media mañana (sol alto: sombras cortas)
const SOL = nrm([0.3, 2.3, -0.82]);
const SOLC = [3.1, 2.95, 2.72], CIELOAMB = [0.36, 0.46, 0.62], NIEBLA = [0.7, 0.77, 0.86];
function cielo(d) { const y = Math.max(d[1], -0.02), k = Math.pow(cl(y), 0.55);
  let c = [mix(0.74, 0.2, k), mix(0.81, 0.42, k), mix(0.9, 0.82, k)];
  const s = Math.max(dot(d, SOL), 0); c = add(c, mul([1.0, 0.95, 0.85], Math.pow(s, 2500) * 40 + Math.pow(s, 120) * 0.35 + Math.pow(s, 8) * 0.12));
  if (d[1] > 0.012) { const tc = 1400 / d[1], qx = d[0] * tc, qz = d[2] * tc, n = fbm(qx * 0.0011 + 3, qz * 0.0011 - 1, 5), a = sm(0.52, 0.72, n) * sm(0.012, 0.08, d[1]);
    if (a > 0) { const lit = 0.75 + 0.5 * sm(0.55, 0.8, fbm(qx * 0.0011 + 3.4, qz * 0.0011 - 0.7, 3)), nc = mul([1.05, 1.05, 1.08], lit); c = [mix(c[0], nc[0], a), mix(c[1], nc[1], a), mix(c[2], nc[2], a)]; } }
  return c; }
// skyline lejano (más allá de las manzanas modeladas): bloques por acimut, en la niebla
function skyline(d) { const az = Math.atan2(d[0], d[2]), e = Math.asin(cl(d[1], -1, 1)), b = Math.floor(az * 38), H = 0.025 + 0.07 * h1(b * 1.3) * h1(b * 0.7 + 3) + 0.02 * h1(Math.floor(az * 9));
  if (e > H) return null; const v = 0.75 + 0.25 * h1(b * 2.1), win = (fract(e * 900) < 0.4 && fract(az * 1900) < 0.5) ? 0.88 : 1; let c = [0.62 * v * win, 0.6 * v * win, 0.58 * v * win];
  const k = 0.55 + 0.3 * cl(1 - e / 0.12); return [mix(c[0], NIEBLA[0], k), mix(c[1], NIEBLA[1], k), mix(c[2], NIEBLA[2], k)]; }

// ============================================================================ plano de la ciudad
const A = 5, ACERA = 4, RB = 3, LIM = 9.5;                                  // semiancho de calzada, acera, radio del bordillo, línea de fachadas
function dAcera2(x, z) { const X = Math.abs(x) - A - RB, Z = Math.abs(z) - A - RB; return ((X > 0 && Z > 0) ? -Math.min(X, Z) : Math.hypot(Math.max(-X, 0), Math.max(-Z, 0))) - RB; }   // < 0 en la acera
const enCalle = (x, z) => dAcera2(x, z) > 0;
/* Suelo de la calzada en (x, z) visto con un píxel de fx × fz metros. */
function suelo(x, z, fx, fz, P) {
  const ax = Math.abs(x), az = Math.abs(z), g1 = fbm(x * 0.9, z * 0.9, 3), g2 = n2(x * 7.3, z * 7.3);
  const v = (0.85 + 0.25 * g1) * (fx > 0.04 ? 1 : 0.88 + 0.24 * n2(x * 55, z * 55)) * (0.94 + 0.12 * n2(x * 0.4 + 7, z * 0.4)), base = 0.1;
  let alb = [base * v, base * v, base * v * 1.04], spec = 0.25, rough = 14;
  const rem = fbm(x * 0.12 + 40, z * 0.12, 3); if (rem > 0.62) alb = alb.map(c => c * 0.82);                        // parches de asfalto
  const bord = dAcera2(x, z); alb = alb.map(c => c * (1 - 0.25 * sm(0.5, 0.05, bord)));                         // rigola junto al bordillo
  const lin = (d, ancho) => { const a = Math.max(ancho, fx); return sm(a * 0.5 + fx * 0.5, a * 0.5 - fx * 0.5, Math.abs(d)) * Math.min(1, ancho / a); };
  let m = 0;
  // eje de cada calle: continuo cerca del cruce, discontinuo lejos
  if (az > A + 0.3) { const disc = az > 22 ? (fract(z / 8) < 0.45 ? 1 : 0) : 1; m = Math.max(m, lin(x, 0.13) * disc); }
  if (ax > A + 0.3) { const disc = ax > 22 ? (fract(x / 8) < 0.45 ? 1 : 0) : 1; m = Math.max(m, lin(z, 0.13) * disc); }
  // pasos de cebra (bandas de 0,5 m) y líneas de detención
  if (az > 6.2 && az < 10.2 && ax < A - 0.3) m = Math.max(m, fract(x / 1.0 + 0.25) < 0.5 ? 1 : 0);
  if (ax > 6.2 && ax < 10.2 && az < A - 0.3) m = Math.max(m, fract(z / 1.0 + 0.25) < 0.5 ? 1 : 0);
  if (ax < A - 0.2 && Math.abs(az - 11) < 0.2 && (z < 0 ? x > 0 : x < 0)) m = Math.max(m, 1);
  if (az < A - 0.2 && Math.abs(ax - 11) < 0.2) m = Math.max(m, (x > 0 ? z > 0 : z < 0) ? 1 : 0);
  // tapa de alcantarilla
  { const mz = ((z + 30) % 30 + 30) % 30 - 15; if (Math.hypot(x - 3.2, mz) < 0.32) { alb = (Math.hypot(x - 3.2, mz) > 0.29 || fract((x + mz) * 9) < 0.5) ? [0.05, 0.05, 0.055] : [0.08, 0.08, 0.085]; spec = 0.3; rough = 40; } }
  if (m > 0) { const b = 0.75 * (0.9 + 0.1 * g2) * (0.85 + 0.15 * n2(x * 3, z * 3)); alb = alb.map(c => mix(c, b, cl(m))); spec = mix(spec, 0.4, cl(m)); }
  if (P && P.marcasGrid) { const k = huella(P, x, z); if (k > 0) { alb = alb.map(c => c * (1 - 0.85 * k)); spec = mix(spec, 0.35, k); } }
  return { alb, spec, rough };
}
function prepararMarcas(P) { if (!P.marcas || !P.marcas.length) return; const G = new Map(), cel = 2;
  for (const s of P.marcas) { const x0 = Math.min(s.a[0], s.b[0]) - s.w, x1 = Math.max(s.a[0], s.b[0]) + s.w, z0 = Math.min(s.a[1], s.b[1]) - s.w, z1 = Math.max(s.a[1], s.b[1]) + s.w;
    for (let i = Math.floor(x0 / cel); i <= Math.floor(x1 / cel); i++) for (let j = Math.floor(z0 / cel); j <= Math.floor(z1 / cel); j++) { const k = i + ',' + j; (G.get(k) || G.set(k, []).get(k)).push(s); } }
  P.marcasGrid = G; P.marcasCel = cel; }
function huella(P, x, z) { const L = P.marcasGrid.get(Math.floor(x / P.marcasCel) + ',' + Math.floor(z / P.marcasCel)); if (!L) return 0; let k = 0;
  for (const s of L) { const vx = s.b[0] - s.a[0], vz = s.b[1] - s.a[1], l2 = vx * vx + vz * vz || 1e-6, u = cl(((x - s.a[0]) * vx + (z - s.a[1]) * vz) / l2), dx = s.a[0] + vx * u - x, dz = s.a[1] + vz * u - z, d = Math.sqrt(dx * dx + dz * dz);
    if (d < s.w) k = Math.max(k, s.int * sm(s.w, s.w * 0.55, d) * (0.75 + 0.25 * n2(x * 9 + s.k, z * 9))); }
  return k; }

// ============================================================================ objetos estáticos (lista explícita, cada uno con su caja)
const OBJ = [];
// aceras: cuatro losas de 15 cm (una por cuadrante)
for (const sx of [-1, 1]) for (const sz of [-1, 1]) OBJ.push({ m: 'acera', caja: sx > 0 ? (sz > 0 ? [A - 0.1, -0.05, A - 0.1, 170, 0.16, 170] : [A - 0.1, -0.05, -170, 170, 0.16, -A + 0.1]) : (sz > 0 ? [-170, -0.05, A - 0.1, -A + 0.1, 0.16, 170] : [-170, -0.05, -170, -A + 0.1, 0.16, -A + 0.1]),
  f: (x, y, z) => { const d2 = dAcera2(x, z); return Math.max(d2, y - 0.15, -y - 0.05) * 0.98; } });
// manzanas: filas a lo largo de A (|x| de 9,5 a 21,5) y de B (|z| de 9,5 a 21,5, |x| > 21,5), 4–6 plantas, con balcones y casetón
const FACH = [[0.86, 0.8, 0.68], [0.8, 0.62, 0.42], [0.92, 0.9, 0.86], [0.74, 0.5, 0.36], [0.7, 0.72, 0.74], [0.88, 0.76, 0.52], [0.6, 0.66, 0.7]];
function edificio(x0, x1, z0, z1, k, eje) {   // eje: 'x' fachada a la calle A (normal ±x) · 'z' fachada a la calle B
  const pl = 4 + Math.floor(h1(k * 3.7) * 3), H = 4.2 + 3 * (pl - 1), col = FACH[Math.floor(h1(k * 5.3) * FACH.length)], teja = h1(k * 9.1) > 0.6;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2, sx = cx > 0 ? -1 : 1, sz = cz > 0 ? -1 : 1;
  const fach = eje === 'x' ? cx - sx * hx : cz - sz * hz;                         // coordenada de la fachada (hacia la calle)
  const cas = [cx + (h1(k) - 0.5) * hx * 0.8, cz + (h1(k + 1) - 0.5) * hz * 0.8];
  return { m: 'edif', col, teja, H, eje, fach, sgn: eje === 'x' ? sx : sz, k,
    caja: eje === 'x' ? [Math.min(x0, fach + sx * 0.9) - 0.05, -0.05, z0 - 0.05, Math.max(x1, fach + sx * 0.9) + 0.05, H + 3.2, z1 + 0.05] : [x0 - 0.05, -0.05, Math.min(z0, fach + sz * 0.9) - 0.05, x1 + 0.05, H + 3.2, Math.max(z1, fach + sz * 0.9) + 0.05],
    f: (x, y, z) => { let d = box3(Math.abs(x - cx) - hx, Math.abs(y - H / 2) - H / 2, Math.abs(z - cz) - hz);
      d = Math.max(d, -box3(Math.abs(x - cx) - hx + 0.3, Math.abs(y - H - 0.5) - 0.75, Math.abs(z - cz) - hz + 0.3));                     // pretil
      d = Math.min(d, box3(Math.abs(x - cas[0]) - 1.6, Math.abs(y - H - 1.2) - 1.3, Math.abs(z - cas[1]) - 1.4));                          // casetón de escalera
      // balcones: losa de 0,7 m con barandilla, cada 3,2 m y en cada planta desde la primera
      const along = eje === 'x' ? z : x, perp = (eje === 'x' ? x : z) - fach, s = eje === 'x' ? sx : sz, u = ((along % 3.2) + 3.2) % 3.2 - 1.6, fl = (y - 4.2) / 3, j = Math.round(fl), yb = 4.2 + j * 3;
      if (j >= 0 && j < pl - 1 && s * perp < 1.0 && s * perp > -0.2 && Math.abs(along - (eje === 'x' ? cz : cx)) < (eje === 'x' ? hz : hx) - 0.8) {
        const losa = box3(Math.abs(u) - 0.8, Math.abs(y - yb) - 0.06, Math.abs(s * perp - 0.35) - 0.35), bar = box3(Math.abs(u) - 0.8, Math.abs(y - yb - 0.5) - 0.5, Math.abs(s * perp - 0.68) - 0.02);
        d = Math.min(d, losa, bar); }
      return d; } };
}
{ let k = 0;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { let z = LIM; while (z < 150) { const L = 11 + Math.floor(h1(k * 2.9) * 3) * 3; OBJ.push(edificio(sx > 0 ? LIM : -LIM - 12, sx > 0 ? LIM + 12 : -LIM, sz > 0 ? z : -z - L, sz > 0 ? z + L : -z, k++, 'x')); z += L; } }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { let x = LIM + 12; while (x < 150) { const L = 11 + Math.floor(h1(k * 2.9) * 3) * 3; OBJ.push(edificio(sx > 0 ? x : -x - L, sx > 0 ? x + L : -x, sz > 0 ? LIM : -LIM - 12, sz > 0 ? LIM + 12 : -LIM, k++, 'z')); x += L; } } }
// árboles de alineación en las aceras
function arbol(x, z, k) { const r = 1.9 + 0.5 * h1(k * 4.1), hc = 4.4 + 0.6 * h1(k * 2.2);
  return { m: 'arbol', caja: [x - r - 0.8, -0.05, z - r - 0.8, x + r + 0.8, hc + r + 0.8, z + r + 0.8], k,
    f: (px, py, pz) => { const tr = Math.max(Math.hypot(px - x, pz - z) - 0.13 + 0.03 * (py / 3), py - hc + 0.5, -py);
      let c = Math.hypot((px - x) / 1.0, (py - hc) / 0.82, (pz - z) / 1.0) - r; for (const [ox, oy, oz] of [[0.9, -0.3, 0.4], [-0.7, 0.2, -0.8], [0.2, 0.5, -0.9]]) c = smin(c, Math.hypot(px - x - ox, py - hc - oy, pz - z - oz) - r * 0.65, 0.6);
      if (c < 1.2) c += 0.5 * (n3(px * 1.3, py * 1.3, pz * 1.3) - 0.5) + 0.18 * (n3(px * 4.1, py * 4.1, pz * 4.1) - 0.5);
      return Math.min(tr, c * 0.6); } }; }
{ let k = 0; for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const d = 14 + 9 * i; OBJ.push(arbol(s * 7.4, d, k++)); OBJ.push(arbol(s * 7.4, -d, k++)); OBJ.push(arbol(d, s * 7.4, k++)); OBJ.push(arbol(-d, s * 7.4, k++)); } }
// semáforos (sin texto) en las cuatro esquinas; cada cabeza mira al tráfico que llega
const SEMS = [{ x: 5.6, z: -9.2, mira: [0, -1], via: 'A' }, { x: -5.6, z: 9.2, mira: [0, 1], via: 'A' }, { x: 9.2, z: 5.6, mira: [1, 0], via: 'B' }, { x: -9.2, z: -5.6, mira: [-1, 0], via: 'B' }];
for (const s of SEMS) OBJ.push({ m: 'sem', s, caja: [s.x - 0.35, -0.05, s.z - 0.35, s.x + 0.35, 3.75, s.z + 0.35],
  f: (x, y, z) => { const px = x - s.x, pz = z - s.z, poste = Math.max(Math.hypot(px, pz) - 0.06, y - 3.1, -y);
    const u = px * s.mira[0] + pz * s.mira[1], v = px * s.mira[1] - pz * s.mira[0], cab = box3(Math.abs(u - 0.12) - 0.1, Math.abs(y - 3.2) - 0.42, Math.abs(v) - 0.15) - 0.02;
    let vis = 9; for (const ly of [3.47, 3.2, 2.93]) vis = Math.min(vis, Math.max(Math.abs(Math.hypot(v, y - ly) - 0.11) - 0.012, Math.abs(u - 0.27) - 0.05, -(y - ly) - 0.02));
    return Math.min(poste, cab, vis); } });

// ============================================================================ coches
const marcoCoche = R.marcoCoche, aLocal = R.aLocal, aMundo = R.aMundo, dirLocal = R.dirLocal, dirMundo = R.dirMundo;
function sdCamion(x, y, z) { const ax = Math.abs(x);
  const caja = box3(ax - 1.25, Math.abs(y - 2.15) - 1.4, Math.abs(z + 2.2) - 6.0) - 0.04, cab = box3(ax - 1.2, Math.abs(y - 1.7) - 1.15, Math.abs(z - 4.75) - 0.95) - 0.12;
  const chasis = box3(ax - 0.5, Math.abs(y - 0.62) - 0.15, Math.abs(z + 1.8) - 6.3), barra = box3(ax - 1.05, Math.abs(y - 0.52) - 0.08, Math.abs(z + 8.12) - 0.07) - 0.01, sop = box3(Math.abs(ax - 0.55) - 0.05, Math.abs(y - 0.65) - 0.12, Math.abs(z + 8.0) - 0.06);
  let d = Math.min(caja, cab, chasis, barra, sop); for (const wz of [4.6, -4.6, -5.95]) d = Math.min(d, Math.max(Math.hypot(y - 0.5, z - wz) - 0.5, ax - 1.22, 0.85 - ax)); return Math.max(d, -y); }
const CAJA_CAMION = [-1.4, -0.05, -8.4, 1.4, 3.7, 5.9];
let PARTE = 0;
function sdCoche(c, x, y, z) {
  if (c.tipo === 'camion') { PARTE = 0; return sdCamion(x, y, z); }
  const E = c.E || {}; let d; if (c.tipo === 'corte') d = CT.sdCorte(x, y, z, E); else if (E.frontal) { const [xq, yq, zq, k] = CT.hundir(x, y, z, E); d = CO.sdCarroceria(xq, yq, zq, E) * k; } else d = CO.sdCarroceria(x, y, z, E); PARTE = 0; const idc = c.tipo === 'corte' ? CT.K.id : CO.C.id;
  for (let k = 0; k < 4; k++) { const [wx, wz] = CO.RUEDAS[k]; const lb = Math.max(Math.abs(x - wx) - 0.25, Math.abs(z - wz) - 0.45, y - 0.75); if (lb > d) continue;
    const dr = c.simple ? Math.max(Math.hypot(y - CO.DIM.R, z - wz) - CO.DIM.R, Math.abs(Math.abs(x) - Math.abs(wx)) - 0.1) : CO.sdRueda(k, x, y, z, E); if (dr < d) { d = dr; PARTE = k + 1; } }
  if (!PARTE) { if (c.tipo === 'corte') CT.K.id = idc; else CO.C.id = idc; }
  return d; }
function rayCaja(o, d, b) { let t0 = 0, t1 = 1e9; for (let k = 0; k < 3; k++) { const inv = 1 / (Math.abs(d[k]) > 1e-12 ? d[k] : 1e-12); let ta = (b[k] - o[k]) * inv, tb = (b[k + 3] - o[k]) * inv; if (ta > tb) { const q = ta; ta = tb; tb = q; } t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return null; } return [t0, t1]; }
function marchar(f, o, d, t0, t1, eps, n = 160) { let t = t0; for (let i = 0; i < n && t < t1; i++) { const s = f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (s < eps) return t; t += Math.max(s * 0.9, eps * 0.5); } return -1; }
function normalDe(f, q, e) { const a = f(q[0] + e, q[1], q[2]) - f(q[0] - e, q[1], q[2]), b = f(q[0], q[1] + e, q[2]) - f(q[0], q[1] - e, q[2]), c = f(q[0], q[1], q[2] + e) - f(q[0], q[1], q[2] - e); return nrm([a, b, c]); }
const cajaDe = c => c.tipo === 'camion' ? CAJA_CAMION : CT.CAJA;
function rayoCoche(c, o, d, tmax, eps) { const M = c.M, lo = aLocal(M, o), ld = dirLocal(M, d), b = rayCaja(lo, ld, cajaDe(c)); if (!b || b[0] > tmax) return -1;
  return marchar((x, y, z) => sdCoche(c, x, y, z), lo, ld, Math.max(b[0], 0), Math.min(b[1], tmax), eps, 220); }
function prepararCoches(P) { for (const c of P.coches) if (!c.M) { c.M = marcoCoche(c); const ctr = aMundo(c.M, c.tipo === 'camion' ? [0, 1.8, -1.3] : [0, 0.7, 0]); c.bs = [ctr[0], ctr[1], ctr[2], c.tipo === 'camion' ? 8.5 : 2.6]; } }

// ============================================================================ sombras y oclusión
function sombraSol(P, q, saltar) {
  let s = 1; const d = SOL;
  for (const c of P.coches) { if (c === saltar) continue; const M = c.M, lo = aLocal(M, q), ld = dirLocal(M, d), b = rayCaja(lo, ld, cajaDe(c)); if (!b) continue;
    let t = Math.max(b[0], 0.015); for (let i = 0; i < 56 && t < b[1]; i++) { const h = sdCoche(c, lo[0] + ld[0] * t, lo[1] + ld[1] * t, lo[2] + ld[2] * t); if (h < 0.0015) return 0; s = Math.min(s, 12 * h / t); t += Math.max(h, 0.012); } }
  for (const e of OBJ) { if (e.m === 'acera') continue; const b = rayCaja(q, d, e.caja); if (!b) continue; let t = Math.max(b[0], 0.02);
    for (let i = 0; i < 48 && t < b[1]; i++) { const h = e.f(q[0] + d[0] * t, q[1] + d[1] * t, q[2] + d[2] * t); if (h < 0.002) return e.m === 'arbol' ? 0.12 : 0; s = Math.min(s, (e.m === 'arbol' ? 4 : 10) * h / t); t += Math.max(h, 0.03); } }
  return cl(s); }
function aoSuelo(P, q) { let k = 1; for (const c of P.coches) { const dx = q[0] - c.x, dz = q[2] - c.z; if (dx * dx + dz * dz > 80) continue; const l = aLocal(c.M, [q[0], 0, q[2]]);
  if (c.tipo === 'camion') { const d = box3(Math.abs(l[0]) - 1.2, 0, Math.abs(l[2] + 1.2) - 6.8); k *= 1 - 0.6 * sm(0.9, -0.1, d); continue; }
  const d = box3(Math.abs(l[0]) - 0.82, 0, Math.abs(l[2]) - 2.0); k *= 1 - 0.75 * sm(0.6, -0.15, d); } return k; }
function entorno(r) { if (r[1] >= 0) return skyline(r) || cielo(r); const k = cl(-r[1] * 3); return [mix(0.4, 0.13, k), mix(0.41, 0.13, k), mix(0.42, 0.14, k)]; }

// ============================================================================ sombreado
function luz(P, q, n, d, m, ao, saltar) {   // luz directa del sol, cielo con oclusión, especular y reflejo del entorno
  const ndl = Math.max(dot(n, SOL), 0), sh = ndl > 0 ? sombraSol(P, add(q, mul(n, 0.012)), saltar) : 0, sky = 0.5 + 0.5 * n[1];
  const col = [0, 0, 0]; for (let k = 0; k < 3; k++) col[k] = m.alb[k] * (SOLC[k] * ndl * sh * 0.85 + CIELOAMB[k] * sky * ao * 1.1 + [0.2, 0.19, 0.16][k] * (0.5 - 0.5 * n[1]) * ao);
  const v = mul(d, -1), hv = nrm(add(SOL, v)), ro = m.rough || 40, sp = Math.pow(Math.max(dot(n, hv), 0), ro) * (m.spec || 0) * sh * ndl * 0.12 * (ro + 8) / 25;   // brillo normalizado: lo mate no destella
  for (let k = 0; k < 3; k++) col[k] += sp * SOLC[k] * 0.6;
  const rd = dot(d, n), r = sub(d, mul(n, 2 * rd)), fres = Math.pow(1 - Math.max(0, -rd), 5), kr = (m.coat || 0) * (0.04 + 0.9 * fres);
  if (kr > 0.005) { const env = entorno(r); for (let k = 0; k < 3; k++) col[k] = col[k] * (1 - kr * 0.6) + env[k] * kr * ao; }
  if (m.emit) for (let k = 0; k < 3; k++) col[k] += m.emit[k];
  return col; }
function sombrearCoche(P, c, q, d) {
  const M = c.M, l = aLocal(M, q), f = (x, y, z) => sdCoche(c, x, y, z); f(l[0], l[1], l[2]); const parte = PARTE, id = c.tipo === 'corte' ? CT.K.id : CO.C.id;
  const nl = normalDe(f, l, 0.002), n = nrm(dirMundo(M, nl)), E = c.E || {};
  let m; if (c.tipo === 'camion') m = matCamion(l, nl, c);
  else if (parte === 0) { const EE = Object.assign({}, E, { color: c.color || E.color }); m = c.tipo === 'corte' ? CT.material(id, l[0], l[1], l[2], nl, EE) : CO.material(id, l[0], l[1], l[2], nl, EE); }
  else m = c.simple ? { alb: [0.04, 0.04, 0.045], spec: 0.3, rough: 20, coat: 0 } : CO.materialRueda(parte - 1, l[0], l[1], l[2], E);
  let ao = 1; { let o = 0, wgt = 1; for (let i = 1; i <= 5; i++) { const hh = 0.04 * i, dd = f(l[0] + nl[0] * hh, l[1] + nl[1] * hh, l[2] + nl[2] * hh); o += (hh - dd) * wgt; wgt *= 0.6; } ao = cl(1 - 3.0 * o, 0.2, 1); }
  if (c.tipo === 'corte' && l[1] < 0.98 && Math.abs(l[0]) < 0.8 && l[2] > CT.HAB.z0 && l[2] < CT.HAB.z1) ao *= mix(0.55, 1, cl((l[1] - 0.3) / 0.7));    // el habitáculo recibe menos cielo
  ao *= mix(0.55, 1, cl(q[1] / 0.45 + 0.3 * n[1]));
  return luz(P, q, n, d, m, ao, null); }
function matCamion(l, n, c) { const [x, y, z] = l, ax = Math.abs(x);
  if (y < 0.85 && (Math.abs(z - 4.6) < 0.55 || Math.abs(z + 4.6) < 0.55 || Math.abs(z + 5.95) < 0.55) && ax > 0.85) return { alb: [0.03, 0.03, 0.035], spec: 0.3, rough: 20, coat: 0 };
  if (y < 0.78) return { alb: [0.05, 0.05, 0.055], spec: 0.4, rough: 30, coat: 0.1 };
  if (z < -8.1 && n[2] < -0.5) { if (y > 0.85 && y < 1.15 && ax > 0.9) return { alb: [0.3, 0.02, 0.02], spec: 2, rough: 300, coat: 0.8, emit: [0.4, 0.02, 0.02] };
    if (Math.abs(x) < 0.012 || ax > 1.2 || Math.abs(ax - 0.62) < 0.02 && Math.abs(y - 2.0) < 0.5) return { alb: [0.35, 0.36, 0.38], spec: 0.8, rough: 60, coat: 0.3 }; }
  if (z > 3.8 && y > 1.7 && y < 2.6 && (n[2] > 0.5 || (ax > 1.15 && z > 4.3))) return { alb: [0.02, 0.025, 0.03], spec: 2, rough: 500, coat: 1 };
  return { alb: c.color || [0.86, 0.87, 0.89], spec: 0.6, rough: 60, coat: 0.3 }; }
function sombrearObj(P, e, q, d, pix, T) {
  const n = normalDe(e.f, q, e.m === 'arbol' ? 0.03 : 0.004); let m;
  if (e.m === 'acera') { const d2 = dAcera2(q[0], q[2]), bord = d2 > -0.28 || q[1] < 0.13, tile = (pix * T > 0.05) ? 0.5 : ((fract(q[0] / 0.4) < 0.05 || fract(q[2] / 0.4) < 0.05) ? 0 : 1), g = 0.9 + 0.15 * n2(q[0] * 3, q[2] * 3);
    m = bord ? { alb: [0.52 * g, 0.51 * g, 0.49 * g], spec: 0.2, rough: 15 } : { alb: [0.44 * g * (0.82 + 0.18 * tile), 0.42 * g * (0.82 + 0.18 * tile), 0.4 * g * (0.82 + 0.18 * tile)], spec: 0.1, rough: 10 }; }
  else if (e.m === 'edif') { const top = n[1] > 0.7, y = q[1];
    if (top) { m = y > e.H + 1.9 ? { alb: [0.5, 0.5, 0.48], spec: 0.1, rough: 10 } : (e.teja && y > e.H - 0.3 && y < e.H + 0.05 ? { alb: [0.55 * (0.85 + 0.2 * n2(q[0] * 2, q[2] * 6)), 0.26, 0.17], spec: 0.15, rough: 12 } : { alb: [0.46 + 0.06 * n2(q[0], q[2]), 0.45, 0.43], spec: 0.08, rough: 8 }); }
    else { const along = Math.abs(n[0]) > 0.5 ? q[2] : q[0], fx = fract(along / 3.2), fy = (y - 4.2) / 3, fyy = fract(fy), out = (e.eje === 'x' ? (q[0] - e.fach) : (q[2] - e.fach)) * e.sgn;
      if (out > 0.05) { m = { alb: e.col.map(c => c * 0.92), spec: 0.2, rough: 12 }; if (out > 0.6 && y > Math.round(fy) * 3 + 4.3) m = { alb: e.col.map(c => c * 0.55), spec: 0.6, rough: 60, coat: 0.15 }; }   // balcón y barandilla
      else if (y < 4.0) { const esc = fract(along / 6.4) < 0.82 && y > 0.4 && y < 3.4; m = esc ? { alb: [0.03, 0.035, 0.04], spec: 1.5, rough: 300, coat: 0.7 } : { alb: e.col.map(c => c * 0.7), spec: 0.1, rough: 10 }; }   // bajos con escaparates
      else if (fx > 0.3 && fx < 0.7 && fyy > 0.15 && fyy < 0.82 && y < e.H - 0.5) { m = { alb: [0.04, 0.05, 0.065], spec: 1.6, rough: 300, coat: 0.6 }; if (fx < 0.33 || fx > 0.67 || fyy < 0.18) m = { alb: [0.85, 0.85, 0.83], spec: 0.3, rough: 20 }; }
      else m = { alb: e.col.map(c => c * (0.9 + 0.12 * n2(q[1] * 0.7, along * 0.7))), spec: 0.08, rough: 8 }; } }
  else if (e.m === 'arbol') { const tronco = q[1] < 3.6 && Math.hypot(q[0] - e.caja[0] - (e.caja[3] - e.caja[0]) / 2, q[2] - e.caja[2] - (e.caja[5] - e.caja[2]) / 2) < 0.3;
    if (tronco) m = { alb: [0.16, 0.12, 0.09], spec: 0.05, rough: 8 }; else { const v = n3(q[0] * 3, q[1] * 3, q[2] * 3), s = h1(e.k); m = { alb: [0.07 + 0.06 * v + 0.03 * s, 0.15 + 0.09 * v, 0.04 + 0.02 * v], spec: 0.15, rough: 12 }; } }
  else { const s = e.s, est = (P.semaforo || {})[s.via] || 'verde', u = (q[0] - s.x) * s.mira[0] + (q[2] - s.z) * s.mira[1], v = (q[0] - s.x) * s.mira[1] - (q[2] - s.z) * s.mira[0];
    m = { alb: [0.06, 0.065, 0.07], spec: 0.6, rough: 60, coat: 0.2 };
    if (u > 0.2 && Math.abs(v) < 0.1) { const cols = { rojo: [3.47, [6, 0.25, 0.1]], ambar: [3.2, [6, 2.6, 0.1]], verde: [2.93, [0.3, 5, 1.6]] };
      for (const [k, [ly, ce]] of Object.entries(cols)) if (Math.abs(q[1] - ly) < 0.1) m = k === est ? { alb: [0.1, 0.1, 0.1], spec: 1, rough: 100, coat: 0.5, emit: ce } : { alb: [0.08, 0.08, 0.08], spec: 1.5, rough: 200, coat: 0.6, emit: ce.map(c => c * 0.012) }; } }
  let ao = 1; if (e.m !== 'arbol') { let o = 0, wgt = 1; for (let i = 1; i <= 3; i++) { const hh = 0.12 * i, dd = e.f(q[0] + n[0] * hh, q[1] + n[1] * hh, q[2] + n[2] * hh); o += (hh - dd) * wgt; wgt *= 0.6; } ao = cl(1 - 1.6 * o, 0.3, 1); }
  else ao = 0.55 + 0.45 * cl((q[1] - 3) / 3);
  if (e.m === 'acera') ao *= aoSuelo(P, q);
  return luz(P, q, n, d, m, ao, null); }

// ============================================================================ trazado
function prepararMundo(P) { prepararCoches(P); if (P.marcas && !P.marcasGrid) prepararMarcas(P); }
function rayoMundo(P, o, d, pix) {
  let T = 1e9, tipo = 0, quien = null;
  for (const c of P.coches) { const s = c.bs, vx = s[0] - o[0], vy = s[1] - o[1], vz = s[2] - o[2], tp = vx * d[0] + vy * d[1] + vz * d[2], q2 = vx * vx + vy * vy + vz * vz - tp * tp; if (q2 > s[3] * s[3] || tp + s[3] < 0) continue;
    const th = rayoCoche(c, o, d, T, Math.max(0.0008, tp * pix * 0.5)); if (th > 0 && th < T) { T = th; tipo = 2; quien = c; } }
  for (const e of OBJ) { const b = rayCaja(o, d, e.caja); if (!b || b[0] > T) continue; const th = marchar(e.f, o, d, b[0], Math.min(b[1], T), Math.max(0.002, b[0] * pix * 0.6), e.m === 'arbol' ? 110 : 90); if (th > 0 && th < T) { T = th; tipo = 3; quien = e; } }
  if (d[1] < -1e-6) { const tg = -o[1] / d[1]; if (tg < T) { T = tg; tipo = 1; } }
  let c, prof = 1e5;
  if (!tipo) c = skyline(d) || cielo(d);
  else { const q = add(o, mul(d, T)); prof = T;
    if (tipo === 1) { const ay = Math.max(Math.abs(d[1]), 0.02), fpx = T * pix, fz = fpx / ay * Math.abs(d[2]) + fpx, fx = fpx / ay * Math.abs(d[0]) + fpx;
      const S = suelo(q[0], q[2], fx, fz, P), sh = sombraSol(P, [q[0], 0.003, q[2]], null), ao = aoSuelo(P, q), ndl = SOL[1];
      c = S.alb.map((a, k) => a * (SOLC[k] * ndl * sh * 0.85 + CIELOAMB[k] * ao * 1.05));
      if (S.spec > 0.1) { const r = [d[0], -d[1], d[2]], hv = nrm(add(SOL, mul(d, -1))), sp = Math.pow(Math.max(hv[1], 0), 60) * S.spec * 0.12 * sh, fres = Math.pow(1 - ay, 5) * 0.12; const env = cielo(r); for (let k = 0; k < 3; k++) c[k] += sp * SOLC[k] + env[k] * fres * S.spec; } }
    else if (tipo === 2) c = sombrearCoche(P, quien, q, d);
    else c = sombrearObj(P, quien, q, d, pix, T);
    const kf = 1 - Math.exp(-T / 900); c = [mix(c[0], NIEBLA[0], kf), mix(c[1], NIEBLA[1], kf), mix(c[2], NIEBLA[2], kf)]; }
  return { c, prof };
}
function trazar(P, w, h, filas, t) {
  const C = R.camara(P, w, h), col = new Float32Array(w * filas.length * 3), depth = new Float32Array(w * filas.length), o = C.pos; prepararMundo(P);
  for (let jj = 0; jj < filas.length; jj++) { const j = filas[jj]; for (let i = 0; i < w; i++) {
    const { c, prof } = rayoMundo(P, o, C.rayo(i, j), C.pix), k3 = 3 * (jj * w + i); col[k3] = c[0]; col[k3 + 1] = c[1]; col[k3 + 2] = c[2]; depth[jj * w + i] = prof; } }
  return { col, depth };
}
// ============================================================================ post: el de reventon (partículas, flechas, resplandor, tono) + marcas ✗/✓ ancladas
function post(P, w, h, col, depth, t) {
  const out = R.post(Object.assign({}, P, { cruz: 0 }), w, h, col, depth, t), C = R.camara(P, w, h), s = h / 1920;
  for (const M of P.marcas2d || []) { const p = C.proy(M.p); if (!p || !(M.a > 0)) continue; marca(out, w, h, p[0] + (M.ox || 0) * s, p[1] + (M.oy || 0) * s, (M.r || 34) * s, M.tipo, M.a, s); }
  return out; }
function marca(out, w, h, cx, cy, R0, tipo, a, s) {   // «✗» roja o «✓» verde discretas, con sombra suave para leerse sobre cualquier fondo
  const th = Math.max(2, R0 * 0.26), C2 = tipo === 'x' ? [232, 34, 38] : [40, 200, 90];
  const segs = tipo === 'x' ? [[-1, -1, 1, 1], [-1, 1, 1, -1]].map(v => v.map(k => k * R0 * 0.72)) : [[-0.85, 0.05, -0.3, 0.62], [-0.3, 0.62, 0.9, -0.62]].map(v => v.map(k => k * R0));
  const ext = R0 + th * 3;
  for (let j = Math.floor(cy - ext); j <= cy + ext; j++) for (let i = Math.floor(cx - ext); i <= cx + ext; i++) { if (i < 0 || j < 0 || i >= w || j >= h) continue;
    const u = i + 0.5 - cx, v = j + 0.5 - cy; let dd = 1e9; for (const [x0, y0, x1, y1] of segs) { const vx = x1 - x0, vy = y1 - y0, tt = cl(((u - x0) * vx + (v - y0) * vy) / (vx * vx + vy * vy)); dd = Math.min(dd, Math.hypot(u - x0 - vx * tt, v - y0 - vy * tt)); }
    const k = 3 * (j * w + i), som = cl(th / 2 + 4 * s - dd) * a * 0.5, c = cl(th / 2 + 0.5 - dd) * a;
    for (let q = 0; q < 3; q++) out[k + q] = out[k + q] * (1 - som * 0.55); for (let q = 0; q < 3; q++) out[k + q] = mix(out[k + q], C2[q], c); } }
module.exports = { trazar, rayoMundo, prepararMundo, post, camara: R.camara, marcoCoche, aLocal, aMundo, dirMundo, dirLocal, sdCoche, prepararCoches, SOL, OBJ, dAcera2, enCalle, SEMS, CAJA_CAMION };
