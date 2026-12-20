# Decorados y objetos: cocina, mesa, cambiador, hospital (cuna térmica, monitor, respirador), teléfono, avión de papel, lupa, esporas…
import bpy, bmesh, math, random
from mathutils import Vector
import humanos as L


def azulejo(nombre, color, junta=(0.92, 0.9, 0.86), ancho=0.15, alto=0.075, brillo=0.15):
    m = L.mat(nombre, color, rough=brillo, coat=0.4); nt = m.node_tree; p = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); com = nt.nodes.new('ShaderNodeCombineXYZ')
    # coordenadas de pared: horizontal = x+y, vertical = z
    ad = nt.nodes.new('ShaderNodeMath'); ad.operation = 'ADD'
    nt.links.new(tc.outputs['Object'], sep.inputs[0]); nt.links.new(sep.outputs['X'], ad.inputs[0]); nt.links.new(sep.outputs['Y'], ad.inputs[1])
    nt.links.new(ad.outputs[0], com.inputs['X']); nt.links.new(sep.outputs['Z'], com.inputs['Y'])
    br = nt.nodes.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = 1; br.inputs['Brick Width'].default_value = ancho; br.inputs['Row Height'].default_value = alto
    br.inputs['Mortar Size'].default_value = 0.003; br.inputs['Color1'].default_value = (*color, 1); br.inputs['Color2'].default_value = (*[c * 0.94 for c in color], 1)
    br.inputs['Mortar'].default_value = (*junta, 1); br.offset = 0.5
    bmp = nt.nodes.new('ShaderNodeBump'); bmp.inputs['Strength'].default_value = 0.4; bmp.invert = True
    nt.links.new(com.outputs[0], br.inputs['Vector']); nt.links.new(br.outputs['Color'], p.inputs['Base Color'])
    nt.links.new(br.outputs['Fac'], bmp.inputs['Height']); nt.links.new(bmp.outputs['Normal'], p.inputs['Normal'])
    return m


def cocina():
    """Cocina luminosa: suelo de baldosa, azulejo verde agua, encimera de madera, muebles blancos, ventana con macetas y mesa con mantel."""
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -0.5, 0)); s = bpy.context.object; s.scale = (5, 5, 1); bpy.ops.object.transform_apply(scale=True)
    s.data.materials.append(azulejo('baldosa', (0.85, 0.8, 0.72), ancho=0.3, alto=0.3, brillo=0.3))
    az = azulejo('azulejo', (0.45, 0.72, 0.68)); pin = L.pared_pintada((0.95, 0.9, 0.8))
    L.caja('pared_fondo', (5, 0.1, 2.7), (0, 1.55, 1.35), pin, 0)
    L.caja('alicatado', (5, 0.02, 0.7), (0, 1.49, 1.25), az, 0)
    L.caja('pared_izq', (0.1, 5, 2.7), (-2.0, -0.5, 1.35), pin, 0)
    blanco = L.mat('mueble', (0.95, 0.94, 0.9), 0.35, coat=0.3)
    L.caja('bajos', (3.4, 0.6, 0.86), (0.3, 1.2, 0.43), blanco, 0.006)
    for i in range(6):
        L.caja('puerta_bajo', (0.54, 0.01, 0.7), (-1.1 + i * 0.57, 0.895, 0.45), blanco, 0.004)
        L.cilindro('tirador_b', 0.006, 0.12, (-1.1 + i * 0.57, 0.88, 0.72), L.mat('acero', (0.8, 0.8, 0.82), 0.25, 1.0), rot=(0, math.radians(90), 0))
    L.caja('encimera', (3.5, 0.64, 0.04), (0.3, 1.18, 0.88), L.madera('encimera_m', (0.7, 0.48, 0.28), escala=4), 0.004)
    L.caja('altos', (3.4, 0.35, 0.7), (0.3, 1.33, 2.15), blanco, 0.006)
    # ventana en la pared izquierda con luz de mañana
    cielo = L.mat('cielo_coc', (0.8, 0.9, 1.0), emis=(0.85, 0.92, 1.0), emis_f=4)
    L.caja('ventana_coc', (0.02, 1.2, 1.1), (-1.94, 0.2, 1.55), cielo, 0)
    for z in (0.98, 2.12): L.caja('marco_vc', (0.1, 1.3, 0.06), (-1.93, 0.2, z), blanco, 0.004)
    for y in (-0.42, 0.2, 0.82): L.caja('marco_vc2', (0.1, 0.06, 1.2), (-1.93, y, 1.55), blanco, 0.004)
    for i, y in enumerate((-0.2, 0.25, 0.65)):
        L.cilindro('maceta', 0.07, 0.12, (-1.85, y, 1.07), L.mat('barro', (0.75, 0.38, 0.22), 0.7))
        for k in range(7):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=0.045, location=(-1.85 + random.uniform(-0.04, 0.04), y + random.uniform(-0.05, 0.05), 1.18 + random.uniform(0, 0.08)))
            h = bpy.context.object; h.scale = (1, 0.4, 1.4); h.rotation_euler = (random.uniform(0, 1), 0, random.uniform(0, 3)); h.data.materials.append(L.mat('hoja', (0.2, 0.55, 0.22), 0.5, sss=0.2))
    # objetos de encimera: hervidor, tabla, frutero
    L.cilindro('hervidor', 0.09, 0.2, (1.3, 1.2, 1.0), L.mat('hervidor', (0.85, 0.2, 0.18), 0.2, coat=1.0))
    L.caja('tabla', (0.4, 0.25, 0.02), (0.7, 1.25, 0.91), L.madera('tabla_m', (0.8, 0.6, 0.38)), 0.006)
    for k, c in enumerate(((0.95, 0.75, 0.1), (0.9, 0.35, 0.1), (0.35, 0.65, 0.2))):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.04, location=(-0.4 + k * 0.08, 1.2, 0.94)); bpy.context.object.data.materials.append(L.mat('fruta%d' % k, c, 0.35, coat=0.5))
    return blanco


def mesa(pos=(0, 0, 0), dim=(1.2, 0.8), alto=0.76, mantel=(0.95, 0.35, 0.3)):
    x, y, z = pos
    m = L.madera('mesa_m', (0.6, 0.4, 0.25), escala=5)
    L.caja('tablero', (dim[0], dim[1], 0.04), (x, y, alto - 0.02), m, 0.006)
    for sx in (-1, 1):
        for sy in (-1, 1): L.caja('pata_mesa', (0.05, 0.05, alto - 0.04), (x + sx * (dim[0] / 2 - 0.06), y + sy * (dim[1] / 2 - 0.06), (alto - 0.04) / 2), m, 0.006)
    # mantel de cuadros (vichy) más pequeño que el tablero
    vm = L.tela_punto('mantel', mantel, escala=300); nt = vm.node_tree; p = nt.nodes['Principled BSDF']
    ch = nt.nodes.new('ShaderNodeTexChecker'); ch.inputs['Scale'].default_value = 14; ch.inputs['Color1'].default_value = (*mantel, 1); ch.inputs['Color2'].default_value = (0.97, 0.95, 0.9, 1)
    nt.links.new(ch.outputs['Color'], p.inputs['Base Color'])
    L.caja('mantel', (dim[0] * 0.7, dim[1] * 0.7, 0.003), (x, y, alto + 0.0015), vm, 0)
    return alto + 0.003


def cazo_miel(pos):
    """Cazo de miel de madera (vara + cabeza ranurada)."""
    raiz = L.vacio('cazo', pos); m = L.madera('cazo_m', (0.78, 0.55, 0.32), escala=8)
    v = L.cilindro('cazo_vara', 0.005, 0.16, (0, 0, 0.1), m); v.parent = raiz
    for k in range(5):
        r = 0.018 if k % 2 == 0 else 0.013
        d = L.cilindro('cazo_disco', r, 0.008, (0, 0, -0.008 + k * 0.009), m); d.parent = raiz
    return raiz


def hilo_miel(desde, hasta, frames, n):
    """Hilo de miel cayendo: tubo fino de desde→hasta que se ondula; aparece en frames[0] y se corta en frames[1]."""
    cu = bpy.data.curves.new('hilo', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.0016; cu.bevel_resolution = 4
    sp = cu.splines.new('BEZIER'); k = 6; sp.bezier_points.add(k - 1)
    o = bpy.data.objects.new('hilo_miel', cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(L.miel_mat('miel_hilo', 25))
    for f in range(1, n + 1):
        for i, bp in enumerate(sp.bezier_points):
            t = i / (k - 1); base = Vector(desde).lerp(Vector(hasta), t)
            base.x += 0.004 * math.sin(f * 0.25 + t * 6) * t * (1 - t) * 4
            bp.co = base; bp.handle_left_type = bp.handle_right_type = 'AUTO'
            bp.keyframe_insert('co', frame=f)
        grosor = 0.0 if not (frames[0] <= f <= frames[1]) else 1.0 - 0.6 * max(0, (f - frames[1] + 10) / 10)
        cu.bevel_depth = 0.0016 * grosor + 1e-6; cu.keyframe_insert('bevel_depth', frame=f)
    return o


def cambiador(pos=(0, 0, 0)):
    x, y, z = pos; m = L.madera('comoda', (0.92, 0.88, 0.8), escala=6)
    L.caja('comoda', (1.0, 0.55, 0.9), (x, y, 0.45), m, 0.01)
    for k in range(3):
        L.caja('cajon', (0.94, 0.01, 0.26), (x, y - 0.28, 0.17 + k * 0.29), m, 0.004)
        for sx in (-0.25, 0.25): L.cilindro('pomo', 0.018, 0.025, (x + sx, y - 0.295, 0.17 + k * 0.29), L.mat('pomo', (0.4, 0.7, 0.8), 0.3), rot=(math.radians(90), 0, 0))
    col = L.caja('colchoneta', (0.75, 0.52, 0.07), (x, y, 0.935), L.mat('vinilo', (0.98, 0.85, 0.4), 0.3, coat=0.5), 0.03)
    for sx in (-1, 1): L.caja('borde', (0.06, 0.52, 0.1), (x + sx * 0.36, y, 0.97), L.mat('vinilo2', (0.98, 0.85, 0.4), 0.3, coat=0.5), 0.03)
    return 0.97


def panal(pos, abierto=True):
    """Pañal limpio desplegado (blanco, cintura con dibujos y cierres azules)."""
    x, y, z = pos; blanco = L.tela_punto('panal', (0.98, 0.98, 0.96), escala=1400)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(x, y, z)); o = bpy.context.object; o.name = 'panal'; o.scale = (0.22, 0.42, 1)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.subdivide(number_cuts=20); bpy.ops.object.mode_set(mode='OBJECT')
    for v in o.data.vertices:
        t = abs(v.co.y) / 0.21
        v.co.x *= 0.55 + 0.45 * t ** 2           # forma de reloj de arena
        v.co.z += 0.012 * (1 - t ** 2)            # acolchado central
    so = o.modifiers.new('g', 'SOLIDIFY'); so.thickness = 0.006; o.modifiers.new('s', 'SUBSURF').levels = 1
    o.data.materials.append(blanco); [setattr(p, 'use_smooth', True) for p in o.data.polygons]
    for sy in (-1, 1):
        for sx in (-1, 1): L.caja('cierre', (0.04, 0.03, 0.003), (x + sx * 0.12, y + sy * 0.18, z + 0.008), L.mat('cierre', (0.3, 0.6, 0.95), 0.4), 0.002)
    return o


def monitor(pos, rot_z=0):
    """Monitor de constantes en su pie: pantalla negra con ondas verdes y amarillas que corren."""
    x, y, z = pos; gris = L.mat('carcasa', (0.82, 0.84, 0.85), 0.4)
    raiz = L.vacio('monitor', pos)
    L.cilindro('pie_mon', 0.02, 1.2, (x, y, 0.6), L.mat('acero2', (0.8, 0.8, 0.82), 0.3, 1.0)).parent = raiz
    L.caja('caja_mon', (0.42, 0.1, 0.32), (x, y, 1.3), gris, 0.015).parent = raiz
    pant = L.caja('pantalla_mon', (0.36, 0.01, 0.25), (x, y - 0.052, 1.31), None, 0); pant.parent = raiz
    m = bpy.data.materials.new('pantalla_ecg'); m.use_nodes = True; nt = m.node_tree; nt.nodes.remove(nt.nodes['Principled BSDF'])
    em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Strength'].default_value = 3
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], sep.inputs[0])
    # tres trazos: banda en z, desplazada por una onda en x que avanza (mapping animado)
    col_final = None
    for i, (zc, color, freq) in enumerate(((0.07, (0.1, 1.0, 0.3), 40), (0.0, (1.0, 0.85, 0.1), 25), (-0.07, (0.2, 0.7, 1.0), 15))):
        w = nt.nodes.new('ShaderNodeTexWave'); w.wave_type = 'BANDS'; w.bands_direction = 'X'; w.inputs['Scale'].default_value = freq / 10; w.wave_profile = 'SAW'
        nt.links.new(mp.outputs['Vector'], w.inputs['Vector'])
        r = nt.nodes.new('ShaderNodeMath'); r.operation = 'POWER'; r.inputs[1].default_value = 8; nt.links.new(w.outputs['Fac'], r.inputs[0])
        sh = nt.nodes.new('ShaderNodeMath'); sh.operation = 'MULTIPLY_ADD'; sh.inputs[1].default_value = 0.03; sh.inputs[2].default_value = zc
        nt.links.new(r.outputs[0], sh.inputs[0])
        d = nt.nodes.new('ShaderNodeMath'); d.operation = 'SUBTRACT'; nt.links.new(sep.outputs['Z'], d.inputs[0]); nt.links.new(sh.outputs[0], d.inputs[1])
        a = nt.nodes.new('ShaderNodeMath'); a.operation = 'ABSOLUTE'; nt.links.new(d.outputs[0], a.inputs[0])
        lt = nt.nodes.new('ShaderNodeMath'); lt.operation = 'LESS_THAN'; lt.inputs[1].default_value = 0.0025; nt.links.new(a.outputs[0], lt.inputs[0])
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs['B'].default_value = (*color, 1)
        if col_final is None: mx.inputs['A'].default_value = (0.0, 0.01, 0.02, 1)
        else: nt.links.new(col_final, mx.inputs['A'])
        nt.links.new(lt.outputs[0], mx.inputs['Factor']); col_final = mx.outputs['Result']
    nt.links.new(col_final, em.inputs['Color']); nt.links.new(em.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    pant.data.materials.append(m)
    return raiz, mp


def respirador(pos):
    x, y, z = pos; gris = L.mat('resp_carcasa', (0.9, 0.91, 0.92), 0.35)
    L.caja('resp_carro', (0.45, 0.45, 0.7), (x, y, 0.42), gris, 0.02)
    L.caja('resp_pantalla', (0.3, 0.02, 0.2), (x, y - 0.23, 0.85), L.mat('resp_vidrio', (0.05, 0.25, 0.35), 0.1, emis=(0.2, 0.7, 0.9), emis_f=1.5), 0.004)
    for dx in (-0.15, 0.15):
        for dy in (-0.15, 0.15): L.cilindro('rueda', 0.035, 0.03, (x + dx, y + dy, 0.035), L.mat('goma', (0.1, 0.1, 0.1), 0.6), rot=(0, math.radians(90), 0))
    return Vector((x, y - 0.2, 0.6))


def tubo(puntos, r=0.009, color=(0.85, 0.92, 0.98)):
    cu = bpy.data.curves.new('tubo', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 4
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(puntos) - 1)
    for bp, p in zip(sp.bezier_points, puntos): bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('tubo', cu); bpy.context.scene.collection.objects.link(o)
    cu.materials.append(L.mat('tubo_m', color, 0.15, trans=0.7, ior=1.45, coat=0.5))
    return o


def cuna_hospital(pos):
    """Cuna térmica de hospital: cubeta de metacrilato transparente sobre un carro."""
    x, y, z = pos; acero = L.mat('acero3', (0.82, 0.83, 0.85), 0.3, 1.0)
    L.caja('carro', (0.5, 0.85, 0.06), (x, y, 0.62), L.mat('carro_m', (0.92, 0.93, 0.94), 0.35), 0.01)
    for dx in (-0.2, 0.2):
        for dy in (-0.36, 0.36): L.cilindro('pata_carro', 0.015, 0.6, (x + dx, y + dy, 0.31), acero)
    acr = L.mat('metacrilato', (0.95, 0.98, 1.0), 0.02, trans=1.0, ior=1.49)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, 0.8)); c = bpy.context.object; c.name = 'cubeta'; c.scale = (0.44, 0.8, 0.3); bpy.ops.object.transform_apply(scale=True)
    bm = bmesh.new(); bm.from_mesh(c.data); top = [f for f in bm.faces if f.normal.z > 0.9]; bmesh.ops.delete(bm, geom=top, context='FACES'); bm.to_mesh(c.data); bm.free()
    so = c.modifiers.new('g', 'SOLIDIFY'); so.thickness = 0.008; bv = c.modifiers.new('b', 'BEVEL'); bv.width = 0.02; bv.segments = 4
    c.data.materials.append(acr)
    L.caja('colchon_h', (0.42, 0.78, 0.05), (x, y, 0.68), L.tela_punto('sabana_h', (0.82, 0.9, 0.98), escala=700), 0.02)
    return 0.705


def hospital():
    bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, 0)); s = bpy.context.object
    vin = L.mat('vinilo_suelo', (0.62, 0.7, 0.72), 0.25, coat=0.3); L.bump_ruido(vin, 200, 0.03); s.data.materials.append(vin)
    pm = L.pared_pintada((0.78, 0.88, 0.86))
    L.caja('pared_h', (8, 0.1, 2.8), (0, 1.6, 1.4), pm, 0); L.caja('pared_h2', (0.1, 8, 2.8), (-2.2, 0, 1.4), pm, 0)
    L.caja('zocalo_h', (8, 0.02, 0.9), (0, 1.54, 0.45), L.mat('zocalo', (0.4, 0.62, 0.7), 0.3, coat=0.4), 0)
    L.caja('toma_gases', (1.2, 0.05, 0.12), (0, 1.52, 1.5), L.mat('panel_g', (0.95, 0.95, 0.95), 0.3), 0.01)
    for i, c in enumerate(((0.2, 0.6, 0.3), (0.9, 0.9, 0.9), (0.2, 0.4, 0.9))):
        L.cilindro('toma', 0.02, 0.04, (-0.3 + i * 0.3, 1.49, 1.5), L.mat('toma%d' % i, c, 0.3), rot=(math.radians(90), 0, 0))
    techo = L.luz_area('fluorescente', (0, 0.2, 2.7), (0, 0.2, 0), 220, 1.6, (0.92, 0.97, 1.0), tam_y=0.5)
    L.mundo((0.6, 0.7, 0.75), 0.3)


def telefono(pos=(0, 0, 0)):
    """Móvil genérico (sin marca): cuerpo de aluminio redondeado, cristal negro y pantalla con secuencia de imágenes."""
    raiz = L.vacio('movil_tel', pos)
    al = L.mat('aluminio', (0.75, 0.78, 0.82), 0.25, 1.0)
    c = L.caja('tel_cuerpo', (0.072, 0.0078, 0.152), (0, 0, 0), al, 0.0035); c.parent = raiz
    v = L.caja('tel_cristal', (0.0705, 0.001, 0.1505), (0, -0.0039, 0), L.mat('cristal_tel', (0.01, 0.01, 0.012), 0.02, coat=1.0), 0.003); v.parent = raiz
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -0.0046, 0), rotation=(math.radians(90), 0, 0)); p = bpy.context.object; p.name = 'tel_pantalla'
    p.scale = (0.066, 0.1435, 1); bpy.ops.object.transform_apply(scale=True); p.parent = raiz
    return raiz, p


def pantalla_secuencia(obj, primera_png, n, fuerza=1.6):
    m = bpy.data.materials.new('pantalla_tel'); m.use_nodes = True; nt = m.node_tree; nt.nodes.remove(nt.nodes['Principled BSDF'])
    img = bpy.data.images.load(primera_png); img.source = 'SEQUENCE'
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = tx.image = img
    tx.image_user.frame_duration = n; tx.image_user.frame_start = 1; tx.image_user.frame_offset = 0; tx.image_user.use_auto_refresh = True
    em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Strength'].default_value = fuerza
    nt.links.new(tx.outputs['Color'], em.inputs['Color']); nt.links.new(em.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    obj.data.materials.append(m)
    return m


def avion_papel(nombre='avion'):
    """Avión de papel doblado (malla de 6 caras con pliegue central), papel blanco con leve translucidez."""
    bm = bmesh.new()
    P = [(0, 0.12, 0), (-0.06, -0.05, 0.004), (-0.012, -0.05, 0.0), (0, -0.05, -0.018), (0.012, -0.05, 0.0), (0.06, -0.05, 0.004)]
    V = [bm.verts.new(p) for p in P]
    for a, b, c in ((0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 5)): bm.faces.new((V[a], V[b], V[c]))
    me = bpy.data.meshes.new(nombre); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(nombre, me); bpy.context.scene.collection.objects.link(o)
    so = o.modifiers.new('g', 'SOLIDIFY'); so.thickness = 0.0006
    pap = L.mat('papel', (0.97, 0.97, 0.95), 0.6, sss=0.1); L.bump_ruido(pap, 300, 0.05); o.data.materials.append(pap)
    return o


def lupa(pos):
    raiz = L.vacio('lupa', pos)
    aro = bpy.ops.mesh.primitive_torus_add(major_radius=0.05, minor_radius=0.004, location=(0, 0, 0), rotation=(math.radians(90), 0, 0))
    a = bpy.context.object; a.data.materials.append(L.mat('aro_lupa', (0.15, 0.15, 0.17), 0.3, 1.0)); a.parent = raiz
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=(0, 0, 0)); le = bpy.context.object; le.scale = (0.049, 0.006, 0.049)
    le.data.materials.append(L.mat('lente', (1, 1, 1), 0.0, trans=1.0, ior=1.5)); le.parent = raiz
    [setattr(p, 'use_smooth', True) for p in le.data.polygons]
    m = L.cilindro('mango_lupa', 0.007, 0.11, (0, 0, -0.105), L.mat('mango', (0.08, 0.08, 0.1), 0.4)); m.parent = raiz
    return raiz


def esporas(centro, radio, n=40, escala=1.0, nombre='espora', color=(0.35, 0.55, 0.2), brillo=0.0):
    """Representación de esporas (≈): pequeños bastoncillos ovalados de color verde oliva con borde claro."""
    m = L.mat(nombre + '_m', color, 0.45, sss=0.3, emis=color if brillo else None, emis_f=brillo)
    out = []
    for i in range(n):
        d = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized() * radio * random.random() ** 0.5
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.0006 * escala, location=Vector(centro) + d)
        o = bpy.context.object; o.name = nombre; o.scale = (1, 1, 2.2); o.rotation_euler = (random.uniform(0, 3), random.uniform(0, 3), 0)
        o.data.materials.append(m); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; out.append(o)
    return out
