from osm import *
from shapely.geometry import Polygon,LineString,Point,MultiPoint
from shapely import affinity,contains_xy
from shapely.strtree import STRtree
from skimage.measure import find_contours,approximate_polygon
BP=[]
for i,(q,t) in W.items():
  if t.get('building','no')!='no' and len(q)>3:
    try:P=Polygon(wxz(i))
    except Exception:continue
    if P.is_valid and P.area>8:BP.append(('w'+i,P,t))
for i,(t,m) in REL.items():
  if t.get('building','no')!='no':
    for r,ro in m:
      if ro=='outer' and r in W and len(W[r][0])>3:
        P=Polygon(wxz(r))
        if P.is_valid and P.area>8:BP.append(('r'+i,P,t))
ST=STRtree([b[1] for b in BP]) if BP else None
BR=[LineString(wxz(i)).buffer(9) for i,(q,t) in W.items() if t.get('bridge','no')!='no' and len(q)>1]
S_=.5
def planar(H,n=5):
  k=np.ones((n,n));u=np.arange(n)-n//2;c=lambda a,w:nd.correlate(a,w,mode='nearest')/n**2
  m=c(H,k);v=c(H*H,k)-m*m;X=np.tile(u,(n,1)).astype(float);sx=(X**2).mean();gx=c(H,X)/sx;gy=c(H,X.T)/sx
  return np.sqrt(np.clip(v-sx*(gx**2+gy**2),0,None)),np.hypot(gx,gy)/S_
def rectil(P):  # rotated-frame contour -> right-angled outline
  Q=approximate_polygon(P,1.1)[:-1]
  if len(Q)<4:return None
  s=[]
  for a,b in zip(Q,np.roll(Q,-1,0)):
    v=b-a;h=abs(v[0])>=abs(v[1]);L=np.hypot(*v);m=(a+b)/2;s.append([h,m[1] if h else m[0],L])
  r=[]
  for x in s:
    if r and r[-1][0]==x[0]:r[-1][1]=(r[-1][1]*r[-1][2]+x[1]*x[2])/(r[-1][2]+x[2]);r[-1][2]+=x[2]
    else:r.append(x)
  if len(r)>1 and r[0][0]==r[-1][0]:x=r.pop();r[0][1]=(r[0][1]*r[0][2]+x[1]*x[2])/(r[0][2]+x[2])
  if len(r)<4 or len(r)%2:return None
  return np.array([[b[1],a[1]] if a[0] else [a[1],b[1]] for a,b in zip(r,r[1:]+r[:1])])
def outline(X,Z):
  best=None
  for th in np.arange(0,90,1.):
    t=np.radians(th);u=X*np.cos(t)+Z*np.sin(t);w=-X*np.sin(t)+Z*np.cos(t);a=np.percentile(u,[.7,99.3]);b=np.percentile(w,[.7,99.3]);A=np.ptp(a)*np.ptp(b)
    if best is None or A<best[0]:best=(A,t,a,b,u,w)
  A,t,a,b,u,w=best;fill=len(X)*S_**2/max(A,1);R=np.array([[a[0],b[0]],[a[1],b[0]],[a[1],b[1]],[a[0],b[1]]]);out=R
  if fill<.86:
    i=((u-a[0])/S_+4).astype(int);j=((w-b[0])/S_+4).astype(int);n=(int(np.ptp(b)/S_)+9,int(np.ptp(a)/S_)+9);k=(i>=0)&(j>=0)&(i<n[1])&(j<n[0]);M=np.zeros(n,bool);M[j[k],i[k]]=1
    M=nd.binary_opening(nd.binary_closing(M,np.ones((5,5))),np.ones((5,5)));cs=find_contours(M.astype(float),.5)
    if cs:
      c=max(cs,key=len)[:,::-1];q=rectil((c-4)*S_+np.array([a[0],b[0]])+S_/2)
      if q is not None and Polygon(q).is_valid and .8<Polygon(q).area/(M.sum()*S_**2)<1.25:out=q
  xz=np.c_[out[:,0]*np.cos(t)-out[:,1]*np.sin(t),out[:,0]*np.sin(t)+out[:,1]*np.cos(t)];return xz,fill
def roof(P,X,Z,H,G,ok):
  """fit simple roofs inside the walls; heights above base"""
  c=np.array(P.minimum_rotated_rectangle.exterior.coords)[:4];e=c[1]-c[0];f=c[2]-c[1]
  if np.hypot(*e)<np.hypot(*f):e,f=f,e
  L,Wd=np.hypot(*e),np.hypot(*f);e=e/L;f=f/Wd;ce=c.mean(0);I=P.buffer(-.9)
  if I.is_empty or I.area<6:I=P.buffer(-.4)
  k=contains_xy(I,X,Z)&ok
  if k.sum()<12:return None
  gd=contains_xy(P,X,Z);base=float(np.nanmedian(G[gd]));y=(H+G)[k]-base;u=(X[k]-ce[0])*e[0]+(Z[k]-ce[1])*e[1];v=(X[k]-ce[0])*f[0]+(Z[k]-ce[1])*f[1]
  lo,hi=np.percentile(y,[5,95]);rms=lambda r:float(np.sqrt(np.mean(np.clip(r,-.6,.6)**2)))
  def ls(A):
    w=np.ones(len(y))
    for _ in range(6):p=np.linalg.lstsq(A*w[:,None],y*w,rcond=None)[0];r=y-A@p;w=1/np.sqrt(1+(r/.15)**2)
    return p,rms(y-A@p)
  one=np.ones_like(u);res={}
  p,r=ls(one[:,None]);res['flat']=(r,p[0],p[0],None)
  p,r=ls(np.c_[one,u,v]);sl=np.hypot(p[1],p[2]);zs=[p[0]+p[1]*a*L/2+p[2]*b*Wd/2 for a in(-1,1) for b in(-1,1)];res['shed']=(r if sl>.06 else 9,min(zs),max(zs),None)
  for q,o,half,ln,ax,perp in((v,u,Wd/2,L/2,e,f),(u,v,L/2,Wd/2,f,e)):
    for v0 in np.arange(-.3,.31,.1)*half:
      p,r=ls(np.c_[one,-abs(q-v0)]);
      if p[1]<.08:continue
      z=(p[0]-p[1]*max(half-v0,half+v0),p[0]);g=ce+perp*v0
      if r<res.get('gable',(9,))[0]:res['gable']=(r,z[0],z[1],[(g-ax*ln).tolist(),(g+ax*ln).tolist()])
      for hl in ln*np.array([0,.2,.4,.6,.8]):
        d=np.maximum(abs(q-v0),np.maximum(abs(o)-hl,0)*half/max(ln-hl,.5));p2,r2=ls(np.c_[one,-d])
        if p2[1]>.08 and r2<res.get('hip',(9,))[0]:res['hip']=(r2,p2[0]-p2[1]*half,p2[0],[(g-ax*hl).tolist(),(g+ax*hl).tolist()])
  if hi-lo<.7 or res['flat'][0]<.15:n='flat'
  else:
    n='gable' if 'gable' in res else 'shed'
    if 'hip' in res and res['hip'][0]<.72*res[n][0]:n='hip'
    if res['shed'][0]<1.1*res[n][0]:n='shed'
    if res[n][0]>.4:n='complex'
  if n=='complex':ea,ri,ln=float(np.percentile(y,8)),float(np.percentile(y,98)),None
  else:_,ea,ri,ln=res[n]
  if n in('gable','hip','shed'):ea=max(ea,min(1.,ri));
  return dict(base=round(base,2),eave=round(base+float(ea),2),ridge=round(base+float(ri),2),roof=n,ridge_line=[[round(a,1) for a in q] for q in ln] if ln else None,fit_rms=round(res[n][0],2) if n!='complex' else None,k=int(k.sum()))
GUESS=BUILD.get('guess_buildings')
def guess(P,g):
  if not np.isfinite(g).any() or P.area<18:return None
  c=np.array(P.minimum_rotated_rectangle.exterior.coords)[:4];e,f=c[1]-c[0],c[2]-c[1]
  if np.hypot(*e)<np.hypot(*f):e,f=f,e
  L,w=np.hypot(*e),np.hypot(*f);A=P.area;base=float(np.nanmedian(g));q=(int(abs(c[0][0]*7+c[0][1]*13))%100)/100;box=A>.82*L*w
  if A>420 or not box:return dict(base=round(base,2),eave=round(base+(4.2 if A>420 else 3.4)+q*1.6,2),ridge=round(base+(4.2 if A>420 else 3.4)+q*1.6,2),roof='flat',ridge_line=None,fit_rms=0.,k=0)
  ea=2.4+.3*q if A<60 else 2.9+(2.6 if q>.72 and A>110 else .5*q);n=e/L*L/2;m=c.mean(0)
  return dict(base=round(base,2),eave=round(base+ea,2),ridge=round(base+ea+w*(.24+.1*q),2),roof='gable',ridge_line=[[round(float(a),1) for a in m-n],[round(float(a),1) for a in m+n]],fit_rms=0.,k=0)
def tile_buildings(ix,iz,M=45):
  x0,z0=ix*512-M,iz*512-M;n=int((512+2*M)/S_);X,Z=np.meshgrid(x0+np.arange(n)*S_,z0+np.arange(n)*S_);F=Fine(x0,x0+n*S_,z0,z0+n*S_)
  if np.isnan(F.h).all():return [],[],F
  H=F.at(X,Z,'h');G=F.at(X,Z);h=np.nan_to_num(H);r,sl=planar(h);sm=(h>2.)&(r<.17)&(sl<1.6);core=nd.binary_opening(sm,np.ones((5,5)))
  inn=lambda c:c[0]//512==ix and c[1]//512==iz
  out=[];un=[];used=np.zeros(X.shape,bool)
  solid=nd.binary_dilation(core,np.ones((3,3)),iterations=2)&(h>1.6)
  from shapely.geometry import box as Bx
  if ST is not None:
    for i in ST.query(Bx(x0,z0,x0+n*S_,z0+n*S_)):
      id_,P,t=BP[i];b=P.bounds;i0,i1=int((b[0]-x0)/S_)-12,int((b[2]-x0)/S_)+13;j0,j1=int((b[1]-z0)/S_)-12,int((b[3]-z0)/S_)+13
      if i0<0 or j0<0 or i1>n or j1>n:continue
      s=(slice(j0,j1),slice(i0,i1));m=contains_xy(P,X[s],Z[s]);R_=contains_xy(P.buffer(1.5),X[s],Z[s])&~m;okm=core[s]|(solid[s]&(r[s]<.35))
      if not m.any():continue
      def fit(so):
        best=(-9,0,0)
        for dj in range(-8,9):
          for di in range(-8,9):
            q=np.roll(np.roll(so,-dj,0),-di,1);v=q[m].mean()-.6*q[R_].mean()-.004*np.hypot(di,dj)
            if v>best[0]:best=(v,di,dj)
        v,di,dj=best;q=np.roll(np.roll(so,-dj,0),-di,1);return di,dj,q[m].mean(),q[R_].mean()
      di,dj,cov,rg_=fit(solid[s].astype(float))
      if cov<=.5:
        lo_=((h[s]>1.8)&(h[s]<14)).astype(float);a_=fit(lo_)
        if a_[2]>.75 and a_[3]<.5:di,dj,cov,rg_=a_;okm=(lo_>0)&(r[s]<.7)
      P2=affinity.translate(P,di*S_,dj*S_) if cov>.5 else P
      used[s]|=contains_xy(P2.buffer(1.5),X[s],Z[s])
      c=(P2.centroid.x,P2.centroid.y)
      if not inn(c):continue
      if GUESS:P2=P;f=guess(P,G[s][m])   # tree heights only, no roofs in them: walls and roof by size
      else:f=roof(P2,X[s],Z[s],h[s],G[s],okm) if cov>.5 else None
      if f:out.append((id_,P2,f,'scan',t,(di*S_,dj*S_),None))
      else:un.append(dict(id=id_,outline=[[round(a,1),round(b_,1)] for a,b_ in P.exterior.coords[:-1]],use=None if t.get('building')=='yes' else t.get('building')))
  if GUESS:return out,un,F
  lb,k=nd.label(core&~used)
  DBG=os.environ.get('DBG')
  for l,s in enumerate(nd.find_objects(lb),1):
    s=tuple(slice(max(a.start-4,0),a.stop+4) for a in s);m=nd.binary_dilation(lb[s]==l,np.ones((3,3)),iterations=2)&(h[s]>1.6)&~used[s];A=m.sum()*S_**2
    if A<20:continue
    c=(X[s][m].mean(),Z[s][m].mean())
    if not inn(c):continue
    sy,sx=s;y0,y1,x_0,x1=max(sy.start-8,0),min(sy.stop+8,n),max(sx.start-8,0),min(sx.stop+8,n);mm=np.zeros((y1-y0,x1-x_0),bool);mm[sy.start-y0:sy.stop-y0,sx.start-x_0:sx.stop-x_0]=m
    rg=nd.binary_dilation(mm,iterations=6)&~nd.binary_dilation(mm,iterations=3)
    if (h[y0:y1,x_0:x1][rg]<1.5).mean()<.55:continue
    o,fill=outline(X[s][m],Z[s][m]);P=Polygon(o)
    if not P.is_valid or P.area<16:continue
    mr=np.array(P.minimum_rotated_rectangle.exterior.coords);w_=sorted([np.hypot(*(mr[1]-mr[0])),np.hypot(*(mr[2]-mr[1]))])
    if w_[0]<2.8 or w_[1]/w_[0]>(25 if fill>.8 else 9) or any(b.intersects(P) for b in BR):continue
    ring=contains_xy(P.buffer(3),X[s],Z[s])&~contains_xy(P.buffer(1),X[s],Z[s]);clear=float((h[s][ring]<1.5).mean())
    f=roof(P,X[s],Z[s],h[s],G[s],core[s]|(solid[s]&(r[s]<.35)))
    if not f:continue
    hh=f['ridge']-f['base'];rise=f['ridge']-f['eave'];rm=f['fit_rms'] if f['fit_rms'] is not None else 9;big=A>=70
    if DBG:print('cand',np.round(c),round(A),round(hh,1),round(rise,1),round(clear,2),round(fill,2),f['roof'],rm)
    if not(2.1<=hh<=20) or fill<.72 or clear<.6 or w_[0]<3.4:continue
    good=(rm<.24 and clear>.85) or (rm<.17 and clear>.65) or (A>250 and clear>.85 and fill>.85)
    if not big:good=good and rm<.2 and fill>.85 and clear>.8 and rise<.55*w_[0]
    if f['roof']=='shed' and rise>.3*w_[0]:good=False
    if rise>.65*w_[0] or not good:continue
    out.append((f's{int(c[0])}_{int(c[1])}',P,f,'scan',{},None,dict(fill=round(fill,2),clear=round(clear,2))))
  return out,un,F
if __name__=='__main__':
  import sys,pickle
  from PIL import Image,ImageDraw
  C=pickle.load(open(WORK+'course.pkl','rb'))['C'];print(len(BP),'mapped buildings');ims=[]
  for a in sys.argv[1:]:
    ix,iz=map(int,a.split(','));o,u,F=tile_buildings(ix,iz);k=2;X,Z=np.meshgrid(ix*512+np.arange(1024)/2,iz*512+np.arange(1024)/2);I=Image.fromarray(np.clip(np.nan_to_num(F.at(X,Z,'h'))*22,0,255).astype('uint8')).convert('RGB');d=ImageDraw.Draw(I);p=lambda q:[((x-ix*512)*2,(z-iz*512)*2) for x,z in q]
    for id_,P,f,_,t,sh,ex in o:
      d.polygon(p(P.exterior.coords),outline=(0,255,0) if id_[0]!='s' else (255,60,255));
      if f['ridge_line']:d.line(p(f['ridge_line']),fill=(255,220,0))
      print(id_,f,sh,ex)
    for q in u:d.polygon(p(q['outline']),outline=(255,0,0))
    d.line(p(C),fill=(0,160,255));print(a,len(o),'unmeasured',len(u));ims.append(I)
  O=Image.new('RGB',(1024*len(ims),1024))
  for i,I in enumerate(ims):O.paste(I,(1024*i,0))
  O.save('bld.png')
