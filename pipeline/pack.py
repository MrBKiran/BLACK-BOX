"""Everything that moves, in one small file: rounded, stored as differences from one moment to the next, then squeezed."""
import pickle,json,struct,zlib,numpy as np,sys
sys.path.insert(0,'/root/work')
MAIN=['voss','ines','dom','theo','wren','pell','maya','leo']; CROWD=['walter','grace','marcus','arjun','nina','helen','kit','samuel']; W=MAIN+CROWD; EX=['fear','shout','grim','shock','blink','smirk']
D={w:pickle.load(open(f'/root/work/out/anims/{w}.pkl','rb')) for w in W}; ts=D['voss']['t']; n=len(ts); blobs=[]; off=0
def put(a,size):
    """a: samples x channels of whole numbers. Each channel is stored on its own, as steps, low bytes first."""
    global off; a=np.asarray(a,np.int64); a=a.reshape(len(a),-1).T; d=np.diff(a,axis=1,prepend=0); u=d.astype({2:'<i2',4:'<i4'}[size]) if size>1 else d.astype('i1'); assert size==4 or (np.cumsum(u.astype(np.int64),1)-a==0).all() or size<4
    b=np.frombuffer(u.tobytes(),'u1').reshape(-1,size).T.tobytes(); r=[off,a.shape[1],a.shape[0]]; blobs.append(b); off+=len(b); return r
def cont(q):
    q=q.copy()
    for k in range(1,len(q)):
        s=np.sign((q[k]*q[k-1]).sum(-1,keepdims=True)); s[s==0]=1; q[k]*=s
    return q
H=dict(n=n,times=put(np.round(ts*1e4)[:,None],4),actors={},props={},expr=EX)
i46=int(np.searchsorted(ts,46.0)); few=np.unique(np.r_[np.arange(0,i46,3),np.arange(i46,n,2),n-1]); every=np.arange(n)
H['few']=put(few[:,None],2)
for w in W:
    d=D[w]; k=few if w in CROWD else every; q=cont(d['q'])[k]; e=np.array([[x.get(c,0) for c in EX] for x in d['expr']])[k]; st=[i for i in range(q.shape[1]) if np.abs(q[:,i]-q[0,i]).max()<4e-4]; mv=[i for i in range(q.shape[1]) if i not in st]
    H['actors'][w]=dict(few=int(w in CROWD),bones=[d['names'][i] for i in mv],q=put(np.round(q[:,mv]*8191),2),fixed={d['names'][i]:[round(float(v),4) for v in q[0,i]] for i in st},root=put(np.round(d['root'][k]*1e4),4),expr=put(np.round(np.clip(e,0,1)*127),1))
P={}
for w in W:
    for k,x in enumerate(D[w]['props']):
        for nm,v in x.items():
            if v is not None: P.setdefault(nm,{})[k]=v
for nm,m in P.items():
    ks=sorted(m); q=cont(np.array([m[k][1] for k in ks])); H['props'][nm]=dict(k=put(np.array(ks)[:,None],2),p=put(np.round(np.array([m[k][0] for k in ks])*2e4),4),q=put(np.round(q*32767),2))
h=json.dumps(H,separators=(',',':')).encode(); raw=struct.pack('<I',len(h))+h+b''.join(blobs); out=zlib.compress(raw,9); open('/root/work/out/anim.bin','wb').write(out); print('anim',len(raw),'->',len(out),n,len(few),{k:len(v) for k,v in P.items()})
