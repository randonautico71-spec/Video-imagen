"""Efectos sintetizados por código (sin muestras externas): latido.wav (plano 9) y click.wav (plano 13).
El latido sigue los mismos fotogramas que el corazón animado del plano 9 (cada vez más espaciado)."""
import numpy as np, wave, json, os
SR = 48000; AQUI = os.path.dirname(os.path.abspath(__file__))


def guardar(nombre, x):
    x = np.clip(x, -1, 1); d = (x * 32767).astype('<i2')
    with wave.open(os.path.join(AQUI, nombre), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(d.tobytes())


def golpe(dur, f0, f1, caida, rng):
    t = np.arange(int(SR * dur)) / SR
    fase = 2 * np.pi * np.cumsum(f0 + (f1 - f0) * t / dur) / SR
    env = (1 - np.exp(-t * 400)) * np.exp(-t * caida)
    ruido = np.convolve(rng.standard_normal(len(t)), np.ones(60) / 60, 'same') * 0.25
    return (np.sin(fase) + 0.35 * np.sin(2 * fase) + ruido) * env


def latido():
    rng = np.random.default_rng(7); fps = 30; n = 4 * fps          # plano 9: 4 s (3 + 1 extra)
    beats, f, per = [], 1, 14
    while f < n + 20:
        beats.append(f); f += per; per = int(per * 1.12) + 1
    total = np.zeros(int(SR * (n / fps + 0.6)))
    for i, b in enumerate(beats):
        t0 = (b - 1 + 2) / fps                                       # el sonido cae en el pico de escala (f+2..3)
        vol = 0.95 * (0.86 ** i)                                     # se va apagando
        for dt, f0, f1, ca, v in ((0.0, 62, 42, 18, 1.0), (0.17, 78, 50, 24, 0.7)):
            s = golpe(0.35, f0, f1, ca, rng) * vol * v; i0 = int((t0 + dt) * SR)
            if i0 < len(total): total[i0:i0 + len(s)] += s[:len(total) - i0]
    total = total[:int(SR * n / fps)]
    guardar('latido.wav', total / np.max(np.abs(total)) * 0.8)
    return [round((b + 1) / fps, 3) for b in beats if b <= n]


def click():
    rng = np.random.default_rng(3); t = np.arange(int(SR * 0.09)) / SR
    tic = np.sin(2 * np.pi * 2300 * t) * np.exp(-t * 160) * 0.6 + rng.standard_normal(len(t)) * np.exp(-t * 900) * 0.35
    t2 = np.arange(int(SR * 0.12)) / SR
    toc = np.sin(2 * np.pi * (1250 + 900 * t2 / 0.12) * t2) * np.exp(-t2 * 55) * 0.35      # «enviado» suave, hacia arriba
    x = np.zeros(int(SR * 0.3)); x[:len(tic)] += tic; i = int(0.05 * SR); x[i:i + len(toc)] += toc
    guardar('click.wav', x / np.max(np.abs(x)) * 0.8)


if __name__ == '__main__':
    b = latido(); click()
    json.dump({'latido_plano9_s': b, 'click_en_envio': 'el inicio de click.wav va en el instante del envío'}, open(os.path.join(AQUI, 'efectos.json'), 'w'), indent=1)
    print('latidos (s dentro del plano 9):', b)
