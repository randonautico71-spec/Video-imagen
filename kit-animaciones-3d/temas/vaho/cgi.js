'use strict';
/* VAHO · CGI REALISTA: mañana de invierno con lluvia en una avenida (SDF / ray marching por CPU), con el acabado del tema TRÁFICO
   (barniz que refleja el entorno, luces con halo, oclusión ambiental, asfalto con grano, aquí MOJADO con reflejos de verdad).
   Unidades: METROS. Ejes del mundo: X, Y arriba, Z a lo largo de la avenida (mundo «zurdo», como reventon).
   Avenida: calzada |x| < 6 (dos carriles, + carril de aparcamiento junto a cada acera), aceras de 6 a 9,5 m, fachadas desde 9,5 m con
   escaparates y ventanas encendidas al azar, farolas cada 22 m con la luz encendida (aún no es de día), cielo gris de lluvia.
   El coche protagonista ('abierto') es coche.js con el habitáculo vacío: cabina.js dentro y lunas de cristal que dejan pasar la luz,
   con vaho por dentro (vidrio.js) y gotas de lluvia por fuera (el limpiaparabrisas las barre). Cortes de maqueta: E.corteLado (quita
   el costado izquierdo: puertas y ventanillas) y E.corteFrente (quita la mitad izquierda del morro y del salpicadero: módulo del clima).
   API: trazar(P, w, h, filas, t) -> {col, depth} · post(P, w, h, col, depth, t) -> Uint8 RGB · camara(P, w, h)
   P = { pos, mira, fov, arriba, coches: [{ x, z, yaw, tipo: 'abierto'|'turismo', E, S, color }], V (vaho), lluvia 0..1, particulas,
         relleno (luz de maqueta para los cortes), t } */
const R = require('../reventon/cgi.js'), CO = require('../reventon/coche.js'), CB = require('./cabina.js'), VD = require('./vidrio.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a)), nrm = a => mul(a, 1 / (len(a) || 1));
const h2 = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453), h1 = x => fract(Math.sin(x * 91.3 + 7.1) * 43758.5453);
function n2(x, y) { const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  return mix(mix(h2(ix, iy), h2(ix + 1, iy), fx), mix(h2(ix, iy + 1), h2(ix + 1, iy + 1), fx), fy); }
const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * n2(x, y); n += a; a *= 0.5; x *= 2.03; y *= 2.03; } return s / n; };
function box3(dx, dy, dz) { const mx = dx > 0 ? dx : 0, my = dy > 0 ? dy : 0, mz = dz > 0 ? dz : 0; return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(dx, dy, dz), 0); }
const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ============================================================================ luz de mañana de lluvia
const CIELOAMB = [0.3, 0.36, 0.46], NIEBLA = [0.25, 0.28, 0.34];
function cielo(d) { const y = Math.max(d[1], -0.05), k = Math.pow(cl(y), 0.6), n = fbm(d[0] / (y + 0.15) * 2 + 3, d[2] / (y + 0.15) * 2, 4);
  const c = [mix(0.36, 0.17, k), mix(0.38, 0.2, k), mix(0.42, 0.25, k)], f = 0.82 + 0.3 * n; return [c[0] * f + 0.03 * (1 - k), c[1] * f + 0.012 * (1 - k), c[2] * f]; }
// ============================================================================ avenida
const CALZ = 6, ACERA = 9.5;
const OBJ = [];
for (const s of [-1, 1]) OBJ.push({ m: 'acera', s, caja: s > 0 ? [CALZ - 0.05, -0.05, -400, ACERA + 0.1, 0.16, 400] : [-ACERA - 0.1, -0.05, -400, -CALZ + 0.05, 0.16, 400], f: (x, y, z) => Math.max(CALZ - s * x, y - 0.15, -y - 0.05) });
const FACH = [[0.7, 0.62, 0.52], [0.55, 0.42, 0.33], [0.78, 0.76, 0.72], [0.5, 0.36, 0.28], [0.6, 0.62, 0.64], [0.72, 0.62, 0.45]];
function edificio(s, z0, z1, k) { const pl = 5 + Math.floor(h1(k * 3.7) * 3), H = 4.4 + 3.1 * (pl - 1), col = FACH[Math.floor(h1(k * 5.3) * FACH.length)], x0 = s * ACERA, cz = (z0 + z1) / 2, hz = (z1 - z0) / 2;
  return { m: 'edif', s, col, H, k, pl, caja: s > 0 ? [ACERA - 0.4, -0.05, z0, ACERA + 14, H + 0.6, z1] : [-ACERA - 14, -0.05, z0, -ACERA + 0.4, H + 0.6, z1],
    f: (x, y, z) => { const u = s * x - ACERA; let d = box3(Math.abs(u - 7) - 7, Math.abs(y - H / 2) - H / 2, Math.abs(z - cz) - hz);
      // cornisa y balcones corridos cada planta
      const fl = (y - 4.4) / 3.1, j = Math.round(fl); if (j >= 0 && j < pl - 1 && u > -0.4 && u < 0.2 && h1(k + 2) > 0.35) d = Math.min(d, box3(Math.abs(u + 0.18) - 0.2, Math.abs(y - 4.4 - j * 3.1) - 0.05, Math.abs(z - cz) - hz + 0.4));
      d = Math.min(d, box3(Math.abs(u + 0.12) - 0.14, Math.abs(y - H) - 0.12, Math.abs(z - cz) - hz));
      return d; } }; }
{ let k = 0; for (const s of [-1, 1]) { let z = -90; while (z < 220) { const L = 12 + Math.floor(h1(k * 2.9) * 3) * 4; OBJ.push(edificio(s, z, z + L - 0.05, k++)); z += L; } } }
const FAROLAS = []; for (const s of [-1, 1]) for (let z = -88 + (s > 0 ? 0 : 11); z < 220; z += 22) FAROLAS.push({ x: s * 7.0, z, s, cab: [s * 5.6, 7.6, z] });
for (const F of FAROLAS) OBJ.push({ m: 'farola', F, caja: [Math.min(F.x, F.cab[0]) - 0.4, -0.05, F.z - 0.4, Math.max(F.x, F.cab[0]) + 0.4, 8.2, F.z + 0.4],
  f: (x, y, z) => { const pz = z - F.z, poste = Math.max(Math.hypot(x - F.x, pz) - 0.09 + 0.03 * (y / 8), y - 7.85, -y), brazo = Math.max(Math.hypot(y - 7.85 + 0.25 * sm(F.x, F.cab[0], x) * 0, pz) - 0.05, F.s * (F.cab[0] - x) - 0.0, F.s * (x - F.x));
    const cab = box3(Math.abs(x - F.cab[0]) - 0.45, Math.abs(y - 7.72) - 0.07, Math.abs(pz) - 0.16) - 0.03; return Math.min(poste, brazo, cab); } });
const LUCES = FAROLAS.map(F => ({ p: [F.cab[0], 7.55, F.z], c: [5.5, 4.1, 2.6] }));

/* Asfalto mojado (fx, fz: huella del píxel en metros). Charcos lisos que reflejan como un espejo. */
function suelo(x, z, fx, fz, t) {
  const ax = Math.abs(x), g = fbm(x * 0.8, z * 0.8, 3), v = 0.82 + 0.3 * g; let alb = [0.06 * v, 0.06 * v, 0.065 * v];
  const charco = sm(0.56, 0.64, fbm(x * 0.18 + 11, z * 0.18 - 4, 4)) * (ax < CALZ - 0.3 ? 1 : 0);
  let lin = 0; const L = (d, w) => sm(w * 0.5 + fx * 0.5, w * 0.5 - fx * 0.5, Math.abs(d)) * Math.min(1, w / Math.max(w, fx));
  if (fract(z / 9) < 0.5) lin = Math.max(lin, L(x, 0.12));                                    // eje discontinuo
  lin = Math.max(lin, L(ax - 3.9, 0.12) * (fract(z / 5.5) < 0.82 ? 1 : 0));                   // borde del carril de aparcamiento
  if (lin > 0) alb = alb.map(c => mix(c, 0.42, lin * 0.85));
  if (ax > CALZ - 0.4) alb = alb.map(c => c * 0.8);                                            // rigola
  return { alb, moj: mix(0.55, 0.97, charco), rough: mix(0.035, 0.004, charco), charco };
}
// ondas de las gotas en los charcos: anillos que se abren (perturban la normal del reflejo)
function ondas(x, z, t) { let nx = 0, nz = 0; const c = 0.55;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = Math.floor(x / c) + i, cz = Math.floor(z / c) + j, ph = h2(cx, cz), tt = fract(t * 1.3 + ph), px = (cx + h2(cx + 4, cz)) * c, pz = (cz + h2(cx, cz + 7)) * c;
    const dx = x - px, dz = z - pz, r = Math.hypot(dx, dz), rr = tt * 0.22, a = (1 - tt) * Math.exp(-Math.pow((r - rr) / 0.012, 2)); if (r > 1e-4) { nx += dx / r * a; nz += dz / r * a; } }
  return [nx * 0.35, nz * 0.35]; }

// ============================================================================ el coche abierto (carrocería vacía + cabina)
const PARAB = (y) => 1.15 - 2.15 * (y - 0.98), PORTON = (y) => -2.04 + 1.25 * (y - 1.0), ANCHO_V = (y) => 0.86 - 0.19 * ss(0.95, 1.45, y), TECHO = CO.perfilTecho;
function cavidad(x, y, z) { const w = mix(0.775, ANCHO_V(y) - 0.04, sm(0.95, 1.06, y));
  return Math.max(Math.abs(x) - w, y - (TECHO(z) - 0.045), CB.PISO - 0.03 - y, Math.max((z - PARAB(y)) / 2.37 + 0.032, z - 1.12), Math.max((PORTON(y) - z) / 1.45 + 0.035, -1.95 - z)); }
function cristal(l) { const [x, y, z] = l, ax = Math.abs(x), te = TECHO(z);
  if (y > 1.0 && y < te - 0.045 && z > PARAB(y) - 0.12 && ax < ANCHO_V(y) - 0.07) return { zona: 'parab', u: x / (ANCHO_V(y) - 0.07), v: (y - 1.0) / 0.39 };
  if (y > 1.06 && y < 1.32 && z < PORTON(y) + 0.12 && ax < ANCHO_V(y) - 0.1) return { zona: 'luneta', u: x / 0.6, v: (y - 1.06) / 0.26 };
  if (ax > ANCHO_V(y) - 0.085 && y > 1.03 && y < te - 0.07 && z > PORTON(y) + 0.22 && z < PARAB(y) - 0.07 && !(Math.abs(z + 0.3) < 0.05) && !(z < -1.25 && z > -1.38))
    return { zona: 'lat', u: (z + 0.3) / 1.2, v: (y - 1.03) / (te - 0.07 - 1.03) };
  return null; }
// limpiaparabrisas: dos escobillas que giran desde abajo (E.limpia 0..1 = ángulo 0..~85°)
const NPB = nrm([0, 2.15, 1]), SUBE = nrm([0, 1, -2.15]);
function sdLimpia(x, y, z, a) { let d = 9; for (const px of [-0.6, 0.05]) { const piv = [px, 0.985, PARAB(0.985) + 0.03], ang = a * 1.45 + 0.05, dir = add(mul([1, 0, 0], Math.cos(ang)), mul(SUBE, Math.sin(ang))), L = px < 0 ? 0.56 : 0.5;
  const v = sub([x, y, z], add(piv, mul(NPB, 0.012))), h = cl(dot(v, dir) / L), r = sub(v, mul(dir, h * L)); d = Math.min(d, len(r) - 0.008, len(sub(v, mul(NPB, 0))) - 0.022); } return d; }
let PARTE = 0, SUBID = 0;
function sdCoche(c, x, y, z) {
  const E = c.E || {}; PARTE = 0; let d;
  if (c.tipo === 'abierto') { const cav = cavidad(x, y, z);
    // dentro del hueco del habitáculo (lejos de la chapa) la distancia es la del hueco: no hace falta la carrocería
    const d0 = cav < -0.03 && E.corteFrente == null ? -1 : CO.sdCarroceria(x, y, z, E); SUBID = CO.C.id; d = Math.max(d0, -cav);
    if (E.corteFrente != null && z > 0.32) d = Math.max(d, -(d0 + 0.025));                 // maqueta: el morro es una cáscara (vano motor vacío)
    if (E.corteLado != null) d = Math.max(d, E.corteLado - x);
    if (E.corteFrente != null && z > 0.32) d = Math.max(d, E.corteFrente - x);
    const dc = CB.sdCabina(x, y, z, c.S); if (dc < d) { d = dc; PARTE = 10; SUBID = CB.K.id; } else CO.C.id = SUBID;
    if (E.limpia != null) { const dl = sdLimpia(x, y, z, E.limpia); if (dl < d) { d = dl; PARTE = 11; } }
    if (E.corteFrente != null && z > 1.2) { const mo = Math.min(box3(Math.abs(x - 0.47) - 0.2, Math.abs(y - 0.58) - 0.2, Math.abs(z - 1.62) - 0.26) - 0.04, box3(Math.abs(x - 0.47) - 0.15, Math.abs(y - 0.83) - 0.06, Math.abs(z - 1.62) - 0.2) - 0.02); if (mo < d) { d = mo; PARTE = 12; } } }
  else { d = CO.sdCarroceria(x, y, z, E); SUBID = CO.C.id; }
  for (let k = 0; k < 4; k++) { const [wx, wz] = CO.RUEDAS[k]; if (E.corteFrente != null && wx < 0 && wz > 0) continue; if (Math.max(Math.abs(x - wx) - 0.25, Math.abs(z - wz) - 0.45, y - 0.75) > d) continue;
    const dr = CO.sdRueda(k, x, y, z, E); if (dr < d) { d = dr; PARTE = k + 1; } }
  return d; }
const CAJA = [-1.15, -0.05, -2.4, 1.15, 1.55, 2.4];
function rayCaja(o, d, b) { let t0 = 0, t1 = 1e9; for (let k = 0; k < 3; k++) { const inv = 1 / (Math.abs(d[k]) > 1e-12 ? d[k] : 1e-12); let ta = (b[k] - o[k]) * inv, tb = (b[k + 3] - o[k]) * inv; if (ta > tb) { const q = ta; ta = tb; tb = q; } t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return null; } return [t0, t1]; }
function marchar(f, o, d, t0, t1, eps, n = 160) { let t = t0; for (let i = 0; i < n && t < t1; i++) { const s = f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (s < eps) return t; t += Math.max(s * 0.9, eps * 0.5); } return -1; }
function normalDe(f, q, e) { const a = f(q[0] + e, q[1], q[2]) - f(q[0] - e, q[1], q[2]), b = f(q[0], q[1] + e, q[2]) - f(q[0], q[1] - e, q[2]), c = f(q[0], q[1], q[2] + e) - f(q[0], q[1], q[2] - e); return nrm([a, b, c]); }
function prepararCoches(P) { for (const c of P.coches) if (!c.M) { c.M = R.marcoCoche(c); const ctr = R.aMundo(c.M, [0, 0.7, 0]); c.bs = [ctr[0], ctr[1], ctr[2], 2.7];
  if (c.S && !c.S.geo) c.S.geo = (c.S.ocupantes || []).map(o => Object.assign(CB.geomOcupante(o, c.S.t || 0), { o })); } }
function aoSuelo(P, q) { let k = 1; for (const c of P.coches) { const dx = q[0] - c.x, dz = q[2] - c.z; if (dx * dx + dz * dz > 30) continue; const l = R.aLocal(c.M, [q[0], 0, q[2]]);
  const d = box3(Math.abs(l[0]) - 0.82, 0, Math.abs(l[2]) - 2.0); k *= 1 - 0.8 * sm(0.7, -0.15, d); } return k; }

// ============================================================================ sombreado
function luces(P, q, n, alb, ao) { const c = [0, 0, 0];
  for (const L of LUCES) { const v = sub(L.p, q), d2 = dot(v, v); if (d2 > 1600) continue; const dd = Math.sqrt(d2), ndl = Math.max(dot(n, mul(v, 1 / dd)), 0) * (0.06 + 0.94 * Math.pow(cl(-v[1] / dd * 1.3), 2)); if (ndl <= 0) continue;
    const k = ndl * 9 / (d2 + 1.5) * (0.6 + 0.4 * ao); for (let i = 0; i < 3; i++) c[i] += alb[i] * L.c[i] * k; }
  for (const L of P.lucesExtra || []) { const v = sub(L.p, q), d2 = dot(v, v), dd = Math.sqrt(d2), ndl = Math.max(dot(n, mul(v, 1 / dd)), 0); if (ndl <= 0) continue; const k = ndl * L.i / (d2 + (L.r || 0.05)) * (0.4 + 0.6 * ao); for (let i = 0; i < 3; i++) c[i] += alb[i] * L.c[i] * k; }
  return c; }
function luz(P, q, n, d, m, ao, dentro) {
  const sky = dentro ? 0.28 + 0.22 * n[1] : 0.5 + 0.5 * n[1], amb = dentro ? CIELOAMB.map(v => v * 0.6) : CIELOAMB;
  const col = [0, 0, 0]; for (let k = 0; k < 3; k++) col[k] = m.alb[k] * (amb[k] * sky * ao * 1.25 + [0.06, 0.06, 0.06][k] * (0.5 - 0.5 * n[1]) * ao);
  const lz = luces(P, q, n, m.alb, ao); for (let k = 0; k < 3; k++) col[k] += lz[k];
  if (P.relleno) { const R0 = P.relleno, ndl = Math.max(dot(n, R0.d), 0); for (let k = 0; k < 3; k++) col[k] += m.alb[k] * R0.c[k] * ndl * ao; }
  // brillo del cielo nublado (reflejo difuso) y barniz que refleja el entorno
  const rd = dot(d, n), r = sub(d, mul(n, 2 * rd)), fres = Math.pow(1 - Math.max(0, -rd), 5), kr = (m.coat || 0) * (0.04 + 0.9 * fres);
  if (kr > 0.005) { const env = dentro ? [0.1, 0.1, 0.11] : entorno(r); for (let k = 0; k < 3; k++) col[k] = col[k] * (1 - kr * 0.6) + env[k] * kr * ao; }
  if (m.spec && !dentro) { const s = Math.pow(Math.max(0, r[1]), 3) * m.spec * 0.04 * ao; for (let k = 0; k < 3; k++) col[k] += s * CIELOAMB[k]; }
  if (m.emit) for (let k = 0; k < 3; k++) col[k] += m.emit[k];
  return col; }
function entorno(r) { if (r[1] >= 0) { const az = Math.abs(r[0]) > 0.5 ? 1 : 0; const c = cielo(r); if (az && r[1] < 0.35) { const w = (fract(r[2] * 9) < 0.5 && fract(r[1] * 22) < 0.5) ? 0.6 : 0.3; return c.map(v => v * w); } return c; }
  const k = cl(-r[1] * 3); return [mix(0.1, 0.04, k), mix(0.1, 0.04, k), mix(0.11, 0.045, k)]; }
function sombrearCoche(P, c, q, d, nivel, pix) {
  const M = c.M, l = R.aLocal(M, q), E = c.E || {}, f = (x, y, z) => sdCoche(c, x, y, z); f(l[0], l[1], l[2]); const parte = PARTE, id = SUBID;
  const nl = normalDe(f, l, 0.0015), n = nrm(R.dirMundo(M, nl)), dl = R.dirLocal(M, d);
  // ¿cristal? -> atraviesa la luna y sigue el rayo
  if (parte === 0 && c.tipo === 'abierto') { const g = cristal(l); if (g && Math.abs(cavidad(l[0], l[1], l[2])) < 0.06 + 0.02) return vidrio(P, c, q, d, n, l, dl, g, nivel, pix); }
  let m, dentro = false;
  if (parte === 0) { const cav = c.tipo === 'abierto' ? cavidad(l[0], l[1], l[2]) : 9;
    if (c.tipo === 'abierto' && E.corteLado != null && Math.abs(l[0] - E.corteLado) < 0.004 || c.tipo === 'abierto' && E.corteFrente != null && l[2] > 0.32 && Math.abs(l[0] - E.corteFrente) < 0.004) m = { alb: [0.3, 0.3, 0.3], spec: 0.1, rough: 10 };
    else if (c.tipo === 'abierto' && Math.abs(cav) < 0.012) { dentro = true; m = l[1] > 1.2 ? { alb: [0.4, 0.39, 0.37], spec: 0.05, rough: 6 } : { alb: [0.07, 0.07, 0.075], spec: 0.4, rough: 30, coat: 0.05 }; }
    else { const g = c.tipo !== 'abierto' ? null : null; m = CO.material(id, l[0], l[1], l[2], nl, Object.assign({}, E, { color: c.color || E.color }));
      if (m.vidrio && c.tipo !== 'abierto') m = Object.assign({}, m, { alb: [0.015, 0.017, 0.02] }); } }
  else if (parte === 10) { dentro = true; m = CB.material(id, l, nl, c.S); }
  else if (parte === 11) m = { alb: [0.02, 0.02, 0.022], spec: 0.6, rough: 50, coat: 0.2 };
  else if (parte === 12) m = { alb: [0.16, 0.165, 0.17], spec: 1.0, rough: 40, coat: 0.15 };
  else m = CO.materialRueda(parte - 1, l[0], l[1], l[2], E);
  let ao = 1; { let o = 0, wgt = 1; for (let i = 1; i <= 5; i++) { const hh = 0.025 * i, dd = f(l[0] + nl[0] * hh, l[1] + nl[1] * hh, l[2] + nl[2] * hh); o += (hh - dd) * wgt; wgt *= 0.6; } ao = cl(1 - 4.5 * o, 0.15, 1); }
  if (!dentro) ao *= mix(0.55, 1, cl(q[1] / 0.45 + 0.3 * n[1]));
  let col = luz(P, q, n, d, m, ao, dentro);
  if (dentro && c.S) { // luz cálida del salpicadero y de las pantallas (ámbar suave), y aire coloreado que la tiñe
    const Ls = R.aMundo(M, [0, 0.98, 0.62]), v = sub(Ls, q), d2 = dot(v, v), ndl = Math.max(dot(n, nrm(v)), 0) * 0.7 + 0.3, k = (c.S.luzSalp == null ? 1 : c.S.luzSalp) * 0.55 / (d2 + 0.25) * ndl * ao;
    for (let i = 0; i < 3; i++) col[i] += m.alb[i] * [1.0, 0.58, 0.24][i] * k; }
  if (m.piel) { for (let i = 0; i < 3; i++) col[i] += m.alb[i] * [0.25, 0.08, 0.05][i] * ao * 0.35; }    // dispersión bajo la piel
  return col; }
/* Luna de cristal: reflejo (Fresnel), transmisión del rayo que sigue, vaho por dentro con gotitas y halo térmico, lluvia por fuera. */
function vidrio(P, c, q, d, n, l, dl, g, nivel, pix) {
  // salir del grosor de la luna (la carrocería es maciza en el vidrio: se avanza hasta volver a distancia positiva)
  let t = 0.004, p = q; const f = (x, y, z) => sdCoche(c, x, y, z), ld = R.dirLocal(c.M, d);
  for (let i = 0; i < 40; i++) { const lp = add(l, mul(ld, t)), s = f(lp[0], lp[1], lp[2]); if (s > 0.002) break; t += Math.max(-s, 0.003); }
  p = add(q, mul(d, t + 0.002));
  const V = P.V || { hum: 0 }, gx = g.zona === 'parab' ? l[0] : l[2], gy = l[1];
  let fog = 0, halo = [0, 0, 0], lente = 0, gota = null;
  if (g.zona !== 'luneta' || true) { const r = VD.vaho(g.zona, g.u, g.v, Object.assign({}, V, g.zona === 'parab' ? {} : { calor: (V.calor || 0) * 0.35, tibio: (V.tibio || 0) * 0.5 }), gx, gy); fog = r.f;
    if (V.halo) { const hk = V.halo; halo = add(mul([0.02, 0.12, 0.42], r.frio * hk * (1 - r.templado)), mul([0.6, 0.22, 0.03], r.templado * hk)); }
    if (fog > 0 && P.gotitas) { const G = VD.gotitas(gx, gy, P.gotitas, cl(r.m * 1.4), 3); if (G.k > 0) { lente = G.k * (P.lenteGotas == null ? 1 : P.lenteGotas); fog = fog * (1 - 0.8 * lente);
      const rr = Math.hypot(G.dx, G.dy); gota = { borde: sm(0.55, 1.0, rr), brillo: Math.exp(-((G.dx + 0.32) ** 2 + (G.dy - 0.38) ** 2) / 0.025), causti: Math.exp(-((G.dx - 0.12) ** 2 + (G.dy + 0.5) ** 2) / 0.05) }; } } }
  // lo que se ve detrás (si el vaho es casi opaco, no hace falta seguir el rayo: se toma el tono medio de la calle)
  const opaco = (1 - 0.97 * fog) * (gota ? 1 + lente : 1) < 0.06, tras = opaco ? [0.12, 0.13, 0.15] : nivel < 3 ? rayoMundo(P, p, d, pix, nivel + 1).c : [0.05, 0.05, 0.06];
  // lluvia por fuera (perlas y regueros), barrida por la escobilla
  let perla = 0; if (P.lluvia && g.zona === 'parab') { const E = c.E || {}, bar = E.barrido != null ? sm(0.2, 0.6, E.barrido(l)) : 0, LF = VD.lluviaFuera(l[0], l[1], P.t || 0, bar); perla = Math.max(LF.gota.k * 0.6, LF.reg * 0.5) * P.lluvia; }
  const rd = dot(d, n), rr = sub(d, mul(n, 2 * rd)), fres = 0.04 + 0.96 * Math.pow(1 - Math.abs(rd), 5), env = entorno(rr);
  const fogLuz = add(mul([0.62, 0.65, 0.7], 0.95), mul([0.35, 0.2, 0.08], 0.5));                 // vaho iluminado por el cielo de fuera y el salpicadero
  const col = [0, 0, 0];
  for (let k = 0; k < 3; k++) { let tk = tras[k] * 0.86 * (1 - 0.97 * fog) * (1 - 0.35 * perla);
    if (gota) tk = mix(tk, tras[k] * (1.15 - 0.85 * gota.borde) + fogLuz[k] * 0.25 * gota.borde, lente);     // la gota es una lente: deja ver y oscurece el borde
    col[k] = tk + fogLuz[k] * fog * 0.85 + env[k] * fres * 0.9 + halo[k] * 0.6 * (gota ? 1 + 0.6 * lente : 1) + perla * 0.08;
    if (gota) col[k] += lente * (gota.brillo * 1.4 + gota.causti * [0.5, 0.45, 0.35][k]); }
  return col; }

// ============================================================================ trazado
function rayoMundo(P, o, d, pix, nivel = 0) {
  let T = 1e9, tipo = 0, quien = null;
  for (const c of P.coches) { const s = c.bs, vx = s[0] - o[0], vy = s[1] - o[1], vz = s[2] - o[2], tp = vx * d[0] + vy * d[1] + vz * d[2], q2 = vx * vx + vy * vy + vz * vz - tp * tp;
    if ((q2 > s[3] * s[3] || tp + s[3] < 0) && dot([vx, vy, vz], [vx, vy, vz]) > s[3] * s[3]) continue;
    const M = c.M, lo = R.aLocal(M, o), ld = R.dirLocal(M, d), b = rayCaja(lo, ld, CAJA); if (!b || b[0] > T) continue;
    const th = marchar((x, y, z) => sdCoche(c, x, y, z), lo, ld, Math.max(b[0], nivel ? 0.0 : 0), Math.min(b[1], T), Math.max(0.0004, tp * pix * 0.4), nivel ? 140 : 260); if (th > 0 && th < T) { T = th; tipo = 2; quien = c; } }
  for (const e of OBJ) { const b = rayCaja(o, d, e.caja); if (!b || b[0] > T) continue; const th = marchar(e.f, o, d, b[0], Math.min(b[1], T), Math.max(0.002, b[0] * pix * 0.6), nivel ? 50 : 90); if (th > 0 && th < T) { T = th; tipo = 3; quien = e; } }
  if (d[1] < -1e-6) { const tg = -o[1] / d[1]; if (tg < T) { T = tg; tipo = 1; } }
  let c, prof = 1e5;
  if (!tipo) c = cielo(d);
  else { const q = add(o, mul(d, T)); prof = T;
    if (tipo === 1) { const ay = Math.max(Math.abs(d[1]), 0.02), fpx = T * pix, fz = fpx / ay * Math.abs(d[2]) + fpx, fx = fpx / ay * Math.abs(d[0]) + fpx;
      const S = suelo(q[0], q[2], fx, fz, P.t || 0), ao = aoSuelo(P, q), n0 = [0, 1, 0];
      c = S.alb.map((a, k) => a * CIELOAMB[k] * ao * 1.1); const lz = luces(P, q, n0, S.alb, ao); for (let k = 0; k < 3; k++) c[k] += lz[k];
      // reflejo del mundo en el agua (rayo de verdad; normal con ondas de las gotas y rugosidad del asfalto)
      if (nivel < 1) { const [ox, oz] = P.lluvia ? ondas(q[0], q[2], P.t || 0) : [0, 0], rug = (1 - S.charco) * 0.06, nn = nrm([ox + rug * (n2(q[0] * 40, q[2] * 40) - 0.5), 1, oz + rug * (n2(q[0] * 40 + 9, q[2] * 40) - 0.5)]);
        const rdn = dot(d, nn), r = sub(d, mul(nn, 2 * rdn)); if (r[1] > 0.002) { const fres = 0.05 + 0.95 * Math.pow(1 - Math.min(1, -rdn), 5), ref = rayoMundo(P, add(q, [0, 0.003, 0]), r, pix * 1.5, nivel + 1).c, k = S.moj * fres * ao;
          for (let i = 0; i < 3; i++) c[i] = c[i] * (1 - k * 0.5) + ref[i] * k; } } }
    else if (tipo === 2) c = sombrearCoche(P, quien, q, d, nivel, pix);
    else c = sombrearObj(P, quien, q, d, pix, T);
    const kf = 1 - Math.exp(-T / 160); c = [mix(c[0], NIEBLA[0], kf), mix(c[1], NIEBLA[1], kf), mix(c[2], NIEBLA[2], kf)]; }
  return { c, prof };
}
function sombrearObj(P, e, q, d, pix, T) {
  const n = normalDe(e.f, q, 0.004); let m;
  if (e.m === 'acera') { const g = 0.9 + 0.15 * n2(q[0] * 3, q[2] * 3), tile = (fract(q[0] / 0.4) < 0.04 || fract(q[2] / 0.4) < 0.04) ? 0.75 : 1, bord = e.s * q[0] < CALZ + 0.3; m = { alb: bord ? [0.33 * g, 0.33 * g, 0.32 * g] : [0.22 * g * tile, 0.215 * g * tile, 0.21 * g * tile], spec: 0.8, rough: 60, coat: 0.35 }; }
  else if (e.m === 'farola') { m = { alb: [0.08, 0.085, 0.09], spec: 0.8, rough: 80, coat: 0.3 }; if (q[1] < 7.66 && q[1] > 7.55 && Math.abs(q[0] - e.F.cab[0]) < 0.42) m = { alb: [0.9, 0.85, 0.7], emit: [9, 6.8, 4.2], spec: 1, rough: 50 }; }
  else { const u = e.s * q[0] - ACERA, y = q[1], z = q[2], fl = (y - 4.4) / 3.1, fy = fract(fl), fx = fract(z / 3.0), ki = Math.floor(z / 3.0) * 7 + Math.floor(fl) * 13 + e.k;
    if (u < 0.3 && n[1] < 0.5 && Math.abs(n[0]) > 0.5) {
      if (y < 4.0) { const esc = fract(z / 6) < 0.8 && y > 0.4 && y < 3.4, on = h1(Math.floor(z / 6) + e.k * 3) > 0.45; m = esc ? { alb: [0.03, 0.03, 0.035], spec: 1.6, rough: 300, coat: 0.7, emit: on ? [0.75, 0.52, 0.27] : [0.02, 0.02, 0.03] } : { alb: e.col.map(c => c * 0.6), spec: 0.3, rough: 20, coat: 0.2 }; }
      else if (fx > 0.25 && fx < 0.75 && fy > 0.18 && fy < 0.82 && y < e.H - 0.6) { const on = h1(ki) > 0.62, cal = h1(ki * 1.7) > 0.3; m = { alb: [0.03, 0.035, 0.045], spec: 1.6, rough: 300, coat: 0.7, emit: on ? (cal ? [1.5, 0.95, 0.45] : [0.9, 0.95, 1.1]).map(v => v * (0.35 + 0.35 * h1(ki * 3))) : null }; }
      else m = { alb: e.col.map(c => c * (0.85 + 0.15 * n2(y * 0.7, z * 0.7)) * 0.85), spec: 0.5, rough: 25, coat: 0.25 }; }
    else m = { alb: e.col.map(c => c * 0.7), spec: 0.4, rough: 20, coat: 0.2 }; }
  let ao = 1; { let o = 0, wgt = 1; for (let i = 1; i <= 3; i++) { const hh = 0.12 * i, dd = e.f(q[0] + n[0] * hh, q[1] + n[1] * hh, q[2] + n[2] * hh); o += (hh - dd) * wgt; wgt *= 0.6; } ao = cl(1 - 1.6 * o, 0.3, 1); }
  if (e.m === 'acera') ao *= aoSuelo(P, q);
  return luz(P, q, n, d, m, ao, false); }
function prepararMundo(P) { prepararCoches(P); }
function trazar(P, w, h, filas, t) {
  const C = R.camara(P, w, h), col = new Float32Array(w * filas.length * 3), depth = new Float32Array(w * filas.length), o = C.pos; prepararMundo(P);
  for (let jj = 0; jj < filas.length; jj++) { const j = filas[jj]; for (let i = 0; i < w; i++) {
    const { c, prof } = rayoMundo(P, o, C.rayo(i, j), C.pix), k3 = 3 * (jj * w + i); col[k3] = c[0]; col[k3 + 1] = c[1]; col[k3 + 2] = c[2]; depth[jj * w + i] = prof; } }
  return { col, depth };
}
// ============================================================================ post: lluvia (trazos con desenfoque de movimiento y salpicaduras) + el de reventon
function post(P, w, h, col, depth, t) {
  const C = R.camara(P, w, h);
  if (P.apertura > 0) dof(P, w, h, col, depth);
  if (P.lluvia > 0 && P.trazosLluvia !== false) lluviaTrazos(P, C, w, h, col, depth, t);
  return R.post(Object.assign({}, P, { cruz: 0 }), w, h, col, depth, t);
}
/* Profundidad de campo barata: dos copias desenfocadas (caja separable) y mezcla por círculo de confusión (px a 1280 de alto). */
function cajaBlur(src, w, h, r) { const tmp = new Float32Array(src.length), out = new Float32Array(src.length), n = 2 * r + 1;
  for (let j = 0; j < h; j++) for (let q = 0; q < 3; q++) { let acc = 0; for (let i = -r; i <= r; i++) acc += src[3 * (j * w + cl(i, 0, w - 1)) + q];
    for (let i = 0; i < w; i++) { tmp[3 * (j * w + i) + q] = acc / n; acc += src[3 * (j * w + Math.min(w - 1, i + r + 1)) + q] - src[3 * (j * w + Math.max(0, i - r)) + q]; } }
  for (let i = 0; i < w; i++) for (let q = 0; q < 3; q++) { let acc = 0; for (let j = -r; j <= r; j++) acc += tmp[3 * (cl(j, 0, h - 1) * w + i) + q];
    for (let j = 0; j < h; j++) { out[3 * (j * w + i) + q] = acc / n; acc += tmp[3 * (Math.min(h - 1, j + r + 1) * w + i) + q] - tmp[3 * (Math.max(0, j - r) * w + i) + q]; } }
  return out; }
function dof(P, w, h, col, depth) {
  const s = h / 1280, foco = P.foco || len(sub(P.mira, P.pos)), r1 = Math.max(1, Math.round(2.5 * s)), r2 = Math.max(2, Math.round(7 * s)), B1 = cajaBlur(col, w, h, r1), B2 = cajaBlur(B1, w, h, r2);
  for (let k = 0; k < w * h; k++) { const z = Math.min(depth[k], 400), c = P.apertura * s * Math.abs(1 - foco / z) * 16; if (c < 0.7) continue;
    const u = cl((c - 0.7) / (r1 * 1.6)), v = cl((c - r1 * 1.6) / (r2 * 1.8));
    for (let q = 0; q < 3; q++) { const a = mix(col[3 * k + q], B1[3 * k + q], u); col[3 * k + q] = mix(a, B2[3 * k + q], v); } } }
function lluviaTrazos(P, C, w, h, col, depth, t) {
  const N = Math.round(2600 * P.lluvia), fwd = nrm(sub(P.mira, P.pos)), rt = nrm([fwd[2], 0, -fwd[0]]), V = 8.5, cola = V / 50;
  for (let i = 0; i < N; i++) { const a = h1(i * 1.37), b = h1(i * 2.91 + 4), c = h1(i * 0.73 + 9), dist = (P.lluviaD0 || 0.6) + 18 * Math.pow(c, 1.6), lat = (a - 0.5) * dist * 1.6, alt = fract(b - t * V / 14 + i * 0.013) * 14 - 4;
    const p0 = add(add(P.pos, mul(fwd, dist)), add(mul(rt, lat), [0.6 * Math.sin(i), alt, 0])), p1 = add(p0, [0.25 * cola, cola, 0]);
    const A = C.proy(p0), B = C.proy(p1); if (!A || !B) continue; const L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L > h * 0.5) continue;
    const n = Math.max(2, Math.ceil(L)), alfa = 0.16 * cl(1.4 - dist / 16) * (0.5 + 0.5 * h1(i * 5.1));
    for (let s = 0; s <= n; s++) { const u = s / n, x = Math.round(mix(A[0], B[0], u)), y = Math.round(mix(A[1], B[1], u)); if (x < 0 || y < 0 || x >= w || y >= h) continue; const k = y * w + x, z = mix(A[2], B[2], u); if (depth[k] < z) continue;
      const L0 = 0.25 + 0.6 * cl(1 - y / h); for (let q = 0; q < 3; q++) col[3 * k + q] = mix(col[3 * k + q], [0.75, 0.8, 0.9][q] * L0 * 1.6, alfa); } }
}
module.exports = { trazar, post, camara: R.camara, rayoMundo, prepararMundo, prepararCoches, sdCoche, cavidad, cristal, OBJ, FAROLAS, LUCES, marcoCoche: R.marcoCoche, aLocal: R.aLocal, aMundo: R.aMundo, dirMundo: R.dirMundo, dirLocal: R.dirLocal, PARAB, ANCHO_V, TECHO, CALZ, ACERA };
