import numpy as np, sys
sys.path.insert(0,'/root/work')
from glb import *
from scipy.spatial.transform import Rotation as Rot, Slerp
C=np.array([[1,0,0],[0,0,1],[0,-1,0]],float)
def nrm(v): v=np.asarray(v,float); return v/(np.linalg.norm(v)+1e-12)
def frame(a,b):   # orthonormal frame with x=a, y~b
    a=nrm(a); b=np.asarray(b,float); b=b-a*np.dot(a,b); 
    if np.linalg.norm(b)<1e-6: b=np.cross(a,[.3,.5,.8])
    b=nrm(b); return np.stack([a,b,np.cross(a,b)],1)
def aa(ax,deg): return Rot.from_rotvec(nrm(ax)*np.radians(deg)).as_matrix()
def RY(d): return aa([0,1,0],d)
def slerpR(A,B,t):
    if t<=0: return A
    if t>=1: return B
    r=Rot.from_matrix(A.T@B).as_rotvec(); return A@Rot.from_rotvec(r*t).as_matrix()
def ease(t): t=min(1,max(0,t)); return t*t*(3-2*t)
class Rig:
    def __init__(s,who):
        g=GLB(f'/root/work/out/chars/{who}.glb'); J=g.j; nodes=J['nodes']; par={c:i for i,n in enumerate(nodes) for c in n.get('children',[])}
        jn=J['skins'][0]['joints']; order=[]; 
        root=[i for i,n in enumerate(nodes) if n['name']=='Bip01'][0]
        def walk(i,p):
            if i not in jn and i!=root: return
            order.append((i,p)); k=len(order)-1
            for c in nodes[i].get('children',[]): walk(c,k)
        walk(root,-1)
        s.names=[nodes[i]['name'].replace('Bip01 ','') for i,_ in order]; s.par=np.array([p for _,p in order]); s.ix={n:k for k,n in enumerate(s.names)}
        s.t=np.array([nodes[i].get('translation',[0,0,0]) for i,_ in order],float); s.L0=np.array([qmat(nodes[i].get('rotation',[0,0,0,1])) for i,_ in order])
        s.n=len(order); s.t0=s.t[0].copy()
        s.rest=s.fk(s.L0,s.t0); s.setup(); s.clips={}
    def fk(s,L,root):
        G=np.empty((s.n,3,3)); P=np.empty((s.n,3)); G[0]=L[0]; P[0]=root
        for i in range(1,s.n): p=s.par[i]; G[i]=G[p]@L[i]; P[i]=P[p]+G[p]@s.t[i]
        return G,P
    def setup(s):
        G,P=s.rest; ix=s.ix; s.arm={}; s.leg={}
        for S in 'LR':
            sh,el,wr=(P[ix[f'{S} {b}']] for b in('UpperArm','Forearm','Hand')); f=nrm(P[ix[f'{S} Finger2']]-wr); th=P[ix[f'{S} Finger0']]-wr
            u,v=nrm(el-sh),nrm(wr-el); s.arm[S]=dict(l1=np.linalg.norm(el-sh),l2=np.linalg.norm(wr-el),Fu=frame(u,np.cross(u,v)),Ff=frame(v,np.cross(u,v)),Fh=frame(f,th))
            ax=nrm(P[ix[f'{S} Finger1']]-P[ix[f'{S} Finger4']]); palm=np.cross(f,nrm(th))*(1 if S=='L' else -1)
            # sign so positive curl bends toward palm
            d=nrm(P[ix[f'{S} Finger21']]-P[ix[f'{S} Finger2']]); sg=np.sign(np.dot(aa(ax,30)@d,palm)-np.dot(d,palm)); s.arm[S]['ax']=ax*sg; s.arm[S]['palm']=palm
            hp,kn,an,to=(P[ix[f'{S} {b}']] for b in('Thigh','Calf','Foot','Toe0')); u,v=nrm(kn-hp),nrm(an-kn); hn=nrm([-1,0,0])  # knee hinge: fixed lateral axis
            s.leg[S]=dict(l1=np.linalg.norm(kn-hp),l2=np.linalg.norm(an-kn),Fu=frame(u,hn),Ff=frame(v,hn),toe=to-an)
        s.legL=s.leg['L']['l1']+s.leg['L']['l2']; s.ankle=P[ix['L Foot']][1]
    def clip(s,name):
        if name in s.clips: return s.clips[name]
        d=np.load(f'/root/work/out/anims/{name}.npz'); b=[x.replace('Bip01 ','') for x in d['bones']]; M=d['M'].astype(float); F=len(M)
        R=M[:,:,:3,:3]/np.linalg.norm(M[:,:,:3,:3],axis=2,keepdims=True); G=C@R; bi={n:i for i,n in enumerate(b)}
        L=np.repeat(s.L0[None],F,0); 
        for i,n in enumerate(s.names):
            if n not in bi or i==0 or 'Mouth' in n or 'Eye' in n or 'Lip' in n or n in('MJaw','MTongue','MNose') or 'Cheek' in n or 'Masseter' in n or 'Caninus' in n: continue
            p=s.par[i]; pn=s.names[p]; Gp=G[:,bi[pn]] if pn in bi else np.eye(3)[None]
            L[:,i]=np.swapaxes(Gp*np.ones((F,1,1)),1,2)@G[:,bi[n]]
        pp=(C@M[:,bi['Pelvis'],:3,3,None])[...,0]; leg=np.linalg.norm(M[0,bi['L Thigh'],:3,3]-M[0,bi['L Calf'],:3,3])+np.linalg.norm(M[0,bi['L Calf'],:3,3]-M[0,bi['L Foot'],:3,3])
        k=s.legL/leg; pp=pp*k; m=min(14,F//4)   # close the loop: ease the last frames onto the first
        for j in range(m):
            u=ease((j+1)/m); q0,q1=matq(L[F-m+j]),matq(L[0]); q1=np.where((q0*q1).sum(-1,keepdims=True)<0,-q1,q1); q=q0*(1-u)+q1*u; L[F-m+j]=qmat(q/np.linalg.norm(q,axis=-1,keepdims=True)); pp[F-m+j,1]=pp[F-m+j,1]*(1-u)+pp[0,1]*u
        s.clips[name]=(L,pp,float(d['fps'])); return s.clips[name]
class Pose:
    def __init__(s,rig,L,root): s.r=rig; s.L=L.copy(); s.root=np.array(root,float); s.up()
    def up(s): s.G,s.P=s.r.fk(s.L,s.root)
    def i(s,n): return s.r.ix[n]
    def setG(s,n,R,up=True):
        i=s.i(n); s.L[i]=s.G[s.r.par[i]].T@R
        if up: s.up()
    def rotG(s,n,R): s.setG(n,R@s.G[s.i(n)])
    def arm(s,S,W,f=None,th=None,pole=None,w=1,wo=None):
        """Take a hand somewhere. Below full weight the goal itself is blended, so the arm never folds the wrong way on the way there."""
        if w<=0: return
        a=s.r.arm[S]; iu,ie,ih,c=(s.i(f'{S} {b}') for b in('UpperArm','Forearm','Hand','Clavicle')); L0=s.L[[c,iu,ie,ih]].copy(); Rh0=s.G[ih].copy(); H0=s.P[ih].copy(); W=np.asarray(W,float); W=H0+(W-H0)*w
        l1,l2=a['l1'],a['l2']; sh=s.P[iu]; mid=s.P[ie]-(sh+(H0-sh)*(l1/(l1+l2))); have=nrm(mid) if np.linalg.norm(mid)>.012 else None
        d=W-sh; el=np.degrees(np.arctan2(d[1],np.hypot(d[0],d[2])+1e-6)); up=np.clip((el+10)/90,0,1)*24*w; fw=np.clip(np.dot(nrm(d),s.G[s.i('Spine2')][:,1]),0,1)*8*w
        side=nrm(s.P[iu]-s.P[c]); fwd=s.G[s.i('Spine2')][:,1]; R=aa(np.cross(side,[0,1,0]),up)@aa(np.cross(side,fwd),fw); s.rotG(f'{S} Clavicle',R); sh=s.P[iu]
        d=W-sh; D=np.linalg.norm(d); D=min(D,(l1+l2)*.995); d=nrm(d)
        if pole is None: pole=np.array([(.45 if S=='L' else -.45),-1,-.25])
        pole=nrm(pole); 
        if have is not None and w<1: pole=nrm(have*(1-w)+pole*w)
        x=(l1*l1-l2*l2+D*D)/(2*D); h=np.sqrt(max(0,l1*l1-x*x)); pl=nrm(pole-d*np.dot(pole,d)); E=sh+d*x+pl*h; W=sh+d*D
        u,v=nrm(E-sh),nrm(W-E); n=nrm(np.cross(d,pl))*-1; n=-n if np.dot(np.cross(u,v),n)<0 else n
        s.setG(f'{S} UpperArm',frame(u,n)@a['Fu'].T@s.r.rest[0][iu]); Rf=frame(v,n)@a['Ff'].T@s.r.rest[0][ie]
        Rt=Rh0 if f is None else frame(f,th)@a['Fh'].T@s.r.rest[0][ih]; Rt=Rt if w>=1 else slerpR(Rh0,Rt,w)
        Rn=Rf@s.r.L0[ih]; dl=Rot.from_matrix(Rt@Rn.T).as_quat(); tw=2*np.degrees(np.arctan2(np.dot(dl[:3],v),dl[3])); tw=(tw+180)%360-180
        m=s.r.__dict__.setdefault('tw',{}); 
        if S in m and abs(tw)>110: tw+=360*np.round((m[S]-tw)/360)
        if abs(tw)>250: tw-=360*np.sign(tw)
        m[S]=tw; s.setG(f'{S} Forearm',aa(v,tw*.55)@Rf); s.setG(f'{S} Hand',Rt)
        if w<.3:   # the first moments leave the clip's own elbow gently
            k=ease(w/.3); 
            for j,i in enumerate((c,iu,ie,ih)): s.L[i]=slerpR(L0[j],s.L[i],k)
            s.up()
    def leg(s,S,A,toe=(0,0,1),pole=(0,.15,1),footpitch=0):
        a=s.r.leg[S]; it,ik,ia=(s.i(f'{S} {b}') for b in('Thigh','Calf','Foot')); hp=s.P[it]; A=np.asarray(A,float); d=A-hp; D=min(np.linalg.norm(d),(a['l1']+a['l2'])*.999); d=nrm(d)
        x=(a['l1']**2-a['l2']**2+D*D)/(2*D); h=np.sqrt(max(0,a['l1']**2-x*x)); pl=np.asarray(pole,float); pl=nrm(pl-d*np.dot(pl,d)); K=hp+d*x+pl*h; A=hp+d*D; s.legdir(S,K-hp,A-K,toe,footpitch)
    def legdir(s,S,u,v,toe,footpitch=0,left=None):
        a=s.r.leg[S]; it,ik,ia=(s.i(f'{S} {b}') for b in('Thigh','Calf','Foot')); u,v=nrm(u),nrm(v); n=np.cross(v,u); toe=np.asarray(toe,float)
        n=nrm(n) if np.linalg.norm(n)>.03 else nrm(np.cross([0,1,0],toe))*-1
        lat=-nrm(np.cross([0,1,0],toe)) if abs(nrm(toe)[1])<.9 else n
        if left is not None: lat=-nrm(left)
        if np.dot(n,lat)<0: n=-n
        s.setG(f'{S} Thigh',frame(u,n)@a['Fu'].T@s.r.rest[0][it]); s.setG(f'{S} Calf',frame(v,n)@a['Ff'].T@s.r.rest[0][ik])
        R=np.stack([np.cross([0,1,0],nrm(toe)),[0,1,0],nrm(toe)],1) if abs(nrm(toe)[1])<.95 else np.eye(3)
        if abs(toe[1])>1e-3 and abs(nrm(toe)[1])<.95:
            z=nrm(toe); xx=nrm(np.cross([0,1,0],z)) if left is None else nrm(np.asarray(left)-z*np.dot(left,z)); R=np.stack([xx,np.cross(z,xx),z],1)
        t0=nrm([a['toe'][0]*0,0,1]); s.setG(f'{S} Foot',R@aa([1,0,0],footpitch)@s.r.rest[0][ia])
    def fingers(s,S,preset,w=1):
        P=dict(relaxed=([14,20,12],[16,24,14],[20,28,16],[24,30,18],8),flat=([0,2,2],[0,2,2],[0,2,2],[2,4,2],0),spread=([-6,8,6],[-8,8,6],[-6,8,6],[-2,10,8],-10),
          grip=([20,40,22],[62,84,40],[64,86,42],[66,86,42],26),fist=([68,85,45],[70,88,45],[72,88,45],[74,88,45],30),handle=([60,72,40],[60,74,40],[60,74,40],[62,74,40],24),point=([4,6,4],[66,84,40],[70,86,42],[72,86,42],24),phone=([26,34,20],[34,42,26],[38,46,28],[42,48,30],4),hold=([-5,3,3],[-4,3,3],[-3,4,4],[-1,5,5],12),cup=([34,40,26],[36,42,26],[38,44,26],[42,46,28],10))[preset]
        a=s.r.arm[S]
        for k in range(4):
            for j,suf in enumerate(('','1','2')):
                n=f'{S} Finger{k+1}{suf}'; i=s.i(n); lax=s.r.rest[0][i].T@a['ax']; tgt=s.r.L0[i]@aa(lax,P[k][j]); s.L[i]=slerpR(s.L[i],tgt,w)
        for j,suf in enumerate(('','1','2')):
            n=f'{S} Finger0{suf}'; i=s.i(n); f=a['Fh'][:,0]; ax=np.cross(a['Fh'][:,1],a['palm']); lax=s.r.rest[0][i].T@nrm(ax+0*f); sg=1; tgt=s.r.L0[i]@aa(lax,P[4]*sg*(.6 if j==0 else 1)); s.L[i]=slerpR(s.L[i],tgt,w)
        s.up()
    def grasp(s,S,key,parts,pq,start=(-4,4,4),mx=(88,100,62),only=(1,2,3,4),thumb=(-30,58),r=None,w=1,tol=2e-3):
        """Close a hand on something solid. Every finger bends joint by joint until it touches; `parts` are boxes and rods in
        the object's own frame, pq its place. A hold that does not change is worked out once."""
        if w<=0: return
        if w<1: keep=s.L.copy()
        a=s.r.arm[S]; ih=s.i(f'{S} Hand'); q,R=np.asarray(pq[0],float),np.asarray(pq[1],float); Gh=s.G[ih]; rel=np.concatenate([Gh.T@(q-s.P[ih]),(Gh.T@R).ravel()]); memo=s.r.__dict__.setdefault('held',{}); k=(S,key); r=r or (.0080 if s.r.t0[1]>.94 else .0072)
        def sd(X):   # distance from the surface, smallest over the parts
            X=(X-q)@R; m=np.full(len(X),9.)
            for pt in parts:
                if pt[0]=='box': d=np.abs(X-np.asarray(pt[1]))-np.asarray(pt[2]); m=np.minimum(m,np.linalg.norm(np.maximum(d,0),axis=1)+np.minimum(d.max(1),0))
                else: A,B=np.asarray(pt[1],float),np.asarray(pt[2],float); u=np.clip(((X-A)@(B-A))/np.dot(B-A,B-A),0,1); m=np.minimum(m,np.linalg.norm(X-(A+u[:,None]*(B-A)),axis=1)-pt[3])
            return m
        if k in memo and np.abs(memo[k][0]-rel).max()<tol: sol=memo[k][1]
        else:
            sol={}
            def chain(names,L):   # joint places down one finger, and its tip
                G=Gh; P0=s.P[ih]; out=[]
                for n,l in zip(names,L): i=s.i(n); P0=P0+G@s.r.t[i]; G=G@l; out.append((P0,G))
                e=s.r.t[s.i(names[2])]; out.append((P0+G@(e*.86),G)); return [x[0] for x in out]
            def touch(names,L,j): 
                J=chain(names,L); T=np.linspace(.12,1,7)[:,None]; X=np.concatenate([J[c]*(1-T)+J[c+1]*T for c in range(j,3)]); rr=np.repeat([r*(1.06-.09*c) for c in range(j,3)],7); return (sd(X)-rr).min()
            for f in only:
                N=[f'{S} Finger{f}{x}' for x in('','1','2')]; ax=[s.r.rest[0][s.i(n)].T@a['ax'] for n in N]; fan=aa(s.r.rest[0][s.i(N[0])].T@a['palm'],(1 if S=='L' else -1)*(2.5-f)*1.2); an=list(start); mk=lambda an:[s.r.L0[s.i(n)]@(fan if c==0 else np.eye(3))@aa(ax[c],an[c]) for c,n in enumerate(N)]
                while touch(N,mk(an),0)<0 and an[0]>-26: an[0]-=2
                for j in range(3):
                    while an[j]<mx[j]:
                        an[j]+=2
                        if touch(N,mk(an),j)<-.0006: an[j]-=2; break
                for n,l in zip(N,mk(an)): sol[n]=l
            if thumb:
                N=[f'{S} Finger0{x}' for x in('','1','2')]; axw=nrm(np.cross(a['Fh'][:,1],a['palm'])); op=nrm(a['Fh'][:,0]); best=None
                for roll in (0,14,28,42):   # how far the thumb swings across the palm first
                    for lift in (thumb[0],thumb[0]*.4,0,8):
                        an=[lift,0,0]; mk=lambda an:[s.r.L0[s.i(n)]@(aa(s.r.rest[0][s.i(n)].T@op,(1 if S=='L' else -1)*roll) if c==0 else np.eye(3))@aa(s.r.rest[0][s.i(n)].T@axw,an[c]) for c,n in enumerate(N)]
                        if touch(N,mk(an),1)<0: continue
                        for j in range(3):
                            lim=(thumb[1]*.6,thumb[1],thumb[1])[j]
                            while an[j]<lim:
                                an[j]+=2
                                if touch(N,mk(an),max(j,1))<-.0004: an[j]-=2; break
                        J=chain(N,mk(an)); gap=abs(sd(np.array([J[3],(J[2]+J[3])/2]))-r).mean()+.00003*abs(an[1])+.00004*roll
                        if best is None or gap<best[0]: best=(gap,mk(an))
                if best:
                    for n,l in zip(N,best[1]): sol[n]=l
            memo[k]=(rel,sol)
        for n,l in sol.items(): s.L[s.i(n)]=l if w>=1 else slerpR(keep[s.i(n)],l,w)
        s.up()
    def look(s,tgt,w=1,maxy=72,maxp=42,eyes=True,see=None):
        ih=s.i('Head'); e=(s.P[s.i('LEye')]+s.P[s.i('REye')])/2; d=nrm(np.asarray(tgt)-e); B=s.G[s.i('Spine2')]; fwd,up,left=B[:,1],B[:,0],B[:,2]
        yaw=np.degrees(np.arctan2(np.dot(d,left),np.dot(d,fwd))); pit=np.degrees(np.arcsin(np.clip(np.dot(d,up),-1,1))); y=np.clip(yaw,-maxy,maxy); p=np.clip(pit,-maxp,maxp)
        T=np.stack([left,up,fwd],1); aim=T@aa([0,1,0],y)@aa([1,0,0],-p)       # desired head frame (x left, y up, z fwd)
        H=np.stack([aim[:,1],aim[:,2],aim[:,0]],1)                              # head bone cols: up, fwd, left
        i=s.i('Neck'); nk=s.G[i]; s.setG('Neck',slerpR(nk,aa([0,1,0],0)@slerpR(nk,Rot.from_matrix(H@s.G[ih].T).as_matrix()@nk,.18),w)); s.setG('Head',slerpR(s.G[ih],H,w))
        if eyes:
            tgt=tgt if see is None else see
            for n in ('LEye','REye'):
                k=s.i(n); e=s.P[k]; dd=nrm(np.asarray(tgt)-e); f0=s.G[ih]@s.r.rest[0][ih].T@np.array([0,0,1.]); ang=np.degrees(np.arccos(np.clip(np.dot(f0,dd),-1,1))); 
                if ang>.1: 
                    R=aa(np.cross(f0,dd),min(ang,24)*w); s.L[k]=s.G[ih].T@(R@s.G[ih]@s.r.L0[k])
            s.up()
