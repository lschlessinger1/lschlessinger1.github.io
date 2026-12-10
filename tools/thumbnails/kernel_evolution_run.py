# Evolutionary-kernel-search thumbnail, step 1 of 2. Data: 01-airline.mat from
# jamesrobertlloyd/gpss-research (the airline series MS-project uses). Trains on
# 1949-1956 and keeps 1957-1960 held out.
# Small faithful re-run of evolutionary kernel search (MS-project/evalg ideas): GP trees over {SE,RQ,PER,LIN} x {+,*},
# ramped half-and-half init, subtree crossover (leaf prob 0.1), subtree mutation, truncation survivor selection,
# fitness = log marginal likelihood / N, airline passengers (MS-project data/raw/airline).
import numpy as np, scipy.io as sio, random, json, pickle, warnings
from sklearn.gaussian_process import GaussianProcessRegressor as GPR
from sklearn.gaussian_process.kernels import RBF, RationalQuadratic as RQK, ExpSineSquared as PERK, DotProduct as LINK, WhiteKernel, ConstantKernel as C
warnings.filterwarnings('ignore')
random.seed(4); np.random.seed(4)
d=sio.loadmat('01-airline.mat'); Xr=d['X']; yr=d['y'].ravel().astype(float)
ntr=96
xm,xs=Xr[:ntr].mean(),Xr[:ntr].std(); ym,ys=yr[:ntr].mean(),yr[:ntr].std()
X=(Xr-xm)/xs; y=(yr-ym)/ys
B=['SE','RQ','PER','LIN']
def leaf(): return random.choice(B)
def grow(h,full):
    if h==0 or (not full and random.random()<0.4): return leaf()
    return (random.choice('+*'),grow(h-1,full),grow(h-1,full))
def size(t): return 1 if isinstance(t,str) else 1+size(t[1])+size(t[2])
def nodes(t,p=()):
    yield p,t
    if not isinstance(t,str):
        yield from nodes(t[1],p+(1,)); yield from nodes(t[2],p+(2,))
def get(t,p):
    for i in p: t=t[i]
    return t
def put(t,p,s):
    if not p: return s
    l=list(t); l[p[0]]=put(t[p[0]],p[1:],s); return tuple(l)
def pick(t):
    ns=list(nodes(t)); lv=[n for n in ns if isinstance(n[1],str)]; iv=[n for n in ns if not isinstance(n[1],str)]
    return random.choice(lv if (not iv or random.random()<0.1) else iv)[0]
def show(t): return t if isinstance(t,str) else f'({show(t[1])} {"×" if t[0]=="*" else "+"} {show(t[2])})'
def kern(t):
    if isinstance(t,str):
        return {'SE':lambda:C(1.0)*RBF(1.0),'RQ':lambda:C(1.0)*RQK(1.0,1.0),'PER':lambda:C(1.0)*PERK(1.0,1/xs),'LIN':lambda:C(1.0)*LINK(0.5)}[t]()
    a,b=kern(t[1]),kern(t[2]); return a+b if t[0]=='+' else a*b
cache={}
def fit(t):
    k=show(t)
    if k not in cache:
        try:
            g=GPR(kern(t)+WhiteKernel(0.05),n_restarts_optimizer=1,random_state=0).fit(X[:ntr],y[:ntr])
            cache[k]=(g.log_marginal_likelihood_value_/ntr,g)
        except Exception: cache[k]=(-9,None)
    return cache[k]
pop=[grow(1+i%3,i%2==0) for i in range(24)]
hist=[]
for gen in range(11):
    scored=sorted([(fit(t)[0],t) for t in pop],key=lambda z:-z[0])
    hist.append([(s,show(t)) for s,t in scored])
    print(gen,round(scored[0][0],3),show(scored[0][1]),flush=True)
    if gen==10: break
    parents=[t for s,t in scored[:12]]
    kids=[]
    while len(kids)<20:
        a,b=random.sample(parents,2)
        if random.random()<0.6:
            pa,pb=pick(a),pick(b); a=put(a,pa,get(b,pb))
        if random.random()<0.3:
            a=put(a,pick(a),grow(2,False))
        if size(a)<=9: kids.append(a)
    pop=[t for s,t in scored[:4]]+kids[:20]   # elitism + offspring
best_per_gen=[h[0][1] for h in hist]
r_hist=hist
out={'X':Xr.ravel().tolist(),'y':yr.tolist(),'ntr':ntr,'hist':hist,'curves':{}}
keys=set(best_per_gen)|{k for g in (0,3,10) for _,k in r_hist[g]}
for k in keys:
    g=cache[k][1]
    if g is None: continue
    m,s=g.predict(X,return_std=True); out['curves'][k]=[(m*ys+ym).tolist(),(s*ys).tolist()]
json.dump(out,open('eks.json','w'))
