/* VE.bicho: personaje "alubia" de alta calidad (docs/PERSONAJES_CURIOSIDAD.md).
   VE.bicho.dibujar(ctx, x, y, s, o): x,y = pies en pantalla, s = escala (alto total ~2,1 s).
   o: {cuerpo, pelo, acc:'camara'|'corbata', pant, sombrero:'gorra', gafas, exp (EXP), camina, ph, lean, tilt, brazoI/brazoD:[dx,dy] en s, objeto:{mano: 0|1, f(p, ctx, s)} (objeto en la mano: p = mano en pantalla, ctx = lienzo del personaje, s = escala)}
   Expresiones: aburrido, sorpresa, pícaro, carcajada, preocupado, sospecha.
   ANIMACION (todo desde el tiempo, sin estado): pasar o.t (segundos) y el personaje respira, parpadea y reparte el peso.
     camina: 1 (ph se calcula de t con o.paso ciclos/s, 1,6 por defecto; pie de apoyo pegado al suelo, talon-punta, cadera que sube
             y baja dos veces por ciclo, torso inclinado, cabeza con retardo, brazos con codo que sigue). Avance real: VE.bicho.AVANCE
             metros por ciclo (personaje de 1,4 m) -> velocidad = AVANCE * paso: moverlo a esa velocidad para que los pies no patinen.
     habla: 0..1 (amplitud de la voz, p. ej. ctx.voz(tg)) abre la boca; gesto: 'saluda'|'senala'|'encoge'|'piensa'|'manos_cabeza'|'brazos_arriba'|'rie'
     (con o.tg = segundos desde que empieza el gesto: entra con anticipacion y rebote); giro: -1..1 (cabeza de tres cuartos); semilla (desfasa parpadeo y respiracion). */
(function (VE) {
let c;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), rgb = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return rgb(A.map((v, i) => v + (B[i] - v) * t)); };
const lit = (a, t) => mix(a, '#ffffff', t), dk = (a, t) => mix(a, '#0a0614', t);
const PIEL = '#f5e6d6', PIEL_S = '#d9b9a0';

const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (u) => u * u * (3 - 2 * u);
const rebote = (u) => { u = cl(u); return 1 - Math.cos(u * Math.PI * 2.5) * Math.exp(-u * 5); };          // entra con un poco de rebote (sobrepasa y vuelve)
const lerp2 = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
function ik(p0, t, l1, l2, sg) { const dx = t[0] - p0[0], dy = t[1] - p0[1]; let d = Math.hypot(dx, dy); const mx = l1 + l2 - 0.5; if (d > mx) { d = mx; } const u = [dx / Math.hypot(dx, dy), dy / Math.hypot(dx, dy)];
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); const j = [p0[0] + u[0] * a - u[1] * h * sg, p0[1] + u[1] * a + u[0] * h * sg]; const end = [p0[0] + u[0] * d, p0[1] + u[1] * d]; return [j, end]; }
function seg(pts, col, w, outline) { c.lineCap = c.lineJoin = 'round'; for (const [cc, ww] of [[outline, w + outline_w], [col, w]]) { c.strokeStyle = cc; c.lineWidth = ww; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); } }
let outline_w = 4;
function elip(x, y, rx, ry, f, st, lw) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); if (f) { c.fillStyle = f; c.fill(); } if (st) { c.lineWidth = lw; c.strokeStyle = st; c.stroke(); } }

/* EXPRESIONES: lid 0..1 (parpado cae), bA angulo ceja (+ = interior arriba, preocupado), bH altura, mira [dx,dy], boca */
const EXP = {
  aburrido:   { lid: .45, bA: -.05, bH: 0, mira: [.0, .0], boca: 'plana' },
  sorpresa:   { lid: -.1, bA: .25, bH: .5, mira: [0, 0], boca: 'o' },
  pícaro:     { lid: .3, bA: -.2, bH: .1, mira: [.5, -.1], boca: 'ladeada', bI: .25 },
  carcajada:  { lid: .55, bA: .1, bH: .25, mira: [0, 0], boca: 'risa', cierra: true },
  preocupado: { lid: .2, bA: .4, bH: .2, mira: [-.4, .1], boca: 'triste' },
  sospecha:   { lid: .5, bA: -.15, bH: 0, mira: [.6, 0], boca: 'plana', bI: .5 }
};
function cara(R, e, oc, an) { // dibujada con origen en el centro de la cabeza, R = radio horizontal; an: {parpado 0..1, habla 0..1, giro -1..1}
  an = an || {}; const gx = (an.giro || 0) * R * .28;
  if (an.parpado > 0 && !e.cierra) e = Object.assign({}, e, { lid: Math.max(e.lid, e.lid + (1.02 - e.lid) * an.parpado) });
  c.save(); c.translate(gx, 0);
  const ex = R * .42, ey = R * .02, sw = R * .19, sh = R * .23, lw = Math.max(2, R * .045);
  for (const s of [-1, 1]) {
    const x = s * ex; c.save(); c.beginPath(); c.ellipse(x, ey, sw, sh, 0, 0, 7); c.clip();
    c.fillStyle = '#fff'; c.fillRect(x - sw, ey - sh, sw * 2, sh * 2);
    const px = x + e.mira[0] * sw * .45, py = ey + e.mira[1] * sh * .45; elip(px, py, sw * .5, sw * .5, '#1a1020'); elip(px - sw * .15, py - sw * .17, sw * .15, sw * .15, '#fff');
    if (e.cierra) { c.restore(); c.save(); c.strokeStyle = oc; c.lineWidth = lw * 1.2; c.beginPath(); c.arc(x, ey + sh * .15, sw * .9, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); c.restore(); continue; }
    const lid = Math.min(1.02, e.lid); c.fillStyle = mix(PIEL, PIEL_S, .35); c.fillRect(x - sw - 2, ey - sh - 2, sw * 2 + 4, (sh * 2) * Math.max(0, lid) + 2);
    c.restore(); elip(x, ey, sw, sh, null, oc, lw);
    if (lid > 0) { c.strokeStyle = oc; c.lineWidth = lw * 1.2; c.beginPath(); c.moveTo(x - sw, ey - sh + sh * 2 * lid); c.lineTo(x + sw, ey - sh + sh * 2 * lid); c.stroke(); }
    // ceja
    const raise = (s === 1 && e.bI ? e.bI : 0), ang = e.bA * s * -1 + 0, by = ey - sh - R * .17 - e.bH * R * .22 - raise * R * .22;
    c.strokeStyle = oc; c.lineWidth = lw * 1.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - s * sw * 1.05, by - e.bA * sw); c.lineTo(x + s * sw * 1.05, by + e.bA * sw); c.stroke();
  }
  // mejillas
  if (['risa', 'ladeada', 'sonrisa'].includes(e.boca)) for (const s of [-1, 1]) elip(s * R * .66, R * .42, R * .14, R * .08, 'rgba(255,120,120,.28)');
  const my = R * .55, mw = R * .26; c.strokeStyle = oc; c.lineWidth = lw * 1.2; c.lineCap = 'round';
  const hab = an.habla || 0;
  if (hab > 0.04 && e.boca !== 'risa' && e.boca !== 'o') {    // hablando: boca abierta segun la voz (con forma de la expresion)
    const ho = R * (.05 + .2 * hab), ww = mw * (.75 + .2 * (1 - hab)), cu = e.boca === 'triste' ? -R * .05 : (e.boca === 'ladeada' ? R * .04 : 0);
    c.save(); c.beginPath(); c.moveTo(-ww, my - cu); c.quadraticCurveTo(0, my - R * .04 - cu * .5, ww, my - cu); c.quadraticCurveTo(0, my + ho * 2, -ww, my - cu); c.closePath();
    c.fillStyle = '#4a1520'; c.fill(); c.lineWidth = lw * 1.1; c.stroke(); c.clip(); c.fillStyle = '#fff'; c.fillRect(-ww, my - R * .06, ww * 2, R * .07); elip(0, my + ho * 1.4, ww * .6, ho * .6, '#d85a6a'); c.restore();
  } else {
  if (e.boca === 'plana') { c.beginPath(); c.moveTo(-mw * .5, my); c.lineTo(mw * .5, my + R * .01); c.stroke(); }
  if (e.boca === 'o') { const k = 1 + hab * .5; elip(0, my + R * .04, R * .1 * k, R * .15 * k, '#4a1520', oc, lw); elip(0, my + R * .1, R * .06, R * .06, '#c0505a'); }
  if (e.boca === 'ladeada') { c.beginPath(); c.moveTo(-mw * .5, my + R * .05); c.quadraticCurveTo(mw * .2, my + R * .1, mw * .8, my - R * .1); c.stroke(); }
  if (e.boca === 'triste') { c.beginPath(); c.arc(0, my + R * .2, mw * .55, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
  if (e.boca === 'risa') { const k = 1 + hab * .35; c.beginPath(); c.moveTo(-mw, my - R * .05); c.quadraticCurveTo(0, my + R * .5 * k, mw, my - R * .05); c.closePath(); c.fillStyle = '#4a1520'; c.fill(); c.stroke(); c.save(); c.clip(); c.fillStyle = '#fff'; c.fillRect(-mw, my - R * .06, mw * 2, R * .1); elip(0, my + R * .3 * k, R * .2, R * .12, '#d85a6a'); c.restore(); }
  }
  c.restore();
}

/* personaje: x,y pies; s escala; o: {cuerpo,pelo,acc,pant,ph,exp,brazoI,brazoD,tilt,bob,luz,t,camina,paso,habla,gesto,tg,giro,semilla} */
function anima(o, s) {     // todo lo que se mueve, calculado desde el tiempo
  const t = o.t || 0, sem = o.semilla != null ? o.semilla : ((o.cuerpo || '').charCodeAt(2) || 7) * .37, dir = o.dir || 1, A = { dir };
  const vivo = o.t != null;
  A.resp = vivo ? Math.sin(t * 2.1 + sem) : 0;                                                     // respiracion
  const pb = (t + sem * 1.7) % 3.4; A.parpado = vivo && !o.camina ? (pb < .07 ? pb / .07 : pb < .16 ? 1 - (pb - .07) / .09 : 0) : 0;   // parpadeo cada ~3,4 s
  if (vivo && o.camina) { const pb2 = (t + sem) % 2.9; A.parpado = pb2 < .07 ? pb2 / .07 : pb2 < .16 ? 1 - (pb2 - .07) / .09 : 0; }
  A.peso = vivo && !o.camina ? Math.sin(t * .55 + sem) : 0;                                         // cambio de peso lento
  A.ph = o.camina ? (o.ph != null ? o.ph : t * (o.paso || 1.6)) : 0;
  return A;
}
const AVANCE = 0.4;   // metros por ciclo de paso (personaje de 1,4 m de alto)
function pie(A, k, s, camina) {     // pie k (0 delante, 1 detras): apoyo 60 % (se desliza hacia atras pegado al suelo) y vuelo 40 % en arco
  if (!camina) return { x: (k ? .12 : -.1) * s + (A.peso || 0) * .02 * s, y: 0, ang: 0 };
  const L = .26 * s, p = ((A.ph + k * .5) % 1 + 1) % 1;
  if (p < .6) { const u = p / .6; return { x: (L - 2 * L * u) * A.dir, y: 0, ang: u > .75 ? -(u - .75) / .25 * .45 : (u < .1 ? (.1 - u) / .1 * .3 : 0) }; }   // talon al apoyar, punta al despegar
  const u = (p - .6) / .4, e = ease(u); return { x: (-L + 2 * L * e) * A.dir, y: -Math.sin(u * Math.PI) * .13 * s, ang: u < .5 ? -.45 * (1 - u * 2) : .3 * (u - .5) * 2 };
}
function gesto(o, s, sh, A) {     // devuelve objetivos de mano [izq, der] (en pantalla) o null, y extras
  const g = o.gesto; if (!g) return null; const u = o.tg == null ? 1 : o.tg, r = rebote(u / .45), t = o.t || 0, G = { tilt: 0, hombro: 0, cab: 0 };
  const rest = (k) => [sh[k][0] + (k ? 1 : -1) * s * .1, sh[k][1] + .62 * s];
  if (g === 'saluda') { G.D = lerp2(rest(1), [sh[1][0] + (.32 + Math.sin(t * 9) * .12) * s, sh[1][1] - .38 * s], r); G.tilt = .08 * r; }
  if (g === 'senala') { G.D = lerp2(rest(1), [sh[1][0] + .58 * s, sh[1][1] - .02 * s], r); G.tilt = -.04 * r; }
  if (g === 'encoge') { const k = rebote(u / .3); G.I = lerp2(rest(0), [sh[0][0] - .3 * s, sh[0][1] - .02 * s], k); G.D = lerp2(rest(1), [sh[1][0] + .3 * s, sh[1][1] - .02 * s], k); G.hombro = -.07 * s * k; G.tilt = .12 * k; G.flip = [1, 1]; }
  if (g === 'piensa') { G.D = lerp2(rest(1), [sh[1][0] - .25 * s, sh[1][1] - .11 * s], r); G.delante = [0, 1]; G.I = lerp2(rest(0), [sh[0][0] + .3 * s, sh[0][1] + .3 * s], r); G.tilt = -.1 * r; G.flip = [0, 0]; }
  if (g === 'manos_cabeza') { const k = rebote(u / .3); G.I = lerp2(rest(0), [sh[0][0] - .1 * s, sh[0][1] - .4 * s], k); G.D = lerp2(rest(1), [sh[1][0] + .1 * s, sh[1][1] - .4 * s], k); G.hombro = -.05 * s * k; }
  if (g === 'brazos_arriba') { const k = rebote(u / .35); G.I = lerp2(rest(0), [sh[0][0] - .25 * s, sh[0][1] - .55 * s], k); G.D = lerp2(rest(1), [sh[1][0] + .25 * s, sh[1][1] - .55 * s], k); G.cab = -.03 * s * k; }
  if (g === 'rie') { const k = cl(u / .2); G.cab = Math.abs(Math.sin(t * 14)) * .025 * s * k; G.tilt = (-.12 + Math.sin(t * 7) * .03) * k; G.I = [sh[0][0] - .02 * s, sh[0][1] + .45 * s]; G.D = [sh[1][0] + .02 * s, sh[1][1] + .45 * s]; }
  return G;
}
function bicho(x, y, s, o) {
  const OW = Math.max(3, s * .028); outline_w = OW * 1.6; const body = o.cuerpo, OLc = dk(body, .62), dir = o.dir || 1;
  const A = anima(o, s), cam = !!o.camina, a = A.ph * Math.PI * 2;
  // cadera: baja en cada apoyo (2 veces por ciclo) y se mece; respiracion en reposo
  const bob = o.bob != null ? o.bob : (cam ? (Math.cos(a * 2) * .5 - .5) * .035 * s : 0), lean = (o.lean || 0) + (cam ? .35 : 0) + A.peso * .12;
  const sway = cam ? Math.sin(a) * .012 * s : A.peso * .015 * s;
  c.save(); c.translate(x, y);
  // sombra de contacto
  const sg = c.createRadialGradient(0, 0, 0, 0, 0, s * .5); sg.addColorStop(0, 'rgba(0,0,0,.45)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.scale(1, .22); c.fillStyle = sg; c.beginPath(); c.arc(0, 0, s * .5, 0, 7); c.fill(); c.restore();
  const hip = [sway, -.8 * s + bob], pant = o.pant || '#33304a', PO = dk(pant, .5);
  // piernas (la de atras primero) con pie que rueda talon-punta
  for (const k of [1, 0]) { const f = pie(A, k, s, cam), t = [f.x, f.y - .045 * s], hp = [hip[0] + (k ? .06 : -.06) * s, hip[1]], [kn, en] = ik(hp, t, .4 * s, .4 * s, -dir);
    seg([hp, kn, en], k ? dk(pant, .12) : pant, s * .07, PO);
    c.save(); c.translate(f.x, f.y); c.rotate(f.ang * dir);
    c.beginPath(); c.ellipse(dir * s * .05, -s * .02, s * .115, s * .05, 0, 0, 7); c.fillStyle = k ? '#221b2a' : '#2b2233'; c.fill(); c.lineWidth = OW * .8; c.strokeStyle = '#0c0814'; c.stroke(); c.beginPath(); c.ellipse(dir * s * .02, -s * .045, s * .05, s * .018, 0, 0, 7); c.fillStyle = 'rgba(255,255,255,.28)'; c.fill(); c.restore(); }
  // torso (alubia)
  const sq = cam ? (Math.cos(a * 2) * .5 + .5) * .025 : 0, br = A.resp * .012;           // aplastado al apoyar, estirado al respirar
  const bx = lean * s * .08 + sway, ry = s * .42 * (1 - sq + br), rx = s * .31 * (1 + sq * .6 - br * .5), cy = -.8 * s + bob - s * .3 - ry + s * .42;
  const gr = c.createLinearGradient(bx - rx, cy - ry, bx + rx, cy + ry); gr.addColorStop(0, lit(body, .22)); gr.addColorStop(.5, body); gr.addColorStop(1, dk(body, .38));
  c.save(); c.beginPath(); c.ellipse(bx, cy, rx, ry, lean * .05, 0, 7); c.fillStyle = gr; c.fill(); c.clip();
  c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.ellipse(bx - rx * .35, cy - ry * .35, rx * .35, ry * .5, -.3, 0, 7); c.fill();           // brillo suave
  c.strokeStyle = dk(body, .25); c.lineWidth = OW * .7; c.lineCap = 'round'; for (const [x0, y0, x1, y1, qx, qy] of [[-.12, .12, .05, .3, -.05, .25], [.1, -.05, .2, .15, .2, .05]]) { c.beginPath(); c.moveTo(bx + x0 * s, cy + y0 * s); c.quadraticCurveTo(bx + qx * s, cy + qy * s, bx + x1 * s, cy + y1 * s); c.stroke(); } // arrugas
  c.strokeStyle = dk(body, .3); c.lineWidth = OW; c.beginPath(); c.moveTo(bx - rx, cy + ry * .78); c.quadraticCurveTo(bx, cy + ry * .98, bx + rx, cy + ry * .78); c.stroke(); // dobladillo
  c.restore();
  c.beginPath(); c.ellipse(bx, cy, rx, ry, lean * .05, 0, 7); c.lineWidth = OW; c.strokeStyle = OLc; c.stroke();
  c.beginPath(); c.ellipse(bx, cy, rx - OW * .8, ry - OW * .8, lean * .05, -1.0, 1.0); c.lineWidth = OW * .9; c.strokeStyle = o.luz || lit(body, .55); c.globalAlpha = .75; c.stroke(); c.globalAlpha = 1; // luz de borde
  // cuello/cuello de camisa
  c.fillStyle = PIEL_S; c.beginPath(); c.moveTo(bx - s * .09, cy - ry + s * .02); c.lineTo(bx + s * .09, cy - ry + s * .02); c.lineTo(bx, cy - ry + s * .13); c.closePath(); c.fill(); c.strokeStyle = OLc; c.lineWidth = OW * .7; c.stroke();
  // accesorio de torso
  if (o.acc === 'camara') { const sx = bx, sy = cy - ry * .85; c.strokeStyle = '#241c2c'; c.lineWidth = s * .035; c.lineCap = 'round'; c.beginPath(); c.moveTo(sx - s * .2, sy); c.lineTo(sx + s * .02, cy + s * .05); c.lineTo(sx + s * .2, sy); c.stroke();
    c.save(); c.translate(sx + s * .02, cy + s * .08); const cg = c.createLinearGradient(0, -s * .08, 0, s * .1); cg.addColorStop(0, '#4a4054'); cg.addColorStop(1, '#1e1824'); c.beginPath(); c.roundRect(-s * .12, -s * .08, s * .24, s * .17, s * .03); c.fillStyle = cg; c.fill(); c.lineWidth = OW * .7; c.strokeStyle = '#0c0814'; c.stroke(); elip(0, s * .01, s * .055, s * .055, '#14101c', '#7a6e88', OW * .6); elip(-s * .015, -s * .01, s * .014, s * .014, 'rgba(255,255,255,.8)'); c.restore(); }
  if (o.acc === 'corbata') { c.fillStyle = '#c03040'; c.beginPath(); c.moveTo(bx - s * .04, cy - ry + s * .09); c.lineTo(bx + s * .04, cy - ry + s * .09); c.lineTo(bx + s * .06, cy - ry + s * .3); c.lineTo(bx, cy - ry + s * .36); c.lineTo(bx - s * .06, cy - ry + s * .3); c.closePath(); c.fill(); }
  // brazos (hombro, 2 huesos) con manga hasta el codo
  const sh0 = [[bx - rx * .86, cy - ry * .62 - A.resp * .006 * s], [bx + rx * .86, cy - ry * .62 - A.resp * .006 * s]];
  const G0 = gesto(o, s, sh0, A); const sh = G0 && G0.hombro ? sh0.map(p => [p[0], p[1] + G0.hombro]) : sh0;
  // brazos: balanceo opuesto a las piernas, la mano llega un poco despues que el hombro (sigue el movimiento)
  const swing = (k) => { const ph2 = a - .5 + (k ? Math.PI : 0); return [sh[k][0] + (k ? 1 : -1) * s * .07 - Math.sin(ph2) * .2 * s * dir, sh[k][1] + .6 * s + Math.abs(Math.sin(ph2)) * -.05 * s]; };
  const reposo = (k) => [sh[k][0] + (k ? 1 : -1) * s * (.1 + A.resp * .004), sh[k][1] + .62 * s];
  const tg = (k) => { const b = k ? o.brazoD : o.brazoI; if (b) return [sh[k][0] + b[0] * s, sh[k][1] + b[1] * s]; if (G0 && (k ? G0.D : G0.I)) return k ? G0.D : G0.I; return cam ? swing(k) : reposo(k); };
  const brazo = (k) => { const [el_, en] = ik(sh[k], tg(k), .3 * s, .28 * s, (k ? -1 : 1) * (G0 && G0.flip && G0.flip[k] && !(k ? o.brazoD : o.brazoI) ? -1 : 1));
    seg([sh[k], el_], body, s * .085, OLc); seg([el_, en], PIEL_S, s * .062, mix(PIEL_S, '#0a0614', .5)); elip(el_[0], el_[1], s * .045, s * .045, dk(body, .1));
    elip(en[0], en[1], s * .062, s * .062, PIEL, mix(PIEL_S, '#0a0614', .55), OW * .8); if (o.objeto && k === o.objeto.mano) o.objeto.f(en, c, s); };
  const delante = G0 && G0.delante ? G0.delante : [0, 0];          // brazos que pasan por delante de la cara (pensar)
  for (const k of [0, 1]) if (!delante[k]) brazo(k);
  // cabeza
  // cabeza: sigue al cuerpo con retardo (bote desfasado) y se inclina con el gesto
  const hlag = cam ? (Math.cos(a * 2 - .9) * .5 - .5) * .02 * s : A.resp * .004 * s;
  const R = s * .28, hy = cy - ry - R * .95 + (o.cab || 0) * s + hlag + (G0 ? G0.cab : 0), hx = bx + lean * s * .06;
  c.save(); c.translate(hx, hy); c.rotate(((o.tilt || 0) + (G0 ? G0.tilt : 0) + (cam ? Math.sin(a) * .03 : A.peso * .03)) * dir);
  const hg = c.createLinearGradient(-R, -R, R, R); hg.addColorStop(0, '#fff7ee'); hg.addColorStop(.6, PIEL); hg.addColorStop(1, PIEL_S);
  elip(-R * .98, R * .12, R * .12, R * .17, PIEL, mix(PIEL_S, '#0a0614', .55), OW * .8); elip(R * .98, R * .12, R * .12, R * .17, PIEL_S, mix(PIEL_S, '#0a0614', .55), OW * .8); // orejas
  const hp = new Path2D(); hp.ellipse(0, 0, R, R * 1.13, 0, 0, 7); c.fillStyle = hg; c.fill(hp); c.lineWidth = OW; c.strokeStyle = mix(PIEL_S, '#0a0614', .6); c.stroke(hp);
  cara(R, EXP[o.exp || 'aburrido'], '#2a1820', { parpado: A.parpado, habla: o.habla || 0, giro: o.giro || 0 });
  // pelo
  if (o.pelo && !/^vaquero/.test(o.sombrero || '')) { const pc = o.pelo, pg = c.createLinearGradient(-R, -R * 1.3, R, -R * .3); pg.addColorStop(0, lit(pc, .3)); pg.addColorStop(.5, pc); pg.addColorStop(1, dk(pc, .35));
    c.beginPath(); c.moveTo(-R * 1.04, -R * .1); c.bezierCurveTo(-R * 1.12, -R * 1.2, -R * .4, -R * 1.5, R * .1, -R * 1.34); c.bezierCurveTo(R * .8, -R * 1.3, R * 1.18, -R * .9, R * 1.04, -R * .1);
    c.bezierCurveTo(R * .85, -R * .55, R * .4, -R * .75, 0, -R * .62); c.bezierCurveTo(-R * .4, -R * .78, -R * .8, -R * .5, -R * 1.04, -R * .1); c.closePath(); c.fillStyle = pg; c.fill(); c.lineWidth = OW; c.strokeStyle = dk(pc, .6); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = OW * .9; c.beginPath(); c.moveTo(-R * .6, -R * .95); c.quadraticCurveTo(-R * .1, -R * 1.22, R * .45, -R * 1.12); c.stroke(); }
  if (o.sombrero === 'gorra') { const gg = c.createLinearGradient(0, -R * 1.4, 0, -R * .5); gg.addColorStop(0, '#1d3270'); gg.addColorStop(1, '#0e1a40'); c.beginPath(); c.ellipse(0, -R * .5, R * 1.08, R * .78, 0, Math.PI, 2 * Math.PI); c.fillStyle = gg; c.fill(); c.lineWidth = OW; c.strokeStyle = '#080e24'; c.stroke();
    c.beginPath(); c.roundRect(-R * 1.1, -R * .6, R * 1.9, R * .2, R * .1); c.fillStyle = '#0b1636'; c.fill(); c.stroke(); elip(0, -R * 1.05, R * .14, R * .14, '#ffd54a', '#9a7a10', OW * .6); }
  if (o.sombrero === 'vaquero' || o.sombrero === 'vaqueroN') { const sc = o.colorSombrero || (o.sombrero === 'vaqueroN' ? '#2a2026' : '#c8975a'), ln = dk(sc, .6);   // sombrero de vaquero: ala ancha curvada, copa con hendidura y cinta
    const gc = c.createLinearGradient(-R, 0, R, 0); gc.addColorStop(0, lit(sc, .25)); gc.addColorStop(.55, sc); gc.addColorStop(1, dk(sc, .3));
    c.beginPath(); c.moveTo(-R * .62, -R * .62); c.bezierCurveTo(-R * .7, -R * 1.25, -R * .5, -R * 1.5, -R * .2, -R * 1.42); c.quadraticCurveTo(0, -R * 1.28, R * .2, -R * 1.42); c.bezierCurveTo(R * .5, -R * 1.5, R * .7, -R * 1.25, R * .62, -R * .62); c.closePath(); c.fillStyle = gc; c.fill(); c.lineWidth = OW; c.strokeStyle = ln; c.stroke();
    c.beginPath(); c.moveTo(-R * .64, -R * .8); c.quadraticCurveTo(0, -R * .72, R * .64, -R * .8); c.lineTo(R * .63, -R * .64); c.quadraticCurveTo(0, -R * .56, -R * .63, -R * .64); c.closePath(); c.fillStyle = o.cintaSombrero || '#3a2418'; c.fill(); c.stroke();
    const gb = c.createLinearGradient(0, -R * .9, 0, -R * .4); gb.addColorStop(0, lit(sc, .2)); gb.addColorStop(1, dk(sc, .25));
    c.beginPath(); c.moveTo(-R * 1.45, -R * .86); c.quadraticCurveTo(-R * 1.2, -R * .5, 0, -R * .48); c.quadraticCurveTo(R * 1.2, -R * .5, R * 1.45, -R * .86); c.quadraticCurveTo(R * 1.25, -R * .66, 0, -R * .64); c.quadraticCurveTo(-R * 1.25, -R * .66, -R * 1.45, -R * .86); c.closePath(); c.fillStyle = gb; c.fill(); c.stroke(); }
  if (o.gafas) { for (const s_ of [-1, 1]) elip(s_ * R * .42, R * .02, R * .28, R * .28, 'rgba(210,235,255,.18)', '#1a1020', OW * .9); c.strokeStyle = '#1a1020'; c.lineWidth = OW * .9; c.beginPath(); c.moveTo(-R * .14, R * .02); c.lineTo(R * .14, R * .02); c.stroke(); }
  c.restore(); for (const k of [0, 1]) if (delante[k]) brazo(k); c.restore(); }


VE.bicho = { EXP, AVANCE, dibujar(ctx, x, y, s, o) { c = ctx; bicho(x, y, s, o); } };
})(window.VE = window.VE || {});
