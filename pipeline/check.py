# numbers behind "do the bodies move as one": foot slide while planted, sudden joint speeds, hands on props, feet through the floor
import sys,pickle; sys.path.insert(0,'/root/work'); from rig import *
W=sys.argv[1:] or ['voss','ines','dom','theo','wren','pell','maya','leo']
B=['Pelvis','Spine','Spine1','Spine2','Neck','Head','L UpperArm','L Forearm','L Hand','R UpperArm','R Forearm','R Hand','L Thigh','L Calf','R Thigh','R Calf','L Foot','R Foot']
for w in W:
    D=pickle.load(open(f'out/anims/{w}.pkl','rb')); r=Rig(w); T=D['t']; idx=[r.ix[n] for n in D['names']]; n=len(T); G=np.empty((n,r.n,3,3)); Pp=np.empty((n,r.n,3))
    for k in range(n):
        L=r.L0.copy(); L[idx]=qmat(D['q'][k]); G[k],Pp[k]=r.fk(L,D['root'][k])
    dt=np.diff(T); out=[]
    for S in 'LR':
        a=Pp[:,r.ix[f'{S} Foot']]; to=Pp[:,r.ix[f'{S} Toe0']]; low=np.minimum(a[:,1]-r.ankle,to[:,1]-r.rest[1][r.ix[f'{S} Toe0']][1]); fl=(to[:,1]-r.rest[1][r.ix[f'{S} Toe0']][1]<.006); m=fl[1:]&fl[:-1]; sp=np.hypot(np.diff(to[:,0]),np.diff(to[:,2]))/dt; sp=sp*m; worst=np.argsort(-sp)[:3]
        out.append(f'{S} slide mean {sp[m].mean() if m.any() else 0:.3f} worst '+' '.join(f'{sp[i]:.2f}@{T[i]:.1f}' for i in worst)+f' lowest {low.min():.3f}@{T[low.argmin()]:.1f}')
    print(w,'|',' || '.join(out))
    q=[]
    for b in B:
        i=r.ix[b]; R=G[1:,i]@np.swapaxes(G[:-1,i],1,2); ang=np.degrees(np.arccos(np.clip((np.trace(R,axis1=1,axis2=2)-1)/2,-1,1)))/dt; acc=np.abs(np.diff(ang)); 
        for k in np.argsort(-ang)[:40]: q.append((ang[k],T[k],b))
    q.sort(reverse=True); seen=[]; 
    for a,t,b in q:
        if all(abs(t-x[1])>.25 for x in seen): seen.append((a,t,b))
    print('   fastest:',' '.join(f'{b}:{a:.0f}@{t:.1f}' for a,t,b in seen[:12]))
