/* ---------- Running only: a flat 400 m track in the Panathenaic Stadium in Athens. A marble horseshoe, open at one end, with the Acropolis and Lycabettus beyond it
   (their real shapes, from world_athens.js), a few people clapping in the seats, two athletes stretching, a long jumper, swallows now and then,
   a few other runners practising (Options, "Other runners") and your laps with their times. The stadium and track are drawn here from scratch, not to survey: the track is 400 m
   because that is what was asked for. Nothing makes a background sound ---------- */
const STADIUM=(()=>{
  const RAD=18,LEN=400,S0=(LEN-2*Math.PI*RAD)/2,H=S0/2,LANE=1.22,OUT=RAD+6*LANE; // the line you are measured on is the inner edge
  /* place and heading "s" metres round, "o" metres out from the inner edge; anticlockwise, as on every track */
  function at(s,o){s=(s%LEN+LEN)%LEN;const r=RAD+o,arc=Math.PI*RAD;
    if(s<S0)return[-H+s,r,Math.PI/2];s-=S0;if(s<arc){const a=s/RAD;return[H+r*Math.sin(a),r*Math.cos(a),Math.PI/2+a]}s-=arc;
    if(s<S0)return[H-s,-r,-Math.PI/2];const a=(s-S0)/RAD;return[-H-r*Math.sin(a),-r*Math.cos(a),-Math.PI/2+a]}
  const src=()=>{const pts=[];for(let i=0;i<=800;i++){const p=at(i===800?LEN-1e-6:i*LEN/800,0);pts.push([p[0],p[1],0])}pts.push([pts[800][0]+1,pts[800][1],0]); // a metre more, so the last 5 m step is kept
    return{name:'Panathenaic Stadium, Athens',stadium:1,ring:1,flat:true,pts}};

  /* lines at one distance "r" from the middle of the field: up one straight, round, and back; "shut" closes the other end too */
  const path=(r,shut,x0)=>{const l=[];for(let i=0;i<=12;i++)l.push([x0+(H-x0)*i/12,r]);for(let i=1;i<=24;i++){const a=i/24*Math.PI;l.push([H+r*Math.sin(a),r*Math.cos(a)])}
    for(let i=1;i<=12;i++)l.push([H-(H-x0)*i/12,-r]);if(shut)for(let i=1;i<=24;i++){const a=i/24*Math.PI;l.push([x0-r*Math.sin(a),-r*Math.cos(a)])}return l};
  function ring(g,r0,y0,r1,y1,c,shut,x0=-H,k){const a=path(r0,shut,x0),b=path(r1,shut,x0);for(let i=0;i<a.length-1;i++)g.quad([a[i][0],y0,a[i][1]],[a[i+1][0],y0,a[i+1][1]],[b[i+1][0],y1,b[i+1][1]],[b[i][0],y1,b[i][1]],c,k?k(i):1)}
  const slab=(g,x,y,z,w,h,d,c)=>{const a=x-w/2,b=x+w/2,e=z-d/2,f=z+d/2,t=y+h;g.quad([a,y,e],[b,y,e],[b,t,e],[a,t,e],c,.9);g.quad([a,y,f],[b,y,f],[b,t,f],[a,t,f],c,.95);g.quad([a,y,e],[a,y,f],[a,t,f],[a,t,e],c,.85);g.quad([b,y,e],[b,y,f],[b,t,f],[b,t,e],c);g.quad([a,t,e],[b,t,e],[b,t,f],[a,t,f],c,1.05)};
  /* ---- beyond the open end. The hills are their true size; each stands nearer than in life and closer to the middle of the view, or the
     stands would hide it: "d" metres from the middle of the field, "a" round from straight ahead (plus is left). "real" is how far it is in life and "m"
     how many times larger than life it looks, like a long lens: the shape keeps the outline it really has from here. Left of the middle the Acropolis ---- */
  const SITES={acro:{d:600,a:.115,real:1330,m:2.7},phil:{d:900,a:.47,real:1750,m:1.6},lyc:{d:1150,a:-.25,real:1520,m:1.15}},R2=(a,b,n)=>h2(Math.round(a*7)+n,Math.round(b*7));
  /* one soft light of their own, high and to one side, so that every wall, column and crag reads clearly whatever the hour */
  const SUN=new T.Vector3(.62,.6,.42).normalize(),far=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  function lit(g,turn,eye){const L=SUN.clone().applyAxisAngle(new T.Vector3(0,1,0),-turn),P=g.p,c=g.c,u=new T.Vector3(),v=new T.Vector3();
    for(let i=0;i<P.length;i+=9){u.set(P[i+3]-P[i],P[i+4]-P[i+1],P[i+5]-P[i+2]);v.set(P[i+6]-P[i],P[i+7]-P[i+1],P[i+8]-P[i+2]);u.cross(v).normalize();
      v.set(eye[0]-P[i],eye[1]-P[i+1],eye[2]-P[i+2]);if(u.dot(v)<0)u.negate();const k=.42+.62*Math.max(0,u.dot(L));for(let j=i;j<i+9;j++)c[j]*=k}}
  const where=k=>{const q=SITES[k];return[-Math.cos(q.a)*q.d,Math.sin(q.a)*q.d]};
  const tints=l=>l.map(c=>C(c));
  const LEAF=tints(['#33502f','#4a6338','#5d7040','#2c4a33','#6b7a48']),ROCK=tints(['#a99c86','#b9ab92','#998d79','#c2b49a']),SCRUB=tints(['#6d7446','#7d8150','#8a8458','#5f6b3e']),
    STONE=tints(['#c9b28a','#c5ad84','#cdb791','#c1a981']),MARBLE=tints(['#efe0bc','#e8d6ae','#f4e8ca','#e2cfa6']);
  const pick=(l,a,b)=>l[R2(a,b,3)*l.length|0];
  const pine=shape([[cone(1,1.6,1,5),0]]),cyp=shape([[cone(.45,3.4,1.7,5),0]]);
  const woods=(g,list,k)=>{for(const[x,y,z]of list){const n=R2(x,z,11),t=n<.16?cyp:pine,s=(n<.16?2.2:2.6+2.2*R2(x,z,12))*(k||1);g.stamp(t,x,y-.6,z,s,s*(n<.16?1:.85+.4*n),n*6,[pick(LEAF,x,z)])}};
  function terrain(g,q,bare){const{x0,z0,s,nx,nz,h}=q,P2=(i,j)=>[x0+i*s,h[j*nx+i]/2,z0+j*s];
    for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const A=P2(i,j),B=P2(i+1,j),D=P2(i,j+1),E=P2(i+1,j+1);if(Math.max(A[1],B[1],D[1],E[1])<=0)continue;
      for(const t of[[A,B,E],[A,E,D]]){const[u,v,w]=t,y=(u[1]+v[1]+w[1])/3,rise=(Math.max(u[1],v[1],w[1])-Math.min(u[1],v[1],w[1]))/s,n=R2(u[0]+v[0],w[2],5);
        const rock=rise>.78-.2*n||(bare&&y>bare&&n>.4),c=y<3?pick(SCRUB,u[0],w[2]).clone().lerp(C('#a89a78'),.6):pick(rock?ROCK:SCRUB,u[0]+w[0],w[2]);g.tri(...u,...v,...w,c,.9+.2*n)}}}
  const flat2=a=>{const l=[];for(let i=0;i<a.length;i+=2)l.push(new T.Vector2(a[i],a[i+1]));return l};
  const cap=(g,out,holes,y,c,k)=>{const all=out.concat(...holes);for(const f of T.ShapeUtils.triangulateShape(out,holes)){const[a,b,d]=f.map(i=>all[i]);g.tri(a.x,y(a),a.y,b.x,y(b),b.y,d.x,y(d),d.y,c,k)}};
  const light=()=>1;
  let T0=null;
  function block(g,part,c){const[y0,y1]=part.y;
    if(part.c){const[x,z,r]=part.c,n=r>.6?10:7;for(let i=0;i<n;i++){const a=i/n*6.28318,b=(i+1)/n*6.28318,ax=x+r*Math.cos(a),az=z+r*Math.sin(a),bx=x+r*Math.cos(b),bz=z+r*Math.sin(b);
          g.quad([ax,y0,az],[bx,y0,bz],[bx,y1,bz],[ax,y1,az],c,.78+.3*(.5+.5*Math.sin((a+b)/2+.7)));g.tri(x,y1,z,ax,y1,az,bx,y1,bz,c,1.04)}return}
    const rings=part.p.map(flat2);let top=()=>y1;
    if(part.g){const[a,b,mx]=T0,u=rings[0].map(v=>Math.abs((v.x-a)*mx[0]+(v.y-b)*mx[1])),lo=Math.min(...u),span=Math.max(...u)-lo||1;top=v=>y1-part.g*(Math.abs((v.x-a)*mx[0]+(v.y-b)*mx[1])-lo)/span}
    if(part.r){const[h,dx,dz]=part.r,u=rings[0].map(v=>v.x*dx+v.y*dz),lo=Math.min(...u),span=Math.max(...u)-lo||1;top=v=>y1-h*(v.x*dx+v.y*dz-lo)/span} // a sloping piece of the old roof
    for(const l of rings)l.forEach((a,i)=>{const b=l[(i+1)%l.length];g.quad([a.x,y0,a.y],[b.x,y0,b.y],[b.x,top(b),b.y],[a.x,top(a),a.y],c,light(b.x-a.x,b.y-a.y))});
    cap(g,rings[0],rings.slice(1),top,c,1.03)}
  function acropolis(g){const q=ATHENS.acro;terrain(g,q);const l=q.ring,n=l.length;
    /* the walls, and under them the rock falling away in crags to the slopes */
    let turn=0;l.forEach((a,i)=>{const b=l[(i+1)%n];turn+=a[0]*b[1]-b[0]*a[1]});const s=turn>0?1:-1;
    const out=l.map((p,i)=>{const a=l[(i+n-1)%n],b=l[(i+1)%n],x=b[1]-a[1],z=a[0]-b[0],d=Math.hypot(x,z)||1;return[x/d*s,z/d*s]});
    const lv=l.map(([x,z,y,f],i)=>{const[u,v]=out[i],base=y-12-2*h2(i,9),at=(d,h)=>[x+u*d,h,z+v*d],low=Math.min(base-2,f-6);return[at(0,y+1.4),at(0,base),at(5+7*h2(i,21),mix(base,low,.3+.3*h2(i,22))),at(10+9*h2(i,23),mix(base,low,.75)),at(20+8*h2(i,24),low-3)]});
    lv.forEach((a,i)=>{const b=lv[(i+1)%n],k=light(b[0][0]-a[0][0],b[0][2]-a[0][2]),m=(p,r,t)=>[mix(p[0],r[0],t),mix(p[1],r[1],t),mix(p[2],r[2],t)];
      let y0=0;for(const t of[.34,.68,1]){g.quad(m(a[0],a[1],y0),m(b[0],b[1],y0),m(b[0],b[1],t),m(a[0],a[1],t),STONE[h2(i,t*9|0)*4|0],k);y0=t}
      g.quad(a[0],b[0],[b[0][0]-out[(i+1)%n][0]*2,b[0][1],b[0][2]-out[(i+1)%n][1]*2],[a[0][0]-out[i][0]*2,a[0][1],a[0][2]-out[i][1]*2],STONE[2],1.05);
      for(let j=1;j<4;j++){const c=ROCK[h2(i,31+j)*4|0];g.tri(...a[j],...b[j],...b[j+1],c,k*(.82+.3*h2(i,j)));g.tri(...a[j],...b[j+1],...a[j+1],c,k*(.82+.3*h2(i,j+5)))}});
    const top=l.map(p=>new T.Vector2(p[0],p[1]));top.forEach((v,i)=>v.h=l[i][2]);cap(g,top,[],v=>v.h,C('#c3b597'),1);
    /* the Parthenon: its middle and long axis from the lowest step, so that what stands behind or inside is drawn in shade and the near columns stand out */
    const temple=q.parts.filter(p=>p.t),step=temple.reduce((m,p)=>p.p&&(!m||p.y[0]<m.y[0])?p:m,null).p[0],cx=(step[0]+step[2]+step[4]+step[6])/4,cz=(step[1]+step[3]+step[5]+step[7])/4;
    let ax=step[2]-step[0],az=step[3]-step[1],bx=step[4]-step[2],bz=step[5]-step[3];if(Math.hypot(bx,bz)>Math.hypot(ax,az)){ax=bx;az=bz}let len=Math.hypot(ax,az);ax/=len;az/=len;if(az<0){ax=-ax;az=-az}
    T0=[cx,cz,[az,-ax]];
    for(const part of q.parts){const x=part.c?part.c[0]:part.p[0][0],z=part.c?part.c[1]:part.p[0][1];let c=pick(MARBLE,part.y[0]*3+x,part.y[1]);
      if(part.t&&part.y[1]-part.y[0]>1.5){const along=(x-cx)*ax+(z-cz)*az,across=(x-cx)*az-(z-cz)*ax,front=along>27,side=Math.abs(across)>11.5&&along>-20;if(!front&&!side)c=c.clone().multiplyScalar(part.y[1]>q.base+15?.85:.55)}
      block(g,part,c)}
    woods(g,q.trees,.75)}
  function philopappos(g){const q=ATHENS.phil;terrain(g,q);woods(g,q.trees);const m=q.mon; // his monument: a tall curved front of pale marble on the summit
    block(g,{y:[m.y-2,m.y+10],p:[m.p]},MARBLE[0]);const xs=m.p.filter((v,i)=>!(i&1)),zs=m.p.filter((v,i)=>i&1),x=(Math.min(...xs)+Math.max(...xs))/2,z=Math.max(...zs);
    for(const dx of[-3,0,3]){block(g,{y:[m.y+3,m.y+7.5],c:[x+dx,z+.2,.8]},STONE[3]);block(g,{y:[m.y+10,m.y+12],c:[x+dx,z-.8,.5]},MARBLE[1])}}
  function lycabettus(g){const q=ATHENS.lyc;terrain(g,q,q.top-28);woods(g,q.trees,1.1);const white=C('#f7f3e8'),red=C('#b5593e');
    for(const b of q.blocks)block(g,{y:[b.y-6,b.y+4],p:[b.p]},white);
    /* the white chapel of St George with its dome and bell tower, a little larger than life so that it shows */
    const t=q.top-3;block(g,{y:[t-6,t+1],p:[[-13,-8,13,-8,13,8,-13,8]]},STONE[0]);block(g,{y:[t+1,t+9],p:[[-8,-5,6,-5,6,5,-8,5]]},white);block(g,{y:[t+9,t+12],c:[-1,0,4]},white);g.stamp(shape([[cone(4.3,3,13.5,10),0]]),-1,t,0,1,1,0,[red]);
    block(g,{y:[t+1,t+14],p:[[8,-2.5,12,-2.5,12,2.5,8,2.5]]},white);g.stamp(shape([[cone(3,3,15.5,4),0]]),10,t,0,1,1,.785,[red])}
  /* the city between: gardens near the stadium (the Zappeion and the temple of Zeus are there), then white blocks of flats with flat roofs */
  function city(g){const walls=tints(['#ece7dc','#e4ddcd','#f2eee4','#d9cbb2','#e8dfc9','#cfc9bd']),sites=Object.keys(SITES).map(k=>{const[x,z]=where(k),q=ATHENS[k];const t=SITES[k];return[x,z,-q.x0*.7*t.d/t.real*t.m]});
    for(let i=0;i<46;i++)for(let j=-22;j<=22;j++){const x=-150-i*24+(h2(i,j)-.5)*9,z=j*25+(h2(j,i+5)-.5)*9;if(Math.abs(z)>-x*.9+60||sites.some(q=>Math.hypot(x-q[0],z-q[1])<q[2]))continue;
      if(x>-300){for(let k=0;k<1;k++){const n=h2(i*3+k,j),s=1.5+1.1*n;g.stamp(n<.2?cyp:pine,x+k*11-5,-.5,z+(n-.5)*18,s,s,n*6,[LEAF[n*97%5|0]])}continue}
      const w=13+9*h2(i,j+9),d=13+8*h2(i+9,j),y=6+8*h2(j+31,i),c=walls[h2(i+17,j)*6|0],X=x-w/2,Z=z-d/2,U=x+w/2,V2=z+d/2;
      g.quad([U,0,Z],[U,0,V2],[U,y,V2],[U,y,Z],c,.92);g.quad([X,0,Z],[U,0,Z],[U,y,Z],[X,y,Z],c,.78);g.quad([X,0,V2],[U,0,V2],[U,y,V2],[X,y,V2],c,.78);g.quad([X,y,Z],[U,y,Z],[U,y,V2],[X,y,V2],walls[3],h2(i,j+3)<.3?.82:1.02);
      for(let f=3;f<y-1;f+=3.1)g.quad([U+.3,f,Z+1],[U+.3,f,V2-1],[U+.3,f+.9,V2-1],[U+.3,f+.9,Z+1],C('#a7a9a8'))}}
  function athens(G){const g=new Geo();city(g);const m=g.mesh(false);m.receiveShadow=false;G.add(m);
    for(const[k,f]of[['acro',acropolis],['phil',philopappos],['lyc',lycabettus]]){const h=new Geo();f(h);const[x,z]=where(k),turn=Math.atan2(x,z);lit(h,turn,[0,2,SITES[k].real]);const q=h.mesh(false);q.material=far;q.receiveShadow=false;q.position.set(x,0,z);q.rotation.y=turn;q.name=k;const z0=SITES[k].d/SITES[k].real;q.scale.set(z0*SITES[k].m,z0*SITES[k].m,z0);G.add(q)}}
  function build(){const G=new T.Group(),g=new Geo(),l=new Geo(),marble=C('#e9e5da'),shade=C('#cbc6b8'),grass=C('#5f8f43'),track=C('#8d4a3c'),white=C('#f4f2ec'),earth=C('#a89a78');
    for(let i=-8;i<8;i++)for(let j=-8;j<8;j++)g.quad([i*200,-.12,j*200],[i*200+200,-.12,j*200],[i*200+200,-.12,j*200+200],[i*200,-.12,j*200+200],earth,.94+.1*h2(i,j));
    ring(g,0,-.03,RAD-.5,-.03,grass,true,-H,i=>i&1?1:.93);ring(g,RAD-.5,0,RAD,0,white,true);ring(g,RAD,0,OUT,0,track,true);ring(g,OUT,0,OUT+.5,0,white,true);ring(g,OUT+.5,-.02,29,-.02,shade,true);
    for(let i=0;i<=6;i++)ring(l,RAD+i*LANE-.03,.012,RAD+i*LANE+.03,.012,white,true);
    for(let i=0;i<6;i++){const a=RAD+i*LANE,b=a+LANE;l.quad([-H-.1,.014,a],[-H+.1,.014,a],[-H+.1,.014,b],[-H-.1,.014,b],white);
      const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle='#f4f2ec';x.font='800 52px system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(i+1,32,34);
      const n=new T.Mesh(new T.PlaneGeometry(.9,.9),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));n.rotation.set(-Math.PI/2,0,-Math.PI/2);n.position.set(-H+1.2,.02,a+LANE/2);G.add(n)}
    /* the marble seats: a wall, then 22 rows, with a stair every so often and a walk half way up */
    const X0=-H-14;ring(g,29,0,29,1.5,marble,false,X0);let r=29,y=1.5;
    for(let n=0;n<22;n++){const walk=n===11?2.4:.8,stair=i=>i%4===2?.8:1;ring(g,r,y,r+walk,y,marble,false,X0,stair);r+=walk;ring(g,r,y,r,y+.45,shade,false,X0,stair);y+=.45}
    ring(g,r,y,r+2.5,y,marble,false,X0);ring(g,r+2.5,y,r+2.5,0,shade,false,X0);
    for(const s of[-1,1])for(let n=0,r2=29,y2=1.5;n<22;n++){const w=n===11?2.4:.8;g.quad([X0,0,s*r2],[X0,0,s*(r2+w)],[X0,y2,s*(r2+w)],[X0,y2,s*r2],shade,.92);r2+=w;y2+=.45}
    /* trees round the top, two marble posts on the field, a columned gateway and flags at the open end */
    const tree=shape([[cone(1.5,7,4.2,7),0],[cyl(.2,.25,1.4,0,.7,0,5),1]]);for(const[x,z]of path(r+8,false,X0))for(let k=0;k<3;k++){const n=h2(x*7+k,z*5);g.stamp(tree,x+(n-.5)*9+(x>H?k*2:k*4),0,z+(h2(z*3,x+k)-.5)*7+Math.sign(z)*k*3,.8+n,.7+n*.9,n*6,[C(n<.6?'#34583a':'#557a44'),C('#6b4a30')])}
    for(const x of[H-6,-H+6])for(const z of[-3,3]){slab(g,x,0,z,.5,1.5,.5,marble);slab(g,x,1.5,z,.55,.5,.55,shade)}
    const col=shape([[cyl(.55,.65,7,0,3.5,0,10),0]]);for(const z of[-16,-11,-6,6,11,16]){g.stamp(col,-H-46,0,z,1,1,0,[marble]);slab(g,-H-46,7,z,1.6,.5,1.6,marble)}
    for(const z of[-11,11])slab(g,-H-46,7.5,z,1.8,1,11.8,marble);
    for(const z of[-34,-24,24,34]){slab(g,-H-30,0,z,.14,11,.14,C('#8b9296'));for(let k=0;k<9;k++)slab(g,-H-30,8+k*.3,z+1.6,.05,.3,3,C(k&1?'#f4f2ec':'#2f66b0'));slab(g,-H-30.04,9.2,z+.65,.05,1.5,1.1,C('#2f66b0'));slab(g,-H-30.08,9.2,z+.65,.05,1.5,.26,white);slab(g,-H-30.08,9.82,z+.65,.05,.26,1.1,white)}
    athens(G);
    const m=g.mesh(false),lines=l.mesh(false);lines.material=lineMat;lines.renderOrder=1;G.add(m,lines);return G}

  /* ---- a little life, never busy: a few people in the marble seats by the finish who clap as you pass, two athletes stretching and a long jumper
     on the grass, and now and then a few swallows. No sound but the short clapping, which the "Sound of the place" switch silences too ---- */
  const FANS=[[1,-66,0],[1,-64.6,0],[1,-57,1],[1,-52,2],[-1,-63,1],[-1,-61.7,1],[-1,-55,0],[-1,-49,2]]; // side of the field, place along it, row
  function clapper(){const{Body,mat,trunk,F}=WEEKEND.kit,B=new Body(1),H=[.5,-.06],sh=[H[0]+.5,-.01];
    for(const s of[-1,1]){const x=s*.1;B.rod([x,.52,-.04],[s*.13,.5,.4],.08,.055,1);B.rod([s*.13,.5,.4],[s*.13,.08,.44],.052,.036,1);B.slab(.09,.07,.23,[s*.13,.04,.5],F(1));
      const j={a:[sh[0]-.04,sh[1],0,0,0],l:[s*.19,-s*.75]};B.rod([s*.19,sh[0]-.04,sh[1]],[s*.23,.73,.1],.048,.04,0);B.rod([s*.23,.73,.1],[s*.12,.82,.33],.035,.028,2,j);B.ball([s*.11,.83,.36],.047,2,[.55,1.15,.9],j)}
    trunk(B,H,sh,1,0);return B.geo()}
  function stretcher(seated){const{Body,trunk,F}=WEEKEND.kit,B=new Body(1),H=seated?[.14,-.2]:[.62,0],sh=seated?[.52,.14]:[1.1,.1];
    for(const s of[-1,1]){const x=s*.1;if(seated){B.rod([x,.13,-.18],[s*.2,.1,.24],.08,.055,1);B.rod([s*.2,.1,.24],[s*.28,.08,.66],.052,.036,2);B.slab(.09,.2,.08,[s*.29,.11,.7],F(4))}
        else{const k=s>0?[x,.5,.46]:[x,.34,-.44],f=s>0?[x,.06,.46]:[x,.06,-.92];B.rod([x,.62,0],k,.08,.055,1);B.rod(k,f,.052,.036,2);B.slab(.09,.07,.23,[f[0],.035,f[2]+.05],F(4))}
      const hand=seated?[s*.2,.2,.52]:[s*.11,.58,.45],e=[s*.24,(sh[0]+hand[1])/2-.02,(sh[1]+hand[2])/2];B.rod([s*.19,sh[0]-.03,sh[1]],e,.048,.04,0);B.rod(e,hand,.035,.028,2);B.ball(hand,.04,2)}
    trunk(B,H,sh,1,0);return B.geo()}
  function troupe(geo,pals){const{mat,shade}=WEEKEND.kit,n=pals.length,P4=new Float32Array(n*4),A=new T.InstancedBufferAttribute(new Float32Array(n*4),4);pals.forEach((q,i)=>P4.set(q,i*4));A.setUsage(T.DynamicDrawUsage);
    geo.setAttribute('iPal',new T.InstancedBufferAttribute(P4,4));geo.setAttribute('iRun',A);const m=new T.InstancedMesh(geo,mat,n);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.castShadow=true;m.customDepthMaterial=shade;return m}
  const put=(m,i,x,y,z,turn,phase,tilt)=>{Qn.setFromAxisAngle(Y,turn);if(tilt)Qn.multiply(Qt.setFromAxisAngle(X,tilt));m.setMatrixAt(i,M.compose(pos.set(x,y,z),Qn,one));m.geometry.attributes.iRun.setX(i,phase)};
  let life=null,clock0=0;
  function livingBuild(G){life={fans:troupe(clapper(),FANS.map((f,i)=>[[5,6,4,9,13,7,3,12][i],[1,15,2,0,30,1,31,15][i],16+i%4,20+(i*3)%4])),
      lunge:troupe(stretcher(false),[[10,0,17,20]]),sit:troupe(stretcher(true),[[7,1,18,22]]),jump:troupe(WEEKEND.kit.walker(1,{run:1}).geo(),[[9,0,16,21]]),birds:[],clap:FANS.map(()=>3),near:{},flock:12,t:-1};
    for(const k of['fans','lunge','sit','jump'])G.add(life[k]);
    /* the long jump: a runway and a pit of sand on the grass */
    const g=new Geo(),flatq=(x0,x1,z0,z1,y,c)=>g.quad([x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1],C(c),1);flatq(-42,-4,-8.7,-7.3,.02,'#9a5444');flatq(-42.6,-42,-8.7,-7.3,.03,'#f4f2ec');flatq(-52,-43.5,-10,-6,.02,'#d9c79a');const m=g.mesh(false);G.add(m);
    /* swallows: a dark back, a pale belly, long swept wings and a forked tail */
    const tri=(pts,c)=>{const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(pts,3));return new T.Mesh(b,new T.MeshBasicMaterial({color:c,side:T.DoubleSide}))};
    for(let i=0;i<5;i++){const b=new T.Group(),back=0x1a2438;b.add(tri([0,.03,.16, -.04,0,-.02, .04,0,-.02, -.04,0,-.02, 0,0,-.24, -.07,0,-.3, .04,0,-.02, .07,0,-.3, 0,0,-.24, -.04,0,-.02, .04,0,-.02, 0,0,-.24],back));
      b.add(tri([0,-.03,.1, -.035,-.01,-.05, .035,-.01,-.05],0xd9d4c8));const wings=[-1,1].map(s=>{const w=tri([0,0,.06, s*.2,0,.03, 0,0,-.05, s*.2,0,.03, s*.36,0,-.13, 0,0,-.05],back);b.add(w);return w});
      b.visible=false;b.scale.setScalar(1.8);G.add(b);life.birds.push({b,wings,n:h2(i,91)})}}
  function claps(){const ac=PLACE.ac();if(!ac||ac.state!=='running')return;const len=ac.sampleRate*.03|0,buf=ac.createBuffer(1,len,ac.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/len*6);
    const f=ac.createBiquadFilter(),g=ac.createGain();f.type='bandpass';f.frequency.value=1500;f.Q.value=.8;g.gain.value=.09;f.connect(g);g.connect(ac.destination);
    for(let k=0;k<26;k++){const s=ac.createBufferSource();s.buffer=buf;s.playbackRate.value=.8+Math.random()*.5;s.connect(f);s.start(ac.currentTime+.05+Math.random()*2.2)}}
  function living(dt){const L=life;clock0+=dt;const t=clock0,me=at(st.d||0,.5),moving=(st.v||0)>.5;
    /* the two groups clap while you go by, and the sound comes once each time you reach them */
    const by={};for(const side of[1,-1]){const near=moving&&Math.sign(me[1])===side&&Math.abs(me[1])>RAD-1&&me[0]>-72&&me[0]<-42;if(near&&!L.near[side])claps();by[side]=L.near[side]=near}
    FANS.forEach(([side,x,row],i)=>{const on=by[side];L.clap[i]=on?(L.clap[i]+dt*(17+i%3*1.6))%6.28318:3;const r=29+row*.8+.72;put(L.fans,i,x,1.5+row*.45,side*r,side>0?Math.PI:0,L.clap[i])});
    put(L.lunge,0,18,-.03-.05*(.5+.5*Math.sin(t*.9)),7,-2.3,3);put(L.sit,0,27,-.02,-4,2.4,3,.14*Math.sin(t*.7));
    /* the jumper: runs up, flies into the sand, stands, strolls back and waits */
    const c=t%24;let x=-8,y=0,turn=-Math.PI/2,ph=3;if(c<6){const k=c/6;x=-8-34*k*k;ph=c*c*1.9}else if(c<6.8){const k=(c-6)/.8;x=-42-6*k;y=.9*4*k*(1-k);ph=1.4}else if(c<9){x=-48;y=0}else if(c<20){x=-48+40*(c-9)/11;turn=Math.PI/2;ph=c*4}
    put(L.jump,0,x,y,-8,turn,ph%6.28318);
    for(const k of['fans','lunge','sit','jump']){const m=L[k];m.instanceMatrix.needsUpdate=true;m.geometry.attributes.iRun.needsUpdate=true}
    /* swallows: every minute or so a few cross over the track a little way ahead of you */
    if(L.t<0){if((L.flock-=dt)<0){L.t=0;const a=at((st.d||0)+38,3);L.from=[a[0],a[1],a[2]];L.flock=45+Math.random()*50}}
    else{L.t+=dt;const[cx,cz,h]=L.from,fx=Math.sin(h),fz=Math.cos(h),T0=9;L.birds.forEach((q,i)=>{const k=L.t/T0-q.n*.16,show=k>0&&k<1;q.b.visible=show;if(!show)return;
        const u=(k-.5)*70,w=Math.sin(k*9+i*2)*3,px=cx-fz*u+fx*(w+i*1.6-3),pz=cz+fx*u+fz*(w+i*1.6-3);q.b.position.set(px,8+i*.6+Math.sin(k*11+i)*1.2,pz);q.b.rotation.set(0,Math.atan2(-fz,fx)+Math.cos(k*9+i*2)*.35,0);
        const glide=Math.sin(L.t*1.3+i*2)>.3;q.wings.forEach((m,j)=>m.rotation.z=(j?1:-1)*(glide?.12:.65*Math.sin(L.t*19+i)))});
      if(L.t>T0*1.8){L.t=-1;for(const q of L.birds)q.b.visible=false}}}

  /* the others: one in lane 1 and in each of lanes 3 to 6, so lane 2 is yours alone */
  const OTHERS=[[1,3.9,40],[3,3.2,120],[4,2.7,215],[5,3.5,300],[6,2.4,365],[3,3.0,330]];
  let group=null,runners=null,others=store.get('others')!==false;const but=document.createElement('button');but.id='others';but.hidden=true;
  const paint=()=>{but.textContent='Other runners: '+(others?'on':'off');but.setAttribute('aria-pressed',others)};paint();but.onclick=()=>{others=!others;store.set('others',others);paint();if(runners)runners.visible=others};
  function people(){const{walker,mat,shade}=WEEKEND.kit,geo=walker(1,{run:1}).geo(),n=OTHERS.length,P4=new Float32Array(n*4),A=new T.InstancedBufferAttribute(new Float32Array(n*4),4);
    OTHERS.forEach((q,i)=>P4.set([[5,2,8,3,1,9][i],[0,15,1,0,0,15][i],16+i%4,20+i%4],i*4));A.setUsage(T.DynamicDrawUsage);geo.setAttribute('iPal',new T.InstancedBufferAttribute(P4,4));geo.setAttribute('iRun',A);
    const m=new T.InstancedMesh(geo,mat,n);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.castShadow=true;m.customDepthMaterial=shade;m.userData.t=OTHERS.map(q=>q[2]);m.visible=others;return m}
  const M=new T.Matrix4(),Qn=new T.Quaternion(),Qt=new T.Quaternion(),X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0),one=new T.Vector3(1,1,1),pos=new T.Vector3();
  function move(dt){const s=runners.userData.t,A=runners.geometry.attributes.iRun;OTHERS.forEach(([lane,v],i)=>{s[i]=(s[i]+v*dt*(1+(lane-1)*.02))%LEN;const p=at(s[i],(lane-.5)*LANE);
      runners.setMatrixAt(i,M.compose(pos.set(p[0],0,p[1]),Qn.setFromAxisAngle(Y,p[2]),one));A.setX(i,(A.getX(i)+dt*(v*2.05+2.8))%6.28318)});runners.instanceMatrix.needsUpdate=A.needsUpdate=true}
  function step(dt){const on=!!(R&&R.stadium);but.hidden=!on;if(!on){if(group){scene.remove(group);group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&o.material.map){o.material.map.dispose();o.material.dispose()}else if(o.material&&o.material.isMeshBasicMaterial&&!o.material.vertexColors)o.material.dispose()});group=runners=life=null}return}
    if(!group){group=build();runners=people();group.add(runners);livingBuild(group);scene.add(group);move(0)}if(others)move(Math.min(dt||0,.1));living(Math.min(dt||0,.1))}

  /* laps: counted by the ride itself (it starts the route again every 400 m); here they get their times, and each visit is remembered */
  const box=document.createElement('div');box.id='laps';box.hidden=true;box.setAttribute('role','status');box.innerHTML='<b></b><span></span>';document.body.append(box);
  const css=document.createElement('style');css.textContent='#laps{position:fixed;left:12px;top:112px;padding:10px 14px;border-radius:12px;background:rgba(16,24,32,.82);color:#fff;font-size:15px;line-height:1.4;pointer-events:none;white-space:pre-line;z-index:3}#laps b{display:block;font-size:22px}';document.head.append(css);
  const clock=t=>(t/60|0)+':'+String(t%60).padStart(2,'0'),km=m=>(m/1000).toFixed(2)+' km';let run=null;
  const visits=()=>store.get('track')||[];
  /* called with the app's numbers, four times a second */
  function update(a){const here=!!(R&&R.stadium),on=here&&a.riding&&a.run&&a.lap!==undefined;
    if(on){if(!run)run={base:(a.time||0)<10?a.lap:0,lap:a.lap,from:(a.time||0)<10?0:null,last:0,best:0};
      if(a.lap>run.lap){if(run.from!==null){run.last=a.time-run.from;if(!run.best||run.last<run.best)run.best=run.last}run.from=a.time;run.lap=a.lap}
      run.laps=a.lap-run.base;run.m=run.laps*LEN+(a.d||0)}
    else if(run&&!a.riding){if(run.m>50)store.set('track',[{at:Date.now(),laps:run.laps,m:Math.round(run.m),best:run.best},...visits()].slice(0,50));run=null}
    box.hidden=!here;if(!here)return;const b=box.firstChild,s=box.lastChild;let h,t;
    if(on){h='Lap '+(run.laps+1);t=(run.from===null?'':'This lap '+clock(Math.max(0,a.time-run.from))+'\n')+(run.last?'Last '+clock(run.last)+', best '+clock(run.best)+'\n':'')+km(run.m)+' on the track'}
    else{const v=visits().slice(0,3);h='400 m track';t=v.length?v.map(q=>new Date(q.at).toLocaleDateString([],{day:'numeric',month:'short'})+': '+q.laps+' laps, '+km(q.m)).join('\n'):'Your laps are counted here'}
    if(b.textContent!==h)b.textContent=h;if(s.textContent!==t)s.textContent=t}
  return{src,at,step,update,but,len:LEN,laps:()=>run&&run.laps||0};
})();
