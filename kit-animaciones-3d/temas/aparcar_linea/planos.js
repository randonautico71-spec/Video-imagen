// APARCAR EN LÍNEA · planos P1–P17 (720×1280, 30 fps). Cada plano: { nombre, dur (nominal), m0 (margen antes), total, claves, crear }.
// crear({ scene, rnd, W, H }) → { cam, actualizar(tau), bloom }. tau = tiempo dentro del clip (s). Sin texto en pantalla.
import { THREE, MAT, caja, tubo, sombras, mix, cl, sm, rng } from './base.js';
import { C, CALLE, APARCADOS, MANI, MANI_T, MANIOBRA, FANT_POCO, FANT_VAIVEN, FANT_LEJOS, VOLANTE, suave, ruedas as ruedasF, marco, adelanta, salidaPara } from './fisica.mjs';
import { coche, persona, FANT } from './carro.js';
import { mundo, peaton, SOL } from './calle.js';
import { habitaculo, brazos, manoSobreMano, VOL } from './interior.js';

const X0 = MANIOBRA.X0, FIN = 1.5;
export const ZFILA = [9.0, 14.9, 20.8, 26.7], FILA_MOD = ['suv', 'berlina', 'compacto', 'berlina'];   // centros de la fila parada (≈ 1,3 m entre coches)
const TUYO = 0xb3121b;   // rojo vivo: contrasta con la L verde y con el fantasma azulado
// ---------------------------------------------------------------- cámara: claves {t, p, m, fov} con Catmull-Rom (velocidad continua)
function ruta(claves) {
  const cr = (a, b, c, d, u) => { const u2 = u * u, u3 = u2 * u; return 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3); };
  return (cam, t) => { const k = claves; let i = 0; while (i < k.length - 2 && t > k[i + 1].t) i++; const u = cl((t - k[i].t) / (k[i + 1].t - k[i].t));
    const A = k[Math.max(0, i - 1)], B = k[i], Cc = k[i + 1], D = k[Math.min(k.length - 1, i + 2)], v = (j) => [0, 1, 2].map(q => cr(A[j][q], B[j][q], Cc[j][q], D[j][q], u));
    const p = v('p'), m = v('m'); cam.position.set(...p); if (B.up) cam.up.set(...B.up); cam.lookAt(...m); const f = mix(B.fov ?? 40, Cc.fov ?? 40, u); if (cam.fov !== f) { cam.fov = f; cam.updateProjectionMatrix(); } }; }
const camara = (fov = 40) => new THREE.PerspectiveCamera(fov, 720 / 1280, 0.05, 600);

// ---------------------------------------------------------------- llegada (frenada suave hasta parar con el eje trasero en z = zFin)
const llegada = (t, tS, a = 1.1, zFin = 0) => { const d = Math.max(0, tS - t); return zFin + 0.5 * a * d * d; };

// ---------------------------------------------------------------- gráficos sobre el asfalto (sin texto)
function cinta(pts, ancho, color, op = {}) {   // cinta en el suelo a lo largo de una polilínea, con revelado progresivo (uniform k)
  const pos = [], s = [], idx = []; let acc = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)];
    const dx = q[0] - o[0], dz = q[1] - o[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * ancho / 2, nz = dx / l * ancho / 2; if (i) acc += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    pos.push(p[0] + nx, op.y ?? 0.012, p[1] + nz, p[0] - nx, op.y ?? 0.012, p[1] - nz); s.push(acc, acc); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(s.map(v => v / (acc || 1)), 1)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: 1 }, c: { value: new THREE.Color(color) }, op: { value: 1 }, i: { value: op.i ?? 1.6 }, rayas: { value: op.rayas ?? 0 } },
    vertexShader: 'attribute float s; varying float vS; varying vec2 vU; void main(){ vS = s; vU = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform float k; uniform vec3 c; uniform float op; uniform float i; uniform float rayas; varying float vS; void main(){ if (vS > k) discard; float cab = smoothstep(k - 0.03, k, vS); float r = rayas > 0.0 ? step(0.5, fract(vS * rayas)) : 1.0; gl_FragColor = vec4(c * i * (1.0 + 1.2 * cab), op * r * 0.92); }' });
  const me = new THREE.Mesh(g, m); me.renderOrder = 4; me.userData.k = (k) => { m.uniforms.k.value = k; }; me.userData.op = (o) => { m.uniforms.op.value = o; }; return me;
}
const trazo = (tr, cual = 'eje', paso = 0.02) => { const out = []; for (let t = 0; t <= tr.T + 1e-6; t += paso) { const e = tr.estado(t); if (cual === 'eje') out.push([e.x, e.z]); else { const r = ruedasF(e)[cual]; out.push(r); } } return out; };
function regla(largo = 1.0) {   // regla amarilla con marcas negras cada 10 cm (sin cifras)
  const g = new THREE.Group(); const cuerpo = caja(largo, 0.012, 0.06, 0.004, new THREE.MeshStandardMaterial({ color: 0xf2c418, roughness: 0.45, emissive: 0x3a2a00, emissiveIntensity: 0.4 })); g.add(cuerpo);
  for (let i = 0; i <= largo * 20 + 1e-6; i++) { const mk = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.002, i % 2 ? 0.018 : 0.034), new THREE.MeshBasicMaterial({ color: 0x111111 })); mk.position.set(-largo / 2 + i * 0.05, 0.007, -0.03 + (i % 2 ? 0.009 : 0.017)); g.add(mk); }
  return sombras(g);
}
function resplandor(col = 0xfff4dc, tam = 0.6) {   // halo de faro (sprite aditivo) para las largas
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(tam); s.material.opacity = 0; return s;
}

// ---------------------------------------------------------------- escenario común
const MODS = ['berlina', 'compacto', 'suv'];
function escenario(scene, rnd, op = {}) {
  const M = mundo(scene, rnd, { sombra: op.sombra, terraza: op.terraza, edificios: op.edificios, Z0: op.Z0, Z1: op.Z1 });
  const r = rng(op.semilla ?? 11);
  // fila aparcada (el de delante y el de detrás del hueco + otros), modelos y colores variados, sin marcas
  const aparcados = APARCADOS.map((a, i) => { const k = coche({ modelo: a.m === 'compacto' && i === 6 ? 'suv' : a.m, color: a.col, lod: Math.abs(a.z) > 12 ? 1 : 0, semilla: 20 + i, llanta: i % 3, cristal: 0.75 });
    k.poner(CALLE.xAparc + (a.nombre ? 0 : (r() - 0.5) * 0.08), a.z, (a.nombre ? 0 : (r() - 0.5) * 0.02)); k.luz('faro', 0); k.luz('freno', 0); scene.add(k.grupo); return k; });   // aparcados: luces apagadas
  // tu coche (rojo, con la L) y el fantasma
  const tu = coche({ modelo: 'compacto', color: TUYO, L: true, semilla: 7, cristal: op.cristalTuyo ?? 0.74, conductor: op.conductor !== false, ropaConductor: 0x6d7076 }); scene.add(tu.grupo);
  // la fila que pita (4 coches): llegan, frenan detrás y luego te adelantan por la izquierda
  const filaCol = [0x2d3540, 0xa8a49a, 0x6e1b1b, 0x3d4f3a, 0xd8d6d0], filaMod = FILA_MOD;
  const fila = []; for (let i = 0; i < (op.nFila ?? 4); i++) { const m = filaMod[i], P = { compacto: 4.2, berlina: 4.92, suv: 4.45 }[m]; const k = coche({ modelo: m, color: filaCol[i], lod: 0, semilla: 40 + i, llanta: (i + 1) % 3, cristal: 0.42, conductor: true, ropaConductor: [0x3c4450, 0x7a2e2e, 0x2a2a2a, 0x5a6a4a][i], pelo: [0x1c1612, 0x3a2a1a, 0x8a7a6a, 0x1c1612][i] });
    k.largo = P; const zc = ZFILA[i]; k.zParo = zc; scene.add(k.grupo); k.halos = []; for (const s of [-1, 1]) { const h = resplandor(0xfff2dc, 0.9); k.grupo.add(h); h.position.set(s * (k.P.A / 2 - 0.28), k.P.faroY, -k.P.L / 2 - 0.05); k.halos.push(h); } fila.push(k); }
  // peatones
  const peat = (op.peatones ?? [[7.2, -18, 1, 1.25, 0x7a5a3a], [-4.2, -6, -1, 1.2, 0x34495e], [8.6, 22, -1, 1.1, 0xa04848]]).map(([x, z, dir, v, ropa], i) => { const p = peaton({ ropa, pantalon: [0x2c2f36, 0x4a4036, 0x1f2a3a][i % 3], pelo: [0x2a1d14, 0x6a5040, 0x1a1a1a][i % 3] }); p.grupo.position.set(x, CALLE.hBord, z); p.grupo.rotation.y = dir > 0 ? Math.PI : 0; scene.add(p.grupo); return { p, x, z, dir, v }; });
  const E = { M, aparcados, tu, fila, peat,
    vida(t) { M.animar(t); if (M.terraza) M.terraza.animar(t); for (const q of peat) { q.p.grupo.position.z = q.z - q.dir * q.v * t; q.p.andar(t, q.v); } },
    intermitente(k, t, lado = 1, on = true) { const v = on && (t * 1.5) % 1 < 0.5 ? 3.2 : 0; k.luces[lado > 0 ? 'interD' : 'inter'].emissiveIntensity = v; },
    // un coche de la fila en el instante t: parado / llegando / adelantando (tSale)
    filaEn(k, i, t, o = {}) { const A = k.P.ejeT - k.P.ejeD; let x = X0, z = k.zParo, yaw = 0, d = 0, freno = 1, v = 0;
      if (o.llega != null) { const tS = o.llega + i * 0.35; z = k.zParo + 0.5 * 1.3 * Math.max(0, tS - t) ** 2; v = 1.3 * Math.max(0, tS - t); freno = v > 0 ? 1 : 1; }
      if (o.sale != null && t > o.sale[i]) { const q = adelanta(k.zParo, t, o.sale[i], A); x = q.x; z = q.z; yaw = q.yaw; d = q.d; v = q.v; freno = 0; }
      k.poner(x, z, yaw, d); const giro = -(z - k.zParo) / k.P.R; for (let j = 0; j < 4; j++) k.ruedas[j].giro.rotation.x = -giro;
      k.luces.freno.emissiveIntensity = freno ? 3.0 : 0.9; return { x, z, v }; },
    largas(k, t, pulsos) { let on = 0; for (const [a, b] of pulsos) if (t >= a && t < b) on = 1; k.luces.faro.emissiveIntensity = on ? 6 : 0.6; for (const h of k.halos) { h.material.opacity = on * 0.7; h.scale.setScalar(on ? 0.85 : 0.5); } },
  };
  return E;
}
// tu coche según la maniobra buena (tiempo de maniobra tm) o la llegada
function ponTuyo(E, e, marchaAtras = false) { E.tu.ponerEje(e); E.tu.luces.atras.emissiveIntensity = marchaAtras ? 2.6 : 0; }
const estadoLlegada = (t, tS) => { const z = llegada(t, tS); return { x: X0, z, psi: 0, d: 0, giro: [0, 0, 0, 0].map(() => -z / C.R) }; };
// conductor: gesto de brazos (los de la fila protestan)
function gesto(k, t, fuerza = 1, fase = 0) { const c = k.conductor; if (!c) return; const a = Math.max(0, Math.sin(t * 5.5 + fase)) * fuerza;
  c.brazos[1].hom.rotation.x = 1.1 + 0.9 * a; c.brazos[1].codo.rotation.x = 0.5 + 0.7 * a; c.brazos[1].hom.rotation.z = 0.12 + 0.25 * a; c.brazos[0].hom.rotation.x = 1.1; c.brazos[0].codo.rotation.x = 0.45; c.cab.rotation.y = 0.15 * Math.sin(t * 3 + fase) * fuerza; }
function manosAlVolante(k) { const c = k.conductor; if (!c) return; for (const b of c.brazos) { b.hom.rotation.x = 1.1; b.codo.rotation.x = 0.45; } }

// ---------------------------------------------------------------- planos
export const PLANOS = {};
const def = (n, o) => { PLANOS[n] = Object.assign({ m0: 0.5 }, o); PLANOS[n].total = +(PLANOS[n].m0 + PLANOS[n].dur + FIN).toFixed(2); };

// P1 · llegada: plano general con la terraza, tu coche frena junto al hueco con la L bien visible y el intermitente; detrás frena la fila
def(1, { nombre: 'llegada', dur: 1.9, claves: [{ palabra: 'hueco', t: 1.9, que: 'te detienes junto al hueco' }],
  crear({ scene, rnd }) { const E = escenario(scene, rnd, { sombra: { x: 2, z: 6, r: 20, mapa: 2048 } }), cam = camara(38), tS = 1.9;
    const mov = ruta([{ t: 0, p: [-4.2, 10.5, 27.0], m: [2.8, 0.4, 3.0], fov: 31 }, { t: 3.9, p: [-4.0, 9.8, 25.2], m: [2.9, 0.4, 2.8], fov: 30 }]);
    return { cam, actualizar(t) { E.vida(t); mov(cam, t); ponTuyo(E, estadoLlegada(t, tS)); E.tu.luces.freno.emissiveIntensity = t > tS - 1.4 ? 3.2 : 0.9; E.intermitente(E.tu, t, 1);
      E.fila.forEach((k, i) => { E.filaEn(k, i, t, { llega: tS + 0.5 }); manosAlVolante(k); }); } }; } });

// P6 · volante entero y marcha atrás despacio: el coche entra en diagonal; la fila te adelanta por la izquierda uno a uno; el último pita
def(6, { nombre: 'volante_entero', dur: 3.2, claves: [{ palabra: 'entero', t: 1.3, que: 'volante a tope' }, { palabra: 'despacio', t: 3.2, que: 'pasa el primer coche' }],
  crear({ scene, rnd }) { const E = escenario(scene, rnd, { sombra: { x: 2, z: 2, r: 18, mapa: 2048 }, terraza: { sombrillas: [6.4] } }), cam = camara(40), dM = 0.1;
    const mov = ruta([{ t: 0, p: [-3.6, 6.6, -11.0], m: [2.2, 0.0, 3.0], fov: 44 }, { t: 5.2, p: [-3.9, 6.0, -9.2], m: [2.4, 0.0, 3.6], fov: 44 }]);
    const pasa = [3.2, 4.0, 4.75, 5.5], sale = E.fila.map((k, i) => salidaPara(k.zParo, 0.5, pasa[i]));
    return { cam, actualizar(t) { E.vida(t + 4); mov(cam, t); const tm = t + dM; ponTuyo(E, MANI.estado(tm), tm > MANI_T.atras1[0] - 0.2); E.intermitente(E.tu, t, 1);
      E.fila.forEach((k, i) => { E.filaEn(k, i, t, { sale }); if (i === E.fila.length - 1) { E.largas(k, t, [[3.9, 4.15], [4.3, 4.55]]); gesto(k, t, t > 3.8 ? 1 : 0, 1); } else manosAlVolante(k); }); } }; } });

// P9 · contravolante: 1 s de interior (manos llevan el volante entero al otro lado) y cenital: entra recto, endereza y avanza un poco
def(9, { nombre: 'otro_lado', dur: 3.8, claves: [{ palabra: 'otro lado', t: 3.9, que: 'segundo arco con el volante a la izquierda' }],
  crear({ scene, rnd }) { const E = escenario(scene, rnd, { sombra: { x: 3.5, z: 3, r: 14, mapa: 2048 }, cristalTuyo: 0.12, conductor: false }), cam = camara(55);
    const hab = habitaculo(), Br = brazos(hab); E.tu.cuerpo.add(hab.grupo); hab.grupo.position.set(0, 0.02, 0);
    E.aparcados.forEach(k => k.grupo.visible = true); E.fila.forEach(k => k.grupo.visible = false);
    const corte = 1.5, t0 = MANI_T.contra[0] - 0.1, ini = MANI_T.contra[0] + 0.85, finM = MANI_T.avanza[1] + 0.2, total = 5.8;
    const warp = (t) => t < corte ? t0 + (t / corte) * (ini - t0) : ini + (t - corte) / (total - corte) * (finM - ini);
    const verde = cinta(trazo(MANI), 0.07, 0x2fe06a, { i: 1.4 }); scene.add(verde);
    const vang = (tm) => VOLANTE(MANI.estado(tm).d);
    return { cam, actualizar(t) { E.vida(t + 9); const tm = warp(t), e = MANI.estado(tm); ponTuyo(E, e, true);
      const interior = t < corte; hab.grupo.visible = interior; E.tu.cuerpo.children.forEach(c => { if (c !== hab.grupo) c.visible = true; });
      if (interior) { // POV del conductor: volante, manos y parabrisas
        const est = manoSobreMano((tt) => vang(t0 + (tt / corte) * (ini - t0)), t); Br.actualizar(vang(tm), est);
        E.tu.grupo.updateMatrixWorld(true); const ojo = new THREE.Vector3(-0.36, 1.2, 0.4).applyMatrix4(E.tu.grupo.matrixWorld), mira = new THREE.Vector3(-0.36, 0.95, -0.6).applyMatrix4(E.tu.grupo.matrixWorld);
        cam.position.copy(ojo); cam.up.set(0, 1, 0); cam.lookAt(mira); if (cam.fov !== 58) { cam.fov = 58; cam.updateProjectionMatrix(); } verde.visible = false; }
      else { verde.visible = true; verde.userData.k(cl((tm) / MANI.T)); const u = (t - corte) / (total - corte);
        cam.position.set(mix(4.2, 4.0, u), mix(15.5, 13.5, u), mix(3.6, 3.2, u)); cam.up.set(0, 0, -1); cam.lookAt(mix(4.0, 3.9, u), 0, mix(3.1, 3.0, u)); if (cam.fov !== 48) { cam.fov = 48; cam.updateProjectionMatrix(); } } } }; } });

// forro interior (techo, montantes) visto desde dentro: las piezas exteriores sólo tienen cara de fuera
function forroInterior(k) { const m = MAT.plastico(0x8c8d90, 0.95), mm = m.clone(); mm.side = THREE.BackSide; const g = new THREE.Group();
  for (const key of ['techo0', 'pA0', 'pC0', 'pB0', 'alet0']) { const geo = k.F.G(key, () => null); if (geo) g.add(new THREE.Mesh(geo, mm)); }
  const band = caja(k.P.A - 0.3, 0.02, 0.45, 0.01, MAT.plastico(0x202124, 0.9)); band.position.set(0, k.F.lerpTab('TOP', k.P.pilarC + 0.3) + 0.04, k.P.pilarC + 0.25); g.add(band);   // bandeja trasera
  k.cuerpo.add(g); return g; }

// P2 · contraplano por la luna trasera: la L en primer plano (vista desde dentro, a contraluz) y la fila pitando con las largas; inserto de 0,5 s de manos
def(2, { nombre: 'pitar', dur: 2.6, claves: [{ palabra: 'pitar', t: 2.8, que: 'el último de la fila pita y da las largas' }],
  crear({ scene, rnd }) { const E = escenario(scene, rnd, { sombra: { x: 3, z: 8, r: 16, mapa: 2048 }, cristalTuyo: 0.18 }), cam = camara(46);
    forroInterior(E.tu); E.tu.conductor.grupo.visible = true; const rel = new THREE.PointLight(0xfff1e0, 1.6, 2.6, 1.5); rel.position.set(0, 1.25, 0.6); E.tu.cuerpo.add(rel);
    const hab = habitaculo(), Br = brazos(hab); E.tu.cuerpo.add(hab.grupo); hab.grupo.position.set(0, 0.02, 0); hab.grupo.visible = false;
    const ins = [1.2, 1.7], largas = [[2.55, 2.85], [3.0, 3.3], [3.5, 3.8]];
    return { cam, actualizar(t) { E.vida(t + 2); ponTuyo(E, { x: X0, z: 0, psi: 0, d: 0 }); E.tu.luces.freno.emissiveIntensity = 3.2; E.intermitente(E.tu, t + 0.3, 1);
      E.fila.forEach((k, i) => { E.filaEn(k, i, t, {}); if (i >= 1) { E.largas(k, t - (i - 1) * 0.18, largas); gesto(k, t, t > 2.4 ? 1 : 0.3, i); } else { gesto(k, t, t > 2.5 ? 0.8 : 0, 2); E.largas(k, t - 0.1, largas); } });
      E.tu.grupo.updateMatrixWorld(true); const M = E.tu.grupo.matrixWorld;
      if (t >= ins[0] && t < ins[1]) {   // inserto: manos agarrando el volante, tensas
        hab.grupo.visible = true; E.tu.conductor.grupo.visible = false; const a = 0.02 * Math.sin(t * 40);
        Br.actualizar(0, [{ phi: Math.PI * 0.8 + a, agarre: 1, sep: 0 }, { phi: Math.PI * 0.2 - a, agarre: 1, sep: 0 }]);
        const u = (t - ins[0]) / (ins[1] - ins[0]); cam.position.copy(new THREE.Vector3(-0.3, 1.19, 0.36 - 0.05 * u).applyMatrix4(M)); cam.up.set(0, 1, 0); cam.lookAt(new THREE.Vector3(-0.38, 0.93, -0.5).applyMatrix4(M)); if (cam.fov !== 52) { cam.fov = 52; cam.updateProjectionMatrix(); } }
      else { hab.grupo.visible = false; E.tu.conductor.grupo.visible = true;   // desde el asiento trasero, mirando atrás por la luna: la L a la derecha del encuadre y la fila detrás
        const u = cl(t / 4.6), pa = sm(0, 1, cl((t - 1.75) / 0.85)); cam.position.copy(new THREE.Vector3(mix(0.1, 0.0, pa), mix(1.25, 1.26, u), mix(0.97, 1.08, u)).applyMatrix4(M)); cam.up.set(0, 1, 0);   // panorámica: de la L a la fila cuando empiezan las largas
        cam.lookAt(new THREE.Vector3(mix(-0.86, -0.08, pa), mix(1.12, 1.13, pa), 3.0).applyMatrix4(M)); if (cam.fov !== 43) { cam.fov = 43; cam.updateProjectionMatrix(); } } } }; } });

// P3 · cenital: paralelo al de delante con tus ruedas traseras a la altura de su parachoques; aparece la línea guía
def(3, { nombre: 'paralelo', dur: 3.5, claves: [{ palabra: 'paralelo', t: 1.9, que: 'aparece la línea guía' }, { palabra: 'parachoques', t: 3.9, que: 'la línea toca el parachoques' }],
  crear({ scene, rnd }) { const E = escenario(scene, rnd, { sombra: { x: 3, z: 0, r: 13, mapa: 2048 } }), cam = camara(40);
    const rTD = X0 + C.via / 2, xBum = CALLE.xAparc - 0.9;
    const guia = cinta([[rTD + 0.12, 0], [xBum + 0.02, 0]], 0.05, 0xffffff, { i: 1.5, y: 0.014 }); scene.add(guia);
    // línea guía alta (por encima de los techos) para que se lea en el cenital de lado a lado, con dos marcas: tu rueda trasera y su parachoques
    const guiaA = cinta([[X0 - 1.05, 0], [xBum + 1.95, 0]], 0.045, 0xffffff, { i: 1.7, y: 1.62 }); scene.add(guiaA);
    const marca = (x) => { const g = new THREE.Group(); const an = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.21, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false })); an.rotation.x = -Math.PI / 2; const pu = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), an.material); pu.rotation.x = -Math.PI / 2; g.add(an, pu); g.position.set(x, 1.63, 0); scene.add(g); return g; };
    const mR = marca(rTD - 0.12), mB = marca(xBum + 0.12);
    const paraD = cinta([[X0 + 0.9 + 0.08, -2.6], [X0 + 0.9 + 0.08, 1.6]], 0.03, 0xbfe8ff, { i: 1.2, y: 0.013, rayas: 14 }), paraF = cinta([[xBum - 0.08, -4.6], [xBum - 0.08, 0.2]], 0.03, 0xbfe8ff, { i: 1.2, y: 0.013, rayas: 14 }); scene.add(paraD, paraF);
    const mov = ruta([{ t: 0, p: [3.4, 12.5, 1.4], m: [3.2, 0, -0.9], fov: 40, up: [0, 0, -1] }, { t: 5.5, p: [3.25, 10.8, 0.4], m: [3.25, 0, -1.0], fov: 40, up: [0, 0, -1] }]);
    return { cam, actualizar(t) { E.vida(t + 5); mov(cam, t); const z = llegada(t + 0.6, 1.2, 0.5); ponTuyo(E, { x: X0, z, psi: 0, d: 0, giro: [0, 0, 0, 0].map(() => -z / C.R) }); E.tu.luces.freno.emissiveIntensity = t < 0.8 ? 3.2 : 1.6; E.intermitente(E.tu, t, 1);
      E.fila.forEach((k, i) => { E.filaEn(k, i, t, {}); manosAlVolante(k); });
      const kp = cl((t - 1.0) / 0.9), kg = cl((t - 1.9) / 1.4); paraD.userData.k(sm(0, 1, kp)); paraF.userData.k(sm(0, 1, kp)); paraD.userData.op(1 - 0.5 * cl((t - 3.4) / 0.6)); paraF.userData.op(1 - 0.5 * cl((t - 3.4) / 0.6));
      guia.userData.k(sm(0, 1, kg)); guiaA.userData.k(sm(0, 1, kg));
      const a1 = sm(0, 1, cl((t - 1.75) / 0.35)), a2 = sm(0, 1, cl((t - 3.1) / 0.35)), lat = 1 + 0.12 * Math.sin(t * 9);
      mR.scale.setScalar(Math.max(1e-3, a1 * lat)); mR.children[0].material.opacity = a1; mB.scale.setScalar(Math.max(1e-3, a2 * lat)); mB.visible = a2 > 0.001; mR.visible = a1 > 0.001; } }; } });

// P8 · primer plano del retrovisor (el izquierdo, el del conductor: a 45° es el que ve la matrícula del de atrás; desde el derecho la tapa tu propio coche): en el espejo entra la matrícula del coche de atrás (reflejo real, render a textura); la calle ya está vacía
def(8, { nombre: 'matricula', dur: 3.2, claves: [{ palabra: 'matrícula', t: 2.0, que: 'la matrícula del de atrás entra en el espejo' }],
  crear({ scene, rnd }) { const E = escenario(scene, rnd, { sombra: { x: 4, z: 3, r: 12, mapa: 2048 }, cristalTuyo: 0.78, conductor: true }), cam = camara(25);
    E.fila.forEach(k => k.grupo.visible = false);
    const esp = E.tu.espejos[0], luna = esp.userData.luna;
    const rt = new THREE.WebGLRenderTarget(640, 400, { type: THREE.HalfFloatType, samples: 4 }); const mc = new THREE.PerspectiveCamera(30, 1.6, 0.05, 300);
    luna.material = new THREE.MeshBasicMaterial({ map: rt.texture, color: 0xd8dde2 }); rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.repeat.x = -1; rt.texture.offset.x = 1;
    const tm = (t) => 3.2 + t * 0.44;
    return { cam, actualizar(t) { E.vida(t + 20); const e = MANI.estado(tm(t)); ponTuyo(E, e, true);
      E.tu.grupo.updateMatrixWorld(true); const M = E.tu.grupo.matrixWorld;
      const ojo = new THREE.Vector3(mix(-0.34, -0.3, cl(t / 5)), 1.2, mix(0.4, 0.36, cl(t / 5))).applyMatrix4(M);
      const c = esp.userData.centro.clone().applyMatrix4(esp.matrixWorld); const u8 = cl(t / 5.2); { const o8 = new THREE.Vector3(mix(-0.2, -0.24, u8), mix(0.1, 0.12, u8), mix(0.6, 0.54, u8)); cam.position.copy(c.clone().add(o8.clone().transformDirection(M).multiplyScalar(o8.length()))); } /* por fuera, detrás del espejo */ cam.up.set(0, 1, 0); cam.lookAt(c.clone().add(new THREE.Vector3(-0.075, -0.02, 0).transformDirection(M).multiplyScalar(0.078)));
      // reflejo: cámara virtual en el espejo mirando en la dirección reflejada del rayo ojo→espejo
      const n = new THREE.Vector3(0, 0, 1).transformDirection(luna.matrixWorld).normalize(), d = c.clone().sub(ojo).normalize(), r = d.clone().sub(n.clone().multiplyScalar(2 * d.dot(n)));
      mc.position.copy(c).addScaledVector(n, 0.03); mc.up.set(0, 1, 0); mc.lookAt(c.clone().add(r)); const dist = c.distanceTo(ojo); mc.fov = 2 * Math.atan(0.075 / dist) * 180 / Math.PI * 2.3;   /* espejo convexo (retrovisor derecho) */ mc.aspect = 0.21 / 0.105; mc.updateProjectionMatrix();
      luna.visible = false; esp.visible = false; const prev = rnd.r.getRenderTarget(); rnd.r.setRenderTarget(rt); rnd.r.render(scene, mc); rnd.r.setRenderTarget(prev); luna.visible = true; esp.visible = true; } }; } });

// planos aún sin escena (se completan tras la prueba de coste)
for (const [n, nombre, dur] of [[2, 'pitar', 2.6], [3, 'paralelo', 3.5], [4, 'parachoques', 3.7], [5, 'poco', 2.3], [7, 'torcido', 3.4], [8, 'matricula', 3.2], [10, 'lejos', 3.4], [11, 'multar', 4.2], [12, 'terraza', 3.4], [13, 'primera', 2.4], [14, 'mira', 1.8], [15, 'reserva_cenital', 4], [16, 'reserva_L', 3], [17, 'reserva_rueda', 3]]) if (!PLANOS[n]) def(n, { nombre, dur, claves: [] });
// diagnóstico (no se entrega)
// ---------------------------------------------------------------- utilidades de los planos 4–17
const fantasma = (scene) => { const g = coche({ modelo: 'compacto', color: TUYO, L: true, semilla: 7, fantasma: true, conductor: false, sinInterior: true }); scene.add(g.grupo); return g; };
const opFant = (o) => { const m = FANT(); m.uniforms.op.value = o; };
const PARADO = MANI.estado(MANI.T);   // tu coche aparcado al final de la maniobra buena
function camLibre(cam, p, m, fov, up = [0, 1, 0]) { cam.position.set(...p); cam.up.set(...up).normalize(); cam.lookAt(...m); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } }
const lerp3 = (a, b, u) => a.map((v, i) => mix(v, b[i], u));
function agente() {   // agente de movilidad de espaldas: chaleco reflectante, gorra y libreta
  const p = persona({ ropa: 0xc9d93a, pantalon: 0x1d2633, pelo: 0x2a1d14, zapato: 0x111111 });
  const gorra = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.11, 0.07, 24), MAT.plastico(0x1d2a44, 0.7)); gorra.position.y = 0.17; p.cab.add(gorra);
  const visera = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 24, 1, false, Math.PI * 0.5, Math.PI), MAT.plastico(0x111a2c, 0.6)); visera.position.set(0, 0.14, -0.05); p.cab.add(visera);
  for (const y of [0.18, 0.3]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.176, 0.176, 0.035, 24, 1, true), MAT.plastico(0xe8eaec, 0.25)); b.scale.set(1.12, 1, 0.74); b.position.y = y; p.torso.add(b); }   // bandas reflectantes
  const lib = caja(0.11, 0.15, 0.015, 0.004, MAT.plastico(0xf2efe6, 0.6)); lib.position.set(0, -0.04, -0.03); lib.rotation.x = -0.4; p.brazos[0].mano.add(lib);
  const boli = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.12, 8), MAT.plastico(0x1d2a44, 0.4)); boli.position.set(0, -0.03, -0.02); boli.rotation.x = 0.6; p.brazos[1].mano.add(boli);
  p.escribir = (t, ritmo = 1) => { const A = p.brazos[0], B = p.brazos[1]; A.hom.rotation.set(0.55, 0, 0.32); A.codo.rotation.x = 1.25; B.hom.rotation.set(0.5 + 0.03 * Math.sin(t * 7 * ritmo), 0, -0.3 - 0.04 * Math.sin(t * 9 * ritmo)); B.codo.rotation.x = 1.35 + 0.08 * Math.sin(t * 13 * ritmo); p.cab.rotation.x = -0.35; p.cab.rotation.y = 0.05 * Math.sin(t * 1.3); };
  return p;
}

// P4 · plano bajo lateral: tu rueda trasera a la altura del parachoques del de delante (0,7 m de hueco lateral); reaparece la línea guía
def(4, { nombre: 'parachoques', dur: 3.7, claves: [{ palabra: 'parachoques', t: 2.6, que: 'la rueda trasera queda alineada con el parachoques' }],
  crear({ scene, rnd }) { const E = escenario(scene, rnd, { sombra: { x: 3, z: 1, r: 10, mapa: 2048 } }), cam = camara(36);
    E.fila.forEach(k => k.grupo.visible = false);
    const rTD = X0 + C.via / 2, xBum = CALLE.xAparc - 0.93;
    const guia = cinta([[rTD + 0.1, 0], [xBum + 0.02, 0]], 0.09, 0xffffff, { i: 1.6, y: 0.014 }), guiaA = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); guiaA.rotation.z = Math.PI / 2; scene.add(guia, guiaA);
    const xa = rTD - 0.05, la = xBum + 0.02 - xa; guiaA.userData.k = (k) => { guiaA.visible = k > 0.001; guiaA.scale.y = Math.max(1e-3, la * k); guiaA.position.set(xa + la * k / 2, 0.42, 0); };   // en el suelo y a la altura del parachoques (desde el buje)
    const mov = ruta([{ t: 0, p: [3.15, 1.35, 6.2], m: [3.1, 0.05, -0.4], fov: 40 }, { t: 5.7, p: [3.25, 1.15, 5.2], m: [3.15, 0.05, -0.3], fov: 38 }]);
    return { cam, actualizar(t) { E.vida(t + 6); mov(cam, t); const z = llegada(t, 2.6, 0.18); ponTuyo(E, { x: X0, z, psi: 0, d: 0, giro: [0, 0, 0, 0].map(() => -z / C.R) });
      E.tu.luces.freno.emissiveIntensity = t > 1.8 ? 3.2 : 1.2; E.intermitente(E.tu, t, 1); guia.userData.k(sm(0, 1, cl((t - 1.9) / 0.8))); guiaA.userData.k(sm(0, 1, cl((t - 1.9) / 0.8))); } }; } });

// P5 · interior: media vuelta de volante; corte a picado: el fantasma rojo/azul gira poco a poco y la rueda trasera roza el bordillo
def(5, { nombre: 'poco', dur: 2.3, claves: [{ palabra: 'poco', t: 1.6, que: 'el fantasma roza el bordillo (+0,3 s)' }],
  crear({ scene, rnd }) { const E = escenario(scene, rnd, { sombra: { x: 3.5, z: 2, r: 12, mapa: 2048 }, cristalTuyo: 0.12, conductor: false }), cam = camara(55);
    E.fila.forEach(k => k.grupo.visible = false); const hab = habitaculo(), Br = brazos(hab); E.tu.cuerpo.add(hab.grupo); hab.grupo.position.set(0, 0.02, 0);
    const G = fantasma(scene), FP = FANT_POCO, toque = 1.9, corte = 1.2, dd = 15 * Math.PI / 180;
    const roja = cinta(trazo(FP, 3), 0.07, 0xff3b30, { i: 1.5 }); scene.add(roja);
    const pC = ruedasF(FP.estado(FP.T))[3], chispa = resplandor(0xff4030, 0.9); chispa.position.set(CALLE.xBord - 0.02, 0.22, pC[1]); scene.add(chispa);
    const vang = (tt) => VOLANTE(dd) * sm(0, 1, cl((tt - 0.45) / 0.65));
    return { cam, actualizar(t) { E.vida(t + 11);
      if (t < corte) { E.tu.grupo.visible = true; G.grupo.visible = false; roja.visible = false; chispa.visible = false; hab.grupo.visible = true;
        ponTuyo(E, { x: X0, z: 0, psi: 0, d: dd * sm(0, 1, cl((t - 0.45) / 0.65)) }); Br.actualizar(vang(t), manoSobreMano(vang, t));
        E.tu.grupo.updateMatrixWorld(true); const M = E.tu.grupo.matrixWorld; cam.position.copy(new THREE.Vector3(-0.36, 1.2, 0.4).applyMatrix4(M)); cam.up.set(0, 1, 0); cam.lookAt(new THREE.Vector3(-0.36, 0.95, -0.6).applyMatrix4(M)); if (cam.fov !== 58) { cam.fov = 58; cam.updateProjectionMatrix(); } return; }
      E.tu.grupo.visible = false; hab.grupo.visible = false; G.grupo.visible = true; roja.visible = true; opFant(1);
      const tg = cl(FP.T - (toque - t) * 1.7, 0, FP.T); G.ponerEje(FP.estado(tg)); G.luces.atras.emissiveIntensity = 2; roja.userData.k(tg / FP.T);
      const f = t > toque ? Math.exp(-(t - toque) * 2.2) : 0; chispa.visible = t > toque; chispa.material.opacity = f; chispa.scale.setScalar(0.5 + 0.9 * f);
      const u = cl((t - corte) / (4.3 - corte)); camLibre(cam, lerp3([0.2, 7.2, 9.6], [0.6, 6.4, 8.6], u), lerp3([4.2, 0, 1.6], [4.4, 0, 1.9], u), 40); } }; } });

// P7 · cenital en cámara rápida: el fantasma hace cinco vaivenes y acaba torcido
def(7, { nombre: 'torcido', dur: 3.4, claves: [{ palabra: 'torcido', t: 3.6, que: 'el fantasma se queda torcido' }],
  crear({ scene, rnd }) { const E = escenario(scene, rnd, { sombra: { x: 3.5, z: 3, r: 12, mapa: 2048 } }), cam = camara(44);
    E.tu.grupo.visible = false; E.fila.forEach(k => k.grupo.visible = false); const G = fantasma(scene), FV = FANT_VAIVEN, fin = 3.6;
    const roja = cinta(trazo(FV), 0.05, 0xff3b30, { i: 1.4 }); scene.add(roja);
    return { cam, actualizar(t) { E.vida(t * 4); opFant(1); const tg = cl((t - 0.3) / (fin - 0.3)) * FV.T, e = FV.estado(tg); G.ponerEje(e);
      const atras = tg < FV.T && FV.estado(tg + 0.05).z > e.z + 1e-4; G.luces.atras.emissiveIntensity = atras ? 2.4 : 0; roja.userData.k(tg / FV.T);
      const u = cl(t / 5.4); camLibre(cam, [mix(3.4, 3.4, u), mix(14.5, 12.6, u), mix(3.9, 4.3, u)], [mix(3.4, 3.4, u), 0, mix(3.7, 4.1, u)], 44, [0, 0, -1]); } }; } });

// P10 · frontal bajo desde la acera: el fantasma a ~1 m del bordillo con la regla; luego tu coche, pegado (20 cm)
def(10, { nombre: 'lejos', dur: 3.4, claves: [{ palabra: 'lejos', t: 1.5, que: 'regla: ~1 m hasta el bordillo' }],
  crear({ scene, rnd }) { const E = escenario(scene, rnd, { sombra: { x: 4.5, z: 3, r: 10, mapa: 2048 }, terraza: { sombrillas: [-2.8] } }), cam = camara(40);
    E.fila.forEach(k => k.grupo.visible = false); const G = fantasma(scene), FL = FANT_LEJOS, cambio = 2.5;
    G.poner(FL.x, FL.z, -FL.psi); const xDer = FL.x + C.A / 2, ancho = CALLE.xBord - xDer;
    const R = regla(1.0); R.position.set(CALLE.xBord, 0.02, FL.z + 1.35); scene.add(R);
    ponTuyo(E, PARADO); E.tu.luz('faro', 0.25); const xTu = E.tu.grupo.position.x + C.A / 2, R2 = regla(0.3); R2.position.set(CALLE.xBord, 0.02, FL.z + 1.35); scene.add(R2);
    return { cam, actualizar(t) { E.vida(t + 14); const k = sm(0, 1, cl((t - 0.7) / 0.8)), sale = sm(0, 1, cl((t - cambio) / 0.35));
      opFant(1 - sale); G.grupo.visible = sale < 1; E.tu.grupo.visible = t >= cambio + 0.2;
      const l = Math.max(1e-3, ancho * k * (1 - sale)); R.scale.x = l; R.position.x = CALLE.xBord - l / 2; R.visible = sale < 1;
      const l2 = Math.max(1e-3, (CALLE.xBord - xTu) * sm(0, 1, cl((t - cambio - 0.35) / 0.4))); R2.scale.x = l2 / 0.3; R2.position.x = CALLE.xBord - l2 / 2; R2.visible = t > cambio + 0.3;
      const u = cl(t / 5.4); camLibre(cam, lerp3([6.5, 1.35, 6.9], [6.4, 1.25, 6.4], u), lerp3([4.85, 0.0, 3.4], [4.85, 0.0, 3.3], u), 44); } }; } });

// P11 · el agente de movilidad, de espaldas, multa al fantasma aparcado lejos del bordillo
def(11, { nombre: 'multar', dur: 4.2, claves: [{ palabra: 'multar', t: 3.6, que: 'el agente escribe la multa' }],
  crear({ scene, rnd }) { const E = escenario(scene, rnd, { sombra: { x: 5.5, z: 4, r: 10, mapa: 2048 }, terraza: { sombrillas: [-2.8] } }), cam = camara(40);
    E.tu.grupo.visible = false; E.fila.forEach(k => k.grupo.visible = false); const G = fantasma(scene), FL = FANT_LEJOS; G.poner(FL.x, FL.z, -FL.psi); opFant(1);
    const A = agente(); A.grupo.position.set(6.7, CALLE.hBord, 5.0); A.grupo.rotation.y = 1.45; scene.add(A.grupo);
    const R = regla(1.0); const ancho = CALLE.xBord - (FL.x + C.A / 2); R.scale.x = ancho; R.position.set(CALLE.xBord - ancho / 2, 0.02, FL.z + 1.35); scene.add(R);
    return { cam, actualizar(t) { E.vida(t + 18); A.escribir(t, t > 3.2 ? 1.8 : 1); const u = cl(t / 6.2); opFant(0.85 + 0.15 * Math.sin(t * 3));
      camLibre(cam, lerp3([8.4, 1.85, 6.9], [7.7, 1.75, 6.1], u), lerp3([4.6, 0.9, 2.9], [4.7, 0.9, 2.8], u), 40); } }; } });

// P12 · otro día: terraza llena; llegas con la L
def(12, { nombre: 'terraza', dur: 3.4, claves: [{ palabra: 'terraza', t: 1.6, que: 'la terraza llena' }],
  crear({ scene, rnd }) { const E = escenario(scene, rnd, { sombra: { x: 4, z: 2, r: 20, mapa: 2048 }, terraza: { llena: true, sombrillas: [-2.8, 3.1, 6.4] }, semilla: 23 }), cam = camara(40), tS = 3.9;
    E.fila.forEach(k => k.grupo.visible = false);
    const mov = ruta([{ t: 0, p: [-3.2, 4.6, -9.5], m: [6.6, 0.9, 1.2], fov: 42 }, { t: 5.4, p: [-2.6, 4.2, -7.6], m: [5.6, 0.8, 2.4], fov: 40 }]);
    return { cam, actualizar(t) { E.vida(t + 30); mov(cam, t); ponTuyo(E, estadoLlegada(t, tS)); E.tu.luces.freno.emissiveIntensity = t > tS - 1.4 ? 3.2 : 0.9; E.intermitente(E.tu, t, 1); } }; } });

// P13 · a la primera: toda la maniobra en un movimiento suave, cámara que baja del cenital al lateral
def(13, { nombre: 'primera', dur: 2.4, claves: [{ palabra: 'primera', t: 1.6, que: 'entra en un solo movimiento' }],
  crear({ scene, rnd }) { const E = escenario(scene, rnd, { sombra: { x: 3.5, z: 3, r: 12, mapa: 2048 }, terraza: { llena: true, sombrillas: [-2.8, 3.1, 6.4] }, semilla: 23 }), cam = camara(44);
    E.fila.forEach(k => k.grupo.visible = false); const verde = cinta(trazo(MANI), 0.06, 0x2fe06a, { i: 1.4 }); scene.add(verde);
    return { cam, actualizar(t) { E.vida(t + 33); const tm = cl((t - 0.2) / 3.5) * MANI.T; ponTuyo(E, MANI.estado(tm), tm > 1.2 && tm < MANI_T.endereza[1]); verde.userData.k(tm / MANI.T); verde.userData.op(1 - sm(0, 1, cl((t - 3.4) / 0.6)));
      const u = sm(0, 1, cl((t - 2.1) / 2.1)), up = new THREE.Vector3(0, 0, -1).lerp(new THREE.Vector3(0, 1, 0), u).normalize();
      camLibre(cam, lerp3([2.9, 17.5, 2.7], [-4.2, 1.6, 2.4], u), lerp3([3.0, 0, 2.5], [4.6, 0.6, 2.6], u), mix(44, 38, u), [up.x, up.y, up.z]); } }; } });

// P14 · la terraza sigue a lo suyo: nadie te mira (corte a negro 0,4 s después de «mira», en el montaje)
def(14, { nombre: 'nadie', dur: 1.8, claves: [{ palabra: 'mira', t: 1.9, que: 'nadie mira; negro a los 2,3 s' }],
  crear({ scene, rnd }) { const E = escenario(scene, rnd, { sombra: { x: 6, z: 1, r: 10, mapa: 2048 }, terraza: { llena: true, sombrillas: [-2.8, 3.1, 6.4] }, semilla: 23 }), cam = camara(40);
    E.fila.forEach(k => k.grupo.visible = false); ponTuyo(E, PARADO); E.tu.luz('faro', 0.25);
    return { cam, actualizar(t) { E.vida(t + 36); const u = cl(t / 3.8); camLibre(cam, lerp3([9.0, 1.45, -4.6], [8.7, 1.4, -3.9], u), lerp3([4.6, 0.8, 2.2], [4.5, 0.8, 2.6], u), 42); } }; } });

// P15 · reserva: cenital del tráfico (la fila te adelanta mientras entras)
def(15, { nombre: 'reserva_trafico', m0: 0, dur: 4, claves: [],
  crear({ scene, rnd }) { const E = escenario(scene, rnd, { sombra: { x: 1.5, z: 4, r: 18, mapa: 2048 } }), cam = camara(46);
    const pasa = [1.2, 2.0, 2.8, 3.6], sale = E.fila.map((k, i) => salidaPara(k.zParo, 0.5, pasa[i]));
    return { cam, actualizar(t) { E.vida(t + 40); const tm = 1.4 + t * 0.7; ponTuyo(E, MANI.estado(tm), true); E.fila.forEach((k, i) => { E.filaEn(k, i, t, { sale }); manosAlVolante(k); });
      const u = cl(t / 5.5); camLibre(cam, [mix(1.6, 1.4, u), mix(26, 23, u), mix(4, 1, u)], [mix(1.6, 1.4, u), 0, mix(3.5, 0.5, u)], 46, [0, 0, -1]); } }; } });

// P16 · reserva: la L en la luna trasera con reflejos (cámara que la rodea)
def(16, { nombre: 'reserva_L', m0: 0, dur: 3, claves: [],
  crear({ scene, rnd }) { const E = escenario(scene, rnd, { sombra: { x: 2, z: 1.5, r: 8, mapa: 2048 } }), cam = camara(30);
    E.fila.forEach(k => k.grupo.visible = false); ponTuyo(E, { x: X0, z: 0, psi: 0, d: 0 });
    return { cam, actualizar(t) { E.vida(t + 44); E.intermitente(E.tu, t, 1); E.tu.grupo.updateMatrixWorld(true); const pl = E.tu.grupo.userData.placaL, c = new THREE.Vector3(); pl.getWorldPosition(c);
      const a = mix(-0.5, 0.15, cl(t / 4.5)); camLibre(cam, [c.x + 1.3 * Math.sin(a), c.y + 0.42, c.z + 1.3 * Math.cos(a)], [c.x, c.y + 0.07, c.z], 16); } }; } });

// P17 · reserva: rueda junto al bordillo sin tocarlo (plano muy bajo)
def(17, { nombre: 'reserva_rueda', m0: 0, dur: 3, claves: [],
  crear({ scene, rnd }) { const E = escenario(scene, rnd, { sombra: { x: 5, z: 3, r: 6, mapa: 2048 } }), cam = camara(34);
    E.fila.forEach(k => k.grupo.visible = false); const fin = MANI.estado(MANI.T);
    return { cam, actualizar(t) { E.vida(t + 48); const tm = MANI.T - 1.6 + Math.min(1.6, t * 0.8); ponTuyo(E, MANI.estado(tm), tm < MANI_T.endereza[1]);
      const w = ruedasF(fin)[3], u = cl(t / 4.5); camLibre(cam, [mix(6.3, 6.15, u), 0.28, w[1] + mix(1.9, 1.4, u)], [CALLE.xBord - 0.15, 0.22, w[1] - 0.2], 34); } }; } });

  return { cam, actualizar(t) { E.vida(t); ponTuyo(E, { x: X0, z: 0, psi: 0, d: 0.3 }); E.fila.forEach((k, i) => E.filaEn(k, i, t, {})); cam.position.set(0.2, 1.7, -5.6); cam.lookAt(X0, 0.7, -2.2); if (t > 1.5) { cam.position.set(0.6, 1.2, -9.0); cam.lookAt(X0, 0.6, -3.3); } else if (t > 1.3) { cam.position.set(-4.9, 1.0, -1.25); cam.lookAt(X0, 0.75, -1.25); cam.fov = 52; cam.updateProjectionMatrix(); } else if (t > 1) { cam.position.set(-3.2, 1.5, 5.0); cam.lookAt(X0, 0.65, -1.3); } else { cam.position.set(-3.0, 1.5, -7.6); cam.lookAt(X0, 0.65, -1.3); } } }; } });
