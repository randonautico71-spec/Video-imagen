'use strict';
/* AVIÓN DE LÍNEA (bimotor de pasillo único, proporciones de un A320: 37,6 m de largo, 35,8 m de envergadura) como SDF en METROS.
   Ejes locales: +Z hacia delante (morro), +Y arriba, +X a la derecha (ala derecha = luz verde).
     sdf(x, y, z, o)  -> distancia (m); deja la pieza tocada en AV.id
       o: { tren: 0..1 (tren bajado), interior: true (sin fuselaje: cámara dentro de la cabina) }
     material(id, x, y, z, nx, ny, nz, o) -> { alb, spec, rough, coat, emit }
       o.deriva: color de la deriva (tu avión: azul); o.luces: 0..1 (ventanillas encendidas)
     LUCES: posiciones (m) de las luces reales: navegación roja (izq.), verde (dcha.), blanca de cola, balizas, destellos, faros, logotipo.
   Sin marcas ni logotipos reales. */
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, hyp = Math.hypot;
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const fract = x => x - Math.floor(x);
function box2(dx, dy) { const mx = dx > 0 ? dx : 0, my = dy > 0 ? dy : 0; return Math.sqrt(mx * mx + my * my) + Math.min(dx > dy ? dx : dy, 0); }
function box3(dx, dy, dz) { const mx = dx > 0 ? dx : 0, my = dy > 0 ? dy : 0, mz = dz > 0 ? dz : 0; return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(dx, dy, dz), 0); }
// distancia (cota inferior) a una caja alineada [x0,x1]×[y0,y1]×[z0,z1]
function caja(x, y, z, x0, x1, y0, y1, z0, z1) { return box3(Math.max(x0 - x, x - x1), Math.max(y0 - y, y - y1), Math.max(z0 - z, z - z1)); }
const MARGEN = 0.4;
function capZ(x, y, z, z0, z1, r, cx, cy) { const zz = z < z0 ? z0 : z > z1 ? z1 : z; return hyp(x - cx, y - cy, z - zz) - r; }

const LARGO = 37.6, MEDIO = 18.8, RF = 1.98;
const TAN_ALA = Math.tan(27 * Math.PI / 180), TAN_EST = Math.tan(31 * Math.PI / 180), TAN_DER = Math.tan(38 * Math.PI / 180);
// perfil del fuselaje: radio y altura del eje (morro un poco caído, cola que sube)
function perfil(z) {
  if (z > 13.2) { const t = cl((z - 13.2) / 5.6); return [RF * Math.sqrt(Math.max(0, 1 - t * t)) * (1 - 0.06 * t), -0.38 * t * t]; }
  if (z < -8.5) { const t = cl((-8.5 - z) / 10.3); return [mix(RF, 0.32, Math.pow(t, 1.25)), 1.15 * Math.pow(t, 1.6)]; }
  return [RF, 0];
}
const AV = { id: 0 };
function sdf(x, y, z, o) {
  const ax = x < 0 ? -x : x; let d = 1e9, id = 0;
  // fuselaje
  if (!(o && o.interior)) { const [r, yc] = perfil(z), dy = (y - yc) / 1.04; let df = (Math.sqrt(x * x + dy * dy) - r) * 0.88; df = Math.max(df, z - MEDIO, -MEDIO - z); d = df; id = 0; }
  // ala (flecha 27°, diedro 5°, cuerda 6,4 -> 1,6 m) y winglet
  const bW = caja(ax, y, z, 0, 18.6, -3.5, 2.5, -12, 4); if (bW > MARGEN) { if (bW < d) d = bW; } else {
    const x0 = 1.6, x1 = 17.4, s = cl((ax - x0) / (x1 - x0)), le = 2.7 - Math.max(0, ax - x0) * TAN_ALA, ch = mix(6.6, 1.55, s), zc = le - ch / 2, yw = -1.3 + Math.max(0, ax - x0) * 0.087;
    const u = cl((z - zc) / (ch / 2), -1, 1), th = ch * mix(0.065, 0.05, s) * Math.sqrt(Math.max(0.05, 1 - u * u)) * (1 - 0.25 * u);
    let dw = box2(Math.abs(z - zc) - ch / 2, Math.abs(y - yw - th * 0.25) - th) * 0.65; dw = Math.max(dw, ax - x1);
    if (dw < d) { d = dw; id = 1; }
    // winglet (sharklet): sube 2,4 m desde la punta, inclinado hacia fuera y hacia atrás
    const ytip = -1.3 + (x1 - x0) * 0.087, h = y - ytip;
    if (h > -0.3 && h < 2.7) { const k = cl(h / 2.4), xw = x1 + 0.1 + 0.35 * k, chw = mix(1.5, 0.55, k), lew = 2.7 - (x1 - x0) * TAN_ALA - 0.1 - 1.1 * k, zcw = lew - chw / 2;
      let dl = box3(Math.abs(ax - xw) - 0.07, Math.abs(h - 1.2) - 1.2, Math.abs(z - zcw) - chw / 2) * 0.8; if (dl < d) { d = dl; id = 1; } }
  }
  // motores (góndola, carenado del pilón y cono de escape)
  const bE = caja(ax, y, z, 3.8, 7.6, -4, -0.9, -3.4, 3.6); if (bE > MARGEN) { if (bE < d) d = bE; } else {
    const ex = 5.75, ey = -2.45, rr = hyp(ax - ex, y - ey), t = cl((3.1 - z) / 5.0), rn = mix(1.08, 0.78, t * t) - (z > 2.9 ? (z - 2.9) * 0.25 : 0);
    let dn = Math.max(rr - rn, z - 3.15, -1.9 - z) * 0.9; if (dn < d) { d = dn; id = z > 2.75 && rr < 0.86 ? 4 : 2; }
    const dc = Math.max(rr - mix(0.5, 0.12, cl((-1.9 - z) / 1.1)), z + 1.8, -3.05 - z); if (dc < d) { d = dc; id = 4; }
    const dp = box3(Math.abs(ax - ex) - 0.14, Math.abs(y + 1.45) - 0.45, Math.abs(z - 0.6) - 2.0); if (dp < d) { d = dp; id = 2; }
  }
  // estabilizador horizontal
  const bS = caja(ax, y, z, 0, 6.6, -0.5, 2.5, -19.5, -12.5); if (bS > MARGEN) { if (bS < d) d = bS; } else {
    const s = cl(ax / 6.2), le = -13.9 - ax * TAN_EST, ch = mix(3.7, 1.3, s), zc = le - ch / 2, ys = 0.55 + ax * 0.1, th = 0.22 * (1 - 0.45 * s);
    let ds = box2(Math.abs(z - zc) - ch / 2, Math.abs(y - ys) - th) * 0.7; ds = Math.max(ds, ax - 6.2); if (ds < d) { d = ds; id = 1; } }
  // deriva
  const bF = caja(ax, y, z, 0, 0.6, 1, 9, -19.5, -9); if (bF > MARGEN) { if (bF < d) d = bF; } else {
    const s = cl((y - 1.5) / 7.1), le = -10.9 - s * 7.1 * TAN_DER, ch = mix(5.8, 1.7, s), zc = le - ch / 2, th = 0.24 * (1 - 0.5 * s);
    let dd = box2(ax - th, Math.abs(z - zc) - ch / 2) * 0.8; dd = Math.max(dd, y - 8.6, 1.2 - y); if (dd < d) { d = dd; id = 3; } }
  // tren de aterrizaje (o.tren 0..1)
  const tr = o && o.tren ? o.tren : 0;
  if (tr > 0.02 && y < -1 && ax < 5 && ((z > -2.5 && z < 1) || (z > 11.5 && z < 14))) {
    const largo = 2.3 * tr;
    for (const [gx, gz, rw, nl] of [[3.8, -0.8, 0.58, 2], [0, 12.8, 0.38, 1]]) {
      const yb = -1.55 - largo, ds2 = capZ(ax - gx, 0, z - gz, 0, 0, 0.16, 0, 0); const dst = Math.max(hyp(ax - gx, z - gz) - 0.16, y - (-1.4), yb - y); if (dst < d) { d = dst; id = 6; }
      for (let k = 0; k < nl; k++) { const wz = nl === 2 ? gz + (k ? 0.5 : -0.5) : gz, wx = nl === 2 ? gx : gx; const dwh = Math.max(hyp(y - yb, z - wz) - rw, Math.abs(ax - wx - (nl === 1 ? 0 : 0)) - (nl === 1 ? 0.35 : 0.45)); if (dwh < d) { d = dwh; id = 6; } }
      void ds2; }
  }
  AV.id = id; return d;
}
// --------------------------------------------------------------------------------------- materiales
const BLANCO = [0.86, 0.87, 0.89], PANZA = [0.62, 0.64, 0.67], METAL = [0.56, 0.58, 0.61], OSCURO = [0.03, 0.03, 0.035];
function material(id, x, y, z, nx, ny, nz, o) {
  const deriva = (o && o.deriva) || [0.55, 0.56, 0.58], luz = o && o.luces != null ? o.luces : 1;
  if (id === 1) return { alb: (Math.abs(nz) > 0.6 && nz > 0) ? [0.68, 0.7, 0.73] : METAL, spec: 1.0, rough: 70, coat: 0.35 };
  if (id === 2) return { alb: z > 2.4 ? [0.78, 0.8, 0.83] : BLANCO, spec: 1.2, rough: 110, coat: 0.7 };
  if (id === 4) return { alb: [0.05, 0.05, 0.055], spec: 0.8, rough: 40, coat: 0.2 };
  if (id === 6) return { alb: [0.05, 0.05, 0.055], spec: 0.4, rough: 30, coat: 0 };
  if (id === 3) { const raya = Math.abs(y - 2.0) < 0.12 ? 0.85 : 1; return { alb: deriva.map(v => v * raya), spec: 1.3, rough: 140, coat: 0.85, fin: true }; }
  // fuselaje: cabina, ventanillas, puertas, panza y barniz
  const [r, yc] = perfil(z), yy = y - yc;
  if (z > 15.2 && yy > 0.25 + 0.18 * (z - 15.2) && yy < 1.2 && Math.abs(x) > 0.25) {          // parabrisas y ventanas de cabina
    return { alb: [0.015, 0.02, 0.03], spec: 2.5, rough: 400, coat: 1, emit: [0.05, 0.12, 0.09].map(v => v * luz) }; }
  if (Math.abs(x) > 1.2 && Math.abs(yy - 0.55) < 0.19 && z > -10.2 && z < 12.4) {              // fila de ventanillas iluminadas
    const f = fract((z + 10.2) / 0.53), en = f > 0.28 && f < 0.72, puerta = Math.abs(z - 11.6) < 0.6 || Math.abs(z + 9.6) < 0.6 || Math.abs(z - 1.2) < 0.35 || Math.abs(z + 1.2) < 0.35;
    if (en && !puerta) { const tono = 0.75 + 0.5 * fract(Math.sin(Math.floor((z + 10.2) / 0.53) * 91.7) * 4375.5);
      return { alb: [0.02, 0.02, 0.02], spec: 2, rough: 300, coat: 1, emit: [1.7 * tono, 1.25 * tono, 0.72 * tono].map(v => v * luz) }; } }
  let alb = yy < -0.85 ? PANZA : BLANCO;
  for (const zd of [11.6, -9.6]) if (Math.abs(x) > 1 && yy > -0.9 && yy < 1.05) { const ez = Math.abs(Math.abs(z - zd) - 0.48), ey = Math.abs(yy - 0.07) - 0.98; if ((ez < 0.035 && ey < 0) || (Math.abs(ey) < 0.035 && Math.abs(z - zd) < 0.5)) alb = [0.4, 0.41, 0.43]; }   // contorno de puertas
  if (Math.abs(x) > 1 && Math.abs(yy + 0.12) < 0.035 && z > -12 && z < 15) alb = (o && o.raya) || [0.5, 0.52, 0.55];                                  // filete lateral
  return { alb, spec: 1.3, rough: 150, coat: 0.9 };
}
// luces reales (m, coordenadas locales)
const TIP = 17.5, YT = -1.3 + (17.4 - 1.6) * 0.087, ZT = 2.7 - (17.4 - 1.6) * TAN_ALA - 0.8;
const LUCES = {
  navIzq: [-TIP, YT, ZT], navDer: [TIP, YT, ZT], cola: [0, 1.15 * 1.0 + 0.2, -MEDIO - 0.15],
  balizaArriba: [0, RF + 0.12, -2.0], balizaAbajo: [0, -RF - 0.12, 1.0],
  destelloIzq: [-TIP, YT, ZT - 0.35], destelloDer: [TIP, YT, ZT - 0.35],
  faroIzq: [-3.6, -1.1, 2.6], faroDer: [3.6, -1.1, 2.6], faroMorro: [0, -1.9 - 1.6, 12.9],
  logoIzq: [-4.5, 1.0, -15.6], logoDer: [4.5, 1.0, -15.6],
};
module.exports = { sdf, material, perfil, AV, LUCES, LARGO, MEDIO, RADIO: 21 };
