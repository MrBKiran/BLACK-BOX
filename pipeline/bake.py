import sys; sys.path.insert(0,'/root/work')
import bpy,time; from lights import *
which=sys.argv[1]; res=int(sys.argv[2]); spp=int(sys.argv[3])
bpy.ops.wm.open_mainfile(filepath='/root/work/out/room/room.blend'); setup(sun=(which=='sun'),others=(which!='sun'))
bpy.context.scene.render.threads=int(sys.argv[4])
sc=bpy.context.scene; o=bpy.data.objects['hall']
img=bpy.data.images.new('lm',res,res,float_buffer=True,alpha=True); img.generated_color=(0,0,0,0)
for m in o.data.materials:
    nt=m.node_tree; t=nt.nodes.new('ShaderNodeTexImage'); t.image=img; u=nt.nodes.new('ShaderNodeUVMap'); u.uv_map='LM'; nt.links.new(u.outputs[0],t.inputs[0]); nt.nodes.active=t
    for n in nt.nodes:
        if n.type=='TEX_IMAGE' and n is not t: 
            uu=nt.nodes.new('ShaderNodeUVMap'); uu.uv_map='UV'; nt.links.new(uu.outputs[0],n.inputs[0])
if which=='sun': bpy.data.objects['backdrop'].hide_render=True
for ob in bpy.data.objects: ob.select_set(ob is o)
bpy.context.view_layer.objects.active=o; o.data.uv_layers.active=o.data.uv_layers['LM']
sc.cycles.samples=spp; sc.cycles.max_bounces=6; sc.cycles.diffuse_bounces=5; sc.cycles.use_adaptive_sampling=False; sc.cycles.sample_clamp_indirect=8
sc.render.bake.margin=6; t0=time.time()
bpy.ops.object.bake(type='DIFFUSE',pass_filter={'INDIRECT'} if which=='sun' else {'DIRECT','INDIRECT'})
import numpy as np; a=np.empty(res*res*4,'f'); img.pixels.foreach_get(a); np.save(f'/root/work/out/room/lm_{which}.npy',a.reshape(res,res,4)); print('BAKED',which,time.time()-t0,a.max(),a.mean())
