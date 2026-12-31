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
  let group=null,made=null,pieces=[],far=null,fans=null,life=[],flag=null,confetti=null,car=null,plan=null,clock=0,last=null,crowdOn=false,rung=false,done=false,share=1;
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
  /* the race finish: full stands, a wall of people, flags, the banner and the flag man */
  function raceDay(){const g=new T.Group(),shapes=new Geo(),take=(l,n)=>{for(let i=l.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[l[i],l[j]]=[l[j],l[i]]}return l.slice(0,n)};
    g.add(people(W.sitter(0,0),take([...far.seats],110)));const rail=[];for(let d=-110;d<45;d+=1.05)for(const s of[-1,1]){if(s>0?d<-110||Math.random()<.45:Math.random()<.3)continue;rail.push({d:d+rr(-.3,.3),o:s*(s>0?WALL-.55:WALL+.9+rr(0,.7))})}
    g.add(people(W.stander(0),take(rail,55)));
    for(let d=-120;d<=40;d+=16)for(const s of[-1,1]){const p=at(wrap(d),s*(WALL+.25),3.1),col=any(['#c8262c','#f4f3ef','#1f5fa0','#e7b93c']);rod(shapes,p,[p[0],p[1]+2.2,p[2]],.04,'#cfd3d6',4);const q=at(wrap(d+1.5),s*(WALL+.25),3.1);quad(shapes,[p[0],p[1]+1.3,p[2]],[q[0],q[1]+1.45,q[2]],[q[0],q[1]+2.05,q[2]],[p[0],p[1]+2.2,p[2]],col,1)}
    g.add(solid(shapes,false));
    g.add(sign(1024,150,(x,w,h)=>{chequer(x,w,h,32,5);x.fillStyle='#b3202a';x.fillRect(w*.17,8,w*.66,h-16);words('ARRIVÉE · FINISH','#fff',null,.62)(x,w,h)},[at(3.3,-7,7.5),at(3.3,7,7.5),at(3.3,7,9.5),at(3.3,-7,9.5)]));
    // the flag man, on a small stand by the line
    const man=new T.Group(),base=new Geo(),p=at(9,-(WALL-1.6));box(base,p[0],p[1],p[2],1.2,.6,1.2,head(0),'#c8262c');box(base,p[0],p[1]+.6,p[2],.34,.85,.24,head(0),'#1d2430');box(base,p[0],p[1]+1.45,p[2],.5,.68,.3,head(0),'#f4f3ef');ball(base,[p[0],p[1]+2.33,p[2]],[.15,.17,.15],'#d9a47e');man.add(solid(base,true));
    const pole=new T.Group(),stick=new Geo();rod(stick,[0,0,0],[0,1.5,0],.025,'#d8d4cc',5);pole.add(solid(stick,false));
    const cloth=new T.PlaneGeometry(1.35,.9,12,6),cm=new T.Mesh(cloth,new T.MeshLambertMaterial({map:LOOK.kit.paint(384,256,(x,w,h)=>chequer(x,w,h,6,4)),side:T.DoubleSide,emissive:0x333333}));cm.position.set(.69,1.05,0);cm.frustumCulled=false;pole.add(cm);
    pole.position.set(p[0],p[1]+1.95,p[2]);man.add(pole);g.add(man);flag={pole,cloth,flat:cloth.attributes.position.array.slice(),yaw:head(0)};
    return g}

  /* ---- what is far off: the dome on the next island, the casino, the city and the mountain, the big wheel, the old green bridge ---- */
  function distance(){const g=new Geo(),base=8;
    // the Biosphère: a great open ball of steel tubes
    {const o=[-189,base+28,-990],r=36,ico=new T.IcosahedronGeometry(r,2).toNonIndexed().attributes.position.array,seen=new Set();for(let i=0;i<ico.length;i+=9)for(let k=0;k<3;k++){const a=[0,1,2].map(j=>ico[i+k*3+j]+o[j]),b=[0,1,2].map(j=>ico[i+(k+1)%3*3+j]+o[j]),key=[a,b].map(p=>p.map(v=>v.toFixed(0)).join()).sort().join('|');if(seen.has(key)||Math.max(a[1],b[1])<base+2)continue;seen.add(key);rod(g,a,b,.42,'#aeb6bd',3)}
      box(g,o[0],base,o[2],18,26,18,.6,'#8d9499')}
    // the casino: white and gold floors, stacked and turned
    {for(let i=0;i<6;i++){const w=62-i*7;box(g,300,base+i*5,-131,w,3.6,w*.72,.5+i*.12,'#e9e6de');box(g,300,base+i*5+3.6,-131,w-3,1.4,w*.72-3,.5+i*.12,'#c9a24a')}for(let i=0;i<14;i++){const a=i/14*TAU;rod(g,[300+Math.cos(a)*36,base,-131+Math.sin(a)*27],[300+Math.cos(a)*20,base+36,-131+Math.sin(a)*15],.6,'#f2f0ea',4)}}
    // downtown, across the river to the west; the mountain behind it, with its cross
    for(let i=0;i<70;i++){const x=-2700-h2(i,3)*900,z=-250+h2(i,7)*1500,h=45+h2(i,11)**2*165,w=28+h2(i,13)*26;box(g,x,base,z,w,h,w*(.6+h2(i,17)*.6),h2(i,19),['#8fa3b5','#a9b4bd','#76899c','#b7b2a8','#6f7f8d'][i%5])}
    {const cx=-4500,cz=80,n=28,R0=1100,hill=(k,f)=>{const a=k/n*TAU,r=R0*f*(1+.12*Math.sin(a*3));return[cx+Math.cos(a)*r*.75,base+215*(1-f*f),cz+Math.sin(a)*r]};for(let k=0;k<n;k++)for(const[f0,f1]of[[0,.35],[.35,.7],[.7,1]])quad(g,hill(k,f0),hill(k,f1),hill(k+1,f1),hill(k+1,f0),'#4a6e45',.9+.15*h2(k,f1*9|0));
      box(g,cx,base+212,cz,6,42,6,0,'#eef1f3');box(g,cx,base+238,cz,6,6,24,0,'#eef1f3')}
    // the big wheel of the amusement park, and the Jacques Cartier bridge
    {const o=[-425,base+27,-1810],r=24;for(let i=0;i<24;i++){const a=i/24*TAU,b=(i+1)/24*TAU,p=q=>[o[0]+Math.cos(q)*r,o[1]+Math.sin(q)*r,o[2]];rod(g,p(a),p(b),.6,'#e9ecee',3);if(i%2===0){rod(g,o,p(a),.3,'#c9ced2',3);ball(g,p(a),[1.8,1.8,1.8],['#c8262c','#1f5fa0','#e7b93c'][i/2%3],6,4)}}for(const s of[-1,1])rod(g,[o[0]+s*12,base,o[2]],o,.9,'#aeb4ba',4)}
    {const A=[-1480,-1530],B=[-75,-2030],n=24,P=(f,y)=>[mix(A[0],B[0],f),base+y,mix(A[1],B[1],f)],top=f=>30+10+34*Math.max(0,1-Math.abs(f-.3)*5)+34*Math.max(0,1-Math.abs(f-.62)*5);
      for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n;rod(g,P(a,30),P(b,30),2.2,'#4f7d67',4);rod(g,P(a,top(a)),P(b,top(b)),1.1,'#5d8f77',3);rod(g,P(a,30),P(a,top(a)),.8,'#5d8f77',3);rod(g,P(a,30),P(b,top(b)),.8,'#5d8f77',3);if(i%3===0)rod(g,P(a,-4),P(a,30),3,'#b9b3a6',4)}}
    const m=solid(g,false);m.frustumCulled=false;group.add(m)}

  /* ---- groundhogs on the grass inside the walls, and geese ---- */
  function hog(){const g=new Geo(),f='#8a6238',d='#4a3320';ball(g,[0,.19,0],[.17,.19,.27],f);ball(g,[0,.36,.2],[.11,.11,.12],f);ball(g,[0,.33,.3],[.06,.05,.05],'#b08a5c');for(const s of[-1,1]){ball(g,[s*.08,.45,.18],[.03,.035,.02],d,6,3);ball(g,[s*.05,.39,.3],[.016,.016,.016],'#141414',6,3);box(g,s*.1,0,.14,.07,.1,.13,0,d);box(g,s*.11,0,-.14,.08,.08,.14,0,d)}ball(g,[0,.14,-.3],[.05,.05,.14],d,6,4);return solid(g,true)}
  function goose(){const g=new Geo(),b='#7b6248',k='#17181a';ball(g,[0,.4,0],[.17,.17,.32],b);ball(g,[0,.36,-.28],[.11,.09,.14],'#e8e4da');rod(g,[0,.45,.22],[0,.78,.36],.05,k,6);ball(g,[0,.82,.38],[.07,.065,.09],k);ball(g,[0,.81,.34],[.075,.05,.03],'#f4f2ec',6,3);box(g,0,.77,.49,.05,.04,.1,0,k);for(const s of[-1,1])rod(g,[s*.07,.27,0],[s*.07,0,.02],.018,k,4);return solid(g,true)}
  function animals(){const add=(make,d,o,cross)=>{const m=make();group.add(m);life.push({m,d,o,o0:o,cross,go:0,t:rr(0,6)})};
    for(const d of[330,640,1180,1900,2440,3050,3620,4050]){const s=Math.random()<.5?1:-1;if(inSpan(d,PITS))continue;add(hog,d+rr(-40,40),s*rr(6.9,7.8));if(Math.random()<.4)add(hog,d+rr(6,14),s*rr(6.9,7.8))}
    add(hog,rr(1300,2900),-7.4,true);for(const d of[1520,3380]){const s=turnAt(d)>0?1:-1;for(let i=0;i<5;i++)add(goose,d+i*rr(1.1,1.8),s*(7.2+rr(-.4,.6)))}}
  function beasts(dt,me){const lap=wrap(me);for(const q of life){let e=q.d-lap;e-=Math.round(e/LAP())*LAP();q.m.visible=e>-60&&e<320;if(!q.m.visible){if(e<-60){q.go=0;q.o=q.o0}continue}q.t+=dt;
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
  /* its engine, made here: two buzzing tones that climb through the gears, a hiss of air, muffled behind and far */
  let ac=null,snd=null;
  function engine(){try{if(!ac)ac=new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume().catch(()=>{});const out=ac.createGain(),low=ac.createBiquadFilter(),pan=ac.createStereoPanner?ac.createStereoPanner():ac.createGain(),mix_=ac.createGain();out.gain.value=0;low.type='lowpass';low.frequency.value=900;
      const curve=new Float32Array(256);for(let i=0;i<256;i++)curve[i]=Math.tanh((i/128-1)*3);const rough=ac.createWaveShaper();rough.curve=curve;
      const osc=[['sawtooth',1,.5],['square',.5,.28],['sawtooth',1.5,.22],['sawtooth',2.01,.2]].map(([type,k,v])=>{const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=120*k;g.gain.value=v;o.connect(g);g.connect(mix_);o.start();return{o,k}});
      const buf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate),x=buf.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1;const air=ac.createBufferSource(),ag=ac.createGain();air.buffer=buf;air.loop=true;ag.gain.value=.12;air.connect(ag);ag.connect(low);air.start();
      mix_.connect(rough);rough.connect(low);low.connect(out);out.connect(pan);pan.connect(ac.destination);
      snd={set(f,vol,side,bright){const t=ac.currentTime;for(const{o,k}of osc)o.frequency.setTargetAtTime(f*k,t,.03);out.gain.setTargetAtTime(document.hidden||!SURPRISE.loud()?0:vol,t,.08);low.frequency.setTargetAtTime(bright,t,.1);if(pan.pan)pan.pan.setTargetAtTime(clamp(side,-.8,.8),t,.08)},
        end(){out.gain.setTargetAtTime(0,ac.currentTime,.3);setTimeout(()=>{try{for(const{o}of osc)o.stop();air.stop();out.disconnect();pan.disconnect()}catch(e){}},1500)}}}catch(e){snd=null}}
  function drive(dt,me,v){if(!plan)return;if(!car){
      /* once a ride, at a moment nobody can know, somewhere in laps two to four (so never at the race finish) */
      if(!plan.done&&me>=plan.at&&me<R.len-LAP()&&v>1.5&&!SURPRISE.busy()&&!document.hidden){plan.done=true;car={g:racer(),d:me-420,v:58,t:0,o:-3.3};car.g.visible=false;group.add(car.g);engine()}return}
    car.t+=dt;const gap=car.d-me,want=gap<-30?Math.max(48,v+25):pace(car.d);car.v+=clamp(want-car.v,-22*dt,13*dt);car.d+=car.v*dt;
    const mine=APP.where().o,side=mine>0?-3.3:3.3;car.o+=clamp(side-car.o,-3*dt,3*dt);
    car.g.visible=car.d>0&&gap>-60;if(car.g.visible){const q=wrap(car.d),p=at(q,car.o),h=head(q);car.g.position.set(p[0],p[1]+.02,p[2]);car.g.rotation.set(-Math.atan(slope(q)),h,0,'YXZ');for(const w of car.g.userData.wheels)w.rotation.x+=car.v*dt/.35}
    if(snd){const gear=Math.min(7,car.v/9.5|0),rev=(car.v/9.5)%1,shift=car.v/9.5>=7?1:rev,f=150+shift*150+gear*9,dist=Math.abs(gap),doppler=gap<0?1.09:.9;
      snd.set(f*doppler,.22*clamp(1.25/(1+dist/45),0,1)*Math.min(1,car.t),(car.o-mine)/14*clamp(1-dist/60,0,1),gap<0?clamp(2600-dist*5,700,2600):clamp(5200-dist*9,900,5200))}
    if(gap>650||car.d>=R.len){dropCar()}}
  function dropCar(){if(!car)return;group&&group.remove(car.g);car.g.traverse(o=>{if(o.geometry)o.geometry.dispose()});car=null;if(snd){snd.end();snd=null}}

  /* ---- the sounds of the finish: the bell for the last lap, then the crowd. Recordings from world_samples.js ---- */
  let fanAc=null,when=0;
  function hear(k,level){if(!SURPRISE.loud()||document.hidden)return;try{if(!fanAc)fanAc=new(window.AudioContext||window.webkitAudioContext)();if(fanAc.state==='suspended')fanAc.resume().catch(()=>{});const b=SAMPLES.buf[k];if(!b)return;const s=fanAc.createBufferSource(),g=fanAc.createGain();g.gain.value=level/SAMPLES.rms[k];s.buffer=b;s.connect(g);g.connect(fanAc.destination);s.start()}catch(e){}}

  /* ---- last surprise ---- */
  let hogFlag=null;
  function mascot(){const h=hog();h.scale.setScalar(2.6);const g=new T.Group(),p=at(11,WALL-1.5),s=new Geo();rod(s,[0,0,0],[0,1.1,0],.02,'#d8d4cc',5);const m=new T.Mesh(new T.PlaneGeometry(.6,.42),new T.MeshLambertMaterial({map:LOOK.kit.paint(256,192,(x,w,hh)=>chequer(x,w,hh,5,4)),side:T.DoubleSide,emissive:0x333333}));m.position.set(.31,.9,0);const stick=new T.Group();stick.add(solid(s,false),m);stick.position.set(.45,.5,.5);
    const c=at(-20,0);h.position.set(0,0,0);g.add(h,stick);g.position.set(p[0],p[1],p[2]);g.rotation.y=Math.atan2(c[0]-p[0],c[2]-p[2]);hogFlag=stick;return g}

  /* ---- build and run ---- */
  function build(){made=R;group=new T.Group();scene.add(group);pieces=[];life=[];fans=null;flag=null;hogFlag=null;car=null;confetti=null;clock=0;last=null;crowdOn=rung=done=false;when=0;share=1;
    for(let a=0;a<LAP();a+=200)piece(a);line();pits();
    far={seats:[]};{const g=new Geo(),seats=far.seats;stand(g,STAND[0],STAND[1],-1,9,seats);stand(g,2990,3050,turnAt(3060)>0?1:-1,7,[]);stand(g,760,820,turnAt(800)>0?1:-1,6,[]);group.add(solid(g,false))}
    // a few people sunning themselves in the empty stand
    group.add(people(W.sitter(0,0),Array.from({length:7},()=>any(far.seats)).filter(Boolean)));
    distance();animals();
    plan={at:LAP()*rr(1.05,3.8),done:false}}
  function clear(){dropCar();if(group){scene.remove(group);group.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry)o.geometry.dispose()});group=null}made=null;pieces=[];life=[];fans=null;flag=null;hogFlag=null}
  function step(dt){if(!on()){if(group)clear();return}if(made!==R)build();dt=Math.min(dt||0,.1);clock+=dt;const me=st.real??st.d,v=st.v||0;
    if(last!==null&&Math.abs(me-last)>60){dropCar();rung=done=false}const before=last;last=me;
    for(const p of pieces){const s=Math.hypot(p.x-cam.position.x,p.z-cam.position.z)<KEEP+100;for(const o of p.o)o.visible=s}
    beasts(dt,me);drive(dt,me,v);
    /* the last lap: once the line is well behind, the crowd turns out */
    const final=me>R.len-LAP()+260;if(final!==crowdOn){crowdOn=final;if(final){if(!fans){fans=raceDay();fans.add(mascot());group.add(fans)}}}
    if(fans)fans.visible=crowdOn&&R.len-me<750; // further back than that the finish is out of sight
    if(before!==null&&me-before<60){const bell=R.len-LAP()+8;if(before<bell&&me>=bell&&!rung){rung=true;hear('lastlap',.09)}}
    if(!crowdOn)return;const togo=R.len-me;
    if(togo<260&&!done&&(when-=dt)<=0){when=togo<60?2.2:3.6;hear(any(['cheer1','cheer2','cheer3','cheer4']),.02+.06*(1-togo/260))}
    if(togo<12&&!done){done=true;hear('roar1',.11);hear('cheerOnce',.09);party()}
    if(flag){const{pole,cloth,flat,yaw}=flag,hot=togo<150?1:0,swing=Math.sin(clock*(hot?6:1.6))*(hot?1.05:.15);pole.rotation.set(0,yaw,swing,'YXZ');const a=cloth.attributes.position;for(let i=0;i<a.count;i++){const x=flat[i*3]+.69;a.array[i*3+2]=Math.sin(x*5-clock*9)*.12*x}a.needsUpdate=true;cloth.computeVertexNormals()}
    if(hogFlag)hogFlag.rotation.z=Math.sin(clock*7)*.6;
    if(fans&&togo<400)for(const m of fans.children)if(m.userData.run){const r=m.userData.run;for(let i=0;i<r.count;i++)r.array[i*4]+=dt*(togo<150?7:2.5);r.needsUpdate=true}
    if(confetti)fall(dt);
    /* with a full group at the line there is not room to draw everybody: fewer onlookers, never more than the picture can take */
    if(fans&&fans.visible){const t=ren.info.render.triangles;share=clamp(share+(t>338000?-.12:t<300000?.03:0),.3,1);for(const m of fans.children)if(m.userData.run)m.count=Math.round(m.userData.run.count*share)}}
  /* confetti over the line as the rider crosses it */
  function party(){const n=500,p=new Float32Array(n*3),c=new Float32Array(n*3),o=at(R.len,0),col=['#c8262c','#f4f3ef','#1f5fa0','#e7b93c','#4f9a58'].map(C);
    for(let i=0;i<n;i++){p.set([o[0]+rr(-7,7),o[1]+rr(3,11),o[2]+rr(-7,7)],i*3);const k=any(col);c.set([k.r,k.g,k.b],i*3)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3));confetti=new T.Points(g,new T.PointsMaterial({size:.14,vertexColors:true}));confetti.frustumCulled=false;fans.add(confetti)}
  function fall(dt){const a=confetti.geometry.attributes.position;for(let i=0;i<a.count;i++){if(a.array[i*3+1]>samp(R.y,R.len)+.05){a.array[i*3+1]-=dt*(.9+(i%5)*.25);a.array[i*3]+=Math.sin(clock*3+i)*dt*.6}}a.needsUpdate=true}
  return{step,clear,on,busy:()=>!!car,/* where the racing car is, so that the others can keep out of its way */lane:()=>car&&car.g.parent?{d:car.d,o:car.o}:null,/* for the tests */get car(){return car},get plan(){return plan},get fans(){return fans},get done(){return done}};
})();
