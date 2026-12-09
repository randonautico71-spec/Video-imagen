'use strict';
/* PLAN DEL REVENTÓN: 13 planos, cada uno un clip independiente con margen (0,5 s antes en los de acción y 1,5 s después).
   El tiempo del clip es τ (0 = primer fotograma); la acción nominal va de M0 a M0 + dur. Cada plano lee su escenario de la
   simulación (fisica.js) con su propio reloj de simulación sT(τ) (P7 con cámara lenta 0,35× durante el vuelco).
   plano(n, τ) -> P para cgi.trazar/post (o para interior.js si P.interior). PLANOS[n] = { dur, m0, m1, nombre, clave(s del clip), calidad } */
const F = require('./fisica.js'), E = require('./cgi.js'), CO = require('./coche.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const h1 = x => fract(Math.sin(x * 91.3 + 7.1) * 43758.5453);
const ROJO = [0.62, 0.025, 0.02];
const PINT = [[0.82, 0.84, 0.87], [0.08, 0.22, 0.55], [0.05, 0.05, 0.06], [0.5, 0.52, 0.56], [0.85, 0.55, 0.08], [0.05, 0.38, 0.36], [0.3, 0.2, 0.5], [0.7, 0.7, 0.68], [0.15, 0.4, 0.12], [0.9, 0.85, 0.7]];
// ------------------------------------------------------------------ simulaciones (una vez)
const SIM = {}; const sim = (n, extra) => { const k = n + JSON.stringify(extra || {}); if (!SIM[k]) SIM[k] = F.simular(Object.assign(F.ESC[n](), extra || {})); return SIM[k]; };
// ------------------------------------------------------------------ coche a partir de una muestra de la simulación
function cocheDe(e, op = {}) {
  const rev = e.reventon || 0, vu = !!e.enVuelco, roll = vu ? e.roll : e.roll + 0.028 * rev, pitch = vu ? 0 : e.pitch + 0.012 * rev;
  const comp = vu ? [0, 0, 0, 0] : CO.RUEDAS.map(([wx, wz]) => wx * Math.sin(roll) + wz * Math.sin(pitch));
  const giro = e.giro.slice(), w = e.w.slice();
  return { x: e.x, z: e.z, yaw: e.yaw, roll, pitch, alt: e.alt || 0, color: op.color || ROJO, simple: op.simple,
    E: { giro, w, dir: e.dir || 0, comp, reventon: rev, tiras: -giro[1] * 1.0 + 0.4, freno: op.freno != null ? op.freno : (e.freno > 0.05 ? cl(e.freno * 1.6) : 0),
      intermit: op.intermit || {}, cruce: 0, abolla: op.abolla || 0, cristalesRotos: op.rotos || 0 } };
}
// tráfico lejano: 3–4 coches y un camión, lejos del héroe (nadie cerca en el trompo ni en el vuelco)
function trafico(zRef, sT, op = {}) { const L = [], d = op.lejos || 170;
  L.push({ x: 1.75, z: zRef + d + 31 * sT * 0.0 + 60, yaw: 0, color: PINT[1], simple: true });
  L.push({ x: 5.25, z: zRef + d + 140, yaw: 0, tipo: 'camion', color: [0.92, 0.92, 0.94] });
  for (let i = 0; i < 3; i++) { const z = zRef + 260 - ((sT * 33 + i * 140) % 520); L.push({ x: -12.25 - (i % 2) * 3.5, z, yaw: Math.PI, color: PINT[(i * 3 + 2) % PINT.length], simple: true }); }
  return L.map(c => Object.assign({ roll: 0, pitch: 0, alt: 0, E: {} }, c)); }
// marcas negras: segmentos entre huellas consecutivas de la misma rueda hasta el instante sT
function marcasDe(S, sT, op = {}) { const out = [], ult = {}; for (const m of S.marcas) { if (m.t > sT) break; const p = ult[m.k];
  if (p && Math.hypot(m.x - p.x, m.z - p.z) < 0.8 && m.t - p.t < 0.05) out.push({ a: [p.x, p.z], b: [m.x, m.z], w: 0.1, int: cl(m.int * (op.k || 0.9)), k: m.k }); ult[m.k] = m; }
  return out; }
// partículas deterministas
const PART = { humo: [0.95, 0.95, 0.97], polvo: [0.72, 0.6, 0.45], goma: [0.03, 0.03, 0.03], grava: [0.32, 0.28, 0.23], cristal: [2.2, 2.3, 2.4] };
function estallido(S, sT, out) {   // reventón: trozos de goma, polvo y un soplo de aire con suciedad que sale del flanco
  const tb = S.o.tb, a = sT - tb; if (a < 0 || a > 2.2) return; const e0 = S.en(tb), c = Math.cos(e0.yaw), s = Math.sin(e0.yaw), wx = e0.x + CO.RUEDAS[1][0] * c + CO.RUEDAS[1][1] * s, wz = e0.z + CO.RUEDAS[1][1] * c - CO.RUEDAS[1][0] * s;
  const v0 = e0.v;
  for (let i = 0; i < 22; i++) { const r1 = h1(i * 3.1), r2 = h1(i * 7.7), r3 = h1(i * 1.3), vx = 1.5 + 5 * r1, vy = 1 + 3.5 * r2, vz = v0 * (0.75 + 0.2 * r3), aa = Math.min(a, 0.8);
    const y = 0.25 + vy * aa - 4.9 * aa * aa; if (y < 0) continue; out.push({ p: [wx + 0.1 + vx * aa, y, wz + vz * aa], r: 0.012 + 0.022 * h1(i * 9.9), col: PART.goma, a: 1, tipo: 'trozo', sem: i }); }
  for (let i = 0; i < 26; i++) { const r1 = h1(i * 5.3 + 1), r2 = h1(i * 2.9 + 2), r3 = h1(i * 4.1 + 3), aa = a;
    const p = [wx + 0.25 + (0.6 + 1.6 * r1) * Math.sqrt(aa), 0.2 + 0.7 * r2 * Math.sqrt(aa) + 0.1 * aa, wz + v0 * (1 - Math.exp(-aa * 9)) / 9 * (0.5 + 0.5 * r3) + (r3 - 0.5) * 0.6];
    out.push({ p, r: 0.12 + 0.75 * Math.sqrt(aa) * (0.6 + 0.6 * r1), col: PART.polvo, a: 0.38 * Math.exp(-aa * 2.2) * sm(0, 0.04, aa), tipo: 'polvo', sem: i * 1.7 }); } }
function humoNeumaticos(S, sT, out, op = {}) {   // humo de goma de las marcas recientes (trompo)
  let n = 0; for (let i = 0; i < S.marcas.length; i += 9) { const m = S.marcas[i]; if (m.t > sT) break; const a = sT - m.t; if (a > 2.6 || m.int < (op.min || 0.55)) continue;
    const r1 = h1(i * 0.37), r2 = h1(i * 0.91); out.push({ p: [m.x + (r1 - 0.5) * a * 1.2, 0.18 + a * (0.35 + 0.3 * r2), m.z + (r2 - 0.5) * a * 1.2], r: 0.25 + a * 0.9, col: PART.humo, a: 0.22 * Math.exp(-a * 1.1) * sm(0, 0.08, a) * (op.k || 1), tipo: 'humo', sem: i * 0.13 }); if (++n > 420) break; } }
function polvoVuelco(S, sT, out) {   // grava y polvo al clavarse, en cada golpe y estallido de cristales
  const tg = S.ev.grava; if (tg == null || sT < tg) return; const golpes = [tg].concat(S.ev.impactos || []);
  golpes.forEach((t0, g) => { const a = sT - t0; if (a < 0 || a > 4) return; const e = S.en(t0), big = g === 0 ? 1.4 : 1;
    for (let i = 0; i < 30; i++) { const r1 = h1(i * 3.3 + g * 17), r2 = h1(i * 1.9 + g * 7), r3 = h1(i * 5.7 + g * 3);
      out.push({ p: [e.x + (r1 - 0.5) * 3 + a * (1.5 * (r1 - 0.3)), 0.2 + a * (0.5 + 0.6 * r2) * big, e.z + (r3 - 0.5) * 3 + a * 2.5 * r3], r: (0.4 + 1.6 * Math.sqrt(a) * (0.5 + r2)) * big, col: PART.polvo, a: 0.5 * Math.exp(-a * 0.75) * sm(0, 0.05, a), tipo: 'polvo', sem: i + g * 40 }); }
    for (let i = 0; i < 40; i++) { const r1 = h1(i * 2.1 + g * 5), r2 = h1(i * 6.3 + g), r3 = h1(i * 3.9 + g * 9), aa = Math.min(a, 1.3), y = 0.2 + (2 + 4 * r2) * aa - 4.9 * aa * aa; if (y < 0) continue;
      out.push({ p: [e.x + (r1 - 0.5) * 2 + (r1 - 0.5) * 6 * aa, y, e.z + (r3 - 0.5) * 2 + 5 * r3 * aa], r: 0.02 + 0.03 * r3, col: PART.grava, a: 1, tipo: 'trozo', sem: i }); }
    if (g === 1) for (let i = 0; i < 60; i++) { const r1 = h1(i * 4.4), r2 = h1(i * 8.8), r3 = h1(i * 2.2), aa = Math.min(a, 1.0), y = 0.9 + (1 + 3 * r2) * aa - 4.9 * aa * aa; if (y < 0) continue;
      out.push({ p: [e.x + (r1 - 0.5) * 5 * aa, y, e.z + 1 + (r3 - 0.5) * 5 * aa], r: 0.012 + 0.012 * r3, col: PART.cristal, a: 0.9 * (h1(i + Math.floor(sT * 30)) > 0.4 ? 1 : 0.3), tipo: 'trozo', sem: i }); } }); }
function surcoVuelco(S, sT) {   // surco en la grava y huellas de cada golpe
  const out = [], tg = S.ev.grava; if (tg == null || sT < tg) return out; let prev = null;
  for (let t = tg; t <= Math.min(sT, tg + 0.7); t += 0.02) { const e = S.en(t), c = Math.cos(e.yaw), s = Math.sin(e.yaw), pts = [-1.4, 1.4].map(lz => [e.x - 0.85 * c + lz * s, e.z + 0.85 * s + lz * c]);
    if (prev) pts.forEach((p, i) => out.push({ a: prev[i], b: p, w: 0.22, int: 0.9, k: 9 + i })); prev = pts; }
  for (const ti of (S.ev.impactos || [])) if (ti <= sT) { const e = S.en(ti); out.push({ a: [e.x - 1.2, e.z - 0.6], b: [e.x + 1.2, e.z + 0.6], w: 0.7, int: 0.7, k: 20 }); }
  return out; }
// flechas de fuerza (P3): una por rueda, hacia atrás (la de la reventada larga y roja) + flecha curva de guiñada
function flechas(c, k) { const M = E.marcoCoche(c), Y = 0.03, out = [];
  const W = (lx, lz) => { const q = E.aMundo(M, [lx, 0, lz]); return [q[0], Y, q[2]]; };
  const flecha = (x0, z0, x1, z1, ancho, col, a) => { const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, px = -uz, pz = ux, cab = Math.min(L * 0.45, ancho * 2.6), xc = x1 - ux * cab, zc = z1 - uz * cab;
    const P = (x, z) => W(x, z); return { col, a, tris: [[P(x0 + px * ancho / 2, z0 + pz * ancho / 2), P(xc + px * ancho / 2, zc + pz * ancho / 2), P(xc - px * ancho / 2, zc - pz * ancho / 2)], [P(x0 + px * ancho / 2, z0 + pz * ancho / 2), P(xc - px * ancho / 2, zc - pz * ancho / 2), P(x0 - px * ancho / 2, z0 - pz * ancho / 2)],
      [P(xc + px * ancho * 1.25, zc + pz * ancho * 1.25), P(x1, z1), P(xc - px * ancho * 1.25, zc - pz * ancho * 1.25)]] }; };
  CO.RUEDAS.forEach(([wx, wz], i) => { const rev = i === 1, L = (rev ? 2.6 : 0.85) * k, sx = wx + Math.sign(wx) * 0.32; out.push(flecha(sx, wz, sx, wz - L, rev ? 0.2 : 0.13, rev ? [2.2, 0.12, 0.08] : [1.9, 1.9, 1.9], sm(0, 0.15, k))); });
  // guiñada: arco delante del coche que gira hacia la derecha
  const g = sm(0.45, 1, k); if (g > 0) { const R = 2.6, n = 10, a0 = -0.15, a1 = a0 + 1.0 * g, col = [2.3, 1.5, 0.15], out2 = { col, a: 1, tris: [] }, wa = 0.11;
    for (let i = 0; i < n; i++) { const t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n, p = (t, r) => W(Math.sin(t) * r, 0.2 + Math.cos(t) * r);
      out2.tris.push([p(t0, R - wa), p(t1, R - wa), p(t1, R + wa)], [p(t0, R - wa), p(t1, R + wa), p(t0, R + wa)]); }
    const p = (t, r) => W(Math.sin(t) * r, 0.2 + Math.cos(t) * r); out2.tris.push([p(a1, R - wa * 2.6), p(a1 + 0.22, R), p(a1, R + wa * 2.6)]); out.push(out2); }
  return out; }
// cámara: suavizado de una trayectoria (seguimiento con retardo)
const look = (pos, mira, fov) => ({ pos, mira, fov });
const sacudida = (t, a) => [a * (Math.sin(t * 7.1) * 0.6 + Math.sin(t * 12.7 + 1) * 0.4), a * (Math.sin(t * 9.3 + 2) * 0.6 + Math.sin(t * 15.1) * 0.4), 0];
// ------------------------------------------------------------------ planos
const PLANOS = {
  1: { nombre: 'persecucion_reventon', dur: 2.0, m0: 0.5, calidad: 'exacto' },
  2: { nombre: 'inserto_rueda_velocimetro', dur: 2.6, m0: 0.5, calidad: 'exacto' },
  3: { nombre: 'cenital_fuerzas', dur: 5.6, m0: 0.5, calidad: 'rapido' },
  4: { nombre: 'inserto_freno', dur: 2.2, m0: 0.5, calidad: 'medio' },
  5: { nombre: 'trompo', dur: 4.0, m0: 0.5, calidad: 'exacto' },
  6: { nombre: 'inserto_volantazo', dur: 2.0, m0: 0.5, calidad: 'medio' },
  7: { nombre: 'vuelco', dur: 6.2, m0: 0.5, calidad: 'exacto' },
  8: { nombre: 'veinte_coches', dur: 4.0, m0: 0.5, calidad: 'rapido' },
  9: { nombre: 'desliz_arcen', dur: 4.0, m0: 0.5, calidad: 'rapido' },
  10: { nombre: 'interior_correcto', dur: 3.0, m0: 0.0, calidad: 'medio' },
  11: { nombre: 'persecucion_correcto', dur: 4.0, m0: 0.0, calidad: 'medio' },
  12: { nombre: 'emergencias_arcen', dur: 2.4, m0: 0.5, calidad: 'medio' },
  13: { nombre: 'final_arcen', dur: 4.4, m0: 0.0, calidad: 'exacto' } };
for (const n in PLANOS) { const p = PLANOS[n]; p.m1 = 1.5; p.total = +(p.m0 + p.dur + p.m1).toFixed(2); }
// reloj de P7: tiempo real hasta clavarse en la grava, 0,35× durante la vuelta y media y vuelta progresiva a 1×
const P7 = (() => { const S = sim('vuelco'), tg = S.ev.grava, ritmo = (s) => s < tg - 0.1 ? 1 : (s < tg + 0.05 ? mix(1, 0.35, (s - tg + 0.1) / 0.15) : (s < tg + 1.25 ? 0.35 : (s < tg + 1.85 ? mix(0.35, 1, (s - tg - 1.25) / 0.6) : 1)));
  const s0 = tg - 0.95, tab = [[0, s0]]; let s = s0, tau = 0; while (tau < 12) { s += ritmo(s) / 240; tau += 1 / 240; tab.push([tau, s]); }
  return { sT: (tau) => tab[cl(Math.round(tau * 240), 0, tab.length - 1)][1], ritmo, tg }; })();
function plano(n, tau) {
  const PL = PLANOS[n], a = tau - PL.m0, P = { t: tau, n, coches: [], particulas: [] };   // a = tiempo de acción (0 = inicio nominal)
  if (n === 1) { const S = sim('tiron', { tb: 2.2, dur: 14 }), sT = tau, e = S.en(sT), H = cocheDe(e); const u = tau / PL.total, sh = sacudida(tau, 0.025 + 0.06 * sm(2.2, 2.3, sT) * Math.exp(-(sT - 2.2) * 3));
    Object.assign(P, look([e.x + mix(2.35, 2.05, u) + sh[0], mix(0.8, 0.95, u) + sh[1], e.z - mix(7.6, 6.9, u)], [e.x - 0.05, 0.95, e.z + 1.2], 62)); P.blurZ = e.v / 120;
    P.coches = [H, ...trafico(e.z, sT)]; estallido(S, sT, P.particulas); P.marcas = marcasDe(S, sT, { k: 0.5 }); P.sT = sT; P.claveS = 2.2; }
  else if (n === 2) { const S = sim('tiron', { tb: 2.2, dur: 14 }), sT = 2.45 + tau, e = S.en(sT), H = cocheDe(e);
    if (a < 1.4) { const u = cl((tau) / (PL.m0 + 1.4)), c = Math.cos(e.yaw), s = Math.sin(e.yaw), wx = e.x + 0.775 * c + 1.33 * s, wz = e.z + 1.33 * c - 0.775 * s;   // inserto 1: la rueda reventada de cerca
      Object.assign(P, look([wx + mix(1.45, 1.25, u), mix(0.36, 0.3, u), wz + mix(1.15, 0.75, u)], [wx + 0.05, 0.2, wz + 0.05], 42)); P.blurZ = e.v / 120;
      P.coches = [H, ...trafico(e.z, sT)]; estallido(S, sT, P.particulas); P.marcas = marcasDe(S, sT, { k: 0.5 }); }
    else { const sV = 2.2 + (a - 1.4), eV = S.en(sV); P.interior = 'velocimetro'; P.vel = eV.v * 3.6; P.tpms = sm(0.25, 0.4, a - 1.4); P.coche = cocheDe(eV); P.coches = [P.coche, ...trafico(eV.z, sV)]; P.u = (a - 1.4) / 1.2; }   // corte al salpicadero en el instante del reventón: la aguja en 120 y el TPMS que se enciende
    P.sT = sT; }
  else if (n === 3) { const S = sim('tiron', { tb: 2.2, dur: 14 }), sT = 2.7 + tau, e = S.en(sT), H = cocheDe(e), u = tau / PL.total, ang = mix(-0.25, 0.2, u);
    Object.assign(P, look([e.x + Math.sin(ang) * 3.5, mix(21, 18, u), e.z - 6 + Math.cos(ang) * 0.5], [e.x, 0, e.z + 1.2], 38)); P.blurZ = 0.05;
    P.coches = [H, ...trafico(e.z, sT)]; P.marcas = marcasDe(S, sT, { k: 0.5 }); P.flechas = flechas(H, sm(0.2, 1.4, tau)); P.sT = sT; }
  else if (n === 4) { const S = sim('trompo'), sT = 0.4 + tau, e = S.en(sT), H = cocheDe(e);
    if (a < 1.2) { P.interior = 'pedal'; P.u = cl(a / 1.2); P.coche = H; P.coches = [H]; }
    else { const u = (a - 1.2) / (PL.total - PL.m0 - 1.2), c = Math.cos(e.yaw), s = Math.sin(e.yaw);   // los pilotos de freno se encienden (de cerca, detrás a la izquierda)
      Object.assign(P, look([e.x - 1.6 - 0.3 * u, 1.05, e.z - 4.4 + 0.6 * u], [e.x + 0.1, 0.85, e.z - 1.6], 40)); P.blurZ = e.v / 120; P.coches = [cocheDe(e, { freno: sm(0.2, 0.35, a - 1.2) }), ...trafico(e.z, sT)]; P.marcas = marcasDe(S, sT); }
    P.sT = sT; }
  else if (n === 5) { const S = sim('trompo'), sT = 2.0 + tau, e = S.en(sT), H = cocheDe(e), u = tau / PL.total, zc = S.en(Math.min(sT, 7)).z * 0.55 + 110 * 0.45;
    Object.assign(P, look([mix(-2.5, 0.5, u), mix(21, 17, u), zc - mix(15, 12, u)], [5.4, 0, zc + 3], 58)); P.blurZ = 0.02;
    P.coches = [H, ...trafico(e.z, sT, { lejos: 230 })]; P.marcas = marcasDe(S, sT); humoNeumaticos(S, sT, P.particulas); P.cruz = sm(0.3, 0.6, a); P.sT = sT; }
  else if (n === 6) { const S = sim('vuelco'), sT = 0.4 + tau, e = S.en(sT); let ds = 0; for (let k = -4; k <= 4; k++) ds += S.en(Math.max(0, sT + k * 0.02)).dir / 9;   // volantazo a la izquierda en τ 0,5 y contragolpe (suavizado: ~0,16 s)
    P.interior = 'volante'; P.dir = ds; P.coche = cocheDe(e); P.coches = [P.coche, ...trafico(e.z, sT)]; P.vel = e.v * 3.6; P.u = tau / PL.total; P.sT = sT; }
  else if (n === 7) { const S = sim('vuelco'), sT = P7.sT(tau), e = S.en(sT), vu = !!e.enVuelco, gol = (S.ev.impactos || []).filter(t => t <= sT).length;
    const H = cocheDe(e, { abolla: sm(0, 1, gol / 2), rotos: gol >= 2 ? 1 : 0 }); if (vu) { const k = Math.exp(-(sT - S.ev.grava) * 0.5); H.E.w = H.E.w.map(w => w * Math.max(k, 0.25)); }
    const cx = mix(e.x, Math.min(e.x, 36), 0.5), u = tau / PL.total, sh = sacudida(tau, 0.02);
    Object.assign(P, look([Math.max(e.x + 10.5, 19.5) + sh[0], 1.0 + 0.2 * sm(0.3, 1, u) + sh[1], e.z - mix(2.5, 5, u)], [e.x - 0.3, 1.35 + Math.max(0, e.alt) * 0.5, e.z + 0.3], 60)); P.blurZ = 0.05;
    P.coches = [H, ...trafico(e.z, sT, { lejos: 260 })]; P.marcas = marcasDe(S, sT).concat(surcoVuelco(S, sT)); polvoVuelco(S, sT, P.particulas); P.cruz = sm(0.3, 0.6, a); P.sT = sT; P.ritmo = P7.ritmo(sT); }
  else if (n === 8) { P.n8 = true; const sT = tau, L = [], zc = 20 + 22 * sT; let ii = 0;
    for (const lane of [1.75, 5.25]) for (let k = 0; k < 10; k++) { const i = ii++, pierde = [0, 2, 3, 5, 7, 8, 11, 13, 14, 16, 18].includes(i), tipo = pierde ? ['trompo', 'desliz', 'tiron2'][i % 3] : 'recto';
      const z0 = -95 + k * 21 + (lane > 3 ? 10 : 0), S = tipo === 'trompo' ? sim('trompo', { x0: lane, z0, mu: 1.0 + 0.04 * h1(i) }) : tipo === 'desliz' ? sim('desliz', { x0: lane, z0 }) : tipo === 'tiron2' ? sim('tiron', { x0: lane, z0, tb: 0.3, arrastre: 0.5 }) : sim('correcto', { x0: lane, z0 });
      const e = S.en(sT + 0.5); L.push(cocheDe(e, { color: PINT[i % PINT.length], simple: true })); }
    Object.assign(P, look([-30, 105, zc - 50], [17, 0, zc + 14], 50)); P.coches = L;   /* carretera en la diagonal de abajo a la izquierda: el centro queda libre para el «55 %» */ P.blurZ = 0; P.sT = sT; }
  else if (n === 9) { const S = sim('desliz', { z0: -60 }), sT = 1.2 + tau, e = S.en(sT), H = cocheDe(e, { color: [0.08, 0.22, 0.55] }), u = sm(0, 1, tau / PL.total);
    Object.assign(P, look([mix(15, 13, u), mix(1.7, 1.4, u), e.z - mix(38, 16, u)], [e.x - 0.5, 0.6, e.z + 1.5], mix(30, 34, u))); P.blurZ = 0.02;   /* desde el lado del arcén, a media distancia, acercándose */
    P.coches = [H, ...trafico(e.z, sT, { lejos: 260 })]; P.marcas = marcasDe(S, sT); humoNeumaticos(S, sT, P.particulas, { min: 0.4, k: 0.6 }); P.sT = sT; }
  else if (n === 10) { const S = sim('correcto'), sT = 1.8 + tau, e = S.en(sT);   // manos firmes (1,1 s) · el pie sube despacio del acelerador (0,9 s) · la aguja baja hacia 90
    P.interior = a < 1.1 ? 'manos_firmes' : a < 2.0 ? 'pedal_suelta' : 'velocimetro'; P.vel = e.v * 3.6; P.tpms = 1; P.dir = e.dir; P.coche = cocheDe(e); P.coches = [P.coche, ...trafico(e.z, sT)];
    P.u = a < 1.1 ? a / 1.1 : a < 2.0 ? (a - 1.1) / 0.9 : (a - 2.0) / 2.5; P.sT = sT; }
  else if (n === 11) { const S = sim('correcto'), sT = 3.3 + tau, e = S.en(sT), H = cocheDe(e), u = tau / PL.total;
    Object.assign(P, look([e.x - mix(2.6, 2.2, u), 1.25, e.z - mix(8, 7, u)], [e.x + 0.4, 0.7, e.z + 3], 40)); P.blurZ = e.v / 120; P.coches = [H, ...trafico(e.z, sT)]; P.sT = sT; }
  else if (n === 12) { const S = sim('correcto'), sT = 7.3 + tau * 1.15, e = S.en(sT), on = tau > 0.8 && fract((tau - 0.8) * 1.5) < 0.5, H = cocheDe(e, { intermit: { izq: on, der: on } }), u = tau / PL.total;
    Object.assign(P, look([e.x + mix(4.5, 5.2, u), 1.4, e.z - mix(10, 8, u)], [e.x - 0.2, 0.7, e.z + 1], 42)); P.blurZ = e.v / 120; P.coches = [H, ...trafico(e.z, sT)]; P.sT = sT; }
  else if (n === 13) { const S = sim('correcto'), sT = 13 + tau, e = S.en(sT), on = fract((tau + 0.3) * 1.5) < 0.5, H = cocheDe(e, { intermit: { izq: on, der: on } }), u = sm(0, 1, tau / PL.total);
    const pasan = [0, 1, 2].map(i => { const z = e.z - 90 + ((tau * 30 + i * 47) % 160); return { x: i === 1 ? 1.75 : 5.25, z, yaw: 0, roll: 0, pitch: 0, alt: 0, color: PINT[(i * 4 + 1) % PINT.length], simple: false,
      E: { giro: [tau * 95, tau * 95, tau * 95, tau * 95], w: [95, 95, 95, 95] } }; });
    Object.assign(P, look([e.x + mix(3.5, 9, u), mix(1.6, 9, u), e.z - mix(9, 16, u)], [e.x - 0.5, 0.6, e.z + 1.5], mix(40, 46, u))); P.blurZ = 0.02; P.coches = [H, ...pasan, ...trafico(e.z, sT)]; P.sT = sT; }
  return P;
}
function claves() {   // momentos clave en segundos dentro de cada clip
  const S1 = sim('tiron', { tb: 2.2, dur: 14 }), S5 = sim('trompo'), S7 = sim('vuelco');
  let t5 = null; for (let tau = 0; tau < 8; tau += 1 / 30) { if (Math.abs(S5.en(2.0 + tau).yaw) > 30 * Math.PI / 180) { t5 = tau; break; } }
  let t7 = null; for (let tau = 0; tau < 10; tau += 1 / 240) if (P7.sT(tau) >= S7.ev.grava) { t7 = tau; break; }
  return { 1: { reventon: +S1.o.tb.toFixed(2) }, 5: { primer_giro: +t5.toFixed(2) }, 7: { grava: +t7.toFixed(2) }, 12: { emergencias: 0.8 } };
}
module.exports = { plano, PLANOS, claves, sim, P7, cocheDe };
