"""Better stone and wood: breccia-like green marble, quiet cream limestone, straight-grained walnut."""
import numpy as np, os, sys
src=open('/root/work/mktex.py').read().split('# --- floor')[0]; exec(src)
from scipy.spatial import cKDTree
def cells(n,k,seed,warp,ws=5,stretch=1.):
    """broken stone: nearest-two distances to scattered points, seen through a wobble; tiles"""
    r=np.random.default_rng(seed); pts=r.random((k,2)); big=np.concatenate([pts+[i,j] for i in(-1,0,1) for j in(-1,0,1)]); y,x=np.mgrid[0:n,0:n]/n
    wy,wx=(fbm(n,ws,seed+1,5)*warp,fbm(n,ws,seed+2,5)*warp); q=np.stack([y+wy,(x+wx)],-1).reshape(-1,2); d,i=cKDTree(big*[1,stretch]).query(q*[1,stretch],k=2,workers=4); return ((d[:,1]-d[:,0])*np.sqrt(k)).reshape(n,n),(i[:,0]%k).reshape(n,n)
def ridge(n,c,seed,thin,wob=.05,oct=5,skew=(1.,.35)):
    """long veins that thicken, thin out and vanish"""
    w1=fbm(n,3,seed)*n*wob; w2=fbm(n,4,seed+5)*n*wob; a=samp(fbm(n,c,seed+9,oct,.42),w1,w2); a=a/np.hypot(np.gradient(a,axis=0),np.gradient(a,axis=1)).clip(np.std(a)*c/n*1.2)    # even width: distance to the zero line in pixels
    th=thin*np.exp(.75*fbm(n,5,seed+31,4)); return np.exp(-(np.abs(a)/th)**1.25)*sm(fbm(n,4,seed+77,3),-.55,.75)
def green(n,seed,k=70,light=1.):
    e1,i1=cells(n,k,seed,.030); e2,i2=cells(n,k*7,seed+3,.016,9); r=np.random.default_rng(seed+8); t1,t2=r.random(k)[i1],r.random(k*7)[i2]; cl=fbm(n,3,seed+20); fine=fbm(n,40,seed+21,4)
    c=mix(flat(n,srgb('20372e')),srgb('0f1d18'),sm(t1,.35,1.)*.85); c=mix(c,srgb('4d6d5c'),sm(t2,.62,1.)*sm(t1,.0,.6)*.55); c=mix(c,srgb('86a08e'),sm(t2,.93,1.)*.38); c=mix(c,srgb('0b1512'),sm(cl,.3,2.)*.45)
    v=np.exp(-e1/.030)*sm(fbm(n,5,seed+40,3),-.5,.9)*.55+np.exp(-e2/.055)*sm(fbm(n,7,seed+41,3),.1,1.3)*.30; big=ridge(n,2,seed+50,n*.0016)*.75+ridge(n,3,seed+60,n*.0008)*.5
    c=mix(c,srgb('b9cabb'),np.clip(v+big,0,1)*.72); c+=(fine*.010)[...,None]; return np.clip(c*light,0,1)
def cream(n,seed):
    cl=fbm(n,3,seed); fi=fbm(n,14,seed+2,5,.6); c=mix(flat(n,srgb('d6cdbc')),srgb('b9ab93'),sm(cl,-.6,2.2)*.55); c=mix(c,srgb('e6dfd1'),sm(-cl+.5*fi,.3,2.2)*.5); c=mix(c,srgb('a8977b'),sm(fi,1.0,2.8)*.28)
    v=ridge(n,3,seed+10,n*.0007)*.55+ridge(n,5,seed+20,n*.0005)*.42+ridge(n,9,seed+30,n*.0004)*.28; e,_=cells(n,40,seed+40,.035); v+=np.exp(-e/.018)*sm(fbm(n,4,seed+41,3),.2,1.4)*.30
    c=mix(c,srgb('8a7455'),np.clip(v,0,1)*.62); c+=(fbm(n,90,seed+50,3)*.007)[...,None]; return np.clip(c,0,1)
def black(n,seed):
    cl=fbm(n,3,seed); c=mix(flat(n,srgb('151618')),srgb('26282a'),sm(cl,.2,2.4)*.5); v=ridge(n,3,seed+10,n*.0009)*.8+ridge(n,6,seed+20,n*.0005)*.42+ridge(n,11,seed+30,n*.00035)*.25
    c=mix(c,srgb('bdb9ae'),np.clip(v,0,1)*.62); c+=(fbm(n,80,seed+50,3)*.004)[...,None]; return np.clip(c,0,1)
# floor
N=2048; T=N//4; rng=np.random.default_rng(7); A=cream(N,11); G=green(N,23,k=34,light=.80); G=G*.92; y,x=np.mgrid[0:N,0:N]; floor=np.zeros((N,N,3))
for i in range(4):
    for j in range(4):
        s=G if (i+j)%2 else A; oy,ox=rng.integers(0,N,2); tile=np.rot90(np.roll(s,(oy,ox),(0,1))[:T,:T],rng.integers(0,4)); floor[i*T:(i+1)*T,j*T:(j+1)*T]=tile*rng.uniform(.93,1.05)*np.array([1,rng.uniform(.985,1.01),rng.uniform(.96,1.02)])
d=np.minimum(np.minimum(x%T,T-1-x%T),np.minimum(y%T,T-1-y%T)); g=1-sm(d,1.0,3.0); floor=mix(floor,srgb('8c6b34')*.62,g*.85); dirt=sm(fbm(N,4,900),.3,2.5); smud=sm(fbm(N,9,950,6,.62),.2,2.4); scr=sm(fbm(N,3,980),0,2)*np.exp(-np.abs(fbm(N,60,981,2))/.05)
rough=.095+.11*smud+.07*dirt+g*.22+.03*scr+fbm(N,90,970,2)*.008; save(floor*(1-.06*dirt[...,None]),'floor_c',84); save(np.repeat(np.clip(rough,0,1)[...,None],3,2),'floor_r',80,1024)
save(green(1024,41,k=26,light=1.12),'verde_c',84); save(cream(1024,57),'cream_c',84); save(black(1024,63),'black_c',86)
# limestone: quiet blocks, pale mortar, small pits
n=1024; L=flat(n,srgb('b8ab95')); f=fbm(n,4,71,7,.62); f2=fbm(n,26,72,5,.7); L=mix(L,srgb('9a8c76'),sm(f,0,2.6)*.38); L=mix(L,srgb('cdc2ae'),sm(-f,.2,2.6)*.35); L=mix(L,srgb('8d7f69'),sm(f2,1.3,3.)*.35); L=mix(L,srgb('d8cfbe'),sm(-f2,1.5,3.)*.3)
yy,xx=np.mgrid[0:n,0:n]; H=n//4; row=yy//H; xs=(xx+(row%2)*(n//4))%(n//2); e=np.minimum(np.minimum(xs,n//2-1-xs),np.minimum(yy%H,H-1-yy%H)); idx=(row*2+((xx+(row%2)*(n//4))//(n//2))%2); r=np.random.default_rng(17); tint=r.uniform(.90,1.06,16)[idx]; warm=r.uniform(-.018,.018,16)[idx]; joint=1-sm(e,.5,3.4); bevel=sm(e,1,7); pits=sm(fbm(n,110,75,2),1.7,2.6)
L=L*tint[...,None]*np.stack([1+warm,np.ones_like(warm),1-warm],-1)*(1-.16*pits[...,None]); L=mix(L,srgb('85796a'),joint*.72); save(L,'stone_c',84); save(normal(gaussian_filter(bevel*2.4+f*.08+f2*.05-pits*.5+fbm(n,60,75,3)*.05,.7,mode='wrap'),1.6),'stone_n',84)
# walnut: straight grain with a slow drift, dark pores, a hint of figure
yy,xx=np.mgrid[0:n,0:n]/n; warp=fbm(n,2,95,2)*7+fbm(n,3,96,2)*2.5; R=np.random.default_rng(5); st=R.standard_normal((n,1)); a=gaussian_filter(st,(1.2,0),mode='wrap'); b=gaussian_filter(st[::-1],(7,0),mode='wrap'); at=lambda s: map_coordinates(np.repeat(s/s.std(),n,1),[(yy*n+warp),xx*n],order=1,mode='grid-wrap')
pore=gaussian_filter(R.standard_normal((n,n)),(.55,14),mode='wrap'); pore=sm(pore/pore.std(),1.35,2.7); fig=fbm(n,3,97,3); t=np.clip(.42+.085*at(a)+.13*at(b)+.07*fig,0,1); W=mix(flat(n,srgb('6a472d')),srgb('2e1b10'),t); W=mix(W,srgb('1a0f08'),pore*.55); W=mix(W,srgb('7d5536'),sm(fig,.6,2.4)*.20); save(W,'walnut_c',86); save(normal(gaussian_filter(-.35*at(a)*.3-pore*.8,.6,mode='wrap'),1.0),'walnut_n',80,512)
# leather: fine soft grain
r=np.random.default_rng(12); pts=r.random((5200,2)); P9=np.concatenate([pts+[i,j] for i in(-1,0,1) for j in(-1,0,1)]); yy,xx=np.mgrid[0:512,0:512]/512; dd,_=cKDTree(P9).query(np.stack([yy+fbm(512,8,3)*.004,xx+fbm(512,8,4)*.004],-1).reshape(-1,2),k=2); c=(dd[:,1]-dd[:,0]).reshape(512,512); save(normal(gaussian_filter(sm(c,0,.007)+.25*fbm(512,6,14,3),.7,mode='wrap'),1.0),'leather_n',82)
s=Image.new('RGB',(1500,1000))
for i,k in enumerate(['floor_c','verde_c','cream_c','black_c','stone_c','walnut_c']): s.paste(Image.open(f'out/room/{k}.webp').convert('RGB').resize((500,500)),((i%3)*500,(i//3)*500)); print(k,os.path.getsize(f'out/room/{k}.webp')//1024)
s.save('/tmp/g0/tex1.png')
