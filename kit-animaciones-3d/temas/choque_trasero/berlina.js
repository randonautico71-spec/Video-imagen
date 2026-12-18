'use strict';
/* BERLINA DE 4 PUERTAS (4,85 × 1,84 × 1,45 m) como SDF en METROS, reutilizable. Tres volúmenes (capó, habitáculo, maletero), sin marcas ni
   logotipos; matrícula en blanco. Pensada para el «coche oscuro con faros fuertes» (grafito casi negro por defecto).
   Ejes locales como reventon/coche.js: +Z morro, +Y arriba, +X derecha; origen en el centro de la huella.
     sdCarroceria(x, y, z, E) -> distancia (deja la pieza en C.id) · sdRueda(k, x, y, z, E) · material(id, x, y, z, n, E) · materialRueda
   Estado E (opcional): todo lo de reventon/coche.js para las ruedas (giro, w, dir, comp, freno, intermit, cruce) y además
     puertas: [di, dd, ti, td] 0..1 (apertura de cada puerta, 1 = 65°) · toqueDel 0..1 (parachoques delantero algo hundido y rayado)
     color [r,g,b] · farosFuertes (los faros brillan más). */
const CO = require('../reventon/coche.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, hyp = Math.hypot;
const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const fract = x => x - Math.floor(x);
function box3(dx, dy, dz) { const mx = dx > 0 ? dx : 0, my = dy > 0 ? dy : 0, mz = dz > 0 ? dz : 0; return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(dx, dy, dz), 0); }
const rbox = (x, y, z, bx, by, bz, r) => box3(Math.abs(x) - bx + r, Math.abs(y) - by + r, Math.abs(z) - bz + r) - r;
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);

const DIM = { L: 4.85, W: 1.84, H: 1.45, ejeD: 1.45, ejeT: -1.4, via: 0.79, R: CO.DIM.R };
const RUEDAS = [[-DIM.via, DIM.ejeD], [DIM.via, DIM.ejeD], [-DIM.via, DIM.ejeT], [DIM.via, DIM.ejeT]];
const C = { id: 0 };
// perfil lateral: capó de 0,93 a 0,72 m, parabrisas de (z 1,28, y 0,95) a (z 0,36, y 1,42), techo hasta z -0,72, luneta hasta (z -1,62, y 1,0), maletero a 0,99 m
const PARAB = y => 1.28 - 1.92 * (y - 0.95);
const LUNETA = y => -1.64 + 2.0 * (y - 0.99);
const ANCHO_V = y => 0.85 - 0.2 * ss(0.95, 1.42, y);
const techoY = z => 1.425 - 0.03 * ss(0.0, -0.7, z) - 0.02 * ss(0.0, 0.4, z);
const capoY = z => 0.93 - 0.17 * ss(1.35, 2.38, z) - 0.04 * ss(2.2, 2.42, z);
const maleteroY = z => 0.995 - 0.04 * ss(-2.0, -2.42, z) - 0.1 * ss(-2.3, -2.45, z);
const PUERTAS = [[-1, 0.03, 1.07], [1, 0.03, 1.07], [-1, -1.12, 0.03], [1, -1.12, 0.03]];   // [lado, z trasera, z bisagra]
function cuerpo(x, y, z, E) {
  const ax = Math.abs(x);
  const anchoZ = 0.92 - 0.08 * ss(1.5, 2.42, z) - 0.05 * ss(-1.9, -2.42, z) - 0.03 * ss(0.8, 1.0, y) - 0.035 * ss(0.42, 0.2, y), xe = x * 0.92 / anchoZ;
  let d = rbox(xe, y - 0.58, z, 0.92, 0.38, 2.42, 0.2) * 0.95;
  const topY = z > 1.2 ? capoY(z) : (z < -1.55 ? maleteroY(z) : 1.0);                                   // capó · cintura · maletero
  d = smax(d, (y - Math.max(topY, z > 0.9 && z < 1.4 ? mix(1.0, capoY(z), ss(0.9, 1.4, z)) : topY)) * 0.95, 0.07);
  const dh0 = Math.max((ax - ANCHO_V(y)) * 0.98, 0.93 - y), pt = y - techoY(z), pp = (z - PARAB(y)) / 2.15, pb = (LUNETA(y) - z) / 2.24;
  let dh = smax(smax(smax(dh0, pt, 0.11), pp, 0.07), pb, 0.08); d = smin(d, dh, 0.06);
  for (const [wx, wz] of RUEDAS) { const rr = hyp(y - DIM.R - 0.02, z - wz); d = smax(d, -Math.max(rr - (DIM.R + 0.07), -(ax - (DIM.W / 2 - 0.27))), 0.035); }
  d = smax(d, -rbox(x, y - 0.3, z - 2.4, 0.62, 0.06, 0.06, 0.03), 0.02);                                // toma de aire baja
  if (E.toqueDel > 0) d += E.toqueDel * 0.035 * ss(1.9, 2.4, z) * ss(0.2, 0.42, y) * ss(0.65, 0.48, y) * (0.7 + 0.3 * Math.sin(x * 11));
  return d; }
function zonaPuerta(k, x, y, z) { const [s, z0, z1] = PUERTAS[k]; return Math.max(box3(0, Math.abs(y - 0.85) - 0.5, Math.abs(z - (z0 + z1) / 2) - (z1 - z0) / 2), (0.62 - s * x)); }
function sdCarroceria(x, y, z, E) {
  E = E || {}; const ax = Math.abs(x); C.id = 0;
  let d = cuerpo(x, y, z, E);
  if (E.puertas) for (let k = 0; k < 4; k++) { const a = (E.puertas[k] || 0) * 1.13; if (a <= 0.001) continue; const [s, z0, z1] = PUERTAS[k];
    if (Math.abs(z - (z0 + z1) / 2) > 1.6 || s * x < -0.2) continue;
    d = Math.max(d, -zonaPuerta(k, x, y, z) - 0.004);                                                    // hueco de la puerta (se ve el interior oscuro)
    const hx = s * 0.9, hz = z1, c = Math.cos(a), sn = Math.sin(a), px = x - hx, pz = z - hz;             // la puerta, girada sobre su bisagra
    const rx = px * c - s * pz * sn * -1, rz = pz * c + s * px * sn * -1;   // giro inverso (la puerta abre hacia fuera: el canto trasero sale por el lado s)
    const lx = rx + hx, lz = rz + hz, dp = Math.max(cuerpo(lx, y, lz, E), zonaPuerta(k, lx, y, lz), (s * lx) - 0.93 - 0.02, 0.8 - s * lx);
    if (dp < d) { d = dp; C.id = 6; C.dl = [lx, y, lz, s]; } }
  // retrovisores
  const dm = hyp((ax - 1.0) / 0.1, (y - 1.02) / 0.065, (z - 1.0) / 0.12) * 0.065 - 0.065, brazo = rbox(ax - 0.92, y - 0.99, z - 1.03, 0.07, 0.02, 0.03, 0.01);
  const dmm = Math.min(dm, brazo); if (dmm < d) { d = dmm; C.id = 5; }
  return d; }
// ruedas: las de reventon/coche.js, trasladadas a los ejes de la berlina
function aComp(k, x, z) { const [wx, wz] = RUEDAS[k], [cx, cz] = CO.RUEDAS[k]; return [x - (wx - cx), z - (wz - cz)]; }
function sdRueda(k, x, y, z, E) { const [a, b] = aComp(k, x, z); return CO.sdRueda(k, a, y, b, E); }
function materialRueda(k, x, y, z, E) { const [a, b] = aComp(k, x, z); return CO.materialRueda(k, a, y, b, E); }
const GRAFITO = [0.022, 0.024, 0.028];
function material(id, x, y, z, n, E) {
  E = E || {}; const col = E.color || GRAFITO, ax = Math.abs(x), f = E.freno || 0;
  if (id === 5) { if (n[2] < -0.6 && ax > 0.93) return { alb: [0.02, 0.02, 0.02], spec: 3, rough: 900, coat: 1, espejo: true }; return { alb: col, spec: 1.4, rough: 220, coat: 0.95 }; }
  if (id === 6) { const D = C.dl || [x, y, z, 1]; if (D[3] * D[0] < 0.87) return { alb: [0.03, 0.03, 0.032], spec: 0.2, rough: 10, coat: 0 };   // panel interior de la puerta abierta
    if (Math.abs(D[1] - 0.9) < 0.015 && Math.abs(D[2] - (PUERTAS.find(p => p[2] > D[2] - 1.2 && p[1] < D[2] + 0.1) || [0, 0, 0])[2] + 0.28) < 0.08) return { alb: [0.3, 0.31, 0.33], spec: 2.2, rough: 400, coat: 1 };
    return { alb: col, spec: 1.4, rough: 220, coat: 0.95 }; }
  const tY = techoY(z);
  for (const [wx, wz] of RUEDAS) if (hyp(y - DIM.R - 0.02, z - wz) < DIM.R + 0.075 && ax < 0.89 && y > 0.05) return { alb: [0.02, 0.02, 0.022], spec: 0.2, rough: 15, coat: 0 };
  const lateral = Math.abs(n[0]) > 0.45 && y > 1.03 && y < tY - 0.06 && z > LUNETA(y) + 0.2 && z < PARAB(y) - 0.06;
  const frente = n[2] > 0.3 && n[1] > 0.2 && y > 0.97 && y < tY - 0.04 && ax < ANCHO_V(y) - 0.06;
  const trasera = n[2] < -0.3 && n[1] > 0.2 && y > 1.03 && y < tY - 0.05 && ax < ANCHO_V(y) - 0.08;
  const pilarB = lateral && Math.abs(z - 0.03) < 0.06, pilarC = lateral && Math.abs(z + 1.12) < 0.05;
  if ((lateral || frente || trasera) && !pilarB && !pilarC) return { alb: [0.006, 0.007, 0.009], spec: 2.4, rough: 700, coat: 1.0, vidrio: true };
  if (pilarB || pilarC || (Math.abs(n[0]) > 0.45 && y > 1.0 && y < tY - 0.03 && z > LUNETA(y) + 0.1 && z < PARAB(y))) return { alb: [0.012, 0.012, 0.014], spec: 1.2, rough: 120, coat: 0.6 };
  // faros: rasgados, con dos proyectores muy potentes (se ven como dos soles)
  if (z > 2.1 && ax > 0.42 && ax < 0.88 && y > 0.66 + 0.05 * (ax - 0.42) && y < 0.79 + 0.05 * (ax - 0.42) && (n[2] > 0.2 || z > 2.3)) {
    const led = y < 0.68 + 0.05 * (ax - 0.42) + 0.014, proy = hyp(ax - 0.55, y - 0.735) < 0.04 || hyp(ax - 0.7, y - 0.745) < 0.036, k = E.farosFuertes ? 1.6 : 1;
    if (led) return { alb: [0.9, 0.9, 0.9], spec: 2, rough: 300, coat: 1, emit: [3.2, 3.3, 3.5] };
    if (proy) return { alb: [0.4, 0.42, 0.46], spec: 3, rough: 800, coat: 1, emit: E.cruce ? [5 * k, 5 * k, 5.2 * k] : [0.3, 0.3, 0.3] };
    if (ax > 0.82) { const on = (x < 0 ? E.intermit && E.intermit.izq : E.intermit && E.intermit.der); return { alb: [0.55, 0.32, 0.05], spec: 2.4, rough: 500, coat: 1, emit: on ? [5, 2.1, 0.15] : [0.03, 0.012, 0] }; }
    return { alb: [0.3, 0.32, 0.35], spec: 2.8, rough: 700, coat: 1 }; }
  if (z > 2.25 && y > 0.45 && y < 0.64 && ax < 0.45) { const lam = fract(y * 30) < 0.22; return { alb: lam ? [0.45, 0.46, 0.48] : [0.01, 0.01, 0.012], spec: lam ? 2.4 : 0.6, rough: lam ? 400 : 60, coat: 0.6 }; }   // calandra de lamas (sin logo)
  // pilotos: banda roja de lado a lado sobre el maletero
  if (z < -2.2 && y > 0.82 && y < 0.92 && ax < 0.88 && (n[2] < -0.2 || ax > 0.8)) { const pil = ax > 0.48; return { alb: [0.1, 0.002, 0.004], spec: 2.8, rough: 700, coat: 1, emit: pil ? [mix(1.1, 6, f), mix(0.03, 0.3, f), 0.02] : [mix(0.25, 2.5, f), 0.01, 0.01] }; }
  if (z < -2.28 && y > 0.55 && y < 0.68 && ax < 0.26) return { alb: [0.75, 0.75, 0.72], spec: 0.5, rough: 40, coat: 0.3 };   // matrícula en blanco (sin texto)
  if (z > 2.34 && y > 0.42 && y < 0.6 && ax < 0.5) return { alb: [0.9, 0.9, 0.86], spec: 0.5, rough: 40, coat: 0.3 };       // matrícula delantera en blanco
  if (y < 0.38) return { alb: [0.025, 0.025, 0.03], spec: 0.35, rough: 25, coat: 0.15 };
  if (E.toqueDel > 0 && z > 2.0 && y > 0.25 && y < 0.62) { const r = 0.6 + 0.4 * Math.sin(x * 70 + y * 13); return { alb: col.map(v => mix(v, 0.18 * r, cl(E.toqueDel * 0.8))), spec: 1, rough: 60, coat: 0.5 * (1 - E.toqueDel) }; }
  if (ax > 0.84 && y > 0.4 && y < 1.0 && PUERTAS.some(([s, z0, z1]) => Math.abs(z - z0) < 0.007 || Math.abs(z - z1) < 0.007)) return { alb: [0.004, 0.004, 0.005], spec: 0.5, rough: 40, coat: 0.3 };
  if (ax > 0.84 && Math.abs(y - 0.9) < 0.015 && PUERTAS.some(([s, z0, z1]) => Math.abs(z - (z1 - 0.28)) < 0.08)) return { alb: [0.3, 0.31, 0.33], spec: 2.2, rough: 400, coat: 1 };   // manetas cromadas
  return { alb: col, spec: 1.4, rough: 220, coat: 0.95 }; }
const CAJA = [-1.25, -0.05, -2.55, 1.25, 1.55, 2.55];
module.exports = { DIM, RUEDAS, C, PUERTAS, sdCarroceria, sdRueda, material, materialRueda, CAJA, techoY };
