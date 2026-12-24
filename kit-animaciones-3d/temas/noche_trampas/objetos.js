'use strict';
/* OBJETOS DE LA NOCHE (SDF en METROS), reutilizables: cosas tiradas en la calzada (neumático, caja de cartón, rama), arbusto con «ojos»
   que reflejan los faros, árbol, linterna en la mano y siluetas que hacen señas o se asoman (sobre temas/choque_trasero/silueta.js).
   Cada objeto: { tipo, p: [x, y, z] (apoyo en el suelo), yaw, tilt, s (escala), caja: AABB de mundo, f(x,y,z) -> d (mundo), mat(q, n) -> material }
   Los materiales siguen el contrato de cgi.iluminar: { alb, spec, rough, coat, emit }.
     neumatico({ x, z, yaw, tilt })      tumbado en el asfalto (tilt: inclinado, apoyado por un lado)
     caja({ x, z, yaw, s })               caja de cartón algo chafada, con cinta
     rama({ x, z, yaw, largo })           rama seca con ramitas, cruzada en el carril
     arbusto({ x, z, r, alto, sem })      mata redondeada de hojas oscuras (desplazamiento por ruido 3D)
     arbol({ x, z, alto, sem })           tronco y copa de varias masas
     ojos(arb, { lado, sep, alto })       dos puntos de luz (reflejo de los faros) en la cara del arbusto hacia la carretera
     linterna(F, objetivo)                linterna en la mano derecha de la figura F apuntando al objetivo -> { obj, luz, halo }
     senas(op)                            silueta que hace señas con el brazo derecho alzado (op de silueta.figura + agita, t) */
const SI = require('../choque_trasero/silueta.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a)), nrm = a => mul(a, 1 / (len(a) || 1));
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
function box3(dx, dy, dz) { const mx = dx > 0 ? dx : 0, my = dy > 0 ? dy : 0, mz = dz > 0 ? dz : 0; return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(dx, dy, dz), 0); }
const rbox = (x, y, z, bx, by, bz, r) => box3(Math.abs(x) - bx + r, Math.abs(y) - by + r, Math.abs(z) - bz + r) - r;
function capsula(p, a, b, ra, rb) { const pa = sub(p, a), ba = sub(b, a), h = cl(dot(pa, ba) / (dot(ba, ba) || 1e-9)); return len(sub(pa, mul(ba, h))) - mix(ra, rb, h); }
const h3 = (x, y, z) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
function n3(x, y, z) { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let fx = x - ix, fy = y - iy, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const a = (i, j, k) => h3(ix + i, iy + j, iz + k);
  return mix(mix(mix(a(0, 0, 0), a(1, 0, 0), fx), mix(a(0, 1, 0), a(1, 1, 0), fx), fy), mix(mix(a(0, 0, 1), a(1, 0, 1), fx), mix(a(0, 1, 1), a(1, 1, 1), fx), fy), fz); }
// marco local: yaw alrededor de Y y tilt alrededor del eje X local
function marco(o) { const cy = Math.cos(o.yaw || 0), sy = Math.sin(o.yaw || 0), ct = Math.cos(o.tilt || 0), st = Math.sin(o.tilt || 0), p = o.p;
  return { aLocal: q => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], lx = dx * cy - dz * sy, lz = dx * sy + dz * cy; return [lx, dy * ct + lz * st, lz * ct - dy * st]; } }; }
const cajaDe = (p, rx, ry, rz) => [p[0] - rx, p[1] - 0.02, p[2] - rz, p[0] + rx, p[1] + ry, p[2] + rz];

// ---------------------------------------------------------------- neumático tumbado (radio 0,32, ancho 0,2): goma con dibujo y llanta hueca
function neumatico(op) { const o = { tipo: 'neumatico', yaw: op.yaw || 0, tilt: op.tilt || 0, p: [op.x, 0.1 + 0.3 * Math.abs(Math.sin(op.tilt || 0)), op.z] }, M = marco(o);
  o.f = (x, y, z) => { const l = M.aLocal([x, y, z]), r = Math.hypot(l[0], l[2]), a = Math.atan2(l[2], l[0]);
    const dib = r > 0.3 ? 0.006 * sm(0.3, -0.3, Math.cos(a * 34) * 0.6 + Math.sin(l[1] * 40)) : 0;
    return rbox(r - 0.262, l[1], 0, 0.062, 0.1, 9, 0.035) + dib; };
  o.mat = (q, n) => { const l = M.aLocal(q), r = Math.hypot(l[0], l[2]); const polvo = 0.8 + 0.4 * n3(q[0] * 20, q[1] * 20, q[2] * 20);
    return r > 0.305 ? { alb: [0.05 * polvo, 0.05 * polvo, 0.052 * polvo], spec: 0.35, rough: 12 } : { alb: [0.07 * polvo, 0.068 * polvo, 0.07 * polvo], spec: 0.5, rough: 18 }; };
  o.caja = cajaDe([op.x, 0, op.z], 0.42, 0.45, 0.42); return o; }
// ---------------------------------------------------------------- caja de cartón (0,55 × 0,38 × 0,42), un poco chafada, con cinta
function caja(op) { const s = op.s || 1, o = { tipo: 'caja', yaw: op.yaw || 0, p: [op.x, 0, op.z] }, M = marco(o);
  o.f = (x, y, z) => { const l = M.aLocal([x, y, z]), ch = 0.03 * sm(0.1, 0.27, l[0] / s) * sm(0.25, 0.38, l[1] / s);
    return rbox(l[0], l[1] - 0.19 * s + ch * 0.5, l[2], 0.275 * s, 0.19 * s - ch * 0.5, 0.21 * s, 0.012) + 0.004 * n3(l[0] * 30, l[1] * 30, l[2] * 30); };
  o.mat = (q, n) => { const l = M.aLocal(q), cinta = Math.abs(l[2]) < 0.035 * s && l[1] > 0.3 * s, k = 0.85 + 0.25 * n3(q[0] * 9, q[1] * 9, q[2] * 9);
    return cinta ? { alb: [0.42, 0.38, 0.3], spec: 0.9, rough: 60, coat: 0.2 } : { alb: [0.33 * k, 0.22 * k, 0.12 * k], spec: 0.08, rough: 6 }; };
  o.caja = cajaDe(o.p, 0.42 * s, 0.45 * s, 0.42 * s); return o; }
// ---------------------------------------------------------------- rama seca cruzada (tronco curvado con 5 ramitas)
function rama(op) { const L = op.largo || 2.4, o = { tipo: 'rama', yaw: op.yaw || 0, p: [op.x, 0, op.z] }, M = marco(o);
  const eje = [[-L / 2, 0.07, 0], [-L / 6, 0.09, 0.08], [L / 6, 0.08, -0.05], [L / 2, 0.05, 0.03]], R0 = [0.075, 0.06, 0.045, 0.028];
  const ram = []; for (let i = 0; i < 6; i++) { const u = 0.1 + 0.8 * i / 5, k = Math.min(2, Math.floor(u * 3)), f = u * 3 - k, a = eje[k], b = eje[k + 1], base = [mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)];
    const s = i % 2 ? 1 : -1, lr = 0.35 + 0.35 * h3(i, 1, 2); ram.push([base, add(base, [lr * 0.55, 0.08 + 0.25 * h3(i, 3, 1), s * lr])]); }
  o.f = (x, y, z) => { const l = M.aLocal([x, y, z]); let d = 9; for (let k = 0; k < 3; k++) d = smin(d, capsula(l, eje[k], eje[k + 1], R0[k], R0[k + 1]), 0.03);
    for (const [a, b] of ram) d = smin(d, capsula(l, a, b, 0.022, 0.008), 0.02); return d + 0.004 * n3(l[0] * 25, l[1] * 25, l[2] * 25); };
  o.mat = (q, n) => { const k = 0.75 + 0.45 * n3(q[0] * 14, q[1] * 40, q[2] * 14); return { alb: [0.16 * k, 0.11 * k, 0.07 * k], spec: 0.1, rough: 8 }; };
  o.caja = cajaDe(o.p, L / 2 + 0.8, 0.55, L / 2 + 0.8); return o; }
// ---------------------------------------------------------------- arbusto: mata de hojas oscuras con volumen irregular
function arbusto(op) { const r = op.r || 0.9, hA = op.alto || 1.0, sem = op.sem || 1, o = { tipo: 'arbusto', p: [op.x, 0, op.z], yaw: 0 };
  const lob = []; for (let i = 0; i < 5; i++) { const a = i * 2.4 + sem, rr = r * (0.45 + 0.25 * h3(sem, i, 3)); lob.push([op.x + Math.cos(a) * r * 0.45, hA * (0.45 + 0.25 * h3(i, sem, 7)), op.z + Math.sin(a) * r * 0.45, rr]); }
  o.f = (x, y, z) => { let d = 9; for (const L of lob) d = smin(d, Math.hypot(x - L[0], (y - L[1]) * 1.25, z - L[2]) - L[3], 0.35);
    d = Math.max(d, -y); if (d > 0.25) return d - 0.08; return d + 0.09 * (n3(x * 4.5 + sem, y * 4.5, z * 4.5) - 0.5) + 0.04 * (n3(x * 13, y * 13 + sem, z * 13) - 0.5); };
  o.mat = (q, n) => { const k = 0.6 + 0.7 * n3(q[0] * 11, q[1] * 11, q[2] * 11), seca = n3(q[0] * 2 + sem, q[1] * 2, q[2] * 2);
    return { alb: [mix(0.035, 0.09, seca) * k, mix(0.06, 0.075, seca) * k, mix(0.022, 0.035, seca) * k], spec: 0.25, rough: 12 }; };
  o.caja = [op.x - r * 1.6, -0.02, op.z - r * 1.6, op.x + r * 1.6, hA * 1.6, op.z + r * 1.6]; return o; }
// ---------------------------------------------------------------- árbol: tronco y copa (siluetas de fondo; tapan al coche escondido)
function arbol(op) { const H = op.alto || 6, sem = op.sem || 1, o = { tipo: 'arbol', p: [op.x, 0, op.z], yaw: 0 };
  const cop = []; for (let i = 0; i < 6; i++) { const a = i * 1.9 + sem; cop.push([op.x + Math.cos(a) * 1.1 * h3(i, sem, 1), H * (0.62 + 0.25 * h3(sem, i, 2)), op.z + Math.sin(a) * 1.1 * h3(i, 2, sem), H * (0.17 + 0.08 * h3(i, i, sem))]); }
  o.f = (x, y, z) => { const tr = capsula([x, y, z], [op.x, 0, op.z], [op.x + 0.15, H * 0.7, op.z], 0.2, 0.11); let d = tr;
    for (const C of cop) d = Math.min(d, Math.hypot(x - C[0], (y - C[1]) * 1.15, z - C[2]) - C[3] + 0.25 * (n3(x * 2.2 + sem, y * 2.2, z * 2.2) - 0.5)); return d; };
  o.mat = (q, n) => { const tr = Math.hypot(q[0] - op.x, q[2] - op.z) < 0.3 && q[1] < H * 0.55, k = 0.6 + 0.6 * n3(q[0] * 7, q[1] * 7, q[2] * 7);
    return tr ? { alb: [0.07 * k, 0.055 * k, 0.04 * k], spec: 0.05, rough: 5 } : { alb: [0.03 * k, 0.045 * k, 0.02 * k], spec: 0.15, rough: 8 }; };
  o.caja = [op.x - 3.5, -0.02, op.z - 3.5, op.x + 3.5, H * 1.3, op.z + 3.5]; return o; }
// ---------------------------------------------------------------- ojos: dos puntos de luz en la cara del arbusto que mira a la carretera (reflejo de los faros)
function ojos(arb, op = {}) { const lado = op.lado == null ? -1 : op.lado, sep = op.sep || 0.07, y = op.alto || 0.55, B = arb.caja, cx = (B[0] + B[3]) / 2, cz = (B[2] + B[5]) / 2;
  let x = cx; for (let i = 0; i < 60; i++) { const d = arb.f(x, y, cz); if (d > 0.005) break; x += lado * 0.03; }   // el borde de la mata hacia la carretera
  x -= lado * 0.04; const g = op.giro || 0; return [[x, y, cz - sep / 2 + g], [x, y, cz + sep / 2 + g]]; }
// ---------------------------------------------------------------- silueta que hace señas: brazo derecho alzado que se agita (op.agita 0..1)
function senas(op) { const F = SI.figura(op), ag = op.agita == null ? 1 : op.agita, t = op.t || 0, yaw = op.yaw || 0, c = Math.cos(yaw), s = Math.sin(yaw);
  const W = l => [l[0] * c + l[2] * s, l[1], -l[0] * s + l[2] * c];   // giro local -> mundo (sin traslación)
  const sh = F.segs[5][0], sw = Math.sin(t * 7.5) * ag, cod = add(sh, W([0.12 + 0.05 * sw, 0.22, 0.12])), man = add(cod, W([0.1 + 0.22 * sw, 0.22, 0.08]));
  F.segs[5] = [sh, cod, 0.058, 0.048, 'cuerpo']; F.segs[6] = [cod, man, 0.046, 0.04, 'cuerpo']; F.mano = man; F.antebrazo = nrm(sub(man, cod));
  for (let k = 0; k < 3; k++) { F.caja[k] = Math.min(F.caja[k], man[k] - 0.3); F.caja[k + 3] = Math.max(F.caja[k + 3], man[k] + 0.3); } return F; }
// ---------------------------------------------------------------- linterna en la mano: cuerpo negro, lente encendida, foco hacia el objetivo
function linterna(F, objetivo, op = {}) { const m = F.mano || F.segs[6][1], dir = nrm(sub(objetivo, m)), a = add(m, mul(dir, -0.05)), b = add(m, mul(dir, 0.13)), I = op.i == null ? 1 : op.i;
  const obj = { tipo: 'linterna', p: m, f: (x, y, z) => capsula([x, y, z], a, b, 0.019, 0.025), caja: [m[0] - 0.25, m[1] - 0.25, m[2] - 0.25, m[0] + 0.25, m[1] + 0.25, m[2] + 0.25],
    mat: q => dot(sub(q, b), dir) > -0.012 ? { alb: [0.9, 0.9, 0.85], emit: [6 * I, 5.8 * I, 5.2 * I] } : { alb: [0.02, 0.02, 0.022], spec: 0.9, rough: 60, coat: 0.3 } };
  const p = add(b, mul(dir, 0.03)); return { obj, p, dir, halo: { p, c: [1, 0.97, 0.88], i: 1.6 * I, r: 0.05, raya: true, corona: 6, tol: 0.2 }, luz: { p, d: dir, c: [14 * I, 13.5 * I, 12 * I] } }; }
module.exports = { neumatico, caja, rama, arbusto, arbol, ojos, senas, linterna, n3 };
