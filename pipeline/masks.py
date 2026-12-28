# A cloth mask for each robber: a tube wrapped round the lower face and neck, measured off the head itself.
import sys,json,struct; sys.path.insert(0,'/root/work')
from glb import *; from rig import Rig
import numpy as np
from scipy.ndimage import gaussian_filter
NA,NV=56,26; out=[]; H={}; off=0
def put(a):
    global off; b=a.tobytes(); r=[off,a.size]; out.append(b); off+=len(b); p=(-off)%4; out.append(b'\0'*p); off+=p; return r
for w in('voss','ines','dom'):
    g=GLB(f'/root/work/out/chars/{w}.glb'); J=g.j; r=Rig(w); G,P=r.rest
    for m in J['meshes']:
        for p in m['primitives']:
            if J['materials'][p['material']]['name']=='head': prim=p
    A=prim['attributes']; V=g.acc(A['POSITION']).astype(float); I=g.acc(prim['indices']).reshape(-1,3).astype(int); Jn=g.acc(A['JOINTS_0']).astype(int); Wt=g.acc(A['WEIGHTS_0']).astype(float); Wt/=Wt.sum(1,keepdims=True); T=[g.acc(t['POSITION']).astype(float) for t in prim['targets']]
    sk=[J['nodes'][j]['name'].replace('Bip01 ','') for j in J['skins'][0]['joints']]
    e=(P[r.ix['LEye']]+P[r.ix['REye']])/2; hd=P[r.ix['Head']]; nk=P[r.ix['Neck']]; y0=V[:,1].min()+.004; zc_top=e[2]-.085; b=V[V[:,1]<y0+.03]; zc_bot=(b[:,2].min()+b[:,2].max())/2
    ys=np.linspace(y0,e[1],40); cz=[]
    for y in ys: q=V[np.abs(V[:,1]-y)<.016]; cz.append((q[:,2].min()+q[:,2].max())/2)
    cz=gaussian_filter(np.array(cz),3,mode='nearest'); cen=lambda y: float(np.interp(y,ys,cz))
    tri=V[I]; th=np.linspace(0,2*np.pi,NA,endpoint=False); R=np.zeros((NV,NA)); Y=np.zeros((NV,NA)); Z=np.zeros((NV,NA)); near=np.zeros((NV,NA),int)
    a,b_,c=tri[:,0],tri[:,1],tri[:,2]; e1,e2=b_-a,c-a
    for k,t in enumerate(th):
        d=np.array([np.sin(t),0,np.cos(t)]); front=.5+.5*np.cos(t); top=e[1]-.013-.050*(1-front**1.3)-.004*np.cos(2*t)
        for j in range(NV):
            v=j/(NV-1); y=y0+(top-y0)*v; zc=cen(y); o=np.array([0,y,zc])+d*.35; D=-d
            pv=np.cross(D,e2); det=(e1*pv).sum(1); ok=np.abs(det)>1e-12; inv=np.where(ok,1/np.where(ok,det,1),0); tv=o-a; u=(tv*pv).sum(1)*inv; qv=np.cross(tv,e1); vv=(qv@D)*inv; tt=(e2*qv).sum(1)*inv; hit=ok&(u>=-1e-6)&(vv>=-1e-6)&(u+vv<=1+1e-6)&(tt>0)
            R[j,k]=.35-(tt[hit].min() if hit.any() else np.nan) if hit.any() else np.nan; Y[j,k]=y; Z[j,k]=zc
    # where the neck ends higher at the back, carry the shape straight down
    R[R<.030]=np.nan
    for k in range(NA):
        n=np.isnan(R[:,k]); 
        if n.any() and not n.all(): R[n,k]=np.interp(np.flatnonzero(n),np.flatnonzero(~n),R[~n,k])
    # fill gaps, let the cloth bridge the hollows of mouth and chin
    for j in range(NV):
        n=np.isnan(R[j]); 
        if n.any(): R[j,n]=np.interp(np.flatnonzero(n),np.flatnonzero(~n),R[j,~n],period=NA)
    S=gaussian_filter(R,(1.7,1.5),mode=('nearest','wrap')); 
    for _ in range(4): S=gaussian_filter(np.maximum(S,R+.0015),(1.0,1.0),mode=('nearest','wrap'))
    S=np.maximum(S,R+.0012); vv=np.linspace(0,1,NV)[:,None]; aa_=th[None,:]
    fold=(.0024*np.sin(vv*46+1.5*np.sin(aa_*2+.6)+.9*np.sin(aa_*3))*np.clip(1-np.abs(vv-.25)/.30,0,1)+.0011*np.sin(aa_*9+vv*14)*np.clip(1-np.abs(vv-.5)/.45,0,1)); S=S+.0032*np.clip(vv/.12,0,1)+np.maximum(fold,-.0012)
    S[-1]+=.0012; S[-2]+=.0016; S=np.vstack([S,(R[-1]+.0002)[None]]); Y=np.vstack([Y,(Y[-1]+.0004)[None]]); Z=np.vstack([Z,Z[-1:]]); nv=NV+1
    X=np.stack([np.sin(th)*S,Y,Z+np.cos(th)*S],-1).reshape(-1,3)
    # borrow bone weights and expressions from the skin underneath
    d=((X[:,None]-V[None])**2).sum(-1); ix=np.argsort(d,1)[:,:6]; ww=1/(np.take_along_axis(d,ix,1)+1e-6); ww/=ww.sum(1,keepdims=True)
    F=np.zeros((len(X),len(sk))); 
    for c4 in range(4): 
        for n6 in range(6): np.add.at(F,(np.arange(len(X)),Jn[ix[:,n6],c4]),ww[:,n6]*Wt[ix[:,n6],c4])
    F=gaussian_filter(F.reshape(nv,NA,-1),(1.2,1.2,0),mode=('nearest','wrap','nearest')).reshape(len(X),-1); o4=np.argsort(-F,1)[:,:4]; f4=np.take_along_axis(F,o4,1); f4/=f4.sum(1,keepdims=True)
    M=[]
    for t in T: q=(t[ix]*ww[...,None]).sum(1).reshape(nv,NA,3); q=gaussian_filter(q,(1.6,1.6,0),mode=('nearest','wrap','nearest')); M.append(q.reshape(-1,3))
    tris=[]
    for j in range(nv-1):
        for k in range(NA): k2=(k+1)%NA; p0,p1,p2,p3=j*NA+k,j*NA+k2,(j+1)*NA+k,(j+1)*NA+k2; tris+=[p0,p1,p2,p1,p3,p2]
    uv=np.stack([np.tile(th/(2*np.pi),nv),Y.reshape(-1)*4],-1)
    H[w]=dict(bones=sk,n=len(X),p=put(X.astype('<f4')),uv=put(uv.astype('<f4')),j=put(o4.astype('<u2')),w=put(f4.astype('<f4')),i=put(np.array(tris,'<u2')),m=put(np.round(np.array(M)*1e5).astype('<i2')))
    print(w,len(X),'eye',e.round(3),'r',S.min().round(3),S.max().round(3),'max morph mm',(np.abs(np.array(M)).max()*1000).round(1))
h=json.dumps(H,separators=(',',':')).encode(); h+=b' '*((-len(h))%4); open('/root/work/blackbox/public/assets/masks.bin','wb').write(struct.pack('<I',len(h))+h+b''.join(out)); print(off)
