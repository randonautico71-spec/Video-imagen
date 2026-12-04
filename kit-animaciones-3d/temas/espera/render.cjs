'use strict';
/* ESPERA · lanzador del render CGI (todos los núcleos: cada fotograma se reparte por filas entre hilos).
   node render.cjs --tiempos T.json --stills 1,16.5,24,46 --salida DIR [--w 720] [--ss 1.5]      fotogramas sueltos (PNG) + tiempo de cada uno
   node render.cjs --tiempos T.json --fotogramas DIR [--desde 0] [--hasta 48.4] [--max-min 8] [--ss 1.5] [--calidad Q.json]
        renderiza fotograma a fotograma (PNG) y se detiene antes de pasar de --max-min: relanzar el mismo comando continúa (reanudable).
        Q.json (reparto de calidad por plano): { "1": {"ss": 2}, "6": {"ss": 1.25, "fps": 15}, ... }  (fps 15: solo los fotogramas pares; el resto se interpola después)
   node render.cjs --tiempos T.json --tramos DIR_FOTOGRAMAS --clip SALIDA.mp4 [--fps 30]          un MP4 por segundo (reanudable) + concat -c copy
   node render.cjs --tiempos T.json --etiquetas etq.js                                            posiciones en pantalla (1080×1920) de tu avión y de la regla de 300 m */
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
if (!isMainThread) {
  const E = require('./cgi.js'), { crearPlan } = require('./plan.js'), PL = crearPlan(workerData.T);
  parentPort.on('message', ({ G, w, h, filas }) => { const P = PL.plano(G), r = E.trazar(P, w, h, filas, G); parentPort.postMessage({ col: r.col, depth: r.depth, filas }, [r.col.buffer, r.depth.buffer]); });
  return;
}
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const T = JSON.parse(fs.readFileSync(opt('tiempos'), 'utf8')), E = require('./cgi.js'), { crearPlan } = require('./plan.js'), PL = crearPlan(T);
const FPS = +opt('fps', 30), WOUT = +opt('w', 720), HOUT = Math.round(WOUT * 16 / 9), NW = +opt('hilos', os.cpus().length);
const CAL = opt('calidad') ? JSON.parse(fs.readFileSync(opt('calidad'), 'utf8')) : {};
const calidad = (G) => { const n = PL.plano(G).n; return Object.assign({ ss: +opt('ss', 1.5), fps: FPS }, CAL[String(n)] || {}); };
if (args.includes('--etiquetas')) {
  const W = 1080, H = 1920, o = {};
  for (let f = 0; f <= T.dur * 30; f++) { const G = f / 30, P = PL.plano(G), C = E.camara(P, W, H), Y = P.aviones.find(A => A.tuyo), r = {};
    if (Y && P.n !== 8) { const a = C.proy(Y.p); if (a) r.t = [Math.round(a[0]), Math.round(a[1])]; }
    const OC = E.OV.c, xr = OC[0] + E.OV.L / 2 + E.OV.R + 4, p1 = C.proy([xr, PL.NIV(2), OC[2]]), p2 = C.proy([xr, PL.NIV(3), OC[2]]); if (p1 && p2) r.m = [Math.round(p1[0]), Math.round(p1[1]), Math.round(p2[0]), Math.round(p2[1])];
    r.n = P.n; o[f] = r; }
  fs.writeFileSync(opt('etiquetas'), 'window.ETQ = ' + JSON.stringify(o) + ';\n'); console.log('etiquetas', opt('etiquetas')); process.exit(0);
}
if (args.includes('--tramos')) {   // un MP4 por segundo a partir de los PNG; después concat sin recodificar
  const dir = opt('tramos'), clip = path.resolve(opt('clip')), tdir = clip + '.tramos'; fs.mkdirSync(tdir, { recursive: true }); const N = Math.round(T.dur * FPS), segs = Math.ceil(N / FPS);
  for (let s = 0; s < segs; s++) { const f = path.join(tdir, `t${String(s).padStart(3, '0')}.mp4`); if (fs.existsSync(f)) continue; const a = s * FPS, b = Math.min(N, a + FPS);
    for (let i = a; i < b; i++) if (!fs.existsSync(path.join(dir, `f${String(i).padStart(5, '0')}.png`))) { console.error('falta el fotograma', i); process.exit(1); }
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-start_number', String(a), '-i', path.join(dir, 'f%05d.png'), '-frames:v', String(b - a), '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', f + '.part.mp4']);
    if (r.status) { console.error('ffmpeg falló en el tramo', s); process.exit(1); } fs.renameSync(f + '.part.mp4', f); }
  const lista = path.join(tdir, 'lista.txt'); fs.writeFileSync(lista, Array.from({ length: segs }, (_, s) => `file 't${String(s).padStart(3, '0')}.mp4'`).join('\n'));
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lista, '-c', 'copy', clip], { stdio: 'inherit' }); console.log(r.status ? 'concat FALLÓ' : 'CLIP ' + clip); process.exit(r.status);
}
// ---------------------------------------------------------------- render de fotogramas
const pool = Array.from({ length: NW }, () => new Worker(__filename, { workerData: { T } }));
function frame(G, ss) {
  const w = Math.round(WOUT * ss), h = Math.round(HOUT * ss);
  return new Promise(res => { const col = new Float32Array(w * h * 3), depth = new Float32Array(w * h); let pend = NW;
    pool.forEach((wk, n) => { const filas = []; for (let j = n; j < h; j += NW) filas.push(j);
      wk.once('message', m => { m.filas.forEach((j, jj) => { col.set(m.col.subarray(3 * jj * w, 3 * (jj + 1) * w), 3 * j * w); depth.set(m.depth.subarray(jj * w, (jj + 1) * w), j * w); });
        if (--pend === 0) { const P = PL.plano(G), out = E.post(P, w, h, col, depth, G); res({ out, w, h }); } });
      wk.postMessage({ G, w, h, filas }); }); });
}
function guardar(r, f) {   // reduce del tamaño interno al de salida (Lanczos) y guarda PNG
  const s = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${r.w}x${r.h}`, '-i', '-', '-vf', `scale=${WOUT}:${HOUT}:flags=lanczos`, f], { input: Buffer.from(r.out.buffer), maxBuffer: 1 << 30 });
  if (s.status) throw new Error('ffmpeg: ' + s.stderr); }
(async () => {
  if (opt('stills')) { const dir = opt('salida'); fs.mkdirSync(dir, { recursive: true }); const tabla = [];
    for (const G of opt('stills').split(',').map(Number)) { const q = calidad(G), t0 = Date.now(), r = await frame(G, q.ss), f = path.join(dir, `s_${G.toFixed(2)}.png`); guardar(r, f);
      const sg = (Date.now() - t0) / 1000; tabla.push({ G, plano: PL.plano(G).n, ss: q.ss, s: +sg.toFixed(1) }); console.log(`G=${G}  plano ${PL.plano(G).n}  ss ${q.ss}  ${sg.toFixed(1)} s  -> ${f}`); }
    fs.writeFileSync(path.join(dir, 'tiempos_fotograma.json'), JSON.stringify(tabla, null, 1)); pool.forEach(x => x.terminate()); return; }
  if (opt('fotogramas')) { const dir = opt('fotogramas'); fs.mkdirSync(dir, { recursive: true }); const N = Math.round(T.dur * FPS), a = Math.round(+opt('desde', 0) * FPS), b = Math.min(N, Math.round(+opt('hasta', T.dur) * FPS));
    const tope = +opt('max-min', 8) * 60000, t0 = Date.now(); let hechos = 0, med = 0;
    for (let i = a; i < b; i++) { const f = path.join(dir, `f${String(i).padStart(5, '0')}.png`); if (fs.existsSync(f)) continue; const G = i / FPS, q = calidad(G);
      if (q.fps === 15 && i % 2 === 1) continue;                                                    // se interpola después
      if (hechos && Date.now() - t0 + med * 1.15 > tope) { console.log(`PARADA por tiempo: ${hechos} fotogramas en ${((Date.now() - t0) / 60000).toFixed(1)} min; relanzar para seguir`); break; }
      const t1 = Date.now(), r = await frame(G, q.ss); guardar(r, f + '.part.png'); fs.renameSync(f + '.part.png', f); hechos++; med = (Date.now() - t0) / hechos;
      if (hechos % 5 === 0) console.log(`f${i} (G ${G.toFixed(2)}, plano ${PL.plano(G).n}) ${((Date.now() - t1) / 1000).toFixed(1)} s`); }
    const faltan = []; for (let i = a; i < b; i++) if (!fs.existsSync(path.join(dir, `f${String(i).padStart(5, '0')}.png`)) && !(calidad(i / FPS).fps === 15 && i % 2 === 1)) faltan.push(i);
    console.log(`hechos ${hechos} · faltan ${faltan.length} en [${a}, ${b})`); pool.forEach(x => x.terminate()); }
})();
