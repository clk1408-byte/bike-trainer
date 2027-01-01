/* ---------- Dashboard ---------- */
const GC=g=>g>.08?'#b3202a':g>.05?'#e2521d':g>.025?'#eda52b':g>-.025?'#7e97b5':'#2f86d6';
function fit(c){const r=c.getBoundingClientRect(),k=Math.min(devicePixelRatio||1,2);c.width=Math.max(1,r.width*k);c.height=Math.max(1,r.height*k);const g=c.getContext('2d');g.scale(k,k);return[g,r.width,r.height]}
let profImg,mapImg,mapT;const layer=c=>{const o=document.createElement('canvas');o.width=c.width;o.height=c.height;o.getContext('2d').drawImage(c,0,0);return o};
function drawStatic(){if(!R)return;const pc=$('prof').firstElementChild;let[g,w,h]=fit(pc);const rg=Math.max(R.hi-R.lo,30);
  for(let i=0;i<w;i+=2){const d=i/w*R.len,y=h-6-(samp(R.y,d)-R.lo)/rg*(h-14),a=Math.max(0,d-150),b=Math.min(R.len,d+150);g.fillStyle=GC((samp(R.y,b)-samp(R.y,a))/(b-a));g.fillRect(i,y,2.4,h-y)}if(useMap){g.fillStyle='#174a8c';for(const[a,b]of MAP.spans)g.fillRect(a/R.len*w,0,(b-a)/R.len*w,4)}profImg=layer(pc);
  const mc=$('map');[g,w,h]=fit(mc);const[x0,x1,z0,z1]=R.box,k=Math.min((w-24)/Math.max(x1-x0,1),(h-24)/Math.max(z1-z0,1));mapT=d=>[w/2+(samp(R.x,d)-(x0+x1)/2)*k,h/2+(samp(R.z,d)-(z0+z1)/2)*k];
  g.lineWidth=3;g.lineJoin='round';g.strokeStyle='#174a8c';g.beginPath();for(let i=0;i<=600;i++)g.lineTo(...mapT(i/600*R.len));g.stroke();g.fillStyle='#13202f';g.font='600 13px Overpass,sans-serif';g.fillText('N ↑',8,18);mapImg=layer(mc);hud()}
function hud(){const t=st.t|0,p2=n=>String(n).padStart(2,'0'),g=slope(st.d)*100;$('nv').textContent=(st.v*3.6).toFixed(1);$('ng').textContent=(Math.abs(g)<.05?0:g).toFixed(1);$('nd').textContent=(st.d/1000).toFixed(1);$('nt').textContent='/ '+(R.len/1000).toFixed(1)+' km';$('ne').textContent=Math.round(samp(R.y,st.d));if(!APP.on())$('nc').textContent=(t>=3600?(t/3600|0)+':'+p2((t/60|0)%60):(t/60|0))+':'+p2(t%60);
  if(document.activeElement!==$('seek')||!seeking)$('seek').value=st.d/R.len*1000;
  let wh='';{const n=R.names.find(n=>st.d>=n[0]&&st.d<n[1]);if(n)wh=n[2]}if(useMap){const n=MAP.names.find(n=>st.d>=n[0]&&st.d<n[1]);wh=n?n[2]:MAP.spans.some(s=>st.d>=s[0]&&st.d<=s[1])?'On the real map':'Invented scenery here'}if($('where').textContent!==wh)$('where').textContent=wh;$('where').hidden=!wh;
  if(!profImg)return;let c=$('prof').firstElementChild,x=c.getContext('2d'),k=Math.min(devicePixelRatio||1,2);const blit=(c,i,x)=>{x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);x.drawImage(i,0,0);x.scale(k,k)};
  blit(c,profImg,x);const X=st.d/R.len*c.width/k;x.fillStyle='rgba(247,250,255,.5)';x.fillRect(X,0,c.width,c.height);x.fillStyle='#13202f';x.fillRect(clamp(X-1.5,0,c.width/k-3),0,3,c.height);APP.marks(x,c.width/k,c.height/k);
  c=$('map');x=c.getContext('2d');blit(c,mapImg,x);APP.dots(x,mapT);const[a,b]=mapT(st.d);x.fillStyle='#e2521d';x.strokeStyle='#fff';x.lineWidth=2;x.beginPath();x.arc(a,b,6,0,7);x.fill();x.stroke()}
let seeking=false;
const run=on=>{st.on=on;$('go').textContent=on?'Pause':'Ride'};
const watts=w=>{st.w=clamp(w,0,500);$('watts').value=st.w;$('wv').textContent=st.w};
function seek(d){st.near=0;st.d=clamp(d,0,R.len);st.yaw=null;st.lean=0;st.k=null;say('');place(0);hud();App.seek(st.d)}
function realMap(on){useMap=!!(MAP&&on);$('real').textContent='Scenery: '+(useMap?'real map':'invented')}
let shown=''; // the ride whose road is on the screen; while another one loads, pick is already the new one
function load(src,d){shown=pick;if(src.season){if(ownSeason===null)ownSeason=$('season').value;$('season').value=src.season}else if(ownSeason!==null){$('season').value=ownSeason;ownSeason=null}const mine=!!MAP;useMap=false;buildRoute(src);PLACES.setup(src);st.d=0;$('real').hidden=!mine;$('jump').hidden=!(mine&&src.home);
  if(mine){useMap=true;if(!MAP.ch){prepMap();MAP.spans=[];MAP.rails=new Set();let o=-1;for(let i=0;i<=R.n;i++){const k=i<R.n&&inBox(R.x[i],R.z[i]);if(k&&o<0)o=i;if(!k&&o>=0){MAP.spans.push([o*STEP,(i-1)*STEP]);o=-1}}
      for(const[w,p]of MAP.water)if(w>5)for(const q of line(p,3))for(let i=0;i<R.n;i++)if(Math.abs(R.x[i]-q[0])<4&&Math.abs(R.z[i]-q[1])<4)for(let k=-3;k<=3;k++)MAP.rails.add(i+k)}
    realMap(true)}else realMap(false);
  TOUR.reset();placeFarms();$('name').textContent=R.name;$('sub').textContent=(R.len/1000).toFixed(1)+' km, '+(R.velo?'30 laps of a 250 m track':R.flat?'no elevation in this file':Math.round(R.up)+' m of climbing');st.t=0;st.v=5;dress();drawStatic();seek(d||0);APP.loaded()}
let ownSeason=null; // the rider's own season, while a ride that has one of its own is open
const save=()=>{if(R&&shown===pick)store.set('pos',{...(store.get('pos')||{}),[pick]:st.d});if(R&&shown===pick)store.set('state',{pick,d:st.d,w:st.w,view:st.view,season:ownSeason??$('season').value,t:st.t})};
async function openFile(f){if(!f)return;if(/\.json$/i.test(f.name))return APP.importPack(f);say('Building the road…');await new Promise(r=>setTimeout(r,60));try{const s=parseGpx(await f.text());wanted++;if(!s.name)s.name=f.name.replace(/\.gpx$/i,'');pick='own';MAP=null;load(s,0);ownOption(s.name);$('pick').value='own';store.set('route',{name:s.name,flat:s.flat,pts:s.pts.map(p=>p.map(v=>Math.round(v*10)/10))});save()}catch(e){say(e.message||'That file could not be read.');setTimeout(()=>say(''),4500)}}
$('real').onclick=()=>{realMap(!useMap);store.set('real',useMap);dress();drawStatic();place(0);hud()};
$('jump').onclick=()=>{if(!useMap)$('real').click();seek(41900);run(true);save()};
let pick='champlain';const extra={},maps={champlain:'champlain-map.json','frank-kenny':'frank-kenny-map.json',tremblant:'tremblant-map.json',parkway:'parkway-map.json',moraine:'moraine-map.json',rushmore:'rushmore-map.json',bolivia:'bolivia-map.json','bolivia-up':'bolivia-map.json',amsterdam:'amsterdam-map.json',pollenca:'pollenca-map.json',villeneuve:'villeneuve-map.json',paris:'paris-map.json','central-park':'central-park-map.json','mexico-city':'mexico-city-map.json',dubai:'dubai-map.json'};
/* a ride the other way round shares the files of the first one: its own file only says which one and what it is called */
const mapFile={...maps};async function rideFile(k){if(k==='velodrome')return VELO.src();if(k==='athens')return STADIUM.src();const s=await(await fetch(encodeURIComponent(k)+'.json')).json();return s.of?ANDES.turned(await(await fetch(s.of+'.json')).json(),s):s}
/* while a ride loads the last picture stays: drawing the old ride only holds up the unpacking of the new one */
/* The phone app carries one ride. Any other is downloaded when it is first chosen (Roads.java) and then stays. The laptop page
   fetches its rides itself (web/sw.js) and has no App.need. Throws with .download = why when it can't be had */
async function fetchRide(k,over){if(!App.need)return;let s=App.need(k,true)||'ready',was='';const box=document.createElement('div'),text=document.createElement('p'),stop=document.createElement('button');
  stop.textContent='Cancel';stop.onclick=()=>{wanted++;App.stopDownload();APP.dropStart();if(App.missed)App.missed();$('pick').value=pick;say('');if(!R)APP.worlds()};box.append(text,stop);
  while(s.startsWith('loading ')){const[got,total]=s.slice(8).split(' ').map(Number);if(got!==was){was=got;if(window.rideProgress)window.rideProgress()}
    const t='Downloading the ride… '+(got/1e6).toFixed(1)+' of '+(total/1e6).toFixed(1)+' MB';if(text.textContent!==t)text.textContent=t;
    if(box.parentNode!==$('msg')){$('msg').textContent='';$('msg').append(box)}$('msg').hidden=false;await new Promise(r=>setTimeout(r,250));if(over())return;s=App.need(k,false)}
  if(s!=='ready')throw Object.assign(Error('download: '+s),{download:s})}
/* why the ride isn't there, with a way on */
function noRide(k,why){$('msg').textContent=why==='space'?'There is not enough free space on the phone for this ride.':'This ride has to be downloaded once, and that did not work. Check that the phone is online.';
  const d=document.createElement('div');for(const[label,go]of[['Try again',()=>{$('pick').value=k;$('pick').dispatchEvent(new Event('change'))}],['Choose another',()=>APP.worlds()]]){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{say('');go()};d.append(b)}$('msg').append(d);$('msg').hidden=false}
/* one ride loads at a time. Choose another one meanwhile, and the first stops at its next step: only the last choice is opened. Gives false when a later choice took over */
let loadingRide=0,wanted=0,turn=Promise.resolve();const choose=async(k,d)=>{const me=++wanted;loadingRide++;$('pick').value=k;let t=0;const late=()=>{$('msg').textContent='This ride is taking very long to load. ';const b=document.createElement('button');b.textContent='Try again';b.onclick=()=>location.reload();$('msg').append(b);$('msg').hidden=false},wait=()=>{clearTimeout(t);t=setTimeout(late,45000)}; // 45 s without any progress: say so
  window.rideProgress=wait;wait();const before=turn;let end;turn=new Promise(r=>end=r);try{await before;if(me!==wanted)return false;window.rideProgress=wait;await fetchRide(k,()=>me!==wanted);if(me!==wanted)return false;return await openRide(k,d,()=>me!==wanted)}catch(e){if(me!==wanted)return false;throw e}finally{clearTimeout(t);end();if(window.rideProgress===wait)window.rideProgress=null;loadingRide--}};
async function openRide(k,d,over){for(const o of Object.keys(extra))if(o!==k&&!/^(pack-|own)/.test(o)){delete extra[o];if(mapFile[o])maps[o]=mapFile[o]}pick=k;$('pick').value=k;let src;if(k==='own')src=store.get('route');else src=extra[k]||(extra[k]=await rideFile(k));if(over())return false;
  {const had=useMap;useMap=false;MAP=null;if(had)await 0}if(maps[k]){if(typeof maps[k]==='string')try{maps[k]=await JOINTS.open(await(await fetch(maps[k])).json())}catch(e){console.warn('No map file, using invented scenery')}if(over())return false;if(typeof maps[k]==='object')MAP=maps[k];if(src.of&&MAP&&MAP.names!==src.names)MAP={...MAP,names:src.names}}
  if(src.scan)await SCAN.open(src.scan,src.pts[0]);if(over())return false;load(src,(typeof d==='function'?d(src):d)??App.saved(APP.key(src)));save();return true}
function ownOption(name){let o=$('pick').querySelector('[value=own]');if(!o){o=document.createElement('option');o.value='own';$('pick').append(o)}o.textContent=name||'My .gpx'}
$('pick').onchange=async e=>{save();const k=e.target.value;say('Building the road…');loadingRide++;await new Promise(r=>setTimeout(r,40));loadingRide--;try{if(await choose(k)===false)return;say('');run(true)}catch(x){console.error(x);if(x.download){APP.dropStart();if(App.missed)App.missed()} // a ride that isn't there never starts another one
  const back=shown;if(x.download&&pick===(back||pick))$('pick').value=pick;else if(back&&back!==k)await choose(back).catch(()=>0);if(x.download){noRide(k,x.download);return}if(pick===back||pick===k){say('That ride could not be loaded. Try again.');setTimeout(()=>say(''),4000)}}}; // back to the ride that was there
$('open').onclick=()=>$('file').click();$('file').onchange=e=>{openFile(e.target.files[0]);e.target.value=''};
for(const e of['dragover','drop'])addEventListener(e,x=>x.preventDefault());
$('go').onclick=()=>{if(!st.on&&st.d>=R.len)seek(0);run(!st.on)};$('watts').oninput=e=>watts(+e.target.value);
const setView=v=>{st.view=v%3;$('cam').textContent='View: '+VIEWS[st.view]};$('cam').onclick=()=>setView(st.view+1);
$('season').onchange=()=>{dress();place(0);save()};$('fast').onchange=e=>st.fast=+e.target.value;
$('seek').oninput=e=>{seeking=true;seek(e.target.value/1000*R.len)};$('seek').onchange=()=>{seeking=false;save()};addEventListener('pagehide',save);
addEventListener('keydown',e=>{if(/INPUT|SELECT|BUTTON/.test(e.target.tagName))return;if(e.key===' '){e.preventDefault();$('go').click()}else if(e.key==='ArrowUp')watts(st.w+10);else if(e.key==='ArrowDown')watts(st.w-10);else if(e.key==='v')setView(st.view+1)});
function size(){const w=innerWidth,h=innerHeight;ren.setPixelRatio(LOOK.ratio());ren.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?74:60;const dh=$('dash').offsetHeight;cam.setViewOffset(w,h,0,Math.min(dh*.32,h*.12),w,h);cam.updateProjectionMatrix();drawStatic()}
new ResizeObserver(size).observe($('dash'));addEventListener('resize',size);
let last=0,tick=0;
function frame(now){if(!window.__hold)requestAnimationFrame(frame);const dt=Math.min(.1,(now-last)/1000||0);last=now;if(!R||loadingRide||PICKER.up()||window.LAPTOP&&App.covered&&App.covered())return;LOOK.pace(dt,now);
  if(st.on)for(let k=0;k<st.fast;k++)if(st.on)physics(dt);place(dt);if(queue.length)popChunk();if(queue.length&&dt<.03)popChunk();ren.render(scene,cam);if(!(tick++%6))hud();if(!(tick%300))save()}
