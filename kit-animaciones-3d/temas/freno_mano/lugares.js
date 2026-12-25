// FRENO DE MANO · lugares: taller con elevador de dos columnas y neón frío; calle en cuesta de noche con farolas y pared de ladrillo.
import { THREE, MAT, TEX, caja, hueso, sombras } from './base.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

let rectIni = false;
export function taller(scene) {
  if (!rectIni) { RectAreaLightUniformsLib.init(); rectIni = true; }
  const g = new THREE.Group();
  const hc = TEX.hormigon().clone(), hr = TEX.hormigonR().clone(); for (const t of [hc, hr]) { t.repeat.set(4, 4); t.needsUpdate = true; }
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshStandardMaterial({ map: hc, roughnessMap: hr, roughness: 0.55, metalness: 0.0 })); suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; g.add(suelo);
  // juntas de dilatación del suelo
  for (let i = -3; i <= 3; i++) { const j = new THREE.Mesh(new THREE.PlaneGeometry(16, 0.012), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 })); j.rotation.x = -Math.PI / 2; j.position.set(0, 0.001, i * 2.4); g.add(j); }
  const pared = new THREE.MeshStandardMaterial({ color: 0x6f7378, roughness: 0.85 });
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(16, 5), pared); fondo.position.set(0, 2.5, -7.5); fondo.receiveShadow = true; g.add(fondo);
  const izq = new THREE.Mesh(new THREE.PlaneGeometry(16, 5), pared); izq.position.set(-6.5, 2.5, 0); izq.rotation.y = Math.PI / 2; izq.receiveShadow = true; g.add(izq);
  const zocalo = caja(16, 1.1, 0.04, 0.01, new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.7 })); zocalo.position.set(0, 0.55, -7.48); g.add(zocalo);
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.95 })); techo.position.y = 4.4; techo.rotation.x = Math.PI / 2; g.add(techo);
  // banco de trabajo y armario de herramientas (formas sencillas, sin rótulos)
  const banco = caja(2.0, 0.9, 0.7, 0.02, MAT.metal(0x4a5058, 0.6)); banco.position.set(-6.0, 0.45, -3.6); banco.rotation.y = Math.PI / 2; g.add(banco);
  const arm = caja(1.2, 1.6, 0.5, 0.02, new THREE.MeshStandardMaterial({ color: 0x7a1f1c, roughness: 0.5, metalness: 0.3 })); arm.position.set(-2.8, 0.8, -7.2); g.add(arm);
  for (let i = 0; i < 6; i++) { const c = caja(1.1, 0.01, 0.01, 0.003, MAT.metal(0xb0b3b8, 0.3)); c.position.set(-2.8, 0.25 + i * 0.25, -6.94); g.add(c); }
  const neu = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.1, 16, 32), MAT.goma()); neu.rotation.x = Math.PI / 2; for (let i = 0; i < 3; i++) { const n = neu.clone(); n.position.set(3.2, 0.1 + i * 0.2, -6.6); g.add(n); }
  // elevador de dos columnas
  const col = new THREE.MeshStandardMaterial({ color: 0x2f4a6a, roughness: 0.45, metalness: 0.4 });
  const columnas = [], brazos = new THREE.Group(); g.add(brazos);
  for (const s of [-1, 1]) { const c = caja(0.32, 3.6, 0.32, 0.03, col); c.position.set(s * 1.45, 1.8, 0); g.add(c); columnas.push(c);
    const base = caja(0.6, 0.04, 0.6, 0.01, MAT.metal(0x3b3d40, 0.6)); base.position.set(s * 1.45, 0.02, 0); g.add(base); }
  const viga = caja(3.2, 0.2, 0.25, 0.02, col); viga.position.set(0, 3.7, 0); g.add(viga);
  for (const s of [-1, 1]) for (const z of [-1, 1]) { const b = caja(1.0, 0.07, 0.12, 0.02, MAT.metal(0x55585e, 0.5)); b.position.set(s * 0.95, 0, z * 0.55); b.rotation.y = s * z * 0.5; brazos.add(b);
    const taco = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 20), MAT.goma()); taco.position.set(s * 0.55, 0.06, z * 0.95); brazos.add(taco); }
  // neones: tubos emisivos + luz de área fría
  const luces = [];
  for (const [x, z] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.6], [1.2, 1.6]]) { const t = caja(0.08, 0.05, 1.4, 0.02, MAT.emisivo(0xe8f2ff, 3.0)); t.position.set(x, 4.3, z); g.add(t);
    const L = new THREE.RectAreaLight(0xdfeaff, 14, 0.12, 1.4); L.position.set(x, 4.27, z); L.lookAt(x, 0, z); g.add(L); luces.push(L); }
  const sol = new THREE.DirectionalLight(0xdfe8ff, 1.4); sol.position.set(1.5, 6, 2.5); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); const sc = sol.shadow.camera; sc.left = -5; sc.right = 5; sc.top = 5; sc.bottom = -5; sc.near = 1; sc.far = 12; sol.shadow.bias = -0.0005; sol.shadow.radius = 4; g.add(sol);
  scene.add(new THREE.HemisphereLight(0xcdd8ea, 0x2a2826, 0.7));
  sombras(g, true, true); suelo.castShadow = false;
  return { grupo: g, brazos, fijaAltura: (h) => { brazos.position.y = 0.06 + h; } };
}

export function cuesta(scene, pend = 0.09) {   // calle residencial inclinada: la pendiente sube hacia -z (el coche aparca de cola hacia abajo)
  const g = new THREE.Group(), ang = Math.atan(pend), inc = new THREE.Group(); inc.rotation.x = ang; g.add(inc);   // todo en el marco inclinado
  const at = TEX.asfalto().clone(), an = TEX.asfaltoN().clone(); for (const t of [at, an]) { t.repeat.set(6, 30); t.needsUpdate = true; }
  const calz = new THREE.Mesh(new THREE.PlaneGeometry(7, 60), new THREE.MeshStandardMaterial({ map: at, normalMap: an, roughness: 0.82 })); calz.rotation.x = -Math.PI / 2; calz.receiveShadow = true; inc.add(calz);
  const acera = caja(2.2, 0.15, 60, 0.02, new THREE.MeshStandardMaterial({ color: 0x77736c, roughness: 0.9 })); acera.position.set(4.6, 0.075, 0); inc.add(acera);
  const bord = caja(0.15, 0.16, 60, 0.02, new THREE.MeshStandardMaterial({ color: 0x9a968e, roughness: 0.8 })); bord.position.set(3.55, 0.08, 0); inc.add(bord);
  const lt = TEX.ladrillo().clone(), ln = TEX.ladrilloN().clone(); for (const t of [lt, ln]) { t.repeat.set(12, 1.5); t.needsUpdate = true; }
  lt.repeat.set(12, 3); ln.repeat.set(12, 3); const pared = new THREE.Mesh(new THREE.BoxGeometry(0.3, 6.4, 60), new THREE.MeshStandardMaterial({ map: lt, normalMap: ln, roughness: 0.9 })); pared.position.set(5.85, 0.6, 0); pared.rotation.x = -ang; /* hiladas horizontales: el muro no se inclina con la calle */ pared.receiveShadow = true; pared.castShadow = true; inc.add(pared);
  // farolas naranjas (sodio) cada 18 m
  const farolas = [];
  for (const z of [-20, -2, 16]) { const p = new THREE.Group(); p.position.set(4.0, 0.15, z); p.rotation.x = -ang; /* mástil vertical */
    const mastil = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 5.2, 16), MAT.metal(0x3a3c40, 0.6)); mastil.position.y = 2.6; p.add(mastil);
    const brazo = hueso(new THREE.Vector3(0, 5.1, 0), new THREE.Vector3(-1.0, 5.3, 0), 0.04, 0.035, MAT.metal(0x3a3c40, 0.6), 12); p.add(brazo);
    const lum = caja(0.45, 0.1, 0.22, 0.04, MAT.metal(0x2a2c30, 0.6)); lum.position.set(-1.05, 5.25, 0); p.add(lum);
    const bom = caja(0.38, 0.03, 0.17, 0.015, MAT.emisivo(0xffa040, 6)); bom.position.set(-1.05, 5.19, 0); p.add(bom);
    const L = new THREE.SpotLight(0xff9a3c, 120, 22, 1.05, 0.65, 1.6); L.position.set(-1.05, 5.15, 0); L.target.position.set(-1.6, 0, 0); p.add(L, L.target);
    L.castShadow = true; L.shadow.mapSize.set(1024, 1024); L.shadow.bias = -0.0004; L.shadow.radius = 5; farolas.push(L); inc.add(p); }
  // casas de enfrente (siluetas con ventanas cálidas)
  for (let i = 0; i < 5; i++) { const c = caja(6, 6 + (i % 2) * 2, 5, 0.05, new THREE.MeshStandardMaterial({ color: 0x1b1c22, roughness: 0.95 })); c.position.set(-8, 3, -24 + i * 12); c.rotation.x = -ang; inc.add(c);
    for (let k = 0; k < 4; k++) { const v = caja(0.05, 0.9, 0.7, 0.01, MAT.emisivo(k % 3 ? 0xffb867 : 0x2a2a30, k % 3 ? 1.4 : 0.1)); v.position.set(-4.98, 2 + (k % 2) * 2.5, -26 + i * 12 + (k > 1 ? 2.5 : 0)); inc.add(v); } }
  scene.add(new THREE.HemisphereLight(0x2a3550, 0x0c0a08, 0.25)); const luna = new THREE.DirectionalLight(0x7f97c8, 0.35); luna.position.set(-6, 9, 4); scene.add(luna);
  sombras(g, true, true); calz.castShadow = false;
  return { grupo: g, inclinado: inc, farolas, ang };
}
