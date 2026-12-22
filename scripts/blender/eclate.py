"""La bouée-caméra en studio : elle s'ouvre, le module optique se démonte, puis tout se referme.

python eclate.py <dossier> <images> <l|p> [part/parts] [choix] [essai]
ECHELLE=1.6 dans l'environnement agrandit l'image. Suite d'images détourées, plus reperes-<format>.json : la position à l'écran de chaque
pièce, image par image, pour que les légendes de la page la suivent.
"""
import json
import os
import sys

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from sunscan import *
from bpy_extras.object_utils import world_to_camera_view

dossier, N, forme = sys.argv[1], int(sys.argv[2]), sys.argv[3]
part, parts = map(int, sys.argv[4].split("/")) if len(sys.argv) > 4 else (0, 1)
choix = [int(k) for k in sys.argv[5].split(",")] if len(sys.argv) > 5 else range(part, N, parts)
essai = len(sys.argv) > 6
os.makedirs(dossier, exist_ok=True)
# ---- Scène ------------------------------------------------------------------------------
w = bpy.data.worlds.new("studio")
s.world = w
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = rgb("#c9d6f2")
w.node_tree.nodes["Background"].inputs[1].default_value = 0.42
studio = vide("studio")
for l in (surface((1.6, -1.5, 1.9), 1.4, 1.4, 62), surface((2.6, 0.7, 0.1), 0.5, 2.4, 34), surface((-1.7, -1.7, 0.3), 0.5, 2.2, 24), surface((0.2, 0.6, 2.4), 2.2, 0.5, 30, "#dfe8ff"), surface((0.7, -1.2, -2.0), 1.6, 0.8, 9, "#ffd9c4")):
    l.parent = studio

tout = vide("tout")
avant, arriere = coques(tout)
opt = vide("optique", tout)
opt.scale = (ECH,) * 3
P = module(opt)
base_y = {k: v.location.y for k, v in P.items()}
# Écartement de chaque pièce le long de l'axe, éclaté complet (m, avant l'échelle)
ECART = dict(bague=-0.238, joint=-0.203, vitre=-0.168, fut=-0.112, l1=-0.050, l2=-0.010, iris=0.030, l3=0.068, capteur=0.114, boitier=0.178)
if forme == "p":
    ECART = {k: v * 0.92 for k, v in ECART.items()}
RAYON = dict(bague=0.0645, joint=0.0505, vitre=0.046, fut=0.044, l1=0.0313, l2=0.0263, iris=0.0285, l3=0.0253, capteur=0.0365, boitier=0.0465)
cam = camera((0, -3, 0), (0, 0, 0), 85)
cam.data.sensor_fit = "HORIZONTAL"
W, H = (1600, 1000) if forme == "l" else (900, 1350)
c = lambda t, a, b: (lambda u: u * u * (3 - 2 * u))(min(1, max(0, (t - a) / (b - a))))
mix = lambda a, b, u: a + (b - a) * u
reperes = []

for f in range(N):
    t = f / (N - 1)
    ouvre = c(t, 0.16, 0.36) * (1 - c(t, 0.76, 0.93))
    demonte = c(t, 0.28, 0.50) * (1 - c(t, 0.70, 0.86))
    large = 1 - c(t, 0.20, 0.44) * (1 - c(t, 0.72, 0.94))
    # Angle de vue : 0 = de face ; la bouée arrive de trois quarts et finit de face
    cap = mix(-34, 24, c(t, 0.0, 0.18)) if t < 0.18 else mix(24, 58, c(t, 0.18, 0.40))
    cap = mix(cap + 7 * c(t, 0.42, 0.74), -14, c(t, 0.74, 1.0))
    haut = mix(0.10, 0.26, ouvre)
    avant.location.y = -mix(0, 0.62, ouvre)
    arriere.location.y = mix(0, 0.62, ouvre)
    for i, (k, o) in enumerate(P.items()):
        o.location.y = base_y[k] + ECART[k] * demonte
    # Les vis sortent un peu plus que la bague
    for v in P["bague"].children:
        if v.name.startswith("vis"):
            v.location.y = -0.030 * demonte
    if forme == "l":
        d = mix(1.62, 3.55, large)
        roulis = 0
    else:
        d = mix(1.22, 1.95, large)
        roulis = 78 * c(t, 0.22, 0.44) * (1 - c(t, 0.74, 0.92))
    a = math.radians(cap)
    vis = Vector((0, mix(0, -0.070, demonte), 0))
    cam.location = vis + Vector((math.sin(a) * d, -math.cos(a) * d, d * haut))
    cam.rotation_euler = ((vis - cam.location).to_track_quat("-Z", "Y").to_matrix().to_4x4() @ Matrix.Rotation(math.radians(-roulis), 4, "Z")).to_euler()
    studio.rotation_euler.z = a * 0.55 - 0.3
    s.render.resolution_x, s.render.resolution_y = W, H
    bpy.context.view_layer.update()
    r = {}
    for k, o in P.items():
        y = {"bague": -0.050, "joint": -0.0445, "vitre": -0.0435, "fut": -0.0230, "capteur": 0, "boitier": 0.014}.get(k, 0)
        m = o.matrix_world
        for bout, z in (("h", 1), ("b", -1)):
            v = world_to_camera_view(s, cam, m @ Vector((0, y, z * RAYON[k])))
            r[k + "-" + bout] = [round(v.x, 4), round(1 - v.y, 4)]
    reperes.append(r)
    ch = f"{dossier}/{f:03d}.png"
    if f in choix and not os.path.exists(ch):
        k = float(os.environ.get("ECHELLE", 0.5 if essai else 1))
        rendre(ch, int(W * k), int(H * k), 40 if essai else 72, True)
json.dump(reperes, open(f"{dossier}/reperes-{forme}.json", "w"))
