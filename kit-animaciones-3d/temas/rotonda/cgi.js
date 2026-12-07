'use strict';
/* ROTONDA AL ATARDECER · CGI REALISTA (SDF / ray marching en Node, sin GPU). Unidades: metros; y arriba; centro de la rotonda en el origen.
   Rotonda urbana de dos carriles (isleta con césped y palmera, carril interior 8–11,2 m, exterior 11,2–14,4 m), 4 brazos con isletas
   separadoras, aceras, farolas que se van encendiendo, edificios de 4–6 plantas con ventanas cálidas, árboles, señales de ceda el paso,
   un semáforo lejano y peatones pequeños. Sol bajo (≈ 11°) anaranjado que entra de lado: sombras largas, contraluz y brillos en lunas.
   Giro antihorario (España): posición en el anillo (R cos θ, 0, −R sin θ); el coche mira a su tangente con yaw = θ.
   Coche TÚ (compacto rojo oscuro, carril interior, 2.ª salida) y coche FUERA (berlina azul grafito, carril exterior, 3.ª salida).
   Tomas p1..p7 = los 7 bloques del guion (un clip por bloque, con margen al final). Ver render.cjs. */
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
let NOVIDRIO = false, PLANO = false;   // PLANO: el suelo y = 0 lo interseca el renderizador
const sdEll = M.sdEll, sdRC = M.sdRC, sdCap = M.sdCap;
const vnorm = a => { const l = len(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vmul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], vlerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

const COL = { rojo: [.62, .03, .025], blanco: [.7, .7, .68], gris: [.18, .19, .2], azul: [.04, .12, .42], negro: [.02, .022, .025], amarillo: [.7, .42, .03], verde: [.05, .25, .16], plata: [.42, .43, .44] };
// coche en sus coordenadas (x derecha, y arriba, −z delante); devuelve distancia; con info, la parte
function sdCoche(x, y, z, o, info) {
  const b = sdRB(x, y - .78, z, 1.05, .8, 2.5, .2); if (b > .25 && !info) return b;
  const ax = Math.abs(x);
  // carrocería baja con capó en pendiente y paragolpes redondeados
  let cuerpo = sdRB(x, y - .63, z, .91, .31, 2.34, .19);
  cuerpo = smax(cuerpo, y - (.97 - ss(-.9, -2.35, z) * .14 - ss(1.9, 2.35, z) * .05), .08);
  cuerpo = smax(cuerpo, (-z - 2.34) + (y - .48) * (y > .48 ? .35 : -.25), .12);
  if (o && o.cabina) cuerpo = smax(cuerpo, -sdRB(x, y - .76, z - .35, .8, .27, 1.27, .07), .03);   // habitáculo hueco (vistas desde dentro)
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
function matricula(lx, ly, lado) {   // placa blanca con banda azul y caracteres de bloques
  const u = (lx * lado + .26) / .52, v = (ly - (lado < 0 ? .41 : .49)) / .1; if (u < .1) return { tipo: 'mate', alb: [.02, .06, .4], spec: .4, rough: 40 };
  const ch = Math.floor((u - .14) * 12.5), cx = fr((u - .14) * 12.5); const negro = ch >= 0 && ch < 10 && ch !== 4 && cx > .18 && cx < .82 && v > .22 && v < .78 && h1(ch * 7.1 + Math.floor(v * 5) * 2.3 + Math.floor(cx * 3)) > .35;
  return { tipo: 'mate', alb: negro ? [.01, .01, .01] : [.75, .75, .72], spec: .5, rough: 50, emit: lado > 0 && !negro ? [.05, .05, .045] : null };
}

// ================================================================== MUNDO
const RG = { ri: 8.0, r1: 11.2, ro: 14.4, acera: 17.6, li: 9.6, lo: 12.8, brazo: 4.3, isleta: .55 };
const BRAZOS = [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2];                     // salidas: 0 este (+x), 90° norte (−z), 180° oeste, 270° sur (entrada de TÚ)
const polar = (x, z) => { const r = len(x, z); let a = Math.atan2(-z, x); if (a < 0) a += 2 * Math.PI; return [r, a]; };
const enAnillo = (R, th, y = 0) => [R * Math.cos(th), y, -R * Math.sin(th)];
// sol bajo del atardecer (dirección HACIA el sol): ≈ 11° de altura, entra por el noroeste
const SOL = vnorm([-.62, .19, -.76]), SOLCOL = [3.3, 1.95, 1.0];
// coordenadas a lo largo de un brazo: s (a lo largo, hacia fuera) y l (lateral, + a la derecha de quien sale)
function brazoLocal(x, z) { let best = null; for (const a of BRAZOS) { const ux = Math.cos(a), uz = -Math.sin(a), s = x * ux + z * uz, l = x * (-uz) - z * (-ux) * -1; const lat = -(x * uz - z * ux);
    if (s > 0 && (!best || Math.abs(lat) < Math.abs(best.l))) best = { a, s, l: lat }; } return best; }
function esCalzada(x, z) { const [r] = polar(x, z); if (r < RG.ro && r > RG.ri) return true; const b = brazoLocal(x, z); return b && b.s > RG.ro - 2 && Math.abs(b.l) < RG.brazo * 2 && !(Math.abs(b.l) < RG.isleta && b.s > RG.ro + .5 && b.s < 34); }
// edificios (4–6 plantas) en los cuatro cuadrantes, entre los brazos; ventanas con luz cálida aleatoria
const EDIF = (() => { const r = [], R = s => h1(s * 7.31); let k = 0;
  for (let q = 0; q < 4; q++) { const a0 = q * Math.PI / 2 + Math.PI / 4; for (let i = 0; i < 4; i++) { k++; const ang = a0 + (i - 1.5) * .24 + (R(k) - .5) * .06, dist = 34 + i % 2 * 12 + R(k + 3) * 6;
      const w = 9 + R(k + 5) * 6, d = 9 + R(k + 7) * 5, pl = 4 + Math.floor(R(k + 9) * 3), cx = dist * Math.cos(ang), cz = -dist * Math.sin(ang);
      r.push({ cx, cz, w, d, h: pl * 3.2 + .6, rot: -ang, col: [[.78, .62, .46], [.86, .8, .7], [.62, .42, .32], [.9, .86, .78], [.7, .66, .6]][Math.floor(R(k + 11) * 5)], id: k }); } }
  return r; })();
const ARBOLES = (() => { const r = []; for (const a of BRAZOS) for (const s of [19, 27]) for (const sd of [-1, 1]) { const ux = Math.cos(a), uz = -Math.sin(a), px = -uz * sd, pz = ux * sd, l = RG.brazo * 2 + 2.6;
      r.push({ x: ux * s + px * l, z: uz * s + pz * l, h: 5 + h1(s + a * 3 + sd) * 2, rc: 2.2 + h1(s * 1.7 + a) * .8 }); } return r; })();
const FAROLAS = (() => { const r = []; for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; r.push({ a, x: 16.4 * Math.cos(a), z: -16.4 * Math.sin(a), on0: [0, 2, 3, 5, 6].includes(k) ? -1 : 2 + k * .4 }); } return r; })();
const CEL = 12, rejilla = (L, rad) => { const g = new Map(); for (const o of L) { const cx = o.cx ?? o.x, cz = o.cz ?? o.z, r = rad(o); for (let i = Math.floor((cx - r) / CEL); i <= Math.floor((cx + r) / CEL); i++) for (let j = Math.floor((cz - r) / CEL); j <= Math.floor((cz + r) / CEL); j++) { const k = i + ',' + j; (g.get(k) || g.set(k, []).get(k)).push(o); } } return g; };
const G_EDIF = rejilla(EDIF, B => Math.hypot(B.w, B.d) / 2 + 1), G_ARB = rejilla(ARBOLES, A => A.rc + 1.5);
const enCelda = (g, x, z) => g.get(Math.floor(x / CEL) + ',' + Math.floor(z / CEL));
const aBorde = (x, z) => { const fx = x / CEL - Math.floor(x / CEL), fz = z / CEL - Math.floor(z / CEL); return Math.min(fx, 1 - fx, fz, 1 - fz) * CEL + .05; };   // lo que no está en la celda queda al menos a esta distancia
function sdEdificios(x, y, z) { let d = 1e9; if (y > 22) return y - 20;
  const L = SOLO_ESTATICO ? EDIF : enCelda(G_EDIF, x, z); d = SOLO_ESTATICO ? 1e9 : aBorde(x, z); if (!L) return d;   // en la sombra cacheada, sin rejilla: el borde de celda daba penumbras falsas
  for (const B of L) { const dx = x - B.cx, dz = z - B.cz; if (Math.abs(dx) > 16 && Math.abs(dz) > 16) { d = Math.min(d, Math.max(Math.abs(dx), Math.abs(dz)) - 12); continue; }
    const c = Math.cos(B.rot), s = Math.sin(B.rot), lx = dx * c - dz * s, lz = dx * s + dz * c; let e = sdBox(lx, y - B.h / 2, lz, B.w / 2, B.h / 2, B.d / 2);
    e = Math.min(e, sdBox(lx, y - B.h - .25, lz, B.w / 2 + .15, .25, B.d / 2 + .15));                  // cornisa
    d = Math.min(d, e); } return d; }
function sdArboles(x, y, z) { let d = SOLO_ESTATICO ? 1e9 : aBorde(x, z); const L = SOLO_ESTATICO ? ARBOLES : enCelda(G_ARB, x, z); if (!L) return d; for (const A of L) { const dx = x - A.x, dz = z - A.z; if (Math.abs(dx) > 4 || Math.abs(dz) > 4) { d = Math.min(d, len(dx, dz) - 3); continue; }
    const tr = sdCyl(len(dx, dz), y - A.h * .35, .18, A.h * .35), co = len(dx, (y - A.h) * 1.1, dz) - A.rc + .25 * vn(x * 1.6, y * 1.6, z * 1.6);
    d = Math.min(d, tr, co * .7); } return d; }
function sdPalmera(x, y, z) {   // en la isleta central: tronco curvo y 9 hojas arqueadas
  const b = len(x, y - 4.5, z) - 6.2; if (b > .3) return b;
  const cx = .35 * ss(0, 7, y) * ss(0, 7, y), tr = len(x - cx, z) - (.28 - .1 * cl(y / 7.2)); let d = Math.max(tr, y - 7.2, -y);
  d -= .015 * Math.abs(Math.sin(y * 9));
  const top = [cx + .35, 7.2, 0];
  for (let i = 0; i < 9; i++) { const a = i * 2 * Math.PI / 9 + .2, ux = Math.cos(a), uz = Math.sin(a), px = x - top[0], py = y - top[1], pz = z - top[2], s = px * ux + pz * uz, l = -px * uz + pz * ux;
    if (s < -.2 || s > 3.6) continue; const yy = .5 * s - .22 * s * s, ancho = .38 * Math.sin(cl(s / 3.4) * Math.PI) + .04; d = Math.min(d, Math.max(Math.abs(py - yy) - .03, Math.abs(l) - ancho, -s, s - 3.4)); }
  return d; }
function sdBordillos(x, y, z) { const [r] = polar(x, z); let d = 1e9;
  d = Math.min(d, sdBox(r - RG.ri + .15, y - .07, 0, .17, .07, 1e3));                                       // bordillo de la isleta
  if (r < RG.ri) d = Math.min(d, y - (.08 + .22 * (1 - (r / RG.ri) ** 2)));                                // césped en cúpula
  // acera: escalón de 12 cm fuera de la calzada (anillo exterior y brazos)
  if (r > RG.ro - .3 && r < 70 && !esCalzada(x, z)) d = Math.min(d, y - .12);
  // isletas separadoras de los brazos
  const b = brazoLocal(x, z); if (b && b.s > RG.ro + .5 && b.s < 34) d = Math.min(d, sdRB(b.l, y - .08, b.s - 24.5, RG.isleta, .1, 9.5, .3));
  return d; }
function sdFarolas(x, y, z) { let d = 1e9; for (const F of FAROLAS) { const dx = x - F.x, dz = z - F.z; if (Math.abs(dx) > 3.5 || Math.abs(dz) > 3.5) { d = Math.min(d, len(dx, dz) - 2.5); continue; }
    const ux = -Math.cos(F.a), uz = Math.sin(F.a);                                                          // el brazo apunta al anillo
    d = Math.min(d, sdCyl(len(dx, dz), y - 4, .07, 4), sdCap(x, y, z, F.x, 7.9, F.z, F.x + ux * 1.6, 8.1, F.z + uz * 1.6, .045), sdRB(x - (F.x + ux * 1.8), y - 8.0, z - (F.z + uz * 1.8), .32, .08, .16, .05)); }
  return d; }
function sdSenales(x, y, z) { let d = 1e9;   // ceda el paso en cada entrada y un semáforo lejano
  for (const a of BRAZOS) { const ux = Math.cos(a), uz = -Math.sin(a), px = -uz, pz = ux, l = -(RG.brazo * 2 + .9), p = [ux * 17.5 + px * l, uz * 17.5 + pz * l]; const dx = x - p[0], dz = z - p[1]; if (Math.abs(dx) > 1.5 || Math.abs(dz) > 1.5) { d = Math.min(d, len(dx, dz) - 1); continue; }
    d = Math.min(d, sdCyl(len(dx, dz), y - 1.2, .04, 1.2)); const tl = Math.max(Math.abs(dx * ux + dz * uz) - .02, (y - 2.3) * -1 - .0, -(y - 2.3) * .55 + Math.abs(-dx * uz + dz * ux) * 1.0 - .5 + 0); d = Math.min(d, Math.max(tl, y - 2.95)); }
  const S0 = [-30, -9.5]; const dx = x - S0[0], dz = z - S0[1]; if (Math.abs(dx) < 2 && Math.abs(dz) < 2) d = Math.min(d, sdCyl(len(dx, dz), y - 1.7, .07, 1.7), sdRB(dx, y - 3.6, dz, .17, .45, .14, .04));
  return d; }
function sdPeatones(x, y, z, t) { let d = 1e9; for (let i = 0; i < 4; i++) { const a = 3.6 + i * .5 + t * .03 * (i % 2 ? 1 : -1), r = 21 + i % 2 * 1.5, px = r * Math.cos(a), pz = -r * Math.sin(a), dx = x - px, dz = z - pz; if (Math.abs(dx) > 1 || Math.abs(dz) > 1) { d = Math.min(d, len(dx, dz) - .6); continue; }
    d = Math.min(d, sdCap(x, y, z, px, .9, pz, px, 1.45, pz, .19), len(dx, y - 1.68, dz) - .11, sdCap(x, y, z, px - .08, .1, pz, px - .06, .85, pz, .07), sdCap(x, y, z, px + .08, .1, pz, px + .06, .85, pz, .07)); } return d; }

// ================================================================== MOVIMIENTO
const ESC = .9;                                   // coches a escala 0,9 (≈ 4,2 m de largo, 1,64 de ancho)
const OMEGA = .72;                                // rad/s en el anillo (TÚ ≈ 25 km/h por dentro, FUERA ≈ 33 km/h por fuera)
const THC = 75 * Math.PI / 180;                   // ángulo del contacto, justo antes de la 2.ª salida (norte, 90°)
/* TOMAS: tiempos del guion estimado (timeline provisional). Cada toma es un clip; render.cjs añade MARGEN al final. */
const TOMAS = [
  { id: 'p1', t0: 0, t1: 4.58 }, { id: 'p2', t0: 4.58, t1: 10.66 }, { id: 'p3', t0: 10.66, t1: 19.79 }, { id: 'p4', t0: 19.79, t1: 29.66 },
  { id: 'p5', t0: 29.66, t1: 37.05 }, { id: 'p6', t0: 37.05, t1: 45.15 }, { id: 'p7', t0: 45.15, t1: 51.93 } ];
const MARGEN = 1.5;
const tomaDe = t => { if (process.env.TOMA) return TOMAS.find(q => q.id === process.env.TOMA); let q = TOMAS[0]; for (const k of TOMAS) if (t >= k.t0) q = k; return q; };
function penetracion(A, B) {   // SAT 2D: devuelve la penetración mínima (m) o 0
  const ej = H => [[-Math.sin(H.yaw), -Math.cos(H.yaw)], [Math.cos(H.yaw), -Math.sin(H.yaw)]], half = [2.1, .82];
  const pts = H => { const [f, r] = ej(H), o = []; for (const sf of [-1, 1]) for (const sr of [-1, 1]) o.push([H.x + f[0] * half[0] * sf + r[0] * half[1] * sr, H.z + f[1] * half[0] * sf + r[1] * half[1] * sr]); return o; };
  const pa = pts(A), pb = pts(B); let min = 1e9;
  for (const ax of [...ej(A), ...ej(B)]) { const pr = P => P.map(p => p[0] * ax[0] + p[1] * ax[1]), a = pr(pa), b = pr(pb), o = Math.min(Math.max(...a), Math.max(...b)) - Math.max(Math.min(...a), Math.min(...b)); if (o <= 0) return 0; min = Math.min(min, o); }
  return min; }
const enCarril = (R, th, extra = 0) => ({ x: R * Math.cos(th), z: -R * Math.sin(th), yaw: th + extra, R, th });
// el choque (toma p1): TÚ empieza el cambio de carril en uLC; el contacto (uc) es el primer instante en que las cajas reales se tocan.
// Desde ahí TÚ ya no cruza más (≤ 3 cm de solape), los dos frenan sobre el mismo arco y TÚ rebota unos centímetros hacia dentro.
const LC = { uLC: 2.45, dur: 1.15, fren: .85 };
function libre(u) {   // estado sin contacto
  const th = THC + OMEGA * (u - 2.96), R = RG.li + (13.4 - RG.li) * ss(LC.uLC, LC.uLC + LC.dur, u), dR = (13.4 - RG.li) * (ss(LC.uLC, LC.uLC + LC.dur, u + .01) - ss(LC.uLC, LC.uLC + LC.dur, u - .01)) / .02;
  const yaw = th - Math.atan2(dR, R * OMEGA); return { tu: { x: R * Math.cos(th), z: -R * Math.sin(th), yaw, R, th }, fuera: enCarril(RG.lo, th + .045) }; }
const P1 = (() => { let uc = LC.uLC; while (uc < LC.uLC + LC.dur) { const L = libre(uc); if (penetracion(L.tu, L.fuera) > 0) break; uc += .002; } return { uLC: LC.uLC, uc: +uc.toFixed(3) }; })();
function choque(u) {
  const { uc } = P1, fren = LC.fren, tau = Math.max(0, u - uc); if (tau === 0) { const L = libre(u); L.tau = 0; return L; }
  const C = libre(uc), dth = OMEGA * Math.min(tau, fren) - OMEGA / (2 * fren) * Math.min(tau, fren) ** 2, reb = .06 * ss(0, .25, tau);
  const T = C.tu, F = C.fuera, Rt = T.R - reb, tht = T.th + dth, thf = F.th + dth, RF = F.R + .04 * ss(0, .25, tau);
  return { tu: { x: Rt * Math.cos(tht), z: -Rt * Math.sin(tht), yaw: T.yaw + dth + .04 * ss(0, .3, tau), R: Rt, th: tht, freno: true }, fuera: { x: RF * Math.cos(thf), z: -RF * Math.sin(thf), yaw: F.yaw + dth - .02 * ss(0, .3, tau), R: RF, th: thf, freno: true }, tau };
}
// coches de relleno, lejos de la acción (por los brazos y el anillo opuesto)
const RELLENO = t => [enCarril(RG.lo, 3.9 + OMEGA * .9 * t), enCarril(RG.li, 4.9 + OMEGA * t)];

// ================================================================== TOMAS: acción y cámara (u = segundos dentro de la toma)
const COLTU = [.36, .025, .03], COLFU = [.085, .12, .19];
const local = (H, p) => cocheAMundo(H, [p[0] * ESC, p[1] * ESC, p[2] * ESC]);
function cocheAMundo(H, p) { const c = Math.cos(H.yaw), s = Math.sin(H.yaw); return [H.x + p[0] * c + p[2] * s, p[1], H.z - p[0] * s + p[2] * c]; }
function mundoACoche(H, x, y, z) { const dx = x - H.x, dz = z - H.z, c = Math.cos(H.yaw), s = Math.sin(H.yaw); return [dx * c - dz * s, y, dx * s + dz * c]; }
const parpadeo = (u) => (u * 1.5) % 1 < .5;                         // intermitente a 1,5 Hz
// salida suave del anillo hacia un brazo (carril de salida a la derecha, l = +2,1)
function circulaYSale(R, th0, w, u, thSal) {
  const th = th0 + w * u; if (thSal == null || th < thSal - .35) return enCarril(R, th);
  const k = ss(thSal - .35, thSal + .05, th), a = thSal % (2 * Math.PI), ux = Math.cos(a), uz = -Math.sin(a), px = -uz, pz = ux;
  const anillo = enCarril(R, Math.min(th, thSal + .05)), s = RG.ro + Math.max(0, (th - (thSal - .35)) * R) - 2, brazo = { x: ux * s + px * 2.1, z: uz * s + pz * 2.1, yaw: a + Math.PI / 2 };
  return { x: mix(anillo.x, brazo.x, k), z: mix(anillo.z, brazo.z, k), yaw: mix(anillo.yaw, brazo.yaw, ss(.1, .9, k)) }; }
// líneas de luz de la toma p2: trayectoria de TÚ (cruzando) y de FUERA (siguiendo el anillo)
const LIN_TU = (() => { const r = [], th0 = THC + OMEGA * (P1.uLC - 2.96); for (let i = 0; i <= 60; i++) r.push(enAnillo(RG.li, th0 - 1.0 + i / 60 * 1.0)); for (let u = P1.uLC; u <= P1.uc; u += .02) { const s = choque(u).tu; r.push([s.x, 0, s.z]); } return r.map(p => [p[0], p[2]]); })();
const LIN_FU = (() => { const r = []; for (let i = 0; i <= 90; i++) { const p = enAnillo(RG.lo, THC - 1.0 + i / 90 * 2.4); r.push([p[0], p[2]]); } return r; })();
function distPoli(P, x, z, frac) { const n = Math.max(2, Math.floor(P.length * frac)); let d = 1e9; for (let i = 0; i < n - 1; i++) { const a = P[i], b = P[i + 1], vx = b[0] - a[0], vz = b[1] - a[1], wx = x - a[0], wz = z - a[1], h = cl((wx * vx + wz * vz) / (vx * vx + vz * vz + 1e-9)); d = Math.min(d, len(wx - vx * h, wz - vz * h)); } return d; }
// flechas pintadas desde el carril interior hacia la salida norte (toma p5, «otra rotonda»)
const FLECHAS = [50, 61, 72].map(g => g * Math.PI / 180);
function flecha(x, z) {   // distancia 2D a la flecha más cercana y su índice
  const [r, a] = polar(x, z); let best = [1e9, -1];
  FLECHAS.forEach((a0, i) => { const s = (a - a0) * RG.li, q = r - RG.li; if (s < -.4 || s > 3.4) return; const curva = .9 * ss(.6, 2.6, s), dq = q - curva;
    const asta = Math.max(Math.abs(dq) - .11, -s, s - 2.4), hs = s - 2.4, punta = Math.max(-hs, hs - .9, Math.abs(dq - .25 * ss(2.4, 3.3, s)) - .42 * (1 - hs / .9));
    const d = Math.min(asta, punta); if (d < best[0]) best = [d, i]; });
  return best; }
let S = null, NOCAB = false;
function camaraMira(eye, target, fov, roll = 0) { return { eye, target, fov, up: roll ? [Math.sin(roll), Math.cos(roll), 0] : [0, 1, 0] }; }
function plan(q, u) {
  const P = { coches: [], lamp: F => F.on0 < 0, novidrio: false, nocab: false };
  if (q.id === 'p1') { const st = choque(u), bl = u > .3 && u < 3.2 && parpadeo(u);
    P.coches = [{ H: st.tu, col: COLTU, tu: true, freno: st.tu.freno, interm: bl ? 'd' : null, interior: true }, { H: st.fuera, col: COLFU, freno: st.fuera.freno }];
    P.chispas = st.tau > 0 ? { u: st.tau, p: local(st.tu, [.86, .72, -.2]) } : null;
    if (u < 2) { P.novidrio = true; P.nocab = true; const T = st.tu, bob = .006 * Math.sin(u * 9); P.cam = camaraMira(vadd(local(T, [-.37, 1.21, .3]), [0, bob, 0]), local(T, [4.4, .9, -6.2]), 74); P.salpi = bl; }
    else { const k = u - P1.uc, sh = k > 0 ? .05 * Math.exp(-k * 5) : 0, s0 = choque(Math.min(u, P1.uc + .9)), mx = (s0.tu.x + s0.fuera.x) / 2, mz = (s0.tu.z + s0.fuera.z) / 2, th = (s0.tu.th + s0.fuera.th) / 2;
      const fw = [-Math.sin(th), -Math.cos(th)], e = [mx - fw[0] * 7.2, .95 + sh * Math.cos(u * 83), mz - fw[1] * 7.2], tg = [mx + fw[0] * 5 + sh * Math.sin(u * 70), .7, mz + fw[1] * 5];   // por detrás y bajo, siguiendo a los dos
      P.cam = camaraMira(e, tg, 48, k > 0 ? .07 * Math.exp(-k * 3) * Math.sin(k * 9) : 0); } }
  if (q.id === 'p2') { const st = choque(4.2);
    P.coches = [{ H: st.tu, col: COLTU, tu: true }, { H: st.fuera, col: COLFU }];
    const c = enAnillo(12.0, THC + .05), a = -.6 + .12 * u; P.cam = camaraMira([c[0] + 9 * Math.cos(a), mix(27, 21, ss(0, 6, u)), c[2] + 9 * Math.sin(a)], [c[0], 0, c[2]], 52);
    P.lineas = { tu: ss(.3, 1.8, u), fu: ss(1.0, 2.6, u), carril: ss(4.0, 4.5, u) }; }
  if (q.id === 'p3') { const F = enCarril(RG.lo, .12 + OMEGA * .95 * u);
    P.coches = [{ H: F, col: COLFU }];
    const gk = ss(1.3, 2.6, u), gth = F.th + .3 + OMEGA * .95 * 0, G = enCarril(mix(RG.lo, RG.li, gk), F.th + .32);
    if (u > 1.1 && u < 4.7) P.fantasma = { H: G, a: ss(1.1, 1.5, u) * (1 - ss(4.2, 4.7, u)) }; void gth;
    P.equis = ss(3.3, 3.6, u) * (1 - ss(4.4, 4.7, u)); P.equisPos = enAnillo(RG.li, F.th + .32 - (u - 3.3 > 0 ? 0 : 0));
    if (u < 4.6) P.cam = camaraMira(local(F, [-2.4, .55, 7.2]), local(F, [.6, .9, -7]), 50);
    else { const v = u - 4.6, c = enAnillo(13.5, F.th - .05); P.cam = camaraMira([c[0] * 1.35, 5.5 - .6 * ss(0, 3, v), c[2] * 1.35], enAnillo(mix(12.6, RG.li, ss(2.6, 4.5, v)), F.th + .25), mix(56, 40, ss(2.6, 4.5, v)));
      P.normal = ss(.2, .7, v); } }
  if (q.id === 'p4') { const T = enCarril(RG.li, 4.25 + OMEGA * u), F = enCarril(RG.lo, T.th - .3 + .26 * ss(4.4, 9.0, u)), bl = u > 1.4 && parpadeo(u);
    P.coches = [{ H: T, col: COLTU, tu: true, interior: true, interm: bl ? 'd' : null }, { H: F, col: COLFU }]; P.novidrio = true; P.salpi = bl;
    if (u < 4.6) { P.giroCab = -.75 * ss(1.0, 1.8, u) + .1 * Math.sin(u * 1.3); P.cam = camaraMira(local(T, [.42, 1.18, -.42]), local(T, [-.37, 1.17, .3]), 52); }
    else { P.nocab = true; const v = u - 4.6; P.cam = camaraMira(local(T, [-.3, 1.2, .28]), local(T, [.99, 1.0, -.62]), mix(24, 20, ss(0, 5, v))); } }
  if (q.id === 'p5') { P.alt = true; const fl = [ss(1.5, 1.7, u), ss(2.0, 2.2, u), ss(2.5, 2.7, u)]; P.flechas = fl;
    const C = circulaYSale(RG.li, .2, OMEGA, Math.max(0, u - 1.0), Math.PI / 2); P.coches = [{ H: C, col: [.5, .5, .52], interm: parpadeo(u) ? 'd' : null }];
    const v = ss(0, 7.4, u), e = enAnillo(mix(10.4, 10.6, v), mix(.75, .95, v), mix(10.5, 8.0, v)); P.cam = camaraMira([e[0] + 3.5, e[1], e[2] + 3.5], enAnillo(10.6, 1.12, 0), mix(56, 44, ss(4.6, 7.4, u))); }
  if (q.id === 'p6') { const T = enCarril(RG.li, .55 + .95 * u), bl = false;
    P.coches = [{ H: T, col: COLTU, tu: true, interior: true, interm: bl }, ...[2.6, -2.3].map(dk => ({ H: enCarril(RG.lo, T.th + dk), col: [.55, .56, .58] }))];
    if (u < 4.0) { P.novidrio = true; P.nocab = true; P.cam = camaraMira(local(T, [-.37, 1.21, .3]), local(T, [1.6, .95, -6.6]), 74); }
    else { const v = u - 4.0, a = .4 + .18 * v; P.cam = camaraMira([30 * Math.cos(a), 24, -30 * Math.sin(a)], [0, 0, 0], 58); } }
  if (q.id === 'p7') { const T = circulaYSale(RG.lo, 5.6, OMEGA, u, 2 * Math.PI + Math.PI / 2), F = circulaYSale(RG.lo, 4.75, OMEGA, u, 3 * Math.PI);
    P.coches = [{ H: T, col: COLTU, tu: true }, { H: F, col: COLFU }];
    const a = 2.2 + .08 * u; P.cam = camaraMira([36 * Math.cos(a), 30 - 2 * ss(0, 8, u), -36 * Math.sin(a)], [0, 0, 0], 54);
    P.lamp = F => F.on0 < 0 || u > F.on0 * .8; }
  return P;
}

// ================================================================== ESCENA (distancia y material)
function escena(x, y, z, info) {
  let d = PLANO ? 1e9 : y + .0, m = 'suelo';
  const c = (dd, mm) => { if (dd < d) { d = dd; m = mm; } };
  const r = len(x, z);
  if (r < 72) c(sdBordillos(x, y, z), 'bordillo');
  if (!S.alt && r < 7) c(sdPalmera(x, y, z), 'palmera');
  if (r > 26) c(sdEdificios(x, y, z), 'edificio');
  if (r > 15 && r < 45) { c(sdArboles(x, y, z), 'arbol'); c(sdSenales(x, y, z), 'senal'); c(sdPeatones(x, y, z, S.t), 'peaton'); }
  if (r > 13 && r < 20 && y < 8.4) c(sdFarolas(x, y, z), 'farola');
  if (SOLO_ESTATICO) { if (info) info.m = m; return d; }
  for (const K of S.coches) { const dx = x - K.H.x, dz = z - K.H.z; if (Math.abs(dx) > 3.4 || Math.abs(dz) > 3.4) { c(Math.max(Math.abs(dx), Math.abs(dz)) - 2.6, 'lejos'); continue; }
    const [lx, ly, lz] = mundoACoche(K.H, x, y, z), dc = sdCoche(lx / ESC, ly / ESC, lz / ESC, K.interior ? CABINA : null) * ESC; if (dc < d) { d = dc; m = 'coche'; }
    if (K.interior && dc < .5) { const o = { respira: .3 * Math.sin(S.t * 1.3), giroCab: S.giroCab || 0, foto: .3 * Math.sin(S.t * 2.6) }; const di = (NOCAB ? sdInteriorSinCab(lx / ESC, ly / ESC, lz / ESC, o) : sdInterior(lx / ESC, ly / ESC, lz / ESC, o)) * ESC; if (di < d) { d = di; m = 'interior'; } } }
  if (S.fantasma && S.fantasma.a > .02 && !SIN_FANT) { const [lx, ly, lz] = mundoACoche(S.fantasma.H, x, y, z); const dg = sdCoche(lx / ESC, ly / ESC, lz / ESC, null) * ESC; if (dg < d) { d = dg; m = 'fantasma'; } }
  if (S.chispas) for (const p of S.particulas) { if (p.vida <= 0) continue; const dp = len(x - p.p[0], y - p.p[1], z - p.p[2]) - p.r; if (dp < d) { d = dp; m = 'chispa'; } }
  if (info) info.m = m;
  return d;
}
let SIN_FANT = false, SOLO_ESTATICO = false; const CABINA = { cabina: true };
function sdInteriorSinCab(x, y, z, o) { const C = CONDUCTOR.cabeza, sav = C.slice(); CONDUCTOR.cabeza[1] = -50; const d = sdInterior(x, y, z, o); CONDUCTOR.cabeza[1] = sav[1]; return d; }
const mapa = (x, y, z) => escena(x, y, z, null);

function material(x, y, z, n) {
  const info = {}; escena(x, y, z, info); const m = info.m;
  if (m === 'suelo' || (m === 'bordillo' && y < .13 && n[1] > .9)) { const r = suelo(x, y, z, m === 'bordillo'); r.suelo = y < .15; return r; }
  if (m === 'bordillo') { const g = .8 + .3 * vn(x * 5, y * 5, z * 5); return { tipo: 'mate', alb: [.52 * g, .5 * g, .46 * g], spec: .2, rough: 12 }; }
  if (m === 'palmera') { if (y > 7.15) { const g = .7 + .5 * vn(x * 4, y * 4, z * 4); return { tipo: 'mate', alb: [.06 * g, .16 * g, .04 * g], spec: .3, rough: 30, sss: 1 }; } const g = .75 + .35 * Math.abs(Math.sin(y * 9)); return { tipo: 'mate', alb: [.2 * g, .15 * g, .1 * g], spec: .1, rough: 8 }; }
  if (m === 'arbol') { const A = ARBOLES.reduce((a, b) => len(x - b.x, z - b.z) < len(x - a.x, z - a.z) ? b : a); if (y < A.h * .7 && len(x - A.x, z - A.z) < .3) return { tipo: 'mate', alb: [.12, .08, .05], spec: .1, rough: 8 };
    const g = .6 + .7 * vn(x * 2.3, y * 2.3, z * 2.3); return { tipo: 'mate', alb: [.07 * g, .14 * g, .035 * g], spec: .15, rough: 10, sss: 1 }; }
  if (m === 'edificio') return edificio(x, y, z, n);
  if (m === 'farola') { const F = FAROLAS.reduce((a, b) => len(x - b.x, z - b.z) < len(x - a.x, z - a.z) ? b : a), on = S.lampOn(F);
    if (y > 7.9 && y < 8.0 && n[1] < -.5) return { tipo: 'mate', alb: [.3, .3, .3], emit: on ? [7, 5, 2.8] : null, spec: .5 }; return { tipo: 'metal', alb: [.2, .21, .22], spec: .8, rough: 60, metal: [.5, .5, .5] }; }
  if (m === 'senal') { if (y > 2.3) { const borde = true; return { tipo: 'mate', alb: borde && (y > 2.85 || y < 2.4) ? [.55, .04, .04] : [.75, .75, .72], spec: .4, rough: 30 }; } if (y > 3.1 && len(x + 30, z + 9.5) < .5) { const fase = Math.floor(S.t / 3) % 2; return { tipo: 'mate', alb: [.02, .02, .02], emit: y > 3.75 ? (fase ? [3, .2, .1] : null) : y < 3.45 ? (fase ? null : [.2, 3, .6]) : null, spec: .5 }; } return { tipo: 'metal', alb: [.3, .3, .32], spec: .8, rough: 60, metal: [.6, .6, .6] }; }
  if (m === 'peaton') { const k = Math.floor(h1(Math.round(x * 3) + Math.round(z * 3)) * 4); return y > 1.55 ? { tipo: 'piel', alb: [.45, .3, .22], spec: .2, rough: 20, sss: 1 } : { tipo: 'mate', alb: [[.3, .05, .05], [.05, .1, .3], [.25, .25, .25], [.4, .3, .1]][k], spec: .2, rough: 10 }; }
  if (m === 'coche' || m === 'fantasma') return materialCoche(x, y, z, m, n);
  if (m === 'interior') return materialInterior(x, y, z);
  if (m === 'chispa') return { tipo: 'mate', alb: [0, 0, 0], emit: [14, 6, 1.4], spec: 0 };
  return { tipo: 'mate', alb: [.2, .18, .16], spec: .1, rough: 4 };
}
function suelo(x, y, z, acera) {
  const [r, a] = polar(x, z), calz = esCalzada(x, z) && !acera;
  if (r < RG.ri && !calz) { const g = .7 + .5 * vn(x * 3, 0, z * 3); if (S.alt) { const f = h1(Math.floor(x * 3) * 3.1 + Math.floor(z * 3) * 7.7); if (f > .7) return { tipo: 'mate', alb: f > .85 ? [.6, .1, .15] : [.6, .45, .05], spec: .2, rough: 10 }; }
    return { tipo: 'mate', alb: [.06 * g, .13 * g, .03 * g], spec: .15, rough: 12, sss: 1 }; }
  if (!calz) { const tile = (fr(x * .9) < .04 || fr(z * .9) < .04) ? .78 : 1, g = (.85 + .25 * vn(x * 2, 0, z * 2)) * tile; return { tipo: 'mate', alb: [.42 * g, .39 * g, .35 * g], spec: .25, rough: 18 }; }
  // asfalto seco: grano, parches y huellas de neumático; marcas viales blancas y flechas
  const g = .78 + .3 * vn(x * 7, 0, z * 7) * vn(x * 1.1, 0, z * 1.1), huella = r > RG.ri && r < RG.ro ? .8 + .2 * ss(.25, 0, Math.min(Math.abs(fr((r - RG.ri) / 3.2) - .5) - .22, 1)) : 1;
  let alb = [.085 * g * huella, .084 * g * huella, .086 * g * huella], marca = false, emit = null;
  if (r > RG.ri && r < RG.ro + .2) {
    if (Math.abs(r - RG.r1) < .07 && fr(a * RG.r1 / 4) < .5) marca = true;                                 // línea discontinua entre carriles
    if (Math.abs(r - (RG.ri + .3)) < .07 || (Math.abs(r - (RG.ro - .25)) < .07 && !brazoCerca(a))) marca = true;   // bordes
    if (!S.alt) { const fa = (a + .35) % (Math.PI / 2); if (Math.abs(r - RG.lo) < .9 && fa > .2 && fa < .5) { const s = (fa - .2) * RG.lo, q = r - RG.lo; if ((s > .3 && s < 1.9 && Math.abs(q) < .09) || (s >= 1.9 && s < 2.6 && Math.abs(q) < .34 * (1 - (s - 1.9) / .7))) marca = true; } }
  }
  const b = brazoLocal(x, z);
  if (b && b.s > RG.ro && b.s < 60) { if (Math.abs(b.l) < .08 && b.s > 34) marca = true; if (Math.abs(Math.abs(b.l) - (RG.brazo * 2 - .3)) < .07) marca = true;
    if (b.l < 0 && b.l > -RG.brazo * 2 && Math.abs(b.s - (RG.ro + .8)) < .25 && fr(b.l / .9) < .55) marca = true; }   // líneas de ceda el paso
  if (S.alt && S.flechas) { const [df, i] = flecha(x, z); if (df < 0) { marca = true; if (S.flechas[i] > 0) emit = [3.2 * S.flechas[i], 2.6 * S.flechas[i], 1.2 * S.flechas[i]]; } }
  if (marca) alb = [.55, .55, .52];
  // grafismos de luz pintados sobre el asfalto (toma p2 y p3)
  if (S.lineas) { const L = S.lineas; if (L.tu > 0 && distPoli(LIN_TU, x, z, L.tu) < .14) emit = [.5, 1.6, 3.2]; if (L.fu > 0 && distPoli(LIN_FU, x, z, L.fu) < .14) emit = [2.6, 2.6, 2.4];
    if (L.carril > 0 && r > RG.r1 && r < RG.ro) alb = alb.map((v, i) => v + [.12, .11, .06][i] * L.carril); }
  if (S.normal > 0 && r > RG.r1 && r < RG.ro) alb = alb.map((v, i) => v + [.14, .13, .08][i] * S.normal);
  if (S.equis > 0) { const e = S.equisPos, dx = x - e[0], dz = z - e[2], q = S.equis; if (Math.abs(dx) < 1.6 && Math.abs(dz) < 1.6) { const d1 = Math.abs(dx - dz) / 1.414, d2 = Math.abs(dx + dz) / 1.414; if (Math.min(d1, d2) < .16 && Math.max(Math.abs(dx), Math.abs(dz)) < 1.4 * q) emit = [4, .25, .2]; } }
  return { tipo: 'asfalto', alb, spec: marca ? .35 : .55, rough: marca ? 30 : 14, emit };
}
const brazoCerca = a => BRAZOS.some(b => Math.abs(((a - b + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) < .2);
function edificio(x, y, z, n) {
  const B = EDIF.reduce((a, b) => len(x - b.cx, z - b.cz) < len(x - a.cx, z - a.cz) ? b : a), c = Math.cos(B.rot), s = Math.sin(B.rot), dx = x - B.cx, dz = z - B.cz, lx = dx * c - dz * s, lz = dx * s + dz * c;
  if (y > B.h - .05) return { tipo: 'mate', alb: B.col.map(v => v * .55), spec: .1, rough: 8 };
  const u = Math.abs(n[0] * c - n[2] * s) > .7 ? lz : lx, piso = Math.floor(y / 3.2), fy = fr(y / 3.2), col = Math.floor(u / 2.6), fx = fr(u / 2.6);
  const ventana = piso >= 1 && fy > .3 && fy < .8 && fx > .22 && fx < .78, bajo = piso === 0 && fy > .15 && fy < .85 && fx > .1 && fx < .9;
  const g = .85 + .2 * vn(x * 3, y * 3, z * 3);
  if (ventana) { const luz = h1(B.id * 31.7 + piso * 7.3 + col * 3.1) > .62; return { tipo: 'vidrio', alb: [.04, .045, .05], refl: .5, F0: .06, emit: luz ? [1.2, .75, .38].map(v => v * (.6 + .5 * h1(col + piso))) : null }; }
  if (bajo) return { tipo: 'vidrio', alb: [.03, .03, .035], refl: .4, F0: .06, emit: h1(B.id + col) > .5 ? [.9, .7, .45] : null };
  return { tipo: 'mate', alb: B.col.map(v => v * g * .7), spec: .15, rough: 10 };
}
function materialCoche(x, y, z, m, n = [0, 1, 0]) {
  const K = m === 'fantasma' ? { H: S.fantasma.H, col: COLFU } : S.coches.reduce((a, b) => len(x - b.H.x, z - b.H.z) < len(x - a.H.x, z - a.H.z) ? b : a);
  if (m === 'fantasma') return { tipo: 'fantasma' };
  const [wx, wy, wz] = mundoACoche(K.H, x, y, z), lx = wx / ESC, ly = wy / ESC, lz = wz / ESC, col = K.col, inf = {}; sdCoche(lx, ly, lz, K.interior ? CABINA : null, inf); const ax = Math.abs(lx);
  if (inf.rueda) { const rr = len(ly - .34, Math.abs(lz) - 1.43); return rr < .2 && ax > .86 ? { tipo: 'metal', alb: [.3, .3, .32], spec: 1, rough: 90, refl: .4, metal: [.65, .66, .68] } : { tipo: 'mate', alb: [.02, .02, .022], spec: .2, rough: 20 }; }
  if (inf.esp) { if (lz > -.66 && Math.abs(ax - .99) < .085 && ly > .94 && ly < 1.06) { const sg = lx > 0 ? 1 : -1, nl = [sg * .34, 0, .94], c0 = Math.cos(K.H.yaw), s0 = Math.sin(K.H.yaw); return { tipo: 'espejo', alb: [.02, .02, .02], refl: .95, F0: .9, metal: [.92, .93, .95], nEsp: [nl[0] * c0 + nl[2] * s0, 0, -nl[0] * s0 + nl[2] * c0] }; } return { tipo: 'pintura', alb: col, spec: 1.2, rough: 260, refl: .3, coat: 1 }; }
  // faros (luz de cruce discreta), pilotos (más fuertes al frenar) e intermitentes naranjas
  const interm = K.interm && ((K.interm === 'd' && lx > .55) || (K.interm === 'i' && lx < -.55));
  if (lz < -2.18 && ly > .58 && ly < .76 && ax > .42 && ax < .86) return { tipo: 'vidrio', alb: [1, 1, 1], emit: interm && ax > .74 ? [6, 2.6, .3] : [1.1, 1.05, .95], refl: .3, F0: .05 };
  if (lz > 2.2 && ly > .7 && ly < .84 && ax < .88) return { tipo: 'mate', alb: [.3, 0, 0], emit: interm && ax > .74 ? [6, 2.6, .3] : K.freno ? [4.5, .15, .1] : [1.1, .05, .04], spec: 1, rough: 200 };
  if (ly > .93 && inf.cab < .015 && inf.cab <= inf.cuerpo + .02) { const pilar = (ax > .62 && lz < -.9 + 2.1 * (ly - .95) + .18) || (Math.abs(lz - .55) < .055 && ax > .6) || (ax > .6 && lz > 1.9 - 1.75 * (ly - .95) - .2) || ly > 1.385;
    if (!pilar && ly < 1.41) return { tipo: 'vidrio', alb: [.02, .025, .03], refl: .85, F0: .05, transp: K.interior ? .55 : 0 };
    if (K.interior && n[1] < -.4) return { tipo: 'mate', alb: [.28, .27, .25], spec: .05, rough: 6 };   // techo tapizado visto desde dentro
    return { tipo: 'pintura', alb: K.tu ? col : col, spec: 1.2, rough: 260, refl: .32, coat: 1 }; }
  if (ly < .4) return { tipo: 'mate', alb: [.025, .025, .027], spec: .3, rough: 30 };
  if (lz < -2.2 && ly > .4 && ly < .58 && ax < .56) { const placa = ax < .26 && ly < .5 && ly > .41; if (placa) return matricula(lx, ly, -1); return { tipo: 'mate', alb: fr(lx * 18) < .25 || fr(ly * 22) < .25 ? [.12, .12, .13] : [.01, .01, .012], spec: .6, rough: 60 }; }
  if (lz > 2.24 && ly > .48 && ly < .6 && ax < .26) return matricula(lx, ly, 1);
  if (ax > .86 && ly > .45 && ly < .93 && (Math.abs(lz + .08) < .008 || Math.abs(lz - .98) < .008 || Math.abs(ly - .46) < .006)) return { tipo: 'mate', alb: [.01, .005, .005], spec: .2, rough: 10 };
  if (ax > .86 && Math.abs(ly - .84) < .018 && (Math.abs(lz + .42) < .07 || Math.abs(lz - .58) < .07)) return { tipo: 'metal', alb: [.5, .5, .52], spec: 1.4, rough: 200, refl: .6, metal: [.8, .8, .82] };
  if (ly > .925 && ly < .95 && ax > .78) return { tipo: 'metal', alb: [.45, .45, .47], spec: 1.4, rough: 220, refl: .6, metal: [.8, .8, .82] };
  if (interm && ax > .86 && Math.abs(lz + 1.75) < .07 && Math.abs(ly - .74) < .03) return { tipo: 'mate', alb: [.3, .15, 0], emit: [6, 2.6, .3], spec: 1 };   // repetidor lateral
  return { tipo: 'pintura', alb: col, spec: 1.2, rough: 260, refl: .3, coat: 1 };
}
function materialInterior(x, y, z) {
  const K = S.coches.find(k => k.interior), [wx, wy, wz] = mundoACoche(K.H, x, y, z), lx = wx / ESC, ly = wy / ESC, lz = wz / ESC, inf = {}, o = { respira: .3 * Math.sin(S.t * 1.3), giroCab: S.giroCab || 0, foto: .3 * Math.sin(S.t * 2.6) };
  NOCAB ? sdInteriorSinCab(lx, ly, lz, o) : sdInterior(lx, ly, lz, o); sdInterior(lx, ly, lz, o, inf);
  if (inf.m === 'conductor') { const dh = NOCAB ? 1 : sdCabezaCond(lx, ly, lz, o);
    if (dh < .004) { const h = sdCabezaCond(lx, ly, lz, o, true); if (h.pelo) return { tipo: 'mate', alb: [.05, .03, .02], spec: .4, rough: 40 }; const cc = CB.cabezaColor(h.hx, h.hy, h.hz, CB.cabezaSDF(h.hx, h.hy, h.hz, true)[1], vn); return { tipo: 'piel', alb: cc.map(v => Math.pow(cl(v), 2.2) * .85), spec: .3, rough: 30, sss: 1 }; }
    const C = CONDUCTOR, dm = Math.min(sdEll(lx - (C.x + .165), ly - 1.086, lz + .355, .045, .05, .055), sdEll(lx - (C.x - .165), ly - 1.086, lz + .355, .045, .05, .055));
    if (dm < .008) return { tipo: 'piel', alb: [.5, .3, .22], spec: .25, rough: 25, sss: 1 };
    if (Math.abs(lx - C.x) < .2 && ly > 1.08 && ly < 1.14 && lz > .45) return { tipo: 'piel', alb: [.5, .3, .22], spec: .25, rough: 25, sss: 1 };
    return { tipo: 'mate', alb: [.12, .14, .17], spec: .15, rough: 10 }; }
  if (inf.m === 'salpicadero') { const pant = lz > -.62 && lz < -.5 && Math.abs(lx - CONDUCTOR.x) < .2 && ly > .9, flecha = S.salpi && Math.abs(lx - (CONDUCTOR.x + .14)) < .025 && lz > -.66 && lz < -.56 && ly > .93;
    return { tipo: 'mate', alb: [.025, .025, .027], spec: .3, rough: 20, emit: flecha ? [.4, 3.2, .6] : pant ? [.15, .45, .7] : null }; }
  if (inf.m === 'volante') return { tipo: 'mate', alb: [.02, .02, .02], spec: .5, rough: 40 };
  if (inf.m === 'retrovisor') return { tipo: 'espejo', alb: [.02, .02, .02], refl: .9, F0: .9, metal: [.85, .85, .85] };
  if (inf.m === 'foto') return { tipo: 'mate', alb: [.6, .5, .3], spec: .4, rough: 60 };
  if (inf.m === 'cuerda') return { tipo: 'mate', alb: [.4, .05, .05], spec: .1, rough: 8 };
  return { tipo: 'mate', alb: [.06, .055, .05], spec: .1, rough: 8 };
}

// ================================================================== LUZ, CIELO Y SOMBREADO
function cielo(dx, dy, dz) {
  const e = dy, sd = Math.max(0, dx * SOL[0] + dy * SOL[1] + dz * SOL[2]);
  const hz = [1.15, .62, .3], md = [.62, .55, .58], zn = [.2, .36, .66], k1 = ss(-.02, .12, e), k2 = ss(.1, .55, e);
  let c = [0, 1, 2].map(i => mix(mix(hz[i], md[i], k1), zn[i], k2));
  if (e < 0) c = c.map((v, i) => mix(v, [.42, .3, .22][i], ss(0, -.15, e)));
  c = c.map((v, i) => v + [1.4, .8, .35][i] * Math.pow(sd, 10) * .9 + [3, 2.2, 1.3][i] * Math.pow(sd, 90) * 1.2 + (sd > .9995 ? 30 : 0));
  if (e > .015) { const kk = 1 / (e + .06), nx = dx * kk, nz = dz * kk, n = fbm(nx * .25 + S.t * .004, 0, nz * .9, 4), cir = ss(.52, .78, n) * (1 - ss(.35, .6, e));
    const tono = [1.3, .7, .48].map((v, i) => mix(v, [.95, .85, .9][i], ss(.3, 1, 1 - sd))); c = c.map((v, i) => mix(v, tono[i] * (.6 + .9 * Math.pow(sd, 3)), cir * .75)); }
  return c;
}
const BRUMA = [.62, .42, .3];
function niebla(c, T, dy) { const k = 1 - Math.exp(-T * .0042 * (1 + .6 * cl(-dy * 3))); return c.map((v, i) => v + (BRUMA[i] - v) * k); }
function sombra(x, y, z, lx, ly, lz, maxT, k = 12, N = 22) { let res = 1, t = .05; for (let i = 0; i < N; i++) { const h = mapa(x + lx * t, y + ly * t, z + lz * t); res = Math.min(res, k * h / t); t += cl(h, .05, 4); if (res < .003 || t > maxT) break; } return cl(res); }
const SOMB = new Map();
// SOMB_CERCA (plano 5, la otra rotonda vista de cerca desde arriba): solo sombras de lo cercano (≤ 9 m), con pasos de sobra, para que no aparezca
// el borde en escalera de la sombra lejana de 22 pasos. El resto de planos conserva el cálculo con el que se renderizaron p1–p4.
let SOMB_CERCA = false;
function sombraCelda(ix, iz) { const k = ix * 100003 + iz; let st = SOMB.get(k);
  if (st === undefined) { SOLO_ESTATICO = true; st = sombra(ix / 10, .02, iz / 10, SOL[0], SOL[1], SOL[2], 110, 12, 64); SOLO_ESTATICO = false; if (SOMB.size > 4e6) SOMB.clear(); SOMB.set(k, st); }
  return st; }
function sombraSuelo(x, z) {   // sombra estática cacheada en celdas de 10 cm, interpolada (bilineal + suavizado) para que el borde no salga en escalera en planos cercanos
  const fx = x * 10, fz = z * 10, ix = Math.floor(fx), iz = Math.floor(fz); let ax = fx - ix, az = fz - iz; ax = ax * ax * (3 - 2 * ax); az = az * az * (3 - 2 * az);
  const a = sombraCelda(ix, iz), b = sombraCelda(ix + 1, iz), c = sombraCelda(ix, iz + 1), d = sombraCelda(ix + 1, iz + 1);
  const st = (a + (b - a) * ax) + ((c + (d - c) * ax) - (a + (b - a) * ax)) * az;
  let dyn = 1; for (const K of S.coches) { const dx = x - K.H.x, dz = z - K.H.z; if (dx * dx + dz * dz > 120) continue;   // sombra de los coches: solo cerca
    let res = 1, t = .05; for (let i = 0; i < 18; i++) { const px = x + SOL[0] * t, py = .02 + SOL[1] * t, pz = z + SOL[2] * t, [lx, ly, lz] = mundoACoche(K.H, px, py, pz), h = sdCoche(lx / ESC, ly / ESC, lz / ESC, null) * ESC; res = Math.min(res, 12 * h / t); t += cl(h, .05, 2); if (res < .003 || t > 14) break; }
    dyn = Math.min(dyn, cl(res)); }
  return Math.min(st, dyn); }
function oclusion(x, y, z, nx, ny, nz) { let o = 0, w = 1; for (let i = 1; i <= 3; i++) { const h = .06 + .14 * i, d = mapa(x + nx * h, y + ny * h, z + nz * h); o += (h - d) * w; w *= .6; } return cl(1 - 1.6 * o, .35, 1); }
function marchar(ox, oy, oz, dx, dy, dz, max, pasos = 90) { let t = .02; for (let i = 0; i < pasos; i++) { const d = mapa(ox + dx * t, oy + dy * t, oz + dz * t); if (d < .0015 * t + .001) return t; t += d * .9; if (t > max) break; }
  if (PLANO && dy < -1e-4) { const tp = -oy / dy; if (tp > 0 && tp < max) { PLANO = false; const r = marcharSuelo(ox, oy, oz, dx, dy, dz, tp); PLANO = true; return r; } } return -1; }
function marcharSuelo(ox, oy, oz, dx, dy, dz, tp) { return tp; }
function normal(x, y, z, e = .003) { const a = mapa(x + e, y - e, z - e), b = mapa(x - e, y - e, z + e), c = mapa(x - e, y + e, z - e), d = mapa(x + e, y + e, z + e), nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d, l = len(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l]; }
function iluminar(x, y, z, n, v, mat, prof, prim = false) {
  const [nx, ny, nz] = n; let c = [0, 0, 0];
  if (mat.emit && mat.alb[0] === 0 && mat.alb[1] === 0) return mat.emit.slice();
  const ao = prof && mat.tipo !== 'asfalto' ? oclusion(x, y, z, nx, ny, nz) : 1, sky = .5 + .5 * ny, bounce = .5 - .5 * ny;
  for (let i = 0; i < 3; i++) c[i] = mat.alb[i] * ([.2, .26, .4][i] * sky + [.24, .16, .1][i] * bounce * .6) * ao * 1.3;
  // sol bajo: difusa con sombra suave (larga) y brillo especular (lunas, carrocería, asfalto a contraluz)
  const ndl = nx * SOL[0] + ny * SOL[1] + nz * SOL[2], wrap = mat.sss ? .35 : 0, dif = cl((ndl + wrap) / (1 + wrap));
  if (dif > 0 || mat.spec) { const sh = mat.suelo ? sombraSuelo(x, z) : (prof || prim) ? sombra(x + nx * .02, y + ny * .02, z + nz * .02, SOL[0], SOL[1], SOL[2], 70) : 1;
    const hx = SOL[0] - v[0], hy = SOL[1] - v[1], hz = SOL[2] - v[2], hl = len(hx, hy, hz), sp = ndl > 0 ? Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hl), mat.rough || 20) * (mat.spec || 0) : 0;
    const fres = mat.tipo === 'asfalto' ? .4 + 2.5 * Math.pow(1 - Math.max(0, -(v[0] * nx + v[1] * ny + v[2] * nz)), 4) : 1;
    for (let i = 0; i < 3; i++) c[i] += (mat.alb[i] * dif + sp * fres * (mat.metal ? mat.metal[i] : 1) * .25) * SOLCOL[i] * sh; }
  // farolas encendidas (luz cálida cercana)
  for (const F of FAROLAS) { if (!S.lampOn(F)) continue; const p = [F.x - Math.cos(F.a) * 1.8, 7.9, F.z + Math.sin(F.a) * 1.8], lx = p[0] - x, ly = p[1] - y, lz = p[2] - z, d2 = lx * lx + ly * ly + lz * lz; if (d2 > 260) continue;
    const dd = Math.sqrt(d2), nd = cl((nx * lx + ny * ly + nz * lz) / dd); for (let i = 0; i < 3; i++) c[i] += mat.alb[i] * nd * [2.2, 1.5, .8][i] * 6 / (d2 + 2); }
  if (mat.emit) for (let i = 0; i < 3; i++) c[i] += mat.emit[i];
  return c;
}
function shade(sc, x, y, z, nx, ny, nz, dx, dy, dz, T) {
  let n = [nx, ny, nz];
  const _n = n, v = [dx, dy, dz], mat = material(x, y, z, n);
  if (mat.tipo === 'fantasma') {   // coche fantasma: translúcido azulado con borde brillante; se ve lo que hay detrás
    SIN_FANT = true; const o = [x + dx * .05, y + dy * .05, z + dz * .05], tt = marchar(o[0], o[1], o[2], dx, dy, dz, 200, 80); let bg;
    if (tt > 0) { const p = [o[0] + dx * tt, o[1] + dy * tt, o[2] + dz * tt], n2 = normal(...p, .006); bg = niebla(iluminar(...p, n2, v, material(...p, n2), false), T + tt, dy); } else bg = cielo(dx, dy, dz);
    SIN_FANT = false; const fres = Math.pow(1 - Math.abs(nx * dx + ny * dy + nz * dz), 2.5), a = S.fantasma.a;
    return bg.map((q, i) => mix(q, q * .6 + [.35, .7, 1.2][i] * (.25 + 1.6 * fres), a * .8)).concat([0, 0, 0]); }
  let c = iluminar(x, y, z, n, v, mat, T < 22, true);
  if (mat.nEsp) { [nx, ny, nz] = mat.nEsp; }
  if (mat.refl) {
    const rd = dx * nx + dy * ny + dz * nz, rx = dx - 2 * rd * nx, ry = dy - 2 * rd * ny, rz = dz - 2 * rd * nz, F0 = mat.F0 || .05, F = F0 + (1 - F0) * Math.pow(1 - Math.max(0, -rd), 5);
    const kr = mat.tipo === 'espejo' ? mat.refl : mat.refl * F * (mat.coat ? 1.4 : 1);
    if (kr > .01 && T > 35 && mat.tipo !== 'espejo') { const rc = cielo(rx, ry, rz), tint = mat.metal || [1, 1, 1]; for (let i = 0; i < 3; i++) c[i] += rc[i] * kr * tint[i] * .7; }   // lejos: reflejo del cielo, sin trazar
    else if (kr > .01) { const ox = x + nx * .02, oy = y + ny * .02, oz = z + nz * .02, tr = marchar(ox, oy, oz, rx, ry, rz, mat.tipo === 'espejo' ? 120 : 50, mat.tipo === 'espejo' ? 90 : 34); let rc;
      if (tr > 0) { const px = ox + rx * tr, py = oy + ry * tr, pz = oz + rz * tr, n2 = py < .002 ? [0, 1, 0] : normal(px, py, pz, .01), m2 = material(px, py, pz, n2); rc = m2.tipo === 'fantasma' ? cielo(rx, ry, rz) : niebla(iluminar(px, py, pz, n2, [rx, ry, rz], m2, false), tr, ry); }
      else rc = cielo(rx, ry, rz);
      const tint = mat.metal || [1, 1, 1]; for (let i = 0; i < 3; i++) c[i] = c[i] * (mat.tipo === 'espejo' ? .1 : 1) + rc[i] * kr * tint[i]; } }
  if (mat.tipo === 'vidrio' && mat.transp) { const ox = x + dx * .03, oy = y + dy * .03, oz = z + dz * .03; NOVIDRIO = true; const tr = marchar(ox, oy, oz, dx, dy, dz, 4, 60); let ic = [0, 0, 0];
    if (tr > 0) { const px = ox + dx * tr, py = oy + dy * tr, pz = oz + dz * tr, n2 = normal(px, py, pz, .002), m2 = material(px, py, pz, n2); if (m2.tipo !== 'vidrio') ic = iluminar(px, py, pz, n2, v, m2, true); }
    NOVIDRIO = S.novidrio; for (let i = 0; i < 3; i++) c[i] += ic[i] * mat.transp * .9; }
  c = niebla(c, T, dy);
  return [c[0], c[1], c[2], 0, 0, 0];
}

// ================================================================== PREPARACIÓN DEL FOTOGRAMA
function prepara(t) {
  const q = tomaDe(t), u = t - q.t0, P = plan(q, u);
  S = { t, q, u, coches: P.coches, cam: P.cam, alt: !!P.alt, flechas: P.flechas, lineas: P.lineas, normal: P.normal || 0, equis: P.equis || 0, equisPos: P.equisPos, fantasma: P.fantasma || null,
    giroCab: P.giroCab || 0, salpi: !!P.salpi, novidrio: !!P.novidrio, lampOn: P.lamp, chispas: !!P.chispas };
  NOVIDRIO = S.novidrio; NOCAB = !!P.nocab;
  if (SOMB_CERCA !== S.alt) { SOMB_CERCA = S.alt; SOMB.clear(); }
  S.particulas = P.chispas ? (() => { const k = P.chispas.u, p0 = P.chispas.p, r = []; for (let i = 0; i < 30; i++) { const a = h1(i * 3.1) * 6.28, sp = 5 * (.4 + h1(i * 1.9)), vy = (.3 + .7 * h1(i * 7.7)) * sp;
      r.push({ p: [p0[0] + Math.cos(a) * sp * .5 * k, Math.max(.02, p0[1] + vy * k - 4.9 * k * k), p0[2] + Math.sin(a) * sp * .5 * k], r: .016, vida: 1 - ss(.25, .6, k) }); } return r; })() : null;
  return { t, eye: P.cam.eye, target: P.cam.target, up: P.cam.up, fov: P.cam.fov, far: 900, pasos: 260, plano: { y: 0, ancho: 900 }, post: { lluvia: 0, bloom: .9, rayas: 0, grado: 'dorado' } };
}
// comprobación de solapes: cajas orientadas de los coches (4,2 × 1,64 m) por fotograma
function solapes(fps = 30) { const out = [];
  for (const q of TOMAS) for (let u = 0; u < q.t1 - q.t0 + MARGEN; u += 1 / fps) { const P = plan(q, u), C = P.coches.concat(P.fantasma ? [] : []);
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) { const pen = penetracion(C[i].H, C[j].H); if (pen > 0) out.push({ toma: q.id, u: +u.toFixed(3), pen: +pen.toFixed(3) }); } }
  return out; }


module.exports = {
  info: { seg: TOMAS[TOMAS.length - 1].t1, w: 720, h: 1280 }, TOMAS, MARGEN, P1,
  prepara,
  map: (sc, x, y, z) => mapa(x, y, z),
  cielo: (sc, dx, dy, dz) => cielo(dx, dy, dz),
  shade: (sc, ...a) => shade(sc, ...a),
  plano: v => { PLANO = v; }, solapes, choque, _S: () => S,
};
