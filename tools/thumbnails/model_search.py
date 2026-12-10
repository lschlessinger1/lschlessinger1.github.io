# Model-search thumbnail, step 2 of 2: lay the model space out radially by the
# grammar (empty kernel at the centre, then one, two and three base kernels),
# shade each model by evidence rank and draw the Bayesian optimization path.
#   python model_search.py model-search.png full 200       (Enlarge original)
#   python model_search.py model-search-base.png base 100  (thumbnail; the path
#   is drawn by assets/js/page-motion.js from the geo.json this writes)
import json, numpy as np, matplotlib, sys; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap
r=json.load(open('boms.json')); ex=r['exprs']; ll=np.array(r['ll']); path=r['path']
idx={e:i for i,e in enumerate(ex)}
def parent(e):
    if e in ('SE','RQ','PER','LIN'): return None
    inner=e[1:-1]
    if inner.startswith('('):  # ((..)opC)
        depth=0
        for j,ch in enumerate(inner):
            depth+= ch=='('; depth-= ch==')'
            if depth==0: return inner[:j+1]
    for b in ('PER','LIN','SE','RQ'):
        if inner.startswith(b): return b
level={e:(1 if parent(e) is None else 1+ (1 if parent(parent(e)) is None else 2)) for e in ex}
kids={}
for e in ex: kids.setdefault(parent(e),[]).append(e)
# order leaves: DFS
order=[]
def dfs(e):
    ch=sorted(kids.get(e,[]))
    if level.get(e,0)==3 or not ch: order.append(e); return
    for c in ch: dfs(c)
for b in ['SE','RQ','PER','LIN']: dfs(b)
leaves=[e for e in order]
ang={}
n=len(leaves)
for i,e in enumerate(leaves): ang[e]=2*np.pi*i/n
def setang(e):
    if e in ang and level[e]==3: return ang[e]
    ch=kids.get(e,[])
    if not ch: return ang[e]
    a=[setang(c) for c in ch]; ang[e]=np.mean(a) if level[e]!=3 else ang[e]; return ang[e]
for b in ['SE','RQ','PER','LIN']: setang(b)
R={1:1.0,2:2.05,3:3.2}
pos={e:(1.38*R[level[e]]*np.cos(ang[e]+0.3),R[level[e]]*np.sin(ang[e]+0.3)) for e in ex}
W,H=7.2,4.86
mode=sys.argv[2]; dpi=int(sys.argv[3])
fig=plt.figure(figsize=(W,H),dpi=dpi); ax=fig.add_axes([0,0,1,1]); ax.set_axis_off()
cmap=LinearSegmentedColormap.from_list('c',['#dfe7ef','#8fcfc0','#2f8f83','#14365c'])
from scipy.stats import rankdata
rk=(rankdata(ll)-1)/(len(ll)-1)
norm=lambda v:rk**1.6
for e in ex:
    p=parent(e); a=pos[p] if p else (0,0); b=pos[e]
    ax.plot([a[0],b[0]],[a[1],b[1]],color='#d5dde6',lw=0.6,zorder=1)
ax.scatter([0],[0],s=60,color='#14365c',zorder=3)
xs=np.array([pos[e] for e in ex]); sz=np.array([{1:150,2:70,3:30}[level[e]] for e in ex])
ax.scatter(xs[:,0],xs[:,1],s=sz,c=cmap(norm(ll)),edgecolors='white',linewidths=0.7,zorder=2)
P=np.array([pos[ex[i]] for i in path])
from matplotlib.path import Path as MP
from matplotlib.patches import PathPatch
for k in (range(len(P)-1) if mode=='full' else []):
    a,b=P[k],P[k+1]; c=0.25*(a+b)
    ax.add_patch(PathPatch(MP([a,c,b],[1,3,3]),fill=False,ec='#e4572e',lw=1.1,alpha=0.25+0.6*k/len(P),zorder=3))
if mode=='full': ax.scatter(P[:,0],P[:,1],s=[sz[i]*1.6 for i in path],facecolors='none',edgecolors='#e4572e',linewidths=1.6,zorder=4)
b=path[int(np.argmax(ll[path]))]
if mode=='full': ax.scatter(*pos[ex[b]],marker='*',s=380,color='#ffbf3c',edgecolors='#14365c',linewidths=1.1,zorder=5)
s=3.5; ax.set_ylim(-s,s); ax.set_xlim(-s*W/H,s*W/H)
fig.savefig(sys.argv[1],facecolor='white',dpi=dpi)
xl,yl=ax.get_xlim(),ax.get_ylim()
px=lambda p:[round((p[0]-xl[0])/(xl[1]-xl[0])*720,1),round((yl[1]-p[1])/(yl[1]-yl[0])*486,1)]
geo={'nodes':[{'p':px(P[k]),'r':round(np.sqrt(sz[i]*1.6)/2*100/72,1)} for k,i in enumerate(path)],
     'arcs':[[px(P[k]),px(0.25*(P[k]+P[k+1])),px(P[k+1]),round(0.25+0.6*k/len(P),2)] for k in range(len(P)-1)],
     'best':int(np.argmax(ll[path]))}
json.dump(geo,open('geo.json','w'))
