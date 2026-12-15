/* VE.bicho: personaje "alubia" de alta calidad (docs/PERSONAJES_CURIOSIDAD.md).
   VE.bicho.dibujar(ctx, x, y, s, o): x,y = pies en pantalla, s = escala (alto total ~2,1 s).
   o: {cuerpo, pelo, acc:'camara'|'corbata', pant, sombrero:'gorra', gafas, exp (EXP), camina, ph, lean, tilt, brazoI/brazoD:[dx,dy] en s, objeto:{mano, f(p)}}
   Expresiones: aburrido, sorpresa, pícaro, carcajada, preocupado, sospecha. */
(function (VE) {
let c;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), rgb = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return rgb(A.map((v, i) => v + (B[i] - v) * t)); };
const lit = (a, t) => mix(a, '#ffffff', t), dk = (a, t) => mix(a, '#0a0614', t);
const PIEL = '#f5e6d6', PIEL_S = '#d9b9a0';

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
function cara(R, e, oc) { // dibujada con origen en el centro de la cabeza, R = radio horizontal
  const ex = R * .42, ey = R * .02, sw = R * .19, sh = R * .23, lw = Math.max(2, R * .045);
  for (const s of [-1, 1]) {
    const x = s * ex; c.save(); c.beginPath(); c.ellipse(x, ey, sw, sh, 0, 0, 7); c.clip();
    c.fillStyle = '#fff'; c.fillRect(x - sw, ey - sh, sw * 2, sh * 2);
    const px = x + e.mira[0] * sw * .45, py = ey + e.mira[1] * sh * .45; elip(px, py, sw * .5, sw * .5, '#1a1020'); elip(px - sw * .15, py - sw * .17, sw * .15, sw * .15, '#fff');
    if (e.cierra) { c.restore(); c.save(); c.strokeStyle = oc; c.lineWidth = lw * 1.2; c.beginPath(); c.arc(x, ey + sh * .15, sw * .9, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); c.restore(); continue; }
    const lid = e.lid * (s === 1 && e.bI ? 1 : 1); c.fillStyle = mix(PIEL, PIEL_S, .35); c.fillRect(x - sw - 2, ey - sh - 2, sw * 2 + 4, (sh * 2) * Math.max(0, lid) + 2);
    c.restore(); elip(x, ey, sw, sh, null, oc, lw);
    if (lid > 0) { c.strokeStyle = oc; c.lineWidth = lw * 1.2; c.beginPath(); c.moveTo(x - sw, ey - sh + sh * 2 * lid); c.lineTo(x + sw, ey - sh + sh * 2 * lid); c.stroke(); }
    // ceja
    const raise = (s === 1 && e.bI ? e.bI : 0), ang = e.bA * s * -1 + 0, by = ey - sh - R * .17 - e.bH * R * .22 - raise * R * .22;
    c.strokeStyle = oc; c.lineWidth = lw * 1.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - s * sw * 1.05, by - e.bA * sw); c.lineTo(x + s * sw * 1.05, by + e.bA * sw); c.stroke();
  }
  // mejillas
  if (['risa', 'ladeada', 'sonrisa'].includes(e.boca)) for (const s of [-1, 1]) elip(s * R * .66, R * .42, R * .14, R * .08, 'rgba(255,120,120,.28)');
  const my = R * .55, mw = R * .26; c.strokeStyle = oc; c.lineWidth = lw * 1.2; c.lineCap = 'round';
  if (e.boca === 'plana') { c.beginPath(); c.moveTo(-mw * .5, my); c.lineTo(mw * .5, my + R * .01); c.stroke(); }
  if (e.boca === 'o') { elip(0, my + R * .04, R * .1, R * .15, '#4a1520', oc, lw); elip(0, my + R * .1, R * .06, R * .06, '#c0505a'); }
  if (e.boca === 'ladeada') { c.beginPath(); c.moveTo(-mw * .5, my + R * .05); c.quadraticCurveTo(mw * .2, my + R * .1, mw * .8, my - R * .1); c.stroke(); }
  if (e.boca === 'triste') { c.beginPath(); c.arc(0, my + R * .2, mw * .55, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
  if (e.boca === 'risa') { c.beginPath(); c.moveTo(-mw, my - R * .05); c.quadraticCurveTo(0, my + R * .5, mw, my - R * .05); c.closePath(); c.fillStyle = '#4a1520'; c.fill(); c.stroke(); c.save(); c.clip(); c.fillStyle = '#fff'; c.fillRect(-mw, my - R * .06, mw * 2, R * .1); elip(0, my + R * .3, R * .2, R * .12, '#d85a6a'); c.restore(); }
}

/* personaje: x,y pies; s escala; o: {cuerpo,pelo,acc,pant,ph,exp,brazoI,brazoD,tilt,bob,luz} */
function bicho(x, y, s, o) {
  const OW = Math.max(3, s * .028); outline_w = OW * 1.6; const body = o.cuerpo, OLc = dk(body, .62), dir = o.dir || 1;
  const a = (o.ph || 0) * Math.PI * 2, bob = o.bob != null ? o.bob : -Math.abs(Math.cos(a)) * .03 * s * (o.camina ? 1 : 0), lean = (o.lean || 0);
  c.save(); c.translate(x, y);
  // sombra de contacto
  const sg = c.createRadialGradient(0, 0, 0, 0, 0, s * .5); sg.addColorStop(0, 'rgba(0,0,0,.45)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.scale(1, .22); c.fillStyle = sg; c.beginPath(); c.arc(0, 0, s * .5, 0, 7); c.fill(); c.restore();
  const hip = [0, -.8 * s + bob], pant = o.pant || '#33304a', PO = dk(pant, .5);
  const foot = (k) => o.camina ? [Math.sin(a + k * Math.PI) * .3 * s * dir, -Math.max(0, Math.cos(a + k * Math.PI)) * .16 * s] : [k ? .12 * s : -.1 * s, 0];
  // piernas (la de atras primero)
  for (const k of [1, 0]) { const f = foot(k), t = [f[0], f[1] - .045 * s], [kn, en] = ik([hip[0] + (k ? .06 : -.06) * s, hip[1]], t, .4 * s, .4 * s, -dir);
    seg([[hip[0] + (k ? .06 : -.06) * s, hip[1]], kn, en], pant, s * .07, PO);
    const ang = o.camina ? -Math.max(0, Math.cos(a + k * Math.PI)) * .5 : 0; c.save(); c.translate(f[0], f[1]); c.rotate(ang * dir);
    c.beginPath(); c.ellipse(dir * s * .05, -s * .02, s * .115, s * .05, 0, 0, 7); c.fillStyle = '#2b2233'; c.fill(); c.lineWidth = OW * .8; c.strokeStyle = '#0c0814'; c.stroke(); c.beginPath(); c.ellipse(dir * s * .02, -s * .045, s * .05, s * .018, 0, 0, 7); c.fillStyle = 'rgba(255,255,255,.28)'; c.fill(); c.restore(); }
  // torso (alubia)
  const bx = lean * s * .08, cy = -1.1 * s + bob, rx = s * .31, ry = s * .42;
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
  const sh = [[bx - rx * .86, cy - ry * .62], [bx + rx * .86, cy - ry * .62]];
  const swing = (k) => [sh[k][0] + (k ? 1 : -1) * s * .08 + Math.sin(a + (k ? 0 : Math.PI)) * .22 * s * dir, sh[k][1] + .66 * s];
  const tg = (k) => (k ? o.brazoD : o.brazoI) ? [sh[k][0] + (k ? o.brazoD : o.brazoI)[0] * s, sh[k][1] + (k ? o.brazoD : o.brazoI)[1] * s] : (o.camina ? swing(k) : [sh[k][0] + (k ? 1 : -1) * s * .1, sh[k][1] + .62 * s]);
  for (const k of [0, 1]) { const [el_, en] = ik(sh[k], tg(k), .3 * s, .28 * s, k ? -1 : 1);
    seg([sh[k], el_], body, s * .085, OLc); seg([el_, en], PIEL_S, s * .062, mix(PIEL_S, '#0a0614', .5)); elip(el_[0], el_[1], s * .045, s * .045, dk(body, .1));
    elip(en[0], en[1], s * .062, s * .062, PIEL, mix(PIEL_S, '#0a0614', .55), OW * .8); if (o.objeto && k === o.objeto.mano) o.objeto.f(en); }
  // cabeza
  const R = s * .28, hy = cy - ry - R * .95 + (o.cab || 0) * s, hx = bx + lean * s * .06;
  c.save(); c.translate(hx, hy); c.rotate((o.tilt || 0) * dir);
  const hg = c.createLinearGradient(-R, -R, R, R); hg.addColorStop(0, '#fff7ee'); hg.addColorStop(.6, PIEL); hg.addColorStop(1, PIEL_S);
  elip(-R * .98, R * .12, R * .12, R * .17, PIEL, mix(PIEL_S, '#0a0614', .55), OW * .8); elip(R * .98, R * .12, R * .12, R * .17, PIEL_S, mix(PIEL_S, '#0a0614', .55), OW * .8); // orejas
  const hp = new Path2D(); hp.ellipse(0, 0, R, R * 1.13, 0, 0, 7); c.fillStyle = hg; c.fill(hp); c.lineWidth = OW; c.strokeStyle = mix(PIEL_S, '#0a0614', .6); c.stroke(hp);
  cara(R, EXP[o.exp || 'aburrido'], '#2a1820');
  // pelo
  if (o.pelo) { const pc = o.pelo, pg = c.createLinearGradient(-R, -R * 1.3, R, -R * .3); pg.addColorStop(0, lit(pc, .3)); pg.addColorStop(.5, pc); pg.addColorStop(1, dk(pc, .35));
    c.beginPath(); c.moveTo(-R * 1.04, -R * .1); c.bezierCurveTo(-R * 1.12, -R * 1.2, -R * .4, -R * 1.5, R * .1, -R * 1.34); c.bezierCurveTo(R * .8, -R * 1.3, R * 1.18, -R * .9, R * 1.04, -R * .1);
    c.bezierCurveTo(R * .85, -R * .55, R * .4, -R * .75, 0, -R * .62); c.bezierCurveTo(-R * .4, -R * .78, -R * .8, -R * .5, -R * 1.04, -R * .1); c.closePath(); c.fillStyle = pg; c.fill(); c.lineWidth = OW; c.strokeStyle = dk(pc, .6); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = OW * .9; c.beginPath(); c.moveTo(-R * .6, -R * .95); c.quadraticCurveTo(-R * .1, -R * 1.22, R * .45, -R * 1.12); c.stroke(); }
  if (o.sombrero === 'gorra') { const gg = c.createLinearGradient(0, -R * 1.4, 0, -R * .5); gg.addColorStop(0, '#1d3270'); gg.addColorStop(1, '#0e1a40'); c.beginPath(); c.ellipse(0, -R * .5, R * 1.08, R * .78, 0, Math.PI, 2 * Math.PI); c.fillStyle = gg; c.fill(); c.lineWidth = OW; c.strokeStyle = '#080e24'; c.stroke();
    c.beginPath(); c.roundRect(-R * 1.1, -R * .6, R * 1.9, R * .2, R * .1); c.fillStyle = '#0b1636'; c.fill(); c.stroke(); elip(0, -R * 1.05, R * .14, R * .14, '#ffd54a', '#9a7a10', OW * .6); }
  if (o.gafas) { for (const s_ of [-1, 1]) elip(s_ * R * .42, R * .02, R * .28, R * .28, 'rgba(210,235,255,.18)', '#1a1020', OW * .9); c.strokeStyle = '#1a1020'; c.lineWidth = OW * .9; c.beginPath(); c.moveTo(-R * .14, R * .02); c.lineTo(R * .14, R * .02); c.stroke(); }
  c.restore(); c.restore(); }


VE.bicho = { EXP, dibujar(ctx, x, y, s, o) { c = ctx; bicho(x, y, s, o); } };
})(window.VE = window.VE || {});
