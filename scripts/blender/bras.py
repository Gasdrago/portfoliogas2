"""Le bras à deux rotules, seul et détouré : python bras.py <image.png> [essai]"""
import sys

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from plage import *

essai = len(sys.argv) > 2
vider()
jour(-0.25, elev=48, azim=-38, soleil=3.8)
a = bras()
c = collier(a)
c.parent = a
c.scale = (0.66,) * 3
c.location.z = -0.178
c.rotation_euler = Matrix(((0, 1, 0), (0, 0, 1), (1, 0, 0))).to_euler()  # le tube suit l'axe y
a.rotation_euler = (math.radians(4), 0, math.radians(-26))
a.location.z = 0.06
camera((0, -1.5, 0.12), (0, 0, 0.026), 120)
rendre(sys.argv[1], *((300, 360) if essai else (900, 1080)), 12 if essai else 48, True)
