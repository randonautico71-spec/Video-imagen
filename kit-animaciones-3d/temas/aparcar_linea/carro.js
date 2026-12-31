// APARCAR EN LÍNEA · coches genéricos sin marcas (carrocería por secciones de superelipse, como la berlina de freno_mano, pero con
// modelos parametrizados): compacto (tu coche, 4,2 m), berlina (4,92 m) y SUV (4,45 m). Marco: suelo en y = 0, morro hacia -z, x a la
// derecha. Ruedas con dirección (grupo pivote) y giro (grupo interior); intermitentes, luces de freno, marcha atrás, largas; placa L.
import { THREE, MAT, caja, hueso, tubo, sombras, mix, cl } from './base.js';

// ---------------------------------------------------------------- modelos
export const MODELOS = {
  compacto: { L: 4.2, A: 1.8, ejeD: -1.23, ejeT: 1.37, R: 0.31, via: 1.55, sueloBajos: 0.15,
    TOP: [[-2.1, 0.6], [-2.05, 0.68], [-1.9, 0.73], [-1.3, 0.8], [-0.78, 0.88], [0, 0.93], [1.3, 0.96], [1.9, 0.975], [2.04, 0.95], [2.1, 0.84]],
    BOT: [[-2.1, 0.32], [-1.95, 0.25], [-1.6, 0.18], [1.6, 0.18], [1.95, 0.26], [2.1, 0.36]],
    ANCHO: [[-2.1, 0.8], [-1.9, 0.86], [-1.3, 0.9], [0, 0.9], [1.5, 0.9], [1.95, 0.87], [2.1, 0.82]],
    ROOF: [[-0.78, 0.89], [-0.55, 1.06], [-0.25, 1.27], [0.1, 1.41], [0.6, 1.45], [1.3, 1.445], [1.7, 1.43], [1.88, 1.33], [1.98, 1.0]],
    G0: -0.78, G1: 1.98, techo: [-0.12, 1.72], pilarA: -0.05, pilarC: 1.36, pilarB: 0.52, puertas: [-0.8, 0.52, 1.36], tiradores: [0.1, 1.1], espejoZ: -0.68,
    yPiloto: 0.93, faroY: 0.66, hatch: true },
  berlina: { L: 4.92, A: 1.86, ejeD: -1.47, ejeT: 1.47, R: 0.338, via: 1.6, sueloBajos: 0.15,
    TOP: [[-2.46, 0.64], [-2.41, 0.71], [-2.25, 0.75], [-1.6, 0.8], [-1.0, 0.86], [0.0, 0.93], [1.4, 0.96], [1.8, 0.99], [2.3, 0.985], [2.43, 0.95], [2.46, 0.86]],
    BOT: [[-2.46, 0.3], [-2.3, 0.24], [-1.9, 0.18], [-1.0, 0.16], [1.0, 0.16], [1.9, 0.19], [2.35, 0.27], [2.46, 0.34]],
    ANCHO: [[-2.46, 0.84], [-2.2, 0.9], [-1.6, 0.93], [0, 0.93], [1.6, 0.925], [2.25, 0.9], [2.46, 0.86]],
    ROOF: [[-1.02, 0.87], [-0.8, 1.02], [-0.5, 1.24], [-0.2, 1.4], [0.2, 1.46], [0.7, 1.465], [1.05, 1.43], [1.35, 1.32], [1.6, 1.15], [1.82, 0.99]],
    G0: -1.02, G1: 1.82, techo: [-0.2, 1.05], pilarA: -0.12, pilarC: 1.03, pilarB: 0.42, puertas: [-1.0, 0.42, 1.06], tiradores: [0.0, 0.92], espejoZ: -0.9,
    yPiloto: 0.86, faroY: 0.6 },
  suv: { L: 4.45, A: 1.84, ejeD: -1.32, ejeT: 1.33, R: 0.35, via: 1.58, sueloBajos: 0.2,
    TOP: [[-2.225, 0.7], [-2.17, 0.8], [-2.0, 0.86], [-1.4, 0.92], [-0.85, 1.0], [0, 1.05], [1.4, 1.08], [2.0, 1.09], [2.17, 1.06], [2.225, 0.95]],
    BOT: [[-2.225, 0.4], [-2.05, 0.31], [-1.7, 0.24], [1.7, 0.24], [2.05, 0.32], [2.225, 0.42]],
    ANCHO: [[-2.225, 0.82], [-2.0, 0.88], [-1.4, 0.92], [0, 0.92], [1.6, 0.92], [2.05, 0.89], [2.225, 0.84]],
    ROOF: [[-0.85, 1.01], [-0.6, 1.2], [-0.3, 1.42], [0.1, 1.56], [0.6, 1.6], [1.4, 1.6], [1.8, 1.57], [1.98, 1.45], [2.1, 1.11]],
    G0: -0.85, G1: 2.1, techo: [-0.2, 1.85], pilarA: -0.12, pilarC: 1.5, pilarB: 0.5, puertas: [-0.85, 0.5, 1.45], tiradores: [0.1, 1.15], espejoZ: -0.75,
    yPiloto: 1.06, faroY: 0.76, hatch: true },
};
// perfil por spline cúbica monótona (Fritsch–Carlson): pendiente continua entre puntos de la tabla (sin escalones en la chapa)
const SPL = new WeakMap();
const lerpTab = (tab, z) => { let m = SPL.get(tab); if (!m) { const n = tab.length, d = [], mm = new Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) d.push((tab[i + 1][1] - tab[i][1]) / (tab[i + 1][0] - tab[i][0]));
    mm[0] = d[0]; mm[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) mm[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { mm[i] = mm[i + 1] = 0; continue; } const a = mm[i] / d[i], b = mm[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const t = 3 / Math.sqrt(s); mm[i] = t * a * d[i]; mm[i + 1] = t * b * d[i]; } }
    m = mm; SPL.set(tab, m); }
  if (z <= tab[0][0]) return tab[0][1]; const n = tab.length; if (z >= tab[n - 1][0]) return tab[n - 1][1];
  let i = 0; while (z > tab[i + 1][0]) i++; const [z0, a] = tab[i], [z1, b] = tab[i + 1], h = z1 - z0, t = (z - z0) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * b + (t3 - t2) * h * m[i + 1]; };

// formas de un modelo (cacheadas): sección del casco, invernadero (cristales y techo), utilidades para pegar piezas
const FORMAS = {};
function forma(nom) {
  if (FORMAS[nom]) return FORMAS[nom]; const P = MODELOS[nom], LH = P.L / 2;
  const seccion = (z, v) => {
    const yb = lerpTab(P.BOT, z), yt = lerpTab(P.TOP, z); let w = lerpTab(P.ANCHO, z);
    const d = LH - Math.abs(z), rp = P.hatch && z > 0 ? 0.14 : 0.24, plan = d < rp ? Math.sqrt(Math.max(0, 1 - Math.pow((rp - d) / rp, 2))) : 1, cara = d < 0.05 ? Math.sqrt(Math.max(0, 1 - Math.pow((0.05 - d) / 0.05, 2))) : 1;
    w *= mix(0.8, 1, plan) * cara;
    const yc = (yb + yt) / 2, h = (yt - yb) / 2 * mix(0.75, 1, cara);
    const c = Math.cos(v - Math.PI / 2), s = Math.sin(v - Math.PI / 2), n = s < 0 ? 2 / 6 : 2 / 5;   // costados planos y capó casi plano; aristas más vivas (menos «juguete»)
    let x = w * Math.sign(c) * Math.pow(Math.abs(c), n), y = yc - h * Math.sign(s) * Math.pow(Math.abs(s), n);
    const alto = (y - yc) / h; x *= 1 - 0.06 * Math.max(0, alto) - 0.025 * Math.max(0, -alto);
    x += Math.sign(x) * 0.008 * Math.exp(-Math.pow((alto - 0.42) / 0.05, 2)); y += 0.012 * Math.exp(-Math.pow((alto - 0.6) / 0.08, 2)) * Math.abs(c);   // nervio lateral marcado
    return [x, y];
  };
  // ancho real de la chapa a la altura de la cintura (tabla precalculada): los cristales arrancan justo encima, sin sobresalir
  const WB = []; for (let i = 0; i <= 60; i++) { const z = P.G0 + (P.G1 - P.G0) * i / 60, y = lerpTab(P.TOP, z) - 0.03; let best = 0, bd = 9; for (let j = 0; j <= 240; j++) { const v = Math.PI * 0.5 + (j / 240 - 0.5) * Math.PI * 0.98, [x, yy] = seccion(z, v); const dd = Math.abs(yy - y); if (dd < bd) { bd = dd; best = Math.abs(x); } } WB.push(best); }
  const wbEn = (z) => { const f = cl((z - P.G0) / (P.G1 - P.G0)) * 60, i = Math.min(59, Math.floor(f)); return mix(WB[i], WB[i + 1], f - i); };
  const invernadero = (z, v, infl = 0) => {
    const yb = lerpTab(P.TOP, z) - 0.01, yr = lerpTab(P.ROOF, z), wb = wbEn(z) - 0.035, wt = Math.min(P.A / 2 - 0.23, wb - 0.1);
    const c = Math.cos(v), s = Math.sin(v), n = 2 / 6, ss = Math.pow(s, n), cc = Math.sign(c) * Math.pow(Math.abs(c), n);
    const d = Math.min(z - P.G0, P.G1 - z), k = cl(d / 0.12), y = mix(yb, yr, ss * k) + infl, w = mix(wb, wt, ss * k) + infl; return [-cc * w, y];
  };
  const anchoEn = (z, y) => { let best = 0, bd = 9; for (let j = 0; j <= 180; j++) { const v = Math.PI * 0.5 + (j / 180 - 0.5) * Math.PI * 0.98, [x, yy] = seccion(z, v); const dd = Math.abs(yy - y); if (dd < bd) { bd = dd; best = Math.abs(x); } } return best; };
  const caraZ = (x, y, s = -1) => { for (let d = 0; d < 0.5; d += 0.002) if (anchoEn(s * (LH - d), y) >= Math.abs(x)) return s * (LH - d); return s * (LH - 0.5); };
  const lateral = (z, y, s = 1) => { let best = 0, bd = 9; for (let j = 0; j <= 240; j++) { const v = Math.PI * (s > 0 ? 0.5 : 1.5) + (j / 240 - 0.5) * Math.PI * 0.95, [x, yy] = seccion(z, v); if (Math.sign(x) !== s) continue; const dd = Math.abs(yy - y); if (dd < bd) { bd = dd; best = x; } } return new THREE.Vector3(best, y, z); };
  const geoCasco = (nu, nv) => { const pos = [], idx = [];
    for (let i = 0; i <= nu; i++) { const z = -LH + P.L * i / nu; for (let j = 0; j <= nv; j++) { const [x, y] = seccion(z, 2 * Math.PI * j / nv); pos.push(x, y, z); } }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const geoInv = (filtro, infl = 0, nu = 120, nv = 60) => { const pos = [], idx = [], ok = [];
    for (let i = 0; i <= nu; i++) { const z = P.G0 + (P.G1 - P.G0) * i / nu; for (let j = 0; j <= nv; j++) { const v = Math.PI * j / nv, [x, y] = invernadero(z, v, infl); pos.push(x, y, z); ok.push(filtro(z, v)); } }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; if (ok[a] && ok[b] && ok[a + 1] && ok[b + 1]) idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  // parche que sigue la superficie del casco: rejilla fina en (z, v), se conservan los cuadros cuyo punto cumple filtro(x, y, z); desplazado infl por la normal
  const geoParche = (filtro, infl, z0, z1, nu = 260, nv = 1400) => { const pos = [], ok = [], idx = [];
    for (let i = 0; i <= nu; i++) { const z = z0 + (z1 - z0) * i / nu; for (let j = 0; j <= nv; j++) { const [x, y] = seccion(z, 2 * Math.PI * j / nv); pos.push(x, y, z); ok.push(filtro(x, y, z)); } }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; if (ok[a] && ok[b] && ok[a + 1] && ok[b + 1]) idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal; for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) + n.getX(k) * infl, p.getY(k) + n.getY(k) * infl, p.getZ(k) + n.getZ(k) * infl); return g; };
  const geos = {}, G = (k, f) => geos[k] ||= f();
  return FORMAS[nom] = { P, LH, seccion, invernadero, anchoEn, caraZ, lateral, geoCasco, geoInv, geoParche, G, lerpTab: (t, z) => lerpTab(P[t], z) };
}

// ---------------------------------------------------------------- texturas: matrícula sin caracteres legibles y placa L (V-13)
const TX = {};
function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function texMatricula(seed = 1) {
  return TX['mat' + seed] ||= (() => { const c = lienzo(256, 56), g = c.getContext('2d');
    g.fillStyle = '#ecebe6'; g.fillRect(0, 0, 256, 56); g.fillStyle = '#1f3f9a'; g.fillRect(0, 0, 22, 56);   // franja azul sin letras
    g.filter = 'blur(3.2px)'; g.fillStyle = 'rgba(25,25,28,0.55)'; let x = 34; for (let i = 0; i < 7; i++) { const w = 18 + ((seed * 7 + i * 13) % 5); g.fillRect(x, 13, w, 30); x += w + (i === 3 ? 18 : 8); }   // manchas difusas: no se lee nada
    g.filter = 'none'; g.strokeStyle = '#2a2a2a'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 253, 53);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })();
}
export function texL() {   // señal V-13: rectángulo verde con borde blanco y L blanca (19,5 × 15 cm). Es una señal, no un rótulo.
  return TX.L ||= (() => { const W = 390, H = 300, c = lienzo(W, H), g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.fillStyle = '#0f8a3c'; g.fillRect(14, 14, W - 28, H - 28);
    g.fillStyle = '#ffffff'; const x0 = W * 0.34, y0 = H * 0.17, tr = W * 0.12, alto = H * 0.66, ancho = W * 0.36; g.fillRect(x0, y0, tr, alto); g.fillRect(x0, y0 + alto - tr * 0.9, ancho, tr * 0.9);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
}

// ---------------------------------------------------------------- material fantasma (tu coche translúcido azulado: lo que NO hay que hacer)
export const FANT = () => MAT._fant ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { op: { value: 1 } },
  vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'uniform float op; varying vec3 vN; varying vec3 vV; void main(){ float e = 1.0 - abs(dot(normalize(vN), normalize(vV))); float f = 0.13 + 0.75 * pow(e, 2.2); gl_FragColor = vec4(mix(vec3(0.42,0.72,1.0), vec3(0.85,0.95,1.0), pow(e,3.0)) , f * op); }' });

// ---------------------------------------------------------------- rueda: neumático + llanta (lod 0 detalle, 1 medio)
const RCACHE = {};
function rueda(P, lod = 0, estilo = 0) {
  const k = P.R + '_' + lod + '_' + estilo; const g = new THREE.Group(), R = P.R, RL = R * 0.68, A = R * 0.66;
  const geo = RCACHE[k] ||= (() => { const prof = []; for (let i = 0; i <= 24; i++) { const a = -Math.PI / 2 + Math.PI * i / 24, bulto = Math.pow(Math.cos(a), 0.6); prof.push(new THREE.Vector2((i === 0 || i === 24) ? RL : RL + (R - RL) * (0.5 + 0.5 * bulto), A / 2 * Math.sin(a) * (0.92 + 0.08 * bulto))); }
    const neu = new THREE.LatheGeometry(prof, lod ? 36 : 64); neu.rotateZ(Math.PI / 2); return neu; })();
  g.add(new THREE.Mesh(geo, MAT.goma()));
  if (!lod) for (const x of [-0.25, 0.25]) { const s = new THREE.Mesh(new THREE.TorusGeometry(R - 0.002, 0.004, 6, 72), MAT.plastico(0x050505, 1)); s.rotation.y = Math.PI / 2; s.position.x = x * A; g.add(s); }
  const lp = []; for (let i = 0; i <= 8; i++) { const kk = i / 8; lp.push(new THREE.Vector2(mix(RL, 0.05, kk), mix(A * 0.42, A * 0.24, Math.pow(kk, 0.7)))); }
  const cara = new THREE.Mesh(new THREE.LatheGeometry(lp, lod ? 24 : 48), MAT.metal(0x2a2c30, 0.45)); cara.rotation.z = -Math.PI / 2; g.add(cara);
  const aro = new THREE.Mesh(new THREE.CylinderGeometry(RL, RL, A * 0.92, lod ? 24 : 48, 1, true), MAT.metal(0xb9bcc2, 0.25)); aro.rotation.z = Math.PI / 2; g.add(aro);
  const colR = estilo === 1 ? 0x2b2d31 : estilo === 2 ? 0x8d9096 : 0xc9ccd2, nR = estilo === 1 ? 6 : estilo === 2 ? 14 : 10;
  const radio = new THREE.BoxGeometry(0.02, RL * 0.78, estilo === 1 ? 0.05 : 0.028); radio.translate(0, RL * 0.59, 0);
  for (let i = 0; i < nR; i++) { const r = new THREE.Mesh(radio, MAT.metal(colR, 0.22)); r.position.x = A * 0.4; r.rotation.x = i / nR * Math.PI * 2; g.add(r); }
  const cubo = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.03, 32), MAT.metal(0xc0c3c9, 0.2)); cubo.rotation.z = Math.PI / 2; cubo.position.x = A * 0.45; g.add(cubo);
  if (!lod) { const disco = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.5, R * 0.5, 0.024, 40), MAT.metal(0x6b6e73, 0.4)); disco.rotation.z = Math.PI / 2; disco.position.x = -0.03; g.add(disco); }
  return sombras(g);
}

// ---------------------------------------------------------------- coche completo
// op: { modelo, color, lod (0/1/2), L (placa L), intermitente, conductor (fn), fantasma, sinInterior, semilla, llanta }
export function coche(op = {}) {
  const F = forma(op.modelo || 'compacto'), P = F.P, LH = F.LH, lod = op.lod ?? 0, g = new THREE.Group(), cuerpo = new THREE.Group(); g.add(cuerpo);
  const pint = MAT.pintura(op.color ?? 0x1e2a36), cromo = MAT.metal(0xd2d5da, 0.12), negroB = MAT.brillante(0x050506), negroM = MAT.plastico(0x0d0e10, 0.8);
  // luces propias de este coche (se encienden por separado)
  const L = { inter: new THREE.MeshStandardMaterial({ color: 0x3a2200, emissive: 0xff8a14, emissiveIntensity: 0, roughness: 0.3 }), interD: new THREE.MeshStandardMaterial({ color: 0x3a2200, emissive: 0xff8a14, emissiveIntensity: 0, roughness: 0.3 }),
    freno: new THREE.MeshStandardMaterial({ color: 0x3a0606, emissive: 0xff1208, emissiveIntensity: 0.9, roughness: 0.3 }),
    atras: new THREE.MeshStandardMaterial({ color: 0x9a9a9a, emissive: 0xfff4e6, emissiveIntensity: 0, roughness: 0.2 }),
    faro: new THREE.MeshStandardMaterial({ color: 0xaaaaaa, emissive: 0xf2f6ff, emissiveIntensity: 0.6, roughness: 0.2 }) };
  const lod2 = lod >= 2, nu = lod2 ? 90 : lod ? 140 : 200, nv = lod2 ? 48 : lod ? 80 : 120;
  // casco con pasos de rueda recortados en el sombreador
  const rA = P.R + 0.054, pintC = pint.clone(); pintC.side = THREE.DoubleSide;
  pintC.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('void main() {', `void main() {
      if (abs(vOP.x) > ${(P.A / 2 - 0.35).toFixed(3)} && (length(vec2(vOP.z - (${P.ejeD.toFixed(3)}), vOP.y - ${P.R.toFixed(3)})) < ${rA.toFixed(3)} || length(vec2(vOP.z - (${P.ejeT.toFixed(3)}), vOP.y - ${P.R.toFixed(3)})) < ${rA.toFixed(3)})) discard;
      if (vOP.z > ${(P.G0 + 0.06).toFixed(3)} && vOP.z < ${(P.G1 - 0.06).toFixed(3)} && abs(vOP.x) < ${(P.A / 2 - 0.13).toFixed(3)} && vOP.y > ${(P.yPiloto - 0.2).toFixed(3)}) discard;   // hueco del habitáculo (la tapa del casco no cubre el interior)`); };
  pintC.customProgramCacheKey = () => 'casco-' + (op.modelo || 'compacto');
  cuerpo.add(new THREE.Mesh(F.G('casco' + lod, () => F.geoCasco(nu, nv)), pintC));
  // (labios finos del paso de rueda eliminados: se veían como trazos de boli; el forro interior ya marca el arco)
  // invernadero: cristal + techo + montantes
  const T = P.techo, v0 = 0.62, inu = lod2 ? 60 : 120, inv = lod2 ? 30 : 60;
  const vidM = MAT._cr?.[op.cristal ?? 0.86] || ((MAT._cr ||= {})[op.cristal ?? 0.86] = new THREE.MeshPhysicalMaterial({ color: 0x0a0d11, roughness: 0.02, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.01, transparent: true, opacity: op.cristal ?? 0.86, envMapIntensity: 2.2, side: THREE.DoubleSide, depthWrite: false }));
  const vidrio = new THREE.Mesh(F.G('vid' + lod, () => F.geoInv(() => true, 0, inu, inv)), vidM); vidrio.renderOrder = 2; vidrio.castShadow = false; cuerpo.add(vidrio);
  cuerpo.add(new THREE.Mesh(F.G('techo' + lod, () => F.geoInv((z, v) => z > T[0] && z < T[1] && v > v0 && v < Math.PI - v0, 0.004, inu, inv)), pint));
  cuerpo.add(new THREE.Mesh(F.G('pA' + lod, () => F.geoInv((z, v) => ((v > 0.5 && v < 0.68) || (v < Math.PI - 0.5 && v > Math.PI - 0.68)) && z < P.pilarA, 0.004, inu, inv)), pint));
  cuerpo.add(new THREE.Mesh(F.G('pC' + lod, () => F.geoInv((z, v) => (v < 0.66 || v > Math.PI - 0.66) && z > P.pilarC, 0.004, inu, inv)), pint));
  cuerpo.add(new THREE.Mesh(F.G('pB' + lod, () => F.geoInv((z, v) => (v < 0.66 || v > Math.PI - 0.66) && Math.abs(z - P.pilarB) < 0.05, 0.003, inu, inv)), negroB));
  if (P.hatch) cuerpo.add(new THREE.Mesh(F.G('alet' + lod, () => F.geoInv((z, v) => z > T[1] - 0.06 && z < T[1] + 0.05 && v > 0.5 && v < Math.PI - 0.5, 0.012, inu, inv)), pint));   // alerón del portón
  const marcos = [];
  for (const s of [-1, 1]) {
    if (!lod2) { const cint = [], arr = []; for (let i = 0; i <= 30; i++) { const z = mix(P.pilarA - 0.04, P.pilarC + 0.02, i / 30), [x, y] = F.invernadero(z, s > 0 ? Math.PI : 0, 0.006); cint.push(new THREE.Vector3(x, y + 0.004, z));
        const [x2, y2] = F.invernadero(z, s > 0 ? Math.PI - 0.64 : 0.64, 0.006); arr.push(new THREE.Vector3(x2, y2, z)); }
      cuerpo.add(tubo(cint, 0.006, negroB, 60, 6), tubo(arr, 0.0045, negroB, 60, 6));
      for (const zj of P.puertas) { const pts = []; for (let i = 0; i <= 10; i++) { const y = mix(Math.abs(zj - P.ejeD) < 0.6 || Math.abs(zj - P.ejeT) < 0.6 ? P.R + 0.36 : 0.3, F.lerpTab('TOP', zj) - 0.02, i / 10); const p = F.lateral(zj, y, s); p.x += s * 0.0015; pts.push(p); } cuerpo.add(tubo(pts, 0.0016, MAT.plastico(0x050505, 0.9), 30, 4)); }
      for (const zt of P.tiradores) { const p = F.lateral(zt, F.lerpTab('TOP', zt) - 0.1, s); const t = caja(0.012, 0.022, 0.14, 0.008, pint); t.position.copy(p).add(new THREE.Vector3(s * 0.006, 0, 0)); cuerpo.add(t); } }
    // retrovisor exterior: carcasa pintada, espejo, intermitente
    const yE = F.lerpTab('TOP', P.espejoZ) + 0.04, base = F.lateral(P.espejoZ, yE - 0.05, s), esp = new THREE.Group(); esp.position.copy(base).add(new THREE.Vector3(s * 0.02, 0.08, 0.0)); esp.rotation.y = -s * 0.16; cuerpo.add(esp);
    // carcasa: cuerpo ancho (x) y bajo, con la cara delantera abombada hacia el morro y la luna mirando atrás, rodeada de un marco negro
    const cw = 0.24, ch = 0.135, cd = 0.075;
    const carc = caja(cw, ch, cd, 0.03, pint); carc.position.set(s * cw / 2, 0, 0.02); esp.add(carc);
    const domo = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), pint); domo.rotation.x = -Math.PI / 2; domo.scale.set(cw / 2 - 0.004, ch / 2 - 0.004, 0.065); domo.position.set(s * cw / 2, 0, -0.015); esp.add(domo);
    const marco = caja(cw - 0.012, ch - 0.012, 0.012, 0.022, negroM); marco.position.set(s * cw / 2, 0, 0.05); marco.rotation.y = s > 0 ? -0.3 : 0.07; marco.rotation.x = s > 0 ? -0.09 : -0.075; esp.add(marco);
    const luna = new THREE.Mesh(new THREE.PlaneGeometry(cw - 0.03, ch - 0.03), new THREE.MeshStandardMaterial({ color: 0x9aa2aa, metalness: 1, roughness: 0.0, envMapIntensity: 1.3 })); luna.position.set(s * cw / 2, 0, 0.063); luna.rotation.set(s > 0 ? -0.09 : -0.075, s > 0 ? -0.3 : 0.07, 0); esp.add(luna); /* luna orientada hacia el conductor */ esp.userData.luna = luna; esp.userData.centro = new THREE.Vector3(s * cw / 2, 0, 0.063);
    const pie = caja(0.06, 0.05, 0.16, 0.015, negroB); pie.position.set(-s * 0.005, -0.045, 0.02); esp.add(pie);   // pie triangular sobre la puerta
    const brazo = caja(0.07, 0.035, 0.05, 0.014, pint); brazo.position.set(s * 0.03, -0.035, 0.02); esp.add(brazo);
    const LI0 = s > 0 ? L.interD : L.inter; const inte = caja(0.1, 0.012, 0.03, 0.005, LI0); inte.position.set(s * (cw - 0.06), -ch / 2 + 0.012, -0.045); inte.rotation.y = -s * 0.25; esp.add(inte); marcos.push(esp);
  }
  // faros y pilotos integrados: parches sobre la propia chapa (cristal enrasado que envuelve la esquina) con tira LED y proyector dentro
  { const fy = P.faroY, A2 = P.A / 2, fr = -LH, tr = LH;
    const enFaro = (x, y, z, enc = 0) => { const t = Math.abs(x); if (t < 0.36 + enc || t > A2 + 0.05) return false; const k = (t - 0.36) / (A2 - 0.36), top = fy + 0.05 - 0.035 * k - enc * 0.6, bot = fy - 0.06 + 0.03 * k + enc * 0.6;
      return y > bot && y < top && z < fr + 0.16 + 0.3 * k - enc; };
    const vidF = new THREE.MeshPhysicalMaterial({ color: 0x0c0f13, roughness: 0.05, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02 });
    cuerpo.add(new THREE.Mesh(F.G('faro', () => F.geoParche((x, y, z) => enFaro(x, y, z), 0.0025, fr, fr + 0.55)), vidF));
    const refl = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 1, roughness: 0.18 });
    cuerpo.add(new THREE.Mesh(F.G('faroR', () => F.geoParche((x, y, z) => enFaro(x, y, z, 0.03) && y < fy + 0.0, 0.0012, fr, fr + 0.55)), refl));
    cuerpo.add(new THREE.Mesh(F.G('faroLed', () => F.geoParche((x, y, z) => enFaro(x, y, z, 0.012) && !enFaro(x, y, z, 0.022) && y > fy - 0.005, 0.0035, fr, fr + 0.55)), L.faro));
    // el intermitente delantero derecho usa su propio material
    const enPil = (x, y, z, enc = 0) => { const t = Math.abs(x), yp = P.yPiloto; if (t < 0.42 + enc || t > A2 + 0.05) return false; const k = (t - 0.42) / (A2 - 0.42);
      return y > yp - 0.055 + enc && y < yp + 0.045 - enc && z > tr - 0.12 - 0.22 * k + enc; };
    const vidP = new THREE.MeshPhysicalMaterial({ color: 0x3a0505, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, transmission: 0 });
    cuerpo.add(new THREE.Mesh(F.G('pil', () => F.geoParche((x, y, z) => enPil(x, y, z), 0.0025, tr - 0.5, tr)), vidP));
    cuerpo.add(new THREE.Mesh(F.G('pilF', () => F.geoParche((x, y, z) => enPil(x, y, z, 0.012) && y > P.yPiloto + 0.0, 0.0035, tr - 0.5, tr)), L.freno));
    cuerpo.add(new THREE.Mesh(F.G('pilA', () => F.geoParche((x, y, z) => enPil(x, y, z, 0.014) && y < P.yPiloto - 0.012 && Math.abs(x) < 0.58, 0.0035, tr - 0.5, tr)), L.atras));
    for (const s of [-1, 1]) { const mI = s > 0 ? L.interD : L.inter;
      cuerpo.add(new THREE.Mesh(F.G('pilI' + s, () => F.geoParche((x, y, z) => x * s > 0 && enPil(x, y, z, 0.014) && y < P.yPiloto - 0.012 && Math.abs(x) > 0.62, 0.0036, tr - 0.5, tr)), mI));
      cuerpo.add(new THREE.Mesh(F.G('faroI' + s, () => F.geoParche((x, y, z) => x * s > 0 && Math.abs(x) > A2 - 0.12 && enFaro(x, y, z, 0.01) && y < fy - 0.01, 0.0037, fr, fr + 0.55)), mI)); } }
  // parrilla y morro sin emblema
  const fz = F.caraZ(0.0, P.faroY - 0.14, -1) - 0.015;
  { const fy = P.faroY;   // parrilla y toma inferior: placas en rejilla (x, y) pegadas a la cara del morro (z = caraZ − holgura)
    const placa = (w0, w1, y0, y1, r, hol, nx = 28, ny = 8) => { const pos = [], idx = [];
      for (let j = 0; j <= ny; j++) { const y = mix(y0, y1, j / ny), w = mix(w0, w1, j / ny); for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, ex = Math.abs(u) > 1 - r ? (Math.abs(u) - (1 - r)) / r : 0, jj = Math.min(j / ny, 1 - j / ny) * 2, yy = y + (ex > 0 ? Math.sign(0.5 - j / ny) * (1 - Math.sqrt(1 - ex * ex)) * (y1 - y0) * 0.5 * (jj < 1 ? 1 : 0) * 0 : 0);
          const x = u * w; pos.push(x, yy, F.caraZ(x, yy, -1) - hol); } }
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    const panal = new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide });
    cuerpo.add(new THREE.Mesh(F.G('parrP', () => placa(0.3, 0.36, fy - 0.15, fy - 0.03, 0, 0.004)), panal));
    cuerpo.add(new THREE.Mesh(F.G('tomaP', () => placa(0.5, 0.56, fy - 0.4, fy - 0.31, 0, 0.004)), panal));
    if (!lod2) { const lam = MAT.metal(0x4a4d52, 0.3); for (let i = 0; i < 3; i++) { const yy = fy - 0.125 + i * 0.035; cuerpo.add(new THREE.Mesh(F.G('lamP' + i, () => placa(0.29, 0.29, yy - 0.004, yy + 0.004, 0, 0.007, 20, 1)), lam)); } } }
  // matrículas delantera y trasera (sin caracteres legibles)
  const mm = new THREE.MeshStandardMaterial({ map: texMatricula(op.semilla ?? 3), roughness: 0.5 });
  const pD = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.11), mm); pD.position.set(0, P.faroY - 0.24, F.caraZ(0, P.faroY - 0.24, -1) - 0.012); pD.rotation.y = Math.PI; cuerpo.add(pD);
  const yT = P.yPiloto - 0.27, pT = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.11), mm); pT.position.set(0, yT, F.caraZ(0, yT, 1) + 0.012); cuerpo.add(pT);
  const pTm = caja(0.56, 0.14, 0.02, 0.008, negroM); pTm.position.set(0, yT, F.caraZ(0, yT, 1) + 0.0); cuerpo.add(pTm);
  const pDm = pTm.clone(); pDm.position.set(0, P.faroY - 0.24, F.caraZ(0, P.faroY - 0.24, -1) - 0.0); cuerpo.add(pDm);
  // paragolpes: franja negra baja
  if (!lod2) for (const s of [-1, 1]) { const pts = []; for (let i = 0; i <= 16; i++) { const x = mix(-P.A / 2 + 0.2, P.A / 2 - 0.2, i / 16); pts.push(new THREE.Vector3(x, 0.3, s * (LH - (s > 0 ? 0.02 : 0.03)) * 0.999)); } }
  // forro de los pasos de rueda y bajos
  for (const za of [P.ejeD, P.ejeT]) for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(rA + 0.01, rA + 0.01, 0.3, 24, 1, true, Math.PI / 2 - 1.45, 2.9), new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.95, side: THREE.DoubleSide })); f.rotation.z = Math.PI / 2; f.position.set(s * (P.A / 2 - 0.15), P.R, za); cuerpo.add(f); }
  const bajos = caja(P.A - 0.6, 0.03, P.L - 0.9, 0.015, MAT.plastico(0x101113, 0.85)); bajos.position.set(0, P.sueloBajos + 0.015, 0); cuerpo.add(bajos);
  // interior oscuro mínimo (que no se vea vacío a través del cristal): asientos y salpicadero
  if (!op.sinInterior) { const tap = MAT.plastico(0x2a2b2f, 0.9);
    for (const x of [-0.38, 0.38]) { const r = caja(0.48, 0.55, 0.12, 0.05, tap); r.position.set(x, F.lerpTab('TOP', 0.3) + 0.02, 0.42); r.rotation.x = -0.2; cuerpo.add(r); const cab = caja(0.26, 0.16, 0.1, 0.05, tap); cab.position.set(x, F.lerpTab('TOP', 0.3) + 0.36, 0.5); cuerpo.add(cab); }
    const banq = caja(P.A - 0.55, 0.42, 0.14, 0.07, tap); banq.position.set(0, F.lerpTab('TOP', 1) - 0.02, Math.min(P.pilarC, 1.2) - 0.05); banq.rotation.x = -0.2; cuerpo.add(banq);
    for (const x of [-0.42, 0.42]) { const rc = caja(0.22, 0.13, 0.09, 0.045, tap); rc.position.set(x, F.lerpTab('TOP', 1) + 0.25, Math.min(P.pilarC, 1.2) + 0.0); cuerpo.add(rc); }   // reposacabezas traseros
    const salp = caja(P.A - 0.25, 0.2, 0.35, 0.06, tap); salp.position.set(0, F.lerpTab('TOP', P.G0) - 0.02, P.G0 + 0.28); cuerpo.add(salp); }
  // placa L (V-13) en la parte superior izquierda de la luna trasera, por fuera
  if (op.L) { const zl = P.G1 - (P.G1 - P.techo[1]) * 0.3, v = 0.95, [x, y] = F.invernadero(zl, v, 0.004), [xa, ya] = F.invernadero(zl - 0.02, v, 0.004), [xb, yb] = F.invernadero(zl, v + 0.02, 0.004);
    const a = new THREE.Vector3(xa - x, ya - y, -0.02), b = new THREE.Vector3(xb - x, yb - y, 0), n = new THREE.Vector3().crossVectors(b, a).normalize(); if (n.z < 0) n.negate();
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.195, 0.15), new THREE.MeshStandardMaterial({ map: texL(), roughness: 0.35 }));
    pl.position.set(x, y, zl).addScaledVector(n, 0.004); pl.up.set(0, 1, 0); pl.lookAt(pl.position.clone().add(n)); cuerpo.add(pl); g.userData.placaL = pl;
    // cara interior: vinilo visto a contraluz desde dentro (la L se ve invertida y algo apagada, como en la realidad)
    const tb = texL().clone(); tb.wrapS = THREE.RepeatWrapping; tb.repeat.x = -1; tb.offset.x = 1; tb.needsUpdate = true;
    const dorso = new THREE.Mesh(new THREE.PlaneGeometry(0.195, 0.15), new THREE.MeshBasicMaterial({ map: tb, color: 0xb8c4b8 })); dorso.rotation.y = Math.PI; dorso.position.z = -0.0015; pl.add(dorso); }
  // ruedas: pivote (dirección) → giro
  const ruedas = [];
  for (const [z, s] of [[P.ejeD, -1], [P.ejeD, 1], [P.ejeT, -1], [P.ejeT, 1]]) {
    const piv = new THREE.Group(); piv.position.set(s * (P.via / 2), P.R, z); g.add(piv); const giro = new THREE.Group(); piv.add(giro);
    const r = rueda(P, lod ? 1 : 0, op.llanta ?? 0); if (s < 0) r.rotation.y = Math.PI; giro.add(r); ruedas.push({ piv, giro, s });
  }
  sombras(g); vidrio.castShadow = false; vidrio.receiveShadow = false;
  if (op.fantasma) g.traverse(m => { if (m.isMesh) { m.material = FANT(); m.castShadow = false; m.receiveShadow = false; m.renderOrder = 5; } });
  // conductor (silueta con chaqueta, sin cara detallada)
  let conductor = null; if (op.conductor) { conductor = persona({ sentado: true, ropa: op.ropaConductor ?? 0x2c3038, pelo: op.pelo ?? 0x1c1612 }); conductor.grupo.position.set(-0.38, P.sueloBajos + 0.37 - 0.48, 0.32); cuerpo.add(conductor.grupo); }
  // API
  const api = { grupo: g, P, F, ruedas, luces: L, espejos: marcos, conductor, cuerpo,
    // e = estado de fisica (x, z del eje trasero, ψ, δ, giro[4]); el coche se coloca con su eje trasero en (x, z)
    poner(x, z, yaw, d = 0, giros = null) { const cx = x, cz = z; g.position.set(cx, 0, cz); g.rotation.y = yaw;
      const kap = Math.tan(d) / (P.ejeT - P.ejeD); const dI = Math.atan(kap * (P.ejeT - P.ejeD) / (1 + kap * P.via / 2)), dD = Math.atan(kap * (P.ejeT - P.ejeD) / (1 - kap * P.via / 2));   // Ackermann
      ruedas[0].piv.rotation.y = -dI; ruedas[1].piv.rotation.y = -dD;
      if (giros) for (let i = 0; i < 4; i++) ruedas[i].giro.rotation.x = -giros[i]; },
    // coloca con el eje trasero en (xe, ze) y rumbo ψ (convención de fisica.mjs)
    ponerEje(e) { const s = Math.sin(e.psi), c = Math.cos(e.psi), cx = e.x + s * P.ejeT, cz = e.z - c * P.ejeT;   // el eje trasero está en z local = ejeT
      this.poner(cx, cz, -e.psi, e.d || 0, e.giro ? [e.giro[0], e.giro[1], e.giro[2], e.giro[3]] : null); },
    luz(k, i) { L[k].emissiveIntensity = i; },
  };
  return api;
}

// ---------------------------------------------------------------- persona sencilla y creíble (sin cara detallada): sentada o de pie
// Volúmenes redondeados (cápsulas), ropa por zonas. Devuelve articulaciones para animar: cabeza, brazos (hombro, codo), torso.
export function persona(op = {}) {
  const g = new THREE.Group(), piel = MAT.piel(), ropa = MAT.plastico(op.ropa ?? 0x3b4a5c, 0.92), pant = MAT.plastico(op.pantalon ?? 0x24272d, 0.9), pelo = MAT.plastico(op.pelo ?? 0x2a1d14, 0.75);
  const esc = op.escala ?? 1, sent = !!op.sentado; g.scale.setScalar(esc);
  const cadera = new THREE.Group(); cadera.position.y = sent ? 0.48 : 0.95; g.add(cadera);
  const torso = new THREE.Group(); cadera.add(torso);
  const tr = hueso(new THREE.Vector3(0, 0.06, 0), new THREE.Vector3(0, 0.44, 0), 0.15, 0.17, ropa, 18); tr.scale.set(1.12, 1, 0.72); torso.add(tr);
  const hombros = hueso(new THREE.Vector3(-0.17, 0.46, 0), new THREE.Vector3(0.17, 0.46, 0), 0.075, 0.075, ropa, 14); torso.add(hombros);
  const cuello = hueso(new THREE.Vector3(0, 0.5, 0), new THREE.Vector3(0, 0.6, 0.01), 0.048, 0.045, piel, 12); torso.add(cuello);
  const cab = new THREE.Group(); cab.position.set(0, 0.6, 0.01); torso.add(cab);
  const craneo = new THREE.Mesh(new THREE.SphereGeometry(0.098, 24, 18), piel); craneo.scale.set(0.9, 1.08, 1.0); craneo.position.y = 0.1; cab.add(craneo);
  const pel = new THREE.Mesh(new THREE.SphereGeometry(0.103, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.55), pelo); pel.scale.set(0.92, 1.1, 1.05); pel.position.set(0, 0.11, 0.008); pel.rotation.x = 0.25; cab.add(pel);
  const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), piel); nariz.scale.set(0.8, 1, 1.2); nariz.position.set(0, 0.09, -0.098); cab.add(nariz);
  for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), piel); o.position.set(s * 0.093, 0.1, 0.0); cab.add(o); }
  // brazos: hombro → codo → mano
  const brazos = [];
  for (const s of [-1, 1]) {
    const hom = new THREE.Group(); hom.position.set(s * 0.2, 0.45, 0); torso.add(hom);
    const sup = hueso(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.28, 0), 0.055, 0.047, ropa, 12); hom.add(sup);
    const codo = new THREE.Group(); codo.position.y = -0.28; hom.add(codo);
    const ant = hueso(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.24, 0), 0.045, 0.038, ropa, 12); codo.add(ant);
    const mano = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 10), piel); mano.scale.set(0.75, 1.25, 0.5); mano.position.y = -0.28; codo.add(mano);
    brazos.push({ hom, codo, mano, s });
  }
  // piernas
  const piernas = [];
  for (const s of [-1, 1]) {
    const cad = new THREE.Group(); cad.position.set(s * 0.095, 0, 0); cadera.add(cad);
    const mus = hueso(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.44, 0), 0.075, 0.058, pant, 12); cad.add(mus);
    const rod = new THREE.Group(); rod.position.y = -0.44; cad.add(rod);
    const esp = hueso(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.42, 0), 0.055, 0.042, pant, 12); rod.add(esp);
    const pie = caja(0.09, 0.07, 0.24, 0.03, MAT.plastico(op.zapato ?? 0x1a1a1a, 0.6)); pie.position.set(0, -0.46, -0.06); rod.add(pie);
    piernas.push({ cad, rod, s });
  }
  if (sent) for (const p of piernas) { p.cad.rotation.x = 1.42; p.rod.rotation.x = -0.6; }   // sentado al volante: espinillas inclinadas hacia los pedales, pies en el suelo del coche
  for (const b of brazos) { b.hom.rotation.z = b.s * 0.12; }
  sombras(g);
  return { grupo: g, cadera, torso, cab, brazos, piernas, ropa };
}
