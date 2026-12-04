'use strict';
/* PLAN DE LA ESPERA (13 planos) sincronizado con los tiempos de la voz (tiempos.json: dur, b[7] inicios de bloque, ventanilla, baja, baja2).
   Pila: 6 aviones en 6 pisos cada 305 m (desde 2,1 km), mismo óvalo con desfase; una vuelta en 16 s (acelerada: en la realidad ~4 min).
   k = 0 es el piso de abajo; TUYO = 3 (deriva azul). El de abajo sale a T.baja hacia la pista; los demás bajan un piso a T.baja + 2,6 s;
   tu avión baja otra vez a T.baja2 (en plena curva). plano(G) -> P para cgi.trazar/post. */
const E = require('./cgi.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const L3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const NIV = k => 21 + 3.05 * k, VUELTA = 16, TUYO = 3, ALABEO = 25 * Math.PI / 180;
const DERIVAS = [[0.6, 0.62, 0.64], [0.45, 0.47, 0.5], [0.7, 0.66, 0.58], [0.06, 0.32, 0.86], [0.52, 0.5, 0.46], [0.38, 0.4, 0.42]];
// fase (fracción de vuelta en G = 1 s): tu avión en la curva al principio y al bajar a los 38,2 s; el de debajo, 0,025 vueltas por delante (se ve por la ventanilla)
const FASE = [0.07, 0.62, 0.425, 0.40, 0.15, 0.86];
function crearPlan(T) {
  const nivel = (k, G) => { let n = k; if (k > 0) n -= sm(T.baja + 2.6, T.baja + 5.0, G); if (k === TUYO) n -= sm(T.baja2, T.baja2 + 2.2, G); return n; };
  function avion(k, G) {
    const s = (FASE[k] + (G - 1) / VUELTA) * E.PER, o = E.ovalo(s), o2 = E.ovalo(s + 0.4), n = nivel(k, G);
    let p = [o[0], NIV(Math.max(n, 0)), o[1]], f = [o2[0] - o[0], 0, o2[1] - o[1]], alabeo = o[4] ? ALABEO : 0, faros = 0, tren = 0;
    // suavizar el alabeo a la entrada y salida de las curvas
    { const a1 = E.ovalo(s - 2)[4], a2 = E.ovalo(s + 2)[4]; alabeo = ALABEO * (o[4] + a1 + a2) / 3; }
    if (k === 0 && G > T.baja) {   // el de abajo sale de la espera hacia la pista con los faros encendidos y baja el tren
      const tB = T.baja, u = cl((G - tB) / (T.b[6] - tB)), sb = (FASE[0] + (tB - 1) / VUELTA) * E.PER, ob = E.ovalo(sb), A = [ob[0], NIV(0), ob[1]], B = [E.PISTA.x - 30, 9, E.PISTA.z0 - 60], C = [E.PISTA.x, 0.95, E.PISTA.z0 - 17];
      const q = (a, b, c, x) => L3(L3(a, b, x), L3(b, c, x), x), uu = sm(0, 1, u) * 0.5 + u * 0.5; p = q(A, B, C, uu); const p2 = q(A, B, C, Math.min(1, uu + 0.01)); f = [p2[0] - p[0], p2[1] - p[1], p2[2] - p[2]];
      alabeo = -0.35 * Math.sin(Math.min(1, u * 2) * Math.PI); faros = sm(0, 0.08, u); tren = sm(0.45, 0.75, u);
      if (G > T.b[6]) { const v = (G - T.b[6]) / (T.dur - T.b[6]), zt = E.PISTA.z0 - 17 + 22 * v, toque = E.PISTA.z0 - 4.5;   // final: aproximación de 3,5° y toma de contacto
        const y = zt < toque ? 0.0445 + (0.95 - 0.0445) * (toque - zt) / 12.5 * (1 - 0.25 * sm(toque - 3, toque, zt)) : 0.0445; p = [E.PISTA.x, Math.max(0.0445, y), zt]; f = [0, -0.05 * (zt < toque ? 1 : 0), 1]; alabeo = 0; faros = 1; tren = 1; } }
    const A = E.marco(p, f, alabeo); A.tuyo = k === TUYO; A.deriva = DERIVAS[k]; A.fase = k * 0.23; A.faros = faros; A.tren = tren; A.k = k; return A;
  }
  // avión que aterriza en el plano 3 («la pista está ocupada»): corta final y toma de contacto
  function aterriza(G) { const v = cl((G - T.b[1] + 0.6) / 5.2), zt = E.PISTA.z0 - 4.2 + 5.2 * v, toque = E.PISTA.z0 - 0.4, y = zt < toque ? 0.0445 + 0.26 * (toque - zt) / 3.8 : 0.0445;
    const A = E.marco([E.PISTA.x, y, zt], [0, zt < toque ? -0.06 : 0, 1], 0); A.deriva = [0.7, 0.7, 0.68]; A.faros = 1; A.tren = 1; A.fase = 0.5; A.k = 6; return A; }
  const look = (pos, mira, fov) => ({ pos, mira, fov });
  const ovT = (A, a) => ({ y: A.p[1], a, col: A.tuyo ? [0.35, 0.85, 2.0] : [1.4, 1.05, 0.65] });
  function plano(G) {
    const b = T.b, P = { t: G }; P.aviones = [0, 1, 2, 3, 4, 5].map(k => avion(k, G)); const Y = P.aviones[TUYO], OC = E.OV.c;
    const persigue = (A, atras, arriba, lado, fov, adelante = 1.6, bajaMira = 0.2) => look(add(A.p, add(mul(A.fw, -atras), add([0, arriba, 0], mul(A.rt, lado)))), add(A.p, add(mul(A.fw, adelante), [0, -bajaMira, 0])), fov);
    let n = 0;
    if (G < 2.0) { n = 1; const a = G / 2; Object.assign(P, persigue(Y, 0.58 + 0.06 * a, 0.12 + 0.03 * a, 0.1 - 0.03 * a, 50, 1.2, 0.15)); P.ovalos = [ovT(Y, 0.55)]; }
    else if (G < b[1]) { n = 2; const a = sm(0, 1, (G - 2) / (b[1] - 2)); Object.assign(P, persigue(Y, mix(0.64, 2.6, a), mix(0.15, 1.1, a), mix(0.07, 1.3, a), mix(50, 50, a), mix(1.2, 0.35, a), mix(0.15, 0.25, a))); P.ovalos = [ovT(Y, 0.6)]; }
    else if (G < 9.46) { n = 3; const a = (G - b[1]) / (9.46 - b[1]), Dx = E.PISTA.x - Y.p[0], Dz = E.PISTA.z0 + 5 - Y.p[2], Dl = Math.hypot(Dx, Dz), D = [Dx / Dl, 0, Dz / Dl], lat = [-D[2], 0, D[0]];
      Object.assign(P, look(add(Y.p, add(mul(D, -mix(2.2, 1.9, a)), add(mul(lat, mix(0.22, 0.12, a)), [0, 0.3, 0]))), add(Y.p, add(add(mul(D, 30), mul(lat, -2.2)), [0, -2.6, 0])), 42)); P.ovalos = [ovT(Y, 0.5)]; Y.marca = 1; P.aviones.push(aterriza(G)); }
    else if (G < b[2]) { n = 4; const a = (G - 9.46) / (b[2] - 9.46); Object.assign(P, look([OC[0] + 78 - 6 * a, 128 - 6 * a, OC[2] + 4], [OC[0] - 4, 21, OC[2]], 54)); P.ovalos = [ovT(Y, 1)]; Y.marca = 1; P.aviones = [Y]; }
    else if (G < b[3]) { n = 5; const a = sm(0, 1, (G - b[2]) / (b[3] - b[2])); Object.assign(P, look([OC[0] + mix(105, 150, a), mix(33, 41, a), OC[2] + mix(16, 28, a)], [OC[0], 27, OC[2]], 46)); Y.marca = 1;
      P.ovalos = P.aviones.map(A => ovT(A, A.tuyo ? 0.95 : 0.5 * sm(b[2] + 0.3, b[3] - 0.3, G))); P.aviones.forEach(A => { if (!A.tuyo) A.luces = sm(b[2] + 0.2, b[2] + 1.4, G); }); }
    else if (G < 19.32) { n = 6; const a = (G - b[3]) / (19.32 - b[3]), be = mix(0.18, -0.22, a); Object.assign(P, look([OC[0] + 150 * Math.cos(be), 40, OC[2] + 150 * Math.sin(be)], [OC[0], 27.5, OC[2]], 46)); Y.marca = 1; P.ovalos = P.aviones.map(A => ovT(A, A.tuyo ? 0.95 : 0.5)); }
    else if (G < T.ventanilla) { n = 7; const a = (G - 19.32) / (T.ventanilla - 19.32); Object.assign(P, look([OC[0] + 150, 28.5 + 2 * a, OC[2] + 30 - 25 * a], [OC[0] + 20, 28.6, OC[2]], 34)); Y.marca = 1; P.ovalos = P.aviones.map(A => ovT(A, A.tuyo ? 0.95 : 0.5)); }
    else if (G < b[4]) { n = 8; const a = (G - T.ventanilla) / (b[4] - T.ventanilla), ojo = E.aMundo([1.72, 0.45, -8.5], Y), abajo = P.aviones[TUYO - 1]; { const p2 = E.aMundo([720, -305, mix(520, -160, a)], Y); Object.assign(abajo, E.marco(p2, Y.fw, 0.3)); }
      const mira = add(ojo, add(mul(Y.rt, 3), add(mul(Y.fw, 0.45 + 0.1 * a), mul(Y.up, -0.95))));
      Object.assign(P, look(ojo, mira, 58)); P.ventanilla = 1; Y.interior = true; Y.luces = 1; }
    else if (G < 32.2) { n = 9; const a = (G - b[4]) / (32.2 - b[4]); Object.assign(P, look([OC[0] + mix(140, 132, a), mix(20, 18, a), OC[2] + mix(-18, -26, a)], [OC[0], 25, OC[2]], 46)); Y.marca = 1;
      P.ovalos = P.aviones.map(A => ovT(A, A.k === 0 ? 1 : (A.tuyo ? 0.75 : 0.38))); P.ovalos[0].col = [0.4, 1.8, 0.55]; }
    else if (G < b[5]) { n = 10; const a = (G - 32.2) / (b[5] - 32.2); Object.assign(P, look([OC[0] + mix(150, 160, a), mix(22, 24, a), OC[2] + mix(22, 36, a)], [OC[0] + 40 * a, mix(22, 18, a), OC[2] - 8 * a], 52)); Y.marca = 1;
      P.ovalos = P.aviones.filter(A => A.k > 0).map(A => ovT(A, A.tuyo ? 0.8 : 0.38)); }
    else if (G < 40.42) { n = 11; const a = (G - b[5]) / (40.42 - b[5]), cam = persigue(Y, 0.98 + 0.15 * a, 0.22, -0.16, 50); cam.pos[1] = Y.p[1] + 0.22 + (NIV(2) - Y.p[1]) * 0.1; Object.assign(P, cam); P.ovalos = [ovT(Y, 0.5)]; }
    else if (G < b[6]) { n = 12; const a = (G - 40.42) / (b[6] - 40.42); Object.assign(P, look([OC[0] + mix(140, 150, a), mix(30, 33, a), OC[2] + mix(10, 20, a)], [OC[0], 23.5, OC[2]], 46)); Y.marca = 1; P.ovalos = P.aviones.filter(A => A.k > 0).map(A => ovT(A, A.tuyo ? 0.8 : 0.38)); }
    else { n = 13; const a = (G - b[6]) / (T.dur - b[6]), L0 = P.aviones[0]; Object.assign(P, look([E.PISTA.x + 0.38 - 0.05 * a, 0.26 + 0.03 * a, E.PISTA.z0 + 0.6 - 0.3 * a], add(L3(L0.p, [E.PISTA.x, -0.6, E.PISTA.z0 - 9], 0.55), [0, 0.0, 0]), 56)); }
    P.n = n; return P;
  }
  return { plano, avion, NIV, TUYO };
}
module.exports = { crearPlan };
