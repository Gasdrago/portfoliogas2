"""Maquette d'EvoBIM, construite sur les cotes du dessin (src/scripts/evobim/plan.ts).

  python evobim.py cuire 5x3 <dossier> <ech> modules   pièces et façades (8 min à 40 échantillons)
  python evobim.py cuire <5x3|3x5> <dossier> <ech>     ossature et sol (5 min chacun)

Géométrie (.bin/.json) et lumière cuite (.png), que scripts/evobim/lumieres.sh prépare pour le site.

Unités : celles du dessin. x vers la droite, y vers le haut, z vers le fond ; 0 : plan de coupe, au sol.
"""
import json, math, struct, sys
import bpy
import numpy as np

L, H, P, U = 200, 156, 270, 1 / 200
PAPIER, BOIS, NOIR, ROUGE = 0, 1, 2, 3
USAGES = ["bureau", "logement", "etudiant", "atelier", "public"]


# ---------------------------------------------------------------- pièces
class Piece:
    """Un lot de boîtes, éventuellement biaisées : `dy` décale en hauteur le bout droit."""

    def __init__(self):
        self.boites = []

    def b(self, x, y, w, h, z, d, m=PAPIER, dy=0.0):
        self.boites.append((x, y, w, h, z, d, m, dy))
        return self

    def quads(self):
        out = []
        for x, y, w, h, z, d, m, dy in self.boites:
            X, Z = (x, x + w), (z, z + d)
            c = lambda i, j, k: (X[i], y + j * h + i * dy, Z[k])
            faces = [
                [c(0, 0, 0), c(1, 0, 0), c(1, 1, 0), c(0, 1, 0)],  # avant
                [c(1, 0, 1), c(0, 0, 1), c(0, 1, 1), c(1, 1, 1)],  # arrière
                [c(0, 0, 1), c(0, 0, 0), c(0, 1, 0), c(0, 1, 1)],  # gauche
                [c(1, 0, 0), c(1, 0, 1), c(1, 1, 1), c(1, 1, 0)],  # droite
                [c(0, 1, 0), c(1, 1, 0), c(1, 1, 1), c(0, 1, 1)],  # dessus
                [c(0, 0, 1), c(1, 0, 1), c(1, 0, 0), c(0, 0, 0)],  # dessous
            ]
            out += [(f, m) for f in faces]
        return out


def percer(p, x0, y0, x1, y1, z, e, trous):
    """Un mur d'épaisseur e, percé de trous rectangulaires rangés sur une même hauteur."""
    a, b = trous[0][1], trous[0][3]
    p.b(x0, y0, x1 - x0, a - y0, z, e)
    p.b(x0, b, x1 - x0, y1 - b, z, e)
    x = x0
    for t in trous:
        p.b(x, a, t[0] - x, b - a, z, e)
        x = t[2]
    p.b(x, a, x1 - x, b - a, z, e)


X0, X1, Y0, Y1, E = 4, 196, 5, 151, 4
FOND = P - 8


def coque(trous):
    p = Piece()
    p.b(X0, Y0, X1 - X0, E, 3, FOND - 3).b(X0, Y1 - E, X1 - X0, E, 3, FOND - 3)
    p.b(X0, Y0 + E, E, Y1 - Y0 - 2 * E, 3, FOND - 3).b(X1 - E, Y0 + E, E, Y1 - Y0 - 2 * E, 3, FOND - 3)
    percer(p, X0 + E, Y0 + E, X1 - E, Y1 - E, FOND - E, E, trous)
    return p


S = Y0 + E  # niveau fini du module


def lampe(p, x, z=90):
    p.b(x - 0.8, 130, 1.6, 18, z, 1.6).b(x - 11, 122, 22, 8, z - 10, 22)


def logement():
    p = coque([(122, 34, 178, 112)])
    p.b(148.5, 34, 3, 78, FOND - 4, 3)
    p.b(14, S, 72, 9, 130, 118).b(14, S + 9, 72, 12, 132, 114).b(18, S + 21, 22, 6, 142, 40).b(18, S + 21, 22, 6, 196, 40)
    p.b(10, S, 4, 46, 128, 122)
    p.b(74, 76, 26, 20, FOND - 6, 3)
    p.b(100, S, 80, 1.2, 60, 110)
    p.b(150, S, 34, 13, 74, 74).b(150, S + 13, 34, 5, 74, 74).b(180, S + 13, 5, 18, 74, 74)
    p.b(116, S, 22, 14, 92, 34)
    lampe(p, 50, 150)
    return p


def bureau():
    p = coque([(10 + i * 36, 74, 10 + i * 36 + 33, 140) for i in range(5)])
    for z in (72, 172):
        for x in (16, 110):
            p.b(x, 33, 72, 3, z, 52)
            for lx in (x + 4, x + 65):
                p.b(lx, S, 3, 33 - S, z + 3, 3).b(lx, S, 3, 33 - S, z + 46, 3)
            p.b(x + 32, 42, 30, 20, z + 26, 2).b(x + 45, 36, 4, 7, z + 26, 2).b(x + 40, 36, 14, 1.2, z + 20, 12)
            p.b(x + 4, 20, 18, 2.5, z + 10, 20).b(x + 11, S, 3, 11, z + 18, 3).b(x + 3, 22, 2.500, 20, z + 11, 18)
    return p


def etudiant():
    p = coque([(71, 78, 93, 126), (171, 78, 193 - 3, 126)])
    p.b(98, S, 4, Y1 - S - E, 3, FOND - 6)
    for d in (0, 100):
        for x in (d + 10, d + 62):
            for z in (120, 246):
                p.b(x, S, 3, 110 - S, z, 3)
        p.b(d + 10, 82, 55, 4, 120, 129).b(d + 12, 86, 51, 8, 122, 125).b(d + 14, 94, 47, 4, 220, 24)
        p.b(d + 13, 32, 48, 3, 176, 50).b(d + 14, S, 3, 23, 178, 44).b(d + 57, S, 3, 23, 178, 44)
        p.b(d + 34, 40, 18, 14, 200, 1.6).b(d + 34, 35, 18, 1.4, 184, 14)
        p.b(d + 22, 19, 16, 2.5, 148, 18).b(d + 28, S, 3, 10, 155, 3)
    return p


def atelier():
    p = coque([(16 + i * 43, 58, 16 + i * 43 + 39, 134) for i in range(4)])
    p.b(24, 39, 152, 4, 96, 70)
    for x in (30, 98, 165):
        for z in (100, 158):
            p.b(x, S, 4, 39 - S, z, 4)
    p.b(52, 43, 28, 16, 112, 22).b(94, 43, 12, 12, 130, 14).b(124, 43, 30, 5, 110, 30).b(128, 48, 22, 5, 114, 22).b(132, 53, 14, 9, 118, 14)
    p.b(8, 136, 184, 2, 128, 2)
    for x in (34, 78, 122, 166):
        p.b(x - 0.8, 114, 1.6, 22, 128, 1.6).b(x - 6, 104, 12, 10, 123, 12)
    for x in (44, 86, 128):
        p.b(x, S, 16, 17, 60, 16)
    return p


def public():
    p = coque([(120, 62, 152, 128), (156, 62, 188, 128)])
    for z0, n in ((FOND - E - 34, 5),):
        x0 = 10
        haut = 26 * n
        for x in (x0, x0 + 42, x0 + 84):
            p.b(x, S, 2.4, haut, z0, 30)
        for k in range(n + 1):
            p.b(x0, S + k * 26, 86, 2.4, z0, 30)
        p.b(x0, S, 86, haut, z0 + 28, 1.6)
        for k in range(n):
            for i in range(17):
                if (i * 5 + k * 3) % 7 == 0:
                    continue
                x = x0 + 4 + i * 4.6 + (2.6 if i > 8 else 0)
                p.b(x, S + 2.4 + k * 26, 3.4, 13 + (i * 7 + k * 5) % 8, z0 + 4, 20)
    p.b(124, 35, 66, 3, 120, 60)
    for x in (128, 184):
        p.b(x, S, 3, 35 - S, 124, 3).b(x, S, 3, 35 - S, 172, 3)
    p.b(146, 38, 14, 2, 140, 18).b(166, 38, 12, 2, 136, 16)
    p.b(136, 20, 18, 2.5, 90, 18).b(143, S, 3, 11, 97, 3)
    lampe(p, 158, 146)
    return p


# Façades : elles se ferment par l'avant, dans l'épaisseur des poteaux.
ZF, EF = -3, 5


def f_logement():
    p = Piece()
    percer(p, X0, Y0, X1, Y1, ZF, EF, [(74, S, 166, 128)])
    p.b(66, Y0 + 1, 108, 4, -46, 44)
    for i in range(14):
        p.b(67 + i * 8, S, 1.4, 34, -45, 1.4)
    p.b(66, S + 34, 108, 2, -46, 2.4).b(66, S + 34, 2, 2, -46, 44).b(172, S + 34, 2, 2, -46, 44)
    for z in (-36, -26, -16, -6):
        p.b(66.300, S, 1.4, 34, z, 1.4).b(172.3, S, 1.4, 34, z, 1.4)
    p.b(118.5, S, 3, 128 - S, ZF + 1, 3)
    return p


def f_bureau():
    p = Piece()
    for i in range(7):
        p.b(X0 + i * (X1 - X0 - 3.5) / 6, Y0, 3.5, Y1 - Y0, ZF - 3, 7)
    for y in (Y0, 48, 114, Y1 - 3.5):
        p.b(X0, y, X1 - X0, 3.5, ZF, 3.5)
    return p


def f_etudiant():
    p = Piece()
    percer(p, X0, Y0, X1, Y1, ZF, EF, [(26, 52, 78, 124), (122, 52, 174, 124)])
    for x in (26, 122):
        p.b(x - 3, 49, 58, 3, ZF - 8, 9).b(x - 3, 124, 58, 3, ZF - 8, 9).b(x - 3, 52, 3, 72, ZF - 8, 9).b(x + 52, 52, 3, 72, ZF - 8, 9).b(x + 25, 52, 2, 72, ZF, 3)
    return p


def f_atelier():
    p = Piece()
    for x in (X0, 98, X1 - 4):
        p.b(x, Y0, 4, Y1 - Y0, ZF - 2, 6)
    p.b(X0, Y0, X1 - X0, 4, ZF, 4).b(X0, Y1 - 4, X1 - X0, 4, ZF, 4).b(X0, 108, X1 - X0, 3, ZF, 3)
    for x in (51, 145):
        p.b(x, Y0, 3, Y1 - Y0, ZF, 3)
    return p


def f_public():
    p = Piece()
    for i in range(22):
        p.b(X0 + i * (X1 - X0 - 2.6) / 21, Y0, 2.6, Y1 - Y0, ZF - 7, 11)
    p.b(X0, Y0, X1 - X0, 3.5, ZF, 4).b(X0, Y1 - 3.5, X1 - X0, 3.5, ZF, 4)
    return p


MODULES = {"bureau": bureau, "logement": logement, "etudiant": etudiant, "atelier": atelier, "public": public}
FACADES = {"bureau": f_bureau, "logement": f_logement, "etudiant": f_etudiant, "atelier": f_atelier, "public": f_public}


def ossature(nx, nz):
    w, h = nx * L, nz * H
    toit = lambda x: 104 - (x - w / 2) * 0.1228
    p = Piece()
    for k in range(nz + 1):
        p.b(-14, k * H - 5, w + 28, 10, -10, P + 20, BOIS)
    for i in range(nx + 1):
        for z in (-7, P - 3):
            p.b(i * L - 5, 5, 10, nz * H + toit(i * L) - 13, z, 10, BOIS)
    g, d = -60, w + 78
    p.b(g, h + toit(g) - 9, d - g, 13, -46, P + 92, PAPIER, toit(d) - toit(g))
    for i in range(nx * 10):
        x = i * 20 + 10
        for z in (-1, P - 2):
            p.b(x - 1.2, h + 5, 2.4, toit(x) - 13, z, 3)
    for k in range(nz):
        a, b = (w + 192, w + 40) if k % 2 else (w + 40, w + 192)
        pas = (b - a) / 9
        for m in range(9):
            x = a + m * pas
            p.b(min(x, x + pas) - 1, k * H - 5 + (m + 1) * H / 9 - 4, abs(pas) + 2, 4, 66, 92)
        for z in (62, 158):
            gx, gy = (a, k * H) if a < b else (b, (k + 1) * H)
            p.b(min(a, b), gy - 12, abs(b - a), 10, z, 4, PAPIER, H if a < b else -H)
            p.b(min(a, b), gy + 32, abs(b - a), 2.4, z + 1, 2.4, PAPIER, H if a < b else -H)
        p.b(w + 14, (k + 1) * H - 4, 210, 8, 158 + 4, 74).b(w + 14, (k + 1) * H - 4, 26, 8, 58, 104).b(w + 192, (k + 1) * H - 4, 32, 8, 58, 104)
    for z in (58, 230):
        p.b(w + 218, 0, 8, h + 40, z, 8, BOIS)
    p.b(-170, -10, w + 480, 10, -190, P + 320)
    return p


# ---------------------------------------------------------------- dépliage
def deplier(quads, taille, marge=2):
    """Range chaque face dans l'atlas, en étagères. Renvoie les rectangles (x, y, l, h) en pixels."""
    dims = []
    for f, _ in quads:
        a, b, c, d = (np.array(q) for q in f)
        dims.append((np.linalg.norm(b - a), np.linalg.norm(d - a)))
    ordre = sorted(range(len(quads)), key=lambda i: -min(dims[i]))

    def essai(k):
        rects, x, y, rang = [None] * len(quads), 0, 0, 0
        for i in ordre:
            l, h = (max(3, math.ceil(v * k)) for v in dims[i])
            tourne = h > l
            if tourne:
                l, h = h, l
            if l + marge > taille:
                return None
            if x + l + marge > taille:
                x, y, rang = 0, y + rang + marge, 0
            rects[i] = (x + 1, y + 1, l, h, tourne)
            x += l + marge
            rang = max(rang, h)
            if y + rang + marge > taille:
                return None
        return rects

    bas, haut = 0.02, 8.0
    for _ in range(24):
        k = (bas + haut) / 2
        if essai(k):
            bas = k
        else:
            haut = k
    return essai(bas), bas


def coins(rect, taille):
    x, y, l, h, tourne = rect
    x0, y0, x1, y1 = (x + 0.5) / taille, (y + 0.5) / taille, (x + l - 0.5) / taille, (y + h - 0.5) / taille
    return [(x0, y0), (x0, y1), (x1, y1), (x1, y0)] if tourne else [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


# ---------------------------------------------------------------- Blender
def matiere(nom, rgb, rug=0.85):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rug
    b.inputs["Specular IOR Level"].default_value = 0.15
    return m


def veiner(m, rgb):
    """Fil du bois, le long de x ou de y selon la pièce."""
    n, l = m.node_tree.nodes, m.node_tree.links
    c, mp, w, r = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeMapping"), n.new("ShaderNodeTexNoise"), n.new("ShaderNodeValToRGB")
    mp.inputs["Scale"].default_value = (2, 30, 30)
    w.inputs["Scale"].default_value = 2.2
    w.inputs["Detail"].default_value = 6
    r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = 0.3, 0.72
    r.color_ramp.elements[0].color = (*[v * 0.74 for v in rgb], 1)
    r.color_ramp.elements[1].color = (*rgb, 1)
    l.new(c.outputs["Object"], mp.inputs[0]); l.new(mp.outputs[0], w.inputs[0]); l.new(w.outputs[0], r.inputs[0])
    l.new(r.outputs[0], n["Principled BSDF"].inputs["Base Color"])


COULEURS = {PAPIER: (0.86, 0.855, 0.835), BOIS: (0.70, 0.47, 0.27), NOIR: (0.008, 0.008, 0.008), ROUGE: (0.66, 0.085, 0.022)}
SOL = (0.90, 0.892, 0.875)
SOLEIL = (0.70, -0.60, 0.88)  # x droite, y haut, z fond


def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.max_bounces = 6
    s.cycles.device = "CPU"
    mats = [matiere(str(k), COULEURS[k]) for k in range(4)]
    from mathutils import Vector
    so = bpy.data.lights.new("s", "SUN")
    so.energy, so.angle, so.color = 5.0, math.radians(0.8), (1, 0.945, 0.87)
    o = bpy.data.objects.new("s", so)
    bpy.context.collection.objects.link(o)
    o.rotation_euler = Vector((SOLEIL[0], SOLEIL[2], SOLEIL[1])).to_track_quat("-Z", "Y").to_euler()
    w = bpy.data.worlds.new("w")
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.90, 0.945, 1, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.52
    return s, mats


def maillage(nom, quads, mats, dx=0, dy=0, dz=0, uv=None, teinte=None):
    v, f = [], []
    for q, _ in quads:
        f.append(tuple(range(len(v), len(v) + 4)))
        v += [((x + dx) * U, (z + dz) * U, (y + dy) * U) for x, y, z in q]
    me = bpy.data.meshes.new(nom)
    me.from_pydata(v, [], f)
    for m in mats:
        me.materials.append(m)
    for i, (_, m) in enumerate(quads):
        me.polygons[i].material_index = teinte if teinte is not None and m == PAPIER else m
    if uv:
        c = me.uv_layers.new(name="lm")
        for i, q in enumerate(uv):
            for j, t in enumerate(q):
                c.data[i * 4 + j].uv = t
    o = bpy.data.objects.new(nom, me)
    bpy.context.collection.objects.link(o)
    return o


def cuire(objets, taille, ech, chemin, rects, max_lum):
    """Ciel (direct et rebonds) + rebonds du soleil, sans le soleil direct, que la page calcule."""
    s = bpy.context.scene
    im = bpy.data.images.new("cuisson", taille, taille, float_buffer=True)
    for m in bpy.data.materials:
        n = m.node_tree.nodes.new("ShaderNodeTexImage")
        n.image = im
        m.node_tree.nodes.active = n
    s.cycles.samples = ech
    s.render.bake.margin = 2
    bpy.ops.object.select_all(action="DESELECT")
    for o in objets:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objets[0]
    total = np.zeros((taille, taille, 3), np.float32)
    soleil = bpy.data.objects["s"]
    fond = s.world.node_tree.nodes["Background"].inputs[1]
    force = fond.default_value
    for passe in ("ciel", "soleil"):
        soleil.hide_render = passe == "ciel"
        fond.default_value = force if passe == "ciel" else 0
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"INDIRECT"} | ({"DIRECT"} if passe == "ciel" else set()), use_clear=True)
        a = np.empty(taille * taille * 4, np.float32)
        im.pixels.foreach_get(a)
        total += a.reshape(taille, taille, 4)[..., :3]
    fond.default_value = force
    soleil.hide_render = False
    # Lissage face par face : le grain part, les arêtes restent nettes.
    lisse = np.zeros_like(total)
    noyau = np.exp(-(np.arange(-4, 5) ** 2) / 8)
    noyau /= noyau.sum()
    for x, y, l, h, _ in rects:
        t = total[y : y + h, x : x + l]
        for axe, n in ((0, h), (1, l)):
            if n < 3:
                continue
            q = min(4, n - 1)
            k = noyau[4 - q : 5 + q] / noyau[4 - q : 5 + q].sum()
            bord = np.pad(t, [(q, q) if i == axe else (0, 0) for i in range(3)], mode="edge")
            t = sum(k[i] * np.take(bord, range(i, i + n), axis=axe) for i in range(2 * q + 1))
        lisse[max(0, y - 1) : y + h + 1, max(0, x - 1) : x + l + 1] = np.pad(t, ((1, 1), (1, 1), (0, 0)), mode="edge")[: taille - max(0, y - 1), : taille - max(0, x - 1)]
    print("max", chemin, float(lisse.max()), float(np.percentile(lisse, 99.5)))
    v = np.clip(lisse / max_lum, 0, 1)
    srgb = np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)
    out = bpy.data.images.new("out", taille, taille)
    out.colorspace_settings.name = "Non-Color"
    out.pixels.foreach_set(np.dstack([srgb, np.ones((taille, taille))]).astype(np.float32).ravel())
    out.filepath_raw, out.file_format = chemin, "PNG"
    out.save()


def ecrire(chemin, lots):
    """Quads : 4 sommets (x, y, z en 1/16 d'unité ; u, v sur 16 bits) et une matière par face."""
    entete, sommets, matieres, n = {}, bytearray(), bytearray(), 0
    for nom, quads, uv in lots:
        entete[nom] = [n, len(quads)]
        n += len(quads)
        for (q, m), t in zip(quads, uv):
            matieres.append(m)
            for (x, y, z), (a, b) in zip(q, t):
                sommets += struct.pack("<hhhHH", round(x * 16), round(y * 16), round(z * 16), round(a * 65535), round(b * 65535))
    open(chemin + ".bin", "wb").write(bytes(sommets) + bytes(matieres))
    json.dump({"n": n, "lots": entete}, open(chemin + ".json", "w"))


MAX_LUM = 1.0


def main():
    mode = sys.argv[1]
    if mode == "cuire":
        nx, nz = map(int, sys.argv[2].split("x"))
        dossier, ech = sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else 96
        quoi = sys.argv[5] if len(sys.argv) > 5 else "ossature"
        s, mats = scene()
        os_q = ossature(nx, nz).quads()
        sol = matiere("sol", SOL)
        w = nx * L
        if quoi == "ossature":
            T = 2048
            rects, k = deplier(os_q, T)
            uv = [coins(r, T) for r in rects]
            print("densité", k, len(os_q))
            o = maillage("ossature", os_q, mats, uv=uv)
            g = [([(-900, -10, -1100), (w + 1100, -10, -1100), (w + 1100, -10, 1100), (-900, -10, 1100)], 0)]
            gr = [(0, 0, 512, 512, False)]
            osol = maillage("sol", g, [sol], uv=[[(0, 0), (1, 0), (1, 1), (0, 1)]])
            # L'ossature se cuit vide : ses faces restent claires quand un module sort.
            cuire([o], T, ech, f"{dossier}/ossature-{nx}x{nz}.png", rects, MAX_LUM)
            for i in range(nx * nz):
                maillage("m", MODULES[USAGES[(i * 2 + i // nx) % 5]]().quads(), mats, (i % nx) * L, (i // nx) * H)
            cuire([osol], 512, ech, f"{dossier}/sol-{nx}x{nz}.png", gr, MAX_LUM)
            ecrire(f"{dossier}/ossature-{nx}x{nz}", [("ossature", os_q, uv)])
        else:
            T = 2048
            lots = [(("m-" if t is MODULES else "f-") + u, t[u]().quads()) for t in (MODULES, FACADES) for u in USAGES]
            tous = [q for _, l in lots for q in l]
            rects, k = deplier(tous, T)
            print("densité", k, len(tous))
            uv = [coins(r, T) for r in rects]
            # Chaque pièce se cuit à l'air libre : elle reste juste une fois sortie de l'ossature.
            maillage("sol", [([(-9000, -10, -9000), (9000, -10, -9000), (9000, -10, 9000), (-9000, -10, 9000)], 0)], [sol])
            objs, n, ecrits = [], 0, []
            for j, (nom, l) in enumerate(lots):
                facade = nom.startswith("f-")
                t = uv[n : n + len(l)]
                n += len(l)
                objs.append(maillage(nom, l, mats, dx=(j % 5) * 900 + (6000 if facade else 0), dy=H, uv=t))
                ecrits.append((nom, l, t))
            for j, u in enumerate(USAGES):
                maillage("v", MODULES[u]().quads(), mats, 6000 + j * 900, H)
            cuire(objs, T, ech, f"{dossier}/modules.png", rects, MAX_LUM)
            ecrire(f"{dossier}/modules", ecrits)


main()
