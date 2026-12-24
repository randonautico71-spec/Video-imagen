'use strict';
/* DE NOCHE (OBJETOS, SEÑAS Y OJOS) · lanzador del render CGI (todos los núcleos: cada fotograma se reparte por filas entre hilos). Un clip por plano.
   node render.cjs --stills 1:2.0,2:2.0,7:1.5,11:2.0 --salida DIR [--w 720] [--ss 1.5]     fotogramas sueltos (PNG) + tabla de tiempos
   node render.cjs --plano N --fotogramas DIR [--max-min 8] [--ss 1.5] [--calidad Q.json] fotogramas del clip N (reanudable: relanzar sigue)
   node render.cjs --plano N --tramos DIR --clip pNN.mp4                                 un MP4 por segundo (reanudable) + concat -c copy
   node render.cjs --comprobar                                                           comprobación por fotograma (ruedas en el suelo, sin carrocerías, objetos ni siluetas cruzados)
   Calidad: Q.json { "1": {"ss": 2}, "4": {"ss": 1.25, "fps": 15}, ... }  (por plano; por defecto --ss y --fps).
   Un plano con fps menor que --fps se renderiza a esos fps y --tramos lo interpola (minterpolate) a --fps en una sola pasada. */
const { Worker, isMainThread, parentPort } = require('worker_threads');
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const rend = (P, w, h, filas) => require('./cgi.js').trazar(P, w, h, filas, P.t || 0);
const postp = (P, w, h, col, depth) => require('./cgi.js').post(P, w, h, col, depth, P.t || 0);
if (!isMainThread) {
  const PL = require('./plan.js');
  parentPort.on('message', ({ n, tau, w, h, filas }) => { const P = PL.plano(n, tau), r = rend(P, w, h, filas); parentPort.postMessage({ col: r.col, depth: r.depth, filas }, [r.col.buffer, r.depth.buffer]); });
  return;
}
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const PL = require('./plan.js'), FPS = +opt('fps', 30), WOUT = +opt('w', 720), HOUT = Math.round(WOUT * 16 / 9), NW = +opt('hilos', os.cpus().length);
const CAL = opt('calidad') ? JSON.parse(fs.readFileSync(opt('calidad'), 'utf8')) : {};
const calidad = (n) => Object.assign({ ss: +opt('ss', 1.5) }, CAL[String(n)] || {});
const ssDe = (n, tau, q) => q.ss;
const fpsDe = (n) => calidad(n).fps || FPS, nfr = (n, f = fpsDe(n)) => Math.round(PL.PLANOS[n].total * f);
if (args.includes('--comprobar')) { require('./comprobar.js')(PL, FPS, n => nfr(n, FPS)); process.exit(0); }
if (args.includes('--tramos')) {   // un MP4 por segundo a partir de los PNG; después concat sin recodificar
  const n = +opt('plano'), dir = opt('tramos'), clip = path.resolve(opt('clip')), tdir = clip + '.tramos'; fs.mkdirSync(tdir, { recursive: true }); const N = nfr(n), segs = Math.ceil(N / FPS);
  const fr = fpsDe(n); if (fr !== FPS) {   // plano lento: de fr a FPS con interpolación de movimiento, de una pasada (sin cortes entre tramos)
    for (let i = 0; i < N; i++) if (!fs.existsSync(path.join(dir, `f${String(i).padStart(5, '0')}.png`))) { console.error('falta el fotograma', i); process.exit(1); }
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(fr), '-i', path.join(dir, 'f%05d.png'), '-vf', `minterpolate=fps=${FPS}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1`, '-frames:v', String(nfr(n, FPS)), '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', clip + '.part.mp4'], { stdio: 'inherit' });
    if (r.status) { console.error('ffmpeg falló'); process.exit(1); } fs.renameSync(clip + '.part.mp4', clip); console.log('CLIP ' + clip + ` (${fr}→${FPS} fps)`); process.exit(0); }
  for (let s = 0; s < segs; s++) { const f = path.join(tdir, `t${String(s).padStart(3, '0')}.mp4`); if (fs.existsSync(f)) continue; const a = s * FPS, b = Math.min(N, a + FPS);
    for (let i = a; i < b; i++) if (!fs.existsSync(path.join(dir, `f${String(i).padStart(5, '0')}.png`))) { console.error('falta el fotograma', i); process.exit(1); }
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-start_number', String(a), '-i', path.join(dir, 'f%05d.png'), '-frames:v', String(b - a), '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', f + '.part.mp4']);
    if (r.status) { console.error('ffmpeg falló en el tramo', s); process.exit(1); } fs.renameSync(f + '.part.mp4', f); }
  const lista = path.join(tdir, 'lista.txt'); fs.writeFileSync(lista, Array.from({ length: segs }, (_, s) => `file 't${String(s).padStart(3, '0')}.mp4'`).join('\n'));
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lista, '-c', 'copy', clip], { stdio: 'inherit' }); console.log(r.status ? 'concat FALLÓ' : 'CLIP ' + clip); process.exit(r.status);
}
// ---------------------------------------------------------------- render de fotogramas
const pool = Array.from({ length: NW }, () => new Worker(__filename));
function frame(n, tau, ss) {
  const w = Math.round(WOUT * ss), h = Math.round(HOUT * ss);
  return new Promise(res => { const col = new Float32Array(w * h * 3), depth = new Float32Array(w * h); let pend = NW;
    pool.forEach((wk, k) => { const filas = []; for (let j = k; j < h; j += NW) filas.push(j);
      wk.once('message', m => { m.filas.forEach((j, jj) => { col.set(m.col.subarray(3 * jj * w, 3 * (jj + 1) * w), 3 * j * w); depth.set(m.depth.subarray(jj * w, (jj + 1) * w), j * w); });
        if (--pend === 0) { const P = PL.plano(n, tau), out = postp(P, w, h, col, depth); res({ out, w, h }); } });
      wk.postMessage({ n, tau, w, h, filas }); }); });
}
function guardar(r, f) { const s = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${r.w}x${r.h}`, '-i', '-', '-vf', `scale=${WOUT}:${HOUT}:flags=lanczos`, f], { input: Buffer.from(r.out.buffer), maxBuffer: 1 << 30 }); if (s.status) throw new Error('ffmpeg: ' + s.stderr); }
(async () => {
  if (opt('stills')) { const dir = opt('salida'); fs.mkdirSync(dir, { recursive: true }); const tabla = [];
    for (const it of opt('stills').split(',')) { const [n, tau] = it.split(':').map(Number), q = calidad(n), t0 = Date.now(), r = await frame(n, tau, ssDe(n, tau, q)), f = path.join(dir, `p${String(n).padStart(2, '0')}_${tau.toFixed(2)}.png`); guardar(r, f);
      const sg = (Date.now() - t0) / 1000; tabla.push({ plano: n, tau, ss: ssDe(n, tau, q), s: +sg.toFixed(1) }); console.log(`P${n} τ=${tau}  ss ${ssDe(n, tau, q)}  ${sg.toFixed(1)} s  -> ${f}`); }
    fs.writeFileSync(path.join(dir, 'tiempos_fotograma.json'), JSON.stringify(tabla, null, 1)); pool.forEach(x => x.terminate()); return; }
  if (opt('fotogramas')) { const n = +opt('plano'), dir = opt('fotogramas'); fs.mkdirSync(dir, { recursive: true }); const N = nfr(n), q = calidad(n), tope = +opt('max-min', 8) * 60000, t0 = Date.now(); let hechos = 0, med = 0;
    for (let i = 0; i < N; i++) { const f = path.join(dir, `f${String(i).padStart(5, '0')}.png`); if (fs.existsSync(f)) continue;
      if (hechos && Date.now() - t0 + med * 1.15 > tope) { console.log(`PARADA por tiempo: ${hechos} fotogramas en ${((Date.now() - t0) / 60000).toFixed(1)} min; relanzar para seguir`); break; }
      const t1 = Date.now(), r = await frame(n, i / fpsDe(n), ssDe(n, i / fpsDe(n), q)); guardar(r, f + '.part.png'); fs.renameSync(f + '.part.png', f); hechos++; med = (Date.now() - t0) / hechos;
      if (hechos % 10 === 0) console.log(`P${n} f${i} ${((Date.now() - t1) / 1000).toFixed(1)} s`); }
    const faltan = []; for (let i = 0; i < N; i++) if (!fs.existsSync(path.join(dir, `f${String(i).padStart(5, '0')}.png`))) faltan.push(i);
    console.log(`P${n}: hechos ${hechos} · faltan ${faltan.length} de ${N}`); pool.forEach(x => x.terminate()); }
})();
