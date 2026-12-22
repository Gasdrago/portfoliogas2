"""La bouée-caméra en studio : elle s'ouvre, le module optique se démonte, puis tout se referme.

python eclate.py <dossier> <images> <l|p> [part/parts] [choix] [essai]
ECHELLE=1.6 dans l'environnement agrandit l'image. Suite d'images détourées, plus reperes-<format>.json : la position à l'écran de chaque
pièce, image par image, pour que les légendes de la page la suivent.
"""
import json
import os
import sys

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from plage import ORANGE, silhouette
from base import *
from bpy_extras.object_utils import world_to_camera_view
from mathutils.bvhtree import BVHTree

dossier, N, forme = sys.argv[1], int(sys.argv[2]), sys.argv[3]
part, parts = map(int, sys.argv[4].split("/")) if len(sys.argv) > 4 else (0, 1)
choix = [int(k) for k in sys.argv[5].split(",")] if len(sys.argv) > 5 else range(part, N, parts)
essai = len(sys.argv) > 6
os.makedirs(dossier, exist_ok=True)
s = vider()
s.cycles.max_bounces = 10
s.cycles.transmission_bounces = 10
s.cycles.transparent_max_bounces = 12
s.cycles.film_transparent_glass = True
s.cycles.adaptive_threshold = 0.03
s.view_settings.look = "AgX - Punchy"
s.view_settings.exposure = 0.62
ECH = 1.25  # échelle du module dans la bouée


# ---- Matières ---------------------------------------------------------------------------
def verre(nom, film, teinte="#ffffff"):
    m = mat(nom, teinte, 0.0)
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Transmission Weight"].default_value = 1
    b.inputs["IOR"].default_value = 1.55
    b.inputs["Thin Film Thickness"].default_value = film
    b.inputs["Thin Film IOR"].default_value = 1.38
    return m


orange = mat("coque", "#ff3d05", 0.34, 0, 0.4, bosse=0.012, echelle=1100)
orange_int = mat("coque-interieur", "#e8430f", 0.6)
inox = mat("inox", "#d8dbdb", 0.2, 1)
alu = mat("alu", "#b9bec2", 0.34, 1)
noir = mat("anodise", "#15181b", 0.36, 0.55, 0.15)
gomme = mat("joint", "#0b0c0d", 0.65)
carte = mat("carte", "#0d2b52", 0.42, 0, 0.5)
puce = mat("puce", "#101214", 0.45)
or_ = mat("or", "#e2b04a", 0.25, 1)
cer = mat("ceramique", "#d9d4c7", 0.5)
die = mat("capteur", "#1d3340", 0.08, 0.6, 1)
die.node_tree.nodes["Principled BSDF"].inputs["Thin Film Thickness"].default_value = 520
blanc = mat("marquage", "#ffffff", 0.5, emission=0.25)


# ---- Géométrie --------------------------------------------------------------------------
def net(o, angle=32):
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    o.data.set_sharp_from_angle(angle=math.radians(angle))
    return o


def tour(nom, profil, m, g=None, seg=160, ferme=True):
    """Pièce de révolution autour de Y. `profil` : liste (rayon, y)."""
    bm = bmesh.new()
    rangs = []
    for r, y in profil:
        if r < 1e-6:
            rangs.append([bm.verts.new((0, y, 0))])
        else:
            rangs.append([bm.verts.new((math.cos(k / seg * TAU) * r, y, math.sin(k / seg * TAU) * r)) for k in range(seg)])
    couples = list(zip(rangs, rangs[1:])) + ([(rangs[-1], rangs[0])] if ferme and len(rangs[0]) > 1 and len(rangs[-1]) > 1 else [])
    for a, b in couples:
        for k in range(seg):
            f = {a[k % len(a)], a[(k + 1) % len(a)], b[(k + 1) % len(b)], b[k % len(b)]}
            if len(f) > 2:
                ordre = [v for v in (a[k % len(a)], a[(k + 1) % len(a)], b[(k + 1) % len(b)], b[k % len(b)])]
                bm.faces.new(list(dict.fromkeys(ordre)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    return net(objet(nom, me, g))


def bague(nom, r1, r2, y1, y2, m, g=None, ch=0.0008):
    return tour(nom, [(r1, y1 + ch), (r1 + ch, y1), (r2 - ch, y1), (r2, y1 + ch), (r2, y2 - ch), (r2 - ch, y2), (r1 + ch, y2), (r1, y2 - ch)], m, g)


def lentille(nom, r, bord, c1, c2, m, g):
    """Lentille épaisse : flèches avant et arrière, bord dépoli fin."""
    n = 26
    av = [(r * k / n, -bord / 2 - c1 * (1 - (k / n) ** 2)) for k in range(n + 1)]
    ar = [(r * k / n, bord / 2 + c2 * (1 - (k / n) ** 2)) for k in range(n, -1, -1)]
    return tour(nom, av + ar, m, g, ferme=False)


def booleen(o, autre, op):
    k = o.modifiers.new("b", "BOOLEAN")
    k.operation, k.object, k.solver = op, autre, "EXACT"
    d = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(d))
    o.modifiers.clear()
    o.data = me
    bpy.data.objects.remove(autre)
    return o


def corps():
    """La bouée moulée, calculée en volume : contour, poignées et prise adoucies, faces bombées.

    Demande scikit-image (pip install scikit-image) en plus de bpy.
    """
    import numpy as np
    from scipy.interpolate import splev, splprep
    from scipy.ndimage import distance_transform_edt, gaussian_filter
    from skimage.draw import polygon2mask
    from skimage.measure import marching_cubes

    pas, fin = 0.0020, 4  # la distance au bord est mesurée quatre fois plus finement
    x0, z0, nx, nz, ny = -0.172, -0.42, 173, 427, 56
    pts = np.array(silhouette())
    u, v = splev(np.linspace(0, 1, 900), splprep(np.vstack([pts, pts[:1]]).T, s=0.00006, per=True)[0])
    masque = polygon2mask((nx * fin, nz * fin), np.c_[(np.array(u) - x0) / pas * fin, (np.array(v) - z0) / pas * fin])
    X, Z = np.meshgrid(x0 + np.arange(nx * fin) * pas / fin, z0 + np.arange(nz * fin) * pas / fin, indexing="ij")

    def fente(cx, cz, l, h, axe_z=True, incl=0.0):
        """Distance à une gélule (négative dedans)."""
        a, b = (X - cx - incl * (Z - cz), Z - cz) if axe_z else (Z - cz, X - cx)
        return np.hypot(a, np.maximum(np.abs(b) - (h - l), 0)) - l

    dehors = distance_transform_edt(masque) * pas / fin
    trous = np.minimum.reduce([fente(0.112, -0.01, 0.0115, 0.125, incl=-0.05), fente(-0.112, -0.01, 0.0115, 0.125, incl=0.05), fente(0, -0.338, 0.0125, 0.052, False)])
    arrondi = lambda d, r: np.sqrt(np.clip(1 - (1 - np.clip(d / r, 0, 1)) ** 2, 0, 1))
    bombe = (0.74 + 0.26 * np.cos(np.clip(np.abs(X) / 0.17, 0, 1) * math.pi / 2)) * (1 - 0.34 * np.clip((Z - 0.02) / 0.40, 0, 1) ** 2) * (1 - 0.12 * np.clip((-Z - 0.15) / 0.25, 0, 1) ** 2)
    demi = 0.049 * bombe * arrondi(dehors, 0.040) * arrondi(trous, 0.013)
    demi[(trous <= 0) | ~masque] = -0.004
    demi = demi.reshape(nx, fin, nz, fin).mean((1, 3))
    y = (np.arange(ny) - (ny - 1) / 2) * pas
    champ = gaussian_filter(demi[:, None, :] - np.abs(y)[None, :, None], 1.1)
    S, F, _, _ = marching_cubes(champ, 0.0)
    me = bpy.data.meshes.new("corps")
    me.from_pydata([(x0 + a * pas, (b - (ny - 1) / 2) * pas, z0 + c_ * pas) for a, b, c_ in S.tolist()], [], F.tolist())
    me.update()
    o = bpy.data.objects.new("lisse", me)
    s.collection.objects.link(o)
    k = o.modifiers.new("l", "SMOOTH")
    k.factor, k.iterations = 0.5, 12
    lisse = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    bm = bmesh.new()
    bm.from_mesh(lisse)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(lisse)
    bm.free()
    return lisse


def coques(g):
    me = corps()
    arbre = BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [p.vertices[:] for p in me.polygons])
    out = []
    for sens in (-1, 1):
        o = bpy.data.objects.new("coque", me.copy())
        s.collection.objects.link(o)
        o.data.materials.append(orange)
        o.data.materials.append(orange_int)
        booleen(o, boite("d", (1, 0.2, 2), (0, sens * 0.1005, 0), orange_int, None, 0), "INTERSECT")
        # Logement du module, puis nid de nervures dans l'épaisseur
        booleen(o, cylindre("l", 0.0605 * ECH, 0.074 if sens > 0 else 0.13, (0, -0.004 if sens > 0 else -0.05, 0), orange_int, None, "y", 128, 0.0005), "DIFFERENCE")
        if sens > 0:
            for x, z, l, h in ((0, 0.205, 0.095, 0.10), (0, 0.300, 0.06, 0.055), (-0.028, -0.165, 0.045, 0.10), (0.028, -0.165, 0.045, 0.10), (0, -0.262, 0.11, 0.06)):
                b = boite("p", (l, 0.05, h), (x, 0, z), orange_int, None, 0.007)
                booleen(o, b, "DIFFERENCE")
        o.parent = g
        w = net(o, 30).modifiers.new("n", "WEIGHTED_NORMAL")
        w.keep_sharp = True
        out.append(o)
    # Le marquage épouse la coque
    c = bpy.data.curves.new("mot", "FONT")
    c.body, c.size, c.align_x, c.align_y, c.space_character = "SUN SCAN", 0.036, "CENTER", "CENTER", 1.06
    t = bpy.data.objects.new("mot", c)
    s.collection.objects.link(t)
    mt = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(t)
    bm = bmesh.new()
    bm.from_mesh(mt)
    for _ in range(3):
        bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > 0.004], cuts=1)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    for v in bm.verts:
        x, z = v.co.x, v.co.y - 0.215
        p = arbre.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))[0] or arbre.find_nearest(Vector((x, -0.045, z)))[0]
        v.co = (x, p.y - 0.0005, z)
    bm.to_mesh(mt)
    mt.materials.append(blanc)
    objet("mot", mt, out[0])
    # Œillet inox
    bague("oeillet", 0.0075, 0.0125, -0.034, 0.0, inox, out[0]).location.z = 0.345
    bague("oeillet", 0.0075, 0.0125, 0.0, 0.034, inox, out[1]).location.z = 0.345
    return out


def module(g):
    """Du verre avant au câble. Chaque pièce est posée à sa place montée."""
    p = {}

    def piece(nom):
        p[nom] = vide(nom, g)
        return p[nom]

    q = piece("bague")
    bague("b", 0.0425, 0.0645, -0.0535, -0.0465, inox, q, 0.0012)
    for k in range(6):
        a = (k + 0.5) / 6 * TAU
        v = vide("vis", q)
        v.location = (math.cos(a) * 0.0545, 0, math.sin(a) * 0.0545)
        tour("tete", [(0, -0.0545), (0.0022, -0.0545), (0.0036, -0.0540), (0.0036, -0.0525), (0.0018, -0.0525), (0.0018, -0.040), (0, -0.039)], alu, v, 32, False)
        cylindre("empreinte", 0.0016, 0.0006, (0, -0.0546, 0), puce, v, "y", 6, 0.0001)
    q = piece("joint")
    tour("j", [(0.0485 + 0.0021 * math.cos(t), -0.0445 + 0.0021 * math.sin(t)) for t in [k / 20 * TAU for k in range(20)]], gomme, q)
    q = piece("vitre")
    bord = verre("vitre", 0, "#eaf6ff")
    tour("v", [(0, -0.0455), (0.0452, -0.0455), (0.0460, -0.0447), (0.0460, -0.0423), (0.0452, -0.0415), (0, -0.0415)], bord, q, ferme=False)
    q = piece("fut")
    pr = [(0.0345, -0.0400), (0.0415, -0.0400), (0.0425, -0.0390), (0.0425, -0.0345), (0.0405, -0.0340)]
    for k in range(5):
        y = -0.0335 + k * 0.0034
        pr += [(0.0405, y), (0.0425, y + 0.0004), (0.0425, y + 0.0018), (0.0405, y + 0.0022)]
    pr += [(0.0405, -0.0150), (0.0440, -0.0145), (0.0440, -0.0075), (0.0430, -0.0065), (0.0330, -0.0065), (0.0320, -0.0100), (0.0310, -0.0330)]
    tour("f", pr, noir, q)
    bague("filet", 0.0342, 0.0352, -0.0404, -0.0398, mat("filet", ORANGE, 0.4), q, 0.0001)
    for nom, y, r, e, c1, c2, film, mont in (("l1", -0.0300, 0.0285, 0.0035, 0.0085, -0.0030, 330, noir), ("l2", -0.0215, 0.0235, 0.0070, -0.0026, -0.0026, 420, alu), ("l3", -0.0100, 0.0225, 0.0030, 0.0055, 0.0055, 290, noir)):
        q = piece(nom)
        q.location.y = y
        lentille(nom, r, e, c1, c2, verre("verre-" + nom, film), q)
        bague("m", r, r + 0.0028, -e / 2 - 0.0008, e / 2 + 0.0008, mont, q, 0.0005)
    q = piece("iris")
    q.location.y = -0.0155
    bague("i", 0.0235, 0.0285, -0.0016, 0.0016, noir, q, 0.0004)
    lame = mat("lame", "#2b2f33", 0.3, 0.9)
    for k in range(7):  # sept lames qui se recouvrent
        a0 = k / 7 * TAU
        bm = bmesh.new()
        pts = [(math.cos(a0 + t * 1.75) * 0.0238, math.sin(a0 + t * 1.75) * 0.0238) for t in [i / 14 for i in range(15)]]
        pts += [(math.cos(a0 + 1.75 - t * 1.75) * (0.0112 + 0.010 * (abs(t - 0.5) * 2) ** 2.2), math.sin(a0 + 1.75 - t * 1.75) * (0.0112 + 0.010 * (abs(t - 0.5) * 2) ** 2.2)) for t in [i / 14 for i in range(15)]]
        bm.faces.new([bm.verts.new((x, -0.0010 + k * 0.00022, z)) for x, z in pts])
        me = bpy.data.meshes.new("lame")
        bm.to_mesh(me)
        bm.free()
        me.materials.append(lame)
        o = objet("lame", me, q, False)
        o.modifiers.new("e", "SOLIDIFY").thickness = 0.00025
    q = piece("capteur")
    tour("c", [(0, 0), (0.0365, 0), (0.0365, 0.0016), (0, 0.0016)], carte, q, ferme=False)
    boite("cer", (0.032, 0.0022, 0.026), (0, -0.0011, 0), cer, q, 0.0006)
    boite("die", (0.0245, 0.0006, 0.0185), (0, -0.0024, 0), die, q, 0.0001)
    for k in range(13):
        for z in (-1, 1):
            boite("or", (0.0011, 0.0005, 0.0024), ((k - 6) * 0.0023, -0.0003, z * 0.0142), or_, q, 0)
    for k in range(4):
        a = (k + 0.5) / 4 * TAU
        bague("t", 0.0014, 0.0026, -0.0002, 0.0018, or_, q, 0.0001).location = (math.cos(a) * 0.0315, 0, math.sin(a) * 0.0315)
    for x, z, l, h in ((-0.0245, 0.004, 0.007, 0.007), (0.0245, -0.003, 0.006, 0.010), (-0.0238, -0.007, 0.004, 0.003), (0.0235, 0.0085, 0.003, 0.004), (0.0, 0.0225, 0.012, 0.005), (-0.006, -0.0230, 0.004, 0.003), (0.004, -0.0235, 0.007, 0.004)):
        boite("puce", (l, 0.0016, h), (x, -0.0008, z), puce, q, 0.0002)
    boite("connecteur", (0.018, 0.005, 0.005), (0, 0.004, -0.018), cer, q, 0.0005)
    q = piece("boitier")
    pr = [(0.036, -0.0055), (0.0455, -0.0055), (0.0465, -0.0045), (0.0465, 0.0010), (0.0400, 0.0015)]
    for k in range(6):
        y = 0.0030 + k * 0.0046
        pr += [(0.0400, y), (0.0462, y + 0.0002), (0.0462, y + 0.0020), (0.0400, y + 0.0022)]
    pr += [(0.0400, 0.0310), (0.0380, 0.0325), (0.0, 0.0325), (0.0, 0.0050), (0.0355, 0.0045)]
    tour("a", pr, alu, q, ferme=True)
    tour("presse", [(0, 0.0325), (0.0085, 0.0325), (0.0085, 0.0385), (0.0065, 0.0400), (0.0040, 0.0440), (0, 0.0440)], noir, q, 48, False)
    return p


def surface(pos, l, h, w, couleur="#ffffff"):
    d = bpy.data.lights.new("s", "AREA")
    d.shape, d.size, d.size_y, d.energy, d.color = "RECTANGLE", l, h, w, rgb(couleur)[:3]
    o = bpy.data.objects.new("s", d)
    s.collection.objects.link(o)
    o.location = pos
    o.rotation_euler = (-Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = False
    return o


# ---- Scène ------------------------------------------------------------------------------
w = bpy.data.worlds.new("studio")
s.world = w
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = rgb("#c9d6f2")
w.node_tree.nodes["Background"].inputs[1].default_value = 0.42
studio = vide("studio")
for l in (surface((1.6, -1.5, 1.9), 1.4, 1.4, 62), surface((2.6, 0.7, 0.1), 0.5, 2.4, 34), surface((-1.7, -1.7, 0.3), 0.5, 2.2, 24), surface((0.2, 0.6, 2.4), 2.2, 0.5, 30, "#dfe8ff"), surface((0.7, -1.2, -2.0), 1.6, 0.8, 9, "#ffd9c4")):
    l.parent = studio

tout = vide("tout")
avant, arriere = coques(tout)
opt = vide("optique", tout)
opt.scale = (ECH,) * 3
P = module(opt)
base_y = {k: v.location.y for k, v in P.items()}
# Écartement de chaque pièce le long de l'axe, éclaté complet (m, avant l'échelle)
ECART = dict(bague=-0.238, joint=-0.203, vitre=-0.168, fut=-0.112, l1=-0.050, l2=-0.010, iris=0.030, l3=0.068, capteur=0.114, boitier=0.178)
if forme == "p":
    ECART = {k: v * 0.92 for k, v in ECART.items()}
RAYON = dict(bague=0.0645, joint=0.0505, vitre=0.046, fut=0.044, l1=0.0313, l2=0.0263, iris=0.0285, l3=0.0253, capteur=0.0365, boitier=0.0465)
cam = camera((0, -3, 0), (0, 0, 0), 85)
cam.data.sensor_fit = "HORIZONTAL"
W, H = (1600, 1000) if forme == "l" else (900, 1350)
c = lambda t, a, b: (lambda u: u * u * (3 - 2 * u))(min(1, max(0, (t - a) / (b - a))))
mix = lambda a, b, u: a + (b - a) * u
reperes = []

for f in range(N):
    t = f / (N - 1)
    ouvre = c(t, 0.16, 0.36) * (1 - c(t, 0.76, 0.93))
    demonte = c(t, 0.28, 0.50) * (1 - c(t, 0.70, 0.86))
    large = 1 - c(t, 0.20, 0.44) * (1 - c(t, 0.72, 0.94))
    # Angle de vue : 0 = de face ; la bouée arrive de trois quarts et finit de face
    cap = mix(-34, 24, c(t, 0.0, 0.18)) if t < 0.18 else mix(24, 58, c(t, 0.18, 0.40))
    cap = mix(cap + 7 * c(t, 0.42, 0.74), -14, c(t, 0.74, 1.0))
    haut = mix(0.10, 0.26, ouvre)
    avant.location.y = -mix(0, 0.62, ouvre)
    arriere.location.y = mix(0, 0.62, ouvre)
    for i, (k, o) in enumerate(P.items()):
        o.location.y = base_y[k] + ECART[k] * demonte
    # Les vis sortent un peu plus que la bague
    for v in P["bague"].children:
        if v.name.startswith("vis"):
            v.location.y = -0.030 * demonte
    if forme == "l":
        d = mix(1.62, 3.55, large)
        roulis = 0
    else:
        d = mix(1.22, 1.95, large)
        roulis = 78 * c(t, 0.22, 0.44) * (1 - c(t, 0.74, 0.92))
    a = math.radians(cap)
    vis = Vector((0, mix(0, -0.070, demonte), 0))
    cam.location = vis + Vector((math.sin(a) * d, -math.cos(a) * d, d * haut))
    cam.rotation_euler = ((vis - cam.location).to_track_quat("-Z", "Y").to_matrix().to_4x4() @ Matrix.Rotation(math.radians(-roulis), 4, "Z")).to_euler()
    studio.rotation_euler.z = a * 0.55 - 0.3
    s.render.resolution_x, s.render.resolution_y = W, H
    bpy.context.view_layer.update()
    r = {}
    for k, o in P.items():
        y = {"bague": -0.050, "joint": -0.0445, "vitre": -0.0435, "fut": -0.0230, "capteur": 0, "boitier": 0.014}.get(k, 0)
        m = o.matrix_world
        for bout, z in (("h", 1), ("b", -1)):
            v = world_to_camera_view(s, cam, m @ (Vector((0, y, z * RAYON[k])) if forme == "l" else Vector((z * RAYON[k], y, 0))))
            r[k + "-" + bout] = [round(v.x, 4), round(1 - v.y, 4)]
    reperes.append(r)
    ch = f"{dossier}/{f:03d}.png"
    if f in choix and not os.path.exists(ch):
        k = float(os.environ.get("ECHELLE", 0.5 if essai else 1))
        rendre(ch, int(W * k), int(H * k), 40 if essai else 72, True)
json.dump(reperes, open(f"{dossier}/reperes-{forme}.json", "w"))
