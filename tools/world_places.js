/* ---------- Places: lookouts, rock cut, railway, riders. Everything is drawn here; no photos are used ---------- */
const PLACES=(()=>{
  const {paint,rr,cards,inst,KIND,M:LM,sphere,rockM,stoneM,car,human,glossM,Land,groundM,wrap,setSeed}=LOOK.kit;
  let group=null,rail=null;
  /* where a point lies beside one of the special stretches: metres along it, and metres to its side */
  function spot(x,z){for(const p of R.places){if(x<p.bb[0]||x>p.bb[1]||z<p.bb[2]||z>p.bb[3])continue;let m=1e9,n=0;for(let i=p.i0;i<=p.i1;i++){const dx=R.x[i]-x,dz=R.z[i]-z,d=dx*dx+dz*dz;if(d<m){m=d;n=i}}
      const a=Math.max(0,n-1),b=Math.min(R.n-1,n+1),dx=R.x[b]-R.x[a],dz=R.z[b]-R.z[a],l=Math.hypot(dx,dz)||1,ex=x-R.x[n],ez=z-R.z[n],t=n*STEP+(ex*dx+ez*dz)/l;if(t<p.d0-25||t>p.d1+25)continue;return{p,d:t,o:(-ex*dz+ez*dx)/l*p.side}}return null}
  function setup(src){R.version=src.version;R.andes=src.andes;R.dutch=src.dutch;R.turn=src.turn;R.weekend=src.weekend;R.mex=src.mex;R.palm=src.palm;R.paris=src.paris;if(R.mex){const q=R.mex.green,rows=new Map();for(let i=0;i<q.runs.length;i+=3)(rows.get(q.runs[i])||rows.set(q.runs[i],[]).get(q.runs[i])).push(q.runs[i+1],q.runs[i+2]);R.mex.grass=(x,z)=>{const a=rows.get((z-q.z0)/q.step+.5|0),i=(x-q.x0)/q.step+.5|0;if(a)for(let k=0;k<a.length;k+=2)if(i>=a[k]&&i<a[k+1])return true;return false}}R.turns=src.turns||(src.turn?[src.turn]:[]);R.ring=src.ring;R.fine=src.fine;R.back=src.back||(src.turn?[[src.turn[1],1e9,src.turn[0]]]:[]);{const a=samp(R.x,R.len*.25)-samp(R.x,0),b=samp(R.z,R.len*.25)-samp(R.z,0),l=Math.hypot(a,b)||1;LOOK.ROWS.value.set(b/l,-a/l)}R.places=(src.places||[]).map(p=>{const i0=Math.floor(p.d0/STEP)-6,i1=Math.ceil(p.d1/STEP)+6;let a=1e9,b=-1e9,c=1e9,d=-1e9;for(let i=i0;i<=i1;i++){a=Math.min(a,R.x[i]);b=Math.max(b,R.x[i]);c=Math.min(c,R.z[i]);d=Math.max(d,R.z[i])}return{...p,i0,i1,bb:[a-55,b+55,c-55,d+55]}})}
  const ends=(s,k)=>sm(s.p.d0-k,s.p.d0+k*.3,s.d)*(1-sm(s.p.d1-k*.3,s.p.d1+k,s.d));
  /* ground: level under a lookout's lot, raised behind the rock cut */
  function flat(x,z,B,y){if(!R.places||!R.places.length)return y;const s=spot(x,z);if(!s)return y;const e=ends(s,14);
    if(s.p.kind==='lot'&&s.o>3)return mix(y,s.o<34?B-.25:mix(B-.25,Math.min(y,B-4),sm(34,56,s.o)),e);
    if(s.p.kind==='ledge'&&s.o>4)return mix(y,B-.3+3.4*sm(12,19,s.o),e*(1-sm(46,54,s.o)));
    if(s.p.kind==='ledge'&&s.o<-4)return mix(y,Math.min(y,B-.5-.16*Math.max(0,-s.o-8)),e);return y}
  /* 0: plant as usual, 1: nothing here, 2: only low bushes */
  function keep(x,z){if(rail&&railD(x,z)<8||HILLS.bed(x,z))return 1;const s=R.places&&R.places.length?spot(x,z):null;if(!s||s.d<s.p.d0-6||s.d>s.p.d1+6)return 0;
    if(s.p.kind==='lot')return s.o>3&&s.o<46?1:0;if(s.p.kind==='ledge')return s.o>3&&s.o<20?1:s.o<-3?1:0;return 0}
  const norail=(i,s)=>{const d=i*STEP;for(const p of R.places||[])for(const t of[d,p.back-d])if(t>p.d0-15&&t<p.d1+15)return p.kind!=='lake'||(t===d?s:-s)===p.side;return false};
  const quiet=(i,k=25)=>R.turns.some(t=>i*STEP>t[0]-k&&i*STEP<t[1]+k); // the turning place: no lines, poles or arrows
  const lake=i=>(R.places||[]).some(p=>p.kind==='lake'&&[i*STEP,p.back-i*STEP].some(t=>t>p.d0&&t<p.d1));

  /* a point beside the route: t metres along, o metres out on the place's side */
  const beside=(p,t,o,h=0)=>{const nx=-(samp(R.z,t+3)-samp(R.z,t-3)),nz=samp(R.x,t+3)-samp(R.x,t-3),l=Math.hypot(nx,nz)||1,s=o*p.side;return[samp(R.x,t)+nx/l*s,samp(R.y,t)+h,samp(R.z,t)+nz/l*s]};
  const facing=(t,back)=>Math.atan2(-(samp(R.x,t+4)-samp(R.x,t-4)),-(samp(R.z,t+4)-samp(R.z,t-4)))+(back?Math.PI:0);
  const cliffT=paint(512,512,(x,w,h)=>{x.fillStyle='#857a72';x.fillRect(0,0,w,h);const cs=['#92877f','#746c67','#a1968d','#80695d','#96705c','#676260','#b0a89f','#8a7c72'];for(let i=0;i<240;i++){const a=rr(18,80),b=rr(10,40),n=5+(i%3);wrap(x,w,h,rr(0,w),rr(0,h),90,x=>{x.rotate(rr(-.5,.35));x.globalAlpha=rr(.35,.8);x.fillStyle=cs[i%8];x.beginPath();for(let k=0;k<n;k++){const q=k/n*6.283;x.lineTo(Math.cos(q)*a*rr(.7,1),Math.sin(q)*b*rr(.7,1))}x.closePath();x.fill();x.globalAlpha=.55;x.strokeStyle='#3b332e';x.lineWidth=rr(.8,2.4);x.stroke()})}for(let i=0;i<2600;i++){x.globalAlpha=.22;x.fillStyle=i%2?'#2c2622':'#e6dccf';x.fillRect(rr(0,w),rr(0,h),rr(1,5),rr(1,3))}for(let i=0;i<26;i++){const r=rr(10,34);wrap(x,w,h,rr(0,w),rr(0,h),r,x=>{const g=x.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,'rgba(112,124,78,.55)');g.addColorStop(1,'rgba(112,124,78,0)');x.globalAlpha=1;x.fillStyle=g;x.fillRect(-r,-r,2*r,2*r)})}},true);
  // fieldstone with pale mortar, as on the wall at Étienne-Brûlé
  const fieldT=paint(1024,256,(x,w,h)=>{x.fillStyle='#d2cabf';x.fillRect(0,0,w,h);const cs=['#8f8682','#a39389','#7b7472','#b3a294','#94827c','#a7a09b','#86766c','#9d8a80'];const G=[];for(let j=0;j<5;j++)for(let i=0;i<15;i++)G.push([(i+.5+(j%2)*.5+rr(-.22,.22))*w/15,(j+.5+rr(-.2,.2))*h/5]);
    for(const[px,py]of G){const a=rr(34,46),b=rr(24,33),n=7;wrap(x,w,h,px,py,60,x=>{x.rotate(rr(-.35,.35));x.fillStyle=cs[rr(0,8)|0];x.beginPath();for(let k=0;k<n;k++){const q=k/n*6.283;x.lineTo(Math.cos(q)*a*rr(.82,1),Math.sin(q)*b*rr(.82,1))}x.closePath();x.fill();for(let k=0;k<26;k++){x.globalAlpha=.16;x.fillStyle=k%2?'#fff':'#2a2320';x.fillRect(rr(-a*.7,a*.6),rr(-b*.7,b*.6),rr(1,7),rr(1,4))}x.globalAlpha=1})}},true);
  const cliffM=new T.MeshPhongMaterial({map:cliffT,side:T.DoubleSide,flatShading:true,shininess:0,specular:0,color:C('#c9beb6')}),fieldM=new T.MeshLambertMaterial({map:fieldT,side:T.DoubleSide,color:C('#d3ccc6')});
  const textured=(p,u,m)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.computeVertexNormals();const o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=true;return o};
  const signT=(l,r)=>paint(1024,512,(x,w,h)=>{x.fillStyle='#17343a';x.fillRect(0,0,w,h);x.fillStyle='#5fa52f';x.beginPath();x.moveTo(0,0);x.lineTo(w*.4,0);x.lineTo(w*.33,56);x.lineTo(0,56);x.fill();x.fillStyle='#fff';x.font='800 78px Arial,sans-serif';l.forEach((t,i)=>x.fillText(t,60,170+i*88));r.forEach((t,i)=>x.fillText(t,560,170+i*88));x.fillStyle='#cfd4cf';x.fillRect(0,350,w,162);x.fillStyle='#1c5fa8';x.fillRect(456,374,112,112);x.fillStyle='#fff';x.font='800 90px Arial,sans-serif';x.textAlign='center';x.fillText('P',512,462)});
  const parkT=paint(128,192,(x,w,h)=>{x.fillStyle='#14548f';x.fillRect(0,0,w,h);x.strokeStyle='#fff';x.lineWidth=5;x.strokeRect(5,5,w-10,h-10);x.fillStyle='#fff';x.font='800 96px Arial,sans-serif';x.textAlign='center';x.fillText('P',64,118)});
  const plate=(G,m,W,H,q,ry)=>{const o=new T.Mesh(new T.PlaneGeometry(W,H),m);o.position.set(...q);o.rotation.y=ry;o.castShadow=true;G.add(o);return o};
  const post=shape([[box(.2,1.1,.2,0,.55,0),0]]),leg=shape([[box(.14,1,.14,0,.5,0),0]]);

  function build(){if(group){scene.remove(group);group.traverse(o=>{if(o.geometry)o.geometry.dispose()});group=null}buildRail();if(!R.places||!R.places.length)return;group=new T.Group();const snow=P===S.winter;setSeed(23);
    const shrub=(l,q,w,h,c)=>l.push({x:q[0],y:q[1],z:q[2],w,h,r:rr(0,6),c:C(c)}),lf=()=>P.leaf[rr(0,5)|0];
    for(const p of R.places){const G=new T.Group(),bush=[],oak=[],pr=new Geo(),mid=(p.d0+p.d1)/2,c=beside(p,mid,0);G.userData={x:c[0],z:c[2]};const ball=sphere(c[0],c[1],c[2],150);
      if(p.kind==='lot'){
        // the hedge between the road and the lot, with a few young trees
        for(let t=p.d0+12;t<p.d1-14;t+=.62)for(let k=0;k<2;k++){const o=5.7+rr(0,2.9);shrub(bush,beside(p,t+rr(0,.6),o,-.15),rr(1,1.5),rr(.65,1.1),lf())}
        for(const f of[.3,.52,.74])oak.push({t:mix(p.d0,p.d1,f),o:7.2,h:rr(2.6,3.6),k:0});
        // low timber rail along the drop, big open oaks beyond it
        const w=C(snow?'#5a4f49':'#4b3d35');for(let t=p.d0+4;t<p.d1-4;t+=2.4){const a=beside(p,t,30.6,-.2),b=beside(p,t+2.4,30.6,-.2),r=Math.atan2(-(b[2]-a[2]),b[0]-a[0]);pr.stamp(post,a[0],a[1]-.3,a[2],1,.86,r,[w]);const L=Math.hypot(b[0]-a[0],b[2]-a[2]);for(const h of[.62])pr.quad([a[0],a[1]+h-.17,a[2]],[b[0],b[1]+h-.17,b[2]],[b[0],b[1]+h+.17,b[2]],[a[0],a[1]+h+.17,a[2]],w,1.15);pr.quad([a[0],a[1]+.79,a[2]],[b[0],b[1]+.79,b[2]],[b[0]+(b[2]-a[2])/L*.16,b[1]+.79,b[2]-(b[0]-a[0])/L*.16],[a[0]+(b[2]-a[2])/L*.16,a[1]+.79,a[2]-(b[0]-a[0])/L*.16],w,1.5)}
        for(let t=p.d0-4,i=0;t<p.d1+6;t+=rr(12,21),i++)oak.push({t,o:rr(32.5,38),h:rr(6.5,9.5),k:1,wide:1.35});
        for(let t=p.d0;t<p.d1;t+=1.3)shrub(bush,beside(p,t,rr(33,42),-rr(.4,1.6)),rr(1.4,2.4),rr(1,2.2),lf());
        // the lookout's sign, a parking sign and two people at the rail
        const st=p.d1-38,ry=facing(st),m=new T.MeshLambertMaterial({map:signT(p.fr,p.en)}),q=beside(p,st,7.3,1.75);for(const b of[0,1])plate(G,m,3.1,1.55,[q[0]+Math.sin(ry+b*Math.PI)*.05,q[1],q[2]+Math.cos(ry+b*Math.PI)*.05],ry+b*Math.PI);for(const s of[-1.5,1.5])pr.stamp(shape([[box(.15,2.6,.15,0,1.3,0),0]]),q[0]+Math.cos(ry)*s,q[1]-1.9,q[2]-Math.sin(ry)*s,1,1,ry,[C('#23292b')]);
        {const t=st-22,a=beside(p,t,10.2,1.45),r=facing(t);plate(G,new T.MeshLambertMaterial({map:parkT,side:T.DoubleSide}),.6,.9,a,r);pr.stamp(leg,a[0]-Math.sin(r)*.06,a[1]-1.6,a[2]-Math.cos(r)*.06,.6,1.6,r,[C('#2d3234')])}
        for(const[t,col]of[[p.d1-62,'#f2f2ee'],[p.d1-60.8,'#3c6fb8']]){const a=beside(p,t,29.6,-.2),b=beside(p,t,40,0);pr.stamp(human,a[0],a[1],a[2],1,1,Math.atan2(b[0]-a[0],b[2]-a[2]),[C('#2c3340'),C(col),C('#d9a47e'),C('#5b3a22')])}
      }else if(p.kind==='lake'){
        // a line of maples and thick undergrowth on both sides; the water shows between the trunks
        for(let t=p.d0-20;t<p.d1+20;t+=.8)for(const s of[1,-1]){const o=s*rr(5.6,8.6),a=beside(p,t,o,0);if(nearRoad(a[0],a[2],1.5))continue;a[1]=Math.max(ground(a[0],a[2]),samp(R.y,t)-1)-.15;shrub(bush,a,rr(.8,1.5),rr(.4,1.15),lf())}
        for(const s of[1,-1])for(let t=p.d0-20;t<p.d1+20;t+=s>0?rr(4.5,8):rr(2.6,5)){const o=s*rr(8.6,12.5),a=beside(p,t,o,0);if(nearRoad(a[0],a[2],2))continue;oak.push({t,o,h:rr(10,14),k:rr(0,3)|0,y:ground(a[0],a[2])-.2})}
      }else{
        // rock cut with a stone wall on top
        const H=t=>3.35*sm(p.d0,p.d0+16,t)*(1-sm(p.d1-10,p.d1,t))*(.9+.16*noise(t/9,3)),rows=8,st=1.1,n=Math.floor((p.d1-p.d0)/st),V=[],pos=[],uv=[];
        for(let i=0;i<=n;i++){const t=p.d0+i*st,r=[];for(let j=0;j<=rows;j++){const f=j/rows,h=H(t),bulge=(noise(t/2.3,f*3.1+7)*.75+noise(t/.9+4,f*7)*.3)*Math.sin(Math.PI*Math.min(1,f*1.1+.05)),shelf=Math.floor(f*3)/3*.75;r.push([...beside(p,t+noise(f*4,t/3)*.35,8.1+f*.3+shelf*.7+bulge,-.5+f*(h+.5)),t/3.6,f*h/3.6])}V.push(r)}
        for(let i=0;i<n;i++)for(let j=0;j<rows;j++){const a=V[i][j],b=V[i+1][j],c=V[i+1][j+1],d=V[i][j+1];for(const v of(i+j)%2?[a,b,c,a,c,d]:[a,b,d,b,c,d]){pos.push(v[0],v[1],v[2]);uv.push(v[3],v[4])}}G.add(textured(pos,uv,cliffM));
        const cap=new Land(),vc=C(P.verge);for(let i=0;i<n;i++){const t=p.d0+i*st,a=V[i][rows],b=V[i+1][rows],q=(t,o)=>beside(p,t,o,H(t)-.02);cap.quad([a[0],a[1],a[2]],q(t,20),q(t+st,20),[b[0],b[1],b[2]],vc,.95)}G.add(cap.mesh(groundM));
        const wp=[],wu=[],q4=(a,b,c,d,u,v,u2,v2)=>{wp.push(...a,...b,...c,...a,...c,...d);wu.push(u,v,u2,v,u2,v2,u,v,u2,v2,u,v2)};
        for(let t=p.d0+9;t<p.d1-9;t+=1.2){const b0=H(t)-.35,b1=H(t+1.2)-.35,T0=b0+1.45,T1=b1+1.45,Q=(s,o,h)=>beside(p,s,o,h),u=t/4.4,u2=(t+1.2)/4.4;for(const o of[10.1,10.6])q4(Q(t,o,b0),Q(t+1.2,o,b1),Q(t+1.2,o,T1),Q(t,o,T0),u,0,u2,1.2);q4(Q(t,10.02,T0),Q(t+1.2,10.02,T1),Q(t+1.2,10.68,T1),Q(t,10.68,T0),u,.1,u2,.6)}G.add(textured(wp,wu,fieldM));
        for(let t=p.d0+4;t<p.d1-3;t+=rr(1.6,3.4))oak.push({t,o:rr(11.8,18.5),h:rr(8,12),k:rr(0,3)|0,up:H(t)-.2});
        // brush at the foot of the rock, some in flower, and across the road down to the view
        for(let t=p.d0-6;t<p.d1+8;t+=.5){shrub(bush,beside(p,t,rr(5.9,7.7),-.2),rr(.9,1.6),rr(.45,1.15),lf());if(rr(0,1)<.14)shrub(bush,beside(p,t,rr(5.7,7),-.1),.7,.5,snow?'#8d8079':'#cdbb35')}
        for(let t=p.d0-18;t<p.d1+18;t+=.55)for(let k=0;k<3;k++){const o=6.3+20*rr(0,1)**1.6,a=beside(p,t,-o,0);a[1]=ground(a[0],a[2])-.15;shrub(bush,a,rr(1.2,2.4),rr(.6,1.2)+(o>14?rr(0,1.3):0),lf())}
        for(let t=p.d0-14;t<p.d1+14;t+=rr(9,16)){const o=rr(12,22),a=beside(p,t,-o,0);oak.push({t,o:-o,h:rr(3,4.8),k:1,y:ground(a[0],a[2])-.1})}
      }
      KIND.forEach((k,i)=>{const l=oak.filter(t=>t.k===i).map(t=>{const a=beside(p,t.t,t.o,t.up??-.3);return{x:a[0],y:t.y??a[1],z:a[2],w:t.h*(t.wide||1.05),h:t.h,r:rr(0,6),c:C(lf())}});if(!l.length)return;const f=snow?KIND[4]:k;G.add(inst(f.leaf,snow?LM.twig:k.m,l,ball,true));G.add(inst(f.trunk,LM.bark,l.map(t=>({...t,w:t.w*.8,c:0})),ball,true))});
      if(bush.length)G.add(inst(KIND[5].leaf,snow?LM.twig:LM.leaf,bush,ball,true));if(pr.p.length)G.add(pr.mesh(true));group.add(G)}
    scene.add(group)}

  /* ---- the railway: ballast, ties, rails and the level crossing ---- */
  let RL=null;
  const railD=(x,z)=>{let b=1e9;for(let i=1;i<RL.length;i++){const a=RL[i-1],dx=RL[i][0]-a[0],dz=RL[i][1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);b=Math.min(b,Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz))}return b};
  function buildRail(){if(rail){scene.remove(rail);rail.traverse(o=>{if(o.geometry)o.geometry.dispose()});rail=null}RL=null;if(!useMap||!MAP.rail)return;RL=[];for(let i=0;i<MAP.rail.length;i+=2)RL.push([MAP.rail[i],MAP.rail[i+1]]);
    rail=new T.Group();const g=new Geo(),pr=new Geo(),l=line(MAP.rail,2.5),snow=P===S.winter,stone=C(snow?'#d9dde1':'#8b857d'),tie=C('#4d4038'),steel=C('#9a8f86'),top=C('#c9ced2'),plank=C('#3c3a3b');
    const e=(q,s,h)=>{const x=q[0]+q[2]*s,z=q[1]+q[3]*s,L=land(q[0],q[1]);return[x,mix(L.b,ground(q[0],q[1])+.55,sm(9,34,L.d))+h,z]};let ci=0,cm=1e9;
    l.forEach((q,i)=>{const d=land(q[0],q[1]).d;if(d<cm){cm=d;ci=i}});rail.userData={x:l[ci][0],z:l[ci][1]};
    for(let i=0;i+1<l.length;i++){const a=l[i],b=l[i+1],near=Math.abs(i-ci)*2.5,on=land(a[0],a[1]).d<(R.road?7.2:4.4)&&land(b[0],b[1]).d<(R.road?7.8:5);if(near>700)continue;
      if(!on){g.quad(e(a,-1.7,-.06),e(a,1.7,-.06),e(b,1.7,-.06),e(b,-1.7,-.06),stone,.94+.12*h2(i,3));for(const s of[-1,1])g.quad(e(a,1.7*s,-.06),e(a,3.3*s,-.85),e(b,3.3*s,-.85),e(b,1.7*s,-.06),stone,.82);
        if(near<240)for(const f of[.12,.37,.62,.87]){const q=[mix(a[0],b[0],f),mix(a[1],b[1],f),a[2],a[3]],q2=[q[0]+(b[0]-a[0])*.09,q[1]+(b[1]-a[1])*.09,a[2],a[3]];pr.quad(e(q,-1.28,.0),e(q,1.28,.0),e(q2,1.28,.0),e(q2,-1.28,.0),tie,.85+.3*h2(i,f*9))}}
      else pr.quad(e(a,-1.5,.035),e(a,1.5,.035),e(b,1.5,.035),e(b,-1.5,.035),plank);
      for(const s of[-.75,.75]){const h=on?.05:.17;pr.quad(e(a,s-.05,h),e(a,s+.05,h),e(b,s+.05,h),e(b,s-.05,h),top);if(!on)for(const k of[-.05,.05])pr.quad(e(a,s+k,0),e(a,s+k,h),e(b,s+k,h),e(b,s+k,0),steel)}}
    const X=paint(256,256,(x,w)=>{x.clearRect(0,0,w,w);x.translate(128,128);for(const a of[-.79,.79]){x.save();x.rotate(a);x.fillStyle='#c4161c';x.fillRect(-126,-23,252,46);x.fillStyle='#fff';x.fillRect(-119,-16,238,32);x.restore()}}),xm=new T.MeshLambertMaterial({map:X,alphaTest:.5,side:T.DoubleSide});
    // signs on the right of each direction, both passes
    for(let i=2;i<R.n-2&&!R.road;i++){const a=RL,h=railD(R.x[i],R.z[i]);if(h>3||railD(R.x[i-1],R.z[i-1])<h||railD(R.x[i+1],R.z[i+1])<=h||i>R.n/2)continue;
      for(const s of[1,-1]){const t=i*STEP-s*8,q=beside({side:1},t,5.6*s,0),ry=facing(t,s<0),f=[Math.sin(ry),Math.cos(ry)],r=[Math.cos(ry),-Math.sin(ry)];pr.stamp(shape([[cyl(.06,.08,4.2,0,2.1,0,8),0],[box(.5,.5,.5,0,.1,0),1],[box(1.3,.07,.07,0,2.65,0),0]]),q[0],q[1]-.3,q[2],1,1,ry,[C('#c8ccce'),C('#9b9a96')]);
        plate(rail,xm,1.25,1.25,[q[0]+f[0]*.12,q[1]+3.5,q[2]+f[1]*.12],ry);for(const k of[-.55,.55]){const o=[q[0]+r[0]*k,q[1]+2.35,q[2]+r[1]*k];pr.stamp(shape([[new T.CylinderGeometry(.3,.3,.05,16).rotateX(1.5708),0],[new T.CylinderGeometry(.12,.12,.07,12).rotateX(1.5708).translate(0,0,.02),1]]),...o,1,1,ry,[C('#17191b'),C('#8e1b1f')])}}}
    if(g.p.length){const o=g.mesh(false);rail.add(o)}rail.add(pr.mesh(true));scene.add(rail)}
  const pole=i=>{if(!useMap||!MAP.poles)return 1;const d=i*STEP;for(const[a,b,s]of MAP.poles)if(d>=a-3&&d<=b+3)return s;return R.road?0:1};
  const label=(t,x,z)=>{let m=1e9,k=0;for(let i=0;i<R.n;i+=3){const d=(R.x[i]-x)**2+(R.z[i]-z)**2;if(d<m){m=d;k=i}}return board(t,x,ground(x,z)+2,z,Math.atan2(R.x[k]-x,R.z[k]-z),.62,'#1f3b2d','#f3efdf')};
  const near=(x,z)=>{for(const g of[...(group?group.children:[]),rail])if(g)g.visible=Math.hypot(g.userData.x-x,g.userData.z-z)<(g===rail?900:750)};
  return{cliffM,quiet,setup,flat,keep,norail,lake,build,pole,label,near,spot};
})();

/* ---------- Riders: outfits by colour only ---------- */
const RIDER=(()=>{
  const base={band:null,glove:null,lens:'#2b2f33',shorts:'#141518',sock:'#f0f0ec',shoe:'#1a1b1e',fork:'#15161a',vent:'#26292d',w:1,sh:1,limb:1,wall:'#33363a'};
  /* eleven riders; the words are what the picker shows */
  const KITS={navy:{label:'Navy',jersey:'#1c2a47',trim:'#141d31',helmet:'#17191c',vent:'#3a3f45',lens:'#e8641b',sock:'#17181b',frame:'#17181b',fork:'#17181b',skin:'#c98f6b',hair:'#3a2a20'},
    grey:{label:'Grey',jersey:'#6f7076',trim:'#5a5b61',band:'#17181b',helmet:'#f1f1ee',lens:'#2f8fc4',sock:'#25455e',shoe:'#c3191f',glove:'#2a2b2f',frame:'#1b3fa8',skin:'#dca888',hair:'#6b4630'},
    olive:{label:'Olive',jersey:'#41463a',trim:'#15161a',cuff:'#e0604f',helmet:'#f4f4f2',vent:'#1d1f22',lens:'#30363c',shorts:'#131417',sock:'#f3f3f1',shoe:'#17181b',frame:'#435a62',fork:'#a9bf3c',wall:'#b98b5e',watch:'#17181b',skin:'#d3a07e',hair:'#17120f',beard:'#17120f',full:1,w:1.24,sh:1.09,limb:1.17},
    ruby:{label:'Onyx',jersey:'#25272c',trim:'#17181b',helmet:'#1b1c20',vent:'#a8293b',lens:'#2f86a6',shorts:'#121316',sock:'#f5f5f3',dots:'#3a3037',shoe:'#f6f6f4',frame:'#2b2d32',fork:'#a8293b',skin:'#e2ae8e',hair:'#d9b36c',pony:1,long:1,smile:1,w:.88,sh:.95,limb:.94},
    sunny:{label:'Sunny',jersey:'#f2c21a',trim:'#1d1f22',helmet:'#1b1c1f',lens:'#1c1d20',sock:'#f2c21a',glove:'#1d1f22',frame:'#e3b412',skin:'#7a4a30',hair:'#191412'},
    forest:{label:'Forest',jersey:'#23583d',trim:'#173b29',band:'#d9c78e',helmet:'#d9c78e',vent:'#4b4a3d',lens:'#8a5a1f',frame:'#23583d',sock:'#d9c78e',skin:'#dba888',hair:'#a9a49b',beard:'#b9b5ac',w:1.08},
    coral:{label:'Coral',jersey:'#ef6f5e',trim:'#3a3e57',band:'#f9d6c4',helmet:'#3a3e57',lens:'#ef6f5e',shorts:'#2b2e42',frame:'#ef6f5e',skin:'#8d5a3c',hair:'#1d1614',pony:1,w:.9},
    stripe:{label:'Stripes',jersey:'#f3f2ee',trim:'#17181b',hoop:'#17181b',helmet:'#f3f2ee',lens:'#c3191f',sock:'#17181b',shoe:'#f3f2ee',frame:'#c3191f',skin:'#e3b797',hair:'#c9994f',long:1},
    ember:{label:'Ember',jersey:'#e0701c',trim:'#22252b',hoop:'#c4540f',helmet:'#e0701c',lens:'#22252b',glove:'#22252b',frame:'#22252b',skin:'#b97c55',hair:'#23180f',beard:'#2a1c13',w:1.05},
    violet:{label:'Violet',jersey:'#5b3a9c',trim:'#39226a',band:'#4fc3c0',helmet:'#4fc3c0',lens:'#39226a',sock:'#4fc3c0',frame:'#5b3a9c',skin:'#e6b99b',hair:'#8c3b1c',pony:1,w:.92},
    sky:{label:'Sky',jersey:'#59a9de',trim:'#eef4f8',band:'#eef4f8',helmet:'#eef4f8',lens:'#59a9de',shorts:'#1d2f4d',frame:'#59a9de',skin:'#c99a72',hair:'#1a1411',long:1},
    ghost:{label:'Silvio',jersey:'#c4161f',trim:'#a3121a',helmet:'#c8161e',vent:'#15161a',ribs:1,lens:'#7a2a86',rims:'#f4f4f2',shorts:'#141518',sock:'#17181b',shoe:'#17181b',frame:'#15161a',fork:'#15161a',skin:'#cf9874',hair:'#b58d72',stubble:'#ad9483',w:.94,sh:1,limb:.98}}; // not in the picker: he comes to challenge you, see world_rival.js
  for(const k in KITS)KITS[k]={...base,...KITS[k]};
  const mat=new T.MeshPhongMaterial({vertexColors:true,shininess:12,specular:0x141414});
  let LOW=false; // the light version: fewer sides, no spokes
  class Mesh3{constructor(){this.p=[];this.n=[];this.c=[]}
    v(p,n,c){this.p.push(...p);this.n.push(...n);this.c.push(c.r,c.g,c.b)}
    /* rings along a path: [point, half width, half depth, colour from here on] */
    loft(rs,n=12,side=[1,0,0]){if(LOW)n=n>16?10:n>8?6:4;const S=new T.Vector3(...side),ring=rs.map((r,i)=>{const a=rs[Math.max(0,i-1)][0],b=rs[Math.min(rs.length-1,i+1)][0],t=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize(),u=S.clone().addScaledVector(t,-S.dot(t)).normalize(),w=new T.Vector3().crossVectors(t,u);return Array.from({length:n},(_,k)=>{const q=k/n*6.2832,c=Math.cos(q),s=Math.sin(q),N=u.clone().multiplyScalar(c/r[1]).addScaledVector(w,s/r[2]).normalize();return[[0,1,2].map(j=>r[0][j]+u.getComponent(j)*c*r[1]+w.getComponent(j)*s*r[2]),N.toArray()]})});
      for(let i=0;i+1<rs.length;i++){const c=C(rs[i][3]);for(let k=0;k<n;k++){const a=ring[i][k],b=ring[i][(k+1)%n],d=ring[i+1][k],e=ring[i+1][(k+1)%n];for(const q of[a,b,e,a,e,d])this.v(q[0],q[1],c)}}
      for(const[i,s]of[[0,-1],[rs.length-1,1]]){const a=rs[i][0],b=rs[i-s][0],t=new T.Vector3(a[0]-b[0],a[1]-b[1],a[2]-b[2]).normalize().toArray(),c=C(rs[Math.min(i,rs.length-2)][3]);for(let k=0;k<n;k++)for(const q of[ring[i][k][0],ring[i][(k+1)%n][0],a])this.v(q,t,c)}return this}
    ball(o,r,col,rot=[0,0,0],keep){const g=new T.SphereGeometry(1,LOW?8:16,LOW?6:12).scale(...r).rotateX(rot[0]).rotateY(rot[1]).toNonIndexed(),a=g.attributes.position.array,n=g.attributes.normal.array,c=C(col);for(let i=0;i<a.length;i+=9){if(keep&&!keep([(a[i]+a[i+3]+a[i+6])/3,(a[i+1]+a[i+4]+a[i+7])/3,(a[i+2]+a[i+5]+a[i+8])/3]))continue;for(let j=i;j<i+9;j+=3)this.v([a[j]+o[0],a[j+1]+o[1],a[j+2]+o[2]],[n[j],n[j+1],n[j+2]],c)}return this}
    rod(a,b,r,col,r2,n=8){const s=Math.abs(b[0]-a[0])>.7*Math.hypot(b[1]-a[1],b[2]-a[2],b[0]-a[0])?[0,1,0]:[1,0,0];return this.loft([[a,r,r,col],[b,r2||r,r2||r,col]],n,s)}
    path(l,r,col,n=8,side=[1,0,0]){return this.loft(l.map(q=>[q,r,r,col]),n,side)}
    mesh(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));const o=new T.Mesh(g,mat.clone());o.material.side=T.DoubleSide;o.castShadow=true;o.receiveShadow=true;return o}}
  const V3=(x,y,z)=>new T.Vector3(x,y,z),UP=V3(0,1,0),t0=V3();
  /* ---- taking a corner. Only the drawing: nothing here touches speed, distance or the trainer ----
     The bars turn by the true angle for the corner and the lean (wheelbase 1 m, head tube 17 degrees from upright),
     shown about three times as large at speed so that it can be seen from behind, never past 26 degrees. Going in,
     they flick the other way for a moment (countersteering). The rider looks round the bend with the head held
     nearly level, turns the shoulders after it, stays more upright than the bicycle in slow tight turns, bends the
     inside elbow, and in a fast bend stops pedalling with the outside foot down and the inside knee out. */
  const PIVOT=V3(0,.83,.35),AXIS=V3(0,.956,-.292),STRAIGHT={steer:0,look:0,twist:0,tip:0,level:0,side:0,knee:0};
  const ease=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)},wrap=a=>a-Math.round(a/6.28318)*6.28318;
  function turner(){const t={...STRAIGHT};let was=null,k=0,lean0=0,flick=0,held=false,shown=null,cr0=0;
    /* at: where the bicycle is drawn, head: which way it points, lean: how far over (left is below nought), v: m/s, cr: the pedals, free: may it stop pedalling (a track bike may not) */
    return{t,step(dt,at,head,lean,v,cr,free=true){
      const far=was&&Math.hypot(at.x-was[0],at.z-was[1]);
      if(!was||far>12){was=[at.x,at.z,head];k=flick=0;lean0=lean;shown=cr;cr0=cr;held=false;Object.assign(t,STRAIGHT,{crank:undefined});return t}
      if(!(dt>0))return t;
      if(far>.01){k+=(clamp(wrap(head-was[2])/far,-.4,.4)-k)*Math.min(1,dt*8);was=[at.x,at.z,head]}else k*=1-Math.min(1,dt*2);
      flick+=((v>2.5?clamp((lean-lean0)/dt*.13,-.07,.07):0)-flick)*Math.min(1,dt*9);lean0=lean;
      const real=Math.atan(k*Math.cos(lean)/.956),slow=1-ease(3,7,v);
      t.steer=.45*Math.tanh(3*real/.45)+flick;
      t.look=clamp(k*(3+v),-.65,.65);t.twist=t.look*.3;
      t.tip=lean*(.08-.5*slow);t.level=-.65*lean-t.tip;
      t.side=k>.004?1:k<-.004?-1:0;const fast=free&&ease(.22,.36,Math.abs(lean));t.knee=.09*(fast||0);
      held=free&&t.side!==0&&Math.abs(lean)>(held?.24:.3);
      const d=cr-cr0;cr0=cr;
      if(held)shown+=wrap((t.side>0?3.14159:0)-shown)*Math.min(1,dt*7);else shown+=d+wrap(cr-shown-d)*Math.min(1,dt*4);
      t.crank=shown;return t}}}
  /* the head, shoulders and arms are one mesh: each corner of it is moved by how much of each movement it takes part in */
  function body(mesh,n0,n1,n2){const P=mesh.geometry.attributes.position,N=mesh.geometry.attributes.normal,p0=P.array.slice(),m0=N.array.slice(),n=P.count,arm=new Float32Array(n),up=new Float32Array(n),head=new Float32Array(n);
    for(let i=0;i<n;i++){const y=p0[3*i+1],z=p0[3*i+2],a=i>=n1&&i<n2;arm[i]=a?clamp((z-.22)/.31,0,1):0;up[i]=a||i>=n2?1:ease(.96,1.36,y);head[i]=i>=n2?1:i>=n0&&i<n1?ease(1.42,1.52,y):0}
    const v=V3(),m=V3(),q=new T.Quaternion(),o=V3(),Z=V3(0,0,1),NECK=V3(0,1.44,.3),HIPS=V3(0,.97,-.2);let last='0';
    const turn=(about,axis,a)=>{if(!a)return;q.setFromAxisAngle(axis,a);v.sub(about).applyQuaternion(q).add(about);m.applyQuaternion(q)};
    return t=>{const key=[t.steer,t.look,t.twist,t.tip,t.level].map(x=>Math.round(x*200)||0).join();if(key===last||last==='0'&&key==='0,0,0,0,0')return;last=key;
      for(let i=0;i<n;i++){v.fromArray(p0,3*i);m.fromArray(m0,3*i);const a=arm[i],h=head[i],u=up[i]*(1-a),x=v.x;
        if(h){turn(NECK,Z,t.level*h);turn(NECK,UP,t.look*h)}
        if(u){turn(HIPS,UP,t.twist*u);turn(HIPS,Z,t.tip*u)}
        if(a){o.copy(v);turn(PIVOT,AXIS,t.steer*a);const e=4*a*(1-a),inner=x*t.steer>0,c=Math.abs(t.steer)*(inner?.2:.05);v.x+=Math.sign(x)*e*c*.5;v.y-=e*c}
        P.setXYZ(i,v.x,v.y,v.z);N.setXYZ(i,m.x,m.y,m.z)}
      P.needsUpdate=N.needsUpdate=true}}
  function make(key){const k=KITS[key]||KITS.navy,g=new T.Group(),B=new Mesh3(),F=new Mesh3(),dk='#1b1c1f',BBr=[0,.28,-.06],ST=[0,.8,-.2],HD=[0,.83,.35],HB=[0,.68,.39];
    // bike
    B.rod(BBr,ST,.021,k.frame).rod(ST,HD,.019,k.frame).rod(BBr,HB,.031,k.frame,.027).rod(HB,HD,.026,k.frame).rod(ST,[0,.94,-.238],.014,dk);for(const s of[-.05,.05])B.rod([s,.34,-.5],[s*.5,.28,-.08],.012,k.frame).rod([s,.34,-.5],[s*.4,.76,-.19],.009,k.frame);for(const s of[-.05,.05])F.rod([s,.34,.5],[s*.6,.67,.4],.013,k.fork,.017);
    F.rod(HD,[0,.93,.43],.016,dk);F.path([[-.2,.93,.44],[0,.935,.43],[.2,.93,.44]],.014,dk,8,[0,1,0]);for(const s of[-.205,.205]){F.path([[s,.93,.44],[s,.945,.52],[s,.9,.585],[s,.82,.57],[s,.79,.5]],.013,dk);F.loft([[[s,.93,.52],.018,.02,dk],[[s,.985,.575],.016,.018,dk],[[s,1.0,.585],.012,.012,dk]])}
    B.loft([[[0,.955,-.37],.075,.022,dk],[[0,.962,-.28],.07,.022,dk],[[0,.955,-.17],.03,.018,dk],[[0,.948,-.1],.014,.012,dk]],10);B.loft([[[0,.37,.02],.035,.035,'#e9ecee'],[[0,.52,.12],.035,.035,'#e9ecee'],[[0,.54,.135],.018,.018,dk],[[0,.565,.15],.016,.016,dk]],10);
    B.loft([[[.045,.28,-.06],.095,.095,'#2b2d31'],[[.055,.28,-.06],.095,.095,'#2b2d31']],20,[0,1,0]);
    // torso along the spine, leaning onto the bars
    const J=k.jersey,b=k.band||J,h=k.hoop||J,W=k.w,Q=k.sh,E=k.limb,arm=k.long?J:k.skin,U=new Mesh3();U.loft([[[0,.93,-.24],.13*W,.12*W,k.shorts],[[0,1.0,-.2],.15*W,.125*W,k.shorts],[[0,1.055,-.15],.142*W,.115*W,J],[[0,1.1,-.108],.141*W,.114*W,h],[[0,1.15,-.06],.14*W,.112*W,J],[[0,1.195,-.005],.149*W,.114*W,h],[[0,1.235,.05],.158*Math.max(Q,Math.min(W,1.16*Q)),.115*Q,b],[[0,1.27,.1],.167*Q,.113*Q,h],[[0,1.3,.14],.175*Q,.112*Q,J],[[0,1.35,.21],.172*Q,.095*Q,J],[[0,1.395,.265],.11,.07,k.trim],[[0,1.425,.295],.062,.058,k.trim]],18);
    const n0=U.p.length/3;
    U.loft([[[0,1.4,.27],.05,.052,k.skin],[[0,1.5,.35],.048,.052,k.skin]],12);
    const n1=U.p.length/3;
    for(const s of[-1,1]){U.loft([[[.12*s,1.355,.2],.055*E,.07*E,J],[[.185*s*Q,1.33,.235],.062*E,.066*E,J],[[.225*s*Q,1.24,.3],.052*E,.054*E,k.trim],...(k.cuff?[[[.2275*s*Q,1.231,.3055],.0515*E,.0535*E,k.cuff],[[.2295*s*Q,1.224,.3095],.051*E,.053*E,k.trim]]:[]),[[.232*s*Q,1.215,.315],.043*E,.045*E,arm],[[.245*s*Q,1.14,.36],.036*E,.038*E,arm],[[.235*s,1.07,.45],.034*E,.034*E,arm],[[.212*s,1.0,.535],.024,.025,k.glove||k.skin],[[.207*s,.985,.565],.03,.027,k.glove||k.skin],[[.206*s,.965,.6],.018,.022,k.skin]],12)}
    if(k.watch)U.rod([.2195,1.031,.499],[.2165,1.019,.513],.0315,k.watch,0,12);
    const n2=U.p.length/3;
    // head: face, hair, glasses, helmet with vents
    const hz=.385,hy=1.575;U.ball([0,hy,hz],[.074,.098,.09],k.skin,[.25,0]);U.ball([0,hy-.055,hz+.045],[.05,.045,.05],k.skin);U.ball([0,hy+.005,hz-.022],[.079,.085,.083],k.hair);if(k.beard&&!k.full)U.ball([0,hy-.062,hz+.046],[.057,.046,.052],k.beard).ball([0,hy-.03,hz-.0],[.077,.05,.062],k.beard);if(k.full){U.ball([0,hy-.068,hz+.034],[.058,.042,.052],k.beard).ball([0,hy-.036,hz+.006],[.0775,.05,.062],k.beard);U.ball([0,hy-.03,hz+.09],[.017,.026,.02],k.skin);for(const s of[-1,1])U.ball([.036*s,hy-.024,hz+.053],[.03,.02,.024],k.skin);U.loft([[[-.032,hy-.056,hz+.083],.006,.007,k.beard],[[0,hy-.049,hz+.094],.007,.009,k.beard],[[.032,hy-.056,hz+.083],.006,.007,k.beard]],8,[0,1,0]);U.ball([0,hy-.067,hz+.0845],[.024,.0065,.009],'#e9ddd4')}if(k.smile){U.ball([0,hy-.03,hz+.09],[.014,.022,.016],k.skin).ball([0,hy-.069,hz+.083],[.026,.0085,.009],'#c4646a').ball([0,hy-.0675,hz+.0875],[.02,.0045,.007],'#fbf6f1');for(const s of[-1,1])U.loft([[[.071*s,hy+.03,hz+.03],.007,.012,k.hair],[[.075*s,hy-.02,hz+.02],.008,.013,k.hair],[[.066*s,hy-.075,hz+.005],.004,.006,k.hair]],8)}if(k.pony)U.loft([[[0,hy-.005,hz-.1],.026,.026,k.hair],[[0,hy-.03,hz-.17],.036,.032,k.hair],[[0,hy-.11,hz-.225],.034,.028,k.hair],[[0,hy-.2,hz-.235],.012,.012,k.hair]],10);if(k.stubble){U.ball([0,hy-.064,hz+.0405],[.0525,.041,.0525],k.stubble).ball([0,hy-.04,hz+.003],[.0755,.046,.066],k.stubble);U.ball([0,hy-.03,hz+.058],[.05,.034,.036],k.skin);U.loft([[[-.028,hy-.047,hz+.078],.004,.004,k.stubble],[[-.014,hy-.037,hz+.093],.006,.006,k.stubble],[[.014,hy-.037,hz+.093],.006,.006,k.stubble],[[.028,hy-.047,hz+.078],.004,.004,k.stubble]],8,[0,1,0]);U.ball([0,hy-.05,hz+.0885],[.02,.0045,.007],'#b06d5e');
      U.loft([[[0,hy+.03,hz+.084],.008,.008,k.skin],[[0,hy+.005,hz+.103],.0085,.01,k.skin],[[0,hy-.012,hz+.109],.0125,.0105,k.skin],[[0,hy-.022,hz+.1],.011,.007,k.skin]],10)}
    if(k.rims)for(const s of[-1,1]){U.ball([.034*s,hy+.01,hz+.082],[.032,.021,.021],k.lens,[0,.35*s]);U.path([[.006*s,hy+.027,hz+.108],[.036*s,hy+.033,hz+.1],[.066*s,hy+.027,hz+.072],[.076*s,hy+.018,hz+.03]],.0055,dk);U.path([[.008*s,hy+.012,hz+.108],[.016*s,hy-.006,hz+.104],[.036*s,hy-.013,hz+.099],[.056*s,hy-.004,hz+.084],[.07*s,hy+.016,hz+.058]],.005,k.rims)}
    else U.ball([0,hy+.008,hz+.074],[.071,.024,.028],k.lens);for(const s of[-1,1])U.rod([.068*s,hy+.012,hz+.07],[.076*s,hy+.015,hz-.02],.005,dk);
    U.ball([0,hy+.052,hz-.012],[.098,.088,.142],k.helmet,[.16,0],p=>p[1]>-.024-.12*p[2]*0);
    /* thick ribs that run to a point above the forehead, and openings in the side */
    if(k.ribs){const on=(x,t,o=1)=>{const e=Math.sqrt(Math.max(.02,1-(x/.098)**2))*o,y=.088*e*Math.sin(t),z=.142*e*Math.cos(t);return[x,hy+.052+y*.987-z*.159,hz-.012+y*.159+z*.987]};
      for(const q of[-.078,-.04,0,.04,.078])U.loft([[.34,.003],[.6,.009],[1,.0135],[1.5,.0145],[2.1,.0125],[2.6,.004]].map(([t,r])=>[on(q*(t<1?.72+.28*(t-.34)/.66:t>1.5?1-.4*(t-1.5):1),t,1.0),r,.012,k.vent]),8);
      for(const s of[-1,1])for(const[t,l]of[[.75,.03],[1.45,.034],[2.15,.028]]){const z=.142*.93*Math.cos(t);U.ball([.0845*s*Math.sqrt(1-(z/.16)**2),hy+.075-z*.16,hz-.012+z],[.009,.011,l*.75],k.vent,[.16,.0])}}
    else for(const q of[-.062,-.032,0,.032,.062]){const e=Math.sqrt(Math.max(.05,1-(q/.098)**2));U.ball([q,hy+.052+.088*e*.93-.004,hz-.01],[.0085,.012,.088*e+.02],k.vent,[.16,0])}for(const s of[-1,1])U.path([[.082*s,hy+.03,hz+.01],[.06*s,hy-.06,hz+.035],[0,hy-.098,hz+.05]],.004,dk);
    const bm=B.mesh(),um=U.mesh();g.add(bm,um);
    const fork=new T.Group(),front=new T.Group(),fm=F.mesh();fork.position.copy(PIVOT);front.position.copy(PIVOT).negate();front.add(fm);fork.add(front);g.add(fork);
    // wheels
    const wh=[-.5,.5].map(z=>{const W=new Mesh3(),h=new T.Group(),N=LOW?14:28;for(let i=0;i<N;i++){const a=i/N*6.2832,c=(i+1)/N*6.2832,q=(t,r)=>[0,Math.cos(t)*r,Math.sin(t)*r];W.rod(q(a,.327),q(c,.327),.0135,'#141416',0,6);W.rod(q(a,.304),q(c,.304),.009,k.wall,0,5)}if(!LOW)for(let i=0;i<20;i++){const a=i/20*6.2832,s=i%2?.022:-.022;W.rod([s,Math.cos(a+.25)*.02,Math.sin(a+.25)*.02],[0,Math.cos(a)*.3,Math.sin(a)*.3],.0016,'#9aa0a5',0,3)}W.rod([-.045,0,0],[.045,0,0],.02,dk);W.rod([-.04,0,0],[-.036,0,0],.075,'#8b9095',0,18);h.add(W.mesh());h.position.set(0,.34,z);(z>0?front:g).add(h);return h});
    // legs: unit-length pieces, posed every frame
    const piece=(rs,dots)=>{const G=new Mesh3().loft(rs.map(r=>[[0,r[0]-.5,0],r[1],r[2]||r[1],r[3]]),12);if(dots)for(let i=0;i<18;i++){const a=i*2.4,y=.71+(i%6)*.048;G.ball([Math.cos(a)*.0335,y-.5,Math.sin(a)*.0355],[.0062,.014,.0062],dots)}const q=G.mesh();g.add(q);return q};
    const L=[-1,1].map(s=>({s,th:piece([[0,.085*E,.09*E,k.shorts],[.3,.084*E,.09*E,k.shorts],[.62,.07*E,.074*E,k.skin],[.64,.066*E,.07*E,k.skin],[.97,.053*E,.056*E,k.skin],[1.03,.047,.05,k.skin],[1.07,.026,.028,k.skin]]),sh:piece([[-.05,.03,.032,k.skin],[-.01,.05*E,.053*E,k.skin],[.25,.052*E,.06*E,k.skin],[.66,.035*E,.037*E,k.sock],[.68,.036*E,.038*E,k.sock],[1,.031,.034,k.sock]],k.dots),ft:(()=>{const q=new Mesh3().loft([[[0,.03,-.11],.03,.035,k.shoe],[[0,.02,-.05],.042,.05,k.shoe],[[0,.0,.05],.046,.035,k.shoe],[[0,-.01,.13],.038,.024,k.shoe],[[0,-.012,.165],.018,.014,k.shoe]],12).mesh();g.add(q);return q})(),cr:piece([[0,.014,.014,'#2b2d31'],[1,.011,.011,'#2b2d31']])}));
    const lay=(o,a,b)=>{t0.subVectors(b,a);const l=t0.length();o.position.addVectors(a,b).multiplyScalar(.5);o.scale.set(1,l,1);o.quaternion.setFromUnitVectors(UP,t0.normalize())};
    const bend=body(um,n0,n1,n2);
    const pose=(cr,roll,t=STRAIGHT)=>{wh.forEach(w=>w.rotation.x=roll%6.28318);fork.quaternion.setFromAxisAngle(AXIS,t.steer);bend(t);if(t.crank!==undefined)cr=t.crank;for(const l of L){const a=cr+(l.s>0?Math.PI:0),px=.115*l.s,pd=V3(px,BBr[1]+Math.cos(a)*.17,BBr[2]+Math.sin(a)*.17),an=V3(px*.98,pd.y+.1,pd.z-.075),h=V3(.085*l.s,.985,-.2),A=.43,D=.43,d=Math.min(h.distanceTo(an),.858),q=(A*A-D*D+d*d)/(2*d),r=Math.sqrt(Math.max(0,A*A-q*q)),u=an.clone().sub(h).normalize(),f=V3(0,-u.z,u.y);if(f.z<0)f.negate();const kn=h.clone().addScaledVector(u,q).addScaledVector(f,r);if(l.s*t.side>0)kn.x+=l.s*t.knee;
      lay(l.th,h,kn);lay(l.sh,kn,an);l.ft.position.set(px,pd.y+.035,pd.z-.02);l.ft.rotation.x=.12+.25*Math.sin(a);lay(l.cr,V3(.06*l.s,BBr[1],BBr[2]),V3(.075*l.s,pd.y,pd.z))}};
    pose(0,0);return{g,pose,upper:um,key}}
  /* the same rider in one piece, for everybody further away: twelve positions of the pedals, few triangles, one draw call */
  const lites=new Map(),liteM=new T.MeshPhongMaterial({vertexColors:true,shininess:12,specular:0x141414});
  function lite(key){key=KITS[key]?key:'navy';let l=lites.get(key);if(!l){LOW=true;const r=make(key);LOW=false;l=[];const v=new T.Vector3(),nm=new T.Matrix3();for(let f=0;f<12;f++){r.pose(f/12*6.28318,0);r.g.updateMatrixWorld(true);const p=[],n=[],c=[];r.g.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes;nm.getNormalMatrix(o.matrixWorld);for(let i=0;i<a.position.count;i++){v.fromBufferAttribute(a.position,i).applyMatrix4(o.matrixWorld);p.push(v.x,v.y,v.z);v.fromBufferAttribute(a.normal,i).applyMatrix3(nm).normalize();n.push(v.x,v.y,v.z);c.push(a.color.getX(i),a.color.getY(i),a.color.getZ(i))}});
        const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));l.push(g)}r.g.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});lites.set(key,l)}
    const m=new T.Mesh(l[0],liteM);m.castShadow=true;m.turn=cr=>{m.geometry=l[((cr/6.28318*12|0)%12+12)%12]};return m}
  /* a name above another rider */
  function tag(){const c=document.createElement('canvas');c.width=512;c.height=128;const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;const s=new T.Sprite(new T.SpriteMaterial({map:t,depthTest:false,fog:false,toneMapped:false}));s.renderOrder=9;let was='';s.write=(a)=>{if(a===was)return;was=a;const x=c.getContext('2d');x.clearRect(0,0,512,128);x.font='800 62px system-ui,sans-serif';const w=Math.min(500,x.measureText(a).width+56),l=(512-w)/2;x.fillStyle='rgba(16,24,28,.8)';x.beginPath();x.moveTo(l+30,14);x.arcTo(l+w,14,l+w,114,30);x.arcTo(l+w,114,l,114,30);x.arcTo(l,114,l,14,30);x.arcTo(l,14,l+w,14,30);x.fill();x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.fillText(a,256,67,w-30);t.needsUpdate=true};return s}
  return{make,lite,tag,turner,KITS,Mesh3,light(f){const was=LOW;LOW=true;try{return f()}finally{LOW=was}}};
})();
