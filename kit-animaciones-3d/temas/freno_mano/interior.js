// FRENO DE MANO · habitáculo genérico (sin marcas), consola central con la palanca del freno de mano y la mano derecha.
// Marco del coche: x a la derecha del conductor, y arriba, z hacia atrás (el morro mira a -z). El suelo del habitáculo está en y = 0.
// La palanca gira sobre el eje x en su pivote; en reposo sube 9° y en el tope ≈ 42° (arco de 33°).
import { THREE, MAT, caja, hueso, sombras, mix, cl, sm } from './base.js';

export const PAL = { pivote: new THREE.Vector3(0, 0.505, -0.02), reposo: 9 * Math.PI / 180, tope: 42 * Math.PI / 180, R: 0.0175, z0: 0.085, z1: 0.215, boton: 0.006 };
export const anguloClic = (n, total = 12) => PAL.reposo + (PAL.tope - PAL.reposo) * n / total;   // cada diente del sector: 33°/12 = 2,75°

// ---------------------------------------------------------------- palanca: brazo, empuñadura de cuero con costura, botón con muelle y fuelle
export function palanca() {
  const raiz = new THREE.Group(); raiz.position.copy(PAL.pivote);
  const brazo = new THREE.Group(); raiz.add(brazo);   // todo lo que gira; local +z = a lo largo de la palanca
  // brazo metálico (sale del fuelle)
  const varilla = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.022, 0.11), MAT.metal(0x3a3c40, 0.5)); varilla.position.z = 0.045; brazo.add(varilla);
  // empuñadura: torno con perfil ergonómico (más gruesa en el centro), eje del torno = z
  const prof = []; for (let i = 0; i <= 24; i++) { const k = i / 24, z = mix(PAL.z0, PAL.z1, k), r = PAL.R * (0.86 + 0.14 * Math.sin(Math.PI * Math.min(1, k * 1.15))) * (k > 0.93 ? Math.sqrt(Math.max(0, 1 - Math.pow((k - 0.93) / 0.07, 2))) * 0.25 + 0.75 : 1); prof.push(new THREE.Vector2(r, z)); }
  prof.push(new THREE.Vector2(0.0001, PAL.z1 + 0.001));
  const gEmp = new THREE.LatheGeometry(prof, 40); gEmp.rotateX(Math.PI / 2); gEmp.scale(1, 1.08, 1);   // sección algo oval
  // tras rotateX(+90) el eje del torno (y) pasa a z; los radios quedan en x/y
  const emp = new THREE.Mesh(gEmp, MAT.cuero(0x121212, 5)); brazo.add(emp);
  // virola cromada en la base de la empuñadura
  const vir = new THREE.Mesh(new THREE.TorusGeometry(PAL.R * 0.9, 0.0025, 10, 40), MAT.metal(0xc8cacf, 0.2)); vir.position.z = PAL.z0 + 0.002; brazo.add(vir);
  // costura: puntadas a lo largo de la parte de abajo (instancias)
  const pts = 34, gP = new THREE.CapsuleGeometry(0.0006, 0.0028, 2, 6); gP.rotateX(Math.PI / 2); const cos = new THREE.InstancedMesh(gP, MAT.plastico(0x8a8c90, 0.6), pts * 2); const M = new THREE.Matrix4();
  for (let i = 0; i < pts; i++) for (const s of [-1, 1]) { const z = mix(PAL.z0 + 0.008, PAL.z1 - 0.012, i / (pts - 1)), k = (z - PAL.z0) / (PAL.z1 - PAL.z0), r = PAL.R * (0.86 + 0.14 * Math.sin(Math.PI * Math.min(1, k * 1.15))) * 1.08 + 0.0002;
    const a = -Math.PI / 2 + s * 0.12; M.makeTranslation(Math.cos(a) * r * 0.93, Math.sin(a) * r, z); cos.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), M); }
  brazo.add(cos);
  // botón de liberación (12 mm) en la punta, con su cazoleta
  const caz = new THREE.Mesh(new THREE.TorusGeometry(PAL.boton + 0.0012, 0.0012, 10, 32), MAT.metal(0xb8babf, 0.25)); caz.position.z = PAL.z1 - 0.0005; brazo.add(caz);
  const boton = new THREE.Mesh(new THREE.CylinderGeometry(PAL.boton, PAL.boton, 0.007, 32), MAT.plastico(0x1c1d20, 0.4)); boton.rotation.x = Math.PI / 2; brazo.add(boton);
  const tapa = new THREE.Mesh(new THREE.SphereGeometry(PAL.boton, 24, 8, 0, Math.PI * 2, 0, Math.PI * 0.32), MAT.plastico(0x1c1d20, 0.35)); tapa.rotation.x = Math.PI / 2; brazo.add(tapa);
  const fijaBoton = (k) => { const z = PAL.z1 + 0.0025 - 0.003 * k; boton.position.z = z - 0.0035; tapa.position.z = z - 0.0055; };   // k = 0 suelto, 1 hundido 3 mm
  fijaBoton(0);
  // fuelle de cuero en la base: torno con pliegues; se inclina la mitad que la palanca
  const fprof = []; for (let i = 0; i <= 40; i++) { const k = i / 40, y = k * 0.075, r = mix(0.055, 0.018, Math.pow(k, 0.8)) + 0.004 * Math.sin(k * Math.PI * 9) * (1 - k); fprof.push(new THREE.Vector2(r, y)); }
  const fuelle = new THREE.Mesh(new THREE.LatheGeometry(fprof, 40), MAT.cuero(0x0f0f10, 4)); fuelle.scale.set(0.9, 1, 1.35); fuelle.position.set(0, -0.012, 0.035);
  raiz.add(fuelle);
  sombras(raiz);
  const fijaAngulo = (a) => { brazo.rotation.x = -a; fuelle.rotation.x = -a * 0.45 + 0.05; fuelle.scale.y = 1 + 0.25 * (a - PAL.reposo); };
  fijaAngulo(PAL.reposo);
  return { raiz, brazo, fijaAngulo, fijaBoton, boton, emp };
}

// ---------------------------------------------------------------- consola central, asientos, salpicadero, puertas
export function habitaculo(op = {}) {
  const g = new THREE.Group(), tap = op.tapiceria ?? 0x111111, graf = MAT.plastico(0x24262b, 0.75), negro = MAT.plastico(0x141518, 0.6);
  // suelo con moqueta
  const suelo = caja(1.5, 0.04, 2.2, 0.01, MAT.plastico(0x18191b, 0.98)); suelo.position.set(0, -0.02, 0.2); g.add(suelo);
  // túnel y consola central: cuerpo + tapa superior con hendidura para la palanca, posavasos, palanca de cambios
  const cons = caja(0.21, 0.46, 0.78, 0.04, graf); cons.position.set(0, 0.23, 0.05); g.add(cons);
  const tapa = caja(0.215, 0.04, 0.78, 0.018, MAT.plastico(0x1d1f23, 0.55)); tapa.position.set(0, 0.47, 0.05); g.add(tapa);
  const ranura = caja(0.07, 0.01, 0.2, 0.004, MAT.plastico(0x08080a, 0.9)); ranura.position.set(0, 0.49, 0.06); g.add(ranura);
  for (const z of [-0.2, -0.11]) { const pv = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.034, 0.02, 32), MAT.plastico(0x07070a, 0.85)); pv.position.set(0, 0.485, z); g.add(pv);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.0375, 0.003, 8, 40), MAT.metal(0x6a6d72, 0.35)); aro.rotation.x = Math.PI / 2; aro.position.set(0, 0.492, z); g.add(aro); }
  const reposa = caja(0.22, 0.09, 0.3, 0.035, MAT.cuero(tap, 4)); reposa.position.set(0, 0.53, 0.38); g.add(reposa);   // reposabrazos detrás
  const cambio = new THREE.Group(); cambio.position.set(0, 0.49, -0.33); const bc = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.05, 0), new THREE.Vector2(0.035, 0.03), new THREE.Vector2(0.012, 0.09), new THREE.Vector2(0.01, 0.1)], 32), MAT.cuero(0x0f0f10, 4));
  const pomo = new THREE.Mesh(new THREE.SphereGeometry(0.03, 32, 16), MAT.cuero(0x121212, 3)); pomo.scale.set(1, 0.85, 1.1); pomo.position.y = 0.13; cambio.add(bc, pomo); cambio.rotation.x = 0.15; g.add(cambio);
  // asientos
  const asiento = (x) => { const s = new THREE.Group(); s.position.set(x, 0, 0.25);
    const cojin = caja(0.5, 0.14, 0.52, 0.06, MAT.cuero(tap, 3)); cojin.position.set(0, 0.36, 0); const lat1 = caja(0.08, 0.1, 0.5, 0.04, MAT.cuero(tap, 3)); lat1.position.set(-0.22, 0.44, 0); const lat2 = lat1.clone(); lat2.position.x = 0.22;
    const resp = caja(0.5, 0.66, 0.13, 0.06, MAT.cuero(tap, 3)); resp.position.set(0, 0.74, 0.3); resp.rotation.x = -0.22;
    const cab = caja(0.26, 0.2, 0.1, 0.05, MAT.cuero(tap, 3)); cab.position.set(0, 1.17, 0.38); cab.rotation.x = -0.15;
    const base = caja(0.4, 0.29, 0.42, 0.02, negro); base.position.set(0, 0.145, 0); s.add(cojin, lat1, lat2, resp, cab, base); return s; };
  const conductor = asiento(-0.4), copiloto = asiento(0.4); g.add(conductor, copiloto);
  // salpicadero oscuro con pantalla apagada y salidas de aire
  const salp = caja(1.5, 0.32, 0.45, 0.08, MAT.plastico(0x1a1b1f, 0.7)); salp.position.set(0, 0.82, -0.78); g.add(salp);
  const capo = caja(1.5, 0.08, 0.55, 0.04, MAT.plastico(0x15161a, 0.8)); capo.position.set(0, 0.99, -0.85); g.add(capo);
  const pant = caja(0.24, 0.14, 0.02, 0.008, MAT.brillante(0x050608)); pant.position.set(0, 0.88, -0.55); pant.rotation.x = -0.25; g.add(pant);
  for (const x of [-0.09, 0.09]) { const sal = caja(0.07, 0.035, 0.02, 0.006, MAT.plastico(0x0a0a0c, 0.9)); sal.position.set(x, 0.79, -0.555); g.add(sal); }
  const centro = caja(0.2, 0.3, 0.12, 0.03, graf); centro.position.set(0, 0.6, -0.5); centro.rotation.x = 0.5; g.add(centro);
  // volante genérico (sin logotipo) delante del conductor
  const vol = new THREE.Group(); vol.position.set(-0.4, 0.92, -0.45); vol.rotation.x = 1.1; const aroV = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.016, 16, 64), MAT.cuero(0x101010, 6));
  const buje = caja(0.12, 0.03, 0.1, 0.025, MAT.plastico(0x15161a, 0.6)); vol.add(aroV, buje); for (const a of [0, 2.3, -2.3]) { const r = hueso(new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.sin(a) * 0.17, 0, Math.cos(a) * 0.17), 0.012, 0.01, MAT.plastico(0x15161a, 0.6)); r.rotation.y = 0; vol.add(r); } g.add(vol);
  // puertas laterales con panel y tirador
  for (const s of [-1, 1]) { const p = caja(0.06, 0.55, 1.1, 0.03, MAT.plastico(0x1c1d21, 0.8)); p.position.set(s * 0.74, 0.55, 0.0); g.add(p);
    const brazoP = caja(0.08, 0.05, 0.4, 0.02, MAT.cuero(tap, 3)); brazoP.position.set(s * 0.7, 0.62, -0.05); g.add(brazoP); }
  // techo y montantes (para que la luz entre solo por las ventanillas)
  const techo = caja(1.5, 0.04, 1.6, 0.02, MAT.plastico(0x3a3a3c, 0.95)); techo.position.set(0, 1.28, 0.1); g.add(techo);
  for (const s of [-1, 1]) for (const z of [-0.7, 0.35, 0.95]) { const m = caja(0.06, 0.55, 0.09, 0.02, MAT.plastico(0x2a2a2c, 0.9)); m.position.set(s * 0.72, 1.0, z); m.rotation.x = z < 0 ? 0.45 : 0; g.add(m); }
  // ventanillas: cristal tintado finísimo (deja pasar la luz de la farola: no arroja sombra)
  for (const s of [-1, 1]) { const v = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.42), MAT.cristal()); v.position.set(s * 0.745, 1.02, -0.15); v.rotation.y = s * Math.PI / 2; v.castShadow = false; g.add(v); }
  sombras(g); g.traverse(o => { if (o.isMesh && o.material === MAT.cristal()) o.castShadow = false; });
  return { grupo: g, consola: cons };
}

// ---------------------------------------------------------------- mano derecha y antebrazo (huesos simples: 3 falanges por dedo)
// La mano vive en el marco de la empuñadura (eje +z hacia el botón). La palma apoya en el costado izquierdo, los dedos se cierran por
// debajo y el pulgar va por encima hacia el botón. Cada falange se coloca sobre una circunferencia de contacto (radio Rc) alrededor
// del eje: así los dedos rodean la empuñadura sin atravesarla.
const DEDOS = [   // z (a lo largo de la empuñadura), longitudes de falanges, radios
  { z: 0.158, L: [0.040, 0.024, 0.020], r: [0.0088, 0.0080, 0.0072] },   // índice (junto al pulgar)
  { z: 0.136, L: [0.044, 0.028, 0.021], r: [0.0092, 0.0084, 0.0075] },   // corazón
  { z: 0.114, L: [0.041, 0.026, 0.020], r: [0.0088, 0.0080, 0.0071] },   // anular
  { z: 0.094, L: [0.033, 0.020, 0.018], r: [0.0078, 0.0071, 0.0064] },   // meñique
];
export function mano(op = {}) {
  const piel = MAT.piel(), g = new THREE.Group(), R = PAL.R * 1.08, holgura = 0.0012;
  const enCirc = (phi, rr, z) => new THREE.Vector3(Math.cos(phi) * rr, Math.sin(phi) * rr, z);
  const partes = new THREE.Group(); g.add(partes);
  const construir = (cierre = 1, pulgar = 'boton', pulsa = 0) => {
    partes.clear();
    // dedos: nudillo (MCP) a la izquierda, algo por debajo del centro; cada falange es una cuerda de la circunferencia de contacto
    for (const d of DEDOS) {
      const Rc = R + d.r[0] + holgura, mcp = enCirc(Math.PI * 1.06, R + 0.021, d.z);
      let p = mcp.clone(), phi = Math.atan2(mcp.y, mcp.x); if (phi < 0) phi += 2 * Math.PI;
      const pts = [p];
      for (let k = 0; k < 3; k++) {
        const L = d.L[k], rc = R + d.r[k] + holgura;
        let ph2;   // siguiente punto: sobre la circunferencia rc, a distancia L, girando en sentido de cierre (phi creciente)
        if (k === 0) { let best = phi, bd = 9; for (let a = phi; a < phi + 2.5; a += 0.002) { const q = enCirc(a, rc, d.z), dd = Math.abs(q.distanceTo(p) - L); if (dd < bd) { bd = dd; best = a; } } ph2 = best; }
        else ph2 = phi + 2 * Math.asin(Math.min(1, L / (2 * rc)));
        ph2 = phi + (ph2 - phi) * cierre + (1 - cierre) * 0.15;
        const q = enCirc(ph2, rc, d.z); pts.push(q); phi = ph2; p = q;
      }
      for (let k = 0; k < 3; k++) partes.add(hueso(pts[k], pts[k + 1], d.r[k], d.r[Math.min(2, k + 1)] * (k === 2 ? 0.92 : 1), piel, 14));
      // uña en la falange distal, por fuera
      const a = pts[2], b = pts[3], mid = a.clone().lerp(b, 0.62), fuera = mid.clone().setZ(0).normalize(), ua = new THREE.Mesh(new THREE.SphereGeometry(d.r[2] * 0.78, 14, 8), MAT.una());
      ua.scale.set(1, 0.32, 1.35); ua.position.copy(mid).addScaledVector(fuera, d.r[2] * 0.78); ua.lookAt(mid.clone().addScaledVector(fuera, 1)); ua.rotateX(Math.PI / 2); partes.add(ua);
    }
    // palma: elipsoide apoyado en el costado izquierdo-superior de la empuñadura
    const palma = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), piel); palma.scale.set(0.022, 0.052, 0.045);
    const cP = enCirc(Math.PI * 0.86, R + 0.024, 0.128); palma.position.copy(cP); palma.rotation.z = Math.PI * 0.86 - Math.PI / 2 - 0.15; palma.castShadow = palma.receiveShadow = true; partes.add(palma);
    // nudillos (cabezas de los metacarpianos) para dar volumen al dorso
    for (const d of DEDOS) { const n = new THREE.Mesh(new THREE.SphereGeometry(d.r[0] * 1.15, 14, 10), piel); n.position.copy(enCirc(Math.PI * 1.02, R + 0.026, d.z)); n.castShadow = true; partes.add(n); }
    // pulgar: metacarpiano + 2 falanges por encima, hacia el botón ('boton'), levantado ('arriba') o apoyado de lado ('lado')
    const cmc = enCirc(Math.PI * 0.80, R + 0.03, 0.135), mcp = enCirc(Math.PI * 0.62, R + 0.014, 0.168);
    let ip, tip;
    if (pulgar === 'boton') { ip = enCirc(Math.PI * 0.53, R + 0.0095, 0.204); tip = new THREE.Vector3(0.0, 0.0115, PAL.z1 + 0.0105 - 0.003 * pulsa); }
    else if (pulgar === 'arriba') { ip = enCirc(Math.PI * 0.6, R + 0.03, 0.2); tip = enCirc(Math.PI * 0.62, R + 0.05, 0.225); }
    else { ip = enCirc(Math.PI * 0.62, R + 0.0095, 0.198); tip = enCirc(Math.PI * 0.6, R + 0.009, 0.224); }
    partes.add(hueso(cmc, mcp, 0.0125, 0.0105, piel, 14), hueso(mcp, ip, 0.0105, 0.0095, piel, 14), hueso(ip, tip, 0.0095, 0.0085, piel, 14));
    const un = new THREE.Mesh(new THREE.SphereGeometry(0.0068, 14, 8), MAT.una()); const mid = ip.clone().lerp(tip, 0.6), up = new THREE.Vector3(mid.x, mid.y, 0).normalize();
    if (pulgar === 'boton') up.set(0, 1, 0.3).normalize(); un.scale.set(1, 0.32, 1.3); un.position.copy(mid).addScaledVector(up, 0.0078); un.lookAt(mid.clone().addScaledVector(up, 1)); un.rotateX(Math.PI / 2); partes.add(un);
    // muñeca
    const mu = enCirc(Math.PI * 0.80, R + 0.03, 0.08); g.userData.muneca = mu; partes.add(hueso(enCirc(Math.PI * 0.84, R + 0.025, 0.105), mu, 0.026, 0.024, piel, 18));
  };
  construir(1, op.pulgar || 'boton', 0);
  g.userData.construir = construir;
  return g;
}
// antebrazo con manga de sudadera: de la muñeca (que va con la palanca) al codo (fijo en el coche)
export function antebrazo() {
  const g = new THREE.Group(); let ult = null;
  const fija = (muneca, codo) => {
    if (ult) g.remove(ult);
    const piel = MAT.piel(), d = new THREE.Vector3().subVectors(codo, muneca), L = d.length(), u = d.clone().normalize();
    const p1 = muneca.clone().addScaledVector(u, 0.075), gg = new THREE.Group();
    gg.add(hueso(muneca, p1, 0.024, 0.029, piel, 18));
    gg.add(hueso(p1.clone().addScaledVector(u, -0.004), codo, 0.036, 0.05, MAT.sudadera(), 22));
    const puno = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.006, 10, 30), MAT.sudadera()); puno.position.copy(p1); puno.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), u); puno.castShadow = true; gg.add(puno);
    g.add(gg); ult = gg; };
  g.userData.fija = fija; return g;
}
