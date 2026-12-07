'use strict';
/* CLIPS 2.5D PAPERCRAFT para la pantalla del móvil (vídeo «¿Por qué no puedes parar de deslizar?»).
   Técnica del estilo `paper` del kit: capas de papel recortado con sombra desplazada (sin shadowBlur), parallax y grano de papel horneado.
   Todo en «cámara rápida»: mucho movimiento en 0,5–1 s. Cada escena dibuja en un lienzo de 540 de ancho y alto H (1170 = pantalla, 960 = 9:16).
   PAPEL[nombre](ctx, t, H). Se renderizan con temas/movil/clips.cjs. */
const PAPEL = {};
(() => {
  const W = 540, TAU = Math.PI * 2;
  const R = s => { let x = s >>> 0; return () => { x = (x + 0x6D2B79F5) >>> 0; let t = x; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const lin = (g, y0, y1, st) => { const gr = g.createLinearGradient(0, y0, 0, y1); st.forEach(([c, s]) => gr.addColorStop(s, c)); return gr; };
  // capa de papel: sombra en 3 pasos desplazada + relleno + borde de corte claro arriba
  function papel(g, p, col, o = {}) { const sx = o.sx ?? 5, sy = o.sy ?? 7;
    for (let k = 3; k >= 1; k--) { g.save(); g.translate(sx * k / 3, sy * k / 3); g.fillStyle = `rgba(8,10,25,${.13})`; g.fill(p); g.restore(); }
    g.fillStyle = col; g.fill(p); if (o.borde !== false) { g.save(); g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 1.5; g.stroke(p); g.restore(); } }
  const P = () => new Path2D();
  const circ = (x, y, r) => { const p = P(); p.arc(x, y, r, 0, TAU); return p; };
  function ondas(y, amp, f, fase, H, abajo = true) { const p = P(); p.moveTo(-10, abajo ? H + 20 : -20); for (let x = -10; x <= W + 10; x += 8) p.lineTo(x, y + amp * Math.sin(x * f + fase) + amp * .4 * Math.sin(x * f * 2.3 + fase * 1.7)); p.lineTo(W + 10, abajo ? H + 20 : -20); p.closePath(); return p; }
  function nube(x, y, s) { const p = P(); for (const [a, b, r] of [[-1.2, .15, .55], [-.45, -.25, .8], [.45, -.3, .9], [1.25, .1, .6]]) { p.moveTo(x + a * s + r * s, y + b * s); p.arc(x + a * s, y + b * s, r * s, 0, TAU); } p.rect(x - 1.2 * s, y + .05 * s, 2.45 * s, .6 * s); return p; }
  function montes(y, amp, n, seed, H, pico = .5) { const r = R(seed), p = P(); p.moveTo(-10, H + 20); p.lineTo(-10, y); for (let i = 0; i <= n; i++) { const x = i / n * (W + 20) - 10; p.lineTo(x - W / n * .5, y - amp * (pico + r() * (1 - pico))); p.lineTo(x, y - amp * .2 * r()); } p.lineTo(W + 10, H + 20); p.closePath(); return p; }
  let GRANO = null;
  function grano(g, H) { if (!GRANO || GRANO.height !== H) { GRANO = document.createElement('canvas'); GRANO.width = W; GRANO.height = H; const c = GRANO.getContext('2d'), d = c.createImageData(W, H), r = R(77); for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (r() - .5) * 46; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); c.strokeStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 400; i++) { const x = r() * W, y = r() * H, a = r() * 6.3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); c.stroke(); } }
    g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .22; g.drawImage(GRANO, 0, 0); g.restore(); }
  const fin = (g, H) => grano(g, H);

  // 1 · BALLENA saltando (ciclo de 6 s: sube, gira en el aire, cae con salpicadura)
  PAPEL.ballena = (g, t, H) => {
    g.fillStyle = lin(g, 0, H * .62, [['#ff9a6b', 0], ['#ffc98a', .55], ['#ffe4b0', 1]]); g.fillRect(0, 0, W, H);
    papel(g, circ(W * .7, H * .3, 70), '#fff1c9', { sx: 4, sy: 5 });
    for (const [x, y, s, v] of [[120, .16, 42, 9], [420, .1, 30, -6], [260, .24, 26, 12]]) papel(g, nube(((x + t * v * 4) % (W + 200) + W + 200) % (W + 200) - 100, H * y, s), '#ffe6d6');
    const mar = H * .6;
    papel(g, ondas(mar, 10, .02, t * 2.4, H), '#2f6f9e');
    const ciclo = 6, u = ((t % ciclo) + ciclo) % ciclo / ciclo, salto = u < .7 ? Math.sin(Math.PI * u / .7) : 0;
    const bx = W * .5 + (u - .35) * 160, by = mar + 120 - salto * 330, ang = -1.25 + u / .7 * 2.2;
    if (u < .75) { g.save(); g.translate(bx, by); g.rotate(ang);
      const cuerpo = P(); cuerpo.moveTo(-150, 0); cuerpo.bezierCurveTo(-120, -62, 60, -70, 140, -18); cuerpo.bezierCurveTo(160, 0, 150, 30, 110, 38); cuerpo.bezierCurveTo(20, 60, -100, 40, -150, 0); cuerpo.closePath();
      const cola = P(); cola.moveTo(-145, 0); cola.lineTo(-215, -45); cola.quadraticCurveTo(-190, 0, -215, 45); cola.closePath();
      const aleta = P(); aleta.moveTo(10, 30); aleta.quadraticCurveTo(-20, 110, -70, 120); aleta.quadraticCurveTo(-20, 70, -20, 30); aleta.closePath();
      papel(g, cola, '#26394f'); papel(g, cuerpo, '#33506e'); papel(g, aleta, '#2a4560');
      const vientre = P(); vientre.moveTo(-120, 18); vientre.bezierCurveTo(-40, 50, 60, 48, 120, 28); vientre.bezierCurveTo(60, 30, -40, 34, -120, 18); vientre.closePath(); papel(g, vientre, '#dfe7ee', { sx: 2, sy: 3 });
      for (let k = 0; k < 6; k++) { g.strokeStyle = 'rgba(40,60,80,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-60 + k * 26, 24); g.lineTo(-50 + k * 26, 44); g.stroke(); }
      g.fillStyle = '#101820'; g.beginPath(); g.arc(98, -4, 5, 0, TAU); g.fill(); g.restore(); }
    // salpicadura al salir y al caer
    for (const [u0, x0] of [[.02, W * .5 - 56], [.66, W * .5 + 70]]) { const k = (u - u0) / .22; if (k > 0 && k < 1) { const r = R(Math.floor(u0 * 100)); for (let i = 0; i < 26; i++) { const a = -Math.PI * (.1 + .8 * r()), v = 220 + 260 * r(), x = x0 + Math.cos(a) * v * k * .7, y = mar + Math.sin(a) * v * k + 420 * k * k; papel(g, circ(x, y, (1 - k) * (8 + 10 * r())), '#e9f6ff', { sx: 2, sy: 2, borde: false }); } } }
    papel(g, ondas(mar + 40, 14, .017, -t * 3, H), '#24587f'); papel(g, ondas(mar + 110, 18, .014, t * 3.6 + 2, H), '#1b4467'); papel(g, ondas(mar + 210, 22, .012, -t * 4.2, H), '#13324d');
    fin(g, H); };
  // 2 · LEÓN a la carrera por la sabana (parallax muy rápido)
  PAPEL.leon = (g, t, H) => {
    g.fillStyle = lin(g, 0, H * .65, [['#f7b733', 0], ['#fc8f3a', .7], ['#ffd27a', 1]]); g.fillRect(0, 0, W, H);
    papel(g, circ(W * .3, H * .32, 90), '#fff0b8');
    const capas = [[H * .55, 40, '#d98b3a', 60], [H * .64, 30, '#c27530', 140], [H * .74, 22, '#9c5a26', 300]];
    for (const [y, a, c, v] of capas) { const off = t * v; const p = P(); p.moveTo(-10, H + 10); for (let x = -10; x <= W + 10; x += 10) p.lineTo(x, y - a * (.5 + .5 * Math.sin((x + off) * .011)) * (.6 + .4 * Math.sin((x + off) * .031))); p.lineTo(W + 10, H + 10); p.closePath(); papel(g, p, c); }
    const acacia = x => { const p = P(); p.rect(x - 6, H * .5, 12, 90); p.moveTo(x + 90, H * .5); p.ellipse(x, H * .5, 90, 26, 0, 0, TAU); return p; };
    papel(g, acacia(((300 - t * 140) % (W + 300) + W + 300) % (W + 300) - 150), '#5c3b1e');
    // león: cuerpo, melena, patas que galopan
    const ph = t * 14, x = W * .5, y = H * .68 + 6 * Math.sin(ph * 2);
    g.save(); g.translate(x, y);
    const pata = (bx, f) => { const a = Math.sin(ph + f) * .9; const p = P(); p.moveTo(bx - 9, 0); p.lineTo(bx - 9 + Math.sin(a) * 60, Math.cos(a) * 60); p.lineTo(bx + 11 + Math.sin(a) * 60, Math.cos(a) * 60); p.lineTo(bx + 11, 0); p.closePath(); return p; };
    for (const [bx, f, c] of [[-60, 0, '#b06a22'], [55, 2.2, '#b06a22']]) papel(g, pata(bx, f), c);
    const cuerpo = P(); cuerpo.ellipse(0, -10, 95, 38, -.05, 0, TAU); papel(g, cuerpo, '#d9902f');
    const colaP = P(); colaP.moveTo(-90, -20); colaP.quadraticCurveTo(-150, -60 + 20 * Math.sin(ph), -170, -20); colaP.lineTo(-165, -14); colaP.quadraticCurveTo(-145, -50, -88, -10); papel(g, colaP, '#c47d26');
    for (const [bx, f] of [[-45, 3.1], [70, 5.3]]) papel(g, pata(bx, f), '#e09a3b');
    const melena = P(); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; melena.moveTo(95 + Math.cos(a) * 62, -40 + Math.sin(a) * 62); melena.arc(95 + Math.cos(a) * 46, -40 + Math.sin(a) * 46, 22, 0, TAU); } papel(g, melena, '#8a4a1a');
    const cara = P(); cara.ellipse(110, -36, 38, 34, 0, 0, TAU); papel(g, cara, '#e3a043'); const hoc = P(); hoc.ellipse(140, -24, 18, 14, 0, 0, TAU); papel(g, hoc, '#f2c27a', { sx: 2, sy: 2 });
    g.fillStyle = '#2a1a0e'; g.beginPath(); g.arc(122, -46, 4.5, 0, TAU); g.fill(); g.beginPath(); g.arc(154, -28, 5, 0, TAU); g.fill(); g.restore();
    const r = R(3); for (let i = 0; i < 18; i++) { const px = ((r() * W - t * 520) % W + W) % W, py = H * (.78 + .2 * r()); papel(g, circ(px, py, 3 + 5 * r()), '#c9884a', { sx: 1, sy: 2, borde: false }); }
    papel(g, ondas(H * .88, 8, .03, t * 6, H), '#6e3f1a'); fin(g, H); };
  // 3 · VOLCÁN en erupción (lava, bombas y humo que crece)
  PAPEL.volcan = (g, t, H) => {
    g.fillStyle = lin(g, 0, H, [['#1c0d2a', 0], ['#5c1530', .5], ['#c2361f', .85]]); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) { const k = ((t * .9 + i / 9) % 1), s = 30 + 120 * k; papel(g, nube(W * .5 + Math.sin(i * 2.3) * 60 * k, H * .42 - k * H * .38, s), `rgba(${70 + 40 * (1 - k)},${50 + 30 * (1 - k)},${60},${.95 - .5 * k})`, { borde: false }); }
    const v = P(); v.moveTo(-20, H + 10); v.lineTo(W * .38, H * .46); v.lineTo(W * .62, H * .46); v.lineTo(W + 20, H + 10); v.closePath(); papel(g, v, '#3a2230');
    const lava = P(); lava.moveTo(W * .42, H * .46); for (let k = 0; k <= 12; k++) { const y = H * .46 + k * H * .045; lava.lineTo(W * (.44 - k * .012) + 18 * Math.sin(k * 1.7 + t * 3), y); } for (let k = 12; k >= 0; k--) { const y = H * .46 + k * H * .045; lava.lineTo(W * (.5 + k * .006) + 14 * Math.sin(k * 1.3 + t * 3 + 1), y); } lava.closePath(); papel(g, lava, '#ff7a1a');
    const r = R(9); for (let i = 0; i < 30; i++) { const ph = (t * (1.4 + r()) + r()) % 1, a = -Math.PI / 2 + (r() - .5) * 1.4, sp = 500 + 400 * r(), x = W * .5 + Math.cos(a) * sp * ph, y = H * .45 + Math.sin(a) * sp * ph + 900 * ph * ph; papel(g, circ(x, y, 4 + 7 * r()), r() < .5 ? '#ffb02e' : '#ff5a1f', { sx: 2, sy: 3, borde: false }); }
    papel(g, montes(H * .86, 90, 6, 4, H), '#22121c'); fin(g, H); };
  // 4 · COHETE despegando (columna de humo y estrellas)
  PAPEL.cohete = (g, t, H) => {
    g.fillStyle = lin(g, 0, H, [['#0a1030', 0], ['#23306b', .6], ['#5e5fa8', 1]]); g.fillRect(0, 0, W, H);
    const r = R(5); for (let i = 0; i < 60; i++) { const y = ((r() * H + t * 300) % H); papel(g, circ(r() * W, y, 1 + 2 * r()), '#fff6d8', { sx: 1, sy: 1, borde: false }); }
    const subida = ((t % 2.4) / 2.4), cy = H * .72 - subida * H * .55;
    for (let i = 0; i < 14; i++) { const k = i / 14, y = cy + 120 + k * (H - cy), s = 30 + 70 * k + 10 * Math.sin(t * 9 + i); papel(g, nube(W * .5 + Math.sin(i * 1.9 + t * 4) * 30 * k, y, s * .6), k < .15 ? '#ffd36b' : '#e8e4f0'); }
    g.save(); g.translate(W * .5, cy); g.rotate(.04 * Math.sin(t * 20));
    const llama = P(); llama.moveTo(-22, 80); llama.quadraticCurveTo(0, 170 + 30 * Math.sin(t * 40), 22, 80); llama.closePath(); papel(g, llama, '#ffb52e', { sx: 2, sy: 2 });
    const c = P(); c.moveTo(0, -120); c.quadraticCurveTo(40, -70, 34, 80); c.lineTo(-34, 80); c.quadraticCurveTo(-40, -70, 0, -120); c.closePath(); papel(g, c, '#f2f2f2');
    const al = P(); al.moveTo(-34, 30); al.lineTo(-70, 95); al.lineTo(-30, 80); al.closePath(); al.moveTo(34, 30); al.lineTo(70, 95); al.lineTo(30, 80); al.closePath(); papel(g, al, '#e2453c');
    papel(g, circ(0, -30, 16), '#7cc6ff', { sx: 2, sy: 2 }); g.restore();
    papel(g, ondas(H * .93, 10, .02, 0, H), '#1a1d3a'); fin(g, H); };
  // 5 · CASCADA (franjas de agua que caen, espuma y arcoíris)
  PAPEL.cascada = (g, t, H) => {
    g.fillStyle = lin(g, 0, H, [['#7fd3f0', 0], ['#c8f0d8', .7]]); g.fillRect(0, 0, W, H);
    papel(g, montes(H * .45, 160, 5, 7, H, .7), '#4f8a5a'); papel(g, montes(H * .55, 120, 7, 8, H), '#3a6e47');
    const roca = P(); roca.moveTo(-10, H); roca.lineTo(-10, H * .25); roca.lineTo(W * .32, H * .22); roca.lineTo(W * .36, H); roca.closePath(); papel(g, roca, '#5b4a3e');
    const roca2 = P(); roca2.moveTo(W + 10, H); roca2.lineTo(W + 10, H * .24); roca2.lineTo(W * .66, H * .21); roca2.lineTo(W * .62, H); roca2.closePath(); papel(g, roca2, '#4c3d33');
    const ag = P(); ag.rect(W * .34, H * .21, W * .3, H * .62); papel(g, ag, '#5cc2ef', { sx: 3, sy: 0 });
    for (let i = 0; i < 16; i++) { const x = W * .35 + i / 16 * W * .28, y0 = ((t * 900 + i * 137) % (H * .7)) + H * .18; g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(x, y0, 5, 60 + 30 * Math.sin(i)); }
    for (let i = 0; i < 12; i++) { const k = (t * 1.8 + i / 12) % 1; papel(g, nube(W * .49 + Math.sin(i * 2) * 120 * k, H * .83 - k * 90, 26 + 40 * k), `rgba(255,255,255,${.9 - .6 * k})`, { borde: false }); }
    g.save(); g.globalAlpha = .45; ['#ff4d4d', '#ffb84d', '#fff04d', '#5cff7a', '#4db8ff', '#9d6bff'].forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 9; g.beginPath(); g.arc(W * .5, H * .95, 250 - i * 9, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }); g.restore();
    papel(g, ondas(H * .9, 12, .03, t * 5, H), '#2f8fc0'); fin(g, H); };
  // 6 · CIUDAD en time-lapse (el cielo pasa del día a la noche, estelas de coches)
  PAPEL.ciudad = (g, t, H) => {
    const k = .5 + .5 * Math.sin(t * 2.2), cA = [[110, 180, 240], [40, 30, 90]], cB = [[255, 200, 140], [255, 110, 90]];
    const mixc = (a, b, s) => `rgb(${a.map((v, i) => v + (b[i] - v) * s | 0).join(',')})`;
    g.fillStyle = lin(g, 0, H * .7, [[mixc(cA[0], cA[1], k), 0], [mixc(cB[0], cB[1], k), 1]]); g.fillRect(0, 0, W, H);
    papel(g, circ(W * (.2 + .6 * ((t * .45) % 1)), H * (.35 - .2 * Math.sin(Math.PI * ((t * .45) % 1))), 34), k > .5 ? '#f4f1ff' : '#fff2b0');
    for (let i = 0; i < 4; i++) papel(g, nube(((i * 170 + t * 260) % (W + 300)) - 150, H * (.12 + .06 * i), 34), k > .5 ? '#6a5c8e' : '#ffffff');
    const r = R(11); const edif = [];
    for (let fila = 0; fila < 2; fila++) for (let x = -20; x < W; ) { const w = 50 + 60 * r(), h = H * (.2 + .32 * r()) * (fila ? .8 : 1.1); edif.push([fila, x, w, h]); x += w + 6; }
    for (const [fila, x, w, h] of edif) { const y = H * (fila ? .78 : .72) - h; const p = P(); p.rect(x, y, w, h + 400); papel(g, p, fila ? '#2c2f4a' : '#3d4266');
      for (let wy = y + 12; wy < H * .78; wy += 22) for (let wx = x + 8; wx < x + w - 10; wx += 16) { const on = (Math.sin(wx * 3.1 + wy * 7.7 + Math.floor(t * 6) * 1.3) > .2) && k > .35; g.fillStyle = on ? '#ffd27a' : 'rgba(20,24,40,.6)'; g.fillRect(wx, wy, 8, 11); } }
    const via = P(); via.rect(0, H * .8, W, H * .2); papel(g, via, '#1d1f2e');
    for (let i = 0; i < 14; i++) { const y = H * (.83 + .012 * (i % 6)), x = ((i * 97 + t * 900 * (i % 2 ? 1 : -1)) % (W + 400) + W + 400) % (W + 400) - 200; g.fillStyle = i % 2 ? 'rgba(255,80,60,.85)' : 'rgba(255,245,200,.9)'; g.fillRect(x, y, 180, 4); }
    fin(g, H); };
  // 7 · GATO que salta a por una mariposa
  PAPEL.gato = (g, t, H) => {
    g.fillStyle = lin(g, 0, H, [['#bfe6ff', 0], ['#fbe7c6', .75]]); g.fillRect(0, 0, W, H);
    const suelo = P(); suelo.rect(0, H * .72, W, H); papel(g, suelo, '#8bc56a');
    const ventana = P(); ventana.rect(W * .12, H * .12, W * .5, H * .3); papel(g, ventana, '#e8f7ff'); g.fillStyle = '#c69c6d'; g.fillRect(W * .36, H * .12, 8, H * .3); g.fillRect(W * .12, H * .26, W * .5, 8);
    const ciclo = 1.6, u = ((t % ciclo) + ciclo) % ciclo / ciclo, salto = Math.sin(Math.PI * Math.min(1, u / .6)) * (u < .6 ? 1 : 0);
    const x = W * .45 + 60 * Math.sin(t * 1.1), y = H * .7 - salto * 260;
    const mx = x + 90 + 40 * Math.sin(t * 7), my = H * .42 - salto * 30 + 30 * Math.sin(t * 9);
    const al = 26 * Math.abs(Math.sin(t * 30)); const ma = P(); ma.ellipse(mx - al * .5, my, al, 22, -.4, 0, TAU); ma.ellipse(mx + al * .5, my, al, 22, .4, 0, TAU); papel(g, ma, '#ff7ab6', { sx: 2, sy: 3 });
    g.save(); g.translate(x, y); g.rotate(-.5 * salto);
    const cola = P(); cola.moveTo(-70, -30); cola.quadraticCurveTo(-140, -90 - 30 * Math.sin(t * 6), -110, -150); cola.lineTo(-96, -146); cola.quadraticCurveTo(-120, -90, -60, -20); papel(g, cola, '#f08a2c');
    const cu = P(); cu.ellipse(0, -40, 78, 40, -.1 - .4 * salto, 0, TAU); papel(g, cu, '#f39b3d');
    const pat = P(); for (const [px, a] of [[-50, .8], [-30, .4], [40, -.6], [60, -1]]) { const aa = a * salto; pat.moveTo(px - 8, -20); pat.lineTo(px - 8 + Math.sin(aa) * 50, -20 + Math.cos(aa) * 50); pat.lineTo(px + 8 + Math.sin(aa) * 50, -20 + Math.cos(aa) * 50); pat.lineTo(px + 8, -20); pat.closePath(); } papel(g, pat, '#e2862b');
    const cab = P(); cab.arc(78, -80 - 20 * salto, 40, 0, TAU); cab.moveTo(50, -104 - 20 * salto); cab.lineTo(58, -150 - 20 * salto); cab.lineTo(80, -116 - 20 * salto); cab.moveTo(88, -116 - 20 * salto); cab.lineTo(110, -146 - 20 * salto); cab.lineTo(112, -100 - 20 * salto); papel(g, cab, '#f6a447');
    g.fillStyle = '#1b2a14'; for (const ex of [68, 96]) { g.beginPath(); g.ellipse(ex, -86 - 20 * salto, 6, 9, 0, 0, TAU); g.fill(); } g.fillStyle = '#e4566c'; g.beginPath(); g.arc(84, -70 - 20 * salto, 5, 0, TAU); g.fill();
    g.strokeStyle = '#7a4512'; g.lineWidth = 3; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(60, -68 - 20 * salto); g.lineTo(30, -70 - 20 * salto + s * 10); g.stroke(); g.beginPath(); g.moveTo(108, -68 - 20 * salto); g.lineTo(138, -70 - 20 * salto + s * 10); g.stroke(); } g.restore();
    papel(g, ondas(H * .86, 10, .04, t * 3, H), '#6aa84f'); fin(g, H); };
  // 8 · SURF en el tubo de la ola
  PAPEL.surf = (g, t, H) => {
    g.fillStyle = lin(g, 0, H * .5, [['#4fc3f7', 0], ['#b3ecff', 1]]); g.fillRect(0, 0, W, H);
    const ola = P(); ola.moveTo(-10, H); ola.lineTo(-10, H * .45); ola.bezierCurveTo(W * .3, H * .25, W * .75, H * .18 + 20 * Math.sin(t * 3), W * .9, H * .36); ola.bezierCurveTo(W * .8, H * .32, W * .7, H * .4, W * .74, H * .5); ola.lineTo(W + 10, H * .62); ola.lineTo(W + 10, H); ola.closePath(); papel(g, ola, '#1c8fc7');
    const ola2 = P(); ola2.moveTo(-10, H); ola2.lineTo(-10, H * .55); ola2.bezierCurveTo(W * .35, H * .42, W * .6, H * .45, W + 10, H * .66); ola2.lineTo(W + 10, H); ola2.closePath(); papel(g, ola2, '#167bb0');
    const r = R(4); for (let i = 0; i < 24; i++) { const k = (t * 1.5 + r()) % 1; papel(g, circ(W * .86 - k * 200 + r() * 40, H * .36 + k * 60 - Math.sin(k * 3) * 50, (1 - k) * 10 + 3), '#f2fbff', { sx: 1, sy: 2, borde: false }); }
    const sx = W * (.35 + .25 * Math.sin(t * 1.4)), sy = H * .5 + 30 * Math.sin(t * 2.8);
    g.save(); g.translate(sx, sy); g.rotate(-.35 + .2 * Math.sin(t * 2.8)); const tabla = P(); tabla.ellipse(0, 40, 75, 11, 0, 0, TAU); papel(g, tabla, '#ffcf3f');
    const pr = P(); pr.moveTo(-14, 34); pr.lineTo(-8, -20); pr.lineTo(12, -20); pr.lineTo(18, 34); pr.closePath(); pr.moveTo(-6, -20); pr.lineTo(-40, -6); pr.lineTo(-38, -14); pr.lineTo(-4, -34); pr.moveTo(10, -26); pr.lineTo(44, -44); pr.lineTo(46, -36); pr.lineTo(12, -14); papel(g, pr, '#2c2c3a'); papel(g, circ(2, -46, 14), '#f0b27a'); g.restore();
    papel(g, ondas(H * .78, 16, .02, t * 4, H), '#0f5f8f'); fin(g, H); };
  // 9 · AURORA boreal sobre montañas
  PAPEL.aurora = (g, t, H) => {
    g.fillStyle = lin(g, 0, H, [['#040822', 0], ['#0c1d3e', .7], ['#1d3354', 1]]); g.fillRect(0, 0, W, H);
    const r = R(8); for (let i = 0; i < 70; i++) papel(g, circ(r() * W, r() * H * .6, .8 + 1.6 * r()), '#ffffff', { sx: 0, sy: 0, borde: false });
    for (let b = 0; b < 3; b++) { const p = P(); p.moveTo(-10, H * .1); for (let x = -10; x <= W + 10; x += 10) p.lineTo(x, H * (.22 + b * .06) + 60 * Math.sin(x * .01 + t * 3 + b) + 30 * Math.sin(x * .023 - t * 4)); for (let x = W + 10; x >= -10; x -= 10) p.lineTo(x, H * (.36 + b * .06) + 70 * Math.sin(x * .012 + t * 2.4 + b * 2)); p.closePath();
      g.save(); g.globalAlpha = .55; g.fillStyle = lin(g, H * .05, H * .55, [['rgba(120,255,190,0)', 0], [['#5dffb0', '#3fd6ff', '#b46bff'][b], .5], ['rgba(120,255,190,0)', 1]]); g.fill(p); g.restore(); }
    papel(g, montes(H * .7, 220, 5, 21, H, .6), '#22304a'); papel(g, montes(H * .8, 140, 8, 22, H), '#152036');
    const lago = P(); lago.rect(0, H * .86, W, H); papel(g, lago, '#0d1830'); fin(g, H); };
  // 10 · TREN cruzando un puente a toda velocidad
  PAPEL.tren = (g, t, H) => {
    g.fillStyle = lin(g, 0, H, [['#ffd6a0', 0], ['#ff9f80', .6], ['#7a5f9e', 1]]); g.fillRect(0, 0, W, H);
    papel(g, montes(H * .5, 150, 4, 31, H, .6), '#a07ab0'); papel(g, montes(H * .62, 100, 6, 32, H), '#7d5a92');
    const pu = P(); pu.rect(0, H * .58, W, 16); for (let x = 20; x < W; x += 110) { pu.rect(x, H * .58, 14, H); pu.moveTo(x, H * .7); pu.arc(x + 55, H * .7, 55, Math.PI, 0); } papel(g, pu, '#4b3a52');
    const off = ((t * 1400) % 1600) - 900;
    for (let v = 0; v < 6; v++) { const x = off + v * 170; const p = P(); p.roundRect(x, H * .5, 160, 64, 10); papel(g, p, v === 0 ? '#d63b3b' : '#f2efe6');
      g.fillStyle = '#3a4a6a'; for (let k = 0; k < 4; k++) g.fillRect(x + 14 + k * 36, H * .515, 26, 20); g.fillStyle = '#222'; for (const wx of [30, 130]) { g.beginPath(); g.arc(x + wx, H * .5 + 66, 10, 0, TAU); g.fill(); } }
    for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(((i * 77 - t * 2000) % W + W) % W, H * (.45 + .02 * (i % 5)), 60, 2); }
    papel(g, ondas(H * .85, 10, .02, t * 2, H), '#3a2c55'); fin(g, H); };
  // 11 · FUEGOS ARTIFICIALES sobre la ciudad
  PAPEL.fuegos = (g, t, H) => {
    g.fillStyle = lin(g, 0, H, [['#050414', 0], ['#1d1640', 1]]); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 5; i++) { const per = .9 + i * .17, u = ((t + i * .37) % per) / per, cx = W * (.15 + .18 * i), cy = H * (.18 + .1 * (i % 3)), col = ['#ff5c7a', '#ffd34d', '#5cf2ff', '#b48bff', '#7dff7a'][i];
      if (u < .25) { papel(g, circ(cx, H * .8 - (H * .8 - cy) * u / .25, 4), '#fff3c4', { sx: 1, sy: 1, borde: false }); continue; }
      const k = (u - .25) / .75; for (let j = 0; j < 22; j++) { const a = j / 22 * TAU, rr = 170 * Math.sqrt(k); papel(g, circ(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr + 60 * k * k, 5 * (1 - k) + 1), col, { sx: 1, sy: 2, borde: false }); } }
    const r = R(2); const sk = P(); sk.moveTo(-10, H); for (let x = -10; x < W + 20; x += 40) { const h = H * (.1 + .14 * r()); sk.lineTo(x, H * .86 - h); sk.lineTo(x + 40, H * .86 - h); } sk.lineTo(W + 20, H); sk.closePath(); papel(g, sk, '#0e0c22');
    papel(g, ondas(H * .9, 6, .03, t * 3, H), '#141030'); fin(g, H); };
  // 12 · COLIBRÍ libando (alas a toda velocidad)
  PAPEL.colibri = (g, t, H) => {
    g.fillStyle = lin(g, 0, H, [['#d9f7c9', 0], ['#7cc98a', 1]]); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 6; i++) { const h = P(); h.ellipse(W * (i / 5), H * (.3 + .1 * (i % 3)), 90, 30, .8 * (i % 2 ? 1 : -1), 0, TAU); papel(g, h, '#4f9e5c'); }
    const tallo = P(); tallo.rect(W * .7, H * .5, 10, H); papel(g, tallo, '#3b7a40');
    const flor = P(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .3 * Math.sin(t * 2); flor.moveTo(W * .7 + 5, H * .5); flor.ellipse(W * .7 + 5 + Math.cos(a) * 40, H * .5 + Math.sin(a) * 40, 38, 18, a, 0, TAU); } papel(g, flor, '#ff4f8b'); papel(g, circ(W * .7 + 5, H * .5, 16), '#ffd84d');
    const bx = W * .42 + 14 * Math.sin(t * 6), by = H * .46 + 10 * Math.sin(t * 9); g.save(); g.translate(bx, by);
    const ala = Math.sin(t * 80); const al = P(); al.moveTo(0, -10); al.quadraticCurveTo(-30, -70 * ala - 10, -70, -60 * ala); al.quadraticCurveTo(-30, -20 * ala, 0, 0); papel(g, al, 'rgba(180,240,255,.85)', { sx: 2, sy: 2 });
    const cu = P(); cu.ellipse(0, 0, 40, 18, -.3, 0, TAU); papel(g, cu, '#21a37a'); const pe = P(); pe.ellipse(18, 6, 16, 10, -.3, 0, TAU); papel(g, pe, '#e84a6f', { sx: 1, sy: 1 });
    const pico = P(); pico.moveTo(38, -12); pico.lineTo(95, -24); pico.lineTo(38, -4); pico.closePath(); papel(g, pico, '#2b2b2b', { sx: 1, sy: 1 }); g.fillStyle = '#111'; g.beginPath(); g.arc(30, -10, 3.5, 0, TAU); g.fill();
    const cola = P(); cola.moveTo(-38, 6); cola.lineTo(-80, 26); cola.lineTo(-74, 10); cola.closePath(); papel(g, cola, '#1a7f60'); g.restore(); fin(g, H); };
  // 13 · TORMENTA con rayos
  PAPEL.tormenta = (g, t, H) => {
    const rayo = (t * 2.3) % 1 < .12; g.fillStyle = lin(g, 0, H, rayo ? [['#c9d4ff', 0], ['#59608a', 1]] : [['#1e2340', 0], ['#3c4166', 1]]); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 7; i++) papel(g, nube(((i * 130 + t * 180 * (1 + i % 3)) % (W + 300)) - 150, H * (.1 + .05 * (i % 4)), 60), rayo ? '#8a90b8' : '#2b2f4d');
    if (rayo) { const r = R(Math.floor(t * 2.3)), p = P(); let x = W * (.3 + .4 * r()), y = H * .2; p.moveTo(x, y); while (y < H * .78) { x += (r() - .5) * 70; y += 40 + 40 * r(); p.lineTo(x, y); p.lineTo(x + 10, y); } g.strokeStyle = '#fffbe0'; g.lineWidth = 7; g.stroke(p); }
    g.strokeStyle = 'rgba(200,210,255,.5)'; g.lineWidth = 2; const r2 = R(6); for (let i = 0; i < 70; i++) { const x = (r2() * W + t * 120) % W, y = (r2() * H + t * 1400) % H; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 26); g.stroke(); }
    papel(g, montes(H * .82, 120, 7, 41, H), '#15182c'); fin(g, H); };
})();
if (typeof module !== 'undefined') module.exports = PAPEL;
