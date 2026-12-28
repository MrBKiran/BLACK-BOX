"""The held note: the last second of the robbery, stretched until it stands still, over a low uneasy chord. 10 s loops, stereo."""
import numpy as np, soundfile as sf, scipy.signal as sg
SR=44100; R=np.random.default_rng(3); N=10*SR
def rd(n): return sf.read(f'./fx/{n}.wav')[0]
def hall(a,s):
    t=np.arange(int(2.3*SR))/SR; r=np.random.default_rng(s); ir=r.standard_normal(len(t))*np.exp(-t*3); ir=sg.lfilter([.35],[1,-.65],ir); return sg.fftconvolve(a,ir)[:len(a)+SR]
def hold_spec(a,seed,win=16384,centre=None):
    """random-phase resynthesis of one averaged spectrum: sound with its time taken out, circular so it loops"""
    r=np.random.default_rng(seed); w=np.hanning(win); hop=win//4; o=np.zeros(N); M=[np.abs(np.fft.rfft(a[i:i+win]*w)) for i in range(0,max(1,len(a)-win),win//4)] or [np.abs(np.fft.rfft(np.pad(a,(0,win))[:win]*w))]; M=np.array(M)
    K=N//hop
    for k in range(K):
        u=(np.sin(2*np.pi*k/K+seed)*.5+.5)*(len(M)-1); i=int(u); m=M[i]*(1-(u-i))+M[min(i+1,len(M)-1)]*(u-i); g=np.fft.irfft(m*np.exp(2j*np.pi*r.random(len(m))))*w; idx=(np.arange(win)+k*hop)%N; o[idx]+=g
    return o/np.sqrt(np.mean(o**2))
def tone(f,cents,am,seed):  # partials snapped to the loop length so nothing clicks
    t=np.arange(N)/SR; o=0
    for c in cents: k=round(f*2**(c/1200)*10)/10; o=o+np.sin(2*np.pi*k*t+seed*c+seed)
    return o*(1-am+am*np.sin(2*np.pi*(1+seed%3)/10*t+seed))/len(cents)
def eq(a,p): X=np.fft.rfft(a); q=np.fft.rfftfreq(len(a),1/SR); return np.fft.irfft(X*np.interp(np.log(np.maximum(q,20)),np.log([x for x,_ in p]),[10**(y/20) for _,y in p]))
out={}
m=np.zeros(int(2.6*SR)); 
for n,t,g in (('burst',.0,.7),('shotgun',.3,.9),('glass',.32,1.6),('scream',.37,.35),('pistol',.84,.9),('revolver',.845,.8),('notes',.05,.6)): a=rd(n); i=int(t*SR); L=min(len(a),len(m)-i); m[i:i+L]+=a[:L]*g
wet=hall(m,1); wet[:len(m)]+=m*.4
low=[(20,-30),(90,-8),(160,0),(600,-3),(1500,-10),(4000,-19),(9000,-30),(16000,-50)]
for ch in (0,1):
    chord=sum(g*tone(f,(-5+ch*2,4-ch*2),am,s+ch) for f,g,am,s in ((110,.55,.3,1),(116.5,.34,.55,2),(164.8,.42,.4,3),(233.1,.30,.55,4),(329.6,.16,.7,5),(349.2,.12,.8,6),(698.5,.045,.85,7),(1396.9,.018,.9,8)))
    air=eq(hold_spec(hall(rd('glass')*1.,5),11+ch),[(20,-60),(300,-40),(900,-14),(2500,-6),(6000,-14),(12000,-30),(16000,-50)]); h=chord/np.sqrt(np.mean(chord**2))*.85+air*.30; out[('hold',ch)]=h
    f=eq(hold_spec(wet[int(.25*SR):],21+ch),low); out[('freeze',ch)]=f/np.sqrt(np.mean(f**2))*.75+chord/np.sqrt(np.mean(chord**2))*.65
for n in ('hold','freeze'):
    s=np.stack([out[(n,0)],out[(n,1)]],1); s=s/np.max(np.abs(s))*.8; print(n,'rms',np.sqrt(np.mean(s**2)).round(3)); s=np.concatenate([s,s[:int(.7*SR)]]); sf.write(f'fx_{n}.wav',s,SR)
