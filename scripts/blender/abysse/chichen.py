"""El Castillo de Chichén Itzá, d'après l'affiche 02. Cotes en mètres réels (55,3 m de base), réduites à E.
L'orientation, la hauteur et la place du temple viennent d'un calage de la photo de l'affiche (écart moyen : 0,4 %)."""
from commun import *
import json
from skimage.measure import marching_cubes

E = .6; CAP = .7008
W0, W9, HAUT = 27.65, 9.64, 25.57            # demi-base, demi-plateforme, hauteur des neuf degrés
FRUIT = .8; GIRON = (W0 - W9 - 9 * FRUIT) / 8; DEGRE = HAUT / 9
RAMPE0, RAMPE1 = 4.35, 5.4                   # escalier : demi-largeur des marches, puis avec les rampes
PIED = 33.4                                  # où l'escalier touche le sol
TA0, TA1, TB0, TB1 = -6.75, 7.65, -9., 5.5   # emprise du temple
HT = 32.74
SITE = Matrix.Rotation(CAP, 4, 'Z') @ Matrix.Scale(E, 4)
CLAIR = (.60, .565, .48)
bruit = noise.noise
al = random.Random(5)


def releve():
    """Hauteur réelle du sable (la même fonction que le site), au pas d'un mètre."""
    s = """const {hauteur,SITES}=await import(process.argv[1]);const s=SITES.find(q=>q.id==='chichen');const c=Math.cos(s.cap),n=Math.sin(s.cap),t=[];
for(let y=-60;y<=60;y++)for(let x=-60;x<=60;x++)t.push(+(hauteur(s.x+x*c-y*n,s.z-x*n-y*c)-s.y).toFixed(3));console.log(JSON.stringify(t))"""
    r = subprocess.run(['node', '--experimental-strip-types', '--input-type=module', '-e', s, f'file://{RACINE}/src/scripts/abysse/plan.ts'], capture_output=True, text=True, check=True)
    return np.array(json.loads(r.stdout)).reshape(121, 121)


vider()
SOL = releve()


def sol(x, y):
    x = min(59.9, max(-59.9, x)) + 60; y = min(59.9, max(-59.9, y)) + 60
    i, j = int(x), int(y); f, g = x - i, y - j
    return (SOL[j, i] * (1 - f) + SOL[j, i + 1] * f) * (1 - g) + (SOL[j + 1, i] * (1 - f) + SOL[j + 1, i + 1] * f) * g


class Pierre:
    """Maçonnerie : des bandes de profil constant qui suivent un chemin, joints compris (uv en pierres)."""
    L, H = .92, DEGRE / 6

    def __init__(s): s.v, s.f, s.uv, s.ombre = [], [], [], {}

    def quad(s, q, uv): n = len(s.v); s.v += q; s.f.append(tuple(range(n, n + len(q)))); s.uv += uv

    def bande(s, P, us, profil, bouts=(True, True), fermer=False, v0=0., creux=None):
        """P(u, recul, z) : le chemin. profil : [(z, saillie)…] de bas en haut. bouts : faces d'about."""
        n = len(s.v); m = len(profil); lg = [0]
        for a, b in zip(us, us[1:]): lg.append(lg[-1] + (P(b, 0, profil[0][0]) - P(a, 0, profil[0][0])).length)
        haut = [0]
        for (z0, o0), (z1, o1) in zip(profil, profil[1:]): haut.append(haut[-1] + math.hypot(z1 - z0, o1 - o0))
        for u in us:
            for j, (z, o) in enumerate(profil):
                if creux: s.ombre[len(s.v)] = creux[j]
                s.v.append(P(u, o, z))
        for i in range(len(us) - 1):
            for j in range(m - 1):
                a = n + i * m + j; s.f.append((a, a + m, a + m + 1, a + 1))
                z0, z1 = (profil[j][0], profil[j + 1][0]) if abs(profil[j + 1][0] - profil[j][0]) > .3 * (haut[j + 1] - haut[j]) else (haut[j], haut[j + 1])
                a, b, c, d = lg[i] / s.L, lg[i + 1] / s.L, z0 / s.H + v0, z1 / s.H + v0
                s.uv += [(a, c), (b, c), (b, d), (a, d)]
        for k, i in ((0, 0), (1, len(us) - 1)):
            if bouts[k]:
                q = [P(us[i], o, z) for z, o in profil]; q = q if k == 0 else q[::-1]
                fond = min(o for _, o in profil)
                if not fermer and abs(profil[0][1] - fond) > 1e-6: q = ([P(us[i], fond, profil[0][0])] + q) if k == 0 else (q + [P(us[i], fond, profil[0][0])])
                w = [(p.x + p.y, p.z) for p in q]
                s.quad(q, [(a / s.L, b / s.H) for a, b in w])

    def pave(s, M, l, p, h, cote=1.6):
        """Bloc posé sur son pied, découpé assez fin pour l'ombre."""
        for n, a, b, da, db in (((0, -1, 0), (1, 0, 0), (0, 0, 1), l, h), ((0, 1, 0), (-1, 0, 0), (0, 0, 1), l, h), ((1, 0, 0), (0, 1, 0), (0, 0, 1), p, h),
                                ((-1, 0, 0), (0, -1, 0), (0, 0, 1), p, h), ((0, 0, 1), (1, 0, 0), (0, 1, 0), l, p), ((0, 0, -1), (1, 0, 0), (0, -1, 0), l, p)):
            n, a, b = map(Vector, (n, a, b)); c = Vector((0, 0, h / 2)) + n * (abs(n.x) * l + abs(n.y) * p + abs(n.z) * h) / 2
            i, j = max(1, round(da / cote)), max(1, round(db / cote)); k = len(s.v)
            for y in range(j + 1):
                for x in range(i + 1): s.v.append(M @ (c + a * da * (x / i - .5) + b * db * (y / j - .5)))
            for y in range(j):
                for x in range(i):
                    q = k + y * (i + 1) + x; s.f.append((q, q + 1, q + i + 2, q + i + 1))
                    s.uv += [((da * X / i) / s.L, (db * Y / j) / s.H) for X, Y in ((x, y), (x + 1, y), (x + 1, y + 1), (x, y + 1))]

    def objet(s, nom, mat='appareil', use=.05, tache=1.):
        """Usure (même déplacement en un même point : aucune fente) et patine, puis passage au repère du site."""
        me = bpy.data.meshes.new(nom); V, C = [], []
        for i, v in enumerate(s.v):
            d = Vector((bruit(v / 1.9 + Vector((3, 0, 0))), bruit(v / 1.9 + Vector((0, 9, 0))), bruit(v / 1.9 + Vector((0, 0, 17))) * .7))
            d += .55 * Vector((bruit(v / .55), bruit(v / .55 + Vector((0, 9, 5))), bruit(v / .55 + Vector((5, 0, 17))) * .8))
            V.append(SITE @ (v + d * use * 1.9))
            # Coulures sombres sur la chaux, plus fortes sous les corniches.
            t = bruit(Vector((v.x / 2.6, v.y / 2.6, v.z / 7))) * .6 + bruit(Vector((v.x / .9, v.y / .9, v.z / 3.2)) + Vector((7, 7, 7))) * .5
            k = 1 - .42 * tache * max(0, min(1, (t + .08) * 1.9)); w = (1 + .1 * bruit(v / 5)) * s.ombre.get(i, 1)
            C.append([c * k * w * q for c, q in zip(CLAIR, (1, .995 - .01 * k, .97 + .05 * (1 - k)))] + [1])
        me.from_pydata([tuple(v) for v in V], [], s.f); me.materials.append(matiere(mat))
        me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array(s.uv, np.float32).ravel())
        me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.array(C, np.float32).ravel())
        o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); return o


cotes = [Matrix.Rotation(i * math.pi / 2, 3, 'Z') for i in range(4)]    # 0 : face droite de l'affiche ; 3 : face des serpents
N = lambda c: cotes[c % 4] @ Vector((0, -1, 0))
pas = lambda a, b, d: [a + (b - a) * i / max(1, round(abs(b - a) / d)) for i in range(max(1, round(abs(b - a) / d)) + 1)]


# ─── Les neuf degrés ───
corps = Pierre()
RAY = 1.5
for k in range(9):
    z0 = k * DEGRE; w0 = W0 - k * (FRUIT + GIRON); dehors = z0 - (2.2 if k == 0 else 0)
    larg = lambda z: w0 - FRUIT * (z - z0) / DEGRE
    for c in range(4):
        n, t = N(c), N(c + 1)

        def P(u, o, z):
            """u < 0 : côté c ; 0 à 1 : l'angle arrondi ; u > 1 : côté suivant."""
            w = larg(z) + o; q = w - RAY
            if u <= 0: p = n * w + t * max(RAMPE1 - .3, q + u)
            elif u >= 1: p = t * w + n * max(RAMPE1 - .3, q - (u - 1))
            else:
                a = u * math.pi / 2; p = (n + t) * q + (n * math.cos(a) + t * math.sin(a)) * RAY
            return p + Vector((0, 0, z))
        lim = w0 - RAY - RAMPE1 + .3
        fin = 2.3 if c in (1, 2) else 1.75                    # plus large à l'arrière, qu'on voit de moins près
        us = [-u for u in pas(0, lim, fin)][::-1] + [.25, .5, .75] + [1 + u for u in pas(0, lim, fin)]
        s_ = .42; b0, b1 = z0 + DEGRE * .70, z0 + DEGRE
        # Socle mince et fond des caissons, puis bandeau du haut, puis dessus du degré.
        corps.bande(P, us, [(dehors, .2), (z0 + DEGRE * .1, .2), (z0 + DEGRE * .13, 0), (b0, 0)], (False, False), creux=(1, 1, .72, .5))
        giron = GIRON + .5 if k < 8 else 0
        corps.bande(P, us, [(b0, 0), (b0 + .02, s_), (b1 - .1, s_), (b1, s_ - .08)] + ([(b1, -giron)] if giron else [(b1, -1.4)]), (False, False))
        # Panneaux pendants : ils laissent entre eux des caissons en creux.
        coin = 1.7 - .05 * k
        panneaux = [[-coin, 0, .25, .5, .75, 1, 1 + coin]]
        d = coin + 2.1
        while d < lim - .9:
            e = min(d + 2.9, lim)
            if e > lim - 1.: e = lim
            for sg in (-1, 1):
                if al.random() < .05: continue        # quelques panneaux sont tombés
                g, h = d + al.uniform(-.12, .12), e + (al.uniform(-.12, .12) if e < lim else 0)
                panneaux.append(sorted([(-x if sg < 0 else 1 + x) for x in pas(g, h, 1.45)]))
            d += 2.9 + 2.1
        for q in panneaux:
            bas = z0 + DEGRE * al.uniform(.13, .17)
            corps.bande(P, q, [(bas, 0), (bas + .02, s_), (b0 + .03, s_)], (True, True))
corps.quad([Vector((x, y, HAUT)) for x, y in ((-9, -9), (9, -9), (9, 9), (-9, 9))], [(x / .9, y / .9) for x, y in ((0, 0), (20, 0), (20, 20), (0, 20))])
corps.objet('degres')

# ─── Les quatre escaliers ───
marches = Pierre(); rampes = Pierre()
NB = 91
for c in range(4):
    n, t = N(c), N(c + 1)
    lx = 3
    us = [-RAMPE0 + 2 * RAMPE0 * i / lx for i in range(lx + 1)]
    ruine = {0: .55, 1: .8, 2: 1.2, 3: .4}[c]       # l'escalier de droite a perdu ses arêtes, celui des serpents est restauré
    prof = lambda i: PIED + (W9 - .1 - PIED) * i / NB
    base = len(marches.v); rangs = []
    for i in range(-3, NB):
        z0, z1 = i * HAUT / NB, (i + 1) * HAUT / NB
        for j, u in enumerate(us):
            q = n * prof(i) + t * u
            use = ruine * max(0, bruit(q / 2.4 + Vector((c * 9, 0, z0 / 2.4))) * 1.1 - .08)
            r = use * .2 + al.uniform(0, .035); b = use * .13 + al.uniform(0, .03)
            if i >= 0: marches.ombre[len(marches.v)] = .34; marches.ombre[len(marches.v) + 2] = .62
            marches.v += [q + Vector((0, 0, z0 - .05)) - n * r * .5, q + Vector((0, 0, z1 - b)) - n * r, n * (prof(i + 1) - .1 if i < NB - 1 else 8.8) + t * u + Vector((0, 0, z1 - b * .7))]
        o = base + (i + 3) * 3 * (lx + 1)
        for j in range(lx):
            a, b_ = o + j * 3, o + (j + 1) * 3
            for q in (0, 1):
                marches.f.append((a + q, b_ + q, b_ + q + 1, a + q + 1)); x0, x1 = us[j] / .75, us[j + 1] / .75
                marches.uv += [(x0 + i * .37 % 3, i % 9 * 2 + q + .3), (x1 + i * .37 % 3, i % 9 * 2 + q + .3), (x1 + i * .37 % 3, i % 9 * 2 + q + .7), (x0 + i * .37 % 3, i % 9 * 2 + q + .7)]
    # Rampes : un mur incliné de chaque côté, coiffé de dalles.
    for sg in (-1, 1):
        A, B = PIED + .35, W9 - 1.15; ss = pas(0, 1, 1 / 17)
        ligne = lambda f: (A + (B - A) * f, max(-1.6, min(HAUT + .75, (HAUT + 1.15) * f + .55 - (1 - f) * .5)))
        x0, x1 = sg * (RAMPE0 - .02), sg * RAMPE1

        def Q(f, o, z, x0=x0, x1=x1):
            """o : 0 = parement extérieur, 1 = parement côté marches ; z : descente sous la crête."""
            h, zz = ligne(f); return n * h + t * (x1 + (x0 - x1) * o) + Vector((0, 0, max(-2, zz - z)))
        pro = [(6.8, 0), (4.6, 0), (2.4, 0), (.42, 0), (.40, -.1), (.02, -.1), (0, -.06), (0, .5), (0, 1.06), (.05, 1.1), (.9, 1.02)]
        k0 = len(rampes.v); m = len(pro)
        for f in ss:
            for z, o in pro: rampes.v.append(Q(f, o, z))
        for i in range(len(ss) - 1):
            for j in range(m - 1):
                a = k0 + i * m + j; q = (a, a + m, a + m + 1, a + 1); q = q if sg > 0 else q[::-1]; rampes.f.append(q)
                for e in q:
                    p = rampes.v[e]; h = p.dot(n)
                    rampes.uv.append((h / .92, p.z / Pierre.H) if j < 3 or j == m - 2 else (p.dot(t) / 1.1 + .2, h / .95))
        q = [Q(1, o, z) for z, o in ((3, 0), (0, 0), (0, 1), (3, 1))]; rampes.quad(q if sg < 0 else q[::-1], [(0, 0), (0, 2), (1.2, 2), (1.2, 0)])
        # About du pied.
        for z0, z1 in ((-1.2, .0), (.0, .62)):
            q = [n * (A + (.0 if z0 < 0 else 0)) + t * (x1 + (x0 - x1) * o) + Vector((0, 0, z)) for o, z in ((-.1, z0), (1.1, z0), (1.1, z1), (-.1, z1))]
            rampes.quad(q if sg < 0 else q[::-1], [(0, 0), (1.2, 0), (1.2, 2), (0, 2)])
marches.objet('marches', use=.02, tache=.8); rampes.objet('rampes')

# Porte basse, au flanc de l'escalier des serpents : on y entrait vers la pyramide enfouie.
n, t = N(3), N(4)
cadre = Pierre(); M = lambda h, u, z: Matrix.Translation(n * h + t * u + Vector((0, 0, z))) @ Matrix.Rotation(math.atan2(t.y, t.x) + math.pi / 2, 4, 'Z')
for d in (-.85, .85): cadre.pave(M(28.9 + d, RAMPE1 - .19, -.8), .5, .8, 3.1)
cadre.pave(M(28.9, RAMPE1 - .08, 2.3), 2.5, .86, .46)
cadre.objet('porte basse')
noir = Pierre(); noir.quad([n * h + t * (RAMPE1 + .14) + Vector((0, 0, z)) for h, z in ((29.6, -1), (28.2, -1), (28.2, 2.4), (29.6, 2.4))][::1], [(0, 0)] * 4)
o = noir.objet('ombre', 'nuit', 0)
o.data.color_attributes['Col'].data.foreach_set('color', np.tile(np.array([.012, .013, .013, 1], np.float32), 4))

# ─── Le temple ───
temple = Pierre()
cx, cy, lx, ly = (TA0 + TA1) / 2, (TB0 + TB1) / 2, (TA1 - TA0) / 2, (TB1 - TB0) / 2
Z0 = HAUT


def mur(c):
    """Chemin d'une face du temple, raccordé en onglet aux angles."""
    n, t = N(c), N(c + 1); hn, ht = (ly, lx) if c % 2 == 0 else (lx, ly)
    O = Vector((cx, cy, 0))
    return (lambda u, o, z: O + n * (hn + o) + t * u * (ht + o) / ht + Vector((0, 0, z))), ht


z = lambda v: Z0 + v
for c in range(4):
    P, ht = mur(c); n, t = N(c), N(c + 1)
    # Ouvertures : l'entrée des serpents à trois passages, une porte simple sur les autres faces.
    ouv = (.05, 3.35) if c == 3 else ((-.35 if c == 0 else .3), .98)
    hp = 2.72 if c == 3 else 2.62
    g, d = ouv[0] - ouv[1], ouv[0] + ouv[1]
    bas = [(z(0), .5), (z(.55), .3), (z(1.1), .1), (z(2.0), .02), (z(3.17), 0)]
    for a, b, bt in ((-ht, g, (False, True)), (d, ht, (True, False))):
        temple.bande(P, pas(a, b, 1.2), bas, bt)
        # Tableau de la porte, épais comme le mur.
        x = b if bt[1] else a
        q = [P(x, .5 if h == 0 else 0, z(h)) for h in (0, hp)] + [P(x, -1.3, z(h)) for h in (hp, 0)]
        temple.quad(q[::-1] if bt[1] else q, [(0, 0), (0, 5), (1.4, 5), (1.4, 0)])
        qi = [P(a, -1.3, z(0)), P(b, -1.3, z(0)), P(b, -1.3, z(3.17)), P(a, -1.3, z(3.17))]; temple.quad(qi[::-1], [(0, 0), (6, 0), (6, 6), (0, 6)][::-1])
    # Linteau.
    temple.bande(P, pas(g, d, 1.2), [(z(hp), -1.3), (z(hp), .01), (z(3.17), .01)], (False, False))
    us = pas(-ht, ht, 1.6)
    # Corniche basse, frise, corniche haute, crête : trois moulures chacune, comme sur la photo.
    cor = lambda a: [(z(a), 0), (z(a + .1), .34), (z(a + .3), .38), (z(a + .33), .2), (z(a + .52), .2), (z(a + .56), .36), (z(a + .72), .34), (z(a + .84), 0)]
    temple.bande(P, us, cor(3.17), (False, False))
    temple.bande(P, us, [(z(4.01), -.2), (z(4.9), -.2), (z(5.7), -.2)], (False, False))
    for a, b in ((4.01, 4.3), (5.42, 5.7)): temple.bande(P, us, [(z(a), -.2), (z(a + .001), 0), (z(b - .001), 0), (z(b), -.2)], (False, False))
    bords = [-1, -.8, -.47, -.16, .16, .47, .8, 1]
    for a, b in ((-1, -.84), (-.52, -.36), (-.2, -.155), (.155, .2), (.36, .52), (.84, 1)):
        temple.bande(P, [a * ht, b * ht], [(z(4.28), -.19), (z(4.285), 0), (z(5.43), 0), (z(5.44), -.19)], (True, True))
    temple.bande(P, us, cor(5.7), (False, False))
    # La crête penche vers l'arrière et s'émiette.
    temple.bande(P, us, [(z(6.54), .02), (z(6.85), -.03), (z(7.17), -.1), (z(7.17), -.75), (z(6.3), -.8)], (False, False))
    # Masque de Chaac au milieu de la frise : yeux, nez en trompe, crocs.
    R = lambda u, zz, o: Matrix.Translation(P(u, o, z(zz))) @ Matrix.Rotation(math.atan2(t.y, t.x), 4, 'Z')
    for u, zz, l, h, s_ in ((-.66, 4.95, .5, .36, .36), (.66, 4.95, .5, .36, .36), (0, 4.6, .34, .74, .62), (-.62, 4.32, .84, .17, .3), (.62, 4.32, .84, .17, .3), (0, 5.31, 2.05, .13, .34), (-.36, 4.42, .15, .28, .4), (.36, 4.42, .15, .28, .4)):
        temple.pave(R(u, zz, -.2 + s_ / 2), l, s_, h, 2)
# Toit, sol, noyau intérieur (le sanctuaire) et ses murs.
sommet = lambda h, r: [Vector((cx + a * (lx + r), cy + b * (ly + r), z(h))) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
g_ = 5
for h, r, sens in ((6.35, -.6, 1), (3.15, -.05, -1), (.06, .45, 1)):
    k0 = len(temple.v)
    for i in range(g_ + 1):
        for j in range(g_ + 1): temple.v.append(Vector((cx + (2 * j / g_ - 1) * (lx + r), cy + (2 * i / g_ - 1) * (ly + r), z(h))))
    for i in range(g_):
        for j in range(g_):
            a = k0 + i * (g_ + 1) + j; q = (a, a + 1, a + g_ + 2, a + g_ + 1); temple.f.append(q if sens > 0 else q[::-1]); temple.uv += [(j * 3, i * 3), (j * 3 + 3, i * 3), (j * 3 + 3, i * 3 + 3), (j * 3, i * 3 + 3)]
for x, y, l, p in ((cx + 1.2, cy - 2.4, 6.6, .9), (cx + 1.2, cy + 2.9, 6.6, .9), (cx + 4.1, cy + .25, .9, 5.3), (cx - 1.9, cy - 1.45, .9, 1.9), (cx - 1.9, cy + 1.9, .9, 1.9)):
    temple.pave(Matrix.Translation((x, y, z(0))), l, p, 3.16, 1.7)
# Quelques pierres dressées restent sur la crête.
for c, u in ((0, -.93), (0, .02), (0, .42), (3, .2), (1, .5), (2, -.3), (3, -.7)):
    P, ht = mur(c); n, t = N(c), N(c + 1)
    temple.pave(Matrix.Translation(P(u * ht, -.42, z(7.1))) @ Matrix.Rotation(al.uniform(-.3, .3), 4, 'Z'), al.uniform(.25, .45), .3, al.uniform(.25, .5), 2)
# Socle du temple.
for c in range(4):
    P, ht = mur(c); temple.bande(P, pas(-ht, ht, 1.4), [(z(-.02), .95), (z(.02), .95), (z(.05), .45)], (False, False))
temple.objet('temple', use=.035, tache=.7)


# ─── Serpents : volumes fondus ───
def champ(f, lo, hi, pas_):
    ax = [np.arange(a, b, pas_) for a, b in zip(lo, hi)]; X = np.stack(np.meshgrid(*ax, indexing='ij'), -1)
    v, fa, _, _ = marching_cubes(f(X), 0, spacing=(pas_,) * 3)
    a, b, c = (v[fa[:, i]] for i in range(3))
    return v + np.array(lo), fa if np.einsum('ij,ij->', a, np.cross(b, c)) > 0 else fa[:, ::-1]


def ell(X, c, r, rot=0.):
    Q = X - np.array(c); a, s = math.cos(rot), math.sin(rot); Q = np.stack([Q[..., 0] * a + Q[..., 2] * s, Q[..., 1], -Q[..., 0] * s + Q[..., 2] * a], -1)
    k = np.linalg.norm(Q / np.array(r), axis=-1); return (k - 1) * min(r)


def paveS(X, c, r, rond=.1, rot=0.):
    Q = X - np.array(c); a, s = math.cos(rot), math.sin(rot); Q = np.stack([Q[..., 0] * a + Q[..., 2] * s, Q[..., 1], -Q[..., 0] * s + Q[..., 2] * a], -1)
    q = np.abs(Q) - np.array(r) + rond; return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - rond


def u_(a, b, k=.12): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def moins(a, b, k=.06): return -u_(-a, b, k)


def serpent(X):
    """Tête de serpent à plumes : x vers l'avant, z vers le haut. Gueule béante, mufle retroussé, mâchoire posée au sol."""
    Y = X.copy(); Y[..., 1] = np.abs(X[..., 1])
    d = paveS(X, (.15, 0, .85), (1.0, .66, 1.0), .34)                                           # crâne
    d = u_(d, paveS(X, (1.45, 0, 1.72), (1.25, .54, .33), .24, .24), .3)                        # mâchoire haute, relevée
    d = u_(d, ell(X, (2.55, 0, 2.16), (.46, .50, .36), .5), .2)                                 # mufle retroussé
    d = u_(d, paveS(X, (1.55, 0, .10), (1.55, .56, .30), .2, .03), .25)                         # mâchoire basse
    d = u_(d, ell(X, (2.95, 0, .28), (.38, .47, .24), .3), .14)                                 # menton
    d = u_(d, ell(Y, (.85, .50, 2.06), (.66, .2, .2), .3), .1)                                   # arcade
    d = moins(d, ell(Y, (.82, .76, 1.66), (.36, .18, .27), .2), .05)                             # orbite
    d = u_(d, ell(Y, (.82, .63, 1.65), (.24, .13, .19)), .02)                                    # œil
    d = moins(d, paveS(X, (2.35, 0, .92), (1.35, .80, .33), .2, .17), .12)                       # gueule
    d = moins(d, ell(Y, (2.86, .24, 2.32), (.12, .11, .07)), .09)                                 # narine
    d = u_(d, paveS(X, (2.2, 0, .47), (1.2, .2, .07), .06, .05), .06)                            # langue
    d = u_(d, ell(Y, (2.42, .38, 1.52), (.11, .10, .36), -.15), .05)                             # croc
    for x in (2.02, 1.7, 1.4): d = u_(d, ell(Y, (x, .43, 1.37 + .24 * (x - 1.7)), (.14, .08, .2)), .06)
    for i in range(3):                                                                           # plumes de la collerette
        d = u_(d, paveS(Y, (-.35 - .1 * i, .68 - .05 * i, .35 + .62 * i), (.5, .09, .25), .08, .32), .05)
    return moins(d, X[..., 2] + .7, .02)


v, f = champ(serpent, (-1.15, -1.1, -.8), (3.7, 1.1, 2.9), .066)
me = bpy.data.meshes.new('serpent'); me.from_pydata(v.tolist(), [], f.tolist()); tete = bpy.data.objects.new('serpent', me); bpy.context.scene.collection.objects.link(tete)
alleger(tete, .105); me = tete.data; me.materials.clear(); me.materials.append(matiere('pierre'))
print('serpent', len(me.polygons))
n, t = N(3), N(4)
for i, sg in enumerate((-1, 1)):
    o = copie(tete, f'tete{i}'); teinter(o, (.62, .585, .50))
    x = (RAMPE0 + RAMPE1) / 2 * sg
    M = Matrix((n, t, Vector((0, 0, 1)))).transposed().to_4x4()
    if M.determinant() < 0: M = M @ Matrix.Diagonal((1, -1, 1, 1))
    o.matrix_world = SITE @ Matrix.Translation(n * (PIED + .15) + t * x + Vector((0, 0, -.42))) @ M @ Matrix.Scale(1.12, 4) @ Matrix.Rotation((.02, -.035)[i], 4, 'Z')
    bpy.context.view_layer.update(); eroder(o, .012, .3, 0, i)
# Colonnes serpents de l'entrée : tête au sol, corps dressé, hochet sous le linteau.
P, ht = mur(3)
for u in (-1.05, 1.15):
    b = P(u, -.62, z(0)); r = [(.44, 0), (.42, .35), (.40, 1.2), (.41, 2.0), (.47, 2.22), (.5, 2.3)]
    q = tour('fut', r, 14, mat='pierre', teinte=(.58, .54, .45)); q.matrix_world = SITE @ Matrix.Translation(b); mailler(q, .8)
    q = boite('tailloir', 1.15, 1.15, .42, .06, 1, teinte=(.58, .54, .45)); q.matrix_world = SITE @ Matrix.Translation(b + Vector((0, 0, 2.3)))
    q = copie(tete, 'tetette'); alleger(q, .2); teinter(q, (.6, .56, .47)); q.matrix_world = SITE @ Matrix.Translation(b + n * .3 + Vector((0, 0, .05))) @ M @ Matrix.Scale(.42, 4)
bpy.data.objects.remove(tete)

# ─── Sable et pierres tombées ───
bm = bmesh.new(); L = []
tours = [(c, u, 0) for c in range(4) for u in np.linspace(-1, 1, 30)] + [(c, 1, a) for c in range(4) for a in np.linspace(0, 1, 7)[1:-1]]
tours.sort(key=lambda q: (q[0], q[2], q[1])); D = W0 * E; m = 8
for c, u, a in tours:
    rot = Matrix.Rotation(CAP + c * math.pi / 2, 3, 'Z'); base = rot @ Vector((u * D, -D, 0)); nor = rot @ Matrix.Rotation(a * math.pi / 2, 3, 'Z') @ Vector((0, -1, 0))
    # Le sable s'est engouffré dans les angles de l'escalier ; devant l'angle de l'affiche il reste bas.
    A = max(0, .32 + 1.5 * bruit(base / 6.5 + Vector((4, 1, 0)))) * 1.05 * (.55 + .45 * (1 - abs(u) ** 3)) * (.55 if c in (0, 3) else 1.25)
    col = []
    for j in range(m):
        f = j / (m - 1); e = -1.4 + f * 7.4; p = base + (nor * e if e > 0 else base * (e / D)); g = sol(p.x, p.y)
        col.append(bm.verts.new((p.x, p.y, g + A * max(0, 1 - f * 1.12) ** 1.5 + .1 * bruit(p / 1.7) * (1 - f) - .5 * f ** 3 - .05)))
    L.append(col)
for i in range(len(L)):
    for j in range(m - 1): bm.faces.new((L[i][j], L[i][j + 1], L[(i + 1) % len(L)][j + 1], L[(i + 1) % len(L)][j]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
if sum(f.normal.z for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
sable = objet('talus', bm, 'sable', (.58, .55, .44))
arbre = BVHTree.FromPolygons([v.co[:] for v in sable.data.vertices], [p.vertices[:] for p in sable.data.polygons])


def bloc(x, y, z_, s):
    o = boite('bloc', s * al.uniform(1, 1.8), s * al.uniform(.8, 1.2), s * al.uniform(.55, .9), s * .1, 1, teinte=[v * al.uniform(.8, 1.12) for v in CLAIR])
    for v in o.data.vertices: v.co += Vector([al.uniform(-1, 1) * s * .06 for _ in range(3)])
    poser(o, x, y, z_ - s * al.uniform(.1, .35), rz=al.uniform(0, 6.3), rx=al.gauss(0, .25), ry=al.gauss(0, .25))


for i in range(44):
    c = al.choice((0, 1, 1, 1, 2, 2, 2, 3)); u = max(-1.02, min(1.02, al.gauss(al.choice((-.72, -.3, .32, .7)), .1)))
    p = Matrix.Rotation(CAP + c * math.pi / 2, 3, 'Z') @ Vector((u * D, -D - abs(al.gauss(0, 1.5)) - .1, 0))
    h = arbre.ray_cast(Vector((p.x, p.y, 40)), Vector((0, 0, -1)))[0]
    bloc(p.x, p.y, max(h.z if h else -9, sol(p.x, p.y)), al.triangular(.22, .85, .3))
for i in range(22):
    # Pierres arrêtées sur les degrés.
    c = al.choice((0, 1, 1, 2, 2, 3)); k = al.randrange(0, 8); w = W0 - k * (FRUIT + GIRON) - FRUIT - al.uniform(.3, .9)
    u = al.choice((-1, 1)) * al.uniform(RAMPE1 + .6, w - 1.5) if w - 1.5 > RAMPE1 + .6 else 0
    if u: p = SITE @ (cotes[c] @ Vector((u, -w, (k + 1) * DEGRE))); bloc(p.x, p.y, p.z + .05, al.uniform(.16, .36))

finir('chichen', angle=50, portee=6.)
brut = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'chichen-brut.glb'); sortie = f'{RACINE}/public/abysse/chichen.glb'
subprocess.run(['npx', '--yes', 'gltfpack@1.3', '-i', brut, '-o', sortie, '-cc', '-km', '-kv', '-vtf', '-vt', '11', '-vp', '12', '-vn', '5', '-vc', '5'], check=True, cwd=RACINE)
print('Ko', os.path.getsize(sortie) // 1024, 'sommets', sum(len(o.data.vertices) for o in bpy.data.objects))
