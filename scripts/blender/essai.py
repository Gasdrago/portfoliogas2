import sys
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from base import *
from plantes import *
from machines import *

quoi, sortie = sys.argv[1], sys.argv[2]
vider()
if quoi == "salade":
    lumiere()
    sol(3, 0.36, 0.03, div=300)
    src = [salade(i) for i in range(5)] + [salade(9, True)]
    copies(src, [(i * 0.36 - 1.08, j * 0.33 - 1, 0, i * 7 + j * 3.1, random.Random(i * 9 + j).uniform(0.9, 1.1)) for i in range(7) for j in range(9)])
    camera((0.25, -1.25, 0.42), (0.05, 0.1, 0.05), 45, 4)
    rendre(sortie, 960, 600, 32)
elif quoi == "tracteur":
    lumiere()
    sol(14, 0.62, 0.05, div=420)
    tracteur()
    camera((3.9, 5.6, 2.3), (0, 0.45, 1.12), 58)
    rendre(sortie, 960, 720, 32)
