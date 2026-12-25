"""Intersections as real shapes: pavement, kerbed islands, paths, grass edges and paint. Metres, x right, z down."""
import numpy as np, shapely
from shapely.geometry import LineString,Polygon,Point,box
from shapely.ops import unary_union
A=np.asarray; unit=lambda v:A(v,float)/np.hypot(*v); right=lambda t:A([-t[1],t[0]])
def buf(l,h,cap=2): return LineString(l).buffer(h,cap_style=cap,join_style=1,quad_segs=10)
def close(g,r): return g.buffer(r,quad_segs=10).buffer(-r,quad_segs=10)
def soft(g,r): return g.buffer(-r,quad_segs=8).buffer(r,quad_segs=8)
def bez(a,b,c,d,n=28):
    t=np.linspace(0,1,n)[:,None];return (1-t)**3*A(a)+3*(1-t)**2*t*A(b)+3*(1-t)*t*t*A(c)+t**3*A(d)
def off(l,o):
    l=A(l,float);t=np.gradient(l,axis=0);t/=np.hypot(*t.T)[:,None];return l+np.c_[-t[:,1],t[:,0]]*(np.asarray(o)[:,None] if np.ndim(o) else o)
def dash(l,on,gap):
    s=LineString(l);r=[];d=0
    while d+on<=s.length: r.append(A(shapely.ops.substring(s,d,d+on).coords));d+=on+gap
    return r
def polys(g): return [p for p in getattr(g,'geoms',[g]) if p.geom_type=='Polygon' and p.area>.02]
def tris(g,cell=5):
    out=[]
    for p in polys(g):
        x0,z0,x1,z1=p.bounds
        for i in np.arange(np.floor(x0/cell),np.ceil(x1/cell)):
            for j in np.arange(np.floor(z0/cell),np.ceil(z1/cell)):
                c=p.intersection(box(i*cell,j*cell,(i+1)*cell,(j+1)*cell))
                for q in polys(c):
                    for t in shapely.constrained_delaunay_triangles(q).geoms: out.append(A(t.exterior.coords)[:3])
    return out
class J:
    def __init__(s,c): s.c=A(c,float);s.pave=[];s.paint={'w':[],'y':[]};s.isl=[];s.path=[];s.clip=None;s.items=[];s.keep=[];s.kerb=False
    def line(s,l,w=.12,c='w',on=0,gap=0):
        for q in (dash(l,on,gap) if on else [l]):
            if len(q)>1: s.paint[c].append(buf(q,w/2))
    def poly(s,p,c='w'): s.paint[c].append(Polygon(p))
    def island(s,g,top='grass'):
        for p in polys(g): s.isl.append((p,top))
    def out(s):
        P=unary_union(s.pave);I=unary_union([i for i,_ in s.isl]) if s.isl else Polygon();W=unary_union(s.path) if s.path else Polygon()
        c=s.c.round().astype(int);R=lambda T:[int(round((v-c[k%2])*20)) for t in T for q in t for k,v in enumerate(q)]
        road=P.difference(I);skirt=P.buffer(7 if s.kerb else 4.5).difference(P)
        if s.clip is not None: skirt=skirt.difference(s.clip)
        W=W.difference(P.buffer(.25)).simplify(.08);P=P.simplify(.04);skirt=skirt.simplify(.05)
        o={'c':c.tolist(),'road':R(tris(road.simplify(.04),7)),'edge':R(tris(skirt.difference(W),7)),'path':R(tris(W,7)),'kerb':int(s.kerb),'isl':[],'rim':[],'paint':{}}
        for p,top in s.isl: o['isl'].append([top,R([A(p.exterior.coords)[:-1]]),R(tris(p,6))])
        for p in polys(P): # the pavement's own outline, for kerbs
            for ring in [p.exterior,*p.interiors]:
                q=A(ring.simplify(.03).coords);
                if s.clip is not None:
                    l=LineString(q).difference(s.clip.buffer(.3));l=[A(g.coords) for g in getattr(l,'geoms',[l]) if g.length>.5]
                else: l=[q]
                # keep the pavement on the left-hand side of every piece
                for g in l:
                    m=len(g)//2;a,b=g[m-1],g[m];t=unit(b-a);
                    if P.contains(Point(*((a+b)/2+right(t)*.2))): g=g[::-1]
                    o['rim'].append(R([g]))
        for k,l in s.paint.items():
            if l: o['paint'][k]=R(tris(unary_union(l).intersection(road.buffer(-.05)),30))
        o['fill']=[int(round(v*10)) for v in P.union(I).buffer(1).simplify(.6).geoms[0].exterior.coords.__array__().ravel()] if P.union(I).buffer(1).geom_type!='Polygon' else [int(round(v*10)) for v in A(P.union(I).buffer(1).simplify(.6).exterior.coords).ravel()]
        o['items']=s.items;return o
def cross(X,t,cx,slips,half=4.3,reach=95,fk=6.05,r=7,tee=False,taper=()):
    """X: where the roads meet; t: way out along the route; cx: along the other road, to the right-hand side of the way out.
    slips: (along t sign, across sign, distance on the route, distance on the other road)"""
    j=J(X);X=A(X,float);t=unit(t);cp,cn=unit(cx[0]),unit(cx[1]);n=right(t);dr=lambda c:cp if c>0 else cn;at=lambda a,b:X+t*a+dr(b)*abs(b)
    tp=[(-125,3.4),(-95,fk),(0,fk)]+([] if tee else [(95,fk),(125,3.4)]);main=Polygon([at(a_,0)+n*h_ for a_,h_ in tp]+[at(a_,0)-n*h_ for a_,h_ in tp[::-1]]);lim=reach
    j.clip=unary_union([buf([at(-400,0),at(0 if tee else 400,0)],9 if not tee else 6),buf([at(0,-400),at(0,-lim+.1)],20),buf([at(0,lim-.1),at(0,400)],20)])
    sidehalf=[half,half,3.5] ;prof=np.array([[-lim,3.5],[-lim+25,half],[0,half],[lim-25,half],[lim,3.5]])
    side=Polygon([at(0,b)+t*h for b,h in prof]+[at(0,b)-t*h for b,h in prof[::-1]])
    base=close(unary_union([main,side]),r)
    pv=[base];holes=[]
    for st,sc,dm,dc in slips:
        o1=7.4;o2=2.6
        a=at(st*dm,0)+n*sc*o1;b=at(0,sc*dc)+t*st*o2;q=at(st*o2,0)+dr(sc)*o1 # where the two tangents meet
        k=.62;l=bez(a,a+(q-a)*k,b+(q-b)*k,b);w=2.9
        ext=np.vstack([a-(q-a)/np.hypot(*(q-a))*22+n*sc*-2.2,l[0:1]-(q-a)/np.hypot(*(q-a))*2,l,b-(q-b)/np.hypot(*(q-b))*25])
        s=buf(l,w);lead=Polygon([at(st*(dm+58),0)+n*sc*3.6,at(st*(dm+34),0)+n*sc*5.9,at(st*(dm+8),0)+n*sc*(o1+w),at(st*(dm-6),0)+n*sc*(o1+w-.3),at(st*(dm-6),0)+n*sc*4,at(st*(dm+45),0)+n*sc*3.5])
        tail=Polygon([b+t*st*w,at(0,sc*(dc+28))+t*st*3.6,at(0,sc*(dc+28)),at(0,sc*(dc-6)),at(0,sc*(dc-6))+t*st*(o2+w-.2)])
        g=unary_union([base,s,lead,tail]);hs=[Polygon(i) for p in polys(g) for i in p.interiors];h=max(hs,key=lambda p:p.area)
        isl=soft(h.buffer(-.7),.9);isl=max(polys(isl),key=lambda p:p.area);j.island(isl)
        pv.append(unary_union([s,lead,tail,h]))
        # paint: the lane's edge lines, the V before the island's nose
        inward=right(unit(l[14]-l[13]));sg=1 if np.dot(inward,X-l[14])>0 else -1
        j.line(off(l,-sg*2.35));g=LineString(off(l,sg*2.0)).intersection(isl.buffer(2.2));g=max(getattr(g,'geoms',[g]),key=lambda q:q.length);j.line(A(g.coords))
        C=A(isl.exterior.coords);nose=C[np.argmax((C-X)@(t*st))];nose2=C[np.argmax((C-X)@(dr(sc)))]
        for N,u,v in((nose,t*st,n*sc),(nose2,dr(sc),t*st)):
            tip=N+u*7.5
            for e in(-1,1): j.poly([tip-u*.0+v*e*.0,tip-u*1.1,N+u*1.2+v*e*1.75-u*.0,N+u*2.3+v*e*1.9][:4] if 0 else [tip,tip-u*1.3,N+u*1.6+v*e*1.6,N+u*2.6+v*e*1.75])
        for a_ in (() if tee else np.arange(11,dm-26,4.2)): # white hatching between the lane and the island
            j.poly([at(st*a_,0)+n*sc*3.7,at(st*(a_+.45),0)+n*sc*3.7,at(st*(a_+2.6),0)+n*sc*6.0,at(st*(a_+2.15),0)+n*sc*6.0])
        j.keep.append((nose,nose2,t*st,dr(sc)))
    j.pave=[close(unary_union(pv),4)]
    # the other road: double yellow, white edges, stop bars
    for sc in(-1,1):
        if tee and 0: continue
        for e in(-.15,.15): j.line([at(0,sc*9.5)+t*e,at(0,sc*lim)+t*e],.11,'y')
        hold=[d for a,b,_,d in slips if b==sc]
        for e in(-1,1):
            sl=any(b==sc and a==e for a,b,_,d in slips);d0=max([d for a,b,_,d in slips if b==sc and a==e] or [0])
            j.line([at(0,sc*(12 if not sl else 13))+t*e*3.45,at(0,sc*(lim if not sl else d0-4))+t*e*3.45])
            if sl: j.line([at(0,sc*(d0+20))+t*e*3.45,at(0,sc*lim)+t*e*3.45])
    j.at=at;j.t=t;j.dr=dr;j.n=n;return j
