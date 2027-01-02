/* ---------- Paris along the Seine on a sunny car-free Sunday: the river between its stone quays, the bridges, the cream-stone streets with
   their grey roofs, plane trees, the Eiffel Tower and the Trocadero across the water. Only what is round the rider is built.
   Simple likenesses, no names or logos, and no night lights. Only for the eyes: nothing slows the ride. ---------- */
const PARIS=(()=>{
  const TAU=6.28318,rr=(a,b)=>a+Math.random()*(b-a),any=l=>l[Math.random()*l.length|0];
  const on=()=>!!(R&&R.paris&&R.scan);
  let group=null,made=null,mats=null,paint=null,tiles=null,live=null,boats=[],dressed=null;
  const at=(d,o,y=0)=>{const a=clamp(d-3,0,R.len),b=clamp(d+3,0,R.len),x=samp(R.x,b)-samp(R.x,a),z=samp(R.z,b)-samp(R.z,a),l=Math.hypot(x,z)||1,q=clamp(d,0,R.len);return[samp(R.x,q)-z/l*o,samp(R.y,q)+y,samp(R.z,q)+x/l*o,Math.atan2(x,z)]};
  const H=(x,z)=>SCAN.height(x,z);
  const xyz=p=>p.length>3?[p[0],p[1],p[2]]:p,quad=(g,a,b,c,d,col,k=1)=>g.quad(xyz(a),xyz(b),xyz(c),xyz(d),C(col),k);
  function box(g,x,y,z,w,h,d,yaw,col){const c=Math.cos(yaw),s=Math.sin(yaw),p=(u,v,e)=>[x+u*w/2*c+e*d/2*s,y+v*h,z-u*w/2*s+e*d/2*c];
    quad(g,p(-1,0,1),p(1,0,1),p(1,1,1),p(-1,1,1),col,1);quad(g,p(1,0,-1),p(-1,0,-1),p(-1,1,-1),p(1,1,-1),col,.8);quad(g,p(1,0,1),p(1,0,-1),p(1,1,-1),p(1,1,1),col,.92);quad(g,p(-1,0,-1),p(-1,0,1),p(-1,1,1),p(-1,1,-1),col,.86);quad(g,p(-1,1,1),p(1,1,1),p(1,1,-1),p(-1,1,-1),col,1.08)}
  function rod(g,a,b,r,col,n=4,r2=r){const u=V(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l=u.length();if(l<.01)return;u.normalize();const s=V(0,1,0).cross(u);if(s.lengthSq()<1e-4)s.set(1,0,0);s.normalize();const t=u.clone().cross(s);
    for(let i=0;i<n;i++){const p=i/n*TAU,q=(i+1)/n*TAU,e=(o,an,k)=>[o[0]+(s.x*Math.cos(an)+t.x*Math.sin(an))*k,o[1]+(s.y*Math.cos(an)+t.y*Math.sin(an))*k,o[2]+(s.z*Math.cos(an)+t.z*Math.sin(an))*k];quad(g,e(a,p,r),e(a,q,r),e(b,q,r2),e(b,p,r2),col,.85+.2*Math.sin(p))}}
  const solid=(g,cast)=>{const m=g.mesh(cast);m.receiveShadow=true;return m};

  /* a clear morning in late September: blue sky, a warm sun from the south-east */
  const lowSun=()=>SUN.set(.55,.52,.65).normalize();
  const season=P=>({...P,top:'#4f8fd6',low:'#cfe2f2',sun:'#fff0cc',sky:'#c4dcf4',gnd:'#9c917c',si:1.35,hill:'#a9bccb'});

  /* ---- the Eiffel Tower: four curving legs of lattice, the great arches, three platforms and the mast ---- */
  function tower(){const[x,z]=R.paris.marks.tower,g=new Geo(),S=Sheet(),y0=H(x,z)-.3,iron='#735844',dark='#5f4838',pale='#87684f',IRON=C('#6a503e'),TRIM=C('#87684f');
    /* a panel of painted ironwork or openings, nu by nv times across and up */
    const panel=(a,b,c,d,kind,nu=1,nv=1,col=IRON)=>S.quad(a,b,c,d,col,1,[[0,0,kind],[nu,0,kind],[nu,nv,kind],[0,nv,kind]]);
    const yaw=-.76,c=Math.cos(yaw),s=Math.sin(yaw),P=(u,v,e)=>[x+u*c+e*s,y0+v,z-u*s+e*c];
    // half the width of the tower, and the width of one leg, at each height
    const HW=[[0,62.5],[14,54],[28,46],[42,39.5],[57,34],[72,28.5],[88,24],[101,21],[115,18.5],[135,15],[155,12.4],[180,10],[205,8.2],[235,6.6],[260,5.4],[276,5]];
    const hw=v=>{let i=1;while(i<HW.length-1&&HW[i][0]<v)i++;const[a,p]=HW[i-1],[b,q]=HW[i];return p+(q-p)*clamp((v-a)/(b-a),0,1)},lw=v=>v<57?25-v/57*10:15-(v-57)/58*5;
    const leg=(levels)=>{for(const su of[-1,1])for(const se of[-1,1])for(let i=0;i+1<levels.length;i++){const a=levels[i],b=levels[i+1],ring=v=>{const o=hw(v),n=o-lw(v);return[P(su*o,v,se*o),P(su*n,v,se*o),P(su*n,v,se*n),P(su*o,v,se*n)]},A=ring(a),B=ring(b),r=a<57?.95:.7;
      for(let k=0;k<4;k++){const j=(k+1)%4;rod(g,A[k],B[k],r,iron);panel(A[k],A[j],B[j],B[k],9);rod(g,B[k],B[j],r*.45,pale,3)}}};
    leg([0,11,22,33,44,51,57]);leg([57,68,79,90,101,115]);
    // above the second floor the four legs are one shaft
    const LV=[115,127,139,151,163,176,189,202,215,228,240,252,264,276];
    for(let i=0;i+1<LV.length;i++){const ring=v=>{const o=hw(v);return[P(-o,v,-o),P(o,v,-o),P(o,v,o),P(-o,v,o)]},A=ring(LV[i]),B=ring(LV[i+1]);for(let k=0;k<4;k++){const j=(k+1)%4,m=v=>[(v[k][0]+v[j][0])/2,(v[k][1]+v[j][1])/2,(v[k][2]+v[j][2])/2];
        rod(g,A[k],B[k],.62,iron);panel(A[k],m(A),m(B),B[k],9);panel(m(A),A[j],B[j],m(B),9);rod(g,B[k],B[j],.28,pale,3)}}
    // the platforms: the deck, its frieze of little arches, the gallery above with its windows, and the railings
    for(const[v,o,h]of[[57,36.5,6.5],[115,21,4.5],[276,8.5,3]]){const sq=(w,y)=>[P(-w,y,-w),P(w,y,-w),P(w,y,w),P(-w,y,w)],band=(w0,y0_,w1,y1_,kind,n,col)=>{const A=sq(w0,y0_),B=sq(w1,y1_);for(let k=0;k<4;k++){const j=(k+1)%4;panel(A[k],A[j],B[j],B[k],kind,n,1,col)}},n=Math.round(o*2/3.4);
      const cc=P(0,v-1,0);box(g,cc[0],cc[1]+h*.45,cc[2],o*2,h*.12,o*2,yaw,iron);const t=P(0,v-1+h*.57,0);box(g,t[0],t[1],t[2],o*1.72,h*.43,o*1.72,yaw,dark);
      band(o,v-1,o*1.01,v-1+h*.45,10,n,TRIM);band(o*.87,v-1+h*.57,o*.87,v+h,10,n*2,IRON);
      for(const[w,y]of[[o*1.04,v-1+h*.57],[o*.9,v+h]]){const A=sq(w,y),B=sq(w,y+1.3);for(let k=0;k<4;k++){const j=(k+1)%4;S.quad(A[k],A[j],B[j],B[k],TRIM,1,[[0,0,6],[w*2,0,6],[w*2,1,6],[0,1,6]]);rod(g,B[k],B[j],.16,pale,3)}}}
    // the great arch on each of the four sides, hanging between the legs under the first floor
    for(let side=0;side<4;side++){const Q=(u,v)=>{const o=hw(v)+.2,k=[[u,o],[o,-u],[-u,-o],[-o,u]][side];return P(k[0],v,k[1])},N=22,arc=(t,r)=>{const a=Math.PI*(t/N);return[-Math.cos(a)*r,9+Math.sin(a)*(r-1)]};
      for(let i=0;i<N;i++){const[a,b]=arc(i,37),[d,e]=arc(i+1,37),[f,h]=arc(i,41),[j,k]=arc(i+1,41);rod(g,Q(a,b),Q(d,e),.7,iron);rod(g,Q(f,Math.min(h,51)),Q(j,Math.min(k,51)),.55,iron);panel(Q(a,b),Q(d,e),Q(j,Math.min(k,51)),Q(f,Math.min(h,51)),9,1,1,TRIM);rod(g,Q(a,b),Q(f,Math.min(h,51)),.28,pale,3);if(h<50||k<50)panel(Q(f,Math.min(h,51)),Q(j,Math.min(k,51)),Q(j,51),Q(f,51),9,1,Math.max(1,Math.round((51-h)/5)));if(i%2===0&&h<50)rod(g,Q(f,h),Q(f,52),.25,pale,3)}}
    // the top: the glazed cabin, the small deck over it, the little dome, and the mast with its aerials
    {const round=(r,y)=>Array.from({length:8},(_,i)=>P(Math.cos(i*TAU/8)*r,y,Math.sin(i*TAU/8)*r)),wall=(r0,y0_,r1,y1_,kind,n,col)=>{const A=round(r0,y0_),B=round(r1,y1_);for(let k=0;k<8;k++){const j=(k+1)%8;panel(A[k],A[j],B[j],B[k],kind,n,1,col)}};
      wall(6.4,280,6.4,286,10,2,IRON);wall(7.4,286,7.4,286.9,10,6,TRIM);wall(4.4,287,4.4,292,10,2,IRON);wall(5,292,2.4,296,9,1,IRON);
      rod(g,P(0,286,0),P(0,287,0),7.4,dark,8);rod(g,P(0,292,0),P(0,300,0),2.4,dark,8,1.4);rod(g,P(0,300,0),P(0,314,0),1.3,iron,6,.9);rod(g,P(0,314,0),P(0,330,0),.55,'#b9b3aa',6,.25);
      for(const[v,r]of[[302,3],[306,2.4],[311,2],[317,1.4],[322,1.1]]){rod(g,P(-r,v,0),P(r,v,0),.18,'#c9c4bc',3);rod(g,P(0,v,-r),P(0,v,r),.18,'#c9c4bc',3);for(const e of[-r,r]){rod(g,P(e,v-.8,0),P(e,v+1,0),.2,'#d8d4cc',3);rod(g,P(0,v-.8,e),P(0,v+1,e),.2,'#d8d4cc',3)}}}
    // the stone feet
    for(const su of[-1,1])for(const se of[-1,1]){const p=P(su*50,0,se*50);box(g,p[0],p[1],p[2],27,4,27,yaw,'#cbbd9f')}
    group.add(solid(g,false),S.mesh())}

  /* ---- the palace at the top of the slope: two long curved wings in pale stone, reaching toward the river, a tall pavilion at the head of each ---- */
  function palace(){const[x,z]=R.paris.marks.chaillot,[tx,tz]=R.paris.marks.tower,g=new Geo(),l=Math.hypot(tx-x,tz-z),ux=(tx-x)/l,uz=(tz-z)/l,y=H(x,z)-1.5,stone='#e6dcc0',trim='#f3ecd8',glass='#5b6670';
    const P=(b,a)=>[x+ux*a-uz*b,z+uz*a+ux*b];
    function block(p,q,d,h){const L=Math.hypot(q[0]-p[0],q[1]-p[1]),yaw=Math.atan2(q[0]-p[0],q[1]-p[1]),mxz=[(p[0]+q[0])/2,(p[1]+q[1])/2],nx=(q[1]-p[1])/L,nz=-(q[0]-p[0])/L;
      box(g,mxz[0],y,mxz[1],d,h,L+1,yaw,stone);box(g,mxz[0],y+h,mxz[1],d+1.2,1,L+1.6,yaw,trim);
      for(let t=2.5;t<L-1.5;t+=4.2)for(const s of[-1,1]){const e=(u,v)=>[p[0]+(q[0]-p[0])*u/L+nx*s*(d/2+.07),y+v,p[1]+(q[1]-p[1])*u/L+nz*s*(d/2+.07)];quad(g,e(t,4),e(t+1.6,4),e(t+1.6,h-2.5),e(t,h-2.5),glass,1)}}
    for(const s of[-1,1]){const way=[[34,0],[64,8],[92,24],[114,48],[128,80]].map(([b,a])=>P(s*b,a));for(let i=0;i+1<way.length;i++)block(way[i],way[i+1],17,19);
      block(P(s*34,-16),P(s*34,14),28,27)}
    for(let b=-18;b<=18;b+=12){const p=P(b,6);box(g,p[0],y+1.5,p[1],1.6,3.6,1.6,0,'#c9a24a')}
    group.add(solid(g,false))}

  /* ---- the Trocadero fountains: a long basin up the slope with its jets ---- */
  function fountain(){const[x,z]=R.paris.marks.fountain,[tx,tz]=R.paris.marks.tower,g=new Geo(),l=Math.hypot(tx-x,tz-z),ux=(tx-x)/l,uz=(tz-z)/l,P=(a,b,y)=>{const px=x+ux*a-uz*b,pz=z+uz*a+ux*b;return[px,H(px,pz)+y,pz]};
    for(let a=-55;a<55;a+=10){quad(g,P(a,-9,.5),P(a+10,-9,.5),P(a+10,9,.5),P(a,9,.5),'#6fb4d4');for(const s of[-9,9])quad(g,P(a,s,0),P(a+10,s,0),P(a+10,s,.9),P(a,s,.9),'#e4dcc6')}
    for(let a=-48;a<55;a+=9)for(const b of[-5,5])rod(g,P(a,b,.5),P(a+2.5,b,6+(a%2)),.45,'#f2f8fb',5,.08);
    group.add(solid(g,false))}

  /* ---- the old carousel by the bridge, and the horsemen on their pillars at both ends of it ---- */
  function carousel(){const[x,z]=R.paris.marks.carousel,y=H(x,z),g=new Geo(),P=(a,r,h)=>[x+Math.cos(a)*r,y+h,z+Math.sin(a)*r];
    rod(g,[x,y,z],[x,y+.6,z],7.5,'#b8433a',16);rod(g,[x,y+.6,z],[x,y+4.4,z],1.1,'#e8dcc0',8);
    for(let i=0;i<16;i++){const a=i/16*TAU,b=(i+1)/16*TAU,col=i%2?'#c4453d':'#f1e4c4';rod(g,P(a,6.9,.6),P(a,6.9,4.3),.09,'#d9b44a',4);quad(g,P(a,7.8,4.1),P(b,7.8,4.1),P(b,7.8,4.9),P(a,7.8,4.9),'#e9c55a',1);quad(g,P(a,7.8,4.9),P(b,7.8,4.9),[x,y+7.4,z],[x,y+7.4,z],col,1)}
    for(let i=0;i<12;i++){const a=i/12*TAU,h=1.5+(i%2)*.4,p=P(a,5.6,h),col=['#f4f1ea','#5a3d2c','#2e2a28','#c99a5b'][i%4];box(g,p[0],p[1],p[2],.4,.6,1.4,-a,col);rod(g,P(a,5.6,.6),P(a,5.6,4.2),.04,'#d9b44a',3);rod(g,[p[0]-Math.sin(a)*.6,p[1]+.4,p[2]+Math.cos(a)*.6],[p[0]-Math.sin(a)*.95,p[1]+1.1,p[2]+Math.cos(a)*.95],.14,col,4,.09)}
    rod(g,[x,y+7.4,z],[x,y+8.6,z],.12,'#d9b44a',5);group.add(solid(g,false))}
  function horsemen([kind,mine,ax,az,bx,bz,w]){const L=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/L,uz=(bz-az)/L,yaw=Math.atan2(ux,uz),g=new Geo(),stone='#d8cdb0';
    for(const t of[-5,L+5])for(const s of[-1,1]){const x=ax+ux*t-uz*s*(w/2+1.5),z=az+uz*t+ux*s*(w/2+1.5),y=H(x,z);box(g,x,y,z,3,6,3,yaw,'#cdc0a0');box(g,x,y+6,z,3.6,.5,3.6,yaw,stone);
      box(g,x,y+7.7,z,.9,1.1,2.5,yaw,stone);for(const[u,e]of[[-.3,-.9],[.3,-.9],[-.3,.9],[.3,.9]])rod(g,[x+ux*e-uz*u,y+6.5,z+uz*e+ux*u],[x+ux*e-uz*u,y+7.8,z+uz*e+ux*u],.16,stone,4);
      rod(g,[x+ux,y+8.5,z+uz],[x+ux*1.8,y+10,z+uz*1.8],.35,stone,5,.22);rod(g,[x-uz*.9,y+6.5,z+ux*.9],[x-uz*.9,y+9.6,z+ux*.9],.3,stone,6,.2);rod(g,[x-uz*.9,y+9.6,z+ux*.9],[x-uz*.9,y+10.1,z+ux*.9],.22,stone,6)}
    group.add(solid(g,false))}

  /* ---- the other landmarks along the river, each at its place: simple likenesses, by day ---- */
  const M=k=>R.paris.marks[k];
  function frame(k0,k1){const[ax,az]=M(k0),[bx,bz]=M(k1),l=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/l,uz=(bz-az)/l,y=H((ax+bx)/2,(az+bz)/2)-.5;return{l,yaw:Math.atan2(ux,uz),y,P:(a,b,h)=>[ax+ux*a-uz*b,y+h,az+uz*a+ux*b]}}
  function dome(g,x,y,z,r,h,col,n=12){const S=5;for(let k=0;k<S;k++){const a=k/S*1.5708,b=(k+1)/S*1.5708;rod(g,[x,y+Math.sin(a)*h,z],[x,y+Math.sin(b)*h,z],Math.cos(a)*r,col,n,Math.max(.4,Math.cos(b)*r))}}
  function spire(g,x,y,z,r,h,col,n=6){rod(g,[x,y,z],[x,y+h,z],r,col,n,.12)}
  function arch(g,F,a,b,y0,w,h,col){const P=(u,v)=>F.P(a+u,b,y0+v),N=6;quad(g,P(-w/2,0),P(w/2,0),P(w/2,h-w/2),P(-w/2,h-w/2),col,1);for(let i=0;i<N;i++){const p=Math.PI*i/N,q=Math.PI*(i+1)/N;quad(g,P(0,h-w/2),P(Math.cos(p)*w/2,h-w/2+Math.sin(p)*w/2),P(Math.cos(q)*w/2,h-w/2+Math.sin(q)*w/2),P(0,h-w/2),col,1)}}
  function roof(g,F,a0,a1,w,y0,h,col){for(const s of[-1,1])quad(g,F.P(a0,s*w/2,y0),F.P(a1,s*w/2,y0),F.P(a1,0,y0+h),F.P(a0,0,y0+h),col,s>0?1:.85);for(const a of[a0,a1])quad(g,F.P(a,-w/2,y0),F.P(a,w/2,y0),F.P(a,0,y0+h),F.P(a,0,y0+h),col,.92)}
  function block(g,F,a0,a1,b0,b1,y0,h,col){const p=F.P((a0+a1)/2,(b0+b1)/2,y0);box(g,p[0],p[1],p[2],Math.abs(b1-b0),h,Math.abs(a1-a0),F.yaw,col)}

  function notreDame(g){const F=frame('nd0','nd1'),st='#ddd0ae',lead='#6d7682',dk='#4b5360';
    // the west front: two square towers, three doors and the round window
    for(const s of[-1,1]){block(g,F,0,16,s*6,s*21,0,66,st);block(g,F,-.4,16.4,s*5.6,s*21.4,43,2,'#c8ba96');for(const du of[4.5,11.5])for(const b of[s*5.9,s*21.1])arch(g,{P:(u,v,h)=>F.P(du+u,b,h)},0,0,47,3.4,16,dk);for(const du of[-3.5,3.5])arch(g,{P:(u,v,h)=>F.P(-.15,s*13.5+u,h)},du,0,47,4,16,dk)}
    // across the whole front: the row of kings in their niches, and the open gallery between the towers
    block(g,F,-.9,0,-21.4,21.4,17,1,'#c8ba96');block(g,F,-.9,0,-21.4,21.4,21.6,1,'#c8ba96');block(g,F,-.25,0,-21,21,18,3.6,'#8f846a');for(let b=-19.8;b<=20;b+=1.45)rod(g,F.P(-.6,b,18),F.P(-.6,b,21.3),.34,'#eadfc2',4,.2);
    block(g,F,-.9,.5,-21.4,21.4,36,.8,'#c8ba96');block(g,F,-.9,.5,-21.4,21.4,41,.8,'#c8ba96');for(let b=-20.5;b<=20.6;b+=2.05)rod(g,F.P(-.5,b,36.8),F.P(-.5,b,41),.22,'#eadfc2',4);
    block(g,F,2,14,-6,6,0,45,st);const W={P:(u,v,h)=>F.P(-.2,u,h)};for(const u of[-13.5,0,13.5])arch(g,W,u,0,0,8,13,dk);
    for(let i=0;i<20;i++){const a=i/20*TAU,b=(i+1)/20*TAU;quad(g,F.P(1.8,0,30),F.P(1.8,Math.cos(a)*5,30+Math.sin(a)*5),F.P(1.8,Math.cos(b)*5,30+Math.sin(b)*5),F.P(1.8,0,30),dk,1)}
    // the nave, the crossing arms, the rounded east end, their steep roofs and the buttresses
    block(g,F,16,112,-14,14,0,32,st);block(g,F,64,80,-24,24,0,32,st);roof(g,F,16,112,29,32,12,lead);
    {const T_={P:(a,b,h)=>F.P(72+b,a,h)};roof(g,T_,-25,25,17,32,12,lead)}
    {const c=F.P(112,0,0);rod(g,c,[c[0],c[1]+31,c[2]],14,st,14);spire(g,c[0],c[1]+31,c[2],14.5,12,lead,14)}
    for(let a=22;a<118;a+=8)for(const s of[-1,1]){if(a>58&&a<86)continue;for(let v=5;v<24;v+=11)arch(g,{P:(u,w,h)=>F.P(a+4+u,s*14.1,h)},0,0,v,3.6,8,dk);rod(g,F.P(a,s*22,0),F.P(a,s*22,22),.9,st,4);rod(g,F.P(a,s*22,21),F.P(a,s*14,29),.5,st,4);spire(g,...F.P(a,s*22,22),1.1,4,st,4)}
    {const p=F.P(72,0,44);rod(g,p,[p[0],p[1]+10,p[2]],3.2,lead,8,2.4);spire(g,p[0],p[1]+10,p[2],2.6,42,lead,8)}}

  function orsay(g){const F=frame('orsay0','orsay1'),st='#e0d2b0',slate='#5f6873',dk='#47505c',L=F.l,river=-1;
    // the old station: a long hall under a curved roof, a pavilion at each end with its great clock facing the water
    block(g,F,0,L,-24,30,0,22,st);
    const N=8;for(let i=0;i<N;i++){const p=Math.PI*i/N,q=Math.PI*(i+1)/N,b=t=>3-Math.cos(t)*20,h=t=>22+Math.sin(t)*10;quad(g,F.P(18,b(p),h(p)),F.P(L-18,b(p),h(p)),F.P(L-18,b(q),h(q)),F.P(18,b(q),h(q)),i%2?'#8ea3ad':'#7d929d',1)}
    const side=F.P(L/2,-40,0),mid=F.P(L/2,30,0),sgn=((F.P(0,30,0)[2]-F.P(0,0,0)[2])<0)?1:-1;
    const front=sgn>0?30.2:-24.2;for(let a=27;a<L-24;a+=17)arch(g,F,a,front,3,11,17,dk);
    for(const a of[10,L-10]){block(g,F,a-11,a+11,-26,32,0,29,st);const b=sgn>0?32.3:-26.3;for(let i=0;i<18;i++){const p=i/18*TAU,q=(i+1)/18*TAU,C_=(t,r)=>F.P(a+Math.cos(t)*r,b,21+Math.sin(t)*r);quad(g,F.P(a,b,21),C_(p,5),C_(q,5),F.P(a,b,21),'#f6f1df',1);quad(g,C_(p,5),C_(p,5.7),C_(q,5.7),C_(q,5),'#c7a74a',1)}
      rod(g,F.P(a,b+(sgn>0?.1:-.1),21),F.P(a+2.6,b+(sgn>0?.1:-.1),23),.22,dk,3);rod(g,F.P(a,b+(sgn>0?.1:-.1),21),F.P(a-1.2,b+(sgn>0?.1:-.1),24.6),.18,dk,3);
      for(let i=0;i<4;i++){const p=F.P(a,3,29+i*2.4);box(g,p[0],p[1],p[2],52-i*11,2.4,20-i*3.4,F.yaw,slate)}}}

  function grandPalais(g){const F=frame('gp0','gp1'),st='#e2d6b8',L=F.l,glass=i=>i%2?'#a9c2c4':'#93b0b4';
    block(g,F,0,L,-27,27,0,20,st);for(const s of[-27.2,27.2])for(let a=8;a<L-6;a+=6.5){rod(g,F.P(a,s,4),F.P(a,s,18),.8,'#efe6cc',6)}
    const N=8;for(let i=0;i<N;i++){const p=Math.PI*i/N,q=Math.PI*(i+1)/N,b=t=>-Math.cos(t)*24,h=t=>20+Math.sin(t)*15;quad(g,F.P(10,b(p),h(p)),F.P(L-10,b(p),h(p)),F.P(L-10,b(q),h(q)),F.P(10,b(q),h(q)),glass(i),1)}
    for(const a of[-.2,L+.2])arch(g,{P:(u,v,h)=>F.P(a,u,h)},0,0,3,18,24,'#5b6f75');
    const c=F.P(L/2,0,30);dome(g,c[0],c[1],c[2],24,15,'#9ab6ba',14);spire(g,c[0],c[1]+14,c[2],1.6,16,'#6f8c80');rod(g,[c[0],c[1]+29,c[2]],[c[0],c[1]+36,c[2]],.15,'#555',3);
    const f=[c[0],c[1]+34,c[2]];['#2b4ea2','#f4f4f0','#d23b3b'].forEach((col,i)=>quad(g,[f[0]+i*1.4,f[1],f[2]],[f[0]+(i+1)*1.4,f[1],f[2]],[f[0]+(i+1)*1.4,f[1]+2.6,f[2]],[f[0]+i*1.4,f[1]+2.6,f[2]],col,1))}

  function domes(g){const gold='#d9b03f';
    { // the golden dome, seen over the roofs from the Alexandre III bridge
      const[x,z]=M('invalides'),y=H(x,z)-.5;box(g,x,y,z,56,30,56,0,'#e0d3b0');rod(g,[x,y+30,z],[x,y+55,z],17,'#ded1ad',16);for(let i=0;i<16;i++){const a=i/16*TAU;rod(g,[x+Math.cos(a)*18.4,y+32,z+Math.sin(a)*18.4],[x+Math.cos(a)*18.4,y+51,z+Math.sin(a)*18.4],.9,'#efe6cb',5)}
      dome(g,x,y+55,z,17.5,26,gold,16);rod(g,[x,y+81,z],[x,y+90,z],3.4,gold,8,2.6);spire(g,x,y+90,z,2.2,17,gold,8)}
    { // the domed front of the institute, facing the footbridge
      const[x,z]=M('institut'),y=H(x,z)-.5;box(g,x,y,z,26,22,18,.25,'#e4d6b2');for(let i=-3;i<=3;i++)rod(g,[x+i*3.4,y+1,z-10.6+i*.85],[x+i*3.4,y+16,z-10.6+i*.85],.6,'#f0e7cc',6);
      rod(g,[x,y+22,z],[x,y+30,z],9,'#ddcfa9',14);dome(g,x,y+30,z,9.4,11,'#5a6470',14);rod(g,[x,y+41,z],[x,y+46,z],1.8,gold,8);spire(g,x,y+46,z,1.4,5,gold)}}

  function obelisk(g){const[x,z]=M('obelisk'),y=H(x,z)-.2;box(g,x,y,z,6,3,6,.4,'#b8a88c');box(g,x,y+3,z,3.6,3,3.6,.4,'#a8987e');rod(g,[x,y+6,z],[x,y+27.5,z],1.7,'#d0a582',4,1.05);rod(g,[x,y+27.5,z],[x,y+29.8,z],1.05,'#e4bd4c',4,.05);
    for(const k of['fount0','fount1']){const[a,b]=M(k),h=H(a,b)-.2;rod(g,[a,h,b],[a,h+1.1,b],9,'#cfc3a6',18);rod(g,[a,h+1.1,b],[a,h+1.2,b],8.4,'#6fb4d4',18);rod(g,[a,h+1,b],[a,h+4.2,b],1.1,'#2f4a3c',8);rod(g,[a,h+4.2,b],[a,h+4.6,b],3.6,'#c9a64c',14);rod(g,[a,h+4.6,b],[a,h+6.5,b],.6,'#2f4a3c',8);rod(g,[a,h+6.5,b],[a,h+6.8,b],1.7,'#c9a64c',12);
      for(let i=0;i<8;i++){const t=i/8*TAU;rod(g,[a+Math.cos(t)*6,h+1.2,b+Math.sin(t)*6],[a+Math.cos(t)*2.5,h+4,b+Math.sin(t)*2.5],.14,'#eef7fb',3,.05)}}}

  function island(g){const st='#ded2b2',slate='#545d69';
    // the round towers of the old palace on the quay, and the square clock tower at the corner
    for(const k of['tower0','tower1','tower2']){const[x,z]=M(k),y=H(x,z)-1,r=k==='tower0'?6:5.5;rod(g,[x,y,z],[x,y+24,z],r,st,14);rod(g,[x,y+23,z],[x,y+24,z],r+.6,'#c9bb97',14);spire(g,x,y+24,z,r+.4,14,slate,14)}
    {const[x,z]=M('clock'),y=H(x,z)-1;box(g,x,y,z,10,36,10,.5,st);for(const v of[8,15,27])for(const[du,dw]of[[0,5.1],[5.1,0]]){const c=Math.cos(.5),s=Math.sin(.5);box(g,x+du*c+dw*s,y+v,z-du*s+dw*c,du?.15:1.4,3,du?1.4:.15,.5,'#3c4554')}for(let i=0;i<3;i++)box(g,x,y+36+i*3,z,10.6-i*3.2,3,10.6-i*3.2,.5,slate);const c=Math.cos(.5),s=Math.sin(.5),p=[x+s*5.15,y+22,z+c*5.15];box(g,p[0],p[1],p[2],4,4,.2,.5,'#2c4d8c');box(g,p[0]+s*.15,p[1]+.9,p[2]+c*.15,2.2,2.2,.15,.5,'#e7c65a')}
    // the chapel with its tall windows and needle spire
    {const F=frame('chapelle0','chapelle1');block(g,F,0,F.l,-7,7,0,30,st);roof(g,F,0,F.l,15,30,10,slate);for(let a=5;a<F.l-3;a+=8.5)for(const s of[-7.1,7.1])arch(g,F,a,s,8,5,20,'#39466b');
      for(let a=0;a<=F.l;a+=8.5)for(const s of[-7.6,7.6]){rod(g,F.P(a,s,0),F.P(a,s,30),.8,st,4);spire(g,...F.P(a,s,30),.9,6,st,4)}const p=F.P(F.l*.6,0,38);rod(g,p,[p[0],p[1]+10,p[2]],1.8,slate,8,1.2);spire(g,p[0],p[1]+10,p[2],1.4,28,'#c9a64c',8)}
    // the town hall: high slate roofs and the clock turret in the middle of its front
    {const[x,z]=M('hotel'),y=H(x,z)-.5,yaw=-.42,c=Math.cos(yaw),s=Math.sin(yaw);box(g,x,y,z,16,30,16,yaw,'#e4d8ba');for(const u of[-55,-28,28,55]){const px=x+u*s,pz=z+u*c;rod(g,[px,y+23,pz],[px,y+33,pz],10,slate,4,.4);spire(g,px,y+33,pz,.5,4,'#c9a64c')}
      rod(g,[x,y+30,z],[x,y+38,z],5,'#e4d8ba',8);dome(g,x,y+38,z,5.4,6,slate,10);spire(g,x,y+44,z,.8,9,'#c9a64c')}}

  function smaller(g){const st='#e6dab8';
    { // the small triumphal arch by the gardens
      const[x,z]=M('arc'),y=H(x,z)-.2,yaw=-.5,c=Math.cos(yaw),s=Math.sin(yaw);for(const u of[-8,-3.4,3.4,8])box(g,x+u*c,y,z-u*s,2,9,6,yaw,st);box(g,x,y+9,z,18.5,4.5,6.5,yaw,st);box(g,x,y+13.5,z,6,1.4,3,yaw,'#c9a64c')}
    { // the small statue of liberty at the end of the long island, facing down river
      const[x,z]=M('liberty'),y=Math.max(H(x,z),1),k='#6f9c87',dx=-.72,dz=.7;box(g,x,-1.5,z,7,y+2,7,.77,'#cbbd9c');box(g,x,y+.5,z,5,2,5,.77,st);box(g,x,y+2.5,z,3.4,10,3.4,.77,'#d9d4c4');box(g,x,y+12.5,z,4.2,.6,4.2,.77,st);const b=y+13;
      for(const[u,v]of[[-7,5],[-8,-6],[-14,0]]){const wx=x+u*dx-v*dz,wz=z+u*dz+v*dx,wy=Math.max(H(wx,wz),-.6);rod(g,[wx,wy,wz],[wx,wy+6,wz],.35,'#6d6450',5,.2);dome(g,wx,wy+5,wz,3.4,3,'#8fa252',10);for(let i=0;i<22;i++){const a=i*.286+u,r=2.4+(i%3)*.5,c=Math.cos(a),s=Math.sin(a);quad(g,[wx+c*r,wy+6,wz+s*r],[wx+c*r-s*.5,wy+6,wz+s*r+c*.5],[wx+c*(r+.5)-s*.3,wy+.8+(i%4)*.5,wz+s*(r+.5)+c*.3],[wx+c*(r+.5),wy+.8+(i%4)*.5,wz+s*(r+.5)],i%2?'#93a857':'#7f9548',1)}}
      rod(g,[x,b,z],[x,b+6.6,z],1.9,k,10,.8);rod(g,[x,b+6.6,z],[x,b+7.6,z],.8,k,8,.4);dome(g,x,b+7.6,z,.75,1,k,8);for(let i=-3;i<=3;i++){const a=i*.4;rod(g,[x,b+8.4,z],[x+Math.sin(a)*1.5*dz,b+8.6+Math.cos(a)*1.3,z-Math.sin(a)*1.5*dx],.09,k,3,.02)}
      rod(g,[x+dz*.7,b+6.4,z-dx*.7],[x+dz*1.5,b+10.6,z-dx*1.5],.32,k,6,.22);rod(g,[x+dz*1.5,b+10.6,z-dx*1.5],[x+dz*1.55,b+11.5,z-dx*1.55],.2,'#e4bd4c',6,.5);box(g,x-dz*1+dx*.5,b+4.6,z+dx*1+dz*.5,1.1,1.6,.4,.77,k)}}

  function landmarks(){const g=new Geo();notreDame(g);orsay(g);grandPalais(g);domes(g);obelisk(g);island(g);smaller(g);palmier(g);portico(g);group.add(stony(solid(g,false)))}

  /* ---- more from along the river: the palm fountain at the start, the colonnade facing the water, boats, swans and the low quays ---- */
  function palmier(g){const[x,z]=M('palmier'),y=H(x,z),st='#d9d2bd',dk='#a8a391',gold='#dfb445';
    rod(g,[x,y,z],[x,y+.8,z],7,st,16);rod(g,[x,y+.8,z],[x,y+.9,z],6.4,'#6fb4d4',16);rod(g,[x,y+.8,z],[x,y+2.4,z],3.4,st,10);box(g,x,y+2.4,z,3.4,3.6,3.4,.4,st);box(g,x,y+6,z,4,.5,4,.4,dk);box(g,x,y+6.5,z,2.6,2,2.6,.4,st);
    for(let i=0;i<4;i++){const a=.4+i*1.5708,c=Math.cos(a),s=Math.sin(a),P=(r,h,u=0)=>[x+c*r-s*u,y+h,z+s*r+c*u];rod(g,P(3,2.4),P(5,2.5),.6,dk,6,.5);rod(g,P(4.7,2.5),P(4.9,3.9),.38,dk,6,.28);rod(g,P(4.9,3.9),P(4.9,4.5),.34,dk,6,.22);for(const u of[-.45,.45])rod(g,P(4.9,2.5,u),P(5.9,2.5,u),.18,dk,4)}
    rod(g,[x,y+8.5,z],[x,y+21,z],.75,st,12,.6);for(const h of[11,13.8,16.6,19.2])rod(g,[x,y+h,z],[x,y+h+.35,z],.95,dk,12);rod(g,[x,y+21,z],[x,y+21.8,z],1.15,dk,10);dome(g,x,y+21.8,z,.6,.6,gold,8);
    rod(g,[x,y+22.4,z],[x,y+24.4,z],.5,gold,8,.2);rod(g,[x,y+24.4,z],[x,y+24.9,z],.24,gold,6,.2);
    for(const w of[-1,1]){rod(g,[x,y+24,z],[x+w*1.5,y+25.4,z],.16,gold,4,.03);quad(g,[x,y+23.4,z],[x+w*1.5,y+25,z],[x+w*.9,y+23.6,z],[x,y+22.9,z],gold,1);rod(g,[x+w*.2,y+24.1,z],[x+w*.6,y+25.9,z],.09,gold,4);dome(g,x+w*.6,y+25.9,z,.28,.28,gold,6)}}
  function portico(g){const[x,z]=M('portico'),[tx,tz]=M('obelisk'),l=Math.hypot(tx-x,tz-z),ux=(tx-x)/l,uz=(tz-z)/l,y=H(x,z)-.3,yaw=Math.atan2(ux,uz),P=(u,h,e)=>[x-uz*u+ux*e,y+h,z+ux*u+uz*e],st='#e3d7b6',lt='#efe6cb';
    const at_=(u,h,e,w,hh,d,col)=>{const p=P(u,h,e);box(g,p[0],p[1],p[2],w,hh,d,yaw,col)};
    for(let i=0;i<5;i++)at_(0,i*.8,2.5-i*1.1,48-i,.8,5,'#cfc4a8');at_(0,4,-6,44,18,2,'#b7a886');
    for(let i=0;i<12;i++){const u=-19.8+i*3.6;rod(g,P(u,4,-1.6),P(u,17.6,-1.6),.75,lt,10,.65);at_(u,17.4,-1.6,1.9,.7,1.9,lt)}
    at_(0,18,-3.4,43,2.6,6,st);const a=P(-21.5,20.6,-.4),b=P(21.5,20.6,-.4),c=P(0,26,-.4);g.tri(...a,...b,...c,C(lt),1);for(const[p,q]of[[a,c],[c,b],[a,b]])rod(g,p,q,.45,'#d6c9a6',4);
    for(let i=-6;i<=6;i++)at_(i*1.9,21,-.2,.7,1.2+3*(1-Math.abs(i)/7),.3,'#c9bc99')}
  function swan(g,[x,z,a]){const c=Math.cos(a),s=Math.sin(a),P=(u,h)=>[x+c*u,-1.45+h,z+s*u],w='#f7f6f0';rod(g,P(-.55,.25),P(.1,.22),.06,w,6,.3);rod(g,P(.1,.22),P(.5,.25),.3,w,6,.12);rod(g,P(.4,.3),P(.62,.8),.09,w,5,.07);rod(g,P(.62,.8),P(.58,1),.07,w,5);rod(g,P(.58,1),P(.82,.93),.06,'#e08a2c',4,.02)}
  function lowQuay(g,run){for(let i=0;i+7<run.length;i+=4){const[ax,az,ox,oz,bx,bz,px,pz]=run.slice(i,i+8),w=5.5,A=[ax,-.55,az],B=[bx,-.55,bz],A2=[ax+ox*w,-.55,az+oz*w],B2=[bx+px*w,-.55,bz+pz*w];
      quad(g,A,B,B2,A2,(i/4)%2?'#a49b87':'#aba28e',1);quad(g,A2,B2,[B2[0],-1.7,B2[2]],[A2[0],-1.7,A2[2]],'#8f866f',.8);quad(g,[A2[0],-.35,A2[2]],[B2[0],-.35,B2[2]],B2,A2,'#d3c8ad',1)}}
  function onWater(){const g=new Geo(),cast=new Geo();
    for(const[x,z,a,k]of R.paris.moored){const hull=['#1f2f45','#6d2b27','#25493a','#23262a','#f0efe9'][k],s=Math.sin(a),c=Math.cos(a),P=u=>[x+s*u,z+c*u];box(g,x,-1.7,z,5.4,1.7,30,a,hull);box(g,x,0,z,5.6,.18,30.4,a,'#e9e5da');const q=P(-3);box(g,q[0],.15,q[1],4.2,1.5,15,a,k%2?'#f3f1ea':'#b99b74');box(g,q[0],1.65,q[1],4.6,.18,15.6,a,'#e6e3da');const w=P(9);box(g,w[0],.15,w[1],3,2.3,3.6,a,'#f3f1ea');box(g,w[0],1.4,w[1],3.08,.7,3.68,a,'#3e5666')}
    for(const[x,z,a,k]of R.paris.kayaks){const col=['#e2462f','#f2b31c','#1f7fc4','#f36f21','#2fa05a','#d8408a'][k],s=Math.sin(a),c=Math.cos(a),P=(u,h,v=0)=>[x+s*u+c*v,-1.45+h,z+c*u-s*v],board=k===2||k===5;
      for(const e of[-1,1])g.tri(...P(e*1.7,.12),...P(0,.14,-.42),...P(0,.14,.42),C(col),e>0?1:.85);
      const h=board?.15:.1;rod(g,P(0,h),P(0,h+(board?1.1:.55)),.17,['#c9342b','#f2f2ee','#2b3a55'][k%3],5,.2);if(board)rod(g,P(-.1,0),P(0,h+.2),.12,'#33363b',4);dome(g,...P(0,h+(board?1.28:.74)),.14,.18,'#c8946e',5);rod(g,P(.3,board?0:h+.2,-.8),P(.1,h+(board?1.4:.7),.7),.03,'#3b3b3b',3)}
    for(const s of R.paris.swans)swan(g,s);
    for(const run of R.paris.lower)lowQuay(g,run);
    group.add(solid(g,false))}
  /* faded painted shapes on the riverside road, left from a summer's games */
  function paint_(g,a,b){for(let d=Math.ceil(a/9)*9;d<b;d+=9){if(d<11800||d>12750)continue;const h=Math.abs(Math.sin(d*12.9898)*43758.5)%1,o=(h*6.2%1)*6-3,col=['#a9898c','#8796ab','#c2bcae','#9aa193','#b59c85'][h*5|0];
      g.tri(...xyz(at(d,o-1.1,.025)),...xyz(at(d+3*h+1.5,o+.8,.025)),...xyz(at(d+.6,o+1,.025)),C(col),1);if(h>.5)quad(g,at(d+4,-o-.2,.027),at(d+6,-o*.4-.2,.027),at(d+6,-o*.4+.2,.027),at(d+4,-o+.2,.027),'#b0ada6',1)}}

  /* ---- the quay walls along the water, with their stone coping and a low parapet ---- */
  function walls(){const g=new Geo();for(const w of R.paris.walls)for(let i=0;i+5<w.length;i+=3){const[ax,az,ah,bx,bz,bh]=w.slice(i,i+6),l=Math.hypot(bx-ax,bz-az)||1,nx=-(bz-az)/l*.35,nz=(bx-ax)/l*.35,k=.88+.14*Math.abs(bz-az)/l;
      quad(g,[ax,-1.6,az],[bx,-1.6,bz],[bx,bh,bz],[ax,ah,az],'#c4b595',k);
      const px=-nx*40,pz=-nz*40;quad(g,[ax,ah-.16,az],[bx,bh-.16,bz],[bx+px,bh-.16,bz+pz],[ax+px,ah-.16,az+pz],'#b9ae96',1);
      quad(g,[ax,.1,az],[bx,.1,bz],[bx,.5,bz],[ax,.5,az],'#8d8268',k);
      quad(g,[ax-nx,ah+.75,az-nz],[bx-nx,bh+.75,bz-nz],[bx+nx,bh+.75,bz+nz],[ax+nx,ah+.75,az+nz],'#e6dcc2',1.05);
      for(const s of[-1,1])quad(g,[ax+nx*s,ah-.1,az+nz*s],[bx+nx*s,bh-.1,bz+nz*s],[bx+nx*s,bh+.75,bz+nz*s],[ax+nx*s,ah+.75,az+nz*s],'#d3c7a9',k)}
    group.add(stony(solid(g,false)))}

  /* ---- the bridges: stone arches, thin steel footbridges, and the two-deck one with its train ---- */
  function bridge([kind,mine,ax,az,bx,bz,w,ha,hb]){const g=new Geo(),cast=new Geo(),L=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/L,uz=(bz-az)/L,yaw=Math.atan2(ux,uz),
      spans=Math.max(1,Math.round(L/(kind==='foot'?70:kind==='alexandre'?118:32))),sp=L/spans,
      deck=t=>ha+(hb-ha)*t/L+Math.sin(Math.PI*t/L)*(mine?0:kind==='foot'?2.2:.8)+(mine?-.1:.1),P=(t,o,y)=>[ax+ux*t-uz*o,y,az+uz*t+ux*o],half=w/2,
      face=kind==='green'?'#7d9a83':kind==='brown'?'#6e5140':kind==='foot'?'#6d6a63':kind==='birhakeim'?'#7f8d86':kind==='alexandre'?'#8f9a94':'#d3c6a6',N=Math.max(3,Math.round(sp/3));
    for(let k=0;k<spans;k++){const t0=k*sp;for(let i=0;i<N;i++){const a=t0+sp*i/N,b=t0+sp*(i+1)/N,soffit=t=>{if(kind==='green')return deck(t)-1.9;const q=(t-t0)/sp*2-1,top=deck(t)-(kind==='stone'?1:.7);return Math.min(top,.4+(top-.4)*Math.sqrt(Math.max(0,1-q*q*.97)))};
        for(const s of[-1,1]){const o=s*half;if(kind==='foot'){rod(cast,P(a,o,soffit(a)),P(b,o,soffit(b)),.35,face);rod(cast,P(a,o,soffit(a)),P(a,o,deck(a)),.12,face,3)}
          else quad(g,P(a,o,soffit(a)),P(b,o,soffit(b)),P(b,o,deck(b)),P(a,o,deck(a)),face,s>0?1:.86);
          rod(cast,P(a,o,deck(a)+1.05),P(b,o,deck(b)+1.05),.12,kind==='stone'?'#e4d9bd':kind==='alexandre'?'#d9b44a':kind==='green'?'#5f8670':'#4a4d50',3);
          if(!mine||kind!=='stone')rod(cast,P(a,o,deck(a)),P(a,o,deck(a)+1.05),.09,kind==='stone'?'#d6cbb0':'#4a4d50',3)}
        if(kind!=='foot')quad(g,P(a,-half,soffit(a)),P(b,-half,soffit(b)),P(b,half,soffit(b)),P(a,half,soffit(a)),face,.6);
        if(!mine)quad(g,P(a,-half,deck(a)),P(b,-half,deck(b)),P(b,half,deck(b)),P(a,half,deck(a)),kind==='foot'?'#9b7c5a':'#77777a',1)}
      if(k){const p=P(t0,0,-2);box(g,p[0],p[1],p[2],w+2.4,Math.max(3,deck(t0)+1.4),3.2,yaw,kind==='foot'?'#a99f8c':'#cbbd9c')}}
    if(kind==='alexandre')for(const t of[-3,L+3])for(const s of[-1,1]){const p=P(t,s*(half+2),t<0?ha:hb);box(g,p[0],p[1],p[2],4,17,4,yaw,'#ddd2b8');box(g,p[0],p[1]+17,p[2],3,1.5,3,yaw,'#d9b44a');rod(g,[p[0],p[1]+18.5,p[2]],[p[0],p[1]+22,p[2]],1.3,'#e6bf4e',6,.2)}
    if(kind==='birhakeim'){const top=t=>deck(t)+6.6,iron='#86958e';
      for(let t=3;t<L-2;t+=6)for(const o of[-3,3]){rod(cast,P(t,o,deck(t)),P(t,o,top(t)),.24,iron,6);rod(cast,P(t,o,top(t)-1.2),P(t+3,o,top(t+3)-.2),.16,iron,3);rod(cast,P(t,o,top(t)-1.2),P(t-3,o,top(t-3)-.2),.16,iron,3)}
      for(let a=0;a<L;a+=6){const b=Math.min(L,a+6);quad(g,P(a,-4.4,top(a)),P(b,-4.4,top(b)),P(b,4.4,top(b)),P(a,4.4,top(a)),'#6f7b75',.8);for(const s of[-1,1])quad(g,P(a,s*4.4,top(a)),P(b,s*4.4,top(b)),P(b,s*4.4,top(b)+1.3),P(a,s*4.4,top(a)+1.3),iron,1)}
      for(let i=0;i<4;i++){const t=L*.34+i*15.6,p=P(t,0,top(t)+.2);box(g,p[0],p[1],p[2],2.5,3.1,15,yaw,'#e8eae6');for(const s of[-1,1])quad(g,P(t-7,s*1.28,p[1]+1.3),P(t+7,s*1.28,p[1]+1.3),P(t+7,s*1.28,p[1]+2.4),P(t-7,s*1.28,p[1]+2.4),'#33434f',1);box(g,p[0],p[1]+3.1,p[2],2.3,.3,14.4,yaw,'#3f7a6a')}
      const m=P(L/2,0,-2);box(g,m[0],m[1],m[2],w+8,deck(L/2)+3,7,yaw,'#cbbd9c')}
    group.add(kind==='stone'||kind==='alexandre'||kind==='birhakeim'?stony(solid(g,false)):solid(g,false),solid(cast,false));
    if(kind==='stone'||kind==='alexandre'){const S=Sheet(),c=C('#e4d9bd');for(const o of[-half,half])for(let a=0;a<L;a+=6){const b=Math.min(L,a+6);S.quad(P(a,o,deck(a)),P(b,o,deck(b)),P(b,o,deck(b)+1.05),P(a,o,deck(a)+1.05),c,1,[[a,0,8],[b,0,8],[b,1,8],[a,1,8]])}group.add(S.mesh())}}

  /* ---- how the stone looks close to, drawn by the graphics card and so costing no shapes: 3 and 4 are house fronts
     (4 arched), 5 a slate roof with its little windows, 6 an iron railing, 7 cut stone. z's thousandths: the floors ---- */
  let front=null;
  function facade(){if(front)return front;front=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    front.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 win;varying vec3 vWin;varying float vFar;').replace('#include <project_vertex>','#include <project_vertex>\nvWin=win;vFar=-mvPosition.z;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
        varying vec3 vWin;varying float vFar;
        float h21(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
        float rect(vec2 p,float x0,float x1,float y0,float y1){return step(x0,p.x)*step(p.x,x1)*step(y0,p.y)*step(p.y,y1);}`).replace('#include <color_fragment>',`#include <color_fragment>
        float k=floor(vWin.z+.0005),fine=1.-smoothstep(90.,230.,vFar),mid=1.-smoothstep(450.,1000.,vFar);
        if(k>2.5&&k<4.5){
          float floors=floor((vWin.z-k)*1000.+.5),fl=floor(vWin.y),seed=floor(vWin.x/200.);
          vec2 c=fract(vWin.xy),bay=vec2(floor(vWin.x),fl);float x=abs(c.x-.5),arch=step(3.5,vWin.z),w=mix(.22,.27,arch);
          vec3 base=diffuseColor.rgb,col=base;
          float top=mix(.86,.66,arch);
          float pane=step(x,w)*step(.12,c.y)*mix(step(c.y,.8),max(step(c.y,.66),step(length(vec2(x/w,(c.y-.66)/.22)),1.)),arch);
          vec3 glass=mix(vec3(.2,.24,.3),vec3(.5,.58,.7),step(.72,h21(bay)))*(.85+.3*c.y);
          /* the stone round each window, its lintel and keystone */
          col=mix(col,base*1.14,step(x,w+.065)*step(.08,c.y)*step(c.y,top+.03)*(1.-pane)*fine);
          col=mix(col,base*1.2,rect(vec2(x,c.y),-1.,w+.09,.83,.89)*(1.-arch));
          col=mix(col,base*.72,rect(vec2(x,c.y),-1.,w+.09,.80,.83)*(1.-arch)*fine);
          col=mix(col,glass,pane);
          /* white wooden frames and glazing bars */
          float frame_=pane*max(max(step(w-.035,x),step(x,.014)),max(step(abs(c.y-.56),.012),max(step(abs(c.y-.34),.008),step(c.y,.145))));
          col=mix(col,vec3(.86,.85,.8),frame_*fine);
          /* some have their shutters folded back, some a blind or a curtain */
          float r=h21(vec2(seed,7.)),sh=step(w,x)*step(x,w+.14)*step(.12,c.y)*step(c.y,.8)*step(r,.3)*(1.-arch);
          col=mix(col,mix(vec3(.78,.79,.76),vec3(.55,.62,.6),step(.15,r))*(.86+.14*step(.5,fract(c.y*22.))*fine+.07*(1.-fine)),sh);
          col=mix(col,vec3(.78,.72,.6),pane*step(.86,h21(bay+3.1))*step(.52+.2*h21(bay),c.y));
          /* iron at each window, and a long balcony on the second and fifth floors */
          float long_=step(abs(fl-2.),.1)+step(abs(fl-5.),.1);
          float rail=rect(c,0.,1.,.12,.34)*mix(step(x,w+.04),1.,long_)*max(max(step(abs(c.y-.33),.014),step(abs(c.y-.135),.012)),step(fract(c.x*17.),.25)*fine);
          col=mix(col,vec3(.1,.11,.13),rail*(fine*.9+.1));
          col=mix(col,base*.55,rect(c,0.,1.,.0,.07)*long_);
          /* the ledges between floors, the joints in the stone, the great cornice under the roof */
          col=mix(col,base*1.17,step(.95,c.y)*step(abs(fl-1.),.1)+step(c.y,.04)*step(abs(fl-2.),.1));
          col*=1.-.1*step(fract(vWin.y*6.),.09)*(1.-pane)*fine*step(fl,1.5);
          col*=1.-.05*step(fract(vWin.y*7.),.07)*(1.-pane)*fine;
          if(floors>2.5&&vWin.y>floors-.18)col=base*mix(1.2,.8,step(vWin.y,floors-.11))*(1.+.12*step(.5,fract(vWin.x*6.))*fine*step(vWin.y,floors-.11));
          /* the street floor: shops with their painted fronts and names' boards, and arched carriage doors */
          if(fl<.5){float shop=step(h21(vec2(seed,3.)),.55),u=h21(vec2(bay.x,seed));
            vec3 paintc=u<.2?vec3(.36,.1,.1):u<.4?vec3(.1,.24,.19):u<.6?vec3(.09,.14,.28):u<.75?vec3(.14,.14,.15):vec3(.45,.3,.16);
            float door=step(.88,h21(bay+9.))*step(x,.3)*step(c.y,.62+.2*sqrt(max(0.,1.-x*x/.09)));
            vec3 sc=base*.9;
            sc=mix(sc,paintc,shop*rect(vec2(x,c.y),-1.,.44,.04,.9));
            sc=mix(sc,vec3(.22,.28,.34)*(1.+.5*step(.6,fract(c.x*1.3+c.y*.7))),max(shop*rect(vec2(x,c.y),-1.,.36,.2,.68),(1.-shop)*step(x,.24)*step(.2,c.y)*step(c.y,.74)));
            sc=mix(sc,paintc*1.25,shop*rect(vec2(x,c.y),-1.,.44,.72,.86));
            sc=mix(sc,vec3(.85,.78,.55),shop*rect(c,.22,.78,.77,.81)*step(.45,fract(c.x*13.))*fine);
            sc=mix(sc,vec3(.2,.16,.13)*(1.+.25*step(x,.015)+.15*step(.5,fract(c.y*5.))*fine),door);
            col=mix(sc,base*.6,step(c.y,.05));}
          diffuseColor.rgb=mix(base*.86,col,mid);}
        else if(k>4.5&&k<5.5){ /* slate and zinc, with the attic windows */
          vec2 c=vec2(fract(vWin.x),vWin.y);float x=abs(c.x-.5);vec3 base=diffuseColor.rgb,col=base;
          col*=1.-.16*step(fract(vWin.x*4.),.07)*fine;col*=1.-.1*step(fract(c.y*9.),.14)*fine;
          col=mix(col,vec3(.84,.82,.76),rect(vec2(x,c.y),-1.,.2,.14,.7));
          col=mix(col,base*.6,rect(vec2(x,c.y),-1.,.25,.7,.78));
          col=mix(col,vec3(.2,.25,.33),rect(vec2(x,c.y),-1.,.13,.2,.62)*(1.-step(x,.012)*fine));
          col=mix(col,base*1.35,step(.94,c.y));
          diffuseColor.rgb=mix(base,col,mid);}
        else if(k>5.5&&k<6.5){ /* iron railing: see between the bars */
          float u=fract(vWin.x/.16),bar=max(step(u,.22),max(step(.9,vWin.y),step(vWin.y,.1)));
          bar=max(bar,step(abs(length(vec2(fract(vWin.x/.64)-.5,(vWin.y-.5)*1.4))-.34),.05));
          if(bar<.5&&h21(floor(gl_FragCoord.xy))>.25*(1.-fine))discard;}
        else if(k>9.5){ /* a row of round-headed openings in the iron */
          vec2 c=fract(vWin.xy);float x=abs(c.x-.5),open_=max(step(x,.3)*step(.14,c.y)*step(c.y,.6),step(length(vec2(x,c.y-.6)),.3)*step(.6,c.y));
          diffuseColor.rgb*=mix(1.,.45,open_*mid);diffuseColor.rgb*=1.+.35*step(.92,c.y)*fine;}
        else if(k>8.5){ /* open ironwork: a great cross in each panel, small ones within, seen through between */
          vec2 c=fract(vWin.xy),d=fract(vWin.xy*3.);
          float big=max(step(abs(c.x-c.y),.06),step(abs(c.x+c.y-1.),.06)),edge=max(step(min(c.x,1.-c.x),.045),step(min(c.y,1.-c.y),.055)),
            small=max(step(abs(d.x-d.y),.1),step(abs(d.x+d.y-1.),.1)),bar=max(max(big,edge),small*fine);
          if(bar<.5&&(fine>.5||h21(floor(gl_FragCoord.xy))>.34*(1.-fine)))discard;}
        else if(k>7.5){ /* a stone balustrade: fat little pillars between a rail and a plinth */
          float u=fract(vWin.x/.45),wide=.13+.19*sin(3.1416*clamp((vWin.y-.16)/.5,0.,1.))*step(vWin.y,.66)+.02;
          float solid_=max(step(abs(u-.5),wide),max(step(.82,vWin.y),step(vWin.y,.16)));
          if(solid_<.5&&h21(floor(gl_FragCoord.xy))>.35*(1.-fine))discard;diffuseColor.rgb*=1.-.18*step(.3,abs(u-.5)*2.)*fine;}
        else if(k>6.5){ /* courses of cut stone, each block its own shade, and the damp near the water */
          float row=floor(vWin.y/.55),u=vWin.x/1.5+.5*mod(row,2.);
          float joint=max(step(fract(vWin.y/.55),.07),step(fract(u),.025));
          diffuseColor.rgb*=1.+fine*((h21(vec2(floor(u),row))-.5)*.16-joint*.2);
          diffuseColor.rgb*=.93+.07*smoothstep(0.,1.6,vWin.y);}`)};
    front.customProgramCacheKey=()=>'parisfront';return front}
  /* a sheet of painted faces: each corner says where it is on the front */
  function Sheet(){const P=[],Col=[],Win=[],none=[0,0,0];
    const tri=(a,b,c,col,k,wa=none,wb=none,wc=none)=>{P.push(...a,...b,...c);for(let i=0;i<3;i++)Col.push(col.r*k,col.g*k,col.b*k);Win.push(...wa,...wb,...wc)};
    return{tri,quad(a,b,c,d,col,k=1,w){const[wa,wb,wc,wd]=w||[none,none,none,none];tri(a,b,c,col,k,wa,wb,wc);tri(a,c,d,col,k,wa,wc,wd)},get n(){return P.length},
      mesh(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(Col,3));g.setAttribute('win',new T.Float32BufferAttribute(Win,3));g.computeVertexNormals();g.computeBoundingSphere();
        const m=new T.Mesh(g,facade());m.matrixAutoUpdate=false;m.receiveShadow=true;return m}}}

  /* cut stone on whatever is built of upright faces: joints and shades by how far along and how high each corner is */
  function stony(m){const p=m.geometry.attributes.position.array,W=new Float32Array(p.length);
    for(let i=0;i+8<p.length;i+=9){const ux=p[i+3]-p[i],uy=p[i+4]-p[i+1],uz=p[i+5]-p[i+2],vx=p[i+6]-p[i],vy=p[i+7]-p[i+1],vz=p[i+8]-p[i+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz);
      if(!l||Math.abs(ny)>.6*l)continue;const f=Math.hypot(nx,nz);for(let j=0;j<9;j+=3){W[i+j]=(-nz*p[i+j]+nx*p[i+j+2])/f;W[i+j+1]=p[i+j+1]+1.6;W[i+j+2]=7}}
    m.geometry.setAttribute('win',new T.BufferAttribute(W,3));m.material=facade();m.receiveShadow=true;return m}

  /* ---- the buildings at their mapped places; the windows are drawn by the shader. The old ones get a steep slate roof ---- */
  function blocks(list){const P=[],Col=[],Win=[],none=[0,0,0];
    const tri=(a,b,c,col,k,wa,wb,wc)=>{P.push(...a,...b,...c);for(let i=0;i<3;i++)Col.push(col.r*k,col.g*k,col.b*k);Win.push(...wa,...wb,...wc)};
    for(const[h,hex,rhex,kind,flag,...xy]of list){const roof=flag===1,mask=flag>1?(flag-2)/2:-1,n=xy.length/2,pts=[];let cx=0,cz=0;for(let i=0;i<n;i++){pts.push([xy[i*2],xy[i*2+1]]);cx+=xy[i*2]/n;cz+=xy[i*2+1]/n}
      const ground=H(cx,cz)-.6,y1=ground+h-(roof?3.2:0),col=C('#'+hex.toString(16).padStart(6,'0')),top=C('#'+rhex.toString(16).padStart(6,'0')),floors=(y1-ground)/3.15;let u=(h2(cx|0,cz|0)*97|0)*200;
      const Z=kind+(roof&&floors<20?Math.round(floors*10)/10000:0);
      for(let i=0;i<n;i++){if(mask>=0&&!(mask>>i&1))continue;const a=pts[i],b=pts[(i+1)%n],len=Math.hypot(b[0]-a[0],b[1]-a[1])||1,light=.8+.28*Math.abs((b[1]-a[1])*.6-(b[0]-a[0])*.5)/len,A=[a[0],ground,a[1]],B=[b[0],ground,b[1]],D=[a[0],y1,a[1]],E=[b[0],y1,b[1]],v=(y1-ground)/3.15,w=len/2.6;
        const k=kind>2.5?Z:kind,U=k>2.5?u:u*2.6,W=k>2.5?Math.max(1,Math.round(w)):len,Vt=k>2.5?(roof?Math.round(v*10)/10:v):y1-ground;tri(A,B,E,col,light,[U,0,k],[U+W,0,k],[U+W,Vt,k]);tri(A,E,D,col,light,[U,0,k],[U+W,Vt,k],[U,Vt,k]);u+=k>2.5?W:w;u=Math.ceil(u)}
      let lid=pts,yl=y1;
      if(roof){const r=Math.max(...pts.map(p=>Math.hypot(p[0]-cx,p[1]-cz))),f=clamp(1-2.6/(r||1),.45,.92);lid=pts.map(p=>[cx+(p[0]-cx)*f,cz+(p[1]-cz)*f]);yl=y1+3.2;
        for(let i=0;i<n;i++){const j=(i+1)%n,a=[pts[i][0],y1,pts[i][1]],b=[pts[j][0],y1,pts[j][1]],d=[lid[j][0],yl,lid[j][1]],e=[lid[i][0],yl,lid[i][1]],k=.85+.25*(i%2),n_=Math.round(Math.hypot(b[0]-a[0],b[2]-a[2])/2.6)||0,A=[0,0,5],B=[n_,0,5],D=[n_,1,5],E=[0,1,5];tri(a,b,d,top,k,A,B,D);tri(a,d,e,top,k,A,D,E)}
        if(kind>2.5&&h2(cx|0,cz|0)<.8){const m=lid[0],q=lid[n>>1];for(const t of[.25,.7]){const x=mix(m[0],q[0],t),z=mix(m[1],q[1],t),c=C('#b8795a');for(const[dx,dz,ex,ez]of[[-1,-.3,1,-.3],[1,-.3,1,.3],[1,.3,-1,.3],[-1,.3,-1,-.3]]){const a=[x+dx,yl,z+dz],b=[x+ex,yl,z+ez];tri(a,b,[b[0],yl+1.5,b[2]],c,.9,none,none,none);tri(a,[b[0],yl+1.5,b[2]],[a[0],yl+1.5,a[2]],c,.9,none,none,none)}}}}
      for(const f of T.ShapeUtils.triangulateShape(lid.map(p=>new T.Vector2(p[0],p[1])),[])){const[a,b,c]=f.map(i=>[lid[i][0],yl,lid[i][1]]);tri(a,b,c,top,1,none,none,none)}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(Col,3));g.setAttribute('win',new T.Float32BufferAttribute(Win,3));g.computeVertexNormals();g.computeBoundingSphere();
    const m=new T.Mesh(g,facade());m.matrixAutoUpdate=false;m.receiveShadow=true;return m}

  /* ---- close to the rider the fronts stand out in the round: ledges, balconies with their railings, cornices,
     attic windows and shop awnings. Only the walls that face the way, a stretch at a time ---- */
  const STEP=60;let near=null;
  function facing(){near=new Map();const G=40,grid=new Map();
    for(let d=0;d<R.len;d+=10){const p=at(d,0),k=Math.floor(p[0]/G)+','+Math.floor(p[2]/G);(grid.get(k)||grid.set(k,[]).get(k)).push([p[0],p[2],d])}
    for(const[h,hex,rhex,kind,roof,...xy]of R.paris.blocks){if(roof!==1||kind<3)continue;const n=xy.length/2;let cx=0,cz=0,twice=0;for(let i=0;i<n;i++){cx+=xy[i*2]/n;cz+=xy[i*2+1]/n;const j=(i+1)%n;twice+=xy[i*2]*xy[j*2+1]-xy[j*2]*xy[i*2+1]}
      for(let i=0;i<n;i++){const j=(i+1)%n,ax=xy[i*2],az=xy[i*2+1],bx=xy[j*2],bz=xy[j*2+1],len=Math.hypot(bx-ax,bz-az);if(len<4)continue;
        const s=twice>0?1:-1,nx=s*(bz-az)/len,nz=-s*(bx-ax)/len,mx=(ax+bx)/2,mz=(az+bz)/2,gx=Math.floor(mx/G),gz=Math.floor(mz/G);let best=55,bd=-1;
        for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++)for(const[px,pz,d]of grid.get((gx+u)+','+(gz+v))||[]){const q=Math.hypot(px-mx,pz-mz);if(q<best&&(px-mx)*nx+(pz-mz)*nz>.4*q){best=q;bd=d}}
        if(bd<0)continue;const k=Math.floor(bd/STEP);(near.get(k)||near.set(k,[]).get(k)).push({h,hex,rhex,ax,az,bx,bz,len,nx,nz,cx,cz,d:best,mesh:null})}}}
  function dress(list){const S=Sheet(),iron=C('#23262b'),white=C('#e8e4d8'),dark=C('#3a4556');
    for(const{h,hex,rhex,ax,az,bx,bz,len,nx,nz,cx,cz,d}of list){const ground=H(cx,cz)-.6,y1=ground+h-3.2,col=C('#'+hex.toString(16).padStart(6,'0')),zinc=C('#'+rhex.toString(16).padStart(6,'0')),r=h2(cx|0,cz|0);
      const P=(t,o,y)=>[ax+(bx-ax)*t+nx*o,y,az+(bz-az)*t+nz*o];
      const ledge=(y,out,t,k)=>{S.quad(P(0,0,y+t),P(1,0,y+t),P(1,out,y+t),P(0,out,y+t),col,1.12*k);S.quad(P(0,out,y),P(1,out,y),P(1,out,y+t),P(0,out,y+t),col,.98*k);S.quad(P(0,0,y-t*.6),P(1,0,y-t*.6),P(1,out,y),P(0,out,y),col,.62*k)};
      ledge(y1-.25,.55,.32,1.05);if(ground+3.15<y1-1)ledge(ground+3.1,.22,.18,1);
      for(const f of[2,5]){const y=ground+3.15*f;if(y>y1-2)continue;ledge(y,.62,.13,1);if(d<40)S.quad(P(0,.6,y+.12),P(1,.6,y+.12),P(1,.6,y+1.08),P(0,.6,y+1.08),iron,1,[[0,0,6],[len,0,6],[len,1,6],[0,1,6]])}
      /* the attic windows stand out of the slope */
      const rad=Math.hypot(ax-cx,az-cz),rbd=Math.hypot(bx-cx,bz-cz),f=clamp(1-2.6/(Math.max(rad,rbd)||1),.45,.92),
        slope=(t,v)=>{const x=mix(ax,bx,t),z=mix(az,bz,t),g=1-(1-f)*v;return[cx+(x-cx)*g,y1+3.2*v,cz+(z-cz)*g]},bays=Math.round(len/2.6);
      for(let i=0;i<bays;i++){const t=(i+.5)/bays,hw=.55/len,low=slope(t,.12),back=slope(t,.74),out=(low[0]-back[0])*nx+(low[2]-back[2])*nz+.12;if(out<.25)continue;
        const Q=(du,o,y)=>[back[0]+(bx-ax)*du+nx*o,y,back[2]+(bz-az)*du+nz*o],y0=low[1],yt=back[1];
        S.quad(Q(-hw,out,y0),Q(hw,out,y0),Q(hw,out,yt),Q(-hw,out,yt),white,.98);S.quad(Q(-hw*.62,out+.02,y0+.18),Q(hw*.62,out+.02,y0+.18),Q(hw*.62,out+.02,yt-.18),Q(-hw*.62,out+.02,yt-.18),dark,1);
        for(const e of[-hw,hw])S.tri(Q(e,out,y0),Q(e,out,yt),Q(e,0,yt),white,.78);
        S.quad(Q(-hw*1.25,out+.16,yt),Q(hw*1.25,out+.16,yt),Q(hw*1.25,0,yt+.22),Q(-hw*1.25,0,yt+.22),zinc,1.25)}
      /* awnings over some of the shops, and a café's little tables under the red ones */
      if(r<.55&&d<40){const n=Math.max(1,Math.round(len/2.6)),hue=['#a3302c','#a3302c','#2f5a44','#e9dfc6','#27385e'][r*37%5|0],c=C(hue);
        for(let i=0;i<n;i++){if(h2(i,cx*7|0)>.5)continue;const a=(i+.08)/n,b=(i+.92)/n,y=ground+3;S.quad(P(a,0,y),P(b,0,y),P(b,1.15,y-.55),P(a,1.15,y-.55),c,1);S.quad(P(a,1.15,y-.55),P(b,1.15,y-.55),P(b,1.15,y-.8),P(a,1.15,y-.8),c,.85)}}}
    return S.mesh()}
  function closeUp(all){const me=st.real??st.d,L=Math.ceil(R.len/STEP),k0=Math.floor(me/STEP);let built=0;
    for(const[k,list]of near){const e=((k-k0+L*1.5)%L)-L/2|0,show=e>=-1&&e<=2,o=dressed.get(k);
      if(show&&!o&&(all||built<1)){const m=dress(list);group.add(m);dressed.set(k,m);built++}else if(!show&&o){group.remove(o);o.geometry.dispose();dressed.delete(k)}}}

  /* ---- gardens and lawns ---- */
  function lawns(list){const g=new Geo();for(const rings of list){const V2=rings.map(r=>{const a=[];for(let i=0;i<r.length;i+=2)a.push(new T.Vector2(r[i],r[i+1]));return a}),all=V2.flat();
      for(const f of T.ShapeUtils.triangulateShape(V2[0],V2.slice(1))){const p=f.map(i=>all[i]),long=Math.max(p[0].distanceTo(p[1]),p[1].distanceTo(p[2]),p[2].distanceTo(p[0])),n=Math.min(6,Math.ceil(long/24))||1,
        q=(i,j)=>{const u=i/n,v=j/n,x=p[0].x*(1-u-v)+p[1].x*u+p[2].x*v,z=p[0].y*(1-u-v)+p[1].y*u+p[2].y*v;return[x,H(x,z)+.09,z]};
        for(let i=0;i<n;i++)for(let j=0;j<n-i;j++){g.tri(...q(i,j),...q(i+1,j),...q(i,j+1),C('#6f9440'),1);if(i+j<n-1)g.tri(...q(i+1,j),...q(i+1,j+1),...q(i,j+1),C('#688c3c'),1)}}}
    const m=solid(g,false);m.material=mats.lawn;return m}

  /* ---- plane trees: a pale blotched trunk and a broad crown of leaves, some just turning ---- */
  function treeGeo(leaf){const g=new Geo();rod(g,[0,0,0],[.1,4.6,0],.28,'#a9a28c',4,.2);rod(g,[.1,4,0],[.15,7.4,.1],.16,'#958d77',3,.08);
    const t=new T.IcosahedronGeometry(1,0).toNonIndexed().attributes.position.array;
    [[0,8.4,0,3.6],[1.8,7.1,.8,2.5],[-1.7,7.3,-1.1,2.5]].forEach(([x,y,z,r],k)=>{for(let i=0;i<t.length;i+=9){const p=j=>{const w=1+.22*Math.sin((t[i+j]*7+t[i+j+1]*13+t[i+j+2]*5+k)*3);return[x+t[i+j]*r*w,y+t[i+j+1]*r*.8*w,z+t[i+j+2]*r*w]};g.tri(...p(0),...p(3),...p(6),C(leaf[(k+i/9)%leaf.length|0]),.85+.3*((t[i+1]+1)/2))}});
    return solid(g,false).geometry}
  function farTree(leaf){const g=new Geo();rod(g,[0,0,0],[.1,6,0],.28,'#a9a28c',3,.12);const t=new T.IcosahedronGeometry(1,0).toNonIndexed().attributes.position.array;
    for(let i=0;i<t.length;i+=9){const p=j=>[t[i+j]*4.1,8+t[i+j+1]*3.4,t[i+j+2]*4.1];g.tri(...p(0),...p(3),...p(6),C(leaf[(i/9)%leaf.length]),.85+.3*((t[i+1]+1)/2))}
    return solid(g,false).geometry}
  const mx=new T.Matrix4(),qt=new T.Quaternion(),UP=new T.Vector3(0,1,0),sc=new T.Vector3(),ps=new T.Vector3();

  /* ---- a Paris street lamp: a dark green post with a glass lantern; and the green drinking fountain ---- */
  function lamp(g,p){const k='#2f4a3c';rod(g,p,[p[0],p[1]+.7,p[2]],.17,k,6,.1);rod(g,[p[0],p[1]+.7,p[2]],[p[0],p[1]+3.9,p[2]],.07,k,6,.05);box(g,p[0],p[1]+3.9,p[2],.46,.55,.46,p[3],'#f0e9cf');rod(g,[p[0],p[1]+4.45,p[2]],[p[0],p[1]+4.75,p[2]],.38,k,6,.03)}

  const CELL=250;
  function cell(q){const G=new T.Group(),c=q.c;
    if(q.blocks.length)G.add(blocks(q.blocks));if(q.green.length)G.add(lawns(q.green));
    if(q.trees.length){const sets=[[],[]];for(const t of q.trees)sets[(Math.abs(t[0]*7+t[1]*3)|0)%7?0:1].push(t);
      sets.forEach((list,i)=>{if(!list.length)return;const m=new T.InstancedMesh(mats.tree[i],mats.leaf,list.length);m.userData.kind=i;list.forEach(([x,z],j)=>{const h=h2(x|0,z|0),s=.75+h*.45;m.setMatrixAt(j,mx.compose(ps.set(x,H(x,z)-.1,z),qt.setFromAxisAngle(UP,h*TAU),sc.set(s,s,s)))});m.castShadow=true;m.frustumCulled=false;G.add(m)})}
    return G}
  /* beside the way: the pavement, lamps, benches and the booksellers' green boxes on the river side */
  const LEN=200;
  function piece(k){const a=k*LEN,b=Math.min(R.len,a+LEN),g=new Geo(),cast=new Geo(),over=d=>R.paris.over.some(([p,q])=>d>p-6&&d<q+6);
    for(let d=a;d<b-.01;d+=4){const e=Math.min(b,d+4);for(const s of[-1,1]){quad(g,at(d,s*5,.13),at(e,s*5,.13),at(e,s*7.4,.13),at(d,s*7.4,.13),s<0?'#cbbfa4':'#b9b2a4',1);quad(g,at(d,s*5,0),at(e,s*5,0),at(e,s*5,.13),at(d,s*5,.13),'#e0d8c2',1)
        if(over(d)){quad(g,at(d,s*7.4,-1),at(e,s*7.4,-1),at(e,s*7.4,.13),at(d,s*7.4,.13),'#d3c6a6',.85);quad(cast,at(d,s*7.4,.1),at(e,s*7.4,.1),at(e,s*7.4,1.05),at(d,s*7.4,1.05),'#dccfae',.95)}}}
    for(let d=Math.ceil(a/28)*28+6;d<b;d+=28){if(over(d))continue;lamp(cast,at(d,-6.9));lamp(cast,at(d+14,6.9))}
    for(let d=Math.ceil(a/170)*170+60;d<b;d+=170){if(over(d))continue;const p=at(d,6.6),w=p[3];box(g,p[0],p[1]+.4,p[2],.5,.09,2,w,'#3d6b52');box(g,p[0],p[1],p[2],.35,.4,1.7,w,'#2f4a3c')}
    G_:{const p=at(a+90,7),w=p[3];if(k%7!==3||over(a+90))break G_;rod(g,p,[p[0],p[1]+1.1,p[2]],.42,'#2d5a45',8,.3);for(let i=0;i<4;i++){const an=i/4*TAU;rod(g,[p[0]+Math.cos(an)*.26,p[1]+1.1,p[2]+Math.sin(an)*.26],[p[0]+Math.cos(an)*.26,p[1]+2.1,p[2]+Math.sin(an)*.26],.07,'#2d5a45',4)}rod(g,[p[0],p[1]+2.1,p[2]],[p[0],p[1]+2.75,p[2]],.5,'#2d5a45',8,.04)}
    for(let d=Math.ceil(a/7)*7;d<b;d+=7){if(over(d)||!R.paris.books.some(([p,q])=>d>p&&d<q))continue;const p=at(d,-7),w=p[3],open=(d/7|0)%4<3;box(cast,p[0],p[1]+.13,p[2],.25,.8,1.8,w,'#3c4a42');box(cast,p[0],p[1]+.93,p[2],.8,.62,2.3,w,'#2c5e46');
      if(open){box(cast,p[0],p[1]+1.55,p[2],.5,.16,2.35,w,'#24503b');box(cast,p[0]+Math.cos(w)*-.42,p[1]+1.05,p[2]-Math.sin(w)*-.42,.06,.42,1.9,w,['#d9c79a','#b8563f','#5b7fa6'][(d/7|0)%3])}}
    paint_(g,a,b);
    // under the booksellers' boxes, the stone parapet
    for(let d=a;d<b-.01;d+=4){if(over(d)||!R.paris.books.some(([p,q])=>d>p&&d<q))continue;const e=Math.min(b,d+4);quad(g,at(d,-7.35,.13),at(e,-7.35,.13),at(e,-7.35,.95),at(d,-7.35,.95),'#d3c7a9',.92);quad(g,at(d,-7.35,.95),at(e,-7.35,.95),at(e,-7.75,.95),at(d,-7.75,.95),'#e6dcc2',1.05)}
    const m=[solid(g,false),solid(cast,true)];for(const q of m)group.add(q);return m}

  /* ---- boats on the river: long, low, glass-roofed, no names ---- */
  function fleet(){boats=[];const way=[];for(let d=0;d<R.len*.46;d+=60)way.push(at(R.len*.1+d,0));
    for(let i=0;i<4;i++){const g=new Geo();box(g,0,-.4,0,8,1.5,34,0,'#f1f1ec');for(let i=0;i<=6;i++){const a=Math.PI*i/6,b=Math.PI*(i+1)/6;if(i<6)quad(g,[Math.cos(a)*3.4,1.1+Math.sin(a)*2,-13],[Math.cos(b)*3.4,1.1+Math.sin(b)*2,-13],[Math.cos(b)*3.4,1.1+Math.sin(b)*2,11],[Math.cos(a)*3.4,1.1+Math.sin(a)*2,11],i%2?'#9fc3d4':'#88b0c6',1);for(let z=-13;z<=11;z+=4)rod(g,[Math.cos(a)*3.45,1.1+Math.sin(a)*2.05,z],[Math.cos(Math.min(Math.PI,b))*3.45,1.1+Math.sin(Math.min(Math.PI,b))*2.05,z],.07,'#eef0ee',3)}box(g,0,1.1,14,5,1,4,0,'#24405c');const m=solid(g,false);group.add(m);boats.push({m,d:i*R.len/4+500,v:i%2?3.2:-3.2})}}
  /* the water beside a point of the way: step out to the river side until the ground drops */
  function sail(dt){const me=st.real??st.d;for(const b of boats){b.d=(b.d+b.v*dt+R.len)%R.len;if(Math.abs(b.d-me)>900){b.d=(me+(b.v>0?-rr(200,700):rr(200,700))+R.len)%R.len;b.o=null}
      if(b.o==null||Math.abs(b.d-b.od)>25){b.od=b.d;b.o=0;for(const s of[-1,1]){for(let o=12;o<130&&!b.o;o+=4){const p=at(b.d,o*s);if(H(p[0],p[2])<-1){for(const e of[34,24,16]){const q=at(b.d,(o+e)*s);if(H(q[0],q[2])<-1){b.o=(o+e)*s;break}}if(!b.o)b.o=(o+9)*s}}if(b.o)break}}
      b.m.visible=!!b.o;if(!b.o)continue;const p=at(b.d,b.o);b.m.position.set(p[0],-1.5,p[2]);b.m.rotation.y=p[3]+(b.v<0?Math.PI:0)}}

  function clear(){if(group){scene.remove(group);group.traverse(o=>{if(o.geometry)o.geometry.dispose()});group=null}made=null;live=null;tiles=null;near=null;boats=[]}
  function build(){clear();made=R;group=new T.Group();scene.add(group);paint=PARK.paint();
    mats=mats||{leaf:new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),lawn:new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})};
    mats.tree=[treeGeo(['#5f8233','#6c8f38','#79983c','#557a30']),treeGeo(['#a3963b','#b5913a','#86923a','#9c8a34']),farTree(['#5f8233','#6c8f38','#79983c','#557a30']),farTree(['#a3963b','#b5913a','#86923a','#9c8a34'])];
    const P=R.paris,map=new Map(),get=(x,z)=>{const i=Math.floor(x/CELL),j=Math.floor(z/CELL),k=i+','+j;let t=map.get(k);if(!t)map.set(k,t={x:(i+.5)*CELL,z:(j+.5)*CELL,blocks:[],green:[],trees:[],m:null});return t};
    for(const r of P.blocks)get(r[5],r[6]).blocks.push(r);for(const r of P.green)get(r[0][0],r[0][1]).green.push(r);for(let i=0;i<P.trees.length;i+=3)get(P.trees[i],P.trees[i+1]).trees.push([P.trees[i],P.trees[i+1]]);
    tiles=[...map.values()];live=new Map();dressed=new Map();facing();walls();onWater();P.bridges.forEach(bridge);carousel();{const[x,z]=P.marks.tower,far=b=>Math.hypot((b[2]+b[4])/2-x,(b[3]+b[5])/2-z);horsemen(P.bridges.reduce((a,b)=>far(b)<far(a)?b:a))}tower();palace();fountain();landmarks();fleet()}
  function reach(all){const x=cam.position.x,z=cam.position.z;let built=0;
    for(let k=0;k*LEN<R.len;k++){const d=Math.min(R.len,k*LEN+LEN/2),r=Math.hypot(samp(R.x,d)-x,samp(R.z,d)-z),q=live.get(k);
      if(!q&&r<480&&(all||built<1)){live.set(k,piece(k));built++}else if(q&&r>700){for(const m of q){group.remove(m);m.geometry.dispose()}live.delete(k)}}
    for(const t of tiles){const d=Math.hypot(t.x-x,t.z-z);if(!t.m&&d<740&&(all||built<2)){t.m=cell(t);group.add(t.m);built++}else if(t.m&&d>940){group.remove(t.m);t.m.traverse(o=>{if(o.geometry&&!mats.tree.includes(o.geometry)&&!o.isInstancedMesh)o.geometry.dispose()});t.m=null}if(t.m)for(const o of t.m.children)if(o.isInstancedMesh){o.castShadow=d<190;o.geometry=mats.tree[o.userData.kind+(d<250?0:2)]}}closeUp(all)}
  const LOW=C('#d6e6f3'),TOP=C('#4a8ad2'),GLOW=C('#fff1cf'),SUNC=C('#fff0d8'),FOG=C('#c9dcec');
  function air(){lowSun();const u=sky.material.uniforms;u.a.value.copy(TOP);u.b.value.copy(LOW);u.s.value.copy(SUN);u.g.value.copy(GLOW);u.fl.value.copy(LOW);u.fo.value=0;scene.fog.color.copy(FOG);scene.fog.near=150;scene.fog.far=9000;sun.color.copy(SUNC)}
  function step(dt){if(!on()){if(group)clear();return}const first=made!==R;if(first)build();air();sail(dt||0);reach(first)}
  return{step,sun:lowSun,season,on}})();
