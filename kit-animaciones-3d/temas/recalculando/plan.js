'use strict';
/* PLAN DE «RECALCULANDO»: 13 planos, cada uno un clip independiente (0,5 s de margen antes en los de acción y 1,5 s después).
   τ = tiempo del clip; la acción nominal va de m0 a m0 + dur. plano(n, τ) -> P para cgi.trazar/post.
   Historia: se pasa la salida al atardecer y sigue (sin choque); el navegador recalcula; toma la siguiente; suelta el examen y los dulces;
   la línea de ruta nace donde está el coche; carretera secundaria entre campos; mirador sobre el mar; de noche, parado y a salvo en el
   arcén con las de emergencia; al alba vuelve a la autovía. */
const E = require('./cgi.js'), CB = require('../vaho/cabina.js'), CD = require('../sueno_volante/conductor.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a)), nrm = a => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const h1 = x => fract(Math.sin(x * 91.3 + 7.1) * 43758.5453), lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const ease = x => { x = cl(x); return x * x * (3 - 2 * x); };
const AZUL = [0.008, 0.1, 0.72], PINT = [[0.82, 0.84, 0.87], [0.05, 0.05, 0.06], [0.5, 0.52, 0.56], [0.45, 0.06, 0.04], [0.6, 0.6, 0.58]];
const PLANOS = {
  1: { dur: 2.0, m0: 0.5, nombre: 'se_pasa_la_salida', claves: { cartel: 0.55, salida: 2.4 } },
  2: { dur: 2.6, m0: 0.0, nombre: 'navegador_recalcula', claves: { redibuja: 0.3, ruta_nueva: 1.3 } },
  3: { dur: 2.2, m0: 0.0, nombre: 'mapa_ruta_nueva', claves: { ruta_nueva: 0.25 } },
  4: { dur: 2.3, m0: 0.5, nombre: 'intermitente_y_salida', claves: { intermitente: 0.5, entra_salida: 2.6 } },
  5: { dur: 3.2, m0: 0.0, nombre: 'examen_sello_rojo', claves: { sello_rojo: 0.0, arruga: 0.9, lanza: 1.9 } },
  6: { dur: 3.3, m0: 0.0, nombre: 'cierra_los_dulces_frena', claves: { cierra: 0.9, frena: 2.3 } },
  7: { dur: 3.4, m0: 0.5, nombre: 'la_linea_nace_del_coche', claves: { linea_nace: 0.9 } },
  8: { dur: 4.2, m0: 0.0, nombre: 'cenital_ruta_vieja_y_nueva', claves: {} },
  9: { dur: 3.8, m0: 0.0, nombre: 'secundaria_entre_campos', claves: { duda: 1.6 } },
  10: { dur: 3.9, m0: 0.0, nombre: 'mirador_sobre_el_mar', claves: { aparca: 3.7 } },
  11: { dur: 3.6, m0: 0.0, nombre: 'noche_arcen_emergencia', claves: { estelas: 0.2 } },
  12: { dur: 3.1, m0: 0.0, nombre: 'se_aleja_y_sube', claves: {} },
  13: { dur: 3.3, m0: 0.5, nombre: 'alba_se_incorpora', claves: { arranca: 0.5, intermitente: 0.5 } },
};
for (const k in PLANOS) PLANOS[k].total = +(PLANOS[k].m0 + PLANOS[k].dur + 1.5).toFixed(2);

// ------------------------------------------------------------------ coches
function heroe(s, op = {}) {   // s: { x, z, yaw, pitch }
  const t = op.t || 0, cond = CD.conductor(Object.assign({ ojos: 0, cabeceo: 0.02 }, op.cond || {}));
  const S = Object.assign({ ocupantes: op.sinConductor ? [] : [cond], t, boton: {}, pulsa: {}, luzSalp: 0.6, encendido: 1 }, op.S || {});
  const v = op.v || 0, giro = (s.z || 0) / 0.315;
  return { tipo: 'abierto', heroe: true, x: s.x, z: s.z, yaw: s.yaw || 0, roll: s.roll || 0, pitch: s.pitch || 0, alt: 0, color: AZUL, S, luces: op.luces,
    E: Object.assign({ giro: [giro, giro, giro, giro], w: [0, 0, 0, 0].map(() => v / 0.315), dir: s.dir || 0, comp: [0, 0, 0, 0], freno: 0, cruce: op.cruce == null ? 1 : op.cruce, intermit: {} }, op.E || {}) }; }
function turismo(x, z, yaw, v, col) { const g = z / 0.315 * (yaw ? -1 : 1); return { tipo: 'turismo', x, z, yaw, color: PINT[col % PINT.length], luces: true, E: { giro: [g, g, g, g], w: [0, 0, 0, 0].map(() => v / 0.315), dir: 0, comp: [0, 0, 0, 0], cruce: 1, intermit: {} } }; }
function trafico(t, z0, op = {}) {   // tráfico de día: algunos coches en ambos sentidos
  const L = [];
  for (const [x, dz, v, col] of op.contrarios === false ? [] : [[-15.25, 120, 30, 0], [-11.75, 260, 27, 2], [-15.25, 420, 31, 1], [-11.75, 40, 28, 4]]) L.push(turismo(x, z0 + dz - v * t, Math.PI, v, col));
  for (const [x, dz, v, col] of op.mismos || []) L.push(turismo(x, z0 + dz + v * t, 0, v, col));
  return L; }
const W = (c, l) => E.aMundo(E.marcoCoche(c), l);
const parpadeo = (t, t0 = 0) => t >= t0 && fract((t - t0) / 0.7) < 0.5 ? 1 : 0;
// halos de las luces que se ven en el plano (faros, pilotos, intermitentes, emergencia, farolas de noche)
function halos(P) { const H = [], noche = P.hora === 'noche', kd = noche ? 1 : (P.hora === 'alba' ? 0.45 : 0.3);
  if (noche && P.lugar !== 'campo') for (const F of E.FAR) { if (Math.abs(F.z - P.pos[2]) > 520) continue; H.push({ p: [F.cab[0], F.cab[1] - 0.14, F.z], c: [1.0, 0.52, 0.16], i: 0.55, r: 0.4, corona: 5 }); }
  for (const c of P.coches) { const Ec = c.E || {}; if (c.luces === false) continue;
    for (const s of [-1, 1]) { if (Ec.cruce !== 0) H.push({ p: W(c, [s * 0.58, 0.72, 2.07]), c: [1, 0.95, 0.86], i: (c.heroe ? 0.45 : 0.6) * kd, r: 0.08, raya: noche, corona: 4 });
      H.push({ p: W(c, [s * 0.64, 0.8, -2.17]), c: [1, 0.04, 0.02], i: 0.14 * (1 + 2 * (Ec.freno || 0)) * Math.max(kd, 0.5), r: 0.06, corona: 4 }); }
    const it = Ec.intermit || {}; for (const [lado, s] of [['izq', -1], ['der', 1]]) if (it[lado]) H.push({ p: W(c, [s * 0.82, 0.74, 2.0]), c: [1, 0.48, 0.05], i: 0.8 * Math.max(kd, 0.6), r: 0.08 }, { p: W(c, [s * 0.82, 0.8, -2.12]), c: [1, 0.48, 0.05], i: 0.8 * Math.max(kd, 0.6), r: 0.08 }); }
  return H; }
// estelas de luz del tráfico nocturno (exposición larga): faros blancos de frente, pilotos rojos de espaldas
function estelas(t, zc) { const S = [], EXP = 0.32;
  const carril = (x, dir, v, n, fase) => { for (let i = 0; i < n; i++) { const L = 360, z = zc - 180 + fract((fase + i / n) + dir * v * t / L) * L, z1 = z, z0 = z - dir * v * EXP;
      for (const s of [-1, 1]) { S.push({ a: [x + s * 0.58, 0.68, z0 + dir * 2.05], b: [x + s * 0.58, 0.68, z1 + dir * 2.05], c: [1, 0.9, 0.75], i: 0.9, r: 0.09, cola: true });
        S.push({ a: [x + s * 0.64, 0.8, z0 - dir * 2.15], b: [x + s * 0.64, 0.8, z1 - dir * 2.15], c: [1, 0.06, 0.02], i: 0.55, r: 0.07, cola: true }); } } };
  carril(1.75, 1, 31, 4, 0.13); carril(5.25, 1, 26, 3, 0.61); carril(-11.75, -1, 29, 4, 0.37); carril(-15.25, -1, 32, 3, 0.83);
  return S; }
// ------------------------------------------------------------------ trayectorias
const XL = 5.25, XS = 8.3;                                                  // carril derecho y arcén
const xSalida1 = z => z < 1045 ? XL : z < 1100 ? mix(XL, 8.25, sm(1045, 1100, z)) : E.xSal(E.SAL[1], z);
const xMissed = z => z < 192 ? XL : (z < 200 ? mix(XL, 8.25, sm(192, 200, z)) : E.xSal(E.SAL[0], z));   // la ruta vieja: la salida que se pasó
const XCR = 1.4, xCampo = z => E.xc(z) + XCR;
const xMir = z => { const xm = E.xc(E.MIR.z0) + 1.35; return z < E.MIR.z0 - 20 ? xCampo(z) : mix(xCampo(Math.min(z, E.MIR.z0)), xm, sm(E.MIR.z0 - 20, E.MIR.z0 + 12, z)); };
const dd = (f, z) => (f(z + 0.4) - f(z - 0.4)) / 0.8;
const sobre = (f, z, op = {}) => ({ x: f(z), z, yaw: Math.atan(dd(f, z)), pitch: op.pitch || 0 });
const ruta = (f, z0, z1, op = {}) => Object.assign({ f, dfdz: z => dd(f, z), z0, z1, ancho: 1.1 }, op);
// ------------------------------------------------------------------ mano, hoja de examen y caja de dulces (coordenadas del coche)
const HOJA = [0.3, 0.483, -0.22], CAJA = [0.47, 0.481, -0.5];
function marcoMano(w, haciaDedos, arriba) { const ez = nrm(haciaDedos), ex = nrm(cross(arriba, ez)), ey = cross(ez, ex); return { w, ex, ey, ez }; }
// ------------------------------------------------------------------ plano(n, τ)
function plano(n, tau) {
  const pl = PLANOS[n], a = tau - pl.m0, k = ease(tau / pl.total); let P = { t: tau, expo: 1.0, halos: null, vista: 600, hora: 'ocaso', lugar: 'autovia' };
  if (n === 1) {   // persecución lateral alta: el cartel verde y la salida pasan por la derecha; el coche sigue recto
    const v = 33, z = 150 + v * tau, c = heroe({ x: XL, z }, { t: tau, v });
    Object.assign(P, { pos: [mix(0.2, 0.8, k), mix(7.2, 6.6, k), z + mix(-10.5, -9, k)], mira: [mix(7.6, 7.9, k), 0.3, z + mix(7, 8, k)], fov: 56, coches: [c, ...trafico(tau, 200, { mismos: [[1.75, -30, 33, 4]] })], blurZ: 0.8, vista: 500 }); }
  else if (n === 2) {   // interior: la pantalla se redibuja y la ruta nueva sale del punto del coche; la mano tranquila en el volante
    const v = 29, z = 340 + v * tau, c = heroe({ x: XL, z }, { t: tau, v, S: { nav: { barrido: sm(0.3, 1.25, tau), crece: sm(1.3, 2.5, tau), vieja: sm(1.3, 2.0, tau) }, luzSalp: 0.8 } });
    const cam = [mix(0.03, 0.0, k), mix(1.2, 1.17, k), mix(-0.42, -0.3, k)], mira = [mix(-0.13, -0.1, k), 0.97, 0.42];
    Object.assign(P, { pos: W(c, cam), mira: W(c, mira), fov: 50, coches: [c, ...trafico(tau, 340)], apertura: 0.5, foco: len(sub(cam, [-0.02, 1.0, 0.47])), blurZ: 0.6 }); }
  else if (n === 3) {   // el mapa estilizado de cerca: la ruta vieja gris detrás y la nueva se dibuja desde el coche
    const v = 29, z = 420 + v * tau, c = heroe({ x: XL, z }, { t: tau, v, S: { nav: { barrido: 1, crece: sm(0.25, 2.2, tau), vieja: 1, pan: mix(0.15, -0.1, k) }, luzSalp: 0.8 } });
    const cam = [mix(0.05, 0.0, k), mix(1.05, 1.03, k), mix(0.02, 0.1, k)], mira = [mix(0.02, -0.02, k), 1.0, 0.47];
    Object.assign(P, { pos: W(c, cam), mira: W(c, mira), fov: 33, coches: [c], apertura: 1.1, foco: len(sub(cam, mira)), blurZ: 0.6, vista: 300 }); }
  else if (n === 4) {   // general exterior: intermitente derecho, toma la salida siguiente con la línea luminosa guiando
    const z = 1010 + 27 * tau - 0.5 * tau * tau, v = 27 - tau, s = sobre(xSalida1, z), c = heroe(s, { t: tau, v, E: { intermit: { der: parpadeo(tau, 0.5) }, freno: sm(2, 2.4, tau) * 0.5 } });
    Object.assign(P, { pos: [s.x + mix(-7, -4, k), mix(7.5, 9.5, k), z + mix(-17, -15, k)], mira: [s.x + mix(1.5, 4, k), 0.2, z + mix(12, 16, k)], fov: 52, coches: [c, ...trafico(tau, 1050, { mismos: [[1.75, 30, 31, 2]] })], blurZ: 0.6,
      ruta: [ruta(xSalida1, z + 2.3, z + 2.3 + 75, { k: sm(0.2, 0.7, tau), fase: z * 0.4 })] }); }
  else if (n === 5) {   // inserto: hoja de examen con sello rojo en el asiento; la mano la arruga y la lanza atrás; empuje lento
    P.lugar = 'campo'; const v = 17, z = 60 + v * tau, s = sobre(xCampo, z);
    const ap = sm(0.2, 0.85, tau), cierra = sm(0.9, 1.5, tau), lanza = sm(1.9, 2.45, tau), vuelve = sm(2.5, 3.3, tau);
    const hoja = { c: HOJA, yaw: 0.18, arruga: cierra };
    const wPos = lerp3(lerp3([-0.15, 0.78, -0.05], add(HOJA, [-0.09, 0.05, 0.0]), ap), [-0.05, 0.98, -0.75], lanza);
    const mano = (tau > 0.12 && vuelve < 0.98) ? Object.assign(marcoMano(lerp3(wPos, [-0.3, 0.8, -0.1], vuelve), lerp3([1, -0.45, 0.05], [0.6, 0.6, -0.8], lanza), [0.15, 1, 0]), { curl: 0.15 + 0.85 * cierra * (1 - sm(1.95, 2.15, tau)), pulgar: 0.1 + 0.8 * cierra }) : null;
    if (mano) { const palma = add(add(mano.w, mul(mano.ez, 0.06)), mul(mano.ey, -0.04)); hoja.bola = palma;
      if (tau > 2.05) { const u = tau - 2.05, v0 = add(mul(mano.ez, 0.4), [0, 1.2, -2.4]); hoja.bola = add(add([-0.05, 0.98, -0.75], mul(v0, u)), [0, -4.9 * u * u, 0]); hoja.c = hoja.bola; } }
    else if (tau > 2.05) { hoja.c = [0, -5, 0]; }
    const c = heroe(s, { t: tau, v, S: { hoja, caja: { c: CAJA, yaw: -0.2, tapa: 0 }, mano, luzSalp: 0.4 } });
    const cam = [mix(0.5, 0.44, k), mix(1.2, 1.06, k), mix(0.12, 0.02, k)], mira = [mix(0.34, 0.33, k), 0.5, mix(-0.3, -0.27, k)];
    Object.assign(P, { pos: W(c, cam), mira: W(c, mira), fov: mix(56, 46, k), coches: [c], apertura: 0.7, foco: len(sub(cam, HOJA)), blurZ: 0.5, vista: 300 }); }
  else if (n === 6) {   // inserto: la caja de dulces abierta; la mano la cierra y la aparta; el ocaso en el retrovisor; el coche frena
    P.lugar = 'campo'; const fr = sm(2.3, 2.7, tau) * (1 - sm(3.6, 4.4, tau)), z = 120 + 17 * tau - 2.2 * Math.max(0, tau - 2.3) ** 2, v = 17 - 4.4 * Math.max(0, tau - 2.3), s = sobre(xCampo, z, { pitch: 0.018 * fr });
    const ap = sm(0.15, 0.75, tau), cierra = sm(0.85, 1.45, tau), aparta = sm(1.55, 2.25, tau), vuelve = sm(2.35, 3.1, tau);
    const desp = [-0.06 * aparta, 0, 0.17 * aparta], caja = { c: add(CAJA, desp), yaw: -0.2 + 0.25 * aparta, tapa: cierra };
    const tapaPunta = add(caja.c, [0.0, 0.075, 0.09]);
    const wPos = lerp3(lerp3([-0.15, 0.8, -0.1], add(tapaPunta, [-0.04, 0.03 + 0.06 * (1 - cierra), -0.06 + 0.05 * (1 - cierra)]), ap), add(caja.c, [-0.08, 0.09, -0.02]), sm(1.4, 1.6, tau));
    const mano = (tau > 0.08 && vuelve < 0.98) ? Object.assign(marcoMano(lerp3(wPos, [-0.3, 0.8, -0.1], vuelve), [0.75, -0.55, 0.25], [0.1, 1, 0.2]), { curl: 0.25 + 0.25 * sm(1.4, 1.7, tau), pulgar: 0.3 }) : null;
    const c = heroe(s, { t: tau, v, S: { caja, mano, luzSalp: 0.4 }, E: { freno: fr } });
    const tem = 0.006 * fr * Math.sin(tau * 40);
    const cam = [mix(0.15, 0.2, k), mix(0.98, 0.93, k) + tem, mix(-0.12, -0.05, k)], mira = [mix(0.42, 0.4, k), mix(0.58, 0.62, k), mix(-0.42, -0.36, k)];
    Object.assign(P, { pos: W(c, cam), mira: W(c, mira), fov: 56, coches: [c], apertura: 0.55, foco: len(sub(cam, CAJA)), blurZ: 0.5, vista: 300, sol: nrm([0.3, 0.06, -1]) }); }
  else if (n === 7) {   // contrapicado trasero bajo: la línea de ruta nace donde está el coche y se alarga hacia delante
    P.lugar = 'campo'; const v = 16, z = 205 + v * tau, s = sobre(xCampo, z), c = heroe(s, { t: tau, v });
    const nace = sm(0.9, 1.15, tau), largo = 2 + 70 * ease(cl((tau - 0.9) / 2.6));
    Object.assign(P, { pos: W(c, [mix(-0.3, 0.1, k), mix(0.95, 1.1, k), mix(-11, -9.6, k)]), mira: W(c, [-1.4, 0.7, 18]), fov: 50, coches: [c], blurZ: 0.7, vista: 450,
      ruta: nace > 0 ? [ruta(xCampo, z - 1.6, z - 1.6 + largo, { k: 1.5 * nace, ancho: 1.3, fase: z * 0.5 - tau * 9 })] : null }); }
  else if (n === 8) {   // cenital alto: la ruta vieja gris apagada detrás (la salida perdida); la nueva, azul, por delante; el coche nunca vuelve
    const v = 29, z = 245 + v * tau, c = heroe({ x: XL, z }, { t: tau, v });
    Object.assign(P, { pos: [mix(10, 9, k), mix(58, 66, k), z + mix(-16, -10, k)], mira: [mix(7, 6.5, k), 0, z + mix(14, 18, k)], arriba: [0, 0, 1], fov: 52, coches: [c, ...trafico(tau, 280, { mismos: [[1.75, -40, 32, 0], [1.75, 70, 31, 3]] })], vista: 400,
      ruta: [ruta(xMissed, 120, 430, { gris: true, k: 1, ancho: 1.0 }), ruta(() => XL, z + 2.3, z + 2.3 + 140 + 20 * tau, { fase: -tau * 14 })] }); }
  else if (n === 9) {   // la secundaria entre campos dorados: el coche serpentea, la ruta se alarga, una leve duda
    P.lugar = 'campo'; const duda = sm(1.4, 1.9, tau) * (1 - sm(2.3, 3.0, tau)), z = 390 + 16 * tau - 3.2 * Math.max(0, tau - 1.4) ** 2 * (tau < 2.6 ? 1 : 0) - (tau >= 2.6 ? 4.6 * (tau - 2.0) - 1.15 : 0) * 0;
    const zz = 390 + 16 * tau - 2.2 * sm(1.4, 3.0, tau) * 1.6, xo = 0.25 * duda * Math.sin((tau - 1.4) * 6), s = sobre(z => xCampo(z) + xo * 0, zz), c = heroe(Object.assign(s, { x: s.x + xo, yaw: s.yaw + 0.05 * duda * Math.cos((tau - 1.4) * 6) }), { t: tau, v: 16 - 6 * duda, E: { freno: duda } });
    void z; const xm = s.x;
    Object.assign(P, { pos: [xm + mix(15, 11, k), mix(22, 18, k), zz + mix(-20, -12, k)], mira: [xm - 1, 0.5, zz + mix(9, 13, k)], fov: 50, coches: [c], vista: 450,
      ruta: [ruta(xCampo, zz + 2.3, zz + 2.3 + 25 + 80 * ease(tau / pl.total), { k: 0.9, fase: zz * 0.4 })] }); }
  else if (n === 10) {   // llega al mirador; el mar; el sol toca el agua; aparca junto a la barandilla; la cámara sube
    P.lugar = 'campo'; P.mirador = true; const zf = E.MIR.z1 - 11.5, T = 3.7, v0 = 2 * 18.5 / T, u = Math.min(tau, T), z = zf - 18.5 + v0 * u - v0 / (2 * T) * u * u, v = Math.max(0, v0 * (1 - u / T));
    const s = sobre(xMir, z), c = heroe(s, { t: tau, v, E: { freno: tau > 2.4 ? 1 : 0 } }), xm = E.xc(E.MIR.z0);
    Object.assign(P, { pos: [xm + mix(-3.5, -2.5, k), mix(1.6, 8.5, ease(tau / 4.8)), mix(724, 731, k)], mira: [xm + mix(1.6, 0.8, k), mix(0.8, -2, k), mix(745, 790, k)], fov: 54, coches: [c], vista: 500 }); }
  else if (n === 11) {   // la misma autovía de noche: parado en el arcén con las de emergencia; las estelas del tráfico pasan; órbita lenta
    P.hora = 'noche'; const zc = 600, c = heroe({ x: XS, z: zc }, { t: tau, v: 0, cruce: 0, E: { intermit: { izq: parpadeo(tau), der: parpadeo(tau) } }, S: { luzSalp: 0.5 } });
    const ang = mix(2.3, 1.95, k), R0 = mix(10.8, 11.5, k);
    Object.assign(P, { pos: [XS + R0 * Math.sin(ang), mix(2.6, 3.2, k), zc + R0 * Math.cos(ang)], mira: [XS - 0.15, 0.75, zc - 0.2], fov: 50, coches: [c], estelas: estelas(tau, zc), expo: 2.6, vista: 520 }); }
  else if (n === 12) {   // la cámara se aleja y sube; el coche pequeño y quieto en el arcén, con las de emergencia
    P.hora = 'noche'; const zc = 600, c = heroe({ x: XS, z: zc }, { t: tau, v: 0, cruce: 0, E: { intermit: { izq: parpadeo(tau + 0.3), der: parpadeo(tau + 0.3) } }, S: { luzSalp: 0.5 } });
    const kk = ease(tau / (pl.total - 0.3));
    Object.assign(P, { pos: [mix(17.9, 42, kk), mix(3.2, 36, kk), zc + mix(-3.8, -42, kk)], mira: [mix(7.1, 4, kk), mix(0.8, 0, kk), zc + mix(3, 22, kk)], fov: mix(50, 56, kk), coches: [c], estelas: estelas(tau + 3.6, zc), expo: 2.6, vista: 600 }); }
  else {   // P13: alba; el arcén vacío; el coche arranca, intermitente izquierdo, y se incorpora (la mitad baja libre)
    P.hora = 'alba'; const u = Math.max(0, a), z = 600 + 1.6 * u * u + 2.5 * u * u * u * 0.3, xx = mix(XS, XL, sm(603, 628, z)), xn = mix(XS, XL, sm(603, 628, z + 0.4)), yaw = Math.atan2(xn - xx, 0.4);
    const c = heroe({ x: xx, z, yaw }, { t: tau, v: 3.2 * u, E: { intermit: { izq: tau < 3.2 ? parpadeo(tau, 0.5) : 0 } } });
    Object.assign(P, { pos: [mix(2.8, 3.4, k), mix(5.2, 5.6, k), mix(578, 582, k)], mira: [mix(6.2, 6.0, k), mix(-8, -7.5, k), 640], fov: 52, coches: [c, ...trafico(tau, 650, { mismos: [[1.75, -60, 30, 2]] })], expo: 1.15, vista: 700 }); }
  P.halos = halos(P);
  P.n = n; P.tau = tau; return P;
}
module.exports = { PLANOS, plano, heroe, estelas, xSalida1, xMissed, xCampo, xMir };
