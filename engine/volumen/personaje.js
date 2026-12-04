/* PERSONAJES VESTIDOS (VE.vol) sobre V.modelos.persona: ropa con grosor que sigue al cuerpo, pelo largo con mechones e
   inercia, dedos articulados y objetos en la mano.
     V.modelos.personaje({ quien: 'ella'|'el', pose, pos, rot, t, cara, manos: { d, i }, movil: 'd'|'i'|null, pantalla, vel, registro })
       quien:  'ella' = abrigo largo burdeos con faldón, cuello alto y pelo largo castaño en mechones;
               'buzo' = neopreno entero con capucha y guantes (el equipo se cuelga con o.mas; ver buceo.js);
               'joven' = sudadera naranja con capucha caída, chándal gris con puños y calcetines;
               'el'   = camiseta blanca con chaqueta vaquera abierta (solapas) y pelo corto despeinado.
       manos:  por mano 'abierta' | 'tendida' (palma arriba) | 'puno' | 'agarre' (sujeta el móvil) | número 0..1 (cierre)
       movil:  mano que lo sujeta; pantalla: {color, brillo, mapa (lienzo animado: usa V.modelos.movilVivo)} · mando: mano con el mando de consola (pulsar 0..1)
       vel:    velocidad de giro del cuerpo (rad/s) para el retardo del pelo y del faldón (movimiento secundario)
       mas: (huesos, G, util) => [nodos] piezas propias que siguen al esqueleto · sinRopa: solo el cuerpo (con materiales: {zona: {tipo:'rayosx'}} para rayos X) · apoyo/suelo: como persona
       registro: objeto que se rellena con puntos del mundo { mano_d, mano_i, muneca_d, muneca_i, movil, pantalla, mando, cabeza, cara, pecho } y movilM (matriz del móvil en el mundo) (solo giro en Y) · sinPulgar: 'd'|'i' quita ese pulgar (para animarlo aparte)
   Convenio del motor: la persona mira a +X y Z es el lado. Todo en metros (mide ~1,72). */
(function (VE) {
  const V = VE.vol, MA = V.malla, M4 = V.m4, PI = Math.PI;
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const R = (s) => { let x = s >>> 0; return () => { x = (x + 0x6D2B79F5) >>> 0; let t = x; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const ROPA = {
    ella: { piel: '#eec0a0', pelo: '#3b2216', camiseta: '#8e1f2c', pantalon: '#26232b', zapatos: '#1b1517', cejas: '#2e1a12', boca: '#9a3b3b', colorete: '#ff8f8f' },
    buzo: { piel: '#2a2e36', pelo: '#1c1f25', camiseta: '#1d222b', pantalon: '#1d222b', zapatos: '#15181d', cejas: '#111', boca: '#3a2a2a', colorete: '#2a2e36' },
    joven: { piel: '#e3b08e', pelo: '#2a1c14', camiseta: '#e8762d', pantalon: '#575b63', zapatos: '#ece8df', cejas: '#24170f', boca: '#8a3e34', colorete: '#f39a86' },
    el: { piel: '#d9a882', pelo: '#1d140f', camiseta: '#2f5f95', pantalon: '#2a2d36', zapatos: '#e9e5dc', cejas: '#1d130d', boca: '#7a3a30', colorete: '#f08a7a' } };
  const oscuro = (hex, k) => { const n = parseInt(hex.slice(1), 16); return '#' + [16, 8, 0].map(s => Math.round(((n >> s) & 255) * k).toString(16).padStart(2, '0')).join(''); };
  const telaMat = (c, k = {}) => Object.assign({ color: c, esp: 0.06, dureza: 12, envolver: 0.35, borde: 0.45, dobleCara: true }, k);

  // dedos: 4 dedos y pulgar desde la mano, con flexión 0 (abierta) .. 1 (puño); en el espacio del hueso del codo
  function dedos(Bc, G, L, cierre, palmaArriba, id, col) {
    const s = L === 'd' ? 1 : -1, dir = G['dir_' + L], W = G['muneca_' + L], h = [];
    const lado = V.v3.norm(V.v3.cruz(dir, [1, 0, 0])), palma = V.v3.norm(V.v3.cruz(lado, dir)).map(v => v * (palmaArriba ? -1 : 1));
    const mat = { color: col, esp: 0.18, dureza: 24, envolver: 0.45, borde: 0.5 };
    const base0 = add(W, dir, 0.088), LARGO = [0.072, 0.082, 0.077, 0.062], GRUESO = [0.0098, 0.0102, 0.0096, 0.0085];
    for (let f = 0; f < 4; f++) { const off = (f - 1.5) * 0.0205, ang = cierre * (1.5 + 0.1 * f), abre = (f - 1.5) * 0.06 * (1 - cierre);
      let p = add(add(base0, lado, off), dir, -0.004 * Math.abs(f - 1.5)), d = V.v3.norm(add(dir, lado, abre)); const pts = [M4.ap(Bc, add(p, d, -0.012))];
      const fal = [0.45, 0.32, 0.23]; for (let k = 0; k < 3; k++) { const a = ang * [0.55, 1.0, 0.8][k]; d = V.v3.norm(add(V.v3.por(d, Math.cos(a / 1.6)), palma, Math.sin(a / 1.6))); p = add(p, d, LARGO[f] * fal[k]); pts.push(M4.ap(Bc, p)); }
      h.push(V.nodo({ malla: MA.tubo(pts, (q) => GRUESO[f] * (1 - 0.22 * q), 10, { dinamica: `dedo${f}${L}|${id}` }), mat }));
      h.push(V.nodo({ malla: MA.esfera(10), m: M4.mul(Bc, M4.mul(M4.tras(...add(add(base0, lado, off), dir, -0.006)), M4.esc(GRUESO[f] * 1.12))), mat })); }   // nudillo
    // pulgar: sale del lateral de la palma, cerca de la muñeca, y se dobla hacia la palma al cerrar
    const pb = add(add(W, dir, 0.03), lado, -0.034), pd0 = V.v3.norm(add(add(V.v3.por(dir, 0.75), lado, -0.55), palma, 0.25 + 0.55 * cierre)), pd1 = V.v3.norm(add(pd0, palma, 0.35 + 0.5 * cierre));
    const p1 = add(pb, pd0, 0.035), p2 = add(p1, pd1, 0.03);
    h.push(V.nodo({ malla: MA.tubo([M4.ap(Bc, add(pb, pd0, -0.01)), M4.ap(Bc, pb), M4.ap(Bc, p1), M4.ap(Bc, p2)], (q) => 0.0125 - 0.003 * q, 10, { dinamica: `pulgar${L}|${id}` }), mat }));
    return h;
  }
  // pelo largo: mechones desde el cuero cabelludo que caen con la gravedad y se balancean con retardo (inercia)
  function peloLargo(Bcab, G, t, vel, id, col) {
    const h = [], r = R(9), C = G.cabeza, n = 46, mat = { color: col, esp: 0.5, dureza: 55, envolver: 0.35, borde: 0.12 };
    for (let i = 0; i < n; i++) { const a = PI * 0.55 + (i / (n - 1)) * PI * 0.9 + (r() - 0.5) * 0.08;   // de un lado a otro por detrás de la cabeza
      const el = 0.25 + r() * 0.75, raiz = [C[0] + 0.11 * Math.cos(a) * Math.cos(el * 0.6) - 0.01, C[1] + 0.06 + 0.07 * Math.sin(el), 0.105 * Math.sin(a)];
      const p0 = M4.ap(Bcab, raiz), L = 0.34 + r() * 0.12, sway = 0.035 * Math.sin(t * 1.7 + i * 0.4) + vel * 0.08, pts = [p0];
      const fuera = V.v3.norm([Math.cos(a) * 0.9, 0, Math.sin(a)]), lateral = Math.abs(Math.sin(a));
      for (let k = 1; k <= 7; k++) { const u = k / 7, caida = L * u, sobre = 0.035 + (0.07 + 0.07 * lateral) * Math.min(1, Math.max(0, (caida - 0.08) / 0.16));   // al bajar se abre por encima de hombros y espalda
        const q = add(add(p0, fuera, sobre), [0, -1, 0], caida); q[0] += -sway * u * u - 0.02 * u; q[2] += 0.015 * Math.sin(t * 2.2 + i) * u * u; pts.push(q); }
      h.push(V.nodo({ malla: MA.tubo(pts, (q) => (0.016 + 0.006 * r()) * (1 - 0.65 * q), 7, { dinamica: `pelo${i}|${id}` }), mat })); }
    // flequillo y volumen de la coronilla
    h.push(V.nodo({ malla: MA.esfera(28), m: M4.mul(Bcab, M4.mul(M4.tras(C[0] - 0.012, C[1] + 0.035, 0), M4.esc(0.128, 0.122, 0.124))), mat }));
    for (const s of [1, -1]) { const p0 = M4.ap(Bcab, [C[0] + 0.07, C[1] + 0.115, s * 0.02]), p1 = M4.ap(Bcab, [C[0] + 0.085, C[1] + 0.085, s * 0.09]), p2 = M4.ap(Bcab, [C[0] + 0.03, C[1] + 0.02, s * 0.122]);   // flequillo abierto: de la raya a las sienes, por detrás de los ojos
      h.push(V.nodo({ malla: MA.tubo([p0, p1, p2], (q) => 0.026 * (1 - 0.6 * q), 8, { dinamica: `fleq${s}|${id}` }), mat })); }
    return h;
  }
  function peloCorto(Bcab, G, t, id, col) {
    const h = [], r = R(4), C = G.cabeza, mat = { color: col, esp: 0.4, dureza: 45, envolver: 0.35, borde: 0.12 };
    h.push(V.nodo({ malla: MA.esfera(28), m: M4.mul(Bcab, M4.mul(M4.tras(C[0] - 0.02, C[1] + 0.05, 0), M4.esc(0.122, 0.1, 0.118))), mat }));
    for (let i = 0; i < 22; i++) { const a = -PI * 0.6 + (i / 21) * PI * 1.2, p0 = [C[0] - 0.05, C[1] + 0.135, 0.06 * Math.sin(a)], p1 = [C[0] + 0.05, C[1] + 0.12 - 0.01 * Math.abs(Math.sin(a)), 0.1 * Math.sin(a) * 1.05], p2 = [C[0] + 0.1, C[1] + 0.075 + 0.01 * r(), 0.11 * Math.sin(a)];
      h.push(V.nodo({ malla: MA.tubo([M4.ap(Bcab, p0), M4.ap(Bcab, p1), M4.ap(Bcab, p2)], (q) => 0.028 * (1 - 0.55 * q), 8, { dinamica: `mech${i}|${id}` }), mat })); }
    return h;
  }
  // faldón del abrigo: tela abierta por delante desde la cintura hasta la rodilla, con vuelo según las piernas y el giro
  function faldon(B, t, vel, id, col) {
    const Bp = B.pelvis, rd = B.cadera_d, ri = B.cadera_i, iBp = M4.inv(Bp), f = (u, v) => {
      const a = PI * 0.06 + u * PI * 1.88, y = 0.03 - v * 0.6, rx = 0.145 + 0.075 * v, rz = 0.185 + 0.07 * v, pliegue = 0.012 * Math.sin(u * 2 * PI * 7) * v;
      let p = [(rx + pliegue) * Math.cos(a), y, (rz + pliegue) * Math.sin(a)];
      const lado = Math.sin(a) > 0 ? rd : ri, k = v * 0.85; const pl = M4.ap(Bp, p), pp = M4.ap(lado, M4.ap(iBp, p)); p = [pl[0] + (pp[0] - pl[0]) * k, pl[1] + (pp[1] - pl[1]) * k * 0.3, pl[2] + (pp[2] - pl[2]) * k];
      p[0] -= vel * 0.06 * v * v; p[2] += 0.01 * Math.sin(t * 1.9 + u * 6) * v * v; return p; };
    return [V.nodo({ malla: MA.parametrica(36, 10, f, { dinamica: 'faldon|' + id, abierta: true }), mat: telaMat(col, { mapa: lana(), repetir: [4, 2] }) })];
  }
  const lana = () => V.textura('pj_lana', 256, 256, (g, w, h) => { const r = R(3); g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.07})`; g.fillRect(r() * w, r() * h, 2, 1); }
    for (let y = 0; y < h; y += 4) { g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, y, w, 1); } });
  const vaquero = () => V.textura('pj_vaquero', 256, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let i = -h; i < w; i += 3) { g.strokeStyle = 'rgba(0,0,30,.14)'; g.lineWidth = 1; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); }
    const r = R(6); for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.12})`; g.fillRect(r() * w, r() * h, 1, 2); } });
  // cuello del abrigo / solapas de la chaqueta y pechera de la camiseta (en el hueso del tronco)
  function torso(B, G, quien, id, col) {
    const Bt = B.tronco, h = [];
    if (quien === 'ella') { h.push(V.nodo({ malla: MA.toro(0.085, 0.032, 40, 14), m: M4.mul(Bt, M4.mul(M4.tras(0.0, 0.46, 0), M4.esc(1.05, 1.2, 1.25))), mat: telaMat(col, { mapa: lana(), repetir: [6, 2] }) }));
      for (let k = 0; k < 4; k++) h.push(V.nodo({ malla: MA.esfera(12), esc: 0.011, m: M4.mul(Bt, M4.mul(M4.tras(0.165, 0.33 - k * 0.11, 0.035), M4.esc(0.011, 0.011, 0.011))), mat: { color: '#d8b06a', esp: 1.2, dureza: 120 } })); }
    else if (quien === 'joven') { const tm = telaMat(col, { mapa: lana(), repetir: [5, 3] }), osc = telaMat(oscuro(col, 0.82), { mapa: lana(), repetir: [5, 3] });
      // capucha caída sobre la espalda: media concha gruesa detrás del cuello, y cuello acanalado
      h.push(V.nodo({ malla: MA.parametrica(24, 12, (u, v) => { const a = PI * 0.5 + u * PI, r = 0.1 + 0.035 * Math.sin(v * PI), y = 0.43 + 0.05 - v * 0.2;
          return [-0.05 + Math.cos(a) * r * (1.05 - 0.25 * v) - 0.05 * v, y, Math.sin(a) * r * 1.35]; }, { clave: 'capucha', abierta: true }), m: Bt, mat: Object.assign({}, osc, { dobleCara: true }) }));
      h.push(V.nodo({ malla: MA.toro(0.085, 0.022, 36, 12), m: M4.mul(Bt, M4.mul(M4.tras(-0.005, 0.455, 0), M4.esc(1.0, 1.3, 1.25))), mat: tm }));
    }
    else { h.push(V.nodo({ malla: MA.caja(0.012, 0.36, 0.16, 0.005), m: M4.mul(Bt, M4.tras(0.168, 0.25, 0)), mat: { color: '#ecebe6', esp: 0.05, envolver: 0.5, borde: 0.4 } }));   // camiseta blanca entre las solapas
      for (const s of [1, -1]) h.push(V.nodo({ malla: MA.caja(0.02, 0.3, 0.06, 0.008), m: M4.mul(Bt, M4.mul(M4.tras(0.17, 0.3, s * 0.105), M4.rotX(s * 0.18))), mat: telaMat(col, { mapa: vaquero(), repetir: [2, 3], dobleCara: false }) }));
      h.push(V.nodo({ malla: MA.toro(0.08, 0.025, 36, 12), m: M4.mul(Bt, M4.mul(M4.tras(-0.01, 0.46, 0), M4.esc(1.0, 1.4, 1.2))), mat: telaMat(col, { mapa: vaquero(), repetir: [6, 2] }) })); }
    return h;
  }
  V.modelos.personaje = function (o = {}) {
    const quien = o.quien || 'ella', col = Object.assign({}, ROPA[quien], o.colores || {}), id = o.id || quien, t = o.t || 0, vel = o.vel || 0;
    const manos = Object.assign({ d: 'abierta', i: 'abierta' }, o.manos || {});
    const cierre = (m) => typeof m === 'number' ? m : m === 'puno' ? 1 : m === 'agarre' ? 0.62 : m === 'tendida' ? 0.15 : 0.12;
    const reg = o.registro || null, loc = {}; if (reg) { for (const k in reg) delete reg[k]; }
    const raiz = V.modelos.persona({ id, palma: true, manga: o.manga || (quien === 'joven' ? 1.97 : quien === 'buzo' ? 2.6 : 1.05), pose: o.pose, pos: o.pos, rot: o.rot, esc: o.esc, apoyo: o.apoyo || 'pies', suelo: o.suelo, t, cara: o.cara, colores: col, materiales: o.materiales,
      extras: (B, G) => { const h = [];
        if (o.sinRopa) return o.mas ? o.mas(B, G, { M4, MA, add, t }) : [];   // solo el cuerpo (rayos X) y, si se dan, piezas propias (órganos)
        if (quien !== 'buzo') h.push(...(quien === 'ella' ? peloLargo(B.cuello, G, t, vel, id, col.pelo) : peloCorto(B.cuello, G, t, id, col.pelo)));
        if (quien === 'joven') for (const L of ['d', 'i']) h.push(V.nodo({ malla: MA.toro(0.052, 0.016, 24, 8), m: M4.mul(B['rodilla_' + L], M4.tras(...add(G['tobillo_' + L], [0, 0.06, 0]))), mat: telaMat(oscuro(col.pantalon, 0.85)) }));   // puño del chándal
        if (quien === 'ella') h.push(...faldon(B, t, vel, id, col.camiseta));
        if (quien !== 'buzo') h.push(...torso(B, G, quien, id, col.camiseta));
        for (const L of ['d', 'i']) { const W = G['muneca_' + L], E2 = G['codo_' + L], mm = quien !== 'el' ? { mapa: lana(), repetir: [3, 2] } : { mapa: vaquero(), repetir: [3, 2] };   // mangas largas hasta la muñeca
          if (quien === 'buzo') continue;
          if (quien === 'joven') { h.push(V.nodo({ malla: MA.toro(0.044, 0.012, 24, 8), m: M4.mul(B['codo_' + L], M4.mul(M4.tras(...add(W, G['dir_' + L], -0.012)), M4.base(G['dir_' + L], [1, 0, 0]))), mat: telaMat(oscuro(col.camiseta, 0.85), mm) })); continue; }   // manga del propio cuerpo: solo el puño
          const S2 = G['hombro_' + L]; const ccol = oscuro(col.camiseta, 0.78); void ccol; h.push(V.nodo({ malla: MA.esfera(24), m: M4.mul(B['hombro_' + L], M4.mul(M4.tras(S2[0] - 0.01, S2[1] + 0.006, S2[2] * 0.96), M4.esc(0.066, 0.058, 0.07))), mat: telaMat(oscuro(col.camiseta, 0.8), mm) }));   // hombrera
          h.push(V.nodo({ malla: MA.tubo([M4.ap(B['hombro_' + L], add(S2, G['dir_' + L], 0.05)), M4.ap(B['hombro_' + L], add(S2, G['dir_' + L], 0.17)), M4.ap(B['hombro_' + L], add(E2, G['dir_' + L], 0.0))], (q) => 0.06 - 0.008 * q, 14, { dinamica: `brazo${L}|${id}` }), mat: telaMat(oscuro(col.camiseta, 0.8), mm) }));
          h.push(V.nodo({ malla: MA.tubo([M4.ap(B['codo_' + L], add(E2, G['dir_' + L], -0.03)), M4.ap(B['codo_' + L], add(E2, G['dir_' + L], 0.12)), M4.ap(B['codo_' + L], add(W, G['dir_' + L], -0.005))], (q) => 0.048 - 0.008 * q, 14, { dinamica: `manga${L}|${id}` }), mat: telaMat(oscuro(col.camiseta, 0.8), mm) }));
          h.push(V.nodo({ malla: MA.toro(0.046, 0.009, 24, 8), m: M4.mul(B['codo_' + L], M4.mul(M4.tras(...add(W, G['dir_' + L], -0.01)), M4.base(G['dir_' + L], [1, 0, 0]))), mat: telaMat(col.camiseta, mm) })); }
        for (const L of ['d', 'i']) { const dd = dedos(B['codo_' + L], G, L, cierre(manos[L]), manos[L] === 'tendida', id, col.piel); if (o.sinPulgar === L) dd.pop(); h.push(...dd); }
        if (o.movil) { const L = o.movil, W = G['muneca_' + L], dir = G['dir_' + L], p = add(W, dir, 0.1);
          const m = M4.mul(B['codo_' + L], M4.mul(M4.tras(p[0] + 0.02, p[1], p[2]), M4.mul(M4.rotX(L === 'd' ? 0.25 : -0.25), M4.rotY(PI / 2 + (o.giroMovil || 0)))));
          const pa = o.pantalla || {}; h.push(V.nodo({ m, hijos: [pa.mapa && V.modelos.movilVivo ? V.modelos.movilVivo({ pantalla: pa.mapa, brillo: pa.brillo }) : V.modelos.movil({ brillo: pa.brillo == null ? 1 : pa.brillo, color: pa.color || '#bcd4ff' })] })); loc.movil = M4.ap(m, [0, 0, 0]); loc.pantalla = M4.ap(m, [0, 0, 0.03]); if (reg) reg.movilM = m; }
        if (o.mando && V.modelos.mando) { const L = o.mando, W = G['muneca_' + L], dir = G['dir_' + L], p = add(W, dir, 0.09);   // mando de consola en esa mano
          const m = M4.mul(B['codo_' + L], M4.mul(M4.tras(p[0] + 0.03, p[1], p[2]), M4.mul(M4.rotZ(PI / 2), M4.rotY(L === 'd' ? -PI / 2 : PI / 2)))); h.push(V.nodo({ m, hijos: [V.modelos.mando({ pulsar: o.pulsar || 0 })] })); loc.mando = M4.ap(m, [0, 0, 0]); }
        if (o.mas) h.push(...o.mas(B, G, { M4, MA, add, t }));   // equipo o piezas propias que siguen al esqueleto
        if (reg) { for (const L of ['d', 'i']) { loc['mano_' + L] = M4.ap(B['codo_' + L], add(G['muneca_' + L], G['dir_' + L], 0.08)); loc['muneca_' + L] = M4.ap(B['codo_' + L], G['muneca_' + L]); } loc.cabeza = M4.ap(B.cuello, add(G.cuelloJ, [0, 0.3, 0])); loc.pecho = M4.ap(B.tronco, [0.04, 0.3, 0]); loc.boca = M4.ap(B.cuello, add(G.cabeza, [0.12, -0.075, 0])); loc.trasero = M4.ap(B.pelvis, [-0.15, -0.06, 0]); loc.tripa = M4.ap(B.tronco, [0.08, 0.08, 0]); loc.cara = M4.ap(B.cuello, add(G.cuelloJ, [0.1, 0.19, 0])); }
        return h; } });
    // registro: puntos en el mundo (manos, muñecas, móvil, cabeza) para anclar grafismos 2D con V.proyectar
    if (reg) { const r = (o.rot || [0, 0, 0])[1], c = Math.cos(r), s = Math.sin(r), P = raiz.pos, e = typeof o.esc === 'number' ? o.esc : 1;
      if (reg.movilM) { const T = M4.mul(M4.tras(P[0], P[1], P[2]), M4.mul(M4.rotY(r), M4.esc(e, e, e))); reg.movilM = M4.mul(T, reg.movilM); }
      for (const k in loc) { const [x, y, z] = loc[k].map(v => v * e); reg[k] = [P[0] + c * x + s * z, P[1] + y, P[2] - s * x + c * z]; } }
    return raiz;
  };
})(window.VE = window.VE || {});
