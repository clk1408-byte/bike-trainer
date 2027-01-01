/* ---------- The world picker: every virtual world with a picture from inside it, how hard it is, how far, how much climbing and about how long it
   takes you. Opened from the setup page (laptop) or "Choose a route" (phone). Pictures: pic-<ride>.jpg. Figures: tools/picker_stats.py ---------- */
const PICKER=(()=>{
  const WORD=['','Easy','Moderate','Hard','Very hard','Extreme'],COL=['','#6fd08c','#6fd08c','#f0c454','#f29a4a','#ee6a5f'];
  // ride, name, place, difficulty 1-5 (0: running only), one line
  const LIST=[['parkway','Cartier Parkway','Ottawa, Canada',1,'Flat river parkway on a car-free summer weekend.'],['villeneuve','Circuit Gilles Villeneuve','Montreal, Canada',2,'Five laps of the race circuit on a summer day.'],['central-park','Central Park','New York, USA',2,'One lap of the park drive on a summer weekend.'],['dubai','The Palm','Dubai, UAE',1,'Seaside boardwalk past Atlantis in the early sun.'],['paris','Paris along the Seine','Paris, France',1,'Both banks of the river on a sunny car-free Sunday.'],['mexico-city','Mexico City','Mexico',2,'Car-free Sunday avenues past the Angel, jacarandas and the crowds.'],['frank-kenny','Frank Kenny Road','Ottawa farmland, Canada',1,'Long straight road between the fields.'],
    ['amsterdam','Amsterdam, Edam, Purmerend','Netherlands',2,'Canals, meadows and harbour villages.'],['velodrome','Velodrome race','Indoor track',3,'30 laps against seven riders matched to your FTP.'],
    ['bolivia','Death Road','Bolivia',2,'A long descent on gravel beside the drop.'],['champlain','Champlain Lookout','Gatineau Park, Canada',2,'A short forest climb to the lookout.'],
    ['pollenca','Port de Pollença','Mallorca, Spain',3,'Seafront, bay road and a climb to La Victoria.'],['rushmore','Mount Rushmore loop','South Dakota, USA',4,'Rolling hills with four familiar faces.'],
    ['tremblant','Mont-Tremblant triathlon course','Quebec, Canada',4,'The full 90 km bike course.'],['moraine','Moraine Lake','Banff, Canada',5,'Mountain road past Lake Louise to Moraine Lake.'],
    ['bolivia-up','Death Road, uphill','Bolivia',5,'The same road, climbing all the way.'],['athens','Panathenaic Stadium','Athens, Greece',0,'A flat 400 m track. Running only.']];
  const ON_FOOT=['parkway','frank-kenny','villeneuve','tremblant','amsterdam','bolivia','bolivia-up']; // pictures with a rider up close have a second one with a runner
  const box=document.createElement('div');box.id='worlds';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Choose a world');
  box.innerHTML='<div class="in"><header><h2>Choose a world</h2><span class="top"><button id="w-badges">Badges</button><button id="w-back">Back</button></span></header><p id="w-note"></p><div class="bar"><div class="chips" id="w-sort"><span>Sort</span></div><button id="w-try" aria-pressed="false"></button></div><div class="g"></div></div>';
  document.body.append(box);
  const q=s=>box.querySelector(s);let sort='level',me={},run=false,left=false,tryOne=false,tapped=0; // tryOne: the next ride is a practice one; left: the phone went back from the picker to its home screen
  /* every sound the page makes, so the picker can stop them all. Each part wakes its own again with the next picture */
  const sounds=[],Sound=window.AudioContext||window.webkitAudioContext;if(Sound)window.AudioContext=class extends Sound{constructor(...a){super(...a);sounds.push(this)}};
  /* a steady share of FTP that can be held for as long as the ride lasts: [minutes, share] */
  const SHARE=[[20,.9],[60,.85],[120,.75],[180,.7],[300,.65]],ftp=()=>me.ftp>0?me.ftp:200; // 200 W: the app's own starting value
  const share=m=>{const[i,f]=between(SHARE.map(s=>s[0]),m);return SHARE[i][1]+(SHARE[i+1][1]-SHARE[i][1])*f};
  const between=(a,x)=>{let i=1;while(i<a.length-1&&x>a[i])i++;return[i-1,Math.max(0,Math.min(1,(x-a[i-1])/(a[i]-a[i-1])))]};
  const minutes=(r,w)=>{const D=PICKER_DATA,[i,f]=between(D.kg,(me.kg||75)+(me.bike||8.165)),[j,h]=between(D.w,w),m=r.min,at=k=>m[k][j]+(m[k][j+1]-m[k][j])*h;return Math.round(at(i)+(at(i+1)-at(i))*f)};
  const time=r=>{let t=minutes(r,ftp()*.8);for(let i=0;i<6;i++)t=(t+minutes(r,ftp()*share(t)))/2;return Math.round(t)}; // the share depends on the time and the time on the share
  const clock=m=>m<60?m+' min':Math.floor(m/60)+' h '+String(m%60).padStart(2,'0');
  const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
  const chips=(at,list,now,pick)=>{const p=q(at);for(const b of[...p.querySelectorAll('button')])b.remove();for(const[v,label]of list){const b=el('button','',label);b.dataset.v=v;b.setAttribute('aria-pressed',v===now);b.onclick=()=>{pick(v);draw();q(at+' [data-v="'+v+'"]').focus({preventScroll:true})};p.append(b)}};
  const paintTry=()=>{const b=q('#w-try');b.textContent=tryOne?'✓ Trying without a '+(run?'treadmill':'trainer'):'Try it without a '+(run?'treadmill':'trainer');b.setAttribute('aria-pressed',tryOne);q('h2').textContent=tryOne?'Try it: choose a world':'Choose a world'};
  q('#w-try').onclick=()=>{tryOne=!tryOne;tapped=Date.now();App.press(tryOne?'try':'real');paintTry()};
  /* the phone may not be able to (no permission, a ride of your own unfinished): the button follows what it says */
  const sync=on=>{if(Date.now()-tapped>1500&&on!==tryOne){tryOne=on;paintTry()}};
  function draw(){
    paintTry();
    const unset=!(me.ftp>0)||window.LAPTOP&&me.ftp===200;
    const easy=me.easy>0?me.easy:2100;q('#w-note').textContent=run?'Times are for a comfortable 5 km of '+Math.floor(easy/60)+':'+String(easy%60).padStart(2,'0')+'.'+(me.easySet?'':' Set yours in Settings to make them fit.'):'Times are for your weight, bike and an FTP of '+ftp()+' W.'+(unset?' Set your own FTP to make them fit.':'');
    chips('#w-sort',[['level','Easiest'],['time','Shortest'],['climb','Flattest']],sort,v=>sort=v);
    const g=q('.g');g.textContent='';
    const need=JSON.parse(App.toDownload&&App.toDownload()||'{}'); // the phone app: what isn't on it yet
    const rows=LIST.filter(l=>l[0]!==(run?'velodrome':'athens')).map(([k,name,place,level,line])=>{const r=PICKER_DATA.rides[k];return{k,name,place,level,line,r,t:!r?1e6:run?Math.round((r.km+r.up*.008)*easy/300):time(r)}});
    const key={level:x=>(x.r?x.level:9)*1e7+x.t,time:x=>x.t,climb:x=>x.r?x.r.up:1e6};
    const top=x=>x.k==='athens'?0:1; // the track is listed only for running, and then first, however the rest are sorted
    for(const x of rows.sort((a,b)=>top(a)-top(b)||key[sort](a)-key[sort](b))){
      const c=el('button','card');c.dataset.k=x.k;c.setAttribute('aria-current',x.k===$('pick').value);
      const img=el('img');img.src='pic-'+(run&&ON_FOOT.includes(x.k)?'run-':'')+x.k+'.jpg';img.alt='';img.loading='lazy';
      const b=el('span','b');b.append(el('b','',x.name),el('small','',x.place));
      if(x.level){const d=el('span','d');for(let i=1;i<6;i++){const s=el('i');if(i<=x.level)s.style.background=COL[x.level];d.append(s)}d.append(el('span','',WORD[x.level]));b.append(d)}
      b.append(el('span','l',x.line));
      if(need[x.k])b.append(el('span','l get','Download once: '+need[x.k]+' MB'));
      if(x.r){const s=el('span');s.innerHTML='<svg viewBox="0 0 300 40" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+x.r.pts+'"/></svg>';b.append(s)}
      const n=el('span','n');for(const[v,l]of[[x.r?x.r.km+' km':'400 m','distance'],[(x.r?x.r.up:0)+' m','climbing'],[x.r?clock(x.t):'your pace','about']]){const s=el('span');s.append(el('b','',v),el('small','',l));n.append(s)}
      b.append(n);c.append(img,b);
      c.onclick=()=>go(x.k);
      g.append(c)}
    // a route you brought in yourself (a .gpx or a ride pack) has no picture or figures, only its name
    for(const o of $('pick').options){const k=o.value;if(k!=='own'&&!k.startsWith('pack-'))continue;const c=el('button','card'),b=el('span','b');c.dataset.k=k;c.setAttribute('aria-current',k===$('pick').value);b.append(el('b','',o.textContent),el('small','','Your own route'));c.append(b);c.onclick=()=>go(k);g.append(c)}
    BADGES.mark(g,run)}
  q('#w-badges').onclick=()=>BADGES.open(run,draw);
  q('#w-badges').insertAdjacentHTML('afterbegin',BADGES.medal('shine','★','gold',22));
  function go(k){close();const s=$('pick'),same=s.value===k&&!!R;if(App.chosen)App.chosen(same);if(!same){s.value=k;s.dispatchEvent(new Event('change'))}}
  function open(who,running,trying){BADGES.close();me=who||{};run=!!running;tryOne=!!trying;tapped=0;SURPRISE.clear();for(const a of sounds)if(a.state==='running')a.suspend().catch(()=>{});draw();box.hidden=false;box.scrollTo(0,0);q('#w-back').focus({preventScroll:true})}
  function close(){box.hidden=true;left=false;BADGES.close()}
  q('#w-back').onclick=()=>{close();left=!window.LAPTOP;App.press('numbers')};
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!box.hidden&&!BADGES.up()){close();e.stopImmediatePropagation()}},true);
  window.worlds={open,close,sounds};
  return{open,close,sync,up:()=>left||!box.hidden}; // while it is up, no world is loaded, drawn or heard
})();
