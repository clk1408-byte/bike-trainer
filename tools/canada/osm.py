from src import *
import xml.etree.ElementTree as ET
nodes={};W={};REL={};NT={}
for p in glob.glob(MAP+'/*.osm'):
  r=ET.parse(p).getroot()
  for n in r.iter('node'):nodes[n.get('id')]=(float(n.get('lon')),float(n.get('lat')))
  for n in r.iter('node'):
    t={x.get('k'):x.get('v') for x in n.findall('tag')}
    if t:NT[n.get('id')]=t
  for q in r.iter('relation'):REL.setdefault(q.get('id'),({t.get('k'):t.get('v') for t in q.findall('tag')},[(m.get('ref'),m.get('role')) for m in q.findall('member') if m.get('type')=='way']))
  for w in r.iter('way'):W[w.get('id')]=([q.get('ref') for q in w.findall('nd')],{t.get('k'):t.get('v') for t in w.findall('tag')})
def wxz(i):
  X,Z=ll2xz(*zip(*[nodes[j] for j in W[i][0] if j in nodes]));return np.c_[X,Z]
