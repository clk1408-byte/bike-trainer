/* ---------- Open farm roads: paved shoulders, standing crops, ditches, fences, signs and yards.
   Positions come from the route's own scene list (tools/frank_kenny_scene.py); everything is drawn here. ---------- */
const FARM=(()=>{
  const {paint,rr,cards,inst,KIND,M:LM,sphere,car,Land,groundM,wrap,setSeed,leafy}=LOOK.kit;
  const TAR=6,GRAV=7,OUT=11.8,LINE=3.45,SEC=250;
  let secs=new Map(),trees=new Map(),field=new Map(),scene0=null;
  const on=()=>!!(R&&R.road&&useMap&&MAP&&MAP.scene);
  /* the way back uses the same road: every place is measured in metres from the start on the way out */
  const leg=d=>{for(const b of R.back)if(d>b[0]&&d<=b[1])return b;return null},outD=d=>{if(R.ring&&d>R.ring[0])return d-R.len;const b=leg(d);return b?b[2]-(d-b[0]):d},isBack=d=>!!leg(d);
  const far=d=>R.turn&&d>R.turn[0]?d-R.turn[0]:0; // a little past the turning place, straight on
  let fix=null; // while set, places are measured from this spot instead of along the route
  const nrm=d=>{if(fix)return fix.n;if(R.ring&&d<0)d+=R.len;if(far(d)&&d<R.turn[1]+400)d=R.turn[0]-6;const a=clamp(d-4,0,R.len),b=clamp(d+4,0,R.len),x=samp(R.x,b)-samp(R.x,a),z=samp(R.z,b)-samp(R.z,a),l=Math.hypot(x,z)||1;return[-z/l,x/l]};
  const pt=(d,o)=>{const n=nrm(d);if(fix)return[fix.x+n[0]*o+n[1]*d,fix.z+n[1]*o-n[0]*d];if(R.ring&&d<0)return[samp(R.x,d+R.len)+n[0]*o,samp(R.z,d+R.len)+n[1]*o];const e=far(d);d-=e;return[samp(R.x,d)+n[0]*o+n[1]*e,samp(R.z,d)+n[1]*o-n[0]*e]};
  const head=d=>{const n=nrm(d);return Math.atan2(n[1],-n[0])}; // the way out points along (n1,-n0)
  const top=(d,o,x,z)=>{if(fix)return paveY(x,z);const a=Math.abs(o),y=samp(R.y,R.ring&&d<0?d+R.len:d);if(a<TAR)return y;const g=ground(x,z);return a<OUT?Math.max(y-.04-.72*Math.max(0,a-GRAV)/(OUT-GRAV),g):g};
  const P3=(d,o,h=0)=>{const q=pt(d,o);return[q[0],top(d,o,q[0],q[1])+h,q[1]]};
  const ride=()=>R&&R.lane||(R&&R.road?4.6:1.5); // on the shoulder where cars drive, in the lane where the road is closed

  /* ---- drawn textures ---- */
  const cornDraw=(solid)=>(x,w,h)=>{if(solid){const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#7c9048');g.addColorStop(.35,'#57733a');g.addColorStop(1,'#36481f');x.fillStyle=g;x.fillRect(0,0,w,h)}
      x.lineCap='round';const n=solid?26:9;for(let i=0;i<n;i++){const px=(i+.5+rr(-.3,.3))*w/n,H=h*rr(.8,.9),b=rr(-10,10),put=f=>{for(const e of solid?[-w,0,w]:[0]){x.save();x.translate(px+e,h);f();x.restore()}};
        put(()=>{x.strokeStyle=['#6d8a3b','#7c9446','#5f7c33'][i%3];x.lineWidth=6;x.beginPath();x.moveTo(0,0);x.lineTo(b,-H);x.stroke()});
        for(let k=0;k<9;k++){const y=-H*(.12+k*.095),s=k%2?1:-1,l=rr(50,88)*(solid?.9:1),up=rr(26,52),v=rr(.75,1.25)*(.72+k*.05),e=rr(.4,1);put(()=>{x.fillStyle=k<2?`rgb(${150*v|0},${128*v|0},${66*v|0})`:`rgb(${84*v|0},${126*v|0},${46*v|0})`;x.beginPath();x.moveTo(b*k/9,y);x.quadraticCurveTo(s*l*.45,y-up,s*l,y-up*.5+26*e);x.quadraticCurveTo(s*l*.45,y-up+13,b*k/9,y+9);x.fill()})}
        put(()=>{x.strokeStyle='#c9ab6a';x.lineWidth=2.6;for(let k=0;k<7;k++){x.beginPath();x.moveTo(b,-H+6);x.lineTo(b+rr(-17,17),-H-rr(18,46));x.stroke()}})}};
  const soyDraw=(x,w,h)=>{for(let i=0;i<520;i++){const px=rr(16,w-16),t=rr(0,1),e=Math.sin(Math.PI*px/w)*.5+.5,y=h-t*h*.88*e,v=rr(.6,1.2)*(.6+.5*t),s=rr(9,17);x.save();x.translate(px,y);x.rotate(rr(-.9,.9));x.fillStyle=`rgb(${70*v|0},${118*v|0},${46*v|0})`;x.beginPath();x.ellipse(0,0,s,s*.72,0,0,7);x.fill();x.restore()}};
  const reedDraw=(x,w,h)=>{x.lineCap='round';for(let i=0;i<190;i++){const px=rr(12,w-12),l=h*rr(.45,.96),b=rr(-26,26),v=rr(.7,1.25),g=x.createLinearGradient(0,h,0,h-l);g.addColorStop(0,`rgb(${96*v|0},${124*v|0},${52*v|0})`);g.addColorStop(.7,`rgb(${118*v|0},${142*v|0},${62*v|0})`);g.addColorStop(1,`rgb(${(i%3?142:182)*v|0},${(i%3?152:158)*v|0},${(i%3?76:90)*v|0})`);x.strokeStyle=g;x.lineWidth=rr(2,4);x.beginPath();x.moveTo(px,h);x.quadraticCurveTo(px,h-l*.6,px+b,h-l);x.stroke();if(i%14===0){x.strokeStyle='#8d6a45';x.lineWidth=6;x.beginPath();x.moveTo(px+b,h-l);x.lineTo(px+b*1.1,h-l+18);x.stroke()}}};
  const flowerDraw=(x,w,h)=>{x.lineCap='round';for(let i=0;i<34;i++){const px=rr(16,w-16),l=h*rr(.5,.93),b=rr(-14,14);x.strokeStyle='#7f9a4a';x.lineWidth=2.4;x.beginPath();x.moveTo(px,h);x.lineTo(px+b,h-l);x.stroke();for(let k=0;k<16;k++){const t=k/16;x.fillStyle=k%3?'#ffffff':'#e2e2e2';x.beginPath();x.arc(px+b*(1-t*.35)+rr(-6,6)*(.4+t),h-l+t*l*.42,rr(2.5,5),0,7);x.fill()}}};
  const T1=(w,h,f,rep)=>paint(w,h,f,rep),cornM=leafy(T1(512,512,cornDraw(0)),.018),soyM=leafy(T1(256,256,soyDraw),.02),reedM=leafy(T1(256,256,reedDraw),.05),flowM=leafy(T1(256,256,flowerDraw),.05);
  const wallM=new T.MeshLambertMaterial({map:T1(1024,512,cornDraw(1),true),vertexColors:true,side:T.DoubleSide});
  const clump=cards([0,1,2].map(i=>({o:[0,.5,0],a:[Math.cos(i*1.05)*.5,0,Math.sin(i*1.05)*.5],b:[0,.5,0],c:[0,-3,0],k:1}))),cross=cards([0,1].map(i=>({o:[0,.5,0],a:[Math.cos(i*1.57)*.5,0,Math.sin(i*1.57)*.5],b:[0,.5,0],c:[0,-3,0],k:1})));
  const CROP={corn:{h:2.25,top:['#a99b55','#c0a458'],g:['#6e8a3a','#a08a4a'],m:cornM,cw:2.3,ch:2.6,s:1.15},soy:{h:.62,top:['#4f7a35','#a58a3e'],g:['#4f7a35','#9a8240'],m:soyM,cw:1.5,ch:.85,s:.95},
    grain:{h:.75,top:['#c9ab5e','#c9ab5e'],g:['#bfa35a','#b79a55'],m:null,cw:1.3,ch:.95,s:1.05},hay:{h:0,g:['#86ad48','#93a64c']},cut:{h:0,g:['#b8a562','#b5a060']},brown:{h:0,g:['#84684c','#7a6048'],row:1},dry:{h:0,g:['#aca35c','#b39a58']}};
  const sea=()=>P===S.autumn?1:0;

  /* ---- setup: which crop covers which ground cell, and where the listed trees stand ---- */
  function setup(){secs.forEach(drop);secs=new Map();trees=new Map();field=new Map();scene0=null;if(!on())return;scene0=MAP.scene;setSeed(41);
    for(const[a,b,s,c,o1]of scene0.crops)for(let d=a;d<b;d+=6)for(let o=9;o<(o1||230);o+=6){const q=pt(d,o*s),k=Math.floor(q[0]/Q)+','+Math.floor(q[1]/Q);if(!field.has(k))field.set(k,c)}
    const add=(d,o,k,h,ci,w)=>{const q=pt(d,o);if(nearRoad(q[0],q[1],k===5?1:2.2)||land(q[0],q[1]).d<(k===5?8:9))return;for(const b of near2(q[0],q[1]))if(Math.hypot(b.m[0]-q[0],b.m[1]-q[1])<(k===5?5:8))return;push(trees,Math.floor(q[0]/CH)+','+Math.floor(q[1]/CH),{x:q[0],z:q[1],k,h,ci,w})};
    const mixK=(ks)=>ks[rr(0,ks.length)|0];
    for(const t of scene0.trees){if(t[0]==='t')add(t[1],t[2],t[3],t[4],t[5]);else if(t[0]==='row')for(let d=t[1];d<=t[2];d+=t[6]*rr(.85,1.15))add(d,t[3]+rr(-1,1)*(t[7]??.6),t[4],t[5]*rr(.82,1.12),t[8]);
      else if(t[0]==='grove'){const[,a,b,o0,o1,ks,h,n]=t,A=(b-a)*Math.abs(o1-o0)/100*n;for(let i=0;i<A;i++)add(rr(a,b),rr(o0,o1),mixK(ks),h*rr(.7,1.15));for(let d=a;d<b;d+=2.2)for(const o of[o0,o0+Math.sign(o1-o0)*3])add(d+rr(-1,1),o+rr(-1.2,1.2),5,rr(1.6,3.2))}}}
  const near2=(x,z)=>{const o=[],a=Math.floor(x/CH),b=Math.floor(z/CH);for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){const c=MAP.ch.get(i+','+j);if(c)o.push(...c.build)}return o};
  const cellCol=(x,z)=>{if(!on())return null;const c=CROP[field.get(Math.floor(x/Q)+','+Math.floor(z/Q))];return c?[C(P===S.winter?'#eef2f6':c.g[sea()]),c.row||c===CROP.soy?1:0]:null};
  function plantTrees(ci,cj,TR){if(!on())return;const snow=P===S.winter;for(const t of trees.get(ci+','+cj)||[]){const q=h2(t.x*7|0,t.z*7|0),dark=t.k===3||t.k===7,keep=PLACES.keep(t.x,t.z)===1,k=snow&&(t.k<3||t.k===6||t.k===5)?4:t.k,h=t.h;if(keep)continue;
      TR.push({k,x:t.x,y:ground(t.x,t.z)-.15,z:t.z,w:(t.w||(t.k===5?1.05:t.k===7?.9:t.k===3?1.15:1.08))*h*(k===5?1.1:1),h:h*(k===5?1.25:1),r:q*6.3,c:t.ci?C(t.ci):dark?C(q<.5?P.fir:P===S.winter?P.fir:'#4d6a3c'):k===4?C('#8d8079'):C(P.leaf[(q*97|0)%5]),q})}}

  /* ---- crops with height: a block with leafy walls and a field-coloured top, and single plants at its edge ---- */
  const BAND=[12.4,17,25,38,60,95,150];
  const blocked=(x,z)=>{const k=MAP.cls(x,z);if(k===2||k===3||k===6||k===7||k===8||k===12||k===14)return true;if(nearRoad(x,z,4))return true;for(const b of near2(x,z))if(Math.hypot(b.m[0]-x,b.m[1]-z)<24)return true;return carve(x,z)>.35};
  function crops(G,s0,s1){if(P===S.winter)return;const st=5,land0=new Land(),wp=[],wu=[],wc=[],wn=[],nearL={},farL={};let any=false;const memo=new Map();
    const crop=(d,s)=>{for(const c of scene0.crops)if(d>=c[0]&&d<c[1]&&c[2]===s)return c;return null};
    const has=(i,b,s)=>{const k=i*20+b*2+(s>0?1:0);if(memo.has(k))return memo.get(k);const d=(i+.5)*st,c=crop(d,s);let v=null;if(b>=0&&b<BAND.length-1&&c&&CROP[c[3]].h&&BAND[b+1]<=(c[4]||999)){const o=(BAND[b]+BAND[b+1])/2*s,q=pt(d,o);v=blocked(q[0],q[1])||land(q[0],q[1]).d<10.5?null:CROP[c[3]]}memo.set(k,v);return v};
    const wall=(a,b,h,c)=>{const l=Math.hypot(a[0]-b[0],a[2]-b[2])/4.6,k=(c===CROP.corn?C(sea()?'#e6c98a':'#ffffff'):C(c.g[sea()])).clone().multiplyScalar(c===CROP.corn?sea()?3.4:2:3.4),v=c===CROP.corn?.88:.35;for(const[p,u,w]of[[a,0,0],[b,l,0],[b,l,1],[a,0,0],[b,l,1],[a,0,1]]){wp.push(p[0],p[1]+w*h-.05,p[2]);wu.push(u+a[0]*.21,c===CROP.corn?w*v:.55+w*v*.8);wc.push(k.r,k.g,k.b);wn.push(0,1,0)}};
    for(let i=Math.ceil(s0/st);i<Math.floor(s1/st);i++)for(const s of[-1,1])for(let b=0;b<BAND.length-1;b++){const c=has(i,b,s);if(!c)continue;any=true;const d=i*st,g=(d,o)=>{const q=pt(d,o*s);return[q[0],ground(q[0],q[1]),q[1]]},A=g(d,BAND[b]),B=g(d+st,BAND[b]),D=g(d+st,BAND[b+1]),E=g(d,BAND[b+1]),up=p=>[p[0],p[1]+c.h*.9,p[2]];
      land0.k=c===CROP.soy?-1:0;land0.quad(up(A),up(E),up(D),up(B),C(c.top[sea()]),.94+.12*h2(i,b));
      if(!has(i,b-1,s))wall(A,B,c.h,c);if(!has(i-1,b,s))wall(A,E,c.h,c);if(!has(i+1,b,s))wall(B,D,c.h,c);
      const key=c===CROP.corn?'corn':c===CROP.soy?'soy':'grain',N=nearL[key]||(nearL[key]=[]),F=farL[key]||(farL[key]=[]);
      const put=(l,dd,o,k=1)=>{const p=g(dd,o);l.push({x:p[0],y:p[1]-.08,z:p[2],w:c.cw*rr(.85,1.2)*k,h:c.ch*rr(.86,1.08),r:rr(0,6.3),c:tintOf(key,rr(0,1))})};
      if(b<2)for(let o=BAND[b]-(b?0:.3);o<BAND[b+1];o+=b?2.6:c===CROP.corn?1.3:1.05)for(let t=0;t<st;t+=c.s)put(N,d+t+rr(-.3,.3),o+rr(-.25,.25));
      if(b===0)for(let t=0;t<st;t+=2.5)put(F,d+t,BAND[0]+rr(-.2,.4),1.5);
      for(const[e,dd]of[[has(i-1,b,s),d+.2],[has(i+1,b,s),d+st-.2]])if(!e&&b>=0&&b<4)for(let o=BAND[b];o<BAND[b+1];o+=1.2)put(N,dd,o)}
    if(!any)return;G.add(land0.mesh(groundM));const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(wp,3));g.setAttribute('uv',new T.Float32BufferAttribute(wu,2));g.setAttribute('color',new T.Float32BufferAttribute(wc,3));g.setAttribute('normal',new T.Float32BufferAttribute(wn,3));const w=new T.Mesh(g,wallM);w.receiveShadow=true;G.add(w);
    const ball=sphere(G.userData.x,samp(R.y,(s0+s1)/2),G.userData.z,280),N=new T.Group(),F=new T.Group();for(const[L,H]of[[nearL,N],[farL,F]])for(const k in L)if(L[k].length)H.add(inst(clump,CROP[k].m||LM.tuft,L[k],ball));G.userData.near=N;G.userData.far=F;G.add(N,F)}
  const tint=new T.Color();const tintOf=(k,q)=>k==='grain'?tint.set('#e6c878').convertSRGBToLinear().multiplyScalar(.9+.4*q).clone():sea()?tint.setRGB(1.5+.3*q,1.12,.62).clone():tint.setRGB(.92+.3*q,.95+.2*q,.9).clone();

  /* ---- signs ---- */
  const tri=(x,w,c)=>{x.fillStyle='#17181a';x.beginPath();x.moveTo(128,2);x.lineTo(254,128);x.lineTo(128,254);x.lineTo(2,128);x.fill();x.fillStyle=c||'#f3b61f';x.beginPath();x.moveTo(128,12);x.lineTo(244,128);x.lineTo(128,244);x.lineTo(12,128);x.fill();x.fillStyle=x.strokeStyle='#17181a'};
  const oct=(x,X,Y,r)=>{x.beginPath();for(let i=0;i<8;i++){const a=(i+.5)*Math.PI/4;x.lineTo(X+Math.cos(a)*r,Y+Math.sin(a)*r)}x.closePath();x.fill()};
  const text=(x,t,X,Y,s,c)=>{x.fillStyle=c;x.font='800 '+s+'px Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(t,X,Y)};
  const green=(rows)=>(x,w,h)=>{x.fillStyle='#fff';x.fillRect(0,0,w,h);x.fillStyle='#0c5b41';x.fillRect(6,6,w-12,h-12);rows.forEach(([t,k,a],i)=>{const Y=(i+.5)*h/rows.length;x.fillStyle='#fff';x.font='700 58px Arial,sans-serif';x.textBaseline='middle';x.fillText(t,a==='l'?120:34,Y);x.textAlign='right';x.fillText(k,w-(a==='l'?34:120),Y);x.textAlign='left';x.save();x.translate(a==='l'?64:w-62,Y);if(a==='l')x.rotate(-1.57);else if(a==='r')x.rotate(1.57);x.beginPath();x.moveTo(0,-32);x.lineTo(28,2);x.lineTo(9,2);x.lineTo(9,32);x.lineTo(-9,32);x.lineTo(-9,2);x.lineTo(-28,2);x.fill();x.restore()})};
  const route117=t=>(x,w,h)=>{x.fillStyle='#0c5b41';x.fillRect(0,0,w,h);x.fillStyle='#fff';x.beginPath();x.moveTo(24,84);x.lineTo(176,84);x.lineTo(176,176);x.quadraticCurveTo(170,236,100,262);x.quadraticCurveTo(30,236,24,176);x.fill();text(x,'117',100,166,78,'#0c5b41');text(x,t,100,42,44,'#fff')};
  /* [canvas w, h, size in metres, centre height, draw] */
  const SG={stop:[256,256,.9,2.5,(x,w)=>{x.fillStyle='#fff';oct(x,128,128,136);x.fillStyle='#c0141c';oct(x,128,128,127);text(x,'STOP',128,132,78,'#fff')}],
    allway:[256,128,.6,1.82,(x,w,h)=>{x.fillStyle='#c0141c';x.fillRect(0,0,w,h);x.strokeStyle='#fff';x.lineWidth=5;x.strokeRect(6,6,w-12,h-12);text(x,'ALL WAY',128,40,40,'#fff');text(x,'TOUS SENS',128,90,38,'#fff')}],
    stopahead:[256,256,1.05,2.4,x=>{tri(x);x.fillStyle='#fff';oct(x,128,150,46);x.fillStyle='#c0141c';oct(x,128,150,40);x.fillStyle='#17181a';x.beginPath();x.moveTo(128,38);x.lineTo(156,74);x.lineTo(137,74);x.lineTo(137,98);x.lineTo(119,98);x.lineTo(119,74);x.lineTo(100,74);x.fill()}],
    train:[256,256,1.05,2.4,x=>{tri(x);x.fillRect(96,92,58,62);x.fillRect(100,160,50,8);x.fillStyle='#f3b61f';x.fillRect(106,102,38,22);x.fillStyle='#17181a';x.fillRect(66,176,124,9);x.lineWidth=9;x.beginPath();x.moveTo(170,176);x.lineTo(170,82);x.stroke();x.beginPath();x.moveTo(170,130);x.lineTo(206,112);x.stroke()}],
    track:[256,256,1.05,2.4,x=>{tri(x);x.lineWidth=13;x.beginPath();x.moveTo(128,48);x.lineTo(128,208);x.stroke();x.lineWidth=7;for(const o of[-9,9]){x.beginPath();x.moveTo(66,150+o);x.lineTo(190,106+o);x.stroke()}for(let i=0;i<6;i++){x.beginPath();x.moveTo(76+i*21,128-i*7.4);x.lineTo(80+i*21,166-i*7.4);x.stroke()}}],
    curve:[256,256,1.05,2.5,x=>{tri(x);x.lineWidth=20;x.beginPath();x.moveTo(146,196);x.lineTo(146,146);x.quadraticCurveTo(144,120,112,100);x.stroke();x.beginPath();x.moveTo(82,82);x.lineTo(132,78);x.lineTo(102,124);x.fill()}],
    k70:[160,128,.5,1.78,(x,w,h)=>{x.fillStyle='#17181a';x.fillRect(0,0,w,h);x.fillStyle='#f3b61f';x.fillRect(5,5,w-10,h-10);text(x,'70',80,46,66,'#17181a');text(x,'km/h',80,100,34,'#17181a')}],
    trail:[256,256,1.05,2.4,x=>{tri(x);x.lineWidth=8;for(const X of[92,150]){x.beginPath();x.arc(X,152,23,0,7);x.stroke()}x.beginPath();x.moveTo(92,152);x.lineTo(112,118);x.lineTo(142,118);x.lineTo(150,152);x.moveTo(112,118);x.lineTo(124,150);x.lineTo(142,118);x.stroke();x.beginPath();x.arc(128,78,12,0,7);x.fill();x.beginPath();x.moveTo(126,92);x.lineTo(112,116);x.moveTo(126,94);x.lineTo(144,112);x.stroke()}],
    cross:[256,96,.75,1.7,(x,w,h)=>{x.fillStyle='#17181a';x.fillRect(0,0,w,h);x.fillStyle='#f3b61f';x.fillRect(5,5,w-10,h-10);text(x,'CROSSING',128,50,42,'#17181a')}],
    v80:[160,200,.6,2.2,(x,w,h)=>{x.fillStyle='#17181a';x.fillRect(0,0,w,h);x.fillStyle='#fff';x.fillRect(5,5,w-10,h-10);text(x,'MAXIMUM',80,32,26,'#17181a');text(x,'80',80,98,88,'#17181a');text(x,'km/h',80,166,36,'#17181a')}],
    notruck:[256,160,.95,2.3,(x,w,h)=>{x.fillStyle='#fff';x.fillRect(0,0,w,h);for(const[X,c]of[[70,'#c0141c'],[186,'#1b7f4a']]){x.strokeStyle=c;x.lineWidth=11;x.beginPath();x.arc(X,62,44,0,7);x.stroke();x.fillStyle='#17181a';x.fillRect(X-26,50,34,20);x.fillRect(X+10,56,14,14);if(X<100){x.lineWidth=9;x.beginPath();x.moveTo(X-30,94);x.lineTo(X+30,30);x.stroke()}}text(x,'↰     ↱',128,134,38,'#17181a')}],
    detour:[160,320,.62,2.2,(x,w,h)=>{x.fillStyle='#17181a';x.fillRect(0,0,w,h);x.fillStyle='#ee9a1e';x.fillRect(5,5,w-10,h-10);x.fillStyle='#17181a';x.beginPath();x.arc(80,58,44,0,7);x.fill();text(x,'EDR',80,60,40,'#ee9a1e');text(x,'EAST',80,150,46,'#17181a');text(x,'↗',80,216,70,'#17181a');text(x,'EST',80,286,46,'#17181a')}],
    dest:[640,220,2.6,2.1,green([['Navan','1 km','u'],['Vars','10 km','l']])],
    right:[160,200,.6,1.5,(x,w,h)=>{x.fillStyle='#17181a';x.fillRect(0,0,w,h);x.fillStyle='#fff';x.fillRect(5,5,w-10,h-10);x.strokeStyle='#17181a';x.lineWidth=16;x.beginPath();x.moveTo(60,40);x.lineTo(60,84);x.quadraticCurveTo(64,110,104,140);x.stroke();x.fillStyle='#17181a';x.beginPath();x.moveTo(128,162);x.lineTo(78,150);x.lineTo(114,112);x.fill()}],
    hazard:[96,256,.3,.95,(x,w,h)=>{x.fillStyle='#f3a21f';x.fillRect(0,0,w,h);x.strokeStyle='#17181a';x.lineWidth=26;for(let i=-2;i<7;i++){x.beginPath();x.moveTo(-10,i*56+66);x.lineTo(w+10,i*56);x.stroke()}}],
    chev:[128,256,.46,1.35,(x,w,h)=>{x.fillStyle='#f3b61f';x.fillRect(0,0,w,h);x.strokeStyle='#17181a';x.lineWidth=25;for(let i=0;i<6;i++){x.beginPath();x.moveTo(-6,i*52+40);x.lineTo(64,i*52-8);x.lineTo(w+6,i*52+40);x.stroke()}}],
    chevr:[320,128,1.7,1.75,(x,w,h)=>{x.fillStyle='#17181a';x.fillRect(0,0,w,h);x.strokeStyle='#fff';x.lineWidth=26;for(const a of[40,130,220]){x.beginPath();x.moveTo(a,16);x.lineTo(a+48,64);x.lineTo(a,112);x.stroke()}}],
    keepr:[160,200,.62,2.35,(x,w,h)=>{x.fillStyle='#17181a';x.fillRect(0,0,w,h);x.fillStyle='#fff';x.fillRect(5,5,w-10,h-10);x.fillStyle='#17181a';x.beginPath();x.moveTo(24,38);x.lineTo(78,38);x.lineTo(78,84);x.quadraticCurveTo(76,112,51,124);x.quadraticCurveTo(26,112,24,84);x.fill();x.strokeStyle='#17181a';x.lineWidth=14;x.beginPath();x.moveTo(66,178);x.quadraticCurveTo(70,140,98,122);x.quadraticCurveTo(120,106,120,62);x.stroke();x.beginPath();x.moveTo(98,66);x.lineTo(120,26);x.lineTo(142,66);x.fill()}],
    ped:[160,200,.6,2.3,(x,w,h)=>{x.fillStyle='#17181a';x.fillRect(0,0,w,h);x.fillStyle='#fff';x.fillRect(5,5,w-10,h-10);x.strokeStyle=x.fillStyle='#17181a';x.lineCap='round';x.beginPath();x.arc(84,40,14,0,7);x.fill();x.lineWidth=17;x.beginPath();x.moveTo(82,66);x.lineTo(78,112);x.stroke();x.lineWidth=12;x.beginPath();x.moveTo(78,112);x.lineTo(104,140);x.lineTo(108,172);x.moveTo(78,112);x.lineTo(68,144);x.lineTo(46,170);x.moveTo(82,70);x.lineTo(54,92);x.lineTo(50,112);x.moveTo(84,70);x.lineTo(104,94);x.lineTo(120,98);x.stroke()}],
    yield:[256,230,.85,2.2,(x,w,h)=>{x.lineJoin='round';x.fillStyle='#fff';x.strokeStyle='#c4161c';x.lineWidth=34;x.beginPath();x.moveTo(24,24);x.lineTo(232,24);x.lineTo(128,204);x.closePath();x.fill();x.stroke()}],
    objm:[96,256,.32,1.45,(x,w,h)=>{x.fillStyle='#ef8a1f';x.fillRect(0,0,w,h);x.strokeStyle='#17181a';x.lineWidth=26;for(let i=-2;i<7;i++){x.beginPath();x.moveTo(-10,i*56);x.lineTo(w+10,i*56+76);x.stroke()}}],
    seed:[128,96,.55,.75,(x,w,h)=>{x.fillStyle='#fff';x.fillRect(0,0,w,h);x.fillStyle='#c3352c';x.fillRect(0,0,w,36);x.fillStyle='#8b8b8b';x.fillRect(14,52,100,9);x.fillRect(14,70,70,9)}],
    farm:[512,300,1.9,1.55,(x,w,h)=>{x.fillStyle='#3a2f27';x.fillRect(0,0,w,h);x.strokeStyle='#d8c08a';x.lineWidth=7;x.strokeRect(16,16,w-32,h-32);x.strokeStyle='#d8c08a';x.lineWidth=5;x.beginPath();x.arc(256,150,72,3.4,6.0);x.stroke();for(let i=0;i<5;i++){x.beginPath();x.moveTo(150+i*52,228);x.quadraticCurveTo(160+i*52,190,178+i*42,168);x.stroke()}}],
    bill:[512,256,2.6,2.3,(x,w,h)=>{x.fillStyle='#f3f1ea';x.fillRect(0,0,w,h);x.fillStyle='#4c7a3d';x.fillRect(0,170,w,86);x.fillStyle='#d9a83a';x.beginPath();x.arc(400,86,46,0,7);x.fill();x.fillStyle='#555';x.fillRect(34,50,230,22);x.fillRect(34,92,170,14)}],
    uturn:[256,256,1.1,2.3,x=>{tri(x,'#ee8a1e');x.lineWidth=19;x.beginPath();x.moveTo(166,196);x.lineTo(166,120);x.arc(130,120,36,0,Math.PI,true);x.lineTo(94,150);x.stroke();x.beginPath();x.moveTo(94,190);x.lineTo(62,142);x.lineTo(126,142);x.fill()}],
    aid:[384,200,1.7,2.2,(x,w,h)=>{x.fillStyle='#fff';x.fillRect(0,0,w,h);x.fillStyle='#1f6f9a';x.fillRect(7,7,w-14,h-14);text(x,'RAVITAILLEMENT',192,64,38,'#fff');text(x,'AID STATION',192,138,48,'#fff')}],
    v90:[160,200,.62,2.2,(x,w,h)=>{x.fillStyle='#17181a';x.fillRect(0,0,w,h);x.fillStyle='#fff';x.fillRect(5,5,w-10,h-10);text(x,'MAXIMUM',80,32,26,'#17181a');text(x,'90',80,112,104,'#17181a')}],
    v70:[160,200,.62,2.2,(x,w,h)=>{x.fillStyle='#17181a';x.fillRect(0,0,w,h);x.fillStyle='#fff';x.fillRect(5,5,w-10,h-10);text(x,'MAXIMUM',80,32,26,'#17181a');text(x,'70',80,112,104,'#17181a')}],
    r117n:[200,300,.8,2.3,route117('NORD')],r117s:[200,300,.8,2.3,route117('SUD')],
    moose:[256,256,1.05,2.4,x=>{tri(x);x.beginPath();x.ellipse(132,126,42,22,-.08,0,7);x.fill();x.beginPath();x.ellipse(82,106,22,11,.5,0,7);x.fill();for(const X of[104,120,152,164])x.fillRect(X,134,8,52);x.lineWidth=7;for(const s of[-1,1]){x.beginPath();x.moveTo(94,94);x.lineTo(94+s*20,72);x.lineTo(94+s*34,60);x.moveTo(94+s*20,72);x.lineTo(94+s*18,54);x.stroke()}}],
    start:[1024,110,11,2.95,(x,w,h)=>{x.fillStyle='#0f6b57';x.fillRect(0,0,w,h);text(x,'DÉPART   START',512,58,78,'#fff')}],finish:[1024,110,11,2.95,(x,w,h)=>{x.fillStyle='#0f6b57';x.fillRect(0,0,w,h);text(x,'ARRIVÉE   FINISH',512,58,78,'#fff')}],
    note:[128,96,.7,1.2,(x,w,h)=>{x.fillStyle='#f2f2ee';x.fillRect(0,0,w,h);x.fillStyle='#777';for(let i=0;i<5;i++)x.fillRect(12,14+i*15,100-i*9,5)}]};
  const mats={},backM=new T.MeshLambertMaterial({color:C('#a7acae')});
  const sMat=k=>mats[k]||(mats[k]=new T.MeshLambertMaterial({map:paint(SG[k][0],SG[k][1],(x,w,h)=>{x.clearRect(0,0,w,h);SG[k][4](x,w,h)}),alphaTest:.5}));
  const backMat=k=>mats['b'+k]||(mats['b'+k]=new T.MeshLambertMaterial({map:sMat(k).map,alphaTest:.5,side:T.BackSide,color:0xffffff,onBeforeCompile:s=>{s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb=vec3(.42,.45,.46);')},customProgramCacheKey:()=>'signback'}));
  const plane=new T.PlaneGeometry(1,1),postS=shape([[box(.09,1,.09,0,.5,0),0]]);
  function sign(G,pr,k,d,o,dir,wood=1,h0=0){const s=SG[k],q=P3(d,o),ry=head(d)+(dir>0?Math.PI:0),w=s[2],h=w*s[1]/s[0],y=q[1]+s[3]+h0;for(const m of[sMat(k),backMat(k)]){const e=new T.Mesh(plane,m);e.scale.set(w,h,1);e.position.set(q[0]+Math.sin(ry)*.07,y,q[2]+Math.cos(ry)*.07);e.rotation.y=ry;e.castShadow=m===sMat(k);G.add(e)}
    if(k==='start'||k==='finish')return;const wide=w>1.5,L=s[3]+h*.42+h0+.4,c=[C(wood?'#8f7a60':'#a9aeb0')];for(const e of wide?[-w*.34,w*.34]:[0])pr.stamp(postS,q[0]+Math.cos(ry)*e,q[1]-.4,q[2]-Math.sin(ry)*e,1,L,ry,c)}

  /* ---- fences and guardrails, along the road ---- */
  const FENCE={white3:{st:2.6,p:[.14,1.35],pc:'#f4f3ee',r:[[.4,.13],[.8,.13],[1.2,.13]],c:'#f4f3ee'},wire:{st:4.5,p:[.13,1.25],pc:'#7d6c58',r:[[.5,.02],[.85,.02],[1.15,.02]],c:'#83888a'},wood:{st:2.8,p:[.15,1.2],pc:'#806c54',r:[[.5,.12],[1,.12]],c:'#8d785e'},split:{st:3,p:[.16,1.15],pc:'#8b857a',r:[[.3,.13],[.65,.13],[1,.13]],c:'#99938a',j:.09},
    board:{st:2.4,p:[.12,1.75],pc:'#3f6350',r:[[.9,1.55]],c:'#54806a'},chain:{st:3,p:[.07,1.9],pc:'#9aa0a3',mesh:1.8,r:[[1.85,.05]],c:'#a9afb2'},screen:{st:3,p:[.08,2],pc:'#33373a',r:[[1.05,1.8]],c:'#2c3033'},cable:{st:3.6,p:[.2,.85],pc:'#8d8a82',round:1,r:[[.42,.025],[.58,.025],[.74,.025]],c:'#9ea3a5'},beam:{st:2,p:[.12,.72],pc:'#8b9092',r:[[.6,.3]],c:'#b9bec0',w:1},crowd:{st:2.3,p:[.05,1.08],pc:'#8f979b',r:[[.22,.05],[1.06,.05]],slat:.23,sh:.86,sw:.022,c:'#aab1b5'},lattice:{st:2.4,p:[.1,1.3],pc:'#f1efe9',r:[[.2,.08],[1.2,.08]],slat:.24,c:'#f1efe9'},hay:{st:4,p:[.12,1.2],pc:'#7d6c58',r:[],c:'#7d6c58'}};
  const chainM=new T.MeshLambertMaterial({map:paint(64,64,(x,w)=>{x.clearRect(0,0,w,w);x.strokeStyle='#b7bdbf';x.lineWidth=5;x.beginPath();x.moveTo(0,0);x.lineTo(w,w);x.moveTo(w,0);x.lineTo(0,w);x.stroke()},true),alphaTest:.35,side:T.DoubleSide,color:0xdddddd});
  const roundP=shape([[cyl(.12,.12,1,0,.5,0,7),0]]),sqP=shape([[box(1,1,1,0,.5,0),0]]);
  function fence(G,pr,a,b,o,k){const f=FENCE[k],pc=[C(f.pc)],c=C(f.c),cp=[],cu=[];let was=null;for(let d=a;d<=b+.01;d+=f.st){const q=P3(d,o),n=nrm(d),r=Math.atan2(-n[1],n[0]);const open=o*o>50&&nearRoad(q[0],q[2],1.6);
      if(!open){if(f.round)pr.stamp(roundP,q[0],q[1]-.1,q[2],1,f.p[1]+.1,0,pc);else pr.stamp(sqP,q[0],q[1]-.2,q[2],f.p[0],f.p[1]+.2,r,pc)}
      if(was&&!open){const j=f.j?rr(-f.j,f.j):0,T0=(p,h)=>[p[0]-n[0]*.08*Math.sign(o),p[1]+h,p[2]-n[1]*.08*Math.sign(o)];for(const[h,t]of f.r){pr.quad(T0(was,h-t/2-j),T0(q,h-t/2+j),T0(q,h+t/2+j),T0(was,h+t/2-j),c,1);if(t>.06&&t<.4){const U=p=>[p[0]+n[0]*.06*Math.sign(o),p[1],p[2]+n[1]*.06*Math.sign(o)];pr.quad(T0(was,h+t/2-j),T0(q,h+t/2+j),U(T0(q,h+t/2+j)),U(T0(was,h+t/2-j)),c,1.1)}if(f.w)pr.quad(T0(was,h-.03),T0(q,h-.03),T0(q,h+.03),T0(was,h+.03),C('#7f8587'),1)}
        if(f.slat)for(let e=0;e<f.st;e+=f.slat){const g=e/f.st,p=[mix(was[0],q[0],g),mix(was[1],q[1],g),mix(was[2],q[2],g)];pr.stamp(sqP,p[0],p[1]+.15,p[2],f.sw||.09,f.sh||1.1,r,[c])}
        if(f.mesh){const l=f.st/.3;for(const[p,u,v]of[[was,0,0],[q,l,0],[q,l,1],[was,0,0],[q,l,1],[was,0,1]]){cp.push(p[0],p[1]+v*f.mesh,p[2]);cu.push(u,v*6)}}}
      was=open?null:q}
    if(cp.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(cp,3));g.setAttribute('uv',new T.Float32BufferAttribute(cu,2));g.computeVertexNormals();G.add(new T.Mesh(g,chainM))}}

  /* a big black inflatable arch over the road: five fat tubes, ropes, and our own lettering */
  const tubeM=new T.MeshPhongMaterial({color:C('#17181a'),shininess:55,specular:0x3a3d40}),ropeM=new T.LineBasicMaterial({color:0x2a2c2e});
  function arch(G,d){const y=samp(R.y,d),yaw=head(d),A=new T.Group(),K=[[-8.9,-.3],[-8.7,3.7],[-5.1,6.7],[5.1,6.7],[8.7,3.7],[8.9,-.3]],q=pt(d,0),r=1.02;A.position.set(q[0],y,q[1]);A.rotation.y=yaw;
    for(let i=0;i<5;i++){const a=new T.Vector3(...K[i],0),b=new T.Vector3(...K[i+1],0),v=b.clone().sub(a),l=v.length(),m=new T.Mesh(new T.CylinderGeometry(r,r,l,26,1,true),tubeM);m.position.copy(a).addScaledVector(v,.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());m.castShadow=true;A.add(m);if(i){const s=new T.Mesh(new T.SphereGeometry(r*1.003,26,16),tubeM);s.position.copy(a);s.castShadow=true;A.add(s)}}
    const word=(w,h,W,H,f)=>{const m=new T.MeshLambertMaterial({map:paint(w,h,(x,a,b)=>{x.clearRect(0,0,a,b);x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';f(x,a,b)}),transparent:true,depthWrite:false});m.emissive=new T.Color(.25,.25,.25);const g=new T.PlaneGeometry(W,H);g.userData={};return new T.Mesh(g,m)};
    const big=t=>word(1024,150,9.2,1.35,(x,w,h)=>{x.font='800 118px Arial,sans-serif';x.fillText(t,w/2,h/2+4,w-20)}),leg=()=>word(256,384,1.35,2,(x,w,h)=>{x.font='800 74px Arial,sans-serif';for(let i=0;i<3;i++)x.fillText('ALLEZ!',w/2,h*(i+.5)/3,w-10)});
    for(const s of[-1,1]){const f=s<0?'TREMBLANT  BIKE':'ARRIVÉE  FINISH',o=big(f);o.position.set(0,6.7,s*(r+.03));o.rotation.y=s<0?Math.PI:0;A.add(o);for(const e of[-1,1]){const l=leg();l.position.set(e*8.8,1.95,s*(r+.03));l.rotation.y=o.rotation.y;A.add(l)}}
    const L=[];for(const e of[-1,1])for(const s of[-1,1]){L.push(e*7.6,5.2,s*.7,e*11.5,-.4,s*6.5)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(L,3));A.add(new T.LineSegments(g,ropeM));G.add(A)}

  /* ---- yards, silos, vehicles ---- */
  const siloS=shape([[cyl(1,1,1,0,.5,0,18),0]]),capS=shape([[new T.SphereGeometry(1,18,6,0,6.3,0,1.5708),0]]);
  const lampS=shape([[cyl(.07,.11,8.6,0,4.3,0,8),0],[box(.09,.09,1.7,0,8.5,.8),0],[box(.26,.12,.6,0,8.46,1.7),1],[box(.5,.18,.5,0,.05,0),2]]);
  const coneS=shape([[new T.CylinderGeometry(.03,.17,.7,10).translate(0,.37,0),0],[new T.CylinderGeometry(.075,.115,.18,10).translate(0,.42,0),1],[box(.4,.05,.4,0,.03,0),0]]),flagS=shape([[cyl(.03,.045,4.4,0,2.2,0,7),0],[box(.03,2.9,.75,0,2.9,.42),1]]);
  const mailS=shape([[box(.1,1.1,.1,0,.55,0),0],[box(.24,.24,.5,0,1.2,0),1],[new T.CylinderGeometry(.12,.12,.5,8,1,false,0,Math.PI).rotateZ(1.5708).rotateY(1.5708).translate(0,1.32,0),1]]);
  function boxAt(pr,d,o,l,w,h,col,rot=0,y0=0,rcol,rise=0){const q=P3(d,o),r=head(d)+rot*Math.PI/180,s=Math.sin(r),c=Math.cos(r),W=(a,b,y)=>[q[0]+a*s+b*c,q[1]+y,q[2]+a*c-b*s],L=l/2,B=w/2,k=C(col),t=C(rcol||col),lo=y0?y0:-.4,H=y0+h;
      pr.quad(W(-L,-B,lo),W(L,-B,lo),W(L,-B,H),W(-L,-B,H),k,1);pr.quad(W(-L,B,lo),W(L,B,lo),W(L,B,H),W(-L,B,H),k,1);pr.quad(W(-L,-B,lo),W(-L,B,lo),W(-L,B,H),W(-L,-B,H),k,1);pr.quad(W(L,-B,lo),W(L,B,lo),W(L,B,H),W(L,-B,H),k,1);
      if(!rise)pr.quad(W(-L,-B,H),W(L,-B,H),W(L,B,H),W(-L,B,H),t,1);else{const e=.3;for(const s of[-1,1])pr.quad(W(-L-e,s*(B+e),H-.1),W(L+e,s*(B+e),H-.1),W(L+e,0,H+rise),W(-L-e,0,H+rise),t,1);for(const a of[-L,L])pr.tri(...W(a,-B,H),...W(a,B,H),...W(a,0,H+rise-.05),k,1)}return W}
  function domeAt(pr,d,o,l,w,h,col,rot,side){const q=P3(d,o),r=head(d)+rot*Math.PI/180,s=Math.sin(r),c=Math.cos(r),W=(a,b,y)=>[q[0]+a*s+b*c,q[1]+y,q[2]+a*c-b*s],k=C(col),n=12,A=i=>{const t=i/n*Math.PI;return[-Math.cos(t)*w/2,Math.pow(Math.sin(t),.8)*h]};for(let i=0;i<n;i++){const u=A(i),v=A(i+1);pr.quad(W(-l/2,u[0],u[1]-(i?0:.4)),W(l/2,u[0],u[1]-(i?0:.4)),W(l/2,v[0],v[1]-(i===n-1?.4:0)),W(-l/2,v[0],v[1]-(i===n-1?.4:0)),k,.95+.05*(i%2));for(const e of[-l/2,l/2])pr.tri(...W(e*.985,0,0),...W(e*.985,...u),...W(e*.985,...v),C(side||'#d5d8d6'),1)}for(const e of[-1,1])pr.quad(W(e*(l/2+.03),-w*.2,0),W(e*(l/2+.03),w*.2,0),W(e*(l/2+.03),w*.2,h*.62),W(e*(l/2+.03),-w*.2,h*.62),C('#4a4d4e'),1)}
  function bus(pr,d,o,rot){boxAt(pr,d,o,9.5,2.4,2.1,'#eaa81c',rot,.75,'#f0f0ea');boxAt(pr,d,o,8.2,2.44,.62,'#20262b',rot,1.75);const s=Math.sin((rot||0)*Math.PI/180),c=Math.cos((rot||0)*Math.PI/180);boxAt(pr,d+c*5.4,o+s*5.4,1.6,2.1,.95,'#eaa81c',rot,.7);for(const e of[-3,4.3])boxAt(pr,d+c*e,o+s*e,.95,2.46,.9,'#17181a',rot,.02)}
  function mast(pr,d,o,h,red){const q=P3(d,o),w=h>30?1.1:.45,c=C('#9aa1a4'),e=.05*Math.max(1,w);const K=[[-w,-w],[w,-w],[0,w]],lv=Math.ceil(h/(w*2.4));for(let i=0;i<lv;i++)for(let j=0;j<3;j++){const f=y=>1-.75*y/h*(w>1?1:.0),y0=i*h/lv,y1=(i+1)*h/lv,a=K[j],b=K[(j+1)%3],A=(k,y)=>[q[0]+k[0]*f(y),q[1]+y,q[2]+k[1]*f(y)],col=red&&(i>>1)%2?C('#c0453a'):c,bar=(u,v)=>pr.quad(u,v,[v[0]+e,v[1]+e*.4,v[2]+e],[u[0]+e,u[1]+e*.4,u[2]+e],col,1);bar(A(a,y0),A(a,y1));bar(A(a,y0),A(b,y1));bar(A(a,y1),A(b,y1))}}

  /* ---- the level crossing: mast with arm over the lane, lights, crossbuck, striped gate standing up ---- */
  const buckT=paint(256,256,(x,w)=>{x.clearRect(0,0,w,w);x.translate(128,128);for(const a of[-.79,.79]){x.save();x.rotate(a);x.fillStyle='#c4161c';x.fillRect(-126,-23,252,46);x.fillStyle='#fff';x.fillRect(-119,-16,238,32);x.restore()}}),buckM=new T.MeshLambertMaterial({map:buckT,alphaTest:.5,side:T.DoubleSide});
  function gate(G,pr,d,s){ // s: 1 for riders on the way out, -1 for the way back
    const o=8.1*s,q=P3(d-s*4.6,o),yaw=head(d)+(s>0?Math.PI:0),f=[Math.sin(yaw),Math.cos(yaw)],l=[-Math.cos(yaw),Math.sin(yaw)]; // f faces the rider, l points over the lane
    const W=(a,h,b)=>[q[0]+l[0]*a+f[0]*b,q[1]+h,q[2]+l[1]*a+f[1]*b],grey=C('#a4aaac'),dk=C('#6b7072'),bk=C('#15171a');
    pr.stamp(shape([[cyl(.13,.16,6.6,0,3.3,0,10),0],[box(1,.6,1,0,.1,0),1],[box(.7,1.1,.5,0,.95,-.1),2]]),q[0],q[1]-.3,q[2],1,1,yaw,[grey,C('#b3b1aa'),grey]);
    const bar=(A,B,t,c)=>{pr.quad(A,B,[B[0],B[1]+t,B[2]],[A[0],A[1]+t,A[2]],c,1);pr.quad([A[0]-f[0]*t/2,A[1],A[2]-f[1]*t/2],[B[0]-f[0]*t/2,B[1],B[2]-f[1]*t/2],[B[0]+f[0]*t/2,B[1],B[2]+f[1]*t/2],[A[0]+f[0]*t/2,A[1],A[2]+f[1]*t/2],c,1)};
    for(const b of[-.28,.28])for(const h of[5.7,6.3])bar(W(-.2,h,b),W(6.9,h,b),.08,grey);for(let i=0;i<9;i++)for(const b of[-.28,.28])bar(W(i*.77,5.7,b),W((i+1)*.77,i%2?5.7:6.3,b),.05,dk),bar(W(i*.77,i%2?5.7:6.3,b),W(i*.77+.02,i%2?6.3:5.7,b),.05,dk);for(let i=0;i<=9;i++)for(const h of[5.7,6.3])bar(W(i*.76,h,-.28),W(i*.76,h,.28),.05,dk);
    const lite=(a,h,b)=>{const p=W(a,h,b);pr.stamp(shape([[new T.CylinderGeometry(.34,.34,.05,18).rotateX(1.5708),0],[new T.CylinderGeometry(.15,.15,.06,14).rotateX(1.5708).translate(0,0,.03),1],[new T.CylinderGeometry(.18,.18,.3,12,1,true,-1.9,3.8).rotateX(1.5708).rotateZ(3.1416).translate(0,0,.18),0]]),...p,1,1,yaw,[bk,C('#a3161b')])};
    for(const a of[3.4,6.3])for(const e of[-.42,.42])lite(a+e,5.35,.35);for(const e of[-.42,.42])lite(e,2.7,.28);bar(W(-.75,2.7,.15),W(.75,2.7,.15),.08,grey);bar(W(3,5.35,.3),W(6.75,5.35,.3),.08,grey);
    const m=new T.Mesh(plane,buckM),x=W(0,4.3,.24);m.scale.set(1.35,1.35,1);m.position.set(...x);m.rotation.y=yaw;m.castShadow=true;G.add(m);
    for(let i=0;i<11;i++)bar2(pr,W,.45+.0*i,1.2+i*.62,.62,i%2?C('#f4f3ef'):C('#c4161c'));pr.quad(W(-.5,.75,-.42),W(.62,.75,-.42),W(.62,1.35,-.42),W(-.5,1.35,-.42),dk,1); // gate arm, up
    for(let i=0;i<17;i++)bar(W(-.34,.6+i*.33,-.2),W(-.34+.36,.6+i*.33,-.2),.035,grey);for(const a of[-.34,.02])pr.quad(W(a,.3,-.2),W(a+.04,.3,-.2),W(a+.04,6.2,-.2),W(a,6.2,-.2),grey,1);
    pr.quad(W(-.22,1.9,.2),W(.22,1.9,.2),W(.22,2.25,.2),W(-.22,2.25,.2),C('#2a66a8'),1)}
  const bar2=(pr,W,a,h,l,c)=>{pr.quad(W(a-.05,h,.12),W(a+.05,h,.12),W(a+.05,h+l,.12),W(a-.05,h+l,.12),c,1);pr.quad(W(a,h,.07),W(a,h,.17),W(a,h+l,.17),W(a,h+l,.07),c,1)};

  /* ---- one stretch of roadside ---- */
  function section(n,L){const s0=L?-1e9:n*SEC,s1=L?1e9:(n+1)*SEC,G=new T.Group(),pr=new Geo(),pa=new Geo(),fl=new Land(),mid=L?[L[0][0][0],L[0][0][1]]:pt(s0+SEC/2,0);G.userData={x:mid[0],z:mid[1]};setSeed(Math.abs(n)*91+5);
    const Wh=C('#eceae2'),Y=.034,road=(d,o)=>{const q=pt(d,o);return[q[0],(fix?paveY(q[0],q[1]):samp(R.y,R.ring&&d<0?d+R.len:d))+Y,q[1]]},snow=P===S.winter;
    if(!L)crops(G,s0,s1);
    for(let t of L||scene0.items){if(L){const h=t[0][2]*Math.PI/180;fix={x:t[0][0],z:t[0][1],n:[-Math.cos(h),Math.sin(h)]};t=t[1]}const k=t[0],d=t[1];if(k==='fence'){const a=Math.max(d,s0),b=Math.min(t[2],s1);if(a<b)fence(G,pr,a,b,t[3],t[4]);continue}if(k==='seeds'){for(let e=Math.max(d,s0);e<Math.min(t[2],s1);e+=6)sign(G,pr,'seed',e,t[3],1,1);continue}
      if(d<s0||d>=s1)continue;const q=typeof t[2]==='number'?P3(d,t[2]):null;
      if(k==='sign')sign(G,pr,t[3],d,t[2],t[4]??1,t[5]??1,t[6]||0);
      else if(k==='stop'){sign(G,pr,'stop',d,t[2],t[3],1);if(t[4])sign(G,pr,'allway',d,t[2],t[3],1)}
      else if(k==='street'){const b=board(t[3],q[0],q[1]+2.9,q[2],head(d)+Math.PI,.36,'#1d4a94','#ffffff');b.children.slice(1).forEach(o=>o.visible=false);G.add(b);pr.stamp(postS,q[0],q[1]-.3,q[2],.8,3.2,0,[C('#a9aeb0')])}
      else if(k==='lamp'){const r=head(d)+(t[3]!==undefined?t[3]*Math.PI/180:t[2]>0?-Math.PI/2:Math.PI/2);pr.stamp(lampS,q[0],q[1]-.1,q[2],1,1,r,[C('#9ca2a4'),C('#e9e6da'),C('#b3b1aa')])}
      else if(k==='silo'){pr.stamp(siloS,q[0],q[1]-.5,q[2],t[3],t[4]+.5,0,[C(t[5])]);for(let h=1.2;h<t[4];h+=1.6)pr.stamp(siloS,q[0],q[1]+h,q[2],t[3]+.035,.07,0,[C(t[7]||'#7b8285')]);if(t[6])pr.stamp(capS,q[0],q[1]+t[4],q[2],t[3]*1.02,t[3]*.75,0,[C(t[6])]);else pr.stamp(siloS,q[0],q[1]+t[4]-.3,q[2],t[3]*.9,.32,0,[C('#3c3f41')])}
      else if(k==='box')boxAt(pr,d,t[2],...t.slice(3));else if(k==='dome')domeAt(pr,d,...t.slice(2));else if(k==='bus')bus(pr,d,t[2],t[3]);else if(k==='mast')mast(pr,d,t[2],t[3],t[4]);
      else if(k==='car')car(pr,q[0],q[1]+.02,q[2],head(d)+(t[3]||0)*Math.PI/180,t[4],t[5]||0);
      else if(k==='mail')pr.stamp(mailS,q[0],q[1]-.1,q[2],1,1,head(d)+(t[2]>0?-1:1)*Math.PI/2,[C('#6e5a48'),C(t[3])]);
      else if(k==='arch')arch(G,d);
      else if(k==='cone')pr.stamp(coneS,q[0],q[1]+.02,q[2],1,1,d,[C('#e8641b'),C('#f4f2ec')]);
      else if(k==='flag'){const r=head(d)+(t[2]>0?.5:2.6);pr.stamp(flagS,q[0],q[1]-.1,q[2],1,1,r,[C('#c9cdcf'),C(t[3])])}
      else if(k==='rock')pr.stamp(shape([[new T.DodecahedronGeometry(1,0).scale(1,.7,.85),0]]),q[0],q[1]+.15,q[2],t[3],t[3],d,[C(t[4]||'#a9a49b')]);
      else if(k==='bar')for(let o=t[2];o<t[3]-.1;o+=.8)pa.quad(road(d-.3,o),road(d-.3,Math.min(o+.8,t[3])),road(d+.3,Math.min(o+.8,t[3])),road(d+.3,o),Wh,1);
      else if(k==='X'){for(const s of[-1,1])pa.quad(road(d-3,t[2]-s*1.3-.2),road(d-3,t[2]-s*1.3+.2),road(d+3,t[2]+s*1.3+.2),road(d+3,t[2]+s*1.3-.2),Wh,1)}
      else if(k==='dash')for(let e=d;e<t[2];e+=3)pa.quad(road(e,t[3]-.1),road(e,t[3]+.1),road(e+1.5,t[3]+.1),road(e+1.5,t[3]-.1),Wh,1);
      else if(k==='gate')for(const s of[1,-1])gate(G,pr,d,s);
      else if(k==='zebra')for(let o=-5.6;o<5.6;o+=1.2)pa.quad(road(d-1.4,o),road(d-1.4,o+.6),road(d+1.4,o+.6),road(d+1.4,o),Wh,1);
      else if(k==='hatch'){const[,a,b,w0,w1]=t,N=Math.round((b-a)/2.2),ye=C('#d9a02f');for(let i=0;i<N;i++){const e=a+(b-a)*i/N,w=mix(w0,w1,i/N);pa.quad(road(e,-w),road(e+.35,-w),road(e+.35+w*1.2,w),road(e+w*1.2,w),ye,1)}for(const s of[-1,1])for(let i=0;i<N;i++){const u=i/N,v=(i+1)/N,A=mix(a,b,u),B=mix(a,b,v),p=mix(w0,w1,u)*s,r=mix(w0,w1,v)*s;pa.quad(road(A,p-.07),road(A,p+.07),road(B,r+.07),road(B,r-.07),ye,1)}}
      else if(k==='isle'){ // a kerbed island, filled with grass or concrete
        const p=t.slice(3).map(e=>{const v=pt(e[0],e[1]),l=land(v[0],v[1]);return[v[0],Math.max(l.d<7.4?l.b-.05:roadY(v[0],v[1])+.1,ground(v[0],v[1])),v[1]]}),c=[0,1,2].map(i=>p.reduce((a,v)=>a+v[i],0)/p.length),g=t[2]==='grass',H=.12,kb=C(snow?'#dfe2e4':'#bdb9ae');p.forEach((a,i)=>{const b=p[(i+1)%p.length],I=(v,f)=>[mix(v[0],c[0],f),v[1]+H+(f?.04:0),mix(v[2],c[2],f)],l=Math.hypot(a[0]-c[0],a[2]-c[2]),f=Math.min(.6,.3/l),up=v=>[v[0],v[1]+H,v[2]],dn=v=>[v[0],v[1]-.4,v[2]];pr.quad(dn(a),dn(b),up(b),up(a),kb,.85);pr.quad(up(a),up(b),I(b,f),I(a,f),kb,1);if(g)fl.tri(...I(a,f),...I(b,f),c[0],c[1]+H+.12,c[2],C(P.verge),1);else pr.tri(...I(a,f),...I(b,f),c[0],c[1]+H+.03,c[2],kb,.96)})}
      else if(k==='lot'){const[,a,b,o0,o1,col]=t,c=C(snow?'#cfd2d4':col),no=Math.max(2,Math.ceil(Math.abs(o1-o0)/4));for(let e=a;e<b;e+=4)for(let j=0;j<no;j++){const u=mix(o0,o1,j/no),v=mix(o0,o1,(j+1)/no),h=(d,o)=>{const q=pt(d,o),y=samp(R.y,d);return[q[0],mix(y+.004,Math.max(ground(q[0],q[1])+.09,y-.8),sm(6.5,14,Math.abs(o))),q[1]]},f=Math.min(b,e+4);(col[1]<'8'&&!snow?pr:fl).quad(h(e,u),h(e,v),h(f,v),h(f,u),c,.97+.05*h2(e|0,j))}}
    }
    fix=null;if(fl.p.length)G.add(fl.mesh(groundM));if(pr.p.length)G.add(pr.mesh(true));if(pa.p.length){const m=pa.mesh(false);m.material=lineMat;m.renderOrder=1;G.add(m)}scene.add(G);return G}
  /* ---- intersections and the roundabout: pavement, kerbs, islands, paths and paint as real shapes (tools/junction.py) ---- */
  let joins=[],paveM=null;
  const paved=(x,z)=>{for(const j of MAP.junctions||[]){const f=j.fill,X=x*10,Z=z*10;if(Math.abs(x-j.c[0])>160||Math.abs(z-j.c[1])>160)continue;let r=false;for(let i=0,k=f.length-2;i<f.length;k=i,i+=2)if((f[i+1]>Z)!==(f[k+1]>Z)&&X<(f[k]-f[i])*(Z-f[i+1])/(f[k+1]-f[i+1])+f[i])r=!r;if(r)return true}return false};
  const paveY=(x,z)=>roadY(x,z)+.045+.07*sm(6,14,land(x,z).d);
  function join(j){const G=section(-9,j.items.length?j.items:[[[...j.c,0],['none',0]]]),c=j.c,snow=P===S.winter,RD=new Land(),gr=new Land(),kb=new Geo(),pa=new Geo(),ker=C(snow?'#dfe2e4':'#bdb9ae'),X=a=>{const l=[];for(let i=0;i<a.length;i+=2)l.push([c[0]+a[i]/20,c[1]+a[i+1]/20]);return l};
    const rim=j.rim.map(l=>X(l)),dist=(x,z)=>{let m=1e9;for(const l of rim)for(let i=1;i<l.length;i++){const a=l[i-1],b=l[i],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);m=Math.min(m,Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz))}return m};
    const H=j.kerb?.12:-.04,W=j.kerb?7:4.5,side=(x,z)=>mix(paveY(x,z)+H,Math.min(paveY(x,z)+H,ground(x,z)+.03),sm(j.kerb?4.6:.5,W,dist(x,z)));
    const all=(g,a,y,col,k=1)=>{const p=X(a),C0=C(col);for(let i=0;i<p.length;i+=3){let q=[p[i],p[i+1],p[i+2]];if((q[1][0]-q[0][0])*(q[2][1]-q[0][1])-(q[1][1]-q[0][1])*(q[2][0]-q[0][0])>0)q=[q[0],q[2],q[1]];g.tri(...q.flatMap(v=>[v[0],y(v[0],v[1]),v[1]]),C0,k)}};
    all(RD,j.road,paveY,P.road);all(gr,j.edge,side,P.verge);all(RD,j.path,(x,z)=>side(x,z)+.01,snow?'#b9bdc1':'#8f8e8b');
    for(const l of rim)for(let i=1;i<l.length;i++){const a=l[i-1],b=l[i],dx=b[0]-a[0],dz=b[1]-a[1],n=Math.hypot(dx,dz)||1,o=(v,t,h)=>{const x=v[0]-dz/n*t,z=v[1]+dx/n*t;return[x,paveY(v[0],v[1])+h,z]};
      if(j.kerb){kb.quad(o(a,0,-.1),o(b,0,-.1),o(b,0,.13),o(a,0,.13),ker,.85);kb.quad(o(a,0,.13),o(b,0,.13),o(b,.28,.13),o(a,.28,.13),ker,1)}else RD.quad(o(a,-.05,-.005),o(a,.9,-.03),o(b,.9,-.03),o(b,-.05,-.005),C(snow?'#d6dbe1':'#8f8d89'),1)}
    for(const[top,ring,t]of j.isl){const l=X(ring),m=l.reduce((a,v)=>[a[0]+v[0]/l.length,a[1]+v[1]/l.length],[0,0]),R1=Math.max(...l.map(v=>Math.hypot(v[0]-m[0],v[1]-m[1])));let A=0;l.forEach((v,i)=>{const w=l[(i+1)%l.length];A+=v[0]*w[1]-w[0]*v[1]});
      l.forEach((a,i)=>{const b=l[(i+1)%l.length],dx=b[0]-a[0],dz=b[1]-a[1],n=(Math.hypot(dx,dz)||1)*Math.sign(A),o=(v,t,h)=>[v[0]-dz/n*t,paveY(v[0],v[1])+h,v[1]+dx/n*t];kb.quad(o(a,0,-.1),o(b,0,-.1),o(b,0,.14),o(a,0,.14),ker,.85);kb.quad(o(a,0,.14),o(b,0,.14),o(b,.28,.15),o(a,.28,.15),ker,1)});
      all(top==='stone'?kb:gr,t,(x,z)=>paveY(x,z)+.135+(top==='mound'?.9*(1-Math.min(1,Math.hypot(x-m[0],z-m[1])/R1)**2):0),top==='stone'?(snow?'#dfe2e4':'#b5b1a7'):P.verge,top==='stone'?.97:1.12)}
    for(const k in j.paint)all(pa,j.paint[k],(x,z)=>paveY(x,z)+.02,k==='y'?'#d9a02f':'#eceae2');
    if(!paveM){paveM=LOOK.roadM.clone();paveM.onBeforeCompile=LOOK.roadM.onBeforeCompile;Object.assign(paveM,{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})}
    const m=pa.mesh(false);m.material=lineMat;m.renderOrder=1;G.add(RD.mesh(paveM),gr.mesh(groundM),kb.mesh(false),m);G.userData={x:c[0],z:c[1]};return G}
  /* a rider's own line through the turning place (a half circle about its middle) and round the roundabout */
  function fine(d,o){for(const[a,b,k]of R.fine||[]){if(d<a-(k==='u'?8:0)||d>b+14)continue;
      if(k==='u'){const x=samp(R.x,a-6),z=samp(R.z,a-6),l=Math.hypot(x-samp(R.x,a-16),z-samp(R.z,a-16)),T0=[(x-samp(R.x,a-16))/l,(z-samp(R.z,a-16))/l],N=[-T0[1],T0[0]],f=clamp((d-a)/(b-a),0,1)*Math.PI,s=Math.sin(f),c=Math.cos(f),e=6+Math.min(0,d-a)-Math.max(0,d-b);return[x+T0[0]*e+o*(c*N[0]+s*T0[0]),samp(R.y,a),z+T0[1]*e+o*(c*N[1]+s*T0[1]),Math.atan2(c*T0[0]-s*N[0],c*T0[1]-s*N[1]),1]}
      const i=clamp(Math.floor(d/STEP),1,R.n-3),t=d/STEP-i,q=A=>{const p0=A[i-1],p1=A[i],p2=A[i+1],p3=A[i+2],c1=(p2-p0)/2,c2=p0-2.5*p1+2*p2-.5*p3,c3=(p3-p0)/2+1.5*(p1-p2);return[p1+t*(c1+t*(c2+t*c3)),c1+t*(2*c2+t*3*c3)]},X=q(R.x),Z=q(R.z),l=Math.hypot(X[1],Z[1])||1;return[X[0]-Z[1]/l*o,samp(R.y,d),Z[0]+X[1]/l*o,Math.atan2(X[1],Z[1]),1]}return null}
  /* nobody turns round at full speed: riders are shown slowing for the turn and catching up just before and after it. The distance ridden stays the same. */
  const warp=d=>{for(const[a,b,k]of R.fine||[])if(k==='u'){const u=d-(a+b)/2;if(Math.abs(u)<200)d-=.52*u*Math.exp(-u*u/2025)}else{const u=d-(a+b)/2;if(Math.abs(u)<330)d-=.28*u*Math.exp(-u*u/12000)}return d};
  function drop(G){scene.remove(G);G.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry&&o.geometry!==plane&&o.geometry!==signGeo&&o.geometry!==postGeo)o.geometry.dispose()})}
  function build(){secs.forEach(drop);secs=new Map();joins.forEach(drop);joins=on()&&MAP.junctions?MAP.junctions.map(join):[];if(on()&&scene0!==MAP.scene)setup()}
  function near(){for(const G of joins)G.visible=Math.hypot(G.userData.x-samp(R.x,st.d),G.userData.z-samp(R.z,st.d))<1400;if(on()&&!R.turn)return nearXZ();if(!on()){if(secs.size){secs.forEach(drop);secs=new Map()}return}const d=outD(st.d),a=Math.floor((d-1000)/SEC),b=Math.floor((d+1000)/SEC),N=Math.floor(R.turn[0]/SEC)+1;let best=null,bd=1e9;
    for(const[k,G]of secs){const e=Math.abs((k+.5)*SEC-d);if(e>1500){drop(G);secs.delete(k);continue}G.visible=e<1050;if(G.userData.near){G.userData.near.visible=e<330;G.userData.far.visible=e>=330&&e<800}}
    for(let k=Math.max(R.ring?-1:0,a);k<=Math.min(N,b);k++)if(!secs.has(k)){const e=Math.abs((k+.5)*SEC-d);if(e<330)secs.set(k,section(k));else if(e<bd){bd=e;best=k}}if(best!==null)secs.set(best,section(best))}

  /* a course that crosses itself: go by how far a stretch really is, not by metres along the way */
  function nearXZ(){const x=samp(R.x,st.d),z=samp(R.z,st.d),N=Math.floor(R.len/SEC);if(!R.secs)R.secs=Array.from({length:N+1},(_,k)=>{const d=Math.min(R.len,(k+.5)*SEC);return[samp(R.x,d),samp(R.z,d),isBack(k*SEC+1)&&isBack(Math.min(R.len,(k+1)*SEC)-1)]});let best=null,bd=1e9;
    for(const[k,G]of secs){const e=Math.hypot(R.secs[k][0]-x,R.secs[k][1]-z);if(e>1500){drop(G);secs.delete(k);continue}G.visible=e<1050;if(G.userData.near){G.userData.near.visible=e<330;G.userData.far.visible=e>=330&&e<800}}
    for(let k=0;k<=N;k++){if(R.secs[k][2]||secs.has(k))continue;const e=Math.hypot(R.secs[k][0]-x,R.secs[k][1]-z);if(e<330)secs.set(k,section(k));else if(e<1000&&e<bd){bd=e;best=k}}if(best!==null)secs.set(best,section(best))}

  /* ---- painted lines, ditch plants and hydro line near the rider ---- */
  /* at the start, the last metres of the way back lie right behind the rider: draw those too */
  const idx=(a,b,i0)=>{const l=[];for(let i=a;i<b;i++)l.push(i);
    if(R.road&&!R.turn&&on()){ // other parts of the course that meet or cross this one
      const have=new Set(l.map(i=>Math.round(outD(i*STEP)/STEP))),X=R.x[i0],Z=R.z[i0];for(let i=1;i<R.n-1;i++){if(i>=a&&i<b)continue;const dx=R.x[i]-X,dz=R.z[i]-Z;if(dx*dx+dz*dz>4e5||isBack(i*STEP)||have.has(i)||have.has(i+1)||have.has(i-1))continue;l.push(i)}return l}if(R.ring){ // the turning place and the roundabout are drawn as whole shapes; by the start, the road back to Innes is in sight too
      const no=i=>{const d=i*STEP;return d>=R.ring[0]-1||d+STEP>R.turn[0]+1&&d<R.turn[1]},K=i=>Math.round(outD(i*STEP)/STEP),q=l.filter(i=>!no(i)),e0=i0*STEP;
      if(e0<350||e0>R.back[0][0]+R.back[0][2]-900){const have=new Set(q.map(K)),add=i=>{const k=K(i);if(!no(i)&&!have.has(k)&&!have.has(k+1)&&!have.has(k-1)){have.add(k+.5);q.push(i)}};for(let d=R.back[0][0]+R.back[0][2]-2*STEP;d<R.ring[0];d+=STEP)add(Math.floor(d/STEP));if(e0>R.ring[0]-200)for(let i=0;i<220;i++)add(i)}
      return q}
    return l};
  const LN=(d,k)=>{for(const e of R.road[k])if(d>=e[0]&&d<e[1])return e[2];return null};
  const gap=(d,s)=>{for(const g of R.road.gaps)if(d>=g[0]&&d<g[1]&&(!g[2]||g[2]===s))return true;return false};
  function lines(G,i,at,strip,yel,wht){if(PLACES.quiet(i,R.ring?14:25))return;const d=outD(i*STEP),back=isBack(i*STEP);if(!gap(d,0)){const c=LN(d,'centre')||'dash',h=(o,w,on)=>{if(on)strip(G,o-w,.025,o+w,.025,yel)};if(c==='double'){h(-.14,.055,1);h(.14,.055,1)}else if(c==='mixed'){h(back?.14:-.14,.055,1);h(back?-.14:.14,.055,i%2===0)}else h(0,.06,c==='solid'||i%2===0&&true)}
    for(const s of[-1,1]){const w=back?-s:s;if(gap(d,w))continue;const e=LN(d,'edge')||'one';strip(G,(LINE-.06)*s,.025,(LINE+.06)*s,.025,wht);if(e!=='one'){strip(G,3.96*s,.02,4.04*s,.02,wht);if(e==='rumble')for(let k=0;k<8;k++){const f=k/8,A=at(i,3.56*s,.015),B=at(i,3.9*s,.015),A2=at(i+1,3.56*s,.015),B2=at(i+1,3.9*s,.015),L=(p,q,t)=>[mix(p[0],q[0],t),mix(p[1],q[1],t),mix(p[2],q[2],t)];G.quad(L(A,A2,f),L(B,B2,f),L(B,B2,f+.035),L(A,A2,f+.035),C('#666766'),1)}}}}
  function verge(G,a,b,at,nr,i0){const reeds=[],fl=[],low=[],pr=new Geo(),wood=C('#7d7466'),wire=C('#2b2b2b'),ball=sphere(R.x[a+b>>1],R.y[a+b>>1],R.z[a+b>>1],(b-a)*STEP*.6+30),own=o=>{o.userData.own=true;G.add(o)};
    if(P!==S.winter)for(let i=a;i<b;i++){if(PLACES.quiet(i,0))continue;const e=i-i0,n=e<-14?2:e<56?17:e<110?7:3,d=outD(i*STEP),back=isBack(i*STEP);for(const s of[-1,1]){const w=back?-s:s,mown=scene0.mown.some(m=>d>=m[0]&&d<m[1]&&m[2]===w);const wet=.5+.5*noise(d/60+w*40,3);
        for(let k=0;k<n;k++){const q=h2(i*13+k,s*11+k*7),q2=h2(i+k*31,s*5+3),big=e<56?1:1.6,o=s*(mown?rr2(q,7.4,9.6):rr2(q,8.1,12.6)),t=q2*STEP,p=at(i,o,0),p2=at(i+1,o,0),x=mix(p[0],p2[0],q2),z=mix(p[2],p2[2],q2);if(nearRoad(x,z,.6)||paved(x,z)||land(x,z).d<7.3)continue;const ao=Math.abs(o),y=Math.max(R.y[i]-.04-.72*(ao-GRAV)/(OUT-GRAV),ground(x,z))-.07;
          if(mown||ao<8.6){low.push({x,y,z,w:.7*big,h:.16+.22*q2,r:q*20,c:tint.copy(C(P.verge)).multiplyScalar(1.3+.7*q).clone()});continue}
          const h=(.55+.75*wet)*(.65+.5*q2)*Math.min(1,.35+(ao-8.4)/2.4);if(h2(i*3+k,s+9)>.93){const c=['#a65fb4','#e3c23c','#f2f0e6','#e3c23c'][(q*99|0)%4];fl.push({x,y,z,w:.75*big,h:h*1.05,r:q*20,c:C(P===S.autumn&&c==='#a65fb4'?'#8d6a50':c)})}else reeds.push({x,y,z,w:(.8+.5*q)*big,h,r:q*20,c:(sea()?tint.setRGB(1.05+.4*q,.78+.2*q2,.45):tint.setRGB(.6+.34*q,.68+.2*q2,.6)).clone()})}}}
    if(reeds.length)own(inst(cross,reedM,reeds,ball));if(fl.length)own(inst(cross,flowM,fl,ball));if(low.length)own(inst(cross,LM.tuft,low,ball));
    // plain wooden poles: three wires at different heights, a transformer can here and there
    for(let i=a;i<b;i++){if(i%9||PLACES.quiet(i,40))continue;const s=PLACES.pole(i);if(!s)continue;const po=10.6*s,p=at(i,po,-.6);if(land(p[0],p[2]).d<9||nearRoad(p[0],p[2],2))continue;const tl=(h2(i,1)-.5)*.35,H=9.6,h=[H-.1,H-1.5,H-2.9],X=p[0],Y=p[1],Z=p[2];
      pr.stamp(poleS,X,Y,Z,1,H+.5,0,[wood]);if(h2(i,8)<.22)pr.stamp(canS,X+.02,Y+H-2.2,Z,1,1,i,[C('#8f989c')]);
      if(i+9<b&&i+9<R.n-1&&!PLACES.quiet(i+9,40)&&PLACES.pole(i+9)===s){const e=at(i+9,po,-.6);if(land(e[0],e[2]).d>=9)for(const y of h)for(let k=0;k<5;k++){const f=t=>[mix(X,e[0],t),mix(Y+y,e[1]+y,t)-2.2*t*(1-t),mix(Z,e[2],t)],u=f(k/5),v=f((k+1)/5);pr.quad(u,v,[v[0],v[1]+.03,v[2]],[u[0],u[1]+.03,u[2]],wire)}}}
    if(pr.p.length)own(pr.mesh(true))}
  const rr2=(q,a,b)=>a+(b-a)*q,poleS=shape([[cyl(.11,.17,1,0,.5,0,7),0]]),canS=shape([[cyl(.24,.24,.8,.36,0,0,9),0]]);
  /* walls of a building with its own look: stripes, lower band, openings and garage doors. True when no windows should follow. */
  function face(g,sy,e,l,y,h,sg,Wd,L){if(!sy.w)return false;const[x0,z0,x1,z1]=e,tx=(x1-x0)/l,tz=(z1-z0)/l,ox=tz*sg*.05,oz=-tx*sg*.05,q=(a,b,u,v,c,k=1)=>g.quad([x0+tx*a+ox*k,y+u,z0+tz*a+oz*k],[x0+tx*b+ox*k,y+u,z0+tz*b+oz*k],[x0+tx*b+ox*k,y+v,z0+tz*b+oz*k],[x0+tx*a+ox*k,y+v,z0+tz*a+oz*k],C(c));
    if(sy.s){for(let a=0;a<l;a+=2.4)q(a+.6,Math.min(l,a+1.8),-1,h,sy.s);if(l>8)for(let a=5;a<l-4;a+=9)q(a,a+1.4,1.4,2.4,'#30383d',1.5);q(0,l,h-.35,h,'#b5382c',1.6);return true}
    if(sy.b)q(0,l,-1,sy.b[0],sy.b[1]);if(sy.u)q(0,l,sy.b?sy.b[0]:h*.5,h,sy.u);
    if(sy.op){if(l>Math.max(26,Wd*1.15)){for(let a=1;a<l-4.5;a+=5)q(a,a+4.5,1.05,h-.5,'#1d1f21',1.5);return true}q(l/2-2.2,l/2+2.2,0,h*.86,sy.dc||'#e9e9e4');return true}
    if(sy.g&&l>7){const mx=(x0+x1)/2+tz*sg*3,mz=(z0+z1)/2-tx*sg*3,m2=(x0+x1)/2-tz*sg*3,n2=(z0+z1)/2+tx*sg*3;if(land(mx,mz).d<land(m2,n2).d-3)for(let i=0;i<sy.g[1];i++)q(l-3.4*(i+1),l-3.4*i-.6,0,2.35,sy.g[0],1.6)}
    if(sy.u||sy.flat){for(let a=2;a<l-2.5;a+=4)q(a,a+2,h>5?h-2.2:1.3,h>5?h-1:2.5,'#2e3b46',1.6);return true}return false}
  /* greener ditches, darker woods and grey asphalt for this kind of road; the park keeps its own colours */
  const base={},MINE={summer:{road:'#737473',verge:'#6d7d3c',leaf:['#66843a','#728f3e','#5a7a34','#7d9745','#64823b'],fir:'#3f5f3e'},autumn:{road:'#737473',verge:'#8a8644'},winter:{}};
  function palette(){for(const k in MINE)for(const p in MINE[k]){base[k+p]=base[k+p]||S[k][p];S[k][p]=R&&R.road?MINE[k][p]:base[k+p]}}
  return{fine,warp,idx,palette,pt,head,on,face,outD,isBack,setup,build,near,cellCol,plantTrees,lines,verge,ride,TAR,GRAV,OUT,P3,gate};
})();
