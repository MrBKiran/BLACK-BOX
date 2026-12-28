import pickle,json,struct,numpy as np,sys,gzip
sys.path.insert(0,'/root/work'); 
W=['voss','ines','dom','theo','wren','pell','maya','leo']; EX=['fear','shout','grim','shock','blink','smirk']
D={w:pickle.load(open(f'/root/work/out/anims/{w}.pkl','rb')) for w in W}; ts=D['voss']['t']; n=len(ts); blobs=[];off=0
def put(a):
    global off; b=a.tobytes(); r=[off,a.size]; blobs.append(b); off+=len(b); pad=(-off)%4; blobs.append(b'\0'*pad); off+=pad; return r
H=dict(n=n,times=put(ts.astype('<f4')),actors={},props={})
def cont(q):
    q=q.copy()
    for k in range(1,len(q)): 
        s=np.sign((q[k]*q[k-1]).sum(-1,keepdims=True)); s[s==0]=1; q[k]*=s
    return q
for w in W:
    d=D[w]; q=cont(d['q']); e=np.array([[x.get(k,0) for k in EX] for x in d['expr']]); st=[i for i in range(q.shape[1]) if np.abs(q[:,i]-q[0,i]).max()<2e-4]; mv=[i for i in range(q.shape[1]) if i not in st]
    H['actors'][w]=dict(bones=[d['names'][i] for i in mv],q=put(np.round(q[:,mv]*32767).astype('<i2')),fixed={d['names'][i]:[round(float(v),5) for v in q[0,i]] for i in st},root=put(d['root'].astype('<f4')),expr=put(np.round(np.clip(e,0,1)*255).astype('u1')))
P={}
for w in W:
    for k,x in enumerate(D[w]['props']):
        for nm,v in x.items():
            if v is not None: P.setdefault(nm,{})[k]=v
for nm,m in P.items():
    ks=sorted(m); q=cont(np.array([m[k][1] for k in ks])); H['props'][nm]=dict(k=put(np.array(ks,'<u2')),p=put(np.array([m[k][0] for k in ks]).astype('<f4')),q=put(q.astype('<f4')))
H['expr']=EX; h=json.dumps(H,separators=(',',':')).encode(); h+=b' '*((-len(h))%4)
out=struct.pack('<I',len(h))+h+b''.join(blobs); open('/root/work/out/anim.bin','wb').write(out); print('anim',len(out),len(gzip.compress(out,6)),n,{k:len(v) for k,v in P.items()})
