"""Boîte à outils des merveilles englouties : volumes, érosion, occlusion, export compact.

Un monument = une fonction qui remplit la scène, puis finir(ident). Mètres, z vers le haut dans
Blender, façade vers -y (elle devient +z dans le site). Origine au sol, au centre.
Noms de matières reconnus par le site : pierre, appareil (joints d'après les uv), marbre, roche,
bronze, or. La teinte se donne par objet : teinter(obj, (r, g, b)) en linéaire.
Lancer avec un Python qui a bpy (pip install bpy).
"""
import math, os, random, subprocess, sys, time
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
random.seed(7)


def vider():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def matiere(nom):
    return bpy.data.materials.get(nom) or bpy.data.materials.new(nom)


def objet(nom, bm, mat='pierre', teinte=(.5, .48, .43)):
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(nom, me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(matiere(mat))
    o['teinte'] = tuple(teinte)
    return o


def teinter(o, rgb):
    o['teinte'] = tuple(rgb); return o


def poser(o, x=0, y=0, z=0, rz=0, rx=0, ry=0, s=1):
    s = s if hasattr(s, '__len__') else (s, s, s)
    o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Diagonal((*s, 1))
    return o


def boite(nom, l, p, h, arrondi=.0, seg=2, **k):
    """Pavé posé sur z = 0, arêtes adoucies : aucune arête parfaitement vive dans une ruine."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.transform(bm, matrix=Matrix.Translation((0, 0, h / 2)) @ Matrix.Diagonal((l, p, h, 1)), verts=bm.verts)
    if arrondi:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=arrondi, segments=seg, affect='EDGES', profile=.6)
    return objet(nom, bm, **k)


def tour(nom, profil, seg=32, angle=math.tau, **k):
    """Solide de révolution. profil : [(rayon, hauteur)…] de bas en haut."""
    bm = bmesh.new()
    ferme = abs(angle - math.tau) < 1e-6
    n = seg if ferme else seg + 1
    anneaux = []
    for r, z in profil:
        anneaux.append([bm.verts.new((max(r, 0) * math.cos(angle * i / seg), max(r, 0) * math.sin(angle * i / seg), z)) for i in range(n)] if r > 1e-5 else [bm.verts.new((0, 0, z))] * n)
    for a, b in zip(anneaux, anneaux[1:]):
        for i in range(seg):
            j = (i + 1) % n
            f = []
            for v in (a[i], a[j], b[j], b[i]):
                if v not in f:
                    f.append(v)
            if len(f) > 2:
                bm.faces.new(f)
    if ferme:
        for a, sens in ((anneaux[0], -1), (anneaux[-1], 1)):
            if len(set(a)) > 2:
                bm.faces.new(a if sens > 0 else a[::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return objet(nom, bm, **k)


def extrusion(nom, contour, ep, **k):
    """Contour fermé [(x, z)…] dans le plan de façade, épaissi de ep vers l'arrière (+y)."""
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, 0, z)) for x, z in contour])
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, ep, 0), verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return objet(nom, bm, **k)


def _appliquer(o):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); o.data = me
    return o


def booleen(o, outil, op='DIFFERENCE', garder=False):
    m = o.modifiers.new('b', 'BOOLEAN'); m.object = outil; m.operation = op; m.solver = 'EXACT'
    bpy.context.view_layer.update(); _appliquer(o)
    if not garder:
        bpy.data.objects.remove(outil)
    return o


def remailler(o, voxel):
    """Maillage régulier : à faire avant d'éroder une pièce taillée au booléen ou une sculpture."""
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
    return _appliquer(o)


def alleger(o, part):
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = part
    return _appliquer(o)


def fondre(objs):
    """Un seul objet (mêmes matières et teintes par sommet conservées)."""
    objs = [o for o in objs if o]
    for o in objs:
        _couleur(o)
    bpy.context.view_layer.update()
    with bpy.context.temp_override(active_object=objs[0], selected_editable_objects=objs, object=objs[0], selected_objects=objs):
        bpy.ops.object.join()
    return objs[0]


def mailler(o, cote):
    """Découpe jusqu'à des arêtes de `cote` mètres : nécessaire à l'érosion et à l'occlusion par sommet."""
    bm = bmesh.new(); bm.from_mesh(o.data)
    for _ in range(9):
        e = [x for x in bm.edges if x.calc_length() > cote * 1.4]
        if not e:
            break
        bmesh.ops.subdivide_edges(bm, edges=e, cuts=1, use_grid_fill=True)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.to_mesh(o.data); bm.free()
    return o


def eroder(o, force=.1, echelle=1.2, eclats=.0, graine=0):
    """Usure : bosses le long des normales, éclats sur les arêtes si `eclats` > 0."""
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update()
    M = o.matrix_world
    d = {}
    for v in bm.verts:
        p = (M @ v.co) / echelle + Vector((graine * 17.3, graine * 5.1, 0))
        h = noise.fractal(p, 1, 2.1, 4) * .55 + noise.fractal(p * .33, 1, 2, 2) * .6
        vif = sum(abs(e.calc_face_angle(0)) for e in v.link_edges) / max(1, len(v.link_edges))
        c = max(0, noise.noise(p * .8 + Vector((9, 3, 1))) + .1) * eclats * min(1, vif * 2.5)
        d[v] = v.normal * (h * force - c)
    for v, x in d.items():
        v.co += x
    bm.to_mesh(o.data); bm.free()
    return o


def copie(o, nom=None):
    c = o.copy(); c.data = o.data.copy(); c.name = nom or o.name
    bpy.context.scene.collection.objects.link(c)
    return c


def assises(o, longueur=1.2, hauteur=.6, ox=0., oz=0.):
    """uv en unités de pierre, à plat sur chaque face : les joints sont dessinés par le site."""
    me = o.data; M = o.matrix_world; N = M.to_3x3().inverted().transposed()
    uv = (me.uv_layers.active or me.uv_layers.new(name='UVMap')).data
    for f in me.polygons:
        n = (N @ f.normal).normalized()
        plat = abs(n.z) > .7
        t = Vector((1, 0, 0)) if plat else Vector((-n.y, n.x, 0)).normalized()
        for li in f.loop_indices:
            p = M @ me.vertices[me.loops[li].vertex_index].co
            uv[li].uv = ((p.x if plat else p.dot(t)) / longueur + ox, ((p.y / longueur) if plat else p.z / hauteur) + oz)
    return o


def _couleur(o):
    me = o.data
    if 'Col' in me.color_attributes:
        return
    a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    c = np.ones((len(me.vertices), 4), np.float32); c[:, :3] = o.get('teinte', (.5, .48, .43))
    a.data.foreach_set('color', c.ravel())


def _occlusion(objs, rayons=40, portee=9., sol=True):
    V, F, base = [], [], 0
    for o in objs:
        M = np.array(o.matrix_world); me = o.data
        v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
        V.append(v @ M[:3, :3].T + M[:3, 3])
        F += [[i + base for i in p.vertices] for p in me.polygons]; base += len(v)
    P = np.concatenate(V)
    if sol:
        P = np.concatenate([P, [[-200, -200, 0], [200, -200, 0], [200, 200, 0], [-200, 200, 0]]]); F.append([base, base + 1, base + 2, base + 3])
    arbre = BVHTree.FromPolygons(P.tolist(), F)
    # Directions réparties sur la demi-sphère, pondérées par le cosinus.
    g = (1 + 5 ** .5) / 2
    D = []
    for i in range(rayons):
        r = ((i + .5) / rayons) ** .5; t = math.tau * i / g
        D.append(Vector((r * math.cos(t), r * math.sin(t), (1 - r * r) ** .5)))
    for o in objs:
        me = o.data; M = o.matrix_world; N = M.to_3x3().inverted().transposed()
        a = me.color_attributes['Col']; c = np.empty(len(me.vertices) * 4, np.float32); a.data.foreach_get('color', c); c = c.reshape(-1, 4)
        for i, v in enumerate(me.vertices):
            n = (N @ v.normal).normalized(); p = M @ v.co + n * .03
            q = Vector((0, 0, 1)).rotation_difference(n)
            s = 0.
            for d in D:
                h = arbre.ray_cast(p, q @ d, portee)
                s += 1 if h[0] is None else (h[3] / portee) ** 1.2 * .8
            c[i, 3] = min(1., .08 + .97 * s / rayons)
        a.data.foreach_set('color', c.ravel())


def finir(ident, angle=38, rayons=40, portee=9., budget=60000, precision=14, sol=True):
    """Occlusion, normales, un maillage par matière, export et compression dans public/abysse/<ident>.glb."""
    t = time.time()
    bpy.context.view_layer.update()
    objs = [o for o in bpy.data.objects if o.type == 'MESH']
    groupes = {}
    for o in objs:
        _couleur(o); groupes.setdefault(o.data.materials[0].name, []).append(o)
    objs = [fondre(g) for g in groupes.values()]
    for o in objs:
        for u in list(o.data.uv_layers)[1:]:
            o.data.uv_layers.remove(u)
        if o.data.materials[0].name != 'appareil':
            while o.data.uv_layers:
                o.data.uv_layers.remove(o.data.uv_layers[0])
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
        o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(angle))
        # Les faces d'une arête vive ne doivent pas partager leur occlusion.
        m = o.modifiers.new('e', 'EDGE_SPLIT'); m.use_edge_angle = False; m.use_edge_sharp = True
        _appliquer(o)
    _occlusion(objs, rayons, portee, sol)
    tri = sum(len(o.data.polygons) for o in objs)
    brut = os.path.join(os.environ.get('TMPDIR', '/tmp'), f'{ident}-brut.glb')
    bpy.ops.export_scene.gltf(filepath=brut, export_format='GLB', export_yup=True, export_normals=True, export_texcoords=True,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_materials='EXPORT', export_animations=False)
    sortie = f'{RACINE}/public/abysse/{ident}.glb'
    os.makedirs(os.path.dirname(sortie), exist_ok=True)
    subprocess.run(['npx', '--yes', 'gltfpack@1.3', '-i', brut, '-o', sortie, '-cc', '-km', '-kv', '-vtf', '-vp', str(precision), '-vn', '8', '-vc', '8'], check=True, cwd=RACINE)
    ko = os.path.getsize(sortie) / 1024
    print(f'{ident} : {tri} triangles, {ko:.0f} Ko, {time.time() - t:.0f} s', '' if tri <= budget else f'— AU-DESSUS DU BUDGET ({budget})')
    bpy.ops.wm.save_as_mainfile(filepath=brut.replace('.glb', '.blend'))
