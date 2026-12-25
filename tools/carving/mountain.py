"""The mountain: the laser-scanned shape of the real one, enlarged about twice, with the four heads cut into its cliff.
Metres, viewer's axes: r right, u up from eye height, f forward. Writes field.npz (rock), scene pieces for light.py"""
import numpy as np,time,sys
from scipy import ndimage as nd
from shapes import WORK,U,S,I,ss,path,ell,cap,A
YE=1758.;SC=1.78;ST=.5
R0,R1,U0,U1,F0,F1=-172.,205.,-150.,62.,-125.,140.
HEAD=[('first',-38.,7.,9.,-4.),('second',-8.5,2.,-3.,4.),('third',19.,-4.5,-10.,5.),('fourth',51.,-5.,-1.,-15.)]   # name, right, up, forward, turn
KH,KV,BASE=2.0,1.62,1662.
def rmap(r):   # new r -> real r: the left shoulder keeps its true width, the rest is doubled
    a=(r-22.)/KH;e=-58.;return np.where(a<e,e+(a-e)*KH/1.05,np.where(a>62,62+(a-62)*KH/1.3,a))
def ground():
    H=np.load(WORK+'ground.npy');H=np.where(np.isnan(H),1600,H)   # rows f -300.., cols r -300.., half metres
    r=np.arange(R0,R1,ST,dtype='f4');f=np.arange(F0,F1,ST,dtype='f4');rr,ff=np.meshgrid(r,f,indexing='ij')
    at=lambda a,b:nd.map_coordinates(H,[(b+300)*2,(a+300)*2],order=1,mode='nearest')
    real=at(rr,ff);ar=rmap(rr);af=-52+(ff+30.)/np.where(ff>10,1.7,KH);w0=nd.gaussian_filter(H,1.6);big=nd.map_coordinates(w0,[(af+300)*2,(ar+300)*2],order=1,mode='nearest');big=BASE+(big-BASE)*np.where(big>BASE,KV,1.)
    w=ss(-168,-146,rr)*ss(203,150,rr)*ss(-124,-104,ff)*ss(138,70,ff);h=big*w+(real-9)*(1-w);return r,f,h-YE,real-YE
def h_(a,b,s=0.):
    v=np.sin(a*127.1+b*311.7+s)*43758.5453;return v-np.floor(v)
LAT={}
def noise(r,u,f,seed,s):
    if seed not in LAT:g=np.random.default_rng(seed).normal(size=(32,32,32)).astype('f4');LAT[seed]=nd.zoom(nd.gaussian_filter(g,.6,mode='wrap')*2.2,3,order=3,mode='grid-wrap',grid_mode=True)
    return nd.map_coordinates(LAT[seed],[r*3/s[0]%96,u*3/s[1]%96,f*3/s[2]%96],order=1,mode='grid-wrap')
CP,SP=np.cos(np.radians(8.)),np.sin(np.radians(8.))
def place(P,h):
    n,r,u,f,a=h;c,s=np.cos(np.radians(a)),np.sin(np.radians(a));x,y,z=P[...,0]-r,P[...,1]-u,P[...,2]-f;x,z=x*c-z*s,x*s+z*c;return np.stack([x/SC,(y*CP+z*SP)/SC,(z*CP-y*SP)/SC],-1)   # every head bows a little, towards the road below
def rock():
    t=time.time();r,f,h,real=ground();u=np.arange(U0,U1,ST,dtype='f4');n=(len(r),len(u),len(f));print(n)
    d=np.empty(n,'f4');zf=1.
    for i in range(n[0]):d[i]=np.clip(u[:,None]-h[i][None],-4,4)
    d=nd.gaussian_filter(d,1.2);ins=d<0;s=ins[::2,::2,::2];e=(nd.distance_transform_edt(~s)-nd.distance_transform_edt(s)).astype('f4')*2*ST
    big=nd.zoom(nd.gaussian_filter(e,.7),2,order=1)[:n[0],:n[1],:n[2]];pad=[(0,a-b) for a,b in zip(n,big.shape)];D=np.pad(big,pad,mode='edge');print('dist',time.time()-t)
    j0=int((-112-U0)/ST)
    for i in range(int((-80-R0)/ST),int((100-R0)/ST),24):
        sl=(slice(i,i+24),slice(j0,None),slice(None));p=np.stack(np.meshgrid(r[sl[0]],u[j0:],f,indexing='ij'),-1).astype('f4');x,y,z=p[...,0],p[...,1],p[...,2];fill=np.full(x.shape,1e3,'f4');w=noise(x,y,z,11,(16,26,16))
        for hd in HEAD:
            g=place(p,hd);X,Y,Z=g[...,0],g[...,1],g[...,2];q=np.stack([np.abs(X)-9,Y-5.2-1.6*w,Z+4.2],-1)
            fl=np.minimum(q.max(-1),0)+np.sqrt((np.maximum(q,0)**2).sum(-1))-3.;e_={'fourth':2.6,'third':3.4}.get(hd[0],0.);y_={'fourth':1.4,'third':.4}.get(hd[0],0.);ch=U(ell(g,(0,-25.2+y_,-1.8+e_),(12.8,11.2,8.4)),ell(g,(0,-44,-2+e_),(15.,24,11.)),4.);fill=np.minimum(fill,U(fl,ch,2.)*SC+1.5*w)
        D[sl]=U(D[sl],fill,7.)
    gy=np.abs(np.gradient(nd.gaussian_filter(h,2),ST,axis=1))+np.abs(np.gradient(nd.gaussian_filter(h,2),ST,axis=0))
    for i in range(0,n[0],8):
        q=np.stack(np.meshgrid(r[i:i+8],u,f,indexing='ij'),0).astype('f4');near=np.abs(D[i:i+8])<9;x,y,z=q[0][near],q[1][near],q[2][near];d_=D[i:i+8]
        cl=ss(-92,-66,y+.12*np.abs(x-10))                              # bare cliff above, broken rock below
        a=noise(x,y,z,1,(26,60,26));b=noise(x,y,z,2,(7,18,7));c=noise(x,y,z,3,(2.2,3.4,2.2))
        k=(x*.95+z*.35+13*a)/19.;j=(y*.93+x*.25+z*.1+8*a)/29.;k2=(x*.3-z*.95+7*b)/21.
        kc,jc,k2c=[np.abs(v%1-.5)*2 for v in(k,j,k2)];slab=(h_(np.floor(k+.5),np.floor(k2+.5),np.floor(j+.5)*3.7)-.5)*ss(0,.1,np.minimum(np.minimum(kc,jc),k2c))
        cr=1.9*np.exp(-(kc*17/2/.8)**2)+.45*np.exp(-(jc*29/2/.5)**2)+1.*np.exp(-(k2c*21/2/.7)**2)
        d_[near]+=cl*(4.4*slab+cr*1.1+1.1*b+.35*c)+(1-cl)*(1.1*b+1.5*c-1.0)
    print('detail',time.time()-t)
    # the working face: the old carvings go, a hollow is cut back to stand the new heads in, and rough stone is left under the chins
    for i in range(int((-75-R0)/ST),int((92-R0)/ST),24):
      sl=(slice(i,min(i+24,int((92-R0)/ST))),slice(j0,None),slice(None));p=np.stack(np.meshgrid(r[sl[0]],u[j0:],f,indexing='ij'),-1).astype('f4');x,y,z=p[...,0],p[...,1],p[...,2]
      back=np.full(x.shape,1e3,'f4');fill=back.copy();cut=back.copy()
      n1=noise(x,y,z,7,(9,16,9));n2=noise(x,y,z,8,(3,5,3))
      for hd in HEAD:
          g=place(p,hd);X,Y,Z=g[...,0],g[...,1],g[...,2]
          # everything in front of the middle of the head goes, within an arch around it
          arch=np.sqrt((X/12.2)**2+(np.maximum(Y-1,(Y-1)*.62)/14.5)**2);c=np.maximum((arch-1)*13,-(Z+1.0+1.4*np.clip(arch-.6,0,1)))*SC;ck={'first':-19.,'third':-16.8,'fourth':-13.4}.get(hd[0],-14.3)+1.2*n1;c=np.maximum(c,(ck-Y-np.minimum(0,Z-4)*.25)*SC);cut=np.minimum(cut,c)
  
      v=D[sl];v=S(v,cut,1.6)
      # collar and lapels under the first head, as on the real one
      g=place(p,HEAD[0]);X,Y,Z=g[...,0],g[...,1],g[...,2];m=g.copy();m[...,0]=np.abs(X);bust=ell(g,(0,-23.5,-1.2),(13.5,10.5,8.6))
      ax=np.abs(X);li=np.interp(-Y,[12.5,24.5],[4.7,.5]);lo=np.interp(-Y,[13.5,16.6,17.4,18.2,26.5],[7.4,9.6,8.0,8.9,1.2]);e=np.minimum(ax-li,lo-ax);bust=bust-ss(-.12,.35,np.minimum(e,(Y+27)*.6))*1.0-.0*ax
      bust=U(bust,path(m,[(4.3,-12.2,1.2),(4.9,-13.8,4.4),(3.4,-16.8,6.6)],[1.0,1.0,.45]),.8);bust=bust+.55*np.exp(-((ax-10.6-.10*(Y+20))/.35)**2)*ss(-14,-17,Y)
      v=U(v,bust*SC+.25*n2,1.2);D[sl]=v
    print('carved',time.time()-t)
    np.savez(WORK+'rock.npz',D=D.astype('f4'),r=r,u=u,f=f,real=real.astype('f4'));print(time.time()-t)
if __name__=='__main__':
    rock()
