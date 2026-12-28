import bpy,sys,os,json,numpy as np
A='microsoft-rocketbox/'
files=[l.strip() for l in open('/tmp/anims.txt')]
i,n=int(sys.argv[1]),int(sys.argv[2])
os.makedirs('out/anims',exist_ok=True)
for f in files[i::n]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=A+f)
    nm=os.path.basename(f).split('.')[0]
    arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
    act=arm.animation_data.action if arm.animation_data else None
    fr=act.frame_range if act else None
    sc=bpy.context.scene
    # sample object-space pose matrices, compute local (parent-relative) including rest, in armature space
    s,e=int(fr[0]),int(fr[1]); bones=[b.name for b in arm.pose.bones]; par=[b.parent.name if b.parent else '' for b in arm.pose.bones]
    M=np.zeros((e-s+1,len(bones),4,4),'f4')
    for k in range(s,e+1):
        sc.frame_set(k)
        for j,b in enumerate(arm.pose.bones): M[k-s,j]=np.array(arm.matrix_world@b.matrix)
    np.savez_compressed(f'out/anims/{nm}.npz',M=M,bones=np.array(bones),par=np.array(par),fps=sc.render.fps/sc.render.fps_base)
    print('OK',nm,M.shape,sc.render.fps,flush=True)
