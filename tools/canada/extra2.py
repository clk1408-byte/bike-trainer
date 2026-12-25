from tiles import *
from rasterio import features
from rasterio.transform import Affine
from shapely.geometry import shape
A=OUT_+'additions/'+RIDE;J=json.load(open(O+'/index.json'));n=len(C);Cl=LineString(C[::3]);r1=lambda P:[[round(float(a),1),round(float(b),1)] for a,b in P]
# lean, with the crown taken out
S=nd.gaussian_filter1d(C,2,axis=0);H=np.gradient(S,axis=0);H/=np.hypot(*H.T)[:,None]+1e-9;Rt=np.c_[-H[:,1],H[:,0]];off=np.arange(-7,7.01,.25);p=np.full((n,len(off)),np.nan)
for s in range(0,n,40):
  a=C[s:s+40,None]+off[None,:,None]*Rt[s:s+40,None];f=Fine(a[...,0].min()-2,a[...,0].max()+2,a[...,1].min()-2,a[...,1].max()+2);p[s:s+40]=f.at(a[...,0],a[...,1])
c0=len(off)//2;q=nd.uniform_filter1d(p-p[:,c0:c0+1],5,axis=0);e=json.load(open(A+'/edges.json'));lean=np.full(n,np.nan);crown=np.zeros(n,bool)
ts=np.arange(-3,3.01,.5);F_=[]
for c in ts:
  k=abs(off-c)<=3.01;d=off[k]-c;X=np.c_[np.ones(k.sum()),-np.maximum(d,0),-np.maximum(-d,0)];F_.append((k,X,np.linalg.pinv(X)))
for j in range(n):
  if e['lean'][j] is None:continue
  best=None
  for k,X,Pi in F_:
    s=Pi@q[j][k];r=np.sqrt(np.mean((X@s-q[j][k])**2))
    if .008<s[1]<.07 and .008<s[2]<.07 and (best is None or r<best[0]):best=(r,s[1],s[2])
  if best and best[0]<.012:lean[j]=(best[2]-best[1])/2;crown[j]=1
  else:lean[j]=e['lean'][j]
lean=np.array([np.nanmedian(lean[max(0,j-4):j+5]) if np.isfinite(lean[j]) else np.nan for j in range(n)]);lean=np.where(abs(lean)>.12,np.sign(lean)*.12,lean)
e['lean']=[None if not np.isfinite(v) else round(float(v),3) for v in lean];e['note']=e['note'].replace('across the middle 5.4 m','of the whole road, with its normal crown taken out')+' Limited to 0.12.';json.dump(e,open(A+'/edges.json','w'),separators=(',',':'));print('lean abs',np.nanpercentile(abs(lean),[50,95,100]).round(3),'crowned',crown.mean().round(2))
# far120 cover
z_=np.load(WORK+'far.npz');ro,tr,can,d=[z_[k] for k in('ro','tr','can','d')];w=(ro<=(.05 if BUILD.get('flat_land') else .08))&(tr<.15);lb,k=nd.label(w,np.ones((3,3)));sz=np.bincount(lb.ravel());w&=sz[lb]>=(12 if BUILD.get('flat_land') else 3)
cv=np.where(tr>.5,1,2).astype('u1');cv[w]=3;cv[(d<4800)|(d>15000)|np.isnan(can)]=0;cv=np.load(WORK+'cover120.npy') if os.path.exists(WORK+'cover120.npy') else cv;open(A+'/far120_cover.bin','wb').write(gzip.compress(cv.tobytes(),9,mtime=0));print('far120 cover 0-3',np.bincount(cv.ravel(),minlength=4))
from PIL import Image
Image.fromarray(np.array([[40,40,40],[50,100,60],[170,180,110],[90,150,210],[0,0,0],[0,0,0],[130,130,130],[245,245,250]],'u1')[cv]).save(WORK+'cover.png')
# level pieces for sloping water
WL=[]
for wi,wt in enumerate(J['water']):
  if wt['height'] is not None:continue
  g=Polygon(wt['outline'],[h for h in wt.get('holes',[]) if len(h)>3]).buffer(0);b=g.bounds;st=max(3.,np.sqrt((b[2]-b[0])*(b[3]-b[1])/60000));X,Z=np.meshgrid(np.arange(b[0]-st,b[2]+st,st),np.arange(b[1]-st,b[3]+st,st));m=contains_xy(g,X+0,Z+0)
  if m.sum()<4:continue
  y=MG.at(X,Z);y=np.where(m&np.isfinite(y),y,1e5);rad=int(np.clip(round(20/st),1,9));lv=nd.minimum_filter(y,size=2*rad+1);lv=np.where(m,lv,np.nan);v=nd.gaussian_filter(np.where(m,lv,0),rad)/np.maximum(nd.gaussian_filter(m.astype(float),rad),1e-3)
  bn=np.where(m&(v<9e3),np.floor(v/.5),-1).astype('int32')
  for l in np.unique(bn[bn>=0]):   # small bits join the neighbour below
    cc_,k=nd.label(bn==l)
    for i,s in enumerate(np.bincount(cc_.ravel())[1:],1):
      if s*st*st<150:
        ring=nd.binary_dilation(cc_==i)&(cc_!=i)&(bn>=0);
        if ring.any():bn[cc_==i]=np.bincount(bn[ring]).argmax()
  ps=[]
  for s,l in features.shapes(bn,mask=bn>=0,transform=Affine(st,0,X[0,0]-st/2,0,st,Z[0,0]-st/2)):
    P=shape(s).simplify(st*.8).buffer(0).intersection(g.buffer(st))
    for P_ in(P.geoms if hasattr(P,'geoms') else [P]):
      if P_.geom_type=='Polygon' and P_.area>40:
        k=contains_xy(P_,X,Z)&m;ps.append(dict(level=round(float(np.median(v[k])) if k.any() else (l+.5)*.5,2),outline=r1(P_.exterior.coords[:-1])))
  WL.append(dict(index_in_water=wi,name=wt['name'],pieces=ps))
json.dump(dict(ride=RIDE,note='Level pieces for each entry of index.json water whose height is null. Steps of about half a metre between pieces. Where outline and scan disagree the level is that of the lowest ground within 20 m.',water=WL),open(A+'/water_levels.json','w'),separators=(',',':'));print('water split',len(WL),'pieces',sum(len(x['pieces']) for x in WL),'most',max([len(x['pieces']) for x in WL],default=0))
# roofs to doubt
U=[]
for t in J['tiles']:
  if 'b' not in t['files']:continue
  for o in json.load(open(f"{O}/b/{t['ix']}_{t['iz']}.json")):
    P=Polygon(o['outline']);mr=np.array(P.minimum_rotated_rectangle.exterior.coords);wd=min(np.hypot(*(mr[1]-mr[0])),np.hypot(*(mr[2]-mr[1])));wall=o['eave']-o['base'];rise=o['ridge']-o['eave'];span=wd if o['roof']=='shed' else wd/2
    if (rise>1.0*span+.3) or (wall<2.2 and rise>2.5) or (o['roof']=='complex' and rise>.6*wd) or wall<1.5:
      ea=max(o['eave'],o['base']+2.4);U.append(dict(id=o['id'],ix=t['ix'],iz=t['iz'],roof=o['roof'],wall=round(wall,1),rise=round(rise,1),width=round(wd,1),guess=dict(eave=round(ea,2),ridge=round(max(ea,min(o['ridge'],ea+.45*wd/2)),2))))
json.dump(dict(ride=RIDE,note='Buildings whose roof shape is doubtful, mostly because a tree hangs over it. guess: plausible eave and ridge, guessed, not measured.',roofs=U),open(A+'/roofs_unsure.json','w'),separators=(',',':'));print('roofs unsure',len(U),'of',sum(len(json.load(open(f"{O}/b/{t['ix']}_{t['iz']}.json"))) for t in J['tiles'] if 'b' in t['files']))
# fields
NM={20:'water',30:'bare',34:'built',35:'greenhouse',50:'shrubs',80:'wetland',85:'peatland',110:'grass',120:'farmland, crop unknown',122:'pasture or hay',130:'too wet to seed',131:'fallow',132:'cereals',133:'barley',134:'other grain',135:'millet',136:'oats',137:'rye',138:'spelt',139:'triticale',140:'wheat',145:'winter wheat',146:'spring wheat',147:'corn',153:'canola',154:'flax',157:'sunflower',158:'soybeans',162:'peas',167:'beans',174:'lentils',175:'vegetables',176:'tomatoes',177:'potatoes',178:'sugar beets',179:'other vegetables',180:'fruit',181:'berries',188:'orchard',189:'other fruit',190:'vineyard',192:'sod',193:'herbs',194:'nursery',195:'buckwheat',197:'hemp',199:'other crop'}
with rasterio.open(D+'crops.tif') as f:cr=f.read(1);ct=f.transform
fm=(cr>=110)&(cr<200)|(cr==35);a=np.where(fm,cr,0).astype('int32');a=features.sieve(a,12,connectivity=4);near=Cl.buffer(1500);L2=lambda x,y:(np.asarray(L2U.transform(x,y)[0])-E0,N0-np.asarray(L2U.transform(x,y)[1]));FL=[]
from shapely.ops import transform as stf
for s,c in features.shapes(a,mask=a>0,connectivity=4,transform=ct):
  P=stf(lambda x,y,z=None:L2(x,y),shape(s)).simplify(24).buffer(0);P=P.intersection(near)
  for g in(P.geoms if hasattr(P,'geoms') else [P]):
    if g.geom_type=='Polygon' and g.area>8000:FL.append(dict(code=int(c),crop=NM.get(int(c),'code %d'%c),outline=r1(g.exterior.coords[:-1]),holes=[r1(h.coords[:-1]) for h in g.interiors if Polygon(h).area>4000]))
json.dump(dict(ride=RIDE,year=2025,note='Annual Crop Inventory, 30 m pixels, so edges are good to about 30 m: snap them to ditches, tree rows and roads. Within 1.5 km of the course. Neighbouring fields with the same crop are one shape.',fields=FL,credit='Agriculture and Agri-Food Canada, Annual Crop Inventory 2025, Open Government Licence - Canada'),open(A+'/fields.json','w'),separators=(',',':'));print('fields',len(FL),collections.Counter(x['crop'] for x in FL).most_common(8))
s={f[:-4]:os.path.getsize(f'{A}/c8/{f}') for f in os.listdir(A+'/c8')};json.dump(dict(ride=RIDE,note='c8/ix_iz.bin: gzip of 65x65 bytes, same grid as g8, rows north to south. 0-100 = conifer share in percent, 255 = no trees or unknown. Straight-line scale between the broadleaf and conifer cut-offs, from the November satellite picture.',bytes=s),open(A+'/c8.json','w'),separators=(',',':'))
if os.path.exists(A+'/c8_sizes.json'):os.remove(A+'/c8_sizes.json')
print(RIDE,'MB',sum(os.path.getsize(os.path.join(a,f)) for a,_,c in os.walk(A) for f in c)/1e6)
