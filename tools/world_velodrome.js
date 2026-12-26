/* ---------- The velodrome: a 250 m wooden track indoors, stands, a crowd, and the seven riders you race. The ride decides the race (Track.java, web/core.js); this only draws it.
   Nothing is fetched: the "ride file" is made here. 30 laps, flat, no road, no weather ---------- */
const VELO=(()=>{
  const LAP=250,N=1000,DS=LAP/N,LAPS=30,LEN=LAPS*LAP;
  const bend=d=>{const m=(d%125+125)%125;return clamp((11*Math.PI+7.5-Math.abs(m-62.5))/15,0,1)/22}; // the same curve as in core.js
  const P=[];{let x=0,z=0,h=0;for(let i=0;i<N;i++){P.push([x,z,h]);const k=bend((i+.5)*DS),m=h+k*DS/2;x+=Math.sin(m)*DS;z+=Math.cos(m)*DS;h+=k*DS}}
  const cx=P.reduce((s,p)=>s+p[0],0)/N,cz=P.reduce((s,p)=>s+p[1],0)/N;for(const p of P){p[0]-=cx;p[1]-=cz}
  /* place on the black line: [x, z, heading]; heading only grows, you turn left all the time */
  const at=d=>{const f=((d%LAP+LAP)%LAP)/DS,i=f|0,t=f-i,a=P[i%N],b=P[(i+1)%N];let h=b[2]-a[2];if(i===N-1)h+=6.28319;return[mix(a[0],b[0],t),mix(a[1],b[1],t),a[2]+h*t]};
  const bank=d=>(12+30*bend(d)*22)*Math.PI/180;
  /* u metres up the boards from the black line (negative: towards the infield), lift above the boards */
  const on=(d,u,lift=0)=>{const q=at(d),a=bank(d),s=u+1,o=-1+s*Math.cos(a);return[q[0]-Math.cos(q[2])*o,s*Math.sin(a)+lift,q[1]+Math.sin(q[2])*o]};
  const off=(d,o,y)=>{const q=at(d);return[q[0]-Math.cos(q[2])*o,y,q[1]+Math.sin(q[2])*o]}; // o metres out on the level
  const src=()=>({name:'Velodrome race',velo:true,pts:[[0,0,0],[0,5,0]],lane:false});
  const line=(x,z,e)=>{for(let i=0;i<=LEN/5;i++){const q=at(i*5);x.push(q[0]);z.push(q[1]);e.push(0)}};

  let G=null,A={},when=0,board=null,boardText='',signs=[],people=null,cheer={value:0},clockU={value:0},mine={value:new T.Vector2()},was={state:-1,surge:false,togo:99},fog=null,rivals=[],stamp='',pos=0;
  const KITS=['grey','olive','ruby','sunny','forest','coral','stripe'];
  const flat=(c,o)=>new T.MeshBasicMaterial({color:C(c),...o}),lit=c=>new T.MeshLambertMaterial({color:C(c),side:T.DoubleSide});
  /* a ribbon all the way round between two edges */
  function ribbon(a,b,mat,shadow){const p=[],idx=[],n=160;for(let i=0;i<=n;i++){const d=i*LAP/n;p.push(...a(d),...b(d))}for(let i=0;i<n;i++){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();const m=new T.Mesh(g,mat);m.receiveShadow=!!shadow;G.add(m);return m}
  function canvas(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=4;return t}
  const text=(x,s,X,Y,size,col,max)=>{x.fillStyle=col;x.font='900 '+size+'px system-ui,Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(s,X,Y,max)};
  function build(){G=new T.Group();
    // the boards, with their lines
    const at1=(u,l)=>d=>on(d,u,l||0),wood=lit('#c99a5e'),over=m=>{m.polygonOffset=true;m.polygonOffsetFactor=-2;m.polygonOffsetUnits=-8;return m},stripe=(u,w,c)=>ribbon(at1(u-w/2,.012),at1(u+w/2,.012),over(lit(c)));
    ribbon(at1(-.3),at1(7),wood,true);ribbon(at1(-1),at1(-.3),lit('#2f6fb3'),true); // side by side, not one over the other
    stripe(0,.05,'#14161a');stripe(.85,.05,'#c4302b');stripe(2.5,.05,'#2b5db0');
    for(let u=1.3;u<7;u+=.62)stripe(u,.012,'#a97c46');
    const across=(d,col,w)=>{const m=new T.Mesh(new T.PlaneGeometry(1,1),flat(col,{side:T.DoubleSide}));const g=new T.BufferGeometry(),a=on(d-w,-.3,.012),b=on(d+w,-.3,.012),c=on(d-w,7,.012),e=on(d+w,7,.012);g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...b,...e,...c],3));m.geometry=g;G.add(m)};
    across(0,'#14161a',.12);across(125,'#c4302b',.04);
    // infield floor, fence, and the floor around
    const floor=new T.Mesh(new T.PlaneGeometry(260,200).rotateX(-Math.PI/2),lit('#3a4150'));floor.position.y=-.02;floor.receiveShadow=true;G.add(floor);
    ribbon(d=>off(d,-1,.01),d=>off(d,-7,.01),over(lit('#56606f')));
    const top=d=>on(d,7)[1];ribbon(d=>on(d,7),d=>on(d,7,1.1),lit('#e8ecf2'));ribbon(d=>on(d,7,1.1),d=>on(d,7,1.2),lit('#c4302b'));
    // stands: ten steps outwards and up, then the wall
    const O=d=>-1+8*Math.cos(bank(d)),row=(i,d)=>[O(d)+.9+i*.95,top(d)+.3+i*.55];
    for(let i=0;i<10;i++){ribbon(d=>{const r=row(i,d);return off(d,r[0],r[1])},d=>{const r=row(i,d);return off(d,r[0]+.95,r[1])},lit(i%2?'#2c3342':'#343c4e'));ribbon(d=>{const r=row(i,d);return off(d,r[0]+.95,r[1])},d=>{const r=row(i,d);return off(d,r[0]+.95,r[1]+.55)},lit('#1d2330'))}
    ribbon(d=>off(d,O(d)+10.6,0),d=>off(d,O(d)+10.6,13),lit('#131a2a'));ribbon(d=>off(d,O(d)+10.55,10.2),d=>off(d,O(d)+10.55,10.9),flat('#1c4f8f',{side:T.DoubleSide}));
    // the crowd: bodies and heads, each one draw call
    let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,seats=[];
    for(let i=0;i<8;i++)for(let d=0;d<LAP;){d+=.85+rnd()*.7;if(rnd()<.14)continue;const r=row(i,d),q=at(d);seats.push([off(d,r[0]+.45,r[1]),q[2],rnd(),rnd()])}
    const jump=m=>{m.onBeforeCompile=s=>{s.uniforms.uC=cheer;s.uniforms.uT=clockU;s.uniforms.uMe=mine;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uC,uT;uniform vec2 uMe;').replace('#include <begin_vertex>','#include <begin_vertex>\nvec3 w=instanceMatrix[3].xyz;float ph=w.x*3.7+w.z*2.3;float near=1.-smoothstep(8.,30.,distance(w.xz,uMe));float k=clamp(uC+near*uC*1.6,0.,1.4);transformed.y+=abs(sin(uT*(6.+fract(ph)*3.)+ph))*.28*k*step(.25,fract(ph*.37));')};return m};
    const body=new T.BoxGeometry(.42,.62,.26).translate(0,.45,0),head=new T.IcosahedronGeometry(.13,0).translate(0,.93,0),arm=new T.BoxGeometry(.66,.09,.09).translate(0,.72,0);
    const TOPS=['#d7263d','#1b998b','#f4d35e','#eef0f2','#3a6ea5','#ff8552','#7b5ea7','#4f9a58','#2b2d42','#e88fb0'],SKIN=['#d9a47e','#8a5a3c','#f0c8a4','#b07a52'];
    const M=new T.Matrix4(),Q=new T.Quaternion(),one=new T.Vector3(1,1,1),up=new T.Vector3(0,1,0);
    people=[[body,TOPS,2],[arm,SKIN,3],[head,SKIN,3]].map(([geo,cols,w])=>{const m=new T.InstancedMesh(geo,jump(new T.MeshLambertMaterial()),seats.length);seats.forEach((s,i)=>{Q.setFromAxisAngle(up,s[1]-Math.PI/2+Math.PI); M.compose(new T.Vector3(...s[0]),Q,one);m.setMatrixAt(i,M);m.setColorAt(i,C(cols[(s[w]*cols.length)|0]))});m.frustumCulled=false;G.add(m);return m});
    // light strips under the roof, and the roof beams
    const lamp=flat('#fff6e0');for(let i=-2;i<=2;i++){const l=new T.Mesh(new T.BoxGeometry(.5,.15,70),lamp);l.position.set(i*9,15,0);G.add(l);const b=new T.Mesh(new T.BoxGeometry(70,.25,.25),lit('#2a3146'));b.position.set(0,15.4,i*16);G.add(b)}
    // two scoreboards over the stands behind the bends
    const bc=document.createElement('canvas');bc.width=1024;bc.height=384;const bt=new T.CanvasTexture(bc);bt.encoding=T.sRGBEncoding;board={c:bc,t:bt};boardText='';
    let z0=0,z1=0;for(const p of P){z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1])}
    for(const s of[-1,1]){const m=new T.Mesh(new T.PlaneGeometry(14,5.25),new T.MeshBasicMaterial({map:bt}));m.position.set(0,11.5,s<0?z0-17:z1+17);m.rotation.y=s<0?0:Math.PI;G.add(m)}
    // banners in front of the stands
    signs=[];for(let i=0;i<6;i++){const c=document.createElement('canvas');c.width=512;c.height=128;const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;const d=20+i*LAP/6,q=at(d),m=new T.Mesh(new T.PlaneGeometry(4,1),new T.MeshBasicMaterial({map:t,side:T.DoubleSide}));m.position.set(...on(d,7,1.75));m.rotation.y=q[2]+Math.PI/2;G.add(m);signs.push({c,t,i})}
    stamp='';scene.add(G)}
  function writeSigns(name){const n=String(name||'').trim().toUpperCase().slice(0,12),w=n&&n!=='RIDER'?n:'';if(stamp==='s'+w)return;stamp='s'+w;const L=w?['GO '+w+'!',w+'!',"ALLEZ "+w+'!','DIG DEEP',w+' = FAST','ONE MORE LAP']:['GO GO GO!','ALLEZ!','DIG DEEP','HOLD THE WHEEL','FASTER!','ONE MORE LAP'],col=[['#ffe45c','#14181c'],['#fdfcf6','#c2202c'],['#fdfcf6','#1c4fa0'],['#a6ecc0','#14181c']];
    for(const s of signs){const x=s.c.getContext('2d'),k=col[s.i%4];x.fillStyle=k[0];x.fillRect(0,0,512,128);text(x,L[s.i],256,68,76,k[1],490);s.t.needsUpdate=true}}
  function writeBoard(a,b){if(!board||boardText===a+b)return;boardText=a+b;const x=board.c.getContext('2d');x.fillStyle='#080c16';x.fillRect(0,0,1024,384);x.strokeStyle='#e2521d';x.lineWidth=14;x.strokeRect(7,7,1010,370);text(x,a,512,150,120,'#ffd24a',960);text(x,b,512,290,62,'#eef4ff',960);board.t.needsUpdate=true}

  function show(){const want=!!(R&&R.velo);if(G&&!want){scene.remove(G);G.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(o.material.map)o.material.map.dispose();o.material.dispose()}});G=null;people=null;for(const p of rivals)drop(p);rivals=[];box.hidden=true;document.body.classList.remove('velo');sky.visible=true;hills.visible=true;cam.near=.2;cam.updateProjectionMatrix();if(fog){scene.fog.near=fog[0];scene.fog.far=fog[1];scene.background=fog[2];fog=null}}
    if(!want)return false;if(!G){fog=[scene.fog.near,scene.fog.far,scene.background];build()}sky.visible=hills.visible=false;cam.near=.8;cam.far=600;cam.updateProjectionMatrix(); // indoors: close limits keep the lines on the boards clean
    document.body.classList.add('velo');
    const dark=C('#0d1322');scene.background=dark;scene.fog.color.copy(dark);scene.fog.near=90;scene.fog.far=260;hemi.color.copy(C('#dfe8ff'));hemi.groundColor.copy(C('#8a6f52'));hemi.intensity=.85;sun.color.copy(C('#fff4dd'));sun.intensity=.75;
    if(farMesh){scene.remove(farMesh);farMesh.geometry.dispose();farMesh=null}return true}

  /* the riders you race */
  function drop(p){scene.remove(p.g);p.g.traverse(o=>{if(o.material&&o.material.map){o.material.map.dispose();o.material.dispose()}})}
  function rival(f){let p=rivals[f.id];const kit=KITS[f.id%7]===(A.kit||'navy')?'ember':KITS[f.id%7];if(p&&p.kit===kit)return p;if(p)drop(p);const g=new T.Group(),l=RIDER.lite(kit),t=RIDER.tag();t.scale.set(1.4,.35,1);t.position.set(0,2.15,0);g.add(l,t);scene.add(g);return rivals[f.id]={g,l,t,kit,d:f.d,u:f.lane||0,cr:Math.random()*6}}
  function set(g,d,u,v){const q=at(d),p=on(d,u),lean=Math.atan(v*v*bend(d)/9.81);g.position.set(...p);g.rotation.set(0,q[2],-lean,'YXZ')}
  /* before the start, and with no race: three ahead of you and four behind */
  const waiting=()=>[0,1,2,3,4,5,6].map(k=>({id:k,name:['Kenji','Lucia','Jonas','Priya','Tomas','Ingrid','Mateo'][k],d:st.d+2.3*(k<3?3-k:2-k),v:0,lane:0}));
  function field(dt){const t=A.track,list=t&&t.field&&t.field.length?t.field:waiting(),age=Math.min(2,(performance.now()-when+(A.age||0))/1000);let near=0;
    for(const f of list){const p=rival(f),goal=f.d+f.v*age,was=p.d;if(!A.riding||Math.abs(goal-p.d)>30)p.d=goal;else p.d+=f.v*dt+(goal-p.d-f.v*dt)*Math.min(1,dt*1.5);p.u+=((f.lane||0)-p.u)*Math.min(1,dt*4);p.cr+=Math.max(0,p.d-was)*.85;
      set(p.g,p.d,p.u,f.v);const cd=cam.position.distanceTo(p.g.position);p.l.turn(p.cr);p.l.castShadow=cd<9;p.t.visible=cd>5&&cd<70;const z=clamp(cd/12,.6,3);p.t.scale.set(1.4*z,.35*z,1);p.t.write(f.name)}}

  /* cheering comes and goes with the race: the gun, a surge, the bell, the finish. Quiet the rest of the time */
  let ac=null,out=null,noise=null,level=0,hold=0;
  function wake(){if(ac||!(R&&R.velo))return;try{ac=new(window.AudioContext||window.webkitAudioContext)();out=ac.createGain();out.gain.value=.5;out.connect(ac.destination);const n=ac.sampleRate*6;noise=ac.createBuffer(1,n,ac.sampleRate);const x=noise.getChannelData(0);for(let v=0;v<30;v++){const f=300+Math.random()*700,ph=Math.random()*6,r=.5+Math.random()*1.5;for(let i=0;i<n;i++){const s=i/ac.sampleRate,e=Math.max(0,Math.sin(6.2832*r*s+ph));x[i]+=e*e*Math.sin(6.2832*f*s+3*Math.sin(31*s+ph))*.035}}for(let i=0;i<n;i++)x[i]+=(Math.random()*2-1)*.09}catch(e){ac=null}}
  addEventListener('pointerdown',wake);addEventListener('keydown',wake);
  const quiet=()=>{const m=store.get('crowd');return m==='quiet'||m==='off'};
  function roar(secs,vol){hold=Math.max(hold,secs);level=Math.max(level,vol);if(!ac||quiet())return;if(ac.state==='suspended')ac.resume().catch(()=>{});const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain(),t=ac.currentTime;s.buffer=noise;f.type='bandpass';f.frequency.value=900;f.Q.value=.5;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol*.7,t+1.2);g.gain.setValueAtTime(vol*.7,t+Math.max(1.3,secs-2));g.gain.linearRampToValueAtTime(0,t+Math.min(secs,6));s.connect(f);f.connect(g);g.connect(out);s.start(t);s.stop(t+Math.min(secs,6)+.1)}
  function bell(){if(!ac||quiet())return;for(let k=0;k<6;k++)for(const[f,a]of[[1180,.09],[2710,.05],[3900,.025]]){const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+k*.32;o.frequency.value=f;g.gain.setValueAtTime(a,t);g.gain.exponentialRampToValueAtTime(.001,t+.6);o.connect(g);g.connect(out);o.start(t);o.stop(t+.65)}}

  const box=document.createElement('div');box.id='velo';box.hidden=true;box.setAttribute('role','status');box.innerHTML='<b></b><span></span>';document.body.append(box);
  function update(a,t){A=a;when=t;if(!R||!R.velo){box.hidden=true;return}const k=a.track;
    const togo=Math.ceil((LEN-(a.d||0))/LAP);
    if(k&&a.riding){if(was.state===0&&k.state===1)roar(8,.9);if(k.surge&&!was.surge)roar(6,.7);if(k.state===1&&togo===1&&was.togo>1){bell();roar(10,1)}if(k.state===2&&was.state===1)roar(14,1);else if(k.state===1&&togo<=3&&hold<1)roar(6,.55+.12*(3-togo));was={state:k.state,surge:k.surge,togo}}else was={state:-1,surge:false,togo:99};
    box.hidden=!(a.riding&&k);if(k){if(box.children[0].textContent!==k.title)box.children[0].textContent=k.title;if(box.children[1].textContent!==k.text)box.children[1].textContent=k.text;box.className=k.state===2&&k.place===1?'won':'';writeBoard(k.title,k.text)}else writeBoard('VELODROME','30 laps · 8 riders');
    writeSigns(a.name)}
  const eye=new T.Vector3(),look=new T.Vector3();
  function place(dt){pos=st.d;const d=st.d,u=A.riding&&A.track?A.track.lane||0:0,v=st.v||0;st.u=(st.u||0)+(u-(st.u||0))*Math.min(1,dt*4);const U=st.u,q=at(d);
    set(bike,d,U,A.riding?v:0);wheels.forEach(w=>w.rotation.z=-st.wheel);APP.self();
    if(st.view===1){eye.set(...on(d,U,1.62));look.set(...on(d+8,U,1.1))}
    else if(st.view===2){eye.set(...off(d-16,-6,12));look.set(...on(d+4,U,.5))}
    else{eye.set(...on(d-4.6,U+1.5,3.1));look.set(...on(d+7,U,.4))}
    cam.position.copy(eye);cam.lookAt(look);
    sun.target.position.set(...on(d+10,U));sun.position.copy(sun.target.position).add(new T.Vector3(-18,60,22));
    cheer.value+=((hold>0?level:0)-cheer.value)*Math.min(1,dt*2);hold=Math.max(0,hold-dt);if(hold<=0)level=0;clockU.value+=dt;mine.value.set(bike.position.x,bike.position.z);field(dt)}
  return{src,line,bend,at,on,show,update,place,cheer:()=>cheer.value,rivals:()=>rivals}})();
