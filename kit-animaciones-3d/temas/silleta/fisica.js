'use strict';
/* FÍSICA SIMPLE Y CREÍBLE DE LOS GOLPES (simulación, no fotogramas clave a ojo). Es ilustrativa: no es una simulación de choque.
   · Golpe lateral: el agresor (1500 kg) llega perpendicular al lateral del coche TÚ (1250 kg). Contacto plástico con un poco de rebote
     (e = 0,08): la velocidad relativa cae linealmente a cero mientras la chapa se aplasta (D en la puerta de TÚ, DA en el morro del agresor),
     con conservación del momento lineal; el impulso, aplicado detrás del centro de masas, da guiñada. Después cada coche frena con el
     rozamiento de sus ruedas (TÚ de lado, μ 0,8 por defecto; agresor bloqueado, μ 0,95) y se separan.
   · Golpe por los dos lados a la vez (lado = 2): dos agresores simétricos; los impulsos se anulan y TÚ apenas se mueve.
   · Frontal: TÚ a 50 km/h contra un camión parado (7500 kg). El morro se aplasta hasta D, siguen juntos y frenan.
   Ejes del mundo: X, Y arriba, Z. yaw = 0 mira a +Z; + gira a la derecha. El golpe ocurre en z = 0 (línea del agresor) y x = xT: el plan
   traslada la escena donde quiera.
     lateral(o) -> { en(t), tc, Tc }  en(t) = { tu: {x, z, yaw, v, giro[4], w[4], freno}, ags: [{x, z, yaw, v, giro, w, freno, s}], D, DA, golpe }
     frontal(o) -> { en(t), tc, Tc }  en(t) = { tu: {x, z, yaw, pitch, v, giro, w, freno}, cam: {x, z}, D, airbag } */
const G = 9.81, MT = 1250, MA = 1500, MK = 7500, IZ = 2000, R = 0.315;
const cl = (x, a, b) => x < a ? a : x > b ? b : x;
function muestreo(pasos, dt) {
  return (t) => { const f = cl(t / dt, 0, pasos.length - 1.001), i = Math.floor(f), u = f - i, a = pasos[i], b = pasos[i + 1];
    const mezcla = (p, q) => { if (typeof p === 'number') return p + (q - p) * u; if (Array.isArray(p)) return p.map((v, k) => mezcla(v, q[k])); if (p && typeof p === 'object') { const o = {}; for (const k in p) o[k] = mezcla(p[k], q[k]); return o; } return p; };
    return mezcla(a, b); }; }
const ruedas = (g, v) => ({ giro: [g, g, g, g], w: [v / R, v / R, v / R, v / R] });
/* o = { tc (s del contacto), vT (TÚ por +Z, m/s), vA (agresor al llegar), lado (+1 por la derecha de TÚ, -1 por la izquierda, 2 los dos), xT,
         zImp (z local del golpe en TÚ), D, DA, frenaT (s tras el golpe en que TÚ frena; null = no), frenaA (s antes del golpe en que frena el
         agresor, 6 m/s²), mitad (semiancho de TÚ a la altura del parachoques), morro (z local del morro del agresor), dur } */
function lateral(o) {
  o = Object.assign({ tc: 2, vT: 8.3, vA: 12.5, lado: 1, xT: 0, zImp: -0.66, D: 0.3, DA: 0.06, frenaT: 0.25, frenaA: 0.45, dur: 6, mitad: 0.915, morro: 2.17, muLat: 0.8, dt: 1 / 600 }, o);
  const dos = o.lado === 2, S = dos ? [1, -1] : [o.lado], vr0 = o.vA, Tc = 2 * (o.D + o.DA) / vr0, e = 0.08, fD = o.D / (o.D + o.DA), aF = 6, vA0 = o.vA + aF * o.frenaA;
  const mA = dos ? 2 * MA : MA, vComun = dos ? 0 : MA * vr0 / (MA + MT), vzc = MT * o.vT / (MT + mA), desl = o.vT * Tc / 2;   // a lo largo de TÚ el contacto también acopla: resbala vT·Tc/2
  const pasos = []; let x = o.xT, vx = 0, z = -o.zImp - o.vT * o.tc, vz = o.vT, yaw = 0, yv = 0, giroT = 0, latT = 0;
  const A = S.map(s => ({ s, giro: 0, v: vA0, sep: 0, vA: 0, px: 0, pz: 0, yaw: -s * Math.PI / 2, vza: 0 }));
  const falta = (a) => { const tf = Math.min(a, o.frenaA); return o.vA * tf + 0.5 * aF * tf * tf + vA0 * Math.max(0, a - o.frenaA); };   // distancia que le falta al agresor (a = tc - t)
  const aMundo = (lx, lz) => [x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z - lx * Math.sin(yaw) + lz * Math.cos(yaw)];
  for (let i = 0, t = 0; t <= o.dur + 1e-9; i++, t = i * o.dt) {
    const a = t - o.tc; let D = 0, DA = 0, golpe = 0;
    if (a < 0) { z = -o.zImp + o.vT * a; giroT = (z + o.zImp + o.vT * o.tc) / R;
      A.forEach(q => { const f = falta(-a); q.px = x + q.s * (o.mitad + f + o.morro); q.pz = 0; q.v = -a < o.frenaA ? o.vA + aF * (-a) : vA0; q.freno = -a < o.frenaA ? 1 : 0; q.giro = (1e3 - f) / R; }); }
    else if (a < Tc) {   // contacto: el agresor va unido al marco de TÚ (su morro dentro de la abolladura, que tiene su forma barrida)
      const u = a / Tc, vrel = vr0 * (1 - u), c = vr0 * Tc * (u - u * u / 2), dv = vr0 - vrel; D = c * fD; DA = c - D; golpe = u;
      if (!dos) { vx = -S[0] * MA / (MA + MT) * dv; yv = S[0] * MT * Math.abs(vx) * Math.abs(o.zImp - 0.05) * 0.5 / IZ; }
      vz = o.vT - mA / (MT + mA) * o.vT * u; x += vx * o.dt; yaw += yv * o.dt; z += vz * o.dt; giroT += vz * o.dt / R;
      const rel = o.vT * Tc * (u - u * u / 2);
      A.forEach(q => { const p = aMundo(q.s * (o.mitad - D + o.morro - DA), o.zImp - rel); q.px = p[0]; q.pz = p[1]; q.yaw = -q.s * Math.PI / 2 + yaw; q.v = dos ? vrel : o.vA - MT / (MA + MT) * dv; q.vza = vzc * u; q.freno = 1; q.giro += q.v * o.dt / R; });
      if (a + o.dt >= Tc) { latT = dos ? 0 : vComun + e * vr0 * MA / (MA + MT); A.forEach(q => { q.vA = dos ? -e * vr0 : vComun - e * vr0 * MT / (MA + MT); }); }
    } else { D = o.D; DA = o.DA; golpe = 1;
      if (!dos) { latT = Math.max(0, latT - o.muLat * G * o.dt); vx = -S[0] * latT; }
      yv = Math.sign(yv) * Math.max(0, Math.abs(yv) - 6 * o.dt); yaw += yv * o.dt;
      const frena = o.frenaT != null && a > o.frenaT; vz = Math.max(0, vz - (frena ? 6.5 : 0.8) * o.dt); x += vx * o.dt; z += vz * o.dt; giroT += vz * o.dt / R;
      A.forEach(q => { if (q.vA > 0) q.vA = Math.max(0, q.vA - 0.95 * G * o.dt); else q.vA = Math.min(0, q.vA + 3 * o.dt);
        q.px += -q.s * q.vA * o.dt; q.vza = Math.max(0, q.vza - 0.95 * G * o.dt); q.pz += q.vza * o.dt; q.v = Math.hypot(q.vA, q.vza); q.freno = 1; q.giro += q.v * o.dt / R; }); }
    pasos.push({ tu: { x, z, yaw, v: vz, g: giroT, freno: (o.frenaT != null && a > o.frenaT) ? 1 : 0 }, ags: A.map(q => ({ x: q.px, z: q.pz, v: q.v, g: q.giro, freno: q.freno, s: q.s, yaw: q.yaw })), D, DA, golpe });
  }
  const f = muestreo(pasos, o.dt);
  return { en: (t) => { const p = f(t); Object.assign(p.tu, ruedas(p.tu.g, p.tu.v)); p.ags.forEach((g, k) => { g.s = S[k]; Object.assign(g, ruedas(g.g, g.v)); }); return p; },
    tc: o.tc, Tc, o, barrido: desl / 2, zDent: o.zImp - desl / 2 };   // abolladura: centro y semiancho del barrido del morro
}
/* o = { tc, vT, xT, D, dur, morro, colaCamion } -> golpe con el morro de TÚ contra la trasera del camión en z = 0 */
function frontal(o) {
  o = Object.assign({ tc: 2, vT: 13.9, xT: 0, D: 0.5, dur: 6, morro: 2.17, colaCamion: 8.2, dt: 1 / 600 }, o);
  const Tc = 2 * o.D / o.vT, pasos = []; let zT = 0, zK = o.colaCamion, vT = o.vT, vK = 0, D = 0, pitch = 0, dp = 0, g = 0, vprev = o.vT;
  for (let i = 0, t = 0; t <= o.dur + 1e-9; i++, t = i * o.dt) {
    const a = t - o.tc;
    if (a < 0) { zT = -o.morro + o.vT * a; vT = o.vT; }
    else if (a < Tc) { const u = a / Tc, c = o.vT * Tc * (u - u * u / 2), dv = o.vT * u; vT = o.vT - MK / (MT + MK) * dv; vK = MT / (MT + MK) * dv; zK += vK * o.dt; D = c; zT = zK - o.colaCamion - o.morro + D; }
    else { D = o.D; vK = Math.max(0, vK - 4 * o.dt); vT = Math.max(0, vT - 7 * o.dt); zK += vK * o.dt; zT = Math.min(zT + vT * o.dt, zK - o.colaCamion - o.morro + D); }
    const dec = (vprev - vT) / o.dt; vprev = vT; const obj = cl(dec / 9.81, 0, 30) * 0.004;                 // el morro baja con la deceleración y rebota
    dp += (90 * (obj - pitch) - 10 * dp) * o.dt; pitch += dp * o.dt; g += vT * o.dt / R;
    const airbag = cl((a - 0.015) / 0.035, 0, 1) * (1 - 0.2 * cl((a - 0.5) / 1.5, 0, 1));
    pasos.push({ tu: { x: o.xT, z: zT, yaw: 0, pitch: cl(pitch, -0.03, 0.06), v: vT, g, freno: a > -0.3 ? 1 : 0 }, cam: { x: o.xT, z: zK, v: vK }, D, airbag });
  }
  const f = muestreo(pasos, o.dt);
  return { en: (t) => { const p = f(t); Object.assign(p.tu, ruedas(p.tu.g, p.tu.v)); return p; }, tc: o.tc, Tc, o };
}
module.exports = { lateral, frontal };
