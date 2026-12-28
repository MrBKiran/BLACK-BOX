import bpy,bmesh,math,os
from mathutils import Vector as V, Matrix as M
D=bpy.data
def B(x,y,z): return V((x,-z,y))            # three.js coords -> blender
MATS={}
def mat(name,color=(.8,.8,.8),rough=.5,metal=0,tex=None,emis=None,es=0,alpha=1,trans=0):
    if name in MATS: return MATS[name]
    m=D.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*color,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if tex:
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=D.images.load(os.path.abspath(tex),check_existing=True); nt.links.new(t.outputs[0],b.inputs['Base Color'])
    if emis: b.inputs['Emission Color'].default_value=(*emis,1); b.inputs['Emission Strength'].default_value=es
    if trans: b.inputs['Transmission Weight'].default_value=trans
    MATS[name]=m; return m
def obj(name,me,m,uv=None,coll=None):
    o=D.objects.new(name,me); (coll or bpy.context.scene.collection).objects.link(o)
    if isinstance(m,str): m=MATS[m]
    if m: me.materials.append(m)
    if uv: boxuv(o,uv)
    return o
def from_bm(name,bm,m,uv=None,smooth=False):
    me=D.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free()
    if smooth: me.shade_smooth()
    return obj(name,me,m,uv)
def boxuv(o,s):
    me=o.data; uv=me.uv_layers.get('UV') or me.uv_layers.new(name='UV')
    for p in me.polygons:
        n=p.normal; a=[abs(c) for c in n]; k=a.index(max(a))
        for li in p.loop_indices:
            c=o.matrix_world@me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv=((c.y,c.z) if k==0 else (c.x,c.z) if k==1 else (c.x,c.y)); uv.data[li].uv=(uv.data[li].uv[0]/s,uv.data[li].uv[1]/s)
def box(name,x0,x1,y0,y1,z0,z1,m,uv=1.6,bev=0,seg=2):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts:
        v.co=B(x0+(v.co.x+.5)*(x1-x0),y0+(v.co.z+.5)*(y1-y0),z0+(-v.co.y+.5)*(z1-z0))
    if bev: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bev,segments=seg,profile=.6,affect='EDGES')
    o=from_bm(name,bm,m); 
    if bev: harden(o)
    boxuv(o,uv); return o
def harden(o,ang=40):
    o.data.shade_smooth(); 
    md=o.modifiers.new('wn','WEIGHTED_NORMAL'); md.keep_sharp=True
    o.data.set_sharp_from_angle(angle=math.radians(ang))
def lathe(name,prof,m,n=48,c=(0,0,0),uv=1.6,axis='y',cap=False,ang=35):
    """prof: [(r,y)...] revolve about vertical through c"""
    bm=bmesh.new(); rings=[]; uvl=bm.loops.layers.uv.new('UV')
    for r,y in prof: rings.append([bm.verts.new(B(c[0]+r*math.cos(2*math.pi*i/n),c[1]+y,c[2]+r*math.sin(2*math.pi*i/n))) for i in range(n)])
    s=[0]
    for a,b in zip(prof,prof[1:]): s.append(s[-1]+math.hypot(a[0]-b[0],a[1]-b[1]))
    R=max(r for r,_ in prof)
    for k in range(len(prof)-1):
        for i in range(n):
            j=(i+1)%n
            f=bm.faces.new((rings[k][i],rings[k+1][i],rings[k+1][j],rings[k][j]))
            for l,(u,v) in zip(f.loops,((i,s[k]),(i,s[k+1]),(i+1,s[k+1]),(i+1,s[k]))): l[uvl].uv=(round(2*math.pi*R/uv)*u/n if uv else u/n,v/(uv or 1))
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5); bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    o=from_bm(name,bm,m,smooth=True); o.data.set_sharp_from_angle(angle=math.radians(ang)); return o
def cyl(name,p0,p1,r,m,n=16,r1=None,uv=1):
    a,b=B(*p0),B(*p1); d=b-a; bm=bmesh.new()
    bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r,radius2=r if r1 is None else r1,depth=d.length)
    q=d.to_track_quat('Z','Y').to_matrix().to_4x4(); bm.transform(M.Translation((a+b)/2)@q)
    o=from_bm(name,bm,m,smooth=True); o.data.set_sharp_from_angle(angle=math.radians(40)); boxuv(o,uv); return o
def sphere(name,c,r,m,s=(1,1,1),seg=24):
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=seg,v_segments=seg//2,radius=r)
    for v in bm.verts: v.co=B(*c)+V((v.co.x*s[0],v.co.y*s[2],v.co.z*s[1]))
    return from_bm(name,bm,m,smooth=True)
def plate(name,outline,holes,th,m,xf,uv=2,bev=0):
    """2D outline with holes in (u,v), extruded by th, mapped by matrix xf(blender)"""
    cu=D.curves.new(name,'CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=th/2; cu.bevel_depth=bev
    for pts in [outline]+holes:
        s=cu.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u=True
        for p,q in zip(s.points,pts): p.co=(q[0],q[1],0,1)
    t=D.objects.new(name,cu); bpy.context.scene.collection.objects.link(t); bpy.context.view_layer.update()
    me=D.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); D.objects.remove(t); 
    me.transform(xf); me.materials.clear(); o=obj(name,me,m); o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(30)); boxuv(o,uv); return o
def sweep(name,path,prof,m,closed=False,uv=1.6):
    """sweep profile [(out,up)] along horizontal polyline path [(x,y,z)] ; out = left-hand normal"""
    bm=bmesh.new(); n=len(path); rings=[]
    for i,p in enumerate(path):
        P=V((p[0],p[2])); a=V((path[i-1][0],path[i-1][2])) if (i or closed) else None; b=V((path[(i+1)%n][0],path[(i+1)%n][2])) if (i<n-1 or closed) else None
        d0=(P-a).normalized() if a is not None else None; d1=(b-P).normalized() if b is not None else None
        d0=d0 or d1; d1=d1 or d0; n0=V((-d0.y,d0.x)); n1=V((-d1.y,d1.x)); nn=(n0+n1).normalized(); k=1/max(.3,nn.dot(n0))
        rings.append([bm.verts.new(B(P.x+nn.x*k*o,p[1]+u,P.y+nn.y*k*o)) for o,u in prof])
    for i in range(n if closed else n-1):
        for k in range(len(prof)-1): bm.faces.new((rings[i][k],rings[(i+1)%n][k],rings[(i+1)%n][k+1],rings[i][k+1]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); o=from_bm(name,bm,m,smooth=True); o.data.set_sharp_from_angle(angle=math.radians(35)); boxuv(o,uv); return o
def tube(name,pts,r,m,n=10,closed=False):
    cu=D.curves.new(name,'CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=max(1,n//4); cu.use_fill_caps=True
    s=cu.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u=closed
    for p,q in zip(s.points,pts): p.co=(*B(*q),1)
    t=D.objects.new(name,cu); bpy.context.scene.collection.objects.link(t); bpy.context.view_layer.update()
    me=D.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); D.objects.remove(t); me.materials.clear(); o=obj(name,me,m); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(50)); boxuv(o,1); return o
def text(name,s,size,ext,m,xf,font,bev=0,space=1.0,align='CENTER'):
    cu=D.curves.new(name,'FONT'); cu.body=s; cu.size=size; cu.extrude=ext; cu.bevel_depth=bev; cu.align_x=align; cu.align_y='CENTER'; cu.space_character=space; cu.font=D.fonts.load(os.path.abspath(font),check_existing=True); cu.resolution_u=4
    t=D.objects.new(name,cu); bpy.context.scene.collection.objects.link(t); bpy.context.view_layer.update()
    me=D.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); D.objects.remove(t); me.transform(xf); me.materials.clear(); return obj(name,me,m,uv=1)
def join(objs,name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        bpy.context.view_layer.objects.active=o
        if o.data.users>1: o.data=o.data.copy()
        for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
        o.select_set(True)
        if 'UV' not in o.data.uv_layers: boxuv(o,1)
    bpy.context.view_layer.objects.active=objs[0]; bpy.ops.object.join(); o=bpy.context.view_layer.objects.active; o.name=name; o.data.name=name; return o
def XF(ox,oy,oz,u,v,n):  # columns u,v,n given as three.js direction vectors
    m=M.Identity(4); 
    for i,c in enumerate((u,v,n)):
        b=B(*c); m[0][i],m[1][i],m[2][i]=b
    t=B(ox,oy,oz); m[0][3],m[1][3],m[2][3]=t; return m
