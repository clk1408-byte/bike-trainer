/* ---------- Road ends: what lies behind the start line and beyond the finish. A course is only a line from start to finish, so its road and painted lines used to stop right behind the rider.
   A piece is a line in the ride's own metres (so it also serves a ride that is ridden the other way round):
   p: x,z,x,z,...   y: middle line: 'yy' double yellow, 'y' yellow, 'w' white dashes   e: white edge lines, so many metres from the middle   w: [half the road at the first point, at the last], only where no road is drawn there yet
   It changes nothing about the course itself: not its length, version or leaderboard. ---------- */
const ENDS=(()=>{
  const LIST={
    'champlain-scan.bin':[{p:[432.69,202.67,431.57,207.54,427.4,225.2,423.8,239.6],y:'y'}],
    'frank-kenny-scan.bin':[{p:[204.14,47.5,199.28,46.3,195.84,45.33,191.08,43.8],e:3.45,s:-1}],
    'tremblant-scan.bin':[{p:[479.64,30.09,474.7,29.32,445.3,23.4],y:'yy'}],
    'moraine-scan.bin':[{p:[473.75,432.42,484.1,441.9,491.5,447.8],w:[3.7,3.4],y:'yy',e:3.3},{p:[470,429.11,473.75,432.42],e:3.3}],
    'bolivia-scan.bin':[{p:[-15973.29,6779.7,-15972,6787,-15966.4,6803,-15960.4,6815.6,-15951,6830,-15938,6844,-15922,6856],w:[4.6,4.6],y:'w'},
      {p:[16168.7,-4621.2,16170.5,-4629,16173.5,-4640],w:[2.6,5],dirt:1}],
    'rushmore-scan.bin':[{p:[282.77,181.69,289.6,181.1],y:'yy'}],
    'pollenca-scan.bin':[{p:[442.52,220.18,427.5,217.7,412.04,214.91],y:'w'}]};
  const pieces=()=>R&&R.scan&&LIST[R.scan.split('/').pop()]||[];
  /* how high a road lies there: on the course's own height near its end, on the ground further on */
  /* the highest road the course itself draws over a spot (the way back may lie there), so paint is never under it; else the road as the ground has it */
  function top(x,z){let m=-1e9;const X=Math.floor(x/60),Z=Math.floor(z/60),CR=R.road?.018:0;for(let a=X-1;a<=X+1;a++)for(let b=Z-1;b<=Z+1;b++)for(const i of R.hash.get(a+','+b)||[]){if(i>=R.n-1)continue;const dx=R.x[i+1]-R.x[i],dz=R.z[i+1]-R.z[i],l=dx*dx+dz*dz||1,ex=x-R.x[i],ez=z-R.z[i],t=(ex*dx+ez*dz)/l,o=(ez*dx-ex*dz)/Math.sqrt(l);
      if(t>-.02&&t<1.02&&Math.abs(o)<6.5)m=Math.max(m,mix(R.y[i],R.y[i+1],t)+mix(R.bank[i],R.bank[i+1],t)*o-CR*Math.abs(o))}
    return Math.max(m,roadY(x,z)+.05)+.012} // and clear of a junction's paving at the start
  /* those that belong to the stretch of course from point a to point b: they come and go with it */
  const of=(a,b)=>pieces().filter(q=>{const d=i=>Math.hypot(R.x[i]-q.p[0],R.z[i]-q.p[1]),s=d(0)<d(R.n-1);return s?a===0:b>=R.n-1});
  /* rd, ln: where road and paint go. tar: the colour of the road */
  function draw(q,rd,ln,tar){const l=line(q.p,2.5),n=l.length-1,yel=C('#d9a02f'),wht=C('#e4e2da'),h=i=>q.w?mix(q.w[0],q.w[1],i/n):0;
      const lift=l.map((c,i)=>{if(!q.w)return top(c[0],c[1]);let m=-1e9;for(const o of[-1,-.5,0,.5,1])m=Math.max(m,top(c[0]+c[2]*h(i)*o,c[1]+c[3]*h(i)*o,.1));return m}),flat=lift.map((v,i)=>{if(!q.w)return v;let s=0,k=0;for(let j=Math.max(0,i-3);j<=Math.min(n,i+3);j++){s+=lift[j];k++}return mix(Math.max(v-.05,s/k),lift[0]-.04,Math.max(0,1-i/3))});
      const at=(i,o,y)=>{const c=l[i],x=c[0]+c[2]*o,z=c[1]+c[3]*o;return[x,(q.w?flat[i]:top(x,z))+y,z]};
      for(let i=0;i<n;i++){const strip=(g,o,w,y,c)=>g.quad(at(i,o-w,y),at(i,o+w,y),at(i+1,o+w,y),at(i+1,o-w,y),c,1);
        if(q.w)for(const s of[-1,1]){const a0=h(i)*s,a1=h(i+1)*s;rd.quad(at(i,0,0),at(i,a0,0),at(i+1,a1,0),at(i+1,0,0),tar,1);rd.quad(at(i,a0,0),at(i,a0+s*1.2,-.6),at(i+1,a1+s*1.2,-.6),at(i+1,a1,0),tar,.86)}
        if(q.y==='yy'){strip(ln,-.14,.055,.02,yel);strip(ln,.14,.055,.02,yel)}else if(q.y==='y')strip(ln,0,.06,.02,yel);else if(q.y==='w'&&i%4<2)strip(ln,0,.06,.02,wht);
        if(q.e)for(const s of q.s?[q.s]:[-1,1])strip(ln,q.e*s,.06,.02,wht)}}
  const add=(a,b,rd,ln,tar)=>{for(const q of of(a,b))draw(q,rd,ln,tar)};
  return{LIST,add,draw,of}})();
