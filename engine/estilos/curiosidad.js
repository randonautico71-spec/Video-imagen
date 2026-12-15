/* VE.cur — TIPO CURIOSIDAD (estilo de la referencia @ricksclips3000): personajes 2D (VE.bicho) DENTRO de lugares 3D con luz (VE.vol + VE.vol.atrezo),
   contorno de tinta, desenfoque por profundidad, camara siempre en movimiento y subtitulo de una palabra.
   Uso en escenas.js:
     const r = VE.cur.lugar(esc, 'oeste', t, { plano: 'general'|'medio'|'primer', personajes: [{ x, z, o: { cuerpo, pelo, exp, sombrero, camina, habla: ctx.voz(ctx.tg), gesto, tg } }],
                                              mov: { tipo: 'empuje'|'alejar'|'paneo'|'subida'|'bajada'|'orbita', k: ctx.p }, foco: [x, z], camara: { pos, mira, fov }, objetos: [nodos 3D], tinta: true|false });
     r.cam -> camara usada (para anclar grafismos con V.proyectar)
   Lugares: VE.cur.lugares() (oficina, neon, maquinas, oeste, castillo, saloon, premios, barrio, carretera, taller). Revision: demo/lugares.html?lugar=...
   Personajes por defecto de cada lugar = reparto de muestra (si no se pasan 'personajes'). Cada lugar se escribe aqui con piezas de VE.vol/atrezo; un tema nuevo = un lugar nuevo. */
(function (VE) {
'use strict';
const V = VE.vol, B = VE.bicho, PI = Math.PI, AT = V.atrezo;
let esc = null, c = null, W = 0, H = 0, O = {}, ULT = null;
const qp = k => (O.q && O.q.get && O.q.get(k) != null) ? O.q.get(k) : (O[k] != null && typeof O[k] !== 'object' ? String(O[k]) : null);   // opciones de la llamada (o de la URL en la demo)
const plano = () => O.plano || qp('plano') || 'general';
const hexv = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), rgb = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const A = hexv(a), Bv = hexv(b); return rgb(A.map((v, i) => v + (Bv[i] - v) * t)); };
const RND = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const TX = (k, w, h, fn) => V.textura('cur_' + k, w, h, (g, w2, h2, cv) => { cv.repetirV = true; g.translate(0, h2); g.scale(1, -1); fn(g, w2, h2); });
const N = V.nodo, M = V.malla;
const caja = (w, h, d, pos, mat, o = {}) => N(Object.assign({ malla: M.caja(w, h, d, o.bisel == null ? 0.015 : o.bisel, o.seg || 2), pos, mat: Object.assign({ borde: 0 }, mat) }, o.rot ? { rot: o.rot } : {}));
const cil = (r, h, pos, mat, r2, o = {}) => N(Object.assign({ malla: M.cilindro(r, r2 == null ? r : r2, h, 24, true), pos, mat: Object.assign({ borde: 0 }, mat) }, o.rot ? { rot: o.rot } : {}));
const esf = (r, pos, mat, sc) => N({ malla: M.esfera(20), pos, esc: sc || r, mat: Object.assign({ borde: 0 }, mat) });

// ------------------------------------------------------------------ texturas (pintadas por codigo)
const ruido = (g, w, h, n, a, r) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '0,0,0'},${a * r()})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); } };
const mancha = (g, w, h, n, r, col = 'rgba(0,0,0,.08)') => { for (let i = 0; i < n; i++) { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); g.save(); g.translate(r() * w, r() * h); g.scale(30 + r() * 120, 20 + r() * 80); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); } };
const ladrillos = (k, base, w = 1024, h = 512, bh = 44, bw = 96) => TX('lad_' + k, w, h, (g) => { const r = RND(7); g.fillStyle = mix(base, '#ffffff', .3); g.fillRect(0, 0, w, h);
  for (let y = 0, row = 0; y < h; y += bh, row++) for (let x = -(row % 2) * bw / 2; x < w; x += bw) { const sh = (r() - .5) * .2; g.fillStyle = mix(base, sh > 0 ? '#ffffff' : '#000000', Math.abs(sh)); g.fillRect(x + 3, y + 3, bw - 6, bh - 6);
    const hl = g.createLinearGradient(0, y, 0, y + bh); hl.addColorStop(0, 'rgba(255,255,255,.3)'); hl.addColorStop(.25, 'rgba(255,255,255,0)'); hl.addColorStop(.8, 'rgba(0,0,0,0)'); hl.addColorStop(1, 'rgba(0,0,0,.22)'); g.fillStyle = hl; g.fillRect(x + 3, y + 3, bw - 6, bh - 6); }
  mancha(g, w, h, 18, r, 'rgba(40,30,10,.12)'); ruido(g, w, h, 2500, .12, r); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const moqueta = (k, base, trazo, rombo) => TX('moq_' + k, 512, 512, (g) => { const r = RND(3); g.fillStyle = base; g.fillRect(0, 0, 512, 512); ruido(g, 512, 512, 7000, .1, r);
  if (rombo) { g.strokeStyle = trazo; g.lineWidth = 6; for (let y = -64; y < 600; y += 128) for (let x = -64; x < 600; x += 128) { g.beginPath(); g.moveTo(x + 64, y); g.lineTo(x + 128, y + 64); g.lineTo(x + 64, y + 128); g.lineTo(x, y + 64); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(x + 64, y + 26); g.lineTo(x + 102, y + 64); g.lineTo(x + 64, y + 102); g.lineTo(x + 26, y + 64); g.closePath(); g.globalAlpha = .5; g.stroke(); g.globalAlpha = 1; g.fillStyle = trazo; g.beginPath(); g.arc(x + 64, y + 64, 9, 0, 7); g.fill(); } }
  else { g.strokeStyle = trazo; g.lineWidth = 3; for (let i = 0; i <= 512; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); } mancha(g, 512, 512, 8, r, 'rgba(0,0,0,.1)'); } });
const techo = TX('techo', 512, 512, (g) => { const r = RND(5); g.fillStyle = '#eef2f6'; g.fillRect(0, 0, 512, 512); ruido(g, 512, 512, 6000, .08, r); g.strokeStyle = '#b9c2ce'; g.lineWidth = 5; for (let i = 0; i <= 512; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); } });
const madera = (k, base, vert) => TX('mad_' + k, 512, 512, (g) => { const r = RND(9 + k.length); for (let y = 0; y < 512; y += 64) { g.fillStyle = mix(base, r() < .5 ? '#000000' : '#ffffff', .04 + r() * .12); g.fillRect(0, y, 512, 62); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, y + 62, 512, 2); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(0, y, 512, 3);
  for (let i = 0; i < 16; i++) { g.strokeStyle = `rgba(0,0,0,${.06 + r() * .08})`; g.lineWidth = 1 + r() * 2; g.beginPath(); const yy = y + 6 + r() * 50; g.moveTo(0, yy); g.bezierCurveTo(150, yy + r() * 6, 330, yy - r() * 6, 512, yy + r() * 4); g.stroke(); }
  if (r() < .5) { const kx = r() * 480; g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(kx, y + 30, 8, 5, 0, 0, 7); g.fill(); } } mancha(g, 512, 512, 6, r, 'rgba(0,0,0,.1)'); });
const arena = TX('arena', 512, 512, (g) => { const r = RND(11); g.fillStyle = '#d6a45f'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 12000; i++) { g.fillStyle = `rgba(${r() < .5 ? '150,95,40' : '255,232,176'},${.05 + r() * .12})`; g.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 2); } mancha(g, 512, 512, 18, r, 'rgba(120,80,40,.18)');
  g.strokeStyle = 'rgba(90,60,30,.25)'; g.lineWidth = 6; for (let k = 0; k < 2; k++) { g.beginPath(); g.moveTo(130 + k * 250, 0); g.bezierCurveTo(150 + k * 250, 170, 110 + k * 250, 340, 140 + k * 250, 512); g.stroke(); } });
const asfalto = TX('asfalto', 512, 1024, (g) => { const r = RND(17); g.fillStyle = '#3c2f66'; g.fillRect(0, 0, 512, 1024); ruido(g, 512, 1024, 9000, .08, r); mancha(g, 512, 1024, 20, r, 'rgba(255,255,255,.07)'); g.fillStyle = 'rgba(255,230,180,.55)'; for (let y = 0; y < 1024; y += 256) g.fillRect(250, y + 40, 12, 120); g.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 6; i++) g.fillRect(60 + i * 70, 0, 38, 90); for (let i = 0; i < 6; i++) g.fillRect(60 + i * 70, 934, 38, 90); });
const fachada = (k, base, anuncio) => TX('fac_' + k, 512, 1024, (g) => { const W_ = 512, H_ = 1024, r = RND(k.length * 31 + 7); g.fillStyle = base; g.fillRect(0, 0, W_, H_); ruido(g, W_, H_, 3000, .06, r);
  for (let y = 90; y < H_ - 20; y += 104) for (let x = 26; x < W_ - 40; x += 84) { const on = r() < .55, cur = r() < .45; g.fillStyle = on ? (r() < .5 ? '#ffd27a' : '#ffb35c') : '#12183c'; g.fillRect(x, y, 56, 70); if (on) { const gg = g.createLinearGradient(x, y, x, y + 70); gg.addColorStop(0, 'rgba(255,255,255,.35)'); gg.addColorStop(1, 'rgba(0,0,0,.15)'); g.fillStyle = gg; g.fillRect(x, y, 56, 70); if (cur) { g.fillStyle = 'rgba(150,50,50,.6)'; g.fillRect(x, y, 24, 70); g.fillRect(x + 36, y, 20, 70); } } g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x, y, 56, 5); g.fillStyle = '#080a20'; g.fillRect(x - 4, y + 70, 64, 7); g.strokeStyle = '#080a20'; g.lineWidth = 3; g.strokeRect(x, y, 56, 70); if (r() < .16) { g.fillStyle = '#7a8496'; g.fillRect(x + 4, y + 78, 48, 20); g.fillStyle = '#4a5266'; g.fillRect(x + 8, y + 82, 40, 4); } if (r() < .1) { g.strokeStyle = '#d33'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 10, y + 70); g.lineTo(x + 10, y + 100); g.stroke(); } }
  g.fillStyle = '#0c0a20'; g.fillRect(0, 0, W_, 80); const cs = ['#ff3fa9', '#27c4e8', '#ffd54a', '#7aff7a']; for (let i = 0; i < 3; i++) { g.fillStyle = cs[(i + k.length) % 4]; g.fillRect(20 + i * 160, 16, 140, 44); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(28 + i * 160, 24, 124, 8); }
  g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < H_; y += 104) g.fillRect(0, y + 100, W_, 5); mancha(g, W_, H_, 14, r, 'rgba(0,0,0,.14)'); });
const maquina = TX('maquina', 256, 512, (g) => { const r = RND(4); g.fillStyle = '#121318'; g.fillRect(0, 0, 256, 512); const mt = g.createLinearGradient(0, 0, 256, 0); mt.addColorStop(0, '#34363e'); mt.addColorStop(.5, '#5a5d68'); mt.addColorStop(1, '#2a2c34'); g.fillStyle = mt; g.fillRect(8, 8, 240, 496);
  g.fillStyle = '#e4e8ee'; g.fillRect(20, 40, 216, 336); const gr = g.createLinearGradient(0, 40, 0, 376); gr.addColorStop(0, '#2a6ad8'); gr.addColorStop(.55, '#ff9a40'); gr.addColorStop(1, '#a03060'); g.fillStyle = gr; g.fillRect(30, 50, 196, 316);
  g.fillStyle = 'rgba(30,10,50,.6)'; g.beginPath(); g.moveTo(30, 310); for (let x = 30; x <= 226; x += 14) g.lineTo(x, 270 + Math.sin(x * .09) * 26 + Math.sin(x * .31) * 8); g.lineTo(226, 366); g.lineTo(30, 366); g.fill();
  g.fillStyle = '#ffe25a'; g.font = '900 70px sans-serif'; g.textAlign = 'center'; g.strokeStyle = '#a02020'; g.lineWidth = 6; g.strokeText('777', 128, 190); g.fillText('777', 128, 190); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(30, 50); g.lineTo(226, 50); g.lineTo(226, 120); g.lineTo(30, 190); g.fill();
  for (let i = 0; i < 40; i++) { g.fillStyle = r() < .5 ? '#d8dde6' : '#9aa0aa'; g.beginPath(); g.arc(40 + r() * 176, 220 + r() * 130, 3, 0, 7); g.fill(); }
  g.fillStyle = '#0a0404'; g.fillRect(40, 10, 176, 26); g.fillStyle = '#ff3b2a'; g.font = '700 22px monospace'; g.fillText('795   19', 128, 30); g.fillStyle = '#b8bec8'; g.fillRect(20, 388, 216, 52); g.fillStyle = '#1a1c22'; g.fillRect(34, 448, 188, 52); for (let i = 0; i < 5; i++) { g.fillStyle = ['#d33', '#3a3', '#33d', '#dd3', '#d3d'][i]; g.beginPath(); g.arc(50 + i * 34, 474, 10, 0, 7); g.fill(); } });
const reloj = TX('reloj', 256, 256, (g) => { g.fillStyle = '#1a1020'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.fillStyle = '#fffdf5'; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.fill(); g.strokeStyle = '#1a1020'; g.lineWidth = 6; for (let i = 0; i < 12; i++) { const a = i * PI / 6; g.beginPath(); g.moveTo(128 + Math.sin(a) * 92, 128 - Math.cos(a) * 92); g.lineTo(128 + Math.sin(a) * 106, 128 - Math.cos(a) * 106); g.stroke(); } g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 60); g.stroke(); g.lineWidth = 7; g.beginPath(); g.moveTo(128, 128); g.lineTo(170, 150); g.stroke(); });
const rotulo = (k, texto, bg, fg, sub, ancho = 512) => TX('rot_' + k, ancho, 192, (g) => { g.fillStyle = bg; g.fillRect(0, 0, ancho, 192); g.strokeStyle = '#1a1020'; g.lineWidth = 10; g.strokeRect(5, 5, ancho - 10, 182); g.fillStyle = fg; g.font = '700 ' + (texto.length > 9 ? 56 : 70) + 'px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(texto, ancho / 2, sub ? 78 : 96); if (sub) { g.font = '600 28px Fredoka, sans-serif'; g.fillText(sub, ancho / 2, 148); } });
const neonTx = (k, texto, col) => TX('neon_' + k, 128, 512, (g) => { g.fillStyle = '#1a0a1c'; g.fillRect(0, 0, 128, 512); g.fillStyle = col; g.fillRect(10, 10, 108, 492); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(10, 10, 108, 30); g.fillStyle = '#fff'; g.font = '800 56px Fredoka, sans-serif'; g.save(); g.translate(64, 256); g.rotate(PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(texto, 0, 0); g.restore(); });
const productos = (k) => TX('prod_' + k, 512, 128, (g) => { const r = RND(13 + k.length), cs = ['#e84a8a', '#3aa0e0', '#f0c030', '#4fb56a', '#e86a2a', '#8a5ad0']; g.fillStyle = '#efe0c0'; g.fillRect(0, 0, 512, 128); for (let x = 6; x < 506; x += 40) { const t = r(), hh = 44 + r() * 52, cc = cs[Math.floor(r() * cs.length)];
  if (t < .3) { g.fillStyle = '#f4f4f4'; g.beginPath(); g.arc(x + 17, 128 - 26, 20, 0, 7); g.fill(); g.beginPath(); g.arc(x + 17, 128 - 58, 14, 0, 7); g.fill(); g.fillStyle = '#e83'; g.fillRect(x + 14, 128 - 62, 6, 4); g.strokeStyle = '#999'; g.lineWidth = 2; g.stroke(); }
  else if (t < .55) { g.fillStyle = cc; g.beginPath(); g.arc(x + 17, 128 - 28, 22, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 11, 128 - 32, 4, 0, 7); g.arc(x + 25, 128 - 32, 4, 0, 7); g.fill(); g.fillStyle = '#222'; g.beginPath(); g.arc(x + 11, 128 - 32, 2, 0, 7); g.arc(x + 25, 128 - 32, 2, 0, 7); g.fill(); }
  else { g.fillStyle = cc; g.fillRect(x, 128 - hh - 8, 34, hh); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(x + 4, 128 - hh - 4, 9, hh - 8); g.fillStyle = '#fff'; g.fillRect(x + 6, 128 - hh * .6, 22, 8); } g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x - 2, 118, 38, 10); } });
const ventanaCiudad = TX('vciudad', 256, 256, (g) => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#6ab6f0'); gr.addColorStop(1, '#cfe8f8'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); const r = RND(21); for (let i = 0; i < 9; i++) { const w = 30 + r() * 40, h = 60 + r() * 110; g.fillStyle = mix('#7a90b8', '#4a6090', r()); g.fillRect(i * 30, 256 - h, w, h); g.fillStyle = 'rgba(255,255,255,.35)'; for (let y = 256 - h + 8; y < 250; y += 14) for (let x = i * 30 + 6; x < i * 30 + w - 8; x += 12) g.fillRect(x, y, 6, 7); } });
const papel = TX('papel', 256, 512, (g) => { g.fillStyle = '#7a2a30'; g.fillRect(0, 0, 256, 512); for (let x = 0; x < 256; x += 32) { g.fillStyle = 'rgba(255,220,160,.14)'; g.fillRect(x, 0, 14, 512); } const r = RND(2); ruido(g, 256, 512, 2500, .08, r); mancha(g, 256, 512, 8, r, 'rgba(0,0,0,.2)'); });
const estante = TX('estante', 512, 256, (g) => { const r = RND(31); g.fillStyle = '#2a1810'; g.fillRect(0, 0, 512, 256); const g2 = g.createLinearGradient(0, 0, 512, 0); g2.addColorStop(0, '#8aa8c0'); g2.addColorStop(.5, '#c8dcea'); g2.addColorStop(1, '#8aa8c0'); g.fillStyle = g2; g.globalAlpha = .55; g.fillRect(10, 10, 492, 236); g.globalAlpha = 1;
  for (let row = 0; row < 3; row++) { g.fillStyle = '#4a2a18'; g.fillRect(0, 70 + row * 70, 512, 8); for (let x = 12; x < 500; x += 26) { const cc = ['#2a8a4a', '#c87a2a', '#e8dcc0', '#8a3a2a', '#2a5a9a'][Math.floor(r() * 5)], h = 34 + r() * 22; g.fillStyle = cc; g.fillRect(x, 70 + row * 70 - h, 16, h); g.fillRect(x + 5, 70 + row * 70 - h - 12, 6, 12); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x + 3, 70 + row * 70 - h + 4, 3, h - 10); } } });
const cartel = (k, titulo, sub) => TX('cart_' + k, 256, 320, (g) => { g.fillStyle = '#d8c090'; g.fillRect(0, 0, 256, 320); const r = RND(5); ruido(g, 256, 320, 3000, .12, r); mancha(g, 256, 320, 6, r, 'rgba(90,60,20,.3)'); g.strokeStyle = '#3a2410'; g.lineWidth = 8; g.strokeRect(8, 8, 240, 304); g.fillStyle = '#3a2410'; g.font = '800 52px serif'; g.textAlign = 'center'; g.fillText(titulo, 128, 70); g.fillStyle = '#e8d8b0'; g.beginPath(); g.arc(128, 160, 52, 0, 7); g.fill(); g.fillStyle = '#3a2410'; g.font = '700 28px serif'; g.fillText(sub, 128, 270); g.beginPath(); g.arc(110, 150, 6, 0, 7); g.arc(146, 150, 6, 0, 7); g.fill(); g.fillRect(112, 182, 32, 5); });

// ------------------------------------------------------------------ props
const planta = (x, z, s = 1) => N({ pos: [x, 0, z], hijos: [cil(.16 * s, .34 * s, [0, .17 * s, 0], { color: '#b4552a', esp: .2 }, .12 * s), esf(.1, [0, .3 * s, 0], { color: '#3a2a1a' }, [.15 * s, .05 * s, .15 * s]), ...[[0, .58, 0, .2], [-.12, .5, .05, .15], [.13, .52, -.04, .14], [.04, .72, .06, .13]].map(([a, b, d, r]) => esf(r, [a * s, b * s, d * s], { color: '#3a9a4a', esp: .15 }, r * s))] });
const silla = (x, z, ry, col = '#2a2f4a') => N({ pos: [x, 0, z], rot: [0, ry, 0], hijos: [cil(.27, .07, [0, .48, 0], { color: col }), caja(.44, .5, .06, [0, .78, .24], { color: col }), cil(.035, .4, [0, .24, 0], { color: '#1a1a22' }), ...[0, 1, 2, 3, 4].map(i => caja(.3, .03, .04, [Math.sin(i * 1.26) * .13, .05, Math.cos(i * 1.26) * .13], { color: '#1a1a22' }, { rot: [0, i * 1.26, 0] }))] });
const mesa = (x, z, w = 1.6, ry = 0) => N({ pos: [x, 0, z], rot: [0, ry, 0], hijos: [caja(w, .06, .8, [0, .74, 0], { color: '#d9ccb2', esp: .25 }), caja(.05, .72, .7, [-w / 2 + .05, .36, 0], { color: '#8a909c' }), caja(.05, .72, .7, [w / 2 - .05, .36, 0], { color: '#8a909c' }), caja(.52, .34, .05, [0, 1.0, -.15], { color: '#15181f' }), caja(.46, .27, .02, [0, 1.01, -.12], { color: '#7ec8ff', emision: .9 }), caja(.4, .02, .14, [-.1, .78, .15], { color: '#2a2f3a' }), cil(.045, .1, [.5, .83, .1], { color: '#e8e8f0' }), caja(.22, .01, .3, [-.55, .775, .1], { color: '#fff' })] });
const botella = (x, y, z, col) => N({ pos: [x, y, z], hijos: [cil(.04, .2, [0, .1, 0], { color: col, esp: .9, dureza: 60 }), cil(.015, .11, [0, .25, 0], { color: col, esp: .9 })] });
const barril = (x, z) => N({ pos: [x, 0, z], hijos: [cil(.34, .85, [0, .42, 0], { color: '#fff', mapa: madera('barril', '#8a5a30'), esp: .1 }, .3), cil(.35, .05, [0, .2, 0], { color: '#3a3a40' }), cil(.35, .05, [0, .65, 0], { color: '#3a3a40' })] });
const farola = (x, z, h = 4.4, col = '#ffe9a0') => N({ pos: [x, 0, z], hijos: [cil(.06, h, [0, h / 2, 0], { color: '#1e1e26' }), caja(.7, .08, .08, [.3, h, 0], { color: '#1e1e26' }), esf(.2, [.6, h - .1, 0], { color: col, emision: 1.1 }, [.14, .1, .14])] });
const coche = (x, z, ry, col) => N({ pos: [x, 0, z], rot: [0, ry, 0], hijos: [caja(1.8, .7, 4.2, [0, .6, 0], { color: col, esp: .8, dureza: 70 }, { bisel: .25, seg: 3 }), caja(1.55, .6, 2.2, [0, 1.2, -.1], { color: '#20283a', esp: .9, dureza: 90 }, { bisel: .2, seg: 3 }), ...[[-.85, 1.4], [.85, 1.4], [-.85, -1.4], [.85, -1.4]].map(([a, b]) => cil(.36, .25, [a, .36, b], { color: '#121216' }, .36, { rot: [0, 0, PI / 2] })), caja(.4, .14, .06, [-.6, .65, 2.1], { color: '#fff4c0', emision: 1.4 }), caja(.4, .14, .06, [.6, .65, 2.1], { color: '#fff4c0', emision: 1.4 }), caja(.4, .12, .06, [-.6, .65, -2.1], { color: '#ff3030', emision: 1.2 }), caja(.4, .12, .06, [.6, .65, -2.1], { color: '#ff3030', emision: 1.2 })] });

// ------------------------------------------------------------------ imagen 2D: luz, personajes, acabado
const glow = (q, r, col, a) => capa2D(() => { if (!q.delante) return; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, r); g.addColorStop(0, col.replace('A', a)); g.addColorStop(.4, col.replace('A', a * .35)); g.addColorStop(1, col.replace('A', 0)); c.fillStyle = g; c.fillRect(q.x - r, q.y - r, r * 2, r * 2); c.restore(); });
const rayo = (q0, q1, w0, w1, col, a) => capa2D(() => { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createLinearGradient(q0.x, q0.y, q1.x, q1.y); g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0)); c.fillStyle = g; c.beginPath(); c.moveTo(q0.x - w0, q0.y); c.lineTo(q0.x + w0, q0.y); c.lineTo(q1.x + w1, q1.y); c.lineTo(q1.x - w1, q1.y); c.fill(); c.restore(); });
const pie = (cam, x, y, z) => { const q = V.proyectar(esc, cam, [x, y, z]); q.k = V.escalaPantalla(esc, cam, [x, y, z], 1); return q; };
/* PERSONAJES DENTRO DEL 3D: cada personaje se pinta en su lienzo y entra en la escena como un recorte vertical que mira a la camara,
   con profundidad: lo que esta delante lo tapa, lo de detras queda detras, y la tinta y el desenfoque le afectan como al decorado. */
const POOL = [], QUAD = V.malla.parametrica(1, 1, (u, v) => [u - .5, 1 - v, 0], { clave: 'quadPersonaje' });
let PEND = null, COLA = [];
const capa2D = (fn) => { if (PEND) COLA.push(fn); else fn(); };          // grafismos 2D (halos, polvo) que van ENCIMA del render
const ALTO = .66;                                                          // la escala s del personaje equivale a 0,66 m (alto total ~1,4 m)
const gente = (cam, lista, luz) => { luz = luz || {}; const T = O.tAnim != null ? O.tAnim : (O.t != null ? O.t : 1), hijos = [], ss = esc.ss || 1;
  lista.forEach((p, i) => { const y0 = p.y || 0, e = p.esc || 1, q = pie(cam, p.x, y0, p.z); if (!q.delante) return;
    const sPx = Math.min(900, Math.max(24, q.k * ALTO * e * ss * 1.15)), ww = Math.ceil(sPx * 2.6), hh = Math.ceil(sPx * 2.6);   // resolucion segun su tamano en pantalla
    const cv = POOL[i] || (POOL[i] = document.createElement('canvas')); if (cv.width !== ww || cv.height !== hh) { cv.width = ww; cv.height = hh; }
    const o = cv.getContext('2d'); o.clearRect(0, 0, ww, hh);
    B.dibujar(o, ww / 2, hh - sPx * .15, sPx, Object.assign({ t: T + i * .37 }, p.o));
    o.globalCompositeOperation = 'source-atop'; const lc = p.luz || luz; o.globalAlpha = .6; if (lc.tinte) { o.fillStyle = lc.tinte; o.fillRect(0, 0, ww, hh); }
    if (lc.lado) { const gl = o.createLinearGradient(ww / 2 - sPx * .5 * lc.lado[0], 0, ww / 2 + sPx * .5 * lc.lado[0], 0); gl.addColorStop(0, lc.lado[1]); gl.addColorStop(.6, 'rgba(0,0,0,0)'); o.fillStyle = gl; o.fillRect(0, 0, ww, hh); }
    const gb = o.createLinearGradient(0, hh - sPx * 1.1, 0, hh); gb.addColorStop(0, 'rgba(0,0,0,0)'); gb.addColorStop(1, lc.suelo || 'rgba(0,0,0,.25)'); o.fillStyle = gb; o.fillRect(0, 0, ww, hh); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over';
    cv.version = (cv.version || 0) + 1;
    const lado = 2.6 * ALTO * e, ry = Math.atan2(cam.pos[0] - p.x, cam.pos[2] - p.z);
    hijos.push(N({ malla: QUAD, pos: [p.x, y0 - .15 * ALTO * e, p.z], rot: [0, ry, 0], esc: [lado, lado, 1], mat: { tipo: 'plano', mapa: cv, corte: .45, dobleCara: true, color: '#ffffff' } }));
    hijos.push(esf(1, [p.x, y0 + .012, p.z], { tipo: 'plano', color: '#000000', alfa: .32 }, [.3 * e, .004, .17 * e]));          // sombra de contacto en el suelo
    if (p.sombra) { const ld = (PEND && PEND.amb.ambiente && PEND.amb.ambiente.luz.dir) || [0, 1, 0], a = Math.atan2(-ld[0], -ld[2]), L = 1.1 * e;
      hijos.push(caja(.34 * e, .004, L, [p.x + Math.sin(a) * L / 2, y0 + .01, p.z + Math.cos(a) * L / 2], { tipo: 'plano', color: '#000000', alfa: .26 }, { rot: [0, a, 0], bisel: 0 })); } });
  if (PEND) { V.render(esc, N({ hijos: PEND.mundo.concat(hijos) }), cam, PEND.amb); PEND = null; const q = COLA; COLA = []; q.forEach(f => f()); }
  if (luz.bloom != null) acabado({ fase: 'bloom', bloom: luz.bloom * .75 }); };
const fondoCielo = (a, b, d) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(.6, b); g.addColorStop(1, d || b); c.fillStyle = g; c.fillRect(0, 0, W, H); };
const arriba = (ang) => [Math.sin(ang), Math.cos(ang), 0];
let GR = null, BL = null;
function acabado(o = {}) { // bloom barato (reduccion + ampliacion), vineta, grano y tinte
  const cv = c.canvas, w = cv.width, h = cv.height; c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  if (o.fase !== 'final') { if (!BL) { BL = [document.createElement('canvas'), document.createElement('canvas')]; } const s1 = 10, s2 = 24; BL[0].width = Math.ceil(w / s1); BL[0].height = Math.ceil(h / s1); BL[1].width = Math.ceil(w / s2); BL[1].height = Math.ceil(h / s2);
  const a = BL[0].getContext('2d'), b = BL[1].getContext('2d'); a.imageSmoothingEnabled = b.imageSmoothingEnabled = true; a.drawImage(cv, 0, 0, BL[0].width, BL[0].height); b.drawImage(BL[0], 0, 0, BL[1].width, BL[1].height);
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.globalCompositeOperation = 'screen'; c.globalAlpha = o.bloom == null ? .32 : o.bloom; c.drawImage(BL[1], 0, 0, w, h); c.globalAlpha = (o.bloom == null ? .32 : o.bloom) * .7; c.drawImage(BL[0], 0, 0, w, h); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; if (o.fase === 'bloom') { c.restore(); return; } }
  const vg = c.createRadialGradient(w / 2, h * .5, h * .25, w / 2, h * .5, h * .8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${o.vineta == null ? .5 : o.vineta})`); c.fillStyle = vg; c.fillRect(0, 0, w, h);
  if (o.tinte) { c.globalCompositeOperation = 'soft-light'; c.fillStyle = o.tinte; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; }
  if (!GR) { GR = document.createElement('canvas'); GR.width = GR.height = 256; const g = GR.getContext('2d'), r = RND(77); const id = g.createImageData(256, 256); for (let i = 0; i < id.data.length; i += 4) { const v = 128 + (r() - .5) * 90; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } g.putImageData(id, 0, 0); }
  c.globalCompositeOperation = 'overlay'; c.globalAlpha = .09; c.fillStyle = c.createPattern(GR, 'repeat'); c.fillRect(0, 0, w, h); c.restore(); }
const HERO = { cuerpo: '#f08a1c', pelo: '#6b3b1e', acc: 'camara', pant: '#3a3550' }, COMP = { cuerpo: '#3b4a96', pelo: '#241a22', gafas: 1, pant: '#2a2a40' }, POLI = { cuerpo: '#223a6a', sombrero: 'gorra', pant: '#1a2038', acc: 'corbata' }, JEFE = { cuerpo: '#1d2a4a', pelo: '#9a9aa4', acc: 'corbata', pant: '#1a2038' };
const bicho = (o, ex) => Object.assign({}, o, ex);
let POST = {};
/* Camara del plano: 'general' usa la del lugar; 'medio' se acerca al protagonista (foco = [x, z] de sus pies) con el fondo desenfocado. */
const CAM1 = (general, foco, o = {}) => { const tq = qp('tinta'), conT = O.tinta != null ? !!O.tinta : tq ? tq === '1' : o.realista !== true, tinta = conT ? { fuerza: 1, grosor: o.grosor || 2.6, color: o.tinta || '#14101a', local: .35, umbral: .01 } : null;   // contorno de dibujo (casi todas las referencias); o.realista = sin contorno (estilo del video de coches)
  if (O.foco) foco = O.foco; else if (O.personajes && O.personajes[0]) foco = [O.personajes[0].x, O.personajes[0].z];
  let cam, pl = plano();
  if (O.camara) { cam = V.camara(Object.assign({ fov: 50, lejos: general.lejos }, O.camara)); const f = foco || [cam.mira[0], cam.mira[2]]; POST = { tinta, enfoque: O.enfoque || { distancia: Math.hypot(cam.pos[0] - f[0], cam.pos[2] - f[1]), rango: 3, radio: 4 } }; }
  else if ((pl !== 'medio' && pl !== 'primer') || !foco) { const d = foco ? Math.hypot(general.pos[0] - foco[0], general.pos[2] - foco[1]) : 6; POST = { tinta, enfoque: { distancia: d, rango: Math.max(5, d * 1.4), radio: 2.5 } }; cam = general; }
  else { const pr = pl === 'primer', lado = O.lado || o.lado || (foco[0] > 0 ? -1 : 1), dist = O.dist || (pr ? 1.55 : o.dist || 2.7), pos = [foco[0] + lado * (pr ? .45 : .9), O.alto || (pr ? 1.12 : o.alto || 1.05), foco[1] + dist], mira = [foco[0] - lado * (pr ? .38 : .25), pr ? 1.0 : .82, foco[1] - 1.5];   // primer plano: la cara centrada (con .1 quedaba cortada en el borde)
    cam = V.camara({ pos, mira, fov: pr ? 42 : 46, lejos: general.lejos, arriba: [0, 1, 0] }); POST = { tinta, enfoque: { distancia: Math.hypot(pos[0] - foco[0], pos[2] - foco[1]), rango: pr ? .7 : 1.1, radio: pr ? 13 : 11 } }; }
  if (O.mov) cam = mover(cam, O.mov, foco);
  if (O.enfoque !== undefined) POST.enfoque = O.enfoque || null;   // false = todo enfocado
  ULT = cam; return cam; };
/* Transicion de camara entre planos (las referencias casi no cortan: el plano cambia moviendo la camara 3D).
   O.desde = plano anterior {plano, foco, mov, camara} y O.u = 0..1 avance de la transicion: la camara viaja del final del plano anterior al nuevo. */
const CAM = (general, foco, o = {}) => {
  if (!O.desde || O.u == null || O.u >= 1) return CAM1(general, foco, o);
  const sv = { plano: O.plano, foco: O.foco, mov: O.mov, camara: O.camara }; Object.assign(O, { plano: undefined, foco: undefined, mov: undefined, camara: undefined }, O.desde);
  const a = CAM1(general, foco, o), pa = POST; Object.assign(O, sv);
  const b = CAM1(general, foco, o), pb = POST, u0 = Math.max(0, O.u), u = u0 * u0 * (3 - 2 * u0), L = (x, y) => x + (y - x) * u, LV = (p, q) => p.map((v, i) => L(v, q[i]));
  const cam = V.camara({ pos: LV(a.pos, b.pos), mira: LV(a.mira, b.mira), fov: L(a.fov, b.fov), lejos: b.lejos, arriba: b.arriba });
  if (pa.enfoque && pb.enfoque) POST = Object.assign({}, pb, { enfoque: { distancia: L(pa.enfoque.distancia, pb.enfoque.distancia), rango: L(pa.enfoque.rango, pb.enfoque.rango), radio: L(pa.enfoque.radio, pb.enfoque.radio) } });
  ULT = cam; return cam; };
/* Movimiento de camara (la camara nunca esta quieta): {tipo: 'empuje'|'alejar'|'paneo'|'subida'|'bajada'|'orbita', k: 0..1 avance del plano, cant}. */
const mover = (cam, m, foco) => { const k = m.k == null ? 0 : Math.max(0, Math.min(1, m.k)), e = k * k * (3 - 2 * k), p = cam.pos.slice(), q = cam.mira.slice(), dx = q[0] - p[0], dz = q[2] - p[2], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
  const t = m.tipo || 'empuje', c0 = m.cant;
  if (t === 'empuje' || t === 'alejar') { const s = (t === 'empuje' ? 1 : -1) * (c0 == null ? 1.2 : c0) * (e - .5); p[0] += ux * s; p[2] += uz * s; }
  else if (t === 'paneo') { const s = (c0 == null ? 1.4 : c0) * (e - .5); p[0] += -uz * s; p[2] += ux * s; q[0] += -uz * s * .6; q[2] += ux * s * .6; }
  else if (t === 'subida' || t === 'bajada') { const s = (t === 'subida' ? 1 : -1) * (c0 == null ? .8 : c0) * (e - .5); p[1] = Math.max(.25, p[1] + s); }
  else if (t === 'orbita') { const f = foco ? [foco[0], q[1], foco[1]] : q, a = (c0 == null ? .5 : c0) * (e - .5), rx = p[0] - f[0], rz = p[2] - f[2]; p[0] = f[0] + rx * Math.cos(a) - rz * Math.sin(a); p[2] = f[2] + rx * Math.sin(a) + rz * Math.cos(a); }
  return V.camara({ pos: p, mira: q, fov: cam.fov, lejos: cam.lejos, arriba: cam.arriba }); };
const render2 = (mundo, fg, cam, amb) => { PEND = { mundo: mundo.concat(fg || [], O.objetos || []), amb: Object.assign({}, POST, amb, O.amb || {}) }; COLA = []; return () => {}; };   // el render se hace en gente(), con los personajes dentro

// ------------------------------------------------------------------ escenarios
const LUG = {
  oficina(t) {   // v4 (ref. v01): despacho pequeno de azulejo verde, suelo a cuadros azul palido, techo de placas, puerta azul con ventanilla, calendario, cajas, estanteria y mesa con cajonera
    fondoCielo('#dfeaf2', '#eef4f8'); const h = [], fg = [], X0 = -3.2, X1 = 3.2, ZB = -4.6, ZF = 3.4, HT = 3, DX = -.5, zc = (ZB + ZF) / 2, L = ZF - ZB, Wd = X1 - X0;
    const azul = TX('ofiAzulejo', 512, 512, (g, w, hh) => { const r = RND(12); g.fillStyle = '#d8f0dc'; g.fillRect(0, 0, w, hh); const bw = 128, bh = 64;
      for (let y = 0, row = 0; y < hh; y += bh, row++) for (let x = -(row % 2) * bw / 2; x < w; x += bw) { const cc = mix('#7fcf8e', r() < .5 ? '#a8e4b0' : '#68bc7a', r() * .5), gr = g.createLinearGradient(x, y, x, y + bh);
        gr.addColorStop(0, mix(cc, '#ffffff', .22)); gr.addColorStop(.18, cc); gr.addColorStop(.85, cc); gr.addColorStop(1, mix(cc, '#2a6a3a', .18)); g.fillStyle = gr; g.beginPath(); g.roundRect(x + 3, y + 3, bw - 6, bh - 6, 5); g.fill();
        g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + 10, y + 8, bw * .5, 5); } ruido(g, w, hh, 2500, .05, r); });
    const suelo = TX('ofiSuelo', 512, 512, (g, w, hh) => { const r = RND(13), n = 4, cs = w / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { g.fillStyle = (i + j) % 2 ? '#a8c4e8' : '#c8dcf4'; g.fillRect(i * cs, j * cs, cs, cs); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(i * cs + 6, j * cs + 6, cs * .4, cs * .1); }
      g.strokeStyle = 'rgba(90,110,150,.45)'; g.lineWidth = 3; for (let k = 0; k <= n; k++) { g.beginPath(); g.moveTo(k * cs, 0); g.lineTo(k * cs, hh); g.moveTo(0, k * cs); g.lineTo(w, k * cs); g.stroke(); } ruido(g, w, hh, 4000, .06, r); mancha(g, w, hh, 6, r, 'rgba(60,80,120,.06)'); });
    const calendario = TX('ofiCal', 256, 320, (g, w, hh) => { g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, w, hh); g.fillStyle = '#d8262a'; g.fillRect(0, 0, w, 84); g.fillStyle = '#fff'; g.font = '800 54px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('APR', w / 2, 46);
      g.fillStyle = '#222'; g.font = '700 46px Fredoka, sans-serif'; g.fillText('MON', w / 2, 128); g.font = '800 120px Fredoka, sans-serif'; g.fillText('7', w / 2, 228); g.fillStyle = '#c8c8c0'; g.fillRect(0, hh - 14, w, 14); g.strokeStyle = '#222'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, hh - 8); });
    const carton = TX('ofiCarton', 256, 256, (g, w, hh) => { const r = RND(14); g.fillStyle = '#c89a62'; g.fillRect(0, 0, w, hh); mancha(g, w, hh, 6, r, 'rgba(90,60,20,.18)'); ruido(g, w, hh, 3000, .08, r); g.fillStyle = 'rgba(230,200,150,.75)'; g.fillRect(w * .42, 0, w * .16, hh * .35); g.strokeStyle = 'rgba(90,60,25,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, hh * .12); g.lineTo(w, hh * .12); g.stroke(); });
    const carpetas = TX('ofiCarp', 512, 256, (g, w, hh) => { const r = RND(15), cs = ['#2a5aa8', '#c83a2a', '#e8c040', '#3a8a4a', '#e8e4dc', '#6a4a9a']; g.fillStyle = '#5a6270'; g.fillRect(0, 0, w, hh); for (let x = 6; x < w - 20;) { const bw = 22 + r() * 18, bh = hh * (.62 + r() * .3), cc = cs[Math.floor(r() * cs.length)]; g.fillStyle = cc; g.fillRect(x, hh - bh, bw - 3, bh); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(x + 4, hh - bh * .7, bw - 11, 18); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + bw - 7, hh - bh, 4, bh); x += bw; } });
    const papelTx = TX('ofiTodo', 256, 128, (g, w, hh) => { g.fillStyle = '#2a5ab8'; g.fillRect(0, 0, w, hh); g.fillStyle = '#fff'; g.font = '800 58px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TO DO', w / 2, hh / 2 + 4); });
    const pared = (o) => Object.assign({ color: '#ffffff', mapa: azul, emision: .06, esp: .2 }, o);
    h.push(caja(Wd, .1, L, [0, -.05, zc], { color: '#ffffff', mapa: suelo, repetir: [Wd / 2.4, L / 2.4], esp: .45, dureza: 50 }), caja(Wd, .08, L, [0, HT + .04, zc], { color: '#ffffff', mapa: techo, repetir: [Wd / 2.4, L / 2.4], emision: .35 }));
    h.push(caja(.12, HT, L, [X0 - .06, HT / 2, zc], pared({ repetir: [L / 2.6, HT / 1.3] })), caja(.12, HT, L, [X1 + .06, HT / 2, zc], pared({ repetir: [L / 2.6, HT / 1.3] })), N({ malla: V.malla.extrusion([[X0, 0], [DX - .6, 0], [DX - .6, 2.25], [DX + .6, 2.25], [DX + .6, 0], [X1, 0], [X1, HT], [X0, HT]], .12, 'ofiMuroP|' + DX), pos: [0, 0, ZB - .06], mat: pared({ repetir: [Wd / 2.6, HT / 1.3] }) }));   // muro del fondo de una pieza con el hueco de la puerta
    for (const [x, z] of [[0, -2.4], [0, 1.2]]) h.push(caja(1.2, .04, .6, [x, HT - .01, z], { color: '#ffffff', emision: 1.3, tinta: false }), caja(1.3, .03, .7, [x, HT, z], { color: '#c8d0d8' }));
    // puerta azul con marco blanco, ventanilla y placa; abierta hacia dentro y detras un pasillo azul iluminado
    const ab = .95 + Math.sin(t * .6) * .04;
    h.push(caja(3, .1, 3, [DX, -.05, ZB - 1.6], { color: '#3a6ad8', esp: .3 }), caja(3, 2.6, .1, [DX, 1.3, ZB - 2.6], { color: '#e8f0fa', emision: .5 }), caja(.1, 2.6, 3, [DX - 1.2, 1.3, ZB - 1.6], { color: '#d8e4f4', emision: .4 }), caja(.1, 2.6, 3, [DX + 1.3, 1.3, ZB - 1.6], { color: '#d8e4f4', emision: .4 }), caja(3, .1, 3, [DX, 2.6, ZB - 1.6], { color: '#ffffff', emision: 1 }), caja(.6, 1, .5, [DX + .9, .5, ZB - 1.5], { color: '#c83a2a', esp: .3 }), caja(.1, 2.3, .18, [DX - .62, 1.15, ZB + .02], { color: '#f2f4f6', esp: .3 }), caja(.1, 2.3, .18, [DX + .62, 1.15, ZB + .02], { color: '#f2f4f6', esp: .3 }), caja(1.34, .1, .18, [DX, 2.3, ZB + .02], { color: '#f2f4f6', esp: .3 }));
    h.push(N({ pos: [DX + .55, 0, ZB + .03], rot: [0, ab, 0], hijos: [caja(1.1, 2.2, .06, [-.55, 1.1, 0], { color: '#8ab8e0', esp: .35, dureza: 30 }), caja(.3, .6, .04, [-.75, 1.6, .04], { color: '#e8f4ff', emision: .5, esp: 1 }), caja(.28, .05, .03, [-.25, 1.62, .04], { color: '#d8b850', esp: 1 }), cil(.035, .05, [-.98, 1.05, .05], { color: '#c8ccd2', esp: 1 }, .035, { rot: [PI / 2, 0, 0] }), caja(.14, .04, .05, [-.98 + .05, 1.05, .08], { color: '#c8ccd2', esp: 1 })] }));
    h.push(caja(.48, .6, .02, [DX - 1.3, 1.6, ZB + .01], { color: '#ffffff', mapa: calendario, emision: .15 }), cil(.012, .04, [DX - 1.3, 1.92, ZB + .02], { color: '#888' }, .012, { rot: [PI / 2, 0, 0] }));
    h.push(caja(.24, .3, .08, [DX + 1, 1.45, ZB + .04], { color: '#d42a2a', esp: .4 }), caja(.16, .1, .02, [DX + 1, 1.48, ZB + .085], { color: '#ffffff', emision: .3 }), cil(.06, .02, [-2.9, 2.5, -3], { color: '#d42a2a' }));
    // reloj en el muro izquierdo
    h.push(N({ pos: [1.5, 2.3, ZB + .02], rot: [0, 0, 0], hijos: [cil(.26, .06, [0, 0, .03], { color: '#c42a2a', esp: .5 }, .26, { rot: [PI / 2, 0, 0] }), caja(.42, .42, .01, [0, 0, .065], { color: '#ffffff', mapa: reloj, tipo: 'plano', corte: .5 })] }));
    // cajas de carton apiladas y estanteria metalica con archivadores
    const cart = (x, y, z, w, hh, d, ry) => caja(w, hh, d, [x, y + hh / 2, z], { color: '#ffffff', mapa: carton, esp: .05 }, { rot: [0, ry, 0], bisel: .02 });
    h.push(cart(2.4, 0, -3.9, .7, .5, .55, .1), cart(2.42, .5, -3.92, .62, .42, .5, -.05), cart(1.7, 0, -4.1, .55, .4, .45, .25));
    const met = { color: '#8a96a8', esp: .6, dureza: 40 };
    h.push(N({ pos: [X1 - .22, 0, -1.6], rot: [0, -PI / 2, 0], hijos: [...[[-.55, -.18], [.55, -.18], [-.55, .18], [.55, .18]].map(([x, z]) => caja(.04, 2, .04, [x, 1, z], met)), ...[.08, .7, 1.32, 1.94].map(y => caja(1.16, .03, .4, [0, y, 0], met)), ...[.1, .72, 1.34].map(y => caja(1.08, .5, .02, [0, y + .26, -.05], { color: '#ffffff', mapa: carpetas, esp: .2 }))] }));
    // mesa con cajonera, bandeja TO DO, papeles, nota amarilla, ordenador y silla
    const mesaTop = { color: '#eef0f2', esp: .35 }, mesaCu = { color: '#a8b4c8', esp: .4 };
    h.push(N({ pos: [-1.7, 0, -.9], rot: [0, -.12, 0], hijos: [caja(1.8, .05, .8, [0, .76, 0], mesaTop, { bisel: .01 }), caja(.05, .74, .74, [-.86, .37, 0], mesaCu), caja(.5, .72, .74, [.6, .37, 0], mesaCu), ...[.18, .4, .6].map(y => caja(.44, .18, .02, [.6, y, .38], { color: '#b8c4d8', esp: .4 })), ...[.18, .4, .6].map(y => caja(.16, .03, .03, [.6, y + .02, .4], { color: '#2a2f3a', esp: .6 })), caja(1.6, .5, .02, [-.1, .45, -.36], mesaCu),
      N({ pos: [.45, .79, .05], hijos: [caja(.5, .02, .36, [0, 0, 0], { color: '#2a5ab8' }), caja(.5, .08, .02, [0, .04, .18], { color: '#ffffff', mapa: papelTx }), caja(.5, .08, .02, [0, .04, -.18], { color: '#2a5ab8' }), caja(.02, .08, .36, [-.25, .04, 0], { color: '#2a5ab8' }), caja(.02, .08, .36, [.25, .04, 0], { color: '#2a5ab8' }), caja(.4, .01, .28, [0, .02, 0], { color: '#ffffff' })] }),
      caja(.1, .005, .1, [.05, .783, .22], { color: '#ffe85a', emision: .1 }, { rot: [0, .2, 0] }), caja(.3, .004, .4, [-.2, .782, .12], { color: '#ffffff' }, { rot: [0, -.15, 0] }), caja(.56, .36, .04, [-.45, 1.05, -.22], { color: '#20242c', esp: .5 }), caja(.5, .3, .01, [-.45, 1.05, -.198], { color: '#8ad0ff', emision: .9 }), caja(.08, .2, .06, [-.45, .86, -.24], { color: '#20242c' }), caja(.46, .015, .15, [-.4, .79, .1], { color: '#30343c' })] }));
    h.push(silla(-1.5, -1.75, PI + .3, '#3a4258'));
    h.push(planta(2.7, 1.8, 1.4));
    const cam = CAM(V.camara({ pos: [1.5 + Math.sin(t * .5) * .06, 1.8, 3.1], mira: [-.6, .95, -4], fov: 60, arriba: arriba(-.02), lejos: 40 }), [.4, -2.3]);
    const fin = render2(h, fg, cam, { ambiente: { luz: { dir: [.25, .9, .35], color: '#ffffff', intensidad: .85 }, cielo: '#f4f8ff', suelo: '#a8c4e8', ambiente: .72, borde: { color: '#ffffff', intensidad: .15 } }, sombras: { centro: [0, 0, -1], radio: 6 }, niebla: { color: '#eef4f8', cerca: 14, lejos: 40 } });
    glow(V.proyectar(esc, cam, [DX, 1.3, ZB - .3]), 320, 'rgba(230,245,255,A)', .3);
    gente(cam, O.personajes || [{ x: .4, z: -2.3, o: bicho(JEFE, { exp: 'carcajada', brazoD: [.4, .3] }) }, { x: .3, z: .6, o: bicho(HERO, { exp: 'preocupado' }) }, { x: DX - .1, z: ZB - .5, esc: .95, o: bicho(COMP, { exp: 'sospecha' }) }], { tinte: 'rgba(240,250,255,.08)', lado: [1, 'rgba(255,255,240,.2)'], suelo: 'rgba(60,90,150,.2)', bloom: .16 });
    fin(); acabado({ fase: 'final', vineta: .3, tinte: 'rgba(240,250,255,.15)' }); },
  neon(t) {
    fondoCielo('#080d28', '#1e2260', '#4a2a7a'); const h = [], fg = [];
    h.push(caja(14, .1, 64, [0, -.05, -22], { color: '#fff', mapa: asfalto, repetir: [1, 7], esp: .95, dureza: 80 }), caja(4, .25, 64, [-5.6, .12, -22], { color: '#4a3e72', esp: .5 }), caja(4, .25, 64, [5.6, .12, -22], { color: '#4a3e72', esp: .5 }));
    for (let i = 0; i < 8; i++) { const hh = 9 + (i * 5 % 6), hr = 8 + (i * 3 % 7); h.push(caja(4.6, hh, 6, [-4.9, hh / 2, -2 - i * 6.2], { color: '#fff', mapa: fachada('n' + i, '#232d5e'), emision: .55 }), caja(4.6, hr, 6, [4.9, hr / 2, -2 - i * 6.2], { color: '#fff', mapa: fachada('m' + i, '#2a2160'), emision: .55 }));
      h.push(caja(2.6, .1, 1.1, [-2.55, 3, -2 - i * 6.2], { color: ['#c8305a', '#2a7ac8', '#e8a82a', '#2aa87a'][i % 4] })); }
    h.push(caja(.7, 4.6, .3, [-2.45, 4.3, -6], { color: '#fff', mapa: neonTx('pachinko', 'PACHINKO', '#ff3fa9'), emision: 1.3 }), caja(.8, 1.4, .3, [2.5, 3.6, -9], { color: '#fff', mapa: neonTx('bar', 'KARAOKE', '#27c4e8'), emision: 1.3 }), caja(.7, 2.6, .25, [-2.5, 5, -14], { color: '#fff', mapa: neonTx('sake', 'SAKE', '#ffa030'), emision: 1.3 }));
    for (const z of [-3, -9, -15, -21]) h.push(farola(2.3, z), farola(-2.3, z - 3));
    h.push(AT.coche({ pos: [1.9, 0, -13], rot: [0, PI + .04, 0], color: '#b0204a', tipo: 'sedan', brillo: 1 }), AT.coche({ pos: [-1.9, 0, -19.5], rot: [0, -.03, 0], color: '#2a5aa8', tipo: 'suv', brillo: 1 }));
    // planta baja: escaparates encendidos, puertas, toldos y persianas; aparatos de aire, balcones y cables cruzando la calle
    const TIEN = ['#ffd890', '#a8f0ff', '#ffb0e0', '#fff0c0'];
    for (let i = 0; i < 8; i++) for (const sg of [-1, 1]) { const z = -2 - i * 6.2, x = sg * 2.58, k = i * 2 + (sg > 0 ? 1 : 0), luz = (k * 7) % 5 !== 0;
      h.push(caja(.06, 1.7, 3.2, [x, 1.15, z + .6], { color: luz ? TIEN[k % 4] : '#1a1830', emision: luz ? 1 : .1, esp: .9 }), caja(.1, .12, 3.4, [x, 2.06, z + .6], { color: '#14142a' }), caja(.1, 2.1, 1, [x, 1.05, z - 1.6], { color: luz ? '#3a2a4a' : '#5a5a70', esp: .4 }));
      if (!luz) for (let j = 0; j < 9; j++) h.push(caja(.08, .02, 3.2, [x + sg * .01, .4 + j * .18, z + .6], { color: '#8a8aa0', esp: .6 }));
      if (k % 3 === 0) h.push(caja(.9, .06, 3.4, [x - sg * .45, 2.35, z + .6], { color: ['#c8305a', '#2a7ac8', '#e8a82a', '#2aa87a'][k % 4], esp: .3 }, { rot: [0, 0, -sg * .25] }));
      for (let j = 0; j < 3; j++) { const y = 3.6 + j * 2.1 + (k % 2) * .6; h.push(caja(.3, .3, .5, [x - sg * .15, y, z + ((j + k) % 3 - 1) * 1.6], { color: '#b8bcc8', esp: .3 }), caja(.02, .22, .22, [x - sg * .31, y, z + ((j + k) % 3 - 1) * 1.6], { color: '#4a4e5a' })); }
      if (k % 4 === 1) h.push(caja(.7, .08, 2.2, [x - sg * .35, 4.6, z - .4], { color: '#3a3a52' }), caja(.04, .7, 2.2, [x - sg * .7, 4.95, z - .4], { color: '#2a2a40', esp: .6 })); }
    for (const z of [-4, -11, -18, -26]) for (const y of [6.2, 6.6]) h.push(AT.cable([-2.6, y, z], [2.6, y + .3, z - 1.2], .55, .02));
    h.push(caja(.4, 2.2, .2, [2.5, 5.6, -16], { color: '#fff', mapa: neonTx('ramen', 'RAMEN', '#ff4a3a'), emision: 1.3 }), caja(.6, 1.2, .2, [-2.5, 2.9, -20], { color: '#fff', mapa: neonTx('hotel', 'HOTEL', '#7aff7a'), emision: 1.3 }));
    h.push(N({ pos: [-2.55, 0, -8.6], rot: [0, PI / 2, 0], hijos: [caja(.75, 1.75, .7, [0, .88, 0], { color: '#2a6ad8', esp: .6 }), caja(.6, .9, .04, [0, 1.05, .36], { color: '#fff', emision: .9 }), caja(.6, .2, .04, [0, 1.62, .36], { color: '#a8f0ff', emision: 1 }), caja(.3, .1, .05, [.1, .35, .36], { color: '#1a1a22' })] }));
    h.push(N({ pos: [2.55, 0, -5.5], hijos: [caja(.75, 1.7, .7, [0, .85, 0], { color: '#d8304a', esp: .6 }), caja(.55, .9, .04, [0, 1.0, .36], { color: '#fff', emision: .9 }), caja(.6, .22, .04, [0, 1.58, .36], { color: '#ffe48a', emision: 1 })] }));
    for (const [x, z] of [[-1.2, -4.5], [1.0, -7.5], [-.4, -11]]) h.push(esf(1, [x, .03, z], { color: '#bda8ff', emision: .5, alfa: .22, tipo: 'plano' }, [.9, .01, .5]));
    fg.push(farola(-1.6, 2));
    const cam = CAM(V.camara({ pos: [.3 + Math.sin(t * .4) * .25, 1.25, 2.6], mira: [-.2, 1.55, -10], fov: 62, arriba: arriba(.05), lejos: 160 }), [-1.1, -2.6]);
    const fin = render2(h, fg, cam, { ambiente: { luz: { dir: [.4, .7, .4], color: '#8fa8ff', intensidad: .75 }, cielo: '#2a3170', suelo: '#150f30', ambiente: .58, borde: { color: '#ff6ad0', intensidad: .4 } }, sombras: false, niebla: { color: '#2e2a72', cerca: 8, lejos: 58 } });
    capa2D(() => { c.save(); c.globalCompositeOperation = 'lighter'; for (const [x, col] of [[-2.45, '255,60,170'], [2.5, '40,200,240'], [-2.5, '255,160,40']]) { const q = pie(cam, x, 0, x < 0 && col.startsWith('255,160') ? -14 : (x < 0 ? -6 : -9)); const rg = c.createLinearGradient(0, q.y, 0, H); rg.addColorStop(0, `rgba(${col},.5)`); rg.addColorStop(1, `rgba(${col},0)`); c.fillStyle = rg; c.beginPath(); c.moveTo(q.x - 20, q.y); c.lineTo(q.x + 40, q.y); c.lineTo(q.x + (x < 0 ? -80 : 160), H); c.lineTo(q.x - (x < 0 ? 100 : -20) - 200, H); c.fill(); } c.restore(); });
    for (const [x, y, z, col, r] of [[-2.45, 4.3, -6, 'rgba(255,60,170,A)', 600], [2.5, 3.6, -9, 'rgba(40,200,240,A)', 420], [-2.5, 5, -14, 'rgba(255,160,40,A)', 360], [2.6, 4.4, -3, 'rgba(255,220,140,A)', 240], [-2.3, 4.2, -6, 'rgba(255,220,140,A)', 150], [2.6, 4.4, -9, 'rgba(255,220,140,A)', 170], [1.6, .65, -13, 'rgba(255,244,192,A)', 120], [2.2, 1.6, -5.5, 'rgba(255,230,180,A)', 220]]) glow(V.proyectar(esc, cam, [x, y, z]), r, col, .6);
    gente(cam, O.personajes || [{ x: -1.1, z: -2.6, o: bicho(HERO, { exp: 'aburrido', camina: 1, ph: .1 }) }, { x: .5, z: -3.8, o: bicho(COMP, { exp: 'sorpresa' }) }, { x: 1.6, z: -10.5, o: bicho({ cuerpo: '#7b4fb0', pelo: '#2a1820', pant: '#2a2a40' }, { exp: 'pícaro', camina: 1, ph: .6 }) }, { x: -1, z: -15, o: bicho(POLI, { exp: 'sospecha' }) }], { tinte: 'rgba(110,60,200,.18)', lado: [-1, 'rgba(255,70,180,.35)'], suelo: 'rgba(40,10,70,.4)', reflejo: .14, bloom: .45 });
    fin(); acabado({ fase: 'final', vineta: .5, tinte: 'rgba(120,70,220,.4)' }); },
  maquinas(t) {
    fondoCielo('#cdb48a', '#e6cfa0'); const h = [], fg = [];
    h.push(caja(8, .1, 44, [0, -.05, -17], { color: '#fff', mapa: moqueta('rombos', '#6b1424', '#d4a03a', true), repetir: [3, 22], esp: .1 }), caja(8, .1, 44, [0, 3.7, -17], { color: '#fff', mapa: techo, repetir: [3, 16], emision: .45 }));
    for (let i = 0; i < 9; i++) h.push(caja(.6, .05, 4.2, [-1.3, 3.65, -i * 5], { color: '#fff', emision: 1.4 }), caja(.6, .05, 4.2, [1.3, 3.65, -i * 5], { color: '#fff', emision: 1.0 }), caja(1.4, .5, .05, [0, 3.2, -i * 5 - 2.4], { color: '#fff', mapa: rotulo('isla' + i, String(10 + i * 2), '#1a1a22', '#ffd54a'), emision: .9 }), cil(.02, .5, [0, 3.45, -i * 5 - 2.4], { color: '#222' }));
    for (const sg of [-1, 1]) { h.push(caja(.2, 3.7, 44, [sg * 3.95, 1.85, -17], { color: '#15161a' }), caja(.15, .1, 44, [sg * 3.2, 2.5, -17], { color: '#d33', emision: 1.2 }));
      for (let i = 0; i < 15; i++) { const z = 1.2 - i * 1.15; h.push(N({ pos: [sg * 3.45, 0, z], rot: [0, sg > 0 ? -PI / 2 : PI / 2, 0], hijos: [caja(.98, 2.5, .7, [0, 1.25, -.05], { color: '#2a2c34', esp: .7, dureza: 50 }, { bisel: .03 }), caja(.06, 2.5, .76, [-.5, 1.25, -.02], { color: '#c8ccd4', esp: 1, dureza: 80 }), caja(.06, 2.5, .76, [.5, 1.25, -.02], { color: '#c8ccd4', esp: 1, dureza: 80 }),   // mueble de maquina: cuerpo, laterales cromados, pantalla hundida, caja de luz, bandeja de bolas y mando
          caja(.84, 1.3, .03, [0, 1.62, .31], { color: '#fff', mapa: maquina, emision: .75, esp: .9 }), caja(.92, .3, .6, [0, 2.38, .02], { color: i % 3 === 0 ? '#ff3a3a' : '#ffd54a', emision: 1.3 }, { bisel: .08 }), caja(.86, .22, .3, [0, .86, .38], { color: '#b8bec8', esp: 1, dureza: 70 }, { rot: [-.25, 0, 0] }), caja(.8, .14, .26, [0, .7, .4], { color: '#1a1c22' }), cil(.07, .14, [.3, .95, .5], { color: '#e8c040', esp: 1 }, .05, { rot: [PI / 2, 0, 0] }), caja(.84, .5, .04, [0, .3, .3], { color: '#3a3e48', esp: .5 })] }),
        cil(.05, .55, [sg * 2.55, .28, z], { color: '#cfd3d8', esp: .9 }), esf(.27, [sg * 2.55, .62, z], { color: '#c8182a', esp: .8, dureza: 40, borde: .3 }, [.27, .12, .27]), cil(.3, .03, [sg * 2.55, .02, z], { color: '#9aa0aa' })); }
      h.push(caja(.5, .55, .5, [sg * 2.95, .28, .3 - 3.45], { color: '#16161a' }), caja(.45, .05, .45, [sg * 2.95, .58, .3 - 3.45], { color: '#c0c6d0', esp: .9 })); for (let k = 0; k < 14; k++) h.push(esf(.035, [sg * 2.95 + (k % 4) * .02, .66 + Math.floor(k / 4) * .03, -3.15 + (k % 3) * .03], { color: '#d8dde6', esp: 1, dureza: 80 })); }
    fg.push(N({ pos: [-1.55, 0, -.6], hijos: [cil(.05, .55, [0, .28, 0], { color: '#cfd3d8', esp: .9 }), esf(.3, [0, .64, 0], { color: '#c8182a', esp: .8, dureza: 40, borde: .3 }, [.3, .13, .3]), cil(.34, .03, [0, .02, 0], { color: '#9aa0aa' })] }));
    const cam = CAM(V.camara({ pos: [.3, 1.4, 2.4], mira: [-.2, 1.25, -10], fov: 62, arriba: arriba(0), lejos: 130 }), [.2, -2.2]);
    const fin = render2(h, fg, cam, { ambiente: { luz: { dir: [0, 1, .2], color: '#fff2d8', intensidad: 1 }, cielo: '#e8d4a8', suelo: '#6b1424', ambiente: .62, borde: { color: '#ffd08a', intensidad: .2 } }, sombras: { centro: [0, 0, -6], radio: 11 }, niebla: { color: '#e9d7ae', cerca: 10, lejos: 44 } });
    for (let i = 0; i < 6; i++) for (const sg of [-1, 1]) glow(V.proyectar(esc, cam, [sg * 3.3, 1.5, 1.2 - i * 1.15 * 2]), 150 - i * 12, 'rgba(255,170,60,A)', .35); glow(V.proyectar(esc, cam, [0, 3.5, -8]), 900, 'rgba(255,240,200,A)', .22);
    gente(cam, O.personajes || [{ x: .2, z: -2.2, o: bicho(HERO, { exp: 'sorpresa', camina: 1, ph: .3 }) }, { x: -1.1, z: -6, o: bicho(COMP, { exp: 'carcajada', pelo: '#c9b27a' }) }, { x: 1.2, z: -9.5, o: bicho({ cuerpo: '#d34a4a', pelo: '#3a2a1a', pant: '#2a2a40' }, { exp: 'aburrido' }) }, { x: -.3, z: -13, o: bicho(POLI, { exp: 'sospecha' }) }], { tinte: 'rgba(255,200,120,.12)', lado: [1, 'rgba(255,230,160,.25)'], suelo: 'rgba(90,10,30,.3)', bloom: .3 });
    fin(); acabado({ fase: 'final', vineta: .4, tinte: 'rgba(255,200,130,.35)' }); },
  oeste(t) {   // v4: calle del oeste de dia (ref. v03): arena con rodadas y piedras, fachadas falsas de colores con rotulo, porches, postes de telegrafo, mesetas
    AT.cieloRef(c, W, H, { hy: .5, t, semilla: 3, arriba: '#1f64c8', medio: '#4a92e8', horizonte: '#cfe6f8', sol: [.7, .25], bajas: 4, nubes: [{ x: .3, y: .42, ancho: .34, alfa: .97 }, { x: .82, y: .58, ancho: .26, alfa: .95 }, { x: .62, y: .2, ancho: .3, alfa: .9 }] });
    const h = [], fg = [], TA = AT.tex;
    const suelo = TX('calleOeste', 1024, 2048, (g, w, hh) => { const r = RND(41), wrap = (x, y, f) => { for (const dx of [-w, 0, w]) for (const dy of [-hh, 0, hh]) f(x + dx, y + dy); };   // arena continua (sin cortes de tesela): todo se pinta con vuelta en los bordes
      g.fillStyle = '#e4b97c'; g.fillRect(0, 0, w, hh);
      for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * hh, R = 60 + r() * 220, cl = r() < .5 ? '170,110,55' : '255,238,200', a = .05 + r() * .08; wrap(x, y, (X, Y) => { const gr = g.createRadialGradient(X, Y, 0, X, Y, R); gr.addColorStop(0, `rgba(${cl},${a})`); gr.addColorStop(1, `rgba(${cl},0)`); g.fillStyle = gr; g.fillRect(X - R, Y - R, R * 2, R * 2); }); }
      for (let i = 0; i < 60000; i++) { g.fillStyle = `rgba(${r() < .5 ? '150,95,45' : '255,240,205'},${.06 + r() * .12})`; g.fillRect(r() * w, r() * hh, 1 + r() * 2, 1 + r() * 2); }
      for (const [x0, ph] of [[300, 0], [430, 1.3], [610, 2.1], [740, .6]]) { const path = () => { g.beginPath(); for (let y = -8; y <= hh + 8; y += 16) { const x = x0 + Math.sin(y / hh * PI * 2 + ph) * 40 + Math.sin(y / hh * PI * 6 + ph * 2) * 10; y > -8 ? g.lineTo(x, y) : g.moveTo(x, y); } };
        path(); g.strokeStyle = 'rgba(150,95,45,.16)'; g.lineWidth = 22; g.stroke(); path(); g.strokeStyle = 'rgba(120,72,32,.3)'; g.lineWidth = 7; g.stroke(); g.save(); g.translate(-4, 0); path(); g.strokeStyle = 'rgba(255,240,210,.3)'; g.lineWidth = 2; g.stroke(); g.restore(); }
      for (let i = 0; i < 160; i++) { const x = r() * w, y = r() * hh, rr = 2 + r() * 5, col = mix('#c8945e', '#8a6040', r()), a0 = r() * 3; wrap(x, y, (X, Y) => { if (X < -20 || X > w + 20 || Y < -20 || Y > hh + 20) return; g.fillStyle = 'rgba(110,70,30,.25)'; g.beginPath(); g.ellipse(X + rr * .3, Y + rr * .35, rr, rr * .6, a0, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.ellipse(X, Y, rr, rr * .65, a0, 0, 7); g.fill(); g.strokeStyle = 'rgba(70,40,15,.55)'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = 'rgba(255,245,220,.45)'; g.beginPath(); g.ellipse(X - rr * .25, Y - rr * .25, rr * .4, rr * .22, a0, 0, 7); g.fill(); }); } });
    h.push(caja(80, .1, 140, [0, -.05, -50], { color: '#ffffff', mapa: suelo, repetir: [8, 7], esp: .03 }));
    // fachadas: dos filas enfrentadas, porche hacia la calle
    const ROT = ['SALOON', 'HOTEL', 'BANK', 'PHOTOGRAPHS', 'GENERAL STORE', 'BARBER', 'SHERIFF', 'POST OFFICE', 'ASSAY OFFICE', 'BLACKSMITH'], COL = ['#b83a2a', '#2f5fa8', '#8a5230', '#c89a58', '#3a7a6a', '#a8442e', '#e2d6b4', '#6a4a8a'];
    for (const sg of [-1, 1]) { let z = 4; for (let i = 0; i < 9; i++) { const w = 4.6 + ((i * 7 + (sg > 0 ? 3 : 0)) % 4) * .6, k = i * 2 + (sg > 0 ? 1 : 0);
      z -= w / 2; h.push(AT.fachadaOeste({ pos: [sg * 7.4, 0, z], rot: [0, -sg * PI / 2, 0], ancho: w, alto: 4 + (k % 3) * .7, color: COL[k % COL.length], rotulo: ROT[k % ROT.length], colorRotulo: k % 3 ? '#2a1810' : '#f2ead8', semilla: k + 1, porche: 2.2, barandilla: k % 2 === 0 }));
      z -= w / 2 + .25; } }
    // fondo: mesetas anaranjadas y llanura
    for (const [x, z, w, hh, s, col] of [[-16, -190, 30, 13, 1, '#dc7038'], [20, -215, 36, 16, 2, '#d8683a'], [-48, -230, 40, 11, 3, '#e88a4a'], [52, -240, 44, 12, 4, '#e07a44'], [0, -300, 140, 8, 5, '#eaa070']]) h.push(AT.meseta({ pos: [x, 0, z], ancho: w, alto: hh, semilla: s, color: col, fondo: 10 }));
    // postes de telegrafo con cables a lo largo de la calle (lado derecho, delante de los porches)
    const PZ = [6, -12, -30, -48, -66]; PZ.forEach(z => h.push(AT.poste({ pos: [4.6, 0, z], alto: 7.2 })));
    for (let i = 0; i < PZ.length - 1; i++) for (const x of [-.8, -.3, .3, .8]) h.push(AT.cable([4.6 + x, 7.2 - .15, PZ[i]], [4.6 + x, 7.2 - .15, PZ[i + 1]], .55, .02));
    // atrezo: barriles, cajas, abrevadero, carreta, cactus y matojos
    const caj = (x, z, s, ry) => caja(s, s, s, [x, s / 2, z], { color: '#ffffff', mapa: TA.madera('#a8784a', 'caja'), esp: .1 }, { rot: [0, ry, 0], bisel: .03 });
    h.push(AT.barril({ pos: [-4.6, .3, -3] }), AT.barril({ pos: [-4.1, .3, -2.4] }), AT.barril({ pos: [4.4, .3, -9.5] }), caj(-4.4, -5.2, .7, .3), caj(-4.5, -5.3, .5, .1), caj(4.3, -16, .8, -.2));
    h.push(N({ pos: [-4.2, 0, -11], hijos: [caja(2.2, .55, .7, [0, .5, 0], { color: '#ffffff', mapa: TA.madera('#7a5030', 'abr'), esp: .1 }), caja(2, .04, .5, [0, .72, 0], { color: '#5a8aa8', esp: 1, dureza: 80, emision: .1 }), caja(.12, .3, .12, [-.9, .12, 0], { color: '#3a2414' }), caja(.12, .3, .12, [.9, .12, 0], { color: '#3a2414' })] }));
    const rueda = (p, ry) => N({ pos: p, rot: [0, ry, 0], hijos: [N({ malla: V.malla.toro(.55, .05, 28, 8), rot: [PI / 2, 0, 0], mat: { color: '#5a3a20' } }), ...[0, 1, 2, 3, 4, 5].map(i => caja(.04, 1.05, .04, [0, 0, 0], { color: '#6a4628' }, { rot: [0, 0, i * PI / 6] })), cil(.1, .12, [0, 0, 0], { color: '#3a2414' }, .1, { rot: [PI / 2, 0, 0] })] });
    h.push(N({ pos: [3.4, 0, -24], rot: [0, .25, 0], hijos: [caja(1.5, .12, 3, [0, .75, 0], { color: '#ffffff', mapa: TA.madera('#9a6a3a', 'carro'), esp: .1 }), caja(.06, .5, 3, [-.72, 1.05, 0], { color: '#ffffff', mapa: TA.madera('#8a5a30', 'carro2') }), caja(.06, .5, 3, [.72, 1.05, 0], { color: '#ffffff', mapa: TA.madera('#8a5a30', 'carro2') }), caja(1.5, .5, .06, [0, 1.05, -1.47], { color: '#ffffff', mapa: TA.madera('#8a5a30', 'carro2') }),
      rueda([-.85, .55, -1], PI / 2), rueda([.85, .55, -1], PI / 2), rueda([-.85, .55, 1], PI / 2), rueda([.85, .55, 1], PI / 2), N({ malla: V.malla.cilindro(.9, .9, 2.6, 20, false), pos: [0, 1.1, .2], rot: [PI / 2, 0, 0], esc: [1, 1, .7], mat: { color: '#efe6d0', dobleCara: true, envolver: .4 } })] }));
    for (const [x, z, s] of [[-14, -40, 2.4], [13, -60, 3], [-3.2, -70, 1.6], [16, -30, 2.2], [-18, -70, 2.8]]) h.push(AT.cactus({ pos: [x, 0, z], alto: s, rot: [0, x, 0] }));
    const rr = RND(9); for (let i = 0; i < 14; i++) { const x = (rr() < .5 ? -1 : 1) * (2.5 + rr() * 2.5), z = 1 - rr() * 50, s = .1 + rr() * .1, ch = []; for (let k = 0; k < 7; k++) ch.push(esf(1, [(rr() - .5) * s * 1.6, s * (.3 + rr() * .5), (rr() - .5) * s * 1.6], { color: mix('#a8925a', '#7a7a42', rr()), esp: 0 }, [s * .6, s * .5, s * .6])); h.push(N({ pos: [x, 0, z], hijos: ch })); }
    for (let i = 0; i < 40; i++) { const x = (rr() - .5) * 14, z = 3 - rr() * 70, s = .04 + rr() * .08; h.push(esf(1, [x, s * .3, z], { color: mix('#a88a6a', '#7a6a5a', rr()), esp: .2 }, [s * 1.3, s * .7, s])); }
    fg.push(AT.barril({ pos: [2.6, 0, 2.3] }));
    const cam = CAM(V.camara({ pos: [.3, 1.35, 6.5], mira: [-.2, 1.9, -30], fov: 56, arriba: arriba(-.02), lejos: 260 }), [-.6, -1]);
    const fin = render2(h, fg, cam, { ambiente: { luz: { dir: [-.45, .75, .35], color: '#fff0d8', intensidad: 1.35 }, cielo: '#a8d0f8', suelo: '#e0b078', ambiente: .62, borde: { color: '#fff4dc', intensidad: .3 } }, sombras: { centro: [0, 0, -8], radio: 20 }, niebla: { color: '#e6d8c4', cerca: 90, lejos: 600 } });
    capa2D(() => { const r0 = RND(3); c.save(); for (let i = 0; i < 40; i++) { const x = r0() * W, y = H * (.55 + r0() * .4), rr2 = 1 + r0() * 2.5; c.fillStyle = `rgba(255,236,200,${.1 + r0() * .2})`; c.beginPath(); c.arc((x + t * 30 * (1 + r0())) % W, y, rr2, 0, 7); c.fill(); } c.restore(); });
    gente(cam, O.personajes || [{ x: -.6, z: -1, sombra: 1, o: bicho({ cuerpo: '#c4342a', sombra: '#8a1a1a', pelo: '#2a2018', pant: '#3a2a20', sombrero: 'vaqueroN' }, { exp: 'sospecha', brazoD: [.3, .45], brazoI: [-.25, .5] }) }, { x: 2.2, z: -9, sombra: 1, o: bicho({ cuerpo: '#4a8a8a', pelo: '#3a2a1a', pant: '#4a3a2a', sombrero: 'vaquero' }, { exp: 'aburrido' }) }, { x: -1.4, z: -18, sombra: 1, o: bicho({ cuerpo: '#8a5a30', pelo: '#3a2a1a', pant: '#2a2a40', sombrero: 'vaquero', colorSombrero: '#e8d8b0' }, { exp: 'preocupado' }) }], { tinte: 'rgba(255,220,170,.1)', lado: [1, 'rgba(255,245,220,.3)'], suelo: 'rgba(120,70,30,.28)', bloom: .18 });
    fin(); acabado({ fase: 'final', vineta: .3, tinte: 'rgba(255,215,160,.22)' }); },
  castillo(t) {   // v4 (ref. v09): sala de castillo con sillares, losas grandes, vidrieras, estandartes rojos y blancos, antorchas con luz, brasero y cordones
    fondoCielo('#1a1622', '#2a2230'); const h = [], fg = [], TA = AT.tex, X = 4.6, Z0 = 4, Z1 = -17, HT = 9, L = Z0 - Z1, zc = (Z0 + Z1) / 2;
    const muro = { color: '#ffffff', mapa: TA.piedra('#8a8aa0'), esp: .05 }, rep = (a, b) => [a / 3.4, b / 3.4];
    h.push(caja(2 * X + 2, .1, L, [0, -.05, zc], { color: '#ffffff', mapa: TA.losas('#8e7a78'), repetir: [(2 * X + 2) / 3.2, L / 3.2], esp: .25, dureza: 20 }));
    h.push(caja(.6, HT, L, [-X - .3, HT / 2, zc], Object.assign({ repetir: rep(L, HT) }, muro)), caja(.6, HT, L, [X + .3, HT / 2, zc], Object.assign({ repetir: rep(L, HT) }, muro)), caja(2 * X + 1.2, HT, .6, [0, HT / 2, Z1 - .3], Object.assign({ repetir: rep(2 * X, HT) }, muro)));
    h.push(caja(2 * X + 1.2, .3, L, [0, HT + .15, zc], { color: '#ffffff', mapa: TA.madera('#3a2418', 'techoC'), repetir: [4, 6] }));
    for (let z = Z0 - 1; z > Z1; z -= 3) h.push(caja(2 * X, .35, .35, [0, HT - .2, z], { color: '#ffffff', mapa: TA.madera('#4a3020', 'vigaC'), repetir: [4, .3] }));
    // pilastras con basa y capitel; antorcha en cada una
    const PIL = [-1.2, -6.4, -11.6], ANT = [];
    for (const sg of [-1, 1]) for (const z of PIL) { const x = sg * (X - .35); h.push(caja(.9, HT, .9, [x, HT / 2, z], Object.assign({ repetir: [.3, HT / 3.4] }, muro), { bisel: .03 }), caja(1.1, .35, 1.1, [x, .17, z], { color: '#ffffff', mapa: TA.piedra('#a8a2b6'), repetir: [.3, .1] }, { bisel: .04 }), caja(1.1, .3, 1.1, [x, HT - .7, z], { color: '#ffffff', mapa: TA.piedra('#a8a2b6'), repetir: [.3, .1] }, { bisel: .04 }));
      const pa = [x - sg * .5, 2.3, z]; h.push(AT.antorcha({ pos: pa, rot: [0, -sg * PI / 2, 0], fase: z * 3 + sg }, t)); ANT.push([pa[0] - sg * .32, pa[1] + .72, pa[2]]); }
    // fondo: dos vidrieras con estandartes entre ellas y a los lados; tarima con trono
    for (const x of [-2, 2]) h.push(AT.vidriera({ pos: [x, 2.4, Z1 + .02], ancho: 1.4, alto: 3.8, luz: 1 }));
    for (const x of [-3.6, 0, 3.6]) h.push(AT.estandarte({ pos: [x, 2.2, Z1 + .35], ancho: 1.05, alto: 3.6 }));
    h.push(caja(6, .25, 3, [0, .125, Z1 + 1.6], { color: '#ffffff', mapa: TA.piedra('#a8a2b6'), repetir: [2, .2] }, { bisel: .03 }), caja(5, .25, 2.4, [0, .375, Z1 + 1.4], { color: '#ffffff', mapa: TA.piedra('#a8a2b6'), repetir: [2, .2] }, { bisel: .03 }));
    const oro = { color: '#d8a838', esp: 1, dureza: 60 }, rojo = { color: '#a81828', esp: .2, envolver: .3 };
    h.push(N({ pos: [0, .5, Z1 + 1.1], hijos: [caja(1.3, .5, 1, [0, .25, 0], { color: '#ffffff', mapa: TA.madera('#6a3a20', 'trono') }), caja(1.1, .14, .9, [0, .55, .02], rojo, { bisel: .05 }), caja(1.3, 2.2, .18, [0, 1.3, -.42], { color: '#ffffff', mapa: TA.madera('#6a3a20', 'trono') }), caja(.9, 1.5, .08, [0, 1.25, -.32], rojo, { bisel: .04 }), esf(.12, [-.6, 2.45, -.42], oro), esf(.12, [.6, 2.45, -.42], oro), caja(.14, .5, .9, [-.62, .75, 0], { color: '#ffffff', mapa: TA.madera('#6a3a20', 'trono') }), caja(.14, .5, .9, [.62, .75, 0], { color: '#ffffff', mapa: TA.madera('#6a3a20', 'trono') })] }));
    // alfombra roja con ribete dorado hasta la tarima, entre cordones
    h.push(caja(1.6, .02, L - 3.6, [0, .01, zc + 1.5], { color: '#6a1420', esp: .1 }), caja(1.76, .015, L - 3.6, [0, .006, zc + 1.5], { color: '#c89a38', esp: .5 }));
    h.push(AT.cordon({ postes: [[-1.3, 1.5], [-1.3, -2.5], [-1.3, -6.5], [-1.3, -10.5]] }), AT.cordon({ postes: [[1.3, 1.5], [1.3, -2.5], [1.3, -6.5], [1.3, -10.5]] }));
    // puerta de madera con arco en el muro derecho; estandartes en los muros
    const arco = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * PI; arco.push([Math.cos(a) * .9, 2.2 + Math.sin(a) * .9]); } const pts = [[.9, 0], ...arco, [-.9, 0]];
    h.push(N({ pos: [X - .02, 0, -3.8], rot: [0, -PI / 2, 0], hijos: [N({ malla: V.malla.extrusion(pts.map(([x, y]) => [x * 1.25, y < .01 ? 0 : (y - 2.2) * 1.25 + 2.2]), .25, 'arcoP'), mat: { color: '#ffffff', mapa: TA.piedra('#b0aabe'), repetir: [.5, .5] } }), N({ malla: V.malla.extrusion(pts, .12, 'puertaC'), pos: [0, 0, .1], mat: { color: '#ffffff', mapa: TA.madera('#6a4428', 'puerta'), repetir: [1, 1] } }),
      ...[.6, 1.7, 2.6].map(y => caja(1.7, .1, .04, [0, y, .23], { color: '#2a2a30', esp: .6 })), N({ malla: V.malla.toro(.12, .025, 20, 8), pos: [.5, 1.2, .26], rot: [PI / 2, 0, 0], mat: { color: '#2a2a30', esp: .8 } })] }));
    for (const z of [-9, 1]) h.push(AT.estandarte({ pos: [-X + .05, 2.4, z], rot: [0, PI / 2, 0], ancho: 1, alto: 3.2, color: '#2a4aa8', franja: '#f0d040' }));
    h.push(AT.estandarte({ pos: [X - .05, 2.4, -9], rot: [0, -PI / 2, 0], ancho: 1, alto: 3.2 }));
    // brasero, barril, cubo y banco
    h.push(AT.brasero({ pos: [2.9, 0, -1.2] }, t), AT.barril({ pos: [-3.5, 0, -8.6] }), AT.barril({ pos: [-3.6, 0, -7.8] }));
    h.push(N({ pos: [-3.7, 0, -3.8], rot: [0, PI / 2, 0], hijos: [caja(2.4, .1, .45, [0, .45, 0], { color: '#ffffff', mapa: TA.madera('#7a5030', 'banco') }), caja(.1, .45, .4, [-1, .22, 0], { color: '#5a3820' }), caja(.1, .45, .4, [1, .22, 0], { color: '#5a3820' })] }));
    fg.push(AT.antorcha({ pos: [-2.2, 1.9, 2.6], rot: [0, .4, 0], fase: 2 }, t));
    const cam = CAM(V.camara({ pos: [.7, 1.45, 3.4], mira: [-.2, 1.75, -14], fov: 62, arriba: arriba(.02), lejos: 60 }), [-.7, -1.6]);
    const fl = k => .85 + .15 * Math.sin(t * 9 + k * 2.1);
    const puntos = ANT.filter((p, i) => i % 3 !== 2).slice(0, 4).map((p, i) => ({ pos: p, color: '#ffa040', intensidad: 1.5 * fl(i), radio: 4.5 })); puntos.push({ pos: [2.9, 1.4, -1.2], color: '#ff8a30', intensidad: 1.8 * fl(9), radio: 4 }, { pos: [0, 4, Z1 + 1], color: '#a0b0ff', intensidad: 1, radio: 7 });
    const fin = render2(h, fg, cam, { ambiente: { luz: { dir: [.3, .8, .5], color: '#b8b8e0', intensidad: .3 }, cielo: '#5a5a7a', suelo: '#3a2c28', ambiente: .46, borde: { color: '#ffb070', intensidad: .25 } }, puntos, sombras: { centro: [0, 0, -5], radio: 12 }, niebla: { color: '#221c2c', cerca: 12, lejos: 34 } });
    for (const [i, p] of ANT.entries()) glow(V.proyectar(esc, cam, p), 260, 'rgba(255,170,70,A)', .45 * fl(i));
    glow(V.proyectar(esc, cam, [2.9, 1.3, -1.2]), 420, 'rgba(255,140,50,A)', .5 * fl(9));
    for (const x of [-2, 2]) rayo(V.proyectar(esc, cam, [x, 4.4, Z1 + .1]), V.proyectar(esc, cam, [x * .6, 0, Z1 + 6]), 70, 260, 'rgba(190,200,255,A)', .1);
    capa2D(() => { const r0 = RND(8); c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 50; i++) { c.fillStyle = `rgba(255,190,120,${.12 + r0() * .25})`; c.beginPath(); c.arc(r0() * W, (H * (.3 + r0() * .6) - t * 40 * (1 + r0())) % H, 1 + r0() * 2, 0, 7); c.fill(); } c.restore(); });
    gente(cam, O.personajes || [{ x: -.8, z: -1.6, o: bicho({ cuerpo: '#2a4aa8', pelo: '#6b3b1e', pant: '#3a3550' }, { exp: 'sorpresa', brazoD: [.4, .3] }) }, { x: 2.2, z: -6.5, o: bicho({ cuerpo: '#4a8a3a', pelo: '#2a2018', pant: '#3a2a20' }, { exp: 'sospecha' }) }, { x: .1, z: -14.8, y: .5, esc: 1.05, o: bicho({ cuerpo: '#8a1a2a', pelo: '#c9b27a', pant: '#2a1a20', acc: 'corbata' }, { exp: 'carcajada' }) }], { tinte: 'rgba(255,170,100,.12)', lado: [-1, 'rgba(255,190,110,.35)'], suelo: 'rgba(30,15,20,.35)', bloom: .22 });
    fin(); acabado({ fase: 'final', vineta: .55, tinte: 'rgba(200,170,200,.18)' }); },
  saloon(t) {   // v4 (ref. v03 interior): papel adamascado rojo, zocalo de madera con paneles, molduras, barra con espejo y botellas, mesas redondas de poquer, sillas de madera curvada, piano y lamparas de aceite
    fondoCielo('#1a0c0a', '#2a1410'); const h = [], fg = [], TA = AT.tex, X = 5, Z0 = 3.5, Z1 = -12, HT = 4.2, L = Z0 - Z1, zc = (Z0 + Z1) / 2;
    const damasco = TX('salDamasco', 256, 256, (g, w, hh) => { const r = RND(51); g.fillStyle = '#7e1a1e'; g.fillRect(0, 0, w, hh); ruido(g, w, hh, 3000, .06, r);
      const motivo = (cx, cy, k) => { g.save(); g.translate(cx, cy); g.scale(k, k); g.fillStyle = '#9a2a2c'; g.beginPath(); g.moveTo(0, -56); g.bezierCurveTo(30, -36, 34, -6, 14, 18); g.bezierCurveTo(30, 30, 22, 52, 0, 60); g.bezierCurveTo(-22, 52, -30, 30, -14, 18); g.bezierCurveTo(-34, -6, -30, -36, 0, -56); g.fill();
        g.strokeStyle = 'rgba(232,180,90,.55)'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#6a1216'; g.beginPath(); g.ellipse(0, 0, 9, 22, 0, 0, 7); g.fill();
        for (const sg of [-1, 1]) { g.strokeStyle = 'rgba(232,180,90,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(sg * 16, -10); g.bezierCurveTo(sg * 46, -30, sg * 52, 4, sg * 34, 10); g.bezierCurveTo(sg * 24, 12, sg * 26, 0, sg * 34, 0); g.stroke(); } g.restore(); };
      for (const [x, y] of [[0, 0], [w, 0], [0, hh], [w, hh], [w / 2, hh / 2]]) motivo(x, y, .95);
      const gr = g.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, 'rgba(0,0,0,.06)'); gr.addColorStop(1, 'rgba(0,0,0,.12)'); g.fillStyle = gr; g.fillRect(0, 0, w, hh); });
    const paneles = TX('salPaneles', 512, 256, (g, w, hh) => { const r = RND(52); g.drawImage(TA.madera('#5a3018', 'zocalo'), 0, 0, w, hh);
      for (let i = 0; i < 2; i++) { const x = 20 + i * 256, y = 34, pw = 216, ph = 188; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y, pw, ph); g.fillStyle = 'rgba(255,210,150,.16)'; g.fillRect(x + 6, y + 6, pw - 12, ph - 12); g.drawImage(TA.madera('#6a3a1e', 'panel'), x + 14, y + 14, pw - 28, ph - 28);
        g.strokeStyle = 'rgba(20,8,4,.7)'; g.lineWidth = 3; g.strokeRect(x + 14, y + 14, pw - 28, ph - 28); g.strokeStyle = 'rgba(255,210,150,.25)'; g.lineWidth = 2; g.strokeRect(x + 3, y + 3, pw - 6, ph - 6); } });
    const fieltro = TX('salFieltro', 256, 256, (g, w, hh) => { const r = RND(53); g.fillStyle = '#2a6a3a'; g.fillRect(0, 0, w, hh); ruido(g, w, hh, 5000, .08, r); const gr = g.createRadialGradient(w / 2, hh / 2, 0, w / 2, hh / 2, w * .6); gr.addColorStop(0, 'rgba(255,255,220,.12)'); gr.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = gr; g.fillRect(0, 0, w, hh); });
    const madS = { color: '#ffffff', mapa: TA.madera('#7a4424', 'salS'), esp: .3, dureza: 30 }, oscuro = { color: '#3a1c0e', esp: .3 }, laton = { color: '#d8a838', esp: 1, dureza: 60 };
    h.push(caja(2 * X, .1, L, [0, -.05, zc], { color: '#ffffff', mapa: TA.madera('#6a3a1c', 'tablasSal2'), repetir: [2 * X / 2.2, L / 1.2], esp: .35, dureza: 25 }));
    h.push(caja(2 * X, .12, L, [0, HT + .06, zc], { color: '#ffffff', mapa: TA.madera('#24120a', 'techoSal2'), repetir: [3, 5] }));
    for (let z = Z0 - .5; z > Z1; z -= 2.5) h.push(caja(2 * X, .25, .25, [0, HT - .12, z], oscuro));
    const muroS = (w, pos, ry) => N({ pos, rot: [0, ry, 0], hijos: [caja(w, HT - 1.15, .1, [0, 1.15 + (HT - 1.15) / 2, 0], { color: '#ffffff', mapa: damasco, repetir: [w / 1.1, (HT - 1.15) / 1.1], esp: .15 }), caja(w, 1.15, .14, [0, .575, .02], { color: '#ffffff', mapa: paneles, repetir: [w / 2.3, 1], esp: .3 }),
      caja(w, .1, .22, [0, 1.17, .06], oscuro), caja(w, .2, .2, [0, .1, .06], oscuro), caja(w, .22, .24, [0, HT - .11, .06], { color: '#4a2414', esp: .3 }), caja(w, .06, .2, [0, HT - .28, .05], laton)] });
    h.push(muroS(L, [-X, 0, zc], PI / 2), muroS(L, [X, 0, zc], -PI / 2), muroS(2 * X, [0, 0, Z1], 0));
    // barra al fondo: mostrador, reposapies de laton, estante con espejo y botellas
    h.push(caja(7, 1.1, .9, [0, .55, Z1 + 2], { color: '#ffffff', mapa: paneles, repetir: [7 / 2.3, 1], esp: .3 }), caja(7.3, .1, 1.1, [0, 1.15, Z1 + 2], { color: '#4a2414', esp: .7, dureza: 50 }), cil(.035, 7, [0, .22, Z1 + 2.55], laton, .035, { rot: [0, 0, PI / 2] }));
    h.push(caja(6.6, 1.5, .08, [0, 2.35, Z1 + .2], { color: '#ffffff', mapa: estante, emision: .35 }), caja(6.9, .14, .45, [0, 3.15, Z1 + .3], oscuro), caja(6.9, .12, .45, [0, 1.55, Z1 + .3], oscuro), caja(.16, 1.7, .4, [-3.4, 2.35, Z1 + .3], oscuro), caja(.16, 1.7, .4, [3.4, 2.35, Z1 + .3], oscuro));
    h.push(caja(2.6, .5, .06, [0, 3.55, Z1 + .15], { color: '#ffffff', mapa: rotulo('salR', 'SALOON', '#2a1408', '#e8c070', ''), emision: .3 }));
    for (let i = 0; i < 8; i++) h.push(botella(-2.8 + i * .8, 1.2, Z1 + 1.9, ['#4fb56a', '#c8702a', '#e8dcc0', '#2a7ac8'][i % 4]));
    for (let i = 0; i < 5; i++) h.push(N({ pos: [-2.4 + i * 1.2, 0, Z1 + 3.1], hijos: [cil(.2, .07, [0, .8, 0], { color: '#8a1a1a', esp: .3 }), cil(.03, .78, [0, .4, 0], laton), cil(.16, .03, [0, .02, 0], laton)] }));
    // mesas de poquer con fieltro, fichas y cartas; sillas de madera curvada
    const silla2 = (x, z, ry) => N({ pos: [x, 0, z], rot: [0, ry, 0], hijos: [cil(.22, .05, [0, .46, 0], madS), ...[[-.15, -.15], [.15, -.15], [-.15, .15], [.15, .15]].map(([a, b]) => cil(.022, .46, [a, .23, b], oscuro, .018)), cil(.02, .5, [-.16, .72, .17], oscuro), cil(.02, .5, [.16, .72, .17], oscuro), N({ malla: V.malla.toro(.17, .022, 24, 8), pos: [0, .95, .17], rot: [PI / 2, 0, 0], esc: [1, 1, 1.3], mat: oscuro }), N({ malla: V.malla.toro(.18, .018, 24, 8), pos: [0, .25, 0], mat: oscuro })] });
    const mesaP = (x, z, k) => { const hs = [cil(.85, .08, [0, .8, 0], madS), cil(.78, .02, [0, .845, 0], { color: '#ffffff', mapa: fieltro }), cil(.09, .78, [0, .4, 0], oscuro, .12), cil(.4, .05, [0, .03, 0], oscuro, .45)]; const r0 = RND(60 + k);
      for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .3; for (let j = 0; j < 3 + i; j++) hs.push(cil(.035, .012, [Math.cos(a) * .45 + (r0() - .5) * .04, .86 + j * .013, Math.sin(a) * .45], { color: ['#d82a2a', '#2a5ad8', '#f4f4f4', '#1a1a1a'][i], esp: .5 })); }
      for (let i = 0; i < 5; i++) hs.push(caja(.09, .004, .13, [-.2 + i * .1, .858, (r0() - .5) * .15], { color: '#ffffff', emision: .1 }, { rot: [0, (r0() - .5) * .6, 0] })); hs.push(cil(.04, .12, [.3, .92, -.3], { color: '#e8b040', esp: .9, alfa: .8 }), botella(-.35, .85, .25, '#5a3010'));
      return N({ pos: [x, 0, z], hijos: hs }); };
    for (const [x, z, k] of [[-2.4, -3.4, 1], [2.3, -6.2, 2], [-2.6, -8.4, 3]]) { h.push(mesaP(x, z, k)); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .6 + k; h.push(silla2(x + Math.cos(a) * 1.15, z + Math.sin(a) * 1.15, -a - PI / 2)); } }
    // piano vertical en el muro izquierdo y puertas batientes a la derecha
    h.push(N({ pos: [-X + .4, 0, -5.6], rot: [0, PI / 2, 0], hijos: [caja(1.6, 1.3, .6, [0, .65, 0], { color: '#ffffff', mapa: TA.madera('#3a1a0e', 'piano'), esp: .6, dureza: 50 }), caja(1.5, .06, .26, [0, .78, .38], { color: '#f8f4e8' }), ...Array.from({ length: 12 }, (_, i) => caja(.05, .03, .15, [-.66 + i * .12, .82, .33], { color: '#141012' })), caja(1.66, .08, .66, [0, 1.34, 0], oscuro), cil(.05, .12, [-.5, 1.44, 0], { color: '#e8c040', emision: .8 })] }));
    for (const sg of [-1, 1]) h.push(N({ pos: [X - .05, 0, -1.5 + sg * .55], rot: [0, -PI / 2 + sg * .25 * Math.sin(t * 1.3), 0], hijos: [caja(.55, 1.1, .05, [-sg * .27, 1.35, 0], { color: '#ffffff', mapa: paneles, repetir: [.5, 1] }), caja(.55, .2, .06, [-sg * .27, 1.95, 0], oscuro)] }));
    h.push(caja(.02, 2.7, 1.3, [X - .08, 1.35, -1.5], { color: '#ffe2a8', emision: .9 }));
    h.push(caja(.04, .9, .66, [-X + .09, 2.3, -1.8], { color: '#ffffff', mapa: cartel('w1', 'WANTED', 'REWARD'), emision: .1 }), caja(.04, .9, .66, [X - .09, 2.3, -4.4], { color: '#ffffff', mapa: cartel('w2', 'WANTED', '$500'), emision: .1 }));
    // lamparas de aceite colgadas
    const LAMP = [[-2.4, -3.4], [2.3, -6.2], [0, -10], [-2.6, -8.4]];
    for (const [x, z] of LAMP) h.push(cil(.008, .9, [x, HT - .45, z], { color: '#222' }), cil(.24, .1, [x, 3.05, z], laton, .06), N({ malla: V.malla.esfera(16), pos: [x, 2.82, z], esc: [.13, .17, .13], mat: { color: '#fff0c0', emision: 1.4, tinta: false } }), cil(.1, .06, [x, 2.62, z], laton, .14));
    fg.push(mesaP(2.7, 1.2, 9));
    const cam = CAM(V.camara({ pos: [.5, 1.5, 3.0], mira: [-.4, .95, -10], fov: 58, arriba: arriba(.02), lejos: 50 }), [-.6, -1.6]);
    const fl = k => .9 + .1 * Math.sin(t * 7 + k * 1.7);
    const puntos = LAMP.map(([x, z], i) => ({ pos: [x, 2.7, z], color: '#ffc070', intensidad: 1.2 * fl(i), radio: 4 })); puntos.push({ pos: [X - .6, 1.6, -1.5], color: '#ffe8b0', intensidad: 1.2, radio: 4 });
    const fin = render2(h, fg, cam, { ambiente: { luz: { dir: [.4, .8, .4], color: '#ffd9a0', intensidad: .35 }, cielo: '#6a3a28', suelo: '#3a1c10', ambiente: .4, borde: { color: '#ffb070', intensidad: .25 } }, puntos, sombras: { centro: [0, 0, -4], radio: 9 }, niebla: { color: '#2a1410', cerca: 12, lejos: 30 } });
    for (const [i, [x, z]] of LAMP.entries()) glow(V.proyectar(esc, cam, [x, 2.82, z]), 230, 'rgba(255,190,110,A)', .4 * fl(i));
    rayo(V.proyectar(esc, cam, [X - .1, 2.4, -1.5]), V.proyectar(esc, cam, [1.6, 0, -1.2]), 90, 300, 'rgba(255,220,160,A)', .12);
    capa2D(() => { const r0 = RND(5); c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 45; i++) { c.fillStyle = `rgba(255,220,170,${.08 + r0() * .2})`; c.beginPath(); c.arc(r0() * W, H * (.25 + r0() * .5) + Math.sin(t + i) * 5, 1 + r0() * 2, 0, 7); c.fill(); } c.restore(); });
    gente(cam, O.personajes || [{ x: -.6, z: -1.6, o: bicho({ cuerpo: '#c4342a', pelo: '#2a2018', pant: '#3a2a20', sombrero: 'vaqueroN' }, { exp: 'pícaro', brazoD: [.5, .1] }) }, { x: -1.5, z: -4.3, o: bicho({ cuerpo: '#4a8a8a', pelo: '#3a2a1a', pant: '#4a3a2a', sombrero: 'vaquero' }, { exp: 'sorpresa' }) }, { x: 1.2, z: -7.1, o: bicho({ cuerpo: '#7b4fb0', pelo: '#c9b27a', pant: '#2a2a40' }, { exp: 'carcajada' }) }, { x: .6, z: Z1 + 1.1, o: bicho({ cuerpo: '#f0ece0', pelo: '#2a2018', pant: '#2a2a30', acc: 'corbata' }, { exp: 'aburrido' }) }], { tinte: 'rgba(255,170,90,.12)', lado: [1, 'rgba(255,210,130,.3)'], suelo: 'rgba(40,15,5,.4)', bloom: .14 });
    fin(); acabado({ fase: 'final', vineta: .55, tinte: 'rgba(255,150,100,.16)' }); },
  barrio(t) {
    const h = [], fg = [], ces = AT.tex.cesped('#5cb83a');
    h.push(caja(80, .1, 80, [0, -.05, -20], { color: '#ffffff', mapa: ces, repetir: [26, 26], esp: .05, envolver: .3 }));
    h.push(caja(80, .06, 7, [0, -.02, 9], { color: '#ffffff', mapa: AT.tex.asfalto(), repetir: [16, 1.4], esp: .2 }), caja(80, .06, .14, [0, .015, 9], { color: '#f2d040', emision: .1 }));
    for (let x = -40; x < 40; x += 3) h.push(caja(1.6, .02, .14, [x, .02, 9.9], { color: '#f4f4f0' }));
    h.push(caja(80, .2, 2.2, [0, .08, 4.4], { color: '#ffffff', mapa: AT.tex.acera(), repetir: [32, 1] }), caja(80, .22, .2, [0, .09, 5.55], { color: '#c8c6c0' }));
    h.push(caja(3.2, .1, 13, [3.6, .02, -3.2], { color: '#ffffff', mapa: AT.tex.acera(), repetir: [1.3, 5] }));
    h.push(AT.casa({ pos: [-.6, 0, -12.5], ancho: 9, fondo: 7, color: '#f4f0e4', tejado: '#46506a', contra: '#36588c', semilla: 1 }));
    h.push(AT.casa({ pos: [-15, 0, -13], rot: [0, .25, 0], ancho: 8, fondo: 7, color: '#e8d9b0', tejado: '#7a3a2a', contra: '#5a3a2a', semilla: 2 }), AT.casa({ pos: [14, 0, -14], rot: [0, -.2, 0], ancho: 8, fondo: 7, color: '#cfe0e8', tejado: '#3a3a44', contra: '#2a2a2a', semilla: 3, porche: false }));
    h.push(AT.coche({ pos: [3.6, 0, -1.6], rot: [0, -.12, 0], color: '#d8262a', tipo: 'sedan' }), AT.coche({ pos: [-9, 0, 8.2], rot: [0, PI / 2, 0], color: '#f2f2f0', tipo: 'suv', llanta: '#c8ccd4', radios: 6 }));
    for (const [x, z, al, se, tp] of [[-6.5, -6, 7.5, 1], [8, -8, 8, 2], [-20, -24, 9, 3], [20, -26, 9.5, 4, 'alto'], [-2, -30, 10, 5], [11, -30, 9, 6, 'pino'], [-12, -34, 11, 7, 'pino'], [5, -38, 9, 8], [-28, -30, 9, 9], [26, -36, 10, 10]]) h.push(AT.arbolPlano({ pos: [x, 0, z], alto: al, semilla: se, tipo: tp }));
    h.push(AT.valla({ desde: [-11, -5.5], hasta: [-5.2, -5.5] }), AT.valla({ desde: [6, -5.5], hasta: [12, -5.5] }), AT.seto({ pos: [-3.8, 0, -7.8], largo: 4 }), AT.seto({ pos: [1.4, 0, -7.8], largo: 1.6, semilla: 2 }));
    h.push(AT.buzon({ pos: [-2.8, 0, 3.1] }), AT.poste({ pos: [-4, 0, 6.1] }), AT.poste({ pos: [16, 0, 6.1] }), AT.poste({ pos: [-24, 0, 6.1] }));
    for (const [y, dx] of [[7.15, -.8], [7.15, .8], [6.65, -.3]]) h.push(AT.cable([-24 + dx * .8, y, 6.1], [-4 + dx * .8, y, 6.1], .55), AT.cable([-4 + dx * .8, y, 6.1], [16 + dx * .8, y, 6.1], .55));
    h.push(AT.cesped({ x0: -16, x1: 2, z0: -6, z1: 3.3, alto: .1, semilla: 1, briznas: false }), AT.hierba({ x0: -9, x1: 2, z0: -4, z1: 3.3, cerca: [-1.2, 3.3], r0: 3.2, densidad: +(qp('dens') || 2200), alto: .17 }), AT.cesped({ x0: 5.2, x1: 16, z0: -6, z1: 3.3, alto: .1, semilla: 3 }));
    for (const [x, z] of [[-3.6, -.8], [-2.2, 2.3], [5.8, 1.6]]) h.push(esf(.4, [x, .1, z], { color: '#4f9a32', envolver: .4 }, [.5, .32, .45]), ...[0, 1, 2].map(i => esf(.09, [x - .2 + i * .2, .4, z + .2], { color: ['#ff6a8a', '#ffd84a', '#ffffff'][i], emision: .15 })));
    const cam = CAM(V.camara({ pos: [-1.4, 1.15, 5.8], mira: [2.4, 1.45, -8], fov: 58, arriba: [0, 1, 0], lejos: 160 }), [1.1, 1.1], { realista: true }); AT.mirar(h, cam);
    AT.cieloRef(c, W, H, { hy: plano() === 'medio' ? .42 : .5, t, semilla: 1 });
    const fin = render2(h, fg, cam, { ambiente: { luz: { dir: [-.45, .8, .5], color: '#fff4dc', intensidad: 1.25 }, cielo: '#a8d4ff', suelo: '#6aa040', ambiente: .62, borde: { color: '#ffffff', intensidad: .25 } }, sombras: { centro: [0, 0, -5], radio: 19, tam: 3072 }, niebla: { color: '#cfe6ff', cerca: 40, lejos: 150 } });
    gente(cam, O.personajes || [{ x: 1.1, z: 1.1, o: bicho(HERO, { exp: 'sospecha', gesto: 'senala', tg: 1, giro: .3 }) }, { x: -.2, z: -.4, o: bicho(COMP, { exp: 'sorpresa', gesto: 'manos_cabeza', tg: 1 }) }, { x: -2.4, z: -3.8, o: bicho(POLI, { exp: 'aburrido', camina: 1 }) }], { tinte: 'rgba(255,250,230,.06)', lado: [-1, 'rgba(255,250,220,.22)'], suelo: 'rgba(20,60,10,.2)', bloom: .15 });
    fin(); acabado({ fase: 'final', vineta: .25, tinte: 'rgba(255,245,220,.15)' }); },
  carretera(t) {
    const h = [];
    h.push(caja(18, .06, 260, [0, -.02, -100], { color: '#ffffff', mapa: AT.tex.asfalto(), repetir: [3, 50], esp: .25, dureza: 20 }));
    for (let z = 10; z > -200; z -= 9) for (const x of [-3, 3]) h.push(caja(.16, .02, 3.6, [x, .02, z], { color: '#f4f4f0' }, { bisel: 0 }));
    for (const x of [-8.6, 8.6]) h.push(caja(.2, .02, 260, [x, .02, -100], { color: '#f4f4f0' }, { bisel: 0 }));
    h.push(caja(3, .07, 260, [-10.5, -.01, -100], { color: '#ffffff', mapa: AT.tex.acera(), repetir: [1, 80] }));
    h.push(AT.cesped({ x0: -40, x1: -12, z0: -220, z1: 12, alto: .08, briznas: false }), AT.cesped({ x0: 9.2, x1: 40, z0: -220, z1: 12, alto: .08, briznas: false }));
    h.push(AT.muro({ desde: [-13.5, 12], hasta: [-13.5, -220], alto: 3.6 }));
    const r = AT.rng(17);
    for (let i = 0; i < 150; i++) { const z = 4 - i * 1.6 - r() * 3, lado = i % 2 === 0 ? 1 : -1, x = lado < 0 ? -16 - r() * 18 : 11 + r() * 14, tp = r() < .22 ? 'pino' : (r() < .3 ? 'alto' : 'frondoso'); h.push(AT.arbolPlano({ pos: [x, 0, z], alto: (tp === 'pino' ? 11 : 8) * (.75 + r() * .5), tipo: tp, semilla: i })); }
    for (let i = 0; i < 90; i++) { const z = -30 - i * 2.2 - r() * 2, x = 14 + r() * 40, tp = r() < .25 ? 'pino' : 'frondoso'; h.push(AT.arbolPlano({ pos: [x, 0, z], alto: (tp === 'pino' ? 12 : 9) * (.7 + r() * .6), tipo: tp, semilla: 200 + i })); }   // linea de arboles al fondo a la derecha
    for (let i = 0; i < 60; i++) { const z = -60 - i * 2.6 - r() * 2, x = -36 - r() * 30; h.push(AT.arbolPlano({ pos: [x, 0, z], alto: 10 * (.7 + r() * .6), tipo: r() < .3 ? 'pino' : 'frondoso', semilla: 300 + i })); }
    for (let z = -6; z > -220; z -= 38) { h.push(AT.poste({ pos: [12, 0, z] })); h.push(AT.poste({ pos: [-16, 0, z - 12] })); }
    h.push(AT.coche({ pos: [2.9, 0, -4.2], rot: [0, PI - .75 + Math.sin(t) * .02, 0], color: '#e0161e', tipo: 'sedan' }), AT.coche({ pos: [-.6, 0, -10], rot: [0, .05, 0], color: '#f2f2f0', tipo: 'suv', llanta: '#2a2c32', radios: 6 }), AT.coche({ pos: [4.2, 0, -46], color: '#2a5ad8', tipo: 'sedan' }), AT.coche({ pos: [-4.4, 0, -70], color: '#8a8e96', tipo: 'suv' }));
    const cam = CAM(V.camara({ pos: [1.2, 1.25, 3.5], mira: [-1.6, 1.3, -20], fov: 52, arriba: [0, 1, 0], lejos: 260 }), null, { realista: true });
    POST.enfoque = { distancia: 9, rango: 8, radio: 5 }; AT.mirar(h, cam);
    AT.cieloRef(c, W, H, { hy: +(qp('hy') || .47), t, semilla: 2 });
    const fin = render2(h, [], cam, { ambiente: { luz: { dir: [-.5, .75, .45], color: '#fff6e4', intensidad: 1.3 }, cielo: '#9ccaff', suelo: '#7a7a70', ambiente: .62, borde: { color: '#ffffff', intensidad: .2 } }, sombras: { centro: [1, 0, -8], radio: 16, tam: 3072 }, niebla: { color: '#d4e8fb', cerca: 70, lejos: 420 } });
    gente(cam, O.personajes || [], {}); fin(); acabado({ fase: 'final', vineta: .15, tinte: 'rgba(255,245,225,.1)' }); },
  taller(t) {
    AT.cielo(c, W, H, '#1f6fe0', '#cfeaff', .55); const ang = +(qp('ang') || 35) * PI / 180, d = +(qp('d') || 7), tipo = qp('tipo') || 'sedan';
    const h = [caja(40, .06, 40, [0, -.03, 0], { color: '#ffffff', mapa: AT.tex.asfalto(), repetir: [8, 8], esp: .2 }), AT.coche({ pos: [0, 0, 0], color: qp('col') || '#d81e24', tipo })];
    if (qp('cesped')) h.push(AT.cesped({ x0: -6, x1: 6, z0: 1.5, z1: 8, alto: +(qp('al') || .12), briznas: false }), AT.hierba({ x0: -6, x1: 6, z0: 1.5, z1: 8, densidad: +(qp('dens') || 2200), alto: .17 }));
    const cam = CAM(V.camara({ pos: [Math.sin(ang) * d, +(qp('y') || 1.4), Math.cos(ang) * d], mira: [0, .7, 0], fov: 40, lejos: 120 }), null, { realista: true }); POST.enfoque = null;
    const fin = render2(h, [], cam, { ambiente: { luz: { dir: [-.5, .75, .45], color: '#fff6e4', intensidad: 1.3 }, cielo: '#9ccaff', suelo: '#7a7a70', ambiente: .6, borde: { color: '#ffffff', intensidad: .25 } }, sombras: { centro: [0, 0, 0], radio: 5 } });
    gente(cam, O.personajes || [], {}); fin(); acabado({ fase: 'final', vineta: .15 }); },
  premios(t) {   // v4 (ref. v10): vestibulo de loteria: pared amarilla OUR WINNERS con estrellas y carteles de ganadores, terrazo moteado con estrella, sillas de espera, acuario, lamparas colgantes y puerta de personal
    fondoCielo('#f4f0e0', '#fffaf0'); const h = [], fg = [], X = 5, Z0 = 3.5, ZB = -5.5, HT = 3.4, L = Z0 - ZB, zc = (Z0 + ZB) / 2;
    const terrazo = TX('preTerrazo', 512, 512, (g, w, hh) => { const r = RND(71), cs = ['#e84a5a', '#2aa0a8', '#f0b020', '#3a5ad8', '#7a7a80', '#2a2a30']; g.fillStyle = '#f6f4ee'; g.fillRect(0, 0, w, hh); ruido(g, w, hh, 6000, .05, r);
      for (let i = 0; i < 1400; i++) { g.fillStyle = cs[Math.floor(r() * cs.length)]; g.globalAlpha = .5 + r() * .5; g.beginPath(); g.ellipse(r() * w, r() * hh, 1 + r() * 2.5, 1 + r() * 2, r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1;
      g.strokeStyle = 'rgba(150,150,160,.45)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, hh - 2); });
    const estrellaP = (g, cx, cy, R, r2, n = 5) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -PI / 2 + i * PI / n, rr = i % 2 ? r2 : R; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); };
    const sello = TX('preSello', 512, 512, (g, w, hh) => { g.clearRect(0, 0, w, hh); g.fillStyle = '#1a9a9a'; g.beginPath(); g.arc(256, 256, 240, 0, 7); g.fill(); g.lineWidth = 10; g.strokeStyle = '#0e5a60'; g.stroke(); g.fillStyle = '#f4c020'; estrellaP(g, 256, 266, 200, 84); g.fill(); g.lineWidth = 8; g.strokeStyle = '#8a6010'; g.stroke(); g.fillStyle = 'rgba(255,255,255,.35)'; estrellaP(g, 240, 240, 90, 38); g.fill(); });
    const letrero = TX('preLetrero', 1024, 256, (g, w, hh) => { g.clearRect(0, 0, w, hh); g.font = '900 150px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = '#f8f0c0'; g.strokeText('OUR WINNERS', w / 2, hh / 2 + 8); g.fillStyle = '#1e2a6a'; g.fillText('OUR WINNERS', w / 2, hh / 2 + 8); });
    const estrellas = TX('preEstrellas', 512, 512, (g, w, hh) => { g.clearRect(0, 0, w, hh); const r = RND(72); for (let i = 0; i < 9; i++) { const x = 30 + r() * (w - 60), y = 30 + r() * (hh - 60), R = 14 + r() * 22; estrellaP(g, x, y, R, R * .45); g.fillStyle = r() < .5 ? '#ffe680' : '#f8d040'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#1e2a6a'; g.stroke(); } });
    const cartelG = (k, cuerpo, premio, nombre) => TX('preCart' + k, 256, 320, (g, w, hh) => { const r = RND(80 + k); g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, hh); const gr = g.createLinearGradient(0, 20, 0, 260); gr.addColorStop(0, '#a8d8f8'); gr.addColorStop(1, '#e8f6ff'); g.fillStyle = gr; g.fillRect(18, 18, w - 36, 238);
      g.fillStyle = cuerpo; g.beginPath(); g.ellipse(w / 2, 220, 52, 66, 0, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#1a1020'; g.stroke(); g.fillStyle = '#fbf6ea'; g.beginPath(); g.arc(w / 2, 120, 42, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#1a1020'; g.beginPath(); g.arc(w / 2 - 14, 116, 5, 0, 7); g.arc(w / 2 + 14, 116, 5, 0, 7); g.fill(); g.lineWidth = 4; g.beginPath(); g.arc(w / 2, 126, 16, .2, PI - .2); g.stroke();
      g.fillStyle = '#ffffff'; g.fillRect(w / 2 - 70, 160, 140, 44); g.strokeRect(w / 2 - 70, 160, 140, 44); g.fillStyle = '#1a8a3a'; g.font = '800 30px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(premio, w / 2, 183);
      g.fillStyle = '#1a1020'; g.font = '700 26px Fredoka, sans-serif'; g.fillText(nombre, w / 2, 290); });
    const acuario = TX('preAcuario', 512, 512, (g, w, hh) => { const r = RND(73); const gr = g.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, '#7ad8f0'); gr.addColorStop(1, '#2a8ac8'); g.fillStyle = gr; g.fillRect(0, 0, w, hh);
      for (let i = 0; i < 260; i++) { g.fillStyle = ['#f0a8c0', '#f8e0a0', '#c8a0f0', '#ffffff'][Math.floor(r() * 4)]; g.beginPath(); g.arc(r() * w, hh - 20 - r() * 50, 4 + r() * 5, 0, 7); g.fill(); }
      for (let i = 0; i < 6; i++) { const x = 40 + r() * (w - 80); g.strokeStyle = '#2a9a4a'; g.lineWidth = 9; g.beginPath(); g.moveTo(x, hh - 40); g.bezierCurveTo(x - 20, hh - 160, x + 30, hh - 220, x + (r() - .5) * 40, hh - 280 - r() * 80); g.stroke(); }
      for (let i = 0; i < 5; i++) { const x = 60 + r() * (w - 120), y = 80 + r() * 220, s = 14 + r() * 10; g.fillStyle = ['#ff8a2a', '#ffd040', '#ff5a7a'][i % 3]; g.beginPath(); g.ellipse(x, y, s * 1.4, s, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - s * 1.2, y); g.lineTo(x - s * 2.2, y - s * .8); g.lineTo(x - s * 2.2, y + s * .8); g.fill(); g.fillStyle = '#1a1020'; g.beginPath(); g.arc(x + s * .7, y - s * .2, 3, 0, 7); g.fill(); }
      for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.beginPath(); g.arc(380 + r() * 40, r() * hh * .8, 3 + r() * 5, 0, 7); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(40, 0); g.lineTo(140, 0); g.lineTo(60, hh); g.lineTo(0, hh); g.fill(); });
    const avisoTx = TX('preAviso', 256, 96, (g, w, hh) => { g.fillStyle = '#fff6d8'; g.fillRect(0, 0, w, hh); g.fillStyle = '#c82a2a'; g.font = '800 26px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText("PLEASE DON'T", w / 2, 30); g.fillText('TAP THE GLASS', w / 2, 64); });
    const amarillo = { color: '#f6cf2a', esp: .15 };
    h.push(caja(2 * X, .1, L, [0, -.05, zc], { color: '#ffffff', mapa: terrazo, repetir: [2 * X / 1.6, L / 1.6], esp: .55, dureza: 60 }), caja(2 * X, .08, L, [0, HT + .04, zc], { color: '#ffffff', mapa: techo, repetir: [2 * X / 2.4, L / 2.4], emision: .3 }));
    const muroP = (w, pos, ry) => N({ pos, rot: [0, ry, 0], hijos: [caja(w, HT, .1, [0, HT / 2, 0], amarillo), caja(w, .32, .14, [0, .16, .02], { color: '#1a9a9a', esp: .3 }), caja(w, .06, .15, [0, .35, .02], { color: '#ffffff', esp: .3 }), caja(w, .1, .14, [0, HT - .05, .02], { color: '#ffffff' })] });
    h.push(muroP(2 * X, [0, 0, ZB], 0), muroP(L, [-X, 0, zc], PI / 2), muroP(L, [X, 0, zc], -PI / 2));
    h.push(caja(5.2, 1.3, .02, [-.1, 2.75, ZB + .07], { color: '#ffffff', mapa: letrero, tipo: 'plano', corte: .5 }), caja(9.6, 1.4, .02, [0, 2.4, ZB + .06], { color: '#ffffff', mapa: estrellas, tipo: 'plano', corte: .5, repetir: [2.2, .6] }));
    const GAN = [['#e84a5a', '$50,000', 'TINA'], ['#3a5ad8', '$10,000', 'KEV'], ['#2aa0a8', '$1,000,000', 'MO'], ['#f0a020', '$25,000', 'PATTY'], ['#7a4ab0', '$100,000', 'GLEN'], ['#4aa84a', '$5,000', 'DAVE']];
    [-3.9, -2.9, 1.4, 2.4, 3.4].forEach((x, i) => { const gk = GAN[i]; h.push(caja(.66, .82, .04, [x, 1.75, ZB + .08], { color: '#20242c' }), caja(.58, .74, .02, [x, 1.75, ZB + .105], { color: '#ffffff', mapa: cartelG(i, gk[0], gk[1], gk[2]), emision: .1 })); });
    // puerta de personal metalica con ventanilla y letrero
    h.push(caja(1.2, 2.3, .08, [-.9, 1.15, ZB + .06], { color: '#4a6a8a', esp: .5, dureza: 40 }), caja(.1, 2.4, .3, [-1.55, 1.2, ZB + .1], { color: '#e8e8ec' }), caja(.1, 2.4, .3, [-.25, 1.2, ZB + .1], { color: '#e8e8ec' }), caja(1.4, .1, .3, [-.9, 2.4, ZB + .1], { color: '#e8e8ec' }), caja(.22, .4, .02, [-.9, 1.75, ZB + .11], { color: '#1a2a3a', esp: 1 }),
      caja(.4, .14, .02, [-.9, 1.3, ZB + .11], { color: '#ffffff', mapa: rotulo('staff', 'STAFF ONLY', '#ffffff', '#222222', ''), emision: .2 }), caja(.22, .04, .05, [-.45, 1.1, ZB + .13], { color: '#c8ccd2', esp: 1 }));
    // estrella del suelo
    h.push(N({ malla: V.malla.parametrica(1, 1, (u, v) => [u - .5, 0, v - .5], { clave: 'decalSuelo' }), pos: [1.3, .012, -.6], esc: [2.2, 1, 2.2], mat: { color: '#ffffff', mapa: sello, corte: .5, esp: .5, dobleCara: true }, sinSombra: true }));
    // filas de sillas de espera
    const silla3 = (x, z, col) => N({ pos: [x, 0, z], hijos: [caja(.56, .06, .5, [0, .46, 0], { color: col, esp: .4 }, { bisel: .03 }), caja(.56, .5, .06, [0, .74, -.24], { color: col, esp: .4 }, { rot: [-.15, 0, 0], bisel: .03 })] });
    const fila = (x0, z, n, ry) => { const hs = []; for (let i = 0; i < n; i++) hs.push(silla3(i * .62 - (n - 1) * .31, 0, i % 2 ? '#e84a4a' : '#1a9a9a')); hs.push(caja(n * .62, .05, .06, [0, .4, 0], { color: '#2a2a30', esp: .6 }), caja(.06, .4, .4, [-(n - 1) * .31, .2, 0], { color: '#2a2a30' }), caja(.06, .4, .4, [(n - 1) * .31, .2, 0], { color: '#2a2a30' })); return N({ pos: [x0, 0, z], rot: [0, ry, 0], hijos: hs }); };
    h.push(fila(-2.6, -2.2, 4, .25), fila(-1.5, 1.0, 3, .35));
    // acuario sobre mueble
    h.push(N({ pos: [2.7, 0, -3.6], rot: [0, -.3, 0], hijos: [caja(1.2, .9, .55, [0, .45, 0], { color: '#1f6a6a', esp: .3 }), caja(1.24, .06, .6, [0, .92, 0], { color: '#14484a' }), caja(1.16, .7, .5, [0, 1.3, 0], { color: '#ffffff', mapa: acuario, emision: .55, alfa: .9, esp: 1, reflejoEnv: .4 }), caja(1.2, .08, .54, [0, 1.69, 0], { color: '#1a1a20' }), caja(1.2, .04, .54, [0, .95, 0], { color: '#1a1a20' }), caja(.5, .18, .02, [0, .65, .29], { color: '#ffffff', mapa: avisoTx, emision: .1 })] }));
    h.push(planta(4.4, -4.8, 1.4), planta(-4.4, -4.8, 1.3));
    // lamparas colgantes de cupula
    const LAMP = [[-2.2, -1.2], [1.6, -1.2], [-2.2, 1.8], [1.6, 1.8]];
    for (const [x, z] of LAMP) h.push(cil(.01, .7, [x, HT - .35, z], { color: '#222' }), N({ malla: V.malla.torno([[0, .34], [.18, .32], [.3, .18], [.36, 0], [.32, 0], [0, .1]], 24, 'cupula'), pos: [x, HT - 1.04, z], mat: { color: '#f4f4f0', esp: .4, dobleCara: true } }), esf(.1, [x, HT - 1.02, z], { color: '#fff8e0', emision: 1.4, tinta: false }));
    const cam = CAM(V.camara({ pos: [.8, 1.5, 3.4], mira: [.1, 1.3, -5.5], fov: 62, arriba: arriba(-.02), lejos: 40 }), [.9, -1]);
    const fin = render2(h, fg, cam, { ambiente: { luz: { dir: [.3, .85, .45], color: '#fffaf0', intensidad: .9 }, cielo: '#fff8e8', suelo: '#e8e4d8', ambiente: .7, borde: { color: '#ffffff', intensidad: .15 } }, sombras: { centro: [0, 0, -1.5], radio: 7 }, niebla: { color: '#fff8ea', cerca: 14, lejos: 40 } });
    for (const [x, z] of LAMP) glow(V.proyectar(esc, cam, [x, HT - 1.1, z]), 200, 'rgba(255,250,225,A)', .25);
    gente(cam, O.personajes || [{ x: .9, z: -1, o: bicho({ cuerpo: '#8a5a2a', pelo: '#6b3b1e', pant: '#5a3a20', acc: 'corbata' }, { exp: 'carcajada', brazoD: [.3, .6] }) }, { x: -2.3, z: -2.9, o: bicho(JEFE, { exp: 'sospecha' }) }, { x: -1.4, z: -.05, o: bicho({ cuerpo: '#3a8a5a', pelo: '#2a1820', pant: '#2a2a40' }, { exp: 'aburrido' }) }], { tinte: 'rgba(255,245,210,.08)', lado: [1, 'rgba(255,250,220,.2)'], suelo: 'rgba(120,110,80,.2)', bloom: .14 });
    fin(); acabado({ fase: 'final', vineta: .3, tinte: 'rgba(255,240,200,.18)' }); }
};

const CUR = VE.cur = VE.cur || {};
CUR.lugares = () => Object.keys(LUG);
CUR.lugar = function (escena, nombre, t, o = {}) {
  const f = LUG[nombre]; if (!f) throw new Error('VE.cur.lugar: no existe el lugar "' + nombre + '" (hay: ' + Object.keys(LUG).join(', ') + ')');
  esc = escena; c = esc.ctx; W = esc.W; H = esc.H; O = Object.assign({}, o, { t }); ULT = null; PEND = null; COLA = []; POST = {};
  c.save(); f(t); if (PEND) gente(null, []); c.restore();
  return { cam: ULT };
};
/* SUBTITULO DE UNA PALABRA (como la referencia): la palabra que se esta diciendo, grande y centrada a ~72 % del alto, blanca con trazo oscuro grueso;
   entra con un pequeno salto. o: {y (fraccion del alto), tam, clave: ['palabra', ...] (en amarillo), color, trazo}. palabras = [{t, ini, fin}] en tiempo global. */
const nrm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ]/g, '');
CUR.subtitulo = function (esc_, palabras, tg, o = {}) {
  let i = -1; for (let k = 0; k < palabras.length; k++) { if (palabras[k].ini <= tg + .02) i = k; else break; } if (i < 0) return;
  const w = palabras[i], sig = palabras[i + 1], fin = sig ? Math.min(sig.ini, w.fin + .6) : w.fin + .6; if (tg > fin) return;
  const x = esc_.ctx, k = esc_.k || 1, tam = (o.tam || 78) * k, y = esc_.H * (o.y || .72), u = Math.min(1, (tg - w.ini) / .12), s = 1 + .16 * (1 - u) * (1 - u), txt = w.t.trim();
  const clave = (o.clave || []).map(nrm).includes(nrm(txt));
  x.save(); x.translate(esc_.W / 2, y); x.scale(s, s); x.font = `700 ${tam}px Fredoka, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  let m = x.measureText(txt).width; if (m > esc_.W * .86) { const f = esc_.W * .86 / m; x.scale(f, f); }
  x.fillStyle = 'rgba(8,6,14,.55)'; x.fillText(txt, 4 * k, 6 * k);                                         // sombra desplazada (sin shadowBlur)
  x.lineWidth = tam * .2; x.strokeStyle = o.trazo || '#0c0a12'; x.strokeText(txt, 0, 0); x.fillStyle = clave ? (o.colorClave || '#ffd54a') : (o.color || '#ffffff'); x.fillText(txt, 0, 0);
  x.restore(); };
/* ESCENA DECLARADA (director automatico). Una escena de escenas.js = un parrafo; se describe, no se programa:
   VE.cur.escena(esc, t, ctx, {
     lugar: 'saloon',                                   // o por plano: planos[i].lugar
     personajes: { ana: {ficha: 'HERO', x: .3, z: .6, o: {exp: 'aburrido'}}, poli: {ficha: 'POLI', x: -1, z: -2} },
     habla: 'ana',                                      // a quien se le mueve la boca con la voz (sin habla = narrador)
     acciones: [ {en: 'dinero', quien: 'ana', exp: 'sorpresa'}, {en: 'policia', quien: 'poli', gesto: 'senala'},
                 {en: 'salio', quien: 'ana', ir: [1.5, -3], dur: 2} ],   // en = palabra (n: aparicion) o t: segundos
     planos: [ {plano: 'general', mov: 'empuje'}, {plano: 'primer', foco: 'ana', mov: 'orbita', en: 'dinero'} ],   // opcional: sin planos -> automaticos
     giro: true,                                        // el ultimo plano es primer plano del protagonista con empuje (el giro)
     objetos, amb, tinta, enfoque })                    // pasan tal cual a VE.cur.lugar
   Planos automaticos: un plano nuevo cada ~2,5 s (empieza en una palabra), alternando general / medio / primer y movimiento de camara.
   Entre planos NO hay corte: la camara viaja ~1 s (transicion) del plano anterior al nuevo, como en las referencias. corte: true en un plano = corte seco. */
const FICHAS = () => ({ HERO, COMP, POLI, JEFE });
const tPal = (ctx, a) => { if (a.t != null) return a.t; if (!a.en) return 0; const w = ctx.buscar ? ctx.buscar(a.en, a.n || 0) : ctx.palabra(a.en); return w ? w.ini : null; };
const PATRON = [{ plano: 'general', mov: 'empuje' }, { plano: 'medio', mov: 'paneo' }, { plano: 'primer', mov: 'empuje' }, { plano: 'medio', mov: 'orbita' }, { plano: 'general', mov: 'alejar' }, { plano: 'primer', mov: 'orbita' }, { plano: 'medio', mov: 'subida' }];
CUR.planos = function (ctx, d = {}) {   // lista de planos de la escena: [{ini, fin, plano, mov, foco, lugar}] en tiempo de la escena
  const dur = ctx.dur, nom = Object.keys(d.personajes || {}), pal = ctx.palabras || [];
  let L;
  if (d.planos && d.planos.length) {
    L = d.planos.map((q, i) => Object.assign({}, q, { ini: i === 0 ? 0 : (tPal(ctx, q) != null ? tPal(ctx, q) : i * dur / d.planos.length) }));
  } else {
    const n = Math.max(1, Math.round(dur / (d.cada || 2.5))), s = (ctx.i || 0) * 3;
    L = []; for (let i = 0; i < n; i++) { let ini = i * dur / n;
      if (i > 0 && pal.length) { const w = pal.reduce((b, x) => Math.abs(x.ini - ini) < Math.abs(b.ini - ini) ? x : b); if (Math.abs(w.ini - ini) < .7) ini = w.ini; }
      const P = PATRON[(s + i) % PATRON.length]; L.push(Object.assign({ ini }, P, { foco: P.plano === 'general' ? null : (d.habla || nom[(i + (ctx.i || 0)) % Math.max(1, nom.length)] || null) })); }
    if (d.giro && n > 1) Object.assign(L[n - 1], { plano: 'primer', mov: 'empuje', foco: d.protagonista || d.habla || nom[0] || null });
    if ((ctx.i || 0) === 0 && !d.planos) Object.assign(L[0], { plano: 'primer', mov: 'empuje', foco: d.protagonista || d.habla || nom[0] || null });   // gancho: arranca en la cara
  }
  L.sort((a, b) => a.ini - b.ini); L.forEach((q, i) => { q.fin = i + 1 < L.length ? L[i + 1].ini : dur; q.lugar = q.lugar || d.lugar; }); return L; };
const posEn = (p, acc, t) => {   // posicion del personaje en t con sus desplazamientos (ir) y si esta caminando
  let x = p.x || 0, z = p.z || 0, camina = 0, ry = null;
  acc.filter(a => a.ir).forEach(a => { const t0 = a.t0, d = a.dur || 1.5; if (t < t0) return; const k = Math.min(1, (t - t0) / d), x0 = x, z0 = z; x = x0 + (a.ir[0] - x0) * k; z = z0 + (a.ir[1] - z0) * k; if (k < 1) camina = 1; });
  return { x, z, camina }; };
CUR.escena = function (esc_, t, ctx, d = {}) {
  const per = d.personajes || {}, F = FICHAS();
  const acc = (d.acciones || []).map(a => Object.assign({}, a, { t0: tPal(ctx, a) })).filter(a => a.t0 != null).sort((a, b) => a.t0 - b.t0);
  const L = CUR.planos(ctx, d); let q = L[0]; for (const x of L) if (t >= x.ini) q = x;
  const pos = {}, lista = Object.keys(per).map((k, i) => { const p = per[k], mias = acc.filter(a => a.quien === k);
    const o = Object.assign({ semilla: i * 1.3 }, typeof p.ficha === 'string' ? F[p.ficha] : (p.ficha || {}), p.o || {});
    mias.forEach(a => { if (t < a.t0) return; const u = t - a.t0;
      if (a.exp) o.exp = a.exp; if (a.giro != null) o.giro = a.giro; if (a.camina != null) o.camina = a.camina;
      if (a.gesto) { if (u < (a.dura || 2.4)) { o.gesto = a.gesto; o.tg = u; } else if (o.gesto === a.gesto) { delete o.gesto; delete o.tg; } } });
    const P = posEn(p, mias, t); pos[k] = P; if (P.camina) o.camina = 1;
    if (d.habla === k) o.habla = ctx.voz(ctx.tg);
    return { x: P.x, z: P.z, y: p.y, esc: p.esc, o }; });
  const foco = q.foco && pos[q.foco] ? [pos[q.foco].x, pos[q.foco].z] : null, k = Math.max(0, Math.min(1, (t - q.ini) / Math.max(.3, q.fin - q.ini)));
  const iq = L.indexOf(q), pq = iq > 0 ? L[iq - 1] : null, trn = d.transicion != null ? d.transicion : 1.0, u = pq && !q.corte && pq.lugar === q.lugar && trn > 0 ? (t - q.ini) / trn : 1;
  const desde = u < 1 ? { plano: pq.plano, foco: pq.foco && pos[pq.foco] ? [pos[pq.foco].x, pos[pq.foco].z] : null, camara: pq.camara, mov: typeof pq.mov === 'string' ? { tipo: pq.mov, k: 1 } : Object.assign({ tipo: 'empuje' }, pq.mov || {}, { k: 1 }) } : null;
  const r = CUR.lugar(esc_, q.lugar, t, { plano: q.plano, mov: typeof q.mov === 'string' ? { tipo: q.mov, k } : Object.assign({ k }, q.mov || { tipo: 'empuje' }), foco, camara: q.camara, personajes: lista.length ? lista : undefined,
    objetos: d.objetos, amb: d.amb, tinta: d.tinta, enfoque: d.enfoque, tAnim: t, desde, u });
  return Object.assign(r, { plano: q, planos: L }); };
CUR.registrar = (nombre, fn) => { LUG[nombre] = fn; };   // lugar propio de un video: fn(t) con las mismas piezas (usa VE.cur.piezas)
CUR.piezas = { caja, cil, esf, TX, CAM, render2, gente, glow, rayo, capa2D, acabado, fondoCielo, arriba, bicho, mix, RND, HERO, COMP, POLI, JEFE, opciones: () => O, contexto: () => ({ esc, c, W, H }) };
})(window.VE = window.VE || {});
