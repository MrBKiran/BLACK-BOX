"""Builds every sound effect: recordings (CC0) trimmed and layered, the rest made from scratch. 44.1 kHz mono."""
import numpy as np, soundfile as sf, scipy.signal as sg, json, os
SR=44100; R=np.random.default_rng(7); OUT={}
def rd(n): a,_=sf.read(f'./w/{n}.wav'); return a.astype('f8')
def nrm(a,p=.9): return a/np.max(np.abs(a))*p
def T(d): return np.arange(int(d*SR))/SR
def bp(a,lo,hi,o=2): return sg.sosfilt(sg.butter(o,[lo,min(hi,SR/2*.98)],'bandpass',fs=SR,output='sos'),a)
def lp(a,f,o=2): return sg.sosfilt(sg.butter(o,f,'low',fs=SR,output='sos'),a)
def hp(a,f,o=2): return sg.sosfilt(sg.butter(o,f,'high',fs=SR,output='sos'),a)
def noise(d): return R.standard_normal(int(d*SR))
def pitch(a,k): n=int(len(a)/k); return np.interp(np.arange(n)*k,np.arange(len(a)),a)
def mix(d,L):
    o=np.zeros(int(d*SR))
    for t,a,g in L: i=int(t*SR); m=min(len(a),len(o)-i); 
    for t,a,g in L:
        i=int(t*SR); m=min(len(a),len(o)-i)
        if m>0: o[i:i+m]+=a[:m]*g
    return o
def fade(a,i=.001,o=.02):
    n,m=int(i*SR),int(o*SR); a=a.copy(); a[:n]*=np.linspace(0,1,n); a[-m:]*=np.linspace(1,0,m)**1.5; return a
def onset(a,th=.1): k=np.flatnonzero(np.abs(a)>th*np.max(np.abs(a)))[0]; return a[max(0,k-20):]
def put(n,a,p=.9): OUT[n]=fade(nrm(a,p))
# --- guns: a dry recorded crack, a body that moves air, and a mechanical tail
def shot(rec,dur,body,crack,weight,seed):
    t=T(dur); g=onset(rec)[:len(t)]; g=np.pad(g,(0,len(t)-len(g))); n=np.random.default_rng(seed).standard_normal(len(t))
    boom=np.sin(2*np.pi*(body*t*(1-.35*np.minimum(t/.25,1))))*np.exp(-t*11)*np.minimum(t*900,1); blast=lp(n,crack)*np.exp(-t*26)*np.minimum(t*4000,1); air=lp(n[::-1],900)*np.exp(-t*7)*.35
    return np.tanh(2.6*(nrm(g)*.9+nrm(boom)*weight+nrm(blast)*.75+nrm(air)*.25*weight))
g3=rd('gunshot-3'); g2=rd('gunshot-2'); g1=rd('gunshot-1')
put('pistol',shot(g3[:int(.62*SR)],.9,120,7000,.75,1)); put('revolver',shot(pitch(g2[:int(.6*SR)],.88),.95,92,5200,.95,2))
put('shotgun',shot(pitch(g1[:int(1.2*SR)],.8),1.3,62,3600,1.35,3)); put('rack',rd('reload-1'))
# --- glass: the crack, a spray of ringing pieces, then bits landing on marble
gl=[rd(f'impactGlass_heavy_00{i}') for i in range(3)]+[rd(f'impactGlass_medium_00{i}') for i in range(2)]
L=[(0,hp(noise(.09)*np.exp(-T(.09)*60),1500),.5)]
for i in range(46): t0=abs(R.normal(0,.05)) if i<18 else R.uniform(.05,.55)**1.1; L.append((t0,pitch(gl[i%5],R.uniform(.8,2.6)),R.uniform(.25,1)*(1 if i<18 else .55)))
for i in range(60): t0=R.uniform(.35,1.7); L.append((t0,pitch(gl[3+i%2],R.uniform(1.6,3.4)),R.uniform(.06,.34)*np.exp(-(t0-.35)*.9)))
a=hp(mix(2.1,L),220); put('glass',np.tanh(a/np.max(np.abs(a))*3.2))
# --- the bag bursts: a dull pop, a rush of powder, cloth, then paper in the air
t=T(1.1); pop=np.sin(2*np.pi*78*t*(1-.4*np.minimum(t/.2,1)))*np.exp(-t*16); rush=bp(noise(1.1),500,5200)*np.minimum(t*60,1)*np.exp(-t*4.2); th=lp(noise(1.1),420)*np.exp(-t*20)
put('burst',np.tanh(1.8*(nrm(pop)*.9+nrm(rush)*.42+nrm(th)*.8+np.pad(nrm(rd('cloth1')),(0,len(t)))[:len(t)]*.35)))
P_=[rd(f'paper-{i}') for i in (1,3,4)]+[rd(f'page_turn-{i}') for i in range(1,6)]; L=[(R.uniform(0,1)**.8*1.9,pitch(P_[i%8],R.uniform(.9,1.7)),R.uniform(.25,1)) for i in range(34)]; a=mix(2.4,L); put('notes',a*np.exp(-T(2.4)*.5)*np.minimum(T(2.4)*8,1))
# --- people
for i in (1,2): put(f'gasp{i}',rd(f'gasp-{i}')[:int(.5*SR)])
put('gasp3',pitch(rd('gasp-2')[:int(.5*SR)],.74)); s=rd('scream-1')[int(.36*SR):]; put('scream',s); 
b=rd('breath-3'); b=hp(b,260); 
for i,(x,y) in enumerate(((.10,.55),(1.22,1.72),(2.42,2.95))): c=b[int(x*SR):int(y*SR)]; w=np.sin(np.pi*np.linspace(0,1,len(c)))**.6; put(f'breath{i+1}',c*w,.7)
t=T(.30); put('heart',np.concatenate([nrm(np.sin(2*np.pi*(62*t-28*t*t))*np.exp(-t*17)*np.minimum(t*160,1)+.35*lp(noise(.3),260)*np.exp(-t*34)),np.zeros(0)])+0)
h=OUT['heart']; OUT['heart']=mix(.62,[(0,h,1),(.19,h,.62)])
# --- shoes on marble: a hard click from the heel, the sole a moment later, a little grit
fc=[rd(f'footstep_concrete_00{i}') for i in range(5)]; rp=[rd(f'footstep0{i}') for i in (0,3,7)]
def heel(f,q,d): t=T(d); return sum(a*np.sin(2*np.pi*f*k*t+p)*np.exp(-t*q*k**.7) for k,a,p in ((1,1,0),(1.83,.55,.4),(2.71,.4,1),(4.1,.22,2)))
for kind,(f,q,lo,g1_,k) in dict(hard=(1150,95,170,.50,1.05),boot=(420,70,110,.30,.80),heel=(1900,120,300,.62,1.25)).items():
    for i in range(5):
        c=pitch(fc[i],k*R.uniform(.95,1.06)); a=mix(.30,[(0,nrm(heel(f*R.uniform(.93,1.08),q,.12)),g1_),(0,nrm(c),.9),(.055+R.uniform(0,.02),nrm(pitch(fc[(i+2)%5],k*.9)),.38),(.03,nrm(hp(noise(.12)*np.exp(-T(.12)*30),2500)),.05)]); put(f'{kind}{i}',hp(a,lo),.8)
for i in range(3): put(f'scuff{i}',bp(rp[i],250,7000),.7)
# --- hands and things
put('strap',mix(.5,[(0,nrm(rd('paper-4')),.5),(.05,nrm(lp(noise(.16)*np.exp(-T(.16)*38),500)),.9),(.02,nrm(rd('cloth2')),.35)])); put('pack',mix(.25,[(0,nrm(rd('footstep_concrete_001')),.6),(.01,nrm(pitch(rd('paper-1'),1.5)),.25)]))
for i in (1,2,3,4): put(f'cloth{i}',rd(f'cloth{i}'),.8)
put('leather',rd('handleSmallLeather')); put('latch',rd('metalLatch')); put('click',rd('metalClick')); put('bag',mix(.9,[(0,nrm(rd('cloth3')),.7),(.15,nrm(rd('beltHandle1')),.6),(.32,nrm(lp(noise(.25)*np.exp(-T(.25)*20),300)),.9)]))
put('grab',mix(.7,[(0,nrm(rd('impactMetal_light_000')),.55),(.05,nrm(bp(noise(.4)*np.exp(-T(.4)*9),1800,6500)),.18),(.12,nrm(rd('metalClick')),.7)]))
put('cup',mix(.7,[(0,nrm(pitch(gl[3],.92)),.7),(.07,nrm(pitch(gl[4],1.2)),.4),(.16,nrm(pitch(gl[3],1.05)),.2)]))
t=T(.09); put('beep',np.sin(2*np.pi*1320*t)*np.minimum(1,np.minimum(t*400,(.09-t)*400)),.5)
t=T(4.7); u=t/4.7; rum=lp(noise(4.7),130)*1.4+bp(noise(4.7),180,520)*.20; mv=np.sin(np.pi*np.clip(u,0,1))**.5; groan=sum(np.sin(2*np.pi*f*(1+.012*np.sin(2*np.pi*.6*t))*t)*a for f,a in ((71,.5),(142.5,.3),(213,.16),(431,.05))); a=rum*mv+groan*mv*(.5+.5*np.sin(2*np.pi*2.3*t)**2)*.45
bolt=mix(4.7,[(0,nrm(rd('impactMetal_heavy_000')) if os.path.exists('./w/impactMetal_heavy_000.wav') else nrm(rd('impactMetal_light_001')),.9),(.09,nrm(lp(noise(.4)*np.exp(-T(.4)*12),220)),1),(4.45,nrm(lp(noise(.25)*np.exp(-T(.25)*18),260)),.8)]); put('vault',nrm(a)*.6+bolt*.9)
for i in range(3): put(f'pick{i}',mix(.35,[(0,nrm(pitch(rd('metalClick'),1.3+.2*i)),.7),(.11+.03*i,nrm(pitch(rd('metalClick'),1.7)),.4),(.02,nrm(bp(noise(.2)*np.exp(-T(.2)*22),2500,8000)),.12)]))
t=T(.11); tk=lambda f:nrm(sum(np.sin(2*np.pi*f*k*t)*np.exp(-t*(70+30*k))*a for k,a in ((1,1),(2.4,.6),(5.1,.3)))+.4*hp(noise(.11)*np.exp(-t*300),2000)); put('tick',tk(780)); put('tock',tk(620))
if __name__=='__main__':
    os.makedirs('fx',exist_ok=True)
    for n,a in OUT.items(): sf.write(f'fx/{n}.wav',a,SR)
    print(len(OUT),'clips',round(sum(len(a) for a in OUT.values())/SR,1),'s')
