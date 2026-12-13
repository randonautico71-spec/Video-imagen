'use strict';
/* VAHO EN EL CRISTAL (condensación por zonas), reutilizable. Modelo físico simple, con tiempos acelerados:
   - Temperatura del vidrio Tg(u, v): más fría arriba y en los bordes (marco y pilares), más templada abajo; la calefacción la sube desde
     la base (frente de calor que asciende) y las rejillas laterales templan las esquinas de abajo.
   - Punto de rocío del aire que toca el cristal Td: sube con la humedad del habitáculo (respiración) y baja con aire seco (A/C o aire
     de fuera). La capa de aire húmedo llega al cristal por abajo (las rejillas y el salpicadero la empujan hacia arriba): «frente».
   - Hay vaho donde Tg < Td. El margen (Td − Tg) decide el tamaño de las gotitas: nacen pequeñas, crecen y se juntan. Borde irregular
     por la textura del vidrio (ruido), no un fundido.
   V (estado del plano): { hum 0..1.3, frente 0..1 (altura que alcanza el aire húmedo), calor 0..1 (altura del frente de aire caliente),
     tibio 0..1 (cuánto ha templado el cristal), seco 0..1 (aire seco), halo 0..1 (pinta el cristal frío en azul y el templado en naranja) }
   API: vaho(zona, u, v, V) -> { f, m, tg }  ·  gotitas(px, py, celda, llenado, sem) -> { k, dx, dy, r }  (coordenadas del vidrio en metros) */
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, fract = x => x - Math.floor(x), mix = (a, b, t) => a + (b - a) * t;
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const h2 = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
function n2(x, y) { const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  return mix(mix(h2(ix, iy), h2(ix + 1, iy), fx), mix(h2(ix, iy + 1), h2(ix + 1, iy + 1), fx), fy); }
const fbm = (x, y) => (n2(x, y) * 0.5 + n2(x * 2.1 + 5, y * 2.1) * 0.3 + n2(x * 4.3, y * 4.3 + 9) * 0.2);

/* zona: 'parab' | 'lat' | 'luneta'. u: -1..1 a lo ancho, v: 0 (base) .. 1 (arriba). Temperaturas en «grados relativos» (0 = aire de fuera). */
function vaho(zona, u, v, V, px, py) {
  const borde = sm(0.72, 1.0, Math.abs(u)) + 0.6 * sm(0.82, 1.0, v), tex = fbm(px * 14, py * 14) - 0.5, tex2 = fbm(px * 55 + 3, py * 55) - 0.5;
  // temperatura del vidrio: fría (−) arriba y en los bordes; calor desde la base hasta el frente «calor»
  const calor = V.calor || 0, tibio = V.tibio || 0;
  const frente = sm(calor + 0.04, calor - 0.12, v + 0.05 * tex), esquinas = (zona === 'parab' ? sm(0.75, 1, Math.abs(u)) * sm(0.35, 0.0, v) * 0.5 : 0);
  const tg = -(1.0 + 0.6 * v + 0.9 * borde) + 3.2 * tibio * frente + 1.2 * tibio * esquinas;
  // punto de rocío del aire que toca el cristal: humedad del habitáculo menos aire seco; la capa húmeda sube desde la base
  const hum = V.hum == null ? 1 : V.hum, capa = sm((V.frente == null ? 1 : V.frente) + 0.06, (V.frente == null ? 1 : V.frente) - 0.1, v + 0.07 * tex);
  const td = -2.4 + 2.6 * hum * capa - 2.2 * (V.seco || 0);
  const m = td - tg + 0.35 * tex + 0.12 * tex2;
  return { f: sm(0.0, 0.32, m), m, tg, frio: cl(-tg / 2.2), templado: cl(tibio * frente) };
}
/* Gotitas de condensación: celdas de Voronoi en el plano del vidrio; cada celda una gota de radio según el llenado (0..1) y su azar.
   Al crecer se tocan y se funden (se toma la unión suave). Devuelve la gota más cercana: k 0..1 (cobertura con borde suave), dx, dy
   (posición relativa al centro, en radios) para el brillo y la lente. */
function gotitas(px, py, celda, llenado, sem) {
  const x = px / celda, y = py / celda, ix = Math.floor(x), iy = Math.floor(y); let mejor = null, dmin = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = ix + i, cy = iy + j, a = h2(cx + sem, cy), b = h2(cx, cy + sem * 1.3), c = h2(cx * 1.7 + 3, cy - sem);
    const gx = cx + 0.15 + 0.7 * a, gy = cy + 0.15 + 0.7 * b, r = llenado * (0.28 + 0.4 * c) * (c > 0.12 ? 1 : 0.3), dx = x - gx, dy = y - gy, dd = Math.hypot(dx, dy) - r;
    if (dd < dmin) { dmin = dd; mejor = { dx: dx / Math.max(r, 1e-3), dy: dy / Math.max(r, 1e-3), r }; } }
  const pxl = 0.06; mejor.k = cl(0.5 - dmin / pxl); mejor.d = dmin; return mejor;
}
/* Gotas de lluvia por fuera (perlas y regueros); el limpiaparabrisas barre las que caen dentro de su arco. */
function lluviaFuera(px, py, t, barrido) {
  const g = gotitas(px + 0.37 * Math.floor(t * 3) * 0.0, py, 0.016, 0.55 * (1 - barrido), 17);
  const reg = (() => { const cx = Math.floor(px / 0.05), a = h2(cx, 3), x0 = (cx + 0.2 + 0.6 * a) * 0.05, w = 0.0018 + 0.0012 * h2(cx, 7), cae = fract(t * (0.15 + 0.2 * h2(cx, 9)) + a);
    const y0 = 1 - cae * 1.4; return (Math.abs(px - x0) < w && py < y0 && py > y0 - 0.25 * h2(cx, 11)) ? 1 - barrido : 0; })();
  return { gota: g, reg };
}
module.exports = { vaho, gotitas, lluviaFuera, fbm, n2 };
