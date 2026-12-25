"""Self-test of check_course.py: a small made-up ride, then one fault at a time.  python test_check_course.py"""
import contextlib,copy,gzip,io,json,os,tempfile
import sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools"))
import numpy as np
import check_course as K
N=60
def pack(h,step):
  h=np.round(h/step).astype(int);d=np.diff(np.diff(np.pad(h,((1,0),(1,0))),axis=0),axis=1)&0xffff
  return gzip.compress((d&255).astype('u1').tobytes()+(d>>8).astype('u1').tobytes()+np.zeros((h.size+7)//8,'u1').tobytes(),mtime=0)
def ride():
  """1.2 km straight east along z=256, a side street, a bridge-free gentle slope"""
  x=np.arange(20.,1000,5);ground=lambda X,Z:100+X*.01
  pts=[[float(a),256.,round(float(ground(a,0)),2)] for a in x]
  idx=dict(format='GPX Ride World scan data',version=1,ride='test',origin=dict(E0=435200,N0=5040128),crs='EPSG:2959, NAD83(CSRS) / UTM zone 18N',check_points=[],tiles=[],water=[],credits=['(c) OpenStreetMap contributors, ODbL'],sources=[dict(what='roads',owner='OpenStreetMap contributors')])
  road=lambda i,l,**k:dict(id=i,name=k.pop('name','Main'),kind=k.pop('kind','secondary'),oneway=False,bridge=False,tunnel=False,line=l,**k)
  return dict(index=idx,course=dict(points=pts,bridges=[],overpasses=[]),sides=dict(lines=[road('a',[[0,256],[1024,256]]),road('b',[[500,256],[500,500]],name='Side')]),ground=ground,rise=None,json={})
def save(r,d):
  for a in(0,1):
    Z,X=np.mgrid[0:513,0:513].astype(float);h=r['ground'](X+a*512,Z)
    if r['rise']:h=r['rise'](h,X+a*512,Z)
    b=pack(h,.05);os.makedirs(d+'/g1',exist_ok=True);open(f'{d}/g1/{a}_0.bin','wb').write(b);r['index']['tiles'].append(dict(ix=a,iz=0,files=dict(g1=len(b))))
  for n in('index','course','sides'):json.dump(r[n],open(f'{d}/{n}.json','w'))
  for n,v in r['json'].items():json.dump(v,open(f'{d}/{n}','w'))
def go(change=None,ride_file=None,after=None):
  r=ride()
  if change:change(r)
  with tempfile.TemporaryDirectory() as d:
    save(r,d)
    if after:after(d)
    c=K.Check([d],ride=ride_file).run();c.report();return {f['check'] for f in c.found if f['level']=='FAULT'},c
def move(a,b,dz):
  def f(r):
    for p in r['course']['points']:
      if a<=p[0]<=b:p[1]+=dz
  return f
def bump(r):
  for p in r['course']['points']:
    if 400<p[0]<500:p[1]+=4*np.sin((p[0]-400)/100*np.pi)**2
def oneway(r):r['sides']['lines'][0].update(line=[[1024,256],[0,256]],oneway=True)
def path(r):move(300,500,8)(r);r['sides']['lines'].append(dict(id='p',name=None,kind='cycleway',oneway=False,bridge=False,tunnel=False,line=[[280,264],[520,264]]))
def step(r):
  for p in r['course']['points']:
    if p[0]>600:p[2]+=2
def lift(r):r['rise']=lambda h,X,Z:h+np.where((X>600)&(X<650),1.2,0)
def bank(r):r['rise']=lambda h,X,Z:h+np.where((X>600)&(X<650)&(Z>257.5),3,0)
def lake(r):r['index']['water']=[dict(name='Pond',height=100,outline=[[600,240],[700,240],[700,270],[600,270]],holes=[])]
def lake_road(r):r['index']['water']=[dict(name='Pond',height=100,outline=[[490,270],[510,270],[510,300],[490,300]],holes=[])]
def seam(r):r['rise']=lambda h,X,Z:h+(X.min()>500)*.5
def loop(r):
  p=r['course']['points'];i=80;x,z,h=p[i];r['course']['points']=p[:i+1]+[[x+a,z+b,h] for a,b in((3,-5),(6,-10),(10,-12),(14,-10),(16,-5))]+p[i+4:]
def circle(r):
  t=np.linspace(np.pi,0,14);o=[[500+18*np.cos(a),256-18*np.sin(a),105.] for a in t];p=r['course']['points'];r['course']['points']=[q for q in p if q[0]<482]+o+[q for q in p if q[0]>518];r['json']['roundabouts.json']=dict(roundabouts=[dict(centre=[500,256],inner_radius_m=12,outer_radius_m=24)])
def rough(r):   # smooth road 9 m wide whose middle is 5 m south of the line, rough grass beside it
  G=np.random.default_rng(1).normal(0,.12,(600,1100));r['rise']=lambda h,X,Z:h+np.where(np.abs(Z-261)>4.5,G[Z.astype(int)%600,X.astype(int)],0)
def nocredit(r):r['index']['credits']=['someone else']
def main():
  f,_=go();assert not f,f
  T=dict(off_road=move(300,500,8),bike_path=path,one_way=oneway,sideways=bump,grade=step,ground=lift,asphalt=rough,bank=bank,water_course=lake,water_road=lake_road,seam=seam,kink=loop,roundabout=circle,credits=nocredit)
  for k,c in T.items():
    f,_=go(c);assert k in f,(k,f);print('finds',k)
  def drop(d):os.remove(d+'/g1/1_0.bin')
  assert 'files' in go(after=drop)[0];print('finds files')
  f,c=go(lambda r:None,dict(limits=dict(length_km=5)));assert 'length' in f;print('finds length')
  _,c=go(lift);w=[q for q in c.found if q['check']=='ground'][0];f,c=go(lift,dict(accepted=[dict(check='any',lat=w['lat'],lon=w['lon'],radius_m=80,why='test')]));assert not f,f;print('accepts a listed place')
  def wood(d):
    os.makedirs(d+'/t');open(d+'/t/0_0.bin','wb').write(gzip.compress((50).to_bytes(4,'little')+bytes(350)))
  size=lambda c:[f['text'] for f in c.found if f['check']=='size'];_,c=go(after=wood);assert not size(c);_,c=go(ride_file=dict(limits=dict(trees_per_tile=40,points=100)),after=wood);assert len(size(c))==2,size(c);print('finds too many trees and points')
  with tempfile.TemporaryDirectory() as d:
    for e in('.json','-map.json','-scan.bin'):open(d+'/test'+e,'wb').write(bytes(1000))
    _,c=go();c.built(d);assert not size(c);c.L['download_mb']=.002;c.built(d);assert any(f['check']=='size' and f['level']=='FAULT' for f in c.found);print('finds a download over the limit')
  a=K.Geo(ride()['index']);p=a.ll(300,256);assert np.hypot(*(a.xz(*p)[0]-[300,256]))<.2;print('all good')
if __name__=='__main__':main()
