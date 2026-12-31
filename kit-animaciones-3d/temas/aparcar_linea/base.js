// APARCAR EN LÍNEA · base común (copia de freno_mano): renderizador offline, texturas procedurales horneadas una vez, materiales y utilidades.
// Todo a escala real (metros). Sin requestAnimationFrame: cada fotograma se pinta para un tiempo t dado.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export { THREE, RoundedBoxGeometry };

// ---------------------------------------------------------------- aleatorio con semilla y ruido
export function rng(seed = 1) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const h2 = (x, y, s) => { let n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
export function ruido(x, y, s = 0) {   // value noise suave, periódico no
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h2(xi, yi, s), b = h2(xi + 1, yi, s), c = h2(xi, yi + 1, s), d = h2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, y, s = 0, o = 4) => { let a = 0, w = 0.5, f = 1; for (let i = 0; i < o; i++) { a += w * ruido(x * f, y * f, s + i * 13); f *= 2.03; w *= 0.5; } return a; };
export const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a, b, k) => a + (b - a) * k;
export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// ---------------------------------------------------------------- texturas horneadas (canvas → CanvasTexture), cacheadas
const CACHE = {};
function lienzo(n) { const c = document.createElement('canvas'); c.width = c.height = n; return c; }
// mapa de alturas → mapa de normales
function normalDesdeAltura(alt, n, fuerza) {
  const c = lienzo(n), g = c.getContext('2d'), im = g.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, dx = (alt[y * n + ((x + 1) % n)] - alt[y * n + ((x - 1 + n) % n)]) * fuerza, dy = (alt[((y + 1) % n) * n + x] - alt[((y - 1 + n) % n) * n + x]) * fuerza;
    const l = Math.hypot(dx, dy, 1); im.data[i * 4] = (-dx / l * 0.5 + 0.5) * 255; im.data[i * 4 + 1] = (dy / l * 0.5 + 0.5) * 255; im.data[i * 4 + 2] = (1 / l * 0.5 + 0.5) * 255; im.data[i * 4 + 3] = 255;
  }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function alturas(n, f) { const a = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) a[y * n + x] = f(x / n, y / n); return a; }
function gris(n, f, srgb = false) {
  const c = lienzo(n), g = c.getContext('2d'), im = g.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = f(x / n, y / n), i = (y * n + x) * 4; const r = Array.isArray(v) ? v : [v, v, v]; im.data[i] = r[0] * 255; im.data[i + 1] = r[1] * 255; im.data[i + 2] = r[2] * 255; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
// periódico: ruido sobre toro para que repita sin costura
// ruido periódico (la textura se repite sin costura): mezcla bilineal de cuatro copias desplazadas una vuelta
const per = (u, v, esc, s, o = 4) => { const f = (x, y) => fbm(x * esc + 17.3, y * esc + 5.1, s, o); return f(u, v) * (1 - u) * (1 - v) + f(u - 1, v) * u * (1 - v) + f(u, v - 1) * (1 - u) * v + f(u - 1, v - 1) * u * v; };
export const TEX = {
  cueroN: () => CACHE.cueroN ||= normalDesdeAltura(alturas(256, (u, v) => { const c = per(u, v, 48, 3, 3); return Math.pow(Math.abs(c - 0.5) * 2, 0.6) * 0.6 + per(u, v, 160, 7, 2) * 0.4; }), 256, 3.0),
  pielN: () => CACHE.pielN ||= normalDesdeAltura(alturas(256, (u, v) => per(u, v, 90, 11, 3) * 0.7 + per(u, v, 260, 12, 2) * 0.3), 256, 1.2),
  plasticoN: () => CACHE.plasticoN ||= normalDesdeAltura(alturas(256, (u, v) => per(u, v, 220, 21, 2)), 256, 0.8),
  telaN: () => CACHE.telaN ||= normalDesdeAltura(alturas(256, (u, v) => 0.5 + 0.25 * Math.sin(u * Math.PI * 2 * 64) * Math.sin(v * Math.PI * 2 * 64) + 0.25 * per(u, v, 120, 31, 2)), 256, 2.0),
  hormigon: () => CACHE.hormigon ||= gris(512, (u, v) => { const b = 0.34 + 0.16 * per(u, v, 6, 41, 5) + 0.06 * per(u, v, 60, 42, 2); return [b, b * 0.99, b * 0.97]; }, true),
  hormigonR: () => CACHE.hormigonR ||= gris(256, (u, v) => 0.25 + 0.35 * per(u, v, 8, 43, 4)),
  asfalto: () => CACHE.asfalto ||= gris(512, (u, v) => { const b = 0.07 + 0.05 * per(u, v, 120, 51, 3) + (h2(u * 512, v * 512, 5) > 0.985 ? 0.12 : 0); return [b, b, b * 1.04]; }, true),
  asfaltoN: () => CACHE.asfaltoN ||= normalDesdeAltura(alturas(256, (u, v) => per(u, v, 140, 52, 3)), 256, 2.5),
  ladrillo: () => CACHE.ladrillo ||= gris(512, (u, v) => {   // ladrillo visto con llagas de mortero
    const fil = Math.floor(v * 16), uu = u * 8 + (fil % 2) * 0.5, fu = uu - Math.floor(uu), fv = v * 16 - fil, mort = fu < 0.05 || fv < 0.1;
    if (mort) return [0.42, 0.40, 0.37]; const k = 0.75 + 0.25 * h2(Math.floor(uu), fil, 9), n = per(u, v, 70, 61, 2) * 0.2;
    return [0.46 * k + n * 0.3, 0.22 * k + n * 0.15, 0.15 * k + n * 0.1]; }, true),
  ladrilloN: () => CACHE.ladrilloN ||= normalDesdeAltura(alturas(256, (u, v) => { const fil = Math.floor(v * 16), uu = u * 8 + (fil % 2) * 0.5, fu = uu - Math.floor(uu), fv = v * 16 - fil; return (fu < 0.05 || fv < 0.1 ? 0 : 1) * 0.8 + per(u, v, 90, 62, 2) * 0.2; }), 256, 4),
  polvoSprite: () => CACHE.polvo ||= (() => { const c = lienzo(64), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(),
};

// ---------------------------------------------------------------- materiales (compartidos)
const MCACHE = {};
export const MAT = {
  cuero: (col = 0x141414, rep = 6) => { const k = 'cuero' + col + rep; if (MCACHE[k]) return MCACHE[k]; const n = TEX.cueroN().clone(); n.repeat.set(rep, rep); n.needsUpdate = true;
    return MCACHE[k] = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.55, normalMap: n, normalScale: new THREE.Vector2(0.5, 0.5), sheen: 0.4, sheenRoughness: 0.6, sheenColor: 0x303030, clearcoat: 0.15, clearcoatRoughness: 0.5 }); },
  plastico: (col = 0x23252a, rough = 0.7) => { const k = 'pl' + col + rough; if (MCACHE[k]) return MCACHE[k]; const n = TEX.plasticoN().clone(); n.repeat.set(8, 8); n.needsUpdate = true;
    return MCACHE[k] = new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: 0, normalMap: n, normalScale: new THREE.Vector2(0.25, 0.25) }); },
  brillante: (col = 0x0a0a0c) => MCACHE['br' + col] ||= new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }),
  metal: (col = 0x9a9ca0, rough = 0.35) => MCACHE['me' + col + rough] ||= new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: 1 }),
  hierro: () => MCACHE.hierro ||= new THREE.MeshStandardMaterial({ color: 0x5a5550, roughness: 0.6, metalness: 0.85 }),
  oxido: () => MCACHE.oxido ||= new THREE.MeshStandardMaterial({ color: 0x5b3a26, roughness: 0.9, metalness: 0.2 }),
  goma: () => MCACHE.goma ||= new THREE.MeshStandardMaterial({ color: 0x111112, roughness: 0.92 }),
  piel: () => MCACHE.piel ||= (() => { const n = TEX.pielN().clone(); n.repeat.set(3, 3); n.needsUpdate = true;
    return new THREE.MeshPhysicalMaterial({ color: 0xc58c6a, roughness: 0.48, normalMap: n, normalScale: new THREE.Vector2(0.35, 0.35), sheen: 0.5, sheenColor: 0xff9a80, sheenRoughness: 0.5, clearcoat: 0.08, clearcoatRoughness: 0.6 }); })(),
  una: () => MCACHE.una ||= new THREE.MeshPhysicalMaterial({ color: 0xe8b8a8, roughness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
  sudadera: () => MCACHE.sud ||= (() => { const n = TEX.telaN().clone(); n.repeat.set(10, 10); n.needsUpdate = true;
    return new THREE.MeshPhysicalMaterial({ color: 0x6d7076, roughness: 0.95, normalMap: n, normalScale: new THREE.Vector2(0.6, 0.6), sheen: 0.8, sheenRoughness: 0.8, sheenColor: 0x9a9ea6 }); })(),
  pintura: (col) => MCACHE['pin' + col] ||= new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.42, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.025 }),   // base de color saturada + barniz nítido (sin velo lechoso)
  cristal: () => MCACHE.cristal ||= new THREE.MeshPhysicalMaterial({ color: 0x0b0f14, roughness: 0.05, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.85 }),
  // rayos X: solo el borde (fresnel) brilla, aditivo y sin escribir profundidad: la carcasa se ve como un fantasma
  rayos: (col = 0x7fd8ff, i = 1, p = 2.2) => MCACHE['rx' + col + i + p] ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
    uniforms: { c: { value: new THREE.Color(col) }, i: { value: i }, p: { value: p } }, depthFunc: THREE.LessEqualDepth,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 c; uniform float i; uniform float p; varying vec3 vN; varying vec3 vV; void main(){ float e = 1.0 - abs(dot(normalize(vN), normalize(vV))); float f = smoothstep(0.45, 1.0, e) * pow(e, p * 0.5); gl_FragColor = vec4(c * (0.01 + f) * i, 1.0); }' }),
  emisivo: (col, i = 1) => MCACHE['em' + col + i] ||= new THREE.MeshStandardMaterial({ color: 0x000000, emissive: col, emissiveIntensity: i }),
};

// ---------------------------------------------------------------- utilidades de geometría
export const caja = (w, h, d, r, mat, seg = 3) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)), mat);
// cápsula entre dos puntos (radio r0 → r1)
const UP = new THREE.Vector3(0, 1, 0);
export function hueso(a, b, r0, r1, mat, seg = 16) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = new THREE.Group(), cil = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, L, seg, 1, true), mat);
  const s0 = new THREE.Mesh(new THREE.SphereGeometry(r0, seg, Math.max(8, seg / 2)), mat), s1 = new THREE.Mesh(new THREE.SphereGeometry(r1, seg, Math.max(8, seg / 2)), mat);
  cil.position.y = L / 2; s1.position.y = L; g.add(cil, s0, s1); g.position.copy(a); g.quaternion.setFromUnitVectors(UP, d.normalize());
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g;
}
export function tubo(puntos, r, mat, seg = 120, rad = 10, cerrado = false) {
  const c = new THREE.CatmullRomCurve3(puntos, cerrado, 'centripetal'), m = new THREE.Mesh(new THREE.TubeGeometry(c, seg, r, rad, cerrado), mat);
  m.castShadow = true; m.receiveShadow = true; m.userData.curva = c; return m;
}
// pasa un objeto a rayos X (todas sus mallas con el material fantasma; sin sombras)
// pre-paso de profundidad: solo se ve la superficie más cercana de cada fantasma (sin anillos internos de las piezas solapadas)
const SOLO_PROF = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true });
export function aRayos(o, col, i, p) { const ms = []; o.traverse(m => { if (m.isInstancedMesh) m.visible = false; else if (m.isMesh && !m.userData.prof) ms.push(m); });
  for (const m of ms) { m.material = MAT.rayos(col, i, p); m.castShadow = m.receiveShadow = false; m.renderOrder = 3;
    const d = new THREE.Mesh(m.geometry, SOLO_PROF); d.userData.prof = true; d.renderOrder = 1; m.add(d); }
  return o; }
// alterna un objeto entre su aspecto normal y rayos X (sin perder el original): devuelve fija(true|false)
export function conmutable(o, col, i, p) { const ms = []; o.traverse(m => { if (m.isMesh && !m.userData.prof) ms.push(m); });
  const rx = MAT.rayos(col, i, p), pre = ms.map(m => { const d = new THREE.Mesh(m.geometry, SOLO_PROF); d.userData.prof = true; d.renderOrder = 1; d.visible = false; m.add(d); return d; });
  const orig = ms.map(m => [m.material, m.castShadow, m.renderOrder]);
  return (on) => ms.forEach((m, k) => { m.material = on ? rx : orig[k][0]; m.castShadow = on ? false : orig[k][1]; m.renderOrder = on ? 3 : orig[k][2]; pre[k].visible = on; }); }
export function sombras(o, cast = true, rec = true) { o.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = rec; } }); return o; }

// polvo en suspensión iluminado (Points deterministas que derivan con t)
export function polvo(n, caja3, seed = 7, tam = 0.004, col = 0xffd9a8, op = 0.5) {
  const r = rng(seed), p = new Float32Array(n * 3), base = [];
  for (let i = 0; i < n; i++) base.push([r(), r(), r(), r() * 6.28, 0.2 + r()]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.PointsMaterial({ size: tam, map: TEX.polvoSprite(), transparent: true, opacity: op, depthWrite: false, color: col, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false;
  pts.userData.t = (t) => { const [x0, y0, z0, x1, y1, z1] = caja3; for (let i = 0; i < n; i++) { const [a, b, c, f, v] = base[i];
    p[i * 3] = x0 + (x1 - x0) * ((a + 0.01 * t * v + 0.004 * Math.sin(t * v + f)) % 1); p[i * 3 + 1] = y0 + (y1 - y0) * ((b + 1 - (0.006 * t * v) % 1) % 1); p[i * 3 + 2] = z0 + (z1 - z0) * ((c + 0.003 * Math.cos(t * 0.7 * v + f) + 1) % 1); }
    g.attributes.position.needsUpdate = true; };
  return pts;
}

// ---------------------------------------------------------------- renderizador offline
export class Render {
  constructor(W = 720, H = 1280, ss = 1) {
    this.W = W; this.H = H; this.ss = ss;
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setSize(Math.round(W * ss), Math.round(H * ss), false);
    r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1; r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.salida = document.createElement('canvas'); this.salida.width = W; this.salida.height = H; this.g2 = this.salida.getContext('2d');
    this.g2.imageSmoothingEnabled = true; this.g2.imageSmoothingQuality = 'high';
  }
  entorno(scene, intensidad = 0.3) { const pm = new THREE.PMREMGenerator(this.r); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = intensidad; pm.dispose(); }
  entornoEscena(scene, intensidad = 1) { const pm = new THREE.PMREMGenerator(this.r); scene.environment = pm.fromScene(scene, 0.02).texture; scene.environmentIntensity = intensidad; pm.dispose(); }
  post(scene, cam, bloom = { s: 0.35, r: 0.4, u: 0.85 }) {
    const c = this.comp = new EffectComposer(this.r); c.setPixelRatio(1); c.setSize(Math.round(this.W * this.ss), Math.round(this.H * this.ss));
    c.addPass(new RenderPass(scene, cam)); if (bloom) c.addPass(this.bloom = new UnrealBloomPass(new THREE.Vector2(this.W * this.ss / 2, this.H * this.ss / 2), bloom.s, bloom.r, bloom.u)); c.addPass(new OutputPass());
  }
  pintar() { this.comp.render(); if (this.ss === 1) return this.r.domElement.toDataURL('image/png');
    this.g2.drawImage(this.r.domElement, 0, 0, this.W, this.H); return this.salida.toDataURL('image/png'); }
}
