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

  // ---------------------------------------------------------------- COCHE
  // seccion superelipse (forma de caja redondeada) a lo largo de Z
  function anillo(z, hw, y0, y1, n = 4, np = 28, estrecha = 0) {
    const o = []; for (let i = 0; i < np; i++) { const a = i / np * PI * 2, c = Math.cos(a), s = Math.sin(a), ex = 2 / n;
      const sy = Math.sign(s) * Math.pow(Math.abs(s), ex), sx = Math.sign(c) * Math.pow(Math.abs(c), ex), yy = (y0 + y1) / 2 + sy * (y1 - y0) / 2;
      o.push([sx * hw * (1 - estrecha * (sy * .5 + .5)), yy, z]); } return o;
  }
  const interp = (tab, z) => { for (let i = 0; i < tab.length - 1; i++) { const [za, va] = tab[i], [zb, vb] = tab[i + 1]; if (z <= za && z >= zb) { const u = (z - za) / (zb - za), e = u * u * (3 - 2 * u); return va + (vb - va) * e; } } return z > tab[0][0] ? tab[0][1] : tab[tab.length - 1][1]; };
  const RUEDA = (x, z, R, mat) => { const ry = x < 0 ? PI : 0, h = [
      N({ malla: MA.toro(R * .7, R * .3, 40, 16), pos: [0, 0, 0], rot: [0, 0, PI / 2], mat: { color: '#1c1c22', esp: .25, dureza: 20 } }),
      cil(R * .62, R * .5, [0, 0, 0], { color: '#262630' }, R * .62, { rot: [0, 0, PI / 2] }),
      cil(R * .5, .02, [.12 * R + R * .2, 0, 0], { color: mat.llanta, esp: 1, dureza: 70 }, R * .5, { rot: [0, 0, PI / 2] }),
      cil(R * .14, .05, [.14 * R + R * .22, 0, 0], { color: '#9aa0aa', esp: 1, dureza: 60 }, R * .1, { rot: [0, 0, PI / 2] })];
    for (let k = 0; k < 5; k++) { const a = k / 5 * PI * 2; h.push(caja(.02, R * .36, R * .09, [R * .38, Math.cos(a) * R * .27, Math.sin(a) * R * .27], { color: '#d8dce4', esp: 1, dureza: 60 }, { rot: [a, 0, 0], bisel: .005 })); }
    return N({ pos: [x, R, z], rot: [0, ry, 0], hijos: h }); };
  A.coche = function (o = {}) {
    const col = o.color || '#d8262a', tipo = o.tipo || 'turismo', L = tipo === 'ranchera' ? 4.7 : 4.3, hw = tipo === 'ranchera' ? .9 : .88, R = tipo === 'ranchera' ? .4 : .36;
    const pint = { color: col, esp: .9, dureza: 90, envolver: .15, borde: .6 }, cristal = { color: '#1c2638', esp: 1, dureza: 120, borde: .9, colorBorde: '#9ad0ff' }, negro = { color: '#18181e', esp: .3 };
    const zf = L / 2, k = 'coche|' + tipo;
    // carroceria: altura del borde superior (cintura) y del inferior a lo largo del coche
    const top = tipo === 'deportivo' ? [[zf, .58], [zf - .25, .78], [zf - .9, .86], [-zf + .9, .9], [-zf + .2, .86], [-zf, .62]] : [[zf, .62], [zf - .25, .86], [zf - 1.0, .95], [-zf + .5, 1.0], [-zf + .1, .92], [-zf, .66]];
    const bot = [[zf, .34], [zf - .3, .26], [-zf + .3, .26], [-zf, .36]], anc = [[zf, hw * .86], [zf - .45, hw], [-zf + .45, hw], [-zf, hw * .9]];
    const secs = []; for (let i = 0; i <= 22; i++) { const z = zf - i / 22 * L; secs.push(anillo(z, interp(anc, z), interp(bot, z), interp(top, z), 5, 32)); }
    const cuerpo = N({ malla: MA.loft(secs, k + '|cuerpo'), mat: pint });
    // habitaculo (cristal) y techo
    const zc0 = tipo === 'deportivo' ? zf - 1.3 : zf - 1.25, zc1 = tipo === 'ranchera' ? -zf + .45 : -zf + 1.05, yb = interp(top, 0) - .04, yr = tipo === 'deportivo' ? 1.2 : (tipo === 'ranchera' ? 1.52 : 1.42);
    const prof = [[zc0, yb + .02], [zc0 - .65, yr], [zc1 + (tipo === 'ranchera' ? .15 : .55), yr], [zc1, yb + .02]];
    const sc = []; for (let i = 0; i <= 14; i++) { const z = zc0 - i / 14 * (zc0 - zc1); sc.push(anillo(z, hw * .86, yb - .05, interp(prof, z), 6, 28, .16)); }
    const vidrio = N({ malla: MA.loft(sc, k + '|cabina'), mat: cristal });
    const zt0 = zc0 - .7, zt1 = zc1 + (tipo === 'ranchera' ? .2 : .6), techo = caja(hw * 1.5, .07, zt0 - zt1, [0, yr + .005, (zt0 + zt1) / 2], pint, { bisel: .03 });
    const h = [cuerpo, vidrio, techo];
    // montantes (pilares) del color de la carroceria
    for (const sg of [-1, 1]) { const xp = sg * hw * .74;
      h.push(caja(.06, .5, .07, [xp, (yb + yr) / 2, zc0 - .33], pint, { rot: [-.85, 0, 0], bisel: .015 }), caja(.06, yr - yb, .09, [xp * 1.02, (yb + yr) / 2, (zt0 + zt1) / 2 - .2], pint, { bisel: .015 }),
        caja(.06, .5, .07, [xp, (yb + yr) / 2, zc1 + .27], pint, { rot: [tipo === 'ranchera' ? .1 : .8, 0, 0], bisel: .015 }));
      // lineas de puertas, manillas, retrovisor, faldon
      const xs = sg * (hw + .003); h.push(caja(.012, .5, .015, [xs, .62, zf - 1.3], negro, { bisel: 0 }), caja(.012, .5, .015, [xs, .62, -.15], negro, { bisel: 0 }), caja(.012, .015, 1.2, [xs, .9, zf - 1.9], negro, { bisel: 0 }));
      h.push(caja(.03, .04, .16, [sg * (hw + .01), .82, zf - 1.5], { color: '#c8ccd4', esp: 1 }), caja(.03, .04, .16, [sg * (hw + .01), .82, -.35], { color: '#c8ccd4', esp: 1 }));
      h.push(N({ pos: [sg * (hw + .06), yb + .05, zc0 - .05], hijos: [caja(.05, .1, .14, [0, 0, 0], pint, { bisel: .02 }), caja(.01, .08, .12, [sg * .028, 0, 0], { color: '#bcd8ff', esp: 1, emision: .2 }, { bisel: 0 })] }));
      h.push(caja(.04, .1, L * .55, [sg * (hw - .01), .3, 0], negro, { bisel: .02 })); }
    // frontal y trasera: faros, rejilla, parachoques, matricula, pilotos
    const fz = zf - .02, faro = { color: '#fff6d8', emision: o.faros == null ? .9 : o.faros, esp: 1, dureza: 80 };
    for (const sg of [-1, 1]) { h.push(N({ malla: MA.esfera(20), pos: [sg * hw * .62, .7, fz - .04], esc: [.2, .085, .06], mat: faro }), N({ malla: MA.esfera(16), pos: [sg * hw * .62, .7, fz - .07], esc: [.23, .105, .06], mat: negro }));
      h.push(N({ malla: MA.esfera(16), pos: [sg * hw * .68, .76, -zf + .04], esc: [.18, .07, .05], mat: { color: '#e01818', emision: .7, esp: 1 } })); }
    h.push(caja(hw * .8, .13, .04, [0, .6, fz + .01], { color: '#14141a', esp: .5 }, { bisel: .02 }), caja(hw * 2.02, .14, .22, [0, .36, fz - .03], { color: tipo === 'ranchera' ? '#b8bcc4' : '#202028', esp: .6 }, { bisel: .06 }),
      caja(hw * 2.02, .14, .22, [0, .38, -zf + .03], { color: tipo === 'ranchera' ? '#b8bcc4' : '#202028', esp: .6 }, { bisel: .06 }), caja(.42, .12, .02, [0, .55, -zf - .01], { color: '#f4f0e0' }, { bisel: .01 }));
    if (tipo === 'ranchera') for (const sg of [-1, 1]) h.push(caja(.03, .26, L * .62, [sg * (hw + .01), .6, -.1], { color: '#7a4a24', mapa: T.madera('#8a5a30', 'r'), repetir: [3, 1] }, { bisel: .01 }));
    // ruedas
    const mr = { llanta: o.llanta || (tipo === 'deportivo' ? '#c8ccd4' : '#d8dce4') }, wz = L / 2 - .82;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) h.push(RUEDA(sx * (hw - .06), sz * wz, R, mr));
    // arcos de rueda (sombra)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) h.push(cil(R * 1.12, .12, [sx * (hw - .03), R, sz * wz], { color: '#0c0c10' }, R * 1.12, { rot: [0, 0, PI / 2], seg: 28 }));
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
    for (let i = 0; i < 26; i++) { const x = 10 + r() * (w - 20), hh = h * (.45 + r() * .55), cv = (r() - .5) * 60, wb = 7 + r() * 7, c1 = mix(col, '#2a6a14', .2 + r() * .2), c2 = mix(col, '#e8ff9a', .15 + r() * .35);
      const gr = g.createLinearGradient(0, h, 0, h - hh); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.strokeStyle = mix(col, '#1a4a0c', .55); g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x - wb / 2, h); g.quadraticCurveTo(x - wb * .3 + cv * .3, h - hh * .55, x + cv, h - hh); g.quadraticCurveTo(x + wb * .3 + cv * .3, h - hh * .55, x + wb / 2, h); g.closePath(); g.fill(); g.stroke(); } });
  A.cesped = function (o = {}) {
    const x0 = o.x0 ?? -4, x1 = o.x1 ?? 4, z0 = o.z0 ?? -4, z1 = o.z1 ?? 2, dens = o.densidad || 6, al = o.alto || .32, col = o.color || '#5cb83a', sem = o.semilla || 1, r = RNG('ces' + sem);
    const n = Math.round((x1 - x0) * (z1 - z0) * dens), partes = [], q = MA.parametrica(1, 1, (u, v) => [u - .5, v, 0], { clave: 'cardBrizna' });
    for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0), s = al * (.7 + r() * .6), a = r() * PI;
      for (let k = 0; k < 2; k++) partes.push({ malla: q, m: M4.mul(M4.tras(x, 0, z), M4.mul(M4.rotY(a + k * PI / 2), M4.esc(s * 1.3, s, 1))) }); }
    const clave = ['ces', x0, x1, z0, z1, dens, al, sem].join('|');
    const m = MA.fusionar(partes, clave); if (!m.__arriba) { for (let i = 0; i < m.nor.length; i += 3) { m.nor[i] = 0; m.nor[i + 1] = 1; m.nor[i + 2] = 0; } m.__arriba = true; }   // luz como la del suelo
    return N({ nombre: 'cesped', malla: m, mat: { color: '#ffffff', mapa: texBrizna(col), corte: .5, dobleCara: true, envolver: .3, esp: 0, borde: 0, tinta: false }, sinSombra: true });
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
  A.nubes = function (ctx, W, H, lista, t = 0) { for (const n of lista) { const cv = nube(n.semilla || 1, Math.round(n.ancho || 300)); ctx.drawImage(cv, ((n.x + (n.vel || 6) * t) % (W + cv.width)) - cv.width * .5, n.y - cv.height / 2); } };
  A.cielo = function (ctx, W, H, arriba = '#2f7fe0', horizonte = '#bfe2ff', hy = .55) { const g = ctx.createLinearGradient(0, 0, 0, H * hy); g.addColorStop(0, arriba); g.addColorStop(1, horizonte); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); };
})(window.VE = window.VE || {});
