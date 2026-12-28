import numpy as np,sys; sys.path.insert(0,'/root/work')
from scipy.ndimage import gaussian_filter,distance_transform_edt
from enc import enc
d=np.load('out/room/lm_final.npy')
for t in ('fx','fy','fz'):
    A=np.load(f'out/room/{t}_lamp.npy'); S=np.load(f'out/room/{t}_sun.npy'); m=A[...,3]>.5; c=np.minimum(A[...,:3],8)+np.minimum(S[...,:3],8); sg=1.6 if t!='fz' else 2.2
    w=gaussian_filter(m.astype('f'),(sg,sg)); c=np.dstack([gaussian_filter(c[...,k]*m,(sg,sg))/np.maximum(w,1e-4) for k in range(3)]); d[m]=c[m]; print(t,m.mean(),c[m].mean(0))
np.save('out/room/lm_final2.npy',d); enc(d,'out/room/lightmap.webp',88)
