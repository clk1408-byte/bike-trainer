/* ---------- Central Park, New York: one lap of the park drive on a sunny summer weekend, or in the fall or winter if the rider chooses.
   Horse carriages, dog walkers, people on the grass, squirrels, falling leaves, lamps and benches, signs, the landmarks seen from the drive
   and yellow cabs on the streets round the park. Cyclists and runners come from world_company.js, the trees from the ride's files.
   Everything is drawn here; no company, team or brand is shown. Only for the eyes and ears: nothing slows the ride.
   SPOILER inside, near "surprises": don't read on if you ride with this app and want to be caught out. ---------- */
const PARK=(()=>{
  const TAU=6.28318,rr=(a,b)=>a+Math.random()*(b-a),any=l=>l[Math.random()*l.length|0],W=WEEKEND.kit;
  const KEEP=330; // how far round the camera a piece of the roadside is shown
  const on=()=>!!(R&&R.park&&R.scan);
  let group=null,made=null,pieces=[],buggies=[],walkers=[],cabs=[],squirrels=[],leaves=null,hawk=null,balloons=null,clock=0,last=null,life=null,sinceHoof=0,cycleCabs=[],flock=null;
  const at=(d,o,y=0)=>{const a=clamp(d-3,0,R.len),b=clamp(d+3,0,R.len),x=samp(R.x,b)-samp(R.x,a),z=samp(R.z,b)-samp(R.z,a),l=Math.hypot(x,z)||1,q=clamp(d,0,R.len);return[samp(R.x,q)-z/l*o,samp(R.y,q)+y,samp(R.z,q)+x/l*o]};
  const half=d=>SCAN.half(clamp(d,0,R.len));
  /* on the ground beside the road, not on the road's own level */
  const land_=(d,o)=>{const p=at(d,o);p[1]=Math.abs(o)<half(d)+1?p[1]:SCAN.height(p[0],p[2]);return p};
  /* another part of the drive too close to stand something there */
  const crowded=(p,d,gap)=>{for(let q=0;q<R.len;q+=8){if(Math.abs(q-d)>60&&Math.hypot(samp(R.x,q)-p[0],samp(R.z,q)-p[2])<gap)return true}return false};

  /* ---- shapes ---- */
  const quad=(g,a,b,c,d,col,k)=>g.quad(a,b,c,d,C(col),k);
  function box(g,x,y,z,w,h,d,yaw,col){const c=Math.cos(yaw),s=Math.sin(yaw),p=(u,v,e)=>[x+u*w/2*c+e*d/2*s,y+v*h,z-u*w/2*s+e*d/2*c];
    quad(g,p(-1,0,1),p(1,0,1),p(1,1,1),p(-1,1,1),col,1);quad(g,p(1,0,-1),p(-1,0,-1),p(-1,1,-1),p(1,1,-1),col,.82);quad(g,p(1,0,1),p(1,0,-1),p(1,1,-1),p(1,1,1),col,.9);quad(g,p(-1,0,-1),p(-1,0,1),p(-1,1,1),p(-1,1,-1),col,.9);quad(g,p(-1,1,1),p(1,1,1),p(1,1,-1),p(-1,1,-1),col,1.08)}
  function rod(g,a,b,r,col,n=5,r2=r){const u=V(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l=u.length();if(l<.01)return;u.normalize();const s=V(0,1,0).cross(u);if(s.lengthSq()<1e-4)s.set(1,0,0);s.normalize();const t=u.clone().cross(s);
    for(let i=0;i<n;i++){const p=i/n*TAU,q=(i+1)/n*TAU,e=(o,an,k)=>[o[0]+(s.x*Math.cos(an)+t.x*Math.sin(an))*k,o[1]+(s.y*Math.cos(an)+t.y*Math.sin(an))*k,o[2]+(s.z*Math.cos(an)+t.z*Math.sin(an))*k];quad(g,e(a,p,r),e(a,q,r),e(b,q,r2),e(b,p,r2),col,.85+.2*Math.sin(p))}}
  function ball(g,o,r,col,n=8,m=5){const p=(i,j)=>{const a=i/n*TAU,b=j/m*Math.PI;return[o[0]+Math.sin(b)*Math.cos(a)*r[0],o[1]-Math.cos(b)*r[1],o[2]+Math.sin(b)*Math.sin(a)*r[2]]};for(let i=0;i<n;i++)for(let j=0;j<m;j++)quad(g,p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),col,.8+.3*j/m)}
  const solid=(g,cast)=>{const m=g.mesh(cast);m.receiveShadow=false;return m};
  function sign(text,w=2.4,h=.9){const lines=text.split('|'),map=LOOK.kit.paint(512,192,(x,W_,H)=>{x.fillStyle='#1f4a35';x.fillRect(0,0,W_,H);x.strokeStyle='#e8e4d4';x.lineWidth=8;x.strokeRect(10,10,W_-20,H-20);x.fillStyle='#f4f1e4';x.textAlign='center';x.textBaseline='middle';const n=lines.length;lines.forEach((t,i)=>{x.font='800 '+(n>1?56:82)+'px Arial,sans-serif';x.fillText(t,W_/2,H*(i+1)/(n+1)+(n>1?0:6),W_-50)})});map.anisotropy=4;
    return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map,side:T.DoubleSide,emissive:0x222222}))}
  /* put a piece in the world, to be shown only when the camera is near */
  function keep(o,x,z,r=KEEP){group.add(o);pieces.push({o,x,z,r});return o}

  /* ---- the road's own furniture: the runners' lane, park lamps and benches, signs ---- */
  function lamp(g,p){const k='#1d2b25';rod(g,p,[p[0],p[1]+.5,p[2]],.13,k,6,.08);rod(g,[p[0],p[1]+.5,p[2]],[p[0],p[1]+3.3,p[2]],.06,k,5);rod(g,[p[0],p[1]+3.3,p[2]],[p[0],p[1]+3.75,p[2]],.13,'#efe6c0',6,.21);rod(g,[p[0],p[1]+3.75,p[2]],[p[0],p[1]+4.05,p[2]],.27,k,6,.02)}
  function bench(g,p,yaw){const c=Math.cos(yaw),s=Math.sin(yaw),P=(u,y,e)=>[p[0]+u*c+e*s,p[1]+y,p[2]-u*s+e*c],w='#3f6b4a';for(const[y0,e0,y1,e1]of[[.45,.22,.45,-.18],[.62,-.22,.95,-.3]])quad(g,P(-.95,y0,e0),P(.95,y0,e0),P(.95,y1,e1),P(-.95,y1,e1),w,1);for(const u of[-.9,0,.9]){rod(g,P(u,0,.18),P(u,.45,.18),.03,'#22262a',4);rod(g,P(u,0,-.2),P(u,.95,-.3),.03,'#22262a',4)}}
  function piece(a){const g=new Geo(),b=Math.min(R.len,a+200);
    for(let d=a;d<b;d+=3){const e=Math.min(b,d+3);/* from the left: walkers and runners, then a slow and a fast lane for bikes, as on the real drive */
      const line=(o,d0,d1)=>quad(g,at(d0,o-.06,.028),at(d1,o-.06,.028),at(d1,o+.06,.028),at(d0,o+.06,.028),'#e9e7df',1),w=half(d)-.15;line(-2,d,e);line(-w,d,e);line(w,d,e);if((d-a)%9<3)line(1,d,e)}
    for(let d=a+15;d<b;d+=45){const s=(d/45|0)%2?1:-1,p=land_(d,s*(half(d)+1.6));if(!crowded(p,d,9)&&!parkTaken(d,s))lamp(g,p)}
    for(let d=a+40;d<b;d+=70){const s=(d/70|0)%3?1:-1,p=land_(d,s*(half(d)+2.4)),c=at(d,0);if(!crowded(p,d,10)&&!parkTaken(d,s))bench(g,p,Math.atan2(c[0]-p[0],c[2]-p[2]))}
    const c=at((a+b)/2,0);keep(solid(g,false),c[0],c[2])}
  function signs(){for(const[d,text]of R.park.signs){const p=land_(d,half(d)+2.1),q=at(Math.max(0,d-14),0),yaw=Math.atan2(q[0]-p[0],q[2]-p[2]),G=new T.Group(),g=new Geo();
      for(const u of[-1,1])rod(g,[u*1.05,0,-.04],[u*1.05,2.6,-.04],.05,'#22262a',4);G.add(solid(g,false));const m=sign(text);m.position.y=2.2;G.add(m);G.position.set(...p);G.rotation.y=yaw;keep(G,p[0],p[2],260)}}

  /* ---- the landmarks, each where the map has it ---- */
  function landmark(key,draw,far=900){const m=R.park.marks[key];if(!m)return;const g=new Geo(),x=m[0],z=m[1];draw(g,x,SCAN.height(x,z),z);keep(solid(g,false),x,z,far)}
  function landmarks(){
    // Cleopatra's Needle
    landmark('obelisk',(g,x,y,z)=>{box(g,x,y,z,7,1.4,7,0,'#b9ab97');box(g,x,y+1.4,z,3.4,1.6,3.4,0,'#a89b89');rod(g,[x,y+3,z],[x,y+21,z],1.7,'#c7a986',4,1.1);rod(g,[x,y+21,z],[x,y+23,z],1.1,'#c7a986',4,.03)});
    // Belvedere Castle on its rock
    landmark('castle',(g,x,y,z)=>{const st='#8d8980';box(g,x,y-1,z,20,6,14,.3,'#77746d');box(g,x+3,y+5,z,11,6,8,.3,st);rod(g,[x-6,y+5,z],[x-6,y+17,z],3.2,st,8);rod(g,[x-6,y+17,z],[x-6,y+23,z],3.8,'#4f5b56',8,.05);rod(g,[x-6,y+23,z],[x-6,y+27,z],.08,'#22262a',3);quad(g,[x-6,y+27,z],[x-3.4,y+26.6,z],[x-3.4,y+25.4,z],[x-6,y+25.6,z],'#b03030',1);
      for(let i=-4;i<=4;i+=2)box(g,x+3+i*1.2,y+11,z,.9,.8,8,.3,st)});
    // the angel on the fountain
    landmark('angel',(g,x,y,z)=>{const st='#b7ab97',br='#55705f';rod(g,[x,y,z],[x,y+.7,z],8,st,16);rod(g,[x,y+.7,z],[x,y+.72,z],7.3,'#4f7f93',16);rod(g,[x,y,z],[x,y+3.2,z],.9,st,8);rod(g,[x,y+3.2,z],[x,y+3.6,z],2.6,st,12);rod(g,[x,y+3.6,z],[x,y+5.4,z],.5,st,6);rod(g,[x,y+5.4,z],[x,y+5.8,z],1.3,st,10);
      rod(g,[x,y+5.8,z],[x,y+7.6,z],.55,br,7,.25);ball(g,[x,y+7.9,z],[.27,.3,.27],br);for(const s of[-1,1])quad(g,[x+s*.2,y+7.3,z],[x+s*2.1,y+8.6,z-.4],[x+s*1.7,y+7.5,z-.3],[x+s*.3,y+6.5,z],br,1)},500);
    // Bow Bridge: a low cream arch of cast iron over the lake
    landmark('bow',(g,x,y,z)=>{const c='#e9e2cf',base=y+.3,P=(f,o,h)=>[x+(f-.5)*30,base+Math.sin(f*Math.PI)*2.6+h,z+o];for(let i=0;i<12;i++){const a=i/12,b=(i+1)/12;quad(g,P(a,-2.4,0),P(b,-2.4,0),P(b,2.4,0),P(a,2.4,0),'#8a7d68',1);for(const s of[-2.4,2.4]){quad(g,P(a,s,-.7),P(b,s,-.7),P(b,s,0),P(a,s,0),c,.95);rod(g,P(a,s,1.05),P(b,s,1.05),.09,c,4);rod(g,P(a,s,0),P(a,s,1.05),.06,c,4);rod(g,P(a,s,0),P(b,s,1.05),.035,c,3);rod(g,P(a,s,1.05),P(b,s,0),.035,c,3)}}},500);
    // Gapstow Bridge: a stone arch over the pond
    landmark('gapstow',(g,x,y,z)=>{const st='#8f8676',P=(f,o,h)=>[x+(f-.5)*23,y+h,z+o],top=f=>2.4+Math.sin(f*Math.PI)*1.9,under=f=>{const u=(f-.5)/.34;return Math.abs(u)<1?Math.sqrt(1-u*u)*3.3:-.5};for(let i=0;i<20;i++){const a=i/20,b=(i+1)/20;for(const o of[-2.2,2.2])quad(g,P(a,o,under(a)),P(b,o,under(b)),P(b,o,top(b)+.9),P(a,o,top(a)+.9),st,i%2?.92:1);quad(g,P(a,-2.2,top(a)),P(b,-2.2,top(b)),P(b,2.2,top(b)),P(a,2.2,top(a)),'#a69d8c',1)}},400);
    // the round white museum on Fifth Avenue
    landmark('guggenheim',(g,x,y,z)=>{for(let i=0;i<5;i++){const r=13+i*2.3;rod(g,[x,y+4+i*4.6,z],[x,y+7.4+i*4.6,z],r,'#ece9df',20,r+1.2);rod(g,[x,y+7.4+i*4.6,z],[x,y+8.6+i*4.6,z],r-1.6,'#6b7178',20)}},1100);}

  /* ---- the city: every building that can be seen from the drive, at its mapped place, height and shape (park.blocks, see credits/central-park.md).
     Each: height, height it starts at, colour, glass or not, roof (flat, point, dome), roof height, which walls can be seen, whether its flat top can, then its corners. Windows are drawn by the shader, not built ---- */
  let cityMat=null;
  function cityPaint(){if(cityMat)return cityMat;cityMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    cityMat.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 win;varying vec3 vWin;varying float vFar;').replace('#include <project_vertex>','#include <project_vertex>\nvWin=win;vFar=-mvPosition.z;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWin;varying float vFar;').replace('#include <color_fragment>',`#include <color_fragment>
        if(vWin.z>.5&&vWin.z<2.5){float glass=step(1.5,vWin.z),far=1.-smoothstep(350.,900.,vFar);
          vec2 cell=fract(vWin.xy/mix(vec2(3.1,3.4),vec2(1.6,3.9),glass));
          float pane=mix(step(.28,cell.x)*step(cell.x,.72)*step(.3,cell.y)*step(cell.y,.8),step(.08,cell.x)*step(.14,cell.y),glass);
          float share=mix(.22,.79,glass),lit=mix(share,pane,far);
          diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.38,.43,.5),vec3(1.16,1.2,1.24),glass),lit);}
        if(vWin.z>2.5){ // the buildings drawn one by one: a window in every bay and floor, with its sill and lintel; arched where z is 4
          vec2 c=fract(vWin.xy);float arch=step(3.5,vWin.z),x=abs(c.x-.5),w=mix(.22,.26,arch);
          float pane=step(x,w)*step(.2,c.y)*mix(step(c.y,.8),max(step(c.y,.64),step(length(vec2(x/w,(c.y-.64)/.24)),1.)),arch);
          float trim=step(x,w+.05)*(step(.13,c.y)*step(c.y,.2)+(1.-arch)*step(.8,c.y)*step(c.y,.86));
          float near_=1.-smoothstep(450.,1000.,vFar);
          diffuseColor.rgb*=mix(vec3(.84),mix(mix(vec3(1.),vec3(1.22),trim),mix(vec3(.3,.34,.4),vec3(.55,.62,.72),step(.82,fract(floor(vWin.x)*.37+floor(vWin.y)*.61))),pane),near_);}`)};
    cityMat.customProgramCacheKey=()=>'parkcity';return cityMat}
  function city(){const rows=R.park.blocks||[],tiles=new Map();
    for(const r of rows){const k=Math.floor(r[8]/800)+','+Math.floor(r[9]/800);(tiles.get(k)||tiles.set(k,[]).get(k)).push(r)}
    for(const list of tiles.values()){const P=[],Col=[],Win=[];
      const tri=(a,b,c,col,k,wa,wb,wc)=>{P.push(...a,...b,...c);for(let i=0;i<3;i++)Col.push(col.r*k,col.g*k,col.b*k);Win.push(...wa,...wb,...wc)};
      for(const[h,lo,hex,glass,roof,rh,walls,lid,...xy]of list){const n=xy.length/2,pts=[];let cx=0,cz=0;for(let i=0;i<n;i++){pts.push([xy[i*2],xy[i*2+1]]);cx+=xy[i*2]/n;cz+=xy[i*2+1]/n}
        const ground=SCAN.height(cx,cz)-.6,y0=ground+lo,y1=ground+h-(roof?Math.min(rh,h-lo):0),col=C('#'+hex.toString(16).padStart(6,'0')).clone().lerp(C('#8d98a4'),(hex>>16&255)+(hex>>8&255)+(hex&255)<250?.35:0),kind=glass?2:1,none=[0,0,0];let u=0;
        for(let i=0;i<n;i++){if(walls[i]!=='1')continue;const a=pts[i],b=pts[(i+1)%n],len=Math.hypot(b[0]-a[0],b[1]-a[1]),light=.86+.2*Math.abs(b[1]-a[1])/(len||1);
          const A=[a[0],y0,a[1]],B=[b[0],y0,b[1]],D=[a[0],y1,a[1]],E=[b[0],y1,b[1]],v0=lo,v1=y1-ground;
          tri(A,B,E,col,light,[u,v0,kind],[u+len,v0,kind],[u+len,v1,kind]);tri(A,E,D,col,light,[u,v0,kind],[u+len,v1,kind],[u,v1,kind]);u+=len}
        if(!roof){if(lid)for(const f of T.ShapeUtils.triangulateShape(pts.map(p=>new T.Vector2(p[0],p[1])),[])){const[a,b,c]=f.map(i=>[pts[i][0],y1,pts[i][1]]);tri(a,b,c,col,.72,none,none,none)}}
        else{const top=ground+h,R_=hex===0x6f9c87||hex===0x5f8272?col:col.clone().multiplyScalar(.9);
          const ring=(f,y)=>pts.map(p=>[cx+(p[0]-cx)*f,y,cz+(p[1]-cz)*f]),steps=roof===2?[[1,y1],[.82,mix(y1,top,.55)],[.45,mix(y1,top,.86)],[0,top]]:[[1,y1],[0,top]];
          for(let s=0;s+1<steps.length;s++){const lower=ring(...steps[s]),upper=ring(...steps[s+1]);for(let i=0;i<n;i++){const j=(i+1)%n;tri(lower[i],lower[j],upper[j],R_,.9+.15*(i%2),none,none,none);if(steps[s+1][0])tri(lower[i],upper[j],upper[i],R_,.9+.15*(i%2),none,none,none)}}}}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(Col,3));g.setAttribute('win',new T.Float32BufferAttribute(Win,3));g.computeVertexNormals();g.computeBoundingSphere();
      const m=new T.Mesh(g,cityPaint());m.matrixAutoUpdate=false;group.add(m)}
    for(const m of PARK_FRONTS(R.park.fronts||[],cityPaint()))group.add(m)}

  /* ---- horse carriages, on the southern part of the drive ---- */
  function horse(){const G=new T.Group(),g=new Geo(),coat=any(['#6b4226','#3a2a20','#d9d2c4','#8a5a2e']),mane='#201915';
    ball(g,[0,1.18,0],[.34,.4,.78],coat);ball(g,[0,1.2,.45],[.32,.4,.35],coat);ball(g,[0,1.2,-.5],[.35,.41,.34],coat);rod(g,[0,1.35,.6],[0,1.95,1.02],.21,coat,7,.13);ball(g,[0,1.98,1.2],[.13,.14,.3],coat);for(const s of[-1,1])rod(g,[s*.08,2.08,1.05],[s*.1,2.24,1.04],.045,coat,4,.01);rod(g,[0,1.55,.62],[0,2.1,1.0],.06,mane,4);rod(g,[0,1.3,-.8],[0,.75,-1.02],.09,mane,5,.02);
    rod(g,[0,2.12,1.02],[0,2.45,.98],.02,'#c8262c',3);ball(g,[0,2.46,.98],[.07,.1,.07],'#c8262c',6,4);G.add(solid(g,true));
    const legs=[];for(const[x,z,p]of[[-.2,.5,0],[.2,.5,Math.PI],[-.2,-.52,Math.PI*1.5],[.2,-.52,Math.PI*.5]]){const L=new Geo(),l=new T.Group();rod(L,[0,0,0],[0,-.55,0],.11,coat,5,.065);rod(L,[0,-.55,0],[0,-1.02,.02],.06,coat,5,.05);rod(L,[0,-1.02,.02],[0,-1.13,.04],.075,'#1c1a18',5,.085);l.add(solid(L,false));l.position.set(x,1.13,z);G.add(l);legs.push({l,p})}
    return{G,legs}}
  function buggy(){const G=new T.Group(),h=horse(),g=new Geo(),body=any(['#7a1f24','#14161a','#1f3a5f','#efe9da']),wheels=[];h.G.position.z=2.05;G.add(h.G);
    box(g,0,.72,-.35,1.3,.16,2.1,0,body);box(g,0,.88,-1.2,1.36,.6,.6,0,body);box(g,0,.88,-.35,1.24,.3,.14,0,body);for(const s of[-1,1]){box(g,s*.62,.88,-.75,.08,.4,1,0,body);rod(g,[s*.42,.95,.5],[s*.36,1.15,2.3],.03,'#2a2320',4)}
    box(g,0,1.06,-1.02,1.1,.14,.44,0,'#a82a30');for(const s of[-1,1]){rod(g,[s*.68,1.45,-1.45],[s*.68,2.05,-1.5],.03,'#22262a',3)}quad(g,[-.72,2.05,-1.55],[.72,2.05,-1.55],[.72,1.85,-.75],[-.72,1.85,-.75],'#1b1d21',1);
    // the driver with a tall hat, and two riding
    const man=(x,y,z,coat,hat)=>{box(g,x,y,z,.42,.55,.28,0,coat);ball(g,[x,y+.74,z],[.13,.15,.13],'#d3a079');if(hat){rod(g,[x,y+.84,z],[x,y+.87,z],.19,'#16171a',8);rod(g,[x,y+.87,z],[x,y+1.1,z],.11,'#16171a',8)}else ball(g,[x,y+.84,z],[.14,.09,.14],any(['#5a3a22','#c9a24a','#22252a']),7,4)};
    box(g,0,.9,.45,.9,.42,.45,0,'#22262a');man(.0,1.32,.45,'#2b2f38',true);man(-.28,1.2,-.98,any(['#c8682e','#2f6f8f','#8a3b56']),false);man(.28,1.2,-.98,any(['#4f7a4a','#d7b24a','#777f8c']),false);
    G.add(solid(g,true));for(const[x,z,r]of[[-.78,-1.05,.55],[.78,-1.05,.55],[-.74,.42,.4],[.74,.42,.4]]){const w=new Geo(),N=14;for(let i=0;i<N;i++){const a=i/N*TAU,b=(i+1)/N*TAU;rod(w,[0,Math.cos(a)*r,Math.sin(a)*r],[0,Math.cos(b)*r,Math.sin(b)*r],.04,'#22262a',4);if(i%2===0)rod(w,[0,0,0],[0,Math.cos(a)*r,Math.sin(a)*r],.018,'#c9a24a',3)}const m=new T.Group();m.add(solid(w,false));m.position.set(x,r,z);G.add(m);wheels.push({m,r})}
    return{G,legs:h.legs,wheels}}
  /* the southern part of the park is where the drive's metres lie to the south */
  const south=d=>samp(R.z,clamp(d,0,R.len))>520;
  const spot=d=>Math.min(half(d),5)-1.1; // the outer lane, with the faster traffic going by on their left
  /* how many are about: most in the south, fewest up by Harlem */
  const crowd=d=>{const z=samp(R.z,clamp(d,0,R.len));return z>520?1.35:z<-1200?.6:1};
  function carriages(){const places=[];for(let d=150;d<R.len-60;d+=40)if(south(d))places.push(d);const n=Math.min(6,places.length/6|0);for(let i=0;i<n;i++){const b=buggy();b.d=places[(places.length*(i+.3+Math.random()*.4)/n)|0];b.v=rr(2.2,3);b.ph=rr(0,TAU);group.add(b.G);buggies.push(b)}}
  /* where a carriage is, for whoever must go round it */
  const lane=d=>{for(const b of [...buggies,...cycleCabs])if(b.G.visible&&d-b.d>-14&&d-b.d<6)return{d:b.d,o:b.o};return null};
  function roll(dt,me){let nearest_=1e9;for(const b of buggies){b.d+=b.v*dt;if(b.d>R.len-30||!south(b.d)){let q=b.d;for(let i=0;i<R.len;i+=60){q=(q+60)%R.len;if(south(q)&&q>40&&q<R.len-60&&Math.abs(q-me)>200)break}b.d=q}
      const e=b.d-me;b.G.visible=e>-50&&e<230;if(!b.G.visible)continue;b.o=spot(b.d);const p=at(b.d,b.o),q=at(b.d+3,spot(b.d+3));b.G.position.set(p[0],p[1]+.02,p[2]);b.G.rotation.set(-Math.atan(slope(b.d)),Math.atan2(q[0]-p[0],q[2]-p[2]),0,'YXZ');
      b.ph+=b.v*dt*3.4;for(const{l,p}of b.legs)l.rotation.x=Math.sin(b.ph+p)*.42;for(const{m,r}of b.wheels)m.rotation.x+=b.v*dt/r;nearest_=Math.min(nearest_,Math.abs(e))}
    // hooves, quiet, only close by
    if(nearest_<28&&(sinceHoof-=dt)<=0){sinceHoof=sinceHoof<-.05?.2:(Math.random()<.5?.2:.34);clop(.09*(1-nearest_/30))}}

  /* ---- pedicabs: a driver pedalling two passengers under a hood ---- */
  function pedicab(){const G=new T.Group(),g=new Geo(),paint=any(['#b3262c','#1f5f9e','#1f7a55','#d59a18']),dark='#22262a';
    const wheel=(x,z,r)=>{for(let i=0;i<12;i++){const a=i/12*TAU,b=(i+1)/12*TAU;rod(g,[x,r+Math.cos(a)*r,z+Math.sin(a)*r],[x,r+Math.cos(b)*r,z+Math.sin(b)*r],.03,dark,4);if(i%2===0)rod(g,[x,r,z],[x,r+Math.cos(a)*r,z+Math.sin(a)*r],.012,'#9aa0a6',3)}};
    wheel(-.62,-.7,.34);wheel(.62,-.7,.34);wheel(0,1.15,.34);box(g,0,.42,-.7,1.15,.18,.7,0,paint);box(g,0,.6,-1.04,1.15,.6,.1,0,paint);
    for(const s of[-1,1]){rod(g,[s*.55,.6,-1.05],[s*.55,1.85,-.95],.02,dark,4);rod(g,[s*.55,1.85,-.95],[s*.55,1.8,-.3],.02,dark,4)}box(g,0,1.82,-.65,1.2,.07,.8,0,paint);
    rod(g,[0,.5,-.4],[0,.75,.45],.035,dark,4);rod(g,[0,.75,.45],[0,.34,1.15],.03,dark,4);rod(g,[-.25,1.05,.95],[.25,1.05,.95],.025,dark,4);rod(g,[0,.34,1.15],[0,1.05,.95],.025,dark,4);
    const person=(x,y,z,shirt,lean)=>{rod(g,[x,y,z],[x,y+.55,z+lean],.15,shirt,6,.17);ball(g,[x,y+.75,z+lean*1.3],[.12,.13,.12],'#c99673',6,4);for(const s of[-1,1]){rod(g,[x+s*.1,y,z],[x+s*.12,y,z+.4],.07,'#2e3238',4);rod(g,[x+s*.12,y,z+.4],[x+s*.12,y-.45,z+.5],.055,'#2e3238',4);rod(g,[x+s*.18,y+.45,z+lean*.8],[x+s*.2,y+.2,z+lean+.3],.045,shirt,4)}};
    person(-.28,.68,-.75,any(['#d9d4c5','#6b8fb3','#c2685a']),-.08);person(.28,.68,-.75,any(['#4f7a4a','#e6e2da','#8a5a9a']),-.08);person(0,.95,.35,any(['#e2683c','#2f5f96','#22262a']),.32);
    G.add(solid(g,true));return{G}}
  function pedicabs(){const places=[];for(let d=200;d<R.len-60;d+=60)if(samp(R.z,d)>520)places.push(d);const n=Math.min(5,places.length/5|0);for(let i=0;i<n;i++){const b=pedicab();b.d=places[(places.length*(i+Math.random()*.8)/n)|0];b.v=rr(2.6,3.8);group.add(b.G);cycleCabs.push(b)}}
  function pedal(dt,me){for(const b of cycleCabs){b.d+=b.v*dt;if(b.d>R.len-30||!south(b.d)){let q=b.d;for(let i=0;i<R.len;i+=60){q=(q+60)%R.len;if(south(q)&&q>40&&q<R.len-60&&Math.abs(q-me)>250)break}b.d=q}
      // never on top of a carriage
      for(const c of buggies)if(c.d>b.d&&c.d-b.d<8)b.d=c.d-8;
      const e=b.d-me;b.G.visible=e>-50&&e<230;if(!b.G.visible)continue;b.o=spot(b.d);const p=at(b.d,b.o),q=at(b.d+3,spot(b.d+3));b.G.position.set(p[0],p[1]+.02,p[2]);b.G.rotation.set(-Math.atan(slope(b.d)),Math.atan2(q[0]-p[0],q[2]-p[2]),0,'YXZ')}}

  /* ---- dog walkers on the grass beside the drive, people sitting in the meadow ---- */
  function bodies(make,list){const geo=make.geo(),n=list.length,P=new Float32Array(n*4),A=new Float32Array(n*4),m=new T.InstancedMesh(geo,W.mat,n);list.forEach((p,i)=>{P.set(p.pal,i*4);A[i*4]=rr(0,TAU)});
    geo.setAttribute('iPal',new T.InstancedBufferAttribute(P,4));const run=new T.InstancedBufferAttribute(A,4);run.setUsage(T.DynamicDrawUsage);geo.setAttribute('iRun',run);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.userData.run=run;return m}
  const PAL=()=>[any([4,5,6,7,8,9,10,11,12,3,0,14]),any([0,1,15,2,30,31]),any([16,17,18,18,19]),any([20,21,22,23,4,5,9])],COAT=()=>{const c=any([30,31,20,4]);return[c,c,c,c]};
  const mx=new T.Matrix4(),qt=new T.Quaternion(),up=new T.Vector3(0,1,0),sc=new T.Vector3(),ps=new T.Vector3();
  const place=(m,i,p,yaw,s=1)=>m.setMatrixAt(i,mx.compose(ps.set(p[0],p[1],p[2]),qt.setFromAxisAngle(up,yaw),sc.set(s,s,s)));
  function strollers(){const list=[];for(let d=120;d<R.len-80;d+=rr(170,300)){const s=Math.random()<.5?1:-1,o=s*(half(d)+rr(2.6,5));if(crowded(at(d,o),d,10)||parkTaken(d,s))continue;list.push({d,o,dir:Math.random()<.5?1:-1,v:rr(.8,1.3),dogs:Math.random()<.2?3:1,pal:PAL()})}
    if(!list.length)return;const dogs=[];for(const w of list)for(let k=0;k<w.dogs;k++)dogs.push({w,x:(k-(w.dogs-1)/2)*.55,z:rr(.9,1.4),s:rr(.7,1.15),pal:COAT()});
    const men=bodies(W.walker(0,{long:1}),list),pups=bodies(W.dog(0),dogs),lead=new T.BufferGeometry();lead.setAttribute('position',new T.BufferAttribute(new Float32Array(dogs.length*6),3));const leads=new T.LineSegments(lead,new T.LineBasicMaterial({color:0x30343a}));leads.frustumCulled=false;group.add(men,pups,leads);walkers={list,dogs,men,pups,leads}}
  function stroll(dt,me){const w=walkers;if(!w||!w.list)return;const{list,dogs,men,pups,leads}=w,line=leads.geometry.attributes.position;
    list.forEach((p,i)=>{const e=p.d-me,see=e>-30&&e<190;if(see)p.d+=p.dir*p.v*dt;const q=land_(p.d,p.o),n=at(p.d+p.dir*2,p.o);p.at=q;p.yaw=Math.atan2(n[0]-q[0],n[2]-q[2]);place(men,i,q,p.yaw,see?1:0);men.userData.run.array[i*4]+=dt*p.v*4.5});
    dogs.forEach((g,i)=>{const p=g.w,see=p.d-me>-30&&p.d-me<190,c=Math.cos(p.yaw),s=Math.sin(p.yaw),x=p.at[0]+c*g.x+s*g.z,z=p.at[2]-s*g.x+c*g.z,y=SCAN.height(x,z);place(pups,i,[x,y,z],p.yaw,see?g.s:0);pups.userData.run.array[i*4]+=dt*p.v*7;
      line.setXYZ(i*2,p.at[0],p.at[1]+.95,p.at[2]);line.setXYZ(i*2+1,see?x:p.at[0],see?y+.55*g.s:p.at[1]+.95,see?z:p.at[2])});
    for(const m of[men,pups]){m.instanceMatrix.needsUpdate=true;m.userData.run.needsUpdate=true}line.needsUpdate=true}
  function picnics(){const m=R.park.marks.meadow;if(!m)return;const list=[],g=new Geo();for(let i=0;i<22;i++){const x=m[0]+rr(-55,55),z=m[1]+rr(-45,45);if(land(x,z).d<10)continue;const y=SCAN.height(x,z),col=any(['#b5433b','#2f5f96','#d7b24a','#4f7a4a','#e8e4da']);box(g,x,y-.02,z,1.9,.08,1.5,rr(0,3),col);for(let k=Math.random()<.6?2:1;k>0;k--)list.push({p:[x+rr(-.5,.5),y-.35,z+rr(-.4,.4)],yaw:rr(0,TAU),pal:PAL()})}
    if(!list.length)return;const I=bodies(W.sitter(0,0),list);list.forEach((q,i)=>place(I,i,q.p,q.yaw));const G=new T.Group();G.add(I,solid(g,false));keep(G,m[0],m[1],420)}

  /* ---- yellow cabs on the streets round the park ---- */
  function cab(){const g=new Geo(),y='#f2bc16',glass='#2b3a48';box(g,0,.32,0,1.85,.55,4.6,0,y);box(g,0,.87,-.2,1.68,.55,2.3,0,glass);box(g,0,1.42,-.2,1.72,.09,2.2,0,y);for(const s of[-1,1])for(const z of[-1.2,.75])box(g,s*.84,.87,z,.06,.56,.12,0,y);box(g,0,1.51,-.1,.6,.2,.28,0,'#f4f3ef');
    for(const s of[-1,1])for(const z of[-1.5,1.5])rod(g,[s*.72,.34,z],[s*.95,.34,z],.34,'#17181a',8);for(const s of[-1,1]){box(g,s*.6,.6,2.31,.3,.14,.03,0,'#fff6cf');box(g,s*.6,.6,-2.31,.3,.14,.03,0,'#b3202a')}return solid(g,false)}
  function traffic(){const lines=R.park.streets.map(l=>{const D=[0];for(let i=1;i<l.length;i++)D.push(D[i-1]+Math.hypot(l[i][0]-l[i-1][0],l[i][1]-l[i-1][1]));return{l,D,len:D[D.length-1]}}).filter(q=>q.len>40);if(!lines.length)return;const total=lines.reduce((s,q)=>s+q.len,0),proto=cab();
    for(let s=rr(0,90);s<total;s+=rr(70,150)){let u=s,q=null;for(const c of lines){if(u<c.len){q=c;break}u-=c.len}if(!q)continue;const m=proto.clone();group.add(m);cabs.push({m,q,u,v:rr(5,11)})}}
  function drive(dt){const cx=cam.position.x,cz=cam.position.z;for(const c of cabs){c.u=(c.u+c.v*dt)%c.q.len;const{l,D}=c.q;let i=1;while(i<D.length-1&&D[i]<c.u)i++;const a=l[i-1],b=l[i],f=(c.u-D[i-1])/(D[i]-D[i-1]||1),x=mix(a[0],b[0],f),z=mix(a[1],b[1],f);c.m.visible=Math.hypot(x-cx,z-cz)<380&&land(x,z).d>=9;if(!c.m.visible)continue;c.m.position.set(x,SCAN.height(x,z)+.1,z);c.m.rotation.y=Math.atan2(b[0]-a[0],b[1]-a[1])}}

  /* ---- squirrels that dart about, and leaves coming down ---- */
  function squirrel(){const g=new Geo(),f=any(['#7d7a74','#6f6a63','#4a4038']);ball(g,[0,.13,0],[.07,.09,.13],f);ball(g,[0,.24,.11],[.055,.055,.065],f);for(const s of[-1,1])ball(g,[s*.03,.3,.1],[.012,.025,.012],f,5,3);ball(g,[0,.2,-.17],[.05,.13,.07],f);ball(g,[0,.33,-.15],[.045,.08,.07],f);const G=new T.Group();G.add(solid(g,false));G.scale.setScalar(1.4);return G}
  function scamper(){for(let d=90;d<R.len-50;d+=rr(120,260)){const s=Math.random()<.5?1:-1;if(parkTaken(d,s))continue;const m=squirrel();group.add(m);squirrels.push({m,d,s,o:half(d)+rr(.7,2),go:0,t:rr(0,9)})}}
  function dart(dt,me){for(const q of squirrels){const e=q.d-me;q.m.visible=e>-20&&e<110;if(!q.m.visible){if(e<-20)q.go=0;continue}q.t+=dt;if(!q.go&&e<32&&e>14&&(st.v||0)>1)q.go=1;const run=q.go===1;if(run){q.o+=4.5*dt;if(q.o>half(q.d)+7)q.go=2}
      const p=land_(q.d,q.s*q.o),n=land_(q.d,q.s*(q.o+1));p[1]+=run?Math.abs(Math.sin(q.t*14))*.09:0;q.m.position.set(...p);q.m.rotation.y=Math.atan2(n[0]-p[0],n[2]-p[2])+(run?0:Math.sin(q.t*.8))}}
  const LEAF=['#c8481f','#e0921f','#d9b422','#a83222','#b86a1c'];
  function fall(){const n=260,p=new Float32Array(n*3),c=new Float32Array(n*3),g=new T.BufferGeometry(),l=[];for(let i=0;i<n;i++){const k=C(any(LEAF));c.set([k.r,k.g,k.b],i*3);l.push({x:rr(-25,25),y:rr(0,9),z:rr(-25,25),t:rr(0,9),v:rr(.35,.8)})}
    g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3));const m=new T.Points(g,new T.PointsMaterial({size:.13,vertexColors:true}));m.frustumCulled=false;group.add(m);leaves={m,l,p}}
  function drift(dt,me){const{m,l,p}=leaves;m.visible=P===S.autumn;if(!m.visible)return;const c=at(me+16,0);l.forEach((q,i)=>{q.t+=dt;q.y-=q.v*dt;if(q.y<0){q.y+=9;q.x=rr(-25,25);q.z=rr(-25,25)}
      // the leaves keep their own places in the world while the ride moves through them
      const x=c[0]+((q.x-c[0])%50+75)%50-25,z=c[2]+((q.z-c[2])%50+75)%50-25;p[i*3]=x+Math.sin(q.t*1.7+i)*.5;p[i*3+1]=c[1]+q.y;p[i*3+2]=z+Math.cos(q.t*1.3+i)*.5});m.geometry.attributes.position.needsUpdate=true}

  /* ---- sounds, made here: hooves, and what the surprises say. Quiet, and only with Extra sounds on ---- */
  let ac=null;
  const speaker=()=>{if(!SURPRISE.loud()||document.hidden)return null;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();return ac}catch(e){return null}};
  function tone(f0,f1,len,vol,type='sine',delay=0){const c=speaker();if(!c)return;const t=c.currentTime+delay,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+len);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+Math.min(.02,len/4));g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+len+.05)}
  const clop=v=>{const f=rr(380,520);tone(f*1.9,f,.05,v,'triangle')};

  /* ---------- surprises ---------- */
  function raptor(){const G=new T.Group(),g=new Geo(),br='#6e4527';ball(g,[0,0,0],[.2,.18,.55],br);ball(g,[0,.02,.2],[.17,.14,.3],'#e8dcc3');ball(g,[0,.1,.55],[.12,.12,.15],br);rod(g,[0,.08,.66],[0,.02,.78],.035,'#e8b923',4,.005);quad(g,[-.16,0,-.45],[.16,0,-.45],[.3,0,-.95],[-.3,0,-.95],'#b0532a',1);G.add(solid(g,false));
    const wings=[];for(const s of[-1,1]){const w=new Geo(),n=new T.Group();quad(w,[0,0,.28],[s*.85,.02,.18],[s*.85,.02,-.22],[0,0,-.3],br,1);quad(w,[s*.85,.02,.18],[s*1.45,.03,-.05],[s*1.4,.03,-.3],[s*.85,.02,-.22],'#4a2c18',1);n.add(solid(w,false));G.add(n);wings.push({n,s})}G.scale.setScalar(1.35);return{G,wings}}
  function bunch_(){const G=new T.Group(),g=new Geo(),cols=['#d6262c','#f2bc16','#1f6fc0','#3f9a4f','#e2683c','#8a4fb0','#e9589a'];const list=[];for(let i=0;i<16;i++){const m=new Geo(),x=rr(-.8,.8),y=rr(2.2,3.3),z=rr(-.8,.8);rod(m,[0,0,0],[x,y-.3,z],.006,'#dddddd',3);ball(m,[x,y,z],[.24,.3,.24],cols[i%cols.length],8,5);const n=new T.Group();n.add(solid(m,false));G.add(n);list.push({n,vx:rr(-.5,.5),vy:rr(1.4,2.6),vz:rr(-.5,.5)})}return{G,list}}
  function birds(){const G=new T.Group(),list=[];for(let i=0;i<22;i++){const g=new Geo(),f=any(['#7c8288','#6a6f78','#9a9ea4','#555a62','#d8d8d4']);ball(g,[0,.11,0],[.07,.07,.14],f,6,4);ball(g,[0,.2,.11],[.045,.05,.05],f,5,3);const n=new T.Group();n.add(solid(g,false));const wings=[];for(const s of[-1,1]){const w=new Geo(),k=new T.Group();quad(w,[0,0,.07],[s*.3,0,.01],[s*.27,0,-.08],[0,0,-.07],f,1);k.add(solid(w,false));k.position.y=.13;k.visible=false;n.add(k);wings.push({k,s})}
      G.add(n);list.push({n,wings,x:rr(-4.6,-2.4),z:rr(-5,5),vx:rr(-4.5,-1.5),vy:rr(2,4.5),vz:rr(-2,4),a:rr(0,TAU),t:rr(0,9)})}return{G,list}}
  function flutter(){for(let i=0;i<26;i++)tone(rr(900,1500),rr(300,500),.05,.05,'sawtooth',i*.035+Math.random()*.02)}
  function lift_(me,dt){const f=flock;if(!f||f.done)return;const e=f.at-me;if(!f.b){if(e>0&&e<120){f.b=birds();group.add(f.b.G)}else return}
    if(!f.t&&e<16&&e>-4&&(st.v||0)>1){f.t=.001;flutter()}if(f.t)f.t+=dt;
    for(const q of f.b.list){q.t+=dt;if(!f.t){const p=at(f.at+q.z,q.x);q.n.position.set(p[0],p[1]+Math.max(0,Math.sin(q.t*7))*.02,p[2]);q.n.rotation.y=q.a+Math.sin(q.t*.7)}
      else{const k=f.t,p=at(f.at+q.z+q.vz*k,q.x+q.vx*k*1.6,q.vy*k);q.n.position.set(p[0],p[1],p[2]);for(const{k:w,s}of q.wings){w.visible=true;w.rotation.z=s*Math.sin(q.t*26)*.9}}}
    if(f.t>6){group.remove(f.b.G);f.done=true}}

  function surprises(me,dt){lift_(me,dt);
    if(hawk&&!hawk.done){const h=hawk;if(!h.t&&me>=h.at&&me<h.at+40&&(st.v||0)>1.5&&!SURPRISE.busy()){h.t=.001;h.b=raptor();group.add(h.b.G);h.d=me+75;tone(2900,1500,.9,.16,'sawtooth',.2)}
      if(h.t){h.t+=dt;const u=h.t/6,d=h.d-u*95+(st.v||0)*h.t*.55,o=mix(-22,20,u),y=1.6+26*(u-.45)*(u-.45),p=at(d,o,y),q=at(d-2,o+1.2,y);h.b.G.position.set(...p);h.b.G.lookAt(q[0],q[1],q[2]);const flap=Math.sin(h.t*(y<4?3:11))*(y<4?.12:.6);for(const{n,s}of h.b.wings)n.rotation.z=s*flap;if(h.t>2.6&&!h.two){h.two=1;tone(2700,1400,.8,.13,'sawtooth')}if(u>1){group.remove(h.b.G);h.done=true}}}
    const b=balloons;if(b&&!b.done){if(!b.g){if(me>b.at-160&&me<b.at){b.g=bunch_();const p=land_(b.at,half(b.at)+1.3);b.g.G.position.set(p[0],p[1],p[2]);const m=new Geo();box(m,0,0,0,.4,.85,.28,0,'#2f5f96');box(m,0,.85,0,.46,.62,.3,0,'#d6262c');ball(m,[0,1.68,0],[.14,.16,.14],'#d3a079');b.man=solid(m,false);b.man.position.set(...p);group.add(b.g.G,b.man);b.g.G.position.y+=.9}}
      else{if(!b.t&&b.at-me<22&&b.at-me>-5){b.t=.001;for(let i=0;i<9;i++)tone(rr(500,900),rr(1100,1700),.18,.09,'sine',i*.09)}if(b.t){b.t+=dt;for(const q of b.g.list){q.n.position.x+=q.vx*dt;q.n.position.y+=q.vy*dt;q.n.position.z+=q.vz*dt}if(b.t>14){group.remove(b.g.G,b.man);b.done=true}}}}}

  /* ---- build and run ---- */
  function build(){made=R;group=new T.Group();scene.add(group);pieces=[];buggies=[];walkers=[];cabs=[];squirrels=[];cycleCabs=[];clock=0;last=null;
    for(let a=0;a<R.len;a+=200)piece(a);city();signs();landmarks();picnics();carriages();pedicabs();strollers();traffic();scamper();fall();life=PARK_LIFE({box,rod,ball,quad,at,land_,half,keep,solid,group});
    flock={at:R.len*rr(.15,.9),t:0,done:false};hawk={at:R.len*rr(.12,.9),t:0,done:false};balloons={at:R.len*rr(.2,.85),t:0,done:false}}
  function clear(){if(life){life.clear();life=null}if(group){scene.remove(group);group.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry)o.geometry.dispose()});group=null}made=null;pieces=[];buggies=[];walkers=[];cabs=[];squirrels=[];leaves=null;hawk=balloons=null;cycleCabs=[];flock=null}
  function step(dt){if(!on()){if(group)clear();return}if(made!==R)build();dt=Math.min(dt||0,.1);clock+=dt;const me=st.real??st.d;
    if(last!==null&&Math.abs(me-last)>60){for(const b of buggies)if(Math.abs(b.d-me)<25)b.d=me+rr(60,120)}last=me;
    for(const p of pieces)p.o.visible=Math.hypot(p.x-cam.position.x,p.z-cam.position.z)<p.r;
    roll(dt,me);pedal(dt,me);stroll(dt,me);drive(dt);dart(dt,me);drift(dt,me);surprises(me,dt);life.step(dt)}
  return{paint:cityPaint,get life(){return life},step,clear,on,lane,crowd,/* for the tests */get buggies(){return buggies},get pedicabs(){return cycleCabs},get cabs(){return cabs},get hawk(){return hawk},get balloons(){return balloons},get walkers(){return walkers}};
})();
