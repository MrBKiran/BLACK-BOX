import sys; sys.path.insert(0,'/root/work')
import bpy,bmesh,numpy as np,time,random; from mathutils import Vector as V; from lights import *
bpy.ops.wm.open_mainfile(filepath='/root/work/out/room/room2.blend'); o=bpy.data.objects['hall']; me=o.data
random.seed(2); pr=[V((random.uniform(-9.2,9.2),-random.uniform(-6.6,9.2),random.uniform(.3,5.4))) for _ in range(260)]+[V((random.uniform(4.8,7.6),random.uniform(7.9,10.4),random.uniform(.4,2.5))) for _ in range(40)]
fl=[]
for p in me.polygons:
    c=p.center; n=p.normal; pos=neg=0
    for q in (random.sample(pr[260:],30) if c.y>7.6 else random.sample(pr[:260],40)):
        d=q-c; s=d.normalized().dot(n)
        if abs(s)<.12: continue
        st=c+d.normalized()*.004; r=o.ray_cast(st,d.normalized(),distance=d.length-.004)
        if not r[0]:
            if s>0: pos+=1
            else: neg+=1
        if pos>1: break
    if neg>=2 and pos==0: fl.append(p.index)
from collections import Counter; print('flipped',len(fl),Counter(me.materials[me.polygons[i].material_index].name for i in fl), round(sum(me.polygons[i].area for i in fl),2))
S=set(fl); cn=np.empty(len(me.loops)*3,'f'); me.corner_normals.foreach_get('vector',cn); cn=cn.reshape(-1,3).copy(); old={(i,me.loops[l].vertex_index):cn[l].copy() for i in fl for l in me.polygons[i].loop_indices}
bm=bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.reverse_faces(bm,faces=[bm.faces[i] for i in fl]); bm.to_mesh(me); bm.free()
for i in fl:
    for l in me.polygons[i].loop_indices: cn[l]=-old[(i,me.loops[l].vertex_index)]
me.normals_split_custom_set([tuple(v) for v in cn]); bpy.ops.wm.save_as_mainfile(filepath='/root/work/out/room/room3.blend'); np.save('/root/work/out/room/flipped2.npy',np.array(fl))
