# sanity check without ears: does a small recogniser still find the words?
import soundfile as sf, scipy.signal as sg, numpy as np, sys, re, os; sys.path.insert(0,'.'); from lines import LINES
from pocketsphinx import Decoder, get_model_path

def words(t): return [{"vault's":'vaults'}.get(x,x) for x in re.sub(r"[^a-z' ]",' ',t.lower().replace('\u2019',"'")).split()]
gram='#JSGF V1.0;\ngrammar g;\npublic <l> = '+' | '.join('('+' '.join(words(l[3]))+')' for l in LINES)+';\n'; open('/tmp/g.jsgf','w').write(gram)
d=Decoder(samprate=16000,jsgf='/tmp/g.jsgf',loglevel='FATAL'); ok=0
for who,i,t,text,how,near in LINES:
    a,sr=sf.read(f'v/{i}.wav'); a=sg.resample_poly(a,2,3); a=np.concatenate([np.zeros(4000),a*.6,np.zeros(4000)]); d.start_utt(); d.process_raw((a*32000).astype('<i2').tobytes(),full_utt=True); d.end_utt(); h=d.hyp(); r=h.hypstr if h else ''; g=r.split()==words(text); ok+=g
    if not g: print(i,how,'said:',' '.join(words(text)),'| heard:',r)
print(ok,'of',len(LINES))
