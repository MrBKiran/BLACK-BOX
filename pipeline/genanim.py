import sys; sys.path.insert(0,'/root/work')
from acts import *
import pickle,time
who=sys.argv[1]; ts=TIMES if len(sys.argv)<3 else np.array([float(x) for x in sys.argv[2].split(',')])
A=ACT[who](); t0=time.time(); Ls=[];Rt=[];Ex=[];Pr=[];Hd=[]
KEEP=[i for i,n in enumerate(A.r.names) if not any(k in n for k in('Mouth','Lip','Cheek','Masseter','Caninus','Eyebrow','Nose','MJaw','Tongue','EyeBlink','UpperLip'))]
for t in ts:
    p=A.pose(float(t)); Ls.append(matq(p.L[KEEP])); Rt.append(p.root.copy()); Ex.append(dict(A.expr)); Pr.append({k:(None if v is None else (np.array(v[0]),matq(np.array(v[1])[None])[0])) for k,v in A.props.items()}); Hd.append(((p.P[p.i('LEye')]+p.P[p.i('REye')])/2,p.G[p.i('Head')]))
pickle.dump(dict(who=who,t=ts,names=[A.r.names[i] for i in KEEP],q=np.array(Ls),root=np.array(Rt),expr=Ex,props=Pr,head=Hd),open(f'/root/work/out/anims/{who}.pkl','wb'))
print(who,len(ts),len(KEEP),round(time.time()-t0,1))
