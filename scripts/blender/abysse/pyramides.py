"""Les pyramides de Gizeh, d'après l'affiche 01 : trois pyramides parallèles, bâties assise par assise.
Chaque pierre est posée une à une, en retrait ou en saillie de sa voisine ; la grande garde sa coiffe de revêtement."""
from commun import *
import json

OEIL = Vector((0, -60, 2.4)); F = 1920 / math.tan(math.radians(49 / 2))
HORIZON = 1775; PENTE = math.atan((HORIZON - 1080) / F)
CAP = math.radians(20)                       # orientation commune, lue sur les arêtes de l'affiche
OUEST = (.60, .40, .225)


def rayon(px, py):
    v = Vector(((px - 1920) / F, 1, (1080 - py) / F))
    return Matrix.Rotation(PENTE, 3, 'X') @ v


def viser(px, py, d):
    v = rayon(px, py); return OEIL + v * (d / v.y)


def ecran(p):
    q = Matrix.Rotation(-PENTE, 3, 'X') @ (p - OEIL)
    return 1920 + q.x / q.y * F, 1080 - q.z / q.y * F


def releve():
    """Hauteur réelle du sable autour des pyramides (la même fonction que le site), au pas d'un mètre."""
    s = """const {hauteur,SITES}=await import(process.argv[1]);const s=SITES.find(q=>q.id==='pyramides');const c=Math.cos(s.cap),n=Math.sin(s.cap),t=[];
for(let y=-60;y<=60;y++)for(let x=-60;x<=60;x++)t.push(+(hauteur(s.x+x*c-y*n,s.z-x*n-y*c)-s.y).toFixed(3));console.log(JSON.stringify(t))"""
    r = subprocess.run(['node', '--experimental-strip-types', '--input-type=module', '-e', s, f'file://{RACINE}/src/scripts/abysse/plan.ts'], capture_output=True, text=True, check=True)
    return np.array(json.loads(r.stdout)).reshape(121, 121)


vider()
SOL = releve()


def sol(x, y):
    x = min(59.9, max(-59.9, x)) + 60; y = min(59.9, max(-59.9, y)) + 60
    i, j = int(x), int(y); f, g = x - i, y - j
    return (SOL[j, i] * (1 - f) + SOL[j, i + 1] * f) * (1 - g) + (SOL[j + 1, i] * (1 - f) + SOL[j + 1, i + 1] * f) * g


class Mur:
    """Accumule des pierres : sommets, faces, teinte par pierre."""
    def __init__(s): s.v, s.f, s.c = [], [], []

    def face(s, pts, t):
        n = len(s.v); s.v += pts; s.f.append(range(n, n + len(pts))); s.c += [t] * len(pts)

    def pierre(s, anneaux, cotes, t):
        """anneaux : profils (bas, haut de face, dessus, fond) d'un bout à l'autre ; cotes : bouts à fermer."""
        n = len(s.v); k = len(anneaux[0])
        for a in anneaux: s.v += a; s.c += [t] * k
        for i in range(len(anneaux) - 1):
            for j in range(k - 1):
                a = n + i * k + j; s.f.append((a, a + k, a + k + 1, a + 1))
        for i, c in cotes:
            p = [Vector(q) for q in anneaux[i]] + [Vector((anneaux[i][-1].x, anneaux[i][-1].y, anneaux[i][0].z))]
            s.face(p if c else p[::-1], t)

    def objet(s, nom, mat='pierre'):
        me = bpy.data.meshes.new(nom); me.from_pydata([tuple(v) for v in s.v], [], [tuple(f) for f in s.f]); me.materials.append(matiere(mat))
        a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', np.array([(*c, 1) for c in s.c], np.float32).ravel())
        o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); return o


def pyramide(nom, apex, arete, d, assise, large, rude, coiffe=None, graine=0, ruine=.02, teinte=OUEST, tete=.975):
    """apex, arete : deux points de l'affiche (le sommet, et un point de l'arête droite) ; d : distance du centre."""
    al = random.Random(graine)
    S = viser(*apex, d); h = S.z
    dirR = Vector((math.cos(CAP - math.pi / 4), math.sin(CAP - math.pi / 4)))
    a, b = 1., 40.
    for _ in range(50):                       # demi-diagonale : l'arête passe par le point relevé
        m = (a + b) / 2; pied = Vector((S.x + dirR.x * m, S.y + dirR.y * m, 0))
        q = [ecran(S.lerp(pied, t / 200)) for t in range(201)]
        x = np.interp(arete[1], [y for _, y in q], [x for x, _ in q])
        if x < arete[0]: a = m
        else: b = m
    W = float(m / 2 ** .5)
    print(nom, 'centre', [round(v, 1) for v in S], 'base', round(2 * W, 1), 'pied droit', [round(v) for v in ecran(pied)])
    bruit = lambda p, e=1.: noise.noise(Vector(p) / e + Vector((graine * 7.7, 3.1, graine)))
    niveaux = [min(sol(S.x + dirR.x * W * a, S.y + dirR.y * W * a) for a in (-1.2, 0, 1.2)) - .55]
    while niveaux[-1] < h * tete:
        niveaux.append(niveaux[-1] + assise * al.uniform(.78, 1.2) * (1.22 - .35 * max(0, niveaux[-1]) / h))
    mur, poli = Mur(), Mur()
    fil = lambda z: W * (1 - z / h)
    for k, (z0, z1) in enumerate(zip(niveaux, niveaux[1:])):
        w = fil((z0 + z1) / 2); suite = fil(z1 + (z1 - z0) / 2)
        if w < .3: break
        fond = max(0, suite - .75 - rude * 2)
        for cote in range(4):
            rot = Matrix.Rotation(cote * math.pi / 2, 3, 'Z')
            P = lambda u, f, z: rot @ Vector((u, -f, z))
            # Joints de l'assise. Les pierres d'angle appartiennent à une assise sur deux à chaque côté.
            u, us = -w, [-w]
            while u < w:
                u += large * (1.95 if cote in (1, 2) else 1) * al.uniform(.62, 1.45); us.append(u)
            us = us[:-1] if w - us[-2] < large * .45 and len(us) > 2 else us
            us[-1] = w
            infos = []
            for u0, u1 in zip(us, us[1:]):
                um = (u0 + u1) / 2; c = rot @ Vector((um, -w, z0))
                bord = max(0, 1 - (w - abs(um)) / 1.1)
                e = rude * (al.gauss(0, .55) + 1.1 * bruit(c, 2.6))
                e -= bord * rude * al.uniform(.2, 1.5)
                lisse = False
                if coiffe:
                    lim = coiffe + 1.15 * bruit((c.x, c.y, 0), 3.2) + .55 * bruit(c, .9) + (.9 if cote == 0 and um > w * .35 else 0)
                    lisse = z0 > lim * 1
                manque = al.random() < ruine * (1 + 3 * max(0, bruit(c, 3.5))) and not lisse and k < len(niveaux) - 3
                if manque: e -= al.uniform(.35, .6)
                infos.append((u0, u1, e, lisse, manque))
            for i, (u0, u1, e, lisse, manque) in enumerate(infos):
                g = al.uniform(.80, 1.16); c = rot @ Vector(((u0 + u1) / 2, -w, z0))
                g *= 1 + .16 * bruit(c, 4)
                t = [v * g * q for v, q in zip((.72, .57, .39) if lisse else teinte, (1, al.uniform(.96, 1.02), al.uniform(.88, 1.04)))]
                if manque: t = [v * .8 for v in t]
                voisin = lambda n: infos[n][2] if 0 <= n < len(infos) else None
                if lisse:
                    # Revêtement : la face suit la pente, les joints se devinent.
                    e = al.uniform(-.02, .035); f0, f1 = fil(z0) + .1 + e, fil(z1) + .1 + e
                    a0 = [P(max(-f0, u0 if i else -f0), f0, z0), P(max(-f1, u0 if i else -f1), f1, z1), P(max(-f1, u0 if i else -f1), max(0, fond), z1)]
                    fin = i == len(infos) - 1
                    a1 = [P(f0 if fin else min(u1, f0), f0, z0), P(f1 if fin else min(u1, f1), f1, z1), P(f1 if fin else min(u1, f1), max(0, fond), z1)]
                    v0, v1 = i > 0 and not infos[i - 1][3], not fin and not infos[i + 1][3]
                    poli.pierre([a0, a1], [(0, True)] * v0 + [(1, False)] * v1, t)
                    # Dessous des dalles, visible où le revêtement s'arrête.
                    poli.face([P(max(-f0, u0), fil(z0) - .7, z0), P(min(f0, u1), fil(z0) - .7, z0), P(min(f0, u1), f0, z0), P(max(-f0, u0), f0, z0)], t)
                    continue
                f = max(w + e, fond + .15); ch = min(.3 * (z1 - z0), al.uniform(.03, .16) * (rude / .1) ** .4)
                j = lambda: al.uniform(-1, 1) * rude * .28
                b = lambda: al.uniform(0, .035)
                x0 = u0 + b() if i else -f
                x1 = u1 - b() if i < len(infos) - 1 else f
                p0, p1, h0, h1 = j(), j(), al.uniform(-.05, .015), al.uniform(-.05, .015)
                def profil(x, p, hh):
                    angle = ch * (1 if abs(x) >= w - .5 else 0)
                    s = -1 if x < 0 else 1
                    return [P(x, f + p, z0 - .03), P(x, f + p * .6, z1 - ch + hh), P(x - s * angle * .4, f + p - ch * 1.1, z1 + hh), P(x, fond, z1 + hh)]
                an = [profil(x0, p0, h0), profil(x1, p1, h1)]
                g_, d_ = voisin(i - 1), voisin(i + 1)
                bouts = [(0, True)] * int(g_ is not None and g_ < e + .06) + [(1, False)] * int(d_ is not None and d_ < e + .06)
                mur.pierre(an, bouts, t)
    # Dernière pierre : usée, un peu de travers, aucune ne finit en aiguille.
    o = mur.objet(nom); o.matrix_world = M = Matrix.Translation((S.x, S.y, 0)) @ Matrix.Rotation(CAP, 4, 'Z')
    if coiffe:
        c = poli.objet(nom + 'coiffe', 'appareil'); c.matrix_world = M; bpy.context.view_layer.update(); assises(c, 1.15, .62)
    z = niveaux[k] if w < .3 else niveaux[-1]; l = fil(z) + (.09 if coiffe else 0)
    q = boite(nom + 'cime', 2 * l, 2 * l, assise * .8, .05, 2, teinte=(.62, .52, .38) if coiffe else teinte)
    for v in q.data.vertices:
        t = v.co.z / (assise * .8); v.co.x *= 1 - .62 * t; v.co.y *= 1 - .55 * t; v.co.x += .05 * t; v.co.z -= t * v.co.x * .3
    poser(q, S.x, S.y, z - .02, rz=CAP)
    return S, W, h


PYR = [
    pyramide('p1', (1007, 1352), (1420, 1757), 45, .33, .6, .125, graine=1, ruine=.05, teinte=(.55, .345, .19), tete=.93),
    pyramide('p2', (1770, 1040), (2250, 1507), 66, .45, .96, .09, coiffe=9.2, graine=2, ruine=.02),
    pyramide('p3', (2612, 1282), (3000, 1628), 90, .54, 1.1, .10, graine=3, ruine=.022, teinte=(.60, .405, .235)),
]


def eboulis(nom, n, tirer, tmin, tmax, graine):
    """Pierres tombées, posées sur le sable ou le talus, chacune à demi enfouie et de travers."""
    al = random.Random(graine); q = []
    for i in range(n):
        x, y, z, pres = tirer(al); t = al.triangular(tmin, tmax, tmin * 1.1)
        o = boite(f'{nom}{i}', t * al.uniform(1, 1.7), t * al.uniform(.8, 1.2), t * al.uniform(.62, .95), t * .11, 1,
                  teinte=[v * al.uniform(.85, 1.15) for v in (.56, .385, .23)])
        for v in o.data.vertices: v.co += Vector([al.uniform(-1, 1) * t * .06 for _ in range(3)])
        poser(o, x, y, z - t * al.uniform(.12, .42), rz=al.uniform(0, 6.3), rx=al.gauss(0, .3), ry=al.gauss(0, .3)); q.append(o)
    return q


def talus(nom, S, W, h, ampl, graine, large=5.5, n=24, m=8, avant=0.):
    """Sable poussé contre les flancs par le courant : haut dans les creux, il meurt sous le sable du fond."""
    G = Vector((graine * 11., 4, 0)); bm = bmesh.new(); L = []
    R = Matrix.Rotation(CAP, 3, 'Z')
    # Le long des quatre côtés, puis en éventail autour de chaque angle.
    tours = [(c, u, 0) for c in range(4) for u in np.linspace(-1, 1, n)] + [(c, 1, a) for c in range(4) for a in np.linspace(0, 1, 7)[1:-1]]
    tours.sort(key=lambda t: (t[0], t[2], t[1]))
    for c, u, a in tours:
        rot = R @ Matrix.Rotation(c * math.pi / 2, 3, 'Z'); base = rot @ Vector((u * W, -W, 0)); nor = rot @ Matrix.Rotation(a * math.pi / 2, 3, 'Z') @ Vector((0, -1, 0))
        A = ampl * max(.0, .42 + 1.25 * noise.noise((Vector((S.x, S.y, 0)) + base) / 7 + G)) * (.35 + .65 * (1 - abs(u) ** 4))
        A += avant * max(0, -base.normalized().y) ** 3
        col = []
        for j in range(m):
            f = j / (m - 1); e = -1.3 + f * (large + 1.3)
            p = Vector((S.x, S.y, 0)) + (base + nor * e if e > 0 else base * (1 + e / W)); g = sol(p.x, p.y)
            pente = A * max(0, 1 - f * 1.12) ** 1.5
            col.append(bm.verts.new((p.x, p.y, g + pente + .13 * noise.noise(p / 1.7 + G) * (1 - f) - .5 * f ** 3 - .06)))
        L.append(col)
    n = len(L)
    for i in range(n):
        for j in range(m - 1): bm.faces.new((L[i][j], L[i][j + 1], L[(i + 1) % n][j + 1], L[(i + 1) % n][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(f.normal.z for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return objet(nom, bm, 'sable', (.6, .49, .33))


T = []
for i, ((S, W, h), a) in enumerate(zip(PYR, (1.3, 2.3, 2.6))):
    t = talus(f'talus{i}', S, W, h, a, i + 1, large=(7.5, 5.5, 6)[i], n=(18, 24, 24)[i], avant=(1.5, .3, 0)[i]); T.append(BVHTree.FromPolygons([v.co[:] for v in t.data.vertices], [p.vertices[:] for p in t.data.polygons]))


def dessus(x, y):
    z = [r[0].z for r in (b.ray_cast(Vector((x, y, 60)), Vector((0, 0, -1))) for b in T) if r[0]]
    return max(z + [sol(x, y)])


for i, (S, W, h) in enumerate(PYR):
    def pied(al, S=S, W=W):
        # Les chutes se regroupent au pied, plus serrées contre la pierre.
        c = al.choice((0, 0, 0, 1, 1, 2, 3, 3)); foyer = al.choice((-.75, -.2, .35, .8)); u = max(-1.05, min(1.05, al.gauss(foyer, .13))) * W
        v = Matrix.Rotation(CAP + c * math.pi / 2, 3, 'Z') @ Vector((u, -W - abs(al.gauss(0, 1.5)) + .3, 0)); x, y = S.x + v.x, S.y + v.y
        return x, y, dessus(x, y), 1
    eboulis(f'e{i}', (54, 74, 48)[i], pied, *((.3, .8), (.36, 1.15), (.4, 1.25))[i], graine=i + 5)
    def flanc(al, S=S, W=W, h=h):
        c = al.choice((0, 0, 1, 3, 2)); z = h * al.betavariate(1.3, 3.4); w = W * (1 - z / h); u = al.uniform(-.8, .8) * w
        v = Matrix.Rotation(CAP + c * math.pi / 2, 3, 'Z') @ Vector((u, -w - .1, 0))
        return S.x + v.x, S.y + v.y, z + .25, 1
    eboulis(f'g{i}', (18, 26, 18)[i], flanc, *((.24, .46), (.3, .62), (.34, .66))[i], graine=i + 15)
finir('pyramides', angle=52)
# Des milliers de petites faces planes : normales et teintes sur 5 bits suffisent, le fichier y gagne un tiers.
brut = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'pyramides-brut.glb'); sortie = f'{RACINE}/public/abysse/pyramides.glb'
subprocess.run(['npx', '--yes', 'gltfpack@1.3', '-i', brut, '-o', sortie, '-cc', '-km', '-kv', '-vtf', '-vp', '12', '-vn', '5', '-vc', '5'], check=True, cwd=RACINE)
print('Ko', os.path.getsize(sortie) // 1024, 'sommets', sum(len(o.data.vertices) for o in bpy.data.objects))
