# Render final por tramos reanudables (para comandos de ≤ 9 min).
# Uso: ~/.venv-bpy/bin/python render_tramo.py -- <escenas.py> <dir_salida> <presupuesto_s> [--muestras 32] [--ancho 720] [--estimacion 120] [planos…]
# Deja <dir_salida>/pNN/f0001.png… (escritura atómica), progreso.json y un fichero COMPLETO en cada plano terminado.
# Se para antes de pasar del presupuesto: relánzalo hasta que diga «hechos N/N».
import sys, os, time, json, argparse; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, _cargar
import humanos as L
T0 = time.time()
ap = argparse.ArgumentParser(); ap.add_argument('escenas'); ap.add_argument('salida'); ap.add_argument('presupuesto', type=float)
ap.add_argument('--muestras', type=int, default=32); ap.add_argument('--ancho', type=int, default=720); ap.add_argument('--estimacion', type=float, default=120.0); ap.add_argument('planos', nargs='*', type=int)
a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])
E = _cargar.escenas(a.escenas); RAIZ = os.path.abspath(a.salida); os.makedirs(RAIZ, exist_ok=True)
planos = a.planos or sorted(E.PLANOS); PROG = os.path.join(RAIZ, 'progreso.json')


def total(p): return E.DUR[p] * E.FPS


def faltan(p):
    d = os.path.join(RAIZ, 'p%02d' % p)
    return [f for f in range(1, total(p) + 1) if not os.path.exists(os.path.join(d, 'f%04d.png' % f))]


def guardar_prog(extra):
    try: pr = json.load(open(PROG))
    except Exception: pr = {}
    pr.update(extra); json.dump(pr, open(PROG, 'w'), indent=1)


t_frame, hechos, parar = a.estimacion, 0, False      # s por fotograma supuestos antes del primero
for p in planos:
    fl = faltan(p); d = os.path.join(RAIZ, 'p%02d' % p)
    if not fl:
        if os.path.isdir(d): open(os.path.join(d, 'COMPLETO'), 'w').close()
        continue
    if time.time() - T0 + 15 + t_frame > a.presupuesto: break
    L.limpiar(); E.PLANOS[p](); E.rango(p)
    sc = bpy.context.scene; L.cycles(muestras=a.muestras, ancho=a.ancho, alto=a.ancho * 16 // 9, desenfoque=True)
    os.makedirs(d, exist_ok=True)
    for f in fl:
        if time.time() - T0 + t_frame * 1.03 > a.presupuesto: parar = True; break
        t1 = time.time(); sc.frame_set(f)
        ms = [m for m in sc.timeline_markers if m.camera and m.frame <= f]        # cambio de cámara por marcadores
        if ms: sc.camera = max(ms, key=lambda m: m.frame).camera
        tmp = os.path.join(d, '_tmp_f%04d.png' % f); sc.render.filepath = tmp
        bpy.ops.render.render(write_still=True); os.replace(tmp, os.path.join(d, 'f%04d.png' % f))
        dt = time.time() - t1; t_frame = dt if hechos == 0 else 0.6 * t_frame + 0.4 * dt; hechos += 1
        print('P%02d f%04d %.1f s' % (p, f, dt), flush=True)
        guardar_prog({'p%02d' % p: {'hechos': total(p) - len(faltan(p)), 'total': total(p), 's_fotograma': round(t_frame, 1)}})
    if not faltan(p): open(os.path.join(d, 'COMPLETO'), 'w').close()
    if parar: break
tot = sum(total(p) for p in planos); quedan = sum(len(faltan(p)) for p in planos)
print('RESUMEN %d fotogramas en este tramo; hechos %d/%d; %.0f s' % (hechos, tot - quedan, tot, time.time() - T0), flush=True)
