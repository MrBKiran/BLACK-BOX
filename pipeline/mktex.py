import numpy as np, os
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter, zoom
rng=np.random.default_rng(7)
def pn(n,cells,seed):  # periodic perlin-ish via smooth interpolation of random grid (cubic wrap)
    r=np.random.default_rng(seed).standard_normal((cells,cells)); y,x=np.mgrid[0:n,0:n]/n*cells
    return map_coordinates(r,[y,x],order=3,mode='grid-wrap')
def fbm(n,c,seed,oct=6,g=.5):
    a=np.zeros((n,n));w=1
    for i in range(oct):
        if c*2**i>n//2: break
        a+=w*pn(n,c*2**i,seed+i*13);w*=g
    return a/a.std()
def samp(a,dy,dx):
    n=a.shape[0]; y,x=np.mgrid[0:n,0:n].astype(float); return map_coordinates(a,[y+dy,x+dx],order=1,mode='grid-wrap')
def sm(a,lo,hi): t=np.clip((a-lo)/(hi-lo),0,1); return t*t*(3-2*t)
def mix(a,b,t): return a*(1-t[...,None])+np.array(b)*t[...,None] if np.ndim(b)==1 else a*(1-t[...,None])+b*t[...,None]
def flat(n,c): return np.ones((n,n,3))*np.array(c)
def srgb(h): return np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
def marble(n,base,dark,vein,seed,scale=3,thin=.035,amt=.8,cloud=.35):
    w1=fbm(n,scale,seed)*n*.05; w2=fbm(n,scale,seed+50)*n*.05
    a=samp(fbm(n,scale,seed+100,5),w1,w2); b=samp(fbm(n,scale*2,seed+200,5),w2*.7,w1*.7)
    c=flat(n,base); c=mix(c,dark,sm(fbm(n,scale,seed+300),-.4,2.2)*cloud)
    v=np.exp(-np.abs(a)/thin)*sm(fbm(n,scale,seed+400),-.6,.9); v2=np.exp(-np.abs(b)/(thin*.7))*.45*sm(fbm(n,scale,seed+500),-.2,1)
    halo=np.exp(-np.abs(a)/(thin*7))*.25
    c=mix(c,vein,np.clip(v+v2+halo,0,1)*amt)
    c+= (fbm(n,64,seed+600,3)*.006)[...,None]
    return np.clip(c,0,1),np.clip(v+v2,0,1)
def save(c,name,q=84,size=None):
    im=Image.fromarray((np.clip(c,0,1)*255+.5).astype('u1')); 
    if size: im=im.resize((size,size),Image.LANCZOS)
    im.save(f'out/room/{name}.webp',quality=q,method=6)
def normal(h,k): 
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*k; nz=1/np.sqrt(dx*dx+dy*dy+1); return np.dstack([-dx*nz*.5+.5,dy*nz*.5+.5,nz*.5+.5])
# --- floor: 4x4 tiles of 0.8 m on 3.2 m repeat, 2048 px
N=2048; T=N//4
cream,_=marble(N,srgb('d9d3c6'),srgb('b7ad9c'),srgb('8d8372'),11,3,.03,.75,.4)
green,_=marble(N,srgb('1d2b27'),srgb('0c1412'),srgb('9fb0a4'),23,3,.022,.55,.7)
y,x=np.mgrid[0:N,0:N]; ty,tx=y//T,x//T
floor=np.zeros((N,N,3)); 
for i in range(4):
    for j in range(4):
        src=green if (i+j)%2 else cream; oy,ox=rng.integers(0,N,2); tile=np.roll(src,(oy,ox),(0,1))[:T,:T]
        k=rng.integers(0,4); tile=np.rot90(tile,k)*rng.uniform(.95,1.04); floor[i*T:(i+1)*T,j*T:(j+1)*T]=tile
d=np.minimum(np.minimum(x%T,T-1-x%T),np.minimum(y%T,T-1-y%T))
g=1-sm(d,1.0,3.2); brass=srgb('8c6b34'); floor=mix(floor,brass*.75,g*.92)
dirt=sm(fbm(N,4,900),.3,2.5); smud=sm(fbm(N,9,950,6,.62),.2,2.4)
rough=.10+.10*smud+.06*dirt+g*.22+ (fbm(N,90,970,2)*.008)
save(floor*(1-.05*dirt[...,None]),'floor_c',86); save(np.repeat(np.clip(rough,0,1)[...,None],3,2),'floor_r',80,1024)
# --- column marble (dark red/burgundy? -> verde), counter marble, wall limestone
v,_=marble(1024,srgb('39483f'),srgb('16211c'),srgb('c9d2c4'),41,2,.03,.6,.8); save(v,'verde_c',86)
m,_=marble(1024,srgb('cfc8ba'),srgb('a99f8d'),srgb('6f6557'),57,2,.03,.7,.45); save(m,'cream_c',86)
b,_=marble(1024,srgb('17181a'),srgb('08090a'),srgb('b8b2a4'),63,2,.016,.6,.5); save(b,'black_c',86)
# limestone ashlar 2 m x 2 m: 4 courses .5 m, blocks 1 m, running bond
n=1024; L=flat(n,srgb('b9ab93')); f=fbm(n,5,71,7,.6); L=mix(L,srgb('8f8069'),sm(f,-.5,2.5)*.55); L=mix(L,srgb('cfc3ad'),sm(-f,.2,2.4)*.4)
yy,xx=np.mgrid[0:n,0:n]; H=n//4; row=yy//H; xs=(xx+(row%2)*(n//4))%(n//2); e=np.minimum(np.minimum(xs,n//2-1-xs),np.minimum(yy%H,H-1-yy%H))
idx=(row*2+((xx+(row%2)*(n//4))//(n//2))%2); tint=rng.uniform(.92,1.05,16)[idx]; joint=1-sm(e,1,4.5); bevel=sm(e,1,9)
save(L*tint[...,None]*(1-.55*joint[...,None]),'stone_c',84); save(normal(gaussian_filter(bevel*3+f*.10+fbm(n,60,75,3)*.05,.8,mode='wrap'),1.6),'stone_n',84)
# plaster ceiling
f=fbm(512,4,81,7,.65); P=mix(flat(512,srgb('d6cebd')),srgb('b9ae99'),sm(f,-.3,2.5)*.35); save(P,'plaster_c',82)
# walnut: grain along x
n=1024; yy,xx=np.mgrid[0:n,0:n]/n
base=fbm(n,3,91,3); st=np.random.default_rng(5).standard_normal((n,1)); st=gaussian_filter(st,(2,0),mode='wrap'); st/=st.std()
warp=(fbm(n,2,95,3)*26); lines=map_coordinates(np.repeat(st,n,1),[(yy*n+warp),xx*n],order=1,mode='grid-wrap')
rings=np.sin((yy*9+fbm(n,2,97,3)*.42)*2*np.pi); fine=gaussian_filter(np.random.default_rng(9).standard_normal((n,n)),(.6,24),mode='wrap'); fine/=fine.std()
t=np.clip(.45+.18*lines+.2*rings+.12*fine,0,1); W=mix(flat(n,srgb('6e4526')),srgb('2a170c'),t); save(W,'walnut_c',86); save(normal(gaussian_filter(-t,.7,mode='wrap'),1.2),'walnut_n',80,512)
# brushed metal roughness/normal, 512
br=gaussian_filter(np.random.default_rng(3).standard_normal((512,512)),(.5,40),mode='wrap'); br/=br.std(); save(np.repeat(np.clip(.36+.07*br+.05*fbm(512,4,33),0,1)[...,None],3,2),'brush_r',82)
# leather
r=np.random.default_rng(12); pts=r.random((1400,2)); from scipy.spatial import cKDTree
P9=np.concatenate([pts+[i,j] for i in(-1,0,1) for j in(-1,0,1)]); yy,xx=np.mgrid[0:512,0:512]/512; dd,_=cKDTree(P9).query(np.stack([yy,xx],-1).reshape(-1,2),k=2); c=(dd[:,1]-dd[:,0]).reshape(512,512); h=sm(c,0,.012); save(normal(gaussian_filter(h,.8,mode='wrap'),2.2),'leather_n',82)
# fabric weave
w=(np.sin(xx*2*np.pi*64)*np.sin(yy*2*np.pi*64)); save(normal(w*.5+fbm(512,40,35,2)*.1,1.2),'weave_n',82)
print({f:os.path.getsize('out/room/'+f)//1024 for f in os.listdir('out/room')})
