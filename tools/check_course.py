"""Tests a finished ride package for GPX Ride World.

  python check_course.py PACKAGE [MORE ...] [--gpx LINE.gpx] [--osm FOLDER] [--ride ride.json] [--json OUT.json] [--all]

PACKAGE and MORE are zips or folders with files of the same ride (scan, additions,
streams-crossings). --gpx tests another line over the package's ground and roads, so a new
line can be checked before anything is built. --osm takes a folder of raw map files (.osm, or Overpass .json) instead of
the roads in the package: better, because it knows roundabouts and covers the course road. --ride gives limits and accepted places.
Ends with code 0 when there is no FAULT, 1 when there is one, 2 when it could not run.
Needs only numpy and scipy."""
import argparse,gzip,io,json,math,os,re,sys,zipfile
import numpy as np
from scipy.spatial import cKDTree
LIMITS=dict(off_road_m=4.5,asphalt_m=2.5,sideways_m=2.0,grade_fault=25.0,grade_look=16.0,grade_break=15.0,ground_m=0.3,bank_m=0.7,rough_m=0.12,seam_m=0.02,point_gap_m=12.0,water_on_road_m=12.0,unpacked_mb=60.0,package_mb=12.0,download_mb=12.0,file_kb=1500.0,points=25000,trees=200000,trees_per_tile=3000,length_km=None,length_tolerance_km=0.1)
DRIVE={'motorway','motorway_link','trunk','trunk_link','primary','primary_link','secondary','secondary_link','tertiary','tertiary_link','unclassified','residential','living_street','service','track','road'}
MAIN=DRIVE-{'service','track'}
NAME={'off_road':'Off the mapped road','bike_path':'On a path beside the road','one_way':'Against a one-way','roundabout':'Wrong way round or through a roundabout','sideways':'Swings sideways off a straight road','kink':'Loop or zigzag','grade':'Height step or very steep','ground':'Road above or under the ground','bank':'Bank inside the road','surface':'Not on the level road surface','asphalt':'Beside the asphalt','water_course':'Course in water','water_road':'Water on a mapped road','seam':'Gap between ground tiles','files':'Missing or damaged files','spacing':'Point spacing','credits':'Missing credit','size':'Size','length':'Length','position':'Check points','no_test':'Not tested'}
# ---------- files
class Pack:
  def __init__(s,paths):
    s.f={}
    for p in paths:
      if os.path.isdir(p):
        for d,_,fs in os.walk(p,followlinks=True):
          for n in fs:s.f.setdefault(os.path.relpath(os.path.join(d,n),p).replace(os.sep,'/'),(os.path.join(d,n),None))
      else:
        z=zipfile.ZipFile(p)
        for i in z.infolist():
          if not i.is_dir():s.f.setdefault(i.filename,(z,i))
    roots=[n[:-len('index.json')] for n in s.f if n.split('/')[-1]=='index.json']
    if not roots:raise SystemExit('No index.json found in '+', '.join(paths))
    s.root=min(roots,key=len);t={}
    for n,v in s.f.items():
      m=n[len(s.root):] if n.startswith(s.root) else n
      t.setdefault(m,v)
    s.f=t
  def has(s,n):return n in s.f
  def size(s,n):a,i=s.f[n];return os.path.getsize(a) if i is None else i.file_size
  def raw(s,n):a,i=s.f[n];return open(a,'rb').read() if i is None else a.read(i)
  def js(s,n,d=None):return json.loads(s.raw(n)) if n in s.f else d
def grid(b,r,c,step):
  n=r*c;u=np.frombuffer(b,'u1',2*n);d=u[:n].astype(int)|u[n:].astype(int)<<8
  h=np.cumsum(np.cumsum(d.reshape(r,c),0),1)&0xffff;h=np.where(h>32767,h-65536,h)*step
  m=np.unpackbits(np.frombuffer(b,'u1',(n+7)//8,2*n),bitorder='little')[:n].reshape(r,c).astype(bool)
  return np.where(m,np.nan,h),b[2*n+(n+7)//8:]
# ---------- lat/lon
def utm(lat,lon,zone,south):
  a,f=6378137.,1/298.257223563;n=f/(2-f);A=a/(1+n)*(1+n*n/4+n**4/64);al=[n/2-2*n*n/3+5*n**3/16,13*n*n/48-3*n**3/5,61*n**3/240]
  p,l=np.radians(lat),np.radians(np.asarray(lon)-(zone*6-183));e=2*math.sqrt(n)/(1+n);t=np.sinh(np.arctanh(np.sin(p))-e*np.arctanh(e*np.sin(p)))
  x,y=np.arctan2(t,np.cos(l)),np.arctanh(np.sin(l)/np.sqrt(1+t*t))
  E=y+sum(q*np.cos(2*(j+1)*x)*np.sinh(2*(j+1)*y) for j,q in enumerate(al));N=x+sum(q*np.sin(2*(j+1)*x)*np.cosh(2*(j+1)*y) for j,q in enumerate(al))
  return 500000+.9996*A*E,(1e7 if south else 0)+.9996*A*N
class Geo:
  """package x/z from lat/lon: plain UTM, then the shift that fits the package's own check points"""
  def __init__(s,idx):
    m=re.search(r'zone (\d+)\s*(N|S)',idx.get('crs',''),re.I);s.ok=bool(m);s.err=None
    if not m:return
    s.z,s.s=int(m[1]),m[2].upper()=='S';s.o=idx['origin'];s.d=np.zeros(2);c=[p for p in idx.get('check_points',[]) if p.get('lat_lon')]
    if c:
      g=s.xz(*np.array([p['lat_lon'] for p in c],float).T);w=np.array([[p['x'],p['z']] for p in c],float);s.d=np.median(w-g,0);s.err=float(np.hypot(*(w-g-s.d).T).max())
  def xz(s,lat,lon):
    e,n=utm(np.asarray(lat,float),np.asarray(lon,float),s.z,s.s);return np.c_[e-s.o['E0'],s.o['N0']-n]+s.d
  def ll(s,x,z):
    p=np.array([0. if not s.s else -10.,s.z*6-183.]);p[0]=(s.o['N0']-(1e7 if s.s else 0))/110600
    for _ in range(8):
      q=s.xz(p[0],p[1])[0];p+=np.array([(q[1]-z)/110900,(x-q[0])/(111300*math.cos(math.radians(p[0])))])
    return round(float(p[0]),6),round(float(p[1]),6)
# ---------- small helpers
def dens(P,s=1.):
  P=np.asarray(P,float)[:,:2];d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))];k=np.r_[True,np.diff(d)>1e-6];t=np.arange(0,d[-1],s);return np.c_[np.interp(t,d[k],P[k,0]),np.interp(t,d[k],P[k,1])]
def unit(P,w=1):
  i=np.arange(len(P));g=P[np.minimum(i+w,len(P)-1)]-P[np.maximum(i-w,0)];return g/(np.hypot(*g.T)[:,None]+1e-9)
def inside(poly,P):
  """points in polygon, ray casting"""
  poly=np.asarray(poly,float)[:,:2];x,y=P[:,0],P[:,1];o=np.zeros(len(P),bool);b=(x>=poly[:,0].min())&(x<=poly[:,0].max())&(y>=poly[:,1].min())&(y<=poly[:,1].max())
  if not b.any():return o
  X,Y=x[b],y[b];r=np.zeros(b.sum(),bool);a=np.roll(poly,1,0)
  for (x0,y0),(x1,y1) in zip(a,poly):
    if y0==y1:continue
    r^=((y0>Y)!=(y1>Y))&(X<(x1-x0)*(Y-y0)/(y1-y0)+x0)
  o[b]=r;return o
def runs(m,gap=3,least=1):
  k=np.where(m)[0]
  return [r for r in np.split(k,np.where(np.diff(k)>gap)[0]+1) if len(r)>=least] if len(k) else []
# ---------- the tests
def osm_roads(folder,g):
  import xml.etree.ElementTree as ET
  nd,W={},{}
  fs=[os.path.join(d,f) for d,_,q in os.walk(folder,followlinks=True) for f in q if f.endswith(('.osm','.xml'))]
  for f in [os.path.join(d,f) for d,_,q in os.walk(folder,followlinks=True) for f in q if f.endswith('.json')]:   # answers of the Overpass server
    j=json.load(open(f,encoding='utf-8'));j=j.get('elements',[]) if isinstance(j,dict) else j
    for e in j if isinstance(j,list) else []:
      if not isinstance(e,dict):continue
      if e.get('type')=='node' and 'lat' in e:nd[str(e['id'])]=(e['lat'],e['lon'])
      if e.get('type')=='way' and 'highway' in (e.get('tags') or {}):
        q=[str(n) for n in e.get('nodes') or range(len(e.get('geometry') or []))]
        if e.get('geometry'):q=[f"{e['id']}_{k}" for k in range(len(e['geometry']))];nd.update({k:(v['lat'],v['lon']) for k,v in zip(q,e['geometry']) if v})
        W[str(e['id'])]=(e['tags'],q)
  if not fs and not W:raise ValueError('no map files in '+folder)
  for f in fs:
    r=ET.parse(f).getroot()
    for n in r.iter('node'):nd[n.get('id')]=(float(n.get('lat')),float(n.get('lon')))
    for w in r.iter('way'):
      t={x.get('k'):x.get('v') for x in w.findall('tag')}
      if 'highway' in t:W[w.get('id')]=(t,[x.get('ref') for x in w.findall('nd')])
  O=[]
  for i,(t,q) in W.items():
    q=[nd[j] for j in q if j in nd]
    if len(q)<2:continue
    P=g.xz(*np.array(q).T);P=P[::-1] if t.get('oneway')=='-1' else P
    O.append(dict(id='w'+i,kind=t['highway'],name=t.get('name'),oneway=t.get('oneway') in('yes','1','true','-1') or t.get('junction') in('roundabout','circular'),bridge=t.get('bridge','no')!='no',tunnel=t.get('tunnel','no')!='no',line=P))
  return O
class Check:
  def __init__(s,paths,gpx=None,ride=None,osm=None):
    s.osm=osm;s.p=Pack(paths);s.i=s.p.js('index.json');s.c=s.p.js('course.json') or {};s.found=[];s.tested=[];s.ride=ride or s.p.js('ride.json') or {};s.L={**LIMITS,**(s.ride.get('limits') or {})};s.g=Geo(s.i);s.foreign=bool(gpx)
    if gpx:
      a=np.array(re.findall(r'<trkpt lat="([-\d.]+)" lon="([-\d.]+)"',open(gpx,encoding='utf-8').read()),float);P=s.g.xz(a[:,0],a[:,1]);P=dens(P[np.r_[True,np.hypot(*np.diff(P,axis=0).T)>.05]],5.);s.P=np.c_[P,np.full(len(P),np.nan)]
    else:
      col=s.c.get('columns') or ['x','z','height'];q=s.c['points'];s.P=np.array([[r[col.index('x')],r[col.index('z')],r[col.index('height')]] for r in q],float)
    s.X=s.P[:,:2];s.D=np.r_[0,np.cumsum(np.hypot(*np.diff(s.X,axis=0).T))];s.H=unit(s.X,2)
    s.br=np.zeros(len(s.P),bool)
    for b in [] if gpx else (s.c.get('bridges') or []):
      if 'from_point' in b:s.br[max(b['from_point']-12,0):b['to_point']+13]=1
      elif 'from_d_m' in b:s.br|=(s.D>b['from_d_m']-60)&(s.D<b['to_d_m']+60)
  def add(s,kind,level,j=None,text='',xz=None,**k):
    if j is not None:xz=s.X[j]
    f=dict(check=kind,level=level,text=text,**k)
    if j is not None:f['km']=round(s.D[j]/1000,2)
    if xz is not None:
      f['x'],f['z']=round(float(xz[0]),1),round(float(xz[1]),1)
      if s.g.ok:f['lat'],f['lon']=s.g.ll(*xz)
    for a in s.ride.get('accepted') or []:
      if xz is None or a.get('check') not in(kind,'any') or 'lat' not in a:continue
      if np.hypot(*(s.g.xz(a['lat'],a['lon'])[0]-xz))<=a.get('radius_m',50):f['level']='ACCEPTED';f['why']=a.get('why','')
    s.found.append(f)
  # roads
  def roads(s):
    L=[]
    m=dict(lines=osm_roads(s.osm,s.g)) if s.osm else s.p.js('sides.json') or s.p.js('map.json') or {}
    for r in m.get('lines') or m.get('roads') or []:
      if len(r['line'])>1:L.append(r)
    s.roads_=L;pts,tan,ow,kd,wi=[],[],[],[],[]
    for n,r in enumerate(L):
      k=r.get('kind') or ''
      if k not in DRIVE and k not in('cycleway','path','footway'):continue
      if r.get('tunnel'):continue
      q=dens(r['line'])
      if len(q)<3:continue
      pts.append(q);tan.append(unit(q));ow+=[bool(r.get('oneway'))]*len(q);kd+=[2 if k in MAIN else 1 if k in DRIVE else 0]*len(q);wi+=[n]*len(q)
    if not pts:s.T=None;return
    s.rp=np.vstack(pts);s.rt=np.vstack(tan);s.ro=np.array(ow);s.rk=np.array(kd);s.rw=np.array(wi);s.drive=np.where(s.rk>0)[0];s.path=np.where(s.rk==0)[0];s.T=cKDTree(s.rp[s.drive]);s.Tp=cKDTree(s.rp[s.path]) if len(s.path) else None
  def rounds(s):
    s.near_round=np.zeros(len(s.P),bool);R=(s.p.js('roundabouts.json') or {}).get('roundabouts') or []
    side=-1 if (s.ride.get('traffic') or 'right')=='left' else 1
    for r in R:
      c=np.array(r['centre'],float);v=s.X-c;d=np.hypot(*v.T);on=d<r['outer_radius_m']+1;s.near_round|=d<r['outer_radius_m']+30
      for k in runs(on,2,2):
        # x east, z south: turning counter-clockwise on the ground
        tw=np.unwrap(np.arctan2(-v[k,1],v[k,0]));t=math.degrees(tw[-1]-tw[0])*side
        if d[k].min()<r['inner_radius_m']-1.5:s.add('roundabout','FAULT',int(k[d[k].argmin()]),f"cuts {r['inner_radius_m']-d[k].min():.0f} m into the middle island")
        elif t<-20:s.add('roundabout','FAULT',int(k[len(k)//2]),f'goes round {abs(t):.0f} degrees the wrong way')
    if R:s.tested.append('roundabouts')
  def on_road(s):
    if s.T is None:s.add('no_test','LOOK',text='No mapped roads in the package (sides.json or map.json), so the line was not compared with the map.');return
    s.tested+=['mapped road','one-way','straightness'];n=min(80,len(s.drive));d,i=s.T.query(s.X,k=n);i=s.drive[i];al=(s.rt[i]*s.H[:,None]).sum(2)
    good=np.where(s.ro[i],al>.7,np.abs(al)>.7);G=np.where(good,d,99).min(1);A=np.where(s.ro[i]&(al<-.7),d,99);wr=A.min(1);s.same=G
    turn=s.uturn();off=(G>s.L['off_road_m'])&~s.near_round&~turn
    if (off&(wr>s.L['off_road_m'])).mean()>.4:
      s.tested=[t for t in s.tested if t not in('mapped road','one-way','straightness')];s.T=None;s.add('no_test','LOOK',text=f'{off.mean()*100:.0f}% of the course has no mapped road under it: the course road is not in this package. Not compared with the map; run again with --osm.');return
    pd=s.Tp.query(s.X)[0] if s.Tp is not None else np.full(len(s.X),99.)
    for r in runs(off,4,3):
      if s.D[r[-1]]-s.D[r[0]]<10:continue
      w=int(r[np.minimum(G[r],50)[:].argmax()]);t=f"{s.D[r[0]]/1000:.2f} to {s.D[r[-1]]/1000:.2f} km"
      if (wr[r]<s.L['off_road_m']).mean()>.5:s.add('one_way','FAULT',w,f"{t}: rides {s.D[r[-1]]-s.D[r[0]]:.0f} m against the arrows",length_m=round(float(s.D[r[-1]]-s.D[r[0]])))
      elif (pd[r]<2.5).mean()>.6:s.add('bike_path','FAULT',w,f"{t}: lies on a path, {min(G[r].max(),50):.1f} m from the road")
      else:s.add('off_road','FAULT',w,f"{t}: up to {'more than 50' if G[r].max()>50 else f'{G[r].max():.1f}'} m from a road running the same way")
  def uturn(s):
    """true turnarounds: the line leaves in the opposite direction, close to where it came"""
    n=len(s.X);i=np.arange(n);m=np.zeros(n,bool);g=max(int(round(45/np.median(np.maximum(np.diff(s.D),.1)))),2);a,b=np.maximum(i-g,0),np.minimum(i+g,n-1)
    m=((s.H[a]*s.H[b]).sum(1)<-.6)&(np.hypot(*(s.X[a]-s.X[b]).T)<45);return np.convolve(m,np.ones(5),'same')>0
  def follows(s,j):
    """the mapped road itself bends like this: the line stays on one road all the way"""
    if s.T is None:return False
    a,b=np.searchsorted(s.D,s.D[j]-65),min(np.searchsorted(s.D,s.D[j]+65),len(s.X)-1);k=np.arange(a,b+1)
    if (s.same[k]>s.L['off_road_m']).any():return False
    n=min(30,len(s.drive));d,i=s.T.query(s.X[k],k=n);i=s.drive[i];al=(s.rt[i]*s.H[k][:,None]).sum(2);q=np.where(np.where(s.ro[i],al>.6,np.abs(al)>.6),d,99).argmin(1);w=s.rw[i[np.arange(len(k)),q]];m=[(s.roads_[x].get('name'),str(s.roads_[x].get('kind')).endswith('_link')) for x in w]
    return m[0]!=m[-1] or all(x==m[0] for x in m)
  def kinks(s):
    """the line turns hard and turns back within about 100 m: a loop, a zigzag or a wrong slip lane"""
    s.tested.append('kinks');X=dens(s.X,5.);H=unit(X,1);n=len(X);w=np.abs(np.arctan2(H[:-1,0]*H[1:,1]-H[:-1,1]*H[1:,0],(H[:-1]*H[1:]).sum(1)));S=np.r_[0,np.cumsum(w)];i=np.arange(12,n-12);t=np.degrees(S[i+11]-S[i-11]);same=(H[i-12]*H[i+12]).sum(1)>.6
    T=cKDTree(s.X)
    for r in runs((t>140)&same,6):
      j=int(T.query(X[i[r[t[r].argmax()]]])[1])
      if not s.near_round[j] and not s.follows(j):s.add('kink','FAULT',j,f'turns {t[r].max():.0f} degrees in all and then goes on as before')
  def swings(s):
    """a straight mapped road joins two points of the line, but the line leaves it in between"""
    if s.T is None:return
    hit={};N=len(s.X)
    for L in(60,100,150,220,300):
      n=round(L/5)
      for a in range(0,N-n,max(n//6,1)):
        b=a+n;A,B=s.X[a],s.X[b];v=B-A;c=np.hypot(*v)
        if c<.9*L or s.same[a]>1.6 or s.same[b]>1.6 or s.near_round[a:b+1].any():continue
        v=v/c;w=s.X[a:b+1]-A;o=np.abs(w[:,0]*v[1]-w[:,1]*v[0]);m=o.max()
        if m<s.L['sideways_m']:continue
        q=A+v*np.arange(0,c,5.)[:,None];d,i=s.T.query(q,k=6);al=(s.rt[s.drive[i]]@v);ok=np.where(np.where(s.ro[s.drive[i]],al>.97,np.abs(al)>.97),d,99).min(1)
        if ok.max()<min(1.3,.4*m):
          j=a+int(o.argmax());hit[j]=max(hit.get(j,0),m)
    m=np.zeros(N,bool);v=np.zeros(N)
    for j,o in hit.items():m[j]=1;v[j]=o
    for r in runs(m,40):j=int(r[v[r].argmax()]);s.add('sideways','FAULT' if v[j]>=3.5 else 'LOOK',j,f'{v[j]:.1f} m off a straight mapped road')
  # heights and tiles
  def tiles(s):
    s.G={};s.trees=0;lay={'g1':(513,1.,.05),'g2':(257,2.,.05),'g8':(65,8.,.05)};n8=s.i.get('near8')
    if n8:lay['n']=(n8['size'],float(n8['step']),n8['height_step'])
    listed=set();bad=0
    for t in s.i.get('tiles') or []:
      k=(t['ix'],t['iz'])
      for f,sz in t['files'].items():
        nm=f"{f}/{k[0]}_{k[1]}.{'json' if f=='b' else 'bin'}";listed.add(nm)
        if not s.p.has(nm):s.add('files','FAULT',text='missing '+nm);continue
        if s.p.size(nm)!=sz:s.add('files','FAULT',text=f'{nm} has {s.p.size(nm)} bytes, the index says {sz}');continue
        if f in lay:
          N,st,q=lay[f]
          try:s.G.setdefault(f,{})[k]=grid(gzip.decompress(s.p.raw(nm)),N,N,q)[0]+(s.i.get('tile_base') or s.i.get('height_base') or 0 if f!='n' else 0)
          except Exception as e:bad+=1;s.add('files','FAULT',text=f'{nm} cannot be read: {e}')
    s.lay=lay
    for f in lay:
      extra=[n for n in s.p.f if n.startswith(f+'/') and n not in listed]
      if extra:s.add('files','LOOK',text=f'{len(extra)} files in {f}/ are not in the index')
    if s.G:s.tested+=['tiles','seams']
    S=s.L['seam_m']
    for f,D in s.G.items():
      worst=(0,None);step=lay[f][2]
      for (a,b),h in D.items():
        for q,u,v in(((a+1,b),h[:,-1],0),((a,b+1),h[-1],1)):
          if q in D:
            w=D[q][:,0] if v==0 else D[q][0];e=np.abs(u-w)
            if np.isfinite(e).any() and np.nanmax(e)>worst[0]:worst=(float(np.nanmax(e)),q)
      if worst[0]>max(S,step*.5):s.add('seam','FAULT' if worst[0]>2*step else 'LOOK',xz=np.array(worst[1])*512.,text=f'{f}: {worst[0]:.2f} m step between neighbouring tiles')
    if 'g1' in s.G and 'g2' in s.G:
      e=max((float(np.nanmax(np.abs(h[::2,::2]-s.G['g2'][k]))) for k,h in s.G['g1'].items() if k in s.G['g2'] and np.isfinite(h[::2,::2]-s.G['g2'][k]).any()),default=0)
      if e>.06:s.add('seam','FAULT',text=f'the 1 m and 2 m ground differ by up to {e:.2f} m')
  def at(s,P,f):
    N,st,_=s.lay[f];o=np.full(len(P),np.nan);k=np.floor(P/512).astype(int)
    for t in {tuple(a) for a in k}:
      h=s.G.get(f,{}).get(t)
      if h is None:continue
      m=(k==t).all(1);c=(P[m,0]-t[0]*512)/st;r=(P[m,1]-t[1]*512)/st;c0=np.minimum(c.astype(int),N-2);r0=np.minimum(r.astype(int),N-2);a,b=c-c0,r-r0
      o[m]=(h[r0,c0]*(1-a)+h[r0,c0+1]*a)*(1-b)+(h[r0+1,c0]*(1-a)+h[r0+1,c0+1]*a)*b
    return o
  def heights(s):
    f='g1' if 'g1' in s.G else None;z=s.P[:,2]
    if f:
      s.tested+=['road on the ground','banks'];g=s.at(s.X,f);nog=~np.isfinite(g)
      if s.foreign:z=s.P[:,2]=g
      for r in runs(nog,2):s.add('ground','FAULT',int(r[0]),f'{len(r)} points have no 1 m ground')
      if not s.foreign:
        e=z-g;bad=np.isfinite(e)&(np.abs(e)>s.L['ground_m'])&~s.br
        for r in runs(bad,3):j=int(r[np.abs(e[r]).argmax()]);s.add('ground','FAULT',j,f"{abs(e[j]):.1f} m {'above' if e[j]>0 else 'under'} the ground, no bridge listed")
      nr=np.c_[-s.H[:,1],s.H[:,0]];hi=np.max([s.at(s.X+nr*o,f)-z for o in(-2.,2.)],0);bk=np.isfinite(hi)&(hi>s.L['bank_m'])&~s.br
      for r in runs(bk,4,2):j=int(r[hi[r].argmax()]);s.add('bank','FAULT' if hi[j]>1.5 else 'LOOK',j,f'ground {hi[j]:.1f} m higher 2 m beside the line')
      s.surface(f,nr)
      if s.i.get('ground_from')!='model':s.asphalt(f)
    elif s.foreign:s.add('no_test','LOOK',text='No 1 m ground in the package: heights of the .gpx were not tested.');return
    else:
      p=s.p.js('profiles.json')
      if p:
        s.tested.append('road in the profiles');q=np.array([a['centre'] for a in p['profiles']],float);d,i=cKDTree(q[:,:2]).query(s.X);dh=np.abs(q[i,2]-z);bad=(d<3)&(dh>.5+.3*d)
        for r in runs(bad,3):j=int(r[dh[r].argmax()]);s.add('ground','FAULT',j,f'{dh[j]:.1f} m between the line and its profile')
        w=[max((h for a,h in (tuple(v[:2]) for v in b[k][:1])),default=0) for b in p['profiles'] for k in('left','right') if b.get(k)]
        if w and max(np.abs(w))>.7:s.add('bank','LOOK',text=f'a profile starts {max(np.abs(w)):.1f} m off the road height at the road edge')
    s.tested.append('height steps');ds=np.maximum(np.diff(s.D),.5);G=np.diff(z)/ds*100;G=np.where(np.isfinite(G),G,0);q=np.abs(G);n=s.br[1:]|s.br[:-1];ch=np.abs(np.diff(G,prepend=G[:1]))
    if s.foreign and s.T is not None:   # a bare line has no bridge list: use the map's bridges
      B=[dens(r['line'],3.) for r in s.roads_ if r.get('bridge') and r.get('kind') in DRIVE and len(r['line'])>1];B=[b for b in B if len(b)]
      if B:o=cKDTree(np.vstack(B)).query(s.X)[0]<12;o=np.convolve(o,np.ones(9),'same')>0;s.br|=o;n=o[1:]|o[:-1];q=np.where(n,0,q);ch=np.where(n,0,ch)
    bad=(q>s.L['grade_fault']);spike=(ch>s.L['grade_break'])&(q>8);look=(q>s.L['grade_look'])
    seen=np.zeros(len(G),bool)
    for m,l,why in((bad|spike,'FAULT','step'),(look,'LOOK','steep')):
      for r in runs(m&~seen,6):
        j=int(r[q[r].argmax()]);seen[max(j-12,0):j+13]=1;s.add('grade',l,j,f"{G[j]:+.0f}% over {ds[j]:.0f} m"+(', the slope breaks suddenly' if spike[r].any() else ''),grade=round(float(G[j]),1))
    s.climb=float(np.clip(np.diff(np.convolve(np.pad(z,5,'edge'),np.ones(11)/11,'valid')),0,None).sum()) if np.isfinite(z).all() else None
  def surface(s,f,nr):
    """a road is level from side to side: the ground 2.5 m either way should lie on one straight line"""
    o=np.arange(-10.,10.01,.5);A=np.stack([s.at(s.X+nr*a,f) for a in o],1);w=5;k=np.arange(-w,w+1)*.5;B=np.c_[k,np.ones(len(k))];Q=np.eye(len(k))-B@np.linalg.pinv(B);C=np.full((len(s.X),len(o)-2*w),np.nan)
    P_=np.linalg.pinv(B)[0]   # cross slope over 9% counts as uneven too: a ditch side can be smooth
    for j in range(C.shape[1]):q=A[:,j:j+2*w+1];C[:,j]=np.sqrt(((q@Q)**2).mean(1))+1.6*np.clip(np.abs(q@P_)-.09,0,None)
    # average over about 45 m along the road, so parked cars and noise do not count
    m=np.isfinite(C);K_=np.ones(9);S=np.stack([np.convolve(np.where(m[:,j],C[:,j],0),K_,'same')/np.maximum(np.convolve(m[:,j],K_,'same'),1) for j in range(C.shape[1])],1);S[~m]=np.nan
    c=C.shape[1]//2;here=S[:,c];d=o[w:-w];s.rough=here;best=np.where(np.isfinite(S),S,9);b=best.argmin(1);off=d[b];bad=(here>s.L['rough_m'])&(best.min(1)<.5*here)&(np.abs(off)>=1.5)&~s.br;s.tested.append('road surface')
    for r in runs(bad,8,4):
      if s.D[r[-1]]-s.D[r[0]]<25:continue
      j=int(r[here[r].argmax()]);v=float(np.median(off[r]));s.add('surface','FAULT' if here[r].max()>1.6*s.L['rough_m'] and abs(v)>=2 else 'LOOK',j,f"{s.D[r[0]]/1000:.2f} to {s.D[r[-1]]/1000:.2f} km: uneven ground under the line, level road about {abs(v):.1f} m to the {'right' if v>0 else 'left'}",length_m=round(float(s.D[r[-1]]-s.D[r[0]])))
  def asphalt(s,f):
    """asphalt is far smoother than grass or gravel. Finds the smooth strip across the road and says how far the line is from its middle.
    s.pave: metres from the line to the middle of the asphalt, positive to the right, NaN where it cannot be seen"""
    X=dens(s.X,1.);w=7;k=np.exp(-.5*(np.arange(-w,w+1)/2.5)**2);k/=k.sum();sm=lambda v:np.convolve(np.pad(v,w,mode='edge'),k,'valid');X=np.c_[sm(X[:,0]),sm(X[:,1])];h=unit(X,3);r=np.c_[-h[:,1],h[:,0]];o=np.arange(-12.,12.01,.5);n=len(X);s.pave=np.full(len(s.X),np.nan)
    if n<120:return
    c1=lambda v,m:np.convolve(np.pad(v,m//2,mode='edge'),np.ones(m)/m,'valid');T=[];Zs=[]
    for a in o:z=s.at(X+r*a,f);Zs.append(z);q=np.where(np.isfinite(z),z,np.nanmedian(z) if np.isfinite(z).any() else 0);T.append(c1(np.minimum(np.abs(q-sm(q)),.04),41))
    T=np.stack(T,1)*1000;T=(np.pad(T,((0,0),(1,1)),mode='edge')[:,2:]+T+np.pad(T,((0,0),(1,1)),mode='edge')[:,:-2])/3;at=np.minimum(np.round(s.D-s.D[0]).astype(int),n-1);T=T[at];Z=np.stack(Zs,1)[at];sl=np.abs(np.gradient(Z,.5,axis=1));lev=np.min(T[:,np.abs(o)<=9],1);good=(T<np.maximum(1.9*lev,lev+2.5)[:,None])&(sl<.14);s.pave_w=np.full(len(s.X),np.nan);s.on_smooth=(good[:,np.abs(o)<=3].mean(1)>.8)&(good.mean(1)<.93)
    for j in range(len(s.X)):
      best=None;g=np.flatnonzero(np.diff(np.r_[0,good[j].astype(int),0]))
      for a,b in zip(g[::2],g[1::2]):
        a,b=o[a],o[b-1];d=max(a,-b,0)
        if 5<=b-a<=16 and a>o[1] and b<o[-2] and (best is None or d<best[0]):best=(d,(a+b)/2,b-a)
      if best:s.pave[j]=best[1];s.pave_w[j]=best[2]
    s.tested.append('asphalt');v=np.array([np.nanmedian(s.pave[max(0,j-6):j+7]) if np.isfinite(s.pave[max(0,j-6):j+7]).sum()>=8 else np.nan for j in range(len(s.X))]);s.pave_s=v
    with np.errstate(invalid='ignore'):bad=(np.abs(v)>s.L['asphalt_m'])&~s.br
    for q in runs(bad,4,6):
      if s.D[q[-1]]-s.D[q[0]]<40:continue
      j=int(q[np.nanargmax(np.abs(v[q]))]);m=float(np.nanmedian(v[q]));s.add('asphalt','FAULT' if abs(m)>1.6*s.L['asphalt_m'] else 'LOOK',j,f"{s.D[q[0]]/1000:.2f} to {s.D[q[-1]]/1000:.2f} km: the middle of the asphalt is about {abs(m):.1f} m to the {'right' if m>0 else 'left'}",length_m=round(float(s.D[q[-1]]-s.D[q[0]])))
  def map_or_scan(s):
    """map and line disagree by a few metres: when the asphalt in the scan lies under the line, the map is the one that is off"""
    if not hasattr(s,'pave_s'):return
    for f in s.found:
      if f['check'] in('off_road','sideways') and f['level']!='ACCEPTED' and 'km' in f:
        j=int(np.abs(s.D/1000-f['km']).argmin());v=s.pave_s[max(0,j-8):j+9];g=np.isfinite(v)
        ok=g.mean()>.6 and np.median(np.abs(v[g]))<1.5 or f['check']=='off_road' and s.on_smooth[max(0,j-8):j+9].mean()>.7
        if ok and (f['check']=='sideways' or s.same[j]<9):f['level']='ACCEPTED';f['why']='the asphalt in the scan is under the line, so the map is off here'
  def water(s):
    W=[];m=s.p.js('map.json') or {};lv={}
    for w in s.i.get('water') or []:W.append((w.get('name'),w['outline'],w.get('holes') or []))
    for w in m.get('lakes') or []:W.append((w.get('name'),w['outline'],[]))
    if not W and s.i.get('water') is None and 'lakes' not in m:return
    s.tested.append('water');B=[r for r in s.roads_ if r.get('kind') in MAIN and not r.get('bridge') and not r.get('tunnel')] if s.T is not None else []
    bp=[dens(r['line'],3.) for r in s.roads_ if r.get('bridge') and len(r['line'])>1];BT=cKDTree(np.vstack([b for b in bp if len(b)])) if any(len(b) for b in bp) else None
    rq=[dens(r['line'],3.) for r in B];RP=np.vstack([r for r in rq if len(r)]) if any(len(r) for r in rq) else np.zeros((0,2));cb=s.X[s.br];CB=cKDTree(cb) if len(cb) else None
    for nm,o,hs in W:
      f=inside(o,s.X)&~s.br
      for h in hs:f&=~inside(h,s.X)
      if BT is not None and f.any():f&=BT.query(s.X)[0]>20
      for r in runs(f,3):s.add('water_course','FAULT',int(r[0]),f"{nm or 'unnamed water'} covers {len(r)} points of the course")
      if len(RP):
        g=inside(o,RP)
        for h in hs:g&=~inside(h,RP)
        q=RP[g]
        if len(q) and BT is not None:q=q[BT.query(q)[0]>25]
        if len(q) and CB is not None:q=q[CB.query(q)[0]>25]
        if len(q)*3>s.L['water_on_road_m']:
          d=cKDTree(s.X).query(q);k=d[0].argmin();s.add('water_road','FAULT' if d[0].min()<60 else 'LOOK',xz=q[k],text=f"{nm or 'unnamed water'} covers about {len(q)*3} m of road, {d[0].min():.0f} m from the course",near_km=round(s.D[d[1][k]]/1000,2))
  def rest(s):
    d=np.diff(s.D);s.tested+=['spacing','credits','size','check points']
    if d.max()>s.L['point_gap_m']:j=int(d.argmax());s.add('spacing','FAULT',j,f'{d.max():.0f} m between two points')
    if (d<.2).any():s.add('spacing','LOOK',int(d.argmin()),f'{int((d<.2).sum())} points lie on top of their neighbour')
    if not np.isfinite(s.P[:,2]).all() and not s.foreign:s.add('spacing','FAULT',text='heights missing in the course')
    if s.g.err is not None and s.g.err>1.5:s.add('position','FAULT',text=f'the check points disagree with each other by {s.g.err:.1f} m')
    km=s.D[-1]/1000;t=s.L['length_km']
    if t and abs(km-t)>s.L['length_tolerance_km']:s.add('length','FAULT',text=f'{km:.2f} km, wanted {t:g}')
    tot=sum(s.p.size(n) for n in s.p.f)/1e6;s.mb=tot
    if tot>s.L['unpacked_mb']:s.add('size','LOOK',text=f"{tot:.0f} MB unpacked, limit {s.L['unpacked_mb']:g}")
    # what a ride weighs once packed: the .json files squeeze to about a quarter, the .bin files are packed already
    import zlib
    pk=sum(len(zlib.compress(s.p.raw(n),6)) if n.endswith(('.json','.gpx')) else s.p.size(n) for n in s.p.f)/1e6
    if pk>s.L['package_mb']:s.add('size','LOOK',text=f"the package is {pk:.1f} MB packed, limit {s.L['package_mb']:g}")
    if len(s.P)>s.L['points']:s.add('size','LOOK',text=f"{len(s.P)} points in the course, limit {s.L['points']:g}")
    T={}
    for t in s.i.get('tiles') or []:
      f=f"t/{t['ix']}_{t['iz']}.bin"
      if f in s.p.f:
        try:T[f]=int.from_bytes(gzip.decompress(s.p.raw(f))[:4],'little')
        except Exception:s.add('files','FAULT',text=f'{f} cannot be read')
    if T:
      s.tested.append('trees');n=sum(T.values());m=max(T,key=T.get)
      if n>s.L['trees']:s.add('size','LOOK',text=f"{n} trees, limit {s.L['trees']:g}")
      if T[m]>s.L['trees_per_tile']:s.add('size','LOOK',text=f"{m} has {T[m]} trees, limit {s.L['trees_per_tile']:g}; {sum(v>s.L['trees_per_tile'] for v in T.values())} squares are over it")
      s.weight=f"{pk:.1f} MB packed, {n} trees, at most {T[m]} in a square"
    b=[n for n in s.p.f if s.p.size(n)>s.L['file_kb']*1000]
    for n in b:s.add('size','LOOK',text=f'{n} is {s.p.size(n)/1e6:.1f} MB')
    txt=json.dumps(s.i.get('credits') or [],ensure_ascii=False)+' '.join(s.p.raw(n).decode('utf8','replace') for n in s.p.f if re.search(r'credit',n,re.I));src=json.dumps(s.i,ensure_ascii=False)
    for n in s.p.f:
      if n.endswith('.json') and '/' not in n and n!='index.json':
        for q in re.findall(r'"(?:source|sources|credit|note|licence|sources_note)":\s*("(?:[^"\\]|\\.)*"|\[[^\]]*\])',s.p.raw(n).decode('utf8','replace')[:4000000]):src+=q[:600]
    need=[(r'openstreetmap',r'openstreetmap','OpenStreetMap contributors, ODbL'),(r'open government licence|HRDEM',r'open government licence','Open Government Licence - Canada'),(r'sentinel|copernicus',r'copernicus','Copernicus (Sentinel or WorldDEM)'),(r'AW3D30',r'jaxa','JAXA, AW3D30'),(r'worldcover',r'worldcover','ESA WorldCover'),(r'mapillary',r'mapillary','Mapillary contributors, CC BY-SA'),(r'youtube\.com|geodee',r'youtube|geodee','the maker of the video')]
    if not txt.strip('[] '):s.add('credits','FAULT',text='no credits in index.json and no credits file')
    else:
      for a,b,w in need:
        if re.search(a,src,re.I) and not re.search(b,txt,re.I):s.add('credits','FAULT',text='used but not credited: '+w)
    ph=s.p.js('photos.json');ph=ph if isinstance(ph,list) else (ph or {}).get('photos',[]);u=[p.get('id') for p in ph if not (p.get('author') or p.get('by')) or not p.get('licence')]
    if u:s.add('credits','LOOK',text=f'{len(u)} photos without author or licence, first {u[0]}')
  def run(s):
    s.roads();s.rounds();s.on_road();s.kinks();s.swings();s.tiles();s.heights();s.map_or_scan();s.water();s.rest();o={'FAULT':0,'LOOK':1,'ACCEPTED':2};s.found.sort(key=lambda f:(o[f['level']],f.get('km',f.get('near_km',1e9))));return s
  def built(s,docs):
    """what a rider downloads for this ride"""
    r=s.i.get('ride');f=[f'{r}.json',f'{r}-map.json',f'{r}-scan.bin'];n=[os.path.getsize(os.path.join(docs,a))/1e6 for a in f if os.path.exists(os.path.join(docs,a))];s.tested.append('download')
    if len(n)<3:s.add('files','FAULT',text=f'the finished ride is not complete in {docs}')
    if sum(n)>s.L['download_mb']:s.add('size','FAULT',text=f"the ride is a download of {sum(n):.1f} MB, limit {s.L['download_mb']:g}: "+', '.join(f'{a} {v:.1f}' for a,v in zip(f,n)))
    s.weight=(getattr(s,'weight','')+', ' if getattr(s,'weight','') else '')+f'download {sum(n):.1f} MB'
  def report(s,most=25):
    n=lambda l:sum(f['level']==l for f in s.found);O=[f"{s.i.get('ride')}: {s.D[-1]/1000:.2f} km, {len(s.P)} points, {s.mb:.1f} MB unpacked{', '+s.weight if getattr(s,'weight','') else ''}. {n('FAULT')} faults, {n('LOOK')} to look at, {n('ACCEPTED')} accepted.",'Tested: '+', '.join(s.tested)+'.']
    cnt={}
    for f in s.found:
      cnt[f['check'],f['level']]=k=cnt.get((f['check'],f['level']),0)+1
      if k>most:continue
      p=f"km {f['km']:.2f}" if 'km' in f else f"near km {f['near_km']:.2f}" if 'near_km' in f else ''
      O.append(f"  {f['level']:8} {NAME[f['check']]}{' | '+p if p else ''} | {f['text']}"+(f" | {f['lat']}, {f['lon']}" if 'lat' in f else '')+(f" | {f['why']}" if f.get('why') else ''))
    O+=[f'  ... and {n-most} more: {NAME[c]} ({l})' for (c,l),n in cnt.items() if n>most]
    return '\n'.join(O)
def main():
  a=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter);a.add_argument('package',nargs='+');a.add_argument('--gpx');a.add_argument('--osm');a.add_argument('--ride');a.add_argument('--json');a.add_argument('--built',metavar='DOCS',help='folder with the finished <ride>.json, -map.json and -scan.bin: checks the download');a.add_argument('--all',action='store_true');q=a.parse_args()
  try:c=Check(q.package,q.gpx,json.load(open(q.ride,encoding='utf-8')) if q.ride else None,q.osm).run()
  except (OSError,KeyError,ValueError) as e:print('Could not run:',type(e).__name__,e);sys.exit(2)
  if q.built:c.built(q.built)
  sys.stdout.reconfigure(encoding='utf-8');print(c.report(10**9 if q.all else 25))
  if q.json:json.dump(dict(ride=c.i.get('ride'),km=round(c.D[-1]/1000,3),tested=c.tested,found=c.found),open(q.json,'w',encoding='utf-8'),indent=1,ensure_ascii=False)
  sys.exit(1 if any(f['level']=='FAULT' for f in c.found) else 0)
if __name__=='__main__':main()
