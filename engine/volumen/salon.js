/* SALÓN DE NOCHE (VE.vol) — un interior completo para escenas de personajes.
     V.modelos.salon({ t, sinSuelo, soloSuelo })   nodo con el salón (metros; suelo y = 0; ventanal en la pared del fondo z = −3,2)
       - tarima de roble pulido (textura 2048 con vetas, nudos y juntas), alfombra de pelo, paredes de yeso con zócalo, techo;
       - ventanal grande con marco y montantes (el hueco queda transparente: detrás se ve el fondo 2D V.salon.ciudad);
       - cortinas de tela que se mecen con el aire (malla dinámica), sofá de tela con cojines y manta, lámpara de pie con pantalla
         translúcida, estantería con libros, plantas y fotos enmarcadas de la pareja, reloj de pared con segundero, mesita y pedestal.
     V.salon.ciudad(esc, cam, t, o)     fondo 2D detrás del ventanal: ciudad nocturna con luces desenfocadas y paralaje, lluvia,
                                        gotas que resbalan y relámpagos (o.relampago 0..1). Dibujar ANTES de V.render.
                                        o.hora (0..24): cielo de día, atardecer con sol o noche (sin lluvia salvo o.lluvia: true)
     V.modelos.salon({ sinSofa, sinMesita, lamparaPos: [x, z] })   para amueblarlo de otra forma
     V.salon.luces(estado)              luces de punto para V.render({puntos}) según el estado de la historia ('calida', 'roja', 'fria', 'equilibrio')
     V.salon.reloj = { h, m, s }        hora del reloj de pared (se puede fijar; por defecto avanza con t)
   Todo se pinta una vez (texturas en caché); en cada fotograma solo cambian cortinas, reloj y luces. */
(function (VE) {
  const V = VE.vol, MA = V.malla, M4 = V.m4, PI = Math.PI;
  const R = (s) => { let x = s >>> 0; return () => { x = (x + 0x6D2B79F5) >>> 0; let t = x; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const SAL = V.salon = { W: 7.2, D: 6.4, H: 2.8, reloj: null };
  const X0 = -3.6, X1 = 3.6, Z0 = -3.2, Z1 = 3.2, HT = 2.8, VEN = { x0: -2.6, x1: 1.0, y0: 0.45, y1: 2.45 };
  SAL.ventana = VEN;

  // ---------------------------------------------------------------- texturas pintadas
  const tarima = () => V.textura('salon_tarima', 2048, 2048, (g, w, h, c) => {
    const r = R(11), filas = 16, ph = h / filas;
    for (let f = 0; f < filas; f++) { let x = -r() * 600; while (x < w) { const L = 380 + r() * 520, tono = 0.75 + r() * 0.35, base = [118 * tono, 72 * tono, 40 * tono];
        g.fillStyle = `rgb(${base.map(v => v | 0).join(',')})`; g.fillRect(x, f * ph, L, ph);
        for (let k = 0; k < 26; k++) { const yy = f * ph + r() * ph, a = 0.05 + r() * 0.12; g.strokeStyle = `rgba(${r() < .5 ? '60,32,14' : '170,118,70'},${a})`; g.lineWidth = 1 + r() * 2.5;
          g.beginPath(); g.moveTo(x, yy); for (let s = 0; s <= L; s += 24) g.lineTo(x + s, yy + Math.sin(s * 0.012 + k) * 3 + (r() - .5) * 1.2); g.stroke(); }
        if (r() < 0.3) { const nx = x + 40 + r() * (L - 80), ny = f * ph + ph * (0.3 + r() * 0.4); for (let q = 0; q < 6; q++) { g.strokeStyle = `rgba(55,28,12,${0.25 - q * 0.03})`; g.lineWidth = 1.5; g.beginPath(); g.ellipse(nx, ny, 9 + q * 6, 4 + q * 2.4, 0, 0, 7); g.stroke(); } }
        g.fillStyle = 'rgba(25,12,5,.85)'; g.fillRect(x + L - 2, f * ph, 3, ph); x += L; }
      g.fillStyle = 'rgba(25,12,5,.9)'; g.fillRect(0, f * ph, w, 3); g.fillStyle = 'rgba(255,220,170,.06)'; g.fillRect(0, f * ph + 3, w, 2); } });
  const yeso = () => V.textura('salon_yeso', 512, 512, (g, w, h) => { const r = R(5); g.fillStyle = '#b8a894'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < .5 ? '255,250,240' : '80,70,60'},${0.03 + r() * 0.05})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); } });
  const alfombra = () => V.textura('salon_alfombra', 1024, 1024, (g, w, h) => { const r = R(8); g.fillStyle = '#5b2f3a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c7a26a'; g.lineWidth = 18; g.strokeRect(40, 40, w - 80, h - 80); g.lineWidth = 6; g.strokeRect(80, 80, w - 160, h - 160);
    for (let k = 0; k < 6; k++) { g.strokeStyle = `rgba(214,170,110,${0.35 - k * 0.04})`; g.lineWidth = 4; g.beginPath(); g.ellipse(w / 2, h / 2, 120 + k * 50, 80 + k * 34, 0, 0, 7); g.stroke(); }
    for (let i = 0; i < 160000; i++) { const x = r() * w, y = r() * h, l = 2 + r() * 4, a = r() * 6.3; g.strokeStyle = `rgba(${r() < .5 ? '20,8,12' : '255,220,210'},${0.05 + r() * 0.07})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } });
  const tela = (clave, base, raya) => V.textura('salon_tela_' + clave, 512, 512, (g, w, h) => { const r = R(clave.length * 7); g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(0,0,0,${0.06 + 0.04 * Math.sin(y * 0.9)})`; g.fillRect(0, y, w, 1); }
    for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(255,255,255,${0.035 + 0.03 * Math.sin(x * 1.3)})`; g.fillRect(x, 0, 1, h); }
    if (raya) for (let x = 0; x < w; x += 64) { g.fillStyle = raya; g.fillRect(x, 0, 10, h); }
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.06})`; g.fillRect(r() * w, r() * h, 2, 2); } });
  const lomos = () => V.textura('salon_lomos', 1024, 256, (g, w, h) => { const r = R(21); let x = 0; const cols = ['#7b2d26', '#2f4a6b', '#d9c7a0', '#3d5d3a', '#8a5a2b', '#1f1f28', '#a8452f', '#5d4a7a', '#c99b3c', '#264653'];
    while (x < w) { const bw = 12 + r() * 22, bh = h * (0.7 + r() * 0.3), c = cols[(r() * cols.length) | 0]; g.fillStyle = c; g.fillRect(x, h - bh, bw - 1, bh);
      g.fillStyle = 'rgba(255,235,190,.55)'; g.fillRect(x + 2, h - bh + 14, bw - 5, 3); g.fillRect(x + 2, h - 22, bw - 5, 2);
      g.fillStyle = 'rgba(255,255,255,.25)'; for (let k = 0; k < 4; k++) g.fillRect(x + bw / 2 - 1, h - bh + 30 + k * 12, 2, 7);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + bw - 3, h - bh, 2, bh); x += bw; } });
  const foto = (k) => V.textura('salon_foto' + k, 512, 640, (g, w, h) => {   // foto de la pareja (pintada): cielo, mar y dos personas sonriendo
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, k ? '#f4b37a' : '#8fc6e8'); gr.addColorStop(.55, k ? '#f6d8a6' : '#cfe8f2'); gr.addColorStop(.56, k ? '#4f7ea0' : '#3f86a8'); gr.addColorStop(1, '#2b5a7a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (k) { g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(w * .72, h * .36, 50, 0, 7); g.fill(); }
    const cuerpo = (cx, col, pelo, largo) => { g.fillStyle = col; g.beginPath(); g.ellipse(cx, h * .92, 120, 190, 0, PI, 0); g.fill();
      g.fillStyle = pelo; if (largo) { g.beginPath(); g.ellipse(cx, h * .5, 82, 120, 0, 0, 7); g.fill(); }
      g.fillStyle = '#f0c3a2'; g.beginPath(); g.ellipse(cx, h * .46, 62, 76, 0, 0, 7); g.fill(); g.fillStyle = pelo; g.beginPath(); g.ellipse(cx, h * .39, 66, 44, 0, PI, 0); g.fill();
      g.fillStyle = '#2a1a12'; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * 22, h * .46, 6, 0, 7); g.fill(); }
      g.strokeStyle = '#8a2e2e'; g.lineWidth = 5; g.beginPath(); g.arc(cx, h * .5, 24, .2, PI - .2); g.stroke(); };
    cuerpo(w * .34, '#a8323c', '#3a2418', true); cuerpo(w * .64, '#2d4f7a', '#24170f', false);
    g.strokeStyle = '#f3ece0'; g.lineWidth = 26; g.strokeRect(13, 13, w - 26, h - 26); });
  const esfera = () => V.textura('salon_reloj', 512, 512, (g, w, h) => { g.fillStyle = '#f2ece0'; g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, 7); g.fill();
    g.fillStyle = '#1b1b1f'; for (let i = 0; i < 60; i++) { const a = i / 60 * 2 * PI, L = i % 5 ? 14 : 40, wd = i % 5 ? 3 : 10; g.save(); g.translate(w / 2, h / 2); g.rotate(a); g.fillRect(-wd / 2, -w / 2 + 22, wd, L); g.restore(); } });

  // ---------------------------------------------------------------- piezas
  const nod = (o) => V.nodo(o);
  const madera = (c = '#6a4329') => ({ color: c, esp: 0.35, dureza: 40, envolver: 0.2, borde: 0.2 });
  function estanteria() {
    const h = [], mad = madera('#3e2a1c'), L = lomos();
    h.push(nod({ malla: MA.caja(0.03, 2.2, 2.0, 0.005), pos: [-0.165, 1.1, 0], mat: mad }));                          // fondo
    for (const s of [-1, 1]) h.push(nod({ malla: MA.caja(0.36, 2.2, 0.04, 0.008), pos: [0, 1.1, s * 0.98], mat: mad }));   // laterales
    h.push(nod({ malla: MA.caja(0.38, 0.04, 2.0, 0.01), pos: [0, 2.2, 0], mat: mad }));
    for (let k = 0; k < 5; k++) { const y = 0.12 + k * 0.48; h.push(nod({ malla: MA.caja(0.34, 0.03, 1.94, 0.008), pos: [0.01, y, 0], mat: mad }));
      if (k < 4) h.push(nod({ malla: MA.caja(0.24, 0.34, 1.0 - 0.15 * (k % 2), 0.004), pos: [0.05, y + 0.19, -0.42 + 0.2 * (k % 3)], rot: [0, PI / 2, 0], mat: { color: '#ffffff', mapa: L, repetir: [1.6 + k * .3, 1], esp: 0.2, dureza: 20, envolver: 0.3 } })); }
    // plantas (macetas con hojas), fotos enmarcadas y un jarrón
    const planta = (y, z, e) => { h.push(nod({ malla: MA.cilindro(0.07 * e, 0.055 * e, 0.12 * e, 20), pos: [0.05, y + 0.06 * e, z], mat: { color: '#c9b9a0', esp: 0.3 } }));
      const r = R(y * 100 + z * 10); for (let i = 0; i < 18; i++) { const a = r() * 2 * PI, el = 0.4 + r() * 0.9, L = (0.12 + r() * 0.12) * e;
        h.push(nod({ malla: MA.esfera(12), esc: [0.012 * e, L * 0.5, 0.032 * e], pos: [0.05 + Math.cos(a) * Math.cos(el) * L * 0.5, y + 0.12 * e + Math.sin(el) * L * 0.5, z + Math.sin(a) * Math.cos(el) * L * 0.5], rot: [Math.cos(a) * (PI / 2 - el), 0, -Math.sin(a) * (PI / 2 - el)], mat: { color: r() < .5 ? '#2f6b34' : '#3f8a3e', esp: 0.3, dureza: 20, envolver: 0.5 } })); } };
    planta(0.12 + 4 * 0.48 + 0.015, 0.6, 1.1); planta(0.12 + 1 * 0.48 + 0.015, 0.75, 0.8);
    for (const [y, z, k] of [[0.12 + 2 * 0.48 + 0.015, 0.62, 0], [0.12 + 3 * 0.48 + 0.015, -0.7, 1]]) {
      h.push(nod({ malla: MA.caja(0.02, 0.26, 0.21, 0.004), pos: [0.12, y + 0.13, z], rot: [0, 0, 0.12], mat: { color: '#1d1a17', esp: 0.6, dureza: 60 } }));
      h.push(nod({ malla: MA.plano(0.17, 0.22, 1), pos: [0.131, y + 0.13, z], rot: [0, 0, -PI / 2 + 0.12], mat: { color: '#ffffff', mapa: foto(k), esp: 0.5, dureza: 80, envolver: 0.4 } })); }
    return nod({ nombre: 'estanteria', pos: [X0 + 0.2, 0, -0.6], hijos: h });
  }
  function sofa(t) {
    const h = [], tl = tela('sofa', '#55606a'), m = { color: '#ffffff', mapa: tl, repetir: [3, 3], esp: 0.06, dureza: 10, envolver: 0.5, borde: 0.3 };
    h.push(nod({ malla: MA.caja(0.95, 0.42, 2.3, 0.12), pos: [0, 0.31, 0], mat: m }));
    h.push(nod({ malla: MA.caja(0.28, 0.52, 2.3, 0.14), pos: [0.38, 0.72, 0], mat: m }));
    for (const s of [-1, 1]) h.push(nod({ malla: MA.caja(0.95, 0.56, 0.24, 0.12), pos: [0, 0.44, s * 1.15], mat: m }));
    for (const [z, c] of [[-0.55, '#c6793d'], [0.05, '#2f6f6a'], [0.6, '#d8c5a3']]) h.push(nod({ malla: MA.caja(0.2, 0.42, 0.46, 0.15), pos: [0.22, 0.72, z], rot: [0.08 * z, 0, -0.25], mat: { color: c, mapa: tela('coj' + c, '#ffffff'), esp: 0.05, envolver: 0.6, borde: 0.3 } }));
    h.push(nod({ malla: MA.caja(0.9, 0.04, 0.75, 0.03), pos: [-0.02, 0.535, 0.6], rot: [0, 0, 0.05], mat: { color: '#9b3b3f', mapa: tela('manta', '#ffffff', 'rgba(255,230,200,.35)'), repetir: [2, 2], envolver: 0.6, esp: 0.05 } }));
    for (const [x, z] of [[-0.42, -1.1], [-0.42, 1.1], [0.42, -1.1], [0.42, 1.1]]) h.push(nod({ malla: MA.cilindro(0.025, 0.018, 0.1, 10), pos: [x, 0.05, z], mat: madera('#2a1b10') }));
    return nod({ nombre: 'sofa', pos: [X1 - 0.55, 0, 0.4], hijos: h });
  }
  function lampara(enc, P) {   // lámpara de pie: base, mástil y pantalla translúcida que brilla
    const h = [], met = { color: '#2a2724', esp: 0.8, dureza: 90 };
    h.push(nod({ malla: MA.cilindro(0.18, 0.2, 0.03, 30), pos: [0, 0.015, 0], mat: met }));
    h.push(nod({ malla: MA.cilindro(0.014, 0.014, 1.5, 12), pos: [0, 0.78, 0], mat: met }));
    h.push(nod({ malla: MA.cilindro(0.19, 0.27, 0.34, 40, false), pos: [0, 1.68, 0], mat: { color: '#f5dcae', emision: 0.25 + 0.75 * enc, esp: 0.05, envolver: 0.9, dobleCara: true, alfa: 0.96 } }));
    h.push(nod({ malla: MA.esfera(16), esc: 0.05, pos: [0, 1.62, 0], mat: { color: '#fff4d8', emision: enc, sinSombra: true } }));
    return nod({ nombre: 'lampara', pos: P ? [P[0], 0, P[1]] : [1.85, 0, Z0 + 0.75], hijos: h, sinSombra: false });
  }
  function reloj(t) {   // reloj de pared con segundero (en la pared del fondo, sobre la estantería no: a la derecha del ventanal)
    const h = [], hh = SAL.reloj || { h: 22 + Math.floor(t / 3600), m: 40 + Math.floor(t / 60) % 60, s: t % 60 }, P = [];
    h.push(nod({ malla: MA.cilindro(0.21, 0.21, 0.05, 48), rot: [PI / 2, 0, 0], mat: { color: '#1c1c1e', esp: 0.8, dureza: 90 } }));
    h.push(nod({ malla: MA.plano(0.38, 0.38, 1), pos: [0, 0, 0.027], rot: [PI / 2, 0, 0], mat: { color: '#ffffff', mapa: esfera(), esp: 0.4, dureza: 60, envolver: 0.4 } }));
    const mano = (ang, L, w, z, c) => h.push(nod({ malla: MA.caja(w, L, 0.004, 0.002), m: M4.mul(M4.tras(0, 0, z), M4.mul(M4.rotZ(-ang), M4.tras(0, L / 2 - 0.02, 0))), mat: { color: c, esp: 0.5 } }));
    mano(((hh.h % 12) + hh.m / 60) / 12 * 2 * PI, 0.1, 0.014, 0.032, '#18181a'); mano((hh.m + hh.s / 60) / 60 * 2 * PI, 0.15, 0.009, 0.035, '#18181a'); mano(hh.s / 60 * 2 * PI, 0.16, 0.003, 0.038, '#c0392b');
    void P; return nod({ nombre: 'reloj', pos: [2.75, 1.95, Z0 + 0.03], hijos: h });
  }
  function cortina(lado, t) {   // tela que cae del riel con pliegues y se mece con el aire (malla dinámica)
    const x0 = lado < 0 ? VEN.x0 - 0.45 : VEN.x1 - 0.05, w = 0.6, f = (u, v) => { const x = x0 + u * w, y = 2.62 - v * 2.55, ond = Math.sin(u * 2 * PI * 4.5) * 0.045,
      aire = 0.05 * v * v * Math.sin(t * 1.3 + u * 3 + lado) + 0.02 * v * Math.sin(t * 2.7 + u * 7); return [x + aire * 0.4, y, Z0 + 0.12 + ond + aire]; };
    return nod({ malla: MA.parametrica(40, 30, f, { dinamica: 'cortina' + lado, abierta: true }), mat: { color: '#7a3b2e', mapa: tela('cortina', '#ffffff'), repetir: [3, 3], esp: 0.08, dureza: 12, envolver: 0.6, dobleCara: true, borde: 0.4 } });
  }
  function paredes() {
    const h = [], ye = { color: '#ffffff', mapa: yeso(), repetir: [4, 2], esp: 0.03, dureza: 8, envolver: 0.25, borde: 0.1 }, zoc = madera('#3a2a20');
    const caja = (x0, x1, y0, y1, z, prof = 0.12) => h.push(nod({ malla: MA.caja(x1 - x0, y1 - y0, prof, 0.003), pos: [(x0 + x1) / 2, (y0 + y1) / 2, z], mat: ye }));
    // pared del fondo con el hueco del ventanal
    caja(X0, VEN.x0, 0, HT, Z0 - 0.06); caja(VEN.x1, X1, 0, HT, Z0 - 0.06); caja(VEN.x0, VEN.x1, 0, VEN.y0, Z0 - 0.06); caja(VEN.x0, VEN.x1, VEN.y1, HT, Z0 - 0.06);
    // marco y montantes del ventanal
    const mm = { color: '#e8e2d6', esp: 0.4, dureza: 40, envolver: 0.3 };
    for (const [x0, x1, y0, y1] of [[VEN.x0 - 0.05, VEN.x1 + 0.05, VEN.y0 - 0.06, VEN.y0], [VEN.x0 - 0.05, VEN.x1 + 0.05, VEN.y1, VEN.y1 + 0.06], [VEN.x0 - 0.06, VEN.x0, VEN.y0, VEN.y1], [VEN.x1, VEN.x1 + 0.06, VEN.y0, VEN.y1]])
      h.push(nod({ malla: MA.caja(x1 - x0, y1 - y0, 0.16, 0.01), pos: [(x0 + x1) / 2, (y0 + y1) / 2, Z0], mat: mm }));
    for (const x of [VEN.x0 + (VEN.x1 - VEN.x0) / 3, VEN.x0 + 2 * (VEN.x1 - VEN.x0) / 3]) h.push(nod({ malla: MA.caja(0.04, VEN.y1 - VEN.y0, 0.08, 0.005), pos: [x, (VEN.y0 + VEN.y1) / 2, Z0], mat: mm }));
    h.push(nod({ malla: MA.caja(VEN.x1 - VEN.x0, 0.035, 0.08, 0.005), pos: [(VEN.x0 + VEN.x1) / 2, VEN.y0 + 0.62 * (VEN.y1 - VEN.y0), Z0], mat: mm }));
    h.push(nod({ malla: MA.caja(VEN.x1 - VEN.x0 + 0.3, 0.04, 0.26, 0.01), pos: [(VEN.x0 + VEN.x1) / 2, VEN.y0 - 0.06, Z0 + 0.12], mat: mm }));   // alféizar
    h.push(nod({ malla: MA.cilindro(0.015, 0.015, 3.0, 10), pos: [(VEN.x0 + VEN.x1) / 2, 2.64, Z0 + 0.14], rot: [0, 0, PI / 2], mat: { color: '#1c1c1c', esp: 0.8 } }));   // riel
    // paredes laterales y frontal, zócalo y techo
    h.push(nod({ malla: MA.caja(0.12, HT, Z1 - Z0, 0.003), pos: [X0 - 0.06, HT / 2, 0], mat: ye })); h.push(nod({ malla: MA.caja(0.12, HT, Z1 - Z0, 0.003), pos: [X1 + 0.06, HT / 2, 0], mat: ye }));
    h.push(nod({ malla: MA.caja(X1 - X0, HT, 0.12, 0.003), pos: [0, HT / 2, Z1 + 0.06], mat: ye }));
    h.push(nod({ malla: MA.caja(X1 - X0, 0.06, Z1 - Z0, 0.003), pos: [0, HT + 0.03, 0], mat: { color: '#d9d0c2', esp: 0.02, envolver: 0.3 } }));
    for (const [x, z, w, d] of [[0, Z1 - 0.01, X1 - X0, 0.02], [X0 + 0.01, 0, 0.02, Z1 - Z0], [X1 - 0.01, 0, 0.02, Z1 - Z0], [(X0 + VEN.x0) / 2, Z0 + 0.01, VEN.x0 - X0, 0.02], [(X1 + VEN.x1) / 2, Z0 + 0.01, X1 - VEN.x1, 0.02]])
      h.push(nod({ malla: MA.caja(w, 0.11, d, 0.004), pos: [x, 0.055, z], mat: zoc }));
    // cuadros en la pared frontal y una puerta entornada
    h.push(nod({ malla: MA.caja(0.95, 2.1, 0.06, 0.01), pos: [-1.6, 1.05, Z1 - 0.03], mat: madera('#4a3426') }));
    h.push(nod({ malla: MA.caja(0.03, 0.03, 0.06, 0.01), pos: [-1.2, 1.0, Z1 - 0.08], mat: { color: '#c9a24a', esp: 1, dureza: 120 } }));
    return h;
  }
  /* Salón completo. o.soloSuelo: solo la tarima (para el reflejo); o.sinSuelo: todo menos la tarima. */
  V.modelos.salon = function (o = {}) {
    const t = o.t || 0, h = [];
    const suelo = nod({ nombre: 'suelo', malla: MA.plano(X1 - X0, Z1 - Z0, 1), pos: [0, 0, 0], mat: { color: '#ffffff', mapa: tarima(), repetir: [2.2, 2], esp: 0.55, dureza: 70, envolver: 0.15, borde: 0.15, alfa: o.alfaSuelo == null ? 1 : o.alfaSuelo } });
    if (o.soloSuelo) return nod({ hijos: [suelo] });
    if (!o.sinSuelo) h.push(suelo);
    h.push(nod({ nombre: 'alfombra', malla: MA.caja(2.9, 0.018, 2.0, 0.008), pos: [0, 0.009, 0.15], mat: { color: '#ffffff', mapa: alfombra(), esp: 0.02, dureza: 6, envolver: 0.6, borde: 0.35 } }));
    h.push(...paredes(), estanteria(), lampara(o.lampara == null ? 1 : o.lampara, o.lamparaPos), reloj(t), cortina(-1, t), cortina(1, t));
    if (!o.sinSofa) h.push(sofa(t));
    // mesita baja junto al sofá con una taza
    if (!o.sinMesita) h.push(nod({ malla: MA.caja(0.55, 0.04, 0.55, 0.01), pos: [X1 - 1.45, 0.46, -1.15], mat: madera('#5b3a24') }), nod({ malla: MA.cilindro(0.018, 0.018, 0.44, 10), pos: [X1 - 1.45, 0.22, -1.15], mat: { color: '#1d1d1d', esp: 0.7 } }),
      nod({ malla: MA.cilindro(0.04, 0.035, 0.09, 20), pos: [X1 - 1.4, 0.525, -1.1], mat: { color: '#e9e3d6', esp: 0.6, dureza: 80 } }));
    return nod({ nombre: 'salon', hijos: h });
  };
  /* Luces de punto de la sala según el estado de la historia (lámpara cálida, ventanal frío, rebote rojo o azul). */
  SAL.luces = function (estado = 'calida', k = 1) {
    const lamp = { pos: [1.85, 1.62, Z0 + 0.75], color: '#ffb46a', intensidad: 2.6 * k, radio: 2.2 }, ven = { pos: [(VEN.x0 + VEN.x1) / 2, 1.5, Z0 + 0.5], color: '#7da4ff', intensidad: 1.2, radio: 2.6 };
    switch (estado) {
      case 'roja': return [Object.assign({}, lamp, { intensidad: 0.6 }), { pos: [-2.4, 0.9, 0.4], color: '#ff3b30', intensidad: 3.2, radio: 2.4 }, Object.assign({}, ven, { intensidad: 0.5 })];
      case 'fria': return [Object.assign({}, lamp, { intensidad: 0.35 }), Object.assign({}, ven, { intensidad: 2.6, radio: 3.2 }), { pos: [1.6, 1.4, 0.8], color: '#4f78ff', intensidad: 1.4, radio: 2 }];
      case 'equilibrio': return [Object.assign({}, lamp, { intensidad: 1.8 }), Object.assign({}, ven, { intensidad: 1.6 }), { pos: [0.4, 1.5, 0.9], color: '#6fb6ff', intensidad: 1.5, radio: 1.4 }];
      default: return [lamp, ven, { pos: [-2.6, 2.2, 2.2], color: '#ffcf9a', intensidad: 0.8, radio: 3 }];
    }
  };
  // ---------------------------------------------------------------- ciudad lluviosa detrás del ventanal (2D)
  const CIU = { capas: null };
  function hornearCiudad(W, H) {   // tres capas de edificios con ventanas y luces desenfocadas (bokeh) pintadas una vez
    const capa = (sem, alto, n, bok, col) => { const c = document.createElement('canvas'); c.width = W * 2; c.height = H; const g = c.getContext('2d'), r = R(sem);
      for (let i = 0; i < n; i++) { const x = r() * c.width, w = 40 + r() * 120, h = H * (0.15 + r() * alto); g.fillStyle = col; g.fillRect(x, H - h, w, h);
        for (let y = H - h + 8; y < H; y += 14) for (let xx = x + 6; xx < x + w - 6; xx += 12) if (r() < 0.35) { g.fillStyle = r() < .7 ? `rgba(255,${190 + r() * 40 | 0},${120 + r() * 50 | 0},${0.5 + r() * 0.5})` : 'rgba(170,200,255,.6)'; g.fillRect(xx, y, 6, 8); } }
      if (bok) for (let i = 0; i < bok; i++) { const x = r() * c.width, y = H * (0.3 + r() * 0.65), rad = 8 + r() * 26, hue = r(); const gr = g.createRadialGradient(x, y, 0, x, y, rad);
        const cc = hue < .45 ? '255,190,110' : hue < .7 ? '255,90,80' : hue < .85 ? '120,180,255' : '255,240,200'; gr.addColorStop(0, `rgba(${cc},.55)`); gr.addColorStop(.75, `rgba(${cc},.35)`); gr.addColorStop(1, `rgba(${cc},0)`); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); }
      return c; };
    return [capa(3, 0.35, 70, 0, '#0b1020'), capa(4, 0.5, 45, 60, '#0e1328'), capa(5, 0.7, 25, 140, '#121732')];
  }
  function hornearDia(W, H) {   // los mismos edificios de día: fachadas claras, cristales que reflejan el cielo, sin luces
    const capa = (sem, alto, n, col, vid) => { const c = document.createElement('canvas'); c.width = W * 2; c.height = H; const g = c.getContext('2d'), r = R(sem);
      for (let i = 0; i < n; i++) { const x = r() * c.width, w = 40 + r() * 120, h = H * (0.15 + r() * alto); g.fillStyle = col; g.fillRect(x, H - h, w, h); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x, H - h, 4, h);
        for (let y = H - h + 8; y < H; y += 14) for (let xx = x + 6; xx < x + w - 6; xx += 12) if (r() < 0.6) { g.fillStyle = vid; g.fillRect(xx, y, 6, 8); } }
      return c; };
    return [capa(3, 0.35, 70, '#8a97ab', 'rgba(190,215,240,.8)'), capa(4, 0.5, 45, '#7a879c', 'rgba(170,200,235,.8)'), capa(5, 0.7, 25, '#6b778c', 'rgba(150,185,225,.85)')];
  }
  /* cielo por hora (o.hora 0..24, o null = noche lluviosa): mezcla día / atardecer / noche; o.lluvia (por defecto solo de noche sin hora) */
  SAL.cieloHora = function (hora) { const k = (a, b, v) => Math.max(0, Math.min(1, (v - a) / (b - a)));
    const atar = k(17, 19.3, hora) * (1 - k(20.2, 21.2, hora)), noche = k(20, 21.5, hora), dia = 1 - Math.max(atar, noche); return { dia, atar, noche }; };
  SAL.ciudad = function (esc, cam, t, o = {}) {
    const x = esc.ctx, W = esc.W, H = esc.H; if (!CIU.capas || CIU.w !== W) { CIU.capas = hornearCiudad(W, H); CIU.dia = hornearDia(W, H); CIU.w = W; }
    const rumbo = Math.atan2(cam.pos[0] - cam.mira[0], cam.pos[2] - cam.mira[2]), rel = o.relampago || 0, conHora = o.hora != null, C = conHora ? SAL.cieloHora(o.hora) : { dia: 0, atar: 0, noche: 1 };
    const gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, `rgb(${10 + 120 * rel},${14 + 130 * rel},${32 + 150 * rel})`); gr.addColorStop(.7, '#1b1730'); gr.addColorStop(1, '#2a1c2c'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
    if (conHora && C.noche < 1) { x.save(); x.globalAlpha = 1 - C.noche;
      const g2 = x.createLinearGradient(0, 0, 0, H), mz = (a, b, u) => a.map((v, i) => Math.round(v + (b[i] - v) * u)), c3 = (a) => `rgb(${a.join(',')})`, u = C.atar / Math.max(1e-3, C.atar + C.dia);
      g2.addColorStop(0, c3(mz([92, 150, 220], [58, 62, 125], u))); g2.addColorStop(0.55, c3(mz([170, 205, 235], [236, 128, 78], u))); g2.addColorStop(1, c3(mz([225, 236, 242], [255, 196, 120], u))); x.fillStyle = g2; x.fillRect(0, 0, W, H);
      if (C.atar > 0.05) { const sx = W * (0.35 + 0.1 * Math.sin(rumbo)), sy = H * (0.5 + 0.15 * (o.hora - 18)), sr = 70 * esc.k, sg = x.createRadialGradient(sx, sy, 0, sx, sy, sr * 5);
        sg.addColorStop(0, `rgba(255,236,190,${C.atar})`); sg.addColorStop(0.2, `rgba(255,190,110,${0.6 * C.atar})`); sg.addColorStop(1, 'rgba(255,150,80,0)'); x.fillStyle = sg; x.fillRect(sx - sr * 5, sy - sr * 5, sr * 10, sr * 10); }
      x.restore(); }
    CIU.capas.forEach((c, i) => { const par = (i + 1) * 0.35, off = ((rumbo * W * par + t * 4 * (i + 1)) % W + W) % W; x.globalAlpha = (0.75 + 0.1 * i) * C.noche; if (x.globalAlpha > 0.01) { x.drawImage(c, -off, 0); x.drawImage(c, W * 2 - off, 0); }
      if (conHora && C.noche < 1) { const cd = CIU.dia[i]; x.globalAlpha = (1 - C.noche) * (0.85 + 0.05 * i); x.drawImage(cd, -off, 0); x.drawImage(cd, W * 2 - off, 0);
        if (C.atar > 0.02) { x.globalAlpha = 0.55 * C.atar; x.globalCompositeOperation = 'multiply'; x.fillStyle = '#ff9a5c'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; } } });
    x.globalAlpha = 1;
    if (rel > 0) { x.fillStyle = `rgba(200,215,255,${0.35 * rel})`; x.fillRect(0, 0, W, H); }
    if (o.lluvia === false || (conHora && !o.lluvia)) return;
    // lluvia: trazos finos inclinados y gotas que resbalan por el cristal
    const r = R(Math.floor(t * 30) + 1); x.strokeStyle = 'rgba(190,210,255,.22)'; x.lineWidth = 1.2 * esc.k; x.beginPath();
    for (let i = 0; i < 260; i++) { const px = r() * W, py = r() * H, l = (18 + r() * 40) * esc.k; x.moveTo(px, py); x.lineTo(px - l * 0.18, py + l); } x.stroke();
    const rg = R(77); for (let i = 0; i < 90; i++) { const px = rg() * W, v = 0.04 + rg() * 0.18, py = ((rg() * H + t * v * H) % (H * 1.1)) - H * 0.05, rr = (2 + rg() * 5) * esc.k;
      x.fillStyle = 'rgba(210,225,255,.35)'; x.beginPath(); x.ellipse(px, py, rr * 0.7, rr, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.arc(px - rr * .2, py - rr * .3, rr * .25, 0, 7); x.fill();
      x.strokeStyle = 'rgba(200,215,255,.12)'; x.lineWidth = rr * 0.5; x.beginPath(); x.moveTo(px, py - rr); x.lineTo(px, py - rr - 40 * esc.k * v * 4); x.stroke(); }
  };
})(window.VE = window.VE || {});
