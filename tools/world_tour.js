/* ---------- Landmark views: on reaching a notable spot the camera leaves the rider, moves out to the landmark and eases back, in one unbroken move.
   Only the picture: the ride, the numbers and everybody on the road carry on. Once per ride, on the first pass only; "Landmark views" in Options
   turns them off, a tap on the picture ends one. One line of SPOTS for each route ---------- */
const TOUR=(()=>{
  /* two kinds of view. orbit: drifts round a landmark, in front of it. vista: from where the view starts, out toward a compass heading.
     Each gives, once as it starts: look(u) what to look at, far(u) where the camera is at the far end, u going from 0 to 1 over the view */
  const ground=(x,z)=>land(x,z).h,mx=(a,u)=>mix(a[0],a[1],u);
  const orbit=(x,z,o)=>eye=>{const y=o.y??ground(x,z)+o.h,az=o.az??Math.atan2(eye.x-x,eye.z-z);return{look:()=>[x,y,z],far:u=>{const a=az+mx(o.swing,u),r=mx(o.r,u);return[x+Math.sin(a)*r,y+mx(o.up,u),z+Math.cos(a)*r]},lens:o.lens}};
  const vista=(deg,o)=>eye=>{const a=deg*Math.PI/180,x=eye.x,z=eye.z,y=ground(x,z),L=[x+Math.sin(a)*o.dist,y+o.dy,z+Math.cos(a)*o.dist];return{look:()=>L,
    far:u=>{const b=a+mx([-.09,.09],u),g=mx([o.go*.75,o.go],u);return[x+Math.sin(b)*g,y+o.up,z+Math.cos(b)*g]},lens:o.zoom&&{zoom:o.zoom}}};
  const SPOTS={
    rushmore:{at:36200,shot:eye=>{const K=MAP.carving,L=K.look;return{look:()=>[L[0],L[1]-6,L[2]],far:u=>{const a=K.turn+mix(.4,-.2,u),r=mix(470,390,u);return[L[0]+Math.sin(a)*r,L[1]+mix(25,0,u),L[2]+Math.cos(a)*r]},lens:{across:[200,135],wide:130}}}},
    moraine:{at:48350,shot:vista(0,{dist:1100,dy:60,go:420,up:130,zoom:.72}),fog:[900,6000]},
    paris:{at:7200,shot:eye=>{const M=R.paris.marks,[tx,tz]=M.tower,[lx,lz]=M.liberty,a=Math.atan2(lx-tx,lz-tz),y=ground(lx,lz),T2=[tx,ground(tx,tz)+62,tz];return{look:()=>T2,far:u=>{const b=a+mix(.09,-.05,u),g=mix(210,165,u);return[lx+Math.sin(b)*g,y+mix(24,18,u),lz+Math.cos(b)*g]},lens:{zoom:.46}}},fog:[1400,4000]},
    'mexico-city':{at:390,shot:eye=>{const[x,z]=R.mex.marks.angel;return orbit(x,z,{h:36,r:[80,58],up:[-4,20],swing:[-.12,.3]})(eye)}},
    dubai:{at:4200,long:28,pull:3.2,shot:eye=>{const C=[800,0,-1300],a=-2.36,e=.98;return{look:()=>C,far:u=>{const b=a+mix(-.1,.1,u),d=mix(11800,12800,u);return[C[0]+Math.sin(b)*Math.cos(e)*d,Math.sin(e)*d,C[2]+Math.cos(b)*Math.cos(e)*d]}}},fog:[16000,60000],air:40000,palm:true},
    'central-park':{long:26,at:250,shot:vista(-30,{dist:1500,dy:70,go:260,up:130,zoom:.7}),fog:[1500,8000]},
    champlain:{long:26,at:10000,shot:vista(-60,{dist:1600,dy:-110,go:170,up:85}),fog:[1200,7000]},
    parkway:{long:26,at:7000,shot:eye=>{let q=null,best=1e9;scene.traverse(o=>{if(o.name==='biplane'){const d=o.position.distanceTo(eye);if(d<best){best=d;q=o}}});if(!q)return null;const head=q.rotation.y;let a=head;
      return{look:()=>{a+=Math.atan2(Math.sin(q.rotation.y-a),Math.cos(q.rotation.y-a))*.04;return[q.position.x,q.position.y,q.position.z]},far:u=>{const b=a+Math.PI+mix(.7,-.5,u),r=mix(60,44,u);return[q.position.x+Math.sin(b)*r,q.position.y+mix(16,8,u),q.position.z+Math.cos(b)*r]}}},fog:[700,3500]},
    athens:{at:0,room:60,when:()=>STADIUM.laps()>=5,shot:vista(-83,{dist:600,dy:40,go:45,up:38,zoom:.55}),fog:[900,3000]},
    villeneuve:{at:1500,shot:vista(-90,{dist:2200,dy:40,go:230,up:75,zoom:.5}),fog:[1800,9000]},
    amsterdam:{at:26850,shot:vista(90,{dist:240,dy:-6,go:50,up:48}),fog:[700,3500]},
    pollenca:{long:26,at:2500,shot:vista(120,{dist:800,dy:0,go:170,up:85}),fog:[900,6000]},
    'frank-kenny':{at:12000,shot:vista(0,{dist:750,dy:-30,go:160,up:105}),fog:[900,5000]},
    tremblant:{long:26,at:1500,shot:vista(135,{dist:1300,dy:20,go:220,up:110}),fog:[1200,7000]}};
  const ROOM=120,LET=4; // how far past its place a view may still start; seconds to come back when cut short
  let show=store.get('landmarks')!==false,done=false,t=-1,cut=-1,was='',riding=false,lift=0,turned=null,LONG=20,spot=null,shot=null,from=0,kept=null,wide=false;
  const but=document.createElement('button');but.id='landmarks';const say=()=>{but.textContent='Landmark views: '+(show?'on':'off');but.setAttribute('aria-pressed',show)};say();but.onclick=()=>{show=!show;store.set('landmarks',show);if(!show)end();say()};
  const here=()=>R&&(R.stadium?SPOTS.athens:(!MAP||useMap)&&pick!=='athens'&&SPOTS[pick]);
  /* something that wants the rider's eyes: Silvio or another challenger, or a workout step about to change */
  const secs=s=>String(s||'').split(':').reduce((a,b)=>a*60+ +b,0),wanted=(A,soon)=>!!A.ghost||SURPRISE.busy()||soon&&!!A.left&&secs(A.left)<LONG+6;
  const end=()=>{if(t>=0&&cut<0)cut=t};
  $('view').addEventListener('pointerdown',end);
  but.hidden=true;
  /* the haze and the reach of the camera, as they were */
  const restore=()=>{if(!kept)return;[scene.fog.near,scene.fog.far,cam.far,cam.near]=kept;kept=null;cam.updateProjectionMatrix()};
  const stop=()=>{t=-1;shot=null;restore();PALM.hide()};
  const reset=()=>{done=false;stop();but.hidden=true};
  /* from 0 to 1 with no sudden change of speed or of pull at either end: a-b seconds */
  const ease=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*x*(x*(x*6-15)+10)};
  /* the one arc over the ground, worked out once as the view starts, so that the camera never has to dodge a hill on the way */
  const clear=eye=>{const[X,Y,Z]=shot.far(.3);let h=25;for(let s=.2;s<.86;s+=.05)h=Math.max(h,(ground(mix(eye.x,X,s),mix(eye.z,Z,s))+30-mix(eye.y,Y,s))/Math.sin(Math.PI*s));return Math.min(h,260)};
  function fly(eye,look,dt){
    const p=here();but.hidden=!p;const A=APP.now(),on=!!A.riding;if(on&&!riding)reset();riding=on;
    if(t<0){if(!p||!show||done||st.v<1||A.paused||p.when&&!p.when()||st.d<p.at||st.d>p.at+(p.room||ROOM))return lens(0);LONG=p.long||20;if(wanted(A,true)||!(shot=p.shot(eye)))return lens(0);spot=p;from=st.d;t=0;cut=-1;turned=null;done=true;was=A.step||'';lift=p.pull?0:clear(eye);kept=[scene.fog.near,scene.fog.far,cam.far,cam.near]}
    t+=dt;if(t>=LONG||p!==spot||Math.abs(st.d-from-320)>380|| /* moved along the road by hand */ cut>=0&&t>=cut+LET){stop();return lens(0)}
    if((A.step||'')!==was||wanted(A,false))end();
    /* it turns toward the landmark first and then goes; on the way back it goes first and turns to the road last */
    const k=LONG/20,back=cut<0?1:1-ease(cut,cut+LET,t),w=ease(.5*k,9*k,t)*(1-ease(11*k,19.5*k,t))*back,wt=ease(0,7*k,t)*(1-ease(12*k,LONG,t))*back,u=ease(0,LONG,t);
    /* a long pull goes slowly at first and faster the higher it is */
    const g=spot.pull?(Math.exp(spot.pull*w)-1)/(Math.exp(spot.pull)-1):w;
    const L=shot.look(),[X,Y,Z]=shot.far(u);
    const yaw0=Math.atan2(look.x-eye.x,look.z-eye.z),up0=Math.atan2(look.y-eye.y,Math.hypot(look.x-eye.x,look.z-eye.z));
    const x=mix(eye.x,X,g),z=mix(eye.z,Z,g),y=mix(eye.y,Y,g)+Math.sin(Math.PI*w)*lift;
    const yaw1=Math.atan2(L[0]-x,L[2]-z),up1=Math.atan2(L[1]-y,Math.hypot(L[0]-x,L[2]-z));
    /* the same way round from start to finish, however the road bends meanwhile */
    let q=yaw1-yaw0;q-=Math.round((q-(turned??0))/6.28319)*6.28319;turned=q;const yaw=yaw0+q*wt,up=mix(up0,up1,wt);
    eye.set(x,y,z);look.set(x+Math.sin(yaw)*Math.cos(up)*100,y+Math.sin(up)*100,z+Math.cos(yaw)*Math.cos(up)*100);
    lens(w,Math.hypot(L[0]-x,L[2]-z),ease(5*k,14*k,t))}
  let now={w:0};
  function lens(w,d,u){now={w,d,u}}
  /* after everything else has had its say about the picture: the lens, the haze and how far the camera sees */
  function zoom(){const{w,d,u}=now;if(w){const l=shot.lens,f=CARVE.fov();let g=f;if(l&&l.across){g=Math.min(f,114.6*Math.atan(Math.max(mx(l.across,u)/cam.aspect,l.wide||0)/2/d));g=Math.max(g,18)}else if(l&&l.zoom)g=114.6*Math.atan(Math.tan(f/114.6)*l.zoom);cam.fov=Math.exp(mix(Math.log(f),Math.log(g),w));wide=true}
    else if(wide){wide=false;cam.fov=CARVE.fov()}else if(!kept)return;
    if(kept){const s=w*w*(3-2*w),F=spot.fog;if(F){scene.fog.near=mix(kept[0],F[0],s);scene.fog.far=mix(kept[1],F[1],s)}if(spot.air){cam.far=spot.air;cam.near=Math.max(kept[3],cam.position.y*.012)} // high up, nothing is close: without this the flat ground flickers
     if(spot.palm)PALM.show(cam.position.y)}
    cam.updateProjectionMatrix()}
  /* nothing that comes of its own accord (an animal, a passing surprise) should start while a view is on, or just before one */
  const near=d=>t>=0||show&&!done&&!!here()&&!here().when&&d>here().at-500&&d<here().at+(here().room||ROOM);
  /* the Palm as a whole: its outline and the coast, flat on the sea, seen only from high up */
  const PALM=(()=>{let G=null;const flat=(c)=>new T.MeshBasicMaterial({color:c,transparent:true,depthWrite:false,side:T.DoubleSide});
    const build=()=>{G=new T.Group();const sea=flat('#0b3f5e'),sand=flat('#8f7a55'),s=new T.Mesh(new T.PlaneGeometry(90000,90000).rotateX(-Math.PI/2),sea);s.position.y=9;s.renderOrder=1;G.add(s);
      const pos=[];for(const p of PALMLAND){const c=[];for(let i=0;i<p.length;i+=2)c.push(new T.Vector2(p[i],p[i+1]));for(const f of T.ShapeUtils.triangulateShape(c,[]))for(const i of f)pos.push(c[i].x,0,c[i].y)}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));const m=new T.Mesh(g,sand);m.position.y=14;m.renderOrder=2;m.frustumCulled=false;G.add(m)};
    return{show(h){const o=ease(200,1100,h);if(!o&&!G)return;if(!G)build();if(!G.parent)scene.add(G);G.visible=o>0;for(const m of G.children)m.material.opacity=o},hide(){if(G&&G.parent)scene.remove(G)}}})();
  return{fly,zoom,reset,but,end,near,spots:SPOTS,get t(){return t},get long(){return LONG},get lift(){return lift},get own(){return show&&!!here()},get done(){return done}};
})();
