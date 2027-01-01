/* ---------- Landmark views: on reaching a notable spot the camera leaves the rider for a few seconds, flies out past the landmark and comes back.
   Only the picture: the ride, the numbers and everybody on the road carry on. Once per ride, on the first pass only; "Landmark views" in Options
   turns them off, a tap on the picture ends one. A trial with one place, the mountain on the Rushmore loop ---------- */
const TOUR=(()=>{
  const PLACES_={rushmore:{at:35850,room:100}},LONG=14,MOVE=4; // where it starts (m) and how far past that it may still start; seconds in all, and to fly out or back
  let show=store.get('landmarks')!==false,done=false,t=-1,was='',riding=false,wide=false;
  const but=document.createElement('button');but.id='landmarks';const say=()=>{but.textContent='Landmark views: '+(show?'on':'off');but.setAttribute('aria-pressed',show)};say();but.onclick=()=>{show=!show;store.set('landmarks',show);if(!show)end();say()};
  const here=()=>R&&useMap&&MAP&&MAP.carving&&PLACES_[pick];
  /* something that wants the rider's eyes: Silvio, or a workout step about to change */
  const secs=s=>String(s||'').split(':').reduce((a,b)=>a*60+ +b,0),wanted=(A,soon)=>!!A.ghost||SURPRISE.busy()||soon&&!!A.left&&secs(A.left)<LONG+6;
  const end=()=>{if(t>=0&&t<LONG-MOVE)t=t<MOVE?LONG-t:LONG-MOVE};
  $('view').addEventListener('pointerdown',end);
  but.hidden=true;
  const reset=()=>{done=false;t=-1;but.hidden=true};
  function fly(eye,look,dt){
    const p=here();but.hidden=!p;const A=APP.now(),on=!!A.riding;if(on&&!riding)reset();riding=on;
    if(t<0){if(!p||!show||done||st.v<1||A.paused||st.d<p.at||st.d>p.at+p.room||wanted(A,true))return lens(0);t=0;done=true;was=A.step||''}
    t+=dt;if(t>=LONG||!p||st.d<p.at-50){t=-1;return lens(0)}
    if((A.step||'')!==was||wanted(A,false))end();
    const w=Math.min(sm(0,MOVE,t),1-sm(LONG-MOVE,LONG,t)),u=sm(MOVE*.5,LONG-MOVE*.5,t),K=MAP.carving,L=K.look,az=K.turn+mix(.6,-.45,u),r=mix(340,215,u);
    const X=L[0]+Math.sin(az)*r,Z=L[2]+Math.cos(az)*r,Y=L[1]+mix(45,-15,u);
    const yaw0=Math.atan2(look.x-eye.x,look.z-eye.z),up0=Math.atan2(look.y-eye.y,Math.hypot(look.x-eye.x,look.z-eye.z));
    const x=mix(eye.x,X,w),z=mix(eye.z,Z,w),y=Math.max(mix(eye.y,Y,w)+Math.sin(Math.PI*w)*90,land(x,z).h+1.3+10*w);
    const yaw1=Math.atan2(L[0]-x,L[2]-z),up1=Math.atan2(L[1]-6-y,Math.hypot(L[0]-x,L[2]-z));
    let q=yaw1-yaw0;q-=Math.round(q/6.28319)*6.28319;const yaw=yaw0+q*w,up=mix(up0,up1,w);
    eye.set(x,y,z);look.set(x+Math.sin(yaw)*Math.cos(up)*100,y+Math.sin(up)*100,z+Math.cos(yaw)*Math.cos(up)*100);
    lens(w,Math.hypot(L[0]-x,L[2]-z),mix(210,135,u))}
  /* the lens: at the far end of the flight this many metres of mountain fit across the picture */
  let now={w:0};
  function lens(w,d,across){now={w,d,across}}
  function zoom(){const{w,d,across}=now;if(!w&&!wide)return;wide=w>0;const f=CARVE.fov();let g=f;if(w){g=Math.min(f<40?60:f,114.6*Math.atan(Math.max(across/cam.aspect,130)/2/d));g=Math.exp(mix(Math.log(f),Math.log(g),w))}cam.fov=g;cam.updateProjectionMatrix()}
  return{fly,zoom,reset,but,end,get t(){return t},get done(){return done}};
})();
