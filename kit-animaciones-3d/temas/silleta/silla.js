'use strict';
/* SILLA INFANTIL A CONTRAMARCHA (≈ 45 × 45 × 60 cm, sin marca) y BEBÉ MANIQUÍ de ≈ 1 año (tono neutro, sin rostro expresivo: dos puntos),
   reutilizables. Siempre de espaldas a la marcha: la cabeza del bebé queda hacia el morro (+Z) y arriba; la abertura de la carcasa mira
   arriba y atrás. El cuerpo va cubierto por el saco acolchado y el arnés de 5 puntos: desde arriba se ven la carcasa y la cabeza.
     sdSilla(x, y, z, s) -> distancia en coordenadas del coche (deja la pieza en S.id) · material(id, x, y, z, n, E)
     s = { x, z, y0 (altura del cojín), bebe: true|false, dx (desplazamiento lateral, m), dy, temb (balanceo, rad), giro (guiñada, rad) } */
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, hyp = Math.hypot, fract = x => x - Math.floor(x);
function box3(dx, dy, dz) { const mx = dx > 0 ? dx : 0, my = dy > 0 ? dy : 0, mz = dz > 0 ? dz : 0; return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(dx, dy, dz), 0); }
const rbox = (x, y, z, bx, by, bz, r) => box3(Math.abs(x) - bx + r, Math.abs(y) - by + r, Math.abs(z) - bz + r) - r;
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const S = { id: 20 };
const A = 0.78, CA = Math.cos(A), SA = Math.sin(A), CEN = [0, 0.3, 0.02];          // inclinación de la carcasa (45°) y su centro sobre la base
// a = eje pies→cabeza (arriba y adelante), v = abertura (arriba y atrás)
function local(x, y, z, s) {
  let lx = x - s.x - (s.dx || 0), ly = y - s.y0 - (s.dy || 0), lz = z - s.z;
  if (s.giro) { const c = Math.cos(s.giro), sn = Math.sin(s.giro), nx = lx * c - lz * sn; lz = lx * sn + lz * c; lx = nx; }
  if (s.temb) { const c = Math.cos(s.temb), sn = Math.sin(s.temb), nx = lx * c + ly * sn; ly = -lx * sn + ly * c; lx = nx; }
  const py = ly - CEN[1], pz = lz - CEN[2];
  return { lx, ly, lz, u: py * SA + pz * CA, w: py * CA - pz * SA };
}
function sdSilla(x, y, z, s) {
  const L = local(x, y, z, s), { lx, ly, lz, u, w } = L;
  const lejos = hyp(lx, ly - 0.32, lz) - 0.52; if (lejos > 0.05) { S.id = 20; return lejos; }
  // base (pie) apoyada en el cojín
  let d = rbox(lx, ly - 0.07, lz + 0.02, 0.18, 0.07, 0.25, 0.04), id = 22;
  // carcasa: cubeta con alas laterales para la cabeza
  let out = rbox(lx, u, w, 0.22, 0.33, 0.15, 0.1);
  out = smin(out, rbox(Math.abs(lx) - 0.19, u - 0.2, w - 0.08, 0.045, 0.14, 0.17, 0.04), 0.04);
  const cav = rbox(lx, u - 0.015, w - 0.14, 0.168, 0.285, 0.19, 0.075), sh = Math.max(out, -cav);
  if (sh < d) { d = sh; id = (-cav > out - 0.004) ? 21 : 20; }
  if (s.bebe) {
    // saco acolchado sobre el cuerpo (con las piernas recogidas) y cabeza
    const saco = hyp(lx / 0.135, (u + 0.07) / 0.21, (w + 0.005) / 0.075) - 1, ds = saco * 0.075 + 0.006 * Math.sin(u * 60) * Math.sin(lx * 50);
    if (ds < d) { d = ds; id = 24; }
    const hc = [0, 0.19, 0.035], dh = hyp(lx - hc[0], u - hc[1], (w - hc[2]) / 0.95) - 0.074;
    if (dh < d) { d = dh; id = 23; }
    // hebilla del arnés
    const dbu = rbox(lx, u + 0.06, w - 0.07, 0.022, 0.02, 0.012, 0.006); if (dbu < d) { d = dbu; id = 25; }
  }
  S.id = id; return d;
}
function material(id, x, y, z, n, E) {
  if (id === 20) return { alb: [0.47, 0.49, 0.51], spec: 0.6, rough: 60, coat: 0.25 };                                   // carcasa gris claro
  if (id === 21) return { alb: [0.13, 0.15, 0.18], spec: 0.08, rough: 8, coat: 0 };                                     // acolchado interior
  if (id === 22) return { alb: [0.09, 0.09, 0.1], spec: 0.4, rough: 40, coat: 0.1 };                                    // base
  if (id === 25) return { alb: [0.5, 0.5, 0.52], spec: 2, rough: 200, coat: 0.6 };
  const s = (E && E._silla) || null, L = s ? local(x, y, z, s) : null;
  if (id === 23) { // cabeza: tono neutro; dos puntos por ojos, nada más
    if (L) { const hc = [0, 0.19, 0.035], du = L.u - hc[1], dw = L.w - hc[2]; for (const ex of [-0.025, 0.025]) if (hyp(L.lx - ex, du + 0.012, dw - 0.07) < 0.011 && dw > 0.04) return { alb: [0.06, 0.045, 0.04], spec: 0.5, rough: 60, coat: 0.2 }; }
    return { alb: [0.78, 0.6, 0.47], spec: 0.25, rough: 18, coat: 0.05 }; }
  if (id === 24) { // saco acolchado azul suave con las dos cintas del arnés
    if (L) { const t = cl((0.11 - L.u) / 0.17), cx = 0.07 * (1 - t); if (L.u > -0.065 && L.u < 0.12 && Math.abs(Math.abs(L.lx) - cx) < 0.016) return { alb: [0.05, 0.055, 0.065], spec: 0.3, rough: 30, coat: 0 };
      if (L.u < -0.06 && L.u > -0.2 && Math.abs(L.lx) < 0.016) return { alb: [0.05, 0.055, 0.065], spec: 0.3, rough: 30, coat: 0 }; }
    return { alb: [0.32, 0.5, 0.72], spec: 0.1, rough: 10, coat: 0 }; }
  return { alb: [0.5, 0.5, 0.5], spec: 0.2, rough: 20, coat: 0 };
}
// punto encima de la silla (para halos, marcas y etiquetas), en coordenadas del coche
const cima = (s) => [s.x + (s.dx || 0), s.y0 + 0.62, s.z + 0.02];
module.exports = { sdSilla, material, S, local, cima };
