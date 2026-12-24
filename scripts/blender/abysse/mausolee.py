"""Le Mausolée d'Halicarnasse, d'après l'affiche 11 : trois blocs en retrait, la colonnade ionique,
vingt-quatre degrés, le quadrige.

Repère de travail : façade principale vers -y, puis tout pivote de CAP pour que l'œil voie le monument
sur l'angle avec la grande face dans la lumière. Les cotes viennent de l'affiche (caméra ajustée sur les arêtes).
Le bloc du bas est un peu avancé vers l'œil : les lettres se glissent entre ses statues et le mur.
"""
from commun import *
from mathutils.noise import noise_vector, noise as bruit

CAP = math.radians(40)
hz = random.Random(11)
PIERRE, ROUGE, PALE, BRONZE, VERT = (.78, .70, .60), (.52, .085, .06), (.80, .70, .58), (.46, .27, .10), (.54, .57, .47)
OX, OY = .178, -.327                                # avancée du bloc du bas
NX, NY = -3.3, 2.7                                  # angle effondré, à l'opposé de l'œil


_h = random.Random(4); _b = [(0., 0.)]
for _ in range(30): _b.append((_b[-1][0] + _h.choice((0, 0, .05, .16)), _b[-1][1] + _h.choice((0, 0, .04, .12))))


def breche(z):
    """Coin de la cassure à la hauteur z : elle recule vers le cœur du toit, un degré après l'autre."""
    i = max(0, min(30, round((z - 22.95) / .205)));  return min(-1.95, NX + _b[i][0]), max(1.9, NY - _b[i][1])


def peindre(o, c, var=.22):
    """Teinte par sommet, variée par grandes taches ; unie si `var` est nul (bien plus léger)."""
    me = o.data; W = o.matrix_world; a = me.color_attributes.get('Col') or me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); r = []
    for v in me.vertices:
        if not var: r += [*c, 1]; continue
        p = W @ v.co; k = 1 + var * (bruit(p * .55) + .6 * bruit(p * 1.7 + Vector((5, 1, 2)))); t = .06 * bruit(p * .3 + Vector((1, 8, 3)))
        r += [max(.01, c[0] * k * (1 + t)), max(.01, c[1] * k), max(.01, c[2] * k * (1 - t)), 1]
    a.data.foreach_set('color', r); return o


def user(o, force=.03, ech=1.):
    """Usure en position absolue : les pièces voisines se déforment ensemble, rien ne s'ouvre."""
    W = o.matrix_world; I = W.inverted()
    for v in o.data.vertices:
        p = W @ v.co; v.co = I @ (p + noise_vector(p / ech) * force + noise_vector(p * 3.1 / ech) * force * .4)
    return o


def fini(o, c=PIERRE, force=.025, ech=1., var=0., joints=None):
    bpy.context.view_layer.update()
    if joints: assises(o, *joints)
    user(o, force, ech); return peindre(o, c, var)


class M:
    """Maillage à sommets partagés."""
    def __init__(s, nom, mat='pierre'):
        s.nom, s.mat, s.bm, s.c = nom, mat, bmesh.new(), {}

    def v(s, *p):
        k = tuple(round(q, 3) for q in p)
        if k not in s.c: s.c[k] = s.bm.verts.new(p)
        return s.c[k]

    def f(s, *P):
        r = []
        for q in P:
            w = s.v(*q)
            if w not in r: r.append(w)
        if len(r) > 2:
            try: f = s.bm.faces.new(r)
            except ValueError: return
            f.normal_update()
            if f.calc_area() < 1e-5: s.bm.faces.remove(f)

    def grille(s, f, us, vs):
        for a, b in zip(us, us[1:]):
            for c, d in zip(vs, vs[1:]): s.f(f(a, c), f(b, c), f(b, d), f(a, d))

    def boite(s, x0, x1, y0, y1, z0, z1, faces='dhbgra', n=1):
        """d : devant (-y), a : arrière, g/r : côtés, h/b : dessus/dessous."""
        P = lambda x, y, z: ((x0, x1)[x], (y0, y1)[y], (z0, z1)[z])
        for k, q in dict(d=(0, 1, 5, 4), r=(1, 3, 7, 5), a=(3, 2, 6, 7), g=(2, 0, 4, 6), h=(4, 5, 7, 6), b=(2, 3, 1, 0)).items():
            if k in faces: s.f(*[P(i & 1, i >> 1 & 1, i >> 2) for i in q])

    def ceinture(s, profil, n=(10, 9), centre=(0, 0), coupe=False):
        """Anneau rectangulaire. profil : [(demi-largeur, demi-profondeur, z)…], de bas en haut, l'extérieur à droite.
        `coupe` retire l'angle effondré ; les tranches se ferment d'elles-mêmes."""
        cx, cy = centre; R = []
        for i, (a, b, z) in enumerate(profil):
            q = [(-a, -b), (a, -b), (a, b)]
            if coupe:
                x, y = breche(z)
                x, y = max(-a, x), min(b, y); q += [(x, b), (x, y), (-a, y)]; m = [n[0], n[1], round(n[0] * .75), 3, 3, round(n[1] * .7)]
            else:
                q += [(-a, b)]; m = [n[0], n[1], n[0], n[1]]
            pts = []
            for (p, r), k in zip(zip(q, q[1:] + q[:1]), m):
                pts += [(p[0] + (r[0] - p[0]) * j / k + cx, p[1] + (r[1] - p[1]) * j / k + cy, z) for j in range(k)]
            R.append(pts + pts[:1])
        s.grille(lambda i, j: R[j][i], range(len(R[0])), range(len(R)))

    def tour(s, x, y, profil, seg=16, cannele=0.):
        profil = [(*p, 0)[:3] for p in profil]
        g = lambda i, j: (x + profil[j][0] * (1 - cannele * (i % 2) * profil[j][2]) * math.sin(math.tau * i / seg), y - profil[j][0] * (1 - cannele * (i % 2) * profil[j][2]) * math.cos(math.tau * i / seg), profil[j][1])
        s.grille(g, range(seg + 1), range(len(profil)))

    def objet(s):
        bmesh.ops.remove_doubles(s.bm, verts=s.bm.verts, dist=.002); s.bm.normal_update()
        return objet(s.nom, s.bm, s.mat)


# === Sculpture : volumes fondus en champ de distance, puis surface et allègement ====================
from skimage.measure import marching_cubes
A = lambda *p: np.array(p, np.float64)


class Glaise:
    """On ajoute des volumes à la glaise ; `k` est la douceur du raccord."""
    def __init__(s, mini, maxi, pas):
        s.pas, s.o = pas, A(*mini)
        ax = [np.arange(a, b + pas, pas) for a, b in zip(mini, maxi)]
        s.X, s.Y, s.Z = np.meshgrid(*ax, indexing='ij'); s.D = np.full(s.X.shape, 9.)

    def plus(s, d, k=.02):
        if k <= 0:
            s.D = np.minimum(s.D, d); return
        h = np.clip(.5 + .5 * (s.D - d) / k, 0, 1); s.D = s.D * (1 - h) + d * h - k * h * (1 - h)

    def moins(s, d, k=.01):
        h = np.clip(.5 - .5 * (s.D + d) / k, 0, 1); s.D = s.D * (1 - h) - d * h + k * h * (1 - h)

    def os(s, a, b, r0, r1=None, k=.02):
        r1 = r0 if r1 is None else r1; a, b = A(*a), A(*b); u = b - a
        t = np.clip(((s.X - a[0]) * u[0] + (s.Y - a[1]) * u[1] + (s.Z - a[2]) * u[2]) / (u @ u), 0, 1)
        s.plus(np.sqrt((s.X - a[0] - t * u[0]) ** 2 + (s.Y - a[1] - t * u[1]) ** 2 + (s.Z - a[2] - t * u[2]) ** 2) - (r0 + (r1 - r0) * t), k)

    def fil(s, pts, r, k=.02):
        for i, (a, b) in enumerate(zip(pts, pts[1:])):
            s.os(a, b, r[i] if hasattr(r, '__len__') else r, r[i + 1] if hasattr(r, '__len__') else r, k)

    def oeuf(s, c, r, k=.02, rot=None, retire=False):
        P = np.stack([s.X - c[0], s.Y - c[1], s.Z - c[2]], -1)
        if rot is not None:
            P = P @ np.array(rot)            # colonnes = axes de l'ellipsoïde
        q = np.sqrt((P[..., 0] / r[0]) ** 2 + (P[..., 1] / r[1]) ** 2 + (P[..., 2] / r[2]) ** 2)
        g = np.sqrt((P[..., 0] / r[0] ** 2) ** 2 + (P[..., 1] / r[1] ** 2) ** 2 + (P[..., 2] / r[2] ** 2) ** 2) + 1e-9
        (s.moins if retire else s.plus)(q * (q - 1) / g, k)

    def jupe(s, niveaux, plis=11, creux=.18, phase=0., k=.015, devers=.0, pointe=2.):
        """Étoffe en tombée libre. niveaux : [(z, cx, cy, rx, ry, force des plis)…] de bas en haut."""
        n = np.array(sorted(niveaux)); z = np.clip(s.Z, n[0, 0], n[-1, 0]); I = lambda j: np.interp(z, n[:, 0], n[:, j])
        x, y = s.X - I(1), s.Y - I(2); t = np.arctan2(x, -y); rx, ry = I(3), I(4)
        a = t * plis + phase + devers * (z - n[0, 0]) + 1.1 * np.sin(2 * t + phase) + .6 * np.sin(3 * t + 2 * phase)
        # Plis en tuyaux : crêtes rondes, creux serrés.
        p = 1 - np.abs(np.sin(a / 2)) ** pointe
        m = 1 - creux * I(5) * (1 - p)
        q = np.sqrt((x / rx) ** 2 + (y / ry) ** 2) + 1e-6; d = (q - m) * np.minimum(rx, ry) * .8
        s.plus(np.maximum(d, np.maximum(n[0, 0] - s.Z, s.Z - n[-1, 0])), k)

    def voile(s, z0, z1, fx, fy, ep, plis, creux, k=.015, phase=0.):
        """Pan d'étoffe : fx(z) → (x gauche, x droite), fy(z) → recul ; plis verticaux."""
        t = np.clip((s.Z - z0) / (z1 - z0), 0, 1); xg, xd = fx(t); u = (s.X - xg) / (xd - xg)
        y = fy(t) + creux * (1.15 - t) * np.cos(u * plis * math.tau + phase + .8 * np.sin(3 * u + 2 * t)) + .5 * creux * np.sin(u * plis * 9.1 + 1) * (1 - t)
        d = np.maximum(np.abs(s.Y - y) * .8 - ep, np.maximum(np.maximum(z0 - s.Z + .015 * np.sin(u * 21), s.Z - z1), np.maximum(xg - s.X, s.X - xd)))
        s.plus(d, k)

    def disque(s, c, axe, r, ep, k=.006, bombe=.0):
        a = A(*axe); a /= np.linalg.norm(a); P = np.stack([s.X - c[0], s.Y - c[1], s.Z - c[2]], -1); h = P @ a; q = np.sqrt(np.maximum((P ** 2).sum(-1) - h * h, 0))
        s.plus(np.maximum(np.abs(h + bombe * (q / r) ** 2 * r) - ep, q - r) * .9, k)

    def crete(s, c, r0, r1, a0, a1, ep, k=.006):
        """Cimier : secteur d'anneau dans le plan de profil. Angles depuis l'avant (-y), vers le haut."""
        y, z = -(s.Y - c[1]), s.Z - c[2]; q = np.hypot(y, z); t = np.degrees(np.arctan2(z, y)); t = np.where(t < a0 - 90, t + 360, t)
        d = np.maximum(np.maximum(np.abs(s.X - c[0]) - ep, np.maximum(r0 - q, q - r1)), np.maximum(np.radians(a0 - t), np.radians(t - a1)) * q); s.plus(d, k)

    def cuire(s, nom, tri, mat='marbre'):
        D = s.D.copy(); D[0], D[-1], D[:, 0], D[:, -1], D[:, :, 0], D[:, :, -1] = (1,) * 6
        v, f, _, _ = marching_cubes(D.astype(np.float32), 0., spacing=(s.pas,) * 3)
        v = v + s.o; me = bpy.data.meshes.new(nom); me.from_pydata(v.tolist(), [], f[:, ::-1].tolist()); me.update()
        bm = bmesh.new(); bm.from_mesh(me)
        # Miettes détachées : on ne garde que les grands morceaux.
        vus, parts = set(), []
        for w in bm.verts:
            if w in vus: continue
            pile, part = [w], []; vus.add(w)
            while pile:
                q = pile.pop(); part.append(q)
                for e in q.link_edges:
                    o = e.other_vert(q)
                    if o not in vus: vus.add(o); pile.append(o)
            parts.append(part)
        g = max(map(len, parts))
        bmesh.ops.delete(bm, geom=[w for p in parts if len(p) < g * .02 for w in p], context='VERTS')
        bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=.4, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me); n = len(bm.faces); bm.free()
        ob = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(ob); me.materials.append(matiere(mat))
        return alleger(ob, min(1, tri / n))


def tete(g, c, incl=0., barbe=False, casque=False, cheveux=False, voile=False):
    x, y, z = c
    g.oeuf((x, y - .004, z + .008), (.039, .046, .047), .01); g.oeuf((x, y - .02, z - .022), (.028, .031, .034), .014)
    g.os((x, y - .05, z + .012), (x, y - .064, z - .01), .0065, .0095, .005)          # nez
    for s in (-1, 1):
        g.oeuf((x + s * .0175, y - .053, z + .007), (.0125, .013, .0085), .003, retire=True)      # orbites
    g.os((x - .012, y - .05, z - .024), (x + .012, y - .05, z - .024), .006, k=.004)
    if barbe:
        g.oeuf((x, y - .034, z - .042), (.029, .024, .032), .012); g.oeuf((x, y + .006, z + .02), (.045, .051, .043), .008)
    if casque:                               # casque relevé, couvre-nuque, cimier
        g.oeuf((x, y + .002, z + .028), (.048, .058, .046), .004); g.os((x - .036, y - .042, z + .022), (x + .036, y - .042, z + .022), .012, k=.008)
        g.os((x, y - .058, z + .034), (x, y - .07, z + .012), .008, .005, .006)
        g.fil([(x - .042, y + .02, z), (x - .03, y + .045, z - .03), (x + .03, y + .045, z - .03), (x + .042, y + .02, z)], .012, .012)
        for s in (-1, 1): g.os((x + s * .038, y - .012, z + .01), (x + s * .03, y - .034, z - .026), .013, .009, .008)
        g.crete((x, y + .006, z + .022), .052, .098, 28, 205, .009, .006)
    if cheveux:
        g.oeuf((x, y + .008, z + .016), (.047, .05, .047), .006); g.oeuf((x, y + .058, z + .012), (.026, .026, .024), .012)
        g.fil([(x - .04, y - .018, z + .012), (x - .026, y - .042, z + .036), (x, y - .05, z + .043), (x + .026, y - .042, z + .036), (x + .04, y - .018, z + .012)], .011, .008)
    if voile:
        g.oeuf((x, y + .012, z + .012), (.054, .055, .056), .01); g.fil([(x - .046, y - .01, z), (x - .055, y + .01, z - .07)], (.018, .026), .02); g.fil([(x + .046, y - .01, z), (x + .055, y + .01, z - .07)], (.018, .026), .02)


def visage(c, tri):
    """Tête casquée d'une grande statue, sculptée à part : l'allègement n'y touche pas aux traits."""
    g = Glaise((-.085, -.13, -.1), (.085, .13, .14), .0032)
    g.oeuf((0, .002, .012), (.041, .05, .046), .01); g.oeuf((0, -.02, -.018), (.031, .034, .04), .012); g.oeuf((0, -.037, -.05), (.017, .015, .014), .012)
    g.os((-.022, -.044, .018), (.022, -.044, .018), .0075, k=.006); g.os((0, -.05, .016), (0, -.0645, -.012), .005, .0072, .004)
    for s in (-1, 1):
        g.oeuf((s * .0168, -.055, .006), (.0105, .01, .0065), .003, retire=True); g.oeuf((s * .0168, -.0465, .0055), (.0088, .0075, .0058), .001); g.os((s * .009, -.052, .0125), (s * .026, -.0455, .0115), .0032, k=.002)
        g.oeuf((s * .022, -.038, -.014), (.012, .012, .012), .008); g.oeuf((s * .0065, -.06, -.0135), (.0042, .005, .0038), .003)
    g.os((-.0095, -.0525, -.0235), (.0095, -.0525, -.0235), .0038, k=.002); g.os((-.0075, -.0515, -.0305), (.0075, -.0515, -.0305), .0042, k=.002)
    # Barbe en mèches courtes.
    g.oeuf((0, -.036, -.052), (.026, .021, .024), .006)
    for s in (-1, 1): g.fil([(s * .035, -.012, -.012), (s * .031, -.026, -.036), (s * .015, -.043, -.056), (0, -.05, -.066)], (.007, .01, .011, .009), .005); g.fil([(s * .002, -.056, -.0175), (s * .013, -.051, -.024), (s * .018, -.044, -.036)], (.0032, .004, .004), .002)
    m = np.clip((-.028 - g.Z) / .012, 0, 1); g.D -= .0022 * m * np.sin(g.X * 420 + 2.2 * np.sin(g.Z * 160))
    # Casque attique : calotte, visière relevée en pointe, paragnathides, couvre-nuque, cimier strié.
    g.oeuf((0, .004, .03), (.05, .06, .048), .002)
    g.fil([(-.049, -.005, .024), (-.034, -.042, .03), (0, -.061, .044), (.034, -.042, .03), (.049, -.005, .024)], .0055, .003)
    g.fil([(-.047, .012, .006), (-.04, .046, -.018), (0, .066, -.028), (.04, .046, -.018), (.047, .012, .006)], (.009, .011, .012, .011, .009), .008)
    for s in (-1, 1): g.fil([(s * .044, -.012, .016), (s * .041, -.022, -.006), (s * .034, -.032, -.026)], (.0105, .0095, .006), .004)
    g.crete((0, .008, .026), .04, .061, 24, 210, .0065, .002); q = np.degrees(np.arctan2(g.Z - .026, -(g.Y - .008))); h = g.D.copy()
    g.crete((0, .008, .026), .058, .1, 20, 214, .0095, .002); g.D = np.where(g.D < h, g.D + .0016 * (1 + np.sin(np.radians(np.where(q < -90, q + 360, q)) * 46)), g.D)
    g.os((0, 0, -.095), (0, .002, -.02), .033, .032, .01)
    o = g.cuire('tete', tri); poser(o, *c, rz=.12); bpy.context.view_layer.update(); o.data.transform(o.matrix_world); o.matrix_world = Matrix.Identity(4); return o


def main_(g, p, dirige, r=.017):
    d = A(*dirige); d /= np.linalg.norm(d); q = A(*p) + d * .03; g.os(p, q, r, r * .8, .01); g.os(q, q + d * .02, r * .75, r * .5, .008)


def bras(g, e, c, m, gros=1., manche=False):
    """Épaule, coude, poignet."""
    e, c, m = A(*e), A(*c), A(*m)
    g.oeuf(e, (.04 * gros, .038 * gros, .042 * gros), .02); g.os(e, c, .034 * gros, .025 * gros, .018); g.os(c, c + (m - c) * .35, .027 * gros, .027 * gros, .012); g.os(c + (m - c) * .35, m, .026 * gros, .016 * gros, .012)
    if manche:
        g.os(e, e + (c - e) * .8, .042, .05, .012)


def jambe(g, h, n, p, avant, gros=1.):
    """Hanche, genou, cheville, direction du pied."""
    h, n, p = A(*h), A(*n), A(*p)
    g.os(h, n, .062 * gros, .038 * gros, .02); g.oeuf(n + A(0, -.008, 0), (.034 * gros, .036 * gros, .038), .012); g.os(n, p, .036 * gros, .021 * gros, .015)
    g.oeuf(n + (p - n) * .33 + A(0, .014, 0), (.032 * gros, .034 * gros, .072), .02)
    a = A(*avant); a /= np.linalg.norm(a); b = p * A(1, 1, 0) + A(0, 0, .016)
    g.os(b - a * .018, b + a * .06, .02, .02, .012); g.os(b + a * .06, b + a * .092, .02, .013, .01); g.os(p, b, .021, .02, .012)


def guerrier(nom, tri, pas, lance=True, ecu=True, fine=0, bas=(-.36, -.3, -.03), haut=(.33, .3, 1.12)):
    """Hoplite au repos : lance tenue à droite, bouclier posé contre la jambe, l'autre main sur la hanche."""
    g = Glaise(bas, haut, pas); m = pas * .55
    jambe(g, (-.052, .005, .5), (-.062, -.012, .275), (-.066, .012, .055), (-.35, -1, 0)); jambe(g, (.055, 0, .5), (.088, -.05, .285), (.105, -.005, .055), (.5, -1, 0))
    for x, y, z in ((-.063, -.026, .27), (.092, -.064, .28)): g.os((x, y, z), (x + (.002 if x < 0 else .012), y + .02, .09), .024, .016, .008)     # cnémides
    g.oeuf((0, 0, .535), (.09, .066, .07), .02); g.oeuf((.004, -.004, .63), (.078, .056, .09), .03); g.oeuf((-.002, -.002, .735), (.104, .07, .088), .03)
    for s in (-1, 1):
        g.oeuf((s * .042, -.05, .762), (.045, .026, .035), .012); g.os((s * .03, .01, .86), (s * .1, .006, .822), .03, .034, .02)
    g.moins(np.maximum(np.abs(g.X) - .0045, np.maximum(np.abs(g.Z - .66) - .11, np.abs(g.Y + .075) - .022)), .01)
    for z in (.61, .655): g.moins(np.maximum(np.abs(g.Z - z) - .003, np.maximum(np.abs(g.X) - .05, np.abs(g.Y + .07) - .016)), .01)
    # Cuirasse : bord bas arrondi, ceinture, deux rangs de lambrequins, tunique plissée.
    g.fil([(-.083, .0, .565), (-.05, -.06, .55), (0, -.072, .543), (.05, -.06, .55), (.083, 0, .565)], .012, .01)
    g.jupe([(.44, 0, -.002, .117, .092, .7), (.56, 0, 0, .092, .068, .25)], 20, .2, .4, .008, pointe=6)
    g.jupe([(.375, .004, -.006, .132, .108, 1), (.45, .002, -.004, .112, .09, .6), (.54, 0, 0, .088, .066, .1)], 12, .26, 1.1, .008)
    g.os((0, 0, .85), (0, -.006, .905), .034, .031, .02); 
    if fine: tete_fine = visage((-.004, -.012, .945), fine)
    else: tete(g, (-.004, -.012, .945), casque=True, barbe=True)
    # Manteau agrafé sur l'épaule, qui tombe dans le dos jusqu'aux mollets.
    g.voile(.13, .84, lambda t: (-.15 + .05 * t, .16 - .055 * t), lambda t: .115 - .05 * t, .012 + m, 4.2, .03, .012)
    g.fil([(-.1, .045, .835), (-.06, -.045, .835), (.02, -.066, .81), (.1, -.03, .835), (.115, .05, .82)], .02, .015); g.oeuf((-.075, -.05, .838), (.018, .014, .018), .006)
    bras(g, (-.128, .004, .81), (-.2, -.045, .695), (-.2, -.13, .775)); main_(g, (-.2, -.13, .775), (0, -.25, 1), .02)
    bras(g, (.128, .006, .81), (.232, .05, .69), (.128, -.012, .59)); main_(g, (.128, -.012, .59), (-.75, -.65, -.45), .019)
    # Pan de manteau sur l'avant-bras gauche.
    g.voile(.33, .72, lambda t: (.17 + .02 * t, .235 + .01 * t), lambda t: .05 - .01 * t, .016 + m, 2, .02, .012, 1.)
    if ecu:
        c = (-.19, -.095, .155); g.disque(c, (-.25, -1, .22), .15, .011 + m, bombe=.16)
        a = A(-.25, -1, .22); a /= np.linalg.norm(a); u = np.cross(a, (0, 0, 1)); u /= np.linalg.norm(u); w = np.cross(u, a)
        T = [A(*c) + (u * math.cos(t) + w * math.sin(t)) * .143 + a * -.02 for t in np.linspace(0, math.tau, 25)]; g.fil(T, .011 + m * .5, .004); g.oeuf(A(*c) + a * .012, (.03, .03, .03), .01)
    g.D = np.maximum(g.D, -g.Z)
    g.jupe([(-.02, -.02, -.02, .27, .2, 0), (.012, -.02, -.02, .26, .19, 0)], 1, 0, k=.004)          # plinthe
    o = g.cuire(nom, tri)
    if lance:
        piquer(o, (-.19, -.165, .0), (-.215, -.135, 1.13), n=7 if fine else 4)
    return fondre([o, tete_fine]) if fine else o


def piquer(o, a, b, r=.0085, n=4):
    """Hampe à pans et fer en feuille."""
    bm = bmesh.new(); bm.from_mesh(o.data); a, b = Vector(a), Vector(b); d = (b - a).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); L_ = (b - a).length
    P = [(0, r), (.86 * L_, r * .9), (.865 * L_, r * 1.5), (.9 * L_, r * 2.6), (.94 * L_, r * 1.9), (L_, 0)]; R = []
    for i, (h, q) in enumerate(P):
        R.append([bm.verts.new(a + d * h + (u * math.cos(math.tau * k / n) + w * math.sin(math.tau * k / n) * (.35 if i > 2 else 1)) * q) for k in range(n)] if q else [bm.verts.new(b)] * n)
    for p, q in zip(R, R[1:]):
        for k in range(n):
            f = [p[k], p[(k + 1) % n], q[(k + 1) % n], q[k]]; bm.faces.new(f if q[0] is not q[1] else f[:3])
    bm.to_mesh(o.data); bm.free()


def femme(nom, tri, pas, pose=0):
    """Péplos à rabat, hanche sortie, genou qui tend l'étoffe."""
    g = Glaise((-.3, -.24, -.03), (.3, .24, 1.03 if pose == 0 else 1.12), pas)
    g.jupe([(.0, .0, -.005, .148, .125, 1), (.12, .0, -.004, .132, .11, 1), (.32, -.004, 0, .114, .094, .85), (.5, -.012, 0, .108, .083, .45), (.62, -.004, 0, .082, .062, .15)], 13, .27, .7, .012, devers=.6)
    g.os((.05, -.01, .5), (.066, -.082, .295), .055, .046, .03); g.os((.066, -.08, .295), (.07, -.05, .06), .043, .036, .045)       # genou sous l'étoffe
    g.os((.072, -.07, .02), (.09, -.135, .016), .022, .016, .01); g.os((-.05, -.08, .02), (-.058, -.13, .014), .02, .015, .01)
    g.oeuf((0, 0, .71), (.088, .06, .1), .03)
    for s in (-1, 1): g.oeuf((s * .04, -.052, .742), (.036, .032, .036), .016); g.os((s * .02, .006, .845), (s * .098, .004, .815), .026, .03, .02)
    # Rabat : une seconde étoffe, plus courte, ceinte sous la poitrine.
    g.jupe([(.505, -.006, -.002, .135, .108, 1), (.6, -.002, -.002, .11, .086, .7), (.685, 0, -.002, .093, .07, .3)], 11, .24, 2.2, .008)
    g.fil([(.092 * math.sin(t), -.002 - .07 * math.cos(t), .69) for t in np.linspace(0, math.tau, 17)], .009, .008)
    g.fil([(-.095, -.01, .82), (-.05, -.06, .775), (0, -.074, .745), (.05, -.06, .775), (.095, -.01, .82)], .013, .014)
    g.os((0, 0, .83), (.002, -.008, .895), .03, .026, .02); tete(g, (.006, -.014, .935), cheveux=pose == 0, voile=pose == 1)
    if pose == 0:                            # offrande : une coupe tendue, l'autre main retient le voile
        bras(g, (-.115, 0, .8), (-.15, -.01, .655), (-.115, -.12, .635), .85); main_(g, (-.115, -.12, .635), (.1, -1, .1), .016)
        g.disque((-.108, -.175, .655), (0, .1, 1), .052, .01, bombe=-.3); g.oeuf((-.108, -.17, .67), (.02, .02, .012), .008)
        bras(g, (.115, 0, .8), (.165, .02, .66), (.172, -.03, .53), .85); main_(g, (.172, -.03, .53), (0, -.2, -1), .016)
        g.voile(.17, .56, lambda t: (.12 + .035 * t, .225 - .03 * t), lambda t: -.02 + 0 * t, .013 + pas * .5, 2, .024, .015)
        g.voile(.1, .82, lambda t: (-.12 + .02 * t, .13 - .02 * t), lambda t: .118 - .05 * t, .012 + pas * .5, 4, .024, .015)
    else:                                    # pleureuse : une main au visage, l'autre soutient le coude
        bras(g, (-.11, 0, .8), (-.1, -.09, .68), (-.03, -.085, .84), .85); main_(g, (-.03, -.085, .84), (.3, .1, 1), .016)
        bras(g, (.112, 0, .8), (.15, -.03, .655), (-.03, -.125, .66), .85); main_(g, (-.03, -.125, .66), (-1, 0, .1), .016)
        g.jupe([(.36, .0, .004, .148, .118, 1), (.6, .0, .004, .132, .1, .7), (.8, 0, .004, .118, .076, .3), (.86, 0, .008, .07, .058, .1)], 9, .22, 4., .03, devers=2.5)
    g.D = np.maximum(g.D, -g.Z); g.jupe([(-.02, 0, -.02, .19, .17, 0), (.012, 0, -.02, .185, .165, 0)], 1, 0, k=.004)
    return g.cuire(nom, tri)


def notable(nom, tri, pas):
    """Homme drapé dans l'himation : épaule nue, étoffe roulée à la taille et rejetée sur le bras."""
    g = Glaise((-.3, -.24, -.03), (.3, .24, 1.04), pas)
    jambe(g, (-.05, .005, .5), (-.055, -.02, .28), (-.058, .0, .055), (-.3, -1, 0), 1.05); jambe(g, (.055, 0, .5), (.075, -.05, .285), (.092, .0, .055), (.4, -1, 0), 1.05)
    g.jupe([(.1, .0, .004, .138, .118, 1), (.3, .0, .002, .124, .104, .9), (.48, 0, 0, .116, .088, .5), (.62, .01, 0, .092, .068, .2)], 10, .25, 2., .012, devers=-3.2)
    g.os((.055, -.02, .48), (.075, -.082, .3), .058, .05, .035)
    g.oeuf((0, -.002, .64), (.08, .058, .085), .02); g.oeuf((-.002, -.002, .735), (.102, .068, .088), .03)
    for s in (-1, 1): g.oeuf((s * .042, -.05, .765), (.044, .024, .033), .012); g.os((s * .028, .006, .86), (s * .1, .004, .82), .03, .034, .02)
    # Bourrelet en écharpe, de la hanche droite à l'épaule gauche, puis dans le dos.
    for dz, r in ((0, .024), (.03, .017), (-.028, .018)):
        g.fil([(-.1, .02, .555 + dz), (-.07, -.058, .56 + dz), (0, -.086, .6 + dz), (.07, -.075, .69 + dz), (.11, -.03, .795 + dz * .6), (.105, .04, .82 + dz * .4), (.03, .085, .72 + dz), (-.07, .07, .61 + dz), (-.1, .02, .555 + dz)], r, .012)
    g.voile(.2, .8, lambda t: (.1 + .02 * t, .215 - .04 * t), lambda t: -.01 + .02 * t, .015 + pas * .5, 2.4, .026, .02, .5)
    g.os((0, 0, .85), (0, -.006, .905), .034, .03, .02); tete(g, (-.004, -.012, .945), barbe=True)
    bras(g, (.125, .004, .81), (.168, -.01, .665), (.11, -.115, .64), 1., True); main_(g, (.11, -.115, .64), (-.2, -1, .2), .018)
    bras(g, (-.128, .004, .81), (-.185, -.02, .68), (-.19, -.1, .575)); main_(g, (-.19, -.1, .575), (0, -1, -.5), .018)
    g.D = np.maximum(g.D, -g.Z); g.jupe([(-.02, 0, -.02, .19, .17, 0), (.012, 0, -.02, .185, .165, 0)], 1, 0, k=.004)
    o = g.cuire(nom, tri); piquer(o, (-.2, -.17, 0), (-.19, -.118, .79), .008); return o


def cheval(nom, tri, pas, leve=0, tourne=0.):
    """Cheval d'attelage qui piaffe, encolure rouée. Longueur ≈ 1,7 pour 1,75 de haut ; avant vers -y."""
    g = Glaise((-.4, -1.12, -.03), (.4, .98, 1.86), pas); T = tourne
    g.os((0, -.3, 1.02), (0, .3, 1.03), .2, .195, .05); g.oeuf((0, -.38, 1.0), (.19, .19, .24), .06); g.oeuf((0, .4, 1.05), (.205, .23, .23), .06); g.oeuf((0, .02, .94), (.18, .3, .18), .05)
    for s in (-1, 1): g.oeuf((s * .085, .44, 1.0), (.12, .17, .21), .04); g.oeuf((s * .08, -.48, .95), (.09, .1, .14), .03); g.oeuf((s * .1, -.3, 1.05), (.1, .13, .19), .04)
    g.fil([(0, -.36, 1.12), (T * .3, -.55, 1.36), (T * .8, -.63, 1.56), (T, -.68, 1.63)], (.17, .125, .09, .075), .05)
    h = A(T, -.7, 1.62); av = A(T * 1.2, -.88, -.46); av /= np.linalg.norm(av)
    g.oeuf(h + av * .02, (.062, .09, .09), .03); g.os(h + av * .03, h + av * .3, .07, .042, .02); g.oeuf(h + av * .3, (.052, .056, .056), .02); g.oeuf(h + av * .08 + A(0, .02, -.045), (.05, .08, .06), .02)
    g.os(h + av * .3 + A(0, 0, -.03), h + av * .34 + A(0, -.005, -.05), .025, .02, .01)
    for s in (-1, 1):
        g.os(h + A(s * .038, .015, .06), h + A(s * .045, .0, .155), .022, .007, .01); g.oeuf(h + av * .11 + A(s * .058, -.01, .028), (.014, .02, .016), .008); g.oeuf(h + av * .33 + A(s * .034, -.012, .012), (.012, .014, .012), .006, retire=True)
    # Crinière taillée en brosse, queue nouée, harnais.
    g.fil([(T, -.64, 1.735), (T * .8, -.56, 1.63), (T * .4, -.46, 1.45), (0, -.27, 1.25)], (.035, .05, .06, .05), .02)
    g.fil([(0, .6, 1.18), (.01, .72, 1.12), (.02, .78, .92), (.03, .76, .66), (.02, .8, .45)], (.045, .05, .06, .055, .02), .03)
    g.fil([(.2 * math.sin(t), -.4 - .05 * math.cos(t), 1.06 + .26 * math.cos(t)) for t in np.linspace(0, math.tau, 17)], .02, .008); g.fil([(.215 * math.sin(t), -.16, 1.03 + .22 * math.cos(t)) for t in np.linspace(0, math.tau, 17)], .018, .008)
    def patte(x, av_, P, r):
        g.fil([(x * q[0], q[1], q[2]) for q in P], r, .025); a, b = P[-1], P[-2]
        d = A(0, b[1] - a[1], b[2] - a[2]); d /= np.linalg.norm(d); f = A(x * a[0], a[1], a[2]); g.os(f + d * .02, f - d * .05, .036, .05, .008)
    an, ar = (.095, .06, .043, .047, .029, .034), (.13, .085, .048, .056, .032, .036)
    for s, up in ((-1, leve in (1, 3)), (1, leve == 2)):
        x = s * .115
        patte(x, 1, [(1, -.4, .92), (1, -.44, .72), (1, -.62, .66), (1, -.66, .62), (1, -.6, .42), (1, -.56, .36)] if up else [(1, -.38, .92), (1, -.4, .7), (1, -.41, .52), (1, -.42, .47), (1, -.42, .2), (1, -.45, .07)], an)
    for s, up in ((-1, leve == 2), (1, leve == 3)):
        x = s * .12; q = .1 if up else 0.
        patte(x, 0, [(1, .42, .95), (1, .36, .74), (1, .55 + q, .55), (1, .57 + q, .5), (1, .51 + q * .5, .22 + q * .6), (1, .46 + q * .3, .07 + q * .7)], ar)
    return g.cuire(nom, tri, 'bronze')


def lion(nom, tri, pas):
    """Lion en marche, tête tournée, crinière en mèches."""
    g = Glaise((-.34, -.85, -.03), (.34, .95, 1.12), pas)
    g.os((0, -.2, .66), (0, .36, .62), .17, .135, .05); g.oeuf((0, -.3, .64), (.17, .18, .23), .05); g.oeuf((0, .42, .62), (.15, .18, .18), .05)
    g.oeuf((0, -.38, .8), (.23, .24, .26), .05); g.oeuf((0, -.3, .62), (.2, .16, .22), .05)
    t = np.arctan2(g.X, g.Z - .8); m = np.exp(-((np.hypot(g.X, g.Z - .8) - .2) / .1) ** 2) * np.exp(-((g.Y + .36) / .22) ** 2); g.D -= .028 * m * np.sin(t * 9 + g.Y * 14)
    g.oeuf((0, -.56, .86), (.115, .12, .12), .03); g.oeuf((0, -.67, .82), (.07, .09, .058), .025); g.oeuf((0, -.66, .755), (.052, .07, .025), .012); g.oeuf((0, -.74, .845), (.03, .02, .018), .01)
    for s in (-1, 1):
        g.oeuf((s * .05, -.655, .885), (.02, .02, .015), .008, retire=True); g.oeuf((s * .1, -.5, .985), (.04, .025, .042), .015)
    for x, P in ((-.1, [(-.3, .56), (-.4, .34), (-.46, .12), (-.47, .04)]), (.1, [(-.26, .56), (-.22, .33), (-.2, .12), (-.22, .04)]), (-.1, [(.42, .55), (.34, .36), (.5, .2), (.46, .04)]), (.1, [(.46, .55), (.5, .36), (.68, .2), (.64, .04)])):
        g.fil([(x, *q) for q in P], (.095, .065, .045, .042), .03); g.os((x, P[-1][0], .035), (x, P[-1][0] - .09, .03), .045, .04, .015)
    g.fil([(0, .56, .66), (.03, .7, .55), (.05, .78, .35), (.05, .86, .27), (.04, .92, .36)], (.035, .028, .026, .028, .045), .015)
    g.D = np.maximum(g.D, -g.Z); return g.cuire(nom, tri, 'bronze')


def mufle(nom, tri, pas):
    """Tête de lion de gargouille, gueule ouverte ; l'arrière plat contre la corniche (y = 0)."""
    g = Glaise((-.33, -.5, -.36), (.33, .06, .34), pas)
    g.oeuf((0, -.02, 0), (.27, .2, .28), .02); t = np.arctan2(g.X, g.Z); g.D -= .03 * np.sin(t * 11) * np.clip((np.hypot(g.X, g.Z) - .12) / .1, 0, 1)
    g.oeuf((0, -.17, .02), (.17, .16, .17), .03); g.oeuf((0, -.32, -.01), (.105, .1, .07), .03); g.oeuf((0, -.28, -.13), (.08, .09, .035), .015); g.oeuf((0, -.4, .03), (.045, .03, .028), .01)
    for s in (-1, 1): g.oeuf((s * .075, -.31, .075), (.032, .03, .024), .01, retire=True); g.os((s * .03, -.33, .1), (s * .12, -.28, .12), .025, .02, .015); g.oeuf((s * .17, -.12, .19), (.06, .035, .06), .015)
    g.oeuf((0, -.36, -.085), (.062, .1, .03), .01, retire=True); g.D = np.maximum(g.D, g.Y - .02)
    return g.cuire(nom, tri, 'or')


# === Le monument ================================================================================
vider()
CO = lambda a, b, z0, z1, s: [(a + s * .1, b + s * .1, z0), (a + s * .16, b + s * .16, z0 + (z1 - z0) * .22), (a + s * .5, b + s * .5, z0 + (z1 - z0) * .42), (a + s * .56, b + s * .56, z0 + (z1 - z0) * .5),
                              (a + s * .92, b + s * .92, z0 + (z1 - z0) * .62), (a + s, b + s, z0 + (z1 - z0) * .72), (a + s, b + s, z1)]
w = M('blocs', 'appareil')
bat = lambda a0, b0, z0, a1, b1, z1, n: [(a0 + (a1 - a0) * i / n, b0 + (b1 - b0) * i / n, z0 + (z1 - z0) * i / n) for i in range(n + 1)]
w.ceinture(bat(8.86, 8.04, -1.6, 8.61, 7.71, 3.6, 4), (13, 12), (OX, OY))
w.ceinture(bat(8.26, 7.2, 4.3, 7.8, 7.02, 8.92, 4), (13, 12))
w.ceinture(bat(7.77, 6.96, 9.5, 6.9, 6.38, 13.74, 4), (12, 11))
fini(w.objet(), (.80, .72, .62), .02, 1.4, .26, (1.9, .8))
c = M('corniches')
c.ceinture(CO(8.6, 7.7, 3.55, 4.4, .2) + [(8.0, 6.5, 4.4)], (10, 9), (OX, OY))
c.ceinture(CO(7.78, 7.0, 8.86, 9.53, .22) + [(7.6, 6.8, 9.53)], (10, 9))
c.ceinture(CO(6.88, 6.34, 13.68, 14.3, .14) + [(4.4, 3.8, 14.3)], (10, 9))
c.ceinture([(9.95, 9.1, -1.2), (9.95, 9.1, .12), (9.35, 8.5, .12), (9.35, 8.5, .5), (8.6, 7.8, .5)], (10, 9), (OX, OY))       # degrés du pied
fini(c.objet(), (.74, .66, .56), .03, .9)

# Cella et ses pilastres.
k = M('cella', 'appareil'); CA, CB = 4.5, 3.9
k.ceinture([(CA, CB, 14.2), (CA, CB, 16.8), (CA, CB, 19.4), (CA, CB, 22.16), (0, 0, 22.16)], (7, 6))
for s in (-1, 1):
    for i in range(6):
        t = -CA + .45 + (2 * CA - .9) * i / 5; u = -CB + .4 + (2 * CB - .8) * i / 5
        y0, y1 = sorted((s * CB, s * (CB + .14))); k.boite(t - .36, t + .36, y0, y1, 14.25, 20.6 + .0 * i, 'dhgra'.replace('a' if s < 0 else 'd', ''))
        x0, x1 = sorted((s * CA, s * (CA + .14))); k.boite(x0, x1, u - .33, u + .33, 14.25, 20.6, 'dhgra'.replace('g' if s > 0 else 'r', ''))
fini(k.objet(), (.74, .64, .54), .02, 1.2, .24, (1.5, .9))

# === Colonnade : piédestaux peints, colonnes ioniques cannelées ===================================
import cv2


def silhouette(traits, ronds=(), pleins=()):
    """Combattant de relief : membres en traits, têtes et boucliers en ronds, étoffes en pleins, réunis en un seul contour."""
    q = np.zeros((260, 260), np.uint8); p = lambda x, z: (int(30 + 200 * x), int(230 - 200 * z))
    for (*P, e) in traits: cv2.polylines(q, [np.array([p(*a) for a in P], np.int32)], False, 255, int(200 * e))
    for x, z, a, b, t in ronds: cv2.ellipse(q, p(x, z), (int(200 * a), int(200 * b)), t, 0, 360, 255, -1)
    for P in pleins: cv2.fillPoly(q, [np.array([p(*a) for a in P], np.int32)], 255)
    q = (cv2.GaussianBlur(q, (0, 0), 2) > 127).astype(np.uint8)
    c = max(cv2.findContours(q, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)
    return [((x - 30) / 200, (230 - z) / 200) for x, z in cv2.approxPolyDP(c, 3.2, True)[:, 0].tolist()]


FIG = [
    # Fantassin fendu en avant, bouclier rond, lance.
    silhouette([((.45, .45), (.68, .3), (.66, .03), (.74, .02), .085), ((.42, .45), (.24, .24), (.05, .05), (.0, .1), .08), ((.45, .45), (.5, .72), .15), ((.5, .76), (.3, .8), (.36, .62), .06), ((.02, .5), (.98, .8), .025)],
               [(.53, .9, .06, .075, 10), (.72, .64, .1, .17, 8)], [[(.36, .52), (.56, .52), (.6, .34), (.3, .32)]]),
    # Cavalière sur un cheval cabré.
    silhouette([((.3, .38), (.62, .5), .19), ((.66, .54), (.8, .76), .12), ((.8, .78), (.94, .68), .075), ((.24, .36), (.3, .18), (.2, .02), .06), ((.3, .36), (.42, .18), (.36, .02), .055), ((.66, .46), (.86, .42), (.84, .28), .05), ((.68, .42), (.8, .3), (.74, .2), .045), ((.2, .42), (.08, .34), (.05, .16), .045),
                ((.46, .56), (.48, .8), .11), ((.5, .54), (.6, .38), (.54, .26), .06), ((.48, .82), (.3, .92), .045)], [(.51, .93, .05, .065, 0)], [[(.42, .82), (.46, .66), (.2, .62), (.24, .72)]]),
    # Homme à genoux qui se couvre du bouclier.
    silhouette([((.48, .36), (.3, .3), (.12, .04), (.02, .04), .08), ((.5, .36), (.74, .4), (.74, .04), (.84, .03), .08), ((.48, .36), (.42, .62), .14), ((.4, .64), (.2, .5), (.1, .62), .055), ((.42, .66), (.62, .72), .06)],
               [(.44, .8, .055, .07, -12), (.72, .72, .09, .16, -14)], [[(.34, .46), (.54, .46), (.66, .28), (.36, .24)]]),
    # Femme à la hache, manteau qui vole.
    silhouette([((.5, .46), (.64, .26), (.76, .03), (.84, .03), .075), ((.48, .46), (.38, .24), (.26, .03), (.18, .03), .075), ((.5, .46), (.48, .72), .13), ((.48, .76), (.66, .9), (.52, .98), .05), ((.46, .74), (.34, .84), (.46, .97), .05), ((.36, .99), (.8, .92), .028)],
               [(.5, .87, .05, .065, 0)], [[(.4, .54), (.6, .54), (.68, .3), (.34, .28)], [(.4, .78), (.42, .6), (.1, .5), (.02, .62), (.16, .7)]]),
]


def relief(m, o, u, n, l, h, i, flip=False):
    """Figure plate posée sur un panneau : o coin bas gauche, u direction, n normale."""
    F = FIG[i % 4]; F = [(1 - x, z) for x, z in F][::-1] if flip else F
    V = [Vector(o) + Vector(u) * (x * l) + Vector((0, 0, z * h)) + Vector(n) * .022 for x, z in F]
    vs = [m.bm.verts.new(v) for v in V]; f = m.bm.faces.new(vs); f.normal_update()
    if f.normal.dot(Vector(n)) < 0: f.normal_flip()


pr, pf = M('peints'), M('figures')
pc = M('moulures')


def piedestal(x, y, tx, ty, i):
    """tx, ty : -1/0/1, côtés extérieurs, seuls à porter un relief."""
    z = 14.3; e = .37
    pr.boite(x - e, x + e, y - e, y + e, z + .05, z + .44, 'dgra'); pc.boite(x - e - .04, x + e + .04, y - e - .04, y + e + .04, z - .02, z + .06, 'dhgra'); pc.boite(x - e - .04, x + e + .04, y - e - .04, y + e + .04, z + .42, z + .49, 'dhbgra')
    pr.tour(x, y, [(.31, z + .49), (.31, z + .76)], 8); pc.tour(x, y, [(.31, z + .74), (.35, z + .77), (.35, z + .82), (.0, z + .82)], 8)
    if ty: relief(pf, (x - .3 * -ty, y + ty * e, z + .08), (-ty, 0, 0), (0, ty, 0), .6, .33, i, i % 2)
    if tx: relief(pf, (x + tx * e, y - .3 * tx, z + .08), (0, tx, 0), (tx, 0, 0), .6, .33, i + 1, i % 2)


def volute(m, x, y, z, r, axe):
    """Chapiteau ionique : échine, coussinet à deux rouleaux, œil, abaque. axe 0 : volutes vues de -y/+y."""
    P = lambda a, b, h: (x + a, y + b, h) if not axe else (x - b, y + a, h)
    dehors = -math.copysign(1, x) if axe else math.copysign(1, y)
    m.tour(x, y, [(r * 1.0, z - .02), (r * 1.3, z + .08), (r * 1.3, z + .12)], 10)
    q, l, R = r * 1.42, r * 1.12, .125
    for s in (-1, 1):
        C = [(s * q + R * math.cos(math.tau * i / 8), z + .1 + R * math.sin(math.tau * i / 8)) for i in range(8)]
        for i in range(8):
            a, b = C[i], C[(i + 1) % 8]; m.f(P(a[0], -l, a[1]), P(a[0], l, a[1]), P(b[0], l, b[1]), P(b[0], -l, b[1]))
        for t in (-1, 1):                    # joue creusée, œil saillant ; simple rouleau côté galerie
            if t != dehors: m.f(*[P(a, t * l, h) for a, h in (C if t < 0 else C[::-1])]); continue
            I = [((a - s * q) * .72 + s * q, (h - z - .1) * .72 + z + .1) for a, h in C]
            for i in range(8):
                j = (i + 1) % 8; F = [P(C[i][0], t * l, C[i][1]), P(C[j][0], t * l, C[j][1]), P(I[j][0], t * (l - .03), I[j][1]), P(I[i][0], t * (l - .03), I[i][1])]; m.f(*(F if t < 0 else F[::-1]))
                T = [P(I[i][0], t * (l - .03), I[i][1]), P(I[j][0], t * (l - .03), I[j][1]), P(s * q, t * (l + .015), z + .1)]; m.f(*(T if t < 0 else T[::-1]))
    for t in (-1, 1):
        F = [P(-q, t * l, z + .12), P(q, t * l, z + .12), P(q, t * l, z + .225), P(-q, t * l, z + .225)]; m.f(*(F if t < 0 else F[::-1]))
    F = [P(-q, -l, z + .12), P(q, -l, z + .12), P(q, l, z + .12), P(-q, l, z + .12)]; m.f(*F[::-1])
    e = r * 1.62; m.boite(x - e, x + e, y - e, y + e, z + .215, z + .31, 'dhbgra')


def creuser(o):
    """Ombre au fond des cannelures : en plein soleil, elles disparaîtraient."""
    a = o.data.color_attributes['Col']
    for v in o.data.vertices:
        x, y, z = v.co; r = min(math.hypot(x - p[0], y - p[1]) for p in pos)
        if ZB + .2 < z < Z1 + .03 and r < .27 * (1 - .2 * ((z - ZB) / (Z1 - ZB)) ** 1.6) * .9: a.data[v.index].color = (.36, .33, .28, 1)
    return o


m = M('colonnes', 'marbre'); AX, AY = 6.56, 6.0; ZB, ZH = 15.12, 22.1; Z1 = ZH - .31
pos = [(-AX + 2 * AX * i / 9, s * AY, 0, s, 0) for s in (-1, 1) for i in range(10)] + [(s * AX, -AY + 2 * AY * i / 9, s, 0, 1) for s in (-1, 1) for i in range(1, 9)]
pos = [(x, y, (math.copysign(1, x) if abs(abs(x) - AX) < .01 else 0), (math.copysign(1, y) if abs(abs(y) - AY) < .01 else 0), a) for x, y, _, _, a in pos]
BRISE = {}
for i, (x, y, *_) in enumerate(pos):
    if x < NX - .2 and y > NY + .2: BRISE[i] = hz.choice((16.0, 17.1, 18.3, 19.2))
for i, (x, y, tx, ty, axe) in enumerate(pos):
    piedestal(x, y, tx, ty, i); r = .27; g = lambda z: r * (1 - .2 * ((z - ZB) / (Z1 - ZB)) ** 1.6)
    base = [(r * 1.4, ZB), (r * 1.42, ZB + .07), (r * 1.16, ZB + .12), (r * 1.26, ZB + .19), (r * 1.05, ZB + .25)]
    if i in BRISE:
        h = BRISE[i]; q = M(f'brise{i}', 'marbre'); q.tour(x, y, base, 10); q.tour(x, y, [(g(z), z, 1) for z in (ZB + .24, (ZB + h) / 2, h)] + [(.01, h - .1, 0)], 20, .19); o = q.objet()
        for v in o.data.vertices:
            if v.co.z > h - .15: v.co.z += .5 * bruit(v.co * 2.3) + (v.co.x - x) * .35 * (1 if i % 2 else -1)
        creuser(fini(o, (.80, .74, .63), .01, .8)); continue
    m.tour(x, y, base, 10); m.tour(x, y, [(g(z), z, 1) for z in (ZB + .24, 18.4, Z1 + .02)], 20, .19)
    volute(m, x, y, Z1, g(Z1), axe)
creuser(fini(m.objet(), (.80, .74, .63), .005, 1.3))
fini(pr.objet(), ROUGE, .008, .6); fini(pf.objet(), PALE, .008, .6); fini(pc.objet(), (.76, .66, .56), .01, .6)

# === Entablement, corniche, vingt-quatre degrés ===================================================
t = M('toit')
E = [(4.3, 3.7, 22.12), (5.9, 5.4, 22.12), (6.72, 6.2, 22.1), (6.76, 6.24, 22.2), (7.0, 6.56, 22.27), (7.1, 6.68, 22.3), (7.1, 6.68, 22.4), (7.0, 6.56, 22.48), (6.98, 6.54, 22.95)]
a0, b0, a1, b1, z0, z1 = 6.98, 6.54, 1.43, 1.36, 22.95, 27.87
for i in range(24):
    u = (i + 1) / 24; a, b = a0 + (a1 - a0) * u, b0 + (b1 - b0) * u; z = z0 + (z1 - z0) * u
    E += [(a, b, z - (z1 - z0) / 24), (a, b, z)]
t.ceinture(E, (6, 5), coupe=True)
t.ceinture([(1.43, 1.36, 27.7), (1.43, 1.36, 28.62), (1.54, 1.47, 28.68), (1.58, 1.5, 28.78), (1.58, 1.5, 28.86), (1.2, 1.12, 28.9), (1.2, 1.12, 29.4), (1.3, 1.22, 29.46), (1.3, 1.22, 29.58), (0, 0, 29.6)], (3, 3))
fini(t.objet(), (.74, .66, .56), .02, .9)

# === Frise entre les blocs : combats et triglyphes de bronze =====================================
fr, ff, fb = M('frise'), M('frise2'), M('barres', 'bronze'); Z0, Z1_ = 9.56, 10.22
for face in range(4):
    lg, pr_ = ((7.78, 6.98) if face % 2 == 0 else (6.98, 7.78)); n = 13 if face % 2 == 0 else 12; ang = face * math.pi / 2
    R = lambda u, d, z: (u * math.cos(ang) + d * math.sin(ang), u * math.sin(ang) - d * math.cos(ang), z)     # d : saillie
    fr.f(R(-lg, pr_ + .05, Z0), R(lg, pr_ + .05, Z0), R(lg, pr_ + .05, Z1_), R(-lg, pr_ + .05, Z1_)); fr.f(R(-lg, pr_ + .05, Z1_), R(lg, pr_ + .05, Z1_), R(lg, pr_ - .25, Z1_ + .02), R(-lg, pr_ - .25, Z1_ + .02))
    N = R(0, 1, 0); U = R(1, 0, 0)
    for i in range(n + 1):
        x = -lg + 2 * lg * i / n
        for j in (-1, 0, 1):
            q = max(-lg + .05, min(lg - .05, x + j * .13)); P = [R(q - .055, pr_ + .04, 0), R(q, pr_ + .14, 0), R(q + .055, pr_ + .04, 0)]
            if abs(x) > lg - .01 and j * x > 0: continue
            for a, b in zip(P, P[1:]): fb.f((*a[:2], Z0), (*b[:2], Z0), (*b[:2], Z1_ + .05), (*a[:2], Z1_ + .05))
        if i < n and hz.random() < .94:
            relief(ff, R(x + .24, pr_ + .05, Z0 + .04), (U[0], U[1], 0), (N[0], N[1], 0), 2 * lg / n - .48, .56, i + face, i % 2)
fini(fr.objet(), ROUGE, .004, .6); fini(ff.objet(), PALE, .004, .6); fini(fb.objet(), BRONZE, .004, .6)

# === Mufles dorés, clous de bronze ===============================================================
mu = mufle('mufle', 72, .035)
def poser_sur(o, face, u, d, z, s, **k): return poser(copie(o), u * math.cos(face * math.pi / 2) + d * math.sin(face * math.pi / 2), u * math.sin(face * math.pi / 2) - d * math.cos(face * math.pi / 2), z, rz=face * math.pi / 2, s=s, **k)
L_ = []
for face in range(4):
    lg, pr_ = ((6.95, 6.4) if face % 2 == 0 else (6.4, 6.95))
    for i in range(7):
        if face > 1 and hz.random() < .4: continue
        L_.append(poser_sur(mu, face, -lg + 2 * lg * (i + .5) / 7 * 1.0, pr_ + .02, 13.3, .55))
b = M('clous', 'bronze')
for face in range(4):
    lg, pr_ = ((8.62, 7.72) if face % 2 == 0 else (7.72, 8.62)); ang = face * math.pi / 2
    for i in range(8):
        u = -lg + .5 + (2 * lg - 1) * i / 7; o = (u, pr_)
        g = lambda q, j: ((lambda r, h: ((u + r * math.cos(math.tau * q / 8)) * math.cos(ang) + (pr_ + h) * math.sin(ang) + OX, (u + r * math.cos(math.tau * q / 8)) * math.sin(ang) - (pr_ + h) * math.cos(ang) + OY, 3.22 + r * math.sin(math.tau * q / 8)))(*((.2, .0), (.17, .1), (.0, .17))[j]))
        b.grille(g, range(9), range(3))
fini(b.objet(), BRONZE, .004)

# === Statues =====================================================================================
T = 505
S = [guerrier('g', T, .012), femme('f', T, .011), notable('n', T, .011), femme('p', T, .011, 1)]
def statue(i, x, y, rz, h=1.55, dos=False):
    o = copie(S[i])
    if dos: alleger(o, .6)                 # face nord, toujours dans l'ombre
    poser(o, x, y, 4.42, rz=rz + hz.uniform(-.2, .2), s=h * hz.uniform(.96, 1.04)); L_.append(o)
YS = OY - 7.995 + .37
for i, x in zip((0, 2, 0, 1, 0, 2, 3, 0), (-6.71, -4.95, -2.98, -.99, .98, 2.72, 5.07, 7.05)): statue(i, x, YS, 0)
for i, y in zip((3, 0, 1, 2, 0, 3, 0, 2), (-6.1, -4.3, -2.6, -.9, .9, 2.7, 4.4, 6.1)): statue(i, 8.57, y, math.pi / 2)
for i, x in ((1, 5.6), (0, 2.3), (2, -1.2)): statue(i, x, 7.42, math.pi, dos=True)
for i, y in ((0, -5.2), (3, -1.6), (2, 1.9)): statue(i, -8.5, y, -math.pi / 2, dos=True)
for o in S + [mu]: bpy.data.objects.remove(o)
# Les deux grands guerriers en avant, sur leurs piles.
G = guerrier('grand', 2100, .0075, fine=1200)
for x, y, z, rz in ((2.05, -21.1, 2.3, .42), (-14.2, -19.8, 2.2, .3)):
    o = copie(G); poser(o, x, y, z - .02, rz=rz, s=3.0); L_.append(o)
    p = M('pile', 'appareil'); p.ceinture([(.74, .74, -1.6), (.74, .74, .2), (.72, .72, 1.85)], (2, 2)); q = p.objet(); poser(q, x, y, 0, rz=rz); fini(q, (.70, .60, .50), .02, .9, .24, (.9, .6))
    p = M('chapeau'); p.ceinture([(.9, .9, -1.6), (.9, .9, .3), (.74, .74, .42)], (2, 2)); p.ceinture(CO(.72, .72, 1.8, z, .2) + [(0, 0, z)], (3, 3)); q = p.objet(); poser(q, x, y, 0, rz=rz); fini(q, (.66, .57, .48), .02, .7)
bpy.data.objects.remove(G)

# === Quadrige et lions ===========================================================================
Q = .74; q0 = 29.58
for i, (l, tr) in enumerate(((1, -.05), (2, .03), (1, .04), (3, -.03))):
    L_.append(poser(cheval(f'cheval{i}', 800, .034, l, tr), (i - 1.5) * .56, -.28 + .05 * (i in (1, 2)), q0, rz=(i - 1.5) * -.05, s=Q))
aur = Glaise((-.5, -.5, .2), (.5, .55, 1.3), .035)                      # caisse du char, ouverte derrière
aur.plus(np.maximum(np.maximum(np.hypot(aur.X / .42, aur.Y / .4) - 1, -(np.hypot(aur.X / .35, aur.Y / .33) - 1)) * .35, np.maximum(np.maximum(.42 - aur.Z, aur.Z - (.95 - .28 * (aur.Y + .4))), aur.Y - .3)), 0)
aur.plus(np.maximum(np.hypot(aur.X / .42, aur.Y / .4) - 1, np.abs(aur.Z - .44) - .04) * .4, .01); aur.os((0, -.3, .44), (0, -.5, .6), .04)
L_.append(poser(aur.cuire('char', 420, 'bronze'), 0, .72, q0, s=.95))
ro = M('roues', 'bronze')
for s in (-1, 1):
    x = s * .5; n = 14
    for r0, r1 in ((.36, .29),):
        P = [[(x + dx, .72 + r * math.sin(math.tau * i / n), q0 + .37 + r * math.cos(math.tau * i / n)) for i in range(n + 1)] for dx, r in ((-.035, r1), (-.035, r0), (.035, r0), (.035, r1), (-.035, r1))]
        ro.grille(lambda i, j: P[j][i], range(n + 1), range(5))
    for i in range(6):
        a = math.tau * i / 12; ca, sa = math.cos(a), math.sin(a); c_ = Vector((x, .72, q0 + .37)); d = Vector((0, sa, ca)); e = Vector((0, ca, -sa)) * .022; k = Vector((.02, 0, 0))
        for u, v in ((e, k), (k, -e), (-e, -k), (-k, e)): ro.f(c_ - d * .3 + u, c_ - d * .3 + v, c_ + d * .3 + v, c_ + d * .3 + u)
o = ro.objet(); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); L_.append(o)
au = femme('aurige', 560, .012); au.data.materials.clear(); au.data.materials.append(matiere('bronze')); L_.append(poser(au, 0, .7, q0 + .42, s=1.12))
li = lion('lion', 560, .03)
for x, y, rz in ((-6.75, -6.3, -.78), (6.75, -6.3, .78), (6.75, 6.3, 2.36)):
    L_.append(poser(copie(li), x, y, 22.93, rz=rz, s=.62))
bpy.data.objects.remove(li)
bpy.context.view_layer.update()
for o in L_:
    n = o.data.materials[0].name; peindre(o, VERT if n == 'marbre' else (.62, .42, .13) if n == 'or' else (.62, .42, .20), 0)

# === Ce que l'effondrement a laissé ===============================================================
for i in range(30):
    d = hz.uniform(0, 1); x, y = (hz.uniform(-13.5, -8.8), hz.uniform(1.5, 12.5)) if i % 2 else (hz.uniform(-11, 1.5), hz.uniform(9.3, 13.5)); k_ = hz.uniform(.45, 1.15)
    if i > 24: x, y = [(-11.6, -6.5), (11.6, -3), (-6., -11.2), (12.3, 6), (10.8, 9.2)][i - 25]; k_ = hz.uniform(.35, .7)
    b = boite(f'e{i}', k_ * 1.7, k_ * 1.05, k_ * .7, .06, 1); mailler(b, 1. + k_ * .2); poser(b, x, y, hz.uniform(-.3, .25) * k_ + .1, rz=hz.uniform(0, 3), rx=hz.uniform(-.5, .5), ry=hz.uniform(-.5, .5))
    bpy.context.view_layer.update(); eroder(b, .08, .8, .1, i); peindre(b, (.76, .68, .58), 0)
for i, (x, y, rz, k_) in enumerate(((-5.6, 4.9, .3, .8), (-5.3, 3.2, 1.2, .55), (-3.9, 4.8, -.4, .6), (-6.1, 3.6, .9, .45))):      # restés sur le stylobate
    b = boite(f's{i}', k_ * 1.6, k_, k_ * .6, .05, 1); mailler(b, .8); poser(b, x, y, 14.28, rz=rz, rx=.12 * (i % 2)); bpy.context.view_layer.update(); eroder(b, .06, .8, .1, i); peindre(b, (.84, .75, .63), 0)
for i, (x, y, z, rz, l) in enumerate(((-11.8, 3.4, .25, .4, 2.6), (-9.9, 10.9, .3, 1.9, 1.7), (-5.2, 11.6, .25, 1.2, 2.2), (-12.6, 8.2, .1, 2.6, 1.2), (-8.55, 4.6, 4.65, 1.5, 1.6))):
    f = M(f'tambour{i}', 'marbre'); f.tour(0, 0, [(0, -l / 2, 0), (.26, -l / 2, 1), (.25, 0, 1), (.245, l / 2, 1), (0, l / 2 + .05, 0)], 20, .19); o = f.objet(); poser(o, x, y, z, rz=rz, rx=math.pi / 2 - .08); fini(o, (.82, .76, .64), .02, .7)

R_ = Matrix.Rotation(CAP, 4, 'Z')
for o in bpy.data.objects: o.matrix_world = R_ @ o.matrix_world
finir('mausolee', angle=58, precision=13)
brut = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'mausolee-brut.glb'); sortie = f'{RACINE}/public/abysse/mausolee.glb'
subprocess.run(['npx', '--yes', 'gltfpack@1.3', '-i', brut, '-o', sortie, '-cc', '-km', '-kv', '-vtf', '-vp', '13', '-vt', '10', '-vn', '5', '-vc', '5'], check=True, cwd=RACINE)
print(f'{os.path.getsize(sortie) / 1024:.0f} Ko')
