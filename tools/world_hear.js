/* ---------- Who can be heard: everything that moves near the rider, on every ride, in one list for world_sound.js. Nothing is drawn or moved here.
   e: metres ahead of the rider, o: metres to the right, v: speed in m/s, r: from how far it is heard, turn: how fast its engine runs next to a truck's ---------- */
const HEAR=(()=>{
  const ENGINE={car:{turn:1.75},van:{turn:1.45},truck:{turn:.85,big:1},bus:{turn:1,big:1},moto:{turn:2.7},tractor:{turn:.6,big:1,r:80},boat:{turn:.42,r:45,soft:.5}};
  /* the names the vehicles have on the different rides */
  const KIND={sedan:'car',suv:'car',pickup:'car',coach:'bus',dump:'truck',box:'truck',rv:'van',caravan:'van',shuttle:'bus',bus:'bus',moto:'moto',van:'van',truck:'truck',tractor:'tractor',sloop:'boat',tour:'boat',t0:'van',t1:'van'};
  const engine=(a,name,e,o,v,x)=>{const k=KIND[name]||'car',q=ENGINE[k];return{a,k,car:true,r:90,...q,e,o,v,...x}};
  /* whoever goes on foot at a walk. A new ride's own people, horses and cars go in around() below, and then they sound like everyone else's */
  const walks=k=>k==='walk'||k==='walk2'||k==='pram';
  /* a place in the world, seen from the rider */
  function from(x,z){const p=bike.position,s=Math.sin(st.yaw||0),c=Math.cos(st.yaw||0),dx=x-p.x,dz=z-p.z;return[dx*s+dz*c,dz*s-dx*c]}
  function around(){const l=[],me=st.real??st.d,v=st.v||0,ride=FARM.ride();if(!R)return l;
    if(R.andes)return BOLIVIA.heard();
    {const T1=TRAFFIC.list();if(T1.length){const open=!R.rocky&&R.turn,d=open?FARM.outD(me):me,w=open&&FARM.isBack(me)?-1:1;for(const c of T1){const e=(c.d-d)*w,with1=c.dir===w;l.push(engine(c,c.k,e,(with1?c.o:-c.o)-ride,c.v))}}}
    if(HILLS.on()){for(const q of HILLS.list().cars){const e=q.d-me,o=q.o-ride;if(q.k==='bike')l.push({a:q,k:'race',bike:true,e,o,v:q.v,rel:Math.abs(q.v*q.dir-v)});else l.push(engine(q,q.k,e,o,q.v))}
      const t=HILLS.loco();if(t){const[e,o]=from(t.p[0],t.p[2]);l.push({a:t.a,k:'train',e,o,v:t.v})}}
    if(R.rocky){for(const b of ROCKIES.bikes())l.push({a:b,k:'race',bike:true,e:b.d-me,o:b.o*b.dir-ride,v:b.s||0,rel:Math.abs((b.s||0)*b.dir-v)});const t=ROCKIES.heard();if(t)l.push({a:t.a,k:'train',freight:true,e:t.d,o:0,v:t.v})}
    /* Central Park's own: carriage horses, pedicabs, people with their dogs, and the cabs on the streets when one comes close */
    if(PARK.on()){for(const b of PARK.buggies)if(b.G.visible)l.push({a:b,k:'horse',e:b.d-me,o:b.o-ride,v:b.v});
      for(const b of PARK.pedicabs)if(b.G.visible)l.push({a:b,k:'city',bike:true,e:b.d-me,o:b.o-ride,v:b.v,rel:Math.abs(b.v-v)});
      const W=PARK.walkers;for(const p of W.list||[]){const e=p.d-me;if(Math.abs(e)<40){l.push({a:p,k:'walk',walk:true,e,o:p.o-ride,v:p.v});l.push({a:p.pal,k:'dog',e,o:p.o-ride,v:p.v})}}
      for(const c of PARK.cabs){if(!c.m.visible)continue;const[e,o]=from(c.m.position.x,c.m.position.z);if(Math.hypot(e,o)<60)l.push(engine(c,'car',e,o,c.v,{r:55,soft:.6}))}}
    if(R.mex)l.push(...MEXICO.heard());if(R.palm)for(const c of PALM.heard())l.push(engine(c,'sedan',c.s-me,c.at-ride,c.v));
    if(WEEKEND.on()){const[s,w]=WEEKEND.mine();for(const p of WEEKEND.people()){const e=(p.s-s)*w;if(Math.abs(e)<40)l.push({a:p,k:p.k,walk:walks(p.k),bike:'road city kid tow'.includes(p.k),e,o:p.o*p.dir*w-ride,v:p.v,rel:Math.abs(p.v*p.dir*w-v)})}}
    if(COMPANY.on()){for(const p of COMPANY.list()){const e=p.d-me;if(Math.abs(e)<40)l.push({a:p,k:p.k,walk:walks(p.k),bike:!p.foot,e,o:p.o*p.dir-ride,v:p.v,rel:Math.abs(p.v*p.dir-v)})}}
    if(DUTCH.on()){for(const p of DUTCH.folk()){const e=p.d-me;if(Math.abs(e)<40)l.push({a:p,k:p.k,walk:!!p.walk||walks(p.k),bike:!p.walk&&p.k!=='angler',e,o:p.o*p.dir-ride,v:p.v,rel:Math.abs(p.v*p.dir-v)})}
      if(DUTCH.med())for(const q of DUTCH.cars())l.push(engine(q,q.k,q.d-me,q.o-ride,q.v,{r:q.k==='bus'?80:65}));}
    if(DUTCHLIFE.on()){for(const c of DUTCHLIFE.go()){if(c.type==='tram'||c.type==='train'){let n=from(c.x,c.z);for(const s of c.seg){const q=from(s[0],s[1]);if(Math.hypot(...q)<Math.hypot(...n))n=q}l.push({a:c,k:c.type,e:n[0],o:n[1],v:c.v})}
        else{const[e,o]=from(c.x,c.z);l.push(engine(c,c.type,e,o,c.v,c.k===3?{}:{r:55}))}} // the streets beside the path: only what comes close
      const g=DUTCHLIFE.guest();if(g)l.push(engine(g,g.k,g.d-me,-2,g.v,{r:70}));
      for(const s of DUTCHLIFE.slots().values())for(const c of s){const[e,o]=from(c.x,c.z);if(Math.abs(e)<45&&Math.abs(o)<45)l.push({a:c,k:c.kind,animal:true,e,o,v:0})}}
    if(R.dutch&&R.dutch.med)for(const k of['goats','sheep'])for(const c of R.dutch.med[k]||[]){if(Math.abs(c[0]-bike.position.x)>45||Math.abs(c[1]-bike.position.z)>45)continue;const[e,o]=from(c[0],c[1]);l.push({a:c,k,animal:true,e,o,v:0})}
    if(R.rocky){const b=ROCKIES.ravens();if(b)l.push({a:b,k:'raven',animal:true,e:from(b.x,b.z)[0],o:from(b.x,b.z)[1],v:0})}
    return l}
  return{around,from};
})();
