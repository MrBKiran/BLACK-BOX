import sys; sys.path.insert(0,'/root/work')
import bpy,bmesh,time,numpy as np; from lights import *
which=sys.argv[1]; spp=int(sys.argv[2]); res=2048
bpy.ops.wm.open_mainfile(filepath='/root/work/out/room/room3.blend'); setup(sun=(which=='sun'),others=(which!='sun')); sc=bpy.context.scene; sc.render.threads=2
o=bpy.data.objects['hall']; fl=set(p.index for p in o.data.polygons if o.data.materials[p.material_index].name in ('boxes','steel')); b=o.copy(); b.data=o.data.copy(); b.name='part'; sc.collection.objects.link(b)
for ob,keep in ((o,False),(b,True)):
    bm=bmesh.new(); bm.from_mesh(ob.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[f for f in bm.faces if (f.index in fl)!=keep],context='FACES'); bm.to_mesh(ob.data); bm.free()
for m in o.data.materials:
    if m.name in ('boxes','steel'):
        for n in m.node_tree.nodes:
            if n.type=='BSDF_PRINCIPLED': n.inputs['Metallic'].default_value=0
img=bpy.data.images.new('lm',res,res,float_buffer=True,alpha=True); img.generated_color=(0,0,0,0)
for m in b.data.materials:
    nt=m.node_tree
    for n in nt.nodes:
        if n.type=='TEX_IMAGE':
            uu=nt.nodes.new('ShaderNodeUVMap'); uu.uv_map='UV'; nt.links.new(uu.outputs[0],n.inputs[0])
    t=nt.nodes.new('ShaderNodeTexImage'); t.image=img; u=nt.nodes.new('ShaderNodeUVMap'); u.uv_map='LM'; nt.links.new(u.outputs[0],t.inputs[0]); nt.nodes.active=t
if which=='sun': bpy.data.objects['backdrop'].hide_render=True
for ob in bpy.data.objects: ob.select_set(ob is b)
bpy.context.view_layer.objects.active=b; b.data.uv_layers.active=b.data.uv_layers['LM']
sc.cycles.samples=spp; sc.cycles.max_bounces=6; sc.cycles.diffuse_bounces=5; sc.cycles.use_adaptive_sampling=False; sc.cycles.sample_clamp_indirect=8; sc.render.bake.margin=3; t0=time.time()
bpy.ops.object.bake(type='DIFFUSE',pass_filter={'INDIRECT'} if which=='sun' else {'DIRECT','INDIRECT'})
a=np.empty(res*res*4,'f'); img.pixels.foreach_get(a); np.save(f'/root/work/out/room/fz_{which}.npy',a.reshape(res,res,4)); print('BAKED',which,round(time.time()-t0,1),a.max(),(a.reshape(-1,4)[:,3]>.5).mean())
