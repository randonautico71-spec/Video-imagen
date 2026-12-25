// FRENO DE MANO · turismo genérico (sin marcas ni matrículas legibles), bajos con el cable del freno de mano y freno trasero de disco.
// Marco del coche: suelo en y = 0, morro hacia -z, x a la derecha. Batalla 2,65 m; ejes en z = -1.32 (delante) y z = +1.33 (detrás).
import { THREE, MAT, caja, hueso, tubo, sombras, mix } from './base.js';

export const COCHE = { L: 4.35, A: 1.78, ejeD: -1.32, ejeT: 1.33, rRueda: 0.315, via: 1.52, sueloBajos: 0.17, habitaculo: new THREE.Vector3(-0.0, 0.27, -0.05) };
// el habitáculo (interior.js) se monta en COCHE.habitaculo; el conductor va a la izquierda (x = -0.4)

function extrusion(puntos, ancho, bisel, mat) {   // perfil lateral (z, y) extruido a lo ancho (x), centrado
  const s = new THREE.Shape(); puntos.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y));
  const g = new THREE.ExtrudeGeometry(s, { depth: ancho - 2 * bisel, bevelEnabled: true, bevelThickness: bisel, bevelSize: bisel, bevelSegments: 5, curveSegments: 24 });
  g.rotateY(-Math.PI / 2); g.translate((ancho - 2 * bisel) / 2, 0, 0); g.computeVertexNormals(); return new THREE.Mesh(g, mat);
}
const arco = (zc, r, n = 14) => { const p = []; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; p.push([zc + r * Math.cos(a), 0.3 + r * Math.sin(a)]); } return p; };

export function rueda(op = {}) {   // neumático + llanta genérica de 5 radios; eje = x
  const g = new THREE.Group(), R = COCHE.rRueda, prof = [];
  for (let i = 0; i <= 24; i++) { const a = -Math.PI / 2 + Math.PI * i / 24; prof.push(new THREE.Vector2(R - 0.1 + 0.1 * Math.cos(a) * 1.0 + 0.01, 0.1 * Math.sin(a))); }
  const neu = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), MAT.goma()); neu.rotation.z = Math.PI / 2; g.add(neu);
  if (!op.sinLlanta) { const ll = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.16, 40, 1, true), MAT.metal(0x9da0a6, 0.3)); ll.rotation.z = Math.PI / 2; g.add(ll);
    const cara = new THREE.Mesh(new THREE.CircleGeometry(0.2, 40), MAT.metal(0x2b2d31, 0.5)); cara.rotation.y = Math.PI / 2; cara.position.x = 0.06; g.add(cara);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, r = caja(0.025, 0.17, 0.045, 0.01, MAT.metal(0xaeb1b7, 0.25)); r.position.set(0.07, Math.cos(a) * 0.1, Math.sin(a) * 0.1); r.rotation.x = -a; g.add(r); }
    const cubo = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.03, 24), MAT.metal(0x8d9096, 0.3)); cubo.rotation.z = Math.PI / 2; cubo.position.x = 0.075; g.add(cubo); }
  return sombras(g);
}

export function carroceria(op = {}) {
  const g = new THREE.Group(), pint = MAT.pintura(op.color ?? 0x2c3440), A = COCHE.A;
  const perfil = [[-2.17, 0.36], ...arco(COCHE.ejeD, 0.37).map(([z, y]) => [z, y]).reverse().map(([z, y]) => [z, y]), [-0.95, 0.24], [0.95, 0.24], ...arco(COCHE.ejeT, 0.37).reverse(), [2.17, 0.4], [2.18, 0.62], [2.12, 0.92], [1.6, 1.0], [-0.55, 0.98], [-1.95, 0.82], [-2.2, 0.62]];
  // ojo: arco() devuelve de z+r a z-r; para recorrer de delante a atrás se invierte
  const p2 = [[-2.17, 0.36], ...arco(COCHE.ejeD, 0.37).reverse(), [0.95, 0.24], ...arco(COCHE.ejeT, 0.37).reverse(), [2.17, 0.4], [2.18, 0.62], [2.12, 0.92], [1.6, 1.0], [-0.55, 0.98], [-1.95, 0.82], [-2.2, 0.62]];
  const cuerpo = extrusion(p2, A, 0.07, pint); g.add(cuerpo); void perfil;
  // habitáculo de cristal (más estrecho) y techo
  const vid = extrusion([[-0.62, 0.97], [0.0, 1.38], [1.15, 1.4], [1.85, 1.0]], A - 0.16, 0.05, MAT.cristal()); g.add(vid);
  const techo = extrusion([[-0.05, 1.395], [1.1, 1.415], [1.12, 1.43], [-0.04, 1.41]], A - 0.2, 0.03, pint); g.add(techo);
  for (const s of [-1, 1]) for (const [z0, y0, z1, y1] of [[-0.6, 0.98, 0.0, 1.38], [0.5, 0.98, 0.5, 1.39], [1.82, 1.0, 1.14, 1.4]]) { const pil = hueso(new THREE.Vector3(s * (A / 2 - 0.1), y0, z0), new THREE.Vector3(s * (A / 2 - 0.12), y1, z1), 0.035, 0.03, pint, 12); g.add(pil); }
  // faros y pilotos genéricos (sin logotipo), paragolpes, espejos
  for (const s of [-1, 1]) { const f = caja(0.34, 0.08, 0.06, 0.03, MAT.emisivo(0xfff2dd, op.faros ?? 0.0)); f.position.set(s * 0.6, 0.72, -2.17); g.add(f);
    const pv = caja(0.36, 0.09, 0.05, 0.03, MAT.emisivo(0xff1a10, op.pilotos ?? 0.15)); pv.position.set(s * 0.6, 0.8, 2.17); g.add(pv);
    const esp = caja(0.06, 0.1, 0.16, 0.03, pint); esp.position.set(s * (A / 2 + 0.04), 1.02, -0.55); g.add(esp); }
  const pd = caja(A - 0.05, 0.18, 0.12, 0.06, MAT.plastico(0x151619, 0.6)); pd.position.set(0, 0.38, -2.15); g.add(pd);
  const pt = pd.clone(); pt.position.z = 2.15; g.add(pt);
  const placa = caja(0.52, 0.11, 0.01, 0.005, MAT.plastico(0xd8d8d0, 0.6)); placa.position.set(0, 0.5, 2.215); g.add(placa);   // matrícula lisa, sin caracteres
  // ruedas
  const ruedas = []; for (const [z, s] of [[COCHE.ejeD, -1], [COCHE.ejeD, 1], [COCHE.ejeT, -1], [COCHE.ejeT, 1]]) { if (op.sinRueda && op.sinRueda(z, s)) continue; const r = rueda(); r.position.set(s * (COCHE.via / 2), COCHE.rRueda, z); if (s < 0) r.rotation.y = Math.PI; g.add(r); ruedas.push(r); }
  // bajos planos (oscuro) para que desde abajo no se vea el interior
  const bajos = caja(A - 0.12, 0.04, 3.2, 0.02, MAT.plastico(0x101113, 0.85)); bajos.position.set(0, COCHE.sueloBajos + 0.02, 0.0); g.add(bajos);
  sombras(g); g.traverse(o => { if (o.isMesh && o.material === MAT.cristal()) o.castShadow = false; });
  return { grupo: g, ruedas };
}

// ---------------------------------------------------------------- freno trasero de disco con pinza de palanca (eje x; +x hacia fuera)
export function frenoTrasero(op = {}) {
  const g = new THREE.Group(), lado = op.lado ?? 1;
  const disco = new THREE.Group(); g.add(disco);
  const pista = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.012, 64, 1), MAT.metal(0x8c8f94, 0.32)); pista.rotation.z = Math.PI / 2; disco.add(pista);
  const surco = new THREE.Mesh(new THREE.RingGeometry(0.085, 0.138, 64, 1), new THREE.MeshStandardMaterial({ color: 0x9a9da2, metalness: 1, roughness: 0.22 })); surco.rotation.y = Math.PI / 2; surco.position.x = 0.0062; disco.add(surco);
  const surco2 = surco.clone(); surco2.rotation.y = -Math.PI / 2; surco2.position.x = -0.0062; disco.add(surco2);
  const camp = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.045, 48), MAT.hierro()); camp.rotation.z = Math.PI / 2; camp.position.x = 0.025; disco.add(camp);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, e = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.04, 12), MAT.metal(0xb5b7bb, 0.25)); e.rotation.z = Math.PI / 2; e.position.set(0.06, Math.cos(a) * 0.05, Math.sin(a) * 0.05); disco.add(e); }
  const buje = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 24), MAT.metal(0x6e7176, 0.4)); buje.rotation.z = Math.PI / 2; buje.position.x = 0.055; disco.add(buje);
  // mangueta y brazo de suspensión
  const mang = caja(0.05, 0.22, 0.12, 0.02, MAT.hierro()); mang.position.set(-0.06, 0.02, 0); g.add(mang);
  // pinza flotante: arriba-detrás del eje
  const ang = op.angulo ?? 0.6, pc = new THREE.Group(); pc.position.set(0, Math.sin(ang) * 0.118, Math.cos(ang) * 0.118); pc.rotation.x = -(Math.PI / 2 - ang); g.add(pc);
  // dentro de pc: y = radial hacia fuera, z = tangente, x = a lo ancho del disco
  const cuerpo = caja(0.075, 0.055, 0.105, 0.012, MAT.metal(0x5d6066, 0.55)); cuerpo.position.set(0, 0.018, 0); pc.add(cuerpo);
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 32), MAT.metal(0x6a6d72, 0.45)); piston.rotation.z = Math.PI / 2; piston.position.set(-0.045, 0.0, 0); pc.add(piston);
  const soporte = caja(0.03, 0.06, 0.15, 0.01, MAT.hierro()); soporte.position.set(-0.05, -0.02, 0); pc.add(soporte);
  // palanca de la pinza (donde engancha el cable), por el lado de dentro
  const palP = new THREE.Group(); palP.position.set(-0.07, 0.0, 0.0); pc.add(palP); const brazoP = caja(0.008, 0.012, 0.06, 0.003, MAT.metal(0x7a7d82, 0.4)); brazoP.position.z = 0.03; palP.add(brazoP);
  const muelle = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 10; muelle.push(new THREE.Vector3(-0.07 + 0.006 * Math.cos(a), 0.006 * Math.sin(a), 0.06 + i / 60 * 0.03)); } pc.add(tubo(muelle, 0.0012, MAT.metal(0x8a8d92, 0.4), 200, 6));
  // pastillas: soporte metálico + material de fricción; holgura y desgaste por parámetros
  const past = (s) => { const p = new THREE.Group(); const plat = caja(0.004, 0.05, 0.095, 0.004, MAT.metal(0x4a4d52, 0.5)); const fric = caja(0.011, 0.044, 0.09, 0.006, new THREE.MeshStandardMaterial({ color: 0x3a3532, roughness: 0.95 })); p.add(plat, fric); p.userData = { plat, fric, s }; pc.add(p); return p; };
  const pIn = past(-1), pOut = past(1);
  const fija = (holgura = 0.0015, gastoIn = 0, gastoOut = 0) => {   // holgura en m entre pastilla y disco; gasto 0..1 (1 = media pastilla)
    for (const [p, gasto] of [[pIn, gastoIn], [pOut, gastoOut]]) { const s = p.userData.s, e = 0.011 * (1 - 0.55 * gasto); p.userData.fric.scale.x = e / 0.011;
      const xf = s * (0.006 + holgura + e / 2); p.userData.fric.position.x = xf; p.userData.plat.position.x = s * (0.006 + holgura + e + 0.002); }
    piston.position.x = -(0.006 + holgura + 0.011 * (1 - 0.55 * gastoIn) + 0.004 + 0.015); };
  fija(op.holgura ?? 0.0015, op.gastoIn ?? 0, op.gastoOut ?? 0);
  if (lado < 0) g.scale.x = -1;
  sombras(g);
  // punto de enganche del cable (en coordenadas del grupo g)
  const enganche = () => { const v = new THREE.Vector3(); brazoP.updateWorldMatrix(true, false); brazoP.getWorldPosition(v); return v; };
  return { grupo: g, disco, pinza: pc, fija, pastillas: [pIn, pOut], enganche, palanca: palP };
}

// ---------------------------------------------------------------- bajos: túnel, escape, depósito, eje trasero, muelles, amortiguadores
export function bajos() {
  const g = new THREE.Group(), y0 = COCHE.sueloBajos;
  const tunel = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 2.0, 24, 1, true, Math.PI / 2, Math.PI), MAT.plastico(0x15161a, 0.8)); tunel.rotation.x = Math.PI / 2; tunel.position.set(0, y0 + 0.02, -0.5); tunel.material.side = THREE.DoubleSide; g.add(tunel);
  for (let i = -4; i <= 5; i++) { const n = caja(1.5, 0.012, 0.03, 0.005, MAT.plastico(0x1d1e22, 0.75)); n.position.set(0, y0 - 0.002, i * 0.3); g.add(n); }   // nervios del piso
  const esc = tubo([new THREE.Vector3(0.05, 0.12, -1.9), new THREE.Vector3(0.05, 0.13, -0.6), new THREE.Vector3(0.1, 0.13, 0.4), new THREE.Vector3(0.35, 0.14, 1.2), new THREE.Vector3(0.45, 0.16, 2.0)], 0.024, MAT.metal(0x6d6862, 0.55), 160, 14); g.add(esc);
  const silen = caja(0.34, 0.16, 0.5, 0.06, MAT.metal(0x5d5852, 0.6)); silen.position.set(0.42, 0.17, 1.75); g.add(silen);
  const dep = caja(0.9, 0.18, 0.5, 0.06, MAT.plastico(0x1a1b1e, 0.85)); dep.position.set(-0.25, 0.25 - 0.1 + 0.0, 0.75); g.add(dep);
  const eje = hueso(new THREE.Vector3(-0.62, 0.3, COCHE.ejeT), new THREE.Vector3(0.62, 0.3, COCHE.ejeT), 0.04, 0.04, MAT.hierro(), 18); g.add(eje);   // eje torsional
  for (const s of [-1, 1]) { const brazoE = hueso(new THREE.Vector3(s * 0.6, 0.28, 0.85), new THREE.Vector3(s * 0.66, 0.3, COCHE.ejeT), 0.035, 0.04, MAT.hierro(), 16); g.add(brazoE);
    const m = []; for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI * 12; m.push(new THREE.Vector3(s * 0.55 + 0.06 * Math.cos(a), 0.33 + i / 120 * 0.26, COCHE.ejeT + 0.12 + 0.06 * Math.sin(a))); } g.add(tubo(m, 0.008, MAT.metal(0x2a2c30, 0.5), 480, 8));
    const am = hueso(new THREE.Vector3(s * 0.62, 0.3, COCHE.ejeT + 0.2), new THREE.Vector3(s * 0.6, 0.62, COCHE.ejeT + 0.28), 0.02, 0.025, MAT.metal(0x222326, 0.4), 14); g.add(am); }
  return sombras(g);
}

// ---------------------------------------------------------------- cable del freno de mano: de la palanca al compensador (Y) y a las dos pinzas
// devuelve los tubos (funda + alma) y una función para cambiar la holgura (curva en el tramo) y el brillo ámbar
export function cable(desde, compensador, hasta) {   // desde: base de la palanca; hasta: [enganche izq, enganche der] (coordenadas del coche)
  const g = new THREE.Group(), funda = MAT.plastico(0x0c0c0d, 0.45);
  const ambar = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.4, metalness: 0.6, emissive: 0xff9a1a, emissiveIntensity: 0 });
  const delantero = (curva = 0) => [desde.clone(), desde.clone().add(new THREE.Vector3(0, -0.2, 0.05)), new THREE.Vector3(desde.x, COCHE.sueloBajos - 0.02, desde.z + 0.25),
    new THREE.Vector3(0.02, COCHE.sueloBajos - 0.035 - curva * 0.05, mix(desde.z + 0.25, compensador.z, 0.5)), compensador.clone().add(new THREE.Vector3(0, 0, -0.08))];
  const trasero = (h, curva = 0) => { const m = compensador.clone().lerp(h, 0.5); m.y -= 0.03 + curva * 0.06; return [compensador.clone().add(new THREE.Vector3(Math.sign(h.x) * 0.04, 0, 0.05)), m, h.clone().add(new THREE.Vector3(-Math.sign(h.x) * 0.1, 0, -0.05)), h.clone()]; };
  let piezas = [];
  const fija = (curva = 0, brillo = 0) => {
    for (const p of piezas) { g.remove(p); p.geometry.dispose(); } piezas = [];
    ambar.emissiveIntensity = brillo * 2.2;
    const t1 = tubo(delantero(curva), 0.0019, brillo > 0 ? ambar : funda, 160, 8); g.add(t1); piezas.push(t1);
    for (const h of hasta) { const t = tubo(trasero(h, curva), 0.0019, brillo > 0 ? ambar : funda, 100, 8); g.add(t); piezas.push(t);
      const term = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.02, 12), MAT.metal(0x9a9da2, 0.3)); term.position.copy(h); g.add(term); piezas.push(term); }
  };
  // compensador (pieza en Y) y su varilla
  const comp = new THREE.Group(); comp.position.copy(compensador); const cuerpoY = caja(0.1, 0.018, 0.03, 0.006, MAT.metal(0x7c7f84, 0.4)); const varY = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.1, 12), MAT.metal(0xa0a3a8, 0.3)); varY.rotation.x = Math.PI / 2; varY.position.z = -0.05; comp.add(cuerpoY, varY); g.add(comp);
  fija(0, 0); sombras(g);
  return { grupo: g, fija, compensador: comp, curvaDelantero: (c) => new THREE.CatmullRomCurve3(delantero(c), false, 'centripetal'), curvaTrasero: (h, c) => new THREE.CatmullRomCurve3(trasero(h, c), false, 'centripetal') };
}
