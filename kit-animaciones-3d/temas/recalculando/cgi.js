'use strict';
/* RECALCULANDO · CGI REALISTA DE TRÁFICO (SDF / ray marching por CPU), acabado del tema TRÁFICO (barniz que refleja el entorno, luces
   con halo, oclusión ambiental, asfalto con grano). Parte de sueno_volante/cgi.js. Unidades: METROS. Ejes: X derecha, Y arriba, Z avance.
   Dos mundos (P.lugar):
     'autovia'  dos carriles por sentido [0, 3,5] y [3,5, 7], arcén [7, 9,5], bionda en 9,6, mediana con bionda, hitos. Dos SALIDAS a la
                derecha (SAL[0] en z 200, la que se pasa; SAL[1] en z 1100, la que toma), cada una con su cartel verde SIN TEXTO (flecha y
                silueta genérica) y la baliza de la divergencia. Farolas de sodio (solo de noche).
     'campo'    carretera secundaria de 6 m entre campos de cereal dorado, con muro de piedra, árboles y colinas, que acaba en un MIRADOR:
                explanada sobre el acantilado con barandilla y el mar abajo (y = -42).
   Hora (P.hora): 'ocaso' (sol bajo delante, +z) · 'noche' · 'alba'.
   Línea de ruta luminosa (P.ruta = [{ f: z -> x, z0, z1, ancho, col, k, gris }]): banda que se pinta sobre el asfalto (emisiva; gris = ruta vieja).
   Habitáculo: pantalla del navegador genérica (S.nav), hoja de examen (S.hoja), caja de dulces (S.caja) y una mano con manga (S.mano).
   Estelas de luz del tráfico (P.estelas) y halos (P.halos) en el post. */
const R = require('../reventon/cgi.js'), CO = require('../reventon/coche.js'), VH = require('../vaho/cgi.js'), CB = require('../vaho/cabina.js');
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
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const capsula = (p, a, b, ra, rb) => { const ba = sub(b, a), pa = sub(p, a), h = cl(dot(pa, ba) / dot(ba, ba)); return len(sub(pa, mul(ba, h))) - mix(ra, rb, h); };

// ============================================================================ hora: sol, cielo, ambiente
const SOLES = { ocaso: nrm([-0.3, 0.085, 1]), mirador: nrm([-0.12, 0.022, 1]), alba: nrm([0.55, 0.05, 1]) };
const LUNA = nrm([-0.55, 0.33, 0.77]);
function sol(P) { return P.sol || (P.hora === 'alba' ? SOLES.alba : (P.lugar === 'campo' && P.mirador ? SOLES.mirador : SOLES.ocaso)); }
function ambiente(P) {
  if (P.hora === 'noche') return { cielo: [0.011, 0.014, 0.026], luna: [0.05, 0.058, 0.08], niebla: [0.02, 0.022, 0.03], solC: null };
  if (P.hora === 'alba') return { cielo: [0.2, 0.21, 0.26], luna: [0, 0, 0], niebla: [0.5, 0.44, 0.45], solC: [1.5, 0.95, 0.6] };
  return { cielo: [0.26, 0.22, 0.25], luna: [0, 0, 0], niebla: [0.62, 0.42, 0.3], solC: [3.0, 1.75, 0.82] }; }
function cielo(d, P) {
  const y = Math.max(d[1], -0.03), k = Math.pow(cl(y), 0.45), az = Math.atan2(d[0], d[2]);
  if (P.hora === 'noche') {
    let c = lerp3([0.016, 0.02, 0.034], [0.003, 0.005, 0.014], k);
    c = add(c, mul([0.06, 0.03, 0.012], Math.exp(-y * 14) * (0.6 + 0.4 * fbm(az * 3, 1.3, 3))));
    const md = dot(d, LUNA); if (md > 0.9) { const disco = sm(Math.cos(0.0105), Math.cos(0.0085), md); c = add(c, mul([2.4, 2.35, 2.2], disco)); c = add(c, mul([0.05, 0.06, 0.08], Math.pow(md, 400) * 1.5 + Math.pow(md, 40) * 0.3)); }
    if (y > 0.02) { const ex = Math.floor(az * 260), ey = Math.floor(Math.asin(cl(d[1], -1, 1)) * 260), hs = h2(ex, ey); if (hs > 0.9965) { const b = (hs - 0.9965) / 0.0035; c = add(c, mul([0.8, 0.85, 1.0], b * 0.8 * sm(0.02, 0.12, y))); } }
    if (d[1] > 0.008) { const tc = 900 / d[1], n = fbm(d[0] * tc * 0.0016 + 3, d[2] * tc * 0.0016 - 1, 5), cub = sm(0.5, 0.72, n) * sm(0.008, 0.07, d[1]); if (cub > 0) c = lerp3(c, add([0.03, 0.034, 0.05], mul([0.08, 0.04, 0.016], Math.exp(-d[1] * 7))), cub * 0.9); }
    return c; }
  const S = sol(P), sv = Math.max(dot(d, S), 0), alba = P.hora === 'alba';
  // degradado: horizonte naranja → violeta → azul profundo en el cenit; el lado opuesto al sol, rosado
  const lado = 0.5 + 0.5 * dot(nrm([d[0], 0, d[2]]), nrm([S[0], 0, S[2]]));
  const hor = alba ? lerp3([0.75, 0.55, 0.55], [1.25, 0.66, 0.38], lado) : lerp3([0.72, 0.4, 0.42], [1.45, 0.62, 0.22], lado);
  const med = alba ? [0.42, 0.46, 0.65] : lerp3([0.34, 0.26, 0.42], [0.62, 0.36, 0.3], lado * lado);
  const cen = alba ? [0.16, 0.25, 0.48] : [0.07, 0.1, 0.26];
  let c = y < 0.18 ? lerp3(hor, med, Math.pow(y / 0.18, 0.7)) : lerp3(med, cen, Math.pow(cl((y - 0.18) / 0.7), 0.6));
  c = add(c, mul(alba ? [1.6, 0.9, 0.45] : [2.2, 0.95, 0.3], Math.pow(sv, 10) * 0.55 + Math.pow(sv, 90) * 0.9));   // resplandor alrededor del sol
  const disco = sm(Math.cos(0.0105), Math.cos(0.0088), sv) * sm(-0.004, 0.003, d[1]); c = add(c, mul(alba ? [9, 6.5, 4] : [14, 7.5, 2.6], disco));
  // nubes altas (cirros y estratos), iluminadas por debajo en rosa y oro
  if (d[1] > 0.006) { const tc = 1400 / d[1], qx = d[0] * tc, qz = d[2] * tc, n = fbm(qx * 0.0011 + 3, qz * 0.0024 - 1, 5), cub = sm(0.5, 0.7, n) * sm(0.006, 0.05, d[1]);
    if (cub > 0) { const luz = 0.55 + 0.45 * sm(0.45, 0.75, fbm(qx * 0.0011 + 3.4, qz * 0.0024 - 0.6, 3)), cerca = Math.pow(sv, 3);
      let nc = lerp3(alba ? [0.7, 0.55, 0.65] : [0.55, 0.28, 0.4], alba ? [1.6, 0.95, 0.65] : [2.1, 0.95, 0.42], cl(luz * 0.6 + cerca)); nc = lerp3(nc, alba ? [0.35, 0.36, 0.5] : [0.22, 0.16, 0.3], cl(y * 1.6));
      c = lerp3(c, nc, cub * 0.85); } }
  return c; }
function colina(d, P) { const az = Math.atan2(d[0], d[2]), e = Math.asin(cl(d[1], -1, 1));
  if (P.lugar === 'campo' && P.mirador && Math.abs(az) < 1.25) return null;    // hacia el mar, horizonte limpio
  const H = 0.008 + 0.03 * fbm(az * 2.2 + 5, 0.3, 4) * (0.6 + 0.4 * Math.sin(az * 1.3 + 1)); if (e > H) return null;
  const v = fbm(az * 60, e * 60, 3), A = ambiente(P);
  if (P.hora === 'noche') return mul([0.006, 0.007, 0.01], 0.8 + 0.3 * v);
  const S = sol(P), cara = 0.5 + 0.5 * dot(nrm([d[0], 0, d[2]]), nrm([S[0], 0, S[2]])), alt = cl(e / H);
  return lerp3(mul(lerp3([0.2, 0.15, 0.22], [0.4, 0.22, 0.2], cara), 0.85 + 0.25 * v), A.niebla, 0.45 + 0.25 * (1 - alt)); }

// ============================================================================ AUTOVÍA: trazado, salidas, suelo
const XB = 9.6, BANDA = [6.82, 7.22], ESPEJO = -5;
const SAL = [{ z0: 200 }, { z0: 1100 }];
function xSal(S, z) { if (z < S.z0) return null; const u = z - S.z0; return u < 140 ? 8.25 + 7.5 * sm(0, 140, u) : 15.75 + (u - 140) * 0.32 + 0.0011 * (u - 140) * (u - 140); }
const salidaEn = z => SAL.find(S => z > S.z0 - 4 && z < S.z0 + 420);
const biondaAbierta = z => SAL.some(S => z > S.z0 - 2 && z < S.z0 + 160);
function zonaAut(x, z) {
  if (x < ESPEJO) x = 2 * ESPEJO - x;
  if (x < -1) return 'mediana'; if (x < 7) return 'calzada'; if (x < 9.5) return 'arcen';
  const S = salidaEn(z); if (S) { const xs = xSal(S, z); if (xs != null && Math.abs(x - xs) < 2.4 + 1.2 * (1 - sm(0, 40, z - S.z0))) return 'ramal';
    if (xs != null && x < xs && x > 9.5 && z - S.z0 < 160) return 'isleta'; }
  if (x < 10.3) return 'grava'; return 'campo'; }
// ============================================================================ CAMPO: carretera secundaria y mirador
const ZM = 760, MIR = { z0: ZM - 46, z1: ZM, hx: 17 };                     // explanada del mirador (z0..z1) y borde del acantilado en z1
const xc = z => 34 * Math.sin(z / 95) + 18 * Math.sin(z / 41 + 1.2) * sm(60, 160, z) * (1 - sm(560, 680, z)) - 10 * sm(600, ZM, z);   // eje de la secundaria
const dxc = z => (xc(z + 0.5) - xc(z - 0.5));
const borde = x => MIR.z1 + 3 * Math.sin(x * 0.11) + 1.6 * fbm(x * 0.05, 3, 3);   // borde del acantilado
const SEA = -42;
function zonaCampo(x, z) { const xm = xc(Math.min(z, MIR.z0)), dx = x - xc(z);
  if (z > MIR.z0 - 8 && Math.abs(x - xm) < MIR.hx + (z > MIR.z0 ? 0 : 8 * sm(MIR.z0 - 8, MIR.z0, z))) return z > borde(x) - 1.5 ? 'hierba' : 'explanada';
  if (z <= MIR.z0 && Math.abs(dx) < 3.0) return 'calzadaS'; if (z <= MIR.z0 && Math.abs(dx) < 3.8) return 'cuneta';
  return 'campo'; }

// suelo: { alb, spec, rough, linea, rug, emit }
function suelo(x, z, fx, fz, P) {
  const g1 = fbm(x * 0.9, z * 0.9, 3), g2 = n2(x * 7.3, z * 7.3), noche = P.hora === 'noche';
  let alb, spec = 0.05, rough = 8, linea = 0, rug = null;
  const asf = (base) => { const v = (0.85 + 0.25 * g1) * (fx > 0.04 ? 1 : 0.86 + 0.28 * n2(x * 55, z * 55)) * (0.94 + 0.12 * n2(x * 3.1 + 7, z * 0.6)); return [base * v, base * v, base * v * 1.04]; };
  const L = (xs, xc0, ancho) => { const a = Math.max(ancho, fx); return sm(a * 0.5 + fx * 0.5, a * 0.5 - fx * 0.5, Math.abs(xs - xc0)) * Math.min(1, ancho / a); };
  const disc = (z0, per, on) => { const f = ((z0 % per) + per) % per, fzz = fz + (P.blurZ || 0); return fzz > per * 0.3 ? on / per : (fzz > 0.3 ? cl((Math.min(f + fzz / 2, on) - Math.max(f - fzz / 2, 0)) / fzz) : (f < on ? 1 : 0)); };
  if (P.lugar === 'campo') { const zona = zonaCampo(x, z);
    if (zona === 'calzadaS' || zona === 'explanada') { alb = asf(zona === 'explanada' ? 0.13 : 0.1); spec = 0.45; rough = 18;
      if (zona === 'calzadaS') { const dx = (x - xc(z)) / Math.sqrt(1 + dxc(z) * dxc(z)); linea = L(dx, -2.75, 0.12) + L(dx, 2.75, 0.12) + L(dx, 0, 0.1) * disc(z, 12, 4); linea *= 1 - sm(MIR.z0 - 30, MIR.z0 - 10, z); }
      if (zona === 'explanada') { const xm = xc(MIR.z0); for (let k = -3; k <= 3; k++) linea = Math.max(linea, L(x, xm + k * 2.7, 0.09) * (z > MIR.z1 - 14 && z < MIR.z1 - 8.5 ? 1 : 0)); }
      linea = cl(linea); if (linea > 0) alb = alb.map(c => mix(c, 0.66 * (0.9 + 0.1 * g2), linea)); }
    else if (zona === 'cuneta' || zona === 'hierba') { const p = fbm(x * 0.4, z * 0.4, 3), mata = fx > 0.05 ? 0.5 : n2(x * 20, z * 20); alb = lerp3([0.3, 0.24, 0.09], [0.12, 0.14, 0.05], p).map(c => c * (0.75 + 0.5 * mata)); spec = 0.02; rough = 4; rug = [0.15 * (mata - 0.5), 1, 0.15 * (n2(x * 21, z * 19) - 0.5)]; }
    else {   // campos de cereal dorado en parcelas, con surcos y algún rastrojo
      const px = Math.floor((x + 13) / 46), pz = Math.floor(z / 63), hp = h2(px, pz), u = (x - xc(z)) * 0.7 + z * 0.3, surco = fx > 0.25 ? 0.5 : 0.5 + 0.5 * Math.sin(u * (hp > 0.5 ? 9 : 7));
      const tipo = hp < 0.62 ? 'trigo' : hp < 0.85 ? 'rastrojo' : 'barbecho', vv = fbm(x * 0.08, z * 0.08, 4), gr = fx > 0.06 ? 0.5 : n2(x * 25, z * 25);
      alb = tipo === 'trigo' ? [0.56, 0.41, 0.15] : tipo === 'rastrojo' ? [0.48, 0.38, 0.22] : [0.3, 0.2, 0.12];
      alb = alb.map(c => c * (0.75 + 0.35 * vv) * (0.88 + 0.24 * gr) * (0.9 + 0.12 * surco)); spec = tipo === 'trigo' ? 0.25 : 0.04; rough = 6;
      rug = [0.25 * (gr - 0.5), 1, 0.25 * (surco - 0.5)]; }
    return { alb, spec, rough, linea, rug, emit: rutaEmit(P, x, z, fx, fz) }; }
  // --- autovía
  const zona = zonaAut(x, z), xs = x < ESPEJO ? 2 * ESPEJO - x : x;
  if (zona === 'calzada' || zona === 'arcen' || zona === 'ramal') {
    alb = asf(zona === 'arcen' ? 0.11 : 0.085); spec = 0.55; rough = 22;
    if (zona === 'calzada') { const rodada = Math.exp(-Math.pow((fract(xs / 3.5) - 0.28) / 0.08, 2)) + Math.exp(-Math.pow((fract(xs / 3.5) - 0.72) / 0.08, 2)); alb = mul(alb, 1 - 0.14 * rodada); spec *= 1 + 0.4 * rodada; }
    if (zona === 'calzada' || zona === 'arcen') { const ab = x > 0 && biondaAbierta(z); let m = L(xs, 0.15, 0.15) + (ab ? 0 : L(xs, 6.95, 0.25)); m += L(xs, 3.5, 0.15) * disc(z + (x < ESPEJO ? 7 : 0), 21, 9);
      if (ab) m += L(xs, 6.95, 0.3) * disc(z, 4, 2); linea = cl(m); }
    if (zona === 'ramal') { const S = salidaEn(z), xr = xSal(S, z); linea = cl(L(x, xr - 2.1, 0.15) + L(x, xr + 2.1, 0.15)); }
    if (linea > 0) { const b = 0.7 * (0.9 + 0.1 * g2); alb = alb.map(c => mix(c, b, linea)); spec = mix(spec, 0.5, linea); } }
  else if (zona === 'isleta') { const S = salidaEn(z), u = z - S.z0, cebra = fract((x + z) / 1.6) < 0.45 && u > 4 ? 1 : 0; alb = asf(0.09); alb = alb.map(c => mix(c, 0.6, cebra * 0.85)); spec = 0.4; rough = 20; }
  else if (zona === 'grava') { const piedra = fx > 0.03 ? 0.5 : h2(Math.floor(x * 30), Math.floor(z * 30)); alb = [mix(0.16, 0.22, piedra), mix(0.15, 0.2, piedra), mix(0.13, 0.17, piedra)].map(c => c * (0.8 + 0.3 * g1)); }
  else { const p = sm(0.35, 0.7, fbm(x * 0.06, z * 0.06, 4)), q = fbm(x * 0.9 + 4, z * 0.9, 3), mata = (fx > 0.08 ? 0.5 : n2(x * 6, z * 6)) * 0.5 + (fx > 0.03 ? 0.25 : 0.5 * n2(x * 31, z * 31));
    const seco = [0.36, 0.29, 0.14], verde = [0.12, 0.14, 0.06], k = (0.72 + 0.4 * q) * (0.85 + 0.3 * mata); alb = lerp3(seco, verde, p * 0.6).map(c => c * k); spec = 0.02; rough = 4; }
  if (noche && alb) spec = spec * 1.0;
  return { alb, spec, rough, linea, rug, emit: rutaEmit(P, x, z, fx, fz) }; }
// línea de ruta: banda azul emisiva (o gris apagada) a lo largo de f(z), de z0 a z1, con pulsos que avanzan
function rutaEmit(P, x, z, fx, fz) { if (!P.ruta) return null; let e = null;
  for (const r of P.ruta) { if (z < r.z0 - 1 || z > r.z1 + 1) continue; const xr = r.f(z), a = r.ancho || 1.1, sl = r.dfdz ? Math.sqrt(1 + r.dfdz(z) ** 2) : 1, dx = Math.abs(x - xr) / sl, ff = Math.max(fx, 0.01);
    const banda = sm(a / 2 + ff * 0.6, a / 2 - ff * 0.6, dx), punta = sm(r.z1 + 0.4, r.z1 - 0.6, z) * sm(r.z0 - 0.3, r.z0 + 0.5, z); if (banda * punta <= 0) continue;
    if (r.gris) { e = e || [0, 0, 0]; const k = banda * punta * (r.k || 1); for (let i = 0; i < 3; i++) e[i] = Math.max(e[i], [0.3, 0.31, 0.35][i] * k); continue; }
    const nucleo = sm(a * 0.22 + ff * 0.4, a * 0.22 - ff * 0.4, dx), pulso = fz > 1.5 ? 0.5 : 0.5 + 0.5 * Math.pow(Math.max(0, Math.sin((z - (r.fase || 0)) * 0.55)), 6), cola = 1 - 0.55 * sm(r.z1 - 4, r.z1, z);
    const k = banda * punta * (r.k || 1) * cola, col = r.col || [0.25, 0.7, 2.6]; e = e || [0, 0, 0];
    for (let i = 0; i < 3; i++) e[i] += col[i] * k * (0.55 + 0.25 * pulso) + [0.7, 0.9, 1.4][i] * nucleo * punta * (r.k || 1) * 0.6; }
  return e; }

// ============================================================================ objetos (SDF acotados)
function sdBionda(x, y, z) { if (x > 0 && biondaAbierta(z)) return 9; const dx = x - XB, onda = 0.035 * Math.cos((y - 0.6) / 0.31 * 2 * Math.PI), viga = box3(Math.abs(dx - 0.05 + onda) - 0.012, Math.abs(y - 0.6) - 0.155, 0);
  const zz = ((z % 4) + 4) % 4 - 2, poste = box3(Math.abs(dx - 0.17) - 0.05, Math.abs(y - 0.37) - 0.37, Math.abs(zz) - 0.04); return Math.min(viga, poste); }
function sdBiondaMed(x, y, z) { const xs = x < ESPEJO ? 2 * ESPEJO - x : x, dx = -1.4 - xs; const onda = 0.035 * Math.cos((y - 0.6) / 0.31 * 2 * Math.PI), viga = box3(Math.abs(dx - 0.05 - onda) - 0.012, Math.abs(y - 0.6) - 0.155, 0);
  const zz = ((z % 4) + 4) % 4 - 2, poste = box3(Math.abs(dx + 0.12) - 0.05, Math.abs(y - 0.37) - 0.37, Math.abs(zz) - 0.04); return Math.min(viga, poste); }
function sdHitos(x, y, z) { const xs = x < ESPEJO ? 2 * ESPEJO - x : x, zz = ((z % 50) + 50) % 50 - 25; if (x > 0 && biondaAbierta(z)) return 9; return box3(Math.abs(xs - (x > 0 ? 10.45 : -9.4)) - 0.06, Math.abs(y - 0.525) - 0.525, Math.abs(zz) - 0.05) - 0.015; }
// cartel verde de preaviso (sin texto): panel sobre dos postes a la derecha, de cara al tráfico, z = S.z0 - 70
const CART = SAL.map(S => ({ x: 12.6, z: S.z0 - 25, w: 1.75, y0: 2.3, y1: 4.25 }));
function sdCartel(C, x, y, z) { const dz = z - C.z, panel = rbox(x - C.x, y - (C.y0 + C.y1) / 2, dz, C.w, (C.y1 - C.y0) / 2, 0.04, 0.02);
  let postes = 9; for (const s of [-1.1, 1.1]) postes = Math.min(postes, Math.max(Math.hypot(x - C.x - s, dz - 0.08) - 0.055, y - C.y1 + 0.05, -y)); return Math.min(panel, postes); }
// baliza de la divergencia (flecha blanca sobre fondo verde) en la punta de la isleta
const BAL = SAL.map(S => ({ x: 9.6, z: S.z0 + 32 }));
function sdBaliza(B, x, y, z) { const dz = z - B.z; return Math.min(rbox(x - B.x, y - 1.3, dz, 0.42, 0.32, 0.03, 0.015), Math.max(Math.hypot(x - B.x, dz - 0.05) - 0.04, y - 1.0, -y)); }
// farolas (sodio) en la autovía: en el arcén derecho cada 52 m y en la mediana
const FAR = []; for (let z = -260; z < 1700; z += 52) { FAR.push({ x: 11.4, z, s: 1, H: 10, t: 'sodio' }); FAR.push({ x: -5, z: z + 26, s: -1, H: 10, t: 'sodio' }); }
FAR.forEach(F => { F.cab = [F.x - F.s * 2.6, F.H - 0.25, F.z]; });
function sdFarola(F, x, y, z) { const pz = z - F.z, poste = Math.max(Math.hypot(x - F.x, pz) - 0.1 + 0.035 * (y / F.H), y - F.H, -y), u = -F.s * (x - F.x), L = Math.abs(F.cab[0] - F.x);
  const brazo = Math.max(Math.hypot(y - (F.H - 0.1) + 0.1 * Math.sin(Math.PI * cl(u / L)), pz) - 0.055, -u, u - L), cab = box3(Math.abs(x - F.cab[0]) - 0.42, Math.abs(y - F.cab[1]) - 0.08, Math.abs(pz) - 0.17) - 0.035;
  return Math.min(poste, brazo, cab); }
// --- campo: árboles (encinas y pinos), muro de piedra, barandilla y acantilado
const ARB = (() => { const L = []; for (let i = 0; i < 520; i++) { const z = -60 + h1(i * 3.7) * (MIR.z0 + 30), lado = h1(i * 5.1) < 0.62 ? -1 : 1, off = 7 + Math.pow(h1(i * 7.3), 1.6) * 75, x = xc(z) + lado * off;
    if (z > MIR.z0 - 30 && Math.abs(x - xc(MIR.z0)) < MIR.hx + 12) continue; if (lado > 0 && off < 9) continue;
    const pino = h1(i * 9.1) < 0.35, h = pino ? 7 + 5 * h1(i * 2.2) : 4.5 + 2.5 * h1(i * 2.2), r = pino ? 2.4 + 1.2 * h1(i * 4.4) : 2.6 + 1.6 * h1(i * 4.4); L.push({ x, z, h, r, pino, s: i }); }
  for (let k = 0; k < 7; k++) { const z = MIR.z0 - 20 - k * 9, x = xc(z) - 9 - 3 * h1(k); L.push({ x, z, h: 8 + 3 * h1(k * 3), r: 3, pino: true, s: 900 + k }); }   // pinos junto al mirador
  return L; })();
function sdArbol(A, x, y, z) { const dx = x - A.x, dz = z - A.z, tronco = Math.max(Math.hypot(dx + 0.06 * Math.sin(y * 1.3 + A.s), dz) - (A.pino ? 0.16 : 0.22) * (1 - 0.3 * y / A.h), y - A.h * (A.pino ? 0.82 : 0.6), -y);
  let copa; if (A.pino) { const cy = A.h * 0.88, r = A.r; copa = Math.hypot(dx / 1.0, (y - cy) / 0.55, dz / 1.0) * Math.min(1, 0.55) - r * 0.55;
    copa = smin(copa, Math.hypot(dx - r * 0.5, (y - cy + 0.4) / 0.6, dz + r * 0.3) * 0.6 - r * 0.35, 0.8); }
  else { const cy = A.h * 0.62, r = A.r; copa = Math.min(Math.hypot(dx, (y - cy) / 0.78, dz) * 0.78 - r * 0.78, Math.hypot(dx - r * 0.55, (y - cy + 0.5) / 0.7, dz + r * 0.25) * 0.7 - r * 0.5); }
  copa += 0.35 * (n2(x * 1.4 + A.s, y * 1.4 + z * 1.1) - 0.5) + 0.12 * (n2(x * 5 + z * 3, y * 5) - 0.5);
  return Math.min(tronco, copa); }
const MURO = { off: 4.6, h: 0.85, a: 0.28 };
function sdMuro(x, y, z) { if (z > MIR.z0 - 12 || z < -80) return 9; const dx = x - xc(z) - MURO.off, sl = 1 / Math.sqrt(1 + dxc(z) ** 2), hh = MURO.h * (0.9 + 0.15 * n2(z * 0.4, 1)) - 0.08 * (h2(Math.floor(z / 0.45), 3) - 0.5);
  const piedras = 0.025 * (n2(z * 3.1 + y * 5, x * 2) - 0.5) + 0.03 * Math.abs(Math.sin(y * 13 + 3 * n2(z * 2, 0))) * 0.5;
  return Math.max(Math.abs(dx * sl) - MURO.a * (1 - 0.2 * y), y - hh, -y) + piedras; }
function sdBarandilla(x, y, z) { const xm = xc(MIR.z0), dx = x - xm; if (Math.abs(dx) > MIR.hx + 0.2) return 9; const zb = borde(x) - 1.8, dz = z - zb;
  const xx = ((dx % 2.2) + 2.2) % 2.2 - 1.1, poste = Math.max(Math.abs(xx) - 0.04, Math.abs(dz) - 0.04, y - 1.05, -y), pasam = Math.hypot(y - 1.05, dz) - 0.04, barra = Math.hypot(y - 0.55, dz) - 0.022;
  return Math.max(Math.min(poste, pasam, barra), Math.abs(dx) - MIR.hx); }
function sdAcantilado(x, y, z) { const b = borde(x), roca = 1.4 * (fbm(x * 0.15, y * 0.15, 4) - 0.5) + 0.5 * (n2(x * 0.6 + y * 0.4, z * 0.5) - 0.5); return Math.max(z - b - roca - (y < -30 ? (-30 - y) * 0.25 : 0), y); }
const OBJ_AUT = [
  { m: 'bionda', f: sdBionda, cajaF: (z0, z1) => [[XB - 0.1, 0, z0, XB + 0.3, 0.8, z1]] },
  { m: 'biondaMed', f: sdBiondaMed, cajaF: (z0, z1) => [[-1.6, 0, z0, -1.2, 0.8, z1], [-8.8, 0, z0, -8.4, 0.8, z1]] },
  { m: 'hito', f: sdHitos, cajaF: (z0, z1) => [[10.35, 0, z0, 10.55, 1.12, z1], [-9.5, 0, z0, -9.3, 1.12, z1]] },
  ...CART.map(C => ({ m: 'cartel', C, f: (x, y, z) => sdCartel(C, x, y, z), cajaF: () => [[C.x - C.w - 0.1, -0.05, C.z - 0.2, C.x + C.w + 0.1, C.y1 + 0.1, C.z + 0.2]] })),
  ...BAL.map(B => ({ m: 'baliza', B, f: (x, y, z) => sdBaliza(B, x, y, z), cajaF: () => [[B.x - 0.5, -0.05, B.z - 0.15, B.x + 0.5, 1.7, B.z + 0.15]] })),
  ...FAR.map(F => ({ m: 'farola', F, f: (x, y, z) => sdFarola(F, x, y, z), cajaF: () => [[Math.min(F.x, F.cab[0]) - 0.5, -0.05, F.z - 0.4, Math.max(F.x, F.cab[0]) + 0.5, F.H + 0.2, F.z + 0.4]] })),
];
const OBJ_CAM = [
  ...ARB.map(A => ({ m: 'arbol', A, f: (x, y, z) => sdArbol(A, x, y, z), cajaF: () => [[A.x - A.r - 1.2, -0.05, A.z - A.r - 1.2, A.x + A.r + 1.2, A.h + A.r * 0.7 + 0.6, A.z + A.r + 1.2]] })),
  { m: 'muro', f: sdMuro, cajaF: (z0, z1) => { const L = []; for (let z = Math.max(-80, Math.floor(z0 / 20) * 20); z < Math.min(MIR.z0 - 12, z1); z += 20) { const a = xc(z) + MURO.off, b = xc(z + 20) + MURO.off; L.push([Math.min(a, b) - 0.7, -0.05, z, Math.max(a, b) + 0.7, 1.1, z + 20]); } return L; } },
  { m: 'barandilla', f: sdBarandilla, cajaF: () => { const xm = xc(MIR.z0); return [[xm - MIR.hx - 0.3, -0.05, MIR.z1 - 7, xm + MIR.hx + 0.3, 1.15, MIR.z1 + 4]]; } },
  { m: 'acantilado', f: sdAcantilado, cajaF: () => { const xm = xc(MIR.z0); return [[xm - 160, SEA - 1, MIR.z1 - 8, xm + 160, 0.02, MIR.z1 + 30]]; } },
];

// ============================================================================ luces
function lucesEscena(P) { const L = [];
  if (P.hora === 'noche' && P.lugar !== 'campo') for (const F of FAR) L.push({ p: [F.cab[0], F.cab[1] - 0.12, F.z], c: [11, 5.6, 1.6], tipo: 'farola', rango: 70, sombra: true, F });
  for (const c of P.coches) if (c.luces !== false) lucesCoche(c, L, P);
  for (const e of P.lucesExtra || []) L.push(Object.assign({ tipo: 'punto', rango: 8 }, e));
  return L; }
function foco(p, dir, c, rango) { const d = nrm(dir), rt = nrm(cross([0, 1, 0], d)), up = cross(d, rt); return { p, d, rt, up, c, tipo: 'foco', rango }; }
function lucesCoche(c, L0, P) { const L = { push: (...xs) => { for (const x of xs) { x.de = c; L0.push(x); } } }, M = c.M, E = c.E || {}, k = P.hora === 'noche' ? 1 : P.hora === 'alba' ? 0.35 : 0.25;
  if (E.cruce !== 0) for (const s of [-1, 1]) L.push(foco(R.aMundo(M, [s * 0.58, 0.72, 2.06]), R.dirMundo(M, [s * 0.015, -0.035, 1]), mul([30, 28, 25], (c.heroe ? 1 : 0.8) * k), 140));
  for (const s of [-1, 1]) L.push({ p: R.aMundo(M, [s * 0.62, 0.8, -2.2]), c: mul([0.25, 0.01, 0.005], (1 + 4 * (E.freno || 0)) * (k > 0.5 ? 1 : 0.4)), tipo: 'punto', rango: 7 });
  const it = E.intermit || {}; for (const [lado, s] of [['izq', -1], ['der', 1]]) if (it[lado]) L.push({ p: R.aMundo(M, [s * 0.8, 0.74, 2.0]), c: mul([0.9, 0.42, 0.04], k > 0.5 ? 1 : 0.3), tipo: 'punto', rango: 6 }, { p: R.aMundo(M, [s * 0.8, 0.78, -2.15]), c: mul([0.9, 0.42, 0.04], k > 0.5 ? 1 : 0.3), tipo: 'punto', rango: 6 }); }
function irradiar(L, q, n) { const v = sub(L.p, q), d2 = dot(v, v); if (d2 > L.rango * L.rango) return null; const dd = Math.sqrt(d2), l = mul(v, 1 / dd), ndl = n ? dot(n, l) : 1; if (ndl <= 0) return null;
  let k;
  if (L.tipo === 'foco') { const w = mul(l, -1), al = dot(w, L.d); if (al <= 0.05) return null; const ah = Math.atan2(dot(w, L.rt), al), av = Math.atan2(dot(w, L.up), al);
    const corte = sm(0.012, -0.012, av + 0.006 * Math.max(0, ah) * 6), lado = sm(0.62, 0.34, Math.abs(ah)), bajo = sm(-0.55, -0.25, av), nucleo = 0.35 + 1.6 * Math.exp(-ah * ah / 0.02 - (av + 0.02) * (av + 0.02) / 0.0015);
    k = corte * lado * bajo * nucleo / (d2 + 0.3); }
  else if (L.tipo === 'farola') k = (0.08 + 0.92 * Math.pow(cl(-v[1] / dd * 1.25), 1.6)) * 14 / (d2 + 2);
  else k = (L.i || 1) / (d2 + (L.r || 0.05));
  return { k: k * ndl, l, dd }; }

// ============================================================================ coche protagonista (habitáculo, navegador, hoja, caja, mano)
let PARTE = 0, SUBID = 0, EXTRA = 0;
// mano derecha con manga: S.mano = { w (muñeca), ex, ey, ez (ejes: ez hacia los dedos, ey dorso), curl 0..1, pulgar 0..1 }
function sdMano(H, q) { const v = sub(q, H.w), p = [dot(v, H.ex), dot(v, H.ey), dot(v, H.ez)]; { const bb = box3(Math.abs(p[0]) - 0.16, Math.abs(p[1]) - 0.14, Math.abs(p[2] + 0.125) - 0.375); if (bb > 0.02) return [bb, 0]; }
  let d = capsula(p, [0, 0.0, -0.02], [0, 0.005, -0.5], 0.03, 0.042), id = 1;                                       // antebrazo
  const manga = capsula(p, [0, 0.004, -0.085], [0, 0.01, -0.5], 0.05, 0.06); if (manga < d) { d = manga; id = 2; }
  let palma = rbox(p[0], p[1], p[2] - 0.045, 0.04, 0.013, 0.045, 0.012); d = smin(d, palma, 0.02); if (palma < d + 0.001 && id === 1) id = 1;
  const c = H.curl || 0;
  for (let k = 0; k < 4; k++) { const x0 = -0.03 + k * 0.02, lk = [1, 1.08, 1.02, 0.84][3 - k] , segs = [0.043 * lk, 0.027 * lk, 0.022 * lk]; let a = [x0, 0.0, 0.088], ang = 0;
    for (let s = 0; s < 3; s++) { ang += c * [0.75, 1.0, 0.75][s] + 0.06; const b = add(a, [0, -Math.sin(ang) * segs[s], Math.cos(ang) * segs[s]]); const f = capsula(p, a, b, 0.0095 - s * 0.0008, 0.009 - s * 0.0008); if (f < d) d = smin(d, f, 0.004); a = b; } }
  { const t = H.pulgar == null ? c : H.pulgar; let a = [0.042, -0.006, 0.02], dir = nrm([0.55 - 0.3 * t, -0.25 - 0.4 * t, 0.8]); for (let s = 0; s < 2; s++) { const b = add(a, mul(dir, [0.04, 0.032][s])); d = smin(d, capsula(p, a, b, 0.011, 0.0095), 0.006); a = b; dir = nrm(add(dir, [-0.35 * t, -0.2 * t, 0])); } }
  return [d, id]; }
// hoja de examen sobre el asiento del copiloto: S.hoja = { c (centro), yaw, arruga 0..1, bola (centro de la bola si arrugada) }
function sdHoja(Ho, q) { const v = sub(q, Ho.c), c = Math.cos(Ho.yaw || 0), s = Math.sin(Ho.yaw || 0), lx = v[0] * c - v[2] * s, lz = v[0] * s + v[2] * c, k = Ho.arruga || 0;
  const plana = rbox(lx, v[1] - 0.0015 - 0.004 * Math.sin(lx * 20) * Math.sin(lz * 14) * k, lz, 0.105 * (1 - 0.6 * k), 0.0015, 0.148 * (1 - 0.6 * k), 0.001);
  if (k <= 0.001) return plana; const b = sub(q, Ho.bola || Ho.c), bola = len(b) - 0.045 - 0.012 * (n2(b[0] * 90 + b[1] * 40, b[2] * 90) - 0.5) - 0.008 * Math.abs(Math.sin(b[0] * 120 + b[2] * 90));
  return k >= 0.999 ? bola : mix(plana, bola, sm(0, 1, k)); }
// caja de dulces: S.caja = { c, yaw, tapa 0 (abierta) .. 1 (cerrada) }
function sdCaja(Ca, q) { const v = sub(q, Ca.c), c = Math.cos(Ca.yaw || 0), s = Math.sin(Ca.yaw || 0), x = v[0] * c - v[2] * s, z = v[0] * s + v[2] * c, y = v[1];
  let d = Math.max(rbox(x, y - 0.025, z, 0.11, 0.025, 0.075, 0.006), -rbox(x, y - 0.03, z, 0.103, 0.025, 0.068, 0.004)), id = 1;
  const ang = mix(-1.9, 0, Ca.tapa || 0), ca = Math.cos(ang), sa = Math.sin(ang), hz = z + 0.075, hy = y - 0.05, tz = hz * ca + hy * sa, ty = -hz * sa + hy * ca;   // tapa con bisagra en el lado de atrás
  const tapa = rbox(x, ty - 0.004, tz - 0.075, 0.112, 0.005, 0.077, 0.004); if (tapa < d) { d = tapa; id = 2; }
  if (Math.abs(x) < 0.105 && Math.abs(z) < 0.07 && y < 0.06) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const cx = -0.075 + i * 0.05, cz = -0.045 + j * 0.045, r = 0.018, bb = Math.hypot(x - cx, (y - 0.03) * 1.25, z - cz) - r; if (bb < d) { d = bb; id = 10 + ((i * 3 + j) % 4); } }
  return [d, id]; }
const ZHUECO = { z0: -0.24, y0: 1.04 }, NAVP = { y: 1.0, z: 0.47, w: 0.13, h: 0.072, inc: 0.18 };
function sdCoche(c, x, y, z) {
  const E = c.E || {}; PARTE = 0; EXTRA = 0; let d;
  if (c.tipo === 'abierto') { const cav = VH.cavidad(x, y, z);
    let d0 = cav < -0.03 ? -1 : CO.sdCarroceria(x, y, z, E); SUBID = CO.C.id; d = Math.max(d0, -cav);
    const dc = CB.sdCabina(x, y, z, c.S); if (dc < d) { d = dc; PARTE = 10; SUBID = CB.K.id; } else CO.C.id = SUBID;
    const S = c.S || {}, q = [x, y, z];
    if (S.hoja) { const h = sdHoja(S.hoja, q); if (h < d) { d = h; PARTE = 20; } }
    if (S.caja) { const [h, id] = sdCaja(S.caja, q); if (h < d) { d = h; PARTE = 21; EXTRA = id; } }
    if (S.mano) { const [h, id] = sdMano(S.mano, q); if (h < d) { d = h; PARTE = 22; EXTRA = id; } }
    if (S.nav) { const pz = z - NAVP.z - (y - NAVP.y) * NAVP.inc, h = Math.min(rbox(x, y - NAVP.y, pz, NAVP.w + 0.008, NAVP.h + 0.008, 0.009, 0.006), rbox(x, y - NAVP.y + NAVP.h + 0.02, pz + 0.02, 0.03, 0.03, 0.012, 0.006));
      if (h < d) { d = h; PARTE = 23; } } }
  else { d = CO.sdCarroceria(x, y, z, E); SUBID = CO.C.id; }
  for (let k = 0; k < 4; k++) { const [wx, wz] = CO.RUEDAS[k]; if (Math.max(Math.abs(x - wx) - 0.3, Math.abs(z - wz) - 0.5, y - 0.75) > d) continue; const dr = CO.sdRueda(k, x, y, z, E); if (dr < d) { d = dr; PARTE = k + 1; } }
  return d; }
const CAJA = [-1.15, -0.05, -2.4, 1.15, 1.55, 2.4];
function rayCaja(o, d, b) { let t0 = 0, t1 = 1e9; for (let k = 0; k < 3; k++) { const inv = 1 / (Math.abs(d[k]) > 1e-12 ? d[k] : 1e-12); let ta = (b[k] - o[k]) * inv, tb = (b[k + 3] - o[k]) * inv; if (ta > tb) { const q = ta; ta = tb; tb = q; } t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return null; } return [t0, t1]; }
function marchar(f, o, d, t0, t1, eps, n = 160) { let t = t0; for (let i = 0; i < n && t < t1; i++) { const s = f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (s < eps) return t; t += Math.max(s * 0.9, eps * 0.5); } return -1; }
function normalDe(f, q, e) { const a = f(q[0] + e, q[1], q[2]) - f(q[0] - e, q[1], q[2]), b = f(q[0], q[1] + e, q[2]) - f(q[0], q[1] - e, q[2]), c = f(q[0], q[1], q[2] + e) - f(q[0], q[1], q[2] - e); return nrm([a, b, c]); }
function prepararCoches(P) { for (const c of P.coches) if (!c.M) { c.M = R.marcoCoche(c); const ctr = R.aMundo(c.M, [0, 0.7, 0]); c.bs = [ctr[0], ctr[1], ctr[2], 2.7];
  if (c.S && !c.S.geo) c.S.geo = (c.S.ocupantes || []).map(o => Object.assign(CB.geomOcupante(o, c.S.t || 0), { o })); } }

// ============================================================================ navegador: mapa estilizado genérico (sin texto ni marca)
// S.nav = { barrido 0..1 (la pantalla se redibuja de arriba abajo), crece 0..1 (la ruta nueva sale del coche), vieja 0..1 (ruta vieja gris), pan }
function segD(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, t = cl(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)); return [Math.hypot(px - ax - vx * t, py - ay - vy * t), t]; }
function polyD(px, py, pts, hasta = 1) { let L = 0; const ls = []; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); ls.push(l); L += l; }
  let best = 9, acc = 0, lim = L * hasta; for (let i = 1; i < pts.length; i++) { if (acc >= lim) break; const f = Math.min(1, (lim - acc) / ls[i - 1]), bx = mix(pts[i - 1][0], pts[i][0], f), by = mix(pts[i - 1][1], pts[i][1], f), [dd] = segD(px, py, pts[i - 1][0], pts[i - 1][1], bx, by); best = Math.min(best, dd); acc += ls[i - 1]; } return best; }
const NAV = { autovia: [[0.05, -1.2], [0.03, -0.4], [-0.02, 0.4], [-0.1, 1.2]], salida1: [[0.04, -0.75], [0.35, -0.95], [0.9, -1.1]], salida2: [[-0.01, 0.25], [0.3, 0.42], [0.8, 0.5], [1.3, 0.75]],
  coche: [0.03, -0.42], vieja: [[0.03, -0.42], [0.045, -0.75], [0.35, -0.95], [0.9, -1.1]], nueva: [[0.03, -0.42], [0.0, 0.05], [-0.01, 0.25], [0.3, 0.42], [0.8, 0.5], [1.3, 0.75]] };
function navMapa(u, v, N, nuevo) {   // u ∈ [-2, 2], v ∈ [-1, 1] (pantalla 2:1); color emitido
  let c = [0.018, 0.024, 0.036];
  const parque = sm(0.58, 0.62, fbm(u * 2.2 + 3, v * 2.2, 3)); c = lerp3(c, [0.03, 0.06, 0.04], parque * 0.8);
  const agua = sm(0.6, 0.63, fbm(u * 1.3 - 7, v * 1.3 + 2, 3)) * sm(0.6, 1.1, u); c = lerp3(c, [0.02, 0.05, 0.09], agua);
  const ga = 0.35, gu = u * Math.cos(ga) - v * Math.sin(ga), gv = u * Math.sin(ga) + v * Math.cos(ga), cal = Math.min(Math.abs(fract(gu * 3.2) - 0.5), Math.abs(fract(gv * 3.2) - 0.5));
  c = lerp3(c, [0.09, 0.1, 0.12], sm(0.035, 0.012, cal) * 0.8);
  for (const k of ['autovia', 'salida1', 'salida2']) { const dd = polyD(u, v, NAV[k]); c = lerp3(c, [0.32, 0.33, 0.36], sm(0.06, 0.035, dd)); c = lerp3(c, [0.5, 0.48, 0.4], sm(0.03, 0.018, dd)); }
  if (nuevo) { const dn = polyD(u, v, NAV.nueva, N.crece == null ? 1 : N.crece); c = lerp3(c, [0.3, 0.75, 2.2], sm(0.06, 0.035, dn)); c = add(c, mul([0.1, 0.3, 0.9], Math.exp(-dn * dn / 0.01) * 0.5));
    const dv = polyD(u, v, NAV.vieja); c = lerp3(c, [0.2, 0.2, 0.23], sm(0.04, 0.025, dv) * (N.vieja == null ? 1 : N.vieja)); }
  else { const dv = polyD(u, v, NAV.vieja); c = lerp3(c, [0.3, 0.75, 2.2], sm(0.06, 0.035, dv)); }
  // el coche: flecha blanca-azul con halo
  const [cx, cy] = NAV.coche, au = u - cx, av = v - cy, tri = Math.max(Math.abs(au) * 1.7 + av * 0.9 - 0.07, -av - 0.045);
  c = add(c, mul([0.3, 0.6, 1.4], Math.exp(-(au * au + av * av) / 0.012) * 0.6)); c = lerp3(c, [1.6, 1.7, 1.9], sm(0.008, -0.004, tri));
  return c; }
function pantallaNav(q, S) { const N = S.nav, a = q[0] / NAVP.w, b = (q[1] - NAVP.y) / NAVP.h; if (Math.abs(a) > 1 || Math.abs(b) > 1) return [0.002, 0.002, 0.003];
  const u = a * 2 + (N.pan || 0), v = b; const corte = 1 - 2 * (N.barrido == null ? 1 : N.barrido), nuevo = v > corte;
  let c = navMapa(u, v, N, nuevo);
  if (N.barrido > 0 && N.barrido < 1) c = add(c, mul([0.4, 0.8, 1.6], Math.exp(-Math.pow((v - corte) / 0.03, 2)) * 0.9));
  // marco interior y botones táctiles (iconos sin texto)
  const borde = Math.max(Math.abs(a) - 0.985, Math.abs(b) - 0.97); if (borde > 0) c = [0.004, 0.004, 0.005];
  if (a < -0.86 && Math.abs(b) < 0.7) { const ib = fract((b + 0.7) / 0.35); if (Math.abs(ib - 0.5) < 0.22 && Math.abs(a + 0.93) < 0.035) c = add(c, [0.12, 0.13, 0.15]); }
  return mul(c, 0.9); }

// ============================================================================ sombreado
function sombraCoches(P, q, l, dd, saltar) { let s = 1; for (const c of P.coches) { if (c === saltar) continue; const M = c.M, lo = R.aLocal(M, q), ld = R.dirLocal(M, l), b = rayCaja(lo, ld, CAJA); if (!b || b[0] > dd) continue;
    let t = Math.max(b[0], 0.03); for (let i = 0; i < 40 && t < Math.min(b[1], dd); i++) { const h = sdCoche(c, lo[0] + ld[0] * t, lo[1] + ld[1] * t, lo[2] + ld[2] * t); if (h < 0.003) return 0; s = Math.min(s, 9 * h / t); t += Math.max(h, 0.025); } }
  return cl(s); }
function sombraObjs(P, q, l, dd) { let s = 1; const o = add(q, mul(l, 0.02));
  for (let e = 0; e < P._obj.length; e++) { const ob = P._obj[e]; if (ob.m === 'acantilado' || ob.m === 'hito' || ob.sinSombra) continue; for (const bx of P._cajasS[e]) { const b = rayCaja(o, l, bx); if (!b || b[0] > dd) continue;
    let t = Math.max(b[0], 0.01); for (let i = 0; i < 48 && t < Math.min(b[1], dd); i++) { const h = ob.f(o[0] + l[0] * t, o[1] + l[1] * t, o[2] + l[2] * t); if (h < 0.004) return 0; s = Math.min(s, 6 * h / t); t += Math.max(h * 0.8, 0.03); } } }
  return cl(s); }
function iluminar(P, q, n, d, m, ao, op = {}) {
  const A = P._amb, col = [0, 0, 0], sky = 0.5 + 0.5 * n[1], dentro = op.dentro, kx = dentro ? 0.3 : 1;
  for (let k = 0; k < 3; k++) col[k] = m.alb[k] * (A.cielo[k] * sky * ao * (dentro ? 0.45 : 1.2) + (A.solC ? [0.16, 0.1, 0.06][k] * (0.5 - 0.5 * n[1]) * ao : 0));
  const v = mul(d, -1);
  if (A.solC) { const S = sol(P), ndl = Math.max(dot(n, S), 0); if (ndl > 0) { let sh = op.sinSombra ? 1 : sombraCoches(P, add(q, mul(n, 0.01)), S, 80, op.coche); if (sh > 0 && !op.sinSombraObj) sh *= sombraObjs(P, add(q, mul(n, 0.01)), S, 120);
      if (sh > 0) { const e = ndl * sh * (dentro ? 0.55 : 1); for (let k = 0; k < 3; k++) col[k] += m.alb[k] * A.solC[k] * e; if (m.spec) { const hv = nrm(add(S, v)), sp = Math.pow(Math.max(dot(n, hv), 0), m.rough || 40) * m.spec * 0.35 * e; for (let k = 0; k < 3; k++) col[k] += sp * A.solC[k]; } } }
    if (m.trans) { const tr = Math.pow(Math.max(0, -dot(d, S)), 4) * m.trans; for (let k = 0; k < 3; k++) col[k] += m.alb[k] * A.solC[k] * tr; } }
  else { const ndl = Math.max(dot(n, LUNA), 0); if (ndl > 0) { const sh = op.sinSombra ? 1 : sombraCoches(P, add(q, mul(n, 0.01)), LUNA, 60, op.coche); for (let k = 0; k < 3; k++) col[k] += m.alb[k] * A.luna[k] * ndl * sh * kx; } }
  for (const L of P._luces) { if (op.coche && L.de === op.coche && dentro) continue; const I = irradiar(L, q, n); if (!I) continue; let sh = 1;
    if (L.sombra && !op.sinSombra && I.k > 0.002) sh = sombraCoches(P, add(q, mul(n, 0.01)), I.l, I.dd, op.coche);
    if (sh <= 0) continue; const e = I.k * sh * kx * (0.55 + 0.45 * ao); for (let k = 0; k < 3; k++) col[k] += m.alb[k] * L.c[k] * e;
    if (m.spec) { const hv = nrm(add(I.l, v)), sp = Math.pow(Math.max(dot(n, hv), 0), m.rough || 40) * m.spec * 0.12 * e; for (let k = 0; k < 3; k++) col[k] += sp * L.c[k]; } }
  const rd = dot(d, n), r = sub(d, mul(n, 2 * rd)), fres = Math.pow(1 - Math.max(0, -rd), 5), kr = (m.coat || 0) * (0.04 + 0.9 * fres);
  if (kr > 0.005) { const env = dentro ? mul(A.cielo, 0.12) : entorno(r, P); for (let k = 0; k < 3; k++) col[k] = col[k] * (1 - kr * 0.5) + env[k] * kr * ao; }
  if (m.emit) for (let k = 0; k < 3; k++) col[k] += m.emit[k];
  return col; }
function entorno(r, P) { if (r[1] >= 0) { const hc = colina(r, P); if (hc) return hc; let e = cielo(r, P);
    if (P.hora === 'noche') for (const L of P._luces) { if (L.tipo !== 'farola') continue; const v = sub(L.p, P.pos), dd = len(v); if (dd > 90) continue; const al = dot(r, mul(v, 1 / dd)); if (al > 0.995) e = add(e, mul(L.c, (al - 0.995) * 60 / (1 + dd * 0.05))); }
    return e; }
  const k = cl(-r[1] * 3); if (P.hora === 'noche') return [0.012 * (1 - 0.6 * k), 0.012 * (1 - 0.6 * k), 0.014 * (1 - 0.6 * k)];
  return mul(P.lugar === 'campo' ? [0.3, 0.22, 0.1] : [0.12, 0.11, 0.11], (1 - 0.5 * k) * (P.hora === 'alba' ? 0.7 : 1)); }
function sombrearCoche(P, c, q, d, nivel, pix) {
  const M = c.M, l = R.aLocal(M, q), E = c.E || {}, f = (x, y, z) => sdCoche(c, x, y, z); f(l[0], l[1], l[2]); const parte = PARTE, id = SUBID, ex = EXTRA;
  const nl = normalDe(f, l, 0.0015), n = nrm(R.dirMundo(M, nl));
  if (parte === 0 && c.tipo === 'abierto') { const g = VH.cristal(l); if (g && Math.abs(VH.cavidad(l[0], l[1], l[2])) < 0.08) return vidrio(P, c, q, d, n, l, g, nivel, pix); }
  let m, dentro = false;
  if (parte === 0) { const cav = c.tipo === 'abierto' ? VH.cavidad(l[0], l[1], l[2]) : 9;
    if (c.tipo === 'abierto' && Math.abs(cav) < 0.012) { dentro = true; m = l[1] > 1.2 ? { alb: [0.3, 0.29, 0.27], spec: 0.05, rough: 6 } : { alb: [0.05, 0.05, 0.055], spec: 0.4, rough: 30, coat: 0.05 }; }
    else { m = CO.material(id, l[0], l[1], l[2], nl, Object.assign({}, E, { color: c.color || E.color })); if (m.emit && c.luces === false && !(m.alb[0] > 0.3 && m.alb[2] < 0.1)) m = Object.assign({}, m, { emit: null }); } }
  else if (parte === 10) { dentro = true;
    if (id === 4 && c.S && c.S.nav) m = { alb: [0.01, 0.012, 0.016], spec: 1.8, rough: 400, coat: 0.5, emit: pantallaNav(l, c.S) };
    else if (id === 15 && nl[2] < -0.7 && nivel < 2) { const rr = sub(d, mul(n, 2 * dot(d, n))), tras = rayoMundo(P, add(q, mul(n, 0.004)), rr, pix, nivel + 1).c; return add(mul(tras, 0.82), [0.005, 0.005, 0.006]); }
    else m = CB.material(id, l, nl, c.S); }
  else if (parte === 20) { const H = c.S.hoja, v = sub(l, H.c), cs = Math.cos(H.yaw || 0), sn = Math.sin(H.yaw || 0), lx = (v[0] * cs - v[2] * sn) / 0.105, lz = (v[0] * sn + v[2] * cs) / 0.148, k = H.arruga || 0;
    let alb = [0.86, 0.85, 0.82];
    if (k < 0.6) { const ren = Math.abs(fract(lz * 9) - 0.5) < 0.05 && lx > -0.8 && lx < 0.55 && lz < 0.8 && lz > -0.85, gar = 0.5 + 0.5 * Math.sin(lx * 90 + lz * 13) * Math.sin(lx * 37);
      if (ren && gar > 0.35) alb = [0.25, 0.25, 0.3];                                                                                   // renglones de garabatos (ilegibles)
      for (let i = 0; i < 5; i++) { const cy = 0.65 - i * 0.33, cx = 0.75, dx = lx - cx, dy = lz - cy, e1 = Math.abs(dx - dy * 0.75), e2 = Math.abs(dx + dy * 0.75); if (Math.abs(dx) < 0.09 && Math.abs(dy) < 0.12 && Math.min(e1, e2) < 0.022) alb = [0.72, 0.06, 0.05]; }   // cruces rojas
      const rs = Math.hypot(lx - 0.35, (lz + 0.45) * 0.72); if (Math.abs(rs - 0.2) < 0.03 || (rs < 0.14 && Math.abs(fract((lx + lz) * 7) - 0.5) < 0.12)) alb = lerp3(alb, [0.75, 0.05, 0.06], 0.9 * (0.75 + 0.25 * n2(lx * 30, lz * 30)));   // sello rojo (sin texto)
      alb = lerp3(alb, [0.86, 0.85, 0.82], k * 1.6); }
    else alb = mul(alb, 0.85 + 0.15 * n2(l[0] * 300, l[2] * 300));
    m = { alb, spec: 0.1, rough: 8 }; dentro = true; }
  else if (parte === 23) { dentro = true; const frente = nl[2] < -0.8 && Math.abs(l[0]) < NAVP.w && Math.abs(l[1] - NAVP.y) < NAVP.h;
    m = frente ? { alb: [0.005, 0.006, 0.008], spec: 1.6, rough: 300, coat: 0.45, emit: mul(pantallaNav(l, c.S), c.S.nav.brillo || 1) } : { alb: [0.02, 0.02, 0.022], spec: 0.6, rough: 60, coat: 0.2 }; }
  else if (parte === 21) { dentro = true; m = ex === 1 ? { alb: [0.55, 0.05, 0.12], spec: 0.8, rough: 60, coat: 0.3 } : ex === 2 ? { alb: [0.6, 0.06, 0.14], spec: 0.9, rough: 60, coat: 0.35 } : { alb: [[0.32, 0.14, 0.05], [0.85, 0.6, 0.15], [0.5, 0.08, 0.1], [0.92, 0.85, 0.75]][ex - 10], spec: 1.4, rough: 120, coat: 0.5 }; }
  else if (parte === 22) { dentro = true; m = ex === 2 ? { alb: [0.22, 0.25, 0.3], spec: 0.1, rough: 6 } : { alb: [0.62, 0.38, 0.28], spec: 0.35, rough: 20, piel: true, trans: 0.25 }; }
  else m = CO.materialRueda(parte - 1, l[0], l[1], l[2], E);
  let ao = 1; { let o = 0, wgt = 1; for (let i = 1; i <= 5; i++) { const hh = 0.025 * i, dd = f(l[0] + nl[0] * hh, l[1] + nl[1] * hh, l[2] + nl[2] * hh); o += (hh - dd) * wgt; wgt *= 0.6; } ao = cl(1 - 4.5 * o, 0.15, 1); }
  if (!dentro) ao *= mix(0.5, 1, cl(q[1] / 0.45 + 0.3 * n[1]));
  let col = iluminar(P, q, n, d, m, ao, { dentro, coche: c, sinSombraObj: dentro });
  if (dentro && c.S) { const ls = c.S.luzSalp == null ? 1 : c.S.luzSalp;
    if (ls > 0) { const Lp = R.aMundo(M, [0, 0.93, 0.6]), v2 = sub(Lp, q), d22 = dot(v2, v2), nd2 = Math.max(dot(n, nrm(v2)), 0), k2 = ls * 0.16 / (d22 + 0.05) * nd2 * ao; for (let i = 0; i < 3; i++) col[i] += m.alb[i] * [0.35, 0.55, 0.9][i] * k2; } }
  if (m.piel) for (let i = 0; i < 3; i++) col[i] += m.alb[i] * [0.25, 0.08, 0.05][i] * ao * 0.05;
  return col; }
function vidrio(P, c, q, d, n, l, g, nivel, pix) {
  const f = (x, y, z) => sdCoche(c, x, y, z), ld = R.dirLocal(c.M, d); let t = 0.004;
  for (let i = 0; i < 40; i++) { const lp = add(l, mul(ld, t)), s = f(lp[0], lp[1], lp[2]); if (s > 0.002) break; t += Math.max(-s, 0.003); }
  const p = add(q, mul(d, t + 0.002)), tinte = g.zona === 'parab' ? 0.85 : (P.tinteLunas || 0.5), tras = nivel < 3 ? rayoMundo(P, p, d, pix, nivel + 1).c : [0.01, 0.01, 0.012];
  const rd = dot(d, n), rr = sub(d, mul(n, 2 * rd)), fres = 0.04 + 0.96 * Math.pow(1 - Math.abs(rd), 5), env = entorno(rr, P), col = [0, 0, 0];
  for (let k = 0; k < 3; k++) col[k] = tras[k] * tinte + env[k] * fres * 0.9;
  return col; }
function sombrearObj(P, e, q, d) {
  const f = e.f, n = normalDe(f, q, e.m === 'arbol' ? 0.03 : e.m === 'acantilado' ? 0.05 : 0.004); let m, ao = 1;
  if (e.m === 'bionda' || e.m === 'biondaMed') m = { alb: [0.46, 0.48, 0.5], spec: 1.6, rough: 40, coat: 0.35 };
  else if (e.m === 'hito') { const banda = q[1] > 0.72 && q[1] < 0.9, capta = q[1] > 0.78 && q[1] < 0.86 && Math.abs(n[2]) > 0.5; m = { alb: capta ? [0.9, 0.5, 0.05] : (banda ? [0.03, 0.03, 0.03] : [0.74, 0.74, 0.72]), spec: 0.4, rough: 20, retro: capta ? [9, 4.5, 0.6] : null }; }
  else if (e.m === 'farola') { m = { alb: [0.12, 0.125, 0.13], spec: 0.8, rough: 80, coat: 0.3 }; const F = e.F; if (P.hora === 'noche' && q[1] < F.cab[1] - 0.05 && Math.abs(q[0] - F.cab[0]) < 0.4 && n[1] < -0.5) m = { alb: [0.9, 0.85, 0.7], emit: [16, 8.4, 2.4], spec: 1, rough: 50 }; }
  else if (e.m === 'cartel' || e.m === 'baliza') { const C = e.C || e.B, frente = n[2] < -0.7 && (e.m === 'baliza' ? q[1] > 1.0 : q[1] > C.y0);
    if (!frente) m = { alb: [0.35, 0.36, 0.38], spec: 0.8, rough: 60, coat: 0.2 };
    else { const hw = e.m === 'baliza' ? 0.42 : C.w, cy = e.m === 'baliza' ? 1.3 : (C.y0 + C.y1) / 2, hh = e.m === 'baliza' ? 0.32 : (C.y1 - C.y0) / 2, u = (q[0] - C.x) / hw, v = (q[1] - cy) / hh;   // u, v ∈ [-1, 1]
      let blanco = Math.max(Math.abs(u), Math.abs(v)) > 0.93 && Math.max(Math.abs(u), Math.abs(v)) < 0.97 ? 1 : 0;                          // ribete blanco
      if (e.m === 'baliza') { const a = Math.abs(u * 1.4 + v * 0.0) - 0.0, flecha = Math.max(Math.abs(u) * 0.9 + (v - 0.1) * 1.0 - 0.55, -(v - 0.1) - 0.0, -0.0) ; blanco = Math.max(blanco, (Math.abs(u) < 0.16 && v < 0.2 && v > -0.75) || (v > 0.0 && v < 0.75 && Math.abs(u) < 0.75 - v) ? 1 : 0); void a; void flecha; }
      else { const fx = u - 0.35, fy = v + 0.05, eje = Math.abs(fx * 0.7 - fy * 0.7) < 0.065 && fx + fy > -0.95 && fx + fy < 0.55, cab = (fx + fy) > 0.35 && (fx + fy) < 0.95 && Math.abs(fx - fy) < 0.95 - (fx + fy);   // flecha diagonal arriba-derecha
        const mon = v < -0.2 && v > -0.65 && u > -0.85 && u < -0.1 && (v + 0.65) < 0.9 * (0.38 - Math.abs(u + 0.48)) * 2.2;   // silueta genérica: montes
        const sol0 = Math.hypot((u + 0.62) * 1.0, (v - 0.32) * 1.9) < 0.13, raya = Math.abs(v - 0.05) < 0.035 && u > -0.85 && u < 0.05;
        blanco = Math.max(blanco, eje || cab || mon || sol0 || raya ? 1 : 0); }
      const ret = P.hora === 'noche' ? 1.6 : 1; m = { alb: blanco ? [0.82, 0.84, 0.86].map(c => c * ret) : [0.02, 0.24, 0.12], spec: 0.5, rough: 30, coat: 0.15 }; } }
  else if (e.m === 'arbol') { const A = e.A, tronco = q[1] < A.h * (A.pino ? 0.8 : 0.58) && Math.hypot(q[0] - A.x, q[2] - A.z) < 0.4;
    if (tronco) m = { alb: [0.16, 0.12, 0.09], spec: 0.05, rough: 6 };
    else { const v = n2(q[0] * 3.1 + q[2] * 2.3, q[1] * 3.3), oscuro = 0.55 + 0.6 * v; m = { alb: (A.pino ? [0.07, 0.11, 0.05] : [0.1, 0.13, 0.05]).map(c => c * oscuro), spec: 0.1, rough: 8, trans: 0.35 }; }
    ao = 0.5 + 0.5 * cl((q[1] - A.h * 0.35) / (A.h * 0.6)); }
  else if (e.m === 'muro') { const v = n2(q[2] * 4.1 + q[1] * 2, q[0] * 3), pied = 0.75 + 0.35 * n2(Math.floor(q[2] / 0.32) * 1.7, Math.floor(q[1] / 0.2) * 2.3), junta = Math.abs(fract(q[1] / 0.2) - 0.5) > 0.42 || Math.abs(fract(q[2] / 0.32 + 0.5 * Math.floor(q[1] / 0.2)) - 0.5) > 0.45;
    m = { alb: (junta ? [0.2, 0.18, 0.15] : [0.5, 0.44, 0.36]).map(c => c * pied * (0.85 + 0.2 * v)), spec: 0.08, rough: 8 }; ao = 0.6 + 0.4 * cl(q[1] / 0.6); }
  else if (e.m === 'barandilla') m = { alb: [0.07, 0.08, 0.09], spec: 1.2, rough: 90, coat: 0.4 };
  else { const v = fbm(q[0] * 0.3, q[1] * 0.3, 4), estr = 0.5 + 0.5 * Math.sin(q[1] * 2.2 + 3 * v); m = { alb: lerp3([0.32, 0.27, 0.22], [0.5, 0.42, 0.33], estr).map(c => c * (0.7 + 0.5 * v)), spec: 0.1, rough: 8 }; ao = 0.7; }
  if (e.m !== 'arbol' && e.m !== 'muro' && e.m !== 'acantilado') { let o = 0, wgt = 1; for (let i = 1; i <= 3; i++) { const hh = 0.08 * i, dd = f(q[0] + n[0] * hh, q[1] + n[1] * hh, q[2] + n[2] * hh); o += (hh - dd) * wgt; wgt *= 0.6; } ao = cl(1 - 2 * o, 0.3, 1); }
  let col = iluminar(P, q, n, d, m, ao, { sinSombra: e.m === 'acantilado', sinSombraObj: e.m === 'arbol' || e.m === 'acantilado' });
  if (m.retro) { let ef = 0; for (const L of P._luces) if (L.tipo === 'foco') { const I = irradiar(L, q, null); if (I) ef += I.k * L.c[0] / 30; } for (let k = 0; k < 3; k++) col[k] += m.retro[k] * Math.min(ef, 0.6) * 1.4; }
  return col; }
// mar: olas por ruido, reflejo de Fresnel del cielo y camino de luz del sol
function mar(P, q, d) { const t = P.t || 0, e = 0.25, w = (x, z) => 0.5 * fbm(x * 0.06 + t * 0.05, z * 0.09 - t * 0.04, 4) + 0.25 * n2(x * 0.5 - t * 0.3, z * 0.7 + t * 0.2);
  const hx = (w(q[0] + e, q[2]) - w(q[0] - e, q[2])) / (2 * e), hz = (w(q[0], q[2] + e) - w(q[0], q[2] - e)) / (2 * e), lejos = cl(len(sub(q, P.pos)) / 900), amp = mix(0.9, 0.25, lejos);
  const n = nrm([-hx * amp, 1, -hz * amp]), rd = dot(d, n), r = sub(d, mul(n, 2 * rd)), fres = 0.02 + 0.98 * Math.pow(1 - Math.abs(rd), 5);
  const S = sol(P), sk = cielo([r[0], Math.abs(r[1]), r[2]], P), sv = Math.max(dot(r, S), 0), A = P._amb;
  let c = mul([0.03, 0.06, 0.08], 0.7 + 0.3 * n[1]); if (A.solC) c = add(c, mul([0.06, 0.05, 0.04], 0.5));
  c = add(mul(c, 1 - fres), mul(sk, fres)); if (A.solC) c = add(c, mul(A.solC, Math.pow(sv, 600) * 6 + Math.pow(sv, 60) * 0.15));
  const esp = Math.pow(cl(1 - Math.abs(fract(q[0] * 0.05 + q[2] * 0.02 + fbm(q[0] * 0.02, q[2] * 0.02, 2) * 4 - t * 0.1) - 0.5) * 2), 40) * 0.08 * (1 - lejos); c = add(c, [esp, esp, esp]);
  return c; }
function rayoMundo(P, o, d, pix, nivel = 0) {
  let T = 1e9, tipo = 0, quien = null;
  for (const c of P.coches) { const s = c.bs, vx = s[0] - o[0], vy = s[1] - o[1], vz = s[2] - o[2], tp = vx * d[0] + vy * d[1] + vz * d[2], q2 = vx * vx + vy * vy + vz * vz - tp * tp;
    if ((q2 > s[3] * s[3] || tp + s[3] < 0) && vx * vx + vy * vy + vz * vz > s[3] * s[3]) continue;
    const M = c.M, lo = R.aLocal(M, o), ld = R.dirLocal(M, d), b = rayCaja(lo, ld, CAJA); if (!b || b[0] > T) continue;
    const th = marchar((x, y, z) => sdCoche(c, x, y, z), lo, ld, Math.max(b[0], 0), Math.min(b[1], T), Math.max(0.0004, tp * pix * 0.4), nivel ? 140 : 260); if (th > 0 && th < T) { T = th; tipo = 2; quien = c; } }
  for (let e = 0; e < P._obj.length; e++) { const ob = P._obj[e]; for (const bx of P._cajas[e]) { const b = rayCaja(o, d, bx); if (!b || b[0] > T) continue;
    const th = marchar(ob.f, o, d, b[0], Math.min(b[1], T), Math.max(0.002, b[0] * pix * 0.6), nivel ? 60 : (ob.m === 'arbol' || ob.m === 'acantilado' ? 90 : 120)); if (th > 0 && th < T) { T = th; tipo = 3; quien = ob; } } }
  if (d[1] < -1e-6) { const tg = -o[1] / d[1]; if (tg < T) { const qx = o[0] + d[0] * tg, qz = o[2] + d[2] * tg;
      if (P.lugar === 'campo' && qz > borde(qx)) { const ts = (SEA - o[1]) / d[1]; if (ts < T) { T = ts; tipo = 4; } } else { T = tg; tipo = 1; } } }
  else if (P.lugar === 'campo' && o[1] < 0 && d[1] < 0) { const ts = (SEA - o[1]) / d[1]; if (ts < T) { T = ts; tipo = 4; } }
  let c, prof = 1e5; const A = P._amb;
  if (!tipo) c = colina(d, P) || cielo(d, P);
  else { const q = add(o, mul(d, T)); prof = T;
    if (tipo === 1) { const ay = Math.max(Math.abs(d[1]), 0.02), fpx = T * pix, fz = fpx / ay * Math.abs(d[2]) + fpx, fx = fpx / ay * Math.abs(d[0]) + fpx;
      const S = suelo(q[0], q[2], fx, fz, P), ao = aoSuelo(P, q), n = S.rug ? nrm(S.rug) : [0, 1, 0];
      c = iluminar(P, q, n, d, { alb: S.alb, spec: S.spec * (1 - 0.5 * S.linea), rough: S.rough }, ao, {});
      if (S.linea > 0 && P.hora === 'noche') { let ef = 0; for (const L of P._luces) if (L.tipo === 'foco') { const I = irradiar(L, q, n); if (I) ef += I.k; } for (let k = 0; k < 3; k++) c[k] += S.alb[k] * ef * 30 * 0.9 * S.linea; }
      if (S.emit) for (let k = 0; k < 3; k++) c[k] += S.emit[k];
      { const fres = Math.pow(1 - ay, 5) * 0.25 * S.spec; const env = cielo([d[0], -d[1], d[2]], P); for (let k = 0; k < 3; k++) c[k] += env[k] * fres; } }
    else if (tipo === 2) c = sombrearCoche(P, quien, q, d, nivel, pix);
    else if (tipo === 4) c = mar(P, q, d);
    else c = sombrearObj(P, quien, q, d);
    const kf = 1 - Math.exp(-T / (P.hora === 'noche' ? 420 : (P.lugar === 'campo' ? 900 : 650))); c = lerp3(c, A.niebla, kf); }
  return { c, prof }; }
function aoSuelo(P, q) { let k = 1; for (const c of P.coches) { const dx = q[0] - c.x, dz = q[2] - c.z; if (dx * dx + dz * dz > 40) continue; const l = R.aLocal(c.M, [q[0], 0, q[2]]);
  const d = box3(Math.abs(l[0]) - 0.82, 0, Math.abs(l[2]) - 2.0); k *= 1 - 0.85 * sm(0.6, -0.15, d) * cl(1.2 - (c.alt || 0)); }
  if (P.lugar === 'campo') { const dm = sdMuro(q[0], 0.3, q[2]); if (dm < 1) k *= 0.6 + 0.4 * cl(dm); } return k; }
function prepararMundo(P) { P.lugar = P.lugar || 'autovia'; P.hora = P.hora || 'ocaso'; prepararCoches(P); P._amb = ambiente(P);
  const L = lucesEscena(P); P._luces = L.filter(l => len(sub(l.p, P.pos)) < (l.rango + (P.vista || 260)));
  P._obj = P.lugar === 'campo' ? OBJ_CAM : OBJ_AUT; const o = P.pos, V = P.vista || 600, z0 = o[2] - V, z1 = o[2] + V;
  const cerca = (e, b) => !(b[5] < z0 || b[2] > z1) && !(e.m === 'arbol' && Math.hypot((b[0] + b[3]) / 2 - o[0], (b[2] + b[5]) / 2 - o[2]) > V);
  P._cajas = P._obj.map(e => e.cajaF(z0, z1).filter(b => cerca(e, b)));
  // cajas para las sombras del sol: alrededor de lo que se ve (algo más amplio hacia el sol)
  P._cajasS = P._cajas; }
function trazar(P, w, h, filas) {
  const C = R.camara(P, w, h), col = new Float32Array(w * filas.length * 3), depth = new Float32Array(w * filas.length); prepararMundo(P);
  for (let jj = 0; jj < filas.length; jj++) { const j = filas[jj]; for (let i = 0; i < w; i++) {
    const { c, prof } = rayoMundo(P, C.pos, C.rayo(i, j), C.pix), k3 = 3 * (jj * w + i); col[k3] = c[0]; col[k3 + 1] = c[1]; col[k3 + 2] = c[2]; depth[jj * w + i] = prof; } }
  return { col, depth }; }

// ============================================================================ post: estelas, halos, desenfoque, fundido + acabado de reventon
function post(P, w, h, col, depth) {
  const C = R.camara(P, w, h), s = h / 1280, ex = P.expo || 1;
  if (ex !== 1) for (let k = 0; k < col.length; k++) col[k] *= ex;
  if (P.apertura > 0) dof(P, w, h, col, depth);
  // estelas de luz (faros y pilotos del tráfico con exposición larga): trazo con prueba de profundidad
  for (const S of P.estelas || []) { const A = C.proy(S.a), B = C.proy(S.b); if (!A || !B) continue; const L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L > h * 1.5) continue; const n = Math.max(2, Math.ceil(L * 1.2)), rr = Math.max(0.8 * s, Math.min(4 * s, (S.r || 0.12) / Math.min(A[2], B[2]) / (2 * C.th) * h));
    for (let k = 0; k <= n; k++) { const u = k / n, x = mix(A[0], B[0], u), y = mix(A[1], B[1], u), zz = mix(A[2], B[2], u); if (x < -5 || y < -5 || x > w + 5 || y > h + 5) continue; const ix = Math.round(x), iy = Math.round(y);
      if (ix >= 0 && iy >= 0 && ix < w && iy < h && depth[iy * w + ix] < zz - 0.6) continue; const a = S.i * ex * Math.min(1, 2.5 / n) * (S.cola ? Math.pow(u, 1.5) : 1) * 6, R2 = Math.ceil(rr * 2.2);
      for (let j = Math.max(0, iy - R2); j <= Math.min(h - 1, iy + R2); j++) for (let i = Math.max(0, ix - R2); i <= Math.min(w - 1, ix + R2); i++) { const dx = i - x, dy = j - y, g = Math.exp(-(dx * dx + dy * dy) / (rr * rr)) * a, kk = 3 * (j * w + i); for (let q = 0; q < 3; q++) col[kk + q] += S.c[q] * g; } } }
  for (const H of P.halos || []) { const pr = C.proy(H.p); if (!pr) continue; const [px, py, pz] = pr; if (px < -200 * s || px > w + 200 * s || py < -200 * s || py > h + 200 * s) continue;
    const ii = Math.round(px), jj = Math.round(py); if (ii >= 0 && jj >= 0 && ii < w && jj < h && depth[jj * w + ii] < pz - (H.tol || 0.4)) continue;
    const R0 = Math.min(18 * s, Math.max(1.0 * s, (H.r || 0.15) / pz / (2 * C.th) * h)), RC = Math.min(60 * s, R0 * (H.corona || 7)), I = (H.i || 1) * ex, RM = RC * 5, rx = Math.ceil(H.raya ? RM * 2.2 : RM), ry = Math.ceil(RM);
    for (let j = Math.max(0, jj - ry); j <= Math.min(h - 1, jj + ry); j++) for (let i = Math.max(0, ii - rx); i <= Math.min(w - 1, ii + rx); i++) { const dx = i - px, dy = j - py, r2 = dx * dx + dy * dy, r = Math.sqrt(r2), ven = Math.pow(cl(1 - r / RM), 2);
      let g = Math.exp(-r2 / (R0 * R0)) * 2.2 + Math.exp(-r / RC) * 0.22 * ven; if (H.raya) g += Math.exp(-dy * dy / (R0 * R0 * 0.3)) * Math.exp(-Math.abs(dx) / (RC * 2.5)) * 0.1 * Math.pow(cl(1 - Math.abs(dx) / (RM * 2.2)), 2); const k = 3 * (j * w + i);
      for (let q = 0; q < 3; q++) col[k + q] += H.c[q] * g * I; } }
  const out = R.post(Object.assign({}, P, { cruz: 0, flechas: null }), w, h, col, depth, P.t || 0);
  if (P.fundido > 0) { const f = 1 - cl(P.fundido); for (let k = 0; k < out.length; k++) out[k] = out[k] * f; }
  return out; }
function cajaBlur(src, w, h, r) { const tmp = new Float32Array(src.length), out = new Float32Array(src.length), n = 2 * r + 1;
  for (let j = 0; j < h; j++) for (let q = 0; q < 3; q++) { let acc = 0; for (let i = -r; i <= r; i++) acc += src[3 * (j * w + cl(i, 0, w - 1)) + q];
    for (let i = 0; i < w; i++) { tmp[3 * (j * w + i) + q] = acc / n; acc += src[3 * (j * w + Math.min(w - 1, i + r + 1)) + q] - src[3 * (j * w + Math.max(0, i - r)) + q]; } }
  for (let i = 0; i < w; i++) for (let q = 0; q < 3; q++) { let acc = 0; for (let j = -r; j <= r; j++) acc += tmp[3 * (cl(j, 0, h - 1) * w + i) + q];
    for (let j = 0; j < h; j++) { out[3 * (j * w + i) + q] = acc / n; acc += tmp[3 * (Math.min(h - 1, j + r + 1) * w + i) + q] - tmp[3 * (Math.max(0, j - r) * w + i) + q]; } }
  return out; }
function dof(P, w, h, col, depth) { const s = h / 1280, foco = P.foco || len(sub(P.mira, P.pos)), r1 = Math.max(1, Math.round(2.5 * s)), r2 = Math.max(2, Math.round(7 * s)), B1 = cajaBlur(col, w, h, r1), B2 = cajaBlur(B1, w, h, r2);
  for (let k = 0; k < w * h; k++) { const z = Math.min(depth[k], 400), c = P.apertura * s * Math.abs(1 - foco / z) * 16; if (c < 0.7) continue; const u = cl((c - 0.7) / (r1 * 1.6)), v = cl((c - r1 * 1.6) / (r2 * 1.8));
    for (let q = 0; q < 3; q++) { const a = mix(col[3 * k + q], B1[3 * k + q], u); col[3 * k + q] = mix(a, B2[3 * k + q], v); } } }
module.exports = { trazar, post, camara: R.camara, rayoMundo, prepararMundo, sdCoche, suelo, zonaAut, zonaCampo, sdBionda, sdMuro, sdArbol, sdBarandilla, ARB, MIR, xc, dxc, borde, SAL, xSal, CART, FAR, XB, ESPEJO, SEA,
  marcoCoche: R.marcoCoche, aLocal: R.aLocal, aMundo: R.aMundo, dirMundo: R.dirMundo, dirLocal: R.dirLocal, sol };
