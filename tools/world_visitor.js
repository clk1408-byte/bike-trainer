/* ---------- A visitor who passes once in a ride through the hills: a cartoon cyclist in a dark suit, a long red tie and a red cap, on a golden bicycle.
   He rings, comes past on the left, looks round, waves, and rides off. Where he may turn up is in the ride's map file ("life": guest), a list of [from, to] in metres;
   the place is drawn anew for every ride. Only for the eyes: he never slows anybody ---------- */
const VISITOR=(()=>{
  const TAU=6.28318,SUIT='#1d2b4d',SKIN='#e2a676',HAIR='#e6c36c',RED='#c4161d',SHIRT='#f4f3ee';
  let body=null,g=null,due=null,done=false,ride=null,last=null;
  const spans=()=>useMap&&MAP&&MAP.life&&MAP.life.guest||null,me=()=>st.real??st.d;
  const at=(d,o)=>{const a=clamp(d-4,0,R.len),b=clamp(d+4,0,R.len),x=samp(R.x,b)-samp(R.x,a),z=samp(R.z,b)-samp(R.z,a),l=Math.hypot(x,z)||1;return[samp(R.x,d)-z/l*o,samp(R.z,d)+x/l*o,Math.atan2(x,z)]};
  /* the words on the cap, on a piece of the same round shape */
  function words(phi){const c=document.createElement('canvas');c.width=256;c.height=96;const x=c.getContext('2d');x.fillStyle=RED;x.fillRect(0,0,256,96);x.fillStyle='#fff';x.font='700 78px Georgia,"Times New Roman",serif';x.textAlign='center';x.textBaseline='middle';x.fillText('MAGA',128,51,226);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=4;
    const s=new T.SphereGeometry(1,14,5,phi-.8,1.6,.72,.6).scale(.1025,.1075,.1145);s.translate(0,.175,-.005);return new T.Mesh(s,new T.MeshLambertMaterial({map:t}))}
  function make(){const S=RIDER.Mesh3;RIDER.KITS.suit={...RIDER.KITS.navy,shorts:SUIT,skin:SUIT,sock:SUIT,shoe:'#17130f',frame:'#d8a92e',fork:'#d8a92e',dots:0,limb:1.42};const r=RIDER.make('suit');delete RIDER.KITS.suit;r.g.remove(r.upper);r.upper.geometry.dispose();r.upper.material.dispose();
    const U=new S();U.loft([[[0,.88,-.23],.2,.19,SUIT],[[0,.97,-.185],.25,.235,SUIT],[[0,1.08,-.13],.268,.25,SUIT],[[0,1.19,-.085],.262,.232,SUIT],[[0,1.31,-.035],.246,.185,SUIT],[[0,1.41,.02],.215,.13,SUIT],[[0,1.475,.05],.11,.09,SUIT],[[0,1.5,.06],.06,.06,SUIT]],18);
    U.loft([[[0,1.02,-.37],.225,.035,SUIT],[[0,.88,-.46],.24,.018,SUIT],[[0,.77,-.5],.235,.012,SUIT]],10); // the tails of the jacket
    U.loft([[[0,1.455,.05],.07,.068,SHIRT],[[0,1.525,.075],.066,.066,SHIRT]],14).loft([[[0,1.12,.115],.015,.02,SHIRT],[[0,1.22,.135],.045,.025,SHIRT],[[0,1.33,.138],.06,.03,SHIRT],[[0,1.46,.125],.06,.035,SHIRT]],10);
    for(const s of[-1,1])U.loft([[[s*.024,1.09,.128],.016,.016,'#16223e'],[[s*.062,1.2,.145],.024,.016,'#16223e'],[[s*.09,1.35,.138],.032,.016,'#16223e'],[[s*.06,1.47,.09],.018,.02,'#16223e']],8);
    U.ball([0,1.455,.142],[.024,.022,.018],RED).path([[0,1.46,.14],[.05,1.5,.13],[.095,1.5,.05],[.1,1.49,-.03]],.02,RED);U.ball([-.105,1.375,.153],[.013,.009,.006],'#e9ecee');
    const limb=(M,x,l,hand)=>{M.loft([[l[0],.094,.1,SUIT],[l[1],.083,.086,SUIT],[l[2],.056,.058,SHIRT],[l[3],.053,.055,SHIRT],[l[4],.036,.038,SKIN]],12);M.ball(hand,[.046,.041,.054],SKIN)};
    limb(U,1,[[.21,1.395,.01],[.31,1.2,.2],[.216,1.05,.44],[.212,1.03,.47],[.21,1.015,.5]],[.207,.995,.55]);r.g.add(U.mesh());
    /* the arm that waves: as built it holds the bar */
    const A=new S(),arm=new T.Group();limb(A,-1,[[0,0,0],[-.1,-.205,.19],[-.006,-.355,.43],[-.002,-.375,.46],[0,-.385,.49]],[.003,-.415,.54]);for(const f of[-.024,-.008,.008,.024])A.rod([.003+f,-.42,.57],[.003+f*1.5,-.435,.63],.0095,SKIN,.008,6);A.rod([.035,-.405,.545],[.073,-.39,.575],.012,SKIN,.009,6);arm.add(A.mesh());arm.position.set(-.21,1.395,.01);r.g.add(arm);
    /* the tie, blown back over the shoulder */
    const Q=new S(),tie=new T.Group();Q.loft([[[0,0,.02],.02,.011,RED],[[0,.03,-.13],.032,.006,RED],[[.01,.015,-.3],.042,.006,RED],[[.015,.03,-.47],.047,.006,RED],[[.015,.02,-.54],.006,.004,RED]],8);tie.add(Q.mesh());tie.position.set(.1,1.51,-.03);r.g.add(tie);
    /* the head */
    const H=new S(),head=new T.Group(),dark='#2b2a2c';H.loft([[[0,-.05,-.01],.066,.07,SKIN],[[0,.06,.01],.068,.07,SKIN]],12).ball([0,.125,.018],[.088,.105,.094],SKIN).ball([0,.066,.028],[.088,.064,.074],SKIN).ball([0,.022,.034],[.068,.04,.058],SKIN);
    H.loft([[[0,.145,.102],.011,.012,SKIN],[[0,.108,.122],.018,.018,SKIN],[[0,.096,.112],.014,.012,SKIN]],8);
    for(const s of[-1,1]){H.ball([s*.034,.135,.094],[.022,.017,.013],'#f3cfae').ball([s*.034,.137,.102],[.0145,.0085,.007],'#fbfaf6').ball([s*.033,.137,.107],[.0065,.0075,.004],'#4a7396').ball([s*.033,.137,.1095],[.003,.004,.003],dark);H.loft([[[s*.012,.156,.107],.005,.006,HAIR],[[s*.036,.163,.104],.0065,.007,HAIR],[[s*.058,.154,.088],.004,.005,HAIR]],6,[0,1,0]);
      H.ball([s*.084,.118,.0],[.012,.026,.018],SKIN);H.loft([[[s*.08,.17,.05],.012,.02,HAIR],[[s*.089,.155,.005],.016,.034,HAIR],[[s*.082,.118,-.045],.02,.035,HAIR],[[s*.05,.075,-.082],.024,.02,HAIR]],10,[0,1,0])}
    H.loft([[[-.03,.068,.0965],.004,.005,'#b9605a'],[[0,.063,.105],.0085,.006,'#b9605a'],[[.03,.068,.0965],.004,.005,'#b9605a']],8,[0,1,0]);H.ball([0,.13,-.03],[.09,.085,.085],HAIR);H.loft([[[0,.12,-.1],.07,.03,HAIR],[[0,.07,-.108],.062,.026,HAIR],[[0,.03,-.1],.03,.012,HAIR]],10);
    H.ball([0,.175,-.005],[.1,.105,.112],RED,[0,0,0],p=>p[1]>-.004).loft([[[0,.178,.085],.082,.007,RED],[[0,.176,.135],.078,.007,RED],[[0,.166,.18],.055,.006,'#a81118'],[[0,.162,.192],.02,.004,'#a81118']],14).ball([0,.281,-.005],[.011,.006,.011],RED);
    head.add(H.mesh(),words(Math.PI/2),words(-Math.PI/2));head.position.set(0,1.515,.07);head.scale.setScalar(1.22);r.g.add(head);
    r.g.traverse(o=>{if(o.isMesh){o.receiveShadow=false;o.castShadow=true}});const rest=new T.Vector3(-.02,-.415,.54).normalize();
    return{...r,arm,tie,head,up:new T.Quaternion().setFromUnitVectors(rest,new T.Vector3(-.42,.9,.1).normalize()),flat:new T.Quaternion(),q:new T.Quaternion(),roll:new T.Quaternion()}}
  /* two strokes on a bicycle bell, from behind on the left */
  function bell(){const ac=TRAFFIC.sound();if(!ac||ac.state!=='running')return;const p=ac.createStereoPanner?ac.createStereoPanner():ac.createGain();if(p.pan)p.pan.value=-.5;p.connect(ac.destination);for(const w of[0,.17,.75,.92])for(const[f,a]of[[2350,.05],[3870,.022],[5210,.012]]){const o=ac.createOscillator(),q=ac.createGain(),t=ac.currentTime+.05+w;o.frequency.value=f;q.gain.setValueAtTime(0,t);q.gain.linearRampToValueAtTime(a,t+.004);q.gain.exponentialRampToValueAtTime(.0001,t+.7);o.connect(q);q.connect(p);o.start(t);o.stop(t+.75)}}
  function clear(){if(g&&body)scene.remove(body.g);g=null}
  function start(){if(!body)body=make();const m=me();g={d:Math.max(1,m-24),v:(st.v||0)+2.5,o:FARM.ride()-1,cr:0,roll:0,t:0,past:0,look:0,wave:0,bye:false};scene.add(body.g);done=true;bell()}
  /* he waits for a free road: nothing coming from behind, no train at a crossing and no other surprise */
  const free=m=>!SURPRISE.busy()&&!RIVAL.here()&&!HILLS.list().cars.some(c=>c.dir===1&&c.k!=='bike'&&c.d>m-260&&c.d<m+60)&&!HILLS.list().crossings.some(c=>c.d>m-40&&c.d<m+220);
  function step(dt){const l=spans();if(!l||PRACTICE){if(g)clear();return}const m=me();if(ride!==R||m<300&&last>=300){ride=R;done=false;due=null;clear()}last=m;
    if(due===null){let q=Math.random()*l.reduce((s,a)=>s+a[1]-a[0],0);for(const[a,b]of l){if(q<b-a){due=a+q;break}q-=b-a}}
    if(g&&Math.abs(g.d-m)>420)clear();if(!dt)return;dt=Math.min(dt,.1);
    if(!g){if(!done&&m>=due&&(st.v||0)>2&&l.some(([a,b])=>m>=a&&m<b+800)&&free(m))start();if(!g)return}
    const v0=st.v||0,mine=FARM.ride(),e=g.d-m;g.t+=dt;if(e>4)g.past+=dt;if(g.past>7.5||g.t>40)g.bye=true;
    const v=g.bye?Math.max(v0+4,9):e<4?v0+(e<-8?3.2:1.7):v0+clamp((6.2-e)*.6,-1.5,1.5);g.v+=clamp(v-g.v,-3*dt,2.2*dt);g.v=Math.max(0,g.v);g.d+=g.v*dt;if(g.d>R.len-3){clear();return}
    let o=e<4&&!g.bye?mine-1.75:g.bye&&e>25?mine:mine-1.55;
    if(g.bye)for(const c of HILLS.list().cars)if(c.dir===1&&c.k!=='bike'&&c.d-g.d>-10&&c.d-g.d<24)o=Math.min(o,c.o-1.75); // and on the way off he goes round any car he catches
    g.o+=clamp(o-g.o,-.9*dt,.7*dt);
    const k=Math.min(1,dt*4),show=!g.bye&&e>-3;g.look+=((show?e<2.5?-1.3:-2.5:0)-g.look)*k;g.wave+=((show&&e>2?1:0)-g.wave)*k;
    g.cr+=(g.v>.5?1:0)*dt*Math.min(9,g.v*.95);g.roll+=g.v*dt/.34;const p=at(g.d,g.o),b=body;b.pose(g.cr,g.roll);
    b.g.position.set(p[0],samp(R.y,g.d)+SCAN.tilt(g.d,g.o)+.01,p[1]);b.g.rotation.set(-Math.atan((samp(R.y,clamp(g.d+3,0,R.len))-samp(R.y,clamp(g.d-3,0,R.len)))/6),p[2],0,'YXZ');
    b.head.rotation.set(-.04+.03*Math.sin(g.t*2.1),g.look,0);b.roll.setFromAxisAngle(new T.Vector3(0,0,1),.32*Math.sin(g.t*7.5)*g.wave);b.arm.quaternion.copy(b.flat).slerp(b.up,g.wave).premultiply(b.roll);b.tie.rotation.set(.12*Math.sin(g.t*9)+.05,.14*Math.sin(g.t*6.3),0)}
  return{step,clear,start,near:()=>!!g||!!spans()&&!done&&due!==null&&me()>=due&&me()<due+3000,list:()=>({g,due,done}),obj:()=>body&&body.g,plan:d=>{due=d;done=false}};
})();
