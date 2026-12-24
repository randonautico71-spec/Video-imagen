'use strict';
/* Comprobación numérica por fotograma (noche_trampas): (1) ninguna rueda atraviesa el suelo ni flota (> 3 cm), (2) las carrocerías
   no se meten una en otra, (3) los coches no atraviesan los objetos (neumático, caja, rama, matas, árboles), (4) las siluetas de pie
   no se meten en los coches ni en los objetos. Muestras en el contorno de cada coche a tres alturas contra la SDF del otro. */
module.exports = function (PL, FPS, nfr) {
  const E = require('./cgi.js'), CO = require('../reventon/coche.js'), BE = require('../choque_trasero/berlina.js'); let malos = 0;
  const contorno = (L, W) => { const p = []; for (let z = -L; z <= L + 1e-6; z += 0.2) p.push([W, z], [-W, z]); for (let x = -W; x <= W + 1e-6; x += 0.2) p.push([x, L], [x, -L]); return p; };
  const CT = { abierto: contorno(2.12, 0.86), turismo: contorno(2.12, 0.86), berlina: contorno(2.38, 0.88) };
  const sdc = (c, q) => { const l = E.aLocal(c.M, q); return E.sdCoche(c, l[0], l[1], l[2]); };
  for (const n of Object.keys(PL.PLANOS).map(Number)) { let peor = 0, alto = 0, toque = 0, fuera = 0, pers = 0, pen = 0, objs = 0;
    for (let f = 0; f < nfr(n); f++) { const P = PL.plano(n, f / FPS); for (const c of P.coches) c.M = E.marcoCoche(c);
      for (const c of P.coches) { const RU = c.tipo === 'berlina' ? BE.RUEDAS : CO.RUEDAS; let mnC = 9;
        for (let k = 0; k < 4; k++) { const [wx, wz] = RU[k]; let mn = 9; for (let a = 0; a < 24; a++) { const ang = a / 24 * 2 * Math.PI, cy = 0.315 + ((c.E.comp || [])[k] || 0), q = E.aMundo(c.M, [wx, cy + Math.sin(ang) * 0.315, wz + Math.cos(ang) * 0.315]); mn = Math.min(mn, q[1]); }
          peor = Math.min(peor, mn); mnC = Math.min(mnC, mn); }
        alto = Math.max(alto, mnC); }
      for (const a of P.coches) for (const b of P.coches) { if (a === b) continue; if (Math.hypot(a.x - b.x, a.z - b.z) > 6) continue;
        for (const [lx, lz] of CT[a.tipo] || CT.turismo) for (const ly of [0.4, 0.6, 0.9]) { const q = E.aMundo(a.M, [lx, ly, lz]), d = sdc(b, q); if (d < -0.005) { fuera++; } } }
      for (const a of P.coches) for (const ob of P.objetos || []) { const B = ob.caja; if (a.x < B[0] - 3 || a.x > B[3] + 3 || a.z < B[2] - 3 || a.z > B[5] + 3) continue;
        for (const [lx, lz] of CT[a.tipo] || CT.turismo) for (const ly of [0.1, 0.4, 0.9]) { const q = E.aMundo(a.M, [lx, ly, lz]); if (ob.f(q[0], q[1], q[2]) < -0.01) objs++; } }
      for (const F of P.personas || []) for (const ob of P.objetos || []) { if (ob.tipo === 'linterna') continue; for (const sg of F.segs) { const q = sg[1]; const B = ob.caja; if (q[0] < B[0] || q[0] > B[3] || q[2] < B[2] || q[2] > B[5]) continue; if (ob.f(q[0], q[1], q[2]) < -0.03) pers++; } }
      for (const F of P.personas || []) { if (F.sentado) continue; for (const s of F.segs) for (const u of [0, 0.5, 1]) { const q = [s[0][0] + (s[1][0] - s[0][0]) * u, s[0][1] + (s[1][1] - s[0][1]) * u, s[0][2] + (s[1][2] - s[0][2]) * u];
        for (const c of P.coches) { if (Math.hypot(c.x - q[0], c.z - q[2]) > 4) continue; if (sdc(c, q) < -0.02) pers++; } } } }
    const ok = peor > -0.02 && alto < 0.03 && fuera === 0 && pers === 0 && objs === 0; if (!ok) malos++;
    console.log(`P${n}: rueda más baja ${(peor * 100).toFixed(1)} cm, coche más alto ${(alto * 100).toFixed(1)} cm · carrocerías cruzadas: ${fuera} · coche en objeto: ${objs} · siluetas dentro de coche u objeto: ${pers} · ${ok ? 'OK' : 'AVISO'}`); }
  console.log(malos ? `AVISO en ${malos} planos` : 'comprobación OK');
};
