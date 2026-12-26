/* ---------- Cars and trucks on the open farm road. Only for the eyes: they keep to their lane and stop at the all-way stops. ---------- */
const TRAFFIC=(()=>{
  const {rr}=LOOK.kit,kit=LOOK.kit,STOPS=[6116,12278,15350],LANE=1.75;let list=[],wait=6,last=null,mode=store.get('traffic')||'light',loud=store.get('carsound')!==false;
  const GAP={light:[18,55],normal:[7,22]},BUSY={light:[5,13,7],normal:[3,8,10]},COL=['#e8eaea','#e8eaea','#23272b','#23272b','#7d8489','#aeb4b7','#7c1f24','#27466e','#3d5a4a','#8a7f6e'];
  const wheelS=shape([[cyl(.5,.5,.3,0,0,0,14).rotateZ(1.5708),0],[cyl(.24,.24,.32,0,0,0,10).rotateZ(1.5708),1]]);
  /* a box l long, w wide, h high, its middle a ahead of the centre */
  function block(G,l,w,h,a,y,c,x=0){const q=(i,j,k)=>[x+i*w/2,y+k*h,a+j*l/2],k=C(c);G.quad(q(-1,-1,0),q(1,-1,0),q(1,-1,1),q(-1,-1,1),k,1);G.quad(q(1,1,0),q(-1,1,0),q(-1,1,1),q(1,1,1),k,1);G.quad(q(-1,1,0),q(-1,-1,0),q(-1,-1,1),q(-1,1,1),k,1);G.quad(q(1,-1,0),q(1,1,0),q(1,1,1),q(1,-1,1),k,1);G.quad(q(-1,-1,1),q(1,-1,1),q(1,1,1),q(-1,1,1),k,1)}
  const wheels=(G,w,l,r=1)=>{for(const a of l)for(const s of[-1,1])G.stamp(wheelS,s*w,r*.5,a,r,r,0,[C('#1b1c1e'),C('#9da2a5')])};
  const lights=(G,w,f,b,y)=>{for(const s of[-1,1]){block(G,.06,.34,.18,f,y,'#fff6d8',s*w);block(G,.06,.26,.2,b,y,'#a01217',s*w)}};
  const MAKE={car(G){const k=rr(0,3)|0;kit.car(G,0,0,0,0,COL[rr(0,COL.length)|0],k);const L=[4.2,4.6,5.4][k]/2;lights(G,.66,L+.02,-L-.02,.62)},
    dump(G){const c=['#b5452f','#d9d9d4','#2d5a86'][rr(0,3)|0];block(G,8,.9,.35,-.2,.75,'#26282a');block(G,2,2.3,1.25,3,1,c);block(G,1.5,2.2,.95,2.75,2.25,'#1d262d');block(G,1.6,2.24,.14,2.75,3.2,c);block(G,4.9,2.45,1.5,-1.4,1.25,'#8d9294');block(G,4.5,2.1,.35,-1.4,2.72,'#75624c');wheels(G,1.05,[2.9,-2.2,-3.4],1.02);lights(G,.9,4.03,-4.22,1.15)},
    box(G){const c=['#eceae4','#dfe3e5','#4b6b86'][rr(0,3)|0];block(G,8.2,.9,.3,-.2,.7,'#26282a');block(G,1.9,2.15,1.1,3.2,.85,c);block(G,1.4,2.05,.9,3,1.95,'#1d262d');block(G,1.5,2.1,.12,3,2.85,c);block(G,5.9,2.4,2.5,-1.2,1,'#eceae4');wheels(G,1,[3,-2.6],.96);lights(G,.85,4.18,-4.35,.95)},
    bus(G){block(G,8.6,2.4,2.1,-.7,.8,'#dc9417');block(G,8.2,2.2,.12,-.7,2.9,'#e9e6dc');block(G,7.6,2.44,.62,-.5,1.95,'#20262b');block(G,.05,2,.8,3.63,1.95,'#20262b');block(G,1.7,2.1,1,4.3,.7,'#dc9417');block(G,8.4,2.43,.1,-.7,1.6,'#1a1b1c');wheels(G,1.02,[4,-2.9],.98);lights(G,.8,5.17,-5.02,1.1)},
    /* what else drives in the mountains: motorhomes, caravans, a park truck, motorcycles, and cars with a canoe or bikes on them */
    rv(G){const c=['#c9b08a','#7d8f9c','#a14a3a'][rr(0,3)|0];block(G,7.4,2,.4,0,.5,'#26282a');block(G,6.2,2.3,2.25,-.6,.85,'#f1efe9');block(G,1.5,2.24,.8,2.95,2.3,'#f1efe9');block(G,1.2,2.1,.75,3.05,.85,'#f1efe9');block(G,.8,2,.75,2.85,1.6,'#1d262d');block(G,6,2.34,.22,-.6,1.25,c);for(const a of[-2.4,-.4,1.3])block(G,1.1,2.35,.6,a,1.95,'#20262b');wheels(G,.98,[2.6,-1.9],.8);lights(G,.85,3.68,-3.75,.95)},
    caravan(G){const g2=rr(0,1)<.5?2:1;kit.car(G,0,0,3.4,0,COL[rr(0,COL.length)|0],g2);block(G,5.2,2.2,1.95,-3.2,.55,'#f3f2ee');block(G,5,2.24,.2,-3.2,.95,['#3b6f8f','#8a4b3a','#5d6d52'][rr(0,3)|0]);for(const a of[-4.4,-2])block(G,1.1,2.25,.55,a,1.55,'#20262b');block(G,1.3,.12,.1,0,.5,'#26282a');wheels(G,1,[-3.4],.68);lights(G,.9,6.05,-5.82,.8)},
    park(G){kit.car(G,0,0,0,0,'#f2f3f1',2);for(const s of[-1,1])block(G,2.9,.03,.16,0,.78,'#2f7a4a',s*.96);block(G,.3,1,.12,.35,1.9,'#d98a1e');lights(G,.66,2.72,-2.72,.62)},
    moto(G){for(const a of[.78,-.72])G.stamp(wheelS,0,.33,a,.45,.66,0,[C('#1b1c1e'),C('#9da2a5')]);const c=['#7c1f24','#1d2a3f','#23272b'][rr(0,3)|0];block(G,.95,.3,.34,.05,.42,'#5b6066');block(G,.6,.32,.24,.18,.78,c);block(G,.7,.3,.1,-.45,.8,'#17181a');block(G,.45,.62,.38,-.6,.45,'#26282a');block(G,.34,.42,.62,-.28,.88,'#22262b');block(G,.26,.26,.28,-.2,1.5,c);for(const s of[-1,1]){block(G,.62,.12,.12,.12,1.2,'#22262b',s*.24);block(G,.5,.15,.16,-.05,.78,'#2b3440',s*.2)}block(G,.06,.2,.16,.98,.86,'#fff6d8');block(G,.06,.2,.12,-1.06,.72,'#a01217')},
    canoe(G){MAKE.car(G);G.stamp(ROCKIES.canoe,0,2.16,-.1,1,-1,0,[C('#b3261e'),C('#d8c69a')])},
    shuttle(G){ROCKIES.busAt(G,0,0,0,0,rr(0,4)|0);lights(G,.95,5.75,-5.75,.85)}};
  function add(dir,d){const q=rr(0,1),day=R.rocky?ROCKIES.pick(d,q):q<.78?'car':q<.87?'dump':q<.96?'box':'bus',G=new Geo();MAKE[day](G);const m=G.mesh(true),g=new T.Group();g.add(m);scene.add(g);list.push({g,dir,d,v:(day==='car'?rr(20.5,24):rr(18.5,21))*(R.rocky?.72:1),top:0,o:LANE,len:{car:5,canoe:5,park:5.6,moto:2.4,rv:7.6,caravan:12,shuttle:12}[day]||10,big:!'car canoe park moto'.includes(day),held:0,passed:{}});const c=list[list.length-1];c.top=c.v}
  const drop=c=>{scene.remove(c.g);c.g.traverse(o=>{if(o.geometry)o.geometry.dispose()})};
  function clear(){list.forEach(drop);list=[];wait=5}
  function step(dt){if(mode==='off'||!FARM.on()||!R.turn&&!R.rocky){if(list.length)clear();if(!HILLS.on())hush();return}const open=!R.rocky,at=st.d,d=open?FARM.outD(at):at,me=open&&FARM.isBack(at)?-1:1,[A,E]=open?[0,R.turn[0]]:ROCKIES.run(at),busy=!open&&ROCKIES.town(at); // in the mountains a car follows the course itself, as far as the next turning place
    if(last!==null&&Math.abs(at-last)>120)clear();last=at;if(!dt)return;dt=Math.min(dt,.1);
    if((wait-=dt)<0&&list.length<(busy?BUSY[mode][2]:mode==='light'?3:6)){const g=busy?BUSY[mode]:GAP[mode];wait=rr(g[0],g[1]);const dir=rr(0,1)<.5?me:-me,from=dir===me?d-me*230:d+me*760,ahead=dir===me?(me>0?E-d:d):1e9;
      // none that would have to appear or vanish in plain sight near the ends of the road
      if(from>A+12&&from<E-12&&ahead>700&&(open||dir===me||E-d>800)&&!list.some(c=>c.dir===dir&&Math.abs(c.d-from)<45))add(dir,from)}
    let near=null,nd=1e9;for(const c of list){let v=c.top;const b=c.d*c.dir;if(c.d>15800&&c.d<16430)v=Math.min(v,19);
      for(const s of open?STOPS:[]){const line=s-c.dir*11,go=(line-c.d)*c.dir;if(c.passed[s]||go<-1)continue;if(go<130){v=Math.min(v,Math.sqrt(Math.max(0,2*2.4*(go-1))));if(go<1.6){v=0;c.v=0;if((c.held+=dt)>1.6){c.passed[s]=1;c.held=0}}}}
      for(const o of list)if(o!==c&&o.dir===c.dir){const gap=o.d*o.dir-b-o.len/2-c.len/2;if(gap>0&&gap<70)v=Math.min(v,Math.max(0,(gap-6)*.7))}
      if(!open)for(const q of WILD.live){const g=(q.d-c.d)*c.dir-c.len/2;if(q.kind==='bear'&&g>-2&&g<75&&Math.abs(q.o)<9)v=Math.min(v,Math.max(0,(g-9)*.6))}
      if(!open&&c.dir===me){const e=c.d-d,busy=list.some(o=>o.dir!==me&&o.d-c.d>-8&&o.d-c.d<190);if(e>-60&&e<-c.len/2-4&&busy&&c.o>.5)v=Math.min(v,Math.max(st.v,(-e-c.len/2-6)*.7));const want=e>-45&&e<16&&(!busy||c.o<.5||e>-c.len)?-1.1:LANE;c.o+=clamp(want-c.o,-1.5*dt,1.1*dt)} // they swing out round the rider, and wait behind while something comes the other way
      c.v+=clamp(v-c.v,-4.5*dt,(c.big?.9:1.9)*dt);c.d+=c.dir*Math.max(0,c.v)*dt;const e=(c.d-d)*me;c.gone=e<-420||e>1000||c.d<A+6||c.d>E-6;if(c.gone)continue;
      const i=clamp(c.d,1,E-1),p=FARM.pt(i,c.o*c.dir),y=samp(R.y,i);c.g.position.set(p[0],y+.01,p[1]);c.g.rotation.set(-Math.atan((samp(R.y,clamp(i+3,0,E))-samp(R.y,clamp(i-3,0,E)))/6)*c.dir,FARM.head(i)+(c.dir>0?0:Math.PI),0,'YXZ');
      const a=Math.abs(c.d-d);if(a<nd){nd=a;near=c}}
    for(const c of list)if(c.gone)drop(c);list=list.filter(c=>!c.gone);whoosh(near,nd,me,d)}
  /* tyre noise that swells as they pass */
  let ac=null,gain,filt,pan;function wake(){if(ac||!loud||mode==='off')return;try{ac=new (window.AudioContext||window.webkitAudioContext)();const n=ac.sampleRate*2,b=ac.createBuffer(1,n,ac.sampleRate),x=b.getChannelData(0);let l=0;for(let i=0;i<n;i++){l=l*.93+(Math.random()*2-1)*.25;x[i]=l}const s=ac.createBufferSource();s.buffer=b;s.loop=true;filt=ac.createBiquadFilter();filt.type='lowpass';filt.frequency.value=500;gain=ac.createGain();gain.gain.value=0;pan=ac.createStereoPanner?ac.createStereoPanner():null;s.connect(filt);filt.connect(gain);if(pan){gain.connect(pan);pan.connect(ac.destination)}else gain.connect(ac.destination);s.start()}catch(e){ac=null}}
  function hush(){if(ac)gain.gain.setTargetAtTime(0,ac.currentTime,.2)}
  function whoosh(c,a,me,d){if(!ac)return;if(ac.state==='suspended')ac.resume().catch(()=>{});if(!c||!loud||a>130){hush();return}const f=1-a/130,t=ac.currentTime;gain.gain.setTargetAtTime(.5*f*f*f*(c.big?1.35:1)*Math.min(1,.15+c.v/22),t,.08);filt.frequency.setTargetAtTime(380+1500*f*f,t,.08);if(pan)pan.pan.setTargetAtTime(clamp(-.55*(1-.3*f),-1,1),t,.1)}
  addEventListener('pointerdown',wake);addEventListener('keydown',wake);
  const sel=$('traffic'),snd=$('carsound');sel.value=mode;snd.setAttribute('aria-pressed',loud);const say2=()=>snd.textContent='Car sound: '+(loud?'on':'off');say2();
  sel.onchange=()=>{mode=sel.value;store.set('traffic',mode);if(mode==='off')clear();else{wait=2;wake()}};snd.onclick=()=>{loud=!loud;store.set('carsound',loud);say2();if(loud)wake();else hush()};
  const show=()=>{sel.hidden=snd.hidden=!FARM.on()||!R.turn&&!R.rocky};
  return{step,clear,show,add,list:()=>list,kit:{block,wheels,lights},pass:(c,a)=>whoosh(mode==='off'?null:c,a),sound:()=>{if(!ac)wake();return loud?ac:null}};
})();
