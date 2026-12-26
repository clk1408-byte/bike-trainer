/* ---------- Other people on the road where a ride had nobody else: cyclists, a runner and a walker now and then on the Champlain climb, a few cyclists
   on Frank Kenny Road, and the other racers at Tremblant. Only for the eyes: they give way and never slow the ride. Bodies come from world_weekend.js.
   flow: how many an hour pass a spot, each way. share: how many riders in every km, for a race. Where the numbers come from: credits/company.md ---------- */
const COMPANY=(()=>{
  const TAU=6.28318,AHEAD=420,BEHIND=160,W=WEEKEND.kit,rnd=(a,b)=>a+Math.random()*(b-a),of=l=>l[Math.random()*l.length|0];
  const SPEC={champlain:{road:[22,6.2,9],city:[6,4,5.6],run:[3,2.6,3.4],walk:[1.5,1.2,1.5]},'frank-kenny':{road:[4,6.8,9]},tremblant:{share:12}};
  const KIN={road:q=>W.cyclist(q,1,1,5),city:q=>W.cyclist(q,1,0,6),run:q=>W.walker(q,{run:1}),walk:q=>W.walker(q,{long:1,hat:1})},JERSEY=[5,6,8,9,13,14,7,4,0,11,12];
  let mode=store.get('company')||'on',group=null,bodies=null,list=[],last=null,cuts=null,mine=0,myCalls=0;
  const key=()=>APP.key().split('.')[0],spec=()=>R&&useMap&&SPEC[key()]||null,race=()=>!!(spec()||{}).share,on=()=>!!spec()&&mode!=='off'&&(race()||P!==S.winter);
  const edge=d=>(R.road&&!R.lane?6:SCAN.half(d))-.35;
  /* where the course turns back on itself: nobody who comes the other way may ride through such a place */
  const cut=(a,b)=>{if(!cuts||cuts.r!==R){cuts={r:R,l:[]};for(let d=15;d<R.len-15;d+=5){let q=hdg(d+10)-hdg(d-10);q-=Math.round(q/TAU)*TAU;if(Math.abs(q)>1.9)cuts.l.push(d)}}return cuts.l.some(c=>c>Math.min(a,b)-12&&c<Math.max(a,b)+12)};
  /* in the race somebody comes the other way only where the course uses the same road twice */
  const twice=d=>!race()||(R.back||[]).some(b=>d>b[0]&&d<b[1]||d<b[2]&&d>b[2]-(b[1]-b[0]));
  function add(k,d,dir,v){if(d<8||d>R.len-8||dir<0&&(cut(d,last)||!twice(d))||list.some(p=>p.dir===dir&&Math.abs(p.d-d)<3.5))return null;
    const foot=k==='run'||k==='walk',p={k,d,dir,v,top:v,foot,o0:foot?9:FARM.ride()+rnd(-.25,.55),run:rnd(0,TAU),spin:rnd(0,TAU),yaw:null,size:rnd(.94,1.06),pal:[of(JERSEY),of([0,0,15,1]),of([16,17,18,18,19]),foot?of([20,21,22,23]):of([4,0,5,6,9,3,13])]};p.o=Math.min(p.o0,edge(d));list.push(p);return p}
  function come(k,d,dir,v){const p=add(k,d,dir,v);if(p&&k==='road'&&!race()&&Math.random()<.3)for(let i=1,n=1+(Math.random()*2|0);i<=n;i++){const q=add(k,d-dir*i*4,dir,v);if(q)q.o0=p.o0}}
  const racer=()=>rnd(6.6,10.4);
  /* keep the road as busy as it should be. first: fill all of it at once */
  function arrive(dt,me,v0,first){const s=spec();if(s.share){for(const dir of[1,-1]){if(dir<0&&!twice(me))continue;const want=s.share*(AHEAD+BEHIND)/1000;let n=list.filter(p=>p.dir===dir).length,tries=first?20:Math.random()<dt*1.5?1:0;
        while(tries-->0&&n<want){const v=racer(),at=first?me+rnd(-BEHIND,AHEAD):dir<0||v<v0?me+AHEAD-5:me-BEHIND+5;if(first&&Math.abs(at-me)<18)continue;if(add('road',at,dir,v))n++}}return}
    for(const k in s){const[f,a,b]=s[k];for(const dir of[1,-1]){const v=rnd(a,b),n=f/3600/v;if(first){if(Math.random()<n*(AHEAD-40))come(k,me+rnd(40,AHEAD),dir,v)}else if(Math.random()<dt*n*Math.abs(dir<0?v+v0:v-v0))come(k,dir<0||v<v0?me+AHEAD-5:me-BEHIND+5,dir,v)}}}
  function make(){group=new T.Group();if(!bodies){bodies={};for(const k in KIN)bodies[k]=[1,0].map(q=>{const g=KIN[k](q).geo(),m=new T.InstancedMesh(g,W.mat,q?4:24);for(const n of['iPal','iRun']){const a=new T.InstancedBufferAttribute(new Float32Array((q?4:24)*4),4);a.setUsage(T.DynamicDrawUsage);g.setAttribute(n,a)}m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.userData.cost=g.attributes.position.count/3*(q?2:1);m.frustumCulled=false;m.castShadow=!!q;m.customDepthMaterial=W.shade;m.count=0;m.visible=false;return m})}
    for(const k in bodies)group.add(...bodies[k]);scene.add(group)}
  function clear(){list=[];last=null;mine=myCalls=0;if(group){scene.remove(group);group=null}}
  const mx=new T.Matrix4(),qt=new T.Quaternion(),eu=new T.Euler(0,0,0,'YXZ'),ps=new T.Vector3(),sc=new T.Vector3(),fw=new T.Vector3();
  function step(dt){if(!on()){if(group)clear();return}if(!group)make();dt=Math.min(dt||0,.1);const me=st.real??st.d,v0=st.v||0,first=last===null||Math.abs(me-last)>120;if(first)list=[];last=me;arrive(dt,me,v0,first);const my=APP.where().o;
    list=list.filter(p=>p.d-me<AHEAD+10&&p.d-me>-BEHIND-10&&p.d>4&&p.d<R.len-4&&(p.dir>0||twice(p.d)&&!cut(p.d,p.d)));
    for(const p of list){const e=p.d-me,lim=edge(p.d);let v=p.foot?p.top:clamp(p.top*(1-slope(p.d)*p.dir*6),2.4,14),o=Math.min(p.o0,lim);if(!p.foot)v=Math.min(v,bendMax(p.d));
      if(p.dir>0){ // whoever the rider catches keeps right; whoever catches the rider goes round on the left
        if(p.foot||p.v<v0?e>-4&&e<10+(v0-p.v)*4:e>=0&&e<6)o=Math.min(lim,Math.max(o,my+1.15));else if(e<0&&e>-16||e>=0&&e<9&&p.o<my)o=my-1.2;
        if(Math.abs(e)<4&&Math.abs(o-my)<.9)o=my-1.2}
      if(!p.foot)for(const r of list)if(r!==p&&r.dir===p.dir){const g=(r.d-p.d)*p.dir;if(g>0&&g<9&&Math.abs(r.o-p.o)<.75&&v>r.v){if(r.o>1.1)o=Math.min(o,r.o-1);else if(g<4)v=Math.min(v,r.v*.96)}}
      p.v+=clamp(v-p.v,-2.5*dt,.9*dt);p.d+=p.dir*p.v*dt;p.o+=clamp((o-p.o)*Math.min(1,dt*1.8),-1.2*dt,1.2*dt);p.run+=dt*(p.k==='walk'?p.v*4.5:p.k==='run'?p.v*2.05+2.8:slope(p.d)*p.dir<-.03?0:p.k==='city'?6.4:8.8);p.spin+=p.v*dt/.34}
    /* the nearest first, and only as many as there is room for in the picture */
    const i0=ren.info.render;let room=338000-(i0.triangles-mine),calls=250-(i0.calls-myCalls);mine=myCalls=0;cam.getWorldDirection(fw);const n={};for(const k in bodies)n[k]=[0,0];
    for(const p of[...list].sort((a,b)=>Math.abs(a.d-me)-Math.abs(b.d-me))){const h=hdg(p.d),w=[samp(R.x,p.d)-Math.cos(h)*p.o*p.dir,samp(R.z,p.d)+Math.sin(h)*p.o*p.dir];if(Math.abs(fw.y)<.9&&(w[0]-cam.position.x)*fw.x+(w[1]-cam.position.z)*fw.z<-4)continue;const B=bodies[p.k];let l=Math.hypot(w[0]-cam.position.x,w[1]-cam.position.z)<26&&n[p.k][0]<4&&room>B[0].userData.cost+4000?0:1;const m=B[l],i=n[p.k][l],c=l?1:2;if(i>=m.instanceMatrix.count||room<m.userData.cost||!i&&calls<c)continue;n[p.k][l]++;if(!i){calls-=c;myCalls+=c}room-=m.userData.cost;mine+=m.userData.cost;
      const yaw=h+(p.dir>0?0:Math.PI);if(p.yaw===null)p.yaw=yaw;let g=yaw-p.yaw;g-=Math.round(g/TAU)*TAU;p.yaw+=g*Math.min(1,dt*6);const bob=p.k==='run'?.05*Math.abs(Math.sin(p.run)):0;
      eu.set(p.foot?0:-Math.atan(slope(p.d))*p.dir,p.yaw,0);m.setMatrixAt(i,mx.compose(ps.set(w[0],samp(R.y,p.d)+SCAN.tilt(p.d,p.o*p.dir)+.015+bob,w[1]),qt.setFromEuler(eu),sc.set(p.size,p.size,p.size)));m.geometry.attributes.iPal.array.set(p.pal,i*4);m.geometry.attributes.iRun.array.set([p.run%TAU,p.spin%TAU,0,0],i*4)}
    for(const k in bodies)bodies[k].forEach((m,l)=>{m.count=n[k][l];m.visible=m.count>0;if(m.count){m.instanceMatrix.needsUpdate=true;m.geometry.attributes.iPal.needsUpdate=m.geometry.attributes.iRun.needsUpdate=true}})}
  const sel=document.createElement('select');sel.id='company';sel.setAttribute('aria-label','Other people on the road');sel.innerHTML='<option value="on">Others on the road: on</option><option value="off">Others on the road: off</option>';sel.value=mode;sel.onchange=()=>{mode=sel.value;store.set('company',mode)};
  const show=()=>{clear();sel.hidden=!spec()};
  return{step,show,clear,sel,on,list:()=>list,/* for the tests: somebody just ahead */call:e=>add('road',last+e,1,7),drawn:()=>mine};
})();
