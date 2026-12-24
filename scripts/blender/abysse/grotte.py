"""La grotte de Pétra : une gorge, une caverne, deux grands puits de lumière et un jardin.

Le massif est un champ de distance creusé (numpy), changé en surface (marching cubes) puis allégé. Repère du site :
x à droite de la façade, y vers le haut, z vers le visiteur ; converti pour Blender à la fin (x, -z, y).
Les puits suivent la direction du soleil du site : leurs faisceaux tombent sur la façade et sur le jardin.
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

PAS = float(os.environ.get('PAS', .5))
LEGER = os.environ.get('LEGER') == '1'
# Soleil du site (0.1, 0.8, 0.59) dans le repère de Pétra (cap = VERS_OUEST + 0.05).
CAP = 1.05
S = np.array([.1, .8, .59]); S /= np.linalg.norm(S)
SOL = np.array([math.cos(CAP) * S[0] - math.sin(CAP) * S[2], S[1], math.sin(CAP) * S[0] + math.cos(CAP) * S[2]])
# Puits : point visé, rayon.
PUITS = [((0, 12, 9), 8.4), ((24, 0, 29), 5.6), ((-21, 0, 37), 2.5)]
GORGE = np.array([(15, 112), (12, 100), (5, 90), (2, 80), (4, 71), (1, 62), (0, 52)], float)
SORTIE = np.array([(26, 8, 17), (38, 8, 13), (48, 7.4, 5), (58, 7, -3), (70, 7, -12)], float)
PILIERS = [(-23, 46, 2.5), (19, 53, 2.9), (-33, 24, 2.2)]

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


def champ():
    ax = [np.arange(a, b, PAS, dtype=np.float32) for a, b in ((-64, 68), (-5, 43), (-36, 112))]
    x, y, z = np.meshgrid(*ax, indexing='ij', sparse=True)
    forme = (len(ax[0]), len(ax[1]), len(ax[2])); print('grille', forme)
    X, Y, Z = (np.broadcast_to(q, forme) for q in (x, y, z))
    grand, moyen, petit = bruit(X, Y * .8, Z, .034, 2, 1), bruit(X, Y, Z, .1, 3, 2), bruit(X, Y, Z, .33, 2, 3)
    petit = petit + .42 * bruit(X, Y, Z, .78, 2, 5)
    # Bancs de grès : corniches presque horizontales, qui ondulent.
    # Elles naissent et s'effacent : par endroits la paroi est nue.
    h = Y * .19 + X * .03 + 1.9 * grand + .8 * moyen; banc = np.abs((h % 1) - .5) * 2; banc = np.clip((banc - .25) / .6, 0, 1); banc = banc * banc * (3 - 2 * banc)
    banc = banc * np.clip(.55 + 1.5 * bruit(X, Y * 1.6, Z, .045, 2, 9), 0, 1.25)
    # Dehors : une île dont le sommet perce la surface, prolongée par la crête de la gorge.
    dg = ligne2(x, z, GORGE); dg = np.broadcast_to(dg, forme)
    ile = ellipse(X, Y, Z, (2, -6, 21), (60, 47, 57))
    haut = 37 - np.clip(Z - 74, 0, 40) * .62
    crete = smax(dg - (19 - .16 * Y - np.clip(Z - 80, 0, 40) * .16), (Y - haut) * .8, 6)
    dehors = smin(ile, crete, 9) + grand * 5.5 + moyen * 2.4 + petit * .8 - banc * 1.3
    # Dedans : la caverne, fermée au fond par la façade.
    cav = ellipse(X, Y, Z, (0, 3, 24), (41, 27.5, 41)) + grand * 4.2 + moyen * 2.4 + petit * .75 + banc * 1.7
    F = facade(); F = np.where(np.isnan(F), 4., F); xs, ys = np.arange(-32, 33, .5), np.arange(-1, 32, .5)
    ix = np.clip((ax[0] - xs[0]) / .5, 0, len(xs) - 1); iy = np.clip((ax[1] - ys[0]) / .5, 0, len(ys) - 1)
    from scipy.ndimage import minimum_filter
    F = minimum_filter(F, 5)
    fr = map_coordinates(F, np.stack(np.meshgrid(ix, iy, indexing='ij')).reshape(2, -1), order=1).reshape(forme[0], forme[1], 1)
    bord = np.clip((np.abs(x) - 17.5) / 7, 0, 1); toit = np.clip((y - 23.5) / 4, 0, 1); m = np.maximum(bord, toit); m = m * m * (3 - 2 * m)
    fond = (fr - 1.6) * (1 - m) + (17.5 + 3 * grand + 1.4 * moyen + 1. * banc) * m
    cav = smax(cav, (fond - Z) * .9, .1 + 2.4)
    # Gorge : haute, étroite, polie par l'eau ; elle se pince vers le ciel et s'ouvre par endroits au soleil.
    onde = 1.5 * np.sin(Y * .27 + Z * .13) + .9 * np.sin(Y * .61 - Z * .21 + 1)
    dgo = ligne2(X + onde * np.clip(Y / 10, 0, 1), Z, GORGE)
    larg = 4.3 + .5 * np.sin(Z * .31) - np.clip((Y - 15) / 11, 0, 1) * (2.0 + 2.3 * np.sin(Z * .27 + .6)) + np.clip((Z - 92) / 14, 0, 1) * 4
    gorge = np.maximum(dgo - larg, 49 - Z) + moyen * .9 + petit * .4 + banc * .7
    sortie = ligne3(X, Y, Z, SORTIE) - (5.8 + 1.6 * np.clip((X - 46) / 14, 0, 1)) + moyen * 1.3 + petit * .3 + banc * .5
    vide = smin(smin(cav, gorge, 2.5), sortie, 3)
    for T, r in PUITS:
        T = np.array(T, float); px, py, pz = X - T[0], Y - T[1], Z - T[2]; t = px * SOL[0] + py * SOL[1] + pz * SOL[2]
        d = np.sqrt(np.maximum(px * px + py * py + pz * pz - t * t, 0)) - r * (1 + .12 * grand) + moyen * r * .16 + petit * .35
        vide = smin(vide, np.maximum(d, 14 - Y), 1.6)
    roche = smax(dehors, -vide, 1.2)
    for a, b, r in PILIERS:
        d = np.hypot(X - a + .8 * np.sin(Y * .2), Z - b) - r - 5 * np.exp(-Y / 2.6) - 6 * np.exp(-np.clip(28 - Y, 0, 60) / 4.5) + moyen * .9 + petit * .3 + banc * .55
        roche = smin(roche, np.maximum(d, (Y - 34)), 2.)
    return ax, roche, vide


def carte(ax, roche, vide):
    """Le plan à hauteur de nage, un octet tous les 2 m : 0 roche ; 1 à 127 dedans, 128 à 255 dehors, en huitièmes de mètre jusqu'à la paroi."""
    import base64
    from scipy.ndimage import distance_transform_edt as edt
    j = [int(round((h - ax[1][0]) / PAS)) for h in (.8, 1.6, 2.6)]
    libre = np.min([roche[:, k, :] for k in j], 0) > 0; creux = libre & (np.min([vide[:, k, :] for k in j], 0) < 0)
    d = edt(libre) * PAS; xs, zs = np.arange(-64, 68, 2), np.arange(-36, 112, 2)
    i, k = np.clip(np.round((xs - ax[0][0]) / PAS).astype(int), 0, len(ax[0]) - 1), np.clip(np.round((zs - ax[2][0]) / PAS).astype(int), 0, len(ax[2]) - 1)
    q = np.clip(d[np.ix_(i, k)] * 8, 1, 127); L, C = libre[np.ix_(i, k)], creux[np.ix_(i, k)]
    m = np.where(L, np.where(C, q, 128 + q), 0).astype(np.uint8)
    open(f'{RACINE}/src/scripts/abysse/plan-grotte.ts', 'w').write('/** Produit par scripts/blender/abysse/grotte.py : ne pas modifier à la main. */\n'
        f"export const PLAN = {{ x0: -64, z0: -36, nx: {len(xs)}, nz: {len(zs)}, pas: 2, octets: '{base64.b64encode(m.tobytes()).decode()}' }};\n")
    for l in range(0, len(zs), 3): print(''.join('#' if not v else '.' if v < 128 else ' ' for v in m[::2, l]))


def lisser(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def construire():
    t = time.time(); vider()
    ax, roche, vide = champ(); print(f'champ {time.time() - t:.0f} s')
    if not LEGER: carte(ax, roche, vide)
    v, f, _, _ = marching_cubes(np.pad(roche, 1, constant_values=2.), 0., spacing=(PAS,) * 3, allow_degenerate=False)
    v += np.array([a[0] - PAS for a in ax])
    # Rien sous le sable, rien au-dessus de l'eau (la surface est à 33 m).
    h = v[f][:, :, 1]; f = f[(h.max(1) > -2.2) & (h.min(1) < 33.4)]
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
    alleger(o, min(1, (46000 if LEGER else 132000) / n)); me = o.data
    # Marching cubes : la normale doit regarder l'eau.
    P = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3)
    N = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('normal', N); N = N.reshape(-1, 3)
    G = lambda q: map_coordinates(roche, np.stack([(q[:, 0] - ax[0][0]) / PAS, (q[:, 2] - ax[1][0]) / PAS, (-q[:, 1] - ax[2][0]) / PAS]), order=1, mode='nearest')
    if np.mean(G(P + N * .6) - G(P - N * .6)) < 0: me.flip_normals(); N = -N; print('normales retournées')
    D = map_coordinates(vide, np.stack([(P[:, 0] - ax[0][0]) / PAS, (P[:, 2] - ax[1][0]) / PAS, (-P[:, 1] - ax[2][0]) / PAS]), order=1, mode='nearest')
    dedans = 1 - lisser(1., 4., D)
    couleurs(o, P, N, dedans)
    finir('grotte-leger' if LEGER else 'grotte', angle=70, rayons=36, portee=11., budget=134000, precision=14)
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
        jour = np.maximum(jour, (1 - lisser(.5, 5.5, d)) * lisser(12, 25, X[:, 1]) + (1 - lisser(0, 4, d)) * lisser(.2, .9, N[:, 2]) * .7)
    tache = np.array([b(Vector(p) * .45 + Vector((5, 1, 8))) * .5 + .5 for p in P]); mousse = np.clip(jour * lisser(.25, .6, tache) * 1.1, 0, .9)[:, None]
    c = gris * (1 - dedans[:, None]) + gres * dedans[:, None]
    c = c * (1 - mousse) + np.array([(.17, .34, .10)]) * mousse
    a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.concatenate([np.clip(c, 0, 1), np.ones((len(P), 1))], 1).astype(np.float32).ravel())


if __name__ == '__main__':
    construire()
