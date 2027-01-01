# python 1-tracer.py mnist.npz traits.npz
# Retrace chaque chiffre de MNIST comme un trait de stylo ordonné : squelette, puis marche le long du squelette.
import numpy as np, sys
from multiprocessing import Pool
from skimage.morphology import skeletonize
from skimage.transform import resize
D=np.load(sys.argv[1]); N=24
V=[(-1,0),(-1,1),(0,1),(1,1),(1,0),(1,-1),(0,-1),(-1,-1)]
def un(im):
    a=resize(im.astype(np.float32)/255,(56,56),order=1); s=skeletonize(a>.42); P=np.argwhere(s)
    if len(P)<4: return None
    S=set(map(tuple,P)); nb=lambda p:[(p[0]+d[0],p[1]+d[1]) for d in V if (p[0]+d[0],p[1]+d[1]) in S]
    bouts=[p for p in S if len(nb(p))==1]
    # On commence en haut, plutôt par un bout de trait.
    dep=min(bouts,key=lambda p:p[0]+.25*p[1]) if bouts else min(S,key=lambda p:p[0]-.3*p[1])
    if min(p[0] for p in S)<dep[0]-14: dep=min(S,key=lambda p:p[0]-.3*p[1])
    reste=set(S); traits=[]
    while reste:
        p=dep; t=[p]; reste.discard(p); d=np.array([0.,-.3] if not bouts else [0.,0.])
        while True:
            c=[q for q in nb(p) if q in reste]
            if not c:
                # Un croisement déjà passé : on saute au plus proche, dans le même élan.
                b=None; bm=9
                for q in reste:
                    e=np.subtract(q,p); n=np.hypot(*e)
                    if n<4.3 and (np.dot(e,d)/(n*(np.hypot(*d)+1e-6)))>.35 and n<bm: b=q; bm=n
                if b is None: break
                q=b
            else: q=max(c,key=lambda q:np.dot(np.subtract(q,p),d)/np.hypot(*np.subtract(q,p)))
            d=.72*d+.28*np.subtract(q,p); p=q; t.append(p); reste.discard(p)
            # Les pixels doubles du squelette ne comptent pas.
        if len(t)>=5: traits.append(t)
        if not reste: break
        fin=t[-1]; f=[q for q in reste if len([r for r in nb(q) if r in reste])<=1] or list(reste); dep=min(f,key=lambda q:q[0]*.6+np.hypot(q[0]-fin[0],q[1]-fin[1])*.4)
    if not traits: return None
    traits=traits[:4]; L=[len(t) for t in traits]; tot=sum(L); out=[]; k=0
    for i,t in enumerate(traits):
        n=max(3,round(N*L[i]/tot)) if i<len(traits)-1 else max(3,N-k)
        n=min(n,N-k-3*(len(traits)-1-i))
        if n<2: break
        t=np.array(t,float); w=np.ones(5)/5; q=np.pad(t,((2,2),(0,0)),'edge'); t=np.stack([np.convolve(q[:,j],w,'valid') for j in(0,1)],1)
        u=np.linspace(0,len(t)-1,n); r=np.stack([np.interp(u,np.arange(len(t)),t[:,j]) for j in(1,0)],1)
        for j in range(n): out.append((*((r[j]+.5)/2-14),0. if j==0 else 1.))
        k+=n
    while len(out)<N: out.append((*out[-1][:2],1.))
    return np.array(out[:N],np.float32)
if __name__=='__main__':
    o={}
    with Pool(4) as p:
        for n in('train','test'):
            r=p.map(un,D['x_'+n],chunksize=300); g=[i for i,x in enumerate(r) if x is not None]
            o['x_'+n]=np.stack([r[i] for i in g]); o['y_'+n]=D['y_'+n][g]; print(n,len(g),'sur',len(r))
    np.savez_compressed(sys.argv[2],**o)
