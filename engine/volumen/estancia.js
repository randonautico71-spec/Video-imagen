/* ESTANCIA (VE.vol): muebles y aparatos para un salón vivido. Todo en metros; cada modelo mira a +Z (su frente) salvo que se diga.
     V.modelos.sofaHundido({ t, hueco })        sofá de tela de 2,2 m con 3 cojines de asiento (hueco: hundimiento 0..1 del central),
                                                3 cojines de respaldo, brazos y una manta arrugada sobre el brazo izquierdo (malla con pliegues)
     V.modelos.muebleTV({ t, pantalla, brillo }) mueble bajo + TV de 1,45 m (pantalla: lienzo animado, ver V.lienzo) + consola con luz y cables
     V.modelos.mando({ pulsar })                mando de consola (dos asas, sticks, cruceta, botones; pulsar 0..1 hunde el botón A)
     V.modelos.portatil({ pantalla, brillo, abierto })   portátil de 13" (base con teclado pintado y pantalla con lienzo)
     V.modelos.escritorio({}) · V.modelos.silla({ giro })
     V.modelos.vaso({ lleno }) · V.modelos.lata({ color, aplastada }) · V.modelos.plato({ comida 0..1 })
     V.modelos.movilVivo({ pantalla, brillo })  móvil con la pantalla como lienzo (mira a +Z; mide 0,075 x 0,155)
   V.lienzo(clave, w, h, dibujar)  lienzo ANIMADO: dibujar(g, w, h) se llama cuando se pide con otro «estado»
                                    (V.lienzo(...).pintar(estado)); sube solo a la GPU si cambia (lienzo.version). */
(function (VE) {
  const V = VE.vol, MA = V.malla, M4 = V.m4, PI = Math.PI, MO = V.modelos;
  const R = (s) => { let x = s >>> 0; return () => { x = (x + 0x6D2B79F5) >>> 0; let t = x; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const nod = (o) => V.nodo(o);
  const LZ = new Map();
  V.lienzo = function (clave, w, h, dibujar) {
    let c = LZ.get(clave); if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; c.version = 0; c.__estado = null; LZ.set(clave, c); }
    c.pintar = (estado) => { const k = JSON.stringify(estado); if (k !== c.__estado) { c.__estado = k; dibujar(c.getContext('2d'), w, h, estado); c.version++; } return c; };
    return c;
  };
  const tela = (clave, base, o = {}) => V.textura('est_tela_' + clave, 512, 512, (g, w, h) => { const r = R(clave.length * 13 + 5); g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(0,0,0,${0.05 + 0.04 * Math.sin(y * 1.7)})`; g.fillRect(0, y, w, 1); }
    for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(255,255,255,${0.03 + 0.025 * Math.sin(x * 2.1)})`; g.fillRect(x, 0, 1, h); }
    if (o.cuadros) for (let k = 0; k < w; k += o.cuadros) { g.fillStyle = 'rgba(255,240,220,.16)'; g.fillRect(k, 0, 8, h); g.fillRect(0, k, w, 8); }
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,255,255'},${r() * 0.05})`; g.fillRect(r() * w, r() * h, 2, 2); } });
  const madera = (c) => ({ color: c, esp: 0.4, dureza: 45, envolver: 0.2, borde: 0.15 });
  const ruido = (x, y) => Math.sin(x * 12.9 + y * 4.1) * 0.5 + Math.sin(x * 5.3 - y * 9.7) * 0.3 + Math.sin(x * 23.1 + y * 17.3) * 0.2;

  // ---------------------------------------------------------------- sofá con cojines hundidos y manta arrugada
  MO.sofaHundido = function (o = {}) {
    const t = o.t || 0, hu = o.hueco == null ? 1 : o.hueco, h = [], tl = tela('sofa', '#4e6272'), m = { color: '#ffffff', mapa: tl, repetir: [3, 3], esp: 0.05, dureza: 10, envolver: 0.5, borde: 0.35 };
    h.push(nod({ malla: MA.caja(2.2, 0.26, 0.92, 0.06), pos: [0, 0.2, 0], mat: m }));                                   // bancada
    h.push(nod({ malla: MA.caja(2.2, 0.5, 0.22, 0.1), pos: [0, 0.6, -0.35], mat: m }));                                 // respaldo
    for (const s of [-1, 1]) h.push(nod({ malla: MA.caja(0.22, 0.58, 0.92, 0.1), pos: [s * 1.1, 0.33, 0], mat: m }));  // brazos
    // cojines de asiento: almohadones con la superficie hundida donde se sienta (malla paramétrica)
    for (const k of [-1, 0, 1]) { const dip = k === 0 ? 0.07 * hu : 0.015, cw = 0.66, cd = 0.7;
      h.push(nod({ malla: MA.parametrica(18, 14, (u, v) => { const a = u * 2 * PI, x = Math.cos(a), z = Math.sin(a), rr = 0.5 + 0.5 * v;
          const px = Math.sign(x) * Math.pow(Math.abs(x), 0.55) * cw / 2 * rr, pz = Math.sign(z) * Math.pow(Math.abs(z), 0.55) * cd / 2 * rr;
          const top = 0.13 - dip * Math.exp(-((px / (cw * 0.35)) ** 2 + ((pz + 0.05) / (cd * 0.35)) ** 2)) + 0.006 * ruido(px * 3, pz * 3);
          return [px, v < 1 ? top * Math.pow(v, 0.25) : top, pz]; }, { clave: 'cojin_asiento_' + k + '_' + dip.toFixed(3) }), pos: [k * 0.69, 0.33, 0.07], mat: m })); }
    // cojines de respaldo inclinados y dos cojines de color
    for (const k of [-1, 0, 1]) h.push(nod({ malla: MA.caja(0.66, 0.46, 0.2, 0.12), pos: [k * 0.69, 0.68, -0.2], rot: [-0.22 + 0.05 * k, 0, 0.02 * k], mat: m }));
    for (const [x, c, r] of [[-0.85, '#e0a23a', 0.5], [0.86, '#c8533a', -0.4]]) h.push(nod({ malla: MA.caja(0.4, 0.4, 0.13, 0.16), pos: [x, 0.62, -0.05], rot: [-0.35, r * 0.3, r], mat: { color: c, mapa: tela('coj' + c, '#ffffff'), esp: 0.04, envolver: 0.55, borde: 0.3 } }));
    // manta arrugada sobre el brazo izquierdo, cayendo al asiento (pliegues por ruido) — se mece un poco
    h.push(nod({ malla: MA.parametrica(34, 26, (u, v) => { const x = -1.18 + u * 0.62, ang = v * PI * 0.95, sw = 0.005 * Math.sin(t * 1.1 + u * 4);
        const base = [x, 0.62 + Math.sin(ang) * 0.2 - v * 0.08, 0.4 - v * 0.95], pl = 0.03 * Math.sin(u * 22 + v * 6) * Math.sin(v * PI) + 0.018 * ruido(u * 2, v * 2);
        return [base[0] + pl * 0.3, Math.max(0.37 + 0.02 * Math.sin(u * 9), base[1] + pl) + sw, base[2] + pl * 0.4]; }, { dinamica: 'manta', abierta: true }),
      mat: { color: '#ffffff', mapa: tela('manta', '#8e3b4a', { cuadros: 64 }), repetir: [2, 2], esp: 0.04, envolver: 0.6, dobleCara: true, borde: 0.4 } }));
    for (const [x, z] of [[-1, -0.38], [1, -0.38], [-1, 0.38], [1, 0.38]]) h.push(nod({ malla: MA.cilindro(0.025, 0.018, 0.08, 10), pos: [x, 0.04, z], mat: madera('#2a1b10') }));
    return nod({ nombre: 'sofa', pos: o.pos, rot: o.rot, hijos: h });
  };

  // ---------------------------------------------------------------- TV, consola y mando
  MO.muebleTV = function (o = {}) {
    const h = [], b = o.brillo == null ? 1 : o.brillo, mad = madera('#3b2a20');
    h.push(nod({ malla: MA.caja(1.8, 0.42, 0.42, 0.02), pos: [0, 0.25, 0], mat: mad }));
    for (const x of [-0.45, 0.45]) h.push(nod({ malla: MA.caja(0.84, 0.3, 0.01, 0.004), pos: [x, 0.25, 0.212], mat: madera('#4a3426') }));
    for (const x of [-0.8, 0.8]) h.push(nod({ malla: MA.cilindro(0.02, 0.015, 0.05, 10), pos: [x, 0.02, 0.15], mat: { color: '#111', esp: 0.6 } }));
    // consola (caja con luz azul) y un mando de repuesto
    h.push(nod({ malla: MA.caja(0.36, 0.07, 0.27, 0.015), pos: [0.55, 0.5, 0.02], mat: { color: '#16171b', esp: 0.8, dureza: 90 } }));
    h.push(nod({ malla: MA.caja(0.16, 0.004, 0.004, 0.001), pos: [0.55, 0.5, 0.157], mat: { color: '#5aa9ff', emision: 1 } }));
    // TV: marco fino, pantalla con lienzo (plano emisivo) y peana
    const W = 1.45, H = 0.82, y0 = 0.98;
    h.push(nod({ malla: MA.caja(W + 0.03, H + 0.03, 0.04, 0.006), pos: [0, y0, -0.02], mat: { color: '#0b0b0d', esp: 1, dureza: 140 } }));
    h.push(nod({ nombre: 'pantalla_tv', malla: MA.plano(W, H, 1), pos: [0, y0, 0.0015], rot: [PI / 2, 0, 0], mat: o.pantalla ? { color: '#ffffff', mapa: o.pantalla, emision: 0.15 + 0.85 * b, esp: 1.2, dureza: 160, envolver: 0 } : { color: '#08090c', esp: 1.4, dureza: 180 } }));
    h.push(nod({ malla: MA.caja(0.3, 0.02, 0.2, 0.006), pos: [0, 0.465, -0.02], mat: { color: '#1a1a1d', esp: 0.8 } }), nod({ malla: MA.caja(0.06, 0.12, 0.03, 0.006), pos: [0, 0.53, -0.04], mat: { color: '#1a1a1d', esp: 0.8 } }));
    return nod({ nombre: 'muebleTV', pos: o.pos, rot: o.rot, hijos: h });
  };
  MO.mando = function (o = {}) {
    const h = [], ne = { color: '#1d1f24', esp: 0.7, dureza: 70, envolver: 0.2 }, p = o.pulsar || 0;
    h.push(nod({ malla: MA.caja(0.11, 0.025, 0.055, 0.02), pos: [0, 0, 0], mat: ne }));
    for (const s of [-1, 1]) h.push(nod({ malla: MA.esfera(16), esc: [0.028, 0.02, 0.045], pos: [s * 0.05, -0.004, 0.03], rot: [0, s * 0.3, 0], mat: ne }));
    for (const s of [-1, 1]) h.push(nod({ malla: MA.cilindro(0.009, 0.01, 0.012, 14), pos: [s * 0.022, 0.016, 0.012], mat: { color: '#2d3038', esp: 0.4 } }));
    for (const [x, z, c] of [[0.04, -0.008, '#4fc36d'], [0.048, 0, '#e24b4b'], [0.032, 0, '#4b8de2'], [0.04, 0.008, '#e2c84b']]) h.push(nod({ malla: MA.cilindro(0.0045, 0.0045, 0.006, 10), pos: [x, 0.014 - (c === '#4fc36d' ? 0.004 * p : 0), z], mat: { color: c, esp: 0.8, emision: 0.15 } }));
    h.push(nod({ malla: MA.caja(0.018, 0.005, 0.006, 0.001), pos: [-0.04, 0.0135, 0], mat: { color: '#2d3038' } }), nod({ malla: MA.caja(0.006, 0.005, 0.018, 0.001), pos: [-0.04, 0.0135, 0], mat: { color: '#2d3038' } }));
    h.push(nod({ malla: MA.caja(0.03, 0.002, 0.006, 0.001), pos: [0, 0.0135, -0.018], mat: { color: '#5aa9ff', emision: 0.9 } }));
    return nod({ nombre: 'mando', pos: o.pos, rot: o.rot, esc: o.esc, hijos: h });
  };

  // ---------------------------------------------------------------- portátil, escritorio, silla
  const teclado = () => V.textura('est_teclado', 512, 340, (g, w, h) => { g.fillStyle = '#b9bcc2'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f2126';
    for (let f = 0; f < 5; f++) for (let c = 0; c < 13; c++) { const kx = 22 + c * 36.5, ky = 18 + f * 34; g.fillRect(kx, ky, 31, 28); }
    g.fillRect(110, 190, 290, 28); g.fillStyle = '#a7aab1'; g.fillRect(170, 236, 172, 92); g.strokeStyle = '#8e9198'; g.strokeRect(170, 236, 172, 92); });
  MO.portatil = function (o = {}) {
    const h = [], b = o.brillo == null ? 1 : o.brillo, ab = o.abierto == null ? 1 : o.abierto, al = { color: '#c3c6cc', esp: 1.1, dureza: 110, envolver: 0.15 };
    h.push(nod({ malla: MA.caja(0.31, 0.014, 0.215, 0.006), pos: [0, 0.007, 0], mat: al }));
    h.push(nod({ malla: MA.plano(0.29, 0.2, 1), pos: [0, 0.0145, 0.004], mat: { color: '#ffffff', mapa: teclado(), esp: 0.5, dureza: 40 } }));
    const ang = PI - 1.92 * ab, tapa = M4.mul(M4.tras(0, 0.014, -0.105), M4.rotX(ang));
    h.push(nod({ m: M4.mul(tapa, M4.tras(0, 0, -0.105)), hijos: [nod({ malla: MA.caja(0.31, 0.21, 0.008, 0.005), rot: [PI / 2, 0, 0], mat: al }),
      nod({ nombre: 'pantalla_portatil', malla: MA.plano(0.28, 0.18, 1), pos: [0, 0.0045, 0.002], rot: [0, 0, 0], mat: o.pantalla ? { color: '#ffffff', mapa: o.pantalla, emision: 0.2 + 0.8 * b, esp: 0.8, dureza: 120, envolver: 0 } : { color: '#0a0b0e', esp: 1 } })] }));
    return nod({ nombre: 'portatil', pos: o.pos, rot: o.rot, hijos: h });
  };
  MO.escritorio = function (o = {}) {
    const h = [], mad = madera('#a77b52');
    h.push(nod({ malla: MA.caja(1.3, 0.035, 0.65, 0.01), pos: [0, 0.74, 0], mat: mad }));
    for (const [x, z] of [[-0.6, -0.28], [0.6, -0.28], [-0.6, 0.28], [0.6, 0.28]]) h.push(nod({ malla: MA.cilindro(0.02, 0.018, 0.73, 12), pos: [x, 0.365, z], mat: { color: '#24252a', esp: 0.7 } }));
    // flexo, taza y libreta
    h.push(nod({ malla: MA.cilindro(0.06, 0.07, 0.015, 24), pos: [0.5, 0.765, -0.18], mat: { color: '#24252a', esp: 0.8 } }), nod({ malla: MA.tubo([[0.5, 0.77, -0.18], [0.46, 1.05, -0.22], [0.34, 1.08, -0.1]], 0.008, 8), mat: { color: '#24252a', esp: 0.8 } }));
    h.push(nod({ malla: MA.cilindro(0.04, 0.05, 0.08, 20, false), pos: [0.34, 1.04, -0.1], mat: { color: '#24252a', esp: 0.6, dobleCara: true } }));
    h.push(nod({ malla: MA.cilindro(0.04, 0.036, 0.095, 20), pos: [-0.48, 0.805, -0.12], mat: { color: '#e9e3d6', esp: 0.6 } }));
    h.push(nod({ malla: MA.caja(0.21, 0.012, 0.29, 0.003), pos: [-0.38, 0.763, 0.12], rot: [0, 0.3, 0], mat: { color: '#d9483b', esp: 0.2 } }));
    return nod({ nombre: 'escritorio', pos: o.pos, rot: o.rot, hijos: h });
  };
  MO.silla = function (o = {}) {
    const h = [], ne = { color: '#2b2d33', esp: 0.5, dureza: 40, envolver: 0.3 };
    h.push(nod({ malla: MA.caja(0.48, 0.07, 0.46, 0.03), pos: [0, 0.47, 0], mat: ne }), nod({ malla: MA.caja(0.46, 0.5, 0.06, 0.03), pos: [0, 0.8, -0.22], rot: [-0.1, 0, 0], mat: ne }));
    h.push(nod({ malla: MA.cilindro(0.025, 0.025, 0.36, 12), pos: [0, 0.26, 0], mat: { color: '#888', esp: 1 } }));
    for (let k = 0; k < 5; k++) { const a = k / 5 * 2 * PI; h.push(nod({ malla: MA.caja(0.3, 0.025, 0.04, 0.01), pos: [Math.cos(a) * 0.15, 0.05, Math.sin(a) * 0.15], rot: [0, -a, 0], mat: ne }), nod({ malla: MA.esfera(10), esc: 0.025, pos: [Math.cos(a) * 0.29, 0.025, Math.sin(a) * 0.29], mat: ne })); }
    return nod({ nombre: 'silla', pos: o.pos, rot: [0, (o.giro || 0) + (o.rot ? o.rot[1] : 0), 0], hijos: h });
  };

  // ---------------------------------------------------------------- pequeños objetos
  MO.vaso = function (o = {}) { const l = o.lleno == null ? 0.5 : o.lleno;
    return nod({ pos: o.pos, hijos: [nod({ malla: MA.cilindro(0.035, 0.03, 0.11, 24, false), pos: [0, 0.055, 0], mat: { color: '#dfeaf2', alfa: 0.35, esp: 1.4, dureza: 160, dobleCara: true, envolver: 0 } }),
      nod({ malla: MA.cilindro(0.031, 0.028, 0.1 * l, 20), pos: [0, 0.05 * l + 0.003, 0], mat: { color: '#c46a2a', alfa: 0.75, esp: 1, dureza: 120 } })] }); };
  MO.lata = function (o = {}) { const c = o.color || '#c0272d', a = o.aplastada || 0;
    return nod({ pos: o.pos, rot: o.rot, hijos: [nod({ malla: MA.cilindro(0.033, 0.033, 0.122 * (1 - 0.35 * a), 24), pos: [0, 0.061 * (1 - 0.35 * a), 0], mat: { color: c, esp: 1.2, dureza: 120, envolver: 0.1 } }),
      nod({ malla: MA.cilindro(0.029, 0.033, 0.01, 24), pos: [0, 0.122 * (1 - 0.35 * a) + 0.004, 0], mat: { color: '#c9ccd2', esp: 1.4, dureza: 160 } }),
      nod({ malla: MA.caja(0.034, 0.03, 0.002, 0.001), pos: [0, 0.07 * (1 - 0.35 * a), 0.0335], mat: { color: '#f4efe6', esp: 0.6 } })] }); };
  MO.plato = function (o = {}) { const c = o.comida == null ? 1 : o.comida, h = [nod({ malla: MA.cilindro(0.13, 0.08, 0.022, 36), pos: [0, 0.011, 0], mat: { color: '#f3f0ea', esp: 0.9, dureza: 120 } })];
    if (c > 0) { const r = R(31); h.push(nod({ malla: MA.esfera(16), esc: [0.07 * c, 0.025 * c, 0.06 * c], pos: [-0.02, 0.028, 0], mat: { color: '#e6c15a', esp: 0.5, dureza: 40, envolver: 0.4 } }));   // arroz/pasta
      for (let i = 0; i < 6; i++) h.push(nod({ malla: MA.esfera(10), esc: 0.014 * c, pos: [0.03 + (r() - .5) * 0.06, 0.04, (r() - .5) * 0.08], mat: { color: i % 2 ? '#3f8a3a' : '#c2402e', esp: 0.4 } })); }
    h.push(nod({ malla: MA.caja(0.008, 0.004, 0.18, 0.002), pos: [0.15, 0.004, 0], mat: { color: '#c7cbd1', esp: 1.3, dureza: 140 } }));
    return nod({ nombre: 'plato', pos: o.pos, rot: o.rot, hijos: h }); };
  MO.movilVivo = function (o = {}) { const b = o.brillo == null ? 1 : o.brillo;
    return nod({ nombre: 'movil', pos: o.pos, rot: o.rot, esc: o.esc, m: o.m, hijos: [nod({ malla: MA.caja(0.075, 0.155, 0.009, 0.012), mat: { color: '#15171d', esp: 0.7, dureza: 90, envolver: 0.1 } }),
      nod({ nombre: 'pantalla_movil', malla: MA.plano(0.068, 0.146, 1), pos: [0, 0, 0.0048], rot: [PI / 2, 0, 0], mat: o.pantalla ? { color: '#ffffff', mapa: o.pantalla, emision: 0.15 + 0.85 * b, esp: 0.9, dureza: 140, envolver: 0 } : { color: '#0a0b10', esp: 1 } }),
      nod({ malla: MA.esfera(10), esc: [0.0045, 0.0045, 0.002], pos: [0, 0.067, 0.0055], mat: { color: '#0a0b10', esp: 0.2 } })] }); };
})(window.VE);
