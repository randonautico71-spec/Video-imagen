'use strict';
/* SUEÑO AL VOLANTE · FÍSICA (simulación, no fotogramas clave). Turismo de 1300 kg en el plano (sólido rígido 2D + balanceo y
   cabeceo de muelle amortiguado), 4 ruedas con fuerzas de neumático saturadas (círculo de adherencia) y una bionda (guardarraíl de
   doble onda) que cede: contacto distribuido por el contorno del coche contra la viga, con rigidez, amortiguación, rozamiento y
   deformación PLÁSTICA de la viga (se queda doblada) y aplastamiento de la chapa del coche en cada punto de contacto.
   Ejes del mundo: X lateral (+ derecha), Y arriba, Z a lo largo de la autovía (sentido de la marcha +). yaw 0 = mirando a +Z, + a la derecha.
     simular(esc) -> { en(t), pistas, ev: { tImpacto, zImpacto, angImpacto, tParada, ... }, dano: [{ l:[x,z], c }] (aplastamiento local),
                       biondaD(z, t) (deformación de la viga en m hacia fuera), marcas (huellas) }
   Escenarios: 'microsueno' (deriva + manos que arrastran el volante, choque, trompo); 'deriva_corrige' (P6); 'recto' (crucero). */
const G = 9.81, M = 1300, IZ = 2050, A = 1.33, B = 1.31, T = 0.775, R = 0.315, HCG = 0.55;
const XB = 9.6;                                   // cara de la bionda hacia la calzada (x); arcén de 7 a 9,5
const RUMBLE = [6.82, 7.22];                      // banda sonora (relieve) sobre la línea de borde
const HL = 2.15, HW = 0.9;                        // semilargo y semiancho de la huella de la carrocería
const cl = (x, a, b) => x < a ? a : x > b ? b : x, mixv = (a, b, t) => a + (b - a) * t;
function neumatico(alfa, Fz, mu, Cal, Fx) { const Fmax = mu * Fz, fx = cl(Fx, -Fmax, Fmax), resto = Math.sqrt(Math.max(0, Fmax * Fmax - fx * fx));
  const fy = -resto * Math.tanh(Cal * alfa / Math.max(resto, 1)); return [fx, fy]; }
// contorno de la carrocería (local x, z) a la altura de los parachoques: rectángulo con esquinas redondeadas
const CONTORNO = (() => { const p = [], rc = 0.38; const add = (x, z) => p.push([x, z]);
  for (let z = -HL + rc; z <= HL - rc + 1e-6; z += 0.12) { add(HW, z); add(-HW, z); }
  for (let x = -HW + rc; x <= HW - rc + 1e-6; x += 0.12) { add(x, HL); add(x, -HL); }
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (let a = 0; a <= Math.PI / 2 + 1e-6; a += Math.PI / 12) add(sx * (HW - rc + rc * Math.cos(a)), sz * (HL - rc + rc * Math.sin(a)));
  return p; })();
function simular(esc) {
  const o = Object.assign({ v0: 33.33, x0: 5.25, z0: -HL, dur: 9, dt: 1 / 480, kW: 3.2e5, cW: 9e3, muW: 0.32, plast: 0.6, aplasta: 0.45 }, esc);
  let x = o.x0, z = o.z0, yaw = 0, vx = 0, vz = o.v0, r = 0, roll = 0, droll = 0, pitch = 0, dpitch = 0; const giro = [0, 0, 0, 0], w = [0, 0, 0, 0];
  const pistas = [], marcas = [], ev = {}, NB = 2000, BZ0 = 0, BDZ = 0.25, Dw = new Float32Array(NB), Dhist = [], dano = new Map();
  let ax = 0, ay = 0, roto = 0; const SC = {};
  for (let it = 0, t = 0; t <= o.dur + 1e-9; it++, t = it * o.dt) {
    const ctrl = o.control(t, Object.assign(SC, { x, z, yaw, vx, vz, r, roto })), dir = ctrl.dir || 0, freno = ctrl.freno || 0, gas = ctrl.gas || 0;
    const c = Math.cos(yaw), s = Math.sin(yaw), u = vz * c + vx * s, vy = vx * c - vz * s;
    const Fz0 = [M * G * B / (A + B) / 2, M * G * B / (A + B) / 2, M * G * A / (A + B) / 2, M * G * A / (A + B) / 2];
    const dL = -M * ax * HCG / (A + B) / 2, dT = M * ay * HCG / (2 * T) / 2;
    const Fz = [Fz0[0] + dL + dT, Fz0[1] + dL - dT, Fz0[2] - dL + dT, Fz0[3] - dL - dT].map(f => Math.max(50, f));
    const pos = [[-T, A], [T, A], [-T, -B], [T, -B]]; let Fxc = 0, Fyc = 0, Mz = 0;
    for (let k = 0; k < 4; k++) {
      const [px, pz] = pos[k], vu = u - r * px, vv = vy + r * pz;
      const dk = k < 2 ? (k === 1 && roto ? mixv(dir, o.dirRota == null ? 0.3 : o.dirRota, roto) : dir) : 0;              // la rueda delantera derecha queda torcida tras el golpe
      const cu = Math.cos(dk), su = Math.sin(dk), lu = vu * cu + vv * su, lv = vv * cu - vu * su;
      const alfa = Math.abs(lu) > 0.5 ? Math.atan2(lv, Math.abs(lu)) : Math.atan2(lv, 0.5);
      const rota = k === 1 ? roto : 0, mu = (o.mu || 1.0) * mixv(1, 0.45, rota), Cal = (k < 2 ? 11 : 19) * Fz[k] * mixv(1, 0.4, rota);
      let Fx = -freno * Fz[k] * 0.8 * Math.sign(lu || 1) + gas * 750 * (k < 2 ? 1 : 0);
      Fx -= 0.012 * Fz[k] * Math.sign(lu || 0) + 0.0004 * lu * Math.abs(lu) * Fz[k] / 3200;    // rodadura y aire
      let [fx, fy] = neumatico(alfa, Fz[k], mu, Cal, Fx);
      if (k >= 2 && roto > 0.5 && freno > 0.6) { const vm = Math.hypot(lu, lv) || 1, mb = (o.muBloq || 0.75) * Fz[k]; fx = -mb * lu / vm; fy = -mb * lv / vm; }
      if (rota > 0.5) { const vm = Math.hypot(lu, lv) || 1, mb = (o.muRota || 0.8) * Fz[k]; fx = -mb * lu / vm; fy = -mb * lv / vm; }   // rueda rota: bloqueada contra el paso de rueda (arrastra)
      const Fu = fx * cu - fy * su, Fv = fy * cu + fx * su; Fxc += Fu; Fyc += Fv; Mz += -px * Fu + pz * Fv;
      w[k] = lu / R; giro[k] += w[k] * o.dt;
      if ((Math.abs(alfa) > 0.1 || rota > 0.5) && Math.hypot(lu, lv) > 2) { const P = [x + px * c + pz * s, z + pz * c - px * s], L = marcas[marcas.length - 1];
        if (!L || L.k !== k || Math.hypot(P[0] - L.x, P[1] - L.z) > 0.06) marcas.push({ x: P[0], z: P[1], t, k, int: cl(Math.abs(alfa) * 2.2 + rota * 0.5, 0.15, 1) }); }
    }
    // contacto con la bionda (viga que cede y se queda doblada)
    let FxW = 0, FzW = 0, MzW = 0, toca = false;
    for (const [lx, lz] of CONTORNO) { const wx = x + lx * c + lz * s, wz = z + lz * c - lx * s; if (wx < XB - 0.3) continue;
      const bi = Math.round((wz - BZ0) / BDZ); if (bi < 0 || bi >= NB) continue; const pen = wx - (XB + Dw[bi]); if (pen <= 0) continue; toca = true;
      const pvx = vx + r * (lz * c - lx * s) * 1, pvz = vz - r * (lz * s + lx * c) * 1;   // velocidad del punto (rotación +r a la derecha)
      let Fn = o.kW * pen / CONTORNO.length * 6 + o.cW * Math.max(0, pvx) / CONTORNO.length * 6; Fn = Math.max(0, Fn);
      const eng = pen > (o.penEng || 0.22) && lz > 1.2 ? (o.muEng || 1.1) : o.muW, Ft = -Math.sign(pvz) * Math.min(eng * Fn, Math.abs(pvz) * 4e4); /* la esquina metida en la viga se engancha en un poste */ const fxw = -Fn, fzw = Ft;
      FxW += fxw; FzW += fzw; const rx = wx - x, rz = wz - z; MzW += rz * fxw - rx * fzw;
      // deformación plástica de la viga (se reparte a los lados: onda de flexión) y aplastamiento de la chapa
      const dp = pen * o.plast * o.dt * 60; for (let j = -10; j <= 10; j++) { const b2 = bi + j; if (b2 < 0 || b2 >= NB) continue; Dw[b2] = Math.min(0.55, Dw[b2] + dp * Math.exp(-(j * BDZ) * (j * BDZ) / 1.6)); }
      const key = lx.toFixed(2) + ',' + lz.toFixed(2), dd = Math.min(0.34, (dano.get(key) || 0) + pen * o.aplasta * o.dt * 60); dano.set(key, dd);
      if (ev.tImpacto == null) { ev.tImpacto = t; ev.zImpacto = wz; ev.xImpacto = wx; ev.angImpacto = Math.atan2(vx, vz) * 180 / Math.PI; ev.vImpacto = Math.hypot(vx, vz); ev.lImpacto = [lx, lz]; } }
    if (toca) { roto = Math.min(1, roto + o.dt * 6); ev.tFinContacto = t; }
    // integrar
    r += (Mz + MzW) / IZ * o.dt;
    const FxWld = (Fxc * s + Fyc * c) + FxW, FzWld = (Fxc * c - Fyc * s) + FzW;
    vx += FxWld / M * o.dt; vz += FzWld / M * o.dt;
    if (Math.hypot(vx, vz) < 0.25 && ev.tImpacto != null) { vx *= 0.9; vz *= 0.9; r *= 0.9; if (ev.tParada == null && Math.hypot(vx, vz) < 0.05) ev.tParada = t; }
    x += vx * o.dt; z += vz * o.dt; yaw += r * o.dt;
    // aceleraciones en ejes del coche y suspensión (~1,2 Hz) + golpe de la bionda en balanceo/cabeceo
    const cc = Math.cos(yaw), sc = Math.sin(yaw); ax = (FxWld * sc + FzWld * cc) / M; ay = (FxWld * cc - FzWld * sc) / M;
    const rollObj = cl(-ay * 0.0085, -0.16, 0.16), pitchObj = cl(-ax * 0.0075, -0.09, 0.12);
    droll += ((rollObj - roll) * 55 - droll * 6) * o.dt; roll += droll * o.dt; dpitch += ((pitchObj - pitch) * 60 - dpitch * 7) * o.dt; pitch += dpitch * o.dt;
    if (it % 2 === 0) pistas.push({ t, x, z, yaw, vx, vz, r, v: Math.hypot(vx, vz), roll, pitch, giro: giro.slice(), w: w.slice(), dir, roto, ax, ay, toca: toca ? 1 : 0 });
    if (it % 24 === 0) Dhist.push({ t, D: Float32Array.from(Dw) });
  }
  const dtp = o.dt * 2;
  const en = (t) => { const i = cl(Math.floor((t - pistas[0].t) / dtp), 0, pistas.length - 2), a = pistas[i], b = pistas[i + 1], k = cl((t - a.t) / dtp, 0, 1), m = (p, q) => p + (q - p) * k;
    const out = {}; for (const key in a) out[key] = Array.isArray(a[key]) ? a[key].map((v, j) => m(v, b[key][j])) : (typeof a[key] === 'number' ? m(a[key], b[key]) : a[key]); return out; };
  // deformación de la bionda en (z, t)
  const biondaD = (zq, t) => { const h = Dhist[cl(Math.round(t / (o.dt * 24)), 0, Dhist.length - 1)].D, f = (zq - BZ0) / BDZ, i = Math.floor(f); if (i < 0 || i >= NB - 1) return 0; const k = f - i; return h[i] * (1 - k) + h[i + 1] * k; };
  // aplastamiento local (en ejes del coche) en t: crece con el contacto (se guarda el final y se escala con el tiempo desde el impacto)
  const danoL = [...dano.entries()].map(([k, c]) => { const [lx, lz] = k.split(',').map(Number); return { l: [lx, lz], c }; }).filter(d => d.c > 0.01);
  return { pistas, en, ev, marcas, biondaD, dano: danoL, o };
}
const crucero = (s, v = 33.33) => cl(0.2 + (v - Math.hypot(s.vx, s.vz)) * 0.6, 0, 1);   // el pie mantiene la velocidad
// ESCENARIOS (los parámetros salen de barridos; el resultado lo da la simulación)
const ESC = {
  /* Microsueño a 120 km/h: el volante se va quedando un pelo torcido (deriva suave: ≈ 1–2° de rumbo en los primeros 70 m) y, cuando la cabeza
     cae (t ≈ 2,1 s), el peso de los brazos arrastra el volante a la derecha: el coche cruza la banda sonora, el arcén y toca la bionda con
     ≈ 12° de ángulo. Sin freno ni corrección. Tras el golpe la rueda delantera derecha queda rota y torcida: rebote, trompo y parada. */
  microsueno: (p = {}) => ({ dur: 9, cW: 3e4, kW: 1.6e5, ...p,
    control: (t, s) => { if (s.roto > 0) { if (s.t0 == null) s.t0 = t; const u = t - s.t0; return { dir: u > (p.tv || 0.8) ? (p.dv == null ? -0.15 : p.dv) * Math.min(1, (u - (p.tv || 0.8)) / 0.15) : 0, freno: u > (p.tf || 0.35) ? (p.fr == null ? 0.9 : p.fr) : 0 }; }   /* se despierta con el golpe: volantazo a la izquierda y frenazo */ const d0 = p.d0 == null ? 0.00042 : p.d0, tc = p.tc == null ? 1.9 : p.tc, dk = p.dk == null ? 0.075 : p.dk;
      return { dir: d0 * Math.min(1, t / 0.6) + (t > tc ? dk * Math.min(1, (t - tc) / 0.45) : 0), gas: crucero(s) }; } }),
  // P6: deriva con la ventanilla abierta, pisa la banda sonora y el conductor corrige en el último momento (sin choque)
  corrige: (p = {}) => ({ dur: 6, ...p, control: (t, s) => { const tc = p.tc == null ? 2.2 : p.tc;
    if (t < tc) return { dir: 0.0011 * Math.min(1, t / 0.8), gas: crucero(s) };
    const err = 5.25 - s.x; return { dir: cl(0.02 * err - 0.35 * s.yaw - 0.03 * s.vx, -0.035, 0.035) * Math.min(1, (t - tc) / 0.2), gas: crucero(s) }; } }),
  recto: (p = {}) => ({ dur: 8, ...p, control: (t, s) => ({ dir: cl(0.02 * ((p.xc || 5.25) - s.x) - 0.35 * s.yaw - 0.03 * s.vx, -0.02, 0.02), gas: crucero(s, p.v) }) }),
};
module.exports = { simular, ESC, XB, RUMBLE, CONTORNO, HL, HW };
