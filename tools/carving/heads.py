"""Four granite heads (centimetres; x to the viewer's right, y up from the eyes, z towards the viewer).
The front of each face follows measured proportions (a private file); hair, beards, ears and glasses are modelled on top.
head(name)(p) -> distance, tone (1 = bare stone, less = the darker, rougher stone of hair)"""
import numpy as np
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import map_coordinates,gaussian_filter
from skimage.measure import points_in_poly
from shapes import WORK,L,A,ell,cap,path,U,S,I,mir,ss,wob
# where 478 points of each calm face lie, in centimetres: first, second, third, fourth. That file belongs to the four people and is not in this repository
FACES=dict(np.load(WORK+'faces.npz'))
OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
UP=([33,246,161,160,159,158,157,173,133],[263,466,388,387,386,385,384,398,362]);LO=([33,7,163,144,145,153,154,155,133],[263,249,390,373,374,380,381,382,362])
BRU=([70,63,105,66,107],[300,293,334,296,336]);BRL=([46,53,52,65,55],[276,283,282,295,285])
LIPO=[61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146];LIU=[78,191,80,81,82,13,312,311,310,415,308];LIL=[78,95,88,178,87,14,317,402,318,324,308]
GX,GY,GS=(-9.6,9.6),(-15.,10.),.04
xs=np.arange(GX[0],GX[1],GS);ys=np.arange(GY[0],GY[1],GS);XX,YY=np.meshgrid(xs,ys);Q2=np.stack([XX,YY],-1)
def seg(pts,r=None):
    """distance to a polyline in the drawing plane, and how far along (0..1)"""
    p=np.array(pts,float)[:,:2];d=np.full(XX.shape,1e9);s=np.zeros(XX.shape);n=len(p)-1
    for i in range(n):
        a,b=p[i],p[i+1];e=b-a;h=np.clip(((Q2-a)@e)/(e@e+1e-9),0,1);q=np.hypot(*np.moveaxis(Q2-a-h[...,None]*e,-1,0));k=q<d;d=np.where(k,q,d);s=np.where(k,(i+h)/n,s)
    return d,s
def poly(pts):
    p=np.array(pts,float)[:,:2];d,_=seg(np.vstack([p,p[:1]]));m=points_in_poly(Q2.reshape(-1,2),p).reshape(XX.shape);return np.where(m,-d,d)
def smooth(P,n=4):
    """a fuller curve through a few points"""
    from scipy.interpolate import make_interp_spline
    P=np.array(P,float);t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P[:,:2],axis=0),axis=1))];return make_interp_spline(t,P,k=min(3,len(P)-1))(np.linspace(0,t[-1],(len(P)-1)*n+1))
G=lambda d,w:np.exp(-(d/w)**2)
def strands(s,wl,seed=0,w=None):
    """carved locks: rounded tufts with sharp valleys, uneven in width and depth"""
    w=0 if w is None else w;a=np.abs(np.sin((s+.22*wl*np.sin(s*.7/wl+seed)+w)*np.pi/wl));b=np.abs(np.sin((s*1.13+w*.6)*np.pi/wl*2.6+seed));return (a**.55-.62)+.35*(b**.7-.6)
P0=dict(eye=1.,lid=1.,crow=.5,fold=.6,browup=.32,browtone=.6,line=.3,nose=1.,sock=.55,bags=.4)
PAR=dict(
 first=dict(P0,crow=.75,fold=.95,browup=.34,browtone=.5,bags=.65,line=.35,nose=1.09,sock=.65,bulb=.42,eye=1.12,jaw=-.35),
 third=dict(P0,liptone=.22,lipz=.75,browup=.44,browtone=.45,crow=.5,fold=.35,sock=.75,line=.35),
 fourth=dict(P0,liptone=.3,wide=1.06,bulb=.3,browup=.52,browtone=.3,crow=.25,fold=.55,eye=1.18,sock=.6),
 second=dict(P0,liptone=.22,browup=.24,browtone=.66,crow=.35,fold=.5,sock=.55,line=.2))
def front(name):
    P=FACES[name].copy();P[:,2]=P[:,2]*1.12+8.5;f=PAR[name];K=P[:468]
    nz=np.exp(-((K[:,0]/2.2)**2+((K[:,1]+3.6)/2.6)**2));K[:,2]+=.9*(f['nose']-1)*8*nz+.25*nz;K[:,0]*=f.get('wide',1.)
    # lips closed and level: the inner edges meet in one calm line
    mu,ml=K[LIU].copy(),K[LIL].copy();gap=(mu-ml)*[0,1,0];md=(mu+ml)/2;md[:,1]=md[5,1]+(md[:,1]-md[5,1])*.35
    y0=md[5,1];g0=abs(gap[5,1]);K[LIU]=md+[0,.05,0];K[LIL]=md-[0,.05,0]
    for ids,sg_ in(([61,185,40,39,37,0,267,269,270,409,291],-1),([375,321,405,314,17,84,181,91,146],1)):K[ids,1]+=sg_*g0*(.35 if sg_<0 else .75)*np.exp(-(K[ids,0]/2.2)**2)
    P[:468]=K;inner=poly(P[OVAL])[np.clip(((K[:,1]-GY[0])/GS).astype(int),0,len(ys)-1),np.clip(((K[:,0]-GX[0])/GS).astype(int),0,len(xs)-1)]
    keep=inner<-.75;K=np.vstack([K[keep]]);_,i=np.unique(np.round(K[:,:2],1),axis=0,return_index=True);st=6;r=RBFInterpolator(K[i,:2],K[i,2],smoothing=.03,kernel='thin_plate_spline');sub=Q2[::st,::st];Z=r(sub.reshape(-1,2)).reshape(sub.shape[:2])
    Z=map_coordinates(Z,[(YY-GY[0])/GS/st,(XX-GX[0])/GS/st],order=3,mode='nearest');T=np.ones_like(Z);g=lambda ids:P[ids]
    tip=P[4];Z+=f.get('bulb',.15)*np.exp(-(((XX-tip[0])/1.05)**2+((YY-tip[1]-.1)/.95)**2));ov=poly(P[OVAL]);Z=np.where(ov>-1.3,gaussian_filter(Z,12),Z);w_=ss(-2.2,-1.,ov);Z=Z*(1-w_)+gaussian_filter(Z,14)*w_
    zat=lambda x,y:map_coordinates(Z,[[(y-GY[0])/GS],[(x-GX[0])/GS]],order=1)[0]
    for s in(0,1):
        sg=1 if s else -1;up,lo=smooth(g(UP[s])),smooth(g(LO[s]));ir=P[473 if s else 468];c=(up.mean(0)+lo.mean(0))/2;inn,out=P[362 if s else 133],P[263 if s else 33]
        # deeper sockets: under the brow, and by the root of the nose
        Z-=f['sock']*1.0*np.exp(-(((XX-c[0]+sg*.5)/1.9)**2+((YY-c[1]-.75)/.85)**2))+f['sock']*.7*np.exp(-(((XX-inn[0]+sg*.15)/.75)**2+((YY-inn[1]-.35)/1.1)**2))
        zc=zat(c[0],c[1]);mid=(up+lo)/2;hh=f['eye']
        u2=up.copy();u2[:,1]=mid[:,1]+(up[:,1]-mid[:,1])*hh;l2=lo.copy();l2[:,1]=mid[:,1]+(lo[:,1]-mid[:,1])*hh
        e=poly(np.vstack([u2,l2[::-1][1:-1]]));rr=np.hypot(XX-c[0],(YY-c[1])*1.05)
        ball=zc-.02-.16*rr**2-.1
        ri=np.hypot(XX-ir[0],YY-ir[1]);ball=ball-.42*(1-ss(.36,.60,ri))+.36*(1-ss(.10,.20,np.hypot(XX-ir[0]+.16,YY-ir[1]-.16)))+.05*G(ri-.68,.08)
        du,su=seg(u2);dl,sl=seg(l2);taper=lambda q:np.sin(np.clip(q,0.02,.98)*np.pi)**.5
        Z=Z+(.42*f['lid']*G(du,.24)*taper(su)+.24*G(dl,.2)*taper(sl))
        cr=u2.copy();cr[:,1]+=.52*taper(np.linspace(0,1,len(cr)))+.05;dc,sc=seg(cr);Z-=.26*G(dc,.13)*taper(sc)
        w=ss(-.03,.05,-e);Z=Z*(1-w)+ball*w;T=T*(1-.18*w*(1-ss(.42,.62,ri)))
        # below the eye, and at its outer corner
        b=l2.copy();b[:,1]-=.75*taper(np.linspace(0,1,len(b)))+.1;db,sb=seg(b);Z-=.12*f['bags']*G(db,.18)*taper(sb)
        for a,l in((.55,1.3),(.1,1.5),(-.4,1.35)):
            q=out[:2]+np.array([sg*.35,.02]);d_,s_=seg([q,q+np.array([sg*np.cos(a),np.sin(a)])*l]);Z-=.13*f['crow']*G(d_,.075)*np.sin(np.clip(s_,.03,1)*np.pi)**.5
        # eyebrows
        a,b=smooth(g(BRU[s])),smooth(g(BRL[s]));a[:,1]+=.06;a[:,1]-=.12*f['browup'];b[:,1]-=.5*(f['browup']-.2);e=poly(np.vstack([a,b[::-1]]));m=ss(-.22,.22,-e-.0);un,_=seg((a+b)/2)
        ang=strands(XX*sg*.75-YY*.55,.42,s)*.10;Z+=m*(f['browup']+ang);T*=1-(1-f['browtone'])*m
        # fold beside the mouth
        al=P[358 if s else 129];co=P[291 if s else 61];l=smooth([al+[sg*.12,.35,0],al+[sg*.75,-.75,0],co+[sg*.75,.55,0],co+[sg*.95,-.65,0]]);d_,s_=seg(l);Z-=.24*f['fold']*G(d_,.24)*np.sin(np.clip(s_*.85+.12,0,1)*np.pi)**.6;Z+=.16*f['fold']*np.exp(-(((XX-l[5,0]-sg*.6)/.6)**2+((YY-l[5,1])/1.1)**2))
        # wing of the nose, nostril
        w1=P[[49,48,64,98]] if not s else P[[279,278,294,327]];d_,s_=seg(smooth(w1+np.array([sg*.12,0,0])));Z-=.20*G(d_,.15)
        n=(P[97 if not s else 326]+P[98 if not s else 327])/2;Z-=.75*np.exp(-(((XX-n[0])/.42)**2+((YY-n[1]-.06)/.24)**2)**1.5)
    for k,y in enumerate((3.7,4.6)):Z-=.09*f['line']*G(YY-y-.12*np.cos(XX*.9+k),.1)*ss(3.4,1.5,np.abs(XX))
    # lips: a clear closed line, firm edges
    lo_=poly(smooth(P[LIPO+[61]],2)[:-1]);T*=1-f.get('liptone',0)*ss(-.05,.15,-lo_);Z+=.16*ss(-.05,.2,-lo_)+f.get('lipz',.0)*ss(1.1,-.2,lo_);md=(P[LIU]+P[LIL])/2;d_,s_=seg(smooth(md));Z-=.23*G(d_,.12)*ss(0,.06,s_)*ss(1,.94,s_);T*=1-.12*ss(0,.1,-lo_)
    for q in(md[0],md[-1]):Z-=.10*np.exp(-(((XX-q[0])/.25)**2+((YY-q[1])/.2)**2))
    phx=(P[0]+P[2])/2;Z-=.10*np.exp(-(((XX-phx[0])/.22)**2+((YY-phx[1])/.5)**2))
    return dict(Z=Z,T=T,P=P,ov=ov,lip=lo_,f=f)
def base(p,F,wide=0.):
    """skull, jaw, neck and the measured face"""
    x,y,z=p[...,0],p[...,1],p[...,2];P=F['P'];m=mir(p);c=[(YY.shape[0]-1),(XX.shape[1]-1)]
    iy=np.clip((y-GY[0])/GS,0,c[0]);ix=np.clip((x-GX[0])/GS,0,c[1]);lk=lambda a:map_coordinates(a,[iy,ix],order=1)
    if 'gn' not in F:
        a,b=np.gradient(gaussian_filter(F['Z'],2),GS);F['gn']=1/np.sqrt(1+np.clip(a*a+b*b,0,6.))
    Z,gn,ov,T=lk(F['Z']),lk(F['gn']),lk(F['ov']),lk(F['T']);out=np.hypot(x-np.clip(x,*GX),y-np.clip(y,*GY))
    ch=(P[454,0]-P[234,0])/2+.35+wide;jw=(P[397,0]-P[172,0])/2+F['f'].get('jaw',0);cy=P[152,1]
    d=ell(p,(0,2.9,-.9),(ch+.35,8.4,9.3));d=U(d,ell(p,(0,-3.2,.6),(ch-.35,7.6,6.8)),1.6);d=U(d,cap(m,(jw-1.0,-6.6,.6),(1.5,cy+1.9,5.6),1.7,1.5),2.2)
    f=np.maximum((z-Z)*gn,(ov+.0)*.75)+0;f=np.where(z<2.2,np.maximum(f,2.2-z),f)+out;k=1.3*ss(-2.3,-.6,ov)+.02;f=f+1.2*ss(-1.3,.1,ov);d=np.where(ov<-2.3,np.where(z>4.2,f,U(f,d,.6)),U(f,d,k))
    d=U(d,cap(p,(0,-9,-2.4),(0,-19,-3.6),5.3,6.6),1.4);return d,np.where((z>1.5)&(ov<.1),T,1.),lk(F['lip'])
def ears(p,ex,s=1.,o=0.,y0=-.6):
    m=mir(p);q=lambda X,Y,Z:(ex+X+o*(.5+.3*Y*0+.35*X),y0+Y*s,-.9+Z*s)
    e=U(ell(m,q(.15,.8,-.2),(.7,2.55*s,1.6*s)),ell(m,q(.05,-1.95,.35),(.55,1.15*s,.85*s)),.7);e=S(e,ell(m,q(.85,.6,.25),(.7,1.7*s,.95*s)),.3)
    e=U(e,path(m,[q(.35,.5,1.2),q(.6,2.05,1.15),q(1.0,3.05,.1),q(1.1,2.2,-1.35),q(.9,.2,-1.55),q(.55,-1.7,-.6)],[.2,.28,.36,.38,.33,.28]),.25);return U(e,ell(m,q(.45,-.5,.95),(.33,.6,.33)),.2)
def beard(p,d,F,thick,top,seed,wl=1.,ear=1.2,hole=.18,lipy=0,grow=1.,moust=1.25,low=-14.2):
    """the face pushed outwards where the beard grows, combed downwards"""
    x,y,z=p[...,0],p[...,1],p[...,2];P=F['P'];ax=np.abs(x);my=P[13,1];nb=P[2,1]
    yb=np.interp(ax,[0,1.2,2.6,3.6,5.2,6.4,7.4],[nb-.45,nb-.5,nb-1.0,top-1.2,top,top+1.5,top+3.2]);yb=yb+.12*np.sin(x*3.1+seed)
    m=ss(-.35,.45,yb-y)*ss(-3.8,-2.0,z)*ss(low,low+1.6,y+.55*np.clip(z,-3,6)*0)*np.where(z<P[152,2]-3.6,ss(P[152,1]+.4,P[152,1]+2.2,y),1.);lk=LIPV(p,F);lipm=np.where(z>3,ss(-.12,.7,lk),1.);m=m*lipm
    w=.55*wob(p,.45,seed);s=x*(1+.02*(y+8))+.25*w+np.sign(x)*.12*(y+7);g=strands(s,wl,seed,.12*w)*.16+strands(s+.3*np.sin(y*1.6+seed),wl*.42,seed+1)*.06
    t=thick*(.55+.45*ss(-6,-9.5,y))*(.12+.88*ss(.0,1.5,yb-y))*np.where((y>my)&(ax<3.4),moust,1.);return d-m*(t+g*grow)*.95,m
def LIPV(p,F):
    return map_coordinates(F['lip'],[np.clip((p[...,1]-GY[0])/GS,0,YY.shape[0]-1),np.clip((p[...,0]-GX[0])/GS,0,XX.shape[1]-1)],order=1)
def tuft(p,pts,r,k=.5):return path(p,pts,r)
def mixtone(T,m,t):return T*(1-m)+t*m
CACHE={}
def head(name):
    if name not in CACHE:CACHE[name]=front(name)
    F=CACHE[name];return lambda p:globals()['h_'+name](p,F)
def lay(d,T,h,t,k):
    m=ss(k*.6,-k*.6,h-d);return U(d,h,k),mixtone(T,m,t)
def h_first(p,F):
    x,y,z=p[...,0],p[...,1],p[...,2];d,T,lp=base(p,F);d,T=U(d,ears(p,6.9,1.08,.55),.35),T
    # short, greying sides
    sm=ss(-.3,.5,np.maximum(3.6-z+.18*(y-2),-9))*ss(-2.4,-1.2,y-.0*z)*ss(-1.2,.6,y+1.6+np.where(z<-1.5,3,0));sm=np.where(z<-2.2,ss(-8.5,-7.5,y),sm);d=d-sm*(.32+.05*strands(.6*y+.8*z,.7,3));T=mixtone(T,sm,.80)
    # long on top: a deep wave combed up from the forehead and over to the viewer's left, hanging past the temple
    h=ell(p,(-.3,6.6,-1.4),(7.35,5.9,8.6))
    for a,r in(([(4.9,7.4,5.0),(3.2,9.9,6.6),(-.4,11.2,6.9),(-4.3,10.2,5.9),(-7.2,7.0,4.0)],[.9,1.75,2.1,1.95,1.0]),([(3.9,7.3,6.7),(1.6,9.2,8.2),(-1.8,9.7,8.2),(-5.0,8.2,6.7),(-7.7,5.1,4.4)],[.6,1.25,1.5,1.35,.55]),([(4.8,9.3,2.6),(.8,11.7,3.2),(-3.9,11.0,2.4),(-7.3,8.2,.8)],[1.2,2.1,2.0,1.1])):h=U(h,path(p,a,r),.9)
    line=y-(6.55+.13*(x+1)-.045*(x-.6)**2*np.where(x>0,1.3,.75)+np.where(z<3.6,(z-3.6)*.9,0));h=I(h,-line*.75,.6)
    s=y*.92+.32*x+.055*(x+1)**2-.42*z;w=wob(p,.38,1.);h=h-(.40*strands(s,1.7,1.,.35*w)+.14*strands(s+.2*w,.6,2.))*ss(-.5,.9,line);d,T=lay(d,T,h,.56,.4)
    # loose strands over the forehead
    for q,r in(([(-3.4,8.7,7.9),(-4.3,7.0,7.5),(-5.3,5.4,6.5)],[.5,.38,.16]),([(-1.6,8.6,8.4),(-2.9,7.0,8.2),(-3.5,5.9,7.7)],[.42,.3,.12])):d,T=lay(d,T,path(p,q,r),.64,.3)
    P=F['P'];my=P[13,1];ax=np.abs(x)
    g=strands(x*.95+np.sign(x)*(y-my)*.5,.42,2.)*.07;m=ss(.75,.35,np.abs(y-(P[0,1]+.62-.17*ax-.03*ax**2))*1.15)*ss(3.3,2.6,ax)*(z>4)*ss(.0,.2,lp);d=d-m*(.17+g);T=mixtone(T,m*.85,.5)          # light moustache
    b=P[17,1]-.62;m=ss(1.12,.72,np.hypot(x/1.15,(y-b)/.72))*(z>4)*ss(.0,.2,lp);d=d-m*(.42+1.3*g);T=mixtone(T,m,.4)                      # soul patch
    m=ss(1.1,.6,np.hypot(x/2.6,(y-P[152,1]-.9)/1.1))*(z>4);d=d-m*(.06+.6*g);T=mixtone(T,m*.45,.7);return d,T
def h_third(p,F):
    x,y,z=p[...,0],p[...,1],p[...,2];ax=np.abs(x);P=F['P'];d,T,lp=base(p,F,.1);d=U(d,ears(p,7.05,1.02,.3),.35)
    sm=ss(-.3,.5,3.2-z+.10*(y-2))*ss(-1.8,-.6,y);sm=np.where(z<-2.2,ss(-8.5,-7.5,y),sm);d=d-sm*(.42+.05*strands(z+.3*y,.7,3));T=mixtone(T,sm,.62)
    # short hair, brushed up and forward, with a high hairline that runs back over the temples
    h=ell(p,(0,6.9,-1.6),(6.9,5.5,8.2));h=U(h,path(p,[(-4.6,10.0,3.6),(-2.0,11.3,5.0),(1.6,11.5,5.2),(4.6,10.2,3.6)],[1.4,1.65,1.65,1.4]),1.2);h=U(h,path(p,[(-2.7,9.9,6.1),(0,10.4,7.0),(2.9,9.9,6.0)],[1.0,1.3,1.0]),.9)
    line=y-(8.15+.35*np.cos(x*1.2)-.012*x*x-.0*x+np.where(ax>3.2,(ax-3.2)*-.25,0)+np.where(z<3.9,(z-3.9)*1.35,0));h=I(h,-line*.8,.5)
    w=wob(p,.5,4.);s=.95*x+.22*z+.12*y;h=h-(.26*strands(s,1.15,.4,.3*w)+.1*strands(s,.45,1.,.2*w))*ss(-.2,1.,line);d,T=lay(d,T,h,.52,.4)
    # full beard: broad over the jaw, long under the chin
    cy=P[152,1];b=U(ell(p,(0,cy+1.6,3.4),(6.2,4.3,5.6)),ell(p,(0,cy-.9,5.4),(4.6,2.9,3.6)),1.6);d2=np.where(y<-6.2,U(d,b,1.0),U(d,b+ (y+6.2)*1.2,1.0))
    m0=ss(-.3,.4,LIPV(p,F));m0=np.maximum(m0,ss(1.2,2.2,P[13,1]-y));d2=np.where(z>6.4,d2*m0+d*(1-m0),d2);m=ss(.25,-.25,d2-d+.12);T=mixtone(T,m,.66)
    d,m=beard(p,d2,F,.95,-4.4,.9,1.15,grow=1.5,moust=.85,low=-17.);T=mixtone(T,m,.6);return d,T
def h_fourth(p,F):
    x,y,z=p[...,0],p[...,1],p[...,2];ax=np.abs(x);d,T,lp=base(p,F,.35);d=U(d,ell(mir(p),(4.1,-4.3,4.7),(2.2,2.5,2.4)),1.6);d=U(d,ears(p,7.1,1.,.1),.35)
    sm=ss(-.3,.5,3.7-z)*ss(-2.6,-1.4,y);sm=np.where(z<-2.2,ss(-9.,-8.,y),sm);d=d-sm*(.6+.12*strands(.8*z+.5*y,.9,3));T=mixtone(T,sm,.42)
    # thick, tousled dark hair: loose clumps in every direction and a broken fringe
    h=ell(p,(0,6.2,-1.3),(8.5,6.6,9.0));h=U(h,ell(p,(0,9.0,2.3),(6.9,3.9,5.6)),1.4)
    line=y-(5.55+.07*x-.028*x*x+.40*np.sin(1.7*x+.6)+.2*np.sin(3.9*x)+np.where(z<3.7,(z-3.7)*1.0,0));h=I(h,-line*.75,.45)
    R=np.random.default_rng(5)
    for a,b,c,r0 in((-6.6,7.2,3.2,1.5),(-5.3,10.0,4.2,1.7),(-2.7,12.0,4.2,1.8),(.6,12.7,3.9,1.8),(3.6,11.9,3.8,1.75),(6.0,9.7,3.4,1.65),(7.0,6.8,2.2,1.4),(-7.1,4.6,.9,1.3),(7.1,4.4,.8,1.3),(-1.4,9.7,7.4,1.5),(2.1,9.8,7.2,1.45),(-4.2,8.4,6.6,1.35),(4.9,8.5,6.0,1.3),(-1.2,11.0,-1.,2.3),(3.5,10.9,-1.5,2.2),(-5.0,9.6,-1.5,2.2)):
        an=R.uniform(-1.1,1.1);q=(a*1.02+1.3*np.sin(an),b+(.9 if b>9.6 else -1.2),c+.5);h=U(h,cap(p,(a,b,c),q,r0,r0*.55),.6)
    for a in(-4.6,-3.0,-1.3,.5,2.2,3.9):h=U(h,cap(p,(a+.8,7.6,7.6-.06*a*a),(a-.3,5.0+.35*np.sin(a*2),7.9-.09*a*a),.85,.22),.35)
    w=wob(p,.55,2.);s=.8*x+.38*y-.25*z;s2=.75*x-.5*y+.3*z;h=h-(.26*strands(s,1.5,2.,.5*w)+.16*strands(s2,1.1,.7,.5*w)+.10*strands(s,.5,1.,.3*w))*ss(-.5,.6,line);d,T=lay(d,T,h,.34,.35)
    d,m=beard(p,d,F,.36,-5.0,1.3,.8,moust=1.7);P=F['P'];strong=ss(-5.,-6.4,y)*ss(5.4,3.2,ax);T=mixtone(T,m*(.55+.45*strong),.36);return d,T
def h_second(p,F):
    x,y,z=p[...,0],p[...,1],p[...,2];P=F['P'];m=mir(p);d,T,lp=base(p,F,-.1);d=U(d,ell(p,(0,3.9,-.7),(7.45,6.7,9.0)),1.4);d=U(d,ears(p,7.35,.98,.2),.35)
    d,mb=beard(p,d,F,.62,-4.5,.3,.95,moust=1.0);T=mixtone(T,mb,.68)
    # glasses: a broad rectangular frame
    ex=(P[473,0]-P[468,0])/2;ey=P[468,1]-.15;q=np.stack([m[...,0]-ex-.12,y-ey],-1);bx=np.abs(q)-A(1.95,.95);r2=np.hypot(*np.moveaxis(np.maximum(bx,0),-1,0))+np.minimum(bx.max(-1),0)-.5
    zf=9.55-.05*m[...,0]**2;rim=np.maximum(np.abs(r2)-.25,np.abs(z-zf)-.45);g=np.minimum(rim,np.maximum(np.abs(m[...,0])-(ex-2.2),np.maximum(np.abs(y-ey-.45)-.24,np.abs(z-9.6)-.42)));g=np.minimum(g,cap(m,(ex+2.5,ey+.5,7.6),(7.75,ey+.3,-1.),.3))
    T=np.where(g<d+.02,.42,T);return np.minimum(d,g),T
HEADS=['first','second','third','fourth']
G0=np.array([-11.,-17.5,-12.]);G1=np.array([11.,15.5,12.5]);HS=.12
def bake(n):
    f=head(n);ax=[np.arange(a,b,HS,dtype='f4') for a,b in zip(G0,G1)];D=np.empty([len(a) for a in ax],'f4');T=D.copy();Y,Z=np.meshgrid(ax[1],ax[2],indexing='ij')
    for i,x in enumerate(ax[0]):D[i],T[i]=f(np.stack([np.full_like(Y,x),Y,Z],-1))
    np.savez(WORK+f'b_{n}.npz',D=D,T=T)
if __name__=='__main__':
    for n in HEADS:bake(n)
