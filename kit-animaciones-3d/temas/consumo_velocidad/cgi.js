'use strict';
/* CONSUMO Y VELOCIDAD · CGI REALISTA DE DÍA (SDF / ray marching por CPU) con el acabado del tema TRÁFICO (barniz que refleja el entorno,
   luces con halo, oclusión ambiental, asfalto con grano), a PRIMERA HORA DE LA MAÑANA: sol bajo (≈ 14°) y cálido desde atrás a la
   izquierda, sombras largas hacia delante. Unidades: METROS. Ejes: X derecha de la calzada, Y arriba, Z sentido de la marcha.
   Sección (x en m):  campo y árboles < -3,5 · grava [-3,5, -2,5] · arcén izquierdo [-2,5, 0] · carriles [0, 3,5] [3,5, 7] [7, 10,5]
     · arcén derecho [10,5, 13] · grava [13, 14] · campo > 14. Línea continua en los bordes de la calzada (0,1 y 10,4), discontinua
     9 m / 12 m entre carriles, bandas sonoras transversales en los arcenes junto a las líneas de borde, hitos de arista cada 50 m.
     Sin guardarraíl ni mediana: campo de cultivo a los dos lados con filas de árboles a distintas distancias (paralaje).
   Objetos reutilizables: autovía de día de 3 carriles (suelo, sdHitos, árboles), pórtico de meta con un panel de segmentos por carril
   (P.portico = { z, on: [a0, a1, a2], textos: ['3:00', '2:30', '2:00'] }), botella de 1 l (botella()), depósito de combustible
   translúcido en corte junto al eje trasero (coche.deposito = nivel 0..1), conductor dentro con la ventanilla bajada (coche.conductor),
   barras 3D (barra()), líneas de corriente de aire y capas de aire (en post: P.lineas, P.capas).
   API: trazar(P, w, h, filas, t) -> {col, depth} (lineal, HDR) · post(P, w, h, col, depth, t) -> Uint8 RGB · camara(P, w, h)
   P = { pos, mira, fov, arriba, coches: [{ x, z, yaw, color, E, deposito, conductor }], objs: [objeto], portico, meta: z, blurZ,
         lineas: [{ pts, col, a, px }], capas: [{ tris, col, a }], particulas: [...], pajaros: [...] } */
const CO = require('../reventon/coche.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a)), nrm = a => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const h2 = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453), h1 = x => fract(Math.sin(x * 91.3 + 7.1) * 43758.5453);
function n2(x, y) { const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  return mix(mix(h2(ix, iy), h2(ix + 1, iy), fx), mix(h2(ix, iy + 1), h2(ix + 1, iy + 1), fx), fy); }
const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * n2(x, y); n += a; a *= 0.5; x *= 2.03; y *= 2.03; } return s / n; };
function box3(dx, dy, dz) { const mx = dx > 0 ? dx : 0, my = dy > 0 ? dy : 0, mz = dz > 0 ? dz : 0; return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(dx, dy, dz), 0); }
const rbox = (x, y, z, bx, by, bz, r) => box3(Math.abs(x) - bx + r, Math.abs(y) - by + r, Math.abs(z) - bz + r) - r;
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);

// ============================================================================ luz de primera hora
const SOL = nrm([-0.62, 0.25, -0.55]);                       // ≈ 14° sobre el horizonte, desde atrás a la izquierda: sombras largas hacia delante-derecha
const SOLC = [3.3, 2.45, 1.55], CIELOAMB = [0.3, 0.38, 0.55], NIEBLA = [0.8, 0.74, 0.68], REBOTE = [0.24, 0.2, 0.15];
const SOLH = nrm([SOL[0], 0, SOL[2]]);
function cielo(d) { const y = Math.max(d[1], -0.02), k = Math.pow(cl(y), 0.5), hs = Math.max(0, dot(nrm([d[0], 0, d[2]]), SOLH));
  let c = [mix(0.95, 0.24, k), mix(0.78, 0.42, k), mix(0.62, 0.78, k)];                    // horizonte melocotón, cénit azul
  c = add(c, mul([0.35, 0.16, 0.02], Math.pow(hs, 3) * (1 - k)));                          // el lado del sol, más cálido
  const s = Math.max(dot(d, SOL), 0); c = add(c, mul([1.0, 0.82, 0.55], Math.pow(s, 3000) * 60 + Math.pow(s, 200) * 0.9 + Math.pow(s, 10) * 0.25));
  if (d[1] > 0.012) { const tc = 1600 / d[1], qx = d[0] * tc, qz = d[2] * tc, n = fbm(qx * 0.0009 + 3, qz * 0.0009 - 1, 5), a = sm(0.58, 0.78, n) * sm(0.012, 0.09, d[1]) * 0.8;   // cirros y cúmulos sueltos
    if (a > 0) { const lit = 0.8 + 0.4 * sm(0.55, 0.85, fbm(qx * 0.0009 + 3.4, qz * 0.0009 - 0.7, 3)), nc = mul([1.12, 0.98, 0.86], lit * (0.85 + 0.3 * Math.pow(hs, 2))); c = [mix(c[0], nc[0], a), mix(c[1], nc[1], a), mix(c[2], nc[2], a)]; } }
  return c; }
function colina(d) { const az = Math.atan2(d[0], d[2]), e = Math.asin(cl(d[1], -1, 1));
  const H = 0.008 + 0.03 * fbm(az * 2.2 + 5, 0.3, 4) * (0.6 + 0.4 * Math.sin(az * 1.3 + 1)), H2 = 0.004 + 0.016 * fbm(az * 4.1 - 2, 1.7, 3);
  if (e > H) return null; const lejos = e > H2 ? 1 : 0, kk = cl((H - e) / 0.02), v = fbm(az * 60, e * 60, 3), arb = h2(Math.floor(az * 420), Math.floor(e * 420)) > 0.72 ? 0.62 : 1;
  let c = lejos ? [0.42, 0.42, 0.36] : [0.4, 0.4, 0.24]; c = mul(c, (0.7 + 0.5 * v) * arb * (0.85 + 0.25 * kk));
  const k = lejos ? 0.7 : 0.55; return [mix(c[0], NIEBLA[0], k), mix(c[1], NIEBLA[1], k), mix(c[2], NIEBLA[2], k)]; }

// ============================================================================ suelo
const CARRIL = [1.75, 5.25, 8.75];                            // centros de los tres carriles (izquierdo, central, derecho)
/* Suelo en (x, z) visto con un píxel de fx × fz metros. Devuelve { alb, spec, rough, tipo } */
function suelo(x, z, fx, fz, P) {
  const g1 = fbm(x * 0.9, z * 0.9, 3), g2 = n2(x * 7.3, z * 7.3);
  let alb, spec = 0.05, rough = 8, tipo = 'asfalto';
  if (x > -2.5 && x < 13) {
    const arcen = x < 0 || x > 10.5, base = arcen ? 0.125 : 0.095, v = (0.85 + 0.25 * g1) * (fx > 0.04 ? 1 : 0.88 + 0.24 * n2(x * 55, z * 55)) * (0.94 + 0.12 * n2(x * 3.1 + 7, z * 0.6));
    alb = [base * v, base * v * 0.99, base * v * 1.02]; spec = 0.25; rough = 14;
    if (!arcen) { const u = fract(x / 3.5), rodada = Math.exp(-Math.pow((u - 0.28) / 0.08, 2)) + Math.exp(-Math.pow((u - 0.72) / 0.08, 2)); alb = mul(alb, 1 - 0.12 * rodada); }
    const linea = (xc, ancho) => { const a = Math.max(ancho, fx); return sm(a * 0.5 + fx * 0.5, a * 0.5 - fx * 0.5, Math.abs(x - xc)) * Math.min(1, ancho / a); };
    let m = linea(0.12, 0.15) + linea(10.38, 0.2);
    { const per = 21, f = ((z % per) + per) % per, on = fz > 6 ? 9 / 21 : (fz > 0.3 ? cl((Math.min(f + fz / 2, 9) - Math.max(f - fz / 2, 0)) / fz) : (f < 9 ? 1 : 0)); m += (linea(3.5, 0.15) + linea(7.0, 0.15)) * on; }
    // bandas sonoras: estrías transversales de 15 cm cada 30 cm junto a las líneas de borde (dentro del arcén)
    const enBanda = (x > -0.5 && x < -0.12) || (x > 10.52 && x < 10.9);
    if (enBanda) { const b = fz > 0.25 ? 0.5 : (fz > 0.03 ? 0.5 + 0.5 * (cl(1 - fz / 0.25) * (fract(z / 0.3) < 0.5 ? 1 : -1)) : (fract(z / 0.3) < 0.5 ? 1 : 0)); alb = mul(alb, 0.75 + 0.5 * b); }
    if (P && P.meta != null) { const dz = z - P.meta; if (Math.abs(dz) < 0.6 && x > 0 && x < 10.5) { const ch = fz > 0.4 ? 0.5 : ((Math.floor(x / 0.6) + Math.floor((dz + 0.6) / 0.6)) & 1); const b = mix(0.06, 0.78, ch); m = 0; alb = [b, b, b]; spec = 0.35; } }
    if (m > 0) { const b = 0.74 * (0.9 + 0.1 * g2); alb = alb.map(c => mix(c, b, cl(m))); spec = mix(spec, 0.4, cl(m)); }
  }
  else if ((x > -3.5 && x <= -2.5) || (x >= 13 && x < 14)) { tipo = 'grava'; const piedra = fx > 0.03 ? 0.5 : h2(Math.floor(x * 30), Math.floor(z * 30));
    alb = [mix(0.3, 0.38, piedra), mix(0.27, 0.33, piedra), mix(0.21, 0.25, piedra)].map(c => c * (0.8 + 0.3 * g1)); }
  else { tipo = 'campo';   // parcelas de cultivo (cereal verde, rastrojo dorado, tierra arada) con surcos paralelos a la carretera
    const lado = x < 0 ? -1 : 1, ax = Math.abs(x - (lado < 0 ? -3.5 : 14)), pi = Math.floor(ax / 70 + 0.3 * n2(z * 0.004, lado)), pj = Math.floor(z / 160 + 0.5 * n2(ax * 0.01, lado * 3)), tp = h2(pi * 3 + lado, pj), k0 = fbm(x * 0.05, z * 0.05, 3);
    const surco = fx > 0.35 ? 0.5 : 0.5 + 0.5 * Math.sin(ax * 2 * Math.PI / 0.7) * cl(1 - fx / 0.35), mata = fx > 0.05 ? 0.5 : n2(x * 9, z * 9), fino = fx > 0.015 ? 0.5 : n2(x * 40, z * 40);
    let base; if (tp < 0.42) base = [0.17, 0.25, 0.07]; else if (tp < 0.78) base = [0.48, 0.38, 0.17]; else base = [0.27, 0.19, 0.12];
    const kk = (0.75 + 0.35 * k0) * (0.86 + 0.18 * surco) * (0.9 + 0.12 * mata) * (0.95 + 0.1 * fino); alb = base.map(c => c * kk);
    if (ax < 2.5) { const hb = sm(2.5, 0.4, ax); alb = alb.map((c, i) => mix(c, [0.24, 0.24, 0.1][i] * (0.8 + 0.4 * mata), hb)); }   // borde de hierba
    spec = 0.04; rough = 6; }
  return { alb, spec, rough, tipo };
}

// ============================================================================ objetos fijos de la autovía (SDF en metros)
function sdHitos(x, y, z) { const zz = ((z % 50) + 50) % 50 - 25, xs = x < 5 ? x + 2.75 : x - 13.25; return box3(Math.abs(xs) - 0.06, Math.abs(y - 0.525) - 0.525, Math.abs(zz) - 0.05) - 0.015; }
// filas de árboles en el campo (encinas y chopos), repetición por celdas de 26 m con hueco y desplazamiento al azar
const FILAS = [{ x: -22, j: 4, p: 0.55 }, { x: -46, j: 8, p: 0.65 }, { x: -95, j: 14, p: 0.8 }, { x: 31, j: 5, p: 0.5 }, { x: 58, j: 9, p: 0.7 }, { x: 120, j: 16, p: 0.85 }];
const CELDA = 26;
function arbolEn(F, i, fi) { const r = h2(i * 1.37 + fi * 11.1, fi * 3.3); if (r > F.p) return null; const cx = F.x + (h2(i * 2.1, fi * 5.7) - 0.5) * F.j, cz = (i + 0.5) * CELDA + (h2(i * 4.3, fi) - 0.5) * 12, chopo = h2(i * 9.1, fi * 2.2) < 0.35;
  return { cx, cz, chopo, hc: chopo ? 9 + 4 * h2(i, fi * 7) : 4.2 + 2.2 * h2(i * 3, fi), rc: chopo ? 1.7 : 2.6 + 1.4 * h2(i * 5, fi * 2) }; }
function sdFila(fi, x, y, z) { const F = FILAS[fi], i0 = Math.floor(z / CELDA); let d = 1e9;
  for (let k = -1; k <= 1; k++) { const A = arbolEn(F, i0 + k, fi); if (!A) continue; const dx = x - A.cx, dz = z - A.cz, hor = Math.hypot(dx, dz);
    if (hor > A.rc + 4) { d = Math.min(d, hor - A.rc - 3); continue; }
    const tr = Math.max(hor - 0.22 + 0.05 * y / A.hc, y - A.hc * (A.chopo ? 0.35 : 0.55), -y);
    let co; if (A.chopo) co = Math.hypot(dx / A.rc, (y - A.hc * 0.6) / (A.hc * 0.45), dz / A.rc) * Math.min(A.rc, A.hc * 0.45) - Math.min(A.rc, A.hc * 0.45);
    else co = Math.hypot(dx / A.rc, (y - A.hc) / (A.rc * 0.72), dz / A.rc) * A.rc * 0.72 - A.rc * 0.72;
    if (co < 0.8) co += 0.45 * (fbm(x * 1.3 + fi, y * 1.3 + z * 0.9, 3) - 0.5);
    d = Math.min(d, tr, co * 0.75); }
  return d; }
// pórtico de meta: dos postes fuera de los arcenes, viga en celosía a 7 m y tres paneles (uno por carril) que miran a los coches que llegan
const PORT = { x0: -3.2, x1: 13.7, y: 7.0, panelY: 5.75, panelW: 2.7, panelH: 1.25 };
function sdPortico(P, x, y, z) { const zz = z - P.portico.z;
  const postes = Math.min(rbox(x - PORT.x0, y - PORT.y / 2, zz, 0.2, PORT.y / 2, 0.2, 0.04), rbox(x - PORT.x1, y - PORT.y / 2, zz, 0.2, PORT.y / 2, 0.2, 0.04));
  const xm = (PORT.x0 + PORT.x1) / 2, hx = (PORT.x1 - PORT.x0) / 2 + 0.2;
  let viga = Math.min(rbox(x - xm, y - PORT.y - 0.45, zz - 0.35, hx, 0.06, 0.06, 0.02), rbox(x - xm, y - PORT.y + 0.45, zz - 0.35, hx, 0.06, 0.06, 0.02), rbox(x - xm, y - PORT.y - 0.45, zz + 0.35, hx, 0.06, 0.06, 0.02), rbox(x - xm, y - PORT.y + 0.45, zz + 0.35, hx, 0.06, 0.06, 0.02));
  { const u = fract((x - xm) / 0.9) - 0.5, diag = Math.abs(u * 0.9 - (y - PORT.y) * 0.9 / 0.9 * 0.5 * (Math.floor((x - xm) / 0.9) % 2 ? 1 : -1)) - 0.03; viga = Math.min(viga, Math.max(diag, Math.abs(y - PORT.y) - 0.45, Math.abs(Math.abs(zz) - 0.35) - 0.03, Math.abs(x - xm) - hx)); }
  let pan = 1e9; for (const cx of CARRIL) { pan = Math.min(pan, rbox(x - cx, y - PORT.panelY, zz + 0.05, PORT.panelW / 2, PORT.panelH / 2, 0.11, 0.03), box3(Math.abs(x - cx) - 0.05, Math.abs(y - (PORT.panelY + PORT.y - 0.45) / 2) - (PORT.y - 0.45 - PORT.panelY) / 2, Math.abs(zz) - 0.04)); }
  return Math.min(postes, viga, pan); }
// display de 7 segmentos: ¿está encendido el punto (u, v) del texto? u, v en [0,1] dentro del área de cifras del panel
const SEG = { '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg' };
function segmentos(txt, u, v) {   // devuelve [encendido 0..1 (segmento), apagado (contorno tenue de los segmentos apagados)]
  const n = txt.length, anchos = [...txt].map(c => c === ':' ? 0.35 : 1), tot = anchos.reduce((a, b) => a + b, 0); let x0 = 0;
  for (let i = 0; i < n; i++) { const w = anchos[i] / tot; if (u >= x0 && u < x0 + w) { const lu = (u - x0) / w, c = txt[i];
      if (c === ':') { const on = Math.min(Math.hypot((lu - 0.5) * 0.35 * 2.2, v - 0.32), Math.hypot((lu - 0.5) * 0.35 * 2.2, v - 0.68)) < 0.07 ? 1 : 0; return [on, 0]; }
      const X = (lu - 0.14) / 0.72, Y = v, t = 0.085, segs = { a: [0.5, 0.1, 0], b: [0.95, 0.3, 1], c: [0.95, 0.7, 1], d: [0.5, 0.9, 0], e: [0.05, 0.7, 1], f: [0.05, 0.3, 1], g: [0.5, 0.5, 0] };
      let on = 0, off = 0; for (const k in segs) { const [sx, sy, vert] = segs[k], dx = Math.abs(X - sx) * (vert ? 1 : 0.6), dy = Math.abs(Y - sy) * (vert ? 0.62 : 1), dd = vert ? Math.max(dx * 2.6 - t * 1.25, dy - 0.17 + Math.max(0, dx * 2.6 - t * 1.25)) : Math.max(dy - t / 2, dx - 0.36 + Math.max(0, dy - t / 2)), s = sm(0.012, -0.008, dd + Math.abs(dx - dy) * 0.0);
        if (SEG[c].includes(k)) on = Math.max(on, s); else off = Math.max(off, s); }
      return [on, off]; } x0 += w; }
  return [0, 0]; }

// ============================================================================ objetos sueltos: botella de 1 l, barra 3D (en coordenadas del mundo)
/* Botella de PET de 1 litro sin etiqueta: 8,6 cm de diámetro, 28 cm de alto, hombro redondeado, cuello y tapón. Cuerpo hueco (cáscara de
   2 mm) con líquido ámbar hasta el nivel n (0..1 del cuerpo). La botella está en (x, z) del suelo, con altura extra y (caída) e inclinación. */
const BOT = { r: 0.043, h: 0.28, cuello: 0.014, tapon: 0.016 };
function perfilBotella(y) {   // radio exterior a la altura y (0 = base)
  if (y < 0.012) return BOT.r * (0.86 + 0.14 * sm(0, 0.012, y));
  if (y < 0.18) return BOT.r * (1 - 0.035 * Math.exp(-Math.pow((y - 0.09) / 0.01, 2)) - 0.035 * Math.exp(-Math.pow((y - 0.135) / 0.01, 2)));
  if (y < 0.245) { const k = sm(0.18, 0.245, y); return mix(BOT.r, BOT.cuello, k); }
  return BOT.cuello; }
function sdBotella(lx, ly, lz) { const r = Math.hypot(lx, lz); if (ly < -0.01 || ly > BOT.h + 0.01) return Math.max(Math.abs(ly - BOT.h / 2) - BOT.h / 2, r - BOT.r); return Math.max((r - perfilBotella(cl(ly, 0, BOT.h - 0.022))) * 0.85, -ly, ly - (BOT.h - 0.022)); }
function sdTapon(lx, ly, lz) { return rbox(lx, ly - (BOT.h - 0.011), lz, BOT.tapon, 0.011, BOT.tapon, 0.003); }
function botella(x, z, op = {}) { const y0 = op.y || 0, inc = op.inc || 0, nv = op.nivel == null ? 0.82 : op.nivel, ci = Math.cos(inc), si = Math.sin(inc);
  const L = (q) => { let lx = q[0] - x, ly = q[1] - y0, lz = q[2] - z; const ny = ly * ci + lx * si, nx = lx * ci - ly * si; return [nx, ny, lz]; };
  const yliq = 0.006 + (0.2 - 0.006) * nv;
  return [
    { tipo: 'vidrio', f: q => { const l = L(q); return Math.abs(sdBotella(l[0], l[1], l[2])) - 0.0012; }, caja: [x - 0.06, y0 - 0.02, z - 0.06, x + 0.06, y0 + 0.31, z + 0.06], tinte: [0.93, 0.95, 0.96], ior: 1 },
    { tipo: 'liquido', f: q => { const l = L(q); return Math.abs(Math.max(sdBotella(l[0], l[1], l[2]) + 0.002, l[1] - yliq)) - 0.0006; }, caja: [x - 0.06, y0 - 0.02, z - 0.06, x + 0.06, y0 + 0.24, z + 0.06], tinte: [0.97, 0.66, 0.2] },
    { tipo: 'opaco', f: q => { const l = L(q); return sdTapon(l[0], l[1], l[2]); }, caja: [x - 0.03, y0 + 0.24, z - 0.03, x + 0.03, y0 + 0.3, z + 0.03], mat: () => ({ alb: [0.85, 0.85, 0.82], spec: 0.6, rough: 60, coat: 0.3 }) }]; }
/* Barra 3D sin cifras: prisma de base b × b y altura h que nace del suelo, color en degradado vertical de c0 a c1, cantos suaves. */
function barra(x, z, b, h, c0, c1) { if (h < 0.01) return []; return [{ tipo: 'opaco', f: q => rbox(q[0] - x, q[1] - h / 2, q[2] - z, b / 2, h / 2, b / 2, 0.06),
  caja: [x - b / 2 - 0.05, -0.01, z - b / 2 - 0.05, x + b / 2 + 0.05, h + 0.05, z + b / 2 + 0.05], mat: q => { const k = cl(q[1] / Math.max(h, 0.01)); return { alb: [mix(c0[0], c1[0], k), mix(c0[1], c1[1], k), mix(c0[2], c1[2], k)], spec: 1.4, rough: 140, coat: 0.7 }; } }]; }

// ============================================================================ coches: marco local, depósito en corte y conductor
function marcoCoche(c) { const cy = Math.cos(c.yaw || 0), sy = Math.sin(c.yaw || 0), f = [sy, 0, cy], r = [cy, 0, -sy], u = [0, 1, 0]; return { o: [c.x, 0.55, c.z], r, u, f, H: 0.55 }; }
const aLocal = (M, q) => { const v = sub(q, M.o); return [dot(v, M.r), dot(v, M.u) + M.H, dot(v, M.f)]; };
const aMundo = (M, l) => add(M.o, add(add(mul(M.r, l[0]), mul(M.u, l[1] - M.H)), mul(M.f, l[2])));
const dirLocal = (M, d) => [dot(d, M.r), dot(d, M.u), dot(d, M.f)], dirMundo = (M, l) => add(add(mul(M.r, l[0]), mul(M.u, l[1])), mul(M.f, l[2]));
// depósito (en coordenadas del coche): bajo los asientos traseros, delante del eje trasero; caja redondeada de 0,9 × 0,26 × 0,55 m (≈ 50 l)
const DEP = { x: 0, y: 0.36, z: -0.62, hx: 0.68, hy: 0.13, hz: 0.275, r: 0.05 };
const CORTE = { y0: 0.13, y1: 0.98, z0: -1.12, z1: -0.08 };   // ventana del corte en el lateral (las dos caras), por encima de los bajos
const sdDep = (x, y, z) => rbox(x - DEP.x, y - DEP.y, z - DEP.z, DEP.hx, DEP.hy, DEP.hz, DEP.r);
// habitáculo hueco con la ventanilla del conductor (delantera izquierda) bajada, asiento, volante y conductor con prisa (inclinado, las dos manos arriba)
const CAB = { x: 0.74, y0: 0.62, y1: 1.36, z0: -1.35, z1: 0.95 };
function sdConductor(x, y, z, ag) {   // ag: 0..1 agitación (cabeza adelantada y que mira al frente/al lado)
  const px = x + 0.38, lean = 0.1 + 0.06 * ag;
  const asiento = Math.min(rbox(px, y - 0.55, z + 0.12, 0.25, 0.07, 0.26, 0.05), rbox(px, y - 0.92, z + 0.47 - (y - 0.62) * 0.18, 0.24, 0.36, 0.06, 0.05));
  const torso = rbox(px, y - 0.93, z + 0.22 - lean - (y - 0.93) * 0.3, 0.19, 0.24, 0.11, 0.09);
  const hz = -0.05 + lean * 1.7, cuello = Math.hypot(px, z - hz + 0.06) - 0.05 + 0 * y, cab = Math.hypot(px / 1.0, (y - 1.27) / 1.12, (z - hz) / 1.08) - 0.1;
  const brazos = Math.min(capsula(px + 0.17, y, z, [0, 1.12, 0.22 - lean], [0.05, 0.98, 0.52], 0.045), capsula(px - 0.17, y, z, [0, 1.12, 0.22 - lean], [-0.05, 0.98, 0.52], 0.045),
    capsula(px + 0.17, y, z, [0.05, 0.98, 0.52], [0.12, 1.02, 0.7], 0.04), capsula(px - 0.17, y, z, [-0.05, 0.98, 0.52], [-0.12, 1.02, 0.7], 0.04));
  const volante = Math.max(Math.abs(Math.hypot(px, (y - 1.0) * 0.9 + (z - 0.74) * 0.44) - 0.18) - 0.016, Math.abs((z - 0.74) * 0.9 - (y - 1.0) * 0.44) - 0.016);
  const salpic = rbox(x, y - 0.93, z - 0.95, 0.7, 0.08, 0.16, 0.05);
  let d = asiento, id = 'asiento'; const cand = [[torso, 'ropa'], [Math.max(cuello, Math.abs(y - 1.13) - 0.06), 'piel'], [cab, 'cabeza'], [brazos, 'ropa'], [volante, 'volante'], [salpic, 'salpicadero']];
  for (const [dd, k] of cand) if (dd < d) { d = dd; id = k; } return [d, id]; }
function capsula(x, y, z, a, b, r) { const pa = [x - a[0], y - a[1], z - a[2]], ba = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], h = cl(dot(pa, ba) / dot(ba, ba)); return len([pa[0] - ba[0] * h, pa[1] - ba[1] * h, pa[2] - ba[2] * h]) - r; }
let PARTE = 0, SUB = '';   // 0 carrocería, 1..4 rueda k+1, 6 cara del corte, 7 interior / conductor
function sdCoche(c, x, y, z) {
  const E = c.E || {}; let d = CO.sdCarroceria(x, y, z, E); PARTE = 0;
  if (c.deposito != null) { const cut = box3(Math.abs(z - (CORTE.z0 + CORTE.z1) / 2) - (CORTE.z1 - CORTE.z0) / 2, Math.abs(y - (CORTE.y0 + CORTE.y1) / 2) - (CORTE.y1 - CORTE.y0) / 2, Math.abs(x) - 2);
    const dd = Math.max(d, -cut); if (dd > d + 1e-5) PARTE = 6; d = dd;
    const fondo = Math.max(box3(Math.abs(x) - 0.82, Math.abs(y - 0.19) - 0.03, Math.abs(z - (CORTE.z0 + CORTE.z1) / 2) - (CORTE.z1 - CORTE.z0) / 2), 0); if (fondo < d) { d = fondo; PARTE = 6; } }
  if (c.conductor != null) { const hueco = box3(Math.abs(x) - CAB.x, Math.abs(y - (CAB.y0 + CAB.y1) / 2) - (CAB.y1 - CAB.y0) / 2, Math.abs(z - (CAB.z0 + CAB.z1) / 2) - (CAB.z1 - CAB.z0) / 2) + 0.0;
    const vent = box3(Math.abs(x + 0.85) - 0.2, Math.abs(y - 1.2) - 0.16, Math.abs(z - 0.42) - 0.5);   // ventanilla del conductor bajada
    let dc = Math.max(d, -hueco, -vent); if (dc > d + 1e-5) PARTE = 7; d = dc;
    const [dd, id] = sdConductor(x, y, z, c.conductor); if (dd < d) { d = dd; PARTE = 7; SUB = id; } }
  for (let k = 0; k < 4; k++) { const [wx, wz] = CO.RUEDAS[k]; if (Math.abs(x - wx) > 0.4 || Math.abs(z - wz) > 0.6 || y > 0.8) { const lb = Math.max(Math.abs(x - wx) - 0.25, Math.abs(z - wz) - 0.45, y - 0.75); if (lb > d) continue; }
    const dr = CO.sdRueda(k, x, y, z, E); if (dr < d) { d = dr; PARTE = k + 1; } }
  return d; }
function rayCaja(o, d, b) { let t0 = 0, t1 = 1e9; for (let k = 0; k < 3; k++) { const inv = 1 / (Math.abs(d[k]) > 1e-12 ? d[k] : 1e-12); let ta = (b[k] - o[k]) * inv, tb = (b[k + 3] - o[k]) * inv; if (ta > tb) { const q = ta; ta = tb; tb = q; } t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return null; } return [t0, t1]; }
function marchar(f, o, d, t0, t1, eps, n = 140) { let t = t0; for (let i = 0; i < n && t < t1; i++) { const s = f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (s < eps) return t; t += Math.max(s * 0.85, eps * 0.5); } return -1; }
function normalDe(f, q, e) { const a = f(q[0] + e, q[1], q[2]) - f(q[0] - e, q[1], q[2]), b = f(q[0], q[1] + e, q[2]) - f(q[0], q[1] - e, q[2]), c = f(q[0], q[1], q[2] + e) - f(q[0], q[1], q[2] - e); return nrm([a, b, c]); }
function rayoCoche(c, o, d, tmax, eps) { const M = c.M, lo = aLocal(M, o), ld = dirLocal(M, d), b = rayCaja(lo, ld, CO.CAJA); if (!b || b[0] > tmax) return -1;
  return marchar((x, y, z) => sdCoche(c, x, y, z), lo, ld, Math.max(b[0], 0), Math.min(b[1], tmax), eps, 160); }
// objetos ligados al coche (depósito y su combustible), pasados al mundo
function objsCoche(c) { if (c.deposito == null) return []; const M = c.M, nv = cl(c.deposito), L = q => aLocal(M, q), yl = DEP.y - DEP.hy + 0.012 + (2 * DEP.hy - 0.024) * nv;
  const caja = (() => { const pts = []; for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) pts.push(aMundo(M, [DEP.x + sx * (DEP.hx + 0.03), DEP.y + sy * (DEP.hy + 0.03), DEP.z + sz * (DEP.hz + 0.03)]));
    return [0, 1, 2].map(k => Math.min(...pts.map(p => p[k]))).concat([0, 1, 2].map(k => Math.max(...pts.map(p => p[k])))); })();
  const out = [{ tipo: 'deposito', f: q => { const l = L(q); return Math.abs(sdDep(l[0], l[1], l[2])) - 0.003; }, caja, tinte: [0.9, 0.9, 0.86] }];
  if (nv > 0.01) out.push({ tipo: 'liquido', f: q => { const l = L(q); return Math.abs(Math.max(sdDep(l[0], l[1], l[2]) + 0.005, l[1] - yl)) - 0.0008; }, caja, tinte: [0.96, 0.62, 0.18] });
  return out; }

// ============================================================================ escena estática acotada por cajas
const ESTAT = [
  { f: sdHitos, caja: (z0, z1) => [[-2.85, 0, z0, -2.65, 1.12, z1], [13.15, 0, z0, 13.35, 1.12, z1]], m: 'hito' },
  ...FILAS.map((F, fi) => ({ f: (x, y, z) => sdFila(fi, x, y, z), caja: (z0, z1) => [[F.x - F.j / 2 - 4.5, 0, z0 - 20, F.x + F.j / 2 + 4.5, 14, z1 + 20]], m: 'arbol', lejos: Math.abs(F.x) > 80 }))];
function sombraSol(P, q, saltar) {   // 1 = al sol
  let s = 1; const d = SOL;
  for (const c of P.coches) { if (c === saltar) continue; const M = c.M, lo = aLocal(M, q), ld = dirLocal(M, d), b = rayCaja(lo, ld, CO.CAJA); if (!b) continue;
    let t = Math.max(b[0], 0.02); for (let i = 0; i < 48 && t < b[1]; i++) { const h = sdCoche(c, lo[0] + ld[0] * t, lo[1] + ld[1] * t, lo[2] + ld[2] * t); if (h < 0.002) return 0; s = Math.min(s, 10 * h / t); t += Math.max(h, 0.02); } }
  for (const o of P.objs) { const b = rayCaja(q, d, o.caja); if (!b) continue; let t = Math.max(b[0], 0.004), k = o.tipo === 'opaco' ? 1 : (o.tipo === 'liquido' ? 0.55 : 0.12);
    for (let i = 0; i < 40 && t < b[1]; i++) { const h = o.f([q[0] + d[0] * t, q[1] + d[1] * t, q[2] + d[2] * t]); if (h < 0.001) { s *= 1 - k; break; } t += Math.max(h, 0.002); } }
  if (P.portico) { const b = rayCaja(q, d, [PORT.x0 - 0.3, 0, P.portico.z - 0.6, PORT.x1 + 0.3, PORT.y + 0.6, P.portico.z + 0.6]); if (b) { let t = Math.max(b[0], 0.02);
    for (let i = 0; i < 60 && t < b[1]; i++) { const h = sdPortico(P, q[0] + d[0] * t, q[1] + d[1] * t, q[2] + d[2] * t); if (h < 0.003) return 0; s = Math.min(s, 8 * h / t); t += Math.max(h, 0.03); } } }
  for (const e of ESTAT) { if (e.lejos) continue; for (const bx of e.caja(q[2] - 45, q[2] + 8)) { const b = rayCaja(q, d, bx); if (!b) continue; let t = Math.max(b[0], 0.02);
    for (let i = 0; i < 40 && t < b[1]; i++) { const h = e.f(q[0] + d[0] * t, q[1] + d[1] * t, q[2] + d[2] * t); if (h < 0.002) return 0; s = Math.min(s, 6 * h / t); t += Math.max(h, 0.05); } } }
  return cl(s); }
function aoSuelo(P, q) { let k = 1; for (const c of P.coches) { const dx = q[0] - c.x, dz = q[2] - c.z; if (dx * dx + dz * dz > 30) continue; const l = aLocal(c.M, [q[0], 0, q[2]]);
  const d = box3(Math.abs(l[0]) - 0.82, 0, Math.abs(l[2]) - 2.0); k *= 1 - 0.75 * sm(0.62, -0.15, d); }
  for (const o of P.objs) if (o.tipo !== 'liquido') { const cx = (o.caja[0] + o.caja[3]) / 2, cz = (o.caja[2] + o.caja[5]) / 2, rx = (o.caja[3] - o.caja[0]) / 2, rz = (o.caja[5] - o.caja[2]) / 2, dd = box3(Math.abs(q[0] - cx) - rx, 0, Math.abs(q[2] - cz) - rz);
    if (o.caja[1] < 0.02) k *= 1 - (o.tipo === 'opaco' ? 0.5 : 0.25) * sm(Math.min(rx, rz) * 1.2 + 0.02, -0.005, dd); }
  return k; }
function entorno(r) { if (r[1] >= 0) { const hc = colina(r); return hc || cielo(r); } const k = cl(-r[1] * 3); return [mix(0.46, 0.14, k), mix(0.42, 0.13, k), mix(0.36, 0.12, k)]; }

// ============================================================================ sombreado
function luzDifusa(P, q, n, alb, ao, spec, rough, d) {
  const ndl = Math.max(dot(n, SOL), 0), sh = ndl > 0 ? sombraSol(P, add(q, mul(n, 0.01)), null) : 0, sky = 0.5 + 0.5 * n[1];
  const col = alb.map((a, k) => a * (SOLC[k] * ndl * sh * 0.85 + CIELOAMB[k] * sky * ao * 1.1 + REBOTE[k] * (0.5 - 0.5 * n[1]) * ao));
  if (spec) { const hv = nrm(add(SOL, mul(d, -1))), sp = Math.pow(Math.max(dot(n, hv), 0), rough || 40) * spec * sh * ndl; for (let k = 0; k < 3; k++) col[k] += sp * SOLC[k] * 0.6; }
  return { col, sh }; }
function sombrearCoche(P, c, q, d) {
  const M = c.M, l = aLocal(M, q), f = (x, y, z) => sdCoche(c, x, y, z); f(l[0], l[1], l[2]); const parte = PARTE, sub2 = SUB, nl = normalDe(f, l, 0.0025), n = nrm(dirMundo(M, nl)), E = c.E || {};
  let m; if (parte === 0) m = CO.material(CO.C.id, l[0], l[1], l[2], nl, Object.assign({}, E, { color: c.color || E.color }));
  else if (parte === 6) m = Math.abs(l[0]) > 0.7 && Math.abs(nl[0]) > 0.6 ? { alb: [0.16, 0.16, 0.17], spec: 0.3, rough: 20, coat: 0 } : { alb: [0.22, 0.22, 0.23], spec: 0.2, rough: 15, coat: 0 };   // caras del corte: chapa y bajos en gris
  else if (parte === 7) m = ({ asiento: { alb: [0.04, 0.04, 0.045], spec: 0.2, rough: 12 }, ropa: { alb: [0.08, 0.12, 0.2], spec: 0.1, rough: 8 }, piel: { alb: [0.55, 0.36, 0.26], spec: 0.25, rough: 20 },
    cabeza: l[1] > 1.3 || nl[2] < -0.3 ? { alb: [0.06, 0.04, 0.03], spec: 0.3, rough: 30 } : { alb: [0.58, 0.38, 0.27], spec: 0.25, rough: 24 }, volante: { alb: [0.03, 0.03, 0.03], spec: 0.4, rough: 30 }, salpicadero: { alb: [0.05, 0.05, 0.055], spec: 0.2, rough: 20 } })[sub2] || { alb: [0.06, 0.06, 0.06], spec: 0.1, rough: 10 };
  else m = CO.materialRueda(parte - 1, l[0], l[1], l[2], E);
  let ao = 1; { let o = 0, wgt = 1; for (let i = 1; i <= 4; i++) { const hh = 0.045 * i, dd = f(l[0] + nl[0] * hh, l[1] + nl[1] * hh, l[2] + nl[2] * hh); o += (hh - dd) * wgt; wgt *= 0.55; } ao = cl(1 - 3.2 * o, 0.25, 1); }
  ao *= mix(0.55, 1, cl(q[1] / 0.45 + 0.3 * n[1])); if (parte === 7) ao *= 0.45;
  const { col, sh } = luzDifusa(P, q, n, m.alb, ao, m.spec, m.rough, d);
  const rd = dot(d, n), r = sub(d, mul(n, 2 * rd)), fres = Math.pow(1 - Math.max(0, -rd), 5), kr = (m.coat || 0) * (0.04 + 0.9 * fres) * (m.vidrio ? 1.4 : 1);
  if (kr > 0.005) { const env = entorno(r); for (let k = 0; k < 3; k++) col[k] = col[k] * (1 - kr * 0.6) + env[k] * kr * ao; }
  if (m.emit) for (let k = 0; k < 3; k++) col[k] += m.emit[k];
  return col; }
function sombrearPortico(P, q, d) { const f = (x, y, z) => sdPortico(P, x, y, z), n = normalDe(f, q, 0.004), zz = q[2] - P.portico.z; let alb = [0.55, 0.57, 0.6], spec = 1.0, rough = 40, emit = null;
  const lane = CARRIL.findIndex(cx => Math.abs(q[0] - cx) < PORT.panelW / 2 + 0.01), enPanel = lane >= 0 && Math.abs(q[1] - PORT.panelY) < PORT.panelH / 2 + 0.01 && Math.abs(zz + 0.05) < 0.13;
  if (enPanel) { alb = [0.03, 0.03, 0.035]; spec = 0.5; rough = 60;
    if (n[2] < -0.7) { const u = (q[0] - CARRIL[lane]) / PORT.panelW + 0.5, v = (PORT.panelY + PORT.panelH / 2 - q[1]) / PORT.panelH, borde = u < 0.035 || u > 0.965 || v < 0.06 || v > 0.94;
      const COLS = [[1.8, 0.12, 0.08], [1.6, 1.15, 0.12], [0.15, 0.4, 1.6]], on = P.portico.on ? P.portico.on[lane] : 0;
      if (borde) { alb = [0.06, 0.06, 0.065]; emit = COLS[lane].map(c => c * (0.18 + 1.1 * on)); }
      else { const uu = (u - 0.1) / 0.8, vv = (v - 0.16) / 0.68; if (uu > 0 && uu < 1 && vv > 0 && vv < 1) { const [s1, s0] = segmentos(P.portico.textos[lane], uu, vv); const led = [3.4, 2.4, 1.0];
          if (s1 > 0 || s0 > 0) { emit = led.map(c => c * (s1 * on * 1.25 + (s0 + s1 * (1 - on)) * 0.025)); alb = [0.05, 0.045, 0.04]; } } } } }
  else if (Math.abs(q[1] - PORT.y) < 0.55 || q[1] > PORT.y) { alb = [0.6, 0.62, 0.64]; spec = 1.3; rough = 60; }
  const { col } = luzDifusa(P, q, n, alb, 1, spec, rough, d); const rd = dot(d, n), r = sub(d, mul(n, 2 * rd)), env = entorno(r), kr = enPanel ? 0.05 : 0.12; for (let k = 0; k < 3; k++) col[k] = col[k] * (1 - kr) + env[k] * kr;
  if (emit) for (let k = 0; k < 3; k++) col[k] += emit[k];
  return col; }
function sombrearEstatico(P, e, q, d) { const n = normalDe(e.f, q, 0.004); let alb, spec = 0.1, rough = 20;
  if (e.m === 'hito') { const banda = q[1] > 0.72 && q[1] < 0.9, capta = q[1] > 0.78 && q[1] < 0.86 && n[2] < -0.5; alb = capta ? [0.9, 0.5, 0.05] : (banda ? [0.03, 0.03, 0.03] : [0.8, 0.79, 0.76]); }
  else { const tronco = q[1] < 2.2 && Math.hypot(n[0], n[2]) > 0.8 && q[1] < 3, v = fbm(q[0] * 3, q[1] * 3 + q[2] * 2, 2), luzH = sm(-0.2, 0.8, dot(n, SOL));
    alb = tronco ? [0.12, 0.09, 0.07] : [0.06 + 0.06 * v + 0.05 * luzH, 0.11 + 0.08 * v + 0.04 * luzH, 0.03 + 0.02 * v]; }
  const { col } = luzDifusa(P, q, n, alb, e.m === 'arbol' ? 0.8 : 1, spec, rough, d); return col; }

// ============================================================================ trazado de un rayo (con objetos transparentes: botellas, depósitos, líquido)
function prepararMundo(P, o) { prepararCoches(P); P.objs = (P.objs || []).concat(...P.coches.map(objsCoche)); P._objs = P.objs;
  const zc0 = o[2] - 900, zc1 = o[2] + 900; P._cajas = ESTAT.map(e => e.caja(Math.min(zc0, zc1), Math.max(zc0, zc1))); }
function rayoMundo(P, o, d, pix, prof0 = 0) {
  let T = 1e9, tipo = 0, quien = null;
  for (const c of P.coches) { const s = c.bs, vx = s[0] - o[0], vy = s[1] - o[1], vz = s[2] - o[2], tp = vx * d[0] + vy * d[1] + vz * d[2], q2 = vx * vx + vy * vy + vz * vz - tp * tp; if (q2 > s[3] * s[3] || tp + s[3] < 0) continue;
    const th = rayoCoche(c, o, d, T, Math.max(0.0012, tp * pix * 0.5)); if (th > 0 && th < T) { T = th; tipo = 2; quien = c; } }
  for (let i = 0; i < P._objs.length; i++) { const ob = P._objs[i], b = rayCaja(o, d, ob.caja); if (!b || b[0] > T) continue; const th = marchar((x, y, z) => ob.f([x, y, z]), o, d, Math.max(b[0], 0), Math.min(b[1], T), Math.max(0.0003, b[0] * pix * 0.4), 200); if (th > 0 && th < T) { T = th; tipo = 4; quien = ob; } }
  if (P.portico) { const b = rayCaja(o, d, [PORT.x0 - 0.3, -0.01, P.portico.z - 0.6, PORT.x1 + 0.3, PORT.y + 0.6, P.portico.z + 0.6]); if (b && b[0] < T) { const th = marchar((x, y, z) => sdPortico(P, x, y, z), o, d, b[0], Math.min(b[1], T), Math.max(0.002, b[0] * pix * 0.5), 160); if (th > 0 && th < T) { T = th; tipo = 5; } } }
  for (let e = 0; e < ESTAT.length; e++) for (const bx of P._cajas[e]) { const b = rayCaja(o, d, bx); if (!b || b[0] > T) continue; const th = marchar(ESTAT[e].f, o, d, b[0], Math.min(b[1], T), Math.max(0.002, b[0] * pix * 0.6), 110); if (th > 0 && th < T) { T = th; tipo = 3; quien = e; } }
  if (d[1] < -1e-6) { const tg = -o[1] / d[1]; if (tg < T) { T = tg; tipo = 1; } }
  let c, prof = 1e5;
  if (!tipo) { c = colina(d) || cielo(d); }
  else { const q = add(o, mul(d, T)); prof = T + prof0;
    if (tipo === 1) { const ay = Math.max(Math.abs(d[1]), 0.02), fpx = T * pix, fz = fpx / ay * Math.abs(d[2]) + fpx + (P.blurZ || 0), fx = fpx / ay * Math.abs(d[0]) + fpx;
      const S = suelo(q[0], q[2], fx, fz, P), sh = sombraSol(P, [q[0], 0.003, q[2]], null), ao = aoSuelo(P, q), ndl = SOL[1];
      c = S.alb.map((a, k) => a * (SOLC[k] * ndl * sh * 0.85 + CIELOAMB[k] * ao * 1.05));
      if (S.spec > 0.1) { const r = [d[0], -d[1], d[2]], hv = nrm(add(SOL, mul(d, -1))), sp = Math.pow(Math.max(hv[1], 0), 60) * S.spec * 0.3 * sh, fres = Math.pow(1 - ay, 5) * 0.14; const env = cielo(r); for (let k = 0; k < 3; k++) c[k] += sp * SOLC[k] + env[k] * fres * S.spec; } }
    else if (tipo === 2) c = sombrearCoche(P, quien, q, d);
    else if (tipo === 3) c = sombrearEstatico(P, ESTAT[quien], q, d);
    else if (tipo === 5) c = sombrearPortico(P, q, d);
    else { const ob = quien, n = normalDe((x, y, z) => ob.f([x, y, z]), q, 0.0004);
      if (ob.tipo === 'opaco') { const m = ob.mat(q, n), { col } = luzDifusa(P, q, n, m.alb, 1, m.spec, m.rough, d); const rd = dot(d, n), r = sub(d, mul(n, 2 * rd)), fres = Math.pow(1 - Math.max(0, -rd), 5), kr = (m.coat || 0) * (0.04 + 0.9 * fres);
        if (kr > 0.005) { const env = entorno(r); for (let k = 0; k < 3; k++) col[k] = col[k] * (1 - kr * 0.6) + env[k] * kr; } c = col; }
      else {   // superficie transparente: reflejo (Fresnel) + lo que hay detrás teñido; seguimos el rayo
        const rd = dot(d, n), cosi = Math.abs(rd), fres = 0.04 + 0.96 * Math.pow(1 - cosi, 5), r = sub(d, mul(n, 2 * rd));
        const nivel = (P._prof || 0); let detras = [0.5, 0.5, 0.5];
        if (nivel < 7) { P._prof = nivel + 1; const sig = rayoMundo(P, add(q, mul(d, 0.0015)), d, pix, prof0 + T); P._prof = nivel; detras = sig.c; if (prof0 === 0 && nivel === 0) prof = Math.min(prof, T); }
        let tin = ob.tinte; if (ob.tipo === 'deposito') { const blanco = luzDifusa(P, q, n, [0.75, 0.75, 0.72], 1, 0.8, 80, d).col; c = detras.map((v, k) => mix(v * tin[k], blanco[k], 0.16)); }
        else c = detras.map((v, k) => v * tin[k]);
        const env = entorno(r), ndl = Math.max(dot(n, SOL), 0), hv = nrm(add(SOL, mul(d, -1))), sp = Math.pow(Math.max(Math.abs(dot(n, hv)), 0), 900) * 40 * (ndl > 0 ? 1 : 0.3);
        const kf = ob.tipo === 'liquido' ? fres * 0.5 : fres; for (let k = 0; k < 3; k++) c[k] = c[k] * (1 - kf) + env[k] * kf + sp * SOLC[k] * 0.05; } }
    const kf = 1 - Math.exp(-(prof0 + T) / 1800); c = [mix(c[0], NIEBLA[0], kf), mix(c[1], NIEBLA[1], kf), mix(c[2], NIEBLA[2], kf)]; }
  return { c, prof };
}
function trazar(P, w, h, filas, t) {
  const C = camara(P, w, h), col = new Float32Array(w * filas.length * 3), depth = new Float32Array(w * filas.length), o = C.pos; prepararMundo(P, o); P._prof = 0;
  for (let jj = 0; jj < filas.length; jj++) { const j = filas[jj]; for (let i = 0; i < w; i++) {
    const { c, prof } = rayoMundo(P, o, C.rayo(i, j), C.pix);
    const k3 = 3 * (jj * w + i); col[k3] = c[0]; col[k3 + 1] = c[1]; col[k3 + 2] = c[2]; depth[jj * w + i] = prof;
  } }
  return { col, depth };
}
function prepararCoches(P) { for (const c of P.coches) if (!c.bs) { c.M = c.M || marcoCoche(c); const ctr = aMundo(c.M, [0, 0.7, 0]); c.bs = [ctr[0], ctr[1], ctr[2], 2.6]; } }
function camara(P, w, h) { const fwd = nrm(sub(P.mira, P.pos)), up0 = P.arriba || [0, 1, 0], rt = nrm(cross(up0, fwd)), up = cross(fwd, rt), th = Math.tan(P.fov * Math.PI / 360);
  return { pos: P.pos, fwd, rt, up, th, pix: 2 * th / h,
    rayo: (i, j) => nrm(add(add(fwd, mul(rt, ((i + 0.5) / w * 2 - 1) * th * w / h)), mul(up, (1 - (j + 0.5) / h * 2) * th))),
    proy: q => { const v = sub(q, P.pos), z = dot(v, fwd); if (z <= 1e-4) return null; return [(dot(v, rt) / z / (th * w / h) + 1) / 2 * w, (1 - dot(v, up) / z / th) / 2 * h, z]; } }; }

// ============================================================================ post: capas de aire, líneas de corriente, partículas, pájaros, resplandor, tono
function post(P, w, h, col, depth, t) {
  const C = camara(P, w, h), s = h / 1920;
  if (P.capas) for (const L of P.capas) for (const tri of L.tris) triangulo(C, w, h, col, depth, tri, L.col, L.a);
  if (P.lineas) for (const L of P.lineas) polilinea(C, w, h, col, depth, L.pts, L.col, L.a, Math.max(0.8, (L.px || 2) * s * 1.5), L.alfas);
  const parts = (P.particulas || []).map(p => ({ p, pr: C.proy(p.p) })).filter(o => o.pr).sort((a, b) => b.pr[2] - a.pr[2]);
  for (const { p, pr } of parts) { const R = Math.max(0.6 * s, p.r / pr[2] / (2 * C.th) * h); if (R > h) continue; const x0 = Math.floor(pr[0] - R * 1.6), x1 = Math.ceil(pr[0] + R * 1.6), y0 = Math.floor(pr[1] - R * 1.6), y1 = Math.ceil(pr[1] + R * 1.6);
    for (let j = Math.max(0, y0); j <= Math.min(h - 1, y1); j++) for (let i = Math.max(0, x0); i <= Math.min(w - 1, x1); i++) { const dx = (i - pr[0]) / R, dy = (j - pr[1]) / R, dd = dx * dx + dy * dy; if (dd > 2.56) continue;
      const zp = depth[j * w + i]; if (zp < pr[2] - p.r * 2) continue; const a = cl(Math.exp(-dd * 1.6) * p.a), k = 3 * (j * w + i); for (let q = 0; q < 3; q++) col[k + q] = p.add ? col[k + q] + p.col[q] * a : mix(col[k + q], p.col[q], a); } }
  if (P.pajaros) for (const b of P.pajaros) { const pr = C.proy(b.p); if (!pr) continue; const R = Math.max(1.2 * s, 0.45 / pr[2] / (2 * C.th) * h), ala = Math.sin(b.fase) * 0.6;
    for (const sg of [-1, 1]) { const a = [pr[0], pr[1]], bb = [pr[0] + sg * R * 1.6, pr[1] - R * (0.5 + ala)], cc = [pr[0] + sg * R * 2.6, pr[1] - R * (0.1 + ala * 1.4)]; seg2d(col, w, h, a, bb, [0.06, 0.05, 0.05], 0.85, Math.max(0.9, R * 0.22)); seg2d(col, w, h, bb, cc, [0.06, 0.05, 0.05], 0.85, Math.max(0.8, R * 0.16)); } }
  // resplandor (bloom) separable a media resolución: halos de las luces y del sol
  const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), B = new Float32Array(hw * hh * 3), tmp = new Float32Array(hw * hh * 3);
  for (let j = 0; j < hh; j++) for (let i = 0; i < hw; i++) { let a = 0, b = 0, c = 0, n = 0; for (let dj = 0; dj < 2; dj++) for (let di = 0; di < 2; di++) { const ii = Math.min(w - 1, i * 2 + di), jj = Math.min(h - 1, j * 2 + dj), k = 3 * (jj * w + ii); a += Math.max(0, col[k] - 1.2); b += Math.max(0, col[k + 1] - 1.2); c += Math.max(0, col[k + 2] - 1.2); n++; } const k = 3 * (j * hw + i); B[k] = a / n; B[k + 1] = b / n; B[k + 2] = c / n; }
  const Rb = Math.max(2, Math.round(hw / 80)), ker = []; for (let k = -Rb * 3; k <= Rb * 3; k++) ker.push(Math.exp(-k * k / (2 * Rb * Rb))); const ks = ker.reduce((a, b) => a + b, 0);
  for (let pass = 0; pass < 2; pass++) { const src = pass ? tmp : B, dst = pass ? B : tmp; for (let j = 0; j < hh; j++) for (let i = 0; i < hw; i++) { let a = 0, b = 0, c = 0; for (let k = 0; k < ker.length; k++) { const o = k - Rb * 3, x = pass ? i : cl(i + o, 0, hw - 1), y = pass ? cl(j + o, 0, hh - 1) : j, q = 3 * (y * hw + x); a += src[q] * ker[k]; b += src[q + 1] * ker[k]; c += src[q + 2] * ker[k]; } const q = 3 * (j * hw + i); dst[q] = a / ks; dst[q + 1] = b / ks; dst[q + 2] = c / ks; } }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = 3 * (Math.min(hh - 1, j >> 1) * hw + Math.min(hw - 1, i >> 1)), k = 3 * (j * w + i); col[k] += B[q] * 0.7; col[k + 1] += B[q + 1] * 0.7; col[k + 2] += B[q + 2] * 0.7; }
  // tono (ACES), saturación, viñeta suave, grano
  const out = new Uint8Array(w * h * 3), aces = x => { x = Math.max(0, x) * 0.6; return cl((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = 3 * (j * w + i); let r = col[k], g = col[k + 1], b = col[k + 2]; const y = 0.3 * r + 0.55 * g + 0.15 * b, S = 1.12; r = y + (r - y) * S; g = y + (g - y) * S; b = y + (b - y) * S;
    const vx = i / w - 0.5, vy = j / h - 0.5, vig = 1 - 0.28 * (vx * vx * 1.4 + vy * vy * 0.9), gr = (h2(i * 1.3 + t * 61, j * 0.7 - t * 17) - 0.5) * 0.012;
    out[k] = cl(Math.pow(aces(r) * vig, 1 / 2.2) + gr) * 255; out[k + 1] = cl(Math.pow(aces(g) * vig, 1 / 2.2) + gr) * 255; out[k + 2] = cl(Math.pow(aces(b) * vig, 1 / 2.2) + gr) * 255; }
  return out;
}
function seg2d(col, w, h, a, b, cc, al, th) { const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - th - 1)), x1 = Math.min(w - 1, Math.ceil(Math.max(a[0], b[0]) + th + 1)), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - th - 1)), y1 = Math.min(h - 1, Math.ceil(Math.max(a[1], b[1]) + th + 1));
  const vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy || 1e-6;
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const px = i + 0.5 - a[0], py = j + 0.5 - a[1], u = cl((px * vx + py * vy) / l2), dx = px - vx * u, dy = py - vy * u, dd = Math.sqrt(dx * dx + dy * dy), cov = cl(th / 2 + 0.5 - dd) * al; if (cov <= 0) continue;
    const k = 3 * (j * w + i); for (let q = 0; q < 3; q++) col[k + q] = mix(col[k + q], cc[q], cov); } }
// polilínea 3D (líneas de corriente): segmentos proyectados, con prueba de profundidad, grosor en píxeles y alfa por vértice (se desvanece en los extremos)
function polilinea(C, w, h, col, depth, pts, cc, a, th, alfas) {
  const pr = pts.map(q => C.proy(q));
  for (let s = 0; s + 1 < pr.length; s++) { const A = pr[s], B = pr[s + 1]; if (!A || !B) continue; const aa = a * (alfas ? (alfas[s] + alfas[s + 1]) / 2 : 1); if (aa < 0.01) continue;
    const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0]) - th - 1)), x1 = Math.min(w - 1, Math.ceil(Math.max(A[0], B[0]) + th + 1)), y0 = Math.max(0, Math.floor(Math.min(A[1], B[1]) - th - 1)), y1 = Math.min(h - 1, Math.ceil(Math.max(A[1], B[1]) + th + 1));
    if (x1 - x0 > w * 1.5 || y1 - y0 > h * 1.5) continue; const vx = B[0] - A[0], vy = B[1] - A[1], l2 = vx * vx + vy * vy || 1e-6;
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const px = i + 0.5 - A[0], py = j + 0.5 - A[1], u = cl((px * vx + py * vy) / l2), dx = px - vx * u, dy = py - vy * u, dd = Math.sqrt(dx * dx + dy * dy), cov = cl(th / 2 + 0.5 - dd) * aa; if (cov <= 0) continue;
      const z = mix(A[2], B[2], u); if (depth[j * w + i] < z - 0.05) continue; const k = 3 * (j * w + i); for (let q = 0; q < 3; q++) col[k + q] = col[k + q] * (1 - cov * 0.35) + cc[q] * cov; } } }
function triangulo(C, w, h, col, depth, tri, cc, a) {
  const p = tri.map(q => C.proy(q)); if (p.some(v => !v)) return; const x0 = Math.max(0, Math.floor(Math.min(p[0][0], p[1][0], p[2][0])) - 1), x1 = Math.min(w - 1, Math.ceil(Math.max(p[0][0], p[1][0], p[2][0])) + 1), y0 = Math.max(0, Math.floor(Math.min(p[0][1], p[1][1], p[2][1])) - 1), y1 = Math.min(h - 1, Math.ceil(Math.max(p[0][1], p[1][1], p[2][1])) + 1);
  const ar = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]); if (Math.abs(ar) < 1e-6) return; const sg = Math.sign(ar);
  const ed = (A, B, x, y) => ((B[0] - A[0]) * (y - A[1]) - (B[1] - A[1]) * (x - A[0])) * sg / Math.hypot(B[0] - A[0], B[1] - A[1]);
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const x = i + 0.5, y = j + 0.5, e0 = ed(p[0], p[1], x, y), e1 = ed(p[1], p[2], x, y), e2 = ed(p[2], p[0], x, y), m = Math.min(e0, e1, e2); if (m < -0.7) continue;
    const cov = cl(m + 0.5), l0 = e1 / (e0 + e1 + e2 || 1), l1 = e2 / (e0 + e1 + e2 || 1), z = l0 * p[0][2] + l1 * p[1][2] + (1 - l0 - l1) * p[2][2]; if (depth[j * w + i] < z - 0.08) continue;
    const k = 3 * (j * w + i), al = cov * a; for (let q = 0; q < 3; q++) col[k + q] = col[k + q] * (1 - al) + cc[q] * al; } }
module.exports = { trazar, post, camara, marcoCoche, aLocal, aMundo, dirLocal, dirMundo, prepararCoches, sdCoche, suelo, SOL, SOLC, CARRIL, PORT, botella, barra, BOT, DEP, sombraSol, cielo };
