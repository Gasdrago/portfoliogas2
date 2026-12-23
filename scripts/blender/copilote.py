"""Le copilote en studio noir et blanc : deux formes, mêmes cadrages, même lumière (Blender 5, Cycles).

    python copilote.py <forme> <vue> <signe> <sortie.png> <dossier-signes> [largeur] [échantillons]
Formes : boule, losange. Vues : studio, face, coupe, conduite.
Le dossier contient traits.json (copie de copilote-signes.json) et un masque PNG par signe (signes.py).
"""
import json
import math
import sys

import bpy
from mathutils import Vector

from base import mat, rgb, vider

FORME, VUE, SIGNE, SORTIE, DOSSIER = sys.argv[1:6]
L = int(sys.argv[6]) if len(sys.argv) > 6 else 800
ECH = int(sys.argv[7]) if len(sys.argv) > 7 else 24
SIGNES = json.load(open(f"{DOSSIER}/traits.json"))
COUPE = VUE == "coupe"

s = vider()
s.view_settings.view_transform = "Khronos PBR Neutral"
s.view_settings.look = "None"
s.cycles.max_bounces = 6

PRUNE = mat("prune", "#101011", 0.5, bosse=0.09, echelle=900)
CUIR = mat("cuir", "#141415", 0.5, bosse=0.12, echelle=420)
CRAIE = mat("craie", "#dedddb", 0.6, bosse=0.03, echelle=900)
PECHE = mat("peche", "#1f1f20", 0.7, bosse=0.04, echelle=900)
METAL = mat("metal", "#d9d9d9", 0.28, 1.0)
VITRE = mat("vitre", "#050505", 0.4)
SOMBRE = mat("sombre", "#050505", 0.6)
VERRE = mat("verre", "#030303", 0.045, vernis=1.0)
CITRON = mat("citron", "#cfcfcd", 0.4, vernis=0.6)
TRAIT = mat("trait", "#9a9a9a", 0.5, emission=0.25)
ALLUME = mat("allume", "#ffffff", 0.5, emission=5)
FILET = mat("filet", "#ffffff", 0.5, emission=5)


def maille(nom, verts, faces, m, lisse=True, parent=None):
    me = bpy.data.meshes.new(nom)
    me.from_pydata(verts, [], faces)
    me.validate()
    o = bpy.data.objects.new(nom, me)
    bpy.context.collection.objects.link(o)
    if m:
        me.materials.append(m)
    if lisse:
        me.shade_smooth()
    o.parent = parent
    return o


def arrondir(o, r, n=5):
    b = o.modifiers.new("b", "BEVEL")
    b.width = r
    b.segments = n
    b.limit_method = "ANGLE"
    b.angle_limit = math.radians(40)
    return o


# ── Planche de bord : un profil (y, z) balayé d'un bord à l'autre, légèrement cintré ──
def cintre(x):
    return -0.16 * abs(x / 1.1) ** 2.4


def bande(nom, profil, m, x0=-1.15, x1=1.35, n=90, epais=0.0):
    v, f = [], []
    k = len(profil)
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        for y, z in profil:
            v.append((x, y + cintre(x), z))
    for i in range(n):
        for j in range(k - 1):
            a = i * k + j
            f.append((a, a + k, a + k + 1, a + 1))
    o = maille(nom, v, f, m)
    if epais:
        e = o.modifiers.new("e", "SOLIDIFY")
        e.thickness = epais
    return o


def courbe(pts, n=10):
    """Profil lissé (Catmull-Rom)."""
    out = []
    P = [Vector(p) for p in [pts[0], *pts, pts[-1]]]
    for i in range(1, len(P) - 2):
        for t in range(n):
            u = t / n
            a, b, c, d = P[i - 1 : i + 3]
            out.append(tuple(0.5 * ((2 * b) + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u**2 + (3 * b - a - 3 * c + d) * u**3)))
    return [*out, tuple(pts[-1])]


CASQUETTE = courbe([(1.7, 0.80), (1.2, 0.885), (0.92, 0.905), (0.845, 0.893), (0.832, 0.868), (0.85, 0.85)])
bande("casquette", CASQUETTE, PRUNE, n=240)
bande("gorge", [(0.85, 0.85), (0.875, 0.85), (0.875, 0.80), (0.80, 0.80)], SOMBRE)
bande("tablette", courbe([(0.88, 0.8), (0.79, 0.8), (0.775, 0.795), (0.775, 0.782), (0.785, 0.775)], 6), METAL)
bande("bourrelet", courbe([(0.80, 0.776), (0.765, 0.768), (0.735, 0.73), (0.735, 0.67), (0.76, 0.6), (0.80, 0.52)]), CRAIE)
bande("genoux", courbe([(0.80, 0.53), (0.74, 0.5), (0.72, 0.42), (0.76, 0.3)]), PECHE)
# Les deux traits de lumière courent sur toute la tablette.
for d in (0.0, 0.0062):
    bande("filet", [(0.7738, 0.7925 - d), (0.7738, 0.7898 - d)], FILET)
# Aérateurs : une fente continue sous la casquette, deux lames.
for z in (0.838, 0.822):
    bande("lame", [(0.856, z), (0.874, z + 0.001)], METAL, epais=0.0016)

# ── Écran : une dalle basse, posée sur la tablette ──
EX, EY, EZ, EW, EH = 0.505, 0.80, 0.874, 0.33, 0.112


def dalle(nom, w, h, p, r, m, parent=None):
    """Plaque à coins arrondis, face vers -y."""
    pts = []
    for cx, cz, a in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        pts += [(cx + r * math.cos(math.radians(a + t * 9)), cz + r * math.sin(math.radians(a + t * 9))) for t in range(11)]
    n = len(pts)
    v = [(x, -p / 2, z) for x, z in pts] + [(x, p / 2, z) for x, z in pts]
    f = [tuple(range(n - 1, -1, -1))[::-1], tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = maille(nom, v, f, m, False, parent)
    return arrondir(o, min(0.003, p / 3), 3)


ecran = bpy.data.objects.new("ecran", None)
bpy.context.collection.objects.link(ecran)
ecran.location = (EX, EY + cintre(EX), EZ)
ecran.rotation_euler = (math.radians(-6), 0, math.radians(-7))
dalle("coque", EW + 0.012, EH + 0.012, 0.016, 0.024, METAL, ecran).location = (0, 0.006, 0)
dalle("vitre", EW, EH, 0.012, 0.02, VITRE, ecran)
pied = dalle("pied", 0.16, 0.05, 0.02, 0.01, METAL, ecran)
pied.location = (0, 0.016, -0.066)

def tour(nom, profil, m, n=96, parent=None, axe="z", gaufre=0.0):
    """Solide de révolution : profil (rayon, hauteur)."""
    v, f = [], []
    k = len(profil)
    for i in range(n):
        a = math.tau * i / n
        for r, h in profil:
            q = r * (1 - gaufre * (i % 2)) if gaufre else r
            v.append((q * math.cos(a), q * math.sin(a), h) if axe == "z" else (q * math.cos(a), h, q * math.sin(a)))
    for i in range(n):
        for j in range(k - 1):
            a, b = i * k + j, ((i + 1) % n) * k + j
            f.append((a, b, b + 1, a + 1) if axe == "z" else (a, a + 1, b + 1, b))
    return maille(nom, v, f, m, not gaufre, parent)


# ── Le copilote ──
def profil_z(y):
    P = sorted(CASQUETTE[: len(CASQUETTE) * 2 // 3])
    for (a, za), (b, zb) in zip(P, P[1:]):
        if a <= y <= b:
            return za + (zb - za) * (y - a) / (b - a), (zb - za) / (b - a)


BX, BY = 0.262, 0.955 if FORME == "boule" else 0.925
hz, pente = profil_z(BY)
socle = bpy.data.objects.new("socle", None)
bpy.context.collection.objects.link(socle)
socle.location = (BX, BY + cintre(BX), hz)
socle.rotation_euler = (math.atan(pente), 0, math.radians(-15))


def percer(m, masque):
    """La planche de bord s'ouvre là où `masque` est positif, dans le plan du socle."""
    nt = m.node_tree
    n, l = nt.nodes, nt.links
    tc = n.new("ShaderNodeTexCoord")
    tc.object = socle
    sx = n.new("ShaderNodeSeparateXYZ")
    l.new(tc.outputs["Object"], sx.inputs[0])
    f = masque(n, l, sx.outputs["X"], sx.outputs["Y"])
    mx, tr = n.new("ShaderNodeMixShader"), n.new("ShaderNodeBsdfTransparent")
    l.new(f, mx.inputs[0])
    l.new(n["Principled BSDF"].outputs[0], mx.inputs[1])
    l.new(tr.outputs[0], mx.inputs[2])
    l.new(mx.outputs[0], n["Material Output"].inputs["Surface"])


def calc(n, l, op, a, b=None):
    m = n.new("ShaderNodeMath")
    m.operation = op
    for k, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            m.inputs[k].default_value = v
        else:
            l.new(v, m.inputs[k])
    return m.outputs[0]


def eclairer(m, repere, demi, force):
    """Le signe s'allume sous le verre : masque projeté de face, dans le repère donné."""
    nt = m.node_tree
    n, l = nt.nodes, nt.links
    tc = n.new("ShaderNodeTexCoord")
    tc.object = repere
    sx = n.new("ShaderNodeSeparateXYZ")
    l.new(tc.outputs["Object"], sx.inputs[0])
    co = n.new("ShaderNodeCombineXYZ")
    l.new(calc(n, l, "ADD", calc(n, l, "DIVIDE", sx.outputs["X"], 2 * demi), 0.5), co.inputs[0])
    l.new(calc(n, l, "ADD", calc(n, l, "DIVIDE", sx.outputs["Z"], 2 * demi), 0.5), co.inputs[1])
    im = n.new("ShaderNodeTexImage")
    im.image = bpy.data.images.load(f"{DOSSIER}/{SIGNE}.png")
    im.image.colorspace_settings.name = "Non-Color"
    im.extension = "CLIP"
    l.new(co.outputs[0], im.inputs[0])
    devant = calc(n, l, "LESS_THAN", sx.outputs["Y"], 0.0)
    e = calc(n, l, "MULTIPLY", calc(n, l, "MULTIPLY", im.outputs["Color"], devant), force)
    b = n["Principled BSDF"]
    b.inputs["Emission Color"].default_value = (1, 1, 1, 1)
    l.new(e, b.inputs["Emission Strength"])


def repere(parent, loc=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new("repere", None)
    bpy.context.collection.objects.link(o)
    o.parent = parent
    o.location = loc
    o.rotation_euler = [math.radians(a) for a in rot]
    return o


FORCE = 0 if COUPE else 5.5
bpy.ops.mesh.primitive_cube_add(size=1)
puits = bpy.context.object
puits.scale = (0.2, 0.2, 0.002)
puits.location = (0, 0.03, -0.05)
puits.data.materials.append(SOMBRE)
puits.parent = socle

if FORME == "boule":
    R, TROU = 0.045, 0.0468
    # Sortie, elle dépasse de 55 mm ; enfoncée, il n'en reste qu'une calotte.
    h = -0.024 if COUPE else 0.010
    percer(PRUNE, lambda n, l, x, y: calc(n, l, "LESS_THAN", calc(n, l, "SQRT", calc(n, l, "ADD", calc(n, l, "POWER", x, 2), calc(n, l, "POWER", y, 2))), TROU))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=192, ring_count=128, radius=R)
    sph = bpy.context.object
    sph.data.materials.append(VERRE)
    sph.data.shade_smooth()
    sph.parent = socle
    sph.location = (0, 0, h)
    eclairer(VERRE, repere(sph, rot=(-24, 0, 0)), 0.031, FORCE)
    arrondir(tour("bague", [(TROU - 0.0002, -0.006), (TROU + 0.0026, -0.006), (TROU + 0.0026, 0.0011), (TROU - 0.0002, 0.0011), (TROU - 0.0002, -0.006)], METAL, 192, socle), 0.0005, 3)
    # Joint souple entre la bague et le verre.
    tour("joint", [(TROU, -0.0012), (0.043, -0.003), (0.037, -0.008), (0.034, -0.02)], SOMBRE, 128, socle)
else:
    W, H, E, BAS = 0.041, 0.052, 0.020, 0.016

    def losange(w, h, r=0.007, n=10):
        """Contour à quatre pointes à peine adoucies."""
        P = [Vector((w, 0)), Vector((0, h)), Vector((-w, 0)), Vector((0, -h))]
        out = []
        for i, p in enumerate(P):
            a, b = (P[i - 1] - p).normalized() * r, (P[(i + 1) % 4] - p).normalized() * r
            for k in range(n + 1):
                t = k / n
                q = p + a * (1 - t) ** 2 + b * t**2
                out.append((q.x, q.y))
        return out

    def bloc(nom, w, h, y0, y1, m, ch, parent):
        c = losange(w, h)
        n = len(c)
        v = [(x, y0, z) for x, z in c] + [(x, y1, z) for x, z in c]
        f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
        o = maille(nom, v, f, m, False, parent)
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode="OBJECT")
        o.select_set(False)
        b = arrondir(o, ch, 3).modifiers["b"]
        b.angle_limit = math.radians(60)
        b.harden_normals = True
        return o

    jeu = 0.0009
    percer(PRUNE, lambda n, l, x, y: calc(n, l, "LESS_THAN", calc(n, l, "ADD", calc(n, l, "DIVIDE", calc(n, l, "ABSOLUTE", x), W + jeu * 1.6), calc(n, l, "DIVIDE", calc(n, l, "ABSOLUTE", calc(n, l, "SUBTRACT", y, H - BAS)), H + jeu * 2)), 1.0))
    # Debout, il regarde le conducteur ; couché, il affleure la planche de bord.
    ch = repere(socle, (0, 0, 0.0004 if COUPE else 0), (-90 if COUPE else -11, 0, 0))
    piece = repere(ch, (0, 0, H - BAS))
    bloc("verre", W, H, 0, E, VERRE, 0.0018, piece)
    bloc("lame", W + 0.0004, H + 0.0005, 0.0085, 0.0108, METAL, 0.0003, piece)
    eclairer(VERRE, repere(piece, (0, 0.001, 0)), 0.031, FORCE)
    # Filet métallique au bord du logement.
    ext, inn = losange(W + jeu * 1.6 + 0.0024, H + jeu * 2 + 0.003), losange(W + jeu * 1.6, H + jeu * 2)
    n = len(ext)
    q = H - BAS
    v = [(x, y + q, 0.0009) for x, y in ext] + [(x, y + q, 0.0009) for x, y in inn] + [(x, y + q, -0.005) for x, y in ext] + [(x, y + q, -0.005) for x, y in inn]
    f = []
    for i in range(n):
        j = (i + 1) % n
        f += [(i, j, n + j, n + i), (2 * n + i, 2 * n + j, j, i), (n + i, n + j, 3 * n + j, 3 * n + i)]
    maille("filet", v, f, METAL, False, socle)


# ── Volant : jante aplatie, moyeu large, touches à deux traits ──
volant = bpy.data.objects.new("volant", None)
bpy.context.collection.objects.link(volant)
volant.location = (-0.02, 0.55, 0.848)
volant.rotation_euler = (math.radians(-20), 0, 0)


def contour(a, b, n, e=3.1):
    """Superellipse a × b : le rectangle adouci de la jante."""
    out = []
    for i in range(n):
        t = math.tau * i / n
        ct, st = math.cos(t), math.sin(t)
        out.append((a * math.copysign(abs(ct) ** (2 / e), ct), b * math.copysign(abs(st) ** (2 / e), st)))
    return out


def anneau(nom, a, b, ru, rv, m, n=160, k=20, dy=0.0):
    C = contour(a, b, n)
    v, f = [], []
    for i, (x, z) in enumerate(C):
        x0, z0 = C[i - 1]
        x1, z1 = C[(i + 1) % n]
        t = Vector((x1 - x0, 0, z1 - z0)).normalized()
        q = Vector((t.z, 0, -t.x))
        for j in range(k):
            w = math.tau * j / k
            p = Vector((x, dy, z)) + q * ru * math.cos(w) + Vector((0, rv * math.sin(w), 0))
            v.append(tuple(p))
    for i in range(n):
        for j in range(k):
            f.append((i * k + j, i * k + (j + 1) % k, ((i + 1) % n) * k + (j + 1) % k, ((i + 1) % n) * k + j))
    return maille(nom, v, f, m, True, volant)


anneau("jante", 0.182, 0.118, 0.0155, 0.017, CUIR)
anneau("jonc", 0.1655, 0.1015, 0.0032, 0.010, METAL)


def plaque(nom, pts, p, m, r=0.004, dy=0.0):
    n = len(pts)
    v = [(x, dy - p / 2, z) for x, z in pts] + [(x, dy + p / 2, z) for x, z in pts]
    f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    o = maille(nom, v, f, m, False, volant)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    o.select_set(False)
    return arrondir(o, r)


def moyeu(n=60):
    """Une barre qui s'évase vers la jante, comme deux mains ouvertes."""
    haut, bas = [], []
    for i in range(n + 1):
        x = -0.166 + 0.332 * i / n
        t = abs(x) / 0.166
        haut.append((x, 0.030 + 0.026 * t**2.2 - 0.004 * math.cos(t * math.pi)))
        bas.append((x, -0.030 - 0.020 * t**2.6))
    return haut[::-1] + bas


plaque("moyeu", moyeu(), 0.020, mat("moyeu", "#8b8b8c", 0.4, 0.6), 0.006, 0.002)
c2 = contour(0.056, 0.027, 64, 4)
plaque("coussin", c2, 0.018, CUIR, 0.007, -0.010)
for k in (-1, 1):
    plaque("jambe", [(k * 0.012, -0.025), (k * 0.021, -0.025), (k * 0.021, -0.106), (k * 0.012, -0.106)], 0.010, METAL, 0.003, 0.004)


def signe(nom, x, z, r, m=TRAIT, dy=-0.0136, parent=volant):
    """Le pictogramme en relief : chaque trait devient un ruban."""
    S = SIGNES[nom]
    for t in S["traits"]:
        cu = bpy.data.curves.new(nom, "CURVE")
        cu.dimensions = "3D"
        for i in range(len(t) - 1):
            sp = cu.splines.new("POLY")
            sp.points.add(1)
            A, B = Vector(t[i]), Vector(t[i + 1])
            d = (B - A).normalized() * S["e"] / 2
            A = A if i == 0 else A - d * 0.6
            B = B if i == len(t) - 2 else B + d * 0.6
            for q, w in zip(sp.points, (A, B)):
                q.co = (w.x, -w.y, 0, 1)
        cu.extrude = 0
        cu.bevel_mode = "OBJECT"
        rect = bpy.data.curves.new("rect", "CURVE")
        rs = rect.splines.new("POLY")
        rs.points.add(3)
        h = S["e"] / 2
        for q, w in zip(rs.points, ((-h, -0.02), (h, -0.02), (h, 0.02), (-h, 0.02))):
            q.co = (*w, 0, 1)
        rs.use_cyclic_u = True
        ro = bpy.data.objects.new("rect", rect)
        cu.bevel_object = ro
        cu.use_fill_caps = True
        cu.materials.append(m)
        o = bpy.data.objects.new(nom, cu)
        bpy.context.collection.objects.link(o)
        o.parent = parent
        o.location = (x, dy, z)
        o.rotation_euler = (math.radians(90), 0, 0)
        o.scale = (r, r, r)


# Branche droite : Oui, Non. Branche gauche : flèches et réglage. Clignotants aux extrémités.
touches = {}
for nom, z in (("oui", 0.0185), ("non", -0.0185)):
    plaque("touche", [(x + 0.112, y + z) for x, y in contour(0.0235, 0.0158, 48, 5)], 0.006, CUIR, 0.002, -0.0095)
    signe(nom, 0.112, z, 0.0105, ALLUME)
    touches[nom] = (0.112, z)
plaque("disque", [(x - 0.112, y) for x, y in contour(0.034, 0.034, 72, 2)], 0.006, CUIR, 0.002, -0.0095)
signe("gauche", -0.131, 0, 0.008)
signe("droite", -0.093, 0, 0.008)
SIGNES["plus"] = {"e": 0.3, "traits": [[[-1, 0], [1, 0]], [[0, -1], [0, 1]]]}
SIGNES["moins"] = {"e": 0.3, "traits": [[[-1, 0], [1, 0]]]}
signe("plus", -0.112, 0.019, 0.0045)
signe("moins", -0.112, -0.019, 0.0045)
# Parole : une touche longue sur le coussin.
signe("parole", 0, 0.001, 0.0125, dy=-0.0195)
for k in (-1, 1):
    b = tour("clignotant", [(0, 0.004), (0.0045, 0.0036), (0.0065, 0.002), (0.007, 0), (0.007, -0.004)], CITRON, 40, volant)
    b.rotation_euler = (math.radians(90), 0, 0)
    b.location = (k * 0.1485, -0.010, 0.030 if k > 0 else 0.030)

# ── Montant et haut de pare-brise ──
def tube(nom, pts, r, m, plat=0.5):
    cu = bpy.data.curves.new(nom, "CURVE")
    cu.dimensions = "3D"
    sp = cu.splines.new("NURBS")
    sp.points.add(len(pts) - 1)
    for q, w in zip(sp.points, pts):
        q.co = (*w, 1)
    sp.use_endpoint_u = True
    sp.order_u = 3
    cu.bevel_depth = r
    cu.bevel_resolution = 8
    cu.resolution_u = 24
    cu.materials.append(m)
    o = bpy.data.objects.new(nom, cu)
    bpy.context.collection.objects.link(o)
    return o


if VUE == "conduite":
    tube("montant", [(1.32, 1.15, 0.80), (1.12, 0.92, 1.12), (0.92, 0.62, 1.50), (0.86, 0.5, 1.66)], 0.034, PECHE)
    tube("montantg", [(-1.02, 1.15, 0.80), (-0.86, 0.92, 1.12), (-0.68, 0.62, 1.50), (-0.62, 0.5, 1.66)], 0.034, PECHE)

# L'écran n'écrit que la question en cours.
if VUE == "conduite":
    bpy.ops.mesh.primitive_plane_add(size=1)
    q = bpy.context.object
    q.parent = ecran
    q.location = (0, -0.0066, 0)
    q.rotation_euler = (math.radians(90), 0, 0)
    q.scale = (EW * 0.94, EW * 0.94 * 0.3, 1)
    m = mat("texte", "#000000", 0.4)
    im = m.node_tree.nodes.new("ShaderNodeTexImage")
    im.image = bpy.data.images.load(f"{DOSSIER}/ecran.png")
    m.node_tree.links.new(im.outputs[0], m.node_tree.nodes["Principled BSDF"].inputs["Emission Color"])
    m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 1.6
    q.data.materials.append(m)

# ── Studio : fond noir, une lueur grise à l'horizon, des boîtes à lumière blanches ──
w = bpy.data.worlds.new("studio")
s.world = w
w.use_nodes = True
nt = w.node_tree
bg = nt.nodes["Background"]
tc = nt.nodes.new("ShaderNodeTexCoord")
sep = nt.nodes.new("ShaderNodeSeparateXYZ")
ramp = nt.nodes.new("ShaderNodeValToRGB")
mp = nt.nodes.new("ShaderNodeMapRange")
mp.inputs[1].default_value = -0.4
mp.inputs[2].default_value = 0.9
nt.links.new(tc.outputs["Generated"], sep.inputs[0])
nt.links.new(sep.outputs["Z"], mp.inputs[0])
nt.links.new(mp.outputs[0], ramp.inputs[0])
nt.links.new(ramp.outputs[0], bg.inputs[0])
e = ramp.color_ramp.elements
e[0].position, e[0].color = 0.0, rgb("#0b0b0b")
e[1].position, e[1].color = 1.0, rgb("#0e0e0e")
for p, cl in ((0.16, "#4c4c4c"), (0.27, "#8a8a8a"), (0.36, "#5a5a5a"), (0.6, "#1c1c1c")):
    k = e.new(p)
    k.color = rgb(cl)
bg.inputs[1].default_value = 0.55


def aire(loc, vers, tx, ty, force, reflet=True):
    d = bpy.data.lights.new("aire", "AREA")
    d.shape = "RECTANGLE"
    d.size, d.size_y = tx, ty
    d.energy = force
    o = bpy.data.objects.new("aire", d)
    bpy.context.collection.objects.link(o)
    o.visible_glossy = reflet
    o.visible_camera = False
    o.location = loc
    o.rotation_euler = (Vector(vers) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


C = socle.location
# Une longue boîte au-dessus et derrière dessine l'arête ; une seconde, à gauche, modèle le volume.
aire(C + Vector((0.2, 0.6, 0.62)), C, 1.5, 0.3, 8)
aire(C + Vector((-0.95, 0.30, 0.42)), C, 0.2, 0.8, 1.6)
aire(C + Vector((0.1, -0.9, 1.4)), C + Vector((0, -0.1, 0)), 1.4, 1.0, 9, False)

# Un grand panneau en dégradé, vu seulement dans les reflets : il donne leur poli aux faces noires.
bpy.ops.mesh.primitive_plane_add(size=1)
q = bpy.context.object
q.location = C + Vector((-0.05, -1.25, 0.88))
q.rotation_euler = (math.radians(90), 0, 0)
q.scale = (2.2, 1.7, 1)
q.visible_camera = q.visible_diffuse = q.visible_shadow = False
m = bpy.data.materials.new("panneau")
m.use_nodes = True
n, l = m.node_tree.nodes, m.node_tree.links
g, sx, em = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeSeparateXYZ"), n.new("ShaderNodeEmission")
l.new(g.outputs["Generated"], sx.inputs[0])


def fondu(e, a, b):
    k = n.new("ShaderNodeMapRange")
    k.interpolation_type = "SMOOTHSTEP"
    l.new(e, k.inputs[0])
    k.inputs[1].default_value, k.inputs[2].default_value = a, b
    return k.outputs[0]


X, Y = sx.outputs["X"], sx.outputs["Y"]
f = 1.7
for k in (fondu(Y, 0, 0.3), fondu(Y, 1, 0.5), fondu(X, 0, 0.45), fondu(X, 1, 0.55)):
    f = calc(n, l, "MULTIPLY", k, f)
l.new(f, em.inputs[1])
l.new(em.outputs[0], n["Material Output"].inputs["Surface"])
q.data.materials.append(m)

# ── Caméras ──
A = C + Vector((0, 0, 0.026))
VUES = {
    "studio": dict(pos=A + Vector((-0.27, -0.42, 0.135)), vers=A + Vector((0, 0, -0.002)), focale=88, ratio=(5, 4), sy=0),
    "coupe": dict(pos=A + Vector((-0.27, -0.42, 0.135)), vers=A + Vector((0, 0, -0.002)), focale=88, ratio=(5, 4), sy=0),
    "face": dict(pos=A + Vector((-0.15, -0.52, 0.075)), vers=A + Vector((0, 0, 0.002)), focale=105, ratio=(5, 4), sy=0),
    "conduite": dict(pos=(0.13, -0.15, 1.06), vers=(0.13, 1, 1.01), focale=35, ratio=(16, 9), sy=-0.085),
}
v = VUES[VUE]
cam = bpy.data.cameras.new("cam")
co = bpy.data.objects.new("cam", cam)
bpy.context.collection.objects.link(co)
s.camera = co
co.location = v["pos"]
co.rotation_euler = (Vector(v["vers"]) - Vector(v["pos"])).to_track_quat("-Z", "Y").to_euler()
cam.lens = v["focale"]
cam.sensor_fit = "HORIZONTAL"
cam.shift_y = v["sy"]
if VUE != "conduite":
    cam.dof.use_dof = True
    cam.dof.focus_distance = (A - Vector(v["pos"])).length - 0.03
    cam.dof.aperture_fstop = 11
    for o in volant.children:
        o.hide_render = True
s.cycles.transparent_max_bounces = 12
a, b = v["ratio"]
s.render.resolution_x = L
s.render.resolution_y = round(L * b / a)
s.render.image_settings.file_format = "PNG"
s.cycles.samples = ECH
s.render.filepath = SORTIE
bpy.ops.render.render(write_still=True)
