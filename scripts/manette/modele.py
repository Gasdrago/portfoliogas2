"""Manette Comp-AI-gnons en pièces détachées, d'après les planches 28 à 32 du dossier.

Chaque pièce est décrite par un champ de distance : les congés sont propres et les
touches épousent la coque. Repère : x à droite, y en haut, z vers la face avant.

    pip install numpy scikit-image fast-simplification trimesh
    python scripts/manette/modele.py sortie.glb
"""
import sys

import fast_simplification
import numpy as np
import trimesh
from skimage import measure


# ---- Outils -----------------------------------------------------------------
def smax(a, b, k):
    h = np.clip(0.5 - 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h + k * h * (1 - h)


def smin(a, b, k):
    return -smax(-a, -b, k)


def boite2(u, v, l, h, r):
    """Rectangle arrondi, demi-dimensions l et h."""
    a, b = np.abs(u) - l + r, np.abs(v) - h + r
    return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r


def ellipsoide(p, c, r):
    q = (p - np.array(c)) / np.array(r)
    k0 = np.linalg.norm(q, axis=-1)
    k1 = np.linalg.norm(q / np.array(r), axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def boite(p, c, d, r):
    q = np.abs(p - np.array(c)) - np.array(d) + r
    return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r


def cylindre(p, c, axe, rayon, demi, r):
    axe = np.array(axe, float) / np.linalg.norm(axe)
    q = p - np.array(c)
    h = q @ axe
    d = np.linalg.norm(q - h[..., None] * axe, axis=-1)
    a, b = d - rayon + r, np.abs(h) - demi + r
    return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r


def tore(p, c, axe, R, r, aplati=1.0):
    axe = np.array(axe, float) / np.linalg.norm(axe)
    q = p - np.array(c)
    h = q @ axe
    d = np.linalg.norm(q - h[..., None] * axe, axis=-1)
    return np.hypot(d - R, h / aplati) - r


# ---- Volume général ---------------------------------------------------------
BAS = [(-1.12, 0.98), (0.75, 1.08), (1.12, 0.45), (0.95, -1.1), (-0.6, -1.3), (-1.2, -0.7)]
MILIEU = [(-1.04, 0.80), (0.60, 0.88), (0.92, 0.30), (0.78, -0.98), (-0.55, -1.16), (-1.10, -0.62)]
HAUT = [(-0.36, 0.10), (0.20, 0.13), (0.34, 0.0), (0.28, -0.55), (-0.2, -0.66), (-0.44, -0.38)]
Y_MILIEU, Y_HAUT = 0.95, 2.34


def _plans():
    out = []
    for r0, y0, r1, y1 in ((BAS, 0.0, MILIEU, Y_MILIEU), (MILIEU, Y_MILIEU, HAUT, Y_HAUT)):
        for i in range(6):
            a, b, c = r0[i], r0[(i + 1) % 6], r1[i]
            a3, b3 = np.array([a[0], y0, a[1]]), np.array([b[0], y0, b[1]])
            m = (np.array(r1[i]) + np.array(r1[(i + 1) % 6])) / 2
            c3 = np.array([m[0], y1, m[1]])
            n = np.cross(b3 - a3, c3 - a3)
            n /= np.linalg.norm(n)
            if n @ (a3 - np.array([0, 0.8, -0.1])) < 0:
                n = -n
            out.append((n, n @ a3))
    return out


PLANS = _plans()
CREUX = ((1.34, 1.32, 0.02), (0.80, 0.80, 0.76))


def plein(p):
    """Volume avant le creux du pouce."""
    d = p[..., 1] - Y_HAUT
    for n, o in PLANS:
        d = smax(d, p @ n - o, 0.17)
    pied = ellipsoide(p, (0.92, 0.30, 0.42), (0.72, 0.46, 0.78))
    d = smin(d, pied, 0.34)
    return smax(d, -p[..., 1], 0.09)


def corps(p):
    return smax(plein(p), -ellipsoide(p, *CREUX), 0.07)


# ---- Zones posées sur la coque ----------------------------------------------
def zone_touche(i):
    y, z, l, h, a = [(0.69, -0.12, 0.72, 0.215, 0.10), (1.175, -0.20, 0.64, 0.215, 0.10), (1.65, -0.27, 0.52, 0.205, 0.12)][i]

    def f(p, m=0.0):
        u, v = p[..., 2] - z, p[..., 1] - y
        c, s = np.cos(a), np.sin(a)
        return smax(boite2(u * c - v * s, u * s + v * c, l + m, h + m, 0.17 + m), p[..., 0] + 0.12, 0.02)

    return f


def zone_paume(p, m=0.0):
    u, v = p[..., 0] + 0.17, p[..., 1]
    r = 0.50 + m
    haut = np.hypot(u, np.maximum(v - 0.52, 0)) - r
    return np.maximum(np.where(v > 0.52, haut, np.abs(u) - r - (0.52 - v) * 0.16), -(p[..., 2] - 0.72))


def zone_fente(p, m=0.0):
    u = p[..., 0] + 0.045
    return np.maximum(smax(np.abs(u) - 0.115 - m, 1.66 - m - p[..., 1], 0.09), -(p[..., 2] + 0.42 + m))


def zone_temoin(p, m=0.0):
    u, v = (p[..., 0] + 0.09) / 0.115, (p[..., 1] - 1.36) / 0.155
    k = np.hypot(u, v)
    return np.maximum((k - 1) * 0.125 - m, -(p[..., 2] - 0.1))


def bande(p, zone, bas, haut, m=0.0, k=0.05):
    """Matière comprise entre deux décalages de la coque, dans une zone."""
    c = corps(p)
    return smax(smax(c - haut, zone(p, m), k), bas - c, min(k, 0.025))


# ---- Pièces -----------------------------------------------------------------
Y_JOINT = 0.30
AXE_J = np.array([0.80, 0.56, 0.16])
AXE_J = AXE_J / np.linalg.norm(AXE_J)
PIED_J = np.array([0.57, 1.22, 0.05])


def coque(p):
    d = corps(p)
    d = smax(d, -(d + 0.085), 0.02)
    d = smax(d, Y_JOINT + 0.015 - p[..., 1], 0.02)
    d = smax(d, -(ellipsoide(p, *CREUX) - 0.085), 0.012)
    for i in range(3):
        d = smax(d, -zone_touche(i)(p, 0.012), 0.02)
    d = smax(d, -zone_paume(p, 0.012), 0.02)
    d = smax(d, -zone_fente(p, 0.008), 0.016)
    return smax(d, -zone_temoin(p, 0.008), 0.016)


def cuvette(p):
    e = ellipsoide(p, *CREUX)
    d = smax(smax(plein(p) + 0.004, e - 0.075, 0.02), -e, 0.02)
    d = smax(d, Y_JOINT + 0.03 - p[..., 1], 0.02)
    return smax(d, -cylindre(p, PIED_J, AXE_J, 0.12, 0.5, 0.01), 0.02)


def socle(p):
    c = corps(p)
    d = smax(c, p[..., 1] - Y_JOINT, 0.02)
    d = smax(d, -smax(c + 0.10, 0.10 - p[..., 1], 0.03), 0.02)
    levre = smax(smax(smax(c + 0.10, -(c + 0.15), 0.01), p[..., 1] - Y_JOINT - 0.09, 0.02), 0.05 - p[..., 1], 0.01)
    return smax(np.minimum(d, levre), -zone_paume(p, 0.012), 0.02)


def carte(p):
    q = boite2(p[..., 0] + 0.08, p[..., 2] + 0.12, 0.66, 0.72, 0.2)
    q = smax(q, -(np.hypot(p[..., 0] - 0.55, p[..., 2] + 0.85) - 0.2), 0.03)
    for x, z in ((-0.62, 0.45), (0.45, 0.45), (-0.62, -0.7)):
        q = np.maximum(q, 0.05 - np.hypot(p[..., 0] - x, p[..., 2] - z))
    return smax(q, np.abs(p[..., 1] - 0.50) - 0.022, 0.012)


def puces(p):
    d = boite(p, (-0.1, 0.56, -0.1), (0.19, 0.045, 0.19), 0.015)
    for c, s in (
        ((-0.45, 0.55, -0.5), (0.1, 0.03, 0.14)),
        ((0.32, 0.55, 0.18), (0.13, 0.03, 0.08)),
        ((-0.42, 0.55, 0.2), (0.07, 0.03, 0.1)),
        ((0.1, 0.55, -0.6), (0.16, 0.03, 0.06)),
        ((0.38, 0.54, -0.25), (0.05, 0.022, 0.05)),
        ((-0.12, 0.54, 0.34), (0.05, 0.022, 0.035)),
        ((0.02, 0.54, 0.34), (0.05, 0.022, 0.035)),
    ):
        d = np.minimum(d, boite(p, c, s, 0.012))
    return d


def batterie(p):
    return boite(p, (-0.08, 0.80, -0.2), (0.50, 0.125, 0.36), 0.06)


def moteur(p):
    """Moteur à masse excentrée : cylindre et demi-lune."""
    axe = (1, 0, 0)
    d = cylindre(p, (-0.30, 1.12, -0.12), axe, 0.155, 0.24, 0.02)
    d = np.minimum(d, cylindre(p, (0.02, 1.12, -0.12), axe, 0.03, 0.16, 0.005))
    masse = cylindre(p, (0.09, 1.12, -0.12), axe, 0.165, 0.075, 0.012)
    masse = smax(masse, p[..., 1] - 1.145, 0.015)
    return np.minimum(d, masse)


def hautparleur(p):
    axe, c = np.array([0.0, 1.0, 0.0]), np.array([-0.05, 1.42, -0.3])
    d = cylindre(p, c, axe, 0.27, 0.055, 0.02)
    q = p - c
    r = np.hypot(q[..., 0], q[..., 2])
    cone = q[..., 1] - 0.0 - np.clip(r - 0.07, 0, 0.14) * 0.36
    d = smax(d, -np.maximum(r - 0.215, -cone), 0.012)
    d = np.minimum(d, ellipsoide(p, c + axe * 0.0, (0.095, 0.05, 0.095)))
    return np.minimum(d, cylindre(p, c - axe * 0.09, axe, 0.15, 0.05, 0.015))


def _pose(zone_y, zone_z):
    """Point et normale de la coque sur le flanc gauche."""
    x = np.linspace(-1.6, 0, 1601)
    q = np.stack([x, np.full_like(x, zone_y), np.full_like(x, zone_z)], -1)
    i = int(np.argmax(corps(q) < 0))
    return q[i], normale(corps, q[i : i + 1])[0]


def normale(f, q, e=0.004):
    g = np.stack([f(q + np.eye(3)[i] * e) - f(q - np.eye(3)[i] * e) for i in range(3)], -1)
    return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)


def pastille(c, n, r):
    def f(p):
        d = cylindre(p, c, n, r, 0.04, 0.018)
        d = smax(d, -tore(p, c + n * 0.045, n, r * 0.68, 0.016), 0.01)
        return np.minimum(d, cylindre(p, c + n * 0.045, n, r * 0.4, 0.018, 0.01))

    return f


def pieces():
    out = {
        "coque": (coque, 0.0125, 38000),
        "cuvette": (cuvette, 0.0125, 9000),
        "socle": (socle, 0.0125, 15000),
        "carte": (carte, 0.01, 7000),
        "puces": (puces, 0.008, 5000),
        "batterie": (batterie, 0.012, 3000),
        "moteur": (moteur, 0.008, 4500),
        "hautparleur": (hautparleur, 0.008, 6000),
        "fente": (lambda p: bande(p, zone_fente, -0.07, 0.006, 0, 0.03), 0.009, 3500),
        "temoin": (lambda p: bande(p, zone_temoin, -0.09, 0.03, 0, 0.04), 0.006, 4000),
        "liserepaume": (lambda p: smax(smax(bande(p, zone_paume, -0.05, 0.012, 0.0, 0.02), -zone_paume(p, -0.085), 0.02), 0.07 - p[..., 1], 0.02), 0.01, 4000),
        "coussinet": (lambda p: smax(bande(p, zone_paume, 0.016, 0.075, -0.035, 0.06), 0.03 - p[..., 1], 0.05), 0.01, 5000),
    }
    for i in range(3):
        z = zone_touche(i)
        out[f"lisere{i+1}"] = (lambda p, z=z: smax(bande(p, z, -0.05, 0.012, 0.0, 0.02), -z(p, -0.075), 0.02), 0.009, 3500)
        out[f"touche{i+1}"] = (lambda p, z=z: bande(p, z, 0.016, 0.125, -0.03, 0.075), 0.0105, 4500)
    for i, (y, zz) in enumerate(((0.69, -0.12), (1.175, -0.20), (1.65, -0.27))):
        q, n = _pose(y, zz)
        out[f"moteurtouche{i+1}"] = (pastille(q - n * 0.13, n, 0.15), 0.007, 2500)
    q = np.array([-0.17, 0.52, 0.0])
    zs = np.linspace(1.4, 0, 1401)
    ligne = np.stack([np.full_like(zs, q[0]), np.full_like(zs, q[1]), zs], -1)
    k = int(np.argmax(corps(ligne) < 0))
    n = normale(corps, ligne[k : k + 1])[0]
    out["moteurpaume"] = (pastille(ligne[k] - n * 0.14, n, 0.24), 0.008, 6000)

    c = PIED_J + AXE_J * 0.42

    def base(p):
        d = cylindre(p, PIED_J, AXE_J, 0.155, 0.05, 0.03)
        d = np.minimum(d, ellipsoide(p, PIED_J + AXE_J * 0.06, (0.13, 0.13, 0.13)))
        return smin(d, cylindre(p, PIED_J + AXE_J * 0.22, AXE_J, 0.065, 0.2, 0.01), 0.05)

    out["pivot"] = (base, 0.008, 6000)
    out["anneau"] = (lambda p: tore(p, c, AXE_J, 0.235, 0.075, 1.0), 0.009, 3500)
    out["bouchon"] = (
        lambda p: smax(cylindre(p, c, AXE_J, 0.235, 0.07, 0.03), -ellipsoide(p, c + AXE_J * 0.17, (0.22, 0.22, 0.22)), 0.02),
        0.009,
        5000,
    )
    return out


def mailler(f, pas, cible):
    # Boîte englobante grossière, puis grille fine.
    g = np.arange(-2.2, 2.9, 0.06)
    G = np.stack(np.meshgrid(g, g, g, indexing="ij"), -1)
    v = f(G)
    idx = np.argwhere(v < 0.06)
    lo, hi = g[idx.min(0)] - 0.07, g[idx.max(0)] + 0.07
    axes = [np.arange(lo[i], hi[i], pas) for i in range(3)]
    vol = np.concatenate(
        [f(np.stack(np.meshgrid(ax, axes[1], axes[2], indexing="ij"), -1)) for ax in np.array_split(axes[0], 12)], 0
    )
    s, t, _, _ = measure.marching_cubes(vol, 0.0, spacing=(pas,) * 3)
    s += lo
    # Recale les sommets sur la surface exacte.
    for _ in range(3):
        n = normale(f, s, 0.002)
        s = s - n * np.clip(f(s), -pas, pas)[:, None] * 0.7
    if len(t) > cible:
        s, t = fast_simplification.simplify(s.astype(np.float32), t.astype(np.int32), target_reduction=1 - cible / len(t), agg=4)
    s = s.astype(np.float64)
    n = normale(f, s, 0.0035)
    m = trimesh.Trimesh(s, t, vertex_normals=n, process=False)
    if m.volume < 0:
        t = t[:, ::-1]
        m = trimesh.Trimesh(s, t, vertex_normals=n, process=False)
    return m


if __name__ == "__main__":
    scene = trimesh.Scene()
    for nom, (f, pas, cible) in pieces().items():
        m = mailler(f, pas, cible)
        print(f"{nom:15s} {len(m.faces):6d} faces  {np.round(m.bounds.ravel(), 2)}", flush=True)
        scene.add_geometry(m, node_name=nom, geom_name=nom)
    scene.export(sys.argv[1], include_normals=True)
