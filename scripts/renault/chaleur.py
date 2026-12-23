"""Cartes de chaleur de l'habitacle : mêmes zones et mêmes niveaux que les planches
d'analyse, en noir et blanc. Sorties : toucher.webp, regarder.webp."""
import sys

import cv2
import numpy as np

D, S = sys.argv[1:3]
lire = lambda n: cv2.imread(f"{D}/{n}.png")[236:964, 804:1856].astype(np.float32)
A, B = lire("03"), lire("04")
g = lambda i: cv2.cvtColor(i.astype(np.uint8), cv2.COLOR_BGR2GRAY)
h, w = A.shape[:2]
# Les deux photos ne sont pas tout à fait cadrées pareil : recalage sur le bas, sans peinture.
m = np.zeros((h, w), np.uint8)
m[int(h * 0.62):, : int(w * 0.36)] = 255
m[int(h * 0.3):, int(w * 0.72):] = 255
_, M = cv2.findTransformECC(g(A), g(B), np.eye(2, 3, dtype=np.float32), cv2.MOTION_AFFINE, (3, 300, 1e-7), m, 5)
print(M.round(3).tolist())
B = cv2.warpAffine(B, M, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)


def hsv(i):
    x = cv2.cvtColor(i.astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32)
    return x[..., 0] * 2, x[..., 1] / 255, x[..., 2] / 255


yy, xx = np.mgrid[:h, :w] / np.array([h, w]).reshape(2, 1, 1)
sieges = (yy > 0.64) & ~((xx > 0.455) & (xx < 0.65))
portiere = xx > 0.86


def couche(i, bas, haut, niveau, smin):
    t, s, v = hsv(i)
    t = np.where(t > 330, t - 360, t)
    k = ((t >= bas) & (t <= haut) & (s > smin) & (v > 0.2)).astype(np.float32)
    return cv2.GaussianBlur(cv2.morphologyEx(k, cv2.MORPH_CLOSE, np.ones((9, 9))), (0, 0), 2.2), cv2.GaussianBlur(niveau(t), (0, 0), 6)


ka, na = couche(A, -20, 130, lambda t: np.interp(t, [0, 28, 55, 90], [1, 0.62, 0.36, 0.05]).astype(np.float32), 0.62)
ka[sieges | portiere | ((yy > 0.78) & (xx < 0.553))] = 0
kb, nb = couche(B, 165, 275, lambda t: np.interp(t, [180, 195, 225], [0.05, 0.15, 1]).astype(np.float32), 0.42)
kb[(yy > 0.7) & ~((xx > 0.45) & (xx < 0.6))] = 0

# Photo nue : chaque zone peinte est reprise dans l'autre photo.
base = A * (1 - ka[..., None]) + B * ka[..., None]
l = g(base).astype(np.float32) / 255
rvb = lambda c: np.array([int(c[i : i + 2], 16) for i in (5, 3, 1)], np.float32)
a, b, c = rvb("#060606"), rvb("#29292b"), rvb("#8b8b8e")
t = np.clip(l, 0, 1)[..., None]
duo = np.where(t < 0.45, a + (b - a) * (t / 0.45), b + (c - b) * ((t - 0.45) / 0.55))


def poser(k, n):
    """Plus la zone sert, plus elle est claire ; le relief de la photo reste lisible dessous."""
    col = rvb("#5c5c5f") + (rvb("#dedee1") - rvb("#5c5c5f")) * n[..., None]
    lum = 0.72 + 0.34 * t
    return duo * (1 - k[..., None] * 0.92) + col * lum * k[..., None] * 0.92


for nom, k, n in (("toucher", ka, na), ("regarder", kb, nb)):
    i = np.clip(poser(k, n), 0, 255)[30:-26, 14:-50].astype(np.uint8)
    cv2.imwrite(f"{S}/{nom}.png", i)
    cv2.imwrite(f"{S}/{nom}.webp", i, [cv2.IMWRITE_WEBP_QUALITY, 90])
