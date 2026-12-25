/* ---------- The sound of the place, on Death Road: a bird now and then, drips in the cloud forest, a waterfall while you pass it, once in a while a truck's horn before a blind bend, and off the pavement, very softly, the stones under the tyres. Trucks and cars grow and fade as they pass, a freewheel ticks when a bike goes by, and whoever goes over the edge is heard going.
   No hiss: wind, insects and a tyre made of noise were tried and came across as noise (Christian, Dec 25).
   Nothing is recorded: all of it is made here from simple tones and a little noise, so there is no file to load and nobody's recording to credit. The birds are invented, not real species. Off until somebody turns it on: Options, "Sound of the place" ---------- */
const PLACE=(()=>{
  const rnd=Math.random;let ac=null,N=null,show=store.get('placesound')===true,tick=0,quiet=1,bird=12,drip=8,horn=90,lately=null;
  /* the instruments. ctx may also be an offline one, for the test */
  function make(ctx){const rate=ctx.sampleRate,buf=(sec,fn)=>{const b=ctx.createBuffer(1,rate*sec|0,rate),x=b.getChannelData(0);fn(x);return b},F=(type,f,q)=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q||.7;return n},G=v=>{const n=ctx.createGain();n.gain.value=v;return n},chain=(...l)=>{l.reduce((a,b)=>(a.connect(b),b));return l[l.length-1]};
    const hiss=buf(5,x=>{for(let i=0;i<x.length;i++)x[i]=rnd()*2-1}),
      /* gravel, stone by stone: each a short ring of its own pitch, in little crunches with gaps between them; no noise in between */
      grit=buf(11,x=>{const n=x.length,stone=(at,f,ring,a)=>{const l=Math.min(rate*ring*6|0,n),p=rnd()*6.28,q=1.3+rnd()*.9;for(let j=0;j<l;j++){const t=j/rate;x[(at+j)%n]+=a*Math.min(1,j/(rate*.0004))*Math.exp(-t/ring)*(Math.sin(6.28318*f*t+p)+.5*Math.sin(6.28318*f*q*t))}};
        for(let t=0;t<11;){const big=rnd()**3,m=2+rnd()*9|0,len=.02+rnd()*.07;for(let k=0;k<m;k++)stone((t+rnd()*len)*rate|0,1100*4.2**rnd(),.0009+.0028*rnd(),(.1+.5*big)*(.3+.7*rnd()));if(rnd()<.45)stone(t*rate|0,320+rnd()*420,.005+.007*rnd(),.18+.45*big);if(rnd()<.05)stone((t+.03)*rate|0,2100+rnd()*1500,.007,.5);t+=.016-.032*Math.log(1-rnd())}}),
      /* an engine, stroke by stroke: 24 a second, no two quite alike */
      strokes=buf(2,x=>{const n=x.length;for(let k=0;k<48;k++){const at=(k/24+(rnd()-.5)*.003)*rate|0,a=(k%6===0?1:.72)*(.85+.3*rnd());for(const[f,ring,v]of[[72,.03,1],[155,.022,.8],[330,.012,.55],[640,.007,.32],[1180,.004,.14]]){const l=rate*ring*5|0,q=f*(.97+.06*rnd());for(let j=0;j<l;j++)x[(at+j+n)%n]+=.4*a*v*Math.exp(-j/rate/ring)*Math.sin(6.28318*q*j/rate)}}}),
      /* a freewheel: 23 clicks a second */
      ticks=buf(2,x=>{for(let k=0;k<46;k++){const at=k/23*rate|0,a=.7+.3*rnd(),l=rate*.006|0;for(let j=0;j<l&&at+j<x.length;j++)x[at+j]+=a*Math.exp(-j/rate/.0011)*(Math.sin(6.28318*3150*j/rate)+.5*Math.sin(6.28318*4700*j/rate))}});
    const src=b=>{const s=ctx.createBufferSource();s.buffer=b;s.loop=true;s.start(0,rnd()*2);return s},out=G(0),lim=ctx.createDynamicsCompressor();lim.threshold.value=-14;lim.ratio.value=8;chain(out,lim,ctx.destination);
    const n=src(hiss),water=G(0),live=G(1),stones=src(grit),tyre=G(0),Pan=()=>ctx.createStereoPanner?ctx.createStereoPanner():G(1),motor=src(strokes),engine=G(0),epan=Pan(),wheels=G(0),wheel=src(ticks),free=G(0),fpan=Pan();chain(stones,F('lowpass',5200),tyre,out);chain(motor,F('lowpass',1500),engine,epan,out);chain(stones,F('lowpass',2600),wheels,epan);chain(wheel,free,fpan,out);
    chain(n,F('highpass',350),F('lowpass',2600),water,out);live.connect(out);
    /* one tone that slides from f0 to f1 */
    const note=(t,len,f0,f1,v,pan,type)=>{const o=ctx.createOscillator(),g=G(0),p=ctx.createStereoPanner?ctx.createStereoPanner():G(1);if(p.pan)p.pan.value=pan;o.type=type||'sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+len);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+Math.min(.02,len*.3));g.gain.exponentialRampToValueAtTime(.0004,t+len);chain(o,g,p,live);o.start(t);o.stop(t+len+.02)};
    const songs=[(t,p,k)=>{for(let i=0;i<4;i++)note(t+i*.16,.12,(2600+i*140)*k,(3300-i*90)*k,.05,p)},(t,p,k)=>{note(t,.55,1900*k,1500*k,.05,p);note(t+.7,.7,1500*k,1720*k,.045,p)},(t,p,k)=>{for(let i=0;i<9;i++)note(t+i*.075,.05,3800*k,3300*k,.03,p)},(t,p,k)=>{note(t,.3,900*k,1150*k,.05,p);note(t+.42,.5,1150*k,820*k,.05,p)}];
    const low=F('lowpass',900),far=G(1);chain(low,far,out);
    return{out,water,tyre,stones,motor,engine,epan,wheels,wheel,free,fpan,
      /* someone goes over the edge: a yell from close by that drops, dulls and dies away, and the far wall gives a little of it back */
      yell(t,pan=0,k=1){const L=3.6,p=Pan(),l=F('lowpass',5200),g=G(0),e=ctx.createDelay(1),w=G(.22),o=ctx.createOscillator(),vib=ctx.createOscillator(),va=G(13);if(p.pan)p.pan.value=clamp(pan,-.7,.7);o.type='sawtooth';for(const[a,f]of[[0,330],[.16,560],[.7,610],[1.5,520],[L,250]])a?o.frequency.exponentialRampToValueAtTime(f*k,t+a):o.frequency.setValueAtTime(f*k,t);vib.frequency.value=6.3;chain(vib,va,o.frequency);
        g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.2,t+.08);g.gain.setValueAtTime(.2,t+.55);g.gain.exponentialRampToValueAtTime(.0005,t+L);l.frequency.setValueAtTime(5200,t+.5);l.frequency.exponentialRampToValueAtTime(450,t+L);
        for(const[f,q,v]of[[790,5,1.7],[1260,7,1.1],[2700,8,.5]])chain(o,F('bandpass',f,q),G(v),l);chain(l,g,p,out);e.delayTime.value=.55;chain(p,e,w,out);for(const x of[o,vib]){x.start(t);x.stop(t+L+.1)}},
      sing(t){songs[rnd()*songs.length|0](t,rnd()*1.6-.8,.85+rnd()*.3)},drop(t){const f=900+rnd()*900;note(t,.07,f,f*1.9,.035,rnd()*1.6-.8)},
      honk(t,v){for(const[a,l]of rnd()<.5?[[0,.9]]:[[0,.35],[.5,.8]])for(const f of[277,349]){const o=ctx.createOscillator(),g=G(0);o.type='sawtooth';o.frequency.value=f;g.gain.setValueAtTime(0,t+a);g.gain.linearRampToValueAtTime(v,t+a+.05);g.gain.setValueAtTime(v,t+a+l-.08);g.gain.linearRampToValueAtTime(0,t+a+l+.25);chain(o,g,low);o.start(t+a);o.stop(t+a+l+.3);/* once more, softer, from the far wall */const e=ctx.createDelay(1),q=G(.25);e.delayTime.value=.62;chain(g,e,q,low)}}}}
  const ramp=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
  /* what can be heard at a place: y height, d metres of this ride, v speed in m/s. The water only from close by */
  function mixAt(y,d,v=0){let s='asphalt';for(const[a,k]of R.andes.surf||[])if(d>=a)s=k;let w=0;for(const f of R.andes.falls||[])w=Math.max(w,Math.min(1,.45+f.flow_dry+f.width_bottom_m*.08)/(1+(Math.abs(d-f.d_m)/22)**4));
    return{tyre:s==='gravel'&&v>.5?.042*Math.sqrt(clamp(v/9,.15,1.4)):0,water:w<.02?0:.016*w,birds:ramp(1200,1500,y)*(1-ramp(3000,3400,y))+.5*(1-ramp(1200,1500,y)),drips:ramp(2000,2300,y)*(1-ramp(3000,3300,y)),old:s==='gravel'}}
  /* those who pass: the nearest vehicle within 90 m and the nearest bike within 16 m */
  function pass(l,gravel){const by=q=>l.filter(q).sort((x,y)=>Math.abs(x.e)-Math.abs(y.e))[0],c=by(x=>x.car),b=by(x=>x.bike&&!x.a.off),f=c?Math.max(0,1-Math.hypot(c.e,c.o)/90):0,h=b?Math.max(0,1-Math.abs(b.e)/16):0,side=x=>clamp(x.o/(3+Math.abs(x.e)*.35),-.7,.7);
    return{engine:f**2.6*(c&&c.big?.3:.17),turn:c?(c.big?.85:1.75)+.03*clamp(c.v,0,18):1,ep:c?side(c):0,wheels:gravel&&c?f**3*.12*clamp(c.v/4,0,1):0,free:b&&b.v>1?h*h*.035:0,fast:b?clamp(b.v/7,.5,1.6):1,fp:b?side(b):0}}
  const side0=x=>clamp(x.o/8,-.7,.7);
  function wake(){if(ac||!show||!(R&&R.andes))return;try{ac=new(window.AudioContext||window.webkitAudioContext)();N=make(ac)}catch(e){ac=null}}
  const bendAhead=d=>{const h=q=>Math.atan2(samp(R.x,Math.min(R.len,q+6))-samp(R.x,q),samp(R.z,Math.min(R.len,q+6))-samp(R.z,q));let a=Math.abs(h(d+20)-h(d+75));if(a>Math.PI)a=2*Math.PI-a;return a>1.1};
  /* with every picture; the mixing itself five times a second */
  function step(dt){tick+=dt;if(tick<.2||!ac)return;const w=tick;tick=0;const here=show&&R&&R.andes&&!document.hidden,t=ac.currentTime,S=(p,v,c)=>p.setTargetAtTime(v,t,c||.5);
    if(!here){S(N.out.gain,0,.15);quiet+=w;if(quiet>2&&ac.state==='running')ac.suspend().catch(()=>{});return}
    if(ac.state==='suspended')ac.resume().catch(()=>{});quiet=0;const d=clamp(st.d,0,R.len),v=st.v||0,m=lately=mixAt(samp(R.y,d),d,v),still=v<.5;S(N.out.gain,(still?.45:.8)*(SURPRISE.busy()?.3:1),.6);S(N.water.gain,m.water,.6);S(N.tyre.gain,m.tyre,.35);S(N.stones.playbackRate,.72+.4*clamp(v/11,0,1.3),.5);
    {const l=BOLIVIA.heard(),q=pass(l,m.old);S(N.engine.gain,q.engine,.12);S(N.motor.playbackRate,q.turn,.3);if(N.epan.pan)S(N.epan.pan,q.ep,.12);S(N.wheels.gain,q.wheels,.12);S(N.free.gain,q.free,.12);S(N.wheel.playbackRate,q.fast,.2);if(N.fpan.pan)S(N.fpan.pan,q.fp,.12);for(const x of l)if(x.a.air&&!x.a.yelled){x.a.yelled=1;if(Math.abs(x.e)<120)N.yell(t+.02,side0(x),.92+rnd()*.2)}}
    if((bird-=w*m.birds)<0){bird=25+rnd()*50;N.sing(t+.05)}if((drip-=w*m.drips)<0){drip=15+rnd()*30;N.drop(t+.05)}if((horn-=w)<0&&m.old&&!still&&bendAhead(d)){horn=200+rnd()*160;N.honk(t+.1,.12)}}
  const but=document.createElement('button');but.id='placesound';const say=()=>{but.textContent='Sound of the place: '+(show?'on':'off');but.setAttribute('aria-pressed',show)};say();if(!show&&!/[?&]sound\b/.test(location.search))but.style.display='none'; /* the switch shows with ?sound in the address, until Christian has listened */but.onclick=()=>{show=!show;store.set('placesound',show);say();wake()};
  addEventListener('pointerdown',wake);addEventListener('keydown',wake);
  return{step,but,make,mixAt,pass,now:()=>({on:!!ac&&show,state:ac&&ac.state,mix:lately})};
})();
