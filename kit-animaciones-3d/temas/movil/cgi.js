'use strict';
/* MÓVIL EN LA MANO · CGI REALISTA (SDF / ray marching en Node, sin GPU). Unidades: centímetros.
   Vídeo «¿Por qué no puedes parar de deslizar?». Móvil de 7,1 × 14,7 × 0,78 cm (radio 0,95 en planta y 0,22 en el canto),
   marco metálico, cristal negro, pantalla emisiva con textura (clips 2.5D en RGB crudo 270×585), cámara trasera, botones.
   Mano derecha: palma, eminencias tenar e hipotenar, cuatro dedos con tres falanges (nudillos, pliegues palmares,
   arrugas dorsales, uñas) apoyados en el canto izquierdo FUERA del área de pantalla; pulgar de tres huesos con
   cinemática inversa cuya yema toca el cristal mientras desliza; manga de punto.
   Planos (TOMA o el plan completo): golpe, pago1a/b/c, sofa (general nocturno), reloj (1 min → 1 h), cenital (tira
   del scroll + botón «Siguiente página»), giro2 (clips grises + cara reflejada), stop, abrir, envio1/2.

   node bin/fotograma_sdf.cjs temas/movil/cgi.js salida.png <t> 720 1280      (fotograma suelto; t = segundo del plan)
   node temas/movil/render.cjs <toma|todas> <carpeta> [--stills t1,t2]       (clips por toma, reanudable, todos los núcleos)
   Variables: CLIPS=<carpeta con <clip>/NNNN.rgb>  PANTALLAS=a.rgb,b.rgb (alternativa: fotogramas sueltos en bucle)
              TOMA=<id> (fuerza una toma para cualquier t)  AA=0 (sin suavizado, en render.cjs) */
const fs = require('fs'), path = require('path');
const CB = require('../persona/cabeza');

// ------------------------------------------------------------------ utilidades
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, len = Math.hypot;
const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = x => { x = cl(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const fr = x => x - Math.floor(x);
const h1 = n => fr(Math.sin(n * 127.1 + 311.7) * 43758.5453);
function hash3(x, y, z) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vn(x, y, z) { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let u = x - xi, v = y - yi, w = z - zi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = hash3(xi, yi, zi), b = hash3(xi + 1, yi, zi), c = hash3(xi, yi + 1, zi), d = hash3(xi + 1, yi + 1, zi), e = hash3(xi, yi, zi + 1), f = hash3(xi + 1, yi, zi + 1), g = hash3(xi, yi + 1, zi + 1), h = hash3(xi + 1, yi + 1, zi + 1);
  return mix(mix(mix(a, b, u), mix(c, d, u), v), mix(mix(e, f, u), mix(g, h, u), v), w); }
const fbm = (x, y, z, o = 4) => { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y, z); n += a; a *= .5; x *= 2.03; y *= 2.03; z *= 2.03; } return s / n; };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const sdEll = (x, y, z, a, b, c) => { const k0 = Math.sqrt(x * x / (a * a) + y * y / (b * b) + z * z / (c * c)), k1 = Math.sqrt(x * x / (a * a * a * a) + y * y / (b * b * b * b) + z * z / (c * c * c * c)) + 1e-12; return k0 * (k0 - 1) / k1; };
const sdBox = (x, y, z, bx, by, bz) => { const qx = Math.abs(x) - bx, qy = Math.abs(y) - by, qz = Math.abs(z) - bz; return len(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0); };
const sdRB = (x, y, z, bx, by, bz, r) => sdBox(x, y, z, bx - r, by - r, bz - r) - r;
function sdRC(px, py, pz, ax, ay, az, bx, by, bz, r1, r2) {   // cono redondeado entre dos esferas (Íñigo Quílez)
  const bax = bx - ax, bay = by - ay, baz = bz - az, l2 = bax * bax + bay * bay + baz * baz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  const pax = px - ax, pay = py - ay, paz = pz - az, y = pax * bax + pay * bay + paz * baz, z = y - l2;
  const qx = pax * l2 - bax * y, qy = pay * l2 - bay * y, qz = paz * l2 - baz * y, x2 = qx * qx + qy * qy + qz * qz, y2 = y * y * l2, z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
const v3 = (x, y, z) => [x, y, z], vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vmul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vnorm = a => { const l = len(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, vlerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const srgb2lin = v => Math.pow(v / 255, 2.2);

// ------------------------------------------------------------------ móvil (coordenadas locales: x derecha, y arriba, z sale de la pantalla)
const PH = { hw: 3.55, hh: 7.35, hz: .39, r: .95, re: .22, sw: 3.27, sh: 7.07, sr: .75 };   // sw/sh: semiancho/semialto de la pantalla
function sdRRect(x, y, bx, by, r) { const qx = Math.abs(x) - bx + r, qy = Math.abs(y) - by + r; return len(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; }
function sdTelefono(x, y, z) {
  const d2 = sdRRect(x, y, PH.hw, PH.hh, PH.r), wx = d2 + PH.re, wy = Math.abs(z) - PH.hz + PH.re;
  let d = Math.min(Math.max(wx, wy), 0) + len(Math.max(wx, 0), Math.max(wy, 0)) - PH.re;
  if (d > .6) return d - .2;
  // módulo de cámaras traseras (arriba a la izquierda vista desde detrás = x>0 en local)
  const cx = x - 1.55, cy = y - 5.55, bump = Math.max(sdRRect(cx, cy, 1.55, 1.55, .65), -(z + PH.hz) - .12) ;
  d = Math.min(d, Math.max(bump, (z + PH.hz) - .05));
  // botones laterales: volumen (izquierda) y encendido (derecha)
  d = Math.min(d, sdRB(x + PH.hw + .03, y - 3.4, z, .09, .55, .16, .07), sdRB(x + PH.hw + .03, y - 2.1, z, .09, .55, .16, .07), sdRB(x - PH.hw - .03, y - 2.6, z, .09, .95, .16, .07));
  return d;
}
function parteTelefono(x, y, z) {
  if (z < -PH.hz - .02) { const cx = x - 1.55, cy = y - 5.55; if (sdRRect(cx, cy, 1.55, 1.55, .65) < .02) { for (const [lx, ly] of [[.72, .72], [-.72, .72], [.72, -.72]]) { const r = len(cx - lx, cy - ly); if (r < .62) return r < .42 ? 'lente' : 'aro'; } return len(cx + .72, cy + .72) < .22 ? 'flash' : 'trasera'; } return 'trasera'; }
  if (z > PH.hz - .03) { if (sdRRect(x, y, PH.sw, PH.sh, PH.sr) < 0) return 'pantalla'; if (Math.abs(x) - PH.hw > -.05 || Math.abs(y) - PH.hh > -.05) return 'marco'; return 'bisel'; }
  if (z < -PH.hz + .03) return Math.abs(x) - PH.hw > -.08 || Math.abs(y) - PH.hh > -.08 ? 'marco' : 'trasera';
  return 'marco';
}

// ------------------------------------------------------------------ mano derecha (local del móvil)
// dedos: [nombre, y, MCP x, MCP z, longitudes de falanges, radios en articulaciones]
const DEDOS = [
  ['indice', 1.15, .95, -1.72, [4.1, 2.45, 2.05], [.9, .82, .74, .66]],
  ['corazon', -1.1, 1.25, -1.78, [4.5, 2.8, 2.2], [.92, .85, .76, .67]],
  ['anular', -3.3, 1.05, -1.74, [4.2, 2.6, 2.1], [.88, .8, .72, .63]],
  ['menique', -5.35, .55, -1.62, [3.4, 1.95, 1.85], [.76, .69, .62, .55]],
];
const Y = [0, 1, 0];
// coloca cada dedo con una búsqueda de ángulos: falange proximal sobre la trasera, media rodeando el canto, distal
// con la yema en el borde del marco (centro de la punta en x ≤ −3,9: nunca dentro del área de pantalla) y sin atravesar el móvil.
function colocarDedo(D) {
  const [, y, mx, mz, L, R] = D; let best = null, bp = 1e9;
  const dirA = a => [-Math.cos(a), 0, Math.sin(a)];
  for (let a1 = -.25; a1 <= .45; a1 += .035) for (let a2 = .6; a2 <= 1.75; a2 += .035) for (let a3 = 1.2; a3 <= 2.6; a3 += .04) {
    const J0 = [mx, y, mz], J1 = vadd(J0, vmul(dirA(a1), L[0])), J2 = vadd(J1, vmul(dirA(a2), L[1])), J3 = vadd(J2, vmul(dirA(a3), L[2]));
    let p = 0;
    const seg = (A, B, ra, rb, contacto) => { let mn = 1e9; for (let k = 0; k <= 6; k++) { const s = k / 6, P = vlerp(A, B, s), r = mix(ra, rb, s), d = sdTelefono(P[0], P[1], P[2]) - r; if (d < -.04) p += (-.04 - d) * 40; mn = Math.min(mn, d); } if (contacto) p += Math.abs(mn + .03) * 3; return mn; };
    seg(J0, J1, R[0], R[1], true); seg(J1, J2, R[1], R[2], false); seg(J2, J3, R[2], R[3], true);
    const tx = J3[0], tz = J3[1 + 1];
    p += Math.max(0, tx + 3.9) * 25 + Math.max(0, -4.35 - tx) * 4;          // punta fuera del área de pantalla, pegada al canto
    p += Math.max(0, tz - .95) * 6 + Math.max(0, .25 - tz) * 6;           // la yema a la altura del marco
    p += Math.abs(a2 - a1 - 1.0) * .3 + Math.abs(a3 - a2 - .75) * .3;     // flexión natural repartida
    if (p < bp) { bp = p; best = [J0, J1, J2, J3]; }
  }
  return best;
}
let MANO = null;
function construirMano() {
  const dedos = DEDOS.map(D => { const J = colocarDedo(D), segs = [];
    for (let i = 0; i < 3; i++) { const A = J[i], B = J[i + 1], dir = vnorm(vsub(B, A)), dors = vnorm(vcross(dir, Y)); segs.push({ A, B, ra: D[5][i], rb: D[5][i + 1], dir, dors, lat: vcross(dir, dors), L: len(...vsub(B, A)) }); }
    let c = [0, 0, 0]; J.forEach(p => c = vadd(c, p)); c = vmul(c, .25); let r = 0; J.forEach(p => r = Math.max(r, len(...vsub(p, c)))); return { nombre: D[0], J, segs, c, r: r + 1.3 }; });
  return { dedos };
}
// pulgar: CMC fijo en la eminencia tenar; MCP algo móvil; IP por cinemática inversa hacia la yema (sobre el cristal)
const PUL = { cmc: [4.55, -6.4, -1.05], mcp0: [5.05, -3.35, .95], L1: 3.15, L2: 2.45, r: [1.12, 1.02, .93, .84] };
function pulgar(tip) {                    // tip = centro de la punta (yema sobre el cristal)
  const mcp = vadd(PUL.mcp0, vmul(vsub(tip, [1.3, -1.5, 1.2]), .2)); let D = vsub(tip, mcp), d = len(...D); const dir = vmul(D, 1 / d);
  d = Math.min(d, PUL.L1 + PUL.L2 - .02); const a = (PUL.L1 * PUL.L1 - PUL.L2 * PUL.L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, PUL.L1 * PUL.L1 - a * a));
  const pole = vnorm([.55, -.1, 1]), perp = vnorm(vsub(pole, vmul(dir, vdot(pole, dir)))), ip = vadd(mcp, vadd(vmul(dir, a), vmul(perp, h))), tipR = vadd(mcp, vmul(dir, d));
  const J = [PUL.cmc, mcp, ip, tipR], segs = [];
  for (let i = 0; i < 3; i++) { const A = J[i], B = J[i + 1], dr = vnorm(vsub(B, A)); let dors = vnorm(vsub(perp, vmul(dr, vdot(perp, dr)))); segs.push({ A, B, ra: PUL.r[i], rb: PUL.r[i + 1], dir: dr, dors, lat: vcross(dr, dors), L: len(...vsub(B, A)) }); }
  return { J, segs };
}
// palma y antebrazo: elipsoides orientados (centro, ejes u/v/w, radios)
function ell(c, u, v, r) { u = vnorm(u); v = vnorm(vsub(v, vmul(u, vdot(u, v)))); return { c, u, v, w: vcross(u, v), r }; }
const PALMA = [
  ell([2.6, -2.4, -2.05], [0, 1, 0], [1, 0, .15], [3.9, 3.55, 1.25]),        // palma
  ell([4.15, -6.6, -1.85], [-.25, 1, 0], [1, .25, 0], [2.3, 2.15, 1.35]),     // talón / hipotenar
  ell([4.6, -4.9, -.85], [.25, 1, .35], [1, -.2, .3], [2.55, 1.6, 1.35]),     // tenar (base del pulgar)
  ell([1.2, -2.2, -1.75], [0, 1, 0], [1, 0, 0], [3.7, 1.25, 1.05]),          // fila de nudillos (MCP)
];
const MUNECA = [5.2, -9.7, -2.5];
function sdE(e, x, y, z) { const px = x - e.c[0], py = y - e.c[1], pz = z - e.c[2]; return sdEll(px * e.u[0] + py * e.u[1] + pz * e.u[2], px * e.v[0] + py * e.v[1] + pz * e.v[2], px * e.w[0] + py * e.w[1] + pz * e.w[2], e.r[0], e.r[1], e.r[2]); }

// distancia de un dedo (cadena de falanges): sección ovalada (más ancha que gruesa), almohadilla palmar, cintura,
// articulaciones marcadas con nudillo dorsal, punta aplanada y uña con cutícula. info: segmento, s, coordenadas locales.
function sdFalange(S, x, y, z, i, esPulgar, out) {
  const px = x - S.A[0], py = y - S.A[1], pz = z - S.A[2], s = px * S.dir[0] + py * S.dir[1] + pz * S.dir[2];
  const a = px * S.dors[0] + py * S.dors[1] + pz * S.dors[2], b = px * S.lat[0] + py * S.lat[1] + pz * S.lat[2];
  const sc = s < 0 ? 0 : s > S.L ? S.L : s, u = sc / S.L, e = s - sc, sw = Math.sin(Math.PI * u);
  let rw = mix(S.ra, S.rb, u) * (1 - .05 * sw);                          // semiancho con cintura
  const grosor = esPulgar ? .8 : .84;
  let rt = rw * grosor * (a < 0 ? 1 + .12 * sw : 1 - .03 * sw);           // almohadilla palmar / dorso plano
  if (i === 2 && e > 0) rt *= a < 0 ? .95 : .8;                           // punta: yema redondeada, dorso bajo la uña
  const na = a / rt, nb = b / rw, ns = e / (i === 2 ? rw * .95 : Math.min(rt, rw) * .9), q = Math.sqrt(na * na + nb * nb + ns * ns);
  let d = (q - 1) * Math.min(rt, rw) * .96;
  if (i === 2) { // uña: placa ligeramente elevada; surco de la cutícula
    const un = cl((u - (esPulgar ? .4 : .46)) * 12) * ss(.95 * rw, .55 * rw, Math.abs(b)) * cl(a / rt * 3 - 1.2);
    d -= .035 * un; d += .03 * Math.exp(-Math.pow((u - (esPulgar ? .4 : .46)) / .03, 2)) * cl(a / rt * 3 - 1.2) * ss(rw, .5 * rw, Math.abs(b));
  }
  if (out) { out.s = s; out.u = u + (e > 0 ? e / S.L : 0); out.a = a / rt; out.b = b / rw; out.e = e; }
  return d;
}
function sdCadena(segs, x, y, z, esPulgar, info) {
  let d = 1e9; const o = info ? {} : null;
  for (let i = 0; i < 3; i++) { const S = segs[i];
    const db = sdRC(x, y, z, S.A[0], S.A[1], S.A[2], S.B[0], S.B[1], S.B[2], S.ra + .3, S.rb + .3);
    const di = db > .35 && !info ? db : sdFalange(S, x, y, z, i, esPulgar, o);
    if (info && di < info.d) { info.d = di; info.seg = i; info.S = S; info.pul = esPulgar; Object.assign(info, o); }
    d = i === 0 ? di : smin(d, di, .16);
  }
  // nudillos: pequeño abultamiento dorsal en MCP y PIP (y en la IP del pulgar, muy suave)
  for (let i = 0; i < 2; i++) { if (esPulgar) break; const S = segs[i], rr = S.ra * .5, o2 = S.ra * .84 + (i === 0 ? .1 : .07) - rr;
    const cx = S.A[0] + S.dors[0] * o2, cy = S.A[1] + S.dors[1] * o2, cz = S.A[2] + S.dors[2] * o2;
    d = smin(d, len(x - cx, y - cy, z - cz) - rr, .22); }
  return d;
}

// ------------------------------------------------------------------ mundo, poses y planos
// el móvil está en el origen del mundo, inclinado hacia la cara (eje x local = mundo x); la persona mira hacia −z
const INCL = -38 * Math.PI / 180, ROLL = 7 * Math.PI / 180;
const RM = (() => { const ca = Math.cos(INCL), sa = Math.sin(INCL), cr = Math.cos(ROLL), sr = Math.sin(ROLL);
  // R = Rx(INCL)·Rz(ROLL): columnas = ejes locales en el mundo
  const ex = [cr, sr * ca, sr * sa], ey = [-sr, cr * ca, cr * sa], ez = [0, -sa, ca];
  return { ex, ey, ez }; })();
const aLocal = (x, y, z) => [x * RM.ex[0] + y * RM.ex[1] + z * RM.ex[2], x * RM.ey[0] + y * RM.ey[1] + z * RM.ey[2], x * RM.ez[0] + y * RM.ez[1] + z * RM.ez[2]];
const aMundo = (p) => [p[0] * RM.ex[0] + p[1] * RM.ey[0] + p[2] * RM.ez[0], p[0] * RM.ex[1] + p[1] * RM.ey[1] + p[2] * RM.ez[1], p[0] * RM.ex[2] + p[1] * RM.ey[2] + p[2] * RM.ez[2]];
const dirMundo = aMundo;
const CARA = aMundo([0.4, 3.2, 33]);                 // ojos de la persona, a ~33 cm de la pantalla
const CODO = [27, -34, 20], HOMBRO = [17, -4, 38];
// cuerpo sentado (mundo, cm), solo en los planos de habitación
const CUERPO = { torso: { c: [1, -22, 40], r: [18, 22, 11] }, cad: [[-9, -46, 40], [9, -46, 40]], rod: [[-9, -40, -2], [9, -40, -2]], pie: [[-9, -88, 4], [9, -88, 4]] };

// cronograma del feed (segundos del plan nominal; render.cjs reajusta a la voz en el montaje, no aquí)
const DESLIZ = (() => { const t = [], pasos = [[.25, 3.6, .4], [3.6, 10.2, [.6, .8, .5, .9, .7, .6, 1.0, .5, .8, .7, .9, .6]], [10.6, 14.2, [1.7, 1.6]], [14.4, 21.0, [.9, .8, 1.0, .85]], [21.0, 28.2, [.9, .8]],
    [28.2, 35.3, [.55, .5, .45, .42, .38, .36, .34, .32, .3, .3, .3, .3, .3, .3, .3, .3, .3, .3, .3, .3]], [35.3, 35.5, [9]]];
  for (const [a, b, p] of pasos) { let x = a, i = 0; while (x < b - .05) { t.push(x); x += Array.isArray(p) ? p[i++ % p.length] : p; } }
  return t; })();
const T_STOP = 35.85;                                  // el pulgar se detiene: último deslizamiento antes de esto
const DUR_DESL = .3;
const CLIPS_FEED = ['leon', 'volcan', 'cohete', 'cascada', 'ciudad', 'gato', 'surf', 'aurora', 'tren', 'fuegos', 'colibri', 'tormenta'];
const CLIP_FINAL = 'ballena';
function estadoFeed(t) {                              // posición del feed (en pantallas) y del pulgar
  let n = 0, f = 0, desde = -1, k = -1;
  for (let i = 0; i < DESLIZ.length; i++) { const a = DESLIZ[i]; if (t >= a + DUR_DESL) { n++; desde = a + DUR_DESL; k = i; } else if (t >= a) { f = ease((t - a) / DUR_DESL); k = i; desde = -2; break; } else break; }
  const enDesliz = desde === -2, ini = enDesliz ? DESLIZ[k] : -1;
  let fase; // 0..1 durante el deslizamiento; retorno después
  if (enDesliz) fase = { tipo: 'desliz', u: (t - ini) / DUR_DESL };
  else { const ant = k >= 0 ? DESLIZ[k] + DUR_DESL : -9, sig = DESLIZ[k + 1] ?? 1e9, hueco = sig - ant, dr = Math.min(.26, hueco * .8); fase = { tipo: 'vuelta', u: cl((t - ant) / dr), quieto: t > T_STOP }; }
  return { pos: n + f, n, fase };
}
// qué clip ocupa el hueco k del feed (el último, desde el stop, es la ballena)
const NFEED_STOP = (() => DESLIZ.filter(a => a < T_STOP).length)();
const clipDe = k => k >= NFEED_STOP ? CLIP_FINAL : CLIPS_FEED[((k % CLIPS_FEED.length) + CLIPS_FEED.length) % CLIPS_FEED.length];
const inicioDe = k => k <= 0 ? -1 : DESLIZ[k - 1];

// planos (tiempos del plan visual aprobado; cada toma se renderiza suelta con margen y el montaje la cuadra con la voz)
const TOMAS = [
  { id: 'golpe1', t0: 0, t1: 1.8, tipo: 'mano' }, { id: 'golpe2', t0: 1.8, t1: 3.6, tipo: 'mano' },
  { id: 'pago1a', t0: 3.6, t1: 5.8, tipo: 'mano' }, { id: 'pago1b', t0: 5.8, t1: 8.0, tipo: 'mano' }, { id: 'pago1c', t0: 8.0, t1: 10.2, tipo: 'mano' },
  { id: 'sofa', t0: 10.2, t1: 14.4, tipo: 'sala' },
  { id: 'minuto', t0: 14.4, t1: 17.0, tipo: 'mano' }, { id: 'reloj', t0: 17.0, t1: 21.0, tipo: 'sala' },
  { id: 'cenital', t0: 21.0, t1: 25.4, tipo: 'sala' }, { id: 'tira', t0: 25.4, t1: 28.2, tipo: 'sala' },
  { id: 'giro2a', t0: 28.2, t1: 31.8, tipo: 'mano' }, { id: 'giro2b', t0: 31.8, t1: 35.3, tipo: 'mano', cara: 1 },
  { id: 'stop', t0: 35.3, t1: 39.0, tipo: 'mano' }, { id: 'abrir', t0: 39.0, t1: 41.0, tipo: 'mano' },
  { id: 'envio1', t0: 43.6, t1: 45.9, tipo: 'mano' }, { id: 'envio2', t0: 45.9, t1: 48.6, tipo: 'mano' },
];
// tramo a pantalla completa en 2D (no CGI): 41–43,6 s, el clip final llena el encuadre (proyectos/.../clips/ballena_completa.mp4)
const MARGEN = 0.4;   // segundos extra por toma para cuadrar con la voz
const tomaDe = t => { const f = process.env.TOMA; if (f) return TOMAS.find(q => q.id === f); let q = TOMAS[0]; for (const x of TOMAS) if (t >= x.t0) q = x; return q; };

// cámara de cada toma en coordenadas LOCALES del móvil (u = 0..1 dentro de la toma, t = segundo)
function orbita(az, el, dist, tgt) { const ce = Math.cos(el); return { eye: [tgt[0] + dist * ce * Math.sin(az), tgt[1] + dist * Math.sin(el), tgt[2] + dist * ce * Math.cos(az)], target: tgt }; }
function camara(q, t) {
  const u = cl((t - q.t0) / (q.t1 - q.t0)), w = .25 * Math.sin(t * 1.7) + .15 * Math.sin(t * 2.9 + 1);   // pulso de mano
  let c, fov = 38, mundo = false;
  switch (q.id) {
    case 'golpe1': c = orbita(mix(-.62, -.2, u), mix(.22, .12, u), mix(21, 18, u), [.3, 1.4, .5]); fov = 40; break;
    case 'golpe2': c = orbita(mix(.5, .8, u), mix(-.12, -.04, u), mix(30, 28, u), [.8, 1.2, -.5]); fov = 42; break;
    case 'pago1a': c = orbita(mix(-.16, .06, u), mix(.14, .08, u), mix(15.5, 14, u), [.2, 1.3, .4]); fov = 44; break;
    case 'pago1b': c = orbita(mix(.34, .5, u), mix(.44, .36, u), mix(15, 16, u), [.3, .9, .4]); fov = 44; break;
    case 'pago1c': c = orbita(mix(-.62, -.42, u), mix(-.28, -.2, u), mix(16.5, 15, u), [.1, 1.8, .4]); fov = 44; break;
    case 'minuto': c = orbita(mix(.75, .45, u), mix(-.35, -.2, u), mix(27, 24, u), [.6, 1.4, 0]); fov = 42; break;
    case 'giro2a': c = orbita(mix(-.3, -.5, u), mix(.3, .4, u), mix(17, 15, u), [.3, 1.0, .4]); fov = 44; break;
    case 'giro2b': c = { eye: [mix(2.6, 1.4, u), mix(-1.2, -.2, u), mix(22, 18.5, u)], target: [0, 1.9, 0] }; fov = 42; break;
    case 'stop': c = orbita(mix(.22, .08, u), mix(.05, .12, u), mix(22, 19, ease(u)), [.6, 1.0, .3]); fov = 40; break;
    case 'abrir': { const k = ease(u); c = { eye: [mix(.4, 0, k), mix(-.5, 0, k), mix(19, 9.6, k)], target: [mix(.3, 0, k), mix(1.2, 0, k), 0] }; fov = mix(40, 47, k); break; }
    case 'envio1': c = orbita(mix(-.35, .05, u), mix(.2, .12, u), mix(30, 27, u), [.6, 1.6, 0]); fov = 42; break;
    case 'envio2': c = orbita(mix(-.12, .12, u), mix(.08, .18, u), mix(36, 31, u), [.6, 1.4, 0]); fov = 42; break;
    case 'sofa': { mundo = true; const k = ease(u); const e = vlerp([46, 16, -38], [150, 62, -150], k); c = { eye: e, target: vlerp([2, -4, 4], [4, -22, 22], k) }; fov = mix(36, 40, k); break; }
    case 'reloj': { mundo = true; c = { eye: [mix(3, 1, u), mix(13, 15, u), mix(21, 17, u)], target: [mix(-11, -13, u), mix(1, 3, u), -100] }; fov = 60; break; }
    case 'cenital': { mundo = true; const k = ease(u), e = aMundo([mix(1.5, 2.5, u), mix(-6, -9, k), mix(31, 26, k)]), tg = aMundo([0, mix(8, 22, k), 0]); c = { eye: e, target: tg, up: RM.ey }; fov = 50; break; }
    case 'tira': { mundo = true; const e = aMundo([mix(6.5, 4.5, u), mix(4, 16, u), mix(5.5, 4.2, u)]), tg = aMundo([mix(-1, 0, u), mix(60, 90, u), 0]); c = { eye: e, target: tg, up: RM.ez }; fov = 50; break; }
  }
  if (process.env.DBG) { const v = process.env.DBG.split(',').map(Number); c = orbita(v[0], v[1], v[2], [v[3], v[4], v[5]]); fov = v[6] || 40; mundo = false; }
  if (!mundo) { c = { eye: aMundo(c.eye), target: aMundo(c.target), up: c.up ? dirMundo(c.up) : null }; }
  const up = c.up || [0, 1, 0];
  c.eye = vadd(c.eye, vmul(up, w * .12));
  return { ...c, fov };
}

// ------------------------------------------------------------------ textura de pantalla (clips 2.5D, 270×585)
const TW = 270, TH = 585;
const cacheClip = new Map(), CACHE_RGB = new Map();
function leerRGB(f) { try { const b = fs.readFileSync(f); return b.length === TW * TH * 3 ? b : null; } catch { return null; } }
function cuadroClip(nombre, i) {
  const dir = process.env.CLIPS; if (!dir) return null;
  const base = path.join(dir, nombre); let n = cacheClip.get(nombre);
  if (n === undefined) { try { n = fs.readdirSync(base).filter(f => f.endsWith('.rgb')).length; } catch { n = 0; } cacheClip.set(nombre, n); }
  if (!n) return null; i = ((i % n) + n) % n; const f = path.join(base, String(i).padStart(4, '0') + '.rgb');
  let b = CACHE_RGB.get(f); if (b === undefined) { b = leerRGB(f); CACHE_RGB.set(f, b); if (CACHE_RGB.size > 80) CACHE_RGB.delete(CACHE_RGB.keys().next().value); } return b;
}
const PANT = process.env.PANTALLAS ? process.env.PANTALLAS.split(',').map(leerRGB) : null;
function proc(nombre, u, v, tl) {                    // respaldo si no hay clips: degradado de color propio de cada clip
  const k = h1(nombre.length * 7.3 + nombre.charCodeAt(0)), a = [.5 + .5 * Math.sin(k * 6.3), .5 + .5 * Math.sin(k * 6.3 + 2), .5 + .5 * Math.sin(k * 6.3 + 4)];
  const g = .35 + .65 * (1 - v) + .15 * Math.sin(u * 9 + tl * 5); return a.map(c => c * g * 200);
}
const LUT = new Float32Array(256); for (let i = 0; i < 256; i++) LUT[i] = srgb2lin(i);
// interfaz de app de vídeo corto (iconos a la derecha, nombre y barra de progreso): máscara horneada una vez
const UI = (() => { const m = new Float32Array(TW * TH);
  const disco = (cx, cy, r, a) => { for (let y = Math.max(0, cy - r - 2 | 0); y < Math.min(TH, cy + r + 2); y++) for (let x = Math.max(0, cx - r - 2 | 0); x < Math.min(TW, cx + r + 2); x++) { const d = len(x - cx, y - cy) - r; const k = cl(.5 - d) * a; const i = y * TW + x; m[i] = Math.max(m[i], k); } };
  const caja = (x0, y0, w, h, a) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) m[y * TW + x] = Math.max(m[y * TW + x], a); };
  for (const [y, r] of [[330, 13], [378, 11], [420, 11], [462, 11]]) disco(246, y, r, .82);
  disco(246, 516, 12, .55); caja(14, 512, 92, 9, .8); caja(14, 528, 150, 6, .55); caja(14, 539, 120, 6, .55);
  caja(0, 576, TW, 2, .35);
  for (let x = 96; x < 175; x++) for (let y = 18; y < 22; y++) m[y * TW + x] = Math.max(m[y * TW + x], .6);
  return m; })();
let TEX = null, TEXM = [0, 0, 0];
function componerPantalla(t, q) {
  const tex = TEX || (TEX = new Float32Array(TW * TH * 3));
  const F = estadoFeed(t), k = Math.floor(F.pos), f = F.pos - k, fps = 30;
  let gris = 0, brillo = 1, ui = 1;
  if (t > 28.2 && t < T_STOP + .05) { gris = ss(28.5, 33.0, t) * .92; brillo = mix(1, .5, ss(28.5, 33.5, t)); }
  if (t >= T_STOP + .05) { gris = .92 * (1 - ss(36.4, 41, t)); brillo = mix(.5, 1.05, ss(36.1, 40.5, t)); }
  if (t >= 39) ui = 1 - ss(39.1, 40.6, t);
  if (q && (q.id === 'cenital' || q.id === 'tira')) ui = 0;
  const cuadros = [0, 1].map(j => { const kk = k + j, nom = clipDe(kk), t0 = inicioDe(kk), fi = Math.max(0, Math.floor((t - t0) * fps)); return { nom, buf: PANT ? PANT[kk % PANT.length] : cuadroClip(nom, nom === CLIP_FINAL ? Math.max(0, Math.floor((t - T_STOP + .3) * fps)) : fi), tl: t - t0 }; });
  const off = f * TH; let sr = 0, sg = 0, sb = 0;
  for (let y = 0; y < TH; y++) { const yy = y + off, j = yy >= TH ? 1 : 0, ys = yy - j * TH | 0, C = cuadros[j];
    for (let x = 0; x < TW; x++) { let r, g, b; const i = (y * TW + x) * 3;
      if (C.buf) { const o = (ys * TW + x) * 3; r = LUT[C.buf[o]]; g = LUT[C.buf[o + 1]]; b = LUT[C.buf[o + 2]]; }
      else { const p = proc(C.nom, x / TW, ys / TH, C.tl); r = LUT[p[0] | 0]; g = LUT[p[1] | 0]; b = LUT[p[2] | 0]; }
      if (gris) { const l = .2126 * r + .7152 * g + .0722 * b; r = mix(r, l, gris); g = mix(g, l, gris); b = mix(b, l, gris); }
      const a = UI[y * TW + x] * ui; if (a) { r = mix(r, .9, a); g = mix(g, .9, a); b = mix(b, .9, a); }
      r *= brillo; g *= brillo; b *= brillo; tex[i] = r; tex[i + 1] = g; tex[i + 2] = b; sr += r; sg += g; sb += b; } }
  const n = TW * TH; TEXM = [sr / n, sg / n, sb / n];
}
function muestraPantalla(x, y) {                     // x,y locales del móvil → color lineal (bilineal)
  const u = (x + PH.sw) / (2 * PH.sw) * (TW - 1), v = (PH.sh - y) / (2 * PH.sh) * (TH - 1);
  const x0 = cl(Math.floor(u), 0, TW - 2), y0 = cl(Math.floor(v), 0, TH - 2), fx = cl(u - x0), fy = cl(v - y0), T = TEX, out = [0, 0, 0];
  for (let c = 0; c < 3; c++) { const a = T[(y0 * TW + x0) * 3 + c], b = T[(y0 * TW + x0 + 1) * 3 + c], d = T[((y0 + 1) * TW + x0) * 3 + c], e = T[((y0 + 1) * TW + x0 + 1) * 3 + c]; out[c] = mix(mix(a, b, fx), mix(d, e, fx), fy); }
  return out;
}

// ------------------------------------------------------------------ estado por fotograma
let S = null, REFL = false;
const S_TIRA = (q, F, t) => (q.id === 'cenital' || q.id === 'tira') ? { pos: F.pos, boton: 1 - ss(24.1, 24.7, t) } : null;
function prepara(t) {
  if (!MANO) MANO = construirMano();
  const q = tomaDe(t);
  componerPantalla(t, q);
  // pulgar: la yema recorre el cristal de abajo arriba al deslizar y vuelve casi rozándolo
  const F = estadoFeed(t), A = [1.75, -3.55], B = [.75, .55], zc = PH.hz + PUL.r[3] * .93;
  let p, lift = 0;
  if (F.fase.tipo === 'desliz') { const k = ease(F.fase.u); p = [mix(A[0], B[0], k), mix(A[1], B[1], k)]; }
  else { const k = F.fase.quieto ? 1 : ease(F.fase.u); p = [mix(B[0], A[0], k), mix(B[1], A[1], k)]; lift = F.fase.quieto ? 0 : .45 * Math.sin(Math.PI * cl(F.fase.u)); }
  if (t > T_STOP) { p = [mix(A[0], 1.35, ss(T_STOP, T_STOP + .4, t)), mix(A[1], -2.2, ss(T_STOP, T_STOP + .4, t))]; lift = 0; }
  let tip = [p[0], p[1], zc + lift];
  const fuera = ss(38.0, 39.0, t);   // al abrirse el vídeo, el pulgar se retira y descansa sobre el marco derecho
  if (fuera > 0) tip = vlerp(tip, [3.75, -4.6, PH.hz + PUL.r[3] * .55], fuera);
  const pul = pulgar(tip);
  const cam = camara(q, t);
  // luces (mundo): principal cálida suave arriba-izquierda, contraluz azul, pantalla (media del clip) y luna por la ventana
  const sala = q.tipo === 'sala';
  const pantC = aMundo([0, 0, PH.hz + 1.2]), pantN = RM.ez, I = sala ? 1.0 : 1.0;
  S = { t, q, sala, pul, tip, cam, pantC, pantN, luzP: TEXM.map(v => v * 1.9 * I), conCara: !!q.cara, reloj: q.id === 'reloj', cenital: q.id === 'cenital' || q.id === 'tira',
    // la tira del feed del plano cenital: avance y botón que se desvanece
    tira: S_TIRA(q, F, t) };
  return { t, eye: cam.eye, target: cam.target, up: cam.up, fov: cam.fov, far: sala ? 900 : 400, pasos: 220 };
}

// ------------------------------------------------------------------ geometría completa (mundo)
function sdMano(lx, ly, lz, info) {
  let d = 1e9;
  // palma y antebrazo (el antebrazo va de la muñeca local al codo del mundo)
  const dP = len(lx - 3.4, ly + 5.2, lz + 1.6) - 7.4;
  if (dP < 1 || info) { let dp = sdE(PALMA[0], lx, ly, lz); for (let i = 1; i < 4; i++) dp = smin(dp, sdE(PALMA[i], lx, ly, lz), i === 3 ? .9 : 1.4);
    dp = smin(dp, sdRC(lx, ly, lz, 4.2, -7.2, -1.9, MUNECA[0], MUNECA[1], MUNECA[2], 2.35, 2.45), 1.2);
    if (info && dp < info.dPal) info.dPal = dp; d = dp; } else d = dP;
  for (const D of MANO.dedos) { const db = len(lx - D.c[0], ly - D.c[1], lz - D.c[2]) - D.r; if (db > d + .3 && !info) continue; d = smin(d, sdCadena(D.segs, lx, ly, lz, false, info), .45); }
  const P = S.pul.segs; const dbp = sdRC(lx, ly, lz, P[0].A[0], P[0].A[1], P[0].A[2], P[2].B[0], P[2].B[1], P[2].B[2], 2.2, 2.2);
  if (dbp < d + .3 || info) d = smin(d, sdCadena(P, lx, ly, lz, true, info), .9);
  return d;
}
const ANTEB = () => { const w = aMundo(MUNECA); return { w, c: CODO }; };
let AB = null;
function sdBrazo(x, y, z, info) {   // antebrazo con manga de punto (mundo) y, en la sala, brazo y cuerpo
  if (!AB) AB = ANTEB();
  const w = AB.w; let piel = sdRC(x, y, z, w[0], w[1], w[2], CODO[0], CODO[1], CODO[2], 2.35, 3.4);
  const mx = mix(w[0], CODO[0], .07), my = mix(w[1], CODO[1], .07), mz = mix(w[2], CODO[2], .07);
  let manga = sdRC(x, y, z, mx, my, mz, CODO[0], CODO[1], CODO[2], 3.0, 4.6);
  manga += .05 * Math.sin(Math.atan2(y - my, x - mx) * 18) * 0 + .03 * (vn(x * 1.4, y * 1.4, z * 1.4) - .5);
  if (S.sala) manga = Math.min(manga, sdRC(x, y, z, CODO[0], CODO[1], CODO[2], HOMBRO[0], HOMBRO[1], HOMBRO[2], 4.4, 5.6));
  if (info) { info.dPiel = piel; info.dManga = manga; }
  return Math.min(piel, manga);
}
function sdCuerpo(x, y, z, info) {   // persona sentada (solo sala): torso con jersey, cabeza, piernas con vaqueros
  if (!info) { const b = len(x - 0, y + 35, z - 22) - 66; if (b > 2) return b; }
  const T = CUERPO.torso; let d = sdEll(x - T.c[0], y - T.c[1], z - T.c[2], T.r[0], T.r[1], T.r[2]);
  d = smin(d, sdEll(x - 1, y + 2, z - 38, 21, 7, 10), 6);                                   // hombros
  d = smin(d, sdRC(x, y, z, -17, -4, 38, -14, -30, 18, 5.4, 4.6), 3);                       // brazo izquierdo hacia el regazo
  d = smin(d, sdRC(x, y, z, 1, 4, 37, CARA[0], CARA[1] - 9, CARA[2] + 8, 5.5, 5), 2);        // cuello
  let pier = 1e9; for (let i = 0; i < 2; i++) { pier = Math.min(pier, sdRC(x, y, z, ...CUERPO.cad[i], ...CUERPO.rod[i], 8.2, 6.6), sdRC(x, y, z, ...CUERPO.rod[i], ...CUERPO.pie[i], 6.2, 4.6)); }
  const cab = sdCabeza(x, y, z);
  if (info) { info.dTorso = d; info.dPier = pier; info.dCab = cab; }
  return Math.min(smin(d, pier, 3), cab);
}
// cabeza del kit (metros, x delante) colocada mirando a la pantalla; párpado superior caído (aburrimiento)
const CAB = (() => { const f = vnorm(vsub([0, 0, 0], CARA)), r = vnorm(vcross(f, [0, 1, 0])), u = vcross(r, f); return { f, u, r, o: vsub(CARA, vmul(f, -0)) }; })();
const CABESC = 100;   // m → cm
function cabezaLocal(x, y, z) { const px = x - CARA[0], py = y - CARA[1], pz = z - CARA[2]; return [(px * CAB.f[0] + py * CAB.f[1] + pz * CAB.f[2]) / CABESC + .074, (px * CAB.u[0] + py * CAB.u[1] + pz * CAB.u[2]) / CABESC - .003, (px * CAB.r[0] + py * CAB.r[1] + pz * CAB.r[2]) / CABESC]; }
function sdCabeza(x, y, z, tag) {
  const b = len(x - CARA[0] + CAB.f[0] * 7, y - CARA[1] + 1, z - CARA[2] + CAB.f[2] * 7) - 16; if (b > 1 && !tag) return b;
  const [hx, hy, hz] = cabezaLocal(x, y, z); let d = CB.cabezaSDF(hx, hy, hz);
  // párpado caído: casquete que tapa la mitad superior del ojo
  const O = CB.OJO, ex = hx - O.x, ey = hy - O.y, ez = Math.abs(hz) - O.z, re = len(ex, ey, ez), cas = Math.max(Math.abs(re - .0129) - .0016, -(ey - .0006), -ex + .002);
  d = smin(d, cas, .002);
  // pelo: casquete con mechas
  const ph = sdEll(hx + .018, hy - .028, hz, .104, .1, .084) - .006 * vn(hx * 260, hy * 80, hz * 260);
  const pelo = Math.max(ph, -(hy - .012 + (hx - .03) * .9), -(hx + .1) * 0 - 1);
  d = Math.min(d, pelo);
  if (tag) return { d: d * CABESC, pelo: pelo <= d + .0005, hx, hy, hz };
  return d * CABESC;
}
// sala: sofá, pared, reloj, ventana (mundo, cm). Suelo en y = −95.
function sdSala(x, y, z, info) {
  let d = y + 95, m = 'suelo';
  const c = (dd, mm) => { if (dd < d) { d = dd; m = mm; } };
  c(-z + 75 + 0, 'pared');                               // pared detrás del sofá
  c(z + 170, 'pared');                                    // pared de enfrente (reloj)
  // sofá: asiento, respaldo, brazos, cojines
  const sf = sdRB(x - 0, y + 60, z - 45, 95, 14, 30, 6); let so = sf;
  so = Math.min(so, sdRB(x, y + 30, z - 70, 95, 32, 9, 7));
  so = Math.min(so, sdRB(x - 98, y + 46, z - 42, 10, 30, 32, 7), sdRB(x + 98, y + 46, z - 42, 10, 30, 32, 7));
  if (so < 2) so -= .25 * (vn(x * .3, y * .3, z * .3) - .5);
  c(so, 'sofa');
  let cj = sdRB(x - 55, y + 12, z - 60, 22, 18, 7, 6); if (cj < 2) cj -= .6 * vn(x * .2, y * .2, z * .2); c(cj, 'cojin');
  cj = sdRB(x + 62, y + 14, z - 58, 20, 17, 7, 6); if (cj < 2) cj -= .6 * vn(x * .2 + 3, y * .2, z * .2); c(cj, 'cojin2');
  // reloj de pared (en la pared de enfrente, a la altura de los ojos)
  const RS = 1.35, rx = (x + 10) / RS, ry = (y - 30) / RS, rz = z + 170; const rr = len(rx, ry);
  if (S.reloj && rr < 24) { const caja = Math.max((rr - 16) * RS, Math.abs(rz - 2.2) - 2.2), aro = Math.max((Math.abs(rr - 15.3) - .9) * RS, Math.abs(rz - 2.8) - 2.8); c(Math.min(caja, aro), aro < caja ? 'relojaro' : 'reloj'); }
  if (info) info.m = m;
  return d;
}
function escena(x, y, z, info) {
  let d, m;
  const bMano = len(x - 2, y + 4, z + 1) - 15;
  if (bMano > 2 && !info) { d = bMano; m = 'tel'; }
  else { const [lx, ly, lz] = aLocal(x, y, z); d = sdTelefono(lx, ly, lz); m = 'tel'; const dm = sdMano(lx, ly, lz, null); if (dm < d) { d = dm; m = 'mano'; }
    if (S.tira) { const dt = sdTira(lx, ly, lz); if (dt < d) { d = dt; m = 'tira'; } } }
  if (S.tira && bMano > 2) { const [lx, ly, lz] = aLocal(x, y, z); const dt = sdTira(lx, ly, lz); if (dt < d) { d = dt; m = 'tira'; } }
  const db = sdBrazo(x, y, z); if (db < d) { d = db; m = 'brazo'; }
  if (S.sala) { if (!S.cenital) { const dc = sdCuerpo(x, y, z); if (dc < d) { d = dc; m = 'cuerpo'; } } const ds = sdSala(x, y, z); if (ds < d) { d = ds; m = 'sala'; }
  }
  else if (S.conCara && REFL) { const dc = sdCabeza(x, y, z); if (dc < d) { d = dc; m = 'cara'; } }
  if (info) info.m = m;
  return d;
}
// tira del scroll (cenital): paneles de vídeo que salen del borde superior del móvil y siguen sin fin
const PANEL = 15.2, HUECO = .8;
function sdTira(lx, ly, lz) {
  if (ly < PH.hh) return 1e9;
  const yy = ly - PH.hh - .6, k = Math.floor(yy / (PANEL + HUECO)), yl = yy - k * (PANEL + HUECO) - PANEL / 2;
  return sdRB(lx, yl, lz - PH.hz + .05, PH.sw, PANEL / 2, .06, .5);
}

// ------------------------------------------------------------------ materiales y luz
const mapa = (x, y, z) => escena(x, y, z, null);
const KEY = vnorm([-.55, .75, .38]), KEYC = [1.25, 1.0, .78], RIM = vnorm([.6, .25, -.75]), RIMC = [.22, .34, .6];
const BOKR = .6;
const LUNA = vnorm([-.8, .35, .2]), LUNAC = [.05, .065, .11];
function bokeh(dx, dy, dz) {   // fondo: cuarto oscuro con luces desenfocadas (bokeh) de la calle y la casa
  let c = [.006 + .01 * cl(dy + .3), .007 + .011 * cl(dy + .3), .012 + .02 * cl(dy + .3)];
  const L = [[.25, .15, -.95, [.4, .6, 1], .06], [.5, .45, -.75, [1, .5, .35], .045], [-.75, -.05, -.65, [.5, .7, 1], .055], [.7, -.1, -.7, [1, .8, .55], .05], [.05, .6, -.8, [.9, .55, .9], .04], [-.2, -.25, -.95, [1, .7, .4], .05]];
  for (const [bx, by, bz, col, r0] of L) { const r = r0 * BOKR; const l = len(bx, by, bz), cx = bx / l, cy = by / l, cz = bz / l, d = len(dx - cx, dy - cy, dz - cz); if (d < r * 1.3) { const k = ss(r, r * .55, d) * (.7 + .3 * ss(r * .4, r * .95, d)); for (let i = 0; i < 3; i++) c[i] += col[i] * k * .22; } }
  return c;
}
function cielo(dx, dy, dz) { return bokeh(dx, dy, dz); }
function sombra(x, y, z, lx, ly, lz, k, maxT) { let res = 1, t = .06; for (let i = 0; i < 26; i++) { const h = mapa(x + lx * t, y + ly * t, z + lz * t); res = Math.min(res, k * h / t); t += cl(h, .08, 4); if (res < .003 || t > maxT) break; } return cl(res); }
function oclusion(x, y, z, nx, ny, nz, esc = 1) { let o = 0, w = 1; for (let i = 1; i <= 4; i++) { const h = (.12 + .32 * i) * esc, d = mapa(x + nx * h, y + ny * h, z + nz * h); o += (h - d) * w / esc; w *= .62; } return cl(1 - 1.1 * o, .2, 1); }
function marchar(ox, oy, oz, dx, dy, dz, max = 300, pasos = 48) { let t = .03; for (let i = 0; i < pasos; i++) { const d = mapa(ox + dx * t, oy + dy * t, oz + dz * t); if (d < .0015 * t + .002) return t; t += d * .9; if (t > max) break; } return -1; }
function normal(x, y, z, e = .006) { const a = mapa(x + e, y - e, z - e), b = mapa(x - e, y - e, z + e), c = mapa(x - e, y + e, z - e), d = mapa(x + e, y + e, z + e), nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d, l = len(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l]; }

function material(x, y, z, n) {
  const info = { m: null }; escena(x, y, z, info); const m = info.m;
  const [lx, ly, lz] = aLocal(x, y, z);
  if (m === 'tel') { const p = parteTelefono(lx, ly, lz);
    if (p === 'pantalla') return { tipo: 'cristal', alb: [.004, .004, .005], emit: muestraPantalla(lx, ly).map(v => v * 1.9), spec: 1.4, rough: 900, F0: .045, refl: 1 };
    if (p === 'bisel') return { tipo: 'cristal', alb: [.003, .003, .004], spec: 1.4, rough: 900, F0: .045, refl: 1 };
    if (p === 'marco') { const g = .9 + .1 * vn(lx * 2, ly * 40, lz * 2); return { tipo: 'metal', alb: [.42 * g, .41 * g, .4 * g], spec: 1, rough: 160, F0: .55, refl: 1, metal: [.62, .6, .58] }; }
    if (p === 'trasera') return { tipo: 'mate', alb: [.035, .04, .05], spec: .35, rough: 30, F0: .04, refl: .25 };
    if (p === 'lente') return { tipo: 'cristal', alb: [.002, .002, .004], spec: 2, rough: 1200, F0: .06, refl: 1 };
    if (p === 'aro' || p === 'flash') return { tipo: 'metal', alb: [.3, .3, .3], spec: 1, rough: 200, F0: .5, refl: 1, metal: [.55, .55, .55], emit: p === 'flash' ? [.05, .045, .03] : null };
    return { tipo: 'metal', alb: [.4, .4, .4], spec: 1, rough: 150, F0: .5, refl: 1, metal: [.6, .6, .6] }; }
  if (m === 'mano') return piel(lx, ly, lz, n);
  if (m === 'brazo') { const inf = {}; sdBrazo(x, y, z, inf); if (inf.dPiel < inf.dManga) return piel(lx, ly, lz, n, true);
    const k = .75 + .25 * Math.abs(Math.sin(x * 2.3 + y * 1.1) * Math.sin(z * 2.3 - y * 1.6)), f = .85 + .3 * vn(x * 5, y * 5, z * 5); return { tipo: 'tela', alb: [.05 * k * f, .055 * k * f, .07 * k * f], spec: .04, rough: 6 }; }
  if (m === 'cara') { const h = sdCabeza(x, y, z, true); if (h.pelo) return { tipo: 'tela', alb: [.03, .022, .016], spec: .3, rough: 40 }; const c = CB.cabezaColor(h.hx, h.hy, h.hz, CB.cabezaSDF(h.hx, h.hy, h.hz, true)[1], vn); return { tipo: 'piel', alb: c.map(v => Math.pow(cl(v), 2.2) * .9), spec: .25, rough: 30, sss: 1 }; }
  if (m === 'cuerpo') { const inf = {}; sdCuerpo(x, y, z, inf);
    if (inf.dCab <= Math.min(inf.dTorso, inf.dPier) + .01) { const h = sdCabeza(x, y, z, true); if (h.pelo) return { tipo: 'tela', alb: [.03, .022, .016], spec: .3, rough: 40 }; const c = CB.cabezaColor(h.hx, h.hy, h.hz, CB.cabezaSDF(h.hx, h.hy, h.hz, true)[1], vn); return { tipo: 'piel', alb: c.map(v => Math.pow(cl(v), 2.2) * .9), spec: .25, rough: 30, sss: 1 }; }
    if (inf.dPier < inf.dTorso) { const k = .8 + .2 * Math.sin((x + y) * 9) * Math.sin((x - y) * 9); return { tipo: 'tela', alb: [.03 * k, .045 * k, .085 * k], spec: .05, rough: 8 }; }
    const k = .78 + .22 * Math.abs(Math.sin(x * 2.3 + y * 1.1) * Math.sin(z * 2.3 - y * 1.6)); return { tipo: 'tela', alb: [.05 * k, .055 * k, .07 * k], spec: .04, rough: 6 }; }
  if (m === 'tira') { const yy = ly - PH.hh - .6, k = Math.floor(yy / (PANEL + HUECO)), yl = (yy - k * (PANEL + HUECO)) / PANEL;
    // panel k = vídeos ya vistos (k=0 el más reciente); el segundo hueco era el botón «Siguiente página»
    let bot = null; if (k === 0 && S.tira.boton > .005) bot = boton(lx, yl);
    const kk = Math.floor(S.tira.pos) - 1 - k; const nom = clipDe(kk); const buf = cuadroClip(nom, 12);
    const u = (lx + PH.sw) / (2 * PH.sw), v = cl(1 - yl); let c;
    if (buf) { const o = ((cl(v * (TH - 1), 0, TH - 1) | 0) * TW + (cl(u * (TW - 1), 0, TW - 1) | 0)) * 3; c = [LUT[buf[o]], LUT[buf[o + 1]], LUT[buf[o + 2]]]; } else c = proc(nom, u, v, 0).map(q => LUT[q | 0]);
    if (bot) c = c.map((q, i) => mix(q * .55, bot[i] / 1.6, S.tira.boton));
    const fade = .55 * Math.exp(-k * .05);
    return { tipo: 'cristal', alb: [.003, .003, .004], emit: c.map(q => q * 1.6 * fade), spec: 1, rough: 600, F0: .04, refl: .4 }; }
  if (m === 'sala') { const inf = {}; sdSala(x, y, z, inf); const s = inf.m;
    if (s === 'sofa') { const f = .85 + .3 * vn(x * 3, y * 3, z * 3); return { tipo: 'tela', alb: [.09 * f, .1 * f, .12 * f], spec: .05, rough: 6, velo: 1 }; }
    if (s === 'cojin') return { tipo: 'tela', alb: [.2, .09, .05], spec: .05, rough: 6, velo: 1 };
    if (s === 'cojin2') return { tipo: 'tela', alb: [.12, .14, .11], spec: .05, rough: 6, velo: 1 };
    if (s === 'pared') { if (z > 70 && x > -75 && x < 15 && y > -8 && y < 62) return ventana(x, y); return { tipo: 'mate', alb: [.2, .19, .18], spec: .02, rough: 4 }; }
    if (s === 'suelo') { const g = .8 + .4 * vn(x * .05, 0, z * .4) + .1 * vn(x * 2, 0, z * .1); return { tipo: 'mate', alb: [.12 * g, .08 * g, .05 * g], spec: .3, rough: 40, F0: .04, refl: .2 }; }
    if (s === 'relojaro') return { tipo: 'metal', alb: [.25, .24, .22], spec: 1, rough: 120, F0: .5, refl: .6, metal: [.55, .5, .42] };
    if (s === 'reloj') return { tipo: 'mate', alb: esferaReloj((x + 10) / 1.35, (y - 30) / 1.35, z), spec: .6, rough: 300, F0: .04, refl: .3 }; }
  return { tipo: 'mate', alb: [.3, .3, .3], spec: 0, rough: 4 };
}
// texto del botón «Siguiente página» (rasterizado a mano con una fuente de 5×7, sin ficheros)
const FUENTE = { S: '01111100001000001110000010000111110', i: '00100000000110000100001000010001110', g: '00000011110100010111100001011110000', u: '00000000001000110001100011001101101', e: '00000011101000111111100000111000000', n: '00000101101100110001100011000110001', t: '01000111000100001000010010001100000', p: '00000111101000111110100001000010000', a: '00000011100000101111100010111100000', 'á': '00010001000111000001011111000101111', ' ': '00000000000000000000000000000000000' };
function boton(lx, yl) {
  const fondo = [.02, .02, .025]; const by = (yl - .5) * PANEL; const dB = sdRRect(lx, by, PH.sw - .35, 1.0, .9);
  if (dB > 0) return fondo;
  const txt = 'Siguiente página', cw = .345, x0 = -txt.length * cw / 2, ci = Math.floor((lx - x0) / cw), cx = (lx - x0) / cw - ci, cy = (by + .26) / .52;
  let on = 0; if (ci >= 0 && ci < txt.length && cy >= 0 && cy < 1) { const g = FUENTE[txt[ci]] || FUENTE[' '], px = Math.floor(cx * 6), py = Math.floor((1 - cy) * 7); if (px < 5 && g[py * 5 + px] === '1') on = 1; }
  return on ? [.02, .02, .03] : [.55, .62, .95];
}
function ventana(x, y) {   // ventana con la ciudad de noche: cielo azul oscuro, edificios y ventanas encendidas; marco
  if (x < -73 || x > 13 || y < -6 || y > 60 || Math.abs(x + 30) < 1.2 || Math.abs(y - 27) < 1.2) return { tipo: 'mate', alb: [.12, .11, .1], spec: .1, rough: 8 };
  const u = (x + 73) / 86, v = (y + 6) / 66; let c = [.012 + .02 * v, .018 + .025 * v, .05 + .05 * v];
  const col = Math.floor(u * 9), hb = .25 + .5 * h1(col * 3.1); if (v < hb) { c = [.006, .007, .012]; const wx = fr(u * 9 * 4), wy = fr(v * 26); if (wx > .3 && wx < .7 && wy > .35 && wy < .75 && h1(Math.floor(u * 36) * 7.7 + Math.floor(v * 26) * 3.3) > .62) c = [.5, .32, .12].map(q => q * (.5 + h1(Math.floor(u * 36) + Math.floor(v * 26) * 9))); }
  return { tipo: 'mate', alb: [0, 0, 0], emit: c.map(q => q * 1.5), spec: 0, rough: 4 };
}
function esferaReloj(rx, ry, z) {   // esfera blanca, marcas y manecillas: el minutero da una vuelta entera (1 min → 1 h)
  const r = len(rx, ry); if (r > 14.6) return [.06, .06, .06];
  let c = [.78, .76, .7];
  const ang = Math.atan2(rx, ry), a12 = ((ang / (Math.PI * 2)) * 60 + 60) % 60, m = a12 - Math.round(a12);
  if (r > 12.4 && r < 13.8 && Math.abs(m) * r * Math.PI * 2 / 60 < (Math.round(a12) % 5 === 0 ? .45 : .16)) c = [.03, .03, .03];
  const u = cl((S.t - 17.4) / 3.2), minAng = (1 + 59 * ease(u)) / 60 * Math.PI * 2 + (u >= 1 ? 0 : 0), horAng = (11 + (1 + 59 * ease(u)) / 60) / 12 * Math.PI * 2;
  const mano = (a, L, w) => { const dx = Math.sin(a), dy = Math.cos(a), s = rx * dx + ry * dy, q = Math.abs(rx * dy - ry * dx); return s > -1.5 && s < L && q < w * (1 - .4 * s / L); };
  if (mano(horAng, 7.8, .5) || mano(minAng, 11.6, .32)) c = [.02, .02, .02];
  if (r < .55) c = [.55, .1, .05];
  return c;
}
// piel de la mano con detalle: poros, arrugas dorsales en los nudillos, pliegues palmares, uñas, rubor en nudillos y yemas
function piel(lx, ly, lz, n, brazo) {
  let alb = [.56, .33, .24];
  const g = .9 + .2 * fbm(lx * 1.2, ly * 1.2, lz * 1.2, 3); alb = alb.map(v => v * g);
  let nn = n;
  if (!brazo) { const info = { d: 1e9, dPal: 1e9 }; sdMano(lx, ly, lz, info);
    if (info.S && info.d < .12 && info.d < info.dPal + .2) { const S2 = info.S, jd = Math.min(Math.abs(info.s), Math.abs(info.s - S2.L)), dorsal = cl(info.a), palm = cl(-info.a), cen = ss(.75, .2, Math.abs(info.b));
      const u0 = info.pul ? .4 : .46;
      if (info.seg === 2 && info.u > u0 + .02 && info.a > .3 && Math.abs(info.b) < .85) {   // uña: lúnula, lecho rosado y borde libre
        const lun = ss(u0 + .1, u0 + .04, info.u) * ss(.55, .2, Math.abs(info.b)), borde = ss(.985, 1.04, info.u + info.e / S2.L * .6);
        let c = [.64, .4, .37]; c = c.map((v, k) => mix(v, [.82, .74, .7][k], lun * .7)); c = c.map((v, k) => mix(v, [.86, .82, .74][k], borde));
        return { tipo: 'una', alb: c, spec: 1.1, rough: 220, F0: .04, refl: .45, n };
      }
      // arrugas dorsales sobre cada articulación (líneas cortas transversales) y pliegue palmar
      const ondas = Math.exp(-Math.pow(jd / .3, 2)) * dorsal * cen, fase = info.s * 2 * Math.PI / .11 + 2.5 * vn(lx * 4, ly * 4, lz * 4);
      if (ondas > .02) { const k = Math.sin(fase) * ondas * .28; nn = vnorm(vadd(n, vmul(S2.dir, k))); alb = alb.map(v => v * (1 - .1 * ondas * (.5 + .5 * Math.cos(fase)))); }
      const pl = Math.exp(-Math.pow(jd / .08, 2)) * palm; if (pl > .02) alb = alb.map(v => v * (1 - .35 * pl));
      const w = Math.exp(-Math.pow(jd / .45, 2)) * dorsal; alb = [alb[0] * (1 + .1 * w), alb[1] * (1 - .05 * w), alb[2] * (1 - .05 * w)];
      if (info.seg === 2) { const yema = ss(.4, .95, info.u) * palm; alb = [alb[0] * (1 + .14 * yema), alb[1] * (1 - .03 * yema), alb[2]]; }
    }
  }
  // poros (normal con ruido fino)
  const e = 11, p0 = vn(lx * e, ly * e, lz * e), px = vn(lx * e + .3, ly * e, lz * e) - p0, py = vn(lx * e, ly * e + .3, lz * e) - p0, pz = vn(lx * e, ly * e, lz * e + .3) - p0;
  nn = vnorm(vsub(nn, vmul(dirMundo([px, py, pz]), .12)));
  return { tipo: 'piel', alb, spec: .28, rough: 28, sss: 1, n: nn };
}

function luces() {   // lista de luces del plano
  if (S.sala) { const L = [{ p: S.pantC, col: S.luzP.map(v => v * 2600), n: S.pantN, area: 1 }, { dir: LUNA, col: LUNAC.map(v => v * 3) }]; return L; }
  return [{ dir: KEY, col: KEYC, sombra: 1 }, { dir: RIM, col: RIMC }, { p: S.pantC, col: S.luzP.map(v => v * 120), n: S.pantN, area: 1 }];
}
function iluminar(x, y, z, n, v, mat, prof) {
  const [nx, ny, nz] = mat.n || n; let c = [0, 0, 0];
  const barato = mat.tipo === 'cristal';
  const ao = prof && !barato ? oclusion(x, y, z, nx, ny, nz, S.sala ? 3 : 1) : 1;
  const amb = S.sala ? [.004, .005, .009] : [.012, .014, .022]; for (let i = 0; i < 3; i++) c[i] = mat.alb[i] * amb[i] * (.6 + .4 * ny) * ao;
  for (const L of luces()) { let lx, ly, lz, at = 1;
    if (L.dir) [lx, ly, lz] = L.dir; else { lx = L.p[0] - x; ly = L.p[1] - y; lz = L.p[2] - z; const d2 = lx * lx + ly * ly + lz * lz, dd = Math.sqrt(d2); lx /= dd; ly /= dd; lz /= dd; at = 1 / (d2 + (S.sala ? 250 : 30)); if (L.n) at *= cl(-(lx * L.n[0] + ly * L.n[1] + lz * L.n[2]) * .8 + .35); }
    let ndl = nx * lx + ny * ly + nz * lz; const wrap = mat.sss ? .45 : 0; let dif = cl((ndl + wrap) / (1 + wrap));
    if (dif <= 0) continue;
    let sh = 1; if (prof && !barato && (L.sombra || (S.sala && L.p))) sh = sombra(x + nx * .03, y + ny * .03, z + nz * .03, lx, ly, lz, L.p ? 6 : 10, L.p ? 120 : 60);
    if (!L.sombra && !S.sala && !barato) sh = ao;
    const hx = lx - v[0], hy = ly - v[1], hz = lz - v[2], hl = len(hx, hy, hz), sp = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hl), mat.rough || 20) * (mat.spec || 0) * (ndl > 0 ? 1 : 0);
    for (let i = 0; i < 3; i++) { let d = mat.alb[i] * dif;
      if (mat.sss) { const term = Math.exp(-Math.pow(ndl * 3.2, 2)) * .5; d += mat.alb[i] * term * [.55, .12, .05][i]; }   // rojo en el terminador
      c[i] += (d + sp * (mat.metal ? mat.metal[i] : 1)) * L.col[i] * at * sh; } }
  if (mat.emit) for (let i = 0; i < 3; i++) c[i] += mat.emit[i];
  return c;
}

function halo(dx, dy, dz, T) {   // resplandor de la pantalla en el aire (bloom), a lo largo del rayo
  const E = S.cam.eye, px = S.pantC[0] - E[0], py = S.pantC[1] - E[1], pz = S.pantC[2] - E[2], tt = px * dx + py * dy + pz * dz; if (tt < 1 || tt > T + 3) return null;
  const qx = px - dx * tt, qy = py - dy * tt, qz = pz - dz * tt, d2 = (qx * qx + qy * qy + qz * qz) / (tt * tt);
  const k = (S.sala ? .9 : .25) * (Math.exp(-d2 * 90) * .6 + .4 / (1 + d2 * 400)); return S.luzP.map(v => v * k * .5);
}
module.exports = {
  info: { seg: 50, w: 720, h: 1280 }, TOMAS, MARGEN, DESLIZ, T_STOP, CLIPS_FEED, CLIP_FINAL, PH,
  prepara,
  map: (sc, x, y, z) => mapa(x, y, z),
  cielo: (sc, dx, dy, dz) => { const c = S.sala ? [.004, .005, .008] : cielo(dx, dy, dz), g = halo(dx, dy, dz, 1e4); return g ? c.map((v, i) => v + g[i]) : c; },
  shade(sc, x, y, z, nx, ny, nz, dx, dy, dz, T) {
    const v = [dx, dy, dz], n = [nx, ny, nz], mat = material(x, y, z, n), nn = mat.n || n;
    let c = iluminar(x, y, z, n, v, mat, true);
    if (mat.refl) {
      const rd = dx * nn[0] + dy * nn[1] + dz * nn[2], rx = dx - 2 * rd * nn[0], ry = dy - 2 * rd * nn[1], rz = dz - 2 * rd * nn[2], F = (mat.F0 || .04) + (1 - (mat.F0 || .04)) * Math.pow(1 - Math.max(0, -rd), 5);
      const kr = F * mat.refl * (S.conCara && mat.tipo === 'cristal' ? 6 : 1);
      let barata = S.sala || (mat.tipo === 'cristal' && !S.conCara);
      if (S.conCara && mat.tipo === 'cristal') {   // ¿el rayo reflejado puede tocar la cabeza? (esfera envolvente)
        const cx = CARA[0] - CAB.f[0] * 7 - x, cy = CARA[1] - 1 - y, cz = CARA[2] - CAB.f[2] * 7 - z, b = cx * rx + cy * ry + cz * rz, c2 = cx * cx + cy * cy + cz * cz - 17 * 17;
        if (b < 0 || b * b - c2 < 0) barata = true; }
      if (kr > .01 && barata) { const rc = S.sala ? [.004, .005, .008] : cielo(rx, ry, rz); for (let i = 0; i < 3; i++) c[i] += rc[i] * kr; }
      else if (kr > .01) { REFL = true; const ox = x + nn[0] * .02, oy = y + nn[1] * .02, oz = z + nn[2] * .02, tr = marchar(ox, oy, oz, rx, ry, rz, S.sala ? 400 : (S.conCara ? 60 : 30), S.sala ? 60 : 40); let rc;
        if (tr > 0) { const px = ox + rx * tr, py = oy + ry * tr, pz = oz + rz * tr, n2 = normal(px, py, pz), m2 = material(px, py, pz, n2); rc = iluminar(px, py, pz, n2, [rx, ry, rz], m2, false); }
        else rc = S.sala ? [.004, .005, .008] : cielo(rx, ry, rz);
        REFL = false; const tint = mat.metal || [1, 1, 1]; for (let i = 0; i < 3; i++) c[i] += rc[i] * kr * tint[i]; } }
    const g = halo(dx, dy, dz, T); if (g) for (let i = 0; i < 3; i++) c[i] += g[i];
    return c; },
  // para el plano a pantalla completa (montaje 2D) y la hoja de contactos
  estadoFeed, clipDe, aMundo, aLocal, material, iluminar, _S: () => S,
};
