'use strict';
/* TE CHOCAN POR DETRÁS · FÍSICA (simulación, no fotogramas clave). Dos coches en el mismo carril (x 1,75, sentido +Z):
   TU compacto (1250 kg, parachoques trasero a −2,165 m del centro) y la berlina (1550 kg, frontal a +2,42 m).
   Movimiento longitudinal con integración a 480 Hz; contacto de parachoques con muelle–amortiguador (restitución ≈ 0,25),
   cabeceo y rebote de cada coche como muelle amortiguado excitado por la aceleración y por el golpe, ruedas que giran
   con la distancia recorrida. pitch > 0 = morro abajo (convención de R.marcoCoche).
     A = simularToque(): 70 km/h; la berlina se acerca, toca, tu coche suelta gas, frena y para; la berlina para detrás.
     B = simularHuida(): parado tras el toque, arrancas despacio con los intermitentes a 40–50 km/h; la berlina sigue
         a distancia; en la gasolinera giras a la derecha y paras bajo la marquesina; la berlina pasa de largo. */
const MH = 1250, MB = 1550, FH = 2.165, FB = 2.42, R = 0.315, XC = 1.75;
const cl = (x, a, b) => x < a ? a : x > b ? b : x, sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// muelle amortiguado de la carrocería (cabeceo en rad, rebote en m)
function suspension() { return { p: 0, dp: 0, h: 0, dh: 0 }; }
function pasoSusp(s, acc, golpe, dt) {   // acc en m/s² (frenar > morro abajo), golpe: impulso de cabeceo (rad/s) y de rebote (m/s)
  const w = 9.5, z = 0.32, wh = 11, zh = 0.35, obj = -acc * 0.0038;
  s.dp += golpe.p || 0; s.dh += golpe.h || 0;
  s.dp += (-w * w * (s.p - obj) - 2 * z * w * s.dp) * dt; s.p += s.dp * dt;
  s.dh += (-wh * wh * s.h - 2 * zh * wh * s.dh) * dt; s.h += s.dh * dt; }
function grabar(est, t, H, B, extra) { est.push(Object.assign({ t, H: { z: H.z, x: H.x, yaw: H.yaw || 0, v: H.v, a: H.a, pitch: H.s.p, alt: H.s.h, giro: H.giro, dir: H.dir || 0, freno: H.freno || 0 },
  B: { z: B.z, x: B.x, yaw: B.yaw || 0, v: B.v, a: B.a, pitch: B.s.p, alt: B.s.h, giro: B.giro, dir: B.dir || 0, freno: B.freno || 0 } }, extra || {})); }
function muestreo(est, dt) { const en = t => { const i = cl(t / dt, 0, est.length - 1.001), k = Math.floor(i), f = i - k, a = est[k], b = est[k + 1] || a;
    const m = (A, Bb) => { const o = {}; for (const key in A) o[key] = typeof A[key] === 'number' ? A[key] + (Bb[key] - A[key]) * f : A[key]; return o; };
    return { t, H: m(a.H, b.H), B: m(a.B, b.B), contacto: f < 0.5 ? a.contacto : b.contacto, F: a.F }; }; return en; }

// ---------------------------------------------------------------- A: el toque y la parada
function simularToque(op = {}) {
  const o = Object.assign({ v0: 19.44, hueco0: 6.2, vb0: 22.6, dur: 12, dt: 1 / 480, k: 6.0e5, e: 0.25, reaccion: 0.45, suelta: 0.55, frena: 5.6, gapFinal: 7 }, op);
  const H = { z: 0, x: XC, v: o.v0, a: 0, s: suspension(), giro: 0 }, B = { z: -FH - FB - o.hueco0, x: XC, v: o.vb0, a: 0, s: suspension(), giro: 0 };
  const est = [], ev = { tContacto: null, tFinContacto: null, tParada: null, dvH: 0, dvB: 0, Fmax: 0, penMax: 0 };
  const mr = MH * MB / (MH + MB), c = 2 * Math.abs(Math.log(o.e)) * Math.sqrt(o.k * mr / (Math.PI * Math.PI + Math.log(o.e) ** 2));
  for (let it = 0; it * o.dt <= o.dur + 1e-9; it++) { const t = it * o.dt, gap = (H.z - FH) - (B.z + FB), dv = B.v - H.v;
    let F = 0; if (gap < 0) { F = Math.max(0, o.k * -gap + c * dv); if (ev.tContacto == null) { ev.tContacto = t; ev.vH0 = H.v; ev.vB0 = B.v; } ev.Fmax = Math.max(ev.Fmax, F); ev.penMax = Math.max(ev.penMax, -gap); }
    else if (ev.tContacto != null && ev.tFinContacto == null) { ev.tFinContacto = t; ev.dvH = H.v - ev.vH0; ev.dvB = B.v - ev.vB0; }
    // TU coche: crucero; tras el golpe, reacción, suelta el gas (retención) y frena hasta parar
    let aH = 0; H.freno = 0; if (ev.tContacto != null) { const u = t - ev.tContacto; if (u > o.reaccion) aH = -0.9; if (u > o.reaccion + o.suelta) { aH = -o.frena * sm(0, 0.35, u - o.reaccion - o.suelta); H.freno = 1; } }
    if (H.v <= 0 && aH < 0) { aH = 0; H.v = 0; if (ev.tParada == null) ev.tParada = t; }
    // berlina: se acerca deprisa hasta tocar; después levanta el pie, frena y se queda a unos metros detrás
    let aB; B.freno = 0; if (ev.tContacto == null) aB = cl(0.8 * ((H.v + 2.3) - B.v), -3, 2.5);
    else { const u = t - ev.tContacto, vW = Math.max(0, H.v + 1.4 * (gap - o.gapFinal)), want = cl(2.2 * (vW - B.v), -8, 1.5); aB = u < 0.12 ? -1.5 : want; if (aB < -0.8) B.freno = 1; }
    if (B.v <= 0 && aB < 0) { aB = 0; B.v = 0; }
    H.a = aH + F / MH; B.a = aB - F / MB;
    const imp = F > 0 ? { p: -F / MH * 0.00055 * o.dt * 60, h: F / MH * 0.0005 * o.dt * 60 } : {};   // el empujón por detrás levanta el morro de TU coche y lo hunde de atrás
    const impB = F > 0 ? { p: F / MB * 0.0004 * o.dt * 60 } : {};
    pasoSusp(H.s, H.a, imp, o.dt); pasoSusp(B.s, B.a, impB, o.dt);
    H.v = Math.max(0, H.v + H.a * o.dt); B.v = Math.max(0, B.v + B.a * o.dt); H.z += H.v * o.dt; B.z += B.v * o.dt; H.giro = H.z / R; B.giro = B.z / R;
    grabar(est, t, H, B, { contacto: F > 0 ? 1 : 0, F }); }
  const en = muestreo(est, o.dt); return { en, ev, est, dt: o.dt }; }

// ---------------------------------------------------------------- B: la huida a la gasolinera
// recorrido de TU coche: recto por el carril y, al llegar al acceso, curva suave a la derecha hasta la calle de surtidores (x 10,6)
const GAS = { zGiro: 627, zEntra: 662, xCalle: 10.6, zPara: 689 };
function xRuta(z) { const u = sm(GAS.zGiro, GAS.zEntra, z); return XC + (GAS.xCalle - XC) * u; }
function simularHuida(op = {}) {
  const o = Object.assign({ z0: 0, zb0: -6.6, dur: 48, dt: 1 / 240, vObj: 12.5, aMax: 1.15, sigue: 24 }, op);
  const H = { z: o.z0, x: XC, v: 0, a: 0, s: suspension(), giro: 0 }, B = { z: o.zb0, x: XC, v: 0, a: 0, s: suspension(), giro: 0 };
  const est = [], ev = { tArranca: 1.0, tGiro: null, tPara: null, tPasa: null };
  for (let it = 0; it * o.dt <= o.dur + 1e-9; it++) { const t = it * o.dt;
    // TU coche: arranca despacio, sube a ≈45 km/h, frena antes del acceso, entra a 15 km/h y para bajo la marquesina
    const dEntr = GAS.zGiro - H.z, dPara = GAS.zPara - H.z; let vW = t < ev.tArranca ? 0 : o.vObj;
    if (dEntr < 70) vW = Math.min(vW, Math.max(4.2, Math.sqrt(4.2 * 4.2 + 2 * 1.6 * Math.max(0, dEntr)))); if (H.z > GAS.zGiro - 2) vW = Math.min(vW, 4.2);
    if (H.z > GAS.zEntra) vW = Math.min(vW, Math.sqrt(Math.max(0, 2 * 1.4 * (dPara - 0.2))));
    let aH = cl(1.4 * (vW - H.v), -2.2, o.aMax * (1 - 0.6 * sm(8, 12.5, H.v))); H.freno = aH < -0.5 ? 1 : 0;
    if (dPara < 0.25 && H.v < 0.4) { aH = 0; H.v = 0; if (ev.tPara == null) ev.tPara = t; }
    if (ev.tGiro == null && H.z > GAS.zGiro) ev.tGiro = t;
    // berlina: arranca tras de ti y te sigue a unos 24 m; cuando entras en la gasolinera no te sigue: acelera y pasa de largo
    const dentro = H.z > GAS.zGiro + 4, gap = (H.z - FH) - (B.z + FB);
    const cerca = H.z > GAS.zGiro - 75, vMin = cerca && gap > 9 ? 9.5 : 0;   // cuando frenas para entrar, ella no frena contigo: sigue y pasa de largo
    let aB = t < ev.tArranca + 1.2 ? 0 : (dentro ? cl(1.0 * (17 - B.v), -1, 1.6) : cl(Math.max(0.35 * (gap - o.sigue) + 1.0 * (H.v - B.v), 1.0 * (vMin - B.v)), -3, 1.4)); B.freno = aB < -0.5 ? 1 : 0;
    if (ev.tPasa == null && B.z > H.z && H.z > GAS.zGiro) ev.tPasa = t;
    H.a = aH; B.a = aB; pasoSusp(H.s, H.a, {}, o.dt); pasoSusp(B.s, B.a, {}, o.dt);
    H.v = Math.max(0, H.v + H.a * o.dt); B.v = Math.max(0, B.v + B.a * o.dt); H.z += H.v * o.dt; B.z += B.v * o.dt;
    H.x = xRuta(H.z); const dx = xRuta(H.z + 0.5) - xRuta(H.z - 0.5); H.yaw = Math.atan(dx); H.dir = Math.atan(2.66 * (xRuta(H.z + 1.6) - 2 * H.x + xRuta(H.z - 1.6)) / 2.56) * 1.0;
    H.giro = H.z / R; B.giro = B.z / R; grabar(est, t, H, B, { contacto: 0 }); }
  const en = muestreo(est, o.dt); return { en, ev, est, dt: o.dt }; }
module.exports = { simularToque, simularHuida, xRuta, GAS, FH, FB, XC, MH, MB };
