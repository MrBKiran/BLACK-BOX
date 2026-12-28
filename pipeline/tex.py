import sys,os,glob
from multiprocessing import Pool
from PIL import Image, ImageOps
sys.path.insert(0,'.'); from cast import *
def job(a):
    w,f=a; n=os.path.basename(f)[:-4]; part,kind=n.split('_',1)[1].rsplit('_',1)
    part={'equipment':'equip'}.get(part,part)
    if part.startswith('glasses'): return f,(0,0),'',0
    extra=w in ('walter','grace','marcus','arjun','nina','helen','kit','samuel')
    im=Image.open(f)
    out=f'out/tex/{w}_{part}_{kind}.webp'
    if part=='opacity':
        im=im.convert('RGBA').resize((1024,1024),Image.LANCZOS); im.save(out,quality=70,alpha_quality=70,method=6,exact=True)
    elif kind=='color':
        s=512 if part=='equip' else 2048 if not extra else 1536 if part=='body' else 1280
        im.convert('RGB').resize((s,s),Image.LANCZOS).save(out,quality=74 if extra or part=='head' else 70,method=6)
    elif kind=='normal':
        s=512 if part=='equip' else 1024 if not extra else 768
        im.convert('RGB').resize((s,s),Image.LANCZOS).save(out,quality=78 if extra else 84,method=6)
    else:
        im.convert('L').resize((512,512),Image.LANCZOS).save(out,quality=70,method=6)
    return out,im.size,im.mode,os.path.getsize(out)
ONLY=sys.argv[1:]
J=[(w,f) for w,p in CAST.items() for f in glob.glob(R+p+"/Textures/*.tga") if not ONLY or w in ONLY]
with Pool(4) as p:
    r=p.map(job,J)
print(sum(x[3] for x in r)/1e6); 
for x in r[:8]: print(x)
