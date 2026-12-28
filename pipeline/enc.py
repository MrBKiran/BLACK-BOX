import numpy as np,sys; from PIL import Image
K=40.;L=np.log2(1+16*K)
def enc(v,out,q,flip=True):
    s=np.log2(1+np.clip(v,0,16)*K)/L*255; s=s+np.random.default_rng(1).uniform(-.5,.5,s.shape[:2])[...,None]*.9
    im=Image.fromarray(np.clip(s+.5,0,255).astype('u1')[::-1] if flip else np.clip(s+.5,0,255).astype('u1')); im.save(out,quality=q,method=6); return im
if __name__=='__main__':
    d=np.load('out/room/lm_final.npy'); im=enc(d,'out/room/lightmap.webp',88); im.resize((1000,1000)).save('/tmp/lm.png'); import os; print(os.path.getsize('out/room/lightmap.webp'))
