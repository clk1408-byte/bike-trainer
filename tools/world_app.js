/* ---------- Inside the Android app: RideService owns the ride, this page draws it ---------- */
const APP=(()=>{
  let A={},at=0,shown='';
  const keys=document.createElement('div');keys.id='keys';
  keys.innerHTML='<button data-p="numbers" class="pre">'+(window.LAPTOP?'Setup':'Back')+'</button><button data-p="start" class="pre main">Start ride</button>'
    +'<button data-p="easier" class="go">Easier</button><span id="level" class="go"></span><button data-p="harder" class="go">Harder</button>'
    +'<button data-p="pause" class="go" id="kp">Pause</button><button data-p="skip" class="go" id="ks">Skip step</button><button data-p="numbers" class="go">'+(window.LAPTOP?'Setup':'Numbers')+'</button><button id="opt" aria-expanded="false" aria-controls="menu">Options</button><button data-p="finish" class="go stop">Finish</button>'+(window.LAPTOP?'<button data-p="full">Full screen</button>':'');
  $('dash').append(keys);
  /* the choices that would crowd the dashboard: opened by Options, gone again with a click anywhere else */
  const menu=document.createElement('div');menu.id='menu';menu.hidden=true;menu.setAttribute('role','dialog');menu.setAttribute('aria-label','Options');document.body.append(menu);
  const draftB=document.createElement('button');draftB.id='draft';{const h=document.createElement('div');h.className='mh';h.innerHTML='<b>Options</b><button id="menux">Close</button>';menu.append(h,$('cam'),$('season'),$('traffic'),$('carsound'),CROWD.sel,draftB)}
  const openMenu=on=>{menu.hidden=!on;$('opt').setAttribute('aria-expanded',on);if(on)$('cam').focus({preventScroll:true})};
  $('opt').onclick=e=>{e.stopPropagation();openMenu(menu.hidden)};$('menux').onclick=()=>{openMenu(false);$('opt').focus({preventScroll:true})};
  addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&e.target!==$('opt'))openMenu(false)});
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){openMenu(false);e.stopImmediatePropagation()}},true);
  let draft=true;const paintDraft=()=>{draftB.textContent='Drafting: '+(draft?'on':'off');draftB.setAttribute('aria-pressed',draft)};paintDraft();
  draftB.onclick=()=>{draft=!draft;paintDraft();A.draft=draft;if(App.option)App.option('draft',draft);setTimeout(poll,120)};
  /* the drafting sign: green in the slipstream, white when it is close enough to go for */
  const zone=document.createElement('div');zone.id='zone';zone.hidden=true;zone.setAttribute('role','status');zone.innerHTML='<b></b><span></span><i><u></u></i>';document.body.append(zone);
  function showZone(){const s=A.shelter||0,g=A.ahead||0,on=A.riding&&A.draft!==false&&!A.paused&&(s>.02||g>12&&g<30);zone.hidden=!on;if(!on)return;const y=s>.02;zone.classList.toggle('in',y);zone.children[0].textContent=y?'Drafting':'Draft zone';zone.children[1].textContent=y?Math.round(s*100)+'% less wind':Math.max(1,Math.round(g-12))+' m ahead';zone.querySelector('u').style.width=Math.round(s/.3*100)+'%'}
  const note=document.createElement('div');note.id='note';note.hidden=true;note.setAttribute('role','status');document.body.append(note);
  const ask=document.createElement('div');ask.id='ask';ask.hidden=true;ask.setAttribute('role','dialog');ask.setAttribute('aria-labelledby','askt');
  ask.innerHTML='<b id="askt">You rode the whole route!</b><span>Ride it again?</span><div><button data-p="done">No, finish</button><button data-p="again" class="main">Yes, again</button></div>';document.body.append(ask);
  keys.onclick=ask.onclick=e=>{const p=e.target.dataset.p;if(p){App.press(p);setTimeout(poll,120)}};
  /* another lap: the bike swings round from the finish to the start instead of jumping */
  let lap=0,U=null;
  function turnStart(){const L=R.len,at=d=>[samp(R.x,clamp(d,0,L)),samp(R.z,clamp(d,0,L))],s0=at(0),e0=at(L);st.d=0;st.k=null;{const g=Math.hypot(e0[0]-s0[0],e0[1]-s0[1]);if(R.ring&&g<20){U=null;return}if(g>400){st.yaw=null;U=null;return}}
    // the last stretch of road that brings us back past the start
    let near=L,m=1e9;for(let d=L;d>L-600&&d>0;d-=5){const p=at(d),q=Math.hypot(p[0]-s0[0],p[1]-s0[1]);if(q<m-.5){m=q;near=d}}
    const b=at(L-8),l=Math.hypot(e0[0]-b[0],e0[1]-b[1])||1,f=[(e0[0]-b[0])/l,(e0[1]-b[1])/l],n=[f[1],-f[0]],P=[e0];
    for(let a=.25;a<=3.2;a+=.42)P.push([0,1].map(i=>e0[i]+f[i]*4.2*Math.sin(a)+n[i]*2.1*(1-Math.cos(a)))); // a tight turn to the left
    for(let d=L-9;d>near;d-=9){const p=at(d),q=at(d-4),r=Math.hypot(q[0]-p[0],q[1]-p[1])||1;P.push([p[0]-(q[1]-p[1])/r*1.2,p[1]+(q[0]-p[0])/r*1.2])}
    P.push(at(3),at(14));const c=new T.CatmullRomCurve3(P.map(p=>new T.Vector3(p[0],0,p[1])),false,'centripetal'),len=c.getLength();U={t:0,c,T:clamp(len/8,3,14),y:samp(R.y,L),d0:st.d}}
  function turning(dt){if(!U)return R.fine?FARM.fine(st.d,offset(dt)):null;U.t+=dt/U.T;if(U.t>=1){U=null;return null}
    const e=t=>t<.25?t*(.55+1.8*t)/1:t,t=clamp(e(U.t),0,1),k=sm(.72,1,U.t),a=U.c.getPointAt(t),b=U.c.getPointAt(Math.min(1,t+.03)),X=mix(a.x,samp(R.x,st.d),k),Z=mix(a.z,samp(R.z,st.d),k),l=land(X,Z);
    let w=Math.atan2(b.x-a.x,b.z-a.z);if(t>.965)w=st.yaw;let h=hdg(st.d)-w;h-=Math.round(h/6.28319)*6.28319;
    return[X,l.d<5?l.b+.02:ground(X,Z)+.08,Z,w+h*k]}
  /* you, and whoever rides with you */
  let off=1.5,aside=0;const glide=(a,b,dt)=>a+clamp((b-a)*Math.min(1,dt*2.2),-1.5*dt,1.5*dt);
  const offset=(dt,U)=>{const quiet=U||!R.fine&&PLACES.quiet(Math.round(st.d/STEP),0),w=quiet?1.5:FARM.ride();aside=glide(aside,shift('me',st.d),dt||0);off=dt?off+(w-off)*Math.min(1,dt*.9):w;return off-aside*(quiet&&w<2?.6:1)};
  /* passing: whoever comes up faster from behind swings out to the left, goes by, and moves back in front.
     On a narrow road the other one also makes a little room. */
  const passing=new Map();
  function overtakes(l){const live=new Set();for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){let a=l[i],b=l[j];const key=a.id<b.id?a.id+'|'+b.id:b.id+'|'+a.id;live.add(key);let p=passing.get(key);
      if(p){const f=a.id===p?a:b,o=f===a?b:a,lead=f.d-o.d;if(lead>4.5||lead<-22||lead<-4&&f.v<=o.v+.05)passing.delete(key);continue}
      if(a.d>b.d)[a,b]=[b,a];const g=b.d-a.d,dv=a.v-b.v;if(g<2.4||dv>.35&&g<3.5+dv*3.6)if(g<2.4||a.v>1)passing.set(key,a.id)}
    for(const k of[...passing.keys()])if(!live.has(k))passing.delete(k)}
  function shift(id,d){let s=0;for(const[k,who]of passing){const[a,b]=k.split('|');if(a!==id&&b!==id)continue;if(who===id)s=Math.max(s,R&&R.road?1.7:1.35);else if(s===0&&!(R&&R.road))s=-.55}return s}
  let me=null;const pals=new Map();
  function riders(dt,ox,y,oz){const me0=st.real??st.d;TRAFFIC.step(dt);WILD.step(dt||0);CROWD.step(dt||0,[A.name,...(A.pals||[]).filter(f=>f.key===pick).map(f=>f.name)]);const kit=A.kit||'navy';if(!me||me.key!==kit){if(me)bike.remove(me.g);me=RIDER.make(kit);bike.add(me.g)}me.upper.visible=st.view!==1;me.pose(st.crank,st.wheel);
    overtakes([{id:'me',d:me0,v:st.v},...[...pals].filter(([,p])=>p.f&&Math.abs(p.d-me0)<200).map(([id,p])=>({id,d:p.d,v:p.f.v}))]);
    const seen=new Set(),mine=(A.lap||0)*R.len+me0;let k=0,side=1.5;for(const f of A.pals||[]){if(f.key!==pick)continue;seen.add(f.id);let p=pals.get(f.id);
      if(p&&p.r.key!==(RIDER.KITS[f.kit]?f.kit:'navy')&&p.want!==f.kit){drop(f.id);p=null}
      if(!p){const r=RIDER.make(f.kit),t=RIDER.tag();t.scale.set(2.2,.55,1);r.g.add(t);scene.add(r.g);p={r,t,d:f.d,yaw:null,cr:Math.random()*6,o:1.5,want:f.kit};pals.set(f.id,p)}
      // roll on between updates, and close any gap gently
      const goal=clamp(f.d+f.v*Math.min(3,(performance.now()-at+f.age)/1000),0,R.len),was=p.d;if(Math.abs(goal-p.d)>60)p.d=goal;else p.d=clamp(p.d+f.v*dt+(goal-p.d-f.v*dt)*Math.min(1,dt*1.5),0,R.len);
      const gap=f.lap*R.len+p.d-mine;p.gap=gap;p.f=f;if(p.d>was&&f.w>0&&f.v>.1)p.cr+=dt*8.6;p.roll=(p.roll||0)+Math.max(0,p.d-was)/.34;
      const far=Math.abs(p.d-me0),tail=me0-p.d;p.b=(p.b??FARM.ride())+(FARM.ride()+(tail>0&&tail<9&&!passing.has('me|'+f.id)&&!passing.has(f.id+'|me')?.8:0)-(p.b??FARM.ride()))*Math.min(1,dt*2);p.s=glide(p.s||0,shift(f.id,p.d),dt);p.o=p.b-p.s;p.r.g.visible=far<900;if(!p.r.g.visible)continue;
      const vd=FARM.warp(p.d),F=FARM.fine(vd,p.o),a=clamp(vd-3,0,R.len),b=clamp(vd+9,0,R.len),w=F?F[3]:Math.atan2(samp(R.x,b)-samp(R.x,a),samp(R.z,b)-samp(R.z,a));if(p.yaw===null)p.yaw=w;let q=w-p.yaw;q-=Math.round(q/6.28319)*6.28319;p.yaw+=q*Math.min(1,dt*(F?11:4));
      if(F)p.r.g.position.set(F[0],F[1],F[2]);else p.r.g.position.set(samp(R.x,vd)-Math.cos(p.yaw)*p.o,samp(R.y,vd),samp(R.z,vd)+Math.sin(p.yaw)*p.o);p.r.g.rotation.set(-Math.atan(slope(p.d)),p.yaw,0,'YXZ');p.r.pose(p.cr,p.roll);
      const z=clamp(cam.position.distanceTo(p.r.g.position)/9,1,26);p.t.scale.set(1.5*z,.375*z,1);p.t.position.set(0,2.05+.2*z,0);p.t.visible=!(st.view===1&&far<3);p.t.write(f.name+(far>25?' '+dist(gap):''))}
    for(const id of[...pals.keys()])if(!seen.has(id))drop(id)}
  function drop(id){const p=pals.get(id);scene.remove(p.r.g);p.r.g.traverse(o=>{if(o.isMesh)o.geometry.dispose();if(o.material){if(o.material.map)o.material.map.dispose();o.material.dispose()}});pals.delete(id)}
  const dist=m=>{const a=Math.abs(m);return a<1000?Math.round(a)+' m':(a/1000).toFixed(1)+' km'};
  const list=document.createElement('div');list.id='pals';list.hidden=true;$('dash').prepend(list);
  list.onclick=e=>{const b=e.target.closest('button');if(!b)return;const p=pals.get(b.dataset.id);if(p&&!A.riding)seek(p.d)};
  function showPals(){const l=A.pals||[];list.hidden=!A.group;if(!A.group)return;const t=[];
    if(!l.length)t.push('<span>'+esc(A.group)+'</span>');
    for(const f of l){const p=pals.get(f.id),g=p&&p.gap;let s='<span><b>'+esc(f.name)+'</b> ';
      if(f.key!==pick)s+=f.key?'on another route':'connected';else if(p){s+=Math.abs(g)<2.5?'beside you':dist(g)+(g>0?' ahead':' behind');s+=f.riding?' · '+(f.w|0)+' W':' · waiting'}
      s+='</span>';if(!A.riding&&p&&Math.abs(g)>=8)s+='<button data-id="'+esc(f.id)+'">Go to '+esc(f.name)+'</button>';t.push(s)}
    const h=t.join('');if(h!==list.dataset.h){list.dataset.h=h;list.innerHTML=h}}
  const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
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
    if(A.draft!==undefined&&A.draft!==draft){draft=!!A.draft;paintDraft()}showZone();
    showPals();del.hidden=on||!pick.startsWith('pack-');
    const k=[on,!!A.step,A.canSkip,innerWidth,!!A.group,(A.pals||[]).length].join();if(k!==shown){shown=k;setTimeout(size,0)}
  }
  /* between updates, roll on at the last known speed and close any gap gently */
  function step(dt){
    if(!A.riding||A.d===undefined){st.v=0;return}
    const goal=A.d+A.v*Math.min(2,(performance.now()-at+A.age)/1000);
    if(Math.abs(goal-st.d)>60){st.d=clamp(goal,0,R.len);st.yaw=null;st.k=null}
    st.v+=(A.v-st.v)*Math.min(1,dt*3);
    const was=st.d;st.d=clamp(st.d+Math.max(0,st.v*dt+(goal-st.d)*Math.min(1,dt*1.5)),0,R.len);
    if(A.cadence>0&&A.watts>0&&!A.paused&&A.moving!==false)st.crank+=dt*A.cadence/60*6.2832;st.wheel+=(st.d-was)/.34;st.t=A.time||0;
  }
  function loaded(){
    const y=[],vmax=[];for(let i=0;i<R.n;i++){y.push(+R.y[i].toFixed(2));vmax.push(+Math.min(25,bendMax(i*STEP)).toFixed(1))}
    App.route(JSON.stringify({key:pick,name:R.name,y,vmax,d:st.d}));setTimeout(poll,120);
  }
  /* take an imported route off the phone; asks twice */
  const del=document.createElement('button');del.id='del';del.textContent='Remove this route';del.hidden=true;$('btns').append(del);let sure=0;
  del.onclick=async()=>{if(!sure){del.textContent='Tap again to remove';sure=setTimeout(()=>{sure=0;del.textContent='Remove this route'},4000);return}clearTimeout(sure);sure=0;del.textContent='Remove this route';const k=pick,n=k.slice(5);
    try{await tx('readwrite',o=>o.delete(n));delete extra[k];delete maps[k];const o=[...$('pick').options].find(o=>o.value===k);if(o)o.remove();await choose('champlain',0)}catch(e){console.warn('Remove: '+e);say('That route could not be removed.')}};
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
  return{passing,where:id=>id?pals.get(id)&&{d:pals.get(id).d,o:pals.get(id).o}:{d:st.d,o:off-aside},offset,riders,turning,step,loaded,importPack,begin,on:()=>!!A.riding};
})();
