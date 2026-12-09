'use strict';
/* REVENTÓN · INSERTOS DE INTERIOR (SDF por CPU), mismo acabado y misma luz que cgi.js. Unidades: METROS, ejes del coche
   (X derecha, Y arriba, Z delante; origen en el suelo, centro de la huella). Conductor a la izquierda (x -0,37).
   Un solo habitáculo para todos los planos; cada plano solo cambia la cámara:
     'velocimetro'   aguja analógica a la velocidad real (P.vel, km/h) y testigo TPMS ámbar (P.tpms 0..1)
     'pedal'         pedales vistos desde abajo; la zapatilla deja el acelerador y pisa el freno a fondo (P.u 0..1)
     'pedal_suelta'  el pie sube despacio del acelerador (P.u 0..1)
     'volante'       volante de 3 radios sin logo con las dos manos (dedos, piel, reloj): ángulo = P.dir × 15
     'manos_firmes'  igual, otra cámara, volante casi recto
   El parabrisas y las ventanillas muestran el mundo de cgi.js (P.coche + P.coches), con el capó del propio coche.
   API: trazar(P, w, h, filas) -> {col, depth} · post(P, w, h, col, depth) -> Uint8 RGB */
const E = require('./cgi.js'), CO = require('./coche.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a)), nrm = a => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const h2 = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453), h3 = (x, y, z) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
function n3(x, y, z) { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let fx = x - ix, fy = y - iy, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const a = mix(mix(h3(ix, iy, iz), h3(ix + 1, iy, iz), fx), mix(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), fx), fy), b = mix(mix(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), fx), mix(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), fx), fy); return mix(a, b, fz); }
function box3(dx, dy, dz) { const mx = dx > 0 ? dx : 0, my = dy > 0 ? dy : 0, mz = dz > 0 ? dz : 0; return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(dx, dy, dz), 0); }
const rbox = (x, y, z, bx, by, bz, r) => box3(Math.abs(x) - bx + r, Math.abs(y) - by + r, Math.abs(z) - bz + r) - r;
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
function capsula(p, a, b, ra, rb) { const ba = sub(b, a), pa = sub(p, a), h = cl(dot(pa, ba) / dot(ba, ba)); return len(sub(pa, mul(ba, h))) - mix(ra, rb, h); }
function capH(p, a, b) { const ba = sub(b, a), pa = sub(p, a); return cl(dot(pa, ba) / dot(ba, ba)); }

// ============================================================================ habitáculo (caja interior + parabrisas) y ventanas
const HAB = { x: 0.74, y0: 0.30, y1: 1.385, zt: -1.55 };
const ZPB = (y) => 1.15 - 2.15 * (y - 0.98) - 0.05;                     // cara interior del parabrisas
function salida(o, d) {   // distancia hasta salir del habitáculo y cara de salida
  let t = 1e9, cara = 0;
  if (d[0] > 1e-9) { const s = (HAB.x - o[0]) / d[0]; if (s < t) { t = s; cara = 1; } } else if (d[0] < -1e-9) { const s = (-HAB.x - o[0]) / d[0]; if (s < t) { t = s; cara = 2; } }
  if (d[1] > 1e-9) { const s = (HAB.y1 - o[1]) / d[1]; if (s < t) { t = s; cara = 3; } } else if (d[1] < -1e-9) { const s = (HAB.y0 - o[1]) / d[1]; if (s < t) { t = s; cara = 4; } }
  if (d[2] < -1e-9) { const s = (HAB.zt - o[2]) / d[2]; if (s < t) { t = s; cara = 5; } }
  // plano del parabrisas: z + 2,15 y = 1.15 + 2.15·0.98 - 0.05
  const k0 = 1.15 + 2.15 * 0.98 - 0.05, dn = d[2] + 2.15 * d[1]; if (dn > 1e-9) { const s = (k0 - o[2] - 2.15 * o[1]) / dn; if (s < t) { t = s; cara = 6; } }
  return { t, cara };
}
function ventana(q, cara) {   // ¿la salida es cristal? (y por tanto se ve el exterior)
  if (cara === 6) return Math.abs(q[0]) < 0.63 && q[1] > 1.0 && q[1] < 1.365;
  if (cara === 1 || cara === 2) return q[1] > 0.985 && q[1] < 1.33 - 0.08 * sm(-0.2, -1.3, q[2]) && q[2] < ZPB(q[1]) - 0.12 && q[2] > -1.32 && !(q[2] > -0.56 && q[2] < -0.44);
  if (cara === 5) return q[1] > 1.0 && q[1] < 1.32 && Math.abs(q[0]) < 0.55;
  return false;
}

// ============================================================================ estado del plano (posturas, cámara)
const VOL = { c: [-0.37, 0.90, 0.02], n: nrm([0, 0.40, -0.92]), e1: [1, 0, 0], R: 0.185, r: 0.0165 };   // volante: centro, normal hacia el conductor
VOL.e2 = cross(VOL.n, VOL.e1); if (VOL.e2[1] < 0) VOL.e2 = mul(VOL.e2, -1);
const OJO = [-0.37, 1.17, -0.62];
const DIAL = { c: [-0.455, 0.955, 0.40], r: 0.066 }, RPM = { c: [-0.285, 0.955, 0.40], r: 0.058 };
DIAL.n = nrm(sub(OJO, DIAL.c)); DIAL.ex = nrm(cross([0, 1, 0], mul(DIAL.n, -1))); DIAL.ey = cross(mul(DIAL.n, -1), DIAL.ex);
RPM.n = DIAL.n; RPM.ex = DIAL.ex; RPM.ey = DIAL.ey;
const aVol = (q) => { const v = sub(q, VOL.c); return [dot(v, VOL.e1), dot(v, VOL.e2), dot(v, VOL.n)]; };
const deVol = (u) => add(VOL.c, add(add(mul(VOL.e1, u[0]), mul(VOL.e2, u[1])), mul(VOL.n, u[2])));
const rot2 = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

function estado(P) {
  const S = { fill: /pedal/.test(P.interior) ? 2.2 : 1, P, phi: (P.dir || 0) * 15 };                                  // reposo -> real: giro de -phi (dir < 0: volante a la izquierda, antihorario)
  // manos a las 9 y 3 (en coordenadas del volante en reposo); muñeca y codo
  S.manos = [{ lado: -1, al: Math.PI }, { lado: 1, al: 0 }].map(m => {
    const s = [Math.cos(m.al), Math.sin(m.al), 0], tu = [0, 1, 0], nn = [0, 0, 1], P0 = mul(s, VOL.R);
    const wl = add(add(P0, mul(s, 0.052)), add(mul(nn, 0.072), mul(tu, -0.006)));          // muñeca (reposo)
    const wr = rot2(wl[0], wl[1], -S.phi), W = deVol([wr[0], wr[1], wl[2]]);
    const hombro = [-0.37 + m.lado * 0.19, 1.07, -0.55], codo = ik(hombro, W, 0.30, 0.28, [m.lado * 0.8, -1, 0.1]);
    return Object.assign(m, { s, tu, nn, P0, W, codo, hombro });
  });
  // piernas y zapatillas
  const u = P.u || 0, PIE = P.interior === 'pedal' ? 1 : P.interior === 'pedal_suelta' ? 2 : 0;
  let acel = 0.0, freno = 0, ball, yawP = 0.05;
  const B0 = [-0.415, 0.475, 0.705];
  if (PIE === 1) {   // acelerador pisado -> lo suelta -> pasa al freno -> lo pisa a fondo
    const k1 = sm(0.0, 0.25, u), k2 = sm(0.25, 0.5, u), k3 = sm(0.48, 0.82, u); acel = 0.55 * (1 - k1); freno = k3; const A0 = padA(acel);
    const pa = add(A0, [0, 0.005 + 0.05 * k1, -0.035 * k1]), pb = add(B0, [0, 0.02 - 0.02 * k3, -0.03 + 0.1 * k3]);
    ball = add(mix3(pa, pb, k2), [0, 0.035 * Math.sin(Math.PI * k2), 0]); yawP = mix(0.05, -0.04, k2);
  } else if (PIE === 2) { const k = sm(0.05, 0.95, u); acel = 0.55 * (1 - k); ball = add(padA(acel), [0, 0.005 + 0.03 * k, -0.02 * k]); }
  else { acel = 0.45; ball = add(padA(acel), [0, 0.005, 0]); }
  S.acel = acel; S.freno = freno;
  const pd = nrm([0, 0.5 - 0.2 * freno, 1]), talon = sub(ball, mul(pd, 0.2));           // la zapatilla apunta del talón al pedal
  S.zap = marcoZap(talon, ball, yawP); S.zapI = marcoZap([-0.53, 0.33, 0.12], [-0.55, 0.37, 0.32], 0.1);
  S.rodD = [-0.30, 0.70, 0.02 + 0.06 * freno]; S.rodI = [-0.47, 0.70, 0.02]; S.cadD = [-0.29, 0.58, -0.40]; S.cadI = [-0.46, 0.58, -0.40];
  S.tobD = aMundoZ(S.zap, [0, 0.085, 0.03]); S.tobI = aMundoZ(S.zapI, [0, 0.085, 0.03]);
  return S;
}
const HA = [-0.235, 0.33, 0.655], angA = (acel) => (58 - 14 * acel) * Math.PI / 180;
function padA(acel) { const a = angA(acel), dA = [0, Math.sin(a), Math.cos(a)], nA = [0, Math.cos(a), -Math.sin(a)]; return add(HA, add(mul(dA, 0.11), mul(nA, 0.014))); }
function ik(A, W, L1, L2, polo) {   // codo de un brazo de dos tramos (hombro A, muñeca W), doblado hacia «polo»
  const v = sub(W, A), dd = Math.min(len(v), L1 + L2 - 0.002), f = nrm(v), a = (L1 * L1 - L2 * L2 + dd * dd) / (2 * dd), hh = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const p = nrm(sub(polo, mul(f, dot(polo, f)))); return add(A, add(mul(f, a), mul(p, hh))); }
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
function marcoZap(talon, punta, yaw) { let f = nrm(sub(punta, talon)); f = nrm([f[0] + Math.sin(yaw) * 0.2, f[1], f[2]]); const r = nrm(cross([0, 1, 0], f)), u = cross(f, r); return { o: talon, r, u, f }; }
const aZap = (Z, q) => { const v = sub(q, Z.o); return [dot(v, Z.r), dot(v, Z.u), dot(v, Z.f)]; };
const aMundoZ = (Z, l) => add(Z.o, add(add(mul(Z.r, l[0]), mul(Z.u, l[1])), mul(Z.f, l[2])));

// ============================================================================ SDF del habitáculo (deja la pieza en ID)
let ID = 0, AUX = null;
// ids: 1 salpicadero · 2 panel de relojes · 3 esfera vel. · 4 esfera rpm · 5 aguja · 6 aro cromado · 7 volante (piel) · 8 radios · 9 centro del volante
//      10 columna · 11 piel · 12 uña · 13 reloj (correa) · 14 caja del reloj · 15 manga · 16 vaquero · 17 zapatilla (suela) · 18 zapatilla (empeine) · 19 pedal
//      20 moqueta · 21 consola · 22 pomo · 23 retrovisor · 24 pantalla · 25 rejilla de aireación
function sdf(S, x, y, z) {
  const q = [x, y, z]; let d = Math.min(y - HAB.y0 - 0.01 - Math.max(0, z - 0.7) * 0.85, Math.max(1.02 - z, y - 0.8)); ID = 20;   // suelo y mampara
  // --- salpicadero y relojes
  if (bb(x, y, z, -0.83, 0.44, 0.24, 0.83, 1.17, 1.36) < d) {
    let ds = rbox(x, y - 0.74, z - 0.86, 0.80, 0.27, 0.46, 0.06);                                  // bloque principal
    ds = smin(ds, rbox(x + 0.37, y - 0.70, z - 0.62, 0.26, 0.20, 0.22, 0.07), 0.05);               // frente bajo el cuadro
    ds = smax(ds, -(z + 2.15 * y - (1.15 + 2.15 * 0.98 - 0.075)), 0.02);                           // bajo el parabrisas
    const lc = aDial(q, DIAL), pc = [lc[0] - 0.085, lc[1], lc[2]];
    const hueco = rbox(pc[0], pc[1] - 0.005, pc[2] + 0.06, 0.20, 0.083, 0.06, 0.03); ds = smax(ds, -hueco, 0.01);     // hueco del cuadro
    const capota = smax(rbox(pc[0], pc[1] - 0.10, pc[2] + 0.02, 0.215, 0.012, 0.11, 0.01), -(pc[1] - 0.06), 0.005); // visera
    ds = smin(ds, capota, 0.02);
    if (ds < d) { d = ds; ID = 1; }
    const fondo = Math.max(lc[2] + 0.004, Math.abs(pc[0]) - 0.26, Math.abs(pc[1]) - 0.2);       // panel del cuadro (plano)
    if (fondo < d && lc[2] > -0.05) { d = fondo; ID = 2; }
    for (const D of [DIAL, RPM]) { const l = aDial(q, D), rr = Math.hypot(l[0], l[1]); if (Math.max(Math.abs(l[2]) - 0.012, rr - D.r - 0.009) > d) continue;
      const aro = Math.hypot(rr - D.r - 0.003, l[2] - 0.003) - 0.0028; if (aro < d) { d = aro; ID = 6; }
      const lado = D === DIAL ? 1 : 0, ang = agujaAng(S, D), [al, am] = rot2(l[0], l[1], ang), an = box3(Math.abs(al) - mix(0.0019, 0.0008, cl((am + 0.012) / 0.07)), Math.abs(l[2] - 0.0045) - 0.0009, Math.abs(am - 0.023) - 0.0355) - 0.0003;
      if (an < d) { d = an; ID = 5; AUX = lado; }
      const cap = box3(rr - 0.0068, Math.abs(l[2] - 0.004) - 0.004, -1) - 0.0012; if (cap < d) { d = cap; ID = 9; } }
    // salidas de aire, pantalla central y retrovisor
    const sal = rbox(x - 0.0, y - 0.86, z - 0.47, 0.13, 0.045, 0.04, 0.01); if (sal < d) { d = sal; ID = 25; }
    const pan = rbox(x - 0.0, y - 0.74, z - 0.45, 0.13, 0.065, 0.025, 0.008); if (pan < d) { d = pan; ID = 24; }
  }
  if (bb(x, y, z, -0.15, 1.21, 0.57, 0.15, 1.39, 0.68) < d) { const rv = smin(rbox(x, y - 1.265, z - 0.6, 0.125, 0.035, 0.014, 0.012), Math.hypot(x, z - 0.64) - 0.011 + Math.max(0, 1.29 - y) * 9, 0.01); if (rv < d) { d = rv; ID = 23; } }
  // --- consola central y palanca
  if (bb(x, y, z, -0.12, 0.21, -0.66, 0.12, 0.74, 0.46) < d) { const co = rbox(x, y - 0.42, z + 0.1, 0.11, 0.2, 0.55, 0.05); if (co < d) { d = co; ID = 21; }
    const po = Math.min(Math.hypot(x, y - 0.705, z + 0.02) - 0.028, capsula(q, [0, 0.6, -0.03], [0, 0.69, -0.02], 0.011, 0.009)); if (po < d) { d = po; ID = 22; } }
  // --- volante, columna
  const v = aVol(q);
  if (Math.hypot(v[0], v[1], v[2] + 0.15) - 0.34 < d) {
    const [u0, u1] = rot2(v[0], v[1], S.phi), rr = Math.hypot(u0, u1);
    let dv = Math.hypot(rr - VOL.R, v[2] * 1.12) - VOL.r; if (dv < d) { d = dv; ID = 7; }
    let dc = rbox(u0, u1, v[2] - 0.012, 0.075, 0.07, 0.03, 0.028); dc = Math.min(dc, box3(Math.hypot(u0, u1) - 0.09, Math.abs(v[2] + 0.005) - 0.02, -1) - 0.006);
    if (dc < d) { d = dc; ID = 9; }
    for (const a of [0, Math.PI, -Math.PI / 2]) { const [s0, s1] = rot2(u0, u1, -a), ww = a === -Math.PI / 2 ? 0.032 : 0.022, dr = rbox(s0 - 0.13, s1, v[2] + 0.002, 0.06, ww - 0.004 * (s0 - 0.08) / 0.1, 0.009, 0.008); if (dr < d) { d = dr; ID = 8; } }
    const col = capsula(v, [0, -0.02, -0.03], [0, -0.07, -0.42], 0.04, 0.06); if (col < d) { d = col; ID = 10; }
  }
  // --- manos y brazos
  for (const m of S.manos) d = sdMano(S, m, q, v, d);
  // --- torso del conductor (solo hombros y pecho)
  if (bb(x, y, z, -0.64, 0.6, -0.8, -0.1, 1.15, -0.42) < d) { const to = smin(rbox(x + 0.37, y - 0.86, z + 0.62, 0.17, 0.24, 0.11, 0.09), capsula(q, S.manos[0].hombro, S.manos[1].hombro, 0.06, 0.06), 0.06); if (to < d) { d = to; ID = 15; } }
  // --- piernas, zapatillas, pedales y suelo
  if (bb(x, y, z, -0.76, 0.25, -0.6, 0.0, 0.86, 1.05) < d) {
    const pi = Math.min(capsula(q, S.cadD, S.rodD, 0.078, 0.062), capsula(q, S.rodD, S.tobD, 0.058, 0.044), capsula(q, S.cadI, S.rodI, 0.078, 0.062), capsula(q, S.rodI, S.tobI, 0.058, 0.044));
    if (pi < d) { d = pi; ID = 16; }
    for (const Z of [S.zap, S.zapI]) { const id0 = ID, dz = sdZapa(aZap(Z, q)); if (dz < d) d = dz; else ID = id0; }
    // freno colgado (gira sobre su eje arriba) y acelerador de suelo
    const piv = [-0.415, 0.78, 0.83], ang = -0.35 * S.freno, rel = sub(q, piv), [rz, ry] = rot2(rel[2], rel[1], ang);
    let pf = Math.min(rbox(rel[0], ry + 0.305, rz + 0.11, 0.04, 0.032, 0.008, 0.006), capsula([rel[0], ry, rz], [0, 0, 0], [0, -0.28, -0.1], 0.008, 0.009));
    const aA = angA(S.acel), rA = sub(q, HA), la = rA[1] * Math.sin(aA) + rA[2] * Math.cos(aA), ln = rA[1] * Math.cos(aA) - rA[2] * Math.sin(aA);
    pf = Math.min(pf, rbox(rA[0], la - 0.11, ln - 0.006, 0.027, 0.1, 0.006, 0.004));
    if (pf < d) { d = pf; ID = 19; }
    // reposapiés, mampara y túnel
  }
  return d;
}
function bb(x, y, z, x0, y0, z0, x1, y1, z1) { return box3(Math.max(x0 - x, x - x1), Math.max(y0 - y, y - y1), Math.max(z0 - z, z - z1)); }
function aDial(q, D) { const v = sub(q, D.c); return [dot(v, D.ex), dot(v, D.ey), dot(v, D.n)]; }
function agujaAng(S, D) { const P = S.P; if (D === DIAL) return ((cl(P.vel || 0, 0, 240) - 120) / 120) * (2 * Math.PI / 3); const rpm = cl((P.vel || 0) / 120 * 2.9, 0, 8); return ((rpm - 4) / 4) * (2 * Math.PI / 3); }

function sdMano(S, m, q, v, d) {   // devuelve min(d, mano); ID solo cambia si la mano está más cerca
  // brazo: antebrazo (piel hasta la mitad, manga después) y brazo
  const W = m.W, ant = capsula(q, W, m.codo, 0.026, 0.037);
  if (ant < 0.2) { const h = capH(q, W, m.codo); if (h < 0.5) { if (ant < d) { d = ant; ID = 11; } } const ma = capsula(q, mix3(W, m.codo, 0.46), m.codo, 0.035, 0.046); if (ma < d) { d = ma; ID = 15; }
    if (m.lado < 0) { const ax = nrm(sub(m.codo, W)), r0 = sub(q, W), xa = dot(r0, ax), pr = sub(r0, mul(ax, xa)), rho = len(pr);
      const co = box3(Math.abs(xa - 0.045) - 0.010, Math.abs(rho - 0.0295) - 0.003, -1) - 0.001; if (co < d) { d = co; ID = 13; }
      const up = nrm(sub(VOL.n, mul(ax, dot(VOL.n, ax)))), cen = add(W, add(mul(ax, 0.045), mul(up, 0.031))), rc = sub(q, cen), hh = dot(rc, up), rad = len(sub(rc, mul(up, hh)));
      const caja = box3(rad - 0.0175, Math.abs(hh) - 0.004, -1) - 0.002; if (caja < d) { d = caja; ID = 14; } } }
  const br = capsula(q, m.codo, m.hombro, 0.046, 0.055); if (br < d) { d = br; ID = 15; }
  // mano en coordenadas del volante en reposo
  const [u0, u1] = rot2(v[0], v[1], S.phi), rel = sub([u0, u1, v[2]], m.P0);
  const a = dot(rel, m.tu), b0 = dot(rel, m.s), c = dot(rel, m.nn); if (Math.hypot(a, b0 - 0.03, c - 0.04) - 0.13 > d) return d;
  const b = b0 + a * a / (2 * VOL.R), rr = VOL.r;
  let dh = 9;
  // dedos: arcos alrededor del aro (índice arriba, junto al pulgar)
  const DED = [[0.0265, 0.0094, -3.35], [0.0075, 0.0099, -3.5], [-0.0115, 0.0094, -3.4], [-0.0285, 0.0082, -3.15]];
  let psi = Math.atan2(c, b); if (psi > 1.75) psi -= 2 * Math.PI;
  let uña = false;
  for (const [ak, rf, pe] of DED) { const Rm = rr + rf + 0.0006, p0 = 0.62, pc = cl(psi, pe, p0), t = (p0 - pc) / (p0 - pe);
    const ax = Rm * Math.cos(pc), ay = Math.sin(pc) * Rm, dk = Math.hypot(b - ax, c - ay, a - ak) - rf * (1 - 0.18 * t) * (1 + 0.05 * Math.cos(t * 9.4));
    if (dk < dh) { dh = dk; uña = t > 0.93 && (b - ax) * Math.cos(pc) + (c - ay) * Math.sin(pc) > 0.002; } }
  // dorso y palma: elipse aplanada de los nudillos a la muñeca
  const K = [0.022 + 0.0, 0.016, 0.004], Wl = [0.052, 0.072, -0.006];
  { const dK = [Wl[0] - K[0], Wl[1] - K[1], Wl[2] - K[2]], L2 = dK[0] * dK[0] + dK[1] * dK[1] + dK[2] * dK[2], pq = [b - K[0], c - K[1], a - K[2]];
    const h = cl((pq[0] * dK[0] + pq[1] * dK[1] + pq[2] * dK[2]) / L2), pr = [pq[0] - dK[0] * h, pq[1] - dK[1] * h, pq[2] - dK[2] * h];
    const nb = nrm([dK[1], -dK[0], 0]), pn = pr[0] * nb[0] + pr[1] * nb[1], pa = pr[2], wA = mix(0.041, 0.029, h), tA = mix(0.0135, 0.016, h);
    const L = Math.sqrt(L2), ex = Math.max(0, -(pq[0] * dK[0] + pq[1] * dK[1] + pq[2] * dK[2]) / L, (pq[0] * dK[0] + pq[1] * dK[1] + pq[2] * dK[2]) / L - L);
    const de = (Math.hypot(pa / wA, pn / tA) - 1) * Math.min(wA, tA), dp = Math.hypot(Math.max(de, 0), ex) + Math.min(de, 0); dh = smin(dh, dp, 0.008); }
  // pulgar: dos falanges sobre la cara del aro que mira al conductor
  const TB = [0.035, 0.05, 0.026], TM = [0.021, 0.034, 0.048], TT = [0.008, rr + 0.009, 0.067];
  const pb = [b, c, a], dt = Math.min(capsula(pb, TB, TM, 0.0115, 0.0098), capsula(pb, TM, TT, 0.0098, 0.0082)); dh = smin(dh, dt, 0.006);
  const uñaP = Math.hypot(b - TT[0], c - TT[1] - 0.004, a - TT[2] + 0.006) < 0.009 && c > TT[1] + 0.002;
  if (dh < d) { d = dh; ID = (uña || uñaP) ? 12 : 11; }
  return d;
}
function sdZapa(l) {   // zapatilla en su marco (x lado, y arriba, z del talón a la punta; talón en el origen a ras de suela)
  const [x, y, z] = l; const fb = bb(x, y, z, -0.1, -0.03, -0.1, 0.1, 0.2, 0.32); if (fb > 0.01) return fb;
  const zc = z - 0.12, wz = 0.044 + 0.012 * sm(-0.1, 0.12, zc) - 0.016 * sm(0.1, 0.17, zc);
  let suela = box3(Math.abs(x) - wz, Math.abs(y - 0.012) - 0.012, Math.abs(zc) - 0.13) ; suela = smax(suela, Math.hypot(zc * 0.85, x * 1.3) - 0.15, 0.03) - 0.006;
  const emp = Math.hypot(x / (wz - 0.002), (y - 0.03) / mix(0.075, 0.042, sm(-0.08, 0.14, zc)), zc / 0.135) - 1;
  let up = emp * 0.04; up = smax(up, 0.024 - y, 0.01);
  const tob = capsula(l, [0, 0.05, -0.03], [0, 0.11, -0.06], 0.042, 0.04); up = smin(up, tob, 0.03);
  if (suela < up) { ID = 17; return suela; } ID = 18; return up;
}

// ============================================================================ esferas (marcas y números retroiluminados)
const SEG = { a: [[0, 1], [0.5, 1]], b: [[0.5, 1], [0.5, 0.5]], c: [[0.5, 0.5], [0.5, 0]], d: [[0, 0], [0.5, 0]], e: [[0, 0], [0, 0.5]], f: [[0, 0.5], [0, 1]], g: [[0, 0.5], [0.5, 0.5]] };
const DIG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
function dSeg(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, h = cl(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)); return Math.hypot(px - ax - dx * h, py - ay - dy * h); }
function texto(px, py, s, alto) {   // distancia a un número de trazos (centrado en 0,0; alto = altura de la cifra)
  const w = 0.5 * alto, sep = 0.28 * alto, W = s.length * w + (s.length - 1) * sep; let d = 9;
  for (let i = 0; i < s.length; i++) { const x0 = -W / 2 + i * (w + sep), y0 = -alto / 2; for (const k of DIG[+s[i]]) { const g = SEG[k]; d = Math.min(d, dSeg(px, py, x0 + g[0][0] * alto, y0 + g[0][1] * alto, x0 + g[1][0] * alto, y0 + g[1][1] * alto)); } }
  return d;
}
function esfera(D, x, y, P) {   // emisión de la esfera en (x,y) del plano del dial
  const r = Math.hypot(x, y), R = D.r, vel = D === DIAL; if (r > R) return [0, 0, 0];
  const th = Math.atan2(x, y), ang = th * 180 / Math.PI;   // 0 arriba, + horario
  const MAX = vel ? 240 : 8, PASO = vel ? 20 : 1, SUB = vel ? 10 : 0.5, aw = 0.0006;
  let e = 0;
  if (Math.abs(ang) <= 121) { const val = (ang + 120) / 240 * MAX, kM = Math.round(val / PASO) * PASO, ks = Math.round(val / SUB) * SUB, angM = (kM / MAX * 240 - 120) * Math.PI / 180, angS = (ks / MAX * 240 - 120) * Math.PI / 180;
    const dM = Math.abs(Math.sin(th - angM)) * r, dS = Math.abs(Math.sin(th - angS)) * r;
    if (r > R * 0.80 && r < R * 0.955) e = Math.max(e, sm(0.0011 + aw, 0.0011 - aw * 0.3, dM));
    if (r > R * 0.87 && r < R * 0.955) e = Math.max(e, sm(0.00065 + aw, 0.00065 - aw * 0.3, dS) * 0.85);
    const rojo = !vel && val > 6.0; if (rojo && r > R * 0.9 && r < R * 0.955) e = Math.max(e, 0.6);
    // número más cercano
    const ln = Math.round(val / PASO) * PASO; if (ln >= 0 && ln <= MAX) { const al = (ln / MAX * 240 - 120) * Math.PI / 180, rl = R * (vel ? 0.63 : 0.65), cx = Math.sin(al) * rl, cy = Math.cos(al) * rl, alto = R * (vel ? 0.074 : 0.12);
      const dd = texto(x - cx, y - cy, String(ln), alto); e = Math.max(e, sm(0.00075 + aw, 0.00075 - aw * 0.4, dd) * 0.95); } }
  let c = [e * 2.2, e * 2.25, e * 2.4];
  if (vel) { // testigo TPMS (sección de neumático con «!») abajo, en el hueco de la esfera
    const tx = x, ty = y + R * 0.52, s = R * 0.13, rr = Math.hypot(tx, ty), ta = Math.atan2(tx, ty);
    let dt = Math.abs(rr - s) - s * 0.15; if (Math.abs(ta) < 0.62) dt = 9;
    dt = Math.min(dt, Math.max(Math.abs(ty + s * 0.98) - s * 0.15, Math.abs(tx) - s * 0.62));
    for (const k of [-0.5, -0.17, 0.17, 0.5]) dt = Math.min(dt, Math.max(Math.abs(tx - k * s) - s * 0.08, Math.abs(ty + s * 1.28) - s * 0.16));
    dt = Math.min(dt, dSeg(tx, ty, 0, s * 0.55, 0, -s * 0.05) - s * 0.13, Math.hypot(tx, ty + s * 0.45) - s * 0.15);
    const k = sm(s * 0.06, -s * 0.04, dt), on = P.tpms || 0; c = add(c, mul([1.0, 0.5, 0.04], k * (0.06 + 4.2 * on))); }
  return c;
}

// ============================================================================ materiales y luz
function material(S, q, n) {
  switch (ID) {
    case 1: { const g = n3(q[0] * 400, q[1] * 400, q[2] * 400); return { alb: [0.045 + 0.01 * g, 0.045 + 0.01 * g, 0.048 + 0.01 * g], spec: 0.12, rough: 14 }; }
    case 2: return { alb: [0.012, 0.012, 0.014], spec: 0.25, rough: 60, dial: true };
    case 5: return { alb: [0.3, 0.05, 0.02], spec: 0.3, rough: 40, emit: [2.6, 0.55, 0.12] };
    case 6: return { alb: [0.55, 0.56, 0.58], spec: 1.6, rough: 90, metal: true };
    case 7: { const g = n3(q[0] * 900, q[1] * 900, q[2] * 900); return { alb: [0.028 + 0.012 * g, 0.027 + 0.012 * g, 0.027 + 0.012 * g], spec: 0.28, rough: 22 }; }
    case 8: return { alb: [0.05, 0.05, 0.055], spec: 0.45, rough: 40 };
    case 9: case 10: return { alb: [0.035, 0.035, 0.038], spec: 0.18, rough: 30 };
    case 11: { const g = n3(q[0] * 90, q[1] * 90, q[2] * 90); return { alb: [0.52 + 0.03 * g, 0.34 + 0.02 * g, 0.25 + 0.015 * g], spec: 0.2, rough: 24, piel: true }; }
    case 12: return { alb: [0.62, 0.45, 0.4], spec: 0.7, rough: 80, piel: true };
    case 13: return { alb: [0.04, 0.04, 0.045], spec: 0.3, rough: 30 };
    case 14: { const l = n[0] * n[0] + n[2] * n[2] < 0.5; return { alb: l ? [0.02, 0.025, 0.035] : [0.6, 0.6, 0.62], spec: l ? 1.2 : 1.4, rough: l ? 120 : 70, metal: !l }; }
    case 15: { const g = 0.85 + 0.3 * h2(Math.floor(q[0] * 300 + q[2] * 250), Math.floor(q[1] * 300)); return { alb: [0.035 * g, 0.05 * g, 0.1 * g], spec: 0.05, rough: 8 }; }
    case 16: { const g = 0.85 + 0.3 * n3(q[0] * 150, q[1] * 150 + q[2] * 80, q[2] * 40); return { alb: [0.08 * g, 0.13 * g, 0.24 * g], spec: 0.05, rough: 8 }; }
    case 17: return { alb: [0.75, 0.75, 0.73], spec: 0.1, rough: 10 };
    case 18: { const l = aZap(S.zap, q), cord = Math.abs(l[0]) < 0.018 && l[2] > 0.06 && l[2] < 0.16 && fract(l[2] * 70) < 0.35; return { alb: cord ? [0.8, 0.8, 0.8] : [0.32, 0.34, 0.37], spec: 0.08, rough: 10 }; }
    case 19: { const ra = fract(q[0] * 90) < 0.35; return { alb: ra ? [0.05, 0.05, 0.05] : [0.12, 0.12, 0.13], spec: 0.5, rough: 30 }; }
    case 20: { const g = n3(q[0] * 500, q[1] * 500, q[2] * 500); return { alb: [0.03 + 0.012 * g, 0.03 + 0.012 * g, 0.032 + 0.012 * g], spec: 0.02, rough: 5 }; }
    case 21: return { alb: [0.05, 0.05, 0.055], spec: 0.15, rough: 18 };
    case 22: return { alb: [0.06, 0.06, 0.065], spec: 0.7, rough: 60 };
    case 23: return { alb: [0.04, 0.04, 0.045], spec: 0.3, rough: 30 };
    case 24: return { alb: [0.01, 0.012, 0.015], spec: 1.4, rough: 200 };
    case 25: { const ra = fract(q[1] * 140) < 0.45; return { alb: ra ? [0.01, 0.01, 0.01] : [0.06, 0.06, 0.065], spec: 0.2, rough: 20 }; }
    default: return { alb: [0.05, 0.05, 0.05], spec: 0.1, rough: 10 };
  }
}
function pared(q, cara) {   // revestimiento donde el rayo sale del habitáculo sin cristal
  if (cara === 3) return { alb: [0.42, 0.41, 0.39], spec: 0.02, rough: 4 };                                 // techo
  if (cara === 4) return { alb: [0.03, 0.03, 0.032], spec: 0.02, rough: 5 };                                // suelo
  if (cara === 6) return { alb: [0.05, 0.05, 0.055], spec: 0.15, rough: 20 };                               // pilares A
  if (q[1] < 0.985) { const g = n3(q[0] * 300, q[1] * 300, q[2] * 300); return { alb: [0.05 + 0.01 * g, 0.05 + 0.01 * g, 0.055], spec: 0.15, rough: 16 }; }
  return { alb: [0.32, 0.31, 0.3], spec: 0.05, rough: 6 };
}
const N_CARA = { 1: [-1, 0, 0], 2: [1, 0, 0], 3: [0, -1, 0], 4: [0, 1, 0], 5: [0, 0, 1], 6: nrm([0, -2.15, -1]) };
function normal(S, q) { const e = 0.0004, f = (a, b, c) => sdf(S, a, b, c); return nrm([f(q[0] + e, q[1], q[2]) - f(q[0] - e, q[1], q[2]), f(q[0], q[1] + e, q[2]) - f(q[0], q[1] - e, q[2]), f(q[0], q[1], q[2] + e) - f(q[0], q[1], q[2] - e)]); }
function marchar(S, o, d, tmax) { let t = 0.002; for (let i = 0; i < 200 && t < tmax; i++) { const s = sdf(S, o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (s < 0.00025 + t * 0.0005) return t; t += s * 0.9; } return -1; }
function sombra(S, q, l) {   // luz directa del sol: objetos (sombra suave) y que el rayo salga por un cristal
  const sa = salida(q, l); if (!ventana(add(q, mul(l, sa.t)), sa.cara)) return 0;
  let k = 1, t = 0.01; for (let i = 0; i < 70 && t < sa.t; i++) { const s = sdf(S, q[0] + l[0] * t, q[1] + l[1] * t, q[2] + l[2] * t); if (s < 0.0002) return 0; k = Math.min(k, 7 * s / t); t += cl(s, 0.004, 0.06); }
  return cl(k); }
function ao(S, q, n) { let o = 0, w = 1; for (let i = 1; i <= 5; i++) { const h = 0.006 * i * i * 0.6; o += (h - Math.min(h, sdf(S, q[0] + n[0] * h, q[1] + n[1] * h, q[2] + n[2] * h))) * w / h; w *= 0.6; } return cl(1 - o * 0.45); }
// direcciones fijas para la luz de cielo que entra por los cristales
const HEMI = []; for (let i = 0; i < 20; i++) { const a = i * 2.39996, r = Math.sqrt((i + 0.5) / 20), y = Math.sqrt(1 - r * r); HEMI.push([Math.cos(a) * r, y, Math.sin(a) * r]); }   // coseno-ponderadas
function cieloDir(S, dl) { const dw = E.dirMundo(S.M, dl); if (dw[1] > 0) return E.cielo(dw); const g = 0.3 * E.SOLC[1] * E.SOL[1]; return [0.30 * g, 0.29 * g, 0.27 * g]; }
const LW = 128, LH = 64;
function prepararCielo(S) {   // tabla equirectangular (direcciones del coche) del cielo y el suelo de fuera: evita las nubes por muestra
  const T = new Float32Array(LW * LH * 3); for (let j = 0; j < LH; j++) for (let i = 0; i < LW; i++) { const th = (j + 0.5) / LH * Math.PI, ph = (i + 0.5) / LW * 2 * Math.PI, d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)], c = cieloDir(S, d), k = 3 * (j * LW + i); T[k] = c[0]; T[k + 1] = c[1]; T[k + 2] = c[2]; }
  S.lut = T; }
function cieloEn(S, d) { const th = Math.acos(cl(d[1], -1, 1)), ph = Math.atan2(d[2], d[0]); let x = (ph < 0 ? ph + 2 * Math.PI : ph) / (2 * Math.PI) * LW - 0.5, y = th / Math.PI * LH - 0.5; y = cl(y, 0, LH - 1.001);
  const i0 = Math.floor(x), j0 = Math.floor(y), fx = x - i0, fy = y - j0, I0 = (i0 + LW) % LW, I1 = (i0 + 1) % LW, T = S.lut, o = [0, 0, 0];
  for (let k = 0; k < 3; k++) o[k] = mix(mix(T[3 * (j0 * LW + I0) + k], T[3 * (j0 * LW + I1) + k], fx), mix(T[3 * ((j0 + 1) * LW + I0) + k], T[3 * ((j0 + 1) * LW + I1) + k], fx), fy); return o; }
function luzCielo(S, q, n) {   // luz del cielo que entra por los cristales (giro aleatorio por punto: ruido fino en vez de bandas)
  const t1 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], ta0 = nrm(cross(n, t1)), tb0 = cross(n, ta0), g = h3(q[0] * 9173, q[1] * 7411, q[2] * 5197) * 6.2832, cg = Math.cos(g), sg = Math.sin(g);
  const ta = add(mul(ta0, cg), mul(tb0, sg)), tb = add(mul(tb0, cg), mul(ta0, -sg)), acc = [0, 0, 0];
  for (const h of HEMI) { const d = add(add(mul(ta, h[0]), mul(tb, h[2])), mul(n, h[1])), sa = salida(q, d), p = add(q, mul(d, sa.t));
    if (ventana(p, sa.cara)) { const c = cieloEn(S, d); for (let k = 0; k < 3; k++) acc[k] += c[k]; }
    else { const b = sa.cara === 3 ? 0.13 : 0.07; for (let k = 0; k < 3; k++) acc[k] += b; } }
  return acc.map(a => a / HEMI.length * 1.5 * (S.fill || 1));
}
function sombrear(S, q, d, n) {
  const m = material(S, q, n), Ls = S.solL, ndl = dot(n, Ls), sh = process.env.SINSOMBRA ? 1 : (ndl > -0.3 ? sombra(S, add(q, mul(n, 0.003)), Ls) : 0), ocl = process.env.SINAO ? 1 : ao(S, q, n), amb = luzCielo(S, add(q, mul(n, 0.002)), n);
  const dif = m.piel ? cl((ndl + 0.3) / 1.3) * 0.9 : Math.max(ndl, 0), hv = nrm(sub(Ls, d)), sp = Math.pow(Math.max(dot(n, hv), 0), m.rough) * m.spec * sh * Math.max(ndl, 0) * (m.rough + 8) / 60;
  const rf = add(d, mul(n, -2 * dot(d, n))), fres = 0.04 + 0.96 * Math.pow(1 - Math.max(0, -dot(d, n)), 5);
  let env = [0, 0, 0]; if (m.spec > 0.25) { const sa = salida(add(q, mul(n, 0.002)), rf), p = add(q, mul(rf, sa.t)); env = ventana(p, sa.cara) ? cieloEn(S, rf) : [0.04, 0.04, 0.04]; }
  const kr = m.metal ? 0.6 : fres * m.spec * 0.5;
  const c = [0, 0, 0];
  for (let k = 0; k < 3; k++) { const sss = m.piel ? [0.06, 0.015, 0.008][k] * (1 - Math.max(ndl, 0)) * sh * E.SOLC[k] : 0;
    c[k] = m.alb[k] * (E.SOLC[k] * dif * sh * 0.85 + amb[k] * ocl) + sss + sp * E.SOLC[k] * (m.metal ? 1 : 0.6) + env[k] * kr * ocl; }
  if (m.emit) for (let k = 0; k < 3; k++) c[k] += m.emit[k];
  if (m.dial) { for (const D of [DIAL, RPM]) { const l = aDial(q, D); if (Math.hypot(l[0], l[1]) < D.r) { const e = esfera(D, l[0], l[1], S.P), gl = 0.35 * sm(D.r, D.r * 0.2, Math.hypot(l[0], l[1])); for (let k = 0; k < 3; k++) c[k] += e[k] + [0.004, 0.006, 0.01][k] * gl; } } }
  return c;
}

// ============================================================================ cámaras
function camaraDe(P) { if (P.camDbg) return P.camDbg;
  const u = P.u || 0, i = P.interior;
  if (i === 'velocimetro') { const pos = add(add(DIAL.c, mul(DIAL.n, mix(0.25, 0.21, u))), add(mul(DIAL.ex, 0.012), mul(DIAL.ey, -0.004))); return { pos, mira: add(DIAL.c, mul(DIAL.ey, -0.006)), fov: 52 }; }
  if (i === 'pedal' || i === 'pedal_suelta') return { pos: [-0.25 + 0.01 * u, 0.46, 0.02 - 0.02 * u], mira: [-0.39, 0.42, 0.78], fov: 50 };   // a ras de suelo, entre las piernas, hacia los pedales
  if (i === 'volante') return { pos: [0.1 + 0.01 * u, 1.27, -0.82 + 0.02 * u], mira: [-0.37, 0.92, 0.04], fov: 42 };
  return { pos: [0.22 - 0.02 * u, 1.32, -1.0 - 0.02 * u], mira: [-0.37, 0.93, 0.05], fov: 38 };   // manos_firmes (por encima del hombro derecho)
}
function camara(K, w, h) { const fwd = nrm(sub(K.mira, K.pos)), rt = nrm(cross([0, 1, 0], fwd)), up = cross(fwd, rt), th = Math.tan(K.fov * Math.PI / 360);
  return { pos: K.pos, pix: 2 * th / h, rayo: (i, j) => nrm(add(add(fwd, mul(rt, ((i + 0.5) / w * 2 - 1) * th * w / h)), mul(up, (1 - (j + 0.5) / h * 2) * th))) }; }

// ============================================================================ trazado
function trazar(P, w, h, filas) {
  const S = estado(P), H = P.coche; H.heroe = true; const Pext = { coches: P.coches && P.coches.length ? P.coches : [H], blurZ: (P.vel || 0) / 3.6 / 120, t: P.t };
  if (!Pext.coches.includes(H)) Pext.coches.unshift(H);
  E.prepararCoches(Pext); S.M = H.M; S.solL = E.dirLocal(S.M, E.SOL); prepararCielo(S);
  const K = camaraDe(P), C = camara(K, w, h), o = K.pos, col = new Float32Array(w * filas.length * 3), depth = new Float32Array(w * filas.length);
  E.prepararMundo(Pext, E.aMundo(S.M, o));
  for (let jj = 0; jj < filas.length; jj++) { const j = filas[jj]; for (let i = 0; i < w; i++) {
    const d = C.rayo(i, j), sa = salida(o, d), t = marchar(S, o, d, sa.t); let c, prof = 1e5;
    if (t > 0) { const q = add(o, mul(d, t)); sdf(S, q[0], q[1], q[2]); const idh = ID, n = normal(S, q); ID = idh; c = sombrear(S, q, d, n); prof = t; }
    else { const p = add(o, mul(d, sa.t));
      if (ventana(p, sa.cara)) {   // sale por un cristal: atravesar la carrocería propia y seguir en el mundo
        let tt = 0; for (let k = 0; k < 40; k++) { const qq = add(p, mul(d, tt)), s = E.sdCoche(H, qq[0], qq[1], qq[2]); if (s > 0.01) break; tt += Math.max(Math.abs(s), 0.006); }
        if (tt > 0.16) { const m = pared(p, 6); c = m.alb.map((a, k) => a * luzCielo(S, p, N_CARA[sa.cara])[k]); prof = sa.t; const k3 = 3 * (jj * w + i); col[k3] = c[0]; col[k3 + 1] = c[1]; col[k3 + 2] = c[2]; depth[jj * w + i] = prof; continue; }   // pilar: no se atraviesa chapa
        const pw = E.aMundo(S.M, add(p, mul(d, tt))), dw = E.dirMundo(S.M, d), r = E.rayoMundo(Pext, pw, dw, C.pix);
        c = r.c.map((v, k) => v * [0.8, 0.85, 0.83][k]); prof = sa.t + tt + r.prof; }
      else { ID = 0; const n = N_CARA[sa.cara], m = pared(p, sa.cara), amb = luzCielo(S, add(p, mul(n, 0.003)), n), ndl = dot(n, S.solL), sh = ndl > 0 ? sombra(S, add(p, mul(n, 0.003)), S.solL) : 0;
        c = m.alb.map((a, k) => a * (E.SOLC[k] * Math.max(ndl, 0) * sh * 0.85 + amb[k])); prof = sa.t; } }
    const k3 = 3 * (jj * w + i); col[k3] = c[0]; col[k3 + 1] = c[1]; col[k3 + 2] = c[2]; depth[jj * w + i] = prof;
  } }
  return { col, depth };
}
function post(P, w, h, col, depth) { return E.post({ pos: [0, 0, 0], mira: [0, 0, 1], fov: 50, particulas: [], flechas: null, cruz: 0 }, w, h, col, depth, P.t || 0); }
module.exports = { trazar, post, estado, sdf };
