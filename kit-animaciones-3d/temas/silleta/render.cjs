'use strict';
/* SILLETA · lanzador del render CGI (todos los núcleos: cada fotograma se reparte por filas entre hilos). Un clip por plano.
   node render.cjs --stills 1:1.0,3:2.5,6:3.5,8:3.0 --salida DIR [--w 720] [--ss 1.5]     fotogramas sueltos (PNG) + tabla de tiempos
   node render.cjs --plano N --fotogramas DIR [--max-min 8] [--ss 1.5] [--calidad Q.json] fotogramas del clip N (reanudable: relanzar sigue)
   node render.cjs --plano N --tramos DIR --clip pNN.mp4                                 un MP4 por segundo (reanudable) + concat -c copy
   node render.cjs --etiquetas etq.js                                                    posiciones en pantalla (1080×1920) de las plazas
   node render.cjs --comprobar                                                           comprobación numérica por fotograma (ruedas, solapes, aceras)
   Calidad: Q.json { "1": {"ss": 2}, "4": {"ss": 1.25}, ... }  (por plano; por defecto --ss) */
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
const nfr = (n) => Math.round(PL.PLANOS[n].total * FPS);
if (args.includes('--etiquetas')) {   // posición en pantalla (1080×1920) de las plazas de cada coche en corte, por plano y fotograma
  const E = require('./cgi.js'), CT = require('./cortado.js'), W = 1080, H = 1920, o = {};
  for (const n of Object.keys(PL.PLANOS).map(Number)) { o[n] = {}; for (let f = 0; f < nfr(n); f++) { const P = PL.plano(n, f / FPS), C = E.camara(P, W, H);
    o[n][f] = P.coches.filter(c => c.tipo === 'corte').map(c => { const r = {}; for (const k of ['izq', 'cen', 'der', 'copi']) { const pz = CT.PLAZAS[k], p = C.proy(E.aMundo(c.M, [pz.x, 1.15, pz.z])); r[k] = p ? [Math.round(p[0]), Math.round(p[1])] : null; } return r; }); } }
  fs.writeFileSync(opt('etiquetas'), '// Posición en pantalla (1080×1920) de las plazas (izq, cen, der traseras; copi = copiloto) de cada coche en corte, por plano y fotograma del clip.\n// ETQ[plano][fotograma] = [ { izq: [x, y], cen, der, copi }, ... ] (un objeto por coche en corte; P3 y P4: [silla detrás del copiloto, silla en el centro])\nwindow.ETQ = ' + JSON.stringify(o) + ';\n'); console.log('etiquetas', opt('etiquetas')); process.exit(0);
}
if (args.includes('--comprobar')) {   // por fotograma: ruedas sobre el suelo, carrocerías sin interpenetrarse (forma real, con deformación), coches fuera de las aceras
  const E = require('./cgi.js'), CT = require('./cortado.js'), CO = require('../reventon/coche.js'); let malos = 0;
  const nariz = []; for (let u = -0.85; u <= 0.851; u += 0.1) for (let y = 0.25; y <= 0.951; y += 0.1) { const r = CT.retranqueo(u, y); if (r < 0.6) nariz.push([u, y, 2.17 - r]); }
  const morroTU = []; for (let x = -0.8; x <= 0.81; x += 0.1) for (let y = 0.25; y <= 0.951; y += 0.1) { const r = CT.retranqueo(x, y); if (r < 0.6) morroTU.push([x, y, 2.17 - r]); }
  for (const n of Object.keys(PL.PLANOS).map(Number)) { let peor = 0, pen = 0, penFuera = 0, acera = 0;
    for (let f = 0; f < nfr(n); f++) { const P = PL.plano(n, f / FPS), cortes = P.coches.filter(c => c.tipo === 'corte');
      for (const c of P.coches) { if (c.tipo === 'camion') continue; const M = c.M;
        for (let k = 0; k < 4; k++) { const [wx, wz] = CO.RUEDAS[k]; for (let a = 0; a < 16; a++) { const ang = a / 16 * 2 * Math.PI, q = E.aMundo(M, [wx, CO.DIM.R + ((c.E && c.E.comp) ? c.E.comp[k] : 0) + Math.sin(ang) * CO.DIM.R, wz + Math.cos(ang) * CO.DIM.R]); peor = Math.min(peor, q[1]); } }
        if (!c.simple) for (const [lx, lz] of [[-0.9, 2.1], [0.9, 2.1], [-0.9, -2.1], [0.9, -2.1]]) { const q = E.aMundo(M, [lx, 0.1, lz]); if (E.dAcera2(q[0], q[2]) < -0.05) acera++; } }
      for (const t of cortes) { const ventana = P.coches.some(c => c.tipo === 'turismo' && !c.simple && c.E.frontal > 0 && c.E.frontal < 0.999 * 0.06);
        for (const c of P.coches) { if (c === t || c.simple || c.tipo === 'corte') continue; const pts = c.tipo === 'camion' ? null : nariz;
          if (pts) for (const l of pts) { const q = E.aMundo(c.M, [l[0], l[1], l[2] - (c.E.frontal || 0)]), lt = E.aLocal(t.M, q); if (Math.abs(lt[0]) > 1.3 || Math.abs(lt[2]) > 2.5) continue; const d = CT.sdCorte(lt[0], lt[1], lt[2], t.E);
            if (d < 0) { pen = Math.min(pen, d); if (!ventana) penFuera = Math.min(penFuera, d); } }
          if (c.tipo === 'camion') for (const l of morroTU) { const q = E.aMundo(t.M, [l[0], l[1], l[2] - (t.E.frontal || 0)]), lc = E.aLocal(c.M, q); const d = E.sdCoche(c, lc[0], lc[1], lc[2]); if (d < 0) { pen = Math.min(pen, d); } } } } }
    const ok = peor > -0.02 && penFuera > -0.03 && pen > -0.03 && !acera; if (!ok) malos++;
    console.log(`P${n}: rueda más baja ${(peor * 100).toFixed(1)} cm · solape máx. ${(-pen * 100).toFixed(1)} cm (fuera del golpe ${(-penFuera * 100).toFixed(1)} cm) · esquinas en la acera ${acera} · ${ok ? 'OK' : 'AVISO'}`); }
  process.exit(malos ? 1 : 0);
}
if (args.includes('--tramos')) {   // un MP4 por segundo a partir de los PNG; después concat sin recodificar
  const n = +opt('plano'), dir = opt('tramos'), clip = path.resolve(opt('clip')), tdir = clip + '.tramos'; fs.mkdirSync(tdir, { recursive: true }); const N = nfr(n), segs = Math.ceil(N / FPS);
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
      const t1 = Date.now(), r = await frame(n, i / FPS, ssDe(n, i / FPS, q)); guardar(r, f + '.part.png'); fs.renameSync(f + '.part.png', f); hechos++; med = (Date.now() - t0) / hechos;
      if (hechos % 10 === 0) console.log(`P${n} f${i} ${((Date.now() - t1) / 1000).toFixed(1)} s`); }
    const faltan = []; for (let i = 0; i < N; i++) if (!fs.existsSync(path.join(dir, `f${String(i).padStart(5, '0')}.png`))) faltan.push(i);
    console.log(`P${n}: hechos ${hechos} · faltan ${faltan.length} de ${N}`); pool.forEach(x => x.terminate()); }
})();
