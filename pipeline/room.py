import sys,os; sys.path.insert(0,'/root/work')
import bpy,math,random
from lib3d import *
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(4)
T='out/room/'
mat('floor',tex=T+'floor_c.webp',rough=.2); mat('stone',tex=T+'stone_c.webp',rough=.8); mat('plaster',tex=T+'plaster_c.webp',rough=.9)
mat('cream',tex=T+'cream_c.webp',rough=.3); mat('verde',tex=T+'verde_c.webp',rough=.2); mat('black',tex=T+'black_c.webp',rough=.2); mat('walnut',tex=T+'walnut_c.webp',rough=.4)
mat('leather',(.10,.035,.02),.5); mat('cloth',(.16,.03,.035),.9); mat('paper',(.78,.76,.7),.8); mat('soil',(.05,.035,.025),1); mat('leaf',(.07,.16,.07),.5)
mat('greenglass',(.03,.22,.12),.2); mat('screen',(.02,.03,.04),.3); mat('dark',(.03,.03,.034),.5)
mat('brass',(.78,.55,.24),.28,1); mat('steel',(.55,.56,.58),.3,1); mat('darkmetal',(.09,.09,.10),.4,1); mat('boxes',(.6,.5,.34),.4,1)
mat('lampglow',(1,.9,.7),emis=(1,.78,.48),es=14); mat('skyglow',(1,1,1),emis=(.86,.93,1),es=5)
S=[]; N=[]      # S: gets the lightmap.  N: metals, reflection only
def s(o): S.append(o); return o
def n(o): N.append(o); return o
X0,X1,Z0,Z1,H=-9.6,9.6,-7.2,9.6,6.4
# floor + ceiling
s(box('floor',X0-.4,X1+.4,-.1,0,Z0-.4,Z1+.4,'floor',3.2))
s(box('ceil',X0-.4,X1+.4,H,H+.1,Z0-.4,Z1+.4,'plaster',4))
# coffers
nx,nz=6,5; bw=.42
for i in range(nx+1):
    x=X0+(X1-X0)*i/nx; s(box('cb',x-bw/2,x+bw/2,H-.42,H,Z0,Z1,'plaster',4,.03))
for j in range(nz+1):
    z=Z0+(Z1-Z0)*j/nz; s(box('cb',X0,X1,H-.42,H,z-bw/2,z+bw/2,'plaster',4,.03))
for i in range(nx):
    for j in range(nz):
        a,b=X0+(X1-X0)*i/nx+bw/2,X0+(X1-X0)*(i+1)/nx-bw/2; c,d=Z0+(Z1-Z0)*j/nz+bw/2,Z0+(Z1-Z0)*(j+1)/nz-bw/2
        s(sweep('cm',[(a,H-.12,c),(b,H-.12,c),(b,H-.12,d),(a,H-.12,d)],[(0,0),(-.05,.0),(-.09,.05),(-.12,.12)],'plaster',True,4))
def arch(cx,w,y0,y1,seg=20):  # arched opening
    r=w/2; yc=y1-r; return [(cx-r,y0),(cx+r,y0)]+[(cx+r*math.cos(a),yc+r*math.sin(a)) for a in [math.pi*k/seg for k in range(seg+1)]]
# west wall with 3 arched windows (u=z, v=y)
WZ=[-.6,3.0,6.6]; WW,WY0,WY1=2.1,1.0,5.5
s(plate('west',[(Z0-.4,0),(Z1+.4,0),(Z1+.4,H),(Z0-.4,H)],[arch(z,WW,WY0,WY1) for z in WZ],.5,'stone',XF(X0-.25,0,0,(0,0,1),(0,1,0),(-1,0,0)),2,.015))
for z in WZ:
    s(box('sill',X0-.45,X0+.12,WY0-.08,WY0,z-WW/2-.1,z+WW/2+.1,'cream',1.6,.015))
    o=arch(z,WW,WY0,WY1); 
    n(tube('wf',[(X0-.2,q[1],q[0]) for q in o],.045,'darkmetal',8,True))
    for k in (-1,0,1): 
        zz=z+k*WW/4; top=WY1-WW/2+math.sqrt((WW/2)**2-(k*WW/4)**2); n(box('mu',X0-.225,X0-.175,WY0,top,zz-.018,zz+.018,'darkmetal',1))
    for y in (1.9,2.8,3.7,4.45): n(box('mu',X0-.225,X0-.175,y-.018,y+.018,z-WW/2,z+WW/2,'darkmetal',1))
# east wall: lane door + lane window
LD=(-1.5,.0,1.3,2.5)   # centre z, y0, width, h
LW=(2.4,1.15,1.9,3.35) # centre z, y0,width,y1
rect=lambda c,w,a,b:[(c-w/2,a),(c+w/2,a),(c+w/2,b),(c-w/2,b)]
s(plate('east',[(Z0-.4,0),(Z1+.4,0),(Z1+.4,H),(Z0-.4,H)],[rect(LD[0],LD[2],-.0+.001,LD[3]),rect(LW[0],LW[2],LW[1],LW[3])],.5,'stone',XF(X1+.25,0,0,(0,0,1),(0,1,0),(-1,0,0)),2,.015))
s(box('lsill',X1-.12,X1+.45,LW[1]-.08,LW[1],LW[0]-1.05,LW[0]+1.05,'cream',1.6,.015))
for z in (LW[0]-.95,LW[0]-.0,LW[0]+.95): n(box('lmu',X1+.17,X1+.23,LW[1],LW[3],z-.03,z+.03,'darkmetal',1))
for y in (LW[1]+.03,(LW[1]+LW[3])/2+.35,LW[3]-.03): n(box('lmu',X1+.17,X1+.23,y-.03,y+.03,LW[0]-.95,LW[0]+.95,'darkmetal',1))
# lane door leaf (steel fire door with a push bar) and frame
s(box('ldoor',X1+.10,X1+.16,.01,LD[3],LD[0]-LD[2]/2,LD[0]+LD[2]/2,'dark',1,.008)); n(tube('lbar',[(X1+.02,1.0,LD[0]-.45),(X1-.0,1.0,LD[0]-.45),(X1-.0,1.0,LD[0]+.45),(X1+.02,1.0,LD[0]+.45)],.018,'steel',8)); 
for z in (LD[0]-.45,LD[0]+.45): n(box('lbk',X1+.02,X1+.12,.95,1.05,z-.04,z+.04,'steel',1,.01))
for a,b,c,d in ((LD[0]-LD[2]/2-.1,LD[0]-LD[2]/2,0,LD[3]+.1),(LD[0]+LD[2]/2,LD[0]+LD[2]/2+.1,0,LD[3]+.1),(LD[0]-LD[2]/2,LD[0]+LD[2]/2,LD[3],LD[3]+.1)): s(box('lfr',X1-.05,X1+.2,c,d,a,b,'walnut',1.2,.01))
# south wall: entrance
s(plate('south',[(X0-.4,0),(X1+.4,0),(X1+.4,H),(X0-.4,H)],[rect(0,2.8,.001,3.6),arch(-5.4,1.6,1.1,4.6),arch(5.4,1.6,1.1,4.6)],.5,'stone',XF(0,0,Z1+.25,(1,0,0),(0,1,0),(0,0,1)),2,.015))
for x in (-1.4,-.0,1.4): s(box('ef',x-.06,x+.06,0,3.6,Z1+.05,Z1+.2,'walnut',1.2,.01))
for y in (.12,2.55,3.54): s(box('ef',-1.4,1.4,y-.09,y+.09,Z1+.06,Z1+.19,'walnut',1.2,.01))
for x in (-.12,.12): n(tube('eh',[(x,1.0,Z1+.06),(x,1.0,Z1-.02),(x,1.5,Z1-.02),(x,1.5,Z1+.06)],.016,'brass',8))
# north wall with vault opening
VX,VY,VR=6.2,1.30,1.12
circ=lambda cx,cy,r,k=56:[(cx+r*math.cos(2*math.pi*i/k),cy+r*math.sin(2*math.pi*i/k)) for i in range(k)]
s(plate('north',[(X0-.4,0),(X1+.4,0),(X1+.4,H),(X0-.4,H)],[circ(VX,VY,VR)],.5,'stone',XF(0,0,Z0-.25,(1,0,0),(0,1,0),(0,0,1)),2,.0))
# vault frame: stepped steel rings
from mathutils import Matrix
def ring(name,prof,m,cx,cy,cz,k=72,uv=1):   # revolve about z axis: prof [(r,z)]
    o=lathe(name,[(r,zz) for r,zz in prof],m,k,(0,0,0),uv); R=XF(cx,cy,cz,(1,0,0),(0,0,1),(0,-1,0)); 
    # lathe axis = +y(three)->blender z ; map local (x,z_b,y)->: x->x, up->z(three), depth->y
    X=XF(cx,cy,cz,(1,0,0),(0,1,0),(0,0,1)); o.data.transform(X); o.data.update(); return o
n(ring('vf',[(VR-.02,-.5),(VR-.02,-.18),(VR+.05,-.18),(VR+.05,-.02),(VR+.13,.0),(VR+.13,.09),(VR+.36,.09),(VR+.40,.05),(VR+.40,-.02)],'steel',VX,VY,Z0))
for i in range(20):
    a=2*math.pi*(i+.5)/20; n(ring('vb',[(0,.035),(.022,.035),(.03,.02),(.03,0)],'steel',VX+(VR+.245)*math.cos(a),VY+(VR+.245)*math.sin(a),Z0+.09,10))
s(box('vstep',VX-1.0,VX+1.0,0,.16,Z0-.02,Z0+.45,'black',1.6,.015))
# vault interior
vx0,vx1,vz0,vz1=4.6,7.8,-10.7,-7.7
s(box('vfl',vx0,vx1,.10,.16,vz0,vz1+.05,'dark',1)); s(box('vce',vx0,vx1,2.75,2.85,vz0,vz1+.05,'plaster',4))
s(box('vw3',vx0-.1,vx0,.0,2.85,vz1-.02,vz1+.05,'dark',1))
def boxwall(name,p,u,w,h=2.56,skip=None):
    # quad with 'boxes' texture 0.30x0.16 doors
    bm=bmesh.new(); uvl=bm.loops.layers.uv.new('UV'); a=V(p); u=V(u)
    vs=[(0,0),(w,0),(w,h),(0,h)]; f=bm.faces.new([bm.verts.new(B(a.x+u.x*q[0],.18+q[1],a.z+u.z*q[0])) for q in vs])
    for l,q in zip(f.loops,vs): l[uvl].uv=(q[0]/1.2,q[1]/1.28)
    return s(from_bm(name,bm,'boxes'))
boxwall('bN',(vx0,0,vz0+.02),(1,0,0),3.2); boxwall('bE',(vx1-.02,0,vz0),(0,0,1),3.0); boxwall('bW',(vx0+.02,0,vz1),(0,0,-1),3.0)
s(box('vtable',5.75,6.75,.88,.92,-9.35,-8.75,'steel',1,.008)); 
for x in (5.8,6.7):
    for z in (-9.3,-8.8): n(cyl('vl',(x,.16,z),(x,.88,z),.018,'steel',8))
s(box('vlamp',5.7,6.7,2.70,2.75,-9.3,-9.18,'lampglow',1))
# skirting + dado + cornice on the hall walls
cor=[(0,0),(.0,.06),(.05,.08),(.07,.14),(.16,.20),(.20,.28),(.20,.34)]
loop=[(X0,5.62,Z1),(X0,5.62,Z0),(X1,5.62,Z0),(X1,5.62,Z1)]
s(sweep('corn',loop[::-1],[(-o,u) for o,u in cor],'plaster',True,4))
sk=[(0,0),(.05,0),(.05,.22),(.03,.26),(0,.28)]
def skirt(p,m='black'): s(sweep('skirt',p,[(-o,u) for o,u in sk],m,False,1.6))
skirt([(X0,0,Z0),(X0,0,Z1)][::-1]); skirt([(X1,0,Z1),(X1,0,LD[0]+LD[2]/2+.1)][::-1]); skirt([(X1,0,LD[0]-LD[2]/2-.1),(X1,0,Z0)][::-1]); skirt([(X0,0,Z1),(-1.5,0,Z1)][::-1]); skirt([(1.5,0,Z1),(X1,0,Z1)][::-1])
# north panelling behind the counter (walnut to 3.1 m)
for i,x in enumerate([X0+k*1.55 for k in range(9)]):
    if x+1.55>VX-VR-.45: break
    s(box('pan',x,x+1.55,0,3.05,Z0,Z0+.06,'walnut',1.2)); 
    for y0,y1 in ((.32,1.1),(1.25,2.85)): 
        s(sweep('pm',[(x+.14,0,Z0+.06)]*1+[(x+1.41,0,Z0+.06)],[(0,y0),(-.03,y0+.02),(-.03,y0+.05),(0,y0+.07)],'walnut',False,1.2)); s(sweep('pm',[(x+.14,0,Z0+.06),(x+1.41,0,Z0+.06)],[(0,y1-.07),(-.03,y1-.05),(-.03,y1-.02),(0,y1)],'walnut',False,1.2))
        for xx in (x+.14,x+1.34): s(box('pm',xx,xx+.07,y0,y1,Z0+.06,Z0+.085,'walnut',1.2,.008))
s(sweep('pc',[(X0,3.05,Z0+.06),(X0+1.55*8,3.05,Z0+.06)],[(0,0),(-.06,.03),(-.09,.09),(-.02,.12)],'walnut',False,1.2))
# columns
for x in (-7.4,-3.0,3.0,7.4):
    s(box('plinth',x-.56,x+.56,0,.22,-1.56,-.44,'black',1.6,.02))
    s(lathe('col',[(.50,.22),(.52,.30),(.50,.38),(.44,.42),(.42,.46),(.415,1.8),(.40,3.6),(.375,5.15)],'verde',48,(x,0,-1.0),1.6))
    n(lathe('colb',[(.435,.40),(.455,.43),(.435,.47)],'brass',48,(x,0,-1.0),1)); n(lathe('colt',[(.38,5.10),(.41,5.13),(.41,5.17),(.38,5.20)],'brass',48,(x,0,-1.0),1))
    s(lathe('cap',[(.375,5.18),(.40,5.22),(.44,5.34),(.54,5.46),(.58,5.52)],'cream',48,(x,0,-1.0),1.6)); s(box('abac',x-.62,x+.62,5.52,5.98,-1.62,-.38,'cream',1.6,.02))
s(box('archi',X0,X1,5.55,5.98,-1.28,-.72,'plaster',4,.02))
# pilasters on side walls
for x,sg in ((X0,1),(X1,-1)):
    for z in (1.2,4.8,8.6) if sg==1 else (.1,4.4,8.2):
        a,b=sorted((x,x+sg*.14)); s(box('pil',a,b,.28,5.62,z-.27,z+.27,'cream',1.6,.02)); s(box('pilb',min(x,x+sg*.2),max(x,x+sg*.2),0,.30,z-.33,z+.33,'black',1.6,.015))
# ---- counter
CX0,CX1,CZ0,CZ1,CY=-7.2,2.6,-2.60,-3.30,1.08
s(box('cbase',CX0,CX1,.12,CY-.06,CZ1,CZ0,'cream',1.6,.01)); s(box('ctoe',CX0+.03,CX1-.03,0,.14,CZ1+.05,CZ0-.05,'black',1.6))
s(box('ctop',CX0-.05,CX1+.05,CY-.06,CY,CZ1-.06,CZ0+.10,'black',1.6,.015,3))
k=7; pw=(CX1-CX0)/k
for i in range(k):
    a,b=CX0+i*pw+.12,CX0+(i+1)*pw-.12; s(box('cp',a,b,.26,.92,CZ0-.005,CZ0+.022,'verde',1.6,.012)); 
    n(tube('ct',[(a-.03,.23,CZ0+.012),(b+.03,.23,CZ0+.012),(b+.03,.95,CZ0+.012),(a-.03,.95,CZ0+.012)],.009,'brass',8,True))
n(tube('frail',[(CX0,.16,CZ0+.16),(CX1,.16,CZ0+.16)],.024,'brass',12))
for i in range(k+1): n(tube('fbr',[(CX0+i*pw,.10,CZ0),(CX0+i*pw,.16,CZ0+.16)],.012,'brass',8))
# glass screens: brass posts, panes separate at runtime. panes: x ranges
PANES=[(-7.1,-5.15),(-5.05,-3.1),(-3.0,-1.0)]; GZ=-2.78; GT=2.25
for x in (-7.15,-5.1,-3.05,-.95): n(cyl('gp',(x,CY,GZ),(x,GT+.05,GZ),.022,'brass',12)); n(sphere('gpk',(x,GT+.09,GZ),.035,'brass',seg=16)); n(lathe('gpb',[(.045,0),(.045,.015),(.028,.03),(.022,.05)],'brass',16,(x,CY,GZ)))
n(tube('gtr',[(-7.15,GT+.02,GZ),(-.95,GT+.02,GZ)],.016,'brass',10)); n(tube('gbr',[(-7.15,CY+.02,GZ),(-.95,CY+.02,GZ)],.012,'brass',8))
# staff side: back counter with drawers, monitors, cash trolley
s(box('bk',-7.6,1.6,0,.86,Z0+.08,Z0+.62,'walnut',1.2,.01)); s(box('bkt',-7.65,1.65,.86,.90,Z0+.06,Z0+.66,'black',1.6,.01))
for i in range(12):
    x=-7.55+i*.76
    for y in (.08,.35,.62): s(box('dr',x+.02,x+.74,y,y+.23,Z0+.615,Z0+.64,'walnut',1.2,.008)); n(tube('drh',[(x+.30,y+.13,Z0+.64),(x+.30,y+.13,Z0+.665),(x+.46,y+.13,Z0+.665),(x+.46,y+.13,Z0+.64)],.006,'brass',6))
for x in (-6.1,-4.1,-2.35):
    s(box('mon',x-.24,x+.24,CY+.14,CY+.45,-3.10,-3.07,'dark',1,.008)); s(box('mst',x-.03,x+.03,CY,CY+.2,-3.09,-3.06,'dark',1)); s(box('mba',x-.11,x+.11,CY,CY+.015,-3.18,-3.0,'dark',1,.004))
s(box('kb',-2.0+.02,-1.60,CY,CY+.02,-3.26,-3.10,'dark',1,.004))
s(box('trol',.1,.8,.75,.79,-4.75,-4.25,'steel',1,.01)); s(box('trol2',.1,.8,.25,.28,-4.75,-4.25,'steel',1,.01))
for x in (.12,.78):
    for z in (-4.73,-4.27): n(cyl('tl',(x,.07,z),(x,.95,z),.014,'steel',8)); n(sphere('tw',(x,.045,z),.045,'dark',(.5,1,1),12))
# gate + rail
for x in (2.85,4.25): n(cyl('gpost',(x,0,-2.95),(x,1.12,-2.95),.035,'brass',14)); n(sphere('gk',(x,1.17,-2.95),.055,'brass',seg=16))
n(tube('rail',[(4.25,1.02,-2.95),(X1,1.02,-2.95)],.028,'brass',12)); n(tube('rail2',[(4.25,.14,-2.95),(X1,.14,-2.95)],.018,'brass',8)); 
for i in range(1,30): 
    x=4.25+i*.18
    if x<X1-.05: n(lathe('bal',[(.009,.14),(.009,.42),(.02,.5),(.026,.56),(.02,.62),(.009,.7),(.009,1.02)],'brass',10,(x,0,-2.95)))
s(box('railb',4.2,X1,0,.12,-3.02,-2.88,'black',1.6,.01))
# ---- writing desk (island) centre (-2.4,2.7)
DX,DZ=-2.4,2.65
s(box('dt',DX-.95,DX+.95,.96,1.0,DZ-.36,DZ+.36,'walnut',1.2,.01,3)); s(box('dt2',DX-.86,DX+.86,1.0,1.004,DZ-.30,DZ+.30,'leather',1)); s(box('dap',DX-.86,DX+.86,.84,.96,DZ-.29,DZ+.29,'walnut',1.2,.006))
for x in (DX-.8,DX+.8): s(box('dleg',x-.05,x+.05,0,.86,DZ-.27,DZ+.27,'walnut',1.2,.01)); s(box('dft',x-.08,x+.08,0,.08,DZ-.34,DZ+.34,'walnut',1.2,.012))
s(box('dstr',DX-.76,DX+.76,.18,.24,DZ-.03,DZ+.03,'walnut',1.2,.006))
# banker lamp
lx,lz=DX+.62,DZ-.06
n(lathe('lb',[(0,.03),(.075,.03),(.085,.015),(.09,0)],'brass',24,(lx,1.0,lz))); n(cyl('ls',(lx,1.02,lz),(lx,1.33,lz),.009,'brass',10)); 
o=lathe('lsh',[(.062,-.13),(.075,-.12),(.078,0),(.075,.12),(.062,.13)],'greenglass',24); 
bmx=XF(lx,1.35,lz,(0,1,0),(-1,0,0),(0,0,1)); 
from mathutils import Euler
o.data.transform(Matrix.Rotation(math.radians(90),4,'Y')); 
o.data.transform(Matrix.Scale(.62,4,(0,0,1))); o.data.transform(Matrix.Translation(B(lx,1.36,lz))); s(o)
s(box('lglow',lx-.10,lx+.10,1.325,1.332,lz-.035,lz+.035,'lampglow',1))
# slips rack, pens on chains
s(box('rack',DX-.2,DX+.2,1.0,1.09,DZ-.07,DZ+.07,'walnut',1.2,.006))
for i in range(6): s(box('slip',DX-.18+i*.06,DX-.13+i*.06,1.02,1.13+.01*(i%3),DZ-.045,DZ+.045,'paper',1))
# benches: right (Wren side) & left wall
for bx,bz,rot in ((-8.75,4.8,0),(8.55,6.3,0)):
    s(box('bse',bx-.32,bx+.32,.40,.52,bz-1.0,bz+1.0,'leather',1,.05,3)); s(box('bfr',bx-.29,bx+.29,.33,.41,bz-.97,bz+.97,'walnut',1.2,.01))
    for z in (bz-.85,bz+.85):
        for x in (bx-.25,bx+.25): s(cyl('bl',(x,0,z),(x,.34,z),.018,'walnut',10,.028))
# manager's desk at right back of hall
MX,MZ=6.6,4.9
s(box('mt',MX-.85,MX+.85,.74,.78,MZ-.42,MZ+.42,'walnut',1.2,.01,3)); s(box('mp',MX-.78,MX+.78,.16,.74,MZ-.35,MZ-.32,'walnut',1.2)); 
for x in (MX-.6,MX+.6): s(box('mped',x-.2,x+.2,.04,.74,MZ-.36,MZ+.38,'walnut',1.2,.008))
s(box('mpad',MX-.35,MX+.35,.78,.785,MZ-.1,MZ+.32,'leather',1,.002)); s(box('mmon',MX+.38,MX+.72,.92,1.18,MZ-.02,MZ+.01,'dark',1,.008)); s(box('mms',MX+.52,MX+.58,.78,.95,MZ-.01,MZ+.02,'dark',1))
# chair behind desk
s(box('chs',MX-.27,MX+.27,.44,.54,MZ+.72,MZ+1.24,'leather',1,.04,3)); s(box('chb',MX-.27,MX+.27,.56,1.22,MZ+1.2,MZ+1.30,'leather',1,.045,3)); n(cyl('chp',(MX,.1,MZ+.98),(MX,.44,MZ+.98),.03,'steel',12))
for i in range(5): a=2*math.pi*i/5; n(cyl('chl',(MX,.10,MZ+.98),(MX+.3*math.cos(a),.05,MZ+.98+.3*math.sin(a)),.018,'steel',8))
# planters with snake plants
def plant(px,pz,scale=1,seed=1):
    r=random.Random(seed); n(lathe('pl',[(.21,0),(.24,.02),(.285,.50),(.30,.54),(.30,.57),(.275,.57),(.265,.50)],'brass',40,(px,0,pz),1)); s(lathe('soil',[(0.001,.49),(.268,.49)],'soil',24,(px,0,pz)))
    for i in range(17):
        a=r.uniform(0,6.28); d=r.uniform(.10,.20) if i else .1; h=r.uniform(.45,.85)*scale; w=r.uniform(.028,.045); lean=r.uniform(.05,.28); tw=r.uniform(-.6,.6)
        x,z=px+d*math.cos(a),pz+d*math.sin(a); bm=bmesh.new(); uvl=bm.loops.layers.uv.new('UV'); K=9; L=[]
        for k in range(K+1):
            t=k/K; ww=w*(1.0-.0*t)*(1 if t<.6 else math.cos((t-.6)/.4*math.pi/2)**.8+.001)*(.75+.5*math.sin(math.pi*min(1,t*1.3))); yy=.48+h*t; off=lean*t*t*h; cx,cz=x+math.cos(a)*off,z+math.sin(a)*off; aa=a+math.pi/2+tw*t
            ca,sa=math.cos(aa),math.sin(aa); nx_,nz_=math.cos(aa-math.pi/2),math.sin(aa-math.pi/2)
            L.append([bm.verts.new(B(cx-ca*ww,yy,cz-sa*ww)),bm.verts.new(B(cx+nx_*ww*.35,yy,cz+nz_*ww*.35)),bm.verts.new(B(cx+ca*ww,yy,cz+sa*ww))])
        for k in range(K):
            for q in (0,1):
                f=bm.faces.new((L[k][q],L[k][q+1],L[k+1][q+1],L[k+1][q])); 
                for l,uv in zip(f.loops,((q/2,k/K),((q+1)/2,k/K),((q+1)/2,(k+1)/K),(q/2,(k+1)/K))): l[uvl].uv=uv
        leaves.append(from_bm('leafb',bm,'leaf',smooth=True))
leaves=[]
plant(-4.55,-1.95,.62,3); plant(4.75,-1.95,.95,5); plant(-8.9,1.2+.0,1,8); plant(8.9,-3.9+8.3-.0+4.0,1,9); plant(-1.95,9.0,1,11); plant(1.95,9.0,1,12)
# rope stanchions
def rope(a,b):
    pts=[(a[0]+(b[0]-a[0])*t,.88-.22*math.sin(math.pi*t),a[1]+(b[1]-a[1])*t) for t in [i/14 for i in range(15)]]; s(tube('rope',pts,.018,'cloth',10))
st=[(-6.4,-.95),(-5.35,-.4)]
ST=[(3.9,.55),(5.2,.35),(6.5,.15)]
for p in ST: n(lathe('st',[(.0,.0),(.155,.0),(.155,.02),(.05,.045),(.022,.07),(.020,.86),(.032,.88),(.036,.92),(.02,.955),(.0,.965)],'brass',24,(p[0],0,p[1]+3.0)))
for a,b in zip(ST,ST[1:]): rope((a[0],a[1]+3.0),(b[0],b[1]+3.0))
# pendant lamps
for x,z in ((-4.8,1.6),(0,3.6),(4.8,1.6)):
    n(cyl('pc',(x,4.55,z),(x,H-.02,z),.012,'brass',8)); n(lathe('pr',[(.02,.62),(.10,.58),(.34,.50),(.36,.46),(.34,.44)],'brass',40,(x,4.0,z))); n(lathe('pr2',[(.10,-.02),(.13,.0),(.11,.03)],'brass',32,(x,4.0,z)))
    s(lathe('pg',[(.33,.45),(.35,.36),(.31,.2),(.2,.06),(.0,.0)],'lampglow',40,(x,4.0,z)))
# ---- lettering + clock case
xf=XF(0,4.05,Z0+.03,(1,0,0),(0,1,0),(0,0,1)); n(text('sign','MERIDIAN TRUST',.46,.025,'brass',xf,'fonts/cinzel700.ttf',.004,1.08))
CKX,CKY=0,4.92
n(ring('ck',[(.47,.02),(.50,.10),(.545,.12),(.58,.09),(.59,.0)],'brass',CKX,CKY,Z0)); s(ring('ckf',[(0.001,.035),(.48,.035)],'paper',CKX,CKY,Z0))
n(text('lane','LANE',.13,.006,'brass',XF(X1-.02,2.78,LD[0],(0,0,1),(0,1,0),(-1,0,0)),'fonts/cinzel700.ttf',.001)) if False else None
# backdrop planes (seen through windows)
sky=[]
def quad(name,pts,m):
    bm=bmesh.new(); uvl=bm.loops.layers.uv.new('UV'); f=bm.faces.new([bm.verts.new(B(*p)) for p in pts]); 
    for l,uv in zip(f.loops,((0,0),(1,0),(1,1),(0,1))): l[uvl].uv=uv
    return from_bm(name,bm,m)
sky.append(quad('skyW',[(X0-2.2,-1,11),(X0-2.2,-1,-5),(X0-2.2,8,-5),(X0-2.2,8,11)],'skyglow')); sky.append(quad('skyS',[(8,-1,Z1+2.5),(-8,-1,Z1+2.5),(-8,7,Z1+2.5),(8,7,Z1+2.5)],'skyglow'))
mat('lanewall',(.12,.10,.09),.9); sky.append(quad('laneE',[(X1+2.6,-1,-6),(X1+2.6,-1,9),(X1+2.6,7,9),(X1+2.6,7,-6)],'lanewall'))
# ---- merge
ST_=join(S,'hall'); N_=join(N,'metal'); L_=join(leaves,'leaves'); K_=join(sky,'backdrop')
for o in (ST_,N_,L_): 
    for u in [u for u in o.data.uv_layers if u.name not in('UV',)]: o.data.uv_layers.remove(u)
print('tris',{o.name:sum(len(p.vertices)-2 for p in o.data.polygons) for o in (ST_,N_,L_,K_)}, [m.name for m in ST_.data.materials])
# lightmap uv
bpy.ops.object.select_all(action='DESELECT'); ST_.select_set(True); bpy.context.view_layer.objects.active=ST_
lm=ST_.data.uv_layers.new(name='LM'); ST_.data.uv_layers.active=lm
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=0.0008,area_weight=0,correct_aspect=True,scale_to_bounds=False)
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.wm.save_as_mainfile(filepath='/root/work/out/room/room.blend')
print('saved')
