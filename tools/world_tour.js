/* ---------- Landmark views: on reaching a notable spot the camera leaves the rider for a few seconds, flies out past the landmark and comes back.
   Only the picture: the ride, the numbers and everybody on the road carry on. Once per ride, on the first pass only; "Landmark views" in Options
   turns them off, a tap on the picture ends one. A trial with one place, the mountain on the Rushmore loop ---------- */
const TOUR=(()=>{
  const PLACES_={rushmore:{at:36200,room:100}},LONG=20,LET=4; // where it starts (m) and how far past that it may still start; seconds in all, and to come back when cut short
  let show=store.get('landmarks')!==false,done=false,t=-1,cut=-1,was='',riding=false,wide=false,lift=0,turned=null;
  const but=document.createElement('button');but.id='landmarks';const say=()=>{but.textContent='Landmark views: '+(show?'on':'off');but.setAttribute('aria-pressed',show)};say();but.onclick=()=>{show=!show;store.set('landmarks',show);if(!show)end();say()};
  const here=()=>R&&useMap&&MAP&&MAP.carving&&PLACES_[pick];
  /* something that wants the rider's eyes: Silvio, or a workout step about to change */
  const secs=s=>String(s||'').split(':').reduce((a,b)=>a*60+ +b,0),wanted=(A,soon)=>!!A.ghost||SURPRISE.busy()||soon&&!!A.left&&secs(A.left)<LONG+6;
  const end=()=>{if(t>=0&&cut<0)cut=t};
  $('view').addEventListener('pointerdown',end);
  but.hidden=true;
  const reset=()=>{done=false;t=-1;but.hidden=true};
  /* from 0 to 1 with no sudden change of speed or of pull at either end: a-b seconds */
  const ease=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*x*(x*(x*6-15)+10)};
  /* where the camera is at the far end: in front of the faces, drifting round them and closing in all the time */
  const far=u=>{const K=MAP.carving,L=K.look,az=K.turn+mix(.4,-.2,u),r=mix(470,390,u);return[L[0]+Math.sin(az)*r,L[1]+mix(25,0,u),L[2]+Math.cos(az)*r]};
  /* the one arc over the ground, worked out once as the view starts, so that the camera never has to dodge a hill on the way */
  const clear=eye=>{const[X,Y,Z]=far(.3);let h=25;for(let s=.2;s<.86;s+=.05)h=Math.max(h,(land(mix(eye.x,X,s),mix(eye.z,Z,s)).h+30-mix(eye.y,Y,s))/Math.sin(Math.PI*s));return h};
  function fly(eye,look,dt){
    const p=here();but.hidden=!p;const A=APP.now(),on=!!A.riding;if(on&&!riding)reset();riding=on;
    if(t<0){if(!p||!show||done||st.v<1||A.paused||st.d<p.at||st.d>p.at+p.room||wanted(A,true))return lens(0);t=0;cut=-1;turned=null;done=true;was=A.step||'';lift=clear(eye)}
    t+=dt;if(t>=LONG||!p||st.d<p.at-50||cut>=0&&t>=cut+LET){t=-1;return lens(0)}
    if((A.step||'')!==was||wanted(A,false))end();
    /* it turns toward the mountain first and then goes; on the way back it goes first and turns to the road last */
    const back=cut<0?1:1-ease(cut,cut+LET,t),w=ease(0.5,9,t)*(1-ease(11,19.5,t))*back,wt=ease(0,7,t)*(1-ease(12,LONG,t))*back;
    const L=MAP.carving.look,[X,Y,Z]=far(ease(0,LONG,t));
    const yaw0=Math.atan2(look.x-eye.x,look.z-eye.z),up0=Math.atan2(look.y-eye.y,Math.hypot(look.x-eye.x,look.z-eye.z));
    const x=mix(eye.x,X,w),z=mix(eye.z,Z,w),y=mix(eye.y,Y,w)+Math.sin(Math.PI*w)*lift;
    const yaw1=Math.atan2(L[0]-x,L[2]-z),up1=Math.atan2(L[1]-6-y,Math.hypot(L[0]-x,L[2]-z));
    /* the same way round from start to finish, however the road bends meanwhile */
    let q=yaw1-yaw0;q-=Math.round((q-(turned??0))/6.28319)*6.28319;turned=q;const yaw=yaw0+q*wt,up=mix(up0,up1,wt);
    eye.set(x,y,z);look.set(x+Math.sin(yaw)*Math.cos(up)*100,y+Math.sin(up)*100,z+Math.cos(yaw)*Math.cos(up)*100);
    lens(w,Math.hypot(L[0]-x,L[2]-z),mix(200,135,ease(5,14,t)))}
  /* the lens: at the far end this many metres of mountain fit across the picture */
  let now={w:0};
  function lens(w,d,across){now={w,d,across}}
  function zoom(){const{w,d,across}=now;if(!w&&!wide)return;wide=w>0;const f=CARVE.fov();let g=f;if(w){g=Math.min(f,114.6*Math.atan(Math.max(across/cam.aspect,130)/2/d));g=Math.exp(mix(Math.log(f),Math.log(g),w))}cam.fov=g;cam.updateProjectionMatrix()}
  return{fly,zoom,reset,but,end,get t(){return t},get done(){return done},get lift(){return lift},get own(){return show&&!!here()}};
})();
