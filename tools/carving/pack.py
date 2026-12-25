import numpy as np,pyfqmr,gzip,base64,json,sys
from scipy.spatial import cKDTree
m=np.load('mesh.npz');v,f,n,ao=m['v'],m['f'],m['n'],m['ao'];T=cKDTree(v)
# hidden parts go: the bottom and the far back
out={}
for name,t in(('near',int(sys.argv[1]) if len(sys.argv)>1 else 40000),('far',9000)):
    S_=pyfqmr.Simplify();S_.setMesh(v,f);S_.simplify_mesh(target_count=t,aggressiveness=5,preserve_border=False,verbose=0);a,b,_=S_.getMesh();d,i=T.query(a);N=n[i];A=ao[i]
    lo,hi=a.min(0),a.max(0);q=np.round((a-lo)/(hi-lo)*65535).astype('<u2');nn=np.round(N*127).astype('i1')
    raw=q.T.tobytes()+nn.T.tobytes()+np.round(A*255).astype('u1').tobytes();assert len(a)<65536;idx=b.astype('<u2')
    z=gzip.compress(raw+idx.T.tobytes(),9,mtime=0);out[name]=dict(n=len(a),t=len(b),lo=[round(float(x),2) for x in lo],hi=[round(float(x),2) for x in hi],z=base64.b64encode(z).decode());print(name,len(a),len(b),len(z)//1024,'KB')
import math,os
J=dict(about="Four heads in granite, modelled in code (tools/carving). near and far: gzip, base64: positions (3 rows of uint16 between lo and hi), normals (3 rows of int8), shade (uint8), then the triangles (3 rows of uint16). Axes: right, up, forward",at=[-2346,1745,1886.5],scale=1.3,turn=round(math.atan2(.749,.663),4),sun=[-.12,.75,.96],near=out['near'],far=out['far'])
json.dump(J,open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../rides/carvings/rushmore.json'),'w'),separators=(',',':'))
