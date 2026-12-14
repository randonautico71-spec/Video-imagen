'use strict';
/* PLAN DE «SI TE QUEDAS DORMIDO AL VOLANTE»: 13 planos, cada uno un clip independiente (0,5 s de margen antes en los de acción y
   1,5 s después). τ = tiempo del clip; la acción nominal va de m0 a m0 + dur. plano(n, τ) -> P para cgi.trazar/post.
   La simulación (fisica.js) da el microsueño de 99 m y el choque; P2 pasa a cámara lenta (0,35×) en el contacto y los 0,8 s siguientes. */
const E = require('./cgi.js'), F = require('./fisica.js'), CB = require('../vaho/cabina.js'), CD = require('./conductor.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a)), nrm = a => mul(a, 1 / (len(a) || 1));
const h1 = x => fract(Math.sin(x * 91.3 + 7.1) * 43758.5453), lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const ease = x => { x = cl(x); return x * x * (3 - 2 * x); };
const ROJO = [0.7, 0.018, 0.015], PINT = [[0.82, 0.84, 0.87], [0.05, 0.05, 0.06], [0.5, 0.52, 0.56], [0.08, 0.22, 0.55]];

// ------------------------------------------------------------------ simulaciones
const S1 = F.simular(F.ESC.microsueno());                       // el microsueño de 99 m y el choque
const TI = S1.ev.tImpacto, TP = S1.ev.tParada || TI + 3.8;      // ≈ 3,02 s y ≈ 6,84 s
const S6 = F.simular(F.ESC.corrige({ tc: 2.25 }));              // P6: pisa la banda sonora y corrige
const S8 = F.simular(F.ESC.microsueno({ tc: 3.0, dk: 0.035, d0: 0.0004 }));   // P8: deriva más lenta que cruza el carril entero
const T8 = S8.ev.tImpacto;
// P2: tiempo de la simulación según el tiempo de pantalla (a = τ − m0): llegada a tiempo real, contacto y 0,8 s a 0,35×, resto a tiempo real
const P2A = 2.35, P2L = TI - P2A, P2S = 0.8 / 0.35;
const tsP2 = a => a < P2L ? P2A + a : (a < P2L + P2S ? TI + (a - P2L) * 0.35 : TI + 0.8 + (a - P2L - P2S));
const PLANOS = {
  1: { dur: 2.0, m0: 0.5, ini: 0.0, nombre: 'microsueno_120', claves: { cabeza_cae: 1.4, pisa_linea: 2.38 } },
  2: { dur: +(P2L + P2S + (TP - TI - 0.8) + 0.1).toFixed(2), m0: 0.5, ini: 2.0, nombre: 'choque_bionda', claves: { contacto: +(0.5 + P2L).toFixed(2), fin_camara_lenta: +(0.5 + P2L + P2S).toFixed(2) } },
  3: { dur: 3.4, m0: 0.0, ini: 4.4, nombre: 'se_frota_los_ojos_y_sale', claves: { frota: 0.4, intermitente: 1.4 } },
  4: { dur: 3.0, m0: 0.0, ini: 7.8, nombre: 'aparca_siesta_20min', claves: { apaga: 1.5, reloj: 1.6 } },
  5: { dur: 2.2, m0: 0.0, ini: 10.8, nombre: 'ventanilla_y_radio', claves: { ventanilla: 0.1, radio: 0.9 } },
  6: { dur: 3.8, m0: 0.5, ini: 13.0, nombre: 'banda_sonora_corrige', claves: { banda: 0, corrige: 0 } },
  7: { dur: 2.2, m0: 0.0, ini: 16.8, nombre: 'rostro_ojos_se_cierran', claves: { ojos: 0.7, cabeza: 1.3 } },
  8: { dur: 4.0, m0: 0.0, ini: 19.0, nombre: 'cruza_el_carril_fundido', claves: { empieza_fundido: 3.35, negro: 4.0 } },
  9: { dur: 2.9, m0: 0.0, ini: 23.0, nombre: 'taza_de_cafe', claves: { taza: 0.3 } },
  10: { dur: 2.8, m0: 0.0, ini: 25.9, nombre: 'siesta_en_el_area', claves: {} },
  11: { dur: 3.8, m0: 0.0, ini: 28.7, nombre: 'aereo_99m', claves: {} },
  12: { dur: 3.5, m0: 0.0, ini: 32.5, nombre: 'baja_a_la_bionda_intacta', claves: {} },
  13: { dur: 5.0, m0: 0.0, ini: 36.0, nombre: 'amanece_y_se_va', claves: {} },
};
for (const k in PLANOS) PLANOS[k].total = +(PLANOS[k].m0 + PLANOS[k].dur + 1.5).toFixed(2);
// P6: momentos de la banda sonora y de la corrección (de la simulación)
{ let tb = null; for (let t = 0; t < 5; t += 0.01) { const s = S6.en(t), xr = s.x + 0.9 * Math.cos(s.yaw) + 1.3 * Math.sin(s.yaw); if (tb == null && xr > E.BANDA[0]) tb = t; } PLANOS[6].claves.banda = +(0.5 + tb - 0.6).toFixed(2); PLANOS[6].claves.corrige = +(0.5 + 2.25 - 0.6).toFixed(2); }

// ------------------------------------------------------------------ coche protagonista
const RUEDA_D = [0.9, 1.3];
function enBanda(s) { const c = Math.cos(s.yaw), sn = Math.sin(s.yaw); let k = 0; for (const [lx, lz] of [[0.78, 1.33], [0.78, -1.31], [-0.78, 1.33], [-0.78, -1.31]]) { const x = s.x + lx * c + lz * sn; if (x > E.BANDA[0] && x < E.BANDA[1]) k++; } return k; }
function heroe(s, op = {}) {   // s: estado de la simulación (x, z, yaw, roll, pitch, giro, w, dir) o { x, z, yaw }
  const t = op.t || 0, cond = CD.conductor(Object.assign({ ojos: 0, cabeceo: 0.04 }, op.cond || {}));
  const S = Object.assign({ ocupantes: op.sinConductor ? [] : [cond], t, boton: {}, pulsa: {}, luzSalp: 1, encendido: 1 }, op.S || {});
  const vib = enBanda(s) && !op.quieto ? 1 : 0, jit = (k) => (h1(Math.floor(t * 30) * 7.3 + k) - 0.5) * 2 * vib;
  const c = { tipo: 'abierto', heroe: true, x: s.x, z: s.z, yaw: s.yaw || 0, roll: (s.roll || 0) * 0.8 + 0.006 * jit(1), pitch: (s.pitch || 0) * 0.8 + 0.004 * jit(2), alt: 0.004 * jit(3), color: ROJO, S, luces: op.luces,
    E: Object.assign({ giro: s.giro || [0, 0, 0, 0].map(() => (s.z || 0) / 0.315), w: s.w || [0, 0, 0, 0].map(() => (op.v || 0) / 0.315), dir: s.dir || 0, comp: [0, 0, 0, 0].map((_, k) => 0.006 * jit(k + 4)), freno: 0, cruce: op.luces === false ? 0 : 1, intermit: {} }, op.E || {}) };
  // las ruedas no atraviesan el suelo: con balanceo o cabeceo fuertes (golpe) el coche se levanta por el lado contrario
  { const M = E.marcoCoche(c); let mn = 0; for (const [wx, wz] of [[-0.775, 1.33], [0.775, 1.33], [-0.775, -1.31], [0.775, -1.31]]) { const q = E.aMundo(M, [wx, 0, wz]); mn = Math.min(mn, q[1]); } if (mn < 0) c.alt -= mn; }
  return c; }
function trafico(t, op = {}) {   // coches lejanos: contrarios con faros y un camión por delante (solo luces y ruedas girando)
  const L = [], z0 = op.z0 || 0;
  for (const [x, zz, v, col] of [[-15.25, 260, 31, 0], [-11.75, 520, 27, 2], [-15.25, 900, 30, 1]]) { const z = z0 + zz - v * t; L.push({ tipo: 'turismo', x, z, yaw: Math.PI, color: PINT[col], luces: true, E: { giro: [0, 0, 0, 0].map(() => -z / 0.315), w: [v / 0.315, v / 0.315, v / 0.315, v / 0.315], dir: 0, comp: [0, 0, 0, 0], cruce: 1, intermit: {} } }); }
  if (!op.sinCamion) { const z = z0 + 330 + 24 * t; L.push({ tipo: 'camion', x: 5.25, z, yaw: 0, color: [0.82, 0.83, 0.85], faros: true }); }
  if (op.delante) { const z = z0 + 160 + 29 * t; L.push({ tipo: 'turismo', x: 1.75, z, yaw: 0, color: PINT[2], luces: true, E: { giro: [0, 0, 0, 0].map(() => z / 0.315), w: [92, 92, 92, 92], dir: 0, comp: [0, 0, 0, 0], cruce: 1, intermit: {} } }); }
  return L; }
const W = (c, l) => { const M = E.marcoCoche(c); return E.aMundo(M, l); };
// halos de las luces que se ven en el plano
function halos(P) { const H = [];
  for (const F of E.FAR) { if (Math.abs(F.z - P.pos[2]) > 500) continue; H.push({ p: [F.cab[0], F.cab[1] - 0.14, F.z], c: F.t === 'led' ? [0.9, 0.95, 1.05] : [1.0, 0.52, 0.16], i: 0.55, r: 0.4, corona: 5 }); }
  for (const c of P.coches) { if (c.tipo === 'camion') { H.push({ p: W(c, [-0.9, 1.0, -8.25]), c: [1, 0.05, 0.02], i: 0.35, r: 0.08 }, { p: W(c, [0.9, 1.0, -8.25]), c: [1, 0.05, 0.02], i: 0.35, r: 0.08 }); continue; }
    const Ec = c.E || {}; if (c.luces === false) continue;
    for (const s of [-1, 1]) { if (!(s > 0 && Ec.faroRoto > 0.5)) H.push({ p: W(c, [s * 0.58, 0.72, 2.07]), c: [1, 0.95, 0.86], i: c.heroe ? 0.45 : 0.6, r: 0.08, raya: true, corona: 4 });
      H.push({ p: W(c, [s * 0.64, 0.8, -2.17]), c: [1, 0.04, 0.02], i: 0.14 * (1 + 2 * (Ec.freno || 0)), r: 0.06, corona: 4 }); }
    const it = Ec.intermit || {}; if (it.der) { H.push({ p: W(c, [0.82, 0.74, 2.0]), c: [1, 0.48, 0.05], i: 0.8, r: 0.08 }, { p: W(c, [0.82, 0.8, -2.12]), c: [1, 0.48, 0.05], i: 0.8, r: 0.08 }); } }
  return H; }
function huellasHasta(S, ts) { const segs = [], ult = {}; for (const m of S.marcas) { if (m.t > ts) break; const u = ult[m.k]; if (u && m.t - u.t < 0.08) segs.push({ a: [u.x, u.z], b: [m.x, m.z], w: 0.1, int: Math.min(u.int, m.int) * 0.85 }); ult[m.k] = m; } return segs; }
// piezas sueltas (cristales y plásticos) del golpe: balística + rozamiento en el suelo
const PIEZAS = (() => { const s0 = S1.en(TI), L = []; const c = Math.cos(s0.yaw), sn = Math.sin(s0.yaw), p0 = [s0.x + 0.85 * c + 1.95 * sn, 0.65, s0.z + 1.95 * c - 0.85 * sn];
  for (let i = 0; i < 90; i++) { const vid = i < 55, v = [(h1(i * 3.1) - 0.75) * 6, 1 + h1(i * 5.7) * 4.5, s0.vz * (0.45 + 0.45 * h1(i * 7.9))], r = vid ? 0.012 + 0.02 * h1(i * 2.3) : 0.03 + 0.05 * h1(i * 4.1);
    L.push({ p0: add(p0, [(h1(i) - 0.5) * 0.3, (h1(i + 9) - 0.5) * 0.3, (h1(i + 4) - 0.5) * 0.5]), v, r, vid, t0: TI + 0.02 + 0.08 * h1(i * 11) }); } return L; })();
function piezas(ts) { const out = []; for (const p of PIEZAS) { const u = ts - p.t0; if (u < 0) continue; const tv = p.v[1] / 9.81 + Math.sqrt(p.v[1] * p.v[1] + 2 * 9.81 * p.p0[1]) / 9.81; let q;
    if (u < tv) q = [p.p0[0] + p.v[0] * u, p.p0[1] + p.v[1] * u - 4.905 * u * u, p.p0[2] + p.v[2] * u];
    else { const vh = Math.hypot(p.v[0], p.v[2]), td = vh / 6.5, uu = Math.min(u - tv, td), dd = vh * uu - 3.25 * uu * uu, ux = p.v[0] / (vh || 1), uz = p.v[2] / (vh || 1); q = [p.p0[0] + p.v[0] * tv + ux * dd, p.r * 0.4, p.p0[2] + p.v[2] * tv + uz * dd]; }
    out.push({ p: q, r: p.r, col: p.vid ? [0.5, 0.6, 0.65] : [0.02, 0.02, 0.022], a: 1, tipo: 'trozo', sem: 0 }); } return out; }
// chispas del roce chapa–bionda: nacen en el punto de contacto mientras dura, salen hacia atrás y arriba
function chispas(ts, ritmo) { const out = []; for (let i = 0; i < 140; i++) { const tb = TI - 0.01 + h1(i * 1.7) * 0.42, u = ts - tb; if (u < 0 || u > 0.32) continue; const s = S1.en(tb); if (!s.toca) continue;
    // nacen en la esquina delantera derecha (la que roza la viga) y salen despedidas hacia atrás, arriba y fuera
    const c = Math.cos(s.yaw), sn = Math.sin(s.yaw), lz = 1.9 - 0.25 * h1(i * 2.9), p0 = [Math.min(s.x + 0.9 * c + lz * sn, 9.62), 0.45 + 0.25 * h1(i * 3.3), s.z + lz * c - 0.9 * sn];
    const v = [0.5 + 2.5 * h1(i * 4.4), 0.8 + 3.2 * h1(i * 5.5), s.vz * (0.25 + 0.5 * h1(i * 6.6))], q = t => [p0[0] + v[0] * t, Math.max(0.01, p0[1] + v[1] * t - 4.9 * t * t), p0[2] + v[2] * t], dtb = 0.025 * ritmo + 0.003;
    out.push({ a: q(Math.max(0, u - dtb)), b: q(u), i: 1.0 * (1 - u / 0.32) * (0.4 + 0.6 * h1(i * 8.8)) }); } return out; }
function humo(ts, c0) {   // vapor y humo del capó desde el golpe
  const out = []; if (ts < TI + 0.15) return out; for (let i = 0; i < 70; i++) { const tb = TI + 0.15 + i * 0.07; if (tb > ts) break; const u = ts - tb, s = S1.en(tb), cc = Math.cos(s.yaw), sn = Math.sin(s.yaw), lx = 0.35 + 0.2 * h1(i), lz = 1.45;
    const p0 = [s.x + lx * cc + lz * sn, 0.95, s.z + lz * cc - lx * sn], q = [p0[0] + (h1(i * 2) - 0.3) * u * 0.5 + s.vx * Math.min(u, 0.25), p0[1] + u * 0.55, p0[2] + (h1(i * 3) - 0.5) * u * 0.6 + s.vz * Math.min(u, 0.25)];
    out.push({ p: q, r: 0.18 + u * 0.35, col: c0 || [0.16, 0.16, 0.17], a: 0.32 * Math.exp(-u / 2.6), tipo: 'humo', sem: i * 1.3 }); } return out; }

function choque(ts) {   // estado del coche desde el golpe: chapa aplastada, rueda torcida, airbags, lunas rotas, faro roto, interior a oscuras y sin conductor a la vista
  const dts = ts - TI; if (dts <= 0) return {}; const roto = cl(dts / 0.08);
  return { sinConductor: true, quieto: dts > 0.9, S: { luzSalp: 0, oscuro: true },
    E: { dano: S1.dano, danoK: sm(0, 0.35, dts), dirs: [null, 0.3 * roto], airbag: dts > 0.03 ? (dts < 0.11 ? (dts - 0.03) / 0.08 : Math.max(0.55, 1 - (dts - 0.11) * 0.6)) : 0, cristalesRotos: sm(0.02, 0.1, dts), faroRoto: roto } }; }
// ------------------------------------------------------------------ plano(n, τ)
function plano(n, tau) {
  const pl = PLANOS[n], a = tau - pl.m0; let P = { t: tau, marcas10: 0, expo: 3.2, halos: null, vista: 600 };
  if (n === 1 || n === 2) P.toca = 0;
  if (n === 1) {   // persecución a ras de suelo detrás y a la izquierda; la cabeza cae; pisa la línea; las marcas pasan bajo los faros
    const ts = 0.1 + tau, s = S1.en(ts), cae = sm(1.62, 2.2, ts), c = heroe(s, Object.assign({ t: ts, cond: { ojos: sm(0.3, 0.9, ts), cabeceo: 0.06 + 0.06 * Math.sin(ts * 3) * (1 - cae) + 0.5 * cae } }, choque(ts)));
    P.toca = s.toca;
    const zc = s.z, k = sm(0, 4, tau);
    Object.assign(P, { pos: [mix(2.3, 2.7, k) + 0.4 * (s.x - 5.25), 0.62 + 0.04 * Math.sin(tau * 2.1), zc - mix(9.6, 8.8, k)], mira: [s.x + 0.5, 0.7, zc + 4], fov: 48, coches: [c, ...trafico(tau, { z0: 0 })], marcas10: 1, blurZ: 0.9,
      huellas: huellasHasta(S1, ts), biondaD: z => S1.biondaD(z, ts) }); }
  else if (n === 2) {   // el choque entero, lateral desde fuera de la autovía, con cámara que lo sigue
    const ts = tsP2(a), s = S1.en(ts), dts = ts - TI, roto = cl(dts / 0.08), ritmo = (a >= P2L && a < P2L + P2S) ? 0.35 : 1;
    const c = heroe(s, Object.assign({ t: ts, cond: { ojos: 1, cabeceo: 0.55 } }, choque(ts))); P.toca = s.toca;
    const zs = S1.en(Math.min(ts, TP)).z, zc = mix(zs, 150, 0) , camZ = Math.min(zc - 0.6, 158), up = sm(4.5, 7.5, ts);
    Object.assign(P, { pos: [18.5 - 1.0 * up, 2.0 + 0.6 * up, camZ - 1.5 - 1.5 * up], mira: [s.x - 0.4, 0.7, camZ + 0.4], fov: 56, coches: [c, ...trafico(ts, { z0: 400, sinCamion: true })], marcas10: 0.3, expo: 1.6,
      huellas: huellasHasta(S1, ts), biondaD: z => S1.biondaD(z, Math.max(0, ts)), chispas: dts > -0.02 ? chispas(ts, ritmo) : [], particulas: [...piezas(ts), ...humo(ts)], blurZ: 0 }); }
  else if (n === 3) {   // de noche, sin incidente: se frota los ojos, pone el intermitente y sale suave hacia el área
    const z0 = 430, v = 33.3 - 2.2 * tau, z = z0 + 33.3 * tau - 1.1 * tau * tau, xL = 5.25 + 3.0 * sm(486, 548, z), dxdz = 3.0 * (sm(486, 548, z + 0.5) - sm(486, 548, z - 0.5)), yaw = Math.atan(dxdz);
    const fr = sm(0.2, 0.5, tau) * (1 - sm(1.35, 1.7, tau)), ojo = [-0.33 + 0.012 * Math.sin(tau * 14), 1.15 + 0.006 * Math.cos(tau * 14), -0.36];
    const c = heroe({ x: xL, z, yaw }, { t: tau, v, cond: { ojos: 0.35 * fr, cabeceo: 0.05 + 0.08 * fr, manos: [null, fr > 0.02 ? lerp3(CB.VOL.c, ojo, fr) : null], polos: [null, [1, -0.6, -0.4]] }, E: { intermit: { der: tau > 1.4 && fract((tau - 1.4) / 0.66) < 0.5 ? 1 : 0 } } });
    const ang = mix(0.7, -2.55, ease(tau / pl.total)), R0 = mix(12, 13.5, ease(tau / pl.total)), cc = [xL, 0, z];
    Object.assign(P, { pos: [cc[0] + R0 * Math.sin(ang - Math.PI / 2) * 1 - 0.0, mix(1.3, 2.1, ease(tau / 3)), cc[2] + R0 * Math.cos(ang - Math.PI / 2) + 0], mira: [cc[0] + 0.3, 0.85, cc[2] + mix(0.3, 12, ease(tau / pl.total))], fov: mix(46, 54, ease(tau / pl.total)),
      coches: [c, ...trafico(tau, { z0: 430 })], blurZ: 0.5, vista: 700 }); }
  else if (n === 4) {   // cenital alto del área: aparca, se apaga, reloj de arena 3D (20 min) con un sol nocturno que lo cruza
    const u = ease(cl(tau / 1.45)), B = (p0, p1, p2, p3, t) => [0, 1].map(k => (1 - t) ** 3 * p0[k] + 3 * (1 - t) ** 2 * t * p1[k] + 3 * (1 - t) * t * t * p2[k] + t ** 3 * p3[k]);
    const P0 = [37.5, 664], P1 = [37.5, 681], P2 = [39.5, 689.7], P3 = [44.8, 689.7], q = B(P0, P1, P2, P3, u), q2 = B(P0, P1, P2, P3, Math.min(1, u + 0.01)), yaw = u < 0.995 ? Math.atan2(q2[0] - q[0], q2[1] - q[1]) : Math.PI / 2;
    const apag = sm(1.5, 1.8, tau), c = heroe({ x: q[0], z: q[1], yaw }, { t: tau, v: 4 * (1 - u), luces: apag > 0.5 ? false : undefined, quieto: true, cond: { ojos: 0.4 }, S: { luzSalp: 1 - apag } });
    const k = ease(tau / pl.total); Object.assign(P, { pos: [mix(39.5, 41.5, k), mix(8.5, 7, k), mix(716, 712, k)], mira: [mix(43, 44.6, k), mix(0.9, 1.9, k), 689.8], fov: 40, arriba: [0, 1, 0], coches: [c], vista: 200,
      reloj: tau > 1.55 ? { p: W(c, [0, 2.55, 0.2]), s: 1.5 * sm(1.55, 1.95, tau), arena: cl((tau - 1.6) / 2.6), orbe: cl((tau - 1.6) / 2.6) } : null }); }
  else if (n === 5) {   // inserto: la ventanilla baja y entra aire; el conductor gira el dial de la radio; la cabeza sigue cabeceando
    const z = 300 + 33.3 * tau, s = { x: 5.25, z, yaw: 0 }, ven = sm(0.0, 1.1, tau), mr = sm(0.7, 1.2, tau) * (1 - sm(2.6, 3.1, tau)), knob = CB.deMando([0.205, 0, 0.03]);
    const cb = 0.12 + 0.13 * Math.sin(tau * 2.4) * Math.sin(tau * 0.9 + 1) + 0.12 * sm(1.6, 2.2, tau);
    const c = heroe(s, { t: tau, v: 33.3, cond: { ojos: 0.45 + 0.4 * sm(1.4, 2.0, tau), cabeceo: cb, manos: [null, mr > 0.02 ? lerp3(CB.VOL.c, add(knob, [0.012 * Math.sin(tau * 6), 0.03, -0.04]), mr) : null], polos: [null, [1, -1, -0.3]] }, E: { ventanilla: ven } });
    const k = ease(tau / pl.total), cam = [mix(0.3, 0.24, k), mix(1.14, 1.12, k), mix(0.28, 0.22, k)], mira = [mix(-0.32, -0.26, k), mix(1.02, 0.98, k), mix(-0.28, -0.22, k)];
    const aire = []; for (let i = 0; i < 60; i++) { const ph = fract(h1(i * 2.3) + tau * 1.7), p0 = [-0.86, 1.08 + 0.2 * h1(i * 3.1), -0.15 + 0.6 * h1(i * 4.7)], p1 = add(p0, [0.9 * ph, -0.25 * ph + 0.05 * Math.sin(ph * 9 + i), -0.4 * ph]);
      if (ven > 0.3 && p0[1] > 1.33 - 0.25 * ven) aire.push({ p: W(c, p1), r: 0.03 + 0.05 * ph, col: [0.16, 0.18, 0.22], a: 0.18 * (1 - ph) * ven, tipo: 'humo', sem: i }); }
    Object.assign(P, { pos: W(c, cam), mira: W(c, mira), fov: 60, coches: [c, ...trafico(tau, { z0: 300 })], particulas: aire, apertura: 0.6, foco: 0.75, blurZ: 0.6 }); }
  else if (n === 6) {   // con la ventanilla abierta deriva otra vez: banda sonora, el coche vibra, corrige en el último momento
    const ts = 0.6 + a, s = S6.en(ts), z0 = 1200, sz = Object.assign({}, s, { z: s.z + z0 }), c = heroe(sz, { t: ts, cond: { ojos: 0.6 * (1 - sm(2.2, 2.4, ts)), cabeceo: 0.3 * (1 - sm(2.2, 2.5, ts)) + 0.05 }, E: { ventanilla: 1 } });
    const k = ease(tau / pl.total);
    Object.assign(P, { pos: [mix(9.0, 8.4, k), 0.75 + 0.05 * Math.sin(tau * 1.7), sz.z + mix(10.5, 8.0, k)], mira: [mix(6.6, 6.0, k), 0.6, sz.z - 0.5], fov: 50, coches: [c, ...trafico(tau, { z0 })], blurZ: 0.7 }); }
  else if (n === 7) {   // inserto del rostro: los ojos se cierran, la cabeza cae, el cuadro le ilumina la cara
    const z = 2000 + 33.3 * tau, ojos = sm(0.25, 1.0, tau), cb = 0.04 + 0.08 * sm(0.4, 1.0, tau) + 0.42 * sm(1.05, 1.75, tau) - 0.1 * sm(1.9, 2.3, tau) * 0;
    const c = heroe({ x: 5.25, z, yaw: 0 }, { t: tau, v: 33.3, cond: { ojos, cabeceo: cb } });
    const k = ease(tau / pl.total), cam = [mix(-0.31, -0.34, k), mix(1.235, 1.22, k), mix(-0.03, -0.06, k)], mira = [-0.37, mix(1.2, 1.15, k), -0.42];
    Object.assign(P, { pos: W(c, cam), mira: W(c, mira), fov: 42, coches: [c, ...trafico(tau, { z0: 2000 })], apertura: 1.4, foco: len(sub(cam, mira)) - 0.08, blurZ: 0.6, expo: 3.6 }); }
  else if (n === 8) {   // plano general: cruza el carril con las líneas acercándose; la imagen se apaga justo antes de la bionda
    const ts = Math.max(0, T8 - 4.3) + tau, s = S8.en(Math.min(ts, T8 - 0.25)), z0 = 3000, sz = Object.assign({}, s, { z: s.z + z0 }), c = heroe(sz, { t: ts, cond: { ojos: 1, cabeceo: 0.5 } });
    const k = ease(tau / pl.total);
    Object.assign(P, { pos: [mix(-1.5, 0.5, k), mix(9.5, 7, k), sz.z + mix(26, 20, k)], mira: [sz.x + 1.0, 0.3, sz.z + 2], fov: 50, coches: [c, ...trafico(tau, { z0 })], blurZ: 0.6,
      fundido: sm(T8 - 0.95, T8 - 0.3, ts), biondaD: null }); }
  else if (n === 9) {   // inserto: la taza de café humeante en el portavasos del coche aparcado
    const s = { x: 44.8, z: 689.7, yaw: Math.PI / 2 }, T = [0.0, 0.575, 0.18], c = heroe(s, { t: tau, luces: false, quieto: true, cond: { ojos: 0.2 }, S: { taza: T, luzSalp: 0.35 } });
    const k = ease(tau / pl.total), cam = [mix(0.2, 0.15, k), mix(0.85, 0.8, k), mix(-0.22, -0.12, k)], tw = add(T, [0, 0.07, 0]);
    const vap = []; for (let i = 0; i < 46; i++) { const ph = fract(h1(i * 1.9) + tau * 0.42), y = 0.08 + ph * 0.32, sw = Math.sin(ph * 7 + i * 0.7) * 0.02 * (1 + ph * 2);
      vap.push({ p: W(c, [T[0] + sw + (h1(i * 3) - 0.5) * 0.02, T[1] + y, T[2] + Math.cos(ph * 5 + i) * 0.015]), r: 0.012 + ph * 0.03, col: [0.55, 0.5, 0.45], a: 0.22 * Math.sin(Math.PI * ph) , tipo: 'humo', sem: i }); }
    Object.assign(P, { pos: W(c, cam), mira: W(c, add(tw, [0, 0.03, 0])), fov: 44, coches: [c], particulas: vap, apertura: 1.5, foco: len(sub(cam, tw)), vista: 200, expo: 3.0 }); }
  else if (n === 10) {   // duerme reclinado en el coche aparcado (fuera, ventanilla tintada con luz cálida); la marquesina se refleja en la carrocería
    const s = { x: 44.8, z: 689.7, yaw: Math.PI / 2 }, resp = 0.012 * Math.sin(tau * 1.4);
    const c = heroe(s, { t: tau, luces: false, quieto: true, cond: { ojos: 1, cabeceo: -0.15 + resp, inc: 0.85, manos: [[-0.45, 0.63, -0.2], [-0.29, 0.63, -0.18]], polos: [[-0.5, -1, -0.6], [0.5, -1, -0.6]] }, S: { reclina: 0.85, luzSalp: 0.15, luzTecho: 0.7 } });
    const k = ease(tau / pl.total);
    Object.assign(P, { pos: W(c, [mix(0.36, 0.3, k), mix(1.12, 1.1, k), mix(0.3, 0.2, k)]), mira: W(c, [-0.4, 0.98, mix(-0.75, -0.7, k)]), fov: 50, apertura: 0.5, foco: 1.2, coches: [c], vista: 200, tinteLunas: 0.55 }); }
  else if (n === 11) {   // aéreo alto del tramo: la autovía vacía, los 99 m marcados y la bionda doblada
    const k = ease(tau / pl.total), ts = 12;
    Object.assign(P, { pos: [mix(21, 18, k), mix(12, 16, k), mix(142, 148, k)], mira: [mix(8.5, 8, k), 0, mix(92, 86, k)], arriba: [0, 1, 0], fov: 56, coches: [], marcas10: 0.6, expo: 3.0, lucesExtra: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(zm => ({ p: [8.6, 0.5, zm], c: [0.6, 1.1, 1.5], rango: 9 })),
      huellas: huellasHasta(S1, ts), biondaD: z => S1.biondaD(z, ts), particulas: piezas(ts), vista: 400 }); }
  else if (n === 12) {   // la cámara baja y recorre a pie de asfalto los 99 m hasta la bionda, ahora intacta
    const k = ease(tau / pl.total), z = mix(-8, 88, ease(cl(tau / (pl.dur + 0.6))));
    Object.assign(P, { pos: [mix(4.5, 8.2, k), mix(26, 0.75, ease(cl(tau / 2.4))), z], mira: [mix(6.5, 9.5, k), mix(0, 0.55, k), z + mix(30, 12, k)], fov: mix(55, 50, k), coches: [], marcas10: 1, vista: 400 }); }
  else {   // P13: amanece; el coche sale del área, vuelve a la autovía y la cámara se eleva y se aleja
    const v0 = 8, acc = 2.6, d = v0 * tau + acc * tau * tau / 2, zz = 780 + d, xx = zz < 885 ? E.xEntrada(Math.max(780.01, zz)) : mix(8.25, 5.25, sm(885, 960, zz)), xn = zz + 0.5 < 885 ? E.xEntrada(Math.max(780.01, zz + 0.5)) : mix(8.25, 5.25, sm(885, 960, zz + 0.5)), yaw = Math.atan2(xn - xx, 0.5);
    const c = heroe({ x: xx, z: zz, yaw }, { t: tau, v: v0 + acc * tau, cond: { ojos: 0 }, E: { intermit: { izq: tau < 2.5 && fract(tau / 0.66) < 0.5 ? 1 : 0 } } });
    const k = ease(tau / pl.total);
    Object.assign(P, { pos: [mix(xx + 3.5, 26, k), mix(1.6, 32, k), zz - mix(8, 42, k)], mira: [xx, mix(0.8, 0, k), zz + mix(4, 30, k)], fov: mix(50, 58, k), coches: [c, ...trafico(tau + 40, { z0: 700 })], alba: 1, expo: 1.15, vista: 900 }); }
  P.halos = halos(P); if (P.reloj && P.reloj.orbe > 0 && P.reloj.orbe < 1) P.halos.push({ p: add(P.reloj.p, mul(E.orbeLocal(P.reloj), P.reloj.s)), c: [1, 0.78, 0.45], i: 0.5 * P.reloj.s, r: 0.12 * P.reloj.s, corona: 5 }); if (P.alba) P.halos.forEach(H => H.i *= 0.25);
  P.n = n; P.tau = tau; return P;
}
module.exports = { PLANOS, plano, S1, S6, S8, TI, TP, tsP2 };
