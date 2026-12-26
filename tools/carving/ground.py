"""The ground around the real mountain from the 1 m laser scan (tools/usa/fetch_convert.py), turned to the viewer's axes. ground.py scan1m-folder"""
import sys,glob,numpy as np,rasterio,pyproj
from shapes import WORK
L=pyproj.Transformer.from_crs(2957,3979,always_xy=True)
X=np.array([-2346.,1886.5]);F=np.array([.749,.663]);R=np.array([.663,-.749])
r=np.arange(-300,300,.5);f=np.arange(-300,300,.5);RR,FF=np.meshgrid(r,f)
x=X[0]+RR*R[0]+FF*F[0];z=X[1]+RR*R[1]+FF*F[1];l,t=L.transform(x+626176,4861440-z)
H=np.full(l.shape,np.nan)
for p in glob.glob(sys.argv[1]+'/*.tif'):
    with rasterio.open(p) as d:
        b=d.bounds
        if not(b.left<l.max()and b.right>l.min()and b.bottom<t.max()and b.top>t.min()):continue
        v=d.read(1).astype('f4');v=np.where(v==65535,np.nan,v/100+float(d.tags()['ground_base_m']));T=d.transform
        c=np.floor((l-T.c)/T.a).astype(int);rr=np.floor((T.f-t)/-T.e).astype(int);k=(c>=0)&(c<v.shape[1])&(rr>=0)&(rr<v.shape[0]);H[k]=v[rr[k],c[k]]
np.save(WORK+'ground.npy',H);print(np.nanmin(H),np.nanmax(H))
