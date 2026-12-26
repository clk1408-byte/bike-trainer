/* ---------- Running only: a flat 400 m track in the Panathenaic Stadium in Athens. A marble horseshoe, open at one end, the Acropolis beyond it,
   a few other runners practising (Options, "Other runners") and your laps with their times. Drawn here from scratch, not to survey: the track is 400 m
   because that is what was asked for. Nothing makes a background sound ---------- */
const STADIUM=(()=>{
  const RAD=18,LEN=400,S0=(LEN-2*Math.PI*RAD)/2,H=S0/2,LANE=1.22,OUT=RAD+6*LANE; // the line you are measured on is the inner edge
  /* place and heading "s" metres round, "o" metres out from the inner edge; anticlockwise, as on every track */
  function at(s,o){s=(s%LEN+LEN)%LEN;const r=RAD+o,arc=Math.PI*RAD;
    if(s<S0)return[-H+s,r,Math.PI/2];s-=S0;if(s<arc){const a=s/RAD;return[H+r*Math.sin(a),r*Math.cos(a),Math.PI/2+a]}s-=arc;
    if(s<S0)return[H-s,-r,-Math.PI/2];const a=(s-S0)/RAD;return[-H-r*Math.sin(a),-r*Math.cos(a),-Math.PI/2+a]}
  const src=()=>{const pts=[];for(let i=0;i<=800;i++){const p=at(i===800?LEN-1e-6:i*LEN/800,0);pts.push([p[0],p[1],0])}pts.push([pts[800][0]+1,pts[800][1],0]); // a metre more, so the last 5 m step is kept
    return{name:'Panathenaic Stadium, Athens',stadium:1,ring:1,flat:true,pts}};

  /* lines at one distance "r" from the middle of the field: up one straight, round, and back; "shut" closes the other end too */
  const path=(r,shut,x0)=>{const l=[];for(let i=0;i<=12;i++)l.push([x0+(H-x0)*i/12,r]);for(let i=1;i<=24;i++){const a=i/24*Math.PI;l.push([H+r*Math.sin(a),r*Math.cos(a)])}
    for(let i=1;i<=12;i++)l.push([H-(H-x0)*i/12,-r]);if(shut)for(let i=1;i<=24;i++){const a=i/24*Math.PI;l.push([x0-r*Math.sin(a),-r*Math.cos(a)])}return l};
  function ring(g,r0,y0,r1,y1,c,shut,x0=-H,k){const a=path(r0,shut,x0),b=path(r1,shut,x0);for(let i=0;i<a.length-1;i++)g.quad([a[i][0],y0,a[i][1]],[a[i+1][0],y0,a[i+1][1]],[b[i+1][0],y1,b[i+1][1]],[b[i][0],y1,b[i][1]],c,k?k(i):1)}
  const slab=(g,x,y,z,w,h,d,c)=>{const a=x-w/2,b=x+w/2,e=z-d/2,f=z+d/2,t=y+h;g.quad([a,y,e],[b,y,e],[b,t,e],[a,t,e],c,.9);g.quad([a,y,f],[b,y,f],[b,t,f],[a,t,f],c,.95);g.quad([a,y,e],[a,y,f],[a,t,f],[a,t,e],c,.85);g.quad([b,y,e],[b,y,f],[b,t,f],[b,t,e],c);g.quad([a,t,e],[b,t,e],[b,t,f],[a,t,f],c,1.05)};
  function build(){const G=new T.Group(),g=new Geo(),l=new Geo(),marble=C('#e9e5da'),shade=C('#cbc6b8'),grass=C('#5f8f43'),track=C('#8d4a3c'),white=C('#f4f2ec'),earth=C('#a89a78');
    for(let i=-8;i<8;i++)for(let j=-8;j<8;j++)g.quad([i*200,-.12,j*200],[i*200+200,-.12,j*200],[i*200+200,-.12,j*200+200],[i*200,-.12,j*200+200],earth,.94+.1*h2(i,j));
    ring(g,0,-.03,RAD-.5,-.03,grass,true,-H,i=>i&1?1:.93);ring(g,RAD-.5,0,RAD,0,white,true);ring(g,RAD,0,OUT,0,track,true);ring(g,OUT,0,OUT+.5,0,white,true);ring(g,OUT+.5,-.02,29,-.02,shade,true);
    for(let i=0;i<=6;i++)ring(l,RAD+i*LANE-.03,.012,RAD+i*LANE+.03,.012,white,true);
    for(let i=0;i<6;i++){const a=RAD+i*LANE,b=a+LANE;l.quad([-H-.1,.014,a],[-H+.1,.014,a],[-H+.1,.014,b],[-H-.1,.014,b],white);
      const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle='#f4f2ec';x.font='800 52px system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(i+1,32,34);
      const n=new T.Mesh(new T.PlaneGeometry(.9,.9),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));n.rotation.set(-Math.PI/2,0,-Math.PI/2);n.position.set(-H+1.2,.02,a+LANE/2);G.add(n)}
    /* the marble seats: a wall, then 22 rows, with a stair every so often and a walk half way up */
    const X0=-H-14;ring(g,29,0,29,1.5,marble,false,X0);let r=29,y=1.5;
    for(let n=0;n<22;n++){const walk=n===11?2.4:.8,stair=i=>i%4===2?.8:1;ring(g,r,y,r+walk,y,marble,false,X0,stair);r+=walk;ring(g,r,y,r,y+.45,shade,false,X0,stair);y+=.45}
    ring(g,r,y,r+2.5,y,marble,false,X0);ring(g,r+2.5,y,r+2.5,0,shade,false,X0);
    for(const s of[-1,1])for(let n=0,r2=29,y2=1.5;n<22;n++){const w=n===11?2.4:.8;g.quad([X0,0,s*r2],[X0,0,s*(r2+w)],[X0,y2,s*(r2+w)],[X0,y2,s*r2],shade,.92);r2+=w;y2+=.45}
    /* trees round the top, two marble posts on the field, a columned gateway and flags at the open end */
    const tree=shape([[cone(1.5,7,4.2,7),0],[cyl(.2,.25,1.4,0,.7,0,5),1]]);for(const[x,z]of path(r+8,false,X0))for(let k=0;k<3;k++){const n=h2(x*7+k,z*5);g.stamp(tree,x+(n-.5)*9+(x>H?k*2:k*4),0,z+(h2(z*3,x+k)-.5)*7+Math.sign(z)*k*3,.8+n,.7+n*.9,n*6,[C(n<.6?'#34583a':'#557a44'),C('#6b4a30')])}
    for(const x of[H-6,-H+6])for(const z of[-3,3]){slab(g,x,0,z,.5,1.5,.5,marble);slab(g,x,1.5,z,.55,.5,.55,shade)}
    const col=shape([[cyl(.55,.65,7,0,3.5,0,10),0]]);for(const z of[-16,-11,-6,6,11,16]){g.stamp(col,-H-46,0,z,1,1,0,[marble]);slab(g,-H-46,7,z,1.6,.5,1.6,marble)}
    for(const z of[-11,11])slab(g,-H-46,7.5,z,1.8,1,11.8,marble);
    for(const z of[-34,-24,24,34]){slab(g,-H-30,0,z,.14,11,.14,C('#8b9296'));for(let k=0;k<9;k++)slab(g,-H-30,8+k*.3,z+1.6,.05,.3,3,C(k&1?'#f4f2ec':'#2f66b0'));slab(g,-H-30.04,9.2,z+.65,.05,1.5,1.1,C('#2f66b0'));slab(g,-H-30.08,9.2,z+.65,.05,1.5,.26,white);slab(g,-H-30.08,9.82,z+.65,.05,.26,1.1,white)}
    /* the Acropolis, far off past the open end */
    {const cx=-600,cz=-75,rock=C('#a9987c'),top=30;const side=(r0,y0,r1,y1,c)=>{for(let i=0;i<18;i++){const P2=(k,r,y)=>{const a=k/18*6.28318,w=.85+.3*h2(k%18,4);return[cx+Math.cos(a)*r*w*1.6,y,cz+Math.sin(a)*r*w]};g.quad(P2(i,r0,y0),P2(i+1,r0,y0),P2(i+1,r1,y1),P2(i,r1,y1),c,.85+.25*h2(i,r0))}};
      side(170,0,100,14,C('#6d7f4a'));side(100,14,66,top,rock);side(66,top,0,top,C('#b9aa8c'));const stone=C('#efe3c6');slab(g,cx,top,cz,62,2,30,stone);
      for(let i=0;i<=8;i++)for(const s of[-1,1])g.stamp(col,cx-26+i*6.5,top+2,cz+s*12,2,1.7,0,[stone]);for(const s of[-1,1])g.stamp(col,cx+s*26,top+2,cz,2,1.7,0,[stone]);slab(g,cx,top+14,cz,58,3,28,stone);
      for(const s of[-1,1])g.tri(cx+s*29,top+17,cz-14,cx+s*29,top+17,cz+14,cx+s*29,top+22,cz,stone,.95);for(const s of[-1,1])g.quad([cx-29,top+17,cz+s*14],[cx+29,top+17,cz+s*14],[cx+29,top+22,cz],[cx-29,top+22,cz],stone,.9)}
    const m=g.mesh(false),lines=l.mesh(false);lines.material=lineMat;lines.renderOrder=1;G.add(m,lines);return G}

  /* the others: one in lane 1 and in each of lanes 3 to 6, so lane 2 is yours alone */
  const OTHERS=[[1,3.9,40],[3,3.2,120],[4,2.7,215],[5,3.5,300],[6,2.4,365],[3,3.0,330]];
  let group=null,runners=null,others=store.get('others')!==false;const but=document.createElement('button');but.id='others';but.hidden=true;
  const paint=()=>{but.textContent='Other runners: '+(others?'on':'off');but.setAttribute('aria-pressed',others)};paint();but.onclick=()=>{others=!others;store.set('others',others);paint();if(runners)runners.visible=others};
  function people(){const{walker,mat,shade}=WEEKEND.kit,geo=walker(1,{run:1}).geo(),n=OTHERS.length,P4=new Float32Array(n*4),A=new T.InstancedBufferAttribute(new Float32Array(n*4),4);
    OTHERS.forEach((q,i)=>P4.set([[5,2,8,3,1,9][i],[0,15,1,0,0,15][i],16+i%4,20+i%4],i*4));A.setUsage(T.DynamicDrawUsage);geo.setAttribute('iPal',new T.InstancedBufferAttribute(P4,4));geo.setAttribute('iRun',A);
    const m=new T.InstancedMesh(geo,mat,n);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.castShadow=true;m.customDepthMaterial=shade;m.userData.t=OTHERS.map(q=>q[2]);m.visible=others;return m}
  const M=new T.Matrix4(),Qn=new T.Quaternion(),Y=new T.Vector3(0,1,0),one=new T.Vector3(1,1,1),pos=new T.Vector3();
  function move(dt){const s=runners.userData.t,A=runners.geometry.attributes.iRun;OTHERS.forEach(([lane,v],i)=>{s[i]=(s[i]+v*dt*(1+(lane-1)*.02))%LEN;const p=at(s[i],(lane-.5)*LANE);
      runners.setMatrixAt(i,M.compose(pos.set(p[0],0,p[1]),Qn.setFromAxisAngle(Y,p[2]),one));A.setX(i,(A.getX(i)+dt*(v*2.05+2.8))%6.28318)});runners.instanceMatrix.needsUpdate=A.needsUpdate=true}
  function step(dt){const on=!!(R&&R.stadium);but.hidden=!on;if(!on){if(group){scene.remove(group);group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&o.material.map){o.material.map.dispose();o.material.dispose()}});group=runners=null}return}
    if(!group){group=build();runners=people();group.add(runners);scene.add(group);move(0)}if(others)move(Math.min(dt||0,.1))}

  /* laps: counted by the ride itself (it starts the route again every 400 m); here they get their times, and each visit is remembered */
  const box=document.createElement('div');box.id='laps';box.hidden=true;box.setAttribute('role','status');box.innerHTML='<b></b><span></span>';document.body.append(box);
  const css=document.createElement('style');css.textContent='#laps{position:fixed;left:12px;top:112px;padding:10px 14px;border-radius:12px;background:rgba(16,24,32,.82);color:#fff;font-size:15px;line-height:1.4;pointer-events:none;white-space:pre-line;z-index:3}#laps b{display:block;font-size:22px}';document.head.append(css);
  const clock=t=>(t/60|0)+':'+String(t%60).padStart(2,'0'),km=m=>(m/1000).toFixed(2)+' km';let run=null;
  const visits=()=>store.get('track')||[];
  /* called with the app's numbers, four times a second */
  function update(a){const here=!!(R&&R.stadium),on=here&&a.riding&&a.run&&a.lap!==undefined;
    if(on){if(!run)run={base:(a.time||0)<10?a.lap:0,lap:a.lap,from:(a.time||0)<10?0:null,last:0,best:0};
      if(a.lap>run.lap){if(run.from!==null){run.last=a.time-run.from;if(!run.best||run.last<run.best)run.best=run.last}run.from=a.time;run.lap=a.lap}
      run.laps=a.lap-run.base;run.m=run.laps*LEN+(a.d||0)}
    else if(run&&!a.riding){if(run.m>50)store.set('track',[{at:Date.now(),laps:run.laps,m:Math.round(run.m),best:run.best},...visits()].slice(0,50));run=null}
    box.hidden=!here;if(!here)return;const b=box.firstChild,s=box.lastChild;let h,t;
    if(on){h='Lap '+(run.laps+1);t=(run.from===null?'':'This lap '+clock(Math.max(0,a.time-run.from))+'\n')+(run.last?'Last '+clock(run.last)+', best '+clock(run.best)+'\n':'')+km(run.m)+' on the track'}
    else{const v=visits().slice(0,3);h='400 m track';t=v.length?v.map(q=>new Date(q.at).toLocaleDateString([],{day:'numeric',month:'short'})+': '+q.laps+' laps, '+km(q.m)).join('\n'):'Your laps are counted here'}
    if(b.textContent!==h)b.textContent=h;if(s.textContent!==t)s.textContent=t}
  return{src,at,step,update,but,len:LEN};
})();
