"""Le Trésor de Pétra, d'après l'affiche 08 : une façade taillée au fond d'une niche, dans la falaise.

Repère de travail : x vers la droite, d distance horizontale depuis l'œil, z hauteur. Blender : y = d - 30.
Les colonnes latérales sont en retrait et la quatrième est rompue : c'est ce qui laisse les lettres
passer devant ou derrière exactement comme sur l'affiche.
"""
from commun import *
from mathutils.noise import noise_vector, noise as bruit

D0 = 30.
SOL, ARC, ATT, ORD2 = 4.2, 13.12, 16.0, 16.35      # porche, dessous de l'architrave, plafond, sol de l'étage
XC = (1.86, 4.35, 9.05)                             # axes des colonnes
DC, DK, DL, DM, DF = 17.35, 20.3, 20.72, 22.5, 25.0   # colonnes du porche, colonnes latérales, leur entablement, mur des côtés, fond
hz = random.Random(5)
V = lambda x, d, z: Vector((x, d - D0, z))


def veines(p, clair=1.):
    """Grès : bancs ondulés rose, crème, ocre et lie-de-vin."""
    w = p.z * .62 + p.x * .05 + 1.5 * bruit(p * .09) + .55 * bruit(p * .31 + Vector((3, 7, 1)))
    c = [(.80, .42, .27), (.90, .60, .42), (.72, .32, .21), (.84, .47, .28), (.60, .25, .20), (.92, .66, .47), (.76, .37, .24)]
    i = math.floor(w); f = w - i; f = f * f * (3 - 2 * f)
    a, b = c[i % 7], c[(i + 1) % 7]
    k = clair * (.9 + .22 * bruit(p * .8))
    return [min(1, (a[j] + (b[j] - a[j]) * f) * k) for j in range(3)]


def peindre(o, clair=1.):
    me = o.data; M = o.matrix_world
    a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', [x for v in me.vertices for x in (*veines(M @ v.co, clair), 1)])
    return o


def user(o, force=.035, ech=1.):
    """Usure qui ne décolle pas les pièces : le même bruit partout, en position absolue."""
    M = o.matrix_world; I = M.inverted()
    for v in o.data.vertices:
        p = M @ v.co
        v.co = I @ (p + noise_vector(p / ech) * force + noise_vector(p * 3.1 / ech) * force * .4)
    return o


def fini(o, clair=1., force=.03, ech=1.):
    bpy.context.view_layer.update()
    user(o, force, ech); return peindre(o, clair)


class M:
    def __init__(s, nom, mat='pierre'):
        s.nom, s.mat, s.bm, s.c = nom, mat, bmesh.new(), {}

    def v(s, x, d, z):
        k = (round(x, 3), round(d, 3), round(z, 3))
        if k not in s.c:
            s.c[k] = s.bm.verts.new(V(x, d, z))
        return s.c[k]

    def f(s, *p):
        r = []
        for q in p:
            w = s.v(*q)
            if w not in r:
                r.append(w)
        if len(r) > 2:
            try:
                s.bm.faces.new(r)
            except ValueError:
                pass

    def grille(s, f, us, vs, saute=None):
        for i in range(len(us) - 1):
            for j in range(len(vs) - 1):
                if not (saute and saute(i, j)):
                    s.f(f(us[i], vs[j]), f(us[i + 1], vs[j]), f(us[i + 1], vs[j + 1]), f(us[i], vs[j + 1]))

    def mur(s, x0, x1, d, z0, z1, pas=1.2, trous=()):
        """Mur face à l'œil, percé de baies (x0, x1, z0, z1)."""
        def div(a, b, fixes):
            r = sorted({a, b, *[q for q in fixes if a < q < b]}); o = []
            for p, q in zip(r, r[1:]):
                n = max(1, round((q - p) / pas)); o += [p + (q - p) * i / n for i in range(n)]
            return o + [b]
        us = div(x0, x1, [q for t in trous for q in t[:2]]); vs = div(z0, z1, [q for t in trous for q in t[2:]])
        dans = lambda i, j: any(t[0] - 1e-4 <= us[i] and us[i + 1] <= t[1] + 1e-4 and t[2] - 1e-4 <= vs[j] and vs[j + 1] <= t[3] + 1e-4 for t in trous)
        s.grille(lambda x, z: (x, d, z), us, vs, dans)

    def cote(s, x, d0, d1, z0, z1, sens, pas=1.4):
        """Paroi de profil, normale vers sens*x."""
        n, m = max(1, round((d1 - d0) / pas)), max(1, round((z1 - z0) / pas))
        ds = [d0 + (d1 - d0) * i / n for i in range(n + 1)]
        s.grille(lambda d, z: (x, d, z), ds if sens > 0 else ds[::-1], [z0 + (z1 - z0) * j / m for j in range(m + 1)])

    def plat(s, x0, x1, d0, d1, z, sens, pas=1.4):
        n, m = max(1, round((x1 - x0) / pas)), max(1, round((d1 - d0) / pas))
        xs = [x0 + (x1 - x0) * i / n for i in range(n + 1)]
        s.grille(lambda x, d: (x, d, z), xs if sens > 0 else xs[::-1], [d0 + (d1 - d0) * j / m for j in range(m + 1)])

    def boite(s, x0, x1, d0, d1, z0, z1, faces='dhbgra', pas=1.3):
        if 'd' in faces: s.mur(x0, x1, d0, z0, z1, pas)
        if 'h' in faces: s.plat(x0, x1, d0, d1, z1, 1, pas)
        if 'b' in faces: s.plat(x0, x1, d0, d1, z0, -1, pas)
        if 'g' in faces: s.cote(x0, d0, d1, z0, z1, -1, pas)
        if 'r' in faces: s.cote(x1, d0, d1, z0, z1, 1, pas)
        if 'a' in faces:
            s.grille(lambda x, z: (x, d1, z), [x1, x0], [z0, z1])

    def moulure(s, chemin, profil, pas=1.3, bouts=True, z=0., fz=None):
        """Profil [(saillie, z)…] de bas en haut, balayé le long d'un chemin en plan [(x, d)…], de gauche à droite."""
        P = [Vector(p) for p in chemin]
        nor = [Vector(((b - a).y, -(b - a).x)).normalized() for a, b in zip(P, P[1:])]
        sec = []
        for i, p in enumerate(P):
            a, b = nor[max(0, i - 1)], nor[min(len(nor) - 1, i)]
            m = (a + b); m = m / m.dot(a) if m.length > .01 else a
            sec.append((p, m))
        pts = []
        for (p, m), (q, n) in zip(sec, sec[1:]):
            k = max(1, round((q - p).length / pas))
            pts += [(p.lerp(q, i / k), m if i == 0 else None, (m, n, i / k)) for i in range(k)]
        pts.append((sec[-1][0], sec[-1][1], None))
        def f(i, j):
            p, m, t = pts[i]
            if m is None:
                m = t[0].lerp(t[1], t[2])
            q = p + m * profil[j][0]
            return (q.x, q.y, z + profil[j][1] + (fz(q.x) if fz else 0))
        s.grille(f, range(len(pts)), range(len(profil)))
        if bouts:
            for i, sens in ((0, -1), (len(pts) - 1, 1)):
                c = [f(i, j) for j in range(len(profil))]
                p = pts[i][0]; h = fz(p.x) if fz else 0
                c = [(p.x, p.y, z + profil[0][1] + h)] + c + [(p.x, p.y, z + profil[-1][1] + h)]
                s.f(*c[::-sens])

    def tour(s, x, d, profil, seg=16, a0=0., a1=math.tau):
        g = lambda i, j: (x + profil[j][0] * math.sin(a0 + (a1 - a0) * i / seg), d - profil[j][0] * math.cos(a0 + (a1 - a0) * i / seg), profil[j][1])
        s.grille(g, range(seg + 1), range(len(profil)))

    def coudre(s):
        """Un sommet posé au milieu du bord voisin s'y raccorde : sinon l'usure ouvre un jour entre les deux faces."""
        for _ in range(6):
            bords = [e for e in s.bm.edges if e.is_boundary]
            pts = np.array([v.co for v in {v for e in bords for v in e.verts}])
            fait = 0
            for e in bords:
                a, b = np.array(e.verts[0].co), np.array(e.verts[1].co); u = b - a; l2 = u @ u
                if l2 < 1e-6:
                    continue
                t = (pts - a) @ u / l2; q = pts[(t > .01) & (t < .99)]
                if not len(q):
                    continue
                tq = (q - a) @ u / l2; loin = np.linalg.norm(q - a - tq[:, None] * u, axis=1)
                if (loin < .003).any():
                    bmesh.utils.edge_split(e, e.verts[0], float(tq[loin < .003][0])); fait += 1
            bmesh.ops.remove_doubles(s.bm, verts=s.bm.verts, dist=.004)
            if not fait:
                break

    def objet(s):
        bmesh.ops.remove_doubles(s.bm, verts=s.bm.verts, dist=.002)
        s.coudre()
        s.bm.normal_update()
        return objet(s.nom, s.bm, s.mat)


def chapiteau(m, x, d, z0, h, r, seg=16, bas=0.):
    """Corinthien nabatéen : corbeille, deux rangs de feuilles, volutes d'angle, abaque creusé. `bas` : part cassée en bas."""
    zz = z0 + h * bas
    m.tour(x, d, [(r * .98, zz), (r * .92, z0 + h * max(.3, bas + .1)), (r * 1.06, z0 + h * .7), (r * 1.3, z0 + h * .88)], seg)
    if bas:
        m.f(*[(x + r * .98 * math.sin(-math.tau * i / seg), d - r * .98 * math.cos(-math.tau * i / seg), zz) for i in range(seg)])
    for rang, (za, ha, n, dec) in enumerate(((0., .42, 8, 0), (.26, .46, 8, .5))):
        if za < bas:
            continue
        for i in range(n):
            t = math.tau * (i + dec) / n; l = .34
            q = lambda dt, rr, zh: (x + rr * r * math.sin(t + dt), d - rr * r * math.cos(t + dt), z0 + h * zh)
            A = [q(-l, 1.02, za), q(-l * 1.05, 1.1, za + ha * .55), q(-l * .7, 1.28, za + ha * .9)]
            B = [q(l, 1.02, za), q(l * 1.05, 1.1, za + ha * .55), q(l * .7, 1.28, za + ha * .9)]
            C = [q(0, 1.1, za), q(0, 1.24, za + ha * .55), q(0, 1.42, za + ha)]
            bout = q(0, 1.52, za + ha * .8)
            for j in (0, 1):
                m.f(A[j], C[j], C[j + 1], A[j + 1]); m.f(C[j], B[j], B[j + 1], C[j + 1])
            m.f(A[2], C[2], bout); m.f(C[2], B[2], bout)
            m.f(q(-l * .7, 1.0, za + ha * .9), A[2], bout, B[2], q(l * .7, 1.0, za + ha * .9))
    e = r * 1.5                          # abaque aux côtés creux
    za, zb = z0 + h * .88, z0 + h
    C = []
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        for u, rr in ((-.09, 1.36), (.09, 1.36), (.42, 1.02), (math.pi / 2 - .42, 1.02)):
            C.append((a + u, e * rr))
    pt = lambda i, z, g=1.: (x + C[i % 16][1] * g * math.sin(C[i % 16][0]), d - C[i % 16][1] * g * math.cos(C[i % 16][0]), z)
    for i in range(16):
        m.f(pt(i, za, .96), pt(i + 1, za, .96), pt(i + 1, zb), pt(i, zb))
    m.f(*[pt(i, zb) for i in range(16)]); m.f(*[pt(-i, za, .96) for i in range(16)])
    for k in range(4):                   # volutes sous les cornes
        a = math.pi / 4 + k * math.pi / 2; c, s_ = math.cos(a), math.sin(a); R = e * 1.24; ray = h * .13; zc = za - ray * .85; l = r * .13
        P = lambda rr, z, w: (x + rr * s_ + w * c, d - rr * c + w * s_, z)
        n = 8; cer = [(R - ray + ray * math.cos(math.tau * i / n), zc + ray * math.sin(math.tau * i / n)) for i in range(n)]
        for w, sens in ((-l, 1), (l, -1)):
            m.f(*[P(*q, w) for q in cer][::sens])
        for i in range(n):
            a_, b_ = cer[i], cer[(i + 1) % n]
            m.f(P(*a_, -l), P(*a_, l), P(*b_, l), P(*b_, -l))
        m.f(P(r * 1.05, z0 + h * .5, -l), P(r * 1.05, z0 + h * .5, l), P(R - ray * 1.4, zc + ray * .8, l), P(R - ray * 1.4, zc + ray * .8, -l))
        m.f(P(r * 1.05, z0 + h * .6, l), P(r * 1.05, z0 + h * .6, -l), P(R - ray * 1.4, zc + ray, -l), P(R - ray * 1.4, zc + ray, l))


def colonne(nom, x, d, z0, z1, r, seg=16, socle=.0, casse=None, clair=1.05):
    """Base attique, fût galbé, chapiteau. casse=(bas, haut) : part manquante du fût."""
    m = M(nom); hc = r * 2.15; hf = z1 - hc
    if socle:
        m.boite(x - r * 1.45, x + r * 1.45, d - r * 1.45, d + r * 1.45, z0, z0 + socle, 'dhgra')
    b = z0 + socle; k = r
    m.boite(x - k * 1.42, x + k * 1.42, d - k * 1.42, d + k * 1.42, b, b + k * .3, 'dhgra')
    base = [(k * 1.38, b + k * .3), (k * 1.42, b + k * .45), (k * 1.3, b + k * .58), (k * 1.12, b + k * .66), (k * 1.12, b + k * .8), (k * 1.24, b + k * .92), (k * 1.04, b + k * 1.04)]
    g = lambda z: k * (1 - .15 * max(0, (z - b) / (hf - b)) ** 1.8)
    n = max(3, round((hf - b) / .95)); zs = [b + k * 1.1 + (hf - .14 - b - k * 1.1) * i / n for i in range(n + 1)]
    if casse:
        lo, hi = casse
        bas = [z for z in zs if z < lo - .3] + [lo]
        m.tour(x, d, base + [(g(z), z) for z in bas], seg)
        # Cassure en cuvette, bord déchiqueté.
        rim = [(x + g(lo) * math.sin(math.tau * i / seg), d - g(lo) * math.cos(math.tau * i / seg), lo) for i in range(seg)]
        for i in range(seg):
            m.f(rim[i], rim[(i + 1) % seg], (x + .1, d, lo - .32))
        o = m.objet(); bpy.context.view_layer.update()
        for v in o.data.vertices:
            if v.co.z > lo - .1:
                v.co.z += .55 * bruit(v.co * 1.9) + (v.co.y - (d - D0)) * .35
        fini(o, clair, .03, .8)
        m = M(nom + 'h'); chapiteau(m, x, d, hf, hc, r * .87, seg, bas=hi)
        return fini(m.objet(), clair, .02, .5)
    m.tour(x, d, base + [(g(z), z) for z in zs] + [(k * .98, hf - .1), (k * .98, hf - .03), (k * .86, hf)], seg)
    chapiteau(m, x, d, hf, hc, r * .87, seg)
    return fini(m.objet(), clair, .025, .8)


def fronton(m, x0, x1, d, z0, pente, prof, moitie=0, dt=.35):
    """Corniches rampantes et tympan. moitie : -1 garde la moitié gauche (qui monte vers la droite), 1 la droite, 0 entier."""
    xm = {0: (x0 + x1) / 2, -1: x1, 1: x0}[moitie]
    haut = lambda x: pente * ((x - x0) if x <= xm and moitie != 1 else (x1 - x))
    P = [(0, 0), (.1, .06), (.14, .2), (.34, .26), (.4, .42), (.02, .5)]
    xs = sorted({x0, xm, x1})
    m.moulure([(x, d) for x in xs], P, z=z0, fz=haut, pas=1.)
    n = 8; us = [x0 + (x1 - x0) * i / n for i in range(n + 1)]
    m.grille(lambda x, j: (x, d + dt * 0 + .02, z0 + (haut(x) + .02 if j else 0)), us, (0, 1))
    m.grille(lambda x, j: (x, d + (prof if j else 0), z0 + .5 + haut(x)), us, (0, 1))
    for x, s in ((x0, -1), (x1, 1)):
        if haut(x) > .01:
            m.cote(x, d, d + prof, z0, z0 + haut(x) + .5, s)


vider()
# === Porche ====================================================================================
f = M('facade')
XL, zf_ = 9.9, ARC + 1.6
BX = 5.15                                # demi-largeur du corps avancé
LX = 9.8                                # demi-largeur de la façade
f.mur(-BX, BX, DF, SOL, ATT, 1.1, [(-1.28, 1.28, 5.7, 11.9), (-4.35, -3.05, 5.2, 9.3), (3.05, 4.35, 5.2, 9.3)])
f.plat(-BX, BX, DC - .4, DF, ATT, -1)
for s in (-1, 1):
    f.cote(s * BX, DC + .36, DF, ARC, ATT, -s); f.cote(s * BX, DM, DF, SOL, ARC, -s)
    a, b = sorted((s * BX, s * LX)); f.mur(a, b, DM, SOL, ARC + .1, 1.); f.mur(*sorted((s * LX, s * (LX + 1.8))), DM, -1, 25.4, 1.6)
    f.cote(s * BX, DC - .3, DL - .3, ARC, ATT + .3, s); f.cote(s * XL, DL - .34, DM, ARC, ORD2, s); f.cote(s * LX, DL + .4, DM, zf_, ORD2, s)
    f.boite(*sorted((s * BX, s * (BX - .42))), DF - .3, DF, SOL, ATT, 'dgr')
    f.plat(a, b, DL + .4, DM, ARC, -1)
# Marches intérieures vers la porte.
for i, (z, d) in enumerate(((4.6, 22.9), (5.0, 23.4), (5.4, 23.9), (5.7, 24.4))):
    f.boite(-2.6 + i * .2, 2.6 - i * .2, d, DF, SOL, z, 'dhgr', 1.6)
# Encadrements : la grande porte et les deux petites.
CH = [(0, 0), (.0, .0), (.16, .0), (.2, .12)]
def cadre(x0, x1, z0, z1, l, d, saillie):
    for a, b, c, e in ((x0 - l, x0, z0, z1 + l), (x1, x1 + l, z0, z1 + l), (x0, x1, z1, z1 + l)):
        f.boite(a, b, d - saillie, d, c, e, 'dhbgr', 1.4)
    g = l * .55
    for a, b, c, e in ((x0 - l - .06, x0 - g, z0, z1 + l + .06), (x1 + g, x1 + l + .06, z0, z1 + l + .06), (x0 - g, x1 + g, z1 + g, z1 + l + .06)):
        f.boite(a, b, d - saillie - .1, d - saillie + .01, c, e, 'dhbgr', 2.2)
    f.moulure([(x0 - l - .1, d), (x0 - l - .1, d - saillie - .06), (x1 + l + .1, d - saillie - .06), (x1 + l + .1, d)],
              [(0, .06), (.05, .4), (.16, .46), (.3, .62), (.34, .78), (0, .84)], z=z1 + l)
cadre(-1.28, 1.28, 5.7, 11.9, .62, DF, .3)
for s in (-1, 1):
    cadre(*sorted((s * 3.05, s * 4.35)), 5.2, 9.3, .32, DF, .2)
# === Salle ======================================================================================
g = f                                    # même pièce que la façade : l'embrasure ne s'ouvre pas
R0, R1, RX, RZ0, RZ1 = DF + 1.3, DF + 11.3, 5.6, 5.55, 13.4
for x, s, z0, z1 in ((-1.28, 1, 5.7, 11.9), (1.28, -1, 5.7, 11.9)):
    g.cote(x, DF, R0, z0, z1, s)
g.plat(-1.28, 1.28, DF, R0, 5.7, 1); g.plat(-1.28, 1.28, DF, R0, 11.9, -1)
g.grille(lambda x, z: (x, R0, z), [RX, 3.4, 1.28, -1.28, -3.4, -RX], [RZ0, 5.7, 8.5, 11.9, RZ1], lambda i, j: i == 2 and j in (1, 2))
# Au fond, une niche et son sarcophage.
niche = (-1.5, 1.5, 5.9, 10.6)
g.mur(-RX, RX, R1, RZ0, RZ1, 1.6, [niche])
g.boite(*niche[:2], R1, R1 + 2.2, *niche[2:], '')
g.cote(-1.5, R1, R1 + 2.2, 5.9, 10.6, 1); g.cote(1.5, R1, R1 + 2.2, 5.9, 10.6, -1); g.plat(-1.5, 1.5, R1, R1 + 2.2, 5.9, 1); g.plat(-1.5, 1.5, R1, R1 + 2.2, 10.6, -1)
g.mur(-1.5, 1.5, R1 + 2.2, 5.9, 10.6)
for s in (-1, 1):
    g.cote(s * RX, R0, R1, RZ0, RZ1, -s)
g.plat(-RX, RX, R0, R1, RZ0, 1); g.plat(-RX, RX, R0, R1, RZ1, -1)
for s in (-1, 1):                        # petites pièces : un simple renfoncement sombre
    a, b = sorted((s * 3.05, s * 4.35)); q = DF + 2.6
    g.cote(a, DF, q, 5.2, 9.3, 1); g.cote(b, DF, q, 5.2, 9.3, -1); g.plat(a, b, DF, q, 5.2, 1); g.plat(a, b, DF, q, 9.3, -1); g.mur(a, b, q, 5.2, 9.3)
g.boite(-1.05, 1.05, R1 + .5, R1 + 1.5, 5.9, 6.75, 'dhgr'); g.boite(-1.15, 1.15, R1 + .4, R1 + 1.6, 6.75, 7., 'dhbgr')

# === Entablement du premier ordre, fronton, attique =============================================
plan = lambda e: [(-XL, DL - e), (-BX, DL - e), (-BX, DC - e), (BX, DC - e), (BX, DL - e), (XL, DL - e)]
f.moulure(plan(.35), [(0, ARC), (0, ARC + .24), (.05, ARC + .25), (.05, ARC + .5), (.14, ARC + .58), (.0, ARC + .62), (0, ARC + 1.12), (.08, ARC + 1.18)], bouts=False, pas=1.1)
f.moulure(plan(.35), [(.08, ARC + 1.18), (.12, ARC + 1.34), (.42, ARC + 1.4), (.5, ARC + 1.55), (.56, ARC + 1.62), (.0, ARC + 1.66)], bouts=False, pas=1.1)
f.plat(-BX, BX, DC - .35, DC + .36, ARC, -1); f.mur(-BX, BX, DC + .36, ARC, ATT)
for q in f.bm.faces[-round(0):0]:
    pass
for s in (-1, 1):
    a, b = sorted((s * BX, s * XL)); f.plat(a, b, DL - .35, DL + .4, ARC, -1)
    f.plat(a, b, DL - .9, DM, ARC + 1.66, 1)
# Denticules et rinceaux de la frise.
dt = M('denticules')
for i in range(43):
    if hz.random() < .9:
        x = -BX - .1 + (2 * BX + .2) * (i + .5) / 43; dt.boite(x - .07, x + .07, DC - .66, DC - .45, ARC + 1.2, ARC + 1.36, 'dbgr', 9)
for s in (-1, 1):
    for i in range(17):
        x = s * (BX + .3 + 4.0 * (i + .5) / 17); dt.boite(x - .07, x + .07, DL - .66, DL - .45, ARC + 1.2, ARC + 1.36, 'dbgr', 9)
def guirlande(m, x0, x1, d, z, fl, r=.085):
    """Feston sculpté : un boudin qui pend, et sa rosace."""
    n = 6; pts = [(x0 + (x1 - x0) * i / n, z - fl * math.sin(math.pi * i / n)) for i in range(n + 1)]
    for j, (r0, r1, e0, e1) in enumerate(((r, .5 * r, 0, r), (.5 * r, -.5 * r, r, r), (-.5 * r, -r, r, 0))):
        m.grille(lambda i, k: (pts[i][0], d - (e1 if k else e0), pts[i][1] - (r0 if not k else r1) * (.7 + .6 * math.sin(math.pi * i / n))), range(n + 1), (0, 1))
    c = [(x0 + r * 1.3 * math.cos(math.tau * i / 6), z + .06 + r * 1.3 * math.sin(math.tau * i / 6)) for i in range(6)]
    for i in range(6):
        m.f((c[i][0], d, c[i][1]), (c[(i + 1) % 6][0], d, c[(i + 1) % 6][1]), (x0, d - r * 1.3, z + .06))
for i in range(12):
    guirlande(dt, -BX + .1 + 10.1 * i / 12, -BX + .1 + 10.1 * (i + 1) / 12, DC - .35, ARC + .98, .2)
for s in (-1, 1):
    for i in range(4):
        a = s * BX + s * (.25 + 1. * i); guirlande(dt, min(a, a + s), max(a, a + s), DL - .35, ARC + .98, .2)
zf = ARC + 1.66
fronton(f, -4.95, 4.95, DC - .35, zf, .165, 1.0)
f.mur(-BX, BX, DC + .5, zf, ORD2 - .1, 1.2)
for s in (-1, 1):
    f.cote(s * BX, DC + .5, DL + .4, zf, ORD2 - .1, s); a, b = sorted((s * BX, s * LX)); f.mur(a, b, DL + .4, zf, ORD2 - .1, 1.2)
dd = 18.05
f.moulure([(-LX + .8, DL + .4), (-6.35, DL + .4), (-6.35, dd), (6.35, dd), (6.35, DL + .4), (LX - .8, DL + .4)], [(-.4, ORD2 - .42), (.0, ORD2 - .36), (.12, ORD2 - .2), (.2, ORD2 - .06), (0, ORD2)], bouts=False)
f.plat(-LX, LX, dd, DM, ORD2, 1, 1.2)
f.plat(-6.35, 6.35, dd - .1, DL + .5, ORD2 - .42, -1, 1.6)

# === Second ordre ===============================================================================
Z2, E2 = 20.55, 21.55                    # haut des colonnes, haut de l'entablement
P1 = 18.65                               # axe des colonnes des pavillons
CO = [(0, 0), (0, .18), (.05, .2), (.05, .36), (0, .4), (0, .62), (.1, .66), (.3, .76), (.36, .94), (0, 1.0)]
for s in (-1, 1):
    a, b = sorted((s * 2.85, s * 5.95))
    f.boite(a, b, P1 - .42, 21.2, ORD2, ORD2 + .35, 'dhgr')
    f.mur(a + .1, b - .1, 19.9, ORD2 + .3, Z2 + .1, 1.1)
    f.cote(a + .1, 19.9, DM + .3, ORD2, Z2 + .1, -1); f.cote(b - .1, 19.9, DM + .3, ORD2, Z2 + .1, 1)
    f.moulure([(a + .02, DM + .3), (a + .02, P1 - .32), (b - .02, P1 - .32), (b - .02, DM + .3)], CO, z=Z2, bouts=False)
    f.plat(a, b, P1 - .3, 19.9, Z2, -1)
    fronton(f, a - .2, b + .2, P1 - .34, E2, .3, DM + .5 - P1, moitie=-1 if s < 0 else 1)
    # Socle et figure du panneau, très usés.
    c = (a + b) / 2
    f.boite(c - .62, c + .62, 19.35, 19.95, ORD2 + .35, ORD2 + 1., 'dhgr'); f.moulure([(c - .62, 19.9), (c - .62, 19.35), (c + .62, 19.35), (c + .62, 19.9)], [(0, 0), (.08, .05), (.1, .14), (0, .18)], z=ORD2 + 1., bouts=False)
    f.plat(c - .6, c + .6, 19.35, 19.9, ORD2 + 1.18, 1)
    for i in range(9):
        x = a + (b - a) * (i + .5) / 9; dt.boite(x - .06, x + .06, P1 - .56, P1 - .36, Z2 + .64, Z2 + .76, 'dbgr', 9)
    for i in range(3):
        guirlande(dt, a + .15 + (b - a - .3) * i / 3, a + .15 + (b - a - .3) * (i + 1) / 3, P1 - .32, Z2 + .58, .13, .06)
# Tholos : tambour, colonnes, entablement rond, toit conique, chapiteau et urne.
TX, TD, TR = 0, 19.75, 1.42
t = M('tholos')
t.tour(TX, TD, [(TR + .22, ORD2), (TR + .22, ORD2 + .28), (TR + .1, ORD2 + .36), (TR * .74, ORD2 + .36), (TR * .74, Z2 + .1)], 28)
t.tour(TX, TD, [(TR * .74, Z2), (TR + .12, Z2), (TR + .12, Z2 + .2), (TR + .17, Z2 + .22), (TR + .17, Z2 + .4), (TR + .1, Z2 + .44), (TR + .1, Z2 + .68), (TR + .24, Z2 + .72), (TR + .46, Z2 + .82), (TR + .52, Z2 + 1.),
                (TR + .1, Z2 + 1.12), (TR * .72, Z2 + 1.62), (TR * .42, Z2 + 2.05), (TR * .24, Z2 + 2.42)], 36)
zu = Z2 + 2.4
t.tour(TX, TD, [(.36, zu), (.4, zu + .1), (.3, zu + .2), (.32, zu + .45), (.52, zu + .68), (.56, zu + .74), (.56, zu + .84), (.3, zu + .86), (.2, zu + 1.), (.3, zu + 1.12), (.62, zu + 1.45), (.74, zu + 1.85), (.66, zu + 2.15), (.4, zu + 2.32),
                (.3, zu + 2.4), (.36, zu + 2.5), (.38, zu + 2.58), (0, zu + 2.72)], 18)
fini(t.objet(), 1.05, .03, .8)
for i in range(16):
    a0 = math.tau * i / 16
    x = TX + (TR + .33) * math.sin(a0); dt.boite(x - .05, x + .05, TD - (TR + .33) * math.cos(a0) - .07, TD - (TR + .33) * math.cos(a0) + .07, Z2 + .7, Z2 + .83, 'dbgr', 9)
for i, a0 in enumerate((-2.1, -1.35, -.6, .6, 1.35, 2.1)):
    colonne(f't{i}', TX + (TR - .12) * math.sin(a0), TD - (TR - .12) * math.cos(a0), ORD2 + .36, Z2, .2, 8, clair=1.1)
for i, x in enumerate((-5.45, -3.32, 3.32, 5.45)):
    colonne(f'u{i}', x, P1, ORD2 + .35, Z2, .29, 10, clair=1.1)
# Entre tholos et pavillons, la cour du fond.
f.mur(-LX, LX, DM, ORD2 - .2, 26.2, 1.4)
fini(f.objet(), 1.04, .035, 1.1)
fini(dt.objet(), 1.12, .012, .5)

# === Colonnes du porche ==========================================================================
SX = {-1: 'g', 1: 'd'}
for s in (-1, 1):
    for k, x in enumerate(XC):
        if s > 0 and k == 0:             # rompue : la lettre passe dans le vide du fût
            colonne('rompue', s * x, DC, SOL, ARC, .5, 16, casse=(10.1, .52)); continue
        colonne(f'c{SX[s]}{k}', s * x, DC if k < 2 else DK, SOL, ARC, .5 if k < 2 else .52, 16)

# === Cavaliers et figures, usés jusqu'à l'os ======================================================
def fondu(nom, boules, res, garde, force=.05, clair=1.1):
    """Volumes fondus : ellipsoïdes (centre, rayons, inclinaison en façade)."""
    mb = bpy.data.metaballs.new(nom); mb.resolution = res; mb.threshold = .35
    ob = bpy.data.objects.new(nom, mb); bpy.context.scene.collection.objects.link(ob)
    for (x, d, z), (a, b, c), t_ in boules:
        e = mb.elements.new(type='ELLIPSOID'); e.co = V(x, d, z); e.radius = 1.55
        e.size_x, e.size_y, e.size_z = a, b, c; e.stiffness = 3
        e.rotation = Matrix.Rotation(t_, 3, 'Y').to_quaternion()
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(ob); o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o)
    me.materials.clear(); me.materials.append(matiere('pierre'))
    alleger(o, garde)
    return fini(o, clair, force, .5)
for s in (-1, 1):
    X = lambda u: s * (6.35 - u)
    q = DM - .12
    fondu('cavalier' + SX[s], [((X(0), q, 7.7), (.95, .38, .5), .12 * s), ((X(.75), q - .1, 7.95), (.5, .36, .55), -.3 * s), ((X(1.15), q - .16, 8.7), (.3, .24, .62), -.55 * s),
          ((X(1.52), q - .18, 9.15), (.42, .2, .2), -.7 * s), ((X(-.8), q, 7.75), (.45, .36, .55), 0), ((X(-.95), q, 6.7), (.2, .22, .75), .2 * s), ((X(-.6), q, 6.6), (.18, .2, .7), -.15 * s),
          ((X(.95), q, 6.8), (.18, .22, .7), .2 * s), ((X(1.25), q - .05, 7.3), (.42, .18, .16), .5 * s),
          ((X(-.05), q - .2, 8.75), (.34, .3, .72), .08 * s), ((X(.0), q - .22, 9.7), (.2, .2, .24), 0), ((X(.35), q - .24, 8.8), (.4, .16, .14), .5 * s), ((X(-.45), q - .05, 8.7), (.36, .2, .7), .45 * s), ((X(.15), q - .3, 7.8), (.17, .2, .6), .1 * s)], .16, .5, .06)
    b = M('socle' + SX[s]); x0, x1 = sorted((X(-1.6), X(1.6))); b.boite(x0, x1, DM - .55, DM, SOL, 5.9, 'dhgr'); b.moulure([(x0, DM), (x0, DM - .55), (x1, DM - .55), (x1, DM)], [(0, 0), (.1, .06), (.12, .18), (0, .22)], z=5.9, bouts=False); b.plat(x0, x1, DM - .55, DM, 6.12, 1); fini(b.objet(), 1.05)
    c = s * 4.4; r = 19.65; z = ORD2 + 1.15
    fondu('amazone' + SX[s], [((c, r, z + .55), (.34, .22, .7), 0), ((c + .05, r - .02, z + 1.25), (.3, .2, .42), .1), ((c + .08, r - .04, z + 1.82), (.15, .15, .2), 0),
          ((c + .42 * s, r, z + 1.5), (.36, .13, .13), -.6 * s), ((c - .4, r, z + 1.0), (.14, .14, .4), .35), ((c - .15, r - .08, z + .3), (.17, .15, .45), .1), ((c + .25, r - .06, z + .3), (.16, .15, .45), -.12), ((c, r + .05, z + .8), (.55, .1, .75), .1)], .13, .6, .04)
fondu('tyche', [((0, 18.55, ORD2 + 1.1), (.27, .2, .62), 0), ((0, 18.5, ORD2 + 1.9), (.24, .19, .4), 0), ((0, 18.46, ORD2 + 2.5), (.13, .13, .19), 0), ((-.32, 18.5, ORD2 + 1.6), (.13, .13, .42), .25), ((.33, 18.5, ORD2 + 1.75), (.15, .14, .5), -.2), ((0, 18.6, ORD2 + .5), (.36, .24, .3), 0)], .12, .6, .03)

# === Degrés, soubassement ========================================================================
e = M('degres')
n, l = 11, 5.8
us = [-l + 2 * l * i / 9 for i in range(10)]
for i in range(n):
    z1 = SOL - .38 * i; z0 = z1 - .38; d = 16.3 - .5 * i
    e.grille(lambda x, z: (x, d, z), us, [z0, z1])
    e.grille(lambda x, q: (x, q, z0), us, [d - .5, d])
    for s in (-1, 1):
        e.cote(s * l, d, 20., z0, z1, s, 2.5)
e.grille(lambda x, q: (x, q, SOL), us, [16.3 + (DF - 16.3) * i / 7 for i in range(8)])
for s in (-1, 1):
    a, b = sorted((s * 5.0, s * (LX + .6))); e.mur(a, b, DL - 1., -1, SOL, 1.3); e.plat(a, b, DL - 1., DM, SOL, 1, 1.3); e.cote(s * (LX + .6), DL - 1., DM, -1, SOL, s)
fini(e.objet(), .95, .1, 1.2)

# === Falaise =====================================================================================
from mathutils import Vector as Vec
droite = [(LX - .02, 22.7), (LX + .4, 21.2), (11.3, 19.3), (13., 17.2), (15.8, 15.3), (19.2, 14.6), (22.6, 16.2), (25.2, 20.), (26.2, 26.), (24.4, 33.), (18.5, 38.6), (10., 42.), (0, 43.)]
# Côté soleil, la paroi s'ouvre davantage : la façade reste dans la lumière.
gauche = [(LX - .02, 22.7), (LX + .5, 21.5), (12.2, 20.6), (15.2, 20.), (18.6, 19.), (21.8, 18.8), (24.6, 20.6), (26., 24.6), (26.4, 29.), (23.8, 34.6), (18., 39.), (10., 42.)]
plan_ = [(-x, d) for x, d in gauche] + droite[::-1]
def spline(P, pas):
    r = []
    for i in range(len(P) - 1):
        a, b, c, d = (Vec(P[max(0, min(len(P) - 1, i + k))]) for k in (-1, 0, 1, 2))
        n = max(1, round((c - b).length / pas))
        for k in range(n):
            t = k / n; r.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return r + [Vec(P[-1])]
L = spline(plan_, .95)
cen = Vec((0, 29.))
nz = 27; Zs = [-1.6 + 27.2 * (j / nz) for j in range(nz + 1)]
c_ = M('falaise', 'roche')
def cime(x, d, bord):
    """La crête : haute au-dessus du monument, elle retombe en épaulements vers les côtés et l'arrière."""
    s = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (v - a) / (b - a))))
    h = 1.02 - .42 * s(12, 27, abs(x)) - .34 * s(29, 44, d) + .2 * bruit(Vector((x * .13, d * .13, 6))) + .1 * bruit(Vector((x * .37, d * .37, 1)))
    m = min(1, bord / 6)
    return max(.4, min(1.05, h * m + 1 - m))
def paroi(i, j):
    p = L[i]; z = Zs[j]; bord = min(i, len(L) - 1 - i)
    a, b = L[max(0, i - 1)], L[min(len(L) - 1, i + 1)]; t_ = (b - a).normalized(); n = Vec((-t_.y, t_.x))
    q = Vec((p.x * .08, p.y * .08, z * .05)) if False else Vector((p.x, p.y, z))
    lis = max(0., min(1., (bord - 1) / 5))                  # au ras de la façade, la roche est coupée net
    k = z / 25.6
    H = cime(p.x, p.y, bord)
    # Fruit de la paroi, gros ventres, bancs horizontaux, coulures verticales.
    o = (-3.4 * max(0, k - .15) ** 1.6 - 3.2 * max(0, k - .72) ** 2 * 12 + 1.7 * max(0, .2 - k) * 5) * min(1, bord / 7)
    o += 2.3 * bruit(q * .11 + Vector((4, 2, 0))) + 1.1 * bruit(q * .26)
    banc = z * .8 + 1.4 * bruit(q * .12); o += .5 * (abs((banc % 1) - .5) - .25) * 2 + .3 * bruit(Vector((0, 0, math.floor(banc) * 3.7)))
    o += .35 * bruit(Vector((p.x * .9, p.y * .9, z * .12)))
    o *= lis
    return (p.x + n.x * o, p.y + n.y * o, (z if z < 0 else z * H) + .6 * bruit(q * .2 + Vector((9, 9, 0))) * lis * (1 if j else 0) + (1.2 * bruit(Vector((p.x * .16, p.y * .16, 7))) + .4) * max(0, k - .75) * 4 * lis)
c_.grille(paroi, range(len(L) - 1, -1, -1), range(nz + 1))
# Dessus : de la crête vers le cœur du massif, bosselé ; il passe au-dessus de la niche.
hautp = [Vector(paroi(i, nz)) for i in range(len(L))]
na = 9
def dessus(i, j):
    p = hautp[i]; t_ = j / na; x, d = p.x + (0 - p.x) * t_, p.y + (31.5 - p.y) * t_
    z = p.z + (26.4 - p.z) * t_ + 1.6 * math.sin(math.pi * t_) + 1.6 * bruit(Vector((x * .22, d * .22, 3))) * math.sin(math.pi * t_)
    return (x, d, min(z, 27.1))
c_.grille(dessus, range(len(L) - 1, -1, -1), range(na + 1))
# Le linteau de roche au-dessus de la façade.
a, b = hautp[0], hautp[-1]
c_.grille(lambda i, j: ((a.x + (b.x - a.x) * i / 14), DM + .1 - 1.6 * math.sin(math.pi * i / 14) ** .5 * (j / 3) - .5 * bruit(Vector((i * .7, j, 2))) * (j > 0), 25.0 + .55 * j + ((.35 + .8 * math.sin(math.pi * i / 14) * bruit(Vector((i * .31, 1, 0))) + .3 * bruit(Vector((i * .7, 1, j)))) if j else 0)), range(15), range(4))
def linteau(i, k):                       # du bord du linteau vers le cœur du massif
    x, d, z = (a.x + (b.x - a.x) * i / 14), DM + .1 - 1.6 * math.sin(math.pi * i / 14) ** .5 - .5 * bruit(Vector((i * .7, 3, 2))), 25.0 + 1.65 + .35 + .8 * math.sin(math.pi * i / 14) * bruit(Vector((i * .31, 1, 0))) + .3 * bruit(Vector((i * .7, 1, 3)))
    t_ = k / 5
    return (x * (1 - t_), d + (31.5 - d) * t_, z + (26.4 - z) * t_ + .4 * math.sin(math.pi * t_))
c_.grille(linteau, range(15), range(6))
fal = c_.objet()
# Le dessus : adouci, puis bosselé, pour effacer les plis qui convergent au centre.
bm = bmesh.new(); bm.from_mesh(fal.data); bm.normal_update()
cap = [v for v in bm.verts if v.co.z > 12 and all(f.normal.z > .35 for f in v.link_faces) and v.co.y > DM - D0 + 1]
for _ in range(14):
    bmesh.ops.smooth_vert(bm, verts=cap, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
for v in cap:
    v.co.z = min(27.1, v.co.z + .9 * bruit(v.co * .17) + .5 * bruit(v.co * .45))
bm.to_mesh(fal.data); bm.free()
fini(fal, .82, .22, 1.3)
# Le raccord entre façade et parois : trous d'échafaud taillés en échelle, comme sur l'affiche.
h = M('encoches')
for s in (-1, 1):
    for i in range(26):
        z = 5 + i * .72; x = s * (LX - .28); h.boite(x - .2, x + .2, DM - .16 - .05 * (i % 2), DM + .1, z, z + .42, 'dhbgr', 9)
fini(h.objet(), .9, .06, .5)
# Éboulis au pied.
for i in range(26):
    s = 1 if i % 2 else -1; t_ = hz.uniform(.35, 1.5) if i < 20 else hz.uniform(.9, 1.7)
    x, d = (s * hz.uniform(6.3, 15.), hz.uniform(11.5, 17.5)) if i < 20 else (2.1 + hz.uniform(-1, 3), hz.uniform(12.2, 15))
    if i >= 20:
        t_ *= .55
    b = boite(f'e{i}', t_ * 1.5, t_, t_ * .9, .08, 1, mat='roche' if i < 20 else 'pierre'); mailler(b, .6 + t_ * .3)
    q = V(x, d, 0); poser(b, q.x, q.y, -.35 * t_ + (max(0, (d - 10.8) / 5.5 * SOL) if i >= 20 else max(0, (d - 14) * .5)), rz=hz.uniform(0, 3), rx=hz.uniform(-.5, .5), ry=hz.uniform(-.5, .5))
    bpy.context.view_layer.update(); eroder(b, .14, .9, .16, i); peindre(b, .85)
# Tambours tombés de la colonne rompue.
for i, (x, d, z, a_) in enumerate(((3.6, 14.4, 2.3, .5), (.9, 12.7, 1.05, 1.9))):
    m = M(f'tambour{i}'); m.tour(0, D0, [(0, -.75), (.47, -.75), (.49, 0), (.48, .7), (0, .75)], 14); b = m.objet()
    poser(b, x, d - D0, z, rz=a_, rx=math.pi / 2 - .3); fini(b, 1.05, .04, .7)
finir('petra', precision=12)
brut = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'petra-brut.glb'); sortie = f'{RACINE}/public/abysse/petra.glb'
subprocess.run(['npx', '--yes', 'gltfpack@1.3', '-i', brut, '-o', sortie, '-cc', '-km', '-kv', '-vtf', '-vp', '12', '-vn', '6', '-vc', '6'], check=True, cwd=RACINE)
print(f'{os.path.getsize(sortie) / 1024:.0f} Ko')
