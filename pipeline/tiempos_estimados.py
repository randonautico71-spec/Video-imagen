#!/usr/bin/env python3
"""TIEMPOS ESTIMADOS (animatica sin voz): crea en proyectos/<tema>/salida/ una locucion SILENCIOSA y los tiempos de palabra,
frase y escena a un ritmo fijo, con el mismo formato que deja `vid.py voz-importar`. Sirve para montar escenas.js, sacar la
hoja de contactos y medir el render ANTES de gastar creditos de voz. Al importar la voz real, todo se sobrescribe.

  python3 pipeline/tiempos_estimados.py <tema> [--ritmo 2.3] [--pausa-frase 0.25] [--pausa-parrafo 0.45]

Ritmo en palabras por segundo. Las palabras largas duran algo mas (por silabas aproximadas). Marca el fichero
salida/TIEMPOS_ESTIMADOS para que se note que no son los de la voz."""
import argparse, json, sys, wave
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import voz
import vid


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('tema'); ap.add_argument('--ritmo', type=float, default=2.3)
    ap.add_argument('--pausa-frase', type=float, default=0.25); ap.add_argument('--pausa-parrafo', type=float, default=0.45)
    a = ap.parse_args()
    d = vid.dir_proyecto(a.tema); s = d / 'salida'; s.mkdir(exist_ok=True); meta = vid.leer_meta(d)
    frases = voz.partir_frases('\n\n'.join(vid.parrafos_de(d)))
    pesos = lambda w: 0.55 + 0.45 * max(1, sum(c in 'aeiouáéíóú' for c in w.lower())) / 2.2
    todas = [w for f, _ in frases for w in f.split()]; media = sum(pesos(w) for w in todas) / len(todas)
    t, palabras, fr = 0.15, [], []
    for i, (f, fin_par) in enumerate(frases):
        ini = t
        for w in f.split():
            dur = pesos(w) / media / a.ritmo; palabras.append({'t': w, 'ini': round(t, 3), 'fin': round(t + dur * 0.92, 3), 'frase': i}); t += dur
        fr.append({'texto': f, 'ini': round(ini, 3), 'fin': round(t, 3), 'parrafo_fin': fin_par}); t += a.pausa_parrafo if fin_par else a.pausa_frase
    dur = t
    with wave.open(str(s / 'locucion.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(44100); w.writeframes(b'\0\0' * int(dur * 44100))
    (s / 'palabras.json').write_text(json.dumps(palabras, ensure_ascii=False))
    (s / 'frases.json').write_text(json.dumps(fr, ensure_ascii=False, indent=1))
    # envolvente sintetica (boca de la voz) para que las escenas que la usan se muevan
    env = [0.0] * int(dur * 60 + 1)
    for p in palabras:
        for k in range(int(p['ini'] * 60), min(len(env), int(p['fin'] * 60))): env[k] = 0.6
    (s / 'envolvente.json').write_text(json.dumps({'tasa': 60, 'valores': env}))
    (s / 'TIEMPOS_ESTIMADOS').write_text(f'ritmo {a.ritmo} pal/s; NO son los tiempos de la voz real\n')
    tl = vid.compilar_timeline(d, meta)
    print(f'{len(palabras)} palabras, {len(fr)} frases, {len(tl["escenas"])} escenas · voz estimada {dur:.1f} s · total {tl["duracion_total"]} s')
    for e in tl['escenas']: print(f'  escena {e["i"] + 1}: {e["ini"]:6.2f} - {e["fin"]:6.2f} s')


if __name__ == '__main__':
    main()
