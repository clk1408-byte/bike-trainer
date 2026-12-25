"""mesh pieces and the baked light picture. light.py mesh | light i n"""
import sys,time
from scenefield import *
from skimage.measure import marching_cubes
FB=(-68.,82.,-34.,34.)   # the part of the front that gets the fine picture: right from, to, up from, to
TW,TH_=2048,928
FW=(-166.,202.,-112.,46.);WW,WH=1536,660   # and the whole front, coarser
def fine(P):return fn(P)
def grid(a0,a1,b0,b1,c0,c1,s):
    ax=[np.arange(a0,a1,s,dtype='f4'),np.arange(b0,b1,s,dtype='f4'),np.arange(c0,c1,s,dtype='f4')];o=np.empty([len(a) for a in ax],'f4')
    for i in range(0,len(ax[0]),16):o[i:i+16]=fn(np.stack(np.meshgrid(ax[0][i:i+16],ax[1],ax[2],indexing='ij'),-1))
    return ax,o
if __name__=='__main__':
    t0=time.time()
    if sys.argv[1]=='mesh':
        ax,o=grid(R0,R1-1,U0,U1-1,F0,F1-1,.5);print(o.shape,time.time()-t0);v,f,_,_=marching_cubes(o,0.);del o
        P=v*.5+np.array([R0,U0,F0]);print(P.shape,f.shape,time.time()-t0);np.savez(WORK+'mesh0.npz',v=P.astype('f4'),f=f.astype('i4'))
    else:
        i,n=int(sys.argv[2]),int(sys.argv[3]);WD=len(sys.argv)>4;FB,TW,TH_=(FW,WW,WH) if WD else (FB,TW,TH_);xs_=np.linspace(FB[0],FB[1],TW,endpoint=False)+(FB[1]-FB[0])/TW/2;ys_=np.linspace(FB[3],FB[2],TH_,endpoint=False)-(FB[3]-FB[2])/TH_/2
        X,Y=np.meshgrid(xs_,ys_[i::n]);P,t=cast(X,Y,z0=138. if WD else 60.,n=150 if WD else 110);nn=nrm(P,.3 if WD else .09);d,a=shade(P,nn,SUN);T=fn(P,True)[1];np.savez(fWORK+'{"w" if WD else "l"}{i}.npz',d=d.astype('f4'),a=a.astype('f4'),T=T.astype('f4'),P=P.astype('f4'),n=nn.astype('f4'));print(time.time()-t0)
