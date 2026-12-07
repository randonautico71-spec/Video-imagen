#!/usr/bin/env node
/* RENDER POR TOMAS de temas/rotonda/cgi.js (copia adaptada del de temas/intrusivo: sin lluvia ni reflejos de agua, etalonaje de hora dorada) · reanudable, un fotograma por núcleo, suavizado adaptativo y posproceso:
   reflejos del asfalto mojado estirados en vertical, resplandor (bloom) de las luces y lluvia iluminada.
   node temas/rotonda/render.cjs <toma|todas|lista,de,tomas> <carpeta> [--w 720 --h 1280 --fps 30] [--stills t1,t2] [--hilos N] [--margen s]
   Las tomas de bocadillo (b_*) salen a 480×320 y además en RGB crudo (<carpeta>/<toma>/NNNN.rgb) para usarlas como textura.
   Variables: CLIPS=<carpeta con los RGB de los bocadillos>  TOMA=<id> (con --stills)  AA=0 */
'use strict';
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { execFileSync } = require('child_process');
const ESC = path.join(__dirname, 'cgi.js');

function png(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}
function desenfocar(src, w, h, r, pasadas = 3) {   // caja separable repetida ≈ gaussiana
  let a = Float32Array.from(src), b = new Float32Array(a.length);
  for (let p = 0; p < pasadas; p++) for (const eje of [0, 1]) { const n = eje ? h : w, m = eje ? w : h;
    for (let j = 0; j < m; j++) for (let c = 0; c < 3; c++) { let s = 0; const idx = i => eje ? ((i * w + j) * 3 + c) : ((j * w + i) * 3 + c);
      for (let i = -r; i <= r; i++) s += a[idx(Math.min(n - 1, Math.max(0, i)))];
      for (let i = 0; i < n; i++) { b[idx(i)] = s / (2 * r + 1); s += a[idx(Math.min(n - 1, i + r + 1))] - a[idx(Math.max(0, i - r))]; } }
    [a, b] = [b, a]; }
  return a;
}

if (!isMainThread) {
  const E = require(ESC), { w, h, aa } = workerData;
  const cl01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const tono = v => { v = 1 - Math.exp(-v * 1.35); v = Math.pow(Math.max(0, v), .4545); return v + (v * v * (3 - 2 * v) - v) * .35; };
  parentPort.on('message', ({ t, sal, rgb, fi, toma }) => {
    if (toma) process.env.TOMA = toma;
    const t0 = Date.now(), sc = E.prepara(t), post = sc.post || {}; if (sc.plano) E.plano(true);
    const [ex, ey, ez] = sc.eye; let fx = sc.target[0] - ex, fy = sc.target[1] - ey, fz = sc.target[2] - ez; const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
    const up = sc.up || [0, 1, 0]; let rx = fy * up[2] - fz * up[1], ry = fz * up[0] - fx * up[2], rz = fx * up[1] - fy * up[0]; const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl;
    const ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx, foc = (h / 2) / Math.tan(sc.fov * Math.PI / 360);
    const map = (x, y, z) => E.map(sc, x, y, z), pasos = sc.pasos || 220;
    const rayo = (px, py) => {
      const sx = (px - w / 2) / foc, sy = -(py - h / 2) / foc;
      let dx = fx + rx * sx + ux * sy, dy = fy + ry * sx + uy * sy, dz = fz + rz * sx + uz * sy; const dl = Math.hypot(dx, dy, dz); dx /= dl; dy /= dl; dz /= dl;
      let T = .05, hit = false, dU = 1e9;
      // calzada: plano y = 0 con |x| < ancho, intersecado de forma exacta (la escena la excluye con E.plano(true))
      let tP = 1e9; if (sc.plano && dy < -1e-4) { const tt = (sc.plano.y - ey) / dy, hx = ex + dx * tt; if (tt > 0 && Math.abs(hx) < sc.plano.ancho) tP = tt; }
      const lim = Math.min(sc.far, tP);
      for (let i = 0; i < pasos; i++) { const d = map(ex + dx * T, ey + dy * T, ez + dz * T); dU = d; if (d < .0004 * T + .0008) { hit = true; break; } T += d * .85; if (T > lim) break; }
      if (!hit && tP < 1e9 && T >= tP) { T = tP; hit = true; E.plano(false); const c = E.shade(sc, ex + dx * T, sc.plano.y, ez + dz * T, 0, 1, 0, dx, dy, dz, T, map); E.plano(true); return c.length === 6 ? c : [c[0], c[1], c[2], 0, 0, 0]; }
      if (!hit && T < sc.far && dU < .004 * T) hit = true;
      if (!hit) { const c = E.cielo(sc, dx, dy, dz); return [c[0], c[1], c[2], 0, 0, 0]; }
      const x = ex + dx * T, y = ey + dy * T, z = ez + dz * T, e = .0005 * T + .001;
      const q1 = map(x + e, y - e, z - e), q2 = map(x - e, y - e, z + e), q3 = map(x - e, y + e, z - e), q4 = map(x + e, y + e, z + e);
      const nx = q1 - q2 - q3 + q4, ny = -q1 - q2 + q3 + q4, nz = -q1 + q2 - q3 + q4, nl = Math.hypot(nx, ny, nz) || 1;
      if (sc.plano) E.plano(false); const c = E.shade(sc, x, y, z, nx / nl, ny / nl, nz / nl, dx, dy, dz, T, map); if (sc.plano) E.plano(true); return c.length === 6 ? c : [c[0], c[1], c[2], 0, 0, 0];
    };
    const N = w * h, lin = new Float32Array(N * 3), ref = new Float32Array(N * 3);
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) { const c = rayo(px + .5, py + .5), i = (py * w + px) * 3; lin[i] = c[0]; lin[i + 1] = c[1]; lin[i + 2] = c[2]; ref[i] = c[3]; ref[i + 1] = c[4]; ref[i + 2] = c[5]; }
    const L = new Float32Array(N); for (let k = 0; k < N; k++) L[k] = tono(.3 * (lin[k * 3] + ref[k * 3]) + .59 * (lin[k * 3 + 1] + ref[k * 3 + 1]) + .11 * (lin[k * 3 + 2] + ref[k * 3 + 2]));
    let nAA = 0;
    if (aa) for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) { const k = py * w + px; let mx = 0;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const qx = px + a, qy = py + b; if (qx < 0 || qy < 0 || qx >= w || qy >= h) continue; mx = Math.max(mx, Math.abs(L[k] - L[qy * w + qx])); }
      if (mx > .07) { nAA++; const acc = [lin[k * 3], lin[k * 3 + 1], lin[k * 3 + 2], ref[k * 3], ref[k * 3 + 1], ref[k * 3 + 2]];
        for (const [ox, oy] of [[.125, .375], [.375, .875], [.625, .125], [.875, .625]]) { const c = rayo(px + ox, py + oy); for (let j = 0; j < 6; j++) acc[j] += c[j]; }
        for (let j = 0; j < 3; j++) { lin[k * 3 + j] = acc[j] / 5; ref[k * 3 + j] = acc[j + 3] / 5; } } }
    // 1) reflejos del asfalto estirados en vertical (película de agua)
    if (post.rayas !== 0) { const R = Math.round(h * .014), out = new Float32Array(N * 3);
      for (let px = 0; px < w; px++) for (let c = 0; c < 3; c++) { let s = 0; const idx = y => (y * w + px) * 3 + c;
        for (let y = -R; y <= R; y++) s += ref[idx(Math.min(h - 1, Math.max(0, y)))];
        for (let y = 0; y < h; y++) { out[idx(y)] = s / (2 * R + 1) * .65 + ref[idx(y)] * .35; s += ref[idx(Math.min(h - 1, y + R + 1))] - ref[idx(Math.max(0, y - R))]; } }
      for (let k = 0; k < N * 3; k++) lin[k] += out[k]; } else for (let k = 0; k < N * 3; k++) lin[k] += ref[k];
    // 2) bloom de las luces (lo que pasa de 1 en lineal)
    const bw = Math.max(1, w >> 2), bh = Math.max(1, h >> 2), small = new Float32Array(bw * bh * 3);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const v = lin[(((y * 4 + j) * w) + x * 4 + i) * 3 + c]; s += Math.max(0, v - .9); } small[(y * bw + x) * 3 + c] = s / 16; }
    const bl1 = desenfocar(small, bw, bh, Math.max(1, Math.round(bw * .012))), bl2 = desenfocar(small, bw, bh, Math.max(2, Math.round(bw * .05)));
    const kb = (post.bloom ?? 1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const sx = Math.min(bw - 1, x >> 2), sy = Math.min(bh - 1, y >> 2), o = (sy * bw + sx) * 3, i = (y * w + x) * 3; for (let c = 0; c < 3; c++) lin[i + c] += (bl1[o + c] * .5 + bl2[o + c] * .45) * kb; }
    // 3) lluvia: trazos finos inclinados, iluminados por lo que tienen detrás (más brillantes cerca de las luces)
    if (post.lluvia) { const n = Math.round(1100 * post.lluvia * w * h / (720 * 1280)); let s = (fi * 7919 + 13) >>> 0; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      for (let k = 0; k < n; k++) { const x0 = rnd() * w, y0 = rnd() * h, prof = rnd(), l = (14 + 60 * prof) * h / 1280, a = .12 + .05 * rnd(), wdt = .6 + 1.2 * prof, I0 = (.012 + .03 * prof);
        for (let j = 0; j < l; j++) { const yy = Math.round(y0 + j), xx = x0 + j * a; if (yy < 0 || yy >= h) continue; for (let dxp = -1; dxp <= 1; dxp++) { const xi = Math.round(xx) + dxp; if (xi < 0 || xi >= w) continue; const cov = Math.max(0, 1 - Math.abs(xx - xi) / wdt) * Math.sin(Math.PI * j / l);
            const sx = Math.min(bw - 1, xi >> 2), sy = Math.min(bh - 1, yy >> 2), o = (sy * bw + sx) * 3, luz = bl2[o] + bl2[o + 1] + bl2[o + 2], i = (yy * w + xi) * 3;
            const I = cov * (I0 + luz * 2.2); lin[i] += I * .9; lin[i + 1] += I * .95; lin[i + 2] += I; } } } }
    const out = Buffer.alloc(N * 3);
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) { const k = (py * w + px) * 3, vx = px / w - .5, vy = py / h - .5, g = 1 - .45 * (vx * vx + vy * vy) * 2;
      const ex = post.expo || 1, r = lin[k] * g * ex, gg = lin[k + 1] * g * ex, b = lin[k + 2] * g * ex, l = .3 * r + .59 * gg + .11 * b;
      if (post.grado === 'dorado') {   // hora dorada: sombras un poco hacia el azul verdoso, luces cálidas, viñeta suave
        const sh = Math.exp(-l * 6) * .18, hi = cl01(l * .7) * .08;
        out[k] = Math.max(0, Math.min(255, tono(r * (1 - sh * .25 + hi)) * 255)); out[k + 1] = Math.max(0, Math.min(255, tono(gg * (1 + sh * .05)) * 255)); out[k + 2] = Math.max(0, Math.min(255, tono(b * (1 + sh * .45 - hi)) * 255)); continue; }
      // gradación nocturna: sombras hacia el azul, luces cálidas
      const sh = Math.exp(-l * 30) * .25;
      out[k] = Math.max(0, Math.min(255, tono(r * (1 - sh * .3)) * 255)); out[k + 1] = Math.max(0, Math.min(255, tono(gg) * 255)); out[k + 2] = Math.max(0, Math.min(255, tono(b * (1 + sh * .6)) * 255)); }
    fs.writeFileSync(sal + '.tmp', png(w, h, out)); fs.renameSync(sal + '.tmp', sal);
    if (rgb) { fs.writeFileSync(rgb + '.tmp', out); fs.renameSync(rgb + '.tmp', rgb); }
    parentPort.postMessage({ ms: Date.now() - t0, aa: nAA / N });
  });
  return;
}

const argv = process.argv.slice(2), a = { _: [] }; for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[++i]; else a._.push(argv[i]); }
const [cual, dir] = a._; if (!cual || !dir) { console.error(fs.readFileSync(__filename, 'utf8').split('*/')[0]); process.exit(1); }
const FPS = +(a.fps || 30), hilos = +(a.hilos || require('os').cpus().length), aa = process.env.AA !== '0';
const E = require(ESC), margen = a.margen !== undefined ? +a.margen : E.MARGEN;
const W0 = +(a.w || 720), H0 = +(a.h || 1280);
fs.mkdirSync(dir, { recursive: true });
const trabajos = [];
if (a.stills) { const st = path.join(dir, 'stills'); fs.mkdirSync(st, { recursive: true }); let k = 0; for (const t of String(a.stills).split(',').map(Number)) trabajos.push({ t, sal: path.join(st, `t${t.toFixed(2)}${process.env.TOMA ? '_' + process.env.TOMA : ''}.png`), w: W0, h: H0, fi: k++ }); }
else for (const q of E.TOMAS.filter(q => cual === 'todas' ? !q.bocadillo : cual === 'bocadillos' ? q.bocadillo : cual.split(',').includes(q.id))) {
  const n = Math.round((q.t1 - q.t0 + (q.bocadillo ? 0 : margen)) * FPS), d = path.join(dir, q.id); fs.mkdirSync(d, { recursive: true });
  for (let i = 0; i < n; i++) trabajos.push({ t: q.t0 + i / FPS, sal: path.join(d, String(i).padStart(5, '0') + '.png'), rgb: q.bocadillo ? path.join(d, String(i).padStart(4, '0') + '.rgb') : null, toma: q.id, i, n, w: q.bocadillo ? 480 : W0, h: q.bocadillo ? 320 : H0, fi: Math.round(q.t0 * FPS) + i, env: q.id }); }
const pend = trabajos.filter(j => !fs.existsSync(j.sal)); console.log(`${trabajos.length} fotogramas, ${pend.length} pendientes, ${hilos} hilos, suavizado ${aa ? 'adaptativo' : 'no'}`);
const tIni = Date.now(); let hechos = 0, sumMs = 0, sig = 0, vivos = 0; const porToma = {};
const prog = () => fs.writeFileSync(path.join(dir, 'progreso.json'), JSON.stringify({ total: trabajos.length, pendientes_al_empezar: pend.length, hechos, s_por_fotograma_hilo: +(sumMs / Math.max(1, hechos) / 1000).toFixed(2), s_por_fotograma_real: +((Date.now() - tIni) / Math.max(1, hechos) / 1000).toFixed(2), quedan_min: +(((Date.now() - tIni) / Math.max(1, hechos)) * (pend.length - hechos) / 60000).toFixed(1), por_toma_s_hilo: Object.fromEntries(Object.entries(porToma).map(([k, v]) => [k, +(v[0] / v[1] / 1000).toFixed(1)])) }, null, 1));
function codificar() {
  if (a.stills) return; const info = {};
  for (const q of E.TOMAS) { const d = path.join(dir, q.id); if (!fs.existsSync(d) || q.bocadillo) continue; const n = Math.round((q.t1 - q.t0 + margen) * FPS); let ok = true; for (let i = 0; i < n; i++) if (!fs.existsSync(path.join(d, String(i).padStart(5, '0') + '.png'))) { ok = false; break; }
    if (!ok) continue; const mp4 = path.join(dir, q.id + '.mp4');
    if (!fs.existsSync(mp4)) execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(d, '%05d.png'), '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', '-pix_fmt', 'yuv420p', mp4]);
    info[q.id] = { t0: q.t0, t1: q.t1, dur_clip: n / FPS, mp4: q.id + '.mp4' }; }
  fs.writeFileSync(path.join(dir, 'tomas.json'), JSON.stringify(info, null, 1));
}
const workers = {};
function lanzar() {
  vivos++; const porTam = {};
  const pedir = (w, h) => { const k = w + 'x' + h; if (!porTam[k]) porTam[k] = new Worker(__filename, { workerData: { w, h, aa } }); return porTam[k]; };
  const otro = () => { if (sig >= pend.length) { for (const k in porTam) porTam[k].terminate(); if (--vivos === 0) { prog(); codificar(); console.log(`\nListo: ${hechos} fotogramas en ${((Date.now() - tIni) / 60000).toFixed(1)} min`); } return; }
    const j = pend[sig++], wk = pedir(j.w, j.h);
    wk.once('message', m => { hechos++; sumMs += m.ms; const tt = j.toma || 'still'; porToma[tt] = porToma[tt] || [0, 0]; porToma[tt][0] += m.ms; porToma[tt][1]++;
      process.stdout.write(`\r${hechos}/${pend.length} · ${tt} ${j.i ?? ''} · ${(m.ms / 1000).toFixed(1)} s/fotograma (hilo) · AA ${(m.aa * 100).toFixed(0)} %   `); if (hechos % 4 === 0) prog(); if (a.stills) console.log('\n' + j.sal); otro(); });
    if (!wk._err) { wk._err = 1; wk.on('error', e => { console.error('\nFALLO en', j, e); process.exit(1); }); }
    wk.postMessage({ t: j.t, sal: j.sal, rgb: j.rgb, fi: j.fi, toma: j.env }); };
  otro();
}
if (!pend.length) { codificar(); console.log('Nada pendiente.'); } else for (let i = 0; i < Math.min(hilos, pend.length); i++) lanzar();
