"""Carga un módulo de escenas por ruta (debe tener PLANOS, DUR, FPS y rango(n)) con la librería del kit en el path."""
import os, sys, importlib.util
KIT = os.path.dirname(os.path.abspath(__file__))


def escenas(ruta):
    ruta = os.path.abspath(ruta)
    for p in (KIT, os.path.dirname(ruta)):
        if p not in sys.path: sys.path.insert(0, p)
    spec = importlib.util.spec_from_file_location('escenas_video', ruta)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    for k in ('PLANOS', 'DUR', 'FPS', 'rango'):
        if not hasattr(m, k): raise SystemExit(f'{ruta} no define {k}')
    return m
