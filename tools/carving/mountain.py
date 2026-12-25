"""The four heads and the rock they grow out of, as one mesh, in metres: right, up from the eyes, forward.
Run mountain.py, then pack.py. Writes mesh.npz: full detail. Needs numpy scipy scikit-image pyfqmr."""
import numpy as np,sys,time
from scipy import ndimage as nd
from skimage.measure import marching_cubes
from sculpt import *
from concurrent.futures import ProcessPoolExecutor
SC=2.9                                    # metres per centimetre: heads about 68 m tall; the ride shows them 1.3 times bigger still, nearly five times the real ones
# the heads look south-east; where the mountain stands and how it is turned is in tools/rides/carvings/rushmore.json, written by pack.py
ORDER=[('first',-68,4,-9),('second',-23,-4,-3),('third',23,-4,4),('fourth',68,5,10)]  # name, metres to the right, metres forward, turn in degrees
YC=1727.                                  # height of the eyes
G0=np.array([-13.,-17.,-13.]);G1=np.array([13.,16.,15.5]);ST=.17
def bake(n):
    ax=[np.arange(a,b,ST) for a,b in zip(G0,G1)];o=np.empty([len(a) for a in ax],'f4');Y,Z=np.meshgrid(ax[1],ax[2],indexing='ij')
    for i,x in enumerate(ax[0]):o[i]=HEADS[n](np.stack([np.full_like(Y,x),Y,Z],-1))
    return n,o
def fbm(p,s,seed=0):
    v=0;a=1
    rng=np.random.default_rng(seed)
    for _ in range(4):
        n=rng.normal(size=(24,24,24)).astype('f4');q=np.moveaxis(p/s,-1,0)%24;v=v+a*nd.map_coordinates(n,q,order=1,mode='grid-wrap');a*=.5;s*=.5
    return v
def rockmass(q):
    """q: right, up (from YC), forward. Shoulders below, a rough ridge behind"""
    r,u,f=q[...,0],q[...,1],q[...,2]
    d=ell(q,(0,-22,-46),(118,58,42));d=U(d,ell(q,(-55,-4,-40),(52,38,30)),14);d=U(d,ell(q,(52,-2,-38),(54,37,30)),14);d=U(d,ell(q,(0,2,-44),(60,36,30)),14)
    for x,y,z,a,b,c in((-72,-50,-10,33,24,24),(-26,-54,-12,30,26,24),(22,-55,-10,30,26,24),(70,-51,-8,33,24,24)):d=U(d,ell(q,(x,y,z),(a,b,c)),10)
    # the cliff they stand on, down to the scree
    for x,y,z,a,b,c in((-4,-92,-34,110,50,46),(-40,-122,-22,72,46,52),(52,-118,-26,66,44,54)):d=U(d,block(q,(x,y,z),(a,b,c)),9)
    # old granite: big flat slabs between tilted joints, upright cracks
    n=fbm(q,34.,1);m=fbm(q,9.,2);j=(r*.24+u*.94+f*.25+9*n)/27.;k=(r*.97-u*.12+f*.2+10*n)/31.
    jc,kc=np.abs(j%1-.5)*2,np.abs(k%1-.5)*2;e=2.6*n+.5*m+6.5*(h_(np.floor(j+.5),np.floor(k+.5))-.5)*ss(0,.12,np.minimum(jc,kc))+1.5*np.exp(-(jc*27/2/1.1)**2)+1.7*np.exp(-(kc*31/2/1.2)**2)
    return d+e*.9-1.2
def block(q,c,r):
    p=np.abs((q-np.array(c,'f4'))/np.array(r,'f4'));return ((p**4).sum(-1)**.25-1)*min(r)
def h_(a,b):
    v=np.sin(a*127.1+b*311.7)*43758.5;return v-np.floor(v)
def main():
    t0=time.time()
    with ProcessPoolExecutor(4) as ex:B=dict(ex.map(bake,[o[0] for o in ORDER]))
    st=.7;R_=np.arange(-128,128,st,dtype='f4');U_=np.arange(-138,48,st,dtype='f4');W_=np.arange(-62,44,st,dtype='f4');q=np.stack(np.meshgrid(R_,U_,W_,indexing='ij'),-1).astype('f4');print(q.shape,time.time()-t0)
    D=rockmass(q);print('rock',time.time()-t0)
    for n,r,f,a in ORDER:
        s=slice(max(0,np.searchsorted(R_,r-42)),np.searchsorted(R_,r+42));p=q[s]-np.array([r,0,f],'f4');c,w=np.cos(np.radians(a)),np.sin(np.radians(a))
        lx=(p[...,0]*c-p[...,2]*w)/SC;lz=(p[...,0]*w+p[...,2]*c)/SC;g=np.stack([(lx-G0[0])/ST,(p[...,1]/SC-G0[1])/ST,(lz-G0[2])/ST]);hi=np.array(B[n].shape)[:,None,None,None]-1.;cl=np.clip(g,0,hi);h=(nd.map_coordinates(B[n],cl,order=1)+np.sqrt(((g-cl)**2).sum(0))*ST)*SC
        # the face stays clean; its neck and back melt into the rock
        front=ss(-6.,4.,lz*1.)*ss(-13.,-10.5,p[...,1]/SC);clear=np.sqrt(np.clip(lx/8.6,-9,9)**2+np.clip((p[...,1]/SC-1.)/12.6,-9,9)**2);back=np.where((clear<1.02)&(lz>1.0),1,0)
        k=1.2+5*(1-front);rk=np.where(back>0,np.maximum(D[s],(lz-1.2)*SC),D[s]);D[s]=U(h,rk,k)
    print('heads',time.time()-t0)
    v,f,_,_=marching_cubes(D,0.);g=np.stack(np.gradient(D),-1);n=np.stack([nd.map_coordinates(g[...,i],v.T,order=1) for i in range(3)],-1);n/=np.linalg.norm(n,axis=1)[:,None]+1e-9
    ao=np.ones(len(v))
    for k,w in((3,.30),(8,.32),(18,.34)):
        s=nd.map_coordinates(D,(v+n*k).T,order=1,mode='nearest');ao-=np.clip(1-s/(k*st),0,1)*w
    P=v*st+np.array([R_[0],U_[0],W_[0]]);np.savez('mesh.npz',v=P.astype('f4'),f=f.astype('i4'),n=n.astype('f4'),ao=ao.astype('f4'));print(P.shape,f.shape,ao.min(),ao.mean(),time.time()-t0)
main()
