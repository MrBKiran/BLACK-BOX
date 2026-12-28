import numpy as np; from PIL import Image
im=np.asarray(Image.open('out/room/floor_c.webp').convert('RGB')).astype(float)/255; N=2048; T=N//4
y,x=np.mgrid[0:N,0:N]; par=((y//T+x//T)%2)[...,None]
light=im**1.15*np.array([.70,.655,.585]); dark=im*np.array([1.25,1.12,1.10])+np.array([.028,.026,.024])
o=np.where(par==0,light,dark); d=np.minimum(np.minimum(x%T,T-1-x%T),np.minimum(y%T,T-1-y%T)); o=np.where((d<3)[...,None],im,o)
Image.fromarray((np.clip(o,0,1)*255).astype('u1')).save('out/room/floor_c.webp',quality=88,method=6)
