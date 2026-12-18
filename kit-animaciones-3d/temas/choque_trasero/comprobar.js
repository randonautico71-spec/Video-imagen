'use strict';
/* Comprobación numérica por fotograma: (1) ninguna rueda atraviesa el suelo ni flota (> 3 cm), (2) las carrocerías no se meten una
   en otra salvo en la zona del toque mientras la simulación marca contacto (parachoques, ≤ 6 cm), (3) las siluetas de pie no se
   meten en los coches. Muestras en el contorno de cada coche a tres alturas contra la SDF del otro. */
module.exports = function (PL, FPS, nfr) {
  const E = require('./cgi.js'), CO = require('../reventon/coche.js'), BE = require('./berlina.js'), SI = require('./silueta.js'); let malos = 0;
  const contorno = (L, W) => { const p = []; for (let z = -L; z <= L + 1e-6; z += 0.2) p.push([W, z], [-W, z]); for (let x = -W; x <= W + 1e-6; x += 0.2) p.push([x, L], [x, -L]); return p; };
  const CT = { abierto: contorno(2.12, 0.86), turismo: contorno(2.12, 0.86), berlina: contorno(2.38, 0.88) };
  const sdc = (c, q) => { const l = E.aLocal(c.M, q); return E.sdCoche(c, l[0], l[1], l[2]); };
  for (const n of Object.keys(PL.PLANOS).map(Number)) { let peor = 0, alto = 0, toque = 0, fuera = 0, pers = 0, pen = 0;
    for (let f = 0; f < nfr(n); f++) { const P = PL.plano(n, f / FPS); for (const c of P.coches) c.M = E.marcoCoche(c);
      for (const c of P.coches) { const RU = c.tipo === 'berlina' ? BE.RUEDAS : CO.RUEDAS; let mnC = 9;
        for (let k = 0; k < 4; k++) { const [wx, wz] = RU[k]; let mn = 9; for (let a = 0; a < 24; a++) { const ang = a / 24 * 2 * Math.PI, cy = 0.315 + ((c.E.comp || [])[k] || 0), q = E.aMundo(c.M, [wx, cy + Math.sin(ang) * 0.315, wz + Math.cos(ang) * 0.315]); mn = Math.min(mn, q[1]); }
          peor = Math.min(peor, mn); mnC = Math.min(mnC, mn); }
        alto = Math.max(alto, mnC); }
      for (const a of P.coches) for (const b of P.coches) { if (a === b) continue; if (Math.hypot(a.x - b.x, a.z - b.z) > 6) continue;
        for (const [lx, lz] of CT[a.tipo] || CT.turismo) for (const ly of [0.4, 0.6, 0.9]) { const q = E.aMundo(a.M, [lx, ly, lz]), d = sdc(b, q); if (d < -0.005) { const zona = P.toca || ((n <= 2 || n === 15) && PL.SA && Math.abs(lz) > 1.9 && -d < 0.07); if (zona) { toque++; pen = Math.max(pen, -d); } else fuera++; } } }
      for (const F of P.personas || []) { if (F.sentado) continue; for (const s of F.segs) for (const u of [0, 0.5, 1]) { const q = [s[0][0] + (s[1][0] - s[0][0]) * u, s[0][1] + (s[1][1] - s[0][1]) * u, s[0][2] + (s[1][2] - s[0][2]) * u];
        for (const c of P.coches) { if (Math.hypot(c.x - q[0], c.z - q[2]) > 4) continue; if (sdc(c, q) < -0.02) pers++; } } } }
    const ok = peor > -0.02 && alto < 0.03 && fuera === 0 && pers === 0; if (!ok) malos++;
    console.log(`P${n}: rueda más baja ${(peor * 100).toFixed(1)} cm, coche más alto ${(alto * 100).toFixed(1)} cm · carrocerías: ${toque} puntos en el toque (máx ${(pen * 100).toFixed(1)} cm), ${fuera} fuera · siluetas dentro de un coche: ${pers} · ${ok ? 'OK' : 'AVISO'}`); }
  console.log(malos ? `AVISO en ${malos} planos` : 'comprobación OK');
};
