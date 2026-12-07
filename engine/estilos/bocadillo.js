/* BOCADILLOS DE PENSAMIENTO DE PAPEL (2.5D, canvas 2D) anclados a una cabeza 3D.
     VE.bocadillo(esc, ancla, t, o)
       ancla: {x, y} en pantalla (unidades de diseño), p. ej. V.proyectar(esc, cam, puntoSobreLaCabeza)
       t:     segundos desde que entra el bocadillo
       o:     { w, h (tamaño de la nube), dx, dy (desplazamiento de la nube respecto al ancla), escena: 'cielo'|..., tt (tiempo de la escena),
                fin (segundo en que hace «pop»; null = no sale), semilla, inclinar }
   Entra hinchándose (0,35 s con rebote), respira mientras está, y al llegar a 'fin' hace «pop»: se rompe en trozos de papel.
   Dentro: una mini-escena de 5–8 capas de papel con ondulación, sombra desplazada y paralaje (VE.bocadillo.escenas[nombre]).
   Coste: la nube y el grano se hornean una vez por tamaño; la escena se dibuja en un lienzo aparte (sin filtros ni sombras difusas). */
(function (VE) {
  const PI = Math.PI, TAU = 2 * PI, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const R = (s) => { let x = s >>> 0; return () => { x = (x + 0x6D2B79F5) >>> 0; let t = x; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };
  const CACHE = new Map();
  // contorno de nube: lóbulos alrededor de una elipse (determinista por semilla)
  function nube(w, h, sem) { const r = R(sem), n = 9, p = new Path2D(), lob = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * 0.2, rx = w * 0.42, ry = h * 0.38; lob.push([Math.cos(a) * rx, Math.sin(a) * ry, (0.24 + r() * 0.1) * Math.min(w, h) * 1.05]); }
    p.ellipse(0, 0, w * 0.42, h * 0.38, 0, 0, TAU); for (const [x, y, rr] of lob) { p.moveTo(x + rr, y); p.arc(x, y, rr, 0, TAU); } return p; }
  function grano(w, h) { const k = 'g' + (w | 0) + 'x' + (h | 0); if (CACHE.has(k)) return CACHE.get(k); const c = lienzo(w, h), g = c.getContext('2d'), d = g.createImageData(c.width, c.height), r = R(7);
    for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (r() - 0.5) * 60; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0);
    g.strokeStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 260; i++) { const x = r() * c.width, y = r() * c.height, a = r() * TAU; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); g.stroke(); }
    CACHE.set(k, c); return c; }
  // capa de papel: sombra desplazada en 3 pasos (sin desenfoque), relleno y filo claro
  const papel = (g, p, col, k = 1, filo = true) => { for (let i = 3; i >= 1; i--) { g.save(); g.translate(2.2 * i * k, 3 * i * k); g.fillStyle = 'rgba(10,8,20,.12)'; g.fill(p); g.restore(); }
    g.fillStyle = col; g.fill(p); if (filo) { g.save(); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.4 * k; g.stroke(p); g.restore(); } };
  const P = () => new Path2D(), circ = (x, y, r) => { const p = P(); p.arc(x, y, r, 0, TAU); return p; };
  const ondas = (w, y, amp, f, fase, h) => { const p = P(); p.moveTo(-10, h + 10); for (let x = -10; x <= w + 10; x += 6) p.lineTo(x, y + amp * Math.sin(x * f + fase) + amp * 0.4 * Math.sin(x * f * 2.3 + fase * 1.6)); p.lineTo(w + 10, h + 10); p.closePath(); return p; };
  const silueta = (g, x, y, s, col, paso = 0, pelo = false) => { const p = P(); p.arc(x, y - 46 * s, 9 * s, 0, TAU); p.moveTo(x - 9 * s, y - 34 * s); p.lineTo(x + 9 * s, y - 34 * s); p.lineTo(x + 11 * s, y - 10 * s); p.lineTo(x - 11 * s, y - 10 * s); p.closePath();
    const a = Math.sin(paso) * 0.35; for (const s2 of [-1, 1]) { p.moveTo(x + s2 * 3 * s, y - 10 * s); p.lineTo(x + s2 * 3 * s + Math.sin(a * s2) * 14 * s, y); p.lineTo(x + s2 * 3 * s + Math.sin(a * s2) * 14 * s + 4 * s, y); p.lineTo(x + s2 * 6 * s, y - 10 * s); }
    if (pelo) { p.moveTo(x - 9 * s, y - 48 * s); p.quadraticCurveTo(x - 16 * s, y - 30 * s, x - 10 * s, y - 26 * s); p.lineTo(x - 6 * s, y - 44 * s); } papel(g, p, col, s * 0.6); };

  /* Mini-escenas (w, h en píxeles del lienzo de la escena; t en segundos). Cada una con 5–8 capas y algo que se mueve. */
  const ESC = {
    cielo(g, w, h, t) { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7fc8f2'); gr.addColorStop(1, '#d8f1ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      papel(g, circ(w * 0.78, h * 0.28, h * 0.13), '#fff2b8');
      for (const [x0, y, s, v, c] of [[0.1, 0.25, 0.16, 18, '#ffffff'], [0.55, 0.42, 0.12, 26, '#f2f8ff'], [0.25, 0.6, 0.2, 12, '#ffffff'], [0.8, 0.7, 0.1, 30, '#eaf4ff']]) {
        const x = ((x0 * w + t * v) % (w * 1.3)) - w * 0.15, p = P(); for (const [a, b, r] of [[-1.1, .1, .5], [-.4, -.2, .75], [.45, -.25, .85], [1.15, .1, .55]]) { p.moveTo(x + a * s * w + r * s * w, y * h + b * s * w); p.arc(x + a * s * w, y * h + b * s * w, r * s * w, 0, TAU); } p.rect(x - 1.1 * s * w, y * h, 2.25 * s * w, 0.55 * s * w); papel(g, p, c); }
      papel(g, ondas(w, h * 0.86, 6, 0.03, t * 0.8, h), '#8fcf7a'); papel(g, ondas(w, h * 0.93, 5, 0.04, -t, h), '#6fb85f'); },
    tormenta(g, w, h, t) { const fl = (t * 2.1) % 1 < 0.1; const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, fl ? '#b7c0ff' : '#2a2f55'); gr.addColorStop(1, fl ? '#6a6f9c' : '#4b4f73'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 6; i++) { const x = ((i * 120 + t * 60 * (1 + i % 3)) % (w + 240)) - 120, y = h * (0.15 + 0.08 * (i % 3)), s = 0.12, p = P(); for (const [a, b, r] of [[-1.1, .1, .5], [-.4, -.2, .75], [.45, -.25, .85], [1.15, .1, .55]]) { p.moveTo(x + a * s * w + r * s * w, y + b * s * w); p.arc(x + a * s * w, y + b * s * w, r * s * w, 0, TAU); } papel(g, p, fl ? '#9aa0c8' : '#3b4066'); }
      if (fl) { const r = R(Math.floor(t * 2.1)), p = P(); let x = w * (0.3 + 0.4 * r()), y = h * 0.25; p.moveTo(x, y); while (y < h * 0.85) { x += (r() - .5) * 50; y += 22 + r() * 20; p.lineTo(x, y); p.lineTo(x + 8, y); } p.lineTo(x - 6, y); p.closePath(); papel(g, p, '#fff6b0'); }
      g.strokeStyle = 'rgba(200,210,255,.5)'; g.lineWidth = 2; const r2 = R(4); for (let i = 0; i < 60; i++) { const x = (r2() * w + t * 80) % w, y = (r2() * h + t * 500) % h; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke(); }
      papel(g, ondas(w, h * 0.88, 8, 0.03, t, h), '#23263d'); },
    farola(g, w, h, t) { g.fillStyle = '#141a33'; g.fillRect(0, 0, w, h); const lx = w * 0.62;
      const cono = P(); cono.moveTo(lx - 18, h * 0.24); cono.lineTo(lx + 18, h * 0.24); cono.lineTo(lx + 120, h * 0.9); cono.lineTo(lx - 120, h * 0.9); cono.closePath(); g.fillStyle = 'rgba(255,214,140,.35)'; g.fill(cono);
      const poste = P(); poste.rect(lx - 4, h * 0.22, 8, h * 0.7); poste.rect(lx - 26, h * 0.2, 30, 10); papel(g, poste, '#2c3150');
      papel(g, ondas(w, h * 0.9, 3, 0.02, 0, h), '#20243e');
      const sep = 26 - 6 * Math.sin(t * 1.5); silueta(g, lx - sep, h * 0.9, 1.25, '#0a0c18', t * 2, true); silueta(g, lx + sep, h * 0.9, 1.35, '#0a0c18', t * 2 + 1);
      for (let i = 0; i < 18; i++) { const r = R(i), x = r() * w, y = (r() * h + t * 30) % h; g.fillStyle = 'rgba(255,230,180,.35)'; g.fillRect(x, y, 2, 2); } },
    notificacion(g, w, h, t) { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a1f4a'); gr.addColorStop(1, '#1a1030'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const p = P(); p.roundRect(w * 0.28, h * 0.06, w * 0.44, h * 1.1, 26); papel(g, p, '#0e0e14'); const pan = P(); pan.roundRect(w * 0.3, h * 0.1, w * 0.4, h * 1.0, 18); papel(g, pan, '#23324f', 1, false);
      const ent = cl((t % 1.6) / 0.35), y = h * 0.2 - (1 - ent) * 40; const not = P(); not.roundRect(w * 0.32, y, w * 0.36, h * 0.2, 14); papel(g, not, '#f4f2ee');
      const lat = 1 + 0.15 * Math.sin(t * 12); const cor = P(), cx = w * 0.38, cy = y + h * 0.1, s = 9 * lat; cor.moveTo(cx, cy + s); cor.bezierCurveTo(cx - s * 2, cy - s * .2, cx - s, cy - s * 1.6, cx, cy - s * .5); cor.bezierCurveTo(cx + s, cy - s * 1.6, cx + s * 2, cy - s * .2, cx, cy + s); papel(g, cor, '#e8344e', .6);
      g.fillStyle = '#9aa0b0'; g.fillRect(w * 0.43, y + h * 0.06, w * 0.2, 6); g.fillRect(w * 0.43, y + h * 0.12, w * 0.14, 5); },
    mensajes(g, w, h, t) { g.fillStyle = '#16202e'; g.fillRect(0, 0, w, h); const r = R(3);
      for (let i = 0; i < 4; i++) { const yo = h * (0.12 + i * 0.21), der = i % 2, ancho = w * (0.35 + 0.2 * r()), x = der ? w - ancho - w * 0.08 : w * 0.08, borra = cl((t - 0.4 - i * 0.25) / 0.4);
        if (borra >= 1) continue; const p = P(); p.roundRect(x, yo, ancho * (1 - borra), h * 0.15, 14); papel(g, p, der ? '#3c8f5f' : '#e9e6df');
        g.fillStyle = der ? 'rgba(255,255,255,.7)' : 'rgba(40,40,40,.55)'; for (let k = 0; k < 2; k++) g.fillRect(x + 12, yo + 14 + k * 16, (ancho - 30) * (1 - borra) * (k ? 0.6 : 1), 6); }
      const goma = P(); goma.roundRect(w * 0.7, h * 0.55 + 20 * Math.sin(t * 6), 46, 26, 6); papel(g, goma, '#ff8fa3'); },
    hotel(g, w, h, t) { const z = 1 + 0.35 * cl(t / 2.5); g.fillStyle = '#2a1d24'; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h * 0.55); g.scale(z, z); g.translate(-w / 2, -h * 0.55);
      const pasillo = P(); pasillo.moveTo(0, h); pasillo.lineTo(w * 0.35, h * 0.5); pasillo.lineTo(w * 0.65, h * 0.5); pasillo.lineTo(w, h); pasillo.closePath(); papel(g, pasillo, '#5a2c32');
      const marco = P(); marco.rect(w * 0.38, h * 0.12, w * 0.24, h * 0.72); papel(g, marco, '#3a2a1e');
      const ab = 0.15 + 0.05 * Math.sin(t * 2), luz = P(); luz.rect(w * 0.6 - w * 0.22 * ab, h * 0.14, w * 0.22 * ab, h * 0.68); g.fillStyle = '#ffd98a'; g.fill(luz);
      const puerta = P(); puerta.moveTo(w * 0.4, h * 0.14); puerta.lineTo(w * 0.6 - w * 0.22 * ab, h * 0.17); puerta.lineTo(w * 0.6 - w * 0.22 * ab, h * 0.79); puerta.lineTo(w * 0.4, h * 0.82); puerta.closePath(); papel(g, puerta, '#7a4a30');
      papel(g, circ(w * 0.43, h * 0.5, 5), '#d8b06a', .5); const num = P(); num.roundRect(w * 0.46, h * 0.22, 40, 18, 4); papel(g, num, '#d8b06a', .5); g.restore(); },
    bateria(g, w, h, t) { g.fillStyle = '#1a1414'; g.fillRect(0, 0, w, h); const b = P(); b.roundRect(w * 0.22, h * 0.3, w * 0.5, h * 0.4, 14); b.rect(w * 0.72, h * 0.42, 16, h * 0.16); papel(g, b, '#e9e5dc');
      const pal = (Math.sin(t * 8) > 0) ? '#ff3b30' : '#a8201a', n = P(); n.rect(w * 0.25, h * 0.34, w * 0.03, h * 0.32); papel(g, n, pal, .6);
      for (let i = 0; i < 3; i++) { const z = P(); z.moveTo(w * 0.5 + i * 24, h * 0.18 - i * 10); z.lineTo(w * 0.53 + i * 24, h * 0.24 - i * 10); z.lineTo(w * 0.5 + i * 24, h * 0.24 - i * 10); papel(g, z, '#8a8a95', .4); } },
    reloj(g, w, h, t) { g.fillStyle = '#121a2e'; g.fillRect(0, 0, w, h); const cx = w * 0.5, cy = h * 0.52, r = h * 0.36; papel(g, circ(cx, cy, r + 10), '#2b3350'); papel(g, circ(cx, cy, r), '#eef0f4');
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, p = P(); p.rect(cx + Math.sin(a) * r * 0.82 - 3, cy - Math.cos(a) * r * 0.82 - 3, 6, 6); g.fillStyle = '#1d2233'; g.fill(p); }
      const ag = (a, L, wd, c) => { g.save(); g.translate(cx, cy); g.rotate(a); const p = P(); p.roundRect(-wd / 2, -L, wd, L + 8, wd / 2); papel(g, p, c, .5); g.restore(); };
      ag(PI * 0.5 * cl(t / 1.2) * 0 + 0.0, r * 0.5, 9, '#1d2233'); ag(0, r * 0.75, 6, '#1d2233'); ag(t * TAU / 2, r * 0.82, 2, '#d23b3b');
      for (let i = 0; i < 3; i++) { g.fillStyle = `rgba(170,190,255,${0.4 - i * 0.1})`; g.font = `${28 - i * 6}px sans-serif`; g.fillText('z', w * 0.78 + i * 14, h * 0.25 - i * 18 - 10 * Math.sin(t * 2 + i)); } },
    ojeras(g, w, h, t) { g.fillStyle = '#2a2330'; g.fillRect(0, 0, w, h); const cara = P(); cara.ellipse(w * 0.5, h * 0.62, w * 0.3, h * 0.55, 0, 0, TAU); papel(g, cara, '#d9a882');
      const parp = Math.max(0, Math.sin(t * 1.3)) ** 6; for (const s of [-1, 1]) { const x = w * 0.5 + s * w * 0.12, y = h * 0.45; const o = P(); o.ellipse(x, y + 14, 26, 12, 0, 0, TAU); papel(g, o, '#8a6a8f', .5);
        const ojo = P(); ojo.ellipse(x, y, 20, 13 * (0.35 - 0.3 * parp), 0, 0, TAU); papel(g, ojo, '#f4f0ea', .4); papel(g, circ(x, y + 2, 6 * (1 - parp)), '#2a1d14', .3);
        const pa = P(); pa.ellipse(x, y - 4, 22, 9, 0, PI, TAU); papel(g, pa, '#c48f6a', .4); } },
    banderas(g, w, h, t) { g.fillStyle = '#2c1416'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { const x = w * (0.12 + i * 0.22), y0 = h * (0.25 + 0.06 * (i % 2)), p = P(); p.rect(x, y0, 5, h * 0.7);
        const b = P(); b.moveTo(x + 5, y0); for (let k = 0; k <= 8; k++) b.lineTo(x + 5 + k * 9, y0 + 6 * Math.sin(t * 6 - k * 0.7 + i)); for (let k = 8; k >= 0; k--) b.lineTo(x + 5 + k * 9, y0 + 44 + 6 * Math.sin(t * 6 - k * 0.7 + i)); b.closePath();
        papel(g, p, '#5b4b40', .5); papel(g, b, '#e63946', .7); } papel(g, ondas(w, h * 0.92, 4, 0.03, 0, h), '#1d0e10'); },
    calendario(g, w, h, t) { g.fillStyle = '#20232f'; g.fillRect(0, 0, w, h); const base = P(); base.roundRect(w * 0.25, h * 0.12, w * 0.5, h * 0.78, 10); papel(g, base, '#f1ede4');
      const pas = t * 2.2, k = Math.floor(pas), f = pas - k; g.fillStyle = '#d64545'; g.fillRect(w * 0.25, h * 0.12, w * 0.5, h * 0.14);
      g.fillStyle = '#2b2b33'; g.font = `bold ${h * 0.32 | 0}px sans-serif`; g.textAlign = 'center'; g.fillText(String(1 + (k * 7) % 28), w * 0.5, h * 0.68);
      const hoja = P(); hoja.moveTo(w * 0.25, h * 0.26); hoja.lineTo(w * 0.75, h * 0.26); hoja.lineTo(w * 0.75, h * (0.26 + 0.64 * (1 - f))); hoja.lineTo(w * 0.25, h * (0.26 + 0.64 * (1 - f) * 0.9)); hoja.closePath(); if (f < 0.95) papel(g, hoja, '#f8f5ee'); },
    multitud(g, w, h, t) { g.fillStyle = '#18203a'; g.fillRect(0, 0, w, h); const r = R(12);
      for (let fila = 0; fila < 3; fila++) for (let i = 0; i < 7; i++) { const x = w * (0.08 + i * 0.14) + fila * 18, y = h * (0.5 + fila * 0.17) + 3 * Math.sin(t * 2 + i), c = ['#e9c46a', '#f4a261', '#2a9d8f', '#e76f51', '#8ecae6'][(i + fila) % 5];
        silueta(g, x, y, 0.8 + 0.1 * fila, c, 0, r() < .4); const dedo = P(); dedo.rect(x - 1.5, y - 40 * (0.8 + 0.1 * fila), 3, 12); papel(g, dedo, '#f0c3a2', .3); } },
  };
  VE.bocadillo = function (esc, ancla, t, o = {}) {
    const x = esc.ctx, k = esc.k, w = (o.w || 420) * k, h = (o.h || 280) * k, sem = o.semilla || 1;
    const entra = cl(t / 0.35), rebote = entra < 1 ? 1 + Math.sin(entra * PI) * 0.12 : 1, sale = o.fin != null ? cl((t - o.fin) / 0.18) : 0;
    if (sale >= 1) return; const esc0 = entra * rebote * (1 + 0.025 * Math.sin(t * 2.3)) * (1 + sale * 0.25), cx = ancla.x + (o.dx || 0) * k, cy = ancla.y + (o.dy == null ? -230 : o.dy) * k;
    // cola: tres círculos que suben de la cabeza a la nube
    for (let i = 0; i < 3; i++) { const u = (i + 1) / 4, px = ancla.x + (cx - ancla.x) * u, py = ancla.y + (cy + h * 0.3 - ancla.y) * u, rr = (7 + 5 * i) * k * cl((t - 0.05 * i) / 0.2) * (1 - sale);
      if (rr <= 0.2) continue; x.save(); x.translate(px, py); for (let s = 3; s >= 1; s--) { x.fillStyle = 'rgba(10,8,20,.14)'; x.beginPath(); x.arc(2 * s * k * 0.5, 3 * s * k * 0.5, rr, 0, TAU); x.fill(); }
      x.fillStyle = '#f7f1e3'; x.beginPath(); x.arc(0, 0, rr, 0, TAU); x.fill(); x.strokeStyle = '#2b2430'; x.lineWidth = 2.2 * k; x.stroke(); x.restore(); }
    if (sale > 0) {   // «pop»: trozos de papel que salen disparados
      const r = R(sem * 13); for (let i = 0; i < 22; i++) { const a = r() * TAU, v = (120 + 220 * r()) * k, px = cx + Math.cos(a) * v * sale, py = cy + Math.sin(a) * v * sale + 160 * k * sale * sale, s = (8 + 14 * r()) * k * (1 - sale * 0.7);
        x.save(); x.translate(px, py); x.rotate(a + sale * 6 * (r() - .5)); x.globalAlpha = 1 - sale; x.fillStyle = r() < .5 ? '#f7f1e3' : '#e7dcc4'; x.fillRect(-s / 2, -s / 3, s, s * 0.66); x.restore(); }
      if (sale > 0.25) return; }
    const clave = `n${w | 0}x${h | 0}x${sem}`; let N = CACHE.get(clave); if (!N) { N = nube(w, h, sem); CACHE.set(clave, N); }
    // escena dentro de la nube (lienzo aparte, recortado por la nube)
    const L = CACHE.get('lz' + clave) || (CACHE.set('lz' + clave, lienzo(w * esc.ss, h * esc.ss)), CACHE.get('lz' + clave)), g = L.getContext('2d');
    g.setTransform(esc.ss, 0, 0, esc.ss, 0, 0); g.clearRect(0, 0, w, h); const E = ESC[o.escena || 'cielo']; if (E) E(g, w, h, o.tt == null ? t : o.tt);
    x.save(); x.translate(cx, cy); x.rotate((o.inclinar || 0) + 0.02 * Math.sin(t * 1.3)); x.scale(esc0, esc0);
    for (let s = 4; s >= 1; s--) { x.save(); x.translate(3 * s * k, 4.5 * s * k); x.fillStyle = 'rgba(8,6,18,.13)'; x.fill(N); x.restore(); }   // sombra suave desplazada (horneada en pasos)
    // borde de papel grueso: se trazan todos los lóbulos y se rellena encima, así solo queda el contorno exterior de la unión
    x.lineJoin = 'round'; x.lineWidth = 26 * k; x.strokeStyle = '#2b2430'; x.stroke(N); x.lineWidth = 20 * k; x.strokeStyle = '#f7f1e3'; x.stroke(N); x.fillStyle = '#f7f1e3'; x.fill(N);
    x.save(); x.clip(N); x.drawImage(L, -w * 0.66, -h * 0.68, w * 1.32, h * 1.36);   // la escena llena toda la nube
    x.globalCompositeOperation = 'overlay'; x.globalAlpha = 0.35; x.drawImage(grano(w, h), -w / 2, -h / 2, w, h); x.restore();
    x.restore();
  };
  VE.bocadillo.escenas = ESC;
})(window.VE = window.VE || {});
/* PIEZAS DE PAPEL COMPLEMENTARIAS (mismo estilo que los bocadillos):
     VE.bocadillo.pantalla(esc, ancla, t, o)   la pantalla de un móvil «se abre» desde ancla en un panel de papel grande
                                               { w, h, dx, dy, escena (de VE.bocadillo.escenas), tt, fin, inclinar }
     VE.bocadillo.sello(esc, x, y, t, o)      sello «SECRETO» de papel que cae y golpea ({ texto, s, rot, color })
     VE.bocadillo.cadena(esc, a, b, t, o)     cadena de eslabones de papel entre dos puntos de pantalla
                                               { tension 0..1 (0 = cuelga, 1 = tensa), rota 0..1 (se suelta y cae), eslabon (px) }
   Escena nueva: 'chat' (chat de amigos con caras de papel y sellos «SECRETO»). */
(function (VE) {
  const PI = Math.PI, TAU = 2 * PI, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ESC = VE.bocadillo.escenas;
  const R = (s) => { let x = s >>> 0; return () => { x = (x + 0x6D2B79F5) >>> 0; let t = x; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const papel = (g, p, col, k = 1) => { for (let i = 3; i >= 1; i--) { g.save(); g.translate(2.2 * i * k, 3 * i * k); g.fillStyle = 'rgba(10,8,20,.13)'; g.fill(p); g.restore(); } g.fillStyle = col; g.fill(p); g.save(); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.4 * k; g.stroke(p); g.restore(); };
  const caraPapel = (g, x, y, r, piel, pelo, sem, t) => { const rr = R(sem), c = new Path2D(); c.arc(x, y, r, 0, TAU); papel(g, c, piel, r / 30);
    const p = new Path2D(); p.arc(x, y - r * 0.15, r * 1.02, PI * 1.05, PI * 1.95); p.lineTo(x + r * 0.7, y - r * 0.35); p.quadraticCurveTo(x, y - r * (0.55 + 0.2 * rr()), x - r * 0.7, y - r * 0.35); p.closePath(); papel(g, p, pelo, r / 40);
    const parp = ((t + sem) % 3) < 0.12 ? 0.2 : 1; g.fillStyle = '#1d1720'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * r * 0.33, y + r * 0.05, r * 0.09, r * 0.12 * parp, 0, 0, TAU); g.fill(); }
    g.strokeStyle = '#7a3a3a'; g.lineWidth = r * 0.08; g.lineCap = 'round'; g.beginPath(); g.arc(x, y + r * 0.3, r * 0.25, 0.2 * PI, 0.8 * PI); g.stroke();
    g.fillStyle = 'rgba(255,120,120,.35)'; for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * r * 0.55, y + r * 0.3, r * 0.14, 0, TAU); g.fill(); } };
  const sello = (g, x, y, s, rot, txt, col, a = 1) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); g.globalAlpha *= a; const p = new Path2D(); p.roundRect(-78, -24, 156, 48, 8);
    papel(g, p, '#f6efe0', 0.6); g.strokeStyle = col; g.lineWidth = 5; g.strokeRect(-70, -17, 140, 34); g.fillStyle = col; g.font = 'bold 26px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 0, 1);
    g.globalAlpha *= 0.25; const rr = R(9); for (let i = 0; i < 30; i++) g.clearRect(-70 + rr() * 140, -17 + rr() * 34, 3 + rr() * 5, 2); g.restore(); };
  ESC.chat = function (g, w, h, t) { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1d2a3c'); gr.addColorStop(1, '#122030'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const cab = new Path2D(); cab.rect(0, 0, w, h * 0.14); papel(g, cab, '#2c4a66');
    for (let i = 0; i < 3; i++) caraPapel(g, w * (0.14 + i * 0.07), h * 0.07, h * 0.042, ['#f1c6a6', '#c98d6a', '#e8b996'][i], ['#3a2418', '#121010', '#a0622e'][i], i + 2, t);
    g.fillStyle = '#e9eef5'; g.fillRect(w * 0.38, h * 0.05, w * 0.3, h * 0.025); g.fillStyle = '#8fb0cc'; g.fillRect(w * 0.38, h * 0.09, w * 0.18, h * 0.018);
    const msj = [[0, 0.62, '#f3a6a0', '#5a2e1c'], [1, 0.5], [0, 0.7, '#c98d6a', '#121010'], [0, 0.55, '#e8b996', '#a0622e'], [1, 0.45]];
    msj.forEach(([der, an, piel, pelo], i) => { const ent = cl((t - 0.25 - i * 0.32) / 0.3); if (ent <= 0) return; const y = h * (0.2 + i * 0.155) + (1 - ent) * 30, ancho = w * an, x = der ? w * 0.94 - ancho : w * 0.2;
      g.save(); g.globalAlpha = ent; if (!der) caraPapel(g, w * 0.1, y + h * 0.055, h * 0.045, piel, pelo, i * 7 + 1, t);
      const b = new Path2D(); b.roundRect(x, y, ancho, h * 0.11, 16); papel(g, b, der ? '#3f8f63' : '#eeeae2', 0.8);
      g.fillStyle = der ? 'rgba(255,255,255,.75)' : 'rgba(40,40,50,.55)'; g.fillRect(x + 16, y + h * 0.03, ancho * 0.8, 7); g.fillRect(x + 16, y + h * 0.066, ancho * 0.5, 7); g.restore(); });
    for (const [k, x, y, r] of [[0, 0.62, 0.3, -0.18], [1, 0.42, 0.62, 0.14], [2, 0.7, 0.86, -0.08]]) { const u = cl((t - 1.0 - k * 0.45) / 0.22); if (u <= 0) continue;
      sello(g, w * x, h * y, (w / 380) * (1 + 1.4 * (1 - u) * (1 - u)), r, 'SECRETO', '#c8282e', Math.min(1, u * 1.5)); } };
  VE.bocadillo.sello = function (esc, x, y, t, o = {}) { const u = cl(t / 0.25), s = (o.s || 1) * esc.k * (1 + 1.2 * (1 - u) * (1 - u)); if (t < 0) return; sello(esc.ctx, x, y, s, o.rot || 0, o.texto || 'SECRETO', o.color || '#c8282e', Math.min(1, u * 1.5)); };
  VE.bocadillo.pantalla = function (esc, ancla, t, o = {}) {
    const x = esc.ctx, k = esc.k, w = (o.w || 520) * k, h = (o.h || 640) * k, u = cl(t / 0.45), e = 1 - Math.pow(1 - u, 3), reb = u < 1 ? 1 + Math.sin(u * PI) * 0.06 : 1;
    const sale = o.fin != null ? cl((t - o.fin) / 0.3) : 0; if (t <= 0 || sale >= 1) return; const f = e * reb * (1 - sale);
    const cx = ancla.x + (o.dx || 0) * k * e, cy = ancla.y + (o.dy == null ? -420 : o.dy) * k * e;
    // haz de luz que sale de la pantalla del móvil hacia el panel
    x.save(); x.globalCompositeOperation = 'lighter'; const gr = x.createLinearGradient(ancla.x, ancla.y, cx, cy); gr.addColorStop(0, 'rgba(140,190,255,.45)'); gr.addColorStop(1, 'rgba(140,190,255,0.05)'); x.fillStyle = gr;
    x.beginPath(); x.moveTo(ancla.x - 14 * k, ancla.y); x.lineTo(cx - w * 0.5 * f, cy + h * 0.5 * f); x.lineTo(cx + w * 0.5 * f, cy + h * 0.5 * f); x.lineTo(ancla.x + 14 * k, ancla.y); x.closePath(); x.globalAlpha = f; x.fill(); x.restore();
    const L = document.createElement('canvas'); L.width = Math.max(1, w * esc.ss | 0); L.height = Math.max(1, h * esc.ss | 0); const g = L.getContext('2d'); g.scale(esc.ss, esc.ss);
    const E = ESC[o.escena || 'chat']; if (E) E(g, w, h, o.tt == null ? t : o.tt);
    x.save(); x.translate(cx, cy); x.rotate((o.inclinar || 0) + 0.015 * Math.sin(t * 1.1)); x.scale(f, f);
    const marco = new Path2D(); marco.roundRect(-w / 2 - 16 * k, -h / 2 - 22 * k, w + 32 * k, h + 44 * k, 40 * k);
    for (let s = 4; s >= 1; s--) { x.save(); x.translate(3 * s * k, 4.5 * s * k); x.fillStyle = 'rgba(8,6,18,.15)'; x.fill(marco); x.restore(); }
    x.fillStyle = '#16151c'; x.fill(marco); x.lineWidth = 5 * k; x.strokeStyle = '#f2ecdf'; x.stroke(marco);
    const pan = new Path2D(); pan.roundRect(-w / 2, -h / 2, w, h, 26 * k); x.save(); x.clip(pan); x.drawImage(L, -w / 2, -h / 2, w, h); x.restore();
    x.fillStyle = '#16151c'; x.beginPath(); x.roundRect(-34 * k, -h / 2 - 2 * k, 68 * k, 14 * k, 7 * k); x.fill(); x.restore();
    if (sale > 0) { const r = R(5); for (let i = 0; i < 18; i++) { const a = r() * TAU, v = (100 + 200 * r()) * k; x.save(); x.globalAlpha = 1 - sale; x.translate(cx + Math.cos(a) * v * sale, cy + Math.sin(a) * v * sale); x.rotate(a * 3 * sale); x.fillStyle = '#f2ecdf'; x.fillRect(-8 * k, -5 * k, 16 * k, 10 * k); x.restore(); } }
  };
  VE.bocadillo.cadena = function (esc, a, b, t, o = {}) {
    const x = esc.ctx, k = esc.k, ten = cl(o.tension == null ? 0.5 : o.tension), rota = cl(o.rota || 0), el = (o.eslabon || 30) * k, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    const sag = (1 - ten) * d * 0.32 + 4 * k * Math.sin(t * 2.2) * (1 - ten), vib = ten > 0.9 ? (ten - 0.9) * 40 * k * Math.sin(t * 60) : 0;
    const n = Math.max(4, Math.round(d * (1 + (1 - ten) * 0.25) / (el * 0.72))), r = R(3);
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, nx = -dy / d, ny = dx / d; let px = a.x + dx * u, py = a.y + dy * u + sag * 4 * u * (1 - u) + vib * Math.sin(u * PI);
      const u2 = u + 0.01, ang0 = Math.atan2((a.y + dy * u2 + sag * 4 * u2 * (1 - u2)) - (a.y + dy * u + sag * 4 * u * (1 - u)), dx * 0.01); let ang = ang0; void nx; void ny;
      if (rota > 0) { const s = rota * 1.4, v0 = (r() - 0.5) * 300 * k; px += v0 * s * (u - 0.5) * 2; py += 900 * k * s * s * (0.6 + 0.8 * r()); ang += (r() - 0.5) * 10 * s; }
      x.save(); x.translate(px, py); x.rotate(ang); x.globalAlpha = 1 - cl((rota - 0.6) / 0.4);
      const lado = i % 2 === 1, lw = el * 0.62, lh = lado ? el * 0.12 : el * 0.34;
      for (let s = 2; s >= 1; s--) { x.fillStyle = 'rgba(8,6,18,.22)'; x.beginPath(); x.roundRect(-lw / 2 + 2 * s * k, -lh / 2 - (lado ? 0 : 0) + 3 * s * k, lw, lh, lh / 2); x.fill(); }
      x.fillStyle = lado ? '#8f96a6' : '#c3c9d4'; x.strokeStyle = '#2b2430'; x.lineWidth = 2.4 * k; x.beginPath(); x.roundRect(-lw / 2, -lh / 2, lw, lh, lh / 2); x.fill(); x.stroke();
      if (!lado) { x.fillStyle = '#2b2430'; x.beginPath(); x.roundRect(-lw * 0.32, -lh * 0.16, lw * 0.64, lh * 0.32, lh * 0.16); x.fill(); x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(-lw * 0.3, -lh * 0.42, lw * 0.5, 1.6 * k); }
      x.restore(); }
  };
})(window.VE = window.VE || {});
