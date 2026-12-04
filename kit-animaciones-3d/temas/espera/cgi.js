'use strict';
/* ESPERA · CGI REALISTA DE NOCHE (SDF / ray marching por CPU), con el acabado del tema TRÁFICO: barniz que refleja el entorno,
   luces puntuales con halo, oclusión ambiental y edificios con ventanas encendidas. Unidades del mundo: 1 = 100 m.
   - Ciudad vista desde 1–3,5 km: suelo procedural emisivo (barrios con orientación y tamaño de manzana propios, calles con farolas
     naranjas o blancas, avenidas, autopistas con coches —faros blancos en un sentido, pilotos rojos en el otro—, ventanas que se
     encienden y apagan, río oscuro que refleja, parques negros, pueblos sueltos). El detalle se filtra con el tamaño del píxel
     (no parpadea en movimiento). Rascacielos del centro en volumen (SDF) con ventanas y balizas rojas.
   - Aeropuerto: pista de 3,5 km con luces de borde, eje (rojas los últimos 900 m), cabecera verde y final rojo; aproximación con
     destello secuencial («conejo»); rodaje con luces azules; terminal, plataforma con aviones aparcados y torre.
   - Aviones (temas/espera/avion.js) con barniz que refleja la ciudad, oclusión, ventanillas y luces reales; nubes bajas finas
     iluminadas desde abajo por la ciudad; luna, estrellas y resplandor del horizonte.
   API: trazar(P, w, h, filas) -> {col, depth} (lineal, HDR) · post(P, w, h, col, depth) -> Uint8 RGB · camara(P, w, h) · ovalo(s)
   P = { t, pos, mira, fov, aviones: [marco + {tuyo, deriva, faros, tren, luces, interior, fase}], ovalos: [{y, a, col}], ventanilla } */
const AVM = require('./avion.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a)), nrm = a => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const h2 = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453), h1 = x => fract(Math.sin(x * 91.3 + 7.1) * 43758.5453);
function n2(x, y) { const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  return mix(mix(h2(ix, iy), h2(ix + 1, iy), fx), mix(h2(ix, iy + 1), h2(ix + 1, iy + 1), fx), fy); }
const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * n2(x, y); n += a; a *= 0.5; x *= 2.03; y *= 2.03; } return s / n; };

// ============================================================================ geometría del escenario (de la referencia)
const OV = { c: [-60, 0, -40], L: 60, R: 20 };                 // óvalo: rectas de 6 km a lo largo de x, curvas a la derecha de 2 km de radio
const PER = OV.L * 2 + 2 * Math.PI * OV.R;
function ovalo(s) { s = ((s % PER) + PER) % PER; const L = OV.L, R = OV.R, c = OV.c;
  if (s < L) return [c[0] - L / 2 + s, c[2] - R, 1, 0, 0];
  s -= L; if (s < Math.PI * R) { const a = s / R; return [c[0] + L / 2 + R * Math.sin(a), c[2] - R * Math.cos(a), Math.cos(a), Math.sin(a), 1]; }
  s -= Math.PI * R; if (s < L) return [c[0] + L / 2 - s, c[2] + R, -1, 0, 0];
  s -= L; const a = s / R; return [c[0] - L / 2 - R * Math.sin(a), c[2] + R * Math.cos(a), -Math.cos(a), -Math.sin(a), 1]; }
const PISTA = { x: 120, z0: -10, z1: 25, ancho: 0.45 };
const CC = [-26, -12];                                          // centro de la ciudad
const ESC = 0.01;                                               // avión en metros -> mundo
function marco(p, f, alabeo) { const fw = nrm(f); const rt0 = nrm(cross(fw, [0, 1, 0])), up0 = cross(rt0, fw), c = Math.cos(alabeo), s = Math.sin(alabeo);
  return { p, fw, rt: add(mul(rt0, c), mul(up0, -s)), up: add(mul(rt0, s), mul(up0, c)) }; }
const aLocal = (q, A) => { const v = sub(q, A.p); return [dot(v, A.rt) / ESC, dot(v, A.up) / ESC, dot(v, A.fw) / ESC]; };
const aMundo = (l, A) => add(A.p, mul(add(add(mul(A.rt, l[0]), mul(A.up, l[1])), mul(A.fw, l[2])), ESC));
const dirMundo = (l, A) => add(add(mul(A.rt, l[0]), mul(A.up, l[1])), mul(A.fw, l[2]));

// ============================================================================ ciudad (suelo emisivo filtrado)
function rio(x) { return -16 + 15 * Math.sin(x * 0.021 + 0.5) + 5 * Math.sin(x * 0.063 + 2); }
const RIO_A = 0.75;
function densidad(x, z) { const r = Math.hypot(x - CC[0], z - CC[1]); return cl(Math.exp(-Math.pow(r / 62, 2)) * (0.75 + 0.5 * n2(x * 0.04, z * 0.04)) + 0.28 * Math.exp(-Math.pow(r / 105, 2))); }
const enAeropuerto = (x, z) => x > 112 && x < 140 && z > -26 && z < 32;
const DS = 15;   // tamaño de barrio (1,5 km)
function barrio(x0, z0) {
  const x = x0 + 4.5 * (n2(x0 * 0.05, z0 * 0.05) - 0.5) + 1.8 * (n2(x0 * 0.17 + 9, z0 * 0.17) - 0.5), z = z0 + 4.5 * (n2(z0 * 0.05 + 4, x0 * 0.05) - 0.5) + 1.8 * (n2(z0 * 0.17, x0 * 0.17 + 3) - 0.5);
  const ix = Math.floor(x / DS), iz = Math.floor(z / DS); let f1 = 1e9, f2 = 1e9, id = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const gx = ix + a, gz = iz + b, sx = (gx + 0.15 + 0.7 * h2(gx, gz)) * DS, sz = (gz + 0.15 + 0.7 * h2(gz + 17, gx)) * DS, d = Math.hypot(x - sx, z - sz);
    if (d < f1) { f2 = f1; f1 = d; id = gx * 73.1 + gz * 19.7; } else if (d < f2) f2 = d; }
  return { id, borde: (f2 - f1) * 0.5 };
}
const NARANJA = [1.0, 0.55, 0.2], LED = [0.85, 0.9, 1.0], CALIDA = [1.0, 0.72, 0.42], FRIA = [0.7, 0.82, 1.0];
// autopistas: anillo alrededor del centro y dos radiales (una hacia el aeropuerto)
const ANILLO = 40;
function autopistas(x, z) {   // -> [dist al eje, coordenada a lo largo, sentido de referencia]
  const dx = x - CC[0], dz = z - CC[1], r = Math.hypot(dx, dz); let best = [Math.abs(r - ANILLO), Math.atan2(dz, dx) * ANILLO];
  for (const [ax, az, bx, bz] of [[CC[0], CC[1], 118, 3], [CC[0], CC[1], -160, 40], [CC[0], CC[1], -70, -150]]) {
    const vx = bx - ax, vz = bz - az, L = Math.hypot(vx, vz), u = cl(((x - ax) * vx + (z - az) * vz) / (L * L)), px = ax + vx * u - x, pz = az + vz * u - z, d = Math.hypot(px, pz);
    if (d < best[0]) best = [d, u * L + 1000 * (ax + bx)]; }
  return best;
}
/* Emisión del suelo en (x, z) con píxel de tamaño fp (unidades). Devuelve { e: [r,g,b], alb, agua } */
function ciudad(x, z, fp, t) {
  const out = { e: [0, 0, 0], alb: [0.018, 0.02, 0.024], agua: 0 };
  const E = out.e, suma = (c, k) => { E[0] += c[0] * k; E[1] += c[1] * k; E[2] += c[2] * k; };
  if (enAeropuerto(x, z)) { aeropuerto(x, z, fp, t, out); return out; }
  const dens = densidad(x, z), zr = rio(x), dr = Math.abs(z - zr);
  // río: agua oscura que refleja las orillas (estelas verticales) y la luna
  if (dr < RIO_A && dens > 0.04) { out.agua = 1; out.alb = [0.006, 0.01, 0.018];
    const borde = sm(RIO_A, RIO_A * 0.4, dr), est = n2(x * 6, Math.floor(z * 2) + t * 0.6) * n2(x * 1.3 + 7, z * 9);
    suma([1.0, 0.6, 0.3], dens * 0.09 * borde * (0.3 + est) * mix(1, 0.6, sm(0.05, 0.4, fp)));
    for (const bx of [-48, -22, 3, 30]) { const db = Math.abs(x - bx); if (db < 0.18) suma([1, 0.75, 0.45], 0.8 * sm(0.18, 0.05, db) * (fract(z / 0.25) < 0.3 || fp > 0.08 ? 1 : 0.2)); }   // puentes
    return out; }
  if (dens < 0.035) {   // afueras: campo oscuro, pueblos sueltos y alguna carretera
    const g = n2(x * 0.08, z * 0.08); out.alb = [0.012 + 0.01 * g, 0.018 + 0.012 * g, 0.012];
    const cx = Math.floor(x / 22), cz = Math.floor(z / 22), hp = h2(cx + 5, cz - 3);
    if (hp > 0.72) { const px = (cx + 0.3 + 0.4 * h2(cx, cz)) * 22, pz = (cz + 0.3 + 0.4 * h2(cz, cx)) * 22, dp = Math.hypot(x - px, z - pz), rp = 1.2 + 2.4 * hp;
      if (dp < rp) { const k = sm(rp, rp * 0.3, dp), cel = 0.3, gx = Math.floor(x / cel), gz = Math.floor(z / cel), on = h2(gx, gz) > 0.55;
        suma(NARANJA, k * (fp > cel * 0.6 ? 0.22 : (on && fract(x / cel) < 0.35 && fract(z / cel) < 0.35 ? 1.2 : 0))); } }
    if (h2(Math.floor(x), Math.floor(z)) > 0.992 && fp < 0.5) suma(CALIDA, 0.6);
    const [da, sa] = autopistas(x, z); if (da < 0.12) carretera(da, sa, fp, t, 0.4, suma);
    return out; }
  const B = barrio(x, z), hb = h1(B.id), hb2 = h1(B.id + 3.3), hb3 = h1(B.id + 7.7);
  const parque = hb < 0.1 && dens > 0.2, tono = hb3 > 0.12 ? NARANJA : LED, kTono = hb3 > 0.12 ? 1 : 0.45;
  // avenidas en los bordes de barrio
  const anchoAv = 0.11, enAv = B.borde < anchoAv && n2(x * 0.07 + 3, z * 0.07) > 0.52;
  // autopistas con coches
  const [da, sa] = autopistas(x, z);
  if (da < 0.16) { carretera(da, sa, fp, t, 1, suma); out.alb = [0.03, 0.03, 0.033]; return out; }
  if (enAv) { const k = sm(anchoAv, anchoAv * 0.3, B.borde); out.alb = [0.03, 0.03, 0.035];
    const fa = fract((x + z) / 0.26) - 0.5, lamp = fp > 0.1 ? 0.3 : Math.exp(-fa * fa * 40); suma(NARANJA, 0.55 * dens * k * lamp + 0.01 * k);
    // coches por las avenidas (puntos blancos y rojos que se mueven)
    if (fp < 0.2) { const q = (x * 0.7 + z * 0.7) / 0.11 + t * 2.2 * (h1(B.id + 1) > 0.5 ? 1 : -1), car = fract(q) < 0.18 && h2(Math.floor(q), B.id) > 0.45;
      if (car) suma(B.borde < 0.06 ? [1.6, 1.5, 1.3] : [1.4, 0.08, 0.05], 0.9 * k); }
    return out; }
  if (parque) { out.alb = [0.008, 0.014, 0.008]; const p = fract(x / 0.4) < 0.1 || fract(z / 0.4) < 0.1; if (p) suma(CALIDA, fp > 0.1 ? 0.008 : 0.12 * (h2(Math.floor(x / 0.4), Math.floor(z / 0.4)) > 0.8 ? 1 : 0) * Math.exp(-Math.pow(fract(x / 0.4 + z / 0.4) - 0.5, 2) * 40)); return out; }
  // manzanas orientadas por barrio
  const ang = hb * Math.PI, ca = Math.cos(ang), sa2 = Math.sin(ang), s = 0.6 + 0.65 * hb2, w = 0.25 * n2(x * 0.05, z * 0.05);
  const u = (x * ca + z * sa2) / s + w, v = (-x * sa2 + z * ca) / s - w, du = lineaIrregular(u, B.id) * s, dv = lineaIrregular(v, B.id + 51.3) * s;
  const calleA = 0.05, dcalle = Math.min(du, dv);
  const lejos = sm(0.25 * s, 0.9 * s, fp);                         // el píxel ya no ve las calles: se usa la media
  // calles: charcos de luz alrededor de cada farola (cada 28 m), asfalto oscuro entre ellas
  const anchoMira = Math.max(calleA, fp * 0.7), calle = sm(anchoMira, anchoMira * 0.4, dcalle) * Math.min(1, calleA / anchoMira);
  const along = du < dv ? v * s : u * s, fa = fract(along / 0.28) - 0.5, charco = fp < 0.07 ? Math.exp(-fa * fa * 90) * 2.0 + 0.01 : 0.26;
  const calleMed = (2 * calleA / s) * 0.25;                       // media de las calles en la manzana
  // ventanas y patios: motas cálidas y frías que se encienden y apagan
  const cel = 0.055, gx = Math.floor(x / cel), gz = Math.floor(z / cel), hv = h2(gx, gz), pOn = 0.07 * dens, on = hv > 1 - pOn && h2(gx + 9, Math.floor(t * 0.12 + hv * 13)) > 0.12;
  const vent = fp > cel ? 0 : (on && fract(x / cel) > 0.35 && fract(z / cel) > 0.35 ? 0.7 : 0), ventMed = pOn * 0.7 * 0.42;
  const colV = h2(gx + 3, gz) > 0.22 ? CALIDA : FRIA, dentro = 1 - calle, kl = kTono * 0.6 * dens;
  const det = [tono[0] * kl * calle * charco + colV[0] * vent * dentro, tono[1] * kl * calle * charco + colV[1] * vent * dentro, tono[2] * kl * calle * charco + colV[2] * vent * dentro];
  const avg = [tono[0] * kl * calleMed + CALIDA[0] * ventMed, tono[1] * kl * calleMed + CALIDA[1] * ventMed, tono[2] * kl * calleMed + CALIDA[2] * ventMed];
  const kv = sm(cel * 0.6, cel * 1.6, fp), dv2 = [det[0] + CALIDA[0] * ventMed * kv * dentro, det[1] + CALIDA[1] * ventMed * kv * dentro, det[2] + CALIDA[2] * ventMed * kv * dentro];
  suma(dv2, (1 - lejos) * 0.42); suma(avg, lejos * 0.42);
  out.alb = calle > 0.5 ? [0.02, 0.02, 0.022] : [0.012 + 0.008 * hv, 0.012 + 0.008 * hv, 0.015 + 0.008 * hv];
  return out;
}
/* distancia (en celdas) a la calle más cercana de una rejilla irregular: líneas desplazadas al azar y algunas que faltan (manzanas unidas) */
function lineaIrregular(u, sem) { const k = Math.floor(u); let best = 9;
  for (let a = -1; a <= 2; a++) { const i = k + a; if (h2(i, sem) > 0.8) continue; const pos = i + 0.32 * (h2(i + 7, sem) - 0.5); best = Math.min(best, Math.abs(u - pos)); }
  return Math.min(best, 0.5); }
function carretera(da, sa, fp, t, k, suma) {   // autopista: dos calzadas, farolas, faros blancos (un sentido) y pilotos rojos (el otro)
  const anch = 0.14, a = sm(anch, anch * 0.5, da);
  suma(NARANJA, (fp > 0.1 ? 0.25 : Math.exp(-Math.pow(fract(sa / 0.4) - 0.5, 2) * 60) * 1.3 + 0.02) * a * k * (da > 0.09 ? 1 : 0.3));
  const lado = da < 0.035 ? 0 : (da < 0.09 ? 1 : 0); if (!lado) return;
  const carril = Math.floor(da / 0.025), dir = (h1(Math.floor(sa / 50) + carril) > 0.5) ? 1 : -1, q = sa / 0.09 - t * 2.8 * dir, hay = h2(Math.floor(q), carril * 7.3) > 0.35;
  const blanco = dir > 0, c = blanco ? [1.8, 1.7, 1.45] : [1.6, 0.07, 0.04];
  if (fp > 0.08) suma(c, 0.3 * a * k); else if (hay && fract(q) < 0.3) suma(c, 1.4 * a * k);
}
// ============================================================================ aeropuerto
function aeropuerto(x, z, fp, t, out) {
  const E = out.e, suma = (c, k) => { E[0] += c[0] * k; E[1] += c[1] * k; E[2] += c[2] * k; };
  const g = n2(x * 0.3, z * 0.3); out.alb = [0.012 + 0.008 * g, 0.016 + 0.01 * g, 0.012];
  const px = x - PISTA.x, apx = Math.abs(px), punto = (d, r) => fp > r * 2 ? (r * r * 3) / (fp * fp) : (d < Math.max(r, fp * 0.5) ? 1 : 0);
  // plataforma iluminada y calles de rodaje
  if (x > 122.4 && x < 131 && z > -1.5 && z < 12.5) { out.alb = [0.06, 0.06, 0.062]; suma([1, 0.8, 0.55], 0.06 + 0.04 * n2(x * 2, z * 2)); }
  const tx = Math.abs(x - 121.6); if (tx < 0.12 && z > PISTA.z0 && z < PISTA.z1) { out.alb = [0.035, 0.035, 0.038];  }
  for (const zc of [-8, 5, 18, 24]) { const dz = Math.abs(z - zc); if (dz < 0.1 && x > PISTA.x && x < 122.6) { out.alb = [0.035, 0.035, 0.038];  } }
  if (apx < 3 && z > PISTA.z0 - 22 && z < PISTA.z1 + 1) {
    if (apx < PISTA.ancho && z > PISTA.z0 && z < PISTA.z1) { out.alb = [0.02, 0.02, 0.022]; if (apx < 0.012 && fract(z / 0.6) < 0.5) out.alb = [0.2, 0.2, 0.2];
      if (z < PISTA.z0 + 0.6 && fract(px / 0.06) < 0.5 && apx < 0.38) out.alb = [0.5, 0.5, 0.5]; }
    // resplandor que dejan en el suelo las luces de aproximación y de borde
    if (z < PISTA.z0 && z > PISTA.z0 - 9.4 && apx < 0.6) { const zz = fract((PISTA.z0 - z) / 0.3) - 0.5; suma([1, 0.92, 0.78], 0.045 * Math.exp(-(zz * zz * 0.09 + px * px) / 0.0025) * (fp < 0.05 ? 1 : 0.5)); }
    // reflejo tenue de las luces de pista en el asfalto
    if (z > PISTA.z0 - 9.2 && z < PISTA.z1 && apx < PISTA.ancho + 0.1) suma([1, 0.95, 0.85], 0.002 + 0.01 * sm(0.06, 0, Math.abs(apx - PISTA.ancho)));
  }
}
// luces del aeropuerto como luces puntuales con halo (se pintan en post): nítidas desde cualquier ángulo
const LUCES_AER = (() => { const L = [], P = PISTA, Y = 0.004;
  for (let z = P.z0; z <= P.z1 + 1e-6; z += 0.6) for (const s of [-1, 1]) L.push({ p: [P.x + s * (P.ancho + 0.01), Y, z], c: [1.6, 1.5, 1.2], I: 0.9 });                      // borde (blancas)
  for (let z = P.z0 + 0.15; z < P.z1; z += 0.15) { const rojo = z > P.z1 - 9 && (z > P.z1 - 3 || Math.round(z / 0.15) % 2 === 0); L.push({ p: [P.x, Y, z], c: rojo ? [1.7, 0.15, 0.1] : [1.4, 1.35, 1.15], I: 0.55 }); }   // eje
  for (let x = -P.ancho; x <= P.ancho + 1e-6; x += 0.075) { L.push({ p: [P.x + x, Y, P.z0 - 0.02], c: [0.2, 1.8, 0.45], I: 0.9 }); L.push({ p: [P.x + x, Y, P.z1 + 0.02], c: [1.8, 0.12, 0.08], I: 0.9 }); }   // cabecera y final
  for (let k = 0; k < 30; k++) { const z = P.z0 - 0.3 - k * 0.3; for (const dx of [-0.04, -0.02, 0, 0.02, 0.04]) L.push({ p: [P.x + dx, Y + 0.003 * k, z], c: [1.5, 1.4, 1.15], I: 0.6, conejo: 29 - k });
    if (k === 9) for (let x = -0.45; x <= 0.45; x += 0.05) L.push({ p: [P.x + x, Y + 0.03, z], c: [1.5, 1.4, 1.15], I: 0.6 }); }                                                   // aproximación + barra a 300 m
  for (let z = P.z0; z <= P.z1; z += 0.3) L.push({ p: [121.6 + 0.1, Y, z], c: [0.15, 0.3, 1.7], I: 0.5 }, { p: [121.6 - 0.1, Y, z], c: [0.15, 0.3, 1.7], I: 0.5 });   // rodaje (azules)
  return L; })();
// ============================================================================ volúmenes: rascacielos del centro, terminal, torre, aviones aparcados
const TORRES = (() => { const L = [], cel = 0.95; for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) { const x = CC[0] + i * cel, z = CC[1] + j * cel, r = Math.hypot(i, j) * cel, h = h2(i + 40, j - 7);
  if (Math.abs(z - rio(x)) < RIO_A + 0.6) continue; if (h < 0.35 || r > 9.5) continue; const alto = 0.35 + 2.3 * Math.pow(h, 2.5) * Math.exp(-Math.pow(r / 5.5, 2)); if (alto < 0.45) continue;
  L.push({ x: x + (h2(i, j) - 0.5) * 0.3, z: z + (h2(j, i) - 0.5) * 0.3, a: 0.14 + 0.13 * h2(i * 3, j), b: 0.14 + 0.13 * h2(j * 3, i), h: alto, id: i * 31 + j, rot: h2(i + 1, j + 2) > 0.7 }); } return L; })();
const TORRES_CAJA = (() => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y1 = 0; for (const T of TORRES) { x0 = Math.min(x0, T.x - 0.4); x1 = Math.max(x1, T.x + 0.4); z0 = Math.min(z0, T.z - 0.4); z1 = Math.max(z1, T.z + 0.4); y1 = Math.max(y1, T.h + 0.1); } return [x0, 0, z0, x1, y1, z1]; })();
const GRID_T = (() => { const m = new Map(); for (const T of TORRES) { const k = Math.floor(T.x / 0.95) + ',' + Math.floor(T.z / 0.95); (m.get(k) || m.set(k, []).get(k)).push(T); } return m; })();
function sdBox(dx, dy, dz) { const mx = Math.max(dx, 0), my = Math.max(dy, 0), mz = Math.max(dz, 0); return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(dx, dy, dz), 0); }
let TOR_ID = null;
function sdTorres(x, y, z) { let d = 1e9; TOR_ID = null; const ix = Math.floor(x / 0.95), iz = Math.floor(z / 0.95);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = GRID_T.get((ix + a) + ',' + (iz + b)); if (!L) continue;
    for (const T of L) { const dd = sdBox(Math.abs(x - T.x) - T.a, Math.abs(y - T.h / 2) - T.h / 2, Math.abs(z - T.z) - T.b); if (dd < d) { d = dd; TOR_ID = T; } } }
  return d === 1e9 ? 0.5 : d; }
const AEROP_CAJA = [124, 0, -1, 133.6, 0.75, 14];
const APARCADOS = [[126.4, 1.5], [126.4, 4.6], [126.4, 7.7], [126.4, 10.8]].map(([x, z]) => ({ p: [x, 0.0445, z], fw: [-1, 0, 0], rt: [0, 0, -1], up: [0, 1, 0], tren: 1, deriva: [0.62, 0.62, 0.6], luces: 0.5 }));
let AER_M = 0;
function sdAeropuerto(x, y, z) {
  let d = sdBox(Math.abs(x - 131.6) - 1.5, Math.abs(y - 0.11) - 0.11, Math.abs(z - 5.5) - 6); AER_M = 1;                         // terminal
  const dt = Math.max(Math.hypot(x - 129.4, z - 13.2) - 0.045, y - 0.6, -y); if (dt < d) { d = dt; AER_M = 2; }               // fuste de la torre
  const dc = Math.max(Math.hypot(x - 129.4, z - 13.2) - 0.11, Math.abs(y - 0.63) - 0.04); if (dc < d) { d = dc; AER_M = 3; }  // cabina de la torre
  for (const A of APARCADOS) { const v = [x - A.p[0], y - A.p[1], z - A.p[2]]; if (Math.hypot(...v) > 0.24) { if (Math.hypot(...v) - 0.22 < d) d = Math.hypot(...v) - 0.22; continue; }
    const l = [dot(v, A.rt) / ESC, dot(v, A.up) / ESC, dot(v, A.fw) / ESC], da = AVM.sdf(l[0], l[1], l[2], A) * ESC; if (da < d) { d = da; AER_M = 10; } }
  return d; }
// ============================================================================ cielo, nubes, niebla
const LUNA = nrm([-0.55, 0.42, 0.72]);
function cielo(d) { const y = Math.max(d[1], 0), k = Math.pow(y, 0.4);
  let c = [mix(0.05, 0.004, k), mix(0.048, 0.007, k), mix(0.085, 0.026, k)];
  const hz = Math.exp(-y * 16); c = add(c, mul([0.42, 0.24, 0.12], hz * 0.32));                 // resplandor naranja de la ciudad en el horizonte
  const s = Math.max(dot(d, LUNA), 0); c = add(c, mul([0.95, 0.97, 1.0], Math.pow(s, 4000) * 6 + Math.pow(s, 300) * 0.25 + Math.pow(s, 12) * 0.035));
  if (y > 0.03) { const u = Math.atan2(d[2], d[0]) * 260, v = Math.asin(y) * 260, iu = Math.floor(u), iv = Math.floor(v), st = h2(iu, iv);
    if (st > 0.985) { const cu = iu + 0.2 + 0.6 * h2(iv, iu), cv = iv + 0.2 + 0.6 * h2(iu + 3, iv), r2 = ((u - cu) ** 2 + (v - cv) ** 2) / 0.0035, b = sm(0.985, 1, st); c = add(c, mul(h2(iu, iv + 7) > 0.8 ? [1, 0.85, 0.7] : [0.8, 0.88, 1], (0.25 + 1.6 * b * b) * Math.exp(-r2) * (0.5 + 0.5 * sm(0.03, 0.3, y)))); } }
  return c; }
const NUBE_Y = 9.5;
function nube(x, z, t) { const n = fbm(x * 0.03 + t * 0.004, z * 0.03 - t * 0.002, 5), dd = sm(0.6, 0.82, n) * 0.28; return dd; }
const NIEBLA = [0.035, 0.032, 0.05];
// ============================================================================ trazado
function camara(P, w, h) { const fwd = nrm(sub(P.mira, P.pos)), rt = nrm(cross(fwd, [0, 1, 0])), up = cross(rt, fwd), th = Math.tan(P.fov * Math.PI / 360);
  return { pos: P.pos, fwd, rt, up, th, pix: 2 * th / h,
    rayo: (i, j) => nrm(add(add(fwd, mul(rt, ((i + 0.5) / w * 2 - 1) * th * w / h)), mul(up, (1 - (j + 0.5) / h * 2) * th))),
    proy: q => { const v = sub(q, P.pos), z = dot(v, fwd); if (z <= 1e-4) return null; return [(dot(v, rt) / z / (th * w / h) + 1) / 2 * w, (1 - dot(v, up) / z / th) / 2 * h, z]; } }; }
function rayCaja(o, d, b) { let t0 = 0, t1 = 1e9; for (let k = 0; k < 3; k++) { const inv = 1 / (d[k] || 1e-12); let ta = (b[k] - o[k]) * inv, tb = (b[k + 3] - o[k]) * inv; if (ta > tb) { const q = ta; ta = tb; tb = q; } t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return null; } return [t0, t1]; }
function marcharEn(f, o, d, t0, t1, eps) { let t = t0; for (let i = 0; i < 160 && t < t1; i++) { const s = f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (s < eps * t + 1e-5) return t; t += s * 0.9; } return -1; }
function sdAvionMundo(A, x, y, z) { const vx = x - A.p[0], vy = y - A.p[1], vz = z - A.p[2]; return AVM.sdf((vx * A.rt[0] + vy * A.rt[1] + vz * A.rt[2]) / ESC, (vx * A.up[0] + vy * A.up[1] + vz * A.up[2]) / ESC, (vx * A.fw[0] + vy * A.fw[1] + vz * A.fw[2]) / ESC, A) * ESC; }
function normalDe(f, q, e) { const a = f(q[0] + e, q[1], q[2]) - f(q[0] - e, q[1], q[2]), b = f(q[0], q[1] + e, q[2]) - f(q[0], q[1] - e, q[2]), c = f(q[0], q[1], q[2] + e) - f(q[0], q[1], q[2] - e); return nrm([a, b, c]); }
// luz de la ciudad que llega desde abajo (para iluminar aviones y nubes) y reflejo borroso del suelo
function luzSuelo(x, z, t) { const c = ciudad(x, z, 3, t).e; return c; }
function entorno(q, r, t, desenfoque) { if (r[1] < -0.02) { const tt = -q[1] / r[1], gx = q[0] + r[0] * tt, gz = q[2] + r[2] * tt; const c = ciudad(gx, gz, desenfoque + tt * 0.02, t).e, k = Math.exp(-tt * 0.012); return add(mul(c, k), mul(NIEBLA, 1 - k)); } return cielo(r); }

function sombrearAvion(A, q, d, t, hitT) {
  const l = aLocal(q, A), f = (x, y, z) => AVM.sdf(x, y, z, A), e = 0.03, nl = normalDe(f, l, e); AVM.sdf(l[0], l[1], l[2], A);
  const id = AVM.AV.id, m = AVM.material(id, l[0], l[1], l[2], nl[0], nl[1], nl[2], A), n = nrm(dirMundo(nl, A)), v = mul(d, -1);
  let ao = 1; { let o = 0, wgt = 1; for (let i = 1; i <= 4; i++) { const hh = 0.15 * i, dd = f(l[0] + nl[0] * hh, l[1] + nl[1] * hh, l[2] + nl[2] * hh); o += (hh - dd) * wgt; wgt *= 0.6; } ao = cl(1 - 1.2 * o, 0.3, 1); }
  const abajo = 0.5 - 0.5 * n[1], arriba = 0.5 + 0.5 * n[1];
  const cityUp = A.luzCiudad || [0.55, 0.36, 0.2];
  let c = [0, 0, 0];
  for (let k = 0; k < 3; k++) c[k] = m.alb[k] * ((cityUp[k] * 0.55 * abajo + [0.05, 0.06, 0.1][k] * arriba + 0.025) * ao);
  const ndl = Math.max(dot(n, LUNA), 0), hv = nrm(add(LUNA, v)), sp = Math.pow(Math.max(dot(n, hv), 0), m.rough || 40) * (m.spec || 0) * 0.35;
  for (let k = 0; k < 3; k++) c[k] += (m.alb[k] * ndl * [0.16, 0.19, 0.28][k] + sp * [0.7, 0.8, 1][k]) * ao;
  // luces propias que iluminan el avión: navegación (alas), logotipo (deriva), faros (morro y tren)
  const L = AVM.LUCES, pl = (pos, col, I, rad) => { const dx = l[0] - pos[0], dy = l[1] - pos[1], dz = l[2] - pos[2], dd = dx * dx + dy * dy + dz * dz; if (dd > rad * rad * 9) return; const kk = I / (1 + dd / (rad * rad)); for (let i = 0; i < 3; i++) c[i] += m.alb[i] * col[i] * kk; };
  if (A.luces !== 0) { pl(L.navIzq, [1.8, 0.1, 0.06], 0.05, 0.7); pl(L.navDer, [0.1, 1.6, 0.4], 0.05, 0.7);
    if (m.fin) { for (const lp of [L.logoIzq, L.logoDer]) if ((lp[0] < 0) === (nl[0] < 0)) pl([lp[0] * 0.2, 4.5, -15.8], [1.4, 1.3, 1.1], 0.9, 3.2); } }
  if (A.faros > 0) pl([0, -1.2, 9], [1.5, 1.45, 1.3], A.faros * 1.2, 4);
  // barniz: refleja la ciudad (borrosa) y el cielo
  const rd = dot(d, n), r = sub(d, mul(n, 2 * rd)), fres = Math.pow(1 - Math.max(0, -rd), 5), kr = (m.coat || 0) * (0.06 + 0.85 * fres);
  if (kr > 0.01) { const env = entorno(q, r, t, 0.6); for (let k = 0; k < 3; k++) c[k] = c[k] * (1 - kr * 0.5) + env[k] * kr * 1.6; }
  if (m.emit) for (let k = 0; k < 3; k++) c[k] += m.emit[k];
  return c;
}
function trazar(P, w, h, filas, t) {
  const C = camara(P, w, h), col = new Float32Array(w * filas.length * 3), depth = new Float32Array(w * filas.length), o = C.pos;
  const avs = P.aviones || [], R = AVM.RADIO * ESC * 1.05;
  for (let jj = 0; jj < filas.length; jj++) { const j = filas[jj]; for (let i = 0; i < w; i++) {
    const d = C.rayo(i, j); let T = 1e9, tipo = 0, quien = null;
    // aviones (esfera envolvente -> marcha local)
    for (const A of avs) { const vx = A.p[0] - o[0], vy = A.p[1] - o[1], vz = A.p[2] - o[2], tp = vx * d[0] + vy * d[1] + vz * d[2], q2 = vx * vx + vy * vy + vz * vz - tp * tp; if (q2 > R * R) continue;
      const dh = Math.sqrt(R * R - q2), t0 = Math.max(0.0005, tp - dh), t1 = tp + dh; if (t1 < 0 || t0 > T) continue;
      const th = marcharEn((x, y, z) => sdAvionMundo(A, x, y, z), o, d, t0, Math.min(t1, T), 0.0004); if (th > 0 && th < T) { T = th; tipo = 2; quien = A; } }
    // rascacielos
    const bt = rayCaja(o, d, TORRES_CAJA); if (bt && bt[0] < T) { const th = marcharEn(sdTorres, o, d, bt[0], Math.min(bt[1], T), 0.0004); if (th > 0 && th < T) { T = th; tipo = 3; } }
    const ba = rayCaja(o, d, AEROP_CAJA); if (ba && ba[0] < T) { const th = marcharEn(sdAeropuerto, o, d, ba[0], Math.min(ba[1], T), 0.0004); if (th > 0 && th < T) { T = th; tipo = 4; } }
    // suelo
    if (d[1] < -1e-5) { const tg = -o[1] / d[1]; if (tg < T) { T = tg; tipo = 1; } }
    let c, prof = 2e4;
    if (!tipo) c = cielo(d);
    else { const q = add(o, mul(d, T)); prof = T; const fp = T * C.pix;
      if (tipo === 1) { const g = ciudad(q[0], q[2], fp / Math.max(Math.abs(d[1]), 0.035), t); c = [g.alb[0] * 0.05 + g.e[0], g.alb[1] * 0.06 + g.e[1], g.alb[2] * 0.09 + g.e[2]];
        if (g.agua) { const r = [d[0], -d[1], d[2]], s = Math.max(dot(r, LUNA), 0); c = add(c, mul([0.8, 0.85, 1], Math.pow(s, 200) * 1.5 * (0.5 + n2(q[0] * 8, q[2] * 8 + t)))); c = add(c, mul(cielo(r), 0.25)); } }
      else if (tipo === 2) c = sombrearAvion(quien, q, d, t, T);
      else if (tipo === 3) { sdTorres(q[0], q[1], q[2]); const Tt = TOR_ID, n = normalDe(sdTorres, q, 0.002); const u = Math.abs(n[0]) > 0.5 ? q[2] : q[0];
        let alb = [0.015, 0.018, 0.024], e = [0, 0, 0];
        if (n[1] < 0.5) { const fy = q[1] / 0.035, fu = u / 0.03, vent = fract(fy) > 0.3 && fract(fu) > 0.22, on = h2(Math.floor(fy) + Tt.id, Math.floor(fu) * 1.7) > 0.42, cal = h2(Math.floor(fy), Tt.id) > 0.4 ? CALIDA : FRIA;
          const k = fp > 0.02 ? 0.42 * 0.12 : (vent && on ? 0.6 : 0); e = mul(cal, k * (0.6 + 0.6 * h2(Tt.id, 3))); }
        const r = sub(d, mul(n, 2 * dot(d, n))), env = entorno(q, r, t, 0.3), ndl = Math.max(dot(n, LUNA), 0);
        c = [alb[0] * (0.06 + ndl * 0.15) + env[0] * 0.1 + e[0], alb[1] * (0.06 + ndl * 0.17) + env[1] * 0.1 + e[1], alb[2] * (0.08 + ndl * 0.25) + env[2] * 0.1 + e[2]]; }
      else { const m = AER_M; if (m === 10) { const A = APARCADOS.reduce((a, b) => len(sub(q, a.p)) < len(sub(q, b.p)) ? a : b); A.luzCiudad = [0.9, 0.7, 0.45]; c = sombrearAvion(A, q, d, t, T); }
        else { const n = normalDe(sdAeropuerto, q, 0.002); let e = [0, 0, 0], alb = [0.08, 0.08, 0.085];
          if (m === 1 && n[1] < 0.5) { const fy = fract(q[1] / 0.07), vent = fy > 0.35 && fy < 0.85; e = vent ? mul([1, 0.85, 0.6], 0.9 * (fp > 0.02 ? 0.6 : (fract((n[0] > 0.5 || n[0] < -0.5 ? q[2] : q[0]) / 0.05) > 0.15 ? 1 : 0.2))) : e; }
          if (m === 3 && n[1] < 0.6) e = [0.5, 1.0, 0.75];
          const ndl = Math.max(dot(n, LUNA), 0); c = add(mul(alb, 0.08 + ndl * 0.2 + 0.35 * (0.5 - 0.5 * n[1])), e); } }
      // niebla / atmósfera (más espesa a ras de suelo)
      const kf = 1 - Math.exp(-T * 0.0014); c = [mix(c[0], NIEBLA[0], kf), mix(c[1], NIEBLA[1], kf), mix(c[2], NIEBLA[2], kf)]; }
    // nubes bajas finas, iluminadas en naranja desde abajo por la ciudad
    if (Math.abs(d[1]) > 1e-4) { const tc = (NUBE_Y - o[1]) / d[1]; if (tc > 0 && tc < T) { const qx = o[0] + d[0] * tc, qz = o[2] + d[2] * tc, a = nube(qx, qz, t) * (1 - Math.exp(-tc * 0.02));
      if (a > 0.003) { const dn = densidad(qx, qz), luz = o[1] > NUBE_Y ? [0.04 + 0.3 * dn, 0.025 + 0.16 * dn, 0.02 + 0.08 * dn] : [0.18 + 0.7 * dn, 0.1 + 0.4 * dn, 0.06 + 0.2 * dn];
        const kk = 1 - Math.exp(-tc * 0.0014), lc = [mix(luz[0], NIEBLA[0], kk), mix(luz[1], NIEBLA[1], kk), mix(luz[2], NIEBLA[2], kk)]; c = [mix(c[0], lc[0], a), mix(c[1], lc[1], a), mix(c[2], lc[2], a)]; } } }
    const k3 = 3 * (jj * w + i); col[k3] = c[0]; col[k3 + 1] = c[1]; col[k3 + 2] = c[2]; depth[jj * w + i] = prof;
  } }
  return { col, depth };
}
// ============================================================================ post: halos de luces, óvalos, faros, resplandor, ventanilla, tono
function post(P, w, h, col, depth, t) {
  const C = camara(P, w, h), s = h / 1920;
  const glow = (q, rad, cc, a, o = {}) => { const pr = C.proy(q); if (!pr || a <= 0) return; const px = pr[0], py = pr[1]; let R = Math.max(1.1 * s, rad / pr[2] / (2 * C.th) * h); if (o.min) R = Math.max(R, o.min * s); R = Math.min(R, (o.max || 9) * s * 1.5);
    if (px < -R * 6 || py < -R * 6 || px > w + R * 6 || py > h + R * 6) return; const ci = Math.round(px), cj = Math.round(py);
    if (!o.sinProf && ci >= 0 && cj >= 0 && ci < w && cj < h && depth[cj * w + ci] < pr[2] * 0.995 - 0.002) return;
    const RR = R * (o.ext || 5);
    for (let j = Math.floor(py - RR); j <= py + RR; j++) { if (j < 0 || j >= h) continue; for (let i = Math.floor(px - RR); i <= px + RR; i++) { if (i < 0 || i >= w) continue; const dx = (i - px) / R, dy = (j - py) / R, dd = dx * dx + dy * dy;
      let g = (Math.exp(-dd * 1.6) * 1.4 + 0.1 / (1 + dd * 0.6)) * sm(1, 0.45, Math.sqrt(dd) * R / RR); if (o.estrella) g += (Math.exp(-dy * dy * 40) * Math.exp(-Math.abs(dx) * 0.35) + Math.exp(-dx * dx * 40) * Math.exp(-Math.abs(dy) * 0.35)) * 0.12;
      const k = 3 * (j * w + i); col[k] += cc[0] * g * a; col[k + 1] += cc[1] * g * a; col[k + 2] += cc[2] * g * a; } } };
  // óvalos de espera dibujados (línea fina luminosa, oculta por lo que tiene delante)
  if (P.ovalos) for (const ov of P.ovalos) { if (ov.a <= 0) continue; let prev = null; const N = 900;
    for (let n = 0; n <= N; n++) { const o2 = ovalo(n / N * PER), pr = C.proy([o2[0], ov.y, o2[1]]); if (!pr) { prev = null; continue; }
      if (prev) { const steps = Math.max(1, Math.ceil(Math.hypot(pr[0] - prev[0], pr[1] - prev[1]) / 0.7)); for (let k = 0; k < steps; k++) { const u = k / steps, x = mix(prev[0], pr[0], u), y = mix(prev[1], pr[1], u), z = mix(prev[2], pr[2], u);
        for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const ii = Math.round(x) + di, jj = Math.round(y) + dj; if (ii < 0 || jj < 0 || ii >= w || jj >= h) continue; if (depth[jj * w + ii] < z * 0.997) continue;
          const dd = Math.hypot(ii - x, jj - y) / (0.9 * s + 0.45), g = (Math.exp(-dd * dd) * 0.8 + 0.06 * Math.exp(-dd * 0.6)) * sm(0.6, 2.2, z), q = 3 * (jj * w + ii); col[q] += ov.col[0] * g * ov.a * 0.16; col[q + 1] += ov.col[1] * g * ov.a * 0.16; col[q + 2] += ov.col[2] * g * ov.a * 0.16; } } }
      prev = pr; } }
  // luces de los aviones
  for (const A of (P.aviones || [])) { if (A.luces === 0 && !A.faros) continue; const L = AVM.LUCES, M = l => aMundo(l, A), k = A.luces == null ? 1 : A.luces, f = A.fase || 0;
    if (k) { glow(M(L.navIzq), 0.006, [2.2, 0.12, 0.07], 1.2 * k, { min: 2.2 }); glow(M(L.navDer), 0.006, [0.1, 2.0, 0.45], 1.2 * k, { min: 2.2 }); glow(M(L.cola), 0.005, [1.7, 1.7, 1.6], 0.9 * k, { min: 1.8 });
      const bl = fract(t * 1.0 + f); if (bl < 0.14) { glow(M(L.balizaArriba), 0.009, [2.6, 0.18, 0.08], 1.6 * k, { min: 2.8, estrella: true }); glow(M(L.balizaAbajo), 0.009, [2.6, 0.18, 0.08], 1.6 * k, { min: 2.8 }); }
      const st = fract(t * 0.85 + f * 1.7); if (st < 0.04 || (st > 0.1 && st < 0.14)) for (const lp of [L.destelloIzq, L.destelloDer]) glow(M(lp), 0.01, [3.2, 3.2, 3.4], 1.4 * k, { min: 2.6, estrella: true, ext: 6 });
      for (const lp of [L.logoIzq, L.logoDer]) glow(M(lp), 0.003, [1.2, 1.1, 0.9], 0.35 * k, { min: 1.2 }); }
    if (A.faros > 0) { const ff = A.faros; for (const lp of [L.faroIzq, L.faroDer, L.faroMorro]) { glow(M(lp), 0.02, [3, 2.85, 2.5], 1.5 * ff, { min: 3.5, estrella: true, ext: 7 });
        for (let s2 = 1; s2 <= 26; s2++) { const p2 = add(M(lp), mul(add(A.fw, mul(A.up, -0.08)), s2 * 0.035)); glow(p2, 0.006 + s2 * 0.0016, [0.5, 0.48, 0.44], 0.11 * ff * Math.exp(-s2 * 0.09), { min: 1.5, ext: 3 }); } } }   // haz de los faros en el aire
    if (A.marca) glow(add(A.p, mul(A.up, 0.05)), 0.12, [0.2, 0.55, 1.6], 0.22 * A.marca, { sinProf: true }); }
  // balizas rojas de los rascacielos (parpadean) y torre
  for (const T of TORRES) if (T.h > 1.1) { const b = fract(t * 0.75 + T.id * 0.13); if (b < 0.5) glow([T.x, T.h + 0.01, T.z], 0.008, [2.4, 0.15, 0.08], 1.1 * Math.sin(b / 0.5 * Math.PI), { min: 1.6 }); }
  glow([129.4, 0.69, 13.2], 0.006, [2.4, 0.15, 0.08], fract(t) < 0.5 ? 1 : 0, { min: 1.4 });
  { const fase = Math.floor(fract(t * 2) * 30); for (const L of LUCES_AER) { let I = L.I; if (L.conejo != null) I = L.conejo === fase ? 4 : (L.p[0] === PISTA.x ? I : I); 
      const pr = C.proy(L.p); if (!pr || pr[2] > 260) continue; glow(L.p, 0.012, L.c, I * (L.conejo === fase ? 2.5 : 1), { min: 1.0, ext: 4, estrella: L.conejo === fase }); } }
  // resplandor (bloom) separable a media resolución
  const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), B = new Float32Array(hw * hh * 3), tmp = new Float32Array(hw * hh * 3);
  for (let j = 0; j < hh; j++) for (let i = 0; i < hw; i++) { let a = 0, b = 0, c = 0, n = 0; for (let dj = 0; dj < 2; dj++) for (let di = 0; di < 2; di++) { const ii = Math.min(w - 1, i * 2 + di), jj = Math.min(h - 1, j * 2 + dj), k = 3 * (jj * w + ii); a += Math.max(0, col[k] - 0.5); b += Math.max(0, col[k + 1] - 0.5); c += Math.max(0, col[k + 2] - 0.5); n++; } const k = 3 * (j * hw + i); B[k] = a / n; B[k + 1] = b / n; B[k + 2] = c / n; }
  const Rb = Math.max(2, Math.round(hw / 60)), ker = []; for (let k = -Rb * 3; k <= Rb * 3; k++) ker.push(Math.exp(-k * k / (2 * Rb * Rb))); const ks = ker.reduce((a, b) => a + b, 0);
  for (let pass = 0; pass < 2; pass++) { const src = pass ? tmp : B, dst = pass ? B : tmp; for (let j = 0; j < hh; j++) for (let i = 0; i < hw; i++) { let a = 0, b = 0, c = 0; for (let k = 0; k < ker.length; k++) { const o = k - Rb * 3, x = pass ? i : cl(i + o, 0, hw - 1), y = pass ? cl(j + o, 0, hh - 1) : j, q = 3 * (y * hw + x); a += src[q] * ker[k]; b += src[q + 1] * ker[k]; c += src[q + 2] * ker[k]; } const q = 3 * (j * hw + i); dst[q] = a / ks; dst[q + 1] = b / ks; dst[q + 2] = c / ks; } }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = 3 * (Math.min(hh - 1, j >> 1) * hw + Math.min(hw - 1, i >> 1)), k = 3 * (j * w + i); col[k] += B[q] * 0.9; col[k + 1] += B[q + 1] * 0.9; col[k + 2] += B[q + 2] * 0.9; }
  // marco de la ventanilla (plano desde la cabina)
  if (P.ventanilla > 0) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = (i / w - 0.5) / 0.4, v = (j / h - 0.47) / 0.27, r = Math.pow(Math.abs(u), 2.4) + Math.pow(Math.abs(v), 2.4), k = 3 * (j * w + i);
    if (r > 1) { const pared = r < 1.2 ? mix(0.11, 0.05, (r - 1) / 0.2) : 0.032 + 0.012 * Math.sin(j / h * 6), luz = 0.02 * (1 - j / h); for (let c2 = 0; c2 < 3; c2++) col[k + c2] = mix(col[k + c2], (pared + luz) * [1, 0.96, 0.9][c2], P.ventanilla); }
    else { const ref = 0.012 * sm(0.4, 1, r) * (0.5 + 0.5 * Math.sin(u * 3 + v * 2)); for (let c2 = 0; c2 < 3; c2++) col[k + c2] += ref; } }
  // tono (ACES), color, viñeta y grano
  const out = new Uint8Array(w * h * 3), aces = x => { x = Math.max(0, x) * 1.35; return cl((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = 3 * (j * w + i); let r = col[k], g = col[k + 1], b = col[k + 2]; const y = 0.3 * r + 0.55 * g + 0.15 * b, S = 1.12; r = y + (r - y) * S; g = y + (g - y) * S; b = y + (b - y) * S;
    const vx = i / w - 0.5, vy = j / h - 0.5, vig = 1 - 0.55 * (vx * vx * 1.4 + vy * vy * 1.0), gr = (h2(i * 1.3 + t * 61, j * 0.7 - t * 17) - 0.5) * 0.012;
    out[k] = cl(Math.pow(aces(r) * vig, 1 / 2.2) + gr) * 255; out[k + 1] = cl(Math.pow(aces(g) * vig, 1 / 2.2) + gr) * 255; out[k + 2] = cl(Math.pow(aces(b) * vig, 1 / 2.2) + gr) * 255; }
  return out;
}
module.exports = { trazar, post, camara, ovalo, OV, PER, PISTA, CC, marco, aMundo, aLocal, ESC, TORRES, rio, ciudad };
