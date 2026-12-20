#!/usr/bin/env python3
"""Montaje final de «Miel en su chupete» sobre la locución.

Uso:
    python3 montar.py locucion.mp3                 # tiempos con faster-whisper
    python3 montar.py locucion.mp3 --sin-whisper   # reparto aproximado (solo para pruebas)
    python3 montar.py locucion.mp3 --tiempos palabras.json

Qué hace:
  1. Saca los tiempos de cada palabra (faster-whisper) y los casa con el texto oficial (locucion.txt).
  2. Cada plano empieza en el inicio de su frase; si le falta tiempo se estira un poco (≤ 1,3×) y luego
     congela el último fotograma; si le sobra, se recorta. El plano 13 se coloca para que el envío
     (fotograma 96 del clip) caiga justo en «Envíaselo».
  3. Subtítulos arriba (y≈250 de 1920), franja negra al 50 %, 4–6 palabras, máx. 2 líneas, palabra activa
     en blanco, claves enmarcadas. Rótulo del plano 3. Portada aparte (portada.jpg).
  4. Efectos: latido en el plano 9 y click en el envío. Planos 11–12 en silencio (solo voz).
  5. Mezcla a −14 LUFS con pico ≤ −1,5 dBTP, sin música.
  6. Salida: miel_chupete.mp4 (720×1280) y miel_chupete_ligero.mp4 (< 10 MB).
Requisitos: python3 con numpy y Pillow, ffmpeg/ffprobe; faster-whisper (pip install faster-whisper) para los tiempos reales.
"""
import argparse, json, os, re, subprocess, sys, unicodedata, difflib, wave, shutil
import numpy as np
from PIL import Image, ImageDraw, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
FPS, W, H = 30, 720, 1280
ESC = W / 1080                                     # las medidas del encargo van en 1080×1920
DUR = {1: 3, 2: 5, 3: 4, 4: 4, 5: 4, 6: 4, 7: 5, 8: 5, 9: 4, 10: 4, 11: 5, 12: 4, 13: 7}   # s de cada plano_NN.mp4 (con 1 s extra)
ENVIO_P13 = 96                                     # fotograma (1 = primero) del envío dentro de plano_13.mp4
ANCLAS = {1: 'le pones miel', 2: 'se calma', 3: 'antes del ano', 4: 'puede llevar esporas', 5: 'pero al principio',
          6: 'despues llora flojito', 7: 'si en tu casa', 8: 'y no se queda', 9: 'y puede llegar a los musculos',
          10: 'hay bebes que', 11: 'esta noche no', 12: 'pero quiza ya', 13: 'enviaselo'}
CLAVES = ['respirar', 'ni una gota', 'veneno', 'caca', 'toda la vida', 'maquina', 'llorar']
ROTULO_P3 = 'ANTES DE LOS 12 MESES:\nNADA DE MIEL'
MAX_ESTIRAR = 1.3
LUFS, TP = -14.0, -1.5


def fuente(peso, tam):
    for r in (os.path.join(AQUI, 'recursos', f'Inter-{peso}.otf'), f'/usr/share/fonts/opentype/inter/Inter-{peso}.otf',
              '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'):
        if os.path.exists(r): return ImageFont.truetype(r, tam)
    return ImageFont.load_default()


def norm(s):
    s = unicodedata.normalize('NFD', s.lower()); s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9 ]', '', s)


def sh(cmd, **kw):
    return subprocess.run(cmd, check=True, capture_output=True, text=True, **kw)


def duracion(ruta):
    return float(sh(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', ruta]).stdout)


# ------------------------------------------------------------------ palabras
def palabras_guion():
    txt = open(os.path.join(AQUI, 'locucion.txt'), encoding='utf-8').read()
    toks = []
    for parrafo in [p for p in txt.split('\n') if p.strip()]:
        for w in parrafo.split():
            toks.append({'w': w, 'n': norm(w), 'fin_frase': bool(re.search(r'[.!?…]["»]?$', w)), 'coma': w.endswith((',', ';', ':'))})
    return toks


def whisper(audio, modelo):
    from faster_whisper import WhisperModel
    m = WhisperModel(modelo, device='cpu', compute_type='int8')
    segs, _ = m.transcribe(audio, language='es', word_timestamps=True, vad_filter=True)
    return [{'w': w.word.strip(), 's': float(w.start), 'e': float(w.end)} for s in segs for w in s.words]


def tramo_voz(audio):
    """Inicio y fin de la voz (umbral de silencio), para el reparto sin whisper."""
    r = subprocess.run(['ffmpeg', '-i', audio, '-af', 'silencedetect=n=-40dB:d=0.25', '-f', 'null', '-'], capture_output=True, text=True).stderr
    d = duracion(audio); ini = 0.0; fin = d
    m = re.findall(r'silence_start: ([\d.]+)', r); e = re.findall(r'silence_end: ([\d.]+)', r)
    if e and m and float(m[0]) < 0.05: ini = float(e[0])
    if m and float(m[-1]) > d - 2 and (len(e) < len(m)): fin = float(m[-1])
    return ini, fin


def alinear(toks, reconocidas, audio):
    """Pone tiempos a las palabras del guion: casa con whisper y rellena lo que no case."""
    if reconocidas:
        a = [t['n'] for t in toks]; b = [norm(r['w']) for r in reconocidas]
        sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
        for i, j, k in sm.get_matching_blocks():
            for q in range(k):
                toks[i + q]['s'] = reconocidas[j + q]['s']; toks[i + q]['e'] = reconocidas[j + q]['e']
        # bloques sustituidos (palabras mal reconocidas): reparto lineal dentro del hueco
        for op, i1, i2, j1, j2 in sm.get_opcodes():
            if op == 'replace' and j2 > j1:
                s0, e0 = reconocidas[j1]['s'], reconocidas[j2 - 1]['e']
                for q in range(i1, i2):
                    toks[q]['s'] = s0 + (e0 - s0) * (q - i1) / (i2 - i1); toks[q]['e'] = s0 + (e0 - s0) * (q - i1 + 1) / (i2 - i1)
    else:
        ini, fin = tramo_voz(audio)
        pesos = [len(t['n']) + 3 + (8 if t['fin_frase'] else 3 if t['coma'] else 0) for t in toks]
        tot = sum(pesos); t = ini
        for tk, p in zip(toks, pesos):
            dur = (fin - ini) * p / tot; tk['s'] = t; tk['e'] = t + dur * 0.8; t += dur
    # huecos sin tiempo: interpolar entre vecinos
    idx = [i for i, t in enumerate(toks) if 's' in t]
    for i, t in enumerate(toks):
        if 's' not in t:
            a = max([k for k in idx if k < i], default=None); b = min([k for k in idx if k > i], default=None)
            sa = toks[a]['e'] if a is not None else 0.0; sb = toks[b]['s'] if b is not None else sa + 0.4
            t['s'] = sa + (sb - sa) * 0.1; t['e'] = sb - (sb - sa) * 0.1
    return toks


def buscar(toks, frase, desde=0):
    f = frase.split()
    for i in range(desde, len(toks) - len(f) + 1):
        if [t['n'] for t in toks[i:i + len(f)]] == f: return i
    raise SystemExit(f'No encuentro «{frase}» en locucion.txt')


# ------------------------------------------------------------------ planos en el tiempo
def plan_planos(toks, t_fin):
    ini, pos = {}, 0
    for p in range(1, 14):
        pos = buscar(toks, ANCLAS[p], pos); ini[p] = 0.0 if p == 1 else toks[pos]['s'] - 0.08
    t_env = toks[buscar(toks, ANCLAS[13])]['s']
    plan = {}
    # plano 13: el envío (fotograma 96) cae en «Envíaselo»; si no da tiempo a ver el principio, se empieza más adentro del clip
    env_s = (ENVIO_P13 - 1) / FPS
    ini[13] = max(ini[12] + 1.5, t_env - env_s)
    for p in range(1, 14):
        fin = ini[p + 1] if p < 13 else t_fin
        d = fin - ini[p]
        off = env_s - (t_env - ini[13]) if p == 13 else 0.0
        disp = DUR[p] - off - 1 / FPS
        estirar = 1.0 if p == 13 else min(MAX_ESTIRAR, max(1.0, d / disp))
        plan[p] = {'ini': ini[p], 'dur': d, 'offset': off, 'estirar': estirar, 'congela_s': max(0.0, d - disp * estirar)}
    return plan, t_env


# ------------------------------------------------------------------ grafismos
def grupos_subtitulos(toks):
    """Frases cortadas en trozos parecidos de 4–6 palabras (nunca se queda una palabra suelta)."""
    frases, act = [], []
    for i, t in enumerate(toks):
        act.append(i)
        if t['fin_frase'] or (t['coma'] and len(act) >= 4): frases.append(act); act = []
    if act: frases.append(act)
    g = []
    for f in frases:
        n = len(f); k = max(1, -(-n // 6))
        if n > 6 and n / k < 4: k = max(1, n // 4)
        tam = [n // k + (1 if j < n % k else 0) for j in range(k)]; p = 0
        for t_ in tam: g.append(f[p:p + t_]); p += t_
    return g


def marcas_claves(toks):
    marcadas = set()
    for c in CLAVES:
        f = c.split()
        for i in range(len(toks) - len(f) + 1):
            if [t['n'] for t in toks[i:i + len(f)]] == f:
                marcadas.add(tuple(range(i, i + len(f))))
    return marcadas


class Grafismos:
    def __init__(self, toks, plan):
        self.toks, self.plan = toks, plan
        self.g = grupos_subtitulos(toks); self.claves = marcas_claves(toks)
        self.f_sub = fuente('Bold', int(64 * ESC)); self.f_rot = fuente('Black', int(66 * ESC))
        self.cache = {}
        self.t_ini_g = [toks[g[0]]['s'] for g in self.g]

    def grupo_en(self, t):
        """Grupo visible: desde su primera palabra hasta el siguiente grupo (se oculta en pausas largas)."""
        k = None
        for i, s0 in enumerate(self.t_ini_g):
            if t >= s0 - 0.05: k = i
        if k is None: return None
        return k if t <= self.toks[self.g[k][-1]]['e'] + 0.7 else None

    def lineas(self, idx, d):
        ws = [self.toks[i]['w'] for i in idx]
        anchos = [d.textlength(w + ' ', font=self.f_sub) for w in ws]
        maxw = W * 0.86
        if sum(anchos) <= maxw: return [idx]
        mejor, corte = 1e9, 1
        for c in range(1, len(idx)):
            a, b = sum(anchos[:c]), sum(anchos[c:])
            if max(a, b) < mejor: mejor, corte = max(a, b), c
        return [idx[:corte], idx[corte:]]

    def subtitulo(self, k, activa):
        clave = (k, activa)
        if clave in self.cache: return self.cache[clave]
        im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        lns = self.lineas(self.g[k], d)
        alto_l = int(80 * ESC); y0 = int(250 * ESC) - alto_l * len(lns) // 2
        pad = int(22 * ESC)
        anchos = [sum(d.textlength(self.toks[i]['w'] + ' ', font=self.f_sub) for i in ln) - d.textlength(' ', font=self.f_sub) for ln in lns]
        bw = max(anchos) + 2 * pad
        banda = Image.new('RGBA', (W, H), (0, 0, 0, 0)); bd = ImageDraw.Draw(banda)
        bd.rounded_rectangle([(W - bw) / 2, y0 - pad * 0.6, (W + bw) / 2, y0 + alto_l * len(lns) + pad * 0.4], radius=int(18 * ESC), fill=(0, 0, 0, 128))
        im = Image.alpha_composite(im, banda); d = ImageDraw.Draw(im)
        pos = {}
        for li, ln in enumerate(lns):
            x = (W - anchos[li]) / 2; y = y0 + li * alto_l
            for i in ln:
                w = self.toks[i]['w']; pos[i] = (x, y, x + d.textlength(w, font=self.f_sub))
                col = (255, 255, 255, 255) if i == activa else (200, 200, 200, 235)
                d.text((x, y), w, font=self.f_sub, fill=col, stroke_width=int(3 * ESC), stroke_fill=(0, 0, 0, 200))
                x += d.textlength(w + ' ', font=self.f_sub)
        for cl in self.claves:
            if all(i in pos for i in cl):
                # una caja por línea si la clave se parte
                por_linea = {}
                for i in cl: por_linea.setdefault(pos[i][1], []).append(pos[i])
                for y, ps in por_linea.items():
                    x0, x1 = min(p[0] for p in ps), max(p[2] for p in ps)
                    col = (255, 196, 40, 255) if any(i == activa for i in cl) or activa > max(cl) else (255, 196, 40, 150)
                    d.rounded_rectangle([x0 - 8 * ESC, y - 4 * ESC, x1 + 8 * ESC, y + 72 * ESC], radius=int(10 * ESC), outline=col, width=max(3, int(5 * ESC)))
        self.cache[clave] = im
        return im

    def rotulo(self, edad):
        """Rótulo del plano 3 con entrada en «pop» (edad en s desde que aparece)."""
        k = round(min(1.0, edad / 0.25), 2)
        if ('rot', k) in self.cache: return self.cache[('rot', k)]
        base = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(base)
        lineas = ROTULO_P3.split('\n'); al = int(92 * ESC)
        anch = max(d.textlength(l, font=self.f_rot) for l in lineas); pad = int(34 * ESC)
        cy = int(1380 * ESC); y0 = cy - al * len(lineas) // 2
        d.rounded_rectangle([(W - anch) / 2 - pad, y0 - pad * 0.7, (W + anch) / 2 + pad, y0 + al * len(lineas) + pad * 0.5], radius=int(26 * ESC), fill=(196, 24, 36, 235))
        for i, l in enumerate(lineas):
            col = (255, 255, 255) if i == 0 else (255, 214, 80)
            d.text(((W - d.textlength(l, font=self.f_rot)) / 2, y0 + i * al), l, font=self.f_rot, fill=col)
        s = 0.6 + 0.4 * (1 - (1 - k) ** 3) + 0.06 * np.sin(k * np.pi)
        if abs(s - 1) > 1e-3:
            sm = base.resize((int(W * s), int(H * s)), Image.LANCZOS); out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
            cx, cyy = W / 2, cy
            out.paste(sm, (int(cx - cx * s), int(cyy - cyy * s)), sm); base = out
        if k < 1: base.putalpha(base.getchannel('A').point(lambda a: int(a * min(1, k * 1.6))))
        self.cache[('rot', k)] = base
        return base

    def capa(self, t):
        capas = []
        p3 = self.plan[3]
        if p3['ini'] + 0.3 <= t < p3['ini'] + p3['dur']: capas.append(self.rotulo(t - p3['ini'] - 0.3))
        k = self.grupo_en(t)
        if k is not None:
            act = self.g[k][0]
            for i in self.g[k]:
                if self.toks[i]['s'] <= t: act = i
            capas.append(self.subtitulo(k, act))
        return capas


# ------------------------------------------------------------------ vídeo
class LectorPlano:
    def __init__(self, ruta):
        self.p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', ruta, '-vf', f'scale={W}:{H},fps={FPS}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        self.idx, self.ultimo = -1, None

    def fotograma(self, i):
        while self.idx < i:
            b = self.p.stdout.read(W * H * 3)
            if len(b) < W * H * 3: break
            self.ultimo = np.frombuffer(b, np.uint8).reshape(H, W, 3); self.idx += 1
        return self.ultimo

    def cerrar(self):
        self.p.stdout.close(); self.p.kill()


def render_video(dir_planos, plan, graf, t_fin, salida_raw):
    n = int(round(t_fin * FPS))
    enc = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                            '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', salida_raw], stdin=subprocess.PIPE)
    lector, actual = None, None
    for k in range(n):
        t = k / FPS
        p = max(q for q in range(1, 14) if plan[q]['ini'] <= t + 1e-6)
        if p != actual:
            if lector: lector.cerrar()
            lector = LectorPlano(os.path.join(dir_planos, f'plano_{p:02d}.mp4')); actual = p
        pl = plan[p]
        src = int((pl['offset'] + (t - pl['ini']) / pl['estirar']) * FPS)
        src = min(src, DUR[p] * FPS - 1)
        fr = lector.fotograma(src)
        im = Image.fromarray(fr).convert('RGBA')
        for c in graf.capa(t): im = Image.alpha_composite(im, c)
        enc.stdin.write(np.asarray(im.convert('RGB')).tobytes())
        if k % 150 == 0: print(f'  vídeo {t:5.1f}/{t_fin:.1f} s', flush=True)
    lector.cerrar(); enc.stdin.close(); enc.wait()
    if enc.returncode: raise SystemExit('ffmpeg falló al codificar el vídeo')


# ------------------------------------------------------------------ audio
def leer_wav(ruta, sr=48000):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', ruta, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).copy()


def escribir_wav(ruta, x, sr=48000):
    d = (np.clip(x, -1, 1) * 32767).astype('<i2')
    with wave.open(ruta, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(d.tobytes())


def mezcla(audio, plan, t_env, t_fin, tmp):
    sr = 48000; voz = leer_wav(audio)
    n = int(t_fin * sr); pista = np.zeros(n, np.float32); pista[:min(n, len(voz))] = voz[:n]
    ef = np.zeros(n, np.float32)
    info = json.load(open(os.path.join(AQUI, 'efectos', 'efectos.json')))
    lat = leer_wav(os.path.join(AQUI, 'efectos', 'latido.wav')); beats = info['latido_plano9_s']
    p9 = plan[9]
    for i, b in enumerate(beats):
        a0 = int(max(0, b - 0.06) * sr); a1 = int((beats[i + 1] - 0.06) * sr) if i + 1 < len(beats) else len(lat)
        t = p9['ini'] + (b - 0.06) / p9['estirar']
        if t >= p9['ini'] + p9['dur']: break
        i0 = int(t * sr); trozo = lat[a0:a1][:max(0, int((p9['ini'] + p9['dur']) * sr) - i0)]
        ef[i0:i0 + len(trozo)] += trozo[:max(0, n - i0)] * 0.55
    clk = leer_wav(os.path.join(AQUI, 'efectos', 'click.wav')); i0 = int(t_env * sr)
    ef[i0:i0 + len(clk)] += clk[:max(0, n - i0)] * 0.45
    # silencio en planos 11–12: nada de efectos ahí
    for p in (11, 12): ef[int(plan[p]['ini'] * sr):int((plan[p]['ini'] + plan[p]['dur']) * sr)] = 0
    crudo = os.path.join(tmp, 'mezcla_cruda.wav'); escribir_wav(crudo, (pista + ef) * 0.7)
    # loudnorm en dos pasadas, con margen extra para el AAC
    r = subprocess.run(['ffmpeg', '-i', crudo, '-af', f'loudnorm=I={LUFS}:TP={TP - 0.5}:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
    m = json.loads(r[r.rindex('{'):r.rindex('}') + 1])
    final = os.path.join(tmp, 'mezcla.wav')
    sh(['ffmpeg', '-y', '-v', 'error', '-i', crudo, '-af',
        f"loudnorm=I={LUFS}:TP={TP - 0.5}:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true,"
        f"alimiter=limit={10 ** ((TP - 1.0) / 20):.4f}:level=false", '-ar', '48000', final])
    return final


def medir(ruta):
    r = subprocess.run(['ffmpeg', '-nostats', '-i', ruta, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    i = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1]); tp = float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS', r)[-1])
    return i, tp


# ------------------------------------------------------------------ portada
def portada(dir_planos, salida):
    tmp = salida + '.png'
    sh(['ffmpeg', '-y', '-v', 'error', '-ss', '1.5', '-i', os.path.join(dir_planos, 'plano_01.mp4'), '-frames:v', '1', '-vf', f'scale={W}:{H}', tmp])
    im = Image.open(tmp).convert('RGBA'); os.remove(tmp)
    tit = Image.open(os.path.join(AQUI, 'recursos', 'portada_titulo.png')).convert('RGBA')
    im = Image.alpha_composite(im, tit.resize((W, H), Image.LANCZOS))
    im.convert('RGB').save(salida, quality=93)
    im.convert('RGB').resize((1080, 1920), Image.LANCZOS).save(salida.replace('.jpg', '_1080.jpg'), quality=93)


# ------------------------------------------------------------------ principal
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('locucion'); ap.add_argument('--planos', default=os.path.join(AQUI, 'planos'))
    ap.add_argument('--salida', default=os.path.join(AQUI, 'salida')); ap.add_argument('--tiempos')
    ap.add_argument('--sin-whisper', action='store_true'); ap.add_argument('--modelo', default='small')
    a = ap.parse_args()
    os.makedirs(a.salida, exist_ok=True); tmp = os.path.join(a.salida, 'tmp'); os.makedirs(tmp, exist_ok=True)
    toks = palabras_guion(); d_voz = duracion(a.locucion)
    if a.tiempos: rec = json.load(open(a.tiempos))
    elif a.sin_whisper: rec = None
    else:
        print('Transcribiendo con faster-whisper…', flush=True); rec = whisper(a.locucion, a.modelo)
    toks = alinear(toks, rec, a.locucion)
    if rec is not None: json.dump(rec, open(os.path.join(a.salida, 'palabras_whisper.json'), 'w'), ensure_ascii=False, indent=0)
    json.dump([{k: t[k] for k in ('w', 's', 'e')} for t in toks], open(os.path.join(a.salida, 'palabras.json'), 'w'), ensure_ascii=False, indent=0)
    t_fin = max(toks[-1]['e'] + 1.2, d_voz)
    plan, t_env = plan_planos(toks, t_fin)
    plan[13]['dur'] = t_fin - plan[13]['ini']
    json.dump({'planos': plan, 'envio_s': t_env, 'duracion_s': t_fin}, open(os.path.join(a.salida, 'plan.json'), 'w'), indent=1)
    print('Planos (inicio s · dur s · estirado · congelado s):')
    for p, v in plan.items(): print(f"  P{p:02d} {v['ini']:6.2f} · {v['dur']:5.2f} · {v['estirar']:.2f} · {v['congela_s']:.2f}" + (f" · empieza en el s {v['offset']:.2f} del clip" if v['offset'] else ''))
    if t_fin > 50: print(f'AVISO: dura {t_fin:.1f} s (> 50 s del encargo)')
    graf = Grafismos(toks, plan)
    video = os.path.join(tmp, 'video.mp4'); render_video(a.planos, plan, graf, t_fin, video)
    aud = mezcla(a.locucion, plan, t_env, t_fin, tmp)
    pesado = os.path.join(a.salida, 'miel_chupete.mp4')
    sh(['ffmpeg', '-y', '-v', 'error', '-i', video, '-i', aud, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17',
        '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', pesado])
    # ligero < 10 MB: dos pasadas a la tasa justa
    obj_bits = 9.3 * 8 * 1024 * 1024; vk = int(obj_bits / t_fin / 1000) - 64 - 20
    ligero = os.path.join(a.salida, 'miel_chupete_ligero.mp4'); log = os.path.join(tmp, 'x264')
    sh(['ffmpeg', '-y', '-v', 'error', '-i', video, '-c:v', 'libx264', '-preset', 'slow', '-b:v', f'{vk}k', '-pass', '1', '-passlogfile', log, '-an', '-f', 'mp4', os.devnull])
    sh(['ffmpeg', '-y', '-v', 'error', '-i', video, '-i', aud, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-b:v', f'{vk}k', '-pass', '2',
        '-passlogfile', log, '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', '-shortest', ligero])
    portada(a.planos, os.path.join(a.salida, 'portada.jpg'))
    for r in (pesado, ligero):
        i, tp = medir(r); mb = os.path.getsize(r) / 1048576
        ok = abs(i - LUFS) <= 1.0 and tp <= TP
        print(f'{os.path.basename(r)}: {mb:.1f} MB · {i:.1f} LUFS · pico {tp:.1f} dBTP · {"OK" if ok else "REVISAR"}')
    if os.path.getsize(ligero) >= 10 * 1048576: print('AVISO: el ligero pasa de 10 MB')
    shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    main()
