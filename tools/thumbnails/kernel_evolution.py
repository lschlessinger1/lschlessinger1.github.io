# Evolutionary-kernel-search thumbnail, step 2 of 2: training series in navy,
# held-out months as dots, first-generation forecasts in coral, the last
# generation's top 12 in teal with the best model's 95% band.
#   python kernel_evolution.py kernel-evolution.png 200
#   python kernel_evolution.py kernel-evolution-thumbnail.png 100
import json, numpy as np, matplotlib, sys; matplotlib.use('Agg')
import matplotlib.pyplot as plt
r=json.load(open('eks.json')); X=np.array(r['X']); y=np.array(r['y']); n=r['ntr']; C=r['curves']
W,H=7.2,4.86
dpi=int(sys.argv[2]); fig=plt.figure(figsize=(W,H),dpi=dpi); ax=fig.add_axes([0.02,0.04,0.96,0.92]); ax.set_axis_off()
ax.axvspan(X[n-1],X[-1]+0.4,color='#f1f4f8',zorder=0)
lo,hi=y[24:].min()-50,y.max()+60
def cl(a): return np.clip(a,lo,hi)
seen=set()
for s,k in r['hist'][0]:
    if k in C and k not in seen:
        seen.add(k); m=np.array(C[k][0]); ax.plot(X[n-1:],cl(m[n-1:]),color='#e4572e',lw=1.2,alpha=0.4,zorder=2)
seen=set()
fin=[k for s,k in r['hist'][-1][:12] if k in C]
for k in fin:
    if k in seen: continue
    seen.add(k); m=np.array(C[k][0]); ax.plot(X[n-1:],m[n-1:],color='#2f8f83',lw=1.8,alpha=0.7,zorder=3)
m,s=map(np.array,C[fin[0]])
ax.fill_between(X[n-1:],(m-2*s)[n-1:],(m+2*s)[n-1:],color='#2f8f83',alpha=0.15,lw=0,zorder=1)
ax.plot(X[:n],y[:n],color='#14365c',lw=1.8,zorder=5)
ax.scatter(X[n:],y[n:],s=10,color='#14365c',zorder=6)
ax.set_xlim(X[24],X[-1]+0.3); ax.set_ylim(lo,hi)
fig.savefig(sys.argv[1],facecolor='white',dpi=dpi)
