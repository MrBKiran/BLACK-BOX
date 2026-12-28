# beams cross in the ceiling: the overlaps baked black. Fill them from the beam on either side.
import bpy,numpy as np,sys; sys.path.insert(0,'/root/work')
from scipy.ndimage import distance_transform_edt
from enc import enc
bpy.ops.wm.open_mainfile(filepath='/root/work/out/room/room3.blend'); me=bpy.data.objects['hall'].data; d=np.load('out/room/lm_final2.npy'); N=2048; uv=me.uv_layers['LM'].data
bx=[-9.6+3.2*i for i in range(7)]; bz=[-7.2+16.8*j/5 for j in range(6)]; bad=np.zeros((N,N),bool); reg=np.zeros((N,N),bool); n=0
for p in me.polygons:
    c=p.center; y=c.z
    if not(5.9<y<6.5) or me.materials[p.material_index].name!='plaster' or len(p.vertices)!=4 or p.area<1.2: continue
    P=np.array([me.vertices[v].co[:] for v in p.vertices]); U=np.array([uv[l].uv[:] for l in p.loop_indices])*N
    A=np.c_[U,np.ones(4)]; M=np.linalg.lstsq(A,P,rcond=None)[0]; lo=np.maximum(np.floor(U.min(0)).astype(int)-1,0); hi=np.minimum(np.ceil(U.max(0)).astype(int)+2,N)
    X,Y=np.meshgrid(np.arange(lo[0],hi[0])+.5,np.arange(lo[1],hi[1])+.5); W=np.einsum('ij,yxi->yxj',M,np.dstack([X,Y,np.ones_like(X)])); x,z=W[...,0],-W[...,1]; ex=P.max(0)-P.min(0); m=.235
    b=np.zeros(X.shape,bool)
    if ex[1]>ex[0]:   # runs along z, crossed by x beams
        for q in bz: b|=np.abs(z-q)<m
    else:
        for q in bx: b|=np.abs(x-q)<m
    bad[lo[1]:hi[1],lo[0]:hi[0]]|=b; n+=1
    sub=d[lo[1]:hi[1],lo[0]:hi[0]]; ok=~b
    if ok.sum()>4: i=distance_transform_edt(~ok,return_distances=False,return_indices=True); sub[b]=sub[i[0],i[1]][b]
print('faces',n,bad.sum()); np.save('out/room/lm_final3.npy',d); enc(d,'out/room/lightmap.webp',88)
