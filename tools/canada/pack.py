from tiles import *
from shapely.geometry import MultiPolygon
from shapely.ops import polygonize,unary_union
R=pickle.load(open(WORK+'tiles.pkl','rb'));n=len(C);h=cc['h'];seg=np.hypot(*np.diff(C,axis=0).T);KM=float(seg.sum()/1000)
r1=lambda P:[[round(float(a),1),round(float(b),1)] for a,b in P]
def runs(v,key):
  o=[]
  for j,q in enumerate(v):
    if not o or o[-1][key]!=q:o.append({'from_point':j,'to_point':j,key:q})
    o[-1]['to_point']=j
  return o
ob=np.zeros(n,bool)
for b in cc['bridges']:ob[b['from_point']:b['to_point']+1]=1
hh=cc['h'];br=[dict(b,deck_height=round(float(np.median(hh[b['from_point']:b['to_point']+1])),2)) for b in cc['bridges']]
WF=[None if not np.isfinite(q) else round(float(q)*2)/2 for q in cc['w']]
json.dump(dict(ride=RIDE,length_km=round(KM,3),spacing_m=5,points=[[round(float(x),2),round(float(z),2),round(float(q),2)] for (x,z),q in zip(C,h)],
 line='Centre of the road, both ways. On a divided road or one-way ramp: centre of the lanes in the direction ridden. Move the rider to the right in the app.',
 position_from=runs(['scan' if q else 'map' for q in cc['m']],'source'),firm_width_m=runs(WF,'width_m'),firm_width_note='Level road surface in the scan: asphalt plus firm shoulders. null = not measurable (ramps, roundabouts, parking, bridges).',
 heights='Unsmoothed, from the scan. On bridges a smooth curve through the measured deck, blended over about 20 m at each end.',bridges=br,overpasses=cc['over']),open(O+'/course.json','w'),separators=(',',':'))
# far hills
FS,FG=Coarse('far20m_surface.tif'),Coarse('far20m_ground.tif')
with rasterio.open(D+'crops.tif') as f:cr=f.read(1);ct=f.transform
with rasterio.open(D+'satellite_summer.tif') as f:v=f.read().astype(float);nw=(v[1]-v[3])/np.maximum(v[1]+v[3],1);nw[v[1]<=0]=-1;vt=f.transform
SK=[]
for i,(q,t) in W.items():
  if t.get('piste:type')=='downhill' and len(q)>1:
    A=wxz(i);SK.append(Polygon(A).buffer(0) if (q[0]==q[-1] and len(A)>3 and t.get('area')!='no') else LineString(A).buffer(18))
SKU=unary_union(SK) if SK else None;far={}
FR=BUILD.get('far40_to') or 5000   # mountains need the finer of the two grids further out
LC=None
if os.path.exists(D+'cover.tif'):   # land cover for a ride in the mountains (ESA WorldCover classes): rock and ice as well as woods
  with rasterio.open(D+'cover.tif') as f:LC=f.read(1);LT=f.transform
def landcover(x,z,s):
  l,t_=U2L.transform(x+E0,N0-z);best=np.zeros(x.shape);c=np.full(x.shape,2,'u1');o=(np.arange(3)-1)*s/3
  R_=[LC[np.clip(((LT.f-t_-b)/10).astype(int),0,LC.shape[0]-1),np.clip(((l+a-LT.c)/10).astype(int),0,LC.shape[1]-1)] for a in o for b in o]
  for code,out in((10,1),(60,6),(70,7),(80,3)):
    n_=np.sum([q==code for q in R_],0);c=np.where((n_>best)&(n_>=3),out,c);best=np.maximum(best,n_)
  return c
for nme,s,lo,hi in(('far40',40,1300,FR),('far120',120,FR-200,15000)):
  x0,x1=[int(q//s*s) for q in(C[:,0].min()-hi,C[:,0].max()+hi+s)];z0,z1=[int(q//s*s) for q in(C[:,1].min()-hi,C[:,1].max()+hi+s)]
  x,z=np.meshgrid(np.arange(x0,x1+1.,s),np.arange(z0,z1+1.,s));d=dist(x,z);q=box_(FS.at,x,z,s,s//20);hole=np.isnan(q)&(d>=lo)&(d<=hi);q[(d<lo)|(d>hi)]=np.nan;b=pack(q,.25)
  far[nme]=dict(x0=x0,z0=z0,step=s,cols=x.shape[1],rows=x.shape[0],from_m=lo,to_m=hi,empty_samples_inside_band=int(hole.sum()),share_empty=round(float(hole.sum()/((d>=lo)&(d<=hi)).sum()),4))
  if nme=='far120' and LC is not None:np.save(WORK+'cover120.npy',np.where((d<=hi)&(d>=lo),landcover(x,z,s),0).astype('u1'))
  if nme=='far40':
    can=box_(lambda a,b:FS.at(a,b)-FG.at(a,b),x,z,s,2);cv=np.where(np.isnan(can),0,np.where(can>3,1,2)).astype('u1')
    l,t_=U2L.transform(x+E0,N0-z);r=((ct.f-t_)/30).astype(int);g=((l-ct.c)/30).astype(int);ok=(r>=0)&(r<cr.shape[0])&(g>=0)&(g<cr.shape[1]);k_=np.zeros(x.shape,int);k_[ok]=cr[r[ok],g[ok]]
    se,sn=S18.transform(x+E0,N0-z);w=nd.map_coordinates(nw,[(vt.f-sn)/10-.5,(se-vt.c)/10-.5],order=0,cval=-1)
    rough=np.ptp([FG.at(x+a,z+b_) for a in(-20,0,20) for b_ in(-20,0,20)],0);cv[(k_==34)&(can<=6)]=4;wet=(k_==20)|(w>.1)
    if not BUILD.get('flat_land'):wet|=(rough<.06)&(can<.3)
    cv[wet]=3
    if SKU is not None:cv[contains_xy(SKU,x,z)&(can<=8)]=5
    cv[np.isnan(q)]=0
    if LC is not None:cv=np.where(d<=hi,landcover(x,z,s),0).astype('u1')
    b+=cv.tobytes();print('cover',np.bincount(cv.ravel(),minlength=8))
  far[nme]['bytes']=save(nme+'.bin',b);print(nme,far[nme])
# water
polys=[]
def isw(t):return t.get('natural')=='water' or t.get('waterway')=='riverbank' or t.get('landuse')=='reservoir'
for i,(q,t) in W.items():
  if isw(t) and q[0]==q[-1] and len(q)>3 and all(j in nodes for j in q):polys.append((t.get('name'),t.get('water'),Polygon(wxz(i)).buffer(0)))
partial=[]
for i,(t,m) in REL.items():
  if isw(t):
    ln=lambda ro:[LineString(wxz(r)) for r,o in m if o==ro and r in W and len(wxz(r))>1]
    ps=list(polygonize(unary_union(ln('outer')))) if ln('outer') else []
    if ps:
      P=unary_union(ps);inn=list(polygonize(unary_union(ln('inner')))) if ln('inner') else [];P=P.difference(unary_union(inn)) if inn else P;polys.append((t.get('name'),t.get('water'),P))
    miss=any(r not in W for r,o in m)
    if miss:
      partial.append((t.get('name') or i))
Cl=LineString(C[::4]);water=[]
for nm,kd,P in polys:
  if P.is_empty or P.area<60 or P.distance(Cl)>1500:continue
  for g in(P.geoms if hasattr(P,'geoms') else [P]):
    if g.geom_type!='Polygon' or g.area<60 or g.distance(Cl)>1500:continue
    b=g.bounds;st=max(2.,np.sqrt((b[2]-b[0])*(b[3]-b[1])/4000));X,Z=np.meshgrid(np.arange(b[0],b[2]+st,st),np.arange(b[1],b[3]+st,st));I=g.buffer(-3) if g.area>400 else g;k=contains_xy(I if not I.is_empty else g,X,Z)
    if k.sum()<2:continue
    y=MG.at(X[k],Z[k]);y=y[np.isfinite(y)]
    if not len(y):continue
    p1,p5,p9=np.percentile(y,[10,50,85]);s=g.simplify(1.);e=dict(name=nm,kind=kd,height=round(float(p5 if p9-p1<.35 else p1),2) if p9-p1<1. else None,outline=r1(s.exterior.coords[:-1]),holes=[r1(q.coords[:-1]) for q in s.interiors if Polygon(q).area>30])
    if e['height'] is None:e['note']='water level changes along it by %.1f m; follow the ground'%(p9-p1)
    elif not e['holes']:pass
    water.append(e)
# lakes and rivers whose map outline is incomplete: traced where the satellite sees water, the ground is flat and nothing stands on it
if partial:
  from skimage.measure import find_contours,approximate_polygon
  ts=[(r[0],r[1]) for r in R if 'g8' in r[2]];i0=min(a for a,b in ts);j0=min(b for a,b in ts);ni=max(a for a,b in ts)-i0+1;nj=max(b for a,b in ts)-j0+1;S4=4;q4=128;W4=np.zeros((nj*q4,ni*q4),bool);G4=np.full(W4.shape,np.nan,'f4')
  for a,b_ in ts:
    X,Z=np.meshgrid(a*512+2+np.arange(q4)*4.,b_*512+2+np.arange(q4)*4.);g=MG.at(X,Z);se,sn=S18.transform(X+E0,N0-Z);w=nd.map_coordinates(nw,[(vt.f-sn)/10-.5,(se-vt.c)/10-.5],order=1,cval=-1)
    gy,gx=np.gradient(np.nan_to_num(g,nan=1e4),4.);sl=np.hypot(gx,gy);c_=MS.at(X,Z)-g;s=(slice((b_-j0)*q4,(b_-j0+1)*q4),slice((a-i0)*q4,(a-i0+1)*q4));W4[s]=(w>-.25)&(sl<.08)&(c_<.6)&np.isfinite(g);G4[s]=g
  RDm=[LineString(wxz(i)).buffer(13 if t['highway'].startswith('trunk') else 9) for i,(q,t) in W.items() if t.get('highway') in('trunk','trunk_link','primary','primary_link','secondary','secondary_link','tertiary','residential','unclassified','service') and t.get('bridge','no')=='no' and len(q)>1 and len(wxz(i))>1]
  from rasterio import features as _f
  from rasterio.transform import Affine as _A
  _tr=_A(4,0,i0*512,0,4,j0*512);med_=_f.rasterize([(g,1) for g in RDm],out_shape=W4.shape,transform=_tr,all_touched=True)>0
  hwm=_f.rasterize([(LineString(wxz(i)).buffer(30),1) for i,(q,t) in W.items() if t.get('highway')=='trunk' and t.get('bridge','no')=='no' and len(wxz(i))>1] or [(Point(0,0).buffer(1),0)],out_shape=W4.shape,transform=_tr)>0
  W4&=~med_&~hwm
  W4=nd.binary_opening(nd.binary_closing(W4,np.ones((3,3)),iterations=2),np.ones((3,3)));lb,k=nd.label(W4);SW=[Polygon(w['outline']).buffer(0) for w in water];TR_=STRtree(SW) if SW else None;L_=[LineString(wxz(r)) for i,(t,m) in REL.items() if isw(t) and any(r not in W for r,o in m) for r,o in m if r in W and len(W[r][0])>1 and len(wxz(r))>1];LT=STRtree(L_) if L_ else None;add=0
  for l,s in enumerate(nd.find_objects(lb),1):
    m=np.pad(nd.binary_fill_holes(lb[s]==l),1);A=m.sum()*16
    if A<1500:continue
    cs=find_contours(m.astype(float),.5);c_=max(cs,key=len);p=approximate_polygon(c_,.8);xy=np.c_[(p[:,1]-1+s[1].start)*4+2+i0*512,(p[:,0]-1+s[0].start)*4+2+j0*512]
    if len(xy)<4:continue
    g=Polygon(xy).buffer(0)
    if g.is_empty or g.distance(Cl)>1500:continue
    if TR_ is not None and any(SW[q].intersection(g).area>.3*g.area for q in TR_.query(g)):continue
    if LT is None or not len(LT.query(g.buffer(25),predicate='intersects')):continue
    if TR_ is not None:g=g.difference(unary_union([SW[q] for q in TR_.query(g)]).buffer(.5)) if len(TR_.query(g)) else g
    y=G4[s][lb[s]==l];lo_,md,hi_=np.nanpercentile(y,[10,50,85])
    hl=nd.binary_fill_holes(lb[s]==l)&~(lb[s]==l);
    for g_ in(g.geoms if hasattr(g,'geoms') else [g]):
      if g_.geom_type!='Polygon' or g_.area<800:continue
      e=dict(name=None,kind='traced',height=round(float(md),2) if hi_-lo_<.6 else None,outline=r1(g_.exterior.coords[:-1]),holes=[r1(q.coords[:-1]) for q in g_.interiors],from_='satellite and scan, about 5 m accurate')
      if e['height'] is None:e['note']='water level changes along it by %.1f m; follow the ground'%(hi_-lo_)
      water.append(e);add+=1
  print('traced',add)
print('water',len(water),'sloping',sum(w['height'] is None for w in water),'incomplete relations',partial[:6])
near=lambda i,d:len(W[i][0])>1 and len(wxz(i))>1 and LineString(wxz(i)).distance(Cl)<d
walls=[dict(name=t.get('name'),kind=t['barrier'],line=r1(wxz(i)),height_m=None) for i,(q,t) in W.items() if t.get('barrier') in('wall','retaining_wall') and near(i,150)]
fences=[dict(kind=t['barrier'],line=r1(wxz(i))) for i,(q,t) in W.items() if t.get('barrier') in('fence','hedge','guard_rail') and near(i,150)]
power=[dict(kind=t['power'],line=r1(wxz(i))) for i,(q,t) in W.items() if t.get('power') in('line','minor_line') and near(i,1500)]
towers=[];
for i,t in __import__("osm").NT.items():
  if t.get('power') in('tower','pole','portal') and i in nodes:
    p=np.array(ll2xz(*nodes[i]));
    if dist([p[0]],[p[1]])[0]<1500:towers.append(dict(kind=t['power'],x=round(float(p[0]),1),z=round(float(p[1]),1)))
poles=[q for r in R for q in r[3]['poles']];un=[u for r in R for u in r[3]['un']]
json.dump(dict(note='Extras outside format 1. Use or ignore.',small_things_in_rows=poles,small_things_note='[x,z,height read by the scan]. Small lone things in rows beside the road: mostly hydro poles, lamps and bits of wire. The scan reads thin poles too low; use photos for their height. Left out of the tree files.',walls=walls,fences=fences,power_lines=power,power_towers=towers,buildings_not_measured=un,buildings_not_measured_note='On the map, but the scan shows no clear roof there: under trees, too small, or gone.'),open(O+'/extras.json','w'),separators=(',',':'))
ckp=[dict(what=w,x=round(float(C[j,0]),2),z=round(float(C[j,1]),2),height=round(float(h[j]),2),lat_lon=[round(float(q),7) for q in xz2ll(*C[j])[::-1]]) for w,j in(('course start',0),('halfway',n//2),('three quarters',3*n//4))]
tiles=[dict(ix=r[0],iz=r[1],files=r[2]) for r in R]
dates=BUILD.get('satellite_dates') or []
J=dict(format='GPX Ride World scan data',version=1,ride=RIDE,sample=False,origin=dict(E0=E0,N0=N0),crs='EPSG:%d, NAD83(CSRS) / UTM zone %dN'%(EPSG,ZONE),x='easting - E0',z='-(northing - N0)',height_datum='CGVD2013, metres',
 wgs84_to_nad83=dict(method='PROJ, EPSG operation "NAD83(CSRS) to WGS 84 (2)" run backwards, then UTM zone %dN'%ZONE,proj=G2N.definition),resampling='From the published EPSG:3979 grid, bilinear, once.',
 length_km=round(KM,3),check_points=ckp,tiles=tiles,**(dict(tile_base=HB) if HB else {}),far=far,far_layout='x = x0 + c*step, z = z0 + r*step. far40 has rows*cols cover bytes after the mask.',mask='1 = no data, lowest bit first, padded once at the end of the grid',canopy='g8 canopy is the average height above ground over 8 m',
 tree_kind='0 unknown, 1 conifer, 2 broadleaf. From a leafless November satellite picture with 10 m pixels, cut-offs set with the photo notes: conifer above 0.60, broadleaf below 0.47, unknown between, and unknown wherever trees cover less than 45% of the ground around. Larch and tamarack drop their needles, so they read as broadleaf.',
 water=water,walls=walls,gaps=dict(scan_samples_missing_inside_bands={k:sum(r[3].get(k,0) for r in R) for k in('miss_g1','miss_g2','miss_g8')},water_cut_at_map_edge=partial),
 sources=[dict(what='ground, surface, buildings, trees',owner='Natural Resources Canada, HRDEM Mosaic (CanElevation)',licence='Open Government Licence - Canada',year=None,year_note='The coverage file gives no survey dates.'),
 dict(what='tree kind; water in far40',owner='European Union, Copernicus Sentinel-2',dates=list(dates)),dict(what='far40 cover',owner='Agriculture and Agri-Food Canada, Annual Crop Inventory 2025',licence='Open Government Licence - Canada'),
 dict(what='road lines, building outlines, water, walls, fences, power lines',owner='OpenStreetMap contributors',licence='ODbL')],
 credits=['Contains information licensed under the Open Government Licence - Canada (Natural Resources Canada; Agriculture and Agri-Food Canada)','Contains modified Copernicus Sentinel data 2024-2025','(c) OpenStreetMap contributors, ODbL'])
if (SET.get('sources') or {}).get('country')=='USA':   # the files came from usa/fetch_convert.py
 J.update(height_datum='NAVD88, metres',resampling='From the published 1 m UTM grid to EPSG:3979, bilinear, then once more to this grid.',sources=[dict(what='ground',owner='U.S. Geological Survey, 3D Elevation Program',licence='Public domain'),dict(what='trees',owner='Meta and World Resources Institute, canopy height map version 2',licence='CC BY 4.0'),dict(what='tree kind; water in far40',owner='European Union, Copernicus Sentinel-2',dates=list(dates)),J['sources'][-1]],
  credits=['Ground heights: U.S. Geological Survey, 3D Elevation Program (public domain)','Trees: Meta and World Resources Institute, High Resolution Canopy Height Maps (CC BY 4.0)','Contains modified Copernicus Sentinel data 2024','(c) OpenStreetMap contributors, ODbL'])
if BASE:J['height_base']=BASE   # add this to every height in g1, g2 and g8
json.dump(J,open(O+'/index.json','w'),separators=(',',':'))
print(RIDE,'km',KM,'total MB',sum(os.path.getsize(os.path.join(a,f)) for a,_,c in os.walk(O) for f in c)/1e6,'walls',len(walls),'fences',len(fences),'power',len(power),len(towers),'poles',len(poles))
