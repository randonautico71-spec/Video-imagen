'use strict';
/* MUNDOS DE LOS BOCADILLOS (SDF): funeral, oficina y tres pensamientos breves (nube de lluvia, llave, casa).
   Se renderizan pequeños (480×320) y se ven dentro de la nube de pensamiento de temas/intrusivo/cgi.js.
   Personas: maniquíes de piezas (torso, cadera, piernas, brazos con codo, cuello y cabeza con ojos y boca), ropa por zonas. */
const M = require('../../sdf/motor');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, len = Math.hypot;
const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = M.smin, sdEll = M.sdEll, sdRC = M.sdRC, sdCap = M.sdCap;
const sdBox = (x, y, z, bx, by, bz) => { const qx = Math.abs(x) - bx, qy = Math.abs(y) - by, qz = Math.abs(z) - bz; return len(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0); };
const sdRB = (x, y, z, bx, by, bz, r) => sdBox(x, y, z, bx - r, by - r, bz - r) - r;
const vn = (x, y, z) => M.n3(x, y, z);

// ------------------------------------------------------------------ maniquí (de pie o sentado), mirando a +z
// p: { x, z, giro, sentado, brazoD: [dx, dy, dz] destino de la mano derecha, boca: 0..1, ropa: [r,g,b], piel, corbata }
function persona(P, x, y, z, info) {
  const c = Math.cos(P.giro || 0), s = Math.sin(P.giro || 0), lx0 = x - P.x, lz0 = z - P.z, lx = lx0 * c - lz0 * s, lz = lx0 * s + lz0 * c, ly = y - (P.y || 0);
  const b = len(lx, ly - .95, lz) - 1.1; if (b > .2 && !info) return b;
  const sen = P.sentado ? 1 : 0, cad = sen ? .5 : .95;
  let d = sdRC(lx, ly, lz, 0, cad + .05, 0, 0, cad + .52, 0, .17, .2);                         // torso
  d = smin(d, sdEll(lx, ly - (cad + .5), lz, .23, .08, .13), .06);                               // hombros
  let piernas = 1e9; for (const sx of [-.1, .1]) { if (sen) { piernas = Math.min(piernas, sdRC(lx, ly, lz, sx, cad, 0, sx, cad, .45, .08, .07), sdRC(lx, ly, lz, sx, cad, .45, sx, .05, .5, .065, .05)); }
    else piernas = Math.min(piernas, sdRC(lx, ly, lz, sx, cad, 0, sx * 1.1, .5, .02, .085, .065), sdRC(lx, ly, lz, sx * 1.1, .5, .02, sx * 1.15, .06, 0, .06, .05)); }
  piernas = Math.min(piernas, ...[-.11, .11].map(sx => sdRB(lx - sx * 1.1, ly - .035, lz - (sen ? .55 : .06), .05, .035, .11, .025)));
  d = smin(d, piernas, .05);
  const hom = cad + .5; let brazos = 1e9;
  for (const sd of [-1, 1]) { const h = [sd * .2, hom, 0]; let mano = sd > 0 && P.brazoD ? P.brazoD : [sd * .24, hom - .55, .08]; if (sd < 0 && P.brazoI) mano = P.brazoI;
    const cdo = [mix(h[0], mano[0], .5) + sd * .05, mix(h[1], mano[1], .5) - .03, mix(h[2], mano[2], .5) - .02];
    brazos = Math.min(brazos, sdRC(lx, ly, lz, ...h, ...cdo, .055, .045), sdRC(lx, ly, lz, ...cdo, ...mano, .045, .035), len(lx - mano[0], ly - mano[1], lz - mano[2]) - .045); }
  d = smin(d, brazos, .03);
  const cue = sdRC(lx, ly, lz, 0, hom, 0, 0, hom + .12, 0, .05, .045), hy = hom + .24;
  let cab = sdEll(lx, ly - hy, lz, .095, .12, .105); cab = smin(cab, sdEll(lx, ly - hy + .06, lz - .03, .07, .06, .08), .04);
  const bocaA = P.boca || 0; if (bocaA > 0) cab = Math.max(cab, -sdEll(lx, ly - hy + .07, lz - .1, .025, .012 + .03 * bocaA, .04));
  d = Math.min(smin(d, cue, .02), cab);
  const pelo = Math.max(sdEll(lx, ly - hy - .02, lz + .01, .1, .11, .11), -(ly - hy - .0 + (lz) * .6));
  d = Math.min(d, pelo);
  if (info) { const ojo = Math.min(len(lx - .035, ly - hy - .01, lz - .095), len(lx + .035, ly - hy - .01, lz - .095)) - .014;
    info.zona = pelo <= d + .002 ? 'pelo' : cab <= d + .002 ? (ojo < .004 ? 'ojo' : (bocaA > 0 && len(lx, (ly - hy + .07) / (1 + 2 * bocaA), lz - .1) < .03) ? 'boca' : 'piel') : (brazos <= d + .002 && len(lx - (P.brazoD ? P.brazoD[0] : .24), 0, 0) < 9 && ly < hom - .35 && Math.abs(lx) < .4 && false) ? 'piel' : 'ropa';
    if (info.zona === 'ropa') { const corbata = P.corbata && Math.abs(lx) < .03 && lz > .1 && ly > cad + .15 && ly < hom; if (corbata) info.zona = 'corbata';
      const manos = Math.min(...[-1, 1].map(sd => { const m = sd > 0 && P.brazoD ? P.brazoD : sd < 0 && P.brazoI ? P.brazoI : [sd * .24, hom - .55, .08]; return len(lx - m[0], ly - m[1], lz - m[2]); })); if (manos < .06) info.zona = 'piel'; } }
  return d;
}

// ------------------------------------------------------------------ funeral: capilla, ataúd con flores, velas, cuatro personas de negro
const FUNERAL = {
  gente: [{ x: -1.3, z: .9, giro: .5, ropa: [.02, .02, .025] }, { x: -.55, z: 1.25, giro: .2, ropa: [.03, .03, .035], boca: 1, brazoD: [.18, 1.75, .25] }, { x: .55, z: 1.2, giro: -.25, ropa: [.025, .025, .03] }, { x: 1.35, z: .85, giro: -.55, ropa: [.02, .02, .022] }],
  mapa(x, y, z, t, info) {
    let d = y, m = 'suelo'; const c = (dd, mm) => { if (dd < d) { d = dd; m = mm; } };
    c(-z + 3.2 + 0, 'pared'); c(4 + z, 'pared'); c(4.5 - Math.abs(x), 'pared');
    const ata = sdRB(x, y - .78, z + 1.2, 1.05, .22, .38, .06); c(ata, 'ataud'); c(sdRB(x, y - .32, z + 1.2, .95, .32, .3, .04), 'mesa');
    let flores = 1e9; for (let i = 0; i < 26; i++) { const a = i * 2.399, r = .22 * Math.sqrt(i / 26); flores = Math.min(flores, len(x - .45 - r * Math.cos(a) * 1.4, y - 1.04 - .05 * Math.sin(i), z + 1.18 - r * Math.sin(a)) - .06); } c(flores, 'flores');
    for (const vx of [-1.4, 1.4]) { c(sdCap(x, y, z, vx, 0, -1.5, vx, 1.1, -1.5, .05), 'candelabro'); c(sdCap(x, y, z, vx, 1.1, -1.5, vx, 1.3, -1.5, .035), 'vela'); c(sdEll(x - vx, y - 1.38, z + 1.5, .025, .05, .025), 'llama'); }
    for (const P of FUNERAL.gente) { const dp = persona(P, x, y, z); if (dp < d) { d = dp; m = 'persona'; if (info) info.P = P; } }
    if (info) info.m = m; return d;
  },
  material(m, x, y, z, info) {
    if (m === 'suelo') { const k = (Math.floor(x * 1.5) + Math.floor(z * 1.5)) & 1; return { alb: k ? [.3, .27, .22] : [.22, .2, .16], spec: .4, rough: 60 }; }
    if (m === 'pared') { const ventana = z > 3.1 && Math.abs(x) < .7 && y > 1.2 && y < 3 + .7 * Math.sqrt(Math.max(0, 1 - x * x / .49)); return ventana ? { alb: [0, 0, 0], emit: [.9, .75, .5].map(v => v * (.8 + .2 * Math.sin(x * 9))) } : { alb: [.36, .32, .27], spec: .05, rough: 6 }; }
    if (m === 'ataud') return { alb: [.24, .1, .04], spec: 1.2, rough: 120 };
    if (m === 'mesa') return { alb: [.08, .06, .05], spec: .3, rough: 20 };
    if (m === 'flores') { const k = M.h3(Math.floor(x * 12), Math.floor(y * 12), Math.floor(z * 12)); return { alb: k < .4 ? [.75, .72, .66] : k < .7 ? [.7, .05, .06] : [.8, .6, .05], spec: .2, rough: 10 }; }
    if (m === 'candelabro') return { alb: [.4, .3, .1], spec: 1, rough: 80 };
    if (m === 'vela') return { alb: [.8, .78, .7], spec: .2, rough: 10 };
    if (m === 'llama') return { alb: [0, 0, 0], emit: [6, 3.5, 1] };
    if (m === 'persona') return ropa(info);
    return { alb: [.3, .3, .3] };
  },
  luces: [{ p: [0, 3, 2.6], col: [2.2, 1.8, 1.3] }, { p: [-1.4, 1.4, -1.5], col: [.9, .5, .2] }, { p: [1.4, 1.4, -1.5], col: [.9, .5, .2] }, { p: [0, 2.6, -3], col: [.5, .5, .6] }],
  camara: t => ({ eye: [mix(-.6, .4, t / 4), 1.75, -3.6 + t * .12], target: [0, .95, .2], fov: 46 }),
};
// ------------------------------------------------------------------ oficina: mesa, jefe sentado, persona de pie señalándole, ventana con ciudad
const OFICINA = {
  gente: [{ x: 0, z: 1.3, giro: Math.PI, sentado: 1, ropa: [.08, .09, .12], corbata: 1, brazoD: [.25, .78, .45], brazoI: [-.25, .78, .45] },
    { x: -.25, z: -.55, giro: .15, ropa: [.35, .45, .6], brazoD: [.18, 1.42, .62], boca: .6 }],
  mapa(x, y, z, t, info) {
    let d = y, m = 'suelo'; const c = (dd, mm) => { if (dd < d) { d = dd; m = mm; } };
    c(2.6 - z, 'pared'); c(4.2 - Math.abs(x), 'pared'); c(z + 4, 'pared');
    c(Math.min(sdRB(x, y - .74, z - .7, .85, .03, .42, .01), sdBox(Math.abs(x) - .78, y - .37, z - .7, .03, .37, .38)), 'mesa');
    c(Math.min(sdRB(x, y - .45, z - 1.35, .26, .05, .24, .03), sdRB(x, y - .85, z - 1.6, .25, .35, .05, .04), sdCap(x, y, z, 0, .05, 1.35, 0, .42, 1.35, .03)), 'silla');
    c(sdRB(x - .5, y - .86, z - .65, .18, .1, .03, .01), 'pantalla'); c(sdRB(x + .45, y - .78, z - .6, .12, .02, .08, .005), 'papeles');
    for (const P of OFICINA.gente) { const dp = persona(P, x, y, z); if (dp < d) { d = dp; m = 'persona'; if (info) info.P = P; } }
    if (info) info.m = m; return d;
  },
  material(m, x, y, z, info) {
    if (m === 'suelo') return { alb: [.12, .13, .15], spec: .2, rough: 20 };
    if (m === 'pared') { if (z > 2.55 && Math.abs(x) < 2.2 && y > .9 && y < 2.6) { const col = Math.floor((x + 3) * 6), alto = 1.1 + 1.2 * M.h2(col, 3); let e = [.05, .07, .14]; if (y < alto) { e = [.02, .02, .03]; if (M.h2(Math.floor(x * 30), Math.floor(y * 20)) > .6) e = [.9, .65, .3]; } if (Math.abs(x) % .73 < .03) e = [.05, .05, .05]; return { alb: [0, 0, 0], emit: e }; }
      return { alb: [.42, .4, .36], spec: .05, rough: 5 }; }
    if (m === 'mesa') return { alb: [.3, .17, .08], spec: .8, rough: 80 };
    if (m === 'silla') return { alb: [.03, .03, .035], spec: .5, rough: 40 };
    if (m === 'pantalla') return { alb: [0, 0, 0], emit: z < .64 ? [.1, .1, .12] : [.3, .45, .7], spec: 1, rough: 200 };
    if (m === 'papeles') return { alb: [.8, .8, .78], spec: .1, rough: 10 };
    if (m === 'persona') return ropa(info);
    return { alb: [.3, .3, .3] };
  },
  luces: [{ p: [0, 2.6, .5], col: [2.4, 2.3, 2.1] }, { p: [1.5, 1.6, -2], col: [.9, .8, .7] }, { p: [0, 1.6, 2.4], col: [.3, .4, .7] }],
  camara: t => ({ eye: [mix(-1.7, -1.3, t / 4), 1.55, mix(-2.4, -2.0, t / 4)], target: [0, 1.0, .5], fov: 50 }),
};
function ropa(info) { const P = info.P, z = info.zona;
  if (z === 'piel') return { alb: [.55, .36, .27], spec: .3, rough: 30 };
  if (z === 'pelo') return { alb: [.04, .025, .015], spec: .3, rough: 30 };
  if (z === 'ojo') return { alb: [.02, .02, .02], spec: 2, rough: 300 };
  if (z === 'boca') return { alb: [.12, .02, .02], spec: .1, rough: 10 };
  if (z === 'corbata') return { alb: [.6, .04, .04], spec: .4, rough: 40 };
  return { alb: P.ropa, spec: .2, rough: 15 }; }
// ------------------------------------------------------------------ pensamientos breves: un objeto que gira sobre fondo de color
const OBJ = {
  nube: (x, y, z, t) => { let d = 1e9; for (const [a, b, r] of [[-.4, 0, .35], [0, .15, .45], [.4, 0, .35], [0, -.1, .38]]) d = smin(d, len(x - a, y - b - 1.2, z) - r, .15); let g = 1e9; for (let i = 0; i < 9; i++) { const gx = -.5 + i * .125, gy = .8 - ((t * 1.6 + i * .37) % 1) * .9; g = Math.min(g, sdEll(x - gx, y - gy, z, .025, .05, .025)); } return [Math.min(d, g), d <= g ? 'nube' : 'gota']; },
  llave: (x, y, z, t) => { const a = t * 1.2, c = Math.cos(a), s = Math.sin(a), lx = (x * c - z * s) / 2.2, lz = (x * s + z * c) / 2.2, ly = (y - 1.05) / 2.2; const anillo = Math.max(Math.abs(len(lx + .35, ly) - .18) - .05, Math.abs(lz) - .03), cana = sdBox(lx - .2, ly, lz, .38, .04, .03), dientes = Math.min(sdBox(lx - .45, ly + .08, lz, .04, .05, .03), sdBox(lx - .3, ly + .07, lz, .035, .04, .03)); return [(Math.min(anillo, cana, dientes) - .01) * 2.2, 'llave']; },
  casa: (x, y, z, t) => { const a = t * .9, c = Math.cos(a), s = Math.sin(a), lx = x * c - z * s, lz = x * s + z * c, ly = y - .7; const muro = sdBox(lx, ly, lz, .4, .3, .35), tejado = Math.max(Math.abs(lz) - .44, (Math.abs(lx) * .75 + (ly - .3) - .42) * .8, .28 - ly), puerta = sdBox(lx, ly + .12, lz - .36, .08, .16, .02);
    return tejado < muro ? [tejado, 'tejado'] : puerta < muro + .005 ? [muro, 'puerta'] : [muro, 'muro']; },
};
function mundoObjeto(nombre) { return {
  mapa(x, y, z, t, info) { const [d, m] = OBJ[nombre](x, y, z, t); const fondo = 2.2 - z; if (info) info.m = fondo < d ? 'fondo' : m; return Math.min(d, fondo, y + .2); },
  material(m, x, y, z) { const C = { nube: [.7, .72, .78], gota: [.3, .5, .9], llave: [.75, .58, .15], tejado: [.6, .12, .06], muro: [.85, .8, .7], puerta: [.25, .15, .08], fondo: { nube: [.12, .18, .32], llave: [.28, .1, .25], casa: [.1, .25, .2] }[nombre] };
    return m === 'fondo' ? { alb: C.fondo, spec: 0 } : { alb: C[m] || [.5, .5, .5], spec: m === 'llave' ? 1.5 : .3, rough: m === 'llave' ? 120 : 20 }; },
  luces: [{ p: [-1.5, 3, -2], col: [2.2, 2.1, 1.9] }, { p: [2, 1, -1], col: [.6, .7, 1] }],
  camara: () => ({ eye: [0, 1.1, -2.6], target: [0, 1.0, 0], fov: 40 }) }; }
const MUNDOS = { b_funeral: FUNERAL, b_oficina: OFICINA, b_nube: mundoObjeto('nube'), b_llave: mundoObjeto('llave'), b_casa: mundoObjeto('casa') };

// motor mínimo de sombreado para estos mundos (difusa + especular + sombra suave + oclusión)
function crear(nombre) {
  const W = MUNDOS[nombre]; let T = 0;
  const map = (x, y, z) => W.mapa(x, y, z, T);
  const sombra = (x, y, z, lx, ly, lz, maxT) => { let r = 1, t = .03; for (let i = 0; i < 24; i++) { const h = map(x + lx * t, y + ly * t, z + lz * t); r = Math.min(r, 8 * h / t); t += cl(h, .02, .5); if (r < .01 || t > maxT) break; } return cl(r); };
  const ao = (x, y, z, nx, ny, nz) => { let o = 0, w = 1; for (let i = 1; i <= 4; i++) { const h = .04 * i, d = map(x + nx * h, y + ny * h, z + nz * h); o += (h - d) * w; w *= .6; } return cl(1 - 3 * o, .3, 1); };
  return {
    prepara(t) { T = t; const c = W.camara(t); return { ...c, far: 30, pasos: 160 }; },
    map: (sc, x, y, z) => map(x, y, z),
    cielo: () => [.02, .02, .03],
    shade(sc, x, y, z, nx, ny, nz, dx, dy, dz) { const info = {}; W.mapa(x, y, z, T, info); if (info.m === 'persona') persona(info.P, x, y, z, info);
      const m = W.material(info.m, x, y, z, info), o = ao(x, y, z, nx, ny, nz); let c = m.alb.map(v => v * .12 * o);
      for (const L of W.luces) { let lx = L.p[0] - x, ly = L.p[1] - y, lz = L.p[2] - z; const d2 = lx * lx + ly * ly + lz * lz, dd = Math.sqrt(d2); lx /= dd; ly /= dd; lz /= dd;
        const ndl = nx * lx + ny * ly + nz * lz; if (ndl <= 0) continue; const sh = sombra(x + nx * .01, y + ny * .01, z + nz * .01, lx, ly, lz, dd), at = 6 / (d2 + 2);
        const hx = lx - dx, hy = ly - dy, hz = lz - dz, hl = len(hx, hy, hz), sp = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hl), m.rough || 20) * (m.spec || 0);
        for (let i = 0; i < 3; i++) c[i] += (m.alb[i] * ndl + sp) * L.col[i] * at * sh; }
      if (m.emit) for (let i = 0; i < 3; i++) c[i] += m.emit[i];
      return c; },
  };
}
module.exports = { crear, MUNDOS };
