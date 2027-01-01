# Range les poids sur huit bits : python 3-exporter.py poids.npz
import numpy as np, base64, sys
Z=np.load(sys.argv[1]); P=[Z[k] for k in Z.files]; e=[]; b=b''
for p in P:
    s=np.abs(p).max()/127; e.append(float('%.6g'%s)); b+=np.round(p/s).astype(np.int8).tobytes()
t=base64.b64encode(b).decode()
open('src/scripts/doute/poids.ts','w').write("/** Poids du réseau, sur huit bits. Appris sur les 60 000 chiffres manuscrits de MNIST, redessinés au stylo. */\nexport const ECHELLES = %s;\nexport const POIDS =\n  '%s';\n"%(str(e),t))

