"""Reads and checks a ride's ride.json, and turns places into distances.

  python ride_settings.py ride.json                  checks the file
  python ride_settings.py ride.json PACKAGE          also shows every place as a distance on the course

In code:
  s = load("ride.json"); d = where(geo, xy, s["turnarounds"][0]["at"])     # metres along the course
Needs numpy, and check_course.py beside it."""
import json,re,sys
import numpy as np
import check_course as K
NEED={'ride':str,'name':str,'version':int,'line':dict,'traffic':str,'length_km':(int,float)}
LISTS=('turnarounds','against_traffic','stretches','pins','accepted')
def load(p):
  s=json.load(open(p,encoding='utf-8'));e=problems(s)
  if e:raise ValueError(p+': '+'; '.join(e))
  return s
def spots(s):
  """every place in the file, as (label, place)"""
  for n in LISTS:
    for k,a in enumerate(s.get(n) or []):
      for f in('at','from','to'):
        if f in a:yield f"{n}[{k}].{f}",a[f]
      if n=='accepted' and 'lat' in a:yield f'{n}[{k}]',a
  for f in('start','finish'):
    if f in (s.get('line') or {}):yield 'line.'+f,s['line'][f]
def problems(s):
  e=[f'{k} is missing' if k not in s else f'{k} has the wrong type' for k,t in NEED.items() if not isinstance(s.get(k),t)]
  if s.get('traffic') not in('right','left',None):e.append('traffic must be right or left')
  if isinstance(s.get('version'),int) and s['version']<1:e.append('version starts at 1')
  for n in LISTS:
    if not isinstance(s.get(n,[]),list):e.append(n+' must be a list')
  for l,a in spots(s):
    if not isinstance(a,dict) or not isinstance(a.get('lat'),(int,float)) or not isinstance(a.get('lon'),(int,float)) or not(-90<=a['lat']<=90 and -180<=a['lon']<=180):e.append(l+' needs lat and lon')
    elif not(a.get('pass',1)=='last' or isinstance(a.get('pass',1),int) and a.get('pass',1)>0):e.append(l+': pass is 1, 2, ... or "last"')
  for k,a in enumerate(s.get('accepted') or []):
    if a.get('check') not in set(K.NAME)|{'any'}:e.append(f'accepted[{k}]: no such check')
    if not a.get('why'):e.append(f'accepted[{k}]: say why')
  for k,a in enumerate(s.get('stretches') or []):
    if not a.get('type'):e.append(f'stretches[{k}]: type is missing')
  if re.search(r'"(d_m|km|from_km|to_km|d)"\s*:',json.dumps({k:s.get(k) for k in LISTS})):e.append('distances are not allowed: give lat and lon')
  bad=set(s.get('limits') or {})-set(K.LIMITS)
  if bad:e.append('unknown limits: '+', '.join(sorted(bad)))
  return e
def passes(geo,xy,place,near=40.):
  """distances of every time the course goes past a place, in order"""
  xy=np.asarray(xy,float)[:,:2];D=np.r_[0,np.cumsum(np.hypot(*np.diff(xy,axis=0).T))];p=geo.xz(place['lat'],place['lon'])[0]
  a,b=xy[:-1],xy[1:];v=b-a;t=np.clip(((p-a)*v).sum(1)/np.maximum((v*v).sum(1),1e-9),0,1);d=np.hypot(*(a+t[:,None]*v-p).T);s=D[:-1]+t*np.diff(D);o=[]
  k=np.where(d<place.get('within_m',near))[0]
  for r in np.split(k,np.where(np.diff(s[k])>60)[0]+1) if len(k) else []:o.append((float(s[r[d[r].argmin()]]),float(d[r].min())))
  return o
def where(geo,xy,place):
  o=passes(geo,xy,place)
  if not o:raise ValueError(f"the course does not come within {place.get('within_m',40)} m of {place}")
  n=place.get('pass',1)
  if n!='last' and n>len(o):raise ValueError(f'the course passes {place} only {len(o)} times')
  return o[-1 if n=='last' else n-1][0]
def main():
  s=json.load(open(sys.argv[1],encoding='utf-8'));e=problems(s);print(s.get('ride'),'settings:','good' if not e else '')
  for q in e:print('  FAULT',q)
  if len(sys.argv)>2 and not e:
    c=K.Check(sys.argv[2:],ride=s)
    for l,a in spots(s):
      try:
        if l.startswith('accepted'):print(f'  {l}: passes at',', '.join(f'{x/1000:.2f} km' for x,_ in passes(c.g,c.X,a,a.get('radius_m',50))) or 'none')
        else:print(f"  {l}: {where(c.g,c.X,a)/1000:.3f} km")
      except ValueError as q:print('  FAULT',l,q);e.append(l)
  sys.exit(1 if e else 0)
if __name__=='__main__':main()
