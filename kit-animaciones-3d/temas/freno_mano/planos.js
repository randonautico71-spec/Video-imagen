// FRENO DE MANO · los 13 planos (clips independientes). Cada plano: duración nominal, margen inicial (m0), claves y crear(ctx)
// que monta su escena y devuelve { cam, actualizar(tau) }. tau = segundos desde el fotograma 0 del clip (reloj fijo).
// total del clip = m0 + dur + 1,5 s de margen final.
import { THREE, MAT, TEX, caja, sombras, polvo, mix, sm, cl, rng, aRayos } from './base.js';
import { PAL, palanca, habitaculo, mano, antebrazo, anguloClic, mecanismo, MEC } from './interior.js';
import { COCHE, carroceria, bajos, cable, frenoTrasero } from './coche.js';
import { taller, cuesta } from './lugares.js';

export const PLANOS = {
  1: { dur: 1.9, m0: 0.5, nombre: 'mano_sube_palanca', claves: { inicio: 0 } },
  2: { dur: 2.4, m0: 0.5, nombre: 'boton_y_manual', claves: {} },
  3: { dur: 3.3, m0: 0.5, nombre: 'rayosx_sube_sin_boton', claves: {} },
  4: { dur: 3.4, m0: 0.5, nombre: 'rayosx_baja_con_boton', claves: {} },
  5: { dur: 2.8, m0: 0.5, nombre: 'dentro_consola_dientes', claves: {} },
  6: { dur: 3.9, m0: 0.0, nombre: 'cable_hasta_freno', claves: {} },
  7: { dur: 3.0, m0: 0.5, nombre: 'linea_fantasma', claves: {} },
  8: { dur: 2.8, m0: 0.0, nombre: 'rayosx_cable_estirado', claves: {} },
  9: { dur: 3.2, m0: 0.0, nombre: 'rayosx_pastilla_holgura', claves: {} },
  10: { dur: 3.6, m0: 0.0, nombre: 'tres_consolas', claves: {} },
  11: { dur: 3.7, m0: 0.5, nombre: 'taller_elevador', claves: { elevador_arranca: 0.5 } },
  12: { dur: 4.3, m0: 0.5, nombre: 'cuesta_clic_de_mas', claves: {} },
  13: { dur: 4.0, m0: 0.5, nombre: 'cuesta_exterior_negro', claves: {} },
};
for (const k in PLANOS) PLANOS[k].total = +(PLANOS[k].m0 + PLANOS[k].dur + 1.5).toFixed(2);

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const camara = (fov, W = 720, H = 1280) => new THREE.PerspectiveCamera(fov, W / H, 0.01, 200);

// ---------------------------------------------------------------- piezas comunes: noche exterior vista por las ventanillas
function nocheFuera(scene) {
  scene.background = new THREE.Color(0x070a12);
  const g = new THREE.Group(), r = rng(5);
  const calle = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.9 })); calle.rotation.x = -Math.PI / 2; calle.position.y = -0.3; g.add(calle);
  for (let i = 0; i < 26; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.06 + r() * 0.08, 10, 8), MAT.emisivo(r() < 0.7 ? 0xffa64a : 0xfff0d8, 4 + r() * 6)); const a = r() * Math.PI * 2, d = 7 + r() * 25; s.position.set(Math.cos(a) * d, 1.5 + r() * 4, Math.sin(a) * d); g.add(s); }
  scene.add(g); return g;
}
function interiorBase(scene, op = {}) {
  const padre = op.padre || scene;   // el habitáculo puede ir dentro de un coche colocado en el mundo (P12: en la cuesta)
  const hab = habitaculo(op); padre.add(hab.grupo);
  const pal = palanca(); padre.add(pal.raiz);
  const m = mano({ pulgar: op.pulgar || 'boton' }); pal.brazo.add(m);
  const ab = antebrazo(); padre.add(ab);
  const codo = op.codo || V(-0.3, 0.66, 0.1);
  const fijar = (a, cfg = {}) => { pal.fijaAngulo(a); if (cfg.construir) m.userData.construir(...cfg.construir); pal.brazo.updateWorldMatrix(true, true); const w = m.userData.muneca.clone(); pal.brazo.localToWorld(w); if (padre !== scene) padre.worldToLocal(w); ab.userData.fija(w, codo); };
  return { hab, pal, mano: m, ab, fijar };
}
function farolaVentanilla(scene, op = {}) {   // luz cálida de farola que entra por la ventanilla del copiloto (sombras suaves PCF)
  const L = new THREE.SpotLight(0xffa651, op.i ?? 26, 9, 0.42, 0.55, 1.4); L.position.set(op.x ?? 2.6, op.y ?? 2.7, op.z ?? 0.6); L.target.position.set(0, 0.45, 0.1);
  L.castShadow = true; L.shadow.mapSize.set(2048, 2048); L.shadow.bias = -0.0003; L.shadow.normalBias = 0.002; L.shadow.radius = 6; L.shadow.blurSamples = 16; scene.add(L, L.target);
  const luna = new THREE.DirectionalLight(0x8aa0d0, 0.18); luna.position.set(-2, 3, -1); scene.add(luna);
  return L;
}

// ---------------------------------------------------------------- P1 · la mano sube la palanca despacio (travelling lento hacia la empuñadura)
PLANOS[1].crear = ({ scene, rnd }) => {
  nocheFuera(scene); rnd.entorno(scene, 0.12); farolaVentanilla(scene);
  const I = interiorBase(scene), cam = camara(34);
  const p = polvo(260, [-0.35, 0.45, -0.3, 0.45, 1.1, 0.5], 11, 0.003, 0xffd2a0, 0.45); scene.add(p);
  const actualizar = (tau) => {
    const k = sm(0.3, 2.6, tau), a = mix(PAL.reposo, anguloClic(5), k);   // sube despacio hasta el clic 5
    I.fijar(a, { construir: [1, 'boton', 0] }); p.userData.t(tau);
    const c = sm(0, PLANOS[1].total, tau); cam.position.set(mix(0.27, 0.22, c), mix(0.95, 0.89, c), mix(0.5, 0.43, c)); cam.lookAt(mix(-0.03, -0.02, c), mix(0.56, 0.6, c), mix(0.1, 0.13, c));
  };
  return { cam, actualizar };
};

// ---------------------------------------------------------------- rayos X de la consola: carcasa, palanca y mano fantasma; mecanismo de acero iluminado
function rayosConsola(scene, rnd, op = {}) {
  scene.background = new THREE.Color(0x030812); rnd.entorno(scene, 0.5);
  const I = interiorBase(scene, { pulgar: op.pulgar || 'arriba' });
  I.mano.userData.construir(1, op.pulgar || 'arriba', 0);
  // solo la consola central en fantasma (asientos, puertas y salpicadero fuera: estorban en rayos X)
  I.hab.grupo.updateMatrixWorld(true); const bb = new THREE.Box3(), cc = new THREE.Vector3();
  I.hab.grupo.traverse(o => { if (o.isMesh) { bb.setFromObject(o); bb.getCenter(cc); if (Math.abs(cc.x) > 0.16 || cc.y > 0.85 || cc.z < -0.6) o.visible = false; } });
  aRayos(I.hab.grupo, 0x2f7fb8, 0.6, 2.0); aRayos(I.pal.raiz, 0x8fdcff, 1.2, 2.0); aRayos(I.mano, 0xbfe6ff, 0.9, 2.0);
  const fijar0 = I.fijar; I.fijar = (a, cfg) => { fijar0(a, cfg); aRayos(I.ab, 0xbfe6ff, 0.6, 2.0); if (cfg && cfg.construir) aRayos(I.mano, 0xbfe6ff, 0.9, 2.0); };
  const M = mecanismo(); I.pal.raiz.add(M.fijo); I.pal.brazo.add(M.movil);
  const key = new THREE.DirectionalLight(0xdfefff, 2.2); key.position.set(1.5, 2.5, 1.2); scene.add(key);
  const rim = new THREE.PointLight(0x58c8ff, 0.6, 1.2, 1.5); rim.position.set(0.15, 0.62, -0.05); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0x9fc4ff, 0x101820, 0.5));
  // rejilla técnica tenue detrás (da profundidad al plano de rayos X)
  const rej = new THREE.GridHelper(1.2, 48, 0x1b4a70, 0x0d2840); rej.rotation.z = Math.PI / 2; rej.position.set(-0.12, 0.5, 0.05); rej.material.transparent = true; rej.material.opacity = 0.35; scene.add(rej);
  // dientes que se encienden en cian al pasar el trinquete (destello y luego se quedan encendidos)
  const enc = new Array(12).fill(-9);
  const pasar = (a, pulsa, tau) => { const { n } = M.fija(a, pulsa); for (let k = 0; k < Math.min(n, 12); k++) if (enc[k] < 0) enc[k] = tau;
    M.dientes.forEach((d, k) => { const t0 = enc[k]; d.material.emissiveIntensity = t0 < 0 ? 0 : 1.1 + 2.5 * Math.exp(-(tau - t0) * 5); }); return n; };
  const reset = () => enc.fill(-9);
  return { I, M, pasar, reset };
}

// ---------------------------------------------------------------- P3 · rayos X: la palanca sube sin tocar el botón; el trinquete salta de diente en diente
PLANOS[3].crear = ({ scene, rnd }) => {
  const R = rayosConsola(scene, rnd, { pulgar: 'arriba' }), cam = camara(30);
  const actualizar = (tau) => {
    R.reset(); for (let t = 0; t <= tau + 1e-6; t += 1 / 30) { const k = sm(0.5, 3.6, t); R.pasar(mix(PAL.reposo, anguloClic(5) + 0.003, k), 0, t); }
    const k = sm(0.5, 3.6, tau); R.I.fijar(mix(PAL.reposo, anguloClic(5) + 0.003, k));
    const c = sm(0, PLANOS[3].total, tau); cam.position.set(mix(0.42, 0.19, c), mix(0.6, 0.53, c), mix(0.17, 0.07, c)); cam.lookAt(0, mix(0.55, 0.522, c), mix(0.1, 0.045, c));
  };
  return { cam, actualizar, bloom: { s: 0.55, r: 0.5, u: 0.55 } };
};

// ---------------------------------------------------------------- bajos del coche en corte: carrocería fantasma, cable, compensador y frenos traseros sólidos (P6, P8, P9)
function corteBajos(scene, rnd, op = {}) {
  scene.background = new THREE.Color(op.fondo ?? 0x05070c); rnd.entorno(scene, 0.25);
  const coche = carroceria({ color: 0x8b929b, faros: 0, pilotos: 0, sinRueda: op.sinRueda }); scene.add(coche.grupo); aRayos(coche.grupo, op.colFantasma ?? 0x6fa8d8, op.iFantasma ?? 0.4, 2.2);
  const bj = bajos(); scene.add(bj); bj.children.filter(o => o.name === 'suelo').forEach(o => aRayos(o, op.colFantasma ?? 0x6fa8d8, 0.3, 2.4));
  const fr = [], hasta = [];
  for (const s of [-1, 1]) { const f = frenoTrasero({ lado: s, holgura: op.holgura ?? 0.0015 }); f.grupo.position.set(s * (COCHE.via / 2 - 0.1), COCHE.rRueda, COCHE.ejeT); scene.add(f.grupo); f.grupo.updateWorldMatrix(true, true); fr.push(f); hasta.push(f.enganche()); }
  const desde = V(0, COCHE.habitaculo.y + 0.25, COCHE.habitaculo.z + 0.02), comp = V(0, 0.135, 0.7);
  const cab = cable(desde, comp, hasta); scene.add(cab.grupo);
  const at = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: TEX.asfalto(), color: 0x5a5a5c, roughness: 0.95 })); at.material.map.repeat.set(16, 16); at.rotation.x = -Math.PI / 2; at.receiveShadow = true; scene.add(at);
  const L = new THREE.SpotLight(0xffa04a, 60, 16, 0.75, 0.6, 1.4); L.position.set(4.5, 4.0, 1.0); L.target.position.set(0.3, 0.1, 0.8); L.castShadow = true; L.shadow.mapSize.set(2048, 2048); L.shadow.bias = -0.0004; L.shadow.radius = 5; scene.add(L, L.target);
  const fria = new THREE.DirectionalLight(0x9fb8e8, 0.7); fria.position.set(-3, 2, -2); scene.add(fria);
  const reb = new THREE.PointLight(0xffc488, 0.8, 3, 1.6); reb.position.set(0.9, 0.12, 1.0); scene.add(reb);
  scene.add(new THREE.HemisphereLight(0x33405a, 0x0a0908, 0.45));
  return { coche, fr, hasta, cab, desde, comp };
}

// ---------------------------------------------------------------- P6 · travelling que sigue el cable desde la palanca, por debajo del coche, hasta el compensador y la pinza trasera
PLANOS[6].crear = ({ scene, rnd }) => {
  const C = corteBajos(scene, rnd, { sinRueda: (z, s) => z > 0 && s > 0 }), cam = camara(40);
  const p = polvo(200, [-0.2, 0.05, -0.6, 1.6, 0.7, 2.0], 7, 0.004, 0xffd2a0, 0.35); scene.add(p);
  const cDel = C.cab.curvaDelantero(0), cTra = C.cab.curvaTrasero(C.hasta[1], 0);
  const actualizar = (tau) => {
    p.userData.t(tau); const T = PLANOS[6].total, k = sm(0, T - 1.4, tau);
    const punto = (kk) => kk < 0.5 ? cDel.getPoint(cl(kk / 0.5)) : kk < 0.85 ? cTra.getPoint(cl((kk - 0.5) / 0.35)) : C.hasta[1].clone();
    const q = punto(k), qa = punto(Math.min(1, k + 0.06));   // punto del cable que se sigue y otro algo más adelante
    const f = C.fr[1].grupo.position, u = sm(0.72, 1, k);
    // final: por detrás y por dentro de la rueda trasera derecha, mirando la pinza con su palanca y el cable que entra
    const alto = mix(0.19, 0.34, sm(0.45, 0.6, k)); const pos = V(mix(q.x + 0.1, f.x + 0.62, u), mix(q.y + alto, 0.48, u), mix(q.z - 0.32, f.z + 0.3, u));
    const mira = V(mix(qa.x, f.x, u), mix(qa.y, f.y + 0.04, u), mix(qa.z, f.z, u));
    cam.position.copy(pos); cam.lookAt(mira);
    // «tu freno»: las pastillas se acercan al disco al final
    const ap = sm(0.9, 1, k); for (const fr of C.fr) fr.fija && fr.fija(mix(0.0015, 0.0002, ap), 0, 0);
  };
  return { cam, actualizar };
};

// ---------------------------------------------------------------- P11 · taller: el coche sube en el elevador (corte posterior al freno lo añade la animática)
PLANOS[11].crear = ({ scene, rnd }) => {
  scene.background = new THREE.Color(0x101216); rnd.entorno(scene, 0.35);
  const T = taller(scene); scene.add(T.grupo);
  const coche = carroceria({ color: 0x8b929b, faros: 0.6, pilotos: 0.4 }); scene.add(coche.grupo);
  rnd.entornoEscena(scene, 0.9);   // reflejos del propio taller (neones) horneados una vez
  const p = polvo(300, [-3, 0.2, -3, 3, 3.8, 3], 31, 0.012, 0xe8f0ff, 0.25); scene.add(p);
  const cam = camara(50);
  const actualizar = (tau) => {
    const h = 1.25 * sm(PLANOS[11].m0, PLANOS[11].m0 + 3.6, tau); T.fijaAltura(h); coche.grupo.position.y = h; p.userData.t(tau);
    const c = sm(0, PLANOS[11].total, tau); cam.position.set(mix(-3.6, -3.3, c), mix(0.8, 1.25, c), mix(-6.4, -6.0, c)); cam.lookAt(0.0, mix(0.8, 1.6, c), -0.4);
  };
  return { cam, actualizar };
};

// ---------------------------------------------------------------- P12 · el plano 1 cambiado: de noche, aparcado en la cuesta; 5 clics y un sexto (ámbar)
PLANOS[12].crear = ({ scene, rnd }) => {
  scene.background = new THREE.Color(0x060912); rnd.entorno(scene, 0.1);
  const Q = cuesta(scene, 0.09); scene.add(Q.grupo);
  const cocheG = new THREE.Group(); cocheG.position.set(2.45, 0, 0.6); Q.inclinado.add(cocheG);
  const hab = new THREE.Group(); hab.position.copy(COCHE.habitaculo); cocheG.add(hab);
  const I = interiorBase(scene, { padre: hab });
  // luz de la farola de delante que entra por el parabrisas y la ventanilla (en el marco del coche)
  const L = new THREE.SpotLight(0xffa651, 26, 9, 0.42, 0.55, 1.4); L.position.set(2.6, 2.7, 0.6); L.target.position.set(0, 0.45, 0.1); L.castShadow = true; L.shadow.mapSize.set(2048, 2048); L.shadow.bias = -0.0003; L.shadow.normalBias = 0.002; L.shadow.radius = 6; hab.add(L, L.target);
  const luna = new THREE.DirectionalLight(0x8aa0d0, 0.2); luna.position.set(-2, 3, -1); hab.add(luna);
  const p = polvo(200, [-0.35, 0.45, -0.3, 0.45, 1.1, 0.5], 12, 0.003, 0xffd2a0, 0.4); hab.add(p);
  const cam = camara(56), tmp = new THREE.Vector3(), up = new THREE.Vector3();
  const actualizar = (tau) => {
    const k = sm(0.6, 3.6, tau), a = mix(PAL.reposo, anguloClic(6) + 0.002, k);   // sube hasta el clic 6 (uno más que el de siempre)
    I.fijar(a, { construir: [1, 'boton', 0] }); p.userData.t(tau);
    // cámara del plano 1, algo más abierta y más alta para que se vea la calle en pendiente por el parabrisas
    const c = sm(0, PLANOS[12].total, tau);
    hab.updateMatrixWorld(true);
    tmp.set(mix(-0.4, -0.36, c), mix(0.95, 0.92, c), mix(0.48, 0.42, c)); hab.localToWorld(tmp); cam.position.copy(tmp);
    up.set(0, 1, 0).transformDirection(hab.matrixWorld); cam.up.copy(up);
    tmp.set(mix(0.4, 0.38, c), mix(0.66, 0.64, c), mix(-0.25, -0.2, c)); hab.localToWorld(tmp); cam.lookAt(tmp);
  };
  return { cam, actualizar };
};

// ---------------------------------------------------------------- P13 · plano general exterior: el coche inmóvil en la cuesta bajo la farola; grúa hacia arriba
PLANOS[13].crear = ({ scene, rnd }) => {
  scene.background = new THREE.Color(0x05070d); rnd.entorno(scene, 0.06);
  const Q = cuesta(scene, 0.09); scene.add(Q.grupo);
  const coche = carroceria({ color: 0x8b929b, faros: 0, pilotos: 0.25 }); coche.grupo.position.set(2.45, 0, 0.6); Q.inclinado.add(coche.grupo);
  const cam = camara(38);
  const actualizar = (tau) => {
    const c = sm(0.3, PLANOS[13].total - 0.6, tau);
    cam.position.set(mix(-2.6, -2.9, c), mix(1.3, 4.2, c), mix(6.8, 7.4, c)); cam.lookAt(mix(2.0, 2.3, c), mix(0.9, 0.6, c), mix(0.2, -0.6, c));
  };
  return { cam, actualizar };
};

// ---------------------------------------------------------------- 90 · revisión del coche (no es un clip): órbita en un estudio neutro
PLANOS[90] = { dur: 8, m0: 0, nombre: 'revision_coche', claves: {}, total: 8 };
PLANOS[90].crear = ({ scene, rnd }) => {
  scene.background = new THREE.Color(0x2a2d33);
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.5 })); suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; scene.add(suelo);
  for (const [x, z, i] of [[-3, -2, 9], [3, 2, 7], [0, 4, 5]]) { const L = new THREE.SpotLight(0xffffff, i * 6, 30, 0.8, 0.8, 1.5); L.position.set(x, 6, z); L.castShadow = true; L.shadow.mapSize.set(1024, 1024); L.shadow.radius = 6; scene.add(L); }
  const caj = new THREE.Mesh(new THREE.BoxGeometry(30, 10, 30), new THREE.MeshStandardMaterial({ color: 0x9aa0a8, side: THREE.BackSide, roughness: 1 })); caj.position.y = 4.99; scene.add(caj);
  for (const x of [-4, 0, 4]) { const t = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 8), MAT.emisivo(0xffffff, 4)); t.position.set(x, 9.9, 0); scene.add(t); }
  const coche = carroceria({ color: 0x8b929b, faros: 0.9, pilotos: 0.8 }); scene.add(coche.grupo); rnd.entornoEscena(scene, 1.0); caj.visible = true;
  const cam = camara(26);
  const actualizar = (tau) => { const a = tau / 8 * Math.PI * 2 - 2.4, r = 10.5; cam.position.set(Math.sin(a) * r, 1.4, Math.cos(a) * r); cam.lookAt(0, 0.72, 0); };
  return { cam, actualizar, bloom: { s: 0.15, r: 0.3, u: 0.95 } };
};

// ---------------------------------------------------------------- 91 · revisión de la mano en la palanca (no es un clip): órbita cercana
PLANOS[91] = { dur: 8, m0: 0, nombre: 'revision_mano', claves: {}, total: 8 };
PLANOS[91].crear = ({ scene, rnd }) => {
  scene.background = new THREE.Color(0x30343a); rnd.entorno(scene, 0.6);
  const I = interiorBase(scene); const L = new THREE.DirectionalLight(0xffffff, 2.2); L.position.set(1, 3, 1); L.castShadow = true; L.shadow.mapSize.set(2048, 2048); const sc = L.shadow.camera; sc.left = sc.bottom = -0.5; sc.right = sc.top = 0.5; scene.add(L); scene.add(new THREE.HemisphereLight(0xffffff, 0x404040, 0.8));
  I.hab.grupo.visible = false; const cam = camara(30);
  const actualizar = (tau) => { I.fijar(anguloClic(3), { construir: [1, 'boton', 0] }); const a = tau / 8 * Math.PI * 2, c = V(0, 0.56, 0.13); cam.position.set(c.x + Math.sin(a) * 0.55, c.y + 0.22, c.z + Math.cos(a) * 0.55); cam.lookAt(c); };
  return { cam, actualizar, bloom: null };
};
