# Escenas de «Miel en el chupete»: un constructor por plano. Cada uno deja la escena lista y animada (fotograma 1..N).
import bpy, math, random
from mathutils import Vector, Euler
import os
import humanos as L
AQUI = os.path.dirname(os.path.abspath(__file__))

FPS = 30
DUR = {1: 3, 2: 5, 3: 4, 4: 4, 5: 4, 6: 4, 7: 5, 8: 5, 9: 4, 10: 4, 11: 5, 12: 4, 13: 7}   # s (incluye 1 s extra al final)
ENVIO_P13 = 96          # fotograma de plano_13 en que se pulsa «enviar»


def rango(n):
    sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = DUR[n] * FPS; sc.render.fps = FPS
    return sc.frame_end


def cam_mov(c, claves, lente=None):
    """claves: [(frame, pos, mira)]; la cámara siempre se mueve. Mira con «Track To» a un vacío (sin saltos de ángulo)."""
    obj = bpy.data.objects.get('mira_' + c.name) or L.vacio('mira_' + c.name)
    if not any(k.type == 'TRACK_TO' for k in c.constraints):
        t = c.constraints.new('TRACK_TO'); t.target = obj; t.track_axis = 'TRACK_NEGATIVE_Z'; t.up_axis = 'UP_Y'
    for f, p, m in claves:
        c.location = p; c.keyframe_insert('location', frame=f)
        obj.location = m; obj.keyframe_insert('location', frame=f)
    if lente:
        for f, v in lente: c.data.lens = v; c.data.keyframe_insert('lens', frame=f)


def energia(luz_obj, claves):
    for f, e in claves: luz_obj.data.energy = e; luz_obj.data.keyframe_insert('energy', frame=f)


def color_luz(luz_obj, claves):
    for f, c in claves: luz_obj.data.color = c; luz_obj.data.keyframe_insert('color', frame=f)


# ------------------------------------------------------------------ cuarto del bebé
CUNA = (0.0, 0.0, 0.0)


def cuarto_bebe(noche=False):
    L.cuarto(x0=-1.7, x1=1.7, y0=-2.6, y1=1.3, color_pared=(0.72, 0.82, 0.74))
    cuna, zc = L.cuna(CUNA, color_sabana=(0.97, 0.96, 0.93))
    L.movil((0.0, 0.45, 1.32))
    mes, lamp, tarro = L.mesilla((-0.75, 0.62, 0), con_tarro=True)
    # alfombra redonda y peluche para dar vida y color
    alf = L.cilindro('alfombra', 0.9, 0.012, (0.4, -1.1, 0.006), L.tela_punto('alfombra', (0.95, 0.62, 0.45), escala=120), v=64)
    osito = peluche((0.95, 0.95, 0.0))
    # cuadro en la pared
    L.caja('cuadro', (0.5, 0.025, 0.38), (0.5, 1.27, 1.55), L.mat('marco', (0.95, 0.93, 0.9), 0.4), 0.006)
    L.caja('lamina', (0.42, 0.01, 0.3), (0.5, 1.255, 1.55), L.mat('lamina', (0.98, 0.8, 0.35), 0.8), 0)
    L.caja('estante', (0.8, 0.2, 0.025), (1.1, 1.2, 1.2), L.madera('estante_m', (0.78, 0.6, 0.42)), 0.004)
    if noche: apagar(lamp)
    return dict(zc=zc, lamp=lamp, tarro=tarro)


def apagar(lamp):
    """Noche: lámpara apagada y cielo de la ventana azul oscuro."""
    if lamp: lamp.data.energy = 0.0
    for m in bpy.data.materials:
        p = m.node_tree.nodes.get('Principled BSDF') if m.use_nodes else None
        if not p: continue
        if m.name.startswith('pantalla'): p.inputs['Emission Strength'].default_value = 0.0
        if m.name.startswith('cielo_ventana'): p.inputs['Emission Color'].default_value = (0.08, 0.12, 0.3, 1); p.inputs['Emission Strength'].default_value = 0.6


def peluche(pos, color=(0.72, 0.5, 0.3)):
    m = L.tela_punto('peluche', color, escala=1500); m.node_tree.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value = 1.0
    x, y, z = pos; partes = []
    for nombre, (dx, dy, dz), r, esc in (('cuerpo', (0, 0, 0.09), 0.08, (1, 0.85, 1.1)), ('cabeza', (0, 0, 0.21), 0.065, (1, 0.95, 0.95)),
                                         ('oreja_l', (0.05, 0, 0.27), 0.022, (1, 0.6, 1)), ('oreja_r', (-0.05, 0, 0.27), 0.022, (1, 0.6, 1)),
                                         ('hocico', (0, -0.055, 0.2), 0.028, (1, 0.8, 0.8)), ('pata_l', (0.06, -0.04, 0.03), 0.032, (1, 1.3, 0.9)),
                                         ('pata_r', (-0.06, -0.04, 0.03), 0.032, (1, 1.3, 0.9)), ('brazo_l', (0.08, -0.02, 0.12), 0.026, (1, 1, 1.6)),
                                         ('brazo_r', (-0.08, -0.02, 0.12), 0.026, (1, 1, 1.6))):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x + dx, y + dy, z + dz)); o = bpy.context.object; o.scale = esc; o.name = 'osito_' + nombre
        o.data.materials.append(m); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; partes.append(o)
    ojo = L.mat('ojo_osito', (0.02, 0.02, 0.02), 0.1, coat=1)
    for sx in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.009, location=(x + sx * 0.025, y - 0.055, z + 0.235)); bpy.context.object.data.materials.append(ojo)
    return partes


def bebe_en_cuna(zc, pose=L.TUMBADO, y=-0.12):
    B = L.crear_bebe(); rig = B['rig']
    rig.rotation_euler = (math.radians(-90), 0, 0); rig.location = (CUNA[0], y, zc + 0.12)
    L.apuntar(rig, pose); L.suelo_bebe(B, zc)
    return B


def luces_cuarto(calida=True):
    L.mundo((0.45, 0.5, 0.62), 0.15)
    sol = L.luz_area('ventana', (-1.9, 0.0, 1.5), (0.2, -0.2, 0.6), 260, 1.3, (1.0, 0.86, 0.68) if calida else (0.7, 0.8, 1.0))
    rel = L.luz_area('relleno', (1.3, -2.2, 2.3), (0, 0, 0.6), 70, 2.5, (0.9, 0.92, 1.0))
    techo = L.luz_area('techo', (0, -0.6, 2.55), (0, -0.6, 0), 60, 1.2, (1.0, 0.9, 0.78))
    return dict(sol=sol, rel=rel, techo=techo)


def adulto_mano(nombre='madre', pos=(-0.5, 0.3, 0), mira_x=1):
    P = L.crear_adulto(nombre, edad=0.42, genero=0.0, ropa=('male_casualsuit06', 'shoes06'), pelo='bob02', color_pelo=(0.32, 0.18, 0.1))
    L.tenir(P['extra']['ropa_male_casualsuit06'], (0.2, 0.62, 0.66))
    rig = P['rig']; rig.location = pos; rig.rotation_euler = (0, 0, math.radians(90 if mira_x > 0 else -90)); rig.scale = (1.05,) * 3
    for n, ang in (('spine03', 18), ('spine02', 16), ('spine01', 12), ('neck01', 15), ('head', 15)):
        L.rot_local(rig, n, 'X', ang)
    # mano derecha en pinza (dedos algo cerrados)
    for f in range(1, 6):
        for k in (1, 2, 3):
            pb = rig.pose.bones.get(f'finger{f}-{k}.R')
            if pb: L.rot_local(rig, pb.name, 'X', 25 if f > 1 else 12)
    return P


def p1():
    n = rango(1); S = cuarto_bebe(); B = bebe_en_cuna(S['zc'])
    for k, v in (('eye-left-closure', 0.35), ('eye-right-closure', 0.35), ('mouth-open', 0.12), ('mouth-pursing', 0.3)): L.gesto(B, k, v)
    boca = L.punto_boca(B)
    ch, gota = L.crear_chupete('chupete', (0.95, 0.45, 0.55)); ch.rotation_euler = (math.radians(90), 0, math.radians(90))   # tetina hacia abajo
    ini = boca + Vector((-0.2, 0.05, 0.3)); fin = boca + Vector((0.0, 0.0, 0.035))
    ch.location = ini; ch.keyframe_insert('location', frame=-20); ch.location = fin; ch.keyframe_insert('location', frame=n - 30)
    P = adulto_mano(); rig = P['rig']
    obj = L.vacio('mano_obj')                                                          # la mano sujeta el chupete por el lado
    for f, p in ((-20, ini), (n - 30, fin)):
        obj.location = p + Vector((-0.04, -0.005, 0.035)); obj.keyframe_insert('location', frame=f)
    # cada mano en su lado (la madre mira a +X: la izquierda queda en +Y, hacia la cabeza del bebé), sin cruzar los brazos
    L.ik(rig, 'wrist.L', obj, cadena=5)
    # el tarro abierto en la mano derecha, a la altura del pecho
    tarro = S['tarro']; tarro.location = (-0.3, 0.06, 0.98); tarro.rotation_euler = (0, math.radians(-15), 0)
    for o in bpy.data.objects:
        if o.name.startswith('tarro_tapa'): o.hide_render = True
    obj2 = L.vacio('mano_tarro', (-0.36, 0.06, 1.02)); L.ik(rig, 'wrist.R', obj2, cadena=5)
    for f in range(1, 6):
        for k in (1, 2, 3):
            pb = rig.pose.bones.get(f'finger{f}-{k}.L')
            if pb: L.rot_local(rig, pb.name, 'X', 25 if f > 1 else 12)
            pb = rig.pose.bones.get(f'finger{f}-{k}.R')
            if pb: L.rot_local(rig, pb.name, 'X', 10)
    luz = luces_cuarto(True)
    c = L.camara('cam', (0.8, 0.1, 2.3), (-0.12, 0.2, 0.75), 30, f_stop=5.6, foco=1.8)
    cam_mov(c, [(1, (0.82, 0.05, 2.3), (-0.15, 0.25, 0.85)), (n, (0.7, 0.2, 2.15), (-0.13, 0.28, 0.82))], lente=[(1, 30), (n, 33)])
    return dict(cam=c, bebe=B, chupete=ch)


def p2():
    n = rango(2); S = cuarto_bebe(); B = bebe_en_cuna(S['zc'])
    boca = L.punto_boca(B)
    ch, _ = L.crear_chupete('chupete', (0.95, 0.45, 0.55), con_miel=False); ch.rotation_euler = (math.radians(90), 0, math.radians(90)); ch.location = boca + Vector((0, 0, 0.02))
    for k, a, b_ in (('eye-left-closure', 0.4, 1.0), ('eye-right-closure', 0.4, 1.0), ('mouth-pursing', 0.4, 0.3)):
        L.gesto(B, k, a, 1); L.gesto(B, k, b_, 60)
    luz = luces_cuarto(True)
    energia(luz['sol'], [(1, 260), (n, 90)]); color_luz(luz['sol'], [(1, (1.0, 0.86, 0.68)), (n, (0.55, 0.68, 1.0))])
    energia(luz['techo'], [(1, 60), (n, 5)])
    if S['lamp']: energia(S['lamp'], [(1, 25), (n, 2)])
    c = L.camara('cam', (0.35, -0.5, 1.3), (0, 0.15, 0.5), 35, f_stop=5.6)
    cam_mov(c, [(1, (0.3, -0.45, 1.25), (0, 0.2, 0.5)), (n, (0.9, -1.7, 1.9), (0, 0.0, 0.6))])
    return dict(cam=c)


def p6():
    n = rango(6); S = cuarto_bebe(); B = bebe_en_cuna(S['zc'])
    boca = L.punto_boca(B)
    ch, _ = L.crear_chupete('chupete', (0.95, 0.45, 0.55), con_miel=False); ch.rotation_euler = (math.radians(90), 0, math.radians(90))
    ch.location = boca + Vector((0, 0, 0.02)); ch.keyframe_insert('location', frame=1); ch.keyframe_insert('rotation_euler', frame=1)
    ch.location = boca + Vector((0, 0.005, 0.03)); ch.keyframe_insert('location', frame=18)
    ch.location = (boca.x + 0.09, boca.y - 0.02, S['zc'] + 0.012); ch.rotation_euler = (math.radians(170), math.radians(10), math.radians(70))
    ch.keyframe_insert('location', frame=34); ch.keyframe_insert('rotation_euler', frame=34)
    L.gesto(B, 'eyebrows-left-inner-up', 0.8); L.gesto(B, 'eyebrows-right-inner-up', 0.8)
    L.gesto(B, 'eye-left-closure', 0.7); L.gesto(B, 'eye-right-closure', 0.7)
    for f in range(1, n + 1, 10):     # llanto flojito: la boca apenas se abre
        L.gesto(B, 'mouth-open', 0.12 + 0.1 * (math.sin(f * 0.5) > 0), f); L.gesto(B, 'mouth-depression', 0.5, f)
    luz = luces_cuarto(False); energia(luz['sol'], [(1, 140)])
    c = L.camara('cam', (0.5, -1.3, 2.3), (0, 0.05, 0.5), 30, f_stop=8)
    cam_mov(c, [(1, (0.55, -1.4, 2.35), (0, 0.05, 0.5)), (n, (0.45, -1.15, 2.25), (0, 0.1, 0.5))])
    return dict(cam=c)


def p11():
    n = rango(11); S = cuarto_bebe(noche=True); B = bebe_en_cuna(S['zc'])
    L.gesto(B, 'eye-left-closure', 1); L.gesto(B, 'eye-right-closure', 1)
    # pasillo y marco de puerta (la cámara está fuera, mirando por la puerta entreabierta)
    pm = L.pared_pintada((0.72, 0.82, 0.74))
    L.caja('tabique_a', (1.5, 0.1, 2.6), (1.05, -2.6, 1.3), pm, 0); L.caja('tabique_b', (1.5, 0.1, 2.6), (-1.05, -2.6, 1.3), pm, 0)
    L.caja('dintel', (0.6, 0.1, 0.55), (0, -2.6, 2.33), pm, 0)
    blanco = L.mat('marco_p', (0.93, 0.92, 0.9), 0.4)
    for sx in (-1, 1): L.caja('jamba', (0.06, 0.14, 2.06), (sx * 0.33, -2.6, 1.03), blanco, 0.004)
    puerta = L.caja('puerta', (0.6, 0.04, 2.02), (0.3, -2.62, 1.01), blanco, 0.004)
    puerta.location = (0.3, -2.62, 1.01)
    # luz del pasillo cálida, cuarto en azul de luna
    L.mundo((0.05, 0.07, 0.12), 0.05)
    luna = L.luz_area('luna', (-1.9, 0.1, 1.6), (0.2, 0, 0.5), 60, 1.2, (0.45, 0.58, 1.0))
    pasillo = L.luz_area('pasillo', (0.6, -3.4, 2.5), (0.2, -2.9, 1.3), 35, 0.5, (1.0, 0.7, 0.42))
    bpy.context.scene.view_settings.exposure = -1.0
    # adulto en silueta junto a la puerta: suspira (hombros y pecho)
    P = L.crear_adulto('padre', edad=0.45, genero=1.0, piel='middleage_caucasian_male', ropa=('male_casualsuit03', 'shoes01'), pelo='short02', cejas='eyebrow001')
    rig = P['rig']; rig.location = (0.18, -2.95, 0); rig.rotation_euler = (0, 0, math.radians(190))
    L.apuntar(rig, [('upperarm01.R', (-0.3, -0.5, 0.3)), ('lowerarm01.R', (-0.2, -0.3, 0.9))])
    for f, a in ((1, 0), (40, -5), (75, 4), (110, -2), (n, 0)):
        pb = rig.pose.bones['spine03']; pb.rotation_mode = 'XYZ'; pb.rotation_euler = (math.radians(a), 0, 0); pb.keyframe_insert('rotation_euler', frame=f)
        for s in ('L', 'R'):
            cl = rig.pose.bones['clavicle.' + s]; cl.rotation_mode = 'XYZ'; cl.rotation_euler = (0, 0, math.radians(-a if s == 'L' else a)); cl.keyframe_insert('rotation_euler', frame=f)
    c = L.camara('cam', (-0.35, -4.2, 1.55), (0, 0, 0.6), 30, f_stop=8)
    cam_mov(c, [(1, (-0.3, -4.5, 1.6), (0.05, 0.0, 0.75)), (n, (-0.2, -4.1, 1.55), (0.05, 0.0, 0.7))])
    return dict(cam=c)


def p12():
    """Misma composición que el plano 1, cambiada: chupete caído en la sábana, bebé inmóvil, luz fría."""
    n = rango(12); S = cuarto_bebe(); B = bebe_en_cuna(S['zc'])
    L.gesto(B, 'eye-left-closure', 1); L.gesto(B, 'eye-right-closure', 1); L.gesto(B, 'mouth-open', 0.08)
    boca = L.punto_boca(B)
    ch, _ = L.crear_chupete('chupete', (0.95, 0.45, 0.55), con_miel=False)
    ch.location = (boca.x + 0.12, boca.y - 0.06, S['zc'] + 0.012); ch.rotation_euler = (math.radians(175), math.radians(8), math.radians(60))
    L.mundo((0.2, 0.26, 0.4), 0.15)
    L.luz_area('luna', (-1.9, 0.0, 1.5), (0.2, -0.2, 0.6), 110, 1.3, (0.55, 0.68, 1.0))
    L.luz_area('relleno', (1.3, -2.2, 2.3), (0, 0, 0.6), 25, 2.5, (0.6, 0.7, 1.0))
    apagar(S['lamp'])
    c = L.camara('cam', (0.8, 0.1, 2.3), (-0.12, 0.2, 0.75), 30, f_stop=5.6, foco=1.8)
    cam_mov(c, [(1, (0.72, 0.2, 2.2), (-0.1, 0.25, 0.72)), (n, (0.66, 0.25, 2.12), (-0.1, 0.25, 0.7))])
    return dict(cam=c)





# ------------------------------------------------------------------ cocina
import decorados as D


def p3():
    """Tarro y chupete en la mesa; un hilo de miel cae del cazo a la tetina."""
    n = rango(3); D.cocina(); h = D.mesa((0, 0.1, 0))
    tarro = L.crear_tarro(); tarro.location = (-0.12, 0.18, h)
    for o in bpy.data.objects:
        if o.name.startswith('tarro_tapa'): o.location = (0.18, 0.25, h - 0.098); o.rotation_euler = (math.radians(180), 0, 0); o.parent = None
    plato = L.cilindro('plato', 0.07, 0.012, (0.05, 0.02, h + 0.006), L.mat('loza', (0.97, 0.96, 0.93), 0.15, coat=0.6), v=48)
    ch, gota = L.crear_chupete('chupete', (0.95, 0.45, 0.55), con_miel=True); ch.location = (0.05, 0.02, h + 0.024); ch.rotation_euler = (math.radians(-80), 0, math.radians(30))
    bpy.context.view_layer.update(); punta = ch.matrix_world @ Vector((0, 0.027, 0.003))
    caz = D.cazo_miel(punta + Vector((0.0, 0.0, 0.2))); caz.rotation_euler = (math.radians(12), 0, 0)
    for f, dz in ((1, 0.2), (n, 0.23)): caz.location = punta + Vector((0, 0, dz)); caz.keyframe_insert('location', frame=f)
    D.hilo_miel(punta + Vector((0, 0, 0.19)), punta, (1, n - 25), n)
    gota.scale = (1, 1, 1.35); gota.keyframe_insert('scale', frame=1); gota.scale = (1.5, 1.5, 2.0); gota.keyframe_insert('scale', frame=n)
    L.mundo((0.75, 0.82, 0.9), 0.35)
    L.luz_area('sol_coc', (-2.6, 0.2, 1.9), (0, 0.1, 0.8), 420, 1.0, (1.0, 0.88, 0.7))
    L.luz_area('relleno_coc', (1.5, -1.8, 1.8), (0, 0.1, 0.8), 80, 2.0, (0.9, 0.93, 1.0))
    c = L.camara('cam', (0.3, -0.45, 1.0), (0.0, 0.08, 0.86), 45, f_stop=4.0)
    cam_mov(c, [(1, (0.36, -0.5, 1.02), (-0.01, 0.1, 0.86)), (n, (0.18, -0.42, 0.98), (0.01, 0.08, 0.86))])
    return dict(cam=c)


def abuela():
    P = L.crear_adulto('abuela', edad=0.95, genero=0.0, piel='old_caucasian_female', ropa=('female_elegantsuit01', 'shoes04'), pelo='bob02',
                       peso=0.7, color_pelo=None, cejas='eyebrow001', pestanas='eyelashes01')
    canas(P['extra']['pelo'])
    for k, v in P['extra'].items():
        if k == 'ropa_female_elegantsuit01': L.tenir(v, (1.0, 0.55, 0.6))   # blusa burdeos más viva
    return P


def canas(o):
    """Pelo blanco-gris: desatura y aclara la textura del pelo."""
    for ms in o.material_slots:
        if not ms.material: continue
        for nt in [ms.material.node_tree] + [n.node_tree for n in ms.material.node_tree.nodes if n.type == 'GROUP' and n.node_tree]:
            for p in [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED']:
                bc = p.inputs['Base Color']
                hs = nt.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = 0.05; hs.inputs['Value'].default_value = 1.0
                sc_ = nt.nodes.new('ShaderNodeMix'); sc_.data_type = 'RGBA'; sc_.blend_type = 'SCREEN'; sc_.inputs['Factor'].default_value = 1.0
                sc_.inputs['B'].default_value = (0.62, 0.62, 0.64, 1)
                if bc.is_linked: nt.links.new(bc.links[0].from_socket, hs.inputs['Color'])
                else: hs.inputs['Color'].default_value = bc.default_value[:]
                nt.links.new(hs.outputs['Color'], sc_.inputs['A']); nt.links.new(sc_.outputs['Result'], bc)


def p7():
    """La abuela en la cocina, sonriente, con el tarro y el chupete en la mano."""
    n = rango(7); D.cocina(); h = D.mesa((0.1, -0.35, 0))
    P = abuela(); rig = P['rig']; rig.location = (0.0, 0.35, 0); rig.rotation_euler = (0, 0, 0)
    L.gesto(P, 'mouth-corner-puller', 0.9); L.gesto(P, 'eye-left-slit', 0.25); L.gesto(P, 'eye-right-slit', 0.25)
    bpy.context.view_layer.update()
    pecho = rig.matrix_world @ rig.pose.bones['spine01'].head
    tarro = L.crear_tarro(); tarro.location = pecho + Vector((0.13, -0.3, -0.2))
    for o in bpy.data.objects:
        if o.name.startswith('tarro_tapa'): o.hide_render = True
    ch, _ = L.crear_chupete('chupete', (0.95, 0.45, 0.55), con_miel=True); ch.location = pecho + Vector((-0.15, -0.32, -0.08)); ch.rotation_euler = (0, 0, math.radians(15))
    tl = L.vacio('obj_l', tarro.location + Vector((0.05, 0.0, 0.06))); tr = L.vacio('obj_r', ch.location + Vector((-0.03, 0.02, -0.035)))
    L.ik(rig, 'wrist.L', tl, cadena=5); L.ik(rig, 'wrist.R', tr, cadena=5)
    for s in ('L', 'R'):
        for f in range(1, 6):
            for k in (1, 2, 3):
                pb = rig.pose.bones.get(f'finger{f}-{k}.{s}')
                if pb: L.rot_local(rig, pb.name, 'X', 30)
    # leve balanceo: la abuela enseña el chupete
    for f, dz in ((1, 0), (60, 0.02), (120, 0), (n, 0.015)):
        ch.location.z = pecho.z - 0.08 + dz; ch.keyframe_insert('location', frame=f); tr.location.z = ch.location.z - 0.035; tr.keyframe_insert('location', frame=f)
    L.mundo((0.75, 0.82, 0.9), 0.35)
    L.luz_area('sol_coc', (-2.6, -0.6, 2.0), (0, 0.3, 1.3), 520, 1.2, (1.0, 0.87, 0.68))
    L.luz_area('relleno_coc', (1.6, -2.2, 1.8), (0, 0.3, 1.2), 120, 2.0, (0.9, 0.93, 1.0))
    L.luz_area('contra', (0.8, 1.2, 2.4), (0, 0.35, 1.4), 120, 1.0, (1.0, 0.9, 0.8))
    c = L.camara('cam', (0.2, -2.0, 1.45), (0, 0.35, 1.15), 35, f_stop=4.0)
    cam_mov(c, [(1, (0.32, -2.1, 1.45), (0.0, 0.35, 1.1)), (n, (0.12, -1.55, 1.5), (0.0, 0.35, 1.2))])
    return dict(cam=c)


def p5():
    """Cambiador junto a la ventana: pañal limpio; pasan los días en la luz de la ventana."""
    n = rango(5)
    L.cuarto(x0=-1.7, x1=1.7, y0=-2.6, y1=1.3, color_pared=(0.72, 0.82, 0.74))
    zc = D.cambiador((-0.9, 1.0, 0))
    L.caja('repisa_cambiador', (0.5, 0.55, 0.02), (-0.15, 1.0, 0.91), L.madera('repisa_m', (0.92, 0.88, 0.8)), 0.004)
    D.panal((-0.15, 0.95, 0.93))
    for k in range(4): L.caja('panal_doblado', (0.16, 0.12, 0.035), (0.0, 1.15, 0.94 + k * 0.036), L.tela_punto('pd%d' % k, (0.98, 0.98, 0.96), escala=1400), 0.012)
    B = L.crear_bebe(); rig = B['rig']
    # cabeza hacia la ventana y pies hacia la cámara: se le ve la cara
    rig.rotation_euler = (math.radians(-90), 0, math.radians(90)); rig.location = (-0.58, 1.0, zc + 0.12)
    L.apuntar(rig, L.TUMBADO); L.suelo_bebe(B, zc - 0.02)
    L.gesto(B, 'eye-left-closure', 0.3); L.gesto(B, 'eye-right-closure', 0.3); L.gesto(B, 'mouth-corner-puller', 0.25)
    L.luz_area('relleno_bebe', (-0.2, 0.2, 1.7), (-0.9, 1.0, 0.95), 35, 0.6, (1.0, 0.95, 0.9))
    D.peluche if False else None
    L.mundo((0.4, 0.45, 0.55), 0.12)
    sol = L.luz_area('sol', (-2.2, 0.2, 2.0), (-0.9, 1.0, 0.9), 400, 0.8, (1.0, 0.85, 0.65))
    L.luz_area('relleno', (1.2, -2.0, 2.2), (-0.5, 0.8, 0.8), 40, 2.5, (0.85, 0.9, 1.0))
    cielo = bpy.data.materials['cielo_ventana'].node_tree.nodes['Principled BSDF']
    # dos días en 4 s: mañana → mediodía → atardecer → noche → mañana…
    ciclo = [((1.0, 0.75, 0.55), 250, 2.0), ((1.0, 0.96, 0.9), 600, 4.0), ((1.0, 0.55, 0.3), 260, 2.0), ((0.25, 0.35, 0.7), 15, 0.3)]
    f = 1; k = 0
    while f <= n:
        col, e, cf = ciclo[k % 4]
        sol.data.color = col; sol.data.energy = e; sol.data.keyframe_insert('color', frame=f); sol.data.keyframe_insert('energy', frame=f)
        ang = [-30, 0, 30, 45][k % 4]
        sol.location = (-2.2, 0.2 + 1.5 * math.sin(math.radians(ang)), 2.0 - 0.6 * abs(math.sin(math.radians(ang)))); sol.keyframe_insert('location', frame=f)
        cielo.inputs['Emission Color'].default_value = (*col, 1); cielo.inputs['Emission Strength'].default_value = cf
        cielo.inputs['Emission Color'].keyframe_insert('default_value', frame=f); cielo.inputs['Emission Strength'].keyframe_insert('default_value', frame=f)
        f += 14; k += 1
    c = L.camara('cam', (0.7, -0.5, 1.75), (-1.0, 0.75, 1.05), 26, f_stop=8)
    cam_mov(c, [(1, (0.8, -0.6, 1.8), (-1.0, 0.75, 1.05)), (n, (0.55, -0.35, 1.7), (-1.0, 0.8, 1.0))])
    return dict(cam=c)


def p10():
    """UCI neonatal en plano general: cuna térmica, monitor, respirador y enfermera de espaldas. Nada morboso."""
    n = rango(10); D.hospital()
    zc = D.cuna_hospital((0, 0.4, 0))
    B = L.crear_bebe(altura=0.66); rig = B['rig']
    rig.rotation_euler = (math.radians(-90), 0, 0); rig.location = (0, 0.06, zc + 0.12)    # todo el cuerpo dentro de la cubeta
    L.apuntar(rig, L.TUMBADO)
    L.apuntar(rig, [('upperarm01.L', (0.55, -0.15, -0.8)), ('upperarm01.R', (-0.55, -0.15, -0.8)),
                    ('lowerarm01.L', (0.2, -0.45, 0.85)), ('lowerarm01.R', (-0.2, -0.45, 0.85)),
                    ('upperleg01.L', (0.3, -0.4, -0.86)), ('upperleg01.R', (-0.3, -0.4, -0.86)),
                    ('lowerleg01.L', (0.1, 0.2, -0.97)), ('lowerleg01.R', (-0.1, 0.2, -0.97))])   # brazos y piernas recogidos, sin tocar las paredes
    L.suelo_bebe(B, zc)
    L.gesto(B, 'eye-left-closure', 1); L.gesto(B, 'eye-right-closure', 1)
    mon, mp = D.monitor((-0.25, 1.15, 0))
    for f in (1, n): mp.inputs['Location'].default_value = (f * 0.012, 0, 0); mp.inputs['Location'].keyframe_insert('default_value', frame=f)
    salida = D.respirador((-0.8, 0.8, 0))
    boca = L.punto_boca(B)
    D.tubo([salida, salida + Vector((0.15, -0.1, 0.3)), Vector((-0.12, boca.y + 0.15, 1.0)), boca + Vector((-0.03, 0.06, 0.05))])
    P = L.crear_adulto('enfermera', edad=0.4, genero=0.0, ropa=('male_casualsuit06', 'shoes05'), pelo='ponytail01', color_pelo=(0.25, 0.15, 0.08))
    L.tenir(P['extra']['ropa_male_casualsuit06'], (0.35, 0.78, 0.72))
    rg = P['rig']; rg.location = (0.62, -0.1, 0); rg.rotation_euler = (0, 0, math.radians(130))
    L.apuntar(rg, [('upperarm01.R', (-0.2, 0.4, -0.9)), ('lowerarm01.R', (-0.1, 0.9, -0.3))])
    for f, a in ((1, 0), (n, 6)):
        pb = rg.pose.bones['head']; pb.rotation_mode = 'XYZ'; pb.rotation_euler = (0, 0, math.radians(a)); pb.keyframe_insert('rotation_euler', frame=f)
    c = L.camara('cam', (-0.3, -2.2, 1.75), (0.1, 0.4, 0.85), 30, f_stop=8)
    cam_mov(c, [(1, (-0.45, -2.3, 1.8), (0.1, 0.4, 0.85)), (n, (-0.2, -1.95, 1.7), (0.1, 0.4, 0.85))])
    return dict(cam=c)
PLANOS = {1: p1, 2: p2, 3: p3, 5: p5, 6: p6, 7: p7, 10: p10, 11: p11, 12: p12}


# ------------------------------------------------------------------ cuerpo translúcido (planos 4b, 8, 9)
def _hueso(rig, n, cola=False):
    pb = rig.pose.bones[n]; return rig.matrix_world @ (pb.tail if cola else pb.head)


def organo(nombre, pos, esc, color, emis=0.0, sss=0.4):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1, location=pos); o = bpy.context.object; o.name = nombre; o.scale = esc
    m = L.mat(nombre + '_m', color, 0.35, sss=sss, coat=0.4, emis=color, emis_f=emis); L.bump_ruido(m, 60, 0.08)
    o.data.materials.append(m); [setattr(p, 'use_smooth', True) for p in o.data.polygons]
    return o


def intestino_puntos(centro, ancho, alto, prof, vueltas=5):
    """Recorrido serpenteante del intestino delgado dentro del abdomen (filas de asas de arriba abajo)."""
    pts = []
    for i in range(vueltas):
        z = centro.z + alto / 2 - alto * i / (vueltas - 1)
        xs = [-ancho / 2, ancho / 2] if i % 2 == 0 else [ancho / 2, -ancho / 2]
        for k in range(7):
            t = k / 6; x = xs[0] + (xs[1] - xs[0]) * t
            pts.append(Vector((centro.x + x, centro.y + prof * 0.35 * math.sin(t * math.pi * 3 + i), z + 0.006 * math.sin(t * math.pi * 4))))
    return pts


def cuerpo_traslucido(color_debil=(0.62, 0.25, 1.0)):
    B = L.crear_bebe(); rig = B['rig']; b = B['cuerpo']
    for k in ('Eyebrows', 'Eyelashes', 'ojos'):
        if B['extra'].get(k): B['extra'][k].hide_render = True
    B['ropa'].hide_render = True
    for md in b.modifiers:
        if md.type == 'PARTICLE_SYSTEM': md.show_render = False; md.show_viewport = False
    L.apuntar(rig, [('upperarm01.L', (0.45, -0.1, -0.9)), ('upperarm01.R', (-0.45, -0.1, -0.9))])
    bpy.context.view_layer.update()
    me = b.data; zs = [v.co.z for v in me.vertices]; z0, z1 = min(zs), max(zs)
    # material: vidrio azulado + borde luminoso (fresnel) + color de «debilidad» que baja según la altura
    m = bpy.data.materials.new('cuerpo_vidrio'); m.use_nodes = True; nt = m.node_tree; p = nt.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (0.8, 0.93, 1.0, 1); p.inputs['Transmission Weight'].default_value = 1.0; p.inputs['Roughness'].default_value = 0.12
    p.inputs['IOR'].default_value = 1.12; p.inputs['Coat Weight'].default_value = 0.3
    lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.35
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep.inputs[0])
    umbral = nt.nodes.new('ShaderNodeValue'); umbral.name = 'umbral'; umbral.outputs[0].default_value = z1 + 0.1
    resta = nt.nodes.new('ShaderNodeMath'); resta.operation = 'SUBTRACT'; nt.links.new(sep.outputs['Z'], resta.inputs[0]); nt.links.new(umbral.outputs[0], resta.inputs[1])
    suave = nt.nodes.new('ShaderNodeMapRange'); suave.inputs['From Min'].default_value = -0.04 * (z1 - z0); suave.inputs['From Max'].default_value = 0.02 * (z1 - z0)
    nt.links.new(resta.outputs[0], suave.inputs['Value'])
    col = nt.nodes.new('ShaderNodeMix'); col.data_type = 'RGBA'; col.inputs['A'].default_value = (0.35, 0.8, 1.0, 1); col.inputs['B'].default_value = (*color_debil, 1)
    nt.links.new(suave.outputs['Result'], col.inputs['Factor'])
    fuerza = nt.nodes.new('ShaderNodeMath'); fuerza.operation = 'MULTIPLY_ADD'; fuerza.inputs[1].default_value = 1.6; fuerza.inputs[2].default_value = 0.0
    rim = nt.nodes.new('ShaderNodeMath'); rim.operation = 'ADD'; nt.links.new(lw.outputs['Facing'], rim.inputs[0]); nt.links.new(suave.outputs['Result'], rim.inputs[1])
    rim2 = nt.nodes.new('ShaderNodeMath'); rim2.operation = 'MULTIPLY'; rim2.inputs[1].default_value = 0.0; nt.links.new(rim.outputs[0], rim2.inputs[0])
    nt.links.new(lw.outputs['Facing'], fuerza.inputs[0])
    sm = nt.nodes.new('ShaderNodeMath'); sm.operation = 'MULTIPLY_ADD'; sm.inputs[1].default_value = 0.5
    nt.links.new(suave.outputs['Result'], sm.inputs[0]); nt.links.new(fuerza.outputs[0], sm.inputs[2])
    nt.links.new(col.outputs['Result'], p.inputs['Emission Color']); nt.links.new(sm.outputs[0], p.inputs['Emission Strength'])
    b.data.materials.clear(); b.data.materials.append(m)
    for ms in b.material_slots: ms.material = m
    for pl in b.data.polygons: pl.material_index = 0
    # órganos en su sitio (el bebé de pie mira a -Y)
    c1 = _hueso(rig, 'spine01'); c3 = _hueso(rig, 'spine03'); c5 = _hueso(rig, 'spine05'); cu = _hueso(rig, 'neck01')
    alto_t = (c1 - c5).length; ad = Vector((0, -0.25 * alto_t, 0))
    pul = [organo('pulmon_' + s, c1 + ad + Vector((sx * 0.028, 0.0, -0.01)), (0.022, 0.024, 0.042), (0.95, 0.45, 0.5), 0.6) for s, sx in (('l', 1), ('r', -1))]
    cor = organo('corazon', c1 + ad + Vector((0.008, -0.012, -0.03)), (0.016, 0.014, 0.019), (0.9, 0.1, 0.15), 1.5)
    est = organo('estomago', c3 + ad + Vector((0.022, -0.004, 0.0)), (0.026, 0.016, 0.018), (0.95, 0.6, 0.45), 0.4)
    D.tubo([cu + Vector((0, -0.012, 0.02)), cu + Vector((0, -0.014, -0.02)), c1 + ad + Vector((0, 0, 0.02))], r=0.0035, color=(0.95, 0.75, 0.7))
    cen = (c3 + c5) / 2 + ad + Vector((0, -0.005, -0.012)); pts = intestino_puntos(cen, 0.075, (c3 - c5).length * 0.95, 0.02)
    intes = D.tubo(pts, r=0.0055, color=(0.98, 0.55, 0.45))
    mi = intes.data.materials[0]; pi = mi.node_tree.nodes['Principled BSDF']; pi.inputs['Transmission Weight'].default_value = 0.0
    pi.inputs['Subsurface Weight'].default_value = 0.5; pi.inputs['Emission Color'].default_value = (1.0, 0.45, 0.3, 1); pi.inputs['Emission Strength'].default_value = 0.4
    # columna: vértebras pequeñas a lo largo de la espalda
    hueso = L.mat('hueso', (0.95, 0.92, 0.85), 0.4, sss=0.2)
    top = _hueso(rig, 'neck01', True); bot = _hueso(rig, 'spine05')
    for i in range(18):
        t = i / 17; pv = top.lerp(bot, t) + Vector((0, 0.01, 0))
        L.cilindro('vertebra', 0.009, 0.007, pv, hueso, v=16)
    return dict(bebe=B, umbral=umbral, z=(z0, z1), pulmones=pul, corazon=cor, intestino=intes, puntos=pts, estomago=est, cuello=cu)


def fondo_medico():
    L.mundo((0.01, 0.02, 0.05), 1.0)
    w = bpy.context.scene.world; nt = w.node_tree; bg = nt.nodes['Background']
    gr = nt.nodes.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'; cr = nt.nodes.new('ShaderNodeValToRGB')
    cr.color_ramp.elements[0].color = (0.005, 0.01, 0.03, 1); cr.color_ramp.elements[1].color = (0.03, 0.09, 0.18, 1)
    nt.links.new(gr.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], bg.inputs['Color'])
    L.luz_area('clave_m', (0.8, -1.2, 1.0), (0, 0, 0.4), 60, 1.0, (0.8, 0.9, 1.0))
    L.luz_area('borde_m1', (-0.9, 0.8, 0.9), (0, 0, 0.4), 120, 0.6, (0.3, 0.7, 1.0))
    L.luz_area('borde_m2', (0.9, 0.8, 0.6), (0, 0, 0.3), 90, 0.6, (0.7, 0.4, 1.0))
    # rejilla luminosa en el suelo (sensación de visualización médica)
    bpy.ops.mesh.primitive_plane_add(size=4, location=(0, 0, 0)); s = bpy.context.object
    m = bpy.data.materials.new('rejilla'); m.use_nodes = True; nt2 = m.node_tree; p = nt2.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (0.01, 0.02, 0.04, 1); p.inputs['Roughness'].default_value = 0.2
    br = nt2.nodes.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = 1; br.inputs['Brick Width'].default_value = 0.1; br.inputs['Row Height'].default_value = 0.1
    br.inputs['Mortar Size'].default_value = 0.002; br.inputs['Color1'].default_value = (0, 0, 0, 1); br.inputs['Color2'].default_value = (0, 0, 0, 1); br.inputs['Mortar'].default_value = (0.2, 0.6, 1.0, 1)
    nt2.links.new(br.outputs['Color'], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = 0.6
    s.data.materials.append(m)


def p8():
    n = rango(8); fondo_medico(); C = cuerpo_traslucido(); z0, z1 = C['z']; u = C['umbral'].outputs[0]
    for f, v in ((1, z1 + 0.05 * (z1 - z0)), (20, z1 - 0.02 * (z1 - z0)), (n - 25, z0 - 0.02 * (z1 - z0))):
        u.default_value = v; u.keyframe_insert('default_value', frame=f)
    for o in C['pulmones']:
        for f, s in ((1, 1.0), (40, 1.08), (80, 1.0), (120, 1.06), (n, 1.0)):
            o.scale = (0.022 * s, 0.024 * s, 0.042 * s); o.keyframe_insert('scale', frame=f)
    c = L.camara('cam', (0.5, -1.0, 0.5), (0, 0, 0.36), 40, f_stop=5.6)
    cam_mov(c, [(1, (0.45, -1.0, 0.55), (0, 0, 0.37)), (n, (-0.3, -0.98, 0.48), (0, 0, 0.35))])
    return dict(cam=c)


def p9():
    """Mismo cuerpo, ya teñido: el pecho sube cada vez más despacio (latido que se acompasa)."""
    n = rango(9); fondo_medico(); C = cuerpo_traslucido(); z0, z1 = C['z']
    C['umbral'].outputs[0].default_value = z0 - 0.05
    f, periodo, amp = 1, 30, 0.14
    while f < n + 40:
        for o in C['pulmones']:
            for ff, s in ((f, 1.0), (f + periodo // 2, 1.0 + amp)):
                o.scale = (0.022 * s, 0.024 * s, 0.042 * s); o.keyframe_insert('scale', frame=ff)
        f += periodo; periodo = int(periodo * 1.35); amp *= 0.7
    cz = C['corazon']; f, per = 1, 14
    while f < n + 20:
        for ff, s in ((f, 1.0), (f + 3, 1.18), (f + 7, 1.0)):
            cz.scale = (0.016 * s, 0.014 * s, 0.019 * s); cz.keyframe_insert('scale', frame=ff)
        f += per; per = int(per * 1.12) + 1
    c = L.camara('cam', (0.25, -0.9, 0.6), (0, 0, 0.48), 50, f_stop=4)
    cam_mov(c, [(1, (0.3, -0.95, 0.62), (0, 0, 0.47)), (n, (0.12, -0.7, 0.58), (0, 0, 0.5))])
    return dict(cam=c)


def p4():
    """4a (1–54): lupa sobre la gota de miel con esporas (representación ≈). 4b (55–120): viaje al intestino en el cuerpo translúcido."""
    n = rango(4); fondo_medico(); C = cuerpo_traslucido()
    # parte A, lejos del cuerpo: chupete con gota, lupa, esporas dentro de la gota
    base = Vector((6, 0, 0.5))
    ch, gota = L.crear_chupete('chupete', (0.95, 0.45, 0.55), con_miel=True); ch.location = base; ch.rotation_euler = (0, 0, math.radians(90))
    g = base + Vector((-0.0215, 0.0, -0.0072))      # gota: (0, 0.0215, -0.0072) en el chupete girado 90° en Z
    for e in D.esporas(g, 0.0021, n=28, escala=0.35, color=(0.45, 0.6, 0.15)):
        e.location += Vector((0, 0, 0)); e.keyframe_insert('location', frame=1)
        e.location += Vector((random.uniform(-3e-4, 3e-4), random.uniform(-3e-4, 3e-4), random.uniform(-3e-4, 3e-4))); e.keyframe_insert('location', frame=54)
    luz = L.luz_area('luz_gota', base + Vector((0.1, -0.1, 0.12)), g, 2.5, 0.1, (1.0, 0.9, 0.75)); L.luz_area('luz_gota2', base + Vector((-0.05, 0.1, 0.05)), g, 2.0, 0.1, (0.6, 0.8, 1.0))
    fondo = L.caja('fondo_gota', (0.5, 0.01, 0.4), base + Vector((0, 0.15, 0)), L.mat('fondo_g', (0.55, 0.3, 0.25), 0.8), 0)
    ca = L.camara('cam_a', g + Vector((0.0, -0.09, 0.01)), g, 100, f_stop=11, foco=0.09)
    cam_mov(ca, [(1, g + Vector((0.03, -0.2, 0.03)), g + Vector((0.004, 0, 0.004))), (30, g + Vector((0.004, -0.075, 0.004)), g), (54, g + Vector((0.0, -0.026, 0.001)), g)], lente=[(1, 60), (30, 85), (54, 100)])
    ca.data.dof.aperture_fstop = 16
    ca.data.dof.focus_object = L.vacio('foco_gota', g)          # foco siempre en la gota (la distancia sigue a la cámara)
    # lupa unida a la cámara: el aro enmarca la gota y el cristal aumenta un poco
    lu = D.lupa(g + Vector((0.0105, -0.07, 0.0105))); lu.scale = (0.32, 0.32, 0.32)   # en la línea cámara-gota
    for o in bpy.data.objects:
        if o.parent == lu and o.data and o.data.materials and o.data.materials[0].name.startswith('lente'):
            o.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['IOR'].default_value = 1.15
    # parte B: esporas brillantes bajan por la garganta al intestino; el intestino se enciende (toxina)
    ruta = [C['cuello'] + Vector((0, -0.014, 0)), C['estomago'].location] + C['puntos']
    for i in range(10):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=6, radius=0.0022); s = bpy.context.object; s.scale = (1, 1, 1.8)
        s.data.materials.append(L.mat('espora_b', (0.5, 1.0, 0.2), 0.4, emis=(0.5, 1.0, 0.2), emis_f=6))
        for f in range(55, n + 1, 3):
            t = min(1.0, max(0.0, (f - 55 - i * 3) / 55)); idx = t * (len(ruta) - 1); k = int(idx); fr = idx - k
            p = ruta[min(k, len(ruta) - 1)].lerp(ruta[min(k + 1, len(ruta) - 1)], fr)
            s.location = p; s.keyframe_insert('location', frame=f)
    pi = C['intestino'].data.materials[0].node_tree.nodes['Principled BSDF']
    for f, e_, col in ((55, 0.4, (1.0, 0.45, 0.3)), (95, 0.6, (1.0, 0.45, 0.3)), (n, 4.0, (0.55, 1.0, 0.25))):
        pi.inputs['Emission Strength'].default_value = e_; pi.inputs['Emission Strength'].keyframe_insert('default_value', frame=f)
        pi.inputs['Emission Color'].default_value = (*col, 1); pi.inputs['Emission Color'].keyframe_insert('default_value', frame=f)
    cb = L.camara('cam_b', (0.3, -1.3, 0.55), (0, 0, 0.35), 40, f_stop=5.6)
    cam_mov(cb, [(55, (0.35, -1.3, 0.55), (0, 0, 0.38)), (n, (0.12, -0.55, 0.32), (0, 0, 0.3))])
    sc = bpy.context.scene
    for f, cam in ((1, ca), (55, cb)):
        mk = sc.timeline_markers.new('c%d' % f, frame=f); mk.camera = cam
    sc.camera = ca
    return dict(cam=ca)


PLANOS.update({4: p4, 8: p8, 9: p9})


# ------------------------------------------------------------------ plano 13: el móvil
def p13():
    n = rango(13); S = cuarto_bebe(); B = bebe_en_cuna(S['zc'])
    L.gesto(B, 'eye-left-closure', 1); L.gesto(B, 'eye-right-closure', 1)
    luces_cuarto(True)
    P = L.crear_adulto('madre', edad=0.42, genero=0.0, ropa=('male_casualsuit06', 'shoes06'), pelo='bob02', color_pelo=(0.32, 0.18, 0.1))
    L.tenir(P['extra']['ropa_male_casualsuit06'], (0.2, 0.62, 0.66))
    rig = P['rig']; rig.location = (0.55, -1.35, 0); rig.rotation_euler = (0, 0, math.radians(180)); rig.scale = (1.05,) * 3
    L.rot_local(rig, 'neck01', 'X', 18); L.rot_local(rig, 'head', 'X', 12)
    bpy.context.view_layer.update(); pecho = rig.matrix_world @ rig.pose.bones['spine01'].head
    tel, pant = D.telefono(); P0 = pecho + Vector((0.09, 0.26, -0.06))
    tel.rotation_euler = (math.radians(-35), 0, 0)     # pantalla (-Y local) hacia la cara, inclinada hacia arriba
    for f, dz in ((1, 0.0), (ENVIO_P13 - 4, 0.01), (ENVIO_P13 + 2, -0.004), (n, 0.012)):
        tel.location = P0 + Vector((0, 0, dz)); tel.keyframe_insert('location', frame=f)
    D.pantalla_secuencia(pant, os.path.join(AQUI, 'ui', 'f0001.png'), n, fuerza=1.15)
    obj = L.vacio('mano_tel'); obj.parent = tel; obj.location = (0.05, 0.014, -0.068)
    L.ik(rig, 'wrist.R', obj, cadena=5)
    obj2 = L.vacio('mano_tel_l'); obj2.parent = tel; obj2.location = (-0.048, 0.016, -0.075)
    L.ik(rig, 'wrist.L', obj2, cadena=5)
    for s in ('L', 'R'):
        for f in range(2, 6):
            for k in (1, 2, 3):
                pb = rig.pose.bones.get(f'finger{f}-{k}.{s}')
                if pb: L.rot_local(rig, pb.name, 'X', 40)
    # avión de papel: sale de la pantalla al enviar y se va volando hacia la ventana
    av = D.avion_papel(); av.scale = (0.0,) * 3
    bpy.context.view_layer.update()
    sal = P0 + Vector((0, -0.01, 0.03))
    tray = [(ENVIO_P13, sal, 0.0, (0, 0, 0)), (ENVIO_P13 + 8, sal + Vector((0.0, -0.03, 0.07)), 0.55, (math.radians(-30), 0, math.radians(10))),
            (ENVIO_P13 + 22, sal + Vector((-0.06, 0.04, 0.17)), 0.8, (math.radians(-15), math.radians(20), math.radians(25))),
            (ENVIO_P13 + 50, sal + Vector((-0.4, 0.9, 0.5)), 1.0, (math.radians(-5), math.radians(-10), math.radians(40))),
            (ENVIO_P13 + 85, sal + Vector((-1.2, 1.7, 0.85)), 1.0, (math.radians(5), math.radians(15), math.radians(55)))]
    for f, p, s, r in tray:
        av.location = p; av.scale = (s,) * 3; av.rotation_euler = r
        for prop in ('location', 'scale', 'rotation_euler'): av.keyframe_insert(prop, frame=f)
    c = L.camara('cam', (0.0, 0.0, 0.0), (0, 0, 0), 50, f_stop=4)
    hom = rig.matrix_world @ rig.pose.bones['shoulder01.R'].head
    cam_mov(c, [(1, P0 + Vector((0.16, -0.42, 0.4)), P0 + Vector((0, 0, 0.01))), (ENVIO_P13, P0 + Vector((0.12, -0.34, 0.33)), P0 + Vector((0, 0, 0.01))),
                (ENVIO_P13 + 45, P0 + Vector((0.14, -0.4, 0.38)), P0 + Vector((-0.04, 0.1, 0.07))), (n, P0 + Vector((0.18, -0.48, 0.42)), P0 + Vector((-0.2, 0.4, 0.2)))],
            lente=[(1, 50), (ENVIO_P13, 50), (n, 40)])
    c.data.dof.focus_object = tel
    return dict(cam=c)


PLANOS[13] = p13
