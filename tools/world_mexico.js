/* ---------- Mexico City: 42 km of the Sunday ride on roads closed to cars. The Angel, the Diana fountain and the other monuments,
   the bronze statues at their mapped places, the buildings, jacarandas, the other carriageway with its riders, police at the side
   streets and volunteers. Only what is round the rider is built; it is put away again further on. No company names or logos. Only for the eyes: nothing slows the ride. ---------- */
const MEXICO=(()=>{
  const TAU=6.28318,rr=(a,b)=>a+Math.random()*(b-a),any=l=>l[Math.random()*l.length|0],W=WEEKEND.kit;
  const on=()=>!!(R&&R.mex&&R.scan);
  let group=null,made=null,pieces=[],runs={},clock=0;
  const at=(d,o,y=0)=>{const a=clamp(d-3,0,R.len),b=clamp(d+3,0,R.len),x=samp(R.x,b)-samp(R.x,a),z=samp(R.z,b)-samp(R.z,a),l=Math.hypot(x,z)||1,q=clamp(d,0,R.len);return[samp(R.x,q)-z/l*o,samp(R.y,q)+y,samp(R.z,q)+x/l*o,Math.atan2(x,z)]};
  const H=(x,z)=>SCAN.height(x,z);
  const xyz=p=>p.length>3?[p[0],p[1],p[2]]:p,quad=(g,a,b,c,d,col,k=1)=>g.quad(xyz(a),xyz(b),xyz(c),xyz(d),C(col),k);
  function box(g,x,y,z,w,h,d,yaw,col){const c=Math.cos(yaw),s=Math.sin(yaw),p=(u,v,e)=>[x+u*w/2*c+e*d/2*s,y+v*h,z-u*w/2*s+e*d/2*c];
    quad(g,p(-1,0,1),p(1,0,1),p(1,1,1),p(-1,1,1),col,1);quad(g,p(1,0,-1),p(-1,0,-1),p(-1,1,-1),p(1,1,-1),col,.82);quad(g,p(1,0,1),p(1,0,-1),p(1,1,-1),p(1,1,1),col,.9);quad(g,p(-1,0,-1),p(-1,0,1),p(-1,1,1),p(-1,1,-1),col,.9);quad(g,p(-1,1,1),p(1,1,1),p(1,1,-1),p(-1,1,-1),col,1.08)}
  function rod(g,a,b,r,col,n=6,r2=r){const u=V(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l=u.length();if(l<.01)return;u.normalize();const s=V(0,1,0).cross(u);if(s.lengthSq()<1e-4)s.set(1,0,0);s.normalize();const t=u.clone().cross(s);
    for(let i=0;i<n;i++){const p=i/n*TAU,q=(i+1)/n*TAU,e=(o,an,k)=>[o[0]+(s.x*Math.cos(an)+t.x*Math.sin(an))*k,o[1]+(s.y*Math.cos(an)+t.y*Math.sin(an))*k,o[2]+(s.z*Math.cos(an)+t.z*Math.sin(an))*k];quad(g,e(a,p,r),e(a,q,r),e(b,q,r2),e(b,p,r2),col,.85+.2*Math.sin(p))}}
  function ball(g,o,r,col,n=8,m=5){const p=(i,j)=>{const a=i/n*TAU,b=j/m*Math.PI;return[o[0]+Math.sin(b)*Math.cos(a)*r[0],o[1]-Math.cos(b)*r[1],o[2]+Math.sin(b)*Math.sin(a)*r[2]]};for(let i=0;i<n;i++)for(let j=0;j<m;j++)quad(g,p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),col,.8+.3*j/m)}
  const solid=(g,cast)=>{const m=g.mesh(cast);m.receiveShadow=true;return m};
  const dirV=new T.Vector3();let fx=0,fz=1;
  const look=()=>{cam.getWorldDirection(dirV);const l=Math.hypot(dirV.x,dirV.z)||1;fx=dirV.x/l;fz=dirV.z/l};
  const seen=(dx,dz,d2)=>{if(d2<225)return true;const f=dx*fx+dz*fz;return f>-8&&Math.abs(dx*fz-dz*fx)<f*1.5+18};
  function keep(o,x,z,r=420){group.add(o);pieces.push({o,x,z,r});return o}
  /* a standing figure, h tall, for statues: legs under a long coat, chest, head, one arm out */
  function figure(g,x,y,z,h,yaw,col,arm=true){const c=Math.cos(yaw),s=Math.sin(yaw),P=(u,v,e)=>[x+(u*c+e*s)*h,y+v*h,z+(-u*s+e*c)*h];
    rod(g,P(0,0,0),P(0,.5,0),.15*h,col,8,.1*h);rod(g,P(0,.5,0),P(0,.8,0),.1*h,col,8,.13*h);ball(g,P(0,.9,0),[.07*h,.085*h,.07*h],col);
    rod(g,P(-.13,.77,0),P(-.17,.46,.02),.035*h,col,5);if(arm){rod(g,P(.13,.77,0),P(.22,.66,.14),.035*h,col,5);rod(g,P(.22,.66,.14),P(.24,.78,.28),.028*h,col,5)}else rod(g,P(.13,.77,0),P(.17,.46,.02),.035*h,col,5)}

  /* ---- the Angel of Independence: round terraces, the square plinth with its bronze figures, marble statues, the lion led by a child,
     the column with its garlands, and the gilded Victory holding out a laurel crown, a broken chain in the other hand. It faces the old centre ---- */
  function angel(){const[x,z]=R.mex.marks.angel,y=H(x,z),f=centre(),yaw=Math.atan2(f[0]-x,f[2]-z),c=Math.cos(yaw),s=Math.sin(yaw),P=(u,v,e)=>[x+u*c+e*s,y+v,z-u*s+e*c],g=new Geo(),g2=new Geo();
    const stone='#b7a992',pale='#d8ceba',marble='#f3f0e8',bronze='#3c3f36',gold='#eeb422',goldL='#ffd04a',shaft='#a89a86',shade='#8a7d6b';
    const disc=(r,h0,h1,col,n=40)=>{rod(g,[x,y+h0,z],[x,y+h1,z],r,col,n);for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU;g.tri(x,y+h1,z,x+Math.cos(a)*r,y+h1,z+Math.sin(a)*r,x+Math.cos(b)*r,y+h1,z+Math.sin(b)*r,C(col),1)}};
    disc(33,-1,.3,'#b9b2a2');disc(30,.3,.55,'#5f8a44');disc(21,.55,1.1,stone);disc(18,1.1,1.6,pale);disc(15,1.6,2.1,stone);
    for(let i=0;i<150;i++){const a=rr(0,TAU),r=rr(22,29);ball(g,[x+Math.cos(a)*r,y+.65,z+Math.sin(a)*r],[.55,.32,.55],any(['#c8362c','#e88a1a','#e8c22a','#b33a7a','#f2efe6','#4f7a38']),4,2)}
    for(let i=0;i<28;i++){const a=i/28*TAU,px=x+Math.cos(a)*31.5,pz=z+Math.sin(a)*31.5;rod(g,[px,y+.3,pz],[px,y+1.1,pz],.18,pale,6,.12);const b=(i+1)/28*TAU;rod(g,[px,y+.95,pz],[x+Math.cos(b)*31.5,y+.95,z+Math.sin(b)*31.5],.035,'#2b2f2c',4)}
    const bx=(u,v,e,w,h,d,col)=>{const p=P(u,v,e);box(g,p[0],p[1],p[2],w,h,d,yaw,col)};
    bx(0,2.1,0,14,.9,14,stone);bx(0,3,0,12,.5,12,pale);bx(0,3.5,0,9,3.6,9,stone);bx(0,7.1,0,9.8,.5,9.8,pale);bx(0,7.6,0,6.4,2.6,6.4,stone);bx(0,10.2,0,7,.4,7,pale);bx(0,10.6,0,5,1.2,5,stone);
    // inscription panel on the front, and four bronze figures seated at the corners
    bx(0,4.3,4.55,4.6,1.8,.12,pale);bx(0,4.6,4.63,3.9,1.2,.06,'#b9a77f');
    for(const u of[-1,1])for(const e of[-1,1]){bx(u*5.4,3.5,e*5.4,2.8,1.8,2.8,pale);const p=P(u*5.4,5.3,e*5.4),q=yaw+Math.atan2(u,e);box(g,p[0],p[1],p[2],1.1,.6,1.2,q,bronze);figure(g,p[0],p[1]+.3,p[2],3,q,bronze,u>0)}
    // marble: the father of the country in the middle of the front, others at the sides
    // the broad steps facing the avenue, and the four square pylons with urns at their ends
    for(let i=0;i<9;i++)bx(0,.3+i*.2,33-i*1.5,34-i*1.2,.22,1.6,i%2?pale:stone);
    for(const u of[-19,19])for(const e of[30,14]){bx(u,.3,e,3.2,1,3.2,stone);bx(u,1.3,e,2.4,3.4,2.4,pale);bx(u,4.7,e,2.9,.4,2.9,stone);const p=P(u,5.1,e);rod(g,p,[p[0],p[1]+.5,p[2]],.35,shade,8,.75);ball(g,[p[0],p[1]+.9,p[2]],[.7,.5,.7],shade,8,4)}
    // the white marble group crowded round the foot of the column
    for(let i=0;i<14;i++){const a=i/14*TAU,rr_=i%2?2.9:2.2,p=P(Math.sin(a)*rr_,i%2?11.7:12.7,Math.cos(a)*rr_);figure(g,p[0],p[1],p[2],i%2?2.5:2.9,yaw+a,marble,i%3===0)}
    {const p=P(0,13.6,3);figure(g,p[0],p[1],p[2],3.6,yaw,marble,true);rod(g,[p[0],p[1]+2,p[2]],P(1.6,19.2,3.4),.06,shade,4);quad(g,P(1.6,19.2,3.4),P(3.1,18.7,3.4),P(2.9,17.5,3.4),P(1.45,17.9,3.4),marble,1)}
    const front=P(0,7.6,3.9);figure(g,front[0],front[1],front[2],3.2,yaw,marble,true);
    for(const u of[-3.7,3.7])for(const e of[-2.6,2.6]){const p=P(u,7.6,e);figure(g,p[0],p[1],p[2],2.2,yaw+(u>0?1.2:-1.2),marble,false)}
    // the lion and the child, at the foot of the front
    const lion='#33352e';{const L=(u,v,e)=>P(u*1.45,3+(v-3)*1.45,6.6+e*1.45),m='#56593f';
      rod(g,L(-1.2,3.9,0),L(.1,3.95,0),.62,lion,10,.7);rod(g,L(.1,3.95,0),L(.85,4.15,0),.7,lion,10,.6);ball(g,L(1.05,4.45,0),[.75,.85,.75],m,10,7);ball(g,L(1.3,4.5,.3),[.46,.48,.46],lion);ball(g,L(1.5,4.36,.62),[.24,.2,.24],lion,6,4);
      for(const u of[-1,.6])for(const e of[-.32,.32]){rod(g,L(u,3.8,e),L(u+.12,3,e),.2,lion,6,.13);ball(g,L(u+.22,3.05,e),[.24,.14,.24],lion,6,3)}rod(g,L(-1.2,4.1,0),L(-1.75,3.7,.1),.09,lion,5);rod(g,L(-1.75,3.7,.1),L(-1.6,3.05,.3),.09,lion,5,.14);figure(g,...L(2.5,3,0),1.6,yaw,marble,true)}
    // the column: base mouldings, a fluted shaft with garlanded bands, a Corinthian capital
    disc(2.9,11.8,12.6,pale,24);disc(2.5,12.6,13.2,stone,24);rod(g,[x,y+13.2,z],[x,y+33,z],1.65,shaft,24,1.35);
    for(let i=0;i<24;i++){const a=i/24*TAU;rod(g,[x+Math.cos(a)*1.66,y+13.4,z+Math.sin(a)*1.66],[x+Math.cos(a)*1.36,y+32.8,z+Math.sin(a)*1.36],.07,shade,3)}
    for(const h of[17.5,23,28.5]){const r=1.68-(h-13)*.0155;rod(g,[x,y+h,z],[x,y+h+.55,z],r+.14,'#a99a78',24);for(let i=0;i<14;i++){const a=i/14*TAU;ball(g,[x+Math.cos(a)*(r+.2),y+h-.15-(i%2)*.2,z+Math.sin(a)*(r+.2)],[.26,.2,.26],'#a99a78',6,4)}}
    rod(g,[x,y+33,z],[x,y+35.3,z],1.4,shaft,20,2.35);for(let i=0;i<16;i++){const a=i/16*TAU;ball(g,[x+Math.cos(a)*1.8,y+34.1,z+Math.sin(a)*1.8],[.3,.8,.3],shade,5,4)}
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

  /* ---- the Diana fountain: a dark eight-sided basin with planting round it, two bowls, falling water, and on a tall stone the
     bronze archer on her toes, the bow held high ---- */
  function diana(){const[x,z]=R.mex.marks.diana,y=H(x,z),g=new Geo(),br='#262b28',dark='#2e3134',mid='#575b5c',water='#dcecf2';
    const disc=(r,h0,h1,col,n,r2=r)=>{rod(g,[x,y+h0,z],[x,y+h1,z],r,col,n,r2);for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU;g.tri(x,y+h1,z,x+Math.cos(a)*r2,y+h1,z+Math.sin(a)*r2,x+Math.cos(b)*r2,y+h1,z+Math.sin(b)*r2,C(col),1)}};
    disc(20,-.4,.05,'#66646a',32);disc(13,0,.5,'#8d8a83',24);
    for(let i=0;i<90;i++){const a=i/90*TAU,r=11.6+(i%3)*.4,p=[x+Math.cos(a)*r,y+.5,z+Math.sin(a)*r];for(let k=0;k<5;k++)rod(g,p,[p[0]+rr(-.5,.5),p[1]+rr(.5,1.1),p[2]+rr(-.5,.5)],.07,'#4d6b34',3,.01)}
    disc(10.2,.3,1.9,dark,8);disc(9.5,1.9,1.93,'#4d7f92',8);disc(2.6,1.9,2.9,mid,8);disc(1.8,2.9,3.6,dark,8,4.4);disc(4.2,3.6,3.62,'#6f9fb0',16);disc(1.2,3.6,5,mid,8);disc(1,5,5.5,dark,10,2.9);disc(2.8,5.5,5.52,'#6f9fb0',16);
    disc(1.15,5.5,8.6,dark,8,.95);disc(1.3,8.6,9,mid,8);
    for(const[r0,h,r1,h1,n]of[[2.85,5.4,3.5,3.7,34],[4.35,3.5,5.4,2,48],[1.1,7.4,1.9,5.6,16]])for(let i=0;i<n;i++){const a=i/n*TAU;rod(g,[x+Math.cos(a)*r0,y+h,z+Math.sin(a)*r0],[x+Math.cos(a)*r1,y+h1,z+Math.sin(a)*r1],.05,water,3,.02)}
    const f=centre(),yaw=Math.atan2(f[0]-x,f[2]-z),c=Math.cos(yaw),s=Math.sin(yaw),P=(u,v,e=0)=>[x+u*c+e*s,y+9+v,z-u*s+e*c];
    rod(g,P(0,0),P(.05,1.35),.11,br,6,.2);rod(g,P(.7,.55,-.4),P(.45,.7),.09,br,6,.13);rod(g,P(.45,.7),P(.08,1.35),.13,br,6,.2);rod(g,P(.05,1.3),P(.12,2.3),.24,br,8,.28);ball(g,P(.14,2.68),[.2,.24,.2],br);ball(g,P(.3,2.55,-.1),[.16,.4,.16],br);
    rod(g,P(-.1,2.2),P(-.75,3.1),.085,br,5,.055);rod(g,P(.35,2.15),P(.65,1.95,.1),.085,br,5);rod(g,P(.65,1.95,.1),P(.2,2.4,.15),.065,br,5);
    for(let i=0;i<12;i++){const p=k=>{const a=(k/12-.5)*2.5;return P(-.75-Math.cos(a)*.55+.55+Math.sin(a)*.15,3.1+Math.sin(a)*1.15)};rod(g,p(i),p(i+1),.035,br,4)}
    keep(solid(g,true),x,z,700)}

  /* ---- bronze statues on stone pedestals, and the modern sculptures, where the map has them ---- */
  function statues(){for(const[x,z,mod]of R.mex.statues){const g=new Geo(),y=H(x,z),c=at(nearD(x,z),0),yaw=Math.atan2(c[0]-x,c[2]-z);
      box(g,x,y-.2,z,1.7,.5,1.7,yaw,'#a9a294');box(g,x,y+.3,z,1.15,1.7,1.15,yaw,'#c4bcaa');box(g,x,y+2,z,1.4,.25,1.4,yaw,'#d6cfbe');
      if(mod){const col=any(['#c2452d','#3d6f8f','#d9a42a']);for(let i=0;i<5;i++)ball(g,[x+rr(-.3,.3),y+2.6+i*.4,z+rr(-.3,.3)],[rr(.3,.6),rr(.25,.45),rr(.3,.6)],col,7,4)}else figure(g,x,y+2.25,z,2.3,yaw+rr(-.3,.3),'#46564a',Math.random()<.5);
      keep(solid(g,true),x,z,260)}}
  const nearD=(x,z,a=0,e=R.len)=>{let b=-1e9,m=1e9;for(let d=Math.max(0,a);d<Math.min(R.len,e);d+=4){const q=Math.hypot(samp(R.x,d)-x,samp(R.z,d)-z);if(q<m){m=q;b=d}}return b};

  /* ---- the city: the buildings at their mapped places and heights, windows drawn by the shader ---- */
  let paint=null;
  function blocks(list,r){const P=[],Col=[],Win=[];
      const tri=(a,b,c,col,k,wa,wb,wc)=>{P.push(...a,...b,...c);for(let i=0;i<3;i++)Col.push(col.r*k,col.g*k,col.b*k);Win.push(...wa,...wb,...wc)};
      for(const[h,lo,hex,glass,...xy]of list){const n=xy.length/2,pts=[];for(let i=0;i<n;i++)pts.push([xy[i*2],xy[i*2+1]]);
        const ground=H(pts[0][0],pts[0][1])-.6,y0=ground+lo,y1=ground+h,col=C('#'+hex.toString(16).padStart(6,'0')),kind=glass?2:1,none=[0,0,0];let u=0;
        for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],len=Math.hypot(b[0]-a[0],b[1]-a[1]),light=.84+.24*Math.abs(b[1]-a[1])/(len||1),A=[a[0],y0,a[1]],B=[b[0],y0,b[1]],D=[a[0],y1,a[1]],E=[b[0],y1,b[1]];
          tri(A,B,E,col,light,[u,lo,kind],[u+len,lo,kind],[u+len,y1-ground,kind]);tri(A,E,D,col,light,[u,lo,kind],[u+len,y1-ground,kind],[u,y1-ground,kind]);u+=len}
        for(const f of T.ShapeUtils.triangulateShape(pts.map(p=>new T.Vector2(p[0],p[1])),[])){const[a,b,c]=f.map(i=>[pts[i][0],y1,pts[i][1]]);tri(a,b,c,col,.72,none,none,none)}}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(Col,3));g.setAttribute('win',new T.Float32BufferAttribute(Win,3));g.computeVertexNormals();g.computeBoundingSphere();
      const m=new T.Mesh(g,paint);m.matrixAutoUpdate=false;return m}
  let towns=[];
  function city(){paint=PARK.paint();const tiles=new Map();
    for(const r of R.mex.blocks){const tall=r[0]>=60,n=tall?800:250,k=(tall?'t':'')+Math.floor(r[4]/n)+','+Math.floor(r[5]/n);let t=tiles.get(k);if(!t)tiles.set(k,t={x:(Math.floor(r[4]/n)+.5)*n,z:(Math.floor(r[5]/n)+.5)*n,r:tall?2100:620,list:[],m:null});t.list.push(r)}
    towns=[...tiles.values()]}

  /* ---- the ways: how wide, how each part is dressed, and where the other direction runs ---- */
  const ROAD='#66646a',WHITE='#eeece4';
  const slot=d=>Math.max(0,Math.min(R.mex.w.length-1,d/20|0)),HALF=d=>R.mex.w[slot(d)];
  const style=d=>{for(const[a,b,k]of R.mex.sec)if(d<b)return k;return 'leafy'};
  const wide=k=>k==='reforma'||k==='park'||k==='norte';
  const paired=d=>{const o=R.mex.off[slot(d)];return o!=null&&o<-8&&o>-26};
  const other=d=>paired(d)?R.mex.off[slot(d)]:wide(style(d))?-15:0; // 0: both directions share the road
  const again=d=>R.mex.again[slot(d)]==='1';
  let cen=null;const centre=()=>{const[x,z]=R.mex.marks.angel;return cen||(cen=[x+900,0,z-560])}; // the old centre lies north-east of the Angel
  /* the circle round the Angel */
  let rr0=0;const ringR=()=>{if(rr0)return rr0;const[x,z]=R.mex.marks.angel;let m=1e9;for(let d=0;d<R.len;d+=4)m=Math.min(m,Math.hypot(samp(R.x,d)-x,samp(R.z,d)-z));return rr0=Math.max(38,m)};
  const inRing=(p,pad=0)=>Math.hypot(p[0]-R.mex.marks.angel[0],p[2]-R.mex.marks.angel[1])<ringR()+6+pad;
  const CLEAR={diana:20,ahuehuete:20,cuauhtemoc:14,mujeres:18,caballito:12,cibeles:14,tlaloc:8,voladores:10,estela:10};
  const clear_=(p,pad=0)=>{if(inRing(p,pad))return true;for(const k in CLEAR){const q=R.mex.marks[k];if(Math.abs(p[0]-q[0])<CLEAR[k]+pad&&Math.abs(p[2]-q[1])<CLEAR[k]+pad&&Math.hypot(p[0]-q[0],p[2]-q[1])<CLEAR[k]+pad)return true}return false};
  function ring(){const g=new Geo(),[x,z]=R.mex.marks.angel,r=ringR(),p=(a,q)=>{const px=x+Math.cos(a)*q,pz=z+Math.sin(a)*q;return[px,H(px,pz)+.07,pz]};
    for(let i=0;i<96;i++){const a=i/96*TAU,b=(i+1)/96*TAU;quad(g,p(a,r-6),p(b,r-6),p(b,r+6),p(a,r+6),ROAD);quad(g,p(a,34),p(b,34),p(b,r-6),p(a,r-6),'#bdb6a6');if(i%2)quad(g,p(a,r-.08),p(b,r-.08),p(b,r+.08),p(a,r+.08),'#e9e7df')}
    keep(solid(g,false),x,z,900)}

  const LEN=200;
  function piece(k){const a=k*LEN,b=Math.min(R.len,a+LEN),g=new Geo(),cast=new Geo(),posted=[],grid=(d,o)=>{const p=at(d,o);p[1]=H(p[0],p[2]);return p};
    for(let d=a;d<b;d+=3){const e=Math.min(b,d+3),W_=HALF(d),o2=other(d),sty=style(d),flat=(p,y)=>[p[0],H(p[0],p[2])+y,p[2]],q=(d_,o,y)=>flat(at(d_,o),y);
      // lines on our own road
      for(const o of[-W_+.25,W_-.25])quad(g,at(d,o-.07,.03),at(e,o-.07,.03),at(e,o+.07,.03),at(d,o+.07,.03),WHITE);
      if(d%9<3)for(const o of W_>=5?[-W_/3,W_/3]:[0])quad(g,at(d,o-.06,.03),at(e,o-.06,.03),at(e,o+.06,.03),at(d,o+.06,.03),WHITE);
      if(!o2||again(d)||!wide(sty))continue;
      const m=at(d,o2/2);if(clear_(m,4))continue;
      // the other direction, where the ride itself does not come that way
      if(!paired(d)){quad(g,q(d,o2-W_,.2),q(e,o2-W_,.2),q(e,o2+W_,.2),q(d,o2+W_,.2),ROAD);if(d%9<3)for(const o of[o2-2,o2+2])quad(g,q(d,o-.06,.23),q(e,o-.06,.23),q(e,o+.06,.23),q(d,o+.06,.23),WHITE)}}
    // the middle strip: triangle planters of pale concrete, point to side by turns, with grass in them
    for(let d=a,i=a/3|0;d<b-3;d+=3,i++){const o2=other(d);if(!wide(style(d))||again(d)||o2>-13)continue;const mo=o2/2,m=at(d,mo);if(clear_(m,8))continue;const s=i%2?1:-1,A=grid(d+.15,mo-1.15*s),B=grid(d+2.95,mo-1.15*s),Cc=grid(d+1.55,mo+1.15*s),mid=[0,1,2].map(k=>(A[k]+B[k]+Cc[k])/3),T_=[A,B,Cc],up=(p,y)=>[p[0],p[1]+y,p[2]],inn=p=>[0,1,2].map(k=>mix(p[k],mid[k],.3));
      for(let j=0;j<3;j++){const u=T_[j],v=T_[(j+1)%3],ui=inn(u),vi=inn(v);quad(g,up(u,0),up(v,0),up(v,.5),up(u,.5),'#a9a59b',.9);quad(g,up(u,.5),up(v,.5),up(vi,.5),up(ui,.5),'#d8d4c9')}
      g.tri(...up(inn(A),.45),...up(inn(B),.45),...up(inn(Cc),.45),C(i%5?'#4c7a33':'#5f8a3a'),1);for(let k=0;k<4;k++){const p=[0,1,2].map(j=>mix(mid[j],inn(T_[k%3])[j],rr(0,.8)));rod(g,up(p,.4),up(p,rr(.65,.9)),.26,k%2?'#578a36':'#3f6a2c',3,.01)}}
    // lamp posts, benches, stalls
    for(let d=a+2;d<b;d+=30){if(again(d))continue;const o2=other(d),W_=HALF(d);for(const[o,side,skew]of[[W_+1.4,1,0],[o2-W_-1.4,-1,15]]){if(d+skew>=R.len)continue;const p=grid(d+skew,o);if(!clear_(p,1))lamp(g,p,at(d+skew,0)[3],side)}}
    for(let d=a+22;d<b;d+=34){if(again(d)||!wide(style(d))&&style(d)!=='calzada')continue;const p=grid(d,HALF(d)+2),yaw=p[3];if(clear_(p,2))continue;box(g,p[0],p[1]+.3,p[2],.7,.22,2.6,yaw,'#cbbf9f');for(const e of[-1,1])box(g,p[0]+Math.sin(yaw)*e,p[1],p[2]+Math.cos(yaw)*e,.75,.35,.35,yaw,'#b8ab8a')}
    for(let d=a+75;d<b;d+=190){if(again(d))continue;const p=grid(d,HALF(d)+6.5);if(clear_(p,8))continue;box(g,p[0],p[1],p[2],1.8,2.3,3,p[3],'#2f3a34');box(g,p[0],p[1]+2.3,p[2],2.8,.2,4,p[3],'#2f8a55')}
    officials(a,b,cast,posted);
    const meshes=[solid(g,false),solid(cast,true)];for(const m of meshes)group.add(m);
    return{meshes,posted}}
  /* the trees of each piece, as the map data placed them */
  let rows=null;const byPiece=()=>{const t=R.mex.trees,m=new Map();for(let i=0;i<t.length;i+=3){const x=t[i]/10,z=t[i+1]/10,k=Math.floor(x/LEN)+','+Math.floor(z/LEN);(m.get(k)||m.set(k,[]).get(k)).push([x,z,t[i+2]])}return m};
  /* which pieces of the way are near */
  let spots=null,live=new Map(),woods=new Map();const where=()=>{const a=[];for(let k=0;k*LEN<R.len;k++){const d=Math.min(R.len,k*LEN+LEN/2);a.push([samp(R.x,d),samp(R.z,d)])}return a};
  function reach(all){const x=cam.position.x,z=cam.position.z;let built=0,moved=false;
    for(let k=0;k<spots.length;k++){const d=Math.hypot(spots[k][0]-x,spots[k][1]-z),q=live.get(k);
      if(!q&&d<430&&(all||built<1)){live.set(k,piece(k));built++}else if(q&&d>620){for(const m of q.meshes){group.remove(m);m.geometry.dispose()}live.delete(k)}}
    for(const t of towns){const d=Math.hypot(t.x-x,t.z-z);if(!t.m&&d<t.r&&(all||built<2)){t.m=blocks(t.list);group.add(t.m);built++}else if(t.m&&d>t.r+250){group.remove(t.m);t.m.geometry.dispose();t.m=null}}
    for(let a=Math.floor((x-400)/LEN);a<=(x+400)/LEN;a++)for(let b=Math.floor((z-400)/LEN);b<=(z+400)/LEN;b++){const key=a+','+b,l=rows.get(key);if(!l||woods.has(key))continue;if(!all&&built>2)break;built++;moved=true;
      woods.set(key,{x:(a+.5)*LEN,z:(b+.5)*LEN,list:l.map(([x,z,k])=>{const p=[x,H(x,z)-.1,z],h=Math.abs(Math.sin(x*12.9+z*78.2)*43758.5)%1;return[p,.85+.4*h,h*TAU,k]})})}
    for(const[key,w]of woods)if(Math.hypot(w.x-x,w.z-z)>650){woods.delete(key);moved=true}
    if(moved)sx=1e9}

  /* a few tree shapes, used over and over: shade trees, jacarandas in bloom and palms */
  const leaf=new T.IcosahedronGeometry(1,0);
  function tree(kind,far){const g=new Geo(),cols=kind==='jac'?['#8a6cc8','#9d80d6','#7c60b8','#aa92e0']:['#4d7d33','#61943d','#719f44','#467030'];
    if(kind==='palm'){rod(g,[0,0,0],[.2,8,0],.22,'#7b6a54',5,.14);for(let i=0;i<9;i++){const a=i/9*TAU,c=Math.cos(a),s=Math.sin(a);quad(g,[.2,8,0],[.2+c*1.4-s*.35,8.7,s*1.4+c*.35],[.2+c*2.9,7.4,s*2.9],[.2+c*1.4+s*.35,8.7,s*1.4-c*.35],i%2?'#4f7a33':'#5f8c3a',1)}return solid(g,false).geometry}
    if(far){rod(g,[0,0,0],[.12,4.6,0],.22,'#54443a',3,.14);
      const p=leaf.attributes.position;for(const[u,v,e,r]of[[0,6.8,0,1.9],[-1.6,5.8,.6,1.5],[1.6,5.7,-.7,1.5],[.2,5.6,1.6,1.4]])for(let i=0;i<p.count;i+=3){const q=j=>[u+p.getX(i+j)*r,v+p.getY(i+j)*r*.85,e+p.getZ(i+j)*r];g.tri(...q(0),...q(1),...q(2),C(cols[(i/3+(r*20|0))%4]),.98+.25*(p.getY(i)+1)/2)}
      return solid(g,false).geometry}
    rod(g,[0,0,0],[.15,3.4,0],.22,'#54443a',5,.14);for(const[u,e]of[[-1.3,.4],[1.2,-.6],[.2,1.3]])rod(g,[.1,2.8,0],[u,5,e],.1,'#54443a',3,.06);
    const p=leaf.attributes.position;for(const[u,v,e,r]of[[0,6.7,0,1.6],[-1.9,5.7,.5,1.15],[1.8,5.5,-.8,1.2],[.3,5.4,1.9,1.1],[-.5,5.8,-1.8,1.1],[1.1,7.5,.8,1],[-1.1,7.4,-.4,1.05],[-1.3,6.5,1.3,1.05],[1.5,6.6,.9,1.1],[.8,6.4,-1.5,1.1],[-1.4,6.2,-1,1],[0,8,-.2,.9]])for(let i=0;i<p.count;i+=3){const q=j=>[u+p.getX(i+j)*r+Math.sin((i+j)*7.1)*.12,v+p.getY(i+j)*r*.85,e+p.getZ(i+j)*r];g.tri(...q(0),...q(1),...q(2),C(cols[(i/3+(r*20|0))%4]),.98+.25*(p.getY(i)+1)/2)}
    return solid(g,false).geometry}
  const KINDS=['green','jac','palm'],ROOM=900;
  function trees(){const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    runs.trees=KINDS.map(k=>[tree(k),k==='palm'?tree(k):tree(k,true)].map(geo=>{const m=new T.InstancedMesh(geo,mat,ROOM);m.count=0;m.frustumCulled=false;group.add(m);return m}))}
  /* sorted again when the camera has moved or turned */
  let sx=1e9,sz=1e9,sfx=0,sfz=0;
  function sortTrees(){const x=cam.position.x,z=cam.position.z;if(Math.hypot(x-sx,z-sz)<3&&fx*sfx+fz*sfz>.99)return;sx=x;sz=z;sfx=fx;sfz=fz;
    const n=KINDS.map(()=>[0,0]);
    for(const w of woods.values())for(const[p,s,yaw,k]of w.list){const dx=p[0]-x,dz=p[2]-z,d2=dx*dx+dz*dz;if(d2>280*280||!seen(dx,dz,d2))continue;const far=d2<38*38?0:1,i=n[k][far];if(i<ROOM){put(runs.trees[k][far],i,p,yaw,s);n[k][far]++}}
    runs.trees.forEach((pair,k)=>pair.forEach((m,far)=>{m.count=n[k][far];m.instanceMatrix.needsUpdate=true}))}
  /* the tall grey lamp post with its long curved arm out over the road */
  function lamp(g,p,yaw,side){const k='#9aa0a4',c=Math.cos(yaw)*side,s=-Math.sin(yaw)*side,P=(u,y)=>[p[0]+u*c,p[1]+y,p[2]+u*s];rod(g,p,[p[0],p[1]+9,p[2]],.13,k,6,.08);
    for(const[h,l]of[[8.2,3.2],[6.4,2]]){let a=P(0,h);for(let i=1;i<=5;i++){const t=i/5*Math.PI/2,b=P(Math.sin(t)*l*.2+i/5*l*.8,h+Math.sin(t)*1.1);rod(g,a,b,.05,k,4);a=b}box(g,...P(l+.3,h+1.02),.75,.14,.34,yaw,'#6f7579')}}
  let pass=null;const angelPass=()=>{if(pass)return pass;const l=[];let in_=false;for(let d=0;d<R.len;d+=2){const q=inRing(at(d,0),3);if(q&&!in_)l.push([d,d]);if(q)l[l.length-1][1]=d;in_=q}return pass=l};
  function crossings(){const g=new Geo();if(!angelPass().length)return;const[first,last]=angelPass()[0];
    for(const d of[first-9,last+5])for(const mid of[0,other(d)])for(let o=-HALF(d)+.5;o<HALF(d)-.4;o+=1.1){const q=(dd,oo)=>{const p=at(dd,oo);return[p[0],mid?H(p[0],p[2])+.24:p[1]+.035,p[2]]};quad(g,q(d,mid+o),q(d+4,mid+o),q(d+4,mid+o+.55),q(d,mid+o+.55),'#e9e7df')}
    keep(solid(g,false),R.mex.marks.angel[0],R.mex.marks.angel[1],800)}
  /* green direction boards on posts, as on the avenue; the street names are the mapped ones */
  function signs(){const board=t=>{const map=LOOK.kit.paint(512,96,(x,w,h)=>{x.fillStyle='#12804a';x.fillRect(0,0,w,h);x.strokeStyle='#fff';x.lineWidth=5;x.strokeRect(5,5,w-10,h-10);x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font='700 54px Arial,sans-serif';x.fillText(t,w/2,h/2+3,w-40)});return new T.MeshLambertMaterial({map,emissive:0x222222})};
    if(!angelPass().length)return;const first=angelPass()[0][0];
    for(const[d,lines]of[[first-85,['\u2191 EJE 3 PONIENTE','R\u00cdO T\u00cdBER \u2192','\u2191 EJE 2 PONIENTE']],[first+190,['\u2191 CHAPULTEPEC','R\u00cdO MISISIPI \u2192']]]){if(d<10||d>R.len-10)continue;const p=at(d,HALF(d)+1),q=at(d-12,0),yaw=Math.atan2(q[0]-p[0],q[2]-p[2]),G=new T.Group(),g=new Geo();p[1]=H(p[0],p[2]);rod(g,[1.9,0,-.08],[1.9,7.4,-.08],.11,'#9aa0a4',6);rod(g,[-1.9,6.9,-.08],[1.9,6.9,-.08],.06,'#9aa0a4',4);G.add(solid(g,false));
      lines.forEach((t,i)=>{const m=new T.Mesh(new T.PlaneGeometry(3.6,.68),board(t));m.position.set(-.1,6.5-i*.74,0);G.add(m)});G.position.set(p[0],p[1],p[2]);G.rotation.y=yaw;keep(G,p[0],p[2],260)}}
  /* the white tents of a Sunday round the edge of the circle */
  function tents(){const g=new Geo(),[x,z]=R.mex.marks.angel,r=ringR()+9.5;for(const a0 of[.5,1,3.6,4.1,5.4])for(let k=0;k<3;k++){const a=a0+k*.09,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r,y=H(px,pz),yaw=-a+Math.PI/2,c=Math.cos(yaw),s=Math.sin(yaw),P=(u,v,e)=>[px+u*c+e*s,y+v,pz-u*s+e*c];
      for(const u of[-1.6,1.6])for(const e of[-1.6,1.6])rod(g,P(u,0,e),P(u,2.3,e),.04,'#d8dcdc',4);const t=P(0,3.4,0),q=[P(-1.7,2.3,-1.7),P(1.7,2.3,-1.7),P(1.7,2.3,1.7),P(-1.7,2.3,1.7)];for(let i=0;i<4;i++)g.tri(...q[i],...q[(i+1)%4],...t,C('#f5f5f1'),i%2?.86:1)}
    keep(solid(g,false),x,z,600)}

  /* ---- police at the side streets and along the way, their cars, barriers and cones; volunteers in green vests ---- */
  function bodies(make,list){const geo=make.geo(),n=list.length,Pa=new Float32Array(n*4),A=new Float32Array(n*4),m=new T.InstancedMesh(geo,W.mat,Math.max(1,n));list.forEach((p,i)=>{Pa.set(p.pal,i*4);A[i*4]=p.run||0});
    geo.setAttribute('iPal',new T.InstancedBufferAttribute(Pa,4));const run=new T.InstancedBufferAttribute(A,4);run.setUsage(T.DynamicDrawUsage);geo.setAttribute('iRun',run);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.count=n;m.userData.run=run;m.castShadow=true;m.customDepthMaterial=W.shade;return m}
  const mx=new T.Matrix4(),qt=new T.Quaternion(),up=new T.Vector3(0,1,0),sc=new T.Vector3(),ps=new T.Vector3();
  const put=(m,i,p,yaw,s=1)=>m.setMatrixAt(i,mx.compose(ps.set(p[0],p[1],p[2]),qt.setFromAxisAngle(up,yaw),sc.set(s,s,s)));
  function policeCar(g,x,z,yaw){const y=H(x,z),c=Math.cos(yaw),s=Math.sin(yaw),P=(u,v,e)=>[x+u*c+e*s,y+v,z-u*s+e*c],bx=(u,v,e,w,h,d,col)=>{const p=P(u,v,e);box(g,p[0],p[1],p[2],w,h,d,yaw,col)};
    bx(0,.35,0,1.9,.65,4.6,'#f2f3f1');bx(0,.55,0,1.93,.22,4.62,'#1b2a5a');bx(0,.99,-.3,1.72,.52,2.3,'#27333f');bx(0,1.5,-.3,1.76,.09,2.2,'#1b2a5a');bx(-.4,1.59,-.3,.6,.16,.35,'#d8231f');bx(.4,1.59,-.3,.6,.16,.35,'#1c4fd0');
    for(const u of[-1,1])for(const e of[-1.5,1.5])rod(g,P(u*.75,.36,e),P(u*1,.36,e),.36,'#17181a',6);for(const u of[-1,1]){bx(u*.62,.62,2.31,.34,.14,.03,'#fff6cf');bx(u*.62,.62,-2.31,.34,.14,.03,'#b3202a')}}
  function barrier(g,x,z,yaw){const y=H(x,z),c=Math.cos(yaw),s=Math.sin(yaw),P=(u,v)=>[x+u*c,y+v,z-u*s],k='#c9ced1';for(const v of[.25,1.05])rod(g,P(-1.05,v),P(1.05,v),.025,k,4);for(let i=0;i<=5;i++){const u=-1.05+i*.42,a=P(u-.012,.25),b=P(u+.012,.25),c_=P(u+.012,1.05),d=P(u-.012,1.05);quad(g,a,b,c_,d,k)}for(const u of[-.9,.9]){rod(g,P(u,0),P(u,.25),.02,k,4);box(g,x+u*c,y,z-u*s,.08,.05,.6,yaw,k)}}
  const cone=(g,x,z)=>{const y=H(x,z);rod(g,[x,y,z],[x,y+.04,z],.22,'#e8641b',4);rod(g,[x,y+.04,z],[x,y+.7,z],.15,'#e8641b',8,.03);rod(g,[x,y+.3,z],[x,y+.45,z],.105,'#f4f2ec',8,.075)};
  function officials(a,b,g,posted){const F=(x,z,tx,tz,kind)=>{const police=kind==='police';posted.push({way:'still',k:'officer',v:0,run:0,spin:0,size:1,p:[x,H(x,z),z],yaw:Math.atan2(tx-x,tz-z),tone:C(police?'#1b2a5a':'#3faa3a'),pal:police?[13,15,any([16,17,19]),15]:[any([10,9]),any([1,30,15]),any([16,17,18,19]),any([4,10])]})};
    // barriers and a patrol car closing the side streets that reach this piece
    for(const[x,z,ux,uz]of R.mex.cross){if(!(x>=Math.min(samp(R.x,a),samp(R.x,b))-70&&x<=Math.max(samp(R.x,a),samp(R.x,b))+70))continue;const d=nearD(x,z,a-100,b+100);if(d<a||d>=b)continue;const c=at(d,0),out=(x-c[0])*ux+(z-c[2])*uz>0?1:-1,yaw=Math.atan2(ux,uz);
      for(let i=-1;i<=1;i++)barrier(g,x+uz*i*2.2,z-ux*i*2.2,yaw);policeCar(g,x+ux*out*4,z+uz*out*4,yaw+Math.PI/2);F(x-ux*out*1.2+uz*2,z-uz*out*1.2-ux*2,c[0],c[2],'police');F(x-ux*out*1.2-uz*3,z-uz*out*1.2+ux*3,c[0],c[2],'vol')}
    // officers and volunteers at the kerb
    for(let d=Math.ceil((a-45)/95)*95+45;d<b&&d<R.len-20;d+=95){if(d<a)continue;const s=(d/95|0)%2?1:-1,p=at(d,s*(HALF(d)+1)),c=at(d-25,0);if(clear_(p))continue;F(p[0],p[2],c[0],c[2],(d/95|0)%3?'police':'vol');if((d/95|0)%3===1){const q=at(d+2.2,s*(HALF(d)+1.3));F(q[0],q[2],c[0],c[2],'vol')}}
    // cones and barriers where the road meets the circle of the Angel
    for(const[first]of angelPass())if(first>=a&&first<b){const car=at(first-6,HALF(first)+4.2);policeCar(g,car[0],car[2],car[3]);for(let i=0;i<9;i++){const p=at(first-12+i*2.4,HALF(first)+.35);cone(g,p[0],p[2])}}}
  /* the start and the finish: an arch over the road */
  function arches(){for(const[d,t]of[[14,'SALIDA'],[R.len-12,'META']]){const p=at(d,0),q=at(d-6,0),W_=HALF(d)+.8,yaw=Math.atan2(q[0]-p[0],q[2]-p[2]),G=new T.Group(),g=new Geo();for(const s of[-1,1]){rod(g,[s*W_,0,0],[s*W_,4.6,0],.28,'#c8417a',8);rod(g,[s*W_,4.6,0],[s*(W_-1),5.6,0],.28,'#c8417a',8)}box(g,0,5.2,0,(W_-1)*2,.9,.4,0,'#c8417a');G.add(solid(g,true));
      const map=LOOK.kit.paint(512,80,(x,w,h)=>{x.fillStyle='#c8417a';x.fillRect(0,0,w,h);x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font='700 56px Arial,sans-serif';x.fillText(t+'  \u00b7  DOMINGO',w/2,h/2+3,w-30)});const m=new T.Mesh(new T.PlaneGeometry((W_-1.2)*2,.78),new T.MeshLambertMaterial({map,emissive:0x333333}));m.position.set(0,5.65,.23);G.add(m);G.position.set(p[0],p[1],p[2]);G.rotation.y=yaw;keep(G,p[0],p[2],300)}}

  /* ---- the Sunday crowd: people on both carriageways, all round the circle, on the Angel's steps and on the pavements.
     Near the camera they are full figures; further off, a simple shape each, so that there can be many hundreds ---- */
  const NEAR=24,MID=65,CAP=70;
  function simple(rides,tiny){const g=new Geo(),put3=(a,b,r,col,n=3,r2=r)=>rod(g,a,b,r,col,n,r2),skin='#b98560',legs='#23262c',white=[1,1,1];
    const tint=(a,b,r,n,r2)=>{const i=g.c.length;put3(a,b,r,'#ffffff',n,r2);for(let k=i;k<g.c.length;k++)g.c[k]=Math.min(1,g.c[k]*1.05)};
    const shirtFrom=()=>g.p.length/3;let s0,s1;
    const flat=(a,b,c,d,col)=>quad(g,a,b,c,d,col,1);
    if(tiny){if(rides){for(const z of[-.52,.52]){const o=[[0,.01,z],[0,.34,z+.33],[0,.67,z],[0,.34,z-.33]],n=[[0,.09,z],[0,.34,z+.25],[0,.59,z],[0,.34,z-.25]];for(let i=0;i<4;i++)flat(o[i],o[(i+1)%4],n[(i+1)%4],n[i],'#3a3d42')}put3([0,.3,0],[0,.95,-.15],.1,legs);s0=shirtFrom();tint([0,.9,-.2],[0,1.4,.1],.2,3,.2);s1=shirtFrom();put3([0,1.45,.16],[0,1.72,.18],.13,skin)}
      else{put3([0,0,0],[0,.9,0],.14,legs,3,.16);s0=shirtFrom();tint([0,.88,0],[0,1.46,0],.22,3,.24);s1=shirtFrom();put3([0,1.5,0],[0,1.78,0],.13,skin)}}
    else if(rides){for(const z of[-.52,.52])for(let i=0;i<8;i++){const a=i/8*TAU,b=(i+1)/8*TAU,w=(an,r)=>[0,.34+Math.cos(an)*r,z+Math.sin(an)*r];flat(w(a,.35),w(b,.35),w(b,.29),w(a,.29),'#17181a')}
      put3([0,.34,-.52],[0,.72,-.1],.025,'#3a3d42');put3([0,.72,-.1],[0,.75,.36],.025,'#3a3d42');put3([0,.75,.36],[0,.34,.52],.025,'#3a3d42');for(const x of[-.09,.09]){put3([x,.92,-.2],[x,.62,.08],.07,legs);put3([x,.62,.08],[x,.28,-.04],.055,skin)}
      s0=shirtFrom();tint([0,.92,-.2],[0,1.38,.1],.15,4,.18);s1=shirtFrom();ball(g,[0,1.57,.18],[.12,.13,.12],skin,4,2);ball(g,[0,1.66,.18],[.13,.08,.14],'#2a2a2e',4,2);put3([-.17,1.3,.08],[-.2,.95,.42],.04,skin);put3([.17,1.3,.08],[.2,.95,.42],.04,skin)}
    else{for(const x of[-.09,.09])put3([x,0,x*2],[x,.9,0],.065,legs);s0=shirtFrom();tint([0,.88,0],[0,1.46,0],.17,4,.2);s1=shirtFrom();ball(g,[0,1.65,0],[.12,.13,.12],skin,4,2);ball(g,[0,1.72,-.02],[.13,.08,.13],'#2a1d16',4,2);for(const x of[-.23,.23])put3([x,1.4,0],[x*1.1,.85,0],.045,skin)}
    const geo=solid(g,false).geometry,own=new Float32Array(geo.attributes.position.count);own.fill(1,s0,s1);geo.setAttribute('shirt',new T.BufferAttribute(own,1));return geo}
  let farMat=null;
  function farPaint(){if(farMat)return farMat;farMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});farMat.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float shirt;attribute vec3 tone;').replace('#include <color_vertex>','#include <color_vertex>\nif(shirt>.5)vColor.rgb=tone;')};farMat.customProgramCacheKey=()=>'mexfar';return farMat}
  const SHIRT=['#c8202c','#1f5fc0','#e8e8e4','#17181c','#e8c020','#2f8f4a','#e26a1c','#8a4fb0','#e9589a','#2ab0c0','#9a9ea4','#f2f2ee','#1b2a5a'];
  const FRONT=260,BACK=90;
  const pal=()=>[any([4,5,6,7,8,9,10,11,12,3,0,14]),any([0,1,15,2,30,31]),any([16,17,18,18,19]),any([4,0,5,6,9,3,20,21,22])];
  const who=()=>{const q=Math.random();return q<.62?['city',rr(2.8,6)]:q<.72?['road',rr(6,8.5)]:q<.88?['walk',rr(.9,1.5)]:q<.94?['run',rr(2.4,3.3)]:['kid',rr(2.4,3.4)]};
  const person=o=>{const[k,v]=o.still?[o.still,0]:who();return{k,v,pal:pal(),run:rr(0,TAU),spin:0,tone:C(any(SHIRT)),size:k==='kid'?.72:rr(.93,1.07),...o}};
  function others(){const crowd=[],[ax,az]=R.mex.marks.angel,r=ringR(),throng=[];
    for(let i=0;i<120;i++)crowd.push(person({way:'back',f:rr(-1,1),s:-1e9}));
    for(let i=0;i<80;i++)crowd.push(person({way:'mine',f:Math.random(),s:-1e9}));
    for(let i=0;i<44;i++){const p=person({way:'kerb',side:Math.random()<.5,f:rr(1.6,6),dir:Math.random()<.5?1:-1,s:-1e9});p.k='walk';p.v=rr(.7,1.3);crowd.push(p)}
    for(let i=0;i<300;i++)throng.push(person({way:'ring',s:rr(0,TAU),o:r+rr(-6,5.5)}));
    // sitting and standing about on the steps of the Angel
    for(let i=0;i<120;i++){const a=rr(0,TAU),ri=any([31.6,26,20.2,17.2]),x=ax+Math.cos(a)*ri,z=az+Math.sin(a)*ri,y=H(ax,az)+(ri>30?.3:ri>21?.55:ri>19?1.1:1.6);throng.push(person({way:'still',still:'walk',p:[x,y,z],yaw:Math.atan2(x-ax,z-az)+rr(-1.5,1.5)}))}
    const kit={city:W.cyclist(0,1,0,6),road:W.cyclist(0,1,1,5),kid:W.cyclist(0,1,0,9),walk:W.walker(0,{long:1}),run:W.walker(0,{run:1}),officer:W.stander(1)},full={},most=crowd.length+throng.length+120;
    for(const k in kit){const m=bodies(kit[k],Array.from({length:CAP},()=>({pal:[0,0,16,0]})));m.castShadow=k==='officer';m.count=0;group.add(m);full[k]=m}
    const far={};for(const[k,rides,tiny]of[['bike',true],['foot',false],['bikeFar',true,true],['footFar',false,true]]){const geo=simple(rides,tiny),m=new T.InstancedMesh(geo,farPaint(),most),tone=new T.InstancedBufferAttribute(new Float32Array(most*3),3);tone.setUsage(T.DynamicDrawUsage);geo.setAttribute('tone',tone);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.count=0;group.add(m);far[k]=m}
    Object.assign(runs,{crowd,throng,full,far,most})}
  function move(dt){if(!runs.crowd)return;const{crowd,throng,full,far,most}=runs,[ax,az]=R.mex.marks.angel,n={},f={bike:0,foot:0,bikeFar:0,footFar:0},me=st.real??st.d;for(const k in full)n[k]=0;let close=0;const with_=runs.friends||0,best=with_>2?0:10-with_,mid=with_>2?35:MID; // friends are drawn in full too, so the street crowd gets lighter around them
    const draw=(p,x,y,z,yaw)=>{const dx=x-cam.position.x,dz=z-cam.position.z,d2=dx*dx+dz*dz;if(d2>220*220||!seen(dx,dz,d2))return;
      if(p.v){p.run=(p.run+dt*(p.k==='walk'?p.v*4.5:p.k==='run'?p.v*2.05+2.8:6.8))%TAU;p.spin=(p.spin+dt*p.v/.34)%TAU}
      const m=full[p.k];if(d2<NEAR*NEAR&&n[p.k]<CAP&&close<best){close++;const i=n[p.k]++;m.geometry.attributes.iPal.array.set(p.pal,i*4);m.userData.run.array.set([p.run,p.spin,0,0],i*4);put(m,i,[x,y,z],yaw,p.size)}
      else{const k=(p.k==='walk'||p.k==='run'||p.k==='officer'?'foot':'bike')+(d2>mid*mid?'Far':''),s=far[k],i=f[k];if(i>=most)return;f[k]++;s.geometry.attributes.tone.array.set([p.tone.r,p.tone.g,p.tone.b],i*3);put(s,i,[x,y,z],yaw,p.size)}};
    let every=0;for(const p of crowd){if(with_>2&&every++&1)continue;const dir=p.way==='mine'?1:p.way==='back'?-1:p.dir;p.s+=dir*p.v*dt;
      // left behind or run on ahead: someone new comes into view far off (or close by, after a jump)
      const rel=p.s-me;if(rel<-BACK||rel>FRONT){p.s=me+(Math.abs(rel)>1000?rr(-BACK,FRONT):rel<0?rr(FRONT*.7,FRONT):rr(-BACK,-BACK*.6));p.s=clamp(p.s,me-BACK+1,me+FRONT-1)}
      if(p.s<2||p.s>R.len-2)continue;
      const W_=HALF(p.s),o2=other(p.s);let o;
      if(p.way==='mine'){o=o2?(p.f<.65?-W_+.6+p.f*W_:W_-1.6+p.f):.5+p.f*(W_-1)}
      else if(p.way==='back'){o=o2?o2+p.f*(W_-.8):-.6-Math.abs(p.f)*(W_-1)}
      else o=p.side?W_+p.f:(o2?o2:0)-W_-p.f;p.o=o;
      const q=at(p.s,o),x=q[0],z=q[2];if(clear_([x,0,z],p.way==='kerb'?2:-1))continue;
      if(p.way==='mine'&&Math.abs(p.s-me)<7&&Math.abs(o-2.2)<1.6)continue; // never through the rider
      draw(p,x,p.way==='mine'||p.way==='back'&&!o2?q[1]+.02:H(x,z)+.2,z,q[3]+(dir>0?0:Math.PI))}
    if(Math.hypot(ax-cam.position.x,az-cam.position.z)<330)for(let t=0;t<throng.length;t+=with_>2?4:1){const p=throng[t];if(p.way==='still')draw(p,...p.p,p.yaw);else{p.s=(p.s+p.v*dt/p.o)%TAU;const a=-p.s,x=ax+Math.cos(a)*p.o,z=az+Math.sin(a)*p.o;draw(p,x,H(x,z)+.08,z,Math.atan2(Math.sin(a),-Math.cos(a)))}}
    for(const q of live.values())for(const p of q.posted)draw(p,...p.p,p.yaw);
    for(const k in full){const m=full[k];m.count=n[k];m.visible=n[k]>0;m.instanceMatrix.needsUpdate=m.userData.run.needsUpdate=m.geometry.attributes.iPal.needsUpdate=true}
    for(const k in far){const m=far[k];m.count=f[k];m.instanceMatrix.needsUpdate=m.geometry.attributes.tone.needsUpdate=true}}

  function build(){made=R;group=new T.Group();scene.add(group);pieces=[];runs={};clock=0;rr0=0;cen=null;pass=null;live=new Map();woods=new Map();rows=byPiece();spots=where();
    city();trees();ring();crossings();signs();tents();angel();diana();statues();MEXMARKS.build(tools);arches();others();sx=1e9}
  function clear(){if(group){scene.remove(group);group.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry)o.geometry.dispose()});group=null}made=null;pieces=[];runs={};live=new Map();woods=new Map();towns=[]}
  const tools={Geo,box,rod,ball,quad,solid,keep,H,rr,any,at,centre,nearD:(x,z)=>nearD(x,z),figure};
  let lx=1e9,lz=1e9;
  function step(dt,friends){runs.friends=friends;if(!on()){if(group)clear();return}const first=made!==R;if(first)build();dt=Math.min(dt||0,.1);clock+=dt;runs.friends=friends;
    const jump=first||Math.hypot(cam.position.x-lx,cam.position.z-lz)>60;lx=cam.position.x;lz=cam.position.z;reach(jump);
    for(const p of pieces)p.o.visible=Math.hypot(p.x-cam.position.x,p.z-cam.position.z)<p.r;for(const f of tools.moving||[])f(clock);look();sortTrees();move(dt)}
  /* who is near enough to be heard (world_hear.js) */
  const heard=()=>{const me=st.real??st.d,ride=FARM.ride(),l=[];for(const p of runs.crowd||[]){const e=p.s-me;if(Math.abs(e)<40&&p.o!==undefined){const dir=p.way==='mine'?1:p.way==='back'?-1:p.dir,foot=p.k==='walk'||p.k==='run';l.push({a:p,k:p.k,walk:p.k==='walk',bike:!foot,e,o:p.o-ride,v:p.v,rel:Math.abs(p.v*dir-(st.v||0))})}}return l};
  return{step,clear,on,heard};
})();
