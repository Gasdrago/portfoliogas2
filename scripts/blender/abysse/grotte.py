"""La grotte de Pétra : une île creuse, une gorge noyée, une salle à ciel ouvert, un lac et ses rives.

Le massif est un champ de distance creusé (numpy), changé en surface (marching cubes) puis allégé. Repère du site :
x à droite de la façade, y vers le haut, z vers le visiteur ; converti pour Blender à la fin (x, -z, y).
Le lac est au niveau de la mer : on arrive sous l'eau par la gorge, on respire dans la salle, on repart par le fond.
Les puits suivent la direction du soleil du site : leurs faisceaux tombent sur la façade et sur les rives.
Demande bpy, numpy, scipy, scikit-image. Sort public/abysse/grotte.glb, sa version légère grotte-leger.glb,
et src/scripts/abysse/plan-grotte.ts : le plan au sol, pour semer et poser autour.
Version légère : LEGER=1 PAS=.8 python grotte.py
"""
import math, os, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
import numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
from scipy.ndimage import map_coordinates
from skimage.measure import marching_cubes
import commun
from commun import RACINE, alleger, finir, matiere, vider

PAS = float(os.environ.get('PAS', .6))
LEGER = os.environ.get('LEGER') == '1'
# Le niveau de la mer, dans le repère de Pétra : ses marches trempent dans le lac.
EAU = .7
# Soleil du site (0.1, 0.8, 0.59) dans le repère de Pétra (cap = VERS_OUEST + 0.05).
CAP = 1.05
S = np.array([.1, .8, .59]); S /= np.linalg.norm(S)
SOL = np.array([math.cos(CAP) * S[0] - math.sin(CAP) * S[2], S[1], math.sin(CAP) * S[0] + math.cos(CAP) * S[2]])
# La salle : une ellipse, coupée devant par la façade. Centre et rayons.
SALLE = ((0, 1, 32), (44, 31, 50))
# Puits : point visé, rayon. Le premier est une grande ouverture : la grotte est à ciel ouvert.
PUITS = [((1, 9, 20), 18.), ((-23, EAU, 60), 4.8), ((31, EAU, 47), 4.)]
# La gorge monte du fond de la mer, passe sous une arche noyée et débouche dans le lac.
GORGE = np.array([(18, 136), (14, 120), (8, 108), (3, 97), (2, 86), (1, 76), (0, 64)], float)
SORTIE = np.array([(12, -6.5, 34), (28, -7.5, 27), (41, -9.5, 17), (54, -12.5, 5), (67, -16, -7), (82, -20, -21)], float)
# Des îlots, à l'écart du passage : de quoi porter des fougères au milieu de l'eau.
ILOTS = [(-13, 49, 2.0), (14.5, 60, 2.6), (-19.5, 35, 1.6), (22, 36, 1.7)]

_tab = np.random.default_rng(11).random((64, 64, 64)).astype(np.float32)


def bruit(x, y, z, f, oct=3, graine=0.):
    """Bruit fractal centré sur zéro, à peu près entre -1 et 1."""
    s = np.zeros(np.broadcast(x, y, z).shape, np.float32); a = .5; t = 0
    for k in range(oct):
        c = np.stack([np.broadcast_to(q * f + graine * 7.3 + 13.1 * k + o, s.shape) for q, o in ((x, 1.7), (y, 9.2), (z, 4.4))])
        s += a * map_coordinates(_tab, c.reshape(3, -1), order=1, mode='grid-wrap').reshape(s.shape); t += a; a *= .5; f *= 2.03
    return (s / t - .5) * 2.6


def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)


def smax(a, b, k): return -smin(-a, -b, k)


def ligne2(x, z, P):
    """Distance horizontale à une ligne brisée."""
    d = np.full(np.broadcast(x, z).shape, 1e9, np.float32)
    for (ax, az), (bx, bz) in zip(P, P[1:]):
        vx, vz = bx - ax, bz - az; h = np.clip(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1)
        d = np.minimum(d, np.hypot(x - ax - vx * h, z - az - vz * h))
    return d


def ligne3(x, y, z, P):
    d = np.full(np.broadcast(x, y, z).shape, 1e9, np.float32)
    for a, b in zip(P, P[1:]):
        v = b - a; h = np.clip(((x - a[0]) * v[0] + (y - a[1]) * v[1] + (z - a[2]) * v[2]) / v.dot(v), 0, 1)
        d = np.minimum(d, np.sqrt((x - a[0] - v[0] * h) ** 2 + ((y - a[1] - v[1] * h) * 1.05) ** 2 + (z - a[2] - v[2] * h) ** 2))
    return d


def ellipse(x, y, z, c, r):
    q = np.sqrt(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2)
    return (q - 1) * min(r) * .9


def facade():
    """Avancée de la roche de Pétra, vue de face, tous les demi-mètres : la caverne s'arrête juste devant."""
    brut = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'petra-ouvert.glb')
    subprocess.run(['npx', '--yes', 'gltfpack@1.3', '-i', f'{RACINE}/public/abysse/petra.glb', '-o', brut, '-noq'], check=True, cwd=RACINE)
    bpy.ops.import_scene.gltf(filepath=brut); V, F = [], []
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        b = len(V); V += [o.matrix_world @ v.co for v in o.data.vertices]; F += [[i + b for i in p.vertices] for p in o.data.polygons]
    t = BVHTree.FromPolygons(V, F); vider(); xs, ys = np.arange(-32, 33, .5), np.arange(-1, 32, .5); Z = np.full((len(xs), len(ys)), np.nan)
    for i, x in enumerate(xs):
        for j, y in enumerate(ys):
            h = t.ray_cast(Vector((x, -60, y)), Vector((0, 1, 0)))
            if h[0] is not None: Z[i, j] = -h[0].y
    return Z


def pallier(x, pts):
    """Ligne brisée adoucie."""
    X, Y = zip(*pts); return np.interp(x, X, Y).astype(np.float32)


def champ():
    ax = [np.arange(a, b, PAS, dtype=np.float32) for a, b in ((-74, 90), (-36, 42), (-46, 134))]
    x, y, z = np.meshgrid(*ax, indexing='ij', sparse=True)
    forme = (len(ax[0]), len(ax[1]), len(ax[2])); print('grille', forme)
    X, Y, Z = (np.broadcast_to(q, forme) for q in (x, y, z))
    grand, moyen, petit = bruit(X, Y * .8, Z, .034, 2, 1), bruit(X, Y, Z, .1, 3, 2), bruit(X, Y, Z, .33, 2, 3)
    petit = petit + .42 * bruit(X, Y, Z, .78, 2, 5)
    # Bancs de grès : corniches presque horizontales, qui ondulent, naissent et s'effacent.
    h = Y * .19 + X * .03 + 1.9 * grand + .8 * moyen; banc = np.abs((h % 1) - .5) * 2; banc = np.clip((banc - .25) / .6, 0, 1); banc = banc * banc * (3 - 2 * banc)
    banc = banc * np.clip(.55 + 1.5 * bruit(X, Y * 1.6, Z, .045, 2, 9), 0, 1.25)
    # Dehors : une île posée sur le fond, dont le dôme mince couvre la salle ; la gorge entaille son flanc.
    ampl = 1 + .0042 * np.clip(EAU - y, 0, 40)
    ile = (np.sqrt((x / (58 * ampl)) ** 2 + ((z - 28) / (66 * ampl)) ** 2 + (np.clip(y - EAU, 0, None) / 36) ** 2) - 1) * 52
    dg = np.broadcast_to(ligne2(x, z, GORGE), forme)
    haut = 20 - np.clip(z - 104, 0, 40) * 1.1
    crete = smax(dg - (13.5 + .16 * np.clip(-Y, 0, 40)), (Y - haut) * .8, 6)
    dehors = smin(ile, crete, 9) + grand * 5.5 * np.clip((20 - y) / 20, .15, 1) + moyen * 2.2 + petit * .8 - banc * 1.3
    # Dedans : la voûte, fermée au fond par la façade.
    (cx, cy, cz), (rx, ry, rz) = SALLE
    cav = ellipse(X, Y, Z, SALLE[0], SALLE[1]) + grand * 3.6 + moyen * 2.3 + petit * .75 + banc * 1.7
    F = facade(); F = np.where(np.isnan(F), 4., F); xs, ys = np.arange(-32, 33, .5), np.arange(-1, 32, .5)
    ix = np.clip((ax[0] - xs[0]) / .5, 0, len(xs) - 1); iy = np.clip((ax[1] - ys[0]) / .5, 0, len(ys) - 1)
    from scipy.ndimage import minimum_filter
    F = minimum_filter(F, 5)
    fr = map_coordinates(F, np.stack(np.meshgrid(ix, iy, indexing='ij')).reshape(2, -1), order=1).reshape(forme[0], forme[1], 1)
    bord = np.clip((np.abs(x) - 17.5) / 7, 0, 1); toit = np.clip((y - 23.5) / 4, 0, 1); m = np.maximum(bord, toit); m = m * m * (3 - 2 * m)
    fond = (fr - 1.6) * (1 - m) + (17.5 + 3 * grand + 1.4 * moyen + 1. * banc) * m
    cav = smax(cav, (fond - Z) * .9, .1 + 2.4)
    # Le lac : des rives basses au pied des parois, un fond qui plonge, une marche noyée devant la façade.
    e = (1 - np.sqrt((x / rx) ** 2 + ((z - cz) / rz) ** 2)) * 44
    plan2 = bruit(X[:, :1, :], X[:, :1, :] * 0, Z[:, :1, :], .06, 3, 12); e = e + plan2 * 4.5
    lit = pallier(e, [(-3, 4.4), (0, 2.7), (3.5, 1.7), (6, EAU - .35), (9, -2.6), (15, -8.), (26, -12.5)])
    marche = pallier(z, [(10, -1.6), (18, -2.0), (22, -4.2), (30, -9.), (42, -12.5)])
    k = (1 - np.clip((np.abs(x) - 17) / 8, 0, 1)) * (1 - np.clip((z - 32) / 12, 0, 1)); k = k * k * (3 - 2 * k)
    lit = lit * (1 - k) + marche * k
    for a, b, r in ILOTS:
        d = np.hypot(x - a, z - b) + plan2 * 1.6; lit = np.maximum(lit, np.interp(d, [0, r, r + 1.2, r + 3, r + 7, r + 12], [EAU + 1.5, EAU + .75, EAU - .5, -3.2, -8, -16]).astype(np.float32))
    lac = smax(cav, (lit + moyen * .9 + petit * .35 - Y) * .85, 1.2)
    # La gorge : haute, étroite, polie ; elle se pince vers le ciel, puis passe sous l'arche.
    seuil = pallier(z, [(60, -12), (74, -13.5), (86, -16.5), (98, -22), (112, -29), (124, -36)])
    voute = pallier(z, [(60, -.2), (68, -1.6), (78, -5.), (93, -6.5), (99, -3.5), (105, 40)])
    hg = Y - seuil; onde = 1.5 * np.sin(Y * .27 + Z * .13) + .9 * np.sin(Y * .61 - Z * .21 + 1)
    dgo = ligne2(X + onde * np.clip(hg / 12, 0, 1), Z, GORGE)
    larg = 6.2 + .6 * np.sin(z * .31) - np.clip((hg - 8) / 13, 0, 1) * (2.4 + 1.9 * np.sin(z * .27 + .6)) + np.clip((z - 108) / 14, 0, 1) * 5
    gorge = smax(smax(dgo - larg, (seuil + moyen * .8 - Y) * .85, 2.), smax((Y - voute) * .8, 58 - Z, 1.), 2.2) + moyen * .9 + petit * .4 + banc * .7
    sortie = ligne3(X, Y, Z, SORTIE) - (5.9 + 1.8 * np.clip((X - 50) / 20, 0, 1)) + moyen * 1.3 + petit * .3 + banc * .5
    vide = smin(smin(lac, gorge, 2.5), sortie, 3)
    for i, (T, r) in enumerate(PUITS):
        T = np.array(T, float); px, py, pz = X - T[0], Y - T[1], Z - T[2]; t = px * SOL[0] + py * SOL[1] + pz * SOL[2]
        # La grande ouverture s'évase vers le ciel : d'en bas, on voit les nuages.
        ev = np.clip(Y - 27, 0, 12) * .9 if i == 0 else 0
        d = np.sqrt(np.maximum(px * px + py * py + pz * pz - t * t, 0)) - (r + ev) * (1 + .1 * grand) + moyen * min(r, 9) * .3 + petit * .35
        vide = smin(vide, np.maximum(d, 14 - Y), 1.6)
    return ax, smax(dehors, -vide, 1.2), vide


def carte(ax, roche):
    """Le plan au fond de la mer, un octet tous les 2 m : 0 l'île ; sinon la distance à sa paroi, en huitièmes de mètre."""
    import base64
    from scipy.ndimage import distance_transform_edt as edt
    j = [int(round((h - ax[1][0]) / PAS)) for h in (-31, -27, -22)]
    # La gorge et la salle comptent comme pleines : leur flore est plantée sur la roche même.
    plein = np.max([roche[:, k, :] < 0 for k in j], 0); x, z = np.meshgrid(ax[0], ax[2], indexing='ij')
    plein |= (np.hypot(x / 58, (z - 28) / 66) < 1) | ((ligne2(x, z, GORGE) < 15) & (z < 122))
    d = edt(~plein) * PAS; xs, zs = np.arange(-74, 90, 2), np.arange(-46, 134, 2)
    i, k = np.clip(np.round((xs - ax[0][0]) / PAS).astype(int), 0, len(ax[0]) - 1), np.clip(np.round((zs - ax[2][0]) / PAS).astype(int), 0, len(ax[2]) - 1)
    m = np.where(plein[np.ix_(i, k)], 0, np.clip(d[np.ix_(i, k)] * 8, 1, 255)).astype(np.uint8)
    open(f'{RACINE}/src/scripts/abysse/plan-grotte.ts', 'w').write('/** Produit par scripts/blender/abysse/grotte.py : ne pas modifier à la main. */\n'
        f"export const PLAN = {{ x0: -74, z0: -46, nx: {len(xs)}, nz: {len(zs)}, pas: 2, octets: '{base64.b64encode(m.tobytes()).decode()}' }};\n")


def lisser(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def reduire(o, part, vide):
    """La salle garde plus de détail que la coque, qu'on ne longe que de loin."""
    P = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', P); P = P.reshape(-1, 3); Q = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1)
    p = np.clip(vide(Q) / 5, 0, 1); g = o.vertex_groups.new(name='loin')
    for n in range(11): g.add(np.flatnonzero(np.round(p * 10) == n).tolist(), .25 + .075 * n, 'REPLACE')
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = part; m.vertex_group = 'loin'; m.vertex_group_factor = 1.
    commun._appliquer(o); print(len(o.data.polygons), 'faces gardées')


def construire():
    t = time.time(); vider()
    ax, roche, vide = champ(); print(f'champ {time.time() - t:.0f} s')
    if not LEGER: carte(ax, roche)
    v, f, _, _ = marching_cubes(np.pad(roche, 1, constant_values=2.), 0., spacing=(PAS,) * 3, allow_degenerate=False)
    v += np.array([a[0] - PAS for a in ax])
    # Rien sous le sable ; dehors, rien au-dessus de l'eau : la coque ne se voit que d'en dessous.
    lire = lambda C: lambda q: map_coordinates(C, np.stack([(q[:, i] - ax[i][0]) / PAS for i in range(3)]), order=1, mode='nearest')
    h = v[f][:, :, 1]; dv = lire(vide)(v)[f]; f = f[(h.max(1) > -35) & ~((h.min(1) > EAU + .3) & (dv.min(1) > 3.2))]
    me = bpy.data.meshes.new('grotte'); me.from_pydata(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).tolist(), [], f[:, ::-1].tolist())
    o = bpy.data.objects.new('grotte', me); bpy.context.scene.collection.objects.link(o); me.materials.append(matiere('roche'))
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[q for q in bm.verts if not q.link_faces], context='VERTS')
    # Les miettes détachées par le bruit ne flottent pas dans la caverne.
    vus, lots = set(), []
    for q in bm.verts:
        if q in vus: continue
        pile, lot = [q], []; vus.add(q)
        while pile:
            c = pile.pop(); lot.append(c)
            for e in c.link_edges:
                w = e.other_vert(c)
                if w not in vus: vus.add(w); pile.append(w)
        lots.append(lot)
    lots.sort(key=len); bmesh.ops.delete(bm, geom=[q for l in lots if len(l) < 900 for q in l], context='VERTS')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    n = len(me.polygons); print(f'{n} faces, {len(lots)} morceaux, {time.time() - t:.0f} s')
    reduire(o, min(1, (46000 if LEGER else 128000) / n), lire(vide)); me = o.data
    # Marching cubes : la normale doit regarder l'eau.
    P = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3)
    N = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('normal', N); N = N.reshape(-1, 3)
    G = lambda q: map_coordinates(roche, np.stack([(q[:, 0] - ax[0][0]) / PAS, (q[:, 2] - ax[1][0]) / PAS, (-q[:, 1] - ax[2][0]) / PAS]), order=1, mode='nearest')
    if np.mean(G(P + N * .6) - G(P - N * .6)) < 0: me.flip_normals(); N = -N; print('normales retournées')
    D = map_coordinates(vide, np.stack([(P[:, 0] - ax[0][0]) / PAS, (P[:, 2] - ax[1][0]) / PAS, (-P[:, 1] - ax[2][0]) / PAS]), order=1, mode='nearest')
    dedans = 1 - lisser(1., 4., D)
    couleurs(o, P, N, dedans)
    finir('grotte-leger' if LEGER else 'grotte', angle=70, rayons=36, portee=11., budget=134000, precision=15, sol=False)
    print(f'{time.time() - t:.0f} s')


BANCS = np.array([(.80, .42, .27), (.90, .60, .42), (.72, .32, .21), (.84, .47, .28), (.60, .25, .20), (.92, .66, .47), (.76, .37, .24)])


def couleurs(o, P, N, dedans):
    """Dedans, les bancs de la façade (petra.py, `veines`) ; dehors, un calcaire gris couvert d'algues."""
    me = o.data; b = lambda q: noise.noise(q)
    w = np.array([p[2] * .62 + p[0] * .05 + 1.5 * b(Vector(p) * .09) + .55 * b(Vector(p) * .31 + Vector((3, 7, 1))) for p in P])
    k = np.array([.9 + .22 * b(Vector(p) * .8) for p in P]); i = np.floor(w).astype(int); f = w - i; f = (f * f * (3 - 2 * f))[:, None]
    gres = (BANCS[i % 7] * (1 - f) + BANCS[(i + 1) % 7] * f) * k[:, None]
    gris = np.array([(.40, .38, .34)]) * (k[:, None] * 1.05)
    # Mousse là où le jour entre : autour des puits et sur ce qu'ils éclairent.
    X = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); jour = np.zeros(len(P))
    for T, r in PUITS:
        q = X - np.array(T, float); t = q @ SOL; d = np.sqrt(np.maximum((q * q).sum(1) - t * t, 0)) - r
        jour = np.maximum(jour, (1 - lisser(.5, 6.5, d)) * lisser(12, 25, X[:, 1]) + (1 - lisser(0, 5, d)) * lisser(.2, .9, N[:, 2]) * .7)
    tache = np.array([b(Vector(p) * .45 + Vector((5, 1, 8))) * .5 + .5 for p in P]); mousse = np.clip(jour * lisser(.25, .6, tache) * 1.1, 0, .9)[:, None]
    # Les rives et les corniches verdissent partout où l'on respire ; sous la ligne d'eau, la roche fonce.
    rive = lisser(.25, .8, N[:, 2]) * lisser(EAU, EAU + .5, X[:, 1]) * dedans * lisser(.2, .5, tache) * .9
    mousse = np.maximum(mousse, rive[:, None]) * lisser(EAU - .1, EAU + .5, X[:, 1])[:, None]
    noye = (1 - lisser(EAU - .6, EAU + .35, X[:, 1]))[:, None]; gres = gres * (1 - .3 * noye) + np.array([(.20, .24, .16)]) * .3 * noye
    c = gris * (1 - dedans[:, None]) + gres * dedans[:, None]
    c = c * (1 - mousse) + np.array([(.17, .34, .10)]) * mousse
    a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.concatenate([np.clip(c, 0, 1), np.ones((len(P), 1))], 1).astype(np.float32).ravel())


if __name__ == '__main__':
    construire()
