/* ---------- The Palm, Dubai: the boardwalk on the outer crescent on a late September morning. The sea, the rocks and the rail on the left;
   the patterned wall, Crescent Road, palms and the hotels on the right; Atlantis and the other landmarks as simple likenesses; the
   city in the haze across the water. Only what is round the rider is built. No names or logos. Only for the eyes: nothing slows the ride. ---------- */
const PALM=(()=>{
  const TAU=6.28318,rr=(a,b)=>a+Math.random()*(b-a),any=l=>l[Math.random()*l.length|0];
  const on=()=>!!(R&&R.palm&&R.scan);
  let group=null,made=null,live=null,towns=null,cars=[],paint=null,mats=null;
  const at=(d,o,y=0)=>{const a=clamp(d-3,0,R.len),b=clamp(d+3,0,R.len),x=samp(R.x,b)-samp(R.x,a),z=samp(R.z,b)-samp(R.z,a),l=Math.hypot(x,z)||1,q=clamp(d,0,R.len);return[samp(R.x,q)-z/l*o,samp(R.y,q)+y,samp(R.z,q)+x/l*o,Math.atan2(x,z)]};
  const H=(x,z)=>SCAN.height(x,z);
  const bridge=d=>R.palm.bridges.some(([a,b])=>d>a-4&&d<b+4);
  const xyz=p=>p.length>3?[p[0],p[1],p[2]]:p,quad=(g,a,b,c,d,col,k=1)=>g.quad(xyz(a),xyz(b),xyz(c),xyz(d),C(col),k);
  function box(g,x,y,z,w,h,d,yaw,col){const c=Math.cos(yaw),s=Math.sin(yaw),p=(u,v,e)=>[x+u*w/2*c+e*d/2*s,y+v*h,z-u*w/2*s+e*d/2*c];
    quad(g,p(-1,0,1),p(1,0,1),p(1,1,1),p(-1,1,1),col,1);quad(g,p(1,0,-1),p(-1,0,-1),p(-1,1,-1),p(1,1,-1),col,.82);quad(g,p(1,0,1),p(1,0,-1),p(1,1,-1),p(1,1,1),col,.92);quad(g,p(-1,0,-1),p(-1,0,1),p(-1,1,1),p(-1,1,-1),col,.88);quad(g,p(-1,1,1),p(1,1,1),p(1,1,-1),p(-1,1,-1),col,1.08)}
  function rod(g,a,b,r,col,n=5,r2=r){const u=V(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l=u.length();if(l<.01)return;u.normalize();const s=V(0,1,0).cross(u);if(s.lengthSq()<1e-4)s.set(1,0,0);s.normalize();const t=u.clone().cross(s);
    for(let i=0;i<n;i++){const p=i/n*TAU,q=(i+1)/n*TAU,e=(o,an,k)=>[o[0]+(s.x*Math.cos(an)+t.x*Math.sin(an))*k,o[1]+(s.y*Math.cos(an)+t.y*Math.sin(an))*k,o[2]+(s.z*Math.cos(an)+t.z*Math.sin(an))*k];quad(g,e(a,p,r),e(a,q,r),e(b,q,r2),e(b,p,r2),col,.85+.2*Math.sin(p))}}
  const solid=(g,cast)=>{const m=g.mesh(cast);m.receiveShadow=true;return m};

  /* the early sun, low in the east, and the warm haze of a September morning */
  const lowSun=()=>SUN.set(.97,.22,.1).normalize();
  const season=P=>({...P,top:'#8fa9c4',low:'#e6cfbd',sun:'#ffbd76',sky:'#d9d3d2',gnd:'#a08a72',si:1.25,hill:'#b9aaa0'});

  /* ---- the patterned wall: cream, with a lattice of raised diamonds ---- */
  function wallMat(){const map=LOOK.kit.paint(128,64,(x,w,h)=>{x.fillStyle='#e4d5bd';x.fillRect(0,0,w,h);x.fillStyle='#efe3cd';x.fillRect(0,0,w,9);x.fillStyle='#cdbb9f';x.fillRect(0,h-7,w,7);
      x.lineWidth=5;for(const[col,dy]of[['#b8a589',2],['#f7eeda',-1]]){x.strokeStyle=col;x.beginPath();for(let i=-64;i<=128;i+=32){x.moveTo(i,14+dy);x.lineTo(i+42,56+dy);x.moveTo(i+42,14+dy);x.lineTo(i,56+dy)}x.stroke()}});
    map.wrapS=T.RepeatWrapping;return new T.MeshLambertMaterial({map,side:T.DoubleSide})}
  function wall(a,b){const P=[],U=[],I=[];let n=0;for(let d=a;d<=b+.01;d+=4){const p=at(Math.min(d,b),3.45),i=P.length/3;P.push(p[0],p[1]-.1,p[2],p[0],p[1]+.95,p[2]);U.push(d/2.4,0,d/2.4,1);if(n++)I.push(i-2,i,i+1,i-2,i+1,i-1)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();const m=new T.Mesh(g,mats.wall);m.receiveShadow=true;return m}

  /* ---- palms: grown date palms, and newly planted ones with their fronds tied up ---- */
  function palmGeo(tied){const g=new Geo(),h=tied?5.2:7.5;rod(g,[0,0,0],[.12,h,0],.24,'#8a735a',6,.17);
    for(let k=1;k<6;k++)rod(g,[.02*k,k*h/6,0],[.02*k,k*h/6+.12,0],.27-.012*k,'#75604b',6);
    if(tied){rod(g,[.12,h,0],[.14,h+.9,0],.2,'#b9a06a',6,.34);for(let i=0;i<6;i++){const a=i/6*TAU;quad(g,[.12,h+.8,0],[.12+Math.cos(a)*.34,h+1.5,Math.sin(a)*.34],[.12+Math.cos(a)*.12,h+2.7,Math.sin(a)*.12],[.12+Math.cos(a+1)*.3,h+1.5,Math.sin(a+1)*.3],i%2?'#68823f':'#7d9448',1)}}
    else for(let i=0;i<11;i++){const a=i/11*TAU,c=Math.cos(a),s=Math.sin(a),up=i%2?1.25:.65,m=[.12+c*1.5,h+up,s*1.5],e=[.12+c*3.1,h+up-1.35,s*3.1],col=i%3?'#5c7a38':'#708a42';
      quad(g,[.12,h,0],[m[0]-s*.45,m[1]-.1,m[2]+c*.45],[m[0],m[1]+.12,m[2]],[m[0]+s*.45,m[1]-.1,m[2]-c*.45],col,1.05);quad(g,[m[0]-s*.45,m[1]-.1,m[2]+c*.45],e,[m[0]+s*.45,m[1]-.1,m[2]-c*.45],[m[0],m[1]+.12,m[2]],col,.9)}
    return solid(g,false).geometry}
  const mx=new T.Matrix4(),qt=new T.Quaternion(),UP=new T.Vector3(0,1,0),sc=new T.Vector3(),ps=new T.Vector3();
  const put=(m,i,p,yaw,s)=>m.setMatrixAt(i,mx.compose(ps.set(p[0],p[1],p[2]),qt.setFromAxisAngle(UP,yaw),sc.set(s,s,s)));

  /* ---- the street lamp: a tall grey pole with two curved wings, and a plain banner ---- */
  function lamp(g,p,yaw,banner){const k='#8d9398',c=Math.cos(yaw),s=Math.sin(yaw),P=(u,y)=>[p[0]+u*c,p[1]+y,p[2]-u*s];rod(g,p,[p[0],p[1]+9,p[2]],.13,k,6,.09);
    for(const w of[-1,1]){let a=P(0,8.4);for(const[u,y]of[[.5,9.1],[1.2,9.55],[2,9.7]]){const b=P(w*u,y);rod(g,a,b,.07,k,4,.05);a=b}quad(g,P(w*1.5,9.62),P(w*2.35,9.8),P(w*2.35,9.66),P(w*1.5,9.48),'#6c7276')}
    if(banner){const col=any(['#2f5f96','#8a3352','#c9852f']);quad(g,P(.16,4.3),P(1.15,4.3),P(1.15,6.9),P(.16,6.9),col,1);quad(g,P(.3,4.9),P(1,4.9),P(1,5.8),P(.3,5.8),'#e6d9c4',1.02)}}

  const LEN=200;
  function piece(k){const a=k*LEN,b=Math.min(R.len,a+LEN),g=new Geo(),cast=new Geo(),meshes=[],grid=(d,o)=>{const p=at(d,o);p[1]=H(p[0],p[2]);return p};
    const ro=d=>R.palm.ro[clamp(d/20|0,0,R.palm.ro.length-1)];
    // the deck: reddish planks across the way
    for(let d=a,i=Math.round(a/.5);d<b-.01;d+=.5,i++){if(bridge(d))continue;const e=Math.min(b,d+.47),h=Math.abs(Math.sin(i*12.9898)*43758.5)%1;
      quad(g,at(d,-3.05,.035),at(e,-3.05,.035),at(e,3.05,.035),at(d,3.05,.035),['#a5675a','#9c5f54','#ad6e60','#a06457'][h*4|0])}
    for(let d=a;d<b-.01;d+=4){const e=Math.min(b,d+4),br=bridge(d);
      if(br){ // on the road over the water: kerbs painted yellow and black, a pavement and a dark rail on both sides
        for(const s of[-1,1]){for(let j=0;j<4;j++)quad(g,at(d+j,s*3.05,.18),at(d+j+1,s*3.05,.18),at(d+j+1,s*3.35,.18),at(d+j,s*3.35,.18),j%2?'#1d1d1f':'#e8b820');
          quad(g,at(d,s*3.35,.14),at(e,s*3.35,.14),at(e,s*5,.14),at(d,s*5,.14),'#8f6a62');quad(g,at(d,s*5,-.6),at(e,s*5,-.6),at(e,s*5,.14),at(d,s*5,.14),'#b9b2a6',.8);
          for(const y of[.55,1.15])rod(cast,at(d,s*4.9,y),at(e,s*4.9,y),.04,'#3c4043',3);for(let j=0;j<4;j+=.5)rod(cast,at(d+j,s*4.9,.14),at(d+j,s*4.9,1.15),.015,'#3c4043',3)}
        if(d%32<4)for(const s of[-1,1]){const p=at(d,s*3.4);box(g,p[0],-2.6,p[2],1.4,p[1]+1.9,1.4,p[3],'#a7a095')}
        continue}
      // the sea side: a low wall, pale posts and rails, then the rocks down to the water
      quad(g,at(d,-3.5,-.1),at(e,-3.5,-.1),at(e,-3.5,.32),at(d,-3.5,.32),'#d9d2c2');quad(g,at(d,-3.5,.32),at(e,-3.5,.32),at(e,-3.15,.32),at(d,-3.15,.32),'#e8e2d4');
      rod(cast,at(d,-3.33,1.12),at(e,-3.33,1.12),.055,'#ddd8cc',5);rod(cast,at(d,-3.33,.72),at(e,-3.33,.72),.025,'#d2cdc2',3);
      for(let j=0;j<4;j+=2)rod(cast,at(d+j,-3.33,.3),at(d+j,-3.33,1.12),.04,'#d2cdc2',4);
      for(let i=0;i<9;i++){const o=-rr(3.9,9.5),p=at(d+rr(0,4),o),y=.75-(-o-3.9)*.43,r=rr(.5,1.05),t=rr(0,TAU),col=any(['#8b8378','#a0978a','#746d64','#b0a594','#675f57']);
        const q=[0,1,2,3].map(j=>[p[0]+Math.cos(t+j*1.57)*r*rr(.7,1.2),y-.35+rr(-.15,.15),p[2]+Math.sin(t+j*1.57)*r*rr(.7,1.2)]),top=[p[0]+rr(-.2,.2),y+r*.55,p[2]+rr(-.2,.2)];
        for(let j=0;j<4;j++)g.tri(...q[j],...q[(j+1)%4],...top,C(col),.7+.15*j)}
      quad(g,at(d,-3.5,0),at(e,-3.5,0),at(e,-7.5,-2),at(d,-7.5,-2),'#6f675d',.9);
      // the road side: the top of the patterned wall, and a strip of paving behind it
      quad(g,at(d,3.3,.95),at(e,3.3,.95),at(e,3.6,.95),at(d,3.6,.95),'#f1e6d0',1.05);
      const r=ro(d);if(r>9){quad(g,grid(d,3.7).map((v,i)=>i===1?v+.06:v),grid(e,3.7).map((v,i)=>i===1?v+.06:v),grid(e,5.6).map((v,i)=>i===1?v+.06:v),grid(d,5.6).map((v,i)=>i===1?v+.06:v),'#b9a48e')}
      // a clipped hedge, and the black and white posts along the road's edge
      if(r>11&&d%28<20){const p=grid(d+2,6.4);box(g,p[0],p[1],p[2],.8,.65,4,p[3],'#4d6b34')}
      if(r>8){const p=grid(d,r-4.2);rod(g,p,[p[0],p[1]+.75,p[2]],.07,'#202124',5);rod(g,[p[0],p[1]+.5,p[2]],[p[0],p[1]+.62,p[2]],.076,'#f0efe8',5)}}
    // lamps, grown and newly planted palms along the road
    for(let d=Math.ceil(a/36)*36+8;d<b;d+=36){if(bridge(d))continue;const r=ro(d),p=grid(d,r>11?r-5:6);lamp(cast,p,p[3],(d/36|0)%2===0)}
    // a bench and a bin, and now and then a small kiosk
    for(let d=Math.ceil(a/240)*240+110;d<b;d+=240){if(bridge(d)||ro(d)<10)continue;const p=grid(d,4.8),w=p[3];box(g,p[0],p[1]+.35,p[2],.55,.09,2,w,'#8c6a48');box(g,p[0],p[1],p[2],.4,.35,1.7,w,'#5d6063');const q=grid(d+2,4.8);rod(g,q,[q[0],q[1]+.9,q[2]],.28,'#54585c',8)}
    for(let d=Math.ceil(a/900)*900+430;d<b;d+=900){if(bridge(d)||ro(d)<14)continue;const p=grid(d,7.6),w=p[3];box(g,p[0],p[1],p[2],2.2,2.3,3.4,w,'#e9e1d2');box(g,p[0],p[1]+2.3,p[2],3.2,.18,4.4,w,'#b5533f');box(g,p[0]-Math.cos(w)*1.15,p[1]+1,p[2]+Math.sin(w)*1.15,.08,.9,2.4,w,'#3c4a52')}
    meshes.push(solid(g,false),solid(cast,true));if(!bridge(a+LEN/2)||!bridge(a))meshes.push(wallParts(a,b));
    const grown=[],tied=[];for(let d=Math.ceil(a/13)*13;d<b;d+=13){if(bridge(d))continue;const r=ro(d);if(r<10)continue;const i=d/13|0,p=grid(d,Math.max(7.6,r-6.5));p[1]-=.1;(i%5<2?tied:grown).push([p,i*2.4,.85+(i%3)*.12])}
    const G=R.palm.garden;for(let i=0;i<G.length;i+=2){const x=G[i],z=G[i+1];if(nearPiece(x,z)!==k)continue;const h=Math.abs(Math.sin(x*12.9+z*78.2)*43758.5)%1;grown.push([[x,H(x,z)-.1,z],h*TAU,.7+h*.55])}
    for(const[list,geo]of[[grown,mats.grown],[tied,mats.tied]]){if(!list.length)continue;const m=new T.InstancedMesh(geo,mats.leaf,list.length);list.forEach(([p,yaw,s],i)=>put(m,i,p,yaw,s));m.castShadow=true;m.frustumCulled=false;meshes.push(m)}
    for(const m of meshes)group.add(m);return meshes}
  function wallParts(a,b){const G=new T.Group();let s=null;for(let d=a;d<=b+.01;d+=4){const br=d>=b||bridge(d);if(s===null&&!br)s=d;else if(s!==null&&br){if(Math.min(d,b)-s>1)G.add(wall(s,Math.min(d,b)));s=null}}return G}
  let spots=null;const nearPiece=(x,z)=>{let m=1e9,k=0;for(let i=0;i<spots.length;i++){const q=Math.hypot(spots[i][0]-x,spots[i][1]-z);if(q<m){m=q;k=i}}return k};

  /* ---- Crescent Road and the other roads ---- */
  function roads(){const g=new Geo();for(const[big,...xy]of R.palm.roads){const w=big?3.9:2.3;for(let i=0;i+3<xy.length;i+=2){const ax=xy[i],az=xy[i+1],bx=xy[i+2],bz=xy[i+3],l=Math.hypot(bx-ax,bz-az)||1,ux=-(bz-az)/l,uz=(bx-ax)/l,ay=H(ax,az)+.08+big*.02,by=H(bx,bz)+.08+big*.02;
        if(ay<0||by<0)continue; // over water: the bridge deck is the road itself
        quad(g,[ax-ux*w,ay,az-uz*w],[bx-ux*w,by,bz-uz*w],[bx+ux*w,by,bz+uz*w],[ax+ux*w,ay,az+uz*w],'#55545a');
        if(!big)continue;for(const o of[-w,w])quad(g,[ax+ux*(o-.12),ay+.07,az+uz*(o-.12)],[bx+ux*(o-.12),by+.07,bz+uz*(o-.12)],[bx+ux*(o+.12),by+.07,bz+uz*(o+.12)],[ax+ux*(o+.12),ay+.07,az+uz*(o+.12)],'#cfc8bb');
        if(i%4<2)quad(g,[ax-ux*.07,ay+.02,az-uz*.07],[ax*.5+bx*.5-ux*.07,(ay+by)/2+.02,az*.5+bz*.5-uz*.07],[ax*.5+bx*.5+ux*.07,(ay+by)/2+.02,az*.5+bz*.5+uz*.07],[ax+ux*.07,ay+.02,az+uz*.07],'#e8e6de')}}
    group.add(solid(g,false))}

  /* ---- the buildings at their mapped places; windows drawn by the shader. Low ones get a pitched tile roof ---- */
  function blocks(list){const P=[],Col=[],Win=[];
    const tri=(a,b,c,col,k,wa,wb,wc)=>{P.push(...a,...b,...c);for(let i=0;i<3;i++)Col.push(col.r*k,col.g*k,col.b*k);Win.push(...wa,...wb,...wc)};
    for(const[h,lo,hex,glass,roof,...xy]of list){const n=xy.length/2,pts=[];for(let i=0;i<n;i++)pts.push([xy[i*2],xy[i*2+1]]);
      const ground=Math.max(0,H(pts[0][0],pts[0][1]))-.4,y0=ground+lo,y1=ground+h,col=C('#'+hex.toString(16).padStart(6,'0')),top=roof?C('#'+roof.toString(16).padStart(6,'0')):col,kind=glass?2:1,none=[0,0,0];let u=0;
      for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],len=Math.hypot(b[0]-a[0],b[1]-a[1]),light=.84+.24*Math.abs(b[1]-a[1])/(len||1),A=[a[0],y0,a[1]],B=[b[0],y0,b[1]],D=[a[0],y1,a[1]],E=[b[0],y1,b[1]];
        tri(A,B,E,col,light,[u,lo,kind],[u+len,lo,kind],[u+len,y1-ground,kind]);tri(A,E,D,col,light,[u,lo,kind],[u+len,y1-ground,kind],[u,y1-ground,kind]);u+=len}
      for(const f of T.ShapeUtils.triangulateShape(pts.map(p=>new T.Vector2(p[0],p[1])),[])){const[a,b,c]=f.map(i=>[pts[i][0],y1,pts[i][1]]);tri(a,b,c,top,.8,none,none,none)}
      if(n===4&&roof&&h<19){const cx=(pts[0][0]+pts[2][0])/2,cz=(pts[0][1]+pts[2][1])/2,tip=[cx,y1+2,cz];for(let i=0;i<4;i++){const a=pts[i],b=pts[(i+1)%4];tri([a[0],y1,a[1]],[b[0],y1,b[1]],tip,top,.8+.1*i,none,none,none)}}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(Col,3));g.setAttribute('win',new T.Float32BufferAttribute(Win,3));g.computeVertexNormals();g.computeBoundingSphere();
    const m=new T.Mesh(g,paint);m.matrixAutoUpdate=false;return m}
  function city(){const tiles=new Map(),high=[];for(const r of R.palm.blocks){if(r[0]>=55){high.push(r);continue}const k=Math.floor(r[5]/300)+','+Math.floor(r[6]/300);let t=tiles.get(k);if(!t)tiles.set(k,t={x:(Math.floor(r[5]/300)+.5)*300,z:(Math.floor(r[6]/300)+.5)*300,list:[],m:null});t.list.push(r)}
    towns=[...tiles.values()];if(high.length)group.add(blocks(high))}

  /* ---- Atlantis: two pink towers joined high up, a pointed arch between them, and wings stepping down on each side ---- */
  function atlantis(){const[x,z]=R.palm.marks.atlantis,g=new Geo(),y=1,pink='#f3b5a0',pale='#fbd9c8',deep='#dc9482',teal='#6fa3a6',win='#8f6a70';
    const yaw=Math.atan2(.63,.78),c=Math.cos(yaw),s=Math.sin(yaw),P=(u,v,e)=>[x+u*c+e*s,y+v,z-u*s+e*c];  // u along the front, e out to the sea
    const slab=(u,e,w,d,v0,v1,col=pink)=>{const p=P(u,v0,e);box(g,p[0],p[1],p[2],w,v1-v0,d,yaw,col);
      for(let v=v0+4;v<v1-3;v+=3.6)for(const side of[-1,1])quad(g,P(u-w/2+1.5,v,e+side*(d/2+.06)),P(u+w/2-1.5,v,e+side*(d/2+.06)),P(u+w/2-1.5,v+1.7,e+side*(d/2+.06)),P(u-w/2+1.5,v+1.7,e+side*(d/2+.06)),win,1);
      for(let q=-w/2+3;q<w/2-2;q+=5)for(const side of[-1,1])quad(g,P(u+q,v0+3,e+side*(d/2+.14)),P(u+q+1.1,v0+3,e+side*(d/2+.14)),P(u+q+1.1,v1-2,e+side*(d/2+.14)),P(u+q,v1-2,e+side*(d/2+.14)),pale,1);
      const t=P(u,v1,e);box(g,t[0],t[1],t[2],w+1.6,1.2,d+1.6,yaw,pale)};
    const turret=(u,v,e,r,h)=>{rod(g,P(u,v,e),P(u,v+h,e),r,pale,8);rod(g,P(u,v+h,e),P(u,v+h+r*1.5,e),r*1.25,deep,8,r*.35);rod(g,P(u,v+h+r*1.5,e),P(u,v+h+r*2.8,e),r*.35,teal,6,.05)};
    for(const m of[-1,1]){slab(m*30,0,30,30,0,80);for(const du of[-13,13])for(const de of[-13,13])turret(m*30+du,80,de,3,7);turret(m*30,81,0,6,6);
      slab(m*62,4,34,28,0,62);slab(m*96,10,34,27,0,50,'#eeae9a');slab(m*128,18,32,26,0,40);slab(m*152,27,20,30,0,50,pale);
      for(const u of[62,96,128])for(const du of[-15,15])turret(m*u+du,u===62?62:u===96?50:40,u===62?4:u===96?10:18,2,3.5);turret(m*152,50,27,6,5)}
    slab(0,0,32,24,54,72,pale);slab(0,0,18,20,72,80);turret(0,81,0,5,7);
    // the arch: curving in from both towers to a point under the bridge
    const N=10;for(const m of[-1,1])for(let i=0;i<N;i++){const f=j=>{const q=j/N;return[m*15*(1-q*q),32+22*Math.sin(q*Math.PI/2)]},[u0,v0]=f(i),[u1,v1]=f(i+1);
      for(const e of[-12,12])quad(g,P(u0,v0,e),P(u1,v1,e),P(m*15,v1,e),P(m*15,v0,e),pink,1);quad(g,P(u0,v0,-12),P(u1,v1,-12),P(u1,v1,12),P(u0,v0,12),deep,.9)}
    slab(0,6,190,40,0,13,pale);for(let u=-90;u<=90;u+=15)turret(u,13,24,1.6,2);
    const m=solid(g,false);group.add(m)}

  /* ---- across the water: the sail-shaped hotel, the tallest tower, the great wheel, the Palm's own tower and the skyline ---- */
  function far(){const g=new Geo(),M=R.palm.marks;
    {const[x,z]=M.burj,yaw=-.6,c=Math.cos(yaw),s=Math.sin(yaw),P=(u,v,e=0)=>[x+u*c+e*s,v,z-u*s+e*c],N=16,f=i=>{const q=i/N;return[-22+60*Math.sin(Math.min(1,q*1.08)*Math.PI*.62)*(1-q*q*.75),q*280]};
      for(let i=0;i<N;i++){const[a,h0]=f(i),[b,h1]=f(i+1);for(const e of[-14,14])quad(g,P(-22,h0,e*(1-i/N*.7)),P(a,h0,e*(1-i/N*.7)),P(b,h1,e*(1-(i+1)/N*.7)),P(-22,h1,e*(1-(i+1)/N*.7)),'#eef0f2',1);quad(g,P(a,h0,14*(1-i/N*.7)),P(a,h0,-14*(1-i/N*.7)),P(b,h1,-14*(1-(i+1)/N*.7)),P(b,h1,14*(1-(i+1)/N*.7)),'#dde3ea',.95)}
      rod(g,P(-24,0),P(-24,321),3.5,'#e9ecef',6,.6);box(g,...P(6,212),46,6,18,yaw,'#d9dde2')}
    {const[x,z]=M.wheel,r=125,cy=140,ux=.94,uz=.34,P=a=>[x+Math.cos(a)*r*ux,cy+Math.sin(a)*r,z+Math.cos(a)*r*uz];for(let i=0;i<48;i++){const a=i/48*TAU,b=(i+1)/48*TAU;rod(g,P(a),P(b),2.6,'#e4e7ea',4);if(i%2===0)rod(g,[x,cy,z],P(a),.6,'#d5d9dd',3)}for(const w of[-1,1])rod(g,[x+w*55*ux,0,z+w*55*uz],[x,cy,z],5,'#e4e7ea',6,3)}
    {const[x,z]=M.ptower;box(g,x,1,z,42,222,30,.9,'#aebfca');box(g,x,223,z,32,9,24,.9,'#c9d3da');for(let v=12;v<220;v+=9)box(g,x,v,z,43,1.6,31,.9,'#dfe5e8')}
    for(const[h,x,z,w,d,yaw]of R.palm.sky){const col=any(['#a8b4bf','#b9bfc4','#9fadbb','#c4bfb6','#b2bcc2']);box(g,x,0,z,w,h*.94,d,-yaw,col);box(g,x,h*.94,z,w*.6,h*.06,d*.6,-yaw,col)}
    const m=g.mesh(false);group.add(m);
    // the tallest tower, far beyond the haze: only a faint outline, as if it could just be made out
    {const k=new Geo(),[x,z]=M.khalifa;let v=0;for(const[r,h]of[[55,150],[45,130],[36,110],[27,100],[20,90],[14,90],[9,90],[5,68]]){rod(k,[x,v,z],[x,v+h,z],r,'#ffffff',6,r*.8);v+=h}
      const t=k.mesh(false);t.material=new T.MeshBasicMaterial({color:'#6f6a7c',transparent:true,opacity:.26,fog:false,depthWrite:false});group.add(t)}}

  /* ---- a few cars and taxis on Crescent Road ---- */
  function traffic(){cars=[];for(let i=0;i<10;i++){const g=new Geo(),taxi=i%3===0,body=taxi?'#f0efe9':any(['#f2f2ee','#1e2226','#8f969c','#f2f2ee','#6d7278']),roof=taxi?any(['#b8322c','#2f7d46','#d99a1e','#d9668c','#6d4a9c']):body;
      box(g,0,.35,0,1.9,.7,4.6,0,body);box(g,0,1.05,-.25,1.75,.6,2.5,0,'#2c3a46');box(g,0,1.65,-.25,1.78,.1,2.4,0,roof);for(const x of[-.88,.88])for(const z of[-1.45,1.45])rod(g,[x-.12,.38,z],[x+.12,.38,z],.38,'#191a1c',8);
      const m=solid(g,false);m.visible=false;group.add(m);cars.push({m,s:-1e9,v:rr(10,15),dir:i%2?1:-1})}}
  function drive(dt){const me=st.real??st.d,ro=R.palm.ro;for(const c of cars){if(Math.abs(c.s-me)>420){c.s=c.s<-1e8?me+rr(-300,300):me+(c.s<me?1:-1)*rr(260,400)}c.s+=c.v*c.dir*dt;
      const r=c.s>=0&&c.s<R.len?ro[clamp(c.s/20|0,0,ro.length-1)]:0;c.m.visible=r>9&&!bridge(c.s);if(!c.m.visible)continue;c.at=r+(c.dir>0?1:5);const p=at(c.s,c.at);c.m.position.set(p[0],H(p[0],p[2])+.1,p[2]);c.m.rotation.y=p[3]+(c.dir>0?0:Math.PI)}}

  function clear(){if(group){scene.remove(group);group.traverse(o=>{if(o.geometry)o.geometry.dispose()});group=null}made=null;live=null;towns=null;cars=[]}
  function build(){clear();made=R;group=new T.Group();scene.add(group);paint=PARK.paint();
    mats=mats||{wall:wallMat(),leaf:new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})};mats.grown=palmGeo(false);mats.tied=palmGeo(true);
    spots=[];for(let k=0;k*LEN<R.len;k++){const d=Math.min(R.len,k*LEN+LEN/2);spots.push([samp(R.x,d),samp(R.z,d)])}
    live=new Map();city();roads();atlantis();far();traffic()}
  function reach(all){const x=cam.position.x,z=cam.position.z;let built=0;
    for(let k=0;k<spots.length;k++){const d=Math.hypot(spots[k][0]-x,spots[k][1]-z),q=live.get(k);
      if(!q&&d<420&&(all||built<1)){live.set(k,piece(k));built++}else if(q&&d>600){for(const m of q){group.remove(m);m.traverse(o=>{if(o.geometry&&o.geometry!==mats.grown&&o.geometry!==mats.tied)o.geometry.dispose()})}live.delete(k)}}
    for(const t of towns){const d=Math.hypot(t.x-x,t.z-z);if(!t.m&&d<900&&(all||built<2)){t.m=blocks(t.list);group.add(t.m);built++}else if(t.m&&d>1150){group.remove(t.m);t.m.geometry.dispose();t.m=null}}}
  /* the light of that morning, held every picture: a peach haze low down, the far shore fading into it */
  const LOW=C('#e4cbb8'),TOP=C('#93abc6'),GLOW=C('#ffb56a'),SUNC=C('#ffc993'),FOG=C('#dcc8b9');
  function air(){lowSun();const u=sky.material.uniforms;u.a.value.copy(TOP);u.b.value.copy(LOW);u.s.value.copy(SUN);u.g.value.copy(GLOW);u.fl.value.copy(LOW);u.fo.value=0;scene.fog.color.copy(FOG);scene.fog.near=60;scene.fog.far=8200;sun.color.copy(SUNC)}
  function step(dt){if(!on()){if(group)clear();return}const first=made!==R;if(first)build();air();drive(dt||0);reach(first)}
  return{step,sun:lowSun,season,on,heard:()=>cars.filter(c=>c.m.visible&&Math.abs(c.s-(st.real??st.d))<90)}})();
