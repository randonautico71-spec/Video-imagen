'use strict';
/* FÍSICA DEL REVENTÓN (simulación, no fotogramas clave): turismo de 1300 kg sobre el plano, 4 ruedas con fuerzas de neumático
   saturadas (círculo de adherencia), rueda delantera derecha reventada (más resistencia a rodar, mucho menos agarre lateral),
   balanceo y cabeceo de la carrocería (muelle amortiguado) y vuelco tropezado en el plano transversal (sólido rígido con
   contactos de las esquinas contra el suelo, rozamiento e impactos).
   Ejes del mundo: X lateral (derecha de la calzada +), Y arriba, Z a lo largo de la autovía (sentido de la marcha +).
     simular(escenario) -> { pistas: muestras a 240 Hz, en(t): estado interpolado, marcas: [{x,z,t,ancho}] (huellas negras), eventos }
     Estado: { t, x, z, yaw (0 = mirando a +Z; + gira a la derecha), vx, vz, r, v, roll (rad, + hacia la derecha), pitch (+ morro abajo),
               alt (m, altura extra del cuerpo en el vuelco), vuelco (rad, giro del vuelco), giro[4], w[4], freno, dir, reventon }
   Escenarios: 'tiron' (P1, P3), 'trompo' (P4–P5), 'vuelco' (P6–P7), 'correcto' (P10–P13), 'desliz' (P9) y variantes para P8. */
const G = 9.81, M = 1300, IZ = 2050, A = 1.33, B = 1.31, T = 0.775, R = 0.315, HCG = 0.55;
const cl = (x, a, b) => x < a ? a : x > b ? b : x;
// neumático: fuerza lateral lineal con la deriva hasta saturar (tipo Pacejka simplificado) dentro del círculo de adherencia
function neumatico(alfa, Fz, mu, Cal, Fx) { const Fmax = mu * Fz, fx = cl(Fx, -Fmax, Fmax), resto = Math.sqrt(Math.max(0, Fmax * Fmax - fx * fx));
  const fy = -resto * Math.tanh(Cal * alfa / Math.max(resto, 1)); return [fx, fy]; }
function simular(esc) {
  const o = Object.assign({ v0: 33.33, x0: 5.25, z0: 0, dur: 8, tb: 0.6, dt: 1 / 240 }, esc);
  let x = o.x0, z = o.z0, yaw = o.yaw0 || 0, vx = o.vx0 || 0, vz = o.v0, r = 0, roll = 0, droll = 0, pitch = 0, dpitch = 0, giro = [0, 0, 0, 0], w = [0, 0, 0, 0];
  const pistas = [], marcas = [], ev = {}; let vuelco = null;
  for (let t = 0; t <= o.dur + 1e-9; t += o.dt) {
    const rev = t >= o.tb ? Math.min(1, (t - o.tb) / 0.15) : 0, ctrl = o.control(t, { x, z, yaw, vx, vz, r, rev }), dir = ctrl.dir || 0, freno = ctrl.freno || 0, gas = ctrl.gas || 0;
    if (!vuelco) {
      // velocidades en ejes del coche
      const c = Math.cos(yaw), s = Math.sin(yaw), u = vz * c + vx * s, vy = vx * c - vz * s;           // u adelante, vy a la derecha
      // carga por rueda con transferencia (aceleraciones de la muestra anterior)
      const ax = pistas.length ? pistas[pistas.length - 1].ax : 0, ay = pistas.length ? pistas[pistas.length - 1].ay : 0;
      const Fz0 = [M * G * B / (A + B) / 2, M * G * B / (A + B) / 2, M * G * A / (A + B) / 2, M * G * A / (A + B) / 2];
      const dL = -M * ax * HCG / (A + B) / 2, dT = M * ay * HCG / (2 * T) / 2;
      const Fz = [Fz0[0] + dL + dT, Fz0[1] + dL - dT, Fz0[2] - dL + dT, Fz0[3] - dL - dT].map(f => Math.max(50, f));   // curva a la derecha (ay > 0): carga el lado izquierdo
      const pos = [[-T, A], [T, A], [-T, -B], [T, -B]]; let Fxc = 0, Fyc = 0, Mz = 0;
      for (let k = 0; k < 4; k++) {
        const [px, pz] = pos[k], vu = u - r * px, vv = vy + r * pz, dk = k < 2 ? dir : 0;                    // velocidad del contacto (r>0 gira a la derecha)
        const cu = Math.cos(dk), su = Math.sin(dk), lu = vu * cu + vv * su, lv = vv * cu - vu * su;             // en ejes de la rueda
        const alfa = Math.abs(lu) > 0.5 ? Math.atan2(lv, Math.abs(lu)) : Math.atan2(lv, 0.5);
        const reventada = k === 1 && rev > 0, bloqueo = o.bloqueoTrasero && k >= 2 && freno > 0.6;
        let mu = (o.mu || 1.0) * (reventada ? mixv(1, 0.32, rev) : 1) * (bloqueo ? (o.muBloq || 0.7) : 1) * (k >= 2 ? (o.muTras || 1) : 1), Cal = (reventada ? mixv(11, 2.5, rev) : (k < 2 ? 11 : 19)) * Fz[k];   // delantero más blando: el coche subvira (estable) como uno de serie
        let Fx = -freno * Fz[k] * (k < 2 ? (ctrl.frenoDel != null ? ctrl.frenoDel : (o.frenoDel || 0.7)) : 0.75) * (reventada ? (o.frenoRev == null ? 0.35 : o.frenoRev) : 1) * Math.sign(lu || 1) + gas * 1500 / 2 * (k < 2 ? 1 : 0);
        if (reventada) Fx -= (o.arrastre || 0.18) * Fz[k] * Math.sign(lu || 1) * rev;                                       // resistencia a rodar de la rueda reventada (tira hacia ese lado)
        Fx -= 0.012 * Fz[k] * Math.sign(lu || 0) + 0.0004 * lu * Math.abs(lu) * Fz[k] / 3200;               // rodadura y aire
        let [fx, fy] = neumatico(alfa, Fz[k], mu, Cal, Fx); if (bloqueo) { const vm = Math.hypot(lu, lv) || 1; fx = -mu * Fz[k] * lu / vm; fy = -mu * Fz[k] * lv / vm; }
        const Fu = fx * cu - fy * su, Fv = fy * cu + fx * su; Fxc += Fu; Fyc += Fv; Mz += px * Fu * -1 + pz * Fv;   // momento de guiñada (+ a la derecha)
        // giro de la rueda: rueda libre = rodadura; bloqueada = 0
        w[k] = bloqueo ? w[k] * 0.9 : lu / (k === 1 && rev ? R - 0.07 * rev : R); giro[k] += w[k] * o.dt;
        if ((bloqueo || Math.abs(alfa) > 0.12 || reventada) && Math.hypot(lu, lv) > 2) { const P = [x + (px) * Math.cos(yaw) + (pz) * Math.sin(yaw), z + (pz) * Math.cos(yaw) - (px) * Math.sin(yaw)];
          if (!marcas.length || Math.hypot(P[0] - marcas[marcas.length - 1].x, P[1] - marcas[marcas.length - 1].z) > 0.05 || marcas[marcas.length - 1].k !== k) marcas.push({ x: P[0], z: P[1], t, k, ancho: 0.19, int: cl(Math.abs(alfa) * 2 + (bloqueo ? 0.8 : 0), 0.2, 1) }); }
      }
      // integrar (ejes del coche -> mundo)
      // integración en ejes del mundo (fuerzas del coche giradas con la guiñada actual)
      r += Mz / IZ * o.dt; vx += (Fxc * s + Fyc * c) / M * o.dt; vz += (Fxc * c - Fyc * s) / M * o.dt;
      if (Math.hypot(vx, vz) < 0.15 && freno > 0.2) { vx = 0; vz = 0; r *= 0.8; }
      x += vx * o.dt; z += vz * o.dt; yaw += r * o.dt;
      // balanceo y cabeceo (muelle amortiguado, ~1,2 Hz)
      const ayR = Fyc / M, axR = Fxc / M, rollObj = cl(-ayR * 0.0085, -0.14, 0.14), pitchObj = cl(-axR * 0.0075, -0.08, 0.1);
      droll += ((rollObj - roll) * 55 - droll * 7) * o.dt; roll += droll * o.dt; dpitch += ((pitchObj - pitch) * 60 - dpitch * 8) * o.dt; pitch += dpitch * o.dt;
      pistas.push({ t, x, z, yaw, vx, vz, r, v: Math.hypot(vx, vz), roll, pitch, alt: 0, vuelco: 0, giro: giro.slice(), w: w.slice(), freno, dir, reventon: rev, ax: axR, ay: ayR, gas });
      // ¿vuelco tropezado? las ruedas del lado que avanza se clavan en la grava
      if (o.vuelco) { const cN = Math.cos(yaw), sN = Math.sin(yaw), uB = vz * cN + vx * sN, vyB = vx * cN - vz * sN, lado = vyB > 0 ? 1 : -1;
        // borde de la carrocería del lado que avanza (esquinas delantera y trasera de ese costado)
        let xBorde = -99; for (const pz of [A + 0.8, -B - 0.7]) xBorde = Math.max(xBorde, x + lado * 0.9 * cN + pz * sN);
        if (xBorde > o.vuelco.xGrava && Math.abs(vyB) > o.vuelco.vMin) { vuelco = { t0: t, lado, y: 0.55, vy: 0, vl: Math.abs(vyB), u: uB, x, th: -roll, w: 0, z, yaw, cont: 0, impactos: [] }; ev.grava = t; ev.vlat = vyB; ev.uGrava = uB; } }
    } else {
      // vuelco en el plano transversal: sólido rígido (sección 1,8 × 1,44 m) con 6 puntos de contacto y rozamiento con la grava
      const V = vuelco, I = M * (1.8 * 1.8 + 1.44 * 1.44) / 12 * 1.15, dt = o.dt;
      const pts = [[-0.9, -0.55], [0.9, -0.55], [-0.94, -0.05], [0.94, -0.05], [-0.9, 0.38], [0.9, 0.38], [-0.86, 0.68], [0.86, 0.68], [-0.62, 0.9], [0.62, 0.9]];   // respecto al centro de masas (u lateral, v arriba)
      V.vy -= G * dt; let vl = V.vl * V.lado, wv = V.w;
      for (const [pu, pv] of pts) { const c = Math.cos(V.th), s = Math.sin(V.th), qx = pu * c - pv * s, qy = pu * s + pv * c, py = V.y + qy;
        if (py < 0) { const vcx = vl - wv * qy, vcy = V.vy + wv * qx;                                       // velocidad del punto de contacto
          const pen = -py; V.y += pen * 0.8;
          if (vcy < 0) { const e = V.cont < 2 ? 0.25 : 0.12, k = 1 / M + (qx * qx) / I, jn = -(1 + e) * vcy / k; V.vy += jn / M; wv += jn * qx / I;
            const mu = (t - V.t0 < (o.vuelco.tClavar || 0.45) && pu * V.lado > 0 && pv < 0) ? o.vuelco.muClavar : o.vuelco.mu, /* las ruedas del lado que avanza se clavan en la grava */ jt = cl(-vcx / (1 / M + qy * qy / I), -mu * jn, mu * jn); vl += jt / M; wv -= jt * qy / I;
            if (jn > 900 && (!V.impactos.length || t - V.impactos[V.impactos.length - 1] > 0.18)) V.impactos.push(t); V.cont++; } } }
      V.vl = Math.abs(vl); if (vl * V.lado < 0) V.vl = 0;
      // la chapa que se abolla absorbe energía en cada contacto (amortiguación del giro mientras toca el suelo)
      let toca = false; for (const [pu, pv] of pts) if (V.y + pu * Math.sin(V.th) + pv * Math.cos(V.th) < 0.02) toca = true;
      V.w = wv * (toca ? 1 - (o.vuelco.chapa || 0) * dt : 0.999); V.th += V.w * dt; V.y += V.vy * dt;
      // avance a lo largo del coche (rozamiento con la grava y la hierba, ~0,45 g mientras toca el suelo)
      V.u = Math.sign(V.u) * Math.max(0, Math.abs(V.u) - (V.y < 1.0 ? 4.4 : 1.0) * dt);
      const cY = Math.cos(V.yaw), sY = Math.sin(V.yaw); V.x += (vl * cY + V.u * sY) * dt; V.z += (V.u * cY - vl * sY) * dt; const vxW = vl * cY + V.u * sY, vzW = V.u * cY - vl * sY;
      if (V.y < 0.3 && Math.abs(V.vy) < 0.3 && Math.abs(V.w) < 0.3) { V.w *= 0.95; V.vl *= 0.95; }
      for (let k = 0; k < 4; k++) { w[k] *= 0.996; giro[k] += w[k] * dt; }
      pistas.push({ t, x: V.x, z: V.z, yaw: V.yaw, vx: vxW, vz: vzW, r: 0, v: Math.hypot(vxW, vzW), roll: -V.th, pitch: 0, alt: V.y - 0.55, vuelco: -V.th, giro: giro.slice(), w: w.slice(), freno: 0, dir: 0, reventon: rev, ax: 0, ay: 0, enVuelco: true });
      ev.impactos = V.impactos; ev.finVuelco = V.th;
    }
  }
  const en = (t) => { const i = cl(Math.floor((t - pistas[0].t) / o.dt), 0, pistas.length - 2), a = pistas[i], b = pistas[i + 1], k = cl((t - a.t) / o.dt, 0, 1), m = (p, q) => p + (q - p) * k;
    const out = {}; for (const key in a) out[key] = Array.isArray(a[key]) ? a[key].map((v, j) => m(v, b[key][j])) : (typeof a[key] === 'number' ? m(a[key], b[key]) : a[key]); return out; };
  return { pistas, en, marcas, ev, o };
}
const mixv = (a, b, t) => a + (b - a) * t;
// ESCENARIOS AJUSTADOS (parámetros buscados con barridos; los resultados salen de la simulación, no se fijan a mano)
const ESC = {
  // P1–P3: reventón a 120 km/h sin hacer nada: el coche tira suavemente a la derecha
  tiron: () => ({ dur: 5, tb: 0.6, control: () => ({}) }),
  // P4–P5: frenazo a fondo (traseras bloqueadas, la reventada apenas frena): trompo de ~230° y se para cruzado en la calzada
  trompo: () => ({ dur: 8, tb: 0.3, mu: 1.0, bloqueoTrasero: true, muBloq: 0.6,
    control: (t) => ({ freno: t > 1.2 ? 1 : 0, frenoDel: t < 2.0 ? 0.25 : 0.6, dir: t > 0.5 && t < 0.9 ? -0.04 : 0 }) }),
  // P6–P7: volantazo a la izquierda y contragolpe: derrapa de lado hacia el arcén, se clava en la grava y da vuelta y media
  vuelco: () => ({ dur: 11, tb: 0.3, mu: 1.0, muTras: 0.7, vuelco: { xGrava: 9.6, vMin: 6, muClavar: 1.6, tClavar: 0.45, mu: 0.7, chapa: 1 },
    control: (t) => ({ dir: t < 0.9 ? 0 : (t < 1.5 ? -0.14 * Math.min(1, (t - 0.9) / 0.12) : (t < 2.1 ? 0.15 : 0)) }) }),
  // P10–P13: lo correcto: volante firme, sin frenazo, frenada suave de 120 a 30 en ~6 s, emergencias y al arcén
  correcto: () => ({ dur: 14, tb: 0.3, mu: 1.0,
    control: (t, s) => { const v = Math.hypot(s.vx, s.vz), xObj = t > 6.4 ? 8.35 : 5.25, err = xObj - s.x;        // sujeta el volante; suelta el acelerador; frena suave y, ya despacio, se abre al arcén
      return { dir: cl((0.025 + 0.25 / (v + 4)) * err - 0.3 * s.yaw - 0.035 * s.vx, -0.08, 0.08), freno: t < 3.2 ? 0 : (v > 8.4 ? Math.min(0.6, (t - 3.2) * 0.9) : (v > 0.3 ? 0.35 : 0.5)) }; } }),
  // P9: pierde el control y se desliza hacia el arcén (media distancia)
  desliz: () => ({ dur: 7, tb: 0.3, mu: 1.0, muTras: 0.8, control: (t) => ({ dir: t > 0.8 && t < 1.3 ? -0.06 : (t < 2.0 && t > 1.3 ? 0.08 : 0), freno: t > 1.6 ? 0.65 : 0 }) }),
};
module.exports = { simular, ESC, NEUM: { R } };
