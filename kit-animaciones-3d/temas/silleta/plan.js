'use strict';
/* PLAN DE «¿DÓNDE VA TU BEBÉ EN EL COCHE?»: 11 planos, cada uno un clip independiente con margen (0,5 s antes en los de acción y 1,5 s
   después). τ = tiempo del clip (0 = primer fotograma); la acción nominal va de m0 a m0 + dur. Los golpes salen de fisica.js.
   plano(n, τ) -> P para cgi.trazar/post. PLANOS[n] = { dur, m0, ini (s del montaje provisional), nombre, claves (s dentro del clip) }.
   Convenciones: coche TÚ rojo en corte; agresor berlina gris azulado; halos rojo (el golpe llega a la silla) / verde (queda lejos). */
const F = require('./fisica.js'), E = require('./cgi.js'), CT = require('./cortado.js'), SI = require('./silla.js'), CO = require('../reventon/coche.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const h1 = x => fract(Math.sin(x * 91.3 + 7.1) * 43758.5453), lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const ROJO = [0.62, 0.025, 0.02], GRAFITO = [0.05, 0.075, 0.13], PINT = [[0.82, 0.84, 0.87], [0.05, 0.05, 0.06], [0.5, 0.52, 0.56], [0.08, 0.22, 0.55], [0.85, 0.55, 0.08]];
const HALO = { rojo: [3.4, 0.22, 0.12], ambar: [3.2, 1.7, 0.12], verde: [0.3, 2.7, 0.6] };
const LADO_PL = { izq: -1, cen: 0, der: 1 };
const PLANOS = {
  1: { dur: 2.0, m0: 0.5, ini: 0.0, nombre: 'golpe_cruce', claves: { agresor_entra: 1.8 } },
  2: { dur: 2.3, m0: 0.5, ini: 2.0, nombre: 'impacto_derecho', claves: { golpe: 1.5 } },
  3: { dur: 3.7, m0: 0.5, ini: 4.3, nombre: 'comparacion_lado_centro', claves: { golpe: 1.3 } },
  4: { dur: 3.7, m0: 0.0, ini: 8.0, nombre: 'hueco_medido', claves: { hueco_medido: 1.6 } },
  5: { dur: 5.0, m0: 0.5, ini: 11.7, nombre: 'golpe_izquierdo', claves: { golpe: 1.6 } },
  6: { dur: 4.0, m0: 0.0, ini: 16.7, nombre: 'banqueta_tres_plazas', claves: { silla_en_centro: 3.0 } },
  7: { dur: 3.3, m0: 0.5, ini: 20.7, nombre: 'golpe_doble', claves: { golpe: 1.3 } },
  8: { dur: 5.7, m0: 0.5, ini: 24.0, nombre: 'frontal_camion', claves: { golpe: 1.7 } },
  9: { dur: 3.0, m0: 0.0, ini: 29.7, nombre: 'circula_tranquilo', claves: {} },
  10: { dur: 3.0, m0: 0.5, ini: 32.7, nombre: 'cruce_sin_choque', claves: { frenazo: 1.4, agresor_pasa: 2.3 } },
  11: { dur: 4.6, m0: 0.0, ini: 35.7, nombre: 'final_cruce', claves: {} },
};
for (const k in PLANOS) PLANOS[k].total = PLANOS[k].m0 + PLANOS[k].dur + 1.5;

// ------------------------------------------------------------------ simulaciones (una vez)
const SIM = {}; const sim = (k, f) => SIM[k] || (SIM[k] = f());
const S1 = () => sim('s1', () => F.lateral({ tc: 3.5, vT: 8.3, vA: 12.5, lado: 1, xT: 2.2, zImp: CT.PLAZAS.der.z, dur: 9 }));            // P1–P2 (z del agresor: +2,2)
const S3 = (k) => sim('s3' + k, () => F.lateral({ tc: 1.3, vT: 3, vA: 11.1, lado: 1, xT: k ? 3.4 : 0, zImp: CT.PLAZAS.der.z, dur: 7, frenaT: 0.1, muLat: 1.0 }));   // P3–P4
const S5 = () => sim('s5', () => F.lateral({ tc: 1.6, vT: 4, vA: 12.5, lado: -1, xT: 1.2, zImp: CT.PLAZAS.izq.z, dur: 8, frenaT: 0.15 }));             // P5
const S7 = () => sim('s7', () => F.lateral({ tc: 1.3, vT: 3, vA: 11.1, lado: 2, xT: 1.6, zImp: CT.PLAZAS.cen.z, dur: 6, frenaT: 0.1 }));                // P7
const S8 = () => sim('s8', () => F.frontal({ tc: 1.7, vT: 13.9, xT: 2.2, D: 0.5, dur: 9 }));                                                          // P8 (trasera del camión en z = 0 → +40)

// ------------------------------------------------------------------ coches
function sillasDe(plazas, op = {}) { return plazas.map(k => Object.assign({ bebe: k !== 'copi' || !!op.bebeCopi, plaza: k }, CT.PLAZAS[k])); }
function tu(e, op = {}) {
  return { tipo: 'corte', x: e.x + (op.ox || 0), z: e.z + (op.oz || 0), yaw: e.yaw || 0, roll: 0, pitch: e.pitch || 0, alt: 0, color: ROJO,
    E: { giro: e.giro || [0, 0, 0, 0], w: e.w || [0, 0, 0, 0], dir: op.dir || 0, comp: [0, 0, 0, 0], freno: e.freno ? 1 : 0, golpes: op.golpes || [], frontal: op.frontal || 0,
      airbag: op.airbag || 0, airbagCopi: op.airbagCopi || 0, sillas: op.sillas || [], intermit: {} } }; }
function agresor(g, op = {}) { return { tipo: 'turismo', x: g.x + (op.ox || 0), z: g.z + (op.oz || 0), yaw: g.yaw, roll: 0, pitch: op.pitch || 0, alt: 0, color: op.color || GRAFITO,
  E: { giro: g.giro, w: g.w, dir: 0, comp: [0, 0, 0, 0], freno: g.freno ? 1 : 0, frontal: op.DA || 0, intermit: {} } }; }
function relleno(tg, op = {}) {   // tráfico lejano (nadie cerca de los golpes)
  const L = [{ x: -2.2, z: 95 - 7 * tg, yaw: Math.PI, c: 0 }, { x: -70 + 9 * tg, z: -2.2, yaw: Math.PI / 2, c: 2 }, { x: 2.2, z: 120 + 2 * tg, yaw: 0, c: 3 }];
  return L.filter((_, i) => !(op.sin || []).includes(i)).map((c, i) => ({ tipo: 'turismo', simple: true, x: c.x, z: c.z, yaw: c.yaw, roll: 0, pitch: 0, alt: 0, color: PINT[c.c], E: { giro: [0, 0, 0, 0], w: [0, 0, 0, 0], intermit: {} } })); }
// golpe en la chapa de TÚ (forma del morro barrida) a partir de la simulación
const golpeDe = (S, p, s) => ({ lado: s, D: p.D, zc: S.zDent, barrido: S.barrido });
// la puerta empuja la silla del mismo lado si la alcanza; todas tiemblan un poco tras el golpe
function empujar(sillas, golpes, a) {
  for (const s of sillas) { let push = 0; const lado = Math.sign(s.x);
    for (const g of golpes) { if (g.lado !== lado || !lado) continue; let h = 0; for (const y of [0.62, 0.7, 0.8, 0.9, 1.0]) for (const dz of [-0.22, 0, 0.22]) h = Math.max(h, CT.hundimiento(g, y, s.z + dz));
      push = Math.max(push, Math.abs(s.x) + 0.237 - (CT.HAB.x - h)); }
    s.dx = -lado * Math.max(0, push);
    if (a > 0) { const k = Math.exp(-a * 5), fuerte = push > 0 ? 1 : 0.35; s.temb = 0.06 * fuerte * Math.sin(a * 38) * k; s.dy = 0.012 * fuerte * Math.abs(Math.sin(a * 31)) * k; } }
  return sillas; }

// ------------------------------------------------------------------ indicadores: halos, flechas, regla, marcas
function anillo(M, c, rx, rz, col, a, y) { const tris = [], N = 44, bandas = [[0.93, 1.0, 0.95], [1.0, 1.05, 0.4], [0.86, 0.93, 0.25]];
  for (const [r0, r1, al] of bandas) { const T = []; for (let i = 0; i < N; i++) { const t0 = i / N * 2 * Math.PI, t1 = (i + 1) / N * 2 * Math.PI, P = (t, r) => E.aMundo(M, [c[0] + Math.cos(t) * rx * r, y, c[2] + Math.sin(t) * rz * r]);
    T.push([P(t0, r0), P(t0, r1), P(t1, r1)], [P(t0, r0), P(t1, r1), P(t1, r0)]); } tris.push({ tris: T, col, a: a * al }); }
  return tris; }
function halo(car, s, nivel, a) { if (!(a > 0)) return []; const c = SI.cima(s), pul = 0.9 + 0.1 * Math.sin(a * 9); return anillo(car.M, [c[0], 0, c[2] - 0.02], 0.29, 0.35, HALO[nivel], cl(a) * pul, 1.25); }
function flecha(M, x0, x1, zc, ancho, col, a, y = 1.32) {   // flecha plana sobre el coche (local), de x0 a x1 a la altura y
  const s = Math.sign(x1 - x0), cab = Math.min(0.16, Math.abs(x1 - x0) * 0.45), xb = x1 - s * cab, P = (x, z) => E.aMundo(M, [x, y, z]);
  return [{ tris: [[P(x0, zc - ancho / 2), P(xb, zc - ancho / 2), P(xb, zc + ancho / 2)], [P(x0, zc - ancho / 2), P(xb, zc + ancho / 2), P(x0, zc + ancho / 2)], [P(xb, zc - ancho * 1.25), P(x1, zc), P(xb, zc + ancho * 1.25)]], col, a }]; }
function flechasGolpe(car, lado, a, plazasZ) {   // una flecha por plaza desde el lado del golpe: larga y roja la que llega, corta y verde las demás
  if (!(a > 0)) return []; const out = [], z = plazasZ; const k = sm(0, 0.35, a);
  for (const [nom, px] of [['izq', -0.47], ['cen', 0], ['der', 0.47]]) { const llega = Math.sign(px) === lado, x0 = lado * 1.25, largo = llega ? 0.62 : (px === 0 ? 0.32 : 0.18);
    out.push(...flecha(car.M, x0, x0 - lado * largo * k, z + (nom === 'cen' ? 0 : 0), llega ? 0.09 : 0.06, llega ? HALO.rojo : HALO.verde, cl(a * 3) * (llega ? 0.95 : 0.8), nom === 'cen' ? 1.3 : (nom === 'izq' ? 1.33 : 1.36))); }
  return out; }
function regla(M, x0, x1, z, a, y = 1.06) { if (!(a > 0)) return []; const col = [2.3, 2.6, 2.8], s = Math.sign(x1 - x0), L = Math.abs(x1 - x0) * cl(a), P = (x, zz) => E.aMundo(M, [x, y, zz]), out = [];
  const xe = x0 + s * L, w = 0.012; out.push({ tris: [[P(x0, z - w), P(xe, z - w), P(xe, z + w)], [P(x0, z - w), P(xe, z + w), P(x0, z + w)]], col, a: 0.95 });
  for (let k = 0; k * 0.05 <= L + 1e-6; k++) { const x = x0 + s * k * 0.05, l = k % 2 ? 0.03 : 0.055; out.push({ tris: [[P(x - 0.005, z - l), P(x + 0.005, z - l), P(x + 0.005, z + l)], [P(x - 0.005, z - l), P(x + 0.005, z + l), P(x - 0.005, z + l)]], col, a: 0.9 }); }
  for (const xx of [x0, xe]) out.push({ tris: [[P(xx - 0.008, z - 0.09), P(xx + 0.008, z - 0.09), P(xx + 0.008, z + 0.09)], [P(xx - 0.008, z - 0.09), P(xx + 0.008, z + 0.09), P(xx - 0.008, z + 0.09)]], col, a: 0.95 });
  return out; }
const marca = (car, s, tipo, a, op = {}) => (a > 0 ? [Object.assign({ tipo, p: E.aMundo(car.M, SI.cima(s)), a: cl(a), r: 30 }, op)] : []);
// partículas del golpe: trocitos de plástico y polvo desde el punto de contacto
function restos(p0, dir, a, n = 26, sem = 0) { if (a < 0 || a > 2.5) return []; const out = [];
  for (let i = 0; i < n; i++) { const r1 = h1(i * 3.1 + sem), r2 = h1(i * 7.7 + sem), r3 = h1(i * 1.3 + sem), aa = Math.min(a, 1.2), v = 2 + 4 * r1, y = 0.5 + (1 + 3 * r2) * aa - 4.9 * aa * aa; if (y < 0.02) continue;
    out.push({ p: [p0[0] + dir[0] * v * aa + (r3 - 0.5) * 2 * aa, y, p0[2] + dir[2] * v * aa + (r2 - 0.5) * 3 * aa], r: 0.012 + 0.02 * r3, col: r3 > 0.6 ? [0.03, 0.03, 0.035] : [0.5, 0.52, 0.55], a: 1, tipo: 'trozo', sem: i }); }
  for (let i = 0; i < 10; i++) { const r1 = h1(i * 5.3 + 1 + sem), r2 = h1(i * 2.9 + 2 + sem);
    out.push({ p: [p0[0] + (r1 - 0.5) * 1.2 + dir[0] * a * 0.8, 0.25 + 0.6 * r2 * Math.sqrt(a), p0[2] + (r2 - 0.5) * 1.6 + dir[2] * a * 0.8], r: 0.2 + 0.7 * Math.sqrt(a) * (0.6 + 0.6 * r1), col: [0.7, 0.68, 0.64], a: 0.28 * Math.exp(-a * 1.8) * sm(0, 0.04, a), tipo: 'polvo', sem: i * 1.7 }); }
  return out; }
const marcasFrenada = (x, z0, z1, int = 0.8) => [-0.775, 0.775].map((wx, k) => ({ a: [x + wx, z0], b: [x + wx, z1], w: 0.1, int, k }));
function look(pos, mira, fov, arriba) { return { pos, mira, fov, arriba }; }

// ------------------------------------------------------------------ planos
function plano(n, tau) {
  const PL = PLANOS[n], a = tau - PL.m0, tg = PL.ini + a; let P;
  if (n === 1 || n === 2) {
    const S = S1(), st = n === 1 ? tau : tau + 2.0, p = S.en(st), ai = st - S.tc, sillas = empujar(sillasDe(['der']), p.D ? [golpeDe(S, p, 1)] : [], ai);
    const car = tu(p.tu, { oz: 2.2, sillas, golpes: p.D ? [golpeDe(S, p, 1)] : [] }), ag = agresor(p.ags[0], { oz: 2.2, DA: p.DA });
    const coches = [car, ag, ...relleno(tg)];
    if (n === 1) { const zt = car.z, u = sm(0, 4, tau);
      const g = sm(0.6, 2.7, tau), mira = lerp3([car.x + 3.2, 0, zt + 5.5], [car.x + 6.5, 0, zt + 4.2], g);   // gira hacia la derecha: el agresor entra por la calle transversal
      P = look([car.x - 2.4 + 1.0 * u - 0.6 * g, 13.5 + 2.5 * g, zt - 9.5 + 1.2 * u + 1.0 * g], mira, mix(50, 58, g)); }
    else { const zt = Math.min(car.z, 2.86) + (car.z > 2.86 ? (car.z - 2.86) * 0.5 : 0), cx = mix(car.x + 1.2, car.x + 0.6, sm(1.5, 3, tau)), ph = mix(-0.55, 0.12, sm(0, PL.total, tau)), alt = mix(15.5, 13, sm(1.2, 4, tau));
      P = look([cx, alt, zt + 0.6], [cx, 0, zt + 0.6], 40, [Math.sin(ph), 0, Math.cos(ph)]); }
    P.coches = coches; prepararM(P);
    const s = sillas[0], kh = sm(0.03, 0.35, ai);
    P.flechas = [...halo(car, s, 'rojo', kh), ...flechasGolpe(car, 1, ai - 0.02, s.z)]; P.marcas2d = marca(car, s, 'x', sm(0.35, 0.6, ai), { ox: 70, oy: -40 });
    P.particulas = restos(E.aMundo(car.M, [0.95, 0.6, S.zDent]), [1, 0, 0.3], ai); P.semaforo = { A: 'verde', B: 'rojo' };
    if (ai > 0) P.marcas = marcasFrenada(car.x, car.z - 4, car.z - 1.2, 0.5);
    return P; }
  if (n === 3 || n === 4) {   // dos coches iguales escalonados: a la izquierda la silla detrás del copiloto, a la derecha en el centro
    const st = n === 3 ? tau : tau + 3.2 + 1.3, coches = [], ind = [], mk = [], parts = [];
    for (const k of [0, 1]) { const S = S3(k), p = S.en(st), ai = st - S.tc, oz = k ? -3.6 : 3.8, g = p.D ? [golpeDe(S, p, 1)] : [];
      const sillas = empujar(sillasDe([k ? 'cen' : 'der']), g, ai), car = tu(p.tu, { oz, sillas, golpes: g }); car.M = null; coches.push(car, agresor(p.ags[0], { oz, DA: p.DA }));
      Object.assign(car, { _s: sillas[0], _ai: ai, _S: S }); }
    P = n === 3 ? look([0.1 + 0.25 * sm(0, PL.total, tau), mix(24, 22.5, sm(0, PL.total, tau)), 0.75], [0.1 + 0.25 * sm(0, PL.total, tau), 0, 0.75], 42, [Math.sin(-0.05 + 0.08 * sm(0, PL.total, tau)), 0, Math.cos(-0.05 + 0.08 * sm(0, PL.total, tau))]) : null;
    if (n === 4) { const c = coches[2], u = sm(0, PL.total, tau), cz = c.z + CT.PLAZAS.cen.z + 0.25, cx = c.x + 0.25;
      P = look([cx + 0.15 * u, mix(5.6, 4.6, u), cz], [cx + 0.15 * u, 0, cz], 36, [Math.sin(0.08 - 0.12 * u), 0, Math.cos(0.08 - 0.12 * u)]); }
    P.coches = [...coches, ...relleno(4.3 + tau, { sin: [1] })]; prepararM(P); P.flechas = []; P.marcas2d = [];
    for (const k of [0, 1]) { const car = coches[2 * k], s = car._s, ai = car._ai, lado = 1;
      P.flechas.push(...halo(car, s, k ? 'verde' : 'rojo', sm(0.03, 0.35, ai)), ...(n === 3 ? flechasGolpe(car, lado, ai - 0.02, s.z) : []));
      P.marcas2d.push(...marca(car, s, k ? 'v' : 'x', n === 3 ? sm(0.5, 0.8, ai) : 1, { ox: k ? -64 : 64, oy: -30 }));
      if (n === 3) parts.push(...restos(E.aMundo(car.M, [0.95, 0.6, car._S.zDent]), [1, 0, 0.3], ai, 22, k * 5));
      if (n === 4 && k === 1) { const h = Math.max(...[0.95, 1.0].map(y => CT.hundimiento(golpeDe(car._S, { D: car._S.o.D }, 1), y, s.z))), x0 = s.x + (s.dx || 0) + 0.237, x1 = CT.HAB.x - h;
        P.flechas.push(...regla(car.M, x0, x1, s.z + 0.02, sm(0.4, 1.6, tau))); } }
    P.particulas = parts; P.semaforo = { A: 'verde', B: 'rojo' };
    return P; }
  if (n === 5) {   // golpe por el lado del conductor; al final, zoom a medias hacia la plaza central
    const S = S5(), p = S.en(tau), ai = tau - S.tc, g = p.D ? [golpeDe(S, p, -1)] : [], sillas = empujar(sillasDe(['izq']), g, ai), oz = -2.2;
    const car = tu(p.tu, { oz, sillas, golpes: g }), ag = agresor(p.ags[0], { oz, DA: p.DA }), u = sm(0, 3.2, tau), zm = sm(4.2, PL.total, tau);
    const foco = [car.x - 0.2 + 0.3 * zm, 0.4, Math.min(car.z, 1.5) - 0.3];
    P = look([foco[0] - mix(10, 4.2, zm) + 1.5 * u, mix(11, 5.2, zm), foco[2] - mix(5.5, 2.4, zm)], foco, mix(44, 36, zm));
    P.coches = [car, ag, ...relleno(tg)]; prepararM(P);
    const s = sillas[0]; P.flechas = [...halo(car, s, 'rojo', sm(0.03, 0.35, ai)), ...flechasGolpe(car, -1, ai - 0.02, s.z)]; P.marcas2d = marca(car, s, 'x', sm(0.35, 0.6, ai), { ox: -60, oy: -40 });
    P.particulas = restos(E.aMundo(car.M, [-0.95, 0.6, S.zDent]), [-1, 0, 0.3], ai, 26, 3); P.semaforo = { A: 'verde', B: 'rojo' };
    return P; }
  if (n === 6) {   // banqueta limpia, coche parado junto a la acera: la silla pasa por las tres plazas y se queda en el centro
    const car = tu({ x: 3.7, z: -32 }, {}), pasos = [[0, -0.47], [1.05, -0.47], [1.55, 0.47], [2.2, 0.47], [2.75, 0]], u = sm(0, PL.total, tau);
    let sx = 0; for (let i = 0; i < pasos.length; i++) { const [t0, x0] = pasos[i], nx = pasos[i + 1]; if (!nx) { sx = x0; break; } if (tau < nx[0]) { sx = mix(x0, nx[1], sm(t0, nx[0], tau)); break; } }
    const pl = Math.abs(sx) < 0.08 ? 'cen' : (sx < 0 ? 'izq' : 'der'), s = Object.assign({ bebe: true, plaza: pl }, CT.PLAZAS.cen, { x: sx, y0: mix(0.6, 0.585, cl(Math.abs(sx) / 0.47)) });
    car.E.sillas = [s]; const cz = car.z + CT.PLAZAS.cen.z + 0.4;
    P = look([car.x + 0.08 * Math.sin(u * 3), mix(5.9, 5.3, u), cz], [car.x, 0, cz], 34, [Math.sin(-0.06 + 0.12 * u), 0, Math.cos(-0.06 + 0.12 * u)]);
    P.coches = [car, ...relleno(tg)]; prepararM(P);
    const lado = Math.abs(sx) < 0.08 ? 0 : Math.sign(sx), quieto = pasos.some(([t0, x], i) => pasos[i + 1] ? (tau > t0 + 0.1 && tau < pasos[i + 1][0] - 0.05 && Math.abs(x - pasos[i + 1][1]) < 1e-6) : tau > t0 + 0.15);
    const nivel = lado ? 'rojo' : 'verde';
    P.flechas = [...halo(car, s, nivel, quieto ? 1 : 0.35)];
    for (const l of [-1, 1]) { const llega = lado === l, L = llega ? 0.62 : (lado === 0 ? 0.3 : 0.18); P.flechas.push(...flecha(car.M, l * 1.25, l * (1.25 - L), s.z, llega ? 0.09 : 0.06, llega ? HALO.rojo : HALO.verde, quieto ? 0.9 : 0.4)); }
    P.marcas2d = quieto ? marca(car, s, lado ? 'x' : 'v', 1, { ox: lado ? lado * 80 : 80, oy: -60 }) : []; P.semaforo = { A: 'verde', B: 'rojo' };
    return P; }
  if (n === 7) {   // golpe por los dos lados a la vez: el centro queda libre
    const S = S7(), p = S.en(tau), ai = tau - S.tc, g = p.D ? [golpeDe(S, p, 1), golpeDe(S, p, -1)] : [], sillas = empujar(sillasDe(['cen']), g, ai), oz = 0;
    const car = tu(p.tu, { oz, sillas, golpes: g }), u = sm(0, PL.total, tau);
    P = look([car.x, mix(13, 11.5, u), car.z - 0.6 + 0.3 * u], [car.x, 0, car.z - 0.6 + 0.3 * u], 40, [Math.sin(0.1 - 0.15 * u), 0, Math.cos(0.1 - 0.15 * u)]);
    P.coches = [car, ...p.ags.map(gg => agresor(gg, { oz, DA: p.DA, color: gg.s > 0 ? GRAFITO : [0.12, 0.12, 0.13] })), ...relleno(tg, { sin: [1] })]; prepararM(P);
    const s = sillas[0]; P.flechas = [...halo(car, s, 'verde', sm(0.03, 0.35, ai))];
    for (const l of [-1, 1]) if (ai > 0) P.flechas.push(...flecha(car.M, l * 1.25, l * (1.25 - 0.3 * sm(0, 0.35, ai)), s.z, 0.08, HALO.ambar, cl(ai * 3) * 0.9));
    P.marcas2d = marca(car, s, 'v', sm(0.4, 0.7, ai), { ox: 70, oy: -50 });
    P.particulas = [...restos(E.aMundo(car.M, [0.95, 0.6, S.zDent]), [1, 0, 0.2], ai, 20, 1), ...restos(E.aMundo(car.M, [-0.95, 0.6, S.zDent]), [-1, 0, 0.2], ai, 20, 9)]; P.semaforo = { A: 'verde', B: 'rojo' };
    return P; }
  if (n === 8) {   // frontal contra un camión parado: delante, silla vacía tachada; detrás, intacto
    const S = S8(), p = S.en(tau), ai = tau - S.tc, oz = 40, sillas = sillasDe(['cen', 'copi']);
    const sc = sillas[1]; sc.z = CT.PLAZAS.copi.z - 0.12 * sm(0.02, 0.09, ai) + 0.03 * sm(0.09, 0.4, ai); sc.temb = ai > 0 ? 0.05 * Math.sin(ai * 30) * Math.exp(-ai * 5) : 0;
    const car = tu(p.tu, { oz, sillas, frontal: p.D, airbag: p.airbag, airbagCopi: p.airbag }); car.pitch = p.tu.pitch; car.E.comp = CO.RUEDAS.map(([wx, wz]) => wz * Math.sin(car.pitch));
    const cam = { tipo: 'camion', x: p.cam.x, z: p.cam.z + oz, yaw: 0, roll: 0, pitch: 0, alt: 0, color: [0.88, 0.89, 0.9], E: {} }, u = sm(0, PL.total, tau);
    const zc = Math.min(car.z, 40 - 2.17 + 0.5) + 0.8;
    P = look([car.x - 1.0 + 0.6 * u, mix(10.5, 9.4, u), zc - 7.0], [car.x - 0.2, 0, zc - 0.6], 44);
    P.coches = [car, cam, ...relleno(tg, { sin: [2] })]; prepararM(P);
    P.flechas = [...halo(car, sillas[0], 'verde', sm(0.05, 0.4, ai)), ...halo(car, sc, 'rojo', sm(0.05, 0.4, ai))];
    if (ai > 0) for (const px of [-0.37, 0.37, -0.47, 0, 0.47]) { const del = Math.abs(px) === 0.37, z0 = del ? 1.45 : 0.02, L = del ? 0.55 : 0.16;
      P.flechas.push(...flechaZ(car.M, px, z0, z0 - L * sm(0, 0.35, ai), del ? 0.09 : 0.06, del ? HALO.rojo : HALO.verde, cl(ai * 3) * 0.9)); }
    P.marcas2d = [...marca(car, sc, 'x', sm(0.3, 0.55, ai), { r: 58 }), ...marca(car, sillas[0], 'v', sm(0.6, 0.9, ai), { ox: -70, oy: -30 })];
    P.particulas = restos(E.aMundo(car.M, [0, 0.6, 2.0]), [0, 0, -1], ai, 30, 4); P.semaforo = { A: 'verde', B: 'rojo' };
    if (ai > -0.3) P.marcas = marcasFrenada(car.x, Math.min(car.z, 37.6) - 2 - 3 * cl((ai + 0.3) / 0.3), Math.min(car.z, 37.6) - 1.2, 0.6);
    return P; }
  if (n === 9) {   // circula tranquilo: bebé en el centro, halo verde suave
    const v = 6, z = -70 + v * tau, car = tu({ x: 2.2, z, giro: [z / 0.315, z / 0.315, z / 0.315, z / 0.315], w: [v / 0.315, v / 0.315, v / 0.315, v / 0.315] }, { sillas: sillasDe(['cen']) }), u = sm(0, PL.total, tau);
    P = look([car.x + 0.3, mix(9.5, 8.5, u), car.z - 0.6], [car.x + 0.3, 0, car.z - 0.6], 40, [Math.sin(0.25 - 0.35 * u), 0, Math.cos(0.25 - 0.35 * u)]);
    P.coches = [car, ...relleno(tg)]; prepararM(P); P.flechas = halo(car, car.E.sillas[0], 'verde', 0.55); P.marcas2d = []; P.semaforo = { A: 'verde', B: 'rojo' };
    return P; }
  if (n === 10) {  // vuelve el cruce del principio: esta vez TÚ frena antes de la línea y el agresor pasa por delante
    const st = tau, frena = 0.9 + 0.5, v0 = 8.3, ad = 7, zf = -13.3; let z, v, g;
    const zfr = zf - v0 * v0 / (2 * ad), t1 = frena; if (st < t1) { z = zfr - v0 * (t1 - st); v = v0; } else { const b = Math.min(st - t1, v0 / ad); z = zfr + v0 * b - 0.5 * ad * b * b; v = Math.max(0, v0 - ad * (st - t1)); }
    g = z / 0.315; const car = tu({ x: 2.2, z, giro: [g, g, g, g], w: [v / 0.315, v / 0.315, v / 0.315, v / 0.315], freno: st > t1 - 0.05 }, { sillas: sillasDe(['cen']) });
    const xa = 2.2 + 0.9 + 2.17 + 13 - 12.5 * (st - 1.0), ga = { x: xa, z: 2.2, yaw: -Math.PI / 2, giro: [xa / -0.315, xa / -0.315, xa / -0.315, xa / -0.315], w: [40, 40, 40, 40], freno: 0 };
    const u = sm(0, 4, tau);
    const zt = z, gg = sm(0.6, 2.7, tau), mira = lerp3([car.x + 3.2, 0, zt + 5.5], [car.x + 6.5, 0, zt + 4.2], gg);   // mismo encuadre que P1
    P = look([car.x - 2.4 + 1.0 * u - 0.6 * gg, 13.5 + 2.5 * gg, zt - 9.5 + 1.2 * u + 1.0 * gg], mira, mix(50, 58, gg));
    P.coches = [car, agresor(ga), ...relleno(tg)]; prepararM(P); P.flechas = halo(car, car.E.sillas[0], 'verde', 0.6); P.marcas2d = []; P.semaforo = { A: 'ambar', B: 'rojo' };
    if (st > t1) P.marcas = marcasFrenada(car.x, zfr - 1.3, Math.min(z, zf) - 1.3, 0.55 * cl((st - t1) * 2));
    return P; }
  if (n === 11) {  // final: la cámara se eleva y se aleja sobre el cruce; TÚ pasa tranquilo
    const v = 6.5, z = -9 + v * tau, g = z / 0.315, car = tu({ x: 2.2, z, giro: [g, g, g, g], w: [v / 0.315, v / 0.315, v / 0.315, v / 0.315] }, { sillas: sillasDe(['cen']) }), u = sm(0, PL.total, tau);
    P = look([mix(1.5, -14, u), mix(10, 46, u), mix(z - 9, z - 40, u)], [2.2, 0, mix(z + 2, z + 6, u)], mix(42, 46, u));
    P.coches = [car, ...relleno(tg)]; prepararM(P); P.flechas = halo(car, car.E.sillas[0], 'verde', 0.5 * (1 - u)); P.marcas2d = []; P.semaforo = { A: 'verde', B: 'rojo' };
    return P; }
}
function flechaZ(M, x, z0, z1, ancho, col, a, y = 1.32) {   // flecha a lo largo de Z (golpe frontal)
  const s = Math.sign(z1 - z0), cab = Math.min(0.14, Math.abs(z1 - z0) * 0.45), zb = z1 - s * cab, P = (xx, zz) => E.aMundo(M, [xx, y, zz]);
  return [{ tris: [[P(x - ancho / 2, z0), P(x - ancho / 2, zb), P(x + ancho / 2, zb)], [P(x - ancho / 2, z0), P(x + ancho / 2, zb), P(x + ancho / 2, z0)], [P(x - ancho * 1.25, zb), P(x, z1), P(x + ancho * 1.25, zb)]], col, a }]; }
function prepararM(P) { E.prepararCoches(P); }
module.exports = { plano, PLANOS };
