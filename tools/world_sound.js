/* ---------- The sound of the place, on every ride: whoever passes, and a bird now and then. In between it is quiet.
   Vehicles coming by, a freewheel when a bike goes by (now and then with its bell), runners' feet, a tram's bell, a train on its rails and its horn, animals near the road, birds. Death Road has more: drips, a waterfall, a truck's horn before a blind bend, gravel under the tyres, and whoever goes over the edge is heard going.
   Nearly all of these are real recordings (world_samples.js, credits/sounds.md), picked by Christian by ear (Dec 29). Still made here: the engine of a vehicle that isn't coming by, the waterfall and the yell.
   No constant noise: wind, insects and a tyre made of noise were tried and came across as noise (Christian, Dec 25).
   On unless switched off: Options, "Sound of the place". Who is near comes from world_hear.js ---------- */
const PLACE=(()=>{
  /* random numbers of its own: whether the sound is on must not change what happens on the road */
  let seed=Date.now()>>>0;const rnd=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};let ac=null,N=null,show=(store.get('placesound')??store.get('carsound'))!==false,tick=0,quiet=1,bird=12,drip=8,horn=90,call=6,ding=0,lately=null;const met=new WeakMap(),roll=new WeakMap(); /* who has made its sound already; who coasts */
  /* the instruments. ctx may also be an offline one, for the test */
  function make(ctx){const rate=ctx.sampleRate,buf=(sec,fn)=>{const b=ctx.createBuffer(1,rate*sec|0,rate),x=b.getChannelData(0);fn(x);return b},F=(type,f,q)=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q||.7;return n},G=v=>{const n=ctx.createGain();n.gain.value=v;return n},chain=(...l)=>{l.reduce((a,b)=>(a.connect(b),b));return l[l.length-1]};
    const hiss=buf(5,x=>{for(let i=0;i<x.length;i++)x[i]=rnd()*2-1}),
      /* an engine, stroke by stroke: 24 a second, no two quite alike */
      strokes=buf(2,x=>{const n=x.length;for(let k=0;k<48;k++){const at=(k/24+(rnd()-.5)*.003)*rate|0,a=(k%6===0?1:.72)*(.85+.3*rnd());for(const[f,ring,v]of[[72,.03,1],[155,.022,.8],[330,.012,.55],[640,.007,.32],[1180,.004,.14]]){const l=rate*ring*5|0,q=f*(.97+.06*rnd());for(let j=0;j<l;j++)x[(at+j+n)%n]+=.4*a*v*Math.exp(-j/rate/ring)*Math.sin(6.28318*q*j/rate)}}});
    const src=b=>{const s=ctx.createBufferSource();s.buffer=b;s.loop=true;s.start(0,rnd()*2);return s},out=G(0),lim=ctx.createDynamicsCompressor();lim.threshold.value=-14;lim.ratio.value=8;chain(out,lim,ctx.destination);
    const n=src(hiss),water=G(0),live=G(1),tyre=G(0),Pan=()=>ctx.createStereoPanner?ctx.createStereoPanner():G(1),motor=src(strokes),engine=G(0),epan=Pan(),free=G(0),fpan=Pan(),run=G(0),rpan=Pan(),train=G(0),tpan=Pan();chain(run,rpan,out);chain(train,tpan,out);tyre.connect(out);chain(motor,F('lowpass',1500),engine,epan,out);chain(free,fpan,out);
    /* a recording, once it is unpacked */
    const when=f=>SAMPLES.done?f():SAMPLES.ready.then(f),
      /* one that goes round and round into `to`; `avg` is how loud it is when `to` is turned right up to 1 */
      loop=(name,to,avg,on=1)=>{const s=ctx.createBufferSource(),g=G(0);s.loop=true;chain(s,g,to);when(()=>{const b=SAMPLES.buf[name];if(!b)return;s.buffer=b;s.loopStart=.2;s.loopEnd=b.duration-.25;g.gain.value=on*avg/SAMPLES.rms[name];s.start(0,.2+rnd()*1.5)});return{s,g,full:()=>SAMPLES.done?avg/SAMPLES.rms[name]:0}},
      /* two freewheels for fast bikes and one for slow ones, all turning, one of them heard */
      wheels=['wheel1','wheel2','wheelSlow'].map((k,i)=>loop(k,free,.0709,i?0:1)),
      feet=[loop('feetRoad',run,.062),loop('feetDirt',run,.062,0)],
      /* once: how loud its loudest moment is to be, where from, and `skip` seconds into it */
      play=(name,t,level,pan,to,skip=0)=>when(()=>{const b=SAMPLES.buf[name];if(!b)return;const s=ctx.createBufferSource(),g=G(level/SAMPLES.rms[name]),p=Pan();if(p.pan)p.pan.value=clamp(pan,-.8,.8);s.buffer=b;chain(s,g,p,to||out);s.start(t,skip)});
    chain(n,F('highpass',350),F('lowpass',2600),water,out);live.connect(out);
    loop('rails',train,.097);loop('gravel',tyre,.04);
    /* one of these, never the same twice in a row */
    let last='';const any=l=>{let k=l[rnd()*l.length|0];if(k===last&&l.length>1)k=l[(l.indexOf(k)+1)%l.length];return last=k};
    /* who calls, the recordings, and how loud against the level asked for */
    const CALL={};for(const[who,l,k]of[['duck',['duck1','duck1','duck2'],.15],['hen',['duck1'],.15],['coot',['coot'],.12],['goose',['goose1','goose2'],.25],['stork',['stork1','stork2'],.13],['gull',['gull1','gull2'],.22],['raven',['raven'],.19],['goats',['goats'],.16],['sheep',['sheep'],.184],['dog',['dog'],.26]])CALL[who]=(t,v,p)=>play(any(l),t,v*k,p);
    const BIRDS={north:['north1','north2','north3'],dutch:['bird1','bird2','dutch1','dutch2'],med:['bird1','bird2','med1','med2'],andes:['andes1','andes2']};
    /* a bird across the valley (Death Road): comes and goes softly, the high end lost on the way, and the far side gives a little back */
    const far=(name,t)=>when(()=>{const b=SAMPLES.buf[name];if(!b)return;const s=ctx.createBufferSource(),g=G(0),l=F('lowpass',5000),p=Pan(),e=ctx.createDelay(1),q=Pan(),r=.94+rnd()*.12,v=.012*(.45+rnd()*.55)/SAMPLES.rms[name],end=t+b.duration/r,side=rnd()*1.4-.7;
      s.buffer=b;s.playbackRate.value=r;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.25);g.gain.setValueAtTime(v,end-.4);g.gain.linearRampToValueAtTime(0,end);if(p.pan){p.pan.value=side;q.pan.value=-side*.6}e.delayTime.value=.33;
      chain(s,l,g,p,live);chain(g,e,F('lowpass',2800),G(.28),q,live);s.start(t)});
    /* something going by: how loud at its loudest */
    const BY={car:.027,van:.027,moto:.027,bus:.045,tractor:.045,truck:.045,truckSlow:.045,boat1:.016,boat2:.016};
    return{out,water,tyre,motor,engine,epan,free,fpan,run,rpan,train,tpan,calls:CALL,play,
      /* which freewheel (0, 1 fast, 2 slow) and how fast it turns */
      wheel(i,r,t){wheels.forEach((w,j)=>{w.s.playbackRate.setTargetAtTime(r,t,.2);w.g.gain.setTargetAtTime(j===i?w.full():0,t,.05)})},
      /* a runner on the gravel sounds unlike one on the pavement */
      surface(off,t){feet.forEach((f,j)=>f.g.gain.setTargetAtTime(j===(off?1:0)?f.full():0,t,.1))},
      /* a vehicle coming by: `skip` seconds into its recording, `k` how near it passes */
      pass(name,t,k,p,skip){play(name,t,BY[name]*k,p,out,skip)},
      bell(t,v,p){play('bell',t,v*.362,p)},clang(t,v,p){play('tram',t,v*.245,p)},whistle(t,v,p){play('freight',t,v,p)},
      honk(t,v){play('horn',t,v*.77,0)},drop(t){play('drip',t,.007,rnd()*1.6-.8,live)},
      sing(t,where){const name=any(BIRDS[where]||BIRDS.andes);if(BIRDS[where]&&where!=='andes')play(name,t,.012,rnd()*1.6-.8,live);else far(name,t)},
      /* a sound from a place: gain, side and dullness can be changed while it plays. Null until the recordings are unpacked */
      place(t,name,h){const b=SAMPLES.done&&SAMPLES.buf[name];if(!b)return null;const s=ctx.createBufferSource(),l=F('lowpass',h.cut,.5),g=G(h.gain/SAMPLES.rms[name]),p=Pan();if(p.pan)p.pan.value=h.pan;s.buffer=b;chain(s,l,g,p,live);s.start(t);
        return{end:t+b.duration,set(h,now){g.gain.setTargetAtTime(h.gain/SAMPLES.rms[name],now,.15);l.frequency.setTargetAtTime(h.cut,now,.15);if(p.pan)p.pan.setTargetAtTime(h.pan,now,.15)}}},
      /* someone goes over the edge: a yell from close by that drops, dulls and dies away, and the far wall gives a little of it back */
      yell(t,pan=0,k=1){const L=3.6,p=Pan(),l=F('lowpass',5200),g=G(0),e=ctx.createDelay(1),w=G(.22),o=ctx.createOscillator(),vib=ctx.createOscillator(),va=G(13);if(p.pan)p.pan.value=clamp(pan,-.7,.7);o.type='sawtooth';for(const[a,f]of[[0,330],[.16,560],[.7,610],[1.5,520],[L,250]])a?o.frequency.exponentialRampToValueAtTime(f*k,t+a):o.frequency.setValueAtTime(f*k,t);vib.frequency.value=6.3;chain(vib,va,o.frequency);
        g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.2,t+.08);g.gain.setValueAtTime(.2,t+.55);g.gain.exponentialRampToValueAtTime(.0005,t+L);l.frequency.setValueAtTime(5200,t+.5);l.frequency.exponentialRampToValueAtTime(450,t+L);
        for(const[f,q,v]of[[790,5,1.7],[1260,7,1.1],[2700,8,.5]])chain(o,F('bandpass',f,q),G(v),l);chain(l,g,p,out);e.delayTime.value=.55;chain(p,e,w,out);for(const x of[o,vib]){x.start(t);x.stop(t+L+.1)}}}}
  const ramp=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
  /* what can be heard at a place: y height, d metres of this ride, v speed in m/s. The water only from close by */
  function mixAt(y,d,v=0){if(!R.andes)return{tyre:0,water:0,birds:P===S.winter?0:R.forest?1:.7,drips:0,old:false};let s='asphalt';for(const[a,k]of R.andes.surf||[])if(d>=a)s=k;let w=0;for(const f of R.andes.falls||[])w=Math.max(w,Math.min(1,.45+f.flow_dry+f.width_bottom_m*.08)/(1+(Math.abs(d-f.d_m)/22)**4));
    return{tyre:s==='gravel'&&v>.5?.042*Math.sqrt(clamp(v/9,.15,1.4)):0,water:w<.02?0:.016*w,birds:ramp(1200,1500,y)*(1-ramp(3000,3400,y))+.5*(1-ramp(1200,1500,y)),drips:ramp(2000,2300,y)*(1-ramp(3000,3300,y)),old:s==='gravel'}}
  /* Montreal's island on a summer day: many different things, one at a time and far apart, so none of them comes to be expected.
     Each comes from a place of its own, and is as loud, as far to one side and as muffled as that place is from the rider.
     [recording, how loud close by, how often against the others, is it a bird, where it is, full loudness within (m), not heard beyond (m)] */
  const at=(x,z)=>()=>[x,z],
    /* in the trees beside the road, a little way ahead */
    trees=(near,wide)=>i=>{const k=clamp(i+(rnd()*22-5|0),1,R.n-2),dx=R.x[k+1]-R.x[k-1],dz=R.z[k+1]-R.z[k-1],l=Math.hypot(dx,dz)||1,o=(rnd()<.5?-1:1)*(near+rnd()*wide);return[R.x[k]-dz/l*o,R.z[k]+dx/l*o]},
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
  let heard=[],voices=[];
  function island(i){const x=R.x[i],z=R.z[i],l=[];for(const e of MTL){if(heard.includes(e[0]))continue;const p=e[4](i,x,z);if(p&&Math.hypot(p[0]-x,p[1]-z)<e[6]*.95)l.push([e,p])}
    let n=rnd()*l.reduce((s,q)=>s+q[0][2],0),pickd=null;for(const q of l){pickd=q;if((n-=q[0][2])<0)break}if(!pickd)return null;const[e,p]=pickd;heard.push(e[0]);if(heard.length>7)heard.shift();
    return{name:e[0],v:e[1],bird:!!e[3],at:p,ref:e[5],range:e[6]}}
  /* where a source is now, seen from the rider: it moves round and fades as they ride on */
  const where=q=>{const[e,o]=HEAR.from(q.at[0],q.at[1]),h=heardAt(e,o,q.ref,q.range);return{gain:q.v*h.k,pan:h.pan,cut:h.cut}}
  const land1=()=>R.andes?'andes':!R.dutch?'north':R.dutch.med?'med':'dutch';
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
    const b=by(x=>x.bike&&!x.a.off&&Math.abs(x.o)<9&&coasts(x)),h=b?Math.max(0,1-Math.abs(b.e)/(R.rocky||R.andes?16:9))*(b.rel===undefined?1:clamp((b.rel-.6)/1.5,0,1)):0,u=by(x=>x.k==='run'&&Math.abs(x.o)<9),g=u?Math.max(0,1-Math.hypot(u.e,u.o)/14):0,t=by(x=>x.k==='train'),w=t?Math.max(0,1-Math.hypot(t.e,t.o)/(t.freight?420:220)):0;
    return{engine:f,turn:c?(c.turn||(c.big?.85:1.75))+.03*clamp(c.v,0,18):1,ep:c?side(c):0,free:b&&b.v>1?h*h*.035:0,which:freewheel(b),fast:b?b.v<7.5?clamp(b.v/5.5,.8,1.15):clamp(b.v/9,.9,1.2):1,fp:b?side(b):0,run:g*g*.05,rp:u?side(u):0,train:w*w*.11*(t?clamp(t.v/8,0,1):0),tp:t?side(t):0}}
  /* what sounds once: a bell when a bike comes past, a tram's when it comes near, a dog, the train's horn from afar, and now and then an animal by the road */
  function greet(l,w,t,go){coming(l,w,t);ding-=w;call-=w;for(const x of l){if(met.has(x.a))continue;const d=Math.hypot(x.e,x.o),p=clamp(x.o/6,-.7,.7);
      if(x.k==='tram'){if(d<48&&x.v>1){met.set(x.a,1);if(ding<0){ding=9;N.clang(t+.05,.05,p)}}}
      else if(x.k==='train'){if(x.freight&&d<560){met.set(x.a,1);N.whistle(t+.05,.035,0)}}
      else if(x.bike&&x.rel!==undefined){if(go&&d<11&&x.rel>1&&'city lady bak kid tow'.includes(x.k)){met.set(x.a,1);if(ding<0&&rnd()<.3){ding=14;N.bell(t+.05,.032,p)}}}
      else if(x.k==='dog'){if(d<12){met.set(x.a,1);if(ding<0&&rnd()<.3){ding=20;N.calls.dog(t+.05,.05,p)}}}}
    if(call<0){const q=l.filter(x=>x.animal&&N.calls[x.k]);if(R.dutch&&DUTCHLIFE.on()&&DUTCHLIFE.gulls())q.push({k:'gull',e:20,o:rnd()*20-10});call=q.length?22+rnd()*38:3;if(q.length){const x=q[rnd()*q.length|0];N.calls[x.k](t+.05,.055*clamp(1.15-Math.hypot(x.e,x.o)/60,.3,1),clamp(x.o/12,-.7,.7))}}}
  const side0=x=>clamp(x.o/8,-.7,.7);
  function wake(){if(ac||!show||!R)return;try{ac=new(window.AudioContext||window.webkitAudioContext)();N=make(ac)}catch(e){ac=null}}
  const bendAhead=d=>{const h=q=>Math.atan2(samp(R.x,Math.min(R.len,q+6))-samp(R.x,q),samp(R.z,Math.min(R.len,q+6))-samp(R.z,q));let a=Math.abs(h(d+20)-h(d+75));if(a>Math.PI)a=2*Math.PI-a;return a>1.1};
  /* with every picture; the mixing itself five times a second */
  function step(dt){tick+=dt;if(tick<.2)return;if(!ac)return;const w=tick;tick=0;const here=show&&R&&!document.hidden,t=ac.currentTime,S=(p,v,c)=>p.setTargetAtTime(v,t,c||.5);
    if(!here){S(N.out.gain,0,.15);quiet+=w;if(quiet>2&&ac.state==='running')ac.suspend().catch(()=>{});return}
    if(ac.state==='suspended')ac.resume().catch(()=>{});quiet=0;const d=clamp(st.d,0,R.len),v=st.v||0,m=lately=mixAt(samp(R.y,d),d,v),still=v<.5;S(N.out.gain,(still?.45:.8)*(SURPRISE.busy()?.3:1),.6);S(N.water.gain,m.water,.6);S(N.tyre.gain,m.tyre,.35);N.surface(!!(R.andes&&m.old),t);
    {const l=HEAR.around(),q=pass(l);S(N.engine.gain,q.engine,.12);S(N.motor.playbackRate,q.turn,.3);if(N.epan.pan)S(N.epan.pan,q.ep,.12);S(N.free.gain,q.free,.12);N.wheel(q.which,q.fast,t);if(N.fpan.pan)S(N.fpan.pan,q.fp,.12);S(N.run.gain,q.run,.12);S(N.train.gain,q.train,.4);if(N.rpan.pan){S(N.rpan.pan,q.rp,.12);S(N.tpan.pan,q.tp,.3)}greet(l,w,t,!still);for(const x of l)if(x.a.air&&!x.a.yelled){x.a.yelled=1;if(Math.abs(x.e)<120)N.yell(t+.02,side0(x),.92+rnd()*.2)}}
    if(R.circuit){voices=voices.filter(q=>q.h.end>t);for(const q of voices)q.h.set(where(q),t);/* one at a time, and a long quiet after it; none while the racing car is by or at the finish */ if(!voices.length&&!CIRCUIT.busy()&&!CIRCUIT.fans?.visible&&(bird-=w)<0){bird=45+rnd()*45;const q=island(clamp(d/STEP|0,0,R.n-1));if(q&&(q.h=N.place(t+.05,q.name,where(q))))voices.push(q)}}else if((bird-=w*m.birds)<0){bird=25+rnd()*50;N.sing(t+.05,land1())}if((drip-=w*m.drips)<0){drip=15+rnd()*30;N.drop(t+.05)}if((horn-=w)<0&&m.old&&!still&&bendAhead(d)){horn=200+rnd()*160;N.honk(t+.1,.12)}}
  const but=document.createElement('button');but.id='placesound';const say=()=>{but.textContent='Sound of the place: '+(show?'on':'off');but.setAttribute('aria-pressed',show)};say();but.onclick=()=>{show=!show;store.set('placesound',show);say();wake()};
  const credit=document.createElement('p');credit.id='soundcredit';credit.style.cssText='font-size:12px;opacity:.75;margin:0';credit.textContent='Recorded sounds from freesound.org, trimmed: adda_records, alukahn, Benboncan, dobroide, eliasheuninck, Guillermo_de_La_Matera, JustinAmolsch, klankbeeld, savvah, Soundholder, tim.kahn, uair01, WeenyBeany, xtrgamr, YleArkisto (CC BY) and others';
  addEventListener('pointerdown',wake);addEventListener('keydown',wake);
  /* for the whistle and the bell that other parts play: the sound switch silences them too */
  /* for a sound that another part times itself, as the steam train does */
  const play=(name,level,pan)=>{wake();if(show&&ac&&ac.state==='running')N.play(name,ac.currentTime+.05,level,pan)};
  return{ac:()=>{wake();return show?ac:null},step,but,play,island,heardAt,where,credit,make,mixAt,pass,greet:(l,w,t,go,n)=>{const o=N;N=n;try{greet(l,w,t,go)}finally{N=o}},now:()=>({on:!!ac&&show,state:ac&&ac.state,mix:lately})};
})();
