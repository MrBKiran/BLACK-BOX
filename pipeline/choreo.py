import sys; sys.path.insert(0,'/root/work')
from rig import *
T_END=48.0; T_9MM=47.9903; T_38=47.9915; T_DYE=47.15; T_SHOT=47.45
P=lambda *a: np.array(a,float)
def seg(keys,t):
    """keys sorted by time -> (i,u) """
    if t<=keys[0][0]: return 0,0.
    for i in range(len(keys)-1):
        if t<keys[i+1][0]: return i,(t-keys[i][0])/(keys[i+1][0]-keys[i][0])
    return len(keys)-1,0.
def val(keys,t,e=ease):
    i,u=seg(keys,t); a=np.asarray(keys[i][1],float)
    return a if u==0 else a+(np.asarray(keys[i+1][1],float)-a)*e(u)
def trap(u,r=.16):
    v=1/(1-r); 
    if u<r: return v*u*u/(2*r)
    if u>1-r: return 1-v*(1-u)**2/(2*r)
    return v*(u-r/2)
class Path:
    """keys: (t,x,z,yaw). consecutive different positions = walking"""
    def __init__(s,keys,h=1.62):
        s.k=keys; s.dt=1/120; s.T=np.arange(0,49.2,s.dt); s.X=np.zeros((len(s.T),3))
        groups=[]; 
        for i in range(len(keys)-1):
            mv=np.hypot(keys[i+1][1]-keys[i][1],keys[i+1][2]-keys[i][2])>.05
            if mv and groups and groups[-1][1]==i: groups[-1][1]=i+1
            elif mv: groups.append([i,i+1])
        inG={}
        for g in groups:
            for i in range(g[0],g[1]): inG[i]=g
        for n,t in enumerate(s.T):
            i,u=seg(keys,t); a=keys[i]
            if i==len(keys)-1: s.X[n]=a[1:]; continue
            b=keys[i+1]; yaw=a[3]+(b[3]-a[3])*ease(u)
            if i in inG:      # one speed profile over the whole walk, rounded corners
                g=inG[i]; t0,t1=keys[g[0]][0],keys[g[1]][0]; pts=np.array([[k[1],k[2]] for k in keys[g[0]:g[1]+1]]); d=np.r_[0,np.cumsum(np.hypot(*np.diff(pts,axis=0).T))]; q=trap((t-t0)/(t1-t0))*d[-1]
                p=np.array([np.mean([np.interp(np.clip(q+o,0,d[-1]),d,pts[:,c]) for o in np.linspace(-1,1,9)*min(.35,q,d[-1]-q)]) for c in(0,1)]); s.X[n]=[p[0],p[1],yaw]
            else: s.X[n]=[a[1],a[2],yaw]
        v=np.hypot(np.gradient(s.X[:,0]),np.gradient(s.X[:,1]))/s.dt; w=np.abs(np.gradient(s.X[:,2]))/s.dt
        k=np.ones(37)/37; s.v=np.convolve(v,k,'same'); s.turn=np.convolve(w,k,'same'); s.D=np.cumsum(v+np.where(v<.15,w*.0045,0))*s.dt
    def at(s,t): return np.array([np.interp(t,s.T,s.X[:,c]) for c in range(3)])
    def sp(s,t): return np.interp(t,s.T,s.v),np.interp(t,s.T,s.turn),np.interp(t,s.T,s.D)
class Actor:
    def __init__(s,who,sex,keys,seed=0,fast=False,run=None):
        s.who=who; s.r=Rig(who); s.path=Path(keys); s.sex=sex; s.seed=seed
        s.walk=s.r.clip(f'{sex}_walk_neutral_01'); s.idle=s.r.clip(f'{sex}_idle_breathe_01'); s.idle2=s.r.clip(f'{sex}_idle_neutral_01'); s.run=s.r.clip(f'{sex}_run_neutral_01') if run else None; s.runk=run
        s.strideW=np.ptp(s.walk[1][:,2]); s.strideR=np.ptp(s.run[1][:,2]) if run else 1; s.props={}; s.expr={}
    def samp(s,clip,ph): 
        L,pp,f=clip; n=len(L)-1; x=(ph%1)*n; i=int(x); u=x-i; j=min(i+1,n)
        return np.array([L[i],L[j]]),u,pp[i]*(1-u)+pp[j]*u
    def blend(s,A,B,w):
        if w<=0: return A
        if w>=1: return B
        q0,q1=matq(A),matq(B); q1=np.where((q0*q1).sum(-1,keepdims=True)<0,-q1,q1); q=q0*(1-w)+q1*w; q/=np.linalg.norm(q,axis=-1,keepdims=True); return qmat(q)
    def base(s,t):
        x,z,yaw=s.path.at(t); v,turn,D=s.path.sp(t); (a,u,pi)=s.samp(s.idle2,t/len(s.idle2[0])*30+s.seed*.37); I=s.blend(a[0],a[1],u)
        (a,u,pw)=s.samp(s.walk,D/s.strideW+s.seed*.21); W=s.blend(a[0],a[1],u); yw=pw[1]
        if s.run:
            k=float(val(s.runk,t)[0]); 
            if k>0: (a,u,pr)=s.samp(s.run,D/s.strideR+.1); R=s.blend(a[0],a[1],u); W=s.blend(W,R,k); yw=yw*(1-k)+pr[1]*k
        w=max(ease(v/.55),ease((turn-25)/110)*.55); L=s.blend(I,W,w); y=pi[1]*(1-w)+yw*w
        # root: Bip01 node at identity orientation (yaw), pelvis is child with zero offset -> root pos = pelvis pos
        L[0]=RY(yaw); p=Pose(s.r,L,[x,y,z]); s.yaw=yaw; s.pos=P(x,0,z); s.w=w; p.R=RY(yaw); s.ground(p); return p
    def ground(s,p,floor=0.):
        ys=[p.P[p.i(f'{S} Toe0')][1]-.018 for S in 'LR']+[p.P[p.i(f'{S} Foot')][1]-s.r.ankle for S in 'LR']; p.root[1]-=min(ys)-floor; p.up()
    def W(s,v): return s.pos+RY(s.yaw)@np.asarray(v,float)     # char-local -> world
    def Dv(s,v): return RY(s.yaw)@np.asarray(v,float)
    def lean(s,p,pitch=0,yaw=0,roll=0):
        f,l,u=s.Dv([0,0,1]),s.Dv([1,0,0]),P(0,1,0)
        for b,k in (('Spine1',.45),('Spine2',.55)): p.rotG(b,aa(u,yaw*k)@aa(l,pitch*k)@aa(f,roll*k))
    def hand(s,p,S,keys,t,pole=None,world=False):
        """keys: (t, w, pos, fdir, thumb) char-local (or world if key has 6th item 'w')"""
        i,u=seg(keys,t); a=keys[i]; b=keys[min(i+1,len(keys)-1)]; e=ease(u)
        def g(k): W=len(k)>5; q=k[2]() if callable(k[2]) else k[2]; return (k[1],P(*q) if W else s.W(q),P(*k[3]) if W else s.Dv(k[3]),P(*k[4]) if W else s.Dv(k[4]))
        A,B=g(a),g(b); w=A[0]*(1-e)+B[0]*e
        if w<.01: return
        if A[0]<.01: A=(0,)+B[1:]
        if B[0]<.01: B=(0,)+A[1:]
        F=slerpR(frame(A[2],A[3]),frame(B[2],B[3]),e); pos=A[1]*(1-e)+B[1]*e; p.arm(S,pos,F[:,0],F[:,1],None if pole is None else s.Dv(pole),w)
    def grip(s,p,S,off=(0.088,.0,.030),flip=False):
        """prop frame held in hand: x = finger dir (barrel), y = thumb up. returns pos,R(3x3 cols: right,up,fwd(z))"""
        ih=p.i(f'{S} Hand'); a=s.r.arm[S]; Fh=p.G[ih]@s.r.rest[0][ih].T; f=Fh@a['Fh'][:,0]; th=Fh@a['Fh'][:,1]; pn=Fh@a['palm']; pos=p.P[ih]+f*off[0]+th*off[1]+pn*off[2]
        return pos,np.stack([np.cross(th,f),th,f],1)
    def kneel(s,p,mode,x,z,yaw,tilt=0):
        """mode 'both': sitting on heels a little up; 'lunge'"""
        Rr=RY(yaw); 
        if mode=='both': H=.50; legs={S:((sg*.12,-.93,.35),(sg*.03,.36,-1),(0,-.86,-.50)) for S,sg in(('L',1),('R',-1))}
        elif mode=='lunge': H=.50; legs={'R':((-.10,-.98,.05),(-.02,.36,-1),(0,-.86,-.50)),'L':((.16,-.12,1),(.02,-1,-.18),(.1,0,1))}
        p.L[0]=Rr; p.root=P(x,H,z); p.up()
        if tilt: p.rotG('Spine',aa(Rr@P(1,0,0),tilt))
        for S,(u,v,to) in legs.items(): p.legdir(S,Rr@P(*u),Rr@P(*v),Rr@P(*to))
        SS='LR' if mode=='both' else 'R'
        ys=[p.P[p.i(f'{S} Calf')][1]-.062 for S in SS]+[p.P[p.i(f'{S} Toe0')][1]-.02 for S in SS]; p.root[1]-=min(ys); p.up(); s.yaw=yaw; s.pos=P(x,0,z)
        if mode=='lunge': p.leg('L',s.W((.15,s.r.ankle,.42)),toe=Rr@P(.12,0,1),pole=Rr@P(.15,.2,1))
def mixpose(a,b,w):
    if w<=0: return a
    if w>=1: return b
    q0,q1=matq(a.L),matq(b.L); q1=np.where((q0*q1).sum(-1,keepdims=True)<0,-q1,q1); q=q0*(1-w)+q1*w; q/=np.linalg.norm(q,axis=-1,keepdims=True); return Pose(a.r,qmat(q),a.root*(1-w)+b.root*w)
