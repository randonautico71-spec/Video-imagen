'use strict';
/* TURISMO COMPACTO DE 5 PUERTAS (4,30 × 1,80 × 1,45 m) como SDF en METROS, reutilizable. Sin marcas ni logotipos.
   Ejes locales: +Z delante (morro), +Y arriba, +X derecha. Origen: centro de la huella en el suelo (con la suspensión en reposo).
     sdCarroceria(x, y, z, E) -> distancia; deja la pieza en C.id   (E = estado: ver abajo)
     sdRueda(k, x, y, z, E)   -> distancia de la rueda k (0 DI, 1 DD, 2 TI, 3 TD) en coordenadas del coche
     material(id, x, y, z, n, E) -> { alb, spec, rough, coat, emit, vidrio }
   Estado E (todo opcional):
     giro[4] (rad, ángulo de rodadura de cada rueda), w[4] (rad/s, para el desenfoque radial), dir (rad, dirección de las delanteras),
     comp[4] (m, compresión de cada suspensión: + sube la rueda), reventon 0..1 (rueda delantera derecha: 1 = llanta casi en el suelo),
     freno 0..1, intermit: { izq, der } 0/1 (ya con el parpadeo aplicado), cruce 0/1, abolla 0..1 (techo y lateral), cristalesRotos 0..1,
     color [r,g,b], tiras (ángulo de las tiras sueltas del neumático reventado). */
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, hyp = Math.hypot;
const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const fract = x => x - Math.floor(x);
function box3(dx, dy, dz) { const mx = dx > 0 ? dx : 0, my = dy > 0 ? dy : 0, mz = dz > 0 ? dz : 0; return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(dx, dy, dz), 0); }
const rbox = (x, y, z, bx, by, bz, r) => box3(Math.abs(x) - bx + r, Math.abs(y) - by + r, Math.abs(z) - bz + r) - r;
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);

const DIM = { L: 4.30, W: 1.80, H: 1.45, ejeD: 1.33, ejeT: -1.31, via: 0.775, R: 0.315, anchoN: 0.205, rLlanta: 0.215 };
const RUEDAS = [[-DIM.via, DIM.ejeD], [DIM.via, DIM.ejeD], [-DIM.via, DIM.ejeT], [DIM.via, DIM.ejeT]];
const C = { id: 0 };
// ------------------------------------------------------------------------------- carrocería
// perfil lateral: capó que cae de 0,98 a 0,74 m, parabrisas de (z 1,15, y 0,98) a (z 0,18, y 1,43), techo hasta z -1,55 y portón inclinado hasta (z -2,0, y 1,0)
const PARAB = (y) => 1.15 - 2.15 * (y - 0.98);
const PORTON = (y) => -2.04 + 1.25 * (y - 1.0);
const ANCHO_V = (y) => 0.86 - 0.19 * ss(0.95, 1.45, y);   // semiancho del invernadero (las lunas se inclinan hacia dentro)
function perfilTecho(z) { return 1.445 - 0.075 * ss(-0.45, -1.62, z); }
const capoY = (z) => 0.985 - 0.25 * ss(1.15, 2.2, z) - 0.04 * ss(1.9, 2.2, z);
function sdCarroceria(x, y, z, E) {
  E = E || {}; const ax = Math.abs(x), ab = E.abolla || 0;
  // cuerpo: caja muy redondeada que se estrecha hacia morro y cola, con costados que caen hacia dentro por arriba y por abajo
  const anchoZ = 0.9 - 0.085 * ss(1.3, 2.2, z) - 0.055 * ss(-1.55, -2.18, z) - 0.03 * ss(0.78, 1.0, y) - 0.035 * ss(0.45, 0.22, y), xe = x * 0.9 / anchoZ;
  let d = rbox(xe, y - 0.6, z, 0.9, 0.39, 2.17, 0.26) * 0.95;
  d = smax(d, (y - capoY(z)) * 0.95, 0.09);                                                            // capó y frontal
  d = smax(d, (y - 1.02 - 0.05 * ss(-1.7, -2.1, z)), 0.04);                                             // cintura
  // invernadero redondeado
  const techo = perfilTecho(z) - ab * 0.24 * ss(-0.9, 0.3, z) * ss(-2.0, -0.6, z) - 0.05 * (x / 0.7) * (x / 0.7);
  const lat = (ax - ANCHO_V(y)) * 0.98, pt = y - techo, pp = (z - PARAB(y)) / 2.37, pb = (PORTON(y) - z) / 1.45;
  let dh = smax(smax(smax(lat, pt, 0.12), pp, 0.07), pb, 0.06); dh = Math.max(dh, 0.9 - y);
  d = smin(d, dh, 0.07);
  // alerón sobre el portón
  const al = rbox(x, y - 1.36, z + 1.6, 0.6, 0.02, 0.1, 0.02); d = smin(d, al, 0.02);
  // pasos de rueda y aletas
  for (const [wx, wz] of RUEDAS) { const rr = hyp(y - DIM.R - 0.02, z - wz); d = smax(d, -Math.max(rr - (DIM.R + 0.065), -(ax - (DIM.W / 2 - 0.27))), 0.035);
    const aleta = Math.max(Math.abs(rr - (DIM.R + 0.09)) - 0.022, ax - 0.9, 0.66 - ax, -(y - 0.2)); d = smin(d, aleta, 0.035); }
  // parachoques delantero: toma de aire inferior hundida
  d = smax(d, -rbox(x, y - 0.3, z - 2.2, 0.58, 0.07, 0.06, 0.03), 0.02);
  if (ab > 0) d += ab * 0.06 * Math.exp(-((y - 1.15) ** 2) / 0.04) * ss(0.55, 0.85, ax);                    // abolladura lateral (vuelco)
  C.id = 0;
  // retrovisores (carcasa redondeada sobre un brazo)
  const dm = hyp((ax - 1.0) / 0.1, (y - 1.03) / 0.065, (z - 0.92) / 0.12) * 0.065 - 0.065, brazo = rbox(ax - 0.92, y - 1.0, z - 0.95, 0.07, 0.02, 0.03, 0.01);
  const dmm = Math.min(dm, brazo); if (dmm < d) { d = dmm; C.id = 5; }
  return d;
}
// ------------------------------------------------------------------------------- ruedas
/* Rueda k en coordenadas del coche. Neumático con dibujo, llanta de 5 radios; la reventada se aplasta (flanco abierto, tiras sueltas). */
function ruedaLocal(k, x, y, z, E) {   // -> [radial-plano u (hacia delante), v (arriba), w (eje, hacia fuera), centro y]
  const [wx, wz] = RUEDAS[k], comp = E && E.comp ? E.comp[k] : 0, rev = k === 1 ? (E && E.reventon || 0) : 0;
  const cy = DIM.R - 0.075 * rev + comp, s = wx > 0 ? 1 : -1;
  let px = x - wx, pz = z - wz, py = y - cy;
  const dirv = k < 2 && E ? (E.dirs && E.dirs[k] != null ? E.dirs[k] : (E.dir || 0)) : 0;   /* E.dirs: dirección de cada rueda (p. ej. una rota y torcida) */ if (dirv) { const c = Math.cos(dirv), sn = Math.sin(dirv), nx = px * c - pz * sn, nz = px * sn + pz * c; px = nx; pz = nz; }
  return { u: pz, v: py, w: px * s, rev, cy };
}
function sdRueda(k, x, y, z, E) {
  const R = ruedaLocal(k, x, y, z, E), r = hyp(R.u, R.v), hw = DIM.anchoN / 2;
  const rad = DIM.R - 0.075 * R.rev * cl(1 - (R.v + DIM.R) / (2 * DIM.R) * 0.0) * ss(0.2, -0.9, R.v / DIM.R);   // reventada: se aplasta por abajo
  const bulto = R.rev * 0.035 * ss(-0.3, -1, R.v / DIM.R), hwb = hw + bulto, rr = 0.065, ond = R.rev * 0.012 * Math.sin(Math.atan2(R.v, R.u) * 7 + (E && E.giro ? E.giro[k] * 1.0 : 0)) * ss(DIM.rLlanta + 0.02, DIM.R, r);                       // perfil del neumático: rectángulo de esquinas muy redondeadas
  const qx = r - rad - ond + rr, qy = Math.abs(R.w) - hwb + rr; let d = Math.min(Math.max(qx, qy), 0) + hyp(Math.max(qx, 0), Math.max(qy, 0)) - rr;
  const cil = Math.max(r - DIM.rLlanta, (hw - 0.035) - Math.abs(R.w)); d = Math.max(d, -cil);                                  // la llanta queda hundida 3,5 cm
  // tiras de banda de rodadura sueltas que golpean el paso de rueda
  if (R.rev > 0.3 && E && E.tiras != null) { const a = Math.atan2(R.v, R.u) - (E.tiras || 0); for (const off of [0, 2.4]) { const aa = Math.atan2(Math.sin(a - off), Math.cos(a - off)); if (Math.abs(aa) < 0.35) {
    const dt = Math.max(Math.abs(r - rad - 0.05 - 0.08 * Math.max(0, aa + 0.35)), Math.abs(R.w) - hw * 0.8) - 0.012; d = Math.min(d, dt); } } }
  return d;
}
function zonaRueda(k, x, y, z, E) {   // 'neumatico' | 'llanta' | 'radio' | 'buje' | 'flanco' (para el material)
  const R = ruedaLocal(k, x, y, z, E), r = hyp(R.u, R.v), rl = DIM.rLlanta;
  if (r > rl + 0.005 || R.w < DIM.anchoN / 2 - 0.035) return { z: 'neumatico', R, r };
  return { z: 'llanta', R, r };
}
// ------------------------------------------------------------------------------- materiales
const ROJO = [0.62, 0.025, 0.02];
function material(id, x, y, z, n, E) {
  E = E || {}; const col = E.color || ROJO, ax = Math.abs(x);
  if (id === 5) return { alb: col, spec: 1.2, rough: 160, coat: 0.85 };
  if (id === 0) {
    const techo = perfilTecho(z);
    for (const [wx, wz] of RUEDAS) if (hyp(y - DIM.R - 0.02, z - wz) < DIM.R + 0.072 && ax < 0.87 && y > 0.05) return { alb: [0.025, 0.025, 0.027], spec: 0.2, rough: 15, coat: 0 };   // paso de rueda (plástico negro)
    // lunas: laterales, parabrisas, luneta (vidrio oscuro que refleja el cielo; roto = gris lechoso agrietado)
    const lateral = Math.abs(n[0]) > 0.45 && y > 1.03 && y < techo - 0.07 && z > PORTON(y) + 0.22 && z < PARAB(y) - 0.07;
    const frente = n[2] > 0.3 && n[1] > 0.2 && y > 1.0 && y < techo - 0.04 && ax < ANCHO_V(y) - 0.06;
    const trasera = n[2] < -0.3 && y > 1.06 && y < 1.32 && ax < ANCHO_V(y) - 0.1;
    const pilarB = lateral && Math.abs(z + 0.3) < 0.05, pilarC = lateral && z < -1.25 && z > -1.38;
    if ((lateral || frente || trasera) && !pilarB && !pilarC) { const roto = (E.cristalesRotos || 0) * (lateral ? 1 : 0.35);
      if (roto > 0.5) { const g = fract(Math.sin(Math.floor(z * 18) * 91.7 + Math.floor(y * 14) * 37.3) * 4375.5); return { alb: [0.25 + 0.2 * g, 0.27 + 0.2 * g, 0.28 + 0.2 * g], spec: 0.6, rough: 30, coat: 0.2 }; }
      return { alb: [0.01, 0.012, 0.015], spec: 2.2, rough: 600, coat: 1.0, vidrio: true }; }
    if (pilarB || pilarC || (Math.abs(n[0]) > 0.45 && y > 1.03 && y < techo - 0.04 && z > PORTON(y) + 0.1 && z < PARAB(y) - 0.02 && (z > PARAB(y) - 0.07 || z < PORTON(y) + 0.22 || y > techo - 0.07 || y < 1.03)))
      return { alb: [0.015, 0.015, 0.017], spec: 1.2, rough: 120, coat: 0.6 };                                                                           // marcos negros de las ventanas
    // faros: grupo óptico rasgado que sube hacia fuera y dobla la esquina, con proyector, reflector cromado y tira LED diurna
    if (z > 1.72 && ax > 0.4 && ax < 0.88) { const u = (ax - 0.4) / 0.48, yl = 0.665 + 0.07 * u, yu = 0.775 + 0.07 * u - 0.02 * u * u;
      if (y > yl && y < yu && (n[2] > 0.2 || z > 1.92)) { const led = y < yl + 0.018 && u > 0.08 && u < 0.92, proy = hyp(ax - 0.56, y - (yl + yu) / 2 - 0.005) < 0.034, inter = u > 0.84;
        if (led) return { alb: [0.9, 0.9, 0.9], spec: 2, rough: 300, coat: 1, emit: [2.6, 2.6, 2.5] };
        if (inter) { const on = (x < 0 ? E.intermit && E.intermit.izq : E.intermit && E.intermit.der); return { alb: [0.55, 0.32, 0.05], spec: 2.4, rough: 500, coat: 1, emit: on ? [5, 2.1, 0.15] : [0.03, 0.012, 0] }; }
        if (proy) return { alb: [0.35, 0.38, 0.42], spec: 3, rough: 800, coat: 1, emit: E.cruce ? [3, 2.95, 2.8] : [0.25, 0.25, 0.24] };
        return { alb: [0.32, 0.34, 0.36], spec: 2.8, rough: 700, coat: 1 }; } }
    // pilotos traseros: rasgados, doblan la esquina; fondo rojo oscuro con LED en forma de C; zona ámbar (intermitente) por dentro
    if (z < -1.78 && ax > 0.34 && ax < 0.9 && y > 0.69 + 0.04 * (ax - 0.34) / 0.56 && y < 0.93 && (n[2] < -0.15 || ax > 0.78)) {
      const u = (ax - 0.34) / 0.56, ambar = u < 0.16 && y < 0.8, borde = (y < 0.715 + 0.04 * u || y > 0.905 || u > 0.94) || (Math.abs(u - 0.62) < 0.035 && y > 0.75),  f = E.freno || 0;
      if (ambar) { const on = (x < 0 ? E.intermit && E.intermit.izq : E.intermit && E.intermit.der); return { alb: [0.16, 0.06, 0.02], spec: 2.6, rough: 600, coat: 1, emit: on ? [5, 2.1, 0.15] : [0.02, 0.006, 0] }; }
      return { alb: [0.1, 0.002, 0.004], spec: 2.8, rough: 700, coat: 1, emit: borde ? [mix(0.9, 6, f), mix(0.02, 0.3, f), 0.02] : [mix(0.05, 3.4, f), 0.01, 0.01] }; }
    if (z < -1.5 && y > 1.33 && y < 1.385 && ax < 0.22 && n[2] < -0.2) return { alb: [0.2, 0.01, 0.01], spec: 2, rough: 300, coat: 1, emit: [mix(0.03, 4.0, E.freno || 0), 0.03, 0.02] };   // tercera luz de freno (alerón)
    if (z < -2.0 && y > 0.5 && y < 0.64 && ax < 0.26) return { alb: [0.8, 0.8, 0.76], spec: 0.5, rough: 40, coat: 0.3 };                                   // matrícula en blanco (sin texto)
    if (z > 1.95 && y > 0.44 && y < 0.66 && ax < 0.42 + 0.1 * (y - 0.44)) { const hx = fract(x * 22 + (Math.floor(y * 26) % 2) * 0.5), hy = fract(y * 26); return { alb: (hx < 0.2 || hy < 0.25) ? [0.09, 0.09, 0.1] : [0.012, 0.012, 0.014], spec: 0.8, rough: 60, coat: 0.3 }; }   // rejilla de panal
    if (y < 0.4 || (z > 2.08 && y < 0.42)) return { alb: [0.035, 0.035, 0.04], spec: 0.35, rough: 25, coat: 0.15 };                                       // bajos y parachoques negros
    // juntas de puertas, maneta y tapa del depósito
    if (ax > 0.8 && y > 0.4 && y < 1.02 && (Math.abs(z - 1.05) < 0.007 || Math.abs(z + 0.28) < 0.007 || (Math.abs(z + 1.33) < 0.007 && y > 0.55))) return { alb: col.map(v => v * 0.2), spec: 0.5, rough: 40, coat: 0.3 };
    if (ax > 0.8 && Math.abs(y - 0.9) < 0.016 && (Math.abs(z - 0.25) < 0.08 || Math.abs(z + 0.95) < 0.08)) return { alb: col.map(v => v * 0.55), spec: 1.6, rough: 220, coat: 0.9 };
    return { alb: col, spec: 1.3, rough: 180, coat: 0.9 };
  }
  return { alb: [0.5, 0.5, 0.5], spec: 0.2, rough: 20, coat: 0 };
}
/* Material de la rueda k (con desenfoque radial a alta velocidad: el dibujo de radios y del neumático se promedia por el ángulo barrido en 1/60 s). */
function materialRueda(k, x, y, z, E) {
  const Z = zonaRueda(k, x, y, z, E), R = Z.R, giro = E && E.giro ? E.giro[k] : 0, w = E && E.w ? Math.abs(E.w[k]) : 0, barrido = Math.min(Math.PI, w / 120);
  let a = Math.atan2(R.v, R.u) + giro;
  // media exacta de un patrón periódico (franja de ancho «duty» por periodo) sobre el ángulo barrido durante la exposición (1/120 s)
  const media = (per, duty, cen) => { const F = (x) => { const u = x / per - cen + duty / 2; return Math.floor(u) * duty + Math.min(fract(u), duty); };
    if (barrido < 1e-3) { const f = fract(a / per - cen + duty / 2); return f < duty ? 1 : 0; } return (F(a + barrido / 2) - F(a - barrido / 2)) / (barrido / per); };
  if (Z.z === 'llanta') { const r = Z.r; if (r < 0.055) return { alb: [0.5, 0.52, 0.55], spec: 2, rough: 200, coat: 0.6 };                              // buje
    if (r > DIM.rLlanta - 0.025) return { alb: [0.62, 0.64, 0.67], spec: 2.2, rough: 250, coat: 0.7 };                                                       // aro
    const m = media(2 * Math.PI / 5, 0.3 * Math.max(0.35, 1 - (r - 0.06) / 0.3), 0); return { alb: [mix(0.03, 0.64, m), mix(0.03, 0.66, m), mix(0.035, 0.69, m)], spec: mix(0.3, 2.0, m), rough: mix(20, 220, m), coat: 0.5 * m }; }
  // neumático: goma negra con dibujo (surcos) y flanco con relieve; reventado: flanco abierto con la carcasa a la vista
  const m = media(2 * Math.PI / 64, 0.22, 0), flanco = Math.abs(R.w) > DIM.anchoN / 2 - 0.03;
  let alb = [0.035, 0.035, 0.038]; if (!flanco) alb = alb.map(v => v * (1 - 0.55 * m));
  if (R.rev > 0.3 && flanco && Math.atan2(R.v, R.u) < -0.4 && Math.atan2(R.v, R.u) > -2.6) alb = [0.11, 0.095, 0.08];   // carcasa a la vista
  return { alb, spec: 0.35, rough: 28, coat: 0 };
}
// caja envolvente del coche (local, con margen) para acotar la marcha de rayos
const CAJA = [-1.15, -0.05, -2.4, 1.15, 1.55, 2.4];
module.exports = { DIM, RUEDAS, C, sdCarroceria, sdRueda, ruedaLocal, material, materialRueda, CAJA, perfilTecho };
