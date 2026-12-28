/* ---------- The world picker: every virtual world with a picture from inside it, how hard it is, how far, how much climbing and about how long it
   takes you. Opened from the setup page (laptop) or "Choose a route" (phone). Pictures: pic-<ride>.jpg. Figures: tools/picker_stats.py ---------- */
const PICKER=(()=>{
  const WORD=['','Easy','Moderate','Hard','Very hard','Extreme'],COL=['','#6fd08c','#6fd08c','#f0c454','#f29a4a','#ee6a5f'];
  // ride, name, place, difficulty 1-5 (0: running only), one line
  const LIST=[['parkway','Cartier Parkway','Ottawa, Canada',1,'Flat river parkway on a car-free summer weekend.'],['frank-kenny','Frank Kenny Road','Ottawa farmland, Canada',1,'Long straight road between the fields.'],
    ['amsterdam','Amsterdam, Edam, Purmerend','Netherlands',2,'Canals, meadows and harbour villages.'],['velodrome','Velodrome race','Indoor track',3,'30 laps against seven riders matched to your FTP.'],
    ['bolivia','Death Road','Bolivia',2,'A long descent on gravel beside the drop.'],['champlain','Champlain Lookout','Gatineau Park, Canada',2,'A short forest climb to the lookout.'],
    ['pollenca','Port de Pollença','Mallorca, Spain',3,'Seafront, bay road and a climb to La Victoria.'],['rushmore','Mount Rushmore loop','South Dakota, USA',4,'Rolling hills with four familiar faces.'],
    ['tremblant','Mont-Tremblant 70.3','Quebec, Canada',4,'The full triathlon bike course.'],['moraine','Moraine Lake','Banff, Canada',5,'Mountain road past Lake Louise to Moraine Lake.'],
    ['bolivia-up','Death Road, uphill','Bolivia',5,'The same road, climbing all the way.'],['athens','Panathenaic Stadium','Athens, Greece',0,'A flat 400 m track. Running only, on the phone.']];
  const box=document.createElement('div');box.id='worlds';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Choose a world');
  box.innerHTML='<div class="in"><header><h2>Choose a world</h2><button id="w-back">Back</button></header><p id="w-note"></p><div class="chips" id="w-power"><span>Power</span></div><div class="chips" id="w-sort"><span>Sort</span></div><div class="g"></div></div>';
  document.body.append(box);
  const q=s=>box.querySelector(s);let power=0,sort='level',me={},run=false;
  const own=()=>me.ftp>0?Math.round(me.ftp*.14)*5:150; // steady riding: 70% of FTP
  const between=(a,x)=>{let i=1;while(i<a.length-1&&x>a[i])i++;return[i-1,Math.max(0,Math.min(1,(x-a[i-1])/(a[i]-a[i-1])))]};
  const minutes=(r,w)=>{const D=PICKER_DATA,[i,f]=between(D.kg,(me.kg||75)+(me.bike||8.165)),[j,h]=between(D.w,w),m=r.min,at=k=>m[k][j]+(m[k][j+1]-m[k][j])*h;return Math.round(at(i)+(at(i+1)-at(i))*f)};
  const clock=m=>m<60?m+' min':Math.floor(m/60)+' h '+String(m%60).padStart(2,'0');
  const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
  const chips=(at,list,now,pick)=>{const p=q(at);for(const b of[...p.querySelectorAll('button')])b.remove();for(const[v,label]of list){const b=el('button','',label);b.dataset.v=v;b.setAttribute('aria-pressed',v===now);b.onclick=()=>{pick(v);draw();q(at+' [data-v="'+v+'"]').focus({preventScroll:true})};p.append(b)}};
  function draw(){
    const w=power||own();
    q('#w-note').textContent=run?'':'Times are for your weight and bike at a steady '+w+' W.';q('#w-power').hidden=run;
    chips('#w-power',[[0,'Yours, '+own()+' W'],...[100,150,200,250].map(p=>[p,p+' W'])],power,v=>power=v);
    chips('#w-sort',[['level','Easiest'],['time','Shortest'],['climb','Flattest']],sort,v=>sort=v);
    const g=q('.g');g.textContent='';
    const rows=LIST.filter(l=>!(run&&l[0]==='velodrome')).map(([k,name,place,level,line])=>{const r=PICKER_DATA.rides[k];return{k,name,place,level,line,r,t:r?minutes(r,w):1e6}});
    const key={level:x=>(x.r?x.level:9)*1e7+x.t,time:x=>x.t,climb:x=>x.r?x.r.up:1e6};
    for(const x of rows.sort((a,b)=>key[sort](a)-key[sort](b))){
      const c=el('button','card');c.dataset.k=x.k;c.setAttribute('aria-current',x.k===$('pick').value);
      const img=el('img');img.src='pic-'+x.k+'.jpg';img.alt='';img.loading='lazy';
      const b=el('span','b');b.append(el('b','',x.name),el('small','',x.place));
      if(x.level){const d=el('span','d');for(let i=1;i<6;i++){const s=el('i');if(i<=x.level)s.style.background=COL[x.level];d.append(s)}d.append(el('span','',WORD[x.level]));b.append(d)}
      b.append(el('span','l',x.line));
      if(x.r){const s=el('span');s.innerHTML='<svg viewBox="0 0 300 40" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+x.r.pts+'"/></svg>';b.append(s)}
      const n=el('span','n');for(const[v,l]of[[x.r?x.r.km+' km':'400 m','distance'],[(x.r?x.r.up:0)+' m','climbing'],[x.r&&!run?clock(x.t):'your pace','about']]){const s=el('span');s.append(el('b','',v),el('small','',l));n.append(s)}
      b.append(n);c.append(img,b);
      c.onclick=()=>{if(x.k==='athens'&&!run){q('#w-note').textContent='The stadium track is for running, with a treadmill and the phone app.';box.scrollTo(0,0);return}close();const s=$('pick');if(s.value!==x.k){s.value=x.k;s.dispatchEvent(new Event('change'))}};
      g.append(c)}}
  function open(who,running){me=who||{};run=!!running;draw();box.hidden=false;box.scrollTo(0,0);q('#w-back').focus({preventScroll:true})}
  function close(){box.hidden=true}
  q('#w-back').onclick=()=>{close();App.press('numbers')};
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!box.hidden){close();e.stopImmediatePropagation()}},true);
  window.worlds={open,close};
  return{open,close,shown:()=>!box.hidden};
})();
