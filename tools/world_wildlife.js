/* ---------- Animals of the Gatineau hills: a rare surprise on the Champlain climb, never a regular sight.
   Deer, a fox, squirrels and now and then a few wolves between the trees. ---------- */
const WILD=(()=>{
  const {rr}=LOOK.kit,M3=RIDER.Mesh3;let live=[],wait=rr(100,320),last='';
  const SPEC={ // sizes in metres
    buck:{H:1.02,L:1.34,r:.215,leg:.028,c:['#97623a','#7c6750'],belly:'#d9c9b1',neck:[.43,.33],head:[.075,.085,.15],ear:.13,tail:'deer',antler:1,hoof:'#2a211b'},
    doe:{H:.92,L:1.2,r:.185,leg:.024,c:['#a56f45','#86705a'],belly:'#dccdb6',neck:[.38,.28],head:[.066,.075,.135],ear:.14,tail:'deer',hoof:'#2a211b'},
    elk:{H:1.38,L:1.86,r:.3,leg:.038,c:['#a07a52','#8d7050'],belly:'#7a5a3c',neck:[.52,.42],head:[.09,.1,.2],ear:.17,tail:'stub',mane:'#4f3524',hoof:'#211a16'},
    bull:{H:1.5,L:2,r:.34,leg:.042,c:['#a07a52','#8d7050'],belly:'#7a5a3c',neck:[.56,.46],head:[.1,.11,.21],ear:.17,tail:'stub',mane:'#432d1f',antler:2.3,hoof:'#211a16'},
    bear:{H:.86,L:1.3,r:.33,leg:.085,c:['#1d1916','#1d1916'],belly:'#1d1916',neck:[.12,.26],head:[.15,.14,.15],ear:.085,tail:'stub',snout:.17},
    ram:{H:.98,L:1.25,r:.25,leg:.034,c:['#8a6a4c','#7a6552'],belly:'#e4dccb',neck:[.26,.28],head:[.085,.1,.15],ear:.08,tail:'stub',mane:'#7d5f44',horn:1,hoof:'#211a16'},
    ewe:{H:.84,L:1.1,r:.21,leg:.03,c:['#96785a','#857060'],belly:'#e4dccb',neck:[.26,.27],head:[.07,.085,.14],ear:.08,tail:'stub',mane:'#8c6f52',horn:.35,hoof:'#211a16'},
    fox:{H:.4,L:.62,r:.095,leg:.017,c:['#c65f22','#c0642c'],belly:'#efe6d8',neck:[.09,.15],head:[.062,.055,.07],ear:.075,tail:'brush',sock:'#241c18',snout:.075},
    wolf:{H:.8,L:1.12,r:.165,leg:.033,c:['#8b8479','#96918a'],belly:'#cfc8ba',neck:[.16,.26],head:[.095,.09,.11],ear:.09,tail:'brush',back:'#4c4842',snout:.12},
    squirrel:{H:.12,L:.23,r:.052,leg:.012,c:['#5f5a54','#5f5a54'],belly:'#cfc8bc',neck:[.035,.05],head:[.036,.034,.045],ear:.03,tail:'plume'}};
  function make(kind,col,own){const s=own||SPEC[kind],c=col||s.c[P===S.summer?0:1],g=new T.Group(),B=new M3(),h=s.H,l=s.L/2,r=s.r,y=h-r*.75,back=s.back||c;
    // body: rump, belly, chest; a lighter underside
    B.loft([[[0,y+.0,-l],r*.45,r*.5,c],[[0,y+r*.05,-l*.82],r*.86,r*.95,c],[[0,y,-l*.4],r*.95,r*1.02,c],[[0,y-r*.05,l*.1],r*.92,r*1.03,c],[[0,y,l*.55],r*.9,r*1.12,c],[[0,y+r*.12,l*.86],r*.6,r*.8,c],[[0,y+r*.2,l*1.0],r*.3,r*.4,c]],14);if(s.back)B.loft([[[0,y+r*.5,-l*.8],r*.3,r*.3,back],[[0,y+r*.5,-l*.3],r*.62,r*.6,back],[[0,y+r*.5,l*.3],r*.64,r*.66,back],[[0,y+r*.6,l*.72],r*.3,r*.34,back]],10);
    B.loft([[[0,y-r*.42,-l*.6],r*.55,r*.55,s.belly],[[0,y-r*.5,0],r*.68,r*.62,s.belly],[[0,y-r*.45,l*.62],r*.5,r*.6,s.belly]],10);
    if(s.tail==='deer'){B.loft([[[0,y+r*.55,-l*.98],.035,.03,c],[[0,y+r*.1,-l-.09],.055,.03,c],[[0,y-r*.55,-l-.08],.02,.015,c]],8);B.loft([[[0,y+r*.35,-l*.99],.04,.02,'#f4f1ea'],[[0,y-r*.5,-l-.03],.035,.02,'#f4f1ea']],8)}
    else if(s.tail==='stub'){if(s.mane)B.loft([[[0,y+r*.25,-l*.93],r*.5,r*.6,'#dcc7a0'],[[0,y+r*.1,-l*1.02],r*.42,r*.55,'#dcc7a0'],[[0,y,-l*1.05],r*.1,r*.1,'#dcc7a0']],10)}
    else if(s.tail==='brush')B.loft([[[0,y+r*.3,-l*.95],r*.28,r*.28,c],[[0,y-r*.1,-l-h*.28],r*.55,r*.55,c],[[0,y-r*.7,-l-h*.62],r*.6,r*.6,c],[[0,y-r*1.05,-l-h*.85],r*.36,r*.36,kind==='fox'?'#f2ece0':back],[[0,y-r*1.2,-l-h*.98],r*.08,r*.08,back]],10);
    else if(s.tail!=='none')B.loft([[[0,y,-l*.95],.02,.02,c],[[0,y+.02,-l-.045],.033,.036,c],[[0,y+.07,-l-.08],.044,.048,c],[[0,y+.12,-l-.09],.05,.05,c],[[0,y+.17,-l-.08],.05,.05,c],[[0,y+.21,-l-.052],.045,.045,c],[[0,y+.235,-l-.01],.034,.034,c],[[0,y+.235,-l+.03],.012,.012,c]],10);
    g.add(B.mesh());
    // neck and head turn together
    const N=new T.Group(),H=new M3(),[ny,nz]=s.neck,hd=s.head,q=[0,ny,nz];N.position.set(0,y+r*.2,l*.72);
    H.loft([[[0,-r*.35,-r*.3],r*.6,r*.82,s.mane||c],[[0,ny*.45,nz*.4],r*.42,r*.5,s.mane||c],[[0,ny*.92,nz*.86],hd[0]*.85,hd[1]*.9,c]],12);H.ball(q,hd,c,[.25,0]);
    const sn=s.snout||hd[2]*.95,sy=ny-hd[1]*.45;H.loft([[[0,sy+hd[1]*.2,nz+hd[2]*.45],hd[0]*.66,hd[1]*.62,c],[[0,sy-hd[1]*.12,nz+hd[2]*.6+sn*.75],hd[0]*.42,hd[1]*.4,s.belly],[[0,sy-hd[1]*.16,nz+hd[2]*.6+sn],hd[0]*.3,hd[1]*.28,'#1c1816']],10).ball([0,sy-hd[1]*.12,nz+hd[2]*.6+sn],[hd[0]*.34,hd[1]*.32,hd[0]*.3],'#1c1816');
    for(const e of[-1,1]){H.loft([[[e*hd[0]*.55,ny+hd[1]*.62,nz-hd[2]*.35],s.ear*.26,s.ear*.13,c],[[e*(hd[0]*.75+s.ear*(s.tail==='deer'?.5:.12)),ny+hd[1]*.75+s.ear*.6,nz-hd[2]*.42],s.ear*.27,s.ear*.1,c],[[e*(hd[0]*.8+s.ear*(s.tail==='deer'?.8:.16)),ny+hd[1]*.8+s.ear,nz-hd[2]*.45],s.ear*.04,s.ear*.03,s.sock||c]],8);H.ball([e*hd[0]*.8,ny+hd[1]*.22,nz+hd[2]*.42],[hd[0]*.16,hd[0]*.18,hd[0]*.16],'#15110f')}
    if(s.antler)for(const e of[-1,1]){const w=s.antler,a='#c9b48c',P=[[e*.035,ny+.075,nz-.05],[e*.12*w,ny+.2*w,nz-.12*w],[e*.2*w,ny+.34*w,nz-.16*w],[e*.2*w,ny+.47*w,nz-.1*w]];H.path(P,.013,a);for(const[i,d]of[[1,[0,.13,.07]],[2,[e*.03,.16,-.02]],[2,[-e*.05,.13,.1]]])H.rod(P[i],P[i].map((v,k)=>v+d[k]),.011,a,.004)}
    if(s.horn)for(const e of[-1,1]){const r=.05+.09*s.horn,P=[];for(let k=0;k<=(s.horn>.5?7:3);k++){const f=.6+k*.72;P.push([e*(hd[0]*.5+.03+k*.012),ny+hd[1]*.55+r*Math.sin(f+.9)-r*.5,nz-.03+r*Math.cos(f+.9)-r*.4])}for(let k=0;k+1<P.length;k++)H.rod(P[k],P[k+1],.046*(s.horn>.5?1:.55)*(1-k*.1),'#b39a72',.046*(s.horn>.5?1:.55)*(.9-k*.1))}
    N.add(H.mesh());g.add(N);
    // legs: an upper and a lower part
    const top=y-r*.25,leg=[];for(const[x,z,f]of[[-1,1,1],[1,1,1],[-1,-1,0],[1,-1,0]]){const A=new T.Group(),K=new T.Group(),u=top*.5,U=new M3(),D=new M3(),w=s.leg;A.position.set(x*r*.55,top,z*l*(f?.62:.72));
      U.loft([[[0,r*.3,0],w*(f?2.4:3.4),w*(f?3:4.4),c],[[0,-u*.45,0],w*1.7,w*2.1,c],[[0,-u,0],w,w*1.15,c]],9);D.loft([[[0,.01,0],w,w*1.15,s.sock||c],[[0,-u*.85,0],w*.75,w*.8,s.sock||c],[[0,-u*.93,.01],w*1.05,w*1.3,s.hoof||s.sock||c],[[0,-u,.015],w*1.05,w*1.4,s.hoof||s.sock||c]],8);
      K.position.y=-u;K.add(D.mesh());A.add(U.mesh(),K);g.add(A);leg.push({A,K,f,x})}
    const pose=(t,run,down,look)=>{ // t: stride, run: 0 standing, .5 walking, 1 bounding
      leg.forEach((q,i)=>{const ph=run>.7?(q.f?0:2.4)+q.x*.35:[0,3.14,3.14,0][i],a=Math.sin(t+ph)*(run>.7?.85:.42)*Math.min(1,run*2);q.A.rotation.x=a;q.K.rotation.x=(q.f?1:-1)*0+Math.max(0,Math.cos(t+ph))*(run>.7?1.15:.6)*Math.min(1,run*2)*(q.f?1:1)});
      g.children[0].rotation.x=run>.7?Math.sin(t+1)*.09:0;N.rotation.set(mix(run>.7?.35:0,kind==='squirrel'?.7:1.75,down),look||0,0,'YXZ');return run>.7?Math.max(0,Math.sin(t+.9))*h*.32:0};
    pose(0,0,0);return{g,pose}}
  const at=(d,o)=>{const a=clamp(d-3,0,R.len),b=clamp(d+3,0,R.len),x=samp(R.x,b)-samp(R.x,a),z=samp(R.z,b)-samp(R.z,a),l=Math.hypot(x,z)||1;return[samp(R.x,d)-z/l*o,samp(R.z,d)+x/l*o,Math.atan2(x,z)]};
  const level=(x,z,d)=>{const l=land(x,z);return l.d<4.6?samp(R.y,d)+.01:ground(x,z)-.02};
  /* open ground beside the road: not a lookout, a building, a lake or another road */
  function clear1(d,o){if(d<60||d>R.len-60)return false;for(const s of[.6,1,1.8]){const p=at(d,o*s);if(PLACES.keep(p[0],p[1])||Math.abs(o*s)>8&&nearRoad(p[0],p[1],1)||useMap&&near(MAP.wd,p[0],p[1])<1.2)return false;const y=ground(p[0],p[1])-samp(R.y,d);if(y>5||y<-5)return false}const p=at(d,o),i0=Math.floor(p[0]/CH),j0=Math.floor(p[1]/CH);for(let i=i0-1;i<=i0+1;i++)for(let j=j0-1;j<=j0+1;j++){const c=MAP.ch&&MAP.ch.get(i+','+j);if(c)for(const b of c.build)if(Math.hypot(b.m[0]-p[0],b.m[1]-p[1])<22)return false}return true}
  function add(kind,d,o,act,col){const a=make(kind,col),k=rr(.93,1.07)*(kind==='squirrel'?1.35:1);a.g.scale.setScalar(k);scene.add(a.g);const q={...a,kind,d,o,act,t:rr(0,6),v:0,yaw:rr(-3,3),want:null,down:act==='graze'?1:0,look:0,s:Math.sign(o),mode:'calm',pause:0};live.push(q);place1(q,0);return q}
  function drop(q){scene.remove(q.g);q.g.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})}
  function clear(){live.forEach(drop);live=[]}
  function start(kind){const me=st.real??st.d,ahead=kind==='squirrel'?55:kind==='fox'?95:125;for(let i=0;i<14;i++){const d=me+ahead+rr(0,60),s=rr(0,1)<.5?-1:1,o=s*(kind==='wolf'?rr(10.5,14):kind==='squirrel'?5.6:kind==='fox'?6.4:rr(7,9.5));if(!clear1(d,o))continue;
      if(kind==='deer'){const n=1+(rr(0,1)<.6)+(rr(0,1)<.25),cross=rr(0,1)<.35;for(let k=0;k<n;k++)add(k===0&&rr(0,1)<.5?'buck':'doe',d+k*rr(2.5,4.5),o+s*rr(0,2.5),k===0&&cross?'cross':'graze')}
      else if(kind==='elk'){const n=2+(rr(0,3)|0);for(let k=0;k<n;k++)add(k===0&&rr(0,1)<.5?'bull':'elk',d+k*rr(3,6),o+s*rr(1,4),'graze')}
      else if(kind==='bear')add('bear',d,s*rr(10.5,13),'cross');
      else if(kind==='sheep'){const n=3+(rr(0,3)|0);for(let k=0;k<n;k++)add(k===0||rr(0,1)<.2?'ram':'ewe',d+k*rr(2,4),s*rr(5.8,9.5),'graze')}
      else if(kind==='wolf'){const n=2+(rr(0,1)<.5);for(let k=0;k<n;k++)add('wolf',d+k*rr(3,6),o+s*rr(0,4),k===1?'stand':'prowl')}
      else if(kind==='fox')add('fox',d,o,rr(0,1)<.5?'cross':'trot');
      else{const c=R.rocky?'#a5834f':['#5f5a54','#1d1b1a','#9a4f25'][rr(0,3)|0];add('squirrel',d,o,'dash',c);if(rr(0,1)<.3)add('squirrel',d+rr(1.5,3),o+s*.8,'dash',c)}
      last=kind;return true}return false}
  function place1(q,dt){const p=at(q.d,q.o),hop=q.pose(q.t,q.run||0,q.down,q.look);q.g.position.set(p[0],level(p[0],p[1],q.d)+hop,p[1]);q.g.rotation.y=p[2]+q.yaw}
  /* yaw is measured from the direction of the road: 0 along it, plus and minus a quarter turn across it */
  const turn=(q,w,k)=>{let e=w-q.yaw;e-=Math.round(e/6.28319)*6.28319;q.yaw+=e*Math.min(1,k)};
  /* once a ride in the mountains, at a place that nobody can know: a black bear runs across the road in front of the rider */
  let plan=null;
  function bear(me){const t=st.t||0;if(!plan||plan.R!==R||t<plan.t-5)plan={R,me,left:Math.min(rr(2000,16000),Math.max(300,(R.len-me)*rr(.15,.8))),done:false};
    const go=me-plan.me;plan.me=me;plan.t=t;if(go>0&&go<200)plan.left-=go;if(!plan.done&&plan.left<0&&st.v>2&&!live.length&&!ROCKIES.near(me+150,90)&&!TOUR.near(me)&&start('bear'))plan.done=true}
  function step(dt){if(pick!=='champlain'&&!R?.rocky||!R||!useMap){if(live.length)clear();return}if(!dt)return;dt=Math.min(dt,.1);const me=st.real??st.d;
    if(st.v>1&&!live.length&&(wait-=dt)<0){const x=rr(0,1),k=R.rocky?x<.28?'squirrel':x<.6?'elk':x<.84?'sheep':'deer':x<.4?'squirrel':x<.62?'fox':x<.9?'deer':'wolf';wait=k!==last&&start(k)?R.rocky?rr(240,540):rr(330,780):6}
    if(R.rocky&&!PRACTICE)bear(me);
    for(const q of live){const gap=q.d-me,out=q.s*-Math.PI/2; // out: straight away from the road on its own side
      let v=0,run=0,down=q.act==='graze'?1:0,look=0,go=null;
      if(q.act==='graze'||q.act==='cross'){if(gap<62){down=0;look=clamp(-q.s*.9,-.9,.9)}else look=0;if(q.act==='graze'&&gap<27&&!'elk bull ram ewe'.includes(q.kind))q.mode='flee';if(q.act==='cross'&&gap<(q.kind==='bear'?clamp(st.v*4.2,30,62):48)&&q.mode==='calm')q.mode='over'}
      if(q.act==='trot'){go=0;v=2.4;run=.5;if(gap<30)q.mode='flee'}
      if(q.kind==='fox'&&q.act==='cross'&&gap>=48)down=0;
      if(q.act==='dash'&&gap<30&&q.mode==='calm')q.mode='over';
      if(q.act==='prowl'){go=0;v=.9;run=.4;look=-q.s*1.1}if(q.act==='stand'){look=clamp(-q.s*1.2,-1.2,1.2);go=0}
      if((q.act==='prowl'||q.act==='stand')&&gap<16)q.mode='slip';
      if(q.mode==='flee'){go=out;v=q.kind==='fox'?6:8.5;run=1;look=0;down=0}
      if(q.mode==='slip'){go=out;v=1.6;run=.5;look=0}
      if(q.mode==='over'){go=-out;v=q.kind==='bear'?8:q.kind==='squirrel'?4.6:q.kind==='fox'?5:7.5;run=1;look=0;down=0;if(q.kind==='squirrel'&&!q.paused&&q.o*q.s<1&&q.pause<.55){q.pause+=dt;v=0;run=0;if(q.pause>=.55)q.paused=1}if(q.o*q.s<-6)q.far=1}
      if(go!==null)turn(q,go,dt*(q.kind==='squirrel'?14:7));else if(q.act==='graze'&&q.mode==='calm')turn(q,q.home??(q.home=q.yaw),dt);
      q.v+=(v-q.v)*Math.min(1,dt*(q.kind==='squirrel'?14:5));q.run=(q.run||0)+(run-(q.run||0))*Math.min(1,dt*6);q.down+=(down-q.down)*Math.min(1,dt*4);q.look+=(look-q.look)*Math.min(1,dt*3);
      const stride=q.kind==='squirrel'?.42:q.kind==='fox'?1.1:q.kind==='wolf'?1.5:run>.7?3.4:1.5;q.t+=q.v*dt/stride*6.2832;q.d+=Math.cos(q.yaw)*q.v*dt;q.o-=Math.sin(q.yaw)*q.v*dt;
      place1(q,dt);q.gone=gap<-45||Math.abs(q.o)>48||q.d<5||q.d>R.len-5}
    for(const q of live)if(q.gone)drop(q);live=live.filter(q=>!q.gone)}
  return{make,step,clear,start,plan:()=>plan,get live(){return live}};
})();
const SEASONS=S;
