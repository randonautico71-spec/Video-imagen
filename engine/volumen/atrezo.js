/* VOLUMEN — ATREZO de calidad para el tipo CURIOSIDAD (mundos 3D con aspecto de dibujo animado, estilo de referencia @ricksclips3000).
   Pensado para verse con contorno de tinta (V.render(..., { tinta })) y planos cercanos. Todo por codigo; las texturas se pintan una vez.
     A = VE.vol.atrezo
     A.coche({color, tipo:'turismo'|'deportivo'|'ranchera', faros:0..1})    largo 4,3 m, morro hacia +Z, ruedas en el suelo (y = 0)
     A.arbol({semilla, alto, color, ancho})                                    tronco con ramas y copa de racimos de bolas (3 verdes)
     A.cesped({x0,x1,z0,z1, densidad, alto, semilla, color})                  matas de briznas 3D (una sola malla) sobre el suelo
     A.casa({ancho, fondo, color, tejado, porche:true, semilla})              casa unifamiliar: tablas, tejado a dos aguas con tejas,
                                                                              ventanas con marco y contraventanas, puerta, porche con escalones
     A.valla({desde:[x,z], hasta:[x,z], alto, color})                         valla de tablillas
     A.poste({alto})  + A.cable(p0, p1, comba)                                poste de luz de madera y cable con comba (tubo)
     A.ventana({ancho, alto, marco, cristal, cruz, luz})                      ventana con marco, cristal y travesanos (mira a +Z)
     A.buzon(), A.farola({alto, luz}), A.seto({largo})
     A.nubes(ctx, W, H, lista, t)                                             nubes pintadas con contorno (2D, horneadas una vez)
     A.tex.{cesped, asfalto, acera, tablas, tejas, piedra, losas, madera}     texturas pintadas
   Medidas en metros (el personaje mide ~1,4 m). */
(function (VE) {
  const V = VE.vol, MA = V.malla, N = V.nodo, M4 = V.m4, PI = Math.PI, A = V.atrezo = {};
  const RNG = (s) => { let x = typeof s === 'number' ? s : [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); return () => (x = (x * 1664525 + 1013904223) >>> 0) / 4294967296; };
  const hexv = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), rgb = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const A_ = hexv(a), B_ = hexv(b); return rgb(A_.map((v, i) => v + (B_[i] - v) * t)); };
  A.mix = mix; A.rng = RNG;
  // textura con repeticion vertical y sin inversion (el motor muestrea con v hacia arriba)
  const TX = (k, w, h, fn) => V.textura('atr_' + k, w, h, (g, w2, h2, cv) => { cv.repetirV = true; g.translate(0, h2); g.scale(1, -1); fn(g, w2, h2); });
  const caja = (w, h, d, pos, mat, o = {}) => N(Object.assign({ malla: MA.caja(w, h, d, o.bisel == null ? Math.min(0.02, w * .1, h * .1, d * .1) : o.bisel, o.seg || 2), pos, mat }, o.rot ? { rot: o.rot } : {}));
  const cil = (r, h, pos, mat, r2, o = {}) => N(Object.assign({ malla: MA.cilindro(r, r2 == null ? r : r2, h, o.seg || 24, true), pos, mat }, o.rot ? { rot: o.rot } : {}));
  const esf = (r, pos, mat, sc) => N({ malla: MA.esfera(o_seg(r)), pos, esc: sc || r, mat });
  const o_seg = (r) => r > .5 ? 28 : 20;
  A.caja = caja; A.cil = cil; A.esf = esf;

  // ---------------------------------------------------------------- texturas pintadas (estilo ilustracion: trazos y manchas)
  const ruido = (g, w, h, n, a, r, cols) => { for (let i = 0; i < n; i++) { g.fillStyle = cols ? cols[Math.floor(r() * cols.length)] : `rgba(${r() < .5 ? '255,255,255' : '0,0,0'},${a * r()})`; if (cols) g.globalAlpha = a * r(); g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); } g.globalAlpha = 1; };
  const mancha = (g, w, h, n, r, col) => { for (let i = 0; i < n; i++) { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); g.save(); g.translate(r() * w, r() * h); g.scale(30 + r() * 120, 20 + r() * 80); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); } };
  const T = A.tex = {};
  T.cesped = (base = '#5cb83a') => TX('cesped' + base, 512, 512, (g, w, h) => { const r = RND2(3); g.fillStyle = base; g.fillRect(0, 0, w, h);
    mancha(g, w, h, 22, r, 'rgba(20,80,10,.22)'); mancha(g, w, h, 16, r, 'rgba(220,255,140,.18)');
    for (let i = 0; i < 9000; i++) { const x = r() * w, y = r() * h, l = 4 + r() * 10, a = (r() - .5) * .9; g.strokeStyle = r() < .5 ? mix(base, '#1d5a12', .3 + r() * .4) : mix(base, '#e8ff9a', .2 + r() * .4); g.globalAlpha = .55; g.lineWidth = 1 + r() * 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l); g.stroke(); } g.globalAlpha = 1; });
  const RND2 = RNG;
  T.asfalto = () => TX('asfalto', 512, 512, (g, w, h) => { const r = RND2(17); g.fillStyle = '#6e7078'; g.fillRect(0, 0, w, h); ruido(g, w, h, 16000, .25, r); mancha(g, w, h, 14, r, 'rgba(0,0,0,.12)'); mancha(g, w, h, 8, r, 'rgba(255,255,255,.08)');
    g.strokeStyle = 'rgba(30,30,36,.5)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - .5) * 60; y += r() * 40; g.lineTo(x, y); } g.stroke(); } });
  T.acera = () => TX('acera', 512, 512, (g, w, h) => { const r = RND2(5); g.fillStyle = '#d4d2cc'; g.fillRect(0, 0, w, h); ruido(g, w, h, 9000, .12, r); mancha(g, w, h, 10, r, 'rgba(0,0,0,.06)');
    g.fillStyle = 'rgba(60,60,70,.55)'; for (let y = 0; y <= h; y += 256) g.fillRect(0, y - 3, w, 6); g.fillRect(0, 0, 5, h); });
  T.tablas = (base = '#f2efe6') => TX('tablas' + base, 512, 512, (g, w, h) => { const r = RND2(8); for (let y = 0; y < h; y += 32) { g.fillStyle = mix(base, r() < .5 ? '#ffffff' : '#9a9080', r() * .12); g.fillRect(0, y, w, 32); const gg = g.createLinearGradient(0, y, 0, y + 32); gg.addColorStop(0, 'rgba(255,255,255,.25)'); gg.addColorStop(.7, 'rgba(0,0,0,0)'); gg.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = gg; g.fillRect(0, y, w, 32); g.fillStyle = 'rgba(40,36,50,.55)'; g.fillRect(0, y + 29, w, 3); } ruido(g, w, h, 3000, .06, r); });
  T.tejas = (base = '#4a5468') => TX('tejas' + base, 512, 512, (g, w, h) => { const r = RND2(9); g.fillStyle = mix(base, '#000000', .3); g.fillRect(0, 0, w, h);
    for (let y = 0, row = 0; y < h; y += 42, row++) for (let x = -(row % 2) * 32; x < w; x += 64) { g.fillStyle = mix(base, r() < .5 ? '#ffffff' : '#000000', r() * .15); g.beginPath(); g.roundRect(x + 2, y, 60, 40, [0, 0, 10, 10]); g.fill(); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 2, y + 34, 60, 6); g.strokeStyle = 'rgba(20,20,30,.6)'; g.lineWidth = 2.5; g.stroke(); } });
  T.madera = (base = '#8a5a30', k = 'm') => TX('madera' + base + k, 512, 512, (g, w, h) => { const r = RND2(9 + k.length); for (let y = 0; y < h; y += 64) { g.fillStyle = mix(base, r() < .5 ? '#000000' : '#ffffff', .04 + r() * .12); g.fillRect(0, y, w, 62); g.fillStyle = 'rgba(30,15,5,.6)'; g.fillRect(0, y + 61, w, 3); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(0, y, w, 3);
    for (let i = 0; i < 14; i++) { g.strokeStyle = `rgba(40,20,5,${.08 + r() * .1})`; g.lineWidth = 1 + r() * 2; g.beginPath(); const yy = y + 6 + r() * 50; g.moveTo(0, yy); g.bezierCurveTo(150, yy + r() * 6, 330, yy - r() * 6, w, yy + r() * 4); g.stroke(); }
    if (r() < .5) { const kx = r() * 480; g.fillStyle = 'rgba(40,20,5,.35)'; g.beginPath(); g.ellipse(kx, y + 30, 9, 5, 0, 0, 7); g.fill(); } const jx = r() * w; g.fillStyle = 'rgba(30,15,5,.5)'; g.fillRect(jx, y, 3, 62); } });
  T.piedra = (base = '#8a8a96') => TX('piedra' + base, 512, 512, (g, w, h) => { const r = RND2(41); g.fillStyle = mix(base, '#1a1420', .55); g.fillRect(0, 0, w, h);
    for (let y = 0, row = 0; y < h; y += 64, row++) for (let x = -(row % 2) * 64; x < w; x += 128) { const cc = mix(base, r() < .5 ? '#ffffff' : '#000000', r() * .16); g.save(); g.beginPath(); g.roundRect(x + 4 + r() * 3, y + 4 + r() * 3, 120 - r() * 6, 56 - r() * 6, 10); g.fillStyle = cc; g.fill(); g.clip();
      const gg = g.createLinearGradient(0, y, 0, y + 64); gg.addColorStop(0, 'rgba(255,255,255,.22)'); gg.addColorStop(.5, 'rgba(0,0,0,0)'); gg.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gg; g.fillRect(x, y, 128, 64); ruido(g, w, h, 0, 0, r); g.restore(); g.strokeStyle = 'rgba(20,14,26,.7)'; g.lineWidth = 3; g.stroke();
      if (r() < .25) { g.strokeStyle = 'rgba(20,14,26,.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 30 + r() * 60, y + 8); g.lineTo(x + 40 + r() * 50, y + 30); g.lineTo(x + 30 + r() * 60, y + 50); g.stroke(); } }
    ruido(g, w, h, 5000, .1, r); });
  T.losas = (base = '#9a8a86') => TX('losas' + base, 512, 512, (g, w, h) => { const r = RND2(43); g.fillStyle = mix(base, '#1a1420', .6); g.fillRect(0, 0, w, h); const n = 5, cs = w / n;
    for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) { const cx = (i + .5) * cs + (r() - .5) * cs * .3, cy = (j + .5) * cs + (r() - .5) * cs * .3, k = 7, pts = [];
      for (let q = 0; q < k; q++) { const a = q / k * PI * 2 + r() * .4, rr = cs * (.48 + r() * .1); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
      for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { g.beginPath(); pts.forEach((p, q) => q ? g.lineTo(p[0] + ox, p[1] + oy) : g.moveTo(p[0] + ox, p[1] + oy)); g.closePath();
        const gr = g.createRadialGradient(cx + ox - cs * .15, cy + oy - cs * .15, 0, cx + ox, cy + oy, cs * .6); const cc = mix(base, r() < .5 ? '#ffffff' : '#000000', .05 + r() * .12); gr.addColorStop(0, mix(cc, '#ffffff', .12)); gr.addColorStop(1, mix(cc, '#000000', .12)); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(20,14,26,.75)'; g.lineWidth = 4; g.stroke(); } }
    ruido(g, w, h, 6000, .1, r); });

  // ---------------------------------------------------------------- COCHE (sedan moderno: una sola carroceria por perfil, planta y seccion)
  const sm = (a, b, z) => { const u = Math.max(0, Math.min(1, (z - a) / (b - a))); return u * u * (3 - 2 * u); };
  const tabla = (tab, z) => { for (let i = 0; i < tab.length - 1; i++) { const [za, va] = tab[i], [zb, vb] = tab[i + 1]; if (z <= za && z >= zb) { const u = (z - za) / (zb - za), e = u * u * (3 - 2 * u); return va + (vb - va) * e; } } return z > tab[0][0] ? tab[0][1] : tab[tab.length - 1][1]; };
  const DIM = {
    sedan:   { L: 4.7, top: [[2.35, .7], [2.25, .8], [2.0, .87], [1.05, .96], [.1, 1.42], [-.85, 1.43], [-1.75, 1.06], [-2.2, 1.03], [-2.35, .9]], belt: [[2.35, .74], [1.6, .88], [1.0, .93], [-2.35, 1.0]], hw: [[2.35, .78], [2.2, .88], [1.8, .935], [1.5, .94], [-1.5, .94], [-2.2, .91], [-2.35, .84]], roof: .66, bot: .3, R: .36, wz: 1.45, rn: .14, km: .55 },
    suv:     { L: 4.8, top: [[2.4, .92], [2.3, 1.06], [1.7, 1.14], [1.1, 1.19], [.5, 1.82], [-2.1, 1.84], [-2.36, 1.74], [-2.42, 1.2]], belt: [[2.4, 1.0], [1.6, 1.14], [1.0, 1.2], [-2.4, 1.24]], hw: [[2.4, .86], [2.25, .96], [1.9, .99], [-2.2, .99], [-2.42, .95]], roof: .86, bot: .42, R: .42, wz: 1.5, rn: .1, km: .72 },
    deportivo: { L: 4.4, top: [[2.2, .5], [2.1, .64], [1.6, .78], [.75, .88], [-.1, 1.2], [-.75, 1.2], [-1.75, .95], [-2.15, .93], [-2.2, .7]], belt: [[2.2, .8], [-2.2, .92]], hw: [[2.2, .72], [2.0, .92], [-1.8, .96], [-2.2, .86]], roof: .6, bot: .26, R: .34, wz: 1.38 } };
  function seccionCoche(D, z0_, np, fuera = 0) {      // media seccion parametrizada (0 = abajo centro, 1 = techo centro), luego espejo
    const ex = Math.max(0, Math.abs(z0_) - D.L / 2), z = Math.sign(z0_) * Math.min(Math.abs(z0_), D.L / 2), sc = ex > 0 ? Math.max(0, 1 - ex / .05) : 1;   // mas alla del largo: cara de cierre (morro / trasera)
    const hw = tabla(D.hw, z) + fuera, yt = tabla(D.top, z) + fuera, yB = Math.min(tabla(D.belt, z), yt - .02), cab = sm(yB + .01, yB + .2, yt), rw = (D.roof + fuera) * cab + hw * .96 * (1 - cab);
    let yb = D.bot - fuera * .5 + sm(D.L / 2 - .7, D.L / 2, Math.abs(z)) * .1;
    const Ra = D.R * 1.2; for (const w of [D.wz, -D.wz]) { const d = Math.abs(z - w); if (d < Ra) yb = Math.max(yb, D.R + .02 + Math.sqrt(Ra * Ra - d * d)); }   // pasos de rueda
    yb = Math.min(yb, yB - .1); const fl = Math.min(.14, (yB - .06 - yb) * .45);
    const ctrl = [[0, yb], [hw * .9, yb], [hw, yb + fl], [hw * 1.01, (yb + fl + yB - .06) * .5], [hw, yB - .06], [hw * .97, yB], [rw * 1.02 + (hw * .97 - rw) * .35, yB + (yt - yB) * .45], [rw, yt - (yt - yB) * .12 - .02 * cab], [rw * .55, yt], [0, yt + .01]];
    const half = []; for (let i = 0; i < np; i++) { const f = i / (np - 1) * (ctrl.length - 1), k = Math.min(ctrl.length - 2, Math.floor(f)), u = f - k, a = ctrl[k], b = ctrl[k + 1], P = ctrl[Math.max(0, k - 1)], Q = ctrl[Math.min(ctrl.length - 1, k + 2)];
      const cr = (p0, p1, p2, p3) => .5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u); half.push([cr(P[0], a[0], b[0], Q[0]), cr(P[1], a[1], b[1], Q[1])]); }
    const rn = D.rn || .16, km = D.km || .25, e = Math.max(0, Math.abs(z) - (D.L / 2 - rn)) / rn, kx = e > 0 ? km + (1 - km) * Math.sqrt(Math.max(0, 1 - e * e)) : 1, yc = (yb + yt) * .5, ky = e > 0 ? km + .1 + (.9 - km) * Math.sqrt(Math.max(0, 1 - e * e)) : 1;   // morro y trasera redondeados
    const ring = [], ys = (y) => yc + (y - yc) * (.85 + .15 * ky) * (.9 + .1 * sc); for (let i = 0; i < np; i++) ring.push([half[i][0] * kx * sc, ys(half[i][1]), z0_]); for (let i = np - 2; i > 0; i--) ring.push([-half[i][0] * kx * sc, ys(half[i][1]), z0_]); return { ring, yB, yt, hw, rw, yb };
  }
  // piel pintada de la carroceria: pintura + cristales tintados (laterales, parabrisas, luna) con pilares A/B/C y techo, y un filete oscuro
  function cabinaCoche(D) { const L = D.L, ymax = Math.max(...D.top.map(q => q[1])), cabZ = [], roofZ = [];
    for (let z = L / 2; z >= -L / 2; z -= .01) { const S = seccionCoche(D, z, 4); if (S.yt - S.yB > .1) cabZ.push(z); if (S.yt > ymax - .03) roofZ.push(z); }
    const zR0 = Math.max(...roofZ), zR1 = Math.min(...roofZ); return { zW0: Math.max(...cabZ), zW1: Math.min(...cabZ), zR0, zR1, zB: (zR0 + zR1) / 2 + .1 }; }
  const MASC = new Map();
  function mascaraCoche(D, tipo, zs, NP, w, h) { const k = tipo + '|' + zs.length + '|' + NP; if (MASC.has(k)) return MASC.get(k);
    const L = D.L, { zW0, zW1, zR0, zR1, zB } = cabinaCoche(D), np = 2 * NP - 2, m = new Uint8Array(w * h);
    const zAt = v => { const f = v * (zs.length - 1), i = Math.min(zs.length - 2, Math.floor(f)); return zs[i] + (zs[i + 1] - zs[i]) * (f - i); };
    for (let py = 0; py < h; py++) { const z = zAt((py + .5) / h);
      for (let px = 0; px < w; px++) { const u = (px + .5) / w * np, s = u <= NP - 1 ? u / (NP - 1) : (np - u) / (NP - 1), f = s * 9; let gl = 0;
        if (z < zW0 && z > zW1) {
          if (f > 5.35 && f < 6.72 && z < zW0 - .12 && z > zR1 - .12 && Math.abs(z - zB) > .07) gl = 1;                 // ventanillas
          if (f > 7.3 && ((z > zR0 + .03 && z < zW0 - .04) || (z < zR1 - .03 && z > zW1 + .06))) gl = 1;                  // parabrisas y luna
        }
        if (z > L / 2 - .42 && f > 3.45 && f < 4.55) gl = f > 4.32 ? 3 : 2;                    // faro: lente oscura y tira LED encima
        if (z > L / 2 - .2 && f > .9 && f < 2.5) gl = 4;                                         // toma de aire
        if (z < -L / 2 + .24 && f > 3.3 && f < 4.6) gl = f > 4.25 || (f > 3.62 && f < 3.72) ? 6 : 5;                     // pilotos
        if (z < -L / 2 + .14 && f < 1.3) gl = 4;                                                  // difusor
        if (Math.abs(z) > L / 2 - .32 && f > 2.5 && f < 2.6) gl = 7;                                // junta del paragolpes (delante y detras)
        if (z < -L / 2 + .03 && f > 4.62 && f < 4.72) gl = 8;                                       // moldura cromada bajo el porton
        if (z < -L / 2 - .028 && f > 1.55 && f < 2.35) gl = 9;                                       // matricula
        m[py * w + px] = gl; } }
    MASC.set(k, m); return m; }
  // piel de la carroceria. modo 'pintura': pintura con huecos en los cristales (se ve el interior); 'interior': forro gris oscuro con los mismos huecos;
  // 'cristal': solo los cristales, tintados y semitransparentes
  function pielCoche(D, tipo, col, zs, NP, modo = 'pintura') {
    return TX('piel|' + tipo + col + modo, 1024, 1024, (g, w, h) => {
      const im = g.createImageData(w, h), d = im.data, m = mascaraCoche(D, tipo, zs, NP, w, h);
      const pc = modo === 'interior' ? [38, 38, 44] : hexv(col), CC = [null, [30, 40, 54], [22, 26, 36], [244, 248, 255], [14, 14, 18], [95, 8, 14], [255, 60, 52], [24, 18, 22], [215, 220, 228], [238, 236, 226]];
      for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) { const i = py * w + px, g0 = m[i]; let borde = false;
        for (const [dx, dy] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) { const qx = Math.min(w - 1, Math.max(0, px + dx)), qy = Math.min(h - 1, Math.max(0, py + dy)); if (m[qy * w + qx] !== g0) borde = true; }
        let c, a = 255;
        if (modo === 'cristal') { c = CC[1]; a = g0 === 1 ? 150 : 0; }
        else if (g0 === 1) { c = [20, 20, 24]; a = borde ? 255 : 0; }
        else { c = borde && g0 !== 3 && g0 !== 6 ? [18, 16, 22] : g0 ? CC[g0] : pc; if (modo === 'interior') c = pc; }
        d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = a; }
      g.putImageData(im, 0, 0); });
  }
  // neumatico: dibujo de la banda (tacos y surcos) y flanco con un aro fino; u = vuelta, v = perfil
  T.neumatico = () => V.textura('atr_neum', 512, 128, (g, w, h) => { g.fillStyle = '#1b1b20'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) { g.fillStyle = '#0c0c10'; g.fillRect(x, h * .34, 3, h * .32); g.fillStyle = '#26262c'; g.fillRect(x + 4, h * .38, 3, h * .1); g.fillRect(x + 4, h * .52, 3, h * .1); }
    g.fillStyle = '#0a0a0e'; g.fillRect(0, h * .42, w, 2); g.fillRect(0, h * .57, w, 2);
    g.fillStyle = '#2c2c33'; g.fillRect(0, h * .13, w, 2); g.fillRect(0, h * .86, w, 2); });
  const RUEDA2 = (D, mat, lado) => { const R = D.R, h = [], cr = { color: mat.llanta, esp: 1, dureza: 140, reflejoEnv: .8 }, cr2 = { color: mat.radio || mat.llanta, esp: 1, dureza: 120, reflejoEnv: .7 };
    h.push(N({ malla: MA.torno([[R * .62, .11], [R * .9, .118], [R * .985, .09], [R, .05], [R, -.05], [R * .985, -.09], [R * .9, -.118], [R * .62, -.11]], 48, 'neum2|' + R), rot: [0, 0, PI / 2], mat: { color: '#ffffff', mapa: T.neumatico(), repetir: [3, 1], esp: .25, dureza: 18, dobleCara: true } }));
    h.push(cil(R * .5, .02, [-.06 * lado, 0, 0], { color: '#8a8a90', esp: .8 }, R * .5, { rot: [0, 0, PI / 2], seg: 28 }), caja(.06, .12, .1, [-.04 * lado, R * .3, -R * .3], { color: mat.pinza || '#c02020', esp: .6 }, { bisel: .01 }));   // disco y pinza de freno
    h.push(N({ malla: MA.torno([[R * .64, .0], [R * .62, .04], [R * .3, .055], [0, .055]], 32, 'llanta2|' + R), pos: [.03 * lado, 0, 0], rot: [0, 0, -PI / 2 * lado], mat: { color: '#22242a', esp: 1, dureza: 80, reflejoEnv: .3, dobleCara: true } }));   // barril oscuro
    h.push(N({ malla: MA.toro(R * .61, R * .05, 48, 10), pos: [.07 * lado, 0, 0], rot: [0, 0, PI / 2], mat: cr }), N({ malla: MA.toro(R * .55, R * .018, 48, 6), pos: [.085 * lado, 0, 0], rot: [0, 0, PI / 2], mat: { color: '#5a5e66', esp: 1, dureza: 60 } }));   // labio pulido y escalon
    const nr = Math.max(3, Math.round((mat.radios || 10) / 2)), tilt = .15 * lado;   // radios dobles, concavos (el centro sobresale)
    for (let k = 0; k < nr; k++) { const a = k / nr * PI * 2; for (const d of [-.13, .13]) h.push(N({ rot: [a + d, 0, 0], hijos: [caja(.035, R * .48, R * .085, [.115 * lado, R * .33, 0], cr2, { rot: [0, 0, tilt], bisel: .01 })] })); }
    h.push(cil(R * .2, .05, [.125 * lado, 0, 0], cr, R * .22, { rot: [0, 0, PI / 2], seg: 24 }), cil(R * .09, .02, [.152 * lado, 0, 0], { color: '#18181c', esp: 1 }, R * .09, { rot: [0, 0, PI / 2], seg: 16 }));   // buje y tapacubos
    for (let k = 0; k < 5; k++) { const a = k / 5 * PI * 2; h.push(cil(.012, .02, [.15 * lado, Math.cos(a) * R * .145, Math.sin(a) * R * .145], { color: '#9a9ea8', esp: 1 }, .012, { rot: [0, 0, PI / 2], seg: 8 })); }   // tuercas
    return h; };
  A.coche = function (o = {}) {
    const tipo = o.tipo === 'turismo' ? 'sedan' : (o.tipo || 'sedan'), D = DIM[tipo] || DIM.sedan, L = D.L, col = o.color || '#d8262a', k = 'coche3|' + tipo, NS = 110, NP = 18, h = [];
    const pint = { color: col, esp: 1, dureza: 140, reflejoEnv: o.brillo == null ? .7 : o.brillo, envolver: .1, borde: .3 }, negro = { color: '#141418', esp: .5, dureza: 40 }, plast = { color: '#1c1c22', esp: .2 };
    const zs = []; for (const e of [.05, .035, .02, .008]) zs.push(L / 2 + e); for (let i = 0; i <= NS; i++) { const t = i / NS; zs.push(L / 2 - ((1 - Math.cos(t * PI)) / 2 * .45 + t * .55) * L); } for (const e of [.008, .02, .035, .05]) zs.push(-L / 2 - e);
    const secs = zs.map(z => seccionCoche(D, z, NP).ring);
    h.push(N({ malla: MA.loft(secs, k + '|cuerpo'), mat: Object.assign({}, pint, { color: '#ffffff', mapa: pielCoche(D, tipo, col, zs, NP), corte: .5 }) }));
    // interior: forro (la misma piel 4 cm hacia dentro, con los huecos), asientos, salpicadero y volante; cristal tintado por fuera
    const secI = zs.map(z => seccionCoche(D, z, NP, -.04).ring), secG = zs.map(z => seccionCoche(D, z, NP, .006).ring), CB = cabinaCoche(D), tapi = { color: o.tapiceria || '#3a3a42', esp: .15, envolver: .3 };
    h.push(N({ malla: MA.loft(secI, k + '|forro'), mat: { color: '#ffffff', mapa: pielCoche(D, tipo, col, zs, NP, 'interior'), corte: .5, dobleCara: true, esp: .05, tinta: false } }));
    h.push(N({ malla: MA.loft(secG, k + '|cristal'), sinSombra: true, mat: { color: '#ffffff', mapa: pielCoche(D, tipo, col, zs, NP, 'cristal'), alfa: .99, esp: 1, dureza: 220, reflejoEnv: .9, dobleCara: false, tinta: false } }));
    const yS = tabla(D.belt, CB.zB) - .45, zF = CB.zB + .2, zT = CB.zB - .85;
    for (const sg of [-1, 1]) h.push(caja(.48, .14, .5, [sg * .36, yS, zF], tapi, { bisel: .05 }), caja(.46, .62, .14, [sg * .36, yS + .36, zF - .26], tapi, { bisel: .06, rot: [-.18, 0, 0] }), caja(.26, .18, .1, [sg * .36, yS + .76, zF - .32], tapi, { bisel: .05 }));
    h.push(caja(1.2, .14, .5, [0, yS, zT], tapi, { bisel: .05 }), caja(1.2, .58, .14, [0, yS + .34, zT - .26], tapi, { bisel: .06, rot: [-.22, 0, 0] }));
    h.push(caja(1.5, .2, .4, [0, tabla(D.belt, CB.zW0 - .3) - .02, CB.zW0 - .35], { color: '#26262c', esp: .2 }, { bisel: .06 }));
    h.push(N({ malla: MA.toro(.17, .022, 24, 8), pos: [.36, tabla(D.belt, CB.zW0 - .3) + .1, CB.zW0 - .55], rot: [PI / 2 - .4, 0, 0], mat: { color: '#141418', esp: .4 } }));
    // forro oscuro de los pasos de rueda (sin tapa por fuera para no tapar la llanta)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const z = sz * D.wz, hw = tabla(D.hw, z);
      const Ra = D.R * 1.2, arco = MA.parametrica(24, 2, (u, v) => { const a = -.25 + u * (PI + .5); return [v, Math.sin(a) * Ra, Math.cos(a) * Ra]; }, { clave: 'arcoRueda|' + Ra });
      h.push(N({ malla: arco, pos: [sx > 0 ? hw - .4 : -hw + .02, D.R + .02, z], esc: [.38, 1, 1], mat: { color: '#060608', esp: 0, dobleCara: true, tinta: false } }),
        N({ malla: MA.parametrica(20, 2, (u, v) => { const a = -.25 + u * (PI + .5); return [0, Math.sin(a) * Ra * v, Math.cos(a) * Ra * v]; }, { clave: 'tapaArco|' + Ra }), pos: [sx * (hw - .4), D.R + .02, z], mat: { color: '#060608', esp: 0, dobleCara: true, tinta: false } })); }
    const ymax = Math.max(...D.top.map(q => q[1])), cabZ = D.top.filter(([z, y]) => y > tabla(D.belt, z) + .1).map(([z]) => z), z0 = Math.max(...cabZ) + .55, z1 = Math.min(...cabZ) - .55;
    for (const sg of [-1, 1]) {
      const xs = sg * (tabla(D.hw, 0) + .004);
      for (const zz of [z0 - .25, .15 + (z0 + z1) / 2 - .1, z1 + .45]) { const S = seccionCoche(D, zz, NP); h.push(caja(.008, S.yB - S.yb - .12, .012, [sg * (S.hw * 1.005 + .002), (S.yB + S.yb) / 2 - .02, zz], { color: '#3a0c0c', esp: .2 }, { bisel: 0 })); }
      for (const zz of [z0 - .5, (z0 + z1) / 2 - .25]) { const S = seccionCoche(D, zz, NP); h.push(caja(.03, .035, .2, [sg * (S.hw + .014), S.yB - .1, zz], { color: '#c8ccd4', esp: 1, reflejoEnv: .6 }, { bisel: .01 })); }
      const zm = z0 - .3, Sm = seccionCoche(D, zm, NP); h.push(N({ pos: [sg * (Sm.hw + .08), Sm.yB + .06, zm], hijos: [N({ malla: MA.esfera(16), esc: [.075, .055, .1], mat: pint }), caja(.08, .04, .05, [-sg * .06, -.03, .02], negro, { bisel: .01 })] }));
      h.push(caja(.04, .08, L * .42, [sg * (tabla(D.hw, 0) - .005), D.bot + .05, 0], plast, { bisel: .02 })); }
    for (const sg of [-1, 1]) h.push(cil(.045, .16, [sg * .45, D.bot + .06, -L / 2 + .04], { color: '#b8bcc4', esp: 1, dureza: 120, reflejoEnv: .6 }, .045, { rot: [PI / 2, 0, 0], seg: 16 }), cil(.032, .01, [sg * .45, D.bot + .06, -L / 2 - .045], { color: '#0a0a0c' }, .032, { rot: [PI / 2, 0, 0], seg: 16 }));   // escapes
    // ruedas y pasos de rueda
    const mr = { llanta: o.llanta || '#b4bac4', radio: o.radio || o.llanta || '#c8ced8', radios: o.radios || 10, pinza: o.pinza };
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const z = sz * D.wz, x = sx * (tabla(D.hw, z) - .14); h.push(N({ pos: [x, D.R, z], hijos: RUEDA2(D, mr, sx) })); }
    return N({ nombre: 'coche', pos: o.pos, rot: o.rot, esc: o.esc, hijos: h });
  };

  // ---------------------------------------------------------------- ARBOL de racimos (copa frondosa con 3 verdes)
  T.hojas = (base) => TX('hojas' + base, 512, 512, (g, w, h) => { const r = RNG(19); g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { const x = r() * w, y = r() * h, s = 7 + r() * 10, a = r() * PI * 2, k = r(); g.save(); g.translate(x, y); g.rotate(a);
      g.fillStyle = k < .4 ? mix(base, '#0e3a0a', .25 + r() * .2) : (k < .8 ? mix(base, '#ffffff', .05 + r() * .1) : mix(base, '#e8ff9a', .25 + r() * .25));
      g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * .6, 0, 0, s); g.quadraticCurveTo(-s * .6, 0, 0, -s); g.fill(); g.strokeStyle = 'rgba(10,40,6,.35)'; g.lineWidth = 1.2; g.stroke(); g.restore(); } });
  A.arbol = function (o = {}) {
    const sem = o.semilla || 1, r = RNG('arb' + sem), H = o.alto || 5, Wd = o.ancho || H * .55, base = o.color || '#4f9a32', h = [];
    const tronco = { color: '#6a4a30', mapa: T.madera('#6a4a30', 'tr'), repetir: [1, 2], envolver: .2 };
    const tr = [[0, 0, 0], [(r() - .5) * .2, H * .3, (r() - .5) * .2], [(r() - .5) * .4, H * .55, (r() - .5) * .3]];
    h.push(N({ malla: MA.tubo(tr, (t) => .16 * (1 - t * .55) * (H / 5) + (t < .05 ? .06 : 0), 12, { clave: 'tronco|' + sem + '|' + H }), mat: tronco }));
    const ramas = []; for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + r(), y = H * (.42 + r() * .2), L = Wd * (.3 + r() * .2); ramas.push([[tr[2][0] * .7, y - .3, tr[2][2] * .7], [Math.cos(a) * L * .5, y + L * .25, Math.sin(a) * L * .5], [Math.cos(a) * L, y + L * .45, Math.sin(a) * L]]); }
    ramas.forEach((p, i) => h.push(N({ malla: MA.tubo(p, (t) => .06 * (1 - t * .6) * (H / 5), 8, { clave: 'rama|' + sem + '|' + H + '|' + i }), mat: tronco })));
    const verdes = [mix(base, '#0e3a0a', .38), base, mix(base, '#d8ff8a', .3)], grupos = [[], [], []];
    const nR = o.racimos || 7; for (let i = 0; i < nR; i++) { const a = i / nR * PI * 2 + r() * .6, d = i === 0 ? 0 : Wd * (.28 + r() * .2), cy = H * (.68 + (i === 0 ? .14 : r() * .16)), cx = Math.cos(a) * d, cz = Math.sin(a) * d, R0 = Wd * (.22 + r() * .08);
      for (let k = 0; k < 9; k++) { const b = r() * PI * 2, e = (r() - .3) * 1.2, rr = R0 * (.45 + r() * .4), q = [cx + Math.cos(b) * Math.cos(e) * R0 * .7, cy + Math.sin(e) * R0 * .6, cz + Math.sin(b) * Math.cos(e) * R0 * .7];
        const tono = q[1] > cy + R0 * .25 ? 2 : (q[1] < cy - R0 * .2 ? 0 : 1); grupos[tono].push({ malla: MA.esfera(18), m: M4.mul(M4.tras(q[0], q[1], q[2]), M4.esc(rr, rr * .88, rr)) }); } }
    grupos.forEach((g, i) => { if (g.length) h.push(N({ malla: MA.fusionar(g, 'copa|' + sem + '|' + H + '|' + Wd + '|' + i), mat: { color: '#ffffff', mapa: T.hojas(verdes[i]), repetir: [3, 2], envolver: .45, esp: .05, borde: .5 } })); });
    return N({ nombre: 'arbol', pos: o.pos, rot: o.rot, esc: o.esc, hijos: h });
  };
  A.seto = function (o = {}) { const L = o.largo || 3, r = RNG('seto' + L + (o.semilla || 0)), base = o.color || '#3f8a2c', p = [[], []];
    for (let i = 0; i < L * 9; i++) { const x = (r() - .5) * L, y = .35 + r() * .35, rr = .22 + r() * .15; p[y > .55 ? 1 : 0].push({ malla: MA.esfera(14), m: M4.mul(M4.tras(x, y, (r() - .5) * .4), M4.esc(rr)) }); }
    return N({ pos: o.pos, rot: o.rot, hijos: p.map((g, i) => N({ malla: MA.fusionar(g, 'seto|' + L + '|' + (o.semilla || 0) + i), mat: { color: '#ffffff', mapa: T.hojas(i ? mix(base, '#c8f080', .25) : base), repetir: [2, 1], envolver: .4, esp: .05 } })) }); };

  // ---------------------------------------------------------------- CESPED con briznas 3D (una malla por zona)
  const texBrizna = (col) => TX('brizna' + col, 256, 256, (g, w, h) => { const r = RNG(7); g.clearRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { const x = 10 + r() * (w - 20), hh = h * (.45 + r() * .55), cv = (r() - .5) * 60, wb = 4 + r() * 5, c1 = mix(col, '#2a6a14', .2 + r() * .2), c2 = mix(col, '#e8ff9a', .15 + r() * .35);
      const gr = g.createLinearGradient(0, h, 0, h - hh); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.strokeStyle = mix(col, '#1a4a0c', .35); g.lineWidth = 1;
      g.beginPath(); g.moveTo(x - wb / 2, h); g.quadraticCurveTo(x - wb * .3 + cv * .3, h - hh * .55, x + cv, h - hh); g.quadraticCurveTo(x + wb * .3 + cv * .3, h - hh * .55, x + wb / 2, h); g.closePath(); g.fill(); g.stroke(); } });
  /* CESPED: alfombra continua por CAPAS (24 laminas con briznas que se afinan hacia arriba e inclinadas por el viento) + briznas sueltas
     delante (A.briznas) para el borde. Textura de altura por brizna: el corte de cada capa la adelgaza. */
  const texCapas = (col) => TX('capas' + col, 512, 512, (g, w, h) => { const r = RNG(77), img = g.createImageData(w, h), A_ = new Float32Array(w * h), C = new Float32Array(w * h * 3), cb = hexv(col);
    // manchas de tono (como zonas que el viento peina distinto)
    const zona = (x, y) => .5 + .25 * Math.sin(x * .021 + Math.sin(y * .013) * 2) + .25 * Math.sin(y * .017 + Math.cos(x * .011) * 2);
    for (let n = 0; n < 9000; n++) { const cx = r() * w, cy = r() * h, rr = 2.2 + r() * 2.2, hmax = .55 + r() * .45, ang = (r() - .5) * .8, el = 1.6 + r() * 1.2, z = zona(cx, cy), tone = .7 + r() * .45;
      const ca = Math.cos(ang), sa = Math.sin(ang), R = Math.ceil(rr * el);
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const lx = (dx * ca + dy * sa) / rr, ly = (-dx * sa + dy * ca) / (rr * el), d = Math.sqrt(lx * lx + ly * ly); if (d >= 1) continue;
        const px = ((Math.round(cx) + dx) % w + w) % w, py = ((Math.round(cy) + dy) % h + h) % h, k = py * w + px, v = hmax * (1 - d);
        if (v > A_[k]) { A_[k] = v; const lum = tone * (.75 + .5 * z); C[k * 3] = cb[0] * lum * (z < .45 ? .92 : 1.05); C[k * 3 + 1] = cb[1] * lum; C[k * 3 + 2] = cb[2] * lum * .9; } } }
    for (let k = 0; k < w * h; k++) { img.data[k * 4] = Math.min(255, C[k * 3]); img.data[k * 4 + 1] = Math.min(255, C[k * 3 + 1]); img.data[k * 4 + 2] = Math.min(255, C[k * 3 + 2]); img.data[k * 4 + 3] = Math.round(A_[k] * 255); }
    g.putImageData(img, 0, 0); });
  A.cesped = function (o = {}) {
    const x0 = o.x0 ?? -4, x1 = o.x1 ?? 4, z0 = o.z0 ?? -4, z1 = o.z1 ?? 2, al = o.alto || .09, col = o.color || '#5fb82e', capas = o.capas || 24, rep = o.repetir || 1.1, viento = o.viento || [.012, .02];
    const W_ = x1 - x0, D_ = z1 - z0, tex = texCapas(col), base = mix(col, '#1a4a0e', .45), hijos = [];
    hijos.push(N({ malla: MA.caja(W_, .02, D_, 0, 1), pos: [(x0 + x1) / 2, -.005, (z0 + z1) / 2], mat: { color: '#ffffff', mapa: T.cesped(base), repetir: [W_ / 3, D_ / 3], esp: 0, tinta: false } }));
    for (let i = 1; i <= capas; i++) { const t = i / capas, du = viento[0] * t * t, dv = viento[1] * t * t, clave = ['capa', W_, D_, rep, du.toFixed(4), dv.toFixed(4)].join('|');
      const m = MA.parametrica(1, 1, (u, v) => [u * W_ - W_ / 2, 0, v * D_ - D_ / 2], { clave });
      if (!m.__uv) { const ru = W_ / rep, rv = D_ / rep; for (let q = 0; q < m.uv.length; q += 2) { m.uv[q] = m.uv[q] * ru + du * 40; m.uv[q + 1] = m.uv[q + 1] * rv + dv * 40; } for (let q = 0; q < m.nor.length; q += 3) { m.nor[q] = 0; m.nor[q + 1] = 1; m.nor[q + 2] = 0; } m.__uv = true; }
      const sombra = .38 + .72 * Math.pow(t, .8);                     // oscuro abajo (oclusion), claro en las puntas
      hijos.push(N({ malla: m, pos: [(x0 + x1) / 2, t * al, (z0 + z1) / 2], sinSombra: true, mat: { color: rgb([255 * sombra * .95, 255 * sombra, 255 * sombra * .7]), mapa: tex, corte: .04 + t * .9, dobleCara: true, envolver: .5, esp: t > .7 ? .15 : 0, dureza: 10, borde: .6 * t, tinta: false } })); }
    if (o.briznas !== false) hijos.push(A.briznas({ x0, x1, z0: o.bz0 ?? (z1 - 1.2), z1, densidad: o.densidad || 22, alto: al * 2.2, color: col, semilla: o.semilla }));
    return N({ nombre: 'cesped', hijos });
  };
  A.briznas = function (o = {}) {
    const x0 = o.x0, x1 = o.x1, z0 = o.z0, z1 = o.z1, dens = o.densidad || 10, al = o.alto || .2, col = o.color || '#62b43a', sem = o.semilla || 1, r = RNG('briz' + sem);
    const n = Math.round((x1 - x0) * (z1 - z0) * dens), partes = [], q = MA.parametrica(1, 1, (u, v) => [u - .5, v, 0], { clave: 'cardBrizna' });
    for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0), s = al * (.6 + r() * .6), a = r() * PI;
      for (let k = 0; k < 2; k++) partes.push({ malla: q, m: M4.mul(M4.tras(x, 0, z), M4.mul(M4.rotY(a + k * PI / 2), M4.esc(s * 1.1, s, 1))) }); }
    const m = MA.fusionar(partes, ['briz', x0, x1, z0, z1, dens, al, sem].join('|')); if (!m.__arriba) { for (let i = 0; i < m.nor.length; i += 3) { m.nor[i] = 0; m.nor[i + 1] = 1; m.nor[i + 2] = 0; } m.__arriba = true; }
    return N({ nombre: 'briznas', malla: m, mat: { color: '#ffffff', mapa: texBrizna(col), corte: .5, dobleCara: true, envolver: .5, esp: 0, borde: .3, tinta: false }, sinSombra: true });
  };

  /* HIERBA: briznas 3D de verdad (una malla) para el primer termino, donde el cesped por capas se ve como terciopelo.
     o: {x0,x1,z0,z1, densidad (por m2 cerca), alto, color, semilla, cerca:[x,z] (densidad plena hasta r0 y luego cae), r0, viento:[x,z]} */
  const texHierba = (col) => V.textura('atr_hierba' + col, 256, 256, (g, w, h, cv) => { const r = RNG(5), im = g.createImageData(w, h), d = im.data, cb = hexv(col), NC = 32;
    for (let c = 0; c < NC; c++) { const tono = .62 + r() * .6, am = r(), oscura = r() < .22;
      const base = hexv(mix(col, '#163f06', .7)), mid = cb.map((v, q) => v * tono * (oscura ? .68 : 1) * [1, 1.06, .7][q]), tip = hexv(mix(col, am < .5 ? '#e4ff70' : '#a8f040', .35 + r() * .45)).map(v => v * (oscura ? .8 : 1));
      for (let py = 0; py < h; py++) { const t = py / (h - 1), k = t < .5 ? t / .5 : (t - .5) / .5, c0 = t < .5 ? base : mid, c1 = t < .5 ? mid : tip, e = t < .5 ? Math.pow(k, .8) : k * k;
        for (let px = Math.floor(c * w / NC); px < Math.floor((c + 1) * w / NC); px++) { const i = (py * w + px) * 4; for (let q = 0; q < 3; q++) d[i + q] = Math.min(255, c0[q] + (c1[q] - c0[q]) * e); d[i + 3] = 255; } } }
    g.putImageData(im, 0, 0); });
  A.hierba = function (o = {}) {
    const x0 = o.x0, x1 = o.x1, z0 = o.z0, z1 = o.z1, dens = o.densidad || 1800, al = o.alto || .16, col = o.color || '#5fb82e', sem = o.semilla || 1, cerca = o.cerca, r0 = o.r0 || 3, vt = o.viento || [.25, .35];
    const clave = ['hierba', x0, x1, z0, z1, dens, al, col, sem, cerca, r0, vt].join('|');
    const m = MA.cache(clave, () => { const r = RNG('hb' + sem), pos = [], nor = [], uv = [], idx = [], area = (x1 - x0) * (z1 - z0), n = Math.round(area * dens), NC = 32;
      for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0);
        if (cerca) { const dd = Math.hypot(x - cerca[0], z - cerca[1]); if (dd > r0 && r() > (r0 / dd) * (r0 / dd)) continue; }
        const H = al * (.55 + r() * .75) * (cerca ? Math.max(1, Math.hypot(x - cerca[0], z - cerca[1]) / r0) ** .35 : 1), wd = (.0045 + r() * .004) * (cerca ? Math.max(1, Math.hypot(x - cerca[0], z - cerca[1]) / r0) ** .7 : 1), a = r() * PI, ca = Math.cos(a), sa = Math.sin(a);
        const lx = vt[0] + (r() - .5) * .7, lz = vt[1] + (r() - .5) * .7, u = (Math.floor(r() * NC) + .5) / NC, b = pos.length / 3, nx = (r() - .5) * .5, nz = (r() - .5) * .5;
        const niv = [0, .35, .7, 1];
        for (const t of niv) { const cx = x + lx * H * t * t, cy = H * t * (1 - .25 * t * t * Math.hypot(lx, lz)), cz = z + lz * H * t * t, ww = wd * (1 - Math.pow(t, 1.4));
          if (t < 1) { pos.push(cx - ca * ww, cy, cz - sa * ww, cx + ca * ww, cy, cz + sa * ww); uv.push(u, t, u, t); for (let q = 0; q < 2; q++) nor.push(nx, 1, nz); }
          else { pos.push(cx, cy, cz); uv.push(u, .995); nor.push(nx, 1, nz); } }
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4, b + 3, b + 5, b + 4, b + 4, b + 5, b + 6); }
      const nv = pos.length / 3; return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), idx: nv > 65535 ? new Uint32Array(idx) : new Uint16Array(idx) }; });
    return N({ nombre: 'hierba', malla: m, sinSombra: true, mat: { color: o.tinte || '#fbffe4', mapa: texHierba(col), dobleCara: true, envolver: .55, esp: .1, dureza: 12, borde: .12, tinta: false } });
  };

  // ---------------------------------------------------------------- VENTANA, CASA, VALLA, POSTES
  A.ventana = function (o = {}) {
    const w = o.ancho || 1, h = o.alto || 1.3, f = o.grosor || .08, mc = { color: o.marco || '#f4f2ec', esp: .3 }, gl = { color: o.cristal || '#7fb0d8', esp: 1, dureza: 120, emision: o.luz || .15, borde: .8, colorBorde: '#e8f6ff' };
    const hj = [caja(w, h, .04, [0, 0, -.02], gl, { bisel: 0 }), caja(w + f * 2, f, .1, [0, h / 2 + f / 2, 0], mc), caja(w + f * 2.6, f * 1.2, .16, [0, -h / 2 - f * .6, .03], mc), caja(f, h, .1, [-w / 2 - f / 2, 0, 0], mc), caja(f, h, .1, [w / 2 + f / 2, 0, 0], mc)];
    if (o.cruz !== false) hj.push(caja(f * .5, h, .05, [0, 0, 0], mc), caja(w, f * .5, .05, [0, 0, 0], mc));
    if (o.cortina) hj.push(caja(w * .3, h * .9, .02, [-w * .34, 0, -.03], { color: o.cortina }), caja(w * .3, h * .9, .02, [w * .34, 0, -.03], { color: o.cortina }));
    if (o.contra) for (const sg of [-1, 1]) hj.push(caja(w * .45, h + f, .05, [sg * (w / 2 + f + w * .23), 0, .02], { color: o.contra, mapa: T.tablas(o.contra), repetir: [1, 3] }));
    return N({ pos: o.pos, rot: o.rot, hijos: hj });
  };
  A.casa = function (o = {}) {
    const W = o.ancho || 8, D = o.fondo || 7, Hh = o.alto || 2.9, col = o.color || '#f2efe6', tej = o.tejado || '#4a5468', r = RNG('casa' + (o.semilla || 1)), h = [];
    const pared = { color: '#ffffff', mapa: T.tablas(col), repetir: [W / 4, Hh / 2.2], envolver: .15 }, blanco = { color: '#f6f4ee', esp: .3 };
    h.push(caja(W, .5, D, [0, .25, 0], { color: '#b8b0a4', mapa: T.piedra('#b8b0a4'), repetir: [W / 2, .4] }, { bisel: .02 }));     // zocalo
    h.push(caja(W, Hh, D, [0, .5 + Hh / 2, 0], pared, { bisel: .02 }));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) h.push(caja(.16, Hh, .16, [sx * (W / 2 + .02), .5 + Hh / 2, sz * (D / 2 + .02)], blanco));
    // tejado a dos aguas (cumbrera a lo largo de X)
    const yA = .5 + Hh, pend = .62, sl = (D / 2 + .45) / Math.cos(pend), yC = yA + Math.tan(pend) * (D / 2);
    const tejMat = { color: '#ffffff', mapa: T.tejas(tej), repetir: [W / 1.5, sl / 1.2], esp: .15 };
    for (const sg of [-1, 1]) h.push(caja(W + .7, .14, sl, [0, yA + Math.tan(pend) * (D / 4) + .12 - .2 * Math.sin(pend) + .1, sg * (D / 4 + .05)], tejMat, { rot: [sg * pend, 0, 0], bisel: .02 }));
    const tri = [[-D / 2, 0], [D / 2, 0], [0, yC - yA]];
    for (const sx of [-1, 1]) { h.push(N({ malla: MA.extrusion(tri, .12, 'hastial|' + D + '|' + (yC - yA)), pos: [sx * (W / 2), yA, 0], rot: [0, PI / 2, 0], mat: pared })); }
    h.push(caja(W + .8, .14, .16, [0, yC + .14, 0], { color: mix(tej, '#000000', .2) }));
    // chimenea
    h.push(caja(.7, 1.6, .7, [W * .28, yC - .1, -D * .12], { color: '#ffffff', mapa: T.piedra('#a85a44'), repetir: [.6, 1] }), caja(.84, .14, .84, [W * .28, yC + .74, -D * .12], { color: '#5a4a4a' }));
    // fachada (+Z): puerta, ventanas, porche
    const fz = D / 2 + .04, ancho = o.porche === false ? 0 : Math.min(W * .62, 5.2);
    h.push(N({ pos: [-W * .12, .5, fz], hijos: [caja(1.0, 2.15, .08, [0, 1.07, 0], { color: o.puerta || '#8a2a2a', esp: .4 }), caja(.62, .5, .03, [0, 1.6, .05], { color: '#9ec8ec', emision: .2, esp: 1 }), caja(1.3, .14, .14, [0, 2.2, .02], blanco), caja(.12, 2.2, .14, [-.58, 1.1, .02], blanco), caja(.12, 2.2, .14, [.58, 1.1, .02], blanco), esf(.04, [.35, 1.05, .07], { color: '#e8c050', esp: 1 })] }));
    for (const x of [W * .25, -W * .36]) h.push(A.ventana({ pos: [x, .5 + Hh * .52, fz + .01], ancho: 1.1, alto: 1.35, contra: o.contra || '#3a5a8a', cortina: r() < .5 ? '#f4e8c8' : null }));
    for (const x of [-W * .32, W * .1, W * .34]) for (const sz of [-1]) h.push(A.ventana({ pos: [W / 2 + .05, .5 + Hh * .52, x * .6], rot: [0, PI / 2, 0], ancho: 1.0, alto: 1.2 }));
    if (ancho) { const pd = 1.9, py = .5, px = -W * .08;
      h.push(caja(ancho, .14, pd, [px, py, fz + pd / 2], { color: '#ffffff', mapa: T.madera('#b89a70', 'porche'), repetir: [ancho / 2, 1] }));
      for (let i = 0; i < 3; i++) h.push(caja(1.6, .17, .32, [-W * .12, py - .17 * (i + 1) + .08, fz + pd + .16 + i * .32], { color: '#ffffff', mapa: T.madera('#b89a70', 'porche'), repetir: [1, .3] }));
      for (const xx of [-ancho / 2 + .12, ancho / 2 - .12, -W * .12 - .85, -W * .12 + .85]) h.push(caja(.16, 2.5, .16, [px + (Math.abs(xx) > ancho / 2 - .2 ? xx : xx - px), py + 1.25, fz + pd - .12], blanco));
      h.push(caja(ancho + .3, .18, pd + .3, [px, py + 2.55, fz + pd / 2], { color: '#ffffff', mapa: T.tejas(tej), repetir: [ancho / 2, 1] }, { rot: [.12, 0, 0] }), caja(ancho + .3, .2, .12, [px, py + 2.42, fz + pd + .08], blanco));
      for (const sg of [-1, 1]) { const x0 = sg > 0 ? -W * .12 + .85 : px - ancho / 2 + .12, x1 = sg > 0 ? px + ancho / 2 - .12 : -W * .12 - .85, L = Math.abs(x1 - x0), cx = (x0 + x1) / 2, z = fz + pd - .12;
        h.push(caja(L, .08, .1, [cx, py + .95, z], blanco), caja(L, .06, .08, [cx, py + .2, z], blanco)); const n = Math.floor(L / .16); for (let i = 1; i < n; i++) h.push(caja(.05, .72, .05, [Math.min(x0, x1) + i * L / n, py + .58, z], blanco, { bisel: .01 })); }
      h.push(cil(.22, .32, [px + ancho / 2 - .5, py + .23, fz + .5], { color: '#c86a3a', esp: .3 }, .17), esf(.3, [px + ancho / 2 - .5, py + .55, fz + .5], { color: '#3f8a2c', envolver: .4 }));
    }
    return N({ nombre: 'casa', pos: o.pos, rot: o.rot, hijos: h });
  };
  A.valla = function (o = {}) { const a = o.desde || [0, 0], b = o.hasta || [3, 0], hh = o.alto || .95, col = { color: o.color || '#f6f4ee', esp: .3 }, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ry = Math.atan2(dx, dz) - PI / 2, n = Math.max(2, Math.round(L / .17)), p = [];
    const tab = MA.caja(.09, 1, .03, .008, 1); for (let i = 0; i <= n; i++) { const t = i / n, h_ = hh * (i % 2 ? .96 : 1); p.push({ malla: tab, m: M4.mul(M4.tras(-L / 2 + t * L, h_ / 2, 0), M4.esc(1, h_, 1)) }); p.push({ malla: MA.cilindro(.045, 0, .09, 4, true), m: M4.mul(M4.tras(-L / 2 + t * L, h_ + .04, 0), M4.rotY(PI / 4)) }); }
    p.push({ malla: MA.caja(L, .07, .04, .01, 1), m: M4.tras(0, hh * .25, -.035) }, { malla: MA.caja(L, .07, .04, .01, 1), m: M4.tras(0, hh * .72, -.035) });
    return N({ nombre: 'valla', malla: MA.fusionar(p, 'valla|' + L.toFixed(2) + '|' + hh + '|' + n), pos: [(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2], rot: [0, ry, 0], mat: col }); };
  A.poste = function (o = {}) { const H = o.alto || 7.5, m = { color: '#6a5038', mapa: T.madera('#6a5038', 'pos'), repetir: [.3, 2] };
    return N({ pos: o.pos, rot: o.rot, hijos: [cil(.13, H, [0, H / 2, 0], m, .16), caja(1.9, .13, .13, [0, H - .35, 0], m), caja(1.3, .11, .11, [0, H - .85, 0], m), ...[-.8, -.3, .3, .8].map(x => cil(.04, .14, [x, H - .22, 0], { color: '#e8e4d8', esp: .6 })), cil(.18, .5, [.3, H - 1.5, .18], { color: '#8a8c94', esp: .5 })] }); };
  A.cable = function (p0, p1, comba = .5, r = .018) { const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push([p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t - Math.sin(t * PI) * comba, p0[2] + (p1[2] - p0[2]) * t]); }
    return N({ malla: MA.tubo(pts, r, 5, { clave: 'cable|' + p0.join(',') + '|' + p1.join(',') + '|' + comba }), mat: { color: '#1a1a20' }, sinSombra: true }); };
  A.buzon = (o = {}) => N({ pos: o.pos, rot: o.rot, hijos: [caja(.09, 1.1, .09, [0, .55, 0], { color: '#ffffff', mapa: T.madera('#7a5a3a', 'buz') }), N({ malla: MA.capsula(.14, .14, .3, 16), pos: [0, 1.22, .15], rot: [PI / 2, 0, 0], mat: { color: o.color || '#2a4a8a', esp: .8, dureza: 60 } }), caja(.03, .18, .06, [.16, 1.35, .02], { color: '#e02020' })] });
  A.farola = (o = {}) => { const H = o.alto || 4.2; return N({ pos: o.pos, rot: o.rot, hijos: [cil(.07, H, [0, H / 2, 0], { color: '#24242c', esp: .5 }, .09), cil(.14, .3, [0, .15, 0], { color: '#24242c' }, .18), caja(.9, .07, .07, [.42, H - .05, 0], { color: '#24242c' }), N({ malla: MA.cilindro(.08, .26, .22, 16, true), pos: [.85, H - .18, 0], mat: { color: '#30303a', esp: .6 } }), esf(.13, [.85, H - .3, 0], { color: '#fff2c0', emision: o.luz == null ? .6 : o.luz }, [.15, .07, .15])] }); };


  // ---------------------------------------------------------------- OESTE: fachada con fronton falso, porche, pasarela; desierto
  T.rotulo = (texto, bg = '#2a1810', fg = '#f0d890', sub = '') => TX('rot|' + texto + bg + fg + sub, 1024, 256, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); const r = RNG(texto);
    ruido(g, w, h, 4000, .12, r); g.strokeStyle = mix(bg, '#000000', .5); g.lineWidth = 16; g.strokeRect(8, 8, w - 16, h - 16); g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(26, 26, w - 52, h - 52);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${texto.length > 10 ? 96 : 128}px Georgia, serif`; g.strokeStyle = mix(bg, '#000000', .6); g.lineWidth = 8; g.strokeText(texto, w / 2, sub ? h * .42 : h / 2 + 6); g.fillText(texto, w / 2, sub ? h * .42 : h / 2 + 6);
    if (sub) { g.font = '700 40px Georgia, serif'; g.fillText(sub, w / 2, h * .78); } });
  T.arena = (base = '#e0b070') => TX('arena' + base, 512, 512, (g, w, h) => { const r = RNG(11); g.fillStyle = base; g.fillRect(0, 0, w, h); mancha(g, w, h, 24, r, 'rgba(150,90,40,.18)'); mancha(g, w, h, 14, r, 'rgba(255,240,200,.2)');
    for (let i = 0; i < 600; i++) { const x = r() * w, y = r() * h, rr = 2 + r() * 5; g.fillStyle = mix(base, '#7a4a20', .25 + r() * .2); g.beginPath(); g.ellipse(x, y, rr, rr * .7, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(80,45,15,.45)'; g.lineWidth = 1; g.stroke(); g.fillStyle = 'rgba(255,240,200,.5)'; g.beginPath(); g.ellipse(x - rr * .2, y - rr * .25, rr * .4, rr * .25, 0, 0, 7); g.fill(); }
    ruido(g, w, h, 12000, .14, r); });
  A.fachadaOeste = function (o = {}) {
    const w = o.ancho || 5, hh = o.alto || 4.2, d = o.fondo || 6, col = o.color || '#b83a2a', blanco = { color: o.moldura || '#f2ead8', esp: .3 }, r = RNG('fo' + (o.semilla || 1)), h = [];
    const pared = { color: '#ffffff', mapa: T.tablas(col), repetir: [w / 3, hh / 2.4] }, maderaP = { color: '#ffffff', mapa: T.madera('#8a6040', 'porche'), repetir: [w / 2.5, 1] }, oscuro = { color: '#3a2414', mapa: T.madera('#4a3020', 'osc'), repetir: [1, 1] };
    h.push(caja(w, hh, d, [0, hh / 2, -d / 2], pared, { bisel: .02 }));
    const hf = hh + 1.3 + r() * .6, forma = o.forma || ['escalon', 'curva', 'recto'][Math.floor(r() * 3)], pts = [[-w / 2, 0], [w / 2, 0], [w / 2, hf - .3]];
    if (forma === 'escalon') pts.push([w * .32, hf - .3], [w * .32, hf + .2], [-w * .32, hf + .2], [-w * .32, hf - .3]); else if (forma === 'curva') { for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([w / 2 - t * w, hf - .3 + Math.sin(t * PI) * .7]); } pts.pop(); } else pts.push([w * .1, hf - .3], [0, hf + .15], [-w * .1, hf - .3]);
    pts.push([-w / 2, hf - .3]);
    h.push(N({ malla: MA.extrusion(pts, .16, 'frontOeste|' + w + '|' + hf.toFixed(2) + '|' + forma), pos: [0, 0, .08], mat: { color: '#ffffff', mapa: T.tablas(col), repetir: [w / 3, hf / 2.4] } }));
    h.push(caja(w + .3, .2, .3, [0, hf - .2, .16], blanco), caja(w + .1, .1, .22, [0, hh - .05, .16], blanco));
    for (const sg of [-1, 1]) h.push(caja(.18, hf - .3, .24, [sg * (w / 2 - .05), (hf - .3) / 2, .14], blanco));
    h.push(caja(w * .74, .8, .1, [0, hh + .45, .22], { color: '#ffffff', mapa: T.rotulo(o.rotulo || 'SALOON', o.colorRotulo || '#2a1810', '#f0d890'), emision: .1 }, { bisel: .02 }));
    // planta baja: escaparate + puerta; planta alta: ventanas
    h.push(A.ventana({ pos: [-w * .22, 1.55, .2], ancho: w * .3, alto: 1.7, marco: '#f2ead8', cristal: '#5a7a98', luz: .25, cortina: r() < .5 ? '#c8a060' : null }));
    h.push(N({ pos: [w * .2, 0, .2], hijos: [caja(1.1, 2.4, .08, [0, 1.2, -.04], oscuro), caja(1.35, .15, .14, [0, 2.45, 0], blanco), caja(.14, 2.5, .14, [-.62, 1.25, 0], blanco), caja(.14, 2.5, .14, [.62, 1.25, 0], blanco), caja(.4, .7, .02, [-.24, 1.65, .01], { color: '#7a98b8', esp: 1, emision: .2 }), caja(.4, .7, .02, [.24, 1.65, .01], { color: '#7a98b8', esp: 1, emision: .2 })] }));
    for (const x of [-w * .25, w * .25]) h.push(A.ventana({ pos: [x, hh - 1.25, .2], ancho: .8, alto: 1.1, marco: '#f2ead8', cristal: '#4a6a8a', luz: .3, contra: r() < .5 ? '#2a4a3a' : null }));
    // porche: pasarela de tablas, postes con zapatas, tejadillo, barandilla
    const pd = o.porche == null ? 2.2 : o.porche;
    if (pd) { h.push(caja(w + .3, .3, pd, [0, .15, pd / 2 + .1], maderaP), caja(w + .3, .06, .1, [0, .3, pd + .12], { color: '#4a3020' }));
      for (const x of [-w / 2 + .1, w / 2 - .1, ...(w > 4.5 ? [0] : [])]) h.push(caja(.18, 2.9, .18, [x, 1.75, pd - .05], { color: '#ffffff', mapa: T.madera('#8a6040', 'pos') }), caja(.6, .12, .18, [x, 3.08, pd - .05], { color: '#6a4628' }));
      h.push(caja(w + .5, .1, pd + .4, [0, 3.25, pd / 2], maderaP, { rot: [.1, 0, 0] }), caja(w + .5, .2, .08, [0, 3.1, pd + .2], blanco));
      if (o.barandilla !== false) { const L = w * .3; for (const sg of [-1, 1]) { const cx = sg * (w / 2 - L / 2 - .1); h.push(caja(L, .08, .08, [cx, 1.2, pd - .05], { color: '#6a4628' })); for (let i = 1; i < 6; i++) h.push(caja(.05, .85, .05, [cx - L / 2 + i * L / 6, .75, pd - .05], { color: '#6a4628' })); } }
      h.push(caja(1.4, .08, .08, [w * .2, .95, pd + .9], { color: '#6a4628' }), caja(.1, .95, .1, [w * .2 - .6, .48, pd + .9], { color: '#6a4628' }), caja(.1, .95, .1, [w * .2 + .6, .48, pd + .9], { color: '#6a4628' })); }   // atadero
    return N({ nombre: 'fachadaOeste', pos: o.pos, rot: o.rot, hijos: h });
  };
  A.barril = (o = {}) => N({ pos: o.pos, rot: o.rot, hijos: [N({ malla: MA.torno([[0, .9], [.3, .9], [.36, .45], [.3, 0], [0, 0]], 24, 'barril'), mat: { color: '#ffffff', mapa: T.madera('#8a5a30', 'barril'), repetir: [3, 1], esp: .1 } }), cil(.335, .05, [0, .22, 0], { color: '#3a3a40', esp: .6 }), cil(.335, .05, [0, .68, 0], { color: '#3a3a40', esp: .6 }), cil(.29, .02, [0, .9, 0], { color: '#ffffff', mapa: T.madera('#6a4428', 'tapa') })] });
  A.cactus = (o = {}) => { const s = o.alto || 1.8, m = { color: '#4a9a4a', esp: .1, envolver: .3 }; return N({ pos: o.pos, rot: o.rot, hijos: [N({ malla: MA.capsula(.2 * s / 1.8, .22 * s / 1.8, s * .9, 16), pos: [0, s, 0], mat: m }), N({ malla: MA.tubo([[0, s * .45, 0], [.4, s * .45, 0], [.42, s * .8, 0]], .11 * s / 1.8, 10, { clave: 'cacA' + s }), mat: m }), N({ malla: MA.tubo([[0, s * .55, 0], [-.35, s * .55, 0], [-.36, s * .75, 0]], .1 * s / 1.8, 10, { clave: 'cacB' + s }), mat: m })] }); };
  A.meseta = (o = {}) => { const w = o.ancho || 30, hh = o.alto || 9, r = RNG('mes' + (o.semilla || 1)), pts = [[-w / 2, 0]]; let x = -w / 2 + w * .1; pts.push([x - w * .03, hh * .6]); pts.push([x, hh]); for (let i = 0; i < 4; i++) { x += w * .18; pts.push([x, hh * (.92 + r() * .1)]); } pts.push([w / 2 - w * .08, hh * .95], [w / 2 - w * .02, hh * .45], [w / 2, 0]);
    return N({ pos: o.pos, rot: o.rot, malla: MA.extrusion(pts, o.fondo || 8, 'meseta|' + w + '|' + hh + '|' + (o.semilla || 1)), mat: { color: o.color || '#d07a4a', envolver: .3, esp: 0 } }); };

  // ---------------------------------------------------------------- CASTILLO: vidriera, estandarte, antorcha, brasero, cordon
  T.vidriera = () => TX('vidriera2', 256, 512, (g, w, h) => { const r = RNG(23), cs = ['#c82a2a', '#2a52c8', '#e8b820', '#2a8a4a', '#8a3ac0', '#e86a20', '#3aa0d0'], cx = w / 2, cy = 120, lead = '#16121c';   // vidriera: rombos grandes con plomo grueso, roseton con sol arriba
    g.fillStyle = lead; g.fillRect(0, 0, w, h); const s = 46;
    for (let j = -1; j < h / s * 2 + 2; j++) for (let i = -1; i < w / s + 2; i++) { const x = i * s + (j % 2) * s / 2, y = j * s / 2; if (Math.hypot(x - cx, y - cy) < 100) continue;
      const k = Math.floor(r() * cs.length), gr = g.createLinearGradient(x - s / 2, y - s / 2, x + s / 2, y + s / 2); gr.addColorStop(0, mix(cs[k], '#ffffff', .35)); gr.addColorStop(1, mix(cs[k], '#000000', .15)); g.fillStyle = gr;
      g.beginPath(); g.moveTo(x, y - s / 2 + 4); g.lineTo(x + s / 2 - 4, y); g.lineTo(x, y + s / 2 - 4); g.lineTo(x - s / 2 + 4, y); g.closePath(); g.fill(); }
    g.fillStyle = '#2a52c8'; g.beginPath(); g.arc(cx, cy, 96, 0, 7); g.fill();
    for (let i = 0; i < 16; i++) { const a0 = i / 16 * PI * 2, a1 = (i + 1) / 16 * PI * 2; g.fillStyle = i % 2 ? '#e8b820' : '#e86a20'; g.beginPath(); g.moveTo(cx + Math.cos(a0) * 50, cy + Math.sin(a0) * 50); g.arc(cx, cy, 92, a0, a1); g.lineTo(cx + Math.cos(a1) * 50, cy + Math.sin(a1) * 50); g.closePath(); g.fill(); }
    g.strokeStyle = lead; g.lineWidth = 6; for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * 46, cy + Math.sin(a) * 46); g.lineTo(cx + Math.cos(a) * 96, cy + Math.sin(a) * 96); g.stroke(); }
    g.beginPath(); g.arc(cx, cy, 96, 0, 7); g.stroke(); g.fillStyle = '#ffe060'; g.beginPath(); g.arc(cx, cy, 44, 0, 7); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(cx - 12, cy - 12, 14, 0, 7); g.fill();
    g.lineWidth = 10; g.beginPath(); g.moveTo(cx, 220); g.lineTo(cx, h); g.moveTo(0, 360); g.lineTo(w, 360); g.stroke();
    const vg = g.createLinearGradient(0, 0, w, 0); vg.addColorStop(0, 'rgba(0,0,0,.25)'); vg.addColorStop(.5, 'rgba(255,255,255,.08)'); vg.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = vg; g.fillRect(0, 0, w, h); });
  A.vidriera = (o = {}) => { const w = o.ancho || 1.4, hh = o.alto || 3.2, pts = [[-w / 2, 0], [w / 2, 0], [w / 2, hh - w / 2]]; for (let i = 1; i < 12; i++) { const a = i / 12 * PI; pts.push([Math.cos(a) * w / 2, hh - w / 2 + Math.sin(a) * w / 2]); } pts.push([-w / 2, hh - w / 2]);
    const marco = pts.map(([x, y]) => [x * 1.25, y < .01 ? -.2 : (y - (hh - w / 2)) * 1.25 + (hh - w / 2) + (y > hh - w / 2 ? 0 : 0)]);
    return N({ pos: o.pos, rot: o.rot, hijos: [N({ malla: MA.extrusion(marco, .5, 'vidM|' + w + '|' + hh), pos: [0, 0, .12], mat: { color: '#ffffff', mapa: T.piedra('#9a96a0'), repetir: [1, 2] } }),
      N({ malla: MA.extrusion(pts, .06, 'vidG|' + w + '|' + hh), pos: [0, 0, .4], mat: { color: '#ffffff', mapa: T.vidriera(), emision: o.luz == null ? .9 : o.luz, esp: .6 } })] }); };
  T.estandarte = (a = '#c82a2a', b = '#f4f0e8') => TX('estan' + a + b, 256, 512, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.fillRect(w * .36, 0, w * .28, h); const r = RNG(2); mancha(g, w, h, 6, r, 'rgba(0,0,0,.18)'); ruido(g, w, h, 3000, .1, r);
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(0,0,0,.25)'); gr.addColorStop(.3, 'rgba(0,0,0,0)'); gr.addColorStop(.7, 'rgba(255,255,255,.1)'); gr.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  A.estandarte = (o = {}) => { const w = o.ancho || 1.1, hh = o.alto || 3; return N({ pos: o.pos, rot: o.rot, hijos: [cil(.05, w + .3, [0, hh, 0], { color: '#3a2414' }, .05, { rot: [0, 0, PI / 2] }), esf(.08, [-(w + .3) / 2, hh, 0], { color: '#d8b040', esp: 1 }), esf(.08, [(w + .3) / 2, hh, 0], { color: '#d8b040', esp: 1 }),
    N({ malla: MA.extrusion([[-w / 2, 0], [0, .45], [w / 2, 0], [w / 2, hh - .05], [-w / 2, hh - .05]], .03, 'estan|' + w + '|' + hh), mat: { color: '#ffffff', mapa: T.estandarte(o.color, o.franja), esp: .1, envolver: .3 } })] }); };
  A.antorcha = (o = {}, t = 0) => { const f = 1 + Math.sin(t * 13 + (o.fase || 0)) * .08 + Math.sin(t * 7.3) * .05;
    return N({ pos: o.pos, rot: o.rot, hijos: [caja(.1, .3, .12, [0, 0, -.05], { color: '#2a2a30', esp: .5 }), N({ malla: MA.cilindro(.05, .035, .55, 10, true), pos: [0, .22, .14], rot: [.35, 0, 0], mat: { color: '#5a3a20' } }), N({ malla: MA.cilindro(.09, .06, .16, 12, true), pos: [0, .5, .24], rot: [.35, 0, 0], mat: { color: '#2a2a30', esp: .6 } }),
      N({ malla: MA.esfera(14), pos: [0, .7, .3], esc: [.11, .2 * f, .11], mat: { color: '#ff9a2a', emision: 1.6, tinta: false } }), N({ malla: MA.esfera(12), pos: [0, .66, .3], esc: [.06, .11 * f, .06], mat: { color: '#fff2a0', emision: 2, tinta: false } })] }); };
  A.brasero = (o = {}, t = 0) => { const h = [N({ malla: MA.torno([[0, .9], [.5, .95], [.45, .78], [.1, .7], [0, .7]], 24, 'brasero'), mat: { color: '#2a2a30', esp: .6, dureza: 40, dobleCara: true } })];
    for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; h.push(N({ malla: MA.tubo([[Math.cos(a) * .3, .75, Math.sin(a) * .3], [Math.cos(a) * .42, .35, Math.sin(a) * .42], [Math.cos(a) * .48, 0, Math.sin(a) * .48]], .03, 6, { clave: 'patab' + i }), mat: { color: '#2a2a30' } })); }
    const r = RNG('brasa'); for (let i = 0; i < 14; i++) { const a = r() * PI * 2, d = r() * .32; h.push(esf(.07 + r() * .04, [Math.cos(a) * d, .92, Math.sin(a) * d], { color: r() < .5 ? '#3a1a10' : '#ff8a2a', emision: r() < .5 ? .2 : 1.2 })); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + t * .7, d = .15 + (i % 2) * .12, fh = .35 + .15 * Math.sin(t * 11 + i * 2); h.push(N({ malla: MA.cilindro(.12, 0, 1, 10, true), pos: [Math.cos(a) * d, .95 + fh / 2, Math.sin(a) * d], esc: [1, fh, 1], mat: { color: i % 2 ? '#ffb020' : '#ff6a1a', emision: 1.6, alfa: .92, tinta: false } })); }
    return N({ pos: o.pos, rot: o.rot, hijos: h }); };
  A.cordon = (o = {}) => { const ps = o.postes || [[0, 0], [1.5, 0]], h = [], laton = { color: '#d8a838', esp: 1, dureza: 60 };
    ps.forEach(([x, z]) => h.push(cil(.035, .95, [x, .48, z], laton), cil(.16, .05, [x, .025, z], laton), esf(.06, [x, .98, z], laton)));
    for (let i = 0; i < ps.length - 1; i++) h.push(A.cable([ps[i][0], .9, ps[i][1]], [ps[i + 1][0], .9, ps[i + 1][1]], .22, .025)); h.forEach(n => { if (n.mat && n.mat.color === '#1a1a20') n.mat = { color: '#a81828', esp: .4 }; });
    return N({ pos: o.pos, hijos: h }); };
  // ---------------------------------------------------------------- NUBES pintadas (2D, horneadas una vez, con contorno)
  const NUB = new Map();
  function nube(sem, w) { const k = sem + '|' + w; if (NUB.has(k)) return NUB.get(k); const r = RNG('nub' + sem), cv = document.createElement('canvas'), H = w * .5; cv.width = w; cv.height = H; const g = cv.getContext('2d');
    const bolas = []; const n = 6 + Math.floor(r() * 4); for (let i = 0; i < n; i++) { const t = i / (n - 1), rr = w * (.1 + .1 * Math.sin(t * PI) + r() * .05); bolas.push([w * (.14 + t * .72), H * .72 - rr * .55 - Math.sin(t * PI) * H * .12 + r() * H * .05, rr]); }
    const pinta = (ex, col) => { g.fillStyle = col; g.beginPath(); for (const [x, y, rr] of bolas) { g.moveTo(x + rr + ex, y); g.arc(x, y, rr + ex, 0, PI * 2); } g.fill(); g.fillRect(w * .14, H * .62, w * .72, H * .14 + ex); };
    pinta(4, '#2a3a5a'); pinta(0, '#ffffff');
    g.save(); g.beginPath(); for (const [x, y, rr] of bolas) { g.moveTo(x + rr, y); g.arc(x, y, rr, 0, PI * 2); } g.rect(w * .14, H * .62, w * .72, H * .14); g.clip();
    const gr = g.createLinearGradient(0, H * .3, 0, H * .78); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(150,175,215,.75)'); g.fillStyle = gr; g.fillRect(0, 0, w, H);
    for (const [x, y, rr] of bolas) { const hg = g.createRadialGradient(x - rr * .3, y - rr * .4, 0, x - rr * .3, y - rr * .4, rr * .8); hg.addColorStop(0, 'rgba(255,255,255,.9)'); hg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = hg; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    g.restore(); NUB.set(k, cv); return cv; }
  // NUBES suaves (como las referencias): cumulos de base plana, sin contorno, panza azulada; y nubes alargadas finas
  function nubeSuave(sem, w, tipo) { const k = 's' + sem + '|' + w + '|' + tipo; if (NUB.has(k)) return NUB.get(k); const r = RNG('nbs' + sem), cv = document.createElement('canvas'), H = Math.round(w * (tipo === 'plana' ? .28 : .5)); cv.width = w; cv.height = H; const g = cv.getContext('2d');
    const base = H * (tipo === 'plana' ? .62 : .8), bolas = [], n = tipo === 'plana' ? 7 : 8 + Math.floor(r() * 6);
    for (let i = 0; i < n; i++) { const t = (i + .5) / n, rr = tipo === 'plana' ? w * (.05 + .05 * Math.sin(t * PI) + r() * .02) : w * (.06 + .08 * Math.pow(Math.sin(t * PI), 1.4) + r() * .03); bolas.push([w * (.1 + t * .8) + (r() - .5) * w * .04, base - rr * (tipo === 'plana' ? .35 : .4) - r() * rr * .25, rr]); }
    if (tipo !== 'plana') for (let i = 0; i < 4; i++) { const b = bolas[1 + Math.floor(r() * (n - 2))]; bolas.push([b[0] + (r() - .5) * b[2], b[1] - b[2] * (.5 + r() * .3), b[2] * (.5 + r() * .25)]); }
    if (tipo === 'plana') { bolas.length = 0; const m = 4 + Math.floor(r() * 3); for (let i = 0; i < m; i++) { const t = (i + .5) / m, rx = w * (.16 + .14 * Math.sin(t * PI) + r() * .05); bolas.push([w * (.18 + t * .64) + (r() - .5) * w * .06, base - rx * (.1 + r() * .1), rx, .22 + r() * .12]); } }
    const forma = (ex = 0) => { g.beginPath(); for (const [x, y, rr, f] of bolas) { g.moveTo(x + rr + ex, y); g.ellipse(x, y, rr + ex, (rr + ex) * (f || 1), 0, 0, PI * 2); } };
    g.save(); g.beginPath(); g.rect(0, 0, w, base); g.clip(); g.filter = 'blur(' + Math.max(1, w / 260) + 'px)';
    const gr = g.createLinearGradient(0, base - w * .3, 0, base); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.55, '#f2f6fc'); gr.addColorStop(1, '#a9bcdc'); g.fillStyle = gr; forma(); g.fill();
    g.filter = 'none';
    for (const [x, y, rr0, f] of bolas) { const rr = rr0 * (f || 1); const sg = g.createRadialGradient(x + rr * .35, y + rr * .45, 0, x + rr * .35, y + rr * .45, rr); sg.addColorStop(0, f ? 'rgba(140,160,205,0)' : 'rgba(140,160,205,.14)'); sg.addColorStop(1, 'rgba(140,160,205,0)'); g.fillStyle = sg; forma(); g.save(); g.clip(); g.fillRect(x - rr, y - rr, rr * 2.4, rr * 2.4); g.restore();
      const hg = g.createRadialGradient(x - rr * .35, y - rr * .45, 0, x - rr * .35, y - rr * .45, rr * .75); hg.addColorStop(0, f ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.9)'); hg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = hg; g.save(); forma(); g.clip(); g.fillRect(x - rr * 1.2, y - rr * 1.3, rr * 2, rr * 2); g.restore(); }
    // matices: manchas azuladas suaves dentro de la nube (zonas en sombra), brillos calidos arriba y bordes deshilachados
    g.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 18; i++) { const sh = i < 8, x = w * (.15 + r() * .7), y = sh ? base - H * (.03 + r() * .12) : base - H * (.2 + r() * .4), rr = w * (.04 + r() * .07), gg = g.createRadialGradient(x, y, 0, x, y, rr);
      gg.addColorStop(0, sh ? `rgba(150,168,210,${.06 + r() * .08})` : `rgba(255,252,245,${.25 + r() * .3})`); gg.addColorStop(1, sh ? 'rgba(150,168,210,0)' : 'rgba(255,252,245,0)'); g.fillStyle = gg; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    g.globalCompositeOperation = 'source-over';
    g.filter = 'blur(' + Math.max(2, w / 120) + 'px)';
    for (let i = 0; i < (tipo === 'plana' ? 5 : 3); i++) { const lado = r() < .5 ? -1 : 1, x = w * (.5 + lado * (.3 + r() * .15)), y = base - H * (.05 + r() * .15); g.fillStyle = `rgba(250,252,255,${.18 + r() * .2})`; g.beginPath(); g.ellipse(x, y, w * (.08 + r() * .12), H * (.02 + r() * .03), (r() - .5) * .15, 0, PI * 2); g.fill(); }
    g.filter = 'none';
    g.restore(); NUB.set(k, cv); return cv; }
  /* Cielo de las referencias: degradado azul intenso, bruma clara en el horizonte (hy = altura del horizonte en 0..1), cumulos y una fila de nubes bajas. */
  A.cieloRef = function (ctx, W, H, o = {}) { const hy = o.hy == null ? .5 : o.hy, t = o.t || 0, r = RNG('cielo' + (o.semilla || 1));
    const g = ctx.createLinearGradient(0, 0, 0, H * hy); g.addColorStop(0, o.arriba || '#0f5ad8'); g.addColorStop(.55, o.medio || '#3f8ef0'); g.addColorStop(1, o.horizonte || '#d9eeff'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (o.sol !== false) { const [sx, sy] = o.sol || [.35, .3], gx = sx * W, gy = sy * H * hy / .5, sg = ctx.createRadialGradient(gx, gy, 0, gx, gy, W * .7); sg.addColorStop(0, 'rgba(255,255,255,.35)'); sg.addColorStop(.35, 'rgba(220,240,255,.12)'); sg.addColorStop(1, 'rgba(220,240,255,0)'); ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H * hy + 2);
      const ry = ctx.createLinearGradient(gx - W * .06, 0, gx + W * .06, 0); ry.addColorStop(0, 'rgba(255,255,255,0)'); ry.addColorStop(.5, 'rgba(255,255,255,.1)'); ry.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = ry; ctx.fillRect(gx - W * .06, gy, W * .12, H * hy - gy); }   // halo del sol y un rayo de luz
    const lista = o.nubes || [{ x: .25, y: .5, ancho: .6, tipo: 'plana', alfa: .92 }, { x: .85, y: .3, ancho: .62, tipo: 'plana', alfa: .95 }, { x: .5, y: .2, ancho: .3, tipo: 'plana', alfa: .75 }, { x: .1, y: .72, ancho: .4, alfa: .85 }];
    for (const [i, n] of lista.entries()) { const cv = nubeSuave((o.semilla || 1) * 10 + i, Math.round(n.ancho * W), n.tipo || 'cumulo'); ctx.globalAlpha = n.alfa || 1; ctx.drawImage(cv, ((n.x * W + (n.vel || 5) * t) % (W + cv.width)) - cv.width / 2, n.y * H * hy / .5 - cv.height * .8); }
    for (let i = 0; i < (o.bajas == null ? 9 : o.bajas); i++) { const cv = nubeSuave(900 + i + (o.semilla || 1) * 50, Math.round(W * (.18 + r() * .2)), r() < .5 ? 'plana' : 'cumulo'); ctx.globalAlpha = .75; ctx.drawImage(cv, r() * W * 1.1 - cv.width * .5 + t * 2, H * hy - cv.height * (.75 + r() * .5)); }
    ctx.globalAlpha = 1; const bz = ctx.createLinearGradient(0, H * hy - H * .06, 0, H * hy + H * .02); bz.addColorStop(0, 'rgba(235,245,255,0)'); bz.addColorStop(1, 'rgba(235,245,255,.75)'); ctx.fillStyle = bz; ctx.fillRect(0, H * hy - H * .06, W, H * .08); };

  /* ARBOL PINTADO en una lamina (fondo y planos medios): copa de cientos de pinceladas de hoja con luz de arriba-izquierda, tronco y ramas.
     tipo 'frondoso' | 'pino' | 'alto' (alamo). La lamina se orienta a la camara con A.mirar(lista, cam). */
  const ARB = new Map();
  function texArbol(sem, tipo, verde) { const k = sem + '|' + tipo + '|' + verde; if (ARB.has(k)) return ARB.get(k);
    const cv = V.textura('atr_arbolP' + k, 512, 640, (g, w, h) => { const r = RNG('ap' + k), cb = verde || (tipo === 'pino' ? '#3a7a4a' : (sem % 3 === 0 ? '#5aa83a' : sem % 3 === 1 ? '#4c9a30' : '#68b040'));
      g.clearRect(0, 0, w, h); g.save(); g.translate(0, h); g.scale(1, -1);   // dibujo con y hacia abajo, base en y = h
      const cx = w / 2, tron = '#5a4030', cop = [], hojas = [];
      if (tipo === 'pino') { g.fillStyle = tron; g.fillRect(cx - 7, h * .78, 14, h * .22);
        for (let i = 0; i < 3200; i++) { const y = h * (.03 + r() * .82), t = (y - h * .03) / (h * .82), half = w * .38 * Math.pow(t, .9) * (.75 + .25 * Math.sin(t * 40 + r())), x = cx + (r() * 2 - 1) * half; hojas.push([x, y, 6 + r() * 8, (x - cx) / (half + 1) * -.5 + (1 - t) * .6 + (r() - .5) * .6]); } }
      else { const alto = tipo === 'alto', cy = h * (alto ? .36 : .4), rx = w * (alto ? .26 : .38), ry = h * (alto ? .33 : .28), nC = alto ? 14 : 18;
        for (let i = 0; i < nC; i++) { const a = r() * PI * 2, d = Math.sqrt(r()) * .78; cop.push([cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, w * (alto ? .1 : .12) * (.7 + r() * .5)]); }
        g.strokeStyle = tron; g.lineCap = 'round'; const tY = cy + ry * .5; g.lineWidth = w * .045; g.beginPath(); g.moveTo(cx, h); g.quadraticCurveTo(cx + (r() - .5) * 20, (h + tY) / 2, cx, tY); g.stroke();
        for (const [x, y] of cop) { g.lineWidth = 3 + r() * 5; g.beginPath(); g.moveTo(cx, tY + 10); g.quadraticCurveTo((cx + x) / 2 + (r() - .5) * 30, (tY + y) / 2 + 20, x, y); g.stroke(); }
        for (const [x0, y0, R] of cop) for (let i = 0; i < 420; i++) { const a = r() * PI * 2, d = Math.sqrt(r()) * R * 1.05, x = x0 + Math.cos(a) * d, y = y0 + Math.sin(a) * d * .9;
          const nx = (x - x0) / R, ny = (y - y0) / R, gx = (x - cx) / rx, gy = (y - cy) / ry; hojas.push([x, y, 6 + r() * 9, (-nx * .5 - ny * .7) * .6 + (-gx * .35 - gy * .55) * .5 + (r() - .5) * .45]); } }
      hojas.sort((a, b) => a[3] - b[3]);
      const osc = mix(cb, '#0c2a10', .5), med = mix(cb, '#9ae050', .12), luz = mix(cb, '#e4f890', .6);
      for (const [x, y, s, l] of hojas) { const L = Math.max(-1, Math.min(1, l)); g.fillStyle = L < 0 ? mix(osc, med, L + 1) : mix(med, luz, L); g.save(); g.translate(x, y); g.rotate(r() * PI); g.beginPath(); g.ellipse(0, 0, s, s * .55, 0, 0, PI * 2); g.fill(); g.restore(); }
      g.restore(); });
    ARB.set(k, cv); return cv; }
  A.arbolPlano = function (o = {}) { const tipo = o.tipo || 'frondoso', H = o.alto || 7, Wd = H * (tipo === 'pino' ? .55 : tipo === 'alto' ? .6 : .85), sem = (o.semilla || 1) % (o.variantes || 6);
    const q = MA.cache('laminaArbol', () => { const m = MA.parametrica(1, 1, (u, v) => [u - .5, v, 0], { clave: 'laminaArbol0' }); const nor = new Float32Array(m.nor.length); for (let i = 0; i < nor.length; i += 3) nor[i + 1] = 1; return Object.assign({}, m, { nor }); });
    return N({ nombre: 'arbolPlano', pos: o.pos, rot: [0, 0, 0], esc: [Wd, H * 1.0, 1], malla: q, sinSombra: o.sombra !== true, mat: { color: o.tinte || '#ffffff', mapa: texArbol(sem, tipo, o.color), corte: .5, dobleCara: true, envolver: .6, esp: 0, borde: 0, tinta: false } }); };
  A.mirar = function (lista, cam) { const p = cam.pos; (function rec(ns) { for (const n of ns) { if (!n) continue; if (n.nombre === 'arbolPlano' && n.pos) n.rot = [0, Math.atan2(p[0] - n.pos[0], p[2] - n.pos[2]), 0]; if (n.hijos) rec(n.hijos); } })(lista); };

  /* MURO de hormigon de autopista (paneles con juntas y pilares), de desde a hasta en XZ */
  T.hormigon = (base = '#e4e0d4') => TX('horm' + base, 512, 512, (g, w, h) => { const r = RNG(41); g.fillStyle = base; g.fillRect(0, 0, w, h); ruido(g, w, h, 9000, .05, r);
    for (let i = 0; i < 40; i++) { const x = r() * w, gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(90,85,70,${.04 + r() * .06})`); g.fillStyle = gr; g.fillRect(x, h * r() * .4, 6 + r() * 30, h); }
    g.fillStyle = 'rgba(70,66,58,.35)'; for (let y = 0; y < h; y += h / 4) g.fillRect(0, y, w, 2); g.fillStyle = 'rgba(255,255,255,.25)'; for (let y = 2; y < h; y += h / 4) g.fillRect(0, y, w, 1); });
  A.muro = function (o = {}) { const [ax, az] = o.desde, [bx, bz] = o.hasta, L = Math.hypot(bx - ax, bz - az), al = o.alto || 3.4, ry = Math.atan2(bx - ax, bz - az), h = [], mt = { color: '#ffffff', mapa: T.hormigon(o.color), repetir: [L / 4, 1], esp: .05, envolver: .2 };
    h.push(caja(.18, al, L, [0, al / 2, 0], mt, { bisel: 0 }));
    for (let d = -L / 2; d <= L / 2; d += 4) h.push(caja(.36, al + .12, .34, [0, (al + .12) / 2, d], { color: '#d6d2c6', esp: .05 }, { bisel: .02 }));
    return N({ nombre: 'muro', pos: [(ax + bx) / 2, 0, (az + bz) / 2], rot: [0, ry, 0], hijos: h }); };

  A.nubes = function (ctx, W, H, lista, t = 0) { for (const n of lista) { const cv = nube(n.semilla || 1, Math.round(n.ancho || 300)); ctx.drawImage(cv, ((n.x + (n.vel || 6) * t) % (W + cv.width)) - cv.width * .5, n.y - cv.height / 2); } };
  A.cielo = function (ctx, W, H, arriba = '#2f7fe0', horizonte = '#bfe2ff', hy = .55) { const g = ctx.createLinearGradient(0, 0, 0, H * hy); g.addColorStop(0, arriba); g.addColorStop(1, horizonte); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); };
})(window.VE = window.VE || {});
