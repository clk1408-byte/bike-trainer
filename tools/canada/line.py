""".gpx -> route over the real road network -> centre of the lane in the 1 m scan -> work/course.pkl
Follows one-way streets and roundabouts the right way, except where ride.json lists against_traffic.
Turns round only where the road allows it or where ride.json lists a turnaround."""
from osm import *
import heapq,pickle,collections,warnings;warnings.filterwarnings("ignore",category=RuntimeWarning)
from scipy.spatial import cKDTree
from shapely.geometry import LineString,Point
sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import ride_settings as RS
class _G:      # ride_settings wants .xz(lat,lon)
  def xz(s,lat,lon):return np.atleast_2d(np.c_[ll2xz(lon,lat)])
GEO=_G()
def cum(P):return np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]
def dens(P,s):
  d=cum(P);k=np.r_[True,np.diff(d)>1e-6];t=np.arange(0,d[-1],s);return np.c_[np.interp(t,d[k],P[k,0]),np.interp(t,d[k],P[k,1])]
def smooth(P,s):return np.c_[nd.gaussian_filter1d(P[:,0],s,mode='nearest'),nd.gaussian_filter1d(P[:,1],s,mode='nearest')]
def head(P,w=1):
  i=np.arange(len(P));g=P[np.minimum(i+w,len(P)-1)]-P[np.maximum(i-w,0)];return g/(np.hypot(*g.T)[:,None]+1e-9)
x,z=gpx();G0=np.c_[x,z];G0=G0[np.r_[True,np.hypot(*np.diff(G0,axis=0).T)>.05]];GP=dens(G0,25.);GH=head(GP)
# ---- road network
COST={'motorway':1,'motorway_link':1,'trunk':1,'trunk_link':1,'primary':1,'primary_link':1,'secondary':1,'secondary_link':1,'tertiary':1,'tertiary_link':1,'unclassified':1,'residential':1,'living_street':1,'road':1,'service':1.4,'track':1.6}
for k in SET['line'].get('also_ride') or []:COST[k]=1.2       # for example "cycleway"
def oneway(t):return -1 if t.get('oneway')=='-1' else 1 if t.get('oneway') in('yes','1','true') or t.get('junction') in('roundabout','circular') else 0
against=[]
for a in SET.get('against_traffic') or []:
  p,q=RS.where(GEO,G0,a['from']),RS.where(GEO,G0,a['to']);against.append(LineString(G0[(cum(G0)>=p-5)&(cum(G0)<=q+5)]).buffer(18))
XZ={};ED={};ADJ=collections.defaultdict(list)      # edge id -> (way, node a, node b, length, both ways)
used=set()
for i,(q,t) in W.items():
  ends=SET['line'].get('ends_on_path') and t.get('highway') in('path','footway','cycleway','pedestrian') and t['highway'] not in COST
  if t.get('highway') not in COST and not ends:continue
  q=[j for j in q if j in nodes]
  if len(q)<2:continue
  P=wxz(i);L=LineString(P)
  if ends and min(L.distance(Point(G0[0])),L.distance(Point(G0[-1])))>60:continue   # a path only where the ride starts or stops on one
  if t['highway']=='service' and t.get('service') in('driveway','parking_aisle') and min(L.distance(Point(G0[0])),L.distance(Point(G0[-1])))>150:continue   # parking lots only at the start and finish
  o=oneway(t);opp=o and any(b.intersection(L).length>.5*min(L.length,60) and L.intersection(b).length>8 for b in against)
  used.add(i)
  for a,b,pa,pb in zip(q,q[1:],P,P[1:]):
    l=float(np.hypot(*(pb-pa)))
    if l<1e-6:continue
    XZ[a],XZ[b]=pa,pb;c=COST.get(t['highway'],3.)
    for u,v,ok in((a,b,o>=0 or opp),(b,a,o<=0 or opp)):
      if ok:e=len(ED);ED[e]=(i,u,v,l,c);ADJ[u].append(e)
REV={}
for e,(i,u,v,l,c) in ED.items():REV[(i,u,v)]=e
# turnarounds: roads near one another are joined there, both ways
TA=[];_t=[(GEO.xz(a['at']['lat'],a['at']['lon'])[0],a.get('join_m',45),True) for a in SET.get('turnarounds') or []]
# U-turns in the .gpx itself that ride.json does not list: turning is allowed there, on the same road only
_g=dens(G0,5.);_h=head(_g,2);_c=(_h[:-12]*_h[12:]).sum(1)
for q in nd.find_objects(nd.label(_c<-.9)[0]):
  k=(q[0].start+q[0].stop)//2+6;p=_g[k]
  if np.hypot(*(_g[max(k-20,0)]-_g[min(k+20,len(_g)-1)]))<35 and all(np.hypot(*(p-y[0]))>120 for y in _t):_t.append((p,30,False));print('U-turn in the .gpx at',*np.round(xz2ll(*p)[::-1],6),'km',round(k*.005,2),'- list it in ride.json if it is real')
for p,r,join in _t:
  TA.append(p);N=[n for n in XZ if np.hypot(*(XZ[n]-p))<max(r,60)]
  # a road without nodes nearby gets one at the closest point
  for e in [e for e in ED if ED[e][0] in used]:
    i,u,v,l,c=ED[e];A,B=XZ[u],XZ[v];t=np.clip(((p-A)@(B-A))/(l*l),0,1);m=A+t*(B-A)
    if np.hypot(*(m-p))<r and 3<t*l<l-3:
      n=f'x{i}_{min(u,v)}_{max(u,v)}_{len(TA)}'
      if n not in XZ:XZ[n]=m
      e1,e2=len(ED),len(ED)+1;ED[e1]=(i,u,n,l*t,c);ED[e2]=(i,n,v,l*(1-t),c);ADJ[u].append(e1);ADJ[n].append(e2);REV[(i,u,n)]=e1;REV[(i,n,v)]=e2;N.append(n)
  N=[n for n in dict.fromkeys(N) if np.hypot(*(XZ[n]-p))<r]
  for u in N if join else []:
    for v in N:
      l=float(np.hypot(*(XZ[u]-XZ[v])))
      if u!=v and l<r:e=len(ED);ED[e]=('turn',u,v,l,1.5);ADJ[u].append(e)
EA=np.array([XZ[e[1]] for e in ED.values()]);EB=np.array([XZ[e[2]] for e in ED.values()]);EL=np.array([e[3] for e in ED.values()]);EW=[e[0] for e in ED.values()];real=np.array([w!='turn' for w in EW])
EU=(EB-EA)/EL[:,None]
def bend_cost(a,b):   # sharp corners cost a little, so that short cuts through side stubs lose from the plain road
  if EW[a]=='turn' or EW[b]=='turn':return 0.
  return max(np.degrees(np.arccos(np.clip(EU[a]@EU[b],-1,1)))-25.,0.)*.3
mid=cKDTree((EA+EB)/2);mid_all=cKDTree(((EA+EB)/2)[real]);RMAX=float(EL[real].max())/2
def cands(p,h,r=40.,k=10):
  q=np.array([e for e in mid.query_ball_point(p,r+min(RMAX,2000)) if real[e]],int)
  if not len(q):return []
  v=EB[q]-EA[q];t=np.clip(((p-EA[q])*v).sum(1)/EL[q]**2,0,1);m=EA[q]+t[:,None]*v;d=np.hypot(*(m-p).T);al=(v*h).sum(1)/EL[q];c=d**2/(2*9.**2)+np.where(al<.2,3.,0)*1.
  o=[];s=collections.Counter()   # at most 3 pieces of one road, so that every road nearby stays in the race
  for j in np.argsort(c):
    if d[j]>r or s[EW[q[j]]]>=3:continue
    if len(o)>=k:break
    s[EW[q[j]]]+=1;o.append((int(q[j]),float(t[j]),float(c[j])))
  return o
def dijkstra(e0,t0,goals,limit):
  """cheapest way from a spot on e0 to spots on goal edges; {goal: (metres, cost, edges)}"""
  R={};i,u,v,l,c=ED[e0];rest=(1-t0)*l
  for g,(e,t) in enumerate(goals):
    if e==e0 and t>=t0-1e-9:R[g]=((t-t0)*l,(t-t0)*l*c,[])
  want=collections.defaultdict(list)
  for g,(e,t) in enumerate(goals):want[ED[e][1]].append(g)
  best={v:(rest*c,rest)};pv={};h=[(rest*c,rest,v)];tn=30.*(min((np.hypot(*(XZ[v]-p)) for p in TA),default=1e9)>120)
  back=REV.get((i,v,u))      # turning round at the end of the road, or anywhere at a price
  while h:
    k,m,n=heapq.heappop(h)
    if k>best[n][0]+1e-9:continue
    for g in want.get(n,[]):
      e,t=goals[g];kk=k+t*ED[e][3]*ED[e][4];mm=m+t*ED[e][3]
      if g not in R or kk<R[g][1]:
        p=[];y=n
        while y in pv:ee=pv[y];p.append(ee);y=ED[ee][1]
        R[g]=(mm,kk,p[::-1]+[e])
    if m>limit:continue
    for e in ADJ[n]:
      w,a,b,l2,c2=ED[e];pr=pv.get(n,e0);un=2. if n[0]=='x' and ED[pr][1]==b else 60. if ED[pr][0]==w and ED[pr][1]==b and w!='turn' else bend_cost(pr,e)
      if un>=60. and len({ED[q][2] for q in ADJ[n]})==1:un=5.
      q=(k+l2*c2+un,m+l2)
      if b not in best or q[0]<best[b][0]-1e-9:best[b]=q;pv[b]=e;heapq.heappush(h,(*q,b))
  return R
cs=[cands(p,h) for p,h in zip(GP,GH)];keep=[j for j,c in enumerate(cs) if c];lost=len(cs)-len(keep)
if lost:print('ride points with no road within 40 m:',lost,'first at km',round(cum(GP)[[j for j,c in enumerate(cs) if not c][0]]/1000,2))
co=[[c[2] for c in cs[keep[0]]]];bk=[]
for a,b in zip(keep,keep[1:]):
  gd=float(np.hypot(*np.diff(GP[a:b+1],axis=0).T).sum());B=cs[b];new=[1e9]*len(B);who=[None]*len(B)
  for ia,(e,t,_) in enumerate(cs[a]):
    if co[-1][ia]>=1e8 or co[-1][ia]>min(co[-1])+60:continue
    R=dijkstra(e,t,[(q[0],q[1]) for q in B],gd*2.5+150)
    for g,(m,k,p) in R.items():
      v=co[-1][ia]+abs(k-gd)/6.+sum(bend_cost(q,y) for q,y in zip([e]+p,p) if q!=y)/5.+B[g][2]
      if v<new[g]:new[g]=v;who[g]=(ia,p)
  if min(new)>=1e8:raise SystemExit(f'No way over the road network near km {cum(GP)[a]/1000:.2f}. A road may be missing in the map, or ride.json needs an against_traffic or turnaround entry there: lat, lon {xz2ll(*GP[a])[::-1]}')
  co.append(new);bk.append(who)
j=int(np.argmin(co[-1]));P_=[];sel=[j]
for w in bk[::-1]:sel.append(w[sel[-1]][0])
sel=sel[::-1];path=[cs[keep[0]][sel[0]][0]]
for s,w in enumerate(bk):path+=w[sel[s+1]][1]
t0=cs[keep[0]][sel[0]][1];t1=cs[keep[-1]][sel[-1]][1]
pt=[EA[path[0]]+t0*(EB[path[0]]-EA[path[0]])];pw=[EW[path[0]]]
for e in path[:-1]:pt.append(EB[e]);pw.append(EW[e])
pt.append(EA[path[-1]]+t1*(EB[path[-1]]-EA[path[-1]]));pw.append(EW[path[-1]]);pt=np.array(pt)
# ---- length: one turnaround may be moved along its road until the total is right
def fit(pt,pw):
  F=[a for a in SET.get('turnarounds') or [] if a.get('fit_length')];want=SET['length_km']*1000
  if not F:return pt,pw
  p=GEO.xz(F[0]['at']['lat'],F[0]['at']['lon'])[0];D=cum(pt);h=head(pt,1);v=np.array([(pt[j]-pt[j-1])@(pt[j+1]-pt[j])/(np.hypot(*(pt[j]-pt[j-1]))*np.hypot(*(pt[j+1]-pt[j]))+1e-9) for j in range(1,len(pt)-1)]);c=[j+1 for j in np.where(v<-.6)[0] if np.hypot(*(pt[j+1]-p))<900]
  if not c:print('fit_length: no turn found near',F[0].get('name'));return pt,pw
  T=min(c,key=lambda j:np.hypot(*(pt[j]-p)));x_=(want-D[-1]+EXTRA)/2
  if x_<0:
    a,b=D[T]+x_,D[T]-x_;f=lambda s:np.array([np.interp(s,D,pt[:,0]),np.interp(s,D,pt[:,1])]);A=np.searchsorted(D,a);B=np.searchsorted(D,b);return np.vstack([pt[:A],f(a),f(b),pt[B:]]),pw[:A]+[pw[A],pw[B]]+pw[B:]
  # carry on along the same road
  w=pw[T];n=None;cur=pt[T];d=pt[T]-pt[T-1];d=d/np.hypot(*d);add=[];left=x_
  while left>.01:
    best=None
    for e in range(len(ED)):
      if not real[e] or (add and False):continue
      if np.hypot(*(EA[e]-cur))<.5 if n is not None else np.hypot(*(EA[e]-cur))<.5 or (W.get(EW[e]) and _on(e,cur)):
        u=EB[e]-cur;l=np.hypot(*u)
        if l>.5 and u@d/l>.5 and (best is None or u@d/l>best[0]):best=(u@d/l,e,u/l,l)
    if not best:print('fit_length: the road ends');break
    s=min(best[3],left);cur=cur+best[2]*s;add.append(cur);left-=s;d=best[2];n=1
  add=np.array(add).reshape(-1,2);return np.vstack([pt[:T+1],add,add[::-1][1:],pt[T:]]),pw[:T+1]+[w]*(2*len(add)-1)+pw[T:]
def _on(e,p):
  v=EB[e]-EA[e];t=((p-EA[e])@v)/EL[e]**2;return 0<=t<=1 and np.hypot(*(EA[e]+t*v-p))<.5
EXTRA=0.
def place(pt,pw):
  """route corners -> 5 m points on the lane; also widths, source flags"""
  # way of each point
  D=cum(pt);k=np.r_[True,np.diff(D)>1e-6];t=np.arange(0,D[-1],2.);M=np.c_[np.interp(t,D[k],pt[k,0]),np.interp(t,D[k],pt[k,1])];wy=np.array(pw,object)[np.clip(np.searchsorted(D,t,side='left'),0,len(pw)-1)]
  M=smooth(M,2.5);DM=cum(M);M5=dens(M,5.);wy=wy[np.clip(np.searchsorted(DM,np.arange(len(M5))*5.),0,len(wy)-1)];M=M5;n=len(M)
  g=smooth(head(M),1.5);g/=np.hypot(*g.T)[:,None]+1e-9;R=np.c_[-g[:,1],g[:,0]]
  tg=[W[w][1] if w!='turn' else {'highway':'turn'} for w in wy];hw=np.array([q['highway'] for q in tg]);ow=np.array([oneway(q)!=0 for q in tg])
  off=np.arange(-14,14.01,.25);A=M[:,None]+off[None,:,None]*R[:,None];Z=np.full(A.shape[:2],np.nan)
  for s in range(0,n,40):
    a=A[s:s+40];f=Fine(a[...,0].min()-2,a[...,0].max()+2,a[...,1].min()-2,a[...,1].max()+2);Z[s:s+40]=f.at(a[...,0],a[...,1])
  Z=Z-np.nanmedian(Z[:,48:65],1,keepdims=True)
  # asphalt is far smoother than grass or gravel: small height differences along the road, averaged over 40 m
  X1=dens(M,1.);X1=smooth(X1,3.);g1=smooth(head(X1),2.);g1/=np.hypot(*g1.T)[:,None]+1e-9;R1=np.c_[-g1[:,1],g1[:,0]];T=np.full((len(X1),len(off)),np.nan,np.float32)
  for s in range(0,len(X1),200):
    i=np.arange(max(s-12,0),min(s+212,len(X1)));a=X1[i][:,None]+off[None,:,None]*R1[i][:,None];f=Fine(a[...,0].min()-2,a[...,0].max()+2,a[...,1].min()-2,a[...,1].max()+2);q=f.at(a[...,0],a[...,1]);q=np.abs(q-nd.gaussian_filter1d(q,2.5,axis=0));k_=(i>=s)&(i<s+200);T[i[k_]]=q[k_]
  T=nd.uniform_filter1d(np.minimum(np.nan_to_num(T,nan=.04),.04),41,axis=0);T=nd.uniform_filter1d(T,3,axis=1)[np.clip(np.arange(n)*5,0,len(X1)-1)]*1000
  mid_=np.abs(off)<=9;lev=nd.uniform_filter1d(T,13,axis=1)[:,mid_].min(1);lev=nd.median_filter(lev,41)
  sl=np.abs(np.gradient(nd.uniform_filter1d(np.nan_to_num(Z,nan=9.),9,axis=0),.25,axis=1));good=(T<np.maximum(1.9*lev,lev+2.5)[:,None])&(sl<.13)
  # the level strip nearest to the map line, wide enough to be a road
  mask=np.isin(hw,['turn'])|np.array([q.get('junction') in('roundabout','circular') for q in tg]);br=np.array([q.get('bridge','no')!='no' for q in tg]);mask|=nd.binary_dilation(br,iterations=3)
  bend=np.degrees(np.abs(np.arctan2(g[:-6,0]*g[6:,1]-g[:-6,1]*g[6:,0],(g[:-6]*g[6:]).sum(1))));bend=np.r_[[0]*3,bend,[0]*3];mask|=nd.binary_dilation(bend>50,iterations=5)
  # half the room to the next road running alongside: the line may not cross over to that one
  sel_=np.where(real)[0];dd,ii=mid_all.query(M,k=60);room=np.full(n,99.)
  for j in range(n):
    e=sel_[ii[j]];e=e[np.array([EW[q]!=wy[j] for q in e])]
    if not len(e):continue
    e=e[np.abs(EU[e]@g[j])>.85];v=EA[e]-M[j];t=np.clip(-(v*EU[e]).sum(1),0,EL[e]);d=v+t[:,None]*EU[e];al=np.abs(d@g[j])<3;la=np.abs(d@R[j])[al];la=la[la>3.5]
    if len(la):room[j]=la.min()/2
  room=nd.minimum_filter1d(room,9)
  ctr=np.full(n,np.nan);wid=ctr.copy()
  for j in np.where(~mask)[0]:
    lb,k_=nd.label(nd.binary_closing(good[j],iterations=2));bs=None
    for s in range(1,k_+1):
      i=np.where(lb==s)[0];a,b=off[i[0]],off[i[-1]]
      if b-a<4.5:continue
      d=max(a,-b,0)
      if bs is None or d<bs[0]:bs=(d,a,b)
    if bs and bs[0]<9 and abs(bs[1]+bs[2])/2<room[j]:ctr[j]=(bs[1]+bs[2])/2;wid[j]=bs[2]-bs[1]
  kind=np.where(np.isin(hw,['trunk','motorway'])&ow,2,np.where(ow|np.array([h.endswith('_link') for h in hw]),1,0));out=np.zeros(n);src=np.zeros(n,int)
  for kk in(0,1,2):
    m=(kind==kk)&~mask
    if m.sum()<5:continue
    W0=np.nanmedian(wid[m]);ok=m&np.isfinite(ctr)&(np.abs(wid-W0)<max(1.6,.22*W0))
    if ok.sum()<5:continue
    # width changes along the ride: compare with the road within 400 m
    lw=np.array([np.nanmedian(wid[max(0,j-80):j+81][m[max(0,j-80):j+81]]) if j%20==0 and m[max(0,j-80):j+81].any() else np.nan for j in range(n)]);i=np.isfinite(lw)&(lw<14.5);lw=np.interp(np.arange(n),np.where(i)[0],lw[i]) if i.any() else np.full(n,W0);ok=m&np.isfinite(ctr)&(np.abs(wid-lw)<np.maximum(1.5,.2*lw))&(wid<15)
    if ok.sum()<5:continue
    win,sg=(24,14.) if kk==2 else (7,3.)
    # a steady side step of the median means the map line is off, not that the road bends
    v=np.full(n,np.nan)
    for j in np.where(m)[0]:
      a=ctr[max(0,j-win):j+win+1];b=ok[max(0,j-win):j+win+1]
      if b.sum()>=max(4,win//3):v[j]=np.median(a[b])
    i=np.isfinite(v)
    if i.sum()<3:continue
    q=np.interp(np.arange(n),np.where(i)[0],v[i]);q=nd.gaussian_filter1d(q,sg);out=np.where(m,q,out);src[ok]=1
    print('road class',['two-way','one-way or ramp','divided highway'][kk],'points',int(m.sum()),'measured',round(ok[m].mean(),2),'width',round(float(W0),1),'moved m, 50/95/100%',np.percentile(np.abs(q[m]),[50,95,100]).round(1))
  out=np.clip(out,-room,room);free=(~mask).astype(float);out=np.where(mask,0,out);out=nd.gaussian_filter1d(out,3)/np.maximum(nd.gaussian_filter1d(free,3),.35)*np.clip(nd.gaussian_filter1d(free,2)*2-1,0,1)
  # crown: a road with a clear ridge in the middle is centred on it
  if BUILD.get('crown',True):
    q=Z-0;c_=np.full(n,np.nan);two=(kind==0)&~mask;pc=np.arange(-3.,3.01,.25)
    q=nd.uniform_filter1d(np.nan_to_num(q),9,axis=0)
    for j in np.where(two)[0]:
      bs=None
      for c in pc:
        s=c+out[j];k_=np.abs(off-s)<=3.01
        if k_.sum()<20:continue
        d=off[k_]-s;AA=np.c_[np.ones(k_.sum()),-np.maximum(d,0),-np.maximum(-d,0)];p,*_=np.linalg.lstsq(AA,q[j][k_],rcond=None);r=np.sqrt(np.mean((AA@p-q[j][k_])**2))
        if .012<p[1]<.07 and .012<p[2]<.07 and (bs is None or r<bs[0]):bs=(r,c)
      if bs and bs[0]<.012 and abs(bs[1])<2.9:c_[j]=bs[1]
    sh=np.isfinite(c_)
    if two.any() and sh[two].mean()>.4:
      v=np.array([np.nanmedian(c_[max(0,j-8):j+9]) if sh[max(0,j-8):j+9].sum()>=6 else np.nan for j in range(n)]);i=np.isfinite(v);v=nd.gaussian_filter1d(np.interp(np.arange(n),np.where(i)[0],v[i]),5);v=np.clip(np.where(two,v,0),-.8,.8);out+=nd.gaussian_filter1d(v,2)*np.clip(nd.gaussian_filter1d(two.astype(float),3)*2-1,0,1);print('crown seen',round(sh[two].mean(),2),'moved m 50/95%',np.percentile(np.abs(v[two]),[50,95]).round(2))
  P=M+out[:,None]*R;P=dens(smooth(P,1.),5.);jj=cKDTree(M);i=np.empty(len(P),int);last=0
  for a in range(len(P)):b0=max(last-2,0);k_=np.arange(b0,min(b0+12,n));last=int(k_[np.hypot(*(M[k_]-P[a]).T).argmin()]);i[a]=last
  return P,np.where(src[i]==1,np.where(np.isfinite(wid[i]),wid[i],np.nan),np.nan),src[i],wy[i]
# the finished line is a little shorter or longer than the route: measure, then fit once more
base,bw=pt,pw
for turn in range(3):
  pt,pw=fit(base,bw);C,w5,m5,way=place(pt,list(pw));L=cum(C)[-1];miss=SET['length_km']*1000-L
  if not any(a.get('fit_length') for a in SET.get('turnarounds') or []) or abs(miss)<8:break
  EXTRA+=miss
print('route km',round(cum(pt)[-1]/1000,3),'course km',round(L/1000,3),'wanted',SET['length_km'])
# ---- heights, bridges, overpasses
def hgt(P,lay='g'):
  o=np.full(len(P),np.nan)
  for s in range(0,len(P),60):
    a=P[s:s+60];f=Fine(a[:,0].min()-2,a[:,0].max()+2,a[:,1].min()-2,a[:,1].max()+2);o[s:s+60]=f.at(a[:,0],a[:,1],lay)
  return o
f_h=hgt(C);h0=f_h.copy();Hd=head(C);Rt=np.c_[-Hd[:,1],Hd[:,0]];on=np.array([w!='turn' and W[w][1].get('bridge','no')!='no' for w in way])
sf=np.nanmedian(np.stack([hgt(C+o*Rt)+np.nan_to_num(hgt(C+o*Rt,'h')) for o in(-2,-1,0,1,2)],1),1);z_=nd.binary_dilation(on,iterations=3);use=z_&(sf-f_h>.4)&(sf-f_h<30);f_h=np.where(use,sf,f_h);bridges=[]
from scipy.optimize import least_squares
lb,k=nd.label(on)
for a in range(1,k+1):
  j=np.where(lb==a)[0]
  if use[max(j[0]-3,0):j[-1]+4].any():
    w=np.arange(max(j[0]-14,0),min(j[-1]+15,len(C)));v=(w-j.mean())/(len(w)/2);y=f_h[w];r=least_squares(lambda p:np.polyval(p,v)-y,np.polyfit(v,y,4 if len(j)>10 else 3),loss='soft_l1',f_scale=.05);tp=np.clip(np.minimum(w-(j[0]-7),(j[-1]+7)-w)/3.,0,1);f_h[w]=y*(1-tp)+np.polyval(r.x,v)*tp
for a in range(1,k+1):
  j=np.where(lb==a)[0];w=np.arange(max(j[0]-3,0),min(j[-1]+4,len(C)));bridges.append(dict(from_point=int(j[0]),to_point=int(j[-1]),name=W[way[j[0]]][1].get('name'),deck_height=round(float(np.median(f_h[j])),2),height_over_ground=round(float(np.max(f_h[j]-h0[j])),1),from_='scan surface' if use[w].any() else 'ground: no gap in the scan'))
for p in TA:      # turning on the spot leaves points close together: even out the heights there
  j=np.where(np.hypot(*(C-p).T)<700)[0];q=[a for a in j if 2<a<len(C)-3 and Hd[a-2]@Hd[a+2]<-.6 and not on[a]]
  for a in q[len(q)//2:len(q)//2+1]:
    w_=np.arange(max(a-8,0),min(a+9,len(C)));y=nd.gaussian_filter1d(f_h[w_],1.5);k_=np.clip(1.5-np.abs(w_-a)/5.,0,1);f_h[w_]+=np.clip(y-f_h[w_],-.12,.12)*k_
over=[];ride=set(way);S=[LineString(C[a:a+41]) for a in range(0,len(C)-1,40)]
for i,(q,t) in W.items():
  if t.get('bridge','no')=='no' or not('highway' in t or 'railway' in t) or i in ride:continue
  A=wxz(i)
  if len(A)<2:continue
  l=LineString(A)
  for a,s in enumerate(S):
    if not s.intersects(l):continue
    x=s.intersection(l)
    for p in (x.geoms if hasattr(x,'geoms') else [x]):
      if p.geom_type!='Point':continue
      p=np.array([p.x,p.y]);k_=np.arange(a*40,min(a*40+42,len(C)));j=int(k_[np.hypot(*(C[k_]-p).T).argmin()]);m=l.project(Point(p));q_=np.array([l.interpolate(max(0,min(l.length,m+b))).coords[0] for b in range(-8,9,2)]);h_=head(q_);n_=np.c_[-h_[:,1],h_[:,0]];top=float(np.nanmedian(np.concatenate([hgt(q_+o*n_)+hgt(q_+o*n_,'h') for o in(-1,0,1)])));cl=top-f_h[j];ok=2.5<cl<15
      if not any(v['at_point']==j and v['name']==t.get('name') for v in over):over.append(dict(at_point=j,name=t.get('name'),kind=t.get('highway') or 'railway',line=[[round(float(v),1) for v in y] for y in A],deck_height=round(top,2) if ok else None,clearance_to_top_of_deck=round(float(cl),1) if ok else None))
over.sort(key=lambda o:o['at_point'])
if not np.isfinite(f_h).all():
  b=np.where(~np.isfinite(f_h))[0];print('no scan under',len(b),'points, first at km',round(b[0]*.005,2),'- heights filled in between');g_=np.isfinite(f_h);f_h=np.interp(np.arange(len(f_h)),np.where(g_)[0],f_h[g_])
if BUILD.get('fill_gaps'):   # ground models with the bridges taken out: carry the road straight over a short gap this deep, on a deck
  up=nd.grey_closing(f_h,13);lb,k=nd.label(up-f_h>.25)
  for a in range(1,k+1):
    j=np.where(lb==a)[0];d_=float((up-f_h)[j].max())
    if d_<BUILD['fill_gaps']:continue
    i0,i1=max(j[0]-1,0),min(j[-1]+1,len(C)-1);f_h[i0:i1+1]=np.interp(np.arange(i0,i1+1),[i0,i1],[f_h[i0],f_h[i1]]);old=[b for b in bridges if b['from_point']<=j[-1]+1 and b['to_point']>=j[0]-1]
    if old:old[0].update(from_point=int(min(j[0],old[0]['from_point'])),to_point=int(max(j[-1],old[0]['to_point'])),deck_height=round(float(np.median(f_h[j])),2),height_over_ground=round(d_,1),from_='road carried over the gap')
    else:bridges.append(dict(from_point=int(j[0]),to_point=int(j[-1]),name=None,deck_height=round(float(np.median(f_h[j])),2),height_over_ground=round(d_,1),from_='road carried over the gap'))
  bridges.sort(key=lambda b:b['from_point'])
pickle.dump(dict(bridges=bridges,over=over,C=C,h=f_h,w=w5,m=m5,way=list(way),M=None),open(WORK+'course.pkl','wb'))
print('points',len(C),'bridges',len(bridges),'overpasses',len(over),'steepest 5 m',round(float(np.abs(np.diff(f_h)).max()/5*100),1),'%')
