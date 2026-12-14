'use strict';
/* Comprobación numérica por fotograma: ninguna rueda atraviesa el suelo y la carrocería no se mete en la bionda, salvo en la zona de
   contacto y deformación (esquina delantera derecha mientras la simulación marca contacto y después, ya aplastada). */
module.exports = function (PL, FPS, nfr) {
  const E = require('./cgi.js'), CO = require('../reventon/coche.js'), F = require('./fisica.js'); let malos = 0;
  for (const n of Object.keys(PL.PLANOS).map(Number)) { let peor = 0, fuera = 0, dentro = 0;
    for (let f = 0; f < nfr(n); f++) { const P = PL.plano(n, f / FPS);
      for (const c of P.coches) { if (c.tipo === 'camion') continue; const M = E.marcoCoche(c);
        for (let k = 0; k < 4; k++) { const [wx, wz] = CO.RUEDAS[k]; for (let a = 0; a < 16; a++) { const ang = a / 16 * 2 * Math.PI, cy = CO.DIM.R + ((c.E.comp || [])[k] || 0), q = E.aMundo(M, [wx, cy + Math.sin(ang) * CO.DIM.R, wz + Math.cos(ang) * CO.DIM.R]); peor = Math.min(peor, q[1]); } }
        if (!c.heroe) continue;
        for (const [lx, lz] of F.CONTORNO) for (const ly of [0.45, 0.6, 0.75]) { const q = E.aMundo(M, [lx * 0.97, ly, lz * 0.97]), sd = E.sdBiondaD(q[0], q[1], q[2], P); if (sd < -0.01) { const zona = P.toca > 0 || ((c.E.danoK || 0) > 0 && (c.E.dano || []).some(D => Math.hypot(D.l[0] - lx, D.l[1] - lz) < 0.35)); if (zona) dentro++; else fuera++; } } } }
    const ok = peor > -0.02 && fuera === 0; if (!ok) malos++;
    console.log(`P${n}: rueda más baja ${(peor * 100).toFixed(1)} cm · carrocería en la bionda: ${dentro} puntos en la zona de contacto, ${fuera} fuera · ${ok ? 'OK' : 'AVISO'}`); }
  console.log(malos ? `AVISO en ${malos} planos` : 'comprobación OK');
};
