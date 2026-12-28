import sys; sys.path.insert(0,'/root/work')
from rig import *
from scipy.ndimage import gaussian_filter1d as gauss, maximum_filter1d as maxf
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
def e_(keys,t): return float(val([(k,[v]) for k,v in keys],t)[0])
def jit(t,seed,f=5.0):
    """smooth shiver, about -1..1"""
    return (np.sin(2*np.pi*f*t+seed*1.7)+.7*np.sin(2*np.pi*f*.63*t+seed*3.1)+.5*np.sin(2*np.pi*f*.31*t+seed*5.3))/2.2
def wrap(d): return (d+180)%360-180
def trap(u,r):
    v=1/(1-r)
    if u<r: return v*u*u/(2*r)
    if u>1-r: return 1-v*(1-u)**2/(2*r)
    return v*(u-r/2)
class Path:
    """keys: (t,x,z,yaw[,'f']). Consecutive different positions are a walk: the body turns to where it is going, unless the key says 'f' (keep facing the given way, to back off or sidestep)."""
    def __init__(s,keys):
        s.k=keys; s.dt=1/120; s.T=np.arange(-.5,49.6,s.dt); n=len(s.T); s.X=np.zeros((n,3)); face=np.zeros(n); groups=[]
        for i in range(len(keys)-1):
            mv=np.hypot(keys[i+1][1]-keys[i][1],keys[i+1][2]-keys[i][2])>.05
            if mv and groups and groups[-1][1]==i: groups[-1][1]=i+1
            elif mv: groups.append([i,i+1])
        inG={i:g for g in groups for i in range(g[0],g[1])}; cum={}
        for g in groups:
            pts=np.array([[k[1],k[2]] for k in keys[g[0]:g[1]+1]],float); cum[g[0]]=(pts,np.r_[0,np.cumsum(np.hypot(*np.diff(pts,axis=0).T))])
        yk=[float(keys[0][3])]
        for k in keys[1:]: yk.append(yk[-1]+wrap(k[3]-yk[-1]))
        yk=np.array(yk); keys=s.k=[(k[0],k[1],k[2],y)+tuple(k[4:]) for k,y in zip(keys,yk)]
        for m,t in enumerate(s.T):
            i,u=seg(keys,t); a=keys[i]
            if i==len(keys)-1 or (i==0 and t<=keys[0][0]): s.X[m]=a[1:4]; continue
            b=keys[i+1]; s.X[m,2]=yk[i]+(yk[i+1]-yk[i])*ease(u)
            if i in inG:
                g=inG[i]; t0,t1=keys[g[0]][0],keys[g[1]][0]; pts,d=cum[g[0]]; q=trap((t-t0)/(t1-t0),np.clip((.38+.24*d[-1]/(t1-t0))/(t1-t0),.1,.42))*d[-1]
                r=min(.38,q,d[-1]-q); s.X[m,:2]=[np.mean(np.interp(np.clip(q+np.linspace(-1,1,9)*r,0,d[-1]),d,pts[:,c])) for c in(0,1)]; face[m]=1 if len(a)>4 else 0
            else: s.X[m,:2]=a[1],a[2]
        vx,vz=(gauss(np.gradient(s.X[:,c])/s.dt,5) for c in(0,1)); v=np.hypot(vx,vz)
        # turn into the walk
        dirn=np.degrees(np.arctan2(vx,vz)); w=np.clip((v-.12)/.45,0,1); w=w*w*(3-2*w)*(1-face); s.X[:,2]=s.X[:,2]+wrap(dirn-s.X[:,2])*w
        y=np.degrees(np.unwrap(np.radians(s.X[:,2]))); s.X[:,2]=gauss(y,13); s.v=gauss(v,8); s.vx,s.vz=vx,vz; s.w=gauss(np.gradient(s.X[:,2])/s.dt,8)
    def at(s,t): return np.array([np.interp(t,s.T,s.X[:,c]) for c in range(3)])
    def sp(s,t): return np.interp(t,s.T,s.v)
class Steps:
    """Footsteps planned from the path. A foot that carries weight does not move; the other one swings to where the body will be."""
    def __init__(s,path,rig,wide=.13,toe=9,stag=0.,manual=(),until=99,first=None):
        s.p=path; s.r=rig; s.wide=wide; s.toe=toe; s.stag=stag; T=path.T; v,w=path.v,np.abs(path.w)
        rate=np.maximum(v/(.30+.35*np.minimum(v,1.45)+.22*np.maximum(v-1.45,0)),w/48); act=rate>.14; act[T>until]=False; segs=[]; i=0
        while i<len(T):
            if act[i]:
                j=i
                while j<len(T)-1 and act[j+1]: j+=1
                if segs and T[i]-T[segs[-1][1]]<.22: segs[-1][1]=j
                else: segs.append([i,j])
                i=j+1
            else: i+=1
        s.st={'L':[],'R':[]}; cur={S:s.home(S,-.4) for S in 'LR'}; last={S:-9. for S in 'LR'}; land={S:-9. for S in 'LR'}; s.phi=[]; steps=[]
        for a,b in segs:
            E=np.r_[0,np.cumsum(rate[a:b])*path.dt]; 
            if E[-1]<.42: continue
            N=max(2,int(round(E[-1]+.55))); ph=E/E[-1]*N; tt=T[a:b+1]; tm=lambda x: float(np.interp(np.clip(x,0,N),ph,tt)); dy=path.X[b,2]-path.X[a,2]; te=T[b]+.12
            h={S:s.home(S,tm(.9)) for S in 'LR'}; far={S:np.hypot(*(h[S][0]-cur[S][0])[[0,2]]) for S in 'LR'}
            S0='L' if dy>0 else 'R'
            if np.hypot(*(path.X[b,:2]-path.X[a,:2]))>.25 and abs(dy)<50: S0=max('LR',key=lambda S: far[S]); q=RY(-path.X[a,2])@P(path.X[b,0]-path.X[a,0],0,path.X[b,1]-path.X[a,1]); S0=S0 if abs(q[0])<abs(q[2])*1.2 else 'L' if q[0]>0 else 'R'
            for k in range(N):
                S=S0 if k%2==0 else ('R' if S0=='L' else 'L'); vk=np.interp(tm(k+.5),T,v); ds=np.clip(.40-.16*vk,0,.4) if vk<1.8 else .11-(vk-1.8)*.8
                t0,t1=tm(k+ds/2),tm(k+1-ds/2)
                if t1-t0>.52: t0,t1=(t1-.52,t1) if k==0 else (t0,t0+.52) if k==N-1 else ((t0+t1)/2-.26,(t0+t1)/2+.26)
                if t1-t0<.2: m=(t0+t1)/2; t0,t1=m-.1,m+.1
                t0=max(t0,land[S]+.06); t1=max(t1,t0+.16); tgt=s.home(S,te if k>=N-2 else tm(k+1.5)); alt=s.home(S,tm(k+1.6)); tgt=alt if k==N-2 and np.hypot(*(tgt[0]-alt[0])[[0,2]])>.24 else tgt; steps.append([S,t0,t1,tgt]); land[S]=t1; cur[S]=tgt
            s.phi.append((tt,ph,S0))
        for S,t0,t1,x,z,yw in manual: steps.append([S,t0,t1,(P(x,0,z),yw)])
        cur={S:s.home(S,-.4) for S in 'LR'}; ln={S:-9. for S in 'LR'}; s.plan={'L':[],'R':[]}   # stance list: (t_land,t_lift,pos,yaw,theta_heel_in,theta_toe_out)
        for S in 'LR':
            m=[x for x in steps if x[0]==S]; m.sort(key=lambda x:x[1]); A=cur[S]; tl=-9.; thh=0.
            for _,t0,t1,B in m:
                d=B[0]-A[0]; dist=np.hypot(d[0],d[2]); f=np.dot(d,RY(A[1])@P(0,0,1)); tht=min(46,62*max(0,f))+min(14,30*(dist-max(0,f))) if dist>.02 else 6
                s.plan[S].append((tl,t0,A[0],A[1],thh,tht)); A=B; tl=t1; thh=np.clip(26*f,-12,19)
            s.plan[S].append((tl,99.,A[0],A[1],thh,0.))
        s.steps=sorted(steps,key=lambda x:x[1])
    def home(s,S,t):
        x,z,y=s.p.at(t); v=s.p.sp(t); k=min(1,v/.9); sg=1 if S=='L' else -1; wd,to,sta=(f(t) if callable(f) else f for f in(s.wide,s.toe,s.stag))
        wd=wd*(1-k)+.072*k; to=to*(1-k)+5*k; R=RY(y); return P(x,0,z)+R@P(sg*wd,0,sta*sg*(1-k)-.02),y+sg*to
    def foot(s,S,t):
        """ankle position, foot yaw, pitch (+ = heel up), planted?"""
        r=s.r; b=r.leg[S]['toe']; an=r.ankle; ball=lambda A,y: A+RY(y)@P(0,0,b[2]); 
        def piv(A,y,p):
            R=RY(y)@aa([1,0,0],p); return (ball(A,y)+P(0,an+b[1],0)+R@(-np.array([0,b[1],b[2]]))) if p>=0 else (A+RY(y)@P(0,0,-.055)+R@P(0,an,.055))
        L=s.plan[S]
        for i,(tl,to,A,y,h,th) in enumerate(L):
            if t<=to:
                if t>=tl or i==0:
                    D=to-tl; dl=min(.11,D*.3); dr=min(.30,D*.42); pt=0.
                    if t-tl<dl: pt=-h*(1-ease((t-tl)/dl))
                    elif to-t<dr: u=1-(to-t)/dr; pt=th*u*u*(1.3-.3*u)
                    return piv(A,y,pt),y,pt,True
                tl0,to0,A0,y0,_,th0=L[i-1]; u=(t-to0)/(tl-to0); a,c=piv(A0,y0,th0),piv(A,y,-h); e=.30*u+.70*ease(u); d=np.hypot(*(c-a)[[0,2]]); q=a+(c-a)*e; q[1]=a[1]*(1-ease(u*1.25))+c[1]*ease(u*1.25)+(.022+.055*min(d,1.4))*np.sin(np.pi*min(1,u))**1.2
                pt=th0*(1-ease(u/.62))-h*ease((u-.55)/.45); c_,s_=np.cos(np.radians(pt)),np.sin(np.radians(pt)); toe=q[1]+b[1]*c_-b[2]*s_; hl=q[1]-an*c_-.055*-s_; q[1]+=max(0,(an+b[1])+.016*np.sin(np.pi*u)-toe,.012*np.sin(np.pi*u)-hl); return q,y0+wrap(y-y0)*ease(u),pt,False
class Actor:
    def __init__(s,who,sex,keys,seed=0,idle=None,gait=None,run=None,drop=0.,wide=.13,toe=9,stag=0.,manual=(),until=99,swing=1.):
        s.who=who; s.r=Rig(who); s.path=Path(keys); s.sex=sex; s.seed=seed; s.drop=drop if callable(drop) else (lambda t:drop); s.swing=swing
        s.gait=s.r.clip(gait or f'{sex}_walk_fast_01'); s.runc=s.r.clip(f'{sex}_run_slow_01'); s.idle=s.r.clip(idle or f'{sex}_idle_neutral_01'); s.steps=Steps(s.path,s.r,wide,toe,stag,manual,until); s.props={}; s.expr={}
        T=s.path.T; n=len(T); s.w=np.zeros(n); s.c=np.zeros(n); s.cr=np.zeros(n); v=s.path.v
        def strike(c):
            L,pp,_=c; z=np.array([[ (lambda P_: P_[s.r.ix[f'{S} Foot']][2]-pp[k][2])(s.r.fk(L[k],pp[k])[1]) for S in 'LR'] for k in range(len(L))]); return dict(L=z[:,0].argmax()/len(L)+.03,R=z[:,1].argmax()/len(L)+.03)
        g,ru=strike(s.gait),strike(s.runc)
        for tt,ph,S0 in s.steps.phi:
            m=(T>=tt[0]-.2)&(T<=tt[-1]+.2); f=np.interp(T[m],tt,ph); s.c[m]=g[S0]+(f-1)/2; s.cr[m]=ru[S0]+(f-1)/2; s.w[m]=np.clip(v[m]/.75,0,1)
        s.w=s.w*s.w*(3-2*s.w); k=np.clip((v-1.75)/.5,0,1); s.wr=k*k*(3-2*k)
        # sideways weight shift and hip height that both legs can reach
        s.sway=np.zeros(n)
        for S,t0,t1,B in s.steps.steps: u=np.clip((T-t0+.08)/(t1-t0+.16),0,1); s.sway+=np.sin(np.pi*u)*(.030 if S=='R' else -.030)
        cy=lambda c,ph: np.interp(np.mod(ph,1)*(len(c[1])-1),np.arange(len(c[1])),c[1][:,1])
        gy=cy(s.gait,s.c)*(1-s.wr)+cy(s.runc,s.cr)*s.wr; iy=cy(s.idle,T/(len(s.idle[0])/30)+seed*.37); y=iy*(1-s.w)+gy*s.w-np.array([s.drop(t) for t in T])
        hx=abs(s.r.t[s.r.ix['L Thigh']]@s.r.t[s.r.ix['L Thigh']])**.5; J=s.r.rest[1]; dh=J[s.r.ix['L Thigh']]-J[s.r.ix['Pelvis']]; hx=abs(dh[0]); lim=np.full(n,9.)
        for S,sg in(('L',1),('R',-1)):
            yr=np.radians(s.path.X[:,2]); hp=np.stack([s.path.X[:,0]+np.cos(yr)*(sg*hx+s.sway),s.path.X[:,1]-np.sin(yr)*(sg*hx+s.sway)],1)
            for m in range(0,n):
                A,_,pt,pl=s.steps.foot(S,T[m]); d=np.hypot(A[0]-hp[m,0],A[2]-hp[m,1]); lim[m]=min(lim[m],A[1]+np.sqrt(max(.01,(s.r.legL*(.992 if pl else .999))**2-d*d))-dh[1])
        need=np.minimum(.085,np.maximum(0,y-lim)); s.y=y-np.maximum(gauss(maxf(need,9),6),0)
    def samp(s,clip,ph): 
        L,pp,f=clip; n=len(L)-1; x=(ph%1)*n; i=int(x); u=x-i; j=min(i+1,n); return s.blend(L[i],L[j],u)
    def blend(s,A,B,w):
        if w<=0: return A
        if w>=1: return B
        q0,q1=matq(A),matq(B); q1=np.where((q0*q1).sum(-1,keepdims=True)<0,-q1,q1); q=q0*(1-w)+q1*w; q/=np.linalg.norm(q,axis=-1,keepdims=True); return qmat(q)
    def g(s,arr,t): return float(np.interp(t,s.path.T,arr))
    def base(s,t,hinge=0.,tense=.35,amp=1.):
        x,z,yaw=s.path.at(t); w,wr=s.g(s.w,t),s.g(s.wr,t); L=s.samp(s.idle,t/(len(s.idle[0])/30)+s.seed*.37)
        if w>.002:
            W=s.samp(s.gait,s.g(s.c,t)); 
            if wr>.002: W=s.blend(W,s.samp(s.runc,s.g(s.cr,t)),wr)
            L=s.blend(L,W,w)
        L[0]=RY(yaw); s.yaw=yaw; s.pos=P(x,0,z); s.wt=w; off=s.Dv((s.g(s.sway,t),0,0)); p=Pose(s.r,L,[x+off[0],s.g(s.y,t),z+off[2]]); p.R=RY(yaw)
        if hinge: p.rotG('Pelvis',aa(s.Dv((1,0,0)),hinge)); p.root-=s.Dv((0,.0,np.sin(np.radians(hinge))*.13)); p.up()
        s.legs(p,t); s.tense(p,tense); return p
    def legs(s,p,t):
        for S,sg in(('L',1),('R',-1)):
            A,y,pt,_=s.steps.foot(S,t); R=RY(y); hp=p.P[p.i(f'{S} Thigh')]; b=s.r.leg[S]['toe']
            fr=float(np.dot(A-hp,s.Dv((0,0,1)))); R_=s.r.legL*.998
            if fr>0 and np.linalg.norm(A-hp)>R_:     # a foot reaching ahead lands a little shorter
                h=np.sqrt(max(.01,R_**2-(A-hp)[1]**2)); d=(A-hp)*[1,0,1]; A=A-d*(1-h/np.linalg.norm(d)) if np.linalg.norm(d)>h else A
            elif np.linalg.norm(A-hp)>R_:   # out of reach: come up on the ball of the foot rather than sink the hips
                an=np.array([0,b[1],b[2]]); ball=A+R@aa([1,0,0],pt)@an
                while pt<72 and np.linalg.norm(A-hp)>s.r.legL*.998: pt+=3; A=ball-R@aa([1,0,0],pt)@an
            kn=R@P(0,.1,1)*.75+s.Dv((sg*.10,.0,.35)); p.leg(S,A,toe=R@P(0,0,1),pole=kn,footpitch=pt)
            if pt>1: i=p.i(f'{S} Toe0'); p.setG(f'{S} Toe0',R@aa([1,0,0],pt*.12)@s.r.rest[0][i])
    def tense(s,p,k):
        """shoulders up, elbows bent: nobody in here is relaxed"""
        if k<=0: return
        f,l=s.Dv((0,0,1)),s.Dv((1,0,0))
        for S,sg in(('L',1),('R',-1)): p.rotG(f'{S} Clavicle',aa(f,sg*8*k)); p.rotG(f'{S} UpperArm',aa(f,sg*7*k)@aa(l,-4*k)); p.rotG(f'{S} Forearm',aa(l,-30*k))
        p.rotG('Neck',aa(l,5*k))
    def W(s,v): return s.pos+RY(s.yaw)@np.asarray(v,float)     # char-local -> world
    def Dv(s,v): return RY(s.yaw)@np.asarray(v,float)
    def lean(s,p,pitch=0,yaw=0,roll=0):
        f,l,u=s.Dv([0,0,1]),s.Dv([1,0,0]),P(0,1,0)
        # the thighs hang from Spine in this skeleton, so only the two bones above it lean
        for b,k in (('Spine1',.45),('Spine2',.55)): p.rotG(b,aa(u,yaw*k)@aa(l,pitch*k)@aa(f,roll*k))
    def local(s,p,tgt):
        """yaw and pitch of a point as seen from the head, against the way the body faces"""
        e=p.P[p.i('Head')]+P(0,.06,0); d=np.asarray(tgt,float)-e; q=RY(-s.yaw)@d; return np.degrees(np.arctan2(q[0],q[2])),np.degrees(np.arctan2(q[1],np.hypot(q[0],q[2]))),np.linalg.norm(d)
    def gaze(s,p,keys,t,body=.32,most=30,w=1.,quick=.42):
        """Eyes find the target, the head swings after them, the chest follows last. Worked out once for the whole recording so it is always continuous."""
        def goal(k,tt): return head(k[1],tt) if isinstance(k[1],str) else P(*(k[1]() if callable(k[1]) else k[1]))
        if not hasattr(s,'_gz'):
            T=s.path.T[::2]; h=T[1]-T[0]; raw=np.zeros((len(T),2)); sv=(s.pos,s.yaw)
            for m,tt in enumerate(T):
                i=max(0,sum(k[0]<=tt+.16 for k in keys)-1); x,z,y=s.path.at(tt); s.pos,s.yaw=P(x,0,z),y; q=RY(-y)@(goal(keys[i],tt)-P(x,HT[s.who],z)-RY(y)@P(0,0,.06)); raw[m]=np.degrees(np.arctan2(q[0],q[2])),np.degrees(np.arctan2(q[1],np.hypot(q[0],q[2])))
            s.pos,s.yaw=sv; s._raw=raw.copy(); y=raw[:,0]; out=np.zeros(len(T)); side=1
            for m in range(len(T)):          # past the shoulder, stay on the side the head is already on
                v=y[m]; pv=out[m-1] if m else 0
                if abs(v)>112 and np.sign(v)!=np.sign(pv) and abs(pv)>25: v=np.sign(pv)*118
                out[m]=np.clip(v,-118,118)
            raw[:,0]=out
            def follow(x,om,vmax):
                o=np.empty_like(x); c=x[0]; v=0.
                for m in range(len(x)): a_=om*om*(x[m]-c)-2*om*v; v=np.clip(v+a_*h,-vmax,vmax); c=c+v*h; o[m]=c
                return o
            s._gz=(T,follow(raw[:,0],15,430),follow(raw[:,1],15,260),follow(raw[:,0],8,200)); s._rw=raw
        T,hy,hp,cy=s._gz; g=lambda a:float(np.interp(t,T,a)); i=max(0,sum(k[0]<=t+.16 for k in keys)-1); tgt=goal(keys[i],t); yw,pt=g(hy),g(hp)
        # nearby things: correct for where the head really is
        q=np.array(s.local(p,tgt)); dy,dp=np.clip(q[0]-g(s._rw[:,0]),-30,30),np.clip(q[1]-g(s._rw[:,1]),-40,40); near=ease((3.-q[2])/1.5)*ease((t+.16-keys[i][0])/.5)*(abs(q[0])<100)
        yw+=dy*near; pt+=dp*near; s.lean(p,yaw=float(np.clip(g(cy)*body,-most,most)),pitch=float(np.clip(-pt*.18,-4,9))); s._g=(yw,pt,w,tgt)
    def eyes(s,p):
        yw,pt,w,tgt=s._g; e=(p.P[p.i('LEye')]+p.P[p.i('REye')])/2; a,b=np.radians(yw),np.radians(pt); p.look(e+3*s.Dv((np.sin(a)*np.cos(b),np.sin(b),np.cos(a)*np.cos(b))),w,see=tgt)
    def hand(s,p,S,keys,t,pole=None,world=False):
        """keys: (t, w, pos, fdir, thumb) char-local (or world if key has 6th item 'w')"""
        i,u=seg(keys,t); a=keys[i]; b=keys[min(i+1,len(keys)-1)]; e=ease(u)
        def g(k,o):
            W=len(k)>5; q=k[2]() if callable(k[2]) else k[2]
            if not W: return (k[1],s.W(q),s.Dv(k[3]),s.Dv(k[4]))
            if len(o)>5 or o is k: return (k[1],P(*q),P(*k[3]),P(*k[4]))
            x,z,y=s.path.at(k[0]); R=RY(s.yaw-y); return (k[1],s.pos+R@(P(*q)-P(x,0,z)),R@P(*k[3]),R@P(*k[4]))   # reach out and let go together with the body
        A,B=g(a,b),g(b,a); w=A[0]*(1-e)+B[0]*e
        if w<.01: return
        if A[0]<.01: A=(0,)+B[1:]
        if B[0]<.01: B=(0,)+A[1:]
        F=slerpR(frame(A[2],A[3]),frame(B[2],B[3]),e); pos=A[1]*(1-e)+B[1]*e; pos=pos+P(0,1,0)*.05*np.sin(np.pi*e)*min(1,np.linalg.norm(A[1]-B[1])*1.5)
        if s.shake: pos=pos+s.shake*P(jit(t,s.seed+(S=='L')),jit(t,s.seed+2,4.3),jit(t,s.seed+4,4.7))
        if pole is None:   # elbows hang out and down; when the hand is low they point back instead
            d=nrm(pos-p.P[p.i(f'{S} UpperArm')]); dn=max(0,-d[1])**2; pole=((.42 if S=='L' else -.42),-1+.98*dn,-.25-.85*dn)
        p.arm(S,pos,F[:,0],F[:,1],s.Dv(pole),w)
    shake=0.
    def grip(s,p,S,off=(0.088,.0,.030),flip=False):
        """prop frame held in hand: x = finger dir (barrel), y = thumb up. returns pos,R(3x3 cols: right,up,fwd(z))"""
        ih=p.i(f'{S} Hand'); a=s.r.arm[S]; Fh=p.G[ih]@s.r.rest[0][ih].T; f=Fh@a['Fh'][:,0]; th=Fh@a['Fh'][:,1]; pn=Fh@a['palm']; pos=p.P[ih]+f*off[0]+th*off[1]+pn*off[2]
        return pos,np.stack([np.cross(th,f),th,f],1)
    def kneel(s,p,mode,x,z,yaw,tilt=0,sit=0.):
        """mode 'both': up on both knees, sit 0..1 sinks onto the heels; 'lunge'"""
        Rr=RY(yaw)
        if mode=='both': H=.50; legs={S:((sg*.12,-.93,.35+.35*sit),(sg*.03,.17,-1),(0,-.86,-.50)) for S,sg in(('L',1),('R',-1))}
        elif mode=='lunge': H=.50; legs={'R':((-.10,-.98,.05),(-.02,.17,-1),(0,-.86,-.50)),'L':((.16,-.12,1),(.02,-1,-.18),(.1,0,1))}
        p.L[0]=Rr; p.root=P(x,H,z); p.up()
        if tilt: p.rotG('Spine',aa(Rr@P(1,0,0),tilt))
        for S,(u,v,to) in legs.items(): p.legdir(S,Rr@P(*u),Rr@P(*v),Rr@P(*to),left=Rr@P(1,0,0))
        SS='LR' if mode=='both' else 'R'
        ys=[p.P[p.i(f'{S} Calf')][1]-.062 for S in SS]+[p.P[p.i(f'{S} Toe0')][1]-.02 for S in SS]; p.root[1]-=min(ys); p.up(); s.yaw=yaw; s.pos=P(x,0,z)
        if mode=='both': k=(p.P[p.i('L Calf')]+p.P[p.i('R Calf')])/2; d=P(x,0,z)+Rr@P(0,0,.10)-k; p.root[0]+=d[0]; p.root[2]+=d[2]; p.up()   # the knees stay put
        if mode=='lunge': p.leg('L',s.W((.15,s.r.ankle,.42)),toe=Rr@P(.12,0,1),pole=Rr@P(.15,.2,1))
def mixpose(a,b,w):
    if w<=0: return a
    if w>=1: return b
    q0,q1=matq(a.L),matq(b.L); q1=np.where((q0*q1).sum(-1,keepdims=True)<0,-q1,q1); q=q0*(1-w)+q1*w; q/=np.linalg.norm(q,axis=-1,keepdims=True); return Pose(a.r,qmat(q),a.root*(1-w)+b.root*w)
HT={}; PT={}
def head(who,t): x,z,_=PT[who].at(t); return P(x,HT[who],z)
