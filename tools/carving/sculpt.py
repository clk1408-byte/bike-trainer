"""Stylised granite heads, built from simple solids (centimetres; x to the viewer's right, y up, z towards the viewer).
Each function gives the distance to the surface: below zero is inside."""
import numpy as np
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
def head(p,f):
    m=mir(p);w=f.get('wide',1.);jw=f.get('jaw',1.);x,y,z=p[...,0],p[...,1],p[...,2]
    d=ell(p,(0,3.4,-.6),(7.5*w,8.6,9.2))
    d=U(d,ell(p,(0,-2.4,1.2),(6.4*w,8.4,7.4)),1.6)
    d=U(d,cap(m,(5.0*jw,-5.6,.9),(1.7*jw,-10.2+f.get('chin_y',0),6.2),1.9,1.7),2.8)            # jaw
    d=U(d,ell(p,(0,-10.1+f.get('chin_y',0),6.9),(2.5*jw,1.7,1.9)),1.3)                                       # chin
    d=U(d,ell(m,(4.3*w,-2.5,5.1),(2.5,2.5,2.3)),2.4)                                        # cheekbones
    d=U(d,ell(p,(0,4.9,5.0),(5.4*w,3.8,3.9)),1.5)                                                     # forehead
    # eyes
    ey=f.get('eye_y',0);d=S(d,ell(m,(3.2,ey+.2,9.0),(2.15,1.3,1.85)),1.2)
    bh=f.get('brow',1.);d=U(d,path(m,[(1.45,ey+2.1,8.45),(3.3,ey+2.3+f.get('arch',0),8.3),(5.5,ey+1.55,6.2)],[.6*bh,.7*bh,.42*bh]),.95)
    d=U(d,ell(m,(3.15,ey,6.75),(1.55,1.35,1.4)),.12)
    op=f.get('open',.52)
    d=U(d,path(m,[(1.75,ey-.1,7.75),(2.5,ey+op-.24,8.36),(3.35,ey+op-.2,8.4),(4.7,ey-.2,7.3)],[.26,.5,.52,.34]),.18)            # upper lid
    d=U(d,path(m,[(1.75,ey-.15,7.7),(2.6,ey-op-.02,8.05),(3.4,ey-op-.04,8.07),(4.6,ey-.15,7.3)],[.16,.24,.24,.18]),.2)          # lower lid
    pu=L((m-A(3.1,ey-.02,8.1))*A(1,1,.4));d=S(d,pu-.56,.08);d=U(d,cap(m,(2.92,ey+.02,7.2),(2.92,ey+.02,7.86),.15),.05)      # drilled pupil with the stone peg that catches the light
    # nose
    nl=f.get('nose_l',1.);nw=f.get('nose_w',1.);ty=-3.75*nl
    d=U(d,cap(p,(0,ey+1.5,8.0),(0,ty+.5,10.3+f.get('nose_z',0)),.72*nw,.88*nw),.75)
    d=U(d,ell(p,(0,ty,10.6+f.get('nose_z',0)),(1.15*nw,.98,1.15)),.5);d=U(d,ell(m,(1.12*nw,ty-.22,9.35),(.8,.76,1.25)),.55)
    d=S(d,ell(m,(.68*nw,ty-.98,10.05),(.36,.34,.62)),.15)
    # mouth
    sm=f.get('smile',0.);my=f.get('mouth_y',-6.9);mw=f.get('mouth_w',2.55)
    d=U(d,ell(p,(0,my,7.1),(3.4,2.7,2.05)),1.5)
    cy=my+.75*sm
    d=U(d,path(m,[(0,my+.18,8.92),(.55,my+.26,8.95),(mw,cy+.12,8.0)],[.24,.26,.12]),.35)
    d=U(d,path(m,[(0,my-.42,8.9),(1.2,my-.38,8.72),(mw-.2,cy-.22,8.1)],[.36,.34,.16]),.35)
    d=S(d,path(m,[(0,my-.05,9.38),(1.2,my-.07,9.1),(mw+.35,cy-.03,8.25)],[.2,.2,.15]),.14)
    d=S(d,ell(p,(0,my+1.5,9.9),(.32,.7,.55)),.3)
    if sm:
        d=S(d,path(m,[(1.95,ty+.1,9.2),(3.1,ty-1.3,8.65),(3.75,my+.2,7.7)],[.2*sm,.26*sm,.16*sm]),.55);d=U(d,ell(m,(4.1,-3.3,6.9),(1.5,1.3,1.3)),1.1)
    d=S(d,path(m,[(2.0,ty+.1,9.15),(3.1,ty-1.5,8.45),(3.5,my-.1,7.75)],[.12,.17,.1]),.7)
    # ears
    es=f.get('ear',1.);eo=f.get('ear_out',0.)
    ex=7.3*w;q=lambda X,Y,Z:(ex+X+eo*(.6+.35*X),-.4+Y*es,-.6+Z*es)
    e=U(ell(m,q(.1,.7,-.2),(.75,2.5*es,1.6*es)),ell(m,q(.05,-1.9,.35),(.6,1.15*es,.85*es)),.7);e=S(e,ell(m,q(.85,.55,.15),(.75,1.7*es,.95*es)),.3)
    e=U(e,path(m,[q(.35,.5,1.2),q(.6,2.0,1.15),q(.95,3.0,.1),q(1.0,2.2,-1.35),q(.85,.2,-1.55),q(.55,-1.6,-.7)],[.22,.3,.36,.38,.34,.28]),.25);e=U(e,ell(m,q(.45,-.5,.95),(.35,.6,.35)),.2);d=U(d,e,.35)
    d=U(d,cap(p,(0,-9,-2.2),(0,-17,-3.2),5.6,6.6),1.4)
    return d
def wob(p,f,seed):
    x,y,z=p[...,0]*f,p[...,1]*f,p[...,2]*f;return np.sin(x*1.1+1.7*np.sin(y*.9+seed)+z*.6)+np.sin(y*1.3+1.4*np.sin(z*1.1+seed*2)-x*.5)+.6*np.sin(z*1.9+x*1.3+seed)
def groove(p,s,amp,wl,seed=0):
    """carved locks along a direction: uneven widths and depths, so stone rather than corduroy"""
    q=s+.16*wl*wob(p,.62,seed);a=np.abs(np.sin(q*np.pi/wl));b=np.abs(np.sin(q*np.pi/wl*2.17+wob(p,.9,seed+2)));return amp*((.72+.2*wob(p,.33,seed+4))*(a**.6-.62)+.3*(b**.7-.6))
def first(p):
    f=dict(wide=.97,jaw=.93,chin_y=-.45,brow=1.05,open=.5,nose_l=1.05,nose_w=1.02,nose_z=.35,smile=0.,mouth_y=-7.15,ear=1.02,ear_out=.45,arch=.1);d=head(p,f);x,y,z=p[...,0],p[...,1],p[...,2]
    # hair swept up and over to the viewer's left, full on top, short at the sides
    h=ell(p,(-.5,6.6,-.6),(8.1,6.9,9.3));h=U(h,ell(p,(-2.6,9.4,3.4),(5.6,3.0,4.6)),1.6);h=U(h,ell(p,(2.6,9.0,2.4),(4.6,3.0,4.6)),1.4);h=U(h,path(p,[(3.9,9.6,6.2),(.4,10.9,7.2),(-3.9,10.1,6.7),(-6.7,7.0,4.6)],[1.4,2.1,2.0,1.1]),1.)
    line=y-(6.9+.10*x-.032*(x+.4)**2+np.where(z<3.2,(z-3.2)*1.15,0));h=I(h,-line*.75,.7)
    h=h-groove(p,.9*y-.34*x-.25*z+.05*x*x,.34,2.1,1.)*ss(-.6,1.2,line)
    sb=I(ell(p,(0,1.5,-1.2),(7.75,7.5,8.7)),-(3.0-z),.4);sb=I(sb,-(y+1.6),.4)
    d=U(d,sb,.3);d=U(d,h,.35)
    my=-7.15;m=mir(p)
    d=U(d,path(m,[(.25,my+1.0,9.3),(1.5,my+.85,9.0),(2.95,my+.55,8.1)],[.3,.42,.22])-groove(p,x*.9+y*.4,.05,.6),.25)     # light moustache
    d=U(d,ell(p,(0,my-1.75,8.75),(1.15,1.05,.72))-groove(p,x,.09,.55),.18)                                                      # soul patch
    return d
def third(p):
    f=dict(wide=1.0,jaw=1.08,chin_y=-.3,brow=1.3,open=.45,nose_l=1.0,nose_w=1.03,smile=0.,mouth_y=-6.8,ear=1.,ear_out=.15,arch=.0);d=head(p,f);x,y,z=p[...,0],p[...,1],p[...,2];m=mir(p)
    # short sides, a combed quiff on top
    h=ell(p,(0,6.2,-.8),(7.75,6.5,9.2));h=U(h,ell(p,(.3,9.9,2.2),(5.3,3.1,5.6)),1.3);h=U(h,path(p,[(-4.0,9.3,6.2),(0,10.6,7.2),(4.2,9.5,6.0)],[1.2,1.75,1.2]),1.)
    line=y-(7.1-.05*x*x+np.where(z<3.0,(z-3.0)*1.5,0));h=I(h,-line*.8,.5);h=h-groove(p,.95*x+.12*z,.2,1.55,.4)*ss(0,1.5,line)
    sb=I(ell(p,(0,1.2,-1.),(7.72,7.6,8.6)),-(3.4-z),.4);sb=I(sb,-(y+2.),.4);d=U(d,sb,.3);d=U(d,h,.35)
    # full, square beard
    my=-6.8;b=ell(p,(0,-8.6,3.6),(6.7,5.3,6.4));b=U(b,ell(p,(0,-12.2,5.6),(4.4,2.9,3.6)),1.8);b=U(b,ell(m,(5.6,-5.6,1.6),(1.75,4.6,3.2)),1.2)
    edge=y-(-4.9+.55*np.clip(np.abs(x)-3.2,0,9)*1.0);b=I(b,edge*.75,.5);hole=ell(p,(0,my-.15,9.7),(2.3,.42,1.2));b=S(b,hole,.3)
    b=b-groove(p,.95*x*(1+.03*(y+8))+.25*np.sin(y*.7),.24,1.35,.9);d=U(d,b,.3)
    d=U(d,path(m,[(0,my-.5,9.35),(1.3,my-.45,9.1),(2.3,my-.2,8.5)],[.42,.38,.2]),.25)      # closed lips, level
    d=U(d,path(m,[(.1,my+1.15,9.6),(1.6,my+.95,9.45),(3.35,my+.25,8.2),(4.0,my-1.0,7.4)],[.5,.6,.55,.45])-groove(p,x*.8+y*.9,.1,.8),.25)
    return d
def second(p):
    f=dict(wide=1.03,jaw=1.02,chin_y=.15,brow=.85,open=.46,nose_l=.95,nose_w=1.02,smile=0.,mouth_y=-6.6,mouth_w=2.65,ear=.95,ear_out=.1,arch=.15);d=head(p,f);x,y,z=p[...,0],p[...,1],p[...,2];m=mir(p)
    d=U(d,ell(p,(0,5.4,-.6),(7.75,7.4,9.1)),1.)     # smooth, well shaped crown
    my=-6.6;b=ell(p,(0,-7.6,3.0),(6.55,4.9,6.3));b=U(b,ell(p,(0,-10.6,6.0),(3.5,2.4,2.9)),1.4);b=U(b,ell(m,(5.9,-4.8,1.3),(1.25,3.9,2.6)),1.)
    edge=y-(-5.0+.62*np.clip(np.abs(x)-3.3,0,9));b=I(b,edge*.75,.45);b=S(b,ell(p,(0,my-.1,9.6),(2.4,.75,1.6)),.3);b=b-groove(p,.95*x+.3*np.sin(y),.14,1.0,.3);d=U(d,b,.3)
    d=U(d,path(m,[(.1,my+1.1,9.35),(1.6,my+.9,9.15),(3.25,my+.25,8.0),(3.85,my-.9,7.2)],[.4,.46,.42,.36])-groove(p,x*.8+y*.9,.07,.7),.25)
    # glasses: a broad rectangular frame, solid stone rims
    c=A(3.3,.05);q=np.stack([m[...,0]-c[0],m[...,1]-c[1]],-1);bx=np.abs(q)-A(2.0,1.05);r2=np.sqrt((np.maximum(bx,0)**2).sum(-1))+np.minimum(bx.max(-1),0)-.55
    zf=9.75-.055*m[...,0]**2;rim=np.maximum(np.abs(r2)-.27,np.abs(z-zf)-.55);d=np.minimum(d,rim)
    d=np.minimum(d,np.maximum(np.abs(m[...,0])-.95,np.maximum(np.abs(y-.55)-.25,np.abs(z-9.75)-.5)));d=np.minimum(d,cap(m,(5.7,.7,7.8),(8.0,.6,-.4),.32))
    return d
def fourth(p):
    f=dict(wide=1.05,jaw=1.1,chin_y=.1,brow=1.35,open=.5,nose_l=1.0,nose_w=1.14,nose_z=.1,mouth_y=-6.75,mouth_w=2.7,ear=1.,ear_out=.05,arch=-.05);d=head(p,f);x,y,z=p[...,0],p[...,1],p[...,2];m=mir(p)
    d=U(d,ell(m,(4.6,-4.0,4.6),(2.3,2.8,2.6)),1.8)                       # full cheeks
    # thick, tousled hair: a crown of loose clumps and a fringe across the forehead
    h=ell(p,(0,6.4,-.8),(8.5,7.5,9.7));h=U(h,ell(p,(0,9.7,2.6),(6.4,3.4,5.6)),1.4)
    line=y-(6.0+.10*x-.02*x*x+.5*np.sin(1.5*x+.6)+np.where(z<3.2,(z-3.2)*1.2,0));h=I(h,-line*.75,.5)
    for a,b,c,r0 in((-5.2,8.6,4.8,1.6),(-2.6,10.9,5.4,1.7),(.6,11.6,5.0,1.8),(3.4,11.0,4.6,1.7),(5.7,8.7,4.0,1.5),(-1.2,8.8,7.3,1.4),(2.0,8.9,7.1,1.35),(-3.7,7.7,6.7,1.2),(4.3,7.7,6.2,1.15)):h=U(h,cap(p,(a,b,c),(a*.94-.9,b-1.5,c+.55),r0,r0*.55),.6)
    h=h-groove(p,.75*x+.45*y-.2*z,.36,1.9,2.)*ss(-.4,1.,line)
    sb=I(ell(p,(0,1.5,-1.),(8.05,7.7,8.8)),-(3.2-z),.4);sb=I(sb,-(y+2.4),.4);d=U(d,sb,.3);d=U(d,h,.3)
    # short beard with a heavier moustache that joins it
    my=-6.75;b=ell(p,(0,-7.7,2.9),(6.95,4.9,6.4));b=U(b,ell(p,(0,-10.5,5.9),(3.9,2.4,2.9)),1.5);b=U(b,ell(m,(6.1,-5.2,1.2),(1.2,4.2,2.7)),1.)
    edge=y-(-5.6+.6*np.clip(np.abs(x)-3.4,0,9));b=I(b,edge*.75,.5);b=S(b,ell(p,(0,my-.18,9.6),(2.35,.7,1.5)),.3);b=b-groove(p,.95*x+.3*np.sin(y),.13,1.0,1.3);d=U(d,b,.3)
    d=U(d,path(m,[(.12,my+1.15,9.45),(1.7,my+.95,9.25),(3.35,my+.25,8.1),(3.95,my-1.0,7.3)],[.46,.58,.52,.42])-groove(p,x*.8+y*.9,.09,.75),.25)
    return d
HEADS=dict(fourth=fourth,first=first,third=third,second=second)
