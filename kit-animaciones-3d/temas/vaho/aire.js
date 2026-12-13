'use strict';
/* AIRE Y VAPOR CON PARTÍCULAS (reutilizable), en coordenadas del coche (cabina.js). Devuelve partículas para post (tipo 'humo':
   manchas suaves con mezcla alfa y prueba de profundidad). Todo determinista: cada partícula tiene su fase y su ruido fijos.
   Código de color del vídeo: vapor del aliento / aire húmedo AZUL CLARO translúcido · aire caliente NARANJA · aire seco BLANCO/CIAN.
     corriente(camino, t, o)  partículas que recorren una polilínea (rejillas -> cristal, circuito del clima, recirculación…)
     aliento(G, t, o)        vapor que sale de la boca de un ocupante al espirar y flota hacia el parabrisas (se pega y desaparece)
     goteo(p0, t, o)         gotas que caen del desagüe al asfalto, con salpicadura
   o comunes: { a (alfa), r (radio, m), col, n, vel (m/s), disp (dispersión lateral, m), sem, aparece (0..1: cuántas están activas) } */
const CB = require('./cabina.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const len = a => Math.hypot(a[0], a[1], a[2]);
const h1 = x => fract(Math.sin(x * 91.3 + 7.1) * 43758.5453);
const COL = { vapor: [0.55, 0.8, 1.25], caliente: [1.6, 0.62, 0.12], seco: [1.25, 1.55, 1.7], fuera: [1.35, 1.38, 1.42] };
function enCamino(L, s) {   // punto y tangente a la distancia s de la polilínea L
  let acc = 0; for (let i = 0; i < L.length - 1; i++) { const seg = len(sub(L[i + 1], L[i])); if (s <= acc + seg || i === L.length - 2) { const u = cl((s - acc) / (seg || 1)); return { p: add(L[i], mul(sub(L[i + 1], L[i]), u)), d: mul(sub(L[i + 1], L[i]), 1 / (seg || 1)), i, u }; } acc += seg; }
}
const largo = L => { let s = 0; for (let i = 0; i < L.length - 1; i++) s += len(sub(L[i + 1], L[i])); return s; };
function ruido3(k, t, f) { return [Math.sin(t * f * 1.3 + k * 3.1) + 0.5 * Math.sin(t * f * 2.7 + k * 7.7), Math.sin(t * f * 1.1 + k * 5.3) + 0.5 * Math.sin(t * f * 3.1 + k * 1.9), Math.sin(t * f * 0.9 + k * 2.3) + 0.5 * Math.sin(t * f * 2.3 + k * 4.1)]; }
/* Corriente a lo largo de un camino: n partículas repartidas; cada una avanza a vel y se abre hacia el final (disp). Opcional: o.col(u) color por tramo. */
function corriente(L, t, o) {
  const out = [], Ltot = largo(L), n = o.n || 80, vel = o.vel || 0.8, sem = o.sem || 0, ap = o.aparece == null ? 1 : o.aparece;
  for (let k = 0; k < n; k++) { const ph = h1(k * 1.73 + sem), s = fract(ph + t * vel / Ltot) * Ltot, u = s / Ltot; if (h1(k * 3.1 + sem) > ap) continue;
    const C = enCamino(L, s), nz = ruido3(k + sem, t, 1.6), dsp = (o.disp || 0.03) * (0.4 + 0.6 * u), a = (o.a || 0.35) * sm(0, 0.08, u) * sm(1, 0.85, u) * (o.alfa ? o.alfa(u, C) : 1);
    if (a <= 0.005) continue;
    const col = typeof o.col === 'function' ? o.col(u, C) : (o.col || COL.vapor);
    let p = add(C.p, mul(nz, dsp)); if (o.limite) p = o.limite(p);
    out.push({ p, r: (o.r || 0.018) * (0.8 + 0.4 * h1(k * 5.7 + sem)) * (1 + (o.crece || 0) * u), a, col, tipo: 'humo', sem: k * 0.37 + sem }); }
  return out;
}
/* Vapor del aliento: nace en la boca al espirar, sale hacia delante y sube despacio; llega al parabrisas y se pega (se apaga). */
function aliento(G, t, o = {}) {
  const out = [], dt = 0.05, N = Math.round((o.vida || 3.2) / dt), obj = o.destino || [G.o.x * 0.75, 1.12, CB.ZPB(1.12) - 0.05], vel = o.vel || 0.45;
  for (let j = 0; j < N; j++) { const tb = Math.floor(t / dt) * dt - j * dt, edad = t - tb; if (edad < 0) continue; const R = CB.respira(G.o, tb); if (R.vaho < 0.15) continue;
    const Gb = G.boca, dir = sub(obj, Gb), L = len(dir), s = Math.min(L, edad * vel * (0.85 + 0.3 * h1(tb * 7.1))), u = s / L;
    // trayectoria: sale recto de la boca y se curva hacia el destino (sube 6–10 cm en el camino)
    let p = add(Gb, mul(dir, u)); p = add(p, [0, 0.08 * Math.sin(Math.PI * u) * (0.6 + 0.6 * h1(tb * 3.3)), 0]);
    for (let m = 0; m < (o.porSoplo || 3); m++) { const k = tb * 31 + m, nz = ruido3(k, t, 2.1), dsp = 0.012 + 0.07 * u, q = add(p, mul(nz, dsp));
      if (o.limite) { const r = o.limite(q); q[0] = r[0]; q[1] = r[1]; q[2] = r[2]; }
      const pegado = u > 0.96 ? sm(0, 0.8, (edad - L / vel)) : 0, a = (o.a || 0.32) * R.vaho * sm(0, 0.15, edad) * (1 - pegado) * (o.aparece == null ? 1 : o.aparece);
      if (a > 0.01) out.push({ p: q, r: (0.014 + 0.03 * u) * (0.8 + 0.4 * h1(k)) * (o.escala || 1), a, col: o.col || COL.vapor, tipo: 'humo', sem: k * 0.13 }); } }
  return out;
}
function goteo(p0, t, o = {}) {   // gotas que caen desde p0 (coordenadas del coche) hasta el suelo, con salpicadura
  const out = [], per = o.per || 0.42, ap = o.aparece == null ? 1 : o.aparece;
  for (let j = 0; j < 6; j++) { const tb = (Math.floor(t / per) - j) * per + per * 0.3 * h1(j + Math.floor(t / per)), e = t - tb; if (e < 0 || ap <= 0) continue;
    const y = p0[1] - 4.9 * e * e; if (y > 0.01) out.push({ p: [p0[0], y, p0[2]], r: 0.016, a: 0.95 * ap, col: [1.3, 1.6, 1.9], tipo: 'gota', sem: j });
    else { const ts = e - Math.sqrt(p0[1] / 4.9); if (ts < 0.25) for (let m = 0; m < 6; m++) { const an = m * 1.047 + j, r = 0.02 + 0.12 * ts; out.push({ p: [p0[0] + Math.cos(an) * r, 0.015 + 0.05 * Math.sin(Math.PI * ts / 0.25), p0[2] + Math.sin(an) * r], r: 0.011, a: 0.9 * (1 - ts / 0.25) * ap, col: [1.2, 1.45, 1.7], tipo: 'gota', sem: m }); } } }
  return out;
}
// ---------------------------------------------------------------- caminos del habitáculo (coordenadas del coche)
const yPB = (z) => 0.98 + (1.15 - 0.075 - z) / 2.15;            // altura del parabrisas interior a una z
/* Aire del desempañado: sale de la ranura y sube pegado al cristal; arriba se despega y vuelve por el techo. x en -0.5…0.5. */
function caminoDesemp(x) { const z0 = 0.96, pts = [[x, 0.97, z0]]; for (let k = 1; k <= 6; k++) { const y = 0.99 + 0.06 * k, z = CB.ZPB(y) - 0.035; pts.push([x * (1 + 0.05 * k), y, z]); } pts.push([x * 1.3, 1.33, 0.0], [x * 1.25, 1.3, -0.6]); return pts; }
/* Salida central hacia los ocupantes delanteros. */
function caminoCentral(s) { const S = CB.SALIDAS[s], x = S.x; return [[x, S.y, S.z - 0.02], [x * 1.6, S.y + 0.02, S.z - 0.25], [x * 3.2, S.y + 0.08, S.z - 0.6], [x * 4, S.y + 0.15, S.z - 0.95]]; }
/* Recirculación: pies traseros -> bajo el salpicadero (toma interior) -> rejilla -> cristal -> techo -> atrás -> pies. */
function caminoRecirc(x) { return [[x * 0.9, 0.34, -0.95], [x * 0.8, 0.35, -0.2], [x * 0.6, 0.42, 0.45], [0.25, 0.52, 0.68], [x * 0.4, 0.85, 0.9], [x, 0.975, 0.96], [x, 1.07, CB.ZPB(1.07) - 0.035], [x * 1.05, 1.2, CB.ZPB(1.2) - 0.035], [x * 1.2, 1.32, 0.05], [x * 1.2, 1.3, -0.9], [x * 1.1, 1.0, -1.55], [x * 0.95, 0.55, -1.45], [x * 0.9, 0.36, -1.1]]; }
/* Circuito del clima en el corte (P7): fuera -> toma -> ventilador -> evaporador -> radiador -> pleno -> desempañado -> cristal. */
const CIRCUITO = [[0.0, 1.12, 1.7], [0.0, 1.0, 1.34], [0.0, 0.965, 1.215], [0.0, 0.93, 1.1], [0.0, 0.78, 1.06], [0.0, 0.69, 1.0], [0.0, 0.68, 0.92], [0.0, 0.68, 0.885], [0.0, 0.69, 0.81], [0.0, 0.7, 0.765], [0.0, 0.74, 0.72], [0.0, 0.86, 0.71], [0.0, 0.92, 0.84], [0.0, 0.955, 0.94], [0.0, 0.975, 0.965], [0.0, 1.06, CB.ZPB(1.06) - 0.035], [0.0, 1.2, CB.ZPB(1.2) - 0.035], [0.0, 1.32, CB.ZPB(1.32) - 0.04]];
const S_EVAP = (() => { let s = 0; for (let i = 0; i < 7; i++) s += len(sub(CIRCUITO[i + 1], CIRCUITO[i])); return s; })();
const S_CALEF = (() => { let s = 0; for (let i = 0; i < 9; i++) s += len(sub(CIRCUITO[i + 1], CIRCUITO[i])); return s; })();
/* Aire de fuera que entra por la toma (P9) y aire húmedo que sale por las rejillas de extracción traseras (detrás del paragolpes). */
const ENTRA = [[0.1, 1.25, 1.9], [0.05, 1.05, 1.4], [0.0, 0.965, 1.215], [0.0, 0.93, 1.1], [0.0, 0.8, 0.98], [0.0, 0.86, 0.72], [0.0, 0.955, 0.94], [0.0, 0.975, 0.965], [0.0, 1.1, CB.ZPB(1.1) - 0.035], [0.0, 1.3, CB.ZPB(1.3) - 0.04], [0.0, 1.33, 0.0], [0.0, 1.25, -1.0]];
function caminoSale(x) { return [[x * 0.6, 1.1, -0.6], [x, 0.95, -1.35], [x * 1.1, 0.62, -1.75], [x * 1.15, 0.45, -1.98], [x * 1.25, 0.4, -2.4], [x * 1.4, 0.5, -3.0]]; }
/* Que una partícula no cruce el parabrisas por dentro: si se pasa, se queda 1,5 cm antes de la cara interior. */
function dentroCristal(p) { const zl = CB.ZPB(p[1]) - 0.015; if (p[1] > 0.98 && p[2] > zl) return [p[0], p[1], zl]; return p; }
module.exports = { corriente, aliento, goteo, COL, caminoDesemp, caminoCentral, caminoRecirc, CIRCUITO, S_EVAP, S_CALEF, ENTRA, caminoSale, dentroCristal, largo, enCamino, yPB };
