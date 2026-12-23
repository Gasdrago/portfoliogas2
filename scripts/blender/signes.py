"""Masques des signes et texte de l'écran, pour copilote.py : python signes.py <dossier> <police.ttf>"""
import json
import sys

from PIL import Image, ImageDraw, ImageFont

D, POLICE = sys.argv[1:3]
SIGNES = json.load(open(f"{D}/traits.json"))
N = 2048
# Le signe occupe 70 % du masque : il garde de l'air autour de lui.
k = N / 2 * 0.7
for nom, s in SIGNES.items():
    im = Image.new("L", (N, N))
    d = ImageDraw.Draw(im)
    e = s["e"] * k
    for t in s["traits"]:
        p = [(N / 2 + x * k, N / 2 + y * k) for x, y in t]
        d.line(p, 255, round(e), joint="curve")
    im.save(f"{D}/{nom}.png")
im = Image.new("RGB", (2000, 600))
d = ImageDraw.Draw(im)
f = ImageFont.truetype(POLICE, 168)
d.text((110, 40), "Éviter la zone\nencombrée ?", "white", f, spacing=34)
d.text((112, 478), "Arrivée 18:45, trois minutes de plus", "#a8a8a8", ImageFont.truetype(POLICE, 74))
im.save(f"{D}/ecran.png")
