import bpy,math
from mathutils import Vector as V
def B(x,y,z): return V((x,-z,y))
SUNDIR=(0.86,-0.36,-0.07)   # travel direction, three coords
def setup(sun=True,others=True):
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.render.threads_mode='FIXED'; sc.render.threads=4
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[1].default_value=0
    if sun:
        l=bpy.data.lights.new('sun','SUN'); l.energy=11; l.color=(1,.90,.74); l.angle=math.radians(.6); o=bpy.data.objects.new('sun',l); sc.collection.objects.link(o)
        d=B(*SUNDIR).normalized(); o.rotation_mode='QUATERNION'; o.rotation_quaternion=d.to_track_quat('-Z','Y')
    bd=bpy.data.objects['backdrop']; bd.visible_shadow=False
    if others:
        def area(n,p,d,sx,sy,e,c):
            l=bpy.data.lights.new(n,'AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=e; l.color=c; o=bpy.data.objects.new(n,l); sc.collection.objects.link(o); o.location=B(*p); o.rotation_mode='QUATERNION'; o.rotation_quaternion=B(*d).to_track_quat('-Z','Y'); o.visible_camera=False; o.visible_glossy=False
        for z in (-.6,3.0,6.6): area('win',(-9.75,3.2,z),(1,-.12,0),2.0,4.2,210,(.80,.90,1))
        area('ent',(0,1.9,9.7),(0,0,-1),2.6,3.2,70,(.82,.91,1)); 
        for x in (-5.4,5.4): area('sw',(x,2.8,9.7),(0,0,-1),1.5,3,30,(.82,.91,1))
        area('lane',(9.75,2.2,2.4),(-1,0,0),1.8,2.1,38,(.75,.86,1))
        area('vault',(6.2,2.6,-9.2),(0,-1,0),1.6,1.2,120,(1,.82,.58))
        for x,z in ((-4.8,1.6),(0,3.6),(4.8,1.6)):
            l=bpy.data.lights.new('pl','POINT'); l.energy=42; l.color=(1,.80,.55); l.shadow_soft_size=.3; o=bpy.data.objects.new('pl',l); sc.collection.objects.link(o); o.location=B(x,3.8,z); o.visible_camera=False; o.visible_glossy=False
        area('staff',(-2.7,5.4,-5.2),(0,-1,0),7,1.0,95,(1,.90,.74))
        l=bpy.data.lights.new('bl','POINT'); l.energy=5; l.color=(1,.82,.55); l.shadow_soft_size=.05; o=bpy.data.objects.new('bl',l); sc.collection.objects.link(o); o.location=B(-1.78,1.29,2.59)
