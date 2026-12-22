"""La caméra s'habille : le module, la bouée, puis le bras. Suite d'images détourées.

python sunscan.py <dossier> <images> [part/parts] [choix] [essai]
"""
import os
import sys

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from plage import *

dossier, N = sys.argv[1], int(sys.argv[2])
part, parts = map(int, sys.argv[3].split("/")) if len(sys.argv) > 3 else (0, 1)
choix = [int(k) for k in sys.argv[4].split(",")] if len(sys.argv) > 4 else range(part, N, parts)
essai = len(sys.argv) > 5
os.makedirs(dossier, exist_ok=True)
vider()
jour(-0.25, elev=48, azim=-38, soleil=3.8)
c = lambda t, a, b: (lambda u: u * u * (3 - 2 * u))(min(1, max(0, (t - a) / (b - a))))
mix = lambda a, b, u: a + (b - a) * u

tout = vide("tout")
b = bouee(1, camera=False)
cordelette(b)
b.parent = tout
o = oeil(tout)
# Arrière du module : le boîtier noir qui se loge dans la bouée
nr = mat("fut", "#0c0e10", 0.38, 0, 0.3)
cylindre("boitier", 0.044, 0.075, (0, 0.040, 0), nr, o, "y", 96, 0.004)
for k in range(5):
    anneau(0.0445, 0.0016, mat("inox", "#c9cdcd", 0.22, 1), (0, 0.016 + k * 0.012, 0), o)
cylindre("prise", 0.012, 0.03, (0, 0.085, 0), nr, o, "y", 32, 0.002)
a = bras()
a.parent = tout
cam = camera((0, -3, 0), (0, 0, 0), 70)
for f in choix:
    ch = f"{dossier}/{f:03d}.png"
    if os.path.exists(ch):
        continue
    t = f / (N - 1)
    pose, dos, fin = c(t, 0.24, 0.52), c(t, 0.52, 0.72), c(t, 0.80, 1.0)
    # Le module attend devant, la bouée monte derrière lui
    o.location = (0, mix(-0.42, -0.040, c(t, 0.34, 0.54)), 0)
    b.location = (0, 0, mix(-1.5, 0, pose))
    a.rotation_euler = (math.radians(55), 0, 0)
    v = c(t, 0.60, 0.80)
    a.location = (0, mix(1.5, 0.215, v), mix(-1.0, -0.215, v))
    for q in a.children:
        q.hide_render = t < 0.58
    a.scale = (1.35,) * 3
    cap = mix(-38, 18, c(t, 0, 0.50)) + 118 * dos - 100 * fin
    tout.rotation_euler.z = math.radians(cap)
    d = mix(0.52, 2.25, c(t, 0.16, 0.50))
    vis = Vector((0, 0, mix(0, -0.02, pose)))
    if t < 0.5:  # suit le module tant qu'il est seul
        vis += Matrix.Rotation(math.radians(cap), 3, "Z") @ Vector((0, o.location.y * (1 - pose), 0))
    cam.location = vis + Vector((0, -d, d * 0.10))
    cam.rotation_euler = (vis - cam.location).to_track_quat("-Z", "Y").to_euler()
    rendre(ch, *((300, 360) if essai else (900, 1080)), 12 if essai else 28, True)
