/* ---------- Central Park: the buildings on Central Park West modelled one by one (and those of Central Park South, Fifth Avenue and a tall tower behind). Outline and height from the open map; windows,
   cornices, towers, roofs, doors and colours drawn after looking at photos and descriptions (none of them copied into the app).
   PARK_FRONTS(rows,paint): rows [name, height, x,z, x,z ...]; returns the meshes. ---------- */
const PARK_FRONTS=(rows,paint)=>{
  const TAU=6.28318,out=[];
  const TOWARD=[.9,.43]; // out of these fronts, towards the park
  for(const[name,H,...xy]of rows){
    const P=[],Col=[],Win=[],n=xy.length/2,ring=[];for(let i=0;i<n;i++)ring.push([xy[i*2],xy[i*2+1]]);
    const cx=ring.reduce((s,p)=>s+p[0],0)/n,cz=ring.reduce((s,p)=>s+p[1],0)/n,g0=SCAN.height(cx,cz)-.6,N=[0,0,0];
    const tri=(a,b,c,col,k,wa=N,wb=N,wc=N)=>{P.push(...a,...b,...c);const q=C(col);for(let i=0;i<3;i++)Col.push(q.r*k,q.g*k,q.b*k);Win.push(...wa,...wb,...wc)};
    const quad=(a,b,c,d,col,k=1)=>{tri(a,b,c,col,k);tri(a,c,d,col,k)};
    const shade=(a,b)=>.86+.2*Math.abs(b[1]-a[1])/(Math.hypot(b[0]-a[0],b[1]-a[1])||1);
    /* walls of an outline from y0 to y1: bays about `bay` wide, floors `fl` high; kind 3 square windows, 4 arched, 0 none */
    const walls=(q,y0,y1,col,bay,fl,kind=3)=>{for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]),m=len<bay*.6?0:Math.max(1,Math.round(len/bay)),k=m?kind:0,
      A=[a[0],g0+y0,a[1]],B=[b[0],g0+y0,b[1]],E=[b[0],g0+y1,b[1]],D=[a[0],g0+y1,a[1]],v0=0,v1=fl?(y1-y0)/fl:0,s=shade(a,b);
      tri(A,B,E,col,s,[0,v0,k],[m,v0,k],[m,v1,k]);tri(A,E,D,col,s,[0,v0,k],[m,v1,k],[0,v1,k])}};
    const lid=(q,y,col,k=.75)=>{for(const f of T.ShapeUtils.triangulateShape(q.map(p=>new T.Vector2(p[0],p[1])),[])){const[a,b,c]=f.map(i=>[q[i][0],g0+y,q[i][1]]);tri(a,b,c,col,k)}};
    /* a cornice or stone band standing out from the wall */
    const band=(q,y,h,col,d=.55)=>{for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length],ex=b[0]-a[0],ez=b[1]-a[1],l=Math.hypot(ex,ez);if(l<1.5)continue;const ox=ez/l*d,oz=-ex/l*d,
      p=(e,o,yy)=>[e[0]+ox*o,g0+yy,e[1]+oz*o];quad(p(a,1,y),p(b,1,y),p(b,1,y+h),p(a,1,y+h),col,shade(a,b)*1.05);quad(p(a,0,y),p(b,0,y),p(b,1,y),p(a,1,y),col,.6);quad(p(a,1,y+h),p(b,1,y+h),p(b,0,y+h),p(a,0,y+h),col,1.12)}};
    const shrink=(q,f)=>{const x=q.reduce((s,p)=>s+p[0],0)/q.length,z=q.reduce((s,p)=>s+p[1],0)/q.length;return q.map(p=>[x+(p[0]-x)*f,z+(p[1]-z)*f])};
    /* a sloped roof from one outline at y0 in to a smaller one at y1 */
    const slope=(q,f,y0,y1,col,cap=col)=>{const t=shrink(q,f);for(let i=0;i<q.length;i++){const j=(i+1)%q.length,s=shade(q[i],q[j]);quad([q[i][0],g0+y0,q[i][1]],[q[j][0],g0+y0,q[j][1]],[t[j][0],g0+y1,t[j][1]],[t[i][0],g0+y1,t[i][1]],col,s)}if(f>.01)lid(t,y1,cap,.9);return t};
    const poly=(x,z,r,m,turn=0)=>{const q=[];for(let i=0;i<m;i++){const a=i/m*TAU+turn;q.push([x+Math.cos(a)*r,z+Math.sin(a)*r])}return q};
    const post=(x,z,y0,y1,r,col,m=6,r1=r)=>{const a=poly(x,z,r,m),b=poly(x,z,r1,m);for(let i=0;i<m;i++){const j=(i+1)%m;quad([a[i][0],g0+y0,a[i][1]],[a[j][0],g0+y0,a[j][1]],[b[j][0],g0+y1,b[j][1]],[b[i][0],g0+y1,b[i][1]],col,.8+.3*i/m)}};
    /* the outline's own axes: l along the park front, s out towards the park */
    let l=[-TOWARD[1],TOWARD[0]];
    {let best=0;for(let i=0;i<n;i++){const a=ring[i],b=ring[(i+1)%n],ex=b[0]-a[0],ez=b[1]-a[1],len=Math.hypot(ex,ez);if(len>best&&Math.abs(ex*TOWARD[1]-ez*TOWARD[0])>len*.8){best=len;l=[ex/len,ez/len]}}}
    const s=[l[1],-l[0]];if(s[0]*TOWARD[0]+s[1]*TOWARD[1]<0){s[0]*=-1;s[1]*=-1}
    const U=ring.map(p=>(p[0]-cx)*l[0]+(p[1]-cz)*l[1]),V_=ring.map(p=>(p[0]-cx)*s[0]+(p[1]-cz)*s[1]),half=(Math.max(...U)-Math.min(...U))/2,mu=(Math.max(...U)+Math.min(...U))/2,front=Math.max(...V_);
    const at=(u,v)=>[cx+l[0]*(mu+u)+s[0]*v,cz+l[1]*(mu+u)+s[1]*v];
    const rect=(u,v,w,d)=>{const q=[at(u-w/2,v-d/2),at(u+w/2,v-d/2),at(u+w/2,v+d/2),at(u-w/2,v+d/2)];let A=0;q.forEach((p,i)=>{const t=q[(i+1)%4];A+=p[0]*t[1]-t[0]*p[1]});return A<0?q.reverse():q};
    /* a way in on the park front: a dark opening in a stone frame, with a canopy to the kerb */
    const door=(u,w,h,stone,canopy,v=front+.15)=>{const p=(du,v,y)=>{const q=at(u+du,v);return[q[0],g0+y,q[1]]};quad(p(-w/2-.8,v,0),p(w/2+.8,v,0),p(w/2+.8,v,h+1),p(-w/2-.8,v,h+1),stone,1.08);
      quad(p(-w/2,v+.06,0),p(w/2,v+.06,0),p(w/2,v+.06,h-w*.3),p(-w/2,v+.06,h-w*.3),'#26221f');for(let i=0;i<6;i++){const a=i/6*Math.PI,b=(i+1)/6*Math.PI;tri(p(0,v+.06,h-w*.3),p(Math.cos(a)*w/2,v+.06,h-w*.3+Math.sin(a)*w*.3),p(Math.cos(b)*w/2,v+.06,h-w*.3+Math.sin(b)*w*.3),'#26221f',1)}
      if(canopy){quad(p(-1.4,v,3.4),p(1.4,v,3.4),p(1.4,v+6,3.2),p(-1.4,v+6,3.2),canopy,1.1);for(const e of[-1.3,1.3]){const q=at(u+e,v+5.8);post(q[0],q[1],0,3.2,.07,'#b9a15c',4)}}};
    /* a block of floors: base storeys in stone, then brick, with bands where the building has them */
    const block=(q,o)=>{const b=o.base*o.fl;walls(q,0,b,o.stone,o.bay,o.fl);walls(q,b,o.h,o.wall,o.bay,o.fl);for(const k of o.bands||[])band(q,k*o.fl,.45,o.trim,.4);band(q,b,.6,o.trim,.6);band(q,o.h-.8,1.2,o.trim,.9);lid(q,o.h,'#8c857a')};

    if(name==='sanremo'){const o={fl:3.45,bay:3.3,base:3,stone:'#d9d0bd',wall:'#c3a477',trim:'#ded3bb'};
      block(ring,{...o,h:48,bands:[11]});const step=shrink(ring,.92);walls(step,48,58,o.wall,o.bay,o.fl);band(step,57.2,1,o.trim,.7);lid(step,58,'#8c857a');
      for(const k of[-1,1]){const u=k*half*.52,v=front-13,q=rect(u,v,17,17);walls(q,58,92,o.wall,3.3,o.fl);for(const y of[68,85])band(q,y,.6,o.trim);band(q,91,1.4,o.trim,1);lid(q,92,o.trim);
        const q2=rect(u,v,13,13);walls(q2,92,99,o.trim,3,o.fl,4);band(q2,98.4,.9,o.trim,.8);lid(q2,99,o.trim);
        const[x,z]=at(u,v);post(x,z,99,108,3,'#b7a27c',8);for(let i=0;i<10;i++){const a=i/10*TAU;post(x+Math.cos(a)*5,z+Math.sin(a)*5,99,108,.45,'#e3d9c2',4)}
        post(x,z,108,109.4,5.6,'#e3d9c2',12);post(x,z,109.4,114,3.4,'#cdbf9e',8,1.6);post(x,z,114,118,1.6,'#8fa999',8,.7);post(x,z,118,H+2,.3,'#c8a857',5,.04);
        for(const[du,dv]of[[-7.5,-7.5],[7.5,-7.5],[7.5,7.5],[-7.5,7.5]]){const p=at(u+du,v+dv);post(p[0],p[1],92,97,.8,o.trim,4,.05)}}
      for(const k of[-1,1])door(k*half*.52,3.4,5.5,o.stone,'#2f4a3c')}
    else if(name==='majestic'){const o={fl:3.3,bay:3.2,base:3,stone:'#cbbda2',wall:'#bd9a6c',trim:'#d5c8a9'};
      block(ring,{...o,h:62,bands:[]});
      for(const k of[-1,1]){const u=k*half*.5,v=front-14,w=18,q=rect(u,v,w,20);walls(q,62,96,o.wall,3,o.fl);lid(q,96,'#8c857a');const q2=rect(u,v,w-5,15);walls(q2,96,H-3,o.wall,3,o.fl);
        for(let i=0;i<5;i++){const du=(i-2)*w/5;const f=rect(u+du,v+10.4,.8,1.1);walls(f,40,99+(2-Math.abs(i-2))*2,o.trim,9,0,0);lid(f,99+(2-Math.abs(i-2))*2,o.trim)}
        const cap=rect(u,v,w-8,11);walls(cap,H-3,H+1,o.trim,3,0,0);lid(cap,H+1,o.trim);for(let i=0;i<4;i++){const f=rect(u+(i-1.5)*3,v,1,13);walls(f,H-3,H+2.5,o.wall,9,0,0);lid(f,H+2.5,o.trim)}}
      door(0,5,6,'#3a3733','#23211f')}
    else if(name==='dakota'){const stone='#b89b74',brick='#c2a172',trim='#d8c296',slate='#4c4845',copper='#6f8f7e',fl=4;
      walls(ring,0,8,stone,3.4,fl);walls(ring,8,28,brick,3.4,fl);band(ring,7.8,.7,trim,.6);band(ring,19.8,.6,trim,.7);band(ring,27.4,1.3,trim,1);
      const t=slope(ring,.8,28.6,38,slate);slope(t,.9,38,40,copper);band(t,37.8,.5,copper,.5);
      for(let i=0;i<n;i++){const a=ring[i],b=ring[(i+1)%n],ex=b[0]-a[0],ez=b[1]-a[1],len=Math.hypot(ex,ez);if(len<6)continue;const m=Math.max(1,Math.round(len/12)),dx=ex/len,dz=ez/len,ox=dz,oz=-dx;
        for(let k=0;k<m;k++){const t_=(k+.5)*len/m,w=len>14&&k%2===0?3.4:2.2,top=w>3?41:36,p=(e,y,o=.1)=>[a[0]+dx*(t_+e)+ox*o,g0+y,a[1]+dz*(t_+e)+oz*o],f=shade(a,b);
          tri(p(-w,28.6),p(w,28.6),p(w,top-w*1.5),brick,f,[0,0,3],[2,0,3],[2,(top-w*1.5-28.6)/fl,3]);tri(p(-w,28.6),p(w,top-w*1.5),p(-w,top-w*1.5),brick,f,[0,0,3],[2,(top-w*1.5-28.6)/fl,3],[0,(top-w*1.5-28.6)/fl,3]);
          tri(p(-w,top-w*1.5),p(w,top-w*1.5),p(0,top),brick,f);quad(p(-w,top-w*1.5,.3),p(0,top,.3),p(0,top,-5),p(-w,top-w*1.5,-2),slate,1.05);quad(p(0,top,.3),p(w,top-w*1.5,.3),p(w,top-w*1.5,-2),p(0,top,-5),slate,.9);
          const f0=p(0,top,0);post(f0[0],f0[2],top,top+2,.18,copper,4,.04)}}
      for(const[du,dv]of[[-1,1],[1,1],[-1,-1],[1,-1]]){let best=0,v=-1e9;ring.forEach((p,i)=>{const q=du*U[i]+dv*V_[i];if(q>v){v=q;best=i}});const[x,z]=ring[best];
        post(x,z,8,33,2.6,brick,8);post(x,z,32.4,33.4,3,trim,8);post(x,z,33.4,43,2.7,slate,8,.15);post(x,z,43,45.5,.15,copper,4,.03)}
      door(0,4.4,7,trim)}
    else if(name==='langham'){const o={fl:3.55,bay:3.2,base:3,stone:'#d6cbb4',wall:'#cbb690',trim:'#e0d6bd',h:39.5,bands:[5,9]};
      block(ring,o);const t=slope(ring,.9,39.5,45,'#5b625c','#77706a');band(t,45,.6,'#6f8f7e',.4);
      for(const k of[-.8,0,.8]){const q=rect(k*half,front-3.5,7,5);walls(q,39.5,46,o.wall,3,o.fl);slope(q,.2,46,50,'#5b625c')}door(0,3.6,5.5,o.stone,'#3d3a36')}
    else if(name==='kenilworth'){const o={fl:3.15,bay:3,base:2,stone:'#d9cfba',wall:'#9c4f3b',trim:'#ded4bd',h:36,bands:[3,8,10]};
      block(ring,o);for(const k of[-.75,0,.75]){const q=rect(k*half,front-.2,3.4,1.6);walls(q,6.3,31.5,'#d9cfba',1.7,o.fl);lid(q,31.5,o.trim)}
      const t=slope(ring,.86,36,42,'#4a4d4b','#77706a');band(t,41.8,.5,'#6f8f7e',.4);for(const k of[-.6,0,.6]){const q=rect(k*half,front-3,3.6,3.5);walls(q,36,41,o.trim,3,o.fl,4);slope(q,.1,41,44,'#4a4d4b')}door(0,3,5,o.stone,'#43302a')}
    else if(name==='church'){const stone='#c9c2b2',trim='#ddd7c8';walls(ring,0,17,stone,4.6,14,4);band(ring,16.4,.9,trim,.6);slope(ring,.12,17,28,'#6a6660');
      const q=rect(half-5,front-5,8,8);walls(q,0,30,stone,4,10,4);for(const y of[10,20,29.3])band(q,y,.7,trim,.5);walls(q,30,37,trim,4,7,4);lid(q,37,trim);for(const p of q){post(p[0],p[1],30,41,.9,stone,4);post(p[0],p[1],41,45.5,.9,trim,4,.03)}door(half-5,3,6,trim)}
    else if(name==='historical'){const st='#d3ccbe',trim='#e2dccd';walls(ring,0,6,'#c6beae',5,6);walls(ring,6,19,st,5,13,4);walls(ring,19,25,st,4,6);for(const[y,h,d]of[[5.6,.8,.7],[18.4,1.4,1.1],[24.4,1,.8]])band(ring,y,h,trim,d);lid(ring,25,'#8c857a');
      for(let i=0;i<8;i++){const u=(i-3.5)*3.6,[x,z]=at(u,front+.6);post(x,z,6,17.2,.55,trim,7,.48);const q=rect(u,front+.6,1.5,1.3);walls(q,17.2,18.4,trim,9,0,0)}
      door(0,4,7,trim)}
    else if(name==='beresford'){const o={fl:3.3,bay:3.2,base:3,stone:'#d8ceb9',wall:'#c4a87e',trim:'#e0d4b9'};
      block(ring,{...o,h:47,bands:[12]});const a=shrink(ring,.9);walls(a,47,56,o.wall,o.bay,o.fl);band(a,55,1.2,o.trim,.8);lid(a,56,'#8c857a');const b=shrink(ring,.74);walls(b,56,62,o.wall,o.bay,o.fl);band(b,61.3,.9,o.trim,.6);lid(b,62,'#8c857a');
      let V1=1e9;V_.forEach(v=>V1=Math.min(V1,v));for(const[u,v]of[[half-9,front-9],[-half+9,front-9],[-half+9,V1+9]]){const[x,z]=at(u,v),oc=(r)=>poly(x,z,r,8,TAU/16);
        walls(oc(8),56,74,o.wall,3,o.fl);band(oc(8),68,.6,o.trim);band(oc(8),73,1.5,o.trim,1);lid(oc(8),74,o.trim);walls(oc(5.6),74,81,o.trim,3,7,4);band(oc(5.6),80.3,1,o.trim,.8);
        slope(oc(5.6),.55,81,85,'#b9ad92');walls(oc(2.6),85,88,o.trim,2,3,4);slope(oc(3),.05,88,92,'#8fa999');post(x,z,92,95,.25,'#c8a857',4,.03);
        for(const p of oc(7.6))post(p[0],p[1],74,78,.6,o.trim,4,.05)}
      for(const k of[-.6,0,.6])door(k*half,3,5,o.stone,k===0?'#2f4a3c':null)}
    else if(name==='museum'){const pink='#b7988a',dark='#a8897c',trim='#d6cbbb';walls(ring,0,7,dark,4.2,7);walls(ring,7,23,pink,4.4,8,4);band(ring,6.6,.8,trim,.6);band(ring,22.2,1.5,trim,1.1);walls(ring,23.6,26.5,pink,4.4,3);band(ring,26,.8,trim,.6);slope(ring,.985,26.5,28,'#5f7d70','#8b847a');
      /* the front on Central Park West: a great arch between four columns, with wings, attic and steps */
      const v=front-4,q=rect(0,v,46,14);walls(q,0,8,trim,6,8,0);walls(q,8,30,'#cfc0ae',8,22,0);band(q,28.6,2,trim,1.4);lid(q,30,trim);const q2=rect(0,v,30,10);walls(q2,30,37,'#cfc0ae',9,7,0);band(q2,36,1.2,trim,.8);lid(q2,37,trim);
      door(0,11,24,trim,null,v+7.15);for(const u of[-15,-9,9,15]){const[x,z]=at(u,v+8.6);post(x,z,7,10,1.5,trim,8);post(x,z,10,27,1.2,trim,9,1.05);post(x,z,27,28.6,1.6,trim,8);post(x,z,28.6,33.6,.8,'#8f8577',6,.45)}
      for(let i=0;i<5;i++){const s_=rect(0,v+10+i*1.1,34-i,1.1);walls(s_,0,3-i*.6,'#b9b0a3',40,0,0);lid(s_,3-i*.6,'#cbc3b6',1)}
      for(const u of[-half+9,half-9]){const[x,z]=at(u,front-8);post(x,z,0,32,8,pink,10);post(x,z,31,32.4,8.8,trim,10);post(x,z,32.4,41,8.4,'#5f7d70',10,.6);post(x,z,41,44,.4,'#5f7d70',5,.05)}}
    /* a tall building that steps back as it goes up: each step [from, to, share of the outline, walls, bands] */
    else if(name==='century'){const o={fl:3.3,bay:3.2,base:2,stone:'#b9935f',wall:'#c2a478',trim:'#d9ccae'};block(ring,{...o,h:62,bands:[16]});
      for(const k of[-1,1]){const u=k*half*.5,v=front-13,q=rect(u,v,17,19);walls(q,62,94,o.wall,3,o.fl);band(q,93.4,.8,o.trim);lid(q,94,o.trim);const q2=rect(u,v,12,14);walls(q2,94,H-1,o.wall,3,o.fl);lid(q2,H-1,'#8c857a');
        for(let i=0;i<4;i++){const f=rect(u+(i-1.5)*3.6,v+9.8,.9,1);walls(f,44,97+(i%3?5:0),'#8a6444',9,0,0);lid(f,97+(i%3?5:0),o.trim)}const c=rect(u,v,7,9);walls(c,H-1,H+4,o.trim,2,0,0);lid(c,H+4,o.trim)}door(0,4.5,5.5,o.stone,'#2b2b2b')}
    else if(name==='eldorado'){const o={fl:3.3,bay:3.2,base:3,stone:'#cdbfa3',wall:'#b99868',trim:'#d6c7a6'};block(ring,{...o,h:50,bands:[]});const a=shrink(ring,.9);walls(a,50,57,o.wall,o.bay,o.fl);lid(a,57,'#8c857a');
      for(const k of[-1,1]){const u=k*half*.52,v=front-11,q=rect(u,v,15,16);walls(q,57,90,o.wall,3,o.fl);const q2=rect(u,v,12,13);walls(q2,90,98,o.wall,3,o.fl);lid(q,90,o.trim);const q3=rect(u,v,8,9);walls(q3,98,H,o.trim,2.6,4,4);lid(q2,98,o.trim);slope(q3,.3,H,H+7,'#8fa999');
        const[x,z]=at(u,v);post(x,z,H+7,H+13,.35,'#c8a857',5,.04);for(const p of q2){post(p[0],p[1],90,104,.7,o.trim,4,.15)}for(const du of[-5,0,5]){const f=rect(u+du,v+8.3,.8,.8);walls(f,30,93,'#8a6b48',9,0,0);lid(f,93,o.trim)}}
      for(const k of[-.18,0,.18])door(k*half,3,6,'#8a7350',null)}
    else if(name==='15cpw'){const o={fl:3.6,bay:3.6,base:2,stone:'#cfc6b2',wall:'#ded4bd',trim:'#ebe3cf'};block(ring,{...o,h:H*.62,bands:[]});
      for(const[f,y0,y1]of[[.86,H*.62,H*.8],[.7,H*.8,H*.93],[.45,H*.93,H]]){const q=shrink(ring,f);walls(q,y0,y1,o.wall,o.bay,o.fl);band(q,y1-.8,1,o.trim,.6);lid(q,y1,'#bdb6a6')}door(0,4,5,o.stone,'#3b3b36')}
    else if(name==='plaza'){const stone='#e4ded0',brick='#e9e4d8',trim='#f3efe4',roof='#5f8a73';walls(ring,0,11,stone,3.6,5.5,4);walls(ring,11,57,brick,3.3,3.6);for(const y of[10.6,21.6,46,56])band(ring,y,.8,trim,.8);
      const t=slope(ring,.82,57,70,roof);slope(t,.6,70,73,'#4f7462');band(t,69.8,.6,'#b7a35c',.5);
      for(const k of[-.66,-.22,.22,.66]){const q=rect(k*half,front-3,5,4);walls(q,57,64,brick,2.4,3.5,4);slope(q,.05,64,70,roof)}
      for(const[du,dv]of[[-1,1],[1,1],[-1,-1],[1,-1]]){let best=0,v=-1e9;ring.forEach((p,i)=>{const q=du*U[i]+dv*V_[i];if(q>v){v=q;best=i}});const[x,z]=ring[best];post(x,z,11,60,3.4,brick,9);post(x,z,59,60.6,3.9,trim,9);post(x,z,60.6,75,3.6,roof,9,.15)}
      door(0,6,8,stone,'#7a2f2a')}
    else if(name==='essex'){const o={fl:3.2,bay:2.9,base:3,stone:'#bfae8e',wall:'#b7946a',trim:'#d5c3a0'};block(ring,{...o,h:58,bands:[]});let q=ring;
      for(const[f,y0,y1]of[[.82,58,92],[.66,92,118],[.46,118,132],[.3,132,H]]){q=shrink(ring,f);walls(q,y0,y1,o.wall,o.bay,o.fl);band(q,y1-.8,1,o.trim,.5);lid(q,y1,'#8c857a')}door(0,4,6,o.stone,'#24322b')}
    else if(name==='hampshire'){const o={fl:3.3,bay:3,base:3,stone:'#d9d1bf',wall:'#e2dccd',trim:'#ece7da'};block(ring,{...o,h:62,bands:[]});
      for(const[f,y0,y1]of[[.8,62,92],[.62,92,110]]){const q=shrink(ring,f);walls(q,y0,y1,o.wall,o.bay,o.fl);band(q,y1-.8,1,o.trim,.5);lid(q,y1,'#8c857a')}
      const q=rect(0,0,half*1.15,18);walls(q,110,118,o.wall,3,o.fl);slope(q,.15,118,H,'#5f8a73');for(const k of[-1,1]){const c=rect(k*half*.5,0,3,6);walls(c,110,H+2,o.trim,9,0,0);lid(c,H+2,o.trim)}door(0,4,5.5,o.stone,'#2f4a3c')}
    else if(name==='sherry'){const o={fl:3.4,bay:2.8,base:3,stone:'#d4c9b2',wall:'#b28c66',trim:'#d8c8a8'};block(ring,{...o,h:78,bands:[17]});const q=rect(0,0,19,19);walls(q,78,128,o.wall,2.8,o.fl);band(q,127,1.4,o.trim,1.1);lid(q,128,o.trim);
      const q2=rect(0,0,14,14);walls(q2,128,140,o.trim,3,6,4);slope(q2,.18,140,H,'#6f9c87');for(const p of q){post(p[0],p[1],120,136,1,o.trim,6,.15)}const[x,z]=at(0,0);post(x,z,H,H+9,.5,'#c8a857',5,.04);door(0,3.5,5.5,o.stone,'#23302a')}
    else if(name==='pierre'){const o={fl:3.4,bay:3,base:3,stone:'#ded7c6',wall:'#c6ad88',trim:'#e4dac3'};block(ring,{...o,h:56,bands:[13]});const q=rect(0,0,22,20);walls(q,56,122,o.wall,3,o.fl);band(q,121,1.4,o.trim,1);
      walls(q,122,132,o.trim,4,10,4);band(q,131.4,1,o.trim,.8);slope(q,.35,132,H,'#5f8a73');for(const p of q)post(p[0],p[1],132,139,.9,o.trim,4,.05);door(0,3.5,5.5,o.stone,'#2b3a4a')}
    else if(name==='met'){const st='#d8d0be',trim='#e6dfce';walls(ring,0,5,'#c4bcab',5,5,0);walls(ring,5,19,st,6.5,14,4);walls(ring,19,24,st,5,5);for(const[y,h,d]of[[4.4,.8,.7],[18.4,1.5,1.2],[23.3,1,.7]])band(ring,y,h,trim,d);slope(ring,.985,24,25,'#8b857a');
      /* the great front on Fifth Avenue (here the park is behind it, so it stands on the far side) */
      let v0=1e9;V_.forEach(v=>v0=Math.min(v0,v));const v=v0+2,q=rect(0,v,54,12);walls(q,0,7,'#c4bcab',9,7,0);walls(q,7,26,st,13,18,4);band(q,25,2,trim,1.4);const q2=rect(0,v,46,9);walls(q2,27,31,st,9,4,0);lid(q2,31,trim);lid(q,27,trim);
      for(const u of[-24,-19,-9,-4.5,4.5,9,19,24]){const[x,z]=at(u,v-7.4);post(x,z,7,22.6,.9,trim,8,.75);post(x,z,22.6,24.6,1.2,trim,8)}for(let i=0;i<6;i++){const f=rect(0,v-9-i*1.3,44-i,1.3);walls(f,0,5-i*.8,'#bbb3a4',60,0,0);lid(f,5-i*.8,'#cfc8b8',1)}}
    else if(name==='jewish'){const st='#d6ceba',trim='#e6dfcc',roof='#545a5c';walls(ring,0,24,st,3.4,4.8,4);for(const y of[4.6,14.2,23])band(ring,y,.9,trim,.6);const t=slope(ring,.78,24,34,roof);band(t,33.8,.5,'#7d8a7c',.4);
      for(const k of[-.6,0,.6]){const q=rect(k*half,front-2,4.5,3);walls(q,24,30,st,2.2,3,4);slope(q,.05,30,35,roof);for(const p of q)post(p[0],p[1],24,33,.35,trim,4,.05)}door(0,3.4,5.5,trim)}
    else if(name==='cityny'){const brick='#9b4d3a',trim='#e9e4d6';walls(ring,0,5,'#d9d2c2',4,5,4);walls(ring,5,H-4,brick,3.6,4.5);band(ring,4.6,.8,trim,.6);band(ring,H-5,1.3,trim,.9);walls(ring,H-3.7,H-1,brick,3.6,2.7,0);band(ring,H-1.2,.9,trim,.5);lid(ring,H,'#77706a');
      for(const u of[-7,-4,-1.4,1.4,4,7]){const[x,z]=at(u,front+.6);post(x,z,5,H-5,.45,trim,7,.4)}door(0,3.4,6,trim)}
    else if(name==='432park'){const stone='#e6e3db',side=Math.sqrt(Math.abs(ring.reduce((t,p,i)=>{const q=ring[(i+1)%n];return t+p[0]*q[1]-q[0]*p[1]},0))/2),bay=side/6;
      for(let y=0;y<H-5;y+=56){const top=Math.min(H,y+56);walls(ring,y,top-4.7,stone,bay,4.7);walls(shrink(ring,.82),top-4.7,top,'#55534f',9,0,0);lid(ring,top-4.7,'#c9c6be')}lid(ring,H,'#c9c6be')}
    const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(P,3));G.setAttribute('color',new T.Float32BufferAttribute(Col,3));G.setAttribute('win',new T.Float32BufferAttribute(Win,3));G.computeVertexNormals();G.computeBoundingSphere();
    const m=new T.Mesh(G,paint);m.matrixAutoUpdate=false;m.name=name;out.push(m)}
  return out};
