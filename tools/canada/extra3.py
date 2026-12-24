from tiles import *
import osm
from shapely.ops import unary_union,linemerge
OUT=OUT_+'streams-crossings/'+RIDE;shutil.rmtree(OUT,ignore_errors=True);os.makedirs(OUT);n=len(C);h=cc['h'];Cl=LineString(C);km=np.r_[0,np.cumsum(np.hypot(*np.diff(C,axis=0).T))]
r1=lambda P:[[round(float(a),1),round(float(b),1)] for a,b in P];ll=lambda x,z:[round(float(v),6) for v in xz2ll(x,z)[::-1]]
def passes(p,tol=12):  # every time the course passes this spot
  d=np.hypot(*(C-p).T);k=np.where(d<tol)[0]
  return [int(r[d[r].argmin()]) for r in np.split(k,np.where(np.diff(k)>20)[0]+1) if len(r)]
# streams crossed
ST_=[];G=[]
for i,(q,t) in W.items():
  if t.get('waterway') in('river','stream','canal','ditch','drain') and len(wxz(i))>1:
    L=LineString(wxz(i))
    if L.distance(Cl)>2:continue
    x=L.intersection(Cl.buffer(2));ps=[g.centroid for g in(x.geoms if hasattr(x,'geoms') else [x])]
    near=L.intersection(unary_union([p.buffer(350) for p in ps]))
    for s in(near.geoms if hasattr(near,'geoms') else [near]):
      if s.geom_type!='LineString' or s.length<5:continue
      u=np.arange(0,s.length+4.99,5.);P=np.array([s.interpolate(min(v,s.length)).coords[0] for v in u]);g=np.gradient(P,axis=0);g/=np.hypot(*g.T)[:,None]+1e-9;N_=np.c_[-g[:,1],g[:,0]];off=np.arange(-10,10.1,1.);A=P[:,None]+off[None,:,None]*N_[:,None]
      f=Fine(A[...,0].min()-3,A[...,0].max()+3,A[...,1].min()-3,A[...,1].max()+3);z=f.at(A[...,0],A[...,1])
      if np.isnan(z).all():continue
      z2=np.where(np.isnan(z),1e4,z)+.004*off[None]**2;jm=z2.argmin(1);o=nd.median_filter(off[jm],5);P2=P+o[:,None]*N_;bed=np.array([np.nanmin(r) if np.isfinite(r).any() else np.nan for r in z]);ok=np.isfinite(bed);bed=np.interp(np.arange(len(bed)),np.where(ok)[0],bed[ok])
      # water runs one way: pick the direction with less climbing, then never let it rise
      up=np.minimum.accumulate(bed);dn=np.minimum.accumulate(bed[::-1])[::-1];lv=up if np.abs(up-bed).sum()<=np.abs(dn-bed).sum() else dn
      wd=[]
      for r,l in zip(z,lv):
        k=int(np.nanargmin(np.where(np.isnan(r),1e4,r)));a=b=k
        while a>0 and r[a-1]<l+.25:a-=1
        while b<20 and r[b+1]<l+.25:b+=1
        wd.append(b-a+1.)
      js=sorted({j for p in ps if s.distance(p)<8 for j in passes(np.array([p.x,p.y]),15)})
      ST_.append(dict(id='w'+i,name=t.get('name'),kind=t['waterway'],tunnel=t.get('tunnel'),crosses_course_at=[dict(point=j,d_m=round(float(km[j]))) for j in js],line=[[round(float(a),1),round(float(b),1),round(float(c),2)] for (a,b),c in zip(P2,lv)],width_m=round(float(np.clip(np.median(wd),1,20)),1),width='guessed from the scan: ground within 0.25 m of the lowest line. 20 = at least 20, use the water outline'))
json.dump(dict(ride=RIDE,note='Streams the course crosses, up to 350 m each side. line = [x, z, water level], level never rises downstream. The map line was moved to the lowest ground within 10 m. Under the road the stream runs in a culvert or under a bridge.',streams=ST_),open(OUT+'/streams.json','w'),separators=(',',':'))
print(RIDE,'streams',len(ST_),[(s['name'],s['crosses_course_at'][:2],s['width_m']) for s in ST_][:14])
# named crossings
nm={};X=[]
on=cKDTree(C)
for i,(q,t) in W.items():
  if t.get('highway') in('trunk','primary','secondary','tertiary','residential','unclassified','trunk_link','track','service') or t.get('railway')=='rail':
    if not(t.get('name') or t.get('railway')) or len(wxz(i))<2:continue
    P=wxz(i);d,k=on.query(np.array([[*LineString(P).interpolate(v).coords[0]] for v in np.arange(0,LineString(P).length,4.)]) if LineString(P).length>4 else P)
    if (d<9).mean()>.6:continue   # the course road itself
    if d.min()<9:
      p=C[k[d.argmin()]];
      for j in passes(p):X.append((j,t.get('name') or 'railway',t.get('highway') or 'railway',C[j]))
X.sort(key=lambda a:a[0]);Y=[]
for a in X:
  if not any(b[1]==a[1] and abs(b[0]-a[0])<30 for b in Y):Y.append(a)
json.dump(dict(ride=RIDE,note='Named roads and railways that meet the course. point = index in course.json, d_m = distance along it.',crossings=[dict(point=int(j),d_m=round(float(km[j])),name=a,kind=b,lat_lon=ll(*p)) for j,a,b,p in Y]),open(OUT+'/crossings.json','w'),ensure_ascii=False,indent=0);print('crossings',len(Y),[(round(km[j]/1000,2),a) for j,a,b,p in Y][:12])
# roundabouts
RB={}
for i,(q,t) in W.items():
  if t.get('junction')=='roundabout' and LineString(wxz(i)).distance(Cl)<25:RB[i]=wxz(i)
gr=[]
for i,P in RB.items():
  for g in gr:
    if min(cKDTree(q).query(P)[0].min() for q in g)<8:g.append(P);break
  else:gr.append([P])
R_=[]
for g in gr:
  P=np.vstack(g);A=np.c_[2*P,np.ones(len(P))];s=np.linalg.lstsq(A,(P**2).sum(1),rcond=None)[0];c=s[:2];r=np.sqrt(s[2]+c@c)
  th=np.radians(np.arange(0,360,3.));ra=np.arange(1,r+16,.25);f=Fine(c[0]-r-20,c[0]+r+20,c[1]-r-20,c[1]+r+20);zz=f.at(c[0]+ra[None]*np.sin(th)[:,None],c[1]-ra[None]*np.cos(th)[:,None]);aa=f.at(c[0]+ra[None]*np.sin(th)[:,None],c[1]-ra[None]*np.cos(th)[:,None],'h');k0=int((r-1)/.25);inn=[];out_=[]
  for row in zz:
    w=row[k0-6:k0+7];p=np.polyfit(ra[k0-6:k0+7],w,1);e=abs(row-np.polyval(p,ra));a=k0
    while a>0 and e[a]<.09:a-=1
    b=k0
    while b<len(ra)-1 and e[b]<.09:b+=1
    inn.append(ra[a]);out_.append(ra[b])
  isl=[]
  for i,(q,t) in W.items():
    if (t.get('traffic_calming')=='island' or t.get('area:highway')=='traffic_island' or t.get('landuse') in('grass','flowerbed') or t.get('amenity')=='fountain' or t.get('barrier')=='kerb') and len(wxz(i))>1 and np.hypot(*(wxz(i).mean(0)-c))<r+40:isl.append(dict(kind=t.get('amenity') or t.get('traffic_calming') or t.get('area:highway') or t.get('landuse') or t.get('barrier'),line=r1(wxz(i))))
  for i,t in osm.NT.items():
    if i in nodes and (t.get('amenity')=='fountain' or t.get('tourism')=='artwork'):
      p=np.array(ll2xz(*nodes[i]))
      if np.hypot(*(p-c))<r+30:isl.append(dict(kind=t.get('amenity') or 'artwork',line=r1([p])))
  bump=float(np.nanmedian(zz[:,:8])-np.nanmedian(zz[:,k0]));js=[j for j in passes(c,r+6)]
  R_.append(dict(centre=[round(float(v),1) for v in c],lat_lon=ll(*c),d_m=[round(float(km[j])) for j in js],lane_middle_radius_m=round(float(r),1),inner_radius_m=round(float(np.median(inn)),1),outer_radius_m=round(float(np.median(out_)),1),inner_spread_m=[round(float(v),1) for v in np.percentile(inn,[15,85])],road_height=round(float(np.nanmedian(zz[:,k0])),2),island_middle_above_road_m=round(bump,2),tallest_thing_on_island_m=round(float(np.nanmax(aa[:,:max(k0-10,4)])),1),mapped=isl,around='counter-clockwise'))
R_=[x for k,x in enumerate(R_) if not any(np.hypot(*(np.array(x['centre'])-y['centre']))<5 for y in R_[:k])]
json.dump(dict(ride=RIDE,note='Circles fitted to the map and measured in the scan. Radii are to where the level road surface ends, so an inner radius includes any sloped apron. The scan cannot see kerb lines under about 10 cm. Splitter islands are listed only where the map has them.',roundabouts=R_),open(OUT+'/roundabouts.json','w'),indent=0);print('roundabouts',[{k:v for k,v in q.items() if k!='mapped'}|{'mapped':len(q['mapped'])} for q in R_])
