// APARCAR EN LÍNEA · la calle (escala real, metros). x a la derecha (hacia la fila de aparcamiento y la terraza), z a lo largo, circulación hacia -z.
// Calzada de x = -2,5 a 5,6 (carril de 3,5 m de 0 a 3,5; fila de aparcamiento de 3,5 al bordillo; a la izquierda franja auxiliar de 2,5 m).
// Bordillo de granito de 15 cm; aceras de baldosa; edificios de 4–5 plantas con balcones; plátanos en alcorque; farolas; paso de cebra al
// fondo; terraza de bar con mesas, sombrillas y gente. Tarde soleada: sol bajo casi a lo largo de la calle (sombras largas).
import { THREE, MAT, caja, hueso, tubo, sombras, rng, fbm, mix, cl, sm } from './base.js';
import { CALLE } from './fisica.mjs';
import { persona, coche } from './carro.js';

const TXC = {};
const en = (m, x, y, z) => { m.position.set(x, y, z); return m; };
function lienzo(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function pix(n, f, srgb = true) { const c = lienzo(n), g = c.getContext('2d'), im = g.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = f(x / n, y / n, x, y), i = (y * n + x) * 4, r = Array.isArray(v) ? v : [v, v, v, 1]; im.data[i] = cl(r[0]) * 255; im.data[i + 1] = cl(r[1]) * 255; im.data[i + 2] = cl(r[2]) * 255; im.data[i + 3] = (r[3] ?? 1) * 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function normalDe(n, h, fuerza) { const a = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) a[y * n + x] = h(x / n, y / n);
  return pix(n, (u, v, x, y) => { const dx = (a[y * n + (x + 1) % n] - a[y * n + (x - 1 + n) % n]) * fuerza, dy = (a[((y + 1) % n) * n + x] - a[((y - 1 + n) % n) * n + x]) * fuerza, l = Math.hypot(dx, dy, 1); return [-dx / l * 0.5 + 0.5, dy / l * 0.5 + 0.5, 1 / l * 0.5 + 0.5, 1]; }, false); }
const per = (u, v, e, s, o = 4) => { const f = (x, y) => fbm(x * e + 17.3, y * e + 5.1, s, o); return f(u, v) * (1 - u) * (1 - v) + f(u - 1, v) * u * (1 - v) + f(u, v - 1) * (1 - u) * v + f(u - 1, v - 1) * u * v; };
const h2 = (x, y, s) => { const k = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return k - Math.floor(k); };

export const TX = {
  asfalto: () => TXC.asf ||= pix(512, (u, v, x, y) => { const b = 0.16 + 0.07 * per(u, v, 90, 51, 3) + (h2(x, y, 5) > 0.975 ? 0.1 * h2(x, y, 6) : 0) - (h2(x, y, 7) > 0.99 ? 0.06 : 0); return [b, b * 0.99, b * 1.03]; }),
  asfaltoN: () => TXC.asfN ||= normalDe(512, (u, v) => { const x = Math.floor(u * 512), y = Math.floor(v * 512); return 0.55 * h2(x, y, 3) + 0.3 * h2(x >> 1, y >> 1, 4) + 0.08 * per(u, v, 40, 52, 2); }, 1.2),   // árido fino de grano (sin ondas de baja frecuencia: no parece agua)
  baldosa: () => TXC.bal ||= pix(512, (u, v) => { const n = 4, fu = u * n, fv = v * n, iu = Math.floor(fu), iv = Math.floor(fv), du = fu - iu, dv = fv - iv, jun = Math.min(du, dv, 1 - du, 1 - dv) < 0.025;
    const k = 0.92 + 0.1 * h2(iu, iv, 3), tac = 0.03 * Math.cos(du * Math.PI * 6) * Math.cos(dv * Math.PI * 6), b = jun ? 0.36 : (0.62 + tac) * k + 0.05 * per(u, v, 40, 9, 3) - 0.04; return [b * 1.0, b * 0.97, b * 0.93]; }),
  baldosaN: () => TXC.balN ||= normalDe(256, (u, v) => { const n = 4, du = u * n % 1, dv = v * n % 1; return (Math.min(du, dv, 1 - du, 1 - dv) < 0.03 ? 0 : 1) * 0.6 + 0.15 * Math.cos(du * Math.PI * 6) * Math.cos(dv * Math.PI * 6) + 0.1 * per(u, v, 60, 4, 2); }, 4),
  granito: () => TXC.gra ||= pix(256, (u, v, x, y) => { const r = h2(x, y, 11), b = 0.55 + 0.12 * per(u, v, 30, 12, 2) + (r > 0.9 ? -0.25 : r > 0.75 ? 0.12 : 0); return [b, b * 0.98, b * 0.97]; }),
  revoco: () => TXC.rev ||= pix(512, (u, v, x, y) => { const b = 0.86 + 0.08 * per(u, v, 14, 31, 4) + 0.05 * (h2(x, y, 2) - 0.5) - 0.06 * Math.pow(per(u, v, 3, 33, 3), 3); return [b, b, b]; }),
  revocoN: () => TXC.revN ||= normalDe(256, (u, v) => per(u, v, 70, 35, 3), 1.5),
  barandilla: () => TXC.bar ||= pix(256, (u, v) => { const bar = (u * 18) % 1 < 0.16, pas = v < 0.06 || (v > 0.9 && v < 0.96) || (v > 0.12 && v < 0.15); return bar || pas ? [0.1, 0.1, 0.11, 1] : [0, 0, 0, 0]; }),
  persiana: () => TXC.per ||= pix(128, (u, v) => { const l = (v * 40) % 1, b = 0.78 + 0.14 * Math.sin(l * Math.PI) - (l < 0.08 ? 0.25 : 0); return [b, b, b]; }),
  persianaMet: () => TXC.pm ||= pix(128, (u, v) => { const l = (v * 18) % 1, b = 0.55 + 0.2 * Math.sin(l * Math.PI) - (l < 0.1 ? 0.2 : 0) + 0.05 * per(u, v, 8, 2, 2); return [b, b * 1.0, b * 1.02]; }),
  hoja: () => TXC.hoja ||= (() => { const c = lienzo(256), g = c.getContext('2d'), r = rng(31);   // racimo de hojas palmeadas (plátano de sombra)
    for (let i = 0; i < 38; i++) { const x = 40 + r() * 176, y = 40 + r() * 176, s = 16 + r() * 14, a = r() * 6.28, k = 0.6 + r() * 0.5; g.save(); g.translate(x, y); g.rotate(a);
      const gr = g.createLinearGradient(0, -s, 0, s); gr.addColorStop(0, `rgb(${Math.round(96 * k)},${Math.round(138 * k)},${Math.round(52 * k)})`); gr.addColorStop(1, `rgb(${Math.round(52 * k)},${Math.round(86 * k)},${Math.round(30 * k)})`); g.fillStyle = gr;
      g.beginPath(); const lob = [[0, -1], [0.35, -0.55], [0.95, -0.6], [0.6, -0.1], [0.9, 0.35], [0.3, 0.3], [0, 0.85], [-0.3, 0.3], [-0.9, 0.35], [-0.6, -0.1], [-0.95, -0.6], [-0.35, -0.55]];
      lob.forEach(([u, v], j) => { const px = u * s, py = v * s; j ? g.lineTo(px, py) : g.moveTo(px, py); }); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(30,45,15,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0.85 * s); g.lineTo(0, -0.9 * s); g.moveTo(0, 0); g.lineTo(0.8 * s, -0.5 * s); g.moveTo(0, 0); g.lineTo(-0.8 * s, -0.5 * s); g.stroke(); g.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })(),
  corteza: () => TXC.cor ||= pix(256, (u, v) => { const m = per(u, v * 0.5, 6, 71, 3), b = m > 0.55 ? [0.72, 0.7, 0.6] : m > 0.45 ? [0.55, 0.53, 0.42] : [0.42, 0.4, 0.33]; const n = 0.06 * per(u, v, 40, 72, 2); return [b[0] + n, b[1] + n, b[2] + n]; }),
  pintura: () => TXC.pin ||= pix(256, (u, v) => { const w = per(u, v, 20, 81, 3); const a = w > 0.62 ? 0.35 : 0.95; return [0.93, 0.93, 0.9, a]; }),
  lona: () => TXC.lona ||= pix(256, (u, v) => { const b = 0.92 + 0.04 * Math.sin(u * 160) * Math.sin(v * 160) + 0.03 * per(u, v, 10, 90, 2); return [b, b * 0.96, b * 0.86]; }),
};

// ---------------------------------------------------------------- cielo y luz
export function cielo(scene, rnd, sol) {
  const geo = new THREE.SphereGeometry(400, 48, 24), mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { s: { value: sol.clone().normalize() } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `uniform vec3 s; varying vec3 vD; void main(){ float h = max(vD.y, 0.0); vec3 top = vec3(0.26,0.45,0.78), hor = vec3(0.86,0.84,0.8), c = mix(hor, top, pow(h, 0.55));
      float d = max(dot(vD, s), 0.0); c += vec3(1.0,0.72,0.42) * pow(d, 8.0) * 0.45 + vec3(1.0,0.9,0.75) * pow(d, 600.0) * 6.0; c = mix(c, vec3(0.5,0.48,0.46), smoothstep(0.0,-0.1,vD.y)); gl_FragColor = vec4(c, 1.0); }` });
  const m = new THREE.Mesh(geo, mat); m.renderOrder = -10; m.frustumCulled = false; scene.add(m);
  // entorno para reflejos: el mismo cielo + bloques de fachada (los coches reflejan la calle)
  const env = new THREE.Scene(); env.add(new THREE.Mesh(geo, mat.clone()));
  for (const x of [13, -8.5]) { const b = new THREE.Mesh(new THREE.BoxGeometry(6, 16, 260), new THREE.MeshBasicMaterial({ color: 0xb59a7e })); b.position.set(x, 8, 0); env.add(b); }   // fachadas continuas: reflejo limpio, sin manchas
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshBasicMaterial({ color: 0x2a2a2c })); suelo.rotation.x = -Math.PI / 2; suelo.position.y = -1.4; env.add(suelo);   // por debajo del punto de captura: los bajos reflejan asfalto oscuro, no cielo
  const pm = new THREE.PMREMGenerator(rnd.r); scene.environment = pm.fromScene(env, 0.03, 0.1, 400).texture; scene.environmentIntensity = 0.55; pm.dispose();
}
export const SOL = new THREE.Vector3(-0.2, 0.36, 0.91).normalize();   // sol de tarde, bajo (≈ 21°), casi a lo largo de la calle, desde +z y algo a la izquierda
export function luces(scene, op = {}) {
  const hemi = new THREE.HemisphereLight(0xbcd2ff, 0x5a5048, 0.32); scene.add(hemi);
  const sol = new THREE.DirectionalLight(0xffe0b4, 4.6); sol.position.copy(SOL).multiplyScalar(60); sol.castShadow = true;
  const S = op.sombra ?? { x: 0, z: 0, r: 22, mapa: 2048 }; sol.shadow.mapSize.set(S.mapa, S.mapa); const c = sol.shadow.camera; c.left = -S.r; c.right = S.r; c.top = S.r; c.bottom = -S.r; c.near = 1; c.far = 160;
  sol.shadow.bias = -0.0015; sol.shadow.normalBias = 0.09; sol.shadow.radius = 2.5; sol.target.position.set(S.x, 0, S.z); sol.position.add(sol.target.position); scene.add(sol, sol.target);
  return { hemi, sol, apuntar(x, z) { sol.target.position.set(x, 0, z); sol.position.copy(SOL).multiplyScalar(60).add(sol.target.position); } };
}

// ---------------------------------------------------------------- suelo: calzada, marcas, bordillos, aceras, alcorques
function suelo(scene, Z0, Z1) {
  const r = rng(9), L = Z1 - Z0;
  // calzada con variación de tono a gran escala (colores de vértice) y manchas bajo los coches aparcados
  const gC = new THREE.PlaneGeometry(CALLE.xBord - CALLE.xBordIzq, L, 40, Math.round(L / 1.5)); gC.rotateX(-Math.PI / 2); gC.translate((CALLE.xBord + CALLE.xBordIzq) / 2, 0, (Z0 + Z1) / 2);
  const col = [], p = gC.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); let b = 0.88 + 0.22 * fbm(x * 0.12, z * 0.05, 3, 4) + 0.08 * fbm(x * 0.9, z * 0.4, 4, 2);
    if (x > 3.6 && x < 5.4) b -= 0.1 * sm(0.4, 0.75, fbm(x * 0.7, z * 0.25, 8, 3));   // la fila aparcada: manchas de aceite y más gastado
    if (Math.abs(x - 1.0) < 0.35 || Math.abs(x - 2.6) < 0.35) b += 0.05;               // rodadas pulidas del carril
    col.push(b, b, b); } gC.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const tA = TX.asfalto().clone(), tN = TX.asfaltoN().clone(); tA.repeat.set(2, L / 4); tN.repeat.set(4, L / 2); tA.needsUpdate = tN.needsUpdate = true;
  const calz = new THREE.Mesh(gC, new THREE.MeshStandardMaterial({ map: tA, normalMap: tN, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.95, vertexColors: true })); calz.receiveShadow = true; scene.add(calz);
  // marcas viales (pintura blanca gastada): línea de la fila de aparcamiento, divisiones de plazas, línea discontinua y paso de cebra
  const pin = new THREE.MeshStandardMaterial({ map: TX.pintura(), transparent: true, alphaTest: 0.2, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 });
  const raya = (x0, x1, z0, z1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(x1 - x0), Math.abs(z1 - z0)), pin); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0.004, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m); };
  raya(CALLE.xLinea - 0.05, CALLE.xLinea + 0.05, Z0, -44); raya(CALLE.xLinea - 0.05, CALLE.xLinea + 0.05, -40, Z1);
  for (let z = -0.1 - 6.6 * 6; z < Z1; z += 6.6) if (z > -40 || z < -44) raya(CALLE.xLinea, CALLE.xBord - 0.15, z - 0.05, z + 0.05);
  for (let z = Z0; z < Z1; z += 5) if (z > -38 || z < -46) raya(-0.06, 0.06, z, z + 2.2);
  for (let x = -2.3; x < 5.4; x += 1.0) raya(x, x + 0.5, -44, -40);   // paso de cebra al fondo
  // bordillos de granito (piezas de 1 m con junta) y aceras
  const gB = new THREE.BoxGeometry(0.3, CALLE.hBord, 0.985); const tG = TX.granito(); const mB = new THREE.MeshStandardMaterial({ map: tG, roughness: 0.78 });
  const nB = Math.round(L); for (const xb of [CALLE.xBord + 0.15, CALLE.xBordIzq - 0.15]) { const im = new THREE.InstancedMesh(gB, mB, nB), M = new THREE.Matrix4();
    for (let i = 0; i < nB; i++) { M.makeTranslation(xb, CALLE.hBord / 2, Z0 + i + 0.5); im.setMatrixAt(i, M); } im.castShadow = im.receiveShadow = true; scene.add(im); }
  // canto redondeado del bordillo derecho (donde roza la rueda)
  const canto = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, L, 8, 1), mB); canto.rotation.x = Math.PI / 2; canto.position.set(CALLE.xBord + 0.02, CALLE.hBord - 0.02, (Z0 + Z1) / 2); scene.add(canto);
  const tB = TX.baldosa().clone(), tBN = TX.baldosaN().clone(); const ac = (x0, x1) => { const t = tB.clone(), n = tBN.clone(); t.repeat.set((x1 - x0), L); n.repeat.set((x1 - x0), L); t.needsUpdate = n.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, L), new THREE.MeshStandardMaterial({ map: t, normalMap: n, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.85 })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, CALLE.hBord, (Z0 + Z1) / 2); m.receiveShadow = true; scene.add(m); };
  ac(CALLE.xBord + 0.3, CALLE.xFachada); ac(CALLE.xFachadaIzq, CALLE.xBordIzq - 0.3);
  // franja amarilla en el bordillo izquierdo (prohibido aparcar: por eso esa franja queda libre)
  const am = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.13, L), new THREE.MeshStandardMaterial({ color: 0xd9b21a, roughness: 0.6 })); am.position.set(CALLE.xBordIzq + 0.001, 0.075, (Z0 + Z1) / 2); scene.add(am);
  const am2 = new THREE.Mesh(new THREE.PlaneGeometry(0.1, L), new THREE.MeshStandardMaterial({ color: 0xd9b21a, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 })); am2.rotation.x = -Math.PI / 2; am2.position.set(CALLE.xBordIzq + 0.1, 0.004, (Z0 + Z1) / 2); scene.add(am2);
  // tapas de registro y sumideros junto al bordillo
  for (const z of [-17, 9.5, 31]) { const s = caja(0.5, 0.02, 0.32, 0.01, MAT.hierro()); s.position.set(CALLE.xBord - 0.3, 0.005, z); s.receiveShadow = true; scene.add(s); }
  for (const [x, z] of [[1.7, -24], [-1.2, 14], [2.4, 40]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.02, 28), MAT.metal(0x4a4846, 0.7)); t.position.set(x, 0.004, z); t.receiveShadow = true; scene.add(t); }
}

// ---------------------------------------------------------------- edificios: fachada extruida con huecos, ventanas, persianas, balcones
function edificios(scene, lado, Z0, Z1, op = {}) {
  const r = rng(lado > 0 ? 41 : 43), xF = lado > 0 ? CALLE.xFachada : CALLE.xFachadaIzq, colores = [0xe6d5b8, 0xd9b08c, 0xefe6d8, 0xc98f6e, 0xe2c79a, 0xd7d0c4, 0xb9765a, 0xf0dcc0];
  const tR = TX.revoco(), tRN = TX.revocoN(); const inst = { vid: [], per: [], perCol: [], bal: [], bar: [], vier: [], marco: [], tienda: [], pmet: [], dintel: [] };
  let z = Z0; const planta = 3.05, baja = 4.0;
  while (z < Z1) {
    const w = 9 + Math.floor(r() * 3) * 2.5, n = 4 + (r() > 0.45 ? 1 : 0), H = baja + n * planta + 0.6, col = colores[Math.floor(r() * colores.length)];
    const nv = Math.max(3, Math.round(w / 2.6)), paso = w / nv, vw = 1.1, vh = 1.75, conBal = r() > 0.3;
    // forma de la fachada con huecos
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(w, 0); sh.lineTo(w, H); sh.lineTo(0, H); sh.lineTo(0, 0);
    for (let i = 0; i < nv; i++) { const cx = paso * (i + 0.5);
      for (let f = 0; f < n; f++) { const y0 = baja + f * planta + (conBal ? 0.0 : 0.85), hh = conBal ? 2.25 : vh, ww = conBal ? 1.0 : vw; const hole = new THREE.Path(); hole.moveTo(cx - ww / 2, y0); hole.lineTo(cx - ww / 2, y0 + hh); hole.lineTo(cx + ww / 2, y0 + hh); hole.lineTo(cx + ww / 2, y0); hole.lineTo(cx - ww / 2, y0); sh.holes.push(hole);
        inst.vid.push([cx, y0 + hh / 2, ww, hh, z]); const pf = 0.15 + r() * 0.6; inst.per.push([cx, y0 + hh - hh * pf / 2, ww, hh * pf, z]); inst.perCol.push(r());
        if (conBal) { inst.bal.push([cx, y0 - 0.06, 1.5, z]); inst.bar.push([cx, y0, 1.5, z]); } else inst.vier.push([cx, y0 - 0.04, ww + 0.16, z]);
        inst.dintel.push([cx, y0 + hh + 0.06, ww + 0.2, z]); }
      // planta baja: portal o local
      const y0 = 0.15, hh = 2.9, ww = Math.min(paso - 0.5, 2.2); const hole = new THREE.Path(); hole.moveTo(cx - ww / 2, y0); hole.lineTo(cx - ww / 2, y0 + hh); hole.lineTo(cx + ww / 2, y0 + hh); hole.lineTo(cx + ww / 2, y0); hole.lineTo(cx - ww / 2, y0); sh.holes.push(hole);
      inst.tienda.push([cx, y0 + hh / 2, ww, hh, z, r()]); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.28, bevelEnabled: false }); g.translate(0, 0, -0.28);
    const t = tR.clone(), tn = tRN.clone(); t.repeat.set(0.3, 0.3); tn.repeat.set(0.3, 0.3); t.needsUpdate = tn.needsUpdate = true;
    const mF = new THREE.MeshStandardMaterial({ color: col, map: t, normalMap: tn, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.92 });
    const fa = new THREE.Mesh(g, mF); fa.castShadow = fa.receiveShadow = true;
    // orientar: la fachada mira a la calle. Lado derecho (x = 10) mira a -x; izquierdo mira a +x.
    if (lado > 0) { fa.rotation.y = -Math.PI / 2; fa.position.set(xF, 0, z); } else { fa.rotation.y = Math.PI / 2; fa.position.set(xF, 0, z + w); }
    scene.add(fa);
    // volumen detrás (cubierta, medianeras) y cornisa
    const vol = new THREE.Mesh(new THREE.BoxGeometry(12, H, w), new THREE.MeshStandardMaterial({ color: new THREE.Color(col).multiplyScalar(0.85), roughness: 0.95 })); vol.position.set(xF + lado * 6.3, H / 2, z + w / 2); vol.castShadow = vol.receiveShadow = true; scene.add(vol);
    const fondo = new THREE.Mesh(new THREE.PlaneGeometry(w, H), new THREE.MeshStandardMaterial({ color: 0x15130f, roughness: 1 })); fondo.rotation.y = -lado * Math.PI / 2; fondo.position.set(xF + lado * 0.29, H / 2, z + w / 2); scene.add(fondo);
    const corn = caja(0.5, 0.35, w + 0.1, 0.05, new THREE.MeshStandardMaterial({ color: new THREE.Color(col).multiplyScalar(1.05), roughness: 0.9 })); corn.position.set(xF - lado * 0.2, H - 0.1, z + w / 2); corn.castShadow = corn.receiveShadow = true; scene.add(corn);
    const zoc = caja(0.06, 0.9, w, 0.02, new THREE.MeshStandardMaterial({ color: 0x8a8378, roughness: 0.8 })); zoc.position.set(xF - lado * 0.03, 0.45, z + w / 2); zoc.receiveShadow = true; scene.add(zoc);
    const imp = caja(0.18, 0.18, w, 0.02, new THREE.MeshStandardMaterial({ color: new THREE.Color(col).multiplyScalar(1.08), roughness: 0.9 })); imp.position.set(xF - lado * 0.09, baja - 0.3, z + w / 2); imp.castShadow = imp.receiveShadow = true; scene.add(imp);
    z += w;
  }
  // a coordenadas del mundo: u a lo largo de la fachada (desde el inicio del edificio), y altura, d profundidad hacia la calle
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), lado > 0 ? -Math.PI / 2 : Math.PI / 2), S = new THREE.Vector3(), P = new THREE.Vector3();
  const mk = (geo, mat, lista, f, sombra = true) => { const im = new THREE.InstancedMesh(geo, mat, lista.length); lista.forEach((e, i) => { const [p, s] = f(e); M.compose(p, Q, s); im.setMatrixAt(i, M); }); im.castShadow = sombra; im.receiveShadow = true; scene.add(im); return im; };
  const pos = (cx, y, z0, d) => new THREE.Vector3(xF - lado * d, y, z0 + cx);
  // (cada edificio tiene huecos a paso regular y simétricos: en el lado izquierdo, girado al revés, z0 + w - cx también es un centro de hueco)
  const vidM = new THREE.MeshPhysicalMaterial({ color: 0x1a222a, roughness: 0.05, metalness: 0.2, clearcoat: 1, envMapIntensity: 1.2 });
  mk(new THREE.PlaneGeometry(1, 1), vidM, inst.vid, ([cx, y, w, h, z0]) => [pos(cx, y, z0, -0.2), new THREE.Vector3(w, h, 1)], false);
  const perM = new THREE.MeshStandardMaterial({ map: TX.persiana(), roughness: 0.7 }); const imP = mk(new THREE.PlaneGeometry(1, 1), perM, inst.per, ([cx, y, w, h, z0]) => [pos(cx, y, z0, -0.17), new THREE.Vector3(w, h, 1)], false);
  const pc = [0xd8c9a8, 0x7c8b6a, 0xe8e2d4, 0x9a7d5c, 0xc8c2b6, 0x6f7f8c]; inst.perCol.forEach((k, i) => imP.setColorAt(i, new THREE.Color(pc[Math.floor(k * pc.length)])));
  const marcoM = new THREE.MeshStandardMaterial({ color: 0xece9e2, roughness: 0.5 });
  mk(new THREE.BoxGeometry(1, 1, 1), marcoM, inst.vid, ([cx, y, w, h, z0]) => [pos(cx, y, z0, -0.19), new THREE.Vector3(0.06, h, 0.06)], false);   // parteluz
  mk(new THREE.BoxGeometry(1, 1, 1), MAT.plastico(0xd0cbc0, 0.7), inst.vier, ([cx, y, w, z0]) => [pos(cx, y, z0, 0.05), new THREE.Vector3(w, 0.07, 0.36)]);
  mk(new THREE.BoxGeometry(1, 1, 1), MAT.plastico(0xd8d2c6, 0.8), inst.dintel, ([cx, y, w, z0]) => [pos(cx, y, z0, 0.02), new THREE.Vector3(w, 0.12, 0.1)]);
  mk(new THREE.BoxGeometry(1, 1, 1), MAT.plastico(0xbcb6aa, 0.8), inst.bal, ([cx, y, w, z0]) => [pos(cx, y, z0, 0.3), new THREE.Vector3(w, 0.12, 0.62)]);
  const barM = new THREE.MeshStandardMaterial({ map: TX.barandilla(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6 });
  mk(new THREE.PlaneGeometry(1, 1), barM, inst.bar, ([cx, y, w, z0]) => [pos(cx, y + 0.5, z0, 0.6), new THREE.Vector3(w, 1.0, 1)]);
  for (const sgn of [-1, 1]) { const Q2 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0); const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.6, 1.0), barM, inst.bar.length);
    inst.bar.forEach(([cx, y, w, z0], i) => { const p = pos(cx, y + 0.5, z0, 0.3); p.z += sgn * w / 2; M.compose(p, Q2, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, M); }); im.castShadow = true; scene.add(im); }
  // locales: escaparate oscuro con reflejo, o persiana metálica bajada a medias
  const tiendaM = new THREE.MeshPhysicalMaterial({ color: 0x2a2826, roughness: 0.08, metalness: 0.1, clearcoat: 1 });
  mk(new THREE.PlaneGeometry(1, 1), tiendaM, inst.tienda, ([cx, y, w, h, z0]) => [pos(cx, y, z0, -0.22), new THREE.Vector3(w, h, 1)], false);
  const pmM = new THREE.MeshStandardMaterial({ map: TX.persianaMet(), roughness: 0.5, metalness: 0.5 });
  const metal = inst.tienda.filter(e => e[5] > 0.55); mk(new THREE.PlaneGeometry(1, 1), pmM, metal, ([cx, y, w, h, z0, k]) => { const f = 0.3 + (k - 0.55) * 1.4; return [pos(cx, 0.15 + h * (1 - f / 2), z0, -0.2), new THREE.Vector3(w, h * f, 1)]; }, false);
}

// ---------------------------------------------------------------- árboles (plátanos de sombra en alcorque) con viento
export function arbol(seed = 1, esc = 1) {
  const r = rng(seed), g = new THREE.Group(), cor = new THREE.MeshStandardMaterial({ map: TX.corteza(), roughness: 0.9 });
  const tr = []; for (let i = 0; i <= 8; i++) tr.push(new THREE.Vector3(0.05 * Math.sin(i * 0.8 + seed), i * 0.5, 0.04 * Math.cos(i * 0.6)));
  g.add(tubo(tr, 0.14 * esc, cor, 24, 12));
  const copa = new THREE.Group(); copa.position.y = 3.6; g.add(copa);
  const hojaM = new THREE.MeshStandardMaterial({ map: TX.hoja(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75 });
  for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28 + r(), L = 1.6 + r() * 1.2; const p = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(a) * L * 0.5, 0.8 + r() * 0.6, Math.sin(a) * L * 0.5), new THREE.Vector3(Math.cos(a) * L, 1.6 + r() * 0.9, Math.sin(a) * L)];
    copa.add(tubo(p, 0.07 * esc, cor, 12, 8)); }
  const geoH = new THREE.PlaneGeometry(0.75, 0.75), N = 420, im = new THREE.InstancedMesh(geoH, hojaM, N), M = new THREE.Matrix4(), Qq = new THREE.Quaternion(), E = new THREE.Euler();
  const base = []; for (let i = 0; i < N; i++) { const th = r() * 6.28, ph = Math.acos(1 - 2 * Math.pow(r(), 0.8)) * 0.85, rr = 2.4 + r() * 0.9;
    const p = new THREE.Vector3(Math.sin(ph) * Math.cos(th) * rr, 1.7 + Math.cos(ph) * rr * 0.62, Math.sin(ph) * Math.sin(th) * rr); E.set(r() * 6.28, r() * 6.28, r() * 6.28); Qq.setFromEuler(E);
    const s = 0.75 + r() * 0.5; base.push([p, Qq.clone(), s, r() * 6.28]); M.compose(p, Qq, new THREE.Vector3(s, s, s)); im.setMatrixAt(i, M); }
  im.castShadow = true; im.receiveShadow = true; copa.add(im);
  const alc = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.02, 1.2), new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 1 })); alc.position.y = -0.005; g.add(alc);
  const reja = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.58, 4, 1), MAT.hierro()); reja.rotation.x = -Math.PI / 2; reja.rotation.z = Math.PI / 4; reja.position.y = 0.006; g.add(reja);
  sombras(g);
  g.userData.viento = (t) => { copa.rotation.z = 0.012 * Math.sin(t * 0.9 + seed); copa.rotation.x = 0.01 * Math.sin(t * 0.7 + seed * 2);
    const S = new THREE.Vector3(); for (let i = 0; i < N; i++) { const [p, q, s, f] = base[i]; const qq = q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12 * Math.sin(t * 2.3 + f), 0, 0.1 * Math.sin(t * 1.9 + f * 1.3)))); S.set(s, s, s); M.compose(p, qq, S); im.setMatrixAt(i, M); } im.instanceMatrix.needsUpdate = true; };
  return g;
}
function farola() {
  const g = new THREE.Group(), m = MAT.metal(0x3d4043, 0.5);
  g.add(sombras(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 6.5, 16), m))); g.children[0].position.y = 3.25;
  const br = tubo([new THREE.Vector3(0, 6.4, 0), new THREE.Vector3(-0.4, 6.7, 0), new THREE.Vector3(-1.2, 6.75, 0)], 0.04, m, 16, 8); g.add(br);
  const cab = caja(0.7, 0.12, 0.3, 0.04, m); cab.position.set(-1.35, 6.7, 0); g.add(cab); const dif = caja(0.6, 0.02, 0.24, 0.01, new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 0.3 })); dif.position.set(-1.35, 6.63, 0); g.add(dif);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.4, 16), m); base.position.y = 0.2; g.add(base); return sombras(g);
}

// ---------------------------------------------------------------- terraza del bar: mesas, sillas, sombrillas, gente
function mesaYsillas(r) {
  const g = new THREE.Group(), al = MAT.metal(0xb9bcc0, 0.35);
  const tab = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.025, 32), MAT.plastico(0xe9e6df, 0.45)); tab.position.y = 0.74; g.add(tab);
  g.add(en(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 10), al), 0, 0.37, 0));
  const pie = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.02, 24), al); pie.position.y = 0.01; g.add(pie);
  const sillas = [];
  for (let k = 0; k < 2 + (r() > 0.5 ? 1 : 0); k++) { const a = k / 3 * 6.28 + r() * 0.4, s = new THREE.Group(); s.position.set(Math.cos(a) * 0.66, 0, Math.sin(a) * 0.66); s.rotation.y = Math.PI / 2 - a; /* el frente de la silla (-z local) mira a la mesa */ g.add(s);
    const asi = caja(0.42, 0.03, 0.42, 0.01, MAT.plastico(0x9aa0a6, 0.5)); asi.position.y = 0.45; s.add(asi); const resp = caja(0.42, 0.36, 0.03, 0.01, MAT.plastico(0x9aa0a6, 0.5)); resp.position.set(0, 0.66, 0.2); resp.rotation.x = -0.1; s.add(resp);
    for (const [x, z] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.45, 6), al); p.position.set(x, 0.225, z); s.add(p); }
    sillas.push({ s, a }); }
  // tazas y vasos
  const tazas = []; for (let k = 0; k < 2; k++) { const t = new THREE.Group(); const ta = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.065, 16), MAT.plastico(0xf4f2ee, 0.3)); ta.position.y = 0.033; t.add(ta);
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.01, 20), MAT.plastico(0xf4f2ee, 0.3)); t.add(pl); const caf = new THREE.Mesh(new THREE.CircleGeometry(0.036, 16), MAT.plastico(0x3a2214, 0.2)); caf.rotation.x = -Math.PI / 2; caf.position.y = 0.06; t.add(caf);
    t.position.set((k - 0.5) * 0.3, 0.755, 0.08 * k); g.add(t); tazas.push(t); }
  return { grupo: sombras(g), sillas, tazas };
}
function sombrilla() {
  const g = new THREE.Group(); const lona = new THREE.MeshStandardMaterial({ map: TX.lona(), roughness: 0.85, side: THREE.DoubleSide });
  const c = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.55, 8, 1, true), lona); c.position.y = 2.45; g.add(c);
  const fal = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.18, 8, 1, true), lona); fal.position.y = 2.1; g.add(fal);
  g.add(en(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.7, 10), MAT.metal(0x9a9da0, 0.4)), 0, 1.35, 0));
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.08, 20), MAT.hierro()); base.position.y = 0.04; g.add(base); return sombras(g);
}
export function terraza(scene, op = {}) {
  const r = rng(op.semilla ?? 3), x0 = CALLE.xBord + 0.3, gente = [], mesas = [], zs = op.zs ?? [-4.2, -1.4, 1.6, 4.6, 7.4];
  const llena = op.llena ?? false, ropas = [0x8a3b3b, 0x2f4f6f, 0xd9cfb8, 0x4a5a3a, 0x6b4a7a, 0xc77d3a, 0x2a2a2a, 0x8ea3b5, 0xb04a5a, 0x3f6f6a];
  zs.forEach((z, i) => { const m = mesaYsillas(r); m.grupo.position.set(x0 + 1.35 + (i % 2) * 0.35, CALLE.hBord, z); scene.add(m.grupo); mesas.push(m);
    m.sillas.forEach((s, k) => { if (!llena && (i + k) % 2 === 1 && k > 0) return; if (!llena && i === 3) return;
      const p = persona({ sentado: true, ropa: ropas[(i * 3 + k) % ropas.length], pelo: [0x1c1612, 0x4a3420, 0x2a2a2a, 0x8a6a40, 0xb8b0a0][(i + k) % 5], pantalon: [0x26303e, 0x3a3a3a, 0x6b5a48][k % 3], escala: 0.96 + r() * 0.08 });
      const wp = new THREE.Vector3(); s.s.getWorldPosition(wp); p.grupo.rotation.y = s.s.rotation.y + m.grupo.rotation.y; p.grupo.position.copy(wp).add(new THREE.Vector3(Math.sin(p.grupo.rotation.y), 0, Math.cos(p.grupo.rotation.y)).multiplyScalar(0.06)); /* de cara a la mesa, cadera hacia el respaldo */ scene.add(p.grupo);
      p.grupo.updateMatrixWorld(); gente.push({ p, fase: r() * 6.28, mira: 0 }); }); });
  for (const z of op.sombrillas ?? [-2.8, 3.1]) { const s = sombrilla(); s.position.set(x0 + 1.5, CALLE.hBord, z); scene.add(s); }
  // fachada del bar: toldo y luz cálida dentro
  return { gente, mesas,
    animar(t, mirar = null) { for (const g of gente) { const p = g.p; p.cab.rotation.y = 0.35 * Math.sin(t * 0.35 + g.fase) * 0.6; p.cab.rotation.x = 0.05 * Math.sin(t * 0.5 + g.fase);
      const b = p.brazos[1], a0 = p.brazos[0];   /* rotación x positiva = hacia delante (la persona mira a su -z) */
      const fb = (t * 0.11 + g.fase * 0.37) % 1, beber = sm(0, 1, cl((fb - 0.62) / 0.1)) * (1 - sm(0, 1, cl((fb - 0.84) / 0.1)));   /* sorbo: sube la taza, la sostiene y la baja */
      const habla = Math.max(0, Math.sin(t * 0.6 + g.fase * 2)) ** 2, ges = habla * (0.5 + 0.5 * Math.sin(t * 2.3 + g.fase));   /* manos que acompañan la conversación */
      b.hom.rotation.x = 0.5 + 0.55 * beber + 0.12 * ges * (1 - beber); b.hom.rotation.z = 0.12 - 0.18 * beber; b.codo.rotation.x = 0.95 + 1.05 * beber + 0.2 * ges * (1 - beber);
      a0.hom.rotation.x = 0.45 + 0.22 * ges; a0.hom.rotation.z = -0.1 - 0.08 * ges; a0.codo.rotation.x = 0.9 + 0.35 * ges;
      p.torso.rotation.y = 0.05 * Math.sin(t * 0.4 + g.fase); p.torso.rotation.x = 0.04 + 0.03 * Math.sin(t * 0.33 + g.fase * 1.7);
      if (mirar) { const wp = new THREE.Vector3(); p.grupo.getWorldPosition(wp); const a = Math.atan2(mirar.x - wp.x, mirar.z - wp.z) - p.grupo.rotation.y - Math.PI; p.cab.rotation.y = mix(p.cab.rotation.y, Math.atan2(Math.sin(a), Math.cos(a)) * 0.8, g.mira); } } } };
}

// ---------------------------------------------------------------- peatón caminando (ciclo de paso sencillo)
export function peaton(op = {}) {
  const p = persona({ ropa: op.ropa ?? 0x5a6b7c, pantalon: op.pantalon ?? 0x2c2f36, pelo: op.pelo ?? 0x2a1d14, escala: op.escala ?? 1 });
  return { ...p, andar(t, v = 1.3) { const f = t * v * 1.75; const a = Math.sin(f * Math.PI);
    p.piernas[0].cad.rotation.x = 0.42 * a; p.piernas[1].cad.rotation.x = -0.42 * a; p.piernas[0].rod.rotation.x = Math.max(0, -a) * 0.6 + 0.05; p.piernas[1].rod.rotation.x = Math.max(0, a) * 0.6 + 0.05;
    p.brazos[0].hom.rotation.x = 0.3 * a; p.brazos[1].hom.rotation.x = -0.3 * a; p.brazos[0].codo.rotation.x = 0.2 + 0.12 * Math.max(0, a); p.brazos[1].codo.rotation.x = 0.2 + 0.12 * Math.max(0, -a); p.cadera.position.y = 0.95 + 0.025 * Math.abs(Math.cos(f * Math.PI)); } };
}

// ---------------------------------------------------------------- mundo completo
export function mundo(scene, rnd, op = {}) {
  const Z0 = op.Z0 ?? -100, Z1 = op.Z1 ?? 90;
  cielo(scene, rnd, SOL); const L = luces(scene, op);
  suelo(scene, Z0, Z1);
  if (op.edificios !== false) { edificios(scene, 1, Z0 - 10, Z1, op); edificios(scene, -1, Z0 - 6, Z1, op); }
  const arboles = []; for (const [x, z, s] of op.arboles ?? [[6.25, -15, 1], [6.25, 15, 2], [6.25, -33, 3], [6.25, 33, 4], [-3.4, -22, 5], [-3.4, 36, 6], [-3.4, 58, 7], [6.25, -52, 8], [-3.4, -52, 9]]) {
    const a = arbol(s, 1); a.position.set(x, CALLE.hBord, z); a.rotation.y = s; scene.add(a); arboles.push(a); }
  for (const z of [-26, 24, -62]) { const f = farola(); f.position.set(CALLE.xBord + 0.6, CALLE.hBord, z); scene.add(f); }
  for (const z of [-34, 40]) { const f = farola(); f.position.set(CALLE.xBordIzq - 0.6, CALLE.hBord, z); f.rotation.y = Math.PI; scene.add(f); }
  const ter = op.terraza === false ? null : terraza(scene, op.terraza || {});
  return { luces: L, arboles, terraza: ter, animar(t) { for (const a of arboles) a.userData.viento(t); } };
}
