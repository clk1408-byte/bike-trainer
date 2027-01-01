/* ---------- Inside the Android app: RideService owns the ride, this page draws it ---------- */
const APP=(()=>{
  let A={},at=0,shown='',rode=false,asked=0,badges=0,wait=false; // wait: no world yet, none has been chosen
  const keys=document.createElement('div');keys.id='keys';
  keys.innerHTML=(window.LAPTOP?'<button data-p="worlds" class="pre">Back</button>':'')+'<button data-p="worlds" class="go" id="kw" hidden>Back</button><button data-p="numbers" class="pre">'+(window.LAPTOP?'Home':'Back')+'</button><button data-p="start" class="pre main">Start ride</button><button id="lb" class="pre">Leaderboard</button>'
    +'<button data-p="easier" class="go">Easier</button><span id="level" class="go"></span><button data-p="harder" class="go">Harder</button>'
    +'<button data-p="pause" class="go" id="kp">Pause</button><button data-p="skip" class="go" id="ks">Skip step</button>'+(window.LAPTOP?'<button data-p="numbers" class="go">Home</button>':'')+'<button id="shot" class="go">Photo</button><button id="opt" aria-expanded="false" aria-controls="menu">Options</button><button data-p="finish" class="go stop">Finish</button>'+(window.LAPTOP?'<button data-p="full">Full screen</button>':'');
  $('dash').append(keys);
  /* a workout: its step and what comes next in words, and the whole of it as a small chart where the hill profile was */
  const wk=document.createElement('div');wk.id='wk';wk.hidden=true;wk.setAttribute('role','img');wk.setAttribute('aria-label','The workout, and where you are in it');$('prof').append(wk);let plan='';
  const zoneInk=p=>p<56?'#6b7785':p<76?'#3b82f6':p<88?'#2bb673':p<106?'#e0a81e':p<121?'#f07a2b':'#e5484d';
  function workout(on){
    const c=on&&A.chart;wk.hidden=!c;document.body.classList.toggle('workout',!!c);if(!c){plan='';return}
    const total=c.reduce((t,s)=>t+s[0],0),k=JSON.stringify(c),X=t=>+(1000*t/total).toFixed(1);
    if(k!==plan){plan=k;const top=Math.max(120,...c.map(s=>Math.max(s[1],s[2])*1.05)),Y=v=>+(100-100*v/top).toFixed(1);let t=0;
      wk.innerHTML='<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">'+c.map(([secs,from,to,erg])=>{const a=X(t),b=X(t+=secs)-2;return'<path d="M'+a+' 100V'+Y(erg?from:100)+'L'+b+' '+Y(erg?to:100)+'V100Z" fill="'+(erg?zoneInk(Math.max(from,to)):'#8b5cf6')+'"/>'}).join('')+'<rect class="done" x="0" y="0" height="100"/><rect class="at" y="0" width="4" height="100"/></svg>'}
    const x=X(Math.min(A.pos,total));wk.querySelector('.done').setAttribute('width',x);wk.querySelector('.at').setAttribute('x',Math.min(996,Math.max(0,x-2)));
  }
  /* a guided run: the speed to set the treadmill to, large, beside your own, and what comes next */
  const co=document.createElement('div');co.id='coach';co.hidden=true;co.setAttribute('role','status');co.innerHTML='<div><span><b></b><small>set, km/h</small></span><span><b></b><small>you, km/h</small></span></div><p></p><p></p>';document.body.append(co);
  function coach(on){const c=on&&A.coach;co.hidden=!c;document.body.classList.toggle('coached',!!c);if(!c)return;const[t,y]=co.querySelectorAll('b'),[s,n]=co.querySelectorAll('p'),put=(e,v)=>{if(e.textContent!==v)e.textContent=v};
    put(t,c.target);put(y,c.you);put(s,[c.say,c.incline].filter(Boolean).join(' · '));s.className=c.say==='On target'?'ok':'';put(n,c.next);n.className=c.soon?'soon':''}
  /* the choices that would crowd the dashboard: opened by Options, gone again with a click anywhere else */
  const menu=document.createElement('div');menu.id='menu';menu.hidden=true;menu.setAttribute('role','dialog');menu.setAttribute('aria-label','Options');document.body.append(menu);
  const speedB=document.createElement('button'),draftB=document.createElement('button'),photoB=document.createElement('button');draftB.id='draft';photoB.id='autophoto';{const h=document.createElement('div');h.className='mh';h.innerHTML='<b>Options</b><button id="menux">Close</button>';menu.append(h,$('cam'),$('season'),$('traffic'),CROWD.sel,WEEKEND.sel,COMPANY.sel,draftB,photoB,RIVAL.raceB,RIVAL.ghostB,AIR.but,CARDS.but,PLACE.but,speedB)}
  menu.insertBefore(SURPRISE.but,speedB);menu.insertBefore(STADIUM.but,speedB);menu.insertBefore(TOUR.but,speedB);
  /* the running track is offered only when you run */
  const track=document.createElement('option');track.value='athens';track.textContent='Athens stadium, 400 m track';track.hidden=track.disabled=true;$('pick').append(track);let leaving=false;
  const openMenu=on=>{menu.hidden=!on;$('opt').setAttribute('aria-expanded',on);if(on)$('cam').focus({preventScroll:true})};
  $('opt').onclick=e=>{e.stopPropagation();openMenu(menu.hidden)};$('menux').onclick=()=>{openMenu(false);$('opt').focus({preventScroll:true})};
  addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&e.target!==$('opt'))openMenu(false)});
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){openMenu(false);e.stopImmediatePropagation()}},true);
  let draft=true;const paintDraft=()=>{draftB.textContent='Drafting: '+(RIVAL.on()?'off in race mode':draft?'on':'off');draftB.setAttribute('aria-pressed',draft&&!RIVAL.on());draftB.disabled=RIVAL.on()};paintDraft();
  draftB.onclick=()=>{draft=!draft;paintDraft();A.draft=draft;if(App.option)App.option('draft',draft);setTimeout(poll,120)};
  let auto=true;const paintAuto=()=>{photoB.textContent='Ride photos: '+(auto?'on':'off');photoB.setAttribute('aria-pressed',auto)};paintAuto();
  photoB.onclick=()=>{auto=!auto;paintAuto();A.photos=auto;if(App.option)App.option('photos',auto)};
  /* how well this device keeps up: off by default. The big number is the average of this ride */
  const sp=document.createElement('div');sp.id='speed';sp.hidden=!store.get('speed');document.body.append(sp);speedB.id='speedo';let spT=0;
  const bytes=()=>{let n=0;const seen=new Set(),tex=new Set();scene.traverse(o=>{const g=o.geometry;if(g&&!seen.has(g)){seen.add(g);for(const k in g.attributes){const a=g.attributes[k];n+=a.array?a.array.byteLength:0}if(g.index)n+=g.index.array.byteLength}if(o.instanceMatrix)n+=o.instanceMatrix.array.byteLength;for(const m of[].concat(o.material||[]))if(m.map&&m.map.image&&!tex.has(m.map)){tex.add(m.map);n+=(m.map.image.width*m.map.image.height||0)*5.3}});return n};
  const paintSpeed=()=>{speedB.textContent='Frame rate: '+(sp.hidden?'off':'on');speedB.setAttribute('aria-pressed',!sp.hidden)};paintSpeed();
  function showSpeed(){if(sp.hidden||performance.now()-spT<2000)return;spT=performance.now();const s=LOOK.speed,f=v=>v?v.toFixed(0):'–',heap=performance.memory?performance.memory.usedJSHeapSize:0,mb=(heap+bytes()+(R&&R.scan?SCAN.stat().held:0))/1e6;
    sp.innerHTML='<b>'+f(s.mean)+'</b> frames a second on average<br>now '+f(s.now)+', lowest '+f(s.low)+' · detail '+s.level+' of '+s.of+'<br>about '+mb.toFixed(0)+' MB in use'}
  speedB.onclick=()=>{sp.hidden=!sp.hidden;store.set('speed',sp.hidden?0:1);LOOK.speed.reset();spT=0;paintSpeed();showSpeed()};
  /* a picture of the ride: from in front of the rider, from behind, or just as the screen shows it */
  let shots=null,saidT=0;const tell=document.createElement('div');tell.id='tell';tell.hidden=true;tell.setAttribute('role','status');document.body.append(tell);
  const toast=t=>{tell.textContent=t;tell.hidden=false;clearTimeout(saidT);saidT=setTimeout(()=>tell.hidden=true,2600)};
  function photo(from,text,self){
    if(!App.photo||!me)return;const p=cam.position.clone(),q=cam.quaternion.clone(),v=cam.view&&{...cam.view},up=me.upper.visible;
    if(from!=='screen'){const b=bike.position,w=st.yaw??hdg(st.d),f=from==='front'?5.6:-7.2,o=from==='front'?1.7:1.3,X=b.x+Math.sin(w)*f+Math.cos(w)*o,Z=b.z+Math.cos(w)*f-Math.sin(w)*o;
      cam.position.set(X,Math.max(b.y+(from==='front'?1.55:2.5),ground(X,Z)+.9),Z);from==='front'?cam.lookAt(b.x,b.y+1.05,b.z):cam.lookAt(b.x+Math.sin(w)*9,b.y+1.2,b.z+Math.cos(w)*9);me.upper.visible=true;cam.clearViewOffset();cam.updateMatrixWorld()}
    ren.render(scene,cam);const s=ren.domElement,k=Math.min(1,1920/Math.max(s.width,s.height)),c=document.createElement('canvas'),W=c.width=Math.round(s.width*k),H=c.height=Math.round(s.height*k),g=c.getContext('2d'),u=Math.min(W,H)/720;g.drawImage(s,0,0,W,H);
    if(from!=='screen'){cam.position.copy(p);cam.quaternion.copy(q);me.upper.visible=up;cam.view=v||null;cam.updateProjectionMatrix();cam.updateMatrixWorld();ren.render(scene,cam)}
    const l=g.createLinearGradient(0,H-120*u,0,H);l.addColorStop(0,'rgba(8,26,54,0)');l.addColorStop(1,'rgba(8,26,54,.8)');g.fillStyle=l;g.fillRect(0,H-120*u,W,120*u);g.fillStyle='#fff';g.textBaseline='alphabetic';
    g.font='800 '+27*u+'px system-ui,sans-serif';g.fillText(text||R.name,22*u,H-48*u,W-44*u);g.font='600 '+18*u+'px system-ui,sans-serif';g.fillText((text?R.name+' · ':'')+(st.d/1000).toFixed(1)+' km · '+Math.round(st.v*3.6)+' km/h',22*u,H-22*u,W*.6);
    g.font='500 '+11*u+'px system-ui,sans-serif';g.textAlign='right';g.fillText('GPX Ride World',W-14*u,H-10*u,W*.6);
    App.photo(c.toDataURL('image/jpeg',.88),text||R.name,!!self);toast(self?'Photo taken: '+(text||R.name):'Photo taken')}
  $('shot').onclick=()=>photo('screen','',false);
  /* the app takes a few by itself: early on, half way, at the highest point, beside an animal, and at the finish */
  function moments(){
    if(!A.riding){shots=null;return}if(!shots){let t=0;for(let i=0;i<R.n;i++)if(R.y[i]>R.y[t])t=i;shots={done:new Set(),d:st.d,top:R.hi-R.lo>25&&t>60&&t<R.n-60?t*STEP:-1}}
    const was=shots.d;shots.d=st.d;if(!auto||A.demo||!A.moving&&!A.ask||document.hidden||U)return;const once=(k,from,t)=>{if(!shots.done.has(k)&&shots.done.size<8){shots.done.add(k);photo(from,t,true)}},over=x=>was<x&&st.d>=x&&st.d-was<60;
    if(A.time>=180&&st.v>2)once('start','front','');if(over(shots.top))once('top'+A.lap,'road','Highest point: '+Math.round(R.hi)+' m');if(R.len>6000&&over(R.len/2))once('half'+A.lap,'front','Half way');
    if(over(R.len-12))once('end'+A.lap,'front','Finish');const w=WILD.live.find(q=>q.d-st.d>8&&q.d-st.d<32&&!q.gone);if(w)once('wild','road',{deer:'A deer beside the road',fox:'A fox beside the road',wolf:'A wolf beside the road',squirrel:'A squirrel beside the road',elk:'Elk beside the road',ram:'Bighorn sheep beside the road',ewe:'Bighorn sheep beside the road',bull:'A bull elk beside the road'}[w.kind]||'');const b=WILD.live.find(q=>q.kind==='bear'&&q.mode==='over'&&q.d-st.d>8&&q.d-st.d<45&&Math.abs(q.o)<3);if(b)once('bear','road','A black bear runs across the road');else if(HILLS.seen())once('wild','road',HILLS.seen())}
  /* the leaderboard */
  const lb=document.createElement('div');lb.id='board';lb.hidden=true;lb.setAttribute('role','dialog');lb.setAttribute('aria-label','Leaderboard');document.body.append(lb);let lbs='';
  const nth=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th'),day=t=>new Date(t*1000).toLocaleDateString([],{day:'numeric',month:'short',year:'numeric'});
  function showBoard(){if(lb.hidden)return;const b=A.board&&A.board.key===rkey()?A.board:{top:[],note:'Loading…'},s=JSON.stringify(b)+R.name;if(s===lbs)return;lbs=s;
    lb.innerHTML='<div class="mh"><b>'+esc(R.name)+'</b><button>Close</button></div><p>'+esc(b.note||(b.shared?'Everybody’s top ten, by average speed':'Your ten best laps on this '+(window.LAPTOP?'laptop':'phone')))+'</p>'
      +(b.top.length?'<table><thead><tr><th></th><th>Rider</th><th>km/h</th><th>Time</th><th>Watts</th><th>Date</th></tr></thead><tbody>'+b.top.map((r,i)=>'<tr'+(r.me&&b.shared?' class="me"':'')+'><td>'+esc(r.place||i+1)+'</td><td>'+esc(r.name)+'</td><td><b>'+(+r.kmh).toFixed(1)+'</b></td><td>'+time(r.secs|0)+'</td><td>'+(r.w|0)+'</td><td>'+day(r.at)+'</td></tr>').join('')+'</tbody></table>':b.note?'':'<p>Nobody has finished this route yet. The first place is free.</p>')
      +'<p class="s">Ride the whole route, start to finish, to get on it. The clock keeps running while you pause. Practice rides don\'t count.'+'</p>'+(b.as?'<p class="s">Your laps show as '+esc(b.as)+'. Change the name or turn it off '+(window.LAPTOP?'in Settings on the home page':'in Settings')+'.</p>':'')+(b.join&&App.join?'<p>Your laps aren’t on it yet. <button class="join">Add my laps</button></p>':'')}
  const openBoard=on=>{lb.hidden=!on;if(on){lbs='';if(App.board)App.board(rkey());showBoard();setTimeout(()=>{poll();const b=lb.querySelector('button');if(b)b.focus()},150)}else $('lb').focus({preventScroll:true})};
  $('lb').onclick=()=>openBoard(true);lb.onclick=e=>{if(e.target.className==='join'){App.join();setTimeout(poll,120)}else if(e.target.tagName==='BUTTON')openBoard(false)};
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!lb.hidden){openBoard(false);e.stopImmediatePropagation()}},true);
  function askText(){if(R.velo&&A.track&&A.track.state===2)return A.track.title+' '+A.track.text+'. Race again?';const l=A.last,b=A.board,m=l&&b&&b.shared&&b.key===rkey()&&!b.note&&b.top.find(r=>r.me);if(!l)return'Ride it again?';const p=l.secs-(l.moving??l.secs)>4?' with your pauses':'',on=m&&(m.place<11?nth(m.place)+' on the leaderboard':nth(m.place)+', just outside the top ten');
    return time(l.secs)+p+', '+(+l.kmh).toFixed(1)+' km/h. '+(!m?'':m.kmh>l.kmh+.02?'Your best lap is still '+time(m.secs)+', '+on+'. ':'You are '+on+'! ')+'Ride it again?'}
  /* the drafting sign: green in the slipstream, white when it is close enough to go for */
  const zone=document.createElement('div');zone.id='zone';zone.hidden=true;zone.setAttribute('role','status');zone.innerHTML='<b></b><span></span><i><u></u></i>';document.body.append(zone);
  function showZone(){const s=A.shelter||0,g=A.ahead||0,on=A.riding&&A.draft!==false&&!RIVAL.on()&&!A.paused&&(s>.02||g>12&&g<30);zone.hidden=!on;if(!on)return;const y=s>.02;zone.classList.toggle('in',y);zone.children[0].textContent=y?'Drafting':'Draft zone';zone.children[1].textContent=y?Math.round(s*100)+'% less wind':Math.max(1,Math.round(g-12))+' m ahead';zone.querySelector('u').style.width=Math.round(s/.3*100)+'%'}
  const note=document.createElement('div');note.id='note';note.hidden=true;note.setAttribute('role','status');document.body.append(note);
  const ask=document.createElement('div');ask.id='ask';ask.hidden=true;ask.setAttribute('role','dialog');ask.setAttribute('aria-labelledby','askt');
  ask.innerHTML='<b id="askt">You rode the whole route!</b><span>Ride it again?</span><div><button data-p="done">No, finish</button><button data-p="again" class="main">Yes, again</button></div>';document.body.append(ask);
  keys.onclick=ask.onclick=e=>{const p=e.target.dataset.p;if(p==='start'&&loadingRide){if(!early)early=setInterval(()=>{if(loadingRide)return;clearInterval(early);early=0;setTimeout(()=>{App.press('start');setTimeout(poll,120)},250)},100);say('The ride starts as soon as the road is ready.');return}if(p){App.press(p);setTimeout(poll,120)}};let early=0;
  const dropStart=()=>{clearInterval(early);early=0},worlds=()=>PICKER.open(A.me,A.run);
  /* another lap: the bike swings round from the finish to the start instead of jumping */
  let lap=0,U=null;
  function turnStart(){if(R.velo){U=null;return}const L=R.len,at=d=>[samp(R.x,clamp(d,0,L)),samp(R.z,clamp(d,0,L))],s0=at(0),e0=at(L);st.d=0;st.k=null;{const g=Math.hypot(e0[0]-s0[0],e0[1]-s0[1]);if(R.ring&&g<20){U=null;return}if(g>400){st.yaw=null;U=null;return}}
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
  const offset=(dt,U)=>{const quiet=U||!R.fine&&PLACES.quiet(Math.round(st.d/STEP),0),w=quiet?1.5:FARM.ride();aside=glide(aside,shift('me',st.d),dt||0);off=dt?off+(w-off)*Math.min(1,dt*.9):w;return SCAN.round(st.d,off-aside*(quiet&&w<2?.6:1))};
  /* passing: whoever comes up faster from behind swings out to the left, goes by, and moves back in front.
     On a narrow road the other one also makes a little room. */
  const passing=new Map();
  function overtakes(l){const live=new Set();for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){let a=l[i],b=l[j];const key=a.id<b.id?a.id+'|'+b.id:b.id+'|'+a.id;live.add(key);let p=passing.get(key);
      if(p){const f=a.id===p?a:b,o=f===a?b:a,lead=f.d-o.d;if(lead>4.5||lead<-22||lead<-4&&f.v<=o.v+.05)passing.delete(key);continue}
      if(a.d>b.d)[a,b]=[b,a];const g=b.d-a.d,dv=a.v-b.v;if(g<2.4||dv>.35&&g<3.5+dv*3.6)if(g<2.4||a.v>1)passing.set(key,a.id)}
    for(const k of[...passing.keys()])if(!live.has(k))passing.delete(k)}
  function shift(id,d){let s=id==='me'?Math.max(WEEKEND.aside(),DUTCH.aside()):0;for(const[k,who]of passing){const[a,b]=k.split('|');if(a!==id&&b!==id)continue;if(who===id)s=Math.max(s,R&&R.road?1.7:1.35);else if(s===0&&!(R&&R.road))s=-.55}return s}
  let me=null;const pals=new Map();
  /* on a treadmill you run: one of the parkway's runners, in place of the bike */
  let feet=null,stride=0;
  function runner(dt){if(!A.run){if(feet)feet.visible=false;return}
    if(!feet){const{walker,mat,shade}=WEEKEND.kit,g=walker(1,{run:1}).geo();for(const[n,v]of[['iPal',[5,0,16,20]],['iRun',[0,0,0,0]]]){const a=new T.InstancedBufferAttribute(new Float32Array(v),4);a.setUsage(T.DynamicDrawUsage);g.setAttribute(n,a)}
      feet=new T.InstancedMesh(g,mat,1);feet.setMatrixAt(0,new T.Matrix4());feet.frustumCulled=false;feet.castShadow=true;feet.customDepthMaterial=shade;bike.add(feet)}
    if(st.v>.3)stride=(stride+(dt||0)*(7.5+st.v*.4))%6.28318;const r=feet.geometry.attributes.iRun;r.setX(0,stride);r.needsUpdate=true;feet.visible=st.view!==1}
  const mine=RIDER.turner();
  function self(dt){const kit=A.kit||'navy';if(!me||me.key!==kit){if(me)bike.remove(me.g);me=RIDER.make(kit);bike.add(me.g)}me.upper.visible=st.view!==1;me.pose(st.crank,st.wheel,mine.step(dt||0,bike.position,bike.rotation.y,bike.rotation.z,st.v,st.crank,!R.velo))}
  function riders(dt,ox,y,oz){const me0=st.real??st.d;TRAFFIC.step(dt);WILD.step(dt||0);DUTCH.others((A.pals||[]).length);BOLIVIA.step(dt||0);MEXICO.step(dt||0,(A.pals||[]).length);PALM.step(dt||0);PARIS.step(dt||0);ROCKIES.step(dt||0);HILLS.step(dt||0);VISITOR.step(dt||0);WEEKEND.step(dt||0);AIRFIELD.step(dt||0);COMPANY.step(dt||0);CIRCUIT.step(dt||0);PARK.step(dt||0);STADIUM.step(dt||0);CROWD.step(dt||0,[A.name,...(A.pals||[]).filter(f=>f.key===rkey()&&f.id!=='ghost').map(f=>f.name)]);self(dt);me.g.visible=!A.run;runner(dt);
    overtakes([{id:'me',d:me0,v:st.v},...[...pals].filter(([,p])=>p.f&&Math.abs(p.d-me0)<200).map(([id,p])=>({id,d:p.d,v:p.f.v}))]);
    const K=rkey(),crowd=[[me0,off-aside]],seen=new Set(),mine=(A.lap||0)*R.len+me0;let near=0,tags=0;/* the closest riders are drawn in full, the others light */const line=(A.pals||[]).length>3?[...A.pals].sort((a,b)=>(pals.get(a.id)?.cd??1e9)-(pals.get(b.id)?.cd??1e9)):A.pals||[];for(const f of line){if(f.key!==K)continue;seen.add(f.id);let p=pals.get(f.id);
      if(p&&p.r.key!==(RIDER.KITS[f.kit]?f.kit:'navy')&&p.want!==f.kit){drop(f.id);p=null}
      if(!p){const r=f.foot?CHASER.make():RIDER.make(f.kit),t=RIDER.tag();t.scale.set(2.2,.55,1);r.g.add(t);scene.add(r.g);p={r,t,turn:RIDER.turner(),d:f.d,yaw:null,cr:Math.random()*6,o:1.5,want:f.kit};pals.set(f.id,p)}
      // roll on between updates, and close any gap gently
      const goal=clamp(f.d+f.v*Math.min(3,(performance.now()-at+f.age)/1000),0,R.len),was=p.d;if(Math.abs(goal-p.d)>60)p.d=goal;else p.d=clamp(p.d+f.v*dt+(goal-p.d-f.v*dt)*Math.min(1,dt*1.5),0,R.len);
      const gap=f.lap*R.len+p.d-mine;p.gap=gap;p.f=f;if(p.d>was&&f.w>0&&f.v>.1)p.cr+=dt*8.6;p.roll=(p.roll||0)+Math.max(0,p.d-was)/.34;
      const far=Math.abs(p.d-me0),tail=me0-p.d;p.b=(p.b??FARM.ride())+(FARM.ride()+(tail>0&&tail<9&&!passing.has('me|'+f.id)&&!passing.has(f.id+'|me')?.8:0)-(p.b??FARM.ride()))*Math.min(1,dt*2);p.s=glide(p.s||0,shift(f.id,p.d),dt);p.o=p.b-p.s;/* in a bunch: two abreast, and nobody inside anybody else */{let n=0,x=0;if(Math.abs(p.d-me0)<200){const w=p.d<40?1:-1,hit=()=>crowd.some(q=>Math.abs(q[0]-p.d-n)<1.95&&Math.abs(q[1]-p.o+x)<.8);while(Math.abs(n)<30&&hit()){x=f.foot&&R.stadium?-1.22/* a lane further out, never on the grass */:1.15;if(!hit())break;x=0;n+=w*.5}crowd.push([p.d+n,p.o-x])}p.n=p.n===undefined?n:glide(p.n,n,dt);p.x=p.x===undefined?x:glide(p.x,x,dt);p.o-=p.x}const pd=clamp(p.d+p.n,0,R.len);p.r.g.visible=far<900;if(!p.r.g.visible)continue;
      const vd=FARM.warp(pd),F=FARM.fine(vd,p.o),w=F?F[3]:way(vd);if(p.yaw===null)p.yaw=w;let q=w-p.yaw;q-=Math.round(q/6.28319)*6.28319;p.yaw+=q*Math.min(1,dt*(F?11:4));
      const head=p.yaw;if(F)p.r.g.position.set(F[0],F[1],F[2]);else{const[x,z]=soft(vd),o=SCAN.round(pd,p.o);p.r.g.position.set(x-Math.cos(head)*o,samp(R.y,vd),z+Math.sin(head)*o)}p.lean=f.foot?0:(p.lean||0)+((F?fineBank(pd,p.o,f.v):bank(vd,f.v))-(p.lean||0))*Math.min(1,dt*5);p.r.g.rotation.set(-Math.atan(slope(p.d)),head,p.lean,'YXZ');const cd=cam.position.distanceTo(p.r.g.position);p.cd=cd;const full=!f.foot&&(cd<9||cd<26&&near<1)&&!(R.mex&&A.pals.length>5&&Math.hypot(cam.position.x-R.mex.marks.angel[0],cam.position.z-R.mex.marks.angel[1])<500)/* a big group at the Angel: friends in the lighter style */&&(f.id!=='ghost'||RIVAL.room(p.full));near+=full?1:0;if(f.foot)p.r.run(dt,f.v);else{if(full!==p.full){p.full=full;if(!full&&!p.l){p.l=RIDER.lite(f.kit);p.r.g.add(p.l)}for(const o of p.r.g.children)if(o!==p.t)o.visible=(o===p.l)!==full}const tn=p.turn.step(dt,p.r.g.position,head,p.lean,f.v,p.cr);if(full)p.r.pose(p.cr,p.roll,tn);else{p.l.turn(p.cr);p.l.castShadow=cd<22}}
      const z=clamp(cd/9,.45,26);p.t.scale.set(1.5*z,.375*z,1);p.t.position.set(0,2.05+.2*z,0);p.t.visible=!(st.view===1&&far<3)&&cd>4.5&&(near+tags++<7||cd>120);p.t.write(f.name+(far>25?' '+dist(gap):''))}
    for(const id of[...pals.keys()])if(!seen.has(id))drop(id)}
  function drop(id){const p=pals.get(id);scene.remove(p.r.g);if(p.l)p.r.g.remove(p.l);p.r.g.traverse(o=>{if(o.isMesh)o.geometry.dispose();if(o.material){if(o.material.map)o.material.map.dispose();o.material.dispose()}});pals.delete(id)}
  const dist=m=>{const a=Math.abs(m);return a<1000?Math.round(a)+' m':(a/1000).toFixed(1)+' km'};
  const list=document.createElement('div');list.id='pals';list.hidden=true;list.setAttribute('role','status');$('dash').prepend(list);
  /* everybody on a bicycle here, where they are drawn: you first, then whoever rides with you. People and vehicles make room for all of them */
  const bunch=()=>[{d:st.real??st.d,v:st.v,o:off-aside},...[...pals.values()].filter(p=>p.f&&p.r.g.visible).map(p=>({d:clamp(p.d+(p.n||0),0,R.len),v:p.f.v,o:p.o}))];
  /* only trouble with the group is put into words; the riders themselves are lines on the hill profile and dots on the map */
  function showPals(){const t=A.group&&!/^Connect/.test(A.group)?A.group:'';list.hidden=!t;if(list.textContent!==t)list.textContent=t}
  const INK=['#c2187a','#0b7a4b','#7a2fb0','#00798c','#9a4a00','#b3202a','#4a5a00','#3f51b5','#8e0f5b','#006064','#5d4037'],inks=new Map();
  const ink=id=>{if(!inks.has(id)){const used=new Set([...inks].filter(([k])=>pals.has(k)).map(([,c])=>c));inks.set(id,INK.find(c=>!used.has(c))||INK[0])}return inks.get(id)};
  function marks(x,w,h){x.fillStyle='rgba(19,32,47,.35)';for(const d of A.dots||[])x.fillRect(clamp(d/R.len*w,1,w-1)-1,0,2,h);const l=[...pals].filter(([,p])=>p.f).map(([id,p])=>({X:clamp(p.d/R.len*w,1.5,w-1.5),n:p.f.name,c:ink(id),on:p.f.riding})).sort((a,b)=>a.X-b.X),rows=h>60?[[],[]]:[[]];
    for(const q of l){x.globalAlpha=q.on?1:.55;x.fillStyle=q.c;x.fillRect(q.X-1.5,0,3,h)}
    x.globalAlpha=1;const X=clamp(st.d/R.len*w,1.5,w-1.5);x.fillStyle='#13202f';x.fillRect(X-1.5,0,3,h);
    x.font='800 13px system-ui,sans-serif';x.textBaseline='top';x.lineJoin='round';x.lineWidth=4;x.strokeStyle='rgba(247,250,255,.94)';
    for(const q of l){const W=x.measureText(q.n).width,a=q.X+5+W>w?q.X-5-W:q.X+5,r=rows.findIndex(o=>o.every(([b,c])=>a>c+7||a+W<b-7));if(r<0)continue;rows[r].push([a,a+W]);x.strokeText(q.n,a,3+r*16);x.fillStyle=q.c;x.fillText(q.n,a,3+r*16)}}
  function dots(x,at){for(const d of A.dots||[]){const[a,b]=at(d);x.fillStyle='#5f6b78';x.beginPath();x.arc(a,b,3,0,7);x.fill()}for(const[id,p]of pals){if(!p.f)continue;const[a,b]=at(p.d);x.fillStyle=ink(id);x.strokeStyle='#fff';x.lineWidth=1.5;x.beginPath();x.arc(a,b,4.5,0,7);x.fill();x.stroke()}}
  /* before a ride, a tap on a friend's line takes you exactly there */
  $('seek').addEventListener('change',()=>{if(A.riding)return;const w=$('prof').clientWidth;let m=null;for(const[,p]of pals)if(p.f&&(!m||Math.abs(p.d-st.d)<Math.abs(m.d-st.d)))m=p;if(m&&Math.abs(m.d-st.d)/R.len*w<9)seek(m.d)});
  const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const time=t=>(t>=3600?(t/3600|0)+':'+String((t/60|0)%60).padStart(2,'0'):(t/60|0))+':'+String(t%60).padStart(2,'0');
  function poll(){
    try{A=JSON.parse(App.state())}catch(e){return}at=performance.now();RIVAL.update(A,R?rkey():'',time);VELO.update(A,at);STADIUM.update(A);track.hidden=track.disabled=!A.run;{const v=$('pick').querySelector('[value=velodrome]');v.hidden=v.disabled=!!A.run}
    if(!A.run&&!A.riding&&pick==='athens'&&R&&!loadingRide&&!leaving){leaving=true;choose('champlain').catch(e=>console.warn(e)).finally(()=>leaving=false)}
    if(A.run&&!A.riding&&pick==='velodrome'&&R&&!loadingRide&&!leaving){leaving=true;choose('champlain').catch(e=>console.warn(e)).finally(()=>leaving=false)}
    PRACTICE=!!A.practice;if(PICKER.up())PICKER.sync(PRACTICE);if(A.riding)PICKER.close();else if(A.choose>asked){asked=A.choose;PICKER.open(A.me,A.run,A.practice);if(A.badges>badges){badges=A.badges;BADGES.open(A.run)}}
    /* a world chosen in the picker loads itself; this is for going to the road, or a ride, without having chosen: the last one */
    if(wait){if(R||loadingRide)wait=false;else if(!PICKER.up()&&(A.riding||!A.setup&&!A.choose)){wait=false;$('pick').dispatchEvent(new Event('change'))}}
    const on=!!A.riding;if(rode&&!on&&R){seek(0);const s=LOOK.speed;if(s.n)console.log('This ride: '+s.mean.toFixed(0)+' frames a second on average, lowest '+s.low.toFixed(0)+', detail '+s.level+' of '+s.of)}if(on&&!rode)LOOK.speed.reset();showSpeed();rode=on;document.body.classList.toggle('riding',on);
    keys.querySelectorAll('.pre').forEach(b=>b.hidden=on);keys.querySelectorAll('.go').forEach(b=>b.hidden=!on);
    document.querySelectorAll('.live').forEach(b=>b.hidden=!on);$('nw').hidden=!on;
    if(on&&A.lap!==undefined){if(A.lap>lap)turnStart();lap=A.lap}else if(!on)lap=0;ask.hidden=!(on&&A.ask);ask.classList.toggle('rolling',!!A.rolling);if(!ask.hidden){const t=askText();if(ask.children[1].textContent!==t)ask.children[1].textContent=t}showBoard();if(on)lb.hidden=true;$('note').hidden=!(on&&A.message);$('note').textContent=A.message||'';
    $('kw').hidden=!A.demo;if(!window.LAPTOP){const go=keys.querySelector('[data-p=start]'),t=A.run?'Start run':'Start ride';if(go.textContent!==t)go.textContent=t}if(on){$('ks').hidden=!A.canSkip;$('kp').textContent=A.paused?'Resume':'Pause';$('level').textContent=A.level;
      $('aw').textContent=A.watts<0?'–':A.watts;$('at').textContent=A.target?'target '+A.target:'power';
      if(A.run){const s=st.v>.3?Math.round(1000/st.v):0;$('aw').textContent=s?(s/60|0)+':'+String(s%60).padStart(2,'0'):'–';$('at').textContent='pace'}
      $('nw').querySelector('small').textContent=A.run?'/km':'W';$('ac').parentNode.hidden=!!A.run;for(const e of keys.querySelectorAll('[data-p=easier],[data-p=harder],#level'))e.hidden=!!A.run;
$('ac').textContent=A.cadence<0?'–':A.cadence;$('ah').textContent=A.hr>0?A.hr:'–';
      $('nc').textContent=time(A.time|0);$('stepline').hidden=!A.step;const now=A.step+(A.left?', '+A.left+' left':''),then=A.coach?'':A.next||'',l=$('stepline');if(l.dataset.t!==now+then){l.dataset.t=now+then;l.textContent=now;if(then){const n=document.createElement('span');n.textContent=then;l.append(n)}}}
    else $('stepline').hidden=true;
    workout(on);coach(on);
    if(A.photos!==undefined&&A.photos!==auto){auto=!!A.photos;paintAuto()}if(A.draft!==undefined)draft=!!A.draft;paintDraft();showZone();
    showPals();showOpen(on);del.hidden=on||!pick.startsWith('pack-');
    const k=[on,!!A.step,!!A.next,A.canSkip,innerWidth,!!A.group,(A.pals||[]).length].join();if(k!==shown){shown=k;setTimeout(size,0)}
  }
  /* open roads: a countdown for those waiting together at the start, and once, before anything is shared, the news that others will see you */
  const meet=document.createElement('div');meet.id='meet';meet.hidden=true;meet.innerHTML='<b role="status"></b><button data-p="together" class="main">Start together</button>';document.body.append(meet);
  const others=document.createElement('div');others.id='tellme';others.hidden=true;others.setAttribute('role','dialog');others.setAttribute('aria-labelledby','tellh');others.innerHTML='<b id="tellh">Others on this route can see you</b><span>They see your name, rider, place and speed while you ride. Never your watts or heart rate. You can change this on the home screen.</span><div><button data-p="unseen">Hide me</button><button data-p="seen" class="main">OK</button></div>';document.body.append(others);
  meet.onclick=others.onclick=e=>{const p=e.target.dataset.p;if(p){App.press(p);setTimeout(poll,120)}};
  function showOpen(on){others.hidden=!A.tell;const c=A.count,n=c===undefined?'':c>0?String(c):'Go!';meet.hidden=!on||!(A.together||n);const b=meet.firstChild;b.hidden=!n;if(b.textContent!==n)b.textContent=n;meet.lastChild.hidden=!A.together||!!n}
  /* between updates, roll on at the last known speed and close any gap gently */
  function step(dt){
    moments();if(!A.riding||A.d===undefined){st.v=0;return}
    const goal=A.d+A.v*Math.min(2,(performance.now()-at+A.age)/1000);
    if(Math.abs(goal-st.d)>60){st.d=clamp(goal,0,R.len);st.yaw=null;st.k=null}
    st.v+=(A.v-st.v)*Math.min(1,dt*3);
    const was=st.d;st.d=clamp(st.d+Math.max(0,st.v*dt+(goal-st.d)*Math.min(1,dt*1.5)),0,R.len);
    if(A.cadence>0&&A.watts>0&&!A.paused&&A.moving!==false)st.crank+=dt*A.cadence/60*6.2832;st.wheel+=(st.d-was)/.34;st.t=A.time||0;
  }
  /* what the group and the leaderboard call this route: a course that was changed gets a new number, so old and new are never mixed */
  const rkey=(r=R)=>pick+(r&&r.version>1?'.'+r.version:'');
  function loaded(){
    const y=[],vmax=[];for(let i=0;i<R.n;i++){y.push(+R.y[i].toFixed(2));vmax.push(+Math.min(25,bendMax(i*STEP)).toFixed(1))}
    /* ends where it starts: riding goes straight on into the next lap */
    const n=R.n-1,loop=!R.velo&&Math.hypot(R.x[n]-R.x[0],R.z[n]-R.z[0])<100;
    App.route(JSON.stringify({key:rkey(),name:R.name,y,vmax,d:st.d,loop}));setTimeout(poll,120);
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
    if(App.before)await App.before;poll();track.disabled=false; // so a saved or running track can be opened
    const have=k=>[...$('pick').options].some(o=>o.value===k),at=have(A.key)?A.key:String(A.key||'').replace(/\.\d+$/,''),k=have(at)?at:have(s.pick)?s.pick:'champlain';
    /* nothing to carry on with: no world is loaded until one is chosen (the browser tests, which hold the drawing, load at once unless they ask) */
    if(!A.key&&!A.riding&&(!window.__hold||window.__defer)){const o=k==='athens'&&!A.run?'champlain':k;pick=o;$('pick').value=o;wait=true}
    else try{say('Building the road…');await choose(k,src=>A.key===rkey(src)?A.d:undefined);say('')}catch(e){console.warn(e);await choose('champlain',0);if(e.download)noRide(k,e.download)}
    setInterval(poll,250);
  }
  return{now:()=>A,self:dt=>{self(dt);me.g.visible=!A.run;runner(0)},key:rkey,pace:LOOK.pace,speed:LOOK.speed,marks,dots,photo,passing,where:id=>id?pals.get(id)&&{d:pals.get(id).d,o:pals.get(id).o}:{d:st.d,o:off-aside},offset,riders,bunch,turning,step,loaded,importPack,begin,dropStart,worlds,on:()=>!!A.riding};
})();
window.rideWorld={tour:TOUR,cam,scene,ren,sound:PLACE,samples:SAMPLES,hear:HEAR,surprise:SURPRISE,scan:SCAN,farm:FARM,bike,app:APP,crowd:CROWD,wild:WILD,rockies:ROCKIES,RIDER,traffic:TRAFFIC,joints:JOINTS,bolivia:BOLIVIA,hills:HILLS,visitor:VISITOR,weekend:WEEKEND,airfield:AIRFIELD,company:COMPANY,circuit:CIRCUIT,park:PARK,dutch:DUTCH,dutchlife:DUTCHLIFE,stadium:STADIUM,rival:RIVAL,chaser:CHASER,st,seek,place,render(){while(queue.length)popChunk();hud();ren.render(scene,cam)},setView,info:()=>({...ren.info.render,chunks:chunks.size,up:R.up,len:R.len,lo:R.lo,hi:R.hi}),slope,land,bendAhead,get R(){return R}};
setTimeout(async()=>{try{const s=store.get('state')||{},own=store.get('route');if(own&&own.pts)ownOption(own.name);if(S[s.season])$('season').value=s.season;watts(s.w??180);setView(s.view||0);
  await APP.begin(s);
  say('');size();requestAnimationFrame(t=>{frame(t);$('view').style.visibility=''})}catch(e){console.error(e);say('This device could not build the 3D world.')}},60);
}
