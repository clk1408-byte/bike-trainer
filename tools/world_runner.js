/* ---------- A runner seen up close: you on a treadmill, and Christian the challenger (the crowd's runners stay the light ones of world_weekend.js).
   One smooth body over a skeleton, so knees, elbows and hips bend like a person's, and it is still a single drawing. Walking and running are two
   sets of joint angles through one stride; the pace picks between them and sets the steps a minute. Drawn here from scratch ---------- */
const RUNNER=(()=>{
  const TAU=6.28318,D=Math.PI/180,HIP=.95;
  /* bones: 0 hips, 1 chest, 2 head, then right and left: upper arm 3 4, forearm 5 6, thigh 7 8, shin 9 10, foot 11 12. [parent, where it turns] */
  const BONES=[[-1,0,HIP,0],[0,0,1.04,0],[1,0,1.5,0]];
  for(const[par,x,y]of[[1,.197,1.425],[3,.222,1.145],[0,.092,.93],[7,.092,.5]])for(const s of[-1,1])BONES.push([par<2?par:par+(s>0?1:0),s*x,y,0]);
  BONES.push([9,-.092,.07,0],[10,.092,.07,0]);
  class Skin{constructor(){this.p=[];this.n=[];this.c=[];this.b=[];this.w=[]}
    add(g,col,bone){const i=g.index?g.toNonIndexed():g,p=i.attributes.position.array,k=C(col);this.p.push(...p);this.n.push(...i.attributes.normal.array);for(let v=0;v<p.length/3;v++){this.c.push(k.r,k.g,k.b);this.b.push(bone,0,0,0);this.w.push(1,0,0,0)}if(i!==g)i.dispose();g.dispose()}
    /* a smooth body part through rings: [x, y, z, half width, half depth, colour, bone, second bone, its share] */
    tube(rings,n=12){const P=[],I=[];for(const[x,y,z,rx,rz]of rings)for(let i=0;i<n;i++){const a=i/n*TAU;P.push(x+Math.sin(a)*rx,y,z+Math.cos(a)*rz)}
      const up=rings[rings.length-1][1]>rings[0][1];for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;if(up)I.push(a,b,c,b,d,c);else I.push(a,c,b,b,c,d)}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();const N=g.attributes.normal.array;
      for(const v of I){const r=rings[v/n|0],k=C(r[5]),m=r[8]||0;this.p.push(P[3*v],P[3*v+1],P[3*v+2]);this.n.push(N[3*v],N[3*v+1],N[3*v+2]);this.c.push(k.r,k.g,k.b);this.b.push(r[6],r[7]||0,0,0);this.w.push(1-m,m,0,0)}g.dispose()}
    ball(p,r,s,col,bone,top){const g=new T.SphereGeometry(r,12,top?7:9,0,TAU,0,top||Math.PI);g.scale(...s);g.translate(...p);this.add(g,col,bone)}
    slab(w,h,d,p,col,bone,rx=0){const g=new T.BoxGeometry(w,h,d);g.rotateX(rx);g.translate(...p);this.add(g,col,bone)}
    rod(a,b,r,col,bone){const d=V(b[0]-a[0],b[1]-a[1],b[2]-a[2]),g=new T.CylinderGeometry(r,r,d.length(),7,1);g.translate(0,d.length()/2,0);g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize())));g.translate(...a);this.add(g,col,bone)}
    mesh(){const g=new T.BufferGeometry();for(const[k,v,s]of[['position',this.p,3],['normal',this.n,3],['color',this.c,3],['skinWeight',this.w,4]])g.setAttribute(k,new T.Float32BufferAttribute(v,s));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.b,4));return g}}
  function body(k){const B=new Skin(),{shirt,shorts,skin,hair,shoe,sock}=k,shin=k.tights?shorts:skin,knee=k.tights?shorts:skin,arm=k.sleeves?shirt:skin;
    /* trunk: seat, waist, ribs, shoulders, neck */
    B.tube([[0,.855,0,.02,.02,shorts,0],[0,.875,-.005,.11,.085,shorts,0],[0,.93,-.012,.152,.112,shorts,0],[0,.99,-.006,.14,.1,shorts,0],[0,1.04,0,.128,.088,shorts,0,1,.5],
      [0,1.04,0,.131,.091,shirt,0,1,.5],[0,1.11,.002,.123,.086,shirt,1],[0,1.22,.008,.142,.1,shirt,1],[0,1.33,.012,.165,.112,shirt,1],[0,1.405,.004,.186,.102,shirt,1],[0,1.455,-.004,.168,.08,shirt,1],[0,1.49,-.006,.09,.062,shirt,1],[0,1.505,-.004,.054,.052,shirt,1]],16);
    B.tube([[0,1.48,-.004,.052,.052,skin,1],[0,1.53,.002,.047,.05,skin,1,2,.5],[0,1.59,.008,.046,.05,skin,2]]);
    /* head and face */
    B.ball([0,1.645,.014],.095,[.9,1.14,1],skin,2);B.ball([0,1.612,.035],.062,[1,.85,1],skin,2);B.ball([0,1.636,.11],.017,[.75,1.25,1],skin,2);
    for(const s of[-1,1]){B.ball([s*.087,1.64,.006],.022,[.45,1.2,.85],skin,2);B.ball([s*.031,1.662,.101],.009,[1.3,.8,.6],'#2a1d16',2)}
    const cap=(y,z,r,s,c,h,tip)=>{const g=new T.SphereGeometry(r,14,7,0,TAU,0,h);g.scale(...s);g.rotateX(tip);g.translate(0,y,z);B.add(g,c,2)};cap(1.655,.006,.102,[.93,1.12,1.04],hair,1.75,-.45);
    if(k.style==='tail'){B.ball([0,1.665,-.105],.036,[1,1,1],hair,2);B.ball([0,1.6,-.128],.036,[.85,2,.8],hair,2)}
    if(k.style==='long'){B.ball([0,1.615,-.06],.07,[1.15,1.15,.65],hair,2);B.ball([0,1.555,-.085],.05,[1.25,1.1,.6],hair,1)}
    if(k.band){const g=new T.TorusGeometry(.093,.011,5,20);g.rotateX(Math.PI/2-.2);g.scale(.95,1,1.06);g.translate(0,1.688,.008);B.add(g,k.band,2)}
    if(k.cap){cap(1.668,.006,.108,[.95,1.08,1.05],k.cap,1.5,-.2);B.slab(.11,.012,.085,[0,1.698,.14],k.cap,2,.08)}
    if(k.glasses){for(const s of[-1,1]){B.slab(.04,.022,.008,[s*.031,1.662,.113],k.glasses,2);B.slab(.006,.006,.105,[s*.083,1.664,.062],'#17181b',2)}B.slab(.024,.005,.006,[0,1.668,.114],'#17181b',2)}
    if(k.beard){B.ball([0,1.578,.07],.04,[1.35,.85,.9],k.beard,2);B.slab(.05,.01,.008,[0,1.608,.097],k.beard,2)}
    if(k.hoop){const g=new T.CylinderGeometry(1,1,.05,16,1,true);g.scale(.17,1,.117);g.translate(0,1.33,.012);B.add(g,k.hoop,1)}
    for(let i=0;i<2;i++){const s=i?1:-1,A=3+i,F=5+i,L=7+i,S=9+i,Q=11+i;
      /* arm: short sleeve, upper arm, elbow, forearm, hand with a thumb */
      B.tube([[s*.13,1.46,-.004,.018,.028,shirt,1],[s*.172,1.447,-.004,.042,.05,shirt,1,A,.5],[s*.198,1.39,0,.046,.048,shirt,A],[s*.21,1.31,0,.042,.043,shirt,A],[s*.211,1.31,0,.039,.04,arm,A],[s*.214,1.25,.002,.04,.043,arm,A],[s*.22,1.175,0,.031,.032,arm,A],[s*.222,1.145,0,.03,.031,arm,A,F,.5],[s*.223,1.105,.002,.034,.034,arm,F],[s*.225,1.02,.002,.026,.026,arm,F],[s*.226,.915,0,.019,.022,skin,F],[s*.226,.885,0,.022,.033,skin,F],[s*.226,.845,.004,.022,.034,skin,F],[s*.226,.81,.006,.012,.018,skin,F]],10);
      B.ball([s*.214,.86,.036],.014,[.9,1.7,1],skin,F);
      /* leg: shorts to above the knee, thigh, knee, calf, ankle, sock */
      B.tube([[s*.082,.99,-.006,.06,.07,shorts,0],[s*.092,.915,-.006,.082,.094,shorts,0,L,.6],[s*.093,.82,-.002,.078,.086,shorts,L],[s*.093,.685,0,.069,.074,shorts,L],[s*.093,.685,0,.062,.067,knee,L],[s*.092,.575,.004,.05,.056,knee,L],[s*.092,.5,.01,.046,.05,knee,L,S,.5],[s*.092,.43,-.002,.045,.049,knee,S],[s*.092,.36,-.014,.052,.06,knee,S],[s*.092,.27,-.006,.039,.043,knee,S],[s*.092,.16,0,.028,.03,knee,S],[s*.092,.125,0,.03,.032,sock,S],[s*.092,.06,0,.034,.038,sock,S,Q,.5],[s*.092,.035,0,.026,.028,sock,Q]],12);
      /* shoe: heel, laces, toe, and a sole under it */
      B.ball([s*.092,.05,-.01],.049,[.9,.9,1.15],shoe,Q);B.ball([s*.092,.04,.062],.049,[.94,.74,1.75],shoe,Q);B.ball([s*.092,.018,.032],.049,[.98,.36,2.35],'#8d9296',Q)}
    if(k.gear)k.gear(B,cap);return B}
  /* ---- one stride: ten moments from the right foot landing, in degrees. Thigh forward, knee bent, toes up ---- */
  const RUN={hip:[32,25,10,-8,-14,-4,20,43,50,42],knee:[22,42,38,24,34,72,105,98,62,28],foot:[6,18,20,0,-24,-14,0,6,6,4]},
    WALK={hip:[28,24,16,6,-6,-12,-2,16,28,31],knee:[4,17,14,8,8,18,40,62,50,12],foot:[2,-6,4,8,10,6,-16,-4,0,2]};
  /* each set of moments as a few smooth waves, so no joint ever changes its pace with a jolt */
  const waves=l=>[0,1,2,3,4].map(k=>{let c=0,s=0;l.forEach((v,i)=>{c+=v*Math.cos(TAU*k*i/10);s+=v*Math.sin(TAU*k*i/10)});const f=(k?2:1)/10*[1,1,1,.85,.5][k];return[c*f,s*f]});
  for(const set of[RUN,WALK])for(const n in set)set[n]=waves(set[n]);
  const curve=(w,p)=>{let v=0;for(let k=0;k<5;k++){const a=TAU*k*p;v+=w[k][0]*Math.cos(a)+w[k][1]*Math.sin(a)}return v};
  const sm=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
  /* who you can be (Settings, "Runner"): the same people as on the bikes (world_places.js), dressed to run: the same skin, hair, beard, build and colours,
     a headband or a cap where they wear a helmet, and their glasses */
  const CAPS={grey:1,forest:1,ember:1,sunny:1};
  function look(key){const k=RIDER.KITS[key]&&key!=='ghost'?RIDER.KITS[key]:RIDER.KITS.navy;
    return{shirt:k.jersey,shorts:k.shorts||'#17181b',skin:k.skin,hair:k.hair,beard:k.beard,shoe:k.shoe||'#f3f2ec',sock:k.sock||'#d9dcdc',hoop:k.hoop,style:k.pony?'tail':k.long?'long':'',
      [CAPS[key]?'cap':'band']:k.helmet,glasses:k.lens,wide:k.w||1,tall:k.w<.92?.97:k.w>1.1?1.02:1}}
  /* the defaults are the colours you have had; Christian brings his own */
  function make(kit={}){const k={shirt:'#b8242c',shorts:'#20242a',skin:'#d9a47e',hair:'#2a1d16',shoe:'#f3f2ec',sock:'#d9dcdc',...kit};
    const mat=new T.MeshLambertMaterial({vertexColors:true,skinning:true,side:T.DoubleSide}),m=new T.SkinnedMesh(body(k).mesh(),mat),bones=BONES.map(()=>new T.Bone());
    BONES.forEach(([par,x,y,z],i)=>{const b=bones[i],q=par<0?[0,0,0,0]:BONES[par];b.position.set(x-q[1],y-q[2],z-q[3]);if(par>=0)bones[par].add(b)});
    m.add(bones[0]);m.updateMatrixWorld(true);m.bind(new T.Skeleton(bones));m.castShadow=true;m.frustumCulled=false;const g=new T.Group();g.add(m);m.scale.set(k.wide||1,k.tall||1,k.wide||1);m.updateMatrixWorld(true);
    const[hips,chest,head,aR,aL,fR,fL,tR,tL,sR,sL,qR,qL]=bones,limbs=[[tR,sR,qR,aR,fR,0,-1],[tL,sL,qL,aL,fL,.5,1]];let ph=.08,gait=null,move=0;
    function run(dt,v){const going=v>.3?1:0,want=sm(1.8,2.4,v);if(gait===null||!dt){gait=want;move=going}else{gait+=(want-gait)*Math.min(1,dt*3);move+=(going-move)*Math.min(1,dt*4)}
      /* steps a minute: about 115 strolling, 172 to 175 running 11 to 13 km/h */
      ph=(ph+(going?dt*mix(clamp(72+32*v,80,140),clamp(157+5*v,158,190),gait)/120:0))%1;
      const fast=clamp((v-2.4)/2.2,-.25,1),at=(n,p)=>mix(curve(WALK[n],p),curve(RUN[n],p),gait)*move;
      const leg=p=>{const h=-at('hip',p)*D*(1+.18*fast*gait),n=at('knee',p)*D*(1+.1*fast*gait),f=-at('foot',p)*D;return[h,n,f]};
      for(const[th,sh,ft,,,off]of limbs){const[h,n,f]=leg(ph+off);th.rotation.set(h,0,0);sh.rotation.set(n,0,0);ft.rotation.set(f,0,0)}
      /* how high the hips ride: what stands the lower shoe on the road through a whole stride, and the moments in the air, taken as one even bounce
         (the parts of it that come once and twice a step), so the body never jolts when one foot takes over from the other */
      let y0=0,c2=0,s2=0,c4=0,s4=0;
      for(let i=0;i<24;i++){const q=i/24;let low=9;for(const off of[0,.5]){const[h,n,f]=leg(q+off),a=h+n+f,sole=z=>-.07*Math.cos(a)-z*Math.sin(a);low=Math.min(low,-.02-.43*Math.cos(h)-.43*Math.cos(h+n)+Math.min(sole(-.08),sole(.15)))}
        const u=.055*gait*move*Math.max(0,Math.sin(2*TAU*(q-.3)))-low;y0+=u/24;c2+=u*Math.cos(2*TAU*q)/12;s2+=u*Math.sin(2*TAU*q)/12;c4+=u*Math.cos(4*TAU*q)/12;s4+=u*Math.sin(4*TAU*q)/12}
      const rise=y0+c2*Math.cos(2*TAU*ph)+s2*Math.sin(2*TAU*ph)+.2*(c4*Math.cos(4*TAU*ph)+s4*Math.sin(4*TAU*ph));
      /* each arm swings against its own leg; elbows held bent when running */
      for(const[,,,ar,fa,off,s]of limbs){const w=Math.cos(TAU*(ph+off-.8));ar.rotation.set((mix(0,8,gait)+w*mix(20,34+8*fast,gait))*D*move,0,s*mix(.06,.11,gait));
        fa.rotation.set(-(mix(16,88,gait)-w*mix(12,16,gait))*D*Math.max(move,.15),0,-s*.12*gait*move)}
      hips.position.set(-.014*Math.sin(TAU*(ph+.05))*(1-.5*gait)*move,rise,0);
      const twist=Math.cos(TAU*(ph-.8))*move,lean=mix(3,8+3*fast,gait)*D*move;
      hips.rotation.set(0,.1*twist,.045*Math.sin(TAU*ph)*move);chest.rotation.set(lean,-mix(.17,.25,gait)*twist,-.035*Math.sin(TAU*ph)*move);head.rotation.set(-lean*.75,mix(.07,.13,gait)*twist,0)}
    run(0,0);return{g,run,drop:()=>{m.geometry.dispose();mat.dispose();m.skeleton.dispose()}}}
  return{make,look}})();
