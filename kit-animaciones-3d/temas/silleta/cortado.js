'use strict';
/* COCHE EN CORTE SIN TECHO (compacto de 5 puertas, 4,30 × 1,80 × 1,45 m), reutilizable. Es un coche ABIERTO por arriba, no transparente:
   la carrocería de temas/reventon/coche.js cortada a la altura de la cintura (y = 1,0 m), sin techo, sin pilares y sin cristales, con el
   habitáculo a la vista: salpicadero con cuadro y pantalla, volante, consola con palanca, dos asientos delanteros con reposacabezas y
   cinturones, banqueta trasera de tres plazas, moqueta y guarnecidos de puerta con reposabrazos. Las puertas son macizas.
   Ejes locales como coche.js: +Z morro, +Y arriba, +X derecha (lado del copiloto). Origen en el suelo, centro de la huella.
     sdCorte(x, y, z, E) -> distancia (deja la pieza en K.id)        material(id, x, y, z, n, E) -> { alb, spec, rough, coat, emit }
   Estado E (además del de coche.js: giro, w, dir, comp, freno, intermit, color):
     golpes: [{ lado: +1 derecha | -1 izquierda, D (m de hundimiento máx.), zc (centro del golpe, z local), ancho (m) }]
     frontal: m de aplastamiento del morro (capó arrugado, parachoques hundido)
     airbag: 0..1 (volante) · airbagCopi: 0..1
     sillas: [{ x, z (centro de la base en la banqueta o asiento), y0 (altura del cojín), bebe: true|false, dx, temb, rot }] (silla.js)
   Plazas (x, z del centro de la base de la silla): PLAZAS.izq / cen / der (traseras) y copi (asiento del copiloto). */
const CO = require('../reventon/coche.js'), SI = require('./silla.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, hyp = Math.hypot, fract = x => x - Math.floor(x);
const sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function box3(dx, dy, dz) { const mx = dx > 0 ? dx : 0, my = dy > 0 ? dy : 0, mz = dz > 0 ? dz : 0; return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(dx, dy, dz), 0); }
const rbox = (x, y, z, bx, by, bz, r) => box3(Math.abs(x) - bx + r, Math.abs(y) - by + r, Math.abs(z) - bz + r) - r;
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const cap = (x, y, z, a, b, r) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], h = cl((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return hyp(px - bx * h, py - by * h, pz - bz * h) - r; };

const CORTE = 1.0;                                      // altura del corte (cintura)
const HAB = { x: 0.755, y0: 0.30, z0: -1.33, z1: 1.18 }; // hueco del habitáculo (guarnecido de puerta en |x| = 0,755)
const PLAZAS = { izq: { x: -0.47, z: -0.66, y0: 0.585 }, cen: { x: 0, z: -0.66, y0: 0.6 }, der: { x: 0.47, z: -0.66, y0: 0.585 }, copi: { x: 0.37, z: 0.18, y0: 0.6 } };
const VOL = { c: [-0.37, 0.95, 0.66], n: [0, 0.42, -0.907], R: 0.185 };    // volante: centro, normal (hacia el conductor) y radio
const K = { id: 0 };
// ids: 0 carrocería · 1 guarnecido/puerta por dentro · 2 tapicería de asiento · 3 salpicadero · 4 volante · 5 retrovisor · 6 moqueta
//      7 consola · 8 airbag · 9 corte (junta negra sobre la puerta) · 20+ silla infantil (silla.js)

// ------------------------------------------------------------------ deformación (dominio): puertas hacia dentro y morro aplastado
/* Morro del agresor (coche.js entero): retranqueo de su superficie frontal respecto a la punta (z = 2,17), por desplazamiento lateral u y
   altura y. La puerta de TÚ se hunde con esa forma (contacto exacto, sin interpenetración) y, por encima del capó, como una chapa que se dobla. */
let MORRO = null;
function tablaMorro() { if (MORRO) return MORRO; const nu = 41, ny = 30, T = new Float32Array(nu * ny);
  for (let i = 0; i < nu; i++) for (let j = 0; j < ny; j++) { const u = -1 + 2 * i / (nu - 1), y = 0.05 + 1.2 * j / (ny - 1); let z = 2.6, hit = -1;
    for (let k = 0; k < 120; k++) { const d = CO.sdCarroceria(u, y, z, {}); if (d < 0.002) { hit = z; break; } z -= Math.max(d * 0.8, 0.004); if (z < 1.3) break; }
    T[i * ny + j] = hit < 0 ? 0.9 : cl(2.17 - hit, 0, 0.9); }
  return (MORRO = { T, nu, ny }); }
function retranqueo(u, y) { const M = tablaMorro(), fu = cl((u + 1) / 2 * (M.nu - 1), 0, M.nu - 1.001), fy = cl((y - 0.05) / 1.2 * (M.ny - 1), 0, M.ny - 1.001), i = Math.floor(fu), j = Math.floor(fy), a = fu - i, b = fy - j, T = M.T, ny = M.ny;
  if (Math.abs(u) > 1) return 0.9; return (T[i * ny + j] * (1 - a) + T[(i + 1) * ny + j] * a) * (1 - b) + (T[i * ny + j + 1] * (1 - a) + T[(i + 1) * ny + j + 1] * a) * b; }
function hundimiento(g, y, z) {   // m que entra la chapa de TÚ en (y, z local)
  const dz0 = z - g.zc, b0 = g.barrido || 0; if (Math.abs(dz0) > 1.4 + b0) return 0; const dz = Math.sign(dz0) * Math.max(0, Math.abs(dz0) - b0);   // forma del morro barrida a lo largo de 2·barrido
  const contacto = Math.max(0, g.D - retranqueo(dz, y)), chapa = g.D * sm(1.05, 0.72, Math.abs(dz)) * (0.65 + 0.35 * Math.exp(-(((y - 0.55) / 0.3) ** 2))) * sm(0.62, 0.8, y);
  return Math.max(contacto, chapa); }
function hundir(x, y, z, E) {   // devuelve [x', y', z', k] con k = factor de Lipschitz
  let xq = x, yq = y, zq = z, k = 1;
  if (E.golpes) for (const g of E.golpes) { if (!g.D) continue; const s = g.lado, w = sm(0.12, 0.62, s * x); if (w <= 0) continue;
    const h = hundimiento(g, y, z); if (h <= 0) continue;
    const arr = 0.012 * Math.sin(z * 23 + y * 11) * cl(h / 0.1);
    xq += s * (h + arr) * w; k = Math.min(k, 0.4); }
  if (E.frontal) { const c = E.frontal, w = sm(0.95, 1.9, z); if (w > 0) { zq = z + c * w; yq = y - 0.09 * c / 0.5 * Math.sin(cl((z - 1.1) / 0.9) * Math.PI) * sm(0.7, 0.95, y) - 0.03 * c / 0.5 * Math.sin(z * 19) * w; k = Math.min(k, 0.5); } }
  return [xq, yq, zq, k];
}
// ------------------------------------------------------------------ carrocería cortada + guarnecidos (con la deformación)
function sdCasco(x, y, z, E) {
  let d = CO.sdCarroceria(x, y, z, { color: E.color });
  if (CO.C.id === 5) { K.id = 5; return d; }                                                      // retrovisores (quedan, sobresalen del corte)
  d = Math.max(d, y - CORTE);
  const hab = rbox(x, y - 1.15, z - (HAB.z0 + HAB.z1) / 2, HAB.x, 1.15 - HAB.y0 + 0.0, (HAB.z1 - HAB.z0) / 2, 0.06);
  d = smax(d, -hab, 0.015);
  // reposabrazos de puerta (delantera y trasera) y bolsillo
  const ax = Math.abs(x);
  const rb = Math.min(rbox(ax - 0.725, y - 0.66, z - 0.5, 0.045, 0.03, 0.3, 0.02), rbox(ax - 0.725, y - 0.66, z + 0.68, 0.045, 0.03, 0.26, 0.02));
  K.id = 0; if (rb < d) { d = rb; K.id = 1; }
  return d;
}
function sdInterior(x, y, z, E) {
  let d = 9, id = 6;
  const ax = Math.abs(x);
  // moqueta (suelo del habitáculo) y túnel
  const suelo = Math.max(y - HAB.y0, -(y - 0.2)), tun = rbox(x, y - 0.33, z - 0.3, 0.13, 0.07, 0.75, 0.05);
  d = Math.min(Math.max(suelo, ax - HAB.x, z - HAB.z1, HAB.z0 - z), tun);
  // salpicadero (arriba a 0,96 m, cae hacia el habitáculo) con capilla del cuadro delante del conductor
  let ds = rbox(x, y - 0.79, z - 1.02, 0.76, 0.17, 0.17, 0.06); ds = smax(ds, y - 0.965 + 0.1 * sm(0.95, 0.83, z), 0.05);
  ds = smin(ds, Math.max(hyp(x + 0.37, (y - 0.94) * 1.4) - 0.16, Math.abs(z - 0.94) - 0.07, 0.9 - y), 0.03);
  const pant = rbox(x, y - 0.93, z - 0.9, 0.14, 0.06, 0.012, 0.008);                                         // pantalla central
  ds = Math.min(ds, pant); if (ds < d) { d = ds; id = 3; }
  // consola central con palanca y reposabrazos
  let dc = rbox(x, y - 0.5, z - 0.5, 0.1, 0.13, 0.45, 0.04); dc = Math.min(dc, cap(x, y, z, [0, 0.62, 0.62], [0, 0.73, 0.6], 0.012), hyp(x, y - 0.75, z - 0.6) - 0.028, rbox(x, y - 0.66, z - 0.02, 0.09, 0.03, 0.17, 0.03));
  if (dc < d) { d = dc; id = 7; }
  // asientos delanteros (x = ±0,37): banqueta, respaldo inclinado 16°, reposacabezas con varillas
  for (const sx of [-0.37, 0.37]) { if (Math.abs(x - sx) > 0.36) continue; const lx = x - sx;
    let da = rbox(lx, y - 0.5 - 0.06 * (z - 0.15), z - 0.17, 0.25, 0.06, 0.25, 0.06);
    const ca = Math.cos(0.28), sa = Math.sin(0.28), py = y - 0.52, pz = z + 0.12, u = py * ca - pz * sa, v = pz * ca + py * sa;        // respaldo
    const ancho = 0.25 - 0.03 * sm(0.4, 0.65, u);
    let dr = rbox(lx, u - 0.34, v, ancho, 0.34, 0.07, 0.06); dr = smin(dr, rbox(Math.abs(lx) - 0.21, u - 0.3, v - 0.03, 0.04, 0.3, 0.06, 0.035), 0.03);
    const dh = rbox(lx, u - 0.79, v + 0.01, 0.13, 0.085, 0.055, 0.045), vari = Math.max(Math.abs(Math.abs(lx) - 0.07) - 0.006, Math.abs(v + 0.01) - 0.006, Math.abs(u - 0.69) - 0.04);
    const dd = Math.min(smin(da, dr, 0.04), dh, vari); if (dd < d) { d = dd; id = 2; } }
  // banqueta trasera de 3 plazas y respaldo (inclinado 22°) con 3 reposacabezas
  if (z < -0.3) { let db = rbox(x, y - 0.5 - 0.05 * (z + 0.7), z + 0.72, 0.71, 0.075, 0.27, 0.06);
    const ca = Math.cos(0.38), sa = Math.sin(0.38), py = y - 0.55, pz = z + 1.02, u = py * ca - pz * sa, v = pz * ca + py * sa;
    let dr = rbox(x, u - 0.27, v, 0.71, 0.27, 0.08, 0.06);
    for (const hx of [-0.5, 0, 0.5]) dr = Math.min(dr, rbox(x - hx, u - 0.62, v + 0.015, 0.12, 0.075, 0.05, 0.04));
    const dd = smin(db, dr, 0.05); if (dd < d) { d = dd; id = 2; } }
  // volante (aro, tres radios, buje) y columna
  { const c = VOL.c, n = VOL.n, px = x - c[0], py = y - c[1], pz = z - c[2], h = px * n[0] + py * n[1] + pz * n[2], qx = px - n[0] * h, qy = py - n[1] * h, qz = pz - n[2] * h, r = hyp(qx, qy, qz);
    if (r < 0.26 && Math.abs(h) < 0.2) { let dv = hyp(r - VOL.R, h) - 0.017;
      const hub = Math.max(r - 0.055, Math.abs(h - 0.01) - 0.035);
      const a = qx, b = qy * 0.907 + qz * 0.42;                                                                          // coordenadas en el plano del aro (a derecha, b arriba)
      let rr = 9; for (const th of [0, Math.PI, -Math.PI / 2]) { const ca = Math.cos(th), sa = Math.sin(th), lo = ca * a + sa * b; if (lo > 0) rr = Math.min(rr, Math.abs(-sa * a + ca * b)); }
      const radio = Math.max(rr - 0.022, r - VOL.R, Math.abs(h) - 0.012);
      dv = Math.min(dv, hub, radio); if (dv < d) { d = dv; id = 4; } }
    const col = cap(x, y, z, [c[0], c[1] - 0.02, c[2] + 0.05], [c[0], 0.86, 0.95], 0.035); if (col < d) { d = col; id = 3; } }
  // airbags (volante y copiloto): globo que se infla
  if (E.airbag > 0) { const a = E.airbag, c = VOL.c, ce = [c[0], c[1] + 0.06 * a, c[2] - 0.2 * a], db = hyp((x - ce[0]) / 1.0, (y - ce[1]) / 0.85, (z - ce[2]) / 0.6) - 0.3 * a + 0.012 * Math.sin(x * 40) * Math.sin(y * 37);
    if (db < d) { d = db * 0.6; id = 8; } }
  if (E.airbagCopi > 0) { const a = E.airbagCopi, ce = [0.37, 0.98 + 0.05 * a, 0.95 - 0.33 * a], db = hyp((x - ce[0]) / 1.1, (y - ce[1]) / 0.9, (z - ce[2]) / 0.6) - 0.34 * a + 0.012 * Math.sin(x * 41) * Math.sin(z * 37);
    if (db < d) { d = db * 0.6; id = 8; } }
  K.id = id; return d;
}
function sdCorte(x, y, z, E) {
  E = E || {}; const [xq, yq, zq, kk] = hundir(x, y, z, E);
  let d = sdCasco(xq, yq, zq, E) * kk, id = K.id;
  // el interior se recorta por dentro de la puerta hundida: nada del interior asoma por fuera del casco
  if (Math.abs(x) < 0.8 && y > 0.15 && y < 1.45 && z > HAB.z0 - 0.05 && z < HAB.z1 + 0.05) { const di = (xq !== x ? sdInterior(xq, y, z, E) * kk : sdInterior(x, y, z, E)); if (di < d) { d = di; id = K.id; } }   // lo que queda junto a la puerta se aplasta con ella
  if (E.sillas) for (const s of E.sillas) { const ds = SI.sdSilla(x, y, z, s); if (ds < d) { d = ds; id = SI.S.id; } }
  K.id = id; return d;
}
// ------------------------------------------------------------------ materiales
const TELA = [0.055, 0.057, 0.062], GUARN = [0.16, 0.16, 0.17];
function material(id, x, y, z, n, E) {
  E = E || {}; const ax = Math.abs(x);
  if (id >= 20) { let best = null, bd = 9; for (const s of E.sillas || []) { const d = SI.sdSilla(x, y, z, s); if (d < bd) { bd = d; best = s; } }
    return SI.material(id, x, y, z, n, Object.assign({}, E, { _silla: best })); }
  if (id === 0) { if (y > CORTE - 0.012 && n[1] > 0.7 && z < -1.45) return CO.material(0, x, 0.9, z, [0, 0.3, -0.95], E);                  // tapa del maletero (chapa)
    if (y > CORTE - 0.012 && n[1] > 0.7 && z < 1.1 && z > -1.75) return { alb: [0.02, 0.02, 0.022], spec: 0.4, rough: 30, coat: 0.1 };   // junta negra del corte
    if (ax < 0.8 && y < 0.95 && z > HAB.z0 && z < HAB.z1 && n[1] < 0.8 && ax > 0.6) return { alb: GUARN, spec: 0.25, rough: 25, coat: 0 };               // cara interior de la puerta
    if (y < HAB.y0 + 0.03 && ax < HAB.x && z > HAB.z0 && z < HAB.z1) return { alb: [0.04, 0.04, 0.042], spec: 0.05, rough: 6, coat: 0 };
    if (y > CORTE - 0.02 && z < -1.3 && z > -1.75 && ax < 0.8) return { alb: [0.03, 0.03, 0.033], spec: 0.1, rough: 8, coat: 0 };                    // bandeja trasera
    return CO.material(0, x, y, z, n, E); }
  if (id === 5) return CO.material(5, x, y, z, n, E);
  if (id === 1) return { alb: [0.11, 0.11, 0.118], spec: 0.3, rough: 25, coat: 0 };
  if (id === 6) return { alb: [0.03 + 0.01 * fract(Math.sin(Math.floor(x * 140) * 12.9 + Math.floor(z * 140) * 78.2) * 4375.5), 0.03, 0.033], spec: 0.03, rough: 5, coat: 0 };
  if (id === 3) { if (Math.abs(z - 0.888) < 0.02 && Math.abs(x) < 0.13 && y > 0.88 && y < 0.985 && n[2] < -0.5) return { alb: [0.01, 0.012, 0.016], spec: 2, rough: 400, coat: 0.9, emit: [0.05, 0.09, 0.16] };   // pantalla
    if (Math.abs(x + 0.37) < 0.15 && z > 0.86 && z < 0.95 && y > 0.86 && y < 0.97 && n[2] < -0.3) return { alb: [0.01, 0.01, 0.012], spec: 1.5, rough: 300, coat: 0.8, emit: [0.02, 0.03, 0.05] };   // cuadro
    const rej = (Math.abs(x) > 0.5 && Math.abs(x) < 0.68 && Math.abs(y - 0.88) < 0.03 && n[2] < -0.4) || (Math.abs(x) < 0.12 && Math.abs(y - 0.8) < 0.025 && n[2] < -0.4);
    return { alb: rej ? [0.015, 0.015, 0.016] : [0.075, 0.075, 0.08], spec: 0.25, rough: 30, coat: 0.05 }; }
  if (id === 7) return { alb: [0.05, 0.05, 0.055], spec: 0.5, rough: 50, coat: 0.2 };
  if (id === 4) return { alb: [0.025, 0.025, 0.027], spec: 0.6, rough: 40, coat: 0.15 };
  if (id === 8) return { alb: [0.86, 0.86, 0.84], spec: 0.15, rough: 10, coat: 0 };
  if (id === 2) { // tapicería con costuras y cinturones (bandas grises) en los asientos delanteros; anclajes en la banqueta
    let alb = TELA.slice(); const g = 0.85 + 0.3 * fract(Math.sin(Math.floor(x * 300) * 7.1 + Math.floor((y + z) * 300) * 3.3) * 999.3);
    alb = alb.map(c => c * g);
    for (const sx of [-0.37, 0.37]) if (Math.abs(x - sx) < 0.3 && z > -0.45 && z < 0.45) { const lx = x - sx, s = sx > 0 ? 1 : -1;
      if (Math.abs(lx) < 0.07 && y > 0.53) alb = alb.map(c => c * 1.6);                                   // franja central
      const lin = s * lx - (0.2 - 0.38 * cl((1.05 - y) / 0.55)); if (Math.abs(lin) < 0.024 && y > 0.5 && y < 1.08) return { alb: [0.13, 0.13, 0.14], spec: 0.5, rough: 40, coat: 0.1 }; }
    if (z < -0.35 && y > 0.56 && y < 0.62 && n[1] > 0.6) for (const bx of [-0.27, 0.27]) if (Math.abs(x - bx) < 0.025 && Math.abs(z + 0.98) < 0.05) return { alb: [0.6, 0.02, 0.02], spec: 1, rough: 80, coat: 0.3 };
    return { alb, spec: 0.08, rough: 8, coat: 0 }; }
  return { alb: [0.5, 0.5, 0.5], spec: 0.2, rough: 20, coat: 0 };
}
// caja envolvente (local, con margen, incluye airbags y sillas)
const CAJA = [-1.15, -0.05, -2.4, 1.15, 1.55, 2.4];
module.exports = { sdCorte, material, PLAZAS, VOL, HAB, CORTE, CAJA, K, hundir, hundimiento, retranqueo };
