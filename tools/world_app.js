/* ---------- Inside the Android app: RideService owns the ride, this page draws it ---------- */
const APP=(()=>{
  let A={},at=0,shown='';
  const keys=document.createElement('div');keys.id='keys';
  keys.innerHTML='<button data-p="numbers" class="pre">Back</button><button data-p="start" class="pre main">Start ride</button>'
    +'<button data-p="easier" class="go">Easier</button><span id="level" class="go"></span><button data-p="harder" class="go">Harder</button>'
    +'<button data-p="pause" class="go" id="kp">Pause</button><button data-p="skip" class="go" id="ks">Skip step</button><button data-p="numbers" class="go">Numbers</button><button data-p="finish" class="go stop">Finish</button>';
  $('dash').append(keys);
  const note=document.createElement('div');note.id='note';note.hidden=true;note.setAttribute('role','status');document.body.append(note);
  const ask=document.createElement('div');ask.id='ask';ask.hidden=true;ask.setAttribute('role','dialog');ask.setAttribute('aria-labelledby','askt');
  ask.innerHTML='<b id="askt">You rode the whole route!</b><span>Ride it again?</span><div><button data-p="done">No, finish</button><button data-p="again" class="main">Yes, again</button></div>';document.body.append(ask);
  keys.onclick=ask.onclick=e=>{const p=e.target.dataset.p;if(p){App.press(p);setTimeout(poll,120)}};
  /* another lap: the bike swings round from the finish to the start instead of jumping */
  let lap=0,U=null;
  function turnStart(){const L=R.len,at=d=>[samp(R.x,clamp(d,0,L)),samp(R.z,clamp(d,0,L))],s0=at(0),e0=at(L);st.d=0;st.k=null;if(Math.hypot(e0[0]-s0[0],e0[1]-s0[1])>400){st.yaw=null;U=null;return}
    // the last stretch of road that brings us back past the start
    let near=L,m=1e9;for(let d=L;d>L-600&&d>0;d-=5){const p=at(d),q=Math.hypot(p[0]-s0[0],p[1]-s0[1]);if(q<m-.5){m=q;near=d}}
    const b=at(L-8),l=Math.hypot(e0[0]-b[0],e0[1]-b[1])||1,f=[(e0[0]-b[0])/l,(e0[1]-b[1])/l],n=[f[1],-f[0]],P=[e0];
    for(let a=.25;a<=3.2;a+=.42)P.push([0,1].map(i=>e0[i]+f[i]*4.2*Math.sin(a)+n[i]*2.1*(1-Math.cos(a)))); // a tight turn to the left
    for(let d=L-9;d>near;d-=9){const p=at(d),q=at(d-4),r=Math.hypot(q[0]-p[0],q[1]-p[1])||1;P.push([p[0]-(q[1]-p[1])/r*1.2,p[1]+(q[0]-p[0])/r*1.2])}
    P.push(at(3),at(14));const c=new T.CatmullRomCurve3(P.map(p=>new T.Vector3(p[0],0,p[1])),false,'centripetal'),len=c.getLength();U={t:0,c,T:clamp(len/8,3,14),y:samp(R.y,L),d0:st.d}}
  function turning(dt){if(!U)return null;U.t+=dt/U.T;if(U.t>=1){U=null;return null}
    const e=t=>t<.25?t*(.55+1.8*t)/1:t,t=clamp(e(U.t),0,1),k=sm(.72,1,U.t),a=U.c.getPointAt(t),b=U.c.getPointAt(Math.min(1,t+.03)),X=mix(a.x,samp(R.x,st.d),k),Z=mix(a.z,samp(R.z,st.d),k),l=land(X,Z);
    let w=Math.atan2(b.x-a.x,b.z-a.z);if(t>.965)w=st.yaw;let h=hdg(st.d)-w;h-=Math.round(h/6.28319)*6.28319;
    return[X,l.d<5?l.b+.02:ground(X,Z)+.08,Z,w+h*k]}
  const time=t=>(t>=3600?(t/3600|0)+':'+String((t/60|0)%60).padStart(2,'0'):(t/60|0))+':'+String(t%60).padStart(2,'0');
  function poll(){
    try{A=JSON.parse(App.state())}catch(e){return}at=performance.now();
    const on=!!A.riding;document.body.classList.toggle('riding',on);
    keys.querySelectorAll('.pre').forEach(b=>b.hidden=on);keys.querySelectorAll('.go').forEach(b=>b.hidden=!on);
    document.querySelectorAll('.live').forEach(b=>b.hidden=!on);$('nw').hidden=!on;
    if(on&&A.lap!==undefined){if(A.lap>lap)turnStart();lap=A.lap}else if(!on)lap=0;ask.hidden=!(on&&A.ask);$('note').hidden=!(on&&A.message);$('note').textContent=A.message||'';
    if(on){$('ks').hidden=!A.canSkip;$('kp').textContent=A.paused?'Resume':'Pause';$('level').textContent=A.level;
      $('aw').textContent=A.watts<0?'–':A.watts;$('at').textContent=A.target?'target '+A.target:'power';$('ac').textContent=A.cadence<0?'–':A.cadence;$('ah').textContent=A.hr>0?A.hr:'–';
      $('nc').textContent=time(A.time|0);$('stepline').hidden=!A.step;$('stepline').textContent=A.step+(A.left?', '+A.left+' left':'')}
    else $('stepline').hidden=true;
    const k=[on,!!A.step,A.canSkip,innerWidth].join();if(k!==shown){shown=k;setTimeout(size,0)}
  }
  /* between updates, roll on at the last known speed and close any gap gently */
  function step(dt){
    if(!A.riding||A.d===undefined){st.v=0;return}
    const goal=A.d+A.v*Math.min(2,(performance.now()-at+A.age)/1000);
    if(Math.abs(goal-st.d)>60){st.d=clamp(goal,0,R.len);st.yaw=null;st.k=null}
    st.v+=(A.v-st.v)*Math.min(1,dt*3);
    const was=st.d;st.d=clamp(st.d+Math.max(0,st.v*dt+(goal-st.d)*Math.min(1,dt*1.5)),0,R.len);
    if(A.cadence>0&&A.watts>0)st.crank+=dt*A.cadence/60*6.2832;st.wheel+=(st.d-was)/.34;st.t=A.time||0;
  }
  function loaded(){
    const y=[],vmax=[];for(let i=0;i<R.n;i++){y.push(+R.y[i].toFixed(2));vmax.push(+Math.min(25,bendMax(i*STEP)).toFixed(1))}
    App.route(JSON.stringify({key:pick,name:R.name,y,vmax,d:st.d}));setTimeout(poll,120);
  }
  /* private route packs ({pack:1,name,route,map}) stay on the phone */
  const db=()=>new Promise((ok,no)=>{const q=indexedDB.open('rides',1);q.onupgradeneeded=()=>q.result.createObjectStore('packs');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
  const tx=async(mode,f)=>{const d=await db();return new Promise((ok,no)=>{const q=f(d.transaction('packs',mode).objectStore('packs'));q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})};
  function addPack(p){const k='pack-'+p.name;extra[k]=p.route;if(p.map)maps[k]=p.map;if(![...$('pick').options].some(o=>o.value===k)){const o=document.createElement('option');o.value=k;o.textContent=p.name;$('pick').append(o)}return k}
  async function importPack(f){say('Building the road…');await new Promise(r=>setTimeout(r,60));
    try{const p=JSON.parse(await f.text());if(p.pack!==1||!p.name||!p.route||!Array.isArray(p.route.pts))throw Error('That file is not a ride pack.');
      await tx('readwrite',o=>o.put(p,p.name));await choose(addPack(p),0);say('')}catch(e){say(e instanceof SyntaxError?'That file could not be read.':e.message);setTimeout(()=>say(''),4500)}}
  async function begin(s){
    try{for(const p of await tx('readonly',o=>o.getAll()))addPack(p)}catch(e){console.warn('Saved rides: '+e)}
    poll();const have=k=>[...$('pick').options].some(o=>o.value===k),k=A.key&&have(A.key)?A.key:have(s.pick)?s.pick:'champlain';
    try{await choose(k,A.key===k?A.d:undefined)}catch(e){console.warn(e);await choose('champlain',0)}
    setInterval(poll,250);
  }
  return{turning,step,loaded,importPack,begin,on:()=>!!A.riding};
})();
