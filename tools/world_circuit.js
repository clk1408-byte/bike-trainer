/* ---------- Circuit Gilles Villeneuve, Montreal: an ordinary summer day on the race circuit, and a race finish on the last lap.
   On the earlier laps: kerbs, walls, the pit building, empty stands, the city across the river, groundhogs and geese. Once a ride a racing car comes by.
   On the last lap, out of sight of the line, the stands fill up, flags come out and somebody waits with the chequered flag.
   Everything is drawn here; the car and its colours are our own, and no team, series or sponsor is shown. Only for the eyes and ears: nothing slows the ride.
   The ride starts and finishes on the start line (R.circuit = {lap: metres, laps}); only the first lap is built, the others lie on it.
   SPOILER inside, near "last surprise": don't read on if you ride with this app and want to be caught out. ---------- */
const CIRCUIT=(()=>{
  const TAU=6.28318,rr=(a,b)=>a+Math.random()*(b-a),any=l=>l[Math.random()*l.length|0],W=WEEKEND.kit;
  const WALL=8.4,KEEP=520; // metres from the middle of the road to the walls; how far round the camera a piece is shown
  const on=()=>!!(R&&R.circuit&&R.scan);
  /* where the far things stand, and the sounds that come from them */
  const SHIP=[-830,170],CHURCH=[-2109,82],COASTER=[-320,-2180],WATER=8.5,BASIN=[[228,-1231],[331,-731],[438,-231],[544,269],[650,769]];
  /* [track seen from above (open map), height along it (0 to 1), rail colour, post colour, wooden] */
  const RONDE=[
    [[[-394,-2813],[-433,-2749],[-467,-2685],[-527,-2573],[-564,-2519],[-565,-2484],[-531,-2409],[-504,-2351],[-538,-2407],[-560,-2492],[-556,-2528],[-505,-2623],[-463,-2699],[-427,-2769],[-394,-2813]],(s,w)=>8+45*w(s,5)**2*(1-.45*s),'#e2762b','#d9dde0'], // Goliath
    [[[-346,-2231],[-322,-2199],[-297,-2160],[-296,-2115],[-280,-2101],[-255,-2103],[-237,-2137],[-263,-2163],[-289,-2168],[-350,-2240],[-370,-2267],[-393,-2269],[-402,-2251],[-393,-2234],[-372,-2234]],(s,w)=>7+32*w(s,4)*(1-.3*s),'#e9e2d2','#cdbfa4',1], // Le Monstre, both tracks
    [[[-347,-2231],[-299,-2158],[-298,-2113],[-276,-2098],[-258,-2099],[-234,-2140],[-267,-2167],[-288,-2171],[-376,-2273],[-397,-2269],[-405,-2252],[-397,-2233],[-369,-2233]],(s,w)=>6+30*w(s,4.5)*(1-.3*s),'#e9e2d2','#cdbfa4',1],
    [[[-699,-1877],[-713,-1901],[-731,-1957],[-748,-2019],[-739,-2031],[-731,-1992],[-722,-1963],[-693,-1905],[-692,-1887],[-706,-1888]],(s,w)=>8+24*w(s,3),'#6b2f74','#44484f'], // Vampire
    [[[-220,-1956],[-295,-1987],[-288,-1964],[-302,-1964],[-269,-1958],[-220,-1953]],s=>6+30*(2*s-1)**2,'#d5452f','#e7b93c'], // Boomerang
    [[[-606,-2279],[-598,-2327],[-570,-2325],[-573,-2259],[-578,-2235],[-599,-2226],[-612,-2236],[-604,-2260],[-592,-2273]],(s,w)=>6+17*w(s,3),'#2c8f9b','#e6e8ea']]; // Ednör
  let group=null,made=null,pieces=[],far=null,fans=null,life=[],flag=null,car=null,plan=null,clock=0,last=null,crowdOn=false,rung=false,done=false;
  /* ---- places along the road: d metres along, o metres to the right of its middle ---- */
  const LAP=()=>R.circuit.lap,wrap=d=>((d%LAP())+LAP())%LAP();
  const at=(d,o,y=0)=>{const a=clamp(d-3,0,R.len),b=clamp(d+3,0,R.len),x=samp(R.x,b)-samp(R.x,a),z=samp(R.z,b)-samp(R.z,a),l=Math.hypot(x,z)||1,q=clamp(d,0,R.len);return[samp(R.x,q)-z/l*o,samp(R.y,q)+SCAN.tilt(q,clamp(o,-6.4,6.4))+y,samp(R.z,q)+x/l*o]};
  const head=d=>hdg(wrap(d)),turnAt=d=>{let q=hdg(wrap(d)+12)-hdg(wrap(d)-12);q-=Math.round(q/TAU)*TAU;return q}; // above zero: to the left
  /* another part of the circuit, or a road of the same ride, too close to stand something there */
  const crowded=(p,d,gap)=>{for(let q=0;q<LAP();q+=10){let e=Math.abs(q-wrap(d));e=Math.min(e,LAP()-e);if(e>60&&Math.hypot(samp(R.x,q)-p[0],samp(R.z,q)-p[2])<gap)return true}return false};
  const PITS=[-150,110],STAND=[-95,60]; // metres from the start line: the pit building on the right, the grandstand on the left
  const inSpan=(d,[a,b])=>{const u=wrap(d-a);return u<=b-a};

  /* ---- shapes ---- */
  const quad=(g,a,b,c,d,col,k)=>g.quad(a,b,c,d,C(col),k);
  /* a box: middle of its foot, width across, height, depth, turned by yaw */
  function box(g,x,y,z,w,h,d,yaw,col){const c=Math.cos(yaw),s=Math.sin(yaw),p=(u,v,e)=>[x+u*w/2*c+e*d/2*s,y+v*h,z-u*w/2*s+e*d/2*c];
    quad(g,p(-1,0,1),p(1,0,1),p(1,1,1),p(-1,1,1),col,1);quad(g,p(1,0,-1),p(-1,0,-1),p(-1,1,-1),p(1,1,-1),col,.82);quad(g,p(1,0,1),p(1,0,-1),p(1,1,-1),p(1,1,1),col,.9);quad(g,p(-1,0,-1),p(-1,0,1),p(-1,1,1),p(-1,1,-1),col,.9);quad(g,p(-1,1,1),p(1,1,1),p(1,1,-1),p(-1,1,-1),col,1.08)}
  /* a stick from a to b */
  function rod(g,a,b,r,col,n=5){const u=V(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l=u.length();if(l<.01)return;u.normalize();const s=V(0,1,0).cross(u);if(s.lengthSq()<1e-4)s.set(1,0,0);s.normalize();const t=u.clone().cross(s);
    for(let i=0;i<n;i++){const p=i/n*TAU,q=(i+1)/n*TAU,e=(o,an)=>[o[0]+(s.x*Math.cos(an)+t.x*Math.sin(an))*r,o[1]+(s.y*Math.cos(an)+t.y*Math.sin(an))*r,o[2]+(s.z*Math.cos(an)+t.z*Math.sin(an))*r];quad(g,e(a,p),e(a,q),e(b,q),e(b,p),col,.85+.2*Math.sin(p))}}
  function ball(g,o,r,col,n=8,m=5){const p=(i,j)=>{const a=i/n*TAU,b=j/m*Math.PI;return[o[0]+Math.sin(b)*Math.cos(a)*r[0],o[1]-Math.cos(b)*r[1],o[2]+Math.sin(b)*Math.sin(a)*r[2]]};for(let i=0;i<n;i++)for(let j=0;j<m;j++)quad(g,p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),col,.8+.3*j/m)}
  const solid=(g,cast)=>{const m=g.mesh(cast);m.receiveShadow=false;return m};
  /* a picture drawn once, on a flat rectangle given by its four corners, from the bottom left going round */
  function sign(w,h,draw,c){const map=LOOK.kit.paint(w,h,draw),g=new T.BufferGeometry();map.anisotropy=4;const[a,b,d,e]=c;g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...d,...a,...d,...e],3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,1,0,1],2));g.computeVertexNormals();
    return new T.Mesh(g,new T.MeshLambertMaterial({map,transparent:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2}))}
  const words=(text,col,back,max=.94)=>(x,w,h)=>{if(back){x.fillStyle=back;x.fillRect(0,0,w,h)}x.fillStyle=col;x.textAlign='center';x.textBaseline='middle';x.font='800 '+h*.66+'px Arial,sans-serif';x.fillText(text,w/2,h*.54,w*max)};
  const chequer=(x,w,h,n=8,m=3)=>{for(let i=0;i<n;i++)for(let j=0;j<m;j++){x.fillStyle=(i+j)%2?'#141414':'#f4f4f2';x.fillRect(i*w/n,j*h/m,w/n+1,h/m+1)}};

  /* ---- the road's own furniture, in pieces of 200 m ---- */
  function piece(a){const g=new Geo(),b=Math.min(LAP(),a+200),shown=[];
    for(let d=a;d<b;d+=2.5){const e=d+2.5,t=turnAt(d+1.25),k=(d/2.5|0)%2;
      // white lines along both edges
      for(const s of[-1,1])quad(g,at(d,s*5.55,.025),at(e,s*5.55,.025),at(e,s*5.75,.025),at(d,s*5.75,.025),'#eeede8',1);
      // kerbs, red and white: inside every corner, and outside where it is tight
      if(Math.abs(t)>.14)for(const s of[-1,1]){const inside=(t>0?-1:1)===s;if(!inside&&Math.abs(t)<.3)continue;quad(g,at(d,s*5.8,.03),at(e,s*5.8,.03),at(e,s*6.7,.08),at(d,s*6.7,.08),k?'#c8262c':'#f1efe9',1)}
      // concrete walls, and a fence on posts above them
      for(const s of[-1,1]){const p=at(d,s*WALL),q=at(e,s*WALL);if(crowded(p,d,WALL-.5)||s>0&&inSpan(d,PITS)&&!inSpan(d,[PITS[0],PITS[0]+24]))continue;
        const P=(o,dd,y)=>at(dd,s*o,y),gy=Math.min(p[1],SCAN.height(p[0],p[2]))-p[1]-.1;
        quad(g,P(WALL,d,gy),P(WALL,e,gy),P(WALL,e,1),P(WALL,d,1),'#b9b8b2',1);quad(g,P(WALL,d,1),P(WALL,e,1),P(WALL+.45,e,1),P(WALL+.45,d,1),'#d3d1ca',1);quad(g,P(WALL+.45,e,gy),P(WALL+.45,d,gy),P(WALL+.45,d,1),P(WALL+.45,e,1),'#a3a29d',1);
        if(k===0){rod(g,P(WALL+.25,d,1),P(WALL+.25,d,3.1),.05,'#6d7378',4)}
        for(const y of[1.6,2.3,3])quad(g,P(WALL+.25,d,y),P(WALL+.25,e,y),P(WALL+.25,e,y+.035),P(WALL+.25,d,y+.035),'#8a9096',1)}}
    // a marshals' post now and then, behind the wall
    for(let d=a+90;d<b;d+=400){const s=turnAt(d)>0?1:-1,p=at(d,s*(WALL+2.2));if(crowded(p,d,12)||inSpan(d,PITS))continue;box(g,p[0],p[1]-.1,p[2],2.2,1.1,2.2,head(d),'#8b8f93');for(const u of[-1,1])for(const v of[-1,1]){const c=at(d+u*.95,s*(WALL+2.2)+v*.95);rod(g,[c[0],c[1]+1,c[2]],[c[0],c[1]+2.6,c[2]],.05,'#e2e0da',4)}box(g,p[0],p[1]+2.6,p[2],2.5,.18,2.5,head(d),'#e8641e')}
    const m=solid(g,false);group.add(m);shown.push(m); /* no shadows: too many triangles at the finish with a group */const c=at((a+b)/2,0);pieces.push({x:c[0],z:c[2],o:shown})}

  /* ---- the start line, the gantry, the words on the road, the pits and the stands ---- */
  function line(){const g=new Geo(),y=.03;
    // chequered strip across the road, and the grid places behind it
    for(let i=0;i<16;i++)for(let j=0;j<2;j++){const o=-6+i*.75,d=j*.75-.75;quad(g,at(wrap(d),o,y),at(wrap(d+.75),o,y),at(wrap(d+.75),o+.75,y),at(wrap(d),o+.75,y),(i+j)%2?'#17181a':'#f4f3ef',1)}
    for(let k=0;k<10;k++){const d=LAP()-8-k*8,o=k%2?1.2:-4.2;for(const[d0,d1,o0,o1]of[[d,d+.2,o,o+3],[d-1.6,d,o,o+.18],[d-1.6,d,o+2.82,o+3]])quad(g,at(d0,o0,y),at(d1,o0,y),at(d1,o1,y),at(d0,o1,y),'#eeede8',1)}
    // the gantry: two towers and a truss with five lamps, all dark on an ordinary day
    const yaw=head(0);for(const s of[-1,1]){const p=at(4,s*(WALL+.9));rod(g,[p[0],p[1],p[2]],[p[0],p[1]+7.4,p[2]],.22,'#585e66',6)}
    for(const h of[6.4,7.4])rod(g,at(4,-WALL-.9,h),at(4,WALL+.9,h),.12,'#585e66');for(let o=-9;o<9;o+=1.5)rod(g,at(4,o,6.4),at(4,o+1.5,7.4),.06,'#585e66',4);
    for(let i=-2;i<=2;i++){const p=at(3.7,i*1.3,5.5);box(g,p[0],p[1],p[2],.6,.9,.35,yaw,'#17181a');for(const h of[.62,.26]){const q=at(3.48,i*1.3,5.5+h);ball(g,q,[.17,.17,.09],'#3a1214',8,4)}}
    group.add(solid(g,true));
    // "Salut Gilles", painted across the road just past the line
    group.add(sign(1024,200,words('SALUT GILLES','#f4f3ef'),[at(10,-5.2,.035),at(10,5.2,.035),at(14.2,5.2,.035),at(14.2,-5.2,.035)]))}

  function pits(){const g=new Geo(),[a,b]=PITS,floor=at(0,0)[1];
    for(let d=a+24;d<b;d+=8){const e=d+8,P=(dd,o,y)=>{const p=at(wrap(dd),o);return[p[0],floor+y,p[2]]},k=((d-a)/8|0)%2;
      // pit wall, pit lane
      quad(g,P(d,8.4,0),P(e,8.4,0),P(e,8.4,1.1),P(d,8.4,1.1),'#d6d4ce',1);quad(g,P(d,8.4,1.1),P(e,8.4,1.1),P(e,8.9,1.1),P(d,8.9,1.1),'#2c5ea8',1);quad(g,P(d,8.9,-.02),P(e,8.9,-.02),P(e,17.5,-.02),P(d,17.5,-.02),'#66676a',1);quad(g,P(d,13,0),P(e,13,0),P(e,13.2,0),P(d,13.2,0),'#e8c53a',1);
      // the building: garage doors below, glass above, a flat roof that reaches out
      quad(g,P(d,18,-.3),P(e,18,-.3),P(e,18,4),P(d,18,4),'#dddbd4',1);quad(g,P(d+1,17.95,0),P(e-1,17.95,0),P(e-1,17.95,3.1),P(d+1,17.95,3.1),k?'#3d4248':'#474c53',1);
      quad(g,P(d,18,4),P(e,18,4),P(e,18,4.5),P(d,18,4.5),'#b9372f',1);quad(g,P(d,18.3,4.5),P(e,18.3,4.5),P(e,18.3,7.4),P(d,18.3,7.4),'#33536b',1);for(const u of[0,2.66,5.33])rod(g,P(d+u,18.2,4.5),P(d+u,18.2,7.4),.06,'#c9ccce',4);
      quad(g,P(d,15.8,7.4),P(e,15.8,7.4),P(e,29,7.9),P(d,29,7.9),'#eceae4',1);quad(g,P(d,15.8,7.1),P(e,15.8,7.1),P(e,15.8,7.4),P(d,15.8,7.4),'#b3b1ac',1);quad(g,P(d,28,-.3),P(e,28,-.3),P(e,28,7.85),P(d,28,7.85),'#bdbbb5',.9)}
    for(const d of[a+24,b])quad(g,at(wrap(d),18),at(wrap(d),28),at(wrap(d),28,7.6),at(wrap(d),18,7.4),'#cfcdc6',.9);
    group.add(solid(g,true))}

  /* a grandstand: rows of benches on a frame, outside the wall. s: which side; from d to e */
  function stand(g,d0,d1,s,rows,seats){const floor=at(wrap(d0),0)[1];
    for(let d=d0;d<d1;d+=6){const P=(dd,o,y)=>{const p=at(wrap(dd),s*o);return[p[0],floor+y,p[2]]},e=Math.min(d1,d+6);if(crowded(P(d,WALL+4,0),d,13))continue;
      for(let r=0;r<rows;r++){const o=WALL+2+r*.95,y=1.1+r*.55;quad(g,P(d,o,y),P(e,o,y),P(e,o+.95,y),P(d,o+.95,y),(q=>r%2?q:'#aab1b8')(['#2f5f96','#c9ced3','#b5433b'][((d-d0)/18|0)%3]),1);quad(g,P(d,o,y-.55),P(e,o,y-.55),P(e,o,y),P(d,o,y),'#676e76',1);
        for(let q=d+.5;q<e-.2;q+=.85)seats.push({d:q,o:s*(o+.55),y:floor+y-.45})}
      const back=WALL+2+rows*.95,top=1.1+rows*.55;quad(g,P(d,back,top+.5),P(e,back,top+.5),P(e,back,0),P(d,back,0),'#58606a',.85);for(const o of[WALL+2,back])rod(g,P(d,o,-.2),P(d,o,o===back?top+1.2:1.1),.07,'#49505a',4)}}

  /* ---- people who come to watch: instances of the bodies from world_weekend.js, sitting in the stands and standing along the wall ---- */
  const PAL=()=>[any([4,5,6,7,8,9,10,11,12,3,0,14]),any([0,1,15,2,30,31]),any([16,17,18,18,19]),any([20,21,22,23,4,5,9])];
  function people(body,list){const geo=body.geo(),n=list.length,P=new Float32Array(n*4),A=new Float32Array(n*4),m=new T.InstancedMesh(geo,W.mat,n),mx=new T.Matrix4(),q=new T.Quaternion(),up=V(0,1,0),sc=V(1,1,1);
    list.forEach((p,i)=>{const x=at(wrap(p.d),p.o),c=at(wrap(p.d),0),yaw=Math.atan2(c[0]-x[0],c[2]-x[2]);q.setFromAxisAngle(up,yaw+rr(-.25,.25));sc.setScalar(rr(.9,1.05));m.setMatrixAt(i,mx.compose(V(x[0],p.y??x[1],x[2]),q,sc));P.set(PAL(),i*4);A[i*4]=rr(0,TAU)});
    geo.setAttribute('iPal',new T.InstancedBufferAttribute(P,4));const run=new T.InstancedBufferAttribute(A,4);run.setUsage(T.DynamicDrawUsage);geo.setAttribute('iRun',run);m.frustumCulled=false;m.userData.run=run;return m}
  /* ---- the race finish, as big as a modern one: packed stands that jump and wave, pit crews, screens, arches, a podium, fireworks, coloured smoke,
     confetti and five jets. A crowd of thousands is made of very simple people, all drawn at once; a few proper ones wave at the wall ---- */
  const RIM=['#c8262c','#f4f3ef','#1f5fa0','#e7b93c','#4f9a58','#e2683c','#6a4c93','#17a2a8'],time={value:0};
  /* one simple person: body, head and both arms in the air. part: 0 takes the person's own colour, 1 skin, 2 an arm, which waves */
  function figure(){const P=[],N=[],A=[],C0=[];const add=(g,part,col)=>{const q=g.index?g.toNonIndexed():g,p=q.attributes.position.array,m=q.attributes.normal.array,k=C(col);for(let i=0;i<p.length;i+=3){P.push(p[i],p[i+1],p[i+2]);N.push(m[i],m[i+1],m[i+2]);A.push(part);C0.push(k.r,k.g,k.b)}};
    add(new T.CylinderGeometry(.2,.16,.72,4,1,true).rotateY(TAU/8).translate(0,.36,0),0,'#ffffff');add(new T.OctahedronGeometry(.14).translate(0,.9,0),1,'#d3a079');
    for(const s of[-1,1])add(new T.PlaneGeometry(.09,.52).translate(0,.26,0).rotateZ(-s*.45).translate(s*.2,.62,0),2,'#e2b18c');
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('part',new T.Float32BufferAttribute(A,1));g.setAttribute('color',new T.Float32BufferAttribute(C0,3));return g}
  function crowd(list){const g=figure(),n=list.length,ph=new Float32Array(n),m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    m.onBeforeCompile=s=>{s.uniforms.uT=time;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float part,phase;uniform float uT;')
      .replace('#include <color_vertex>','vColor.xyz=color;\n#ifdef USE_INSTANCING_COLOR\nif(part<.5)vColor.xyz=instanceColor;\n#endif')
      .replace('#include <begin_vertex>','vec3 transformed=position;if(part>1.5)transformed.x+=sin(uT*9.+phase*3.)*.16*(transformed.y-.6);transformed.y+=max(0.,sin(uT*5.2+phase))*.32;')};
    m.customProgramCacheKey=()=>'racecrowd';
    const I=new T.InstancedMesh(g,m,n),mx=new T.Matrix4(),q=new T.Quaternion(),up=V(0,1,0),sc=V(1,1,1);
    list.forEach((p,i)=>{const x=at(wrap(p.d),p.o),c=at(wrap(p.d),0);q.setFromAxisAngle(up,Math.atan2(c[0]-x[0],c[2]-x[2])+rr(-.3,.3));sc.set(1,1,1).multiplyScalar(rr(1.15,1.38));I.setMatrixAt(i,mx.compose(V(x[0],p.y??x[1],x[2]),q,sc));I.setColorAt(i,C(any(RIM)));ph[i]=p.d*.22+rr(-.5,.5)}); // by the distance: a wave runs round the stands
    g.setAttribute('phase',new T.InstancedBufferAttribute(ph,1));I.frustumCulled=false;return I}
  /* soft round dots that can each have their own place and colour: fireworks, smoke and confetti */
  function dots(n,size,soft,see=1){const p=new Float32Array(n*3).fill(-999),c=new Float32Array(n*3),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3));
    const map=soft===null?null:LOOK.kit.paint(64,64,x=>{const r=x.createRadialGradient(32,32,2,32,32,31);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(soft,'rgba(255,255,255,.85)');r.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=r;x.fillRect(0,0,64,64)});
    const m=new T.Points(g,new T.PointsMaterial({size,vertexColors:true,map,transparent:!!map,opacity:see,depthWrite:!map,fog:false,toneMapped:false}));m.frustumCulled=false;
    const l=Array.from({length:n},()=>({life:0,v:[0,0,0],g:0,drag:0}));let next=0;
    return{m,add(at_,v,col,life,grav=0,drag=0){const i=next;next=(next+1)%n;const q=l[i];q.life=life;q.v=v;q.g=grav;q.drag=drag;p.set(at_,i*3);const k=C(col);c.set([k.r,k.g,k.b],i*3);g.attributes.color.needsUpdate=true},
      step(dt){for(let i=0;i<n;i++){const q=l[i];if(q.life<=0)continue;if((q.life-=dt)<=0){p[i*3+1]=-999;continue}const d=Math.max(0,1-q.drag*dt);q.v[0]*=d;q.v[2]*=d;q.v[1]=q.v[1]*d-q.g*dt;for(let j=0;j<3;j++)p[i*3+j]+=q.v[j]*dt}g.attributes.position.needsUpdate=true}}}
  /* a big screen on two legs, facing back down the road */
  function screen(d,o){const can=document.createElement('canvas');can.width=512;can.height=288;const map=new T.CanvasTexture(can);map.encoding=T.sRGBEncoding;
    const G=new T.Group(),f=new Geo(),p=at(wrap(d),o),yaw=head(d);for(const u of[-1,1])box(f,p[0]+Math.cos(yaw)*u*4.6,p[1]-.3,p[2]-Math.sin(yaw)*u*4.6,.55,4.6,.55,yaw,'#3a3f46');box(f,p[0],p[1]+4.1,p[2],13.8,8,.5,yaw,'#14161a');G.add(solid(f,false));
    const face=new T.Mesh(new T.PlaneGeometry(13.2,7.4),new T.MeshBasicMaterial({map,fog:false,toneMapped:false}));face.position.set(p[0]-Math.sin(yaw)*.3,p[1]+8.1,p[2]-Math.cos(yaw)*.3);face.rotation.y=yaw+Math.PI;G.add(face);
    return{G,x:can.getContext('2d'),map}}
  function paintScreens(togo){const won=done,blink=(clock*3|0)%2,secs=Math.round(st.t||0),time_=(secs>=3600?(secs/3600|0)+':'+String((secs/60|0)%60).padStart(2,'0'):(secs/60|0))+':'+String(secs%60).padStart(2,'0');
    for(const s of screens){const x=s.x,w=512,h=288;x.fillStyle=won?(blink?'#c8102e':'#0b1d5c'):'#0b1020';x.fillRect(0,0,w,h);x.save();chequer(x,w,34,16,2);x.translate(0,h-34);chequer(x,w,34,16,2);x.restore();x.textAlign='center';x.textBaseline='middle';
      const t=(text,y,size,col)=>{x.fillStyle=col;x.font='900 '+size+'px Arial,sans-serif';x.fillText(text,w/2,y,w-30)};
      if(won){t('WINNER!',112,108,blink?'#ffe14a':'#ffffff');t('ALLEZ! '+(time_!=='0:00'?time_:''),215,52,'#ffffff')}else{t('FINAL LAP',92,76,blink?'#ffe14a':'#ffffff');t(Math.max(0,Math.round(togo/5)*5)+' m',196,110,'#ffffff')}s.map.needsUpdate=true}}
  /* five jets of our own shape, in an arrow, with red, white and blue smoke */
  const WING=[[0,0],[-9,-7],[9,-7],[-18,-14],[18,-14]],TRAIL=['#f4f3ef','#1f5fa0','#1f5fa0','#d22630','#d22630'];
  function jets(){const g=new Geo(),a='#d9dde2',k='#1d2f7a';for(const[u,v]of WING){box(g,u,0,v,1,.9,7,0,a);rod(g,[u,.45,v+3.5],[u,.45,v+5.4],.3,k,6);for(const s of[-1,1]){quad(g,[u+s*.5,.4,v+1.5],[u+s*4.2,.4,v-2],[u+s*4.2,.4,v-3],[u+s*.5,.4,v-2.4],a,1);quad(g,[u+s*.4,.5,v-2.4],[u+s*2,.5,v-3.9],[u+s*2,.5,v-4.4],[u+s*.4,.5,v-3.6],k,1)}rod(g,[u,.8,v-3],[u,2.2,v-4],.12,k,4)}const m=solid(g,false);m.frustumCulled=false;m.visible=false;return m}
  let throng=null,screens=[],fire=null,smoke=null,paper=null,squad=null,fly=null,passes=0,since=0,tFire=0,tCheer=0,tScreen=0,lamps=[];
  function raceDay(){const g=new T.Group(),shapes=new Geo(),floor=at(0,0)[1],all=[];
    const take=(l,n)=>{for(let i=l.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[l[i],l[j]]=[l[j],l[i]]}return l.slice(0,n)};
    // every seat taken, and more stands put up for the day before and after the permanent one
    const more=[];stand(shapes,-250,STAND[0]-4,-1,7,more);stand(shapes,STAND[1]+4,150,-1,7,more);stand(shapes,PITS[1]+4,200,1,6,more);
    all.push(...take([...far.seats],1100),...take(more,1000));
    // on the roof of the pit building, along the pit wall and in front of the stands
    const roof=floor;for(let d=PITS[0]+26;d<PITS[1]-2;d+=1.15)for(const o of[18.6,20.6,23])if(Math.random()<.8)all.push({d:d+rr(-.3,.3),o,y:roof+7.4+(o-15.8)*.038});
    for(let d=-140;d<95;d+=.9){if(Math.random()<.7)all.push({d:d+rr(-.3,.3),o:-(WALL+1+rr(0,.6))});if(Math.random()<.55)all.push({d:d+rr(-.3,.3),o:9.7+rr(0,3),y:floor})}
    throng=crowd(take(all,all.length));g.add(throng); // in mixed order, so that drawing fewer thins the crowd evenly
    const rail=[];for(let d=-90;d<40;d+=2.6)for(const s of[-1,1])rail.push({d:d+rr(-.6,.6),o:s*(WALL-.55)});g.add(people(W.stander(0),take(rail,44)));
    // flags on the walls
    for(let d=-200;d<=130;d+=9)for(const s of[-1,1]){const p=at(wrap(d),s*(WALL+.25),3.1),col=any(RIM),q=at(wrap(d+2.2),s*(WALL+.25),3.1);rod(shapes,p,[p[0],p[1]+2.8,p[2]],.05,'#cfd3d6',4);quad(shapes,[p[0],p[1]+1.6,p[2]],[q[0],q[1]+1.8,q[2]],[q[0],q[1]+2.7,q[2]],[p[0],p[1]+2.9,p[2]],col,1)}
    // arches over the road that count the rider in
    for(const[d,text,col]of[[-200,'200 m','#1f5fa0'],[-100,'100 m','#c8262c']]){const n=18,P=(i,r)=>at(wrap(d),-Math.cos(i/n*Math.PI)*r,Math.sin(i/n*Math.PI)*r*.82);for(let i=0;i<n;i++)rod(shapes,P(i,WALL-.3),P(i+1,WALL-.3),.55,i%2?col:'#f4f3ef',7);
      g.add(sign(512,128,words(text,'#ffffff',col),[at(wrap(d-.6),-2.6,5.2),at(wrap(d-.6),2.6,5.2),at(wrap(d-.6),2.6,6.5),at(wrap(d-.6),-2.6,6.5)]))}
    // the podium, across the road past the line, with the winner's step left free and a gold cup on it
    {const yaw=head(24),P=(o,y)=>at(24,o,y);for(const[o,h,col]of[[0,1.1,'#d4a62a'],[2,.75,'#b9bec4'],[-2,.5,'#b0713b']]){const p=P(o,0);box(shapes,p[0],p[1],p[2],1.9,h,1.3,yaw,'#f4f3ef');box(shapes,p[0],p[1]+h,p[2],1.95,.08,1.35,yaw,col)}
      const c=P(0,1.18),gold='#e8b923';box(shapes,c[0],c[1],c[2],.5,.14,.5,yaw,'#5a3b1e');rod(shapes,[c[0],c[1]+.1,c[2]],[c[0],c[1]+.55,c[2]],.07,gold,8);ball(shapes,[c[0],c[1]+.86,c[2]],[.3,.36,.3],gold,12,6);for(const s of[-1,1]){const u=Math.cos(yaw)*s,v=-Math.sin(yaw)*s;rod(shapes,[c[0]+u*.28,c[1]+1.02,c[2]+v*.28],[c[0]+u*.5,c[1]+.85,c[2]+v*.5],.035,gold,5);rod(shapes,[c[0]+u*.5,c[1]+.85,c[2]+v*.5],[c[0]+u*.22,c[1]+.66,c[2]+v*.22],.035,gold,5)}
      g.add(sign(1024,160,words('CHAMPION','#ffe14a','#14161a'),[at(25.4,-3.4,3.3),at(25.4,3.4,3.3),at(25.4,3.4,4.35),at(25.4,-3.4,4.35)]));for(const s of[-1,1])rod(shapes,at(25.45,s*3.5),at(25.45,s*3.5,4.35),.09,'#585e66',6)}
    g.add(solid(shapes,false));
    g.add(sign(1024,190,(x,w,h)=>{chequer(x,w,h,32,6);x.fillStyle='#b3202a';x.fillRect(w*.14,8,w*.72,h-16);words('ARRIVÉE · FINISH','#fff',null,.68)(x,w,h)},[at(3.3,-9.3,7.5),at(3.3,9.3,7.5),at(3.3,9.3,10.9),at(3.3,-9.3,10.9)]));
    // two big screens
    screens=[screen(22,-15.5),screen(64,15)];for(const s of screens)g.add(s.G);
    // the lamps on the gantry: red, then all green
    lamps=[];for(let i=-2;i<=2;i++){const m=new T.Mesh(new T.SphereGeometry(.3,8,6),new T.MeshBasicMaterial({color:0xff2a20,fog:false,toneMapped:false}));m.position.set(...at(3.4,i*1.3,5.95));g.add(m);lamps.push(m)}
    // the flag man, on a small stand by the line
    const man=new T.Group(),base=new Geo(),p=at(9,-(WALL-1.6));box(base,p[0],p[1],p[2],1.2,.6,1.2,head(0),'#c8262c');box(base,p[0],p[1]+.6,p[2],.34,.85,.24,head(0),'#1d2430');box(base,p[0],p[1]+1.45,p[2],.5,.68,.3,head(0),'#f4f3ef');ball(base,[p[0],p[1]+2.33,p[2]],[.15,.17,.15],'#d9a47e');man.add(solid(base,true));
    const pole=new T.Group(),stick=new Geo();rod(stick,[0,0,0],[0,2,0],.035,'#d8d4cc',5);pole.add(solid(stick,false));
    const cloth=new T.PlaneGeometry(2.1,1.4,12,6),cm=new T.Mesh(cloth,new T.MeshLambertMaterial({map:LOOK.kit.paint(384,256,(x,w,h)=>chequer(x,w,h,6,4)),side:T.DoubleSide,emissive:0x333333}));cm.position.set(1.07,1.3,0);cm.frustumCulled=false;pole.add(cm);
    pole.position.set(p[0],p[1]+1.95,p[2]);man.add(pole);g.add(man);flag={pole,cloth,flat:cloth.attributes.position.array.slice(),yaw:head(0)};
    fire=dots(3200,2.4,.55);smoke=dots(900,3.6,.1,.55);paper=dots(2600,.14,null);squad=jets();g.add(fire.m,smoke.m,paper.m,squad);
    fly=null;passes=0;since=0;tFire=tCheer=tScreen=0;return g}

  /* ---- the sounds of the finish: recordings from world_samples.js, and air horns, bangs and jets made here ---- */
  let fanAc=null,bus=null,hiss=null;
  function speaker(){if(!SURPRISE.loud()||document.hidden)return null;try{if(!fanAc){fanAc=new(window.AudioContext||window.webkitAudioContext)();bus=fanAc.createDynamicsCompressor();bus.connect(fanAc.destination);hiss=fanAc.createBuffer(1,fanAc.sampleRate*3,fanAc.sampleRate);const x=hiss.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1}if(fanAc.state==='suspended')fanAc.resume().catch(()=>{});return fanAc}catch(e){return null}}
  function hear(k,level){const c=speaker(),b=c&&SAMPLES.buf[k];if(!b)return;const s=c.createBufferSource(),g=c.createGain();g.gain.value=level/SAMPLES.rms[k];s.buffer=b;s.connect(g);g.connect(bus);s.start()}
  const swell=(g,t,l)=>{g.gain.setValueAtTime(0,t);for(const[d,v]of l)g.gain.linearRampToValueAtTime(v,t+d)};
  function rumble(type,f0,f1,secs,env,delay=0){const c=speaker();if(!c)return;const t=c.currentTime+delay,s=c.createBufferSource(),q=c.createBiquadFilter(),g=c.createGain();s.buffer=hiss;q.type=type;q.Q.value=.8;q.frequency.setValueAtTime(f0,t);q.frequency.exponentialRampToValueAtTime(f1,t+secs);swell(g,t,env);s.connect(q);q.connect(g);g.connect(bus);s.start(t,0,secs)}
  function horns(){const c=speaker();if(!c)return;for(const[at_,len]of[[0,.25],[.32,.25],[.64,1.3]])for(const f of[370,466,554]){const t=c.currentTime+at_,o=c.createOscillator(),g=c.createGain();o.type='sawtooth';o.frequency.value=f*rr(.995,1.005);swell(g,t,[[.02,.05],[len-.05,.045],[len,0]]);o.connect(g);g.connect(bus);o.start(t);o.stop(t+len+.05)}}
  /* a shell goes up somewhere beyond the line and bursts */
  function burst(){const d=rr(35,170),s=Math.random()<.5?-1:1,p=at(wrap(d),s*rr(4,38)),y=p[1]+rr(17,38),col=any(['#e01010','#e8a800','#0f9d30','#0a4fe0','#9a20d0','#ee6a00','#d0107a']),two=Math.random()<.35?any(['#e8a800','#0a4fe0']):col,v=rr(9,15);
    for(let i=0;i<170;i++){const a=rr(0,TAU),z=rr(-1,1),r=Math.sqrt(1-z*z),k=v*rr(.75,1);fire.add([p[0],y,p[2]],[Math.cos(a)*r*k,z*k+2,Math.sin(a)*r*k],i%3?col:two,rr(1.1,2),5,1.1)}
    rumble('lowpass',900,90,.9,[[.005,.5],[.12,.2],[.9,0]],.15);if(Math.random()<.4)rumble('highpass',3000,5000,.8,[[.25,0],[.35,.07],[.8,0]],.3)}
  function finale(dt,togo){time.value=clock;const near=togo<320,p0=at(0,0);if(done)since+=dt;const party_=done?since<40:near;
    if(togo<12&&!done){done=true;since=0;horns();hear('roar1',.2);hear('roar2',.16);hear('cheerOnce',.14);for(let i=0;i<7;i++)burst();
      for(let i=0;i<1400;i++)paper.add([p0[0]+rr(-14,14),p0[1]+rr(3,16),p0[2]+rr(-14,14)],[rr(-.6,.6),rr(-1.8,-.6),rr(-.6,.6)],any(RIM),rr(5,12))}
    if(party_){
      if((tFire-=dt)<=0){tFire=done?rr(.18,.45):togo<120?rr(.4,.8):rr(1,1.7);burst()}
      if((tCheer-=dt)<=0){tCheer=done||togo<80?1.3:2.4;hear(any(['cheer1','cheer2','cheer3','cheer4']),done?.09:.03+.08*(1-togo/320));if(done&&Math.random()<.2)horns()}
      // smoke in colours from along both walls, and more confetti falling
      for(let i=done||togo<120?6:2;i>0;i--){const d=any([-55,-38,-22,-6,10,26,40]),s=Math.random()<.5?-1:1,q=at(wrap(d),s*(WALL-.2),1);smoke.add(q,[rr(-.5,.5),rr(1.6,3.2),rr(-.5,.5)],s<0?'#e0322b':'#1d5fd0',rr(1.4,2.6),-.1,.3)}
      if(done||togo<60)for(let i=0;i<14;i++){const q=at(wrap(rr(-12,18)),rr(-9,9),rr(6,11));paper.add(q,[rr(-.5,.5),rr(-1.6,-.7),rr(-.5,.5)],any(RIM),6)}}
    // the jets: once as the rider comes up to the line, and once more just after
    if(!fly&&(passes===0&&togo<130||passes===1&&done&&since>9)){passes++;fly={t:0};rumble('bandpass',220,1500,4.5,[[2.6,.55],[3.3,.6],[4.5,0]],2.2)}
    if(fly){fly.t+=dt;const along=-520+fly.t*105,yaw=head(0),fx=Math.sin(yaw),fz=Math.cos(yaw),b=at(0,0);squad.visible=true;squad.position.set(b[0]+fx*along,b[1]+31,b[2]+fz*along);squad.rotation.y=yaw;
      WING.forEach(([u,v],i)=>{for(let k=0;k<2;k++){const a=along+v-4-k*105*dt/2;smoke.add([b[0]+fx*a+Math.cos(yaw)*u,b[1]+31.4,b[2]+fz*a-Math.sin(yaw)*u],[0,0,0],TRAIL[i],3.2)}});if(along>620){fly=null;squad.visible=false}}
    fire.step(dt);smoke.step(dt);paper.step(dt);
    // with a full group at the line there is not room for everybody: fewer onlookers, never more than the picture can take
    {const t=ren.info.render.triangles;throng.count=Math.round(clamp(throng.count+(t>345000?-150:t<320000?40:0),600,throng.instanceMatrix.count))}
    if((tScreen-=dt)<=0){tScreen=.16;paintScreens(togo)}
    lamps.forEach((m,i)=>m.material.color.setHex(done?((clock*5+i|0)%2?0x40ff60:0xc8ffd0):togo>150-i*28?0x3a1214:0xff2a20));
    if(flag){const{pole,cloth,flat,yaw}=flag,hot=togo<200?1:0,swing=Math.sin(clock*(hot?6.5:1.6))*(hot?1.05:.15);pole.rotation.set(0,yaw,swing,'YXZ');const a=cloth.attributes.position;for(let i=0;i<a.count;i++){const x=flat[i*3]+1.05;a.array[i*3+2]=Math.sin(x*4-clock*10)*.13*x}a.needsUpdate=true;cloth.computeVertexNormals()}
    for(const m of fans.children)if(m.userData.run){const r=m.userData.run;for(let i=0;i<r.count;i++)r.array[i*4]+=dt*7;r.needsUpdate=true}}

  /* ---- what is far off: the dome on the next island, the casino, the city and the mountain, the big wheel, the old green bridge ---- */
  function distance(){const g=new Geo(),base=8;
    // the Biosphère: a great open ball of steel tubes
    {const o=[-189,base+28,-990],r=36,ico=new T.IcosahedronGeometry(r,2).toNonIndexed().attributes.position.array,seen=new Set();for(let i=0;i<ico.length;i+=9)for(let k=0;k<3;k++){const a=[0,1,2].map(j=>ico[i+k*3+j]+o[j]),b=[0,1,2].map(j=>ico[i+(k+1)%3*3+j]+o[j]),key=[a,b].map(p=>p.map(v=>v.toFixed(0)).join()).sort().join('|');if(seen.has(key)||Math.max(a[1],b[1])<base+2)continue;seen.add(key);rod(g,a,b,.42,'#aeb6bd',3)}
      box(g,o[0],base,o[2],18,26,18,.6,'#8d9499')}
    // the casino: white and gold floors, stacked and turned
    {for(let i=0;i<6;i++){const w=62-i*7;box(g,300,base+i*5,-131,w,3.6,w*.72,.5+i*.12,'#e9e6de');box(g,300,base+i*5+3.6,-131,w-3,1.4,w*.72-3,.5+i*.12,'#c9a24a')}for(let i=0;i<14;i++){const a=i/14*TAU;rod(g,[300+Math.cos(a)*36,base,-131+Math.sin(a)*27],[300+Math.cos(a)*20,base+36,-131+Math.sin(a)*15],.6,'#f2f0ea',4)}}
    // downtown across the river, from the open map (tools/city_skyline.py): the towers as they stand, and low blocks wherever that shore is built up.
    // Seen only from the east, so only the faces that look this way are drawn
    {const city=R.circuit.city,C_=['#8fa9bd','#5f7589','#a3b8c4','#46586a','#c9c2b4','#a58f7c','#b9bcbd'],roofs=['#b3a99c','#9b8b7e','#c4bfb6','#8e9297','#a4988a'];
      /* that shore rises from the water: everything stands on its ground, or it would be buried to the roof */
      const gy=(x,z)=>Math.max(base,SCAN.height(x,z)||base),wall=(a,b,y,h,col,k)=>quad(g,[a[0],y-8,a[1]],[b[0],y-8,b[1]],[b[0],y+h,b[1]],[a[0],y+h,a[1]],col,k);
      for(const[x,z,h,w,c]of city.blocks){const y=gy(x,z);wall([x+w/2,z+w/2],[x+w/2,z-w/2],y,h,roofs[c],1.05);wall([x-w/2,z+w/2],[x+w/2,z+w/2],y,h,roofs[c],.8);quad(g,[x-w/2,y+h,z+w/2],[x+w/2,y+h,z+w/2],[x+w/2,y+h,z-w/2],[x-w/2,y+h,z-w/2],roofs[c],.95)}
      for(const[h,c,roof,...q]of city.towers){const n=q.length/2,at_=k=>[q[(k%n)*2],q[(k%n)*2+1]];let cx=0,cz=0,r=1e9;for(let k=0;k<n;k++){cx+=q[k*2]/n;cz+=q[k*2+1]/n}const y0=gy(cx,cz);
        for(let k=0;k<n;k++){const a=at_(k),b=at_(k+1),nx=(b[1]-a[1]),nz=-(b[0]-a[0]),l=Math.hypot(nx,nz)||1,ex=(a[0]+b[0])/2-cx,ez=(a[1]+b[1])/2-cz,o=Math.sign(nx*ex+nz*ez)||1,fx=o*nx/l;r=Math.min(r,Math.hypot(ex,ez));if(fx>-.35){wall(a,b,y0,h,C_[c],.78+.3*Math.max(0,fx));for(let y=h*.3;y<h-8;y+=h*.3)quad(g,[a[0]+1*fx,y0+y,a[1]+1*o*nz/l],[b[0]+1*fx,y0+y,b[1]+1*o*nz/l],[b[0]+1*fx,y0+y+2.5,b[1]+1*o*nz/l],[a[0]+1*fx,y0+y+2.5,a[1]+1*o*nz/l],'#3d4a56',1)}}
        if(roof===1)for(let k=0;k<n;k++){const a=at_(k),b=at_(k+1);quad(g,[a[0],y0+h,a[1]],[b[0],y0+h,b[1]],[cx,y0+h+34,cz],[cx,y0+h+34,cz],'#6f9d8c',.9+.15*(k%2))}
        if(roof===2)rod(g,[cx,y0+h,cz],[cx,y0+h+36,cz],1.6,'#d8dde1',4)}}
    /* what is heard from afar is there to be seen (world_sound.js sounds these spots): a ship on the river, nobody's colours, */
    {const x=SHIP[0],z=SHIP[1],y=4.5,hull=[[0,-62],[11,-44],[12,40],[8,56],[-8,56],[-12,40],[-11,-44]];
      for(let i=0;i<hull.length;i++){const a=hull[i],b=hull[(i+1)%hull.length];for(const[y0,y1,col]of[[y,y+3,'#8f2f2a'],[y+3,y+11,'#1e2c44']])quad(g,[x+a[0],y0,z+a[1]],[x+b[0],y0,z+b[1]],[x+b[0],y1,z+b[1]],[x+a[0],y1,z+a[1]],col,a[0]+b[0]>0?1.05:.8);quad(g,[x,y+11,z],[x+a[0],y+11,z+a[1]],[x+b[0],y+11,z+b[1]],[x,y+11,z],'#b9a184',1)}
      for(const[len,w,y0,h,at_]of[[82,20,11,6,2],[68,18,17,5,4],[46,16,22,4,7]]){box(g,x,y+y0,z+at_,w,h,len,0,'#f1f0ec');box(g,x,y+y0+h*.45,z+at_,w+.4,1.3,len-4,0,'#33495c')}
      box(g,x,y+26,z+16,7,9,11,0,'#d8702c');box(g,x,y+35,z+16,7.4,2,11.4,0,'#23252a');rod(g,[x,y+26,z-18],[x,y+42,z-18],.5,'#e8e8e8',4)}
    // the church of Notre-Dame, where the bells are: its two square towers
    {const y=Math.max(base,SCAN.height(CHURCH[0],CHURCH[1])||base),[x,z]=CHURCH;for(const s of[-1,1]){box(g,x,y,z+s*15,13,64,13,0,'#a7a197');for(const h of[34,50])box(g,x+6.6,y+h,z+s*15,.6,9,4,0,'#3a3d42');const top=[x,y+78,z+s*15],c=[[-6.5,-6.5],[6.5,-6.5],[6.5,6.5],[-6.5,6.5]].map(([u,v])=>[x+u,y+64,z+s*15+v]);for(let i=0;i<4;i++)quad(g,c[i],c[(i+1)%4],top,top,'#6f9d8c',.85+.1*i)}
      box(g,x-30,y,z,48,34,30,0,'#b4ada1');box(g,x-30,y+34,z,48,6,22,0,'#6f7d84')}
    /* La Ronde, the amusement park on the island to the north, laid out from the open map: each coaster's track as it runs seen from above
       (the hills and colours are ours), the wooden Monstre's two tracks, and the two tall tower rides. The closed Spirale is left out */
    {const gy=(x,z)=>Math.max(base,SCAN.height(x,z)||base),wave=(s,n)=>Math.abs(Math.sin(s*Math.PI*n));
      for(const[line,h,col,leg,wood]of RONDE){const len=[0];for(let i=1;i<line.length;i++)len.push(len[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]));
        /* the hills are finer than the mapped corners */
        const pts=[];for(let i=0;i+1<line.length;i++){const a=line[i],b=line[i+1],n=Math.max(1,Math.round((len[i+1]-len[i])/22));for(let k=0;k<n;k++){const s=(len[i]+(len[i+1]-len[i])*k/n)/len[len.length-1];pts.push([mix(a[0],b[0],k/n),h(s,wave),mix(a[1],b[1],k/n)])}}pts.push([line[line.length-1][0],h(1,wave),line[line.length-1][1]]);
        for(let i=0;i<pts.length;i++){const a=pts[i],y=gy(a[0],a[2]),top=[a[0],y+a[1],a[2]];rod(g,[a[0],y,a[2]],top,wood?.55:.7,leg,3);const b=pts[i+1];if(!b)continue;const e=gy(b[0],b[2]),to=[b[0],e+b[1],b[2]];rod(g,top,to,wood?.9:1.2,col,3);
          if(wood){rod(g,[a[0],y,a[2]],to,.3,leg,3);rod(g,[a[0],y+a[1]*.5,a[2]],[b[0],e+b[1]*.5,b[2]],.3,leg,3)}}}
      for(const[x,z,h,col]of[[-596,-2023,48,'#3f6fb5'],[-430,-2103,55,'#c8392f']]){const y=gy(x,z);rod(g,[x,y,z],[x,y+h,z],1.6,'#e6e8ea',5);box(g,x,y+h*.72,z,9,3,9,.4,col);ball(g,[x,y+h+1,z],[2.4,2.4,2.4],col,6,4)}}
    // Habitat 67 on the near quay: concrete homes stacked in three hills, set back and forth
    for(let i=0;i<26;i++){const t=i/25,x=-1100-t*170+0,z=470+t*260,tall=2+Math.round(3*Math.abs(Math.sin(t*Math.PI*3))),y=Math.max(base,SCAN.height(x,z)||base);for(let k=0;k<tall;k++)box(g,x+(h2(i,k)-.5)*14-k*2.5,y+k*5.4,z+(h2(i,k+9)-.5)*6,13,5,9.5,-.45+(h2(i,k+3)>.6?1.57:0),k%2?'#c3b8a6':'#b3a795')}
    // the old port: the white clock tower, and the long grey grain silos
    box(g,-1220,0,-720,11,base+38,11,0,'#e8e4da');box(g,-1220,base+38,-720,7,9,7,0,'#cfc9bc');ball(g,[-1220,base+50,-720],[4,5,4],'#8d9499',6,4);
    for(let i=0;i<10;i++)rod(g,[-1670-i*4,0,700+i*17],[-1670-i*4,base+40,700+i*17],9,i%2?'#a9a59c':'#9c988f',7);box(g,-1688,base+40,776,16,7,176,-.23,'#8b877f');
    // the mountain behind it all: long and low, higher at its south end, with the cross on the near shoulder
    {const cx=-4750,cz=100,n=36,hill=(k,f)=>{const a=k/n*TAU,w=1+.1*Math.sin(a*3+1),sn=Math.sin(a);return[cx+Math.cos(a)*800*f*w,base+(225-30*f*Math.max(0,-sn)+12*f*Math.max(0,sn))*(1-f*f),cz+sn*1350*f*w]};for(let k=0;k<n;k++)for(const[f0,f1]of[[0,.35],[.35,.65],[.65,.85],[.85,1]])quad(g,hill(k,f0),hill(k,f1),hill(k+1,f1),hill(k+1,f0),h2(k,f1*9|0)>.5?'#46683f':'#537a48',.85+.2*h2(k+7,f1*9|0));
      box(g,-4520,base+195,-420,5,40,5,0,'#f4f6f8');box(g,-4520,base+220,-420,5,5,22,0,'#f4f6f8')}
    // the big wheel of the amusement park, and the Jacques Cartier bridge
    {const o=[-693,Math.max(base,SCAN.height(-693,-2238)||base)+27,-2238],r=24;for(let i=0;i<24;i++){const a=i/24*TAU,b=(i+1)/24*TAU,p=q=>[o[0]+Math.cos(q)*r,o[1]+Math.sin(q)*r,o[2]];rod(g,p(a),p(b),.6,'#e9ecee',3);if(i%2===0){rod(g,o,p(a),.3,'#c9ced2',3);ball(g,p(a),[1.8,1.8,1.8],['#c8262c','#1f5fa0','#e7b93c'][i/2%3],6,4)}}for(const s of[-1,1])rod(g,[o[0]+s*12,o[1]-27,o[2]],o,.9,'#aeb4ba',4)}
    {const way=[[-1900,-2215],[-1520,-2010],[-1320,-1910],[-760,-1770],[-450,-1712],[-200,-1735],[100,-1775],[700,-1862]],len=[0];for(let i=1;i<way.length;i++)len.push(len[i-1]+Math.hypot(way[i][0]-way[i-1][0],way[i][1]-way[i-1][1]));
      const n=60,L=len[len.length-1],P=(f,y)=>{const d=f*L;let i=0;while(i<way.length-2&&len[i+1]<d)i++;const t=(d-len[i])/(len[i+1]-len[i]);return[mix(way[i][0],way[i+1][0],t),base+y,mix(way[i][1],way[i+1][1],t)]},
        /* its two humps stand over the main channel of the river */
        top=f=>40+34*Math.max(0,1-Math.abs(f-.17)*11)+34*Math.max(0,1-Math.abs(f-.31)*11);
      for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n;rod(g,P(a,30),P(b,30),2.2,'#4f7d67',4);rod(g,P(a,top(a)),P(b,top(b)),1.1,'#5d8f77',3);rod(g,P(a,30),P(a,top(a)),.8,'#5d8f77',3);rod(g,P(a,30),P(b,top(b)),.8,'#5d8f77',3);if(i%4===0)rod(g,P(a,-4),P(a,30),3,'#b9b3a6',4)}}
    const m=solid(g,false);m.frustumCulled=false;group.add(m)}

  /* ---- rowing fours going up and down the Olympic basin, where the sound of oars comes from ---- */
  let shells=[];
  function shell(){const g=new Geo(),o=new Geo(),hull='#f2f1ec',dark='#26344d',skin='#c9946f';
    for(const[z0,z1,w0,w1]of[[-9,-4,.05,.6],[-4,4,.6,.6],[4,9,.6,.05]])box(g,0,.05,(z0+z1)/2,(w0+w1)/2+.1,.34,z1-z0,0,hull);
    for(let i=0;i<4;i++){const z=-3+i*2,s=i%2?1:-1;box(g,0,.4,z,.42,.62,.26,0,dark);ball(g,[0,1.2,z],[.15,.16,.15],skin,6,4);rod(o,[s*.2,.7,z],[s*3.4,.25,z+.5],.045,'#d9d4c6',4);box(o,s*3.5,.1,z+.52,.55,.1,.22,0,'#d8702c')}
    const G=new T.Group(),oars=solid(o,false);G.add(solid(g,false),oars);G.userData.oars=oars;return G}
  const course=f=>{const n=BASIN.length-1,k=Math.min(n-1,f*n|0),t=f*n-k,a=BASIN[k],b=BASIN[k+1];return[mix(a[0],b[0],t),mix(a[1],b[1],t),Math.atan2(b[0]-a[0],b[1]-a[1])]};
  function rows(){const L=BASIN.slice(1).reduce((s,b,i)=>s+Math.hypot(b[0]-BASIN[i][0],b[1]-BASIN[i][1]),0);shells.forEach((q,i)=>{const run=(clock*4.2+L*(.35+i*.5))%(2*L),back=run>L,[x,z,h]=course((back?2*L-run:run)/L),side=i%2?22:-22,me=bike.position,px=x+Math.cos(h)*side,pz=z-Math.sin(h)*side;
      q.at=[px,pz];q.m.visible=Math.hypot(px-me.x,pz-me.z)<900;if(!q.m.visible)return;q.m.position.set(px,WATER,pz);q.m.rotation.y=h+(back?Math.PI:0);const beat=clock*3.4+i*2,o=q.m.userData.oars;o.position.z=Math.sin(beat)*.55;o.position.y=Math.max(0,Math.cos(beat))*.22})}

  /* ---- groundhogs on the grass inside the walls, and geese ---- */
  function hog(){const g=new Geo(),f='#8a6238',d='#4a3320';ball(g,[0,.19,0],[.17,.19,.27],f);ball(g,[0,.36,.2],[.11,.11,.12],f);ball(g,[0,.33,.3],[.06,.05,.05],'#b08a5c');for(const s of[-1,1]){ball(g,[s*.08,.45,.18],[.03,.035,.02],d,6,3);ball(g,[s*.05,.39,.3],[.016,.016,.016],'#141414',6,3);box(g,s*.1,0,.14,.07,.1,.13,0,d);box(g,s*.11,0,-.14,.08,.08,.14,0,d)}ball(g,[0,.14,-.3],[.05,.05,.14],d,6,4);return solid(g,true)}
  function goose(){const g=new Geo(),b='#7b6248',k='#17181a';ball(g,[0,.4,0],[.17,.17,.32],b);ball(g,[0,.36,-.28],[.11,.09,.14],'#e8e4da');rod(g,[0,.45,.22],[0,.78,.36],.05,k,6);ball(g,[0,.82,.38],[.07,.065,.09],k);ball(g,[0,.81,.34],[.075,.05,.03],'#f4f2ec',6,3);box(g,0,.77,.49,.05,.04,.1,0,k);for(const s of[-1,1])rod(g,[s*.07,.27,0],[s*.07,0,.02],.018,k,4);return solid(g,true)}
  function animals(){const add=(make,d,o,cross)=>{const m=make();group.add(m);life.push({m,d,o,o0:o,cross,go:0,t:rr(0,6),hog:make===hog,off:make===hog&&Math.random()<.65})};
    for(const d of[330,640,1180,1900,2440,3050,3620,4050]){const s=Math.random()<.5?1:-1;if(inSpan(d,PITS))continue;add(hog,d+rr(-40,40),s*rr(6.9,7.8));if(Math.random()<.4)add(hog,d+rr(6,14),s*rr(6.9,7.8))}
    add(hog,rr(1300,2900),-7.4,true);for(const d of[1520,3380]){const s=turnAt(d)>0?1:-1;for(let i=0;i<5;i++)add(goose,d+i*rr(1.1,1.8),s*(7.2+rr(-.4,.6)))}}
  function beasts(dt,me){const lap=wrap(me);for(const q of life){let e=q.d-lap;e-=Math.round(e/LAP())*LAP();/* a groundhog is out some laps and not others, never the same ones */ if(q.hog&&e<-60&&q.go!==-1){q.off=Math.random()<.65;q.go=-1;q.o=q.o0}q.m.visible=!q.off&&e>-60&&e<320;if(!q.m.visible){if(e<-60&&!q.hog){q.go=0;q.o=q.o0}continue}if(q.go===-1&&e>0)q.go=0;q.t+=dt;
      if(q.cross){if(!q.go&&!car&&e<38&&e>15&&st.v>1)q.go=1;if(q.go){const to=-q.o0;q.o+=Math.sign(to-q.o)*Math.min(Math.abs(to-q.o),(e<7?7:4.6)*dt)}}
      const run=q.cross&&q.go&&Math.abs(q.o+q.o0)>.1,p=at(wrap(q.d),q.o),h=head(q.d);q.m.position.set(p[0],p[1]+(run?.08*Math.abs(Math.sin(q.t*14)):0),p[2]);
      q.m.rotation.y=run?h+(q.o0<0?-1:1)*TAU/4:h+(q.o>0?1:-1)*TAU/4+.5*Math.sin(q.t*.4+q.d);q.m.rotation.x=!run&&Math.sin(q.t*.7+q.d)>.7?-.5:0}}

  /* ---- the racing car: our own shape and colours, nobody's real one ---- */
  function racer(){const g=new Geo(),a='#1d2f7a',b='#f26a21',k='#151517',w='#f1f1ee';
    const hull=(z0,w0,h0,y0,z1,w1,h1,y1,col)=>{const p=(z,w,h,y,i,j)=>[i*w/2,y+j*h,z],c=[[-1,0],[1,0],[1,1],[-1,1]];for(let n=0;n<4;n++){const[i,j]=c[n],[u,v]=c[(n+1)%4];quad(g,p(z0,w0,h0,y0,i,j),p(z0,w0,h0,y0,u,v),p(z1,w1,h1,y1,u,v),p(z1,w1,h1,y1,i,j),col,n===2?1.1:.85)}quad(g,p(z0,w0,h0,y0,-1,0),p(z0,w0,h0,y0,1,0),p(z0,w0,h0,y0,1,1),p(z0,w0,h0,y0,-1,1),col,.7)};
    hull(.45,.72,.42,.18,2.75,.2,.14,.2,a);hull(-1.2,1.5,.38,.14,.45,.8,.46,.16,a);hull(-2.3,.5,.34,.26,-1.2,1.1,.42,.18,a);hull(-1.9,.12,.55,.55,-.35,.3,.5,.55,b); // nose, sides, tail, engine cover
    for(const s of[-1,1])g.quad([s*.66,.5,-1],[s*.76,.5,-1],[s*.41,.62,.35],[s*.33,.62,.35],C(b),1);
    hull(.55,.06,.02,.6,2.7,.04,.02,.34,w);ball(g,[0,.74,-.05],[.16,.16,.18],w);box(g,0,.7,.08,.24,.08,.08,0,k);box(g,0,.56,-.25,.55,.1,.9,0,k);
    for(const s of[-1,1])rod(g,[s*.3,.62,-.35],[s*.2,.92,.05],.035,k),rod(g,[s*.2,.92,.05],[0,.94,.32],.035,k);rod(g,[0,.6,.38],[0,.94,.32],.03,k);
    // front wing, rear wing with its end plates
    for(const[y,z,d,col]of[[.09,2.75,.45,k],[.17,2.62,.2,b]])box(g,0,y,z,2,.05,d,0,col);for(const s of[-1,1])box(g,s*1,.07,2.7,.05,.3,.55,0,a);
    for(const[y,z,d,col]of[[.86,-2.45,.38,b],[1.02,-2.6,.24,w]])box(g,0,y,z,1.3,.05,d,0,col);for(const s of[-1,1])box(g,s*.66,.55,-2.5,.05,.56,.55,0,a),rod(g,[s*.14,.35,-2.2],[s*.14,.86,-2.45],.03,k);box(g,0,.45,-2.62,.2,.12,.04,0,'#e0262c');
    // wheels
    const wheels=[];for(const[x,z,r,t]of[[-.86,1.65,.34,.34],[.86,1.65,.34,.34],[-.84,-1.7,.36,.46],[.84,-1.7,.36,.46]]){const q=new Geo(),n=14;for(let i=0;i<n;i++){const p=i/n*TAU,u=(i+1)/n*TAU,v=(x,an,rad)=>[x,Math.sin(an)*rad,Math.cos(an)*rad];quad(q,v(-t/2,p,r),v(t/2,p,r),v(t/2,u,r),v(-t/2,u,r),k,.8+.3*(i%2));for(const s of[-1,1]){quad(q,v(s*t/2,p,r),v(s*t/2,u,r),v(s*t/2,u,r*.62),v(s*t/2,p,r*.62),k,1);quad(q,v(s*t/2,p,r*.62),v(s*t/2,u,r*.62),[s*t/2,0,0],[s*t/2,0,0],i%3?'#8d9399':w,1)}}
      const m=solid(q,true);m.position.set(x,r,z);wheels.push(m);rod(g,[x*.55,.4,z-.25],[x*.8,r,z],.025,k,4);rod(g,[x*.55,.4,z+.25],[x*.8,r,z],.025,k,4)}
    const G=new T.Group();G.add(solid(g,true),...wheels);G.userData.wheels=wheels;return G}
  /* how fast it can take the road there, and so where it brakes: it looks 90 m ahead */
  const pace=d=>{let v=62;for(let e=0;e<=90;e+=15){const q=Math.abs(turnAt(d+e))/24;if(q>.002)v=Math.min(v,Math.sqrt(19/q+2*14*e))}return Math.max(17,v)};
  /* its engine, made here. Every firing of a cylinder is one sharp pulse, no two cylinders quite alike, which is what makes an engine growl and not buzz; the whole loop is
     played faster and slower as it revs, through an exhaust that rings at the same pitches whatever the revs, with the turbo whistling over it. A V6 of today, or the older V10 that screamed */
  const KINDS={v6:{cyl:6,per:20,low:8400,high:11800,base:500,ring:[[750,3,7],[1700,4,6],[3200,3,4]],turbo:.022},v10:{cyl:10,per:12,low:12500,high:17800,base:1150,ring:[[1300,3,4],[2700,4,7],[4600,3,5]],turbo:0}};
  const GEARS=[24,31,39,47,55,64,73]; // the speed (m/s) at which each gear is at the top of its revs
  function voice(c,dest,kind='v6'){const K=KINDS[kind],r=c.sampleRate,period=r/K.base,cycles=K.cyl*40,buf=c.createBuffer(1,Math.round(period*cycles),r),x=buf.getChannelData(0),N=x.length;
    let seed=7;const rand=()=>(seed=(seed*16807)%2147483647)/2147483647,cyl=Array.from({length:K.cyl},()=>[.65+rand()*.7,(rand()-.5)*.12]);
    for(let n=0;n<cycles;n++){const[a,late]=cyl[n%K.cyl],at_=Math.round((n+late+(rand()-.5)*.03)*period),amp=a*(.9+rand()*.2);
      for(let i=0;i<period*1.6;i++){const u=i/period;x[((at_+i)%N+N)%N]+=amp*(Math.exp(-u*7)-.55*Math.exp(-u*2.6)*Math.sin(u*9)+(rand()-.5)*.35*Math.exp(-u*5))}}
    let top=0,mean=0;for(let i=0;i<N;i++)mean+=x[i]/N;for(let i=0;i<N;i++){x[i]-=mean;top=Math.max(top,Math.abs(x[i]))}for(let i=0;i<N;i++)x[i]/=top;
    const src=c.createBufferSource();src.buffer=buf;src.loop=true;
    const curve=new Float32Array(512);for(let i=0;i<512;i++)curve[i]=Math.tanh((i/256-1)*3.5);const rough=c.createWaveShaper();rough.curve=curve;
    const thin=c.createBiquadFilter();thin.type='highpass';thin.frequency.value=kind==='v10'?420:200;
    const low=c.createBiquadFilter();low.type='lowpass';low.frequency.value=900;
    const load=c.createGain(),crack=c.createGain(),out=c.createGain(),pan=c.createStereoPanner?c.createStereoPanner():c.createGain();out.gain.value=0;load.gain.value=1;crack.gain.value=0;
    let node=src;node.connect(rough);node=rough;for(const[f,q,db]of K.ring){const b=c.createBiquadFilter();b.type='peaking';b.frequency.value=f;b.Q.value=q;b.gain.value=db;node.connect(b);node=b}node.connect(thin);thin.connect(load);load.connect(low);
    /* unburnt fuel popping in the exhaust when the driver lifts off */
    const pop=c.createBuffer(1,r,r),y=pop.getChannelData(0);for(let i=0;i<y.length;){const n=(r*(.015+rand()*.07))|0,a=.3+rand()*.7;for(let k=0;k<n&&i<y.length;k++,i++)y[i]=a*(rand()*2-1)*Math.exp(-k/(r*.004))}
    const pops=c.createBufferSource(),pf=c.createBiquadFilter();pops.buffer=pop;pops.loop=true;pf.type='bandpass';pf.frequency.value=1100;pf.Q.value=.8;pops.connect(pf);pf.connect(crack);crack.connect(low);
    const whistle=c.createOscillator(),wg=c.createGain();whistle.type='sine';whistle.frequency.value=4000;wg.gain.value=K.turbo;whistle.connect(wg);wg.connect(low);
    low.connect(out);out.connect(pan);pan.connect(dest);src.start();pops.start();whistle.start();
    let gear=-1,shifted=-9;
    return{kind,/* t: when; v: the car's speed; pull: how hard it speeds up (m/s²); bend: the change of pitch as it comes and goes */
      set(t,v,pull,vol,side,bright,bend){const last=GEARS.length-1;if(gear<0){gear=0;while(gear<last&&K.high*v/GEARS[gear]>K.high*.96)gear++}
        const rpm=()=>clamp(K.high*v/GEARS[gear],K.low*.7,K.high);
        if(t-shifted>.16){const was=gear;if(gear<last&&K.high*v/GEARS[gear]>K.high*.98&&pull>=0)gear++;else if(gear>0&&K.high*v/GEARS[gear]<K.low)gear--;if(gear!==was){shifted=t;
          if(gear>was){load.gain.cancelScheduledValues(t);load.gain.setValueAtTime(.15,t);load.gain.setTargetAtTime(1,t+.045,.012)} // the cut of the upshift
          else{crack.gain.cancelScheduledValues(t);crack.gain.setValueAtTime(1.3,t);crack.gain.setTargetAtTime(pull<-4?.35:0,t+.09,.05)}}}
        const f=rpm()/K.per*bend,braking=pull<-4;
        src.playbackRate.setTargetAtTime(f/K.base,t,t-shifted<.1?.014:.05);whistle.frequency.setTargetAtTime((2500+rpm()*.33)*bend,t,.2);
        if(t-shifted>.2){crack.gain.setTargetAtTime(braking?.45:0,t,.08);load.gain.setTargetAtTime(braking?.55:1,t,.06)}
        out.gain.setTargetAtTime(vol,t,.08);low.frequency.setTargetAtTime(bright,t,.1);if(pan.pan)pan.pan.setTargetAtTime(clamp(side,-.8,.8),t,.08)},
      get gear(){return gear},
      end(){out.gain.setTargetAtTime(0,c.currentTime,.3);setTimeout(()=>{try{for(const o of[src,pops,whistle])o.stop();out.disconnect();pan.disconnect()}catch(e){}},1500)}}}
  /* what reaches the rider: how loud, from which side, how muffled, and the pitch bent as it closes and leaves */
  function reaching(gap,mine,o,closing,age){const d=Math.abs(gap),past=clamp(gap/10,-1,1);return[.3*clamp(1.25/(1+d/45),0,1)*Math.min(1,age),(o-mine)/14*clamp(1-d/60,0,1),gap<0?clamp(5200-d*10,1400,5200):clamp(9000-d*16,1800,9000),1-past*clamp(closing,0,60)/420]}
  let ac=null,snd=null;
  function engine(){try{if(!ac)ac=new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume().catch(()=>{});snd=voice(ac,ac.destination)}catch(e){snd=null}}
  function drive(dt,me,v){if(!plan)return;if(!car){
      /* once a ride, at a moment nobody can know, somewhere in laps two to four (so never at the race finish) */
      if(!plan.done&&me>=plan.at&&me<R.len-LAP()&&v>1.5&&!SURPRISE.busy()&&!document.hidden){plan.done=true;car={g:racer(),d:me-420,v:58,t:0,o:-3.3};car.g.visible=false;group.add(car.g);engine()}return}
    car.t+=dt;const gap=car.d-me,want=gap<-30?Math.max(48,v+25):pace(car.d);const pull=clamp(want-car.v,-22*dt,13*dt)/(dt||1);car.v+=pull*dt;car.d+=car.v*dt;
    const mine=APP.where().o,side=mine>0?-3.3:3.3;car.o+=clamp(side-car.o,-3*dt,3*dt);
    car.g.visible=car.d>0&&gap>-60;if(car.g.visible){const q=wrap(car.d),p=at(q,car.o),h=head(q);car.g.position.set(p[0],p[1]+.02,p[2]);car.g.rotation.set(-Math.atan(slope(q)),h,0,'YXZ');for(const w of car.g.userData.wheels)w.rotation.x+=car.v*dt/.35}
    if(snd){const[vol,pn,br,bend]=reaching(gap,mine,car.o,car.v-v,car.t);snd.set(ac.currentTime,car.v,pull,document.hidden||!SURPRISE.loud()?0:vol,pn,br,bend)}
    if(gap>650||car.d>=R.len){dropCar()}}
  function dropCar(){if(!car)return;group&&group.remove(car.g);car.g.traverse(o=>{if(o.geometry)o.geometry.dispose()});car=null;if(snd){snd.end();snd=null}}

  /* ---- last surprise ---- */
  let hogFlag=null;
  function mascot(){const h=hog();h.scale.setScalar(2.6);const g=new T.Group(),p=at(11,WALL-1.5),s=new Geo();rod(s,[0,0,0],[0,1.1,0],.02,'#d8d4cc',5);const m=new T.Mesh(new T.PlaneGeometry(.6,.42),new T.MeshLambertMaterial({map:LOOK.kit.paint(256,192,(x,w,hh)=>chequer(x,w,hh,5,4)),side:T.DoubleSide,emissive:0x333333}));m.position.set(.31,.9,0);const stick=new T.Group();stick.add(solid(s,false),m);stick.position.set(.45,.5,.5);
    const c=at(-20,0);h.position.set(0,0,0);g.add(h,stick);g.position.set(p[0],p[1],p[2]);g.rotation.y=Math.atan2(c[0]-p[0],c[2]-p[2]);hogFlag=stick;return g}

  /* ---- build and run ---- */
  function build(){made=R;group=new T.Group();scene.add(group);pieces=[];life=[];fans=null;flag=null;hogFlag=null;car=null;clock=0;last=null;crowdOn=rung=done=false;
    for(let a=0;a<LAP();a+=200)piece(a);line();pits();
    far={seats:[]};{const g=new Geo(),seats=far.seats;stand(g,STAND[0],STAND[1],-1,9,seats);stand(g,2990,3050,turnAt(3060)>0?1:-1,7,[]);stand(g,760,820,turnAt(800)>0?1:-1,6,[]);group.add(solid(g,false))}
    // a few people sunning themselves in the empty stand
    group.add(people(W.sitter(0,0),Array.from({length:7},()=>any(far.seats)).filter(Boolean)));
    distance();animals();shells=[0,1,2,3].map(()=>{const m=shell();m.scale.setScalar(1.4);group.add(m);return{m,at:[0,0]}});rows();
    plan={at:LAP()*rr(1.05,3.8),done:false}}
  function clear(){dropCar();if(group){scene.remove(group);group.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry)o.geometry.dispose()});group=null}made=null;pieces=[];life=[];fans=null;flag=null;hogFlag=null}
  function step(dt){if(!on()){if(group)clear();return}if(made!==R)build();dt=Math.min(dt||0,.1);clock+=dt;const me=st.real??st.d,v=st.v||0;
    if(last!==null&&Math.abs(me-last)>60){dropCar();rung=done=false}const before=last;last=me;
    for(const p of pieces){const s=Math.hypot(p.x-cam.position.x,p.z-cam.position.z)<KEEP+100;for(const o of p.o)o.visible=s}
    beasts(dt,me);rows();drive(dt,me,v);
    /* the last lap: once the line is well behind, the crowd turns out */
    const final=me>R.len-LAP()+260;if(final!==crowdOn){crowdOn=final;if(final){if(!fans){fans=raceDay();fans.add(mascot());group.add(fans)}}}
    if(fans)fans.visible=crowdOn&&R.len-me<750; // further back than that the finish is out of sight
    if(before!==null&&me-before<60){const bell=R.len-LAP()+8;if(before<bell&&me>=bell&&!rung){rung=true;hear('lastlap',.14)}}
    if(!crowdOn||!fans.visible)return;finale(dt,R.len-me);
    if(hogFlag)hogFlag.rotation.z=Math.sin(clock*7)*.6}
  return{step,clear,on,busy:()=>!!car,voice,reaching,pace,at:{ship:SHIP,church:CHURCH,coaster:COASTER},/* the rowing boat nearest a spot */shell:(x,z)=>shells.map(q=>q.at).sort((a,b)=>Math.hypot(a[0]-x,a[1]-z)-Math.hypot(b[0]-x,b[1]-z))[0]||null,/* where the racing car is, so that the others can keep out of its way */lane:()=>car&&car.g.parent?{d:car.d,o:car.o}:null,/* for the tests */get car(){return car},get plan(){return plan},get fans(){return fans},get done(){return done}};
})();
