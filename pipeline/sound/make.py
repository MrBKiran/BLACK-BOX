import sys; sys.path.insert(0,'.'); from say import *; from lines import *; import json
only=set(sys.argv[1:]); out={}
def score(st,want): return (st['rng']*.5+st['f0']*.05+st['tilt']*.4 if want=='hi' else -st['rng']*.4-st['f0']*.03) 
for who,i,t,text,how,near in LINES:
    if only and i not in only: continue
    H=dict(HOW[how]); rows,speeds,want,dr=H.pop('rows'),H.pop('speeds'),H.pop('want'),H.pop('drive'); B=BASE[who]
    C=[]
    for r in rows:
        for sp in speeds: a=raw(text.replace('\u2019',"'").replace('\u2026','...'),CAST[who],sp,row=r); C.append((len(a)/SR*sp,a,r,sp))
    md=np.median([c[0] for c in C]); best=None
    for d,a,r,sp in C:
        if not .82<d/md<1.35: continue
        s=stats(a); k=score(s,want)
        if best is None or k>best[0]: best=(k,a,s,r,sp)
    _,a,s,r,sp=best; K=dict(H)
    for k,v in B.items(): K[k]=K.get(k,1 if k=='formant' else 0)*(v if k=='formant' else 1)+(0 if k=='formant' else v)
    if 'to' in K:
        tg=K.pop('to')*(1.42 if who in('wren','maya','ines','grace','nina','helen') else 1); K['up']=float(np.clip(12*np.log2(tg/s['f0']),0,8.5))
    y=trim(drive(comp(shape(a,**K)),dr)); y/=np.max(np.abs(y)); sf.write(f'v/{i}.wav',y*.9,SR); z=stats(y); print(i,who,how,text,'| row',r,'speed',sp,s,'->',z,flush=True)
