import glob,re,numpy as np,pyproj,rasterio
from scipy import ndimage as nd
import os
import json,sys
# everything about the ride comes from its settings file and three folders, set by make_package.py
SET=json.load(open(os.environ['RIDE_JSON'],encoding='utf-8'));RIDE=SET['ride'];BUILD=SET.get('build') or {}
D=os.path.join(os.environ['RIDE_DATA'],'');WORK=os.path.join(os.environ['RIDE_WORK'],'');OUT_=os.path.join(os.environ['RIDE_OUT'],'')
MAP=os.path.join(D,'map')
def _points():
  """lat, lon of the ride: the app's own line (line.file beside the settings) when there is one, otherwise the .gpx"""
  f=os.path.join(os.path.dirname(os.path.abspath(os.environ['RIDE_JSON'])),SET['line'].get('file') or '')
  if os.path.isfile(f):return [tuple(map(float,p[:2])) for p in json.load(open(f,encoding='utf-8'))['points']]
  o=[]
  for m in re.findall(r'<(?:trkpt|rtept)\b([^>]*)>',open(os.path.join(D,SET['line']['gpx']),encoding='utf-8').read()):
    a=re.search(r'\blat=["\']([-\d.]+)',m);b=re.search(r'\blon=["\']([-\d.]+)',m)
    if a and b:o.append((float(a[1]),float(b[1])))
  return o
PTS=_points()
_lon=PTS[0][1];ZONE=int((_lon+180)//6)+1
EPSG={7:3154,8:3155,9:3156,10:3157,11:2955,12:2956,13:2957,14:3158,15:3159,16:3160,17:2958,18:2959,19:2960,20:2961,21:2962,22:3761}[ZONE]
G2N=pyproj.transformer.TransformerGroup('EPSG:4326',f'EPSG:{EPSG}',always_xy=True).transformers[0]
U2L=pyproj.Transformer.from_crs(f'EPSG:{EPSG}','EPSG:3979',always_xy=True)
_e,_n=G2N.transform(PTS[0][1],PTS[0][0]);E0=int(_e//512*512);N0=int(_n//512*512)+512
if SET.get('origin'):E0,N0=SET['origin']['E0'],SET['origin']['N0']   # keeps old positions valid when a line starts elsewhere
def ll2xz(lon,lat):
  e,n=G2N.transform(lon,lat);return np.asarray(e)-E0,N0-np.asarray(n)
def xz2ll(x,z):return G2N.transform(np.asarray(x)+E0,N0-np.asarray(z),direction='INVERSE')
fs={}
for p in glob.glob(D+'scan1m/*.tif'):
  a,b=map(int,re.findall(r'h_(-?\d+)_(-?\d+)',p)[0]);fs[a,b]=p
X0=min(a for a,b in fs);X1=max(a for a,b in fs)+500;Y0=min(b for a,b in fs);Y1=max(b for a,b in fs)+500
def mosaic(xa,xb,ya,yb):
  """1 m EPSG:3979 window -> ground, above (nan = none), and lambert x of col 0, y of row 0 (cell centres)"""
  xa,ya=int(np.floor(xa)),int(np.floor(ya));xb,yb=int(np.ceil(xb)),int(np.ceil(yb))
  g=np.full((yb-ya,xb-xa),np.nan,'f4');h=g.copy()
  for (a,b),p in fs.items():
    if a>=xb or a+500<=xa or b>=yb or b+500<=ya:continue
    with rasterio.open(p) as f:v=f.read();base=float(f.tags()['ground_base_m'])
    G=np.where(v[0]==65535,np.nan,v[0]/100+base);H=np.where(v[1]==65535,np.nan,v[1]/10)
    r=yb-(b+500);c=a-xa;R0,R1,C0,C1=max(r,0),min(r+500,g.shape[0]),max(c,0),min(c+500,g.shape[1])
    g[R0:R1,C0:C1]=G[R0-r:R1-r,C0-c:C1-c];h[R0:R1,C0:C1]=H[R0-r:R1-r,C0-c:C1-c]
  return g,h,xa+.5,yb-.5
def samp(a,r,c,order=1):
  """bilinear; nan where any contributing cell is nan"""
  m=np.isnan(a);v=nd.map_coordinates(np.where(m,0,a),[r,c],order=order,mode='constant',cval=0)
  w=nd.map_coordinates(m.astype('f4'),[r,c],order=1,mode='constant',cval=1);return np.where(w>1e-3,np.nan,v)
class Fine:
  def __init__(s,x0,x1,z0,z1,m=8):
    xs,zs=np.meshgrid(np.linspace(x0,x1,9),np.linspace(z0,z1,9));l,t=U2L.transform(xs+E0,N0-zs)
    s.g,s.h,s.lx,s.ly=mosaic(l.min()-m,l.max()+m,t.min()-m,t.max()+m)
  def at(s,x,z,layer='g'):
    l,t=U2L.transform(np.asarray(x)+E0,N0-np.asarray(z));return samp(getattr(s,layer),s.ly-t,l-s.lx)
class Coarse:
  def __init__(s,name):
    with rasterio.open(D+name) as f:v=f.read(1);t=f.transform
    s.a=np.where(v==65535,np.nan,(v-2000.)/20).astype('f4');s.t=t
  def at(s,x,z):
    l,t=U2L.transform(np.asarray(x)+E0,N0-np.asarray(z));return samp(s.a,(s.t.f-t)/-s.t.e-.5,(l-s.t.c)/s.t.a-.5)
def gpx():
  p=[(b,a) for a,b in PTS]
  return ll2xz(*map(np.array,zip(*p)))
def shade(z,s=1):
  gy,gx=np.gradient(z,1/s);v=(1-gx*.7+gy*.7)/np.sqrt(1+gx**2+gy**2);return np.clip(np.nan_to_num(v)*120,0,255).astype('uint8')
