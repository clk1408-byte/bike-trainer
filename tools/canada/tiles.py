from bld import *
import pickle,gzip,json,struct,shutil,collections
from scipy.spatial import cKDTree
from skimage.segmentation import watershed
from multiprocessing import Pool
O=OUT_+'scan/'+RIDE;cc=pickle.load(open(WORK+'course.pkl','rb'));C=cc['C']
KF=cKDTree(np.vstack([C[:-1]+(C[1:]-C[:-1])*f for f in(0,.2,.4,.6,.8)]))
KC=cKDTree(C);TAN=np.gradient(nd.gaussian_filter1d(C,2,axis=0),axis=0);TAN/=np.hypot(*TAN.T)[:,None]+1e-9
def dist(x,z):return KF.query(np.c_[np.ravel(x),np.ravel(z)])[0].reshape(np.shape(x))
def pack(h,step):
  bad=~np.isfinite(h);f=np.nan_to_num(h)
  if bad.any() and not bad.all():
    v=np.where(bad.ravel(),0,np.arange(h.size));v=np.maximum.accumulate(v);f=np.nan_to_num(h).ravel()[v].reshape(h.shape)
  q=np.round(f/step).astype(np.int64);assert abs(q).max()<32767;p=np.pad(q,((1,0),(1,0)));d=(q-p[1:,:-1]-p[:-1,1:]+p[:-1,:-1])&0xffff
  return (d&255).astype('u1').tobytes()+(d>>8).astype('u1').tobytes()+np.packbits(bad.ravel(),bitorder='little').tobytes()
HB=BUILD.get('tile_base') or BUILD.get('height_base') or 0   # high in the mountains: the tiles hold heights above this one, for they reach only 1638 m up or down
def save(rel,b):
  z=gzip.compress(b,9,mtime=0);open(f'{O}/{rel}','wb').write(z);return len(z)
def grid(ix,iz,s):return np.meshgrid(ix*512.+np.arange(0,513,s),iz*512.+np.arange(0,513,s))
MG,MS=Coarse('mid4m_ground.tif'),Coarse('mid4m_surface.tif')
def box_(f,x,z,s,k):
  o=(np.arange(k)-(k-1)/2)*s/k;return np.mean([f(x+a,z+b) for a in o for b in o],0)
with rasterio.open(D+'satellite_bare-trees.tif') as f:_v=f.read().astype(float);NV=(_v[3]-_v[0])/np.maximum(_v[3]+_v[0],1);NV[_v[3]<=0]=np.nan;NT=f.transform
S18=pyproj.Transformer.from_crs(f'EPSG:{EPSG}',f'EPSG:{32600+ZONE}',always_xy=True);L2U=pyproj.Transformer.from_crs('EPSG:3979',f'EPSG:{EPSG}',always_xy=True);K=1.01504/.99966
ROADS=cKDTree(np.vstack([np.c_[np.interp(u_:=np.arange(0,s_[-1],1.),s_,A[:,0]),np.interp(u_,s_,A[:,1])] for A,s_ in ((A,np.r_[0,np.cumsum(np.hypot(*np.diff(A,axis=0).T))]) for A in (wxz(i) for i,(q,t) in W.items() if t.get('highway') in('trunk','trunk_link','primary','primary_link','secondary','tertiary','residential','unclassified') and len(q)>1) if len(A)>1) if s_[-1]>1]))
def disk(r):
  n=int(np.ceil(r));y,x=np.mgrid[-n:n+1,-n:n+1];return x*x+y*y<=r*r+.01
def trees(ix,iz,F,blds):
  h=np.nan_to_num(F.h);sm=nd.gaussian_filter(h,.6);rad=np.clip(.9+.075*sm,1.,3.);top=np.zeros(h.shape,bool)
  for lo,r in((1,1.),(1.25,1.5),(1.75,2.),(2.25,2.3),(2.75,3.)):
    mx=nd.maximum_filter(sm,footprint=disk(r));k=(rad>=lo-(.01 if lo>1 else 1))&(rad<lo+.5);top|=k&(sm>=mx)&(sm>1.6)
  lab,n=nd.label(top,np.ones((3,3)))
  if not n:return None,[]
  R=np.arange(1,n+1);cen=np.array(nd.center_of_mass(sm,lab,R));seg=watershed(-sm,lab,mask=sm>1.5);pk=nd.maximum(h,seg,R)
  area=np.bincount(seg.ravel(),(h>.45*np.r_[0,pk][seg]).ravel().astype(float),n+1)[1:]/K**2;crown=np.sqrt(area/np.pi)
  e,m=L2U.transform(F.lx+cen[:,1],F.ly-cen[:,0]);tx,tz=e-E0,N0-m;ci=(cen[:,0].astype(int),cen[:,1].astype(int))
  cover=nd.uniform_filter((h>2).astype('f4'),101)[ci];c12=nd.uniform_filter((h>3).astype('f4'),13)[ci]
  dr=dist(tx,tz);ok=(tx//512==ix)&(tz//512==iz)&(pk>=2)&(pk<45)&(dr>=3)&((dr<=150)|((cover<.25)&(dr<=600)))
  ok&=ROADS.query(np.c_[tx,tz])[0]>=3
  P=np.c_[tx,tz]
  for _,b,*r in blds:ok&=~contains_xy(b.buffer(1.),tx,tz)
  for b in BR:
    if b.distance(Point(tx.mean(),tz.mean()))<600:ok&=~contains_xy(b,tx,tz)
  # poles: tall, tiny and standing alone
  # wires: occupied cells near the top form a thin line
  occ=(h>1.5);w_=np.zeros(len(tx),bool)
  for q in np.where(ok&(pk>=4))[0]:
    y,x=ci[0][q],ci[1][q]
    if y<6 or x<6 or y>=h.shape[0]-6 or x>=h.shape[1]-6:continue
    v=np.argwhere(occ[y-6:y+7,x-6:x+7])
    if 7<=len(v)<=48:
      e_=np.linalg.eigvalsh(np.cov(v.T));w_[q]=e_[0]<.55 and e_[1]>5
  wires=int(w_.sum());ok&=~w_
  ring=nd.uniform_filter((h>1.5).astype('f4'),7)[ci]*49;thin=(area<4.5)&(pk>=5.5)&(ring<=9);poles=[[round(float(a),1),round(float(b),1),round(float(c),1)] for a,b,c in zip(tx[ok&thin],tz[ok&thin],pk[ok&thin])]
  ok&=~thin;ok&=~((area<2)&(pk>=4)&(ring<=6))
  # a row of small, lone things beside and along the road: hydro poles, lamps and bits of wire
  sm_=np.where(ok&(crown<1.75)&(pk<=14)&(ring<=18)&(dr>=5)&(dr<=26))[0];row=np.zeros(len(tx),bool)
  if len(sm_)>4:
    j=KC.query(P[sm_])[1];t_=TAN[j]
    for q,v in zip(sm_,t_):
      dlt=P[sm_]-P[q];al=dlt@v;la=dlt@np.array([-v[1],v[0]]);row[q]=((abs(al)<65)&(abs(al)>2)&(abs(la)<.8+.012*abs(al))).sum()>=4
  poles+=[[round(float(a),1),round(float(b),1),round(float(c),1)] for a,b,c in zip(tx[row],tz[row],pk[row])];ok&=~row
  se,sn=S18.transform(tx+E0,N0-tz);a=nd.map_coordinates(NV,[(NT.f-sn)/10-.5,(se-NT.c)/10-.5],order=1,cval=np.nan)
  kind=np.where(c12<.45,0,np.where(a>.60,1,np.where(a<.47,2,0))).astype('u1')
  o=np.where(ok)[0]
  if not len(o):return None,poles
  qx=np.round((tx[o]-ix*512)*10).astype(int);o=o[np.lexsort((tz[o],qx))];cl=lambda v,lo,hi:np.clip(np.round(v),lo,hi)
  b=struct.pack('<I',len(o))+b''.join(q.tobytes() for q in(cl((tx[o]-ix*512)*10,0,5120).astype('<u2'),cl((tz[o]-iz*512)*10,0,5120).astype('<u2'),cl(pk[o]*4,0,255).astype('u1'),cl(crown[o]*10,5,255).astype('u1'),kind[o],(kind[o]>0).astype('u1')))
  return (b,np.bincount(kind[o],minlength=3)),poles
def one(t):
  ix,iz,dm=t;fl={};info=dict(poles=[],kinds=np.zeros(3,int),un=[],nb=0,far_b=[])
  for nme,s,reach in(('g1',1,40),('g2',2,150)):
    if dm>reach:continue
    x,z=grid(ix,iz,s);d=dist(x,z)
    if d.min()>reach:continue
    F=Fine(ix*512-3,ix*512+515,iz*512-3,iz*512+515);h=F.at(x,z);miss=np.isnan(h)&(d<=reach);info['miss_'+nme]=int(miss.sum());h[d>reach]=np.nan;fl[nme]=save(f'{nme}/{ix}_{iz}.bin',pack(h-HB,.05))
  if dm<=1500:
    x,z=grid(ix,iz,8);d=dist(x,z)
    if d.min()<=1500:
      g=MG.at(x,z);cn=np.clip(box_(lambda a,b:MS.at(a,b)-MG.at(a,b),x,z,8,2),0,63);info['miss_g8']=int((np.isnan(g)&(d<=1500)).sum());g[d>1500]=np.nan;cn=np.where(np.isfinite(g)&np.isfinite(cn),cn,0);cn[cn<1]=0
      fl['g8']=save(f'g8/{ix}_{iz}.bin',pack(g-HB,.05)+np.round(cn*4).astype('u1').tobytes())
  if dm<=600:
    out,un,F=tile_buildings(ix,iz);B=[]
    for id_,P,f,seen,tg,sh,ex in out:
      if dist([P.centroid.x],[P.centroid.y])[0]>600 :continue
      q=list(P.exterior.coords)[:-1];q=q if P.exterior.is_ccw else q[::-1]  # x east, z south: ccw in (x,z) = clockwise seen from above
      c=f.copy();[c.pop(k_,None) for k_ in('k','fit_rms')];B.append(dict(id=id_,outline=[[round(float(a),1),round(float(b),1)] for a,b in q],**c,planes=None,wall_color=None,roof_color=None,use=None if tg.get('building') in(None,'yes') else tg['building'],seen='scan'))
    info['un']=[u for u in un if dist([u['outline'][0][0]],[u['outline'][0][1]])[0]<600];info['nb']=len(B);info['ns']=sum(b['id'][0]=='s' for b in B);info['roofs']=collections.Counter(b['roof'] for b in B)
    if B:s=json.dumps(B,separators=(',',':'));open(f'{O}/b/{ix}_{iz}.json','w').write(s);fl['b']=len(s)
    tr,info['poles']=trees(ix,iz,F,out)
    if tr:fl['t']=save(f't/{ix}_{iz}.bin',tr[0]);info['kinds']=tr[1]
  return ix,iz,fl,info
if __name__=='__main__':
  shutil.rmtree(O,ignore_errors=True)
  for d in('g1','g2','g8','t','b'):os.makedirs(f'{O}/{d}')
  T=[]
  for ix in range(int(C[:,0].min()//512)-4,int(C[:,0].max()//512)+5):
    for iz in range(int(C[:,1].min()//512)-4,int(C[:,1].max()//512)+5):
      x,z=np.meshgrid(ix*512+np.arange(0,513,64.),iz*512+np.arange(0,513,64.));d=max(dist(x,z).min()-46,0)
      if d<=1500:T.append((ix,iz,d))
  print(len(T),'tiles',flush=True)
  with Pool(int(os.environ.get('RIDE_CORES',2))) as p:R=p.map(one,T,chunksize=4)
  R=[r for r in R if r[2]];pickle.dump(R,open(WORK+'tiles.pkl','wb'));tot=collections.Counter()
  for r in R:tot.update(r[2])
  print('bytes',dict(tot),'largest file',max((v,r[0],r[1],k) for r in R for k,v in r[2].items()));print('files',collections.Counter(k for r in R for k in r[2]))
  print('trees by kind 0/1/2',sum(r[3]['kinds'] for r in R),'buildings',sum(r[3]['nb'] for r in R),'of those only in scan',sum(r[3].get('ns',0) for r in R),'unmeasured',sum(len(r[3]['un']) for r in R),'poles',sum(len(r[3]['poles']) for r in R),'roofs',sum((r[3].get('roofs',collections.Counter()) for r in R),collections.Counter()))
  print('missing scan inside bands',{k:sum(r[3].get(k,0) for r in R) for k in('miss_g1','miss_g2','miss_g8')})
