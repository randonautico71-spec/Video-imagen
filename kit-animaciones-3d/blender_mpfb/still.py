# Un fotograma de control.
# Uso: ~/.venv-bpy/bin/python still.py -- <escenas.py> <plano> <fotograma> <ancho> <muestras> <salida.png> [guardar.blend]
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, _cargar
import humanos as L
a = sys.argv[sys.argv.index('--') + 1:]
E = _cargar.escenas(a[0]); n, f, w, s, out = int(a[1]), int(a[2]), int(a[3]), int(a[4]), a[5]
t0 = time.time(); L.limpiar(); E.PLANOS[n](); t1 = time.time()
L.cycles(muestras=s, ancho=w, alto=int(w * 16 / 9), desenfoque=True); E.rango(n)
sc = bpy.context.scene; sc.frame_set(f)
ms = [m for m in sc.timeline_markers if m.camera and m.frame <= f]
if ms: sc.camera = max(ms, key=lambda m: m.frame).camera
sc.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True)
print('TIEMPOS construir %.1f s, render %.1f s' % (t1 - t0, time.time() - t1))
if len(a) > 6: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a[6]))
