"""Taj Mahal, d'après l'affiche 06. L'axe du bassin est celui du regard ; le centre du mausolée est à 72 m de l'œil."""
from facades import *

OEIL = Vector((0, -64, 2.2)); F = 1920 / math.tan(math.radians(25)); K = 3840 / 2576
CLAIR, IVOIRE, OCRE, INCRUSTE, OMBRE = (.74, .70, .62), (.82, .78, .69), (.60, .50, .38), (.17, .13, .11), (.30, .27, .24)
GRES, DALLE, CYPRES = (.46, .27, .20), (.58, .49, .42), (.17, .23, .13)
CY, Z0, DEMI, COUPE = 8., 3.7, 8.3, 2.1
vider()
X = lambda px, d: (px * K - 1922) / F * d       # relevé sur l'affiche affichée en 2576 px
Z = lambda py, d: OEIL.z + (799 - py) * K / F * d


def ruban(p, pts, l, d):
    """Trait incrusté : bandeau plat d'épaisseur variable qui suit une courbe (u, z)."""
    n = len(pts); g = []
    for i, (u, z) in enumerate(pts):
        a, b = pts[max(0, i - 1)], pts[min(n - 1, i + 1)]
        t = Vector((b[0] - a[0], b[1] - a[1])).normalized(); w = l * (.35 + .65 * math.sin(math.pi * min(1, .15 + i / n)))
        g.append(((u - t.y * w, d, z + t.x * w), (u + t.y * w, d, z - t.x * w)))
    for a, b in zip(g, g[1:]):
        p.f.append((a[0], a[1], b[1], b[0]))


def feuille(p, u, z, r, ang, d):
    c, s = math.cos(ang), math.sin(ang)
    P = [(0, 0), (.45, -.32), (1, 0), (.45, .32)]
    p.f.append(tuple((u + r * (x * c - y * s), d, z + r * (x * s + y * c)) for x, y in P))


def rinceaux(p, d, s):
    """Écoinçon de l'iwan : volutes serrées sur une tige continue, feuilles et fleurs dans les creux ; s : côté."""
    def trait(L, l):
        ruban(p, [(s * u, z) for u, z in L][::s], l, d)
    trait(lisser([(1.9, 3.95), (1.80, 4.55), (1.62, 5.2), (1.33, 5.62), (.95, 5.88), (.5, 6.02), (.08, 6.12)], 3), .035)
    for u, z, r, a0, tours in ((1.58, 5.86, .33, 4.2, 1.5), (1.02, 6.08, .20, 4.4, 1.4), (1.76, 5.12, .19, 3.3, -1.4), (.58, 6.18, .11, 4.6, 1.2), (1.84, 4.5, .11, 3.2, -1.2)):
        n = 15; L = []
        for i in range(n + 1):
            t = i / n; a = a0 + tours * math.tau * t; q = r * (1 - .85 * t); L.append((u + q * math.cos(a), z + q * math.sin(a)))
        trait(L, .036)
        for i in (1, 4, 7):
            (x, y), (x2, y2) = L[i], L[i + 1]; g = math.atan2(y2 - y, x2 - x) + (-.9 if tours > 0 else .9); feuille(p, s * x, y, .5 * r, g if s > 0 else math.pi - g, d)
        for k in range(4):
            feuille(p, s * u, z, .3 * r, k * math.pi / 2 + .4, d)
    for u, z in ((1.30, 5.86), (1.86, 5.55), (1.88, 6.2), (1.26, 6.24), (.8, 6.24), (1.47, 5.44), (.32, 6.24)):
        for k in range(3):
            feuille(p, s * u, z - .02, .11, math.pi / 2 + (k - 1) * .9, d)


# ---------------------------------------------------------------- façades
ARC = arc_persan(.86, 1.12, .96, 6, 2)
LARG = COUPE * math.sqrt(2)
trav, trav_iv, trav_in, trav_oc, trav_om = Pan(), Pan(), Pan(), Pan(), Pan()
for z0, z1, zc in ((0, 3.0, .32), (3.0, 5.75, 3.27)):
    l = LARG / 2
    trav.mur(-l, l, z0, z0 + .16, 0); trav.mur(-l, l, z1 - .12, z1, 0)
    for s in (-1, 1):
        trav.mur(min(s * l, s * 1.2), max(s * l, s * 1.2), z0 + .16, z1 - .12, 0, .7)
    trav_iv.cadre(-1.27, 1.27, z0 + .13, z1 - .1, .09, .07, 0)
    trav_iv.cadre(-1.05, 1.05, zc - .06, z1 - .24, .055, .035, .06)
    trav_oc.autour(ARC, -1.2, 1.2, z0 + .16, z1 - .12, 0, zc, .06)
    trav_iv.archivolte(ARC, .075, .05, 0, zc, .06)
    trav.niche(ARC, 1.25, 0, zc, .06, 2, lambda t: 1 - .42 * t ** 2.2, lambda t: 1 - .13 * t ** 2)
    for s in (-1, 1):  # incrustation des écoinçons
        L = [(s * (.93 - .75 * t), zc + 1.42 + .52 * t + .16 * math.sin(t * 7)) for t in [i / 7 for i in range(8)]]
        ruban(trav_in, L if s > 0 else L[::-1], .022, .052)
        for i in (1, 3, 5):
            feuille(trav_in, *L[i], .12, (1.9 if i % 2 else -.6) if s > 0 else (1.2 if i % 2 else 3.7), .052)
    # Porte et claustra au fond de la niche.
    f = 1.31
    trav_iv.cadre(-.27, .27, zc + .02, zc + .98, .05, .06, f - .005)
    trav_om.mur(-.22, .22, zc + .05, zc + .93, f - .012)
    for i in range(1, 4):
        trav_iv.mur(-.22 + .11 * i - .014, -.22 + .11 * i + .014, zc + .05, zc + .93, f - .03, 9)
    for i in range(1, 7):
        trav_iv.mur(-.22, .22, zc + .05 + .125 * i - .014, zc + .05 + .125 * i + .014, f - .03, 9)
# Corniche et acrotère de la travée.
trav_iv.pave(-LARG / 2, LARG / 2, -.12, 0, 5.72, 5.84); trav.pave(-LARG / 2, LARG / 2, -.05, .2, 5.84, 6.3, .6, True)
trav_iv.pave(-LARG / 2, LARG / 2, -.1, .24, 6.3, 6.37, 1.2, True); trav_iv.pave(-LARG / 2, LARG / 2, -.09, 0, 2.95, 3.06)
trav_iv.pave(-LARG / 2, LARG / 2, -.16, 0, 0, .14)
for i in range(9):  # frise de l'acrotère
    u = -LARG / 2 + LARG * (i + .5) / 9; ruban(trav_in, [(u - .12, 5.93), (u - .1, 6.08), (u, 6.21), (u + .1, 6.08), (u + .12, 5.93)][::-1], .016, -.056)

COTES = [pose(0, CY, Z0, k * math.pi / 2) for k in range(4)]
P_TRAV = [M @ pose(s * 4.775, -DEMI, 0) for M in COTES for s in (-1, 1)] + [M @ pose(DEMI - COUPE / 2, -(DEMI - COUPE / 2), 0, math.pi / 4) for M in COTES]
corps = [trav.ranger('trav', P_TRAV, teinte=CLAIR), trav_iv.ranger('trav_iv', P_TRAV, teinte=IVOIRE), trav_oc.ranger('trav_oc', P_TRAV, teinte=(.69, .62, .52)),
         trav_in.ranger('trav_in', P_TRAV[:4] + P_TRAV[6:9] + P_TRAV[11:], teinte=INCRUSTE), trav_om.ranger('trav_om', P_TRAV, teinte=OMBRE)]

# Le grand iwan : 6,7 m de large, saillant, plus haut que le corps.
pi, pi_iv, pi_oc, pi_in, pi_om = Pan(), Pan(), Pan(), Pan(), Pan()
G = arc_persan(1.86, 3.35, 2.25, 11, 4); H, l = 7.95, 3.36
pi.mur(-l, -2.75, 0, H, 0, 1.); pi.mur(2.75, l, 0, H, 0, 1.); pi.mur(-2.75, 2.75, 7.05, H, 0, .6)
for s in (-1, 1):  # joues, jusqu'au corps puis au-dessus de lui
    q = Pan(); q.quad((0, 1.9, 0), (0, 0, 0), (0, 0, H), (0, 1.9, H), 2, 8)
    pi.f += [tuple(Vector((s * l, p[1], p[2])) for p in (f if s < 0 else f[::-1])) for f in q.f]
pi.quad((l, 1.9, 5), (-l, 1.9, 5), (-l, 1.9, H), (l, 1.9, H), 6, 3); pi.mur(-l, l, H - .02, H, 0, 9)
pi.quad((-l, 0, H), (l, 0, H), (l, 1.9, H), (-l, 1.9, H), 4, 1)
pi_oc.cadre(-2.72, 2.72, 0, 7.02, .52, -.05, .05, False, .6)   # bandeau de calligraphie
pi_iv.cadre(-2.8, 2.8, 0, 7.1, .09, .09, 0, False); pi_iv.cadre(-2.24, 2.24, 0, 6.53, .09, .1, .05, False)
pi_iv.cadre(-2.02, 2.02, 0, 6.36, .06, .05, .05, False)
pi.mur(-2.2, -2.0, 0, 6.5, .05, .8); pi.mur(2.0, 2.2, 0, 6.5, .05, .8); pi.mur(-2.0, 2.0, 6.34, 6.5, .05, .8)
pi.autour(G, -2.0, 2.0, 0, 6.34, 0, 0, .05, 2)
pi_iv.archivolte(G, .1, .08, 0, 0, .05)
for s in (-1, 1):
    rinceaux(pi_in, .04, s)
random.seed(3)
for s in (-1, 1):  # lettres du bandeau : hampes et courbes serrées
    z = .35
    while z < 6.35:
        k = random.random(); u = s * 2.46; h = random.uniform(.2, .3)
        if k < .4:
            ruban(pi_in, [(u + .16, z), (u - .02, z + h * .1), (u - .15, z + h * .55), (u - .02, z + h), (u + .1, z + h * .8)][::-1], .032, .092)
        elif k < .75:
            ruban(pi_in, [(u - .17, z + .03), (u + .05, z + .05), (u + .17, z + .16)][::-1], .035, .092); h = .19
        else:
            ruban(pi_in, [(u - .15, z), (u - .12, z + h)][::-1], .03, .092); feuille(pi_in, u + .02, z + h * .5, .13, 0, .092)
        z += h + .075
u = -2.1
while u < 2.05:
    if random.random() < .5:
        ruban(pi_in, [(u, 6.62), (u + .05, 6.88)], .03, .092); u += .13
    else:
        ruban(pi_in, [(u, 6.78), (u + .05, 6.63), (u + .18, 6.63), (u + .24, 6.8)], .034, .092); feuille(pi_in, u + .08, 6.84, .09, 0, .092); u += .33
# Voûte de l'iwan : la niche se resserre en trois pans, comme un demi-octogone.
fin = pi.niche(G, 2.9, 0, 0, .05, 6, lambda t: 1 - .48 * max(0, t - .22) / .78, lambda t: 1 - .16 * t ** 1.6, m=3)
f = 2.95
for z0, h in ((0., 2.0), (2.75, 1.55)):
    A = arc_persan(.5, h * .62, h * .3, 6)
    pi_iv.cadre(-.72, .72, z0 + .02, z0 + h + .24, .09, .07, f - .005); pi_iv.archivolte(A, .06, .05, 0, z0 + .05, f - .02)
    pi_om.f.append(tuple((u, f - .02, z + z0 + .05) for u, z in A[::1]))
    pi_om.f[-1] = pi_om.f[-1][::-1]
    for i in range(1, 6):
        x = -.5 + i / 6; pi_iv.mur(x - .016, x + .016, z0 + .05, z0 + .05 + h * .62 + (h * .3) * (1 - abs(x) * 1.75), f - .04, 9)
    for i in range(1, 8):
        pi_iv.mur(-.48, .48, z0 + .05 + h * .08 * i - .016, z0 + .05 + h * .08 * i + .016, f - .04, 9)
pi_iv.pave(-.98, .98, f - .12, f, 2.38, 2.48)
# Couronnement.
pi_iv.pave(-l - .1, l + .1, -.14, .1, 7.1, 7.22); pi_iv.pave(-l - .12, l + .12, -.16, 1.98, H - .02, H + .08)
for i in range(18):
    u = -l + 2 * l * (i + .5) / 18; ruban(pi_in, [(u - .14, 7.38), (u - .12, 7.58), (u, 7.76), (u + .12, 7.58), (u + .14, 7.38)][::-1], .02, -.008)
P_PI = [M @ pose(0, -DEMI - .5, 0) for M in COTES]
corps += [pi.ranger('pi', P_PI, teinte=CLAIR), pi_iv.ranger('pi_iv', P_PI, teinte=IVOIRE), pi_oc.ranger('pi_oc', P_PI, teinte=(.72, .66, .57)), pi_in.ranger('pi_in', P_PI[:2] + P_PI[3:], teinte=INCRUSTE), pi_om.ranger('pi_om', P_PI, teinte=OMBRE)]

# Toit du corps.
bm = bmesh.new(); a, b = DEMI - .1, DEMI - COUPE - .05
bm.faces.new([bm.verts.new((x, CY + y, Z0 + 5.86)) for x, y in ((b, -a), (a, -b), (a, b), (b, a), (-b, a), (-a, b), (-a, -b), (-b, -a))])
toit = objet('toit', bm, 'marbre', CLAIR); mailler(toit, 2.2); corps.append(toit)


# ---------------------------------------------------------------- colonnettes, kiosques, dôme
def fleuron(x, y, z, h, r, seg=8, fin=True):
    """Boules enfilées, puis la pointe."""
    p = [(r * .55, 0), (r * .9, .04), (r * .45, .1), (r * .4, .16), (r * 1., .27), (r * .4, .38), (r * .35, .43), (r * .72, .51), (r * .3, .59), (r * .25, .64), (r * .5, .7), (r * .2, .77), (r * .1, .85), (0, 1)]
    p = p if fin else [p[i] for i in (0, 1, 3, 4, 6, 7, 9, 13)]
    return poser(tour('fleuron', [(a, b * h) for a, b in p], seg, mat='bronze', teinte=(.62, .47, .26)), x, y, z)


def colonnette(x, y, z0, z1, r=.13):
    """Tige engagée aux angles, qui dépasse le toit et finit en bouton."""
    h = z1 - z0
    p = [(r * 1.5, 0), (r * 1.5, .2), (r, .3)] + [(r, h * .5)] + [(r, h - .5), (r * 1.75, h - .36), (r * 1.75, h - .29), (r * .9, h - .22), (r * .35, h), (r * .22, h + .16), (0, h + .4)]
    corps.append(poser(tour('tige', p, 5, mat='marbre', teinte=IVOIRE), x, y, z0))


for k in range(4):
    c, s = math.cos(k * math.pi / 2), math.sin(k * math.pi / 2)
    R = lambda x, y: (x * c - y * s, CY + x * s + y * c)
    for e in (-1, 1):
        colonnette(*R(e * (DEMI - COUPE), -DEMI - .03), Z0, Z(388, 64)); colonnette(*R(e * (l + .02), -DEMI - .5), Z0, Z(334, 63.2), .14)


def kiosque(x, y, z, r, h, seg=18, n=4, dome=1., teinte=CLAIR, incline=None):
    """Chhatri : huit colonnes, arcs, auvent, coupole en bulbe, fleuron. r : rayon des colonnes, h : jusqu'à l'auvent."""
    fin = seg > 14; a = r * math.cos(math.pi / 8); w = r * math.sin(math.pi / 8); o = []
    p = Pan(); q = Pan(); A = arc_persan(w * .74, h * .55, h * .26, n, 1); e = r * .13
    p.autour(A, -w, w, h * .08, h, 0, h * .08, -a); p.niche(A, e, 0, h * .08, -a, 1, fond=False)
    p.autour(A, -w * .87, w * .87, h * .08, h, 0, h * .08, -a + e, dos=True)
    P = [pose(0, 0, 0, k * math.pi / 4) for k in range(8)]
    o += [p.ranger('k', P, teinte=teinte)]
    oct_ = lambda pr, t=IVOIRE: o.append(poser(tour('ko', pr, 8, mat='marbre', teinte=t), rz=math.pi / 8))
    oct_([(r * 1.16, -.12 * h), (r * 1.16, h * .03), (r * 1.06, h * .08), (0, h * .08)])
    oct_([(0, h * .93), (r * .86, h * .93), (r * 1.02, h * .97), (r * 1.42, h * .93), (r * 1.45, h * .97), (r * 1.08, h * 1.09), (r * 1.02, h * 1.12), (r * 1.02, h * 1.2), (0, h * 1.2)])
    D = [(1.0, 0), (1.03, .16), (1.06, .22), (1.0, .26), (1.03, .45), (.99, .68), (.87, .92), (.66, 1.13), (.45, 1.26)]
    o.append(tour('kd', [(u * r * .98, h * 1.2 + v * r * dome) for u, v in (D if fin else D[::2])], seg, mat='appareil', teinte=teinte)); tour_uv(o[-1], 16, r * .28)
    z2 = h * 1.2 + 1.22 * r * dome
    o.append(tour('kl', [(r * .60, z2 - .03 * r), (r * .60, z2 + .02 * r), (r * .40, z2 + .12 * r), (r * .16, z2 + .27 * r), (r * .1, z2 + .36 * r)], seg, mat='marbre', teinte=IVOIRE))
    o.append(fleuron(0, 0, z2 + .3 * r, r * .75, r * .12, 6, fin))
    M = incline or pose(x, y, z)
    for i in o:
        i.matrix_world = M @ i.matrix_world
    return o


KX = 4.95
for k, (x, y) in enumerate(((-KX, -KX), (KX, -KX), (-KX, KX), (KX, KX))):
    if k == 3:
        continue  # celui-là est tombé derrière la plateforme : le dôme le cachait sur l'affiche
    corps += kiosque(x, CY + y, Z0 + 5.98, 1.42, 1.62)
corps.append(poser(tour('ruine', [(1.65, 0), (1.65, .2), (1.5, .26), (0, .26)], 8, mat='marbre', teinte=IVOIRE), KX, CY + KX, Z0 + 5.84, rz=math.pi / 8))
for i in range(8):
    if i in (1, 4, 6):
        q = boite('moignon', .3, .3, .35 + .3 * (i % 3), .03, 1, mat='marbre', teinte=CLAIR); corps.append(poser(q, KX + 1.35 * math.cos(i * math.pi / 4 + .39), CY + KX + 1.35 * math.sin(i * math.pi / 4 + .39), Z0 + 6.05, rz=i))
corps += kiosque(0, 0, 0, 1.42, 1.62, incline=Matrix.Translation((8.6, 27.9, 1.35)) @ Matrix.Rotation(.5, 4, 'Z') @ Matrix.Rotation(1.95, 4, 'X') @ Matrix.Translation((0, 0, -1.6)))

# Tambour et grand dôme. Demi-largeurs et hauteurs lues sur l'affiche.
q = .02607
base = [(3.72, Z0 + 5.8), (3.72, 12.0), (3.86, 12.1), (3.86, 12.45), (3.74, 12.5), (3.74, 12.92), (3.92, 12.98), (3.96, 13.08), (3.92, 13.18), (3.78, 13.24), (3.78, 14.5), (3.95, 14.56), (3.99, 14.66), (3.92, 14.76), (3.84, 14.8)]
corps.append(poser(tour('tambour', base, 44, mat='marbre', teinte=IVOIRE), 0, CY, 0))
prof = [(3.82, 14.8), (3.97, 15.5), (4.04, 16.2), (3.94, 16.95), (3.62, 17.6), (3.05, 18.2), (2.4, 18.7), (1.7, 19.1)]
dome = tour('dome', lisser(prof, 2), 56, mat='appareil', teinte=(.78, .72, .62)); poser(dome, 0, CY, 0); tour_uv(dome, 40, .4); corps.append(dome)
# Fleur de lotus renversée : pétales en relief.
n, bm = 48, bmesh.new(); AN = []
for r, z, o_ in ((1.72, 19.02, .10), (1.82, 19.06, .13), (1.5, 19.2, .10), (1.08, 19.42, .07), (.66, 19.7, .04), (.36, 19.94, .015), (.26, 20.12, 0)):
    AN.append([bm.verts.new(((r + o_ * abs(math.sin(i * math.pi * 16 / n)) * 1.6 - o_) * math.cos(i * math.tau / n), (r + o_ * abs(math.sin(i * math.pi * 16 / n)) * 1.6 - o_) * math.sin(i * math.tau / n), z)) for i in range(n)])
for A, B in zip(AN, AN[1:]):
    for i in range(n):
        bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]))
corps.append(poser(objet('lotus', bm, 'marbre', IVOIRE), 0, CY, 0))
corps.append(fleuron(0, CY, 20.08, 2.3, .27, 12))
bm = bmesh.new(); A = [(.24 * math.cos(t), .24 * math.sin(t)) for t in [math.pi * (1.08 + .84 * i / 10) for i in range(11)]]
B = [(.19 * math.cos(t), .05 + .2 * math.sin(t)) for t in [math.pi * (1.08 + .84 * i / 10) for i in range(11)]]
bm.faces.new([bm.verts.new((x, 0, z)) for x, z in A + B[::-1]]); r = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:]); bmesh.ops.translate(bm, vec=(0, .05, 0), verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
corps.append(poser(objet('croissant', bm, 'bronze', (.62, .47, .26)), 0, CY - .02, 22.2))
# Frises incrustées du tambour.
fr = Pan(); N = 52; w = math.tau * 3.78 / N
ruban(fr, [(-w * .42, 13.4), (-w * .4, 13.8), (-w * .16, 14.05), (0, 14.32), (w * .16, 14.05), (w * .4, 13.8), (w * .42, 13.4)][::-1], .035, -3.8)
feuille(fr, 0, 13.55, .36, math.pi / 2, -3.8); feuille(fr, -w / 2, 13.98, .3, math.pi / 2, -3.8)
for t in (-.25, .25):
    feuille(fr, t * w - .09, 12.7, .18, 0, -3.76)
corps.append(fr.ranger('frise', [pose(0, CY, 0, i * math.tau / N) for i in range(N)], teinte=INCRUSTE))


# ---------------------------------------------------------------- minarets
def minaret(x, y, H, seg):
    """H : hauteur de la pointe au-dessus de la plateforme."""
    k = H / 12.9; o = []
    r = lambda z: (.86 - .28 * (z / (10.2 * k)) ** .8)
    B = [3.25 * k, 6.6 * k, 10.0 * k]
    o.append(poser(tour('mb', [(1.5, -.1), (1.5, .28), (1.36, .34), (1.1, .36), (1.1, .5), (.92, .56), (.88, .6)], 8, mat='marbre', teinte=IVOIRE), rz=math.pi / 8))
    zs = [0]
    for b in B:
        zs.append(b)
    for a, b in zip([.5] + B[:2], B):
        n = 4; f = tour('mf', [(r(a + (b - a) * i / n), a + (b - a) * i / n) for i in range(n + 1)], seg, mat='appareil', teinte=(.76, .70, .60)); o.append(tour_uv(f, 12, .3))
    for i, b in enumerate(B):
        q = r(b); s = .30
        o.append(tour('mg', [(q, b - .46), (q + .06, b - .42), (q + .07, b - .33), (q + s, b - .07), (q + s - .03, b + .03), (q + s, b + .27), (q + s, b + .34), (q + s - .09, b + .34), (q + s - .09, b + .03), (q, b + .03)], seg, mat='marbre', teinte=IVOIRE))
    o += kiosque(0, 0, B[2] + .1, .60, 1.12 * k, 12, 3, 1.05)
    M = pose(x, y, Z0)
    for i in o:
        i.matrix_world = M @ i.matrix_world
    return o


for s in (-1, 1):
    corps += minaret(s * 14.15, -6, 12.95, 16); corps += minaret(s * 12.7, 22, 11.6, 10)

# ---------------------------------------------------------------- plateforme, terrasse
pl, pl_iv, pl_in = Pan(), Pan(), Pan(); PB = (-8.4, 24.4, 16.4)  # avant, arrière, demi-largeur
A = arc_persan(.6, 1.12, .62, 3, 1); n = 24
def mur_plinthe(L, porte, M):
    p, q = Pan(), Pan(); m = 2 * round(L / (1.82 if porte and M[1][3] < 0 else 2.6) / 2); w = L / m
    for i in range(m):
        u = -L / 2 + w * (i + .5)
        if porte and i in (m // 2 - 1, m // 2):
            continue
        p.autour(A, u - w / 2, u + w / 2, .75, 3.22, u, .98); p.niche(A, .12, u, .98, 0, m=1)
        q.pave(u - w / 2 - .05, u - w / 2 + .05, -.05, 0, .75, 3.22, 9)
    if porte:
        E = arc_persan(.75, 1.35, .75, 8, 3); p.autour(E, -w, w, .75, 3.22, 0, .9, 0, 2); p.niche(E, 2.2, 0, .9, 0, 2, lambda t: 1 - .1 * t); q.archivolte(E, .1, .07, 0, .9); q.cadre(-w + .1, w - .1, .82, 3.14, .07, .06, 0, False)
    q.pave(-L / 2 - .1, L / 2 + .1, -.12, 0, .0, .75, 2.5); q.pave(-L / 2 - .1, L / 2 + .1, -.12, 0, 3.22, 3.4, 4)
    # Garde-corps, avec ses manques.
    t = [(-L / 2 - .05, L / 2 + .05)] if porte else [(-L / 2 - .05, L * .13), (L * .24, L / 2 + .05)]
    for a, b in t:
        p.pave(a, b, -.06, .1, 3.4, 3.98, 2, True); q.pave(a, b, -.1, .14, 3.98, 4.06, 4, True)
    return p, q
lon, prof_ = 2 * PB[2], PB[1] - PB[0]; ym = (PB[0] + PB[1]) / 2
for L, M, porte in ((lon, pose(0, PB[0], 0), True), (lon, pose(0, PB[1], 0, math.pi), True), (prof_, pose(PB[2], ym, 0, math.pi / 2), False), (prof_, pose(-PB[2], ym, 0, -math.pi / 2), False)):
    p, q_ = mur_plinthe(L, porte, M); corps += [p.ranger('pl', [M], teinte=CLAIR), q_.ranger('plq', [M], teinte=IVOIRE)]
so = Pan(); so.quad((-PB[2], PB[0], Z0 - .3), (PB[2], PB[0], Z0 - .3), (PB[2], PB[1], Z0 - .3), (-PB[2], PB[1], Z0 - .3), 16, 16)
sol = so.ranger('dallage', teinte=(.64, .59, .51)); assises(sol, 1.1, 1.1); sol.data.materials.clear(); sol.data.materials.append(matiere('appareil')); corps.append(sol)
te = Pan(); a, b0, b1 = 22.5, -11.6, 28.
for M, L in ((pose(0, b0), 2 * a), (pose(0, b1, 0, math.pi), 2 * a), (pose(a, (b0 + b1) / 2, 0, math.pi / 2), b1 - b0), (pose(-a, (b0 + b1) / 2, 0, -math.pi / 2), b1 - b0)):
    q = Pan(); q.mur(-L / 2, L / 2, -1.5, .92, 0, 2.4); q.pave(-L / 2 - .1, L / 2 + .1, -.1, .5, .92, 1.08, 3); te.f += [tuple(M @ Vector(p) for p in f) for f in q.f]
te.quad((-a, b0, 1.06), (a, b0, 1.06), (a, b1, 1.06), (-a, b1, 1.06), 14, 13)
o = te.ranger('terrasse', mat='appareil', teinte=GRES); assises(o, 1.3, .5); corps.append(o)
es = Pan()  # perron axial de la terrasse
for i in range(5):
    es.pave(-2.4, 2.4, b0 - .36 * (5 - i), b0, 1.04 - .21 * (5 - i), 1.04 - .21 * (4 - i) - (.0 if i < 4 else .02), 1.2)
corps.append(es.ranger('perron', teinte=DALLE))

# ---------------------------------------------------------------- bassin axial
ba, eau = Pan(), []
random.seed(11)
Y0, Y1, IN, EX, ZB = -66., -13.6, 2.0, 3.55, .52
for s in (-1, 1):
    y = Y0
    while y < Y1 - .4:
        L = min(random.uniform(1.5, 2.6), Y1 - y); dz = random.uniform(-.05, .04); j = .018
        if not (s > 0 and -31.5 < y < -29.5):  # une dalle manque
            for x0, x1, z0, z1 in ((IN, IN + .34, .0, ZB + .10), (IN + .36, EX, -.2, ZB)):
                b = Pan(); b.pave(x0, x1, y + j, y + L - j, -.9, z1 + dz, 1.3); ba.f += [tuple(Vector((s * p[0], p[1], p[2] + .03 * (p[0] - IN) * dz * 9)) for p in (f if s > 0 else f[::-1])) for f in b.f]
        y += L
for y, sens in ((Y0, 1), (Y1, -1)):
    ba.pave(-EX, EX, min(y, y - sens * .5), max(y, y - sens * .5), -.9, ZB + .1, .9, True)
corps.append(ba.ranger('bassin', mat='pierre', teinte=DALLE))
fd = Pan(); fd.quad((-IN, Y0, .02), (IN, Y0, .02), (IN, Y1, .02), (-IN, Y1, .02), 2, 26); corps.append(fd.ranger('fond', mat='appareil', teinte=(.40, .47, .47))); assises(corps[-1], .9, .9)
for y in (-46, -37, -28, -19):  # jets d'eau, pétrifiés
    corps.append(poser(tour('jet', [(.26, -.5), (.26, .12), (.13, .2), (.11, .34), (.2, .5), (.17, .68), (.08, .78), (.11, .86), (.06, .96), (0, 1.2)], 8, mat='bronze', teinte=(.36, .36, .28)), 0, y, 0))


# ---------------------------------------------------------------- cyprès pétrifiés
def cypres(x, y, h, r, pointe=.3, g=0, seg=16, rg=14):
    """Fuseau pétrifié : flammes dressées qui se fondent l'une dans l'autre, cime effilée, pied serré."""
    bm = bmesh.new(); A = []; tr = min(.7, h * .13); rnd = random.Random(g); c = rnd.choice((3, 4)); vr = rnd.choice((-1, 1)) * rnd.uniform(1.5, 2.6)
    for j in range(rg + 1):
        t = 1 - (1 - j / rg) ** 1.35; T = (1 - t) / pointe; t2 = t ** .9
        pr = min(1, .3 + t / .16 * .7) ** .8 * (1 if T > 1 else max(0, 1 - (1 - T) ** 2) ** .5) * (.95 + .06 * math.sin(t * 6 + g)); L = []
        for i in range(seg):
            a = i * math.tau / seg; q = Vector((math.cos(a) * 1.1, math.sin(a) * 1.1, t * h * .7 + g * 5))
            f = abs(math.sin((c * a + vr * t * 3 + g) / 2)) ** .7   # crêtes arrondies, sillons serrés
            m = .84 + .2 * f + .16 * noise.noise(q * 1.2)
            L.append(bm.verts.new((r * pr * m * math.cos(a) + .1 * r * math.sin(t * 4 + g), r * pr * m * math.sin(a), tr + t2 * (h - tr) + .35 * r * (f - .5) * math.sin(math.pi * t))))
        A.append(L)
    for P, Q in zip(A, A[1:]):
        for i in range(seg):
            bm.faces.new((P[i], P[(i + 1) % seg], Q[(i + 1) % seg], Q[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.004)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    o = poser(objet('cypres', bm, 'roche', tuple(k * (.9 + .3 * rnd.uniform(-.5, .5)) for k in CYPRES)), x, y, -.25)
    t = poser(tour('tronc', [(r * .3, -1), (r * .19, tr + .5)], 5, mat='roche', teinte=(.22, .18, .14)), x, y, 0)
    return [o, t]


# (x, haut, largeur) relevés sur l'affiche, distance à l'œil, pointe.
ARBRES = [(8, 498, 74, 20, .5), (410, 616, 94, 26, .12), (633, 652, 42, 30, .5), (752, 679, 62, 33.5, .14), (847, 693, 53, 38, .16), (911, 712, 43, 41.5, .16), (950, 728, 31, 44.5, .3), (992, 748, 27, 46.5, .3), (1046, 748, 38, 48.5, .2), (1160, 783, 28, 50.5, .2),
          (2550, 472, 70, 20, .5), (2188, 566, 80, 26, .4), (1969, 748, 26, 29.5, .5), (1830, 758, 27, 33, .5), (1748, 717, 48, 35.5, .16), (1680, 716, 33, 38, .25), (1640, 727, 43, 40, .18), (1589, 740, 30, 42, .2), (1563, 744, 32, 43.5, .2), (1537, 750, 33, 45, .2), (1514, 759, 24, 46, .2), (1484, 776, 22, 47, .2), (1466, 776, 21, 48, .2), (1446, 778, 21, 49, .2), (1427, 780, 22, 50, .2), (1409, 783, 20, 51, .2)]
for g, (px, py, lg, d, pt) in enumerate(ARBRES):
    fin_ = d < 36
    corps += cypres(X(px, d), OEIL.y + d, Z(py, d) + .25, lg * K / F * d / 2 * 1.06, pt, g + 1, 16 if d < 31 else 12 if d < 39 else 9, 13 if d < 31 else 10 if d < 39 else 7)
for g, (x, y, h, r) in enumerate(((-26, -4, 5.2, .7), (26.5, 2, 4.8, .65), (-25.5, 12, 5.6, .75), (25.5, 17, 5., .7), (-9, 32, 5.3, .7), (1, 33, 4.6, .6))):
    corps += cypres(x, y, h, r, .3, g + 40, 12, 9)
user([o for o in corps if o.name.split('.')[0] in ('bassin', 'terrasse', 'perron', 'jet')], .035, 1.5); alleger_uv(corps)
finir('taj', precision=13)
