"""Speech for the eight people: Kokoro (Apache-2.0) run here, then shaped for shouting, muttering and whispering."""
import numpy as np, onnxruntime as ort, pyworld as pw, scipy.signal as sg, soundfile as sf
from kokoro_onnx.tokenizer import Tokenizer
SR=24000; S=None; TK=Tokenizer()
def sess():
    global S
    if S is None: o=ort.SessionOptions(); o.intra_op_num_threads=4; S=ort.InferenceSession('./tts/kokoro.onnx',o)
    return S
V={}
def voice(n):
    if n not in V: V[n]=np.fromfile(f'./tts/kjs/package/voices/{n}.bin','<f4').reshape(-1,256)
    return V[n]
def mixv(spec): # {'am_onyx':.7,'am_fenrir':.3}
    return sum(w*voice(k) for k,w in spec.items()) if isinstance(spec,dict) else voice(spec)
def raw(text,spec,speed=1.,row=None,gb=None,ph=None):
    first=next(iter(spec)) if isinstance(spec,dict) else spec
    ph=ph or TK.phonemize(text,'en-gb' if first[0]=='b' else 'en-us'); ids=TK.tokenize(ph); v=mixv(spec); st=v[min(len(v)-1,len(ids) if row is None else row)][None]
    a=sess().run(None,{'input_ids':np.array([[0,*ids,0]],'i8'),'style':st.astype('f4'),'speed':np.array([speed],'f4')})[0].ravel().astype('f8'); return trim(a)
def trim(a,th=.012,pad=.02):
    e=np.sqrt(sg.lfilter(np.ones(240)/240,1,a*a)); k=np.flatnonzero(e>th*np.max(e)*3); p=int(pad*SR); return a[max(0,k[0]-240-p):k[-1]+p*3]
def f0(a): f,t=pw.harvest(a,SR,60,700,5); return pw.stonemask(a,f,t,SR),t
def stats(a):
    f,_=f0(a); v=f[f>0]; r=np.sqrt(np.mean(a**2)); X=np.abs(np.fft.rfft(a*np.hanning(len(a))))**2; q=np.fft.rfftfreq(len(a),1/SR); tilt=10*np.log10(X[(q>1000)&(q<4000)].sum()/X[(q>100)&(q<1000)].sum())
    return dict(dur=round(len(a)/SR,2),f0=round(float(np.median(v)),0) if len(v) else 0,rng=round(12*np.log2(np.percentile(v,95)/np.percentile(v,5)),1) if len(v) else 0,tilt=round(tilt,1))
def shape(a,up=0.,expand=1.,formant=1.,tilt=0.,rate=1.,whisper=0.,breath=0.,shake=0.,rise=0.):
    """up: semitones; expand: pitch movement; formant: vocal tract; tilt: dB/oct pushed into 1-4 kHz as vocal effort; whisper 0..1; shake: tremble"""
    f,t=f0(a); sp=pw.cheaptrick(a,f,t,SR); ap=pw.d4c(a,f,t,SR); n=sp.shape[1]; q=np.linspace(0,SR/2,n); v=f>0
    if v.any():
        m=np.exp(np.mean(np.log(f[v]))); u=np.linspace(0,1,len(f)); g=m*(f[v]/m)**expand*2**((up+rise*np.sin(np.pi*u[v]))/12)
        if shake: g*=1+shake*np.sin(2*np.pi*6.3*t[v]+.7*np.sin(2*np.pi*1.7*t[v]))
        f=f.copy(); f[v]=g
    if formant!=1: sp=np.stack([np.interp(q/formant,q,r) for r in sp]).copy(order='C')
    if tilt: G=10**(tilt*np.clip(np.log2(np.maximum(q,60)/500),-1.2,3.)/10); G*=1/(1+(q/7000)**4)*.9+.1; sp=(sp*G).copy(order='C')
    if breath: ap=np.clip(ap+breath*(q/ (SR/2))**.5,0,1).copy(order='C')
    if whisper: f=np.where(np.random.default_rng(1).random(len(f))<whisper,0.,f) if whisper<1 else np.zeros_like(f); G=10**(np.clip(np.log2(np.maximum(q,60)/700),-3,1.5)*6/10); sp=(sp*G).copy(order='C'); ap=np.ones_like(ap)
    y=pw.synthesize(f.astype('f8'),sp,ap,SR,5/rate); return y
def drive(a,k): a=a/np.max(np.abs(a)); return np.tanh(a*k)/np.tanh(k)
def comp(a,th=-22,ratio=4,at=.004,rel=.08):
    a=a/np.max(np.abs(a)); e=np.abs(a); o=np.empty_like(e); g=0.; ka,kr=np.exp(-1/(at*SR)),np.exp(-1/(rel*SR))
    for i,x in enumerate(e): g=ka*g+(1-ka)*x if x>g else kr*g+(1-kr)*x; o[i]=g
    d=20*np.log10(o+1e-6); G=np.where(d>th,(th-d)*(1-1/ratio),0); y=a*10**(G/20); return y/np.max(np.abs(y))
