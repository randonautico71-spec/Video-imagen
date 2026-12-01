/* Fotograma suelto de una pagina de revision con window.renderAt(t) (p. ej. demo/isla.html?vista=bote).
   Uso: node render/foto.cjs "demo/isla.html?vista=bote" <t1,t2> <carpeta> [ss=2] [lienzo=vertical]
   Renderiza a 1080x1920 * ss y guarda PNG reducido a 1080x1920 (supersampling real); escribe el tiempo de cada fotograma. */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), n = require('./navegador.cjs');
(async () => {
  const [pag, ts, dir, ss = '2', lienzo = 'vertical'] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
  const [W, H] = lienzo === 'yt' ? [1920, 1080] : [1080, 1920];
  const { chromium } = require(n.PW), nav = await chromium.launch({ executablePath: n.EXE, args: n.FLAGS }), pg = await nav.newPage({ viewport: { width: W, height: H } }), err = [];
  pg.on('pageerror', e => err.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) err.push(m.text()); });
  const [f, q] = pag.split('?'); await pg.goto('file://' + path.resolve(f) + '?' + (q || '') + '&ss=' + ss + '&lienzo=' + lienzo); await pg.evaluate(() => window.ready);
  for (const s of ts.split(',')) { const t0 = Date.now();
    const b = await pg.evaluate((t) => { window.renderAt(t); return document.getElementById('c').toDataURL('image/png').slice(22); }, +s);
    if (err.length) { console.error(err.join('\n')); process.exit(1); }
    const crudo = path.join(dir, 'crudo.png'), out = path.join(dir, (q || 'p').replace(/[^a-z0-9]+/gi, '_') + '_t' + s.replace('.', '_') + '.png'); fs.writeFileSync(crudo, Buffer.from(b, 'base64'));
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', crudo, '-vf', `scale=${W}:${H}:flags=lanczos`, out]); fs.unlinkSync(crudo);
    console.log(out, ((Date.now() - t0) / 1000).toFixed(1) + ' s'); }
  await nav.close();
})().catch(e => { console.error(e); process.exit(1); });
