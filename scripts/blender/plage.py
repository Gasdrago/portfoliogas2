"""Scènes Mobotix : la bouée-caméra Sun Scan, son bras, la chaise, la plage et la mer.

Repère : le large est vers +Y, le rivage à y = 0, le sable en y négatif, unités en mètres.
"""
from base import *

ORANGE, JAUNE, ROUGE, BLANC, MARINE, TURQUOISE = "#ff4d12", "#ffc21a", "#e8261c", "#f7f7f2", "#12325c", "#1fb7bd"
PEAUX = ("#f0b98d", "#d99a6c", "#a86a43", "#6f432b", "#e8a878", "#8c5636")
CHEVEUX = ("#2a1c16", "#5d3820", "#c98f3f", "#141210", "#8a3b1c", "#d9b36b")


# ---- La bouée-caméra --------------------------------------------------------------------
def silhouette():
    """Demi-contour de la bouée de sauvetage, pointe en haut (x, z)."""
    pts = [(0.0, 0.415), (0.022, 0.408), (0.05, 0.372), (0.085, 0.30), (0.12, 0.215), (0.142, 0.12), (0.150, 0.02), (0.149, -0.10), (0.141, -0.22), (0.128, -0.31), (0.108, -0.365), (0.07, -0.392), (0.0, -0.398)]
    return pts + [(-x, z) for x, z in reversed(pts[1:-1])]


def bouee(ech=1.0, camera=True):
    """Bouée orange, percée de deux poignées et d'une prise basse. Face avant vers -Y."""
    g = vide("bouee")
    o = mat("plastique-orange", ORANGE, 0.34, 0, 0.55, bosse=0.03, echelle=260)
    c = bpy.data.curves.new("bouee", "CURVE")
    c.dimensions = "2D"
    c.fill_mode = "BOTH"
    c.extrude = 0.020
    c.bevel_depth = 0.026
    c.bevel_resolution = 8
    c.resolution_u = 16
    c.offset = -0.026

    def boucle(pts):
        s = c.splines.new("BEZIER")
        s.bezier_points.add(len(pts) - 1)
        for p, q in zip(s.bezier_points, pts):
            p.co = (*q, 0)
            p.handle_left_type = p.handle_right_type = "AUTO"
        s.use_cyclic_u = True

    def fente(x, z, l, h, incl=0.0):
        a = []
        for k in range(12):
            t = k / 12 * TAU
            u, v = math.cos(t) * l, math.sin(t)
            v = math.copysign(abs(v) ** 0.55, v) * h
            a.append((x + u + incl * v, z + v))
        boucle(a)

    boucle(silhouette())
    for s in (-1, 1):
        fente(s * 0.099, 0.0, 0.0125, 0.135, s * -0.03)
    fente(0, -0.338, 0.05, 0.0125)
    c.materials.append(o)
    k = bpy.data.objects.new("bouee-corps", c)
    bpy.context.scene.collection.objects.link(k)
    k.parent = g
    k.rotation_euler = (math.radians(90), 0, 0)
    # Nervures moulées, œillet et cordelette
    for s in (-1, 1):
        tube("nervure", [(s * 0.052, -0.045, 0.26), (s * 0.066, -0.047, 0.12), (s * 0.070, -0.047, -0.03), (s * 0.068, -0.046, -0.15)], 0.0045, o, g)
    ac = mat("inox", "#c9cdcd", 0.22, 1)
    cylindre("oeillet", 0.014, 0.096, (0, 0, 0.372), ac, g, "y", 32, 0.002)
    cylindre("oeillet-trou", 0.008, 0.099, (0, 0, 0.372), mat("trou", "#14110f", 0.6), g, "y", 24, 0.001)
    texte("SUN SCAN", 0.040, (0, -0.0475, -0.225), mat("marquage", "#fff6ea", 0.45, 0, 0.3), g)
    if camera:
        oeil(g, (0, -0.040, 0.0))
    g.scale = (ech,) * 3
    return g


def texte(mot, h, pos, m, parent=None, ep=0.0008, rot=(90, 0, 0)):
    c = bpy.data.curves.new(mot, "FONT")
    c.body = mot
    c.size = h
    c.extrude = ep
    c.align_x = "CENTER"
    c.align_y = "CENTER"
    c.space_character = 1.04
    c.materials.append(m)
    o = bpy.data.objects.new(mot, c)
    bpy.context.scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    return poser(o, pos, rot)


def anneau(r, e, m, pos=(0, 0, 0), g=None):
    pts = [(math.cos(k / 48 * TAU) * r, 0, math.sin(k / 48 * TAU) * r) for k in range(49)]
    o = tube("anneau", pts, e, m, g, False)
    return poser(o, pos)


def oeil(g, pos=(0, 0, 0), ech=1.0):
    """Le module caméra : collerette inox, fût noir, lentille traitée. Regard vers -Y."""
    o = vide("camera", g)
    poser(o, pos, ech=ech)
    ac = mat("inox", "#c9cdcd", 0.22, 1)
    nr = mat("fut", "#0c0e10", 0.38, 0, 0.3)
    cylindre("collerette", 0.056, 0.016, (0, -0.006, 0), ac, o, "y", 96, 0.003)
    for k in range(6):
        a = (k + 0.5) / 6 * TAU
        cylindre("vis", 0.0036, 0.004, (math.cos(a) * 0.0485, -0.0148, math.sin(a) * 0.0485), mat("vis", "#6f7678", 0.3, 1), o, "y", 6, 0.0005)
    cylindre("fut", 0.041, 0.030, (0, -0.014, 0), nr, o, "y", 96, 0.003)
    for i, r in enumerate((0.033, 0.027, 0.021)):
        anneau(r, 0.0014, nr, (0, -0.0292 + i * 0.001, 0), o)
    v = bpy.data.materials.get("lentille")
    if not v:
        v = mat("lentille", "#04070f", 0.02, 0, 1)
        n, l = v.node_tree.nodes, v.node_tree.links
        lw = n.new("ShaderNodeLayerWeight")
        lw.inputs["Blend"].default_value = 0.42
        r = n.new("ShaderNodeValToRGB")
        e = r.color_ramp.elements
        e[0].color, e[0].position = rgb("#04060c"), 0.10
        e[1].color, e[1].position = rgb("#2f6fd0"), 0.85
        m = e.new(0.45)
        m.color = rgb("#29246e")
        l.new(lw.outputs["Facing"], r.inputs["Fac"])
        l.new(r.outputs["Color"], n["Principled BSDF"].inputs["Base Color"])
    sphere("lentille", 0.030, (0, -0.0225, 0), v, o, (1, 0.42, 1), 96)
    return o


def cordelette(g, m=None):
    m = m or mat("corde", "#f3efe4", 0.85, bosse=0.8, echelle=420)
    tube("corde", [(0, -0.05, 0.372), (0.035, -0.055, 0.43), (0.11, -0.02, 0.44), (0.185, 0.0, 0.36), (0.205, 0.01, 0.24), (0.165, 0.0, 0.17), (0.125, -0.02, 0.22), (0.165, -0.03, 0.30), (0.225, -0.01, 0.24), (0.215, 0.0, 0.10)], 0.0062, m, g)


def bras():
    """Bras à deux rotules et pince, comme les supports de matériel nautique. Pince en bas."""
    g = vide("bras")
    n = mat("composite", "#1a1d20", 0.5, 0, 0.12, bosse=0.12, echelle=300)
    a = mat("acier-noir", "#33383b", 0.35, 0.8)
    for z in (0.085, -0.085):
        sphere("rotule", 0.024, (0, 0, z), n, g, seg=48)
    for s in (-1, 1):
        boite("coque", (0.018, 0.050, 0.200), (s * 0.017, 0, 0), n, g, 0.008)
    cylindre("axe", 0.009, 0.085, (0.02, 0, 0), a, g, "x", 24)
    b = cylindre("molette", 0.024, 0.030, (0.075, 0, 0), n, g, "x", 12, 0.004)
    cylindre("col-haut", 0.012, 0.05, (0, 0, 0.118), a, g)
    cylindre("platine", 0.040, 0.012, (0, 0, 0.145), n, g, bis=0.003)
    cylindre("col-bas", 0.012, 0.05, (0, 0, -0.118), a, g)
    # Pince en C autour du tube
    pts = [(math.cos(t) * 0.040, 0, -0.178 + math.sin(t) * 0.040) for t in [math.radians(d) for d in range(80, 361, 14)]]
    o = tube("pince", pts, 0.013, n, g, False)
    pts = [(math.cos(t) * 0.040, 0, -0.178 + math.sin(t) * 0.040) for t in [math.radians(d) for d in range(5, 90, 14)]]
    tube("machoire", pts, 0.010, a, g, False)
    cylindre("vis-pince", 0.005, 0.10, (0.052, 0, -0.205), a, g)
    cylindre("molette-pince", 0.017, 0.030, (0.052, 0, -0.262), n, g, "z", 10, 0.003)
    return g


# ---- Personnes --------------------------------------------------------------------------
def collier(a):
    """Remplace la pince du bras par un collier serré sur le tube. Tube selon z, bras vers +x."""
    for o in list(a.children):
        if o.name.startswith(("pince", "machoire", "vis-pince", "molette-pince")):
            bpy.data.objects.remove(o)
    n, ac = mat("composite", "#1a1d20", 0.5, 0, 0.12), mat("inox", "#d8dbdb", 0.2, 1)
    g = vide("collier")

    def perce(o, r):
        """Le passage du tube, taillé dans la pièce."""
        c = cylindre("perce", r, 0.3, (0, 0, 0), n, g, bis=0.0001)
        c.hide_render = True
        k = o.modifiers.new("t", "BOOLEAN")
        k.operation, k.object, k.solver = "DIFFERENCE", c, "EXACT"

    perce(cylindre("manchon", 0.0245, 0.098, (0, 0, 0), mat("caoutchouc", "#0b0c0d", 0.8), g, bis=0.001), 0.0208)
    for q in (-1, 1):
        perce(boite("coque", (0.074, 0.0345, 0.084), (0.004, q * 0.0188, 0), n, g, 0.011), 0.0235)
        boite("oreille", (0.034, 0.0125, 0.052), (-0.047, q * 0.0085, 0), n, g, 0.004)
        cylindre("rondelle", 0.0115, 0.004, (-0.049, q * 0.0165, 0), ac, g, "y", 32)
    for z in (-0.026, 0.026):
        cylindre("vis-face", 0.0058, 0.006, (0.026, -0.0365, z), ac, g, "y", 6, 0.0008)
    cylindre("boulon", 0.0045, 0.060, (-0.049, 0, 0), ac, g, "y", 24)
    cylindre("tete-levier", 0.0105, 0.020, (-0.049, -0.027, 0), n, g, "y", 32, 0.002)
    tube("levier", [(-0.049, -0.029, 0), (-0.053, -0.032, -0.030), (-0.050, -0.034, -0.072)], 0.0062, n, g)
    sphere("bout", 0.0085, (-0.050, -0.034, -0.074), n, g, seg=24)
    boite("sabot", (0.036, 0.050, 0.056), (0.050, 0, 0), n, g, 0.010)
    return g


def humain(j, peau=0, chev=0, haut=None, bas=None, bonnet=None, visage=False, lunettes=False, long=False):
    """Figure simple à partir d'articulations : tete, cou, bassin, coudes, mains, genoux, pieds."""
    g = vide("humain")
    p = mat(f"peau{peau}", PEAUX[peau], 0.55, 0, 0.08)
    h = mat(f"chev{chev}", CHEVEUX[chev], 0.7, bosse=0.5, echelle=60)
    t = Vector(j["tete"])
    c, b = Vector(j["cou"]), Vector(j["bassin"])
    rot = j.get("rot", (0, 0, 0))
    k = vide("crane", g)
    poser(k, t, rot, 1.32)
    sphere("tete", 0.112, (0, 0, 0), p, k, (0.95, 0.96, 1.05), 40)
    if bonnet:
        m = mat("bonnet" + bonnet, bonnet, 0.35, 0, 0.4)
        sphere("bonnet", 0.118, (0, 0.012, 0.024), m, k, (0.93, 0.98, 1.03), 40)
    else:
        sphere("cheveux", 0.119, (0, 0.022, 0.026), h, k, (0.94, 0.95, 1.04), 40)
        if long:
            sphere("chignon", 0.055, (0, 0.10, 0.085), h, k)
    if visage:
        e = mat("trait", "#1d2524", 0.35, 0, 0.5)
        for s in (-1, 1):
            sphere("oreille", 0.022, (s * 0.103, 0.004, -0.012), p, k, (0.6, 1, 1.25), 16)
            if not lunettes:
                sphere("oeil", 0.011, (s * 0.038, -0.100, 0.002), e, k, (0.9, 0.5, 1.2), 16)
        sphere("nez", 0.015, (0, -0.110, -0.018), p, k, (0.9, 1, 1.15), 16)
        tube("bouche", [(-0.026, -0.098, -0.050), (0, -0.103, -0.056), (0.026, -0.098, -0.050)], 0.0035, e, k)
        if lunettes:
            v = mat("verre-noir", "#101418", 0.05, 0, 1)
            for s in (-1, 1):
                sphere("verre", 0.030, (s * 0.038, -0.095, 0.004), v, k, (1.05, 0.42, 0.78), 24)
                tube("branche", [(s * 0.066, -0.088, 0.008), (s * 0.104, 0.0, 0.006)], 0.004, v, k, False)
            tube("pont", [(-0.012, -0.108, 0.008), (0.012, -0.108, 0.008)], 0.004, v, k, False)
    # Torse
    H = mat("haut" + (haut or ""), haut, 0.75, bosse=0.1, echelle=200) if haut else p
    B = mat("bas" + (bas or MARINE), bas or MARINE, 0.6)
    tube("cou", [tuple(t * 0.55 + c * 0.45), tuple(c)], 0.046, p, g, False)
    ax = (c - b)
    lat = Vector(j.get("lat", (1, 0, 0))).normalized()
    ep = [c + lat * s * 0.155 - ax * 0.10 for s in (-1, 1)]
    ha = [b + lat * s * 0.085 for s in (-1, 1)]
    q = ax.to_track_quat("Z", "X" if abs(ax.normalized().y) > 0.9 else "Y")
    for nom, f, r, m, e in (("thorax", 0.70, 0.168, H, (1.10, 0.76, 1.12)), ("ventre", 0.36, 0.156, H, (1.05, 0.80, 1.15)), ("hanches", 0.03, 0.158, B, (1.10, 0.80, 0.95))):
        o = sphere(nom, r, tuple(b + ax * f), m, g, e, 32)
        o.rotation_mode = "QUATERNION"
        z = ax.normalized()
        x = (lat - z * lat.dot(z)).normalized()
        o.rotation_quaternion = Matrix((x, z.cross(x), z)).transposed().to_quaternion()
    for i, s in enumerate(("g", "d")):
        if "coude_" + s in j:
            co, ma = Vector(j["coude_" + s]), Vector(j["main_" + s])
            sphere("epaule", 0.066, tuple(ep[i]), H, g, seg=20)
            tube("bras", [tuple(ep[i]), tuple(co), tuple(ma)], 0.047, p, g, False)
            if haut:
                tube("manche", [tuple(ep[i]), tuple(ep[i] * 0.35 + co * 0.65)], 0.064, H, g, False)
            sphere("coude", 0.047, tuple(co), p, g, seg=16)
            sphere("main", 0.056, tuple(ma), p, g, (1, 1, 1.1), 16)
        if "genou_" + s in j:
            ge, pi = Vector(j["genou_" + s]), Vector(j["pied_" + s])
            tube("cuisse", [tuple(ha[i]), tuple(ge)], 0.080, p, g, False)
            tube("short", [tuple(ha[i]), tuple(ha[i] * 0.45 + ge * 0.55)], 0.096, B, g, False)
            sphere("genou", 0.072, tuple(ge), p, g, seg=16)
            tube("mollet", [tuple(ge), tuple(pi)], 0.064, p, g, False)
            sphere("pied", 0.070, tuple(pi + Vector((0, -0.05, 0) if j.get("chausse") else (0, 0, 0))), p, g, (0.9, 1.6 if j.get("chausse") else 1, 0.7 if j.get("chausse") else 1), 16)
    return g


def allonge(**k):
    return humain(dict(tete=(0, 0.78, 0.13), cou=(0, 0.60, 0.13), bassin=(0, 0.02, 0.12), rot=(-88, 0, 0), coude_g=(-0.33, 0.44, 0.05), main_g=(-0.28, 0.16, 0.05), coude_d=(0.32, 0.70, 0.06), main_d=(0.10, 0.92, 0.06),
        genou_g=(-0.11, -0.44, 0.10), pied_g=(-0.13, -0.86, 0.06), genou_d=(0.12, -0.36, 0.30), pied_d=(0.13, -0.66, 0.05)), **k)


def assis(**k):
    return humain(dict(tete=(0, -0.02, 0.80), cou=(0, 0.03, 0.62), bassin=(0, 0.14, 0.12), coude_g=(-0.27, 0.02, 0.36), main_g=(-0.16, -0.30, 0.40), coude_d=(0.27, 0.02, 0.36), main_d=(0.16, -0.30, 0.40),
        genou_g=(-0.13, -0.34, 0.42), pied_g=(-0.14, -0.62, 0.05), genou_d=(0.13, -0.34, 0.42), pied_d=(0.14, -0.62, 0.05)), **k)


def debout(marche=0.0, **k):
    return humain(dict(chausse=1, tete=(0, 0, 1.60), cou=(0, 0.01, 1.43), bassin=(0, 0, 0.90), coude_g=(-0.27, 0.05 + marche * 0.1, 1.12), main_g=(-0.25, -0.08 + marche * 0.2, 0.88), coude_d=(0.27, 0.05 - marche * 0.1, 1.12), main_d=(0.25, -0.08 - marche * 0.2, 0.88),
        genou_g=(-0.09, -0.02 - marche * 0.16, 0.48), pied_g=(-0.10, 0.02 - marche * 0.22, 0.05), genou_d=(0.09, -0.02 + marche * 0.12, 0.48), pied_d=(0.10, 0.02 + marche * 0.3, 0.06)), **k)


def sauveteur():
    """Assis sur la chaise, regard vers -Y (retourné vers le large dans la scène)."""
    g = humain(dict(tete=(0, -0.03, 0.74), cou=(0, 0.02, 0.56), bassin=(0, 0.08, 0.06), rot=(4, 0, 0), coude_g=(-0.28, -0.06, 0.28), main_g=(-0.15, -0.36, 0.16), coude_d=(0.28, -0.06, 0.28), main_d=(0.15, -0.36, 0.16),
        genou_g=(-0.13, -0.40, 0.08), chausse=1, pied_g=(-0.14, -0.46, -0.36), genou_d=(0.13, -0.40, 0.08), pied_d=(0.14, -0.46, -0.36)), peau=2, chev=3, haut=JAUNE, bas=ROUGE, visage=True, lunettes=True)
    r = mat("casq", ROUGE, 0.7, bosse=0.2, echelle=200)
    k = next(o for o in g.children if o.name.startswith("crane"))
    sphere("casquette", 0.124, (0, 0.012, 0.044), r, k, (0.95, 0.98, 0.86), 40)
    sphere("visiere", 0.085, (0, -0.125, 0.062), r, k, (1.0, 0.95, 0.10), 32)
    s = mat("sifflet-lien", BLANC, 0.6)
    tube("lien", [(-0.07, -0.02, 0.55), (-0.05, -0.115, 0.42), (0, -0.135, 0.34), (0.05, -0.115, 0.42), (0.07, -0.02, 0.55)], 0.005, s, g)
    sphere("sifflet", 0.02, (0, -0.142, 0.33), mat("sifflet", ORANGE, 0.3, 0, 0.6), g, (1.3, 0.8, 0.9), 16)
    return g


# ---- Plage ------------------------------------------------------------------------------
def chaise(parasol_=True):
    """Chaise haute : assise à 2,45 m. Le regard porte vers +Y."""
    g = vide("chaise")
    b = mat("tube-blanc", "#eef0ec", 0.35, 0, 0.4)
    w = mat("lame", "#d9a566", 0.6, bosse=0.25, echelle=18)
    H = 2.05
    haut = {(sx, sy): (sx * 0.50, sy * 0.45, H) for sx in (-1, 1) for sy in (-1, 1)}
    pied = {(sx, sy): (sx * 0.82, sy * 0.80, -0.1) for sx in (-1, 1) for sy in (-1, 1)}
    for k in haut:
        tube("pied", [pied[k], haut[k]], 0.032, b, g, False)
    for z in (0.62, 1.32):
        t = (z + 0.1) / (H + 0.1)
        c = {k: tuple(pied[k][i] * (1 - t) + haut[k][i] * t for i in range(3)) for k in haut}
        for a, d in (((-1, -1), (1, -1)), ((-1, -1), (-1, 1)), ((1, -1), (1, 1))) + ((((-1, 1), (1, 1)),) if z > 1 else ()):
            tube("traverse", [c[a], c[d]], 0.022, b, g, False)
    for i in range(6):
        z = 0.32 + i * 0.32
        y = -(0.80 - (z + 0.1) / (H + 0.1) * 0.35)
        cylindre("barreau", 0.017, 0.46, (0, y, z), b, g, "x", 20)
    for s in (-1, 1):
        tube("echelle", [(s * 0.23, -0.80, -0.1), (s * 0.23, -0.45, H)], 0.020, b, g, False)
    for i in range(8):
        boite("lame", (1.12, 0.125, 0.035), (0, -0.50 + i * 0.145, H + 0.03), w, g, 0.008)
    # Siège et dossier
    for i in range(4):
        boite("assise", (0.62, 0.105, 0.03), (0, -0.22 + i * 0.118, H + 0.43), w, g, 0.008)
    for i in range(4):
        boite("dossier", (0.62, 0.028, 0.105), (0, -0.30 - i * 0.022, H + 0.60 + i * 0.128), w, g, 0.008, (10, 0, 0))
    for s in (-1, 1):
        tube("montant", [(s * 0.29, -0.27, H + 0.04), (s * 0.29, -0.27, H + 0.44), (s * 0.29, -0.40, H + 1.06)], 0.020, b, g, False)
        tube("montant-av", [(s * 0.29, 0.13, H + 0.04), (s * 0.29, 0.13, H + 0.42)], 0.020, b, g, False)
        # Garde-corps sur lequel se pince le bras de la caméra
        tube("garde", [(s * 0.54, -0.48, H), (s * 0.54, -0.48, H + 0.74), (s * 0.54, 0.40, H + 0.74), (s * 0.54, 0.40, H)], 0.020, b, g, False)
    if parasol_:
        p = parasol(ROUGE, BLANC, 1.18, 2.02)
        p.parent = g
        poser(p, (-0.30, -0.36, H + 0.05), (-5, -7, 0))
    return g


def parasol(c1, c2=BLANC, r=1.0, h=2.0, pans=8):
    g = vide("parasol")
    cylindre("mat", 0.018, h + 0.1, (0, 0, h / 2), mat("mat-bois", "#e9e6dc", 0.5), g, seg=20)
    bm = bmesh.new()
    n = pans * 6
    rings = []
    for k in range(9):
        u = k / 8
        ring = []
        for i in range(n):
            a = i / n * TAU
            pan = abs(((i / 6) % 1) - 0.5) * 2
            rr = u * r * (1 - 0.045 * (1 - pan) * u)
            z = h + 0.30 * r * (1 - u ** 1.7) + 0.02 * pan * u
            ring.append(bm.verts.new((math.cos(a) * max(rr, 0.004), math.sin(a) * max(rr, 0.004), z)))
        rings.append(ring)
    bas = [bm.verts.new((v.co.x * 1.005, v.co.y * 1.005, v.co.z - 0.09 * r - 0.03 * r * math.cos(i / 6 * TAU))) for i, v in enumerate(rings[-1])]
    rings.append(bas)
    for k in range(9):
        for i in range(n):
            f = bm.faces.new((rings[k][i], rings[k + 1][i], rings[k + 1][(i + 1) % n], rings[k][(i + 1) % n]))
            f.material_index = (i // 6) % 2
    me = bpy.data.meshes.new("toile")
    bm.to_mesh(me)
    bm.free()
    for c in (c1, c2):
        m = mat("toile" + c, c, 0.8, bosse=0.08, echelle=300)
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Subsurface Weight"].default_value = 0.0
        me.materials.append(m)
    objet("toile", me, g)
    sphere("pomme", 0.035 * r, (0, 0, h + 0.33 * r), mat("mat-bois", "#e9e6dc", 0.5), g, seg=16)
    return g


def serviette(c1, c2, l=1.8, w=0.85, bandes=9, graine=0):
    bm = bmesh.new()
    nx, ny = 12, bandes * 3
    v = [[bm.verts.new((w * (i / nx - 0.5), l * (j / ny - 0.5), 0.022 + 0.018 * noise.noise(Vector((i * 0.3, j * 0.3, graine * 5))))) for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new((v[j][i], v[j][i + 1], v[j + 1][i + 1], v[j + 1][i]))
            f.material_index = (j // 3) % 2
    me = bpy.data.meshes.new("serviette")
    bm.to_mesh(me)
    bm.free()
    for c in (c1, c2):
        me.materials.append(mat("eponge" + c, c, 0.95, bosse=0.5, echelle=400))
    o = objet("serviette", me)
    o.modifiers.new("ep", "SOLIDIFY").thickness = 0.02
    return o


def drapeau(couleur="#22a355"):
    g = vide("drapeau")
    cylindre("mat", 0.03, 5.0, (0, 0, 2.5), mat("tube-blanc", "#eef0ec", 0.35, 0, 0.4), g, seg=20)
    bm = bmesh.new()
    nx, nz = 26, 12
    v = [[bm.verts.new((0.03 + i / nx * 1.25, 0.13 * math.sin(i / nx * 7.5) * (i / nx) ** 0.7, 4.9 - k / nz * 0.8 - 0.07 * (i / nx) ** 2)) for i in range(nx + 1)] for k in range(nz + 1)]
    for k in range(nz):
        for i in range(nx):
            bm.faces.new((v[k][i], v[k][i + 1], v[k + 1][i + 1], v[k + 1][i]))
    me = bpy.data.meshes.new("pavillon")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat("pavillon" + couleur, couleur, 0.7))
    objet("pavillon", me, g)
    return g


def sable(x0=-40, x1=40, y0=-60, y1=6):
    """Grain, ondulations et traces de pas près de la chaise ; sable mouillé au rivage."""
    bm = bmesh.new()
    nx, ny = 420, 360
    v = []
    for j in range(ny + 1):
        r = []
        w = j / ny
        y = y1 + (y0 - y1) * w ** 1.7
        for i in range(nx + 1):
            u = i / nx * 2 - 1
            x = (x0 + x1) / 2 + (x1 - x0) / 2 * (0.3 * u + 0.7 * u ** 3)
            sec = min(1, max(0, (-y - 1.2) / 2.5))
            z = (-0.035 * y - 0.09 * max(0, y + 0.5)) if y > -4 else 0.14 + 0.012 * (-y - 4)
            z += sec * (0.05 * noise.noise(Vector((x * 0.7, y * 0.7, 0))) + 0.045 * noise.fractal(Vector((x * 2.6, y * 2.6, 4)), 0.9, 2.1, 4))
            r.append(bm.verts.new((x, y, z)))
        v.append(r)
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((v[j][i], v[j][i + 1], v[j + 1][i + 1], v[j + 1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("sable")
    bm.to_mesh(me)
    bm.free()
    m = mat("sable", "#ecd3a4", 0.95)
    nt = m.node_tree
    n, l = nt.nodes, nt.links
    b = n["Principled BSDF"]
    tc = n.new("ShaderNodeNewGeometry")
    sx = n.new("ShaderNodeSeparateXYZ")
    l.new(tc.outputs["Position"], sx.inputs[0])
    big = n.new("ShaderNodeTexNoise")
    big.inputs["Scale"].default_value = 0.55
    l.new(tc.outputs["Position"], big.inputs["Vector"])
    ad = n.new("ShaderNodeMath")
    ad.operation = "MULTIPLY_ADD"
    ad.inputs[1].default_value = 1.6
    l.new(big.outputs["Fac"], ad.inputs[0])
    l.new(sx.outputs["Y"], ad.inputs[2])
    mr = n.new("ShaderNodeMapRange")
    mr.interpolation_type = "SMOOTHSTEP"
    mr.inputs["From Min"].default_value = -1.9
    mr.inputs["From Max"].default_value = -0.7
    l.new(ad.outputs[0], mr.inputs["Value"])
    gr = n.new("ShaderNodeTexNoise")
    gr.inputs["Scale"].default_value = 9
    gr.inputs["Detail"].default_value = 8
    l.new(tc.outputs["Position"], gr.inputs["Vector"])
    sec = n.new("ShaderNodeValToRGB")
    sec.color_ramp.elements[0].color, sec.color_ramp.elements[0].position = rgb("#e8c892"), 0.3
    sec.color_ramp.elements[1].color, sec.color_ramp.elements[1].position = rgb("#fff0cf"), 0.7
    l.new(gr.outputs["Fac"], sec.inputs["Fac"])
    mx = n.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    mx.inputs["B"].default_value = rgb("#b48d5c")
    l.new(mr.outputs["Result"], mx.inputs["Factor"])
    l.new(sec.outputs["Color"], mx.inputs["A"])
    l.new(mx.outputs["Result"], b.inputs["Base Color"])
    ro = n.new("ShaderNodeMapRange")
    ro.inputs["To Min"].default_value = 0.95
    ro.inputs["To Max"].default_value = 0.22
    l.new(mr.outputs["Result"], ro.inputs["Value"])
    l.new(ro.outputs["Result"], b.inputs["Roughness"])
    bp = n.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.35
    bp.inputs["Distance"].default_value = 0.02
    fin = n.new("ShaderNodeTexNoise")
    fin.inputs["Scale"].default_value = 60
    l.new(tc.outputs["Position"], fin.inputs["Vector"])
    l.new(fin.outputs["Fac"], bp.inputs["Height"])
    l.new(bp.outputs["Normal"], b.inputs["Normal"])
    me.materials.append(m)
    return objet("sable", me)


def onde(x, y, ph=0.0):
    """Hauteur de la mer : houle vers le rivage et clapot."""
    a = min(1, max(0, (y + 1.5) / 6))
    z = 0.10 * math.sin(y * 0.95 + 0.6 * math.sin(x * 0.13) + ph) + 0.045 * math.sin(y * 2.1 + x * 0.5 - ph * 1.4)
    z += 0.10 * noise.noise(Vector((x * 0.35, y * 0.6, 3)))
    z += 0.05 * noise.noise(Vector((x * 1.3, y * 1.9, 9)))
    return a * z / (1 + max(0, y - 8) / 22)


def mer(x0=-70, x1=70, y1=240, cou=("#a9ecdf", "#35c8c6", "#0b8fae", "#0a4f86")):
    bm = bmesh.new()
    nx, ny = 460, 520
    v = []
    for j in range(ny + 1):
        w = j / ny
        y = -2.4 + (y1 + 2.4) * (0.10 * w + 0.90 * w ** 3)
        r = []
        for i in range(nx + 1):
            u = i / nx * 2 - 1
            x = (x0 + x1) / 2 + (x1 - x0) / 2 * (0.4 * u + 0.6 * u ** 3) * (1 + y / 60)
            r.append(bm.verts.new((x, y, onde(x, y))))
        v.append(r)
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((v[j][i], v[j][i + 1], v[j + 1][i + 1], v[j + 1][i]))
    me = bpy.data.meshes.new("mer")
    bm.to_mesh(me)
    bm.free()
    m = mat("mer", cou[1], 0.09)
    nt = m.node_tree
    n, l = nt.nodes, nt.links
    b = n["Principled BSDF"]
    b.inputs["IOR"].default_value = 1.33
    geo = n.new("ShaderNodeNewGeometry")
    sx = n.new("ShaderNodeSeparateXYZ")
    l.new(geo.outputs["Position"], sx.inputs[0])

    def bruit(sc, det=4, etire=(1, 1, 1)):
        mp = n.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = etire
        t = n.new("ShaderNodeTexNoise")
        t.inputs["Scale"].default_value = sc
        t.inputs["Detail"].default_value = det
        l.new(geo.outputs["Position"], mp.inputs[0])
        l.new(mp.outputs[0], t.inputs["Vector"])
        return t.outputs["Fac"]

    def calc(op, a, c, d=None):
        k = n.new("ShaderNodeMath")
        k.operation = op
        for i, q in enumerate((a, c, d)):
            if q is None:
                continue
            if isinstance(q, (int, float)):
                k.inputs[i].default_value = q
            else:
                l.new(q, k.inputs[i])
        return k.outputs[0]

    def plage(v, a, c, d=0.0, e=1.0):
        k = n.new("ShaderNodeMapRange")
        k.interpolation_type = "SMOOTHSTEP"
        for nom, q in (("From Min", a), ("From Max", c), ("To Min", d), ("To Max", e)):
            k.inputs[nom].default_value = q
        l.new(v, k.inputs["Value"])
        return k.outputs["Result"]

    # Distance au rivage, ondulée : la couleur suit la profondeur
    dist = calc("ADD", sx.outputs["Y"], calc("MULTIPLY_ADD", bruit(0.16, 3, (1, 1.6, 1)), 9.0, -4.5))
    r = n.new("ShaderNodeValToRGB")
    e = r.color_ramp.elements
    e[0].color, e[0].position = rgb(cou[0]), 0.0
    e[1].color, e[1].position = rgb(cou[3]), 1.0
    for c, p in ((cou[1], 0.13), (cou[2], 0.42)):
        q = e.new(p)
        q.color = rgb(c)
    l.new(plage(dist, 0, 75), r.inputs["Fac"])
    # Écume : le ressac, deux crêtes, et quelques moutons
    d2 = calc("ADD", sx.outputs["Y"], calc("MULTIPLY_ADD", bruit(0.42, 5), 2.6, -1.3))
    det = bruit(5.5, 6)
    masque = None
    for c, larg, seuil in ((-0.35, 0.5, 0.36), (2.5, 0.62, 0.46), (6.4, 0.45, 0.53)):
        a = calc("SUBTRACT", 1.0, plage(calc("ABSOLUTE", calc("SUBTRACT", d2, c), 0), 0.0, larg))
        f = calc("MULTIPLY", a, plage(det, seuil, seuil + 0.10))
        masque = f if masque is None else calc("MAXIMUM", masque, f)
    mx = n.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    mx.inputs["B"].default_value = rgb("#fbffff")
    l.new(masque, mx.inputs["Factor"])
    l.new(r.outputs["Color"], mx.inputs["A"])
    l.new(mx.outputs["Result"], b.inputs["Base Color"])
    l.new(plage(masque, 0, 1, 0.09, 0.8), b.inputs["Roughness"])
    bp = n.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.55
    bp.inputs["Distance"].default_value = 0.06
    l.new(calc("ADD", bruit(2.6, 5, (1, 1.7, 1)), calc("MULTIPLY", masque, 0.8)), bp.inputs["Height"])
    l.new(bp.outputs["Normal"], b.inputs["Normal"])
    # Le bord se perd dans le sable mouillé
    tr = n.new("ShaderNodeBsdfTransparent")
    ms = n.new("ShaderNodeMixShader")
    l.new(calc("MAXIMUM", plage(d2, -0.75, 2.2, 0, 1), masque), ms.inputs["Fac"])
    l.new(tr.outputs[0], ms.inputs[1])
    l.new(b.outputs[0], ms.inputs[2])
    l.new(ms.outputs[0], n["Material Output"].inputs["Surface"])
    me.materials.append(m)
    return objet("mer", me)


def flotteurs(pts, pas=1.1):
    """Ligne de bouées jaunes qui délimite la baignade."""
    m, o = mat("flotteur", JAUNE, 0.35, 0, 0.6), mat("flotteur-o", ORANGE, 0.35, 0, 0.6)
    k = 0
    for (xa, ya), (xb, yb) in zip(pts, pts[1:]):
        L = math.hypot(xb - xa, yb - ya)
        for i in range(int(L / pas)):
            t = i * pas / L
            x, y = xa + (xb - xa) * t, ya + (yb - ya) * t
            gros = k % 6 == 0
            sphere("flotteur", 0.26 if gros else 0.12, (x, y, onde(x, y) + (0.10 if gros else 0.03)), o if gros else m, seg=20)
            k += 1


# ---- Dans l'eau -------------------------------------------------------------------------
def nageur(pose, peau=0, chev=0, haut=None, bonnet=None, long=False, visage=True):
    """Buste hors de l'eau (surface à z = 0), visage vers -Y."""
    k = dict(peau=peau, chev=chev, haut=haut, bonnet=bonnet, long=long, visage=visage)
    if pose == "debout":
        return humain(dict(tete=(0, -0.01, 0.42), cou=(0, 0.01, 0.24), bassin=(0, 0.02, -0.30), coude_g=(-0.33, -0.06, 0.02), main_g=(-0.38, -0.30, 0.03), coude_d=(0.33, -0.06, 0.02), main_d=(0.38, -0.28, 0.02)), **k)
    if pose == "salut":
        return humain(dict(tete=(0.01, -0.01, 0.42), cou=(0, 0.01, 0.24), bassin=(0, 0.02, -0.30), coude_g=(-0.36, 0.0, 0.30), main_g=(-0.33, -0.05, 0.62), coude_d=(0.33, -0.06, 0.02), main_d=(0.38, -0.28, 0.02)), **k)
    if pose == "crawl":
        return humain(dict(tete=(-0.62, 0, 0.07), cou=(-0.44, 0, 0.04), bassin=(0.10, 0, 0.0), lat=(0, 1, 0), rot=(20, 62, 0), coude_g=(-0.52, -0.30, 0.36), main_g=(-0.90, -0.26, 0.12), coude_d=(-0.70, 0.22, -0.05), main_d=(-1.0, 0.2, -0.05), genou_g=(0.52, -0.08, -0.01), pied_g=(0.92, -0.09, 0.05), genou_d=(0.52, 0.08, -0.04), pied_d=(0.92, 0.09, -0.02)), **k)
    if pose == "planche":
        return humain(dict(tete=(-0.62, 0, 0.05), cou=(-0.44, 0, 0.02), bassin=(0.10, 0, -0.03), lat=(0, 1, 0), rot=(-80, 0, 90), coude_g=(-0.52, -0.42, 0.0), main_g=(-0.66, -0.70, 0.02), coude_d=(-0.52, 0.42, 0.0), main_d=(-0.66, 0.70, 0.02), genou_g=(0.52, -0.16, 0.03), pied_g=(0.92, -0.22, 0.05), genou_d=(0.52, 0.16, 0.03), pied_d=(0.92, 0.22, 0.05)), **k)
    if pose == "detresse":
        # Tête renversée, bouche au ras de l'eau, bras qui appuient sur la surface
        return humain(dict(tete=(0, 0.02, 0.09), cou=(0, 0.02, -0.08), bassin=(0, 0.05, -0.62), rot=(-38, 0, 6), coude_g=(-0.34, -0.02, 0.10), main_g=(-0.46, -0.10, 0.30), coude_d=(0.36, -0.04, 0.02), main_d=(0.52, -0.16, 0.10)), **k)
    raise ValueError(pose)


def anneau_gonflable(c1, c2, r=0.40, e=0.13):
    bm = bmesh.new()
    n, q = 64, 20
    v = [[bm.verts.new(((r + math.cos(b / q * TAU) * e) * math.cos(a / n * TAU), (r + math.cos(b / q * TAU) * e) * math.sin(a / n * TAU), math.sin(b / q * TAU) * e)) for b in range(q)] for a in range(n)]
    for a in range(n):
        for b in range(q):
            f = bm.faces.new((v[a][b], v[(a + 1) % n][b], v[(a + 1) % n][(b + 1) % q], v[a][(b + 1) % q]))
            f.material_index = (a // 8) % 2
    me = bpy.data.meshes.new("gonflable")
    bm.to_mesh(me)
    bm.free()
    for c in (c1, c2):
        me.materials.append(mat("pvc" + c, c, 0.2, 0, 0.8))
    return objet("gonflable", me)


def remous(r=0.5, graine=0):
    """Anneau d'écume, autour d'un corps dans l'eau."""
    bm = bmesh.new()
    n, q = 72, 8
    v = []
    for a in range(n):
        t = a / n * TAU
        k = noise.noise(Vector((math.cos(t) * 2.1, math.sin(t) * 2.1, graine * 3.7)))
        v.append([bm.verts.new((math.cos(t) * r * (0.72 + 0.5 * b / q + 0.22 * k), math.sin(t) * r * (0.72 + 0.5 * b / q + 0.22 * k), 0.012)) for b in range(q + 1)])
    for a in range(n):
        for b in range(q):
            bm.faces.new((v[a][b], v[(a + 1) % n][b], v[(a + 1) % n][b + 1], v[a][b + 1]))
    me = bpy.data.meshes.new("remous")
    bm.to_mesh(me)
    bm.free()
    m = bpy.data.materials.get("remous")
    if not m:
        m = mat("remous", "#ffffff", 0.9)
        nt = m.node_tree
        nn, l = nt.nodes, nt.links
        geo = nn.new("ShaderNodeNewGeometry")
        t = nn.new("ShaderNodeTexNoise")
        t.inputs["Scale"].default_value = 9
        t.inputs["Detail"].default_value = 5
        l.new(geo.outputs["Position"], t.inputs["Vector"])
        mr = nn.new("ShaderNodeMapRange")
        mr.inputs["From Min"].default_value = 0.47
        mr.inputs["From Max"].default_value = 0.60
        mr.inputs["To Max"].default_value = 0.85
        l.new(t.outputs["Fac"], mr.inputs["Value"])
        l.new(mr.outputs["Result"], nn["Principled BSDF"].inputs["Alpha"])
    me.materials.append(m)
    return objet("remous", me)


def jour(expo=-0.15, elev=46, azim=130, soleil=4.2, haut="#0f66d0", bas="#a9dcf7"):
    """Grand soleil de côté, ciel franc, couleurs d'affiche."""
    o = lumiere(soleil, elev=elev, azim=azim, chaud="#fff0d6", ciel=0.85, haut=haut, bas=bas, angle=0.9)
    v = bpy.context.scene.view_settings
    v.view_transform = "Standard"
    v.look = "None"
    v.exposure = expo
    return o


# ---- La scène complète ------------------------------------------------------------------
CH = Vector((0, -6, 0.17))  # pied de la chaise
BOUEE = Vector((0.62, -5.25, 3.34))  # centre de la bouée-caméra
CAP = math.radians(-34)  # la bouée regarde le large, un peu vers la droite

BAIGNEURS = [  # pose, x, y, orientation (0 = face à la plage), options
    ("debout", -7.5, 5.2, 10, dict(peau=0, chev=1, haut=ROUGE, long=True)), ("debout", -6.3, 5.5, -50, dict(peau=4, chev=0)),
    ("salut", 2.6, 7.2, 15, dict(peau=3, chev=3, haut=JAUNE)), ("debout", 4.2, 6.4, 60, dict(peau=2, chev=0)), ("debout", 5.2, 6.9, -70, dict(peau=0, chev=2, haut=TURQUOISE, long=True)),
    ("crawl", -3.2, 11.6, 0, dict(peau=1, bonnet=ROUGE)), ("crawl", 8.6, 14.5, 180, dict(peau=0, bonnet=JAUNE)), ("planche", -9.8, 11.0, 30, dict(peau=5, chev=3, haut=ORANGE)),
    ("anneau", -1.0, 8.4, 0, dict(peau=1, chev=2)), ("anneau", 11.5, 9.2, 30, dict(peau=3, chev=3)), ("debout", -13.5, 8.0, 30, dict(peau=2, chev=3, haut=MARINE)),
    ("debout", 14.8, 6.6, -30, dict(peau=4, chev=4)), ("salut", -4.6, 15.8, -15, dict(peau=0, chev=4, haut=ORANGE)), ("crawl", 2.0, 18.4, 0, dict(peau=2, bonnet=BLANC)),
    ("debout", 6.6, 19.6, 20, dict(peau=1, chev=1)), ("debout", -11.0, 17.5, 0, dict(peau=3, chev=0, haut=JAUNE)), ("planche", 13.2, 18.0, 160, dict(peau=0, chev=1, haut=ROUGE)),
    ("debout", 0.6, 13.6, -25, dict(peau=5, chev=3)), ("crawl", -15.0, 21.0, 180, dict(peau=4, bonnet=ORANGE)), ("debout", 17.5, 12.6, 40, dict(peau=2, chev=0, haut=TURQUOISE)),
]


def baigneur(pose, options, graine=0, eau=True):
    g = vide("baigneur")
    if pose == "anneau":
        c = ((ROUGE, BLANC), (JAUNE, BLANC), (MARINE, BLANC))[graine % 3]
        a = anneau_gonflable(*c)
        a.parent = g
        a.location.z = 0.06
        n = nageur("debout", **options)
        n.location.z = 0.02
    else:
        n = nageur(pose, **options)
        if pose in ("crawl", "planche"):
            n.location.z = 0.03
    n.parent = g
    if eau:
        r = remous(0.72 if pose in ("crawl", "planche") else 0.56, graine)
        r.parent = g
        r.location.z = 0.03
    return g


def baigneurs(liste=BAIGNEURS):
    for i, (pose, x, y, a, o) in enumerate(liste):
        g = baigneur(pose, o, i)
        g.location = (x, y, onde(x, y) - 0.02)
        g.rotation_euler.z = math.radians(a)


def poste(sauv=True, camera_=True):
    """Chaise, sauveteur, bras et bouée-caméra en place."""
    c = chaise()
    c.location = CH
    if sauv:
        l = sauveteur()
        l.rotation_euler.z = math.pi - 0.12
        l.location = CH + Vector((0, -0.02, 2.05 + 0.50))
    b = bouee(1.25)
    cordelette(b)
    b.location = BOUEE
    b.rotation_euler = (math.radians(-4), 0, math.pi + CAP)
    # Le bras relie le garde-corps au dos de la bouée
    av = Vector((-math.sin(CAP), math.cos(CAP), 0))
    bas_, haut_ = Vector((0.54, -5.62, 2.96)), BOUEE - av * 0.060 - Vector((0, 0, 0.12))
    d = haut_ - bas_
    e = d.length / 0.329
    a = bras()
    a.scale = (e,) * 3
    a.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    a.location = bas_ + d.normalized() * 0.178 * e
    return b


def estivants(graine=4, n=30, zone=((-24, 24), (-16, -2.6)), vides=()):
    rnd = random.Random(graine)
    couples = [(ROUGE, BLANC), (JAUNE, BLANC), (MARINE, BLANC), (TURQUOISE, BLANC), (ORANGE, "#ffe3c9")]
    pris = [(0, -6, 3.6), (2.6, -4, 2.6)] + list(vides)
    k = 0
    for _ in range(900):
        if k >= n:
            break
        x, y = rnd.uniform(*zone[0]), rnd.uniform(*zone[1])
        if any(math.hypot(x - a, y - b) < r for a, b, r in pris):
            continue
        pris.append((x, y, 2.5))
        z = 0.15 + 0.012 * max(0, -y - 4)
        c = couples[k % 5]
        incl = rnd.uniform(-9, 9)
        poser(parasol(*c, r=1.05, h=1.85), (x, y, z - 0.05), (incl, rnd.uniform(-9, 9), rnd.uniform(0, 90)))
        for s in ((-1, 1) if rnd.random() < 0.55 else (1,)):
            a = rnd.uniform(-14, 14)
            px, py = x + s * 0.62, y + 0.55
            poser(serviette(*rnd.choice(couples), graine=k), (px, py, z + 0.01), (0, 0, a))
            o = dict(peau=rnd.randrange(6), chev=rnd.randrange(6), haut=rnd.choice((None, None, ROUGE, TURQUOISE, JAUNE)), bas=rnd.choice((MARINE, ROUGE, TURQUOISE, ORANGE)), long=rnd.random() < 0.4)
            t = rnd.random()
            if t < 0.5:
                poser(allonge(**o), (px, py - 0.05, z + 0.03), (0, 0, a + (180 if rnd.random() < 0.5 else 0)))
            elif t < 0.85:
                poser(assis(**o), (px, py, z + 0.03), (0, 0, 180 + a))
        k += 1
    for i, (x, y, a) in enumerate(((-5.6, -1.6, 90), (-4.7, -1.9, 95), (7.4, -1.4, -80), (12.5, -1.8, 100), (-12.4, -1.3, 170), (3.9, 0.9, 190))):
        poser(debout(1 if i < 4 else 0, peau=i, chev=(i * 3 + 1) % 5, bas=(ROUGE, TURQUOISE, MARINE)[i % 3], haut=(None, JAUNE, None)[i % 3], long=i % 2 == 1), (x, y, 0.03 if y < 0 else -0.25), (0, 0, a))


ZONE = [(-20, 2.5), (-18.5, 24), (18.5, 24), (20, 2.5)]


def plage(baign=True, **k):
    sable()
    mer()
    estivants(**k)
    flotteurs(ZONE)
    d = drapeau()
    d.location = (-3.4, -4.6, 0)
    d.rotation_euler.z = math.radians(160)
    if baign:
        baigneurs()
