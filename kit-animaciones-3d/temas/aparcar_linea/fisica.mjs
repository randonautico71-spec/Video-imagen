// APARCAR EN LÍNEA · física del coche y de la maniobra (sin three.js: se usa en el navegador y en node para las comprobaciones).
// Ejes del mundo: x a la derecha (hacia la acera de la fila de aparcamiento), y arriba, z a lo largo de la calle; la circulación va hacia -z.
// Estado del coche: punto medio del eje trasero (x, z) y rumbo ψ (0 = morro hacia -z; ψ > 0 gira a la derecha, hacia +x).
// Dirección tipo Ackermann: dψ/ds = tan(δ) / batalla, con s la distancia recorrida por el eje trasero (s < 0 marcha atrás).
// Las traseras no derrapan: el coche pivota sobre el eje trasero. δ máx. 35° → radio del eje trasero 3,63 m, radio exterior ≈ 5,1 m.
export const C = { L: 4.2, A: 1.8, bat: 2.6, vuelD: 0.87, vuelT: 0.73, R: 0.31, via: 1.55, dMax: 35 * Math.PI / 180, vueltas: 1.5 };   // 3 vueltas de volante de tope a tope
export const VOLANTE = (d) => d / C.dMax * C.vueltas * 2 * Math.PI;   // ángulo del volante (rad) para un ángulo de ruedas δ
// ---- calle (metros)
export const CALLE = {
  xBordIzq: -2.5,           // bordillo izquierdo (acera de enfrente); de -2,5 a 0: zona de carga y descarga, libre (por ahí adelantan)
  xCarril: [0, 3.5],        // carril de circulación de 3,5 m, sentido único hacia -z
  xLinea: 3.5,              // línea de la fila de aparcamiento
  xBord: 5.6,               // bordillo derecho (granito, 15 cm): acera de la terraza de x = 5,6 a 10
  hBord: 0.15, xFachada: 10.0, xFachadaIzq: -5.5,
  xAparc: 4.5,              // centro de los coches aparcados (20 cm del bordillo)
  zDel: 0, zDet: 6.5,       // parachoques trasero del coche de delante y delantero del de detrás: hueco de 6,5 m
};
export const R_EJE = C.bat / Math.tan(C.dMax);
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const suave = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
// perfil de velocidad: fracción recorrida a la fracción de tiempo u (rampa de aceleración y frenada, a velocidad de paso)
export const perfil = (u, r = 0.3) => { u = cl(u); const v = 1 / (1 - r); if (u < r) return v * u * u / (2 * r); if (u > 1 - r) return 1 - v * (1 - u) * (1 - u) / (2 * r); return v * (u - r / 2); };

// ---- trayectoria: lista de tramos { ds (m, con signo), d0, d1 (δ inicial y final, rad; cambia a lo largo del tramo), T (s) }
// Un tramo con ds = 0 es girar el volante parado. Devuelve una función estado(t) y las muestras.
export function trayectoria(ini, tramos, op = {}) {
  const pasos = [], dt = 1 / 240; let x = ini.x, z = ini.z, psi = ini.psi || 0, t = 0, giro = [0, 0, 0, 0], d = tramos[0]?.d0 || 0;
  const guarda = () => pasos.push({ t, x, z, psi, d, giro: giro.slice() });
  guarda();
  for (const tr of tramos) {
    const n = Math.max(1, Math.round(tr.T / dt)); let sPrev = 0;
    for (let i = 1; i <= n; i++) {
      const u = i / n, s = (tr.perfil === 'lineal' ? u : perfil(u, tr.r ?? 0.3)) * tr.ds, ds = s - sPrev; sPrev = s;
      const k = tr.ds ? Math.abs(s / tr.ds) : u; d = tr.d0 + (tr.d1 - tr.d0) * suave(cl(k / (tr.giroHasta ?? 1)));
      // integración a medio paso
      const pm = psi + ds * Math.tan(d) / C.bat / 2; x += ds * Math.sin(pm); z -= ds * Math.cos(pm); psi += ds * Math.tan(d) / C.bat;
      // giro de las ruedas: cada una recorre lo suyo (las traseras según su distancia al centro de giro; las delanteras, más)
      const kap = Math.tan(d) / C.bat;
      giro[2] += ds * (1 + kap * C.via / 2) / C.R; giro[3] += ds * (1 - kap * C.via / 2) / C.R;        // traseras izquierda, derecha
      const fI = Math.hypot(1 + kap * C.via / 2, kap * C.bat), fD = Math.hypot(1 - kap * C.via / 2, kap * C.bat);
      giro[0] += ds * fI / C.R; giro[1] += ds * fD / C.R;
      t += tr.T / n; guarda();
    }
  }
  const T = t;
  const estado = (tq) => { if (tq <= 0) return Object.assign({}, pasos[0], ...(op.antes ? [op.antes(tq)] : [])); if (tq >= T) return Object.assign({}, pasos[pasos.length - 1]);
    const f = tq / T * (pasos.length - 1), i = Math.floor(f), a = f - i, p = pasos[i], q = pasos[Math.min(i + 1, pasos.length - 1)];
    return { t: tq, x: p.x + (q.x - p.x) * a, z: p.z + (q.z - p.z) * a, psi: p.psi + (q.psi - p.psi) * a, d: p.d + (q.d - p.d) * a, giro: p.giro.map((g, k) => g + (q.giro[k] - g) * a) }; };
  return { estado, pasos, T };
}
// ---- geometría del coche en el suelo: centro, esquinas, ruedas
export function marco(e) { const s = Math.sin(e.psi), c = Math.cos(e.psi); const d = [s, -c], nR = [c, s];   // delante y derecha
  const p = (a, b) => [e.x + d[0] * a + nR[0] * b, e.z + d[1] * a + nR[1] * b];   // a: hacia delante desde el eje trasero; b: a la derecha
  return { d, nR, p, centro: p(C.bat / 2 + (C.vuelD - C.vuelT) / 2, 0) }; }
export function esquinas(e, m = 0) { const M = marco(e), a1 = C.bat + C.vuelD + m, a0 = -C.vuelT - m, b = C.A / 2 + m; return [M.p(a1, -b), M.p(a1, b), M.p(a0, b), M.p(a0, -b)]; }   // DI, DD, TD, TI
export function ruedas(e) { const M = marco(e), b = C.via / 2; return [M.p(C.bat, -b), M.p(C.bat, b), M.p(0, -b), M.p(0, b)]; }   // DI, DD, TI, TD (centros)
// centro (x, z) y yaw del grupo three.js del coche (morro hacia -z en su marco: yaw = -ψ alrededor de y)
export function pose(e) { const M = marco(e); return { x: M.centro[0], z: M.centro[1], yaw: -e.psi }; }
// ---- choques: rectángulos orientados (SAT)
function proy(P, ax) { let a = Infinity, b = -Infinity; for (const p of P) { const v = p[0] * ax[0] + p[1] * ax[1]; a = Math.min(a, v); b = Math.max(b, v); } return [a, b]; }
export function separacion(P, Q) {   // distancia mínima de separación por ejes (≤ 0 = se tocan)
  let best = Infinity; for (const S of [P, Q]) for (let i = 0; i < 4; i++) { const a = S[i], b = S[(i + 1) % 4], ax = [-(b[1] - a[1]), b[0] - a[0]], l = Math.hypot(ax[0], ax[1]); ax[0] /= l; ax[1] /= l;
    const [p0, p1] = proy(P, ax), [q0, q1] = proy(Q, ax); const g = Math.max(q0 - p1, p0 - q1); if (g > 0) best = Math.min(best, g); else if (best === Infinity || best > 0) best = best === Infinity ? g : best; }
  // si algún eje separa, la separación es el máximo hueco entre ejes separadores (aprox.: el menor positivo); si ninguno separa, < 0
  let sep = -Infinity; for (const S of [P, Q]) for (let i = 0; i < 4; i++) { const a = S[i], b = S[(i + 1) % 4], ax = [-(b[1] - a[1]), b[0] - a[0]], l = Math.hypot(ax[0], ax[1]); ax[0] /= l; ax[1] /= l;
    const [p0, p1] = proy(P, ax), [q0, q1] = proy(Q, ax); sep = Math.max(sep, q0 - p1, p0 - q1); }
  void best; return sep; }
export const caja = (cx, cz, yaw, L = C.L, A = C.A) => { const s = Math.sin(-yaw), c = Math.cos(-yaw), d = [s, -c], n = [c, s], h = L / 2, w = A / 2;
  return [[cx + d[0] * h - n[0] * w, cz + d[1] * h - n[1] * w], [cx + d[0] * h + n[0] * w, cz + d[1] * h + n[1] * w], [cx - d[0] * h + n[0] * w, cz - d[1] * h + n[1] * w], [cx - d[0] * h - n[0] * w, cz - d[1] * h - n[1] * w]]; };

// ---- coches aparcados de la fila (centro z, largo, ancho, modelo, color)
export const APARCADOS = [
  { z: -2.46, L: 4.92, A: 1.86, m: 'berlina', col: 0x8a9096, nombre: 'delante' },           // el de delante: su parachoques trasero en z = 0
  { z: -9.3, L: 4.2, A: 1.8, m: 'compacto', col: 0xb8b4aa },
  { z: -15.9, L: 4.92, A: 1.86, m: 'berlina', col: 0x22262c },
  { z: -22.3, L: 4.2, A: 1.8, m: 'compacto', col: 0x7d1d1a },
  { z: 6.5 + 2.1, L: 4.2, A: 1.8, m: 'compacto', col: 0xe9e9e6, nombre: 'detras' },          // el de detrás: su parachoques delantero en z = 6,5
  { z: 15.5, L: 4.92, A: 1.86, m: 'berlina', col: 0x3b4a5c },
  { z: 22.1, L: 4.2, A: 1.8, m: 'compacto', col: 0x5d6b3e },
  { z: 28.8, L: 4.92, A: 1.86, m: 'berlina', col: 0xc9c6bf },
];
export const cajaAparcado = (a, m = 0) => caja(CALLE.xAparc, a.z, 0, a.L + 2 * m, a.A + 2 * m);

// ---- LA MANIOBRA BUENA. Llega por el carril, se para paralelo al de delante (a 0,7 m) con el eje trasero a la altura de su parachoques,
// volante entero a la derecha y marcha atrás hasta ~49° (cuando la matrícula del de detrás entra en el retrovisor), volante entero a la
// izquierda hasta quedar paralelo, enderezar y avanzar un poco.
const LAT = CALLE.xAparc - (CALLE.xAparc - (C.A + 0.7));            // separación lateral entre centros: 2,5 m
const X0 = CALLE.xAparc - LAT, ANG = Math.acos(1 - LAT / (2 * R_EJE)), ARCO = R_EJE * ANG;
export const MANIOBRA = { X0, ANG, ARCO };
// llegada: de z = 38 a z = 0 (eje trasero) frenando suave (≈ 12 km/h → 0), en 9 s
export const LLEGADA = (() => { const z0 = 38, T = 9; const f = (t) => { const u = cl(t / T); return z0 - z0 * (1 - Math.pow(1 - u, 2)); };   // velocidad lineal decreciente
  return { T, estado: (t) => { const z = f(t), zz = f(t + 0.001); return { x: X0, z, psi: 0, d: 0, giro: [0, 0, 0, 0].map(() => -(z0 - z) / C.R) }; }, vel: (t) => (f(t) - f(t + 0.01)) / 0.01 }; })();
// maniobra desde parado junto al hueco (tiempo 0 = parado)
export const MANI = trayectoria({ x: X0, z: CALLE.zDel, psi: 0 }, [
  { ds: 0, d0: 0, d1: C.dMax, T: 1.4 },                                // volante entero a la derecha, parado
  { ds: -ARCO, d0: C.dMax, d1: C.dMax, T: 3.8, r: 0.25 },              // marcha atrás despacio (punta 3,4 km/h)
  { ds: 0, d0: C.dMax, d1: -C.dMax, T: 1.6 },                          // volante entero al otro lado, parado
  { ds: -ARCO, d0: -C.dMax, d1: -C.dMax, T: 3.8, r: 0.25 },            // marcha atrás hasta quedar paralelo
  { ds: 0, d0: -C.dMax, d1: 0, T: 0.9 },                               // enderezar
  { ds: 0.95, d0: 0, d1: 0, T: 1.6, r: 0.4 },                          // avanzar un poco
]);
export const MANI_T = { volante1: [0, 1.4], atras1: [1.4, 5.2], contra: [5.2, 6.8], atras2: [6.8, 10.6], endereza: [10.6, 11.5], avanza: [11.5, 13.1] };
// ---- FANTASMAS
// 1) poco a poco: marcha atrás con medio volante; la rueda trasera derecha acaba en el bordillo
export const FANT_POCO = (() => { const dd = 15 * Math.PI / 180, e0 = { x: X0, z: CALLE.zDel - 2.25, psi: 0 };   // medio volante, y empezando algo adelantado
  const prueba = trayectoria(e0, [{ ds: -10, d0: dd, d1: dd, T: 10, perfil: 'lineal' }]);
  let s = 10; for (const p of prueba.pasos) { const r = ruedas(p)[3], M = marco(p); if (r[0] + Math.abs(M.nR[0]) * 0.1 >= CALLE.xBord - 0.004) { s = p.t; break; } }   // perfil lineal: t = s
  return { s, ...trayectoria(e0, [{ ds: 0, d0: 0, d1: dd, T: 0.8 }, { ds: -s, d0: dd, d1: dd, T: 4.2, r: 0.2 }]) }; })();
// 2) cinco vaivenes que acaban torcidos
export const FANT_VAIVEN = (() => { const segs = [[0.601, -3.38], [-0.015, 1.22], [-0.279, -2.66], [-0.296, 0.9], [-0.596, -2.33]], tr = []; let dp = 0;   // [δ, ds] buscados sin tocar nada
  for (const [d, ds] of segs) { tr.push({ ds: 0, d0: dp, d1: d, T: 0.9 }, { ds, d0: d, d1: d, T: Math.abs(ds) / 0.75 + 0.6, r: 0.3 }); dp = d; }
  return trayectoria({ x: X0, z: CALLE.zDel, psi: 0 }, tr); })();
// 3) aparcado lejos de la acera (≈ 0,95 m) y algo torcido
export const FANT_LEJOS = { x: CALLE.xBord - 0.95 - C.A / 2, z: 2.9, psi: 0.025 };   // estado fijo (centro aproximado vía marco)
// ---- TRÁFICO: la fila que pita y luego te adelanta por la izquierda (por la franja libre, sin atravesar nada)
// Coche parado en el carril con su centro en zParo; sale en tSale, acelera (2,2 m/s²) hasta vmax, se abre a x = -1,15 y vuelve al carril pasado z = -14.
export const ADEL = { xL: -1.4, a: 2.2, vmax: 7.0, abre: 10, vuelve: -14, cierra: 12 };
export function adelanta(zParo, t, tSale, bat = 2.7, op = {}) {
  const A = Object.assign({}, ADEL, op); if (t <= tSale) return { x: X0, z: zParo, yaw: 0, d: 0, v: 0, s: 0 };
  const u = t - tSale, tA = A.vmax / A.a, s = u < tA ? 0.5 * A.a * u * u : 0.5 * A.a * tA * tA + A.vmax * (u - tA), v = u < tA ? A.a * u : A.vmax;
  const fx = (q) => X0 + (A.xL - X0) * suave((zParo - q) / A.abre) + (X0 - A.xL) * suave((A.vuelve - q) / A.cierra);
  const z = zParo - s, x = fx(z), x2 = fx(z - 0.3), x3 = fx(z - 0.6), psi = Math.atan2(x2 - x, 0.3), kap = ((x3 - x2) - (x2 - x)) / 0.09;
  return { x, z, yaw: -psi, d: Math.atan(bat * kap), v, s };   // yaw en la convención de three.js (= -ψ); δ > 0 a la derecha
}
// tiempo de salida para que el morro del coche pase por zPaso en tPaso
export function salidaPara(zParo, zPaso, tPaso, op = {}) { const A = Object.assign({}, ADEL, op), d = zParo - zPaso, dA = A.vmax * A.vmax / (2 * A.a), tt = d < dA ? Math.sqrt(2 * d / A.a) : A.vmax / A.a + (d - dA) / A.vmax; return tPaso - tt; }
