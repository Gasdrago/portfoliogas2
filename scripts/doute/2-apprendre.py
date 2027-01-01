# Apprend à lire un chiffre, même inachevé, même taché : python 2-apprendre.py traits.npz poids.npz 15 (jax)
import numpy as np, jax, jax.numpy as jnp, time, sys, base64, json
D=np.load(sys.argv[1]); X,Y,Xt,Yt=[D[k] for k in('x_train','y_train','x_test','y_test')]; Y=Y.astype(np.int32); Yt=Yt.astype(np.int32)
rng=np.random.default_rng(3); G=jnp.stack(jnp.meshgrid(jnp.arange(28)-13.5,jnp.arange(28)-13.5,indexing='xy'),-1).reshape(-1,2)
def francais(x,y):
    # Un 1 avec son petit chapeau, un 7 barré : rares dans ce jeu de données, courants ici.
    x=x.copy()
    for i in np.nonzero((y==1)&(rng.random(len(y))<.45))[0]:
        p=x[i,:,:2]; a,b=p[p[:,1].argmin()],p[p[:,1].argmax()]; h=b[1]-a[1]; l=h*rng.uniform(.22,.5); g=np.radians(rng.uniform(32,66)); q=a+np.array([-np.cos(g),np.sin(g)])*l
        t=np.linspace(0,1,7)[:,None]; u=np.linspace(0,1,17)[:,None]; x[i,:,:2]=np.concatenate([q+(a-q)*t,a+(b-a)*u]); x[i,:,2]=1; x[i,0,2]=0
    for i in np.nonzero((y==7)&(rng.random(len(y))<.4))[0]:
        p=x[i,:,:2]; n=19; u=np.linspace(0,23,n); k=np.round(u).astype(int); r=np.empty((24,3),np.float32); r[:n]=x[i][k]; m=p[int(24*rng.uniform(.55,.72))]; l=rng.uniform(2.2,4.2); e=rng.uniform(-.25,.1)
        s=np.linspace(-1,1,5); r[n:,0]=m[0]+s*l; r[n:,1]=m[1]+s*l*e; r[n:,2]=1; r[n,2]=0; x[i]=r
    return x
def rendre(p,l,w,t):
    a,b=p[:-1],p[1:]; n=p.shape[0]-1; av=jnp.clip(t*n-jnp.arange(n),0,1); b=a+(b-a)*av[:,None]; d=b-a; v=(av>0)&(l[1:]>0)
    q=G[:,None]-a[None]; k=jnp.clip((q*d).sum(-1)/jnp.maximum((d*d).sum(-1),1e-5),0,1); e=jnp.sqrt(((q-k[...,None]*d)**2).sum(-1)+1e-9); e=jnp.where(v[None],e,99.).min(1)
    return jnp.clip(.5+w/2-e,0,1)
def melange(k,x):
    k=jax.random.split(k,14); u=lambda i,a,b,s=():jax.random.uniform(k[i],s,minval=a,maxval=b); p=x[:,:2]
    an,sh,sx,sy=u(0,-.24,.24),u(1,-.2,.2),u(2,.82,1.34),u(3,.86,1.3); c,s=jnp.cos(an),jnp.sin(an)
    p=p*jnp.array([sx,sy]); p=p.at[:,0].add(sh*p[:,1]); p=p@jnp.array([[c,s],[-s,c]]); ph=u(4,0,6.28,(4,)); am=u(5,0,.7)
    p=p+am*jnp.stack([jnp.sin(p[:,1]*.33+ph[0])+.5*jnp.sin(p[:,0]*.5+ph[1]),jnp.sin(p[:,0]*.33+ph[2])+.5*jnp.sin(p[:,1]*.5+ph[3])],-1)
    lo,hi=p.min(0),p.max(0); M=12.3; f=jnp.minimum(1,2*M/jnp.maximum(hi-lo,1e-3)).min(); m=(lo+hi)/2; p=(p-m)*f; r=M-(hi-lo)*f/2; p=p+u(6,-1,1,(2,))*r*jnp.array([.75,.75])
    t=u(7,0,1,(2,)); t=jnp.where(t[0]<.5,1.,t[1]); w=u(8,2.1,3.9); im=rendre(p,x[:,2],w,t)
    # Des taches et des petits traits qui ne veulent rien dire : il faut apprendre à les ignorer.
    def tache(k,im,pr):
        a,b,c,d,e=jax.random.split(k,5); q=jax.random.uniform(a,(2,),minval=-12.5,maxval=12.5); g=jax.random.uniform(b,(),maxval=6.28); l=4.5*jax.random.uniform(c)**1.6; f=jax.random.uniform(d,(),minval=-1.2,maxval=1.2)
        z=jnp.stack([q,q+l*.5*jnp.array([jnp.cos(g),jnp.sin(g)]),q+l*.5*jnp.array([jnp.cos(g),jnp.sin(g)])+l*.5*jnp.array([jnp.cos(g+f),jnp.sin(g+f)])])
        return jnp.where(jax.random.uniform(e)<pr,jnp.maximum(im,rendre(z,jnp.array([0.,1.,1.]),w,1.)),im)
    im=tache(k[9],im,.45); im=tache(k[10],im,.2)
    # Et un coup de gomme, parfois.
    q=jax.random.uniform(k[11],(2,),minval=-9,maxval=9); r=u(12,1.2,2.6); trou=jnp.clip(.5+r-jnp.sqrt(((G-q)**2).sum(-1)),0,1); return jnp.where(u(13,0,1)<.15,im*(1-trou),im)
melange=jax.vmap(melange)
C=[(1,16),(16,32),(32,32)]
def init(k):
    k=jax.random.split(k,5); P=[]
    for i,(a,b) in enumerate(C): P+= [jax.random.normal(k[i],(3,3,a,b))*np.sqrt(2/(9*a)),jnp.zeros(b)]
    P+=[jax.random.normal(k[3],(512,64))*np.sqrt(2/512),jnp.zeros(64),jax.random.normal(k[4],(64,10))*.1,jnp.zeros(10)]; return P
def reseau(P,x,cle=None):
    h=x.reshape(-1,28,28,1)
    for i in range(3): h=jax.nn.silu(jax.lax.conv_general_dilated(h,P[2*i],(2,2),[(1,1),(1,1)],dimension_numbers=('NHWC','HWIO','NHWC'))+P[2*i+1])
    h=h.reshape(h.shape[0],-1)
    if cle is not None: h=h*jax.random.bernoulli(cle,.85,h.shape)/.85
    return jax.nn.silu(h@P[6]+P[7])@P[8]+P[9]
B,E=256,int(sys.argv[3]); T=E*len(X)//B
def lr(i): return 2.2e-3*jnp.minimum(1,i/200)*(.5+.5*jnp.cos(jnp.pi*i/T))+1e-5
@jax.jit
def pas(P,m,v,M,i,k,x,y):
    a,b=jax.random.split(k); im=melange(jax.random.split(a,len(x)),x)
    l,g=jax.value_and_grad(lambda P:-jnp.take_along_axis(jax.nn.log_softmax(reseau(P,im,b)),y[:,None],1).mean())(P)
    m=[.9*a+.1*b for a,b in zip(m,g)]; v=[.99*a+.01*b*b for a,b in zip(v,g)]; h=lr(i); P=[p-h*((a/(1-.9**(i+1)))/(jnp.sqrt(b/(1-.99**(i+1)))+1e-8)+.01*p*(p.ndim>1)) for p,a,b in zip(P,m,v)]
    M=[.998*a+.002*b for a,b in zip(M,P)]; return P,m,v,M,l
droit=jax.jit(jax.vmap(lambda x,t:rendre(x[:,:2]*1.12,x[:,2],2.9,t)))
def juger(P,t=1.):
    o=np.concatenate([np.asarray(jax.nn.softmax(reseau(P,droit(Xt[i:i+1000],jnp.full(1000,t))))) for i in range(0,10000,1000)]); return (o.argmax(1)==Yt).mean(),o.max(1).mean()
k=jax.random.PRNGKey(0); P=init(k); m=[jnp.zeros_like(p) for p in P]; v=list(m); M=list(P); i=0; t0=time.time()
for e in range(E):
    Z=francais(X,Y); o=rng.permutation(len(X))
    for j in range(0,len(X)-B+1,B): k,q=jax.random.split(k); s=o[j:j+B]; P,m,v,M,l=pas(P,m,v,M,i,q,Z[s],Y[s]); i+=1
    print(e,round(time.time()-t0),'s perte',round(float(l),3),'juste/confiance entier %.4f %.3f'%juger(M),'à 60%% %.3f %.3f'%juger(M,.6),'à 30%% %.3f %.3f'%juger(M,.3),flush=True)
    np.savez(sys.argv[2],*[np.asarray(p) for p in M])
