/* ---------- Rockies: bare limestone, snow and alpine meadows from the land cover, milky blue lakes, and what stands beside them.
   Places come from the ride's own scene (R.rocky, in metres like the ground); everything is drawn here. ---------- */
const ROCKIES=(()=>{
  const {rr,inst,human,car,setSeed,rockM}=LOOK.kit,on=()=>!!(R&&R.rocky),win=()=>P===S.winter;
  /* ---- the ground: how much of a spot is woods, rock and snow, without the hard edges of the land cover's squares ---- */
  const c1=new T.Color(),share=[0,0,0];
  function shares(x,z,w){let a=0,b=0,c=0;const j=w*.8*noise(x/47,z/47),k=w*.8*noise(x/53+9,z/53);for(const[u,v]of[[0,0],[-.7,-.7],[.7,-.7],[-.7,.7],[.7,.7]]){const q=SCAN.cover(x+u*w+j,z+v*w+k);if(q===1)a+=.2;else if(q===6)b+=.2;else if(q===7)c+=.2}share[0]=a;share[1]=b;share[2]=c;return share}
  /* one point of the ground. wood: litter under the trees close by; up: how far the woods stand above the ground here. Gives [colour, litter, rock, leafy]; litter below zero is snow */
  const out=[c1,0,0,0];
  function paint(x,z,h,ny,up,wood,s,q){const f=shares(x,z,Math.max(26,s*.55)),n=noise(x/210,z/210)*.6+noise(x/37,z/37)*.4,autumn=P===S.autumn,steep=1-sm(.60,.80,ny),far=s>=16;const shore=(R.rocky.lakes||[]).some(l=>h<l[4]+6&&Math.hypot(x-l[0],z-l[1])<l[2]);
    let rock=shore?.12:Math.max(f[1]*1.15*mix(.16,1,sm(1720,2000,h)),steep*(h>1950?1:clamp(.35+f[1]*3,0,1))) /* low in the valley, towns and roads read as bare ground too */,snow=f[2]*(1-steep*.55)*sm(1850,2150,h),wd=up>0?1:far?f[0]:0;
    c1.copy(C(win()?'#dfe6ee':autumn?P.verge:GRASS)).lerp(C(win()?'#eef2f6':autumn?'#8f7a45':'#7b7f4d'),sm(1650,2350,h+n*160)); // straw and heather higher up
    if(wd>0){const larch=autumn?sm(1980,2120,h+n*60)*(1-sm(2330,2420,h))*(q>.35?1:.3):0,t=C(win()?'#4f6a63':q<.3?'#26402f':q<.65?'#2c4834':'#365239');c1.lerp(larch>0?c2.copy(t).lerp(C('#c99a2c'),larch*.8):t,wd);rock*=1-wd;snow*=1-wd;if(win())snow=.22*(q>.5?1:.4)}
    else if(win())snow=Math.max(snow,(1-steep)*.95);
    rock*=1-Math.min(1,snow);out[1]=snow>.03?-snow:wood;out[2]=clamp(rock,0,1);out[3]=wd>0?wd*.9:h>1900&&far?.6*(1-out[2])*(1-Math.min(1,snow)):0;return out}
  const c2=new T.Color();
  /* the shore of a big lake, where the coarse land cover still says water */
  const above=(x,z,h)=>(R.rocky.lakes||[]).some(l=>h>l[4]+2&&Math.hypot(x-l[0],z-l[1])<l[2]);
  /* ---- lakes: rock flour from the glaciers makes the big ones milky blue ---- */
  const GRASS='#66763f',LAKE='#4f8f92';const lake=(x,z)=>{if(win())return C('#dbe6ee');for(const l of R.rocky.lakes||[])if(Math.hypot(x-l[0],z-l[1])<l[2])return C(l[3]);return C(LAKE)};

  /* ---- the big hotel: cream walls, eight rows of windows, steep blue-grey roofs ---- */
  function hotel(g,o,y,H,roofH,sty){const n=o.length,wall=C(sty.w),top=C(win()?'#eef2f6':sty.t),glass=C('#34424c'),trim=C(sty.e||'#f4eee0');let ar=0;for(let i=0;i<n;i++){const a=o[i],b=o[(i+1)%n];ar+=a[0]*b[1]-b[0]*a[1]}const sg=ar>0?1:-1;
    const nrm=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[1]-a[1])/l*sg,-(b[0]-a[0])/l*sg,l]};
    const inn=o.map((p,i)=>{const u=nrm(o[(i+n-1)%n],p),v=nrm(p,o[(i+1)%n]),k=1/Math.max(.45,1+u[0]*v[0]+u[1]*v[1]),d=sty.in||3.6;return[p[0]-(u[0]+v[0])*k*d,p[1]-(u[1]+v[1])*k*d]});
    for(let i=0;i<n;i++){const a=o[i],b=o[(i+1)%n],N=nrm(a,b),l=N[2];if(l<.4)continue;g.quad([a[0],y-3,a[1]],[b[0],y-3,b[1]],[b[0],y+H,b[1]],[a[0],y+H,a[1]],wall,.94+.06*Math.abs(N[0]));
      const e=(p,h,k)=>[p[0]+N[0]*k,y+h,p[1]+N[1]*k];g.quad(e(a,H-.5,.35),e(b,H-.5,.35),e(b,H,.35),e(a,H,.35),trim);
      g.quad(e(a,H,.35),e(b,H,.35),[inn[(i+1)%n][0],y+H+roofH,inn[(i+1)%n][1]],[inn[i][0],y+H+roofH,inn[i][1]],top,.82+.2*Math.abs(N[1]));
      if(l<3)continue;const m=Math.max(1,Math.round(l/3.6)),fl=Math.floor(H/3.1);for(let k=0;k<m;k++){const s=(k+.5)/m,X=mix(a[0],b[0],s)+N[0]*.06,Z=mix(a[1],b[1],s)+N[1]*.06,tx=(b[0]-a[0])/l,tz=(b[1]-a[1])/l,Q=(w,h0,h1,c)=>g.quad([X-tx*w,y+h0,Z-tz*w],[X+tx*w,y+h0,Z+tz*w],[X+tx*w,y+h1,Z+tz*w],[X-tx*w,y+h1,Z-tz*w],c);for(let r=0;r<fl;r++)Q(r?.62:1.2,r*3.1+(r?1:.5),r*3.1+2.6,glass);
        if(k%2===0&&l>9&&roofH>3){const D=(w,h0,h1,d,c)=>g.quad([X-tx*w+N[0]*d,y+h0,Z-tz*w+N[1]*d],[X+tx*w+N[0]*d,y+h0,Z+tz*w+N[1]*d],[X+tx*w+N[0]*d,y+h1,Z+tz*w+N[1]*d],[X-tx*w+N[0]*d,y+h1,Z-tz*w+N[1]*d],c);D(.95,H+.5,H+2.7,.12,trim);D(.55,H+.9,H+2.4,.18,glass)}}}
    const v=inn.map(p=>new T.Vector2(p[0],p[1]));for(const f of T.ShapeUtils.triangulateShape(v,[]))g.tri(...f.flatMap(i=>[v[i].x,y+H+roofH,v[i].y]),top,1.05)}
  /* a log building with a gable roof: x, z, heading, length, width, wall height, colours */
  function lodge(g,[x,z,ry,L,W,H,w,t],y){g.stamp(shape([[box(W,H+3,L,0,(H-3)/2,0),0],[roof(W+1.6,W*.42,L+2,H),1],[box(.1,1.2,L*.8,W/2,H*.45,0),2],[box(.1,1.2,L*.8,-W/2,H*.45,0),2],[box(W*.6,1.4,.1,0,H*.45,L/2),2],[box(W*.6,1.4,.1,0,H*.45,-L/2),2]]),x,y,z,1,1,ry*Math.PI/180,[C(w||'#6d4a30'),C(win()?'#eef2f6':t||'#4c4a45'),C('#2b3b4a')])}
  /* an open canoe, upside up, 5 m long */
  const canoeS=(()=>{const g=[],n=8,q=k=>{const f=k/n*2-1;return[f*2.5,.44*Math.pow(1-f*f,.62),.36+.2*f*f]},p=[];for(let i=0;i<n;i++){const a=q(i),b=q(i+1);for(const s of[-1,1]){const A=[s*a[1],a[2],a[0]],B=[s*b[1],b[2],b[0]],K=[0,.04+.18*Math.pow(Math.abs(a[0])/2.5,4),a[0]],M=[0,.04+.18*Math.pow(Math.abs(b[0])/2.5,4),b[0]];p.push(...A,...B,...M,...A,...M,...K)}}const e=new T.BufferGeometry();e.setAttribute('position',new T.Float32BufferAttribute(p,3));return shape([[e,0],[box(.7,.04,.22,0,.34,-1.3),1],[box(.74,.04,.22,0,.34,1.2),1]])})();
  const CAN=['#b3261e','#b3261e','#1f5f8f','#2f7a4a','#b3261e'];
  const folk=(g,x,y,z,a,k)=>g.stamp(human,x,y,z,1,.93+.12*h2(k,4),a,[C(['#2c3340','#5a6472','#c3b48f'][k%3]),C(['#2b9aa6','#f2f2ee','#c2303a','#20242c','#3c6fb8','#e7b93c'][h2(k,2)*6|0]),C(['#d9a47e','#8a5a3c','#f0c8a4'][k*7%3]),C(['#2a1d16','#5b3a22','#c9a36a'][k*5%3])]);
  /* a shuttle bus standing still or driving: 11.5 m, middle at the origin, front towards +z */
  const busS=shape([[box(2.5,2.35,11.4,0,1.62,0),0],[box(2.54,.95,9.6,0,2.1,-.5),1],[box(2.3,1.25,.06,0,1.98,5.71),1],[box(2.2,.8,.06,0,2.2,-5.71),1],[box(2.3,.22,10.6,0,2.9,-.2),2],[box(2.55,.32,11.2,0,.78,0),3],...[-3.6,3.7].flatMap(a=>[-1.12,1.12].map(s=>[cyl(.5,.5,.32,0,0,0,14).rotateZ(1.5708).translate(s,.5,a),4]))]);
  const BUS=[['#f1f1ec','#1d262d','#dcded9','#2f6b4f'],['#f1f1ec','#1d262d','#dcded9','#2f6b4f'],['#2d7f86','#1d262d','#e4e6e2','#1d5c63'],['#e9eaec','#20262b','#d8dadc','#8f979c']],busAt=(g,x,y,z,r,k)=>g.stamp(busS,x,y,z,1,1,r,[...BUS[k%4],'#17181a'].map(C));

  /* everything that stands still. e: later and put from world_scan.js, which build a thing when the rider comes near */
  function things({later,put,height}){const K=R.rocky,Y=(x,z)=>height(x,z);
    for(const h of K.hotels||[]){const o=h.outline,cx=o.reduce((a,p)=>a+p[0],0)/o.length,cz=o.reduce((a,p)=>a+p[1],0)/o.length;later(cx,cz,2600,()=>{const g=new Geo();hotel(g,o,h.y??Y(cx,cz),h.h,h.r,h);put(g.mesh(true),2500)})}
    for(const l of K.lodges||[])later(l[0],l[1],900,()=>{const g=new Geo();lodge(g,l,Y(l[0],l[1]));put(g.mesh(true),850)});
    for(const p of K.piles||[])later(p[0],p[1],900,()=>{setSeed(77);const l=[],[x,z,a,b,ry,n]=p,u=Math.cos(ry),v=Math.sin(ry);for(let i=0;i<n;i++){const r=Math.sqrt(rr(0,1)),t=rr(0,6.28),e=r*Math.cos(t)*a,f=r*Math.sin(t)*b,X=x+e*u-f*v,Z=z+e*v+f*u,s=rr(.7,1.5)*(rr(0,1)<.16?2.4:1);if(land(X,Z).d<7)continue;l.push({x:X,y:Y(X,Z)+s*.12,z:Z,w:s,h:s*rr(.55,.9),r:rr(0,6),tx:rr(-.4,.4),c:C(win()?'#d8dde2':['#a39a8d','#8f877d','#b3a898','#7d776f'][i%4])})}
      put(inst(new T.DodecahedronGeometry(1,0),boulderM,l,new T.Sphere(new T.Vector3(x,Y(x,z),z),Math.max(a,b)+6),true),800)});
    for(const d of K.docks||[])later(d.x,d.z,900,()=>{const g=new Geo(),u=Math.sin(d.a*Math.PI/180),v=Math.cos(d.a*Math.PI/180),wood=C('#9a8a72'),q=(a,b,h)=>[d.x+u*a+v*b,d.y+h,d.z+v*a-u*b],slab=(a0,a1,b0,b1)=>{g.quad(q(a0,b0,.5),q(a1,b0,.5),q(a1,b1,.5),q(a0,b1,.5),wood);for(const[A,B]of[[[a0,b0],[a1,b0]],[[a1,b0],[a1,b1]],[[a1,b1],[a0,b1]],[[a0,b1],[a0,b0]]])g.quad(q(...A,-.4),q(...B,-.4),q(...B,.5),q(...A,.5),wood,.7)};slab(-14,d.len,-1.6,1.6);slab(d.len-3,d.len,-d.w/2,d.w/2);
      if(P===S.summer||P===S.autumn){ /* both lakes are frozen in winter: no canoes */const CO=d.red?['#e8261c','#dc2a1e','#f03226']:CAN,L=CO.length;setSeed(5);let k=0;for(let b=-d.w/2+1;b<d.w/2;b+=1.35)for(const s of[0,1]){const p=q(d.len+(s?3.4:-6.6),b,s?-.05:-.05);if(!s&&Math.abs(b)<2.6)continue;g.stamp(canoeS,...p,1,1,d.a*Math.PI/180+rr(-.06,.06),[C(CO[k++%L]),C('#d8c69a')])}
      for(let i=0;i<(d.out||0);i++){let p=q(d.len+rr(35,260),rr(-150,120),-.05);if(d.by)for(let n=0;n<20;n++){const t=rr(0,6.3),e=d.by[2]*Math.sqrt(rr(0,1));p=[d.by[0]+Math.cos(t)*e,d.y-.05,d.by[1]+Math.sin(t)*e];if(Y(p[0]-6,p[2])<d.y+.1&&Y(p[0]+6,p[2])<d.y+.1&&Y(p[0],p[2]-6)<d.y+.1&&Y(p[0],p[2]+6)<d.y+.1)break}const r=rr(0,6);g.stamp(canoeS,...p,1,1,r,[C(CO[i%L]),C('#d8c69a')]);for(const s of i%4===3?[-1.2]:[-1.2,1.15])folk(g,p[0]+Math.sin(r)*s,p[1]-.62,p[2]+Math.cos(r)*s,r,i*3+(s>0?1:0))}}const m=g.mesh(true);m.userData.boats=P===S.winter?0:d.out;m.userData.red=!!d.red;put(m,850)});
    for(const[i,f]of(K.folk||[]).entries())later(f[0],f[1],420,()=>{setSeed(i+9);const g=new Geo();for(let k=0;k<f[4];k++){const t=rr(0,1),x=mix(f[0],f[2],t)+rr(-2.2,2.2),z=mix(f[1],f[3],t)+rr(-2.2,2.2);if(land(x,z).d<14||(R.rocky.lakes||[]).some(l=>Math.hypot(x-l[0],z-l[1])<l[2]&&Y(x,z)<l[4]+.25))continue;folk(g,x,Y(x,z)+.02,z,f[5]*Math.PI/180+rr(-1.1,1.1)+(rr(0,1)<.25?3:0),k+i*7)}put(g.mesh(true),380)});
    for(const[i,b]of(K.buses||[]).entries())later(b[0],b[1],700,()=>{const g=new Geo();busAt(g,b[0],Y(b[0],b[1])+.08,b[1],b[2]*Math.PI/180,b[3]??i);put(g.mesh(true),650)});
    for(const l of K.cars||[]){const x=l.reduce((a,c)=>a+c[0],0)/l.length,z=l.reduce((a,c)=>a+c[1],0)/l.length;later(x,z,620,()=>{const g=new Geo();for(const c of l){const y=Y(c[0],c[1])+.1,a=c[2]*Math.PI/180+(c[3]%2?Math.PI:0),w=CARS[c[3]%CARS.length];if(land(c[0],c[1]).d<18)car(g,c[0],y,c[1],a,w,c[3]%3);else g.stamp(farcar,c[0],y,c[1],1,c[3]%3===2?1.12:1,a,[C(w),C('#20262b')]);if(h2(c[0]|0,c[1]|0)<(l.length>50?.05:.16))for(let j=0;j<1+(c[3]%3);j++){const X=c[0]+Math.sin(a)*(3+j*.5)+Math.cos(a)*(j-.7)*.8,Z=c[1]+Math.cos(a)*(3+j*.5)-Math.sin(a)*(j-.7)*.8;if(land(X,Z).d>6)folk(g,X,Y(X,Z)+.08,Z,rr(0,6),c[3]+j*5)}/* people by their cars */};put(g.mesh(true),560)})}
    if(K.rail)track(later,put);wheels=null}
  const CARS=['#e8eaea','#23272b','#7d8489','#aeb4b7','#7c1f24','#27466e','#e8eaea','#3d5a4a'];
  /* a parked car seen from further than 18 m: a body, a glass cabin and its roof. The full one has twenty times as many triangles */
  const farcar=(()=>{const cab=box(1.6,.6,2.6,0,1.18,-.25),p=cab.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)>1.2){p.setX(i,p.getX(i)*.82);p.setZ(i,-.25+(p.getZ(i)+.25)*.66)}return shape([[box(1.8,.62,4.5,0,.6,0),0],[cab,1],[box(1.32,.05,1.72,0,1.5,-.25),0]])})();
  const boulderM=new T.MeshPhongMaterial({flatShading:true,shininess:0,specular:0});

  /* ---- the railway beside the river, and a long freight train on it now and then ---- */
  let line0=null,wheels=null,train=null,wait=40;
  function track(later,put){const l=line0=R.rocky.rail;for(let a=0;a+1<l.length;a+=20){const m=l[Math.min(l.length-1,a+10)];later(m[0],m[2],1100,()=>{const g=new Geo(),st=C(win()?'#d9dde1':'#8b857d'),rail=C('#a59a90');for(let i=a;i<Math.min(l.length-1,a+20);i++){const p=l[i],q=l[i+1],L=Math.hypot(q[0]-p[0],q[2]-p[2])||1,n=[-(q[2]-p[2])/L,(q[0]-p[0])/L],E=(v,o,y)=>[v[0]+n[0]*o,v[1]+y,v[2]+n[1]*o];g.quad(E(p,-1.7,0),E(p,1.7,0),E(q,1.7,0),E(q,-1.7,0),st);for(const s of[-1,1]){g.quad(E(p,1.7*s,0),E(p,4*s,-1.6),E(q,4*s,-1.6),E(q,1.7*s,0),st,.85);g.quad(E(p,.7*s,.16),E(p,.8*s,.16),E(q,.8*s,.16),E(q,.7*s,.16),rail)}}put(g.mesh(false),900)})}}
  const locoS=shape([[box(2.9,.7,20,0,1.25,0),2],[box(2.2,2.5,15,0,2.75,-2),0],[box(3,2.9,2.6,0,3,6.6),0],[box(2.9,1.4,1.6,0,2.2,8.7),0],[box(3.04,.7,1.5,0,3.7,6.8),1],[box(2.4,.7,.1,0,3.75,7.93),1],[box(2.6,1,18,0,.6,0),2]]),
    carS={box:shape([[box(2.7,2.7,16,0,2.55,0),0],[box(2.2,.8,15,0,.75,0),1]]),hop:shape([[box(2.9,2.5,15,0,2.75,0),0],[box(2.4,.35,14,0,4.1,0),0],[box(1.6,1,11,0,1,0),1]]),tank:shape([[new T.CylinderGeometry(1.4,1.4,15,12).rotateX(1.5708).translate(0,2.4,0),0],[box(2.2,.5,16,0,.85,0),1]])};
  function railAt(s){let i=clamp(Math.floor(s/RSTEP),0,line0.length-2),t=clamp(s/RSTEP-i,0,1),a=line0[i],b=line0[i+1];return[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t),Math.atan2(b[0]-a[0],b[2]-a[2]),Math.atan2(b[1]-a[1],RSTEP)]}
  const RSTEP=25;
  function start(s,dir){const g=new T.Group(),l=[],inst1=(sh,cols,n)=>{const e=new Geo();e.stamp(sh,0,0,0,1,1,0,cols.map(C));const m=e.mesh(true),o=new T.InstancedMesh(m.geometry,m.material,n);o.frustumCulled=false;o.castShadow=true;g.add(o);return o};const kinds=[[inst1(locoS,['#8f1f19','#1a1f23','#23272a'],2),0],[inst1(carS.hop,['#8d8f8c','#2b2d2f'],24),0],[inst1(carS.box,['#7a3b2c','#2b2d2f'],20),0],[inst1(carS.tank,['#2a2c2f','#1d1f21'],12),0]];
    let at=0;const add=(k,len)=>{l.push([kinds[k][0],kinds[k][1]++,at+len/2]);at+=len+1};add(0,20);add(0,20);for(let i=0;i<56;i++){const k=i<20?1:i<32?3:2;if(kinds[k][1]<kinds[k][0].count)add(k,k===2?16:15.5)}scene.add(g);train={g,l,s,dir,v:15,len:at};move(0)}
  const M4=new T.Matrix4(),q4=new T.Quaternion(),e4=new T.Euler(0,0,0,'YXZ'),p4=new T.Vector3(),o4=new T.Vector3(1,1,1);
  function move(dt){const t=train;t.s+=t.v*t.dir*dt;for(const[o,i,b]of t.l){const p=railAt(t.s-b*t.dir);e4.set(-p[4]*t.dir,p[3]+(t.dir>0?0:Math.PI),0);M4.compose(p4.set(p[0],p[1]+.16,p[2]),q4.setFromEuler(e4),o4);o.setMatrixAt(i,M4);o.instanceMatrix.needsUpdate=true}}
  function clear(){if(train){scene.remove(train.g);train.g.traverse(o=>{if(o.isInstancedMesh){o.geometry.dispose();o.dispose()}});train=null}wait=40}
  /* where on the railway the rider is nearest to */
  let nearS=0,nearD=1e9,look=0;
  function nearest(){const x=samp(R.x,st.d),z=samp(R.z,st.d);nearD=1e9;line0.forEach((p,i)=>{const d=Math.hypot(p[0]-x,p[2]-z);if(d<nearD){nearD=d;nearS=i*RSTEP}})}
  function step(dt){if(on()){cyclists(dt);ravens(dt)}else if(bikes.length||birds){dropBikes();if(birds){for(const b of birds.l)scene.remove(b.g);birds=null}}
    if(!on()||!line0){if(train)clear();line0=on()?line0:null;return}if(!dt)return;
    if((look-=dt)<0){look=2;nearest()}
    if(!train){if(st.v>1&&nearD<420&&(wait-=dt)<0){const dir=rr(0,1)<.5?1:-1;const s=nearS-dir*rr(700,900),L=(line0.length-1)*RSTEP;if(s>1000&&s<L-1000)start(s,dir);else wait=20}return}
    move(Math.min(dt,.1));const gone=(train.s-train.len*train.dir-nearS)*train.dir;if(gone>1500||nearD>2500||train.s<30||train.s>(line0.length-1)*RSTEP-30){clear();wait=rr(420,900)}}

  /* how far the train is from the rider, all of its length counted */
  function heard(){const t=train;if(!t)return null;const a=Math.min(t.s,t.s-t.len*t.dir),b=Math.max(t.s,t.s-t.len*t.dir);return{a:t,d:Math.hypot(nearD,Math.max(0,a-nearS,nearS-b)),v:t.v}}
  /* ---- traffic: which vehicles may drive where the rider is ---- */
  const zone=d=>{for(const[a,b,k]of R.rocky.closed||[])if(d>=a&&d<=b)return k;return''};
  /* the stretch of course around d without a turning place in it: nothing may drive through one */
  function run(d){let a=0,b=R.len;for(const f of R.turns||[]){const m=(f[0]+f[1])/2;if(m<=d)a=Math.max(a,f[1]);else b=Math.min(b,f[0])}return[a,b]}
  const boats=()=>{let n=0;scene.traverse(o=>{if(o.userData.red)n+=o.userData.boats});return n};
  /* the road between the village and the lake, where most of the cars are */
  const town=d=>d>29700&&d<37285||d>61637&&d<64900;
  const near=(d,r)=>(R.turns||[]).some(f=>Math.abs((f[0]+f[1])/2-d)<r);
  /* which vehicle comes next. Only buses, and the park's own trucks, on the road that is closed to cars */
  function pick(d,q){if(zone(d)==='bus')return q<.9?'shuttle':'park';const cold=P===S.winter;return q<.5?'car':q<.58?(cold?'car':'canoe'):q<.7?(cold?'car':'rv'):q<.78?(cold?'car':'caravan'):q<.86?(cold?'park':'moto'):q<.9?'park':q<.95?'box':'shuttle'}

  /* ---- other cyclists: now and then one or two, mostly the other way, and none in winter ---- */
  let bikes=[],next=25,was=null;const KIT=['coral','forest','sky','sunny','stripe','olive','grey','violet','ruby'];
  function dropBikes(){for(const b of bikes)scene.remove(b.g);bikes=[]}
  function cyclists(dt){const d=st.real??st.d;if(win()||was!==null&&Math.abs(d-was)>120)dropBikes();was=d;if(win()||!dt)return;const[A,E]=run(d);
    if((next-=dt)<0&&!bikes.length&&st.v>1){next=rr(50,130);const dir=rr(0,1)<.68?-1:1,n=rr(0,1)<.35?2:1,v=dir<0?rr(7,11):clamp(st.v*.72,2.5,8),from=d+(dir<0?420:260);
      if(from>A+20&&from<E-20)for(let i=0;i<n;i++){const g=new T.Group(),m=RIDER.lite(KIT[rr(0,KIT.length)|0]);g.add(m);scene.add(g);bikes.push({g,m,dir,v,d:from-dir*i*4.5,o:Math.min(FARM.ride()+1.05,3.25)-i*.25,cr:rr(0,6),i})}}
    for(const b of bikes){const up=slope(clamp(b.d,1,R.len-1))*b.dir,v=clamp(b.v*(1-up*6),2.6,14);b.s=(b.s??v)+(v-(b.s??v))*Math.min(1,dt*.4);b.d+=b.dir*b.s*dt;if(up>-.03)b.cr+=dt*(5+b.s*.35);b.m.turn(b.cr);const e=b.d-d;b.gone=e<-90||e>620||b.d<A+8||b.d>E-8;if(b.gone){scene.remove(b.g);continue}
      const p=FARM.pt(b.d,b.o*b.dir);b.g.position.set(p[0],samp(R.y,b.d)+.01,p[1]);b.g.rotation.set(-Math.atan(slope(b.d))*b.dir,FARM.head(b.d)+(b.dir>0?0:Math.PI),0,'YXZ');b.g.visible=Math.abs(e)<450}
    bikes=bikes.filter(b=>!b.gone)}

  /* ---- a pair of ravens circling over the valley for a while ---- */
  let birds=null,rest=70;const birdM=new T.MeshLambertMaterial({color:0x15161a,side:T.DoubleSide});
  const wing=s=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,.16,s*.36,0,.2,0,0,-.14, s*.36,0,.2,s*.34,0,-.12,0,0,-.14, s*.36,0,.2,s*.66,0,.02,s*.34,0,-.12],3));g.computeVertexNormals();return g};
  function ravens(dt){if(birds&&(birds.t-=dt)<0||birds&&Math.hypot(birds.x-samp(R.x,st.d),birds.z-samp(R.z,st.d))>420){for(const b of birds.l){scene.remove(b.g);b.g.traverse(o=>o.geometry&&o.geometry.dispose())}birds=null;rest=rr(90,260)}
    if(!birds){if(!dt||(rest-=dt)>0||st.v<1)return;const d=Math.min(R.len-5,st.d+150),i=clamp(d,5,R.len-5),h=FARM.head(i),s=rr(0,1)<.5?-1:1;birds={t:rr(45,80),x:samp(R.x,i)+Math.cos(h)*22*s,z:samp(R.z,i)-Math.sin(h)*22*s,y:samp(R.y,i)+rr(17,26),l:[0,1].map(k=>{const g=new T.Group(),W=[-1,1].map(e=>{const m=new T.Mesh(wing(e),birdM);g.add(m);return m}),b=new T.Mesh(new T.ConeGeometry(.09,.85,6).rotateX(1.5708),birdM);g.add(b);g.scale.setScalar(1.15);scene.add(g);return{g,W,a:k*2.4,r:rr(16,26),k}})}}
    for(const b of birds.l){b.a+=dt*8/b.r;const f=Math.sin(birds.t*.8+b.k*2)>.45,w=f?Math.sin(birds.t*13+b.k)*.55:.13;b.g.position.set(birds.x+Math.cos(b.a)*b.r,birds.y+b.k*3+Math.sin(b.a*.7)*2,birds.z+Math.sin(b.a)*b.r);b.g.rotation.set(0,-b.a,-.3,'YXZ');b.W[0].rotation.z=-w;b.W[1].rotation.z=w}}

  return{on,above,near,boats,canoe:canoeS,pick,bikes:()=>bikes,soon:()=>{next=0;rest=0},GRASS,paint,lake,things,step,clear,zone,run,town,busAt,start:(dir=1)=>{clear();nearest();start(nearS-dir*200,dir)},train:()=>train,ravens:()=>birds,heard};
})();
