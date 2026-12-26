"""The rock and the heads together: distance, stone tone, light and shade at any point"""
import numpy as np,sys
from scipy import ndimage as nd
from mountain import *
m=np.load(WORK+'rock.npz');D=m['D'];r,u,f=m['r'],m['u'],m['f']
G0=np.array([-11.,-17.5,-12.]);HS=.12
B={h[0]:np.load(WORK+f'b_{h[0]}.npz') for h in HEAD};B={k:(v['D'],v['T']) for k,v in B.items()}
def fn(P,tone=False):
    d=nd.map_coordinates(D,[(P[...,0]-r[0])/ST,(P[...,1]-u[0])/ST,(P[...,2]-f[0])/ST],order=1,mode='nearest');T=np.full(d.shape,.0)
    for h in HEAD:
        k=(np.abs(P[...,0]-h[1])<24)&(P[...,1]>h[2]-30)&(P[...,1]<h[2]+27)
        if not k.any():continue
        g=(place(P[k],h)-G0)/HS;b,tt=B[h[0]];hi=np.array(b.shape)-1.;c=np.clip(g,0,hi);e=(nd.map_coordinates(b,c.T,order=1)+np.sqrt(((g-c)**2).sum(-1))*HS)*SC
        e=np.where(g[:,1]*HS+G0[1]<-15.5,np.maximum(e,((-15.5-G0[1])/HS-g[:,1])*HS*SC),e);q=d[k];T[k]=np.where(e<q+.05,nd.map_coordinates(tt,c.T,order=1),T[k]);d[k]=U(e,q,1.0)
    return (d,T) if tone else d
def shade(P,n,L_):
    dif=np.clip(n@L_,0,1);s=np.ones(dif.shape);t=np.full(dif.shape,.6)
    for _ in range(56):h=fn(P+n*.25+L_*t[...,None]);s=np.minimum(s,np.clip(.5+9*h/t,0,1));t+=np.clip(h*.8,.2,5)
    ao=np.ones(dif.shape)
    for k,w in((.8,.22),(2.,.25),(5.,.27),(12.,.25)):ao-=np.clip(k-fn(P+n*k),0,k)/k*w
    return dif*s,np.clip(ao,0,1)
def nrm(P,e=.18):
    n=np.stack([fn(P+np.eye(3)[i]*e)-fn(P-np.eye(3)[i]*e) for i in range(3)],-1);return n/(np.linalg.norm(n,axis=-1)[...,None]+1e-9)
SUN=np.array([-.5,.66,.56]);SUN/=np.linalg.norm(SUN)
def cast(X,Y,dr=np.array([0,0,-1.]),z0=139.,n=150):
    P0=np.stack([X,Y,np.full_like(X,z0)],-1)-0*dr;t=np.zeros(X.shape)
    for _ in range(n):t+=np.clip(fn(P0+dr*t[...,None]),-1,30)*.8
    return P0+dr*t[...,None],t
