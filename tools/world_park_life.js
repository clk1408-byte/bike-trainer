/* ---------- Central Park: the people and things to look for along the drive. A jazz quartet under the trees, roller-disco dancers,
   model sailboats on the small pond, rowboats on the Lake, wedding pictures on Bow Bridge, hot dog and ice cream carts and a man
   blowing giant bubbles. All drawn here, no brands. The quartet's songs (central-park-music.json, made by tools/park_quartet.py,
   see credits/sounds.md) come from where they stand and are part of "Sound of the place" ---------- */
/* what stands beside the drive: [metres along it, side (-1 the park side, on the left), metres beyond the edge of the road, kind] */
const PARK_SPOTS=[[1240,1,3.2,'hotdog'],[7210,-1,4,'bubbles'],[8010,1,3.2,'hotdog'],[8040,1,3.4,'icecream'],[9080,-1,11,'disco'],[9330,-1,5,'quartet'],[9540,-1,3.4,'icecream']];
/* is this bit of the roadside taken, so that no lamp, bench or dog walker is put through it */
const parkTaken=(d,side)=>PARK_SPOTS.some(s=>s[1]===side&&Math.abs(d-s[0])<(s[3]==='disco'?22:13));
/* on the water: the level and the places, inside the mapped outlines */
const PARK_WATER={sail:{y:13.3,at:[[437,573],[415,580],[412,567],[412,599],[408,589],[403,571]]},row:{y:16.6,at:[[-81,412],[-87,350],[-103,275],[-114,317],[210,520],[231,522]]}};
/* one song a pass, in this order round and round; `lead` is who stands in front beside the piano, bass and drums (none: a trio) */
const PARK_SONGS=[{name:'study',lead:'sax'},{name:'sidewalk',lead:'vibes'},{name:'spring',lead:null},{name:'backbay',lead:'guitar'}];

const PARK_LIFE=kit=>{
  const{box,rod,ball,quad,at,land_,half,keep,solid,group}=kit,TAU=6.28318,rr=(a,b)=>a+Math.random()*(b-a),any=l=>l[Math.random()*l.length|0];
  const mx=new T.Matrix4(),qt=new T.Quaternion(),UP=new T.Vector3(0,1,0),ONE=new T.Vector3(1,1,1),ps=new T.Vector3(),sc=new T.Vector3();
  const turn=[],spot={};let t=0;
  const many=(g,n)=>{const p=solid(g,false),m=new T.InstancedMesh(p.geometry,p.material,n);m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(m);return m};
  const put=(m,i,x,y,z,yaw,s=1)=>m.setMatrixAt(i,mx.compose(ps.set(x,y,z),qt.setFromAxisAngle(UP,yaw),sc.set(s,s,s)));

  /* a person standing, facing +z; `up` lifts the arms */
  function person(g,x,y,z,shirt,o={}){const legs=o.legs||'#2e3238',sk=any(['#e0b290','#c99673','#8d5a3b','#6b412b']),w=o.wide||.1;
    for(const s of[-1,1]){rod(g,[x+s*w,y+.85,z],[x+s*(w+(o.step||0)),y+.05,z+s*(o.stride||0)],.08,legs,4,.06);box(g,x+s*(w+(o.step||0)),y,z+s*(o.stride||0)+.05,.13,.09,.26,0,o.shoe||'#1c1c1e')
      const hand=o.up?[x+s*(.55+(o.up>1&&s>0?-.12:0)),y+1.85,z+.05]:o.hands?[x+s*.1,y+1.12,z+.34]:[x+s*.3,y+.86,z];rod(g,[x+s*.2,y+1.42,z],hand,.05,shirt,4,.04);ball(g,hand,[.045,.045,.045],sk,4,3)}
    rod(g,[x,y+.82,z],[x,y+1.46,z],.15,shirt,6,.2);ball(g,[x,y+1.64,z],[.12,.14,.12],sk,7,5);ball(g,[x,y+1.73,z-.02],[.125,.08,.125],any(['#2a1d14','#54351f','#b08a4a','#16161a','#8c8c8c']),6,4)}
  /* a place beside the drive: origin on the ground, +z towards the road */
  function stand(d,side,far){const o=side*(half(d)+far),p=land_(d,o),c=at(d,0),yaw=Math.atan2(c[0]-p[0],c[2]-p[2]),G=new T.Group();G.position.set(...p);G.rotation.y=yaw;return{G,p,yaw,d}}

  /* ---- hot dog and ice cream carts ---- */
  function cart(S,ice){const g=new Geo(),body=ice?'#f3f1ea':'#b9bec4',a=ice?'#3f86c9':'#d23b32',b=ice?'#f3f1ea':'#e9c23a';
    box(g,0,.35,0,1.7,.75,.85,0,body);box(g,0,1.1,0,1.75,.06,.9,0,'#7d838a');box(g,0,.55,.44,1.5,.35,.03,0,a);for(const s of[-1,1])rod(g,[s*.7,.3,.3],[s*.82,.3,.3],.3,'#1d1f22',8);rod(g,[0,1.1,0],[0,2.35,0],.03,'#6b7076',4);
    for(let i=0;i<8;i++){const p=i/8*TAU,q=(i+1)/8*TAU,c=i%2?a:b;quad(g,[0,2.6,0],[Math.cos(p)*1.25,2.15,Math.sin(p)*1.25],[Math.cos(q)*1.25,2.15,Math.sin(q)*1.25],[0,2.6,0],c,1)}
    if(ice){for(const[x,c]of[[-.4,'#f2a7b8'],[0,'#f4e3b0'],[.4,'#8a5a3a']])ball(g,[x,1.22,.12],[.13,.11,.13],c,6,4)}else for(const x of[-.45,-.15,.15]){rod(g,[x-.11,1.17,.15],[x+.11,1.17,.15],.04,'#d9a55b',5);rod(g,[x-.13,1.21,.15],[x+.13,1.21,.15],.022,'#a8432c',4)}
    person(g,.15,0,-.72,'#f4f3ef',{hands:1});person(g,-.55,0,1.0,any(['#2f6f8f','#c8682e','#4f7a4a']),{});if(ice)person(g,-1.15,0,1.05,'#e8b7c4',{});
    S.G.add(solid(g,false));keep(S.G,S.p[0],S.p[2],230)}

  /* ---- the quartet: saxophone, keyboard, double bass and drums, the case open for coins ---- */
  function quartet(S){const g=new Geo(),gold='#d8a62c',wood='#7a4420',dark='#1d1f22';
    // drums at the back
    rod(g,[.75,.02,-1.35],[.75,.46,-1.35],.34,'#a92d36',10);rod(g,[.3,.5,-1.0],[.3,.68,-1.0],.19,'#d9d6cd',9);rod(g,[1.25,0,-1.0],[1.25,.95,-1.0],.015,'#8f959c',3);rod(g,[1.25,.95,-1.0],[1.25,.965,-1.0],.27,gold,10);rod(g,[0,0,-1.25],[0,.9,-1.25],.015,'#8f959c',3);rod(g,[0,.9,-1.25],[0,.915,-1.25],.22,gold,10);
    box(g,.75,0,-1.95,.34,.45,.34,0,dark);person(g,.75,-.28,-1.95,'#e8e4da',{hands:1});
    // the keyboard on its stand
    box(g,-1.75,.86,-.35,1.15,.09,.3,.25,dark);box(g,-1.75,.95,-.31,1.0,.02,.16,.25,'#f1efe8');for(const s of[-1,1])rod(g,[-1.75+s*.42,0,-.35],[-1.75-s*.42,.86,-.35],.02,'#8f959c',3);person(g,-1.75,0,-.75,'#38557a',{hands:1});
    // the open case and what has been dropped in it
    box(g,.2,.02,1.45,.95,.08,.38,.2,'#3a2417');box(g,.2,.1,1.45,.85,.015,.3,.2,'#7c1f2b');for(let i=0;i<7;i++)box(g,.2+rr(-.3,.3),.115,1.45+rr(-.09,.09),.09,.006,.05,rr(0,3),any(['#9fbf8f','#d9c46a','#cfd2d6']));
    S.G.add(solid(g,false));
    // whoever stands in front changes with the song: a saxophone, a vibraphone or a guitar
    const lead={},front=(name,draw,move)=>{const G=new T.Group(),h=new Geo();draw(h);G.add(solid(h,false));G.position.set(.15,0,.5);G.visible=false;S.G.add(G);lead[name]=G;turn.push(()=>{if(G.visible)move(G)})};
    front('sax',h=>{person(h,0,0,0,'#23262c',{hands:1,wide:.13});rod(h,[0,1.62,.13],[0,1.45,.3],.018,gold,5);rod(h,[0,1.45,.3],[.02,.92,.36],.035,gold,7,.07);rod(h,[.02,.92,.36],[.04,.86,.5],.07,gold,7,.08);rod(h,[.04,.86,.5],[.05,1.08,.6],.08,gold,9,.14);ball(h,[0,1.78,0],[.17,.04,.17],'#3a2a20',8,4);rod(h,[0,1.78,0],[0,1.9,0],.11,'#3a2a20',8,.09)},G=>{G.rotation.x=Math.sin(t*2.6)*.09;G.rotation.y=Math.sin(t*1.3)*.25});
    front('vibes',h=>{person(h,0,0,-.2,'#2f5f96',{hands:1,wide:.14});for(let i=0;i<13;i++){const x=-.6+i*.1,l=.46-i*.015;box(h,x,.9,.45,.075,.035,l,0,'#cfd6de');rod(h,[x,.45,.45],[x,.86,.45],.025,gold,4)}for(const x of[-.7,.7])for(const z of[.25,.65])rod(h,[x,0,z],[x,.9,z],.02,'#8f959c',3);for(const e of[-1,1]){rod(h,[e*.1,1.12,.14],[e*.28,.99,.42],.008,'#d9d6cd',3);ball(h,[e*.28,.99,.42],[.035,.035,.035],'#b3262c',5,3)}},G=>{G.position.y=Math.abs(Math.sin(t*5.8))*.025});
    front('guitar',h=>{person(h,0,0,0,'#4f5b3a',{hands:1,wide:.14});ball(h,[-.12,1.0,.24],[.23,.2,.08],'#b5732f',10,6);ball(h,[.07,1.08,.24],[.17,.15,.07],'#b5732f',9,5);ball(h,[-.08,1.02,.32],[.06,.06,.015],'#2a1a10',8,4);rod(h,[.12,1.1,.27],[.62,1.36,.22],.025,'#3a2417',5);box(h,.66,1.35,.22,.13,.07,.04,0,'#1d1f22')},G=>{G.rotation.y=Math.sin(t*1.9)*.2;G.rotation.z=Math.sin(t*3.8)*.02});
    spot.lead=lead;
    const bass=new T.Group(),k=new Geo();person(k,-.1,0,-.22,'#7a2f3a',{hands:1});ball(k,[.22,.62,.05],[.33,.45,.15],wood,9,6);ball(k,[.22,1.08,.05],[.25,.3,.13],wood,9,6);rod(k,[.22,1.3,.08],[.2,2.02,.08],.035,dark,5);ball(k,[.2,2.06,.08],[.06,.07,.06],wood,5,4);rod(k,[.22,.02,.05],[.22,.2,.05],.015,'#8f959c',3);rod(k,[.22,.6,.21],[.21,1.95,.12],.004,'#d9d6cd',3);
    bass.add(solid(k,false));bass.position.set(-.8,0,-.7);S.G.add(bass);turn.push(()=>{bass.rotation.z=Math.sin(t*2.6+1)*.035});
    keep(S.G,S.p[0],S.p[2],240);spot.quartet=S}

  /* ---- roller disco: a paved round with dancers going about on skates ---- */
  function disco(S){const g=new Geo();rod(g,[0,-1.2,0],[0,.04,0],7,'#8d8f93',24);for(let i=0;i<24;i++){const a=i/24*TAU,b=(i+1)/24*TAU,P=(r,u)=>[Math.cos(u)*r,.05,Math.sin(u)*r];quad(g,[0,.05,0],P(7,a),P(7,b),[0,.05,0],'#9a9ca0',1)}
    box(g,-5.8,.05,-3.4,1.2,.5,.45,.6,'#1d1f22');for(const s of[-1,1])ball(g,[-5.8+s*.32,.3,-3.15-s*.2],[.17,.17,.05],'#6b7076',8,4);person(g,5.9,0,2.6,'#e2683c',{});person(g,6.2,0,1.6,'#d9d4c5',{});
    S.G.add(solid(g,false));keep(S.G,S.p[0],S.p[2],260);
    const kinds=['#e9589a','#27b3c4','#f2bc16'].map((shirt,k)=>{const h=new Geo();person(h,0,.1,0,shirt,{up:k?1:2,stride:.28,wide:.12,step:.14,legs:['#22262a','#e8e4da','#6c3f9a'][k],shoe:'#f4f3ef'});for(const s of[-1,1])for(const z of[-.06,.14])ball(h,[s*.26,.07,s*.28+z],[.03,.06,.06],['#d6262c','#1f6fc0','#f2bc16'][k],5,3);return h});
    const n=9,meshes=kinds.map(h=>many(h,n/3)),people=[];for(let i=0;i<n;i++)people.push({r:2+(i%3)*1.7+rr(-.3,.3),a:i*TAU/n+rr(-.3,.3),v:rr(.35,.6),p:rr(0,TAU),spin:i%4===0});
    const cy=S.p[1],c=Math.cos(S.yaw),s=Math.sin(S.yaw);
    turn.push(cam_=>{const see=Math.hypot(S.p[0]-cam_.x,S.p[2]-cam_.z)<240;for(const m of meshes)m.visible=see;if(!see)return;people.forEach((q,i)=>{const a=q.a+t*q.v/(q.r*.4),u=Math.cos(a)*q.r,w=Math.sin(a)*q.r,x=S.p[0]+u*c+w*s,z=S.p[2]-u*s+w*c,beat=Math.abs(Math.sin(t*3.6+q.p));
        put(meshes[i%3],(i/3)|0,x,cy+beat*.07,z,q.spin?t*3+q.p:S.yaw-a+Math.sin(t*1.8+q.p)*.6)});for(const m of meshes)m.instanceMatrix.needsUpdate=true});spot.disco=S}

  /* ---- giant bubbles: two sticks, a loop of string, and the bubbles drifting off ---- */
  function bubbles(S){const g=new Geo();person(g,0,0,0,'#6c3f9a',{hands:1,wide:.16});for(const s of[-1,1])rod(g,[s*.14,1.1,.34],[s*.8,2.25,1.0],.018,'#8a6a48',4);
    let prev=[-.8,2.25,1];for(let i=1;i<=8;i++){const f=i/8,q=[-.8+1.6*f,2.25-Math.sin(f*Math.PI)*.75,1];rod(g,prev,q,.012,'#e8e4da',3);prev=q}
    box(g,.9,0,.2,.4,.32,.4,0,'#3f86c9');person(g,-1.9,0,1.3,'#d7b24a',{up:1});person(g,1.9,0,1.9,'#c2685a',{});S.G.add(solid(g,false));keep(S.G,S.p[0],S.p[2],220);
    const n=22,m=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshBasicMaterial({color:0xbfe6ff,transparent:true,opacity:.34,depthWrite:false}),n);m.frustumCulled=false;group.add(m);
    const l=[];for(let i=0;i<n;i++)l.push({age:i/n*7,x:rr(-1,1),z:rr(.3,1),y:rr(-.2,.5),r:i%5?rr(.08,.28):rr(.4,.7),p:rr(0,TAU)});const c=Math.cos(S.yaw),s=Math.sin(S.yaw);
    turn.push((cam_,dt)=>{m.visible=Math.hypot(S.p[0]-cam_.x,S.p[2]-cam_.z)<200;if(!m.visible)return;l.forEach((b,i)=>{b.age=(b.age+dt)%7;const a=b.age,u=b.x*a*.55+Math.sin(a*1.4+b.p)*.3,w=1.1+b.z*a*.75,h=1.8+b.y*a+Math.sin(a*.9+b.p)*.25,x=S.p[0]+u*c+w*s,z=S.p[2]-u*s+w*c,size=b.r*Math.min(1,a*1.6)*(a>6.7?0:1);
        m.setMatrixAt(i,mx.compose(ps.set(x,S.p[1]+h,z),qt.identity(),sc.set(size,size*(1+Math.sin(a*5+b.p)*.08),size)))});m.instanceMatrix.needsUpdate=true})}

  /* ---- boats ---- */
  function hull(g,w,l,h,col){const bow=[0,h,l/2],s=[[-w/2,h,l*.2],[-w*.42,h,-l/2],[w*.42,h,-l/2],[w/2,h,l*.2]],k=s.map(([x,,z])=>[x*.55,0,z*.9]),kb=[0,0,l*.4],top=[bow,...s],bot=[kb,...k];for(let i=0;i<5;i++){const j=(i+1)%5;quad(g,bot[i],bot[j],top[j],top[i],col,.9)}for(let i=1;i<4;i++)quad(g,top[0],top[i],top[i+1],top[0],'#8a6a48',1)}
  function fleet(where,makers,rad,far,speed){const meshes=makers.map((make,k)=>{const g=new Geo();make(g);return many(g,where.at.filter((_,i)=>i%makers.length===k).length)});
    const l=where.at.map((p,i)=>({x:p[0],z:p[1],p:rr(0,TAU),r:rr(rad*.4,rad),w:rr(.6,1.4)*speed*(i%2?1:-1),k:i%makers.length,n:(i/makers.length)|0}));
    turn.push(cam_=>{let see=false;for(const b of l)if(Math.hypot(b.x-cam_.x,b.z-cam_.z)<far)see=true;for(const m of meshes)m.visible=see;if(!see)return;for(const b of l){const a=b.p+t*b.w/b.r,dx=-Math.sin(a)*Math.sign(b.w),dz=Math.cos(a)*Math.sign(b.w);
        put(meshes[b.k],b.n,b.x+Math.cos(a)*b.r,where.y+.03+Math.sin(t*1.7+b.p)*.02,b.z+Math.sin(a)*b.r,Math.atan2(dx,dz))}for(const m of meshes)m.instanceMatrix.needsUpdate=true})}
  function boats(){const sail=(hc,sc_)=>g=>{hull(g,.5,1.5,.22,hc);rod(g,[0,.2,.1],[0,2.0,.1],.022,'#8a6a48',4);quad(g,[0,1.95,.08],[0,.42,.06],[.05,.42,-.7],[0,1.95,.08],sc_,1);quad(g,[0,1.6,.12],[0,.34,.14],[.04,.34,.72],[0,1.6,.12],sc_,.9)};
    fleet(PARK_WATER.sail,[sail('#b3262c','#f7f5ee'),sail('#1f3a5f','#f7f5ee'),sail('#f3f1ea','#e8b33a')],3,330,.5);
    const row=(shirt,other)=>g=>{hull(g,1.35,3.4,.42,'#2f6b4a');for(const s of[-1,1])box(g,s*.6,.4,0,.08,.08,2.4,0,'#d9d2c4');
      const sit=(z,c,face)=>{rod(g,[0,.42,z],[0,.98,z],.15,c,6,.19);ball(g,[0,1.17,z],[.13,.15,.13],'#d3a079',7,5);ball(g,[0,1.27,z],[.135,.08,.135],'#3a2a20',6,4);rod(g,[-.1,.46,z],[-.14,.4,z+face*.55],.07,'#2e3238',4);rod(g,[.1,.46,z],[.14,.4,z+face*.55],.07,'#2e3238',4)};sit(.15,shirt,-1);sit(-1.0,other,1);
      for(const s of[-1,1]){rod(g,[s*.15,.78,-.05],[s*.66,.5,.15],.035,shirt,4);rod(g,[s*.5,.55,.12],[s*2.1,.04,.5],.025,'#b08a5a',4);box(g,s*2.2,.0,.54,.32,.03,.14,-s*.2,'#b08a5a')}};
    fleet(PARK_WATER.row,[row('#d9d4c5','#c2685a'),row('#2f5f96','#d7b24a')],4,450,.45)}

  /* ---- wedding pictures on Bow Bridge ---- */
  function wedding(){const m=R.park.marks.bow;if(!m)return;const g=new Geo(),x=m[0],z=m[1],y=SCAN.height(x,z)+.3+2.6;
    const bx=x-.55,white='#fbfaf6';rod(g,[bx,y,z],[bx,y+1.05,z],.75,white,12,.18);rod(g,[bx,y+1.05,z],[bx,y+1.5,z],.17,white,7,.19);ball(g,[bx,y+1.68,z],[.13,.15,.13],'#d3a079',7,5);ball(g,[bx,y+1.76,z-.03],[.15,.12,.15],'#54351f',7,4);quad(g,[bx-.15,y+1.8,z-.1],[bx+.15,y+1.8,z-.1],[bx+.45,y+.6,z-.55],[bx-.45,y+.6,z-.55],white,1);ball(g,[bx+.28,y+1.12,z+.2],[.12,.12,.12],'#d6456b',6,4);
    person(g,x+.15,y,z,'#16171c',{legs:'#16171c'});person(g,x+4.2,y,z+.3,'#5d6470',{hands:1});box(g,x+4.2,y+1.1,z+.66,.22,.16,.2,0,'#16171a');
    keep(solid(g,false),x,z,600);
    const flash=new T.Mesh(new T.IcosahedronGeometry(.55,0),new T.MeshBasicMaterial({color:0xffffff}));flash.position.set(x+4.05,y+1.3,z+.55);flash.visible=false;group.add(flash);let next=2,on=0;
    turn.push((cam_,dt)=>{next-=dt;on-=dt;if(next<=0){next=rr(2.5,6);on=.12}flash.visible=on>0&&Math.hypot(x-cam_.x,z-cam_.z)<600})}

  for(const[d,side,far,kind]of PARK_SPOTS){if(d>R.len-20)continue;const S=stand(d,side,far);({hotdog:()=>cart(S,false),icecream:()=>cart(S,true),quartet:()=>quartet(S),disco:()=>disco(S),bubbles:()=>bubbles(S)})[kind]()}
  boats();wedding();

  /* ---- the quartet's songs: from where they stand, louder as you come near, one song a pass and never the same twice running ---- */
  const HEAR_AT=110;let songs=null,asked=false,playing=null,busy=false,rest=0,tick=0,level=0;
  const after=()=>PARK_SONGS[(PARK_SONGS.findIndex(q=>q.name===store.get('parksong'))+1)%PARK_SONGS.length];let song=after();
  /* the band in front of the rider is the one that plays the song */
  const dress=()=>{if(spot.lead)for(const[n,G]of Object.entries(spot.lead))G.visible=n===song.lead};dress();
  const stop=()=>{if(!playing)return;const p=playing;playing=null;try{const c=p.ac.currentTime;p.g.gain.setTargetAtTime(0,c,.3);p.s.stop(c+1.5)}catch(e){}};
  async function start(ac){busy=true;try{const name=song.name,bin=atob(songs[name]),b=new Uint8Array(bin.length);for(let i=0;i<b.length;i++)b[i]=bin.charCodeAt(i);
      const buf=await ac.decodeAudioData(b.buffer),s=ac.createBufferSource(),g=ac.createGain(),p=ac.createStereoPanner?ac.createStereoPanner():null;s.buffer=buf;g.gain.value=0;s.connect(g);if(p){g.connect(p);p.connect(ac.destination)}else g.connect(ac.destination);
      if(!gone){const me={s,g,p,ac,name};s.onended=()=>{if(playing===me){playing=null;rest=4;song=after();dress()}};s.start();playing=me;store.set('parksong',name)}}catch(e){rest=30}busy=false}
  let gone=false;
  function music(cam_,dt){const S=spot.quartet;if(!S||(tick+=dt)<.2)return;const w=tick;tick=0;rest-=w;const dx=S.p[0]-cam_.x,dz=S.p[2]-cam_.z,far=Math.hypot(dx,dz);
    if(far<260&&!asked){asked=true;fetch('central-park-music.json').then(r=>r.json()).then(j=>songs=j).catch(()=>asked=false)}
    const ac=far<HEAR_AT+20&&!document.hidden?PLACE.ac():null;level=ac?.5*Math.pow(clamp(1-far/HEAR_AT,0,1),1.6)*(SURPRISE.busy()?.3:1):0;
    if(!ac){if(playing){stop();song=after();dress()}rest=0;return}if(!playing){if(songs&&!busy&&rest<=0&&far<HEAR_AT)start(ac);return}
    playing.g.gain.setTargetAtTime(level,ac.currentTime,.35);if(playing.p){const e=cam.matrixWorld.elements;playing.p.pan.setTargetAtTime(clamp((dx*e[0]+dz*e[2])/(far+4)*.7,-.7,.7),ac.currentTime,.3)}}

  return{step(dt){t+=dt;const c=cam.position;for(const f of turn)f(c,dt);music(c,dt)},clear(){gone=true;stop()},now:()=>({song:playing&&playing.name,level,loaded:!!songs,band:Object.keys(spot.lead||{}).filter(n=>spot.lead[n].visible)})};
};
