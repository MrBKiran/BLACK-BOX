"""Speech gets its mask and its polish, then every clip goes into one small file, with a list of where each begins."""
import sys; sys.path.insert(0,'.'); import numpy as np, soundfile as sf, scipy.signal as sg, json, subprocess, os
from lines import LINES
SR=44100; D='/root/work/blackbox/public/assets'
def eq(a,p): X=np.fft.rfft(a); q=np.fft.rfftfreq(len(a),1/SR); return np.fft.irfft(X*np.interp(np.log(np.maximum(q,20)),np.log([x for x,_ in p]),[10**(y/20) for _,y in p]),len(a))
MASK=[(20,0),(250,1),(500,2.5),(900,1),(1800,-4),(3000,-8.5),(5000,-13),(9000,-20),(20000,-30)]; OPEN=[(20,-40),(90,-12),(150,0),(2500,1.5),(6000,0),(20000,-6)]; WH=[(20,-60),(300,-20),(700,0),(6000,2),(20000,-4)]
def rms(a): e=np.sqrt(sg.fftconvolve(a*a,np.ones(2205)/2205,'same').clip(0)); return np.sqrt(np.mean(e[e>e.max()*.2]**2))
C={}; meta=[]
for who,i,t,text,how,near in LINES:
    a,sr=sf.read(f'./v/{i}.wav'); a=sg.resample_poly(a,147,80); a=eq(a,WH if how=='whisper' else OPEN)
    if who in('voss','ines','dom'): a=eq(a,MASK); a=np.tanh(a/np.max(np.abs(a))*1.3)
    tgt={'shout':.24,'cry':.24,'bark':.21,'fear':.17,'low':.17,'mutter':.15,'whisper':.15}[how]; a=a/rms(a)*tgt; pk=np.max(np.abs(a)); a=np.tanh(a/max(pk,.95)*1.0)*max(pk,.95) if pk>.95 else a; a=np.clip(a,-.97,.97); n=int(.004*SR); a[:n]*=np.linspace(0,1,n); m=int(.03*SR); a[-m:]*=np.linspace(1,0,m); C[i]=a; meta.append((who,i,t,text,near,len(a)/SR))
for f in sorted(os.listdir('./fx')): C[f[:-4]]=sf.read(f'./fx/{f}')[0]
gap=int(.06*SR); mark=np.sin(2*np.pi*3000*np.arange(int(.02*SR))/SR)*.9; o=[np.zeros(int(.1*SR)),mark,np.zeros(int(.2*SR))]; pos=sum(map(len,o)); t0=int(.1*SR); idx={}
for k,a in C.items(): idx[k]=[round((pos-t0)/SR,4),round(len(a)/SR,4)]; o+=[a,np.zeros(gap)]; pos+=len(a)+gap
A=np.concatenate(o); sf.write('/tmp/clips.wav',A,SR); print('clips',len(C),round(len(A)/SR,1),'s')
h,_=sf.read('./fx_hold.wav'); f,_=sf.read('./fx_freeze.wav'); hd=np.concatenate([np.zeros((int(.1*SR),2)),np.stack([mark,mark],1),np.zeros((int(.2*SR),2)),h,np.zeros((gap,2)),f]); i0=int(.32*SR); idx['hold']=[round((i0-t0)/SR,4),round(len(h)/SR,4)]; idx['freeze']=[round((i0+len(h)+gap-t0)/SR,4),round(len(f)/SR,4)]; sf.write('/tmp/bed.wav',hd,SR)
for a,b,r in (('/tmp/clips.wav','sound.mp3','96k'),('/tmp/bed.wav','bed.mp3','96k')): subprocess.run(['ffmpeg','-y','-loglevel','error','-i',a,'-map_metadata','-1','-fflags','+bitexact','-flags:a','+bitexact','-id3v2_version','0','-c:a','libmp3lame','-b:a',r,f'{D}/{b}'],check=True); print(b,os.path.getsize(f'{D}/{b}')//1000,'kB')
json.dump(idx,open(f'{D}/sound.json','w'),separators=(',',':'))
q=lambda s: json.dumps(s,ensure_ascii=False)
s="/** What people say, and when: seconds after 10:46:24. Nobody names one of the crew, and nobody knows more than the case lets them. Timings come from pipeline/sound. */\nexport interface Line { who: string; id: string; t: number; text: string; /** how long it takes to say */ len: number; /** under their breath: only heard, and captioned, up close */ near?: boolean }\nexport const LINES: Line[] = [\n"+''.join(f"  {{ who: '{w}', id: '{i}', t: {t}, text: {q(x)}, len: {n:.2f}{', near: true' if near else ''} }},\n" for w,i,t,x,near,n in meta)+"];\n"
open('/root/work/blackbox/src/sound/lines.ts','w').write(s)
fl=json.load(open(f'{D}/files.json')); fl=sorted(set(fl)|{'sound.mp3','bed.mp3','sound.json'}); json.dump([x for x in fl],open(f'{D}/files.json','w'))
