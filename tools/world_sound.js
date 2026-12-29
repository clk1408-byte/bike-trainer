/* ---------- The sound of the place, on every ride: whoever passes, and a bird now and then. In between it is quiet.
   Engines grow and fade as cars, trucks, buses, motorcycles, tractors and boats pass; a freewheel ticks when a bike goes by, now and then with its bell; runners' feet; a tram's bell, a train on its rails. Animals that stand near the road call once in a while.
   Death Road has more: drips in the cloud forest, a waterfall while you pass it, a truck's horn before a blind bend, the odd stone under the tyres off the pavement, and whoever goes over the edge is heard going.
   No hiss: wind, insects and a tyre made of noise were tried and came across as noise (Christian, Dec 25).
   Most of it is made here from simple tones and a little noise. A few are real recordings (world_samples.js, credits/sounds.md), picked by Christian by ear (Dec 29): freewheels, a fast truck going by, blackbirds (Netherlands and Mallorca), a bicycle's bell and sheep. On unless switched off: Options, "Sound of the place". Who is near comes from world_hear.js ---------- */
const PLACE=(()=>{
  /* random numbers of its own: whether the sound is on must not change what happens on the road */
  let seed=Date.now()>>>0;const rnd=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};let ac=null,N=null,show=(store.get('placesound')??store.get('carsound'))!==false,tick=0,quiet=1,bird=12,drip=8,horn=90,call=6,ding=0,lately=null;const met=new WeakMap(),roll=new WeakMap(); /* who has made its sound already; who coasts */
  /* the instruments. ctx may also be an offline one, for the test */
  function make(ctx){const rate=ctx.sampleRate,buf=(sec,fn)=>{const b=ctx.createBuffer(1,rate*sec|0,rate),x=b.getChannelData(0);fn(x);return b},F=(type,f,q)=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q||.7;return n},G=v=>{const n=ctx.createGain();n.gain.value=v;return n},chain=(...l)=>{l.reduce((a,b)=>(a.connect(b),b));return l[l.length-1]};
    const hiss=buf(5,x=>{for(let i=0;i<x.length;i++)x[i]=rnd()*2-1}),
      /* gravel: the odd stone, about five a second and most of them hardly there. Each is a short knock without a pitch: many small pitched ones together sound like water (Christian, Dec 25) */
      grit=buf(17,x=>{const n=x.length;for(let k=0;k<85;k++){const at=rnd()*n|0,ring=.0022*Math.exp((rnd()+rnd()+rnd()-1.5)),a=Math.min(5,(1-rnd())**-.55-.85),l=rate*ring*6|0;for(let j=0;j<l;j++)x[(at+j)%n]+=.95*a*Math.min(1,j/(rate*.0003))*Math.exp(-j/rate/ring)*(rnd()*2-1)}}),
      /* an engine, stroke by stroke: 24 a second, no two quite alike */
      strokes=buf(2,x=>{const n=x.length;for(let k=0;k<48;k++){const at=(k/24+(rnd()-.5)*.003)*rate|0,a=(k%6===0?1:.72)*(.85+.3*rnd());for(const[f,ring,v]of[[72,.03,1],[155,.022,.8],[330,.012,.55],[640,.007,.32],[1180,.004,.14]]){const l=rate*ring*5|0,q=f*(.97+.06*rnd());for(let j=0;j<l;j++)x[(at+j+n)%n]+=.4*a*v*Math.exp(-j/rate/ring)*Math.sin(6.28318*q*j/rate)}}});
    const knock=(x,at,f,ring,a)=>{const l=rate*ring*6|0;for(let j=0;j<l;j++)x[(at*rate+j|0)%x.length]+=a*Math.min(1,j/(rate*.001))*Math.exp(-j/rate/ring)*Math.sin(6.28318*f*j/rate)},
      /* a runner: 2.9 steps a second, left and right not quite alike */
      feet=buf(1.38,x=>{for(let k=0;k<4;k++){const t=k*.345+.01;knock(x,t,k%2?128:140,.014,.8);knock(x,t+.012,k%2?310:350,.006,.3)}}),
      /* wheels over the joints of the rails: two and two */
      rails=buf(2.6,x=>{for(const t of[.05,.23,1.35,1.53]){knock(x,t,92,.05,.8);knock(x,t,205,.03,.45);knock(x,t+.004,610,.012,.16)}});
    const src=b=>{const s=ctx.createBufferSource();s.buffer=b;s.loop=true;s.start(0,rnd()*2);return s},out=G(0),lim=ctx.createDynamicsCompressor();lim.threshold.value=-14;lim.ratio.value=8;chain(out,lim,ctx.destination);
    const n=src(hiss),water=G(0),live=G(1),stones=src(grit),tyre=G(0),Pan=()=>ctx.createStereoPanner?ctx.createStereoPanner():G(1),motor=src(strokes),engine=G(0),epan=Pan(),free=G(0),fpan=Pan(),step1=src(feet),run=G(0),rpan=Pan(),clack=src(rails),train=G(0),tpan=Pan();chain(step1,run,rpan,out);chain(clack,F('lowpass',1400),train,tpan,out);chain(stones,F('highpass',900),F('lowpass',4500),tyre,out);chain(motor,F('lowpass',1500),engine,epan,out);chain(free,fpan,out);
    /* a recording, once it is unpacked */
    const when=f=>SAMPLES.done?f():SAMPLES.ready.then(f),
      /* two freewheels for fast bikes and one for slow ones, all turning, one of them heard */
      wheels=['wheel1','wheel2','wheelSlow'].map((k,i)=>{const s=ctx.createBufferSource(),g=G(i?0:1);s.loop=true;chain(s,g,free);when(()=>{const b=SAMPLES.buf[k];if(!b)return;s.buffer=b;s.loopStart=.2;s.loopEnd=b.duration-.25;g.gain.value*=.0709/SAMPLES.rms[k];s.start(0,.2+rnd()*1.5)});return{s,g,k}}),
      /* once: how loud its loudest moment is to be, where from, and `skip` seconds into it */
      play=(name,t,level,pan,to,skip=0)=>when(()=>{const b=SAMPLES.buf[name];if(!b)return;const s=ctx.createBufferSource(),g=G(level/SAMPLES.rms[name]),p=Pan();if(p.pan)p.pan.value=clamp(pan,-.8,.8);s.buffer=b;chain(s,g,p,to||out);s.start(t,skip)});
    chain(n,F('highpass',350),F('lowpass',2600),water,out);live.connect(out);
    /* one tone that slides from f0 to f1 */
    const note=(t,len,f0,f1,v,pan,type)=>{const o=ctx.createOscillator(),g=G(0),p=ctx.createStereoPanner?ctx.createStereoPanner():G(1);if(p.pan)p.pan.value=pan;o.type=type||'sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+len);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+Math.min(.02,len*.3));g.gain.exponentialRampToValueAtTime(.0004,t+len);chain(o,g,p,live);o.start(t);o.stop(t+len+.02)};
    const songs={andes:[(t,p,k)=>{for(let i=0;i<4;i++)note(t+i*.16,.12,(2600+i*140)*k,(3300-i*90)*k,.05,p)},(t,p,k)=>{note(t,.55,1900*k,1500*k,.05,p);note(t+.7,.7,1500*k,1720*k,.045,p)},(t,p,k)=>{for(let i=0;i<9;i++)note(t+i*.075,.05,3800*k,3300*k,.03,p)},(t,p,k)=>{note(t,.3,900*k,1150*k,.05,p);note(t+.42,.5,1150*k,820*k,.05,p)}],
      /* a chickadee's two notes, a sparrow's whistle, a robin's turns */
      north:[(t,p,k)=>{note(t,.42,3950*k,3850*k,.045,p);note(t+.5,.5,3400*k,3330*k,.042,p)},(t,p,k)=>{note(t,.4,2900*k,2880*k,.04,p);for(let i=0;i<5;i++)note(t+.48+i*.19,.13,3600*k,3560*k,.036,p)},(t,p,k)=>{for(let i=0;i<4;i++)note(t+i*.3,.2,(2100+(i%2)*500)*k,(2600-(i%2)*350)*k,.045,p)}],
      /* a blackbird's flute, a great tit's see-saw, a cuckoo far off */
      dutch:[(t,p)=>blackbird(t,p),(t,p,k)=>{for(let i=0;i<4;i++){note(t+i*.32,.1,4300*k,4200*k,.034,p);note(t+.14+i*.32,.12,3300*k,3250*k,.034,p)}},(t,p,k)=>{for(let i=0;i<2;i++){note(t+i*1.15,.22,667*k,655*k,.032,p);note(t+.36+i*1.15,.3,530*k,522*k,.032,p)}}],
      /* a hoopoe, a serin, a warbler */
      med:[(t,p,k)=>{for(let i=0;i<3;i++)note(t+i*.2,.12,620*k,560*k,.045,p)},(t,p,k)=>{for(let i=0;i<8;i++)note(t+i*.07,.05,(4200+(i*977%700))*k,(4700-(i*577%600))*k,.024,p)},(t,p,k)=>{note(t,.12,2400*k,3000*k,.04,p);note(t+.16,.12,2900*k,2300*k,.04,p);note(t+.36,.25,2700*k,2650*k,.04,p)},(t,p)=>blackbird(t,p)]};
    let turn=rnd()<.5?0:1;const blackbird=(t,p)=>play((turn^=1)?'bird1':'bird2',t,.0077,p,live);
    /* a throat: a buzzing tone through one or two resonances. Quacks, barks and croaks */
    const throat=(t,len,f0,f1,v,pan,form)=>{const o=ctx.createOscillator(),g=G(0),p=Pan();if(p.pan)p.pan.value=clamp(pan,-.8,.8);o.type='sawtooth';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+len);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.015);g.gain.setValueAtTime(v,t+len*.5);g.gain.exponentialRampToValueAtTime(.0004,t+len);for(const[f,q,a]of form)chain(o,F('bandpass',f,q),G(a),g);chain(g,p,out);o.start(t);o.stop(t+len+.03)};
    const struck=(t,l,v,pan)=>{for(const[f,a,len]of l)note(t,len,f,f*.998,v*a,pan)}; // something of metal
    const CALL={duck:(t,v,p)=>{for(let i=0;i<3;i++)throat(t+i*.21,.15,250-i*10,205,v*(1-.2*i),p,[[1150,4,2],[2300,6,.8]])},hen:(t,v,p)=>CALL.duck(t,v,p),coot:(t,v,p)=>throat(t,.09,620,540,v,p,[[1900,5,2]]),
      goose:(t,v,p)=>{for(let i=0;i<2;i++){throat(t+i*.42,.14,330,400,v,p,[[900,4,2],[1700,5,1]]);throat(t+.13+i*.42,.2,520,470,v,p,[[1100,4,2],[2100,5,1]])}},
      stork:(t,v,p)=>{for(let i=0;i<16;i++)struck(t+i*(.085-.0018*i),[[950,.5,.03],[1720,.35,.02]],v*(.5+.03*i),p)},
      gull:(t,v,p)=>{for(let i=0;i<3;i++)throat(t+i*.42,.34,1150,760,v*(1-.2*i),p,[[1500,3,1.6],[2900,5,.7]])},
      raven:(t,v,p)=>{for(let i=0;i<2;i++)throat(t+i*.5,.26,175,150,v,p,[[850,4,2.2],[1500,5,1.1]])},
      goats:(t,v,p)=>{for(const[d,a]of[[0,1],[.23,.6],[.61,.85],[.78,.5],[1.3,.6]])struck(t+d,[[1480,.5,.22],[2230,.3,.14],[3710,.15,.08]],v*a,p)},sheep:(t,v,p)=>play('sheep',t,v*.184,p),
      dog:(t,v,p)=>{for(const d of[0,.27])throat(t+d,.13,430,250,v,p,[[750,3,2.2],[1500,4,1.2]])}};
    const low=F('lowpass',900),far=G(1);chain(low,far,out);
    return{out,water,tyre,stones,motor,engine,epan,free,
      /* which freewheel (0, 1 fast, 2 slow) and how fast it turns */
      wheel(i,r,t){wheels.forEach((w,j)=>{w.s.playbackRate.setTargetAtTime(r,t,.2);const full=SAMPLES.done?.0709/SAMPLES.rms[w.k]:0;w.g.gain.setTargetAtTime(j===i?full:0,t,.05)})},
      /* a fast truck going by: the recording is loudest `LEAD` seconds in */
      truck(t,v,p,skip){play('truck',t,v,p,out,skip)},fpan,run,rpan,train,tpan,calls:CALL,
      /* a bicycle's bell, a tram's, and a train's horn far away */
      bell(t,v,p){play('bell',t,v*.362,p)},clang(t,v,p){for(const d of[0,.42])struck(t+d,[[830,.5,.7],[1370,.4,.5],[2240,.2,.3],[3150,.1,.2]],v,p)},
      whistle(t,v,p){for(const[a,l]of[[0,1.7],[2.2,1.7],[4.4,.5],[5.3,2.6]])for(const f of[311,370,415,494]){const o=ctx.createOscillator(),g=G(0),q=Pan();if(q.pan)q.pan.value=clamp(p,-.7,.7);o.type='triangle';o.frequency.value=f*(1+(rnd()-.5)*.004);g.gain.setValueAtTime(0,t+a);g.gain.linearRampToValueAtTime(v,t+a+.12);g.gain.setValueAtTime(v,t+a+l-.2);g.gain.linearRampToValueAtTime(0,t+a+l+.35);chain(o,g,q,low);o.start(t+a);o.stop(t+a+l+.4)}},
      /* someone goes over the edge: a yell from close by that drops, dulls and dies away, and the far wall gives a little of it back */
      yell(t,pan=0,k=1){const L=3.6,p=Pan(),l=F('lowpass',5200),g=G(0),e=ctx.createDelay(1),w=G(.22),o=ctx.createOscillator(),vib=ctx.createOscillator(),va=G(13);if(p.pan)p.pan.value=clamp(pan,-.7,.7);o.type='sawtooth';for(const[a,f]of[[0,330],[.16,560],[.7,610],[1.5,520],[L,250]])a?o.frequency.exponentialRampToValueAtTime(f*k,t+a):o.frequency.setValueAtTime(f*k,t);vib.frequency.value=6.3;chain(vib,va,o.frequency);
        g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.2,t+.08);g.gain.setValueAtTime(.2,t+.55);g.gain.exponentialRampToValueAtTime(.0005,t+L);l.frequency.setValueAtTime(5200,t+.5);l.frequency.exponentialRampToValueAtTime(450,t+L);
        for(const[f,q,v]of[[790,5,1.7],[1260,7,1.1],[2700,8,.5]])chain(o,F('bandpass',f,q),G(v),l);chain(l,g,p,out);e.delayTime.value=.55;chain(p,e,w,out);for(const x of[o,vib]){x.start(t);x.stop(t+L+.1)}},
      sing(t,where){const l=songs[where]||songs.andes;l[rnd()*l.length|0](t,rnd()*1.6-.8,.85+rnd()*.3)},drop(t){const f=900+rnd()*900;note(t,.07,f,f*1.9,.035,rnd()*1.6-.8)},
      honk(t,v){for(const[a,l]of rnd()<.5?[[0,.9]]:[[0,.35],[.5,.8]])for(const f of[277,349]){const o=ctx.createOscillator(),g=G(0);o.type='sawtooth';o.frequency.value=f;g.gain.setValueAtTime(0,t+a);g.gain.linearRampToValueAtTime(v,t+a+.05);g.gain.setValueAtTime(v,t+a+l-.08);g.gain.linearRampToValueAtTime(0,t+a+l+.25);chain(o,g,low);o.start(t+a);o.stop(t+a+l+.3);/* once more, softer, from the far wall */const e=ctx.createDelay(1),q=G(.25);e.delayTime.value=.62;chain(g,e,q,low)}}}}
  const ramp=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
  /* what can be heard at a place: y height, d metres of this ride, v speed in m/s. The water only from close by */
  function mixAt(y,d,v=0){if(!R.andes)return{tyre:0,water:0,birds:P===S.winter?0:R.forest?1:.7,drips:0,old:false};let s='asphalt';for(const[a,k]of R.andes.surf||[])if(d>=a)s=k;let w=0;for(const f of R.andes.falls||[])w=Math.max(w,Math.min(1,.45+f.flow_dry+f.width_bottom_m*.08)/(1+(Math.abs(d-f.d_m)/22)**4));
    return{tyre:s==='gravel'&&v>.5?.042*Math.sqrt(clamp(v/9,.15,1.4)):0,water:w<.02?0:.016*w,birds:ramp(1200,1500,y)*(1-ramp(3000,3400,y))+.5*(1-ramp(1200,1500,y)),drips:ramp(2000,2300,y)*(1-ramp(3000,3300,y)),old:s==='gravel'}}
  const land1=()=>R.andes?'andes':!R.dutch?'north':R.dutch.med?'med':'dutch';
  /* those who pass: the loudest engine, the nearest bike within 16 m, 9 where there are many (one that keeps beside you does not tick on and on), a runner and a train */
  /* where there are many bikes most of them pedal, without a sound, and one in three coasts */
  const coasts=x=>{if(R.rocky||R.andes||x.rel===undefined)return true;if(!roll.has(x.a))roll.set(x.a,rnd()<.33);return roll.get(x.a)};
  /* a truck at speed (13 m/s and up) is the recording of one going by, started so that its loudest moment falls as it passes; slower trucks keep the made engine */
  const LEAD=3.5,quick=x=>x.k==='truck'&&x.v>=13,near=new WeakMap(),gone=new WeakMap(),pick=new WeakMap();
  const freewheel=b=>{if(!b)return 0;if(b.v<7.5)return 2;if(!pick.has(b.a))pick.set(b.a,rnd()<.5?0:1);return pick.get(b.a)};
  function trucks(l,w,t){for(const x of l){if(!quick(x))continue;const was=near.get(x.a);near.set(x.a,x.e);if(was===undefined||gone.has(x.a))continue;const r=(x.e-was)/w;if(!r||Math.abs(r)>70)continue;const s=-x.e/r;if(s<0||s>LEAD||Math.abs(x.o)>20)continue;gone.set(x.a,1);N.truck(t+.02,.045*clamp(1.2-Math.abs(x.o)/25,.4,1),clamp(x.o/6,-.7,.7),LEAD-s)}}
  function pass(l){const by=q=>l.filter(q).sort((x,y)=>Math.abs(x.e)-Math.abs(y.e))[0],side=x=>clamp(x.o/(3+Math.abs(x.e)*.35),-.7,.7);let c=null,f=0;for(const x of l)if(x.car&&!quick(x)){const near=Math.max(0,1-Math.hypot(x.e,x.o)/(x.r||90))**2.6*(x.big?.3:.17)*(x.soft||1)*(x.v<.5?.35:1);if(near>f){f=near;c=x}}
    const b=by(x=>x.bike&&!x.a.off&&Math.abs(x.o)<9&&coasts(x)),h=b?Math.max(0,1-Math.abs(b.e)/(R.rocky||R.andes?16:9))*(b.rel===undefined?1:clamp((b.rel-.6)/1.5,0,1)):0,u=by(x=>x.k==='run'&&Math.abs(x.o)<9),g=u?Math.max(0,1-Math.hypot(u.e,u.o)/14):0,t=by(x=>x.k==='train'),w=t?Math.max(0,1-Math.hypot(t.e,t.o)/(t.freight?420:220)):0;
    return{engine:f,turn:c?(c.turn||(c.big?.85:1.75))+.03*clamp(c.v,0,18):1,ep:c?side(c):0,free:b&&b.v>1?h*h*.035:0,which:freewheel(b),fast:b?b.v<7.5?clamp(b.v/5.5,.8,1.15):clamp(b.v/9,.9,1.2):1,fp:b?side(b):0,run:g*g*.05,rp:u?side(u):0,train:w*w*.11*(t?clamp(t.v/8,0,1):0),tp:t?side(t):0}}
  /* what sounds once: a bell when a bike comes past, a tram's when it comes near, a dog, the train's horn from afar, and now and then an animal by the road */
  function greet(l,w,t,go){trucks(l,w,t);ding-=w;call-=w;for(const x of l){if(met.has(x.a))continue;const d=Math.hypot(x.e,x.o),p=clamp(x.o/6,-.7,.7);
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
    if(ac.state==='suspended')ac.resume().catch(()=>{});quiet=0;const d=clamp(st.d,0,R.len),v=st.v||0,m=lately=mixAt(samp(R.y,d),d,v),still=v<.5;S(N.out.gain,(still?.45:.8)*(SURPRISE.busy()?.3:1),.6);S(N.water.gain,m.water,.6);S(N.tyre.gain,m.tyre,.35);S(N.stones.playbackRate,.72+.4*clamp(v/11,0,1.3),.5);
    {const l=HEAR.around(),q=pass(l);S(N.engine.gain,q.engine,.12);S(N.motor.playbackRate,q.turn,.3);if(N.epan.pan)S(N.epan.pan,q.ep,.12);S(N.free.gain,q.free,.12);N.wheel(q.which,q.fast,t);if(N.fpan.pan)S(N.fpan.pan,q.fp,.12);S(N.run.gain,q.run,.12);S(N.train.gain,q.train,.4);if(N.rpan.pan){S(N.rpan.pan,q.rp,.12);S(N.tpan.pan,q.tp,.3)}greet(l,w,t,!still);for(const x of l)if(x.a.air&&!x.a.yelled){x.a.yelled=1;if(Math.abs(x.e)<120)N.yell(t+.02,side0(x),.92+rnd()*.2)}}
    if((bird-=w*m.birds)<0){bird=25+rnd()*50;N.sing(t+.05,land1())}if((drip-=w*m.drips)<0){drip=15+rnd()*30;N.drop(t+.05)}if((horn-=w)<0&&m.old&&!still&&bendAhead(d)){horn=200+rnd()*160;N.honk(t+.1,.12)}}
  const but=document.createElement('button');but.id='placesound';const say=()=>{but.textContent='Sound of the place: '+(show?'on':'off');but.setAttribute('aria-pressed',show)};say();but.onclick=()=>{show=!show;store.set('placesound',show);say();wake()};
  const credit=document.createElement('p');credit.id='soundcredit';credit.style.cssText='font-size:12px;opacity:.75;margin:0';credit.textContent='Some sounds: tim.kahn, savvah and Benboncan (CC BY 4.0, trimmed), and others, from freesound.org';
  addEventListener('pointerdown',wake);addEventListener('keydown',wake);
  /* for the whistle and the bell that other parts play: the sound switch silences them too */
  return{ac:()=>{wake();return show?ac:null},step,but,credit,make,mixAt,pass,greet:(l,w,t,go,n)=>{const o=N;N=n;try{greet(l,w,t,go)}finally{N=o}},now:()=>({on:!!ac&&show,state:ac&&ac.state,mix:lately})};
})();
