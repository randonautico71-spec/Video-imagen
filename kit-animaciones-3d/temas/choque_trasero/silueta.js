'use strict';
/* SILUETAS HUMANAS ESTILIZADAS (SDF en METROS), reutilizables: figuras de ~1,78 m sin rasgos (cabeza lisa, ropa oscura), pensadas para la
   penumbra: se leen por el contorno y el brillo de borde de los faros. Esqueleto sencillo de cápsulas con poses paramétricas.
     figura(op) -> { segs: [[a, b, ra, rb]], cab: { p, r }, caja: [x0, y0, z0, x1, y1, z1], col }   (coordenadas de MUNDO)
     sd(F, x, y, z) -> distancia (y deja en F.parte 'cabeza' | 'cuerpo' | 'pierna')
   op = { x, z, yaw (rad, hacia donde mira; 0 = +Z), y0 (suelo), anda 0..1 (amplitud del paso), fase (rad del ciclo del paso),
          habla 0..1 (gesticula con los brazos), t (s, para el gesto), giraCabeza (rad), agacha 0..1,
          sentado: { aMundo: l => [x,y,z] (marco del coche), cadera: [x,y,z] local, manos: [[x,y,z],[x,y,z]] local, inc (rad) } } */
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = a => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
function capsula(p, a, b, ra, rb) { const pa = sub(p, a), ba = sub(b, a), h = cl(dot(pa, ba) / (dot(ba, ba) || 1e-9)); const q = sub(pa, mul(ba, h)); return Math.hypot(q[0], q[1], q[2]) - mix(ra, rb, h); }
function ik2(a, c, l1, l2, polo) {   // codo/rodilla entre a y c con largos l1, l2, doblado hacia polo
  const v = sub(c, a), dd = Math.min(Math.hypot(v[0], v[1], v[2]), l1 + l2 - 1e-4), u = nrm(v), x = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  let p = sub(polo, mul(u, dot(polo, u))); p = nrm(Math.hypot(p[0], p[1], p[2]) < 1e-6 ? [0, 1, 0] : p); return add(add(a, mul(u, x)), mul(p, h)); }
function figura(op) {
  const segs = [], an = op.anda || 0, f = op.fase || 0, g = op.habla || 0, t = op.t || 0, ag = op.agacha || 0;
  let W;   // local -> mundo
  if (op.sentado) W = op.sentado.aMundo;
  else { const c = Math.cos(op.yaw || 0), s = Math.sin(op.yaw || 0), y0 = op.y0 || 0; W = l => [op.x + l[0] * c + l[2] * s, y0 + l[1], op.z - l[0] * s + l[2] * c]; }
  let J;
  if (op.sentado) { const S = op.sentado, H = S.cadera, inc = S.inc == null ? 0.3 : S.inc, up = [0, Math.cos(inc), -Math.sin(inc)];
    const pel = H, pecho = add(H, mul(up, 0.42)), cuello = add(H, mul(up, 0.55)), cab = add(add(H, mul(up, 0.66)), [0, 0, 0.03]);
    const hombro = s => add(pecho, [s * 0.2, 0.03, 0]), cad = s => add(H, [s * 0.1, 0, 0.02]);
    const rod = s => add(cad(s), [s * 0.04, 0.06, 0.44]), tob = s => add(rod(s), [0, -0.4, 0.12]);
    const mano = s => (S.manos && S.manos[s < 0 ? 0 : 1]) || add(hombro(s), [0, -0.3, 0.35]);
    J = { pel, pecho, cuello, cab, hI: hombro(-1), hD: hombro(1), cI: cad(-1), cD: cad(1), rI: rod(-1), rD: rod(1), tI: tob(-1), tD: tob(1), pI: add(tob(-1), [0, -0.04, 0.16]), pD: add(tob(1), [0, -0.04, 0.16]),
      mI: mano(-1), mD: mano(1), codI: ik2(hombro(-1), mano(-1), 0.29, 0.27, [-1, -1, 0]), codD: ik2(hombro(1), mano(1), 0.29, 0.27, [1, -1, 0]) }; }
  else {
    const bob = 0.025 * Math.cos(2 * f) * an - 0.25 * ag, pel = [0, 0.96 + bob, 0], lean = 0.06 * an + 0.25 * ag;
    const pecho = [0, 1.37 + bob - 0.08 * ag, 0.03 + lean * 0.4], cuello = add(pecho, [0, 0.13, 0.02 + lean * 0.1]), cab = add(cuello, [0, 0.13, 0.025 + lean * 0.1]);
    const pierna = (s, ph) => { const th = an * 0.42 * Math.sin(ph), kb = an * 0.65 * Math.max(0, Math.sin(ph + 1.3)) + 0.04 + 0.7 * ag, cad = [s * 0.1, pel[1] - 0.03, 0];
      const rod = add(cad, [0, -0.45 * Math.cos(th), 0.45 * Math.sin(th)]), tob = add(rod, [0, -0.44 * Math.cos(th - kb), 0.44 * Math.sin(th - kb)]);
      const yA = Math.max(tob[1], 0.08); const tob2 = [tob[0], yA, tob[2]]; return { cad, rod, tob: tob2, pie: add(tob2, [0, -0.045, 0.16]) }; };
    const LI = pierna(-1, f), LD = pierna(1, f + Math.PI);
    const brazo = (s, ph, gp) => { const sh = add(pecho, [s * 0.2, 0.04, 0]), al = -an * 0.38 * Math.sin(ph);
      let cod = add(sh, [s * 0.03, -0.29 * Math.cos(al), 0.29 * Math.sin(al)]), man = add(cod, [0, -0.27 * Math.cos(al + 0.25), 0.27 * Math.sin(al + 0.25)]);
      if (g > 0) { const w1 = Math.sin(t * 5.3 + gp), w2 = Math.sin(t * 7.9 + gp * 2.1), cg = add(sh, mul(nrm([s * 0.25, -0.55, 0.75]), 0.29));
        const mg = add(cg, mul(nrm([s * (0.05 + 0.25 * w1), 0.65 + 0.3 * w2, 0.55 + 0.15 * w1]), 0.27)); cod = lerp3(cod, cg, g); man = lerp3(man, mg, g); }
      return { sh, cod, man }; };
    const BI = brazo(-1, f + Math.PI, 0.7), BD = brazo(1, f, 2.3);
    const gc = op.giraCabeza || 0, cabG = add(cuello, [0.13 * Math.sin(gc) * 0.2, 0.13, 0.025 + lean * 0.1]);
    J = { pel, pecho, cuello, cab: cabG, hI: BI.sh, hD: BD.sh, codI: BI.cod, codD: BD.cod, mI: BI.man, mD: BD.man, cI: LI.cad, cD: LD.cad, rI: LI.rod, rD: LD.rod, tI: LI.tob, tD: LD.tob, pI: LI.pie, pD: LD.pie }; }
  const w = {}; for (const k in J) w[k] = W(J[k]);
  segs.push([w.pel, w.pecho, 0.15, 0.17, 'cuerpo'], [w.hI, w.hD, 0.07, 0.07, 'cuerpo'], [w.pecho, w.cuello, 0.1, 0.055, 'cuerpo'],
    [w.hI, w.codI, 0.058, 0.048, 'cuerpo'], [w.codI, w.mI, 0.046, 0.04, 'cuerpo'], [w.hD, w.codD, 0.058, 0.048, 'cuerpo'], [w.codD, w.mD, 0.046, 0.04, 'cuerpo'],
    [w.cI, w.rI, 0.082, 0.062, 'pierna'], [w.rI, w.tI, 0.06, 0.048, 'pierna'], [w.tI, w.pI, 0.045, 0.04, 'pierna'],
    [w.cD, w.rD, 0.082, 0.062, 'pierna'], [w.rD, w.tD, 0.06, 0.048, 'pierna'], [w.tD, w.pD, 0.045, 0.04, 'pierna']);
  const cab = { p: w.cab, r: 0.102, q: w.cuello };
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const s of segs) for (const p of [s[0], s[1]]) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); }
  for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], cab.p[k]) - 0.22; mx[k] = Math.max(mx[k], cab.p[k]) + 0.22; }
  return { segs, cab, sentado: !!op.sentado, caja: [...mn, ...mx], col: op.col || [0.04, 0.04, 0.046], colP: op.colP || [0.028, 0.028, 0.032] }; }
function sd(F, x, y, z) { const p = [x, y, z]; let d = 1e9, parte = 'cuerpo';
  for (const s of F.segs) { const e = capsula(p, s[0], s[1], s[2], s[3]); if (e < d + 0.05) { const dn = smin(d, e, 0.05); if (e < d) parte = s[4]; d = dn; } }
  const c = F.cab, hc = Math.hypot((x - c.p[0]) / 0.9, (y - c.p[1]) / 1.12, (z - c.p[2]) / 1.0) * 0.92 - c.r; const dc = smin(d, hc, 0.035); if (hc < d) parte = 'cabeza'; d = dc;
  F.parte = parte; return d; }
module.exports = { figura, sd };
