'use strict';
/* CONDUCTOR DE NOCHE (SDF en METROS, ejes del coche), reutilizable: el ocupante de vaho/cabina.js con camisa y una cabeza detallada para
   planos cercanos (cuencas, globos oculares con iris, párpados que se cierran, cejas, nariz, labios, pómulos, orejas, pelo corto y barba
   de un día). La cabeza cabecea (o.cabeceo, rad, + hacia delante), los ojos se cierran (o.ojos 0 abiertos .. 1 cerrados) y las manos
   pueden soltar el volante (o.manos = [izq|null, dcha|null] en coordenadas del coche).
     conductor(op) -> ocupante para S.ocupantes de cabina.js (usa los ganchos o.sd y o.mat) */
const CB = require('../vaho/cabina.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const sdEll = (x, y, z, a, b, c) => { const k0 = Math.hypot(x / a, y / b, z / c), k1 = Math.hypot(x / (a * a), y / (b * b), z / (c * c)) + 1e-12; return k0 * (k0 - 1) / k1; };
const h3 = (x, y, z) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
function n3(x, y, z) { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let fx = x - ix, fy = y - iy, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const a = mix(mix(h3(ix, iy, iz), h3(ix + 1, iy, iz), fx), mix(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), fx), fy), b = mix(mix(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), fx), mix(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), fx), fy); return mix(a, b, fz); }
const lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const OJO = [0.0315, 0.016, 0.068], RO = 0.0118;                   // centro de cada globo ocular (x con signo) y radio
function marcoCabeza(G, q) { let a = [q[0] - G.cabeza[0], q[1] - G.cabeza[1], q[2] - G.cabeza[2]]; if (G.cb) { const c = Math.cos(G.cb), s = Math.sin(G.cb); a = [a[0], a[1] * c + a[2] * s, a[2] * c - a[1] * s]; } return a; }
// ids propios: 50 piel de la cara · 51 esclerótica/iris · 52 labios · 53 cejas · 54 pelo · 55 párpado
function sdCabeza(o, a) {
  const [x, y, z] = a, ax = Math.abs(x);
  let d = sdEll(x, y - 0.004, z + 0.004, 0.077, 0.098, 0.09), id = 50;                                                    // cráneo
  d = smin(d, sdEll(x, y + 0.052, z - 0.02, 0.058, 0.058, 0.07), 0.03);                                                    // mandíbula
  d = smin(d, sdEll(x, y + 0.088, z - 0.045, 0.024, 0.018, 0.022), 0.02);                                                  // mentón
  d = smin(d, sdEll(ax - 0.04, y + 0.008, z - 0.058, 0.026, 0.02, 0.022), 0.02);                                           // pómulos
  d = smin(d, sdEll(x, y - 0.03, z - 0.074, 0.05, 0.012, 0.02), 0.015);                                                    // arco de las cejas
  d = smax(d, -sdEll(ax - OJO[0], y - OJO[1], z - OJO[2] - 0.004, 0.019, 0.014, 0.014), 0.008);                            // cuencas
  // nariz: puente + punta + aletas
  const nz = smin(sdEll(x, y + 0.004, z - 0.083, 0.011, 0.026, 0.014), sdEll(x, y + 0.024, z - 0.094, 0.013, 0.011, 0.012), 0.01);
  d = smin(d, smin(nz, sdEll(ax - 0.011, y + 0.027, z - 0.086, 0.008, 0.007, 0.008), 0.006), 0.01);
  // labios (superior e inferior) y comisuras hundidas
  const lab = Math.min(sdEll(x, y + 0.046, z - 0.086, 0.021, 0.0055, 0.009), sdEll(x, y + 0.056, z - 0.083, 0.019, 0.0065, 0.009));
  if (lab < d + 0.004) { const dl = smin(d, lab, 0.006); if (lab < d - 0.0005) id = 52; d = dl; }
  d = smax(d, -sdEll(x, y + 0.0505, z - 0.094, 0.018, 0.0012, 0.006), 0.002);
  for (const s of [-1, 1]) d = smin(d, sdEll(x - s * 0.077, y + 0.004, z + 0.004, 0.011, 0.026, 0.017), 0.008);        // orejas
  // globos oculares y párpados (el superior baja con o.ojos)
  for (const s of [-1, 1]) { const ex = x - s * OJO[0], ey = y - OJO[1], ez = z - OJO[2], r = Math.hypot(ex, ey, ez);
    const glob = r - RO; if (glob < d) { d = glob; id = 51; }
    const cierre = o.ojos || 0, corte = mix(0.0045, -0.0105, cierre);                                                        // altura del borde del párpado superior
    const sup = Math.max(r - RO - 0.0017, -(r - RO + 0.0004), corte - ey, -ez - 0.004); if (sup < d) { d = sup; id = 55; }
    const inf = Math.max(r - RO - 0.0013, -(r - RO + 0.0004), ey + 0.0072, -ez - 0.004); if (inf < d) { d = inf; id = 55; } }
  // pelo corto: casquete sobre el cráneo con nacimiento en la frente, por encima de las orejas y en la nuca
  let hl = mix(-0.06, 0.047, sm(-0.035, 0.05, z)) + 0.012 * Math.cos(x * 40) * sm(0.03, 0.06, z); if (ax > 0.06 && z > -0.03 && z < 0.045) hl = Math.max(hl, 0.018 - 0.4 * Math.max(0, z - 0.02));
  const pelo = Math.max(sdEll(x, y - 0.012, z + 0.006, 0.0835, 0.104, 0.097), hl - y);
  const pel2 = pelo + 0.002 * (n3(x * 260, y * 260, z * 260) - 0.5);
  if (pel2 < d) { d = pel2; id = 54; }
  return { d, id };
}
function sdConductor(G, o, q, dmax) {
  const r = CB.sdOcupante(G, o, q, dmax); let { d, id } = r;
  const a = marcoCabeza(G, q); if (Math.hypot(a[0], a[1], a[2]) - 0.14 > d) return { d, id };
  const c = sdCabeza(o, a); if (c.d < d) { d = c.d; id = c.id; }
  // cuello de la camisa
  return { d, id };
}
function matConductor(o, G, id, q, n) {
  if (id < 50 && id !== 40 && id !== 42) return CB.materialOcupante(o, G, id, q, n);
  const a = marcoCabeza(G, q), [x, y, z] = a;
  if (id === 40) { const t = 0.94 + 0.06 * Math.sin(q[1] * 900) * Math.sin(q[0] * 700), cuadro = (fract(q[0] * 18) < 0.1 || fract(q[1] * 18) < 0.1) ? 0.86 : 1; return { alb: o.camisa.map(c => c * t * cuadro), spec: 0.25, rough: 14, coat: 0.02 }; }
  if (id === 51) { const s = x > 0 ? 1 : -1, e = [x - s * OJO[0], y - OJO[1], z - OJO[2]], fw = e[2] / RO, rr = Math.hypot(e[0], e[1]);
    if (fw > 0.6 && rr < 0.0052) { if (rr < 0.0024) return { alb: [0.01, 0.008, 0.007], spec: 3, rough: 900, coat: 1 }; const v = 0.75 + 0.25 * Math.sin(Math.atan2(e[1], e[0]) * 23); return { alb: [0.16 * v, 0.09 * v, 0.045 * v], spec: 3, rough: 900, coat: 1 }; }
    return { alb: [0.68, 0.62, 0.58], spec: 2.2, rough: 600, coat: 0.9 }; }
  if (id === 52) return { alb: [0.5, 0.24, 0.2], spec: 0.8, rough: 70, coat: 0.15, piel: true };
  if (id === 54) { const v = 0.8 + 0.4 * n3(q[0] * 300, q[1] * 80, q[2] * 300); return { alb: o.pelo.map(c => c * v), spec: 0.9, rough: 70, coat: 0.15 }; }
  if (id === 55) { const borde = Math.abs(y - OJO[1] - mix(0.0045, -0.0105, o.ojos || 0)) < 0.0012 ? 0.45 : 1; return { alb: o.piel.map(c => c * 0.93 * borde), spec: 0.4, rough: 30, coat: 0.05, piel: true }; }
  // piel: tono con variación (mejillas algo rojas, barba de un día en mentón y mejillas bajas), cejas pintadas
  const P = o.piel; let alb = P.map(c => c * (0.93 + 0.12 * n3(q[0] * 90, q[1] * 90, q[2] * 90)));
  if (id === 50) {
    const mej = Math.exp(-((Math.abs(x) - 0.042) ** 2 + (y + 0.012) ** 2) / 0.0004) * (z > 0.04 ? 1 : 0); alb = [alb[0] * (1 + 0.12 * mej), alb[1] * (1 - 0.05 * mej), alb[2] * (1 - 0.04 * mej)];
    const barba = sm(-0.02, -0.04, y) * (z > 0.0 ? 1 : 0) * (1 - Math.exp(-((y + 0.05) ** 2) / 0.0002 - (x * x) / 0.0006) * 0.7), pt = h3(Math.floor(q[0] * 2500), Math.floor(q[1] * 2500), Math.floor(q[2] * 2500)) > 0.55 ? 1 : 0.3;
    alb = alb.map(c => c * (1 - 0.32 * barba * pt));
    const ceja = Math.abs(y - 0.034 - 0.004 * Math.cos((Math.abs(x) - 0.031) * 60) + 0.003 * (Math.abs(x) - 0.031) * 40 * 0) < 0.0026 - 0.06 * Math.max(0, Math.abs(Math.abs(x) - 0.031) - 0.008) && Math.abs(Math.abs(x) - 0.031) < 0.019 && z > 0.05;
    if (ceja) return { alb: lerp(o.pelo, alb, 0.35), spec: 0.2, rough: 10 }; }
  return { alb, spec: 0.45, rough: 35, coat: 0.06, piel: true };
}
const BASE = Object.assign({}, CB.OCUP.conductor, { abrigo: [0.5, 0.62, 0.8], camisa: [0.5, 0.62, 0.8], bufanda: null, gorro: null, pelo: [0.07, 0.05, 0.04], piel: [0.58, 0.4, 0.31], sinCabeza: true, resp: 4.2 });
function conductor(op = {}) { return Object.assign({}, BASE, op, { sd: sdConductor, mat: matConductor }); }
module.exports = { conductor, sdCabeza, marcoCabeza, OJO };
