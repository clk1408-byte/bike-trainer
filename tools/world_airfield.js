/* ---------- What is to be seen past the far turning place of the parkway: the Canada Aviation and Space Museum and the airfield behind it,
   the parkway's own bridge over Aviation Parkway, and old biplanes flying the circuit. Only for the eyes.
   Places and heights are measured (OpenStreetMap, the 1 m laser scan of Natural Resources Canada), in the scan's metres: x east, z south.
   Colours, windows and everything that flies are guesses. ---------- */
const AIRFIELD=(()=>{
  const DATA={"parts":[{"k":"hall","y":57.5,"p":[[-4893.3,-246.3,18.1],[-5003.6,-50.0,16.3],[-5058.0,-211.5,8.8]]},{"k":"store","y":59.0,"p":[[-4909.2,-93.2,20.5],[-4856.6,-64.5,19.0],[-4921.5,51.4,13.4],[-4970.3,15.5,15.2]]},{"k":"annex","y":58.0,"p":[[-5062.7,-112.7,10.9],[-5071.9,-96.2,10.9],[-5050.1,-84.4,10.9],[-5040.7,-100.8,10.9]]},{"k":"shed","y":57.4,"p":[[-5170.4,-180.9,5.4],[-5203.7,-174.7,5.4],[-5200.4,-157.1,5.4],[-5167.1,-163.4,5.4]]},{"k":"annex","y":57.5,"p":[[-5056.9,-200.5,8.8],[-5052.6,-177.1,8.8],[-5095.2,-170.6,8.8],[-5094.3,-165.6,8.8],[-5132.6,-158.3,8.8],[-5137.6,-185.3,8.8],[-5099.3,-192.5,8.8],[-5098.6,-188.5,8.8],[-5095.3,-189.2,8.8],[-5096.1,-193.2,8.8]]},{"k":"club","y":54.8,"p":[[-5094.8,-526.2,4.0],[-5091.3,-511.2,4.0],[-5111.2,-506.5,4.0],[-5114.8,-521.4,4.0]]},{"k":"shed","y":54.0,"p":[[-4971.7,-541.9,6.0],[-4969.7,-532.9,6.0],[-4981.7,-530.2,6.0],[-4983.7,-539.2,6.0]]},{"k":"shed","y":55.2,"p":[[-5177.6,-503.4,7.0],[-5172.9,-479.3,7.0],[-5197.9,-474.4,7.0],[-5202.6,-498.4,7.0]]},{"k":"annex","y":58.0,"p":[[-5030.0,-117.0,2.9],[-5064.0,-128.0,4.1],[-5078.0,-99.0,9.4],[-5050.0,-80.0,11.3]]}],"pave":[[[-4821.9,-96.4],[-4785.8,-76.5],[-4835.6,13.8],[-4872.2,-6.4]],[[-5134.9,-517.4],[-5098.0,-526.7],[-5095.4,-515.0],[-4702.6,-604.4],[-4680.2,-605.4],[-4642.4,-595.2],[-4584.2,-553.8],[-4616.3,-549.0],[-4643.7,-570.1],[-4657.5,-575.4],[-4682.0,-532.7],[-4738.0,-522.2],[-4716.4,-564.3],[-4719.7,-575.5],[-4731.9,-582.5],[-4895.7,-542.8],[-4890.0,-519.4],[-5108.7,-478.2],[-5110.4,-457.1],[-5120.3,-454.9],[-5118.3,-473.3],[-5126.1,-480.4]],[[-4961.5,-32.5],[-4806.8,-312.5],[-4863.8,-301.4],[-4995.5,-66.1],[-4968.7,-50.4]]],"lines":[[23,[[-5385.3,-264.3],[-4516.1,-427.4]]],[9,[[-5528.5,-364.6],[-4593.9,-539.7],[-4579.7,-535.8],[-4494.1,-469.6],[-4489.3,-458.2],[-4492.7,-441.4],[-4501.2,-432.8],[-4516.1,-427.4]]],[9,[[-5306.3,-406.3],[-5287.5,-303.8],[-5275.2,-290.9],[-5257.8,-287.6]]],[9,[[-4984.6,-466.7],[-4994.8,-510.8],[-5001.7,-513.2],[-5109.8,-487.7],[-5113.2,-481.0],[-5115.9,-442.1]]],[9,[[-4797.2,-374.2],[-4725.5,-501.8]]],[9,[[-4832.9,-310.7],[-4797.2,-374.2]]],[9,[[-4804.1,-361.8],[-4796.6,-368.8],[-4779.5,-377.6]]],[9,[[-4807.6,-355.5],[-4807.9,-360.5],[-4812.6,-366.0],[-4827.6,-368.6]]],[9,[[-4767.5,-379.9],[-4775.8,-382.4],[-4779.5,-386.1],[-4783.4,-398.7]]],[9,[[-4827.6,-368.6],[-4810.7,-375.6],[-4785.1,-395.7]]],[9,[[-4707.1,-534.6],[-4693.3,-559.1]]],[9,[[-4725.5,-501.8],[-4713.5,-513.3],[-4699.1,-520.3]]],[9,[[-4743.1,-512.1],[-4721.2,-520.3],[-4707.1,-534.6]]],[9,[[-5005.3,-462.8],[-4994.0,-470.7],[-4987.8,-482.1]]],[9,[[-5302.4,-383.8],[-5299.0,-399.1],[-5292.3,-406.5],[-5284.7,-410.4]]],[9,[[-5328.6,-402.2],[-5311.8,-397.2],[-5302.4,-383.8]]]],"planes":[[-4834.7,-683.8,43.4],[-4846.6,-681.9,43.1],[-4943.8,-679.9,41.8],[-5078.9,-659.2,42.0],[-5142.5,-641.2,41.5],[-4897.3,-644.9,46.2],[-4756.3,-573.6,53.0],[-4811.7,-560.2,53.1],[-5130.1,-557.6,54.3],[-4826.0,-556.7,53.3],[-4915.4,-553.5,53.6],[-4922.6,-551.0,53.5],[-4854.6,-550.6,53.4],[-4730.0,-547.2,53.1],[-4956.4,-545.9,53.8],[-4867.3,-546.6,53.5],[-4944.6,-543.2,53.8],[-5113.8,-543.3,54.7],[-4961.1,-539.6,53.9],[-4893.3,-534.0,53.6],[-4735.4,-533.9,53.3],[-5015.6,-526.3,54.4],[-4751.1,-526.7,53.3],[-5032.3,-522.0,54.5],[-4779.2,-520.5,53.4],[-4916.5,-519.5,53.8],[-5136.5,-516.4,55.1],[-4928.7,-515.7,53.9],[-4806.6,-514.9,53.5],[-5082.7,-513.5,54.7],[-5071.8,-513.2,54.6],[-4969.1,-508.3,54.2],[-4849.3,-506.8,54.0],[-4874.1,-502.3,54.1],[-4903.2,-496.9,54.2],[-5116.1,-494.8,54.7],[-4965.3,-495.3,54.4],[-4931.9,-491.6,54.4],[-5035.5,-491.9,54.7],[-5048.9,-489.6,54.7],[-5140.9,-487.4,54.8],[-5157.5,-485.0,54.9],[-5062.7,-486.4,54.7],[-5019.6,-481.3,54.7],[-5085.9,-474.9,55.1],[-5037.5,-471.6,54.8],[-5168.3,-471.7,55.0],[-5051.4,-468.6,54.9],[-5065.4,-466.5,54.8],[-5194.6,-466.0,55.1],[-5182.4,-464.8,55.1],[-5079.4,-463.5,54.9],[-5167.2,-461.1,55.0],[-5132.6,-454.5,55.0],[-5145.5,-450.0,55.0],[-5192.9,-444.3,54.9],[-4757.7,-444.1,54.1],[-5222.8,-437.1,55.1],[-5265.0,-427.9,55.2],[-5296.1,-422.6,55.1],[-5164.1,-418.5,55.1],[-5178.8,-416.2,55.1]]};
  const NEAR=2600,AT=[-4900,-250];let group=null,fliers=[],time=0,made=null;
  /* this ride only: it is the one with the summer weekend on it */
  const on=()=>!!(R&&R.weekend&&R.fine&&R.fine.length>1);
  const TAU=6.28318,Vn=(x,y,z)=>new T.Vector3(x,y,z);
  function put(g,geo,col,k=1){const q=geo.index?geo.toNonIndexed():geo,a=q.attributes.position.array;for(let i=0;i<a.length;i+=9)g.tri(a[i],a[i+1],a[i+2],a[i+3],a[i+4],a[i+5],a[i+6],a[i+7],a[i+8],col,k)}
  const slab=(g,w,h,d,x,y,z,col,ry=0)=>put(g,new T.BoxGeometry(w,h,d).rotateY(ry).translate(x,y,z),col);
  const tube=(g,r1,r2,len,x,y,z,col,ry=0,n=8)=>put(g,new T.CylinderGeometry(r2,r1,len,n).rotateX(Math.PI/2).rotateY(ry).translate(x,y,z),col);
  /* the laser counts a roof as tree tops: no woods and no trees are drawn on these buildings. 8 m round them, the step of the canopy grid */
  const RINGS=DATA.parts.map(b=>{const x=b.p.map(q=>q[0]),z=b.p.map(q=>q[1]);return{p:b.p,x0:Math.min(...x)-8,x1:Math.max(...x)+8,z0:Math.min(...z)-8,z1:Math.max(...z)+8}});
  function covers(x,z){if(x>-4840||x<-5220||z>60||z<-560||!on())return false;
    return RINGS.some(r=>{if(x<r.x0||x>r.x1||z<r.z0||z>r.z1)return false;let inside=false;const p=r.p;for(let i=0,j=p.length-1;i<p.length;j=i++){const[ax,az]=p[i],[bx,bz]=p[j];if(az>z!==bz>z&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
      const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(x-ax-dx*t,z-az-dz*t)<8)return true}return inside})}
  /* ---- the buildings: walls up to the roof as the laser saw it, corner by corner ---- */
  const LOOKS={hall:['#dde1e3','#eef1f2'],store:['#d2d7da','#eef0f0'],annex:['#a8aaa6','#83878a'],shed:['#c9c6bc','#8d5247'],club:['#d8d2c2','#5d6266']};
  function building(g,b){const[wall,top]=LOOKS[b.k].map(h=>C(h)),P=b.p,y=b.y,n=P.length;
    for(let i=0;i<n;i++){const a=P[i],c=P[(i+1)%n];g.quad([a[0],y-1,a[1]],[c[0],y-1,c[1]],[c[0],y+c[2],c[1]],[a[0],y+a[2],a[1]],wall,.92);
      g.quad([a[0],y+a[2]-.7,a[1]],[c[0],y+c[2]-.7,c[1]],[c[0],y+c[2]+.25,c[1]],[a[0],y+a[2]+.25,a[1]],top,.82);
      /* the two big halls have a long band of glass and tall sliding doors */
      if(b.k==='hall'||b.k==='store'){const L=Math.hypot(c[0]-a[0],c[1]-a[1]),m=Math.max(1,Math.floor(L/12)),mx=P.reduce((s,q)=>s+q[0]/n,0),mz=P.reduce((s,q)=>s+q[1]/n,0);let ox=(c[1]-a[1])/L,oz=-(c[0]-a[0])/L;if(ox*(a[0]-mx)+oz*(a[1]-mz)<0){ox=-ox;oz=-oz}
        for(let k=0;k<m;k++){const f=(u,h)=>[a[0]+(c[0]-a[0])*(k+u)/m+ox*.15,y+h,a[1]+(c[1]-a[1])*(k+u)/m+oz*.15];g.quad(f(.08,1),f(.92,1),f(.92,4.2),f(.08,4.2),C('#3d5566'),1);g.quad(f(.02,0),f(.06,0),f(.06,(a[2]+(c[2]-a[2])*k/m)-.8),f(.02,(a[2]+(c[2]-a[2])*k/m)-.8),C('#8b9195'),1)}}}
    const flat=P.map(q=>new T.Vector2(q[0],q[1]));for(const t of T.ShapeUtils.triangulateShape(flat,[])){const v=t.map(i=>[P[i][0],y+P[i][2],P[i][1]]);g.tri(...v[0],...v[1],...v[2],top,1)}}
  /* ---- pavement: the aprons, the taxiways and the runway with its painted lines ---- */
  const FIELD=[[-5385,54.6,-264],[-4516,55.1,-427]];
  const level=(x,z)=>{const h=SCAN.height(x,z);return Number.isFinite(h)?h:55};
  function strip(g,l,w,col,lift){for(let i=1;i<l.length;i++){const a=l[i-1],b=l[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.max(1,Math.ceil(L/25)),nx=-(b[1]-a[1])/L*w/2,nz=(b[0]-a[0])/L*w/2;
    for(let k=0;k<m;k++){const P=(f,s)=>{const x=a[0]+(b[0]-a[0])*f+nx*s,z=a[1]+(b[1]-a[1])*f+nz*s;return[x,level(x,z)+lift,z]};g.quad(P(k/m,-1),P((k+1)/m,-1),P((k+1)/m,1),P(k/m,1),col,1)}}}
  function pavement(g){const grey=C('#8a8d8e'),dark=C('#64676b'),paint=C('#e8e6dd');
    for(const p of DATA.pave){const flat=p.map(q=>new T.Vector2(q[0],q[1]));for(const t of T.ShapeUtils.triangulateShape(flat,[]))g.tri(...t.flatMap(i=>[p[i][0],level(p[i][0],p[i][1])+.14,p[i][1]]),grey,1)}
    for(const[w,l]of DATA.lines){strip(g,l,w,w>15?dark:grey,w>15?.24:.19);if(w<=15)continue;
      let d=12;for(let i=1;i<l.length;i++){const a=l[i-1],b=l[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);for(;d<L;d+=45){const f=q=>[a[0]+(b[0]-a[0])*q/L,a[1]+(b[1]-a[1])*q/L];strip(g,[f(d),f(Math.min(L,d+22))],.9,paint,.3)}d-=L}}}
  /* ---- aircraft standing outside: the little ones in their rows, where the laser saw them, and the big four-engined one by the museum ---- */
  function parked(g){const white=C('#eceeee'),trim=['#b8242c','#1f5fa0','#e7b93c','#2f8f8b'].map(h=>C(h));
    DATA.planes.forEach(([x,z,y],i)=>{const r=Math.atan2(.18,.98)+(i%5-2)*.05,c=Math.cos(r),s=Math.sin(r),at=(a,b)=>[x+a*c+b*s,z-a*s+b*c],col=trim[i%4];
      const box=(w,h,d,a,hy,b,k)=>{const p=at(a,b);slab(g,w,h,d,p[0],y+hy,p[1],k,r)};
      box(1,1,6,0,1.3,0,white);box(10,.14,1.5,0,1.95,.6,white);box(3.2,.1,.9,0,1.5,-2.7,white);box(.12,1.4,.8,0,2.2,-2.8,col);box(1.04,.22,5,0,1.3,0,col);box(.3,.8,.3,-.9,.4,.8,C('#2b2f35'));box(.3,.8,.3,.9,.4,.8,C('#2b2f35'))});
    const body=C('#c9ced1'),dk=C('#4a4f55'),y=level(-4763,-167),x=-4763,z=-167,r=.08,c=Math.cos(r),s=Math.sin(r),at=(a,b)=>[x+a*c+b*s,z-a*s+b*c];
    const P=(a,h,b)=>{const p=at(a,b);return[p[0],y+h,p[1]]};
    tube(g,1.9,1.9,28,x,y+4,z,body,r,10);for(const[b,r1,r2,len]of[[-17,1,1.9,6],[17,1.9,.5,6]]){const p=at(0,b);tube(g,r2,r1,len,p[0],y+4,p[1],body,r,10)}
    for(const k of[-1,1]){g.quad(P(k*1.6,3.6,-5),P(k*22,4.4,-1.5),P(k*22,4.4,1),P(k*1.6,3.6,3),body,.96);g.quad(P(k*.5,4.6,13),P(k*9,4.9,15.5),P(k*9,4.9,17),P(k*.5,4.6,18),body,.96);
      for(const a of[6.5,12]){const p=at(k*a,-4.4);tube(g,.7,.8,5,p[0],y+3.5,p[1],dk,r)}const q=at(k*5,0);slab(g,.6,3,.8,q[0],y+1.7,q[1],dk,r)}
    g.quad(P(0,5,12),P(0,8.8,17.5),P(0,8.8,19),P(0,5,19),C('#b8242c'),1)}
  /* ---- the windsock, and the parkway's bridge over Aviation Parkway: the road climbs 10 m to it ---- */
  function extras(g){const x=-4640,z=-371,y=level(x,z);tube(g,.08,.08,.01,x,y,z,C('#8d9296'));slab(g,.14,7,.14,x,y+3.5,z,C('#8d9296'));
    for(let k=0;k<5;k++)put(g,new T.CylinderGeometry(.5-k*.07,.57-k*.07,.8,8,1,true).rotateZ(Math.PI/2+.12).translate(x-.45-k*.78,y+6.9-k*.09,z),C(k%2?'#f4f2ec':'#e8641b'));
    const B=[[-5076.5,212.4],[-5087,210.9],[-5097.5,209.3],[-5108,207.4],[-5121.2,204.5],[-5131.2,202.1]],top=67.3,con=C('#bdb9ae'),steel=C('#7f868a');
    for(let i=1;i<B.length;i++){const a=B[i-1],b=B[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/L,nz=(b[0]-a[0])/L,P=(q,o,h)=>[q[0]+nx*o,top+h,q[1]+nz*o];
      for(const s of[-7,7]){g.quad(P(a,s,-1.3),P(b,s,-1.3),P(b,s,.55),P(a,s,.55),con,.95);for(const h of[.8,1.1])g.quad(P(a,s,h),P(b,s,h),P(b,s,h+.09),P(a,s,h+.09),steel,1);
        for(const f of[0,.5]){const q=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];slab(g,.12,.66,.12,q[0]+nx*s,top+.86,q[1]+nz*s,steel)}}
      g.quad(P(a,-7,-1.3),P(a,7,-1.3),P(b,7,-1.3),P(b,-7,-1.3),con,.55);g.quad(P(a,-7,.12),P(a,7,.12),P(b,7,.12),P(b,-7,.12),C('#6d6c70'),1)}
    for(const q of[B[1],B[4]])slab(g,1.4,7,15,q[0],top-4.8,q[1],con,.17)}
  /* ---- the biplanes. Nose toward +z, one unit a metre ---- */
  function biplane(col,wing){const g=new Geo(),a=C(col),w=C(wing),dk=C('#22262b'),si=C('#aeb3b6');
    tube(g,.62,.62,1.3,0,0,2.2,si,0,10);tube(g,.55,.62,2.2,0,0,.45,a,0,8);tube(g,.14,.55,3.4,0,0,-2.35,a,0,8);tube(g,.16,.16,.4,0,0,3,dk);
    slab(g,9.4,.14,1.5,0,1.25,.9,w);slab(g,8.4,.14,1.35,0,-.5,.35,w);for(const s of[-1,1]){for(const z of[.1,.9])slab(g,.09,1.75,.09,s*3.2,.38,z,dk);slab(g,.08,.85,.08,s*.5,.85,1.1,dk);slab(g,.1,1.1,.1,s*.9,-1,1.4,dk);put(g,new T.CylinderGeometry(.38,.38,.22,10).rotateZ(Math.PI/2).translate(s*1,-1.55,1.45),dk)}
    slab(g,3.2,.09,.9,0,.15,-3.7,w);slab(g,.1,1.25,.85,0,.75,-3.75,a);slab(g,.42,.36,.42,0,.72,-.45,C('#6b4a34'));slab(g,.3,.3,.3,0,.98,-.45,C('#d9a47e'));
    const m=g.mesh(false);const prop=new T.Mesh(new T.CircleGeometry(1.25,20),new T.MeshBasicMaterial({color:C('#3a3f46'),transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false}));prop.position.z=3.25;m.add(prop);m.receiveShadow=false;return m}
  /* One way round, for ever: in from the east over the end of the runway, touch and go, climb out to the west, round over the river and back.
     s: metres westward along the runway from its east end. n: metres to the north of it. h: height above it. v: metres a second */
  const PATH=[[-900,0,75,30],[-450,0,40,29],[-60,0,7,27],[90,0,.0,24],[300,0,0,18],[480,0,0,23],[650,0,8,27],[950,0,55,29],[1230,90,100,31],[1350,330,140,33],[1200,580,170,34],[800,680,180,35],[0,720,175,35],[-700,690,160,35],[-1150,550,140,34],[-1300,300,120,33],[-1180,80,95,31]];
  let legs=null;
  function route(){const d=[FIELD[0][0]-FIELD[1][0],FIELD[0][2]-FIELD[1][2]],L=Math.hypot(...d),u=[d[0]/L,d[1]/L],north=[u[1],-u[0]],ground=FIELD[1][1]+1.95;
    const curve=new T.CatmullRomCurve3(PATH.map(([s,n,h])=>Vn(FIELD[1][0]+u[0]*s+north[0]*n,ground+h,FIELD[1][2]+u[1]*s+north[1]*n)),true,'centripetal');
    const t=[0];for(let i=0;i<PATH.length;i++){const a=curve.getPoint(i/PATH.length),b=curve.getPoint((i+1)/PATH.length);t.push(t[i]+a.distanceTo(b)/((PATH[i][3]+PATH[(i+1)%PATH.length][3])/2))}
    return legs={curve,t,all:t[PATH.length],ground}}
  const where=s=>{const{curve,t,all}=legs;s=((s%all)+all)%all;let i=0;while(t[i+1]<s)i++;return curve.getPoint((i+(s-t[i])/(t[i+1]-t[i]))/PATH.length)};
  function fly(dt){time+=dt;fliers.forEach((m,i)=>{const s=time+legs.all*(i/fliers.length+.02),a=where(s),b=where(s+.6),c=where(s+1.2),low=a.y<legs.ground+.6;
    m.position.copy(a);const yaw=Math.atan2(b.x-a.x,b.z-a.z),pitch=Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z));let q=Math.atan2(c.x-b.x,c.z-b.z)-yaw;q-=Math.round(q/TAU)*TAU;
    m.rotation.set(low?0:-pitch,yaw,low?0:Math.max(-.6,Math.min(.6,-q/.6*3.4)),'YXZ')})}
  function clear(){if(!group)return;scene.remove(group);group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.isMesh&&o.material!==mat)o.material.dispose()});group=null;fliers=[];made=null}
  function build(){clear();group=new T.Group();scene.add(group);made=R;
    const g=new Geo();for(const b of DATA.parts)building(g,b);parked(g);extras(g);const m=g.mesh(false);m.name='airfield';group.add(m);
    const f=new Geo();pavement(f);const p=f.mesh(false);p.material=mat.clone();p.material.polygonOffset=true;p.material.polygonOffsetFactor=p.material.polygonOffsetUnits=-2;p.name='airfield-ground';group.add(p);
    route();fliers=[biplane('#c8202a','#e7b93c'),biplane('#e7b93c','#e7b93c'),biplane('#1f4f8a','#f3f2ec')];for(const q of fliers){q.name='biplane';group.add(q)}}
  function step(dt){if(!on()||!R.scan){clear();return}const near=Math.hypot(cam.position.x-AT[0],cam.position.z-AT[1])<NEAR;
    if(!near){if(group)group.visible=false;time+=Math.min(dt||0,.1);return}if(!group||made!==R)build();group.visible=true;
    /* vintage flights are a summer and autumn thing */
    for(const m of fliers)m.visible=P!==S.winter;fly(Math.min(dt||0,.1))}
  return{step,clear,covers,fliers:()=>fliers,group:()=>group,route:()=>legs,at:where};
})();
