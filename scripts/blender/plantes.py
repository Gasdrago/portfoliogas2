"""Cultures : salade, blé, vigne, herbe. Une unité = un mètre environ."""
from base import *


def grille_feuille(bm, couche, M, long, large, ondule, courbe, creux, graine, nu=8, nv=12, pointe=0.75):
    """Feuille en grille : nervure centrale creusée, bord ondulé, courbure."""
    rnd = random.Random(graine)
    ph = rnd.random() * TAU
    freq = rnd.uniform(3.2, 4.6)
    vs = []
    for j in range(nv + 1):
        t = j / nv
        larg = large * max(0.10 * (1 - t) + 0.05, (1 - abs(2 * (0.06 + 0.92 * t) ** 0.72 - 1) ** 2.8) ** (1 / 2.8))
        rang = []
        for i in range(nu + 1):
            u = i / nu * 2 - 1
            bord = abs(u) ** 2
            x = u * larg * 0.5
            y = long * t * (1 - 0.06 * bord)
            z = courbe(t) + creux * bord * larg
            z += ondule * bord * math.sin(ph + t * freq * TAU + (1.7 if u > 0 else 0)) * (0.3 + t)
            x += ondule * 0.6 * bord * math.cos(ph + t * freq * 1.3 * TAU)
            v = bm.verts.new(M @ Vector((x, y, z)))
            v[couche] = t * 0.82 + bord * 0.18
            rang.append(v)
        vs.append(rang)
    for j in range(nv):
        for i in range(nu):
            bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))


def fini(bm, nom, m, sub=1):
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    o = objet(nom, me)
    if sub:
        s = o.modifiers.new("sub", "SUBSURF")
        s.levels = s.render_levels = sub
    return o


def salade(graine=0, rouge=False, sub=1):
    rnd = random.Random(graine)
    if rouge:
        m = mat_feuille("feuille-rouge", "#a8bf5c", "#8a1f4c", 0.34)
    else:
        bas, haut = [("#d9ee86", "#3f8a1c"), ("#e2f08f", "#5c9f20"), ("#cbe67a", "#2f7a20")][graine % 3]
        m = mat_feuille(f"feuille-{graine % 3}", bas, haut, 0.34)
    bm = bmesh.new()
    c = bm.verts.layers.float.new("t")
    n = 34
    for i in range(n):
        k = i / (n - 1)  # 0 au cœur, 1 dehors
        an = i * 2.39996 + rnd.uniform(-0.12, 0.12)
        incl = math.radians(80 - 66 * k ** 0.85 + rnd.uniform(-7, 7))
        long = 0.055 + 0.105 * k ** 0.7 * rnd.uniform(0.9, 1.1)
        large = long * rnd.uniform(0.86, 1.05)
        cour = (0.42 - 0.20 * k) * rnd.uniform(0.7, 1.3)
        cb = lambda t, a=cour, l=long: a * l * t * t - 0.10 * l * max(0, t - 0.72)
        M = (
            Matrix.Rotation(an, 4, "Z")
            @ Matrix.Translation((0, 0.008 + 0.018 * k, 0.012 + 0.03 * (1 - k)))
            @ Matrix.Rotation(incl, 4, "X")
        )
        grille_feuille(bm, c, M, long, large, 0.009 + 0.009 * k, cb, 0.20, graine * 100 + i)
    return fini(bm, f"salade-{graine}{'r' if rouge else ''}", m, sub)


def ble(graine=0, n=46, rayon=0.115, haut=0.62):
    rnd = random.Random(graine + 50)
    tige = mat_feuille("ble-tige", "#8f7a33", "#d8ac45", 0.2, 0.6)
    epi = mat("ble-epi", "#dca63a", 0.55)
    epi2 = mat("ble-epi2", "#f0c561", 0.5)
    bm = bmesh.new()
    c = bm.verts.layers.float.new("t")
    be = [bmesh.new(), bmesh.new()]
    for i in range(n):
        a, r = rnd.random() * TAU, math.sqrt(rnd.random()) * rayon
        base = Vector((math.cos(a) * r, math.sin(a) * r, 0))
        la = rnd.uniform(-0.6, 0.9)
        d = Vector((math.cos(la), math.sin(la), 0)) * rnd.uniform(0.06, 0.16)
        H = haut * rnd.uniform(0.82, 1.06)
        p = lambda t: base + d * t ** 2.2 + Vector((0, 0, H * t - 0.05 * t ** 5))
        prev = None
        for j in range(7):
            t = j / 6
            q = p(t)
            ring = [bm.verts.new(q + Vector((math.cos(k * TAU / 3), math.sin(k * TAU / 3), 0)) * 0.0028) for k in range(3)]
            for v in ring:
                v[c] = t
            if prev:
                for k in range(3):
                    bm.faces.new((prev[k], prev[(k + 1) % 3], ring[(k + 1) % 3], ring[k]))
            prev = ring
        top = p(1.0)
        ax = (p(1.0) - p(0.85)).normalized()
        q = ax.to_track_quat("Z", "Y").to_matrix().to_4x4()
        for j in range(9):
            for s in range(4):
                M = (
                    Matrix.Translation(top + ax * (j * 0.0095))
                    @ q
                    @ Matrix.Rotation(s * TAU / 4 + j * 0.5, 4, "Z")
                    @ Matrix.Translation((0.0062 * (1 - (j / 11) ** 2), 0, 0))
                    @ Matrix.Rotation(0.42, 4, "Y")
                    @ Matrix.Diagonal((0.0046, 0.0052, 0.0105, 1))
                )
                bmesh.ops.create_icosphere(be[(i + s) % 2], subdivisions=1, radius=1, matrix=M)
        # Barbes
        for s in range(7):
            e = top + ax * 0.15 + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.4, 0.4))) * 0.03
            o0 = top + ax * 0.05
            w = Vector((0.0012, 0, 0))
            v = [bm.verts.new(o0 - w), bm.verts.new(o0 + w), bm.verts.new(e)]
            for k in v:
                k[c] = 1
            bm.faces.new(v)
    g = vide(f"ble-{graine}")
    o = fini(bm, "ble-tiges", tige, 0)
    o.parent = g
    for b, m in zip(be, (epi, epi2)):
        o = fini(b, "ble-epis", m, 0)
        o.parent = g
    return g


VIGNE = [(0, 0), (0.16, 0.06), (0.42, -0.06), (0.40, 0.18), (0.56, 0.34), (0.34, 0.44), (0.30, 0.66), (0.13, 0.62), (0, 0.92)]


def vigne(graine=0, long=1.0, n=230, larg=0.17, base=0.55, haut=1.25, bois=True):
    rnd = random.Random(graine + 90)
    ms = [
        mat_feuille("vigne-1", "#7fae3c", "#3c7a28", 0.36),
        mat_feuille("vigne-2", "#a6cb52", "#5c9a34", 0.40),
        mat_feuille("vigne-3", "#5f9438", "#2c6428", 0.30),
    ]
    g = vide(f"vigne-{graine}")
    bms = [bmesh.new() for _ in ms]
    cs = [b.verts.layers.float.new("t") for b in bms]
    contour = VIGNE + [(-x, y) for x, y in reversed(VIGNE[1:-1])]
    for i in range(n):
        k = rnd.randrange(3)
        y = rnd.uniform(-long / 2, long / 2)
        z = base + (haut - base) * rnd.random() ** 0.8
        cote = rnd.choice((-1, 1))
        dessus = rnd.random() < 0.34
        x = cote * larg * rnd.uniform(0.35, 1.05) * (1 - 0.35 * ((z - base) / (haut - base)))
        if dessus:
            z = haut + rnd.uniform(-0.05, 0.05)
            x = rnd.uniform(-larg, larg) * 0.8
        s = rnd.uniform(0.10, 0.165)
        incl = rnd.uniform(5, 40) if dessus else rnd.uniform(30, 78)
        M = (
            Matrix.Translation((x, y, z))
            @ Matrix.Rotation((0 if cote > 0 else math.pi) - math.pi / 2 + rnd.uniform(-0.9, 0.9), 4, "Z")
            @ Matrix.Rotation(-math.radians(incl), 4, "X")
            @ Matrix.Rotation(rnd.uniform(-0.3, 0.3), 4, "Y")
            @ Matrix.Diagonal((s, s, s, 1))
        )
        b, c = bms[k], cs[k]
        cv = b.verts.new(M @ Vector((0, 0.32, -0.04)))
        cv[c] = 0.1
        ring = []
        for x0, y0 in contour:
            v = b.verts.new(M @ Vector((x0, y0, 0.10 * abs(x0) + 0.05 * math.sin(y0 * 9 + i) - 0.12 * y0 * y0)))
            v[c] = 0.5 + rnd.random() * 0.5
            ring.append(v)
        for j in range(len(ring)):
            b.faces.new((cv, ring[j], ring[(j + 1) % len(ring)]))
    for b, m in zip(bms, ms):
        o = fini(b, "vigne-feuilles", m, 0)
        o.parent = g
    raisin = mat("raisin", "#4a1f55", 0.38, vernis=0.25)
    b = bmesh.new()
    for i in range(int(5 * long)):
        y = rnd.uniform(-long / 2, long / 2) * 0.9
        cx = rnd.choice((-1, 1)) * larg * 0.92
        for j in range(34):
            t = rnd.random()
            a = rnd.random() * TAU
            r = 0.036 * (1 - t * 0.8)
            M = Matrix.Translation((cx + math.cos(a) * r, y + math.sin(a) * r, base + 0.07 - t * 0.14))
            bmesh.ops.create_icosphere(b, subdivisions=2, radius=0.0125, matrix=M)
    fini(b, "raisins", raisin, 0).parent = g
    if bois:
        ec = mat("ecorce", "#5a4230", 0.9, bosse=0.8, echelle=40)
        tube("cep", [(0, 0, 0), (0.02, 0.03, 0.25), (-0.015, 0, 0.5), (0, 0.02, 0.72)], 0.024, ec, g)
        tube("bras", [(0, -long / 2, 0.70), (0, 0, 0.72), (0, long / 2, 0.70)], 0.013, ec, g)
        ac = mat("acier", "#8d9696", 0.35, 0.9)
        for z in (0.72, 0.98, 1.2):
            tube("fil", [(0, -long / 2, z), (0, long / 2, z)], 0.0022, ac, g, False)
    return g


def herbe(graine=0, n=70, rayon=0.10, haut=0.13, fleurs=0):
    rnd = random.Random(graine + 200)
    m = mat_feuille(f"herbe-{graine % 2}", "#4c7a2c", ["#8fbf4a", "#a5cc58"][graine % 2], 0.35, 0.5)
    bm = bmesh.new()
    c = bm.verts.layers.float.new("t")
    for i in range(n):
        a, r = rnd.random() * TAU, math.sqrt(rnd.random()) * rayon
        p = Vector((math.cos(a) * r, math.sin(a) * r, 0))
        d = Vector((math.cos(a + rnd.uniform(-1, 1)), math.sin(a + rnd.uniform(-1, 1)), 0)) * rnd.uniform(0.02, 0.075)
        H = haut * rnd.uniform(0.5, 1.1)
        w = Vector((-d.y, d.x, 0)).normalized() * 0.0042
        prev = None
        for j in range(5):
            t = j / 4
            q = p + d * t * t + Vector((0, 0, H * (t - 0.22 * t * t)))
            v = [bm.verts.new(q - w * (1 - t * 0.92)), bm.verts.new(q + w * (1 - t * 0.92))]
            for k in v:
                k[c] = t
            if prev:
                bm.faces.new((prev[0], prev[1], v[1], v[0]))
            prev = v
    o = fini(bm, f"herbe-{graine}", m, 0)
    blanc, jaune = mat("petale", "#fbfaf2", 0.6), mat("coeur", "#f2b51d", 0.6)
    for f in range(fleurs):
        x, y = rnd.uniform(-1, 1) * rayon, rnd.uniform(-1, 1) * rayon
        z = haut * rnd.uniform(0.9, 1.2)
        for k in range(12):
            an = k / 12 * TAU
            sphere("petale", 0.0075, (x + math.cos(an) * 0.0105, y + math.sin(an) * 0.0105, z), blanc, o, (1, 0.45, 0.22), 10).rotation_euler.z = an
        sphere("coeur", 0.0055, (x, y, z + 0.0015), jaune, o, (1, 1, 0.6), 12)
    return o


def sol(taille=6, pas=0.45, haut=0.035, couleur=("#2b2019", "#5e4835"), div=260, relief=0.02, axe_rang=0.0, sillons=True):
    """Terre travaillée : planches bombées le long de y, mottes, humidité."""
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=div, y_segments=div, size=taille / 2)
    for v in bm.verts:
        p = v.co
        k = 0.0
        if sillons:
            d = ((p.x - axe_rang) / pas + 0.5) % 1 - 0.5
            k = haut * (math.cos(d * TAU) * 0.5 + 0.5) ** 0.6
        n = noise.fractal(Vector((p.x * 9, p.y * 9, 1)), 0.8, 2.1, 4) * relief
        n += max(0, noise.noise(Vector((p.x * 26, p.y * 26, 5)))) * relief * 0.9
        v.co.z = k + n - haut
    me = bpy.data.meshes.new("sol")
    bm.to_mesh(me)
    bm.free()
    m = bpy.data.materials.new("terre")
    m.use_nodes = True
    nt = m.node_tree
    n = nt.nodes
    b = n["Principled BSDF"]
    t = n.new("ShaderNodeTexNoise")
    t.inputs["Scale"].default_value = 7
    t.inputs["Detail"].default_value = 9
    t.inputs["Roughness"].default_value = 0.72
    r = n.new("ShaderNodeValToRGB")
    r.color_ramp.elements[0].color = rgb(couleur[0])
    r.color_ramp.elements[0].position = 0.36
    r.color_ramp.elements[1].color = rgb(couleur[1])
    r.color_ramp.elements[1].position = 0.66
    t2 = n.new("ShaderNodeTexNoise")
    t2.inputs["Scale"].default_value = 85
    t2.inputs["Detail"].default_value = 6
    k = n.new("ShaderNodeBump")
    k.inputs["Strength"].default_value = 0.7
    k.inputs["Distance"].default_value = 0.02
    co = n.new("ShaderNodeTexCoord")
    for x in (t, t2):
        nt.links.new(co.outputs["Object"], x.inputs["Vector"])
    nt.links.new(t.outputs["Fac"], r.inputs["Fac"])
    nt.links.new(r.outputs["Color"], b.inputs["Base Color"])
    nt.links.new(t2.outputs["Fac"], k.inputs["Height"])
    nt.links.new(k.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = 0.92
    b.inputs["Specular IOR Level"].default_value = 0.2
    me.materials.append(m)
    return objet("sol", me)


def copies(sources, places):
    """Instances partageant leurs maillages. `places` = (x, y, z, angle, échelle)."""
    # Modificateurs figés : sans cela, chaque copie est recalculée en mémoire.
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    for s in sources:
        for o in (s, *s.children):
            if o.type == "MESH" and o.modifiers:
                me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
                o.modifiers.clear()
                o.data = me
    for i, (x, y, z, a, e) in enumerate(places):
        src = sources[i % len(sources)]
        dup = src.copy()
        bpy.context.scene.collection.objects.link(dup)
        dup.location = (x, y, z)
        dup.rotation_euler = (0, 0, a)
        dup.scale = (e, e, e)
        for ch in src.children:
            d2 = ch.copy()
            bpy.context.scene.collection.objects.link(d2)
            d2.parent = dup
    for s in sources:
        for o in (s, *s.children):
            o.hide_render = True


def mat_brume(nom, bas, haut, brume, k):
    """Feuillage lointain, éclairci par l'air entre lui et nous."""
    m = mat_feuille(nom, bas, haut, 0.3, 0.8)
    nt = m.node_tree
    sortie = nt.nodes["Material Output"]
    avant = sortie.inputs["Surface"].links[0].from_socket
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = rgb(brume)
    e.inputs["Strength"].default_value = 0.75
    x = nt.nodes.new("ShaderNodeMixShader")
    x.inputs["Fac"].default_value = k
    nt.links.new(avant, x.inputs[1])
    nt.links.new(e.outputs[0], x.inputs[2])
    nt.links.new(x.outputs[0], sortie.inputs["Surface"])
    return m


def arbre(graine, m, r=2.2, haut=6.5, n=5200):
    """Houppier en feuilles réparties sur plusieurs masses."""
    rnd = random.Random(graine + 400)
    bm = bmesh.new()
    c = bm.verts.layers.float.new("t")
    masses = [(Vector((rnd.uniform(-1, 1) * r * 0.8, rnd.uniform(-1, 1) * r * 0.8, haut * rnd.uniform(0.22, 0.88))), r * rnd.uniform(0.38, 0.72)) for _ in range(15)]
    for i in range(n):
        o, k = masses[i % len(masses)]
        d = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
        p = o + d * k * rnd.uniform(0.72, 1.06)
        if p.z < 0.2:
            continue
        s = rnd.uniform(0.10, 0.20)
        M = Matrix.Translation(p) @ (d + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.4, 1))) * 0.7).to_track_quat("Z", "Y").to_matrix().to_4x4()
        v = [bm.verts.new(M @ Vector(q)) for q in ((-s * 0.5, 0, 0), (0, -s, 0), (s * 0.5, 0, 0), (0, s, 0))]
        t = min(1, max(0, 0.25 + 0.5 * (d.z * 0.5 + 0.5) + rnd.uniform(-0.2, 0.3)))
        for q in v:
            q[c] = t
        bm.faces.new(v)
    return fini(bm, f"arbre-{graine}", m, 0)


def haie(y, largeur, graine=3, z=0, ech=1.0, brume="#f3dcb4", k=0.22, prof=4):
    """Lisière d'arbres."""
    rnd = random.Random(graine)
    ms = [mat_brume(f"arbre-{graine}-{i}", bas, haut, brume, k) for i, (bas, haut) in enumerate((("#2c4420", "#6f8f3a"), ("#38502a", "#8fa64a"), ("#24391f", "#587a34")))]
    src = [arbre(graine * 10 + i, ms[i % 3], haut=[6.5, 5.2, 7.4, 4.2][i]) for i in range(4)]
    places, x = [], -largeur / 2
    while x < largeur / 2:
        e = rnd.uniform(0.75, 1.2) * ech
        places.append((x, y + rnd.uniform(-1, 1) * prof, z - 0.3, rnd.random() * TAU, e))
        x += rnd.uniform(1.3, 2.7) * ech
    rnd.shuffle(places)
    copies(src, places)


def fond_plat(taille, couleur, z=-0.04, y=0):
    bpy.ops.mesh.primitive_plane_add(size=taille, location=(0, y, z))
    o = bpy.context.object
    o.data.materials.append(mat("plaine" + couleur, couleur, 0.95, bosse=0.6, echelle=30))
    return o
