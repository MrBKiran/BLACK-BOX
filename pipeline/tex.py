import sys,os,glob
from multiprocessing import Pool
from PIL import Image, ImageOps
sys.path.insert(0,'.'); from cast import *
def job(a):
    w,f=a; n=os.path.basename(f)[:-4]; part,kind=n.split('_',1)[1].rsplit('_',1)
    part={'equipment':'equip'}.get(part,part)
    im=Image.open(f)
    out=f'out/tex/{w}_{part}_{kind}.webp'
    if part=='opacity':
        im=im.convert('RGBA').resize((1024,1024),Image.LANCZOS); im.save(out,quality=82,alpha_quality=85,method=6,exact=True)
    elif kind=='color':
        s=2048 if part!='equip' else 512
        im.convert('RGB').resize((s,s),Image.LANCZOS).save(out,quality=78,method=6)
    elif kind=='normal':
        s=1024 if part!='equip' else 512
        im.convert('RGB').resize((s,s),Image.LANCZOS).save(out,quality=84,method=6)
    else:
        im.convert('L').resize((512,512),Image.LANCZOS).save(out,quality=70,method=6)
    return out,im.size,im.mode,os.path.getsize(out)
J=[(w,f) for w,p in CAST.items() for f in glob.glob(R+p+'/Textures/*.tga')]
with Pool(4) as p:
    r=p.map(job,J)
print(sum(x[3] for x in r)/1e6); 
for x in r[:8]: print(x)
