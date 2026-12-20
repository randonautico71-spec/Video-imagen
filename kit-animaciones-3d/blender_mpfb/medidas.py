# Cajas envolventes (en el mundo) de las mallas de un plano en un fotograma, ya deformadas por la pose.
# Sirve para comprobar que nada atraviesa nada (bebé dentro de la cuna, manos en el objeto, etc.) sin renderizar.
# Uso: ~/.venv-bpy/bin/python medidas.py -- <escenas.py> <plano> <fotograma> [filtro_nombre …]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, _cargar
import humanos as L
a = sys.argv[sys.argv.index('--') + 1:]
E = _cargar.escenas(a[0]); n, f = int(a[1]), int(a[2]); filtros = a[3:]
L.limpiar(); E.PLANOS[n](); E.rango(n); bpy.context.scene.frame_set(f); bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
for o in sorted(bpy.data.objects, key=lambda o: o.name):
    if o.type != 'MESH' or (filtros and not any(k in o.name for k in filtros)): continue
    e = o.evaluated_get(dg); me = e.to_mesh(); ps = [o.matrix_world @ v.co for v in me.vertices]; e.to_mesh_clear()
    if not ps: continue
    r = lambda i: (round(min(p[i] for p in ps), 3), round(max(p[i] for p in ps), 3))
    print(f'{o.name:32s} x{r(0)} y{r(1)} z{r(2)}')
