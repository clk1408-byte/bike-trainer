/* ---------- Mexico City: Paseo de la Reforma on a car-free Sunday (preview of one km, at the Angel of Independence).
   The Angel, the Diana fountain, the bronze statues at their mapped places, the towers, jacarandas, the other carriageway
   with its riders, police at the side streets and volunteers. No company names or logos. Only for the eyes: nothing slows the ride. ---------- */
const MEXICO=(()=>{
  const TAU=6.28318,rr=(a,b)=>a+Math.random()*(b-a),any=l=>l[Math.random()*l.length|0],W=WEEKEND.kit;
  const on=()=>!!(R&&R.mex&&R.scan);
  let group=null,made=null,pieces=[],runs=[],lamps=[],clock=0;
  const at=(d,o,y=0)=>{const a=clamp(d-3,0,R.len),b=clamp(d+3,0,R.len),x=samp(R.x,b)-samp(R.x,a),z=samp(R.z,b)-samp(R.z,a),l=Math.hypot(x,z)||1,q=clamp(d,0,R.len);return[samp(R.x,q)-z/l*o,samp(R.y,q)+y,samp(R.z,q)+x/l*o,Math.atan2(x,z)]};
  const H=(x,z)=>SCAN.height(x,z);
  const xyz=p=>p.length>3?[p[0],p[1],p[2]]:p,quad=(g,a,b,c,d,col,k=1)=>g.quad(xyz(a),xyz(b),xyz(c),xyz(d),C(col),k);
  function box(g,x,y,z,w,h,d,yaw,col){const c=Math.cos(yaw),s=Math.sin(yaw),p=(u,v,e)=>[x+u*w/2*c+e*d/2*s,y+v*h,z-u*w/2*s+e*d/2*c];
    quad(g,p(-1,0,1),p(1,0,1),p(1,1,1),p(-1,1,1),col,1);quad(g,p(1,0,-1),p(-1,0,-1),p(-1,1,-1),p(1,1,-1),col,.82);quad(g,p(1,0,1),p(1,0,-1),p(1,1,-1),p(1,1,1),col,.9);quad(g,p(-1,0,-1),p(-1,0,1),p(-1,1,1),p(-1,1,-1),col,.9);quad(g,p(-1,1,1),p(1,1,1),p(1,1,-1),p(-1,1,-1),col,1.08)}
  function rod(g,a,b,r,col,n=6,r2=r){const u=V(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l=u.length();if(l<.01)return;u.normalize();const s=V(0,1,0).cross(u);if(s.lengthSq()<1e-4)s.set(1,0,0);s.normalize();const t=u.clone().cross(s);
    for(let i=0;i<n;i++){const p=i/n*TAU,q=(i+1)/n*TAU,e=(o,an,k)=>[o[0]+(s.x*Math.cos(an)+t.x*Math.sin(an))*k,o[1]+(s.y*Math.cos(an)+t.y*Math.sin(an))*k,o[2]+(s.z*Math.cos(an)+t.z*Math.sin(an))*k];quad(g,e(a,p,r),e(a,q,r),e(b,q,r2),e(b,p,r2),col,.85+.2*Math.sin(p))}}
  function ball(g,o,r,col,n=8,m=5){const p=(i,j)=>{const a=i/n*TAU,b=j/m*Math.PI;return[o[0]+Math.sin(b)*Math.cos(a)*r[0],o[1]-Math.cos(b)*r[1],o[2]+Math.sin(b)*Math.sin(a)*r[2]]};for(let i=0;i<n;i++)for(let j=0;j<m;j++)quad(g,p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),col,.8+.3*j/m)}
  const solid=(g,cast)=>{const m=g.mesh(cast);m.receiveShadow=true;return m};
  function keep(o,x,z,r=420){group.add(o);pieces.push({o,x,z,r});return o}
  /* a standing figure, h tall, for statues: legs under a long coat, chest, head, one arm out */
  function figure(g,x,y,z,h,yaw,col,arm=true){const c=Math.cos(yaw),s=Math.sin(yaw),P=(u,v,e)=>[x+(u*c+e*s)*h,y+v*h,z+(-u*s+e*c)*h];
    rod(g,P(0,0,0),P(0,.5,0),.15*h,col,8,.1*h);rod(g,P(0,.5,0),P(0,.8,0),.1*h,col,8,.13*h);ball(g,P(0,.9,0),[.07*h,.085*h,.07*h],col);
    rod(g,P(-.13,.77,0),P(-.17,.46,.02),.035*h,col,5);if(arm){rod(g,P(.13,.77,0),P(.22,.66,.14),.035*h,col,5);rod(g,P(.22,.66,.14),P(.24,.78,.28),.028*h,col,5)}else rod(g,P(.13,.77,0),P(.17,.46,.02),.035*h,col,5)}

  /* ---- the Angel of Independence: round terraces, the square plinth with its bronze figures, marble statues, the lion led by a child,
     the column with its garlands, and the gilded Victory holding out a laurel crown, a broken chain in the other hand. It faces the old centre ---- */
  function angel(){const[x,z]=R.mex.angel,y=H(x,z),f=at(0,0),yaw=Math.atan2(f[0]-x,f[2]-z),c=Math.cos(yaw),s=Math.sin(yaw),P=(u,v,e)=>[x+u*c+e*s,y+v,z-u*s+e*c],g=new Geo(),g2=new Geo();
    const stone='#cfc3ab',pale='#e6dfcf',marble='#f1ede2',bronze='#4f5c4a',gold='#f0b82c',goldL='#ffd45a';
    const disc=(r,h0,h1,col,n=40)=>{rod(g,[x,y+h0,z],[x,y+h1,z],r,col,n);for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU;g.tri(x,y+h1,z,x+Math.cos(a)*r,y+h1,z+Math.sin(a)*r,x+Math.cos(b)*r,y+h1,z+Math.sin(b)*r,C(col),1)}};
    disc(33,-1,.3,'#b9b2a2');disc(30,.3,.55,'#5f8a44');disc(21,.55,1.1,stone);disc(18,1.1,1.6,pale);disc(15,1.6,2.1,stone);
    for(let i=0;i<150;i++){const a=rr(0,TAU),r=rr(22,29);ball(g,[x+Math.cos(a)*r,y+.65,z+Math.sin(a)*r],[.5,.3,.5],any(['#c8362c','#e88a1a','#e8c22a','#b33a7a','#f2efe6','#4f7a38']),5,3)}
    for(let i=0;i<28;i++){const a=i/28*TAU,px=x+Math.cos(a)*31.5,pz=z+Math.sin(a)*31.5;rod(g,[px,y+.3,pz],[px,y+1.1,pz],.18,pale,6,.12);const b=(i+1)/28*TAU;rod(g,[px,y+.95,pz],[x+Math.cos(b)*31.5,y+.95,z+Math.sin(b)*31.5],.035,'#2b2f2c',4)}
    const bx=(u,v,e,w,h,d,col)=>{const p=P(u,v,e);box(g,p[0],p[1],p[2],w,h,d,yaw,col)};
    bx(0,2.1,0,14,.9,14,stone);bx(0,3,0,12,.5,12,pale);bx(0,3.5,0,9,3.6,9,stone);bx(0,7.1,0,9.8,.5,9.8,pale);bx(0,7.6,0,6.4,2.6,6.4,stone);bx(0,10.2,0,7,.4,7,pale);bx(0,10.6,0,5,1.2,5,stone);
    // inscription panel on the front, and four bronze figures seated at the corners
    bx(0,4.3,4.55,4.6,1.8,.12,pale);bx(0,4.6,4.63,3.9,1.2,.06,'#b9a77f');
    for(const u of[-1,1])for(const e of[-1,1]){bx(u*4.9,3.5,e*4.9,2.4,1.5,2.4,pale);const p=P(u*4.9,5,e*4.9),q=yaw+Math.atan2(u,e);box(g,p[0],p[1],p[2],1.1,.6,1.2,q,bronze);figure(g,p[0],p[1]+.3,p[2],2.3,q,bronze,u>0)}
    // marble: the father of the country in the middle of the front, others at the sides
    const front=P(0,7.6,3.9);figure(g,front[0],front[1],front[2],3.2,yaw,marble,true);
    for(const u of[-3.7,3.7])for(const e of[-2.6,2.6]){const p=P(u,7.6,e);figure(g,p[0],p[1],p[2],2.2,yaw+(u>0?1.2:-1.2),marble,false)}
    // the lion and the child, at the foot of the front
    const lion='#6a5c3a';{const L=(u,v,e)=>P(u,v,6.3+e);ball(g,L(0,3.9,0),[1.25,.6,.6],lion);ball(g,L(1.15,4.5,0),[.62,.68,.62],lion);ball(g,L(1.55,4.4,0),[.3,.28,.32],lion);for(const u of[-.8,.8])for(const e of[-.3,.3])rod(g,L(u,3.5,e),L(u,3.0,e),.18,lion,5);figure(g,...L(2.5,3,0),1.6,yaw,marble,true)}
    // the column: base mouldings, a fluted shaft with garlanded bands, a Corinthian capital
    disc(2.9,11.8,12.6,pale,24);disc(2.5,12.6,13.2,stone,24);rod(g,[x,y+13.2,z],[x,y+33,z],2.0,'#d8cdb4',24,1.65);
    for(let i=0;i<24;i++){const a=i/24*TAU;rod(g,[x+Math.cos(a)*2.01,y+13.4,z+Math.sin(a)*2.01],[x+Math.cos(a)*1.66,y+32.8,z+Math.sin(a)*1.66],.07,'#b5a98e',3)}
    for(const h of[17.5,23,28.5]){const r=2.05-(h-13)*.0175;rod(g,[x,y+h,z],[x,y+h+.55,z],r+.14,'#a99a78',24);for(let i=0;i<14;i++){const a=i/14*TAU;ball(g,[x+Math.cos(a)*(r+.2),y+h-.15-(i%2)*.2,z+Math.sin(a)*(r+.2)],[.26,.2,.26],'#a99a78',6,4)}}
    rod(g,[x,y+33,z],[x,y+35.3,z],1.7,'#c9b989',20,2.5);for(let i=0;i<16;i++){const a=i/16*TAU;ball(g,[x+Math.cos(a)*2.05,y+34.1,z+Math.sin(a)*2.05],[.3,.8,.3],'#b8a670',5,4)}
    box(g,x,y+35.3,z,5.2,.6,5.2,yaw,pale);box(g,x,y+35.9,z,3.4,.9,3.4,yaw,stone);
    for(const u of[-1,1])for(const e of[-1,1]){const p=P(u*2.2,35.9,e*2.2);ball(g,[p[0],p[1]+.55,p[2]],[.4,.55,.4],bronze);for(const w of[-1,1])quad(g,[p[0],p[1]+.8,p[2]],[p[0]+w*c*.9,p[1]+1.5,p[2]-w*s*.9],[p[0]+w*c*.75,p[1]+.8,p[2]-w*s*.75],[p[0],p[1]+.35,p[2]],bronze)}
    rod(g,[x,y+36.8,z],[x,y+37.6,z],1.25,pale,16,.95);ball(g2,P(0,38.1,0),[.85,.7,.85],gold,12,7);
    // the Victory: about 7 m of gilded bronze, poised on one foot, wings raised and spread
    const G0=38.7;rod(g2,P(0,G0,0),P(0,G0+2,.1),.16,gold,8,.28);rod(g2,P(.15,G0+1,-.9),P(0,G0+2,.1),.14,gold,6,.26);
    rod(g2,P(0,G0+1.6,0),P(0,G0+3.6,.15),.82,gold,12,.36);rod(g2,P(0,G0+3.4,.15),P(0,G0+4.7,.2),.36,goldL,10,.46);ball(g2,P(0,G0+4.75,.2),[.5,.3,.34],goldL);rod(g2,P(0,G0+4.9,.2),P(0,G0+5.2,.22),.15,goldL,6);ball(g2,P(0,G0+5.55,.24),[.33,.4,.33],goldL);
    rod(g2,P(.42,G0+4.65,.2),P(1.05,G0+5.0,.9),.14,goldL,6,.11);rod(g2,P(1.05,G0+5.0,.9),P(1.35,G0+5.75,1.45),.11,goldL,6,.08);
    for(let i=0;i<14;i++){const a=i/14*TAU,b=(i+1)/14*TAU,Q=a=>P(1.35+Math.cos(a)*.55,G0+6.2+Math.sin(a)*.55,1.45);rod(g2,Q(a),Q(b),.11,'#c99a22',5)}
    rod(g2,P(-.42,G0+4.65,.2),P(-.9,G0+3.8,.35),.14,goldL,6,.11);rod(g2,P(-.9,G0+3.8,.35),P(-1.2,G0+3.2,.55),.11,goldL,6,.08);for(let i=0;i<6;i++)ball(g2,P(-1.2-i*.03,G0+3.05-i*.2,.55),[.09,.13,.09],'#8d7430',5,3);
    for(const w of[-1,1]){const root=[w*.28,G0+4.4,-.2],tip=[[1.2,6.2],[2.3,7.3],[3.3,7.9],[3.45,7.0],[2.9,6.0],[2.3,5.15],[1.7,4.4],[1.1,3.7],[.5,3.5]];
      for(let i=0;i<tip.length-1;i++){const A=P(tip[i][0]*w,G0+tip[i][1],-.75),B=P(tip[i+1][0]*w,G0+tip[i+1][1],-.75);quad(g2,P(...root),A,B,P(w*.25,G0+4.0,-.2),gold,i%2?.86:1.05);rod(g2,P(...root),A,.05,goldL,4)}}
    for(let i=0;i<10;i++){const a=(i/9-.5)*2.4,p=(r,h)=>P(Math.sin(a)*r,h,-Math.cos(a)*r*.9);quad(g2,p(.35,G0+3.3),p(.95,G0+1.5),P(Math.sin(a+.3)*.95,G0+1.4,-Math.cos(a+.3)*.85),P(Math.sin(a+.3)*.35,G0+3.3,-Math.cos(a+.3)*.3),gold,i%2?.85:1.1)}
    const m=solid(g,true);keep(m,x,z,1500);const gm=g2.mesh(true);gm.material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x5a3c00});keep(gm,x,z,1500)}

  /* ---- the Diana fountain: a round basin, jets, a stone pedestal and the archer drawing her bow to the sky ---- */
  function diana(){const[x,z]=R.mex.diana,y=H(x,z),g=new Geo(),br='#3f5448',st='#d3c8b2';
    rod(g,[x,y-.5,z],[x,y+.8,z],10,st,28);rod(g,[x,y+.8,z],[x,y+.82,z],9.3,'#5d93a5',28);for(let i=0;i<28;i++){const a=i/28*TAU,b=(i+1)/28*TAU;g.tri(x,y+.83,z,x+Math.cos(a)*9.3,y+.83,z+Math.sin(a)*9.3,x+Math.cos(b)*9.3,y+.83,z+Math.sin(b)*9.3,C('#5d93a5'),1)}
    for(let i=0;i<20;i++){const a=i/20*TAU,px=x+Math.cos(a)*7.5,pz=z+Math.sin(a)*7.5;for(let j=0;j<5;j++){const p=k=>[x+Math.cos(a)*(7.5-k*.7),y+.8+Math.sin(k/5*Math.PI)*2.2,z+Math.sin(a)*(7.5-k*.7)];rod(g,p(j),p(j+1),.06,'#e8f4f8',3,.04)}}
    rod(g,[x,y,z],[x,y+2.6,z],2.6,st,16,2.1);rod(g,[x,y+2.6,z],[x,y+6.2,z],1.3,st,8,1.0);rod(g,[x,y+6.2,z],[x,y+6.7,z],1.5,st,8);
    const P=(u,v,e)=>[x+u,y+6.7+v,z+e];rod(g,P(-.15,0,.1),P(-.12,1.2,0),.12,br,6,.19);rod(g,P(.6,0,-.5),P(.5,.25,.2),.1,br,6,.14);rod(g,P(.5,.25,.2),P(.12,1.2,0),.14,br,6,.2);rod(g,P(0,1.15,0),P(0,2.2,.05),.3,br,8,.34);ball(g,P(0,2.62,.08),[.2,.25,.2],br);
    rod(g,P(-.3,2.1,0),P(-1.05,2.55,0),.09,br,5,.06);rod(g,P(.3,2.1,0),P(.5,1.85,0),.09,br,5);rod(g,P(.5,1.85,0),P(-.1,2.15,0),.07,br,5);
    for(let i=0;i<10;i++){const p=k=>{const a=(k/10-.5)*2.4;return P(-1.05-Math.cos(a)*.35+.35+Math.sin(a)*.6,2.55+Math.sin(a)*.95,0)};rod(g,p(i),p(i+1),.035,br,4)}
    keep(solid(g,true),x,z,700)}

  /* ---- bronze statues on stone pedestals, and the modern sculptures, where the map has them ---- */
  function statues(){for(const[x,z,mod]of R.mex.statues){const g=new Geo(),y=H(x,z),c=at(nearD(x,z),0),yaw=Math.atan2(c[0]-x,c[2]-z);
      box(g,x,y-.2,z,1.7,.5,1.7,yaw,'#a9a294');box(g,x,y+.3,z,1.15,1.7,1.15,yaw,'#c4bcaa');box(g,x,y+2,z,1.4,.25,1.4,yaw,'#d6cfbe');
      if(mod){const col=any(['#c2452d','#3d6f8f','#d9a42a']);for(let i=0;i<5;i++)ball(g,[x+rr(-.3,.3),y+2.6+i*.4,z+rr(-.3,.3)],[rr(.3,.6),rr(.25,.45),rr(.3,.6)],col,7,4)}else figure(g,x,y+2.25,z,2.3,yaw+rr(-.3,.3),'#46564a',Math.random()<.5);
      keep(solid(g,true),x,z,260)}}
  const nearD=(x,z)=>{let b=0,m=1e9;for(let d=0;d<R.len;d+=4){const q=Math.hypot(samp(R.x,d)-x,samp(R.z,d)-z);if(q<m){m=q;b=d}}return b};

  /* ---- the city: the buildings at their mapped places and heights, windows drawn by the shader ---- */
  function city(){const tiles=new Map(),paint=PARK.paint();
    for(const r of R.mex.blocks){const k=Math.floor(r[8]/400)+','+Math.floor(r[9]/400);(tiles.get(k)||tiles.set(k,[]).get(k)).push(r)}
    for(const list of tiles.values()){const P=[],Col=[],Win=[];
      const tri=(a,b,c,col,k,wa,wb,wc)=>{P.push(...a,...b,...c);for(let i=0;i<3;i++)Col.push(col.r*k,col.g*k,col.b*k);Win.push(...wa,...wb,...wc)};
      for(const[h,lo,hex,glass,,,,,...xy]of list){const n=xy.length/2,pts=[];for(let i=0;i<n;i++)pts.push([xy[i*2],xy[i*2+1]]);
        const ground=H(pts[0][0],pts[0][1])-.6,y0=ground+lo,y1=ground+h,col=C('#'+hex.toString(16).padStart(6,'0')),kind=glass?2:1,none=[0,0,0];let u=0;
        for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],len=Math.hypot(b[0]-a[0],b[1]-a[1]),light=.84+.24*Math.abs(b[1]-a[1])/(len||1),A=[a[0],y0,a[1]],B=[b[0],y0,b[1]],D=[a[0],y1,a[1]],E=[b[0],y1,b[1]];
          tri(A,B,E,col,light,[u,lo,kind],[u+len,lo,kind],[u+len,y1-ground,kind]);tri(A,E,D,col,light,[u,lo,kind],[u+len,y1-ground,kind],[u,y1-ground,kind]);u+=len}
        for(const f of T.ShapeUtils.triangulateShape(pts.map(p=>new T.Vector2(p[0],p[1])),[])){const[a,b,c]=f.map(i=>[pts[i][0],y1,pts[i][1]]);tri(a,b,c,col,.72,none,none,none)}}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(Col,3));g.setAttribute('win',new T.Float32BufferAttribute(Win,3));g.computeVertexNormals();g.computeBoundingSphere();
      const m=new T.Mesh(g,paint);m.matrixAutoUpdate=false;group.add(m)}}

  /* ---- the avenue: the ring round the Angel, the other carriageway, the planted median, jacarandas, lamp posts, banners ---- */
  const HALF=6,EAST=-15; // metres: half the closed carriageway, and where the other one runs
  const ringR=()=>{const[x,z]=R.mex.angel;let m=1e9;for(let d=0;d<R.len;d+=2)m=Math.min(m,Math.hypot(samp(R.x,d)-x,samp(R.z,d)-z));return m};
  const inRing=(p,pad=0)=>Math.hypot(p[0]-R.mex.angel[0],p[2]-R.mex.angel[1])<ringR()+HALF+pad;
  const nearDiana=(p,r=16)=>Math.hypot(p[0]-R.mex.diana[0],p[2]-R.mex.diana[1])<r;
  function ring(){const g=new Geo(),[x,z]=R.mex.angel,r=ringR(),y=H(x,z),p=(a,q)=>{const px=x+Math.cos(a)*q,pz=z+Math.sin(a)*q;return[px,H(px,pz)+.07,pz]};
    for(let i=0;i<96;i++){const a=i/96*TAU,b=(i+1)/96*TAU;quad(g,p(a,r-HALF),p(b,r-HALF),p(b,r+HALF),p(a,r+HALF),'#66646a');quad(g,p(a,34),p(b,34),p(b,r-HALF),p(a,r-HALF),'#bdb6a6');if(i%2)quad(g,p(a,r-.08),p(b,r-.08),p(b,r+.08),p(a,r+.08),'#e9e7df')}
    keep(solid(g,false),x,z,1200)}
  function jacaranda(g,p){const h=rr(4.5,6.5);rod(g,p,[p[0]+rr(-.3,.3),p[1]+h*.6,p[2]+rr(-.3,.3)],.2,'#5a4636',6,.12);for(let i=0;i<19;i++){const a=rr(0,TAU),e=Math.sqrt(Math.random())*1.9,r=rr(.6,1.05);ball(g,[p[0]+Math.cos(a)*e,p[1]+h*.68+rr(.2,2.1)-e*.35,p[2]+Math.sin(a)*e],[r,r*.85,r],any(['#8d6fc4','#9c7fd0','#8a6cc0','#a98ed8','#b49ae0','#9478cc']),6,4)}}
  function lamp(g,p,yaw,banner){const k='#232826';rod(g,p,[p[0],p[1]+.6,p[2]],.18,k,6,.11);rod(g,[p[0],p[1]+.6,p[2]],[p[0],p[1]+5,p[2]],.08,k,5);ball(g,[p[0],p[1]+5.3,p[2]],[.28,.32,.28],'#f1ead2',7,4);
    if(banner){const c=Math.cos(yaw),s=Math.sin(yaw),P=(u,y)=>[p[0]+u*c,p[1]+y,p[2]-u*s];quad(g,P(.12,4.4),P(.95,4.4),P(.95,2.6),P(.12,2.6),banner,1)}}
  function avenue(){for(let a=0;a<R.len;a+=120){const g=new Geo(),b=Math.min(R.len,a+120);
      for(let d=a;d<b;d+=3){const e=Math.min(b,d+3),flat=(p,y)=>[p[0],H(p[0],p[2])+y,p[2]];
        for(const o of[-HALF+.25,HALF-.25])quad(g,at(d,o-.07,.03),at(e,o-.07,.03),at(e,o+.07,.03),at(d,o+.07,.03),'#eeece4');
        if(d%9<3)for(const o of[-2,2])quad(g,at(d,o-.06,.03),at(e,o-.06,.03),at(e,o+.06,.03),at(d,o+.06,.03),'#eeece4');
        const m=at(d,-7.6);if(inRing(m,4)||nearDiana(m))continue;
        // the other carriageway and the median with its kerbs, grass and flowers
        const q=(d_,o,y)=>flat(at(d_,o),y);
        quad(g,q(d,EAST-HALF,.06),q(e,EAST-HALF,.06),q(e,EAST+HALF,.06),q(d,EAST+HALF,.06),'#66646a');if(d%9<3)for(const o of[EAST-2,EAST+2])quad(g,q(d,o-.06,.09),q(e,o-.06,.09),q(e,o+.06,.09),q(d,o+.06,.09),'#eeece4');
        quad(g,q(d,-8.6,.2),q(e,-8.6,.2),q(e,-6.4,.2),q(d,-6.4,.2),'#5c8a3e');for(const o of[-8.6,-6.4])quad(g,q(d,o,.02),q(e,o,.02),q(e,o,.24),q(d,o,.24),'#cfc9ba');
        if((d/3|0)%3===0)for(let i=0;i<4;i++){const p=q(d+rr(0,3),-7.5+rr(-.7,.7),.3);ball(g,p,[.22,.16,.22],any(['#c8362c','#e88a1a','#e8c22a','#b33a7a']),5,3)}}
      for(let d=a+8;d<b;d+=17){for(const o of[HALF+3,EAST-HALF-3]){const p=at(d,o+rr(-.5,.5));p[1]=H(p[0],p[2]);if(!inRing(p,6)&&!nearDiana(p))jacaranda(g,p)}}
      for(let d=a+2;d<b;d+=28){const p=at(d,-7.5),q=at(d,HALF+1.2);p[1]=H(p[0],p[2]);q[1]=H(q[0],q[2]);if(!inRing(p,3)&&!nearDiana(p))lamp(g,p,p[3],any(['#c9347c','#1e8a5a','#e2771d']));if(!nearDiana(q))lamp(g,q,q[3],0)}
      // the carved stone benches of the avenue
      for(let d=a+22;d<b;d+=34){const p=at(d,HALF+2),yaw=p[3];p[1]=H(p[0],p[2]);if(inRing(p,2)||nearDiana(p))continue;box(g,p[0],p[1]+.3,p[2],.7,.22,2.6,yaw,'#cbbf9f');for(const e of[-1,1])box(g,p[0]+Math.sin(yaw)*e,p[1],p[2]+Math.cos(yaw)*e,.75,.35,.35,yaw,'#b8ab8a')}
      const c=at((a+b)/2,0);keep(solid(g,false),c[0],c[2],520)}}

  /* ---- police at the side streets and along the way, their cars, barriers and cones; volunteers in green vests ---- */
  function bodies(make,list){const geo=make.geo(),n=list.length,Pa=new Float32Array(n*4),A=new Float32Array(n*4),m=new T.InstancedMesh(geo,W.mat,Math.max(1,n));list.forEach((p,i)=>{Pa.set(p.pal,i*4);A[i*4]=p.run||0});
    geo.setAttribute('iPal',new T.InstancedBufferAttribute(Pa,4));const run=new T.InstancedBufferAttribute(A,4);run.setUsage(T.DynamicDrawUsage);geo.setAttribute('iRun',run);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.count=n;m.userData.run=run;m.castShadow=true;m.customDepthMaterial=W.shade;return m}
  const mx=new T.Matrix4(),qt=new T.Quaternion(),up=new T.Vector3(0,1,0),sc=new T.Vector3(),ps=new T.Vector3();
  const put=(m,i,p,yaw,s=1)=>m.setMatrixAt(i,mx.compose(ps.set(p[0],p[1],p[2]),qt.setFromAxisAngle(up,yaw),sc.set(s,s,s)));
  function policeCar(g,x,z,yaw){const y=H(x,z),c=Math.cos(yaw),s=Math.sin(yaw),P=(u,v,e)=>[x+u*c+e*s,y+v,z-u*s+e*c],bx=(u,v,e,w,h,d,col)=>{const p=P(u,v,e);box(g,p[0],p[1],p[2],w,h,d,yaw,col)};
    bx(0,.35,0,1.9,.65,4.6,'#f2f3f1');bx(0,.55,0,1.93,.22,4.62,'#1b2a5a');bx(0,.99,-.3,1.72,.52,2.3,'#27333f');bx(0,1.5,-.3,1.76,.09,2.2,'#1b2a5a');bx(-.4,1.59,-.3,.6,.16,.35,'#d8231f');bx(.4,1.59,-.3,.6,.16,.35,'#1c4fd0');
    for(const u of[-1,1])for(const e of[-1.5,1.5])rod(g,P(u*.75,.36,e),P(u*1,.36,e),.36,'#17181a',10);for(const u of[-1,1]){bx(u*.62,.62,2.31,.34,.14,.03,'#fff6cf');bx(u*.62,.62,-2.31,.34,.14,.03,'#b3202a')}}
  function barrier(g,x,z,yaw){const y=H(x,z),c=Math.cos(yaw),s=Math.sin(yaw),P=(u,v)=>[x+u*c,y+v,z-u*s],k='#c9ced1';for(const v of[.25,1.05])rod(g,P(-1.05,v),P(1.05,v),.025,k,4);for(let i=0;i<=10;i++){const u=-1.05+i*.21;rod(g,P(u,.25),P(u,1.05),.012,k,3)}for(const u of[-.9,.9]){rod(g,P(u,0),P(u,.25),.02,k,4);box(g,x+u*c,y,z-u*s,.08,.05,.6,yaw,k)}}
  const cone=(g,x,z)=>{const y=H(x,z);rod(g,[x,y,z],[x,y+.04,z],.22,'#e8641b',4);rod(g,[x,y+.04,z],[x,y+.7,z],.15,'#e8641b',8,.03);rod(g,[x,y+.3,z],[x,y+.45,z],.105,'#f4f2ec',8,.075)};
  function officials(){const stand=[],bikes=[],g=new Geo(),F=(x,z,fx,fz,kind)=>{const police=kind==='police';stand.push({p:[x,H(x,z),z],yaw:Math.atan2(fx-x,fz-z),run:0,pal:police?[13,15,any([16,17,19]),15]:[any([10,9]),any([1,30,15]),any([16,17,18,19]),any([4,10])]})};
    // barriers and a patrol car closing each side street
    for(const[x,z,dx,dz]of R.mex.cross){const d=nearD(x,z),c=at(d,0),l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l,out=(x-c[0])*ux+(z-c[2])*uz>0?1:-1,off=Math.hypot(x-c[0],z-c[2]),k=(24-off),bx=x+ux*out*k,bz=z+uz*out*k,yaw=Math.atan2(ux,uz);
      if(Math.abs(off-44)>8||inRing([bx,0,bz],2))continue;for(let i=-2;i<=2;i++)barrier(g,bx+uz*i*2.2,bz-ux*i*2.2,yaw);policeCar(g,bx+ux*out*4,bz+uz*out*4,yaw+Math.PI/2);F(bx-ux*out*1.2+uz*2,bz-uz*out*1.2-ux*2,c[0],c[2],'police');F(bx-ux*out*1.2-uz*3,bz-uz*out*1.2+ux*3,c[0],c[2],'vol')}
    // along the route: officers and volunteers at the kerb, cones closing the ways in at the Angel
    for(let d=45;d<R.len-20;d+=95){const s=(d/95|0)%2?1:-1,p=at(d,s*(HALF+1)),c=at(d-25,0);if(nearDiana(p))continue;F(p[0],p[2],c[0],c[2],(d/95|0)%3?'police':'vol');if((d/95|0)%3===1){const q=at(d+2.2,s*(HALF+1.3));F(q[0],q[2],c[0],c[2],'vol')}}
    let first=-1;for(let d=0;d<R.len;d+=2)if(inRing(at(d,0),4)){first=d;break}
    if(first>0){const car=at(first-6,HALF+4.2);policeCar(g,car[0],car[2],car[3]);for(const o of[HALF+1.2,HALF+2.3]){const p=at(first-2,o);F(p[0],p[2],...[at(first-30,0)[0],at(first-30,0)[2]],'police')}for(let i=0;i<9;i++){const p=at(first-12+i*2.4,HALF+.35);cone(g,p[0],p[2])}for(let i=-3;i<=3;i++){const p=at(first+4+i*2.2,HALF+2.6);barrier(g,p[0],p[2],p[3]+Math.PI/2)}}
    group.add(solid(g,true));const G=new T.Group(),m=bodies(W.stander(1),stand);stand.forEach((q,i)=>put(m,i,q.p,q.yaw));G.add(m);group.add(G)}

  /* ---- people the road's own crowd doesn't cover: those on the other carriageway, round the far side of the Angel, and on its steps ---- */
  function others(){const[ax,az]=R.mex.angel,r=ringR(),kinds=[['city',W.cyclist(0,1,0,6),46,3.8,6,6.4],['road',W.cyclist(0,1,1,5),18,6.5,9,8.8],['walk',W.walker(0,{long:1,hat:1}),34,1,1.5,0],['run',W.walker(0,{run:1}),16,2.5,3.3,0],['skate',W.walker(0,{skate:1,long:0}),10,3.5,5,0],['kid',W.cyclist(0,.7,0,9),10,2.6,3.6,7.6]];
    const pal=k=>[any([4,5,6,7,8,9,10,11,12,3,0,14]),k==='road'?any([0,15,1]):any([0,1,15,2,30,31]),any([16,17,18,18,19]),any([4,0,5,6,9,3,20,21,22])];
    for(const[k,body,n,v0,v1,f]of kinds){const list=[];for(let i=0;i<n;i++){const around=i<n*.22,v=rr(v0,v1),walking=!f;list.push({around,s:rr(0,around?TAU:R.len),v,o:around?r+(walking?rr(3,5.5):rr(-4,3)):walking&&Math.random()<.5?-7.5+(Math.random()<.5?-13:13):EAST+rr(-4.6,4.6),f:f||(k==='run'?v*2.05+2.8:k==='skate'?2.6+v*.35:v*4.5),pal:pal(k),run:rr(0,TAU)})}
      const m=bodies(body,list);m.castShadow=false;group.add(m);runs.push({m,list,k})}
    // sitting and standing about on the steps of the Angel
    const sit=[],st_=[];for(let i=0;i<46;i++){const a=rr(0,TAU),ri=any([31.6,20.2,17.2]),x=ax+Math.cos(a)*ri,z=az+Math.sin(a)*ri,y=H(ax,az)+(ri>30?.3:ri>19?1.1:1.6);const q={p:[x,y,z],yaw:Math.atan2(x-ax,z-az)+rr(-.5,.5),pal:pal('walk'),run:0};(ri<31&&i%2?sit:st_).push(q)}
    for(const[b,l,dy]of[[W.sitter(0),sit,-.05],[W.stander(0),st_,0]]){const m=bodies(b,l);l.forEach((q,i)=>put(m,i,[q.p[0],q.p[1]+dy,q.p[2]],q.yaw));group.add(m)}}
  function move(dt){const[ax,az]=R.mex.angel;for(const{m,list}of runs){const run=m.userData.run,pal=m.geometry.attributes.iPal;let n=0;list.forEach(p=>{let x,z,yaw,y;
        if(p.around){p.s=(p.s+p.v*dt/p.o)%TAU;const a=-p.s;x=ax+Math.cos(a)*p.o;z=az+Math.sin(a)*p.o;yaw=Math.atan2(Math.sin(a),-Math.cos(a));y=H(x,z)+.08}
        else{p.s-=p.v*dt;if(p.s<0)p.s+=R.len;const q=at(p.s,p.o);x=q[0];z=q[2];yaw=q[3]+Math.PI;y=H(x,z)+.08}
        const hide=!p.around&&(inRing([x,0,z],3)||nearDiana([x,0,z],11)),far=Math.hypot(x-cam.position.x,z-cam.position.z)>190;p.run=(p.run+dt*p.f)%TAU;p.spin=((p.spin||0)+dt*p.v/.34)%TAU;if(hide||far)return;run.array[n*4]=p.run;run.array[n*4+1]=p.spin;pal.array.set(p.pal,n*4);put(m,n++,[x,y,z],yaw)});m.count=n;m.instanceMatrix.needsUpdate=true;run.needsUpdate=true;pal.needsUpdate=true}}

  function build(){made=R;group=new T.Group();scene.add(group);pieces=[];runs=[];clock=0;city();ring();avenue();angel();diana();statues();officials();others()}
  function clear(){if(group){scene.remove(group);group.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry)o.geometry.dispose()});group=null}made=null;pieces=[];runs=[]}
  function step(dt){if(!on()){if(group)clear();return}if(made!==R)build();dt=Math.min(dt||0,.1);clock+=dt;
    for(const p of pieces)p.o.visible=Math.hypot(p.x-cam.position.x,p.z-cam.position.z)<p.r;move(dt)}
  return{step,clear,on};
})();
