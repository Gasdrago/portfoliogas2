"""Ouverture Mobotix : l'image de la caméra recule, tourne, et découvre la bouée au poste du sauveteur.

python veille.py <dossier> <largeur> <hauteur> <échantillons> <images> [part/parts] [images choisies]
"""
import os
import sys

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from plage import *

dossier, W, H, SPP, N = sys.argv[1], *map(int, sys.argv[2:6])
part, parts = map(int, sys.argv[6].split("/")) if len(sys.argv) > 6 else (0, 1)
choix = [int(k) for k in sys.argv[7].split(",")] if len(sys.argv) > 7 else range(part, N, parts)
os.makedirs(dossier, exist_ok=True)
vider()
jour()
plage()
poste()

# (t, position, visée, focale)
if H > W:
    CLES = [
        (0.00, (0.68, -5.0, 3.36), (4.2, 14.0, 0.0), 26),
        (0.12, (0.68, -5.04, 3.38), (4.2, 14.0, 0.0), 26),
        (0.40, (1.45, -7.3, 4.0), (1.3, 3.0, 1.5), 26),
        (0.62, (4.3, -6.3, 3.75), (0.3, -5.1, 3.05), 27),
        (0.82, (4.3, -4.7, 3.55), (0.20, -5.55, 2.85), 30),
        (1.00, (3.75, -4.30, 3.50), (0.26, -5.50, 2.80), 31),
    ]
else:
    CLES = [
        (0.00, (0.68, -5.0, 3.36), (4.2, 14.0, 0.2), 24),
        (0.12, (0.68, -5.04, 3.38), (4.2, 14.0, 0.2), 24),
        (0.40, (1.40, -6.9, 3.90), (1.2, 3.0, 2.0), 26),
        (0.62, (3.7, -6.2, 3.60), (-0.1, -4.9, 3.05), 29),
        (0.82, (3.4, -4.7, 3.45), (-0.15, -5.55, 3.10), 32),
        (1.00, (2.85, -4.40, 3.42), (-0.10, -5.50, 3.12), 32),
    ]


def hermite(t, vals):
    ts = [k[0] for k in CLES]
    i = next((j for j in range(len(ts) - 1) if t <= ts[j + 1]), len(ts) - 2)
    h = ts[i + 1] - ts[i]
    u = (t - ts[i]) / h

    def pente(j):
        if j in (0, len(ts) - 1):
            return 0.0
        a = (vals[j] - vals[j - 1]) / (ts[j] - ts[j - 1])
        b = (vals[j + 1] - vals[j]) / (ts[j + 1] - ts[j])
        return 0.0 if a * b <= 0 else 2 * a * b / (a + b)

    return (2 * u**3 - 3 * u**2 + 1) * vals[i] + (u**3 - 2 * u**2 + u) * h * pente(i) + (-2 * u**3 + 3 * u**2) * vals[i + 1] + (u**3 - u**2) * h * pente(i + 1)


cam = camera((0, 0, 5), (0, 1, 0), 30)
cam.data.clip_start = 0.01
cam.data.sensor_fit = "VERTICAL" if H > W else "HORIZONTAL"
for f in choix:
    chemin = f"{dossier}/{f:03d}.jpg"
    if os.path.exists(chemin):
        continue
    t = f / (N - 1)
    # Les visées sont interpolées en direction : un demi-tour ne passe pas par la bouée
    pos = Vector([hermite(t, [k[1][i] for k in CLES]) for i in range(3)])
    dirs = [(Vector(k[2]) - Vector(k[1])).normalized() for k in CLES]
    caps = [math.atan2(d.x, d.y) for d in dirs]
    for i in range(1, len(caps)):
        while caps[i] - caps[i - 1] > math.pi:
            caps[i] -= TAU
        while caps[i] - caps[i - 1] < -math.pi:
            caps[i] += TAU
    cap, site = hermite(t, caps), hermite(t, [math.asin(d.z) for d in dirs])
    d = Vector((math.sin(cap) * math.cos(site), math.cos(cap) * math.cos(site), math.sin(site)))
    cam.location = pos
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = hermite(t, [k[3] for k in CLES])
    rendre(chemin, W, H, SPP, qualite=92)
