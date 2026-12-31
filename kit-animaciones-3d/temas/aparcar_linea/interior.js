// APARCAR EN LÍNEA · interior del compacto (marco del coche: suelo y = 0, morro -z, x a la derecha; conductor a la izquierda, x = -0,38).
// Salpicadero sin marcas, volante de tres radios con aro de cuero, palanca de cambios, asientos, puertas, techo y retrovisor interior.
// Manos con mangas de sudadera que agarran el aro: se mueven con el volante y lo sueltan para recolocarse (mano sobre mano).
import { THREE, MAT, caja, hueso, tubo, sombras, mix, cl } from './base.js';

export const VOL = { c: new THREE.Vector3(-0.38, 0.93, -0.27), incl: 0.42, R: 0.185, r: 0.0165 };   // centro, inclinación (rad desde la vertical), radios
export const HOMBROS = [new THREE.Vector3(-0.58, 1.13, 0.36), new THREE.Vector3(-0.18, 1.13, 0.36)];

export function habitaculo(op = {}) {
  const g = new THREE.Group(), graf = MAT.plastico(0x202226, 0.72), negro = MAT.plastico(0x121316, 0.6), tela = MAT.plastico(0x2b2d31, 0.95), claro = MAT.plastico(0x55575c, 0.9);
  const salp = caja(1.58, 0.26, 0.5, 0.08, graf); salp.position.set(0, 0.86, -0.62); g.add(salp);
  const sup = caja(1.58, 0.06, 0.5, 0.03, MAT.plastico(0x18191c, 0.85)); sup.position.set(0, 1.0, -0.66); sup.rotation.x = 0.12; g.add(sup);
  const visera = caja(0.38, 0.08, 0.18, 0.04, negro); visera.position.set(-0.38, 1.04, -0.5); g.add(visera);
  const cuadro = caja(0.32, 0.1, 0.02, 0.01, MAT.brillante(0x07080a)); cuadro.position.set(-0.38, 0.99, -0.43); cuadro.rotation.x = -0.25; g.add(cuadro);
  for (const x of [-0.46, -0.3]) { const esf = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.036, 32), MAT.emisivo(0xdfe8ff, 0.5)); esf.position.set(x, 0.99, -0.418); esf.rotation.x = -0.25; g.add(esf); }   // relojes sin cifras
  const pant = caja(0.22, 0.13, 0.02, 0.01, MAT.brillante(0x050608)); pant.position.set(0.02, 1.02, -0.5); pant.rotation.x = -0.2; g.add(pant);
  for (const x of [-0.12, 0.16, -0.72, 0.72]) { const sal = caja(0.08, 0.04, 0.02, 0.008, MAT.plastico(0x0a0a0c, 0.9)); sal.position.set(x, 0.91, -0.37); g.add(sal); }
  const cons = caja(0.24, 0.32, 0.7, 0.04, graf); cons.position.set(0, 0.36, 0.0); g.add(cons);
  const consF = caja(0.24, 0.42, 0.12, 0.04, graf); consF.position.set(0, 0.6, -0.38); consF.rotation.x = 0.4; g.add(consF);
  const cambio = new THREE.Group(); cambio.position.set(0, 0.53, -0.18); const fuelle = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.08, 20), MAT.cuero(0x111111, 4)); fuelle.position.y = 0.03; cambio.add(fuelle);
  const vara = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.12, 12), MAT.metal(0x2a2c30, 0.4)); vara.position.y = 0.1; cambio.add(vara);
  const pomo = new THREE.Mesh(new THREE.SphereGeometry(0.03, 24, 14), MAT.cuero(0x121212, 3)); pomo.scale.set(1, 0.9, 1.15); pomo.position.y = 0.17; cambio.add(pomo); cambio.rotation.x = 0.25; g.add(cambio);   // marcha atrás
  const asiento = (x) => { const s = new THREE.Group(); s.position.set(x, 0, 0.42);
    const coj = caja(0.5, 0.13, 0.52, 0.06, tela); coj.position.set(0, 0.36, 0); const resp = caja(0.5, 0.64, 0.12, 0.06, tela); resp.position.set(0, 0.74, 0.3); resp.rotation.x = -0.24;
    const lat = caja(0.07, 0.5, 0.14, 0.03, tela); lat.position.set(-0.23, 0.72, 0.27); lat.rotation.x = -0.24; const lat2 = lat.clone(); lat2.position.x = 0.23;
    const cab = caja(0.26, 0.19, 0.1, 0.05, tela); cab.position.set(0, 1.15, 0.42); cab.rotation.x = -0.14; s.add(coj, resp, lat, lat2, cab); return s; };
  g.add(asiento(-0.38), asiento(0.38));
  const banq = caja(1.35, 0.15, 0.48, 0.06, tela); banq.position.set(0, 0.4, 1.12); g.add(banq); const respT = caja(1.35, 0.55, 0.1, 0.05, tela); respT.position.set(0, 0.72, 1.4); respT.rotation.x = -0.25; g.add(respT);
  for (const x of [-0.45, 0, 0.45]) { const cb = caja(0.22, 0.16, 0.08, 0.04, tela); cb.position.set(x, 1.04, 1.48); cb.rotation.x = -0.2; g.add(cb); }
  for (const s of [-1, 1]) { const p = caja(0.06, 0.55, 2.2, 0.03, MAT.plastico(0x1c1d21, 0.8)); p.position.set(s * 0.76, 0.55, 0.35); g.add(p);
    const brazo = caja(0.09, 0.05, 0.5, 0.02, tela); brazo.position.set(s * 0.71, 0.66, 0.05); g.add(brazo); const tir = caja(0.02, 0.04, 0.12, 0.01, MAT.metal(0x8a8d92, 0.3)); tir.position.set(s * 0.72, 0.8, -0.1); g.add(tir); }
  const pies = caja(1.56, 0.62, 0.5, 0.04, MAT.plastico(0x111215, 0.95)); pies.position.set(0, 0.48, -0.86); g.add(pies);   // hueco de pies y mamparo
  for (const s of [-1, 1]) { const lat = caja(0.05, 0.6, 1.0, 0.02, MAT.plastico(0x141518, 0.9)); lat.position.set(s * 0.77, 0.5, -0.55); g.add(lat); }
  const suelo = caja(1.5, 0.04, 2.4, 0.01, MAT.plastico(0x15161a, 0.98)); suelo.position.set(0, 0.18, 0.3); g.add(suelo);
  const techo = caja(1.4, 0.03, 1.7, 0.02, claro); techo.position.set(0, 1.4, 0.55); g.add(techo);
  const ret = caja(0.24, 0.06, 0.02, 0.02, negro); ret.position.set(0, 1.27, -0.42); ret.rotation.x = 0.15; g.add(ret);
  const retL = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.05), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.03 })); retL.position.set(0, 1.27, -0.408); retL.rotation.x = 0.15; g.add(retL);
  // columna y volante
  const vol = new THREE.Group(); vol.position.copy(VOL.c); vol.rotation.x = -VOL.incl; g.add(vol);   // plano del aro: xy local; normal +z hacia el conductor
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.32, 20), negro); col.rotation.x = Math.PI / 2; col.position.z = -0.17; vol.add(col);
  const giro = new THREE.Group(); vol.add(giro);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(VOL.R, VOL.r, 18, 96), MAT.cuero(0x0f0f10, 10)); giro.add(aro);
  const buje = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), MAT.plastico(0x15161a, 0.5)); buje.scale.set(0.078, 0.062, 0.03); buje.position.z = 0.022; giro.add(buje);   // almohadilla del airbag, redondeada
  const aroB = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.006, 8, 48), MAT.plastico(0x2a2c30, 0.35)); aroB.scale.set(1.1, 0.88, 1); aroB.position.z = 0.012; giro.add(aroB);
  for (const a of [Math.PI / 2 + 0.05, -Math.PI / 2 - 0.05, Math.PI]) { const p = hueso(new THREE.Vector3(0, 0, 0.01), new THREE.Vector3(Math.cos(a) * VOL.R * 0.95, Math.sin(a) * VOL.R * 0.95 * (a === Math.PI ? 1 : 0.15) - (a === Math.PI ? 0 : 0.02), 0), 0.016, 0.012, MAT.plastico(0x1d1f23, 0.6), 12); if (a !== Math.PI) p.rotation.z = 0; giro.add(p); }
  // radios horizontales (izq, der) y uno abajo
  giro.children.slice(-3).forEach((m) => giro.remove(m));
  for (const [x, y] of [[-1, 0], [1, 0], [0, -1]]) giro.add(hueso(new THREE.Vector3(x * 0.05, y * 0.045, 0.01), new THREE.Vector3(x * VOL.R * 0.96, y * VOL.R * 0.96, 0), 0.017, 0.012, MAT.plastico(0x1d1f23, 0.6), 12));
  const marca = caja(0.03, 0.012, 0.006, 0.003, MAT.plastico(0x9a9da2, 0.5)); marca.position.set(0, VOL.R, 0.012); giro.add(marca);   // marca de centro (sin logotipo)
  sombras(g);
  return { grupo: g, volante: giro, volG: vol, cambio };
}

// ---------------------------------------------------------------- mano agarrando el aro (en el marco local del volante)
// Para un ángulo φ del aro (0 = derecha, π/2 = arriba): t tangente, n radial hacia fuera, b normal hacia el conductor (+z local).
// Los cuatro dedos rodean el tubo del aro por fuera y por detrás; la palma apoya por delante; el pulgar va por dentro del aro.
function manoAro(lado = 1) {
  const g = new THREE.Group(), piel = MAT.piel(), partes = new THREE.Group(); g.add(partes);
  const construir = (cierre = 1) => {
    partes.clear(); const r = VOL.r;
    // marco local de la mano: x = n (radial fuera), y = t (tangente), z = b (hacia el conductor). Origen en el centro del tubo.
    const dedos = [{ y: 0.026, L: [0.042, 0.026, 0.02], r: 0.0088 }, { y: 0.006, L: [0.046, 0.029, 0.021], r: 0.0092 }, { y: -0.014, L: [0.043, 0.027, 0.02], r: 0.0088 }, { y: -0.032, L: [0.034, 0.021, 0.018], r: 0.0078 }];
    for (const d of dedos) { const yy = d.y * lado; let th = 1.05, pts = [];   // ángulo alrededor del tubo medido desde +z (conductor) hacia +x (fuera)
      const Rc = r + d.r + 0.001; const mcp = new THREE.Vector3(Math.sin(th) * (Rc + 0.012), yy, Math.cos(th) * (Rc + 0.012) + 0.006); pts.push(mcp); let p = mcp;
      const tot = d.L[0] + d.L[1] + d.L[2]; for (let k = 0; k < 3; k++) { const da = (d.L[k] / tot) * 2.25 * mix(0.55, 1, cierre); th += da; const rr = Rc + (1 - cierre) * 0.012 * (k + 1); const q = new THREE.Vector3(Math.sin(th) * rr, yy, Math.cos(th) * rr); pts.push(q); p = q; }   // envuelven ~130° desde el borde exterior por detrás del aro; las puntas quedan ocultas
      for (let k = 0; k < 3; k++) partes.add(hueso(pts[k], pts[k + 1], d.r * 1.15 * (1 - k * 0.07), d.r * 1.15 * (1 - (k + 1) * 0.07), piel, 10)); }
    // palma: elipsoide aplanado por delante del aro
    const palma = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), piel); palma.scale.set(0.022, 0.048, 0.036); palma.position.set(0.006, -0.002 * lado, r + 0.028); palma.rotation.x = 0; partes.add(palma);
    const dorso = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), piel); dorso.scale.set(0.024, 0.045, 0.028); dorso.position.set(r + 0.01, -0.002 * lado, r + 0.02); partes.add(dorso);
    // pulgar: por dentro del aro (hacia el centro, -x), sobre la cara del conductor
    // pulgar tendido sobre la cara del aro, siguiendo el tubo (no cruza hacia el centro)
    const t0 = new THREE.Vector3(0.004, 0.022 * lado, r + 0.032), t1 = new THREE.Vector3(-0.006, 0.036 * lado, r + 0.013), t2 = new THREE.Vector3(-0.012, 0.047 * lado, r + 0.004);
    partes.add(hueso(t0, t1, 0.0125, 0.0108, piel, 10), hueso(t1, t2, 0.0108, 0.0092, piel, 10));
    g.userData.muneca = new THREE.Vector3(0.012, -0.03 * lado, r + 0.07);
  };
  construir(1); g.userData.construir = construir; partes.scale.setScalar(1.12); return sombras(g);
}

// brazos completos: mano en el aro → muñeca → codo (IK de dos huesos) → hombro. Mangas de sudadera.
export function brazos(hab, op = {}) {
  const g = new THREE.Group(); hab.grupo.add(g);
  const manos = [manoAro(-1), manoAro(1)]; manos.forEach(m => hab.volG.add(m));
  const sud = MAT.sudadera(), piel = MAT.piel(); let viejo = null;
  // estado de cada mano: ángulo en el aro (marco del volante sin girar), agarre (0..1), separación del aro
  const poner = (m, phi, agarre, sep) => { const n = new THREE.Vector3(Math.cos(phi), Math.sin(phi), 0), t = new THREE.Vector3(-Math.sin(phi), Math.cos(phi), 0);
    const c = n.clone().multiplyScalar(VOL.R).add(new THREE.Vector3(0, 0, sep)).addScaledVector(n, sep * 0.6);
    m.matrix.makeBasis(n, t, new THREE.Vector3(0, 0, 1)).setPosition(c); m.matrixAutoUpdate = false; m.matrixWorldNeedsUpdate = true; if (m.userData.agarre !== agarre) { m.userData.construir(agarre); m.userData.agarre = agarre; } };
  const actualizar = (ang, estado) => {   // estado: [{phi, agarre, sep}, {…}] (izquierda, derecha); ang: giro del volante (rad, + a la derecha = horario visto por el conductor)
    hab.volante.rotation.z = -ang;
    poner(manos[0], estado[0].phi, estado[0].agarre, estado[0].sep); poner(manos[1], estado[1].phi, estado[1].agarre, estado[1].sep);
    hab.grupo.updateMatrixWorld(true);
    if (viejo) g.remove(viejo); const gg = new THREE.Group(); viejo = gg; g.add(gg);
    const inv = new THREE.Matrix4().copy(hab.grupo.matrixWorld).invert();
    manos.forEach((m, i) => { const w = m.userData.muneca.clone().applyMatrix4(m.matrixWorld).applyMatrix4(inv), h = HOMBROS[i].clone();
      const L1 = 0.3, L2 = 0.27, d = Math.min(h.distanceTo(w), L1 + L2 - 0.005), u = w.clone().sub(h).normalize(), a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, L1 * L1 - a * a));
      const abajo = new THREE.Vector3(i ? 0.5 : -0.5, -1, 0.15).normalize(), perp = abajo.sub(u.clone().multiplyScalar(abajo.dot(u))).normalize(), codo = h.clone().addScaledVector(u, a).addScaledVector(perp, hh);
      const w2 = h.clone().addScaledVector(u, d), muneca = w;   // la muñeca real (la mano manda)
      const puno = codo.clone().lerp(muneca, 0.8);
      gg.add(hueso(h, codo, 0.058, 0.05, sud, 16), hueso(codo, puno, 0.05, 0.042, sud, 16), hueso(puno.clone().lerp(muneca, -0.05), muneca, 0.028, 0.026, piel, 12));
      const pu = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.008, 8, 24), sud); pu.position.copy(puno); pu.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), muneca.clone().sub(codo).normalize()); gg.add(pu); void w2; });
    sombras(gg);
  };
  return { manos, actualizar };
}

// guion de manos: dado el ángulo del volante a(t) (función), devuelve estados con mano sobre mano.
// Cada mano agarra en su posición de reposo (izq ~ 10 h, der ~ 2 h) y acompaña al aro hasta ±80°; entonces suelta (la otra sujeta) y vuelve.
export function manoSobreMano(a, t, dt = 1 / 60) {
  const base = [Math.PI * 0.8, Math.PI * 0.2], lim = 1.25; const est = [];
  // simulación determinista desde t = 0
  let sims = [{ off: 0, suelta: 0 }, { off: 0, suelta: 0 }], ang0 = a(0); const N = Math.max(1, Math.round(t / dt));
  for (let k = 1; k <= N; k++) { const tk = Math.min(t, k * dt), an = a(tk), d = an - ang0; ang0 = an;
    for (let i = 0; i < 2; i++) { const s = sims[i], otra = sims[1 - i];
      if (s.suelta > 0) { s.suelta = Math.max(0, s.suelta - dt / 0.28); s.off = s.off * (1 - dt / 0.12); if (s.suelta === 0) s.off = 0; continue; }
      s.off -= d;   // acompaña al aro (el aro gira -ang en el marco: la mano baja si el volante gira a la derecha)
      if (Math.abs(s.off) > lim && otra.suelta === 0) { s.suelta = 1; } } }
  for (let i = 0; i < 2; i++) { const s = sims[i]; const ag = s.suelta > 0 ? 0.35 + 0.65 * Math.pow(1 - Math.sin(s.suelta * Math.PI), 2) * 0 : 1;
    est.push({ phi: base[i] + s.off, agarre: s.suelta > 0 ? 0.72 : 1, sep: s.suelta > 0 ? 0.05 * Math.sin(s.suelta * Math.PI) + 0.004 : 0.0 }); void ag; }
  return est;
}
