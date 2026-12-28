import re,sys
src=open('mktex.py').read().split('# --- floor')[0]; exec(src)
from PIL import ImageDraw,ImageFont,ImageFilter
# deposit box wall: 4 x 8 doors on 1.2 x 1.28 m
W,H=1200,1280; cw,ch=300,160; S=1
h=np.zeros((H,W)); met=np.ones((H,W)); 
y,x=np.mgrid[0:H,0:W]; X=x%cw; Y=y%ch
def rr(a,b,c,d,r): # signed dist to rounded rect
    qx=np.abs(X-(a+c)/2)-(c-a)/2+r; qy=np.abs(Y-(b+d)/2)-(d-b)/2+r
    return np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r
door=rr(5,5,cw-5,ch-5,5); h+=sm(-door,0,5)*1.0; inner=rr(17,17,cw-17,ch-17,4); h-=sm(-inner,0,4)*.35
nx,ny=65,ch//2
for kx in (196,248):
    d=np.hypot(X-kx,Y-ny-14); h+=sm(17-d,0,3)*.7; h-=sm(9-d,0,2)*.4; slot=(np.abs(X-kx)<1.8)&(np.abs(Y-ny-14)<8); h-=slot*1.2
plate=rr(34,30,132,66,4); h+=sm(-plate,0,2)*.3
for hy in (38,122):
    h+=sm(4.5-np.abs(X-10),0,3)*(np.abs(Y-hy)<16)*.8
brush=(gaussian_filter(rng.standard_normal((H,W)),(0,16),mode='wrap')); brush/=brush.std()
c=flat(4,srgb('8f8064'))[0,0]*np.ones((H,W,3)); tone=np.zeros((H,W)); 
for i in range(8):
    for j in range(4): tone[i*ch:(i+1)*ch,j*cw:(j+1)*cw]=rng.uniform(-.05,.05)
c=c*(1+tone[...,None]+brush[...,None]*.02)
ed=np.clip(gaussian_filter(np.abs(h-gaussian_filter(h,6,mode='wrap')),2,mode='wrap')*1.6,0,1); c*=1-ed[...,None]*.55
c=mix(c,srgb('0d0c0a'),sm(door,-1.5,1.5)); c=mix(c,srgb('c9b98e'),sm(-plate,0,2)*.9)
im=Image.fromarray((np.clip(c,0,1)*255).astype('u1')); dr=ImageDraw.Draw(im); f=ImageFont.truetype('fonts/cinzel700.ttf',27)
k=101
for i in range(8):
    for j in range(4):
        dr.text((j*cw+83,i*ch+48),str(k+i*4+j),font=f,fill=(38,32,22),anchor='mm')
im=im.resize((1024,1024),Image.LANCZOS); im.save('out/room/boxes_c.webp',quality=82,method=6)
nm=normal(gaussian_filter(h,1.2,mode='wrap')+brush*.004,1.6); save(nm,'boxes_n',84,1024)
# dye smoke puffs: 2x2 atlas, RG = fake normal, B = inner light, A = density
n=256; A=np.zeros((512,512,4))
for q in range(4):
    yy,xx=(np.mgrid[0:n,0:n]-n/2+.5)/(n/2); w1=fbm(n,3,40+q,6,.58)*.17; w2=fbm(n,3,60+q,6,.58)*.17
    r=np.hypot(xx+w1,yy+w2); hh=np.clip(1-r/.74,0,1); bil=fbm(n,4,80+q,5,.5); dens=np.clip(hh*1.25+bil*.11*sm(hh,0,.5)-.04,0,1); dens=sm(dens,.0,1.05)*sm(1-np.hypot(xx,yy),.02,.4)
    hf=np.sqrt(np.clip(hh,0,1))*.6+gaussian_filter(bil,5)*.045; dx=(np.roll(hf,-1,1)-np.roll(hf,1,1))*n*.17; dy=(np.roll(hf,-1,0)-np.roll(hf,1,0))*n*.17; nz=1/np.sqrt(dx*dx+dy*dy+1)
    oy,ox=(q//2)*n,(q%2)*n; A[oy:oy+n,ox:ox+n]=np.dstack([-dx*nz*.5+.5,dy*nz*.5+.5,np.clip(.5+bil*.16,0,1),dens])
Image.fromarray((np.clip(A,0,1)*255).astype('u1'),'RGBA').save('out/room/puff.webp',quality=88,method=6,exact=True)
import os; print([os.path.getsize(f'out/room/{f}.webp') for f in ('boxes_c','boxes_n','puff')])
p=Image.open('out/room/puff.webp'); bg=Image.new('RGB',(512,512),(40,40,50)); bg.paste(p.convert('RGB'),mask=p.split()[3]); s=Image.new('RGB',(1536,512)); s.paste(Image.open('out/room/boxes_c.webp').resize((512,512)),(0,0)); s.paste(Image.open('out/room/boxes_n.webp').resize((512,512)),(512,0)); s.paste(bg,(1024,0)); s.save('/tmp/t2.png')
