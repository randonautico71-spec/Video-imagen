// APARCAR EN LÍNEA · comprobación de choques por fotograma (sin three.js): tu coche, fantasmas, fila que adelanta, aparcados y bordillo.
// node comprobar.mjs  → holguras mínimas por plano; «CHOQUE» si algo se toca.
import { C, CALLE, APARCADOS, MANI, FANT_POCO, FANT_VAIVEN, esquinas, cajaAparcado, caja, separacion, ruedas, adelanta, salidaPara } from './fisica.mjs';
const LARGO = { compacto: [4.2, 1.8, 2.6], berlina: [4.92, 1.86, 2.94], suv: [4.45, 1.84, 2.65] };
const ZFILA = [9.0, 14.9, 20.8, 26.7], FMOD = ['suv', 'berlina', 'compacto', 'berlina'];
const informe = [];
function revisa(nombre, T, f, paso = 1 / 30) {   // f(t) → { tuyo: estado|null, otros: [[cx, cz, yaw, L, A]] }
  let min = { aparc: 9, entre: 9, bord: 9 }, cuando = {};
  for (let t = 0; t <= T + 1e-6; t += paso) { const s = f(t), cajas = [];
    if (s.tuyo) cajas.push(['tuyo', esquinas(s.tuyo)]);
    for (const [n, cx, cz, yaw, L, A] of s.otros) cajas.push([n, caja(cx, cz, yaw, L, A)]);
    for (const [n, P] of cajas) { for (const a of APARCADOS) { const g = separacion(P, cajaAparcado(a)); if (g < min.aparc) { min.aparc = g; cuando.aparc = `${n}/${a.nombre || a.z} t=${t.toFixed(2)}`; } } }
    for (let i = 0; i < cajas.length; i++) for (let j = i + 1; j < cajas.length; j++) { const g = separacion(cajas[i][1], cajas[j][1]); if (g < min.entre) { min.entre = g; cuando.entre = `${cajas[i][0]}/${cajas[j][0]} t=${t.toFixed(2)}`; } }
    if (s.tuyo) for (const r of ruedas(s.tuyo)) { const g = CALLE.xBord - (r[0] + 0.1); if (g < min.bord) { min.bord = g; cuando.bord = `t=${t.toFixed(2)}`; } } }
  const mal = Object.entries(min).filter(([k, v]) => v < 0.05 && !(k === 'bord' && f.permiteBordillo));
  informe.push(`${nombre.padEnd(22)} aparcados ${min.aparc.toFixed(2)} (${cuando.aparc || '-'}) · entre sí ${min.entre.toFixed(2)} (${cuando.entre || '-'}) · rueda-bordillo ${min.bord.toFixed(2)} ${mal.length ? '  CHOQUE ' + mal.map(m => m[0]).join(',') : ''}`);
}
// P6: maniobra (tm = t + 0.1) y la fila adelantando
{ const pasa = [3.2, 4.0, 4.75, 5.5], sale = ZFILA.map((z, i) => salidaPara(z, 0.5, pasa[i]));
  revisa('P6 maniobra + fila', 5.2, (t) => ({ tuyo: MANI.estado(t + 0.1), otros: ZFILA.map((z, i) => { const q = adelanta(z, t, sale[i], LARGO[FMOD[i]][2]); return ['fila' + i, q.x, q.z, q.yaw, ...LARGO[FMOD[i]].slice(0, 2)]; }) })); }
revisa('maniobra completa', MANI.T, (t) => ({ tuyo: MANI.estado(t), otros: [] }));
revisa('maniobra + fila parada', MANI.T, (t) => ({ tuyo: MANI.estado(t), otros: ZFILA.map((z, i) => ['fila' + i, 2.0, z, 0, ...LARGO[FMOD[i]].slice(0, 2)]) }));
{ const f = (t) => ({ tuyo: FANT_POCO.estado(t), otros: [] }); f.permiteBordillo = true; revisa('fantasma poco a poco', FANT_POCO.T, f); }
revisa('fantasma cinco vaivenes', FANT_VAIVEN.T, (t) => ({ tuyo: FANT_VAIVEN.estado(t), otros: [] }));
console.log(informe.join('\n'));
