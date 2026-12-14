'use strict';
/* PLAN DE «CUÁNTO TE CUESTA CADA MINUTO QUE GANAS»: 12 planos, cada uno un clip independiente con 0,5 s de margen antes y 1,5 s después.
   τ = tiempo del clip (0 = primer fotograma); la acción nominal va de m0 a m0 + dur; ini = segundo del montaje PROVISIONAL.
   plano(n, τ) -> P para cgi.trazar/post. PLANOS[n] = { dur, m0, ini, nombre, claves (s dentro del clip), calidad }.
   FÍSICA (simple y comprobable, sin fotogramas clave a ojo):
     - velocidades constantes: azul 100, amarillo 120, rojo 150 km/h en carriles paralelos; z = z0 + v·t (proporción 100 : 120 : 150);
     - llegada a 300 km: 3 h, 2 h 30 y 2 h (300 / v); combustible lineal con la distancia: 15, 18 y 24 l en 300 km;
     - TIME-LAPSE (P3): un único factor visual para los tres coches, TL.m (m de pantalla por m reales) y TL.s (s de plano por s reales);
     - P6 en cámara lenta declarada (LENTA = 0,2) para ver al de 150 alcanzar y pasar al de 75 sin perder a ninguno de cuadro. */
const E = require('./cgi.js'), CO = require('../reventon/coche.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const h1 = x => fract(Math.sin(x * 91.3 + 7.1) * 43758.5453), lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const KMH = 1 / 3.6;
// ------------------------------------------------------------------ los tres escenarios
const COL = { rojo: [0.62, 0.025, 0.02], amarillo: [0.86, 0.56, 0.035], azul: [0.035, 0.12, 0.48] };
const ESC = {                                                         // carril: 0 izquierdo (rápido), 1 central, 2 derecho
  rojo: { v: 150 * KMH, carril: 0, litros: 24, horas: 2.0, texto: '2:00' },
  amarillo: { v: 120 * KMH, carril: 1, litros: 18, horas: 2.5, texto: '2:30' },
  azul: { v: 100 * KMH, carril: 2, litros: 15, horas: 3.0, texto: '3:00' } };
const ORDEN = ['rojo', 'amarillo', 'azul'];
const DIST = 300000;                                                  // 300 km
const TL = { m: 240 / DIST, s: 3.4 / (3 * 3600) };                    // TIME-LAPSE: 300 km -> 240 m de pantalla; 3 h -> 3,4 s de plano (factor único)
const LENTA = 0.2;                                                   // cámara lenta declarada de P6
const LENTA11 = 0.45;                                                // cámara lenta declarada de P11–P12 (los tres siguen a 100/120/150; solo se ralentiza la imagen)
const DEP_LLENO = 0.9, DEP_L = 50;                                    // depósito de 50 l, lleno al 90 % (45 l) al salir
const ZM = 240;                                                       // la meta (pórtico) del tramo de los planos P3–P4 y P8–P10
const PLANOS = {
  1: { dur: 2.0, m0: 0.5, ini: 0.0, nombre: 'golpe_tres_coches', claves: {}, calidad: 'exacto' },
  2: { dur: 2.9, m0: 0.5, ini: 2.0, nombre: 'sube_meta_al_fondo', claves: {}, calidad: 'medio' },
  3: { dur: 3.6, m0: 0.5, ini: 4.9, nombre: 'timelapse_300km', claves: {}, calidad: 'rapido' },
  4: { dur: 3.1, m0: 0.5, ini: 8.5, nombre: 'portico_paneles', claves: {}, calidad: 'exacto' },
  5: { dur: 3.4, m0: 0.5, ini: 11.6, nombre: 'pared_de_aire', claves: {}, calidad: 'medio' },
  6: { dur: 3.6, m0: 0.5, ini: 15.0, nombre: 'aire_x4', claves: {}, calidad: 'medio' },
  7: { dur: 3.4, m0: 0.5, ini: 18.6, nombre: 'rojo_adelanta', claves: {}, calidad: 'medio' },
  8: { dur: 4.0, m0: 0.5, ini: 22.0, nombre: 'seis_botellas', claves: {}, calidad: 'exacto' },
  9: { dur: 4.0, m0: 0.5, ini: 26.0, nombre: 'depositos_tres_botellas', claves: {}, calidad: 'medio' },
  10: { dur: 3.7, m0: 0.5, ini: 30.0, nombre: 'barras_coste_minuto', claves: {}, calidad: 'rapido' },
  11: { dur: 7.4, m0: 0.5, ini: 33.7, nombre: 'vuelta_al_golpe', claves: {}, calidad: 'exacto' },
  12: { dur: 4.2, m0: 0.5, ini: 41.1, nombre: 'final_sube', claves: {}, calidad: 'rapido' } };
for (const k in PLANOS) PLANOS[k].total = +(PLANOS[k].m0 + PLANOS[k].dur + 1.5).toFixed(2);

// ------------------------------------------------------------------ coches
function coche(id, z, v, op = {}) { const e = ESC[id], R = CO.DIM.R, giro = z / R;
  return Object.assign({ id, x: E.CARRIL[e.carril] + (op.dx || 0), z, yaw: 0, color: COL[id], E: { giro: [giro, giro, giro, giro], w: [v / R, v / R, v / R, v / R], cruce: 0, freno: op.freno || 0 } }, op.extra || {}); }
const enCarrera = (t, z0 = 0) => ORDEN.map(id => coche(id, z0 + ESC[id].v * t, ESC[id].v));
// time-lapse: posición visual a t de plano (desde la salida), con frenada suave tras la meta; los tres con el mismo factor
function zTL(id, tv) { const v = ESC[id].v * TL.m / TL.s, L = DIST * TL.m, ta = L / v; if (tv <= ta) return { z: v * tv, v, llego: false };
  const k = 12, a = tv - ta; return { z: L + k * (1 - Math.exp(-a * v / k)), v: v * Math.exp(-a * v / k), llego: true }; }
const PARADO = { rojo: ZM + 12, amarillo: ZM + 12, azul: ZM + 12 };    // tras la meta, en paralelo
function look(pos, mira, fov, arriba) { return { pos, mira, fov, arriba }; }
// cámara aérea de seguimiento: sube y se aleja con la separación de los coches para tenerlos siempre enteros y juntos en cuadro
// (sube: alejamiento extra 0..1; gira: desplazamiento lateral de la cámara en fracción de la distancia, para que se mueva)
function seguir(cs, sube = 0, gira = 0) { const zs = cs.map(c => c.z), lo = Math.min(...zs), hi = Math.max(...zs), S = hi - lo, zc = (lo + hi) / 2;
  const D = (26 + 1.3 * S) * (1 + sube); return look([5.4 + gira * D, 0.62 * D, zc - 0.78 * D], [5.3, 0, zc + 0.12 * D], 52); }
function pajaros(t, base, n = 7) { const o = []; for (let i = 0; i < n; i++) { const r1 = h1(i * 3.1), r2 = h1(i * 5.7); o.push({ p: [base[0] + (r1 - 0.5) * 14 + t * (4 + 2 * r2), base[1] + (r2 - 0.5) * 4 + Math.sin(t * 1.3 + i) * 0.4, base[2] + (h1(i * 9.3) - 0.5) * 12 + t * 3], fase: t * (9 + 3 * r1) + i }); } return o; }
const media = cs => [cs.reduce((a, c) => a + c.x, 0) / cs.length, 0, cs.reduce((a, c) => a + c.z, 0) / cs.length];
const nivel = (id, frac) => (DEP_LLENO * DEP_L - ESC[id].litros * frac) / DEP_L;   // nivel del depósito tras recorrer frac de los 300 km

// ------------------------------------------------------------------ aire: líneas de corriente alrededor del coche (en sus ejes, calculadas una vez)
let LINEAS = null;
function lineasAire() { if (LINEAS) return LINEAS; LINEAS = [];
  const semillas = []; for (const y of [0.32, 0.55, 0.8, 1.05, 1.3, 1.55]) for (const x of [-1.05, -0.62, -0.2, 0.2, 0.62, 1.05]) if (!(y < 0.5 && Math.abs(x) > 0.9)) semillas.push([x, y]);
  for (const [x0, y0] of semillas) { let p = [x0, y0, 7.5]; const pts = [];
    for (let z = 7.5; z >= -8; z -= 0.12) { p[2] = z;
      for (let it = 0; it < 3; it++) { const ah = [p[0], p[1], p[2] - 0.5], d = CO.sdCarroceria(ah[0], ah[1], ah[2], {}), cl0 = 0.09;
        if (d < cl0) { const e = 0.01, g = [CO.sdCarroceria(ah[0] + e, ah[1], ah[2], {}) - CO.sdCarroceria(ah[0] - e, ah[1], ah[2], {}), CO.sdCarroceria(ah[0], ah[1] + e, ah[2], {}) - CO.sdCarroceria(ah[0], ah[1] - e, ah[2], {})], gl = Math.hypot(g[0], g[1]) || 1;
          p[0] += g[0] / gl * (cl0 - d) * 0.6; p[1] += g[1] / gl * (cl0 - d) * 0.6; } }
      if (z < -2.3) { p[0] += (x0 * 1.05 - p[0]) * 0.035; p[1] += (Math.max(y0, 0.3) - p[1]) * 0.03; }
      p[1] = Math.max(p[1], 0.08); pts.push([p[0], p[1], z]); }
    LINEAS.push({ x0, y0, pts }); }
  return LINEAS; }
function lineasDe(c, t, op = {}) { const M = c.M || (c.M = E.marcoCoche(c)), out = [], ll = lineasAire(), vel = op.vel || 9, per = op.per || 2.2, an = op.alfa || 0.75;
  for (let i = 0; i < ll.length; i++) { if (op.cada && i % op.cada) continue; const L = ll[i], pts = [], alfas = [];
    for (let k = 0; k < L.pts.length; k += 2) { const l = L.pts[k]; pts.push(E.aMundo(M, l)); const u = fract((l[2] + t * vel + h1(i) * per) / per), ext = sm(7.5, 5.5, l[2]) * sm(-8, -5, l[2]); alfas.push(ext * (0.18 + 0.82 * Math.pow(u, 3))); }
    out.push({ pts, alfas, col: op.col || [0.85, 0.95, 1.1], a: an, px: op.px || 2.2 }); }
  return out; }
// capas de aire delante del morro (cajas translúcidas): n capas de 0,55 m, cada una con su alfa
function capasDe(c, n, op = {}) { const M = c.M || (c.M = E.marcoCoche(c)), out = [], z0 = 2.32 + (op.hueco || 0.12);
  for (let k = 0; k < n; k++) { const a = op.alfas ? op.alfas[k] : 1; if (a <= 0.01) continue; const za = z0 + k * 0.62, zb = za + 0.52, xb = 0.98, y0 = 0.08, y1 = 1.42 - k * 0.0;
    const V = [[-xb, y0, za], [xb, y0, za], [xb, y1, za], [-xb, y1, za], [-xb, y0, zb], [xb, y0, zb], [xb, y1, zb], [-xb, y1, zb]].map(l => E.aMundo(M, l));
    const caras = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]], tris = []; for (const f of caras) { tris.push([V[f[0]], V[f[1]], V[f[2]]], [V[f[0]], V[f[2]], V[f[3]]]); }
    out.push({ tris, col: op.col || [0.7, 0.88, 1.0], a: 0.085 * a });
    const aristas = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]; op.lineas && aristas.forEach(([i, j]) => op.lineas.push({ pts: [V[i], V[j]], col: [0.8, 0.95, 1.15], a: 0.55 * a, px: 1.8 })); }
  return out; }

// ------------------------------------------------------------------ planos
function plano(n, tau) {
  const PL = PLANOS[n], a = tau - PL.m0; let P;
  if (n === 1 || n === 2) {   // tres coches ya en marcha y en paralelo en a = 0; desde ahí el rojo se adelanta (x = v·t)
    const t = (n === 1 ? a : PLANOS[2].ini + a), cs = enCarrera(t, 50), m = media(cs);
    P = n === 1 ? seguir(cs, 0.06 * sm(-0.5, 3.5, a), -0.15) : seguir(cs, 0.06 + 0.25 * sm(-0.5, 4.4, a), 0.15);
    P.coches = cs; P.portico = { z: 50 + 700, on: [0, 0, 0], textos: ORDEN.map(id => ESC[id].texto) }; P.blurZ = 0.55; P.pajaros = pajaros(tau, [m[0] - 30, 26, m[2] + 90]);
    return P; }
  if (n === 3) {   // TIME-LAPSE cenital: los tres recorren los 300 km (0 -> 240 m de pantalla); la cámara sube para tenerlos a la vez
    const tv = Math.max(0, a + 0.05), cs = ORDEN.map(id => { const s = zTL(id, tv); const c = coche(id, s.z, ESC[id].v); return c; }), zr = cs[0].z, zb = cs[2].z, mz = (zr + zb) / 2, sp = zr - zb;
    const alto = Math.max(26, (sp + 22) / (2 * Math.tan(22 * Math.PI / 180)));
    P = look([5.25 - 1.2, alto, mz - alto * 0.12], [5.25, 0, mz + 1], 44, [0, 0, 1]); P.coches = cs; P.meta = ZM; P.portico = { z: ZM, on: [0, 0, 0], textos: ORDEN.map(id => ESC[id].texto) };
    P.lineas = cs.map((c, i) => { const pts = [], alfas = []; for (let z = Math.max(0, c.z - 120); z <= c.z - 2.4; z += 2) { pts.push([c.x, 0.04, z]); alfas.push(sm(c.z - 120, c.z - 10, z)); } return { pts, alfas, col: COL[ORDEN[i]].map(v => v * 2.4 + 0.1), a: 0.55, px: 7 }; }).filter(L => L.pts.length > 1);
    P.blurZ = 0.2; return P; }
  if (n === 4) {   // pórtico de meta: los paneles se encienden en el orden de la voz (azul 3:00 -> amarillo 2:30 -> rojo 2:00); coches parados pasada la meta
    const cs = ORDEN.map(id => coche(id, PARADO[id], 0)), on = [sm(1.95, 2.15, a), sm(1.0, 1.2, a), sm(0.1, 0.3, a)];   // ON en orden de carril (rojo, amarillo, azul)
    const u = sm(-0.5, 4.6, a); P = look([mix(4.0, 5.0, u), mix(2.6, 3.4, u), ZM - mix(25, 19, u)], [5.25, 4.0, ZM + 2], 52); P.coches = cs; P.meta = ZM;
    P.portico = { z: ZM, on, textos: ORDEN.map(id => ESC[id].texto) }; P.pajaros = pajaros(tau, [-8, 22, ZM + 40]); return P; }
  if (n === 5) {   // la corriente de aire contra el frontal del rojo a 150; se acumula una pared de aire que no se resuelve
    const t = a + 2, c = coche('rojo', 400 + ESC.rojo.v * t, ESC.rojo.v), u = sm(-0.5, 4.4, a); c.M = E.marcoCoche(c);
    const ang = mix(0.95, 0.62, u), R = mix(10.8, 10.0, u), cp = [c.x + Math.sin(ang) * R * 0.9, mix(2.4, 3.0, u), c.z + Math.cos(ang) * R];
    P = look(cp, [c.x + 0.1, 0.7, c.z + 0.9], 46); P.coches = [c]; P.blurZ = 0.7;
    const crece = sm(0.0, 3.2, a), L = []; P.lineas = lineasDe(c, tau, { vel: 6, per: 2.6 }).concat(L);
    P.capas = capasDe(c, 3, { alfas: [sm(0.1, 1.2, a) * 1.8, sm(1.0, 2.2, a) * 1.6, sm(2.0, 3.2, a) * 1.4], lineas: L, hueco: 0.06 }).map(q => Object.assign(q, { a: q.a * (0.9 + 0.3 * crece) }));
    P.particulas = []; for (let i = 0; i < 70; i++) { const r1 = h1(i * 3.7), r2 = h1(i * 1.9), r3 = h1(i * 5.3), vis = sm(r1 * 3, r1 * 3 + 0.4, a + 0.5);   // aire que se amontona delante del parachoques
      if (vis <= 0) continue; P.particulas.push({ p: E.aMundo(c.M, [(r2 - 0.5) * 1.9, 0.12 + 1.25 * r3, 2.42 + 0.5 * h1(i * 7.1) + 0.05 * Math.sin(tau * 6 + i)]), r: 0.025, col: [0.9, 1.0, 1.1], a: 0.55 * vis, add: true }); }
    P.pajaros = pajaros(tau, [c.x - 40, 30, c.z + 120]); return P; }
  if (n === 6) {   // dos coches, uno al doble de velocidad: 1 capa de aire frente a 4 (cámara lenta 0,35)
    const t = a * LENTA, vB = 75 * KMH, vR = 150 * KMH, zb = 600 + vB * t, zr = 600 - 11.5 + vR * t;
    const b = coche('azul', zb, vB), r = coche('rojo', zr, vR); b.M = E.marcoCoche(b); r.M = E.marcoCoche(r); const mz = (zb + zr) / 2 + 1.5, u = sm(-0.5, 4.6, a);
    P = look([mix(0.5, 1.5, u), mix(23, 21, u), mz - mix(17, 15, u)], [5.25, 0, mz + 4], 52); P.coches = [r, b]; P.blurZ = 0.25;
    const L = []; P.capas = [...capasDe(b, 1, { alfas: [sm(0, 0.5, a) * 1.6], lineas: L }), ...capasDe(r, 4, { alfas: [0, 1, 2, 3].map(k => sm(0.2 + k * 0.45, 0.6 + k * 0.45, a) * 1.6), lineas: L })];
    P.lineas = [...lineasDe(b, tau * LENTA, { vel: 5, cada: 3, alfa: 0.45 }), ...lineasDe(r, tau * LENTA, { vel: 10, cada: 1, alfa: 0.7 }), ...L]; P.pajaros = pajaros(tau * 0.4, [-30, 30, mz + 100]); return P; }
  if (n === 7) {   // lateral del rojo adelantando; el conductor, con prisa, se ve por la ventanilla bajada
    const t = a, zr = 1000 + ESC.rojo.v * t, cs = [coche('rojo', zr, ESC.rojo.v, { extra: { conductor: 0.7 + 0.3 * Math.sin(tau * 2.1) } }), coche('amarillo', 1000 + 13 + ESC.amarillo.v * t, ESC.amarillo.v), coche('azul', 1000 + 19 + ESC.azul.v * t, ESC.azul.v)];
    const u = sm(-0.5, 4.4, a), cam = [mix(-7.0, -10.2, u), mix(4.6, 2.8, u), zr + mix(-10.5, -1.2, u)], mira = [mix(4.6, 1.75, u), mix(0.3, 0.8, u), zr + mix(5.5, 0.9, u)];
    P = look(cam, mira, 54); P.coches = cs; P.blurZ = 0.7; P.pajaros = pajaros(tau, [-30, 24, zr + 80]); return P; }
  if (n === 8) {   // seis botellas de 1 l en fila junto al rojo parado (lo que gasta de más que el amarillo); la sexta llega en el momento clave
    const c = coche('rojo', ZM + 14, 0), cs = [c, coche('amarillo', ZM + 14, 0), coche('azul', ZM + 14, 0)], objs = [];
    const A = [-0.35, ZM + 19.2], B = [-1.35, ZM + 19.55];             // fila en diagonal desde la esquina delantera izquierda del rojo hacia la cámara
    for (let i = 0; i < 6; i++) { const ti = 0.25 + i * 0.5, k = sm(ti, ti + 0.38, a); if (a < ti - 0.02) continue; const f = i / 5;
      objs.push(...E.botella(mix(A[0], B[0], f), mix(A[1], B[1], f), { y: (1 - k) * 0.42, nivel: 0.8 })); }
    const u = sm(-0.5, 4.6, a); P = look([mix(-3.0, -2.7, u), mix(0.65, 0.72, u), ZM + mix(22.2, 21.9, u)], [mix(0.35, 0.55, u), 0.5, ZM + 17.1], 58);
    P.coches = cs; P.objs = objs; P.meta = ZM; P.portico = { z: ZM, on: [1, 1, 1], textos: ORDEN.map(id => ESC[id].texto) }; return P; }
  if (n === 9) {   // depósitos del azul y del amarillo en corte: bajan con lo gastado (15 y 18 l) y aparecen las 3 botellas de diferencia
    const g = sm(0.0, 1.6, a), b = coche('azul', ZM + 12, 0, { extra: { deposito: nivel('azul', g) } }), y = coche('amarillo', ZM + 18.5, 0, { extra: { deposito: nivel('amarillo', g) } }), objs = [];
    for (let i = 0; i < 3; i++) { const ti = 2.0 + i * 0.45, k = sm(ti, ti + 0.35, a); if (a < ti - 0.02) continue; objs.push(...E.botella(7.15, ZM + 18.5 - 1.05 + i * 0.2, { y: (1 - k) * 0.4, nivel: 0.8 })); }
    const u = sm(0.9, 3.4, a), u0 = sm(-0.5, 1.2, a); P = look([mix(mix(15.0, 14.4, u0), 9.4, u), mix(5.0, 0.8, u), ZM + mix(mix(3.5, 4.5, u0), 15.2, u)], [mix(6.4, 7.0, u), mix(0.5, 0.4, u), ZM + mix(15.0, 17.8, u)], mix(46, 48, u)); P.coches = [b, y, coche('rojo', ZM + 12, 0)]; P.objs = objs; return P; }
  if (n === 10) {   // barras 3D sin cifras: coste por minuto ganado, pequeño de 100 a 120 (≈ 0,09 l/min) y grande de 120 a 150 (≈ 0,2 l/min)
    const hA = 1.1 * sm(0.1, 1.3, a), hB = 1.1 * (0.2 / 0.09) * sm(0.9, 2.4, a), u = sm(-0.5, 4.2, a);
    const objs = [...E.barra(11.2, ZM + 9.0, 1.1, hA, COL.azul.map(v => v * 1.6), COL.amarillo), ...E.barra(11.6, ZM + 11.6, 1.1, hB, COL.amarillo, COL.rojo.map(v => v * 1.3))];
    P = look([mix(20.0, 18.5, u), mix(2.6, 3.2, u), ZM + mix(0.0, 1.6, u)], [7.6, 1.2, ZM + 12.5], 48); P.coches = ORDEN.map(id => coche(id, PARADO[id], 0)); P.objs = objs; P.meta = ZM;
    P.portico = { z: ZM, on: [1, 1, 1], textos: ORDEN.map(id => ESC[id].texto) }; P.pajaros = pajaros(tau, [30, 24, ZM + 60]); return P; }
  if (n === 11 || n === 12) {   // vuelta al golpe: los tres en paralelo con el pórtico al fondo (cámara aérea que sigue y se aleja); final que sube
    const t = ((n === 11 ? a : PLANOS[12].ini - PLANOS[11].ini + a) + 0.3) * LENTA11, cs = enCarrera(t, 2000), m = media(cs), u = sm(-0.5, (n === 11 ? 9.4 : 6.2), a);
    P = n === 11 ? seguir(cs, 0.12 * u, -0.1 + 0.2 * u) : seguir(cs, 0.12 + 0.45 * u, 0.1);
    P.coches = cs; P.portico = { z: 2000 + 520, on: [0, 0, 0], textos: ORDEN.map(id => ESC[id].texto) }; P.blurZ = 0.5; P.pajaros = pajaros(tau, [m[0] + 25, 30, m[2] + 100]); return P; }
  throw new Error('plano ' + n);
}
// momentos clave (s dentro del clip)
PLANOS[1].claves = { rojo_supera_amarillo: 0.5 };
PLANOS[4].claves = { panel_azul_3h: 0.5 + 0.2, panel_amarillo_2h30: 0.5 + 1.1, panel_rojo_2h: 0.5 + 2.05 };
PLANOS[8].claves = { sexta_botella: +(0.5 + 0.25 + 5 * 0.5 + 0.38).toFixed(2) };
PLANOS[9].claves = { depositos_gastado: 0.5 + 1.6, tercera_botella: +(0.5 + 2.0 + 2 * 0.45 + 0.35).toFixed(2) };
PLANOS[3].claves = { llega_rojo: +(0.5 + DIST * TL.m / (ESC.rojo.v * TL.m / TL.s) - 0.05).toFixed(2), llega_amarillo: +(0.5 + DIST * TL.m / (ESC.amarillo.v * TL.m / TL.s) - 0.05).toFixed(2), llega_azul: +(0.5 + DIST * TL.m / (ESC.azul.v * TL.m / TL.s) - 0.05).toFixed(2) };
module.exports = { plano, PLANOS, ESC, TL, LENTA, LENTA11, ZM, COL };
