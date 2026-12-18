'use strict';
/* PLAN DE «TE CHOCAN POR DETRÁS»: 13 planos, cada uno un clip independiente (0,5 s de margen antes en los de acción y 1,5 s
   después). τ = tiempo del clip; la acción nominal va de m0 a m0 + dur. plano(n, τ) -> P para cgi.trazar/post.
   Simulación A (fisica.js): toque a 70 km/h, frenada y parada con la berlina detrás. Simulación B: la huida despacio con los
   intermitentes hasta la gasolinera (la berlina te sigue y pasa de largo). Las dos siluetas son figuras sin rasgos (silueta.js). */
const E = require('./cgi.js'), F = Object.assign({ RUEDAS_H: require('../reventon/coche.js').RUEDAS }, require('./fisica.js')), SI = require('./silueta.js'), BE = require('./berlina.js');
const CB = require('../vaho/cabina.js'), CD = require('../sueno_volante/conductor.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a)), nrm = a => mul(a, 1 / (len(a) || 1));
const h1 = x => fract(Math.sin(x * 91.3 + 7.1) * 43758.5453), lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const ease = x => { x = cl(x); return x * x * (3 - 2 * x); };
const ROJO = [0.62, 0.012, 0.01], GRAFITO = [0.034, 0.039, 0.048], PINT = [[0.75, 0.77, 0.8], [0.06, 0.13, 0.32], [0.42, 0.44, 0.47]];

// ------------------------------------------------------------------ simulaciones
const SA = F.simularToque(), TI = SA.ev.tContacto, TF = SA.ev.tFinContacto, TP = SA.ev.tParada;
const ZSTOP = 240, ZA = ZSTOP - SA.en(TP + 2).H.z;              // la parada queda pasada la farola de z 232
const PARADO = (() => { const s = SA.en(TP + 3); return { zH: s.H.z + ZA, zB: s.B.z + ZA }; })();
const SB = F.simularHuida({ z0: PARADO.zH, zb0: PARADO.zB, dur: 75 });
const TB_GIRO = SB.ev.tGiro, TB_PARA = SB.ev.tPara;
const parpadeo = t => fract(t / 0.7) < 0.5 ? 1 : 0;               // intermitentes: 85 ciclos/min
// P2: tiempo de la simulación según el tiempo de pantalla: llegada a tiempo real, contacto y 0,6 s de simulación a 0,4×, resto a tiempo real
const P2A = 0.35, P2L = 0.25, P2S = 0.6 / 0.4;
const tsP2 = a => a < P2L ? TI - P2A + a : (a < P2L + P2S ? TI - P2A + P2L + (a - P2L) * 0.4 : TI - P2A + P2L + 0.6 + (a - P2L - P2S));
const PLANOS = {
  1: { dur: 2.0, m0: 0.5, ini: 0.0, nombre: 'faros_detras_y_toque', claves: { toque: 0 } },
  2: { dur: 2.3, m0: 0.5, ini: 2.0, nombre: 'toque_camara_lenta', claves: { toque: 0, fin_camara_lenta: 0 } },
  3: { dur: 3.6, m0: 0.5, ini: 3.9, nombre: 'interior_frena_y_para', claves: { para: 0 } },
  4: { dur: 3.0, m0: 0.0, ini: 7.5, nombre: 'cenital_puertas_se_abren', claves: { puertas: 0.6 } },
  5: { dur: 4.2, m0: 0.0, ini: 10.5, nombre: 'bajan_dos_siluetas', claves: { bajan: 0.3 } },
  6: { dur: 4.3, m0: 0.0, ini: 14.7, nombre: 'habla_y_el_otro_se_sienta', claves: { se_sienta: 1.2, arranca: 3.4 } },
  7: { dur: 4.0, m0: 0.5, ini: 19.0, nombre: 'tu_coche_se_va_vacio', claves: { arranca: 0.5 } },
  8: { dur: 3.0, m0: 0.0, ini: 23.0, nombre: 'seguro_de_puertas', claves: { pulsa: 1.0 } },
  9: { dur: 3.5, m0: 0.5, ini: 26.0, nombre: 'intermitentes_y_arranca', claves: { intermitentes: 0.5, arranca: 1.5 } },
  10: { dur: 3.5, m0: 0.0, ini: 29.5, nombre: 'general_gasolinera_lejos', claves: {} },
  11: { dur: 2.5, m0: 0.0, ini: 33.0, nombre: 'movil_marca_112', claves: { teclea: 0.4 } },
  12: { dur: 4.0, m0: 0.0, ini: 35.5, nombre: 'llega_a_la_gasolinera', claves: { berlina_pasa: 0 } },
  13: { dur: 3.5, m0: 0.0, ini: 39.5, nombre: 'a_salvo_bajo_la_marquesina', claves: {} },
  15: { dur: 2.3, m0: 0.5, ini: null, nombre: 'p02b_toque_desde_arriba', claves: { toque: 0 } },   // extra (petición del usuario): el toque en cenital, carretera a oscuras; va junto a P2
};
for (const k in PLANOS) PLANOS[k].total = +(PLANOS[k].m0 + PLANOS[k].dur + 1.5).toFixed(2);
const T1 = TI - 2.4;                                               // P1: tiempo de simulación = τ + T1 (el toque en τ = 2,4)
PLANOS[1].claves.toque = +(TI - T1).toFixed(2);
PLANOS[2].claves.toque = +(0.5 + P2L + (P2A - P2L) / 0.4).toFixed(2); PLANOS[2].claves.fin_camara_lenta = +(0.5 + P2L + P2S).toFixed(2);
PLANOS[15].claves.toque = PLANOS[2].claves.toque;
const T3 = TI + 1.25 - 0.5; PLANOS[3].claves.para = +(TP - T3).toFixed(2);
// P12: la acción empieza 1 s antes del giro; la berlina pasa junto al acceso
const T12 = TB_GIRO - 1.0; PLANOS[12].claves.berlina_pasa = +((SB.ev.tPasa || TB_GIRO + 2) - T12).toFixed(2);

// piezas sueltas para los insertos (en coordenadas del coche)
const rbox3 = (x, y, z, a, b, c, r) => { const qx = Math.abs(x) - a + r, qy = Math.abs(y) - b + r, qz = Math.abs(z) - c + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; };
const capsulaP = (p, a, b, ra, rb) => { const pa = sub(p, a), ba = sub(b, a), h = cl(dot(pa, ba) / dot(ba, ba)); return len(sub(pa, mul(ba, h))) - mix(ra, rb, h); };
const elip = (q, a, b, c) => { const k0 = Math.hypot(q[0] / a, q[1] / b, q[2] / c), k1 = Math.hypot(q[0] / (a * a), q[1] / (b * b), q[2] / (c * c)) + 1e-12; return k0 * (k0 - 1) / k1; };
function candado(a, b) {   // icono de candado (coordenadas normalizadas, ±1 = 1,4 cm): cuerpo y arco; 1 dentro del trazo
  const cuerpo = Math.abs(a) < 0.55 && b > -0.75 && b < 0.05, arco = Math.abs(Math.hypot(a, b - 0.05) - 0.34) < 0.1 && b > 0.05, ojo = Math.hypot(a, b + 0.35) < 0.1;
  return (cuerpo && !ojo) || arco ? 1 : 0; }
// ------------------------------------------------------------------ coches
// suspensión: la carrocería cabecea y rebota, las ruedas siguen en el suelo (compresión de cada rueda = lo que baja su punto de apoyo)
const apoyo = (RU, pitch, alt) => RU.map(([wx, wz]) => wz * Math.sin(pitch || 0) - (alt || 0));
function heroe(s, op = {}) {   // s: { z, x, yaw, v, pitch, alt, giro, dir, freno } de la simulación (o fijo)
  const t = op.t || 0, ocup = op.sinConductor ? [] : [CD.conductor(Object.assign({ ojos: 0, cabeceo: 0.03 }, op.cond || {}))];
  const S = Object.assign({ ocupantes: ocup, t, boton: {}, pulsa: {}, luzSalp: 0.35, encendido: 1 }, op.S || {});
  const g = s.giro == null ? s.z / 0.315 : s.giro;
  return { tipo: 'abierto', heroe: true, x: s.x == null ? F.XC : s.x, z: s.z, yaw: s.yaw || 0, roll: 0, pitch: s.pitch || 0, alt: s.alt || 0, color: ROJO, S, luces: op.luces,
    E: Object.assign({ giro: [g, g, g, g], w: [0, 0, 0, 0].map(() => (s.v || 0) / 0.315), dir: s.dir || 0, comp: apoyo(F.RUEDAS_H, s.pitch, s.alt), freno: s.freno || 0, cruce: op.luces === false ? 0 : 1, intermit: {}, toqueTras: 0, ventanilla: 0, puertaI: 0 }, op.E || {}) }; }
function berlina(s, op = {}) {
  const g = s.giro == null ? s.z / 0.315 : s.giro;
  return { tipo: 'berlina', x: s.x == null ? F.XC : s.x, z: s.z, yaw: s.yaw || 0, roll: 0, pitch: s.pitch || 0, alt: s.alt || 0, color: GRAFITO, luces: op.luces, farosFuertes: true,
    E: Object.assign({ giro: [g, g, g, g], w: [0, 0, 0, 0].map(() => (s.v || 0) / 0.315), dir: s.dir || 0, comp: apoyo(BE.RUEDAS, s.pitch, s.alt), freno: s.freno || 0, cruce: op.luces === false ? 0 : 1, farosFuertes: 1, intermit: {}, toqueDel: 0, puertas: [0, 0, 0, 0] }, op.E || {}) }; }
const enA = (t, dz = ZA) => { const s = SA.en(t); return { H: Object.assign({}, s.H, { z: s.H.z + dz }), B: Object.assign({}, s.B, { z: s.B.z + dz }), contacto: s.contacto }; };
const toqueEn = t => cl((t - TI) / 0.06) * 0.6;                    // abolladura leve: aparece durante el contacto y se queda
const W = (c, l) => E.aMundo(E.marcoCoche(c), l);
function aparcados() {   // coches en la gasolinera (otro repostando y dos en el aparcamiento de la tienda) con las luces apagadas
  const fijo = (x, z, yaw, col) => ({ tipo: 'turismo', x, z, yaw, color: col, luces: false, E: { giro: [0, 0, 0, 0], w: [0, 0, 0, 0], dir: 0, comp: [0, 0, 0, 0], cruce: 0, intermit: {} } });
  return [fijo(23, 689.5, 0, PINT[0]), fijo(42.5, 652, Math.PI, PINT[1]), fijo(46, 652, Math.PI, PINT[2])]; }
// gente lejana en la gasolinera (siluetas a la luz): uno junto al surtidor y otro en la puerta de la tienda
function genteGasolinera(t) { return [SI.figura({ x: 24.8, z: 687.6, yaw: -Math.PI / 2, t, col: [0.05, 0.05, 0.055], colP: [0.03, 0.03, 0.035] }),
  SI.figura({ x: 37.4 + 0.9 * Math.sin(t * 0.3), z: 672 + 1.2 * t, yaw: 0, anda: 0.8, fase: t * 6.2, t, col: [0.06, 0.055, 0.05] })]; }
// ------------------------------------------------------------------ halos de las luces que se ven en el plano
function halos(P) { const H = [];
  for (const Fa of E.FAR) { if (Math.abs(Fa.z - P.pos[2]) > 500) continue; H.push({ p: [Fa.cab[0], Fa.cab[1] - 0.14, Fa.z], c: Fa.t === 'led' ? [0.9, 0.95, 1.05] : [1.0, 0.52, 0.16], i: 0.55, r: 0.4, corona: 5 }); }
  for (const c of P.coches) { const Ec = c.E || {}; if (c.luces === false) continue; const B = c.tipo === 'berlina';
    const del = B ? [0.62, 0.74, 2.39] : [0.58, 0.72, 2.07], tr = B ? [0.66, 0.87, -2.43] : [0.64, 0.8, -2.17];
    for (const s of [-1, 1]) { H.push({ p: W(c, [s * del[0], del[1], del[2]]), c: [1, 0.96, 0.9], i: B ? 1.1 : (c.heroe ? 0.45 : 0.6), r: B ? 0.11 : 0.08, raya: true, corona: B ? 6 : 4 });
      H.push({ p: W(c, [s * tr[0], tr[1], tr[2]]), c: [1, 0.04, 0.02], i: 0.14 * (1 + 2 * (Ec.freno || 0)), r: 0.06, corona: 4 }); }
    const it = Ec.intermit || {}; for (const [s, on] of [[-1, it.izq], [1, it.der]]) if (on) { const d2 = B ? [0.84, 0.74, 2.3] : [0.8, 0.74, 2.0], t2 = B ? [0.84, 0.87, -2.38] : [0.8, 0.78, -2.15];
      H.push({ p: W(c, [s * d2[0], d2[1], d2[2]]), c: [1, 0.48, 0.05], i: 0.8, r: 0.08 }, { p: W(c, [s * t2[0], t2[1], t2[2]]), c: [1, 0.48, 0.05], i: 0.8, r: 0.08 }); } }
  return H; }
// chispas del roce de parachoques: pocas y cortas, nacen en la zona de contacto mientras dura
function chispas(ts, ritmo) { const out = []; for (let i = 0; i < 90; i++) { const tb = TI + h1(i * 1.7) * (TF - TI + 0.02), u = ts - tb; if (u < 0 || u > 0.3) continue; const s = enA(tb);
    const zc = s.H.z - F.FH - 0.02, lado = i % 4 ? 1 : -1, p0 = [F.XC + lado * (0.55 + 0.35 * h1(i * 2.9)), 0.36 + 0.2 * h1(i * 3.3), zc];
    const v = [lado * (1.2 + 3.8 * h1(i * 4.4)), 0.6 + 2.4 * h1(i * 5.5), s.H.v * (0.6 + 0.35 * h1(i * 6.6))], q = t => [p0[0] + v[0] * t, Math.max(0.01, p0[1] + v[1] * t - 4.9 * t * t), p0[2] + v[2] * t], dtb = 0.02 * ritmo + 0.003;
    out.push({ a: q(Math.max(0, u - dtb)), b: q(u), i: 1.3 * (1 - u / 0.3) * (0.4 + 0.6 * h1(i * 8.8)) }); } return out; }
function trozos(ts) {   // unas pocas escamas de pintura y plástico del parachoques (sin cristales)
  const out = []; for (let i = 0; i < 14; i++) { const t0 = TI + 0.01 + 0.05 * h1(i * 11), u = ts - t0; if (u < 0) continue; const s = enA(t0), p0 = [F.XC + (h1(i) - 0.5) * 1.0, 0.45, s.H.z - F.FH], v = [(h1(i * 3.1) - 0.5) * 2, 0.8 + 1.6 * h1(i * 5.7), s.B.v * 0.9];
    const tv = (v[1] + Math.sqrt(v[1] * v[1] + 2 * 9.81 * p0[1])) / 9.81, uu = Math.min(u, tv), q = [p0[0] + v[0] * uu, Math.max(0.01, p0[1] + v[1] * uu - 4.905 * uu * uu), p0[2] + v[2] * uu];
    out.push({ p: q, r: 0.012 + 0.012 * h1(i * 2.3), col: i % 3 ? [0.02, 0.02, 0.022] : [0.35, 0.02, 0.015], a: 1, tipo: 'trozo', sem: i }); } return out; }
// ------------------------------------------------------------------ plano(n, τ)
function plano(n, tau) {
  const pl = PLANOS[n], a = tau - pl.m0, k = ease(tau / pl.total); let P = { t: tau, marcas10: 0, expo: 3.0, halos: null, vista: 500, personas: [] };
  if (n === 1) {   // a ras de suelo, detrás y a la izquierda de tu coche: los faros de la berlina crecen en el retrovisor y llega el toque
    const ts = T1 + tau, s = enA(ts), c = heroe(s.H, { t: ts, E: { toqueTras: toqueEn(ts) } }), b = berlina(s.B, { E: { toqueDel: toqueEn(ts) } });
    const zh = s.H.z, sac = s.contacto ? 0.02 * Math.sin(ts * 120) : 0;
    Object.assign(P, { pos: [mix(-2.7, -2.3, k), 0.62 + sac, zh - mix(9.6, 8.6, k)], mira: [mix(1.45, 1.55, k), 0.82 + sac * 0.5, zh - 1.0], fov: 52, coches: [c, b], blurZ: 0.9, expo: 2.6 }); }
  else if (n === 2) {   // lateral desde el arcén, a la altura de los parachoques: el contacto a cámara lenta con chispas pequeñas
    const ts = tsP2(a), s = enA(ts), ritmo = (a >= P2L && a < P2L + P2S) ? 0.4 : 1, c = heroe(s.H, { t: ts, E: { toqueTras: toqueEn(ts) } }), b = berlina(s.B, { E: { toqueDel: toqueEn(ts) } });
    const zc = s.H.z - F.FH, tiembla = s.contacto ? 0.012 : 0, j = k2 => (h1(Math.floor(ts * 240) + k2) - 0.5) * 2 * tiembla;
    Object.assign(P, { pos: [mix(4.75, 4.55, k) + j(1), 0.6 + j(2), zc - mix(0.6, -0.2, k)], mira: [F.XC, 0.6, zc + 0.15], fov: 60, coches: [c, b], chispas: chispas(ts, ritmo), particulas: trozos(ts), blurZ: 0, expo: 2.6,
      parpadeoFaros: s.contacto ? 0.75 + 0.25 * h1(Math.floor(ts * 90)) : 1 });
    if (P.parpadeoFaros < 1) b.E.farosFuertes = P.parpadeoFaros; }
  else if (n === 3) {   // interior en penumbra: la mano en el volante y el retrovisor lleno de faros; suelta el gas, frena y para
    const ts = T3 + tau, s = enA(ts), c = heroe(s.H, { t: ts, cond: { ojos: 0, cabeceo: 0.02 - 0.06 * sm(0, 0.4, s.H.pitch) }, S: { luzSalp: 0.45 }, E: { toqueTras: 0.6 } }), b = berlina(s.B, { E: { toqueDel: 0.6 } });
    const cam = [mix(0.12, 0.06, k), mix(1.2, 1.18, k), mix(-0.95, -0.85, k)], mira = [mix(-0.3, -0.22, k), mix(1.08, 1.12, k), 0.42];
    const gap = (s.H.z - F.FH) - (s.B.z + F.FB), ki = 1.4 / (1 + gap / 3);   // los faros de la berlina, en el retrovisor interior (reflejo)
    Object.assign(P, { pos: W(c, cam), mira: W(c, mira), fov: 58, coches: [c, b], apertura: 0.4, foco: 1.1, blurZ: 0.5,
      halosExtra: [-1, 1].map(sg => ({ p: W(c, [sg * 0.045, 1.272, 0.405]), c: [1, 0.96, 0.9], i: ki, r: 0.05, corona: 3 })) }); }
  else if (n === 4) {   // cenital: tu coche parado en medio de la nada, la berlina detrás con los faros encendidos; se abren sus dos puertas
    const c = heroe({ z: PARADO.zH }, { t: tau, E: { toqueTras: 0.6 } }), pu = sm(0.5, 1.4, tau), b = berlina({ z: PARADO.zB }, { E: { toqueDel: 0.6, puertas: [pu, sm(0.7, 1.6, tau), 0, 0] } });
    const zc = (PARADO.zH + PARADO.zB) / 2;
    Object.assign(P, { pos: [mix(3.2, 1.2, k), mix(30, 24, k), zc - mix(6, 3, k)], mira: [F.XC, 0, zc + 0.5], arriba: [0, 0, 1], fov: 46, coches: [c, b], vista: 400, expo: 3.2 }); }
  else if (n === 5) {   // bajan dos siluetas: una va hacia tu ventanilla; la otra se queda en la sombra junto a tu puerta trasera derecha; zoom lento a la segunda
    const c = heroe({ z: PARADO.zH }, { t: tau, E: { toqueTras: 0.6 } }), b = berlina({ z: PARADO.zB }, { E: { toqueDel: 0.6, puertas: [1, 1, 0, 0] } });
    const camino = (p0, p1, t0, t1) => { const u = cl((tau - t0) / (t1 - t0)); return [mix(p0[0], p1[0], u), mix(p0[1], p1[1], u), u > 0 && u < 1]; };
    const [x1, z1, an1] = camino([F.XC - 1.35, PARADO.zB + 1.0], [F.XC - 1.3, PARADO.zH + 0.15], 0.3, 3.3), [x2, z2, an2] = camino([F.XC + 1.35, PARADO.zB + 0.8], [F.XC + 1.45, PARADO.zH - 1.45], 0.6, 3.0);
    P.personas = [SI.figura({ x: x1, z: z1, yaw: 0, anda: an1 ? 1 : 0, fase: tau * 6.3, t: tau }), SI.figura({ x: x2, z: z2, yaw: an2 ? 0.05 : -0.9, anda: an2 ? 0.8 : 0, fase: tau * 6.3 + 1.7, t: tau, giraCabeza: -0.4 })];
    const z2c = PARADO.zH - 1.4;
    Object.assign(P, { pos: [mix(-3.2, 0.4, k), mix(1.55, 1.45, k), mix(PARADO.zH + 7.5, PARADO.zH + 4.6, k)], mira: [mix(F.XC, F.XC + 1.45, k), mix(0.95, 1.2, k), mix(PARADO.zB + 3, z2c, k)], fov: mix(50, 30, k), coches: [c, b], vista: 300 }); }
  else if (n === 6) {   // «si te bajas»: fuera, frente a ti uno habla sin parar; detrás, el otro se sienta al volante de tu coche vacío, cierra y enciende
    const se = sm(0.4, 1.4, tau), cierra = sm(2.9, 3.4, tau), enc = tau > 3.4;
    const c = heroe({ z: PARADO.zH }, { t: tau, sinConductor: true, luces: enc ? undefined : false, S: { luzSalp: enc ? 0.6 : 0, luzTecho: 0.55 * (1 - cierra) }, E: { toqueTras: 0.6, ventanilla: 1, puertaI: 1 - cierra, cruce: enc ? 1 : 0 } });
    const b = berlina({ z: PARADO.zB }, { E: { toqueDel: 0.6, puertas: [1, 1, 0, 0] } }), M = E.marcoCoche(c);
    const hip = lerp3([-1.15, 0.62, -0.25], [-0.37, 0.5, -0.46], se), manos = [CB.VOL.c, CB.VOL.c].map((v, i) => se < 0.7 ? lerp3([-0.9 + 0.2 * i, 1.0, 0.0], add(v, [(i ? 1 : -1) * 0.17, 0, 0]), se / 0.7) : add(v, [(i ? 1 : -1) * 0.17, 0, 0]));
    const sentado = SI.figura({ sentado: { aMundo: l => E.aMundo(M, l), cadera: hip, manos, inc: mix(0.1, 0.3, se) }, t: tau, col: [0.07, 0.065, 0.062], colP: [0.04, 0.04, 0.045] });
    const hab = SI.figura({ x: -1.5, z: PARADO.zH + 5.75, yaw: Math.atan2(-2.4, 2.85) + 0.15 * Math.sin(tau * 1.1), habla: 1, t: tau, giraCabeza: 0.2 * Math.sin(tau * 2.3) });
    P.personas = [hab, sentado]; P.lucesExtra = [{ p: E.aMundo(M, [0, 1.3, -0.3]), c: mul([0.55, 0.4, 0.24], 1 - cierra), rango: 2.6 }];   // luz de cortesía con la puerta abierta
    Object.assign(P, { pos: [mix(-4.0, -3.8, k), mix(1.6, 1.62, k), PARADO.zH + mix(8.75, 8.45, k)], mira: [mix(1.75, 1.65, k), 1.0, PARADO.zH + 0.4], fov: 48, coches: [c, b], apertura: 0.35, foco: 9, vista: 300 }); }
  else if (n === 7) {   // tu coche, vacío, se va con las luces rojas hacia la oscuridad; el que hablaba se queda solo en la calzada, junto a la berlina abierta
    const u = Math.max(0, tau - 0.5), z = PARADO.zH + 0.9 * u * u + 0.12 * u * u * u, v = 1.8 * u + 0.36 * u * u;
    const c = heroe({ z, v, pitch: -0.008 * sm(0, 0.4, u) }, { t: tau, sinConductor: true, S: { luzSalp: 0.3 }, E: { toqueTras: 0.6 } }), M = E.marcoCoche(c);
    const sentado = SI.figura({ sentado: { aMundo: l => E.aMundo(M, l), cadera: [-0.37, 0.5, -0.46], manos: [add(CB.VOL.c, [-0.17, 0, 0]), add(CB.VOL.c, [0.17, 0, 0])], inc: 0.3 }, t: tau });
    const b = berlina({ z: PARADO.zB }, { E: { toqueDel: 0.6, puertas: [1, 1, 0, 0] } });
    P.personas = [SI.figura({ x: -1.2, z: 233.5 + 0.5 * sm(0.8, 2.6, tau), yaw: 0.1, t: tau, anda: tau > 0.8 && tau < 2.6 ? 0.45 : 0, fase: tau * 5, giraCabeza: 0.15 }), sentado];
    Object.assign(P, { pos: [mix(-3.2, -3.0, k), mix(1.7, 1.8, k), mix(224, 224.8, k)], mira: [mix(1.2, 1.0, k), 0.9, 250], fov: 46, coches: [c, b], vista: 400 }); }
  else if (n === 8) {   // como P3, ya parado: el dedo pulsa el seguro de puertas (el botón se hunde y se enciende su piloto); sin texto
    const tp = 1.0, piloto = tau > tp ? 1 : 0, sep = tau < tp ? mix(0.1, 0, ease(tau / tp)) : mix(0, 0.08, ease((tau - tp - 0.15) / 0.4)), hund = Math.abs(tau - tp - 0.04) < 0.12 ? 1 : 0;
    const BT = CB.deMando([0, -0.072, 0]), N = CB.MANDO.n, EX = CB.MANDO.ex, EY = CB.MANDO.ey, desde = [-0.32, 0.7, 0.12];
    const extra = (x, y, z) => { const q = sub([x, y, z], BT), u = [dot(q, EX), dot(q, EY), dot(q, N)];
      let d = rbox3(u[0], u[1], u[2] - 0.004 + 0.004 * hund, 0.03, 0.02, 0.006, 0.004), m = null;
      const pu = add(BT, mul(N, 0.01 + sep)), dir = nrm(sub(pu, desde)), y0 = add(pu, mul(dir, -0.012)), nud = add(y0, mul(dir, -0.085)), qq = [x, y, z];
      const dd = Math.min(capsulaP(qq, y0, nud, 0.0085, 0.01), elip(sub(qq, add(nud, mul(dir, -0.04))), 0.045, 0.035, 0.05), capsulaP(qq, add(nud, mul(dir, -0.06)), add(nud, mul(dir, -0.3)), 0.032, 0.04));
      if (dd < d) return { d: dd, m: len(sub(qq, add(nud, mul(dir, -0.22)))) < 0.1 ? { alb: [0.03, 0.03, 0.035], spec: 0.2, rough: 8 } : { alb: [0.3, 0.17, 0.11], spec: 0.25, rough: 12, piel: true } };
      const ic = candado(u[0] / 0.014, (u[1] + 0.002) / 0.014), led = Math.abs(u[0]) < 0.01 && Math.abs(u[1] - 0.0145) < 0.0026 && u[2] > 0;
      if (led) m = { alb: [0.1, 0.1, 0.1], emit: [3.0 * piloto + 0.02, 0.5 * piloto + 0.01, 0.05 * piloto] };
      else if (ic > 0 && u[2] > 0) m = { alb: [0.7, 0.7, 0.72], spec: 0.5, rough: 40, emit: [0.35 * ic, 0.36 * ic, 0.4 * ic] };
      else m = { alb: [0.03, 0.03, 0.033], spec: 1.1, rough: 160, coat: 0.5 };
      return { d, m }; };
    const s = enA(TP + 1), c = heroe(s.H, { t: tau, cond: { manos: [null, null] }, S: { luzSalp: 0.6, extra }, E: { toqueTras: 0.6 } }), b = berlina(s.B, { E: { toqueDel: 0.6 } });
    const cam = add(BT, add(add(mul(N, mix(0.26, 0.22, k)), mul(EX, mix(0.11, 0.08, k))), mul(EY, 0.075)));
    Object.assign(P, { pos: W(c, cam), mira: W(c, add(BT, mul(EY, 0.01))), fov: 40, coches: [c, b], apertura: 1.0, foco: len(sub(cam, BT)), blurZ: 0.5, expo: 2.4,
      lucesExtra: [{ p: W(c, add(BT, mul(N, 0.03))), c: piloto ? [0.25, 0.05, 0.01] : [0.02, 0.02, 0.025], rango: 0.5 }, { p: W(c, [0, 1.0, 0.2]), c: [0.06, 0.06, 0.07], rango: 1.2 }] }); }
  else if (n === 9) {   // a ras de asfalto junto a tu rueda trasera: los intermitentes pintan de naranja la carretera; arrancas despacio; atrás, la berlina a distancia
    const ts = Math.max(0, tau - 0.5) + 0.4, s = SB.en(ts), on = tau > 0.5 ? parpadeo(tau - 0.5) : 0, it = { izq: on, der: on };
    const c = heroe(s.H, { t: ts, E: { toqueTras: 0.6, intermit: it } }), b = berlina(s.B, { E: { toqueDel: 0.6 } }), zr = PARADO.zH + mix(0, 0.3, k);
    Object.assign(P, { pos: [F.XC - 1.75, 0.38, s.H.z - mix(4.6, 4.2, k)], mira: [F.XC - 0.7, 0.3, s.H.z + 5], fov: 54, coches: [c, b], blurZ: 0.6, expo: 3.0 }); }
  else if (n === 10) {   // general: tu coche con los intermitentes; a lo lejos, la marquesina encendida
    const ts = 16 + tau, s = SB.en(ts), on = parpadeo(ts), c = heroe(s.H, { t: ts, E: { toqueTras: 0.6, intermit: { izq: on, der: on } } }), b = berlina(s.B, { E: { toqueDel: 0.6 } });
    Object.assign(P, { pos: [mix(-0.8, -0.3, k), mix(5.0, 4.4, k), s.H.z - mix(14, 12, k)], mira: [3.4, 0.0, s.H.z + 22], fov: 46, coches: [c, b, ...aparcados()], vista: 700, expo: 3.0 }); }
  else if (n === 11) {   // inserto: el móvil en tu mano marca el 112 (solo el teclado iluminado; el número lo pone el Project); no se ve la cara
    const s = enA(TP + 1), MV = [-0.17, 0.98, -0.12], dedo = Math.max(0, Math.sin(tau * 9)) * sm(0.3, 0.5, tau) * (1 - sm(1.6, 1.8, tau)), pul = Math.floor((tau - 0.3) * 9 / (2 * Math.PI));
    const extra = (x, y, z) => { const q = sub([x, y, z], MV), cA = Math.cos(0.9), sA = Math.sin(0.9), lx = q[0], ly = q[1] * cA + q[2] * sA, lz = q[2] * cA - q[1] * sA;   // móvil inclinado hacia la cámara (pantalla hacia −lz)
      const d = Math.max(Math.abs(lx) - 0.036, Math.abs(ly) - 0.074, Math.abs(lz) - 0.0045) - 0.003; let m = { alb: [0.015, 0.015, 0.018], spec: 1.2, rough: 200, coat: 0.6 };
      if (lz < -0.004 && Math.abs(lx) < 0.033 && Math.abs(ly) < 0.07) { const gx = Math.round(lx / 0.02), gy = Math.round((ly + 0.02) / 0.016), cx = lx - gx * 0.02, cy = ly + 0.02 - gy * 0.016, tecla = gy >= -2 && gy <= 1 && Math.abs(gx) <= 1;
        let e = 0.03; if (tecla && Math.hypot(cx, cy) < 0.0062) e = 0.35 + (pul >= 0 && ((pul * 7 + 3) % 12) === (gx + 1) + (gy + 2) * 3 && dedo > 0.5 ? 0.9 : 0);
        if (ly > 0.035 && ly < 0.05 && Math.abs(lx) < 0.022) e = Math.max(e, 0.25);   // franja del número (sin cifras: el Project pone «112»)
        m = { alb: [0.01, 0.01, 0.01], emit: [0.35 * e, 0.62 * e, 0.95 * e] }; if (gy === -3 && gx === 0 && Math.hypot(cx, cy) < 0.0075) m.emit = [0.1, 0.9, 0.3]; }
      const pul2 = add(MV, [0.0, 0.012, -0.03 - 0.012 * dedo]), dd = capsulaP([x, y, z], pul2, add(pul2, [0.04, -0.03, -0.012]), 0.0075, 0.0095);   // pulgar
      if (dd < d) return { d: dd, m: { alb: [0.3, 0.17, 0.11], spec: 0.25, rough: 12, piel: true } };
      const pal = elip(sub([x, y, z], add(MV, [0.055, -0.045, 0.02])), 0.045, 0.06, 0.03); if (pal < d) return { d: pal, m: { alb: [0.3, 0.17, 0.11], spec: 0.25, rough: 12, piel: true } };
      return { d, m }; };
    const c = heroe(s.H, { t: tau, cond: { manos: [null, null] }, S: { luzSalp: 0.25, extra }, E: { toqueTras: 0.6 } }), b = berlina(s.B, { E: { toqueDel: 0.6 } });
    const luzMovil = W(c, add(MV, [0, 0.04, -0.05]));
    Object.assign(P, { pos: W(c, [mix(-0.06, -0.08, k), mix(1.18, 1.16, k), mix(-0.36, -0.33, k)]), mira: W(c, MV), fov: 40, coches: [c, b], apertura: 1.2, foco: 0.3, expo: 2.6, lucesExtra: [{ p: luzMovil, c: [0.08, 0.13, 0.2], rango: 0.8 }] }); }
  else if (n === 12) {   // aéreo bajo: llegas a la gasolinera bajo la luz; la berlina sigue por la carretera sin parar
    const ts = T12 + tau, s = SB.en(ts), on = parpadeo(ts), c = heroe(s.H, { t: ts, E: { toqueTras: 0.6, intermit: { izq: on, der: on } } }), b = berlina(s.B, { E: { toqueDel: 0.6 } });
    P.personas = genteGasolinera(tau);
    Object.assign(P, { pos: [mix(-9, -6, k), mix(13, 10, k), mix(600, 628, k)], mira: [mix(6, 9.5, k), 0, mix(648, 676, k)], fov: 52, coches: [c, b, ...aparcados()], vista: 400, expo: 2.6 }); }
  else if (n === 15) {   // P2b: el toque desde arriba; solo la carretera oscura y los faros de los dos coches (sin farolas ni nada alrededor), cámara lenta como P2
    const ts = tsP2(a), s = enA(ts), ritmo = (a >= P2L && a < P2L + P2S) ? 0.4 : 1, c = heroe(s.H, { t: ts, E: { toqueTras: toqueEn(ts) } }), b = berlina(s.B, { E: { toqueDel: toqueEn(ts) } });
    const zc = s.H.z - F.FH, sac = s.contacto ? 0.03 : 0;
    Object.assign(P, { pos: [F.XC + 0.6 + sac * (h1(Math.floor(ts * 240)) - 0.5), mix(15, 11.5, k), zc - mix(0.6, 0.2, k)], mira: [F.XC, 0, zc + 0.3], arriba: [0, 0, 1], fov: 50, coches: [c, b],
      chispas: chispas(ts, ritmo), particulas: trozos(ts), soloCoches: true, vista: 80, expo: 2.8 }); }
  else {   // P13: como P1, pero tu coche a salvo bajo la marquesina; los faros de detrás pasan de largo por la carretera; corte a negro
    const s = SB.en(TB_PARA + 2), c = heroe(s.H, { t: tau, E: { toqueTras: 0.6, intermit: { izq: parpadeo(tau), der: parpadeo(tau) } } });
    const zb = s.H.z - 34 + 19 * tau, b = berlina({ z: zb, v: 19 }, { E: { toqueDel: 0.6 } });
    P.personas = genteGasolinera(tau + 8);
    Object.assign(P, { pos: [mix(12.4, 12.1, k), mix(1.75, 1.7, k), s.H.z - mix(10.5, 9.9, k)], mira: [7.5, 1.0, s.H.z + 10], fov: 52, coches: [c, b, ...aparcados()], vista: 400, expo: 2.4 }); }
  P.halos = halos(P); if (P.halosExtra) P.halos.push(...P.halosExtra); if (P.soloCoches) P.halos.forEach(H => { H.i *= 0.4; H.raya = false; });   /* desde arriba los faros no apuntan a la cámara */ P.n = n; P.tau = tau; return P;
}
module.exports = { PLANOS, plano, SA, SB, TI, TF, TP, ZA, PARADO, tsP2, T1, T3, T12 };
