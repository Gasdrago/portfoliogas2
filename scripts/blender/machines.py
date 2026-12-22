"""Machines agricoles. Avant vers +y, sol à z = 0, mètres."""
from base import *

BLEU, CREME, NUIT, JAUNE, ROUGE = "#1f63c4", "#f3eee0", "#14201f", "#ffc21f", "#d8432b"


def matieres(peinture=BLEU):
    return dict(
        p=mat("peinture" + peinture, peinture, 0.32, vernis=0.9),
        c=mat("creme", CREME, 0.38, vernis=0.6),
        n=mat("noir", "#1b1d1e", 0.55, bosse=0.08, echelle=200),
        a=mat("acier", "#8d9696", 0.35, 0.9),
        j=mat("jaune", JAUNE, 0.35, vernis=0.6),
        r=mat("rouge", ROUGE, 0.35, vernis=0.7),
        v=verre(),
        phare=mat("phare", "#fff4d6", 0.2, emission=1.6),
        feu=mat("feu", "#ff7a1a", 0.3, emission=1.2),
    )


def verre():
    m = bpy.data.materials.get("verre")
    if m:
        return m
    m = mat("verre", "#7fb0b4", 0.05)
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Alpha"].default_value = 0.34
    b.inputs["Specular IOR Level"].default_value = 0.9
    return m


def optique(g, pos, r):
    """Objectif : bagues concentriques, puis lentille bleutée bombée."""
    M = matieres()
    x, y, z = pos
    for i, (k, d, m) in enumerate(((1.0, 0.0, M["a"]), (0.90, 0.004, M["n"]), (0.80, 0.006, mat("bague-sombre", "#2a2f33", 0.25, 0.8)), (0.72, 0.008, M["n"]))):
        cylindre("objectif", r * k, 0.012, (x, y + d, z), m, g, "y", 64, 0.0015)
    v = mat("lentille", "#0a1c46", 0.02, vernis=1)
    b = v.node_tree.nodes["Principled BSDF"]
    b.inputs["Thin Film Thickness"].default_value = 420
    b.inputs["Specular IOR Level"].default_value = 1
    sphere("lentille", r * 0.66, (x, y + 0.006, z), v, g, (1, 0.42, 1), 48)


def boitier_camera(g, pos, ech=1.0):
    """Le capteur optique : boîtier jaune, objectif, bague lumineuse."""
    M = matieres()
    c = vide("camera", g)
    c.location = pos
    c.scale = (ech,) * 3
    boite("cam-corps", (0.30, 0.20, 0.22), (0, 0, 0), M["j"], c, 0.035)
    boite("cam-casquette", (0.33, 0.30, 0.03), (0, 0.045, 0.112), M["n"], c, 0.012)
    cylindre("cam-bague", 0.082, 0.07, (0, 0.115, 0), M["n"], c, "y", 48, 0.012)
    optique(c, (0, 0.150, 0), 0.066)
    sphere("cam-led", 0.012, (0.115, 0.101, 0.07), mat("led", "#35ff7a", 0.3, emission=8), c)
    return c


def tracteur(peinture=BLEU, optique=True):
    M = matieres(peinture)
    g = vide("tracteur")
    p, n, a = M["p"], M["n"], M["a"]
    # Roues
    for s in (-1, 1):
        roue("arr", 0.86, 0.52, (s * 0.92, -0.75, 0.86), g)
        roue("av", 0.56, 0.36, (s * 0.80, 1.38, 0.56), g, crampons=15)
        # Garde-boue arrière : arc au-dessus de la roue
        seg = 14
        bm = bmesh.new()
        prec = None
        for i in range(seg + 1):
            an = math.radians(22 + 136 * i / seg)
            q = [bm.verts.new((s * x, -0.75 + math.cos(an) * 1.0, 0.86 + math.sin(an) * 1.0)) for x in (0.52, 1.17)]
            if prec:
                bm.faces.new((prec[0], prec[1], q[1], q[0]))
            prec = q
        me = bpy.data.meshes.new("garde-boue")
        bm.to_mesh(me)
        bm.free()
        me.materials.append(p)
        o = objet("garde-boue", me, g)
        so = o.modifiers.new("ep", "SOLIDIFY")
        so.thickness = 0.045
        so.offset = 0
        biseau(o, 0.018, 2)
        cylindre("essieu", 0.09, 0.5, (s * 0.55, -0.75, 0.86), n, g, "x")
        cylindre("essieu-av", 0.055, 0.6, (s * 0.42, 1.38, 0.56), n, g, "x")
    # Châssis et capot
    boite("chassis", (0.44, 2.7, 0.34), (0, 0.45, 0.80), n, g, 0.04)
    boite("capot-bas", (0.66, 1.62, 0.34), (0, 1.10, 1.09), n, g, 0.05)
    boite("capot", (0.76, 1.72, 0.40), (0, 1.10, 1.42), p, g, 0.10, effile=(0.84, 0.95, -0.03))
    boite("capot-nez", (0.72, 0.16, 0.62), (0, 1.99, 1.24), p, g, 0.07, effile=(0.86, 1, -0.05))
    boite("bande", (0.10, 1.40, 0.02), (0, 1.02, 1.625), M["c"], g, 0.008)
    # Calandre : lames
    for i in range(7):
        boite("lame", (0.46, 0.03, 0.022), (0, 2.075, 1.02 + i * 0.058), n, g, 0.006)
    for s in (-1, 1):
        boite("phare", (0.13, 0.05, 0.09), (s * 0.26, 2.052, 1.45), M["phare"], g, 0.02)
        for i in range(5):
            boite("ouie", (0.015, 0.055, 0.17), (s * 0.372, 0.72 + i * 0.12, 1.36), n, g, 0.005, rot=(18, 0, 0))
        boite("marchepied", (0.24, 0.34, 0.04), (s * 0.62, 0.36, 0.62), n, g, 0.012)
        boite("marchepied", (0.24, 0.30, 0.04), (s * 0.58, 0.34, 0.90), n, g, 0.012)
    # Masse avant
    boite("masse", (0.52, 0.20, 0.26), (0, 2.16, 0.80), n, g, 0.03)
    # Cabine : plancher, montants, toit, vitres
    boite("plancher", (1.12, 1.14, 0.16), (0, -0.46, 1.16), n, g, 0.03)
    bas, haut, zt = 1.22, 1.10, 2.52
    coins = []
    for sx in (-1, 1):
        for y0, y1 in ((0.08, -0.02), (-1.00, -0.92)):
            b0, h0 = (sx * bas * 0.45, y0, 1.22), (sx * haut * 0.45, y1, zt)
            coins.append((b0, h0))
            tube("montant", [b0, h0], 0.036, n, g, False)
        tube("bas-porte", [(sx * bas * 0.45, 0.08, 1.24), (sx * bas * 0.45, -1.0, 1.24)], 0.03, n, g, False)
    ver = M["v"]

    def vitre(q):
        me = bpy.data.meshes.new("vitre")
        me.from_pydata(q, [], [(0, 1, 2, 3)])
        me.materials.append(ver)
        objet("vitre", me, g, lisse=False)

    (a0, a1), (b0, b1), (c0, c1), (d0, d1) = coins
    vitre([a0, a1, c1, c0])
    vitre([b0, b1, d1, d0])
    vitre([a0, a1, b1, b0])
    vitre([c0, c1, d1, d0])
    boite("toit", (1.22, 1.26, 0.13), (0, -0.46, zt + 0.06), M["c"], g, 0.055)
    boite("toit-bord", (1.10, 1.14, 0.06), (0, -0.46, zt - 0.015), n, g, 0.02)
    for s in (-1, 1):
        boite("projo", (0.17, 0.05, 0.08), (s * 0.40, 0.19, zt + 0.045), M["phare"], g, 0.015)
        # Rétroviseurs
        tube("bras-retro", [(s * 0.52, 0.03, 2.2), (s * 0.80, 0.12, 2.16)], 0.014, n, g)
        boite("retro", (0.13, 0.04, 0.27), (s * 0.84, 0.12, 2.05), n, g, 0.02)
    cylindre("gyro", 0.055, 0.12, (0.42, -0.85, zt + 0.18), M["feu"], g)
    # Poste de conduite
    boite("siege", (0.46, 0.44, 0.14), (0, -0.66, 1.42), n, g, 0.05)
    boite("dossier", (0.46, 0.12, 0.60), (0, -0.88, 1.74), n, g, 0.05, rot=(8, 0, 0))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.19, minor_radius=0.016, location=(0, -0.24, 1.72), rotation=(math.radians(28), 0, 0))
    v = bpy.context.object
    v.parent = g
    v.data.materials.append(n)
    tube("colonne", [(0, -0.05, 1.25), (0, -0.24, 1.72)], 0.03, n, g, False)
    # Échappement
    cylindre("pot", 0.052, 0.62, (0.43, 0.42, 1.78), n, g, bis=0.01)
    tube("echap", [(0.43, 0.42, 2.05), (0.43, 0.42, 2.28), (0.43, 0.33, 2.38)], 0.032, a, g)
    # Attelage arrière
    for s in (-1, 1):
        tube("bras", [(s * 0.26, -1.0, 0.78), (s * 0.36, -1.75, 0.55)], 0.036, n, g, False)
    if optique:
        tube("mat-cam", [(0, 1.92, 1.56), (0, 2.06, 1.84)], 0.03, n, g, False)
        boitier_camera(g, (0, 2.12, 1.92), 1.15)
    return g


def desherbeur():
    M = matieres()
    g = vide("desherbeur")
    for sx in (-1, 1):
        for y in (-0.62, 0.62):
            roue("r", 0.34, 0.20, (sx * 0.72, y, 0.34), g, jante=CREME, crampons=14)
            boite("jambe", (0.12, 0.16, 0.62), (sx * 0.58, y, 0.62), M["n"], g, 0.03)
        boite("longeron", (0.14, 1.56, 0.13), (sx * 0.54, 0, 0.92), M["n"], g, 0.03)
    boite("coque", (1.10, 1.52, 0.34), (0, 0, 1.12), M["c"], g, 0.13, effile=(0.86, 0.88, 0))
    boite("liseré", (1.12, 1.54, 0.045), (0, 0, 1.00), M["j"], g, 0.02)
    # Panneau solaire
    pan = mat("cellule", "#0d2350", 0.12, vernis=1)
    boite("cadre", (0.80, 1.06, 0.035), (0, -0.06, 1.305), M["a"], g, 0.01)
    for i in range(4):
        for j in range(6):
            boite("cellule", (0.183, 0.162, 0.012), (-0.285 + i * 0.19, -0.48 + j * 0.169, 1.326), pan, g, 0.004)
    # Tête : deux yeux optiques et barre lumineuse
    boite("face", (0.62, 0.10, 0.17), (0, 0.735, 1.11), M["n"], g, 0.045)
    for s in (-1, 1):
        optique(g, (s * 0.18, 0.79, 1.11), 0.058)
    boite("led", (0.14, 0.02, 0.018), (0, 0.79, 1.11), mat("led", "#35ff7a", 0.3, emission=8), g, 0.004)
    cylindre("arret", 0.05, 0.05, (0, -0.70, 1.31), M["r"], g, bis=0.012)
    cylindre("antenne", 0.055, 0.05, (0.36, 0.60, 1.32), M["c"], g, bis=0.015)
    # Outils de binage
    boite("barre", (1.06, 0.07, 0.07), (0, -0.12, 0.62), M["a"], g, 0.012)
    for x in (-0.33, -0.2, 0.2, 0.33):
        tube("dent", [(x, -0.12, 0.60), (x, -0.20, 0.32), (x, -0.06, 0.08)], 0.016, M["a"], g)
        boite("soc", (0.11, 0.15, 0.018), (x, -0.02, 0.045), M["a"], g, 0.006, rot=(-14, 0, 0))
    return g


def enjambeur():
    M = matieres()
    g = vide("enjambeur")
    for s in (-1, 1):
        boite("ponton", (0.34, 1.72, 0.46), (s * 0.62, 0, 0.62), M["r"], g, 0.12, effile=(0.9, 0.86, 0))
        for y in (-0.60, 0.60):
            roue("r", 0.36, 0.24, (s * 0.62, y, 0.36), g, jante=CREME, crampons=14)
        boite("jambe", (0.20, 0.52, 1.12), (s * 0.60, 0, 1.28), M["r"], g, 0.07)
        boite("bande", (0.012, 0.30, 0.55), (s * 0.708, 0, 1.30), M["c"], g, 0.004)
        for y in (0.80,):
            boite("phare", (0.13, 0.04, 0.06), (s * 0.62, y, 0.72), M["phare"], g, 0.015)
    boite("pont", (1.48, 0.62, 0.24), (0, 0, 1.92), M["c"], g, 0.09)
    boite("dos", (0.74, 0.42, 0.06), (0, 0, 2.06), M["n"], g, 0.02)
    boitier_camera(g, (0, 0.36, 1.95), 0.95)
    cylindre("antenne", 0.075, 0.07, (0, -0.02, 2.13), M["c"], g, bis=0.02)
    cylindre("gyro", 0.045, 0.10, (0.58, -0.1, 2.09), M["feu"], g)
    return g


def capteur():
    M = matieres()
    g = vide("capteur")
    cylindre("tige", 0.018, 0.62, (0, 0, 0.27), M["a"], g, bis=0.004)
    cylindre("col", 0.052, 0.05, (0, 0, 0.58), M["n"], g, bis=0.012)
    boite("tete", (0.27, 0.27, 0.115), (0, 0, 0.66), M["c"], g, 0.045)
    boite("joint", (0.275, 0.275, 0.018), (0, 0, 0.645), M["j"], g, 0.008)
    pan = mat("cellule", "#0d2350", 0.12, vernis=1)
    for i in range(2):
        for j in range(2):
            boite("cellule", (0.088, 0.088, 0.008), (-0.047 + i * 0.094, -0.047 + j * 0.094, 0.72), pan, g, 0.004)
    tube("antenne", [(0.10, 0.10, 0.70), (0.10, 0.10, 0.93)], 0.008, M["n"], g, False)
    sphere("led", 0.011, (0, -0.136, 0.675), mat("led", "#35ff7a", 0.3, emission=8), g)
    return g


def station():
    M = matieres()
    g = vide("station")
    cylindre("mat", 0.028, 1.9, (0, 0, 0.95), M["a"], g, bis=0.006)
    for k in range(3):
        an = k / 3 * TAU + 0.4
        tube("pied", [(0, 0, 0.62), (math.cos(an) * 0.52, math.sin(an) * 0.52, 0)], 0.016, M["a"], g, False)
    # Abri à lamelles
    for i in range(7):
        cylindre("lamelle", 0.115, 0.018, (0.0, 0, 1.18 + i * 0.038), M["c"], g, bis=0.008, r2=0.095)
    cylindre("pluvio", 0.10, 0.20, (0.30, 0, 1.62), M["c"], g, bis=0.01)
    cylindre("pluvio-in", 0.088, 0.02, (0.30, 0, 1.722), M["n"], g, bis=0.004)
    tube("bras", [(-0.34, 0, 1.52), (0.34, 0, 1.52)], 0.016, M["a"], g, False)
    # Anémomètre
    cylindre("axe", 0.02, 0.16, (0, 0, 1.96), M["n"], g, bis=0.005)
    for k in range(3):
        an = k / 3 * TAU
        q = (math.cos(an) * 0.17, math.sin(an) * 0.17, 2.0)
        tube("rayon", [(0, 0, 2.0), q], 0.007, M["a"], g, False)
        sphere("coupelle", 0.052, q, M["r"], g, (1, 1, 1))
    # Girouette
    cylindre("axe2", 0.012, 0.2, (-0.34, 0, 1.62), M["n"], g, bis=0.003)
    tube("fleche", [(-0.34, -0.17, 1.72), (-0.34, 0.17, 1.72)], 0.009, M["a"], g, False)
    boite("empennage", (0.008, 0.11, 0.10), (-0.34, -0.17, 1.72), M["j"], g, 0.003)
    # Panneau
    pan = mat("cellule", "#0d2350", 0.12, vernis=1)
    boite("panneau", (0.34, 0.26, 0.018), (0, -0.16, 0.92), M["a"], g, 0.006, rot=(48, 0, 0))
    boite("panneau-c", (0.31, 0.23, 0.012), (0, -0.172, 0.931), pan, g, 0.004, rot=(48, 0, 0))
    return g


def irrigation(l=6.0):
    M = matieres()
    g = vide("irrigation")
    a, b = M["a"], M["p"]
    galva = mat("galva", "#b9c2c1", 0.42, 0.75)
    z = 1.75
    tube("conduite", [(-l / 2, 0, z), (l / 2, 0, z)], 0.075, galva, g, False)
    n = int(l / 0.75)
    for s in (-1, 1):
        tube("membrure", [(-l / 2, s * 0.24, z - 0.42), (l / 2, s * 0.24, z - 0.42)], 0.022, galva, g, False)
        for i in range(n):
            x0 = -l / 2 + i * l / n
            tube("treillis", [(x0, 0, z), (x0 + l / n / 2, s * 0.24, z - 0.42), (x0 + l / n, 0, z)], 0.014, galva, g, False)
    for i in range(n + 1):
        x = -l / 2 + i * l / n
        tube("trav", [(x, -0.24, z - 0.42), (x, 0.24, z - 0.42)], 0.012, galva, g, False)
        tube("descente", [(x, 0, z), (x, 0.10, z + 0.08), (x, 0.16, z - 0.2), (x, 0.16, 0.92)], 0.012, M["n"], g)
        cylindre("buse", 0.032, 0.07, (x, 0.16, 0.90), b, g, bis=0.008, r2=0.018)
    for x in (-l / 2 + 0.2, l / 2 - 0.2):
        for y in (-0.72, 0.72):
            roue("r", 0.40, 0.22, (x, y, 0.40), g, jante="#c9cfcd", crampons=14)
            tube("montant", [(x, y, 0.42), (x, 0, z)], 0.032, galva, g, False)
        boite("coffret", (0.24, 0.34, 0.30), (x, 0, 0.72), b, g, 0.04)
        tube("base", [(x, -0.72, 0.42), (x, 0.72, 0.42)], 0.03, galva, g, False)
    return g


def eau(l=6.0, n=900, graine=1):
    """Gouttes sous les buses."""
    rnd = random.Random(graine)
    m = mat("eau", "#d8f1ff", 0.02)
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Transmission Weight"].default_value = 0.9
    b.inputs["Emission Color"].default_value = rgb("#cfeaff")
    b.inputs["Emission Strength"].default_value = 0.25
    bm = bmesh.new()
    k = int(l / 0.75)
    for i in range(n):
        x = -l / 2 + rnd.randrange(k + 1) * l / k
        t = rnd.random() ** 0.7
        r = 0.04 + 0.34 * t
        a = rnd.random() * TAU
        rr = r * math.sqrt(rnd.random())
        M = Matrix.Translation((x + math.cos(a) * rr, 0.16 + math.sin(a) * rr, 0.88 - 0.8 * t)) @ Matrix.Diagonal((0.0045, 0.0045, 0.011 + 0.012 * t, 1))
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1, matrix=M)
    me = bpy.data.meshes.new("eau")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    return objet("eau", me)


def vache(graine=0, collier=False, tete_basse=True):
    """Prim'Holstein : volumes en métaballes, robe tachée, boucles d'oreilles jaunes."""
    mb = bpy.data.metaballs.new("vache")
    mb.resolution = mb.render_resolution = 0.035
    mb.threshold = 0.35
    tmp = bpy.data.objects.new("vache-mb", mb)
    bpy.context.scene.collection.objects.link(tmp)

    def b(x, y, z, sx, sy, sz):
        e = mb.elements.new(type="ELLIPSOID")
        e.co = (x, y, z)
        e.radius = 1.0
        e.size_x, e.size_y, e.size_z = sx, sy, sz

    zt, yt = (0.42, 1.40) if tete_basse else (1.52, 1.50)
    b(0, -0.42, 1.10, 0.54, 0.56, 0.46)
    b(0, 0.05, 1.02, 0.62, 0.66, 0.52)
    b(0, 0.55, 1.10, 0.46, 0.50, 0.48)
    b(0, -0.78, 1.18, 0.44, 0.28, 0.34)
    for s in (-1, 1):
        b(s * 0.17, -0.72, 0.98, 0.17, 0.26, 0.40)
        b(s * 0.17, 0.62, 0.92, 0.15, 0.20, 0.36)
    for i in range(6):
        t = i / 5
        b(0, 0.80 + (yt - 0.95) * t, 1.22 + (zt - 1.18) * t, 0.25 - 0.07 * t, 0.26, 0.33 - 0.12 * t)
    b(0, yt - 0.04, zt + 0.01, 0.215, 0.24, 0.215)
    b(0, yt + 0.12, zt - 0.06, 0.185, 0.22, 0.18)
    b(0, yt + 0.27, zt - 0.14, 0.175, 0.19, 0.165)
    b(0, yt + 0.36, zt - 0.18, 0.165, 0.13, 0.15)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp)
    robe = bpy.data.materials.new("robe")
    robe.use_nodes = True
    nt = robe.node_tree
    n = nt.nodes
    p = n["Principled BSDF"]
    co, mp = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeMapping")
    mp.inputs["Location"].default_value = (graine * 3.7, graine * 1.9, graine)
    t = n.new("ShaderNodeTexNoise")
    t.inputs["Scale"].default_value = 1.55
    t.inputs["Detail"].default_value = 3
    r = n.new("ShaderNodeValToRGB")
    r.color_ramp.elements[0].color = rgb("#1a1715")
    r.color_ramp.elements[0].position = 0.485
    r.color_ramp.elements[1].color = rgb("#efe9dc")
    r.color_ramp.elements[1].position = 0.50
    t2 = n.new("ShaderNodeTexNoise")
    t2.inputs["Scale"].default_value = 160
    k = n.new("ShaderNodeBump")
    k.inputs["Strength"].default_value = 0.25
    k.inputs["Distance"].default_value = 0.01
    for a_, b_ in ((co.outputs["Object"], mp.inputs[0]), (mp.outputs[0], t.inputs["Vector"]), (co.outputs["Object"], t2.inputs["Vector"]), (t.outputs["Fac"], r.inputs[0]), (r.outputs[0], p.inputs["Base Color"]), (t2.outputs["Fac"], k.inputs["Height"]), (k.outputs[0], p.inputs["Normal"])):
        nt.links.new(a_, b_)
    p.inputs["Roughness"].default_value = 0.72
    p.inputs["Sheen Weight"].default_value = 0.3
    me.materials.clear()
    me.materials.append(robe)
    g = vide("vache")
    objet("corps", me, g)
    noir, rose = mat("sabot", "#191512", 0.6), mat("mufle", "#b98a80", 0.45)
    blanc = mat("patte", "#e9e2d4", 0.75)
    for s in (-1, 1):
        for y, dy in ((-0.78, 0.05), (0.62, -0.02)):
            tube("patte", [(s * 0.19, y, 0.82), (s * 0.19, y + dy, 0.48), (s * 0.19, y, 0.10)], 0.052, blanc, g)
            sphere("genou", 0.066, (s * 0.19, y + dy, 0.46), blanc, g, (0.9, 1, 1.25))
            cylindre("sabot", 0.066, 0.11, (s * 0.19, y + 0.015, 0.055), noir, g, bis=0.02, r2=0.052)
        o = sphere("oreille", 0.135, (s * 0.235, yt - 0.10, zt + 0.065), noir, g, (1, 0.5, 0.26), 24)
        o.rotation_euler = (0, s * 0.18, s * -0.35)
        boite("boucle", (0.055, 0.010, 0.065), (s * 0.255, yt - 0.055, zt + 0.02), M_("j"), g, 0.004)
        sphere("oeil", 0.026, (s * 0.128, yt + 0.075, zt + 0.025), mat("oeil", "#0b0908", 0.08, vernis=1), g)
        sphere("naseau", 0.018, (s * 0.052, yt + 0.428, zt - 0.165), noir, g, (1, 0.5, 0.8), 16)
    sphere("mufle", 0.102, (0, yt + 0.375, zt - 0.185), rose, g, (1, 0.62, 0.74))
    sphere("pis", 0.17, (0, -0.42, 0.68), rose, g, (1, 1.15, 0.75))
    tube("queue", [(0, -0.98, 1.36), (0.02, -1.09, 1.15), (0.05, -1.07, 0.66)], 0.022, blanc, g)
    sphere("toupet", 0.055, (0.05, -1.07, 0.58), noir, g, (0.8, 0.8, 1.9), 16)
    if collier:
        t = 0.34
        c = vide("col", g)
        c.location = (0, 0.80 + (yt - 0.95) * t, 1.22 + (zt - 1.18) * t)
        c.rotation_euler = (math.atan2(zt - 1.18, yt - 0.95) if tete_basse else 0.5, 0, 0)
        c.scale = (0.56, 1, 0.72)
        anneau_collier(c, 0.40, 0.075)
    return g


def M_(k):
    return matieres()[k]


def anneau_collier(g, r=0.4, larg=0.09):
    """Sangle et boîtier de suivi."""
    sangle = mat("sangle", "#1f63c4", 0.7, bosse=0.5, echelle=180)
    bm = bmesh.new()
    n = 96
    prev = None
    for i in range(n + 1):
        a = i / n * TAU
        q = [bm.verts.new((math.sin(a) * r, y, math.cos(a) * r)) for y in (-larg / 2, larg / 2)]
        if prev:
            bm.faces.new((prev[0], prev[1], q[1], q[0]))
        prev = q
    me = bpy.data.meshes.new("sangle")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(sangle)
    o = objet("sangle", me, g)
    s = o.modifiers.new("ep", "SOLIDIFY")
    s.thickness = 0.018
    s.offset = 0
    biseau(o, 0.005, 2)
    boite("boitier", (0.21, larg * 1.55, 0.105), (0, 0, r + 0.045), M_("j"), g, 0.028)
    boite("capot-boitier", (0.13, larg * 1.05, 0.012), (0, 0, r + 0.10), M_("n"), g, 0.005)
    sphere("led", 0.009, (0.045, 0, r + 0.107), mat("led", "#35ff7a", 0.3, emission=8), g)
    for s_ in (-1, 1):
        boite("passant", (0.022, larg * 1.35, 0.034), (s_ * 0.135, 0, r - 0.012), M_("a"), g, 0.006, rot=(0, s_ * 20, 0))
    boite("poids", (0.12, larg * 1.2, 0.06), (0, 0, -r - 0.02), M_("a"), g, 0.018)


def traite():
    """Robot de traite : stalle ouverte, colonne, bras et gobelets."""
    M = matieres()
    g = vide("traite")
    inox = mat("inox", "#c4cbcb", 0.22, 0.95)
    boite("dalle", (1.9, 2.9, 0.07), (0, 0, 0.035), mat("beton", "#a7a59d", 0.85, bosse=0.4, echelle=50), g, 0.02)
    boite("tapis", (0.86, 2.3, 0.03), (-0.34, 0, 0.085), M["n"], g, 0.01)
    for x in (-0.82, 0.14):
        for z in (0.55, 0.88, 1.2):
            tube("lisse", [(x, -1.12, z), (x, 1.12, z)], 0.026, inox, g, False)
        for y in (-1.12, 0, 1.12):
            tube("poteau", [(x, y, 0.07), (x, y, 1.42)], 0.034, inox, g, False)
    for y in (-1.12, 1.12):
        tube("arceau", [(-0.82, y, 1.42), (-0.82, y, 1.72), (0.14, y, 1.72), (0.14, y, 1.42)], 0.028, inox, g, False)
    boite("colonne", (0.62, 1.25, 1.78), (0.60, 0.22, 0.96), M["c"], g, 0.07)
    boite("bandeau", (0.635, 1.265, 0.16), (0.60, 0.22, 1.58), M["r"], g, 0.05)
    boite("ecran", (0.02, 0.42, 0.30), (0.918, 0.22, 1.18), mat("ecran", "#12313a", 0.08, vernis=1, emission=0.4), g, 0.008)
    boite("epaule", (0.24, 0.26, 0.26), (0.30, -0.52, 0.66), M["r"], g, 0.05)
    tube("bras", [(0.30, -0.52, 0.60), (0.10, -0.56, 0.36), (-0.30, -0.48, 0.36)], 0.052, inox, g)
    boite("plateau", (0.28, 0.28, 0.05), (-0.34, -0.46, 0.38), M["n"], g, 0.015)
    for x in (-0.41, -0.27):
        for y in (-0.53, -0.39):
            cylindre("gobelet", 0.028, 0.15, (x, y, 0.47), inox, g, bis=0.008)
            cylindre("manchon", 0.022, 0.03, (x, y, 0.555), M["r"], g, bis=0.006)
    boite("auge", (0.60, 0.32, 0.30), (-0.34, 1.02, 0.66), M["r"], g, 0.06)
    return g


def etable():
    """Petite étable, toit de tuiles canal vu du ciel."""
    g = vide("etable")
    tuile = [mat(f"tuile{i}", c, 0.85, bosse=0.5, echelle=30) for i, c in enumerate(("#a5573a", "#b9694a", "#8f4a33"))]
    mur = mat("mur", "#cdbf9f", 0.9, bosse=0.6, echelle=20)
    boite("murs", (2.3, 3.0, 1.1), (0, 0, 0.55), mur, g, 0.02)
    rnd = random.Random(4)
    for s in (-1, 1):
        for i in range(9):
            for j in range(20):
                u = i / 9 * 1.45
                o = cylindre("tuile", 0.092, 0.20, (s * (0.08 + u * 0.9), -1.62 + j * 0.171, 1.72 - u * 0.46), rnd.choice(tuile), g, "x", 14, 0.004, r2=0.075)
                o.rotation_euler = (0, math.radians(90 + s * 27), 0)
                o.scale = (0.55, 1, 1)
    for j in range(12):
        cylindre("faitage", 0.10, 0.31, (0, -1.6 + j * 0.29, 1.77), rnd.choice(tuile), g, "y", 16, 0.005)
    return g
