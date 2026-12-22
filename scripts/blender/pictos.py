"""Pictogrammes en volume de la présentation, détourés.

python pictos.py <dossier> [noms…]   (ESSAI=1 : rapide)
"""
import os
import sys

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from base import *
from plantes import *
from machines import *

dossier = sys.argv[1]
os.makedirs(dossier, exist_ok=True)


def M(k):
    return mat("p-" + k, *{
        "bleu": ("#2468c8", 0.32, 0, 0.6), "jaune": ("#ffb400", 0.34, 0, 0.6), "ivoire": ("#f4efe0", 0.45, 0, 0.3),
        "nuit": ("#17302f", 0.4, 0, 0.4), "rouge": ("#d8452e", 0.34, 0, 0.6), "bois": ("#a8713f", 0.6), "clair": ("#cfe8dc", 0.3, 0, 0.5),
        "or": ("#f2ab1c", 0.28, 0.55, 0.3), "metal": ("#b9c2c0", 0.28, 0.8), "vert": ("#6fae2c", 0.42, 0, 0.3),
    }[k])


def anneau(r, e, m, pos=(0, 0, 0), g=None):
    pts = [(r * math.cos(a * TAU / 48), 0, r * math.sin(a * TAU / 48)) for a in range(49)]
    return poser(tube("anneau", pts, e, m, g, False), pos)


def interro(m, pos=(0, 0, 0), ech=1.0, g=None):
    pts = [(-0.42, 0, 0.42), (-0.30, 0, 0.74), (0.02, 0, 0.88), (0.36, 0, 0.72), (0.42, 0, 0.36), (0.18, 0, 0.06), (0.0, 0, -0.16), (0, 0, -0.38)]
    q = vide("interro", g)
    tube("i", pts, 0.17, m, q)
    for p in (pts[0], pts[-1]):
        sphere("bout", 0.17, p, m, q)
    sphere("point", 0.2, (0, 0, -0.84), m, q)
    return poser(q, pos, ech=ech)


def euro(m, pos, ech, g):
    q = vide("euro", g)
    tube("arc", [(0.62 * math.cos(math.radians(a)), 0, 0.62 * math.sin(math.radians(a))) for a in range(48, 313, 12)], 0.1, m, q, False)
    for z in (0.13, -0.13):
        tube("b", [(-0.84, 0, z), (0.12, 0, z)], 0.075, m, q, False)
    return poser(q, pos, ech=ech)


def loupe():
    g = vide("loupe")
    cylindre("verre", 0.70, 0.05, (0, 0.08, 0), M("clair"), g, "y", 64)
    poser(salade(3), (0, 0.0, 0), (90, 0, 0), 3.0).parent = g
    anneau(0.76, 0.12, M("bleu"), (0, 0, 0), g)
    m = vide("manche", g)
    cylindre("col", 0.09, 0.3, (0, 0, -1.0), M("metal"), m)
    cylindre("m", 0.15, 0.85, (0, 0, -1.5), M("jaune"), m, bis=0.06)
    m.rotation_euler = (0, math.radians(-45), 0)
    return poser(g, (-0.35, 0, 0.35), ech=0.88)


def cible():
    g = vide("cible")
    for r, k, y in ((1.12, "rouge", 0), (0.84, "ivoire", -0.05), (0.56, "rouge", -0.10), (0.27, "jaune", -0.15)):
        cylindre("c", r, 0.2, (0, y, 0), M(k), g, "y", 72, 0.03)
    f = vide("fleche", g)
    cylindre("f", 0.045, 1.5, (0, 0, 0.75), M("nuit"), f)
    for a in range(3):
        boite("plume", (0.30, 0.03, 0.42), (0, 0, 1.36), M("bleu"), f, 0.01, (0, 0, a * 60))
    poser(f, (0, -0.24, 0), (62, 0, 38))
    return g


def barriere():
    g = vide("barriere")
    for x in (-1.12, 1.12):
        boite("poteau", (0.2, 0.2, 1.9), (x, 0, 0), M("bois"), g, 0.04)
    for z in (-0.55, -0.18, 0.19, 0.56):
        boite("lisse", (2.1, 0.09, 0.17), (0, -0.06, z), M("ivoire"), g, 0.03)
    boite("echarpe", (2.2, 0.07, 0.15), (0, -0.14, 0), M("ivoire"), g, 0.03, (0, -28, 0))
    boite("cadenas", (0.36, 0.2, 0.32), (0.92, -0.27, -0.02), M("jaune"), g, 0.06)
    tube("anse", [(0.81, -0.27, 0.12), (0.82, -0.27, 0.30), (0.92, -0.27, 0.38), (1.02, -0.27, 0.30), (1.03, -0.27, 0.12)], 0.035, M("metal"), g)
    return g


def pieces():
    g = vide("pieces")
    rnd = random.Random(4)
    for x, y, n in ((-0.72, 0.1, 3), (0.06, 0.25, 6), (0.82, 0.05, 9)):
        for i in range(n):
            cylindre("p", 0.36, 0.125, (x + rnd.uniform(-0.03, 0.03), y, -0.95 + i * 0.14), M("or"), g, seg=48, bis=0.03)
    d = vide("debout", g)
    cylindre("d", 0.5, 0.13, (0, 0, 0), M("or"), d, "y", 64, 0.03)
    euro(M("ivoire"), (0.04, -0.09, 0), 0.42, d)
    poser(d, (-0.52, -0.52, -0.52), (0, 0, -14))
    return g


def livre():
    g = vide("livre")
    for c in (-1, 1):
        d = vide("d", g)
        boite("couv", (1.06, 1.42, 0.06), (c * 0.53, 0, -0.10), M("bleu"), d, 0.03)
        boite("pages", (0.98, 1.32, 0.16), (c * 0.50, 0, 0), M("ivoire"), d, 0.05)
        for i in range(4):
            boite("ligne", (0.66 if i < 3 else 0.4, 0.06, 0.02), (c * 0.52 - (0 if i < 3 else 0.13), 0.40 - i * 0.24, 0.085), M("nuit"), d, 0.005)
        d.rotation_euler = (0, math.radians(-14 * c), 0)
    poser(g, (0, 0, -0.1), (48, 0, 0), 1.05)
    return g


def ampoule():
    g = vide("ampoule")
    sphere("a", 0.78, (0, 0, 0.32), mat("lueur", "#ffc21a", 0.25, 0, 0.8, 0.35), g, seg=64)
    cylindre("col", 0.38, 0.34, (0, 0, -0.50), mat("lueur", "#ffc21a"), g, seg=64, bis=0.05)
    for i in range(3):
        cylindre("vis", 0.38, 0.13, (0, 0, -0.72 - i * 0.15), M("metal"), g, seg=64, bis=0.05)
    sphere("plot", 0.2, (0, 0, -1.12), M("nuit"), g, (1, 1, 0.6))
    for a in range(-60, 61, 30):
        r = math.radians(a)
        boite("rayon", (0.09, 0.09, 0.26), (1.14 * math.sin(r), 0, 0.32 + 1.14 * math.cos(r)), M("ivoire"), g, 0.04, (0, a, 0))
    return poser(g, (0, 0, -0.1), (0, 0, 0), 0.9)


def panneau():
    g = vide("panneau")
    boite("mat", (0.17, 0.17, 2.4), (0, 0.06, -0.05), M("bois"), g, 0.04)
    for z, c, k in ((0.68, 1, "jaune"), (0.12, -1, "bleu")):
        bm = bmesh.new()
        prof = [(-0.75, -0.22), (0.62, -0.22), (0.95, 0), (0.62, 0.22), (-0.75, 0.22)]
        vs = [bm.verts.new((x * c, -0.07, zz)) for x, zz in prof]
        f = bm.faces.new(vs)
        e = bmesh.ops.extrude_face_region(bm, geom=[f])
        for v in e["geom"]:
            if isinstance(v, bmesh.types.BMVert):
                v.co.y -= 0.11
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new("planche")
        bm.to_mesh(me)
        me.materials.append(M(k))
        o = objet("planche", me, g, False)
        poser(o, (0.05 * c, 0, z))
        biseau(o, 0.03)
    poser(herbe(2, 120, 0.2, 0.3, fleurs=2), (0, 0, -1.25), ech=1.5).parent = g
    return g


def bulle():
    g = vide("bulle")
    boite("b", (2.1, 0.42, 1.55), (0, 0, 0.18), M("bleu"), g, 0.2)
    boite("queue", (0.5, 0.26, 0.5), (-0.5, 0, -0.62), M("bleu"), g, 0.05, (0, 45, 0))
    interro(M("ivoire"), (0, -0.27, 0.18), 0.6, g)
    return g


def lecture():
    g = vide("lecture")
    boite("ecran", (2.3, 0.2, 1.5), (0, 0, 0.24), M("nuit"), g, 0.09)
    boite("dalle", (2.08, 0.05, 1.28), (0, -0.09, 0.24), M("clair"), g, 0.02)
    t = vide("lire", g)
    cylindre("tri", 0.42, 0.2, (0, 0, 0), M("jaune"), t, "y", 3, 0.05)
    poser(t, (-0.03, -0.2, 0.24), (0, 90, 0))
    boite("pied", (0.24, 0.16, 0.4), (0, 0.05, -0.68), M("metal"), g, 0.03)
    boite("socle", (0.95, 0.55, 0.1), (0, 0.02, -0.9), M("nuit"), g, 0.04)
    return g


def balance():
    g = vide("balance")
    cylindre("socle", 0.5, 0.14, (0, 0, -1.05), M("nuit"), g, seg=64, bis=0.04)
    cylindre("mat", 0.075, 1.9, (0, 0, -0.1), M("jaune"), g, bis=0.02)
    sphere("tete", 0.14, (0, 0, 0.9), M("jaune"), g)
    boite("fleau", (2.3, 0.12, 0.12), (0, 0, 0.72), M("jaune"), g, 0.04, (0, 8, 0))
    for c in (-1, 1):
        x, z = c * 1.08, 0.72 - c * 0.15
        for a in range(3):
            r = math.radians(a * 120 + 30)
            tube("fil", [(x, 0, z), (x + 0.42 * math.cos(r), 0.42 * math.sin(r), z - 0.82)], 0.014, M("metal"), g, False)
        cylindre("plateau", 0.5, 0.09, (x, 0, z - 0.86), M("bleu"), g, seg=64, bis=0.03)
        if c < 0:
            poser(salade(2), (x, 0, z - 0.8), ech=2.0).parent = g
        else:
            for i in range(3):
                cylindre("p", 0.26, 0.1, (x, 0, z - 0.76 + i * 0.11), M("or"), g, seg=48, bis=0.02)
    return poser(g, ech=0.92)


def epi():
    g = vide("epi")
    for i in range(3):
        poser(ble(i, 26, 0.09, 0.62), ((i - 1) * 0.05, 0, -0.42), (0, (i - 1) * 9, 0), 1.0).parent = g
    cylindre("lien", 0.10, 0.07, (0, 0, -0.16), M("bleu"), g, seg=48, bis=0.02)
    return poser(g, (0, 0, 0), ech=2.3)


def crayon():
    g = vide("crayon")
    c = vide("c", g)
    cylindre("corps", 0.23, 1.5, (0, 0, 0.1), M("jaune"), c, seg=6, bis=0.02)
    cylindre("bague", 0.24, 0.16, (0, 0, 0.92), M("metal"), c, seg=48, bis=0.02)
    cylindre("gomme", 0.22, 0.28, (0, 0, 1.12), M("rouge"), c, seg=48, bis=0.06)
    cylindre("bois", 0.06, 0.42, (0, 0, -0.85), M("ivoire"), c, seg=48, r2=0.22)
    cylindre("mine", 0.005, 0.14, (0, 0, -1.12), M("nuit"), c, seg=32, r2=0.065)
    poser(c, (0.1, -0.1, 0.05), (0, 38, 0))
    # Équerre derrière
    bm = bmesh.new()
    ext = [bm.verts.new(p) for p in ((-0.95, 0.25, -0.95), (0.95, 0.25, -0.95), (-0.95, 0.25, 0.95))]
    inn = [bm.verts.new(p) for p in ((-0.66, 0.25, -0.66), (0.25, 0.25, -0.66), (-0.66, 0.25, 0.25))]
    fs = [bm.faces.new((ext[i], ext[(i + 1) % 3], inn[(i + 1) % 3], inn[i])) for i in range(3)]
    e = bmesh.ops.extrude_face_region(bm, geom=fs)
    for v in e["geom"]:
        if isinstance(v, bmesh.types.BMVert):
            v.co.y -= 0.1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("equerre")
    bm.to_mesh(me)
    me.materials.append(M("bleu"))
    biseau(objet("equerre", me, g, False), 0.02)
    return g


def cagette():
    g = vide("cagette")
    for y in (-0.55, 0.55):
        for z in (-0.62, -0.30):
            boite("latte", (2.0, 0.07, 0.24), (0, y, z), M("bois"), g, 0.02)
    for x in (-0.97, 0.97):
        for z in (-0.62, -0.30):
            boite("latte", (0.07, 1.1, 0.24), (x, 0, z), M("bois"), g, 0.02)
        for y in (-0.48, 0.48):
            boite("coin", (0.13, 0.13, 0.85), (x * 0.93, y, -0.42), M("bois"), g, 0.02)
    boite("fond", (1.9, 1.05, 0.05), (0, 0, -0.72), M("bois"), g, 0.01)
    rnd = random.Random(3)
    k = 0
    for z, nx, ny, d in ((-0.35, 4, 2, 0), (0.02, 3, 2, 0.1)):
        for i in range(nx):
            for j in range(ny):
                x, y = (i - (nx - 1) / 2) * 0.46, (j - (ny - 1) / 2) * 0.46 - 0.02
                m = M(("rouge", "rouge", "jaune", "vert")[k % 4])
                k += 1
                sphere("fruit", 0.25, (x, y, z), m, g, (1, 1, 0.92), 48)
                tube("queue", [(x, y, z + 0.19), (x + 0.03, y, z + 0.31)], 0.016, M("nuit"), g, False)
    return poser(g, (0, 0, 0.2))


def laitue():
    g = vide("laitue")
    poser(salade(3), (0, 0, -0.45), ech=6.6).parent = g
    return g


def robot():
    return poser(vide("r"), (0, 0, 0)) and poser(desherbeur(), (0, 0, -0.95), (0, 0, 180), 1.05)


PICTOS = dict(loupe=loupe, cible=cible, robot=robot, barriere=barriere, question=lambda: interro(M("jaune"), (0, 0, 0), 1.15), pieces=pieces,
              livre=livre, ampoule=ampoule, panneau=panneau, bulle=bulle, lecture=lecture, balance=balance, epi=epi, crayon=crayon, cagette=cagette, laitue=laitue)
essai = os.environ.get("ESSAI")
for nom in sys.argv[2:] or list(PICTOS):
    if os.path.exists(f"{dossier}/{nom}.png"):
        continue
    s = vider()
    lumiere(3.6, elev=46, azim=-42, chaud="#ffeacb", ciel=1.15, haut="#dbe8ee", bas="#efe8da", angle=6)
    s.view_settings.view_transform = "Standard"
    s.view_settings.look = "None"
    s.view_settings.exposure = -0.15 if nom in ("laitue", "epi") else -0.75
    PICTOS[nom]()
    camera((-2.0, -7.2, 2.5) if nom != "laitue" else (0, -5.4, 5.2), (0, 0, 0), ortho=2.9 if nom != "robot" else 3.0)
    px = 300 if essai else 1000 if nom in ("loupe", "cible", "robot") else 640
    rendre(f"{dossier}/{nom}.png", px, px, 12 if essai else 40, transparent=True)
