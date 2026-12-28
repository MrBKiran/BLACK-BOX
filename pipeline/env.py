import sys; sys.path.insert(0,'/root/work')
import bpy,math,numpy as np; from lights import *; from enc import enc
bpy.ops.wm.open_mainfile(filepath='/root/work/out/room/room.blend'); setup(); sc=bpy.context.scene
c=bpy.data.cameras.new('c'); c.type='PANO'; c.panorama_type='EQUIRECTANGULAR'; o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); o.location=B(0.2,1.75,2.0); o.rotation_euler=(math.radians(90),0,math.radians(-90)); sc.camera=o
sc.render.resolution_x=1024; sc.render.resolution_y=512; sc.cycles.samples=56; sc.cycles.use_denoising=True; sc.cycles.max_bounces=6; sc.view_settings.view_transform='Raw'; sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_depth='32'; sc.render.filepath='/root/work/out/room/env.exr'; bpy.ops.render.render(write_still=True)
r=bpy.data.images.load('/root/work/out/room/env.exr'); d=np.empty(1024*512*4,'f'); r.pixels.foreach_get(d); d=d.reshape(512,1024,4)[...,:3]; np.save('out/room/env.npy',d); print('env',np.percentile(d,[1,50,90,99,99.9]).round(3)); im=enc(d,'out/room/env.webp',92); im.save('/tmp/env.png')
