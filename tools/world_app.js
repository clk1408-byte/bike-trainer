/* ---------- Inside the Android app: RideService owns the ride, this page draws it ---------- */
const APP=(()=>{
  let A={},at=0,shown='';
  const keys=document.createElement('div');keys.id='keys';
  keys.innerHTML='<button data-p="numbers" class="pre">Back</button><button data-p="start" class="pre main">Start ride</button>'
    +'<button data-p="easier" class="go">Easier</button><span id="level" class="go"></span><button data-p="harder" class="go">Harder</button>'
    +'<button data-p="pause" class="go" id="kp">Pause</button><button data-p="skip" class="go" id="ks">Skip step</button><button data-p="numbers" class="go">Numbers</button><button data-p="finish" class="go stop">Finish</button>';
  $('dash').append(keys);
  const note=document.createElement('div');note.id='note';note.hidden=true;note.setAttribute('role','status');document.body.append(note);
  keys.onclick=e=>{const p=e.target.dataset.p;if(p){App.press(p);setTimeout(poll,120)}};
  const time=t=>(t>=3600?(t/3600|0)+':'+String((t/60|0)%60).padStart(2,'0'):(t/60|0))+':'+String(t%60).padStart(2,'0');
  function poll(){
    try{A=JSON.parse(App.state())}catch(e){return}at=performance.now();
    const on=!!A.riding;document.body.classList.toggle('riding',on);
    keys.querySelectorAll('.pre').forEach(b=>b.hidden=on);keys.querySelectorAll('.go').forEach(b=>b.hidden=!on);
    document.querySelectorAll('.live').forEach(b=>b.hidden=!on);$('nw').hidden=!on;
    $('note').hidden=!(on&&A.message);$('note').textContent=A.message||'';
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
  return{step,loaded,importPack,begin,on:()=>!!A.riding};
})();
