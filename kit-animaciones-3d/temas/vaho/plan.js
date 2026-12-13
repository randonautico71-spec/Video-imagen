'use strict';
/* PLAN DE «CRISTAL EMPAÑADO»: 12 planos, cada uno un clip independiente (0,5 s de margen antes en los de pulsación o cambio brusco y
   1,5 s después). τ = tiempo del clip; la acción nominal va de m0 a m0 + dur (a = τ − m0). plano(n, τ) -> P para cgi.trazar/post.
   Código de color: vapor del aliento / aire húmedo AZUL · aire caliente NARANJA · aire seco BLANCO/CIAN · cristal frío halo azul -> naranja.
   Coche protagonista ('abierto', rojo) aparcado en el carril de aparcamiento de la derecha (x 4,9) mirando a +z. Tiempos acelerados. */
const E = require('./cgi.js'), CB = require('./cabina.js'), A = require('./aire.js');
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x);
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a)), nrm = a => mul(a, 1 / (len(a) || 1));
const h1 = x => fract(Math.sin(x * 91.3 + 7.1) * 43758.5453), lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const ease = x => { x = cl(x); return x * x * (3 - 2 * x); };
const ROJO = [0.62, 0.03, 0.02], PINT = [[0.82, 0.84, 0.87], [0.05, 0.05, 0.06], [0.5, 0.52, 0.56], [0.08, 0.22, 0.55], [0.85, 0.55, 0.08], [0.1, 0.32, 0.2]];
const PLANOS = {
  1: { dur: 2.0, m0: 0.5, ini: 0.0, nombre: 'coche_bajo_la_lluvia', claves: { faros: 0.3, limpia: [0.45, 1.45] } },
  2: { dur: 2.9, m0: 0.0, ini: 2.0, nombre: 'cristal_blanco', claves: { cristal_blanco: 2.3 } },
  3: { dur: 3.9, m0: 0.0, ini: 4.9, nombre: 'corte_cuatro_alientos', claves: { rotulo_60ml: 0.8 } },
  4: { dur: 3.9, m0: 0.0, ini: 8.8, nombre: 'cristal_frio_gotitas', claves: { macro: [1.1, 2.9] } },
  5: { dur: 6.0, m0: 0.0, ini: 12.7, nombre: 'calefaccion_sola', claves: { zoom_ac: 4.6 } },
  6: { dur: 3.7, m0: 0.5, ini: 18.7, nombre: 'pulsa_ac', claves: { pulsa: 1.0, corte: 1.25 } },
  7: { dur: 5.8, m0: 0.0, ini: 22.4, nombre: 'circuito_ac_corte', claves: { cristal_limpio: 4.5 } },
  8: { dur: 3.2, m0: 0.5, ini: 28.2, nombre: 'recirculacion_on', claves: { pulsa: 0.6 } },
  9: { dur: 3.2, m0: 0.5, ini: 31.4, nombre: 'recirculacion_off', claves: { pulsa: 0.5 } },
  10: { dur: 3.4, m0: 0.5, ini: 34.6, nombre: 'parabrisas_limpio_arranca', claves: { limpia: [0.2, 1.2, 2.2], arranca: 1.6 } },
  11: { dur: 3.3, m0: 0.0, ini: 38.0, nombre: 'avenida_mojada', claves: {} },
  12: { dur: 4.7, m0: 0.0, ini: 41.3, nombre: 'grua_se_aleja', claves: {} },
};
for (const k in PLANOS) PLANOS[k].total = PLANOS[k].m0 + PLANOS[k].dur + 1.5;
const OCUPS = Object.values(CB.OCUP), Z0 = 11;   // el coche aparcado queda entre dos farolas

// ------------------------------------------------------------------ limpiaparabrisas: ángulo y zona barrida (desde que empezó la pasada)
const PIV = [[-0.6, 0.56], [0.05, 0.5]], XL = [1, 0, 0], SUBE = nrm([0, 1, -2.15]);
const angLimpia = a => a * 1.45 + 0.05;
// pasadas: lista de [inicio, fin] (s de la acción). Devuelve el ángulo (0..1) ahora y la función de barrido (1 = gotas recién quitadas)
function limpia(a, pasadas) {
  let ang = 0, ult = null; for (const [p0, p1] of pasadas) { if (a < p0) continue; const u = (a - p0) / (p1 - p0); if (u <= 1) ang = Math.sin(Math.PI * u); ult = { p0, p1, u: Math.min(u, 1) }; }
  const barrido = l => { if (!ult) return 0; let k = 0; const amax = ult.u < 0.5 ? Math.sin(Math.PI * ult.u) : 1, amin = ult.u < 0.5 ? 0 : Math.sin(Math.PI * ult.u);
    for (const [px, L] of PIV) { const v = sub(l, [px, 0.985, E.PARAB(0.985) + 0.03]), x = dot(v, XL), y = dot(v, SUBE), r = Math.hypot(x, y); if (r > L + 0.03 || r < 0.04) continue;
      const th = Math.atan2(y, x), aa = (th - 0.05) / 1.45; if (aa < -0.02 || aa > amax + 0.02) continue; k = Math.max(k, 1); }
    const desde = Math.max(0, a - ult.p1); return k * cl(1 - desde / 2.5); };   // las gotas vuelven en ~2,5 s
  return { ang, barrido };
}

// ------------------------------------------------------------------ coches
function heroe(x, z, yaw, op = {}) {
  const t = op.t || 0, S = Object.assign({ ocupantes: OCUPS, t, boton: {}, pulsa: {}, luzSalp: 1, encendido: 1, helice: t * 9 * (op.vent == null ? 1 : op.vent), escarcha: 0, calor: 0 }, op.S || {});
  S.geo = S.ocupantes.map(o => Object.assign(CB.geomOcupante(o, t), { o }));
  const c = { tipo: 'abierto', x, z, yaw, roll: 0, pitch: 0, alt: 0, color: ROJO, S,
    E: Object.assign({ giro: [0, 0, 0, 0].map(() => op.giro || 0), w: [0, 0, 0, 0], dir: op.dir || 0, comp: [0, 0, 0, 0], freno: 0, cruce: op.cruce == null ? 1 : op.cruce, intermit: {} }, op.E || {}) };
  c.M = E.marcoCoche(c); const ctr = E.aMundo(c.M, [0, 0.7, 0]); c.bs = [ctr[0], ctr[1], ctr[2], 2.7];
  return c; }
function aparcados(sin = []) {   // coches aparcados en la calle (lejos del protagonista)
  const L = [{ x: 4.9, z: -6.2, c: 2 }, { x: 4.9, z: 12.5, c: 5 }, { x: -4.9, z: 3.5, c: 0, yaw: Math.PI }, { x: -4.9, z: 17, c: 3, yaw: Math.PI }, { x: 4.9, z: 19, c: 1 }];
  return L.filter((_, i) => !sin.includes(i)).map(c => { const o = { tipo: 'turismo', x: c.x, z: c.z + Z0, yaw: c.yaw || 0, roll: 0, pitch: 0, alt: 0, color: PINT[c.c], E: { giro: [0, 0, 0, 0], w: [0, 0, 0, 0], dir: 0, comp: [0, 0, 0, 0], intermit: {} } };
    o.M = E.marcoCoche(o); const ctr = E.aMundo(o.M, [0, 0.7, 0]); o.bs = [ctr[0], ctr[1], ctr[2], 2.7]; return o; }); }
const W = (c, l) => E.aMundo(c.M, l);
function camL(c, pos, mira, fov) { return { pos: W(c, pos), mira: W(c, mira), fov }; }          // cámara en coordenadas del coche
const aW = (c, L) => L.map(p => Object.assign({}, p, { p: W(c, p.p) }));

// ------------------------------------------------------------------ aire (partículas, coordenadas del coche)
function alientos(c, t, op = {}) { let L = []; for (const G of c.S.geo) L = L.concat(A.aliento(G, t, Object.assign({ limite: A.dentroCristal, porSoplo: 3 }, op))); return L; }
function desemp(t, col, op = {}) { let L = []; const xs = [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5]; xs.forEach((x, i) => { L = L.concat(A.corriente(A.caminoDesemp(x), t, Object.assign({ n: 26, vel: 0.9, r: 0.02, disp: 0.03, a: 0.3, col, sem: i * 11, limite: A.dentroCristal }, op))); }); return L; }
function centrales(t, col, op = {}) { let L = []; for (let s = 0; s < 2; s++) L = L.concat(A.corriente(A.caminoCentral(s), t, Object.assign({ n: 20, vel: 0.8, r: 0.02, disp: 0.05, a: 0.25, col, sem: 50 + s }, op))); return L; }
function flotando(t, a, sem = 0) {   // vapor azul que queda flotando en el habitáculo (deriva lenta)
  const L = []; for (let i = 0; i < 70; i++) { const r1 = h1(i * 1.3 + sem), r2 = h1(i * 2.7 + sem), r3 = h1(i * 4.1 + sem);
    const p = [mix(-0.6, 0.6, r1) + 0.05 * Math.sin(t * 0.7 + i), mix(0.95, 1.3, r2) + 0.04 * Math.sin(t * 0.5 + i * 2), mix(-1.4, 0.75, r3) + 0.06 * Math.sin(t * 0.4 + i * 3)];
    L.push({ p: A.dentroCristal(p), r: 0.03 + 0.02 * h1(i * 7.7), a: a * (0.12 + 0.1 * h1(i * 9.1)), col: A.COL.vapor, tipo: 'humo', sem: i * 0.7 }); }
  return L; }
const VAPOR = A.COL.vapor, CALIENTE = A.COL.caliente, SECO = A.COL.seco, FUERA = A.COL.fuera;
const secoCaliente = mix3 => [mix(SECO[0], CALIENTE[0], mix3), mix(SECO[1], CALIENTE[1], mix3), mix(SECO[2], CALIENTE[2], mix3)];
const RELLENO = { d: nrm([-0.7, 0.55, -0.25]), c: [0.42, 0.43, 0.47] };
// salpicaduras de lluvia sobre el techo y el capó (coordenadas del coche)
function salpicaduras(t, n = 40) { const L = [];
  for (let i = 0; i < n; i++) { const per = 0.35 + 0.3 * h1(i * 3.3), ph = fract(t / per + h1(i * 1.7)), k = Math.floor(t / per + h1(i * 1.7)), sem = i * 13 + k * 7;
    const enTecho = h1(sem) < 0.5, x = mix(-0.7, 0.7, h1(sem + 1)), z = enTecho ? mix(-1.3, 0.1, h1(sem + 2)) : mix(1.3, 2.0, h1(sem + 2)), y = enTecho ? E.TECHO(z) + 0.01 : 0.96 - (z - 1.3) * 0.12;
    if (ph > 0.25) continue; const e = ph / 0.25;
    for (let m = 0; m < 5; m++) { const an = m * 1.257 + sem, r = 0.01 + 0.06 * e; L.push({ p: [x + Math.cos(an) * r, y + 0.035 * Math.sin(Math.PI * e), z + Math.sin(an) * r], r: 0.004, a: 0.7 * (1 - e), col: [0.85, 0.9, 1.0], tipo: 'gota', sem: m }); } }
  return L; }

// ------------------------------------------------------------------ planos
function plano(n, tau) {
  const pl = PLANOS[n], a = tau - pl.m0, t = (pl.ini + a) ; let P;
  const base = { t, lluvia: 1, trazosLluvia: true, lluviaD0: 0.6 };
  if (n === 1) {   // exterior: coche aparcado bajo la lluvia al amanecer; se encienden faros y salpicadero; una pasada; la cámara avanza al parabrisas
    const on = sm(0.25, 0.4, a), L = limpia(a, [[0.45, 1.45]]), c = heroe(4.9, Z0, 0, { t, cruce: on, S: { luzSalp: on, encendido: on > 0.5 ? 1 : 0 }, E: { limpia: L.ang, barrido: L.barrido } });
    const k = ease((tau) / pl.total), pos = add(lerp3([1.6, 1.5, 7.6], [3.4, 1.45, 4.1], k), [0, 0, Z0]), mira = add(lerp3([4.75, 0.8, -0.1], [4.85, 1.1, 0.9], k), [0, 0, Z0]);
    P = Object.assign(base, { pos, mira, fov: mix(54, 44, k), coches: [c, ...aparcados()], V: { hum: mix(0.85, 1.0, cl(a / 2)), frente: mix(0.0, 0.28, cl(a / 2.2)) },
      particulas: aW(c, salpicaduras(t)) }); }
  else if (n === 2) {   // interior desde detrás de la banqueta: el vaho sube desde la base y lo blanquea todo (blanco total a 2,3 s)
    const c = heroe(4.9, Z0, 0, { t, E: {} }), k = ease(tau / pl.total);
    P = Object.assign(base, camL(c, [mix(0.04, 0.0, k), mix(1.27, 1.26, k), mix(-1.64, -1.56, k)], [0.0, 1.02, 1.0], 74), { trazosLluvia: false, coches: [c, ...aparcados()],
      V: { hum: 1.05, frente: mix(0.28, 1.12, ease(a / 2.3)) }, gotitas: 0.006, lenteGotas: 0.3, particulas: aW(c, alientos(c, t, { a: 0.18 })) }); }
  else if (n === 3) {   // corte lateral (maqueta): cuatro ocupantes que respiran vapor azul hacia el parabrisas; hueco arriba para «≈ 60 ml/h»
    const c = heroe(4.9, Z0, 0, { t, E: { corteLado: -0.72 } }), k = ease(tau / pl.total);
    P = Object.assign(base, camL(c, [mix(-10.4, -9.9, k), mix(2.4, 2.3, k), mix(-0.4, 0.1, k)], [0, 1.85, mix(-0.05, 0.1, k)], 50), { trazosLluvia: false, lluvia: 0.8, relleno: RELLENO,
      coches: [c, ...aparcados([0])], V: { hum: 1.1, frente: 1.1 }, particulas: aW(c, alientos(c, t, { a: 1.0, porSoplo: 8, escala: 3.0, col: [0.35, 0.72, 1.7] })) }); }
  else if (n === 4) {   // parabrisas entero desde dentro; la cámara se acerca; el cristal brilla azul (frío); macro de gotitas y se abre otra vez
    const c = heroe(4.9, Z0, 0, { t }), mac = sm(1.0, 1.5, a) * (1 - sm(2.6, 3.1, a)), k = ease(tau / pl.total);
    const ancho = [mix(0.0, 0.02, k), mix(1.12, 1.14, k), mix(-0.55, -0.15, k)], macro = [0.12, 1.16, CB.ZPB(1.16) - 0.12];
    const pos = lerp3(ancho, macro, mac), mira = lerp3([0, 1.13, 1.0], [0.16, 1.17, CB.ZPB(1.17)], mac);
    P = Object.assign(base, { pos: W(c, pos), mira: W(c, mira), fov: mix(66, 40, mac), trazosLluvia: false, coches: [c, ...aparcados()],
      V: { hum: 1.1, frente: 1.1, halo: 1 }, gotitas: mix(0.009, 0.006, mac), particulas: aW(c, alientos(c, t, { a: 0.34, porSoplo: 4, vel: 0.55 }).concat(flotando(t, 0.8))) }); }
  else if (n === 5) {   // salpicadero y parabrisas: las rejillas soplan naranja; azul -> naranja despacio; el vaho baja solo unos cm; zoom lento al A/C apagado
    const c = heroe(4.9, Z0, 0, { t, S: { calor: 0.8 } }), z = sm(3.9, 6.0, a), k = ease(cl(a / 3.9));
    const gen = [mix(0.15, 0.05, k), mix(1.2, 1.15, k), mix(-0.75, -0.45, k)], acp = CB.MANDO.c, cerca = add(acp, add(mul(CB.MANDO.n, 0.3), [0.05, 0.07, 0]));
    const pos = lerp3(gen, cerca, ease(z)), mira = lerp3([0, 0.98, 0.85], acp, ease(z));
    P = Object.assign(base, { pos: W(c, pos), mira: W(c, mira), fov: mix(66, 42, ease(z)), trazosLluvia: false, coches: [c, ...aparcados()],
      V: { hum: 1.1, frente: 1.1, calor: mix(0.0, 0.1, cl(a / 5)), tibio: mix(0.0, 1.0, cl(a / 5)), halo: 1 }, gotitas: 0.009,
      particulas: aW(c, desemp(t, CALIENTE, { a: 0.32 }).concat(centrales(t, CALIENTE), flotando(t, 0.9))) }); }
  else if (n === 6) {   // el dedo pulsa A/C (testigo encendido, 1,0 s); corte a plano general interior: el flujo cambia de color
    const on = a >= 1.0 ? 1 : 0, corte = a >= 1.25, sep = a < 1.0 ? mix(0.09, 0.0, ease((a + 0.5) / 1.5)) : mix(0, 0.06, ease((a - 1.0) / 0.4));
    const c = heroe(4.9, Z0, 0, { t, S: { calor: 0.8, boton: { ac: on }, pulsa: { ac: a > 0.9 && a < 1.15 ? 1 : 0 }, dedo: corte ? null : { boton: 'ac', desde: [0.32, 0.78, 0.05], a: 1, sep } } });
    if (!corte) { const acp = CB.MANDO.c, k = ease(tau / 1.75);
      P = Object.assign(base, { pos: W(c, add(acp, add(mul(CB.MANDO.n, mix(0.3, 0.26, k)), [mix(-0.06, -0.03, k), 0.06, 0]))), mira: W(c, acp), fov: 42, trazosLluvia: false, coches: [c],
        V: { hum: 1.1, frente: 1.1, calor: 0.1, tibio: 1, halo: 0.6 }, particulas: aW(c, flotando(t, 0.6)) }); }
    else { const k = ease((a - 1.25) / (pl.total - pl.m0 - 1.25)), mz = sm(1.25, 3.2, a);
      P = Object.assign(base, camL(c, [mix(0.1, 0.06, k), mix(1.2, 1.18, k), mix(-0.95, -0.65, k)], [0, 1.0, 0.8], 68), { trazosLluvia: false, coches: [c, ...aparcados()],
        V: { hum: mix(1.1, 0.95, mz), frente: 1.1, calor: mix(0.1, 0.22, mz), tibio: 1, seco: mix(0, 0.35, mz), halo: 0.6 }, gotitas: 0.009,
        particulas: aW(c, desemp(t, secoCaliente(0.25), { a: 0.36 }).concat(centrales(t, secoCaliente(0.25)), flotando(t, 0.8 * (1 - mz * 0.5)))) }); } }
  else if (n === 7) {   // salpicadero en corte (maqueta): toma -> evaporador (escarcha) -> desagüe al asfalto -> aire seco -> calefactor -> parabrisas
    const lim = sm(0.8, 4.5, a), c = heroe(4.9, Z0, 0, { t, S: { calor: 1, escarcha: sm(0, 1.5, a), boton: { ac: 1 }, corteClima: 0.0 }, E: { corteFrente: 0.0, corteLado: -0.72 } }), k = ease(tau / pl.total);
    const col = (u) => { const s = u * A.largo(A.CIRCUITO); return s < A.S_EVAP ? VAPOR : s < A.S_CALEF ? SECO : secoCaliente(0.75); };
    const circ = A.corriente(A.CIRCUITO, t, { n: 140, vel: 0.55, r: 0.022, disp: 0.014, a: 0.75, col, limite: A.dentroCristal });
    const gotas = A.goteo([0.02, 0.07, 0.98], t, { per: 0.38, aparece: sm(0.4, 1.2, a) });
    P = Object.assign(base, camL(c, [mix(-1.85, -1.65, k), mix(1.8, 1.7, k), mix(2.45, 2.25, k)], [0.05, 0.62, 0.85], 52), { trazosLluvia: false, lluvia: 0.8, relleno: RELLENO, coches: [c, ...aparcados([0, 1])],
      V: { hum: mix(1.0, 0.7, lim), frente: mix(1.1, -0.15, lim), calor: mix(0.2, 1.1, lim), tibio: 1, seco: mix(0.3, 1, lim), halo: 0.35 },
      particulas: aW(c, circ.concat(gotas, desemp(t, secoCaliente(0.75), { a: 0.3, n: 16 }), flotando(t, 0.6 * (1 - lim)))) }); }
  else if (n === 8 || n === 9) {   // recirculación: 8 = se enciende (aire húmedo azul en bucle; se empaña por los bordes) · 9 = se apaga (entra aire de fuera, el azul sale)
    const tp = pl.claves.pulsa, on8 = a >= tp ? 1 : 0, rec = n === 8 ? on8 : 1 - on8, sep = a < tp ? mix(0.08, 0, ease((a + 0.5) / (tp + 0.5))) : mix(0, 0.07, ease((a - tp) / 0.35)), dedo = a < tp + 0.4 ? { boton: 'recirc', desde: [0.32, 0.78, 0.05], a: 1, sep } : null;
    const c = heroe(4.9, Z0, 0, { t, S: { calor: 1, boton: { ac: 1, recirc: rec }, pulsa: { recirc: Math.abs(a - tp) < 0.12 ? 1 : 0 }, dedo }, E: { corteLado: -0.72 } });
    const k = ease(tau / pl.total), dk = sm(tp - 0.2, tp + 1.0, a);
    const cerca = [-0.62, 1.0, 0.05], lejos = [mix(-10.3, -9.9, k), 2.35, mix(-0.2, 0.1, k)], pos = lerp3(cerca, lejos, ease(dk)), mira = lerp3(CB.MANDO.c, [0, 1.82, 0.05], ease(dk));
    let parts = [], V;
    if (n === 8) { const r = sm(tp, tp + 2.2, a); V = { hum: mix(0.85, 1.15, r), frente: 1.1, calor: mix(1.1, 0.75, r), tibio: 1, seco: mix(0.9, 0.1, r), halo: 0.3 };
      [-0.45, -0.15, 0.15, 0.45].forEach((x, i) => { parts = parts.concat(A.corriente(A.caminoRecirc(x), t, { n: 45, vel: 0.9, r: 0.022, disp: 0.035, a: 0.4 * r, col: VAPOR, sem: i * 7, limite: A.dentroCristal })); });
      parts = parts.concat(desemp(t, secoCaliente(0.75), { a: 0.3 * (1 - r) }), alientos(c, t, { a: 0.3 })); }
    else { const r = sm(tp, tp + 2.4, a); V = { hum: mix(1.15, 0.75, r), frente: mix(1.1, 0.4, r), calor: mix(0.75, 1.1, r), tibio: 1, seco: mix(0.1, 0.9, r), halo: 0.3 };
      parts = parts.concat(A.corriente(A.ENTRA, t, { n: 90, vel: 0.9, r: 0.02, disp: 0.03, a: 0.42 * r, col: FUERA, limite: A.dentroCristal }));
      [-0.4, 0.4].forEach((x, i) => { parts = parts.concat(A.corriente(A.caminoSale(x), t, { n: 40, vel: 0.8, r: 0.025, disp: 0.04, a: 0.4 * r, col: VAPOR, sem: 30 + i })); });
      [-0.45, -0.15, 0.15, 0.45].forEach((x, i) => { parts = parts.concat(A.corriente(A.caminoRecirc(x), t, { n: 30, vel: 0.9, r: 0.022, disp: 0.035, a: 0.4 * (1 - r), col: VAPOR, sem: i * 7, limite: A.dentroCristal })); }); }
    P = Object.assign(base, { pos: W(c, pos), mira: W(c, mira), fov: mix(44, 50, dk), trazosLluvia: false, lluvia: 0.8, relleno: RELLENO, coches: [c, ...aparcados([0])], V, particulas: aW(c, parts) }); }
  else if (n === 10) {   // como P2: parabrisas limpio, calle con lluvia y faros nítidos, escobillas; el coche arranca
    const av = Math.max(0, a - 1.6), s = 0.6 * av * av, L = limpia(a, [[0.2, 1.2], [1.2, 2.2], [2.2, 3.2], [3.2, 4.2]]);
    const c = heroe(4.9 - 0.09 * s * s / (1 + s), Z0 + s, -0.05 * sm(1.6, 3.5, a), { t, giro: s / 0.31, S: { boton: { ac: 1 } }, E: { limpia: L.ang, barrido: L.barrido } }), k = ease(tau / pl.total);
    P = Object.assign(base, camL(c, [mix(0.0, 0.04, k), mix(1.26, 1.27, k), mix(-1.56, -1.64, k)], [0.0, 1.02, 1.0], 74), { trazosLluvia: false, coches: [c, ...aparcados([1])],
      V: { hum: 0.7, frente: -0.2, calor: 1.1, tibio: 1, seco: 1 } }); }
  else if (n === 11) {   // exterior: el coche circula por la avenida mojada, cámara al lado; los cuatro se ven por el cristal limpio
    const v = 7.5, z = 30 + v * tau, c = heroe(1.9, z, 0, { t, giro: z / 0.31, S: { boton: { ac: 1 } }, E: { limpia: 0 } });
    P = Object.assign(base, { pos: [mix(-4.6, -4.2, ease(tau / pl.total)), 1.5, z + mix(6.2, 5.0, ease(tau / pl.total))], mira: [1.9, 0.85, z + 0.3], fov: 50,
      coches: [c, ...aparcados([2, 3]).map(o => (o.z += 30 - Z0, o.M = E.marcoCoche(o), o.bs = (() => { const q = E.aMundo(o.M, [0, 0.7, 0]); return [q[0], q[1], q[2], 2.7]; })(), o))],
      V: { hum: 0.7, frente: -0.2, calor: 1.1, tibio: 1, seco: 1 }, particulas: aW(c, salpicaduras(t, 30)) }); }
  else {   // P12: la cámara sube y se aleja; el coche sigue avenida adelante
    const v = 7.5, z = 30 + v * (3.3 + tau), c = heroe(1.9, z, 0, { t, giro: z / 0.31, S: { boton: { ac: 1 } }, E: { limpia: 0 } }), k = ease(tau / pl.total);
    P = Object.assign(base, { pos: [mix(-2.0, -1.0, k), mix(1.4, 9.5, k), z - mix(1.5, 9 + v * 0.4, k)], mira: [1.9, 0.9, z + mix(0.5, 6, k)], fov: mix(52, 60, k),
      coches: [c, ...aparcados().map(o => (o.z += 60 - Z0, o.M = E.marcoCoche(o), o.bs = (() => { const q = E.aMundo(o.M, [0, 0.7, 0]); return [q[0], q[1], q[2], 2.7]; })(), o))],
      V: { hum: 0.7, frente: -0.2, calor: 1.1, tibio: 1, seco: 1 }, particulas: aW(c, salpicaduras(t, 30)) }); }
  if (P.apertura == null) P.apertura = { 1: 0.8, 3: 1.0, 7: 0.7, 8: 1.0, 9: 1.0, 11: 0.8, 12: 0.5 }[n] || 0;
  if (n === 3 || n === 8 || n === 9) P.foco = len(sub(W(P.coches[0], [0, 0.8, 0]), P.pos));
  if (P.pos && P.coches[0].tipo === 'abierto') { const c = P.coches[0], l = E.aLocal(c.M, P.pos); if (l[2] > 0.0 && l[1] < 1.0 && Math.abs(l[0]) < 0.5) P.lucesExtra = [{ p: W(c, add(l, [-0.05, 0.12, -0.1])), c: [1.0, 0.92, 0.82], i: 0.22, r: 0.03 }]; }
  P.n = n; P.tau = tau; return P;
}
module.exports = { PLANOS, plano, limpia };
