'use strict';
/* APARCAR EN LÍNEA · render offline de three.js por CPU: Chromium sin pantalla (Playwright) con WebGL2 por software (SwiftShader).
   Reloj fijo: cada fotograma se pinta para su instante exacto (sin requestAnimationFrame) y se guarda en PNG; ffmpeg monta el clip.
   node render.cjs --stills 1:1.2,6:2.0 --salida DIR [--ss 1] [--w 720]        fotogramas sueltos + tiempos_fotograma.json
   node render.cjs --plano N --fotogramas DIR [--max-min 8] [--calidad Q.json] fotogramas del clip N (reanudable)
   node render.cjs --plano N --tramos DIR --clip pNN.mp4 [--calidad Q.json]     PNG → MP4 (H.264 CRF 16, yuv420p; 15→30 fps si toca)
   node render.cjs --info                                                       duraciones y claves de los planos
   Calidad: Q.json { "1": {"ss": 1.5}, "8": {"ss": 1, "fps": 15} }  */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const FPS = 30, W = +opt('w', 720), H = +opt('h', Math.round(W * 16 / 9)), CAL = opt('calidad') ? JSON.parse(fs.readFileSync(opt('calidad'), 'utf8')) : {};
const cal = (n) => Object.assign({ ss: +opt('ss', 1), fps: FPS }, CAL[String(n)] || {});
const ARGS_GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
async function pagina(b) {
  const p = await b.newPage({ viewport: { width: 720, height: 1280 } }); const errores = [];
  p.on('pageerror', e => errores.push(e.message)); p.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });
  await p.route('http://local/**', r => { const f = path.join(__dirname, decodeURIComponent(new URL(r.request().url()).pathname));
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: 'no' }); r.fulfill({ path: f, contentType: /\.m?js$/.test(f) ? 'text/javascript' : 'text/html' }); });
  await p.goto('http://local/escena.html'); await p.waitForFunction('window.listo === true', null, { timeout: 120000 }).catch(() => { throw new Error('la página no arrancó: ' + errores.join(' | ')); });
  return { p, errores };
}
const png = (d, f) => fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64'));
(async () => {
  if (args.includes('--tramos')) {
    const n = +opt('plano'), dir = opt('tramos'), clip = path.resolve(opt('clip')), q = cal(n);
    const info = JSON.parse(fs.readFileSync(path.join(dir, 'info.json'), 'utf8')), N = info.n;
    for (let i = 0; i < N; i++) if (!fs.existsSync(path.join(dir, `f${String(i).padStart(5, '0')}.png`))) { console.error('falta el fotograma', i); process.exit(1); }
    const vf = q.fps !== FPS ? ['-vf', `minterpolate=fps=${FPS}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1`] : [];
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(q.fps), '-i', path.join(dir, 'f%05d.png'), ...vf, '-frames:v', String(Math.round(info.total * FPS)), '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', clip + '.part.mp4'], { stdio: 'inherit' });
    if (r.status) { console.error('ffmpeg falló'); process.exit(1); } fs.renameSync(clip + '.part.mp4', clip); console.log('CLIP ' + clip + (q.fps !== FPS ? ` (${q.fps}→${FPS} fps)` : '')); return;
  }
  const b = await chromium.launch({ args: ARGS_GL });
  try {
    if (args.includes('--info')) { const { p } = await pagina(b); console.log(JSON.stringify(await p.evaluate('window.PLANOS_INFO'), null, 1)); return; }
    if (args.includes('--stills')) {
      const sal = opt('salida'); fs.mkdirSync(sal, { recursive: true }); const tabla = [];
      const lista = opt('stills').split(',').map(s => s.split(':').map(Number)), porPlano = {};
      for (const [n, t] of lista) (porPlano[n] ||= []).push(t);
      for (const n of Object.keys(porPlano).map(Number)) {
        const { p, errores } = await pagina(b), q = cal(n), t0 = Date.now();
        await p.evaluate(`window.preparar(${n}, ${q.ss}, ${W}, ${H})`); const prep = (Date.now() - t0) / 1000;
        for (const t of porPlano[n]) { await p.evaluate(`window.frame(${t * 0.5})`);   // calentar (compilar sombreadores) antes de medir
          const t1 = Date.now(), d = await p.evaluate(`window.frame(${t})`), s = (Date.now() - t1) / 1000, f = path.join(sal, `p${String(n).padStart(2, '0')}_${t.toFixed(2)}.png`); png(d, f);
          tabla.push({ plano: n, tau: t, ss: q.ss, w: W, s: +s.toFixed(2), preparar_s: +prep.toFixed(1) }); console.log(`P${n} τ=${t}  ss ${q.ss}  ${s.toFixed(2)} s/fotograma (preparar ${prep.toFixed(1)} s) -> ${f}`); }
        if (errores.length) console.log('avisos de la página:', errores.slice(0, 5).join(' | ')); await p.close();
      }
      fs.writeFileSync(path.join(sal, 'tiempos_fotograma.json'), JSON.stringify(tabla, null, 1)); return;
    }
    if (args.includes('--fotogramas')) {
      const n = +opt('plano'), dir = opt('fotogramas'), q = cal(n), maxMs = +opt('max-min', 8) * 60000, T0 = Date.now(); fs.mkdirSync(dir, { recursive: true });
      const { p } = await pagina(b), inf = await p.evaluate(`window.preparar(${n}, ${q.ss}, ${W}, ${H})`), N = Math.round(inf.total * q.fps);
      fs.writeFileSync(path.join(dir, 'info.json'), JSON.stringify({ n: N, total: inf.total, fps: q.fps, ss: q.ss }));
      let hechos = 0, ult = 0;
      for (let i = 0; i < N; i++) { const f = path.join(dir, `f${String(i).padStart(5, '0')}.png`); if (fs.existsSync(f)) continue;
        if (Date.now() - T0 > maxMs) { console.log(`PARADA por tiempo: ${hechos} fotogramas en ${((Date.now() - T0) / 60000).toFixed(1)} min; relanzar para seguir`); break; }
        const t1 = Date.now(); png(await p.evaluate(`window.frame(${i / q.fps})`), f); ult = (Date.now() - t1) / 1000; hechos++; }
      const faltan = [...Array(N).keys()].filter(i => !fs.existsSync(path.join(dir, `f${String(i).padStart(5, '0')}.png`))).length;
      console.log(`P${n}: hechos ${hechos} · faltan ${faltan} de ${N} · último ${ult.toFixed(2)} s/fotograma`); return;
    }
  } finally { await b.close(); }
})().catch(e => { console.error('ERROR', e.message); process.exit(1); });
