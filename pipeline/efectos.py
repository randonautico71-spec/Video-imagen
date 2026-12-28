#!/usr/bin/env python3
"""EFECTOS DE SONIDO por sintesis (numpy/scipy). Sin ficheros externos, sin copyright, deterministas.

Son sonidos DE LO QUE SE VE (un coche que pasa, el claxon, una puerta), no musica ni transiciones.
Se declaran en meta.json y se colocan por palabra (tiempos de voz-importar) o por segundo:

  "efectos": [
    {"tipo": "motor", "t": 0.0, "dur": 5, "modo": "paso"},          # coche que pasa (doppler + paneo)
    {"tipo": "claxon", "palabra": "claxon", "dur": 2.5},              # suena al decir «claxon»
    {"tipo": "intermitente", "palabra": "warnings", "dur": 3},
    {"tipo": "puerta", "palabra": "seguros", "ocurrencia": 1, "desfase": 0.1, "vol": -8, "pan": -0.3}
  ]

  palabra    : se busca en salida/palabras.json sin tildes ni signos; "ocurrencia" elige la n-esima (1 por defecto).
  t          : segundo absoluto (en lugar de palabra).
  desfase    : segundos que se suman al instante (negativo = antes).
  dur        : duracion en s (cada tipo tiene la suya por defecto).
  vol        : dB respecto al nivel medio de la VOZ (cada tipo tiene uno por defecto, siempre por debajo de la voz);
               un valor entre 0 y 1 es un factor lineal sobre el nivel propio del efecto (0.6 = 4,4 dB por debajo de su nivel).
  pan        : -1 izquierda ... 1 derecha.
  modo       : variantes de algunos tipos (motor: paso | ralenti | arranque | interior).

Tipos: motor, claxon, frenazo, intermitente, seguros, puerta, pasos, golpe (modo choque | seco), mar, viento, lluvia, sirena, latido, tono_llamada, click, zumbido,
  pop (burbuja de papel que estalla, ~0,15 s), burbuja (glups bajo el agua; "grave": true = burbujas grandes y lentas), roce (yema sobre el cristal del movil al deslizar; "veces": [s, ...] = inicio de cada deslizamiento dentro del efecto),
  chirrido (chirrido de chapa corto, ~0,7 s: puerta que se arruga y roza tras un golpe; ponerlo 0,05 s despues del golpe).
  ventilador (soplador del climatizador del coche por las rejillas, ~4 s; modo arranca | continuo | para; suave, -18 dB bajo la voz).
burbujas (respiracion por regulador de buceo, ciclos de ~4 s), plancha (siseo y chisporroteo de aceite caliente), grifo (chorro en un lavabo, con apertura y cierre).
flecha (silbido y golpe seco al clavarse; "modo": "lluvia" = zumbido denso de muchas flechas que crece y se corta), arco (crujido al tensar y chasquido de la cuerda).
Prueba de oido de todos:  python3 pipeline/efectos.py --demo salida.wav"""
import argparse, json, re, unicodedata
from pathlib import Path
import numpy as np
from scipy.signal import butter, lfilter, sosfilt

SR = 44100


# ------------------------------------------------------------------ utilidades
def _n(d): return max(1, int(d * SR))
def _t(d): return np.arange(_n(d)) / SR


def _bp(x, lo, hi, orden=2):
    return sosfilt(butter(orden, [lo / (SR / 2), hi / (SR / 2)], 'band', output='sos'), x)


def _lp(x, f, orden=2):
    return sosfilt(butter(orden, f / (SR / 2), 'low', output='sos'), x)


def _hp(x, f, orden=2):
    return sosfilt(butter(orden, f / (SR / 2), 'high', output='sos'), x)


def _env(n, ataque, caida, sostener=None):
    """Envolvente: subida lineal, meseta (si sostener) y caida exponencial al final."""
    e = np.ones(n, np.float64); a = min(n, max(1, int(ataque * SR))); c = min(n, max(1, int(caida * SR)))
    e[:a] = np.linspace(0, 1, a)
    e[-c:] *= np.exp(-np.linspace(0, 5, c))
    return e


def _fase(f):
    """Oscilador de frecuencia variable: f puede ser un array (Hz por muestra)."""
    return 2 * np.pi * np.cumsum(f) / SR


def _norm(x, pico=0.9):
    m = np.abs(x).max()
    return x * (pico / m) if m > 0 else x


def _ruido(rng, d): return rng.standard_normal(_n(d))


def _en(x, t0, n):
    """x colocado a partir de t0 segundos dentro de un array de n muestras."""
    out = np.zeros(n); i = int(t0 * SR)
    if i < n: out[i:i + len(x)] = x[:n - i]
    return out


def _mono(x, pan=0.0):
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    return np.stack([x * l, x * r], 1)


# ------------------------------------------------------------------ sintetizadores (devuelven mono o estereo [n,2])
def motor(rng, dur=4.0, modo='paso', **_):
    """4 cilindros: explosiones a 2 por vuelta (rpm/30 Hz) con armonicos, ruido de admision y escape."""
    t = _t(dur); n = len(t); u = t / dur
    if modo == 'arranque':                                         # motor de arranque (chug) -> acelerón -> ralenti
        rpm = np.where(t < 0.7, 250.0, np.where(t < 1.1, 250 + (t - 0.7) / 0.4 * 2750, 900 + 2100 * np.exp(-(t - 1.1) / 0.4)))
    elif modo == 'ralenti':
        rpm = 850 + 25 * np.sin(2 * np.pi * 0.7 * t)
    elif modo == 'interior':                                       # dentro del coche en marcha: grave y constante
        rpm = 1900 + 120 * np.sin(2 * np.pi * 0.15 * t)
    else:                                                          # paso: se acerca, pasa y se aleja
        rpm = np.full(n, 2600.0)
    f0 = rpm / 30.0
    if modo == 'paso':                                             # doppler (~45 km/h)
        f0 = f0 * (1.06 - 0.12 / (1 + np.exp(-(u - 0.5) * 14)))
    ph = _fase(f0); x = np.zeros(n)
    for k, a in ((1, 1.0), (2, 0.7), (3, 0.45), (4, 0.3), (6, 0.18), (8, 0.1)):
        x += a * np.sin(k * ph + rng.uniform(0, 6.28))
    puls = 0.5 + 0.5 * np.sin(ph) ** 8                             # golpes de cada explosion
    x = x * (0.6 + 0.4 * puls) + 0.35 * _lp(_ruido(rng, dur), 900) * puls
    x = _lp(x, 1800 if modo != 'interior' else 500)
    if modo == 'paso':
        x = x * np.exp(-((u - 0.5) / 0.22) ** 2) * 0.9 + x * 0.1 * np.exp(-((u - 0.5) / 0.5) ** 2)
        pan = np.tanh((u - 0.5) * 5) * 0.85
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        return np.stack([_norm(x) * l, _norm(x) * r], 1) * _env(n, 0.05, 0.3)[:, None]
    return _norm(x) * _env(n, 0.15 if modo != 'arranque' else 0.01, 0.5)


def claxon(rng, dur=1.5, **_):
    """Bocina de coche: dos tonos disonantes (~420 y ~525 Hz) muy ricos en armonicos, con formante metalico."""
    t = _t(dur); n = len(t); x = np.zeros(n)
    for f in (420.0, 525.0):
        ph = _fase(f * (1 + 0.003 * np.sin(2 * np.pi * 6 * t)))
        x += np.sign(np.sin(ph)) * 0.6 + np.sin(2 * ph) * 0.2      # casi cuadrada
    x = _bp(x, 350, 4500) + 0.6 * _bp(x, 1800, 3200)
    return _norm(np.tanh(x * 1.5)) * _env(n, 0.012, 0.06)


def frenazo(rng, dur=1.4, **_):
    """Chirrido de neumaticos: tono inestable ~1 kHz + banda de ruido alta."""
    t = _t(dur); n = len(t)
    f = 950 + 140 * np.sin(2 * np.pi * 3.1 * t) + 60 * np.cumsum(rng.standard_normal(n)) / np.sqrt(SR) * 4
    x = np.sin(_fase(f)) + 0.5 * np.sin(_fase(f * 2.01)) + 0.8 * _bp(_ruido(rng, dur), 1800, 4200)
    return _norm(x) * _env(n, 0.03, 0.4) * np.linspace(1, 0.6, n)


def click(rng, dur=0.05, **_):
    t = _t(dur); x = _bp(_ruido(rng, dur), 1500, 6000) * np.exp(-t / 0.004) + 0.6 * np.sin(2 * np.pi * 2300 * t) * np.exp(-t / 0.006)
    return _norm(x)


def intermitente(rng, dur=3.0, **_):
    """Rele de los intermitentes / warnings: tic (encender) y tac (apagar) a ~1,5 Hz."""
    x = np.zeros(_n(dur)); per = 1 / 1.5
    for k in range(int(dur / per) + 1):
        for dt, f, g in ((0.0, 1.0, 1.0), (per / 2, 0.75, 0.7)):
            c = click(rng, 0.04); c = _lp(c, 4000 * f) * g; i = int((k * per + dt) * SR)
            if i < len(x): x[i:i + len(c)] += c[:len(x) - i]
    return _norm(x, 0.8)


def seguros(rng, dur=0.35, **_):
    """Cierre centralizado: golpe sordo corto + click mecanico."""
    t = _t(dur)
    golpe_ = np.sin(2 * np.pi * (110 + 80 * np.exp(-t / 0.02)) * t) * np.exp(-t / 0.05)
    x = golpe_ + 0.5 * _en(click(rng, 0.05), 0.02, len(t))
    return _norm(x)


def puerta(rng, dur=0.6, **_):
    """Puerta de coche que se cierra: golpe grave con cuerpo + pestillo."""
    t = _t(dur)
    cuerpo = _lp(_ruido(rng, dur), 260) * np.exp(-t / 0.09) * 3 + np.sin(2 * np.pi * 70 * t) * np.exp(-t / 0.12)
    pest = _en(click(rng, 0.05), 0.015, len(t)) * 0.4
    return _norm(cuerpo + pest)


def pasos(rng, dur=3.0, ritmo=1.9, **_):
    """Pasos sobre acera: golpe de talon + roce, alternando un poco el paneo."""
    out = np.zeros((_n(dur), 2)); per = 1 / ritmo
    for k in range(int(dur / per)):
        d = 0.18; t = _t(d)
        p = _lp(_ruido(rng, d), 900) * np.exp(-t / 0.03) * 2 + _bp(_ruido(rng, d), 2000, 6000) * np.exp(-t / 0.05) * 0.25
        p = _norm(p) * rng.uniform(0.75, 1.0); i = int((k * per + rng.uniform(-0.015, 0.015)) * SR)
        s = _mono(p, -0.12 if k % 2 else 0.12); i = max(0, i)
        if i < len(out): out[i:i + len(s)] += s[:len(out) - i]
    return out


def golpe(rng, dur=1.8, modo='choque', **_):
    """Choque de coches: boom grave + chapa (parciales inarmonicos) + cristales.
    modo 'seco': toque seco y sordo de un dedo que se detiene sobre el cristal de un movil (~0,3 s)."""
    t = _t(dur)
    if modo == 'seco':
        cuerpo = np.sin(2 * np.pi * (95 + 70 * np.exp(-t / 0.012)) * t) * np.exp(-t / 0.035)
        tap = _bp(_ruido(rng, dur), 900, 4500) * np.exp(-t / 0.006)
        vidrio = sum(np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t / 0.02) * a for f, a in ((1850, .12), (3170, .08)))
        return _norm(cuerpo * 1.0 + tap * 0.55 + vidrio) * _env(len(t), 0.0008, min(dur, 0.25))
    boom = np.sin(2 * np.pi * (45 + 60 * np.exp(-t / 0.05)) * t) * np.exp(-t / 0.25)
    chapa = sum(np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t / dt) * a
                for f, dt, a in ((523, .35, .5), (811, .28, .4), (1297, .2, .35), (1913, .15, .3), (2671, .12, .25)))
    ruido = _bp(_ruido(rng, dur), 300, 8000) * np.exp(-t / 0.18)
    cristal = _hp(_ruido(rng, dur), 5000) * (np.exp(-np.maximum(t - 0.08, 0) / 0.3) * (t > 0.08)) * 0.4
    return _norm(boom * 1.2 + chapa * 0.6 + ruido * 0.8 + cristal)


def roce(rng, dur=0.35, veces=None, desliz=0.28, **_):
    """Roce de la yema del dedo sobre el cristal de un movil al deslizar (scroll).
    Cada deslizamiento: friccion de piel sobre vidrio (ruido filtrado cuya intensidad y brillo siguen la velocidad del dedo,
    que sube y baja en campana), un leve chirrido agudo que tiembla y el toque blando al apoyar la yema.
    veces: lista de segundos (desde el inicio del efecto) en que empieza cada deslizamiento; sin ella, uno al principio."""
    n = _n(dur); out = np.zeros(n); veces = [0.0] if not veces else [float(v) for v in veces]
    for k, v0 in enumerate(veces):
        d = desliz * rng.uniform(.85, 1.15); t = _t(d); u = t / d
        vel = np.sin(np.pi * np.clip(u, 0, 1)) ** 1.5                       # velocidad del dedo (campana)
        base = _ruido(rng, d)
        friccion = _bp(base, 700, 3800) * 0.6 + _bp(base, 3800, 9000) * 0.25 * vel
        rugo = 1 + 0.35 * _lp(_ruido(rng, d), 60)                           # textura irregular de la piel
        f0 = 2400 + 900 * vel + rng.uniform(-150, 150)
        chirrido = np.sin(_fase(f0 + 120 * np.sin(2 * np.pi * 37 * t))) * 0.05 * vel ** 2
        apoyo = _bp(_ruido(rng, d), 150, 900) * np.exp(-t / 0.012) * 0.35
        x = (friccion * rugo * vel + chirrido + apoyo) * rng.uniform(.8, 1.0)
        out += _en(x * np.hanning(len(x)) ** .2, v0, n)
    return _norm(out)


def pop(rng, dur=0.15, **_):
    """Pop de una burbuja de papel que estalla: chasquido seco de papel (ruido brillante muy corto), un golpe sordo
    de aire con caida rapida de tono y un leve crujido de papel que se rasga al final. Corto (~0,15 s)."""
    t = _t(dur)
    chasquido = _bp(_ruido(rng, dur), 1800, 9000) * np.exp(-t / 0.004)
    aire = np.sin(_fase(260 * np.exp(-t / 0.018) + 90)) * np.exp(-t / 0.03)
    papel = _bp(_ruido(rng, dur), 2500, 7000) * (np.abs(_lp(_ruido(rng, dur), 400)) > 0.9) * np.exp(-np.maximum(t - 0.01, 0) / 0.04) * (t > 0.01) * 0.6
    return _norm(chasquido * 0.9 + aire * 0.7 + papel) * _env(len(t), 0.0005, dur * 0.6)


def burbuja(rng, dur=1.2, grave=False, **_):
    """Burbujas bajo el agua: «glups» resonantes (frecuencia de Minnaert: cuanto mayor la burbuja, mas grave) que suben
    de tono al despegarse, agrupados al principio y espaciandose, sobre un rumor sordo de agua (paso bajo).
    grave=True: menos burbujas, mas grandes y lentas (un gas que se queda y se expande)."""
    t = _t(dur); n = len(t); x = np.zeros(n)
    k = int(dur * (4 if grave else 11)) + 2
    for j in range(k):
        t0 = dur * 0.75 * (rng.beta(1.2, 2.4) if j else 0.0)
        f0 = rng.uniform(110, 240) if grave else rng.uniform(320, 950)
        L = rng.uniform(0.14, 0.3) if grave else rng.uniform(0.035, 0.11)
        if j == 0: f0, L = f0 * 0.7, L * 1.6                       # el primer glup, el mas grande
        i0 = int(t0 * SR); m = min(n - i0, int(L * SR))
        if m <= 8: continue
        tau = np.arange(m) / SR
        f = f0 * (1 + (0.9 if grave else 1.6) * tau / L)              # sube de tono al despegarse
        a = np.sin(np.pi * np.minimum(tau / 0.004, 1) / 2) * np.exp(-tau / (L / 3)) * rng.uniform(0.5, 1.0)
        x[i0:i0 + m] += np.sin(_fase(f)) * a
    rumor = _lp(_ruido(rng, dur), 160 if grave else 320) * (0.09 if grave else 0.14)
    return _norm(_lp(x, 2600 if grave else 4200) + rumor) * _env(n, 0.01, dur * 0.35)


def mar(rng, dur=8.0, **_):
    """Olas: ruido rosa filtrado con oleadas cada ~5-7 s (estereo decorrelado)."""
    t = _t(dur); out = []
    for lado in range(2):
        r = _ruido(rng, dur); rosa = lfilter([0.05, -0.04], [1, -0.97], r)
        ola = sum(np.clip(np.sin(2 * np.pi * (t / per) + ph), 0, 1) ** 2 for per, ph in ((6.3, 0.0 + lado * .4), (5.1, 2.1)))
        m = np.clip(ola / 2, 0, 1)                                   # rompiente: mas agudos en la cresta
        out.append((_lp(rosa, 600) * (1 - m) + _lp(rosa, 2100) * m) * (0.25 + ola))
    x = np.stack(out, 1); return _norm(x) * _env(len(t), 1.0, 1.5)[:, None]


def viento(rng, dur=6.0, **_):
    t = _t(dur); out = []
    for lado in range(2):
        r = _ruido(rng, dur); mod = 0.5 + 0.5 * np.sin(2 * np.pi * 0.17 * t + lado) * np.sin(2 * np.pi * 0.05 * t + 1)
        out.append(_bp(r, 250, 900) * (0.3 + mod) + 0.3 * _bp(r, 900, 1600) * mod ** 2)
    return _norm(np.stack(out, 1)) * _env(len(t), 1.0, 1.5)[:, None]


def lluvia(rng, dur=6.0, **_):
    out = []
    for _l in range(2):
        r = _ruido(rng, dur); gotas = (rng.random(len(r)) > 0.9985) * rng.standard_normal(len(r)) * 6
        out.append(_bp(r, 800, 7000) * 0.5 + _bp(gotas, 1500, 6000))
    return _norm(np.stack(out, 1)) * _env(_n(dur), 0.8, 1.2)[:, None]


def sirena(rng, dur=4.0, **_):
    """Sirena de dos tonos (emergencias), alternando cada 0,5 s, con algo de distancia."""
    t = _t(dur); f = np.where((t // 0.5) % 2 == 0, 650.0, 870.0); f = _lp(f, 40, 1)
    x = np.sign(np.sin(_fase(f))) * 0.5 + np.sin(_fase(f)) * 0.5
    return _norm(_bp(x, 400, 3500)) * _env(len(t), 0.3, 0.6)


def latido(rng, dur=4.0, lpm=72, **_):
    out = np.zeros(_n(dur)); per = 60 / lpm
    for k in range(int(dur / per) + 1):
        for dt, g in ((0, 1.0), (0.28, 0.7)):
            d = 0.25; t = _t(d); s = np.sin(2 * np.pi * (55 + 30 * np.exp(-t / 0.03)) * t) * np.exp(-t / 0.06) * g
            i = int((k * per + dt) * SR)
            if i < len(out): out[i:i + len(s)] += s[:len(out) - i]
    return _norm(out)


def tono_llamada(rng, dur=4.5, **_):
    """Tono de llamada (425 Hz; 1,5 s sonando y 3 s de silencio) como se oye en un manos libres."""
    t = _t(dur); x = np.sin(2 * np.pi * 425 * t) * ((t % 4.5) < 1.5)
    x = _bp(x + 0.1 * np.sin(2 * np.pi * 850 * t) * ((t % 4.5) < 1.5), 300, 3400)
    return _norm(x) * _env(len(t), 0.01, 0.05)


def zumbido(rng, dur=1.5, **_):
    """Mosquito que pasa cerca del oido: aleteo de ~560 Hz (hembra de Aedes, 450-650 Hz) rico en armonicos, con jitter de
    aleteo, efecto doppler (agudo al acercarse, grave al alejarse), volumen por distancia y paneo de izquierda a derecha."""
    t = _t(dur); u = t / dur
    dist = 0.25 + 3.0 * (u - 0.55) ** 2                                   # distancia relativa: minima hacia el 55 %
    vrad = np.gradient(dist, t)                                           # velocidad radial (unidades/s) -> doppler
    jit = _lp(rng.standard_normal(len(t)), 9, 1); jit = jit / (np.abs(jit).max() + 1e-9)
    f0 = 560 * (1 - 0.09 * np.tanh(vrad / 2.0)) * (1 + 0.025 * jit + 0.012 * np.sin(2 * np.pi * 7.5 * t))
    ph = _fase(f0); x = np.zeros(len(t))
    for k, g in ((1, 1.0), (2, 0.55), (3, 0.42), (4, 0.25), (5, 0.18), (6, 0.1), (7, 0.07), (8, 0.04)):
        x += g * np.sin(k * ph + rng.random() * 6.28)
    x = _hp(x, 300) + 0.04 * _bp(rng.standard_normal(len(t)), 2500, 8000)   # siseo fino de las alas
    amp = 1 / dist ** 1.25; amp = amp / amp.max()
    trem = 1 + 0.18 * np.sin(2 * np.pi * 23 * t + 2 * np.sin(2 * np.pi * 3.1 * t))   # batido irregular
    x = x * amp * trem * _env(len(t), 0.08, 0.25)
    pan = np.clip(-0.9 + 1.8 * u + 0.15 * np.sin(2 * np.pi * 1.3 * t), -1, 1)          # pasa de izquierda a derecha
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    # retraso interaural (hasta 0,5 ms) para que el paso se sienta dentro de la cabeza
    d = (pan * 0.0005 * SR).astype(int); idx = np.arange(len(t)); xl = x[np.clip(idx + np.maximum(d, 0), 0, len(t) - 1)]; xr = x[np.clip(idx - np.minimum(d, 0), 0, len(t) - 1)]
    return _norm(np.stack([xl * l, xr * r], 1))


def _reson(x, f, q):
    """Resonador de dos polos (modo de vibracion de una chapa) a f Hz con factor de calidad q."""
    r = np.exp(-np.pi * f / (q * SR)); w = 2 * np.pi * f / SR
    return lfilter([1 - r], [1, -2 * r * np.cos(w), r * r], x)


def chirrido(rng, dur=0.7, **_):
    """Chirrido de chapa: la puerta de un coche arrugandose y rozando contra otra carroceria tras un golpe (corto, ~0,7 s).
    Friccion de adherencia-deslizamiento (stick-slip): tren de pulsos irregulares a 90-160 Hz que excita los modos de la chapa
    (resonadores inarmonicos de 0,6 a 4,7 kHz) y se frena al final; un chillido agudo inestable que baja de tono; crujidos
    sueltos de pliegue (chasquidos metalicos); y un gemido grave de la chapa al doblarse. Sin cristales (eso es el golpe)."""
    t = _t(dur); n = len(t); u = t / dur
    vel = np.clip(1 - u, 0, 1) ** 0.7 * np.minimum(1, t / 0.02)                 # velocidad del roce: arranca en seco y se frena
    fsl = (90 + 70 * vel) * (1 + 0.12 * _lp(rng.standard_normal(n), 30) * 6)       # frecuencia de los saltos stick-slip
    ph = np.cumsum(fsl) / SR; pulsos = np.diff(np.floor(ph), prepend=0) > 0
    exc = pulsos * rng.uniform(.4, 1, n) + 0.15 * _ruido(rng, dur) * vel
    modos = ((640, 22, .5), (1130, 30, .6), (1710, 40, .55), (2390, 45, .45), (3170, 55, .35), (4650, 60, .2))
    chapa = sum(a * _reson(exc, f * rng.uniform(.97, 1.03), q) for f, q, a in modos) * vel
    f0 = (1900 - 700 * u + 180 * _lp(rng.standard_normal(n), 12) * 8) * (1 + 0.02 * np.sin(2 * np.pi * 31 * t))
    chillido = (np.sin(_fase(f0)) + 0.35 * np.sin(_fase(f0 * 2.13))) * 0.22 * vel ** 1.5 * (0.6 + 0.4 * np.sin(2 * np.pi * 9 * t) ** 2)
    cruj = np.zeros(n)
    for _k in range(int(9 + 6 * dur)):
        i = int(rng.uniform(0, 0.8) * n); d = int(0.012 * SR); e = _ruido(rng, 0.012) * np.exp(-np.arange(d) / (0.0025 * SR))
        cruj[i:i + d] += e[:max(0, min(d, n - i))] * rng.uniform(.3, 1) * (1 - i / n)
    cruj = _reson(cruj, rng.uniform(2000, 2600), 18) + 0.6 * _reson(cruj, rng.uniform(3300, 3900), 25)
    gemido = _reson(_ruido(rng, dur) * vel, 210 + 60 * rng.random(), 35) * 0.5 + 0.2 * np.sin(_fase(170 - 50 * u)) * vel
    x = _hp(chapa, 300) * 1.0 + chillido + cruj * 0.5 + gemido * 0.6
    return _norm(np.tanh(_norm(x) * 1.6)) * _env(n, 0.004, 0.18)


def ventilador(rng, dur=4.0, modo='arranca', **_):
    """Ventilador del climatizador de un coche (soplador centrifugo bajo el salpicadero) soplando aire por las rejillas.
    Soplo de banda ancha (aire que sale por las lamas: ruido rosa filtrado 180-5000 Hz con una joroba hacia 700 Hz), el tono de paso
    de las palas (rueda de ~34 alabes a ~38 vueltas/s = ~1,3 kHz, muy suave y algo inestable), el zumbido del motor electrico (~2x la
    rotacion) y un leve batido lento del caudal. modo: arranca (sube de vueltas en ~0,6 s, por defecto) | continuo | para (baja al final)."""
    t = _t(dur); n = len(t); u = t / dur
    if modo == 'continuo': vel = np.ones(n)
    elif modo == 'para': vel = np.clip(1 - np.maximum(0, t - (dur - 0.9)) / 0.9, 0, 1) ** 1.5
    else: vel = 1 - np.exp(-t / 0.22)
    vel = vel * (1 + 0.025 * _lp(rng.standard_normal(n), 3) * 12)                          # pequeñas variaciones de vueltas
    out = []
    for lado in range(2):
        r = _ruido(rng, dur); rosa = _lp(r, 1200) * 1.4 + _lp(r, 300) * 0.8 + _lp(r, 4000) * 0.2       # aproximacion a ruido rosa
        soplo = _bp(rosa, 180, 5000) * 0.7 + _bp(rosa, 450, 1100) * 0.6 + _bp(r, 3500, 9000) * 0.05
        soplo *= (0.35 + 0.65 * vel ** 2) * (1 + 0.08 * np.sin(2 * np.pi * (0.7 + 0.2 * lado) * t + lado))
        frot = 38 * vel; bpf = 34 * frot
        palas = (np.sin(_fase(bpf)) * 0.05 + np.sin(_fase(bpf * 2)) * 0.015) * vel ** 2 * (1 + 0.3 * _lp(rng.standard_normal(n), 20) * 5)
        motor = (np.sin(_fase(2 * frot * 3.7)) * 0.02 + np.sin(_fase(2 * frot * 7.4)) * 0.008) * vel
        out.append(_norm(soplo) * 0.85 + palas + motor)
    return _norm(np.stack(out, 1)) * _env(n, 0.03, 0.35)[:, None]


def burbujas(rng, dur=8.0, **_):
    """Respiracion por regulador de buceo en ciclos de ~4 s: inspiracion (soplo con un silbido suave) y espiracion
    (racimo de burbujas graves que suben, con borboteo de fondo)."""
    t = _t(dur); n = len(t); x = np.zeros(n)
    for c in range(int(dur / 4.0) + 1):
        base = c * 4.0 + 0.1
        d = 1.35; ti = _t(d); env = np.clip(ti / 0.25, 0, 1) * np.clip((d - ti) / 0.3, 0, 1)
        soplo = _bp(_ruido(rng, d), 900, 3800) * 0.22 + _bp(_ruido(rng, d), 1650, 1850) * 0.35
        soplo += 0.025 * np.sin(_fase(1750 + 90 * np.sin(2 * np.pi * 3.1 * ti)))
        i = int(base * SR)
        if i < n: x[i:i + len(ti)] += (soplo * env)[:n - i]
        d = 1.9; te = _t(d); env = np.clip(te / 0.12, 0, 1) * np.clip((d - te) / 0.7, 0, 1)
        borboteo = _lp(_ruido(rng, d), 420) * (0.55 + 0.45 * _lp(rng.standard_normal(len(te)), 14) * 8) * 0.9 * env
        i = int((base + 1.75) * SR)
        if i < n: x[i:i + len(te)] += borboteo[:n - i]
        for _k in range(70):                                        # burbujas sueltas: tono que sube y se apaga
            t0 = base + 1.75 + rng.random() ** 1.3 * 1.7; db = 0.03 + rng.random() * 0.07; tb = _t(db)
            f = (130 + rng.random() ** 2 * 520) * (1 + 0.9 * tb / db)
            b = np.sin(_fase(f)) * np.sin(np.pi * tb / db) ** 1.5 * (0.12 + rng.random() * 0.33)
            i = int(t0 * SR)
            if i < n: x[i:i + len(b)] += b[:n - i]
    return _norm(x) * _env(n, 0.02, 0.3)


def plancha(rng, dur=3.0, **_):
    """Filete en una plancha con aceite muy caliente: siseo fuerte al ponerlo y chisporroteo sostenido."""
    t = _t(dur); n = len(t)
    cuerpo = _bp(_ruido(rng, dur), 2200, 9500) * (0.55 + 0.45 * np.clip(_lp(rng.standard_normal(n), 25) * 6, -1, 1)) * 0.5
    golpe_ini = _hp(_ruido(rng, dur), 1800) * np.exp(-t / 0.22) * 1.3
    chispas = np.zeros(n)
    for _k in range(int(dur * 55)):
        d = 0.002 + rng.random() * 0.006; tc = _t(d); i = int(rng.random() * (n - len(tc) - 1))
        chispas[i:i + len(tc)] += rng.standard_normal(len(tc)) * np.exp(-tc / (d * 0.3)) * rng.random() ** 2 * 3.5
    x = cuerpo + golpe_ini + _bp(chispas, 1200, 10000) + _lp(_ruido(rng, dur), 700) * 0.08
    return _norm(x) * _env(n, 0.01, dur * 0.3)


def grifo(rng, dur=3.0, **_):
    """Chorro de agua de grifo sobre un lavabo: se abre, corre (con gotas y resonancia de la pila) y se cierra."""
    t = _t(dur); n = len(t)
    abre = np.clip(t / 0.35, 0, 1) ** 1.5; cierra = np.clip((dur - t) / 0.45, 0, 1) ** 1.5; caudal = abre * cierra
    r = _ruido(rng, dur)
    chorro = _bp(r, 700, 6500) * 0.45 + _bp(r, 2500, 9000) * 0.15 * caudal + _bp(_ruido(rng, dur), 320, 900) * 0.35
    chorro *= 1 + 0.18 * np.clip(_lp(rng.standard_normal(n), 11) * 9, -1, 1)
    gotas = np.zeros(n)
    for _k in range(int(dur * 70)):
        d = 0.008 + rng.random() * 0.02; tg = _t(d); i = int(rng.random() * (n - len(tg) - 1))
        f = (600 + rng.random() * 1900) * (1 + 0.6 * tg / d)
        gotas[i:i + len(tg)] += np.sin(_fase(f)) * np.exp(-tg / (d * 0.35)) * rng.random() * 0.22 * caudal[i]
    x = chorro * caudal + gotas
    for t0 in (dur - 0.16, dur - 0.05):                              # dos gotas al cerrar
        d = 0.04; tg = _t(d); i = max(0, int(t0 * SR)); g = np.sin(_fase(900 * (1 + tg / d))) * np.exp(-tg / 0.012) * 0.5
        x[i:i + len(g)] += g[:n - i]
    return _norm(x) * _env(n, 0.005, 0.03)


def flecha(rng, dur=0.9, modo='una', **_):
    """Flecha: silbido que corta el aire (0,5 s) y golpe seco al clavarse con vibracion de la madera.
    modo 'lluvia': zumbido denso de muchas flechas que crece y se corta, sin golpes sueltos."""
    t = _t(dur); n = len(t)
    if modo == 'lluvia':
        x = np.zeros(n)
        for _k in range(int(dur * 130)):
            d = 0.12 + rng.random() * 0.22; tg = _t(d); m = len(tg)
            f = 700 + rng.random() * 2600
            g = _bp(rng.standard_normal(m), f * 0.75, f * 1.3) * np.sin(np.pi * tg / d) ** 2
            i = int(rng.random() ** 0.55 * max(1, n - m - 1)); g = g[:n - i]
            x[i:i + len(g)] += g * (0.3 + rng.random())
        x += _bp(_ruido(rng, dur), 180, 700) * 0.5
        sube = (t / dur) ** 1.8
        return _norm(x * sube) * _env(n, 0.02, 0.03)
    vuelo = min(0.5, dur * 0.6); m = _n(vuelo); u = np.linspace(0, 1, m); r = rng.standard_normal(m)
    silbido = np.zeros(m); paso = max(1, m // 24)
    for i in range(0, m, paso):                                       # barrido de tono por tramos solapados
        f = 3600 - 2200 * u[i]; a = max(0, i - paso); b = min(m, i + 2 * paso)
        silbido[a:b] += _bp(r[a:b], f * 0.85, f * 1.18) * np.hanning(b - a)
    silbido *= u ** 1.5 * np.clip((1 - u) / 0.04, 0, 1)
    x = np.zeros(n); x[:m] += _norm(silbido, 0.45)
    tg = _t(dur - vuelo); k = len(tg)
    golpe_ = np.sin(_fase(150 - 70 * np.clip(tg / 0.08, 0, 1))) * np.exp(-tg / 0.035) + _lp(rng.standard_normal(k), 1400) * np.exp(-tg / 0.012) * 1.6
    vib = np.sin(2 * np.pi * 215 * tg) * (0.55 + 0.45 * np.sin(2 * np.pi * 17 * tg)) * np.exp(-tg / 0.09) * 0.35
    x[m:m + k] += (golpe_ + vib)[:n - m]
    return _norm(x) * _env(n, 0.005, 0.02)


def arco(rng, dur=0.8, **_):
    """Arco: crujido de madera y cuerda al tensar (0,6 s) y chasquido de la cuerda al soltar."""
    t = _t(dur); n = len(t); tensa = min(0.6, dur * 0.75); m = _n(tensa)
    x = np.zeros(n); tc = 0.0
    while tc < tensa - 0.02:                                          # crujidos cada vez mas juntos y agudos
        u = tc / tensa; tg = _t(0.018); f = 260 + 500 * u + rng.random() * 160; i = int(tc * SR)
        g = (np.sin(2 * np.pi * f * tg) + 0.6 * rng.standard_normal(len(tg))) * np.exp(-tg / 0.004) * (0.12 + 0.3 * u)
        x[i:i + len(g)] += g[:n - i]; tc += 0.055 - 0.035 * u + rng.random() * 0.012
    x[:m] += _bp(rng.standard_normal(m), 300, 900) * np.linspace(0, 0.07, m)
    ts = _t(dur - tensa); k = len(ts)
    cuerda = sum(np.sin(2 * np.pi * f * ts * (1 + 0.04 * np.exp(-ts / 0.02))) * a for f, a in ((118, 1.0), (236, 0.55), (355, 0.3), (590, 0.15))) * np.exp(-ts / 0.055)
    cuerda += _hp(rng.standard_normal(k), 1800) * np.exp(-ts / 0.006) * 1.4
    x[m:m + k] += cuerda[:n - m]
    return _norm(x) * _env(n, 0.003, 0.02)


TIPOS = {   # nombre: (funcion, duracion por defecto, dB respecto a la voz por defecto)
    'motor': (motor, 4.0, -12), 'claxon': (claxon, 1.5, -6), 'frenazo': (frenazo, 1.4, -9), 'intermitente': (intermitente, 3.0, -14),
    'seguros': (seguros, 0.35, -10), 'puerta': (puerta, 0.6, -9), 'pasos': (pasos, 3.0, -14), 'golpe': (golpe, 1.8, -6),
    'mar': (mar, 8.0, -18), 'viento': (viento, 6.0, -20), 'lluvia': (lluvia, 6.0, -20), 'sirena': (sirena, 4.0, -12),
    'latido': (latido, 4.0, -10), 'tono_llamada': (tono_llamada, 4.5, -14), 'click': (click, 0.05, -12), 'zumbido': (zumbido, 1.5, -12),
    'roce': (roce, 0.35, -16), 'pop': (pop, 0.15, -12), 'burbuja': (burbuja, 1.2, -14),
    'chirrido': (chirrido, 0.7, -10), 'ventilador': (ventilador, 4.0, -18),
    'burbujas': (burbujas, 8.0, -16), 'plancha': (plancha, 3.0, -12), 'grifo': (grifo, 3.0, -13),
    'flecha': (flecha, 0.9, -8), 'arco': (arco, 0.8, -10)}


def sintetizar(tipo, rng, dur=None, **op):
    if tipo not in TIPOS: raise SystemExit(f'Efecto desconocido: {tipo}. Hay: {", ".join(TIPOS)}')
    f, d0, _ = TIPOS[tipo]
    x = np.asarray(f(rng, dur=float(dur or d0), **op), np.float64)
    if x.ndim == 1: x = _mono(x, float(op.get('pan', 0)))
    elif op.get('pan'): x = x * np.array([1 - max(0, op['pan']), 1 + min(0, op['pan'])])
    return x


# ------------------------------------------------------------------ colocacion en la linea de tiempo
def _norm_palabra(w):
    w = unicodedata.normalize('NFD', w.lower()); w = ''.join(c for c in w if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9ñ]', '', w)


def instante(ef, palabras):
    if 'palabra' in ef:
        objetivo = _norm_palabra(ef['palabra']); n = int(ef.get('ocurrencia', 1))
        hits = [w['ini'] for w in palabras if _norm_palabra(w['t']) == objetivo]
        if len(hits) < n:
            raise SystemExit(f'Efecto {ef.get("tipo")}: la palabra «{ef["palabra"]}» aparece {len(hits)} veces en la locucion (pedida la {n}.ª)')
        t = hits[n - 1]
    elif 't' in ef: t = float(ef['t'])
    else: raise SystemExit(f'Efecto {ef.get("tipo")}: falta "palabra" o "t"')
    return max(0.0, t + float(ef.get('desfase', 0)))


def nivel_voz(voz):
    """RMS de la voz solo en los tramos con habla (ventanas de 50 ms por encima de -40 dB del pico)."""
    v = voz if voz.ndim == 1 else voz.mean(1); w = int(0.05 * SR); k = len(v) // w
    if k == 0: return 0.1
    r = np.sqrt((v[:k * w].reshape(k, w) ** 2).mean(1)); umbral = r.max() * 0.01
    return float(np.sqrt((r[r > umbral] ** 2).mean())) if (r > umbral).any() else 0.1


def pista(efectos, palabras, duracion, ref_rms, semilla=1):
    """Pista estereo de efectos con cada uno a su nivel relativo a la voz. Devuelve (audio [n,2], informe)."""
    n = _n(duracion); out = np.zeros((n, 2)); informe = []
    for k, ef in enumerate(efectos):
        rng = np.random.default_rng(semilla * 1000 + k)
        op = {c: v for c, v in ef.items() if c not in ('tipo', 'palabra', 't', 'ocurrencia', 'desfase', 'vol', 'dur')}
        x = sintetizar(ef['tipo'], rng, ef.get('dur'), **op)
        rms = np.sqrt((x ** 2).mean()) or 1.0
        vol = float(ef.get('vol', TIPOS[ef['tipo']][2]))
        if 0 < vol <= 1: vol = TIPOS[ef['tipo']][2] + 20 * np.log10(vol)   # 0..1 = factor lineal sobre el nivel propio del efecto (0,6 = 4,4 dB menos)
        x = x * (ref_rms * 10 ** (vol / 20) / rms)
        t0 = instante(ef, palabras); i = int(t0 * SR)
        if i < n: out[i:i + len(x)] += x[:n - i]
        informe.append(f'{ef["tipo"]} en {t0:.2f} s ({len(x) / SR:.1f} s, {vol:+.0f} dB vs voz)')
    pico = np.abs(out).max()
    if pico > 0.98: out *= 0.98 / pico
    return out.astype(np.float32), informe


def guardar(st, ruta):
    from scipy.io import wavfile
    wavfile.write(ruta, SR, (np.clip(st, -1, 1) * 32767).astype('<i2'))


def demo(ruta):
    """Todos los efectos seguidos, con 0,6 s de silencio entre ellos, para escucharlos."""
    rng = np.random.default_rng(1); trozos = []
    for nombre, (_, d0, _) in TIPOS.items():
        modos = ('paso', 'arranque', 'ralenti', 'interior') if nombre == 'motor' else ('arranca', 'para') if nombre == 'ventilador' else (None,)
        for m in modos:
            x = sintetizar(nombre, rng, **({'modo': m} if m else {})); trozos += [_norm(x, 0.7), np.zeros((int(0.6 * SR), 2))]
            print(f'{nombre}{" (" + m + ")" if m else ""}: {len(x) / SR:.1f} s')
    guardar(np.concatenate(trozos), ruta)


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--demo', metavar='SALIDA.wav', help='escribe todos los efectos seguidos para oirlos')
    ap.add_argument('--tipo', help='escribe un solo efecto'); ap.add_argument('--dur', type=float); ap.add_argument('--modo')
    ap.add_argument('--grave', action='store_true', help='variante grave (burbuja)')
    ap.add_argument('salida', nargs='?')
    a = ap.parse_args()
    if a.demo: demo(a.demo)
    elif a.tipo and a.salida:
        guardar(_norm(sintetizar(a.tipo, np.random.default_rng(1), a.dur, **({'modo': a.modo} if a.modo else {}), **({'grave': True} if a.grave else {})), 0.8), a.salida)
    else: ap.print_help()
