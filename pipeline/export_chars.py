import bpy,sys,os,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from cast import *
who=sys.argv[1:] or list(CAST)
MIX={
 'fear':{'AK_03_BrowInnerUp':1,'AK_21_EyeWideLeft':.8,'AK_22_EyeWideRight':.8,'AK_46_MouthStretchLeft':.7,'AK_47_MouthStretchRight':.7,'AK_25_JawOpen':.22,'AK_30_MouthFrownLeft':.4,'AK_31_MouthFrownRight':.4},
 'shout':{'AK_25_JawOpen':.85,'AK_01_BrowDownLeft':.7,'AK_02_BrowDownRight':.7,'AK_48_MouthUpperUpLeft':.5,'AK_49_MouthUpperUpRight':.5,'AK_34_MouthLowerDownLeft':.5,'AK_35_MouthLowerDownRight':.5,'AK_50_NoseSneerLeft':.4,'AK_51_NoseSneerRight':.4,'AK_46_MouthStretchLeft':.3,'AK_47_MouthStretchRight':.3},
 'grim':{'AK_01_BrowDownLeft':.9,'AK_02_BrowDownRight':.9,'AK_19_EyeSquintLeft':.5,'AK_20_EyeSquintRight':.5,'AK_36_MouthPressLeft':.7,'AK_37_MouthPressRight':.7},
 'shock':{'AK_25_JawOpen':.55,'AK_21_EyeWideLeft':1,'AK_22_EyeWideRight':1,'AK_03_BrowInnerUp':.8,'AK_04_BrowOuterUpLeft':.8,'AK_05_BrowOuterUpRight':.8},
 'blink':{'AK_09_EyeBlinkLeft':1,'AK_10_EyeBlinkRight':1},
 'smirk':{'AK_44_MouthSmileLeft':.55,'AK_45_MouthSmileRight':.12,'AK_19_EyeSquintLeft':.35,'AK_20_EyeSquintRight':.35},
}
for w in who:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    p=R+CAST[w]; n=os.path.basename(p)
    bpy.ops.import_scene.fbx(filepath=f'{p}/Export/{n}_facial.fbx',use_anim=False)
    arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
    ms=[o for o in bpy.data.objects if o.type=='MESH']
    print(w,[ (m.name,len(m.data.vertices),[x.name for x in m.data.materials]) for m in ms], [o.name for o in bpy.data.objects if o.type not in('MESH','ARMATURE')])
    for m in ms:   # no spectacles: their lenses are a flat picture
        gi=[i for i,x in enumerate(m.data.materials) if 'glasses' in x.name.lower()]
        if gi:
            import bmesh; bm=bmesh.new(); bm.from_mesh(m.data); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index in gi],context='FACES'); bm.to_mesh(m.data); bm.free(); m.data.materials.pop(index=gi[0])
    for m in ms:
        if m.data.shape_keys:
            kb=m.data.shape_keys.key_blocks; import numpy as np
            N=len(m.data.vertices)
            def get(k):
                a=np.empty(N*3,'f'); kb[k].data.foreach_get('co',a); return a
            base=get(kb[0].name); res={}
            for nm,mx in MIX.items():
                a=base.copy()
                for k,wt in mx.items():
                    if k in kb.keys(): a+=wt*(get(k)-base)
                    else: print('missing',k)
                res[nm]=a
            for k in list(kb)[1:][::-1]: m.shape_key_remove(k)
            for nm,a in res.items():
                k=m.shape_key_add(name=nm,from_mix=False); k.data.foreach_set('co',a)
    for o in bpy.data.objects: o.select_set(o in ms or o==arm)
    bpy.context.view_layer.objects.active=arm
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
    arm.animation_data_clear()
    for i,m in enumerate(ms): m.name=f'{w}_mesh{i or ""}'
    for m in ms:
        for mt in m.data.materials:
            nm=mt.name.lower(); mt.name='body' if 'body' in nm else 'head' if 'head' in nm else 'opacity' if 'opacity' in nm else 'equip' if 'equip' in nm else nm
            mt.use_nodes=True
    bpy.ops.export_scene.gltf(filepath=f'out/chars/{w}.glb',export_format='GLB',use_selection=True,export_animations=False,export_morph=True,export_morph_normal=True,export_skins=True,export_materials='EXPORT',export_image_format='NONE',export_yup=True,export_all_influences=False,export_influence_nb=4,export_def_bones=False)
