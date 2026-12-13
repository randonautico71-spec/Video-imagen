'use strict';
/* Comprobación por fotograma (sin render): ningún ocupante atraviesa asiento ni techo y ninguna partícula del habitáculo cruza el
   parabrisas. Muestrea cada plano cada 0,2 s. Avisa (no corrige). */
const CB = require('./cabina.js'), E = require('./cgi.js');
module.exports = function (PL, FPS, nfr) {
  let avisos = 0;
  for (const n of Object.keys(PL.PLANOS).map(Number)) { const T = PL.PLANOS[n].total;
    for (let tau = 0; tau < T; tau += 0.2) { const P = PL.plano(n, tau), c = P.coches.find(o => o.tipo === 'abierto'); if (!c) continue;
      // ocupantes: cabeza bajo el techo interior y cadera sobre el cojín
      for (const G of c.S.geo) { const te = E.TECHO(G.cabeza[2]) - 0.045; if (G.cabeza[1] + 0.13 > te) { avisos++; console.log(`AVISO P${n} τ${tau.toFixed(1)}: ${G.o.nombre || '?'} toca el techo`); }
        if (G.H && G.H[1] < CB.PISO + 0.15) { avisos++; console.log(`AVISO P${n} τ${tau.toFixed(1)}: cadera por debajo del cojín`); } }
      // partículas: ninguna al otro lado del parabrisas (las de dentro, y por encima del capó)
      for (const p of P.particulas || []) { if (p.tipo !== 'humo') continue; const l = E.aLocal(c.M, p.p); if (Math.abs(l[0]) > 0.8 || l[1] < 1.0 || l[1] > 1.4 || l[2] < 0) continue;
        if (l[2] > CB.ZPB(l[1]) + 0.002 && l[2] < E.PARAB(l[1]) + 0.05) { avisos++; console.log(`AVISO P${n} τ${tau.toFixed(1)}: partícula cruza el parabrisas en`, l.map(v => v.toFixed(3)).join(',')); break; } } } }
  console.log(avisos ? `${avisos} avisos` : 'comprobación OK: ocupantes dentro y partículas sin cruzar el cristal');
};
