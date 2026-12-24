'use strict';
/* DE NOCHE · FÍSICA (simulación, no fotogramas clave). TU compacto (1250 kg) en su carril (x 1,75, sentido +Z).
     frenada(): a 80 km/h ves un neumático; tiempo de reacción y frenada RECTA (ABS, sin volantazo: dirección 0) hasta parar a
       unos metros del objeto. Deceleración 7,0 m/s² con subida en 0,3 s; cabeceo y rebote como muelle amortiguado.
     perfil(op): marcha con velocidad objetivo vObj(t) (o vObj(z)) y límites de aceleración/frenada; deriva lateral x(t) opcional
       (P20: el coche se va hacia el arcén sin que nadie gire). Devuelve en(t) -> { z, x, yaw, v, a, pitch, alt, giro, dir, freno }.
     huida(): TU coche a 40–50 km/h hacia la gasolinera con un coche que te sigue (temas/choque_trasero/fisica.simularHuida). */
const CT = require('../choque_trasero/fisica.js');
const R = 0.315, XC = 1.75, FH = 2.07;
const cl = (x, a, b) => x < a ? a : x > b ? b : x, sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
function pasoSusp(s, acc, dt) { const w = 9.5, z = 0.32, wh = 11, zh = 0.35, obj = -acc * 0.0038;
  s.dp += (-w * w * (s.p - obj) - 2 * z * w * s.dp) * dt; s.p += s.dp * dt; s.dh += (-wh * wh * s.h - 2 * zh * wh * s.dh) * dt; s.h += s.dh * dt; }
function muestreo(est, dt) { return t => { const i = cl(t / dt, 0, est.length - 1.001), k = Math.floor(i), f = i - k, a = est[k], b = est[k + 1] || a, o = {};
  for (const key in a) o[key] = typeof a[key] === 'number' ? a[key] + (b[key] - a[key]) * f : a[key]; o.t = t; return o; }; }
// ---------------------------------------------------------------- frenada recta ante el objeto
function frenada(op = {}) {
  const o = Object.assign({ v0: 80 / 3.6, tVe: 1.0, reaccion: 0.9, dec: 7.0, subida: 0.3, dur: 12, dt: 1 / 480 }, op);
  const H = { z: 0, x: XC, v: o.v0, a: 0, s: { p: 0, dp: 0, h: 0, dh: 0 } }, est = [], ev = { tVe: o.tVe, tFrena: o.tVe + o.reaccion, tPara: null, zFrena: null, zPara: null };
  for (let it = 0; it * o.dt <= o.dur + 1e-9; it++) { const t = it * o.dt; let a = 0, freno = 0;
    if (t > ev.tFrena) { a = -o.dec * sm(0, o.subida, t - ev.tFrena); freno = 1; if (ev.zFrena == null) ev.zFrena = H.z; }
    else if (t > ev.tVe + 0.35) a = -0.6;                                  // levanta el pie del acelerador
    if (H.v <= 0 && a < 0) { a = 0; H.v = 0; if (ev.tPara == null) { ev.tPara = t; ev.zPara = H.z; } }
    H.a = a; pasoSusp(H.s, ev.tPara != null ? 0 : a, o.dt); H.v = Math.max(0, H.v + a * o.dt); H.z += H.v * o.dt;
    est.push({ z: H.z, x: H.x, yaw: 0, v: H.v, a, pitch: H.s.p, alt: H.s.h, giro: H.z / R, dir: 0, freno: ev.tPara != null ? 1 : freno }); }
  return { en: muestreo(est, o.dt), ev, dt: o.dt }; }
// ---------------------------------------------------------------- perfil genérico de marcha
function perfil(op = {}) {
  const o = Object.assign({ z0: 0, v0: 0, vObj: () => 12.5, aMax: 1.6, dMax: 4.5, xDe: null, dur: 15, dt: 1 / 240 }, op);
  const H = { z: o.z0, v: o.v0, s: { p: 0, dp: 0, h: 0, dh: 0 } }, est = [];
  for (let it = 0; it * o.dt <= o.dur + 1e-9; it++) { const t = it * o.dt, vw = o.vObj(t, H.z), a = cl(1.6 * (vw - H.v), -o.dMax, o.aMax * (1 - 0.5 * sm(8, 14, H.v)));
    pasoSusp(H.s, a, o.dt); H.v = Math.max(0, H.v + a * o.dt); H.z += H.v * o.dt;
    const x = o.xDe ? o.xDe(t) : XC, xd = o.xDe ? (o.xDe(t + 0.05) - o.xDe(t - 0.05)) / 0.1 : 0, yaw = H.v > 0.3 ? Math.atan2(xd, H.v) : 0;
    est.push({ z: H.z, x, yaw, v: H.v, a, pitch: H.s.p, alt: H.s.h, giro: H.z / R, dir: yaw * 2.2, freno: a < -0.8 ? 1 : 0 }); }
  return { en: muestreo(est, o.dt), dt: o.dt }; }
const huida = op => CT.simularHuida(op);
module.exports = { frenada, perfil, huida, GAS: CT.GAS, xRuta: CT.xRuta, XC, FH, R };
