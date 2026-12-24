"""Le colosse de Rhodes, d'après l'affiche 10 : guerrier de bronze, une jambe sur chaque pilier du port.

Les attaches du corps sont relevées sur l'affiche en pixels, puis reculées à leur profondeur : vue de
l'œil, la silhouette est celle du dessin ; autour, c'est un vrai volume.
"""
from commun import *
import commun
from corps import *

alleger_occlusion(commun)

F_ = 1920 / math.tan(math.radians(56 / 2))
OEIL = Vector((0, -60, 22)); THETA = math.atan(280 / F_)
U = .0166                       # une unité de corps, en mètres
D0 = 60.8
SOL = 10.                       # dessus des piliers


def rayon(px, py):
    u, v = (px - 1920) / F_, (1080 - py) / F_
    c, s = math.cos(THETA), math.sin(THETA)
    return u, c + v * s, -s + v * c


def lieu(px, py, d):
    """Pixel de l'affiche, à la distance d devant l'œil : mètres."""
    x, y, z = rayon(px, py)
    return Vector((x * d / y, d - 60, 22 + z * d / y))


def J(x, y, z=0.):
    """Relevé (cadre du guerrier : +1250, +100), z unités vers l'œil : unités de corps."""
    return np.array(lieu(x + 1250, y + 100, D0 - z * U)) / U


m = lambda p: p * U
AV = V(0, -1, 0)
BRONZE, CLAIR, PATINE, NOIR = V(.36, .20, .085), V(.80, .50, .22), V(.13, .40, .31), V(.05, .10, .08)


def bruit(p, e, g=0):
    return np.array([noise.fractal(Vector(q / e) + Vector((g * 3.1, g, 0)), 1, 2.1, 4) for q in p])


def patine(p, c1, c2, n, vert=1.):
    """Bronze patiné : vert dans les creux et par coulures, métal nu sur les arêtes."""
    a = bruit(p * V(1, 1, .3), 1.5); b = bruit(p, .45, 3)
    creux = np.clip(-c2 * 1.5 + .22 + a * .75 + b * .06 - n[:, 2] * -.08, 0, 1)[:, None]
    arete = np.clip(c1 * 5. - .06, 0, 1)[:, None]
    fond = np.clip(-c1 * 5. - .1, 0, 1)[:, None]
    r = BRONZE * (1 + .12 * b[:, None])
    r = mix(r, PATINE * (1 + .5 * a[:, None]), np.clip(creux * 1.9 * vert, 0, .95))
    r = mix(r, NOIR, fond * .75)
    return np.clip(mix(r, CLAIR, arete * .8), .01, 1)


def teinter_piece(o, vert=.8, k=.35):
    """Même patine pour les pièces maillées à la main : la courbure se lit sur les angles."""
    bpy.context.view_layer.update()
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update()
    M = o.matrix_world; N = M.to_3x3()
    c = np.array([sum(e.calc_face_angle_signed(0) for e in v.link_edges if len(e.link_faces) == 2) / max(1, len(v.link_edges)) for v in bm.verts])
    p = np.array([M @ v.co for v in bm.verts]); n = np.array([(N @ v.normal).normalized() for v in bm.verts]); bm.free()
    peindre(o, patine(p, c * k * .5, c * k * .25, n, vert)); return o


# --- Pose --------------------------------------------------------------------------------------
BASSIN, COU = J(790, 815, 0), J(845, 450, -8)
AVT = unit(V(.16, -1, 0))
LANCE = J(70, -72, 172), J(603, 1430, 172)
lance = lambda y: mix(LANCE[0], LANCE[1], (y + 72) / 1502)


COUDE_B, POIGNET_B, MAIN_B = J(1092, 668, -48), J(1004, 742, 62), J(976, 768, 96)


def corps():
    C = Champ(J(290, 1470, 300) - V(20, 20, 30), J(1290, 380, -330) + V(60, 40, 40), 3.1)
    T, A = torse(C, BASSIN, COU - BASSIN, AVT)
    e, f, w = A
    # Jambes
    hg, gg, cg = J(733, 835, 8), J(640, 1070, 62), J(534, 1362, 62)
    hd, gd, cd = J(868, 840, -6), J(985, 1066, -28), J(1090, 1328, -118)
    solg, sold = SOL / U, SOL / U
    cg[2] = solg + 52; cd[2] = sold + 52
    jambe(C, hg, gg, cg, V(-.30, -1, .1), -1)
    jambe(C, hd, gd, cd, V(.45, -1, .1), 1)
    pied(C, cg, V(-.16, -1), -1, .98, solg); pied(C, cd, V(.78, -.72), 1, .98, sold)
    # Bras de la lance
    m0 = lance(628)
    ea, ca, pa = J(664, 492, 4), J(510, 553, 62), J(382, 610, 128)
    bras(C, ea, ca, pa, V(-.1, -.8, .55), 1.02)
    axe = LANCE[0] - LANCE[1]
    poing(C, m0, axe, m0 - pa, V(-.2, -1, 0), 9.5, .98)
    # Bras du bouclier
    eb, cb, pb = J(1003, 490, -4), COUDE_B, POIGNET_B
    bras(C, eb, cb, pb, V(.2, -1, .2), 1.02)
    mb = MAIN_B
    poing(C, mb, V(.25, .1, 1), mb - pb, V(-1, -.4, 0), 8, .95)
    # Cou
    F = C.fuseau
    tete = J(842, 330, 8)
    F(T(0, 330, -18), tete + V(0, 0, -30), 60, 50, k=26)
    for c in (-1, 1):
        F(T(12 * c, 350, 44), tete + e * c * 42 - w * 40 - f * 10, 11, 14, k=8)
    # Jambières : posées sur la peau, bord relevé en biais sous le genou.
    for g, c, dv, s in ((gg, cg, V(-.30, -1, .1), -1), (gd, cd, V(.45, -1, .1), 1)):
        ee, ff, ww = repere(c - g, dv); ee = ee * np.sign(ee[0]) * s
        L = np.linalg.norm(c - g)
        def zone(x, y, z, bas=.92, haut=.24, larg=0):
            h = ((x - g[0]) * ww[0] + (y - g[1]) * ww[1] + (z - g[2]) * ww[2])
            av = ((x - g[0]) * ff[0] + (y - g[1]) * ff[1] + (z - g[2]) * ff[2])
            h0 = haut * L - av * .42 + larg
            return np.maximum(h0 - h, h - bas * L - av * .22)
        lo, hi = np.minimum(g, c) - 62, np.maximum(g, c) + 62
        C.plaque(zone, 6, lo, hi)
        C.plaque(lambda x, y, z: np.maximum(zone(x, y, z), -zone(x, y, z) - 9), 5, lo, hi)
        def nervure(x, y, z):
            la = (x - g[0]) * ee[0] + (y - g[1]) * ee[1] + (z - g[2]) * ee[2]; av = (x - g[0]) * ff[0] + (y - g[1]) * ff[1] + (z - g[2]) * ff[2]
            return np.maximum(np.maximum(np.abs(la + 1) - 3.5, -av), zone(x, y, z))
        C.plaque(nervure, 6, lo, hi)
    # Brassard et poignet
    for a, b, t0, t1 in ((ca, pa, .22, .92), (cb, pb, .22, .92)):
        ww = unit(b - a); L = np.linalg.norm(b - a)
        h = lambda x, y, z: ((x - a[0]) * ww[0] + (y - a[1]) * ww[1] + (z - a[2]) * ww[2]) / L
        def loin(x, y, z):                               # ne pas marquer le flanc, tout proche
            t = h(x, y, z) * L; return np.sqrt((x - a[0] - ww[0] * t) ** 2 + (y - a[1] - ww[1] * t) ** 2 + (z - a[2] - ww[2] * t) ** 2) - 50
        lo, hi = np.minimum(a, b) - 45, np.maximum(a, b) + 45
        C.plaque(lambda x, y, z: np.maximum(np.maximum(t0 - h(x, y, z), h(x, y, z) - t1) * L, loin(x, y, z)), 3.5, lo, hi)
        for t in (t0 + .02, t1 - .02):
            C.plaque(lambda x, y, z: np.maximum((np.abs(h(x, y, z) - t) - .028) * L, loin(x, y, z)), 8, lo, hi)
    # Sandales : semelle et lanières
    for c, d, sol in ((cg, V(-.16, -1, 0), solg), (cd, V(.78, -.72, 0), sold)):
        d = unit(d); lat = V(-d[1], d[0], 0)
        base = V(c[0], c[1], sol)
        C.boite(base + d * 48 + V(0, 0, 1), (44, 98, 7), (lat, d, V(0, 0, 1)), rond=5, k=2)
        for av, inc, l in ((70, .1, 10), (28, -.55, 9), (2, -1.1, 8)):
            def lan(x, y, z):
                q = (x - base[0]) * d[0] + (y - base[1]) * d[1]
                return np.abs(q - av - (z - sol) * inc * .5) - l
            C.plaque(lan, 5, base - V(130, 130, -2), base + V(130, 130, 74))
    # Ceinture : un anneau franc, deux bourrelets
    def ceint(x, y, z, b0, b1, ex):
        a_, c_, h = [(x - BASSIN[0]) * v[0] + (y - BASSIN[1]) * v[1] + (z - BASSIN[2]) * v[2] for v in (e, f, w)]
        la, pr = 103 + ex, 88 + ex
        q = np.sqrt((a_ / la) ** 2 + (c_ / pr) ** 2) + 1e-6
        return smax((q - 1) * pr, np.maximum(b0 - h, h - b1), 3)
    lo, hi = T(0, 60, 0) - 150, T(0, 60, 0) + 150
    for b0, b1, ex in ((34, 94, 0), (32, 41, 6), (87, 96, 6)):
        C.poser(lambda x, y, z: ceint(x, y, z, b0, b1, ex), lo, hi, 2)
    # Épaulières : trois lames bordées, coupées en biais.
    epauliere(C, ea, -1, ((4, 32, 90), (-26, 16, 88), (-54, -2, 82)), (-.26, -.36, 1), .56)
    epauliere(C, eb, 1, ((-6, 18, 90), (-26, -6, 88), (-42, -32, 82)), (.25, -.34, 1), .66)
    return C.maillage('corps', 14200, 'bronze', patine, m, .7), T, A


def epauliere(C, ep, c, lames, n, creux):
    for dedans, dz, r in lames:
        o = ep + V(-c * dedans, 0, dz)
        ax = repere(unit(V(c * n[0], n[1], n[2])), V(0, -1, 0)); rr = V(r, r * .98, r * creux)

        def lame(x, y, z):
            q = [(x - o[0]) * v[0] + (y - o[1]) * v[1] + (z - o[2]) * v[2] for v in ax]
            k = np.sqrt(sum((a / b) ** 2 for a, b in zip(q, rr))) + 1e-6
            return (k - 1) * rr[2] * .95, q[2] - r * .10
        C.poser(lambda x, y, z: smax(np.abs(lame(x, y, z)[0]) - 4.5, -lame(x, y, z)[1], 3), o - 100, o + 100, 2)
        C.poser(lambda x, y, z: np.hypot(lame(x, y, z)[0] * .9, lame(x, y, z)[1] - 1) - 7, o - 100, o + 100, 3)


def tete():
    """Casque corinthien : dôme, arête, visière, garde-nez, paragnathides ; un visage dans l'ombre."""
    o = J(840, 326, 14)
    f = unit(V(.20, -1, -.07)); e, f, w = repere(V(.02, 0, 1), f); e = e * np.sign(e[0]); A = (e, f, w)
    T = lambda a, b, c: o + e * a + w * b + f * c
    C = Champ(o - V(130, 130, 150), o + V(130, 130, 130), 2.)
    loc = lambda x, y, z: [(x - o[0]) * v[0] + (y - o[1]) * v[1] + (z - o[2]) * v[2] for v in (e, w, f)]

    def dehors(a, b, c):
        t = np.clip((b + 118) / 60, 0, 1)
        larg = 57 + 10 * np.clip((b + 110) / 120, 0, 1)
        q = np.sqrt((a / larg) ** 2 + (np.maximum(b - 14, 0) / 88) ** 2 + ((c + 2) / 84) ** 2 + 1e-6)
        couvre = 9 * np.clip((-b - 50) / 34, 0, 1) ** 2 * np.clip(-c / 40, 0, 1)      # couvre-nuque évasé
        return (q - 1) * 68 - couvre

    def ouverture(a, b, c):
        """Yeux et fente du visage, vus de face."""
        aa = np.abs(a)
        oeil = np.sqrt(((aa - 29) / 25) ** 2 + ((b - 2 + (aa - 29) * -.10) / 11.5) ** 2) - 1
        fente = np.maximum(aa - (8 + np.clip(b + 112, 0, 200) * .235), b - 0)
        nez = np.maximum(aa - (6 + np.clip(-b, 0, 50) * .13), -44 - b)
        return smax(smin(oeil * 12, fente, 8), -nez, 3)

    def casque(x, y, z):
        a, b, c = loc(x, y, z); d = dehors(a, b, c)
        bas = np.where(c > 0, -108 + np.abs(a) * .55 * np.clip(c / 50, 0, 1) - 0 * c, -84)
        bas = -84 - 26 * np.clip((c - 5) / 50, 0, 1) + np.abs(a) * .28
        ou = np.where(c > 6, ouverture(a, b, c), 30.)
        corps = smax(smax(smax(d, -(d + 9), 2), bas - b, 3), -ou, 3)
        ourlet = np.maximum(np.abs(ou - 4.5) - 3.6, np.abs(d - 1) - 5.0)               # bord relevé des ouvertures
        pied = np.maximum(np.abs(b - bas - 4) - 4, np.abs(d - 1) - 4.5)
        ourlet = np.maximum(ourlet, bas - b)
        arete = smax(np.maximum(np.abs(a) - 7.5, np.maximum(d - 8, 16 - b)), -(d + 6), 2)
        visiere = np.hypot(np.maximum(np.abs(b - 20 + np.abs(a) * .07) - 3.5, 0), np.maximum(np.abs(d - 5) - 5, 0)) - 3
        visiere = np.maximum(visiere, 4 - c)
        nez = smax(np.maximum(np.abs(a) - 5.5, np.maximum(d - 7, b - 22)), np.maximum(-46 - b, -(d + 8)), 2)
        nez = np.maximum(nez, 6 - c)
        r = smin(corps, ourlet, 3)
        for q in (pied, arete, visiere, nez):
            r = smin(r, q, 3)
        return r
    C.poser(casque, o - 120, o + 120, 0)
    # Visage
    v = lambda c, r, k, mode='+': C.ell(T(*c), r, A, k=k, mode=mode)
    G = Champ(o - V(130, 130, 150), o + V(130, 130, 130), 2.)
    g = lambda c, r, k, mode='+': G.ell(T(*c), r, A, k=k, mode=mode)
    g((0, 0, -8), (50, 62, 66), 0); g((0, -52, 14), (37, 42, 40), 16); g((0, -78, 30), (16, 13, 15), 10)
    for s in (-1, 1):
        g((22 * s, 2, 56), (15, 13, 9), 6, '-'); g((22 * s, 1, 44), (11, 9, 12), 2)
        g((26 * s, -26, 38), (15, 18, 14), 10)
    G.fuseau(T(0, 8, 58), T(0, -26, 66), 5, 8, k=6); g((0, -46, 50), (17, 5, 9), 4); g((0, -57, 49), (15, 6, 9), 4)
    G.fuseau(T(-15, -51.5, 58), T(15, -51.5, 58), 1.8, 1.8, k=3, mode='-')
    C.union(G, 2)
    # Bandeaux qui portent le cimier
    for s in (-1, 1):
        C.chaine([T(20 * s, 100, 14), T(52 * s, 92, 16), T(80 * s, 66, 16), T(103 * s, 58, 14)], [13, 13, 11, 11], k=4, plat=f, s=.8, pas=4)
        C.chaine([T(16 * s, 113, 16), T(54 * s, 106, 19), T(82 * s, 78, 19), T(104 * s, 70, 16)], [4.5] * 4, k=2, pas=4)
        C.fuseau(T(4 * s, 78, 8), T(26 * s, 104, 14), 17, 14, k=8)
    C.maillage('casque', 5000, 'bronze', patine, m, .6)
    return T


def cimier(T):
    """Éventail de plumes : chacune est une lame bombée, serrée entre deux anneaux."""
    c = V(-4, 62, 14); e = T(1, 0, 0) - T(0, 0, 0); w = T(0, 1, 0) - T(0, 0, 0); f = T(0, 0, 1) - T(0, 0, 0)
    O = T(*c); n = 28; a0, a1 = math.radians(-26), math.radians(206); objs = []
    M = Matrix((e, w, f)).transposed()
    for i in range(n):
        a = a0 + (a1 - a0) * (i + .5) / n; pas = (a1 - a0) / n
        long = 194 + (3, -2, 1, -4)[i % 4]
        if i == 21:
            long = 158                                    # une plume cassée
        bm = bmesh.new(); prof = ((104, 11, .985), (128, 14, .985), (long - 8, 15, .985), (long, 11, .86))
        an = []
        for r, ep, k in prof:
            l = math.tan(pas / 2) * r * k
            an.append([bm.verts.new((x, r, z)) for x, z in ((-l, -ep * .55), (0, -ep), (l, -ep * .55), (l, ep * .55), (0, ep), (-l, ep * .55))])
        for p, q in zip(an, an[1:]):
            for j in range(6):
                bm.faces.new((p[j], p[(j + 1) % 6], q[(j + 1) % 6], q[j]))
        bm.faces.new(an[-1]); bm.faces.new(an[0][::-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        o = objet(f'plume{i}', bm, 'bronze')
        R = Matrix.Rotation(a - math.pi / 2, 3, 'Z')
        o.matrix_world = Matrix.Translation(Vector(O * U)) @ (M @ R).to_4x4() @ Matrix.Diagonal((U, U, U, 1))
        teinter_piece(o, .9); objs.append(o)
    for r, ep, h in ((103, 6, 20), (129, 3.4, 18.5)):
        bm = bmesh.new(); N = 28; an = []
        for i in range(N + 1):
            a = a0 - .02 + (a1 - a0 + .04) * i / N
            an.append([bm.verts.new((math.cos(a) * (r + x), math.sin(a) * (r + x), z)) for x, z in ((-ep, -h), (ep, -h), (ep, h), (-ep, h))])
        for p, q in zip(an, an[1:]):
            for j in range(4):
                bm.faces.new((p[j], p[(j + 1) % 4], q[(j + 1) % 4], q[j]))
        bm.faces.new(an[0]); bm.faces.new(an[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        o = objet(f'anneau{r}', bm, 'bronze'); o.matrix_world = Matrix.Translation(Vector(O * U)) @ M.to_4x4() @ Matrix.Diagonal((U, U, U, 1)); teinter_piece(o, .3)


def bouclier():
    """Disque bombé : jante, couronne de côtes, rosace de seize pétales, ombilic. Dos creux, brassière."""
    centre = J(1055, 725, 96); n = unit(V(.545, -.84, .06))
    e, f, w = repere(n, V(0, 0, 1))                      # e, f dans le plan, w vers l'œil
    M = Matrix((np.cross(f, w), f, w)).transposed(); M_ = np.array(M)
    R = 246
    bombe = lambda r: 62 * (1 - (r / R) ** 2)
    prof = [(R - 6, -9), (R, -2), (R + 1, 6), (R - 5, 13), (R - 14, 14), (R - 21, 8), (R - 25, 6), (R - 44, 13), (R - 47, 18), (R - 52, 18), (R - 55, 13)]
    prof += [(r, bombe(r) + 2) for r in (172, 156)] + [(150, 45), (146, 45), (142, bombe(142) + 1), (134, bombe(134) + 7), (128, bombe(128) + 7), (124, bombe(124) + 1)]
    prof += [(r, bombe(r) - 2) for r in (100, 76, 58)] + [(54, 70), (47, 74), (42, 70), (30, 72), (24, 76), (20, 82), (12, 86), (8, 82), (0, 82)]
    prof += []
    dos = [(R - 6, -9), (R - 22, -10), (R - 60, 6), (150, 30), (100, 44), (50, 52), (0, 54)]
    pose = Matrix.Translation(Vector(centre * U)) @ M.to_4x4() @ Matrix.Diagonal((U, U, U, 1))
    a = tour('bouclier', [(r, z) for r, z in prof], 60, mat='bronze'); b = tour('dos', dos[::-1], 32, mat='bronze')
    # tour() ferme les extrémités : on retire les deux fonds plats.
    for o in (a, b):
        bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.delete(bm, geom=[q for q in bm.faces if len(q.verts) > 8], context='FACES_ONLY'); bm.normal_update()
        s = sum(q.normal.z * q.calc_area() for q in bm.faces)
        if (s > 0) != (o is a):
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(o.data); bm.free(); o.matrix_world = pose; teinter_piece(o, .7, .6)

    def barre(r0, r1, l0, l1, h, ang, creux=0.):
        """Côte rayonnante en dos d'âne."""
        bm = bmesh.new(); an = []
        for i in range(4):
            r = r0 + (r1 - r0) * i / 3; l = l0 + (l1 - l0) * i / 3; z = bombe(r)
            k = h * (1 if i in (1, 2) else .35)
            an.append([bm.verts.new((x, r, z + y)) for x, y in ((-l, -3), (-l * .55, k), (l * .55, k), (l, -3))])
        for p, q in zip(an, an[1:]):
            for j in range(3):
                bm.faces.new((p[j], p[j + 1], q[j + 1], q[j]))
        bm.faces.new(an[0]); bm.faces.new(an[-1][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        o = objet('cote', bm, 'bronze'); o.matrix_world = pose @ Matrix.Rotation(ang, 4, 'Z'); teinter_piece(o, .3); return o
    for i in range(24):
        barre(146, 192, 2.6, 4.2, 10, math.tau * i / 24)
    for i in range(16):
        barre(60, 122, 3.2, 9.5, 9, math.tau * (i + .5) / 16)
    for i in range(40):                                  # cordon de la jante
        a_ = math.tau * i / 40
        if i % 10 == 5:
            continue
        barre(203, 219, 9.5, 10.5, 5, a_)
    for i in range(4):
        barre(196, 226, 12, 12, 16, math.tau * i / 4 + .1)
    # Brassière et poignée : elles vont chercher l'avant-bras et la main là où ils sont.
    C = Champ(centre - 200, centre + 200, 3.)
    L_ = lambda x, y, z: centre + M_ @ V(x, y, z)
    loc = lambda p: M_.T @ (p - centre)
    x, y, z = loc(MAIN_B); C.chaine([L_(x, y + 74, 40), L_(x, y + 50, z + 2), L_(x, y, z), L_(x, y - 50, z + 2), L_(x, y - 74, 40)], 7, k=0, pas=4)
    p = mix(COUDE_B, POIGNET_B, .42); x, y, z = loc(p)
    C.chaine([L_(x + 8, y + 66, 38), L_(x, y + 44, z - 14), L_(x, y, z - 37), L_(x, y - 44, z - 14), L_(x + 8, y - 66, 38)], 15, k=0, pas=4, plat=n, s=2.6)
    C.maillage('sangles', 600, 'bronze', patine, m, .5)


def hampe():
    a, b = LANCE; L = np.linalg.norm(a - b); w = unit(a - b); e, f, w = repere(w, V(0, -1, 0))
    M = Matrix((np.cross(f, w), f, w)).transposed()
    pose = Matrix.Translation(Vector(b * U)) @ M.to_4x4() @ Matrix.Diagonal((U, U, U, 1))
    h = 175
    o = tour('hampe', [(9, h - 20), (12, h), (10.5, h + 12), (8.5, h + 20), (8.8, L * .5), (8.2, L - 470), (12, L - 466), (12.5, L - 440), (9.5, L - 434), (8, L - 300)], 14, mat='bronze')
    o.matrix_world = pose; mailler(o, 60); teinter_piece(o)

    def fer(z0, z1, larg, pic, s):
        """Lame à nervure, en losange, de la douille à la pointe."""
        bm = bmesh.new(); N = 14; an = []
        for i in range(N + 1):
            t = i / N; z = z0 + (z1 - z0) * t
            l = larg * (math.sin(math.pi * min(1, t / pic) / 2) ** 1.6 if t < pic else max(0, math.cos(math.pi * (t - pic) / (1 - pic) / 2)) ** .85)
            l = max(l, 9 * (1 - t) ** .3 if t < .3 else .6); ep = max(12 * (1 - t) ** .7, .5)
            an.append([bm.verts.new((x, y, z)) for x, y in ((-l, 0), (-3.5, -ep * .55), (0, -ep), (3.5, -ep * .55), (l, 0), (3.5, ep * .55), (0, ep), (-3.5, ep * .55))])
        for p, q in zip(an, an[1:]):
            for j in range(8):
                bm.faces.new((p[j], p[(j + 1) % 8], q[(j + 1) % 8], q[j]))
        bm.faces.new(an[0]); bm.faces.new(an[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        o = objet('fer', bm, 'bronze'); o.matrix_world = pose; teinter_piece(o, .5)
    fer(L - 308, L, 27, .36, 1); fer(h, -4, 21, .28, 1)


def jupe(T, A):
    """Pagne d'écailles de bronze : cinq rangs qui se recouvrent, chacune un peu soulevée."""
    e, f, w = A; rng = random.Random(4)
    def surf(a, b, ext=0):
        t = np.clip((26 - b) / 130, 0, 1)
        return T(math.sin(a) * (110 + 30 * t ** 1.2 + ext), b, math.cos(a) * (89 + 34 * t ** 1.1 + ext + (16 if math.cos(a) < 0 else 0)) - 2)
    # Fond plein, pour ne jamais voir au travers.
    bm = bmesh.new(); N = 40; an = []
    for b in (36, 0, -40, -92):
        an.append([bm.verts.new(surf(math.tau * i / N, b, -7) * U) for i in range(N)])
    for p, q in zip(an, an[1:]):
        for i in range(N):
            bm.faces.new((p[i], p[(i + 1) % N], q[(i + 1) % N], q[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = objet('fond', bm, 'bronze'); peindre(o, NOIR)
    s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .06
    from commun import _appliquer
    _appliquer(o)
    bm = bmesh.new()
    for rang in range(7):
        b0 = 34 - rang * 21; n = 27 + rang
        for i in range(n):
            a = math.tau * (i + .5 * (rang % 2)) / n + rng.uniform(-.012, .012)
            if rang == 6 and rng.random() < .16:
                continue
            av = .5 + .5 * math.cos(a)                    # plus long devant
            l = 38 + rng.uniform(-2, 2) + (6 * av if rang > 4 else 0); lar = math.tau / n * .60
            P = []
            for v, k in ((0, .92), (.55, 1.), (.84, .70), (1., .12)):
                b = b0 - v * l; ex = 1 + 10 * v
                P.append([bm.verts.new(surf(a + s * lar * k, b, ex - 3.5 * abs(s) + (2.2 if s == 0 else 0)) * U) for s in (-1, 0, 1)])
            for p, q in zip(P, P[1:]):
                for j in range(2):
                    bm.faces.new((p[j], q[j], q[j + 1], p[j + 1]))
    bm.normal_update()
    c = sum((q.calc_center_median() - Vector(T(0, 0, 0) * U)).normalized().dot(q.normal) * q.calc_area() for q in bm.faces)
    if c < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    o = objet('ecailles', bm, 'bronze'); teinter_piece(o, 1., .5)


def epee(T, A):
    a, b = J(822, 716, 104), J(745, 990, 138); w = unit(a - b); L = np.linalg.norm(a - b)
    C = Champ(np.minimum(a, b) - 40, np.maximum(a, b) + 40, 2.)
    e, f, w = repere(w, AVT); e = e * np.sign(e[0]); P = lambda x, z, y=0: b + e * x + w * z + f * y
    C.fuseau(P(0, 8), P(0, L - 92), 9, 21, k=0, plat=f, s=1.9)
    C.fuseau(P(0, 4, 2), P(0, L - 92, 4), 2.5, 4, k=3)
    for z in (L - 104, L - 150):
        C.boite(P(0, z), (25, 13, 7), (e, f, w), rond=3, k=2)
    C.ell(P(0, 6), (12, 10, 11), (e, f, w), k=3)
    C.chaine([P(-32, L - 78), P(0, L - 84), P(32, L - 78)], [8, 7, 8], k=3)
    C.fuseau(P(0, L - 78), P(0, L - 22), 9, 8, k=3)
    for i in range(4):
        C.fuseau(P(-3, L - 66 + i * 12), P(3, L - 64 + i * 12), 9, k=2)
    C.ell(P(0, L - 12), (15, 11, 13), (e, f, w), k=2)
    C.maillage('epee', 1100, 'bronze', patine, m, .5)


def guerrier():
    _, T, A = corps(); H = tete(); cimier(H); bouclier(); hampe(); jupe(T, A); epee(T, A)


# --- Le port -----------------------------------------------------------------------------------
PENTE = .262; ANG = math.atan(PENTE)
quai = lambda x: 58.0 + PENTE * (x + .4) - 60              # face avant de la muraille, à l'abscisse x
MUR = (.47, .45, .40)


def macon(o, cote=.8, force=.07, eclats=.16, g=0, l=1.25, h=.58):
    bpy.context.view_layer.update(); mailler(o, cote); eroder(o, force, 1.6, eclats, g); joints(o, l, h); return o


def pan(x0, x1, g, gradins=(), haut=9.6, ep=3.5):
    """Un tronçon de muraille, face avant sur la ligne du quai, léger fruit, parapet et contreforts.
    gradins : (longueur, hauteur) des restes, au bout effondré ; à gauche si g vaut 1."""
    bas = -1.8

    def massif(nom, xa, xb, h, k, bout=0.):
        L = (xb - xa) / math.cos(ANG); cx = (xa + xb) / 2
        o = boite(nom, L, ep, h - bas, .12, 1, mat='appareil', teinte=MUR); mailler(o, 1.3)
        for v in o.data.vertices:
            t = v.co.z / (haut - bas); v.co.y *= 1 + .16 * (1 - t); v.co.y += ep / 2
            if bout and v.co.z > h - bas - .5:
                v.co.z += bout * math.sin(v.co.x * 2.3 + v.co.y * 1.9 + k)
        B = Matrix.Translation((cx, quai(cx), 0)) @ Matrix.Rotation(ANG, 4, 'Z')
        o.matrix_world = B @ Matrix.Translation((0, 0, bas)); bpy.context.view_layer.update()
        eroder(o, .08 + bout * .3, 1.7, .22, k); joints(o, 1.25, .58)
        return L, B
    L, base = massif(f'mur{g}', x0, x1, haut, g)
    x = x0 if g == 1 else x1
    for i, (l, h) in enumerate(gradins):
        massif(f'gradin{g}{i}', *((x - l, x + .1) if g == 1 else (x - .1, x + l)), h, g * 7 + i, .28)
        x += -l if g == 1 else l
    n = max(1, round(L / 3.1))
    for i in range(n):
        x = -L / 2 + (i + .5) * L / n
        c = boite('contrefort', .52, .5, haut - bas - .5, .06, 1, mat='pierre', teinte=(.44, .42, .37)); mailler(c, 3.2)
        c.matrix_world = base @ Matrix.Translation((x, -.02, bas)); bpy.context.view_layer.update(); eroder(c, .05, .9, .15, i + g)
    xs = [i * 1.55 for i in range(int(L / 1.55))]
    for j, y in enumerate((.18, ep - .2)):
        for i, x in enumerate(xs):
            if (i * 7 + g * 3 + j) % 11 == 0 or (j and i % 2):
                continue
            c = boite('parapet', 3.05 if j and i < len(xs) - 1 else 1.5, .42, .5 + ((i * 5 + g) % 3) * .03, .07, 1, mat='pierre', teinte=(.50, .48, .42))
            c.matrix_world = base @ Matrix.Translation((-L / 2 + x + (1.55 if j and i < len(xs) - 1 else .78), y, haut - .06)) @ Matrix.Rotation(((i * 13) % 5 - 2) * .012, 4, 'Z')
            mailler(c, 1.7); bpy.context.view_layer.update(); eroder(c, .05, .8, .12, i + 3 * g)


def fenetre(l, h, prof):
    p = [(-l / 2, 0), (l / 2, 0)] + [(l / 2 * math.cos(a), h - l / 2 + l / 2 * math.sin(a)) for a in [math.pi * i / 6 for i in range(7)]]
    return extrusion('ouv', p, prof, mat='appareil')


def tourelle(x, g, crete, cote=3.45, manque=()):
    """Tour carrée à fruit, trois baies cintrées, corniche et merlons."""
    y = quai(x); base = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(ANG, 4, 'Z') @ Matrix.Translation((0, 1.45, 0))
    haut = crete - .95; bas = -1.8
    o = boite(f'tour{g}', cote, cote, haut - bas, .06, 1, mat='appareil', teinte=(.49, .47, .41))
    for i in (0, 1, 3):
        for j in range(3):
            f = fenetre(.42, 1.05, .8)
            f.matrix_world = Matrix.Rotation(i * math.pi / 2, 4, 'Z') @ Matrix.Translation(((j - 1) * 1.0, -cote / 2 - .3, haut - bas - 1.75))
            bpy.context.view_layer.update(); booleen(o, f)
    mailler(o, 1.3)
    for v in o.data.vertices:
        z = v.co.z + bas; k = 1 + .22 * max(0, (9.4 - z) / 11.2) ** 1.1
        v.co.x *= k; v.co.y *= k
    o.matrix_world = base @ Matrix.Translation((0, 0, bas)); bpy.context.view_layer.update(); eroder(o, .05, 1.5, .08, g); joints(o, .95, .46)
    for z, l, h in ((haut - .02, cote + .34, .2), (haut - 2.25, cote + .2, .14), (9.3, cote + .3, .22)):
        c = boite('corniche', l, l, h, .05, 1, mat='pierre', teinte=(.53, .51, .45)); mailler(c, 1.3)
        c.matrix_world = base @ Matrix.Translation((0, 0, z)); bpy.context.view_layer.update(); eroder(c, .035, .7, .12, g + int(z))
    R = cote / 2 + .1
    for i in range(4):
        p = boite('acrotere', 2 * R, .3, .42, .04, 1, mat='pierre', teinte=(.50, .48, .42)); mailler(p, 2.4)
        p.matrix_world = base @ Matrix.Rotation(i * math.pi / 2, 4, 'Z') @ Matrix.Translation((0, -R + .15, haut + .16)); bpy.context.view_layer.update(); eroder(p, .03, .7, .1, g + i)
        for j in range(5):
            if (i, j) in manque:
                continue
            q = boite('merlon', .36, .3, .52 + (j * 7 + i + g) % 3 * .03, .05, 1, mat='pierre', teinte=(.55, .53, .46))
            q.matrix_world = base @ Matrix.Rotation(i * math.pi / 2, 4, 'Z') @ Matrix.Translation((-R + .18 + j * (2 * R - .36) / 5, -R + .15, haut + .54)); bpy.context.view_layer.update(); eroder(q, .03, .5, .12, g * 5 + i * 3 + j)


def pilier(x0, x1, y0, y1, g):
    """Massif du bout de quai et sa dalle, où pose le pied."""
    l, p = x1 - x0, y1 - y0
    o = boite(f'pilier{g}', l, p, 9.45 + 1.8, .1, 1, mat='appareil', teinte=(.50, .48, .42)); mailler(o, 1.1)
    for v in o.data.vertices:
        k = 1 + .12 * (1 - v.co.z / 11.25); v.co.x *= k; v.co.y *= k
    base = Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, 0)) @ Matrix.Rotation(ANG * .5, 4, 'Z')
    o.matrix_world = base @ Matrix.Translation((0, 0, -1.8)); bpy.context.view_layer.update(); eroder(o, .06, 1.6, .22, g); joints(o, 1.3, .62)
    for z, d, h in ((9.42, .25, .24), (9.64, .55, .36)):
        c = boite('dalle', l + 2 * d, p + 2 * d, h, .07, 1, mat='pierre', teinte=(.54, .52, .45)); mailler(c, 1.1)
        c.matrix_world = base @ Matrix.Translation((0, 0, z)); bpy.context.view_layer.update(); eroder(c, .035, .9, .16, g + 2)


def rocher(x, y, z, rx, ry, rz, g, cote=4):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=cote, radius=1)
    o = objet(f'roc{g}', bm, 'roche', (.36, .34, .30)); poser(o, x, y, z, rz=g, s=(rx, ry, rz)); bpy.context.view_layer.update()
    return eroder(o, .32, 2.6, 0, g)


def phare():
    d = 88; P = lambda px, py: lieu(px, py, d); X, Y = P(2838, 1000).x, d - 60
    z = lambda py: P(2838, py).z; k = d / F_ * 1.01; T_ = (.47, .45, .41)
    prof = lambda *q: [(l * k / 2, z(py)) for l, py in q]
    def et(nom, seg, pr, mat='appareil', c=.9, g=0):
        o = tour(nom, pr, seg, mat=mat, teinte=T_); poser(o, X, Y, 0, rz=math.pi / seg + .1); bpy.context.view_layer.update()
        mailler(o, c); eroder(o, .05, 1.6, .12, g)
        return joints(o, 1.1, .5) if mat == 'appareil' else o
    et('ph1', 4, [(170 * k * .72, z(1200)), (158 * k * .72, z(935))], g=1); et('ph1c', 4, prof((250, 935), (262, 925), (250, 915), (206, 905)), 'pierre', g=2)
    et('ph2', 8, prof((172, 905), (158, 770)), g=3); et('ph2c', 8, prof((166, 772), (182, 762), (178, 750), (136, 742)), 'pierre', g=4)
    et('ph3', 8, prof((132, 745), (106, 548)), g=5); et('ph3c', 16, prof((110, 552), (150, 538), (158, 528), (150, 524), (90, 522)), 'pierre', .7, 6)
    et('ph4', 8, prof((84, 524), (84, 492), (100, 488), (100, 482), (60, 480)), 'pierre', .6, 7)
    for i in range(8):
        if i == 5:
            continue
        a = math.tau * i / 8; h = z(436) - z(484)
        c = tour('col', [(.13, 0), (.11, h)], 8, mat='pierre', teinte=(.55, .53, .47)); poser(c, X + math.cos(a) * .92, Y + math.sin(a) * .92, z(484))
    et('ph5', 8, prof((112, 438), (112, 430), (92, 424), (30, 404), (5, 398)), 'pierre', .5, 8)
    # L'îlot
    zb = z(1165)
    rocher(X, Y + 1, 1, 7.6, 6.6, zb + .6, 1, 4); rocher(X - 5.2, Y - 1.5, 0, 4.6, 4, 7.5, 2, 3); rocher(X + 6.2, Y - .5, 0, 5, 4.6, 9, 3, 3); rocher(X + 1, Y - 4, 0, 4.2, 3, 5.6, 4, 3)


def colonne_seule():
    """À gauche, la colonne votive de l'affiche ; sa statue est tombée."""
    d = 84; P = lambda px, py: lieu(px, py, d); X, Y = P(556, 700).x, d - 60; h = P(556, 552).z
    bm = bmesh.new(); an = []; N = 32
    for i in range(12):
        t = i / 11; r = .95 - .2 * t ** 1.4; an.append([bm.verts.new(((r * (1 - .09 * (j % 2))) * math.cos(math.tau * j / N), (r * (1 - .09 * (j % 2))) * math.sin(math.tau * j / N), h * t)) for j in range(N)])
    for p, q in zip(an, an[1:]):
        for j in range(N):
            bm.faces.new((p[j], p[(j + 1) % N], q[(j + 1) % N], q[j]))
    o = objet('fut', bm, 'pierre', (.52, .50, .44)); poser(o, X, Y, 0, ry=-.012); bpy.context.view_layer.update(); eroder(o, .05, 1.2, .05, 3)
    c = tour('chap', [(.74, 0), (.8, .2), (1.15, .55), (1.2, .62)], 20, mat='pierre', teinte=(.54, .52, .46)); poser(c, X - .3, Y, h - .1)
    c = boite('abaque', 2.7, 2.7, .42, .06, 1, mat='pierre', teinte=(.54, .52, .46)); mailler(c, .6); poser(c, X - .3, Y, h + .5, rz=.12); bpy.context.view_layer.update(); eroder(c, .05, .7, .2, 5)
    for i, (l, z, b) in enumerate(((4.4, .2, 1.1), (3.4, 1.2, .9), (2.7, 2., .7))):
        c = boite('socle', l, l, b, .08, 1, mat='pierre', teinte=(.50, .48, .42)); mailler(c, .8); poser(c, X, Y, z, rz=.12); bpy.context.view_layer.update(); eroder(c, .06, .9, .2, i)
    rocher(X, Y, -1, 4.4, 4, 2, 9, 3)


def port():
    pan(-26.6, -3.9, 1, ((1.3, 8.2), (1.7, 6.3), (1.2, 3.6), (2.2, 1.5)))
    pan(9.6, 29.6, 2, ((1.6, 8.4), (1.2, 5.8), (1.9, 3.9), (1.6, 1.2)))
    pilier(-4.35, -1.35, quai(-2.8) - .15, quai(-2.8) + 3.7, 1); pilier(6.75, 10.4, quai(8.4) - .15, quai(8.4) + 4.3, 2)
    for i, (px, d, py) in enumerate(((672, 53.6, 1432), (1278, 55.8, 1398), (2838, 64.3, 1330), (3258, 67, 1306))):
        p = lieu(px, py, d); tourelle(p.x, 11 + i, p.z, manque={0: {(1, 2), (2, 3), (2, 4)}, 1: {(2, 1), (3, 3)}, 2: {(2, 2), (1, 4)}, 3: {(1, 1), (2, 0), (2, 1)}}[i])
    phare(); colonne_seule()
    rng = random.Random(5)
    for i in range(16):                                   # blocs tombés, au pied des brèches
        gauche = i % 2; x = (-29 + rng.uniform(-4, 6)) if gauche else (32 + rng.uniform(-3, 4))
        if i > 11:
            x = rng.uniform(-22, 28)
        y = quai(x) + rng.uniform(-3.2, -.8) if i % 3 else quai(x) + rng.uniform(4, 7)
        l = rng.uniform(.8, 1.7)
        b = boite(f'bloc{i}', l, rng.uniform(.6, 1), rng.uniform(.5, .8), .09, 1, mat='pierre', teinte=(.46, .44, .38)); mailler(b, .9)
        poser(b, x, y, rng.uniform(-.25, .25), rz=rng.uniform(0, 3), rx=rng.uniform(-.4, .4), ry=rng.uniform(-.4, .4)); bpy.context.view_layer.update(); eroder(b, .06, .7, .2, i)


vider()
if __name__ == '__main__':
    guerrier(); print('guerrier', sum(len(o.data.polygons) for o in bpy.data.objects)); port()
    finir('rhodes', angle=54, budget=90000, precision=12)
