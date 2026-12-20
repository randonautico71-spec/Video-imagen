# Humanos realistas y escenarios para Blender 5.3 / Cycles CPU con MPFB 2 y recursos CC0 de MakeHuman.
# Instalación: bash instalar.sh  ·  Guía: README.md
import bpy, bmesh, math, os, random, json
from mathutils import Vector, Matrix, Euler
import addon_utils
addon_utils.enable('bl_ext.user_default.mpfb', default_set=True)
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService

AQUI = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(AQUI, 'tex')
A = os.environ.get('MH_ASSETS', os.path.expanduser('~/mh/assets'))            # recursos CC0 de MakeHuman (instalar.sh)
MPFB = os.environ.get('MPFB_DATA', os.path.expanduser('~/.config/blender/5.3/extensions/user_default/mpfb/data'))
UNIDADES = MPFB + '/targets/expression/units/caucasian/'


def limpiar():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    addon_utils.enable('bl_ext.user_default.mpfb', default_set=True)


def col(nombre):
    c = bpy.data.collections.get(nombre)
    if not c:
        c = bpy.data.collections.new(nombre); bpy.context.scene.collection.children.link(c)
    return c


def mat(nombre, base=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, trans=0.0, ior=1.45, sss=0.0, sheen=0.0, coat=0.0, alpha=1.0, emis=None, emis_f=0.0):
    m = bpy.data.materials.new(nombre); m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*base, 1); p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal; p.inputs['Transmission Weight'].default_value = trans; p.inputs['IOR'].default_value = ior
    p.inputs['Subsurface Weight'].default_value = sss; p.inputs['Sheen Weight'].default_value = sheen; p.inputs['Coat Weight'].default_value = coat
    p.inputs['Alpha'].default_value = alpha
    if emis:
        p.inputs['Emission Color'].default_value = (*emis, 1); p.inputs['Emission Strength'].default_value = emis_f
    return m


def bump_ruido(m, escala=40.0, fuerza=0.15, detalle=8.0):
    nt = m.node_tree; p = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = escala; n.inputs['Detail'].default_value = detalle
    b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = fuerza
    nt.links.new(tc.outputs['Object'], n.inputs['Vector']); nt.links.new(n.outputs['Fac'], b.inputs['Height']); nt.links.new(b.outputs['Normal'], p.inputs['Normal'])
    return m


def tela_punto(nombre, color, escala=900.0, motivo=None):
    """Algodón de punto: tejido en V (ondas cruzadas) + pelusa (sheen) + pliegues suaves."""
    m = mat(nombre, color, rough=0.85, sheen=0.6); nt = m.node_tree; p = nt.nodes['Principled BSDF']
    p.inputs['Sheen Tint'].default_value = (1, 1, 1, 1); p.inputs['Sheen Roughness'].default_value = 0.5
    tc = nt.nodes.new('ShaderNodeTexCoord')
    w1 = nt.nodes.new('ShaderNodeTexWave'); w1.inputs['Scale'].default_value = escala; w1.bands_direction = 'X'; w1.inputs['Distortion'].default_value = 2
    w2 = nt.nodes.new('ShaderNodeTexWave'); w2.inputs['Scale'].default_value = escala * 0.5; w2.bands_direction = 'Z'
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 25; n.inputs['Detail'].default_value = 3
    mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MULTIPLY'
    ad = nt.nodes.new('ShaderNodeMath'); ad.operation = 'ADD'
    b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = 0.35; b.inputs['Distance'].default_value = 0.002
    for w in (w1, w2): nt.links.new(tc.outputs['Object'], w.inputs['Vector'])
    nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
    nt.links.new(w1.outputs['Fac'], mx.inputs[0]); nt.links.new(w2.outputs['Fac'], mx.inputs[1])
    nt.links.new(mx.outputs[0], ad.inputs[0]); nt.links.new(n.outputs['Fac'], ad.inputs[1])
    nt.links.new(ad.outputs[0], b.inputs['Height']); nt.links.new(b.outputs['Normal'], p.inputs['Normal'])
    if motivo:   # rayas horizontales de punto (color de raya, nº de rayas por metro)
        uvr = nt.nodes.new('ShaderNodeUVMap'); uvr.uv_map = 'rayas'
        tcz = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(uvr.outputs['UV'], tcz.inputs[0])
        mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = motivo[1]
        fr = nt.nodes.new('ShaderNodeMath'); fr.operation = 'FRACT'
        cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.interpolation = 'EASE'
        e0, e1 = cr.color_ramp.elements; e0.position = 0.0; e0.color = (*color, 1); e1.position = 0.55; e1.color = (*color, 1)
        e2 = cr.color_ramp.elements.new(0.6); e2.color = (*motivo[0], 1); e3 = cr.color_ramp.elements.new(0.95); e3.color = (*motivo[0], 1)
        e4 = cr.color_ramp.elements.new(0.999); e4.color = (*color, 1)
        nt.links.new(tcz.outputs['Y'], mu.inputs[0]); nt.links.new(mu.outputs[0], fr.inputs[0]); nt.links.new(fr.outputs[0], cr.inputs['Fac'])
        nt.links.new(cr.outputs['Color'], p.inputs['Base Color'])
    return m


def poner(o, ob):
    for c in o.users_collection: c.objects.unlink(o)
    ob.objects.link(o)


# ------------------------------------------------------------------ humanos
def unidades(body, nombres):
    """Carga unidades de expresión (parpadeo, boca…) como shape keys con valor 0."""
    for n in nombres:
        if body.data.shape_keys and n in body.data.shape_keys.key_blocks: continue
        TargetService.load_target(body, UNIDADES + n + '.target.gz', weight=0.0, name=n)


def copiar_shapekeys(body, hijo, nombres, mhclo_path):
    """Copia shape keys del cuerpo a un proxy MHCLO (pestañas, cejas) con su tabla de correspondencia."""
    from bl_ext.user_default.mpfb.entities.clothes.mhclo import Mhclo
    mh = Mhclo(); mh.load(mhclo_path)
    kb = body.data.shape_keys.key_blocks; base = kb['Basis'] if 'Basis' in kb else kb[0]
    if not hijo.data.shape_keys: hijo.shape_key_add(name='Basis', from_mix=False)
    esc = 1.0
    for n in nombres:
        if n not in kb: continue
        src = kb[n]; dst = hijo.shape_key_add(name=n, from_mix=False)
        for i, mp in mh.verts.items():
            if i >= len(hijo.data.vertices): continue
            (v0, v1, v2), (w0, w1, w2) = mp['verts'], mp['weights']
            off = (src.data[v0].co - base.data[v0].co) * w0 + (src.data[v1].co - base.data[v1].co) * w1 + (src.data[v2].co - base.data[v2].co) * w2
            dst.data[i].co = hijo.data.shape_keys.key_blocks['Basis'].data[i].co + off
    return hijo


def gesto(personaje, nombre, valor, frame=None):
    """Pone (y opcionalmente fija en un fotograma) una unidad de expresión en cuerpo, pestañas y cejas a la vez."""
    objs = [personaje['cuerpo']] + [o for o in personaje['extra'].values() if o is not None and o.type == 'MESH']
    for o in objs:
        if o.data.shape_keys and nombre in o.data.shape_keys.key_blocks:
            k = o.data.shape_keys.key_blocks[nombre]
            k.value = valor * (0.82 if (o is not personaje['cuerpo'] and 'closure' in nombre) else 1.0)   # las pestañas bajan algo menos que el párpado
            if frame is not None: k.keyframe_insert('value', frame=frame)


def seguir_piel(obj, body):
    """El objeto (pestañas, cejas, ropa) sigue la piel: pose, parpadeo y gestos (Surface Deform)."""
    for m in list(obj.modifiers):
        if m.type == 'ARMATURE': obj.modifiers.remove(m)
    sd = obj.modifiers.new('piel', 'SURFACE_DEFORM'); sd.target = body; sd.falloff = 4
    bpy.context.view_layer.objects.active = obj
    with bpy.context.temp_override(object=obj, active_object=obj):
        bpy.ops.object.surfacedeform_bind(modifier='piel')
    obj.modifiers.move(len(obj.modifiers) - 1, 0)
    return sd


def huesos_reposo(rig):
    return {b.name: (rig.matrix_world @ b.head_local, rig.matrix_world @ b.tail_local) for b in rig.data.bones}


def crear_humano(nombre, macro, piel, ojos='brownlight', pestanas='eyelashes01', cejas='eyebrow001', targets=None, sub=1):
    m = TargetService.get_default_macro_info_dict(); r = macro.pop('race', None); m.update(macro)
    if r: m['race'] = r
    b = HumanService.create_human(macro_detail_dict=m); b.name = nombre
    for t, v in (targets or {}).items():
        sub_ = t.split('/')[0]
        TargetService.load_target(b, f'{MPFB}/targets/{t}.target.gz', weight=v, name=t.split('/')[-1])
    TargetService.bake_targets(b)          # la forma final pasa a ser la malla base (pelo, ropa y rig parten de ella)
    rig = HumanService.add_builtin_rig(b, 'default'); rig.name = nombre + '_rig'
    HumanService.set_character_skin(f'{A}/skins/{piel}/{piel}.mhmat', b, skin_type='ENHANCED_SSS')
    extra = {}
    ojo = HumanService.add_mhclo_asset(f'{A}/eyes/high-poly/high-poly.mhclo', b, asset_type='Eyes', material_type='MAKESKIN')
    extra['ojos'] = ojo
    if ojos and ojo:
        try:
            from bl_ext.user_default.mpfb.services.materialservice import MaterialService
        except Exception: pass
    for typ, f in [('Eyelashes', f'{A}/eyelashes/{pestanas}/{pestanas}.mhclo'), ('Eyebrows', f'{A}/eyebrows/{cejas}/{cejas}.mhclo')]:
        if f.endswith('/None.mhclo') or ('None' in f): continue
        o = HumanService.add_mhclo_asset(f, b, asset_type=typ, material_type='MAKESKIN', set_up_rigging=True)
        extra[typ] = o
    sd = b.modifiers.new('sub', 'SUBSURF'); sd.levels = sub; sd.render_levels = sub
    return b, rig, extra


def hijos_malla(rig):
    return [o for o in bpy.data.objects if o.parent in (rig,) and o.type == 'MESH']


def pose(rig, rot, modo='XYZ'):
    """rot: {hueso: (x, y, z) en grados}, rotación local del hueso."""
    for n, (x, y, z) in rot.items():
        pb = rig.pose.bones.get(n)
        if not pb: print('sin hueso', n); continue
        pb.rotation_mode = modo; pb.rotation_euler = Euler((math.radians(x), math.radians(y), math.radians(z)), modo)


def apuntar(rig, orden):
    """orden: [(hueso, (x, y, z)), …] de padre a hijo. Orienta cada hueso hacia esa dirección en el espacio del rig
    (de pie: +Z arriba, -Y delante, +X lado izquierdo del personaje). Deja la rotación como cuaternión local."""
    from mathutils import Quaternion
    for n, d in orden:
        pb = rig.pose.bones[n]; pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = (1, 0, 0, 0)
        bpy.context.view_layer.update()
        cur = (pb.tail - pb.head).normalized(); q = cur.rotation_difference(Vector(d).normalized())
        R = pb.matrix.to_3x3().normalized()
        pb.rotation_quaternion = (R.inverted() @ q.to_matrix() @ R).to_quaternion()
    bpy.context.view_layer.update()


def rot_local(rig, n, eje, grados):
    """Gira un hueso sobre uno de sus ejes locales (después de apuntar), p. ej. para torcer el antebrazo."""
    from mathutils import Quaternion
    pb = rig.pose.bones[n]; pb.rotation_mode = 'QUATERNION'
    ax = {'X': (1, 0, 0), 'Y': (0, 1, 0), 'Z': (0, 0, 1)}[eje]
    pb.rotation_quaternion = pb.rotation_quaternion @ Quaternion(ax, math.radians(grados))


TUMBADO = [   # bebé boca arriba durmiendo: brazos en «W» junto a la cara, piernas en rana
    ('upperarm01.L', (0.95, -0.15, -0.05)), ('upperarm01.R', (-0.95, -0.15, -0.05)),
    ('lowerarm01.L', (0.25, -0.35, 0.9)), ('lowerarm01.R', (-0.25, -0.35, 0.9)),
    ('upperleg01.L', (0.55, -0.6, -0.55)), ('upperleg01.R', (-0.55, -0.6, -0.55)),
    ('lowerleg01.L', (0.15, 0.25, -0.95)), ('lowerleg01.R', (-0.15, 0.25, -0.95)),
]


# ------------------------------------------------------------------ bebé
BEBE_TARGETS = {
    # pocos retoques sobre la edad mínima de MakeHuman: cabeza redonda, frente amplia, ojos grandes, mofletes suaves
    'cheek/l-cheek-volume-incr': 0.25, 'cheek/r-cheek-volume-incr': 0.25, 
    'eyes/l-eye-scale-incr': 0.45, 'eyes/r-eye-scale-incr': 0.45, 
    'head/head-round': 0.8, 'head/head-age-decr': 1.0,
    'head/head-scale-vert-decr': 0.25, 'forehead/forehead-trans-forward': 0.2,
    'nose/nose-scale-horiz-decr': 0.15, 'nose/nose-scale-vert-decr': 0.2, 'nose/nose-scale-depth-decr': 0.3,
    'mouth/mouth-upperlip-volume-incr': 0.15,
    'neck/neck-scale-vert-decr': 0.9, 'neck/neck-scale-horiz-incr': 0.3,
    'chin/chin-prominent-decr': 0.3,
}
EXPRESION = ['eye-left-closure', 'eye-right-closure', 'mouth-pursing', 'mouth-protusion', 'mouth-open', 'mouth-depression', 'mouth-corner-puller',
             'eyebrows-left-inner-up', 'eyebrows-right-inner-up', 'eye-left-slit', 'eye-right-slit', 'mouth-compression']


def _existe(t):
    return os.path.exists(f'{MPFB}/targets/{t}.target.gz')


def crear_bebe(nombre='bebe', altura=0.70, ropa=((0.28, 0.55, 0.86), (0.97, 0.96, 0.92), 22.0), iris=os.path.join(TEX, 'bebe_eye.png')):
    tg = {t: v for t, v in {**BEBE_TARGETS, **json.loads(os.environ.get('BEBE_EXTRA', '{}'))}.items() if _existe(t)}
    b, rig, ex = crear_humano(nombre, dict(gender=0.45, age=0.0, muscle=0.25, weight=0.65, proportions=0.5, height=0.0,
                                          race={'asian': 0.05, 'caucasian': 0.9, 'african': 0.05}),
                              'blindsaypatten_uniform_skin_texture', pestanas='eyelashes01', cejas='eyebrow001', targets=tg)
    unidades(b, EXPRESION)
    ojos(ex.get('ojos'), iris)
    # cejas y pestañas finas y claras, de bebé
    for k, f in (('Eyebrows', 0.2), ('Eyelashes', 0.8)):
        o = ex.get(k)
        if not o: continue
        for ms in o.material_slots:
            if not ms.material: continue
            nt = ms.material.node_tree
            for n in nt.nodes:
                if n.type == 'BSDF_PRINCIPLED':
                    a = n.inputs['Alpha']
                    if a.is_linked:
                        mt = nt.nodes.new('ShaderNodeMath'); mt.operation = 'MULTIPLY'; mt.inputs[1].default_value = f
                        nt.links.new(a.links[0].from_socket, mt.inputs[0]); nt.links.new(mt.outputs[0], a)
                    else: a.default_value = f
    for k in ('Eyebrows', 'Eyelashes'):
        if ex.get(k): copiar_shapekeys(b, ex[k], EXPRESION, f"{A}/{k.lower()}/{'eyelashes01' if k == 'Eyelashes' else 'eyebrow001'}/{'eyelashes01' if k == 'Eyelashes' else 'eyebrow001'}.mhclo")
    sin_pestanas_inferiores(ex.get('Eyelashes'), rig)
    piel_rosada(b)
    pelusa(b)
    for k, v in REPOSO_CARA.items(): gesto(dict(cuerpo=b, extra=ex), k, v)
    pelele = ropa_desde_piel(b, rig, nombre + '_pelele', ropa)
    # escala real: bebé de ~9 meses, 70 cm
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); me = b.evaluated_get(dg).to_mesh()
    h = max(v.co.z for v in me.vertices) - min(v.co.z for v in me.vertices); b.evaluated_get(dg).to_mesh_clear()
    rig.scale = (altura / h,) * 3
    bpy.context.view_layer.update()
    return dict(cuerpo=b, rig=rig, extra=ex, ropa=pelele)


REPOSO_CARA = {'eye-left-closure': 0.1, 'eye-right-closure': 0.1, 'mouth-corner-puller': 0.08}   # mirada suave, comisuras relajadas


def sin_pestanas_inferiores(o, rig):
    """Los bebés casi no tienen pestañas inferiores visibles: se borran las de abajo (por debajo del centro del ojo)."""
    if not o: return
    bpy.context.view_layer.update()
    for lado in ('L', 'R'):
        pass
    me = o.data; bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
    # cada ojo: centro del hueso del ojo en coordenadas de la malla (antes de escalar el rig)
    cz = {}
    for lado in ('L', 'R'):
        pb = rig.data.bones['eye.' + lado]; cz[lado] = (o.matrix_world.inverted() @ (rig.matrix_world @ pb.head_local))
    borrar = [v for v in bm.verts if v.co.z < cz['L' if v.co.x > 0 else 'R'].z - 0.002]
    bmesh.ops.delete(bm, geom=borrar, context='VERTS'); bm.to_mesh(me); bm.free()


def ojos(o, iris='blue'):
    """Iris del color pedido y córnea húmeda (brillo y barniz)."""
    if not o: return
    for ms in o.material_slots:
        m = ms.material
        if not m: continue
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image:
                n.image = bpy.data.images.load(iris if iris.endswith('.png') else f'{A}/eyes/materials/{iris}_eye.png', check_existing=True)
            if n.type == 'BSDF_PRINCIPLED':
                n.inputs['Roughness'].default_value = 0.04; n.inputs['Coat Weight'].default_value = 1.0; n.inputs['Coat Roughness'].default_value = 0.02
                n.inputs['Subsurface Weight'].default_value = 0.0


def piel_rosada(b):
    """Piel de bebé: más cálida y sonrosada, poros casi invisibles, más translucidez (dentro del grupo de piel de MPFB)."""
    hechos = set()
    for ms in b.material_slots:
        m = ms.material
        if not m or not m.use_nodes: continue
        for gn in m.node_tree.nodes:
            if gn.type != 'GROUP' or not gn.node_tree: continue
            ins = gn.inputs
            for k, v in (('Pore strength', 0.04), ('SSS strength', 0.9), ('SSS radius scale', 1.4), ('Roughness', 0.58), ('Contrast', 0.0)):
                if k in ins: ins[k].default_value = v
            g = gn.node_tree
            if g.name in hechos: continue
            hechos.add(g.name)
            bc = next((n for n in g.nodes if n.type == 'BRIGHTCONTRAST'), None)
            if not bc: continue
            hsv = g.nodes.new('ShaderNodeHueSaturation'); hsv.inputs['Saturation'].default_value = 1.12; hsv.inputs['Value'].default_value = 1.0
            hsv.inputs['Hue'].default_value = 0.498
            outs = list(bc.outputs['Color'].links)
            g.links.new(bc.outputs['Color'], hsv.inputs['Color'])
            for l in outs: g.links.new(hsv.outputs['Color'], l.to_socket)


def pelusa(b, color_melanina=0.62):
    """Pelusa de bebé en el cuero cabelludo (pelo de partículas, Principled Hair)."""
    s = bpy.data.particles.new('pelusa')
    s.type = 'HAIR'; s.use_advanced_hair = True; s.count = 7000
    s.child_type = 'INTERPOLATED'; s.rendered_child_count = 8; s.child_percent = 2
    s.clump_factor = 0.1; s.roughness_2 = 0.02; s.roughness_endpoint = 0.01
    s.root_radius = 0.6; s.tip_radius = 0.0; s.radius_scale = 0.00009; s.use_hair_bspline = True
    s.normal_factor = 0.0005; s.tangent_factor = 0.0012; s.tangent_phase = 0.25   # pelo de ~9 mm, casi tumbado
    ps = b.modifiers.new('pelusa', 'PARTICLE_SYSTEM'); ps.particle_system.settings = s
    ps.particle_system.vertex_group_density = 'scalp'; ps.particle_system.vertex_group_length = 'scalp'
    m = bpy.data.materials.new('pelusa'); m.use_nodes = True; nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL': nt.nodes.remove(n)
    h = nt.nodes.new('ShaderNodeBsdfHairPrincipled'); h.parametrization = 'MELANIN'
    h.inputs['Melanin'].default_value = color_melanina; h.inputs['Melanin Redness'].default_value = 0.45; h.inputs['Roughness'].default_value = 0.4
    nt.links.new(h.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    b.data.materials.append(m); s.material = len(b.data.materials)
    return ps


def ropa_desde_piel(b, rig, nombre, ropa):
    """Pelele de punto con pies: copia de la piel desde el cuello hasta tobillos/pies, sin manos, separado 4 mm."""
    color, motivo_col, motivo_esc = ropa
    H = huesos_reposo(rig)
    zc = H['neck01'][0].z - 0.012                                     # cuello del pelele (base del cuello)
    xm = abs(H['wrist.L'][0].x) * 0.97                               # puño
    me = b.data; grp = b.vertex_groups['body'].index
    keep = set()
    for v in me.vertices:
        if not any(g.group == grp and g.weight > 0.5 for g in v.groups): continue
        p = b.matrix_world @ v.co
        if p.z > zc: continue
        if abs(p.x) > xm and p.z > H['pelvis.L'][0].z: continue
        keep.add(v.index)
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
    sk = bm.verts.layers.shape  # sin shape keys en la ropa
    for f in [f for f in bm.faces if not all(v.index in keep for v in f.verts)]: bm.faces.remove(f)
    for v in [v for v in bm.verts if not v.link_faces]: bm.verts.remove(v)
    m2 = bpy.data.meshes.new(nombre); bm.to_mesh(m2); bm.free()
    for k in list(m2.shape_keys.key_blocks) if m2.shape_keys else []: pass
    o = bpy.data.objects.new(nombre, m2); b.users_collection[0].objects.link(o)
    for g in b.vertex_groups: o.vertex_groups.new(name=g.name)          # mismos índices: la capa de pesos viene copiada de la piel
    o.matrix_world = b.matrix_world.copy(); o.parent = rig; o.matrix_parent_inverse = rig.matrix_world.inverted()
    if o.data.shape_keys:
        o.active_shape_key_index = 0
        with bpy.context.temp_override(object=o, active_object=o): bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    uv = o.data.uv_layers.new(name='rayas')            # coordenadas de reposo: las rayas siguen al tejido al posar
    for lp in o.data.loops:
        co = o.data.vertices[lp.vertex_index].co; uv.data[lp.index].uv = (co.x, co.z)
    o.data.materials.clear(); o.data.materials.append(tela_punto(nombre + '_tela', color, escala=900, motivo=(motivo_col, motivo_esc)))
    for p in o.data.polygons: p.use_smooth = True
    d = o.modifiers.new('holgura', 'DISPLACE'); d.strength = 0.0018; d.mid_level = 0.0     # arrugas: hasta 2,5 mm
    tx = bpy.data.textures.new(nombre + '_arrugas', 'CLOUDS'); tx.noise_scale = 0.04; d.texture = tx; d.texture_coords = 'OBJECT'
    d2 = o.modifiers.new('base', 'DISPLACE'); d2.strength = 0.0016; d2.mid_level = 0.0
    so = o.modifiers.new('grosor', 'SOLIDIFY'); so.thickness = 0.0012; so.offset = 1
    sb = o.modifiers.new('sub', 'SUBSURF'); sb.levels = 1; sb.render_levels = 1
    ar = o.modifiers.new('rig', 'ARMATURE'); ar.object = rig; o.modifiers.move(len(o.modifiers) - 1, 0)
    return o


# ------------------------------------------------------------------ chupete y miel
def miel_mat(nombre='miel', densidad=60):
    m = mat(nombre, (1.0, 0.62, 0.12), rough=0.03, trans=1.0, ior=1.49, coat=0.3)
    nt = m.node_tree; v = nt.nodes.new('ShaderNodeVolumeAbsorption'); v.inputs['Color'].default_value = (0.98, 0.55, 0.08, 1); v.inputs['Density'].default_value = densidad
    nt.links.new(v.outputs[0], nt.nodes['Material Output'].inputs['Volume'])
    return m


def revolucion(nombre, perfil, seg=48):
    """Sólido de revolución alrededor del eje Z a partir de [(r, z)…] (de abajo arriba)."""
    bm = bmesh.new(); anillos = []
    for r, z in perfil:
        anillos.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)])
    for a, c in zip(anillos, anillos[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], c[(i + 1) % seg], c[i]))
    bmesh.ops.contextual_create(bm, geom=anillos[-1]); bmesh.ops.contextual_create(bm, geom=anillos[0])
    me = bpy.data.meshes.new(nombre); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(nombre, me); bpy.context.scene.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    return o


def crear_chupete(nombre='chupete', color=(0.45, 0.82, 0.72), con_miel=True):
    """Chupete real a escala (m): escudo translúcido con dos respiraderos, anilla, tetina de silicona y gota de miel.
    Eje: la tetina apunta a +Y."""
    raiz = bpy.data.objects.new(nombre, None); bpy.context.scene.collection.objects.link(raiz)
    # tetina (silicona lechosa), de la base (y=0) a la punta (y=0.026)
    per = [(0.0045, 0.0), (0.0042, 0.004), (0.0035, 0.009), (0.0048, 0.014), (0.0068, 0.019), (0.0070, 0.022), (0.0058, 0.0252), (0.0030, 0.0270), (0.0005, 0.0274)]
    t = revolucion(nombre + '_tetina', per); t.rotation_euler = (math.radians(-90), 0, 0)
    sil = mat('silicona', (0.95, 0.88, 0.75), rough=0.25, trans=0.6, sss=0.4, ior=1.41); t.data.materials.append(sil)
    t.modifiers.new('sub', 'SUBSURF').levels = 1; t.parent = raiz
    # escudo: óvalo curvado 4,6 × 3,4 cm, 2,5 mm, con respiraderos
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=1)
    e = bpy.context.object; e.name = nombre + '_escudo'; e.scale = (0.023, 0.0016, 0.017); e.location = (0, -0.0005, 0)
    bpy.ops.object.transform_apply(scale=True, location=False)
    for v in e.data.vertices: v.co.y -= 18.0 * (v.co.x ** 2 + 0.6 * v.co.z ** 2)        # curvatura hacia la cara
    for sx in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(radius=0.0034, depth=0.02, location=(sx * 0.0125, 0, 0.002), rotation=(math.radians(90), 0, 0))
        h = bpy.context.object; bo = e.modifiers.new('resp', 'BOOLEAN'); bo.object = h; bo.operation = 'DIFFERENCE'; h.hide_render = True; h.hide_viewport = True; h.parent = raiz
    pl = mat('plastico_escudo', color, rough=0.12, trans=0.75, ior=1.49, coat=0.5); e.data.materials.append(pl)
    for p in e.data.polygons: p.use_smooth = True
    e.parent = raiz
    # botón y anilla
    bpy.ops.mesh.primitive_cylinder_add(radius=0.0075, depth=0.006, location=(0, -0.0055, 0), rotation=(math.radians(90), 0, 0))
    bt = bpy.context.object; bt.name = nombre + '_boton'; bv = bt.modifiers.new('bisel', 'BEVEL'); bv.width = 0.0012; bv.segments = 4
    po = mat('plastico_boton', (0.97, 0.96, 0.93), rough=0.2, coat=0.6); bt.data.materials.append(po); bt.parent = raiz
    for p in bt.data.polygons: p.use_smooth = True
    bpy.ops.mesh.primitive_torus_add(major_radius=0.0115, minor_radius=0.0019, major_segments=64, minor_segments=16, location=(0, -0.0085, -0.011), rotation=(0, 0, 0))
    an = bpy.context.object; an.name = nombre + '_anilla'; an.rotation_euler = (math.radians(0), 0, 0); an.data.materials.append(po); an.parent = raiz
    for p in an.data.polygons: p.use_smooth = True
    gota = None
    if con_miel:
        miel = miel_mat()
        # capa de miel sobre la punta de la tetina y gota colgando
        c = revolucion(nombre + '_capa_miel', [(0.0068, 0.0195), (0.0074, 0.022), (0.0062, 0.0255), (0.0034, 0.0276), (0.0006, 0.028)])
        c.rotation_euler = (math.radians(-90), 0, 0); c.data.materials.append(miel); c.parent = raiz
        sm = c.modifiers.new('sub', 'SUBSURF'); sm.levels = 2
        bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=0.0032, location=(0, 0.0215, -0.0072))
        gota = bpy.context.object; gota.name = nombre + '_gota'; gota.scale = (1, 1, 1.35)
        for v in gota.data.vertices:
            if v.co.z > 0: v.co.x *= 0.8; v.co.y *= 0.8
        gota.data.materials.append(miel); gota.parent = raiz
        for p in gota.data.polygons: p.use_smooth = True
    return raiz, gota


def crear_tarro(nombre='tarro', h=0.11, r=0.042, nivel=0.8):
    """Tarro de vidrio con miel, tapa metálica dorada y etiqueta de papel kraft lisa (sin marca)."""
    raiz = bpy.data.objects.new(nombre, None); bpy.context.scene.collection.objects.link(raiz)
    per = [(0.0, 0.0), (r - 0.006, 0.0), (r, 0.006), (r, h - 0.02), (r - 0.006, h - 0.008), (r - 0.006, h)]
    v = revolucion(nombre + '_vidrio', per); s = v.modifiers.new('grosor', 'SOLIDIFY'); s.thickness = 0.003; s.offset = -1
    v.modifiers.new('sub', 'SUBSURF').levels = 1
    vid = mat('vidrio', (0.95, 0.97, 0.96), rough=0.02, trans=1.0, ior=1.5); v.data.materials.append(vid); v.parent = raiz
    hm = (h - 0.02) * nivel
    m = revolucion(nombre + '_miel', [(0.0, 0.0032), (r - 0.0065, 0.0032), (r - 0.0033, 0.008), (r - 0.0033, hm)])
    m.data.materials.append(miel_mat('miel_tarro', 9)); m.parent = raiz
    for p in m.data.polygons: p.use_smooth = True
    t = revolucion(nombre + '_tapa', [(0.0, h + 0.012), (r - 0.002, h + 0.012), (r + 0.002, h + 0.009), (r + 0.002, h - 0.004), (r - 0.004, h - 0.004)])
    t.modifiers.new('sub', 'SUBSURF').levels = 1
    oro = mat('tapa', (0.9, 0.68, 0.32), rough=0.25, metal=1.0); bump_ruido(oro, 300, 0.05); t.data.materials.append(oro); t.parent = raiz
    for p in t.data.polygons: p.use_smooth = True
    e = revolucion(nombre + '_etiqueta', [(r + 0.0006, h * 0.25), (r + 0.0006, h * 0.62)], seg=64)
    for f in e.data.polygons:
        if abs(f.normal.z) > 0.5: f.select = True
    kraft = mat('kraft', (0.62, 0.45, 0.28), rough=0.9); bump_ruido(kraft, 400, 0.1); e.data.materials.append(kraft); e.parent = raiz
    return raiz


# ------------------------------------------------------------------ render
def cycles(muestras=128, ancho=720, alto=1280, desenfoque=False):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
    sc.cycles.samples = muestras; sc.cycles.use_adaptive_sampling = True
    sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.max_bounces = 8; sc.cycles.diffuse_bounces = 3; sc.cycles.glossy_bounces = 3; sc.cycles.transmission_bounces = 8; sc.cycles.transparent_max_bounces = 12
    sc.render.use_persistent_data = True; sc.cycles.adaptive_threshold = 0.03
    sc.render.resolution_x = ancho; sc.render.resolution_y = alto; sc.render.resolution_percentage = 100
    sc.render.use_motion_blur = desenfoque; sc.render.motion_blur_shutter = 0.5
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.render.fps = 30
    return sc


def camara(nombre, pos, mira, lente=50, f_stop=None, foco=None):
    c = bpy.data.objects.new(nombre, bpy.data.cameras.new(nombre)); bpy.context.scene.collection.objects.link(c)
    c.location = pos; c.rotation_euler = (Vector(mira) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = lente
    c.data.sensor_width = 36; c.data.clip_start = 0.002
    if f_stop:
        c.data.dof.use_dof = True; c.data.dof.aperture_fstop = f_stop
        c.data.dof.focus_distance = foco if foco else (Vector(mira) - Vector(pos)).length
    bpy.context.scene.camera = c
    return c


def mirar(c, pos, mira):
    c.location = pos; c.rotation_euler = (Vector(mira) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()


def luz_area(nombre, pos, mira, energia, tam, color=(1, 1, 1), forma='RECTANGLE', tam_y=None):
    l = bpy.data.lights.new(nombre, 'AREA'); l.energy = energia; l.size = tam; l.color = color; l.shape = forma
    if tam_y: l.size_y = tam_y
    o = bpy.data.objects.new(nombre, l); bpy.context.scene.collection.objects.link(o)
    o.location = pos; o.rotation_euler = (Vector(mira) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    return o


def mundo(color=(0.5, 0.55, 0.62), fuerza=0.3):
    w = bpy.data.worlds.new('mundo'); bpy.context.scene.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (*color, 1); bg.inputs[1].default_value = fuerza
    return w


# ------------------------------------------------------------------ adultos
def crear_adulto(nombre, edad=0.5, genero=0.0, piel='middleage_caucasian_female', ropa=('female_casualsuit01',), pelo='bob02',
                 peso=0.55, ojos_c='brownlight', color_pelo=None, cejas='eyebrow006', pestanas='eyelashes02'):
    b, rig, ex = crear_humano(nombre, dict(gender=genero, age=edad, muscle=0.45, weight=peso, proportions=0.6, height=0.45,
                                          race={'asian': 0.03, 'caucasian': 0.94, 'african': 0.03}), piel, pestanas=pestanas, cejas=cejas)
    unidades(b, EXPRESION)
    for k, nombre_a in (('Eyebrows', cejas), ('Eyelashes', pestanas)):
        if ex.get(k): copiar_shapekeys(b, ex[k], EXPRESION, f'{A}/{k.lower()}/{nombre_a}/{nombre_a}.mhclo')
    ojos(ex.get('ojos'), ojos_c)
    for r in ropa:
        o = HumanService.add_mhclo_asset(f'{A}/clothes/{r}/{r}.mhclo', b, asset_type='Clothes', material_type='MAKESKIN', set_up_rigging=True)
        ex['ropa_' + r] = o
        if r == 'male_casualsuit06' and o: cambiar_textura(o, 'casualsuit06', os.path.join(TEX, 'casualsuit06_liso.png'))   # sin logotipos
    if pelo:
        o = HumanService.add_mhclo_asset(f'{A}/hair/{pelo}/{pelo}.mhclo', b, asset_type='Hair', material_type='MAKESKIN', set_up_rigging=True)
        ex['pelo'] = o
        if color_pelo and o: tenir(o, color_pelo)
    return dict(cuerpo=b, rig=rig, extra=ex)


def cambiar_textura(o, contiene, ruta):
    img = bpy.data.images.load(ruta, check_existing=True)
    for ms in o.material_slots:
        if not ms.material: continue
        for nt in [ms.material.node_tree] + [n.node_tree for n in ms.material.node_tree.nodes if n.type == 'GROUP' and n.node_tree]:
            for n in nt.nodes:
                if n.type == 'TEX_IMAGE' and n.image and contiene in n.image.name and 'diffuse' in n.image.name: n.image = img


def tenir(o, color):
    """Tiñe un objeto con material de MPFB: multiplica lo que llega a 'Base Color' por un color."""
    for ms in o.material_slots:
        if not ms.material: continue
        for nt in [ms.material.node_tree] + [n.node_tree for n in ms.material.node_tree.nodes if n.type == 'GROUP' and n.node_tree]:
            for p in [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED']:
                bc = p.inputs['Base Color']
                mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1.0
                mx.inputs['B'].default_value = (*color, 1)
                if bc.is_linked: nt.links.new(bc.links[0].from_socket, mx.inputs['A'])
                else: mx.inputs['A'].default_value = bc.default_value[:]
                nt.links.new(mx.outputs['Result'], bc)


def ik(rig, hueso, objetivo, cadena=3, polo=None, polo_ang=0):
    c = rig.pose.bones[hueso].constraints.new('IK'); c.target = objetivo; c.chain_count = cadena
    if polo: c.pole_target = polo; c.pole_angle = math.radians(polo_ang)
    return c


def vacio(nombre, pos=(0, 0, 0)):
    e = bpy.data.objects.new(nombre, None); bpy.context.scene.collection.objects.link(e); e.location = pos; e.empty_display_size = 0.03
    return e


def llave(o, prop, frames_valores, interp='BEZIER'):
    """frames_valores: [(frame, valor)…]; valor escalar o tupla."""
    for f, v in frames_valores:
        setattr(o, prop, v); o.keyframe_insert(prop, frame=f)
    if o.animation_data and o.animation_data.action:
        for fc in _fcurves(o.animation_data.action):
            for k in fc.keyframe_points: k.interpolation = interp


def _fcurves(action):
    try:
        return list(action.fcurves)
    except AttributeError:   # acciones por capas (Blender 4.4+)
        out = []
        for ly in action.layers:
            for st in ly.strips:
                for cb in st.channelbags: out.extend(cb.fcurves)
        return out


def suelo_bebe(B, z_colchon):
    """Apoya al bebé (ya posado) sobre el colchón: el punto más bajo de la piel toca z_colchon."""
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); b = B['cuerpo']
    me = b.evaluated_get(dg).to_mesh(); mw = b.matrix_world
    zmin = min((mw @ v.co).z for v in me.vertices); b.evaluated_get(dg).to_mesh_clear()
    B['rig'].location.z += z_colchon - zmin + 0.004
    bpy.context.view_layer.update()


def punto_boca(B):
    """Posición en el mundo del centro de la boca (entre los labios), para acercar el chupete."""
    bpy.context.view_layer.update(); rig = B['rig']
    pb = rig.pose.bones.get('oris01') or rig.pose.bones['jaw']
    return rig.matrix_world @ pb.head


# ------------------------------------------------------------------ decorados
def madera(nombre, color=(0.55, 0.36, 0.2), escala=6.0, vetas=1.0):
    m = mat(nombre, color, rough=0.45, coat=0.25); nt = m.node_tree; p = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, 12)
    w = nt.nodes.new('ShaderNodeTexWave'); w.wave_type = 'RINGS'; w.inputs['Scale'].default_value = escala; w.inputs['Distortion'].default_value = 6; w.inputs['Detail'].default_value = 4
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (*[c * 0.72 for c in color], 1); cr.color_ramp.elements[1].color = (*color, 1)
    b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = 0.08 * vetas
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], w.inputs['Vector'])
    nt.links.new(w.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], p.inputs['Base Color'])
    nt.links.new(w.outputs['Fac'], b.inputs['Height']); nt.links.new(b.outputs['Normal'], p.inputs['Normal'])
    return m


def tarima(color=(0.6, 0.42, 0.26)):
    """Suelo de tablas de roble: ladrillos largos con tono distinto por tabla + vetas + barniz satinado."""
    m = mat('tarima', color, rough=0.35, coat=0.15); nt = m.node_tree; p = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    br = nt.nodes.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = 1.0; br.inputs['Mortar Size'].default_value = 0.004
    br.inputs['Brick Width'].default_value = 1.2; br.inputs['Row Height'].default_value = 0.14; br.offset = 0.37
    br.inputs['Color1'].default_value = (*[c * 1.08 for c in color], 1); br.inputs['Color2'].default_value = (*[c * 0.8 for c in color], 1)
    br.inputs['Mortar'].default_value = (0.12, 0.08, 0.05, 1)
    w = nt.nodes.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = 3; w.inputs['Detail'].default_value = 8
    mpv = nt.nodes.new('ShaderNodeMapping'); mpv.inputs['Scale'].default_value = (1.5, 40, 1)
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 0.35
    bmp = nt.nodes.new('ShaderNodeBump'); bmp.inputs['Strength'].default_value = 0.25
    nt.links.new(tc.outputs['Object'], br.inputs['Vector']); nt.links.new(tc.outputs['Object'], mpv.inputs['Vector']); nt.links.new(mpv.outputs['Vector'], w.inputs['Vector'])
    nt.links.new(br.outputs['Color'], mx.inputs['A']); nt.links.new(w.outputs['Color'], mx.inputs['B'])
    nt.links.new(mx.outputs['Result'], p.inputs['Base Color']); nt.links.new(br.outputs['Fac'], bmp.inputs['Height'])
    nt.links.new(bmp.outputs['Normal'], p.inputs['Normal'])
    return m


def caja(nombre, dim, pos, material=None, bisel=0.004, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos, rotation=rot); o = bpy.context.object; o.name = nombre; o.scale = dim
    bpy.ops.object.transform_apply(scale=True)
    if bisel:
        bv = o.modifiers.new('bisel', 'BEVEL'); bv.width = bisel; bv.segments = 3; bv.limit_method = 'ANGLE'
        for p in o.data.polygons: p.use_smooth = True
        o.data.shade_smooth() if hasattr(o.data, 'shade_smooth') else None
    if material: o.data.materials.append(material)
    return o


def cilindro(nombre, r, h, pos, material=None, rot=(0, 0, 0), v=24):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=pos, rotation=rot, vertices=v); o = bpy.context.object; o.name = nombre
    for p in o.data.polygons: p.use_smooth = True
    if material: o.data.materials.append(material)
    return o


def pared_pintada(color=(0.86, 0.8, 0.72)):
    m = mat('pared', color, rough=0.85); bump_ruido(m, 120, 0.04)
    return m


def tela_lisa(nombre, color, escala=600):
    return tela_punto(nombre, color, escala=escala)


def cuarto(x0=-2.0, x1=2.0, y0=-2.2, y1=1.6, h=2.6, color_pared=(0.86, 0.8, 0.72), ventana=True):
    """Habitación: suelo de tarima, paredes pintadas, rodapié y ventana con cortinas (luz de sol por ella)."""
    sue = tarima()
    bpy.ops.mesh.primitive_plane_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, 0)); s = bpy.context.object; s.name = 'suelo'
    s.scale = (x1 - x0, y1 - y0, 1); bpy.ops.object.transform_apply(scale=True); s.data.materials.append(sue)
    pm = pared_pintada(color_pared)
    caja('pared_fondo', (x1 - x0, 0.1, h), ((x0 + x1) / 2, y1 + 0.05, h / 2), pm, 0)
    caja('pared_izq', (0.1, y1 - y0, h), (x0 - 0.05, (y0 + y1) / 2, h / 2), pm, 0)
    caja('pared_der', (0.1, y1 - y0, h), (x1 + 0.05, (y0 + y1) / 2, h / 2), pm, 0)
    caja('techo', (x1 - x0, y1 - y0, 0.1), ((x0 + x1) / 2, (y0 + y1) / 2, h + 0.05), mat('techo', (0.92, 0.9, 0.86), 0.9), 0)
    blanco = mat('rodapie', (0.93, 0.92, 0.9), 0.4)
    caja('rodapie', (x1 - x0, 0.015, 0.08), ((x0 + x1) / 2, y1 - 0.0075, 0.04), blanco, 0.002)
    if ventana:   # hueco en la pared izquierda con marco, cristal y cortinas
        pi = bpy.data.objects['pared_izq']; bo = pi.modifiers.new('hueco', 'BOOLEAN')
        hueco = caja('hueco', (0.4, 1.1, 1.3), (x0, 0.2, 1.45), None, 0); hueco.hide_render = True; hueco.hide_viewport = True; bo.object = hueco
        caja('marco_inf', (0.16, 1.16, 0.05), (x0 + 0.03, 0.2, 0.8), blanco, 0.004)
        caja('marco_sup', (0.12, 1.16, 0.05), (x0, 0.2, 2.1), blanco, 0.004)
        for yy in (-0.35, 0.75, 0.2):
            caja('marco_v', (0.12, 0.05, 1.3), (x0, yy, 1.45), blanco, 0.004)
        vid = mat('cristal', (0.95, 0.97, 1.0), rough=0.0, trans=1.0, ior=1.5); caja('cristal', (0.01, 1.1, 1.3), (x0, 0.2, 1.45), vid, 0)
        cort = tela_punto('cortina', (0.95, 0.93, 0.86), escala=500); nt = cort.node_tree; nt.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value = 0.35
        for i, yy in enumerate((-0.55, 0.95)):
            bpy.ops.mesh.primitive_plane_add(size=1, location=(x0 + 0.18, yy, 1.4)); c = bpy.context.object; c.name = f'cortina{i}'
            c.scale = (1, 0.45, 1.75); c.rotation_euler = (math.radians(90), 0, math.radians(90)); bpy.ops.object.transform_apply(scale=True, rotation=True)
            bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.subdivide(number_cuts=40); bpy.ops.object.mode_set(mode='OBJECT')
            for v in c.data.vertices: v.co.x += 0.04 * math.sin(v.co.y * 45 + i)        # pliegues
            c.data.materials.append(cort); sol = c.modifiers.new('g', 'SOLIDIFY'); sol.thickness = 0.004
            for p in c.data.polygons: p.use_smooth = True
        # cielo de la ventana
        cielo = mat('cielo_ventana', (0.7, 0.82, 1.0), emis=(0.75, 0.85, 1.0), emis_f=3.0)
        caja('exterior', (0.02, 1.4, 1.6), (x0 - 0.6, 0.2, 1.45), cielo, 0)
    return dict(sue=s)


def cuna(pos=(0, 0, 0), largo=1.24, ancho=0.66, z_col=0.42, alto=0.95, color_sabana=(0.95, 0.94, 0.9)):
    """Cuna de madera blanca con barrotes, colchón con sábana bajera y mantita de punto doblada."""
    raiz = vacio('cuna', pos); x, y, z = pos
    lac = mat('lacado', (0.92, 0.9, 0.86), rough=0.3, coat=0.4)
    piezas = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            piezas.append(caja('pata', (0.045, 0.045, alto), (x + sx * ancho / 2, y + sy * largo / 2, z + alto / 2), lac, 0.008))
    for sx in (-1, 1):
        piezas.append(caja('baranda_l', (0.035, largo, 0.04), (x + sx * ancho / 2, y, z + alto - 0.02), lac, 0.008))
        piezas.append(caja('baranda_lb', (0.035, largo, 0.04), (x + sx * ancho / 2, y, z + z_col - 0.06), lac, 0.008))
        n = 13
        for i in range(n):
            yy = y - largo / 2 + largo * (i + 0.5) / n
            piezas.append(cilindro('barrote', 0.011, alto - z_col + 0.04, (x + sx * ancho / 2, yy, z + (alto + z_col - 0.06) / 2), lac))
    for sy in (-1, 1):
        piezas.append(caja('cabecero_sup', (ancho, 0.035, 0.07), (x, y + sy * largo / 2, z + alto + (0.03 if sy > 0 else -0.01)), lac, 0.012))
        piezas.append(caja('cabecero_inf', (ancho, 0.035, 0.04), (x, y + sy * largo / 2, z + z_col - 0.06), lac, 0.008))
        for i in range(7):
            xx = x - ancho / 2 + ancho * (i + 0.5) / 7
            piezas.append(cilindro('barrote_c', 0.011, alto - z_col + 0.06, (xx, y + sy * largo / 2, z + (alto + z_col - 0.06) / 2), lac))
    col_ = caja('colchon', (ancho - 0.04, largo - 0.04, 0.12), (x, y, z + z_col - 0.06), tela_punto('sabana', color_sabana, escala=700), 0.03)
    piezas.append(col_)
    manta = caja('manta', (ancho - 0.1, 0.32, 0.035), (x, y - largo / 2 + 0.22, z + z_col + 0.018), tela_punto('manta', (0.58, 0.72, 0.78), escala=180), 0.015)
    piezas.append(manta)
    for p in piezas: p.parent = raiz
    return raiz, z + z_col


def movil(pos, color=((0.95, 0.75, 0.3), (0.55, 0.75, 0.85), (0.95, 0.6, 0.6), (0.7, 0.85, 0.6))):
    """Móvil de cuna con cuatro figuras de fieltro que giran."""
    raiz = vacio('movil', pos); fieltro = []
    brazo = cilindro('movil_eje', 0.004, 0.5, (pos[0], pos[1], pos[2] + 0.25), mat('alambre', (0.9, 0.9, 0.88), 0.3)); brazo.parent = raiz
    for i, c in enumerate(color):
        a = 2 * math.pi * i / 4
        hilo = cilindro('hilo', 0.0007, 0.18, (pos[0] + 0.15 * math.cos(a), pos[1] + 0.15 * math.sin(a), pos[2] - 0.09), mat('hilo', (0.95, 0.95, 0.95), 0.6))
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.035, location=(pos[0] + 0.15 * math.cos(a), pos[1] + 0.15 * math.sin(a), pos[2] - 0.2))
        f = bpy.context.object; f.scale = (1, 0.35, 1) if i % 2 else (1, 1, 1); f.data.materials.append(tela_punto('fieltro%d' % i, c, escala=900))
        for p in f.data.polygons: p.use_smooth = True
        hilo.parent = raiz; f.parent = raiz
    brazo2 = cilindro('movil_cruz', 0.003, 0.32, (pos[0], pos[1], pos[2]), mat('alambre2', (0.9, 0.9, 0.88), 0.3), rot=(0, math.radians(90), 0)); brazo2.parent = raiz
    brazo3 = cilindro('movil_cruz2', 0.003, 0.32, (pos[0], pos[1], pos[2]), mat('alambre3', (0.9, 0.9, 0.88), 0.3), rot=(math.radians(90), 0, 0)); brazo3.parent = raiz
    return raiz


def mesilla(pos, con_tarro=True, lampara=True):
    raiz = vacio('mesilla', pos); x, y, z = pos
    m = madera('mesilla_mad', (0.72, 0.55, 0.38), escala=5)
    caja('mesilla_cuerpo', (0.42, 0.36, 0.55), (x, y, 0.275), m, 0.01).parent = raiz
    caja('mesilla_cajon', (0.38, 0.01, 0.18), (x, y - 0.18, 0.38), m, 0.004).parent = raiz
    cilindro('tirador', 0.012, 0.02, (x, y - 0.195, 0.38), mat('laton', (0.85, 0.65, 0.35), 0.3, 1.0), rot=(math.radians(90), 0, 0)).parent = raiz
    lamp = None
    if lampara:
        cilindro('lampara_pie', 0.05, 0.22, (x + 0.1, y + 0.06, 0.66), mat('ceramica', (0.9, 0.86, 0.8), 0.2, coat=0.6)).parent = raiz
        pant = revolucion('pantalla', [(0.11, 0.78), (0.08, 0.95)], seg=48); pant.data.materials.append(mat('pantalla', (1.0, 0.92, 0.78), 0.7, trans=0.5, emis=(1.0, 0.75, 0.45), emis_f=3.0))
        s_ = pant.modifiers.new('g', 'SOLIDIFY'); s_.thickness = 0.003; pant.location = (x + 0.1, y + 0.06, 0); pant.parent = raiz
        lamp = bpy.data.lights.new('bombilla', 'POINT'); lamp.energy = 25; lamp.color = (1.0, 0.72, 0.42); lamp.shadow_soft_size = 0.05
        lo = bpy.data.objects.new('bombilla', lamp); bpy.context.scene.collection.objects.link(lo); lo.location = (x + 0.1, y + 0.06, 0.86); lo.parent = raiz
        lamp = lo
    tarro = None
    if con_tarro:
        tarro = crear_tarro(); tarro.location = (x - 0.08, y - 0.04, 0.55)
    return raiz, lamp, tarro
