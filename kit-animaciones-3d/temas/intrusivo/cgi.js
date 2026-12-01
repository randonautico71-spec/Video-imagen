'use strict';
/* PENSAMIENTOS INTRUSIVOS · CGI REALISTA (SDF / ray marching en Node, sin GPU). Unidades: metros. El tráfico avanza hacia −z.
   Paisaje coherente de autopista nocturna bajo la lluvia:
   - calzada de 2 carriles por sentido con arcén, asfalto mojado con charcos (reflejos alargados en el posproceso), marcas viales y captafaros;
   - mediana New Jersey de hormigón con farolas de doble brazo cada 40 m (luz cálida), quitamiedos de doble onda con postes;
   - talud con hierba, cuneta, pinar en ladera y colinas; ciudad iluminada en el horizonte bajo nubes teñidas por su resplandor;
   - pórtico de señales y paso elevado de hormigón en puntos fijos del recorrido; tráfico en ambos sentidos.
   Coche protagonista (berlina roja) con interior visible a través del cristal: asientos, volante, salpicadero que ilumina, conductor
   (cabeza esculpida del kit, pelo, torso con chaqueta, manos en el volante), retrovisor con foto colgada. Bocadillo de pensamiento
   (nube de esferas fundidas, translúcida con borde brillante) con tres puntos que suben de la cabeza; su interior muestra un clip.
   Choque imaginado: volantazo, impacto contra el quitamiedos con abolladura, cristales, chispas y agua; sin heridos.
   Oso polar (cuadrúpedo SDF del motor del kit con pelaje), y escenas de los bocadillos: funeral y oficina.
   node temas/intrusivo/render.cjs <toma|todas> <carpeta>   ·   TOMA=<id> fuerza una toma   ·   CLIPS=<carpeta con bocadillos> */
const fs = require('fs'), path = require('path');
const M = require('../../sdf/motor'), CB = require('../persona/cabeza');

// ------------------------------------------------------------------ utilidades
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, len = Math.hypot;
const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = x => { x = cl(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const fr = x => x - Math.floor(x);
const h1 = n => fr(Math.sin(n * 127.1 + 311.7) * 43758.5453);
const h2 = (a, b) => fr(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
function hash3(x, y, z) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vn(x, y, z) { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let u = x - xi, v = y - yi, w = z - zi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = hash3(xi, yi, zi), b = hash3(xi + 1, yi, zi), c = hash3(xi, yi + 1, zi), d = hash3(xi + 1, yi + 1, zi), e = hash3(xi, yi, zi + 1), f = hash3(xi + 1, yi, zi + 1), g = hash3(xi, yi + 1, zi + 1), h = hash3(xi + 1, yi + 1, zi + 1);
  return mix(mix(mix(a, b, u), mix(c, d, u), v), mix(mix(e, f, u), mix(g, h, u), v), w); }
const fbm = (x, y, z, o = 4) => { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y, z); n += a; a *= .5; x *= 2.03; y *= 2.03; z *= 2.03; } return s / n; };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const sdBox = (x, y, z, bx, by, bz) => { const qx = Math.abs(x) - bx, qy = Math.abs(y) - by, qz = Math.abs(z) - bz; return len(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0); };
const sdRB = (x, y, z, bx, by, bz, r) => sdBox(x, y, z, bx - r, by - r, bz - r) - r;
const sdCyl = (a, b, r, h) => { const dx = len(a, 0) - r, dy = Math.abs(b) - h; return Math.min(Math.max(dx, dy), 0) + len(Math.max(dx, 0), Math.max(dy, 0)); };   // a = radial, b = eje
let NOVIDRIO = false, PLANO = false;   // PLANO: la calzada (y = 0, |x| < 11,2) la interseca el renderizador de forma exacta
const sdEll = M.sdEll, sdRC = M.sdRC, sdCap = M.sdCap;
const vnorm = a => { const l = len(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vmul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], vlerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// ------------------------------------------------------------------ carretera y paisaje (coordenadas del mundo)
const RD = { carrilA: 2.3, carrilB: 5.85, borde: 7.75, arcen: 10.0, rail: 10.55, med: .35 };   // x > 0: nuestro sentido (hacia −z)
const FAROLA_DZ = 40, PORTICO_Z = [-160, -720], PUENTE_Z = [-440, -1020];
function alturaTerreno(x, z) {
  const ax = Math.abs(x); if (ax < 11.2) return -.02;
  const lado = x > 0 ? 1 : -1, d = ax - 11.2;
  let h = -Math.min(d, 2.2) * .55;                                          // cuneta
  if (d > 2.2) h = -1.2 + (d - 2.2) * (lado > 0 ? .22 : .18) * ss(2.2, 9, d); // ladera que sube
  h += (fbm(x * .025, 0, z * .025, 3) - .5) * 6 * ss(8, 40, d) + (vn(x * .1, 1, z * .1) - .5) * .6 * ss(4, 12, d);
  h += ss(60, 160, d) * 18 * fbm(x * .008 + 3, 0, z * .008, 3);             // colinas
  return h;
}
// mapa de alturas precalculado (rejilla de 2 m, x ∈ [−300, 300], z ∈ [−1700, 500]); fuera de él, la función exacta
const HM = { x0: -300, z0: -1700, d: 2, nx: 301, nz: 1101, a: null };
function alturaRapida(x, z) {
  if (!HM.a) { HM.a = new Float32Array(HM.nx * HM.nz); for (let j = 0; j < HM.nz; j++) for (let i = 0; i < HM.nx; i++) HM.a[j * HM.nx + i] = alturaTerreno(HM.x0 + i * HM.d, HM.z0 + j * HM.d); }
  const fx = (x - HM.x0) / HM.d, fz = (z - HM.z0) / HM.d; if (fx < 0 || fz < 0 || fx >= HM.nx - 1 || fz >= HM.nz - 1) return alturaTerreno(x, z);
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, A = HM.a, k = j * HM.nx + i;
  return mix(mix(A[k], A[k + 1], u), mix(A[k + HM.nx], A[k + HM.nx + 1], u), v);
}
function sdTerreno(x, y, z) { const ax = Math.abs(x); if (ax < 11.2) return PLANO ? Math.max(11.2 - ax, (y + .02) * .55) : y + .02; if (y > 45) return y - 38; const ax2 = Math.abs(x) - 11.2; return (y - (ax2 < 3 ? alturaTerreno(x, z) : alturaRapida(x, z))) * .55; }
function sdMediana(x, y, z) { // perfil New Jersey extruido a lo largo de z
  const ax = Math.abs(x), base = .3, cuello = .09, alto = .82;
  const w = y < .08 ? base : y < .33 ? mix(base, .2, (y - .08) / .25) : mix(.2, cuello, (y - .33) / (alto - .33));
  return Math.max(ax - w, Math.abs(y - alto / 2) - alto / 2) * .9;
}
function sdQuitamiedos(x, y, z, golpe) { // x = 10.55 (y en el otro sentido, simétrico); doble onda + postes cada 2 m
  const s = x > 0 ? 1 : -1; let px = Math.abs(x) - RD.rail;
  if (golpe && s > 0) px += golpe(z);                                         // abolladura del impacto
  const onda = Math.max(Math.abs(px) - .03 - .035 * Math.cos((y - .67) * 20), Math.abs(y - .67) - .17);
  const zz = ((z % 2) + 2) % 2 - 1, poste = sdBox(px - .16, y - .38, zz, .06, .38, .05);
  return Math.min(onda, poste);
}
function sdFarolas(x, y, z) {   // en la mediana: poste de 10 m y dos brazos curvos con luminaria
  const zr = ((z % FAROLA_DZ) + FAROLA_DZ) % FAROLA_DZ - FAROLA_DZ / 2, ax = Math.abs(x);
  if (len(ax, zr) > 4.5 || y > 11) return Math.max(len(ax, zr) - 4, 0) + .5;
  const poste = Math.max(len(x, zr) - mix(.13, .07, cl(y / 10)), Math.abs(y - 5) - 5);
  const bx = ax - mix(0, 2.4, cl(ax / 2.4)), by = y - (9.4 + .45 * Math.sin(Math.PI * cl(ax / 2.6)) * .8), brazo = Math.max(len(bx * .0 + 0, by, zr) - .055, ax - 2.5, -ax);
  const lum = sdRB(ax - 2.6, y - 9.5, zr, .38, .07, .16, .05);
  return Math.min(poste, brazo, lum);
}
const LAMPARAS = z0 => { const r = []; const k0 = Math.floor((z0 + FAROLA_DZ / 2) / FAROLA_DZ); for (let k = k0 - 3; k <= k0 + 3; k++) for (const s of [-1, 1]) r.push([s * 2.6, 9.4, k * FAROLA_DZ]); return r; };
function sdPortico(x, y, z) { let d = 1e9; for (const zp of PORTICO_Z) { const dz = z - zp; if (Math.abs(dz) > 6) { d = Math.min(d, Math.abs(dz) - 5); continue; }
    const pil = Math.min(sdBox(x - 11.3, y - 3.6, dz, .22, 3.6, .22), sdBox(x + .0, y - 3.6, dz, .22, 3.6, .22));
    const viga = sdBox(x - 5.6, y - 7.0, dz, 5.9, .28, .28), cartel = sdRB(x - 5.6, y - 5.9, dz + .32, 3.4, 1.15, .06, .08);
    d = Math.min(d, pil, viga, cartel); } return d; }
function sdPuente(x, y, z) { let d = 1e9; for (const zb of PUENTE_Z) { const dz = z - zb; if (Math.abs(dz) > 12) { d = Math.min(d, Math.abs(dz) - 11); continue; }
    const tablero = sdBox(x, y - 7.6, dz, 60, .7, 6), pretil = sdBox(x, y - 8.65, Math.abs(dz) - 5.8, 60, .35, .12), pilas = Math.min(sdBox(Math.abs(x) - 13.5, y - 3.4, dz, .7, 3.6, 3.5), sdBox(x, y - 3.4, dz, .5, 3.6, 3.5));
    d = Math.min(d, tablero, pretil, pilas); } return d; }
const PINO_H = new Map();
function sdPinar(x, y, z) {   // pinos en rejilla con jitter, sobre la ladera
  const ax = Math.abs(x); if (ax < 24) return ax < 20 ? 24 - ax : 4;
  const C = 7, ix = Math.floor(x / C), iz = Math.floor(z / C); let d = 1e9;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const cx = ix + a, cz = iz + b; if (hash3(cx, 7, cz) < .25) continue;
    const px = (cx + .2 + .6 * hash3(cx, 1, cz)) * C, pz = (cz + .2 + .6 * hash3(cx, 2, cz)) * C; if (Math.abs(px) < 25) continue;
    const kc = cx * 100003 + cz; let g = PINO_H.get(kc); if (g === undefined) { g = alturaRapida(px, pz); PINO_H.set(kc, g); if (PINO_H.size > 50000) PINO_H.clear(); }
    const hgt = 9 + 9 * hash3(cx, 3, cz), r0 = hgt * .22, qx = x - px, qz = z - pz, qy = y - g, rr = len(qx, qz);
    if (rr > r0 + 2 || qy > hgt + 1) { d = Math.min(d, Math.max(rr - r0, qy - hgt, -qy) * .8 + .3); continue; }
    const capas = r0 * (1 - cl(qy / hgt)) * (.82 + .18 * Math.abs(Math.sin(qy * 2.2 + hash3(cx, 4, cz) * 6))) + (vn(qx * 2, qy * 2, qz * 2) - .5) * .35;
    const copa = Math.max(rr - capas, qy - hgt, 1.6 - qy) * .7, tronco = Math.max(rr - .2, qy - 2, -qy - 1);
    d = Math.min(d, copa, tronco); }
  return d; }

// ------------------------------------------------------------------ coches
const COL = { rojo: [.62, .03, .025], blanco: [.7, .7, .68], gris: [.18, .19, .2], azul: [.04, .12, .42], negro: [.02, .022, .025], amarillo: [.7, .42, .03], verde: [.05, .25, .16], plata: [.42, .43, .44] };
// coche en sus coordenadas (x derecha, y arriba, −z delante); devuelve distancia; con info, la parte
function sdCoche(x, y, z, o, info) {
  const b = sdRB(x, y - .78, z, 1.05, .8, 2.5, .2); if (b > .25 && !info) return b;
  const ax = Math.abs(x);
  // carrocería baja con capó en pendiente y paragolpes redondeados
  let cuerpo = sdRB(x, y - .63, z, .91, .31, 2.34, .19);
  cuerpo = smax(cuerpo, y - (.97 - ss(-.9, -2.35, z) * .14 - ss(1.9, 2.35, z) * .05), .08);
  cuerpo = smax(cuerpo, (-z - 2.34) + (y - .48) * (y > .48 ? .35 : -.25), .12);
  // habitáculo: parabrisas, techo, luneta y lados que se cierran (vidrio como cáscara fina)
  let cab = smax(((-.95 + 2.1 * (y - .95)) - z) / 2.33, y - 1.42, .1); cab = smax(cab, (z - (1.9 - 1.75 * (y - .95))) / 2.02, .1); cab = smax(cab, ax - (.84 - (y - .95) * .42), .08); cab = Math.max(cab, .93 - y);
  // el habitáculo es una cáscara de vidrio de 2 cm con techo macizo (así se ve el interior); con NOVIDRIO solo queda el techo
  const techo = Math.max(cab, 1.395 - y), cascara = NOVIDRIO ? techo : Math.min(Math.max(Math.abs(cab + .012) - .012, -(y - .9)), techo);
  let d = smin(cuerpo, cascara, .05);
  // pasos de rueda y ruedas
  for (const zr of [-1.43, 1.43]) { const arco = len(y - .34, z - zr) - .43; d = smax(d, -Math.max(arco, -(ax - .62)), .03); }
  let rueda = 1e9; for (const zr of [-1.43, 1.43]) { const r = len(y - .34, z - zr), w = ax - .8; rueda = Math.min(rueda, Math.max(r - .335, Math.abs(w) - .115) - .03); }
  d = Math.min(d, rueda);
  // retrovisores
  const esp = sdRB(ax - .99, y - 1.0, z + .72, .1, .07, .06, .03); d = Math.min(d, esp);
  // abolladura del choque (esquina delantera derecha)
  if (o && o.dano > 0) { const dd = len(x - .9, (y - .7) * .8, z + 2.3) - .9; if (dd < 0) d += o.dano * .18 * (-dd) * cl(1 - (-dd) / .9 + .4); }
  if (info) { info.rueda = rueda <= d + .002; info.cab = cab; info.cuerpo = cuerpo; info.esp = esp <= d + .002; }
  return d;
}
// interior (en coordenadas del coche): asientos, salpicadero, volante, conductor
const CONDUCTOR = { x: -.37, cabeza: [-.37, 1.21, .32] };
function sdInterior(x, y, z, o, info) {
  const b = sdBox(x, y - .95, z - .2, .85, .5, 1.6); if (b > .1 && !info) return b + .05;
  let d = 1e9, m = 'int';
  const asiento = (sx) => Math.min(sdRB(x - sx, y - .55, z - .35, .26, .08, .26, .06), sdRB(x - sx, y - .9, z - .66, .25, .32, .07, .06) - 0, sdRB(x - sx, y - 1.27, z - .66, .13, .08, .06, .04));
  d = Math.min(asiento(-.37), asiento(.37), sdRB(x, y - .78, z - 1.45, .72, .24, .2, .08));
  const salp = sdRB(x, y - .82, z + .78, .84, .13, .26, .08); if (salp < d) { d = salp; m = 'salpicadero'; }
  // volante: aro inclinado delante del conductor
  const vx = x - CONDUCTOR.x, vy = y - 1.0, vz = z + .32, ca = Math.cos(.45), sa = Math.sin(.45), ry = vy * ca - vz * sa, rz = vy * sa + vz * ca;
  const aro = len(len(vx, ry) - .19, rz) - .022, buje = Math.max(len(vx, ry) - .06, Math.abs(rz) - .03), col = sdCap(x, y, z, CONDUCTOR.x, .95, -.25, CONDUCTOR.x, .88, -.6, .035);
  const vol = Math.min(aro, buje, col); if (vol < d) { d = vol; m = 'volante'; }
  // conductor: torso con chaqueta, brazos a las 10 y 2, manos, cuello y cabeza
  const cond = sdConductor(x, y, z, o, info); if (cond < d) { d = cond; m = 'conductor'; }
  // retrovisor interior y foto colgada que se balancea
  const ret = sdRB(x - .0, y - 1.33, z + .55, .13, .035, .02, .015); if (ret < d) { d = ret; m = 'retrovisor'; }
  const ang = o ? o.foto : 0, fx = x - Math.sin(ang) * .14, fy = y - 1.3 + .14 * Math.cos(ang) - .0, cuerda = sdCap(x, y, z, 0, 1.3, -.54, Math.sin(ang) * .12, 1.3 - .12 * Math.cos(ang), -.54, .0012);
  const foto = sdBox(fx, fy + .0, z + .54, .035, .045, .003); if (Math.min(cuerda, foto) < d) { d = Math.min(cuerda, foto); m = foto < cuerda ? 'foto' : 'cuerda'; }
  if (info) info.m = m;
  return d;
}
function sdConductor(x, y, z, o, info) {
  const C = CONDUCTOR, rsp = o ? o.respira : 0;
  const tb = len(x - C.x, y - 1.0, z - .5) - .55; if (tb > .05 && !info) return tb + .03;
  let d = sdRC(x, y, z, C.x, .72, .58, C.x, 1.06 + rsp * .01, .6, .19, .2 + rsp * .012);                 // torso
  d = smin(d, sdEll(x - C.x, y - 1.06, z - .6, .23, .08, .13), .06);                                  // hombros
  const brazo = (s) => { const h = [C.x + s * .19, 1.06, .6], cdo = [C.x + s * .27, .87, .12], mano = [C.x + s * .165, 1.086, -.355];
    return Math.min(sdRC(x, y, z, ...h, ...cdo, .055, .045), sdRC(x, y, z, ...cdo, ...mano, .045, .035), sdEll(x - mano[0], y - mano[1], z - mano[2], .045, .05, .055)); };
  const br = Math.min(brazo(-1), brazo(1)); d = smin(d, br, .03);
  if (info) info.mano = Math.min(...[-1, 1].map(s => len(x - (C.x + s * .165), y - 1.086, z + .355) - .06));
  const cue = sdRC(x, y, z, C.x, 1.06, .6, C.x, 1.18, .5, .055, .05); d = smin(d, cue, .03);
  const cab = sdCabezaCond(x, y, z, o); if (info) { info.cabeza = cab; info.manos = br; info.torso = d; }
  return Math.min(d, cab);
}
// cabeza del kit (metros, x delante) mirando hacia −z del coche; expresión: o.miedo 0..1 (ojos muy abiertos se simulan con párpados recogidos)
function cabLocal(x, y, z, o) { const C = CONDUCTOR.cabeza, g = o ? o.giroCab || 0 : 0, px = x - C[0], py = y - C[1], pz = z - C[2]; const cg = Math.cos(g), sg = Math.sin(g);
  const fx = -pz * cg + px * sg, sx = px * cg + pz * sg; return [fx + .074, py - .003, sx]; }
function sdCabezaCond(x, y, z, o, tag) {
  const C = CONDUCTOR.cabeza, b = len(x - C[0], y - C[1], z - C[2] - .01) - .17; if (b > .02 && !tag) return b;
  const [hx, hy, hz] = cabLocal(x, y, z, o); let d = CB.cabezaSDF(hx, hy, hz);
  const pelo = Math.max(sdEll(hx + .02, hy - .03, hz, .108, .104, .088) - .004 * vn(hx * 300, hy * 90, hz * 300), -(hy - .005 + (hx - .05) * .7));
  d = Math.min(d, pelo);
  if (tag) return { d, pelo: pelo <= d + .0004, hx, hy, hz };
  return d;
}
// bocadillo: nube de esferas fundidas sobre el techo + tres puntos que suben desde la cabeza
function nubeForma(x, y, z, B) {   // en coordenadas del bocadillo (centro, escala B.s)
  const s = B.s; let d = 1e9;
  for (const [a, b, r] of [[-.55, -.05, .42], [-.15, .18, .5], [.32, .12, .46], [.62, -.06, .36], [.1, -.2, .44], [-.35, -.22, .34]]) d = smin(d, len(x - a * s, y - b * s, z * 1.7) - r * s, .18 * s);
  return d * .85;
}
function sdBocadillo(x, y, z, B) {
  if (!B || B.a <= .01) return 1e9;
  const qx = x - B.c[0], qy = y - B.c[1], qz = z - B.c[2]; const b = len(qx, qy, qz) - B.s * 1.3 - 1.6; if (b > .3) return b;
  const K = S.base;   // la nube mira siempre a la cámara
  let d = nubeForma(qx * K.r[0] + qy * K.r[1] + qz * K.r[2], qx * K.u[0] + qy * K.u[1] + qz * K.u[2], qx * K.f[0] + qy * K.f[1] + qz * K.f[2], B);
  for (const p of B.puntos) d = Math.min(d, len(x - p[0], y - p[1], z - p[2]) - p[3]);
  return d;
}

// ------------------------------------------------------------------ estado del mundo por tiempo
const V = 24;   // m/s (86 km/h)
const Z0 = 0;
// tráfico: coches propios del plano (posición en función de t); el héroe se calcula aparte
const TRAFICO = (() => { const r = []; const R = s => h1(s * 13.37);
  const cols = ['blanco', 'gris', 'azul', 'negro', 'plata', 'amarillo', 'verde', 'blanco', 'gris', 'azul', 'plata', 'negro', 'blanco', 'azul', 'gris', 'plata'];
  for (let i = 0; i < 16; i++) { const carril = i % 2 ? RD.carrilA : RD.carrilB, dz = (i - 7.5) * 9.5 + (R(i) - .5) * 3; if (carril === RD.carrilB && Math.abs(dz) < 12) continue; r.push({ x: carril, dz, v: carril === RD.carrilB ? V : V + (R(i + 5) - .5) * 1.2, col: COL[cols[i]], sent: 1 }); }   // en el carril del protagonista, a su misma velocidad (nunca lo alcanzan)
  for (let i = 0; i < 12; i++) r.push({ x: -(i % 2 ? RD.carrilA : RD.carrilB), dz: -500 + i * 85 + R(i + 40) * 20, v: -26 - R(i + 30) * 4, col: COL[cols[(i + 3) % cols.length]], sent: -1 });
  return r; })();

// planos (tiempos orientativos del plan visual; el montaje los cuadra con la voz)
const TOMAS = [
  { id: 'p01', t0: 0.0, t1: 2.0, tipo: 'choque' }, { id: 'p02', t0: 2.0, t1: 5.0, tipo: 'lateral' },
  { id: 'p03', t0: 5.0, t1: 9.0, tipo: 'cenital' }, { id: 'p04', t0: 9.0, t1: 12.7, tipo: 'lateral' },
  { id: 'p05', t0: 12.7, t1: 14.7, tipo: 'inserto' }, { id: 'p06', t0: 14.7, t1: 18.4, tipo: 'orbita' },
  { id: 'p07', t0: 18.4, t1: 20.4, tipo: 'inserto' }, { id: 'p08', t0: 20.4, t1: 24.2, tipo: 'general' },
  { id: 'p09', t0: 24.2, t1: 26.2, tipo: 'inserto' }, { id: 'p10', t0: 26.2, t1: 30.0, tipo: 'general' },
  { id: 'p11', t0: 30.0, t1: 34.0, tipo: 'frontal' }, { id: 'p12', t0: 34.0, t1: 38.0, tipo: 'general' },
  { id: 'p13', t0: 38.0, t1: 42.0, tipo: 'general' }, { id: 'p14', t0: 42.0, t1: 44.5, tipo: 'general' },
  { id: 'p15', t0: 44.5, t1: 46.7, tipo: 'elevada' }, { id: 'p16', t0: 46.7, t1: 51.2, tipo: 'general' },
  // contenidos de los bocadillos (se renderizan aparte, pequeños)
  { id: 'b_choque', t0: 0, t1: 2.2, tipo: 'choque', bocadillo: 1 }, { id: 'b_oso', t0: 26.2, t1: 30.4, tipo: 'oso', bocadillo: 1 },
  { id: 'b_funeral', t0: 0, t1: 4.2, bocadillo: 1, mundo: 1 }, { id: 'b_oficina', t0: 0, t1: 4.2, bocadillo: 1, mundo: 1 },
  { id: 'b_nube', t0: 0, t1: 2, bocadillo: 1, mundo: 1 }, { id: 'b_llave', t0: 0, t1: 2, bocadillo: 1, mundo: 1 }, { id: 'b_casa', t0: 0, t1: 2, bocadillo: 1, mundo: 1 },
];
const MARGEN = 0.8;
const tomaDe = t => { const f = process.env.TOMA; if (f) return TOMAS.find(q => q.id === f); let q = TOMAS[0]; for (const x of TOMAS) if (!x.bocadillo && t >= x.t0) q = x; return q; };

// coche protagonista: posición y giro; en el choque imaginado (u = s desde el inicio) da el volantazo y golpea el quitamiedos
function heroe(t, q) {
  if (q && q.tipo === 'choque') { const u = t - q.t0, zc = Z0 - V * u;
    const giro = ss(.45, .95, u), x = RD.carrilB + giro * 3.4 + ss(.95, 1.25, u) * .7 - ss(1.25, 2.2, u) * .15;
    const yaw = -.42 * ss(.45, .9, u) * (1 - ss(1.15, 1.6, u)) - .28 * ss(1.15, 1.7, u);
    const frena = u > 1.15 ? (u - 1.15) : 0, zz = zc + frena * frena * 8;
    return { x: Math.min(x, RD.rail - 1.05), z: zz, yaw, dano: ss(1.12, 1.3, u), impacto: 1.18, u, choque: true }; }
  return { x: RD.carrilB, z: Z0 - V * t, yaw: 0, dano: 0 };
}

// ------------------------------------------------------------------ clips de los bocadillos (RGB crudo)
const BW = 480, BH = 320, cache = new Map();
function cuadroBoc(nombre, i) { const dir = process.env.CLIPS; if (!dir) return null; const base = path.join(dir, nombre);
  let n = cache.get(nombre); if (n === undefined) { try { n = fs.readdirSync(base).filter(f => f.endsWith('.rgb')).length; } catch { n = 0; } cache.set(nombre, n); }
  if (!n) return null; i = Math.max(0, Math.min(n - 1, i)); const f = path.join(base, String(i).padStart(4, '0') + '.rgb'); let b = cache.get(f);
  if (b === undefined) { try { b = fs.readFileSync(f); } catch { b = null; } cache.set(f, b); if (cache.size > 60) cache.delete([...cache.keys()].find(k => k.endsWith('.rgb'))); } return b; }
const LUT = new Float32Array(256); for (let i = 0; i < 256; i++) LUT[i] = Math.pow(i / 255, 2.2);

let S = null;
// ------------------------------------------------------------------ cámaras por plano (relativas al coche o al mundo)
function camara(q, t, H) {
  const u = cl((t - q.t0) / (q.t1 - q.t0)), c = [H.x, 0, H.z], w = .04 * Math.sin(t * 2.1) + .03 * Math.sin(t * 3.3);
  let eye, target, fov = 42;
  switch (q.id) {
    case 'p01': case 'b_choque': { const zc = H.z; eye = [mix(RD.carrilB, H.x, .5) - 3.4, 3.3, zc + 10.5 - u * 1.5]; target = [H.x + .3, .7, zc - 1.5]; fov = q.bocadillo ? 44 : 48; break; }
    case 'p02': eye = [c[0] - 4.6, 2.9, c[2] + mix(6.5, 2.5, u)]; target = [c[0] - .2, 1.9, c[2] - .6]; fov = 50; break;
    case 'p03': eye = [c[0] - 3.5, mix(34, 26, ease(u)), c[2] + mix(30, 24, u)]; target = [c[0] - 2, 0, c[2] - 14]; fov = 56; break;
    case 'p04': eye = [RD.arcen - .4, 3.2, c[2] + mix(16, -4, u)]; target = [RD.carrilA, 1.8, c[2] + mix(4, -14, u)]; fov = 52; break;
    case 'p05': eye = [c[0] - 1.45, 1.22, c[2] + .15 - u * .1]; target = [c[0] + CONDUCTOR.x + .05, 1.04, c[2] - .3]; fov = 40; break;
    case 'p06': { const a = mix(-.5, 1.3, u), r = 9.5; eye = [c[0] + Math.sin(a) * r, 3.2, c[2] + Math.cos(a) * r]; target = [c[0], 1.6, c[2]]; fov = 46; break; }
    case 'p07': eye = [c[0] + CONDUCTOR.x + .22 + u * .03, 1.2, c[2] - .8 + u * .05]; target = [c[0] + CONDUCTOR.x, 1.23, c[2] + .32]; fov = 38; break;
    case 'p08': eye = [c[0] + 4.2, 2.6, c[2] + mix(-5.5, -3.5, u)]; target = [c[0], 1.9, c[2] + .2]; fov = 50; break;
    case 'p09': eye = [c[0] + .1 - u * .05, 1.22, c[2] - .2]; target = [c[0] + .01, 1.19, c[2] - .54]; fov = 40; break;
    case 'p10': eye = [c[0] - 4.4, 3.4, c[2] + mix(5, 1, u)]; target = [c[0] - .2, 2.3, c[2] - .8]; fov = 50; break;
    case 'p11': eye = [c[0] - .2 + u * .25, .95, c[2] - 2.6 - mix(.4, 1.6, u)]; target = [c[0] + .3, .95, c[2] - 11]; fov = 38; break;
    case 'p12': { const k = subida(q, t); eye = [c[0] - 4.6, 3.2, c[2] + mix(7, 4, u)]; target = [c[0] - .1 * k, 2.4 + 1.2 * k, c[2] - .5 - 7 * k]; fov = 52; break; }
    case 'p13': { const k = subida(q, t); eye = [c[0] + 4.2, 3.0, c[2] + mix(3, 6.5, u)]; target = [c[0] + .1 * k, 2.4 + 1.2 * k, c[2] - .5 - 7 * k]; fov = 52; break; }
    case 'p14': { const k = subida(q, t); eye = [c[0] - 3.4, 2.4, c[2] + 10]; target = [c[0], 2.2 + 1.4 * k, c[2] - 3 - 8 * k]; fov = 52; break; }
    case 'p15': eye = [c[0] - 1, mix(4, 14, ease(u)), c[2] + mix(10, 16, u)]; target = [c[0], .8, c[2] - 12]; fov = 50; break;
    case 'p16': { const dt = t - q.t0; eye = [c[0] - 1.4, 2.4, Z0 - V * q.t0 + 7 - V * .72 * dt]; target = [c[0] - .2, 1.2, c[2] - 12]; fov = 44; break; }
    case 'b_oso': eye = [c[0] + 3, 1.6, c[2] - 6]; target = [c[0] + 2, 1.2, c[2] - 26]; fov = 44; break;
    default: eye = [c[0] - 6, 2.5, c[2] + 8]; target = c;
  }
  eye[1] += w * (q.tipo === 'inserto' ? .08 : .4);
  return { eye, target, fov };
}

// ------------------------------------------------------------------ bocadillo del plano: qué muestra y dónde está
// el bocadillo se suelta del coche y se aleja flotando por delante (más pequeño con la distancia); la cámara lo sigue
const subida = (q, t) => ease(ss(q.t0 + .9, q.t1 + .6, t));
function bocadillos(q, t, H) {
  const r = []; if (q.bocadillo) return r;
  const yaw = H.yaw, cab = cocheAMundo(H, CONDUCTOR.cabeza);
  const mk = (base, s, a, clip, fi) => { const c = [base[0], base[1] + 2.35 * s, base[2] - .1]; const puntos = [];
    for (let i = 0; i < 3; i++) { const k = (i + 1) / 4, sube = .04 * Math.sin(t * 2.4 + i); puntos.push([mix(base[0], c[0], k) - .1 * i, mix(1.62, c[1] - .55 * s, k) + sube, mix(base[2], c[2], k), (.06 + .045 * i) * s]); }
    return { c, s: 1.05 * s, a, clip, fi, puntos }; };
  const base = [cab[0], cab[1] + .05, cab[2]];
  switch (q.id) {
    case 'p02': { const a = ss(2.15, 2.6, t); r.push(mk(base, ss(2.0, 2.9, t) * .9 + .1, a, 'b_choque', Math.floor((t - 2.0) * 30 * .9) % 66)); break; }
    case 'p03': { for (const c of S.trafico.filter(c => c.sent === 1)) { const k = c.idx; if (k === 7) continue; const on = ss(5.3 + k * .13, 5.6 + k * .13, t); if (on > 0) r.push(mk([c.x, 1.55, c.z + .3], 1.35, on, ['b_nube', 'b_llave', 'b_casa', 'b_choque'][k % 4], 20)); }
      r.push(mk(base, 1.35, ss(5.2, 5.5, t), 'b_choque', 40)); break; }
    case 'p04': { for (const c of S.trafico.filter(c => c.sent === 1 && Math.abs(c.z - H.z) < 40)) r.push(mk([c.x, 1.55, c.z + .3], .8, 1, ['b_nube', 'b_llave', 'b_casa'][c.idx % 3], Math.floor(t * 30) % 60)); r.push(mk(base, .9, 1, 'b_choque', Math.floor(t * 30) % 66)); break; }
    case 'p05': case 'p06': { const congelar = q.id === 'p06' ? Math.min(Math.floor((t - 14.7) * 30), 33) : Math.floor((t - 12.7) * 30) % 66; r.push(mk(base, 1, 1, 'b_choque', q.id === 'p06' ? Math.min(33, 20 + congelar) : congelar)); break; }
    case 'p07': case 'p08': { if (q.id === 'p07') { const B = mk(base, 1, 1, 'b_choque', 33); B.puntos = []; r.push(B); break; } const enc = q.id === 'p08' ? 1 - .35 * ss(21.5, 23.6, t) : 1, tiem = q.id === 'p08' ? (1 - ss(21.5, 23.6, t)) * .06 : .05;
      const B = mk(base, enc, 1, 'b_choque', 33); B.c = vadd(B.c, [Math.sin(t * 37) * tiem, Math.sin(t * 29) * tiem, 0]); r.push(B); break; }
    case 'p10': r.push(mk(base, 1, 1, 'b_oso', Math.floor((t - 26.2) * 30))); break;
    case 'p11': break;
    case 'p12': { r.push(mk(base, 1, 1, 'b_funeral', Math.floor((t - 34) * 30))); const sub = subida(q, t); r[0].c = vadd(r[0].c, [-.3 * sub, 1.8 * sub, -9 * sub]); r[0].puntos = r[0].puntos.map(p => [p[0], p[1], p[2], p[3] * (1 - ss(0, .35, sub))]).filter(p => p[3] > .005); r[0].a = 1 - ss(q.t1 + .3, q.t1 + .8, t); break; }
    case 'p13': { r.push(mk(base, 1, 1, 'b_oficina', Math.floor((t - 38) * 30))); const sub = subida(q, t); r[0].c = vadd(r[0].c, [.3 * sub, 1.8 * sub, -9 * sub]); r[0].puntos = r[0].puntos.map(p => [p[0], p[1], p[2], p[3] * (1 - ss(0, .35, sub))]).filter(p => p[3] > .005); r[0].a = 1 - ss(q.t1 + .3, q.t1 + .8, t); break; }
    case 'p14': { r.push(mk(base, 1, 1, 'b_choque', 30)); const sub = subida(q, t); r[0].c = vadd(r[0].c, [0, 2.2 * sub, -11 * sub]); r[0].puntos = r[0].puntos.map(p => [p[0], p[1], p[2], p[3] * (1 - ss(0, .35, sub))]).filter(p => p[3] > .005); r[0].a = 1 - ss(q.t1 + .3, q.t1 + .8, t); break; }
  }
  return r;
}
function cocheAMundo(H, p) { const c = Math.cos(H.yaw), s = Math.sin(H.yaw); return [H.x + p[0] * c + p[2] * s, p[1], H.z - p[0] * s + p[2] * c]; }
function mundoACoche(H, x, y, z) { const dx = x - H.x, dz = z - H.z, c = Math.cos(H.yaw), s = Math.sin(H.yaw); return [dx * c - dz * s, y, dx * s + dz * c]; }

// ------------------------------------------------------------------ preparación del fotograma
let REFL = false;
const MUNDOS = require('./mundos'); let DELEGADO = null; const delegados = {};
function prepara(t) {
  const q0 = tomaDe(t); if (q0 && q0.mundo) { DELEGADO = delegados[q0.id] || (delegados[q0.id] = MUNDOS.crear(q0.id)); return { ...DELEGADO.prepara(t - q0.t0), post: { lluvia: 0, bloom: .6, rayas: 0 } }; }
  DELEGADO = null;
  const q = q0, H = heroe(t, q);
  const tr = TRAFICO.map((c, idx) => ({ ...c, idx, z: H.z + c.dz - (c.v - V) * (t - (q.tipo === 'choque' ? q.t0 : 0)) * (c.sent === 1 ? 1 : 1) - (c.sent === 1 ? 0 : 0) }));
  // los del otro sentido: posición absoluta
  for (const c of tr) if (c.sent === -1) c.z = c.dz - c.v * t + (H.z - (Z0 - V * t)) * 0 + (Z0 - V * t);
  const cam = camara(q, t, H);
  S = { t, q, H, cam, trafico: tr.filter(c => Math.abs(c.z - cam.eye[2]) < 260 && !(q.id === 'p08' && c.sent === 1 && Math.abs(c.z - H.z) < 22) && !(q.id === 'p16' && c.sent === 1 && c.x === RD.carrilB && c.z > H.z)), dano: H.dano || 0,
    o: { dano: H.dano || 0, foto: .35 * Math.sin(t * 2.6) * (q.id === 'p09' ? 1 : .3), respira: q.id === 'p08' ? Math.sin((t - 20.4) * 1.6) * ss(21.4, 22, t) : .3 * Math.sin(t * 1.3), giroCab: q.id === 'p07' ? -.25 : 0 },
    oso: q.id === 'p11' || q.id === 'b_oso', bocadillos: [], lamparas: LAMPARAS(cam.eye[2]), luzInt: q.tipo === 'inserto' ? 1.4 : 1 };
  { const f = vnorm(vsub(cam.target, cam.eye)), r = vnorm(vcross(f, [0, 1, 0])), u = vcross(r, f); S.base = { f, r, u }; }
  S.bocadillos = bocadillos(q, t, H);
  // impacto contra el quitamiedos (solo en el choque imaginado)
  S.golpe = H.choque && H.u > H.impacto ? (z => { const zi = Z0 - V * (q.t0 + H.impacto) - 2; const k = ss(0, .18, H.u - H.impacto); return k * .32 * Math.exp(-Math.pow((z - zi) / 2.6, 2)); }) : null;
  S.particulas = H.choque ? particulas(H) : null;
  // luces de los coches (faros y pilotos) para iluminar y para el brillo
  S.lucesCoche = []; const add = (Hc, sent) => { for (const sx of [-.62, .62]) { S.lucesCoche.push({ p: cocheAMundo(Hc, [sx, .68, -2.38]), col: [2.6, 2.4, 2.0], dir: [-Math.sin(Hc.yaw) * 0 + 0, -.06, -1], tipo: 'faro' }); S.lucesCoche.push({ p: cocheAMundo(Hc, [sx, .76, 2.38]), col: [1.6, .05, .04], tipo: 'piloto' }); } };
  add(H); for (const c of S.trafico) add({ x: c.x, z: c.z, yaw: c.sent === 1 ? 0 : Math.PI }, c.sent);
  { const E = cam.eye, cerca = (p, r) => len(p[0] - E[0], p[2] - E[2]) < r; S.haloL = []; const k0 = Math.round(E[2] / FAROLA_DZ); for (let k = k0 - 6; k <= k0 + 6; k++) for (const sx of [-1, 1]) S.haloL.push([sx * 2.6, 9.3, k * FAROLA_DZ]); S.haloC = S.lucesCoche.filter(l => cerca(l.p, 160)); }
  return { t, eye: cam.eye, target: cam.target, fov: cam.fov, far: 1400, pasos: 260, plano: { y: 0, ancho: 11.2 }, post: { lluvia: q.id === 'p07' ? .35 : q.tipo === 'inserto' ? 0 : 1, bloom: 1, rayas: 1 } };
}
function particulas(H) {   // cristales, chispas y gotas desde el punto de impacto
  const u = H.u - H.impacto; if (u < 0) return null; const p0 = cocheAMundo(H, [.95, .75, -2.2]), r = [];
  for (let i = 0; i < 46; i++) { const tipo = i < 18 ? 'cristal' : i < 34 ? 'chispa' : 'agua', a = h1(i * 3.1) * 6.28, e = .2 + .8 * h1(i * 7.7), sp = (tipo === 'chispa' ? 9 : 5) * (.4 + h1(i * 1.9));
    const vx = Math.cos(a) * sp * .6 + 2, vy = e * sp * .8, vz = Math.sin(a) * sp * .6 - 6, k = u;
    r.push({ p: [p0[0] + vx * k, Math.max(.02, p0[1] + vy * k - 4.9 * k * k), p0[2] + vz * k], r: tipo === 'cristal' ? .025 : tipo === 'chispa' ? .018 : .03, tipo, vida: tipo === 'chispa' ? 1 - ss(.2, .7, u) : 1 }); }
  return r; }

// ------------------------------------------------------------------ geometría completa
function escena(x, y, z, info) {
  let d = sdTerreno(x, y, z), m = 'suelo';
  const c = (dd, mm) => { if (dd < d) { d = dd; m = mm; } };
  c(sdMediana(x, y, z), 'hormigon');
  if (Math.abs(x) > 9.5 && Math.abs(x) < 11.5 && y < 1.2) c(sdQuitamiedos(x, y, z, S.golpe), 'rail');
  if (Math.abs(x) < 4.5) c(sdFarolas(x, y, z), 'farola');
  c(sdPortico(x, y, z), 'portico'); c(sdPuente(x, y, z), 'puente');
  if (Math.abs(x) > 20) c(sdPinar(x, y, z), 'pino');
  // héroe e interior
  const H = S.H, [lx, ly, lz] = mundoACoche(H, x, y, z);
  const dc = sdCoche(lx, ly, lz, S.o); if (dc < d) { d = dc; m = 'heroe'; }
  if (dc < .6) { const di = sdInterior(lx, ly, lz, S.o); if (di < d) { d = di; m = 'interior'; } }
  for (const k of S.trafico) { const dx = x - k.x, dz = z - k.z; if (Math.abs(dx) > 3 || Math.abs(dz) > 4) { c(Math.max(Math.abs(dx) - 2, Math.abs(dz) - 3), 'lejos'); continue; }
    const s = k.sent === 1 ? 1 : -1, dd = sdCoche(dx * s, y, dz * s, null); if (dd < d) { d = dd; m = 'trafico'; } }
  for (const B of S.bocadillos) { const db = sdBocadillo(x, y, z, B); if (db < d) { d = db; m = 'bocadillo'; } }
  if (S.oso) { const db = sdOso(x, y, z); if (db < d) { d = db; m = 'oso'; } }
  if (S.particulas) for (const p of S.particulas) { if (p.vida <= 0) continue; const dp = len(x - p.p[0], y - p.p[1], z - p.p[2]) - p.r; if (dp < d) { d = dp; m = 'p_' + p.tipo; } }
  if (info) info.m = m;
  return d;
}
// oso polar de pie (a cuatro patas) en el carril delante del coche
M.ESPECIES.oso = { bl: .66, bh: .4, bw: .36, L1: .4, L2: .38, lr: .12, amp: .25, fold: .5, freq: .7, gait: M.PASO, bob: .02, alto: .98, nx: .42, ny: .02, nr: .2, nod: .02, hl: .19, hh: .15, hw: .15, sl: .2, sd: .06, sr: .085, el: .07, er: .055, tx: -.1, ty: -.05, tw: .02, tr: .06, k: .14, zarpa: 1, colaPunta: .8, orejaPunta: .95, ojo: .7, cruz: .55 };
let OSO = null;
function sdOso(x, y, z) {
  const H = S.H, zo = S.q.id === 'b_oso' ? H.z - 24 + (S.t - 26.2) * 0 : H.z - 11, xo = S.q.id === 'b_oso' ? H.x + 1.2 : H.x + .3;
  const b = len(x - xo, y - 1.2, z - zo) - 2.8; if (b > .2) return b;
  if (!OSO || OSO.t !== S.t) { OSO = { t: S.t, a: M.cuadrupedo('oso', 0, 0, S.q.id === 'b_oso' ? S.t : 0, 0, S.q.id === 'b_oso' ? 1.6 : 1.35, { v: S.q.id === 'b_oso' ? .9 : 0 }) }; }
  // el modelo avanza hacia +x: lo giramos para que mire al coche (+z) o camine por el carril
  const ga = S.q.id === 'b_oso' ? Math.PI / 2 : .45, cg = Math.cos(ga), sg = Math.sin(ga), px = x - xo, pz = z - zo, lx = pz * cg - px * sg, lz = pz * sg + px * cg;
  return M.sdAnimal(OSO.a, lx, y, lz) - .006 * vn(x * 60, y * 60, z * 60);
}

// ------------------------------------------------------------------ materiales
const mapa = (x, y, z) => escena(x, y, z, null);
function material(x, y, z, n) {
  const info = {}; escena(x, y, z, info); const m = info.m;
  if (m === 'suelo') { const ax = Math.abs(x);
    if (ax < 11.2) { // asfalto mojado: rugoso, charcos que reflejan, marcas viales y captafaros
      const g = .75 + .5 * vn(x * 6, 0, z * 6) * vn(x * 1.3, 0, z * 1.3); let alb = [.035 * g, .036 * g, .04 * g];
      const charco = ss(.52, .64, fbm(x * .22, 0, z * .12, 3)) * (ax > .5 ? 1 : 0);
      let marca = false; for (const lx of [RD.borde, .55]) if (Math.abs(ax - lx) < .075) marca = true;
      if (Math.abs(ax - (RD.carrilA + RD.carrilB) / 2) < .07 && fr(z / 12) < .4) marca = true;
      if (ax > RD.arcen - .05 && ax < RD.arcen + .05) marca = true;
      if (marca) alb = [.42, .42, .4];
      const capta = marca && Math.abs(ax - (RD.carrilA + RD.carrilB) / 2) < .07 && Math.abs(fr(z / 12) - .2) < .012;
      return { tipo: 'asfalto', alb, spec: .8, rough: 60, refl: mix(.32, .85, charco) * (marca ? .5 : 1), charco, emit: capta ? [.9, .7, .2] : null };
    }
    const hier = ax < 13.4 ? .6 : 1, g = .7 + .6 * vn(x * 3, y * 3, z * 3); return { tipo: 'mate', alb: [.025 * g * hier, .045 * g, .02 * g], spec: .15, rough: 20, refl: ax < 13.4 ? .15 : 0 }; }
  if (m === 'hormigon') { const g = .8 + .3 * vn(x * 8, y * 8, z * 2); return { tipo: 'mate', alb: [.32 * g, .31 * g, .29 * g], spec: .2, rough: 20, refl: .05 }; }
  if (m === 'rail') return { tipo: 'metal', alb: [.38, .39, .4], spec: 1, rough: 80, refl: .35, metal: [.6, .62, .64] };
  if (m === 'farola' || m === 'portico') { if (m === 'portico') { const dz = z - PORTICO_Z.reduce((a, b) => Math.abs(z - b) < Math.abs(z - a) ? b : a); if (dz > .25 && Math.abs(x - 5.6) < 3.3 && y > 4.8 && y < 7.0) return cartel(x, y); }
    if (m === 'farola' && y > 9.38 && y < 9.46 && Math.abs(Math.abs(x) - 2.6) < .35) return { tipo: 'mate', alb: [0, 0, 0], emit: [9, 6.8, 4.2], spec: 0 };
    return { tipo: 'metal', alb: [.25, .26, .27], spec: .7, rough: 50, refl: .2, metal: [.5, .5, .5] }; }
  if (m === 'puente') { const g = .75 + .3 * vn(x * 2, y * 2, z * 2); return { tipo: 'mate', alb: [.25 * g, .24 * g, .23 * g], spec: .15, rough: 15 }; }
  if (m === 'pino') { const g = .6 + .6 * vn(x * 2, y * 2, z * 2); return { tipo: 'mate', alb: [.012 * g, .03 * g, .018 * g], spec: .1, rough: 10 }; }
  if (m === 'heroe' || m === 'trafico') { const H = m === 'heroe' ? S.H : null; let lx, ly, lz, col, sentido = 1;
    if (H) { [lx, ly, lz] = mundoACoche(H, x, y, z); col = COL.rojo; }
    else { const k = S.trafico.reduce((a, b) => len(x - b.x, z - b.z) < len(x - a.x, z - a.z) ? b : a); sentido = k.sent === 1 ? 1 : -1; lx = (x - k.x) * sentido; ly = y; lz = (z - k.z) * sentido; col = k.col; }
    const inf = {}; sdCoche(lx, ly, lz, H ? S.o : null, inf); const ax = Math.abs(lx);
    if (inf.rueda) { const r = len(ly - .34, Math.abs(lz) - 1.43); return r < .2 && ax > .86 ? { tipo: 'metal', alb: [.3, .3, .32], spec: 1, rough: 90, refl: .4, metal: [.65, .66, .68] } : { tipo: 'mate', alb: [.015, .015, .017], spec: .2, rough: 20 }; }
    if (lz < -2.18 && ly > .58 && ly < .76 && ax > .42 && ax < .86) return { tipo: 'vidrio', alb: [1, 1, 1], emit: [9, 8.6, 7.6], refl: .3, F0: .05 };
    if (lz > 2.2 && ly > .7 && ly < .84 && ax < .88) return { tipo: 'mate', alb: [.3, 0, 0], emit: ax > .32 ? [3.2, .12, .08] : [1.2, .05, .04], spec: 1, rough: 200 };
    if (ly > .93 && inf.cab < .015 && inf.cab <= inf.cuerpo + .02) { const pilar = (ax > .62 && lz < .12 + (ly - 1.4) * 0 && lz < -.9 + 2.1 * (ly - .95) + .18) || (Math.abs(lz - .55) < .055 && ax > .6) || (ax > .6 && lz > 1.9 - 1.75 * (ly - .95) - .2) || ly > 1.385; if (!pilar && ly < 1.41) return { tipo: 'vidrio', alb: [.01, .012, .015], refl: 1, F0: .045, transp: H ? (S.q.tipo === 'inserto' ? .9 : .55) : .2 };
      if (ly >= 1.41) return { tipo: 'pintura', alb: col, spec: 1.2, rough: 260, refl: .35, coat: 1 }; }
    if (ly < .4 && !inf.rueda) return { tipo: 'mate', alb: [.02, .02, .022], spec: .3, rough: 30 };
    if (H && S.q.tipo === 'inserto' && ax < .86 && ly < 1.0 && lz > -1.0 && lz < 1.9) return { tipo: 'mate', alb: [.035, .032, .03], spec: .2, rough: 15 };   // panel interior de puerta
    if (lz < -2.2 && ly > .4 && ly < .58 && ax < .56) { const placa = ax < .26 && ly < .5 && ly > .41; if (placa) return matricula(lx, ly, -1);
      return { tipo: 'mate', alb: fr(lx * 18) < .25 || fr(ly * 22) < .25 ? [.12, .12, .13] : [.01, .01, .012], spec: .6, rough: 60 }; }                 // parrilla
    if (lz > 2.24 && ly > .48 && ly < .6 && ax < .26) return matricula(lx, ly, 1);
    if (ax > .86 && ly > .45 && ly < .93 && (Math.abs(lz + .08) < .008 || Math.abs(lz - .98) < .008 || Math.abs(ly - .46) < .006)) return { tipo: 'mate', alb: [.01, .005, .005], spec: .2, rough: 10 };   // juntas de puertas
    if (ax > .86 && Math.abs(ly - .84) < .018 && (Math.abs(lz + .42) < .07 || Math.abs(lz - .58) < .07)) return { tipo: 'metal', alb: [.5, .5, .52], spec: 1.4, rough: 200, refl: .6, metal: [.8, .8, .82] };   // tiradores
    if (ly > .925 && ly < .95 && ax > .78) return { tipo: 'metal', alb: [.45, .45, .47], spec: 1.4, rough: 220, refl: .6, metal: [.8, .8, .82] };   // moldura cromada
    return { tipo: 'pintura', alb: col, spec: 1.2, rough: 260, refl: .3, coat: 1 }; }
  if (m === 'interior') { const H = S.H, [lx, ly, lz] = mundoACoche(H, x, y, z), inf = {}; sdInterior(lx, ly, lz, S.o, inf);
    if (inf.m === 'conductor') { const dh = sdCabezaCond(lx, ly, lz, S.o);
      if (dh < .004) { const h = sdCabezaCond(lx, ly, lz, S.o, true); if (h.pelo) return { tipo: 'mate', alb: [.03, .02, .014], spec: .4, rough: 40 };
        const cc = CB.cabezaColor(h.hx, h.hy, h.hz, CB.cabezaSDF(h.hx, h.hy, h.hz, true)[1], vn); return { tipo: 'piel', alb: cc.map(v => Math.pow(cl(v), 2.2) * .85), spec: .3, rough: 30, sss: 1 }; }
      const C = CONDUCTOR, dm = Math.min(sdEll(lx - (C.x + .165), ly - 1.086, lz + .355, .045, .05, .055), sdEll(lx - (C.x - .165), ly - 1.086, lz + .355, .045, .05, .055));
      if (dm < .008) return { tipo: 'piel', alb: [.5, .3, .22], spec: .25, rough: 25, sss: 1 };
      if (Math.abs(lx - C.x) < .2 && ly > 1.08 && ly < 1.14 && lz > .45) return { tipo: 'piel', alb: [.5, .3, .22], spec: .25, rough: 25, sss: 1 };   // cuello
      return { tipo: 'mate', alb: [.03, .045, .07], spec: .15, rough: 10 }; }
    if (inf.m === 'salpicadero') { const pant = lz > -.62 && lz < -.5 && Math.abs(lx - CONDUCTOR.x) < .2 && ly > .9; return { tipo: 'mate', alb: [.02, .02, .022], spec: .3, rough: 20, emit: pant ? [.15, .45, .7] : null }; }
    if (inf.m === 'volante') return { tipo: 'mate', alb: [.02, .02, .02], spec: .5, rough: 40 };
    if (inf.m === 'retrovisor') return { tipo: 'metal', alb: [.05, .05, .05], spec: 1, rough: 300, refl: .9, metal: [.8, .8, .8] };
    if (inf.m === 'foto') return { tipo: 'mate', alb: foto(lx, ly), spec: .4, rough: 60 };
    if (inf.m === 'cuerda') return { tipo: 'mate', alb: [.4, .05, .05], spec: .1, rough: 8 };
    return { tipo: 'mate', alb: [.04, .035, .03], spec: .1, rough: 8 }; }
  if (m === 'bocadillo') return { tipo: 'bocadillo' };
  if (m === 'oso') { const g = .82 + .18 * vn(x * 30, y * 30, z * 30); const H = S.H, zo = S.q.id === 'b_oso' ? H.z - 24 : H.z - 11, xo = S.q.id === 'b_oso' ? H.x + 1.2 : H.x + .3, ga = S.q.id === 'b_oso' ? Math.PI / 2 : .45, px = x - xo, pz = z - zo;
    const pr = M.primCercana(OSO.a, pz * Math.cos(ga) - px * Math.sin(ga), y, pz * Math.sin(ga) + px * Math.cos(ga)); if (pr && (pr.m === 'nariz' || pr.m === 'ojo')) return { tipo: 'mate', alb: [.01, .01, .012], spec: 1.5, rough: 120 };
    return { tipo: 'pelo', alb: [.62 * g, .6 * g, .55 * g], spec: .15, rough: 8, sss: 1 }; }
  if (m === 'p_cristal') return { tipo: 'vidrio', alb: [.3, .35, .4], refl: 1, F0: .1, emit: [.4, .45, .5] };
  if (m === 'p_chispa') return { tipo: 'mate', alb: [0, 0, 0], emit: [12, 5, 1.2], spec: 0 };
  if (m === 'p_agua') return { tipo: 'vidrio', alb: [.2, .22, .25], refl: .8, F0: .08, emit: [.25, .25, .28] };
  if (m === 'lejos') return { tipo: 'mate', alb: [.02, .02, .02], spec: 0 };
  return { tipo: 'mate', alb: [.2, .2, .2], spec: 0, rough: 4 };
}
function matricula(lx, ly, lado) {   // placa blanca con banda azul y caracteres de bloques
  const u = (lx * lado + .26) / .52, v = (ly - (lado < 0 ? .41 : .49)) / .1; if (u < .1) return { tipo: 'mate', alb: [.02, .06, .4], spec: .4, rough: 40 };
  const ch = Math.floor((u - .14) * 12.5), cx = fr((u - .14) * 12.5); const negro = ch >= 0 && ch < 10 && ch !== 4 && cx > .18 && cx < .82 && v > .22 && v < .78 && h1(ch * 7.1 + Math.floor(v * 5) * 2.3 + Math.floor(cx * 3)) > .35;
  return { tipo: 'mate', alb: negro ? [.01, .01, .01] : [.75, .75, .72], spec: .5, rough: 50, emit: lado > 0 && !negro ? [.05, .05, .045] : null };
}
function cartel(x, y) { // cartel verde de salida con texto blanco de bloques (sin fuente externa): «SALIDA 24 · CENTRO»
  const u = (x - 2.2) / 6.8, v = (y - 4.8) / 2.2; let blanco = false;
  if (u < .02 || u > .98 || v < .04 || v > .96) blanco = Math.abs(u - .5) < .49 && Math.abs(v - .5) < .47;
  const fila = (v0, v1, n) => v > v0 && v < v1 && fr(u * n) < .78 && h1(Math.floor(u * n) * 3.3 + v0 * 17) > .18;
  if (fila(.6, .82, 14) && u > .1 && u < .9) blanco = true; if (fila(.22, .42, 9) && u > .26 && u < .74) blanco = true;
  if (u > .82 && u < .92 && v > .2 && v < .45 && Math.abs((u - .87) * 2 - (v - .32)) < .08) blanco = true;
  return blanco ? { tipo: 'mate', alb: [.75, .76, .74], spec: .5, rough: 30, emit: [.18, .18, .17] } : { tipo: 'mate', alb: [.02, .16, .07], spec: .4, rough: 30, emit: [.005, .04, .015] };
}
function foto(lx, ly) { // foto de una familia (dos adultos y un niño) en un parque, pintada a mano por código
  const u = (lx - (Math.sin(S.o.foto) * .14)) / .07 + .5, v = (ly - (1.3 - .14 * Math.cos(S.o.foto))) / .09 + .5;
  if (u < .06 || u > .94 || v < .05 || v > .95) return [.8, .78, .74];
  let c = v > .55 ? [.35, .55, .8] : [.25, .5, .2];
  for (const [px, h, r, col] of [[.32, .62, .09, [.8, .25, .2]], [.62, .6, .09, [.2, .3, .7]], [.47, .42, .07, [.9, .75, .2]]]) { const dx = u - px, dy = v - (h - .25); if (Math.abs(dx) < r * .9 && dy > -h * .5 && dy < .1) c = col; if (len(dx, v - h - .02) < r * .7) c = [.85, .62, .5]; }
  return c.map(q => q * .8);
}

// ------------------------------------------------------------------ cielo, luz y sombreado
function cielo(dx, dy, dz) {   // nubes bajas teñidas por la ciudad; ciudad lejana en el horizonte (derecha, al fondo)
  const e = Math.max(dy, -.2), hz = cl(1 - Math.abs(e) * 4);
  let c = [mix(.012, .004, cl(e * 2)), mix(.012, .005, cl(e * 2)), mix(.022, .012, cl(e * 2))];
  const glow = Math.pow(hz, 3) * (.6 + .4 * cl(-dz)) * (.5 + .5 * cl(dx * .8 + .5)); c = [c[0] + .05 * glow, c[1] + .028 * glow, c[2] + .016 * glow];
  if (dy > 0) { const k = 1 / (dy + .08), nx = dx * k, nz = dz * k, n = fbm(nx * 1.3 + S.t * .02, 0, nz * 1.3, 4); c = c.map((v, i) => v * (.6 + .9 * n) + [.012, .007, .005][i] * n * hz); }
  // silueta de ciudad lejana
  const az = Math.atan2(dx, -dz); if (az > .15 && az < 1.2 && dy < .06 && dy > -.02) { const col = Math.floor(az * 260), hb = .006 + .035 * Math.pow(h1(col * .7), 2) * ss(.15, .45, az) * ss(1.2, .8, az);
    if (dy < hb) { c = [.006, .006, .01]; if (h1(Math.floor(az * 1500) * 1.3 + Math.floor(dy * 2200) * 7.1) > .7) c = [.7, .45, .2].map(v => v * (.4 + .6 * h1(Math.floor(az * 1500)))); } }
  return c;
}
function niebla(c, T, dy) { const k = 1 - Math.exp(-T * .0045 * (1 + .5 * cl(-dy * 4))), f = [.022, .02, .024]; return c.map((v, i) => v + (f[i] - v) * k); }
function sombra(x, y, z, lx, ly, lz, maxT, k = 10) { let res = 1, t = .04; for (let i = 0; i < 20; i++) { const h = mapa(x + lx * t, y + ly * t, z + lz * t); res = Math.min(res, k * h / t); t += cl(h, .03, 2.5); if (res < .003 || t > maxT) break; } return cl(res); }
function oclusion(x, y, z, nx, ny, nz) { let o = 0, w = 1; for (let i = 1; i <= 3; i++) { const h = .06 + .14 * i, d = mapa(x + nx * h, y + ny * h, z + nz * h); o += (h - d) * w; w *= .6; } return cl(1 - 1.6 * o, .3, 1); }
function marchar(ox, oy, oz, dx, dy, dz, max, pasos = 90) { let t = .02; for (let i = 0; i < pasos; i++) { const d = mapa(ox + dx * t, oy + dy * t, oz + dz * t); if (d < .0015 * t + .001) return t; t += d * .9; if (t > max) break; } return -1; }
function normal(x, y, z, e = .003) { const a = mapa(x + e, y - e, z - e), b = mapa(x - e, y - e, z + e), c = mapa(x - e, y + e, z - e), d = mapa(x + e, y + e, z + e), nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d, l = len(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l]; }

function luces(x, z) {   // farolas cercanas + faros/pilotos + interior
  const L = []; for (const p of S.lamparas) { const d2 = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (d2 < 3600) L.push({ p, col: [9, 6.3, 3.6], k: 1, lampara: 1 }); }
  for (const l of S.lucesCoche) { const d2 = (l.p[0] - x) ** 2 + (l.p[2] - z) ** 2; if (d2 < (l.tipo === 'faro' ? 900 : 36)) L.push({ p: l.p, col: l.col, dir: l.dir, k: l.tipo === 'faro' ? 1.2 : .25 }); }
  return L;
}
function iluminar(x, y, z, n, v, mat, prof) {
  const [nx, ny, nz] = n; let c = [0, 0, 0];
  if (mat.tipo === 'bocadillo') return c;
  const ao = prof && mat.tipo !== 'asfalto' ? oclusion(x, y, z, nx, ny, nz) : 1;
  const amb = [.009, .009, .013], sky = .5 + .5 * ny; for (let i = 0; i < 3; i++) c[i] = mat.alb[i] * amb[i] * sky * ao * 3;
  const Ls = luces(x, z).sort((a, b) => ((a.p[0] - x) ** 2 + (a.p[2] - z) ** 2) - ((b.p[0] - x) ** 2 + (b.p[2] - z) ** 2)); let nsh = 0;
  for (const L of Ls) { let lx = L.p[0] - x, ly = L.p[1] - y, lz = L.p[2] - z; const d2 = lx * lx + ly * ly + lz * lz, dd = Math.sqrt(d2); lx /= dd; ly /= dd; lz /= dd;
    let at = L.k * 30 / (d2 + 1);
    if (L.lampara) at *= Math.pow(cl(-ly * -1 + .0), 0) * cl(ly * 1.2 + .1);          // las luminarias alumbran hacia abajo
    if (L.dir) { const cs = -(lx * L.dir[0] + ly * L.dir[1] + lz * L.dir[2]); at *= ss(.7, .93, cs) * 3; }
    const ndl = nx * lx + ny * ly + nz * lz, wrap = mat.sss ? .4 : 0, dif = cl((ndl + wrap) / (1 + wrap)); if (dif <= 0 || at < 1e-4) continue;
    let sh = 1; if (prof && L.lampara && nsh < 1 && mat.tipo !== 'vidrio') { sh = sombra(x + nx * .02, y + ny * .02, z + nz * .02, lx, ly, lz, dd - .3); nsh++; }
    const hx = lx - v[0], hy = ly - v[1], hz = lz - v[2], hl = len(hx, hy, hz), sp = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hl), mat.rough || 20) * (mat.spec || 0) * (ndl > 0 ? 1 : 0);
    for (let i = 0; i < 3; i++) c[i] += (mat.alb[i] * dif + sp * (mat.metal ? mat.metal[i] : 1)) * L.col[i] * at * sh * (L.lampara ? .12 : .06); }
  // luz interior cálida del habitáculo y del salpicadero sobre el conductor
  if (S.H) { const [lx, ly, lz] = mundoACoche(S.H, x, y, z); if (Math.abs(lx) < 1 && ly > .4 && ly < 1.5 && Math.abs(lz) < 2) { const d2 = (lx - CONDUCTOR.x) ** 2 + (ly - 1.0) ** 2 + (lz + .5) ** 2, k = .014 * S.luzInt / (d2 + .15); for (let i = 0; i < 3; i++) c[i] += mat.alb[i] * [.6, .75, 1][i] * k * (.5 + .5 * cl(-nz * .7 + .3)) + mat.alb[i] * [1, .7, .4][i] * .025 * S.luzInt; } }
  if (mat.emit) for (let i = 0; i < 3; i++) c[i] += mat.emit[i];
  return c;
}
// bocadillo: interior emisivo (clip) visto en un plano mirando a la cámara, velo blanco y borde brillante (Fresnel)
function sombrearBocadillo(x, y, z, n, v) {
  let B = S.bocadillos[0], bd = 1e9; for (const b of S.bocadillos) { const d = len(x - b.c[0], y - b.c[1], z - b.c[2]); if (d < bd) { bd = d; B = b; } }
  const cam = S.cam, f = vnorm(vsub(cam.target, cam.eye)), r = vnorm(vcross(f, [0, 1, 0])), u = vcross(r, f);
  const p = vsub([x, y, z], B.c), pu = vdot(p, r) / (B.s * 1.25) * .5 + .5, pv = .5 - vdot(p, u) / (B.s * .85) * .5;
  const fres = Math.pow(1 - Math.abs(vdot(n, v)), 2.2), esPunto = bd > B.s * 1.1;
  let col = [.3, .32, .38];
  if (!esPunto) { const buf = cuadroBoc(B.clip, B.fi); if (buf) { const ix = cl(pu * (BW - 1), 0, BW - 1) | 0, iy = cl(pv * (BH - 1), 0, BH - 1) | 0, o = (iy * BW + ix) * 3; col = [LUT[buf[o]], LUT[buf[o + 1]], LUT[buf[o + 2]]].map(q => q * 1.6); }
    else col = [.35 + .3 * pu, .2, .25 + .3 * pv]; }
  const borde = [.9, .92, 1].map(q => q * (.35 + 1.6 * fres)), k = esPunto ? 1 : cl(.25 + .9 * fres);
  return col.map((q, i) => mix(q, borde[i], k) * B.a);
}

function shade(sc, x, y, z, nx, ny, nz, dx, dy, dz, T) {
  const n = [nx, ny, nz], v = [dx, dy, dz], mat = material(x, y, z, n);
  let c, cr = [0, 0, 0];
  if (mat.tipo === 'bocadillo') { c = sombrearBocadillo(x, y, z, n, v); const B = S.bocadillos[0]; if (B && B.a < 1) { const o = [x + dx * .02, y + dy * .02, z + dz * .02], tt = marchar(o[0], o[1], o[2], dx, dy, dz, 300, 60); /* detrás */ void tt; } return niebla(c, T, dy); }
  let nn = n;
  if (mat.tipo === 'asfalto') { // gotas y rugosidad: normal perturbada (más a lo largo que a lo ancho → reflejos alargados)
    const e = .02, f = (a, b) => vn(a * 9, S.t * 3, b * 3) * .5 + vn(a * 30, 0, b * 30) * .3, gx = (f(x + e, z) - f(x, z)) / e, gz = (f(x, z + e) - f(x, z)) / e, k = mix(.012, .003, mat.charco);
    nn = vnorm([-gx * k, 1, -gz * k * .4]); }
  c = iluminar(x, y, z, nn, v, mat, T < 45);
  // reflejo (asfalto mojado, pintura con barniz, vidrio, metal)
  if (mat.refl) {
    const rd = dx * nn[0] + dy * nn[1] + dz * nn[2], rx = dx - 2 * rd * nn[0], ry = dy - 2 * rd * nn[1], rz = dz - 2 * rd * nn[2], F0 = mat.F0 || (mat.tipo === 'asfalto' ? .03 : .05), F = F0 + (1 - F0) * Math.pow(1 - Math.max(0, -rd), 5);
    const kr = mat.tipo === 'asfalto' ? mat.refl * mix(.25, 1, F) : mat.refl * F * (mat.coat ? 1.4 : 1);
    if (kr > .01) { REFL = true; const ox = x + nn[0] * .02, oy = y + nn[1] * .02, oz = z + nn[2] * .02, tr = marchar(ox, oy, oz, rx, ry, rz, mat.tipo === 'asfalto' ? 120 : 50, mat.tipo === 'asfalto' ? 45 : 40); let rc;
      if (tr > 0) { const px = ox + rx * tr, py = oy + ry * tr, pz = oz + rz * tr, n2 = normal(px, py, pz, .01), m2 = material(px, py, pz, n2); rc = m2.tipo === 'bocadillo' ? sombrearBocadillo(px, py, pz, n2, [rx, ry, rz]) : niebla(iluminar(px, py, pz, n2, [rx, ry, rz], m2, false), tr, ry); }
      else rc = cielo(rx, ry, rz);
      const g = halo(ox, oy, oz, rx, ry, rz, tr > 0 ? tr : 1e4); REFL = false;
      const tint = mat.metal || [1, 1, 1]; for (let i = 0; i < 3; i++) cr[i] = (rc[i] + g[i]) * kr * tint[i];
      if (mat.tipo !== 'asfalto') { for (let i = 0; i < 3; i++) c[i] += cr[i]; cr = [0, 0, 0]; } } }
  // inserto de las manos: el bocadillo (con el choque) se refleja en la ventanilla del conductor
  if (mat.tipo === 'vidrio' && S.q.id === 'p05') { const [lx, ly, lz] = mundoACoche(S.H, x, y, z); if (lx < -.6) { const u = (lz + 1.05) / 1.6, v = (1.42 - ly) / .46;
      if (u > 0 && u < 1 && v > 0 && v < 1) { const buf = cuadroBoc('b_choque', Math.floor((S.t - 12.7) * 30) % 66), borde = ss(0, .12, Math.min(u, 1 - u, v, 1 - v));
        if (buf) { const o = ((cl(v * (BH - 1), 0, BH - 1) | 0) * BW + (cl((1 - u) * (BW - 1), 0, BW - 1) | 0)) * 3; for (let i = 0; i < 3; i++) c[i] += LUT[buf[o + i]] * .55 * borde; } } } }
  // vidrio del coche protagonista: se ve el interior
  if (mat.tipo === 'vidrio' && mat.transp) { const ox = x + dx * .03, oy = y + dy * .03, oz = z + dz * .03; NOVIDRIO = true; const tr = marchar(ox, oy, oz, dx, dy, dz, 4, 60); let ic = [0, 0, 0];
    if (tr > 0) { const px = ox + dx * tr, py = oy + dy * tr, pz = oz + dz * tr, n2 = normal(px, py, pz, .002), m2 = material(px, py, pz, n2); if (m2.tipo !== 'vidrio') ic = iluminar(px, py, pz, n2, v, m2, true); }
    NOVIDRIO = false; for (let i = 0; i < 3; i++) c[i] += ic[i] * mat.transp * [.85, .9, .95][i]; }
  c = niebla(c, T, dy); cr = niebla(cr, T, dy).map((q, i) => q - [.022, .02, .024][i] * (1 - Math.exp(-T * .0045)));
  const g = halo(sc.eye[0], sc.eye[1], sc.eye[2], dx, dy, dz, T);
  return [c[0] + g[0], c[1] + g[1], c[2] + g[2], Math.max(0, cr[0]), Math.max(0, cr[1]), Math.max(0, cr[2])];
}
// resplandor de las luces en el aire húmedo (bruma) a lo largo del rayo
function halo(ox, oy, oz, dx, dy, dz, T) {
  const acc = [0, 0, 0];
  const una = (p, col, I, ancho) => { const px = p[0] - ox, py = p[1] - oy, pz = p[2] - oz, tt = px * dx + py * dy + pz * dz; if (tt < .3 || tt > T + .5) return;
    const qx = px - dx * tt, qy = py - dy * tt, qz = pz - dz * tt, d2 = qx * qx + qy * qy + qz * qz, k = I * (ancho / (d2 + ancho)) * Math.exp(-tt * .006); for (let i = 0; i < 3; i++) acc[i] += col[i] * k; };
  for (const p of S.haloL) una(p, [1, .72, .42], .05, .8);
  for (const l of S.haloC) una(l.p, l.tipo === 'faro' ? [1, .95, .85] : [1, .08, .05], l.tipo === 'faro' ? .06 : .025, .06);
  return acc;
}

module.exports = {
  info: { seg: 51.2, w: 720, h: 1280 }, TOMAS, MARGEN,
  prepara,
  map: (sc, x, y, z) => DELEGADO ? DELEGADO.map(sc, x, y, z) : mapa(x, y, z),
  cielo: (sc, dx, dy, dz) => { if (DELEGADO) return DELEGADO.cielo(sc, dx, dy, dz); const c = cielo(dx, dy, dz), g = halo(sc.eye[0], sc.eye[1], sc.eye[2], dx, dy, dz, 1e4); return [c[0] + g[0], c[1] + g[1], c[2] + g[2]]; },
  shade: (sc, ...a) => DELEGADO ? DELEGADO.shade(sc, ...a) : shade(sc, ...a),
  _S: () => S, heroe, bocadillos, plano: v => { PLANO = v; },
};
