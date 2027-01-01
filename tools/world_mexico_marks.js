/* ---------- Mexico City: the other monuments and sights along the ride, drawn by hand at their mapped places. No company names or logos. ---------- */
const MEXMARKS=(()=>{
  const TAU=6.28318;
  function build(K){const{Geo,box,rod,ball,quad,solid,keep,H,rr,any,at,centre,nearD,figure}=K,M=R.mex.marks,moving=[];K.moving=moving;
    const toRoad=(x,z)=>{const p=at(nearD(x,z),0);return Math.atan2(p[0]-x,p[2]-z)};
    /* one monument: its own mesh, seen from r metres */
    const site=(k,r,fn)=>{const[x,z]=M[k],y=Math.max(H(x,z),H(x-18,z),H(x+18,z),H(x,z-18),H(x,z+18)),g=new Geo(),yaw=toRoad(x,z),c=Math.cos(yaw),s=Math.sin(yaw),P=(u,v,e=0)=>[x+u*c+e*s,y+v,z-u*s+e*c];
      const disc=(rad,h0,h1,col,n=24,r2=rad)=>{rod(g,[x,y+h0,z],[x,y+h1,z],rad,col,n,r2);for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU;g.tri(x,y+h1,z,x+Math.cos(a)*r2,y+h1,z+Math.sin(a)*r2,x+Math.cos(b)*r2,y+h1,z+Math.sin(b)*r2,C(col),1)}};
      const bx=(u,v,e,w,h,d,col,turn=0)=>{const p=P(u,v,e);box(g,p[0],p[1],p[2],w,h,d,yaw+turn,col)};
      fn({g,x,y,z,yaw,P,disc,bx});keep(solid(g,true),x,z,r)};
    /* the young cypress on its round of grass, with the low fence and its printed boards */
    site('ahuehuete',420,({g,x,y,z,disc})=>{disc(15,-.3,.25,'#b9b2a2');disc(13.5,.25,.4,'#5f8a44');rod(g,[x,y,z],[x,y+5,z],.28,'#6b5340',6,.14);
      for(let i=0;i<16;i++){const v=2.6+i*.4,w=2.3*(1-i/19);ball(g,[x+rr(-.4,.4),y+v,z+rr(-.4,.4)],[w,.55,w],any(['#6f9a4a','#5f8a3e','#7ba656']),6,3)}
      for(let i=0;i<60;i++){const a=i/60*TAU,b=(i+.85)/60*TAU,p=(q,v)=>[x+Math.cos(q)*13.4,y+v,z+Math.sin(q)*13.4];quad(g,p(a,.5),p(b,.5),p(b,1.3),p(a,1.3),i%4?'#e9e6de':any(['#d8cfc0','#c9a7c9','#a7b9c9']))}});
    /* Cuauhtemoc: three sloping stone tiers, the inscribed block, the bronze figure with headdress and spear */
    site('cuauhtemoc',700,({g,x,y,z,yaw,disc,bx,P})=>{disc(9,-.3,.4,'#a99c86',8);disc(7,.4,2.2,'#b8a587',8,5.8);disc(5.6,2.2,4.4,'#c2ae8d',8,4.6);disc(4.4,4.4,6,'#b8a587',8,4);bx(0,6,0,4.6,4,4.6,'#d6c3a4');bx(0,10,0,5.6,.7,5.6,'#a99c86');bx(0,10.7,0,3.6,2.2,3.6,'#cbb795');bx(0,12.9,0,4.2,.5,4.2,'#a99c86');
      figure(g,x,y+13.4,z,5,yaw,'#3d4a3c',true);for(let i=0;i<9;i++){const a=(i/8-.5)*2.2;rod(g,P(0,18.2,0),P(Math.sin(a)*1.6,18.5+Math.cos(a)*1.4,-.3),.14,'#3d4a3c',4,.02)}rod(g,P(1.6,13.4,.8),P(1.6,20.5,.8),.07,'#2f372e',5);ball(g,P(1.6,20.7,.8),[.16,.45,.16],'#2f372e',5,4)});
    /* the women who fight: the purple figure with raised fist on the old plinth, the painted fence round it */
    site('mujeres',450,({g,x,y,z,disc,bx,P})=>{disc(13,-.3,.3,'#b9b2a2');disc(11,.3,.45,'#5f8a44');bx(0,.4,0,6,1,6,'#b4a894');bx(0,1.4,0,4,3.6,4,'#c7bba6');bx(0,5,0,4.8,.5,4.8,'#b4a894');
      const u='#7b3fa0',q=(a,b,c_,d)=>quad(g,P(...a),P(...b),P(...c_),P(...d),u,1);
      q([-.6,5.5],[-.25,5.5],[-.05,7],[-.5,7]);q([.25,5.5],[.6,5.5],[.5,7],[.05,7]);q([-.7,7],[.7,7],[.85,8.6],[-.6,8.6]);rod(g,P(.6,8.4),P(1.1,9.9),.2,u,6);ball(g,P(1.15,10.15),[.3,.34,.3],u,6,4);rod(g,P(-.55,8.4),P(-.95,7.2),.17,u,6);ball(g,P(.08,9.15),[.42,.5,.3],u,8,5);
      for(let i=0;i<56;i++){const a=i/56*TAU,b=(i+.86)/56*TAU,p=(t,v)=>[x+Math.cos(t)*10.8,y+v,z+Math.sin(t)*10.8];quad(g,p(a,.45),p(b,.45),p(b,1.9),p(a,1.9),i%3?'#7b3fa0':'#eceaf0')}});
    /* the yellow horse's head: tall folded plates of painted steel */
    site('caballito',900,({g,disc,P})=>{disc(6,-.3,.3,'#8d8a83',8);const col='#f2c21c',slab=(a,b,c_,d,t)=>{const q=(p,e)=>P(p[0],p[1],e);quad(g,q(a,t),q(b,t),q(c_,t),q(d,t),col,1.05);quad(g,q(b,-t),q(a,-t),q(d,-t),q(c_,-t),col,.8);
        for(const[u,v]of[[a,b],[b,c_],[c_,d],[d,a]])quad(g,q(u,t),q(v,t),q(v,-t),q(u,-t),col,.92)};
      slab([-4,0],[1.5,0],[2,11],[-2,14],.8);slab([-2,14],[2,11],[4,19],[0,24],.65);slab([0,24],[4,19],[10,17],[9,21],.55);slab([9,21],[10,17],[13,13],[13.6,16],.4);slab([.2,23.5],[3,22],[2.2,28],[1,26],.3);slab([-2.4,14],[0,24],[-4.5,20],[-5,11],.3)});
    /* the great stone rain god by the museum, standing in its shallow pool */
    site('tlaloc',400,({g,disc,bx,P})=>{disc(9,-.3,.35,'#8d8a83',16);disc(8,.35,.4,'#5f93a8',16);const k='#8a8178',d='#6f675f';bx(-1,.4,0,1.5,2.4,1.7,d);bx(1,.4,0,1.5,2.4,1.7,d);bx(0,2.8,0,4,2.4,2.2,k);bx(0,5.2,0,3.4,2,2.4,k);bx(0,7.2,0,3.9,.9,2.6,d);
      for(const s of[-1,1]){bx(s*2.4,3,0,.9,3.4,1.4,d);const p=P(s*.75,6.4,1.25);ball(g,p,[.45,.45,.2],d,8,4)}bx(0,5.5,1.3,2,.45,.3,d)});
    /* the flying men: four turn head-down round the pole on lengthening ropes */
    {const[x,z]=M.voladores,y=H(x,z),g=new Geo();rod(g,[x,y,z],[x,y+22,z],.35,'#6b5340',8,.2);for(const s of[-1,1]){rod(g,[x+s,y+22,z-1],[x+s,y+22,z+1],.08,'#6b5340',4);rod(g,[x-1,y+22,z+s],[x+1,y+22,z+s],.08,'#6b5340',4)}figure(g,x,y+22,z,1.7,0,'#b3262c',true);keep(solid(g,true),x,z,500);
      const G=new T.Group(),f=new Geo();for(let i=0;i<4;i++){const a=i/4*TAU,p=[Math.cos(a)*5.5,-9,Math.sin(a)*5.5];rod(f,[Math.cos(a),0,Math.sin(a)],p,.02,'#d8d4c9',3);rod(f,p,[p[0]*1.04,-10.1,p[2]*1.04],.2,'#b3262c',6,.14);ball(f,[p[0]*1.05,-10.35,p[2]*1.05],[.17,.18,.17],'#b98560',6,4);rod(f,p,[p[0]*.95,-8.4,p[2]*.95],.09,'#f2efe6',5)}G.add(solid(f,false));G.position.set(x,y+22,z);keep(G,x,z,300);moving.push(t=>{G.rotation.y=t*1.1})}
    /* Cibeles: the goddess in her cart behind two lions, in a round basin with jets */
    site('cibeles',400,({g,x,y,z,yaw,disc,bx,P})=>{disc(12,-.3,.7,'#b4aa98');disc(11,.7,.74,'#5f93a8');disc(4,.7,1.6,'#c9bfae',8);const k='#5c6258';bx(0,1.6,-.6,2.6,1,2.6,'#c9bfae');for(const s of[-1,1]){bx(s*1.5,1.6,-.6,.25,1.6,1.6,k);rod(g,P(s*.7,2,1),P(s*.7,2.15,3),.4,k,8,.45);ball(g,P(s*.7,2.5,3.2),[.55,.6,.5],k,8,5);for(const e of[1.3,2.7])rod(g,P(s*.7,2,e),P(s*.7,1.6,e+.2),.14,k,5)}
      figure(g,...P(0,2.6,-.8),2.2,yaw,k,true);for(let i=0;i<20;i++){const a=i/20*TAU,p=[x+Math.cos(a)*10,y+.7,z+Math.sin(a)*10],m=[x+Math.cos(a)*7.5,y+2.8,z+Math.sin(a)*7.5];rod(g,p,m,.05,'#dcecf2',3);rod(g,m,[x+Math.cos(a)*5.5,y+1,z+Math.sin(a)*5.5],.04,'#dcecf2',3,.01)}});
    /* the tall slab of quartz panels */
    site('estela',1600,({disc,bx})=>{disc(7,-.3,.5,'#8d8a83',4);for(const s of[-1,1])for(let i=0;i<20;i++)bx(s*1.5,.5+i*5.1,0,1.9,4.9,1.4,i%2?'#e9e4d2':'#f6f1df')});
    /* the castle on its wooded hill, seen from the avenue */
    site('castle',2600,({g,x,y,z,yaw,disc,bx,P})=>{disc(125,-2,14,'#3f6a33',20,78);disc(78,14,28,'#46743a',20,52);disc(52,28,36,'#8d8a78',14,46);
      for(let i=0;i<420;i++){const a=rr(0,TAU),r=rr(54,122),h=r>78?(125-r)/47*16-2:14+(78-r)/26*14;ball(g,[x+Math.cos(a)*r,y+h+1.5,z+Math.sin(a)*r],[rr(3,5),rr(2.5,4),rr(3,5)],any(['#3f6a2c','#4d7d33','#365c28']),5,3)}
      const w='#d9cdb4',d='#a99c86';bx(0,36,0,64,11,22,w);bx(0,47,0,66,1,24,d);bx(-22,48,0,16,8,18,w);bx(-22,56,0,17,1,19,d);bx(20,48,0,20,6,16,w);bx(20,54,0,21,1,17,d);bx(2,48,0,8,17,8,w);bx(2,65,0,9,1,9,d);disc(4,66,72,'#d9cdb4',10,.6);
      for(let i=-6;i<=6;i++)for(const e of[-11.15,11.15]){bx(i*4.8,39,e,1.8,4.5,.2,'#4a4a50')}});
    /* the great church to the north: a round house under a sweeping green copper roof */
    site('basilica',2800,({disc})=>{disc(52,0,14,'#c9b99b',20);disc(56,14,16,'#8d8a83',20);disc(54,16,28,'#3f8a72',20,30);disc(30,28,38,'#4a9a80',20,12);disc(12,38,44,'#3f8a72',12,1);disc(.8,44,52,'#d9c36e',6)});
    /* old stepped platforms and the colonial church at Tlatelolco */
    site('ruins',600,({disc,bx})=>{for(const[u,e,w]of[[-22,0,26],[16,14,18],[10,-20,22]])for(let i=0;i<4;i++)bx(u,i*1.5,e,w-i*4,1.5,w*.7-i*3,i%2?'#a08f7a':'#8d7c69');bx(32,0,-2,18,16,34,'#9c6a52');bx(32,16,-2,19,1.2,35,'#c9b99b');for(const s of[-1,1]){bx(32+s*6,16,-16,5,12,5,'#9c6a52');bx(32+s*6,28,-16,5.6,1,5.6,'#c9b99b')}})}
  return{build};
})();
