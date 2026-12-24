"""Zeus à Olympie, d'après l'affiche 09 : le dieu d'or et d'ivoire dans la nef, sous le toit crevé.

Même méthode que pour Rhodes : les attaches et les plis sont relevés sur l'affiche, puis posés à leur profondeur.
"""
import commun
from commun import *
from corps import *
from scipy.interpolate import CubicSpline

alleger_occlusion(commun)
_avant = commun._occlusion


def _paliers(objs, *a, **k):
    """Couleurs et occlusion arrondies au trentième : invisible une fois interpolé, et le fichier maigrit."""
    _avant(objs, *a, **k)
    for o in objs:
        c = o.data.color_attributes['Col']; v = np.empty(len(o.data.vertices) * 4, np.float32); c.data.foreach_get('color', v); c.data.foreach_set('color', np.round(v * 30) / 30)


commun._occlusion = _paliers
F_ = 1920 / math.tan(math.radians(50 / 2))
OEIL = Vector((0, -50, 2.3)); THETA = math.atan(720 / F_)
D0 = 58.                        # distance du buste
U = D0 / F_                     # une unité de corps, en mètres


def lieu(px, py, d):
    """Pixel de l'affiche, à la distance d devant l'œil : mètres."""
    u, v = (px - 1920) / F_, (1080 - py) / F_; c, s = math.cos(THETA), math.sin(THETA)
    y, z = c - v * s, s + v * c
    return Vector((u * d / y, d - 50, 2.3 + z * d / y))


def J(x, y, z=0.):
    """Pixel de l'affiche, z unités vers l'œil : unités de corps."""
    return np.array(lieu(x, y, D0 - z * U)) / U


m = lambda p: p * U
AV = V(0, -1, 0); HAUT = V(0, 0, 1); COTE = V(1, 0, 0)
IVOIRE, IVOIRE_CREUX, OR, OR_CREUX, OR_VIF = V(.80, .74, .60), V(.40, .36, .27), V(.80, .50, .13), V(.30, .17, .05), V(1., .74, .30)


def ivoire(p, c1, c2, n):
    r = mix(IVOIRE * np.ones((len(p), 1)), IVOIRE_CREUX, np.clip(-c1 * 4 - .05, 0, .8)[:, None])
    return np.clip(r, .02, 1)


def chevelure(p, c1, c2, n):
    r = mix(IVOIRE, IVOIRE_CREUX * .55, np.clip(-c1 * 6 + .10, 0, .95)[:, None])
    return np.clip(mix(r, IVOIRE * 1.12, np.clip(c1 * 4 - .1, 0, .8)[:, None]), .02, 1)


def dorure(p, c1, c2, n):
    r = mix(OR * np.ones((len(p), 1)), OR_CREUX, np.clip(-c1 * 4.5 + .02, 0, .85)[:, None])
    return np.clip(mix(r, OR_VIF, np.clip(c1 * 4 - .05, 0, .8)[:, None]), .02, 1)


def surface(C, x, y, z0=420, z1=-260):
    """Point de la peau vu par l'œil au pixel (x, y) ; None si l'on passe à côté."""
    zs = np.linspace(z0, z1, 240); P = np.array([J(x, y, z) for z in zs])
    d = map_coordinates(C.D, ((P - C.o) / C.pas).T, order=1, mode='nearest')
    k = np.nonzero(d < 0)[0]
    return P[k[0]] if len(k) else None


def pli(C, pts, r, k=9., creux=False, dz=0.):
    """Un pli dessiné sur l'affiche, posé sur la surface."""
    P, R = [], []
    n = len(pts); t = np.linspace(0, n - 1, n * 3); xs, ys = CubicSpline(range(n), np.array(pts, float), bc_type='natural')(t).T
    for i, (x, y) in enumerate(zip(xs, ys)):
        s = surface(C, x, y)
        if s is not None:
            P.append(s + AV * dz); R.append(r * (.45 + .55 * math.sin(math.pi * (i + .7) / (len(xs) + .4))))
    if len(P) > 2:
        C.chaine(P, R, k=k, pas=2, mode='-' if creux else '+')


# --- Pose --------------------------------------------------------------------------------------
BASSIN, COU = J(1868, 1175, -10), J(1862, 792, -22)
SCEPTRE = J(2223, 350, 215), J(2198, 1706, 215)
sceptre = lambda y: mix(SCEPTRE[0], SCEPTRE[1], (y - 350) / 1356)
EA, CA, PA = J(1700, 830, -10), J(1664, 1016, -24), J(1636, 1054, 112)           # bras de la Victoire
EB, CB, PB = J(2040, 806, -6), J(2256, 760, 84), J(2272, 520, 162)              # bras du sceptre
HG, GG, CG = J(1808, 1190, 0), J(1745, 1238, 300), J(1722, 1640, 205)
HD, GD, CD = J(1930, 1190, 0), J(2046, 1236, 305), J(2106, 1636, 262)
ESTRADE = lieu(1870, 1712, 53.2).z                                                 # dessus du socle
GLOBE = J(1597, 1010, 150)
TETE = J(1858, 632, 22)


def corps():
    C = Champ(J(1520, 1740, 480) - V(60, 60, 20), J(2330, 400, -200) + V(40, 60, 40), 3.1)
    T, A = torse(C, BASSIN, COU - BASSIN, AV, s=1.08, taille=1.04, abdos=.8)
    e, f, w = A; F = C.fuseau
    C.ell(T(0, 95, 44), (62, 40, 62), A, k=22)                                     # ventre d'homme mûr
    bras(C, EA, CA, PA, V(-.1, -1, .3), 1.24)
    bras(C, EB, CB, PB, V(-.1, -.5, 1), 1.24)
    m0 = sceptre(440)
    poing(C, m0, SCEPTRE[0] - SCEPTRE[1], V(-.80, -.60, .1), V(-.6, -1, 0), 11, 1.18)
    F(PB, m0 + V(.80, .60, -.1) * 34, 27, 28, k=16)
    # Main ouverte sous le globe
    F(PA, PA + V(-26, -48, 6), 20, 22, k=10, plat=HAUT, s=1.5)
    for i in range(4):
        b = PA + V(-44 + i * 17, -62 - (i in (1, 2)) * 6, 6)
        C.chaine([b, b + V(-4, -24, -2), b + V(-6, -44, 6), b + V(-6, -56, 18)], [10, 9.5, 9, 7.5], k=2.5, pas=2)
    C.chaine([PA + V(6, -20, 8), PA + V(18, -44, 12), PA + V(16, -66, 20)], [12, 10, 8], k=4)
    # Cou
    F(T(0, 325, -20), TETE + V(0, 14, -30), 58, 50, k=26)
    for c in (-1, 1):
        F(T(12 * c, 350, 42), TETE + e * c * 44 - w * 34 + V(0, 14, 0), 11, 14, k=8)
    # La jambe nue, et le pied qui dépasse du manteau
    jambe(C, HD, GD, CD, V(.12, -1, .55), 1, 1.12)
    sol = ESTRADE / U
    CD[2] = CD[2]
    pied(C, V(CD[0], CD[1], 0), V(.30, -1), 1, 1.12, sol)
    F(CD, V(CD[0], CD[1], sol + 40), 24, 25, k=10)
    F(GG, CG, 42, 22, k=0); F(CG, V(CG[0], CG[1], sol + 40), 23, 25, k=10)
    pied(C, V(CG[0], CG[1], 0), V(-.42, -1), -1, 1.12, sol)
    return C.maillage('corps', 6700, 'ivoire', ivoire, m, .7), T, A


def manteau(T, A):
    """Le manteau d'or : une nappe tendue d'un genou à l'autre, creusée de plis, et un pan qui tombe."""
    C = Champ(J(1520, 1740, 480) - V(60, 60, 20), J(2330, 700, -200) + V(40, 60, 40), 3.1)
    e, f, w = A; F = C.fuseau
    F(HG, GG, 88, 74, k=0); F(HD, GD, 86, 60, k=40)
    F(mix(HG, HD, .5) + V(0, 0, 20), mix(GG, GD, .5) + V(0, 10, 4), 84, 60, k=60)
    F(T(-90, 20, 0), T(90, 20, 0), 74, 74, k=40)
    F(GG, mix(GG, CG, .62), 72, 62, k=30)
    bas = J(1980, 1470, 250)
    F(mix(GG, GD, .40) + V(0, 20, -20), J(1840, 1420, 215), 66, 58, k=70)
    F(mix(GG, GD, .7) + V(0, 14, -10), J(1935, 1400, 240), 52, 42, k=50)
    # Ourlet : on coupe net sous le mollet, en biais.
    a, b = J(1660, 1452, 240), J(1960, 1478, 240)
    n = unit(np.cross(b - a, V(0, 1, 0))); n = n * np.sign(n[2] or 1)
    C.poser(lambda x, y, z: -((x - a[0]) * n[0] + (y - a[1]) * n[1] + (z - a[2]) * n[2]), C.o, C.o + np.array(C.D.shape) * C.pas, 5, mode='x', marge=0)
    # Creux ouvert entre les jambes, sous la nappe
    C.poser(lambda x, y, z: np.sqrt((x - J(1850, 1400, 0)[0]) ** 2 * .35 + (y - J(1850, 1480, 60)[1]) ** 2 + (z - J(1850, 1500, 60)[2]) ** 2) - 120, J(1850, 1480, 60) - 220, J(1850, 1480, 60) + 220, 12, mode='-')
    # Plis : relevés sur l'affiche. Grands arcs d'un genou à l'autre, puis cassures près de l'ourlet.
    X, Y = 1050, 850
    P = lambda *q: [(X + a, Y + b) for a, b in q]
    for q, r in ((P((662, 326), (720, 372), (830, 378), (930, 330)), 13), (P((654, 368), (720, 424), (830, 420), (936, 356)), 12), (P((662, 424), (740, 484), (840, 462), (930, 400)), 14),
                 (P((656, 476), (720, 534), (820, 526), (900, 470)), 11), (P((660, 520), (730, 578), (820, 582), (890, 536)), 13), (P((700, 300), (790, 326), (880, 316), (960, 288)), 11),
                 (P((680, 278), (760, 296), (850, 292), (930, 274)), 9), (P((650, 566), (690, 606), (780, 616), (880, 596)), 9), (P((636, 400), (640, 470), (650, 560)), 10), (P((662, 372), (676, 450), (680, 540)), 8)):
        pli(C, q, r, 7)
    for q, r in ((P((650, 346), (730, 400), (830, 400), (930, 344)), 8), (P((648, 396), (735, 455), (835, 442), (930, 380)), 8), (P((650, 446), (735, 512), (830, 496), (915, 436)), 9),
                 (P((650, 498), (730, 558), (820, 556), (895, 504)), 8), (P((690, 288), (775, 312), (870, 304), (950, 280)), 6)):
        pli(C, q, r, 9, True, 3)
    for q, r in ((P((985, 262), (1030, 330), (1040, 400)), 9), (P((955, 262), (1000, 340), (1012, 420)), 10), (P((930, 280), (968, 350), (980, 440)), 9), (P((1005, 420), (965, 452), (930, 470)), 9),
                 (P((664, 306), (640, 350), (640, 400)), 9), (P((700, 344), (780, 356), (850, 350)), 6), (P((690, 398), (770, 412), (850, 396)), 6), (P((720, 455), (790, 470), (860, 440)), 6), (P((700, 512), (770, 530), (850, 514)), 6)):
        pli(C, q, r, 5)
    for q, r in ((P((970, 262), (1016, 334), (1026, 410)), 7), (P((942, 272), (984, 345), (996, 430)), 7)):
        pli(C, q, r, 7, True, 3)
    # Le pan qui tombe entre les jambes jusqu'à l'estrade
    for i, (x0, x1, r) in enumerate(((900, 886, 12), (914, 901, 9), (927, 916, 14), (941, 930, 9), (953, 945, 13), (966, 959, 9), (977, 973, 11))):
        dz = (0, -13, 5, -14, 3, -13, -4)[i]
        q = [J(X + x0, Y + 372, 312 - i * 5 + dz), J(X + x0 - 10, Y + 470, 290 - i * 5 + dz), J(X + mixf(x0, x1, .6), Y + 610, 262 + dz), J(X + x1, Y + 740, 238 + dz), J(X + x1 + 5 * math.sin(i * 2), Y + 846 + (i % 3) * 5, 230 + dz * 1.4)]
        C.chaine(q, [r * .8, r, r * 1.1, r * 1.25, r * 1.5], k=2.5, pas=4)
    # Ourlet épaissi
    for (xa, ya), (xb, yb), r in (((1672, 1452), (1782, 1474), 8), ((1782, 1474), (1925, 1474), 8)):
        pli(C, [(xa, ya), ((xa + xb) / 2, (ya + yb) / 2 + 3), (xb, yb)], r, 3)
    # Bourrelet roulé autour de la taille
    for i, (b, r, a0) in enumerate(((44, 27, 0), (22, 25, .4), (62, 18, .8))):
        pts = [T(math.sin(t) * (112 + 6 * math.sin(3 * t + a0)), b + 9 * math.sin(2 * t + a0 * 3), math.cos(t) * (92 + 4 * i) + 6) for t in np.linspace(-1.75, 1.75, 11)]
        C.chaine(pts, r, k=8, pas=3)
    C.maillage('manteau', 4700, 'or', dorure, m, .8)
    # Pan sur l'épaule gauche : rubans verticaux serrés, qui passent dans le dos.
    C = Champ(J(1900, 1240, 260) - V(30, 30, 10), J(2140, 690, -200) + V(40, 40, 60), 2.8)
    X, Y = 1450, 150
    for i in range(9):
        t = i / 8; xh = 516 + 104 * t; xb = 488 + 88 * t; haut = i % 2 == 0; r = (12.5 if haut else 8.5) + 1.2 * math.sin(i * 2.2)
        zz = 58 + 24 * math.sin(math.pi * (t * .8 + .15)) + (7 if haut else -8)
        ond = lambda k: 8 * math.sin(k * 2.2 + i * .35)
        q = [J(X + xh + 10, Y + 640, -120), J(X + xh + 8, Y + 578 + 14 * abs(t - .5), -44), J(X + xh, Y + 602 + 20 * t, 42 + 14 * (1 - t)), J(X + mixf(xh, xb, .3) + ond(1), Y + 690, zz + 26), J(X + mixf(xh, xb, .65) + ond(2), Y + 790, zz + 24),
             J(X + xb + ond(3), Y + 880, zz + 22), J(X + xb + 6 + ond(3.6), Y + 930 + 46 * t, zz + 14)]
        C.chaine(q, [r * .9, r * 1.1, r * 1.15, r * 1.1, r * 1.05, r, r * .8], k=2.5, pas=4)
    C.fuseau(J(X + 560, Y + 612, 0), J(X + 548, Y + 860, 44), 34, 30, k=6, plat=AV, s=1.3)
    C.maillage('pan', 2200, 'or', dorure, m, .6)


def tete():
    o = TETE; f = unit(V(-.10, -1, -.10)); e, f, w = repere(V(0, 0, 1), f); e = e * np.sign(e[0]); A = (e, f, w)
    T = lambda a, b, c: o + e * a + w * b + f * c
    C = Champ(o - V(135, 150, 170), o + V(135, 150, 165), 2.)
    g = lambda c, r, k, mode='+': C.ell(T(*c), r, A, k=k, mode=mode)
    F = C.fuseau
    g((0, 30, -14), (61, 74, 71), 0); g((0, -20, 12), (50, 52, 60), 18); g((0, -66, 26), (32, 36, 28), 16)
    # Front en deux bosses, arcade, orbites profondes
    g((-20, 48, 52), (24, 14, 18), 14); g((20, 48, 52), (24, 14, 18), 14); g((0, 26, 58), (17, 12, 14), 12)
    for s in (-1, 1):
        C.ell(T(25 * s, 3, 64), (18, 14, 12), A, k=7, mode='-')
        C.chaine([T(8 * s, 15, 68), T(24 * s, 21, 65), T(38 * s, 19, 55), T(48 * s, 10, 42)], [6.5, 7.5, 7, 5], k=7)      # sourcil
        g((25 * s, 1.5, 44.5), (13, 11.5, 12.5), 1.5)                                  # œil
        C.chaine([T(10.5 * s, -.5, 58), T(18 * s, 8, 59), T(28 * s, 9, 57), T(40 * s, .5, 49)], [2.6, 4.2, 4.4, 3.2], k=1.5)   # paupières
        C.chaine([T(12 * s, -2.5, 57), T(24 * s, -9, 55.5), T(39 * s, -1.5, 48.5)], [2.2, 3.4, 2.6], k=2.5)
        C.ell(T(25 * s, 1.5, 59), (3.2, 2.6, 3.2), A, k=1.5, mode='-')                    # regard
        g((35 * s, -24, 40), (17, 17, 15), 12); F(T(44 * s, -12, 34), T(54 * s, -4, 4), 10, 10, k=12)                         # pommette
        g((10.5 * s, -33, 67), (6.8, 8.5, 6.2), 4)                                     # aile du nez
        F(T(13 * s, -30, 62), T(24 * s, -52, 52), 4, 5, k=8)
    F(T(0, 20, 64), T(0, -26, 80), 8, 10, k=8); g((0, -31, 80), (9, 9, 8), 6)       # nez droit
    g((0, -54, 60), (19, 8, 5.4), 4); g((0, -65, 58), (15.5, 8, 6), 4)                # lèvres
    F(T(-17, -59.3, 70), T(17, -59.3, 70), 2., 2., k=3, mode='-')
    F(T(0, -40, 74), T(0, -49, 72), 2.4, 2.4, k=4, mode='-')
    C.maillage('visage', 4100, 'ivoire', ivoire, m, .5)
    H = C = Champ(C.o, C.o + (np.array(C.D.shape) - 1) * C.pas, C.pas)
    g((0, -88, 20), (44, 40, 34), 0); g((0, -52, 6), (57, 40, 36), 14); g((0, 53, -22), (61, 59, 61), 10)
    C.ell(T(0, -50, 66), (24, 22, 22), A, k=6, mode='-')                                # la bouche reste libre
    rng = random.Random(11)
    # Barbe : cinq rangs de mèches en S, terminées en boucle.
    for j, (y0, n, amp, larg, prof_, L) in enumerate(((-18, 9, 1.75, 60, 48, 34), (-42, 11, 1.70, 60, 52, 34), (-64, 13, 1.45, 56, 56, 34), (-84, 11, 1.35, 48, 54, 32), (-100, 8, 1.2, 36, 48, 28))):
        for i in range(n):
            a = ((i + .5) / n * 2 - 1) * amp; t = abs(a)
            if t < (.95, .62, .30, 0, 0)[j]:
                continue
            h = lambda da, y, ex: T(math.sin(a + da) * (larg + ex), y, 6 + math.cos(a + da) * (prof_ + ex))
            c = 1 if a > 0 else -1; c = c * (1 if (i + j) % 3 else -1); l = L * rng.uniform(.9, 1.12); q = rng.uniform(-.04, .04)
            C.chaine([h(q, y0 + 9, -7), h(q + .07 * c, y0 - l * .22, 1), h(q - .03 * c, y0 - l * .55, 5), h(q + .08 * c, y0 - l * .88, 7), h(q + .20 * c, y0 - l * .84, 8), h(q + .19 * c, y0 - l * .60, 9)],
                     [6, 8, 8.4, 7.4, 5.8, 3.6], k=1.8, pas=3)
    for c in (-1, 1):
        C.chaine([T(2 * c, -44, 73), T(14 * c, -47, 73), T(28 * c, -55, 66), T(40 * c, -70, 55), T(45 * c, -86, 48), T(39 * c, -92, 52)], [4.5, 7, 7.6, 7.2, 5.6, 3.4], k=2, pas=4)
        C.chaine([T(8 * c, -49, 71), T(22 * c, -55, 67), T(32 * c, -69, 59), T(33 * c, -82, 57)], [3, 5, 5.2, 3.4], k=1.6, pas=4)
        C.chaine([T(3 * c, -74, 62), T(6 * c, -86, 64), T(2 * c, -97, 64), T(9 * c, -104, 64)], [4.5, 6, 6, 3.5], k=2)
    # Chevelure : raie au milieu, longues mèches ondées jusqu'aux épaules, sur deux couches.
    for couche, (ex, n) in enumerate(((0, 11), (10, 9))):
        for c in (-1, 1):
            for i in range(n):
                A0 = 1.27 + i * (1.86 / n) + .09 * couche; pts, R = [], []
                bas = -104 - 14 * math.sin(i * 1.9 + couche) - 8 * (i > 2); ph = i * 1.6 + couche * 2
                p0 = [T(c * 3, 112 - .013 * (i * 13 - 42) ** 2, 38 - i * 13), T(c * (18 + i % 2 * 6), 117 - .013 * (i * 13 - 46) ** 2, 35 - i * 13), T(c * (38 + i), 110 - .012 * (i * 13 - 46) ** 2, 39 - i * 12), T(c * (60 + i), 100 - i * 2, 30 - i * 10)]
                pts += p0; R += [4.5, 6.2, 6.4, 8]
                for k in range(11):
                    t = k / 10; y = 88 + (bas - 88) * t; on = 6.5 * math.sin(t * 14 + ph)
                    a = A0 - .10 * math.sin(math.pi * t) + .10 * math.sin(t * 14 + ph + 1.2)
                    rl = 70 + ex + 13 * math.sin(math.pi * min(1, t * 1.25 + .1)) - 6 * t + on; rp = 70 + ex + 10 * math.sin(math.pi * t) + on
                    pts.append(T(c * math.sin(a) * rl, y, -14 + math.cos(a) * rp)); R.append(9.6 - 4.6 * t ** 4)
                C.chaine(pts, R, k=1.4, pas=3)
        for c in (-1, 1):                                              # anastolè : le front se dégage en flammes
            for i in range(5 - couche):
                x = 7 + i * 14 + couche * 7; z = 60 - i * i * 2.4; y = 60 - i * 6
                C.chaine([T(c * x, y, z - 4), T(c * (x + 1), y + 24, z + 10), T(c * (x + 8), y + 42 - couche * 6, z + 9), T(c * (x + 22), y + 38 - couche * 8, z + 4), T(c * (x + 30), y + 18, z + 2), T(c * (x + 23), y + 6, z + 4)],
                         [6, 10, 11, 10, 7.5, 4], k=2, pas=4)
    C.maillage('cheveux', 8200, 'ivoire', chevelure, m, .5)
    # Couronne d'olivier : rameau et feuilles d'or
    C = Champ(C.o, C.o + (np.array(C.D.shape) - 1) * 2., 2.)
    tour_ = lambda t, x=0, h=0: T(math.sin(t) * (94 + x), 84 + h + 6 * math.cos(t), -16 + math.cos(t) * (100 + x))
    C.chaine([tour_(t) for t in np.linspace(-2.5, 2.5, 18)], 4.5, k=0, pas=2)
    for c in (-1, 1):
        for i in range(11):
            t = c * (.10 + i * .21); u = c * .22
            for h, x in ((11, 6), (-7, 8)):
                a, b = tour_(t, 2), tour_(t + u, x + 5, h * 1.5)
                C.fuseau(a, b, 2.5, 1., r=9, pic=.45, k=2, plat=unit(np.cross(b - a, w)), s=1.9)
    C.maillage('couronne', 1600, 'or', dorure, m, .4)


def aile(C, racine, dehors, haut, dos, L, n=9, ep=5., ouvert=(.05, 1.25)):
    """Aile levée : rémiges en éventail, puis deux rangs de couvertures. dehors, haut, dos : trois axes."""
    for rang, (k, r, dz) in enumerate(((1., 1., 0), (.62, 1.05, 1), (.36, 1.1, 2))):
        for i in range(n - rang):
            t = i / (n - 1 - rang); a = ouvert[0] + (ouvert[1] - ouvert[0]) * t
            d = unit(dehors * math.sin(a) + haut * math.cos(a) * (1 - 1.25 * t))
            l = L * k * (1 - .42 * t ** 1.3)
            p0 = racine + dehors * L * .20 * (1 - t) + haut * L * .14 * (1 - t)
            C.chaine([p0, p0 + d * l * .5 + dos * L * .07 - dos * dz * ep * .7, p0 + d * l + dos * L * .02 + haut * L * .05 * (1 - t) - dos * dz * ep * .7], [ep * r, ep * 1.45 * r, ep * .7], k=1.2, pas=3, plat=dos, s=1.5)
    C.fuseau(racine, racine + dehors * L * .24 + haut * L * .20, ep * 1.9, ep * 1.5, k=4)


def victoire():
    """Niké ailée, posée sur le globe : chiton plaqué par le vent, couronne tendue."""
    o = GLOBE + V(8, 0, 52)
    C = Champ(o - V(130, 60, 12), o + V(120, 60, 240), 1.8); F = C.fuseau
    p = lambda x, z, y=0: o + V(x, y, z)
    F(p(0, 98), p(2, 142), 17, 19, k=0, plat=AV, s=1.25); C.ell(p(2, 146), (22, 15, 15), k=8)
    for c in (-1, 1):
        C.ell(p(2 + 9 * c, 150, -13), (8, 7, 8), k=4)
        F(p(4 * c, 98), p(7 * c + 4, 52, -8 - 5 * c), 16, 12, k=10); F(p(7 * c + 4, 52, -8 - 5 * c), p(9 * c + 8, 6, 4), 12, 14, k=8)
    F(p(2, 160), p(1, 178, -3), 7.5, 6.5, k=5); C.ell(p(0, 191, -4), (12, 14, 14.5), k=3); C.ell(p(0, 182, -10), (8, 8.5, 7), k=5)
    F(p(0, 193, -17.5), p(0, 186, -21.5), 2, 2.8, k=2.5)                                           # nez
    for c in (-1, 1):
        C.ell(p(5.4 * c, 192, -19), (3.6, 3, 2.6), k=1.5, mode='-'); C.ell(p(5.2 * c, 191.5, -15.5), (2.6, 2.6, 2), k=.6)
        C.chaine([p(1 * c, 204, -13), p(8 * c, 200, -11), p(12 * c, 192, -3), p(8 * c, 188, 9)], [3, 3.8, 4.2, 4.5], k=1.2, pas=2)
    F(p(-3, 179.5, -18), p(3, 179.5, -18), 1.6, 1.6, k=1.5); C.ell(p(0, 197, 0), (12.6, 12, 14), k=1); C.ell(p(0, 195, 15), (8.5, 8, 8), k=2)
    C.chaine([p(-17, 157), p(-34, 141, -14), p(-44, 152, -34)], [7, 6, 4.8], k=4); C.chaine([p(21, 157), p(33, 138, -10), p(27, 126, -34)], [7, 6, 4.5], k=4)
    C.chaine([p(-56 + 15 * math.cos(t), 160 + 15 * math.sin(t), -40) for t in np.linspace(0, math.tau, 13)], 3.4, k=1, pas=2)
    for i in range(11):                                                     # plis du chiton
        a = -1.7 + i * .34; x0, y0 = math.sin(a) * 18, -math.cos(a) * 15; x1, y1 = math.sin(a) * 33 + 10, -math.cos(a) * 24 + 6
        C.chaine([p(x0 * .9, 128, y0 * .9), p(x0, 96, y0 * 1.05), p(mixf(x0, x1, .5) + 2, 50, mixf(y0, y1, .55)), p(x1, 4 + 5 * (i % 2), y1)], [2.5, 3.6, 5, 5.5], k=2.5, pas=3)
    C.chaine([p(-19, 104, -8), p(0, 97, -20), p(21, 104, -8)], 3.6, k=2)
    for c in (-1, 1):
        aile(C, p(8 * c, 150, 12), V(c, .28, 0), HAUT, V(0, 1, 0), 92, 8, 5, (.45, 1.5))
    C.maillage('victoire', 3400, 'or', dorure, m, .35)
    C = Champ(GLOBE - 64, GLOBE + 64, 3.); C.ell(GLOBE, (47, 47, 47), k=0)
    C.poser(lambda x, y, z: np.maximum(np.abs(z - GLOBE[2] + .3 * (x - GLOBE[0])) - 4, np.sqrt((x - GLOBE[0]) ** 2 + (y - GLOBE[1]) ** 2 + (z - GLOBE[2]) ** 2) - 50), GLOBE - 52, GLOBE + 52, 1.5)
    C.maillage('globe', 320, 'or', dorure, m, .5)


def aigle():
    o = J(2228, 262, 215); C = Champ(o - V(100, 60, 80), o + V(100, 60, 90), 1.6); p = lambda x, z, y=0: o + V(x, y, z); F = C.fuseau
    F(p(-2, -34, 8), p(0, 20, -4), 15, 18, k=0); C.ell(p(0, -2, -6), (19, 17, 27), k=6)
    F(p(0, 24, -6), p(-7, 46, -10), 12, 9, k=8); C.ell(p(-10, 52, -12), (10.5, 11, 9.5), k=4)
    C.chaine([p(-16, 53, -17), p(-26, 50, -23), p(-29, 42, -25)], [5, 4, 1.8], k=2)
    for i in range(5):
        F(p((i - 2) * 3, -30, 12), p((i - 2) * 10, -72, 16), 5, 5.5, k=1.5, plat=AV, s=1.5)
    for c in (-1, 1):
        F(p(8 * c, -26, -4), p(9 * c, -50, -4), 7, 4.5, k=4)
        aile(C, p(12 * c, 18, 4), V(c, .18, 0), HAUT, V(0, 1, 0), 84, 9, 5, (.35, 1.75))
    C.maillage('aigle', 1750, 'or', dorure, m, .5)
    # Sceptre
    a, b = SCEPTRE; a = a + unit(a - b) * 34; L = np.linalg.norm(a - b); w = unit(a - b); e, f, w = repere(w, AV)
    q = tour('sceptre', [(17, 0), (17, 8), (11, 14), (11, L - 92), (15, L - 88), (15, L - 78), (12, L - 72), (12.5, L - 40), (18, L - 34), (18, L - 22), (13, L - 16), (20, L - 4), (20, L)], 14, mat='or', teinte=OR)
    q.matrix_world = Matrix.Translation(Vector(b * U)) @ Matrix((np.cross(f, w), f, w)).transposed().to_4x4() @ Matrix.Diagonal((U, U, U, 1)); mailler(q, 160)


# --- Trône et estrade --------------------------------------------------------------------------
T_OR, T_IV = tuple(OR), (.72, .66, .53)


def bloc(x0, x1, d0, d1, z0, z1, mat='or', teinte=T_OR, arr=.03, cote=0):
    """Pavé : largeur, profondeurs devant l'œil, hauteurs ; tout en mètres."""
    o = boite('bloc', x1 - x0, d1 - d0, z1 - z0, arr, 1, mat=mat, teinte=teinte) if arr else boite('bloc', x1 - x0, d1 - d0, z1 - z0, mat=mat, teinte=teinte)
    if cote:
        mailler(o, cote)
    return poser(o, (x0 + x1) / 2, (d0 + d1) / 2 - 50, z0)


def cadre(o, l, ht, cote, h):
    """Deux cadres d'or emboîtés en relief, sur la face (cote 0) ou un flanc (±1)."""
    bm = bmesh.new(); an = []
    for e, z in ((0, 0), (.02, .09), (.15, .09), (.19, .02), (.34, .02), (.38, .12), (.44, .12)):
        q, v = l - e * h, ht - e * h; L_ = []
        for x, y in ((-q, -v), (q, -v), (q, v), (-q, v)):
            L_.append(bm.verts.new((x, -z * h, y) if not cote else (cote * z * h, x * cote, y)))
        an.append(L_)
    for p, q in zip(an, an[1:]):
        for j in range(4):
            bm.faces.new((p[j], p[(j + 1) % 4], q[(j + 1) % 4], q[j]))
    bm.faces.new(an[-1]); ob = objet('cadre', bm, 'or', T_OR); ob.matrix_world = Matrix.Translation(o); return ob


def montant(xc, d, l, z0, z1, n, cotes=(1,)):
    """Montant du trône : dés d'or, tablettes en saillie et panneaux à cadres emboîtés."""
    tot = n * 2.9 + (n + 1) * .0; u = (z1 - z0) / tot; z = z0; h = l / 2
    for i in range(n):
        for k, (hh, genre) in enumerate(((.22, 't'), (.88, 'de'), (.18, 't'), (1.62, 'cadre'))):
            a, b = z, z + hh * u; z = b
            if genre == 't':
                bloc(xc - h * 1.22, xc + h * 1.22, d - h * 1.22, d + h * 1.22, a, b)
            elif genre == 'de':
                bloc(xc - h * .92, xc + h * .92, d - h * .92, d + h * .92, a, b, 'ivoire', T_IV)
                bloc(xc - h * .62, xc + h * .62, d - h * 1.02, d, a + .12 * u, b - .12 * u, arr=0)
                for c in cotes:
                    bloc(min(xc, xc + c * h * 1.02), max(xc, xc + c * h * 1.02), d - h * .62, d + h * .62, a + .12 * u, b - .12 * u, arr=0)
            else:
                bloc(xc - h * .84, xc + h * .84, d - h * .84, d + h * .84, a, b, 'ivoire', T_IV, 0)
                cadre((xc, d - 50 - h * .84, (a + b) / 2), h * .78, (b - a) / 2 - .05 * u, 0, h)
                for c in cotes:
                    cadre((xc + c * h * .84, d - 50, (a + b) / 2), h * .78, (b - a) / 2 - .05 * u, c, h)
    bloc(xc - h * 1.3, xc + h * 1.3, d - h * 1.3, d + h * 1.3, z, z + .22 * u)
    return z + .22 * u


def trone():
    ze = ESTRADE; X = lambda px, d: (px - 1920) / F_ * d * 1.0
    xc = X(1868, 57.); zt = lambda py, d: lieu(1868, py, d).z
    for c in (-1, 1):
        montant(xc + c * 3.78, 56.65, 1.12, ze, zt(1092, 56), 2, (c,))
        z = montant(xc + c * 3.42, 60.7, .98, ze, zt(672, 60.2), 3, (c,))
        bloc(xc + c * 3.6 - .34, xc + c * 3.6 + .34, 57, 60.6, zt(1128, 58), zt(1100, 58))
        bloc(xc + c * 3.6 - .16, xc + c * 3.6 + .16, 57, 60.6, ze + 1.2, ze + 1.7, 'or', tuple(OR * .7))
        # Palmette ailée au sommet
        o = np.array([xc + c * 3.42, 10.7, z]) / U; C = Champ(o - V(50, 30, 6), o + V(50, 30, 112), 1.8)
        C.ell(o + V(0, 0, 8), (15, 13, 9), k=0); C.ell(o + V(0, 0, 34), (13, 11, 12), k=6)
        for i in range(7):
            t = (i - 3) * .47; d = V(math.sin(t), 0, math.cos(t)); l = 66 - 5.5 * abs(i - 3)
            C.fuseau(o + V(0, -2, 32) + d * 8, o + V(0, -4, 32) + d * l, 4, 4.5, r=9.5, pic=.72, k=1.4, plat=AV, s=1.35)
        for s in (-1, 1):
            C.ell(o + V(17 * s, 0, 17), (12, 10, 12), k=3)
        C.maillage('palmette', 400, 'or', dorure, m, .5)
    # Assise, dossier, soleil rayonnant
    bloc(xc - 3.3, xc + 3.3, 55.6, 60.6, zt(1290, 57), zt(1215, 57), cote=1.2); bloc(xc - 3.5, xc + 3.5, 55.4, 55.9, zt(1310, 57), zt(1284, 57))
    bloc(xc - 2.95, xc + 2.95, 60.6, 61., ze, zt(730, 60.6), 'ivoire', T_IV, .04, 1.1)
    zc, k = zt(738, 60.6), 60.6 / F_
    bloc(xc - 2.95, xc + 2.95, 60.4, 61.05, zc - .28, zc + .05)
    def anneau(r0, r1, d0, d1, mat='or', teinte=T_OR, N=30):
        bm = bmesh.new(); an = []
        for i in range(N + 1):
            a = math.pi * i / N; an.append([bm.verts.new((xc + r * math.cos(a), d - 50, zc + r * math.sin(a))) for r, d in ((r0, d1), (r0, d0), (r1, d0), (r1, d1))])
        for p, q in zip(an, an[1:]):
            for j in range(4):
                bm.faces.new((p[j], p[(j + 1) % 4], q[(j + 1) % 4], q[j]))
        bm.faces.new(an[0]); bm.faces.new(an[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return objet('anneau', bm, mat, teinte)
    anneau(178 * k, 188 * k, 60.3, 61.); anneau(118 * k, 127 * k, 60.3, 61.); anneau(127 * k, 178 * k, 60.85, 60.95, 'or', tuple(OR * .35))
    for i in range(33):
        a = math.pi * (i + .5) / 33; bm = bmesh.new(); p = [bm.verts.new(q) for q in ((-.085, .24, 0), (0, .10, 0), (.085, .24, 0), (-.13, .24, 51 * k), (0, .04, 51 * k), (.13, .24, 51 * k))]
        bm.faces.new((p[0], p[1], p[4], p[3])); bm.faces.new((p[1], p[2], p[5], p[4])); o = objet('rai', bm, 'or', T_OR)
        o.matrix_world = Matrix.Translation((xc, 10.62, zc)) @ Matrix.Rotation(math.pi / 2 - a, 4, 'Y') @ Matrix.Translation((0, 0, 127 * k))
    disque = extrusion('fond', [(118 * k * math.cos(a), 118 * k * math.sin(a)) for a in np.linspace(0, math.pi, 24)], .12, mat='ivoire', teinte=T_IV); poser(disque, xc, 10.75, zc)
    # Repose-pieds cannelé
    for i in range(5):
        bloc(xc - 1.15 - .12 * (4 - i), xc + .75 + .12 * (4 - i), 53.6 - .10 * (4 - i), 55.6, ze + .17 * i, ze + .17 * i + .13, arr=.02)
    # Estrade : tablette, frise de balustres, emmarchement
    l = lambda px, d: (px - 1868) / F_ * d
    a = l(2300, 51.7); hb = zt(1735, 51.7); hc = zt(1815, 51.2)
    bloc(xc - a, xc + a, 51.7, 63.2, hb, ze, arr=.05, cote=2.4)
    bloc(xc - a + .55, xc + a - .55, 52.4, 62.6, hc, hb, 'ivoire', T_IV, 0, 2.2)
    for i in range(18):
        x = xc - a + .75 + i * (2 * a - 1.5) / 17
        if i in (4, 12):
            continue
        o = tour('balustre', [(.13, 0), (.2, .06), (.2, .2 * (hb - hc)), (.1, .74 * (hb - hc)), (.17, .8 * (hb - hc)), (.07, .86 * (hb - hc)), (.07, hb - hc)], 6, mat='or', teinte=T_OR); poser(o, x, 2.05, hc)
    for c in (-1, 1):
        for i in range(5):
            o = tour('balustre', [(.13, 0), (.2, .06), (.2, .2 * (hb - hc)), (.1, .74 * (hb - hc)), (.17, .8 * (hb - hc)), (.07, hb - hc)], 6, mat='or', teinte=T_OR); poser(o, xc + c * (a - .25), 2.9 + i * 1.3, hc)
    a = l(2400, 50.9)
    for i, (z0, z1, g) in enumerate(((hc - .5, hc, 0), (hc - 1.05, hc - .5, .55), (hc - 1.6, hc - 1.05, 1.1), (hc - 2.6, hc - 1.6, 1.65))):
        o = bloc(xc - a - g, xc + a + g, 50.9 - g, 64 + g * .5, z0, z1, 'or' if i == 0 else 'marbre', T_OR if i == 0 else (.62, .58, .50), .05, 1.9)
        if i:
            bpy.context.view_layer.update(); eroder(o, .05, 1.2, .16, i)


# --- La nef ------------------------------------------------------------------------------------
XC = -.5; MARBRE, ROUGE, SOCLE = V(.62, .60, .54), V(.40, .13, .07), V(.56, .53, .46)
RANGS = [26.4 + 8.7 * i for i in range(6)]
ZP, ZF, ZH = 2.3, 5.5, 19.5


def cannelure(nom, r0, r1, z0, z1, n=20, anneaux=2, creux=.08, galbe=.02, coupe=None, g=0):
    """Fût dorique : cannelures à arête vive. coupe : hauteur de la cassure."""
    bm = bmesh.new(); an = []; N = n * 2
    for i in range(anneaux + 1):
        t = i / anneaux; r = mixf(r0, r1, t) * (1 + galbe * math.sin(math.pi * t)); L_ = []
        for j in range(N):
            a = math.tau * j / N; q = r * (1 - creux * (j % 2)); z = mixf(z0, z1, t)
            if coupe and i == anneaux:
                z += coupe * (math.sin(a * 2 + g) * .6 + math.sin(a * 5 + g * 2) * .3)
            L_.append(bm.verts.new((q * math.cos(a), q * math.sin(a), z)))
        an.append(L_)
    for p, q in zip(an, an[1:]):
        for j in range(N):
            bm.faces.new((p[j], p[(j + 1) % N], q[(j + 1) % N], q[j]))
    if coupe:
        bm.faces.new(an[-1])
    return objet(nom, bm, 'marbre', MARBRE)


def colonne(x, d, g, casse=None):
    """Base moulurée, tambour rouge, fût cannelé, chapiteau dorique."""
    y = d - 50; z = ZP; ns = 20 if d < 50 else 12
    b = boite('plinthe', 2.5, 2.5, .34, .05, 1, mat='marbre', teinte=SOCLE); mailler(b, 1.3); poser(b, x, y, z); bpy.context.view_layer.update(); eroder(b, .03, .8, .12, g)
    b = tour('base', [(1.18, .3), (1.27, .46), (1.07, .7), (1.12, .9), (.98, 1.1)] if d > 50 else [(1.18, .3), (1.27, .42), (1.24, .58), (1.08, .66), (1.05, .78), (1.13, .9), (1.02, 1.04), (.98, 1.1)], ns, mat='marbre', teinte=MARBRE); poser(b, x, y, z)
    b = tour('tambour', [(.98, 1.08), (.96, 3.08)], ns, mat='marbre', teinte=ROUGE); poser(b, x, y, z)
    b = tour('astragale', [(.96, 3.06), (1.04, 3.18), (.92, 3.3)], ns, mat='marbre', teinte=MARBRE); poser(b, x, y, z)
    if casse:
        o = cannelure('fut', .90, mixf(.90, .76, (casse - ZF) / 12.6), ZF, casse, anneaux=3, coupe=.8, g=g); poser(o, x, y, 0, rz=g); return
    o = cannelure('fut', .90, .76, ZF, 18.2, 20 if d < 50 else 16); poser(o, x, y, 0, rz=g); bpy.context.view_layer.update(); eroder(o, .03, 1.6, .04, g)
    loin = d > 50
    b = tour('chapiteau', [(.76, 18.2), (.82, 18.34), (.96, 18.62), (1.15, 18.88), (1.14, 19.04)] if loin else [(.76, 18.2), (.80, 18.24), (.78, 18.3), (.82, 18.34), (.80, 18.4), (.96, 18.62), (1.13, 18.84), (1.18, 18.98), (1.14, 19.04)], ns, mat='marbre', teinte=MARBRE); poser(b, x, y, 0)
    b = boite('abaque', 2.44, 2.44, .48, .04, 1, mat='marbre', teinte=MARBRE); mailler(b, 1.3); poser(b, x, y, 19.02); bpy.context.view_layer.update(); eroder(b, .03, .7, .16, g + 1)


def poutre(x0, x1, d0, d1, z0, z1, g, teinte=SOCLE, mat='pierre', cote=1.5, force=.06):
    o = bloc(min(x0, x1), max(x0, x1), d0, d1, z0, z1, mat, tuple(teinte), .06, cote * 1.45); bpy.context.view_layer.update(); eroder(o, force, 1.3, .2, g)
    return joints(o, 1.9, .8) if mat == 'appareil' else o


def nef():
    for c in (-1, 1):
        x = XC + c * 11.05
        for i, d in enumerate(RANGS):
            colonne(x, d, i + (c > 0) * 7, casse={(1, 0): 11.6}.get((c, i)))
        # Podium et sa plinthe
        poutre(x - 1.65, x + 1.65, 23.6, 72.4, -1.4, ZP - .3, 3 + c, (.52, .49, .42), 'appareil', 2.); poutre(x - 1.85, x + 1.85, 23.4, 72.6, ZP - .34, ZP, 5 + c, MARBRE, 'marbre', 2.2)
        # Entablement : architrave, frise, corniche ; bout arraché vers l'avant
        deb = 24.6 if c < 0 else 34.2
        poutre(x - .95, x + .95, deb, 72.6, ZH, ZH + .95, 7 + c, MARBRE, 'marbre', 1.9); poutre(x - 1.12, x + 1.12, deb + .6, 72.6, ZH + .95, ZH + 1.15, 8, MARBRE, 'marbre', 2.6)
        poutre(x - .9, x + .9, deb + .9, 72.6, ZH + 1.15, ZH + 1.95, 9 + c, SOCLE, 'marbre', 2.2); poutre(x - 1.3, x + 1.3, deb + 2.2, 72.6, ZH + 1.95, ZH + 2.3, 10 + c, MARBRE, 'marbre', 1.9)
        n = int((72 - deb - 1.5) / 2.9)
        for i in range(n):                                              # triglyphes, côté nef
            d = deb + 1.6 + i * 2.9
            bm = bmesh.new(); an = [[bm.verts.new((-c * p, q, z)) for z in (ZH + 1.17, ZH + 1.93)] for q, p in ((-.3, 0), (-.27, .1), (-.14, .1), (-.10, .01), (-.06, .1), (.06, .1), (.10, .01), (.14, .1), (.27, .1), (.3, 0))]
            for p, q in zip(an, an[1:]):
                bm.faces.new((p[0], p[1], q[1], q[0]) if c > 0 else (p[0], q[0], q[1], p[1]))
            poser(objet('triglyphe', bm, 'marbre', MARBRE), x - c * .9, d - 50, 0)
        # Second ordre et sa poutre
        z2 = ZH + 2.3
        for i, d in enumerate(RANGS):
            if i < (2 if c < 0 else 3):
                continue
            h = 7.2 if not (c > 0 and i == 3) else 4.1
            o = cannelure('fut2', .56, .47, z2, z2 + h, 10, 2, .09, 0, .5 if h < 7 else None, i); poser(o, x, d - 50, 0)
            if h > 7:
                b = tour('chap2', [(.47, 0), (.72, .34), (.74, .42)], 14, mat='marbre', teinte=MARBRE); poser(b, x, d - 50, z2 + h - .02); bloc(x - .8, x + .8, d - .8, d + .8, z2 + h + .38, z2 + h + .66, 'marbre', tuple(MARBRE))
        d0 = RANGS[2] - 1 if c < 0 else RANGS[4] - 1.2
        poutre(x - .75, x + .75, d0, 72.6, z2 + 7.84, z2 + 9.1, 12 + c, MARBRE, 'marbre', 1.8)
    zt = ZH + 2.3 + 7.84
    # Ce qui reste du toit, au-dessus et derrière le dieu : deux poutres, des solives, des dalles
    poutre(XC - 10.4, XC + 10.4, 66.2, 67.6, zt - .1, zt + 1.2, 21, MARBRE, 'marbre', 1.8)
    for i in range(9):
        x = XC - 9.6 + i * 2.4
        if i in (3, 6):
            continue
        poutre(x - .22, x + .22, 67.2, 76.4 - (i == 2) * 3, zt + .5, zt + 1.05, 30 + i, (.40, .36, .28), 'pierre', 3.)
    for i, (a, b, d0, d1) in enumerate(((-10.6, -4.8, 67.6, 76.8), (-4.4, 1.4, 70.6, 76.8), (2., 10.6, 68.4, 76.8))):
        poutre(XC + a, XC + b, d0, d1, zt + 1.05, zt + 1.4, 50 + i, SOCLE, 'pierre', 1.7, .1)
    # Mur du fond et niche cintrée
    D = 77.; k = D / F_; xn = (1915 - 1920) * k; r0, r1 = 302 * k, 417 * k; zs = lieu(1915, 737, D).z; H = zt + 1.1
    N = 22; arc = [(r0 * math.cos(math.pi * i / N), zs + r0 * math.sin(math.pi * i / N)) for i in range(N + 1)]
    for s in (-1, 1):                                                   # mur percé, en deux moitiés
        q = [(s * abs(x), z) for x, z in arc[:N // 2 + 1]]
        o = extrusion('mur', [(s * r0, -3)] + q + [(0, H), (s * 9., H), (s * 9.05, H - 1.6), (s * 12.4, H - 1.7), (s * 12.5, H - 6.5 - s), (s * 15.6, H - 6.7 - s), (s * 15.7, -3)], 1.6, mat='appareil', teinte=(.50, .47, .41))
        poser(o, xn, D - 50, 0); bpy.context.view_layer.update(); mailler(o, 2.4); eroder(o, .06, 1.7, .12, 3 + s); joints(o, 2.2, .95)
    poutre(xn - r0 - .4, xn + r0 + .4, D + 1.5, D + 2.4, -1.4, zs + r0 + .4, 61, (.36, .34, .31), 'appareil', 2.6)
    for a, b, av in ((r0 - .02, r0 + .42, .42), (r0 + .42, r1 - .5, .26), (r1 - .5, r1, .5)):    # archivolte et piédroits
        pts = [(b, 0.3)] + [(b * math.cos(t), zs + b * math.sin(t)) for t in np.linspace(0, math.pi, 21)] + [(-b, .3), (-a, .3)] + [(a * math.cos(t), zs + a * math.sin(t)) for t in np.linspace(math.pi, 0, 21)] + [(a, .3)]
        bm = bmesh.new(); m2 = len(pts) // 2; an = [[bm.verts.new((*(q[0],), y, q[1])) for q, y in ((pts[i], av_) for av_ in (0, -av))] + [bm.verts.new((pts[-1 - i][0], y, pts[-1 - i][1])) for y in (-av, 0)] for i in range(m2)]
        for p, q in zip(an, an[1:]):
            for j in range(4):
                bm.faces.new((p[j], p[(j + 1) % 4], q[(j + 1) % 4], q[j]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = objet('archivolte', bm, 'marbre', MARBRE); mailler(o, 3.); poser(o, xn, D - 50, 0)
    # Dos du temple : pilastres rompus, bandeau, blocs tombés au pied
    for i, (x, h) in enumerate(((-14.6, 16.5), (-9.2, 24.8), (-3.1, 27.6), (3.1, 21.3), (9.2, 25.9), (14.6, 12.2))):
        av = 2.25 if abs(x) < 9 else 1.
        poutre(xn + x - .75, xn + x + .75, D + av, D + 3., -3, h, 110 + i, (.52, .49, .43), 'marbre', 2.6, .09)
        if i in (1, 2, 4):
            poutre(xn + x - 1.05, xn + x + 1.05, D + av, D + 3.3, h - .1, h + .75, 120 + i, MARBRE, 'marbre', 1.6)
    poutre(xn - 15.7, xn + 15.7, D + 2.3, D + 3.4, -3, 1.3, 118, SOCLE, 'marbre', 2.4, .08)
    for i, (x, d, l, p, h) in enumerate(((3.6, 83.4, 2.6, 1.6, 1.3), (6.6, 85.2, 1.9, 1.5, 1.), (1.2, 86, 1.5, 1.2, .9), (13.2, 83.2, 2.4, 1.6, 1.2), (-12.6, 83.6, 1.8, 1.4, 1.1))):
        o = boite('chute', l, p, h, .07, 1, mat='marbre', teinte=MARBRE); mailler(o, 1.); poser(o, xn + x, d - 50, -.45, rz=i * 1.1 + .3, rx=.2 - .1 * i, ry=.22 * (-1) ** i); bpy.context.view_layer.update(); eroder(o, .09, 1., .26, 40 + i)
    # Murs des bas-côtés, ruinés par gradins
    for c, pans in ((-1, ((49, 56, 4.4), (56, 63, 8.6), (63, 71, 13.4), (71, 77.4, 18.5))), (1, ((44, 51, 3.2), (51, 60, 6.6), (60, 69, 11), (69, 77.4, 16)))):
        for i, (a, b, h) in enumerate(pans):
            o = poutre(XC + c * 15.6, XC + c * 16.9, a, b + .1, -1.4, h, 70 + i + c * 9, (.48, .45, .39), 'appareil', 2.1)
    # Dalles du sol, tambours et blocs tombés
    rng = random.Random(9)
    for i in range(4):
        for j in range(3):
            if rng.random() < .25:
                continue
            x = XC - 6.2 + i * 4.1; d = 33 + j * 4.6
            o = poutre(x, x + 3.9, d, d + 4.3, -.35, .12 + rng.uniform(-.05, .08), 90 + i + j * 4, (.58, .56, .50), 'marbre', 2.4, .04); o.rotation_mode = 'XYZ'; o.matrix_world = o.matrix_world @ Matrix.Rotation(rng.uniform(-.03, .03), 4, 'X') @ Matrix.Rotation(rng.uniform(-.03, .03), 4, 'Y')
    for i, (x, d, l, rx, rz, sz) in enumerate(((6.6, 25.5, 2.2, 1.5, .5, .55), (8.6, 21.6, 1.6, 1.35, 2.2, .5), (13.6, 24.4, 2.6, 1.6, 1.1, .6), (-5.4, 27.6, 1.5, 1.45, 2.7, .45))):
        o = cannelure('tronc', .86, .82, 0, l, 18, 1, .10, 0, .35, i); bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bm.faces.new(bm.verts[:36][::-1]); bm.to_mesh(o.data); bm.free()
        poser(o, XC + x, d - 50, sz, rz=rz, rx=rx)
    for i, (x, d, l, p, h) in enumerate(((9.8, 29.2, 2.6, 1.5, .9), (5.2, 30.6, 1.4, 1.1, .7), (-7.6, 31.8, 1.7, 1., .8), (12.9, 39, 2.2, 1.4, .9))):
        o = boite('chute', l, p, h, .07, 1, mat='marbre', teinte=MARBRE); mailler(o, .9); poser(o, XC + x, d - 50, -.1, rz=i * 1.3, rx=.16, ry=.2 - .1 * i); bpy.context.view_layer.update(); eroder(o, .07, .9, .24, i)
    # Deux braseros d'or
    for px, d in ((1243, 49.2), (2492, 49.2)):
        p = lieu(px, 1800, d); o = tour('brasero', [(.62, 0), (.6, .1), (.2, .25), (.13, .5), (.2, .62), (.12, .75), (.13, 1.35), (.3, 1.5), (.62, 1.72), (.78, 2.05), (.92, 2.16), (.86, 2.2), (.6, 1.95), (0, 1.86)], 14, mat='or', teinte=T_OR); poser(o, p.x, p.y, 0)


def dieu():
    _, T, A = corps(); manteau(T, A); tete(); victoire(); aigle()


vider()
if __name__ == '__main__':
    dieu(); print('guerrier', sum(len(o.data.polygons) for o in bpy.data.objects)); trone(); nef()
    finir('zeus', angle=62, budget=90000, precision=12)
