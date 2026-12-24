'use strict';
/* PLAN DE «DE NOCHE: OBJETOS, SEÑAS Y OJOS EN LA OSCURIDAD»: 21 planos de 2–3 s, cada uno un clip independiente (0,5 s de margen antes
   en los de acción y 1,5 s después). τ = tiempo del clip; la acción nominal va de m0 a m0 + dur. plano(n, τ) -> P para cgi.trazar/post.
   Mundo (z en m, sentido de TU carril): tramo oscuro sin farolas; neumático en z 400 (TU carril), caja en 418, rama en 432; arbusto con
   ojos a la derecha (x 6,9, z 408); silueta quieta tras el arcén (x 8,2, z 421); coche oscuro apagado escondido entre árboles a la
   izquierda (z 452); señas con linterna en z 512 (arcén derecho) con la berlina apagada en z 524 y una segunda silueta detrás;
   desvío «a casa» a la izquierda en z 612 y gasolinera iluminada a la derecha (z 600–780).
   Física (fisica.js): frenada recta desde 80 km/h (para a 5 m del neumático); huida a 45 km/h con un coche que te sigue y pasa de largo
   cuando entras en la gasolinera; perfiles de marcha para acercarte despacio, pasar de largo y la deriva hacia el arcén. */
const E = require('./cgi.js'), F = require('./fisica.js'), O = require('./objetos.js'), SI = require('../choque_trasero/silueta.js'), BE = require('../choque_trasero/berlina.js');
const RUEDAS_H = require('../reventon/coche.js').RUEDAS, CB = require('../vaho/cabina.js'), CD = require('../sueno_volante/conductor.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a)), nrm = a => mul(a, 1 / (len(a) || 1));
const h1 = x => fract(Math.sin(x * 91.3 + 7.1) * 43758.5453), ease = x => { x = cl(x); return x * x * (3 - 2 * x); };
const ROJO = [0.7, 0.012, 0.01], GRAFITO = [0.03, 0.034, 0.042];
// ------------------------------------------------------------------ mundo
const Z = { neu: 400, caja: 409.5, rama: 417, arb: 408, sil: 421, oculto: 452, senas: 512, berl: 524, cruce: 612 };
const FR = F.frenada(), ZA = Z.neu - 5 - F.FH - FR.ev.zPara;   // la parada: el parachoques a 5 m del neumático
const frA = t => { const s = FR.en(t); return Object.assign({}, s, { z: s.z + ZA }); };
const HU = F.huida({ z0: 300, zb0: 293.4, dur: 60, sigue: 18 }), TG = HU.ev.tGiro, TPASA = HU.ev.tPasa, TPARA = HU.ev.tPara;
const NEU = O.neumatico({ x: 1.55, z: Z.neu, yaw: 0.4, tilt: 0 }), CAJA = O.caja({ x: 2.35, z: Z.caja, yaw: 0.5 }), RAMA = O.rama({ x: 1.6, z: Z.rama, yaw: 0.25, largo: 2.6 });
const ARB_OJOS = O.arbusto({ x: 6.9, z: Z.arb, r: 0.95, alto: 1.05, sem: 3 }), OJOS = O.ojos(ARB_OJOS, { lado: -1, sep: 0.075, alto: 0.62 });
const parpadeo = t => fract(t / 0.7) < 0.5 ? 1 : 0;
// paisaje: matas y árboles en los campos a ambos lados (deterministas), solo los cercanos al plano
const PAIS = (() => { const L = []; for (let z = 150; z < 900; z += 7) for (const s of [-1, 1]) { const r = h1(z * 0.37 + s * 5.1); if (r < 0.35) continue;
    if (s > 0 && z > 590 && z < 800) continue; if (s < 0 && Math.abs(z - Z.cruce) < 9) continue; if (s > 0 && Math.abs(z - Z.arb) < 4) continue; if (s > 0 && z > 505 && z < 532) continue; if (s < 0 && Math.abs(z - 450) < 9) continue;
    const x = s * (6.6 + 6 * h1(z * 1.3 + s)), zz = z + 5 * h1(z * 2.1 - s); if (r > 0.86) L.push(O.arbol({ x: s * (9 + 8 * h1(z)), z: zz, alto: 5 + 3 * h1(z * 3), sem: z }));
    else L.push(O.arbusto({ x, z: zz, r: 0.6 + 0.7 * h1(z * 4 + s), alto: 0.6 + 0.7 * h1(z * 5 + s), sem: z + s })); }
  for (const [x, z] of [[-8, 446], [-11.5, 449], [-9.5, 458], [-12.5, 461], [-7.6, 463]]) L.push(O.arbol({ x, z, alto: 6 + 2 * h1(z), sem: z * 1.7 }));   // bosquete donde se esconde el coche
  L.push(O.arbusto({ x: -5.3, z: 451.8, r: 1.0, alto: 1.1, sem: 9 }), O.arbusto({ x: -5.6, z: 455.6, r: 0.9, alto: 1.0, sem: 11 }));
  return L; })();
const paisaje = (pos, mira, R = 90) => { const dz = mira[2] - pos[2], zc = pos[2] + Math.max(-20, Math.min(dz, 60)); return PAIS.filter(o => { const c = o.p; return Math.abs(c[2] - zc) < R && Math.abs(c[2] - pos[2]) < R + 20; }); };
// ------------------------------------------------------------------ coches
const apoyo = (RU, pitch, alt) => RU.map(([wx, wz]) => wz * Math.sin(pitch || 0) - (alt || 0));
function heroe(s, op = {}) {
  const t = op.t || 0, ocup = op.sinConductor ? [] : [CD.conductor(Object.assign({ ojos: 0, cabeceo: 0.03, abrigo: [0.13, 0.16, 0.24], camisa: [0.13, 0.16, 0.24] }, op.cond || {}))];
  const S = Object.assign({ ocupantes: ocup, t, boton: {}, pulsa: {}, luzSalp: 0.3, encendido: 1 }, op.S || {}), g = s.giro == null ? s.z / 0.315 : s.giro;
  return { tipo: 'abierto', heroe: true, farosFuertes: !!op.largas, x: s.x == null ? F.XC : s.x, z: s.z, yaw: s.yaw || 0, roll: 0, pitch: s.pitch || 0, alt: s.alt || 0, color: ROJO, S, luces: op.luces,
    E: Object.assign({ giro: [g, g, g, g], w: [0, 0, 0, 0].map(() => (s.v || 0) / 0.315), dir: s.dir || 0, comp: apoyo(RUEDAS_H, s.pitch, s.alt), freno: s.freno || 0, cruce: op.luces === false ? 0 : 1, intermit: {}, toqueTras: 0, ventanilla: 0, puertaI: 0 }, op.E || {}) }; }
function berlina(s, op = {}) { const g = s.giro == null ? s.z / 0.315 : s.giro;
  return { tipo: 'berlina', x: s.x == null ? F.XC : s.x, z: s.z, yaw: s.yaw || 0, roll: 0, pitch: s.pitch || 0, alt: s.alt || 0, color: GRAFITO, luces: op.luces, farosFuertes: !!op.fuertes,
    E: Object.assign({ giro: [g, g, g, g], w: [0, 0, 0, 0].map(() => (s.v || 0) / 0.315), dir: s.dir || 0, comp: apoyo(BE.RUEDAS, s.pitch, s.alt), freno: s.freno || 0, cruce: op.luces === false ? 0 : 1, farosFuertes: op.fuertes ? 1 : 0, intermit: {}, toqueDel: 0, puertas: [0, 0, 0, 0] }, op.E || {}) }; }
const W = (c, l) => E.aMundo(E.marcoCoche(c), l);
const BERL_APAG = () => berlina({ x: 6.3, z: Z.berl, yaw: 0.06 }, { luces: false });          // la berlina de las señas, apagada en el arcén ancho
const OCULTO = () => berlina({ x: -9.2, z: Z.oculto + 1.5, yaw: 1.25 }, { luces: false });     // el coche escondido entre los árboles, de morro a la carretera
// ------------------------------------------------------------------ halos de luces visibles
function halos(P) { const H = [];
  for (const Fa of E.FAR) { if (Math.abs(Fa.z - P.pos[2]) > 500) continue; H.push({ p: [Fa.cab[0], Fa.cab[1] - 0.14, Fa.z], c: Fa.t === 'led' ? [0.9, 0.95, 1.05] : [1.0, 0.52, 0.16], i: 0.55, r: 0.4, corona: 5 }); }
  for (const c of P.coches) { const Ec = c.E || {}; if (c.luces === false) continue; const B = c.tipo === 'berlina';
    const del = B ? [0.62, 0.74, 2.39] : [0.58, 0.72, 2.07], tr = B ? [0.66, 0.87, -2.43] : [0.64, 0.8, -2.17];
    for (const s of [-1, 1]) { if (Ec.cruce !== 0) H.push({ p: W(c, [s * del[0], del[1], del[2]]), c: [1, 0.96, 0.9], i: B ? 0.8 : 0.55, r: B ? 0.1 : 0.09, raya: true, corona: 5 });
      H.push({ p: W(c, [s * tr[0], tr[1], tr[2]]), c: [1, 0.04, 0.02], i: 0.14 * (1 + 2 * (Ec.freno || 0)), r: 0.06, corona: 4 }); }
    const it = Ec.intermit || {}; for (const [s, on] of [[-1, it.izq], [1, it.der]]) if (on) { const d2 = B ? [0.84, 0.74, 2.3] : [0.8, 0.74, 2.0], t2 = B ? [0.84, 0.87, -2.38] : [0.8, 0.78, -2.15];
      H.push({ p: W(c, [s * d2[0], d2[1], d2[2]]), c: [1, 0.48, 0.05], i: 0.8, r: 0.08 }, { p: W(c, [s * t2[0], t2[1], t2[2]]), c: [1, 0.48, 0.05], i: 0.8, r: 0.08 }); } }
  return H; }
// ojos que reflejan los faros: su brillo sale de la luz que les llega de los focos del coche (sin faros no brillan)
function halosOjos(P, coche, k = 1) { const M = E.marcoCoche(coche), G = [0.58, 0.72, 2.07]; let ef = 0;
  for (const s of [-1, 1]) { const L = E.foco(E.aMundo(M, [s * G[0], G[1], G[2]]), E.dirMundo(M, [s * 0.015, -0.035, 1]), [30, 28, 25], 150); L.rango = 150; const I = E.irradiar(L, OJOS[0], null, P); if (I) ef += I.k * 30; }
  const i = Math.min(2.2, ef * 9) * k; return OJOS.map(p => ({ p, c: [0.75, 1.0, 0.45], i, r: 0.012, corona: 3, tol: 0.25 })); }
// linterna: silueta con señas + foco + halo
function conLinterna(P, Fig, objetivo, I = 1) { const L = O.linterna(Fig, objetivo, { i: I }); P.objetos.push(L.obj); P.halos2.push(L.halo); P.lucesExtra.push(Object.assign(E.foco(L.luz.p, L.luz.d, L.luz.c, 60), { tipo: 'foco', rango: 60 })); return L; }
// ------------------------------------------------------------------ tiempos de los planos (tabla del encargo)
const PLANOS = {
  1: { dur: 2.0, m0: 0.5, ini: 0.0, nombre: 'neumatico_en_la_calzada', claves: { frena: 0 } },
  2: { dur: 2.0, m0: 0.0, ini: 2.0, nombre: 'interior_el_objeto_crece', claves: {} },
  3: { dur: 2.3, m0: 0.5, ini: 4.0, nombre: 'mano_tentada_volante_recto', claves: { tiron: 0.6, frena: 0 } },
  4: { dur: 2.2, m0: 0.5, ini: 6.3, nombre: 'cenital_frenada_recta', claves: { frenada: 0, para: 0 } },
  5: { dur: 1.8, m0: 0.0, ini: 8.5, nombre: 'mas_cosas_delante', claves: {} },
  6: { dur: 2.3, m0: 0.0, ini: 10.3, nombre: 'ojos_en_el_arbusto', claves: { ojos: 0.4 } },
  7: { dur: 2.4, m0: 0.0, ini: 12.6, nombre: 'silueta_tras_el_arcen', claves: { gira_cabeza: 0.6 } },
  8: { dur: 2.3, m0: 0.0, ini: 15.0, nombre: 'coche_oscuro_escondido', claves: {} },
  9: { dur: 2.5, m0: 0.0, ini: 17.3, nombre: 'senas_con_linterna', claves: { linterna: 0 } },
  10: { dur: 2.7, m0: 0.0, ini: 19.8, nombre: 'segunda_silueta_se_asoma', claves: { se_asoma: 0.5 } },
  11: { dur: 2.5, m0: 0.0, ini: 22.5, nombre: 'intermitentes_se_acercan', claves: { para: 0 } },
  12: { dur: 2.0, m0: 0.0, ini: 25.0, nombre: 'siluetas_esperando', claves: {} },
  13: { dur: 2.5, m0: 0.5, ini: 27.0, nombre: 'seguro_de_puertas', claves: { pulsa_seguro: 1.4 } },
  14: { dur: 2.5, m0: 0.5, ini: 29.5, nombre: 'pasa_de_largo', claves: { pasa: 0 } },
  15: { dur: 2.5, m0: 0.0, ini: 32.0, nombre: 'gasolinera_a_lo_lejos', claves: {} },
  16: { dur: 2.0, m0: 0.0, ini: 34.5, nombre: 'movil_marca_112', claves: { teclea: [0.3, 1.8] } },
  17: { dur: 2.5, m0: 0.0, ini: 36.5, nombre: 'retrovisor_faros_que_siguen', claves: {} },
  18: { dur: 2.7, m0: 0.5, ini: 39.0, nombre: 'cruce_ignora_desvio', claves: { gira_a_la_luz: 0, pasa_de_largo: 0 } },
  19: { dur: 2.8, m0: 0.0, ini: 41.7, nombre: 'parpados_pesados', claves: {} },
  20: { dur: 2.5, m0: 0.5, ini: 44.5, nombre: 'deriva_bandas_sonoras', claves: { bandas: 0 } },
  21: { dur: 2.4, m0: 0.0, ini: 47.0, nombre: 'mismo_neumatico_coche_apagado', claves: {} },
};
for (const k in PLANOS) PLANOS[k].total = +(PLANOS[k].m0 + PLANOS[k].dur + 1.5).toFixed(2);
const T1 = 1.3, T2 = 2.6, T3 = FR.ev.tFrena - 0.6 - 0.5, T4 = 2.5;   // tiempo de simulación = τ + Tn
PLANOS[1].claves.frena = +(FR.ev.tFrena - T1).toFixed(2); PLANOS[3].claves.frena = +(FR.ev.tFrena - T3).toFixed(2); PLANOS[4].claves.para = +(FR.ev.tPara - T4).toFixed(2); PLANOS[4].claves.frenada = +Math.max(0, FR.ev.tFrena - T4).toFixed(2);
// P9–P12, P14: perfiles de marcha en el tramo de las señas
const S9 = F.perfil({ z0: 462, v0: 9, vObj: (t, z) => z < 496 ? 7 : Math.max(0, Math.sqrt(Math.max(0, 2 * 2.2 * (507.3 - z)))), dur: 14 });          // te acercas despacio y paras junto a las señas
const S14 = F.perfil({ z0: 488, v0: 12.5, vObj: () => 12.5, dur: 8 });                                                                              // pasas de largo a 45 km/h
const T14 = (() => { for (let t = 0; t < 8; t += 0.01) if (S14.en(t).z + F.FH > Z.senas) return t - 0.5; return 0; })();
PLANOS[14].claves.pasa = 1.0;
const T18 = TG - 0.95; PLANOS[18].claves.gira_a_la_luz = +(TG - T18).toFixed(2); PLANOS[18].claves.pasa_de_largo = +(TPASA - T18).toFixed(2);
// P20: deriva hacia el arcén (nadie gira el volante) a 80 km/h
const S20 = F.perfil({ z0: 210, v0: 22.2, vObj: () => 22.2, xDe: t => F.XC + 1.9 * sm(0.3, 3.4, t), dur: 6 });
const T20B = (() => { for (let t = 0; t < 6; t += 0.01) if (S20.en(t).x + 0.78 > 3.45) return t; return 0; })(); PLANOS[20].claves.bandas = +(T20B + 0.5 - 0.3).toFixed(2);
// piezas sueltas de los insertos (coordenadas del coche)
const rbox3 = (x, y, z, a, b, c, r) => { const qx = Math.abs(x) - a + r, qy = Math.abs(y) - b + r, qz = Math.abs(z) - c + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; };
const capsulaP = (p, a, b, ra, rb) => { const pa = sub(p, a), ba = sub(b, a), h = cl(dot(pa, ba) / dot(ba, ba)); return len(sub(pa, mul(ba, h))) - mix(ra, rb, h); };
const elip = (q, a, b, c) => { const k0 = Math.hypot(q[0] / a, q[1] / b, q[2] / c), k1 = Math.hypot(q[0] / (a * a), q[1] / (b * b), q[2] / (c * c)) + 1e-12; return k0 * (k0 - 1) / k1; };
function candado(a, b) { const cuerpo = Math.abs(a) < 0.55 && b > -0.75 && b < 0.05, arco = Math.abs(Math.hypot(a, b - 0.05) - 0.34) < 0.1 && b > 0.05, ojo = Math.hypot(a, b + 0.35) < 0.1; return (cuerpo && !ojo) || arco ? 1 : 0; }
const PIEL = { alb: [0.3, 0.17, 0.11], spec: 0.25, rough: 12, piel: true };
// manos sobre el volante girado gv (rad)
function manosVolante(gv) { const c = Math.cos(-gv), s = Math.sin(-gv), V = CB.VOL, pos = sg => { const u = sg * (V.R - 0.01), x = u * c, y = u * s; return add(V.c, add(add(mul(V.e1, x), mul(V.e2, y)), mul(V.n, 0.03))); }; return [pos(-1), pos(1)]; }
// ------------------------------------------------------------------ plano(n, τ)
function plano(n, tau) {
  const pl = PLANOS[n], a = tau - pl.m0, k = ease(tau / pl.total); let P = { t: tau, expo: 3.0, halos: null, vista: 400, personas: [], objetos: [], lucesExtra: [], halos2: [] };
  const fijos = [NEU, CAJA, RAMA, ARB_OJOS];
  if (n === 1 || n === 21) {   // cámara baja y en marcha más allá del neumático, mirando hacia ti: los faros lo recortan en mitad del carril
    const ts = T1 + tau, s = n === 1 ? frA(ts) : { z: 383, x: 3.55, v: 0, pitch: 0, yaw: 0.05 }, c = heroe(s, n === 1 ? { t: ts, largas: true } : { t: tau, luces: false, S: { luzSalp: 0, oscuro: true }, cond: { ojos: 1, cabeceo: 0.4 } });
    Object.assign(P, { pos: [mix(1.42, 1.5, k), mix(0.58, 0.62, k), mix(Z.neu + 2.5, Z.neu + 2.0, k)], mira: [mix(1.75, 1.8, k), 0.3, Z.neu - 30], fov: 38, coches: [c], blurZ: 0.6, expo: n === 1 ? 3.6 : 4.6 });
    P.objetos = [...fijos]; }
  else if (n === 2) {   // desde el asiento de atrás, en penumbra: el neumático crece en el parabrisas
    const ts = T2 + tau, s = frA(ts), c = heroe(s, { t: ts, S: { luzSalp: 0.35 } });
    Object.assign(P, { pos: W(c, [mix(0.02, 0.0, k), 1.2, -0.62]), mira: W(c, [-0.1, 0.7, 10]), fov: 56, coches: [c], apertura: 0.35, foco: 6, blurZ: 0.5, expo: 3.2 }); P.objetos = [...fijos]; }
  else if (n === 3) {   // la mano en el volante: un tirón hacia el lado (tentación de esquivar) y vuelve recto; frenas
    const ts = T3 + tau, s = frA(ts), gv = 0.28 * Math.sin(Math.PI * sm(0.45, 1.25, a)) * (1 - sm(0.9, 1.3, a) * 0) , cond = { manos: manosVolante(gv), cabeceo: 0.03 + 0.04 * sm(0, 0.3, s.pitch) };
    const c = heroe(s, { t: ts, cond, S: { luzSalp: 0.5, giroVolante: gv } }), V = CB.VOL;
    const cam = [mix(-0.02, -0.04, k), mix(1.12, 1.1, k), mix(-0.22, -0.18, k)];
    Object.assign(P, { pos: W(c, cam), mira: W(c, add(V.c, [0.02, -0.02, 0.15])), fov: 46, coches: [c], apertura: 0.8, foco: len(sub(cam, V.c)), blurZ: 0.5, expo: 3.4 }); P.objetos = [...fijos]; }
  else if (n === 4) {   // cenital: la frenada recta; las líneas pasan bajo el coche y se detiene a unos metros del neumático
    const ts = T4 + tau, s = frA(ts), c = heroe(s, { t: ts }), zc = mix(s.z, Z.neu, 0.42);
    Object.assign(P, { pos: [mix(3.4, 2.6, k), mix(17, 15, k), zc - 2.5], mira: [F.XC, 0, zc + 0.6], arriba: [0, 0, 1], fov: 52, coches: [c], vista: 200, expo: 3.2 }); P.objetos = [...fijos]; }
  else if (n === 5) {   // bajo y detrás de tu coche parado: más allá del neumático, una caja y una rama en la calzada
    const s = frA(FR.ev.tPara + 1 + tau), c = heroe(s, { t: tau });
    Object.assign(P, { pos: [mix(3.5, 3.3, k), mix(1.05, 1.1, k), s.z - mix(7.5, 6.6, k)], mira: [1.7, 0.2, Z.caja + 1], fov: 30, coches: [c], blurZ: 0.6, expo: 3.2 }); P.objetos = [...fijos]; }
  else if (n === 6) {   // zoom lento hacia el arbusto del arcén: dos puntos de luz devuelven el brillo de tus faros
    const s = frA(FR.ev.tPara + 3 + tau), c = heroe(s, { t: tau });
    Object.assign(P, { pos: [2.4, 1.25, s.z + 1.4], mira: [ARB_OJOS.p[0] - 0.6, 0.58, Z.arb], fov: mix(26, 13, k), coches: [c], expo: 3.2, vista: 200 }); P.objetos = [...fijos];
    P.halos2.push(...halosOjos(P, c, sm(0.1, 0.5, tau))); }
  else if (n === 7) {   // una silueta quieta tras el arcén; la cabeza gira hacia tu coche
    const s = frA(FR.ev.tPara + 5 + tau), c = heroe(s, { t: tau }), gira = sm(0.5, 1.6, tau);
    P.personas = [SI.figura({ x: 8.2, z: Z.sil, yaw: mix(-0.2, -2.0, gira), t: tau, giraCabeza: 0.3 * gira })];
    Object.assign(P, { pos: [mix(3.2, 3.5, k), mix(0.85, 0.9, k), mix(Z.sil - 9.5, Z.sil - 8.6, k)], mira: [8.0, 1.2, Z.sil], fov: 34, coches: [c], expo: 3.3, vista: 200 }); P.objetos = [...fijos]; }
  else if (n === 8) {   // general: más adelante, entre árboles, un coche oscuro con todo apagado, de morro a la carretera
    const s = frA(FR.ev.tPara + 7 + tau), c = heroe(s, { t: tau });
    Object.assign(P, { pos: [mix(0.4, -0.6, k), mix(3.8, 3.4, k), mix(Z.neu + 8, Z.neu + 12, k)], mira: [-7.5, 0.6, Z.oculto + 1], fov: 44, coches: [c, OCULTO()], expo: 3.4, vista: 200 }); P.objetos = [...fijos]; }
  else if (n === 9) {   // las señas: por detrás de la silueta, la linterna agitándose hacia tus faros que se acercan despacio
    const ts = 1.6 + tau, s = S9.en(ts), c = heroe(s, { t: ts });
    const Fs = O.senas({ x: 4.6, z: Z.senas, yaw: Math.PI + 0.25, t: tau, agita: 1 }); P.personas = [Fs];
    conLinterna(P, Fs, W(c, [0, 1.1, 2]));
    Object.assign(P, { pos: [mix(6.9, 6.6, k), mix(1.25, 1.2, k), mix(Z.senas + 6.4, Z.senas + 5.6, k)], mira: [mix(2.9, 2.7, k), 1.0, Z.senas - 16], fov: 44, coches: [c, BERL_APAG()], expo: 2.8, apertura: 0.25, foco: 10 }); }
  else if (n === 10) {   // otro ángulo: tras la berlina apagada, una segunda silueta se asoma y espera
    const ts = 3.0 + tau, s = S9.en(ts), c = heroe(s, { t: ts }), as = sm(0.4, 1.4, tau);
    P.personas = [SI.figura({ x: 7.65, z: Z.berl + 0.6, yaw: -Math.PI / 2 - 0.3, agacha: mix(0.55, 0.12, as), t: tau, giraCabeza: -0.3 })];
    Object.assign(P, { pos: [mix(3.0, 3.2, k), mix(1.3, 1.35, k), mix(Z.berl - 6.2, Z.berl - 5.6, k)], mira: [6.9, 1.15, Z.berl + 0.3], fov: 38, coches: [c, BERL_APAG()], expo: 3.2, vista: 200 }); }
  else if (n === 11) {   // tu coche con los intermitentes, casi parado; las dos siluetas se acercan a la ventanilla
    const ts = 6.0 + tau, s = S9.en(ts), on = parpadeo(tau), c = heroe(s, { t: ts, E: { intermit: { izq: on, der: on } } }), u = sm(0.2, 3.2, tau), win = W(c, [1.3, 0, 0.1]);
    const F1 = O.senas({ x: mix(4.6, win[0] + 0.25, u), z: mix(Z.senas, win[2] + 0.6, u), yaw: -Math.PI / 2 - 0.4, t: tau, agita: 1 - u, anda: 0.7, fase: tau * 6 }), F2 = SI.figura({ x: mix(7.6, win[0] + 0.55, u), z: mix(Z.berl - 3.0, win[2] - 0.7, u), yaw: -Math.PI / 2 - 0.9, anda: 0.8, fase: tau * 6 + 1.5, t: tau });
    P.personas = [F1, F2]; conLinterna(P, F1, W(c, [0.3, 1.1, 0.2]), 0.8);
    Object.assign(P, { pos: [mix(-2.6, -2.2, k), mix(2.7, 2.5, k), mix(s.z - 6.5, s.z - 5.8, k)], mira: [3.6, 0.8, s.z + 4.2], fov: 54, coches: [c, BERL_APAG()], expo: 3.0 }); }
  else if (n === 12) {   // corte seco: las siluetas quietas, esperando en el arcén (tus faros las recortan)
    const c = heroe({ z: Z.senas - 13.5 }, { t: tau });
    const Fs = O.senas({ x: 4.6, z: Z.senas, yaw: Math.PI + 0.15, t: tau, agita: 0.15 }); P.personas = [Fs, SI.figura({ x: 5.7, z: Z.senas + 2.2, yaw: Math.PI - 0.4, t: tau, giraCabeza: 0.1 })];
    conLinterna(P, Fs, add(W(c, [0, 0.4, 3]), [0, -0.3, 0]), 0.35);
    Object.assign(P, { pos: [mix(1.0, 1.15, k), mix(1.2, 1.2, k), mix(Z.senas - 10.2, Z.senas - 9.6, k)], mira: [4.6, 1.0, Z.senas + 1], fov: 36, coches: [c, BERL_APAG()], expo: 3.0 }); }
  else if (n === 13) {   // inserto: el dedo pulsa el seguro (el botón se hunde, se enciende el piloto)
    const tp = 1.4, piloto = tau > tp ? 1 : 0, sep = tau < tp ? mix(0.1, 0, ease(tau / tp)) : mix(0, 0.08, ease((tau - tp - 0.15) / 0.4)), hund = Math.abs(tau - tp - 0.04) < 0.12 ? 1 : 0;
    const BT = CB.deMando([0, -0.072, 0]), N = CB.MANDO.n, EX = CB.MANDO.ex, EY = CB.MANDO.ey, desde = [-0.32, 0.7, 0.12];
    const extra = (x, y, z) => { const q = sub([x, y, z], BT), u = [dot(q, EX), dot(q, EY), dot(q, N)];
      let d = rbox3(u[0], u[1], u[2] - 0.004 + 0.004 * hund, 0.03, 0.02, 0.006, 0.004), m;
      const pu = add(BT, mul(N, 0.01 + sep)), dir = nrm(sub(pu, desde)), y0 = add(pu, mul(dir, -0.012)), nud = add(y0, mul(dir, -0.085)), qq = [x, y, z];
      const dd = Math.min(capsulaP(qq, y0, nud, 0.0085, 0.01), elip(sub(qq, add(nud, mul(dir, -0.04))), 0.045, 0.035, 0.05), capsulaP(qq, add(nud, mul(dir, -0.06)), add(nud, mul(dir, -0.3)), 0.032, 0.04));
      if (dd < d) return { d: dd, m: len(sub(qq, add(nud, mul(dir, -0.22)))) < 0.1 ? { alb: [0.03, 0.03, 0.035], spec: 0.2, rough: 8 } : PIEL };
      const ic = candado(u[0] / 0.014, (u[1] + 0.002) / 0.014), led = Math.abs(u[0]) < 0.01 && Math.abs(u[1] - 0.0145) < 0.0026 && u[2] > 0;
      if (led) m = { alb: [0.1, 0.1, 0.1], emit: [3.0 * piloto + 0.02, 0.5 * piloto + 0.01, 0.05 * piloto] };
      else if (ic > 0 && u[2] > 0) m = { alb: [0.7, 0.7, 0.72], spec: 0.5, rough: 40, emit: [0.35 * ic, 0.36 * ic, 0.4 * ic] };
      else m = { alb: [0.03, 0.03, 0.033], spec: 1.1, rough: 160, coat: 0.5 };
      return { d, m }; };
    const s = S9.en(4.5 + tau), c = heroe(s, { t: tau, cond: { manos: [null, null] }, S: { luzSalp: 0.6, extra } });
    const cam = add(BT, add(add(mul(N, mix(0.26, 0.22, k)), mul(EX, mix(0.11, 0.08, k))), mul(EY, 0.075)));
    Object.assign(P, { pos: W(c, cam), mira: W(c, add(BT, mul(EY, 0.01))), fov: 40, coches: [c], apertura: 1.0, foco: len(sub(cam, BT)), blurZ: 0.5, expo: 2.4,
      lucesExtra: [{ p: W(c, add(BT, mul(N, 0.03))), c: piloto ? [0.25, 0.05, 0.01] : [0.02, 0.02, 0.025], rango: 0.5 }, { p: W(c, [0, 1.0, 0.2]), c: [0.06, 0.06, 0.07], rango: 1.2 }] }); }
  else if (n === 14) {   // pasas de largo a 45 km/h con la ventanilla subida; la silueta de la linterna se queda atrás
    const ts = T14 + tau, s = S14.en(ts), c = heroe(s, { t: ts });
    const Fs = O.senas({ x: 4.6, z: Z.senas, yaw: Math.PI + 0.25 + 0.9 * sm(1.0, 2.2, tau), t: tau, agita: 1 - 0.6 * sm(1.2, 2.5, tau) }); P.personas = [Fs]; conLinterna(P, Fs, W(c, [0, 1.0, 0]));
    Object.assign(P, { pos: [mix(4.5, 4.4, k), mix(0.95, 1.0, k), mix(Z.senas + 7, Z.senas + 6.4, k)], mira: [mix(2.5, 2.2, k), 0.9, mix(Z.senas - 12, Z.senas + 30, ease(cl((tau - 0.6) / 1.6)))], fov: 50, coches: [c, BERL_APAG()], expo: 2.9, blurZ: 0.6 }); }
  else if (n === 15) {   // general: a lo lejos, la gasolinera iluminada; tu coche va hacia ella
    const ts = 25.6 + tau, s = HU.en(ts), c = heroe(s.H, { t: ts });
    Object.assign(P, { pos: [mix(-1.6, -1.0, k), mix(6.5, 5.6, k), s.H.z - mix(15, 12, k)], mira: [6, 0, s.H.z + 70], fov: 46, coches: [c], vista: 600, expo: 3.0 }); }
  else if (n === 16) {   // inserto: el móvil en tu mano marca el 112 (teclado iluminado, sin cifras); bajo la marquesina
    const s = HU.en(TPARA + 2), MV = [-0.17, 0.98, -0.12], dedo = Math.max(0, Math.sin(tau * 9)) * sm(0.3, 0.5, tau) * (1 - sm(1.6, 1.8, tau)), pul = Math.floor((tau - 0.3) * 9 / (2 * Math.PI));
    const extra = (x, y, z) => { const q = sub([x, y, z], MV), cA = Math.cos(0.9), sA = Math.sin(0.9), lx = q[0], ly = q[1] * cA + q[2] * sA, lz = q[2] * cA - q[1] * sA;
      const d = Math.max(Math.abs(lx) - 0.036, Math.abs(ly) - 0.074, Math.abs(lz) - 0.0045) - 0.003; let m = { alb: [0.015, 0.015, 0.018], spec: 1.2, rough: 200, coat: 0.6 };
      if (lz < -0.004 && Math.abs(lx) < 0.033 && Math.abs(ly) < 0.07) { const gx = Math.round(lx / 0.02), gy = Math.round((ly + 0.02) / 0.016), cx = lx - gx * 0.02, cy = ly + 0.02 - gy * 0.016, tecla = gy >= -2 && gy <= 1 && Math.abs(gx) <= 1;
        let e = 0.03; if (tecla && Math.hypot(cx, cy) < 0.0062) e = 0.35 + (pul >= 0 && ((pul * 7 + 3) % 12) === (gx + 1) + (gy + 2) * 3 && dedo > 0.5 ? 0.9 : 0);
        if (ly > 0.035 && ly < 0.05 && Math.abs(lx) < 0.022) e = Math.max(e, 0.25);
        m = { alb: [0.01, 0.01, 0.01], emit: [0.35 * e, 0.62 * e, 0.95 * e] }; if (gy === -3 && gx === 0 && Math.hypot(cx, cy) < 0.0075) m.emit = [0.1, 0.9, 0.3]; }
      const pul2 = add(MV, [0.0, 0.012, -0.03 - 0.012 * dedo]), dd = Math.min(capsulaP([x, y, z], pul2, add(pul2, [0.022, -0.018, -0.006]), 0.0078, 0.0088), capsulaP([x, y, z], add(pul2, [0.022, -0.018, -0.006]), add(pul2, [0.05, -0.045, -0.002]), 0.0088, 0.012));
      if (dd < d) return { d: dd, m: PIEL };
      const pal = elip(sub([x, y, z], add(MV, [0.055, -0.045, 0.02])), 0.045, 0.06, 0.03); if (pal < d) return { d: pal, m: PIEL };
      return { d, m }; };
    const c = heroe(s.H, { t: tau, cond: { manos: [null, null] }, S: { luzSalp: 0.25, extra } }), luzMovil = W(c, add(MV, [0, 0.04, -0.05]));
    Object.assign(P, { pos: W(c, [mix(-0.06, -0.08, k), mix(1.18, 1.16, k), mix(-0.36, -0.33, k)]), mira: W(c, MV), fov: 40, coches: [c], apertura: 1.2, foco: 0.3, expo: 2.6, lucesExtra: [{ p: luzMovil, c: [0.08, 0.13, 0.2], rango: 0.8 }] }); }
  else if (n === 17) {   // el retrovisor interior: unos faros te siguen a distancia constante
    const ts = 27.2 + tau, s = HU.en(ts), c = heroe(s.H, { t: ts, S: { luzSalp: 0.35 } }), b = berlina(s.B, { fuertes: true });
    const cam = [mix(-0.3, -0.27, k), mix(1.1, 1.11, k), mix(-0.2, -0.18, k)], esp = [0, 1.27, 0.385];
    const gap = s.H.z - s.B.z, ki = 1.2 / (1 + gap / 14);
    Object.assign(P, { pos: W(c, cam), mira: W(c, add(esp, [0.05, -0.13, 0.5])), fov: 42, coches: [c, b], apertura: 0.6, foco: len(sub(cam, esp)), blurZ: 0.5, expo: 3.2,
      halosExtra: [-1, 1].map(sg => ({ p: W(c, [sg * 0.03, 1.268, 0.4]), c: [1, 0.96, 0.9], i: ki, r: 0.035, corona: 3, tol: 0.1 })) }); }
  else if (n === 18) {   // el cruce: no tomas el desvío «a casa» (izquierda, a oscuras); giras hacia la gasolinera; los faros de detrás pasan de largo
    const ts = T18 + tau, s = HU.en(ts), on = parpadeo(ts), c = heroe(s.H, { t: ts, E: { intermit: { der: s.H.z > Z.cruce + 4 ? on : 0 } } }), b = berlina(Object.assign({}, s.B, { x: s.B.x - 0.6 * sm(0.5, 2.5, tau) }), { fuertes: true });
    Object.assign(P, { pos: [mix(-13, -11, k), mix(10.5, 9.5, k), mix(598, 603, k)], mira: [mix(3, 5, k), 0, mix(626, 630, k)], fov: 50, coches: [c, b], vista: 400, expo: 2.8 }); }
  else if (n === 19) {   // interior en penumbra, tu cara: los párpados pesan cada vez más
    const z = 250 + 22.2 * tau, ojos = mix(0.25, 0.7, sm(0, 2.8, tau)) + 0.3 * Math.max(0, Math.sin(Math.PI * cl((tau - 1.2) / 0.5))) + 0.35 * Math.max(0, Math.sin(Math.PI * cl((tau - 2.6) / 0.9)));
    const c = heroe({ x: F.XC, z, v: 22.2 }, { t: tau, cond: { ojos: Math.min(1, ojos), cabeceo: 0.04 + 0.12 * sm(1.5, 3.5, tau) } });
    const cam = [mix(-0.31, -0.33, k), mix(1.235, 1.225, k), mix(-0.03, -0.05, k)], mira = [-0.37, mix(1.2, 1.17, k), -0.42];
    Object.assign(P, { pos: W(c, cam), mira: W(c, mira), fov: 42, coches: [c], apertura: 1.4, foco: len(sub(cam, mira)) - 0.08, blurZ: 0.6, expo: 3.0 }); }
  else if (n === 20) {   // la deriva: el coche se va solo hacia el arcén; la rueda pisa las bandas sonoras y la cámara tiembla
    const ts = tau, s = S20.en(ts), sobre = s.x + 0.78 > 3.45 ? 1 : 0, vib = sobre ? 0.004 * Math.sin(ts * 2 * Math.PI * 74) : 0, c = heroe(Object.assign({}, s, { alt: vib }), { t: ts, cond: { ojos: 0.9, cabeceo: 0.3 } });
    const sh = sobre ? 0.012 : 0, j = q => (h1(Math.floor(ts * 60) * 3 + q) - 0.5) * 2 * sh, cam = [1.55 + j(1), 0.72 + j(2), 3.1];
    Object.assign(P, { pos: W(c, cam), mira: W(c, [0.95 + j(3), 0.15, 9.5]), fov: 62, coches: [c], blurZ: 1.2, expo: 3.0 }); }
  if (!P.objetos.length && n !== 13 && n !== 16 && n !== 17 && n !== 19) P.objetos = [];
  if (n !== 13 && n !== 16 && n !== 19) P.objetos.push(...paisaje(P.pos, P.mira));
  P.halos = halos(P); P.halos.push(...P.halos2); if (P.halosExtra) P.halos.push(...P.halosExtra); P.n = n; P.tau = tau; return P;
}
module.exports = { PLANOS, plano, FR, HU, ZA, Z, S9, S14, S20, T1, T2, T3, T4, T14, T18, NEU, OJOS };
