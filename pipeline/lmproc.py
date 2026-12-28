import sys; sys.path.insert(0,'/root/work')
import bpy,numpy as np,time
from scipy.ndimage import distance_transform_edt
A=np.load('out/room/lm_lamp.npy'); S=np.load('out/room/lm_sun.npy'); N=A.shape[0]
for nm,a in (('lamp',A),('sun',S)): v=a[...,:3][a[...,3]>.5]; print(nm,'cover',(a[...,3]>.5).mean().round(3),np.percentile(v,[1,10,50,90,99,99.9]).round(3))
c=np.minimum(A[...,:3],12)+np.minimum(S[...,:3],12); m=(A[...,3]>.5); idx=distance_transform_edt(~m,return_distances=False,return_indices=True); c=c[idx[0],idx[1]]
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=1; sc.cycles.use_denoising=True; sc.cycles.denoising_input_passes='RGB'; sc.cycles.pixel_filter_type='BOX'; sc.cycles.filter_width=.01
img=bpy.data.images.new('l',N,N,float_buffer=True,alpha=False); img.colorspace_settings.name='Linear Rec.709'; b=np.ones((N,N,4),'f'); b[...,:3]=c; img.pixels.foreach_set(b.ravel())
bpy.ops.mesh.primitive_plane_add(size=1); o=bpy.context.object; m_=bpy.data.materials.new('m'); m_.use_nodes=True; nt=m_.node_tree; nt.nodes.clear(); t=nt.nodes.new('ShaderNodeTexImage'); t.image=img; t.interpolation='Closest'; e=nt.nodes.new('ShaderNodeEmission'); u=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(t.outputs[0],e.inputs[0]); nt.links.new(e.outputs[0],u.inputs[0]); o.data.materials.append(m_)
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=1; co=bpy.data.objects.new('c',cam); co.location=(0,0,1); sc.collection.objects.link(co); sc.camera=co
sc.render.resolution_x=sc.render.resolution_y=N; sc.view_settings.view_transform='Raw'; sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_depth='32'; sc.render.filepath='/root/work/out/room/lm_dn.exr'; bpy.ops.render.render(write_still=True)
r=bpy.data.images.load('/root/work/out/room/lm_dn.exr'); d=np.empty(N*N*4,'f'); r.pixels.foreach_get(d); d=d.reshape(N,N,4)[...,:3]; print('mean',c.mean(),d.mean(), np.abs(c-d).mean()); np.save('out/room/lm_final.npy',d)
