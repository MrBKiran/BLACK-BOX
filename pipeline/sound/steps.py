import sys; sys.path.insert(0,'../..'); from acts import *; import json
out={}
for w in ACT:
    A=ACT[w](); L=[]; prev={}
    for S,t0,t1,B in A.steps.steps:
        p=B[0]; a=prev.get(S); d=float(np.hypot(p[0]-a[0],p[2]-a[2])) if a is not None else .3; prev[S]=p
        L.append([round(float(t1),2),round(float(p[0]),2),round(float(p[2]),2),round(min(1.,d/max(.2,t1-t0)/4.5),2)])
    out[w]=sorted(L); print(w,len(L),L[:3])
json.dump(out,open('./steps.json','w'),separators=(',',':'))
