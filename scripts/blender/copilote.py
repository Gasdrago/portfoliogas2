"""Main levée : planche de bord et losange, en studio noir et blanc (Blender 5, Cycles).

    python copilote.py <vue> <signe> <sortie.png> <dossier> [largeur] [échantillons] [options…]
Vues : tableau, loupe (même caméra, recadrée sur le losange), studio, touches, eclate, eclateh,
volant (de face, orthographique, 0,42 m de large, touches vierges, détouré).
Vues d'ambiance, écran allumé : siege (siegeh, pour téléphone), macro, geste.
Options : couche (losange rabattu), vide (losange absent de l'image mais présent dans la
lumière), ecran (question affichée), cadre=x,y,dx,dy (loupe, en %), decale=x, piece=<nom> (une seule pièce de l'éclaté, détourée),
face (<signe> est un écran de la page, voir scripts/renault/masques.mjs), angle=<degrés> (inclinaison),
ecarte=<k> (éclaté d'un seul tenant, pièces écartées de k).
Le dossier contient traits.json (copie de copilote-signes.json) et un masque PNG par signe (signes.py).
"""
import json
import math
import sys

import bpy
from mathutils import Matrix, Vector
from bpy_extras.object_utils import world_to_camera_view

from base import mat, rgb, vider

VUE, SIGNE, SORTIE, DOSSIER = sys.argv[1:5]
L = int(sys.argv[5]) if len(sys.argv) > 5 else 800
ECH = int(sys.argv[6]) if len(sys.argv) > 6 else 16
OPT = sys.argv[7:]
PIECE = next((o[6:] for o in OPT if o.startswith("piece=")), None)
SIGNES = json.load(open(f"{DOSSIER}/traits.json"))
COUPE = "couche" in OPT
VIDE = "vide" in OPT
ECLATE = VUE in ("eclate", "eclateh", "eclatel")
AMBIANCE = VUE in ("siege", "siegeh", "macro", "geste")
CABINE = VUE in ("tableau", "loupe") or AMBIANCE
ANGLE = next((float(o[6:]) for o in OPT if o.startswith("angle=")), None)
ECARTE = next((float(o[7:]) for o in OPT if o.startswith("ecarte=")), 0)
# Un écran de la page couvre 104 mm ; un signe seul, 62.
FACE = "face" in OPT
DEMI = 0.052 if FACE else 0.031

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


BX, BY = 0.262, 0.925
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
    im.image = bpy.data.images.load(f"{DOSSIER}/{'face-' if FACE else ''}{SIGNE}.png")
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
ch = repere(socle, (0, 0, 0.0004 if COUPE else 0), (ANGLE if ANGLE is not None else -90 if COUPE else -11, 0, 0))
piece = repere(ch, (0, 0, H - BAS))
bloc("verre", W, H, 0, E, VERRE, 0.0018, piece)
bloc("lame", W + 0.0004, H + 0.0005, 0.0085, 0.0108, METAL, 0.0003, piece)
eclairer(VERRE, repere(piece, (0, 0.001, 0)), DEMI, FORCE)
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
if VIDE:
    for o in piece.children:
        o.visible_camera = False


# ── L'éclaté : sept pièces, chacune à sa place dans l'objet assemblé ──
def noyau(nom, w, h, ep, y0, y1, m, parent, ch=0.0006):
    """Cadre : un losange évidé."""
    a, b = losange(w, h), losange(w - ep * 1.27, h - ep * 1.6, 0.005)
    n = len(a)
    v = [(x, y, z) for y in (y0, y1) for c in (a, b) for x, z in c]
    f = []
    for i in range(n):
        j = (i + 1) % n
        f += [(i, j, n + j, n + i), (2 * n + j, 2 * n + i, 3 * n + i, 3 * n + j), (j, i, 2 * n + i, 2 * n + j), (n + i, n + j, 3 * n + j, 3 * n + i)]
    return arrondir(maille(nom, v, f, m, False, parent), ch, 3)


def pave(x, z, y, w, h, p, m, parent, ch=0.0002):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.scale = (w, p, h)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.location = (x, y, z)
    o.data.materials.append(m)
    o.parent = parent
    return arrondir(o, ch, 2)


def trace(pts, y, e, m, parent, r=None):
    cu = bpy.data.curves.new("piste", "CURVE")
    cu.dimensions = "3D"
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for q, (x, z) in zip(sp.points, pts):
        q.co = (x, y, z, 1)
    cu.bevel_depth = e
    cu.materials.append(m)
    o = bpy.data.objects.new("piste", cu)
    bpy.context.collection.objects.link(o)
    o.parent = parent
    return o


def pieces(e):
    P = {n: repere(e) for n in ("verre", "dalle", "cadre", "carte", "coque", "axe", "logement")}
    fume = mat("fume", "#020202", 0.05, vernis=1.0)
    n, l = fume.node_tree.nodes, fume.node_tree.links
    mx, tr = n.new("ShaderNodeMixShader"), n.new("ShaderNodeBsdfTransparent")
    mx.inputs[0].default_value = 0.42
    l.new(n["Principled BSDF"].outputs[0], mx.inputs[1])
    l.new(tr.outputs[0], mx.inputs[2])
    l.new(mx.outputs[0], n["Material Output"].inputs["Surface"])
    bloc("v", W, H, 0, 0.0032, fume, 0.0012, P["verre"])

    noir = mat("dalle", "#060606", 0.32)
    bloc("d", W - 0.0028, H - 0.0035, 0.0042, 0.0056, noir, 0.0003, P["dalle"])
    eclairer(noir, repere(P["dalle"], (0, 0.0045, 0)), DEMI, 5.5)
    noyau("dl", W - 0.0024, H - 0.003, 0.0006, 0.0041, 0.0057, METAL, P["dalle"], 0.0001)

    noyau("c", W + 0.0004, H + 0.0005, 0.0032, 0.004, 0.0165, METAL, P["cadre"], 0.0009)

    k = P["carte"]
    pcb = mat("pcb", "#19191b", 0.42)
    puce = mat("puce", "#2c2c2e", 0.33)
    piste = mat("piste", "#a9a9ab", 0.3, 0.9)
    bloc("p", W - 0.0055, H - 0.007, 0.008, 0.0094, pcb, 0.0002, k)
    pave(0, 0.004, 0.0072, 0.0165, 0.0165, 0.0018, puce, k)
    pave(0, 0.004, 0.0061, 0.0118, 0.0118, 0.0006, piste, k)
    for x, z, w, h in ((-0.0125, 0.021, 0.0062, 0.0048), (0.0115, -0.0145, 0.0072, 0.005), (-0.0105, -0.0165, 0.0046, 0.0062), (0.0165, 0.0065, 0.0034, 0.0076)):
        pave(x, z, 0.0074, w, h, 0.0013, puce, k)
    for i in range(7):
        pave(-0.009 + i * 0.003, 0.0165, 0.0076, 0.0011, 0.002, 0.0009, METAL, k, 0.0001)
        pave(-0.009 + i * 0.003, -0.0085, 0.0076, 0.0011, 0.002, 0.0009, METAL, k, 0.0001)
    # Pistes parallèles, coudées à 45° : le décalage des coudes garde l'écart constant.
    for i in range(6):
        d = 0.0009 * i
        k_ = 0.414 * d
        trace([(-0.0083, 0.0062 - d), (-0.0118 + k_, 0.0062 - d), (-0.0245, -0.0065 - d - k_)], 0.0079, 0.00011, piste, k)
        trace([(-0.0032 + d, 0.0125), (-0.0032 + d, 0.0215 - k_), (-0.0002 + d, 0.0245 - k_), (-0.0002 + d, 0.036 - d)], 0.0079, 0.00011, piste, k)
        trace([(-0.0032 + d, -0.0045), (-0.0032 + d, -0.0225 + k_), (-0.0026 + d, -0.0231 + k_), (-0.0026 + d, -0.034 + d * 0.8)], 0.0079, 0.00011, piste, k)
    # Deux micros : deux capsules percées, de part et d'autre.
    for x in (-0.0215, 0.0235):
        m_ = tour("micro", [(0, 0.0068), (0.0026, 0.0068), (0.0029, 0.0071), (0.0029, 0.0081)], METAL, 48, k, axe="y")
        m_.location = (x, 0, 0.0035 if x < 0 else -0.004)
        t = tour("trou", [(0, 0.00675), (0.0007, 0.00675), (0.0007, 0.0068)], SOMBRE, 24, k, axe="y")
        t.location = m_.location

    satin = mat("satin", "#131314", 0.42)
    bloc("q", W, H, 0.0165, E, satin, 0.0012, P["coque"])

    a = P["axe"]
    bz = -(H - BAS)
    for x0, x1, ra, m in ((-0.017, 0.017, 0.0017, METAL), (-0.0165, -0.0115, 0.0036, satin), (0.0115, 0.0165, 0.0036, satin), (-0.0185, -0.0165, 0.003, METAL), (0.0165, 0.0185, 0.003, METAL)):
        t = tour("axe", [(0, x0), (ra - 0.0003, x0), (ra, x0 + 0.0003), (ra, x1 - 0.0003), (ra - 0.0003, x1), (0, x1)], m, 64, a)
        t.rotation_euler = (0, math.radians(90), 0)
        t.location = (0, E / 2, bz)
    # Le ressort retient la pièce debout ; on la couche d'une pression.
    hel = []
    for i in range(9 * 32 + 1):
        t = i / 32
        hel.append((-0.0098 + 0.0196 * t / 9, E / 2 + 0.0029 * math.cos(math.tau * t), bz + 0.0029 * math.sin(math.tau * t)))
    cu = bpy.data.curves.new("ressort", "CURVE")
    cu.dimensions = "3D"
    sp = cu.splines.new("POLY")
    sp.points.add(len(hel) - 1)
    for q_, w_ in zip(sp.points, hel):
        q_.co = (*w_, 1)
    cu.bevel_depth = 0.00055
    cu.bevel_resolution = 5
    cu.materials.append(METAL)
    o = bpy.data.objects.new("ressort", cu)
    bpy.context.collection.objects.link(o)
    o.parent = a

    g = repere(P["logement"], (0, E / 2 + H - BAS, bz - 0.001), (-90, 0, 0))
    noyau("lc", W + 0.004, H + 0.005, 0.0028, -0.001, 0.0012, METAL, g, 0.0005)
    noyau("lp", W + 0.0022, H + 0.003, 0.0012, 0.0012, 0.013, satin, g, 0.0003)
    bloc("lf", W + 0.0022, H + 0.003, 0.0125, 0.0145, satin, 0.0004, g)
    return P


if ECLATE:
    ecl = repere(None, (0, 0, 0))
    PIECES = pieces(ecl)
    # En centimètres : du verre vers le logement.
    # Sur téléphone, empilées à la verticale (mêmes écarts que src/scripts/renault/eclate.ts).
    HAUT = dict(verre=-6.6, dalle=-4.4, cadre=-2.1, carte=0.7, coque=2.7, axe=4.9, logement=5.9)
    for n, (y, z) in dict(verre=(-9.5, 0), dalle=(-6.2, 0), cadre=(-2.6, 0), carte=(2.6, 0), coque=(6.8, 0), axe=(6.4, -1.5), logement=(7.4, -3.2)).items():
        PIECES[n].location = (0, HAUT[n] * ECARTE / 100, 0) if VUE == "eclateh" else (0, y * ECARTE / 100, z * ECARTE / 100)
    if VUE == "eclateh":
        # Losange couché : le logement tourne autour de la charnière et passe dessous.
        hy, hz_ = E / 2, -(H - BAS)
        PIECES["logement"].rotation_euler = (math.radians(90), 0, 0)
        PIECES["logement"].location = (0, hy + hz_ + HAUT["logement"] * ECARTE / 100, hz_ - hy)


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
    if VUE == "volant" and parent is volant:
        return  # Les signes sont dessinés dans la page, qui les allume.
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


if CABINE:
    tube("montant", [(1.32, 1.15, 0.80), (1.12, 0.92, 1.12), (0.92, 0.62, 1.50), (0.86, 0.5, 1.66)], 0.034, PECHE)
    tube("montantg", [(-1.02, 1.15, 0.80), (-0.86, 0.92, 1.12), (-0.68, 0.62, 1.50), (-0.62, 0.5, 1.66)], 0.034, PECHE)

# L'écran n'écrit que la question en cours.
if CABINE:
    bpy.ops.mesh.primitive_plane_add(size=1)
    q = bpy.context.object
    q.parent = ecran
    q.location = (0, -0.0066, 0)
    q.rotation_euler = (math.radians(90), 0, 0)
    q.scale = (EW * 0.94, EW * 0.94 * 0.3, 1)
    m = mat("texte", "#000000", 0.4)
    im = m.node_tree.nodes.new("ShaderNodeTexImage")
    im.image = bpy.data.images.load(f"{DOSSIER}/ecran.png") if "ecran" in OPT else bpy.data.images.new("vide", 4, 4)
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
if CABINE:
    # Vu de face, le pare-brise n'est qu'une lueur au ras de la planche de bord, puis le noir de la page.
    lp, fond, mixe = nt.nodes.new("ShaderNodeLightPath"), nt.nodes.new("ShaderNodeBackground"), nt.nodes.new("ShaderNodeMixShader")
    r2, m2 = nt.nodes.new("ShaderNodeValToRGB"), nt.nodes.new("ShaderNodeMapRange")
    m2.inputs[1].default_value, m2.inputs[2].default_value = -0.24, 0.12
    r2.color_ramp.interpolation = "EASE"
    r2.color_ramp.elements[0].position, r2.color_ramp.elements[0].color = 0.0, rgb("#5e5e5f")
    r2.color_ramp.elements[1].position, r2.color_ramp.elements[1].color = 1.0, rgb("#050505")
    nt.links.new(sep.outputs["Z"], m2.inputs[0])
    nt.links.new(m2.outputs[0], r2.inputs[0])
    nt.links.new(r2.outputs[0], fond.inputs[0])
    nt.links.new(lp.outputs["Is Camera Ray"], mixe.inputs[0])
    nt.links.new(bg.outputs[0], mixe.inputs[1])
    nt.links.new(fond.outputs[0], mixe.inputs[2])
    nt.links.new(mixe.outputs[0], nt.nodes["World Output"].inputs[0])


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


C = socle.location if not ECLATE else Vector((0, 0, 0))
# Une longue boîte au-dessus et derrière dessine l'arête ; une seconde, à gauche, modèle le volume.
aire(C + Vector((0.2, 0.6, 0.62)), C, 1.5, 0.3, 8)
aire(C + Vector((-0.95, 0.30, 0.42)), C, 0.2, 0.8, 1.6)
aire(C + Vector((0.1, -0.9, 1.4)), C + Vector((0, -0.1, 0)), 1.4, 1.0, 9, False)

if CABINE:
    # Le bandeau clair et le dessus de la planche accrochent une lumière rasante.
    aire((0.2, 0.05, 1.5), (0.2, 0.78, 0.66), 2.2, 0.3, 14, False)
    aire((1.5, 1.35, 1.25), (0.2, 0.95, 0.9), 0.5, 0.5, 16)

if VUE == "eclateh":
    aire((0.7, -0.55, -0.9), C, 1.1, 1.1, 34)
    aire((-0.9, -0.5, -0.7), C, 0.5, 1.2, 24)
    aire((0.1, -1.1, 0.1), C, 1.2, 0.5, 22)

if VUE == "volant":
    # De face : une boîte haute file le long de la jante, une rasante modèle le moyeu.
    mv_ = lambda x, y, z: volant.matrix_basis @ Vector((x, y, z))
    aire(mv_(0, -0.25, 0.75), mv_(0, 0, 0.05), 1.1, 0.22, 9)
    aire(mv_(-0.8, -0.35, 0.25), mv_(0, 0, 0), 0.25, 0.7, 4)
    aire(mv_(0.8, -0.35, 0.25), mv_(0, 0, 0), 0.25, 0.7, 4)

if ECLATE:
    # Les pièces flottent sur le noir : une lumière arrière détoure chaque tranche.
    bg.inputs[1].default_value = 1.5
    aire((0.75, -1.05, -0.45), C, 1.3, 1.3, 16)
    aire((-0.2, 0.9, 0.9), C, 1.6, 0.3, 14)
    aire((-0.9, -0.5, 0.9), C, 0.9, 0.9, 5, False)

# Un grand panneau en dégradé, vu seulement dans les reflets : il donne leur poli aux faces noires.
bpy.ops.mesh.primitive_plane_add(size=1)
q = bpy.context.object
q.location = C + Vector((-0.05, -1.25, 0.88))
q.rotation_euler = (math.radians(90), 0, 0)
q.scale = (2.2, 1.7, 1)
q.name = "panneau"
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
A = C + Vector((0, 0, 0.03))
mv = volant.matrix_world
bpy.context.view_layer.update()
VUES = {
    "tableau": dict(pos=(0.15, -0.36, 1.17), vers=(0.15, 0.95, 0.955), focale=35, ratio=(16, 9), sy=0),
    "studio": dict(pos=A + Vector((-0.27, -0.42, 0.135)), vers=A + Vector((0, 0, -0.002)), focale=88, ratio=(8, 5), sy=0),
    "touches": dict(pos=mv @ Vector((-0.02, -0.20, 0.085)), vers=mv @ Vector((0.098, -0.01, -0.002)), focale=60, ratio=(8, 5), sy=0),
    "eclate": dict(pos=(-0.62, -1.0, 0.36), vers=(0, 0, 0), focale=50, ratio=(1, 1), sy=0),
    "eclatel": dict(pos=(-0.92, -0.80, 0.30), vers=(0.006, -0.012, -0.008), focale=50, ratio=(16, 9), sy=0),
    "siege": dict(pos=(0.03, 0.36, 1.045), vers=C + Vector((-0.095, 0, 0.006)), focale=46, ratio=(16, 9), sy=0),
    "siegeh": dict(pos=(0.03, 0.36, 1.045), vers=C + Vector((0.0, 0, 0.012)), focale=128, ratio=(9, 16), sy=0),
    "macro": dict(pos=C + Vector((-0.17, -0.215, 0.075)), vers=C + Vector((-0.012, 0, 0.044)), focale=62, ratio=(16, 9), sy=0),
    "geste": dict(pos=C + Vector((-0.30, -0.36, 0.17)), vers=C + Vector((0.0, 0.02, 0.026)), focale=80, ratio=(4, 3), sy=0),
    # Sur téléphone, le losange est couché et les pièces s'empilent, verre en haut.
    "eclateh": dict(pos=(-0.20, -0.66, -0.72), vers=(0, 0, 0), focale=50, ratio=(1, 1), sy=0),
}
VUES["volant"] = dict(pos=mv @ Vector((0, -1.2, 0)), vers=mv @ Vector((0, 0, 0)), focale=50, ratio=(42, 29), sy=0)
VUES["loupe"] = VUES["tableau"]
v = VUES[VUE]
cam = bpy.data.cameras.new("cam")
co = bpy.data.objects.new("cam", cam)
bpy.context.collection.objects.link(co)
s.camera = co
co.location = v["pos"]
co.rotation_euler = (Vector(v["vers"]) - Vector(v["pos"])).to_track_quat("-Z", "Y").to_euler()
if VUE == "eclateh":
    av = (Vector(v["vers"]) - Vector(v["pos"])).normalized()
    dr = av.cross(Vector((0, -1, 0))).normalized()
    co.rotation_euler = Matrix((dr, dr.cross(av), -av)).transposed().to_euler()
cam.lens = v["focale"]
cam.sensor_fit = "HORIZONTAL"
cam.shift_y = v["sy"]
cam.shift_x = next((float(o[7:]) for o in OPT if o.startswith("decale=")), 0)
a, b = v["ratio"]
s.render.resolution_x = L
s.render.resolution_y = round(L * b / a)
bpy.context.view_layer.update()


def pc(p):
    q = world_to_camera_view(s, co, p)
    return [round(q.x * 100, 3), round((1 - q.y) * 100, 3)]


if VUE == "studio":
    cam.dof.use_dof = True
    cam.dof.focus_distance = (A - Vector(v["pos"])).length - 0.03
    cam.dof.aperture_fstop = 11
    for o in volant.children:
        o.hide_render = True
elif VUE == "touches":
    cam.dof.use_dof = True
    cam.dof.focus_distance = (mv @ Vector((0.112, -0.013, 0.0)) - Vector(v["pos"])).length
    cam.dof.aperture_fstop = 16
elif AMBIANCE:
    cam.dof.use_dof = True
    cam.dof.focus_distance = (A - Vector(v["pos"])).length
    cam.dof.aperture_fstop = {"siege": 5.6, "siegeh": 5.6, "macro": 8, "geste": 11}[VUE]
elif VUE == "volant":
    cam.type = "ORTHO"
    cam.ortho_scale = 0.42
    s.render.film_transparent = True
    s.render.image_settings.color_mode = "RGBA"
    for o in bpy.data.objects:
        if o.type in ("MESH", "CURVE") and o.name != "panneau":
            o.hide_render = o.parent is not volant
elif ECLATE:
    cam.type = "ORTHO"
    cam.ortho_scale = 0.31 if VUE == "eclatel" else 0.115 if PIECE else 0.17
    s.render.film_transparent = True
    s.render.image_settings.color_mode = "RGBA"
    garder = set()
    for n, r_ in PIECES.items():
        if PIECE in (None, n):
            garder |= {o.name for o in r_.children_recursive}
    for o in bpy.data.objects:
        if o.type in ("MESH", "CURVE") and o.name != "panneau":
            o.hide_render = o.name not in garder
    bpy.context.view_layer.update()
    o0 = pc(Vector((0, 0, 0)))
    print("AXES", json.dumps({n: [round(pc(d)[i] - o0[i], 3) for i in (0, 1)] for n, d in (("y", Vector((0, 0.01, 0))), ("z", Vector((0, 0, 0.01))), ("x", Vector((0.01, 0, 0))))}))
elif VUE == "loupe":
    # Par défaut autour du losange, le même cadre qu'il soit debout ou couché.
    *c, dx, dy = next(([float(k) for k in o[6:].split(",")] for o in OPT if o.startswith("cadre=")), (58.475, 52.434, 12, 16))
    s.render.use_border = s.render.use_crop_to_border = True
    s.render.border_min_x, s.render.border_max_x = (c[0] - dx) / 100, (c[0] + dx) / 100
    s.render.border_min_y, s.render.border_max_y = 1 - (c[1] + dy) / 100, 1 - (c[1] - dy) / 100
    print("LOUPE", [round(k, 3) for k in (c[0] - dx, c[1] - dy, 2 * dx, 2 * dy)])

if CABINE:
    M = lambda o: [round(k, 6) for li in o.matrix_world for k in li]
    me_ = ecran.matrix_world
    print("REPERES", json.dumps({
        "camera": M(co), "focale": cam.lens, "charniere": M(ch), "socle": M(socle),
        "losange": pc(piece.matrix_world.translation),
        "face": [pc(piece.matrix_world @ Vector((x * W, 0, z * H))) for x, z in ((0, 1), (1, 0), (0, -1), (-1, 0))],
        "ecran": [pc(me_ @ Vector((x * EW / 2, -0.0067, z * EH / 2))) for x, z in ((-1, 1), (1, 1), (1, -1), (-1, -1))],
        "touches": {n: pc(mv @ Vector((x, -0.0136, z))) for n, (x, z) in touches.items()},
    }))
s.cycles.transparent_max_bounces = 12
s.render.image_settings.file_format = "PNG"
s.cycles.samples = ECH
s.render.filepath = SORTIE
bpy.ops.render.render(write_still=True)
