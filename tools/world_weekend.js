/* ---------- A summer weekend on a parkway closed to cars: cyclists, families, walkers, runners and inline skaters going both ways,
   and at each end the sawhorses, the "road closed" sign and the volunteers on folding chairs.
   Only for the eyes: nobody here slows the ride. Everything is drawn here, no photo is used.
   Everyone has one place along the road ("s", metres from the first turning place to the second) and keeps to the right. ---------- */
const WEEKEND=(()=>{
  const {paint}=LOOK.kit,TAU=6.28318,FAR=460,NEAR=38,FINE=16000; // FINE: the most triangles for people in full detail at once, nearest first
  let mode=store.get('weekend')||'busy',group=null,kinds=null,people=[],made=null,dodge=0;
  const on=()=>!!(R&&R.weekend&&R.fine&&R.fine.length>1);
  /* ---- colours: one list, so that every kind of person is a single drawing call ---- */
  const HEX=['#20242a','#3a3f46','#8d9296','#d9dcdc','#f3f2ec','#b8242c','#1f5fa0','#2f8f8b','#e2683c','#e7b93c','#4f9a58','#6a4c93','#e88fb0','#c8e022','#ff7a1a','#17305c', // 0 to 15: clothes
    '#d9a47e','#8a5a3c','#f0c8a4','#b07a52', // 16 to 19: skin
    '#2a1d16','#5b3a22','#a87f42','#8d8d8a', // 20 to 23: hair
    '#141517','#5d6266','#c9ced1','#1d6b62','#2b2f35','#f6d21f','#6b4a34','#d8cfbf','#1f4f4a','#cfd6d8','#1e9be8','#8d6a59']; // 24 on: tyres, metal, the chair, the trailer, dogs
  const TOPS=[4,5,6,7,8,9,10,11,12,3,0,15],JERSEY=[5,6,8,9,13,14,7,4,0,11,12],LEGS=[0,1,15,2,30,31],HATS=[4,0,5,6,9,3,13];
  const pal={value:HEX.map(h=>{const c=C(h);return new T.Vector3(c.r,c.g,c.b)})};
  /* ---- shapes. A part has a colour slot (0 shirt, 1 trousers, 2 skin, 3 hat or hair, 10 and up: fixed) and may hang from two joints, hip and knee, that turn as the person moves ---- */
  const JOINT=`attribute vec4 ja,jb,jp;attribute vec2 jl;attribute vec4 iPal,iRun;
void spin(inout vec3 p,vec2 c,float a,float w){float s=sin(a),k=cos(a);vec2 q=p.yz-c*w;p.yz=vec2(q.x*k-q.y*s,q.x*s+q.y*k)+c*w;}
void limb(inout vec3 p,float w){if(jp.z>1.5){spin(p,ja.xy,iRun.x,w);return;}if(jp.z>.5){spin(p,ja.xy,iRun.y,w);return;}
 spin(p,jb.xy,jb.z+jb.w*sin(iRun.x+jp.y),w);spin(p,ja.xy,ja.z+ja.w*sin(iRun.x+jp.x),w);
 if(jl.y!=0.){float a=jl.y*max(0.,sin(iRun.x+jp.x+1.2)),s=sin(a),k=cos(a);vec2 c=vec2(jl.x,ja.x)*w,q=p.xy-c;p.xy=vec2(q.x*k-q.y*s,q.x*s+q.y*k)+c;}}`;
  const patch=s=>{s.uniforms.uPal=pal;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+JOINT+'\nuniform vec3 uPal['+HEX.length+'];varying vec3 vTint;')
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=normal;limb(objectNormal,0.);')
      .replace('#include <begin_vertex>','vec3 transformed=position;limb(transformed,1.);float tk=jp.w<9.5?iPal[int(jp.w+.5)]:jp.w-10.;vTint=uPal[int(tk+.5)];');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vTint;').replace('vec4 diffuseColor = vec4( diffuse, opacity );','vec4 diffuseColor=vec4(vTint,opacity);')};
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide});mat.onBeforeCompile=patch;mat.customProgramCacheKey=()=>'weekend';
  const shade=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});shade.customProgramCacheKey=()=>'weekend-shade';
  shade.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+JOINT).replace('#include <begin_vertex>','vec3 transformed=position;limb(transformed,1.);')};
  class Body{constructor(q){this.q=q;this.l=[]}
    add(g,c,j={}){this.l.push([g.index?g.toNonIndexed():g,c,j]);return this}
    /* a rounded stick from p to q */
    rod(p,q,r1,r2,c,j,n){const a=V(...p),b=V(...q),d=b.clone().sub(a),g=new T.CylinderGeometry(r2,r1,d.length(),n||(this.q?8:4),1,!this.q);g.translate(0,d.length()/2,0);g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize())));g.translate(...p);return this.add(g,c,j)}
    ball(p,r,c,s=[1,1,1],j,half){const g=new T.SphereGeometry(r,this.q?10:5,this.q?(half?5:8):(half?2:4),0,TAU,0,half?1.7:Math.PI);g.scale(...s);g.translate(...p);return this.add(g,c,j)}
    slab(w,h,d,p,c,j,rx=0){const g=new T.BoxGeometry(w,h,d);g.rotateX(rx);g.translate(...p);return this.add(g,c,j)}
    wheel(y,z,r,x=0,w=.02,c=34){const g=new T.TorusGeometry(r-w,w,this.q?6:3,this.q?22:9);g.rotateY(Math.PI/2);g.translate(x,y,z);this.add(g,c);if(this.q){const h=new T.CylinderGeometry(.03,.03,.08,7);h.rotateZ(Math.PI/2);h.translate(x,y,z);this.add(h,36);for(let i=0;i<7;i++){const a=i/7*Math.PI,s=new T.BoxGeometry(.006,2*(r-w),.006);s.rotateX(a);s.translate(x,y,z);this.add(s,36,{a:[y,z],m:1})}}return this}
    geo(){const P=[],N=[],A=[],B=[],J=[],L=[];for(const[g,c,j]of this.l){const n=g.attributes.position.count;P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);const a=j.a||[0,0],b=j.b||[0,0],l=j.l||[0,0];for(let i=0;i<n;i++){A.push(a[0],a[1],a[2]||0,a[3]||0);B.push(b[0],b[1],b[2]||0,b[3]||0);J.push(a[4]||0,b[4]||0,j.m||0,c);L.push(l[0],l[1])}}
      const o=new T.BufferGeometry();for(const[k,v,s]of[['position',P,3],['normal',N,3],['ja',A,4],['jb',B,4],['jp',J,4],['jl',L,2]])o.setAttribute(k,new T.Float32BufferAttribute(v,s));return o}}
  const SK=2,HAIR=3,TOP=0,LOW=1,F=k=>10+k; // F: a fixed colour from the list
  /* the hip and knee angles that keep a foot on a turning pedal, as one wave each */
  function pedal(H,L1,L2,X,r){const n=24,a=[],b=[];for(let i=0;i<n;i++){const f=i/n*TAU,py=X[0]+r*Math.cos(f)-H[0],pz=X[1]+r*Math.sin(f)-H[1],d=Math.min(Math.hypot(py,pz),L1+L2-.002),dir=Math.atan2(-pz,-py),k=Math.acos(clamp((L1*L1+d*d-L2*L2)/(2*L1*d),-1,1)),e=Math.PI-Math.acos(clamp((L1*L1+L2*L2-d*d)/(2*L1*L2),-1,1));a.push(dir-k);b.push(e)}
    const wave=l=>{let m=0,c=0,s=0;l.forEach((v,i)=>{const f=i/n*TAU;m+=v/n;c+=v*Math.cos(f)*2/n;s+=v*Math.sin(f)*2/n});return[m,Math.hypot(c,s),Math.atan2(c,s)]};return[wave(a),wave(b)]}
  /* a bicycle: wheels, frame, bars. drop: a road bike */
  function bike(B,k,drop,col){const r=.34*k,z0=-.5*k,z1=.52*k,fr=B.q?8:4,c=F(col),y=r;B.wheel(y,z0,r,0,(drop?.014:.021)*k,F(24));B.wheel(y,z1,r,0,(drop?.014:.021)*k,F(24));
    const bb=[0,.28*k,-.06*k],st=[0,.8*k,-.24*k],hd=[0,(drop?.8:.84)*k,.36*k],hd2=[0,.66*k,.4*k],ax=[0,r,z0],R1=.02*k;
    for(const[p,q]of[[bb,st],[st,hd],[bb,hd2],[hd2,hd],[ax,bb],[ax,st],[hd2,[0,r,z1]]])B.rod(p,q,R1,R1,c,{},B.q?6:3);
    B.rod(st,[0,.9*k,-.27*k],.014*k,.014*k,F(26),{},4);B.slab(.13*k,.045*k,.25*k,[0,.92*k,-.27*k],F(24));
    const hy=(drop?.9:1.0)*k,hz=(drop?.44:.34)*k;B.rod(hd,[0,hy,hz],.015*k,.015*k,F(28),{},4);B.rod([-.23*k,hy,hz-(drop?0:.05*k)],[.23*k,hy,hz-(drop?0:.05*k)],.015*k,.015*k,F(28),{},4);
    if(drop&&B.q)for(const s of[-1,1]){B.rod([s*.21*k,hy,hz],[s*.21*k,hy+.02,hz+.09],.015,.015,F(24),{},4);B.rod([s*.21*k,hy+.02,hz+.09],[s*.21*k,hy-.12,hz+.05],.013,.013,F(24),{},4)}
    if(B.q)for(const s of[-1,1]){const j={a:[bb[1],bb[2]],m:2};B.rod([s*.075*k,bb[1],bb[2]],[s*.075*k,bb[1]+s*.165*k,bb[2]],.012*k,.012*k,F(26),j,4);B.slab(.1*k,.02*k,.08*k,[s*.12*k,bb[1]+s*.165*k,bb[2]],F(24),j)}
    return{bb,hy,hz}}
  /* somebody on a bicycle */
  function cyclist(q,k,drop,col,shorts=1,helmet=1){const B=new Body(q),{bb,hy,hz}=bike(B,k,drop,col),H=[.93*k,-.25*k],L1=.43*k,L2=.44*k,[a,b]=pedal(H,L1,L2,[bb[1]+.03*k,bb[2]-.03*k],.165*k);
    const lean=drop?.86:.42,TL=.52*k,sh=[H[0]+TL*Math.cos(lean),H[1]+TL*Math.sin(lean)],hand=[hy+.03*k,hz-(drop?-.06*k:.05*k)];
    for(const s of[-1,1]){const x=s*.085*k,j=[...H],t=s>0?0:Math.PI,A=[...H,a[0],a[1],a[2]+t],kn=[H[0]-L1,H[1],b[0],b[1],b[2]+t],up={a:A},lo={a:A,b:kn};
      B.rod([x,H[0],H[1]],[x,H[0]-L1,H[1]],.078*k,.052*k,shorts?LOW:LOW,up);B.rod([x,H[0]-L1,H[1]],[x,H[0]-L1-L2,H[1]],.05*k,.034*k,shorts?SK:LOW,lo);if(q)B.ball([x,H[0]-L1,H[1]],.052*k,shorts?SK:LOW,[1,1,1],lo);B.slab(.075*k,.06*k,.23*k,[x,H[0]-L1-L2-.01,H[1]+.05*k],F(drop?4:0),lo);
      const S1=[s*.18*k,sh[0]-.02*k,sh[1]],W=[s*.21*k,...hand],m=[s*.25*k,(S1[1]+W[1])/2-.05*k,(S1[2]+W[2])/2-.03*k];B.rod(S1,m,.047*k,.04*k,TOP);B.rod(m,W,.036*k,.028*k,SK);if(q)B.ball(W,.036*k,SK)}
    trunk(B,H,sh,k,helmet);return B}
  function trunk(B,H,sh,k,helmet,hat){B.rod([0,H[0]-.05*k,H[1]],[0,mix(H[0],sh[0],.55),mix(H[1],sh[1],.55)+.0],.135*k,.15*k,TOP,{},B.q?10:5);B.rod([0,mix(H[0],sh[0],.55),mix(H[1],sh[1],.55)],[0,sh[0],sh[1]],.15*k,.12*k,TOP,{},B.q?10:5);if(B.q)B.ball([0,H[0],H[1]],.15*k,LOW,[1.05,.75,1]);
    B.ball([0,sh[0]-.02*k,sh[1]],.13*k,TOP,[1.5,.62,.9]);const l=Math.hypot(sh[0]-H[0],sh[1]-H[1]),uz=(sh[1]-H[1])/l*.5,n=[0,sh[0]+.1*k,sh[1]+uz*.12*k+.02*k],h=[0,sh[0]+.22*k,sh[1]+uz*.24*k+.03*k];B.rod([0,sh[0],sh[1]],n,.05*k,.045*k,SK);const f=Math.max(k,.82);B.ball(h,.105*f,SK,[.88,1.12,1]);
    if(helmet){B.ball([0,h[1]+.028*f,h[2]-.005],.128*f,HAIR,[.86,.92,1.16],{},1);if(B.q){for(const s of[-1,1])B.slab(.075*f,.045*f,.02*f,[s*.041*f,h[1]+.004*f,h[2]+.094*f],F(24));for(const x of[-.045,0,.045])B.rod([x*f,h[1]+.137*f,h[2]-.09*f],[x*f,h[1]+.135*f,h[2]+.075*f],.009*f,.009*f,F(1),{},4)}}
    else{B.ball([0,h[1]+.022*f,h[2]-.014*f],.115*f,HAIR,[.95,1.06,1.05],{},1);if(B.q){B.ball([0,h[1]+.0*f,h[2]-.035*f],.103*f,HAIR,[.97,1.08,.95]);for(const s of[-1,1])B.ball([s*.036*f,h[1]+.012*f,h[2]+.093*f],.012*f,F(24))}if(hat)B.slab(.15*f,.02*f,.12*f,[0,h[1]+.05*f,h[2]+.14*f],HAIR)}
    if(B.q)B.ball([0,h[1]-.022*f,h[2]+.1*f],.017*f,SK,[.8,1.2,1]);return h}
  /* somebody on foot. run: bent arms and high heels; push: both hands on a stroller */
  function walker(q,{run,push,skate,long,hat,phone}={}){const B=new Body(q),L1=.43,L2=.43,c1=skate?-.72:run?-.18:0,k0=skate?1.12:run?.95:.34,hy=skate?.95:.93,lean=skate?.62:run?.14:.03,H=[hy,0],TL=.5,sh=[H[0]+TL*Math.cos(lean),TL*Math.sin(lean)+(skate?.02:0)];
    for(const s of[-1,1]){const x=s*.09,t=s>0?0:Math.PI,A=[...H,c1,skate?.2:run?.62:.42,t],kn=[H[0]-L1,0,k0,skate?.25:run?.85:.34,t-Math.PI/2],l=skate?[x,s*.42]:[0,0],up={a:A,l},lo={a:A,b:kn,l};
      B.rod([x,H[0]+.02,0],[x,H[0]-L1,0],.083,.055,LOW,up);if(q)B.ball([x,H[0]-L1,0],.054,long?LOW:SK,[1,1,1],lo);B.rod([x,H[0]-L1,0],[x,H[0]-L1-L2,0],.052,skate?.05:.036,long?LOW:SK,lo);
      if(skate){B.rod([x,H[0]-L1-L2*.45,0],[x,H[0]-L1-L2,0],.06,.056,F(1),lo);B.slab(.085,.09,.27,[x,H[0]-L1-L2-.02,.05],F(1),lo);B.slab(.025,.06,.3,[x,H[0]-L1-L2-.09,.05],F(26),lo);if(q)for(const e of[-.09,0,.09,.18]){const w=new T.CylinderGeometry(.038,.038,.024,8);w.rotateZ(Math.PI/2);w.translate(x,H[0]-L1-L2-.12,e);B.add(w,F(s>0?14:14),lo)}}
      else B.slab(.085,.075,.25,[x,H[0]-L1-L2-.02,.055],F(run?4:1),lo);
      const S1=[s*.19,sh[0]-.03,sh[1]],el=[S1[0]+s*.03,S1[1]-.28,S1[2]];if(push){const W=[s*.2,1.02,.42];B.rod(S1,[s*.23,1.12,.12],.047,.04,TOP);B.rod([s*.23,1.12,.12],W,.036,.03,SK);continue}
      const AA=[S1[1],S1[2],skate?.25:0,skate?.75:run?.62:.34,t+Math.PI],EE=[el[1],el[2],run?-1.6:skate?-.5:-.22,skate?.3:.12,t+Math.PI],u={a:AA,l:skate?[S1[0],s*.3]:[0,0]},w={a:AA,b:EE,l:u.l};B.rod(S1,el,.049,.04,TOP,u);B.rod(el,[el[0],el[1]-.25,el[2]],.037,.028,SK,w);if(q)B.ball([el[0],el[1]-.28,el[2]],.04,SK,[.8,1.2,1],w)}
    const h=trunk(B,H,sh,1,skate,hat);if(hat&&q&&!skate&&!run)B.slab(.26,.36,.13,[0,sh[0]-.24,sh[1]-.2],F(6));return B}
  function stroller(q){const B=walker(q,{push:1,long:1});for(const[x,z]of[[-.24,.55],[.24,.55],[0,1.15]])B.wheel(.15,z,.15,x,.022,F(24));B.rod([-.24,.15,.55],[-.21,1.02,.42],.014,.014,F(28),{},4);B.rod([.24,.15,.55],[.21,1.02,.42],.014,.014,F(28),{},4);B.rod([-.21,1.02,.42],[.21,1.02,.42],.017,.017,F(24),{},5);for(const s of[-1,1])B.rod([s*.22,.55,.52],[0,.16,1.15],.014,.014,F(28),{},4);
    B.slab(.4,.1,.5,[0,.45,.78],F(1),{},.25);B.slab(.4,.45,.08,[0,.68,.55],F(1),{},-.35);B.ball([0,.82,.68],.27,F(6),[.85,.8,1],{},1);B.ball([0,.72,.75],.09,SK);return B}
  /* a bicycle trailer with a child inside, behind a parent */
  function trailer(q){const B=cyclist(q,1,0,27),z=-1.75;for(const s of[-1,1])B.wheel(.25,z,.25,s*.4,.02,F(24));B.rod([.12,.34,-.5],[.3,.3,-1.25],.014,.014,F(26),{},4);B.slab(.62,.3,.86,[0,.42,z+.08],F(29));B.slab(.6,.36,.5,[0,.72,z-.08],F(29));B.slab(.56,.05,.6,[0,.88,z-.05],F(5));B.slab(.5,.26,.03,[0,.68,z+.3],F(1),{},-.5);B.rod([-.29,.6,z-.35],[-.29,1.75,z-.38],.007,.007,F(4),{},3);B.slab(.02,.16,.24,[-.29,1.66,z-.5],F(14));return B}
  function dog(q){const B=new Body(q);for(const[x,z,t]of[[-.07,.2,0],[.07,.2,Math.PI],[-.07,-.2,Math.PI],[.07,-.2,0]])B.rod([x,.4,z],[x,.02,z],.036,.022,LOW,{a:[.4,z,0,.5,t]});B.rod([0,.43,-.26],[0,.46,.26],.1,.12,LOW,{},q?9:5);B.rod([0,.5,.24],[0,.66,.38],.07,.06,LOW);B.ball([0,.7,.43],.085,LOW,[.9,.95,1.15]);B.rod([0,.68,.48],[0,.66,.58],.045,.032,LOW);for(const s of[-1,1])B.slab(.03,.09,.05,[s*.065,.76,.4],LOW);B.rod([0,.48,-.26],[0,.66,-.42],.025,.012,LOW,{a:[.48,-.26,0,.25,0]});B.rod([0,.6,.3],[.26,.8,-.45],.006,.006,F(5),{},3);return B}
  const KINDS={road:q=>cyclist(q,1,1,5),city:q=>cyclist(q,1,0,6),kid:q=>cyclist(q,.7,0,9),tow:trailer,walk:q=>walker(q,{long:0}),walk2:q=>walker(q,{long:1,hat:1}),run:q=>walker(q,{run:1}),skate:q=>walker(q,{skate:1,long:0}),pram:stroller,dog};
  const LEN={road:1.8,city:1.8,kid:1.3,tow:3.4,walk:.5,walk2:.5,run:.6,skate:.8,pram:1.2,dog:.9};
  /* three of every kind: the full and the light shape, and the light shape once more that is not seen and only throws the shadow of everybody near */
  const ghost=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false});
  function meshes(){if(kinds)return;kinds={};for(const k in KINDS)kinds[k]=[1,0,2].map(q=>{const g=KINDS[k](q===1?1:0).geo(),cap=q===1?14:q?40:80,m=new T.InstancedMesh(g,q===2?ghost:mat,cap);m.userData.cost=g.attributes.position.count/3;for(const n of['iPal','iRun']){const a=new T.InstancedBufferAttribute(new Float32Array(cap*4),4);a.setUsage(T.DynamicDrawUsage);g.setAttribute(n,a)}m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.count=0;m.visible=false;m.castShadow=q===2;m.customDepthMaterial=shade;m.receiveShadow=false;group.add(m);return m})}
  /* ---- who is out today: the whole road at once, so nobody appears or vanishes in plain sight ---- */
  /* the two turning places: the one by the barrier near the start (east), and the far one. The ride starts just past the east one, so east to west runs on over the end of the lap */
  const EW=()=>{const[a,b]=R.fine;return a[0]>b[0]?[a,b]:[b,a]},wrap=d=>((d%R.len)+R.len)%R.len;
  const H=()=>{const[E,W]=EW();return wrap(W[0]-E[1])},rnd=(a,b)=>a+Math.random()*(b-a),pick=l=>l[Math.random()*l.length|0];
  function fill(){people=[];const me=mine(),n=(mode==='busy'?.65:.3)*(R.mex?1.6:R.paris?1.25:1),L=H(),put=(k,s,dir,o,v,x={})=>{const bike='road city kid tow'.includes(k),p={k,s:clamp(s,2,L-2),dir,o,o0:o,v,top:v,run:rnd(0,TAU),spin:rnd(0,TAU),yaw:null,turn:0,k1:1,size:k==='dog'?rnd(.75,1.15):k==='kid'?rnd(.88,1.12):rnd(.94,1.05),
        pal:[pick(k==='road'||k==='run'?JERSEY:TOPS),k==='dog'?pick([30,31,20,4]):pick(k==='road'?[0,0,15,1]:LEGS),pick([16,17,18,18,19]),bike||k==='skate'?pick(HATS):pick([20,21,22,23,20,4,5])],ph:rnd(0,TAU),...x};if(p.s-me[0]<16&&p.s-me[0]>-16)p.s=clamp(p.s+36*Math.sign(p.s-me[0]||1),2,L-2);people.push(p);return p},
      each=(per,f)=>{for(let i=Math.round(per*L/1000*n);i>0;i--)f(rnd(0,L),Math.random()<.5?1:-1)};
    if(R.palm){ // the boardwalk early on a hot morning: a few runners and walkers, each on their own side of the deck
      each(4,(s,d)=>put('run',s,d,rnd(1.6,2.4),rnd(2.4,3.4)));each(.8,(s,d)=>{const v=rnd(2.4,3);put('run',s,d,1.7,v);put('run',s-d*.3,d,2.5,v)});each(2,(s,d)=>put(Math.random()<.5?'walk':'walk2',s,d,rnd(2,2.6),rnd(1.15,1.45)));return}
    each(9,(s,d)=>put('city',s,d,rnd(1.9,3),rnd(4.4,6.2)));
    each(6,(s,d)=>put('road',s,d,rnd(1,1.9),rnd(7.2,9.6)));
    each(1.2,(s,d)=>{const v=rnd(7.5,9),n=3+Math.random()*3|0,c=pick(JERSEY);for(let i=0;i<n;i++){const p=put('road',s-d*(i>>1)*2.7,d,i%2?1:1.9,v);if(Math.random()<.6)p.pal[0]=c}});
    each(2.6,(s,d)=>{const v=rnd(4.2,5.4);put('city',s,d,1.7,v);put('city',s-d*rnd(-.4,.6),d,2.9,v)}); // side by side
    each(2.4,(s,d)=>{const v=rnd(2.9,3.6);put('city',s,d,2.2,v);put('kid',s+d*rnd(.4,2.4),d,3.1,v);if(Math.random()<.5)put('kid',s+d*rnd(3,4.6),d,2.9,v);if(Math.random()<.5)put(Math.random()<.5?'tow':'city',s-d*rnd(3.6,4.6),d,2.7,v)});
    each(1.2,(s,d)=>put('tow',s,d,2.5,rnd(3.9,4.8)));
    each(5,(s,d)=>put('skate',s,d,rnd(2.1,2.9),rnd(4,6)));each(.8,(s,d)=>{const v=rnd(4,5);put('skate',s,d,1.8,v);put('skate',s-d*2.4,d,2.9,v)});
    each(5.5,(s,d)=>put('run',s,d,rnd(3.3,3.9),rnd(2.6,3.7)));each(1.3,(s,d)=>{const v=rnd(2.5,3.2);put('run',s,d,2.9,v);put('run',s-d*.3,d,3.8,v)});
    each(2.6,(s,d)=>{const v=rnd(1.2,1.45);put('walk',s,d,3.1,v);put('walk2',s+d*.2,d,3.85,v);if(Math.random()<.35)put('walk',s-d*1.4,d,3.5,v)});
    each(1.6,(s,d)=>put(Math.random()<.5?'walk':'walk2',s,d,rnd(3.4,4),rnd(1.2,1.5)));each(1.1,(s,d)=>{const v=rnd(1.15,1.4);put('pram',s,d,3.2,v);if(Math.random()<.7)put('walk2',s-d*.3,d,4.05,v)});
    each(1.2,(s,d)=>{const v=rnd(1.15,1.4);put('walk',s,d,3.2,v);put('dog',s+d*.5,d,3.65,v)})}
  /* s to a spot on the road */
  const at=(s,o)=>{const d=wrap(EW()[0][1]+clamp(s,-6,H()+6)),a=samp(R.x,d-4),b=samp(R.z,d-4),x=samp(R.x,d+4)-a,z=samp(R.z,d+4)-b,l=Math.hypot(x,z)||1;return[samp(R.x,d)-z/l*o,samp(R.y,d)+SCAN.tilt(d,o),samp(R.z,d)+x/l*o,Math.atan2(x,z),(samp(R.y,d+4)-samp(R.y,d-4))/8]};
  const mine=()=>{const d=st.real??st.d,[E,W]=EW(),h=H(),u=wrap(d-E[1]);return u<=h?[u,1]:[clamp(h-wrap(d-W[1]),0,h),-1]};
  const look0=new T.Vector3(),Q=new T.Matrix4(),q0=new T.Quaternion(),e0=new T.Euler(0,0,0,'YXZ'),v0=new T.Vector3(),s0=new T.Vector3();
  function step(dt){if(!on()){if(group)clear();return}if(!group){group=new T.Group();scene.add(group);ends()}if(mode==='off'){if(people.length){people=[];for(const k in kinds||{})for(const m of kinds[k]){m.count=0;m.visible=false}}dodge=0;gate(dt);return}
    meshes();if(made!==mode||!people.length){fill();made=mode}dt=Math.min(dt||0,.1);const[ms,md]=mine(),mv=st.v||0,L=H(),n={},close=[];let want=0;for(const k in kinds)n[k]=[0,0,0];
    for(const p of people){if(Math.abs(p.s-ms)<70)close.push(p);else p.fine=false}
    /* only who the camera can see is drawn. Full detail for the nearest of them; who has it keeps it a little longer, so nobody flickers */
    cam.getWorldDirection(look0);
    {let left=R.mex?1800:FINE;for(const[,p]of close.map(p=>[(p.seen===false?500:0)+Math.abs(p.s-ms)-(p.fine?3:0),p]).sort((a,b)=>a[0]-b[0])){const c=kinds[p.k][0].userData.cost;p.fine=p.seen!==false&&left>=c;if(p.fine)left-=c}}
    for(const p of people){const e=p.s-ms,near=Math.abs(e)<70;let o=p.o0,v=p.top;
      if(!p.turn){const left=p.dir>0?L-p.s:p.s;if(near){
          /* the rider comes up from behind: they keep right, and the rider swings out a little */
          const gap=e*md;if(p.dir===md){if(gap>-4&&gap<8+Math.max(0,mv-p.v)*3&&(mv>p.v||gap<5)&&o>1.3){o=Math.max(o,Math.min(4.1,o+.9));if(gap>-2.5&&p.o>1.5)want=1}else if(gap<=0&&gap>-30&&p.v>mv&&o>.9){if(p.o0<2.95)o=.35;else o=Math.max(o,3.7)}}
          for(const r of close)if(r!==p&&r.dir===p.dir&&!r.turn){const g=(r.s-p.s)*p.dir;if(g>-1&&g<3+LEN[p.k]+(p.top-r.top)*3&&p.top>r.top+.25&&Math.abs(r.o-p.o)<1&&r.o>=p.o-.3)o=Math.min(o,Math.max(.5,r.o-1.15))}}
        /* at the end of the road everybody turns round; while the rider is turning there, the others wait a moment at the side */
        if(left<9){const busy=(p.dir>0?L-ms:ms)<24&&mode!=='off'&&near;if(busy&&left<7){v=0;o=Math.max(o,3.9)}else if(left<p.k1*4)p.turn=.001}}
      if(p.turn){const r=Math.max(1,Math.abs(p.o));if(!p.r){p.r=r;p.c=p.s}p.turn+=Math.max(.9,Math.min(p.v,3))*dt/p.r;const a=p.turn;p.s=p.c+p.dir*Math.sin(a)*p.r*.8;p.lat=p.r*Math.cos(a);if(a>=Math.PI){p.dir=-p.dir;p.o=p.r;p.turn=0;p.r=0;p.lat=null;p.k1=rnd(.3,1.8)}}
      else{p.v+=clamp(v-p.v,-3*dt,1.2*dt);p.s+=p.dir*p.v*dt;p.o+=clamp((o-p.o)*Math.min(1,dt*1.6),-1.1*dt,1.1*dt)}
      const f=p.k==='walk'||p.k==='walk2'||p.k==='pram'?p.v*4.5:p.k==='run'?p.v*2.05+2.8:p.k==='skate'?2.6+p.v*.35:p.k==='dog'?p.v*6:p.k==='road'?8.8:p.k==='kid'?7.6:6.4;if(p.v>.15)p.run+=f*dt;p.spin+=p.v*dt/.34;
      if(Math.abs(e)>FAR)continue;const sway=p.k==='skate'?.22*Math.sin(p.run):p.k==='kid'?.1*Math.sin(p.run*.31+p.ph):0,w=at(p.s,p.turn?p.lat*p.dir:(p.o+sway)*p.dir);
      let yaw=w[3]+(p.dir>0?0:Math.PI)-(p.turn?p.turn:0);if(p.yaw===null||p.turn)p.yaw=yaw;let g=yaw-p.yaw;g-=Math.round(g/TAU)*TAU;p.yaw+=g*Math.min(1,dt*5);
      const dc=Math.hypot(w[0]-cam.position.x,w[2]-cam.position.z),K=kinds[p.k],ahead=((w[0]-cam.position.x)*look0.x+(w[2]-cam.position.z)*look0.z)/(Math.hypot(look0.x,look0.z)||1),bob=p.k==='run'&&p.v>.2?.05*Math.abs(Math.sin(p.run)):p.k==='walk'||p.k==='walk2'?.02*Math.abs(Math.sin(p.run)):0;
      const put=l=>{if(n[p.k][l]>=K[l].instanceMatrix.count)return false;const i=n[p.k][l]++,m=K[l];m.setMatrixAt(i,Q);m.geometry.attributes.iPal.array.set(p.pal,i*4);m.geometry.attributes.iRun.array.set([p.v>.15?p.run%TAU:0,p.spin%TAU,0,0],i*4);return true};
      e0.set(-Math.atan(w[4])*p.dir,p.yaw,p.k==='skate'?-.07*Math.sin(p.run):p.turn&&LEN[p.k]>1?.16:0);Q.compose(v0.set(w[0],w[1]+bob+.015,w[2]),q0.setFromEuler(e0),s0.set(p.size,p.size,p.size));
      p.seen=look0.y<-.6||ahead>.45*Math.sqrt(Math.max(0,dc*dc-ahead*ahead))-4;if(p.seen&&!(dc<NEAR&&p.fine&&put(0)))put(1);if(dc<NEAR)put(2)}
    for(const k in kinds)kinds[k].forEach((m,l)=>{m.count=n[k][l];m.visible=m.count>0;if(m.count){m.instanceMatrix.needsUpdate=true;m.geometry.attributes.iPal.needsUpdate=m.geometry.attributes.iRun.needsUpdate=true}});
    dodge+=((want?1.05:0)-dodge)*Math.min(1,dt*2);gate(dt)}
  /* ---- the two ends. Places come from the ride's own scene (R.weekend), in metres like the scan: [x, z, a point it faces x, z, ...] ---- */
  function sitter(q,wave){const B=new Body(q),H=[.5,-.08],lean=-.16,TL=.5,sh=[H[0]+TL*Math.cos(lean),H[1]+TL*Math.sin(lean)];
    for(const s of[-1,1]){const x=s*.1;B.rod([x,.5,-.06],[x*1.35,.5,.38],.085,.06,LOW);B.rod([x*1.35,.5,.38],[x*1.5,.09,.42+s*.05],.055,.04,LOW);B.ball([x*1.35,.5,.38],.06,LOW);B.slab(.09,.08,.26,[x*1.5,.04,.48+s*.05],F(4));
      const S1=[s*.19,sh[0]-.03,sh[1]];if(wave&&s>0){const j={a:[S1[1],S1[2],0,0,0],l:[S1[0]+.12,.55]};B.rod(S1,[.4,S1[1]+.1,S1[2]+.06],.05,.042,TOP);B.rod([.4,S1[1]+.1,S1[2]+.06],[.44,S1[1]+.38,S1[2]+.12],.036,.03,SK,{a:[S1[1]+.1,S1[2]+.06,0,0,0],l:[.4,.7]});B.ball([.445,S1[1]+.44,S1[2]+.12],.05,SK,[.9,1.2,.5],{a:[S1[1]+.1,S1[2]+.06,0,0,0],l:[.4,.7]});void j}
      else{B.rod(S1,[s*.29,.72,-.04],.05,.042,TOP);B.rod([s*.29,.72,-.04],[s*.16,.62,.22],.037,.03,SK);B.ball([s*.14,.62,.25],.042,SK)}}
    trunk(B,H,sh,1,0,1);
    /* the folding chair: cloth seat and back on crossed metal legs, with arm rests and a cup holder */
    B.slab(.54,.03,.46,[0,.41,.06],F(6));B.slab(.54,.56,.03,[0,.72,-.27],F(6),{},-.17);for(const s of[-1,1]){const x=s*.29;B.rod([x,.02,-.24],[x,.44,.28],.012,.012,F(28),{},4);B.rod([x,.02,.3],[x,.44,-.2],.012,.012,F(28),{},4);B.rod([x,.4,-.2],[x,1.0,-.33],.012,.012,F(28),{},4);B.rod([x,.44,.28],[x,.66,.26],.012,.012,F(28),{},4);B.slab(.07,.02,.46,[x,.67,.03],F(1))}
    for(const z of[-.24,.3])B.rod([-.29,.03,z],[.29,.42,z>0?.28:-.2],.011,.011,F(28),{},4),B.rod([.29,.03,z],[-.29,.42,z>0?.28:-.2],.011,.011,F(28),{},4);if(q){const c=new T.CylinderGeometry(.04,.034,.12,9);c.translate(.29,.74,.2);B.add(c,F(4))}return B}
  function stander(q){const B=new Body(q),H=[.93,0],sh=[1.43,0];for(const s of[-1,1]){B.rod([s*.1,.95,0],[s*.12,.5,.01],.085,.058,LOW);B.rod([s*.12,.5,.01],[s*.13,.08,0],.055,.04,LOW);B.slab(.09,.08,.26,[s*.13,.04,.05],F(1));const S1=[s*.19,1.4,0];if(s>0){const l={a:[1.45,.05,0,0,0],l:[.34,.7]};B.rod(S1,[.34,1.45,.05],.05,.042,TOP);B.rod([.34,1.45,.05],[.4,1.73,.1],.037,.03,SK,l);B.ball([.405,1.79,.1],.05,SK,[.9,1.2,.5],l)}else{B.rod(S1,[-.27,1.12,-.03],.05,.042,TOP);B.rod([-.27,1.12,-.03],[-.2,.95,.14],.037,.03,SK);B.ball([-.19,.93,.17],.042,SK)}}trunk(B,H,sh,1,0,1);return B}
  const box4=(x,X,Y,w,h,c)=>{x.fillStyle=c;x.fillRect(X,Y,w,h)},word=(x,t,X,Y,s,c,w,f='800')=>{x.fillStyle=c;x.font=f+' '+s+'px Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(t,X,Y,w)};
  let boardM=null;const PICT={rail:[0,0,1024,96],bike:[0,100,1024,300],park:[0,404,1024,300],shut:[0,710,300,310],slow:[306,710,230,310],bib:[542,710,300,230],name:[0,1028,1024,500]};
  function boards(){if(boardM)return boardM;const map=paint(1024,1536,x=>{
      box4(x,0,0,1024,96,'#eeece2');x.save();x.beginPath();x.rect(0,0,1024,96);x.clip();x.fillStyle='#1d5a4c';for(let i=-1;i<10;i++){x.beginPath();x.moveTo(i*116,96);x.lineTo(i*116+58,96);x.lineTo(i*116+154,0);x.lineTo(i*116+96,0);x.fill()}x.restore();
      box4(x,0,100,1024,300,'#1c8a9c');x.fillStyle='#7cc142';x.beginPath();x.moveTo(0,400);x.quadraticCurveTo(420,280,1024,392);x.lineTo(1024,400);x.fill();word(x,'Weekend Bikedays',512,186,104,'#fff',960);word(x,'Vélos-weekends',512,304,96,'#e9f6c8',960);
      box4(x,0,404,1024,300,'#134f55');word(x,'Parkway reserved for active use',512,490,62,'#fff',960);word(x,'Promenade réservée à la',512,570,62,'#cfe8c0',960);word(x,'mobilité active',512,640,62,'#cfe8c0',960);
      box4(x,0,710,300,310,'#f6f5ef');x.strokeStyle='#17181a';x.lineWidth=6;x.strokeRect(6,716,288,298);x.fillStyle='#c4161c';x.beginPath();x.arc(150,800,66,0,7);x.fill();box4(x,102,786,96,28,'#fff');word(x,'ROAD CLOSED',150,908,40,'#17181a',270);word(x,'ROUTE FERMÉE',150,962,38,'#17181a',270);
      box4(x,306,710,230,310,'#17181a');box4(x,312,716,218,298,'#fff');word(x,'MAXIMUM',421,756,38,'#17181a',200);word(x,'20',421,866,150,'#17181a');word(x,'km/h',421,972,52,'#17181a');
      box4(x,542,710,300,230,'#fbfaf4');x.strokeStyle='#c4161c';x.lineWidth=10;x.strokeRect(550,718,284,214);word(x,'BÉNÉVOLE',692,790,52,'#17181a',262);word(x,'VOLUNTEER',692,866,50,'#17181a',262);
      box4(x,0,1028,1024,500,'#17464a');x.fillStyle='#6fb544';x.beginPath();x.moveTo(0,1028);x.lineTo(360,1028);x.quadraticCurveTo(150,1070,0,1190);x.fill();x.strokeStyle='#e9efe6';x.lineWidth=6;x.strokeRect(10,1038,1004,480);word(x,'Promenade',512,1172,74,'#fff',900,'600');word(x,'Sir-George-Étienne-Cartier',512,1284,92,'#fff',930);word(x,'Parkway',512,1396,74,'#fff',900,'600')});
    map.anisotropy=4;return boardM=new T.MeshLambertMaterial({map,side:T.FrontSide})}
  /* a flat picture from the sheet, seen right from both sides */
  function pict(o,k,p,yaw,w,h,tilt=0,both=1){const[u,v,W,H]=PICT[k],U=[u/1024,(u+W)/1024],Y=[1-v/1536,1-(v+H)/1536];for(const f of both?[0,Math.PI]:[0]){const r=yaw+f,c=Math.cos(r),s=Math.sin(r),q=(a,b)=>{const l=Math.sin(tilt)*b*(f?1:-1)*-1+.012;return[p[0]+a*c+l*s,p[1]+b*Math.cos(tilt),p[2]-a*s+l*c]},A=q(-w/2,-h/2),B=q(w/2,-h/2),D=q(w/2,h/2),E=q(-w/2,h/2);o.p.push(...A,...B,...D,...A,...D,...E);o.u.push(U[0],Y[1],U[1],Y[1],U[1],Y[0],U[0],Y[1],U[1],Y[0],U[0],Y[0])}}
  const woodS=shape([[box(2.44,.2,.035,0,.98,0),0],[box(2.3,.1,.03,0,.42,.0),1],...[-1,1].flatMap(s=>[-1,1].map(t=>{const g=new T.BoxGeometry(.085,1.12,.04);g.rotateX(t*.36);g.translate(s*1.02,.5,t*.2);return[g,1]}))]),
    drumS=shape([[cyl(.24,.29,.95,0,.5,0,14),0],...[.3,.66].map(y=>[cyl(.262,.27,.13,0,y,0,14),1]),[cyl(.36,.36,.08,0,.04,0,12),2]]),stakeS=shape([[box(.09,1.75,.045,0,.87,-.04),0],[box(.75,.07,.09,0,.05,0),0],[box(.09,.07,.8,0,.05,0),0],[box(.42,.13,.24,.2,.13,.18),1],[box(.42,.13,.24,-.2,.13,-.2),1]]),slowS=shape([[cyl(.033,.033,2.25,0,1.125,0,8),0],[box(.62,.86,.018,0,1.96,0),0]]),
    coneS=shape([[new T.CylinderGeometry(.03,.17,.7,10).translate(0,.37,0),0],[new T.CylinderGeometry(.075,.115,.18,10).translate(0,.42,0),1],[box(.4,.05,.4,0,.03,0),0]]),postS2=shape([[box(.14,2.6,.14,0,1.3,0),0]]),
    signalS=shape([[cyl(.09,.12,5.6,0,2.8,0,10),0],[cyl(.05,.07,3.4,0,0,0,8).rotateZ(Math.PI/2).translate(1.7,5.3,0),0],...[[3.2,5.2],[.24,3.2]].flatMap(([x,y])=>[[box(.36,1.06,.24,x,y,.05),1],...[.33,0,-.33].map((h,i)=>[new T.CylinderGeometry(.115,.115,.05,14).rotateX(Math.PI/2).translate(x,y+h,.19),i===0?2:3])]),[box(.5,.3,.5,0,.1,0),4]]),lampS2=shape([[cyl(.08,.14,10,0,5,0,8),0],[cyl(.045,.06,2.4,0,0,0,6).rotateX(Math.PI/2-.12).translate(0,9.95,1.15),0],[box(.3,.13,.72,0,10.05,2.5),1]]);
  const floor=(x,z)=>{const l=land(x,z);return l.d<SCAN.half(st.d)+3?Math.max(l.b,SCAN.height(x,z)):SCAN.paved(x,z)?SCAN.height(x,z)+.06:SCAN.height(x,z)};
  let sets=[];
  function ends(){sets=[];const Wk=R.weekend,sc=C('#8a6c48'),gr=C('#1d5a4c'),kinds2={sit:sitter(1).geo(),wave:sitter(1,1).geo(),stand:stander(1).geo()};
    for(const E of Wk.ends){const G=new T.Group(),g=new Geo(),o={p:[],u:[]},face=q=>Math.atan2(q[2]-q[0],q[3]-q[1]),put=(S2,q,cols,r=face(q))=>{const y=floor(q[0],q[1]);g.stamp(S2,q[0],y,q[1],1,1,r,cols);return[q[0],y,q[1]]};
      for(const q of E.horses||[]){const r=face(q),p=put(woodS,q,[C('#eeece2'),gr]);const k=(a,y)=>[p[0]+Math.sin(r)*a,p[1]+y,p[2]+Math.cos(r)*a];pict(o,'rail',k(.022,.98),r,2.44,.2,0,0);pict(o,'rail',k(-.022,.98),r+Math.PI,2.44,.2,0,0);if(q[4])pict(o,q[4],k(.05,.62),r,1.86,.545)}
      for(const q of E.closed||[]){const r=face(q),p=put(stakeS,q,[sc,C('#b9a06c')]);pict(o,'shut',[p[0],p[1]+1.42,p[2]],r,.8,.83)}
      for(const q of E.slow||[]){const r=face(q),p=put(slowS,q,[C('#8d9296')]);for(const s of[0,Math.PI])pict(o,'slow',[p[0]+Math.sin(r+s)*.01,p[1]+1.96,p[2]+Math.cos(r+s)*.01],r+s,.58,.82,0,0)}
      for(const q of E.drums||[])put(drumS,q,[C('#e2561b'),C('#f4f2ec'),C('#17181a')],0);for(const q of E.cones||[])put(coneS,q,[C('#e8641b'),C('#f4f2ec')],0);
      for(const q of E.name||[]){const r=face(q),c=Math.cos(r),s=Math.sin(r);for(const a of[-1.15,1.15])put(postS2,[q[0]+a*c,q[1]-a*s,0,0],[C('#23383a')],r);pict(o,'name',[q[0]+s*.09,floor(q[0],q[1])+1.75,q[1]+c*.09],r,3.1,1.52)}
      for(const q of E.signals||[])put(signalS,q,[C('#8d9296'),C('#e3a21a'),C(q[4]?'#e0301e':'#3a1512'),C(q[4]?'#15251b':'#22b45a'),C('#b3b1aa')]);
      for(const l of E.isles||[]){const n=l.length,c=l.reduce((a,p)=>[a[0]+p[0]/n,a[1]+p[1]/n],[0,0]),kb=C('#bdb9ae'),gn=C(P.verge),top=(p,h=.2)=>[p[0],floor(p[0],p[1])+h,p[1]],inn=p=>{const d=Math.hypot(c[0]-p[0],c[1]-p[1]);return[p[0]+(c[0]-p[0])/d*.35,p[1]+(c[1]-p[1])/d*.35]};
        l.forEach((a,i)=>{const b=l[(i+1)%n],A=inn(a),B=inn(b);g.quad(top(a,-.2),top(b,-.2),top(b),top(a),kb,.85);g.quad(top(a),top(b),top(B),top(A),kb,1)});for(let i=0,j=n-1;i+1<j-0&&j>0;i++,j--){const q=[l[i],l[i+1],l[j-1],l[j]].map(p=>top(inn(p),.23));g.quad(q[0],q[1],q[2],q[3],gn,1.05)}}
      for(const q of E.lamps||[])put(lampS2,q,[C('#9ca2a4'),C('#d9d6ca')]);
      const m=g.mesh(true);m.receiveShadow=true;G.add(m);if(o.p.length){const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(o.p,3));b.setAttribute('uv',new T.Float32BufferAttribute(o.u,2));b.computeVertexNormals();const w=new T.Mesh(b,boards());w.castShadow=false;w.receiveShadow=true;G.add(w)}
      /* the volunteers, each with a bib front and back */
      const run=[],bib={p:[],u:[]};for(const k in kinds2){const l=(E.people||[]).filter(q=>q[4]===k);if(!l.length)continue;const b=kinds2[k].clone(),m=new T.InstancedMesh(b,mat,l.length),A=new Float32Array(l.length*4),B=new Float32Array(l.length*4);l.forEach((q,i)=>{const y=floor(q[0],q[1])+.01,r=face(q);m.setMatrixAt(i,new T.Matrix4().compose(V(q[0],y,q[1]),new T.Quaternion().setFromEuler(new T.Euler(0,r,0)),V(1,1,1)));A.set(q[5]||[13,1,18,5],i*4);B[i*4]=i*1.7;
          const S3=Math.sin(r),C3=Math.cos(r),sit=k!=='stand',by=sit?.79:1.2,bz=sit?-.13:0,ti=sit?-.16:0;for(const f of[1,-1]){const dz=bz+f*.158;pict(bib,'bib',[q[0]+S3*dz,y+by,q[1]+C3*dz],r+(f<0?Math.PI:0),.3,.25,ti*f,0)}});
        b.setAttribute('iPal',new T.InstancedBufferAttribute(A,4));const a=new T.InstancedBufferAttribute(B,4);a.setUsage(T.DynamicDrawUsage);b.setAttribute('iRun',a);m.frustumCulled=false;m.castShadow=true;m.customDepthMaterial=shade;G.add(m);run.push(a)}
      if(bib.p.length){const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(bib.p,3));b.setAttribute('uv',new T.Float32BufferAttribute(bib.u,2));b.computeVertexNormals();G.add(new T.Mesh(b,boards()))}
      const c=(E.horses||E.name||[[0,0]])[0];group.add(G);sets.push({G,x:c[0],z:c[1],run})}for(const k in kinds2)kinds2[k].dispose()}
  /* the two ends are drawn only when they are in reach, and somebody waves as you come by */
  function gate(dt){const x=samp(R.x,st.d),z=samp(R.z,st.d);for(const e of sets){const d=Math.hypot(e.x-x,e.z-z);e.G.visible=d<900;if(d<90)for(const a of e.run){for(let i=0;i<a.count;i++)a.array[i*4]+=dt*5.2;a.needsUpdate=true}}}
  function clear(){if(group){scene.remove(group);group.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry)o.geometry.dispose()})}group=kinds=made=null;people=[];sets=[];dodge=0}
  const sel=document.createElement('select');sel.id='weekend';sel.setAttribute('aria-label','People on the road');sel.innerHTML='<option value="busy">People: busy weekend</option><option value="few">People: quiet morning</option><option value="off">People: off</option>';sel.value=mode;sel.onchange=()=>{mode=sel.value;store.set('weekend',mode);people=[]};
  const show=()=>{clear();sel.hidden=!on()};
  return{step,show,clear,sel,aside:()=>on()?dodge:0,people:()=>people,mine,on,kit:{cyclist,walker,stroller,stander,sitter,dog,trunk,Body,F,JOINT,mat,shade}};
})();
