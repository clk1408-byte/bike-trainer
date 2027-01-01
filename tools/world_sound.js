/* ---------- The sound of the place, on every ride: whoever passes, and a bird now and then. In between it is quiet.
   What stays in one place (a bird in a tree, an animal in its field, a waterfall) is heard from there: it swells as you come up to it, passes to one side and falls behind, a little lower in pitch once passed. Where you ride past the same spot again it is not the same again.
   Vehicles coming by, a freewheel when a bike goes by (now and then with its bell), runners' feet, a tram's bell, a train on its rails and its horn, animals near the road, birds. Death Road has more: drips, a waterfall, a truck's horn before a blind bend, gravel under the tyres, and whoever goes over the edge is heard going.
   Nearly all of these are real recordings (world_samples.js, credits/sounds.md), picked by Christian by ear (Dec 29). Still made here: the engine of a vehicle that isn't coming by, the waterfall and the yell.
   No constant noise: wind, insects and a tyre made of noise were tried and came across as noise (Christian, Dec 25).
   On unless switched off: Options, "Sound of the place". Who is near comes from world_hear.js ---------- */
const PLACE=(()=>{
  /* random numbers of its own: whether the sound is on must not change what happens on the road */
  let seed=Date.now()>>>0;const rnd=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};let ac=null,N=null,show=(store.get('placesound')??store.get('carsound'))!==false,tick=0,quiet=1,bird=12,drip=8,horn=90,call=6,ding=0,lately=null,hoof=0,toot=20,wail=100;const met=new WeakMap(),roll=new WeakMap(); /* who has made its sound already; who coasts */
  /* the instruments. ctx may also be an offline one, for the test */
  function make(ctx){const rate=ctx.sampleRate,buf=(sec,fn)=>{const b=ctx.createBuffer(1,rate*sec|0,rate),x=b.getChannelData(0);fn(x);return b},F=(type,f,q)=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q||.7;return n},G=v=>{const n=ctx.createGain();n.gain.value=v;return n},chain=(...l)=>{l.reduce((a,b)=>(a.connect(b),b));return l[l.length-1]};
    const hiss=buf(5,x=>{for(let i=0;i<x.length;i++)x[i]=rnd()*2-1}),
      /* an engine, stroke by stroke: 24 a second, no two quite alike */
      strokes=buf(2,x=>{const n=x.length;for(let k=0;k<48;k++){const at=(k/24+(rnd()-.5)*.003)*rate|0,a=(k%6===0?1:.72)*(.85+.3*rnd());for(const[f,ring,v]of[[72,.03,1],[155,.022,.8],[330,.012,.55],[640,.007,.32],[1180,.004,.14]]){const l=rate*ring*5|0,q=f*(.97+.06*rnd());for(let j=0;j<l;j++)x[(at+j+n)%n]+=.4*a*v*Math.exp(-j/rate/ring)*Math.sin(6.28318*q*j/rate)}}});
    const src=b=>{const s=ctx.createBufferSource();s.buffer=b;s.loop=true;s.start(0,rnd()*2);return s},out=G(0),lim=ctx.createDynamicsCompressor();lim.threshold.value=-14;lim.ratio.value=8;chain(out,lim,ctx.destination);
    const n=src(hiss),water=G(0),wpan=ctx.createStereoPanner?ctx.createStereoPanner():G(1),live=G(1),tyre=G(0),Pan=()=>ctx.createStereoPanner?ctx.createStereoPanner():G(1),motor=src(strokes),engine=G(0),epan=Pan(),free=G(0),fpan=Pan(),run=G(0),rpan=Pan(),train=G(0),tpan=Pan(),stroll=G(0),spanner=Pan();chain(stroll,spanner,out);chain(run,rpan,out);chain(train,tpan,out);tyre.connect(out);chain(motor,F('lowpass',1500),engine,epan,out);chain(free,fpan,out);
    /* a recording, once it is unpacked */
    const when=f=>SAMPLES.done?f():SAMPLES.ready.then(f),
      /* one that goes round and round into `to`; `avg` is how loud it is when `to` is turned right up to 1 */
      loop=(name,to,avg,on=1)=>{const s=ctx.createBufferSource(),g=G(0);s.loop=true;chain(s,g,to);when(()=>{const b=SAMPLES.buf[name];if(!b)return;s.buffer=b;s.loopStart=.2;s.loopEnd=b.duration-.25;g.gain.value=on*avg/SAMPLES.rms[name];s.start(0,.2+rnd()*1.5)});return{s,g,full:()=>SAMPLES.done?avg/SAMPLES.rms[name]:0}},
      /* two freewheels for fast bikes and one for slow ones, all turning, one of them heard */
      wheels=['wheel1','wheel2','wheelSlow'].map((k,i)=>loop(k,free,.0709,i?0:1)),
      feet=[loop('feetRoad',run,.062),loop('feetDirt',run,.062,0)],
      /* walkers' steps: single footfalls cut out of the runner's recording and set down at a walking pace */
      walking=when(()=>{const b=SAMPLES.buf.feetRoad;if(!b)return;const x=b.getChannelData(0),R_=b.sampleRate,w=R_*.01|0,env=[];for(let i=0;i+w<x.length;i+=w){let m=0;for(let j=i;j<i+w;j++)m=Math.max(m,Math.abs(x[j]));env.push(m)}
        const hits=[];for(const[v,i]of env.map((v,i)=>[v,i]).sort((a,b)=>b[0]-a[0])){if(i>1&&i<env.length-18&&hits.every(h=>Math.abs(h[1]-i)>25))hits.push([v,i]);if(hits.length===8)break}if(!hits.length)return;
        const loop_=ctx.createBuffer(1,R_*.56*hits.length|0,R_),y=loop_.getChannelData(0),L=R_*.17|0;hits.forEach(([v,i],n)=>{const from=(i-1)*w,to=(n*.56+(rnd()-.5)*.03+.03)*R_|0;for(let j=0;j<L&&to+j<y.length;j++)y[to+j]+=x[from+j]/v*Math.min(1,j/(R_*.008))*Math.min(1,(L-j)/(R_*.07))});
        const s=ctx.createBufferSource();s.buffer=loop_;s.loop=true;chain(s,F('lowpass',2600),stroll);s.start(0,rnd()*2)}),
      /* a hoof on the road: a short hollow knock */
      knock=buf(.09,x=>{for(let i=0;i<x.length;i++)x[i]=(rnd()*2-1)*Math.exp(-i/(rate*.012))}),
      /* once: how loud its loudest moment is to be, where from, and `skip` seconds into it */
      play=(name,t,level,pan,to,skip=0)=>{const h={};when(()=>{const b=SAMPLES.buf[name];if(!b)return;const s=ctx.createBufferSource(),g=G(level/SAMPLES.rms[name]),p=Pan();if(p.pan)p.pan.value=clamp(pan,-.8,.8);s.buffer=b;chain(s,g,p,to||out);s.start(t,skip);
        /* for one that stays where it is: f times as loud as at the start, and where it is heard from now */
        h.end=t+b.duration;h.move=(f,q,now)=>{g.gain.setTargetAtTime(level*f/SAMPLES.rms[name],now,.15);s.playbackRate.setTargetAtTime(q.rate,now,.15);if(p.pan)p.pan.setTargetAtTime(q.pan,now,.15)}});return h};
    chain(n,F('highpass',350),F('lowpass',2600),water,wpan,out);live.connect(out);
    loop('rails',train,.097);loop('gravel',tyre,.04);
    /* one of these, never the same twice in a row */
    let last='';const any=l=>{let k=l[rnd()*l.length|0];if(k===last&&l.length>1)k=l[(l.indexOf(k)+1)%l.length];return last=k};
    /* who calls, the recordings, and how loud against the level asked for */
    const CALL={};for(const[who,l,k]of[['duck',['duck1','duck1','duck2'],.15],['hen',['duck1'],.15],['coot',['coot'],.12],['goose',['goose1','goose2'],.25],['stork',['stork1','stork2'],.13],['gull',['gull1','gull2'],.22],['raven',['raven'],.19],['goats',['goats'],.16],['sheep',['sheep'],.184],['dog',['dog'],.26]])CALL[who]=(t,v,p)=>play(any(l),t,v*k,p);
    /* something going by: how loud at its loudest */
    const BY={car:.027,van:.027,moto:.027,bus:.045,tractor:.045,truck:.045,truckSlow:.045,boat1:.016,boat2:.016};
    return{out,water,wpan,tyre,motor,engine,epan,free,fpan,run,rpan,train,tpan,calls:CALL,play,
      /* which freewheel (0, 1 fast, 2 slow) and how fast it turns */
      wheel(i,r,t){wheels.forEach((w,j)=>{w.s.playbackRate.setTargetAtTime(r,t,.2);w.g.gain.setTargetAtTime(j===i?w.full():0,t,.05)})},
      /* a runner on the gravel sounds unlike one on the pavement */
      surface(off,t){feet.forEach((f,j)=>f.g.gain.setTargetAtTime(j===(off?1:0)?f.full():0,t,.1))},
      /* a vehicle coming by: `skip` seconds into its recording, `k` how near it passes */
      pass(name,t,k,p,skip){play(name,t,BY[name]*k,p,out,skip)},
      bell(t,v,p){play('bell',t,v*.362,p)},clang(t,v,p){play('tram',t,v*.245,p)},whistle(t,v,p){play('freight',t,v,p)},
      stroll,spanner,
      hoof(t,v,p,k){const s=ctx.createBufferSource(),q=Pan(),g=G(v*4.5);s.buffer=knock;s.playbackRate.value=k;if(q.pan)q.pan.value=p;chain(s,F('bandpass',820,5),g,q,live);s.start(t)},
      /* a car's horn out on a city street, never out of silence: first a car is heard going by over there (its recording, slowed and dulled), and while it is at its nearest it gives a short toot
         (the truck's horn, higher, coming in and going away softly). The car then fades off */
      beep(t,h,len){const B=SAMPLES.done&&SAMPLES.buf;if(!B||!B.horn||!B.car)return;const out_=(name,v,cut,rate)=>{const s=ctx.createBufferSource(),l=F('lowpass',cut,.5),g=G(0),q=Pan();s.buffer=B[name];s.playbackRate.value=rate;if(q.pan)q.pan.value=h.pan;chain(s,l,g,q,live);return{s,g,q,v:v/SAMPLES.rms[name]}};
        const car=out_('car',h.gain*.6,Math.min(h.cut,1100),.8),lead=(SAMPLES.peak.car||3)/.8;car.g.gain.setValueAtTime(0,t);car.g.gain.linearRampToValueAtTime(car.v,t+2);car.s.start(t);
        const at=t+lead,{s,g,q,v}=out_('horn',h.gain,Math.min(h.cut,2600),1.22);if(h.echo){const e=ctx.createDelay(1);e.delayTime.value=.19;chain(g,e,F('lowpass',1500),G(.25),q)}
        g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(v,at+.12);g.gain.setValueAtTime(v,at+.12+len);g.gain.linearRampToValueAtTime(0,at+.3+len);s.start(at,.46);s.stop(at+len+.4)},
      /* a siren out on the streets, made here: it wails up and down for `len` seconds. set() says how loud, which side and how muffled, as it goes along */
      siren(t,len){const o=ctx.createOscillator(),l=F('lowpass',1500,.6),fade=G(0),g=G(0),q=Pan(),e=ctx.createDelay(1),back=G(.3);o.type='triangle';for(let a=0;a<len;a+=4.4){o.frequency.setValueAtTime(620,t+a);o.frequency.exponentialRampToValueAtTime(1300,t+a+2);o.frequency.exponentialRampToValueAtTime(620,t+a+4.4)}
        fade.gain.setValueAtTime(0,t);fade.gain.linearRampToValueAtTime(1,t+4.5);fade.gain.setValueAtTime(1,t+len-4.5);fade.gain.linearRampToValueAtTime(0,t+len);chain(o,l,fade,g,q,live);e.delayTime.value=.41;chain(g,e,back,q);o.start(t);o.stop(t+len+.1);
        return{end:t+len,set(h,now){g.gain.setTargetAtTime(h.gain,now,.3);l.frequency.setTargetAtTime(h.cut,now,.3);if(q.pan)q.pan.setTargetAtTime(h.pan,now,.3);back.gain.setTargetAtTime(h.echo?.35:.08,now,.3);if(h.bend!==undefined&&o.detune)o.detune.setTargetAtTime(h.bend,now,.15)}}},
      honk(t,v){play('horn',t,v*.77,0)},drop(t){play('drip',t,.007,rnd()*1.6-.8,live)},
      /* a sound from a place: gain, side, dullness and pitch can be changed while it plays. `echo`: the far side of a valley gives a little of it back. Null until the recordings are unpacked */
      place(t,name,h,echo){const b=SAMPLES.done&&SAMPLES.buf[name];if(!b)return null;const s=ctx.createBufferSource(),l=F('lowpass',h.cut,.5),g=G(h.gain/SAMPLES.rms[name]),p=Pan();if(p.pan)p.pan.value=h.pan;s.buffer=b;s.playbackRate.value=h.rate||1;chain(s,l,g,p,live);
        if(echo){const e=ctx.createDelay(1),q=Pan();e.delayTime.value=.33;if(q.pan)q.pan.value=-h.pan*.6;chain(g,e,F('lowpass',2800),G(.28),q,live)}s.start(t);
        return{end:t+b.duration/(h.rate||1),set(h,now){g.gain.setTargetAtTime(h.gain/SAMPLES.rms[name],now,.15);l.frequency.setTargetAtTime(h.cut,now,.15);s.playbackRate.setTargetAtTime(h.rate||1,now,.15);if(p.pan)p.pan.setTargetAtTime(h.pan,now,.15)}}},
      /* someone goes over the edge: a yell from close by that drops, dulls and dies away, and the far wall gives a little of it back */
      yell(t,pan=0,k=1){const L=3.6,p=Pan(),l=F('lowpass',5200),g=G(0),e=ctx.createDelay(1),w=G(.22),o=ctx.createOscillator(),vib=ctx.createOscillator(),va=G(13);if(p.pan)p.pan.value=clamp(pan,-.7,.7);o.type='sawtooth';for(const[a,f]of[[0,330],[.16,560],[.7,610],[1.5,520],[L,250]])a?o.frequency.exponentialRampToValueAtTime(f*k,t+a):o.frequency.setValueAtTime(f*k,t);vib.frequency.value=6.3;chain(vib,va,o.frequency);
        g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.2,t+.08);g.gain.setValueAtTime(.2,t+.55);g.gain.exponentialRampToValueAtTime(.0005,t+L);l.frequency.setValueAtTime(5200,t+.5);l.frequency.exponentialRampToValueAtTime(450,t+L);
        for(const[f,q,v]of[[790,5,1.7],[1260,7,1.1],[2700,8,.5]])chain(o,F('bandpass',f,q),G(v),l);chain(l,g,p,out);e.delayTime.value=.55;chain(p,e,w,out);for(const x of[o,vib]){x.start(t);x.stop(t+L+.1)}}}}
  const ramp=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
  /* what can be heard at a place: y height, d metres of this ride, v speed in m/s. The water only from close by */
  function mixAt(y,d,v=0){if(!R.andes)return{tyre:0,water:0,birds:P===S.winter?0:R.forest?1:.7,drips:0,old:false};let s='asphalt';for(const[a,k]of R.andes.surf||[])if(d>=a)s=k;let w=0,fall=null;for(const f of R.andes.falls||[]){const k=Math.min(1,.45+f.flow_dry+f.width_bottom_m*.08)/(1+(Math.abs(d-f.d_m)/22)**4);if(k>w){w=k;fall=f}}
    return{tyre:s==='gravel'&&v>.5?.042*Math.sqrt(clamp(v/9,.15,1.4)):0,water:w<.02?0:.016*w,fall,birds:ramp(1200,1500,y)*(1-ramp(3000,3400,y))+.5*(1-ramp(1200,1500,y)),drips:ramp(2000,2300,y)*(1-ramp(3000,3300,y)),old:s==='gravel'}}
  /* Montreal's island on a summer day: many different things, one at a time and far apart, so none of them comes to be expected.
     Each comes from a place of its own, and is as loud, as far to one side and as muffled as that place is from the rider.
     [recording, how loud close by, how often against the others, is it a bird, where it is, full loudness within (m), not heard beyond (m)] */
  const at=(x,z)=>()=>[x,z],
    /* in a tree beside the road, a little way ahead */
    trees=(near,wide)=>i=>treeAt(ahead(i),near+wide),
    /* the nearest water's edge */
    shore=(i,x,z)=>{let best=1e12,p=null;for(const[,o]of SCAN.S?.water||[])for(const q of o){const d=(q[0]-x)**2+(q[1]-z)**2;if(d<best){best=d;p=q}}return p&&[p[0],p[1]]},
    /* the things far off are drawn by world_circuit.js, which says where they are */
    drawn=k=>()=>CIRCUIT.at[k],boat=(i,x,z)=>CIRCUIT.shell(x,z),
    /* where the geese stand, as world_circuit.js puts them */
    geese=(i,x,z)=>[1520,3380].map(d=>{const k=d/STEP|0;return[R.x[k],R.z[k]]}).sort((a,b)=>Math.hypot(a[0]-x,a[1]-z)-Math.hypot(b[0]-x,b[1]-z))[0],
    /* soft, behind everything: all of them well under a car or a bike going by, and far under the surprises */
    MTL=[['mtlRobin',.0075,.45,1,trees(14,26),22,160],['mtlBlackbird',.007,.45,1,trees(14,30),22,170],['mtlSparrow',.007,.45,1,trees(14,26),22,150],['mtlGoldfinch',.0065,.4,1,trees(12,24),20,130],['mtlCardinal',.0065,.4,1,trees(16,30),24,180],
      ['mtlCrows',.0065,.8,0,trees(35,90),40,450],['mtlCicada',.0045,1,0,trees(14,30),22,140],['dog',.0055,.4,0,trees(20,50),25,220],
      ['gull1',.007,.6,0,shore,30,350],['gull2',.0055,.5,0,shore,30,350],['duck2',.0055,.6,0,shore,15,110],['mtlWater',.005,.8,0,shore,12,70],['goose1',.007,.8,0,geese,20,220],
      /* far things: the bells of Notre-Dame and a ship on the river, the coaster at La Ronde, the oars of a rowing boat */
      ['mtlBells',.0045,.8,0,drawn('church'),600,3600],['mtlShip',.005,.7,0,drawn('ship'),450,2600],['mtlCoaster',.006,1.6,0,drawn('coaster'),420,2100],['mtlOars',.007,1.6,0,boat,40,420]];
  /* from e metres ahead and o metres to the right: how loud against close by (0: too far), which side, and how much of the high end is left */
  function heardAt(e,o,ref,range){const d=Math.hypot(e,o),k=d>=range?0:Math.pow(ref/Math.max(ref,d),.8)*ramp(range,range*.8,d);return{k,pan:clamp(o/(d||1)*.85*Math.min(1,d/8),-.85,.85),cut:clamp(20000/(1+d/140),900,16000)*(e<0?.7:1)}}
  /* the rider closing on a sound raises its pitch a little, leaving it lowers it */
  const pitch=(e,o,v)=>1+v*e/(Math.hypot(e,o)||1)/343;

  /* ---- where the trees are: those the scan counted, and those planted along the farm roads. In squares of 40 m ---- */
  let grove=null,groveFor=null;
  function groves(){if(groveFor===R)return grove;groveFor=R;grove=new Map();const add=(x,z)=>push(grove,Math.floor(x/40)+','+Math.floor(z/40),[x,z]);
    if(R.scan)for(const t of SCAN.S?.trees||[])add(t[0],t[1]);for(const t of FARM.listed())add(t.x,t.z);return grove}
  /* a tree within `off` metres of the road at step i, or null where there is none: open ground */
  function treeAt(i,off){const k=clamp(i,1,R.n-2),x=R.x[k],z=R.z[k],G=groves(),l=[],a=Math.floor(x/40),b=Math.floor(z/40),m=Math.ceil(off/40);
    for(let p=a-m;p<=a+m;p++)for(let q=b-m;q<=b+m;q++)for(const t of G.get(p+','+q)||[]){const d=Math.hypot(t[0]-x,t[1]-z);if(d>6&&d<off&&!((st.v||0)>2&&HEAR.from(t[0],t[1])[0]<5))l.push(t)}
    return l.length?l[rnd()*l.length|0]:null}
  /* how far up the road to look for a spot, so that it sounds as the rider comes by it */
  const ahead=i=>i+((clamp((st.v||0)*1.4,8,35)+rnd()*12)/STEP|0);

  /* ---- what was heard where, so that passing again is not the same again (laps, there and back) ---- */
  let memR=null,odo=0,trail=[],told=[];
  function travel(v,w){if(memR!==R){memR=R;odo=0;trail=[];told=[];voices=[]}odo+=v*w;const l=trail[trail.length-1];if(!l||odo-l[2]>=40)trail.push([bike.position.x,bike.position.z,odo])}
  /* how many times the rider has come by here, this time counted: stretches of the trail near the spot, well apart from each other */
  function passes(x,z){let n=0,last=-1e9;for(const[a,b,o]of trail)if(Math.hypot(a-x,b-z)<80){if(o-last>300)n++;last=o}return Math.max(1,n)}
  /* may something sound here? Not where something did the last time by; and where something ever did, often nothing. `not`: what has been heard round here, to choose another */
  function spot(){const x=bike.position.x,z=bike.position.z,pass=passes(x,z),near=told.filter(q=>Math.hypot(q.x-x,q.z-z)<250),close=near.filter(q=>Math.hypot(q.x-x,q.z-z)<150);
    if(close.some(q=>q.pass>=pass-1)||close.length&&rnd()<.4)return null;return{not:near.map(q=>q.name),heard:name=>told.push({x,z,pass,name})}}
  let heard=[],voices=[];
  function island(i,not=[]){const x=R.x[i],z=R.z[i],l=[];for(const e of MTL){if(heard.includes(e[0])||not.includes(e[0]))continue;const p=e[4](i,x,z);if(p&&Math.hypot(p[0]-x,p[1]-z)<e[6]*.95)l.push([e,p])}
    let n=rnd()*l.reduce((s,q)=>s+q[0][2],0),pickd=null;for(const q of l){pickd=q;if((n-=q[0][2])<0)break}if(!pickd)return null;const[e,p]=pickd;heard.push(e[0]);if(heard.length>7)heard.shift();
    return{name:e[0],v:e[1],bird:!!e[3],at:p,ref:e[5],range:e[6]}}
  /* ---- what lies between: buildings (where the ride has them), a rise in the ground and trees make a sound softer and duller, never louder. A building beside the source gives a little of it back ---- */
  let walls=null,wallsFor=null;
  function built(){if(wallsFor===R)return walls;wallsFor=R;walls=new Map();for(const[rows,from]of[[R.park&&R.park.blocks,8],[R.mex&&R.mex.blocks,4]])for(const r of rows||[]){if(r[0]<6)continue;const p=r.slice(from);let a=1e9,b=-1e9,c=1e9,d=-1e9;for(let i=0;i+1<p.length;i+=2){a=Math.min(a,p[i]);b=Math.max(b,p[i]);c=Math.min(c,p[i+1]);d=Math.max(d,p[i+1])}
      for(let x=Math.floor(a/40);x<=b/40;x++)for(let z=Math.floor(c/40);z<=d/40;z++)push(walls,x+','+z,p)}return walls}
  const inside=(x,z)=>{for(const p of built().get(Math.floor(x/40)+','+Math.floor(z/40))||[]){let in_=false;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)if((p[i+1]>z)!==(p[j+1]>z)&&x<(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])+p[i])in_=!in_;if(in_)return true}return false};
  function between(ax,az,bx,bz){const d=Math.hypot(bx-ax,bz-az),n=Math.min(40,Math.ceil(d/10)),ground=R.scan?(x,z)=>SCAN.height(x,z):null,ya=ground?ground(ax,az)+1.5:0,yb=ground?ground(bx,bz)+1.5:0,G=groves();let wall=0,hill=0,leaves=0;
    for(let i=1;i<n;i++){const f=i/n,x=ax+(bx-ax)*f,z=az+(bz-az)*f;if(f*d<6||(1-f)*d<8)continue;if(inside(x,z))wall=1;if(ground&&ground(x,z)>ya+(yb-ya)*f+.5)hill=1;
      if((G.get(Math.floor(x/40)+','+Math.floor(z/40))||[]).some(t=>Math.hypot(t[0]-x,t[1]-z)<5))leaves++}
    const echo=[0,1,2,3,4,5,6,7].some(i=>inside(bx+Math.cos(i*.785)*30,bz+Math.sin(i*.785)*30));
    return{k:(wall?.4:1)*(hill?.55:1)*Math.max(.7,1-.05*leaves),cut:(wall?.3:1)*(hill?.5:1)*Math.max(.6,1-.08*leaves),echo}}
  const shade=(x,z)=>between(bike.position.x,bike.position.z,x,z);
  /* what is already playing close by, and the rider's own speed, cover what is far off */
  let others=0;const over=d=>{const far=clamp((d-30)/150,0,1);return(1-.6*others*far)*(1-.2*far*clamp((st.v||0)/12,0,1))};
  /* where a source is now, seen from the rider: it moves round and fades as they ride on */
  const where=q=>{const[e,o]=HEAR.from(q.at[0],q.at[1]),h=heardAt(e,o,q.ref,q.range),m=shade(q.at[0],q.at[1]);return{gain:q.v*h.k*m.k*over(Math.hypot(e,o)),pan:h.pan,cut:Math.max(500,h.cut*m.cut),rate:pitch(e,o,st.v||0)}}
  const land1=()=>R.andes?'andes':!R.dutch?'north':R.dutch.med?'med':'dutch';
  /* a bird on the other rides: in a tree, or else, seldom, a small one of the open fields. Death Road has no field bird */
  const FIELD=['mtlSparrow','mtlGoldfinch'];
  const BIRDS={north:['north1','north2','north3'],dutch:['bird1','bird2','dutch1','dutch2'],med:['bird1','bird2','med1','med2'],andes:['andes1','andes2']};
  function birdAt(i){const s=spot();if(!s)return false;const where=land1(),andes=where==='andes';let at=treeAt(ahead(i),45),list=BIRDS[where];
    if(!at){if(andes||R.stadium||R.velo||rnd()>.15)return true;const k=clamp(ahead(i),1,R.n-2),dx=R.x[k+1]-R.x[k-1],dz=R.z[k+1]-R.z[k-1],l=Math.hypot(dx,dz)||1,o=(rnd()<.5?-1:1)*(20+rnd()*30);at=[R.x[k]-dz/l*o,R.z[k]+dx/l*o];list=FIELD}
    const fresh=list.filter(n=>!s.not.includes(n)),name=(fresh.length?fresh:list)[rnd()*(fresh.length||list.length)|0];s.heard(name);
    return{name,at,v:(andes?.013:.014)*(.7+.3*rnd()),ref:andes?20:14,range:andes?170:150,echo:andes}}
  /* is it time for a sound from a place, and which? Montreal: one at a time, and a long quiet after it; none while the racing car is by or at the finish */
  function due(i,w,m,hush){if(R.circuit){if(hush||(bird-=w)>=0)return null;const s=spot(),q=s&&island(i,s.not);bird=q?45+rnd()*45:8;if(q)s.heard(q.name);return q}
    if((bird-=w*m.birds)>=0)return null;const q=birdAt(i);bird=q?25+rnd()*50:8;return q&&q.name?q:null}
  /* ---- a city beside the ride (Central Park: R.park.streets). Both sounds have a place on a real street, and how near it is says how loud and how long.
     Horns: fixed places, where a street runs closest to the drive. Siren: something going along a street, heard from where it has got to ---- */
  const HORN_NEAR=170;
  function street(x,z){let best=null,m=1e9;for(const l of R.park.streets)for(let i=0;i+1<l.length;i++){const ax=l[i][0],az=l[i][1],dx=l[i+1][0]-ax,dz=l[i+1][1]-az,l2=dx*dx+dz*dz,f=clamp(((x-ax)*dx+(z-az)*dz)/(l2||1),0,1),px=ax+dx*f,pz=az+dz*f,d=Math.hypot(px-x,pz-z);if(d<m){m=d;const n=Math.sqrt(l2)||1;best=[px,pz,dx/n,dz/n]}}return best&&{at:[best[0],best[1]],u:[best[2],best[3]],d:m}}
  let places=null,placesFor=null;
  function horns(){if(placesFor===R)return places;placesFor=R;places=[];const near=[];if(!(R.park&&R.park.streets))return places;for(let d=0;d<R.len;d+=50){const k=clamp(d/STEP|0,0,R.n-1),q=street(R.x[k],R.z[k]);if(q&&q.d<HORN_NEAR)near.push({d,off:q.d,at:q.at})}
    for(const p of near.sort((a,b)=>a.off-b.off))if(places.every(q=>Math.abs(q.d-p.d)>=350&&Math.hypot(q.at[0]-p.at[0],q.at[1]-p.at[1])>=150))places.push(p);places.sort((a,b)=>a.d-b.d);return places}
  /* how a siren on its way sounds from here */
  /* near is much louder than far: a steeper fall than the ride's other sounds, with the air taking the high end */
  const fall=(d,ref,range)=>d>=range?0:Math.pow(ref/Math.max(ref,d),1.3)*ramp(range,range*.8,d);
  const SIREN_FAR=600,SIREN_V=22,SIREN_LEN=13;
  const sirenAt=q=>{const[e,o]=HEAR.from(q.at[0],q.at[1]),h=heardAt(e,o,60,SIREN_FAR),d=Math.hypot(e,o),m=shade(q.at[0],q.at[1]);q.d=d;return{gain:.007*fall(d,60,SIREN_FAR)*m.k*over(d),pan:h.pan,cut:Math.max(450,clamp(4000/(1+d/90),700,2600)*m.cut),echo:m.echo}};
  function city(w){if(!(R.park&&R.park.streets))return null;const out={},here=horns();toot-=w;
    if(toot<0)for(const p of here){const[e,o]=HEAR.from(p.at[0],p.at[1]),d=Math.hypot(e,o);if(Math.abs(st.d-p.d)>40||odo-(p.was??-1e9)<1000)continue; /* as the rider passes that part of the drive */
      const again=p.last!==undefined&&odo-p.last<R.len*1.5;p.was=odo;if(again||rnd()>.75)continue; /* never from the same place two laps running */
      const h=heardAt(e,o,45,340),m=shade(p.at[0],p.at[1]),len=(d<110?.16:.08)+rnd()*.07;p.last=odo;toot=20+rnd()*20;out.horn={gain:.01*fall(d,50,340)*m.k*over(d),pan:h.pan,cut:Math.max(500,clamp(6000/(1+d/60),900,5000)*m.cut),echo:m.echo,len,d};break}
    if((wail-=w)<0){wail=30;const x=bike.position.x,z=bike.position.z,q=street(x,z);
      if(q&&q.d<350){const way=rnd()<.5?1:-1,back=SIREN_V*SIREN_LEN/2,at=[q.at[0]-q.u[0]*way*back,q.at[1]-q.u[1]*way*back];wail=260+rnd()*240;out.siren={at,u:[q.u[0]*way,q.u[1]*way],off:q.d,len:SIREN_LEN}}}
    return out}
  /* carry it along its street; its voice follows until it has gone out of hearing */
  function sirenRun(q,t){const h=N.siren(t+.05,q.len);let last=t;h.set(sirenAt(q),t);siren_=q;
    voices.push({h,set(now){const dt=clamp(now-last,0,1);last=now;q.at=[q.at[0]+q.u[0]*SIREN_V*dt,q.at[1]+q.u[1]*SIREN_V*dt];const was=q.d,a=sirenAt(q);
      /* higher as it comes, lower as it goes */
      if(dt>0&&was!==undefined)a.bend=-1200*Math.log2(1+clamp((q.d-was)/dt,-40,40)/343);h.set(a,now)}})}
  let siren_=null,horn_=null;
  /* those who pass: the loudest engine, the nearest bike within 16 m, 9 where there are many (one that keeps beside you does not tick on and on), a runner and a train */
  /* where there are many bikes most of them pedal, without a sound, and one in three coasts */
  const coasts=x=>{if(R.rocky||R.andes||x.rel===undefined)return true;if(!roll.has(x.a))roll.set(x.a,rnd()<.33);return roll.get(x.a)};
  /* a vehicle that is coming by is its recording, started so that the loudest moment falls as it passes. One that keeps level with you, or stands, keeps the made engine. Two recordings at a time at most */
  const near=new WeakMap(),held=new WeakMap(),pick=new WeakMap();let busy=[];
  const freewheel=b=>{if(!b)return 0;if(b.v<7.5)return 2;if(!pick.has(b.a))pick.set(b.a,rnd()<.5?0:1);return pick.get(b.a)};
  function coming(l,w,t){busy=busy.filter(e=>e>t&&e<t+9);for(const x of l){if(!x.car)continue;const was=near.get(x.a);near.set(x.a,x.e);let h=held.get(x.a);if(h&&h.until){if(t<h.until)continue;held.delete(x.a)}if(was===undefined)continue;
      const r=(x.e-was)/w;if(!(r*x.e<0&&Math.abs(r)>=2&&Math.abs(r)<=70&&Math.abs(x.o)<=20)){held.delete(x.a);continue}
      const name=x.k==='truck'?(x.v>=13?'truck':'truckSlow'):x.k==='boat'?(x.v>=4?'boat1':'boat2'):x.k,lead=SAMPLES.peak[name]||3.5,s=-x.e/r;
      if(s>lead){held.set(x.a,{until:0});continue}if(busy.length>1){held.delete(x.a);continue}held.set(x.a,{until:t+9});busy.push(t+lead+2);N.pass(name,t+.02,clamp(1.2-Math.abs(x.o)/25,.4,1),clamp(x.o/6,-.7,.7),lead-s)}}
  function pass(l){const by=q=>l.filter(q).sort((x,y)=>Math.abs(x.e)-Math.abs(y.e))[0],side=x=>clamp(x.o/(3+Math.abs(x.e)*.35),-.7,.7);let c=null,f=0;for(const x of l)if(x.car&&!held.has(x.a)){const near=Math.max(0,1-Math.hypot(x.e,x.o)/(x.r||90))**2.6*(x.big?.3:.17)*(x.soft||1)*(x.v<.5?.35:1);if(near>f){f=near;c=x}}
    const b=by(x=>x.bike&&!x.a.off&&Math.abs(x.o)<9&&coasts(x)),h=b?Math.max(0,1-Math.abs(b.e)/(R.rocky||R.andes?16:9))*(b.rel===undefined?1:clamp((b.rel-.6)/1.5,0,1)):0,u=by(x=>x.k==='run'&&Math.abs(x.o)<9),g=u?Math.max(0,1-Math.hypot(u.e,u.o)/14):0,t=by(x=>x.k==='train'),w=t?Math.max(0,1-Math.hypot(t.e,t.o)/(t.freight?420:220)):0,y=by(x=>x.walk&&Math.abs(x.o)<7),s=y?Math.max(0,1-Math.hypot(y.e,y.o)/9):0,z=by(x=>x.k==='horse'),hf=z?Math.max(0,1-Math.hypot(z.e,z.o)/40):0;
    return{engine:f,turn:c?(c.turn||(c.big?.85:1.75))+.03*clamp(c.v,0,18):1,ep:c?side(c):0,free:b&&b.v>1?h*h*.035:0,which:freewheel(b),fast:b?b.v<7.5?clamp(b.v/5.5,.8,1.15):clamp(b.v/9,.9,1.2):1,fp:b?side(b):0,run:g*g*.05,rp:u?side(u):0,train:w*w*.11*(t?clamp(t.v/8,0,1):0),tp:t?side(t):0,walk:s*s*.04,wp:y?side(y):0,hoof:Math.pow(hf,1.6)*.05,hp:z?side(z):0}}
  /* what sounds once: a bell when a bike comes past, a tram's when it comes near, a dog, the train's horn from afar, and now and then an animal by the road */
  function greet(l,w,t,go){coming(l,w,t);ding-=w;call-=w;for(const x of l){if(met.has(x.a))continue;const d=Math.hypot(x.e,x.o),p=clamp(x.o/6,-.7,.7);
      if(x.k==='tram'){if(d<48&&x.v>1){met.set(x.a,1);if(ding<0){ding=9;N.clang(t+.05,.05,p)}}}
      else if(x.k==='train'){if(x.freight&&d<560){met.set(x.a,1);N.whistle(t+.05,.035,0)}}
      else if(x.bike&&x.rel!==undefined){if(go&&d<11&&x.rel>1&&'city lady bak kid tow'.includes(x.k)){met.set(x.a,1);if(ding<0&&rnd()<.3){ding=14;N.bell(t+.05,.032,p)}}}
      else if(x.k==='dog'){if(d<12){met.set(x.a,1);if(ding<0&&rnd()<.3){ding=20;N.calls.dog(t+.05,.05*clamp(1.15-d/14,.3,1),p)}}}}
    if(call<0){const q=l.filter(x=>x.animal&&N.calls[x.k]);if(R.dutch&&DUTCHLIFE.on()&&DUTCHLIFE.gulls())q.push({k:'gull',e:20,o:rnd()*20-10});call=q.length?22+rnd()*38:3;const s=q.length&&spot();if(q.length&&!s)call=8;if(s){const x=q[rnd()*q.length|0],h0=heardAt(x.e,x.o,14,150),k0=Math.max(.3,h0.k),h=N.calls[x.k](t+.05,.055*k0,h0.pan);s.heard(x.k);
      /* a gull flies with you; the others stay where they are */
      if(h&&x.k!=='gull'){const at=abs(x.e,x.o);voices.push({h,set(now){if(!h.move)return;const[e,o]=HEAR.from(at[0],at[1]),q=heardAt(e,o,14,150);h.move(q.k/k0,{pan:q.pan,rate:pitch(e,o,st.v||0)},now)}})}}}}
  /* e metres ahead and o to the right of the rider, as a place in the world */
  const abs=(e,o)=>{const s=Math.sin(st.yaw||0),c=Math.cos(st.yaw||0);return[bike.position.x+e*s-o*c,bike.position.z+e*c+o*s]};
  const side0=x=>clamp(x.o/8,-.7,.7);
  function wake(){if(ac||!show||!R)return;try{ac=new(window.AudioContext||window.webkitAudioContext)();N=make(ac)}catch(e){ac=null}}
  const bendAhead=d=>{const h=q=>Math.atan2(samp(R.x,Math.min(R.len,q+6))-samp(R.x,q),samp(R.z,Math.min(R.len,q+6))-samp(R.z,q));let a=Math.abs(h(d+20)-h(d+75));if(a>Math.PI)a=2*Math.PI-a;return a>1.1};
  /* with every picture; the mixing itself five times a second */
  let q0={engine:0,free:0,run:0,walk:0,hoof:0};
  function step(dt){tick+=dt;if(tick<.2)return;if(!ac)return;const w=tick;tick=0;const here=show&&R&&!document.hidden,t=ac.currentTime,S=(p,v,c)=>p.setTargetAtTime(v,t,c||.5);
    if(!here){S(N.out.gain,0,.15);quiet+=w;if(quiet>2&&ac.state==='running')ac.suspend().catch(()=>{});return}
    if(ac.state==='suspended')ac.resume().catch(()=>{});quiet=0;const d=clamp(st.d,0,R.len),v=st.v||0,m=lately=mixAt(samp(R.y,d),d,v),still=v<.5;S(N.out.gain,(still?.45:.8)*(SURPRISE.busy()?.3:1),.6);S(N.water.gain,m.water,.6);S(N.tyre.gain,m.tyre,.35);N.surface(!!(R.andes&&m.old),t);
    {const l=HEAR.around(),q=q0=pass(l);S(N.engine.gain,q.engine,.12);S(N.motor.playbackRate,q.turn,.3);if(N.epan.pan)S(N.epan.pan,q.ep,.12);S(N.free.gain,q.free,.12);N.wheel(q.which,q.fast,t);if(N.fpan.pan)S(N.fpan.pan,q.fp,.12);S(N.run.gain,q.run,.12);S(N.train.gain,q.train,.4);S(N.stroll.gain,q.walk,.15);if(N.spanner.pan)S(N.spanner.pan,q.wp,.15);
    /* four beats to a horse's walk, set down a little ahead of time */
    if(q.hoof>.001){if(hoof<t)hoof=t+.03;while(hoof<t+.25){N.hoof(hoof,q.hoof,q.hp,.9+rnd()*.25);hoof+=(rnd()<.5?.24:.31)+rnd()*.02}}if(N.rpan.pan){S(N.rpan.pan,q.rp,.12);S(N.tpan.pan,q.tp,.3)}greet(l,w,t,!still);for(const x of l)if(x.a.air&&!x.a.yelled){x.a.yelled=1;if(Math.abs(x.e)<120)N.yell(t+.02,side0(x),.92+rnd()*.2)}}
    travel(v,w);if(m.fall){const l=m.fall.line,p=l[l.length-1],[e,o]=HEAR.from(p[0],p[1]);if(N.wpan.pan)S(N.wpan.pan,heardAt(e,o,30,1e4).pan,.3)}
    voices=voices.filter(q=>!(q.h.end<=t));for(const q of voices)q.set(t);
    const i=clamp(d/STEP|0,0,R.n-1),sound=q=>{const h=N.place(t+.05,q.name,where(q),q.echo);if(h)voices.push({h,set:now=>h.set(where(q),now),name:q.name,bird:true})};
    others=clamp((q0.engine+q0.free+q0.run+q0.walk+q0.hoof)/.05,0,1);const c=!still&&!SURPRISE.busy()&&city(w);if(c&&c.horn)horn_=c.horn;if(c&&c.horn){N.beep(t+.05,c.horn,c.horn.len)}if(c&&c.siren)sirenRun(c.siren,t);
    const q=due(i,w,m,R.circuit&&(voices.some(q=>q.bird)||CIRCUIT.busy()||CIRCUIT.fans?.visible));if(q)sound(q);if((drip-=w*m.drips)<0){drip=15+rnd()*30;N.drop(t+.05)}if((horn-=w)<0&&m.old&&!still&&bendAhead(d)){horn=200+rnd()*160;N.honk(t+.1,.12)}}
  const but=document.createElement('button');but.id='placesound';const say=()=>{but.textContent='Sound of the place: '+(show?'on':'off');but.setAttribute('aria-pressed',show)};say();but.onclick=()=>{show=!show;store.set('placesound',show);say();wake()};
  addEventListener('pointerdown',wake);addEventListener('keydown',wake);
  /* for the whistle and the bell that other parts play: the sound switch silences them too */
  /* for a sound that another part times itself, as the steam train does */
  const play=(name,level,pan)=>{wake();if(show&&ac&&ac.state==='running')N.play(name,ac.currentTime+.05,level,pan)};
  return{ac:()=>{wake();return show?ac:null},city,street,soon:(horn,siren)=>{toot=horn?0:40;wail=siren?0:300;if(horn)for(const p of horns())p.was=p.last=undefined},horns,sirenAt,between,last:()=>({horn:horn_,siren:siren_}),step,but,play,island,heardAt,where,treeAt,due,travel,passes,make,mixAt,pass,greet:(l,w,t,go,n)=>{const o=N;N=n;try{greet(l,w,t,go)}finally{N=o}},now:()=>({on:!!ac&&show,state:ac&&ac.state,mix:lately})};
})();
