/* VOLUMEN — ISLA TROPICAL: mundo completo para exteriores de costa (isla con playa, selva y colina, mar por profundidad,
   espuma que sube y baja por la arena, palmeras con viento, cumulos texturizados, gaviotas y bote de madera).
   Unidades: metros. Isla centrada en el origen; el mar ocupa todo lo demas (nivel y = 0).

     const I = V.isla;                     // todo cuelga de aqui
     I.hora(nombre)  -> { amb, cielo:[arriba, medio, horizonte], sol:{dir, color, r, halo}, niebla, reflejo, nube }
                        nombres: 'tarde' (calida de media tarde), 'mediodia' (sol cenital duro), 'dorada' (baja y dorada),
                        'anochecer' (penumbra azul y calida), 'puesta' (atardecer con gradiente). I.mezclaHora(a, b, k)
     I.cielo(esc, cam, hora, {t})         fondo 2D: degradado alineado con el horizonte de la camara, sol con halo (horneado)
     I.alto(x, z) / I.orilla(theta)       altura del terreno y radio de la linea de costa
     I.terreno({resolucion})              nodo del terreno de toda la isla (textura 2048: arena, arena mojada, marcas, selva, roca, fondo marino)
     I.playa({x0, x1, z0, z1, huellas})   parche de arena de detalle (2048 px en pocos metros) para primeros planos
     I.mar({t, hora})                     agua con oleaje (malla dinamica), color por profundidad y rizado fino en el sombreador
     I.espuma({t})                        espuma que sube y baja por la orilla y banda de arena mojada
     I.palmera({semilla, pos, alto, inclina, rumbo, t, viento})   cocotero: tronco anillado curvo, 11 hojas pinnadas con viento retardado, cocos
     I.palmeras({t, viento})              las palmeras de la isla (posiciones fijas)
     I.selva({})                          vegetacion densa (malla fusionada), arboles de hoja ancha, lianas y platanos de borde
     I.roca({semilla, pos, esc, rot})     roca con relieve y liquen
     I.detalles({t})                      troncos varados, conchas, algas secas
     I.cumulos({t, hora})                 cumulos realistas: esferas texturizadas con emision (se iluminan con el sol)
     I.gaviotas({t, n, centro})           gaviotas lejanas que planean y aletean
     I.bote({t, remo, agua})              bote pequeno de madera: tablas con veta y desgaste, cuadernas, bancadas, regala, agua en el fondo, cuerda, remos
   Revision: demo/isla.html?vista=bote|espalda|rayos|playa */
(function (VE) {
  const V = VE.vol, MA = V.malla, PI = Math.PI, TAU = PI * 2, I = V.isla = {};
  const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
  const RN = VE.real.ruido2('isla'), RN2 = VE.real.ruido2('isla2');
  const rgb = (c) => VE.color.aRGB(c), mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const hex = (c) => '#' + c.map(v => Math.round(cl(v, 0, 255)).toString(16).padStart(2, '0')).join('');

  // ================================================================ HORAS DE LUZ
  const nrm = (v) => { const l = Math.hypot(...v); return v.map(x => x / l); };
  const HORAS = {
    tarde:     { dir: [-0.45, 0.62, 0.62], sol: '#fff1d6', luz: 1.35, cielo: ['#3d7fd0', '#79b4e8', '#d8ecf2'], amb: 0.55, cieloA: '#8fbbe8', suelo: '#b9a477', borde: '#ffe2b8', niebla: '#cfe3ee', reflejo: '#9cc8ec', nube: '#ffffff', nubeSombra: '#9aaecb', halo: 0.55 },
    mediodia:  { dir: [-0.12, 0.97, 0.2], sol: '#ffffff', luz: 1.6, cielo: ['#2f78d4', '#6fb0ee', '#e6f2f6'], amb: 0.5, cieloA: '#9cc6f2', suelo: '#d8c89c', borde: '#ffffff', niebla: '#e4eef2', reflejo: '#a8d2f4', nube: '#ffffff', nubeSombra: '#a7b8d0', halo: 0.75 },
    dorada:    { dir: [-0.55, 0.3, 0.78], sol: '#ffc98a', luz: 1.45, cielo: ['#4a78bf', '#9cb9d6', '#f4d2a2'], amb: 0.48, cieloA: '#a7b6d0', suelo: '#a98a5c', borde: '#ffc078', niebla: '#efd3ae', reflejo: '#c8c4c6', nube: '#fff0dc', nubeSombra: '#a38f9a', halo: 0.7 },
    anochecer: { dir: [-0.62, 0.12, 0.77], sol: '#ff9a5c', luz: 1.05, cielo: ['#24386e', '#6b6f9e', '#f0a070'], amb: 0.5, cieloA: '#6a73a8', suelo: '#5a4048', borde: '#ff9a68', niebla: '#c88f84', reflejo: '#8a86b0', nube: '#ffc6a0', nubeSombra: '#5c5578', halo: 0.85 },
    puesta:    { dir: [-0.6, 0.06, 0.8], sol: '#ff8a48', luz: 1.1, cielo: ['#1e2c62', '#8a5a8e', '#ff9a52'], amb: 0.46, cieloA: '#6a5a92', suelo: '#4a3040', borde: '#ff8a50', niebla: '#d98a6a', reflejo: '#b07a8c', nube: '#ffb890', nubeSombra: '#57466e', halo: 1.0 }
  };
  I.horas = HORAS;
  I.hora = function (h, o = {}) {
    const H = typeof h === 'string' ? HORAS[h] : h, dir = nrm(o.dir || H.dir);
    return Object.assign({}, H, { dir, amb: { luz: { dir, color: H.sol, intensidad: H.luz }, cielo: H.cieloA, suelo: H.suelo, ambiente: H.amb, borde: { color: H.borde, intensidad: 0.35 } } });
  };
  /* Mezcla de dos horas (k = 0..1): colores y direccion del sol interpolados (sol que cruza el cielo). */
  I.mezclaHora = function (a, b, k) {
    const A = typeof a === 'string' ? HORAS[a] : a, B = typeof b === 'string' ? HORAS[b] : b, o = {};
    for (const key in A) { const va = A[key], vb = B[key];
      if (typeof va === 'number') o[key] = mix(va, vb, k);
      else if (typeof va === 'string') o[key] = hex(mixc(rgb(va), rgb(vb), k));
      else if (Array.isArray(va) && typeof va[0] === 'number') o[key] = va.map((v, i) => mix(v, vb[i], k));
      else o[key] = va.map((v, i) => hex(mixc(rgb(v), rgb(vb[i]), k))); }
    return o;
  };

  // ================================================================ CIELO 2D alineado con la camara
  /* Degradado alto (3 alturas de pantalla) horneado por hora; se coloca para que su horizonte caiga en el de la camara.
     El sol se proyecta desde su direccion: halo (sprite horneado) + disco + brillo. Nada de filtros por fotograma. */
  I.cielo = function (esc, cam, H, o = {}) {
    const x = esc.ctx, W = esc.W, Hh = esc.H, key = JSON.stringify(H.cielo) + (H.niebla);
    const lien = esc.cache.obtener('islacielo|' + key + '|' + esc.ss, () => {
      const c = document.createElement('canvas'), k = esc.ss; c.width = Math.round(W * k / 2); c.height = Math.round(Hh * 3 * k / 2); const g = c.getContext('2d'), h = c.height, hz = h * 0.62;
      const gr = g.createLinearGradient(0, 0, 0, hz); gr.addColorStop(0, H.cielo[0]); gr.addColorStop(0.5, H.cielo[1]); gr.addColorStop(0.9, H.cielo[2]); gr.addColorStop(1, H.niebla);
      g.fillStyle = gr; g.fillRect(0, 0, c.width, hz); const g2 = g.createLinearGradient(0, hz, 0, h); g2.addColorStop(0, H.niebla); g2.addColorStop(1, H.cielo[1]); g.fillStyle = g2; g.fillRect(0, hz, c.width, h - hz);
      // velo muy tenue de cirros (textura de ruido estirada) para que el cielo no sea plano
      const id = g.getImageData(0, 0, c.width, Math.floor(hz)), d = id.data, rn = VE.real.ruido2('cirros');
      for (let j = 0; j < id.height; j++) for (let i = 0; i < id.width; i++) { const n = rn.fbm(i / c.width * 3, j / hz * 14, 5), v = ss(0.55, 0.8, n) * 0.12 * ss(0.15, 0.6, j / hz), q = (j * id.width + i) * 4;
        d[q] += (255 - d[q]) * v; d[q + 1] += (255 - d[q + 1]) * v; d[q + 2] += (255 - d[q + 2]) * v; }
      g.putImageData(id, 0, 0); return c; });
    // horizonte en pantalla: punto lejano a la altura de la camara en la direccion de la mirada
    const f = nrm([cam.mira[0] - cam.pos[0], 0, cam.mira[2] - cam.pos[2]]), lado = [-f[2], 0, f[0]];
    const p1 = V.proyectar(esc, cam, [cam.pos[0] + f[0] * 1e5 - lado[0] * 4e4, cam.pos[1], cam.pos[2] + f[2] * 1e5 - lado[2] * 4e4]);
    const p2 = V.proyectar(esc, cam, [cam.pos[0] + f[0] * 1e5 + lado[0] * 4e4, cam.pos[1], cam.pos[2] + f[2] * 1e5 + lado[2] * 4e4]);
    const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x), hy = (p1.y + p2.y) / 2, hx = (p1.x + p2.x) / 2;
    x.save(); x.translate(hx, hy); x.rotate(ang); x.drawImage(lien, -W * 0.75, -Hh * 3 * 0.62, W * 1.5, Hh * 3); x.restore();
    // sol
    const s = V.proyectar(esc, cam, [cam.pos[0] + H.dir[0] * 1e5, cam.pos[1] + H.dir[1] * 1e5, cam.pos[2] + H.dir[2] * 1e5]);
    if (s.delante && o.sol !== false) {
      const R = Math.round(W * 0.9), halo = esc.cache.obtener('islahalo|' + H.sol + '|' + R + '|' + esc.ss, () => {
        const c = document.createElement('canvas'), k = esc.ss; c.width = c.height = Math.round(R * 2 * k / 2); const g = c.getContext('2d'), m = c.width / 2, gr = g.createRadialGradient(m, m, 0, m, m, m);
        const C = rgb(H.sol); gr.addColorStop(0, `rgba(${C},1)`); gr.addColorStop(0.035, `rgba(${C},0.9)`); gr.addColorStop(0.08, `rgba(${C},0.38)`); gr.addColorStop(0.25, `rgba(${C},0.12)`); gr.addColorStop(1, `rgba(${C},0)`);
        g.fillStyle = gr; g.fillRect(0, 0, c.width, c.width); return c; });
      x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = H.halo * (o.halo == null ? 1 : o.halo); x.drawImage(halo, s.x - R, s.y - R, R * 2, R * 2);
      x.globalAlpha = 1; x.fillStyle = H.sol; x.globalCompositeOperation = 'source-over'; const rs = W * 0.026 * (o.tamSol || 1); x.beginPath(); x.arc(s.x, s.y, rs, 0, TAU); x.fill(); x.restore();
    }
    return { horizonte: hy, sol: s };
  };

  // ================================================================ TERRENO
  /* Linea de costa en polares: radio por angulo (cabos, una cala al sur-este y una playa amplia al sur). */
  I.orilla = (th) => 47 + 9 * (RN.fbm(Math.cos(th) * 1.3 + 3, Math.sin(th) * 1.3 + 3, 4) - 0.5) * 2 + 3.2 * Math.sin(3 * th + 1.1) + 2 * Math.sin(5 * th + 0.4);
  const COLINA = [-6, -14];
  I.alto = function (x, z) {
    const r = Math.hypot(x, z), th = Math.atan2(z, x), d = r - I.orilla(th);
    if (d > 0) return -(0.045 * d + 0.0032 * d * d) * (0.85 + 0.3 * RN2.fbm(x * 0.05, z * 0.05, 3)) - 0.02;   // plataforma somera y caida
    const playa = 2.1 * (1 - Math.exp(d / 6.5)) + 0.25 * Math.sin(-d * 0.9) * Math.exp(d / 5) * 0.4;
    const dc = Math.hypot(x - COLINA[0], z - COLINA[1]), colina = 17 * Math.exp(-Math.pow(dc / 26, 2.2)), dentro = ss(-6, -20, d);
    return playa + colina * dentro + (RN.fbm(x * 0.06 + 7, z * 0.06, 4) - 0.5) * 3.2 * dentro;
  };
  const distOrilla = (x, z) => Math.hypot(x, z) - I.orilla(Math.atan2(z, x));
  I.distOrilla = distOrilla;

  const PAL = { arena: '#f1e4c2', arena2: '#e6d3a6', mojada: '#c4ad80', resaca: '#9c8763', selva: '#3f6a2a', selva2: '#2c4e1e', hojarasca: '#6b5a34', roca: '#7d776c', fondo: '#d8d0a8', fondo2: '#b8b48a', alga: '#5f7a52' };
  /* Pinta el color del suelo en (X, Z) con altura h; detalle = metros por pixel (marcas y granos solo si hay resolucion). */
  function colorSuelo(X, Z, h, pend, mpp) {
    const K = colorSuelo.K || (colorSuelo.K = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, rgb(v)])));
    const d = distOrilla(X, Z), n1 = RN.fbm(X * 0.09, Z * 0.09, 4), n2 = RN2.fbm(X * 0.6, Z * 0.6, 3), n3 = RN2.fbm(X * 3.1 + 2, Z * 3.1, 2);
    let c = mixc(K.arena, K.arena2, cl(n1 * 1.8 - 0.5));
    // marcas de ola (ondulaciones paralelas a la orilla) en la arena humeda y bajo el agua somera
    if (mpp < 0.12) { const ond = Math.sin(d * 9 + n2 * 6) * 0.5 + 0.5; c = mixc(c, K.mojada, ond * 0.18 * ss(-6, 0, d) * (1 - ss(2, 6, d))); }
    c = mixc(c, K.mojada, ss(-3.4, -0.2, d) * (0.75 + 0.25 * n2));                   // arena mojada que deja la espuma
    const resaca = Math.exp(-Math.pow((d + 4.6 + 0.8 * Math.sin(Math.atan2(Z, X) * 23)) / 0.35, 2)); c = mixc(c, K.resaca, resaca * 0.55 * (0.5 + n3));   // linea de resaca (algas secas)
    c = mixc(c, K.fondo, ss(0, 2, d)); c = mixc(c, K.fondo2, ss(4, 18, d) * (0.4 + 0.6 * n1));
    const praderas = ss(0.58, 0.72, RN.fbm(X * 0.05 + 30, Z * 0.05, 4)) * ss(6, 14, d); c = mixc(c, K.alga, praderas * 0.85);   // praderas y coral oscuro bajo el agua
    const selva = ss(-9, -15, d + (n1 - 0.5) * 6); c = mixc(c, mixc(K.hojarasca, mixc(K.selva, K.selva2, n2), ss(-14, -20, d)), selva);
    c = mixc(c, K.roca, cl((pend - 0.7 + n2 * 0.3) / 0.3) * ss(-4, -8, d));
    const v = 0.9 + 0.2 * n2 + (mpp < 0.05 ? (n3 - 0.5) * 0.12 : 0);
    return [c[0] * v, c[1] * v, c[2] * v];
  }
  I.terreno = function (o = {}) {
    const x0 = -125, x1 = 125, z0 = -125, z1 = 125, n = o.n || 250, R = o.resolucion || 2048, clave = 'islaterreno|' + n;
    const malla = MA.parametrica(n, n, (u, v) => { const x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * v; return [x, I.alto(x, z), z]; }, { clave });
    const tex = V.textura(clave + '|' + R, R, R, (g, W, H) => {
      const img = g.createImageData(W, H), dd = img.data, e = (x1 - x0) / W;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const X = x0 + (x1 - x0) * (i + 0.5) / W, Z = z0 + (z1 - z0) * (j + 0.5) / H, h = I.alto(X, Z);
        const pend = Math.hypot(I.alto(X + e * 2, Z) - I.alto(X - e * 2, Z), I.alto(X, Z + e * 2) - I.alto(X, Z - e * 2)) / (e * 4), c = colorSuelo(X, Z, h, pend, e), k = (j * W + i) * 4;
        dd[k] = c[0]; dd[k + 1] = c[1]; dd[k + 2] = c[2]; dd[k + 3] = 255; }
      g.putImageData(img, 0, 0);
    });
    return V.nodo({ nombre: 'terreno', malla, mat: { color: '#ffffff', mapa: tex, esp: 0.04, dureza: 8, envolver: 0.12, borde: 0.1 } });
  };
  /* Parche de arena de detalle (se dibuja 1,5 cm por encima del terreno general): granos, marcas de ola, huellas y conchas pintadas. */
  I.playa = function (o) {
    const { x0, x1, z0, z1 } = o, n = o.n || 120, R = o.resolucion || 2048, clave = 'islaplaya|' + [x0, x1, z0, z1].join(',');
    const malla = MA.parametrica(n, n, (u, v) => { const x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * v; return [x, I.alto(x, z) + 0.015, z]; }, { clave });
    const huellas = o.huellas || [];
    const tex = V.textura(clave + '|' + R, R, R, (g, W, H) => {
      const img = g.createImageData(W, H), dd = img.data, mpp = (x1 - x0) / W;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const X = x0 + (x1 - x0) * (i + 0.5) / W, Z = z0 + (z1 - z0) * (j + 0.5) / H, c = colorSuelo(X, Z, I.alto(X, Z), 0, mpp), k = (j * W + i) * 4;
        const grano = (RN2(i * 1.7, j * 1.7) - 0.5) * 34; dd[k] = c[0] + grano; dd[k + 1] = c[1] + grano; dd[k + 2] = c[2] + grano * 0.9;
        dd[k + 3] = 255 * (1 - ss(0.82, 1, Math.max(Math.abs(i / W - 0.5), Math.abs(j / H - 0.5)) * 2)); }   // bordes fundidos con el terreno
      g.putImageData(img, 0, 0);
      const P = (X, Z) => [(X - x0) / (x1 - x0) * W, (Z - z0) / (z1 - z0) * H], esc = W / (x1 - x0);
      // huellas: talon y planta hundidos (sombra en un lado, luz en el otro)
      for (const hu of huellas) { const [px, py] = P(hu[0], hu[1]), a = hu[2], s = esc;
        g.save(); g.translate(px, py); g.rotate(a); g.fillStyle = 'rgba(120,96,60,0.32)'; g.beginPath(); g.ellipse(0, 0, 0.13 * s, 0.05 * s, 0, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,248,230,0.35)'; g.beginPath(); g.ellipse(0.01 * s, 0.018 * s, 0.11 * s, 0.03 * s, 0, 0, TAU); g.fill();
        for (let d = 0; d < 5; d++) { g.fillStyle = 'rgba(110,88,55,0.3)'; g.beginPath(); g.arc(0.15 * s, (d - 2) * 0.018 * s * (hu[3] || 1), 0.012 * s, 0, TAU); g.fill(); } g.restore(); }
      // conchitas y restos pintados
      const r = VE.rng('conchas' + clave); for (let k = 0; k < 260; k++) { const X = x0 + r() * (x1 - x0), Z = z0 + r() * (z1 - z0), d = distOrilla(X, Z); if (d > -1 || d < -9) continue; const [px, py] = P(X, Z), s = esc * (0.006 + r() * 0.014);
        g.fillStyle = ['#fff6ea', '#f3d9c4', '#e8c7a8', '#d9b89a', '#f8efe6'][k % 5]; g.beginPath(); g.ellipse(px, py, s, s * 0.7, r() * 3, 0, TAU); g.fill(); g.strokeStyle = 'rgba(140,100,70,0.35)'; g.lineWidth = 1; g.stroke(); }
    });
    return V.nodo({ nombre: 'playa', malla, mat: { color: '#ffffff', mapa: tex, esp: 0.05, dureza: 10, envolver: 0.12, borde: 0.1, alfa: 0.9999 } });
  };

  // ================================================================ MAR
  const MAR = { n: 240, E: 4000, p: 2.2, pt: 3 };     // malla: p (centrada en la camara); textura: pt (centrada en la isla)
  const uvMar = (x) => (Math.sign(x) * Math.pow(Math.min(1, Math.abs(x) / MAR.E), 1 / MAR.pt) + 1) / 2;
  I.ola = function (x, z, t, prof = 20) {   // altura del agua (oleaje de fondo que viene del sur, +Z, y mar de viento cruzado); se amortigua en la orilla
    const k = ss(0, 3, prof);
    return k * (0.32 * Math.sin(0.24 * z - 0.05 * x + t * 1.45) + 0.12 * Math.sin(0.41 * x + 0.3 * z + t * 2.1 + 1) + 0.06 * Math.sin(0.9 * x - 0.7 * z + t * 3.2 + 2) + 0.03 * Math.sin(1.7 * x + 1.3 * z + t * 4.1));
  };
  I.mar = function (o = {}) {
    const t = o.t || 0, n = MAR.n, H = o.hora || HORAS.tarde, C = o.centro || [0, 0], cx = Math.round(C[0] / 4) * 4, cz = Math.round(C[1] / 4) * 4;
    const pos = (u, v) => { const a = u * 2 - 1, b = v * 2 - 1; return [cx + Math.sign(a) * Math.pow(Math.abs(a), MAR.p) * MAR.E, cz + Math.sign(b) * Math.pow(Math.abs(b), MAR.p) * MAR.E]; };
    const malla = MA.parametrica(n, n, (u, v) => { const [x, z] = pos(u, v), pr = Math.abs(x) < 130 && Math.abs(z) < 130 ? Math.max(0, -I.alto(x, z)) + 0.5 : 30; return [x, I.ola(x, z, t, pr) - 0.02, z]; }, { dinamica: o.nombre || 'marisla' });
    for (let k = 0; k < malla.uv.length / 2; k++) { malla.uv[k * 2] = uvMar(malla.pos[k * 3]); malla.uv[k * 2 + 1] = uvMar(malla.pos[k * 3 + 2]); }
    const tex = V.textura('islamar|2048', 2048, 2048, (g, W, Hh) => {
      const img = g.createImageData(W, Hh), d = img.data, C = ['#9ff0de', '#4fd6cf', '#22aec4', '#13789e', '#0b4a7c', '#072f5c'].map(rgb), P = [0, 0.6, 1.8, 4.5, 10, 30], A = [0.16, 0.42, 0.7, 0.88, 0.95, 0.985];
      for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) { const a = (i + 0.5) / W * 2 - 1, b = (j + 0.5) / Hh * 2 - 1, x = Math.sign(a) * Math.pow(Math.abs(a), MAR.pt) * MAR.E, z = Math.sign(b) * Math.pow(Math.abs(b), MAR.pt) * MAR.E;
        const pr = Math.abs(x) < 140 && Math.abs(z) < 140 ? Math.max(0, -I.alto(x, z)) : 40; let q = 0; while (q < P.length - 2 && pr > P[q + 1]) q++;
        const f = cl((pr - P[q]) / (P[q + 1] - P[q])), c = mixc(C[q], C[q + 1], f), al = mix(A[q], A[q + 1], f), nz = RN.fbm(x * 0.03, z * 0.03, 3), k = (j * W + i) * 4;
        d[k] = c[0] * (0.94 + 0.12 * nz); d[k + 1] = c[1] * (0.94 + 0.12 * nz); d[k + 2] = c[2]; d[k + 3] = 255 * al; }
      g.putImageData(img, 0, 0); });
    return V.nodo({ nombre: 'mar', malla, sinSombra: true, mat: { tipo: 'agua', color: '#ffffff', mapa: tex, reflejo: H.reflejo, esp: 1.0, dureza: 600, olas: o.olas == null ? 1 : o.olas } });
  };
  /* Espuma de orilla: franja que sube por la arena y se retira (ciclo ~7 s, desfasado a lo largo de la costa) + arena mojada que deja. */
  I.espuma = function (o = {}) {
    const t = o.t || 0, nu = 900, hijos = [];
    const lavado = (th, t) => { const ph = t * TAU / 7.2 + th * 5 + 2 * Math.sin(th * 3); return Math.sin(ph) * 0.5 + 0.5; };   // 0 = abajo, 1 = arriba
    const tex = V.textura('islaespuma', 1024, 128, (g, W, H) => { const r = VE.rng('esp'), rn = VE.real.ruido2('esp');
      const img = g.createImageData(W, H), d = img.data; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const v = j / H, n = rn.fbm(i * 0.06, j * 0.25, 4), lacy = ss(0.42, 0.6, n) * (1 - ss(0.3, 0.75, rn.fbm(i * 0.15 + 50, j * 0.5, 3))) ;
        const borde = ss(0, 0.18, v) * (1 - ss(0.55, 1, v)), a = cl(borde * (0.35 + lacy * 1.2) + ss(0.05, 0.25, v) * (1 - ss(0.25, 0.4, v)) * 0.7), k = (j * W + i) * 4; d[k] = 250; d[k + 1] = 252; d[k + 2] = 250; d[k + 3] = 255 * a; }
      g.putImageData(img, 0, 0); });
    tex.repetirV = false;
    const franja = (nombre, f, alto, mat) => hijos.push(V.nodo({ nombre, sinSombra: true, malla: MA.parametrica(nu, 3, (u, v) => { const th = u * TAU, R = I.orilla(th), w = lavado(th, t), r = f(R, w, v, th), x = Math.cos(th) * r, z = Math.sin(th) * r; return [x, Math.max(I.alto(x, z), I.ola(x, z, t, 0.3)) + alto, z]; }, { dinamica: nombre }), mat }));
    // espuma: el frente sube hasta ~3 m tierra adentro y vuelve; la franja mide 1,6 m
    franja('espuma', (R, w, v) => R + 1.2 - w * 3.6 - v * 1.6 + 0.4, 0.03, { color: '#ffffff', mapa: tex, alfa: 0.92, repetir: [60, 1], esp: 0.3, dureza: 30, envolver: 0.6, emision: 0.08, dobleCara: true });
    // brillo de arena mojada justo detras del frente (refleja el cielo)
    franja('mojado', (R, w, v) => R + 1.0 - w * 3.6 + v * 2.4, 0.02, { tipo: 'agua', color: '#c9b892', alfa: 0.35, reflejo: (o.hora || HORAS.tarde).reflejo, esp: 0.8, dureza: 120, olas: 0.15 });
    return V.nodo({ hijos });
  };

  // ================================================================ PALMERAS
  const texHoja = (seca) => V.textura('islahoja|' + (seca ? 'seca' : 'verde'), 512, 1024, (g, W, H) => {
    const r = VE.rng('hoja' + seca); g.clearRect(0, 0, W, H);
    const base = seca ? ['#8a6a38', '#a3834a', '#6e5228'] : ['#3f7d2a', '#5a9a32', '#2f6422', '#6aa63a', '#4b8a2e'];
    // foliolos: a cada lado del raquis (centro u = 0,5), inclinados hacia la punta (v = 1), mas cortos al final
    for (let k = 0; k < 120; k++) { const v = 0.03 + k / 120 * 0.95, lado = k % 2 ? 1 : -1, largo = (0.47 * Math.pow(Math.sin(PI * Math.min(1, v * 1.08)), 0.55)) * W * (0.85 + r() * 0.25), y0 = v * H;
      const ang = 0.5 + r() * 0.15, x1 = W / 2 + lado * largo * Math.cos(ang), y1 = y0 + largo * Math.sin(ang) * 0.9, c = base[Math.floor(r() * base.length)];
      g.strokeStyle = c; g.lineCap = 'round'; const ancho = W * 0.018 * (1 - v * 0.4);
      for (let s = 0; s < 3; s++) { g.lineWidth = ancho * (1 - s * 0.3); g.globalAlpha = s ? 0.5 : 1; g.beginPath(); g.moveTo(W / 2, y0); g.quadraticCurveTo(W / 2 + lado * largo * 0.5, y0 + largo * 0.12 + s * 2, x1, y1 + s); g.stroke(); }
      g.globalAlpha = 1; g.strokeStyle = 'rgba(220,235,150,0.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(W / 2, y0); g.quadraticCurveTo(W / 2 + lado * largo * 0.5, y0 + largo * 0.12, x1, y1); g.stroke();
      if (!seca && r() < 0.25) { g.strokeStyle = '#b9a050'; g.lineWidth = ancho * 0.8; g.beginPath(); g.moveTo(x1 - lado * largo * 0.12, y1 - largo * 0.05); g.lineTo(x1, y1); g.stroke(); } }   // puntas secas
    g.strokeStyle = seca ? '#5c4422' : '#c9c27a'; g.lineWidth = W * 0.028; g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke(); });
  const texTronco = () => V.textura('islatronco', 256, 1024, (g, W, H, c) => {
    const r = VE.rng('tronco'), rn = VE.real.ruido2('tronco'); const img = g.createImageData(W, H), d = img.data;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const anillo = Math.pow(Math.abs(Math.sin(j / H * PI * 26 + rn.fbm(i * 0.05, j * 0.02, 2) * 2)), 0.35), n = rn.fbm(i * 0.08, j * 0.03, 4), k = (j * W + i) * 4;
      const v = 0.55 + 0.45 * anillo, gris = 0.5 + 0.5 * n; d[k] = (88 + 34 * gris) * v; d[k + 1] = (80 + 26 * gris) * v; d[k + 2] = (68 + 18 * gris) * v; d[k + 3] = 255; }
    g.putImageData(img, 0, 0); for (let k = 0; k < 300; k++) { g.fillStyle = `rgba(60,48,34,${0.15 + r() * 0.25})`; g.fillRect(r() * W, r() * H, 2 + r() * 8, 1 + r() * 2); }
    c.repetirV = true; });
  const texCoco = () => V.textura('islacoco', 256, 256, (g, W, H) => { const rn = VE.real.ruido2('coco'), img = g.createImageData(W, H), d = img.data;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const n = rn.fbm(i * 0.05, j * 0.05, 4), k = (j * W + i) * 4, mad = ss(0.4, 0.75, n); d[k] = mix(92, 130, mad); d[k + 1] = mix(122, 92, mad); d[k + 2] = mix(40, 50, mad); d[k + 3] = 255; } g.putImageData(img, 0, 0); });

  /* Hoja pinnada: raquis que se arquea y cae, foliolos en V, viento con retardo (la punta va detras de la base). */
  function hoja(id, C, rumbo, elev, L, t, viento, seca) {
    const nu = 4, nv = 22, ch = Math.cos(rumbo), sh = Math.sin(rumbo), cae = seca ? 1.9 : 0.85 + 0.25 * Math.sin(rumbo * 3);
    const f = (u, v) => { const s = v, w = u * 2 - 1;
      const ola = viento * (Math.sin(t * 2.3 - s * 2.4 + rumbo * 2) * 0.6 + Math.sin(t * 3.7 - s * 3.1 + rumbo) * 0.3) * s * s, e = elev - cae * s * s * 1.1 + ola * 0.35, az = ola * 0.25;
      const hor = L * s * Math.cos(e * 0.6), y = L * (Math.sin(elev) * s - cae * 0.55 * s * s) + ola * 0.25 * L * s;
      const ca = Math.cos(rumbo + az), sa = Math.sin(rumbo + az), px = C[0] + ca * hor, pz = C[2] + sa * hor, py = C[1] + y;
      const ancho = L * 0.26 * Math.pow(Math.sin(PI * Math.min(1, s * 1.05 + 0.02)), 0.6) * (seca ? 0.7 : 1), lado = [-sa, 0, ca];
      return [px + lado[0] * w * ancho, py - Math.abs(w) * ancho * (0.38 + 0.2 * s) + (seca ? -0.0 : 0), pz + lado[2] * w * ancho]; };
    return V.nodo({ malla: MA.parametrica(nu, nv, f, { dinamica: id, abierta: true }), mat: { color: seca ? '#d8c8a8' : '#ffffff', mapa: texHoja(seca), corte: 0.45, dobleCara: true, esp: 0.18, dureza: 26, envolver: 0.45, borde: 0.35 } });
  }
  I.palmera = function (o = {}) {
    const r = VE.rng('palm' + (o.semilla || 0)), P = o.pos || [0, 0, 0], A = o.alto || 9, inc = o.inclina == null ? 0.25 : o.inclina, rb = o.rumbo || 0, t = o.t || 0, vi = o.viento == null ? 1 : o.viento, id = 'palma' + (o.semilla || 0);
    const ladeo = vi * 0.05 * Math.sin(t * 0.9 + r() * 6) + vi * 0.03 * Math.sin(t * 1.7 + 1);
    const pts = []; for (let i = 0; i <= 14; i++) { const s = i / 14, curva = inc * (s * 1.1 - 0.35 * s * s) * A + ladeo * s * s * A; pts.push([P[0] + Math.cos(rb) * curva, P[1] + s * A - inc * inc * s * s * A * 0.3, P[2] + Math.sin(rb) * curva]); }
    const C = pts[14], hijos = [];
    const tex = texTronco(); hijos.push(V.nodo({ malla: MA.tubo(pts, (s) => 0.25 - 0.09 * s + 0.2 * Math.pow(1 - s, 8), 14, { dinamica: id + 'tr' }), mat: { color: '#ffffff', mapa: tex, repetir: [1, A / 2.2], esp: 0.08, dureza: 12, envolver: 0.2 } }));
    hijos.push(V.nodo({ malla: MA.esfera(16), pos: [C[0], C[1] - 0.05, C[2]], esc: [0.3, 0.42, 0.3], mat: { color: '#6a5a3a', esp: 0.1, envolver: 0.3 } }));   // capitel
    const nh = o.hojas || 12; for (let k = 0; k < nh; k++) { const rumbo = k / nh * TAU + r() * 0.4, elev = 0.25 + r() * 0.75 - (k % 3 === 0 ? 0.35 : 0), L = (3.4 + r() * 1.4) * A / 9;
      hijos.push(hoja(id + 'h' + k, C, rumbo, elev, L, t + r() * 0.6, vi, false)); }
    if (r() < 0.6) hijos.push(hoja(id + 's0', [C[0], C[1] - 0.2, C[2]], r() * TAU, -0.6, 1.7 * A / 9, t, vi * 0.4, true));   // hojas secas colgando
    const coco = texCoco(); for (let k = 0; k < 5 + Math.floor(r() * 3); k++) { const a = r() * TAU; hijos.push(V.nodo({ malla: MA.esfera(18), pos: [C[0] + Math.cos(a) * 0.24, C[1] - 0.32 - r() * 0.15, C[2] + Math.sin(a) * 0.24], esc: [0.13, 0.15, 0.13], mat: { color: '#ffffff', mapa: coco, esp: 0.3, dureza: 30 } })); }
    return V.nodo({ nombre: id, hijos, copa: C });
  };
  const PALMERAS = (() => { const r = VE.rng('palmeras'), L = []; for (let k = 0; k < 34; k++) { const th = r() * TAU, R = I.orilla(th) - 9 - r() * 9, x = Math.cos(th) * R, z = Math.sin(th) * R; L.push({ semilla: k, pos: [x, I.alto(x, z) - 0.2, z], alto: 6.5 + r() * 6.5, inclina: 0.15 + r() * 0.4, rumbo: th + (r() - 0.5) * 0.8 }); }
    for (let k = 0; k < 6; k++) { const th = 1.2 + k * 0.12 + r() * 0.05, R = I.orilla(th) - 7 - k % 2 * 3, x = Math.cos(th) * R, z = Math.sin(th) * R; L.push({ semilla: 100 + k, pos: [x, I.alto(x, z) - 0.2, z], alto: 8 + r() * 5, inclina: 0.25 + r() * 0.2, rumbo: th + (r() - 0.5) * 0.5 }); }
    return L; })();
  I.listaPalmeras = PALMERAS;
  I.palmeras = function (o = {}) { const lejos = o.cerca; return V.nodo({ hijos: PALMERAS.filter(p => !o.filtro || o.filtro(p)).map(p => I.palmera(Object.assign({}, p, { t: o.t, viento: o.viento, hojas: o.hojas }))) }); };

  // ================================================================ SELVA
  const texFollaje = () => V.textura('islafollaje', 1024, 1024, (g, W, H) => {
    const r = VE.rng('foll'); g.fillStyle = '#2c5320'; g.fillRect(0, 0, W, H); const cols = ['#1f4418', '#2f6224', '#3f7a2c', '#4f8c34', '#5d9a3a', '#2a5a2a', '#6aa844'];
    for (let k = 0; k < 9000; k++) { const x = r() * W, y = r() * H, s = 6 + r() * 20, a = r() * TAU; g.fillStyle = cols[Math.floor(r() * cols.length)]; g.globalAlpha = 0.8;
      g.beginPath(); g.ellipse(x, y, s, s * 0.42, a, 0, TAU); g.fill(); g.globalAlpha = 0.35; g.strokeStyle = '#0f2a0c'; g.lineWidth = 1; g.stroke(); }
    g.globalAlpha = 1; });
  const texHojaAncha = () => V.textura('islahojaancha', 256, 512, (g, W, H) => { g.clearRect(0, 0, W, H); const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#3b7a28'); gr.addColorStop(0.5, '#6ab03e'); gr.addColorStop(1, '#3b7a28');
    g.fillStyle = gr; g.beginPath(); g.moveTo(W / 2, 4); g.bezierCurveTo(W * 1.05, H * 0.25, W * 0.98, H * 0.8, W / 2, H - 4); g.bezierCurveTo(W * 0.02, H * 0.8, -W * 0.05, H * 0.25, W / 2, 4); g.fill();
    g.strokeStyle = '#a9d070'; g.lineWidth = 4; g.beginPath(); g.moveTo(W / 2, 4); g.lineTo(W / 2, H); g.stroke(); g.lineWidth = 1.5; g.strokeStyle = 'rgba(30,70,20,0.6)';
    for (let k = 1; k < 18; k++) { const y = k / 18 * H; g.beginPath(); g.moveTo(W / 2, y); g.quadraticCurveTo(W * 0.75, y + 10, W * 0.95, y + 30); g.moveTo(W / 2, y); g.quadraticCurveTo(W * 0.25, y + 10, W * 0.05, y + 30); g.stroke(); }
    g.globalCompositeOperation = 'destination-out'; const r = VE.rng('rasgos'); for (let k = 0; k < 7; k++) { const y = H * (0.15 + r() * 0.7), lado = r() < 0.5; g.lineWidth = 3; g.beginPath(); g.moveTo(lado ? W : 0, y + 26); g.lineTo(W / 2 + (lado ? 8 : -8), y); g.stroke(); } g.globalCompositeOperation = 'source-over'; });
  function blob(sem) { return MA.parametrica(12, 8, (u, v) => { const th = u * TAU, ph = v * PI, n = RN2.fbm(Math.cos(th) * 1.3 + sem, Math.sin(th) * 1.3 + Math.cos(ph) * 1.3, 3), r = 0.8 + 0.4 * n;
    return [Math.sin(ph) * Math.cos(th) * r, Math.cos(ph) * r * 0.8, Math.sin(ph) * Math.sin(th) * r]; }, { clave: 'blob' + sem }); }
  /* Racimo de hojas (sprite con recorte): 6-9 hojas lanceoladas que salen de un punto, en verdes variados. */
  const texRacimo = (k) => V.textura('islaracimo' + k, 512, 512, (g, W, H) => { const r = VE.rng('rac' + k); g.clearRect(0, 0, W, H);
    const cols = [['#2f6a24', '#4f9a34', '#1f4a18'], ['#3a7a2a', '#6aae40', '#28561c'], ['#456e22', '#7aa83a', '#2e4c16'], ['#2a5e30', '#4c8c48', '#1a3e1e']][k % 4];
    for (let q = 0; q < 16; q++) { const a = r() * TAU, L = W * (0.2 + r() * 0.24), cx = W / 2 + (r() - 0.5) * W * 0.35, cy = H / 2 + (r() - 0.5) * H * 0.35, ex = cx + Math.cos(a) * L, ey = cy + Math.sin(a) * L, nx = -Math.sin(a) * L * 0.2, ny = Math.cos(a) * L * 0.2;
      const gr = g.createLinearGradient(cx + nx, cy + ny, cx - nx, cy - ny); gr.addColorStop(0, cols[0]); gr.addColorStop(0.5, cols[1]); gr.addColorStop(1, cols[2]); g.fillStyle = gr;
      g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo((cx + ex) / 2 + nx, (cy + ey) / 2 + ny, ex, ey); g.quadraticCurveTo((cx + ex) / 2 - nx, (cy + ey) / 2 - ny, cx, cy); g.fill();
      g.strokeStyle = 'rgba(200,230,140,0.45)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(ex, ey); g.stroke(); } });
  let SELVA = null;
  I.selva = function (o = {}) {
    if (!SELVA) { const r = VE.rng('selva'), M = V.m4, nucleos = [], hojas = [[], [], [], []], troncos = [], anchas = [], lianas = [], copas = [];
      for (let k = 0; k < 1500 && copas.length < 520; k++) { const x = (r() - 0.5) * 124, z = (r() - 0.5) * 124, d = distOrilla(x, z); if (d > -12.5 - r() * 2) continue;
        const h = I.alto(x, z), borde = ss(-13, -22, d), s = 1.3 + r() * 1.6 + borde * (1.2 + r() * 1.8), alto = borde * (2 + r() * 8) + 0.3;
        copas.push({ x, y: h + alto + s * 0.45, z, s, h, alto }); }
      for (const c of copas) {
        nucleos.push({ malla: blob(Math.floor(r() * 9)), m: M.mul(M.tras(c.x, c.y - c.s * 0.1, c.z), M.mul(M.rotY(r() * TAU), M.esc(c.s * 0.86, c.s * 0.7, c.s * 0.86))) });
        const n = Math.round(10 + c.s * 7); for (let q = 0; q < n; q++) { const th = r() * TAU, ph = Math.acos(1 - r() * 1.6), dx = Math.sin(ph) * Math.cos(th), dy = Math.cos(ph), dz = Math.sin(ph) * Math.sin(th), t = c.s * (0.6 + r() * 0.5);
          const R = M.mul(M.rotY(-th + PI / 2), M.mul(M.rotX(-(PI / 2 - ph) * 0.8 - 0.3), M.rotZ(r() * TAU)));
          hojas[q % 4].push({ malla: MA.plano(1, 1, 1), m: M.mul(M.tras(c.x + dx * c.s * 0.8, c.y + dy * c.s * 0.62, c.z + dz * c.s * 0.8), M.mul(R, M.esc(t, t, t))) }); }
        if (c.alto > 2.5) troncos.push([[c.x, c.h - 0.3, c.z], [c.x + (r() - 0.5) * 0.8, c.h + c.alto * 0.55, c.z + (r() - 0.5) * 0.8], [c.x, c.y - c.s * 0.3, c.z]]);
        const d = distOrilla(c.x, c.z); if (d > -20 && r() < 0.5) for (let q = 0; q < 3; q++) anchas.push({ x: c.x + (r() - 0.5) * 4, z: c.z + (r() - 0.5) * 4, a: r() * TAU, s: 0.9 + r() * 1.2, inc: 0.5 + r() * 0.8 }); }
      const fus = MA.fusionar(nucleos, 'selvanucleos'), hj = hojas.map((L, i) => MA.fusionar(L, 'selvahojas' + i)), tr = MA.fusionar(troncos.map((pts, i) => ({ malla: MA.tubo(pts, (s) => 0.32 - 0.18 * s, 7, { clave: 'stronco' + i }) })), 'selvatroncos');
      hj.forEach(m => m.abierta = true);
      const cop = copas.filter(p => distOrilla(p.x, p.z) > -26 && p.alto > 4);
      for (let k = 0; k + 1 < cop.length && lianas.length < 30; k++) { const a = cop[k], b = cop[k + 1]; if (Math.hypot(a.x - b.x, a.z - b.z) > 12) continue; const pts = []; for (let i = 0; i <= 14; i++) { const s = i / 14; pts.push([mix(a.x, b.x, s), mix(a.y - a.s * 0.4, b.y - b.s * 0.4, s) - 2.6 * Math.sin(PI * s), mix(a.z, b.z, s)]); } lianas.push({ malla: MA.tubo(pts, 0.035, 5, { clave: 'liana' + k }) }); }
      const li = lianas.length ? MA.fusionar(lianas, 'selvalianas') : null;
      const card = MA.parametrica(2, 6, (u, v) => [(u - 0.5) * 0.55, v * 1.0 - 0.35 * v * v, -0.12 * Math.abs(u - 0.5) * 2 + 0.25 * v * v], { clave: 'hojacard', abierta: true });
      const an = MA.fusionar(anchas.map(p => ({ malla: card, m: M.mul(M.tras(p.x, I.alto(p.x, p.z), p.z), M.mul(M.rotY(p.a), M.mul(M.rotX(p.inc), M.esc(p.s * 1.6, p.s * 1.6, p.s * 1.6)))) })), 'selvaanchas');
      an.abierta = true; SELVA = { fus, hj, tr, li, an }; }
    const hijos = [V.nodo({ nombre: 'selva', malla: SELVA.fus, mat: { color: '#1d3a16', esp: 0.02, envolver: 0.4, borde: 0.05 } }),
      ...SELVA.hj.map((m, i) => V.nodo({ malla: m, mat: { color: '#ffffff', mapa: texRacimo(i), corte: 0.5, dobleCara: true, esp: 0.12, dureza: 18, envolver: 0.5, borde: 0.15 } })),
      V.nodo({ malla: SELVA.tr, mat: { color: '#5a4a36', esp: 0.05, envolver: 0.2 } }),
      V.nodo({ malla: SELVA.an, mat: { color: '#ffffff', mapa: texHojaAncha(), corte: 0.5, dobleCara: true, esp: 0.25, dureza: 30, envolver: 0.4, borde: 0.2 } })];
    if (SELVA.li) hijos.push(V.nodo({ malla: SELVA.li, mat: { color: '#4a5a2a', esp: 0.05, envolver: 0.3 }, sinSombra: true }));
    return V.nodo({ hijos });
  };

  // ================================================================ ROCAS Y DETALLES
  const texRoca = () => V.textura('islaroca', 1024, 512, (g, W, H) => { const rn = VE.real.ruido2('roca'), img = g.createImageData(W, H), d = img.data;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const n = rn.fbm(i * 0.012, j * 0.024, 6), n2 = rn.fbm(i * 0.05 + 9, j * 0.1, 4), grieta = ss(0.03, 0, Math.abs(rn.fbm(i * 0.008 + 3, j * 0.016, 4) - 0.5)), lq = ss(0.62, 0.72, rn.fbm(i * 0.02 + 40, j * 0.04, 4)), k = (j * W + i) * 4;
      let c = [mix(96, 150, n), mix(90, 140, n), mix(84, 128, n)]; c = mixc(c, [160, 158, 120], lq * 0.6); c = mixc(c, [40, 36, 32], grieta * 0.7); const v = 0.85 + 0.3 * n2; d[k] = c[0] * v; d[k + 1] = c[1] * v; d[k + 2] = c[2] * v; d[k + 3] = 255; }
    g.putImageData(img, 0, 0); });
  I.roca = function (o = {}) { const sem = o.semilla || 0;
    const malla = MA.parametrica(40, 24, (u, v) => { const th = u * TAU, ph = v * PI, x = Math.sin(ph) * Math.cos(th), y = Math.cos(ph), z = Math.sin(ph) * Math.sin(th), n = RN.fbm(x * 1.4 + sem * 3, z * 1.4 + y * 1.2, 5);
      const r = 0.7 + 0.6 * n + 0.08 * Math.abs(Math.sin(th * 5 + sem)); return [x * r, Math.max(-0.2, y * r * 0.72), z * r]; }, { clave: 'roca' + sem });
    return V.nodo({ malla, pos: o.pos, rot: o.rot || [0, sem, 0], esc: o.esc || 1, mat: { color: '#ffffff', mapa: texRoca(), esp: 0.15, dureza: 20, envolver: 0.1, borde: 0.2 } }); };
  const ROCAS = (() => { const r = VE.rng('rocas'), L = []; for (let k = 0; k < 16; k++) { const th = (k < 7 ? -0.3 + k * 0.08 : 2.6 + k * 0.1) + r() * 0.05, R = I.orilla(th) + (r() - 0.6) * 4, x = Math.cos(th) * R, z = Math.sin(th) * R; L.push({ semilla: k, pos: [x, I.alto(x, z) - 0.3, z], esc: [1 + r() * 2.5, 0.8 + r() * 1.8, 1 + r() * 2.5] }); } return L; })();
  const texMadera = (clave, base) => V.textura('islamadera|' + clave, 512, 512, (g, W, H, c) => { const rn = VE.real.ruido2('madera' + clave), img = g.createImageData(W, H), d = img.data, B = rgb(base);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const veta = Math.sin((j * 0.12 + rn.fbm(i * 0.01, j * 0.03, 4) * 14)) * 0.5 + 0.5, n = rn.fbm(i * 0.03, j * 0.3, 3), k = (j * W + i) * 4, v = 0.72 + 0.2 * veta + 0.16 * n;
      d[k] = B[0] * v; d[k + 1] = B[1] * v; d[k + 2] = B[2] * v; d[k + 3] = 255; } g.putImageData(img, 0, 0); c.repetirV = true; });
  I.detalles = function (o = {}) {
    const hijos = ROCAS.map(p => I.roca(p)), r = VE.rng('det');
    // troncos varados (madera blanqueada por el sol) con ramas rotas
    for (let k = 0; k < 5; k++) { const th = 1.05 + k * 0.33 + r() * 0.1, R = I.orilla(th) - 3.5 - r() * 2, x = Math.cos(th) * R, z = Math.sin(th) * R, a = r() * PI, L = 2.5 + r() * 3, dx = Math.cos(a) * L / 2, dz = Math.sin(a) * L / 2;
      const pts = []; for (let i = 0; i <= 8; i++) { const s = i / 8, px = x - dx + 2 * dx * s, pz = z - dz + 2 * dz * s; pts.push([px, I.alto(px, pz) + 0.12 + 0.05 * Math.sin(s * 5), pz]); }
      hijos.push(V.nodo({ malla: MA.tubo(pts, (s) => 0.2 - 0.06 * s, 12, { clave: 'varado' + k }), mat: { color: '#ffffff', mapa: texMadera('varado', '#c9bba2'), repetir: [1, 3], esp: 0.08, dureza: 10, envolver: 0.2 } }));
      const rp = pts[3], rama = [rp, [rp[0] + 0.3, rp[1] + 0.5, rp[2] + 0.2], [rp[0] + 0.45, rp[1] + 0.8, rp[2] + 0.1]]; hijos.push(V.nodo({ malla: MA.tubo(rama, (s) => 0.06 - 0.04 * s, 6, { clave: 'rama' + k }), mat: { color: '#bfb196', esp: 0.05 } })); }
    // algas secas en la linea de resaca y conchas
    const algas = []; for (let k = 0; k < 110; k++) { const th = (Math.floor(r() * 26) + r() * 0.15) / 26 * TAU, R = I.orilla(th) - 4.6 + (r() - 0.5) * 1.2, x = Math.cos(th) * R, z = Math.sin(th) * R, pts = [];
      for (let i = 0; i <= 6; i++) { const s = i / 6, ga = th + 1.6 + Math.sin(k * 7.3) * 1.2 + s * 0.8 * Math.sin(k * 3.1), px = x + Math.cos(ga) * s * 0.6 + Math.sin(s * 9 + k) * 0.08, pz = z + Math.sin(ga) * s * 0.6; pts.push([px, I.alto(px, pz) + 0.02, pz]); } algas.push({ malla: MA.tubo(pts, 0.022, 4, { clave: 'alga' + k }) }); }
    hijos.push(V.nodo({ malla: MA.fusionar(algas, 'islaalgas'), sinSombra: true, mat: { color: '#3a3020', esp: 0.3, dureza: 30, envolver: 0.3 } }));
    const concha = MA.torno([[0, 0.05], [0.025, 0.04], [0.04, 0.02], [0.045, 0], [0, 0]], 16, 'concha'), conchas = [];
    for (let k = 0; k < 90; k++) { const th = r() * TAU, R = I.orilla(th) - 1 - r() * 6, x = Math.cos(th) * R, z = Math.sin(th) * R, s = 0.6 + r() * 0.9;
      conchas.push({ malla: concha, m: V.m4.mul(V.m4.tras(x, I.alto(x, z) + 0.005, z), V.m4.mul(V.m4.rotY(r() * TAU), V.m4.esc(s, s * 0.6, s * 1.3))) }); }
    hijos.push(V.nodo({ malla: MA.fusionar(conchas, 'islaconchas'), sinSombra: true, mat: { color: '#f4e6d8', esp: 0.5, dureza: 40, envolver: 0.4 } }));
    return V.nodo({ hijos });
  };

  // ================================================================ NUBES (cumulos)
  /* Textura de bolla de nube sin costuras: el ruido se toma en el punto 3D de la esfera (no en u, v), asi los polos no se pellizcan. */
  const texNube = () => V.textura('islanube3d', 512, 512, (g, W, H) => { const rn = VE.real.ruido2('nube'), img = g.createImageData(W, H), d = img.data;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const th = i / W * TAU, ph = j / H * PI, x = Math.sin(ph) * Math.cos(th), y = Math.cos(ph), z = Math.sin(ph) * Math.sin(th);
      const n = (rn.fbm(x * 2.2 + z * 1.3 + 7, y * 2.2 - z * 0.9 + 3, 6) + rn.fbm(z * 2.6 - x * 0.7 + 2, y * 2.4 + x * 1.1 + 9, 5)) / 2, bolla = ss(0.32, 0.72, n), k = (j * W + i) * 4;
      const val = 222 + 33 * bolla; d[k] = val; d[k + 1] = val + 1; d[k + 2] = Math.min(255, val + 6); d[k + 3] = 255; } g.putImageData(img, 0, 0); });
  function cumuloMalla(sem) {
    return MA.cache('cumulo' + sem, () => { const r = VE.rng('cum' + sem), partes = [], n = 34 + Math.floor(r() * 16), ancho = 1;
      for (let k = 0; k < n; k++) { const base = k < n * 0.4, x = (r() - 0.5) * 2 * ancho * (base ? 1 : 0.7), z = (r() - 0.5) * 0.8 * ancho, alt = 1 - Math.pow(Math.abs(x) / ancho, 1.5),
        y = base ? r() * 0.06 : 0.1 + r() * 0.6 * alt, s = (base ? 0.2 + r() * 0.14 : 0.14 + r() * 0.2 * (0.5 + alt)) ;
        partes.push({ malla: MA.parametrica(32, 20, (u, v) => { const th = u * TAU, ph = v * PI, X = Math.sin(ph) * Math.cos(th), Y = Math.cos(ph), Z = Math.sin(ph) * Math.sin(th), nn = RN2.fbm(X * 2.4 + Z * 1.3 + k, Y * 2.4 - Z * 0.9 + k * 0.7, 4); const rr = 0.84 + 0.32 * nn; return [Math.sin(ph) * Math.cos(th) * rr, Math.max(-0.25, Math.cos(ph) * rr), Math.sin(ph) * Math.sin(th) * rr]; }, { clave: 'bola' + (k % 7) }),
          m: V.m4.mul(V.m4.tras(x, y, z), V.m4.esc(s, s * (base ? 0.7 : 0.92), s)) }); }
      return MA.fusionar(partes, null); });
  }
  const CUMULOS = (() => { const r = VE.rng('cumulos'), L = []; for (let k = 0; k < 40; k++) { const a = k < 10 ? -PI / 2 + (r() - 0.5) * 1.0 : (k < 20 ? PI / 2 + (r() - 0.5) * 1.2 : r() * TAU), d = 1900 + r() * 2300; L.push({ sem: k % 9, x: Math.cos(a) * d, z: Math.sin(a) * d, y: 230 + r() * 300, s: 170 + r() * 230, rot: r() * TAU }); } return L; })();
  I.cumulos = function (o = {}) { const t = o.t || 0, H = o.hora || HORAS.tarde, tex = texNube();
    return V.nodo({ hijos: CUMULOS.map((c, i) => V.nodo({ malla: cumuloMalla(c.sem), pos: [c.x + t * 4, c.y, c.z + t * 1.5], rot: [0, c.rot, 0], esc: [c.s, c.s * 0.75, c.s], sinSombra: true,
      mat: { color: H.nube, mapa: tex, emision: 0.55, envolver: 0.9, esp: 0, borde: 0.12, colorBorde: H.sol, sinNiebla: true, desvanecer: 0.7, alfa: 0.995 } })) }); };

  // ================================================================ GAVIOTAS
  I.gaviota = function (o = {}) { const t = o.t || 0, aleteo = o.aleteo == null ? 1 : o.aleteo, f = Math.sin(t * 7 + (o.fase || 0)) * 0.6 * aleteo + 0.1, hijos = [];
    const cuerpo = MA.esfera(14), blanco = { color: '#f4f4f2', esp: 0.2, envolver: 0.5 }, gris = { color: '#a8adb4', esp: 0.2, envolver: 0.5 };
    hijos.push(V.nodo({ malla: cuerpo, esc: [0.09, 0.08, 0.28], mat: blanco }), V.nodo({ malla: cuerpo, pos: [0, 0.04, 0.24], esc: [0.06, 0.06, 0.07], mat: blanco }), V.nodo({ malla: MA.cilindro(0.012, 0, 0.06, 6), pos: [0, 0.035, 0.32], rot: [PI / 2, 0, 0], mat: { color: '#e8b830' } }));
    for (const s of [1, -1]) { const ala = MA.caja(0.42, 0.012, 0.16, 0.005, 1), punta = MA.caja(0.34, 0.01, 0.11, 0.004, 1);
      const nodoP = V.nodo({ malla: punta, pos: [s * 0.36, 0, -0.02], rot: [0, 0, s * (f * 0.8 - 0.2)], mat: { color: '#3a3c40' } });
      hijos.push(V.nodo({ pos: [s * 0.05, 0.02, 0.02], rot: [0, 0, s * f], hijos: [V.nodo({ malla: ala, pos: [s * 0.2, 0, 0], mat: gris }), V.nodo({ pos: [s * 0.2, 0, 0], hijos: [nodoP] })] })); }
    return V.nodo({ pos: o.pos, rot: o.rot, esc: o.esc || 1, hijos }); };
  I.gaviotas = function (o = {}) { const t = o.t || 0, n = o.n || 5, c = o.centro || [0, 30, 0], hijos = [];
    for (let k = 0; k < n; k++) { const R = 30 + k * 11, w = 0.12 + k * 0.015, a = t * w + k * 1.7, x = c[0] + Math.cos(a) * R, z = c[2] + Math.sin(a) * R, y = c[1] + k * 3 + 2 * Math.sin(t * 0.5 + k);
      hijos.push(I.gaviota({ t: t + k, fase: k * 2, aleteo: (Math.sin(t * 0.6 + k * 2) > 0.2 ? 1 : 0.12), pos: [x, y, z], rot: [0, -a, 0.35], esc: o.esc || 2.2 })); }
    return V.nodo({ hijos, sinSombra: true }); };

  // ================================================================ BOTE
  /* Bote de 3,4 m (proa hacia +Z) con forro de tablas (tingladillo), pintura azul gastada por fuera, madera cruda por dentro,
     cuadernas, dos bancadas, regala, espejo de popa, roda, agua en el fondo, cuerda adujada y dos remos. Origen: centro en la flotacion. */
  const BOTE = { L: 3.4, B: 1.28, D: 0.5 };
  const bAncho = (s) => { const z = s * 2 - 1; return BOTE.B / 2 * (z > 0 ? Math.pow(1 - Math.pow(z, 2.0), 0.62) : Math.pow(1 - Math.pow(-z, 3), 0.5) * 0.88 + 0.12 * (1 - Math.pow(-z, 3))); };   // popa ancha (espejo), proa afilada
  const bBorda = (s) => 0.34 + 0.11 * Math.pow(Math.max(0, s * 2 - 1), 2) + 0.05 * Math.pow(Math.max(0, 1 - s * 2), 2);
  const bQuilla = (s) => -0.2 + 0.18 * Math.pow(Math.max(0, s * 2 - 1), 3) + 0.06 * Math.pow(Math.max(0, 1 - s * 2), 2);
  function cascoPunto(u, s, dentro) { const z = (s - 0.5) * BOTE.L, w = Math.max(0.004, bAncho(s)) - (dentro ? 0.03 : 0), yb = bBorda(s), yk = bQuilla(s) + (dentro ? 0.035 : 0), a = (u - 0.5) * PI, sa = Math.sin(a), ca = Math.cos(a);
    const x = w * Math.sign(sa) * Math.pow(Math.abs(sa), 0.7), y = yk + (yb - yk) * (1 - Math.pow(ca, 0.85)); return [x, y, z]; }
  const texCasco = (dentro) => V.textura('islacasco|' + (dentro ? 'in' : 'out'), 1024, 1024, (g, W, H, c) => { const rn = VE.real.ruido2('casco' + dentro), img = g.createImageData(W, H), d = img.data, r = VE.rng('clavos' + dentro);
    const pintura = rgb('#3f7f9e'), pintura2 = rgb('#e8e0cc'), madera = rgb('#9a7650'), maderaOsc = rgb('#5e4630'), alga = rgb('#4f6a3a');
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = i / W, v = j / H, tabla = (Math.abs(u - 0.5) * 2) * 7, ft = tabla - Math.floor(tabla), junta = ss(0.06, 0, Math.min(ft, 1 - ft));
      const veta = Math.sin(v * 180 + rn.fbm(u * 8 + Math.floor(tabla) * 3, v * 6, 4) * 9) * 0.5 + 0.5, n = rn.fbm(u * 30, v * 8, 4), k = (j * W + i) * 4;
      let col = mixc(madera, maderaOsc, 0.3 * veta + 0.25 * n);
      if (!dentro) { const desc = ss(0.62, 0.72, rn.fbm(u * 14 + 5, v * 5, 5)) ; const p = Math.abs(u - 0.5) > 0.86 ? pintura2 : pintura; col = mixc(mixc(p, [p[0] * 0.8, p[1] * 0.85, p[2] * 0.85], n), col, desc);   // pintura con desconchones; franja clara arriba
        col = mixc(col, alga, ss(0.22, 0.0, Math.abs(u - 0.5)) * 0.6 * (0.6 + 0.4 * n)); }                                                                                    // verdin bajo la flotacion
      else { col = mixc(col, [70, 58, 44], ss(0.25, 0.05, Math.abs(u - 0.5)) * 0.6); }                                                                                       // fondo mojado mas oscuro
      col = mixc(col, [35, 28, 22], junta * 0.75); const sombraT = 1 - 0.18 * ft;
      d[k] = col[0] * sombraT; d[k + 1] = col[1] * sombraT; d[k + 2] = col[2] * sombraT; d[k + 3] = 255; }
    g.putImageData(img, 0, 0); for (let k = 0; k < 600; k++) { const u = r(), v = (Math.floor(r() * 14) + 0.5) / 14; g.fillStyle = `rgba(${dentro ? '60,50,40' : '90,60,40'},0.8)`; g.beginPath(); g.arc(u * W, (v) * H * 0 + r() * H, 1.6, 0, TAU); g.fill(); } });
  I.bote = function (o = {}) {
    const t = o.t || 0, hijos = [], mad = texMadera('bote', '#a88660'), matMad = { color: '#ffffff', mapa: mad, esp: 0.12, dureza: 18, envolver: 0.25, borde: 0.3 };
    hijos.push(V.nodo({ nombre: 'casco', malla: MA.parametrica(40, 60, (u, v) => cascoPunto(u, v, false), { clave: 'cascoext', abierta: true }), mat: { color: '#ffffff', mapa: texCasco(false), esp: 0.22, dureza: 24, envolver: 0.2, borde: 0.3 } }));
    hijos.push(V.nodo({ nombre: 'cascoin', malla: MA.parametrica(40, 60, (u, v) => cascoPunto(u, v, true), { clave: 'cascoint', abierta: true }), mat: { color: '#ffffff', mapa: texCasco(true), esp: 0.1, dureza: 16, envolver: 0.25, borde: 0.2, dentro: true } }));
    // regala (borde superior) a cada lado y roda
    for (const sd of [0, 1]) { const pts = []; for (let i = 0; i <= 30; i++) { const s = 0.02 + i / 30 * 0.975, p = cascoPunto(sd, s, false), q = cascoPunto(sd, s, true); pts.push([(p[0] + q[0]) / 2, p[1] + 0.01, p[2]]); } hijos.push(V.nodo({ malla: MA.tubo(pts, 0.034, 8, { clave: 'regala' + sd }), mat: matMad })); }
    const roda = []; for (let i = 0; i <= 10; i++) { const q = i / 10, y = mix(bQuilla(0.97), bBorda(0.99) - 0.01, q); roda.push([0, y, BOTE.L / 2 - 0.06 + 0.05 * Math.sin(q * PI / 2)]); }
    hijos.push(V.nodo({ malla: MA.tubo(roda, 0.028, 8, { clave: 'roda' }), mat: matMad }));
    // espejo de popa
    const esp = []; for (let i = 0; i <= 16; i++) { const u = i / 16, p = cascoPunto(u, 0.0, false); esp.push([p[0], p[1]]); }
    hijos.push(V.nodo({ malla: MA.extrusion(esp, 0.04, 'espejo'), pos: [0, 0, -BOTE.L / 2 + 0.01], mat: { color: '#ffffff', mapa: texCasco(false), esp: 0.2, envolver: 0.2 } }));
    // cuadernas por dentro
    const cu = []; for (let k = 1; k < 8; k++) { const s = 0.12 + k / 8 * 0.62, pts = []; for (let i = 0; i <= 12; i++) pts.push(cascoPunto(0.11 + i / 12 * 0.78, s, true)); cu.push({ malla: MA.tubo(pts.map(p => [p[0] * 0.96, p[1] + 0.01, p[2]]), 0.014, 5, { clave: 'cuad' + k }) }); }
    hijos.push(V.nodo({ malla: MA.fusionar(cu, 'cuadernas'), mat: matMad }));
    // bancadas
    for (const [s, w] of [[0.52, 0.2], [0.2, 0.26]]) { const z = (s - 0.5) * BOTE.L, y = bBorda(s) - 0.12, a = bAncho(s) * 2 - 0.06; hijos.push(V.nodo({ nombre: 'bancada' + s, malla: MA.caja(a, 0.04, w, 0.01, 2), pos: [0, y, z], mat: matMad })); }
    // agua en el fondo
    if (o.agua !== false) { const ya = bQuilla(0.5) + 0.07; hijos.push(V.nodo({ malla: MA.parametrica(16, 30, (u, v) => { const s = 0.12 + v * 0.7, w = Math.max(0, bAncho(s) * 0.36 * Math.sin(PI * v)); return [(u - 0.5) * 2 * w, ya + 0.004 * Math.sin(t * 3 + v * 6), (s - 0.5) * BOTE.L]; }, { dinamica: 'aguabote' }), sinSombra: true, mat: { tipo: 'agua', color: '#5a7a6a', alfa: 0.55, reflejo: (o.hora || HORAS.tarde).reflejo, esp: 1, dureza: 200, olas: 0.3 } })); }
    // cuerda adujada en la proa y cabo al argollon
    const cuerda = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU * 4.5, r = 0.07 + 0.012 * (i / 90) * 4; cuerda.push([Math.cos(a) * r, bQuilla(0.86) + 0.08 + 0.022 * Math.floor(i / 20) + 0.01 * Math.sin(a * 3), 1.0 + Math.sin(a) * r]); }
    const pr = cascoPunto(0.5, 0.985, false); for (let i = 0; i <= 8; i++) { const s = i / 8; cuerda.push([0, mix(bQuilla(0.86) + 0.18, pr[1] + 0.12, s) + 0.08 * Math.sin(PI * s), mix(1.0, BOTE.L / 2 - 0.05, s)]); }
    hijos.push(V.nodo({ malla: MA.tubo(cuerda, 0.011, 6, { clave: 'cuerda' }), mat: { color: '#c8b48a', esp: 0.1, envolver: 0.4, borde: 0.4 } }));
    // remos: apoyados en los toletes; o.remo = fase (0..1) o null (recogidos)
    for (const s of [1, -1]) { const zt = (0.52 - 0.5) * BOTE.L - 0.25, yt = bBorda(0.45) + 0.03, xt = s * (bAncho(0.45) - 0.01), f = o.remo == null ? null : o.remo * TAU;
      const ang = f == null ? -0.15 : 0.55 * Math.sin(f), alz = f == null ? -0.35 : -0.18 + 0.12 * Math.cos(f);
      const dir = [s * Math.cos(alz) * Math.cos(ang), Math.sin(alz), Math.sin(ang) * Math.cos(alz)], pal = [xt + dir[0] * 1.55, yt + dir[1] * 1.55, zt + dir[2] * 1.55], man = [xt - dir[0] * 0.75, yt - dir[1] * 0.75, zt - dir[2] * 0.75];
      hijos.push(V.nodo({ nombre: 'remo' + s, malla: MA.tubo([man, pal], 0.022, 8, { dinamica: 'remo' + s }), mat: matMad }));
      const yaw = Math.atan2(dir[0], dir[2]); hijos.push(V.nodo({ malla: MA.caja(0.02, 0.15, 0.5, 0.008, 2), pos: [pal[0] + dir[0] * 0.2, pal[1] + dir[1] * 0.2, pal[2] + dir[2] * 0.2], rot: [-alz * Math.sign(dir[2] || 1) * 0, yaw, 0], m: null, mat: matMad, ...{} }));
      hijos.push(V.nodo({ malla: MA.toro(0.03, 0.008, 12, 6), pos: [xt, yt + 0.02, zt], rot: [PI / 2, 0, 0], mat: { color: '#7a6a50', esp: 0.5, dureza: 40 } }));
      I.botePuno = I.botePuno || {}; I.botePuno[s] = man; }
    return V.nodo({ nombre: 'bote', pos: o.pos, rot: o.rot, hijos });
  };

  // ================================================================ NAUFRAGO (persona vestida: camisa de lino rota, pantalon remangado, descalzo, barba de dias)
  const PIEL = ['#c99470', '#cd8a6a', '#c97a62', '#c46a58'];   // de sin sol a quemadura leve
  function texNaufrago(zona, q) {
    return V.textura('naufrago|' + zona + '|' + q, 1024, 1024, (g, W, H) => {
      const r = VE.rng('nf' + zona), rn = VE.real.ruido2('nf' + zona), img = g.createImageData(W, H), d = img.data, piel = rgb(PIEL[q]), pielS = rgb(PIEL[0]);
      const V0 = (y) => (0.86 - y) / 1.86;                    // y del cuerpo en reposo -> v
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = i / W, v = j / H, k = (j * W + i) * 4, n = rn.fbm(u * 40, v * 40, 3), n2 = rn.fbm(u * 6 + 3, v * 6, 4), tram = ((i + j) % 4 < 2 ? 1 : 0.96) * ((i * 3 + j) % 6 < 3 ? 1 : 0.97);
        let c;
        if (zona === 'camiseta') { c = mixc(rgb('#e6dcc2'), rgb('#bfae86'), ss(0.45, 0.85, n2) * 0.9); c = mixc(c, [150, 128, 92], ss(0.75, 1, u) * ss(V0(0.2), V0(0.38), v) * 0.25);                       // lino con manchas de sudor y sal
          const pliegue = Math.pow(Math.abs(Math.sin(u * 23 + rn.fbm(u * 3, v * 9, 3) * 9)), 6) * ss(V0(0.25), V0(0.08), v); c = mixc(c, [150, 140, 118], pliegue * 0.35);   // pliegues hacia la cintura
          c = mixc(c, [168, 150, 112], ss(0.6, 0.8, rn.fbm(u * 10 + 9, v * 10, 4)) * 0.35); c = c.map(x => x * tram * (0.93 + 0.1 * n)); }
        else if (zona === 'pantalon') { const rem = V0(-0.6); c = mixc(rgb('#9a8662'), rgb('#6f5f42'), ss(0.45, 0.8, n2) * 0.7); c = c.map(x => x * (((i + j * 2) % 5 < 3) ? 1 : 0.93));
          c = mixc(c, [88, 74, 52], Math.pow(Math.abs(Math.sin(v * 160 + u * 30)), 8) * ss(V0(-0.3), V0(-0.5), v) * 0.5);   // arrugas detras de la rodilla
          if (v > rem + 0.02) c = mixc(piel, pielS, ss(rem + 0.02, 1, v) * 0.4).map(x => x * (0.95 + 0.08 * n));                 // pierna al aire
          else if (v > rem - 0.012) { const b = (v - rem + 0.012) / 0.032; c = mixc(rgb('#b8a47e'), [96, 82, 58], Math.abs(Math.sin(b * PI * 2.5)) * 0.5); }   // vuelta del remangado
          c = mixc(c, [70, 60, 45], ss(rem - 0.06, rem - 0.012, v) * ss(0.4, 0.7, n2) * 0.45); }                                  // borde mojado y sucio
        else if (zona === 'piel') { c = mixc(pielS, piel, ss(V0(0.42), V0(0.62), v) * 0.6 + 0.4).map(x => x * (0.96 + 0.07 * n));          // la quemadura va en cara, cuello y antebrazos
          const cara = ss(0.08, 0.0, Math.abs(u - 0.5)) * ss(V0(0.6), V0(0.645), v) * ss(V0(0.57), V0(0.6), v) * 0; c = mixc(c, [255, 120, 100], cara);
          const barba = ss(0.17, 0.08, Math.abs(u - 0.5)) * ss(V0(0.66), V0(0.645), v) * ss(V0(0.54), V0(0.57), v) * (1 - ss(0.03, 0.06, Math.abs(u - 0.5)) * ss(V0(0.635), V0(0.625), v) * 0);
          if (barba > 0 && RN2(i * 2.1, j * 2.1) > 0.45) c = mixc(c, [70, 52, 40], barba * 0.65);
          c = mixc(c, [205, 120, 95], ss(0.35, 0.2, Math.abs(u - 0.5)) * ss(V0(0.75), V0(0.62), v) * ss(V0(0.55), V0(0.6), v) * q * 0.12); }
        else { c = mixc(pielS, piel, 0.5).map(x => x * (0.94 + 0.08 * n)); }
        d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255; }
      g.putImageData(img, 0, 0);
      if (zona === 'camiseta') {
        const P = (u, y) => [u * W, V0(y) * H];
        const roto = (u0, y0, w, h, sem) => { const rr = VE.rng(sem), pts = []; for (let a = 0; a < TAU; a += 0.25) { const k = 0.6 + rr() * 0.6; pts.push([u0 * W + Math.cos(a) * w * W * k, V0(y0) * H + Math.sin(a) * h * H * k]); }
          g.fillStyle = 'rgb(70,52,40)'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fill(); g.save(); g.translate(u0 * W, V0(y0) * H); g.scale(0.82, 0.78); g.translate(-u0 * W, -V0(y0) * H); g.fillStyle = `rgb(${piel})`; g.fill(); g.restore(); g.strokeStyle = 'rgba(245,238,220,0.95)'; g.lineWidth = 3; g.stroke();
          for (let k = 0; k < 26; k++) { const p = pts[Math.floor(rr() * pts.length)]; g.strokeStyle = 'rgba(240,232,210,0.85)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(...p); g.lineTo(p[0] + (rr() - 0.5) * 14, p[1] + (rr() - 0.5) * 14); g.stroke(); } };
        // bajo deshilachado y rasgado en dientes
        g.fillStyle = `rgb(${piel})`; g.beginPath(); g.moveTo(0, H); for (let i = 0; i <= 60; i++) { const u = i / 60, y = 0.06 + 0.05 * Math.abs(Math.sin(u * 17)) + 0.035 * Math.sin(u * 41 + 1) + (Math.abs(u - 0.2) < 0.05 ? 0.07 : 0); g.lineTo(u * W, V0(y) * H); } g.lineTo(W, H); g.fill();
        roto(0.97, 0.3, 0.05, 0.026, 'r1'); roto(0.6, 0.16, 0.022, 0.02, 'r4'); roto(0.25, 0.08, 0.02, 0.025, 'r5');
        // cuello abierto en pico y tapeta con botones (delante, u = 0)
        g.fillStyle = `rgb(${piel})`; g.beginPath(); g.moveTo(0, V0(0.46) * H); g.lineTo(0.05 * W, V0(0.46) * H); g.lineTo(0, V0(0.32) * H); g.fill();
        g.strokeStyle = 'rgba(140,126,96,0.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(3, V0(0.32) * H); g.lineTo(3, V0(0.09) * H); g.stroke();
        for (const y of [0.28, 0.2, 0.12]) { g.fillStyle = '#d8d0bc'; g.beginPath(); g.arc(8, V0(y) * H, 5, 0, TAU); g.fill(); }
        g.strokeStyle = 'rgba(120,104,76,0.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(W - 2, V0(0.44) * H); g.lineTo(W - 2, V0(0.06) * H); g.stroke();   // costura central de la espalda
        // manga rota a la altura del codo (deshilachada)
        for (const uc of [0.5]) for (let k = 0; k < 60; k++) { const u = uc + (r() - 0.5) * 0.3, y = 0.16 + r() * 0.05; g.strokeStyle = 'rgba(236,228,206,0.9)'; g.lineWidth = 1.4; const [px, py] = P(u, y); g.beginPath(); g.moveTo(px, py); g.lineTo(px + (r() - 0.5) * 4, py + 6 + r() * 12); g.stroke(); }
      }
    });
  }
  /* Pelo en mechones: tubos que salen del cuero cabelludo (malla fija en reposo, se coloca con la matriz de la cabeza). */
  function mechones(HS, HC) {
    return MA.cache('mechones', () => { const r = VE.rng('pelo'), L = [], c = [-0.006, 0.71, 0], R = [0.124, 0.132, 0.115], esc = (p) => [HC[0] + (p[0] - HC[0]) * HS, HC[1] + (p[1] - HC[1]) * HS, p[2] * HS];
      for (let k = 0; k < 900; k++) { const th = r() * TAU, ph = Math.acos(1 - r() * 1.2), n = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)];
        if (n[0] > 0.5 && n[1] < 0.6) continue;                                                              // la cara queda libre
        const p0 = [c[0] + n[0] * R[0] * 0.96, c[1] + n[1] * R[1] * 0.96, c[2] + n[2] * R[2] * 0.96], lg = 0.05 + r() * 0.06;
        // direccion de peinado: hacia atras y abajo, pegada al craneo (tangente), con un poco de despeinado
        let dv = [-0.55 - 0.3 * n[1], -0.5, n[2] * 0.4 + (r() - 0.5) * 0.5]; const dn = dv[0] * n[0] + dv[1] * n[1] + dv[2] * n[2]; dv = [dv[0] - n[0] * dn, dv[1] - n[1] * dn, dv[2] - n[2] * dn]; const ld = Math.hypot(...dv) || 1; dv = dv.map(x => x / ld);
        const pts = [], alz = 0.08 + r() * 0.12;
        for (let i = 0; i <= 6; i++) { const s = i / 6, sobre = alz * Math.sin(PI * s * 0.8) * lg + 0.002, cu = 0.35 * s * s * lg;
          pts.push(esc([p0[0] + dv[0] * lg * s + n[0] * (sobre - cu), p0[1] + dv[1] * lg * s + n[1] * (sobre - cu) - 0.006 * s, p0[2] + dv[2] * lg * s + n[2] * (sobre - cu)])); }
        L.push({ malla: MA.tubo(pts, (s) => 0.0065 * (1 - s * 0.8), 4, { clave: 'mech' + k }) }); }
      return MA.fusionar(L, null); });
  }
  const texPelo = () => V.textura('islapelo', 512, 512, (g, W, H) => { const r = VE.rng('pelotex'); g.fillStyle = '#3a2a1e'; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 2500; k++) { const x = r() * W, y = r() * H; g.strokeStyle = ['#2a1d14', '#4d3826', '#5e4630', '#24180f', '#7a5c40'][k % 5]; g.globalAlpha = 0.6; g.lineWidth = 1 + r() * 1.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 20, y + 20, x + (r() - 0.5) * 30, y + 40 + r() * 30); g.stroke(); } g.globalAlpha = 1; });
  /* Persona naufrago: o igual que V.modelos.persona + quemadura 0..1 (piel que enrojece con las horas). */
  I.naufrago = function (o = {}) { const q = Math.round(cl(o.quemadura || 0) * 3);
    return V.modelos.persona(Object.assign({ id: 'naufrago' }, o, { colores: Object.assign({ pelo: '#3a2a1e', zapatos: PIEL[Math.max(0, q - 1)], cejas: '#2e2018', colorete: '#e8806a', boca: '#8a3a32' }, o.colores || {}),
      mapas: { camiseta: texNaufrago('camiseta', q), pantalon: texNaufrago('pantalon', q), piel: texNaufrago('piel', q), pelo: texPelo() },
      cabeza: o.sinMechones ? null : (Mc, G) => V.nodo({ malla: mechones(G.HS, G.HC), m: Mc, mat: { color: '#45302a', mapa: texPelo(), esp: 0.3, dureza: 36, envolver: 0.4, borde: 0.35 }, sinSombra: false }) })); };

  // ================================================================ RAYOS X: rinones, ureteres, vejiga, columna y costillas (dentro de V.modelos.persona en reposo)
  const texRinon = () => V.textura('rinon', 256, 256, (g, W, H) => { const rn = VE.real.ruido2('rinon'), img = g.createImageData(W, H), d = img.data;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const n = rn.fbm(i * 0.04, j * 0.04, 5), lob = Math.pow(Math.abs(Math.sin(i / W * PI * 7 + n * 3)), 3), k = (j * W + i) * 4; d[k] = 170 + 60 * n - 40 * lob; d[k + 1] = 52 + 30 * n - 20 * lob; d[k + 2] = 48 + 20 * n; d[k + 3] = 255; } g.putImageData(img, 0, 0); });
  /* Organos del aparato urinario y esqueleto del tronco. o: { brillo (0..1: pulso de trabajo), alfa } */
  I.rinones = function (o = {}) { const hijos = [], br = o.brillo || 0, mat = { color: '#ffffff', mapa: texRinon(), emision: 0.25 + 0.6 * br, esp: 0.6, dureza: 40, envolver: 0.5, borde: 0.8, colorBorde: '#ff9a7a' };
    const rinon = MA.parametrica(40, 26, (u, v) => { const th = u * TAU, ph = v * PI, x = Math.sin(ph) * Math.cos(th), y = Math.cos(ph), z = Math.sin(ph) * Math.sin(th), hilio = Math.exp(-Math.pow(Math.atan2(z, x) / 0.6, 2)) * Math.exp(-y * y * 4) * 0.45; return [x * (1 - hilio), y, z * 0.62]; }, { clave: 'rinon' });
    for (const s of [1, -1]) { const c = [-0.045, 0.13 + (s > 0 ? -0.012 : 0), s * 0.07];
      hijos.push(V.nodo({ nombre: 'rinon' + (s > 0 ? 'D' : 'I'), malla: rinon, pos: c, rot: [0, s > 0 ? PI : 0, s * 0.18], esc: [0.032, 0.055, 0.05], mat }));
      const ur = []; for (let i = 0; i <= 14; i++) { const k = i / 14; ur.push([-0.04 + 0.085 * k * k, c[1] - 0.02 - k * 0.195, s * (0.045 - 0.03 * k + 0.012 * Math.sin(k * PI))]); } hijos.push(V.nodo({ malla: MA.tubo(ur, 0.003, 6, { clave: 'uret' + s }), mat: Object.assign({}, mat, { mapa: null, color: '#e8a080' }) })); }
    hijos.push(V.nodo({ nombre: 'vejiga', malla: MA.esfera(24), pos: [0.05, -0.085, 0], esc: [0.038, 0.032, 0.045], mat: Object.assign({}, mat, { mapa: null, color: '#f2b090', alfa: 0.92 }) }));
    const hueso = { tipo: 'rayosx', color: '#5f9ad8', emision: 0.03, fresnel: 1.4 };
    for (let k = 0; k < 19; k++) { const y = -0.06 + k * 0.026, w = k < 7 ? 1.25 : 1; hijos.push(V.nodo({ malla: MA.caja(0.024 * w, 0.016, 0.03 * w, 0.006, 2), pos: [-0.085 + 0.012 * Math.sin(k * 0.25), y, 0], esc: 0.85, mat: hueso })); }
    for (let k = 0; k < 10; k++) for (const sd of [1, -1]) { const y0 = 0.41 - k * 0.026, rz = 0.085 + 0.045 * Math.sin(Math.min(1, (k + 2) / 8) * PI / 2), rx = 0.08 + 0.012 * Math.min(1, k / 5), pts = [], fin = k < 7 ? 0.92 : 0.7 - (k - 7) * 0.1;
      for (let i = 0; i <= 18; i++) { const a = i / 18 * PI * fin; pts.push([0.0 - Math.cos(a) * rx - 0.012, y0 - 0.07 * Math.pow(a / PI, 1.4) - 0.01 * k * (a / PI), sd * (0.02 + Math.sin(a) * rz)]); }
      hijos.push(V.nodo({ malla: MA.tubo(pts, (q) => 0.0045 * (1 - 0.3 * q), 5, { clave: 'cost' + k + sd }), mat: hueso })); }
    hijos.push(V.nodo({ malla: MA.caja(0.008, 0.13, 0.022, 0.004, 2), pos: [0.072, 0.32, 0], rot: [0, 0, -0.12], mat: hueso }));   // esternon
    return V.nodo({ nombre: 'urinario', hijos }); };

  // ================================================================ REFUGIO DE PALMAS (cobertizo a un agua; progreso 0..1 = construccion en time-lapse)
  /* Dos horcones, cumbrera, varas inclinadas hasta el suelo y capas de hojas de palma superpuestas (de abajo a arriba).
     Mira hacia +Z (la abertura). Mide ~2,6 m de ancho y 1,7 m de alto. */
  I.refugio = function (o = {}) {
    const pr = o.progreso == null ? 1 : o.progreso, t = o.t || 0, hijos = [], mad = texMadera('refugio', '#8a6a48'), mat = { color: '#ffffff', mapa: mad, esp: 0.08, envolver: 0.25 };
    const fase = (a, b) => E01((pr - a) / (b - a)), E01 = (v) => { v = cl(v); return v * v * (3 - 2 * v); };
    const A = 2.6, Hh = 1.75, F = 2.2;                    // ancho, alto de la cumbrera, fondo (hasta el suelo de atras)
    for (const sx of [-1, 1]) { const k = fase(0.0, 0.15); if (k <= 0) continue; const pts = [[sx * A / 2, -0.2, 0.25], [sx * A / 2 + sx * 0.02, -0.2 + (Hh + 0.35) * k, 0.25]];
      hijos.push(V.nodo({ malla: MA.tubo(pts, 0.055, 8, { dinamica: 'horcon' + sx + (o.id || '') }), mat })); }
    const kc = fase(0.12, 0.25); if (kc > 0) hijos.push(V.nodo({ malla: MA.tubo([[-A / 2 - 0.2, Hh + 0.3 + (1 - kc) * 1.2, 0.25], [A / 2 + 0.2, Hh + 0.3 + (1 - kc) * 1.2, 0.25]], 0.05, 8, { dinamica: 'cumbrera' + (o.id || '') }), mat }));
    const nv = 7; for (let i = 0; i < nv; i++) { const k = fase(0.22 + i * 0.03, 0.3 + i * 0.03); if (k <= 0) continue; const x = -A / 2 + A * i / (nv - 1);
      const p0 = [x, Hh + 0.3, 0.25], p1 = [x, 0, -F], q = [p0[0], p0[1] + (p1[1] - p0[1]) * k, p0[2] + (p1[2] - p0[2]) * k];
      hijos.push(V.nodo({ malla: MA.tubo([p0, q], 0.03, 6, { dinamica: 'vara' + i + (o.id || '') }), mat })); }
    // tejado: filas de hojas que caen desde arriba y se posan sobre las varas
    const filas = 5, porFila = 6, ang = Math.atan2(Hh + 0.3, F + 0.25), L = Math.hypot(Hh + 0.3, F + 0.25);
    for (let f = 0; f < filas; f++) for (let j = 0; j < porFila; j++) { const id = f * porFila + j, a0 = 0.4 + id / (filas * porFila) * 0.55, k = fase(a0, a0 + 0.06); if (k <= 0) continue;
      const s = 1 - (f + 0.5) / filas, z = 0.25 - (F + 0.25) * (1 - s), y = (Hh + 0.3) * s, x = -A / 2 + (j + 0.5) / porFila * A + (f % 2 ? 0.2 : 0), cae = (1 - k) * 1.5;
      hijos.push(V.nodo({ malla: hojaTejado(), pos: [x, y + 0.06 + cae, z + 0.1], rot: [ang - 0.08 + (1 - k) * 0.6, 0.15 * Math.sin(id * 3.3), 0.1 * Math.sin(id * 1.7)], esc: [1, 1, 1], mat: { color: f < 2 ? '#e8e0b8' : '#ffffff', mapa: texHoja(f < 1), corte: 0.45, dobleCara: true, esp: 0.15, envolver: 0.45 } })); }
    // lecho de hojas dentro
    if (pr > 0.95) hijos.push(V.nodo({ malla: hojaTejado(), pos: [0, 0.02, -0.6], rot: [-PI / 2 + 0.02, PI / 2, 0], esc: [1.6, 1, 1.4], mat: { color: '#d8c890', mapa: texHoja(true), corte: 0.4, dobleCara: true } }));
    return V.nodo({ nombre: 'refugio', pos: o.pos, rot: o.rot, esc: o.esc, hijos });
  };
  const hojaTejado = () => MA.parametrica(4, 10, (u, v) => { const w = u * 2 - 1, ancho = 0.42 * Math.pow(Math.sin(PI * Math.min(1, v * 1.04 + 0.02)), 0.6); return [w * ancho, -v * 1.25 * Math.cos(0.15 * v) + 0.0, -Math.abs(w) * ancho * 0.25 - 0.08 * v * v]; }, { clave: 'hojatejado', abierta: true });

  // ================================================================ FOGATA (piedras, lenos, llamas aditivas que titilan y humo)
  I.fogata = function (o = {}) {
    const t = o.t || 0, k = o.tam || 1, int = o.intensidad == null ? 1 : o.intensidad, hijos = [], r = VE.rng('fogata');
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; hijos.push(I.roca({ semilla: 40 + i, pos: [Math.cos(a) * 0.42 * k, 0.03, Math.sin(a) * 0.42 * k], esc: [0.13 * k, 0.1 * k, 0.12 * k] })); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.3; hijos.push(V.nodo({ malla: MA.tubo([[Math.cos(a) * 0.38 * k, 0.04, Math.sin(a) * 0.38 * k], [Math.cos(a) * 0.02 * k, 0.24 * k, Math.sin(a) * 0.02 * k]], 0.045 * k, 7, { clave: 'leno' + i }), mat: { color: '#5a3e28', esp: 0.05, emision: 0.12 * int, envolver: 0.2 } })); }
    hijos.push(V.nodo({ malla: MA.esfera(16), pos: [0, 0.05, 0], esc: [0.22 * k, 0.05, 0.22 * k], mat: { color: '#ff5a1a', emision: 1.2 * int, esp: 0, envolver: 1, borde: 0 }, sinSombra: true }));   // brasas
    if (int > 0.02) for (let i = 0; i < 7; i++) { const ph = i * 1.9, fl = 0.75 + 0.25 * Math.sin(t * (9 + i) + ph) + 0.12 * Math.sin(t * 23 + i), h = (0.45 + 0.35 * ((i * 37) % 7) / 7) * fl * k * int;
      hijos.push(V.nodo({ malla: MA.torno([[0, 1], [0.12, 0.65], [0.3, 0.25], [0.26, 0.06], [0, 0]], 16, 'llama'), pos: [Math.cos(ph) * 0.07 * k, 0.04, Math.sin(ph) * 0.07 * k], rot: [0.12 * Math.sin(t * 5 + i), ph, 0.12 * Math.sin(t * 4 + i * 2)], esc: [0.32 * k * fl, h, 0.32 * k * fl],
        mat: { tipo: 'rayosx', color: i < 3 ? '#ffd27a' : '#ff6a20', emision: 0.9, fresnel: 0.8, borde: 0.4, atraviesa: false }, sinSombra: true })); }
    return V.nodo({ nombre: 'fogata', pos: o.pos, hijos });
  };
  /* Humo: bocanadas que suben, se ensanchan y se desvanecen; viento hacia v (x, z). Hilo fino si 'hilo'. */
  I.humo = function (o = {}) { const t = o.t || 0, P = o.pos || [0, 0, 0], v = o.viento || [0.4, 0.1], n = o.n || 26, hijos = [], hilo = o.hilo ? 0.35 : 1;
    for (let i = 0; i < n; i++) { const f = ((t * 0.18 + i / n) % 1), y = f * 6 * (o.alto || 1), r = (0.12 + f * 0.9) * hilo, a = (1 - f) * ss(0, 0.08, f) * 0.5 * (o.alfa == null ? 1 : o.alfa);
      hijos.push(V.nodo({ malla: MA.esfera(14), pos: [P[0] + v[0] * y * y * 0.25 + 0.2 * Math.sin(i * 2.1 + t * 0.6) * f, P[1] + 0.3 + y, P[2] + v[1] * y * y * 0.25 + 0.2 * Math.cos(i * 1.3 + t * 0.5) * f], esc: [r, r * 0.8, r], sinSombra: true,
        mat: { color: o.color || '#c8c4c0', alfa: a, emision: 0.25, envolver: 1, esp: 0, borde: 0, desvanecer: 0.9 } })); }
    return V.nodo({ hijos }); };

  // ================================================================ LANZA DE CANA (punta afilada y endurecida al fuego)
  I.lanza = function (o = {}) { const L = o.largo || 2.3, pts = [[0, 0, -L * 0.35], [0, 0, L * 0.65]], hijos = [];
    hijos.push(V.nodo({ malla: MA.tubo(pts, 0.017, 8, { clave: 'lanzacana' }), mat: { color: '#c9b47a', esp: 0.35, dureza: 30, envolver: 0.3 } }));
    for (let i = 1; i < 6; i++) hijos.push(V.nodo({ malla: MA.toro(0.018, 0.004, 12, 5), pos: [0, 0, -L * 0.35 + i * L / 6], rot: [PI / 2, 0, 0], mat: { color: '#9a8450' } }));   // nudos de la cana
    hijos.push(V.nodo({ malla: MA.cilindro(0.017, 0, 0.22, 10), pos: [0, 0, L * 0.65 + 0.11], rot: [PI / 2, 0, 0], mat: { color: '#3a2a1c', esp: 0.3 } }));
    return V.nodo({ nombre: 'lanza', pos: o.pos, m: o.m, rot: o.rot, hijos }); };
  /* Matriz que coloca un objeto a lo largo de 'dir' (eje +Z local) con origen en 'p'. */
  I.alinear = function (p, dir, arriba = [0, 1, 0]) { const z = nrm(dir), x = nrm([arriba[1] * z[2] - arriba[2] * z[1], arriba[2] * z[0] - arriba[0] * z[2], arriba[0] * z[1] - arriba[1] * z[0]]), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    return new Float32Array([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, p[0], p[1], p[2], 1]); };

  // ================================================================ MOSQUITO (Aedes: negro con escamas blancas) y PIEL DE BRAZO en macro
  const texMosq = () => V.textura('mosquito', 512, 256, (g, W, H) => { const rn = VE.real.ruido2('mosq'); g.fillStyle = '#1a1716'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) { const x = i / 9 * W; g.fillStyle = 'rgba(235,235,230,0.9)'; g.fillRect(x, 0, W * 0.018, H); }      // bandas blancas de los segmentos
    g.fillStyle = 'rgba(240,240,235,0.85)'; for (let k = 0; k < 400; k++) { g.fillRect(rn(k, 3) * W, rn(k, 9) * H, 2, 1); } });
  const texAla = () => V.textura('alamosq', 256, 128, (g, W, H) => { g.clearRect(0, 0, W, H); const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, 'rgba(200,220,255,0.55)'); gr.addColorStop(0.5, 'rgba(255,210,240,0.45)'); gr.addColorStop(1, 'rgba(210,255,230,0.5)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(W / 2, H / 2, W / 2 - 2, H / 2 - 8, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(60,50,40,0.8)'; g.lineWidth = 2; g.stroke();
    for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(4, H / 2); g.quadraticCurveTo(W * 0.5, H * (0.15 + k * 0.14), W - 6, H * (0.3 + k * 0.08)); g.stroke(); } });
  /* Mosquito de ~1 unidad de largo (escalar con esc). Mira a +Z; posado: patas abiertas apoyadas en y = 0; o.picar 0..1 baja la cabeza y clava la trompa. */
  I.mosquito = function (o = {}) { const t = o.t || 0, pic = o.picar || 0, vuelo = o.vuelo || 0, hijos = [], mt = { color: '#ffffff', mapa: texMosq(), esp: 0.6, dureza: 60, envolver: 0.3, borde: 0.5 }, negro = { color: '#1c1918', esp: 0.5, dureza: 50, envolver: 0.3, borde: 0.5 };
    const y0 = 0.42 - 0.08 * pic, cab = -0.35 * pic;
    hijos.push(V.nodo({ malla: MA.esfera(24), pos: [0, y0, 0.05], esc: [0.1, 0.11, 0.15], mat: mt }));                                  // torax
    const abd = []; for (let i = 0; i <= 10; i++) { const s = i / 10; abd.push([0, y0 + 0.02 + 0.1 * s + 0.03 * Math.sin(s * PI) - 0.02 * Math.sin(t * 2), -0.08 - 0.8 * s]); }
    hijos.push(V.nodo({ malla: MA.tubo(abd, (s) => 0.055 * Math.sin(Math.min(1, s * 1.15 + 0.15) * PI) + 0.012 + 0.03 * pic * Math.sin(PI * s), 16, { dinamica: 'abd' + (o.id || '') }), mat: Object.assign({}, mt, { repetir: [1, 1] }) }));
    const C = [0, y0 + 0.02, 0.2]; hijos.push(V.nodo({ pos: C, rot: [cab, 0, 0], hijos: [
      V.nodo({ malla: MA.esfera(20), esc: [0.065, 0.065, 0.065], mat: negro }),
      ...[1, -1].map(sx => V.nodo({ malla: MA.esfera(16), pos: [sx * 0.04, 0.012, 0.02], esc: [0.038, 0.05, 0.045], mat: { color: '#2a1e1a', esp: 1, dureza: 120, envolver: 0.2 } })),   // ojos compuestos
      V.nodo({ malla: MA.tubo([[0, -0.02, 0.06], [0, -0.1, 0.35], [0, -0.22 - 0.1 * pic, 0.55]], 0.009, 6, { clave: 'trompa' }), mat: negro }),
      ...[1, -1].map(sx => V.nodo({ malla: MA.tubo([[sx * 0.03, 0.04, 0.07], [sx * 0.12, 0.12, 0.3], [sx * 0.18, 0.18, 0.42]], 0.006, 5, { clave: 'antena' + sx }), mat: negro })) ] }));
    // patas: tres pares, largas, con anillos blancos (textura de segmentos)
    for (const sx of [1, -1]) for (let i = 0; i < 3; i++) { const z0 = 0.12 - i * 0.1, dz = [0.45, 0.05, -0.55][i], al = 0.18 + 0.12 * (i === 2 ? 1 : 0), sw = vuelo * 0.2 * Math.sin(t * 3 + i);
      const pts = [[sx * 0.06, y0 - 0.05, z0], [sx * (0.34 + sw), y0 + al * 0.8, z0 + dz * 0.5], [sx * 0.7, 0.0 + vuelo * 0.3, z0 + dz * 1.3]];
      hijos.push(V.nodo({ malla: MA.tubo(pts, (s) => 0.008 * (1 - 0.5 * s), 6, { dinamica: 'pata' + sx + i + (o.id || '') }), mat: Object.assign({}, mt, { repetir: [1, 3] }) })); }
    for (const sx of [1, -1]) { const bat = vuelo ? Math.sin(t * 90) * 0.9 : 0.05;
      hijos.push(V.nodo({ pos: [sx * 0.08, y0 + 0.12, 0.02], rot: [0.1, sx * 0.15, sx * (0.12 + bat)], hijos: [V.nodo({ malla: MA.plano(1, 1, 1), pos: [sx * 0.18, 0.02, -0.42], rot: [0, sx * 0.18, 0], esc: [0.2, 1, 0.85], sinSombra: true,
        mat: { color: '#ffffff', mapa: texAla(), alfa: 0.75, dobleCara: true, esp: 1, dureza: 120, envolver: 0.4, borde: 1, colorBorde: '#c8b0ff' } })] })); }
    return V.nodo({ nombre: 'mosquito', pos: o.pos, rot: o.rot, esc: o.esc, hijos }); };
  /* Enjambre: mosquitos diminutos alrededor de un centro (vuelo errante determinista). */
  I.enjambre = function (o = {}) { const t = o.t || 0, c = o.centro || [0, 1.5, 0], n = o.n || 60, R = o.radio || 1.2, hijos = [], cu = MA.esfera(8), ala = MA.plano(1, 1, 1);
    for (let i = 0; i < n; i++) { const a = i * 2.39996, f = 0.6 + (i % 7) * 0.13, x = c[0] + R * (Math.sin(t * f + a) * 0.8 + 0.3 * Math.sin(t * 2.7 * f + i)), y = c[1] + R * 0.5 * Math.sin(t * 1.3 * f + a * 2) + 0.15 * Math.sin(t * 5 + i), z = c[2] + R * Math.cos(t * f * 0.9 + a);
      const e = o.esc || 0.006; hijos.push(V.nodo({ pos: [x, y, z], rot: [0, t * f + a, 0], hijos: [V.nodo({ malla: cu, esc: [e, e, e * 3.2], mat: { color: '#141210', esp: 0.2 } }),
        V.nodo({ malla: ala, pos: [0, e * 0.8, 0], esc: [e * 5, 1, e * 2.2], sinSombra: true, mat: { color: '#d8dcf0', alfa: 0.35, dobleCara: true, esp: 0.8 } })] })); }
    return V.nodo({ hijos, sinSombra: true }); };
  const texBrazo = (q) => V.textura('brazo|' + q, 2048, 1024, (g, W, H) => { const rn = VE.real.ruido2('brazo'), img = g.createImageData(W, H), d = img.data, P = rgb(PIEL[Math.min(3, q + 1)]);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const n = rn.fbm(i * 0.01, j * 0.01, 5), poro = rn(i * 0.9, j * 0.9) > 0.86 ? 0.9 : 1, pliegue = 1 - 0.06 * Math.pow(Math.abs(Math.sin(i * 0.02 + n * 6)), 12), k = (j * W + i) * 4, v = (0.9 + 0.14 * n) * poro * pliegue;
      d[k] = P[0] * v + 12 * n; d[k + 1] = P[1] * v; d[k + 2] = P[2] * v; d[k + 3] = 255; } g.putImageData(img, 0, 0);
    const r = VE.rng('vello'); g.strokeStyle = 'rgba(70,48,34,0.55)'; g.lineWidth = 1.4; for (let k = 0; k < 2600; k++) { const x = r() * W, y = r() * H, L = 10 + r() * 22; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + L * 0.6, y + 2, x + L, y + (r() - 0.5) * 6); g.stroke(); }
    g.fillStyle = 'rgba(190,60,50,0.35)'; for (let k = 0; k < 3; k++) { const x = W * (0.3 + r() * 0.4), y = H * (0.3 + r() * 0.4); const gr = g.createRadialGradient(x, y, 0, x, y, 40); gr.addColorStop(0, 'rgba(200,70,60,0.45)'); gr.addColorStop(1, 'rgba(200,70,60,0)'); g.fillStyle = gr; g.fillRect(x - 40, y - 40, 80, 80); } });   // picaduras
  /* Antebrazo en macro: cilindro grueso con piel (poros, vello, picaduras). Eje X, radio 1 (escalar). */
  I.brazoMacro = function (o = {}) { return V.nodo({ malla: MA.parametrica(80, 40, (u, v) => { const a = (v - 0.5) * PI * 1.1, r = 1 + 0.04 * Math.sin(u * 9); return [(u - 0.5) * 8, Math.cos(a) * r - 1, Math.sin(a) * r]; }, { clave: 'brazomacro' }),
    pos: o.pos, rot: o.rot, esc: o.esc, mat: { color: '#ffffff', mapa: texBrazo(o.quemadura || 2), repetir: [2, 1], esp: 0.25, dureza: 30, envolver: 0.5, borde: 0.4, colorBorde: '#ffb090' } }); };

  I.BOTE = BOTE; I.boteBorda = bBorda; I.boteAncho = bAncho; I.boteQuilla = bQuilla;
})(window.VE = window.VE || {});
