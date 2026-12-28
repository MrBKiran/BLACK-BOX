"""The rest of the room: customers and staff. Low, still, frightened poses that breathe, shake and flinch with the robbery."""
import choreo
from choreo import *
from rig import *
EV=[(3.05,.8),(6.75,.35),(9.35,1.),(25.55,.8),(36.2,.45),(44.0,.3),(45.5,.45),(47.17,1.2),(47.44,1.6)]   # shouts, the burst, the shotgun
def scare(t,late=.16,hold=1.3,only=None):
    """how hard someone is flinching right now, 0..1"""
    v=0.
    for a,k in EV:
        u=t-a-late
        if u>0: v=max(v,min(1,k)*ease(u/.16)*(1-ease((u-.25)/hold)))
    return v
class Low(Actor):
    seedv=0
    def __init__(s,who,sex,x,z,yaw,seed):
        s.who=who; s.r=Rig(who); s.sex=sex; s.seed=seed; s.x,s.z,s.yaw0=x,z,yaw; s.idle=s.r.clip(f'{sex}_idle_neutral_01'); s.path=Path([(0,x,z,yaw),(49,x,z,yaw)]); s.props={}; s.expr={}; choreo.PT[who]=s.path
    def start(s,t,tilt=0,H=.5,yaw=None,roll=0,x=None,z=None):
        """pelvis at height H, tipped forward by tilt"""
        L=s.samp(s.idle,(t*.35/(len(s.idle[0])/30)+s.seed*.37)%1); s.yaw=s.yaw0 if yaw is None else yaw; s.pos=P(s.x if x is None else x,0,s.z if z is None else z); s.t=t
        for n in ('Spine','Spine1','Spine2','Neck','Head'): L[s.r.ix[n]]=s.r.L0[s.r.ix[n]]
        s.Q=RY(s.yaw)@aa(P(1,0,0),tilt)@aa(P(0,0,1),roll); L[0]=s.Q; return Pose(s.r,L,s.pos+P(0,H,0))
    def legdirs(s,p,S,u,v,toe,left=None): p.legdir(S,s.Dv(u),s.Dv(v),s.Dv(toe),left=s.Dv(left or (1,0,0)))
    def floor(s,p,parts,y=0.):
        """rest on whatever touches the ground first"""
        R=dict(Pelvis=.105,Spine2=.125,Calf=.060,Toe0=.020,Foot=s.r.ankle,Forearm=.044,Hand=.030,Head=.075); m=9
        for n in parts:
            for b in ([n] if n in('Pelvis','Spine2','Head') else [f'L {n}',f'R {n}']): m=min(m,p.P[p.i(b)][1]-R[n])
        p.root[1]-=m-y; p.up()
    def sh(s,k,a=.004): t=s.t; return a*P(jit(t,s.seed+k),jit(t,s.seed+k+2,4.3),jit(t,s.seed+k+4,4.7))
    def keep(s,p,b,at):   # hold one joint where it is, sideways
        d=at-p.P[p.i(b)]; p.root[0]+=d[0]; p.root[2]+=d[2]; p.up()
    def turnhead(s,p,yaw,pitch,w=1.,maxy=78):
        B=p.G[p.i('Spine2')]; f,u,l=B[:,1],B[:,0],B[:,2]; a,b=np.radians(yaw),np.radians(pitch); e=(p.P[p.i('LEye')]+p.P[p.i('REye')])/2
        p.look(e+3*(f*np.cos(a)*np.cos(b)+l*np.sin(a)*np.cos(b)+u*np.sin(b)),w,maxy=maxy,maxp=62)
class Walter(Low):
    """Face down on the floor, hands on the back of his head."""
    def __init__(s): super().__init__('walter','m',2.42,2.30,118,21)
    def pose(s,t):
        s.props={}; f=scare(t,.22); br=np.sin(t*2*np.pi*.42); lift=e_([(18.5,0),(19.6,1),(21.8,1),(22.5,0),(40.2,0),(41.0,.6),(42.6,.5),(43.4,0)],t)*(1-f)
        p=s.start(t,tilt=90,H=.12); s.lean(p,pitch=-6-9*lift+3*f+.8*br+.3*jit(t,3,2.2),roll=2)
        for S,sg in(('L',1),('R',-1)): dr=(.05 if S=='R' else 0)*f; s.legdirs(p,S,(sg*.17,-.10,-1),(sg*(.10+(.12 if S=='L' else 0)),-.04-dr,-1),(sg*.45,-.55,-1))
        s.floor(p,['Pelvis','Spine2','Calf']); s.turnhead(p,64-20*lift,-6-10*f,1)
        hd=p.P[p.i('Head')]; up=s.Dv((0,0,1)); lf=s.Dv((1,0,0))
        for S,sg in(('L',1),('R',-1)): 
            W=hd+lf*sg*(.128-.02*f)+up*(.045+.02*(S=='L'))+P(0,.085,0)+s.sh(sg*3); p.arm(S,W,nrm(-lf*sg*.93+up*.26+P(0,.20,0)),nrm(up*.75+P(0,-.35,0)-lf*sg*.2),P(0,-1.6,0)+lf*sg*.9-up*.1); p.fingers(S,'cup',.62)
        s.expr=dict(fear=.6+.3*f,blink=e_([(0,1),(18.4,1),(18.8,0),(22.2,0),(22.6,1),(40.2,1),(40.6,.1),(43.0,.1),(43.6,1)],t)); return p
class Grace(Low):
    """On her knees over her husband, one arm across his back."""
    def __init__(s): super().__init__('grace','f',2.965,2.56,206,22); s.w=Walter()
    def pose(s,t):
        s.props={}; f=scare(t,.14); q=s.w.pose(t); br=np.sin(t*2*np.pi*.5)
        up_=e_([(0,.2),(8.2,.2),(8.8,1),(11.4,.9),(12.2,0),(24.6,0),(25.3,.8),(28.4,.7),(29.2,0),(33.8,0),(34.6,.55),(38.0,.5),(38.8,0),(45.0,0),(45.8,.8),(47.1,.8)],t)*(1-f) if t<47.1 else .8*(1-ease((t-47.2)/.2))
        s.yaw=s.yaw0; s.pos=P(s.x,0,s.z); L=s.samp(s.idle,0); p=Pose(s.r,L,s.pos); s.t=t; s.kneel(p,'both',s.x,s.z,s.yaw0,tilt=16-8*up_,sit=.55+.12*f-.10*up_); s.lean(p,pitch=74-26*up_+7*f+1.2*br,yaw=8*up_+3*jit(t,4,.5),roll=-6)
        b=q.P[q.i('Spine2')]; h=q.P[q.i('Head')]; bk=P(0,1,0); ax=RY(s.w.yaw0)@P(0,0,1); me=nrm(P(s.x,0,s.z)-P(b[0],0,b[2]))
        # left arm lies over his shoulders, right hand holds the back of his head
        p.arm('L',b+bk*.150-me*.03-ax*.13+s.sh(1),nrm(-me*.9-P(0,.30,0)-ax*.2),nrm(ax*.95+P(0,.1,0)),s.Dv((.6,.35,-.4))); p.fingers('L','relaxed'); p.fingers('L','flat',.55)
        p.arm('R',h+bk*.165+me*.115-ax*.045+s.sh(5),nrm(-me*.86-P(0,.42,0)+ax*.12),nrm(-ax*.9+P(0,.25,0)),s.Dv((-.7,.1,-.5))); p.fingers('R','cup',.75)
        tg=lookp([(0,h),(8.8,(-1.2,1.5,.4)),(11.6,h),(25.2,(-3.4,1.2,.8)),(28.6,h),(34.5,(8.2,1.5,1.7)),(38.2,h),(45.7,(5.2,1.4,1.6))],t,.5); p.look(h+P(0,.05,0)+(tg-h)*ease(up_*1.2),1,maxp=52)
        s.expr=dict(fear=.75+.2*up_,blink=max(e_([(0,.35),(8.5,0),(12,.45),(25,0),(29,.4),(34.2,0),(38.6,.4),(45.4,0)],t),ease((t-47.2)/.12)),shock=.5*up_); return p
class Marcus(Low):
    """Sat down where he was told to, back against a column, palms out."""
    def __init__(s): super().__init__('marcus','m',2.92,-.27,10,23)
    def pose(s,t):
        s.props={}; f=scare(t,.13); br=np.sin(t*2*np.pi*.38); duck=ease((t-47.35)/.22)
        p=s.start(t,tilt=-20+9*duck,H=.12); s.lean(p,pitch=8+9*f+30*duck+1.0*br,yaw=e_([(0,0),(29,0),(31.2,6),(35,6),(37,0)],t)*(1-duck),roll=2-5*duck)
        for S,sg in(('L',1),('R',-1)): kn=.07 if S=='L' else 0; s.legdirs(p,S,(sg*(.20-.10*duck),.66+kn+.06*duck,.76-kn-.05*duck),(sg*.04,-1,.20-.22*(kn>0)-.12*duck),(sg*.22,0,1))
        s.floor(p,['Pelvis']); 
        for S,sg in(('L',1),('R',-1)):   # both soles flat on the marble
            A=p.P[p.i(f'{S} Foot')].copy(); A[1]=s.r.ankle; p.leg(S,A,toe=s.Dv((sg*.22,0,1)),pole=s.Dv((sg*.18,1,.25)))
        sho=p.P[p.i('Spine2')]
        for S,sg in(('L',1),('R',-1)):
            a=s.W((sg*(.36-.03*f),.80-.03*f+.012*br,.20)); b=p.P[p.i('Head')]+s.Dv((sg*.115,.10,.03)); W=a*(1-duck)+b*duck+s.sh(sg*2,.006*(1+f)); F0=frame(s.Dv((-sg*.10,1,.10)),s.Dv((-sg*1,.05,.15))); F1=frame(s.Dv((-sg*.86,.45,.05)),s.Dv((0,-.35,1))); F=slerpR(F0,F1,duck)
            p.arm(S,W,F[:,0],F[:,1],s.Dv((sg*.75,-1,.2+.5*duck))); p.fingers(S,'spread',.7*(1-duck)); p.fingers(S,'cup',.7*duck)
        tg=lookp([(0,(-.9,1.6,.1)),(5.6,(.1,1.6,.6)),(8.6,(-1.2,1.6,-.4)),(12,(-.6,.6,3.2)),(16,(-.9,1.5,.1)),(24.4,(-3.5,1.2,.7)),(28.9,(1.8,.2,1.6)),(32.4,(.4,1.0,1.8)),(35.6,(8.0,1.7,1.7)),(38.6,(1.6,.3,1.8)),(40.0,(1.4,1.4,.4)),(42.2,(1.0,.2,2.0)),(45.8,(-1.0,1.5,0))],t,.45); p.look(tg*(1-duck)+s.W((0,.1,.55))*duck,1,maxy=70)
        s.expr=dict(fear=.65+.3*f,shock=e_([(47.1,0),(47.25,.8),(47.6,.3)],t),blink=ease((t-47.42)/.12)*.95); return p
class Arjun(Low):
    """Folded over his knees with his hands locked behind his neck, rocking."""
    def __init__(s): super().__init__('arjun','m',-.80,4.12,-28,24)
    def pose(s,t):
        s.props={}; f=scare(t,.2); rk=np.sin(t*2*np.pi*.31)*(1-.7*f); pk=e_([(29.6,0),(30.5,1),(32.0,1),(32.6,0)],t)*(1-f)
        p=s.start(t,tilt=52+5*f+2.2*rk-8*pk,H=.35); s.lean(p,pitch=43+7*f-16*pk+1.2*rk)
        for S,sg in(('L',1),('R',-1)): s.legdirs(p,S,(sg*.20,-.46-.03*rk,.88),(sg*.02,-.02,-1),(0,-.75,-.66))
        s.floor(p,['Calf','Toe0','Head']); s.keep(p,'L Calf',s.W((.13,0,.12)))
        s.turnhead(p,0,-34+22*pk,1); hd=p.P[p.i('Neck')]; B=p.G[p.i('Spine2')]; bk,up=-B[:,1],B[:,0]; lf=s.Dv((1,0,0))
        for S,sg in(('L',1),('R',-1)): 
            W=hd+lf*sg*.105+bk*(.080+.014*(S=='L'))+up*.075+s.sh(sg*3,.004*(1+f)); p.arm(S,W,nrm(-lf*sg*.92+up*.35-bk*.10),nrm(-up*.85-bk*.45),lf*sg*.75+up*.55-P(0,1,0)*.95); p.fingers(S,'cup',.85)
        s.expr=dict(fear=.8,blink=1-.95*pk); return p
class Nina(Low):
    """Flat against the far side of a column, both hands over her mouth."""
    def __init__(s): super().__init__('nina','f',-8.12,-.66,-68,25)
    def pose(s,t):
        s.props={}; f=scare(t,.12); br=np.sin(t*2*np.pi*.7); sink=e_([(0,.02),(9.3,.02),(9.8,.06),(25.4,.06),(26,.10),(47.3,.10),(48,.30)],t)
        p=s.start(t,tilt=-5,H=.86-sink); s.lean(p,pitch=2+7*f+18*ease((t-47.3)/.6)+.9*br,yaw=e_([(12.5,0),(13.6,9),(19.8,9),(21,0)],t))
        for S,sg in(('L',1),('R',-1)): p.leg(S,s.W((sg*.10-.01,s.r.ankle,.13+(.07 if S=='R' else 0))),toe=s.Dv((sg*.10,0,1)),pole=s.Dv((-sg*.05,.1,1)))
        tg=lookp([(0,(-9.4,1.3,2.2)),(9.4,(-9.2,.4,1.2)),(12.6,(-9.3,1.55,-1.6)),(20.4,(-9.4,1.2,2.4)),(25.6,(-8.9,.2,1.1)),(29.0,(-9.4,1.6,1.8)),(36.4,(-8.6,1.4,3.4)),(39.5,(-9.4,1.3,1.4)),(47.4,(-8.9,.4,.4))],t,.5); p.look(tg,1,maxy=36)
        hd=p.G[p.i('Head')]; e=(p.P[p.i('LEye')]+p.P[p.i('REye')])/2; up,fw,lf=hd[:,0],hd[:,1],hd[:,2]; m=e-up*.066+fw*.012
        for S,sg in(('R',-1),('L',1)):   # the right hand covers the mouth, the left one holds it there
            o=.016+.024*(S=='L'); W=m+lf*sg*.072-up*(.052+.020*(S=='L'))+fw*(o+.004)+s.sh(sg,.0025*(1+f)); p.arm(S,W,nrm(-lf*sg*.80+up*.58+fw*.02),nrm(up*.72+lf*sg*.6-fw*.25),s.Dv((sg*.55,-1,.12))); p.fingers(S,'flat',.8); p.fingers(S,'cup',.26)
        s.expr=dict(fear=.9,shock=.6,blink=max(f*.5,ease((t-47.35)/.12))); return p
class Helen(Low):
    """Under the manager's desk, knees up, hands over her ears."""
    def __init__(s): super().__init__('helen','f',6.60,4.86,3,26)
    def pose(s,t):
        s.props={}; f=scare(t,.3); rk=np.sin(t*2*np.pi*.27)*(1-f); lo=e_([(0,0),(20.8,0),(21.8,1),(24.8,1),(25.5,0)],t)*(1-f)
        p=s.start(t,tilt=2+1.5*rk,H=.12); s.lean(p,pitch=70+4*f-5*lo+1.5*rk,roll=-3)
        for S,sg in(('L',1),('R',-1)): s.legdirs(p,S,(sg*.09,.70,.70),(sg*.06,-1,.02),(sg*.10,0,1))
        s.floor(p,['Pelvis'])
        for S,sg in(('L',1),('R',-1)): A=p.P[p.i(f'{S} Foot')].copy(); A[1]=s.r.ankle; A[2]=min(A[2],5.30); p.leg(S,A,toe=s.Dv((sg*.10,0,1)),pole=s.Dv((sg*.06,1,.2)))
        p.look(lookp([(0,s.W((0,.05,.9))),(21.4,(5.6,.2,6.6)),(25.2,s.W((0,.05,.9)))],t,.6),1,maxp=50)
        hd=p.G[p.i('Head')]; h=p.P[p.i('Head')]; up,fw,lf=hd[:,0],hd[:,1],hd[:,2]
        for S,sg in(('L',1),('R',-1)): W=h+lf*sg*(.112-.008*f)-up*.030+fw*.050+s.sh(sg*3,.003); p.arm(S,W,nrm(up*.86-fw*.42-lf*sg*.10),nrm(-fw*.55-up*.35),s.Dv((sg*.55,-1,.55))); p.fingers(S,'relaxed'); p.fingers(S,'flat',.6)
        s.expr=dict(fear=.7+.2*f,blink=1-lo*.95); return p
class Kit(Low):
    """Made to kneel and face a column, palms on the stone."""
    def __init__(s): super().__init__('kit','m',6.56,-.98,90,27)
    def pose(s,t):
        s.props={}; f=scare(t,.15); br=np.sin(t*2*np.pi*.55); lk=e_([(34.7,0),(35.2,1),(38.4,1),(39.0,0)],t)
        s.yaw=s.yaw0; s.pos=P(s.x,0,s.z); s.t=t; p=Pose(s.r,s.samp(s.idle,0),s.pos); s.kneel(p,'both',s.x,s.z,s.yaw0,sit=.10+.22*f+e_([(0,0),(20,.12),(47.2,.12),(47.7,.5)],t)); s.lean(p,pitch=9+7*f+16*ease((t-47.25)/.35)+1.0*br,yaw=-6*lk)
        for S,sg in(('L',1),('R',-1)):
            hy=(1.34 if S=='L' else 1.27)-.10*f-.22*ease((t-47.25)/.4); an=np.radians(sg*17); cx,cz=7.4,-1.0; n_=P(-np.cos(an),0,-np.sin(an)); W=P(cx,0,cz)+n_*(.385+.034)+P(0,hy-.07,0)+s.sh(sg,.002); p.arm(S,W,nrm(P(0,1,0)+P(0,0,-1)*(-sg)*-.18),nrm(P(0,0,1)*(sg)*1.+P(0,.1,0)),s.Dv((sg*.8,-1,-.1))); p.fingers(S,'spread',.5); p.fingers(S,'flat',.3)
        tg=lookp([(0,(7.0,1.0,-1.0)),(9.5,(7.0,.5,-1.0)),(14,(7.0,1.1,-1.05)),(35.0,(9.4,1.7,1.4)),(38.6,(7.0,1.0,-1.0)),(47.4,(6.9,.2,-1.0))],t,.4); p.look(tg,1,maxy=70)
        s.expr=dict(fear=.7+.25*f,shock=.6*lk,blink=max(f*.8,ease((t-47.3)/.15)) if t<34 or t>38.8 else 0); return p
class Samuel(Low):
    """The manager, bent over the drawers with both palms flat."""
    def __init__(s): super().__init__('samuel','m',-5.20,-5.98,181,28)
    def pose(s,t):
        s.props={}; f=scare(t,.13); br=np.sin(t*2*np.pi*.4); gl=e_([(30.2,0),(30.8,1),(32.2,1),(32.8,0)],t)*(1-f); dn=ease((t-47.3)/.5)
        p=s.start(t,tilt=17+4*dn,H=.93-.03*f-.10*dn); s.lean(p,pitch=18+8*f+14*dn+1.1*br,yaw=16*gl)
        for S,sg in(('L',1),('R',-1)): p.leg(S,s.W((sg*.17,s.r.ankle,(-.02 if S=='L' else .10)+.02)),toe=s.Dv((sg*.16,0,1)),pole=s.Dv((sg*.06,.1,1)))
        for S,sg in(('L',1),('R',-1)): p.arm(S,P(-5.20-sg*.30,.900+.058,-6.60)+s.sh(sg,.0015),s.Dv((sg*.10,-.16,1)),s.Dv((-sg*1,.02,.15)),s.Dv((sg*.9,.35,-.9))); p.fingers(S,'spread',.45); p.fingers(S,'flat',.35)
        tg=lookp([(0,(-5.2,.55,-6.6)),(6,(-5.0,.7,-6.6)),(20,(-5.3,.5,-6.6)),(30.4,(-3.6,1.2,-5.4)),(32.4,(-5.2,.55,-6.6))],t,.45); p.look(tg,1,maxp=50)
        s.expr=dict(grim=.45,fear=.35+.35*f,blink=max(.35*(1-gl),ease((t-47.3)/.15))); return p
def lookp(keys,t,q=.5):
    i,u=seg(keys,t); a=np.asarray(keys[i][1],float)
    if i==len(keys)-1 or u==0: return a
    b=np.asarray(keys[i+1][1],float); d=min(q,keys[i+1][0]-keys[i][0]); return a+(b-a)*ease((t-keys[i+1][0]+d)/d)
CROWD=dict(walter=Walter,grace=Grace,marcus=Marcus,arjun=Arjun,nina=Nina,helen=Helen,kit=Kit,samuel=Samuel)
