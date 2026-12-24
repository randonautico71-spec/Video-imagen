'use strict';
/* HABITÁCULO DE TURISMO COMPACTO (SDF en METROS), reutilizable, en los ejes de reventon/coche.js (X derecha, Y arriba, Z delante; origen
   en el suelo, centro de la huella). Para verlo por dentro, cgi.js vacía la carrocería (CAV) y deja pasar los rayos por los cristales.
     sdCabina(x, y, z, S) -> distancia; deja la pieza en K.id (y K.occ = ocupante tocado)
     material(id, q, n, S) -> { alb, spec, rough, coat, emit }
   Piezas: salpicadero con rejillas de desempañado (junto al parabrisas), salidas centrales, cuadro y pantalla; mandos del clima con iconos
   genéricos sin texto (desempañado, A/C = copo de nieve, recirculación = flecha en U) y su testigo; volante; consola y palanca; dos asientos
   delanteros y banqueta trasera de tres plazas con reposacabezas; suelo con moqueta; módulo del clima dentro del salpicadero (toma de aire
   bajo el parabrisas, ventilador, evaporador con aletas, radiador de calefacción, conductos y desagüe bajo el coche), que solo se ve con
   el corte de maqueta (S.corteClima); cuatro ocupantes sentados con ropa de invierno (abrigo, bufanda, gorro o pelo), que respiran.
   Estado S: { ocupantes: [...] (ver OCUP), boton: { ac, recirc, desemp } 0/1 (testigos), dedo: { p, a } (dedo índice que pulsa),
               corteClima: x (se quita lo que quede a la izquierda de ese plano en el salpicadero: maqueta), helice: rad (ventilador),
               escarcha 0..1 (evaporador), t } */
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a)), nrm = a => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function box3(dx, dy, dz) { const mx = dx > 0 ? dx : 0, my = dy > 0 ? dy : 0, mz = dz > 0 ? dz : 0; return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(dx, dy, dz), 0); }
const rbox = (x, y, z, bx, by, bz, r) => box3(Math.abs(x) - bx + r, Math.abs(y) - by + r, Math.abs(z) - bz + r) - r;
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
function capsula(p, a, b, ra, rb) { const ba = sub(b, a), pa = sub(p, a), h = cl(dot(pa, ba) / dot(ba, ba)); return len(sub(pa, mul(ba, h))) - mix(ra, rb, h); }
const bb = (x, y, z, b) => box3(Math.max(b[0] - x, x - b[3]), Math.max(b[1] - y, y - b[4]), Math.max(b[2] - z, z - b[5]));
const sdEll = (x, y, z, a, b, c) => { const k0 = Math.hypot(x / a, y / b, z / c), k1 = Math.hypot(x / (a * a), y / (b * b), z / (c * c)) + 1e-12; return k0 * (k0 - 1) / k1; };
const h1 = x => fract(Math.sin(x * 91.3 + 7.1) * 43758.5453);

// ============================================================================ medidas
const PISO = 0.27;                                   // suelo interior
const PARAB = (y) => 1.15 - 2.15 * (y - 0.98);        // parabrisas (cara exterior), como coche.js
const ZPB = (y) => PARAB(y) - 0.075;                  // cara interior del parabrisas (vidrio + junta)
const DASH = { z0: 0.5, y0: 0.42, ytop: 0.965 };      // salpicadero: frente en z 0,5…0,6; tapa bajo el parabrisas
const VOL = { c: [-0.37, 0.89, 0.06], n: nrm([0, 0.42, -0.907]), R: 0.185, r: 0.016 };
VOL.e1 = [1, 0, 0]; VOL.e2 = cross(VOL.n, VOL.e1); if (VOL.e2[1] < 0) VOL.e2 = mul(VOL.e2, -1);
// mandos del clima: en la consola central (cara inclinada del salpicadero), iconos de 3,2 cm
const MANDO = { c: [0, 0.665, 0.565], n: nrm([0, 0.3, -1]) }; MANDO.ex = [1, 0, 0]; MANDO.ey = nrm(cross(MANDO.n, MANDO.ex)); if (MANDO.ey[1] < 0) MANDO.ey = mul(MANDO.ey, -1);
const BOTONES = { desemp: -0.085, ac: 0, recirc: 0.085 };                    // x de cada botón
const aMando = (q) => { const v = sub(q, MANDO.c); return [dot(v, MANDO.ex), dot(v, MANDO.ey), dot(v, MANDO.n)]; };
const deMando = (u) => add(MANDO.c, add(add(mul(MANDO.ex, u[0]), mul(MANDO.ey, u[1])), mul(MANDO.n, u[2])));
// rejillas de desempañado (tapa del salpicadero, a 4–9 cm del parabrisas) y salidas centrales y laterales
const REJ_DESEMP = { y: 0.962, z0: 0.93, z1: 0.99, x: 0.56 };
const SALIDAS = [{ x: -0.09, y: 0.835, z: 0.535 }, { x: 0.09, y: 0.835, z: 0.535 }, { x: -0.66, y: 0.84, z: 0.6 }, { x: 0.66, y: 0.84, z: 0.6 }];
// módulo del clima (en el plano medio del coche, x -0.12…0.12): recorrido del aire en el corte
const CLIMA = {
  toma: [0, 0.955, 1.215],                           // rejilla de la toma bajo el parabrisas (por fuera)
  vent: [0, 0.69, 1.03], rVent: 0.085,               // ventilador (eje X)
  evap: { c: [0, 0.68, 0.885], h: [0.11, 0.115, 0.03] },   // evaporador (bloque de aletas)
  calef: { c: [0, 0.7, 0.765], h: [0.1, 0.095, 0.025] },   // radiador de calefacción
  pleno: [0, 0.86, 0.71],                            // cámara de mezcla, de ahí al desempañado y a las salidas centrales
  desag: [[0, 0.555, 0.885], [0, 0.4, 0.93], [0.02, 0.06, 0.98]],   // tubito de desagüe: sale por debajo del coche
};

// ============================================================================ ocupantes
/* Ocupante sentado. o = { x, z (cadera), y, inc (inclinación del respaldo, rad), alto (cadera-hombro), abrigo, bufanda, gorro: color | null,
   pelo, piel, pantalon, conductor, fase (respiración), resp (s por ciclo) }. Respira: el pecho sube y se ensancha; espira por la boca. */
const COLS = { piel: [[0.62, 0.42, 0.32], [0.48, 0.32, 0.23], [0.7, 0.52, 0.42], [0.38, 0.25, 0.18]] };
const OCUP = {
  conductor: { x: -0.37, z: -0.46, y: 0.5, inc: 0.3, alto: 0.5, abrigo: [0.06, 0.16, 0.42], bufanda: [0.75, 0.12, 0.08], gorro: null, pelo: [0.08, 0.06, 0.05], piel: COLS.piel[0], pantalon: [0.08, 0.09, 0.12], conductor: true, fase: 0.0, resp: 3.6 },
  copiloto: { x: 0.37, z: -0.48, y: 0.5, inc: 0.32, alto: 0.48, abrigo: [0.85, 0.55, 0.08], bufanda: [0.1, 0.35, 0.55], gorro: [0.55, 0.08, 0.12], pelo: [0.3, 0.17, 0.08], piel: COLS.piel[2], pantalon: [0.1, 0.1, 0.12], fase: 1.3, resp: 3.9 },
  atrasI: { x: -0.4, z: -1.22, y: 0.49, inc: 0.33, alto: 0.47, abrigo: [0.12, 0.42, 0.22], bufanda: [0.92, 0.82, 0.75], gorro: null, pelo: [0.45, 0.3, 0.14], piel: COLS.piel[1], pantalon: [0.2, 0.18, 0.15], fase: 2.4, resp: 3.4 },
  atrasD: { x: 0.4, z: -1.22, y: 0.49, inc: 0.33, alto: 0.48, abrigo: [0.5, 0.08, 0.18], bufanda: [0.95, 0.6, 0.15], gorro: [0.1, 0.12, 0.14], pelo: [0.05, 0.04, 0.04], piel: COLS.piel[3], pantalon: [0.12, 0.12, 0.16], fase: 0.7, resp: 3.7 },
};
/* Respiración de un ocupante en t: r 0..1 (pecho lleno) y vaho 0..1 (espirando). */
function respira(o, t) { const u = fract(t / o.resp + o.fase / o.resp), r = u < 0.42 ? sm(0, 0.42, u) : 1 - sm(0.42, 0.9, u); return { r, vaho: u > 0.42 && u < 0.92 ? Math.sin(Math.PI * (u - 0.42) / 0.5) : 0, u }; }
function geomOcupante(o, t) {   // puntos del esqueleto en coordenadas del coche
  const R = respira(o, t), up = [0, Math.cos(o.inc), -Math.sin(o.inc)], fw = [0, Math.sin(o.inc), Math.cos(o.inc)], H = [o.x, o.y, o.z];
  const hom = add(H, mul(up, o.alto)), cuello = add(hom, mul(up, 0.07)), cb = o.cabeceo || 0, cabeza = add(add(cuello, [0, 0.12 * Math.cos(cb) - 0.03 * Math.sin(cb), 0.03 * Math.cos(cb) + 0.12 * Math.sin(cb)]), [0, 0.004 * R.r, 0]);   // cabeceo: la cabeza gira hacia delante sobre el cuello
  const hI = add(hom, [-0.185, -0.015, 0]), hD = add(hom, [0.185, -0.015, 0]);
  const rodI = [o.x - 0.11, o.y + 0.07, o.z + 0.46], rodD = [o.x + 0.11, o.y + 0.07, o.z + 0.46], tobI = [o.x - 0.12, PISO + 0.1, o.z + 0.56], tobD = [o.x + 0.12, PISO + 0.1, o.z + 0.56];
  let manos, codos;
  if (o.conductor) { manos = [add(VOL.c, add(mul(VOL.e1, -VOL.R + 0.01), mul(VOL.n, 0.03))), add(VOL.c, add(mul(VOL.e1, VOL.R - 0.01), mul(VOL.n, 0.03)))];
    if (o.manos) manos = manos.map((m, k) => o.manos[k] || m);                                                      // una mano puede soltar el volante (radio, frotarse los ojos)
    codos = [ik(hI, manos[0], 0.3, 0.29, (o.polos && o.polos[0]) || [-1, -1.2, 0]), ik(hD, manos[1], 0.3, 0.29, (o.polos && o.polos[1]) || [1, -1.2, 0])]; }
  else { manos = [[o.x - 0.07, o.y + 0.13, o.z + 0.27], [o.x + 0.07, o.y + 0.13, o.z + 0.29]]; codos = [ik(hI, manos[0], 0.3, 0.29, [-0.5, -1, -0.6]), ik(hD, manos[1], 0.3, 0.29, [0.5, -1, -0.6])]; }
  const boca = add(cabeza, [0, -0.045, 0.092]);
  return { R, up, fw, H, hom, cuello, cabeza, cb, hI, hD, rodI, rodD, tobI, tobD, manos, codos, boca,
    caja: [o.x - 0.36, PISO - 0.02, o.z - 0.3, o.x + 0.36, cabeza[1] + 0.16, o.z + 0.75],
    // esferas que envuelven cada grupo (para no evaluar lo que no puede estar más cerca)
    esf: { tronco: [add(H, mul(up, o.alto * 0.48)), o.alto * 0.5 + 0.2], brazo: [0, 1].map(k => { const A = k ? hD : hI, Wm = manos[k]; return [mul(add(A, Wm), 0.5), 0.5 * len(sub(A, Wm)) + 0.2]; }),
      pierna: [mul(add(H, mul(add(tobI, tobD), 0.5)), 0.5), 0.5 * len(sub(H, mul(add(tobI, tobD), 0.5))) + 0.3], cuello: [cuello, 0.3] },
    cadI: add(H, [-0.1, 0.02, 0.02]), cadD: add(H, [0.1, 0.02, 0.02]), cuTop: add(cuello, [0, 0.06, 0.01]), bufC: add(cuello, [0, -0.005, 0.005]) };
}
function ik(A, W, L1, L2, polo) { const v = sub(W, A), dd = Math.min(len(v), L1 + L2 - 0.002), f = nrm(v), a = (L1 * L1 - L2 * L2 + dd * dd) / (2 * dd), hh = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const p = nrm(sub(polo, mul(f, dot(polo, f)))); return add(A, add(mul(f, a), mul(p, hh))); }
// ids de ocupante: 40 abrigo · 41 bufanda · 42 piel · 43 gorro · 44 pelo · 45 pantalón · 46 zapato · 47 ojo · 48 boca
const fuera = (q, e, d) => { const dx = q[0] - e[0][0], dy = q[1] - e[0][1], dz = q[2] - e[0][2]; return Math.sqrt(dx * dx + dy * dy + dz * dz) - e[1] > d; };
function sdOcupante(G, o, q, dmax = 9) {
  let d = dmax, id = 40; const [x, y, z] = q, R = G.R, ES = G.esf;
  // tronco: caja redondeada en el marco inclinado; el pecho crece al inspirar
  if (!fuera(q, ES.tronco, d)) {
  const v = sub(q, G.H), ly = dot(v, G.up), lz = dot(v, G.fw), lx = v[0];
  const anch = 0.165 + 0.012 * R.r * sm(0.15, 0.4, ly), fondo = 0.105 + 0.016 * R.r * sm(0.12, 0.38, ly);
  let tr = rbox(lx, ly - o.alto * 0.48, lz + 0.01 - 0.01 * sm(0.1, 0.4, ly), anch, o.alto * 0.48, fondo, 0.09);
  tr = smin(tr, capsula(q, G.hI, G.hD, 0.07, 0.07), 0.07);
  if (tr < d) { d = tr; id = 40; } }
  // brazos (mangas) y manos
  for (let k = 0; k < 2; k++) { if (fuera(q, ES.brazo[k], d)) continue; const S0 = k ? G.hD : G.hI, E = G.codos[k], W = G.manos[k];
    const br = Math.min(capsula(q, S0, E, 0.058, 0.05), capsula(q, E, W, 0.05, 0.042)); if (br < d) { d = br; id = 40; }
    const mano = sdEll(x - W[0], y - W[1], z - W[2], 0.038, 0.03, 0.05); if (mano < d) { d = mano; id = 42; } }
  // piernas, zapatos
  if (!fuera(q, ES.pierna, d)) {
  const pi = Math.min(capsula(q, G.cadI, G.rodI, 0.08, 0.064), capsula(q, G.cadD, G.rodD, 0.08, 0.064), capsula(q, G.rodI, G.tobI, 0.058, 0.046), capsula(q, G.rodD, G.tobD, 0.058, 0.046));
  if (pi < d) { d = pi; id = 45; }
  for (let k = 0; k < 2; k++) { const T = k ? G.tobD : G.tobI, zp = rbox(x - T[0], y - PISO - 0.045, z - T[2] - 0.08, 0.048, 0.042, 0.13, 0.035); if (zp < d) { d = zp; id = 46; } } }
  // cuello, bufanda (rodete + caída)
  if (!fuera(q, ES.cuello, d)) {
  const cu = capsula(q, G.hom, G.cuTop, 0.052, 0.048); if (cu < d) { d = cu; id = 42; }
  if (o.bufanda) { const c = G.bufC, w = sub(q, c), rr = Math.hypot(w[0], w[2] - 0.005), buf = Math.hypot(rr - 0.075, (w[1]) * 1.1) - 0.04;
    const cola = rbox(x - c[0] - 0.05, y - c[1] + 0.14, z - (c[2] + 0.11 - 0.06 * sm(c[1] - 0.25, c[1], y)), 0.04, 0.13, 0.014, 0.012);
    const bf = smin(buf, cola, 0.02); if (bf < d) { d = bf; id = 41; } } }
  // cabeza: elipsoide con mandíbula, nariz y orejas
  const hc = G.cabeza; let a = sub(q, hc); if (G.cb) { const c = Math.cos(G.cb), s = Math.sin(G.cb); a = [a[0], a[1] * c + a[2] * s, a[2] * c - a[1] * s]; }   // marco de la cabeza (cabeceo)
  if (!o.sinCabeza && Math.hypot(a[0], a[1], a[2]) < 0.2 + d) {
    let ca = sdEll(a[0], a[1], a[2], 0.078, 0.1, 0.092);
    ca = smin(ca, sdEll(a[0], a[1] + 0.05, a[2] - 0.022, 0.06, 0.06, 0.07), 0.03);                                    // mandíbula
    ca = smin(ca, sdEll(a[0], a[1] + 0.005, a[2] - 0.09, 0.013, 0.022, 0.018), 0.01);                                 // nariz
    for (const s of [-1, 1]) ca = smin(ca, sdEll(a[0] - s * 0.077, a[1] + 0.005, a[2] + 0.005, 0.012, 0.026, 0.016), 0.008);   // orejas
    // boca entreabierta al espirar
    ca = smax(ca, -sdEll(a[0], a[1] + 0.046, a[2] - 0.088, 0.016, 0.003 + 0.006 * R.vaho, 0.02), 0.004);
    if (ca < d) { d = ca; id = 42; }
    if (o.gorro) { const g = Math.max(sdEll(a[0], a[1] - 0.012, a[2] + 0.004, 0.088, 0.1, 0.1), -(a[1] - 0.025 + 0.25 * Math.max(0, a[2] - 0.03))); if (g < d) { d = g; id = 43; } }
    else { const p = Math.max(sdEll(a[0], a[1] - 0.012, a[2] + 0.01, 0.084, 0.1, 0.1), -(a[1] - 0.02 + 0.6 * Math.max(0, a[2] - 0.02) - 0.4 * Math.max(0, -a[2]))); if (p < d) { d = p; id = 44; } }
  }
  return { d, id };
}
function materialOcupante(o, G, id, q, n) {
  let a = sub(q, G.cabeza); if (G.cb) { const c = Math.cos(G.cb), s = Math.sin(G.cb); a = [a[0], a[1] * c + a[2] * s, a[2] * c - a[1] * s]; }
  if (id === 42 && a[2] > 0.055 && Math.abs(a[1]) < 0.06) {
    for (const s of [-1, 1]) if (Math.hypot(a[0] - s * 0.031, (a[1] - 0.014) * 1.3) < 0.0105) return { alb: [0.02, 0.018, 0.016], spec: 1.4, rough: 200, coat: 0.5 };   // ojos
    if (Math.abs(a[1] + 0.046) < 0.005 + 0.005 * G.R.vaho && Math.abs(a[0]) < 0.019 && a[2] > 0.07) return { alb: [0.3, 0.12, 0.1], spec: 0.3, rough: 30 };                   // boca
    if (Math.abs(a[1] - 0.038) < 0.005 && Math.abs(Math.abs(a[0]) - 0.032) < 0.018) return { alb: o.pelo.map(c => c * 0.9), spec: 0.1, rough: 10 };                         // cejas
  }
  if (id === 40) { const w = 0.92 + 0.08 * Math.sin(q[1] * 160) * 0.5; return { alb: o.abrigo.map(c => c * w), spec: 0.35, rough: 25, coat: 0.05 }; }
  if (id === 41) { const r = fract((q[1] + q[0]) * 28) < 0.5 ? 1 : 0.82; return { alb: o.bufanda.map(c => c * r), spec: 0.1, rough: 8 }; }
  if (id === 42) return { alb: o.piel, spec: 0.35, rough: 30, coat: 0.05, piel: true };
  if (id === 43) { const r = 0.85 + 0.15 * (fract(Math.atan2(a[0], a[2]) * 9) < 0.5 ? 1 : 0); return { alb: o.gorro.map(c => c * r), spec: 0.1, rough: 8 }; }
  if (id === 44) return { alb: o.pelo, spec: 0.6, rough: 60, coat: 0.1 };
  if (id === 45) return { alb: o.pantalon, spec: 0.2, rough: 15 };
  return { alb: [0.05, 0.045, 0.04], spec: 0.5, rough: 40 };
}

// ============================================================================ SDF del habitáculo
const K = { id: 0, occ: null };
/* ids: 1 salpicadero · 2 tapa del salpicadero (con rejillas de desempañado) · 3 cuadro · 4 pantalla · 5 salida de aire · 6 mandos (bisel)
        7 botón · 8 volante · 9 radios/centro · 10 consola · 11 palanca · 12 asiento (tela) · 13 asiento (lateral) · 14 moqueta
        15 retrovisor · 16 cinturón · 20 corte de maqueta · 21 conducto · 22 ventilador · 23 evaporador · 24 radiador · 25 desagüe · 26 toma de aire
        40–48 ocupantes */
function asientoDelantero(x, zH, yH, inc, q) {
  const [px, py, pz] = q, up = [0, Math.cos(inc), -Math.sin(inc)], fw = [0, Math.sin(inc), Math.cos(inc)];
  const cojin = rbox(px - x, py - (yH - 0.09), pz - (zH + 0.16), 0.25, 0.07, 0.27, 0.06);
  const v = [px - x, py - yH, pz - zH], ly = dot(v, up), lz = dot(v, fw);
  let resp = rbox(v[0], ly - 0.34, lz + 0.17, 0.245, 0.34, 0.065, 0.055);
  resp = smax(resp, -rbox(v[0], ly - 0.3, lz + 0.09, 0.15, 0.25, 0.03, 0.03), 0.04);                      // hueco del respaldo (laterales envolventes)
  const rc = rbox(v[0], ly - 0.82, lz + 0.14, 0.13, 0.09, 0.05, 0.04), patas = rbox(px - x, py - (PISO + 0.08), pz - (zH + 0.12), 0.2, 0.08, 0.2, 0.02);
  return Math.min(smin(cojin, resp, 0.05), rc, patas);
}
function sdCabina(x, y, z, S) {
  const q = [x, y, z]; K.occ = null;
  const cc = S.corteClima;
  let d = box3(Math.abs(x) - 0.78, Math.abs(y - PISO + 0.03) - 0.03, Math.abs(z + 0.42) - 1.55); K.id = 14;    // suelo (moqueta), solo dentro del coche
  if (cc != null && z > 0.42) d = Math.max(d, cc - x);
  d = Math.min(d, rbox(x, y - PISO - 0.05, z + 0.25, 0.1, 0.09, 0.9, 0.05));                                // túnel central
  // --- salpicadero (hueco por dentro para el módulo del clima)
  if (bb(x, y, z, [-0.8, 0.36, 0.45, 0.8, 1.0, 1.2]) < d) {
    let ds = rbox(x, y - 0.71, z - 0.86, 0.79, 0.28, 0.36, 0.07);
    ds = smax(ds, (z - ZPB(y)) / 2.37 * 1.0 + 0.004, 0.015);                                           // bajo el parabrisas
    ds = smax(ds, y - DASH.ytop - 0.18 * sm(0.75, 0.6, z) + 0.06 * sm(0.62, 0.5, z), 0.02);                // tapa que baja hacia el habitáculo
    ds = smin(ds, rbox(x + 0.37, y - 0.79, z - 0.6, 0.24, 0.14, 0.12, 0.08), 0.05);                         // frente bajo el cuadro
    ds = smin(ds, rbox(x, y - 0.6, z - 0.55, 0.15, 0.2, 0.12, 0.06), 0.04);                                 // consola vertical (mandos)
    const visera = rbox(x + 0.37, y - 0.955, z - 0.56, 0.2, 0.025, 0.09, 0.02); ds = smin(ds, visera, 0.03);
    ds = smax(ds, -rbox(x + 0.37, y - 0.9, z - 0.52, 0.17, 0.055, 0.05, 0.02), 0.01);                       // hueco del cuadro
    for (const s of SALIDAS) ds = smax(ds, -rbox(x - s.x, y - s.y, z - s.z, 0.065, 0.032, 0.05, 0.008), 0.005);   // huecos de las salidas
    ds = smax(ds, -rbox(x, y - REJ_DESEMP.y, z - (REJ_DESEMP.z0 + REJ_DESEMP.z1) / 2, REJ_DESEMP.x, 0.015, (REJ_DESEMP.z1 - REJ_DESEMP.z0) / 2, 0.005), 0.003);   // ranura del desempañado
    { const pm = dot(sub(q, MANDO.c), MANDO.n); ds = smax(ds, -Math.max(-pm, y - 0.8, Math.abs(x) - 0.16, 0.45 - y), 0.012); }   // cara de los mandos: plano inclinado
    if (cc != null) ds = Math.max(ds, -cavidadClima(x, y, z));                                              // maqueta: hueco del módulo
    if (cc != null && z > 0.45) ds = Math.max(ds, cc - x);
    if (ds < d) { d = ds; K.id = y > 0.9 ? 2 : 1; if (cc != null && Math.abs(x - cc) < 0.003) K.id = 20; }
    // lamas de las salidas y del desempañado
    for (const s of SALIDAS) { if (Math.abs(x - s.x) > 0.08 || Math.abs(y - s.y) > 0.05) continue; const yy = ((y - s.y + 0.032) % 0.016 + 0.016) % 0.016 - 0.008;
      const l = Math.max(rbox(x - s.x, y - s.y, z - s.z - 0.015, 0.063, 0.03, 0.012, 0.003), Math.abs(yy) - 0.0022); if (l < d) { d = l; K.id = 5; } }
    if (Math.abs(x) < REJ_DESEMP.x && Math.abs(y - REJ_DESEMP.y) < 0.03 && (cc == null || x > cc)) { const xx = ((x % 0.02) + 0.02) % 0.02 - 0.01;
      const l = Math.max(rbox(x, y - REJ_DESEMP.y + 0.006, z - (REJ_DESEMP.z0 + REJ_DESEMP.z1) / 2, REJ_DESEMP.x, 0.008, (REJ_DESEMP.z1 - REJ_DESEMP.z0) / 2, 0.002), Math.abs(xx) - 0.0025); if (l < d) { d = l; K.id = 5; } }
    // cuadro y pantalla
    const cu = rbox(x + 0.37, y - 0.895, z - 0.545, 0.16, 0.048, 0.006, 0.004); if (cu < d) { d = cu; K.id = 3; }
    const pa = rbox(x, y - 0.93, z - 0.6, 0.13, 0.065, 0.012, 0.008) ; if (pa < d) { d = pa; K.id = 4; }
    // mandos del clima: bisel y tres botones (se hunden al pulsar)
    const u = aMando(q), bis = rbox(u[0], u[1], u[2] + 0.004, 0.13, 0.03, 0.006, 0.006); if (bis < d) { d = bis; K.id = 6; }
    for (const [nom, bx] of Object.entries(BOTONES)) { const hund = S.pulsa && S.pulsa[nom] ? 0.004 * S.pulsa[nom] : 0, b = rbox(u[0] - bx, u[1], u[2] - 0.006 + hund, 0.034, 0.022, 0.006, 0.005); if (b < d) { d = b; K.id = 7; K.boton = nom; } }
    // mandos giratorios (temperatura y caudal)
    for (const s of [-1, 1]) { const ku = [u[0] - s * 0.205, u[1], u[2]], kd = Math.max(Math.hypot(ku[0], ku[1]) - 0.032, Math.abs(ku[2] - 0.012) - 0.014) - 0.003; if (kd < d) { d = kd; K.id = 11; } }
  }
  // --- módulo del clima (solo con el corte de maqueta: si no, queda dentro del salpicadero y no se calcula)
  if (cc != null && bb(x, y, z, [-0.15, 0.0, 0.6, 0.15, 1.0, 1.32]) < d) { const r = sdClima(x, y, z, S); if (r.d < d && x > cc - 1e-4) { d = r.d; K.id = r.id; } }
  // --- volante y columna
  { const v = sub(q, VOL.c), a = [dot(v, VOL.e1), dot(v, VOL.e2), dot(v, VOL.n)];
    if (S && S.giroVolante) { const gv = S.giroVolante, cg = Math.cos(gv), sg = Math.sin(gv), a0 = a[0] * cg - a[1] * sg; a[1] = a[0] * sg + a[1] * cg; a[0] = a0; }   // volante girado (rad, + = a la izquierda)
    if (Math.hypot(a[0], a[1], a[2] - 0.12) < 0.32 + d) {
      const rr = Math.hypot(a[0], a[1]), aro = Math.hypot(rr - VOL.R, a[2] * 1.1) - VOL.r; if (aro < d) { d = aro; K.id = 8; }
      let ce = rbox(a[0], a[1], a[2] + 0.012, 0.075, 0.065, 0.03, 0.026); for (const ang of [0, Math.PI, -Math.PI / 2]) { const c = Math.cos(-ang), s = Math.sin(-ang), s0 = a[0] * c - a[1] * s, s1 = a[0] * s + a[1] * c; ce = Math.min(ce, rbox(s0 - 0.13, s1, a[2] + 0.004, 0.06, 0.02, 0.009, 0.008)); }
      if (ce < d) { d = ce; K.id = 9; }
      const col = capsula(a, [0, -0.02, 0.03], [0, -0.09, 0.4], 0.04, 0.06); if (col < d) { d = col; K.id = 10; } } }
  // --- consola central, palanca, retrovisor
  if (bb(x, y, z, [-0.14, PISO, -0.9, 0.14, 0.8, 0.6]) < d) { const co = smin(rbox(x, y - 0.45, z + 0.05, 0.1, 0.16, 0.5, 0.05), rbox(x, y - 0.56, z + 0.72, 0.1, 0.1, 0.16, 0.04), 0.05); if (co < d) { d = co; K.id = 10; }
    const po = Math.min(Math.hypot(x, y - 0.69, z - 0.08) - 0.028, capsula(q, [0, 0.6, 0.06], [0, 0.68, 0.075], 0.011, 0.009)); if (po < d) { d = po; K.id = 11; } }
  if (bb(x, y, z, [-0.15, 1.2, 0.55, 0.15, 1.42, 0.72]) < d) { const rv = smin(rbox(x, y - 1.26, z - 0.63, 0.12, 0.034, 0.014, 0.012), Math.max(Math.hypot(x, z - 0.66) - 0.011, 1.29 - y), 0.01); if (rv < d) { d = rv; K.id = 15; } }
  // --- asientos delanteros y banqueta
  for (const o of [OCUP.conductor, OCUP.copiloto]) { if (bb(x, y, z, [o.x - 0.3, PISO, o.z - 0.5, o.x + 0.3, 1.45, o.z + 0.5]) > d) continue; const a = asientoDelantero(o.x, o.z, o.y, o === OCUP.conductor && S.reclina != null ? S.reclina : o.inc, q); if (a < d) { d = a; K.id = 12; } }
  if (bb(x, y, z, [-0.78, PISO, -1.62, 0.78, 1.35, -0.7]) < d) { const zH = -1.22, yH = 0.49, inc = 0.33, up = [0, Math.cos(inc), -Math.sin(inc)], fw = [0, Math.sin(inc), Math.cos(inc)];
    const cojin = rbox(x, y - (yH - 0.1), z - (zH + 0.15), 0.7, 0.08, 0.27, 0.07), v = [x, y - yH, z - zH], ly = dot(v, up), lz = dot(v, fw);
    let resp = rbox(x, ly - 0.32, lz + 0.18, 0.7, 0.33, 0.07, 0.06); for (const s of [-0.4, 0.4]) resp = Math.min(resp, rbox(x - s, ly - 0.78, lz + 0.15, 0.12, 0.08, 0.045, 0.035));
    const base = rbox(x, y - PISO - 0.08, z - (zH + 0.12), 0.7, 0.09, 0.25, 0.03); const bq = Math.min(smin(cojin, resp, 0.05), base); if (bq < d) { d = bq; K.id = 12; } }
  // --- ocupantes
  for (const G of S.geo || []) { if (bb(x, y, z, G.caja) > d) continue; const r = (G.o.sd || sdOcupante)(G, G.o, q, d); if (r.d < d) { d = r.d; K.id = r.id; K.occ = G; } }
  // --- dedo índice que pulsa un botón (mano cerrada con el índice extendido)
  if (S.dedo && S.dedo.a > 0) { const D = S.dedo, pu = deMando([BOTONES[D.boton], 0, 0.006 + (1 - D.a) * 0.0 + D.sep]), dir = nrm(sub(pu, D.desde)), y0 = add(pu, mul(dir, -0.012));
    const nud = add(y0, mul(dir, -0.085)), dd = Math.min(capsula(q, y0, nud, 0.0085, 0.01), sdEll(...sub(q, add(nud, mul(dir, -0.04))), 0.045, 0.035, 0.05), capsula(q, add(nud, mul(dir, -0.06)), add(nud, mul(dir, -0.3)), 0.032, 0.04));
    if (dd < d) { d = dd; K.id = len(sub(q, add(nud, mul(dir, -0.22)))) < 0.1 ? 40 : 42; K.occ = S.geo && S.geo[1]; } }
  return d;
}
function cavidadClima(x, y, z) {   // hueco del salpicadero que ocupa el módulo (para la maqueta)
  return Math.min(rbox(x, y - 0.75, z - 0.9, 0.13, 0.22, 0.28, 0.03), rbox(x, y - 0.92, z - 0.96, 0.13, 0.06, 0.08, 0.02));
}
function sdClima(x, y, z, S) {
  const q = [x, y, z]; let d = 9, id = 21;
  // carcasa del módulo: caja de paredes de 6 mm abierta por el corte (se ve por dentro)
  let caja = Math.abs(rbox(x, y - 0.72, z - 0.9, 0.12, 0.2, 0.26, 0.03)) - 0.004;
  caja = Math.max(caja, -rbox(x, y - 0.95, z - 1.14, 0.1, 0.06, 0.06, 0.01));                              // entrada desde la toma
  caja = Math.max(caja, -rbox(x, y - 0.9, z - 0.72, 0.1, 0.06, 0.06, 0.01));                               // salida al pleno
  if (caja < d) { d = caja; id = 21; }
  // conducto de entrada (de la toma bajo el parabrisas al ventilador) y conducto al desempañado y a las salidas
  const tubo = (a, b, r) => Math.abs(capsula(q, a, b, r, r)) - 0.004;
  const ce = Math.max(tubo([0, 0.965, 1.22], [0, 0.93, 1.1], 0.05), -(y - 0.99)); if (ce < d) { d = ce; id = 21; }
  const cs = Math.min(tubo([0, 0.9, 0.71], [0, 0.94, 0.9], 0.045), tubo([0, 0.94, 0.9], [0, 0.955, 0.96], 0.04)); if (cs < d) { d = cs; id = 21; }
  // ventilador: rueda de álabes que gira (eje X)
  { const c = CLIMA.vent, v = sub(q, c), r = Math.hypot(v[1], v[2]), a = Math.atan2(v[1], v[2]) + (S.helice || 0), k = ((a / (2 * Math.PI) * 24) % 1 + 1) % 1;
    const alabe = Math.max(Math.abs(r - 0.06) - 0.022, Math.abs(v[0]) - 0.07, (Math.abs(k - 0.5) - 0.12) * r * 0.26);
    const buje = Math.max(r - 0.028, Math.abs(v[0]) - 0.075); const f = Math.min(alabe, buje); if (f < d) { d = f; id = 22; } }
  // evaporador y radiador: bloques de aletas finas (láminas en Z cada 4 mm)
  for (const [B, idb] of [[CLIMA.evap, 23], [CLIMA.calef, 24]]) { const v = sub(q, B.c); const blo = box3(Math.abs(v[0]) - B.h[0], Math.abs(v[1]) - B.h[1], Math.abs(v[2]) - B.h[2]);
    if (blo > d) continue; const yy = ((v[1] % 0.006) + 0.006) % 0.006 - 0.003, al = Math.max(blo, Math.abs(yy) - 0.0009), marco = Math.max(blo, -box3(Math.abs(v[0]) - B.h[0] + 0.01, Math.abs(v[1]) - B.h[1] + 0.01, 1));
    const tubos = Math.max(blo, Math.hypot(((v[1] % 0.03) + 0.03) % 0.03 - 0.015, v[2]) - 0.005); const f = Math.min(al, marco, tubos); if (f < d) { d = f; id = idb; } }
  // desagüe: tubito que baja hasta debajo del coche
  const D = CLIMA.desag, dg = Math.min(capsula(q, D[0], D[1], 0.009, 0.009), capsula(q, D[1], D[2], 0.009, 0.009)); if (dg < d) { d = dg; id = 25; }
  // toma de aire: rejilla bajo el parabrisas (entre el capó y el cristal)
  { const v = sub(q, CLIMA.toma), g = rbox(v[0], v[1], v[2], 0.4, 0.012, 0.05, 0.005), xx = ((x % 0.016) + 0.016) % 0.016 - 0.008, f = Math.max(g, Math.abs(xx) - 0.0035); if (f < d) { d = f; id = 26; } }
  return { d, id };
}
function material(id, q, n, S) {
  const [x, y, z] = q;
  if (id >= 40) { const G = K.occ; if (!G) return { alb: [0.5, 0.4, 0.35], spec: 0.3, rough: 20 }; return (G.o.mat || materialOcupante)(G.o, G, id, q, n); }
  switch (id) {
    case 1: return { alb: [0.045, 0.045, 0.05], spec: 0.5, rough: 35, coat: 0.05, txt: 1 };
    case 2: return { alb: [0.035, 0.035, 0.038], spec: 0.35, rough: 25, coat: 0.03, txt: 1 };
    case 3: return { alb: [0.01, 0.012, 0.016], spec: 1.5, rough: 300, coat: 0.6, emit: cuadro(q, S) };
    case 4: return { alb: [0.01, 0.012, 0.016], spec: 1.8, rough: 400, coat: 0.8, emit: pantalla(q, S) };
    case 5: return { alb: [0.02, 0.02, 0.022], spec: 0.6, rough: 40, coat: 0.1 };
    case 6: return { alb: [0.025, 0.025, 0.028], spec: 1.0, rough: 120, coat: 0.4 };
    case 7: return boton(q, S);
    case 8: return { alb: [0.03, 0.028, 0.027], spec: 0.5, rough: 40, coat: 0.1 };
    case 9: return { alb: [0.04, 0.04, 0.045], spec: 0.9, rough: 100, coat: 0.3 };
    case 10: return { alb: [0.05, 0.05, 0.055], spec: 0.5, rough: 40, coat: 0.1 };
    case 11: return { alb: [0.15, 0.15, 0.16], spec: 1.8, rough: 220, coat: 0.6 };
    case 12: { const cos = fract(y * 9 + 0.2 * Math.sin(x * 30)) < 0.08 ? 0.7 : 1, t = 0.92 + 0.08 * Math.sin(x * 400) * Math.sin(z * 380); return { alb: [0.11 * cos * t, 0.11 * cos * t, 0.12 * cos * t], spec: 0.15, rough: 10 }; }
    case 14: return { alb: [0.05, 0.05, 0.052], spec: 0.05, rough: 6 };
    case 15: return { alb: [0.04, 0.04, 0.045], spec: 1.4, rough: 200, coat: 0.6 };
    case 20: return { alb: [0.62, 0.62, 0.6], spec: 0.1, rough: 10, corte: true };                        // cara del corte: gris de maqueta
    case 21: return { alb: [0.52, 0.53, 0.55], spec: 0.4, rough: 30, coat: 0.1 };
    case 22: return { alb: [0.2, 0.22, 0.25], spec: 1.2, rough: 120, coat: 0.3 };
    case 23: { const e = S.escarcha || 0; return { alb: [mix(0.55, 0.85, e), mix(0.58, 0.92, e), mix(0.62, 0.98, e)], spec: mix(1.6, 0.4, e), rough: mix(200, 20, e), coat: 0.3, emit: [0.02 * e, 0.12 * e, 0.22 * e] }; }
    case 24: { const c = S.calor || 0; return { alb: [0.72, 0.42, 0.22], spec: 1.6, rough: 200, coat: 0.3, emit: [0.8 * c, 0.28 * c, 0.04 * c] }; }
    case 25: return { alb: [0.08, 0.08, 0.09], spec: 0.8, rough: 80, coat: 0.3 };
    case 26: return { alb: [0.025, 0.025, 0.028], spec: 0.5, rough: 40, coat: 0.1 };
  }
  return { alb: [0.06, 0.06, 0.065], spec: 0.3, rough: 20 };
}
// --- grafismo de los mandos: iconos genéricos (sin letras) y testigo encima de cada botón
function boton(q, S) {
  const u = aMando(q), on = S.boton || {};
  for (const [nom, bx] of Object.entries(BOTONES)) { const a = u[0] - bx, b = u[1]; if (Math.abs(a) > 0.036 || Math.abs(b) > 0.024) continue;
    const lit = cl(on[nom] || 0), led = Math.abs(a) < 0.012 && Math.abs(b - 0.0155) < 0.0028;
    const ic = icono(nom, a / 0.016, (b + 0.002) / 0.016), base = { alb: [0.03, 0.03, 0.033], spec: 1.1, rough: 160, coat: 0.5 };
    if (led) return { alb: [0.1, 0.1, 0.1], spec: 1.2, rough: 200, coat: 0.6, emit: nom === 'recirc' ? [3.2 * lit + 0.02, 1.6 * lit + 0.01, 0.1 * lit] : [0.2 * lit + 0.01, 3.4 * lit + 0.01, 1.6 * lit + 0.005] };
    if (ic > 0) return { alb: [0.7, 0.7, 0.72], spec: 0.5, rough: 40, emit: [0.35 * ic, 0.36 * ic, 0.4 * ic] };
    return base; }
  return { alb: [0.03, 0.03, 0.033], spec: 1.1, rough: 160, coat: 0.5 };
}
function seg(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, t = cl(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)); return Math.hypot(px - ax - vx * t, py - ay - vy * t); }
function icono(nom, a, b) {   // coordenadas normalizadas (±1 = 1,6 cm); 1 dentro del trazo
  const w = 0.13; let d = 9;
  if (nom === 'ac') { for (let k = 0; k < 3; k++) { const an = k * Math.PI / 3, c = Math.cos(an), s = Math.sin(an); d = Math.min(d, seg(a, b, -0.8 * c, -0.8 * s, 0.8 * c, 0.8 * s));
      for (const e of [-1, 1]) { const tx = e * 0.5 * c, ty = e * 0.5 * s; d = Math.min(d, seg(a, b, tx, ty, tx + e * 0.25 * c - 0.22 * s, ty + e * 0.25 * s + 0.22 * c), seg(a, b, tx, ty, tx + e * 0.25 * c + 0.22 * s, ty + e * 0.25 * s - 0.22 * c)); } } }
  else if (nom === 'recirc') { d = Math.min(Math.abs(Math.hypot(a + 0.1, b) - 0.5) + (a > -0.1 ? 0 : 0) , 9); if (a > -0.1) d = Math.min(seg(a, b, -0.1, 0.5, 0.75, 0.5), seg(a, b, -0.1, -0.5, 0.5, -0.5));
    else d = Math.abs(Math.hypot(a + 0.1, b) - 0.5); d = Math.min(d, seg(a, b, 0.5, -0.5, 0.3, -0.3), seg(a, b, 0.5, -0.5, 0.3, -0.7)); d = Math.min(d, seg(a, b, -0.85, -0.85, 0.85, -0.85)); }
  else { // desempañado: parabrisas (trapecio) con tres flechas onduladas hacia arriba
    d = Math.min(seg(a, b, -0.85, -0.6, 0.85, -0.6), seg(a, b, -0.85, -0.6, -0.6, 0.65), seg(a, b, 0.85, -0.6, 0.6, 0.65), seg(a, b, -0.6, 0.65, 0.6, 0.65));
    for (const ox of [-0.35, 0, 0.35]) { const yy = b; if (yy > -0.45 && yy < 0.4) d = Math.min(d, Math.abs(a - ox - 0.1 * Math.sin(yy * 9))); } }
  return cl((w - d) / 0.05 + 0.5);
}
function cuadro(q, S) { const a = q[0] + 0.37, b = q[1] - 0.895; let e = [0.004, 0.006, 0.008]; for (const s of [-0.08, 0.08]) { const r = Math.hypot(a - s, b); if (Math.abs(r - 0.036) < 0.0025) e = [0.35, 0.55, 0.8]; }
  return S.encendido === 0 ? [0.002, 0.002, 0.003] : e; }
function pantalla(q, S) { if (S.encendido === 0) return [0.002, 0.002, 0.003]; const a = q[0] / 0.13, b = (q[1] - 0.93) / 0.065, g = 0.06 + 0.03 * b; return [g * 0.7, g * 0.9, g * 1.2]; }
const CAJA = [-0.82, PISO - 0.02, -1.7, 0.82, 1.43, 1.3];
module.exports = { sdCabina, material, K, OCUP, geomOcupante, sdOcupante, materialOcupante, ik, respira, VOL, MANDO, BOTONES, deMando, aMando, CLIMA, SALIDAS, REJ_DESEMP, PISO, PARAB, ZPB, CAJA, sdClima };
