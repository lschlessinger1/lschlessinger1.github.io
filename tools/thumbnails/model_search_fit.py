# Model-search thumbnail, step 1 of 2: fit every kernel with up to three base
# kernels (SE, RQ, PER, LIN under + and x; 184 models) to Mauna Loa CO2, then run
# Bayesian optimization over them with a squared-exponential "kernel kernel" on
# the Frobenius distance between Gram matrices (as in the NeurIPS 2019 paper).
# Data: 03-mauna2003.mat from jamesrobertlloyd/gpss-research, the file and sha256
# named in MS-project/data/raw/mauna/metadata.toml. Run from a scratch folder
# holding it: pip install scikit-learn scipy matplotlib; python model_search_fit.py
# BO over a compositional kernel space on Mauna Loa CO2 (data from MS-project metadata)
import numpy as np, scipy.io as sio, itertools, json, warnings
from sklearn.gaussian_process import GaussianProcessRegressor as GPR
from sklearn.gaussian_process.kernels import RBF, RationalQuadratic as RQ, ExpSineSquared as PER, DotProduct as LIN, WhiteKernel, ConstantKernel as C
warnings.filterwarnings('ignore')
d=sio.loadmat('03-mauna2003.mat'); X=d['X'][::3]; y=d['y'][::3].ravel()
X=(X-X.mean())/X.std(); y=(y-y.mean())/y.std(); N=len(y)
xstd=d['X'].std()
def base(n):
    return {'SE':lambda:C(1.0)*RBF(1.0),'RQ':lambda:C(1.0)*RQ(1.0,1.0),'PER':lambda:C(1.0)*PER(1.0,1/xstd),'LIN':lambda:C(1.0)*LIN(0.1)}[n]()
B=['SE','RQ','PER','LIN']
# enumerate expressions with up to 3 base kernels (canonical strings)
exprs=set(B)
for a,b in itertools.combinations_with_replacement(B,2):
    for op in '+*': exprs.add(f'({a}{op}{b})')
for e in list(exprs):
    if e in B: continue
    for c in B:
        for op in '+*': exprs.add(f'({e}{op}{c})')
exprs=sorted(exprs); print(len(exprs))
def build(e):
    return eval(e.replace('SE',"base('SE')").replace('RQ',"base('RQ')").replace('PER',"base('PER')").replace('LIN',"base('LIN')"))
import os,pickle
if os.path.exists('fits.pkl'):
    res=pickle.load(open('fits.pkl','rb'))
else:
    res=[]
    for e in exprs:
        k=build(e)+WhiteKernel(0.1)
        best=None
        try:
            g=GPR(k,normalize_y=False,n_restarts_optimizer=2,random_state=0).fit(X,y)
            res.append((e,g.log_marginal_likelihood_value_/N,g.kernel_))
        except Exception as ex: print('fail',e,ex)
    print(len(res))
    import pickle; pickle.dump(res,open('fits.pkl','wb'))
# Frobenius distance between Gram matrices on a probe set (noise excluded)
P=np.linspace(X.min(),X.max(),60)[:,None]
G=[]
for e,ll,k in res:
    K=k.k1(P) ; K=K/np.sqrt((K**2).sum()); G.append(K)
G=np.array(G); n=len(G)
D=np.sqrt(((G[:,None]-G[None])**2).mean(axis=(2,3)))
ll=np.array([r[1] for r in res])
# BO with SE kernel-kernel on Frobenius distance, EI
from scipy.stats import norm
rng=np.random.default_rng(7); ev=list(rng.choice(n,3,replace=False))
ell=np.median(D[D>0])
Kg=np.exp(-D**2/(2*ell**2))
for t in range(15):
    yy=ll[ev]; m=yy.mean(); s=yy.std()+1e-9; z=(yy-m)/s
    Kee=Kg[np.ix_(ev,ev)]+1e-4*np.eye(len(ev)); Ks=Kg[:,ev]
    a=np.linalg.solve(Kee,z); mu=Ks@a; v=np.clip(1-np.einsum('ij,ji->i',Ks,np.linalg.solve(Kee,Ks.T)),1e-12,None); sd=np.sqrt(v)
    imp=mu-z.max(); Z=imp/sd; ei=imp*norm.cdf(Z)+sd*norm.pdf(Z); ei[ev]=-1
    ev.append(int(ei.argmax()))
print('best overall',res[ll.argmax()][0],ll.max()); print('path',[ (res[i][0],round(ll[i],3)) for i in ev])
json.dump({'exprs':[r[0] for r in res],'ll':ll.tolist(),'path':[int(i) for i in ev]},open('boms.json','w'))
