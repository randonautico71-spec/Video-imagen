/* BUCEO (VE.vol): el mar por dentro, para escenas submarinas. Metros; superficie en y = 0 y la profundidad es −y.
     const B = V.buceo;
     B.agua(esc, cam, t, o)        fondo 2D antes de V.render: degradado por profundidad de la cámara y por dónde mira (arriba claro, abajo azul noche)
     B.nieblaSuperficie(prof)      niebla para la pasada de la superficie: nítida sobre la cámara, fundida con el agua hacia el horizonte
     B.niebla(prof)                niebla para V.render (el color del agua a esa profundidad; apaga el color con la distancia)
     B.ambiente(prof)              luz para V.render: sol filtrado desde arriba, relleno azul y contraluz turquesa
     B.superficie({ t, cam })      el espejo visto desde abajo: ventana de Snell (círculo brillante sobre la cámara, radio = prof · tan 48,6°),
                                   reflejo plateado alrededor y olas lentas que deforman la luz (lienzo animado)
     B.fondo({ t })                fondo marino: arena con ondas, rocas, algas que se mecen y cáusticas animadas
     B.cabo({ x, z, placa, giroPlaca })   cabo de descenso desde la boya, con cintas de color y la placa «30 m» (giroPlaca: rad alrededor del cabo)
     B.peces({ t, centro, n, evita: [{pos, r}] })   banco de peces que nada en círculo y se aparta de lo que se acerca
     B.burbuja({ pos, r, t })      burbuja de gas translúcida (fresnel, brillos, tinte sutil); B.burbuja2D(esc, cam, pos, r, t) pinta el brillo e irisación
     B.radio(r0, d)                radio de una burbuja a la profundidad d si a 30 m tenía r0 (Boyle: V ∝ 4 / (1 + d/10))
     B.equipo(o)                   función para V.modelos.personaje({ quien: 'buzo', mas: B.equipo({...}) }): botella, chaleco, regulador,
                                   máscara, aletas (patada), ordenador de muñeca (lienzo con la profundidad)
     B.burbujasRegulador(boca, t, o)   rosarios de burbujas de exhalación que suben desde la boca (cada ~3,5 s)
     B.rayos(esc, cam, t, o) · B.particulas(esc, cam, t, o) · B.causticas(esc, t, a)   capas 2D después de V.render
   Todo horneado: ningún filtro ni sombra difusa por fotograma. */
(function (VE) {
  const V = VE.vol, MA = V.malla, M4 = V.m4, PI = Math.PI, TAU = 2 * PI, Bz = V.buceo = {};
  const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, u) => a + (b - a) * u, sm = (a, b, v) => { const u = cl((v - a) / (b - a)); return u * u * (3 - 2 * u); };
  const R = (s) => { let x = s >>> 0; return () => { x = (x + 0x6D2B79F5) >>> 0; let t = x; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const mixC = (a, b, u) => a.map((v, i) => Math.round(v + (b[i] - v) * u)), css = (c, al = 1) => `rgba(${c[0]},${c[1]},${c[2]},${al})`, hex = (c) => '#' + c.map(v => Math.max(0, Math.min(255, v | 0)).toString(16).padStart(2, '0')).join('');
  const AGUA_SUP = [64, 200, 214], AGUA_MED = [18, 120, 168], AGUA_HONDO = [6, 42, 86], NOCHE = [3, 14, 34];
  const colorAgua = (prof) => prof < 15 ? mixC(AGUA_SUP, AGUA_MED, prof / 15) : mixC(AGUA_MED, AGUA_HONDO, cl((prof - 15) / 25));
  Bz.colorAgua = (prof) => hex(colorAgua(prof));
  Bz.radio = (r0, d) => r0 * Math.cbrt(4 / (1 + Math.max(0, d) / 10));
  Bz.nieblaSuperficie = (prof) => ({ color: hex(colorAgua(prof)), cerca: 25 + prof * 0.6, lejos: 140 + prof * 2 });
  Bz.niebla = (prof) => ({ color: hex(mixC(colorAgua(prof), [10, 60, 100], 0.25)), cerca: 1.2, lejos: 24 });
  Bz.ambiente = (prof) => { const k = cl(1 - prof / 45);
    return { base: 'noche', luz: { dir: [0.18, 1, 0.12], color: '#d6f4ff', intensidad: 0.55 + 0.7 * k }, cielo: hex(mixC([40, 150, 190], [70, 210, 230], k)), suelo: '#06304a', ambiente: 0.3 + 0.15 * k, borde: { color: '#8fe9ff', intensidad: 0.45 } }; };

  // ---------------------------------------------------------------- fondo 2D: el agua alrededor
  Bz.agua = function (esc, cam, t, o = {}) {
    const x = esc.ctx, W = esc.W, H = esc.H, prof = Math.max(0, -cam.pos[1]);
    const d = [cam.mira[0] - cam.pos[0], cam.mira[1] - cam.pos[1], cam.mira[2] - cam.pos[2]], L = Math.hypot(...d), pitch = Math.asin(d[1] / L);   // + mira arriba
    const f = (H / 2) / Math.tan(cam.fov * PI / 360), hz = H / 2 + Math.tan(pitch) * f;   // dónde cae el «horizonte» del agua
    const arriba = mixC(colorAgua(Math.max(0, prof - 12)), [150, 240, 250], cl(1 - prof / 40) * 0.6), medio = colorAgua(prof), abajo = mixC(colorAgua(prof + 25), NOCHE, 0.45);
    const g = x.createLinearGradient(0, hz - H * 1.4, 0, hz + H * 1.2); g.addColorStop(0, css(arriba)); g.addColorStop(0.5, css(medio)); g.addColorStop(1, css(abajo));
    x.fillStyle = g; x.fillRect(0, 0, W, H);
  };
  // ---------------------------------------------------------------- superficie vista desde abajo (ventana de Snell)
  const SUP = 260, TEXSUP = 2048;   // superficie de detalle centrada sobre la cámara (la ventana de Snell queda siempre en el centro) y un anillo lejano liso
  Bz.superficie = function (o = {}) {
    const t = o.t || 0, cam = o.cam || { pos: [0, -10, 0] }, prof = Math.max(0.5, -cam.pos[1]), rv = prof * 1.134;
    const cx0 = Math.round(cam.pos[0] / 4) * 4, cz0 = Math.round(cam.pos[2] / 4) * 4, u0 = 0.5 + (cam.pos[0] - cx0) / SUP, v0 = 0.5 + (cam.pos[2] - cz0) / SUP, k = TEXSUP / SUP;
    const L = V.lienzo('buceo_superficie', TEXSUP, TEXSUP, (g, w, h, e) => {
      g.fillStyle = '#3a9ab0'; g.fillRect(0, 0, w, h); g.globalAlpha = 1;               // reflejo plateado-turquesa del fondo (reflexión total)
      const cx = e.u * w, cy = e.v * h, r = e.r * k;
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r * 1.08); gr.addColorStop(0, '#fbffff'); gr.addColorStop(0.55, '#dffaff'); gr.addColorStop(0.86, '#9fe8f6'); gr.addColorStop(0.95, '#c8f6ff'); gr.addColorStop(1, 'rgba(58,154,176,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'overlay';                                             // olas: bandas onduladas que se cruzan y se mueven
      for (let i = 0; i < 70; i++) { const a = i * 2.4 + e.t * 0.05, yy = ((i * 53 + e.t * (8 + i % 5)) % (h + 80)) - 40; g.strokeStyle = i % 2 ? 'rgba(255,255,255,0.35)' : 'rgba(0,40,60,0.3)'; g.lineWidth = 3 + (i % 4) * 2;
        g.beginPath(); for (let xx = -20; xx <= w + 20; xx += 16) { const y2 = yy + 10 * Math.sin(xx * 0.012 + a + e.t * 0.7) + 6 * Math.sin(xx * 0.031 - e.t * 0.9 + i); xx ? g.lineTo(xx, y2) : g.moveTo(xx, y2); } g.stroke(); }
      g.globalCompositeOperation = 'source-over'; });
    L.pintar({ u: +u0.toFixed(3), v: +v0.toFixed(3), r: +rv.toFixed(1), t: Math.round(t * 30) / 30 });
    const tinte = hex(mixC([255, 255, 255], [70, 150, 170], cl((prof - 3) / 40))), borde = hex(mixC([58, 154, 176], [30, 90, 120], cl((prof - 3) / 40)));
    return V.nodo({ nombre: 'superficie', hijos: [
      V.nodo({ malla: MA.parametrica(56, 56, (u, v) => { const X = cx0 + (u - 0.5) * SUP, Z = cz0 + (v - 0.5) * SUP; return [X, 0.08 * Math.sin(X * 0.35 + t * 0.9) + 0.06 * Math.sin(Z * 0.41 - t * 0.7), Z]; }, { dinamica: 'buceo_sup' }),
        mat: { color: tinte, mapa: L, emision: 1, esp: 0, envolver: 0, dobleCara: true, sinSombra: true }, sinSombra: true }),
      V.nodo({ malla: MA.plano(4000, 4000, 1), pos: [cx0, 0.3, cz0], mat: { color: borde, emision: 1, esp: 0, envolver: 0, dobleCara: true, sinSombra: true }, sinSombra: true })] });
  };
  // ---------------------------------------------------------------- fondo marino con cáusticas
  const arena = () => V.textura('buceo_arena', 2048, 2048, (g, w, h) => { const r = R(5); g.fillStyle = '#c9b48a'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { const s = Math.sin(y * 0.09 + Math.sin(y * 0.013) * 3) * 0.5 + 0.5; g.fillStyle = `rgba(${s > 0.5 ? '255,245,220' : '120,100,70'},${0.06 + 0.06 * Math.abs(s - 0.5)})`; g.fillRect(0, y, w, 2); }
    for (let i = 0; i < 40000; i++) { g.fillStyle = `rgba(${r() < .5 ? '90,75,50' : '255,250,235'},${0.08 + r() * 0.2})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2); }
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '230,220,200' : '160,130,100'},0.7)`; g.beginPath(); g.ellipse(r() * w, r() * h, 3 + r() * 8, 2 + r() * 5, r() * 6, 0, 7); g.fill(); } });
  const CAUS = [];
  function causticas(i) {   // 8 fotogramas de cáusticas (red de líneas brillantes), horneados una vez y alternados en bucle
    if (CAUS[i]) return CAUS[i]; const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), r = R(77);
    const pts = []; for (let k = 0; k < 60; k++) pts.push([r() * 512, r() * 512, r() * TAU, 0.6 + r()]);
    const ph = i / 8 * TAU; g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); g.globalCompositeOperation = 'lighter';
    for (let y = 0; y < 512; y += 4) for (let xx = 0; xx < 512; xx += 4) {
      let d1 = 1e9, d2 = 1e9; for (const p of pts) { for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { const px = p[0] + ox + 18 * Math.cos(ph * p[3] + p[2]), py = p[1] + oy + 18 * Math.sin(ph * p[3] + p[2] * 1.3), dd = (px - xx) ** 2 + (py - y) ** 2; if (dd < d1) { d2 = d1; d1 = dd; } else if (dd < d2) d2 = dd; } }
      const borde = Math.sqrt(d2) - Math.sqrt(d1), v = Math.max(0, 1 - borde / 9); if (v > 0.02) { g.fillStyle = `rgba(210,250,255,${v * v * 0.9})`; g.fillRect(xx, y, 4, 4); } }
    c.repetirV = true; CAUS[i] = c; return c;
  }
  Bz.causticasLienzo = (t) => causticas(Math.floor(((t * 6) % 8 + 8) % 8));
  Bz.fondo = function (o = {}) {
    const t = o.t || 0, y0 = o.y == null ? -36 : o.y, h = [], r = R(9);
    h.push(V.nodo({ malla: MA.parametrica(60, 60, (u, v) => { const X = (u - 0.5) * 120, Z = (v - 0.5) * 120; return [X, y0 + 0.6 * Math.sin(X * 0.08) * Math.cos(Z * 0.06) + 0.25 * Math.sin(X * 0.4 + Z * 0.3), Z]; }, { clave: 'buceo_lecho' + y0 }),
      mat: { color: '#ffffff', mapa: arena(), repetir: [14, 14], esp: 0.1, envolver: 0.4 } }));
    h.push(V.nodo({ malla: MA.plano(24, 24, 1), pos: [0, y0 + 0.9, 0], mat: { color: '#bff4ff', mapa: Bz.causticasLienzo(t), repetir: [6, 6], emision: 1, alfa: 0.16, esp: 0, envolver: 0, sinSombra: true, dobleCara: true }, sinSombra: true }));
    for (let i = 0; i < 18; i++) { const a = r() * TAU, d = 3 + r() * 18, s = 0.5 + r() * 1.8;
      h.push(V.nodo({ malla: MA.esfera(18), pos: [Math.cos(a) * d, y0 + s * 0.25, Math.sin(a) * d], esc: [s, s * 0.55, s * (0.7 + r() * 0.5)], rot: [0, r() * 6, 0], mat: { color: r() < 0.5 ? '#5b6b72' : '#6e5f55', esp: 0.2, envolver: 0.3 } }));
      for (let k = 0; k < 6; k++) { const ax = Math.cos(a) * d + (r() - 0.5) * s * 1.6, az = Math.sin(a) * d + (r() - 0.5) * s * 1.6, L = 0.8 + r() * 2.2, f = r() * 6;   // algas
        const pts = []; for (let j = 0; j <= 6; j++) { const q = j / 6; pts.push([ax + 0.18 * q * q * Math.sin(t * 0.9 + f + q * 2), y0 + s * 0.35 + q * L, az + 0.12 * q * q * Math.cos(t * 0.7 + f)]); }
        h.push(V.nodo({ malla: MA.tubo(pts, (q) => 0.035 * (1 - 0.7 * q), 6, { dinamica: `alga${i}_${k}_${y0}` }), mat: { color: k % 2 ? '#3f8f52' : '#6aa84a', esp: 0.2, envolver: 0.5, borde: 0.3 } })); } }
    return V.nodo({ nombre: 'fondo', hijos: h });
  };
  // ---------------------------------------------------------------- cabo de descenso con la placa «30 m»
  Bz.cabo = function (o = {}) {
    const X = o.x == null ? 0.9 : o.x, Z = o.z == null ? 0 : o.z, fin = o.fondo == null ? -36 : o.fondo, h = [];
    h.push(V.nodo({ malla: MA.cilindro(0.012, 0.012, -fin, 10), pos: [X, fin / 2, Z], mat: { color: '#f2e6c8', esp: 0.3, envolver: 0.4 } }));
    h.push(V.nodo({ malla: MA.esfera(24), pos: [X, 0.05, Z], esc: 0.28, mat: { color: '#ff6a1a', esp: 0.8, dureza: 60 } }));
    for (const y of [-10, -20]) h.push(V.nodo({ malla: MA.cilindro(0.03, 0.03, 0.25, 12), pos: [X, y, Z], mat: { color: '#ffd23a', esp: 0.6, emision: 0.15 } }));
    const placa = V.textura('buceo_placa30', 512, 320, (g, w, h2) => { g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h2); g.strokeStyle = '#d23a2a'; g.lineWidth = 22; g.strokeRect(14, 14, w - 28, h2 - 28);
      g.fillStyle = '#d23a2a'; g.font = '700 190px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('30 m', w / 2, h2 / 2 + 10);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(40, 40, 12, 0, 7); g.fill(); g.beginPath(); g.arc(w - 40, 40, 12, 0, 7); g.fill(); });
    const yP = o.placa == null ? -30 : o.placa;
    h.push(V.nodo({ pos: [X, yP, Z], rot: [0, o.giroPlaca || 0, 0], hijos: [   // placa colgada del cabo; giroPlaca la orienta hacia la cámara (0 = mira a +Z)
      V.nodo({ malla: MA.caja(0.5, 0.31, 0.015, 0.01), pos: [0.27, 0, 0], mat: { color: '#e6e2da', esp: 0.4 } }), V.nodo({ malla: MA.plano(0.48, 0.3, 1), pos: [0.27, 0, 0.009], rot: [PI / 2, 0, 0], mat: { color: '#ffffff', mapa: placa, esp: 0.3, emision: 0.25, envolver: 0.3 } }),
      V.nodo({ malla: MA.cilindro(0.006, 0.006, 0.28, 6), pos: [0.14, 0.16, 0], rot: [0, 0, 1.0], mat: { color: '#444', esp: 0.8 } })] }));
    return V.nodo({ nombre: 'cabo', hijos: h });
  };
  // ---------------------------------------------------------------- banco de peces
  const piel = () => V.textura('buceo_pez', 256, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3d6f8f'); gr.addColorStop(0.45, '#cfe6f0'); gr.addColorStop(1, '#f4fbff'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2c230'; g.fillRect(0, h * 0.42, w, h * 0.08); });
  const PEZ = () => MA.cache('buceo_pez', () => MA.parametrica(16, 10, (u, v) => { const a = v * TAU, x = (u - 0.5) * 2, perfil = Math.sqrt(Math.max(0, 1 - x * x)) * (1 - 0.35 * (u < 0.3 ? (0.3 - u) / 0.3 : 0));
    return [x * 0.09, Math.cos(a) * 0.032 * perfil, Math.sin(a) * 0.014 * perfil]; }));
  Bz.peces = function (o = {}) {
    const t = o.t || 0, c = o.centro || [0, -26, 0], n = o.n || 50, r = R(o.semilla || 3), h = [], mt = { color: '#ffffff', mapa: piel(), esp: 1.1, dureza: 90, envolver: 0.3, borde: 0.4 }, R0 = o.radio || 2.2;
    for (let i = 0; i < n; i++) { const fase = r() * 0.6, off = [(r() - 0.5) * 1.4, (r() - 0.5) * 0.9, (r() - 0.5) * 1.4], w = 0.35 * (o.vel || 1);
      const ang = t * w + fase, p = [c[0] + Math.cos(ang) * R0 + off[0], c[1] + off[1] + 0.15 * Math.sin(t * 1.3 + i), c[2] + Math.sin(ang) * R0 + off[2]];
      for (const e of o.evita || []) { const dx = p[0] - e.pos[0], dy = p[1] - e.pos[1], dz = p[2] - e.pos[2], d = Math.hypot(dx, dy, dz) || 1, R2 = e.r * 4 + 0.8; if (d < R2) { const k = (R2 - d) / d * 1.2; p[0] += dx * k; p[1] += dy * k; p[2] += dz * k; } }
      const yaw = Math.atan2(Math.cos(ang), -Math.sin(ang)) + PI / 2, s = 0.8 + r() * 0.5, cola = Math.sin(t * 14 + i) * 0.35;
      h.push(V.nodo({ pos: p, rot: [0, -ang, 0], esc: s, hijos: [V.nodo({ malla: PEZ(), mat: mt }), V.nodo({ malla: MA.caja(0.05, 0.05, 0.004, 0.002), pos: [-0.105, 0, 0], rot: [0, cola, PI / 4], mat: { color: '#9fc6dc', esp: 0.6, alfa: 0.9 } })] })); void yaw; }
    return V.nodo({ nombre: 'peces', hijos: h });
  };
  // ---------------------------------------------------------------- burbuja de gas
  Bz.burbuja = function (o = {}) { const r = o.r || 0.08, t = o.t || 0, w = 1 + 0.06 * Math.sin(t * 9), w2 = 1 - 0.05 * Math.sin(t * 9 + 1);
    return V.nodo({ nombre: 'burbuja', pos: o.pos, esc: [r * w, r * w2, r * w], hijos: [V.nodo({ malla: MA.esfera(40), mat: { color: '#e6f7d6', alfa: 0.32, esp: 2.2, dureza: 160, envolver: 0, borde: 1.4, emision: 0.08, sinSombra: true }, sinSombra: true })] }); };
  Bz.burbuja2D = function (esc, cam, pos, r, t) {
    const x = esc.ctx, c = V.proyectar(esc, cam, pos); if (!c.delante) return; const e = V.proyectar(esc, cam, [pos[0], pos[1] + r, pos[2]]), rp = Math.max(2, Math.abs(c.y - e.y));
    x.save(); x.globalCompositeOperation = 'lighter';
    const ir = x.createRadialGradient(c.x, c.y, rp * 0.78, c.x, c.y, rp * 1.02);   // irisación en el borde: arcoíris tenue que gira
    const h0 = (t * 40) % 360; ir.addColorStop(0, 'rgba(0,0,0,0)'); ir.addColorStop(0.55, `hsla(${h0},90%,70%,0.16)`); ir.addColorStop(0.75, `hsla(${h0 + 120},90%,70%,0.2)`); ir.addColorStop(0.95, `hsla(${h0 + 240},90%,75%,0.22)`); ir.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = ir; x.beginPath(); x.arc(c.x, c.y, rp * 1.02, 0, TAU); x.fill();
    const br = x.createRadialGradient(c.x - rp * 0.38, c.y - rp * 0.42, 0, c.x - rp * 0.38, c.y - rp * 0.42, rp * 0.34); br.addColorStop(0, 'rgba(255,255,255,0.95)'); br.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = br; x.beginPath(); x.arc(c.x - rp * 0.38, c.y - rp * 0.42, rp * 0.34, 0, TAU); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.55)'; x.beginPath(); x.ellipse(c.x + rp * 0.42, c.y + rp * 0.4, rp * 0.12, rp * 0.06, -0.7, 0, TAU); x.fill();
    x.globalCompositeOperation = 'source-over'; x.strokeStyle = 'rgba(220,255,230,0.55)'; x.lineWidth = Math.max(1, rp * 0.04); x.beginPath(); x.arc(c.x, c.y, rp * 0.99, 0, TAU); x.stroke();
    x.restore(); return { x: c.x, y: c.y, r: rp };
  };
  // ---------------------------------------------------------------- equipo del buceador (para personaje({quien:'buzo', mas}))
  const ordenador = () => V.lienzo('buceo_ordenador', 256, 256, (g, w, h, e) => { g.fillStyle = '#0d1a14'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#8affc4'; g.font = '700 150px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(e.m), w / 2, h / 2 + 4);
    g.font = '600 40px Fredoka, sans-serif'; g.fillText('m', w * 0.86, h * 0.8); g.fillStyle = 'rgba(138,255,196,.5)'; g.fillRect(20, 20, 60, 10); g.fillRect(w - 80, 20, 60, 10); });
  Bz.equipo = function (o = {}) {
    const t = o.t || 0, patada = o.patada == null ? 1 : o.patada, prof = o.prof == null ? 30 : o.prof, colAleta = typeof o.aletas === 'string' ? o.aletas : '#19c3c9', colBot = o.botella || '#f2b51b';
    return (B, G, U) => { const h = [], Bt = B.tronco, Bc = B.cuello, C = G.cabeza;
      const met = { color: colBot, esp: 1.4, dureza: 110, envolver: 0.15, borde: 0.3 }, neg = { color: '#15181d', esp: 0.6, dureza: 50, envolver: 0.3 }, goma = { color: '#22262d', esp: 0.4, dureza: 30, envolver: 0.4 };
      // chaleco (BCD) y botella a la espalda
      h.push(V.nodo({ malla: MA.caja(0.07, 0.46, 0.34, 0.05), m: M4.mul(Bt, M4.tras(-0.16, 0.22, 0)), mat: { color: '#2c3440', esp: 0.3, envolver: 0.4, borde: 0.3 } }));
      h.push(V.nodo({ malla: MA.cilindro(0.088, 0.088, 0.6, 28), m: M4.mul(Bt, M4.tras(-0.27, 0.2, 0)), mat: met }));
      h.push(V.nodo({ malla: MA.esfera(20), m: M4.mul(Bt, M4.mul(M4.tras(-0.27, 0.5, 0), M4.esc(0.088, 0.05, 0.088))), mat: met }), V.nodo({ malla: MA.esfera(20), m: M4.mul(Bt, M4.mul(M4.tras(-0.27, -0.1, 0), M4.esc(0.088, 0.04, 0.088))), mat: met }));
      h.push(V.nodo({ malla: MA.cilindro(0.025, 0.025, 0.08, 12), m: M4.mul(Bt, M4.tras(-0.27, 0.58, 0)), mat: { color: '#b9bec6', esp: 1.6, dureza: 140 } }));
      for (const s of [1, -1]) h.push(V.nodo({ malla: MA.tubo([M4.ap(Bt, [-0.14, 0.44, s * 0.1]), M4.ap(Bt, [0.02, 0.5, s * 0.13]), M4.ap(Bt, [0.14, 0.36, s * 0.11]), M4.ap(Bt, [0.14, 0.12, s * 0.1])], 0.018, 8, { dinamica: 'correa' + s + o.id }), mat: { color: '#2c3440', esp: 0.3 } }));
      // regulador: latiguillo desde la grifería por encima del hombro derecho hasta la boca
      const boca = M4.ap(Bc, add(C, [0.135, -0.075, 0])), gri = M4.ap(Bt, [-0.27, 0.62, 0.03]);
      h.push(V.nodo({ malla: MA.tubo([gri, M4.ap(Bt, [-0.22, 0.72, 0.16]), M4.ap(Bt, [-0.05, 0.62, 0.2]), M4.ap(Bc, add(C, [0.08, -0.13, 0.11])), M4.ap(Bc, add(C, [0.13, -0.09, 0.04]))], 0.012, 8, { dinamica: 'latiguillo' + o.id }), mat: neg }));
      h.push(V.nodo({ malla: MA.cilindro(0.032, 0.032, 0.05, 18), m: M4.mul(Bc, M4.mul(M4.tras(...add(C, [0.14, -0.08, 0])), M4.rotZ(PI / 2))), mat: neg }));
      h.push(V.nodo({ malla: MA.caja(0.03, 0.02, 0.07, 0.008), m: M4.mul(Bc, M4.tras(...add(C, [0.155, -0.105, 0]))), mat: neg }));   // escape (las burbujas salen de aquí)
      // máscara: marco de goma, cristal y tira
      h.push(V.nodo({ malla: MA.caja(0.05, 0.075, 0.17, 0.025), m: M4.mul(Bc, M4.tras(...add(C, [0.112, 0.03, 0]))), mat: goma }));
      h.push(V.nodo({ malla: MA.esfera(24), m: M4.mul(Bc, M4.mul(M4.tras(...add(C, [0.137, 0.032, 0])), M4.esc(0.012, 0.03, 0.072))), mat: { color: '#bfefff', alfa: 0.55, esp: 2.4, dureza: 180, envolver: 0, borde: 0.8, emision: 0.05 } }));
      h.push(V.nodo({ malla: MA.toro(0.112, 0.01, 40, 8), m: M4.mul(Bc, M4.mul(M4.tras(...add(C, [0.0, 0.04, 0])), M4.mul(M4.rotZ(-0.25), M4.esc(1.02, 1, 1.05)))), mat: goma }));
      // aletas: palas largas desde el empeine, que se doblan con la patada
      if (o.aletas !== false) for (const L of ['d', 'i']) { const A = G['tobillo_' + L], s = L === 'd' ? 1 : -1, ph = Math.sin(t * 3.2 + (s > 0 ? 0 : PI)) * patada;
        h.push(V.nodo({ malla: MA.parametrica(12, 6, (u, v) => { const lx = A[0] + 0.02 + u * 0.56, ancho = 0.07 + 0.045 * u, curva = -0.03 * Math.sin(v * PI) - ph * 0.22 * u * u;
            return [lx, A[1] - 0.07 + curva, A[2] + (v - 0.5) * 2 * ancho]; }, { dinamica: 'aleta' + L + o.id, abierta: true }), m: B['tobillo_' + L], mat: { color: colAleta, esp: 0.9, dureza: 60, envolver: 0.5, dobleCara: true, borde: 0.6, emision: 0.18 } })); }
      // ordenador de buceo en la muñeca izquierda (pantalla legible con la profundidad)
      const W = G.muneca_i, dir = G.dir_i, lado = V.v3.norm(V.v3.cruz(dir, [1, 0, 0])), dorso = V.v3.norm(V.v3.cruz(lado, dir)).map(v => -v), pc = add(add(W, dir, -0.04), dorso, 0.04);
      const Mo = M4.mul(B.codo_i, M4.mul(M4.tras(...pc), M4.base(dorso, dir)));
      h.push(V.nodo({ malla: MA.caja(0.06, 0.06, 0.02, 0.008), m: Mo, mat: neg }), V.nodo({ malla: MA.plano(0.045, 0.045, 1), m: M4.mul(Mo, M4.mul(M4.tras(0, 0, 0.0105), M4.rotX(PI / 2))), mat: { color: '#ffffff', mapa: ordenador().pintar({ m: Math.round(prof) }), emision: 0.9, esp: 0.8 } }));
      if (o.registro) { o.registro.boca = boca; o.registro.ordenador = M4.ap(Mo, [0, 0, 0.02]); }
      return h; };
  };
  // ---------------------------------------------------------------- burbujas de exhalación
  Bz.burbujasRegulador = function (boca, t, o = {}) {
    const h = [], per = o.periodo || 3.6, r = R(13), mt = { color: '#e9fbff', alfa: 0.5, esp: 2, dureza: 150, envolver: 0, borde: 1.2, emision: 0.1, sinSombra: true };
    for (let k = -3; k <= 0; k++) { const tk = Math.floor(t / per) * per + k * per + 1.2, edad = t - tk; if (edad < 0) continue;
      for (let i = 0; i < 14; i++) { const e = edad - i * 0.05; if (e < 0) continue; const y = boca[1] + 0.9 * e + 0.12 * e * e, prof = -y; if (y > -0.1) continue;
        const s = (0.008 + 0.014 * r()) * Math.cbrt(4 / (1 + Math.max(0, prof) / 10)) / Math.cbrt(4 / (1 + Math.max(0, -boca[1]) / 10)) * (1 + 0.6 * Math.min(1, e));
        h.push(V.nodo({ malla: MA.esfera(10), pos: [boca[0] + 0.06 + 0.08 * Math.sin(e * 5 + i), y, boca[2] + 0.06 * Math.cos(e * 4 + i * 1.7)], esc: [s * 1.2, s * 0.8, s * 1.2], mat: mt, sinSombra: true })); } }
    return V.nodo({ nombre: 'burbujas_reg', hijos: h });
  };
  // ---------------------------------------------------------------- capas 2D después del render
  Bz.rayos = function (esc, cam, t, o = {}) {   // rayos de luz que bajan de la superficie (haces anchos, suaves, que se mecen)
    const x = esc.ctx, W = esc.W, H = esc.H, prof = Math.max(0, -cam.pos[1]), a = (o.a == null ? 1 : o.a) * cl(1.1 - prof / 45);
    if (a <= 0.01) return; const d = [cam.mira[0] - cam.pos[0], cam.mira[1] - cam.pos[1], cam.mira[2] - cam.pos[2]], pitch = Math.asin(d[1] / Math.hypot(...d));
    const f = (H / 2) / Math.tan(cam.fov * PI / 360), sy = H / 2 - Math.tan(Math.min(1.35, pitch + 0.9)) * f * 0.35;   // origen de los rayos: arriba, fuera del cuadro
    x.save(); x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) { const ang = (i - 4) * 0.13 + 0.06 * Math.sin(t * 0.3 + i * 1.7), w0 = W * (0.06 + 0.05 * ((i * 7) % 3)), L = H * 1.5, sx = W * 0.5 + (i - 4) * W * 0.1 + 40 * Math.sin(t * 0.2 + i);
      const al = a * (0.07 + 0.05 * Math.sin(t * 0.7 + i * 2.1) ** 2); const g = x.createLinearGradient(sx, sy, sx + Math.sin(ang) * L, sy + Math.cos(ang) * L);
      g.addColorStop(0, `rgba(200,250,255,${al})`); g.addColorStop(0.6, `rgba(160,235,255,${al * 0.4})`); g.addColorStop(1, 'rgba(120,220,255,0)'); x.fillStyle = g;
      x.beginPath(); x.moveTo(sx - w0 * 0.3, sy); x.lineTo(sx + w0 * 0.3, sy); x.lineTo(sx + Math.sin(ang) * L + w0, sy + Math.cos(ang) * L); x.lineTo(sx + Math.sin(ang) * L - w0, sy + Math.cos(ang) * L); x.closePath(); x.fill(); }
    x.restore();
  };
  Bz.particulas = function (esc, cam, t, o = {}) {   // partículas en suspensión alrededor de la cámara (paralaje real: puntos 3D proyectados)
    const x = esc.ctx, r = R(o.semilla || 21), n = o.n || 320, c = cam.pos; x.save(); x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) { const S = 6, p = [Math.floor(c[0] / S) * S + r() * S * 2 - S + 0.1 * Math.sin(t * 0.3 + i), Math.floor(c[1] / S) * S + ((r() * S * 2 - S + t * 0.05) % (S * 2)) - S * 0, Math.floor(c[2] / S) * S + r() * S * 2 - S + 0.1 * Math.cos(t * 0.25 + i)];
      const q = V.proyectar(esc, cam, p); if (!q.delante || q.x < -10 || q.y < -10 || q.x > esc.W + 10 || q.y > esc.H + 10) continue; const dd = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]); if (dd < 0.25 || dd > 9) continue;
      const tam = Math.min(4.5, 2.6 / dd) * esc.k, al = 0.5 * cl(1.2 - dd / 9); x.fillStyle = `rgba(220,250,255,${al})`; x.beginPath(); x.arc(q.x, q.y, tam, 0, TAU); x.fill(); }
    x.restore();
  };
  Bz.causticas = function (esc, t, a = 0.12) {   // luz que baila sobre todo el cuadro (patrón horneado, mezclado en 'soft-light')
    const x = esc.ctx, c = Bz.causticasLienzo(t), k = 3.2; x.save(); x.globalAlpha = a; x.globalCompositeOperation = 'soft-light';
    const pat = x.createPattern(c, 'repeat'), m = new DOMMatrix([k, 0, 0, k, (t * 18) % (512 * k), (t * 9) % (512 * k)]); pat.setTransform(m); x.fillStyle = pat; x.fillRect(0, 0, esc.W, esc.H); x.restore();
  };
})(window.VE);
