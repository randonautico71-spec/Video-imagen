#!/usr/bin/env node
/* CLIPS PAPERCRAFT (temas/movil/papel.js) → fotogramas RGB crudos 270×585 para la pantalla del móvil (PANTALLAS / CLIPS de cgi.js).
   node temas/movil/clips.cjs <carpeta> [--seg 2.4] [--fps 30] [--solo ballena,leon] [--largo ballena:21] [--completa ballena:21 salida.mp4]
   - <carpeta>/<clip>/NNNN.rgb (reanudable: los ya hechos se saltan). Se dibuja a 540×1170 y se reduce a 270×585.
   - --completa: además, el clip a 720×1280 (9:16) como MP4 para el tramo a pantalla completa del montaje.
   - --stills t: una hoja PNG con todos los clips en el segundo t (para revisarlos). */
'use strict';
const fs = require('fs'), path = require('path'), { args, lanzar } = require('../../bin/comun.cjs'), { spawnSync } = require('child_process');
(async () => {
  const a = args(process.argv.slice(2)), dir = a._[0]; if (!dir) { console.error(fs.readFileSync(__filename, 'utf8').split('*/')[0]); process.exit(1); }
  const fps = +(a.fps || 30), seg = +(a.seg || 2.4), largos = Object.fromEntries(String(a.largo || 'ballena:21').split(',').map(x => x.split(':')).map(([k, v]) => [k, +v]));
  const b = await lanzar(), p = await b.newPage(); p.on('pageerror', e => { console.error('Error:', e.message); process.exit(1); });
  await p.setContent('<html><body style="margin:0"></body></html>'); await p.addScriptTag({ path: path.join(__dirname, 'papel.js') });
  const nombres = a.solo ? String(a.solo).split(',') : await p.evaluate(() => Object.keys(PAPEL));
  fs.mkdirSync(dir, { recursive: true });
  if (a.stills !== undefined) {
    const t = +a.stills, url = await p.evaluate(([ns, t]) => { const c = document.createElement('canvas'); c.width = 270 * ns.length; c.height = 585; const g = c.getContext('2d'); const k = document.createElement('canvas'); k.width = 540; k.height = 1170; const kg = k.getContext('2d');
      ns.forEach((n, i) => { kg.setTransform(1, 0, 0, 1, 0, 0); kg.clearRect(0, 0, 540, 1170); PAPEL[n](kg, t, 1170); g.drawImage(k, i * 270, 0, 270, 585); }); return c.toDataURL('image/png'); }, [nombres, t]);
    const f = path.join(dir, `hoja_t${t}.png`); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log(f); await b.close(); return;
  }
  for (const n of nombres) {
    const d = path.join(dir, n); fs.mkdirSync(d, { recursive: true }); const N = Math.round((largos[n] || seg) * fps); let hechos = 0;
    for (let i = 0; i < N; i++) { const f = path.join(d, String(i).padStart(4, '0') + '.rgb'); if (fs.existsSync(f)) continue;
      const b64 = await p.evaluate(([n, t]) => { const k = window._k || (window._k = Object.assign(document.createElement('canvas'), { width: 540, height: 1170 })), kg = k.getContext('2d'), c = window._c || (window._c = Object.assign(document.createElement('canvas'), { width: 270, height: 585 })), g = c.getContext('2d');
        kg.setTransform(1, 0, 0, 1, 0, 0); kg.clearRect(0, 0, 540, 1170); PAPEL[n](kg, t, 1170); g.imageSmoothingQuality = 'high'; g.drawImage(k, 0, 0, 270, 585);
        const px = g.getImageData(0, 0, 270, 585).data, out = new Uint8Array(270 * 585 * 3); for (let j = 0, o = 0; j < px.length; j += 4) { out[o++] = px[j]; out[o++] = px[j + 1]; out[o++] = px[j + 2]; }
        let s = ''; for (let j = 0; j < out.length; j += 8192) s += String.fromCharCode.apply(null, out.subarray(j, j + 8192)); return btoa(s); }, [n, i / fps]);
      fs.writeFileSync(f, Buffer.from(b64, 'base64')); hechos++; }
    console.log(`${n}: ${N} fotogramas (${hechos} nuevos)`);
  }
  if (a.completa) { const [n, s] = String(a.completa).split(':'), sal = a._[1] || path.join(dir, n + '_720x1280.mp4'), N = Math.round(+s * fps);
    const enc = require('child_process').spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'png', '-r', String(fps), '-i', '-', '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', '-pix_fmt', 'yuv420p', sal], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let i = 0; i < N; i++) { const u = await p.evaluate(([n, t]) => { const c = window._f || (window._f = Object.assign(document.createElement('canvas'), { width: 720, height: 1280 })), g = c.getContext('2d'); g.setTransform(720 / 540, 0, 0, 720 / 540, 0, 0); g.clearRect(0, 0, 540, 960); PAPEL[n](g, t, 960); return c.toDataURL('image/png'); }, [n, i / fps]);
      enc.stdin.write(Buffer.from(u.split(',')[1], 'base64')); }
    enc.stdin.end(); await new Promise(r => enc.on('close', r)); console.log('Pantalla completa:', sal); }
  await b.close();
})().catch(e => { console.error('FALLO:', e.message); process.exit(1); });
