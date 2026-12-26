"""Simple solids as distance functions, and smooth ways to join and cut them. WORK: the folder for everything in between"""
import numpy as np,os
WORK=os.environ.get("CARVE_WORK","carving-work")+"/";os.makedirs(WORK,exist_ok=True)
L=lambda p:np.sqrt((p*p).sum(-1))
A=lambda *a:np.array(a,float)
def ell(p,c,r):
    q=(p-A(*c))/A(*r);k0=L(q);k1=L(q/A(*r))+1e-9;return k0*(k0-1)/k1
def cap(p,a,b,ra,rb=None):
    a,b=A(*a),A(*b);rb=ra if rb is None else rb;d=b-a;h=np.clip(((p-a)@d)/(d@d),0,1);return L(p-a-h[...,None]*d)-(ra+(rb-ra)*h)
def path(p,pts,r):
    r=[r]*len(pts) if np.isscalar(r) else r;d=1e9
    for a,b,x,y in zip(pts,pts[1:],r,r[1:]):d=np.minimum(d,cap(p,a,b,x,y))
    return d
def U(a,b,k):h=np.clip(.5+.5*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h)
def S(a,b,k):return -U(-a,b,k)     # take b away from a
def I(a,b,k):return -U(-a,-b,k)
def mir(p):q=p.copy();q[...,0]=np.abs(q[...,0]);return q
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def wob(p,f,seed):
    x,y,z=p[...,0]*f,p[...,1]*f,p[...,2]*f;return np.sin(x*1.1+1.7*np.sin(y*.9+seed)+z*.6)+np.sin(y*1.3+1.4*np.sin(z*1.1+seed*2)-x*.5)+.6*np.sin(z*1.9+x*1.3+seed)
