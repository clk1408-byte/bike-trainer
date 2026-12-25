from osm import *
import json
from shapely.geometry import LineString,box
C=np.array(json.load(open(OUT_+f'scan/{RIDE}/course.json'))['points'],float)[:,:2]
B=LineString(C[::4]).buffer(2000);near=LineString(C[::4]).buffer(590);o=[];ends=[C[0],C[-1]]
for i,(q,t) in W.items():
  h=t.get('highway','')
  if h not in('motorway','motorway_link','trunk','trunk_link','primary','primary_link','secondary','secondary_link','tertiary','tertiary_link','unclassified','residential') :continue
  if t.get('tunnel','no')!='no':continue
  P=wxz(i)
  if len(P)<2:continue
  if t.get('oneway')=='-1':P=P[::-1]
  g=LineString(P)
  if h in('residential','unclassified','tertiary_link') and t.get('lanes','2')<'3':continue
  g=g.intersection(B)
  for s in ([g] if g.geom_type=='LineString' else getattr(g,'geoms',[])):
    if s.geom_type!='LineString' or s.length<5 or s.within(near):continue
    s=s.simplify(.4);o.append(dict(id='w'+i,kind=h,name=t.get('name'),ref=t.get('ref'),oneway=t.get('oneway') in('yes','-1'),lanes=int(t['lanes']) if t.get('lanes','').isdigit() else None,surface=t.get('surface'),bridge=t.get('bridge','no')!='no',layer=int(t.get('layer') or 0),line=[[round(float(a),1),round(float(b),1)] for a,b in s.coords]))
json.dump(dict(ride=RIDE,note='OpenStreetMap roads out to 2 km from the course, for the distance. x and z of this ride. One-way lines run in the direction of travel. Whole lines, so the first 600 m repeats sides.json (same id). Heights: drape on the ground files, except where bridge is true.',credit='(c) OpenStreetMap contributors, ODbL',lines=o),open(OUT_+f'{RIDE}-roads-2km.json','w'),separators=(',',':'),ensure_ascii=False)
print(RIDE,'roads to 2 km',len(o))
