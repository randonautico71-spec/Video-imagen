'use strict';
/* DE NOCHE: OBJETOS, SEÑAS Y OJOS EN LA OSCURIDAD · CGI REALISTA (SDF / ray marching por CPU) con el acabado del tema TRÁFICO.
   Parte de temas/choque_trasero/cgi.js (carretera secundaria de noche, gasolinera, TU compacto rojo, berlina oscura, siluetas) y añade:
     · P.objetos: objetos SDF de objetos.js (neumático, caja, rama, arbustos, árboles, linterna) con material propio; los faros
       les dan sombra (sombra blanda de los focos solo contra estos objetos).
     · Tramo oscuro sin farolas entre z 180 y 600; gasolinera iluminada en z 600–780 (accesos 628–662 y 765–795).
     · CRUCE: carretera secundaria hacia la izquierda («a casa») en z 612 ± 3,3.
     · Bandas sonoras (fresadas) en el borde derecho del arcén, x 3,45–3,95.
   Unidades: METROS. Ejes: X derecha, Y arriba, Z sentido de la marcha de TU carril (x 0–3,5).
   API: trazar(P, w, h, filas) -> {col, depth} · post(P, w, h, col, depth) · foco(p, dir, c, rango) para luces extra (linterna). */
const R = require('../reventon/cgi.js'), CO = require('../reventon/coche.js'), VH = require('../vaho/cgi.js'), CB = require('../vaho/cabina.js'), BE = require('../choque_trasero/berlina.js'), SI = require('../choque_trasero/silueta.js');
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
const rbox = (x, y, z, bx, by, bz, r) => box3(Math.abs(x) - bx + r, Math.abs(y) - by + r, Math.abs(z) - bz + r) - r;
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// ============================================================================ cielo de noche (luna, nubes bajas, estrellas) y amanecer
const LUNA = nrm([-0.55, 0.33, 0.77]), LUNAC = [0.05, 0.058, 0.08];
const AL = { sol: nrm([0.35, -0.04, 1]) };                                     // amanecer: el sol aún bajo el horizonte, por delante
function ambiente(P) { const a = P.alba || 0; return { cielo: lerp3([0.011, 0.014, 0.026], [0.2, 0.2, 0.25], a), luna: mul(LUNAC, 1 - 0.7 * a), niebla: lerp3([0.02, 0.022, 0.03], [0.5, 0.42, 0.42], a) }; }
function cielo(d, P) {
  const a = P.alba || 0, y = Math.max(d[1], -0.03), k = Math.pow(cl(y), 0.45), az = Math.atan2(d[0], d[2]);
  let c = lerp3([0.016, 0.018, 0.026], [0.0025, 0.004, 0.011], k);
  c = add(c, mul([0.05, 0.026, 0.011], Math.exp(-y * 14) * (0.6 + 0.4 * fbm(az * 3, 1.3, 3))));               // resplandor de los pueblos en el horizonte
  if (a > 0) { const sv = Math.max(dot(d, AL.sol), 0), hor = Math.exp(-y * 5);
    const dia = add(lerp3([1.0, 0.5, 0.25], [0.18, 0.3, 0.55], Math.pow(cl(y * 1.6), 0.6)), mul([1.6, 0.6, 0.25], Math.pow(sv, 6) * hor)); c = lerp3(c, mul(dia, 0.85), a); }
  const md = dot(d, LUNA);                                                                                    // luna (disco con terminador suave) y su halo
  if (md > 0.9) { const disco = sm(Math.cos(0.0105), Math.cos(0.0085), md), mar = 0.82 + 0.18 * fbm(d[0] * 900, d[1] * 900, 3); c = add(c, mul([2.4, 2.35, 2.2], disco * mar * (1 - 0.8 * a)));
    c = add(c, mul([0.05, 0.06, 0.08], (Math.pow(md, 400) * 1.5 + Math.pow(md, 40) * 0.3) * (1 - a))); }
  if (y > 0.02 && a < 0.8) { const ex = Math.floor(az * 260), ey = Math.floor(Math.asin(cl(d[1], -1, 1)) * 260), hs = h2(ex, ey);   // estrellas
    if (hs > 0.9965) { const b = (hs - 0.9965) / 0.0035, cx = fract(az * 260) - 0.5, cy = fract(Math.asin(d[1]) * 260) - 0.5; c = add(c, mul([0.8, 0.85, 1.0], b * 0.9 * Math.exp(-(cx * cx + cy * cy) * 18) * sm(0.02, 0.12, y) * (1 - a))); } }
  if (d[1] > 0.008) { const tc = 900 / d[1], qx = d[0] * tc, qz = d[2] * tc, n = fbm(qx * 0.0016 + 3, qz * 0.0016 - 1, 5), cub = sm(0.48, 0.7, n) * sm(0.008, 0.07, d[1]);   // nubes bajas
    if (cub > 0) { const plata = Math.pow(Math.max(md, 0), 30) * 0.6 + 0.25 * sm(0.55, 0.8, fbm(qx * 0.0016 + 3.3, qz * 0.0016 - 0.8, 3)), bajo = Math.exp(-d[1] * 7);
      let nc = add(mul([0.03, 0.034, 0.046], 0.5 + plata), mul([0.07, 0.035, 0.014], bajo)); if (a > 0) nc = lerp3(nc, lerp3([0.95, 0.5, 0.38], [0.55, 0.45, 0.55], cl(d[1] * 3)), a);
      c = lerp3(c, nc, cub * 0.92); } }
  return c; }
function colina(d, P) { const az = Math.atan2(d[0], d[2]), e = Math.asin(cl(d[1], -1, 1)), H = 0.01 + 0.035 * fbm(az * 2.2 + 5, 0.3, 4) * (0.6 + 0.4 * Math.sin(az * 1.3 + 1));
  if (e > H) return null; const a = P.alba || 0, v = fbm(az * 60, e * 60, 3); return mul(lerp3([0.006, 0.007, 0.01], [0.16, 0.12, 0.13], a), 0.8 + 0.3 * v); }

// ============================================================================ trazado de la carretera y de la gasolinera
const XB = 99, BANDA = [99, 99], ESPEJO = -99, BORDE = 3.38;
const AREA = { x0: 6, x1: 56, z0: 600, z1: 780, cx: 20, cz: 690, tienda: [38, 51, 655, 728], park: [32.4, 37.2] };
const ACCESOS = [[628, 662], [765, 795]];
const xSalida = z => null, xEntrada = z => null;
const enAcceso = z => ACCESOS.some(([a, b]) => z > a && z < b);
const CRUCE = { z: 612, a: 3.3 }, enCruce = (x, z) => x < -3.3 && Math.abs(z - CRUCE.z) < CRUCE.a;
const biondaAbierta = z => true;
function zonaSuelo(x, z) {   // 'calzada' | 'arcen' | 'area' | 'grava' | 'campo'
  if (z > AREA.z0 - 4 && z < AREA.z1 + 4 && x > AREA.x0 && x < AREA.x1) return 'area';
  if (x > 4.3 && x < AREA.x0 + 0.5 && enAcceso(z)) return 'area';
  if (enCruce(x, z) && x > -400) return 'calzada';
  const ax = Math.abs(x); if (ax < 3.5) return 'calzada'; if (ax < 4.4) return 'arcen'; if (ax < 5.0) return 'grava'; return 'campo'; }
/* Suelo en (x, z): { alb, spec, rough, emit, rug (normal), linea (pintura retrorreflectante) } (fx, fz: huella del píxel) */
function suelo(x, z, fx, fz, P) {
  const zona = zonaSuelo(x, z), xs = x, g1 = fbm(x * 0.9, z * 0.9, 3), g2 = n2(x * 7.3, z * 7.3);
  let alb, spec = 0.05, rough = 8, linea = 0, rug = null, tipo = zona;
  if (zona === 'calzada' || zona === 'arcen' || zona === 'area' || zona === 'ramal') {
    const base = zona === 'arcen' ? 0.11 : (zona === 'area' ? 0.1 : 0.085), v = (0.85 + 0.25 * g1) * (fx > 0.04 ? 1 : 0.86 + 0.28 * n2(x * 55, z * 55)) * (0.94 + 0.12 * n2(x * 3.1 + 7, z * 0.6));
    alb = [base * v, base * v, base * v * 1.04]; spec = 0.55; rough = 22;
    if (zona === 'calzada') { const rodada = Math.exp(-Math.pow((fract(xs / 3.5) - 0.28) / 0.08, 2)) + Math.exp(-Math.pow((fract(xs / 3.5) - 0.72) / 0.08, 2)); alb = mul(alb, 1 - 0.14 * rodada); spec *= 1 + 0.4 * rodada; }
    const L = (xc, ancho) => { const a = Math.max(ancho, fx); return sm(a * 0.5 + fx * 0.5, a * 0.5 - fx * 0.5, Math.abs(xs - xc)) * Math.min(1, ancho / a); };
    if (zona === 'calzada' || zona === 'arcen') { const corte = (x > 0 && enAcceso(z)) || (x < 0 && Math.abs(z - CRUCE.z) < CRUCE.a) ? 0 : 1; let m = sm(0.06 + fx * 0.5, 0.06 - fx * 0.5, Math.abs(Math.abs(x) - BORDE)) * (x > 0 ? corte : 1);
      { const per = 12, f = ((z % per) + per) % per, fzz = fz + (P.blurZ || 0), on = fzz > 6 ? 4 / 12 : (fzz > 0.3 ? cl((Math.min(f + fzz / 2, 4) - Math.max(f - fzz / 2, 0)) / fzz) : (f < 4 ? 1 : 0)); m += L(0, 0.12) * on; }
      if (x < -3.5) { m = sm(0.06 + fz * 0.5, 0.06 - fz * 0.5, Math.abs(Math.abs(z - CRUCE.z) - CRUCE.a + 0.15)) * (x < -3.9 ? 1 : 0); }
      linea = cl(m); }
    if (zona === 'area') { const p = AREA.park; if (x > p[0] && x < p[1]) { if (fract((z - 652) / 2.6) < 0.05 && z > 652 && z < 730) linea = Math.max(linea, 1); }   // plazas de aparcamiento
      if (Math.abs(x - p[0]) < 0.07 && z > 652 && z < 730) linea = 1;
      if ((Math.abs(x - 7.2) < 0.06 && z > 612 && z < 768) || (Math.abs(z - 612) < 0.06 && x > 7 && x < 33)) linea = Math.max(linea, 0.8); }
    if (zona === 'arcen' && x > 3.45 && x < 3.95 && !enAcceso(z)) { const g = fract(z / 0.3), ra = fx < 0.05 ? sm(0.12, 0.02, Math.abs(g - 0.5) - 0.18) : 0.35; alb = mul(alb, 1 - 0.45 * ra); if (fx < 0.05) rug = [0, 1, (g < 0.5 ? 1 : -1) * 0.35 * ra]; }
    if (linea > 0) { const b = 0.7 * (0.9 + 0.1 * g2); alb = alb.map(c => mix(c, b, linea)); spec = mix(spec, 0.5, linea); }
    // huellas de frenada y arrastre
    if (P.huellasGrid) { const k = huella(P, x, z); if (k > 0) { alb = alb.map(c => c * (1 - 0.85 * k)); spec = mix(spec, 0.4, k); } }
  } else if (zona === 'grava') { const piedra = fx > 0.03 ? 0.5 : h2(Math.floor(x * 30), Math.floor(z * 30)); alb = [mix(0.16, 0.22, piedra), mix(0.15, 0.2, piedra), mix(0.13, 0.17, piedra)].map(c => c * (0.8 + 0.3 * g1)); }
  else { const p = sm(0.35, 0.7, fbm(x * 0.06, z * 0.06, 4)), q = fbm(x * 0.9 + 4, z * 0.9, 3), mata = (fx > 0.08 ? 0.5 : n2(x * 6, z * 6)) * 0.5 + (fx > 0.03 ? 0.25 : 0.5 * n2(x * 31, z * 31));
    const seco = [0.2, 0.18, 0.1], verde = [0.07, 0.1, 0.04], k = (0.72 + 0.4 * q) * (0.85 + 0.3 * mata); alb = lerp3(seco, verde, p).map(c => c * k); spec = 0.02; rough = 4; }
  let emit = null;
  return { alb, spec, rough, linea, rug, emit, tipo }; }
function prepararHuellas(P) { if (!P.huellas || !P.huellas.length) return; const G = new Map(), cel = 2;
  for (const s of P.huellas) { const x0 = Math.min(s.a[0], s.b[0]) - s.w, x1 = Math.max(s.a[0], s.b[0]) + s.w, z0 = Math.min(s.a[1], s.b[1]) - s.w, z1 = Math.max(s.a[1], s.b[1]) + s.w;
    for (let i = Math.floor(x0 / cel); i <= Math.floor(x1 / cel); i++) for (let j = Math.floor(z0 / cel); j <= Math.floor(z1 / cel); j++) { const k = i + ',' + j; (G.get(k) || G.set(k, []).get(k)).push(s); } }
  P.huellasGrid = G; P.huellasCel = cel; }
function huella(P, x, z) { const L = P.huellasGrid.get(Math.floor(x / P.huellasCel) + ',' + Math.floor(z / P.huellasCel)); if (!L) return 0; let k = 0;
  for (const s of L) { const vx = s.b[0] - s.a[0], vz = s.b[1] - s.a[1], l2 = vx * vx + vz * vz || 1e-6, u = cl(((x - s.a[0]) * vx + (z - s.a[1]) * vz) / l2), dx = s.a[0] + vx * u - x, dz = s.a[1] + vz * u - z, d = Math.sqrt(dx * dx + dz * dz);
    if (d < s.w) k = Math.max(k, s.int * sm(s.w, s.w * 0.5, d) * (0.7 + 0.3 * n2(x * 9, z * 9))); } return k; }

// ============================================================================ objetos de la vía y del área (SDF acotados)
function sdBiondaD(x, y, z, P) {   // bionda de la derecha (cara en 9,6), se dobla hacia fuera con P.biondaD(z)
  if (biondaAbierta(z)) return 9; const D = P.biondaD ? P.biondaD(z) : 0, dx = x - XB - D;
  const onda = 0.035 * Math.cos((y - 0.6) / 0.31 * 2 * Math.PI), viga = box3(Math.abs(dx - 0.05 + onda) - 0.012, Math.abs(y - 0.6) - 0.155, 0);
  const zz = ((z % 4) + 4) % 4 - 2, zp = z - zz, Dp = P.biondaD ? P.biondaD(zp) : 0, inc = Math.min(0.7, Dp * 1.6);   // los postes junto al golpe se tumban
  const px = x - XB - 0.17 - Dp * 0.4 * (y / 0.75) - Math.sin(inc) * y * 0.6, poste = box3(Math.abs(px) - 0.05, Math.abs(y - 0.37) - 0.37, Math.abs(zz) - 0.04), sep = box3(Math.abs(x - XB - D - 0.12) - 0.06, Math.abs(y - 0.6) - 0.07, Math.abs(zz) - 0.05);
  return Math.min(viga, poste, sep); }
function sdHitos(x, y, z) { const xs = Math.abs(x), zz = ((z % 50) + 50) % 50 - 25; if (x > 0 && (enAcceso(z) || (z > AREA.z0 - 10 && z < AREA.z1 + 10))) return 9; if (x < 0 && Math.abs(z - CRUCE.z) < CRUCE.a + 1) return 9; return box3(Math.abs(xs - 5.2) - 0.06, Math.abs(y - 0.525) - 0.525, Math.abs(zz) - 0.05) - 0.015; }
// farolas: [x, z, lado (+1 brazo hacia -x), tipo 'sodio'|'led']
const FAROLAS = [[5.8, 120, 1, 'sodio'], [7.4, 622, -1, 'led'], [7.4, 760, -1, 'led'], [34, 640, 1, 'led'], [34, 742, 1, 'led'], [5.8, 880, 1, 'sodio']];
const FAR = FAROLAS.map(([x, z, s, t]) => { const L = t === 'led' ? 1.4 : 2.6, H = t === 'led' ? 8 : 10; return { x, z, s, t, H, cab: [x - s * L, H - 0.25, z] }; });
function sdFarola(F, x, y, z) { const pz = z - F.z, poste = Math.max(Math.hypot(x - F.x, pz) - 0.1 + 0.035 * (y / F.H), y - F.H, -y), u = -F.s * (x - F.x), L = Math.abs(F.cab[0] - F.x);
  const brazo = Math.max(Math.hypot(y - (F.H - 0.1) + 0.25 * Math.sin(Math.PI * cl(u / L)) * 0.4, pz) - 0.055, -u, u - L), cab = box3(Math.abs(x - F.cab[0]) - 0.42, Math.abs(y - F.cab[1]) - 0.08, Math.abs(pz) - 0.17) - 0.035;
  return Math.min(poste, brazo, cab); }
// área de servicio
const MQ = { cx: AREA.cx, cz: AREA.cz, hx: 13, hz: 8.5, y: 5.6, gr: 0.45 };
function sdMarquesina(x, y, z) { const dx = x - MQ.cx, dz = z - MQ.cz; let d = rbox(dx, y - MQ.y, dz, MQ.hx, MQ.gr, MQ.hz, 0.08);
  for (const sx of [-7, 7]) for (const sz of [-4.5, 4.5]) d = Math.min(d, Math.max(Math.hypot(dx - sx, dz - sz) - 0.26, y - MQ.y, -y)); return d; }
function sdSurtidores(x, y, z) { let d = 9; for (const ix of [-6, 0, 6]) { const dx = x - MQ.cx - ix, dz = z - MQ.cz, isla = rbox(dx, y - 0.075, dz, 0.75, 0.075, 4.2, 0.12); d = Math.min(d, isla);
  for (const s of [-2.3, 2.3]) { const su = rbox(dx, y - 0.95, dz - s, 0.32, 0.8, 0.5, 0.06), cap = rbox(dx, y - 1.82, dz - s, 0.36, 0.07, 0.55, 0.03), mang = Math.max(Math.hypot(dx - 0.36, y - 1.15 + 0.4 * (dz - s) * (dz - s)) - 0.018, Math.abs(dz - s) - 0.45);
    d = Math.min(d, su, cap, mang); } } return d; }
function sdTienda(x, y, z) { const [x0, x1, z0, z1] = AREA.tienda, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; let d = box3(Math.abs(x - cx) - (x1 - x0) / 2, Math.abs(y - 2.1) - 2.1, Math.abs(z - cz) - (z1 - z0) / 2);
  d = Math.min(d, box3(Math.abs(x - cx + 0.9) - (x1 - x0) / 2 - 0.9, Math.abs(y - 4.35) - 0.18, Math.abs(z - cz) - (z1 - z0) / 2 - 0.6)); return d; }
const OBJ = [
  { m: 'hito', f: sdHitos, cajaF: (z0, z1) => [[5.1, 0, z0, 5.3, 1.12, z1], [-5.3, 0, z0, -5.1, 1.12, z1]] },
  ...FAR.map(F => ({ m: 'farola', F, f: (x, y, z) => sdFarola(F, x, y, z), cajaF: () => [[Math.min(F.x, F.cab[0]) - 0.5, -0.05, F.z - 0.4, Math.max(F.x, F.cab[0]) + 0.5, F.H + 0.2, F.z + 0.4]] })),
  { m: 'marquesina', f: sdMarquesina, cajaF: () => [[MQ.cx - MQ.hx - 0.1, 0, MQ.cz - MQ.hz - 0.1, MQ.cx + MQ.hx + 0.1, MQ.y + MQ.gr + 0.1, MQ.cz + MQ.hz + 0.1]] },
  { m: 'surtidor', f: sdSurtidores, cajaF: () => [[MQ.cx - 7, 0, MQ.cz - 4.4, MQ.cx + 7, 1.95, MQ.cz + 4.4]] },
  { m: 'tienda', f: sdTienda, cajaF: () => [[AREA.tienda[0] - 2, 0, AREA.tienda[2] - 1, AREA.tienda[1] + 0.2, 4.6, AREA.tienda[3] + 1]] },
];

// ============================================================================ luces de la escena
function lucesEscena(P) {
  const L = [];
  if (!P.soloCoches) for (const F of FAR) { const c = F.t === 'led' ? [9, 9.4, 10] : [11, 5.6, 1.6]; L.push({ p: [F.cab[0], F.cab[1] - 0.12, F.z], c, tipo: 'farola', rango: 70, sombra: true, F }); }
  // área: paneles de la marquesina, luz de la tienda
  for (const sx of [-8, 0, 8]) for (const sz of [-4, 4]) L.push({ p: [MQ.cx + sx, MQ.y - MQ.gr - 0.1, MQ.cz + sz], c: [5.5, 5.6, 5.8], tipo: 'panel', rango: 60, sombra: sx === 0 });
  for (let z = AREA.tienda[2] + 6; z < AREA.tienda[3]; z += 14) L.push({ p: [AREA.tienda[0] - 0.6, 2.2, z], c: [2.6, 1.8, 0.95], tipo: 'tienda', rango: 30 });
  for (const c of P.coches) if (c.luces !== false && c.tipo !== 'camion') lucesCoche(c, L);
  for (const c of P.coches) if (c.tipo === 'camion') { const M = c.M; L.push({ p: R.aMundo(M, [0, 1.0, -8.2]), c: [0.6, 0.02, 0.01], tipo: 'punto', rango: 12 }); if (c.faros) for (const s of [-1, 1]) L.push(foco(R.aMundo(M, [s * 0.9, 1.0, 5.7]), R.dirMundo(M, [0, -0.04, 1]), [26, 24, 21], 120)); }
  for (const e of P.lucesExtra || []) L.push(Object.assign({ tipo: 'punto', rango: 8 }, e));
  return L; }
function foco(p, dir, c, rango) { const d = nrm(dir), rt = nrm(cross([0, 1, 0], d)), up = cross(d, rt); return { p, d, rt, up, c, tipo: 'foco', rango }; }
const LUZ = { berlina: { del: [0.62, 0.74, 2.38], tras: [0.66, 0.87, -2.42], intD: [0.84, 0.74, 2.3], intT: [0.84, 0.87, -2.38] }, otro: { del: [0.58, 0.72, 2.06], tras: [0.62, 0.8, -2.2], intD: [0.8, 0.74, 2.0], intT: [0.8, 0.78, -2.15] } };
function lucesCoche(c, L0) { const L = { push: (...xs) => { for (const x of xs) { x.de = c; L0.push(x); } } }, M = c.M, E = c.E || {}, roto = E.faroRoto || 0, G = LUZ[c.tipo === 'berlina' ? 'berlina' : 'otro'], kf = c.farosFuertes ? 1.7 : (c.heroe ? 1 : 0.8);
  if (E.cruce !== 0) for (const s of [-1, 1]) { if (s > 0 && roto > 0.5) continue; L.push(foco(R.aMundo(M, [s * G.del[0], G.del[1], G.del[2]]), R.dirMundo(M, [s * 0.015, -0.035, 1]), mul([30, 28, 25], kf), 150)); }
  for (const s of [-1, 1]) L.push({ p: R.aMundo(M, [s * G.tras[0], G.tras[1], G.tras[2]]), c: mul([0.25, 0.01, 0.005], 1 + 4 * (E.freno || 0)), tipo: 'punto', rango: 7 });
  const it = E.intermit || {}; for (const [s, on] of [[-1, it.izq], [1, it.der]]) if (on) L.push({ p: R.aMundo(M, [s * G.intD[0], G.intD[1], G.intD[2]]), c: [1.8, 0.84, 0.08], tipo: 'punto', rango: 7 }, { p: R.aMundo(M, [s * G.intT[0], G.intT[1], G.intT[2]]), c: [1.8, 0.84, 0.08], tipo: 'punto', rango: 7 }); }
// irradiancia de la luz L en q con normal n (sin el albedo); out: [r,g,b]
function irradiar(L, q, n, P) { const v = sub(L.p, q), d2 = dot(v, v); if (d2 > L.rango * L.rango) return null; const dd = Math.sqrt(d2), l = mul(v, 1 / dd), ndl = n ? dot(n, l) : 1; if (ndl <= 0) return null;
  let k;
  if (L.tipo === 'foco') { const w = mul(l, -1), al = dot(w, L.d); if (al <= 0.05) return null; const ah = Math.atan2(dot(w, L.rt), al), av = Math.atan2(dot(w, L.up), al);
    const corte = sm(0.012, -0.012, av + 0.006 * Math.max(0, ah) * 6), lado = sm(0.62, 0.34, Math.abs(ah)), bajo = sm(-0.55, -0.25, av), nucleo = 0.35 + 1.6 * Math.exp(-ah * ah / 0.02 - (av + 0.02) * (av + 0.02) / 0.0015);
    k = corte * lado * bajo * nucleo / (d2 + 1.1); }
  else if (L.tipo === 'farola') k = (0.08 + 0.92 * Math.pow(cl(-v[1] / dd * 1.25), 1.6)) * 14 / (d2 + 2);
  else if (L.tipo === 'panel') k = (0.15 + 0.85 * cl(-v[1] / dd)) * 9 / (d2 + 3);
  else if (L.tipo === 'tienda') k = (0.2 + 0.8 * cl(-v[0] / dd)) * 7 / (d2 + 2);
  else k = (L.i || 1) / (d2 + (L.r || 0.05));
  return { k: k * ndl, l, dd }; }

// ============================================================================ coches (protagonista abierto con habitáculo, conductor y daños)
let PARTE = 0, SUBID = 0;
const ZHUECO = { z0: -0.24, y0: 1.04 };      // ventanilla del conductor (puerta delantera izquierda)
function aplastado(E, x, y, z) {   // hundimiento de la chapa (m) en el punto local (de los contactos de la simulación)
  if (!E.dano || !E.danoK) return 0; let c = 0; for (const D of E.dano) { const dx = x - D.l[0], dz = z - D.l[1], g = Math.exp(-(dx * dx + dz * dz) / 0.09); if (g > 0.02) c = Math.max(c, D.c * g); }
  if (c <= 0) return 0; const alto = sm(1.25, 0.95, y) * sm(0.05, 0.3, y); return c * E.danoK * (0.35 + 0.65 * alto) * (1 + 0.18 * Math.sin(z * 38 + y * 21) * Math.sin(x * 29)); }
const ZONA_PI = (x, y, z) => Math.max(box3(0, Math.abs(y - 0.83) - 0.55, Math.abs(z - 0.385) - 0.665), x + 0.6);   // puerta delantera izquierda de TU coche
function cascaraAbierto(x, y, z, E) {   // carrocería hueca del compacto (sin habitáculo): chapa, cavidad, hueco de ventanilla, abolladuras
  const cav = VH.cavidad(x, y, z); let d0 = cav < -0.03 ? -1 : CO.sdCarroceria(x, y, z, E); SUBID = CO.C.id;
  if (E.danoK && cav > -0.03 && x > 0.2 && z > 0.6) d0 += aplastado(E, x, y, z);
  if (E.toqueTras > 0 && z < -1.7) d0 += E.toqueTras * 0.03 * sm(-1.85, -2.2, z) * sm(0.22, 0.4, y) * sm(0.66, 0.5, y) * (0.75 + 0.25 * Math.sin(x * 9));
  let d = Math.max(d0, -cav);
  if (E.ventanilla > 0) { const yTop = 1.33 - 0.25 * (E.ventanilla || 0); const hu = Math.max(-x - 0.6, y - 1.37, yTop - y, z - Math.min(VH.PARAB(y) - 0.07, 0.95), ZHUECO.z0 - z); if (hu < 0) d = Math.max(d, -hu); }
  return d; }
function sdCoche(c, x, y, z) {
  const E = c.E || {}; PARTE = 0; let d;
  if (c.tipo === 'camion') { d = R.sdCoche({ tipo: 'camion' }, x, y, z); return d; }
  if (c.tipo === 'berlina') { d = BE.sdCarroceria(x, y, z, E); SUBID = BE.C.id;
    for (let k = 0; k < 4; k++) { const [wx, wz] = BE.RUEDAS[k]; if (Math.max(Math.abs(x - wx) - 0.3, Math.abs(z - wz) - 0.5, y - 0.75) > d) continue; const dr = BE.sdRueda(k, x, y, z, E); if (dr < d) { d = dr; PARTE = k + 1; } }
    return d; }
  if (c.tipo === 'abierto') {
    d = cascaraAbierto(x, y, z, E); let sid = SUBID;
    const pa = (E.puertaI || 0) * 1.15; if (pa > 0.001 && x < 0.2 && z > -1.6 && z < 2.6) {   // puerta del conductor abierta (gira sobre la bisagra delantera)
      d = Math.max(d, -ZONA_PI(x, y, z) - 0.004); const c0 = Math.cos(pa), s0 = Math.sin(pa), px = x + 0.9, pz = z - 1.05, lx = px * c0 - pz * s0 - 0.9, lz = pz * c0 + px * s0 + 1.05;
      const dp = Math.max(cascaraAbierto(lx, y, lz, E), ZONA_PI(lx, y, lz)); if (dp < d) { d = dp; PARTE = 17; c._dl = [lx, y, lz]; sid = 0; } else SUBID = sid; }
    const dc = CB.sdCabina(x, y, z, c.S); if (dc < d) { d = dc; PARTE = 10; SUBID = CB.K.id; } else { CO.C.id = sid; SUBID = sid; }
    { const ri = Math.min(rbox(x, y - 1.27, z - 0.385, 0.125, 0.034, 0.013, 0.01), Math.max(Math.hypot(x, (y - 1.355), (z - 0.39)) - 0.012, Math.abs(y - 1.34) - 0.05)); if (ri < d) { d = ri; PARTE = 16; } }   // retrovisor interior
    if (E.airbag > 0) { const r = 0.27 * E.airbag, ab = Math.min(Math.hypot((x + 0.37) / 1.0, (y - 0.98) / 0.85, (z + 0.12) / 0.75) - r, Math.hypot((x - 0.38) / 1.1, (y - 1.0) / 0.8, (z - 0.22) / 0.8) - r * 1.1); if (ab < d) { d = ab; PARTE = 13; } }
    if (c.S && c.S.extra) { const r = c.S.extra(x, y, z); if (r && r.d < d) { d = r.d; PARTE = 20; c._ex = r; } } }   // insertos (seguro, móvil): pieza propia del plano
  else { d = CO.sdCarroceria(x, y, z, E); SUBID = CO.C.id; }
  for (let k = 0; k < 4; k++) { const [wx, wz] = CO.RUEDAS[k]; if (Math.max(Math.abs(x - wx) - 0.3, Math.abs(z - wz) - 0.5, y - 0.75) > d) continue; const dr = CO.sdRueda(k, x, y, z, E); if (dr < d) { d = dr; PARTE = k + 1; } }
  return d; }
const CAJA = [-2.25, -0.05, -2.4, 1.15, 1.55, 2.4], CAJA_B = BE.CAJA, CAJA_CAMION = [-1.4, -0.05, -8.4, 1.4, 3.7, 5.9];
function rayCaja(o, d, b) { let t0 = 0, t1 = 1e9; for (let k = 0; k < 3; k++) { const inv = 1 / (Math.abs(d[k]) > 1e-12 ? d[k] : 1e-12); let ta = (b[k] - o[k]) * inv, tb = (b[k + 3] - o[k]) * inv; if (ta > tb) { const q = ta; ta = tb; tb = q; } t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return null; } return [t0, t1]; }
function marchar(f, o, d, t0, t1, eps, n = 160) { let t = t0; for (let i = 0; i < n && t < t1; i++) { const s = f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (s < eps) return t; t += Math.max(s * 0.9, eps * 0.5); } return -1; }
function normalDe(f, q, e) { const a = f(q[0] + e, q[1], q[2]) - f(q[0] - e, q[1], q[2]), b = f(q[0], q[1] + e, q[2]) - f(q[0], q[1] - e, q[2]), c = f(q[0], q[1], q[2] + e) - f(q[0], q[1], q[2] - e); return nrm([a, b, c]); }
function prepararCoches(P) { for (const c of P.coches) if (!c.M) { c.M = R.marcoCoche(c); const ctr = R.aMundo(c.M, c.tipo === 'camion' ? [0, 1.8, -1.3] : [0, 0.7, 0]); c.bs = [ctr[0], ctr[1], ctr[2], c.tipo === 'camion' ? 8.5 : c.tipo === 'berlina' ? 2.95 : 2.75];
  if (c.S && !c.S.geo) c.S.geo = (c.S.ocupantes || []).map(o => Object.assign(CB.geomOcupante(o, c.S.t || 0), { o })); } }

// ============================================================================ sombreado
function sombraCoches(P, q, l, dd, saltar) {   // 1 = sin tapar; solo los coches (marcha suave)
  let s = 1; for (const c of P.coches) { if (c === saltar) continue; const M = c.M, lo = R.aLocal(M, q), ld = R.dirLocal(M, l), b = rayCaja(lo, ld, (c.tipo === 'camion' ? CAJA_CAMION : c.tipo === 'berlina' ? CAJA_B : CAJA)); if (!b || b[0] > dd) continue;
    let t = Math.max(b[0], 0.03); for (let i = 0; i < 40 && t < Math.min(b[1], dd); i++) { const h = sdCoche(c, lo[0] + ld[0] * t, lo[1] + ld[1] * t, lo[2] + ld[2] * t); if (h < 0.003) return 0; s = Math.min(s, 9 * h / t); t += Math.max(h, 0.025); } }
  return cl(s); }
function iluminar(P, q, n, d, m, ao, op = {}) {   // color lineal de un punto con material m
  const A = P._amb, col = [0, 0, 0], sky = 0.5 + 0.5 * n[1], dentro = op.dentro, kx = dentro ? 0.22 : 1;
  for (let k = 0; k < 3; k++) col[k] = m.alb[k] * (A.cielo[k] * sky * ao * (dentro ? 0.35 : 1.2));
  // luna (sombra solo de coches)
  { const ndl = Math.max(dot(n, LUNA), 0); if (ndl > 0) { const sh = op.sinSombra ? 1 : sombraCoches(P, add(q, mul(n, 0.01)), LUNA, 60, op.coche); for (let k = 0; k < 3; k++) col[k] += m.alb[k] * A.luna[k] * ndl * sh * kx; } }
  const v = mul(d, -1);
  for (const L of P._luces) { if (op.coche && L.de === op.coche && dentro) continue; const I = irradiar(L, q, n, P); if (!I) continue; let sh = 1;
    if (L.sombra && !op.sinSombra && I.k > 0.002) sh = sombraCoches(P, add(q, mul(n, 0.01)), I.l, I.dd, op.coche);
    if (L.tipo === 'foco' && P.objetos && I.k > 0.0005 && !op.dentro) sh *= sombraObjetos(P, add(q, mul(n, 0.01)), I.l, I.dd, op.obj);
    if (sh <= 0) continue; const e = I.k * sh * kx * (0.55 + 0.45 * ao); for (let k = 0; k < 3; k++) col[k] += m.alb[k] * L.c[k] * e;
    if (m.spec) { const hv = nrm(add(I.l, v)), sp = Math.pow(Math.max(dot(n, hv), 0), m.rough || 40) * m.spec * 0.12 * e; for (let k = 0; k < 3; k++) col[k] += sp * L.c[k]; } }
  const rd = dot(d, n), r = sub(d, mul(n, 2 * rd)), fres = Math.pow(1 - Math.max(0, -rd), 5), kr = (m.coat || 0) * (0.04 + 0.9 * fres);
  if (kr > 0.005) { const env = dentro ? [0.004, 0.004, 0.005] : entorno(r, P); for (let k = 0; k < 3; k++) col[k] = col[k] * (1 - kr * 0.5) + env[k] * kr * ao; }
  if (m.emit) for (let k = 0; k < 3; k++) col[k] += m.emit[k];
  return col; }
function entorno(r, P) { if (r[1] >= 0) { const hc = colina(r, P); if (hc) return hc; const c = cielo(r, P);
    // reflejos de las farolas y de la marquesina en el barniz (manchas de luz en el entorno)
    let e = c; for (const L of P._luces) { if (L.tipo !== 'farola' && L.tipo !== 'panel') continue; const v = sub(L.p, P.pos), dd = len(v); if (dd > 90) continue; const al = dot(r, mul(v, 1 / dd)); if (al > 0.995) e = add(e, mul(L.c, (al - 0.995) * 60 / (1 + dd * 0.05))); }
    return e; }
  const k = cl(-r[1] * 3), a = P.alba || 0; return lerp3([0.012, 0.012, 0.014], [0.25, 0.24, 0.24], a).map(v => v * (1 - 0.6 * k)); }
function sombrearCoche(P, c, q, d, nivel, pix) {
  const M = c.M, l = R.aLocal(M, q), E = c.E || {}, f = (x, y, z) => sdCoche(c, x, y, z); f(l[0], l[1], l[2]); const parte = PARTE, id = SUBID;
  const nl = normalDe(f, l, 0.0015), n = nrm(R.dirMundo(M, nl));
  if (parte === 0 && c.tipo === 'abierto') { const g = VH.cristal(l); if (g && Math.abs(VH.cavidad(l[0], l[1], l[2])) < 0.08) return vidrio(P, c, q, d, n, l, g, nivel, pix); }
  let m, dentro = false;
  if (parte === 16 || (parte === 0 && id === 5 && nl[2] < -0.55 && Math.abs(l[0]) > (c.tipo === 'berlina' ? 0.93 : 0.95))) {   // espejos (interior y exteriores): reflejan la carretera
    const rd = dot(d, n), rr = sub(d, mul(n, 2 * rd)), cara = parte === 16 ? (nl[2] < -0.6 && Math.abs(l[0]) < 0.11 && Math.abs(l[1] - 1.27) < 0.026) : true;
    if (cara) { const rf = nivel < 3 ? rayoMundo(P, add(q, mul(n, 0.01)), rr, pix, nivel + 1).c : [0.01, 0.01, 0.012]; return rf.map(v => v * 0.82 + 0.004); }
    m = { alb: [0.02, 0.02, 0.022], spec: 0.8, rough: 60, coat: 0.3 }; }
  else if (parte === 17) { const D = c._dl || l; m = D[0] > -0.8 ? { alb: [0.05, 0.05, 0.055], spec: 0.3, rough: 20 } : { alb: c.color || CO.material(0, -0.9, 0.7, 0.3, [-1, 0, 0], E).alb, spec: 1.3, rough: 180, coat: 0.9 }; }
  else if (parte === 20) m = c._ex.m;
  else if (c.tipo === 'berlina' && parte === 0) { m = BE.material(id, l[0], l[1], l[2], nl, Object.assign({}, E, { color: c.color })); if (m.emit && c.luces === false) m = Object.assign({}, m, { emit: null }); }
  else if (c.tipo === 'berlina') m = BE.materialRueda(parte - 1, l[0], l[1], l[2], E);
  else if (parte === 0) { const cav = c.tipo === 'abierto' ? VH.cavidad(l[0], l[1], l[2]) : 9;
    if (c.tipo === 'abierto' && Math.abs(cav) < 0.012) { dentro = true; m = l[1] > 1.2 ? { alb: [0.3, 0.29, 0.27], spec: 0.05, rough: 6 } : { alb: [0.05, 0.05, 0.055], spec: 0.4, rough: 30, coat: 0.05 }; }
    else { m = CO.material(id, l[0], l[1], l[2], nl, Object.assign({}, E, { color: c.color || E.color }));
      if (E.danoK && l[0] > 0.2 && l[2] > 0.6) { const a = aplastado(E, l[0], l[1], l[2]); if (a > 0.02) { const raya = 0.6 + 0.4 * n2(l[2] * 60, l[1] * 60); m = Object.assign({}, m, { alb: m.alb.map((v, i) => mix(v, [0.32, 0.3, 0.29][i] * raya, cl((a - 0.02) * 6))), coat: (m.coat || 0) * (1 - cl(a * 5)), emit: m.emit && l[0] > 0.3 ? null : m.emit }); } }
      if (E.toqueTras > 0 && l[2] < -1.95 && l[1] > 0.24 && l[1] < 0.64) { const r = 0.6 + 0.4 * Math.sin(l[0] * 70 + l[1] * 13); m = Object.assign({}, m, { alb: m.alb.map(v => mix(v, 0.2 * r, cl(E.toqueTras * 0.7))), coat: (m.coat || 0) * (1 - 0.6 * E.toqueTras) }); }
      if (m.emit && c.luces === false) m = Object.assign({}, m, { emit: null }); } }
  else if (parte === 10) { dentro = true; m = CB.material(id, l, nl, c.S); if (c.S && c.S.oscuro) m = Object.assign({}, m, { emit: null }); }
  else if (parte === 13) m = { alb: [0.75, 0.75, 0.73], spec: 0.3, rough: 10 };
  else if (parte === 14) m = { alb: [0.82, 0.8, 0.76], spec: 1.6, rough: 200, coat: 0.6 };
  else if (parte === 15) { const r = Math.hypot(l[0] - c.S.taza[0], l[2] - c.S.taza[2]); m = { alb: r > 0.026 ? [0.32, 0.2, 0.1] : [0.05, 0.025, 0.012], spec: 2, rough: 300, coat: 0.7 }; }
  else m = CO.materialRueda(parte - 1, l[0], l[1], l[2], E);
  let ao = 1; { let o = 0, wgt = 1; for (let i = 1; i <= 5; i++) { const hh = 0.025 * i, dd = f(l[0] + nl[0] * hh, l[1] + nl[1] * hh, l[2] + nl[2] * hh); o += (hh - dd) * wgt; wgt *= 0.6; } ao = cl(1 - 4.5 * o, 0.15, 1); }
  if (!dentro) ao *= mix(0.5, 1, cl(q[1] / 0.45 + 0.3 * n[1]));
  let col = iluminar(P, q, n, d, m, ao, { dentro, coche: c });
  if (dentro && c.S) {   // luz del cuadro y de la pantalla (cálida y algo azulada), luz de techo cálida (siesta)
    const ls = c.S.luzSalp == null ? 1 : c.S.luzSalp, lt = c.S.luzTecho || 0;
    if (ls > 0) { const Ls = R.aMundo(M, [-0.3, 0.93, 0.5]), v = sub(Ls, q), d2 = dot(v, v), ndl = Math.max(dot(n, nrm(v)), 0) * 0.85 + 0.15, k = ls * 0.42 / (d2 + 0.05) * ndl * ao; for (let i = 0; i < 3; i++) col[i] += m.alb[i] * [0.9, 0.62, 0.38][i] * k;
      const Lp = R.aMundo(M, [0, 0.93, 0.6]), v2 = sub(Lp, q), d22 = dot(v2, v2), nd2 = Math.max(dot(n, nrm(v2)), 0), k2 = ls * 0.16 / (d22 + 0.05) * nd2 * ao; for (let i = 0; i < 3; i++) col[i] += m.alb[i] * [0.35, 0.55, 0.9][i] * k2; }
    if (lt > 0) { const Lt = R.aMundo(M, [0, 1.33, -0.2]), v = sub(Lt, q), d2 = dot(v, v), ndl = Math.max(dot(n, nrm(v)), 0), k = lt * 0.5 / (d2 + 0.08) * ndl * ao; for (let i = 0; i < 3; i++) col[i] += m.alb[i] * [1.0, 0.7, 0.4][i] * k; } }
  if (m.piel) { for (let i = 0; i < 3; i++) col[i] += m.alb[i] * [0.25, 0.08, 0.05][i] * ao * 0.06; }
  return col; }
/* Luna de cristal: tintada (deja ver el habitáculo iluminado), reflejo de Fresnel, y rota tras el golpe (telaraña lechosa). */
function vidrio(P, c, q, d, n, l, g, nivel, pix) {
  const E = c.E || {}, f = (x, y, z) => sdCoche(c, x, y, z), ld = R.dirLocal(c.M, d); let t = 0.004;
  for (let i = 0; i < 40; i++) { const lp = add(l, mul(ld, t)), s = f(lp[0], lp[1], lp[2]); if (s > 0.002) break; t += Math.max(-s, 0.003); }
  const p = add(q, mul(d, t + 0.002)), rot = (E.cristalesRotos || 0) * (g.zona === 'parab' ? 1 : (l[0] > 0 ? 1 : 0.4));
  const tinte = g.zona === 'parab' ? 0.78 : (P.tinteLunas || 0.5), tras = nivel < 3 ? rayoMundo(P, p, d, pix, nivel + 1).c : [0.01, 0.01, 0.012];
  const rd = dot(d, n), rr = sub(d, mul(n, 2 * rd)), fres = 0.04 + 0.96 * Math.pow(1 - Math.abs(rd), 5), env = entorno(rr, P), col = [0, 0, 0];
  let lech = 0; if (rot > 0) { const ip = g.zona === 'parab' ? [0.45, 1.12] : [-0.6, 1.2], u = g.zona === 'parab' ? l[0] : l[2], v = l[1], du = u - ip[0], dv = v - ip[1], r = Math.hypot(du, dv), ang = Math.atan2(dv, du);
    const radial = Math.pow(Math.abs(Math.sin(ang * 9 + 3 * n2(r * 8, 1))), 30), anillo = Math.pow(Math.abs(Math.sin(r * 55 + 2 * n2(ang * 3, 2))), 25), cel = n2(u * 70, v * 70); lech = cl(rot * (0.55 + 0.45 * Math.max(radial, anillo) + 0.3 * cel) * sm(0.9, 0.1, r * 0.5)); }
  for (let k = 0; k < 3; k++) col[k] = tras[k] * tinte * (1 - lech * 0.9) + env[k] * fres * 0.9 + lech * (P._amb.cielo[k] * 2 + 0.012);
  // luz de los focos y farolas sobre la telaraña de la luna rota
  if (lech > 0) for (const L of P._luces) { const I = irradiar(L, q, null, P); if (I) for (let k = 0; k < 3; k++) col[k] += lech * L.c[k] * I.k * 0.25; }
  return col; }
function sombrearPersona(P, F, q, d) {   // ropa oscura mate, cabeza lisa: se leen por el contorno y el brillo de borde
  const f = (x, y, z) => SI.sd(F, x, y, z), n = normalDe(f, q, 0.003); f(q[0], q[1], q[2]); const parte = F.parte;
  const m = parte === 'cabeza' ? { alb: F.colC || [0.03, 0.026, 0.024], spec: 0.25, rough: 10 } : parte === 'pierna' ? { alb: F.colP, spec: 0.15, rough: 8 } : { alb: F.col, spec: 0.35, rough: 14 };
  let ao = 1; { let o = 0, wgt = 1; for (let i = 1; i <= 3; i++) { const hh = 0.03 * i, dd = f(q[0] + n[0] * hh, q[1] + n[1] * hh, q[2] + n[2] * hh); o += (hh - dd) * wgt; wgt *= 0.6; } ao = cl(1 - 3 * o, 0.3, 1); }
  const col = iluminar(P, q, n, d, m, ao, {}); const rim = Math.pow(1 - Math.abs(dot(n, d)), 3);   // borde: tela que recoge la luz de faros y farolas a contraluz
  let ef = 0; for (const L of P._luces) { if (L.tipo !== 'foco' && L.tipo !== 'farola' && L.tipo !== 'panel') continue; const v = sub(L.p, q), dd = len(v); if (dd > 40) continue; const al = -dot(nrm(v), d); if (al > 0.3) ef += al * L.c[0] / (dd * dd + 4) * (L.tipo === 'foco' ? 0.6 : 0.25); }
  for (let k = 0; k < 3; k++) col[k] += rim * Math.min(ef, 2) * [0.9, 0.82, 0.7][k] * 0.16;
  { const lu = 0.3 * col[0] + 0.55 * col[1] + 0.15 * col[2], f = 1 / (1 + 22 * lu); for (let k = 0; k < 3; k++) col[k] *= f; }   // siluetas: aunque les den los faros, siguen oscuras (contorno legible, sin rasgos)
  return col; }
function sombrearObjeto(P, ob, q, d) {
  const n = normalDe(ob.f, q, 0.003), m = ob.mat(q, n); if (m.emit && !m.spec) return m.emit.slice();
  let ao = 1; { let o = 0, wgt = 1; for (let i = 1; i <= 3; i++) { const hh = 0.04 * i, dd = ob.f(q[0] + n[0] * hh, q[1] + n[1] * hh, q[2] + n[2] * hh); o += (hh - dd) * wgt; wgt *= 0.6; } ao = cl(1 - 2.5 * o, 0.25, 1); }
  return iluminar(P, q, n, d, m, ao, { obj: ob }); }
// sombra blanda de los objetos frente a una luz (los faros y la linterna hacen sombra con lo que hay en la calzada)
function sombraObjetos(P, q, l, dd, saltar) { let s = 1; for (const ob of P.objetos || []) { if (ob === saltar || ob.sinSombra) continue; const b = rayCaja(q, l, ob.caja); if (!b || b[0] > dd) continue;
    let t = Math.max(b[0], 0.02); for (let i = 0; i < 32 && t < Math.min(b[1], dd); i++) { const h = ob.f(q[0] + l[0] * t, q[1] + l[1] * t, q[2] + l[2] * t); if (h < 0.002) return 0; s = Math.min(s, 7 * h / t); t += Math.max(h, 0.02); } }
  return cl(s); }
function sombrearObj(P, e, q, d) {
  const f = e.m === 'bionda' ? (x, y, z) => sdBiondaD(x, y, z, P) : e.f, n = normalDe(f, q, 0.004), a = P.alba || 0; let m;
  if (e.m === 'bionda' || e.m === 'biondaMed') { const D = e.m === 'bionda' && P.biondaD ? P.biondaD(q[2]) : 0, rasp = D > 0.05 ? cl(D * 3) * (0.6 + 0.4 * n2(q[2] * 40, q[1] * 40)) : 0;
    m = { alb: lerp3([0.46, 0.48, 0.5], [0.3, 0.24, 0.2], rasp * 0.6), spec: mix(1.6, 0.6, rasp), rough: 40, coat: 0.35 * (1 - rasp) }; }
  else if (e.m === 'hito') { const banda = q[1] > 0.72 && q[1] < 0.9, capta = q[1] > 0.78 && q[1] < 0.86 && Math.abs(n[2]) > 0.5; m = { alb: capta ? [0.9, 0.5, 0.05] : (banda ? [0.03, 0.03, 0.03] : [0.74, 0.74, 0.72]), spec: 0.4, rough: 20, retro: capta ? [9, 4.5, 0.6] : null }; }
  else if (e.m === 'farola') { m = { alb: [0.12, 0.125, 0.13], spec: 0.8, rough: 80, coat: 0.3 }; const F = e.F; if (q[1] < F.cab[1] - 0.05 && Math.abs(q[0] - F.cab[0]) < 0.4 && n[1] < -0.5) m = { alb: [0.9, 0.85, 0.7], emit: F.t === 'led' ? [14, 14.5, 15.5] : [16, 8.4, 2.4], spec: 1, rough: 50 }; }
  else if (e.m === 'marquesina') { const dx = q[0] - MQ.cx, dz = q[2] - MQ.cz;
    if (n[1] < -0.6 && q[1] < MQ.y - MQ.gr + 0.02) { const pan = fract(dx / 2.6) > 0.15 && fract(dx / 2.6) < 0.85 && fract(dz / 2.1) > 0.25 && fract(dz / 2.1) < 0.75; m = pan ? { alb: [0.9, 0.9, 0.9], emit: [7.5, 7.7, 8] } : { alb: [0.75, 0.76, 0.78], spec: 0.3, rough: 20 }; }
    else if (Math.abs(n[1]) < 0.5 && q[1] > MQ.y - MQ.gr + 0.05) { const franja = q[1] > MQ.y - 0.1 && q[1] < MQ.y + 0.12; m = { alb: franja ? [0.05, 0.55, 0.5] : [0.85, 0.86, 0.88], emit: franja ? [0.03, 0.4, 0.36] : [0.16, 0.165, 0.17], spec: 0.5, rough: 40 }; }
    else m = { alb: [0.7, 0.72, 0.75], spec: 0.8, rough: 60, coat: 0.2 }; }
  else if (e.m === 'surtidor') { m = { alb: q[1] < 0.16 ? [0.55, 0.55, 0.52] : [0.82, 0.83, 0.85], spec: 1.0, rough: 80, coat: 0.4 }; if (q[1] > 1.25 && q[1] < 1.55 && Math.abs(n[2]) > 0.7) m = { alb: [0.02, 0.03, 0.04], emit: [0.2, 0.55, 0.45], spec: 2, rough: 300, coat: 0.8 }; }
  else { const [x0, x1, z0, z1] = AREA.tienda; if (n[0] < -0.7 && q[1] > 0.25 && q[1] < 3.3 && q[2] > z0 + 1 && q[2] < z1 - 1) { const mont = fract((q[2] - z0) / 2.5) < 0.04, est = Math.abs(fract(q[1] / 0.55) - 0.5) < 0.07 && q[1] < 2.0 && fract((q[2] - z0) / 7) < 0.75, gente = 0;
      m = mont ? { alb: [0.15, 0.15, 0.16], spec: 1, rough: 80 } : { alb: [0.02, 0.02, 0.02], spec: 2.2, rough: 500, coat: 0.85, emit: est ? [0.55, 0.42, 0.3] : [1.5, 1.15, 0.72] }; }
    else m = { alb: [0.7, 0.68, 0.64], spec: 0.3, rough: 20 }; }
  let ao = 1; { let o = 0, wgt = 1; for (let i = 1; i <= 3; i++) { const hh = 0.08 * i, dd = f(q[0] + n[0] * hh, q[1] + n[1] * hh, q[2] + n[2] * hh); o += (hh - dd) * wgt; wgt *= 0.6; } ao = cl(1 - 2 * o, 0.3, 1); }
  let col = iluminar(P, q, n, d, m, ao, { sinSombra: true });
  if (m.retro) { let ef = 0; for (const L of P._luces) if (L.tipo === 'foco') { const I = irradiar(L, q, null, P); if (I) ef += I.k * L.c[0] / 30; } for (let k = 0; k < 3; k++) col[k] += m.retro[k] * Math.min(ef, 0.6) * 1.4; }
  return col; }

// ============================================================================ reloj de arena 3D (metáfora de los 20 min de siesta): tapas de madera, columnas, ampolla de vidrio,
//   arena que brilla y baja, y un «sol nocturno» que cruza por encima. P.reloj = { p (centro), s (escala, alto 1 m × s), arena 0..1, orbe 0..1 }
const rgR = y => 0.035 + 0.215 * Math.max(0, 1 - Math.pow((Math.abs(y) - 0.25) / 0.25, 2)) ;
function sdReloj(RL, x, y, z) {   // coordenadas locales (sin escala); -> { d, id } 1 tapa · 2 columna · 3 vidrio · 4 arena
  const r = Math.hypot(x, z); let d = 9, id = 0;
  const tapa = Math.max(r - 0.33, Math.abs(Math.abs(y) - 0.505) - 0.035) - 0.008; if (tapa < d) { d = tapa; id = 1; }
  for (let k = 0; k < 3; k++) { const a = k * 2.0944 + 0.5, c = Math.hypot(x - 0.275 * Math.cos(a), z - 0.275 * Math.sin(a)) - 0.017 - 0.006 * Math.cos(y * 40); const cc = Math.max(c, Math.abs(y) - 0.47); if (cc < d) { d = cc; id = 2; } }
  if (Math.abs(y) < 0.475) { const v = Math.max(Math.abs(r - rgR(y)) - 0.004, Math.abs(y) - 0.47); if (v < d) { d = v; id = 3; } }
  const A = RL.arena, yt = 0.02 + 0.38 * (1 - A), ri = rgR(y) - 0.012, top = Math.max(r - ri, 0.02 - y, y - yt - 0.04 * (1 - r / 0.25)), yb = -0.47 + 0.3 * A, bot = Math.max(r - ri, -0.47 - y, y - (yb - 0.5 * r)), chorro = A > 0.001 && A < 0.999 ? Math.max(r - 0.005, Math.abs(y + 0.22) - 0.24) : 9;
  const ar = Math.min(A < 0.999 ? top : 9, bot, chorro); if (ar < d) { d = ar; id = 4; }
  return { d, id }; }
const orbeLocal = RL => { const a = Math.PI * (1 - RL.orbe); return [0.82 * Math.cos(a), 0.12 + 0.72 * Math.sin(a), 0]; };   // el «sol nocturno» cruza en arco por encima del reloj
function rayoReloj(P, o, d, Tmax, nivel, pix) { const RL = P.reloj; if (!RL || RL.s < 0.02) return null; const s = RL.s, oc = mul(sub(o, RL.p), 1 / s);
  if (RL.orbe != null && RL.orbe > 0 && RL.orbe < 1) { const v = sub(oc, orbeLocal(RL)), b = dot(v, d), cc = dot(v, v) - 0.075 * 0.075, D = b * b - cc;
    if (D > 0) { const t = -b - Math.sqrt(D); if (t > 0 && t * s < Tmax) { const n = nrm(add(v, mul(d, t))), mu = Math.max(0, -dot(n, d)); return { T: t * s, c: mul([3.2, 2.5, 1.5], 0.55 + 0.45 * mu) }; } } }
  const tp = dot(mul(oc, -1), d), q2 = dot(oc, oc) - tp * tp; if (q2 > 0.5 * 0.5 || tp + 0.6 < 0) return null;
  const f = (x, y, z) => sdReloj(RL, x, y, z).d, t = marchar(f, oc, d, Math.max(0, tp - 0.6), Math.min(tp + 0.6, Tmax / s), 0.0015, 120); if (t < 0) return null;
  const ql = add(oc, mul(d, t)), id = sdReloj(RL, ql[0], ql[1], ql[2]).id, n = normalDe(f, ql, 0.002), q = add(RL.p, mul(ql, s)); let c;
  if (id === 3) { const rd = dot(d, n), rr = sub(d, mul(n, 2 * rd)), fres = 0.05 + 0.95 * Math.pow(1 - Math.abs(rd), 5); const tras = nivel < 4 ? rayoMundo(P, add(q, mul(d, 0.012 * s)), d, pix, nivel + 1).c : [0, 0, 0];
    c = add(mul(tras, 0.92), mul(entorno(rr, P), fres * 1.2)); c = add(c, mul([0.9, 0.7, 0.45], Math.pow(1 - Math.abs(rd), 3) * 0.06)); }
  else { const m = id === 1 ? { alb: [0.2, 0.1, 0.045], spec: 0.8, rough: 60, coat: 0.5 } : id === 2 ? { alb: [0.55, 0.4, 0.16], spec: 2.2, rough: 200, coat: 0.8 } : { alb: [0.9, 0.6, 0.28], emit: [1.5, 0.92, 0.38] };
    c = iluminar(P, q, n, d, m, 1, { sinSombra: true }); }
  return { T: t * s, c }; }
// ============================================================================ trazado
function rayoMundo(P, o, d, pix, nivel = 0) {
  let T = 1e9, tipo = 0, quien = null;
  for (const c of P.coches) { const s = c.bs, vx = s[0] - o[0], vy = s[1] - o[1], vz = s[2] - o[2], tp = vx * d[0] + vy * d[1] + vz * d[2], q2 = vx * vx + vy * vy + vz * vz - tp * tp;
    if ((q2 > s[3] * s[3] || tp + s[3] < 0) && vx * vx + vy * vy + vz * vz > s[3] * s[3]) continue;
    const M = c.M, lo = R.aLocal(M, o), ld = R.dirLocal(M, d), b = rayCaja(lo, ld, (c.tipo === 'camion' ? CAJA_CAMION : c.tipo === 'berlina' ? CAJA_B : CAJA)); if (!b || b[0] > T) continue;
    const th = marchar((x, y, z) => sdCoche(c, x, y, z), lo, ld, Math.max(b[0], 0), Math.min(b[1], T), Math.max(0.0004, tp * pix * 0.4), nivel ? 140 : 260); if (th > 0 && th < T) { T = th; tipo = 2; quien = c; } }
  for (const F of P.personas || []) { const b = rayCaja(o, d, F.caja); if (!b || b[0] > T) continue; const th = marchar((x, y, z) => SI.sd(F, x, y, z), o, d, Math.max(b[0], 0), Math.min(b[1], T), Math.max(0.0008, b[0] * pix * 0.5), nivel ? 80 : 140); if (th > 0 && th < T) { T = th; tipo = 4; quien = F; } }
  for (let e = 0; e < OBJ.length; e++) { const ob = OBJ[e], f = ob.m === 'bionda' ? (x, y, z) => sdBiondaD(x, y, z, P) : ob.f; for (const bx of P._cajas[e]) { const b = rayCaja(o, d, bx); if (!b || b[0] > T) continue;
    const th = marchar(f, o, d, b[0], Math.min(b[1], T), Math.max(0.002, b[0] * pix * 0.6), nivel ? 60 : 120); if (th > 0 && th < T) { T = th; tipo = 3; quien = ob; } } }
  for (const ob of P.objetos || []) { const b = rayCaja(o, d, ob.caja); if (!b || b[0] > T) continue; const th = marchar(ob.f, o, d, Math.max(b[0], 0), Math.min(b[1], T), Math.max(0.0008, b[0] * pix * 0.5), nivel ? 80 : 160); if (th > 0 && th < T) { T = th; tipo = 5; quien = ob; } }
  if (d[1] < -1e-6) { const tg = -o[1] / d[1]; if (tg < T) { T = tg; tipo = 1; } }
  let c, prof = 1e5; const A = P._amb;
  if (P.reloj) { const r = rayoReloj(P, o, d, T, nivel, pix); if (r) return { c: r.c, prof: r.T }; }
  if (!tipo) c = colina(d, P) || cielo(d, P);
  else { const q = add(o, mul(d, T)); prof = T;
    if (tipo === 1) { const ay = Math.max(Math.abs(d[1]), 0.02), fpx = T * pix, fz = fpx / ay * Math.abs(d[2]) + fpx, fx = fpx / ay * Math.abs(d[0]) + fpx;
      const S = suelo(q[0], q[2], fx, fz, P), ao = aoSuelo(P, q), n = S.rug ? nrm(S.rug) : [0, 1, 0];
      c = iluminar(P, q, n, d, { alb: S.alb, spec: S.spec * (1 - 0.5 * S.linea), rough: S.rough }, ao, {});
      if (S.linea > 0) { let ef = 0; for (const L of P._luces) if (L.tipo === 'foco') { const I = irradiar(L, q, n, P); if (I) ef += I.k; } for (let k = 0; k < 3; k++) c[k] += S.alb[k] * ef * 30 * 0.9 * S.linea; }   // pintura retrorreflectante
      if (S.emit) for (let k = 0; k < 3; k++) c[k] += S.emit[k];
      // brillo húmedo suave: reflejo difuso del cielo a ras
      { const fres = Math.pow(1 - ay, 5) * 0.25 * S.spec; const env = cielo([d[0], -d[1], d[2]], P); for (let k = 0; k < 3; k++) c[k] += env[k] * fres; } }
    else if (tipo === 2) c = sombrearCoche(P, quien, q, d, nivel, pix);
    else if (tipo === 4) c = sombrearPersona(P, quien, q, d);
    else if (tipo === 5) c = sombrearObjeto(P, quien, q, d);
    else c = sombrearObj(P, quien, q, d);
    const kf = 1 - Math.exp(-T / (P.alba ? 700 : 420)); c = lerp3(c, A.niebla, kf); }
  return { c, prof }; }
function aoSuelo(P, q) { let k = 1; for (const c of P.coches) { const dx = q[0] - c.x, dz = q[2] - c.z; if (dx * dx + dz * dz > 40) continue; const l = R.aLocal(c.M, [q[0], 0, q[2]]);
  if (c.tipo === 'camion') { const d = box3(Math.abs(l[0]) - 1.2, 0, Math.abs(l[2] + 1.2) - 6.8); k *= 1 - 0.6 * sm(0.9, -0.1, d); continue; }
  const d = box3(Math.abs(l[0]) - 0.82, 0, Math.abs(l[2]) - 2.0); k *= 1 - 0.85 * sm(0.6, -0.15, d) * cl(1.2 - (c.alt || 0)); } return k; }
function prepararMundo(P) { prepararCoches(P); if (P.huellas && !P.huellasGrid) prepararHuellas(P); P._amb = ambiente(P);
  const L = lucesEscena(P); P._luces = L.filter(l => len(sub(l.p, P.pos)) < (l.rango + (P.vista || 260)));
  const o = P.pos, z0 = o[2] - (P.vista || 600), z1 = o[2] + (P.vista || 600); P._cajas = OBJ.map(e => e.cajaF(Math.min(z0, z1), Math.max(z0, z1)).filter(b => !(e.m === 'farola' && Math.abs(e.F.z - o[2]) > (P.vista || 600)))); }
function trazar(P, w, h, filas) {
  const C = R.camara(P, w, h), col = new Float32Array(w * filas.length * 3), depth = new Float32Array(w * filas.length); prepararMundo(P);
  for (let jj = 0; jj < filas.length; jj++) { const j = filas[jj]; for (let i = 0; i < w; i++) {
    const { c, prof } = rayoMundo(P, C.pos, C.rayo(i, j), C.pix), k3 = 3 * (jj * w + i); col[k3] = c[0]; col[k3 + 1] = c[1]; col[k3 + 2] = c[2]; depth[jj * w + i] = prof; } }
  return { col, depth }; }

// ============================================================================ post: halos de las luces, chispas, reloj de arena, desenfoque, fundido + acabado de reventon
function post(P, w, h, col, depth) {
  const C = R.camara(P, w, h), s = h / 1280, ex = P.expo || 1;
  if (ex !== 1) for (let k = 0; k < col.length; k++) col[k] *= ex;
  if (P.apertura > 0) dof(P, w, h, col, depth);
  // halos (luces con halo): núcleo + corona + destello horizontal suave, con prueba de profundidad
  for (const H of P.halos || []) { const pr = C.proy(H.p); if (!pr) continue; const [px, py, pz] = pr; if (px < -200 * s || px > w + 200 * s || py < -200 * s || py > h + 200 * s) continue;
    const ii = Math.round(px), jj = Math.round(py); if (ii >= 0 && jj >= 0 && ii < w && jj < h && depth[jj * w + ii] < pz - (H.tol || 0.4)) continue;
    const R0 = Math.min(18 * s, Math.max(1.0 * s, (H.r || 0.15) / pz / (2 * C.th) * h)), RC = Math.min(60 * s, R0 * (H.corona || 7)), I = (H.i || 1) * ex, RM = RC * 5, rx = Math.ceil(H.raya ? RM * 2.2 : RM), ry = Math.ceil(RM);
    for (let j = Math.max(0, jj - ry); j <= Math.min(h - 1, jj + ry); j++) for (let i = Math.max(0, ii - rx); i <= Math.min(w - 1, ii + rx); i++) { const dx = i - px, dy = j - py, r2 = dx * dx + dy * dy, r = Math.sqrt(r2), ven = Math.pow(cl(1 - r / RM), 2);
      let g = Math.exp(-r2 / (R0 * R0)) * 2.2 + Math.exp(-r / RC) * 0.22 * ven; if (H.raya) g += Math.exp(-dy * dy / (R0 * R0 * 0.3)) * Math.exp(-Math.abs(dx) / (RC * 2.5)) * 0.1 * Math.pow(cl(1 - Math.abs(dx) / (RM * 2.2)), 2); const k = 3 * (j * w + i);
      if (depth[j * w + i] < pz - 0.6) g *= 0.22;   // lo que está delante de la luz tapa casi todo su halo (las siluetas se recortan contra él)
      for (let q = 0; q < 3; q++) col[k + q] += H.c[q] * g * I; } }
  // chispas (trazos incandescentes con desenfoque de movimiento)
  for (const S of P.chispas || []) { const A = C.proy(S.a), B = C.proy(S.b); if (!A || !B) continue; const L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L > h * 0.4) continue; const n = Math.max(2, Math.ceil(L * 1.5));
    for (let k = 0; k <= n; k++) { const u = k / n, x = mix(A[0], B[0], u), y = mix(A[1], B[1], u), zz = mix(A[2], B[2], u), ix = Math.round(x), iy = Math.round(y); if (ix < 1 || iy < 1 || ix >= w - 1 || iy >= h - 1) continue; if (depth[iy * w + ix] < zz - 0.2) continue;
      const a = S.i * (0.3 + 0.7 * u) * ex * Math.min(1, 3 / n); for (const [oi, oj, wt] of [[0, 0, 1], [1, 0, 0.2], [-1, 0, 0.2], [0, 1, 0.2], [0, -1, 0.2]]) { const kk = 3 * ((iy + oj) * w + ix + oi); col[kk] += 3.2 * a * wt; col[kk + 1] += 1.4 * a * wt; col[kk + 2] += 0.3 * a * wt; } } }
  const out = R.post(Object.assign({}, P, { cruz: 0, flechas: null }), w, h, col, depth, P.t || 0);
  if (P.fundido > 0) { const f = 1 - cl(P.fundido); for (let k = 0; k < out.length; k++) out[k] = out[k] * f; }
  return out; }
function cajaBlur(src, w, h, r) { const tmp = new Float32Array(src.length), out = new Float32Array(src.length), n = 2 * r + 1;
  for (let j = 0; j < h; j++) for (let q = 0; q < 3; q++) { let acc = 0; for (let i = -r; i <= r; i++) acc += src[3 * (j * w + cl(i, 0, w - 1)) + q];
    for (let i = 0; i < w; i++) { tmp[3 * (j * w + i) + q] = acc / n; acc += src[3 * (j * w + Math.min(w - 1, i + r + 1)) + q] - src[3 * (j * w + Math.max(0, i - r)) + q]; } }
  for (let i = 0; i < w; i++) for (let q = 0; q < 3; q++) { let acc = 0; for (let j = -r; j <= r; j++) acc += tmp[3 * (cl(j, 0, h - 1) * w + i) + q];
    for (let j = 0; j < h; j++) { out[3 * (j * w + i) + q] = acc / n; acc += tmp[3 * (Math.min(h - 1, j + r + 1) * w + i) + q] - tmp[3 * (Math.max(0, j - r) * w + i) + q]; } }
  return out; }
function dof(P, w, h, col, depth) { const s = h / 1280, foco = P.foco || len(sub(P.mira, P.pos)), r1 = Math.max(1, Math.round(2.5 * s)), r2 = Math.max(2, Math.round(7 * s)), B1 = cajaBlur(col, w, h, r1), B2 = cajaBlur(B1, w, h, r2);
  for (let k = 0; k < w * h; k++) { const z = Math.min(depth[k], 400), c = P.apertura * s * Math.abs(1 - foco / z) * 16; if (c < 0.7) continue; const u = cl((c - 0.7) / (r1 * 1.6)), v = cl((c - r1 * 1.6) / (r2 * 1.8));
    for (let q = 0; q < 3; q++) { const a = mix(col[3 * k + q], B1[3 * k + q], u); col[3 * k + q] = mix(a, B2[3 * k + q], v); } } }
module.exports = { foco, irradiar, CRUCE, sombrearObjeto, orbeLocal, trazar, post, camara: R.camara, rayoMundo, prepararMundo, sdCoche, suelo, zonaSuelo, sdBiondaD, lucesEscena, FAR, MQ, AREA, XB, BANDA, xSalida, xEntrada, LUNA,
  marcoCoche: R.marcoCoche, aLocal: R.aLocal, aMundo: R.aMundo, dirMundo: R.dirMundo, dirLocal: R.dirLocal };
