/* ---------- The sound of the place, on Death Road: a bird now and then, drips in the cloud forest, a waterfall while you pass it, and once in a while a truck's horn before a blind bend.
   Nothing sounds all the time. Wind, tyres and insects were tried and came across as noise (Christian, Dec 25).
   Nothing is recorded: all of it is made here from simple tones and a little noise, so there is no file to load and nobody's recording to credit. The birds are invented, not real species. Off until somebody turns it on: Options, "Sound of the place" ---------- */
const PLACE=(()=>{
  const rnd=Math.random;let ac=null,N=null,show=store.get('placesound')===true,tick=0,quiet=1,bird=3,drip=2,horn=90,lately=null;
  /* the instruments. ctx may also be an offline one, for the test */
  function make(ctx){const rate=ctx.sampleRate,buf=(sec,fn)=>{const b=ctx.createBuffer(1,rate*sec|0,rate),x=b.getChannelData(0);fn(x);return b},F=(type,f,q)=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q||.7;return n},G=v=>{const n=ctx.createGain();n.gain.value=v;return n},chain=(...l)=>{l.reduce((a,b)=>(a.connect(b),b));return l[l.length-1]};
    const hiss=buf(5,x=>{for(let i=0;i<x.length;i++)x[i]=rnd()*2-1});
    const src=b=>{const s=ctx.createBufferSource();s.buffer=b;s.loop=true;s.start(0,rnd()*2);return s},out=G(0),lim=ctx.createDynamicsCompressor();lim.threshold.value=-14;lim.ratio.value=8;chain(out,lim,ctx.destination);
    const n=src(hiss),water=G(0),live=G(1);
    chain(n,F('highpass',350),F('lowpass',2600),water,out);live.connect(out);
    /* one tone that slides from f0 to f1 */
    const note=(t,len,f0,f1,v,pan,type)=>{const o=ctx.createOscillator(),g=G(0),p=ctx.createStereoPanner?ctx.createStereoPanner():G(1);if(p.pan)p.pan.value=pan;o.type=type||'sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+len);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+Math.min(.02,len*.3));g.gain.exponentialRampToValueAtTime(.0004,t+len);chain(o,g,p,live);o.start(t);o.stop(t+len+.02)};
    const songs=[(t,p,k)=>{for(let i=0;i<4;i++)note(t+i*.16,.12,(2600+i*140)*k,(3300-i*90)*k,.05,p)},(t,p,k)=>{note(t,.55,1900*k,1500*k,.05,p);note(t+.7,.7,1500*k,1720*k,.045,p)},(t,p,k)=>{for(let i=0;i<9;i++)note(t+i*.075,.05,3800*k,3300*k,.03,p)},(t,p,k)=>{note(t,.3,900*k,1150*k,.05,p);note(t+.42,.5,1150*k,820*k,.05,p)}];
    const low=F('lowpass',900),far=G(1);chain(low,far,out);
    return{out,water,sing(t){songs[rnd()*songs.length|0](t,rnd()*1.6-.8,.85+rnd()*.3)},drop(t){const f=900+rnd()*900;note(t,.07,f,f*1.9,.035,rnd()*1.6-.8)},
      honk(t,v){for(const[a,l]of rnd()<.5?[[0,.9]]:[[0,.35],[.5,.8]])for(const f of[277,349]){const o=ctx.createOscillator(),g=G(0);o.type='sawtooth';o.frequency.value=f;g.gain.setValueAtTime(0,t+a);g.gain.linearRampToValueAtTime(v,t+a+.05);g.gain.setValueAtTime(v,t+a+l-.08);g.gain.linearRampToValueAtTime(0,t+a+l+.25);chain(o,g,low);o.start(t+a);o.stop(t+a+l+.3);/* once more, softer, from the far wall */const e=ctx.createDelay(1),q=G(.25);e.delayTime.value=.62;chain(g,e,q,low)}}}}
  const ramp=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
  /* what can be heard at a place: y height, d metres of this ride. The water only from close by */
  function mixAt(y,d){let s='asphalt';for(const[a,k]of R.andes.surf||[])if(d>=a)s=k;let w=0;for(const f of R.andes.falls||[])w=Math.max(w,Math.min(1,.45+f.flow_dry+f.width_bottom_m*.08)/(1+(Math.abs(d-f.d_m)/22)**4));
    return{water:w<.02?0:.016*w,birds:ramp(1200,1500,y)*(1-ramp(3000,3400,y))+.5*(1-ramp(1200,1500,y)),drips:ramp(2000,2300,y)*(1-ramp(3000,3300,y)),old:s==='gravel'}}
  function wake(){if(ac||!show||!(R&&R.andes))return;try{ac=new(window.AudioContext||window.webkitAudioContext)();N=make(ac)}catch(e){ac=null}}
  const bendAhead=d=>{const h=q=>Math.atan2(samp(R.x,Math.min(R.len,q+6))-samp(R.x,q),samp(R.z,Math.min(R.len,q+6))-samp(R.z,q));let a=Math.abs(h(d+20)-h(d+75));if(a>Math.PI)a=2*Math.PI-a;return a>1.1};
  /* with every picture; the mixing itself five times a second */
  function step(dt){tick+=dt;if(tick<.2||!ac)return;const w=tick;tick=0;const here=show&&R&&R.andes&&!document.hidden,t=ac.currentTime,S=(p,v,c)=>p.setTargetAtTime(v,t,c||.5);
    if(!here){S(N.out.gain,0,.15);quiet+=w;if(quiet>2&&ac.state==='running')ac.suspend().catch(()=>{});return}
    if(ac.state==='suspended')ac.resume().catch(()=>{});quiet=0;const d=clamp(st.d,0,R.len),v=st.v||0,m=lately=mixAt(samp(R.y,d),d),still=v<.5;S(N.out.gain,(still?.45:.8)*(SURPRISE.busy()?.3:1),.6);S(N.water.gain,m.water,.6);
    if((bird-=w*m.birds)<0){bird=4+rnd()*11;N.sing(t+.05)}if((drip-=w*m.drips)<0){drip=5+rnd()*12;N.drop(t+.05)}if((horn-=w)<0&&m.old&&!still&&bendAhead(d)){horn=200+rnd()*160;N.honk(t+.1,.12)}}
  const but=document.createElement('button');but.id='placesound';const say=()=>{but.textContent='Sound of the place: '+(show?'on':'off');but.setAttribute('aria-pressed',show)};say();if(!show&&!/[?&]sound\b/.test(location.search))but.style.display='none'; /* the switch shows with ?sound in the address, until Christian has listened */but.onclick=()=>{show=!show;store.set('placesound',show);say();wake()};
  addEventListener('pointerdown',wake);addEventListener('keydown',wake);
  return{step,but,make,mixAt,now:()=>({on:!!ac&&show,state:ac&&ac.state,mix:lately})};
})();
