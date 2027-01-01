/* ---------- Ride ---------- */
const st={d:0,v:0,w:180,t:0,on:true,view:0,fast:1,crank:0,wheel:0,yaw:null,lean:0};
const samp=(A,d)=>{const f=clamp(d/STEP,0,R.n-1.001),i=f|0;return mix(A[i],A[i+1],f-i)};
const slope=d=>{const a=Math.max(0,d-12),b=Math.min(R.len,d+12);return(samp(R.y,b)-samp(R.y,a))/(b-a)};
const hdg=d=>Math.atan2(samp(R.x,clamp(d+6,0,R.len))-samp(R.x,clamp(d-6,0,R.len)),samp(R.z,clamp(d+6,0,R.len))-samp(R.z,clamp(d-6,0,R.len)));
/* Corners. The line is straight pieces of 5 m, so a rider held to it turned on the spot at a sharp corner. Riders are drawn on a rounded line instead:
   soft(d) is the average of the line a few metres either side of d, way(d) its heading, bank(d,v) how far a bicycle at v m/s leans into it.
   Only the drawing: the line, its length and every distance stay as they are. */
const soft=d=>{const w=Math.max(0,Math.min(4,d,R.len-d));let x=0,z=0,s=0;for(let k=-4;k<=4;k++){const q=5-Math.abs(k),e=d+k*w/4;x+=samp(R.x,e)*q;z+=samp(R.z,e)*q;s+=q}return[x/s,z/s]};
const way=d=>{const e=clamp(d,1,R.len-1),a=soft(e-1),b=soft(e+1);return Math.atan2(b[0]-a[0],b[1]-a[1])};
const bank=(d,v)=>{let q=way(d+2.5)-way(d-1.5);q-=Math.round(q/6.28319)*6.28319;return Math.abs(q)>2?0:clamp(-Math.atan(v*v*q/4/9.81),-.5,.5)};
/* on a turnaround the rider is off the line (FARM.fine), so the lean comes from the path ridden there, at the slower pace they are drawn at. real: the distance ridden, o: metres from the line */
const fineBank=(real,o,v)=>{const d=FARM.warp(real),a=FARM.fine(d-1.5,o),b=FARM.fine(d+1.5,o);if(!a||!b)return 0;let q=b[3]-a[3];q-=Math.round(q/6.28319)*6.28319;const s=Math.hypot(b[0]-a[0],b[2]-a[2]);v*=(FARM.warp(real+1)-FARM.warp(real-1))/2;return s>.3?clamp(-Math.atan(v*v*q/s/9.81),-.5,.5):0};
const bendMax=d=>{if(R.velo)return 25;for(const f of R.fine||[])if((f[2]==='u'||f[2]==='w')&&d>f[0]-20&&d<f[1]+20)return 7;let q=hdg(d+10)-hdg(d-10);q-=Math.round(q/6.28319)*6.28319;return Math.max(3.5,Math.sqrt(4.2*20/Math.max(Math.abs(q),.02)))}; // a comfortable cornering speed
/* which way the road goes at the first real bend (10 degrees or more) ahead of a sign: 1 right, -1 left, 0 straight on. dir -1: for riders coming the other way */
const bendAhead=(d,dir=1)=>{const h=hdg(d);for(let a=10;a<=400;a+=10){const e=d+dir*a;if(e<0||e>R.len)break;let q=hdg(e)-h;q-=Math.round(q/6.28319)*6.28319;if(Math.abs(q)>.1745)return q<0?1:-1}return 0};
function physics(dt){return APP.step(dt);const g=slope(st.d),v=Math.max(st.v,1.2),F=st.w*.975/v-MASS*9.81*(CRR+Math.sin(Math.atan(g)))-.5*RHO*CDA*st.v*st.v;st.v=clamp(st.v+F/MASS*dt,0,25);{const m=bendMax(st.d+st.v*1.6);if(st.v>m)st.v=Math.max(m,st.v-3*dt)}st.d+=st.v*dt;st.t+=dt;
  if(st.w>0)st.crank+=dt*(62+Math.min(st.w,320)*.1)/60*6.2832;st.wheel+=st.v*dt/.34;if(st.d>=R.len){st.d=R.len;st.v=0;run(false);say('You rode the whole route. Drag the profile to go again.')}}
const VIEWS=['behind','rider','drone'],eye=V(),look=V();
function place(dt){
  if(R.velo){VELO.place(dt);return}
  st.real=st.d;st.d=FARM.warp(st.d);
  let x=samp(R.x,st.d),y=samp(R.y,st.d),z=samp(R.z,st.d);const i=Math.round(st.d/STEP),U=APP.turning(dt);
  const a=clamp(st.d-3,0,R.len),b=clamp(st.d+9,0,R.len),yaw=U?U[3]:Math.atan2(samp(R.x,b)-samp(R.x,a),samp(R.z,b)-samp(R.z,a));if(U){x=U[0];y=U[1];z=U[2]}else[x,z]=soft(st.d);
  const fresh=st.yaw===null;if(fresh)st.yaw=yaw;let q=yaw-st.yaw;q-=Math.round(q/6.28319)*6.28319;const ds=q*Math.min(1,dt*(U&&U[4]?11:4)*Math.max(1,st.fast*.7));st.yaw+=ds;
  let turn=(U?st.yaw:way(st.d))-(st.head??0);turn-=Math.round(turn/6.28319)*6.28319; // the bicycle points where it is going; the camera (st.yaw) comes round after it
  const head=st.head=U?st.yaw:fresh?way(st.d):st.head+clamp(turn*Math.min(1,dt*10),-4*dt,4*dt);
  st.lean+=((U?U[4]?fineBank(st.real,APP.offset(0,U),st.v):clamp(-q*.55,-.32,.32):bank(st.d,st.v))-st.lean)*Math.min(1,dt*5);
  // near the lookout the camera swings toward the valley
  let pan=0;for(const l of R.looks)if(st.view<2){const w=(1-sm(l[5]?25:10,l[5]?120:75,Math.abs(st.d-l[0]+12)))*(l[5]?1:l[6]?.75:.25);if(w>0){let t=Math.atan2(l[1],l[2])-st.yaw;t-=Math.round(t/6.28319)*6.28319;pan=clamp(t,-1.35,1.35)*w}}pan=pan||CARVE.pan();
  const s=Math.sin(st.yaw),c=Math.cos(st.yaw),g=U?0:slope(st.d),off=U&&U[4]?0:APP.offset(dt,U),ox=x-Math.cos(head)*off,oz=z+Math.sin(head)*off; // ride on the right-hand side, on the shoulder where there is one
  bike.position.set(ox,y+SCAN.tilt(st.d,off),oz);bike.rotation.set(-Math.atan(g),head,st.lean,'YXZ');wheels.forEach(w=>w.rotation.z=-st.wheel);pose(st.crank);
  APP.riders(dt,ox,y,oz);
  if(st.view===1){eye.set(ox-s*.02,y+1.62,oz-c*.02);look.set(ox+s*8,y+.35+8*g,oz+c*8)}
  else{const back=st.view?34:5.6,hi=st.view?17:2.35;eye.set(ox-s*back,0,oz-c*back);eye.y=Math.max(y+hi-(st.view?0:back*g*.6),land(eye.x,eye.z).h+1.3);const f=st.view?26:9;look.set(ox+s*f,y+(st.view?0:1.15)+f*g*.8,oz+c*f)}
  if(pan){const cp=Math.cos(pan),sp=Math.sin(pan),turn=(v,cx,cz)=>{const a=v.x-cx,b=v.z-cz;v.x=cx+a*cp+b*sp;v.z=cz-a*sp+b*cp};if(st.view===1)turn(look,eye.x,eye.z);else{turn(eye,ox,oz);turn(look,ox,oz);eye.y=Math.max(eye.y,land(eye.x,eye.z).h+1.6)+Math.abs(pan)*1.5;look.y-=Math.abs(pan)*(R.site?1.5:1.1);if(R.site)eye.y+=1.3*Math.abs(pan)*(1-sm(60,120,Math.abs(st.d-R.site.lane[0]-40)))}}
  CARVE.aim(eye,look);AIR.edge(eye,look,ox,y,oz,s,c);TOUR.fly(eye,look,dt);cam.position.copy(eye);cam.lookAt(look);AIR.step();CARVE.step();BOLIVIA.air();CARDS.step(dt);PLACE.step(dt);
  SURPRISE.step(dt);TOUR.zoom();
  sky.position.copy(eye);hills.position.set(eye.x,y,eye.z);sun.target.position.set(ox+s*25,y,oz+c*25);sun.position.copy(sun.target.position).addScaledVector(SUN,200);
  if(Math.abs(i-roadAt)>=16)buildRoad(i);
  LOOK.near(x,z);PLACES.near(x,z);if(R.scan)SCAN.step(x,z);DUTCH.step(x,z,false,dt);DUTCHLIFE.step(x,z,dt);FARM.near();const k=Math.floor(x/CH)+','+Math.floor(z/CH);if(k!==st.k){st.k=k;stream(x,z,420)}
  st.d=st.real;
}
const SUN=V(-.62,.5,.6).normalize();
function dress(){P=S[$('season').value]||S.summer;if(MED.on()&&P===S.winter)P=MED.MILD;CARVE.sun();if(R&&R.palm){PALM.sun();P=PALM.season(P)}if(R&&R.paris){PARIS.sun();P=PARIS.season(P)}FARM.palette();const low=C(P.low);scene.fog.color.copy(low);sky.material.uniforms.a.value.copy(C(P.top));sky.material.uniforms.b.value.copy(low);sky.material.uniforms.s.value.copy(SUN);sky.material.uniforms.g.value.copy(C(P.sun));sky.material.uniforms.fl.value.copy(C(P===S.winter?'#b9c6d2':P===S.autumn?'#a9aca0':'#9db0b2')).lerp(low,.25);sky.material.uniforms.fo.value=R&&R.forest?1:R&&R.road&&P!==S.winter?.3:0;if(R&&R.road&&P!==S.winter){sky.material.uniforms.a.value.copy(C('#3f7fc4'));sky.material.uniforms.b.value.copy(C('#d6e5ee'));scene.fog.color.copy(C('#d6e5ee'));sky.material.uniforms.fl.value.copy(C(P===S.autumn?'#8f9478':'#7d9680'))}LOOK.CK.value=R&&R.road?.18:1;hillMat.color.copy(C(P.hill)).lerp(low,.45);hemi.color.copy(C(P.sky));hemi.groundColor.copy(C(P.gnd));sun.color.copy(C(P.sun));sun.intensity=P.si;
  for(const m of chunks.values()){scene.remove(m);LOOK.drop(m)}chunks.clear();grid.clear();BOLIVIA.plants();LOOK.bake();cam.far=16000;cam.updateProjectionMatrix();if(VELO.show()){TRAFFIC.clear();TRAFFIC.show();CROWD.show();WEEKEND.show();COMPANY.show();CARVE.show();WILD.clear();BOLIVIA.clear();BOLIVIA.show();HILLS.show();PLACES.build();FARM.build();DUTCH.show();DUTCHLIFE.show();COMPANY.show();STADIUM.step(0);st.k=null;roadAt=-1e9;return}SCAN.dressed();DUTCH.show();DUTCHLIFE.show();if(R){if(!R.scan)buildFar();else{if(farMesh){scene.remove(farMesh);farMesh.geometry.dispose();farMesh=null}hills.visible=false}LOOK.buildSite();LOOK.buildLots();PLACES.build();FARM.build();TRAFFIC.clear();TRAFFIC.show();CROWD.show();WEEKEND.show();COMPANY.show();CARVE.show();WILD.clear();BOLIVIA.clear();BOLIVIA.show();HILLS.show()}st.k=null;roadAt=-1e9}

