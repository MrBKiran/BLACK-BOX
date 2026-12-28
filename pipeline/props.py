import sys; sys.path.insert(0,'/root/work')
import bpy,math,random
from lib3d import *
from mathutils import Matrix, noise
bpy.ops.wm.read_factory_settings(use_empty=True)
for n,c,r,m in (('gunmetal',(.035,.036,.04),.42,.9),('polymer',(.018,.018,.02),.62,0),('blued',(.05,.055,.075),.28,1),('nickel',(.62,.60,.56),.24,1),('woodgrip',(.20,.085,.035),.42,0),('canvas',(.215,.170,.098),.95,0),('web',(.105,.080,.045),.88,0),('leather',(.075,.032,.016),.55,0),('zip',(.55,.5,.4),.35,1),('alu',(.66,.67,.69),.34,1),('rubber',(.02,.02,.02),.8,0),('screen',(.02,.02,.025),.12,0),('phonebody',(.02,.022,.028),.25,.4),('phonebody2',(.75,.70,.66),.3,.2),('noteedge',(.62,.66,.56),.9,0),('noteface',(.5,.6,.5),.8,0),('band',(.72,.60,.30),.8,0),('tag',(.13,.035,.42),.5,0),('case',(.80,.56,.22),.26,1),('copper',(.72,.38,.22),.28,1),('lead',(.36,.36,.38),.5,1),('ceramic',(.82,.80,.75),.18,0),('plastic',(.75,.74,.70),.45,0),('plasticd',(.03,.03,.035),.45,0),('lens',(.01,.01,.02),.05,0),('led',(1,.05,.03),.4,0),('vaultsteel',(.50,.51,.53),.32,1),('vaultbrass',(.72,.50,.22),.25,1),('boxdoor',(.6,.5,.34),.38,1),('paperplan',(.8,.8,.75),.85,0),('dial',(.85,.83,.76),.6,0),('hand',(.02,.02,.02),.4,0),('red',(.7,.02,.03),.35,0),('traysteel',(.42,.43,.45),.4,1),('velvet',(.012,.040,.028),.95,0),('dark',(.03,.03,.034),.5,0)): mat(n,c,r,m)
OUT=[]
def group(name,objs):
    o=join(objs,name)
    for u in [u for u in o.data.uv_layers if u.name!='UV']: o.data.uv_layers.remove(u)
    OUT.append(o); return o
def poly(name,pts,x0,x1,m,bev=.0015,seg=2):   # side profile (z,y) extruded along x
    bm=bmesh.new(); a=[bm.verts.new(B(x0,y,z)) for z,y in pts]; b=[bm.verts.new(B(x1,y,z)) for z,y in pts]; bm.faces.new(a); bm.faces.new(b[::-1]); n=len(pts)
    for i in range(n): bm.faces.new((a[i],b[i],b[(i+1)%n],a[(i+1)%n]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    if bev: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bev,segments=seg,profile=.6,affect='EDGES')
    o=from_bm(name,bm,m); harden(o,35); boxuv(o,.1); return o
Zc=lambda n,z0,z1,x,y,r,m,k=16: cyl(n,(x,y,z0),(x,y,z1),r,m,k,uv=.1)
# ---- 9 mm pistol
g=[poly('sl',[(-.060,.036),(-.060,.064),(-.052,.0675),(.128,.0675),(.133,.062),(.133,.040),(.128,.036)],-.0125,.0125,'gunmetal',.0022,3)]
for i in range(6): g.append(box('ser',-.0131,.0131,.040,.064,-.055+i*.0052,-.0527+i*.0052,'polymer',.1,.0004,1))
g+=[poly('fr',[(-.052,.016),(-.056,.036),(.122,.036),(.122,.022),(.060,.020),(.052,.018)],-.0118,.0118,'polymer',.002)]
g+=[poly('gr',[(-.052,.036),(.010,.034),(.004,.012),(-.022,-.074),(-.064,-.070),(-.047,.004)],-.0135,.0135,'polymer',.0045,3)]
g+=[tube('tg',[(0,.020,.052),(0,-.002,.050),(0,-.010,.040),(0,-.010,.022),(0,.0,.008)],.0035,'polymer',8),tube('tr',[(0,.02,.034),(0,.006,.030),(0,-.004,.034)],.0032,'gunmetal',8),Zc('bo',.126,.1355,0,.053,.0070,'gunmetal'),Zc('bo2',.130,.1360,0,.053,.0046,'lens'),box('fs',-.0018,.0018,.0675,.0715,.118,.124,'polymer',.1),box('rs',-.008,.008,.0675,.0725,-.052,-.044,'polymer',.1,.0006,1),box('ej',.0127,.0130,.0465,.0655,.010,.040,'lens',.1),box('mag',-.0125,.0125,-.080,-.0735,-.066,-.020,'polymer',.1,.002)]
group('pistol',g)
# ---- .38 revolver, nickel
g=[Zc('bar',.030,.128,0,.050,.0078,'nickel',20),Zc('mu',.1275,.1287,0,.050,.0048,'lens'),poly('rib',[(.030,.055),(.030,.063),(.120,.061),(.126,.052)],-.0028,.0028,'nickel',.0008),Zc('und',.030,.095,0,.0355,.0048,'nickel'),poly('fsi',[(.104,.060),(.112,.070),(.122,.070),(.124,.060)],-.0014,.0014,'nickel',.0004)]
g+=[poly('frm',[(-.048,.018),(-.050,.052),(-.030,.064),(.032,.064),(.032,.022),(.020,.014),(-.018,.012)],-.0075,.0075,'nickel',.0022)]
cy=[Zc('cyl',-.022,.026,0,.040,.0190,'nickel',36)]
for i in range(6):
    a=math.pi/3*i+math.pi/6; cy.append(Zc('ch',.0255,.0266,.0118*math.cos(a),.040+.0118*math.sin(a),.0052,'lens',12))
    a+=math.pi/6; cy.append(Zc('fl',-.004,.0262,.0195*math.cos(a),.040+.0195*math.sin(a),.0036,'gunmetal',10))
g+=cy+[poly('hm',[(-.050,.050),(-.066,.066),(-.060,.072),(-.040,.060)],-.0035,.0035,'nickel',.001),tube('tg',[(0,.016,.026),(0,-.006,.022),(0,-.012,.008),(0,-.008,-.008),(0,.010,-.014)],.003,'nickel',8),tube('tr',[(0,.014,.008),(0,.002,.004),(0,-.006,.009)],.0028,'nickel',8),poly('gp',[(-.044,.046),(-.018,.014),(-.026,-.012),(-.024,-.050),(-.040,-.066),(-.064,-.060),(-.062,-.030),(-.052,.006),(-.056,.034)],-.0145,.0145,'woodgrip',.006,3)]
group('revolver',g)
# ---- pump shotgun, origin at the grip
g=[poly('st',[(-.030,.028),(-.060,.022),(-.36,.012),(-.362,-.112),(-.350,-.118),(-.10,-.030),(-.040,-.026),(-.012,-.004)],-.0165,.0165,'woodgrip',.008,3),box('pad',-.0165,.0165,-.118,.012,-.372,-.360,'rubber',.1,.004),
   poly('rc',[(-.036,.000),(-.036,.052),(-.020,.066),(.170,.066),(.178,.060),(.178,.004),(.05,-.002)],-.0165,.0165,'gunmetal',.003,3),Zc('br',.170,.70,0,.052,.0112,'gunmetal',20),Zc('brm',.6995,.7008,0,.052,.0088,'lens'),Zc('tu',.170,.60,0,.024,.0118,'gunmetal',20),Zc('tuc',.598,.612,0,.024,.0132,'gunmetal',20),box('bnd',-.006,.006,.024,.054,.585,.597,'gunmetal',.1,.002),sphere('bead',(0,.0655,.692),.0026,'case',seg=10),tube('tg',[(0,.0,.052),(0,-.024,.046),(0,-.030,.028),(0,-.024,.010),(0,-.002,.004)],.0036,'gunmetal',8),tube('tr',[(0,0,.030),(0,-.012,.026),(0,-.021,.031)],.003,'gunmetal',8),box('ejp',.0163,.0170,.030,.054,.066,.136,'lens',.1)]
fo=lathe('fo',[(.0125,-.085),(.0205,-.080),(.0215,-.06)]+[(.0215-.0018*(i%2),-.055+i*.0075) for i in range(16)]+[(.0215,.066),(.0195,.084),(.0125,.088)],'woodgrip',24); fo.data.transform(XF(0,.024,.400,(1,0,0),(0,1,0),(0,0,1))); fo.data.transform(Matrix.Identity(4)); g.append(fo)
group('shotgun',g)
# ---- duffel: a canvas holdall, long axis x, with an 'open' shape for the burst
bm=bmesh.new(); uvl=bm.loops.layers.uv.new('UV'); NU,NV=84,64; L=.275
def pt(i,j):
    """cross-section: flat on the floor, soft shoulders; ends are nearly flat panels with a rounded lip"""
    u=-1+2*i/NU; a=2*math.pi*j/NV; c,s_=math.cos(a),math.sin(a); au=abs(u)
    lip=1.0 if au<.86 else math.sqrt(max(0.,1-((au-.86)/.14)**2.6))*.985+.015
    n_=3.1; r=(abs(c)**n_+abs(s_)**n_)**(-1/n_); hy=.128 if s_>0 else .120; z=.156*c*r; y=hy*s_*r
    if s_>0: y+=.016*(1-(z/.156)**2)*(1-.35*au*au); z*=1-.13*s_          # the top gathers in towards the zip
    sagm=.010*math.exp(-((au-.45)/.30)**2)*max(0,s_); y-=sagm
    x=L*(u if au<.86 else math.copysign(.86+.14*math.sin(min(1,(au-.86)/.14)*math.pi/2),u))
    q=V((x*7,y*9+3,z*9)); f=noise.noise(q); ridge=(1-abs(noise.noise(V((x*13+y*5,y*11+7,z*11)))*2))**3; g=noise.noise(V((x*34,y*30,z*30+7)))
    pull=.010*math.exp(-((au-.436)/.05)**2)                                   # straps bite into the cloth
    k=(f*.012+ridge*.0075*(.4+.6*au)+g*.0024-pull*.55)*(1 if lip>.4 else .25); m=math.hypot(y,z) or 1
    return [x,(y+y/m*k)*lip,(z+z/m*k)*lip]
vs=[[bm.verts.new(B(*pt(i,j))) for j in range(NV)] for i in range(NU+1)]
top=NV//4
for i in range(NU):
    for j in range(NV):
        f=bm.faces.new((vs[i][j],vs[i][(j+1)%NV],vs[i+1][(j+1)%NV],vs[i+1][j]))
        for l,(a,b) in zip(f.loops,((i,j),(i,j+1),(i+1,j+1),(i+1,j))): l[uvl].uv=(a/NU*4,b/NV*6)
edges=[e for i in range(8,NU-8) for e in vs[i][top].link_edges if e.other_vert(vs[i][top]) is vs[i+1][top]]
bmesh.ops.split_edges(bm,edges=edges); bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
bag=from_bm('bag',bm,'canvas',smooth=True)
bag.shape_key_add(name='Basis'); sk=bag.shape_key_add(name='open')
cent={}
for p in bag.data.polygons:
    for v in p.vertices: cent.setdefault(v,[]).append(p.center)
for v in bag.data.vertices:
    c=v.co; ang=math.atan2(c.z,-c.y); d=abs(math.atan2(math.sin(ang-math.pi/2),math.cos(ang-math.pi/2))); u=c.x/L; w=max(0,1-(u/.86)**4)*math.exp(-(d/.55)**2)
    if w>.001:
        sgn=1 if sum((-q.y) for q in cent[v.index])/len(cent[v.index])>0 else -1
        sk.data[v.index].co=c+V((.010*noise.noise(V((u*9,sgn,4)))*w,-sgn*.092*w,(.034+.030*noise.noise(V((u*5,sgn*3,1)))+.014*noise.noise(V((u*17,sgn*3,5))))*w))
def ribbon(name,pts,w,th,m,out):   # flat webbing: w wide, lying against the bag, `out` gives the outward direction at each point
    bm=bmesh.new(); uv=bm.loops.layers.uv.new('UV'); rows=[]; n=len(pts)
    for i,p in enumerate(pts):
        t=(V(pts[min(i+1,n-1)])-V(pts[max(i-1,0)])).normalized(); o_=V(out(i,p)); o_=(o_-t*o_.dot(t)).normalized(); s_=t.cross(o_); q=V(p); rows.append([bm.verts.new(B(*(q+s_*(a*w/2)+o_*(b*th/2)))) for a,b in ((-1,-1),(-.94,1),(-.5,1.25),(.5,1.25),(.94,1),(1,-1))])
    for i in range(n-1):
        for j in range(6):
            f=bm.faces.new((rows[i][j],rows[i][(j+1)%6],rows[i+1][(j+1)%6],rows[i+1][j]))
            for l,(a,b) in zip(f.loops,((i,j),(i,j+1),(i+1,j+1),(i+1,j))): l[uv].uv=(b/6*.5,a*.12)
    bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); o=from_bm(name,bm,m,smooth=True); harden(o,45); return o
g2=[]
def girth(x,a0,a1,step=6,lift=.002):   # points round the bag at x, from the real surface
    i=round((x/L+1)/2*NU); out=[]
    for d in range(a0,a1+1,step): j=d/360*NV; j0=int(math.floor(j)); u=j-j0; p,q=pt(i,j0%NV),pt(i,(j0+1)%NV); y,z=p[1]*(1-u)+q[1]*u,p[2]*(1-u)+q[2]*u; m=math.hypot(y,z); out.append((x,y*(1+lift/m),z*(1+lift/m)))
    return out
rad=lambda i,p:(0,p[1],p[2])
for x in (-.12,.12): g2.append(ribbon('st',girth(x,-222,42),.032,.003,'web',rad))
for s in (1,-1):   # two carrying handles, stitched on low and standing up in a loop
    a=girth(-.12,20 if s>0 else 124,56 if s>0 else 160); b=girth(.12,20 if s>0 else 124,56 if s>0 else 160)
    if s<0: a=a[::-1]; b=b[::-1]
    A,B_=V(a[-1]),V(b[-1]); arch=[]
    for k in range(1,22): u=k/22; e=math.sin(math.pi*u); h=e**.55; arch.append((A.x+(B_.x-A.x)*(u-.10*math.sin(2*math.pi*u)),A.y+.120*h,A.z*(1-.42*h)))
    P_=[tuple(q) for q in a]+arch+[tuple(q) for q in b[::-1]]; g2.append(ribbon('hd',P_,.030,.0035,'web',lambda i,p,s=s:(0,.35,s)))
    top_=[q for q in arch if q[1]>arch[10][1]-.016]; g2.append(tube('wr',top_,.0125,'leather',10))
z0,z1=8,NU-8; zp=[pt(i,top) for i in range(z0-3,z1+4)]
for s in (1,-1): pass
g2.append(ribbon('zt0',[(p[0],p[1]+.0012,p[2]) for p in zp[:4]],.024,.0016,'web',lambda i,p:(0,1,0))); g2.append(ribbon('zt1',[(p[0],p[1]+.0012,p[2]) for p in zp[-4:]],.024,.0016,'web',lambda i,p:(0,1,0)))
g2.append(box('pull',pt(z1,top)[0]-.004,pt(z1,top)[0]+.010,pt(z1,top)[1]+.001,pt(z1,top)[1]+.006,-.006,.006,'zip',.1,.0015)); g2.append(tube('pl',[(pt(z1,top)[0]+.008,pt(z1,top)[1]+.004,0),(pt(z1,top)[0]+.020,pt(z1,top)[1]+.004,.003),(pt(z1,top)[0]+.034,pt(z1,top)[1]-.002,.004)],.0028,'leather',8))
for s in (1,-1):   # piping round both ends, a grab loop and a ring for the shoulder strap
    i=round((s*.86+1)/2*NU); g2.append(tube('pp',[pt(i,j) for j in range(0,NV,2)],.0042,'leather',7,True)); e=pt(NU if s>0 else 0,0)[0]
    g2.append(tube('dr',[(s*(L+.004),.095+.013*math.sin(a),.016*math.cos(a)) for a in [2*math.pi*k/14 for k in range(14)]],.0026,'zip',7,True))
sh=[(-L-.004,.082,0),(-.262,.05,.10),(-.20,-.02,.166),(-.08,-.066,.176),(.06,-.070,.178),(.18,-.030,.170),(.262,.04,.11),(L+.004,.082,0)]; S_=[]
for k in range(len(sh)-1):
    p0,p1,p2,p3=(V(sh[max(0,min(len(sh)-1,k+d))]) for d in(-1,0,1,2))
    for u in (0,.25,.5,.75): S_.append(tuple(.5*((2*p1)+(p2-p0)*u+(2*p0-5*p1+4*p2-p3)*u*u+(3*p1-p0-3*p2+p3)*u**3)))
g2.append(ribbon('sh',S_+[sh[-1]],.034,.003,'web',lambda i,p:(p[0]*.6,.25,1 if p[2]>.02 else .4))); g2.append(box('bk',.050,.094,-.090,-.050,.1775,.1835,'zip',.1,.002))
st=group('duffel_straps',g2); OUT.append(bag); bag.name='duffel_bag'
# interior: dark liner with visible note stacks
g=[lathe('ln',[(.001,-.24),(.10,-.235),(.125,-.2),(.125,.2),(.10,.235),(.001,.24)],'dark',24)]; g[0].data.transform(XF(0,0,0,(0,0,1),(0,1,0),(1,0,0)))
random.seed(5)
for i in range(16):
    x,z=random.uniform(-.17,.17),random.uniform(-.06,.06); o=box('s',-.078,.078,-.006,.006,-.033,.033,'noteedge',.156,.0008,1); o2=box('b',-.017,.017,-.0063,.0063,-.0333,.0333,'band',.1); 
    m=Matrix.Translation(B(x,.075+random.uniform(0,.04),z))@Matrix.Rotation(random.uniform(0,6),4,'Z')@Matrix.Rotation(random.uniform(-.7,.7),4,'X'); o.data.transform(m); o2.data.transform(m); g+=[o,o2]
group('duffel_inside',g)
# ---- slim aluminium case; origin = handle
g=[box('b',-.026,.026,-.295,-.035,-.185,.185,'alu',.4,.008,3)]
for i in range(9): z=-.150+i*.0375; g+=[box('rb',sx*.0262-.0012,sx*.0262+.0012,-.275,-.055,z-.006,z+.006,'alu',.4,.001,1) for sx in (1,-1)]
g+=[box('sm',-.0275,.0275,-.168,-.162,-.1865,.1865,'gunmetal',.1),tube('h',[(0,-.036,-.055),(0,-.006,-.050),(0,0,-.040),(0,0,.040),(0,-.006,.050),(0,-.036,.055)],.0075,'rubber',10)]
for z in (-.115,.115): g+=[box('lt',-.010,.010,-.045,-.030,z-.018,z+.018,'nickel',.1,.002),box('ltb',-.0285,-.0262,-.075,-.045,z-.012,z+.012,'nickel',.1,.001)]
g.append(box('dk',.0262,.0282,-.215,-.115,-.075,.055,'paperplan',.13)); group('case',g)
# ---- phones
def phone(n,body):
    o=box('p',-.0365,.0365,-.0755,.0755,-.0042,.0042,body,.1,.0038,3); s=box('s',-.0335,.0335,-.0715,.0715,.0040,.0045,'screen',.1); 
    uv=s.data.uv_layers['UV']
    for p in s.data.polygons:
        for li in p.loop_indices: c=s.data.vertices[s.data.loops[li].vertex_index].co; uv.data[li].uv=((c.x+.0335)/.067,(c.z+.0715)/.143)
    g=[o,s,box('cm',.010,.030,.045,.068,-.0060,-.0040,'lens',.1,.0015)]; o=join(g,n); OUT.append(o)
phone('phone','phonebody'); phone('wphone','phonebody2')
# ---- note stacks (z long, y thick)
def stack(n,dye):
    g=[box('s',-.033,.033,-.006,.006,-.078,.078,'noteedge',.156,.0008,1)]
    for y0,y1 in ((.0060,.0064),(-.0064,-.0060)):
        f=box('f',-.0328,.0328,y0,y1,-.0778,.0778,'noteface',.1); uv=f.data.uv_layers['UV']
        for p in f.data.polygons:
            for li in p.loop_indices: c=f.data.vertices[f.data.loops[li].vertex_index].co; uv.data[li].uv=((-c.y+.0778)/.1556,(c.x+.0328)/.0656)
        g.append(f)
    g.append(box('b',-.0335,.0335,-.0068,.0068,-.018,.018,'band',.1,.0003,1))
    if dye: g+=[box('t',-.010,.010,.0068,.0088,-.012,.012,'tag',.1,.0008,1),tube('w',[(.010,.008,.004),(.022,.009,.012),(.030,.007,.022)],.0009,'tag',6)]
    o=join(g,n); OUT.append(o)
stack('dyepack',True); stack('strap',False)
g=[box('t0',-.19,.13,0,.004,-.095,.095,'traysteel',.3,.001,1)]
for a,b,c,d in ((-.19,.13,-.095,-.091),(-.19,.13,.091,.095),(-.19,-.186,-.095,.095),(.126,.13,-.095,.095),(-.085,-.081,-.09,.09),(.021,.025,-.09,.09)): g.append(box('t1',a,b,0,.022,c,d,'traysteel',.3,.0008,1))
g.append(box('t2',-.186,.126,.004,.0048,-.09,.09,'velvet',.3)); group('tray',g)
# ---- ammunition (z forward, real size, metres)
def zl(n,prof,m,k=28): o=lathe(n,prof,m,k); o.data.transform(XF(0,0,0,(1,0,0),(0,1,0),(0,0,1))); return o
r=.0045; g=[zl('b9',[(.0001,-.0072),(r*.93,-.0072),(r,-.0062),(r,.0002),(r*.97,.0024),(r*.86,.0048),(r*.64,.0066),(r*.34,.0076),(.0001,.0079)],'copper')]; group('bullet9',g)
r=.00455; g=[zl('b38',[(.0001,-.0088),(r*.85,-.0088),(r,-.0078),(r,-.0050),(r*.93,-.0046),(r*.93,-.0036),(r,-.0032),(r,-.0012),(r*.93,-.0008),(r*.93,.0002),(r,.0006),(r*.97,.0030),(r*.84,.0056),(r*.6,.0074),(r*.3,.0083),(.0001,.0086)],'lead')]; group('bullet38',g)
r=.0049; g=[zl('cs',[(.0001,-.0095),(r*.99,-.0095),(r,-.0091),(r,-.0083),(r*.86,-.0080),(r*.86,-.0068),(r*.98,-.0060),(r*.965,.0095),(r*.88,.0095),(r*.88,-.0050),(.0001,-.0055)],'case'),zl('pr',[(.0001,-.0097),(r*.42,-.0097),(r*.45,-.0094)],'nickel')]; group('casing',g)
# ---- ceiling camera, looks along +z
g=[cyl('w',(0,.02,-.32),(0,.02,-.30),.055,'plastic',24),cyl('a',(0,.02,-.31),(0,.02,-.17),.014,'plastic',12),sphere('j',(0,.02,-.165),.024,'plastic',seg=16),box('bd',-.042,.042,-.034,.040,-.155,.085,'plastic',.2,.010,3),box('hd',-.048,.048,.040,.047,-.150,.125,'plastic',.2,.003,2),Zc('ln',.080,.098,0,.003,.030,'plasticd',24),Zc('ln2',.097,.0985,0,.003,.022,'lens',24),sphere('led',(.026,.028,.0855),.0032,'led',seg=10)]
group('camera',g)
g=[box('k',-.055,.055,-.09,.09,0,.022,'plasticd',.2,.004,2),box('ks',-.040,.040,.040,.075,.022,.0228,'screen',.1)]
for i in range(12): x,y=-.028+(i%3)*.028,.020-(i//3)*.026; g.append(box('kb',x-.010,x+.010,y-.009,y+.009,.022,.0255,'plastic',.1,.0015,1))
group('keypad',g)
g=[box('a',-.035,.035,-.010,.012,-.035,.035,'plasticd',.2,.003,2),cyl('ab',(0,-.010,0),(0,-.022,0),.019,'red',24)]; group('alarm',g)
# ---- cup & saucer
g=[lathe('cup',[(.0001,.004),(.022,.004),(.026,.0),(.029,.003),(.036,.030),(.040,.062),(.0415,.070),(.0395,.070),(.037,.060),(.033,.030),(.026,.008),(.0001,.0075)],'ceramic',36),tube('ch',[(.037,.055,0),(.055,.056,0),(.062,.042,0),(.055,.026,0),(.036,.022,0)],.0042,'ceramic',8)]; group('cup',g)
group('saucer',[lathe('sa',[(.0001,.003),(.028,.002),(.032,.0),(.040,.003),(.070,.014),(.072,.016),(.068,.0155),(.040,.007),(.0001,.006)],'ceramic',40)])
# ---- deposit box 117: door (hinge at x=0, opens), inner box
g=[box('d',0,.60,-.16,.16,0,.028,'boxdoor',.4,.004,2),box('np',.24,.36,.055,.105,.028,.0295,'vaultbrass',.2,.001,1)]
for x in (.24,.36): g.append(cyl('kh',(x,-.03,.028),(x,-.03,.034),.017,'nickel',18)); g.append(box('kk',x-.0015,x+.0015,-.036,-.024,.034,.0345,'lens',.1))
g.append(text('n117','117',.040,.0006,'lens',XF(.30,.080,.0298,(1,0,0),(0,1,0),(0,0,1)),'fonts/cinzel700.ttf')); group('box117_door',g)
g=[box('i',0,.60,-.16,-.155,-.34,0,'boxdoor',.4),box('i',0,.60,.155,.16,-.34,0,'boxdoor',.4),box('i',0,.005,-.16,.16,-.34,0,'boxdoor',.4),box('i',.595,.60,-.16,.16,-.34,0,'boxdoor',.4),box('i',0,.60,-.16,.16,-.345,-.34,'dark',.4),box('v',.01,.59,-.154,-.150,-.33,-.005,'velvet',.4)]; group('box117_inner',g)
# ---- vault door: centred on the disc, faces +z when shut; hinge handled by the app
def zring(n,prof,m,k=72): o=lathe(n,prof,m,k); o.data.transform(XF(0,0,0,(1,0,0),(0,1,0),(0,0,1))); return o
g=[zring('vd',[(.0001,-.34),(.93,-.34),(.95,-.32),(.95,-.22),(1.01,-.22),(1.03,-.20),(1.03,-.10),(1.09,-.10),(1.10,-.09),(1.10,.10),(1.06,.14),(.90,.14),(.88,.12),(.60,.12),(.58,.15),(.20,.15),(.18,.17),(.0001,.17)],'vaultsteel'),zring('vr',[(.70,.121),(.70,.128),(.80,.128),(.80,.121)],'vaultbrass')]
for i in range(16): a=2*math.pi*i/16; g.append(Zc('bh',.118,.140,.84*math.cos(a),.84*math.sin(a),.026,'vaultsteel',6))
for i in range(12): a=2*math.pi*(i+.5)/12; c,s=math.cos(a),math.sin(a); g.append(cyl('bolt',(.80*c,.80*s,-.27),(1.04*c,1.04*s,-.27),.038,'vaultbrass',18))
g+=[Zc('hub',.17,.30,0,0,.075,'vaultbrass',28),zring('whl',[(.300,.27),(.322,.262),(.330,.27),(.322,.278),(.300,.27)],'vaultsteel')]
wh=tube('rim',[(.31*math.cos(2*math.pi*i/48),.31*math.sin(2*math.pi*i/48),.27) for i in range(48)],.016,'vaultsteel',12,True); g.append(wh)
for i in range(5): a=2*math.pi*i/5+.3; g.append(cyl('sp',(0,0,.26),(.31*math.cos(a),.31*math.sin(a),.27),.013,'vaultsteel',10)); g.append(sphere('kn',(.31*math.cos(a),.31*math.sin(a),.27),.030,'vaultbrass',seg=14))
g+=[Zc('cmb',.150,.215,-.42,.0,.055,'nickel',28),Zc('cmb2',.215,.222,-.42,.0,.040,'gunmetal',28)]
group('vaultdoor',g)
for n,l,w in (('hand_h',.24,.022),('hand_m',.37,.015),('hand_s',.40,.005)): group(n,[box('h',-w/2,w/2,-.06,l,0,.004,'red' if n=='hand_s' else 'hand',.1,.001,1)])
g=[box('q',-.24,.24,.12,.43,-.015,.015,'dark',.4,.006,2),box('q1',-.225,.225,.135,.415,.0152,.0156,'screen',.4),box('q2',-.03,.03,0,.2,-.012,.012,'dark',.4),box('q3',-.11,.11,0,.012,-.08,.08,'dark',.4,.003,1)]
uv=g[1].data.uv_layers['UV']
for p in g[1].data.polygons:
    for li in p.loop_indices: c=g[1].data.vertices[g[1].data.loops[li].vertex_index].co; uv.data[li].uv=((c.x+.225)/.45,(c.z-.135)/.28)
group('monitor',g); group('kbd',[box('k',-.21,.21,0,.018,-.07,.07,'dark',.4,.003,1)])
for o in OUT: o.location=(0,0,0)
print({o.name:sum(len(p.vertices)-2 for p in o.data.polygons) for o in OUT})
bpy.ops.export_scene.gltf(filepath='out/props.glb',export_format='GLB',export_animations=False,export_materials='EXPORT',export_image_format='NONE',export_yup=True,export_apply=False,export_morph=True,export_morph_normal=True)
