"""pack.py: simplify, light and pack the mountain -> tools/rides/carvings/rushmore.json"""
import os,pyfqmr,gzip,base64,json,sys,io,math,time
from scenefield import *
from light import FB,TW,TH_,FW,WW,WH
from PIL import Image
OUT=sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'../rides/carvings/rushmore.json');NF,NR=(int(a) for a in (sys.argv[2:4] or (28000,17000)));t0=time.time()
def carved(P):   # 1 on and right around the heads, 0 on old rock
    b=np.full(P.shape[:-1],9.)
    for h in HEAD:g=place(P,h);b=np.minimum(b,np.sqrt((g[...,0]/10.5)**2+(np.where(g[...,1]>0,g[...,1]*.85,g[...,1]*(.62 if h[0]=='first' else .8))/11.5)**2))
    return ss(1.55,1.02,b+.13*noise(P[...,0],P[...,1],P[...,2],21,(6,14,6)))*ss(-14,-6,P[...,2]*1.)
def albedo(P,T):
    x,y,z=P[...,0],P[...,1],P[...,2];n=noise(x,y,z,31,(30,40,30));s=noise(x,y,z,32,(2.6,38,2.6));k=noise(x,y,z,33,(1.4,1.6,1.4));c=carved(P)
    old=.62+.07*n+.03*k-.17*ss(.35,1.3,s)*ss(-75,-20,y);new=.84+.025*n+.018*k-.05*ss(.6,1.6,s);b=old*(1-c)+new*c;return np.clip(np.where(T>0,(.30+.70*T),1.)*b,0,1)
# the two pictures: the faces, and the whole front
def pic(k,W,H,qu):
    n=len(__import__('glob').glob(fWORK+'{k}?.npz'));o=np.empty((H,W,3),'f4');z=np.empty((H,W),'f4')
    for i in range(n):q=np.load(fWORK+'{k}{i}.npz');o[i::n]=np.stack([q['d'],q['a'],albedo(q['P'],q['T'])],-1);z[i::n]=q['P'][...,2]
    buf=io.BytesIO();Image.fromarray((np.clip(o,0,1)*255+.5).astype('u1')).save(buf,'JPEG',quality=qu,subsampling=0);print('picture',len(buf.getvalue())//1024,'KB',time.time()-t0);return base64.b64encode(buf.getvalue()).decode(),z
def share(V,N,Z,fb,W,H,m,tol,rim):
    px=(V[:,0]-fb[0])/(fb[1]-fb[0])*W-.5;py=(fb[3]-V[:,1])/(fb[3]-fb[2])*H-.5;dz=np.abs(nd.map_coordinates(Z,[np.clip(py,0,H-1),np.clip(px,0,W-1)],order=1)-V[:,2]);e=np.minimum(np.minimum(px,W-px),np.minimum(py,H-py))-m
    return np.clip(tol-dz/tol,0,1)*ss(.12,.36,N[:,2])*np.clip(e/rim,0,1)
LI,ZI=pic('l',TW,TH_,84);LW,ZW=pic('w',WW,WH,80)
m=np.load(WORK+'mesh0.npz');v,f=m['v'],m['f'];real=np.load(WORK+'rock.npz')['real']
g=nd.map_coordinates(real,[(v[:,0]-r[0])/ST,(v[:,2]-F0)/ST],order=1,mode='nearest');up=v[:,1]>g-2;f=f[up[f].any(1)]
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as CC
_,lab=CC(coo_matrix((np.ones(len(f)),(f[:,0],f[:,1])),(len(v),)*2)+coo_matrix((np.ones(len(f)),(f[:,1],f[:,2])),(len(v),)*2),directed=False);f=f[lab[f[:,0]]==np.bincount(lab[f[:,0]]).argmax()]
face=np.zeros(len(v),bool)
for h in HEAD:
    q=place(v,h);face|=(np.abs(q[:,0])<9.8)&(q[:,1]>(-23 if h[0]=='first' else -15.5))&(q[:,1]<14.5)&(q[:,2]>-3.5)
ff=face[f].all(1)
def simp(f_,t,ag):
    u_,i=np.unique(f_,return_inverse=True);S_=pyfqmr.Simplify();S_.setMesh(v[u_],i.reshape(-1,3));S_.simplify_mesh(target_count=t,aggressiveness=ag,preserve_border=True,verbose=0);a,b,_=S_.getMesh();print(len(f_),'->',len(b));return a,b
out={}
for name,a_,b_ in(('near',NF,NR),('far',7000,6000)):
    a,b=simp(f[ff],a_,4 if name=='near' else 8);c,d=simp(f[~ff],b_,8);V=np.vstack([a,c]).astype('f4');I=np.vstack([b,d+len(a)]);V,inv=np.unique(np.round(V,3),axis=0,return_inverse=True);I=inv.reshape(-1)[I]
    N=nrm(V,.35);dl,ao=shade(V+N*.1,N,SUN);TT=fn(V,True)[1];al=albedo(V,TT);W=share(V,N,ZI,FB,TW,TH_,4,1.3,60);W2=share(V,N,ZW,FW,WW,WH,3,2.6,20)
    lo,hi=V.min(0),V.max(0);q=np.round((V-lo)/(hi-lo)*65535).astype('<u2');nn=np.round(N*127).astype('i1');assert len(V)<65536
    raw=q.T.tobytes()+nn.T.tobytes()+b''.join(np.round(np.clip(k,0,1)*255).astype('u1').tobytes() for k in(dl,ao,al,W,W2))
    z=gzip.compress(raw+I.astype('<u2').T.tobytes(),9,mtime=0);out[name]=dict(n=len(V),t=len(I),lo=[round(float(x),2) for x in lo],hi=[round(float(x),2) for x in hi],z=base64.b64encode(z).decode());print(name,len(V),len(I),len(a),len(z)//1024,'KB',time.time()-t0)
s=SUN;w=[s[0]*.663+s[2]*.749,s[1],s[0]*-.749+s[2]*.663]
J=dict(about="A mountain with four heads, modelled in code (tools/carving). near and far: gzip, base64: positions (3 rows of uint16 between lo and hi), normals (3 rows of int8), then sunlight, open sky, stone tone and the  shares of the two pictures (uint8 each), then the triangles (3 rows of uint16). Axes: right, up, forward. light: the same three shades as pictures, seen from the front: the faces, and the whole mountain",
 at=[-2346,YE,1886.5],turn=round(math.atan2(.749,.663),4),look=[round(-2346+6*.663,1),YE-1,round(1886.5-6*.749,1)],sun=[round(float(x),3) for x in w],front=[list(FB),list(FW)],light=[LI,LW],near=out['near'],far=out['far'])
json.dump(J,open(OUT,'w'),separators=(',',':'));print(len(json.dumps(J))//1024,'KB in all')
