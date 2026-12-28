import bpy,sys
bpy.ops.wm.open_mainfile(filepath='/root/work/out/room/room3.blend')
for m in bpy.data.materials:
    for n in list(m.node_tree.nodes):
        if n.type=='TEX_IMAGE': m.node_tree.nodes.remove(n)

import bmesh
o=bpy.data.objects['hall']; bm=bmesh.new(); bm.from_mesh(o.data); CY=1.08
def inb(v): x,y,z=v.co.x,v.co.z,-v.co.y; return -6.36<x<-1.58 and CY-.0005<y<CY+.46 and -3.262<z<-2.99
F=[f for f in bm.faces if all(inb(v) for v in f.verts)]; print('monitor faces removed',len(F)); bmesh.ops.delete(bm,geom=F,context='FACES'); bm.to_mesh(o.data)
bpy.ops.export_scene.gltf(filepath='/root/work/out/room/room.glb',export_format='GLB',export_animations=False,export_materials='EXPORT',export_image_format='NONE',export_yup=True,export_apply=True,export_normals=True)
