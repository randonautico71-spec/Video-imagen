// FRENO DE MANO · los 13 planos (clips independientes). Cada plano: duración nominal, margen inicial (m0), claves y crear(ctx)
// que monta su escena y devuelve { cam, actualizar(tau) }. tau = segundos desde el fotograma 0 del clip (reloj fijo).
// total del clip = m0 + dur + 1,5 s de margen final.
import { THREE, MAT, TEX, caja, sombras, polvo, mix, sm, cl, rng, aRayos, conmutable } from './base.js';
import { PAL, palanca, habitaculo, mano, antebrazo, anguloClic, mecanismo, MEC } from './interior.js';
import { COCHE, carroceria, bajos, cable, frenoTrasero, lateral } from './coche.js';
import { taller, cuesta } from './lugares.js';

export const PLANOS = {
  1: { dur: 1.9, m0: 0.5, nombre: 'mano_sube_palanca', claves: { inicio: 0, palanca_sube: 0.3 } },
  2: { dur: 2.4, m0: 0.5, nombre: 'boton_y_manual', claves: { pulsa_1: 0.6, pulsa_2: 1.1, corte_manual: 1.75, manual_abierto: 2.35, pictograma_luz: 2.5 } },
  3: { dur: 3.3, m0: 0.5, nombre: 'rayosx_sube_sin_boton', claves: { sube_pulgar_levantado: 0.5, diente_1: 1.39, diente_2: 1.83, diente_3: 2.24, diente_4: 2.69, diente_5: 3.4 } },
  4: { dur: 3.4, m0: 0.5, nombre: 'rayosx_baja_con_boton', claves: { boton_hundido: 0.9, trinquete_aparta: 0.9, baja_libre: 1.1, en_reposo: 2.9 } },
  5: { dur: 2.8, m0: 0.5, nombre: 'dentro_consola_dientes', claves: { clic_1: 1.33, clic_2: 1.75, clic_3: 2.13, clic_4: 2.54, clic_5: 3.21 } },
  6: { dur: 3.9, m0: 0.0, nombre: 'cable_hasta_freno', claves: { sigue_cable: 0.0, pinza_en_cuadro: 2.6, pastillas_al_disco: 3.22 } },
  7: { dur: 3.0, m0: 0.5, nombre: 'linea_fantasma', claves: { sube: 0.5, pasa_linea_fantasma: 2.11, tope_clic_7: 3.0 } },
  8: { dur: 2.8, m0: 0.0, nombre: 'rayosx_cable_estirado', claves: { ambar: 0.2, estira: 0.4, arco_extra_fin: 2.6 } },
  9: { dur: 3.2, m0: 0.0, nombre: 'rayosx_pastilla_holgura', claves: { pastilla_se_acerca: 0.4, contacto: 3.0 } },
  10: { dur: 3.6, m0: 0.0, nombre: 'tres_consolas', claves: { para_clic_4: 1.18, para_clic_6: 1.62, para_clic_8: 2.06 } },
  11: { dur: 3.7, m0: 0.5, nombre: 'taller_elevador', claves: { elevador_arranca: 0.5, corte_freno_gastado: 2.6 } },
  12: { dur: 4.3, m0: 0.5, nombre: 'cuesta_clic_de_mas', claves: { exterior_cuesta: 0.0, interior: 0.8, sube: 0.9, clic_5: 2.89, sexto_diente_ambar: 3.47 } },
  13: { dur: 4.0, m0: 0.5, nombre: 'cuesta_exterior_negro', claves: { mano_sale: 0.45, puerta_cerrada: 1.45, grua: 1.4, corte_a_negro: 4.5 } },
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
  // corte al freno trasero gastado (rayos X), montado lejos del taller
  const CORTE = 2.6, Fg = new THREE.Group(); Fg.position.set(60, 0, 0); scene.add(Fg);
  const fondoF = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 8), new THREE.MeshBasicMaterial({ color: 0x030812, side: THREE.BackSide })); Fg.add(fondoF);
  const F = frenoRayos(Fg, { gasto: 0.92 }); luzFreno(scene, Fg.position); Fg.updateMatrixWorld(true); const c0 = F.centro();
  const cam = camara(50);
  const actualizar = (tau) => {
    const h = 1.25 * sm(PLANOS[11].m0, PLANOS[11].m0 + 3.6, tau); T.fijaAltura(h); coche.grupo.position.y = h; p.userData.t(tau);
    if (tau < CORTE) { cam.fov = 50; cam.updateProjectionMatrix(); const c = sm(0, CORTE, tau); cam.position.set(mix(-3.6, -3.3, c), mix(0.8, 1.15, c), mix(-6.4, -6.1, c)); cam.lookAt(0.0, mix(0.8, 1.4, c), -0.4); return; }
    const c = sm(CORTE, PLANOS[11].total, tau); F.fija(0.0055, 0.92, 0.6 + 0.4 * Math.sin(tau * 6) ** 2);
    cam.fov = 28; cam.updateProjectionMatrix(); const dir = c0.clone().sub(Fg.position).normalize();
    cam.position.copy(c0).addScaledVector(dir, mix(0.32, 0.27, c)).add(V(mix(0.12, 0.09, c), 0, 0)); cam.lookAt(c0.x - 0.01, c0.y, c0.z);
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
  // mecanismo dentro de la consola: al sexto clic la consola se vuelve rayos X y el sexto diente se enciende en ámbar
  const M = mecanismo(); I.pal.raiz.add(M.fijo); I.pal.brazo.add(M.movil);
  const rx = [conmutable(I.hab.consola, 0x2f7fb8, 0.6, 2.2), conmutable(I.hab.tapa, 0x2f7fb8, 0.6, 2.2), conmutable(I.pal.fuelle, 0x8fdcff, 0.8, 2.0), conmutable(I.pal.brazo.children[0], 0x8fdcff, 0.8, 2.0)];
  // apertura: 0,8 s del exterior con la berlina aparcada en la cuesta
  const ext = carroceria({ color: 0x8b929b, faros: 0, pilotos: 0.25 }); cocheG.add(ext.grupo); const EXT = 0.8;
  // luz de la farola de delante que entra por el parabrisas y la ventanilla (en el marco del coche)
  const L = new THREE.SpotLight(0xffa651, 26, 9, 0.42, 0.55, 1.4); L.position.set(2.6, 2.7, 0.6); L.target.position.set(0, 0.45, 0.1); L.castShadow = true; L.shadow.mapSize.set(2048, 2048); L.shadow.bias = -0.0003; L.shadow.normalBias = 0.002; L.shadow.radius = 6; hab.add(L, L.target);
  const luna = new THREE.DirectionalLight(0x8aa0d0, 0.2); luna.position.set(-2, 3, -1); hab.add(luna);
  const p = polvo(200, [-0.35, 0.45, -0.3, 0.45, 1.1, 0.5], 12, 0.003, 0xffd2a0, 0.4); hab.add(p);
  const cam = camara(56), tmp = new THREE.Vector3(), up = new THREE.Vector3();
  const actualizar = (tau) => {
    const k = sm(0.9, 3.6, tau), a = mix(PAL.reposo, anguloClic(6) + 0.002, k);   // sube hasta el clic 6 (uno más que el de siempre)
    I.fijar(a, { construir: [1, 'boton', 0] }); p.userData.t(tau);
    const { n } = M.fija(a, 0), sexto = n >= 6; rx.forEach(f => f(sexto && tau < PLANOS[12].total - 0.3));
    M.dientes.forEach((d, j) => { const on = j < Math.min(n, 6); d.material.emissive.setHex(j === 5 ? 0xff9a1a : 0x00e5ff); d.material.emissiveIntensity = on && sexto ? (j === 5 ? 3.0 : 1.0) : 0; });
    const fuera = tau < EXT; ext.grupo.visible = fuera; hab.visible = !fuera;
    if (fuera) { cam.up.set(0, 1, 0); cam.position.set(-2.4, 1.4, 7.2); cam.lookAt(2.2, 0.9, 0.0); return; }
    // cámara del plano 1, algo más abierta y más alta para que se vea la calle en pendiente por el parabrisas
    const c = sm(0, PLANOS[12].total, tau);
    hab.updateMatrixWorld(true);
    tmp.set(mix(-0.4, -0.36, c), mix(0.95, 0.92, c), mix(0.48, 0.42, c)); hab.localToWorld(tmp); cam.position.copy(tmp);
    up.set(0, 1, 0).transformDirection(hab.matrixWorld); cam.up.copy(up);
    // al sexto clic la cámara se acerca a la consola (rayos X) para ver el diente ámbar
    const z6 = sm(3.45, 4.1, tau); tmp.set(mix(mix(-0.4, -0.36, c), 0.15, z6), mix(mix(0.95, 0.92, c), 0.52, z6), mix(mix(0.48, 0.42, c), 0.07, z6)); hab.localToWorld(tmp); cam.position.copy(tmp);
    tmp.set(mix(mix(0.4, 0.38, c), 0.0, z6), mix(mix(0.66, 0.64, c), 0.512, z6), mix(mix(-0.25, -0.2, c), 0.03, z6)); hab.localToWorld(tmp); cam.lookAt(tmp);
  };
  return { cam, actualizar };
};

// ---------------------------------------------------------------- P13 · plano general exterior: el coche inmóvil en la cuesta bajo la farola; grúa hacia arriba
PLANOS[13].crear = ({ scene, rnd }) => {
  scene.background = new THREE.Color(0x05070d); rnd.entorno(scene, 0.06);
  const Q = cuesta(scene, 0.09); scene.add(Q.grupo);
  const coche = carroceria({ color: 0x8b929b, faros: 0, pilotos: 0.25 }); coche.grupo.position.set(2.45, 0, 0.6); Q.inclinado.add(coche.grupo);
  // puerta del conductor (lado -x), bisagra en la junta delantera z = -1,0; solo existe mientras está abierta (cerrada coincide con la carrocería)
  const xs = lateral(-0.3, 0.62, -1).x, pint = MAT.pintura(0x8b929b), dg = new THREE.Group(); dg.position.set(xs - 0.004, 0, -1.0); coche.grupo.add(dg);
  const panel = caja(0.05, 0.64, 1.42, 0.02, pint); panel.position.set(0.02, 0.62, 0.71); dg.add(panel);
  const forro = caja(0.02, 0.6, 1.36, 0.01, MAT.cuero(0x1a1a1a, 2)); forro.position.set(0.055, 0.64, 0.71); dg.add(forro);
  const marco = new THREE.Group(); dg.add(marco); const negro = MAT.brillante(0x050506);
  for (const [w, h, z, y] of [[0.03, 0.035, 0.66, 1.31], [0.03, 0.38, 0.03, 1.12], [0.03, 0.38, 1.38, 1.12]]) { const b = caja(w, h, z === 0.66 ? 1.34 : 0.035, 0.01, negro); b.position.set(0.03, y, z); marco.add(b); }
  const vidrio = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.36, 1.3), new THREE.MeshPhysicalMaterial({ color: 0x111418, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.55 })); vidrio.position.set(0.03, 1.12, 0.7); dg.add(vidrio);
  sombras(dg);
  const hueco = new THREE.Mesh(new THREE.BoxGeometry(0.004, 1.0, 1.4), new THREE.MeshBasicMaterial({ color: 0x07080a })); hueco.position.set(xs - 0.012, 0.8, -0.29); coche.grupo.add(hueco);
  // brazo (manga gris) y mano que salen del hueco, tiran del borde de la puerta y se retiran justo antes del golpe
  const manga = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 1, 6, 12), MAT.plastico(0x6d7177, 0.9)); manga.castShadow = true; coche.grupo.add(manga);
  const manoS = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.06, 6, 12), MAT.piel()); manoS.castShadow = true; coche.grupo.add(manoS);
  const hombro = new THREE.Vector3(xs + 0.32, 0.92, -0.25), y0 = new THREE.Vector3(0, 1, 0);
  const cam = camara(38);
  const actualizar = (tau) => {
    const cierra = sm(0.85, 1.45, tau), ang = 0.62 * (1 - cierra * cierra);   // se acelera hasta el golpe
    dg.rotation.y = -ang; const abierta = ang > 0.004; dg.visible = hueco.visible = abierta;
    dg.updateMatrixWorld(true); coche.grupo.updateMatrixWorld(true);
    const asa = new THREE.Vector3(0.09, 0.82, 0.92); dg.localToWorld(asa); coche.grupo.worldToLocal(asa);
    const sale = sm(0.45, 0.8, tau) * (1 - sm(1.22, 1.4, tau)), dentro = hombro.clone().add(new THREE.Vector3(0.05, -0.05, 0.1));
    const pm = dentro.clone().lerp(asa, sale); manoS.position.copy(pm); manoS.visible = manga.visible = sale > 0.02;
    const mc = hombro.clone().lerp(pm, 0.5), d = pm.clone().sub(hombro), L = Math.max(0.05, d.length() - 0.05);
    manga.position.copy(hombro.clone().addScaledVector(d.clone().normalize(), L / 2)); manga.scale.set(1, L / 1.09, 1); manga.quaternion.setFromUnitVectors(y0, d.clone().normalize());
    manoS.quaternion.setFromUnitVectors(y0, d.clone().normalize());
    const c = sm(1.4, PLANOS[13].total - 0.6, tau);
    cam.position.set(mix(-2.6, -2.9, c), mix(1.3, 4.2, c), mix(6.8, 7.4, c)); cam.lookAt(mix(2.0, 2.3, c), mix(0.9, 0.6, c), mix(0.2, -0.6, c));
  };
  return { cam, actualizar };
};

// ================================================================ planos de la animática
// manual de instrucciones abierto: páginas con renglones grises (sin texto legible) y el pictograma «sube sin tocar el botón»
function texturaPagina(pict) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 720; const g = c.getContext('2d');
  g.fillStyle = '#ece6d8'; g.fillRect(0, 0, 512, 720);
  g.fillStyle = '#9a958c'; for (let y = 60; y < 700; y += 26) { if (pict && y > 230 && y < 560) continue; const w = 300 + ((y * 37) % 120); g.fillRect(50, y, w, 7); }
  if (pict) {   // recuadro con el pictograma: palanca, mano estilizada, flecha hacia arriba y el botón tachado
    g.strokeStyle = '#2a2a2a'; g.lineWidth = 6; g.strokeRect(70, 240, 372, 300);
    g.save(); g.translate(150, 470); g.rotate(-0.5); g.fillStyle = '#2a2a2a'; g.fillRect(0, -16, 230, 32); g.restore();
    g.fillStyle = '#2a2a2a'; g.beginPath(); g.ellipse(250, 405, 55, 34, -0.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#1c7fd6'; g.lineWidth = 12; g.beginPath(); g.moveTo(380, 470); g.lineTo(380, 300); g.stroke();
    g.fillStyle = '#1c7fd6'; g.beginPath(); g.moveTo(350, 310); g.lineTo(410, 310); g.lineTo(380, 262); g.fill();
    g.strokeStyle = '#d23a2a'; g.lineWidth = 8; g.beginPath(); g.arc(352, 352, 26, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(334, 334); g.lineTo(370, 370); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function manual() {
  const g = new THREE.Group(), papel = (pict) => new THREE.MeshStandardMaterial({ map: texturaPagina(pict), roughness: 0.85, emissive: 0xffffff, emissiveMap: texturaPagina(pict), emissiveIntensity: 0 });
  const izq = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.004, 0.21), papel(false)), der = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.004, 0.21), papel(true));
  const hojaI = new THREE.Group(), hojaD = new THREE.Group(); izq.position.x = -0.075; der.position.x = 0.075; hojaI.add(izq); hojaD.add(der); g.add(hojaI, hojaD);
  const tapa = caja(0.155, 0.006, 0.215, 0.003, MAT.plastico(0x1f3a5c, 0.6)); tapa.position.x = -0.077; const tapaG = new THREE.Group(); tapaG.add(tapa); tapaG.position.y = 0.004; g.add(tapaG);
  const lomo = caja(0.012, 0.012, 0.215, 0.004, MAT.plastico(0x1f3a5c, 0.6)); lomo.position.y = -0.004; g.add(lomo);
  sombras(g);
  const fija = (abre, luz) => { hojaI.rotation.z = mix(-Math.PI + 0.02, 0.06, abre); tapaG.rotation.z = hojaI.rotation.z; hojaD.rotation.z = -0.06; der.material.emissiveIntensity = 0.0 + luz * 0.12; };
  return { grupo: g, fija };
}

// ---------------------------------------------------------------- P2 · el pulgar aprieta y suelta el botón dos veces; corte al manual abierto en el asiento del copiloto
PLANOS[2].crear = ({ scene, rnd }) => {
  nocheFuera(scene); rnd.entorno(scene, 0.12); farolaVentanilla(scene);
  const I = interiorBase(scene), cam = camara(30);
  // el manual: en otro sitio del mundo (lejos), con su propia luz; la cámara salta a él en el corte
  const Mg = new THREE.Group(); Mg.position.set(40, 0, 0); scene.add(Mg);
  const asiento = caja(0.6, 0.12, 0.6, 0.05, MAT.cuero(0x111111, 3)); asiento.position.y = 0.36; Mg.add(asiento);
  const man = manual(); man.grupo.position.set(0, 0.425, 0); man.grupo.rotation.y = 0.25; Mg.add(man.grupo);
  const Lm = new THREE.SpotLight(0xffb066, 3.5, 4, 0.5, 0.6, 1.4); Lm.position.set(0.8, 1.5, 0.4); Lm.target.position.set(0, 0.42, 0); Lm.castShadow = true; Lm.shadow.mapSize.set(1024, 1024); Lm.shadow.radius = 4; Mg.add(Lm, Lm.target);
  const CORTE = 1.75;
  const actualizar = (tau) => {
    // dos pulsaciones: 0,55–0,85 y 1,05–1,35 s
    const pulsa = Math.max(sm(0.55, 0.65, tau) * (1 - sm(0.75, 0.85, tau)), sm(1.05, 1.15, tau) * (1 - sm(1.25, 1.35, tau)));
    I.fijar(anguloClic(5), { construir: [1, 'boton', pulsa] }); I.pal.fijaBoton(pulsa);
    if (tau < CORTE) { const c = sm(0, CORTE, tau); cam.fov = 30; cam.updateProjectionMatrix(); cam.position.set(mix(0.16, 0.13, c), mix(0.78, 0.76, c), mix(0.42, 0.37, c));
      const b = new THREE.Vector3(0, 0, PAL.z1); I.pal.brazo.localToWorld(b); cam.lookAt(b); }
    else { const c = sm(CORTE, PLANOS[2].total, tau); man.fija(sm(CORTE, CORTE + 0.6, tau), sm(2.3, 2.7, tau));
      cam.fov = 40; cam.updateProjectionMatrix(); cam.position.set(40 + mix(0.1, 0.07, c), mix(1.0, 0.9, c), mix(0.3, 0.25, c)); cam.lookAt(40 + 0.04, 0.42, 0.0); }
  };
  return { cam, actualizar };
};

// ---------------------------------------------------------------- P4 · rayos X: el pulgar pulsa el botón, la varilla retira el trinquete y la palanca baja libre
PLANOS[4].crear = ({ scene, rnd }) => {
  const R = rayosConsola(scene, rnd, { pulgar: 'boton' }), cam = camara(30);
  const actualizar = (tau) => {
    const pulsa = sm(0.5, 0.9, tau) * (1 - sm(3.3, 3.6, tau)), baja = sm(1.1, 2.9, tau), a = mix(anguloClic(5) + 0.003, PAL.reposo, baja);
    R.reset(); R.pasar(anguloClic(5) + 0.003, 0, -10);   // los 5 dientes de antes, encendidos
    R.I.fijar(a, { construir: [1, 'boton', pulsa] }); R.I.pal.fijaBoton(pulsa); R.M.fija(a, pulsa);
    R.M.dientes.forEach((d, k) => { d.material.emissiveIntensity = k < 5 ? mix(1.1, 0.25, baja) : 0; });
    const c = sm(0, PLANOS[4].total, tau); cam.position.set(mix(0.3, 0.2, c), mix(0.56, 0.53, c), mix(0.11, 0.07, c)); cam.lookAt(0, mix(0.53, 0.52, c), mix(0.07, 0.045, c));
  };
  return { cam, actualizar, bloom: { s: 0.55, r: 0.5, u: 0.55 } };
};

// ---------------------------------------------------------------- P5 · dentro de la consola: 5 clics; cada diente se enciende en cian y suelta una onda de sonido que se deshace
PLANOS[5].crear = ({ scene, rnd }) => {
  scene.background = new THREE.Color(0x020306); rnd.entorno(scene, 0.25);
  const pal = palanca(); scene.add(pal.raiz); pal.raiz.traverse(o => { if (o.isMesh) o.visible = false; });   // solo el mecanismo
  const M = mecanismo(); pal.raiz.add(M.fijo); pal.brazo.add(M.movil);
  const vr = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.12), MAT.metal(0x55595f, 0.45)); vr.position.set(-0.008, 0.006, 0.1); pal.brazo.add(vr);
  const L = new THREE.SpotLight(0xcfe6ff, 6, 2, 0.5, 0.7, 1.5); L.position.set(0.5, 0.9, 0.35); L.target.position.copy(PAL.pivote); scene.add(L, L.target);
  const rim = new THREE.PointLight(0x2fb8ff, 0.8, 0.6, 1.5); rim.position.set(-0.1, 0.56, 0.12); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0x405070, 0x050505, 0.3));
  // ondas: anillos que salen de la punta del trinquete en cada clic
  const ondas = []; for (let k = 0; k < 5; k++) for (let j = 0; j < 3; j++) { const o = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 8, 64), new THREE.MeshBasicMaterial({ color: 0x7fe8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); o.rotation.y = Math.PI / 2; o.position.x = 0.01; scene.add(o); ondas.push({ o, k, j }); }
  const ang = (t) => mix(PAL.reposo, anguloClic(5) + 0.003, sm(0.5, 3.4, t));
  const tClic = []; { let nAnt = 0; for (let t = 0; t < PLANOS[5].total; t += 1 / 120) { const f = (ang(t) - PAL.reposo) / M.paso, n = Math.floor(f + 1e-6); if (n > nAnt) { tClic.push(t); nAnt = n; } } }
  const cam = camara(26);
  const actualizar = (tau) => {
    const a = ang(tau); pal.fijaAngulo(a); M.fija(a, 0);
    M.dientes.forEach((d, k) => { const t0 = tClic[k]; d.material.emissiveIntensity = t0 === undefined || tau < t0 ? 0 : 1.2 + 3 * Math.exp(-(tau - t0) * 5); });
    const punta = new THREE.Vector3(0, -MEC.r * Math.sin(MEC.desfase), MEC.r * Math.cos(MEC.desfase)); pal.brazo.localToWorld(punta);
    for (const { o, k, j } of ondas) { const t0 = tClic[k], dt = t0 === undefined ? -1 : tau - t0 - j * 0.07; if (dt < 0 || dt > 0.9) { o.material.opacity = 0; continue; }
      const r = 0.004 + dt * 0.03; o.scale.setScalar(r); o.position.set(0.012, punta.y, punta.z); o.material.opacity = 0.9 * (1 - dt / 0.9) * (1 - j * 0.25); }
    const c = sm(0, PLANOS[5].total, tau); cam.position.set(mix(0.2, 0.15, c), mix(0.53, 0.52, c), mix(0.075, 0.06, c)); cam.lookAt(0, 0.518, 0.04);
  };
  return { cam, actualizar, bloom: { s: 0.7, r: 0.5, u: 0.4 } };
};

// ---------------------------------------------------------------- P7 · línea fantasma en el clic 5 (el tope de siempre); la palanca sube un poco más allá
PLANOS[7].crear = ({ scene, rnd }) => {
  nocheFuera(scene); rnd.entorno(scene, 0.12); farolaVentanilla(scene);
  const I = interiorBase(scene), cam = camara(32);
  const fant = palanca(); fant.fijaAngulo(anguloClic(5)); fant.fuelle.visible = false; scene.add(fant.raiz); aRayos(fant.raiz, 0xbfefff, 0.9, 1.6);
  // la línea: una cinta fina de luz a lo largo de la palanca fantasma
  const linea = new THREE.Mesh(new THREE.BoxGeometry(0.0016, 0.0016, 0.26), new THREE.MeshBasicMaterial({ color: 0xd8f6ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  linea.position.z = 0.14; linea.position.y = PAL.R * 1.15; fant.brazo.add(linea);
  const p = polvo(220, [-0.35, 0.45, -0.3, 0.45, 1.1, 0.5], 13, 0.003, 0xffd2a0, 0.45); scene.add(p);
  const actualizar = (tau) => {
    const a = mix(PAL.reposo, anguloClic(7) + 0.002, sm(0.5, 3.0, tau));
    I.fijar(a, { construir: [1, 'boton', 0] }); p.userData.t(tau);
    linea.material.opacity = 0.5 + 0.4 * sm(2.0, 2.4, tau) * (1 - sm(2.4, 3.2, tau) * 0.5);
    const c = sm(0, PLANOS[7].total, tau); cam.position.set(mix(0.62, 0.55, c), mix(0.74, 0.72, c), mix(0.3, 0.24, c)); cam.lookAt(0, mix(0.6, 0.62, c), 0.1);
  };
  return { cam, actualizar };
};

// ---------------------------------------------------------------- P8 · rayos X del cable: se estira, holgura ámbar en la curva; la palanca recorre más arco
PLANOS[8].crear = ({ scene, rnd }) => {
  const C = corteBajos(scene, rnd, { fondo: 0x030812, colFantasma: 0x2f6fa8, iFantasma: 0.18 });
  const pal = palanca(); pal.raiz.position.add(COCHE.habitaculo); pal.fuelle.visible = false; scene.add(pal.raiz); aRayos(pal.raiz, 0x8fdcff, 1.0, 1.8);
  const cam = camara(34);
  const actualizar = (tau) => {
    const k = sm(0.4, 2.6, tau); C.cab.fija(k, sm(0.2, 0.9, tau)); pal.fijaAngulo(mix(anguloClic(5), anguloClic(8), k));
    const c = sm(0, PLANOS[8].total, tau); cam.position.set(mix(1.25, 1.1, c), mix(1.15, 1.0, c), mix(1.35, 1.2, c)); cam.lookAt(0, mix(0.4, 0.36, c), mix(0.3, 0.32, c));
  };
  return { cam, actualizar };
};

// ---------------------------------------------------------------- freno trasero en rayos X (P9 y corte de P11): pinza fantasma, disco y pastillas sólidas, hueco ámbar
function frenoRayos(parent, op = {}) {
  const f = frenoTrasero({ lado: 1, holgura: 0.008, gastoIn: op.gasto ?? 0 }); parent.add(f.grupo);
  f.pinza.children.forEach(o => { if (o !== f.pastillas[0] && o !== f.pastillas[1]) aRayos(o, 0x8fdcff, 0.9, 1.8); });
  const ambar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.04, 0.085), new THREE.MeshBasicMaterial({ color: 0xffa020, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  f.pinza.add(ambar);
  const fija = (holgura, gasto, brillo = 1) => { f.fija(holgura, gasto, 0); ambar.scale.x = Math.max(0.0001, holgura); ambar.position.set(-(0.006 + holgura / 2), 0, 0); ambar.visible = holgura > 0.0004; ambar.material.opacity = 0.85 * brillo; };
  const centro = () => { const v = new THREE.Vector3(); f.pinza.getWorldPosition(v); return v; };
  return { f, fija, centro };
}
function luzFreno(scene, o) { const k = new THREE.DirectionalLight(0xdfefff, 2.2); k.position.set(o.x + 1, o.y + 2, o.z + 1); k.target.position.copy(o); scene.add(k, k.target); scene.add(new THREE.HemisphereLight(0x9fc4ff, 0x101820, 0.6)); }

// ---------------------------------------------------------------- P9 · la pastilla no llega al disco hasta tarde: se acerca despacio por la holgura y por fin toca
PLANOS[9].crear = ({ scene, rnd }) => {
  scene.background = new THREE.Color(0x030812); rnd.entorno(scene, 0.5);
  const F = frenoRayos(scene, { gasto: 0.6 }); luzFreno(scene, new THREE.Vector3(0, 0, 0));
  const rej = new THREE.GridHelper(2, 40, 0x1b4a70, 0x0d2840); rej.rotation.z = Math.PI / 2; rej.position.set(-0.3, 0, 0); scene.add(rej);
  F.f.grupo.updateMatrixWorld(true); const c0 = F.centro();
  const cam = camara(28);
  const actualizar = (tau) => {
    const h = mix(0.009, 0, sm(0.4, 3.0, tau)); F.fija(h, 0.6);
    const c = sm(0, PLANOS[9].total, tau), dir = c0.clone().normalize();   // desde fuera de la pinza, en su radio
    cam.position.copy(c0).addScaledVector(dir, mix(0.34, 0.26, c)).add(V(mix(0.12, 0.09, c), 0, 0)); cam.lookAt(c0.x - 0.01, c0.y, c0.z);
  };
  return { cam, actualizar, bloom: { s: 0.5, r: 0.5, u: 0.6 } };
};

// ---------------------------------------------------------------- P10 · cada coche tiene su número: tres consolas paradas en los clics 4, 6 y 8 (rayos X)
PLANOS[10].crear = ({ scene, rnd }) => {
  scene.background = new THREE.Color(0x030812); rnd.entorno(scene, 0.5);
  const filas = [4, 6, 8].map((n, k) => { const g = new THREE.Group(); g.position.set(0, (1 - k) * 0.15, 0); scene.add(g);
    const pal = palanca(); g.add(pal.raiz); aRayos(pal.raiz, 0x8fdcff, 0.9, 1.8);
    const M = mecanismo(); pal.raiz.add(M.fijo); pal.brazo.add(M.movil); return { n, pal, M }; });
  const key = new THREE.DirectionalLight(0xdfefff, 2.2); key.position.set(1.5, 2.5, 1.2); scene.add(key); scene.add(new THREE.HemisphereLight(0x9fc4ff, 0x101820, 0.5));
  const cam = camara(30);
  const actualizar = (tau) => {
    for (const { n, pal, M } of filas) { const t1 = 0.3 + n * 0.22, a = mix(PAL.reposo, anguloClic(n) + 0.003, sm(0.2, t1, tau)); pal.fijaAngulo(a); const { n: nn } = M.fija(a, 0);
      M.dientes.forEach((d, k) => { d.material.emissiveIntensity = k < Math.min(nn, n) ? 1.6 : 0; }); }
    const c = sm(0, PLANOS[10].total, tau); cam.position.set(mix(0.9, 0.8, c), mix(0.6, 0.58, c), mix(0.26, 0.22, c)); cam.lookAt(0, 0.55, 0.13);
  };
  return { cam, actualizar, bloom: { s: 0.55, r: 0.5, u: 0.55 } };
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
