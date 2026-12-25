// FRENO DE MANO · berlina premium genérica (proporciones de una berlina alemana de clase media-alta; sin logotipos, sin estrella,
// parrilla y faros propios). Carrocería de una pieza generada por secciones (superelipses que cambian a lo largo del coche):
// capó largo, línea de cintura alta, techo en arco tipo cupé, maletero corto. Pintura metalizada con barniz, cromados, LED.
// Marco: suelo en y = 0, morro hacia -z, x a la derecha. Largo 4,92 m, ancho 1,86 m, alto 1,46 m, batalla 2,94 m.
import { THREE, MAT, caja, hueso, tubo, sombras, mix, sm, cl } from './base.js';

export const COCHE = { L: 4.92, A: 1.86, ejeD: -1.47, ejeT: 1.47, rRueda: 0.338, via: 1.6, sueloBajos: 0.15, habitaculo: new THREE.Vector3(0, 0.27, -0.05) };
const LH = COCHE.L / 2;

// ---- perfiles a lo largo de z (morro -2.46 → cola +2.46)
const lerpTab = (tab, z) => { if (z <= tab[0][0]) return tab[0][1]; for (let i = 1; i < tab.length; i++) if (z <= tab[i][0]) { const [z0, a] = tab[i - 1], [z1, b] = tab[i], k = (z - z0) / (z1 - z0), s = k * k * (3 - 2 * k); return a + (b - a) * s; } return tab[tab.length - 1][1]; };
const TOP = [[-2.46, 0.64], [-2.41, 0.71], [-2.25, 0.75], [-1.6, 0.8], [-1.0, 0.86], [0.0, 0.93], [1.4, 0.96], [1.8, 0.99], [2.3, 0.985], [2.43, 0.95], [2.46, 0.86]];   // capó / cintura / maletero
const BOT = [[-2.46, 0.3], [-2.3, 0.24], [-1.9, 0.18], [-1.0, 0.16], [1.0, 0.16], [1.9, 0.19], [2.35, 0.27], [2.46, 0.34]];
const ANCHO = [[-2.46, 0.84], [-2.2, 0.9], [-1.6, 0.93], [0, 0.93], [1.6, 0.925], [2.25, 0.9], [2.46, 0.86]];
const ROOF = [[-1.02, 0.87], [-0.8, 1.02], [-0.5, 1.24], [-0.2, 1.4], [0.2, 1.46], [0.7, 1.465], [1.05, 1.43], [1.35, 1.32], [1.6, 1.15], [1.82, 0.99]];
const G0 = -1.02, G1 = 1.82;   // tramo del habitáculo (base del parabrisas → base de la luneta)

function seccion(z, v) {   // v ∈ [0, 2π): 0 = abajo centro, π = arriba; devuelve [x, y] del casco bajo
  const yb = lerpTab(BOT, z), yt = lerpTab(TOP, z); let w = lerpTab(ANCHO, z);
  const d = LH - Math.abs(z), plan = d < 0.3 ? Math.sqrt(Math.max(0, 1 - Math.pow((0.3 - d) / 0.3, 2))) : 1, cara = d < 0.05 ? Math.sqrt(Math.max(0, 1 - Math.pow((0.05 - d) / 0.05, 2))) : 1;
  w *= mix(0.72, 1, plan) * cara;
  const yc = (yb + yt) / 2, h = (yt - yb) / 2 * mix(0.75, 1, cara);
  const c = Math.cos(v - Math.PI / 2), s = Math.sin(v - Math.PI / 2), n = 2 / 3.4;   // superelipse exponente 3,4 (lados casi planos, aristas suaves)
  let x = w * Math.sign(c) * Math.pow(Math.abs(c), n), y = yc - h * Math.sign(s) * Math.pow(Math.abs(s), n);
  const alto = (y - yc) / h; x *= 1 - 0.075 * Math.max(0, alto) - 0.03 * Math.max(0, -alto);   // hombro y faldón algo metidos
  y += 0.018 * Math.exp(-Math.pow((alto - 0.55) / 0.12, 2)) * Math.abs(c);                    // nervio lateral marcado (línea de carácter)
  return [x, y];
}
function arcoRueda(x, y, z) {   // hunde la chapa en los pasos de rueda
  for (const za of [COCHE.ejeD, COCHE.ejeT]) { const r = Math.hypot(z - za, y - COCHE.rRueda); if (r < 0.395 && Math.abs(x) > 0.55) return Math.sign(x) * 0.6; }
  return x;
}
function geoCasco(nu = 200, nv = 120) {
  const pos = [], idx = [], uv = [];
  for (let i = 0; i <= nu; i++) { const z = -LH + COCHE.L * i / nu; for (let j = 0; j <= nv; j++) { const v = 2 * Math.PI * j / nv; let [x, y] = seccion(z, v); pos.push(x, y, z); uv.push(i / nu, j / nv); } }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function invernadero(z, v, infl = 0) {   // v ∈ [0, π]: 0 = cintura izquierda, π/2 = techo, π = cintura derecha
  const yb = lerpTab(TOP, z) - 0.01, yr = lerpTab(ROOF, z), d = Math.min(z - G0, G1 - z), k = cl(d / 0.12), wb = 0.85 * mix(0.9, 1, k), wt = 0.7;
  const c = Math.cos(v), s = Math.sin(v), n = 2 / 6, ss = Math.pow(s, n), cc = Math.sign(c) * Math.pow(Math.abs(c), n);
  const y = mix(yb, yr, ss * k + (1 - k) * 0.0) + infl, w = mix(wb, wt, ss) + infl; return [-cc * w, y];
}
function geoInvernadero(filtro, infl = 0, nu = 140, nv = 70) {
  const pos = [], idx = [], ok = [];
  for (let i = 0; i <= nu; i++) { const z = G0 + (G1 - G0) * i / nu; for (let j = 0; j <= nv; j++) { const v = Math.PI * j / nv, [x, y] = invernadero(z, v, infl); pos.push(x, y, z); ok.push(filtro(z, v)); } }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; if (ok[a] && ok[b] && ok[a + 1] && ok[b + 1]) idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// semiancho de la carrocería a la altura y en la sección z, y z de la cara delantera/trasera para un x dado (para pegar faros y parrilla)
const anchoEn = (z, y) => { let best = 0, bd = 9; for (let j = 0; j <= 180; j++) { const v = Math.PI * 0.5 + (j / 180 - 0.5) * Math.PI * 0.98, [x, yy] = seccion(z, v); const dd = Math.abs(yy - y); if (dd < bd) { bd = dd; best = Math.abs(x); } } return best; };
export const caraZ = (x, y, s = -1) => { for (let d = 0; d < 0.5; d += 0.002) if (anchoEn(s * (LH - d), y) >= Math.abs(x)) return s * (LH - d); return s * (LH - 0.5); };
// punto de la superficie lateral (para colocar líneas de puertas, tiradores, cromados)
export const lateral = (z, y, s = 1) => { let best = 0, bd = 9; for (let j = 0; j <= 240; j++) { const v = Math.PI * (s > 0 ? 0.5 : 1.5) + (j / 240 - 0.5) * Math.PI * 0.95, [x, yy] = seccion(z, v); if (Math.sign(x) !== s) continue; const dd = Math.abs(yy - y); if (dd < bd) { bd = dd; best = x; } } return new THREE.Vector3(best, y, z); };

// ---------------------------------------------------------------- rueda: neumático de perfil bajo 245/45 R18 + llanta de 10 radios
export function rueda(op = {}) {
  const g = new THREE.Group(), R = COCHE.rRueda, RL = 0.229, A = 0.245, prof = [];
  for (let i = 0; i <= 30; i++) { const a = -Math.PI / 2 + Math.PI * i / 30, bulto = Math.pow(Math.cos(a), 0.6); prof.push(new THREE.Vector2(RL + (R - RL) * (0.5 + 0.5 * bulto) * (i === 0 || i === 30 ? 0 : 1) + (i === 0 || i === 30 ? 0 : 0), A / 2 * Math.sin(a) * (0.92 + 0.08 * bulto))); }
  const neu = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.88 })); neu.rotation.z = Math.PI / 2; g.add(neu);
  // dibujo de la banda: surcos como anillos oscuros
  for (const x of [-0.07, -0.025, 0.025, 0.07]) { const s = new THREE.Mesh(new THREE.TorusGeometry(R - 0.002, 0.004, 6, 96), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 1 })); s.rotation.y = Math.PI / 2; s.position.x = x; g.add(s); }
  if (!op.sinLlanta) {
    const lp = []; for (let i = 0; i <= 12; i++) { const k = i / 12; lp.push(new THREE.Vector2(mix(RL, 0.05, k), mix(0.1, 0.055, Math.pow(k, 0.7)))); }   // cara cóncava
    const cara = new THREE.Mesh(new THREE.LatheGeometry(lp, 64), MAT.metal(0x2a2c30, 0.45)); cara.rotation.z = -Math.PI / 2; g.add(cara);
    const aro = new THREE.Mesh(new THREE.CylinderGeometry(RL, RL, A * 0.92, 64, 1, true), MAT.metal(0xb9bcc2, 0.22)); aro.rotation.z = Math.PI / 2; g.add(aro);
    const labio = new THREE.Mesh(new THREE.TorusGeometry(RL - 0.004, 0.008, 10, 72), MAT.metal(0xd8dbe0, 0.12)); labio.rotation.y = Math.PI / 2; labio.position.x = 0.115; g.add(labio);
    const radio = new THREE.BoxGeometry(0.02, 0.18, 0.03); radio.translate(0, 0.135, 0);
    for (let i = 0; i < 10; i++) { const r = new THREE.Mesh(radio, MAT.metal(0xc9ccd2, 0.18)); r.position.x = 0.1; r.rotation.x = i / 10 * Math.PI * 2; r.rotateZ(-0.12); g.add(r); }
    const cubo = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.03, 48), MAT.metal(0xc0c3c9, 0.2)); cubo.rotation.z = Math.PI / 2; cubo.position.x = 0.11; g.add(cubo);
    const tapa = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.006, 40), MAT.brillante(0x101114)); tapa.rotation.z = Math.PI / 2; tapa.position.x = 0.127; g.add(tapa);   // tapacubos liso, sin logotipo
    const disco = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.026, 48), MAT.metal(0x6b6e73, 0.4)); disco.rotation.z = Math.PI / 2; disco.position.x = -0.03; g.add(disco);
    const pinza = caja(0.06, 0.1, 0.14, 0.02, MAT.metal(0x3c3f45, 0.5)); pinza.position.set(-0.02, 0.12, 0.08); pinza.rotation.x = -0.6; g.add(pinza);
  }
  return sombras(g);
}

// ---------------------------------------------------------------- carrocería completa
export function carroceria(op = {}) {
  const g = new THREE.Group(), pint = MAT.pintura(op.color ?? 0x1e2a36), cromo = MAT.metal(0xe2e5ea, 0.08), negroB = MAT.brillante(0x050506), A = COCHE.A;
  // casco: los pasos de rueda se recortan en el sombreador (círculo limpio) y se ve el forro negro por dentro
  const pintC = pint.clone(); pintC.side = THREE.DoubleSide;
  pintC.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('void main() {', `void main() {
      if (abs(vOP.x) > 0.45 && (length(vec2(vOP.z - (${COCHE.ejeD.toFixed(3)}), vOP.y - ${COCHE.rRueda.toFixed(3)})) < 0.392 || length(vec2(vOP.z - (${COCHE.ejeT.toFixed(3)}), vOP.y - ${COCHE.rRueda.toFixed(3)})) < 0.392)) discard;`); };
  pintC.customProgramCacheKey = () => 'casco-arcos';
  const casco = new THREE.Mesh(geoCasco(), pintC); g.add(casco);
  for (const za of [COCHE.ejeD, COCHE.ejeT]) for (const s of [-1, 1]) {   // labio del paso de rueda (aleta)
    const lab = new THREE.Mesh(new THREE.TorusGeometry(0.396, 0.008, 8, 60, Math.PI * 1.04), pint); lab.rotation.y = Math.PI / 2; lab.rotation.x = -0.02 * Math.PI; lab.position.set(s * (lateral(za, 0.62, s).x * s - 0.012), COCHE.rRueda, za); lab.rotation.z = 0; g.add(lab); }
  // habitáculo: cristal tintado + techo pintado + montantes (A pintado, B negro brillante, C pintado ancho)
  const vidrio = new THREE.Mesh(geoInvernadero(() => true), MAT.cristal()); vidrio.castShadow = false; g.add(vidrio);
  const techo = new THREE.Mesh(geoInvernadero((z, v) => z > -0.2 && z < 1.05 && v > 0.62 && v < Math.PI - 0.62, 0.004), pint); g.add(techo);
  const pilarA = new THREE.Mesh(geoInvernadero((z, v) => ((v > 0.5 && v < 0.68) || (v < Math.PI - 0.5 && v > Math.PI - 0.68)) && z < -0.12, 0.004), pint); g.add(pilarA);
  const pilarC = new THREE.Mesh(geoInvernadero((z, v) => (v < 0.66 || v > Math.PI - 0.66) && z > 1.03, 0.004), pint); g.add(pilarC);
  const pilarB = new THREE.Mesh(geoInvernadero((z, v) => (v < 0.66 || v > Math.PI - 0.66) && Math.abs(z - 0.42) < 0.05, 0.003), negroB); g.add(pilarB);
  // marcos cromados de las ventanillas: a lo largo de la cintura y por arriba del lateral
  for (const s of [-1, 1]) {
    const cint = [], arr = []; for (let i = 0; i <= 40; i++) { const z = mix(-0.16, 1.05, i / 40), [x, y] = invernadero(z, s > 0 ? Math.PI : 0, 0.006); cint.push(new THREE.Vector3(x, y + 0.004, z));
      const [x2, y2] = invernadero(z, s > 0 ? Math.PI - 0.64 : 0.64, 0.006); arr.push(new THREE.Vector3(x2, y2, z)); }
    g.add(tubo(cint, 0.006, cromo, 80, 8), tubo(arr, 0.0045, cromo, 80, 8));
    // líneas de puertas (juntas oscuras) y tiradores enrasados cromados
    for (const zj of [-1.0, 0.42, 1.06]) { const pts = []; for (let i = 0; i <= 14; i++) { const y = mix(0.3, lerpTab(TOP, zj) - 0.02, i / 14); const p = lateral(zj + (i / 14) * (zj > 1 ? 0.12 : 0), y, s); p.x += s * 0.0015; pts.push(p); } g.add(tubo(pts, 0.0016, MAT.plastico(0x050505, 0.9), 40, 5)); }
    for (const zt of [0.0, 0.92]) { const p = lateral(zt, 0.84, s); const t = caja(0.012, 0.022, 0.15, 0.008, cromo); t.position.copy(p).add(new THREE.Vector3(s * 0.004, 0, 0)); g.add(t); }
    // moldura cromada baja
    const mold = []; for (let i = 0; i <= 30; i++) { const z = mix(-1.05, 1.05, i / 30); const p = lateral(z, 0.24, s); p.x += s * 0.004; mold.push(p); } g.add(tubo(mold, 0.006, cromo, 60, 8));
    // retrovisor sobre brazo negro
    const base = lateral(-0.9, lerpTab(TOP, -0.9) + 0.02, s); const esp = caja(0.1, 0.12, 0.2, 0.05, pint); esp.position.copy(base).add(new THREE.Vector3(s * 0.12, 0.06, 0.02)); esp.rotation.y = s * 0.15; g.add(esp);
    const brazo = caja(0.1, 0.03, 0.06, 0.012, negroB); brazo.position.copy(base).add(new THREE.Vector3(s * 0.05, 0.03, 0.0)); g.add(brazo);
    const intermit = caja(0.012, 0.015, 0.12, 0.006, MAT.emisivo(0xff9a2a, 0.05)); intermit.position.copy(esp.position).add(new THREE.Vector3(s * 0.045, -0.04, -0.02)); g.add(intermit);
    // faros: carcasa de cristal oscuro + tira LED en ángulo + proyector
    const fz = caraZ(0.62, 0.6, -1) + 0.06; const carc = caja(0.5, 0.11, 0.2, 0.04, MAT.brillante(0x0b0d10)); carc.position.set(s * 0.6, 0.6, fz + 0.04); carc.rotation.y = -s * 0.42; carc.rotation.z = s * 0.08; g.add(carc);
    const refl = caja(0.16, 0.06, 0.02, 0.025, MAT.metal(0xd0d4da, 0.15)); refl.position.set(s * 0.52, 0.59, fz - 0.045); refl.rotation.y = -s * 0.42; g.add(refl);
    const led = caja(0.42, 0.01, 0.02, 0.005, MAT.emisivo(0xe8f2ff, op.faros ?? 2.4)); led.position.set(s * 0.6, 0.64, fz - 0.03); led.rotation.y = -s * 0.42; led.rotation.z = s * 0.08; g.add(led);
    const proy = new THREE.Mesh(new THREE.SphereGeometry(0.03, 20, 12), MAT.emisivo(0xfff6e8, (op.faros ?? 2.4) * 0.4)); proy.position.set(s * 0.68, 0.595, fz - 0.0); g.add(proy);
    // pilotos traseros horizontales
    const tz = caraZ(0.6, 0.86, 1) - 0.04; const pil = caja(0.5, 0.07, 0.1, 0.03, MAT.brillante(0x2a0606)); pil.position.set(s * 0.6, 0.86, tz); pil.rotation.y = s * 0.22; g.add(pil);
    const pled = caja(0.44, 0.012, 0.02, 0.005, MAT.emisivo(0xff1408, op.pilotos ?? 1.6)); pled.position.set(s * 0.6, 0.875, tz + 0.045); pled.rotation.y = s * 0.22; g.add(pled);
  }
  // morro: parrilla ancha (lamas horizontales con una barra cromada, sin emblema), toma inferior, labio
  const fz = caraZ(0.0, 0.46, -1) - 0.015;
  const parr = caja(0.86, 0.25, 0.06, 0.05, negroB); parr.position.set(0, 0.47, fz + 0.035); g.add(parr);
  for (const [w, h, x, y] of [[0.88, 0.014, 0, 0.598], [0.84, 0.014, 0, 0.344], [0.014, 0.25, -0.437, 0.471], [0.014, 0.25, 0.437, 0.471]]) { const m = caja(w, h, 0.02, 0.006, cromo); m.position.set(x, y, fz + 0.0); g.add(m); }
  for (let i = 0; i < 9; i++) { const pt = caja(0.014, 0.21, 0.012, 0.005, MAT.metal(0x55585e, 0.35)); pt.position.set(-0.36 + i * 0.09, 0.47, fz + 0.005); g.add(pt); }
  const marco = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.006, 8, 48), cromo); void marco;
  { const l = caja(0.84, 0.032, 0.03, 0.012, cromo); l.position.set(0, 0.48, fz - 0.012); g.add(l); }
  const bordeP = caja(0.82, 0.012, 0.015, 0.006, cromo); bordeP.position.set(0, 0.61, fz + 0.02); bordeP.visible = false; g.add(bordeP);
  const toma = caja(1.1, 0.08, 0.05, 0.03, negroB); toma.position.set(0, 0.29, fz + 0.045); g.add(toma);
  const labioD = caja(1.2, 0.01, 0.03, 0.005, cromo); labioD.position.set(0, 0.245, fz + 0.04); g.add(labioD);
  { const L = [], R = []; for (let i = 0; i <= 30; i++) { const z = mix(caraZ(0.66, 0.66, -1) + 0.06, G0 + 0.04, i / 30), y = lerpTab(TOP, z) + 0.004; for (const [arr, s] of [[L, -1], [R, 1]]) { const x = s * Math.min(0.66, anchoEn(z, y - 0.03) - 0.06); arr.push(new THREE.Vector3(x, y - 0.006, z)); } }
    const fr = []; for (let i = 0; i <= 20; i++) { const x = mix(-0.6, 0.6, i / 20), z = caraZ(x, 0.66, -1) + 0.035; fr.push(new THREE.Vector3(x, lerpTab(TOP, z) - 0.006, z)); }
    for (const arr of [L, R, fr]) g.add(tubo(arr, 0.0018, MAT.plastico(0x050505, 0.9), 60, 5)); }
  // cola: matrícula lisa (sin caracteres), tira cromada, salidas de escape trapezoidales
  const placa = caja(0.52, 0.11, 0.01, 0.005, MAT.plastico(0xd8d8d0, 0.6)); placa.position.set(0, 0.62, caraZ(0, 0.62, 1) + 0.006); g.add(placa);
  const tira = caja(0.9, 0.012, 0.02, 0.006, cromo); tira.position.set(0, 0.79, caraZ(0, 0.79, 1) + 0.004); g.add(tira);
  for (const s of [-1, 1]) { const e = caja(0.16, 0.05, 0.04, 0.015, cromo); e.position.set(s * 0.52, 0.3, LH - 0.015); g.add(e); const ei = caja(0.14, 0.035, 0.02, 0.01, MAT.plastico(0x050505, 1)); ei.position.set(s * 0.52, 0.3, LH - 0.0); g.add(ei); }
  // pasos de rueda: forro negro
  for (const za of [COCHE.ejeD, COCHE.ejeT]) for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.32, 40, 1, true, -Math.PI / 2 - 1.3, 2.6), new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.95, side: THREE.DoubleSide })); f.rotation.z = Math.PI / 2; f.position.set(s * 0.76, COCHE.rRueda, za); g.add(f); }
  // ruedas
  const ruedas = []; for (const [z, s] of [[COCHE.ejeD, -1], [COCHE.ejeD, 1], [COCHE.ejeT, -1], [COCHE.ejeT, 1]]) { if (op.sinRueda && op.sinRueda(z, s)) continue; const r = rueda(); r.position.set(s * (COCHE.via / 2), COCHE.rRueda, z); if (s < 0) r.rotation.y = Math.PI; g.add(r); ruedas.push(r); }
  const bajosP = caja(A - 0.3, 0.03, 3.3, 0.015, MAT.plastico(0x101113, 0.85)); bajosP.position.set(0, COCHE.sueloBajos + 0.015, 0); g.add(bajosP);
  sombras(g); vidrio.castShadow = false;
  return { grupo: g, ruedas };
}
