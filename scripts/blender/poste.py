"""La bouée-caméra en place : pincée par son bras au garde-corps de la chaise haute, face au large.

python poste.py <image.jpg> [essai]
Vue le long du rivage : le sable à gauche, la mer à droite.
"""
import os
import sys

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from sunscan import *
from plage import BLANC, JAUNE, MARINE, ROUGE, TURQUOISE, bras, collier, flotteurs, jour, mer, parasol, sable, serviette, texte

essai = len(sys.argv) > 2
galva = mat("galva", "#c3c8ca", 0.38, 0.9, bosse=0.10, echelle=45)
assise = mat("assise", "#2f7fc4", 0.42, 0, 0.25, bosse=0.05, echelle=160)
H, L, P = 2.05, 0.66, 0.46  # plateau : hauteur, demi-largeur, demi-profondeur


def coque_siege(g, x):
    """Un siège moulé d'une pièce, évasé, percé d'une poignée."""
    bm = bmesh.new()
    prof = [(0.25, 0.42), (0.235, 0.452), (0.18, 0.455), (0.0, 0.432), (-0.12, 0.435), (-0.185, 0.475), (-0.215, 0.56), (-0.24, 0.70), (-0.262, 0.83), (-0.272, 0.868)]
    nx = 16
    v = []
    for k, (y, z) in enumerate(prof):
        t = k / (len(prof) - 1)
        l = 0.225 - 0.018 * max(0, t - 0.6) / 0.4
        r = []
        for i in range(nx + 1):
            u = i / nx * 2 - 1
            a = abs(u) ** 3
            r.append(bm.verts.new((x + u * l, y + (0.075 * a if t > 0.5 else 0), z + (0.035 * a if t < 0.6 else -0.05 * a * (t - 0.6) / 0.4))))
        v.append(r)
    for k in range(len(prof) - 1):
        for i in range(nx):
            if k == 7 and 6 <= i <= 9:
                continue
            bm.faces.new((v[k][i], v[k][i + 1], v[k + 1][i + 1], v[k + 1][i]))
    me = bpy.data.meshes.new("siege")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(assise)
    o = objet("siege", me, g)
    o.location.z = H
    o.modifiers.new("s", "SUBSURF").render_levels = 3
    e = o.modifiers.new("e", "SOLIDIFY")
    e.thickness = 0.008
    for s_ in (-1, 1):
        tube("pietement", [(x + s_ * 0.17, 0.17, H), (x + s_ * 0.17, 0.17, H + 0.42), (x + s_ * 0.17, -0.13, H + 0.42), (x + s_ * 0.17, -0.13, H)], 0.011, galva, g, False)


def coude(a, b, c, r=0.07, n=7):
    """Points d'un cintrage entre a-b et b-c."""
    a, b, c = Vector(a), Vector(b), Vector(c)
    p, q = b + (a - b).normalized() * r, b + (c - b).normalized() * r
    return [tuple(p * (1 - t) ** 2 + b * 2 * t * (1 - t) + q * t * t) for t in [i / n for i in range(n + 1)]]


def cintre(pts, r, m, g):
    out = [pts[0]]
    for a, b, c in zip(pts, pts[1:], pts[2:]):
        out += coude(a, b, c)
    return tube("cintre", out + [pts[-1]], r, m, g, False)


def noeud(p, g, r=0.030):
    """Le cordon de soudure et la noix d'assemblage."""
    sphere("noeud", r, p, galva, g, (1, 1, 0.8), 24)


def chaise_acier():
    g = vide("chaise")
    haut = {(a, b): Vector((a * L, b * P, H)) for a in (-1, 1) for b in (-1, 1)}
    pied = {(a, b): Vector((a * 0.98, b * 0.86, -0.15)) for a in (-1, 1) for b in (-1, 1)}
    au = lambda k, z: pied[k].lerp(haut[k], (z + 0.15) / (H + 0.15))
    for k in haut:
        tube("pied", [tuple(pied[k]), tuple(haut[k])], 0.026, galva, g, False)
    for z in (0.55, 1.28):
        for a, b in (((-1, -1), (-1, 1)), ((1, -1), (1, 1)), ((-1, 1), (1, 1)), ((-1, -1), (1, -1))):
            tube("traverse", [tuple(au(a, z)), tuple(au(b, z))], 0.017, galva, g, False)
        for k in haut:
            noeud(tuple(au(k, z)), g)
    for a in (-1, 1):  # croisillons des côtés
        tube("croix", [tuple(au((a, -1), 0.55)), tuple(au((a, 1), 1.28))], 0.012, galva, g, False)
    # Plateau : cadre, caillebotis de bois
    cintre([(-L, -P, H), (L, -P, H), (L, P, H), (-L, P, H), (-L, -P, H)], 0.026, galva, g)
    bois = mat("ipe", "#9c6b42", 0.62, bosse=0.35, echelle=22)
    for i in range(9):
        boite("lame", (2 * L - 0.05, 0.088, 0.026), (0, -P + 0.055 + i * 0.1015, H + 0.028), bois, g, 0.006)
    # Garde-corps cintré : arrière et côtés, deux lisses
    for z in (0.52, 0.98):
        cintre([(L, P, H + z), (L, -P, H + z), (-L, -P, H + z), (-L, P, H + z)], 0.021, galva, g)
    for a in (-1, 1):
        for y in (-P, P):
            tube("montant", [(a * L, y, H), (a * L, y, H + 0.98)], 0.021, galva, g, False)
            for z in (0, 0.52, 0.98):
                noeud((a * L, y, H + z), g, 0.026)
    # Échelle à l'arrière
    for a in (-1, 1):
        tube("echelle", [(a * 0.21, -1.02, -0.15), (a * 0.21, -P - 0.02, H + 0.02)], 0.018, galva, g, False)
    for i in range(6):
        t = (i + 0.7) / 6.6
        cylindre("barreau", 0.015, 0.42, (0, -1.02 + t * (1.0 - P), -0.15 + t * (H + 0.17)), galva, g, "x", 20)
    coque_siege(g, -0.30)
    coque_siege(g, 0.30)
    # La plaque du poste, vissée entre les deux lisses basses
    z0 = H + 0.27
    boite("plaque", (0.008, 0.50, 0.24), (L + 0.030, 0.02, z0), mat("plaque", "#ffffff", 0.35, 0, 0.4), g, 0.012)
    texte("POSTE 2", 0.112, (L + 0.0355, 0.02, z0 - 0.004), mat("lettre", MARINE, 0.5), g, rot=(90, 0, 90))
    for y in (-0.20, 0.24):
        for z in (-0.09, 0.09):
            cylindre("vis", 0.007, 0.006, (L + 0.036, y, z0 + z), inox, g, "x", 6, 0.001)
    for y in (-0.16, 0.20):  # les pattes qui la tiennent
        boite("patte", (0.006, 0.03, 0.52), (L + 0.024, y, H + 0.26), galva, g, 0.002)
    # Une serviette jetée sur la lisse arrière
    bm = bmesh.new()
    nu, nv = 40, 60
    v = []
    for k in range(nv + 1):
        t = (k / nv - 0.46) * 1.15
        r_ = 0.027
        if abs(t) < r_ * math.pi / 2:
            y, z = math.sin(t / r_) * r_, math.cos(t / r_) * r_
        else:
            y, z = math.copysign(r_ + 0.012 * abs(t), t), -(abs(t) - r_ * math.pi / 2)
        lig = []
        for i in range(nu + 1):
            u = i / nu - 0.5
            pli = 0.014 * math.sin(u * 23 + t * 2) * min(1, abs(t) * 4) * (1 if t > 0 else 1.3)
            lig.append(bm.verts.new((-0.30 + u * 0.50 * (1 - 0.05 * abs(t)), -P - y + pli, H + 0.98 + z + 0.012 * math.sin(u * 9) * (abs(t) > 0.3))))
        v.append(lig)
    for k in range(nv):
        for i in range(nu):
            f = bm.faces.new((v[k][i], v[k][i + 1], v[k + 1][i + 1], v[k + 1][i]))
            f.material_index = 1 if (i // 5) % 2 else 0
    me = bpy.data.meshes.new("serviette")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat("eponge-j", JAUNE, 0.95, bosse=0.5, echelle=320))
    me.materials.append(mat("eponge-b", BLANC, 0.95, bosse=0.5, echelle=320))
    objet("serviette", me, g).modifiers.new("e", "SOLIDIFY").thickness = 0.006
    # Le drapeau des sauveteurs, rouge et jaune
    m_ = Vector((-L, -P, H + 0.5))
    tube("hampe", [tuple(m_), tuple(m_ + Vector((0, 0, 1.36)))], 0.013, galva, g, False)
    bm = bmesh.new()
    nx, nz = 40, 20
    v = [[bm.verts.new((m_.x + 0.62 * i / nx * 0.35, m_.y + 0.013 + 0.72 * i / nx, m_.z + 1.33 - 0.44 * k / nz - 0.05 * (i / nx) ** 2)) for i in range(nx + 1)] for k in range(nz + 1)]
    for k in range(nz + 1):
        for i in range(nx + 1):
            v[k][i].co.x += 0.055 * math.sin(i / nx * 8.5 + k * 0.06) * (i / nx) ** 0.6
    for k in range(nz):
        for i in range(nx):
            bm.faces.new((v[k][i], v[k][i + 1], v[k + 1][i + 1], v[k + 1][i])).material_index = int(k >= nz / 2)
    me = bpy.data.meshes.new("pavillon")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat("etamine-r", ROUGE, 0.75))
    me.materials.append(mat("etamine-j", JAUNE, 0.75))
    objet("pavillon", me, g)
    return g


def cap_lointain():
    """La pointe qui ferme la baie."""
    bm = bmesh.new()
    nx, ny = 150, 40
    v = []
    for j in range(ny + 1):
        r = []
        for i in range(nx + 1):
            x, y = -330 + i * 1.6, -150 + j * 5.2
            b = max(0, 1 - ((y + 60) / 118) ** 2) * min(1, i / 40) * min(1, (nx - i) / 60)
            r.append(bm.verts.new((x, y, -1 + 27 * b * (0.75 + 0.5 * noise.fractal(Vector((x * 0.02, y * 0.02, 1)), 0.8, 2, 5)))))
        v.append(r)
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((v[j][i], v[j][i + 1], v[j + 1][i + 1], v[j + 1][i]))
    me = bpy.data.meshes.new("cap")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat("cap", "#5f8f86", 0.95, bosse=0.8, echelle=0.2))
    objet("cap", me)


# ---- Scène ------------------------------------------------------------------------------
jour(-0.22, elev=40, azim=66, soleil=3.7, haut="#0f62c4", bas="#a8d8f4")
for n in s.world.node_tree.nodes:  # des nuages plus blancs, moins nombreux
    if n.type == "MIX":
        n.inputs["B"].default_value = (1.12, 1.12, 1.12, 1)
    if n.type == "MAP_RANGE" and abs(n.inputs["From Min"].default_value - 0.48) < 0.01:
        n.inputs["From Min"].default_value = 0.53
orange.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = rgb("#f23a02")
orange.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = 0.25
sable(x0=-150, x1=30)
mer(x0=-320, x1=160, y1=420)
large = boite("large", (16000, 16000, 0.1), (0, 8060, -0.35), mat("large", "#17588f", 0.3), None, 0)
cap_lointain()
flotteurs([(-60, 14), (-40, 26), (18.5, 26)])
rnd = random.Random(8)
for i, (x, y) in enumerate(((-7.5, -4.6), (-11, -8.4), (-14, -3.4), (-18, -6.6), (-22, -2.9), (-27, -8.5), (-31, -4.0), (-38, -6.2))):
    poser(parasol(*((ROUGE, BLANC), (JAUNE, BLANC), (MARINE, BLANC), (TURQUOISE, BLANC))[i % 4], r=1.05, h=1.9), (x, y, 0.12), (rnd.uniform(-7, 7), rnd.uniform(-7, 7), rnd.uniform(0, 90)))
    poser(serviette((ROUGE, MARINE, JAUNE)[i % 3], BLANC, graine=i), (x + 0.7, y + 0.9, 0.17), (0, 0, rnd.uniform(-20, 20)))
CH = Vector((0, -5, 0.15))
chaise_acier().location = CH

b = vide("bouee")
coques(b)
opt = vide("optique", b)
opt.scale = (ECH,) * 3
module(opt)
E_B = 1.12
b.scale = (E_B,) * 3
centre = CH + Vector((0.86, 0.96, H + 0.92))
cap = math.radians(62)  # 0 = regard vers -Y ; la bouée regarde le long du rivage, un peu vers le large
b.location = centre
b.rotation_euler = (math.radians(-3), 0, cap)
av = Vector((math.sin(cap), -math.cos(cap), 0))
# Le bras : pince sur le montant avant, rotule au dos de la bouée
bas_ = CH + Vector((L, P, H + 0.74))
haut_ = centre - av * (0.052 * E_B) - Vector((0, 0, 0.10))
d = haut_ - bas_
e = d.length / 0.329
a = bras()
a.scale = (e,) * 3
a.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
a.location = bas_ + d.normalized() * 0.178 * e
col = collier(a)
col.location = bas_
col.rotation_euler.z = math.atan2(d.y, d.x)

s.cycles.max_bounces = 8
pos = eval(os.environ.get("POS", "(3.45,-5.95,2.40)"))
vis = eval(os.environ.get("VIS", "(0.44,-4.45,2.99)"))
c = camera(pos, vis, float(os.environ.get("FOC", 50)), 4.0)
c.data.clip_end = 20000
c.data.dof.focus_distance = (centre - Vector(pos)).length
W, HT = 2000, 1500
k = 2 if essai else 1
rendre(sys.argv[1], W // k, HT // k, 8 if essai else 64, qualite=95)
