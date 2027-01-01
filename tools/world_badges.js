/* ---------- Badges, worked out on this device from the rides saved here (App.rides). Nothing is stored or sent: a badge is earned because a
   saved ride earned it. Riding and running are separate. Everything but lifetime and route levels starts fresh each month. A badge shines
   for 90 days after it was last earned, then dims. Used by the page with the worlds and, on the phone, by badges.html after a ride. ---------- */
const BADGES=(()=>{
  const START='2027-01',SHINE=90,LEVEL=[1,5,10,25],LAPS=[10,25,100]; // monthly badges count from the month they arrived
  // the routes, in the names riders know; lengths come from the picker's figures, the track is 400 m
  const NAMES={'parkway':'Cartier Parkway','villeneuve':'Circuit Gilles Villeneuve','paris':'Paris along the Seine','central-park':'Central Park','frank-kenny':'Frank Kenny Road','amsterdam':'Amsterdam, Edam, Purmerend','velodrome':'Velodrome race','bolivia':'Death Road','champlain':'Champlain Lookout','dubai':'The Palm','mexico-city':'Mexico City','pollenca':'Port de Pollença','rushmore':'Mount Rushmore loop','tremblant':'Mont-Tremblant triathlon course','moraine':'Moraine Lake','bolivia-up':'Death Road, uphill','athens':'Panathenaic Stadium'};
  const MONTH={ride:{one:[10,50,100],total:[100,250,500]},run:{one:[5,10,21.1],total:[25,50,100]}},LIFE={ride:[5000,10000,25000],run:[1000,2500,5000]},MARATHON=42195,HALF=21097;
  const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
  const fmt=n=>n.toLocaleString('en-US'),short=n=>n>=1000?n/1000+'k':''+n,verb=s=>s==='run'?'run':'ride';
  const dayNo=d=>Math.round(Date.parse(d+'T00:00:00Z')/864e5);
  const today=()=>{const d=new Date(),two=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate())};
  const length=id=>typeof PICKER_DATA!=='undefined'&&PICKER_DATA.rides[id]?PICKER_DATA.rides[id].km*1000:0;
  // a ride saved before rides noted the world's id has only its name
  const courseOf=r=>r.course||Object.keys(NAMES).find(k=>NAMES[k]===r.name)||'';

  /* every badge, as of "now" (yyyy-mm-dd). at: the day it was last earned, '' if never */
  function compute(rides,now){
    now=now||today();
    const list=rides.filter(r=>r&&r.date).slice().sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0),month=now.slice(0,7),mName=MONTHS[+month.slice(5)-1],out=[];
    for(const sport of['ride','run']){
      const mine=list.filter(r=>!!r.run===(sport==='run')),add=b=>out.push(Object.assign({sport,at:'',txt:'',sub:''},b));
      const byMonth={};for(const r of mine){const k=r.date.slice(0,7);if(k>=START)(byMonth[k]=byMonth[k]||[]).push(r)}
      const cur=byMonth[month]||[],sum=l=>l.reduce((t,r)=>t+r.m,0),far=l=>l.reduce((t,r)=>Math.max(t,r.m),0);
      // monthly: one ride or run, then the month's total
      for(const[kind,goals]of Object.entries(MONTH[sport]))for(const km of goals){
        const need=km===21.1?HALF:km*1000;let at='';
        for(const k of Object.keys(byMonth).sort()){let t=0;for(const r of byMonth[k]){t=kind==='one'?r.m:t+r.m;if(t>=need){at=r.date;break}}}
        const have=kind==='one'?far(cur):sum(cur);
        add({id:sport+':'+kind+':'+km,group:'month',txt:''+km,col:kind==='one'?(sport==='run'?'red':'blue'):'violet',at,
          name:kind==='one'?(km===21.1?'Half marathon':'One '+verb(sport)+' of '+km+' km'):km+' km in '+mName,
          sub:have>=need?'Earned in '+mName:(kind==='one'?'Best this month ':'')+fmt(Math.floor(have/100)/10)+(kind==='one'?' km':' of '+km+' km'),bar:have>=need?undefined:have/need})}
      // lifetime: every kilometre saved here, past ones too
      const all=sum(mine);
      for(const km of LIFE[sport]){let t=0,at='';for(const r of mine){t+=r.m;if(t>=km*1000){at=r.date;break}}
        add({id:sport+':life:'+km,group:'life',txt:short(km),col:'gold',at,name:fmt(km)+' km',sub:at?'Earned':fmt(Math.floor(all/1000))+' of '+fmt(km)+' km',bar:at?undefined:all/(km*1000)})}
      if(sport==='run'){const m=mine.filter(r=>r.m>=MARATHON);
        add({id:'run:life:marathon',group:'life',txt:'42.2',col:'red',at:m.length?m[m.length-1].date:'',name:'Marathon',sub:m.length?'Earned':'One run of 42.2 km'})}
      // routes: how often each was finished. Riding: rides that finished it. Running: the distance may add up over several runs
      const ids=Object.keys(NAMES).filter(k=>k!=='athens'&&!(sport==='run'&&k==='velodrome'));
      for(const k of typeof PICKER_DATA!=='undefined'?Object.keys(PICKER_DATA.rides):[])if(!ids.includes(k)&&k!=='athens')ids.push(k);
      for(const id of ids){
        const len=length(id);if(!len)continue;
        let n=0,dist=0,at='';
        for(const r of mine){if(courseOf(r)!==id)continue;
          const before=n;dist+=r.m;
          if(sport==='run')n=Math.floor((dist+50)/len);else if(r.done)n+=Math.max(1,Math.floor((r.m+50)/len));
          if(n>before)at=r.date}
        const level=LEVEL.filter(l=>n>=l).pop()||0,next=LEVEL.find(l=>n<l);
        add({id:sport+':route:'+id,group:'route',course:id,level,n,col:'green',txt:''+(level||1),at,name:NAMES[id]||id,
          sub:level?'Level '+level+(next?' · '+n+' of '+next:''):sport==='run'&&dist>0?fmt(Math.floor(dist/100)/10)+' of '+fmt(len/1000)+' km':'Not finished yet',bar:!level&&sport==='run'&&dist>0?dist/len:undefined})}
      if(sport==='run'){let m=0,laps=0;const got={};
        for(const r of mine){if(courseOf(r)!=='athens')continue;m+=r.m;laps=Math.floor((m+20)/400);for(const l of LAPS)if(laps>=l&&!got[l])got[l]=r.date}
        for(const l of LAPS)add({id:'run:laps:'+l,group:'route',course:'athens',level:got[l]?l:0,col:'green',txt:''+l,at:got[l]||'',name:'Greek track',sub:got[l]?l+' laps':laps+' of '+l+' laps',bar:got[l]?undefined:laps/l})}
      // hidden ones, monthly like the rest
      const hidden=(key,name,sub,col,test)=>{let at='';for(const k of Object.keys(byMonth).sort()){const seen=[];for(const r of byMonth[k]){seen.push(r);if(test(seen,r)){at=r.date;break}}}
        add({id:sport+':hidden:'+key,group:'hidden',col,txt:'★',at,name,sub})};
      const climb=sport==='run'?300:1000;
      hidden('a','Mountain goat',fmt(climb)+' m of climbing in one '+verb(sport),'gold',(_,r)=>r.up>=climb);
      hidden('b','Explorer','Five different routes in one month','blue',l=>new Set(l.map(courseOf).filter(c=>c&&c!=='own')).size>=5);
      hidden('c','Seven in a row','Seven days running in one month','violet',l=>{const d=[...new Set(l.map(r=>dayNo(r.date)))];let n=1;for(let i=1;i<d.length;i++){n=d[i]-d[i-1]===1?n+1:1;if(n>=7)return true}return false});
    }
    for(const b of out)b.state=!b.at?'none':dayNo(now)-dayNo(b.at)<=SHINE?'shine':'dim';
    return out;
  }

  /* what the ride just saved (marked "fresh") earned: a new monthly badge, route level, lap or lifetime badge */
  function earned(rides,now){
    const mine=rides.find(r=>r.fresh);if(!mine)return[];
    const when=mine.date,was=compute(rides.filter(r=>r!==mine),when),is=compute(rides,when);
    const key=b=>!b.at?'':b.group==='route'?'L'+String(b.level).padStart(4,'0'):b.group==='life'?'y':b.at.slice(0,7);
    const old=new Map(was.map(b=>[b.id,key(b)]));
    return is.filter(b=>(b.group!=='route'||b.level>0)&&key(b)>old.get(b.id)).map(b=>Object.assign(b,{state:'shine'}));
  }

  const COL={green:['#6fd08c','#1f6b3d'],blue:['#8cc4ff','#2563b0'],gold:['#ffd36b','#a86f0c'],red:['#f59a8f','#a8372f'],violet:['#c9a8ff','#5b3aa8']};
  function medal(state,txt,col,size){
    const[a,b]=COL[col]||COL.blue,h='50,4 90,27 90,73 50,96 10,73 10,27',fs=txt.length>3?23:txt.length>2?28:36;
    const t=fill=>'<text x="50" y="52" dy=".35em" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="'+fs+'" style="fill:'+fill+';stroke:none">'+txt+'</text>';
    let s='<svg class="medal '+state+'" viewBox="0 0 100 100" width="'+size+'" height="'+size+'" aria-hidden="true" style="width:'+size+'px;height:'+size+'px;fill:initial;stroke:none;flex:none;overflow:visible'+(state==='shine'?';filter:drop-shadow(0 0 '+Math.max(3,size/9)+'px '+a+')':'')+'">';
    if(state==='shine')s+='<polygon points="'+h+'" style="fill:'+b+';stroke:'+a+';stroke-width:7"/><path d="M50 10L84 30L50 44L16 30Z" style="fill:#fff;opacity:.16"/>'+t('#fff');
    else if(state==='dim')s+='<polygon points="'+h+'" style="fill:'+b+';fill-opacity:.35;stroke:'+a+';stroke-opacity:.4;stroke-width:6"/>'+t('#aab6c3');
    else if(state==='hidden')s+='<polygon points="'+h+'" style="fill:#1a2533;stroke:#44566a;stroke-width:5"/>'+t('#c4cbd3');
    else s+='<polygon points="'+h+'" style="fill:#0f1720;fill-opacity:.55;stroke:#8295a8;stroke-width:4;stroke-dasharray:8 6"/>'+t('#8295a8');
    return s+'</svg>';
  }

  // ---- what the rider sees ----
  const KEY='badges-off',on=()=>{try{return localStorage.getItem(KEY)!=='1'}catch(e){return true}};
  const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
  const pic=(b,size)=>{const s=el('span','m');s.innerHTML=b.group==='hidden'&&!b.at?medal('hidden','?',b.col,size):medal(b.state,b.txt,b.col,size);return s};
  const load=async()=>{try{return JSON.parse(await App.rides())||[]}catch(e){console.log('badges: '+e.message);return[]}};
  const css='#badges{position:fixed;inset:0;z-index:9;overflow:auto;background:#0f1720;color:#f2f5f8;padding:20px 16px 40px;font-family:system-ui,sans-serif}#badges[hidden]{display:none}#badges .in{max-width:1000px;margin:auto}#badges header{display:flex;justify-content:space-between;align-items:center}#badges h2{margin:0;font-size:28px;font-weight:800}#badges button{background:transparent;color:#f2f5f8;border:1px solid #44566a;border-radius:22px;padding:8px 16px;min-height:44px;font:600 15px system-ui,sans-serif}#badges .chips{display:flex;gap:6px;margin:14px 0 4px}#badges .chips button[aria-pressed=true]{background:#8cc4ff;color:#0f1720}#badges section{background:#1a2533;border-radius:16px;padding:14px 16px;margin-top:12px}#badges h3{margin:0;font-size:19px}#badges p{margin:4px 0 14px;font-size:14px;color:#b4c0cc}#badges .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:16px 10px}#badges .t{display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px}#badges .t .m{margin-bottom:6px}#badges .t b{font-size:14px}#badges .t small{font-size:12.5px;color:#b4c0cc}#badges .bar{width:80%;height:5px;border-radius:3px;background:#3a4a5c;overflow:hidden}#badges .bar u{display:block;height:100%;background:#8cc4ff}#badges .key{display:flex;flex-wrap:wrap;gap:14px;margin-top:12px;font-size:13px;color:#b4c0cc}#badges .key span{display:flex;align-items:center;gap:6px}#badges label{display:flex;gap:10px;align-items:center;margin-top:16px;font-size:15px}#badges label input{width:22px;height:22px}.bcard{background:#18222f;color:#f2f4f5;border-radius:14px;padding:14px 18px;margin:0 0 14px;font-family:system-ui,sans-serif}.bcard h3{margin:0 0 4px;font-size:19px}.bcard .r{display:flex;gap:16px;align-items:center;padding:10px 0}.bcard .r div{display:grid;gap:2px}.bcard .r small{color:#b4c0cc;font-size:14px}.bcard button{width:100%;min-height:46px;border:0;border-radius:10px;background:#2b394b;color:#fff;font:600 16px system-ui,sans-serif}.m{line-height:0}';
  const style=()=>{if(!document.getElementById('b-css')){const s=el('style','',css);s.id='b-css';document.head.append(s)}};
  let box=null,rides=[],run=false,closed=null;
  function tile(b){const secret=b.group==='hidden'&&!b.at,t=el('div','t');t.append(pic(b,64),el('b','',secret?'Hidden':b.name));
    if(!secret)t.append(el('small','',b.state==='dim'&&b.group!=='month'?'Dimmed':b.sub));
    if(!secret&&b.bar!==undefined){const i=el('span','bar'),u=el('u');u.style.width=Math.min(100,Math.round(b.bar*100))+'%';i.append(u);t.append(i)}return t}
  function draw(){
    const all=compute(rides).filter(b=>b.sport===(run?'run':'ride')),mName=MONTHS[+today().slice(5,7)-1],d=box.querySelector('.in');d.textContent='';
    const head=el('header'),back=el('button','','Back');back.id='b-back';back.onclick=close;head.append(el('h2','','Badges'),back);
    const chips=el('div','chips');for(const[v,label]of[[false,'Riding'],[true,'Running']]){const b=el('button','',label);b.dataset.v=v?'run':'ride';b.setAttribute('aria-pressed',v===run);b.onclick=()=>{run=v;draw()};chips.append(b)}
    const key=el('div','key');for(const[s,l]of[['shine','Shining: earned in the last 90 days'],['dim','Dimmed: earn it again'],['none','Not yet']]){const x=el('span');x.innerHTML=medal(s,'5','blue',24);x.append(l);key.append(x)}
    d.append(head,chips,key);
    const order={shine:0,dim:1,none:2},part=(title,note,list)=>{const s=el('section'),g=el('div','g');for(const b of list)g.append(tile(b));s.dataset.g=title;s.append(el('h3','',title),el('p','',note),g);d.append(s)};
    part(mName,'Monthly badges: one '+(run?'run':'ride')+' for the short ones, the whole month for the long ones.',all.filter(b=>b.group==='month'));
    part('Lifetime','The long haul. Every kilometre saved on this device, past ones included.',all.filter(b=>b.group==='life'));
    part(run?'Routes and track':'Routes','Finish a route 1, 5, 10 or 25 times to raise its level.'+(run?' Distance can add up over several runs.':''),all.filter(b=>b.group==='route').sort((a,b)=>order[a.state]-order[b.state]||b.level-a.level));
    part('Hidden','A few more are out there. They show up when you earn them.',all.filter(b=>b.group==='hidden'));
    const label=el('label'),c=el('input');c.type='checkbox';c.id='b-on';c.checked=on();c.onchange=()=>{try{localStorage.setItem(KEY,c.checked?'0':'1')}catch(e){}if(closed)closed()};
    label.append(c,'Show badges');d.append(label,el('p','','Only you see them. They are worked out on this device from the rides saved on it.'));
  }
  async function open(running,after){style();closed=after||closed;run=!!running;rides=await load();
    if(!box){box=el('div');box.id='badges';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Badges');box.append(el('div','in'));document.body.append(box)}
    draw();box.hidden=false;box.scrollTo(0,0);box.querySelector('#b-back').focus({preventScroll:true})}
  function close(){if(box)box.hidden=true}
  const up=()=>!!box&&!box.hidden;
  addEventListener('keydown',e=>{if(e.key==='Escape'&&up()){close();e.stopImmediatePropagation()}},true);

  /* the small badge on each route's picture in the picker: the level, or on the track the most laps earned */
  async function mark(grid,running){
    for(const m of grid.querySelectorAll('.card>.badge'))m.remove();if(!on())return;
    const all=compute(await load()).filter(b=>b.sport===(running?'run':'ride')&&b.group==='route');
    for(const c of grid.querySelectorAll('.card')){const mine=all.filter(b=>b.course===c.dataset.k);if(!mine.length||c.querySelector(':scope>.badge'))continue;
      const b=mine.filter(x=>x.level).pop()||mine[0],s=pic(b,46);s.classList.add('badge');s.title=b.level?b.name+', '+b.sub:'No badge yet';c.append(s)}}

  /* what the ride just saved earned, as a card; null if nothing or badges are off */
  function card(list,seeAll){
    if(!on())return null;const got=earned(list);if(!got.length)return null;style();
    const c=el('section','bcard');c.append(el('h3','',got.length===1?'New badge':'New badges'));
    for(const b of got){const r=el('div','r'),t=el('div'),month=MONTHS[+b.at.slice(5,7)-1];r.append(pic(b,54),t);
      t.append(el('b','',b.group==='route'&&b.id.includes(':route:')?b.name+', level '+b.level:b.group==='life'?b.name+(b.txt==='42.2'?'':' lifetime'):b.id.includes(':laps:')?'Greek track, '+b.level+' laps':b.name),
        el('small','',b.group==='month'?month+' badge':b.group==='hidden'?b.sub:b.group==='life'?'Every kilometre counts':'Route badge'));c.append(r)}
    if(seeAll){const a=el('button','','See all badges');a.onclick=seeAll;c.append(a)}
    return c}

  return{compute,earned,medal,open,close,up,on,mark,card,load,NAMES};
})();
window.badges=BADGES;
