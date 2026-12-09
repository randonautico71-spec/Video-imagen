'use strict';
/* REVENTÓN · CGI REALISTA DE DÍA EN AUTOVÍA (SDF / ray marching por CPU), con el acabado del tema TRÁFICO (barniz que refleja el
   entorno, cristales oscuros, oclusión ambiental) a pleno sol de media mañana. Unidades: METROS. Ejes: X derecha de la calzada,
   Y arriba, Z sentido de la marcha (mundo «zurdo»: la cámara usa derecha = Y × adelante).
   Sección (de izquierda a derecha, x en m):  calzada contraria [-17, -10] · mediana [-9, -1] con biondas a -1,4 y -8,6 y adelfas en -5
     · arcén interior [-1, 0] · carriles [0, 3,5] y [3,5, 7] (líneas: continua en 0,15, discontinua 9 m / 12 m en 3,5, continua en 6,9)
     · arcén [7, 9,5] · grava y tierra [9,5, 12,5] · hierba seca y campo [> 12,5] · hitos de arista cada 50 m en x 9,7 · panel azul sin texto.
   API: trazar(P, w, h, filas, t) -> {col, depth} (lineal, HDR) · post(P, w, h, col, depth, t) -> Uint8 RGB · camara(P, w, h)
   P = { pos, mira, fov, coches: [{ x, z, yaw, roll, pitch, alt, E (estado de coche.js), heroe, color, tipo: 'turismo'|'camion' }],
         marcas: [segmentos], particulas: [{ p, r, col, a, tipo }], flechas: [...], cruz: 0..1, interior, blurZ } */
const CO = require('./coche.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a)), nrm = a => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const h2 = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453), h1 = x => fract(Math.sin(x * 91.3 + 7.1) * 43758.5453);
function n2(x, y) { const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  return mix(mix(h2(ix, iy), h2(ix + 1, iy), fx), mix(h2(ix, iy + 1), h2(ix + 1, iy + 1), fx), fy); }
const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * n2(x, y); n += a; a *= 0.5; x *= 2.03; y *= 2.03; } return s / n; };
function box3(dx, dy, dz) { const mx = dx > 0 ? dx : 0, my = dy > 0 ? dy : 0, mz = dz > 0 ? dz : 0; return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(dx, dy, dz), 0); }

// ============================================================================ luz de media mañana
const SOL = nrm([0.62, 1.05, -0.32]);                         // alto y lateral (desde la derecha y algo por detrás): sombras cortas
const SOLC = [3.1, 2.95, 2.7], CIELOAMB = [0.36, 0.46, 0.62], NIEBLA = [0.66, 0.74, 0.84];
function cielo(d) { const y = Math.max(d[1], -0.02), k = Math.pow(cl(y), 0.55);
  let c = [mix(0.72, 0.2, k), mix(0.8, 0.42, k), mix(0.9, 0.82, k)];
  const s = Math.max(dot(d, SOL), 0); c = add(c, mul([1.0, 0.95, 0.85], Math.pow(s, 2500) * 40 + Math.pow(s, 120) * 0.35 + Math.pow(s, 8) * 0.12));
  // nubes de buen tiempo (cúmulos) en una capa a 1,4 km
  if (d[1] > 0.012) { const tc = 1400 / d[1], qx = d[0] * tc, qz = d[2] * tc, n = fbm(qx * 0.0011 + 3, qz * 0.0011 - 1, 5), a = sm(0.52, 0.72, n) * sm(0.012, 0.08, d[1]);
    if (a > 0) { const lit = 0.75 + 0.5 * sm(0.55, 0.8, fbm(qx * 0.0011 + 3.4, qz * 0.0011 - 0.7, 3)), nc = mul([1.05, 1.05, 1.08], lit); c = [mix(c[0], nc[0], a), mix(c[1], nc[1], a), mix(c[2], nc[2], a)]; } }
  return c; }
// colinas lejanas (telón): altura angular del horizonte según el acimut, con olivares y monte bajo
function colina(d) { const az = Math.atan2(d[0], d[2]), e = Math.asin(cl(d[1], -1, 1));
  const H = 0.012 + 0.045 * fbm(az * 2.2 + 5, 0.3, 4) * (0.6 + 0.4 * Math.sin(az * 1.3 + 1)), H2 = 0.006 + 0.025 * fbm(az * 4.1 - 2, 1.7, 3);
  if (e > H) return null; const lejos = e > H2 ? 1 : 0, kk = cl((H - e) / 0.03), v = fbm(az * 60, e * 60, 3), arb = h2(Math.floor(az * 420), Math.floor(e * 420)) > 0.7 ? 0.6 : 1;
  let c = lejos ? [0.36, 0.42, 0.3] : [0.42, 0.42, 0.26]; c = mul(c, (0.7 + 0.5 * v) * arb * (0.85 + 0.25 * kk));
  const k = lejos ? 0.62 : 0.45; return [mix(c[0], NIEBLA[0], k), mix(c[1], NIEBLA[1], k), mix(c[2], NIEBLA[2], k)]; }

// ============================================================================ suelo: calzadas, arcenes, grava, hierba, mediana
const ESPEJO = -5;                                            // la calzada contraria es el reflejo respecto a x = -5
function seccion(x) { return x < ESPEJO ? 2 * ESPEJO - x : x; }
/* Suelo en (x, z) visto con un píxel de fx × fz metros. Devuelve { alb, spec, rough, tipo } */
function suelo(x, z, fx, fz, P) {
  const xs = seccion(x), lado = x < ESPEJO ? -1 : 1;
  const g1 = fbm(x * 0.9, z * 0.9, 3), g2 = n2(x * 7.3, z * 7.3);
  let alb, spec = 0.05, rough = 8, tipo = 'asfalto';
  if (xs < -1) { tipo = 'hierba'; const p = fbm(x * 0.35 + 9, z * 0.35, 3); alb = [mix(0.17, 0.3, p) * (0.8 + 0.3 * g2), mix(0.22, 0.27, p) * (0.8 + 0.3 * g2), mix(0.07, 0.1, p)]; }
  else if (xs < 9.5) {
    const arcen = xs < 0 || xs > 7, base = arcen ? 0.12 : 0.09, v = (0.85 + 0.25 * g1) * (fx > 0.04 ? 1 : 0.88 + 0.24 * n2(x * 55, z * 55)) * (0.94 + 0.12 * n2(x * 3.1 + 7, z * 0.6));
    alb = [base * v, base * v, base * v * 1.04]; spec = 0.25; rough = 14;
    if (!arcen) { const rodada = Math.exp(-Math.pow((fract(xs / 3.5) - 0.28) / 0.08, 2)) + Math.exp(-Math.pow((fract(xs / 3.5) - 0.72) / 0.08, 2)); alb = mul(alb, 1 - 0.12 * rodada); }   // rodadas más oscuras
    // marcas viales (filtradas con el tamaño del píxel)
    const linea = (xc, ancho) => { const a = Math.max(ancho, fx); return sm(a * 0.5 + fx * 0.5, a * 0.5 - fx * 0.5, Math.abs(xs - xc)) * Math.min(1, ancho / a); };
    let m = linea(0.15, 0.15) + linea(6.9, 0.2);
    { const per = 21, f = ((z + (lado < 0 ? 7 : 0)) % per + per) % per, on = fz > 6 ? 9 / 21 : (fz > 0.3 ? cl((Math.min(f + fz / 2, 9) - Math.max(f - fz / 2, 0)) / fz) : (f < 9 ? 1 : 0)); m += linea(3.5, 0.15) * on; }
    if (m > 0) { const b = 0.72 * (0.9 + 0.1 * g2); alb = alb.map(c => mix(c, b, cl(m))); spec = mix(spec, 0.4, cl(m)); }
  }
  else if (xs < 12.5) { tipo = 'grava'; const k = sm(9.5, 10.2, xs), piedra = fx > 0.03 ? 0.5 : h2(Math.floor(x * 30), Math.floor(z * 30));
    alb = [mix(0.3, 0.36, piedra), mix(0.27, 0.31, piedra), mix(0.22, 0.24, piedra)].map(c => c * (0.8 + 0.3 * g1)); if (k < 1) alb = alb.map(c => mix(0.17, c, k));
    const hierba = sm(11.4, 12.6, xs + 0.6 * (g1 - 0.5)); alb = [mix(alb[0], 0.33, hierba * 0.6), mix(alb[1], 0.33, hierba * 0.6), mix(alb[2], 0.14, hierba * 0.6)]; }
  else { tipo = 'hierba'; const p = sm(0.35, 0.7, fbm(x * 0.06, z * 0.06, 4)), q = fbm(x * 0.9 + 4, z * 0.9, 3), mata = (fx > 0.08 ? 0.5 : n2(x * 6, z * 6)) * 0.5 + (fx > 0.03 ? 0.25 : 0.5 * n2(x * 31, z * 31)) + (fx > 0.012 ? 0.0 : 0.25 * (n2(x * 120, z * 120) - 0.5));
    const seco = [0.33, 0.29, 0.16], verde = [0.13, 0.17, 0.06], k = (0.72 + 0.4 * q) * (0.85 + 0.3 * mata); alb = [mix(seco[0], verde[0], p) * k, mix(seco[1], verde[1], p) * k, mix(seco[2], verde[2], p) * k]; }
  // huellas: marcas negras de frenada y surco en la grava
  if (P && P.marcasGrid) { const k = huella(P, x, z); if (k > 0) { if (tipo === 'asfalto') { alb = alb.map(c => c * (1 - 0.9 * k)); spec = mix(spec, 0.35, k); } else alb = alb.map((c, i) => c * (1 - 0.55 * k) + [0.05, 0.035, 0.02][i] * k * 0.5); } }
  return { alb, spec, rough, tipo };
}
// rejilla de segmentos de huella (marcas de frenada) para consultar rápido desde el suelo
function prepararMarcas(P) { if (!P.marcas || !P.marcas.length) return; const G = new Map(), cel = 2;
  for (const s of P.marcas) { const x0 = Math.min(s.a[0], s.b[0]) - s.w, x1 = Math.max(s.a[0], s.b[0]) + s.w, z0 = Math.min(s.a[1], s.b[1]) - s.w, z1 = Math.max(s.a[1], s.b[1]) + s.w;
    for (let i = Math.floor(x0 / cel); i <= Math.floor(x1 / cel); i++) for (let j = Math.floor(z0 / cel); j <= Math.floor(z1 / cel); j++) { const k = i + ',' + j; (G.get(k) || G.set(k, []).get(k)).push(s); } }
  P.marcasGrid = G; P.marcasCel = cel; }
function huella(P, x, z) { const L = P.marcasGrid.get(Math.floor(x / P.marcasCel) + ',' + Math.floor(z / P.marcasCel)); if (!L) return 0; let k = 0;
  for (const s of L) { const vx = s.b[0] - s.a[0], vz = s.b[1] - s.a[1], l2 = vx * vx + vz * vz || 1e-6, u = cl(((x - s.a[0]) * vx + (z - s.a[1]) * vz) / l2), dx = s.a[0] + vx * u - x, dz = s.a[1] + vz * u - z, d = Math.sqrt(dx * dx + dz * dz);
    if (d < s.w) { const borde = sm(s.w, s.w * 0.55, d), ruido = 0.75 + 0.25 * n2(x * 9 + s.k, z * 9); k = Math.max(k, s.int * borde * ruido); } }
  return k; }

// ============================================================================ objetos de la autovía (SDF en metros)
// bionda (barrera de doble onda) en x = -1,4 (cara hacia nuestra calzada) y su reflejo en -8,6; postes cada 4 m
function sdBionda(x, y, z) { const xs = seccion(x), dx = xs + 1.4;                     // dx > 0 hacia la calzada
  const onda = 0.035 * Math.cos((y - 0.6) / 0.31 * 2 * Math.PI);                         // perfil en W
  const viga = box3(Math.abs(dx - 0.05 - onda) - 0.012, Math.abs(y - 0.6) - 0.155, 0);
  const zz = ((z % 4) + 4) % 4 - 2, poste = box3(Math.abs(dx + 0.12) - 0.05, Math.abs(y - 0.37) - 0.37, Math.abs(zz) - 0.04), sep = box3(Math.abs(dx + 0.03) - 0.05, Math.abs(y - 0.6) - 0.07, Math.abs(zz) - 0.05);
  return Math.min(viga, poste, sep); }
// adelfas de la mediana: matas redondeadas con hueco entre algunas
function sdAdelfas(x, y, z) { const i = Math.floor(z / 4.5), zz = z - (i + 0.5) * 4.5; let d = 9;
  for (let k = -1; k <= 1; k++) { const j = i + k; if (h1(j * 1.7) < 0.18) continue; const cz = (j + 0.5) * 4.5 + (h1(j + 3) - 0.5) * 1.5, cx = -5 + (h1(j * 2.3) - 0.5) * 1.2, r = 1.05 + 0.4 * h1(j * 5.1), hy = 0.75 + 0.35 * h1(j * 7.9);
    let dd = Math.hypot((x - cx) / 1.0, (y - hy) / 0.95, (z - cz) / 1.05) - r; for (const o of [-0.6, 0.6]) dd = smin2(dd, Math.hypot(x - cx - o * 0.5, y - hy * 0.8, z - cz - o) - r * 0.7, 0.4); d = Math.min(d, dd); }
  return Math.max(d + 0.22 * (fbm(x * 2.2, y * 2.2 + z * 1.7, 3) - 0.5) + 0.05 * (n2(x * 9 + z * 5, y * 9) - 0.5), -y); }
const smin2 = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
// hitos de arista (postes blancos de 1,05 m con banda negra y captafaro) cada 50 m en el borde del arcén
function sdHitos(x, y, z) { const zz = ((z % 50) + 50) % 50 - 25; return box3(Math.abs(x - 9.75) - 0.06, Math.abs(y - 0.525) - 0.525, Math.abs(zz) - 0.05) - 0.015; }
const SENALES = [140, 1140, 2140];                                                      // panel azul (sin texto) en dos postes
function sdSenal(x, y, z) { let d = 9; for (const zs of SENALES) { const p = box3(Math.abs(x - 12.2) - 1.6, Math.abs(y - 3.1) - 0.95, Math.abs(z - zs) - 0.04), po = Math.min(Math.hypot(x - 11.0, z - zs - 0.08), Math.hypot(x - 13.4, z - zs - 0.08)) - 0.055;
  d = Math.min(d, p, Math.max(po, y - 3.6)); } return d; }
// camión de fondo (cabina + caja) en coordenadas locales (z delante)
function sdCamion(x, y, z) { const ax = Math.abs(x); const caja = box3(ax - 1.25, Math.abs(y - 2.15) - 1.4, Math.abs(z + 2.2) - 6.0) - 0.04, cab = box3(ax - 1.2, Math.abs(y - 1.7) - 1.15, Math.abs(z - 4.75) - 0.95) - 0.12;
  let d = Math.min(caja, cab); for (const wz of [4.6, -0.5, -3.0, -6.4]) d = Math.min(d, Math.max(Math.hypot(y - 0.5, z - wz) - 0.5, ax - 1.22, 0.85 - ax)); return Math.max(d, -y); }

// ============================================================================ coches: marco local
function marcoCoche(c) {   // ejes del coche en el mundo (guiñada, cabeceo + morro abajo, balanceo + lado derecho abajo) y pivote en el c.d.g.
  const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), f0 = [sy, 0, cy], r0 = [cy, 0, -sy], u0 = [0, 1, 0], p = c.pitch || 0, ro = c.roll || 0;
  const f1 = sub(mul(f0, Math.cos(p)), mul(u0, Math.sin(p))), u1 = add(mul(u0, Math.cos(p)), mul(f0, Math.sin(p)));
  const r2 = sub(mul(r0, Math.cos(ro)), mul(u1, Math.sin(ro))), u2 = add(mul(u1, Math.cos(ro)), mul(r0, Math.sin(ro)));
  const H = c.tipo === 'camion' ? 0 : 0.55; return { o: [c.x, H + (c.alt || 0), c.z], r: r2, u: u2, f: f1, H }; }
const aLocal = (M, q) => { const v = sub(q, M.o); return [dot(v, M.r), dot(v, M.u) + M.H, dot(v, M.f)]; };
const aMundo = (M, l) => add(M.o, add(add(mul(M.r, l[0]), mul(M.u, l[1] - M.H)), mul(M.f, l[2])));
const dirLocal = (M, d) => [dot(d, M.r), dot(d, M.u), dot(d, M.f)], dirMundo = (M, l) => add(add(mul(M.r, l[0]), mul(M.u, l[1])), mul(M.f, l[2]));
let PARTE = 0;   // 0 carrocería, 1..4 rueda k+1
function sdCoche(c, x, y, z) {
  if (c.tipo === 'camion') { PARTE = 0; return sdCamion(x, y, z); }
  const E = c.E || {}; let d = CO.sdCarroceria(x, y, z, E); PARTE = 0;
  if (c.simple) { for (let k = 0; k < 4; k++) { const [wx, wz] = CO.RUEDAS[k], dr = Math.max(Math.hypot(y - CO.DIM.R, z - wz) - CO.DIM.R, Math.abs(Math.abs(x) - Math.abs(wx)) - 0.1); if (dr < d) { d = dr; PARTE = k + 1; } } return d; }
  for (let k = 0; k < 4; k++) { const [wx, wz] = CO.RUEDAS[k]; if (Math.abs(x - wx) > 0.4 || Math.abs(z - wz) > 0.6 || y > 0.8) { const lb = Math.max(Math.abs(x - wx) - 0.25, Math.abs(z - wz) - 0.45, y - 0.75); if (lb > d) continue; }
    const dr = CO.sdRueda(k, x, y, z, E); if (dr < d) { d = dr; PARTE = k + 1; } }
  return d; }
function rayCaja(o, d, b) { let t0 = 0, t1 = 1e9; for (let k = 0; k < 3; k++) { const inv = 1 / (Math.abs(d[k]) > 1e-12 ? d[k] : 1e-12); let ta = (b[k] - o[k]) * inv, tb = (b[k + 3] - o[k]) * inv; if (ta > tb) { const q = ta; ta = tb; tb = q; } t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return null; } return [t0, t1]; }
const CAJA_CAMION = [-1.4, -0.05, -8.4, 1.4, 3.7, 5.9];
function marchar(f, o, d, t0, t1, eps, n = 140) { let t = t0; for (let i = 0; i < n && t < t1; i++) { const s = f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (s < eps) return t; t += Math.max(s * 0.85, eps * 0.5); } return -1; }
function normalDe(f, q, e) { const a = f(q[0] + e, q[1], q[2]) - f(q[0] - e, q[1], q[2]), b = f(q[0], q[1] + e, q[2]) - f(q[0], q[1] - e, q[2]), c = f(q[0], q[1], q[2] + e) - f(q[0], q[1], q[2] - e); return nrm([a, b, c]); }
// intersección de un rayo del mundo con un coche (devuelve distancia en el mundo o -1)
function rayoCoche(c, o, d, tmax, eps) { const M = c.M, lo = aLocal(M, o), ld = dirLocal(M, d), caja = c.tipo === 'camion' ? CAJA_CAMION : CO.CAJA, b = rayCaja(lo, ld, caja); if (!b || b[0] > tmax) return -1;
  return marchar((x, y, z) => sdCoche(c, x, y, z), lo, ld, Math.max(b[0], 0), Math.min(b[1], tmax), eps); }

// ============================================================================ escena estática: bionda, adelfas, hitos, señal (acotadas)
const ESTAT = [
  { f: sdBionda, caja: (z0, z1) => [[-1.6, 0, z0, -1.2, 0.8, z1], [-8.8, 0, z0, -8.4, 0.8, z1]], m: 'bionda' },
  { f: sdAdelfas, caja: (z0, z1) => [[-7, 0, z0, -3, 2.3, z1]], m: 'adelfa' },
  { f: sdHitos, caja: (z0, z1) => [[9.6, 0, z0, 9.9, 1.12, z1]], m: 'hito' },
  { f: sdSenal, caja: () => SENALES.map(zs => [10.9, 0, zs - 0.2, 13.9, 4.1, zs + 0.25]), m: 'senal' }];
function sombraSol(P, q, saltar) {   // 1 = al sol; coches (marcha suave) y bionda/adelfas/señal
  let s = 1; const d = SOL;
  for (const c of P.coches) { if (c === saltar) continue; const M = c.M, lo = aLocal(M, q), ld = dirLocal(M, d), b = rayCaja(lo, ld, c.tipo === 'camion' ? CAJA_CAMION : CO.CAJA); if (!b) continue;
    let t = Math.max(b[0], 0.02); for (let i = 0; i < 48 && t < b[1]; i++) { const h = sdCoche(c, lo[0] + ld[0] * t, lo[1] + ld[1] * t, lo[2] + ld[2] * t); if (h < 0.002) return 0; s = Math.min(s, 10 * h / t); t += Math.max(h, 0.02); } }
  for (const e of ESTAT) for (const bx of e.caja(q[2] - 12, q[2] + 12)) { const b = rayCaja(q, d, bx); if (!b) continue; let t = Math.max(b[0], 0.02);
    for (let i = 0; i < 40 && t < b[1]; i++) { const h = e.f(q[0] + d[0] * t, q[1] + d[1] * t, q[2] + d[2] * t); if (h < 0.002) return 0; s = Math.min(s, 8 * h / t); t += Math.max(h, 0.03); } }
  return cl(s); }
// oclusión bajo los coches (oscurece el suelo cerca de la huella)
function aoSuelo(P, q) { let k = 1; for (const c of P.coches) { const dx = q[0] - c.x, dz = q[2] - c.z; if (dx * dx + dz * dz > 30) continue; const l = aLocal(c.M, [q[0], 0, q[2]]);
  if (c.tipo === 'camion') { const d = box3(Math.abs(l[0]) - 1.2, 0, Math.abs(l[2] + 1.2) - 6.8); k *= 1 - 0.6 * sm(0.9, -0.1, d); continue; }
  const alto = (c.alt || 0) + 0.18, d = box3(Math.abs(l[0]) - 0.82, 0, Math.abs(l[2]) - 2.0); k *= 1 - 0.75 * sm(0.55 + alto * 0.6, -0.15, d) * cl(1.2 - alto); } return k; }
// entorno para reflejos (cielo arriba, suelo gris-verde abajo)
function entorno(r) { if (r[1] >= 0) { const hc = colina(r); return hc || cielo(r); } const k = cl(-r[1] * 3); return [mix(0.42, 0.13, k), mix(0.44, 0.13, k), mix(0.42, 0.13, k)]; }

// ============================================================================ sombreado
function sombrearCoche(P, c, q, d) {
  const M = c.M, l = aLocal(M, q), f = (x, y, z) => sdCoche(c, x, y, z); f(l[0], l[1], l[2]); const parte = PARTE, nl = normalDe(f, l, 0.0025), n = nrm(dirMundo(M, nl)), E = c.E || {};
  let m; if (c.tipo === 'camion') m = { alb: c.color || [0.85, 0.86, 0.88], spec: 0.6, rough: 60, coat: 0.3 };
  else if (parte === 0) { m = CO.material(CO.C.id, l[0], l[1], l[2], nl, Object.assign({}, E, { color: c.color || E.color })); }
  else m = c.simple ? { alb: [0.04, 0.04, 0.045], spec: 0.3, rough: 20, coat: 0 } : CO.materialRueda(parte - 1, l[0], l[1], l[2], E);
  let ao = 1; { let o = 0, wgt = 1; for (let i = 1; i <= 4; i++) { const hh = 0.045 * i, dd = f(l[0] + nl[0] * hh, l[1] + nl[1] * hh, l[2] + nl[2] * hh); o += (hh - dd) * wgt; wgt *= 0.55; } ao = cl(1 - 3.2 * o, 0.25, 1); }
  // contacto con el suelo: los bajos quedan en penumbra
  const qy = q[1]; ao *= mix(0.55, 1, cl(qy / 0.45 + 0.3 * n[1]));
  const ndl = Math.max(dot(n, SOL), 0), sh = ndl > 0 ? sombraSol(P, add(q, mul(n, 0.01)), null) : 0, sky = 0.5 + 0.5 * n[1];
  let col = [0, 0, 0]; for (let k = 0; k < 3; k++) col[k] = m.alb[k] * (SOLC[k] * ndl * sh * 0.85 + CIELOAMB[k] * sky * ao * 1.1 + [0.2, 0.19, 0.16][k] * (0.5 - 0.5 * n[1]) * ao);
  const v = mul(d, -1), hv = nrm(add(SOL, v)), sp = Math.pow(Math.max(dot(n, hv), 0), m.rough || 40) * (m.spec || 0) * sh * ndl;
  for (let k = 0; k < 3; k++) col[k] += sp * SOLC[k] * 0.6;
  const rd = dot(d, n), r = sub(d, mul(n, 2 * rd)), fres = Math.pow(1 - Math.max(0, -rd), 5), kr = (m.coat || 0) * (0.04 + 0.9 * fres) * (m.vidrio ? 1.4 : 1);
  if (kr > 0.005) { let env = entorno(r); if (r[1] > 0 && sombraRef(P, c, q, r)) env = mul(env, 0.35); for (let k = 0; k < 3; k++) col[k] = col[k] * (1 - kr * 0.6) + env[k] * kr * ao; }
  if (m.emit) for (let k = 0; k < 3; k++) col[k] += m.emit[k];
  return col; }
function sombraRef(P, c, q, r) { return false; }

function prepararMundo(P, o) {   // coches, marcas y cajas de la escena estática alrededor del punto de vista o
  prepararCoches(P); if (P.marcas && !P.marcasGrid) prepararMarcas(P);
  const zc0 = o[2] - 400, zc1 = o[2] + 400; P._cajas = ESTAT.map(e => e.caja(Math.min(zc0, zc1), Math.max(zc0, zc1))); }
function rayoMundo(P, o, d, pix) {   // color lineal (HDR) y profundidad de un rayo del mundo exterior; pix = tamaño angular del píxel
  let T = 1e9, tipo = 0, quien = null; const cajas = P._cajas;
  for (const c of P.coches) { const s = c.bs, vx = s[0] - o[0], vy = s[1] - o[1], vz = s[2] - o[2], tp = vx * d[0] + vy * d[1] + vz * d[2], q2 = vx * vx + vy * vy + vz * vz - tp * tp; if (q2 > s[3] * s[3] || tp + s[3] < 0) continue;
    const th = rayoCoche(c, o, d, T, Math.max(0.0012, tp * pix * 0.5)); if (th > 0 && th < T) { T = th; tipo = 2; quien = c; } }
  for (let e = 0; e < ESTAT.length; e++) for (const bx of cajas[e]) { const b = rayCaja(o, d, bx); if (!b || b[0] > T) continue; const th = marchar(ESTAT[e].f, o, d, b[0], Math.min(b[1], T), Math.max(0.002, b[0] * pix * 0.6), 120); if (th > 0 && th < T) { T = th; tipo = 3; quien = e; } }
  if (d[1] < -1e-6) { const tg = -o[1] / d[1]; if (tg < T) { T = tg; tipo = 1; } }
  let c, prof = 1e5;
  if (!tipo) { c = colina(d) || cielo(d); }
  else { const q = add(o, mul(d, T)); prof = T;
    if (tipo === 1) { const ay = Math.max(Math.abs(d[1]), 0.02), fpx = T * pix, fz = fpx / ay * Math.abs(d[2]) + fpx + (P.blurZ || 0), fx = fpx / ay * Math.abs(d[0]) + fpx;
      const S = suelo(q[0], q[2], fx, fz, P), sh = sombraSol(P, [q[0], 0.003, q[2]], null), ao = aoSuelo(P, q), ndl = SOL[1];
      c = S.alb.map((a, k) => a * (SOLC[k] * ndl * sh * 0.85 + CIELOAMB[k] * ao * 1.05));
      if (S.spec > 0.1) { const r = [d[0], -d[1], d[2]], hv = nrm(add(SOL, mul(d, -1))), sp = Math.pow(Math.max(hv[1], 0), 60) * S.spec * 0.25 * sh, fres = Math.pow(1 - ay, 5) * 0.12; const env = cielo(r); for (let k = 0; k < 3; k++) c[k] += sp * SOLC[k] + env[k] * fres * S.spec; } }
    else if (tipo === 2) c = sombrearCoche(P, quien, q, d);
    else { const e = ESTAT[quien], n = normalDe(e.f, q, 0.004); let alb, spec = 0.1, rough = 20;
      if (e.m === 'bionda') { alb = [0.5, 0.52, 0.54]; spec = 1.2; rough = 30; }
      else if (e.m === 'adelfa') { const v = fbm(q[0] * 5, q[1] * 5 + q[2] * 3, 2), flor = h2(Math.floor(q[0] * 18 + q[2] * 7), Math.floor(q[1] * 18 + q[2] * 11)) > 0.965; alb = flor ? [0.75, 0.35, 0.45] : [0.06 + 0.06 * v, 0.14 + 0.08 * v, 0.04]; }
      else if (e.m === 'hito') { const banda = q[1] > 0.72 && q[1] < 0.9, capta = q[1] > 0.78 && q[1] < 0.86 && n[2] < -0.5; alb = capta ? [0.9, 0.5, 0.05] : (banda ? [0.03, 0.03, 0.03] : [0.78, 0.78, 0.76]); }
      else { const panel = q[1] > 2.12 && q[1] < 4.08, borde = panel && (Math.abs(q[0] - 12.2) > 1.5 || Math.abs(q[1] - 3.1) > 0.85); alb = panel ? (n[2] < -0.5 ? (borde ? [0.8, 0.8, 0.82] : [0.02, 0.17, 0.52]) : [0.45, 0.46, 0.48]) : [0.5, 0.5, 0.52]; spec = 0.6; }
      const ndl = Math.max(dot(n, SOL), 0), sh = ndl > 0 ? sombraSol(P, add(q, mul(n, 0.02)), null) : 0, sky = 0.5 + 0.5 * n[1], hv = nrm(add(SOL, mul(d, -1))), sp = Math.pow(Math.max(dot(n, hv), 0), rough) * spec * sh;
      c = alb.map((a, k) => a * (SOLC[k] * ndl * sh * 0.85 + CIELOAMB[k] * sky * 0.9 + 0.05) + sp * SOLC[k] * 0.4); }
    const kf = 1 - Math.exp(-T / 2600); c = [mix(c[0], NIEBLA[0], kf), mix(c[1], NIEBLA[1], kf), mix(c[2], NIEBLA[2], kf)]; }
  return { c, prof };
}
function trazar(P, w, h, filas, t) {
  const C = camara(P, w, h), col = new Float32Array(w * filas.length * 3), depth = new Float32Array(w * filas.length), o = C.pos; prepararMundo(P, o);
  for (let jj = 0; jj < filas.length; jj++) { const j = filas[jj]; for (let i = 0; i < w; i++) {
    const { c, prof } = rayoMundo(P, o, C.rayo(i, j), C.pix);
    const k3 = 3 * (jj * w + i); col[k3] = c[0]; col[k3 + 1] = c[1]; col[k3 + 2] = c[2]; depth[jj * w + i] = prof;
  } }
  return { col, depth };
}
function prepararCoches(P) { for (const c of P.coches) if (!c.M) { c.M = marcoCoche(c); const ctr = aMundo(c.M, c.tipo === 'camion' ? [0, 1.8, -1.3] : [0, 0.7, 0]); c.bs = [ctr[0], ctr[1], ctr[2], c.tipo === 'camion' ? 8.5 : 2.6]; } }
function camara(P, w, h) { const fwd = nrm(sub(P.mira, P.pos)), up0 = P.arriba || [0, 1, 0], rt = nrm(cross(up0, fwd)), up = cross(fwd, rt), th = Math.tan(P.fov * Math.PI / 360);
  return { pos: P.pos, fwd, rt, up, th, pix: 2 * th / h,
    rayo: (i, j) => nrm(add(add(fwd, mul(rt, ((i + 0.5) / w * 2 - 1) * th * w / h)), mul(up, (1 - (j + 0.5) / h * 2) * th))),
    proy: q => { const v = sub(q, P.pos), z = dot(v, fwd); if (z <= 1e-4) return null; return [(dot(v, rt) / z / (th * w / h) + 1) / 2 * w, (1 - dot(v, up) / z / th) / 2 * h, z]; } }; }

// ============================================================================ post: partículas, flechas, cruz, resplandor, tono
function post(P, w, h, col, depth, t) {
  const C = camara(P, w, h), s = h / 1920;
  // partículas (humo y polvo con mezcla alfa; trozos y cristales opacos/brillantes), de atrás hacia delante, con prueba de profundidad suave
  const parts = (P.particulas || []).map(p => ({ p, pr: C.proy(p.p) })).filter(o => o.pr).sort((a, b) => b.pr[2] - a.pr[2]);
  for (const { p, pr } of parts) { const R = Math.max(0.7 * s, p.r / pr[2] / (2 * C.th) * h); if (R > h) continue; const x0 = Math.floor(pr[0] - R * 1.6), x1 = Math.ceil(pr[0] + R * 1.6), y0 = Math.floor(pr[1] - R * 1.6), y1 = Math.ceil(pr[1] + R * 1.6);
    const luz = p.tipo === 'humo' || p.tipo === 'polvo' ? 1 : 0;
    for (let j = Math.max(0, y0); j <= Math.min(h - 1, y1); j++) for (let i = Math.max(0, x0); i <= Math.min(w - 1, x1); i++) { const dx = (i - pr[0]) / R, dy = (j - pr[1]) / R, dd = dx * dx + dy * dy; if (dd > 2.56) continue;
      const zp = depth[j * w + i], vis = luz ? sm(-p.r * 0.6, p.r * 0.6, zp - pr[2]) : (zp > pr[2] - 0.05 ? 1 : 0); if (vis <= 0) continue;
      let a; if (luz) { const ru = 0.75 + 0.5 * n2(dx * 1.7 + p.sem, dy * 1.7 - p.sem); a = Math.exp(-dd * 1.5) * ru * p.a * vis; } else a = (dd < 1 ? 1 : sm(1.6, 1, dd)) * p.a * vis;
      const k = 3 * (j * w + i); a = cl(a); for (let q = 0; q < 3; q++) col[k + q] = mix(col[k + q], p.col[q], a); } }
  // flechas de fuerza en 3D sobre el asfalto (triángulos rasterizados con profundidad) y cruz roja
  if (P.flechas) for (const F of P.flechas) for (const tri of F.tris) triangulo(C, w, h, col, depth, tri, F.col, F.a == null ? 1 : F.a);
  // resplandor (bloom) separable a media resolución
  const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), B = new Float32Array(hw * hh * 3), tmp = new Float32Array(hw * hh * 3);
  for (let j = 0; j < hh; j++) for (let i = 0; i < hw; i++) { let a = 0, b = 0, c = 0, n = 0; for (let dj = 0; dj < 2; dj++) for (let di = 0; di < 2; di++) { const ii = Math.min(w - 1, i * 2 + di), jj = Math.min(h - 1, j * 2 + dj), k = 3 * (jj * w + ii); a += Math.max(0, col[k] - 1.3); b += Math.max(0, col[k + 1] - 1.3); c += Math.max(0, col[k + 2] - 1.3); n++; } const k = 3 * (j * hw + i); B[k] = a / n; B[k + 1] = b / n; B[k + 2] = c / n; }
  const Rb = Math.max(2, Math.round(hw / 90)), ker = []; for (let k = -Rb * 3; k <= Rb * 3; k++) ker.push(Math.exp(-k * k / (2 * Rb * Rb))); const ks = ker.reduce((a, b) => a + b, 0);
  for (let pass = 0; pass < 2; pass++) { const src = pass ? tmp : B, dst = pass ? B : tmp; for (let j = 0; j < hh; j++) for (let i = 0; i < hw; i++) { let a = 0, b = 0, c = 0; for (let k = 0; k < ker.length; k++) { const o = k - Rb * 3, x = pass ? i : cl(i + o, 0, hw - 1), y = pass ? cl(j + o, 0, hh - 1) : j, q = 3 * (y * hw + x); a += src[q] * ker[k]; b += src[q + 1] * ker[k]; c += src[q + 2] * ker[k]; } const q = 3 * (j * hw + i); dst[q] = a / ks; dst[q + 1] = b / ks; dst[q + 2] = c / ks; } }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = 3 * (Math.min(hh - 1, j >> 1) * hw + Math.min(hw - 1, i >> 1)), k = 3 * (j * w + i); col[k] += B[q] * 0.6; col[k + 1] += B[q + 1] * 0.6; col[k + 2] += B[q + 2] * 0.6; }
  // tono (ACES), saturación viva, viñeta suave y grano
  const out = new Uint8Array(w * h * 3), aces = x => { x = Math.max(0, x) * 0.62; return cl((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = 3 * (j * w + i); let r = col[k], g = col[k + 1], b = col[k + 2]; const y = 0.3 * r + 0.55 * g + 0.15 * b, S = 1.18; r = y + (r - y) * S; g = y + (g - y) * S; b = y + (b - y) * S;
    const vx = i / w - 0.5, vy = j / h - 0.5, vig = 1 - 0.3 * (vx * vx * 1.4 + vy * vy * 0.9), gr = (h2(i * 1.3 + t * 61, j * 0.7 - t * 17) - 0.5) * 0.01;
    out[k] = cl(Math.pow(aces(r) * vig, 1 / 2.2) + gr) * 255; out[k + 1] = cl(Math.pow(aces(g) * vig, 1 / 2.2) + gr) * 255; out[k + 2] = cl(Math.pow(aces(b) * vig, 1 / 2.2) + gr) * 255; }
  if (P.cruz > 0) cruz(out, w, h, P.cruz);
  return out;
}
function triangulo(C, w, h, col, depth, tri, cc, a) {   // triángulo 3D (vértices del mundo) con prueba de profundidad y bordes suaves
  const p = tri.map(q => C.proy(q)); if (p.some(v => !v)) return; const x0 = Math.max(0, Math.floor(Math.min(p[0][0], p[1][0], p[2][0])) - 1), x1 = Math.min(w - 1, Math.ceil(Math.max(p[0][0], p[1][0], p[2][0])) + 1), y0 = Math.max(0, Math.floor(Math.min(p[0][1], p[1][1], p[2][1])) - 1), y1 = Math.min(h - 1, Math.ceil(Math.max(p[0][1], p[1][1], p[2][1])) + 1);
  const ar = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]); if (Math.abs(ar) < 1e-6) return; const sg = Math.sign(ar);
  const ed = (A, B, x, y) => ((B[0] - A[0]) * (y - A[1]) - (B[1] - A[1]) * (x - A[0])) * sg / Math.hypot(B[0] - A[0], B[1] - A[1]);
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const x = i + 0.5, y = j + 0.5, e0 = ed(p[0], p[1], x, y), e1 = ed(p[1], p[2], x, y), e2 = ed(p[2], p[0], x, y), m = Math.min(e0, e1, e2); if (m < -0.7) continue;
    const cov = cl(m + 0.5), l0 = e1 / (e0 + e1 + e2 || 1), l1 = e2 / (e0 + e1 + e2 || 1), z = l0 * p[0][2] + l1 * p[1][2] + (1 - l0 - l1) * p[2][2]; if (depth[j * w + i] < z - 0.08) continue;
    const k = 3 * (j * w + i), al = cov * a; for (let q = 0; q < 3; q++) col[k + q] = mix(col[k + q], cc[q], al); } }
function cruz(out, w, h, a) {   // «✗» roja discreta en la esquina inferior derecha (dentro de la franja 450–1700 px de 1920)
  const s = h / 1920, cx = w - 120 * s, cy = 1560 * s, R = 46 * s, th = 11 * s;
  for (let j = Math.floor(cy - R - th * 3); j <= cy + R + th * 3; j++) for (let i = Math.floor(cx - R - th * 3); i <= cx + R + th * 3; i++) { if (i < 0 || j < 0 || i >= w || j >= h) continue;
    const u = i + 0.5 - cx, v = j + 0.5 - cy, segd = (ax, ay) => { const L = R, tt = cl((u * ax + v * ay) / L, -1, 1) * L, dx = u - ax * tt, dy = v - ay * tt; return Math.hypot(dx, dy); };
    const d = Math.min(segd(Math.SQRT1_2, Math.SQRT1_2), segd(Math.SQRT1_2, -Math.SQRT1_2)), rojo = cl(th / 2 + 0.5 - d) * a, sombra = cl(th / 2 + 3 * s - d) * a * 0.45, k = 3 * (j * w + i);
    for (let q = 0; q < 3; q++) out[k + q] = out[k + q] * (1 - sombra * 0.6); const C2 = [235, 30, 35]; for (let q = 0; q < 3; q++) out[k + q] = mix(out[k + q], C2[q], rojo); } }
module.exports = { trazar, post, camara, marcoCoche, aLocal, aMundo, dirLocal, dirMundo, prepararCoches, prepararMundo, rayoMundo, sdCoche, suelo, seccion, SOL, SOLC, CIELOAMB, cielo, sombraSol, sdBionda };
