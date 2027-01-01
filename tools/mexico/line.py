"""Moves the route from Reforma's side lanes, where the GPX runs, to the central lanes that close on Sundays.
python3 tools/mexico/line.py ROUTE.gpx OSM_CACHE_DIR DRAFT_TOOLS_DIR OUT.gpx
OSM_CACHE_DIR and DRAFT_TOOLS_DIR come from the private draft tool, after one run of it on ROUTE.gpx."""
import glob, re, sys, xml.etree.ElementTree as ET
import numpy as np
SRC, CACHE, DRAFT, OUT = sys.argv[1:5]
sys.path.insert(0, DRAFT); import geo
nodes, ways = {}, {}
for f in glob.glob(CACHE + '/*'):
    if b'<osm' not in open(f, 'rb').read(200): continue
    r = ET.parse(f).getroot()
    for n in r.findall('node'): nodes[n.get('id')] = (float(n.get('lat')), float(n.get('lon')))
    for w in r.findall('way'): ways[w.get('id')] = ([n.get('ref') for n in w.findall('nd')], {t.get('k'): t.get('v') for t in w.findall('tag')})
G = [tuple(map(float, m)) for m in re.findall(r'lat="([-\d.]+)"\s+lon="([-\d.]+)"', open(SRC).read())]
F=geo.Frame(*G[0])
def xz(q): return F.xz(np.array([a for a,b in q]),np.array([b for a,b in q]))
P=xz(G); D=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]
s=np.arange(0,D[-1],8.0); P=np.c_[np.interp(s,D,P[:,0]),np.interp(s,D,P[:,1])]
segs=[]
for k,(refs,t) in ways.items():
    if t.get('highway') not in('primary','secondary') or 'Reforma' not in t.get('name','') : continue
    q=xz([nodes[r] for r in refs if r in nodes])
    ow=t.get('oneway') in('yes',) or t.get('junction') in('roundabout','circular')
    for a,b in zip(q,q[1:]): segs.append((a,b,ow))
A=np.array([a for a,b,o in segs]);B=np.array([b for a,b,o in segs]);O=np.array([o for a,b,o in segs]);V=B-A;L=(V**2).sum(1)+1e-9
off=np.zeros_like(P);hit=np.zeros(len(P),bool)
for i,p in enumerate(P):
    d=P[min(i+3,len(P)-1)]-P[max(i-3,0)];d=d/(np.linalg.norm(d)+1e-9)
    u=np.clip(((p-A)*V).sum(1)/L,0,1);Q=A+V*u[:,None];dist=np.hypot(*(Q-p).T)
    cos=(V@d)/np.sqrt(L);cos=np.where(O,cos,np.abs(cos))
    ok=(dist<40)&(cos>.75)
    if ok.any():
        j=np.where(ok)[0][np.argmin(dist[ok])];off[i]=Q[j]-p;hit[i]=True
# drop short spells, then ease in and out
from scipy.ndimage import uniform_filter1d,binary_opening,binary_closing
h=binary_opening(binary_closing(hit,iterations=6),iterations=4)
w=h&hit
idx=np.arange(len(P))
for c in(0,1):
    v=np.where(h,np.interp(idx,idx[w],off[w,c]) if w.any() else 0,0); off[:,c]=uniform_filter1d(v,9)
Q=P+off
print('snapped km',h.sum()*8/1000,'of',D[-1]/1000,'median shift',np.median(np.hypot(*off[h].T)))
lat,lon=[],[]
# back to degrees by a local linear fit
g=np.array(G);X=xz(G);M=np.c_[X,np.ones(len(X))];ca=np.linalg.lstsq(M,g,rcond=None)[0]
R=np.c_[Q,np.ones(len(Q))]@ca
open(OUT,'w').write('<?xml version="1.0"?><gpx version="1.1" creator="x"><trk><trkseg>'+''.join('<trkpt lat="%.7f" lon="%.7f"/>'%tuple(p) for p in R)+'</trkseg></trk></gpx>')
