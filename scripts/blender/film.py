"""Plan-séquence d'ouverture : le champ vu du ciel, la descente au ras des
salades, la rencontre du tracteur, l'entrée dans l'objectif de sa caméra.

python film.py <dossier> <largeur> <hauteur> <échantillons> <images> [part/parts]
"""
import os
import sys

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from base import *
from plantes import *
from machines import *

dossier, W, H, SPP, N = sys.argv[1], *map(int, sys.argv[2:6])
part, parts = map(int, sys.argv[6].split("/")) if len(sys.argv) > 6 else (0, 1)
portrait = H > W
os.makedirs(dossier, exist_ok=True)

s = vider()
lumiere(4.6, elev=24, azim=-118, chaud="#ffd39a", ciel=1.0, haut="#6fa3d2", bas="#ffc987", angle=1.6)
s.view_settings.exposure = 0.5

# Planches de trois rangs, passage de roues entre elles
PLANCHE, RANG, PAS = 1.84, 0.41, 0.37
X0, Y0, Y1 = 9, -9, 24
rnd = random.Random(7)
src = [salade(i) for i in range(6)] + [salade(20, True)]
vertes, rouges = [], []
for k in range(-X0, X0 + 1):
    for r in (-1, 0, 1):
        x = k * PLANCHE + r * RANG
        for j in range(int((Y1 - Y0) / PAS)):
            if rnd.random() < 0.012:
                continue
            p = (x + rnd.uniform(-0.02, 0.02), Y0 + j * PAS + (r % 2) * PAS / 2 + rnd.uniform(-0.02, 0.02), 0, rnd.random() * TAU, rnd.uniform(0.92, 1.18))
            (rouges if (k == -2 and r == 1) or (k == 3 and r == 0) or rnd.random() < 0.012 else vertes).append(p)
copies(src[:6], vertes)
copies(src[6:], rouges)

# Sol : bandes fines près de l'axe, plus grossier au loin
bm = bmesh.new()
nx, ny = 360, 560
larg, long = (2 * X0 + 1) * PLANCHE, Y1 - Y0 + 4
g = [[None] * (nx + 1) for _ in range(ny + 1)]
for j in range(ny + 1):
    for i in range(nx + 1):
        u = i / nx * 2 - 1
        x = larg / 2 * (0.25 * u + 0.75 * u**3)
        y = Y0 - 2 + long * j / ny
        d = abs(((x / PLANCHE + 0.5) % 1 - 0.5) * PLANCHE)
        z = -0.02 if d < 0.62 else -0.02 - 0.10 * min(1, (d - 0.62) / 0.16)
        z += noise.fractal(Vector((x * 8, y * 8, 1)), 0.8, 2.1, 3) * 0.022
        # Empreintes de crampons dans les passages
        if d > 0.74:
            z += 0.014 * (math.sin(y * 34 + (1 if x > 0 else -1) * d * 22) > 0.2)
        g[j][i] = bm.verts.new((x, y, z))
for j in range(ny):
    for i in range(nx):
        bm.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
me = bpy.data.meshes.new("champ")
bm.to_mesh(me)
bm.free()
petit = sol(0.2, div=4, couleur=("#2a2019", "#5a4433"))
me.materials.append(petit.data.materials[0])
petit.hide_render = True
objet("champ", me)
fond_plat(400, "#6d7f3f", -0.25, 120)
haie(44, 130, 3)
haie(74, 210, 8, 1, 1.7, k=0.5)

YT = 14.0
tr = tracteur()
tr.rotation_euler = (0, 0, math.pi)
roues = [o for o in tr.children if o.name.startswith(("arr", "av"))]
OBJ = Vector((0, YT - 2.12 - 0.19, 1.92))

# Images clés : (t, position, visée, focale, ouverture)
if portrait:
    CLES = [
        (0.00, (0.2, -1.8, 10.5), (0.2, 1.4, 0), 34, 16),
        (0.10, (0.2, -1.7, 9.4), (0.2, 1.9, 0), 34, 16),
        (0.27, (0.7, -1.2, 3.4), (0.5, 4.6, 0.2), 32, 5.6),
        (0.42, (0.92, 0.4, 0.66), (0.5, 6.5, 0.62), 32, 2.4),
        (0.60, (0.92, 4.4, 0.55), (0.35, 11.0, 1.05), 32, 2.4),
        (0.76, (0.75, 7.2, 1.15), (0.05, 11.7, 1.45), 32, 2.8),
        (0.89, (0.10, 10.4, 1.90), OBJ, 34, 2.8),
        (1.00, OBJ - Vector((0, 0.085, 0)), OBJ, 34, 8),
    ]
else:
    CLES = [
        (0.00, (-1.8, -1.6, 9.6), (-1.0, 1.0, 0), 30, 16),
        (0.10, (-1.75, -1.5, 8.6), (-0.8, 1.5, 0), 30, 16),
        (0.27, (-1.30, -0.9, 3.0), (-0.4, 4.6, 0.1), 31, 5.6),
        (0.42, (-0.92, 0.6, 0.60), (-0.2, 6.5, 0.55), 32, 2.4),
        (0.60, (-0.92, 4.4, 0.50), (0.35, 11.0, 1.05), 32, 2.4),
        (0.76, (-0.80, 7.4, 1.05), (0.25, 11.7, 1.35), 34, 2.8),
        (0.89, (0.05, 10.4, 1.88), OBJ, 38, 2.8),
        (1.00, OBJ - Vector((0, 0.085, 0)), OBJ, 38, 8),
    ]


def hermite(t, vals):
    ts = [k[0] for k in CLES]
    i = max(0, min(len(ts) - 2, next((j for j in range(len(ts) - 1) if t <= ts[j + 1]), len(ts) - 2)))
    h = ts[i + 1] - ts[i]
    u = (t - ts[i]) / h

    def pente(j):
        if j in (0, len(ts) - 1):
            return 0.0
        a = (vals[j] - vals[j - 1]) / (ts[j] - ts[j - 1])
        b = (vals[j + 1] - vals[j]) / (ts[j + 1] - ts[j])
        return 0.0 if a * b <= 0 else 2 * a * b / (a + b)

    return (
        (2 * u**3 - 3 * u**2 + 1) * vals[i] + (u**3 - 2 * u**2 + u) * h * pente(i)
        + (-2 * u**3 + 3 * u**2) * vals[i + 1] + (u**3 - u**2) * h * pente(i + 1)
    )


cam = camera((0, 0, 5), (0, 1, 0), 32, 4)
cam.data.clip_start = 0.004
cam.data.sensor_fit = "VERTICAL" if portrait else "HORIZONTAL"
for f in range(part, N, parts):
    chemin = f"{dossier}/{f:03d}.jpg"
    if os.path.exists(chemin):
        continue
    t = f / (N - 1)
    pos = Vector([hermite(t, [k[1][i] for k in CLES]) for i in range(3)])
    vis = Vector([hermite(t, [k[2][i] for k in CLES]) for i in range(3)])
    d = vis - pos
    cam.location = pos
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = hermite(t, [k[3] for k in CLES])
    cam.data.dof.focus_distance = max(0.03, d.length)
    cam.data.dof.aperture_fstop = hermite(t, [k[4] for k in CLES]) * (1 if d.length > 1 else 1 + 30 * (1 - d.length))
    # Le tracteur roule vers nous puis s'arrête
    av = (1 - min(1, t / 0.86)) ** 2 * 3.2
    tr.location.y = YT + av
    for r in roues:
        r.rotation_euler.x = av / (0.86 if r.name.startswith("arr") else 0.56)
    rendre(chemin, W, H, SPP, qualite=93)
