// FRENO DE MANO · los 13 planos (clips independientes). Cada plano: duración nominal, margen inicial (m0), claves y crear(ctx)
// que monta su escena y devuelve { cam, actualizar(tau) }. tau = segundos desde el fotograma 0 del clip (reloj fijo).
// total del clip = m0 + dur + 1,5 s de margen final.
import { THREE, MAT, caja, sombras, polvo, mix, sm, cl, rng } from './base.js';
import { PAL, palanca, habitaculo, mano, antebrazo, anguloClic } from './interior.js';
import { COCHE, carroceria, bajos, cable, frenoTrasero } from './coche.js';
import { taller } from './lugares.js';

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
  const hab = habitaculo(op); scene.add(hab.grupo);
  const pal = palanca(); scene.add(pal.raiz);
  const m = mano({ pulgar: op.pulgar || 'boton' }); pal.brazo.add(m);
  const ab = antebrazo(); scene.add(ab);
  const codo = op.codo || V(-0.3, 0.66, 0.1);
  const fijar = (a, cfg = {}) => { pal.fijaAngulo(a); if (cfg.construir) m.userData.construir(...cfg.construir); pal.brazo.updateWorldMatrix(true, true); const w = m.userData.muneca.clone(); pal.brazo.localToWorld(w); ab.userData.fija(w, codo); };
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
    const c = sm(0, PLANOS[1].total, tau); cam.position.set(mix(0.36, 0.27, c), mix(0.86, 0.8, c), mix(-0.2, -0.12, c)); cam.lookAt(mix(0.0, -0.01, c), mix(0.58, 0.6, c), mix(0.11, 0.13, c));
  };
  return { cam, actualizar };
};

// ---------------------------------------------------------------- P6 · travelling que sigue el cable por debajo del coche hasta la pinza trasera
PLANOS[6].crear = ({ scene, rnd }) => {
  scene.background = new THREE.Color(0x05070b); rnd.entorno(scene, 0.18);
  const coche = carroceria({ color: 0x8b929b, faros: 0, pilotos: 0.2, sinRueda: (z, s) => z > 0 && s > 0 }); scene.add(coche.grupo);
  scene.add(bajos());
  const fr = [], hasta = [];
  for (const s of [-1, 1]) { const f = frenoTrasero({ lado: s, holgura: 0.0015 }); f.grupo.position.set(s * (COCHE.via / 2 - 0.1), COCHE.rRueda, COCHE.ejeT); scene.add(f.grupo); f.grupo.updateWorldMatrix(true, true); fr.push(f); hasta.push(f.enganche()); }
  const desde = V(0, COCHE.habitaculo.y + 0.25, COCHE.habitaculo.z + 0.02), comp = V(0, 0.135, 0.7);
  const cab = cable(desde, comp, hasta); scene.add(cab.grupo);
  const at = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.88 })); at.rotation.x = -Math.PI / 2; at.receiveShadow = true; scene.add(at);
  // luz: farola lateral cálida rasante + rebote frío del suelo
  const L = new THREE.SpotLight(0xffa04a, 70, 14, 0.7, 0.6, 1.5); L.position.set(4.5, 3.2, 1.6); L.target.position.set(0.3, 0.1, 0.8); L.castShadow = true; L.shadow.mapSize.set(2048, 2048); L.shadow.bias = -0.0004; L.shadow.radius = 5; scene.add(L, L.target);
  const reb = new THREE.PointLight(0x6d86b8, 0.9, 3.5, 1.6); reb.position.set(0.2, 0.06, 0.4); scene.add(reb);
  const reb2 = new THREE.PointLight(0xffb070, 0.5, 2.0, 1.6); reb2.position.set(0.9, 0.2, 1.4); scene.add(reb2);
  scene.add(new THREE.HemisphereLight(0x33405a, 0x0a0908, 0.35));
  const p = polvo(200, [-0.8, 0.02, -0.6, 1.4, 0.5, 2.0], 21, 0.004, 0xffcf9a, 0.35); scene.add(p);
  const cam = camara(52), cDel = cab.curvaDelantero(0), cTra = cab.curvaTrasero(hasta[1], 0);
  const actualizar = (tau) => {
    p.userData.t(tau); const T = PLANOS[6].total, k = sm(0, T - 1.2, tau);
    // primera mitad: a lo largo del cable delantero; segunda: tramo trasero derecho hasta la pinza; final: fuera de la rueda, sobre la pinza
    let pos, mira;
    if (k < 0.45) { const u = k / 0.45, q = cDel.getPoint(mix(0.35, 1, u)); pos = q.clone().add(V(0.32, -0.08, -0.35)); mira = cDel.getPoint(Math.min(1, mix(0.35, 1, u) + 0.2)); }
    else if (k < 0.8) { const u = (k - 0.45) / 0.35, q = cTra.getPoint(u * 0.9); pos = q.clone().add(V(mix(0.35, 0.55, u), mix(-0.08, 0.0, u), mix(-0.35, -0.3, u))); mira = cTra.getPoint(Math.min(1, u * 0.9 + 0.25)); }
    else { const u = (k - 0.8) / 0.2, f = fr[1].grupo.position, q = hasta[1]; pos = V(mix(q.x + 0.55, f.x + 0.42, u), mix(0.1, 0.36, u), mix(q.z - 0.3, f.z + 0.12, u)); mira = V(mix(q.x, f.x, u), mix(q.y, f.y + 0.06, u), mix(q.z + 0.1, f.z + 0.06, u)); }
    cam.position.copy(pos); cam.lookAt(mira);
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
