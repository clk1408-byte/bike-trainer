/* ---------- Race day: people cheering at the roadside, with signs for whoever is riding ---------- */
const CROWD=(()=>{
  const {rr,setSeed,paint}=LOOK.kit;let mode=store.get('crowd')||'on',groups=new Map(),names=[],stamp='';
  const time={value:0};
  /* two of everybody: a full one for close by and a light one, with a third of the triangles, for further away */
  const people=q=>{const limb=(r,l,x,y,z,a)=>new T.CylinderGeometry(r*.8,r,l,q?6:3,1,!q).translate(0,l/2,0).rotateZ(a).translate(x,y,z);
  const base=[[cyl(.095,.085,.85,-.1,.42,0,q?7:3),0],[cyl(.095,.085,.85,.1,.42,0,q?7:3),0],[cyl(.2,.16,.6,0,1.13,0,q?9:5),1],[new T.SphereGeometry(.115,q?9:5,q?7:3).translate(0,1.6,0),2],[new T.SphereGeometry(.127,q?9:5,q?5:2,0,6.3,0,1.5).translate(0,1.63,-.012),3]];
  const UP=[...base,[limb(.055,.3,-.2,1.36,0,.75),1],[limb(.045,.42,-.4,1.56,0,.2),2],[limb(.055,.3,.2,1.36,0,-.75),1],[limb(.045,.42,.4,1.56,0,-.2),2]],
    ONE=[...base,[limb(.055,.3,-.2,1.36,0,.75),1],[limb(.045,.42,-.4,1.56,0,.1),2],[limb(.055,.3,.2,1.38,0,-2.6),1],[limb(.045,.3,.35,1.12,.05,-.6),2]],
    CLAP=[...base,[limb(.055,.3,-.2,1.38,0,2.5),1],[limb(.045,.34,-.37,1.15,.02,-1.05).translate(0,0,.16),2],[limb(.055,.3,.2,1.38,0,-2.5),1],[limb(.045,.34,.37,1.15,.02,1.05).translate(0,0,.16),2]],
    HOLD=[...base,[limb(.055,.32,-.2,1.36,.02,.45),1],[limb(.045,.42,-.33,1.62,.04,-.1),2],[limb(.055,.32,.2,1.36,.02,-.45),1],[limb(.045,.42,.33,1.62,.04,.1),2]];
  return[...[UP,ONE,CLAP,UP].map(shape),shape(HOLD)]};
  const FULL=people(1),LIGHT=people(0);
  const mat=new T.MeshLambertMaterial({vertexColors:true});mat.onBeforeCompile=s=>{s.uniforms.uT=time;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aw;uniform float uT;').replace('#include <begin_vertex>','#include <begin_vertex>\nfloat q=uT*(7.+aw.y*.4)+aw.y*6.;transformed.y+=abs(sin(q*.5))*.1*step(3.,mod(aw.y*7.,6.));transformed.x+=sin(q)*aw.x*.13;transformed.z+=cos(q)*aw.x*.09;')};
  const TOPS=['#2b9aa6','#f2f2ee','#c2303a','#20242c','#3c6fb8','#e7b93c','#e2683c','#6a4c93','#4f9a58','#e88fb0'],SKIN=['#d9a47e','#8a5a3c','#f0c8a4','#b07a52'],HAIR=['#2a1d16','#5b3a22','#c9a36a','#8d8d8a','#c2303a','#1f3c6b'],LEG=['#2c3340','#5a6472','#c3b48f','#1d1f24','#7a8ea6'];
  const SAY=['WORK HARD!','DIG DEEP!','ALLEZ!\nALLEZ!','LÂCHE PAS!','STRONG\nALL DAY','YOU TRAINED\nFOR THIS','LEGS OF\nSTEEL','KEEP\nPUSHING!','LOOKING\nFAST!','ONE MORE\nHILL!','GO! GO! GO!','T’ES\nCAPABLE!','NO QUIT\nIN YOU','PEDAL NOW\nPIZZA LATER','ON Y VA!','THIS IS\nYOUR DAY','STAY\nTOUGH!','SMILE!\nYOU PAID\nFOR THIS'],
    HEY=['GO\n%!','ALLEZ\n%!','% IS\nON FIRE!','WE LOVE\nYOU %!','PUSH,\n%, PUSH!','% =\nMACHINE'],CARD=[['#fdfcf6','#14181c'],['#ffe45c','#14181c'],['#fdfcf6','#c2202c'],['#fdfcf6','#1c4fa0'],['#ff8fb4','#14181c'],['#a6ecc0','#14181c']];
  const mats=new Map(),plane=new T.PlaneGeometry(1.15,.8);
  function sign(t,c){const k=t+c;let m=mats.get(k);if(m)return m;if(mats.size>60)mats.clear();
    m=new T.MeshLambertMaterial({side:T.FrontSide,map:paint(368,256,(x,w,h)=>{x.fillStyle=CARD[c][0];x.fillRect(0,0,w,h);x.strokeStyle='rgba(0,0,0,.18)';x.lineWidth=5;x.strokeRect(3,3,w-6,h-6);const L=t.split('\n');let s=Math.min(118,(h-30)/L.length/1.02);const f=()=>x.font='900 '+s+'px "Arial Black","Roboto",Arial,sans-serif';f();while(s>22&&L.some(l=>x.measureText(l).width>w-34)){s-=3;f()}x.fillStyle=CARD[c][1];x.textAlign='center';x.textBaseline='middle';L.forEach((l,i)=>{x.save();x.translate(w/2,h/2+(i-(L.length-1)/2)*s*1.04);x.rotate((i%2?-1:1)*.018);x.fillText(l,0,4);x.restore()})})});
    m.emissive=new T.Color(.12,.12,.12);mats.set(k,m);return m}
  /* one bunch of people: [metres along, side, how many, over how many metres, signs, nearest they stand] */
  function make(i,[d,side,n,span,signs,edge]){setSeed(i*37+11);const G=new T.Group(),g=new Geo(),aw=[],g2=new Geo(),aw2=[],P0=FARM.pt(d,0),pts=[],hold=[];
    for(let k=0;k<n;k++){let e,o,t=0;do{e=d+rr(-.5,.5)*span;o=edge+(k%3===2?rr(.9,1.5):rr(0,.5));t++}while(t<12&&pts.some(p=>Math.hypot(p[0]-e,p[1]-o)<.62));pts.push([e,o]);
      const p=FARM.P3(e,o*side),kid=rr(0,1)<.16,s=kid?rr(.62,.78):rr(.92,1.06),h=k<signs,face=FARM.head(e)+(side>0?-Math.PI/2:Math.PI/2)+rr(-.35,.35),tn=h?4:rr(0,4)|0,ph=rr(0,6),cl=[C(LEG[rr(0,5)|0]),C(TOPS[rr(0,10)|0]),C(SKIN[rr(0,4)|0]),C(HAIR[rr(0,6)|0])];
      for(const[g1,a1,t0]of[[g,aw,FULL[tn]],[g2,aw2,LIGHT[tn]]]){g1.stamp(t0,p[0],p[1],p[2],s,s,face,cl);for(let v=0;v<t0.p.length/3;v++)a1.push(h?0:Math.max(0,t0.p[v*3+1]-1.45)*(Math.abs(t0.p[v*3])>.2?1.6:0),h?0:ph)}
      if(h){const mine=names.length&&(k+i)%2===0,x=names[(i+(k>>1))%Math.max(1,names.length)],t=mine?HEY[(i*5+k)%HEY.length].replace('%',x):SAY[(i*7+k*5)%SAY.length],c=(i+k*2)%CARD.length;
        // both faces carry the text, and the card is turned toward the riders coming from either way
        const q=new T.Group(),yaw=FARM.head(e);for(const b of[0,1]){const f=new T.Mesh(plane,sign(t,c));f.rotation.y=b?Math.PI:0;f.position.z=b?-.012:.012;f.castShadow=!b;q.add(f)}
        q.position.set(p[0],p[1]+2.02*s+.32,p[2]);q.userData={y:q.position.y,r:yaw+(side>0?.5:-.5),ph};q.rotation.y=q.userData.r;G.add(q);hold.push(q)}}
    const two0=g,two=[[g,aw],[g2,aw2]].map(([g,aw])=>{const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(g.p,3));b.setAttribute('color',new T.Float32BufferAttribute(g.c,3));b.setAttribute('aw',new T.Float32BufferAttribute(aw,2));b.computeVertexNormals();const m=new T.Mesh(b,mat);m.castShadow=m.receiveShadow=g===two0;m.userData.own=1;G.add(m);return m});
    G.userData={x:P0[0],z:P0[1],n,hold,two};scene.add(G);return G}
  const drop=G=>{scene.remove(G);G.traverse(o=>{if(o.userData.own)o.geometry.dispose()})};
  const list=()=>mode!=='off'&&FARM.on()&&MAP.scene.crowd||null;
  function clear(){groups.forEach(drop);groups.clear()}
  function step(dt,who){const L=list();if(!L){if(groups.size)clear();sound(0);return}
    const w=who.map(n=>String(n||'').trim().toUpperCase().slice(0,12)).filter(n=>n&&n!=='RIDER'),k=w.join('|');if(k!==stamp){stamp=k;names=w;clear()}
    time.value+=dt;const x=samp(R.x,st.d),z=samp(R.z,st.d);if(!L.places)L.places=L.map(c=>FARM.pt(c[0],0));let made=0,loud=0;
    for(let i=0;i<L.length;i++){const e=Math.hypot(L.places[i][0]-x,L.places[i][1]-z);let G=groups.get(i);if(e>560){if(G){drop(G);groups.delete(i)}continue}if(!G&&e<480&&(!made||e<140)){G=make(i,L[i]);groups.set(i,G);made=1}if(!G)continue;loud=Math.max(loud,(1-e/110)*Math.min(1,.45+L[i][2]/22));
      {const near=e<58,[a,b]=G.userData.two;a.visible=near;b.visible=!near;for(const q of G.userData.hold){q.visible=e<230;q.children[0].castShadow=near}}
      if(e<200)for(const q of G.userData.hold){const a=time.value*4+q.userData.ph;q.position.y=q.userData.y+.05*Math.abs(Math.sin(a));q.rotation.z=.07*Math.sin(a*.7);q.rotation.y=q.userData.r+.1*Math.sin(a*.45)}}
    sound(A_moving()?loud:0)}
  const A_moving=()=>st.v>.5;
  /* a murmur that swells into cheering, with cowbells */
  let ac=null,gain,out,next=0;function wake(){if(ac||mode!=='on')return;try{ac=new (window.AudioContext||window.webkitAudioContext)();out=ac.createGain();out.gain.value=.55;out.connect(ac.destination);gain=ac.createGain();gain.gain.value=0;gain.connect(out);
      const n=ac.sampleRate*4,b=ac.createBuffer(1,n,ac.sampleRate),x=b.getChannelData(0);for(let v=0;v<26;v++){const f=280+Math.random()*620,p=Math.random()*6,r=.6+Math.random()*1.3;for(let i=0;i<n;i++){const t=i/ac.sampleRate,e=Math.max(0,Math.sin(Math.PI*2*(Math.round(r*4)/4)*t+p));x[i]+=e*e*(Math.sin(Math.PI*2*Math.round(f*4)/4*t+3*Math.sin(Math.PI*2*5*t+p))+.5*Math.sin(Math.PI*4*Math.round(f*4)/4*t))*.03}}for(let i=0;i<n;i++)x[i]+=(Math.random()*2-1)*.05;
      const s=ac.createBufferSource(),q=ac.createBiquadFilter();s.buffer=b;s.loop=true;q.type='bandpass';q.frequency.value=950;q.Q.value=.45;s.connect(q);q.connect(gain);s.start()}catch(e){ac=null}}
  function bell(v){const t=ac.currentTime,g=ac.createGain();g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0008,t+.28);g.connect(out);const k=1+Math.random()*.12;for(const f of[560,845]){const o=ac.createOscillator();o.type='square';o.frequency.value=f*k;o.connect(g);o.start(t);o.stop(t+.3)}}
  function sound(l){if(!ac)return;if(ac.state==='suspended')ac.resume().catch(()=>{});l=mode==='on'?clamp(l,0,1):0;const t=ac.currentTime;gain.gain.setTargetAtTime(.75*l*l,t,.25);if(l>.12&&t>next){next=t+.14+Math.random()*(Math.random()<.25?1.2:.22);bell(.05*l*l)}}
  addEventListener('pointerdown',wake);addEventListener('keydown',wake);
  const sel=document.createElement('select');sel.id='crowd';sel.setAttribute('aria-label','Spectators');sel.innerHTML='<option value="on">Spectators: on</option><option value="quiet">Spectators: no sound</option><option value="off">Spectators: off</option>';sel.value=mode;sel.onchange=()=>{mode=sel.value;store.set('crowd',mode);if(mode==='on')wake();step(0,names)};
  const show=()=>{clear();sel.hidden=!(FARM.on()&&MAP.scene.crowd)};
  return{step,show,sel,groups};
})();
