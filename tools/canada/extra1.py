from tiles import *
import osm
from rasterio import features
from shapely.geometry import shape,mapping
from shapely.ops import unary_union,transform as stf
A=OUT_+'additions/'+RIDE;shutil.rmtree(A,ignore_errors=True);os.makedirs(A+'/c8');J=json.load(open(O+'/index.json'));n=len(C);Cl=LineString(C[::3]);near=Cl.buffer(600)
r1=lambda P:[[round(float(a),1),round(float(b),1)] for a,b in P];num=lambda s:float(m[1]) if (m:=re.match(r'\s*([\d.]+)',s or '')) else None
# 1 side roads and paved places
lines=[];areas=[]
for i,(q,t) in W.items():
  P=wxz(i)
  if len(P)<2:continue
  hw=t.get('highway');closed=q[0]==q[-1] and len(P)>3;ar=closed and (t.get('area')=='yes' or t.get('amenity') in('parking','fuel') or t.get('area:highway') or t.get('leisure') in('pitch','track','playground') or t.get('landuse') in('garages','railway'))
  base=dict(id='w'+i,name=t.get('name'),surface=t.get('surface'))
  if ar and (hw or t.get('amenity') or t.get('area:highway') or t.get('leisure')):
    g=Polygon(P).buffer(0)
    if g.intersects(near) and g.geom_type=='Polygon':areas.append(dict(base,kind=t.get('amenity') or t.get('leisure') or hw or t.get('area:highway'),sport=t.get('sport'),outline=r1(g.exterior.coords[:-1])))
  elif hw and hw not in('proposed','construction','razed','abandoned','platform','bus_stop') or t.get('railway') in('rail','narrow_gauge','disused'):
    g=LineString(P).intersection(near)
    for s in(g.geoms if hasattr(g,'geoms') else [g]):
      if s.geom_type=='LineString' and s.length>3:lines.append(dict(base,kind=hw or 'railway',sidewalk=t.get('footway')=='sidewalk',width_m=num(t.get('width')),lanes=num(t.get('lanes')),oneway=t.get('oneway')=='yes',bridge=t.get('bridge','no')!='no',tunnel=t.get('tunnel','no')!='no',layer=int(num(t.get('layer')) or 0),line=r1(s.simplify(.15).coords)))
for i,(t,m) in REL.items():
  if t.get('amenity')=='parking' or (t.get('highway') and t.get('area')=='yes'):
    for r,ro in m:
      if ro=='outer' and r in W and W[r][0][0]==W[r][0][-1] and len(wxz(r))>3:
        g=Polygon(wxz(r)).buffer(0)
        if g.intersects(near) and g.geom_type=='Polygon':areas.append(dict(id='r'+i,name=t.get('name'),surface=t.get('surface'),kind='parking' if t.get('amenity') else t['highway'],sport=None,outline=r1(g.exterior.coords[:-1])))
json.dump(dict(ride=RIDE,note='OpenStreetMap, within 600 m of the course. Includes the course road itself. x,z of this ride. Typical accuracy 1 to 3 m; the course line is better where both exist. width_m is null unless mapped.',lines=lines,areas=areas,credit='(c) OpenStreetMap contributors, ODbL'),open(A+'/sides.json','w'),separators=(',',':'))
print('sides',len(lines),len(areas),collections.Counter(l['kind'] for l in lines).most_common(8),collections.Counter(a['kind'] for a in areas))
# 3, 4 edges and lean
Hd=np.gradient(nd.gaussian_filter1d(C,1.,axis=0),axis=0);Hd/=np.hypot(*Hd.T)[:,None]+1e-9;Rt=np.c_[-Hd[:,1],Hd[:,0]];off=np.arange(-15,15.01,.25);prof=np.full((n,len(off)),np.nan)
for s in range(0,n,40):
  a=C[s:s+40,None]+off[None,:,None]*Rt[s:s+40,None];f=Fine(a[...,0].min()-2,a[...,0].max()+2,a[...,1].min()-2,a[...,1].max()+2);prof[s:s+40]=f.at(a[...,0],a[...,1])
c0=len(off)//2;q=prof-prof[:,c0:c0+1];q=np.stack([np.nanmean(q[max(0,j-2):j+3],0) for j in range(n)])
def edges(p,c):
  w=slice(c-6,c+7);a=np.polyfit(off[w],p[w],1);r=p-np.polyval(a,off);o=[]
  for sg in(-1,1):
    e=None
    for i in range(c+6*sg,(len(off) if sg>0 else -1),sg):
      if np.isnan(r[i]) or abs(r[i])>.05+.022*abs(off[i]-off[c]):e=abs(off[i]-off[c]);break
    o.append(e)
  return o
ob=np.zeros(n,bool)
for b in cc['bridges']:ob[max(b['from_point']-3,0):b['to_point']+4]=1
L=np.full(n,np.nan);Rr=L.copy();lean=L.copy();k27=abs(off)<=2.71
for j in range(n):
  if ob[j]:continue
  lean[j]=np.polyfit(off[k27],q[j][k27],1)[0]
  if not cc['m'][j] and not np.isfinite(cc['w'][j]):continue
  l,r=edges(q[j],c0)
  if l and r and l+r<16:L[j],Rr[j]=l,r
def med(v,k=4):return np.array([np.nanmedian(v[max(0,j-k):j+k+1]) if np.isfinite(v[max(0,j-k):j+k+1]).sum()>=3 and not ob[j] else np.nan for j in range(n)])
L,Rr,lean=med(L),med(Rr),med(lean,1);J1=lambda v,d:[None if not np.isfinite(a) else round(float(a),d) for a in v]
json.dump(dict(ride=RIDE,note='One value per point of course.json. left_m and right_m: distance from the course line to the end of the level road surface (asphalt plus firm shoulder). lean: metres per metre across the middle 5.4 m, positive when the right side is higher. null on bridges, and for the edges on ramps, roundabouts and parking.',left_m=J1(L,1),right_m=J1(Rr,1),lean=J1(lean,3)),open(A+'/edges.json','w'),separators=(',',':'))
print('edges known',np.isfinite(L).mean().round(2),'left',np.nanpercentile(L,[5,50,95]),'right',np.nanpercentile(Rr,[5,50,95]),'lean abs',np.nanpercentile(abs(lean),[50,95,100]).round(3))
if n>400:
  h2=n//2;t=cKDTree(C[h2+80:]);d,i=t.query(C[:h2-80]);k=d<1.;a=lean[:h2-80][k];b=lean[h2+80:][i[k]];g=np.isfinite(a)&np.isfinite(b);print('lean out v back (should cancel): median |sum|',np.median(abs(a+b)[g]).round(4) if g.sum() else None,'edges: left out v right back',np.nanmedian(abs(L[:h2-80][k]-Rr[h2+80:][i[k]])))
# 5 conifer share
NV0=np.nan_to_num(NV,nan=-9)
def conifer(t):
  x,z=grid(t['ix'],t['iz'],8);se,sn=S18.transform(x+E0,N0-z);a=nd.map_coordinates(NV0,[(NT.f-sn)/10-.5,(se-NT.c)/10-.5],order=1,cval=-9);cn=box_(lambda a,b:MS.at(a,b)-MG.at(a,b),x,z,8,2)
  v=np.where((a<-1)|~(cn>=3),255,np.clip((a-.47)/.13,0,1)*100);v=np.nan_to_num(v,nan=255).round().astype('u1');b=gzip.compress(v.tobytes(),9,mtime=0);open(f"{A}/c8/{t['ix']}_{t['iz']}.bin",'wb').write(b);return f"{t['ix']}_{t['iz']}",len(b),v[v<255]
with Pool(int(os.environ.get('RIDE_CORES',2))) as p:q=p.map(conifer,[t for t in J['tiles'] if 'g8' in t['files']],chunksize=8)
sz={k:m for k,m,_ in q};al=[v for _,_,v in q]
al=np.concatenate(al);print('conifer share: mean',al.mean().round(1),'over 80',(al>80).mean().round(2),'under 20',(al<20).mean().round(2),'KB',sum(sz.values())//1000)
# 2 far120 cover
FS,FG=Coarse('far20m_surface.tif'),Coarse('far20m_ground.tif')
def cover(x,z,s):
  k=s//20;can=box_(lambda a,b:FS.at(a,b)-FG.at(a,b),x,z,s,k);o=(np.arange(k)-(k-1)/2)*20.;st=np.stack([FG.at(x+a,z+b) for a in o for b in o]);ro=np.percentile(st,90,axis=0)-np.percentile(st,10,axis=0);tr=np.mean([(FS.at(x+a,z+b)-FG.at(x+a,z+b))>2.5 for a in o for b in o],0);return can,ro,tr
a=J['far']['far120'];x,z=np.meshgrid(a['x0']+np.arange(a['cols'])*120.,a['z0']+np.arange(a['rows'])*120.);can,ro,tr=cover(x,z,120);d=dist(x,z)
b=J['far']['far40'];rb=gzip.open(O+'/far40.bin').read();cv=np.frombuffer(rb[-b['rows']*b['cols']:],'u1').reshape(b['rows'],b['cols'])
# check the water rule against the known cover between 1.5 and 5 km
xi,zi=((x-b['x0'])/40).round().astype(int),((z-b['z0'])/40).round().astype(int);ok=(xi>0)&(zi>0)&(xi<b['cols']-1)&(zi<b['rows']-1);kn=np.zeros(x.shape,int);kn[ok]=cv[zi[ok],xi[ok]]
for thr in(.05,.08,.12,.2):
  w=(ro<=thr)&(tr<.15);m=kn>0;print('water rule',thr,'true water found',(w&(kn==3)).sum(),'of',(kn==3).sum(),'open land taken for water',(w&m&(kn!=3)).sum(),'of',(m&(kn!=3)).sum())
np.savez(WORK+'far',x=x,z=z,can=can,ro=ro,tr=tr,d=d,kn=kn);json.dump(sz,open(A+'/c8_sizes.json','w'))
