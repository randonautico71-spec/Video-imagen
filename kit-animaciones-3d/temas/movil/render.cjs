#!/usr/bin/env node
/* RENDER POR TOMAS de temas/movil/cgi.js · reanudable, un fotograma por núcleo, suavizado adaptativo.
   node temas/movil/render.cjs <toma|todas> <carpeta> [--w 720 --h 1280 --fps 30] [--stills t1,t2,...] [--hilos N] [--margen s]
   - Cada toma va a <carpeta>/<toma>/NNNNN.png (si el PNG ya existe se salta: relanzar el mismo comando continúa).
   - Al terminar una toma se codifica <carpeta>/<toma>.mp4 (H.264 CRF 14) y se escribe <carpeta>/tomas.json.
   - Suavizado: 1 rayo por píxel y, donde hay contraste con los vecinos, 4 rayos más en rejilla rotada (AA=0 lo desactiva).
   - Mide el tiempo por fotograma en <carpeta>/progreso.json.
   Variables: CLIPS=<carpeta de clips 270×585 en RGB crudo>  (las de cgi.js). */
'use strict';
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { execFileSync } = require('child_process');
const ESC = path.join(__dirname, 'cgi.js');

function png(w, h, rgb) {   // PNG de 8 bits RGB sin dependencias
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

if (!isMainThread) {
  const E = require(ESC), { w, h, aa } = workerData;
  const tono = v => { v = 1 - Math.exp(-v * 1.25); v = Math.pow(Math.max(0, v), .4545); v = v + (v * v * (3 - 2 * v) - v) * .4; return v; };
  parentPort.on('message', ({ t, sal }) => {
    const t0 = Date.now(), sc = E.prepara(t);
    const [ex, ey, ez] = sc.eye; let fx = sc.target[0] - ex, fy = sc.target[1] - ey, fz = sc.target[2] - ez; const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
    const up = sc.up || [0, 1, 0]; let rx = fy * up[2] - fz * up[1], ry = fz * up[0] - fx * up[2], rz = fx * up[1] - fy * up[0]; const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl;
    const ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx, foc = (h / 2) / Math.tan(sc.fov * Math.PI / 360);
    const map = (x, y, z) => E.map(sc, x, y, z), pasos = sc.pasos || 220;
    const rayo = (px, py) => {
      const sx = (px - w / 2) / foc, sy = -(py - h / 2) / foc;
      let dx = fx + rx * sx + ux * sy, dy = fy + ry * sx + uy * sy, dz = fz + rz * sx + uz * sy; const dl = Math.hypot(dx, dy, dz); dx /= dl; dy /= dl; dz /= dl;
      let T = .05, hit = false, dU = 1e9;
      for (let i = 0; i < pasos; i++) { const d = map(ex + dx * T, ey + dy * T, ez + dz * T); dU = d; if (d < .0004 * T + .0015) { hit = true; break; } T += d * .82; if (T > sc.far) break; }
      if (!hit && T < sc.far && dU < .004 * T) hit = true;
      if (!hit) return E.cielo(sc, dx, dy, dz);
      const x = ex + dx * T, y = ey + dy * T, z = ez + dz * T, e = .0005 * T + .002;
      const q1 = map(x + e, y - e, z - e), q2 = map(x - e, y - e, z + e), q3 = map(x - e, y + e, z - e), q4 = map(x + e, y + e, z + e);
      const nx = q1 - q2 - q3 + q4, ny = -q1 - q2 + q3 + q4, nz = -q1 + q2 - q3 + q4; const nl = Math.hypot(nx, ny, nz) || 1;
      return E.shade(sc, x, y, z, nx / nl, ny / nl, nz / nl, dx, dy, dz, T, map);
    };
    const lin = new Float32Array(w * h * 3), out = Buffer.alloc(w * h * 3);
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) { const c = rayo(px + .5, py + .5), i = (py * w + px) * 3; lin[i] = c[0]; lin[i + 1] = c[1]; lin[i + 2] = c[2]; }
    const vig = (px, py) => { const vx = px / w - .5, vy = py / h - .5; return 1 - .35 * (vx * vx + vy * vy) * 2; };
    const L = new Float32Array(w * h); for (let k = 0; k < w * h; k++) L[k] = tono(.3 * lin[k * 3] + .59 * lin[k * 3 + 1] + .11 * lin[k * 3 + 2]);
    let nAA = 0;
    if (aa) for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) { const k = py * w + px; let mx = 0;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const qx = px + a, qy = py + b; if (qx < 0 || qy < 0 || qx >= w || qy >= h) continue; mx = Math.max(mx, Math.abs(L[k] - L[qy * w + qx])); }
      if (mx > .06) { nAA++; const acc = [lin[k * 3], lin[k * 3 + 1], lin[k * 3 + 2]];
        for (const [ox, oy] of [[.125, .375], [.375, .875], [.625, .125], [.875, .625]]) { const c = rayo(px + ox, py + oy); acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2]; }
        lin[k * 3] = acc[0] / 5; lin[k * 3 + 1] = acc[1] / 5; lin[k * 3 + 2] = acc[2] / 5; } }
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) { const k = (py * w + px) * 3, g = vig(px, py); for (let c = 0; c < 3; c++) out[k + c] = Math.max(0, Math.min(255, tono(lin[k + c] * g) * 255)); }
    fs.writeFileSync(sal + '.tmp', png(w, h, out)); fs.renameSync(sal + '.tmp', sal);
    parentPort.postMessage({ ms: Date.now() - t0, aa: nAA / (w * h) });
  });
  return;
}

const argv = process.argv.slice(2), a = { _: [] }; for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[++i]; else a._.push(argv[i]); }
const [cual, dir] = a._; if (!cual || !dir) { console.error(fs.readFileSync(__filename, 'utf8').split('*/')[0]); process.exit(1); }
const W = +(a.w || 720), H = +(a.h || 1280), FPS = +(a.fps || 30), hilos = +(a.hilos || require('os').cpus().length), aa = process.env.AA !== '0';
const E = require(ESC), margen = a.margen !== undefined ? +a.margen : E.MARGEN;
fs.mkdirSync(dir, { recursive: true });
const trabajos = [];
if (a.stills) { const st = path.join(dir, 'stills'); fs.mkdirSync(st, { recursive: true }); for (const t of String(a.stills).split(',').map(Number)) trabajos.push({ t, sal: path.join(st, `t${t.toFixed(2)}${process.env.TOMA ? '_' + process.env.TOMA : ''}.png`) }); }
else for (const q of E.TOMAS.filter(q => cual === 'todas' || cual.split(',').includes(q.id))) { const n = Math.round((q.t1 - q.t0 + margen) * FPS), d = path.join(dir, q.id); fs.mkdirSync(d, { recursive: true });
  for (let i = 0; i < n; i++) trabajos.push({ t: q.t0 + i / FPS, sal: path.join(d, String(i).padStart(5, '0') + '.png'), toma: q.id, i, n }); }
const pend = trabajos.filter(j => !fs.existsSync(j.sal)); console.log(`${trabajos.length} fotogramas, ${pend.length} pendientes, ${hilos} hilos, ${W}×${H}, suavizado ${aa ? 'adaptativo' : 'no'}`);
const tIni = Date.now(); let hechos = 0, sumMs = 0, sumAA = 0, sig = 0, vivos = 0;
const prog = () => fs.writeFileSync(path.join(dir, 'progreso.json'), JSON.stringify({ total: trabajos.length, pendientes_al_empezar: pend.length, hechos, s_por_fotograma_hilo: +(sumMs / Math.max(1, hechos) / 1000).toFixed(2), s_por_fotograma_real: +((Date.now() - tIni) / Math.max(1, hechos) / 1000).toFixed(2), aa_frac: +(sumAA / Math.max(1, hechos)).toFixed(3), quedan_min: +(((Date.now() - tIni) / Math.max(1, hechos)) * (pend.length - hechos) / 60000).toFixed(1) }, null, 1));
function codificar() {
  if (a.stills) return;
  const info = {};
  for (const q of E.TOMAS) { const d = path.join(dir, q.id); if (!fs.existsSync(d)) continue; const n = Math.round((q.t1 - q.t0 + margen) * FPS); let ok = true; for (let i = 0; i < n; i++) if (!fs.existsSync(path.join(d, String(i).padStart(5, '0') + '.png'))) { ok = false; break; }
    if (!ok) continue; const mp4 = path.join(dir, q.id + '.mp4');
    if (!fs.existsSync(mp4)) execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(d, '%05d.png'), '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', '-pix_fmt', 'yuv420p', mp4]);
    info[q.id] = { t0: q.t0, t1: q.t1, dur_clip: n / FPS, mp4: q.id + '.mp4' }; }
  fs.writeFileSync(path.join(dir, 'tomas.json'), JSON.stringify(info, null, 1));
}
function lanzar() {
  const wk = new Worker(__filename, { workerData: { w: W, h: H, aa } }); vivos++;
  const otro = () => { if (sig >= pend.length) { wk.terminate(); if (--vivos === 0) { prog(); codificar(); console.log(`\nListo: ${hechos} fotogramas en ${((Date.now() - tIni) / 60000).toFixed(1)} min`); } return; } const j = pend[sig++]; wk.postMessage(j); wk._j = j; };
  wk.on('message', m => { hechos++; sumMs += m.ms; sumAA += m.aa; const j = wk._j; process.stdout.write(`\r${hechos}/${pend.length} · ${j.toma || 'still'} ${j.i ?? ''} · ${(m.ms / 1000).toFixed(1)} s/fotograma (hilo) · AA ${(m.aa * 100).toFixed(0)} %   `); if (hechos % 4 === 0) prog(); if (a.stills) console.log('\n' + j.sal); otro(); });
  wk.on('error', e => { console.error('\nFALLO en', wk._j, e); process.exit(1); });
  otro();
}
if (!pend.length) { codificar(); console.log('Nada pendiente.'); } else for (let i = 0; i < Math.min(hilos, pend.length); i++) lanzar();
