/* ---------- Scan: a ride whose ground, trees, water and buildings come from a laser scan (see tools/pack_scan.py) ---------- */
const SCAN=(()=>{
  const K=LOOK.kit,packs=new Map(),ND=-32768;let S=null; // S: the scan in use
  const inflate=async b=>new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const tk=(i,j)=>(i+2048)*4096+j+2048;
  /* heights: differences both ways, low bytes, high bytes, then one bit for "no data" */
  function grid(b,w,h){const n=w*h,o=new Int16Array(n);for(let r=0,k=0;r<h;r++){let run=0;for(let c=0;c<w;c++,k++){run=run+(b[k]|b[k+n]<<8)&65535;o[k]=r?o[k-w]+run:run}}const m=2*n;for(let k=0;k<n;k++)if(b[m+(k>>3)]>>(k&7)&1)o[k]=ND;return o}
  async function open(name){
    if(packs.has(name))return packs.get(name);const buf=await(await fetch(name)).arrayBuffer(),n=new DataView(buf).getUint32(4,true);if(new TextDecoder().decode(new Uint8Array(buf,0,4))!=='SCN1')throw Error('Not a scan file');
    const H=JSON.parse(new TextDecoder().decode(await inflate(new Uint8Array(buf,8,n))));let p=8+n;const cut=l=>{const b=new Uint8Array(buf,p,l);p+=l;return b},D={tiles:new Map(),water:H.water,build:H.build,trees:[]},jobs=[];
    for(const t of H.tiles){const q={x:t.x,z:t.z};D.tiles.set(tk(t.x,t.z),q);for(const[g,w]of[['g8',65],['g2',257],['g1',513]])if(t[g]){const b=cut(t[g]);jobs.push(async()=>{const r=await inflate(b);q[g]=grid(r,w,w);if(g==='g8')q.can=r.slice(-w*w)})}
      if(t.t){const b=cut(t.t);jobs.push(async()=>{const r=await inflate(b),v=new DataView(r.buffer),m=v.getUint32(0,true);for(let i=0,a=4;i<m;i++){D.trees.push([t.x*512+v.getUint16(a+i*2,true)/10,t.z*512+v.getUint16(a+m*2+i*2,true)/10,r[a+m*4+i]/4,r[a+m*5+i]/10,r[a+m*6+i]])}})}
      if(t.w){const b=cut(t.w);jobs.push(async()=>{q.wet=await inflate(b)})}}
    for(const f of['far40','far120']){const e=H.far[f],b=cut(e.n);D[f]=e;jobs.push(async()=>{const r=await inflate(b);e.h=grid(r,e.cols,e.rows);if(f==='far40')e.cov=r.slice(-e.cols*e.rows)});if(e.c){const b2=cut(e.c);jobs.push(async()=>{e.cov=await inflate(b2)})}}
    for(let i=0;i<jobs.length;i+=12)await Promise.all(jobs.slice(i,i+12).map(j=>j()));packs.set(name,D);return D}

  const bil=(A,w,h,u,v)=>{const i=Math.min(u|0,w-2),j=Math.min(v|0,h-2),k=j*w+i,p=A[k],q=A[k+1],r=A[k+w],s=A[k+w+1];if(p===ND||q===ND||r===ND||s===ND)return NaN;const a=u-i,b=v-j;return(p+(q-p)*a)*(1-b)+(r+(s-r)*a)*b};
  let lk=-1,lt=null;const tile=(x,z)=>{const k=tk(Math.floor(x/512),Math.floor(z/512));if(k!==lk){lk=k;lt=S.tiles.get(k)||null}return lt};
  const farAt=(f,x,z)=>{const u=(x-f.x0)/f.step,v=(z-f.z0)/f.step;return u<0||v<0||u>f.cols-1||v>f.rows-1?NaN:bil(f.h,f.cols,f.rows,u,v)*.25};
  /* the finest height the scan has for a spot */
  function height(x,z,lev=1){const t=tile(x,z);let h=NaN;if(t){const u=x-t.x*512,v=z-t.z*512;if(t.g1&&lev<3)h=bil(t.g1,513,513,u,v);if(h!==h&&t.g2&&lev<6)h=bil(t.g2,257,257,u/2,v/2);if(h!==h&&t.g8)h=bil(t.g8,65,65,u/8,v/8);if(h===h)return h*.05}
    h=farAt(S.far40,x,z);if(h!==h)h=farAt(S.far120,x,z);return h===h?h:S.floor}
  function canopy(x,z){const t=tile(x,z);if(t&&t.can){const u=(x-t.x*512)/8,v=(z-t.z*512)/8,i=Math.min(u|0,63),j=Math.min(v|0,63),k=j*65+i,a=u-i,b=v-j,A=t.can;if(t.g8[k]!==ND)return((A[k]+(A[k+1]-A[k])*a)*(1-b)+(A[k+65]+(A[k+66]-A[k+65])*a)*b)*.25}
    const c=cover(x,z);return c===1?11:0}
  const cover=(x,z)=>coverIn(S.far40,x,z)||coverIn(S.far120,x,z),coverIn=(f,x,z)=>{const i=Math.round((x-f.x0)/f.step),j=Math.round((z-f.z0)/f.step);return i<0||j<0||i>=f.cols||j>=f.rows?0:f.cov[j*f.cols+i]};
  const wet=(x,z)=>{const t=tile(x,z);if(!t||!t.wet)return false;const k=((z-t.z*512)>>2)*128+((x-t.x*512)>>2);return t.wet[k>>3]>>(k&7)&1};

  /* ---- the road ---- */
  const HW=3.5; // half the asphalt, from the photos
  const hit={d:0,y:0,i:0,o:0};
  function nearest(x,z,r=1){let m=1e9,n=-1;const X=Math.floor(x/60),Z=Math.floor(z/60);for(let a=X-r;a<=X+r;a++)for(let b=Z-r;b<=Z+r;b++){const l=R.hash.get(a+','+b);if(l)for(const i of l){const dx=R.x[i]-x,dz=R.z[i]-z,d=dx*dx+dz*dz;if(d<m){m=d;n=i}}}
    if(n<0)return null;let best=1e9;for(const i of[n-1,n]){if(i<0||i>=R.n-1)continue;const ax=R.x[i],az=R.z[i],dx=R.x[i+1]-ax,dz=R.z[i+1]-az,l=dx*dx+dz*dz||1,t=clamp(((x-ax)*dx+(z-az)*dz)/l,0,1),ex=x-ax-dx*t,ez=z-az-dz*t,d=Math.hypot(ex,ez);if(d<best){best=d;hit.d=d;hit.i=i+t;hit.o=(-ex*dz+ez*dx)/Math.sqrt(l);hit.y=mix(R.y[i],R.y[i+1],t)+mix(R.bank[i],R.bank[i+1],t)*clamp(hit.o,-HW-1,HW+1)}}return hit}
  const roadDist=(x,z)=>{const f=S.df,u=clamp((x-f.x0)/16,0,f.w-1.01),v=clamp((z-f.z0)/16,0,f.h-1.01),i=u|0,j=v|0,k=j*f.w+i,a=u-i,b=v-j,A=f.a;return mix(mix(A[k],A[k+1],a),mix(A[k+f.w],A[k+f.w+1],a),b)*16};
  function land(x,z){const n=nearest(x,z),h=height(x,z);if(!n)return{b:h+.12,d:Math.max(61,roadDist(x,z)),h};const d=n.d;return{b:d<HW+.6?n.y:h+.12,d,h:d<HW+1?n.y-.1:h}}
  const onto=(x,z)=>{const n=nearest(x,z);return n&&n.d<HW+.9?n.y-.03:height(x,z)+.07};
  const tilt=(d,o)=>S&&R.scan?samp(R.bank,d)*o:0;

  function setup(src){S=packs.get(src.scan);lk=-1;R.bank=new Float32Array(R.n);const L=src.bank.length-1;for(let i=0;i<R.n;i++){const u=Math.min(i/(R.n-1)*L,L-.001),k=u|0;R.bank[i]=mix(src.bank[k],src.bank[k+1],u-k)/1000}
    S.props=src.props||{};S.floor=R.y.reduce((a,b)=>Math.min(a,b),1e9)-60;
    {const x0=Math.floor(R.box[0]/16)*16-1600,z0=Math.floor(R.box[2]/16)*16-1600,w=Math.ceil((R.box[1]-x0+1600)/16),h=Math.ceil((R.box[3]-z0+1600)/16),a=new Float32Array(w*h).fill(999);for(let i=0;i<R.n;i++)a[Math.round((R.z[i]-z0)/16)*w+Math.round((R.x[i]-x0)/16)]=0;S.df={x0,z0,w,h,a:spread(w,h,a)}}
    if(!S.lv){S.lv=S.water.map(([y,o])=>{if(y!==null)return y;const l=o.map(q=>height(q[0],q[1])).sort((a,b)=>a-b);return l[l.length*.8|0]-l[0]>1.6?null:l[l.length*.25|0]+.05})}
    if(!S.sown){S.sown=true;for(const t of S.trees){const[x,z,h,r,k]=t;t.y=height(x,z)-.12;t.q=h2(x*7|0,z*7|0)}}}

  /* ---- ground: squares that get finer towards the rider ---- */
  const G=32,NV=(G+1)*(G+1),nodes=new Map();let root=null,want=[],lastX=1e9,lastZ=1e9,tick=0,pal=null;
  const index=(()=>{const a=[],v=(i,j)=>j*(G+1)+i;for(let j=0;j<G;j++)for(let i=0;i<G;i++)a.push(v(i,j),v(i,j+1),v(i+1,j+1),v(i,j),v(i+1,j+1),v(i+1,j));
    let s=NV;for(const f of[k=>v(k,0),k=>v(G,k),k=>v(G-k,G),k=>v(0,G-k)]){for(let k=0;k<G;k++)a.push(f(k),s+k,s+k+1,f(k),s+k+1,f(k+1));s+=G+1}return new T.BufferAttribute(new Uint16Array(a),1)})();
  const scanM=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});scanM.onBeforeCompile=s=>{Object.assign(s.uniforms,{ta:{value:K.grassT},tb:{value:K.litterT},fc:{value:fc}});
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 kind;varying vec4 vK;varying vec3 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvK=kind;vW=position;');
    s.fragmentShader=K.oneSide(s.fragmentShader).replace('#include <common>','#include <common>\nvarying vec4 vK;varying vec3 vW;uniform sampler2D ta,tb;uniform vec3 fc[4];float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}').replace('#include <color_fragment>',`#include <color_fragment>
{vec2 p=vW.xz;float n1=texture2D(ta,p*.37).g,n2=texture2D(ta,p.yx*.083+.3).g,big=texture2D(ta,p*.0083).g;float n=clamp((n1-.47)*1.9+(n2-.47)*2.2+.5,0.,1.);
vec3 gr=diffuseColor.rgb*mix(.5,1.32,n)*mix(vec3(.82,.86,.8),vec3(1.16,1.08,.92),smoothstep(.43,.52,big));
vec4 l1=texture2D(tb,p*.29),l2=texture2D(tb,p.yx*.071+.2);vec3 li=mix(l1.rgb*l1.rgb,l2.rgb*l2.rgb,.45)*mix(.75,1.5,n);
float k=smoothstep(.15,.75,clamp(vK.x+(n-.5)*.55*step(.02,vK.x)*step(vK.x,.98),0.,1.));vec3 c=mix(gr,mix(li,gr*.75,.34*smoothstep(.45,.5,big)),k);
float s1=texture2D(ta,vec2(vW.x*.11+vW.z*.13,vW.y*.42)).g,s2=texture2D(ta,vec2(vW.x-vW.z,vW.y*2.6)*.045).g,rk=clamp((s1-.47)*2.6+(s2-.47)*3.2+.45,0.,1.);
c=mix(c,mix(vec3(.075,.070,.066),vec3(.34,.315,.29),rk)*mix(vec3(1.),vec3(.8,.9,.66),smoothstep(.5,.62,n2)*.7),smoothstep(.25,.6,vK.y+(n-.5)*.35));
if(vK.w>.01){float b=texture2D(ta,p*.011).g+texture2D(ta,p.yx*.0037).g;c=mix(c,diffuseColor.rgb*mix(.55,1.45,smoothstep(.82,1.1,b))*mix(.8,1.2,n2*2.-.5),vK.w);}
if(vK.z>.01){vec2 q=vec2(p.x*.9004+p.y*.4350,p.y*.9004-p.x*.4350);q.x+=90.*mod(floor(q.y/310.),2.);vec2 w=floor(q/vec2(185.,310.)),f=fract(q/vec2(185.,310.));float r=hs(w);vec3 a=r<.3?fc[0]:r<.55?fc[1]:r<.8?fc[2]:fc[3];float e=min(min(f.x,1.-f.x)*185.,min(f.y,1.-f.y)*310.),fw=max(fwidth(p.x),fwidth(p.y));a=mix(a,fc[1]*.45,(1.-smoothstep(4.,9.+fw,e))*step(.45,hs(w+3.))*clamp(14./(fw+14.),0.,1.));c=mix(c,a*mix(.85,1.15,n2*2.-.5),vK.z);}
diffuseColor.rgb=c;}`)};
  const fc=[0,1,2,3].map(()=>new T.Vector3());
  const has=(x,z,n)=>{if(n<=512){const t=S.tiles.get(tk(Math.floor((x+n/2)/512),Math.floor((z+n/2)/512)));return t?t.g1?32:t.g2?64:128:1024}const f=S.far40;for(let a=Math.floor(x/512);a<(x+n)/512;a++)for(let b=Math.floor(z/512);b<(z+n)/512;b++)if(S.tiles.has(tk(a,b)))return 128;return x<f.x0+f.cols*40&&x+n>f.x0&&z<f.z0+f.rows*40&&z+n>f.z0?1024:4096};
  const sharp=()=>[1,1.15,1.3,1.45,1.6][K.paintLevel()];
  function build(x0,z0,n){const s=n/G,W=G+3,H=new Float32Array(W*W),C2=new Float32Array(W*W),L=new Float32Array(W*W),P0=new Float32Array((NV+4*(G+1))*3),N=new Float32Array(P0.length),Cc=new Float32Array(P0.length),Kd=new Float32Array((NV+4*(G+1))*4);
    // heights, with the woods beyond the counted trees drawn as one leafy surface
    for(let j=0;j<W;j++)for(let i=0;i<W;i++){const k=j*W+i,x=x0+(i-1)*s,z=z0+(j-1)*s;let h=height(x,z,s);const c=C2[k]=canopy(x,z),d=s>8?Math.max(roadDist(x,z)-s,0):roadDist(x,z);if(c>2.5){const up=s>=16?sm(6,30,d):sm(146,172,d);L[k]=up;if(up)h+=up*(c*.92+(s<20?(h2(x/3|0,z/3|0)-.5)*5:n>=4096?noise(x/260,z/260)*5:0))}if(s<64&&wet(x,z)){h-=1.3;L[k]=-1}H[k]=h}
    // the road, side roads and parking lie on top: the ground stays just under them
    const Y=new Float32Array(W*W),In=new Uint8Array(W*W),w=HW+.35+.7*s,lo=.1+.035*s;if(roadDist(x0+n/2,z0+n/2)<n*.75+60)for(let a=Math.floor((x0-w-s)/60);a<=(x0+n+w+s)/60;a++)for(let b=Math.floor((z0-w-s)/60);b<=(z0+n+w+s)/60;b++)for(const i of R.hash.get(a+','+b)||[]){if(i>=R.n-1)continue;const ax=R.x[i],az=R.z[i],dx=R.x[i+1]-ax,dz=R.z[i+1]-az,l=dx*dx+dz*dz||1,i0=Math.max(0,Math.ceil((Math.min(ax,ax+dx)-w-x0)/s)+1),i1=Math.min(W-1,Math.floor((Math.max(ax,ax+dx)+w-x0)/s)+1),j0=Math.max(0,Math.ceil((Math.min(az,az+dz)-w-z0)/s)+1),j1=Math.min(W-1,Math.floor((Math.max(az,az+dz)+w-z0)/s)+1);
        for(let j=j0;j<=j1;j++)for(let k=i0;k<=i1;k++){const x=x0+(k-1)*s,z=z0+(j-1)*s,t=clamp(((x-ax)*dx+(z-az)*dz)/l,0,1),ex=x-ax-dx*t,ez=z-az-dz*t;if(ex*ex+ez*ez>w*w)continue;const y=mix(R.y[i],R.y[i+1],t)+mix(R.bank[i],R.bank[i+1],t)*clamp((-ex*dz+ez*dx)/Math.sqrt(l),-HW,HW)-lo,q=j*W+k;L[q]=0;if(!Y[q]||y<Y[q])Y[q]=y;if(s<3&&ex*ex+ez*ez<16)In[q]=1}}
    for(let q=0;q<W*W;q++)if(Y[q])H[q]=In[q]?Y[q]:Math.min(H[q],Y[q]);
    if(useMap&&s<=8){for(let a=Math.floor(x0/CH);a<=(x0+n)/CH;a++)for(let b=Math.floor(z0/CH);b<=(z0+n)/CH;b++){const c=MAP.ch&&MAP.ch.get(a+','+b);if(c)for(const[p,q,rw]of c.roads){const v=rw/2+.3+.5*s,dx=q[0]-p[0],dz=q[1]-p[1],l=dx*dx+dz*dz||1;for(let j=Math.max(0,Math.ceil((Math.min(p[1],q[1])-v-z0)/s)+1);j<W&&z0+(j-1)*s<=Math.max(p[1],q[1])+v;j++)for(let i=Math.max(0,Math.ceil((Math.min(p[0],q[0])-v-x0)/s)+1);i<W&&x0+(i-1)*s<=Math.max(p[0],q[0])+v;i++){const x=x0+(i-1)*s,z=z0+(j-1)*s,t=clamp(((x-p[0])*dx+(z-p[1])*dz)/l,0,1);if(Math.hypot(x-p[0]-dx*t,z-p[1]-dz*t)<v){const k=j*W+i;H[k]=Math.min(H[k],height(x,z,s)-.06-.03*s)}}}}
      for(const p of S.pave||[])if(p.x1>x0&&p.x0<x0+n&&p.z1>z0&&p.z0<z0+n)for(let j=0;j<W;j++)for(let i=0;i<W;i++){const x=x0+(i-1)*s,z=z0+(j-1)*s;if(p.in(x,z)){const k=j*W+i;H[k]=Math.min(H[k],height(x,z,s)-.2-.03*s)}}}
    for(let j=0;j<=G;j++)for(let i=0;i<=G;i++){const v=j*(G+1)+i,k=(j+1)*W+i+1,x=x0+i*s,z=z0+j*s,gx=(H[k-1]-H[k+1])/(2*s),gz=(H[k-W]-H[k+W])/(2*s),l=1/Math.sqrt(gx*gx+1+gz*gz);P0[v*3]=x;P0[v*3+1]=H[k];P0[v*3+2]=z;N[v*3]=gx*l;N[v*3+1]=l;N[v*3+2]=gz*l;
      const c=C2[k],up=L[k],d=s>8?99:roadDist(x,z),q=h2(x*3|0,z*3|0),a=pal;let r,wood=sm(1.5,5,c)*sm(5.2,8.5,s<6?d+(q-.5)*1.5:d);r=a.verge;let m=.94+.12*q;const cv=n>=512?cover(x,z):0;
      if(up<0){r=a.mud;wood=0}else if(cv===3){r=a.water;wood=0;Kd[v*4+3]=1}else if(up>0){r=q<.24?a.fir:a.leaf[(q*97|0)%5];Kd[v*4+3]=up;wood=0}else if(cv>=2&&cv!==5){Kd[v*4+2]=cv===4?.7:1}else if(n>=4096&&!cv){const e=noise(x/3400,z/3400)+noise(x/900,z/900)*.5;Kd[v*4+2]=1}
      Kd[v*4]=wood*a.lit;if(up<=0&&s<6)Kd[v*4+1]=1-sm(.60,.80,l);const b=v*3;Cc[b]=r.r*m;Cc[b+1]=r.g*m;Cc[b+2]=r.b*m}
    // a skirt round the edge hides the joins between finer and coarser squares
    let e=NV;for(const f of[k=>k,k=>k*(G+1)+G,k=>G*(G+1)+G-k,k=>(G-k)*(G+1)])for(let k=0;k<=G;k++,e++){const v=f(k);for(let c=0;c<3;c++){P0[e*3+c]=P0[v*3+c];N[e*3+c]=N[v*3+c];Cc[e*3+c]=Cc[v*3+c]}for(let c=0;c<4;c++)Kd[e*4+c]=Kd[v*4+c];P0[e*3+1]-=.4+s*.9}
    const g=new T.BufferGeometry();g.setIndex(index);g.setAttribute('position',new T.BufferAttribute(P0,3));g.setAttribute('normal',new T.BufferAttribute(N,3));g.setAttribute('color',new T.BufferAttribute(Cc,3));g.setAttribute('kind',new T.BufferAttribute(Kd,4));g.computeBoundingSphere();const o=new T.Mesh(g,scanM);o.receiveShadow=n<=256;o.visible=false;o.matrixAutoUpdate=false;group.add(o);return o}
  const get=(x,z,n)=>{const k=n+','+x+','+z;let q=nodes.get(k);if(!q)nodes.set(k,q={x,z,n,o:null,min:has(x,z,n)});q.t=tick;return q};
  const split=q=>{if(q.n<=q.min)return false;const dx=Math.max(q.x-lastX,0,lastX-q.x-q.n),dz=Math.max(q.z-lastZ,0,lastZ-q.z-q.n);return Math.hypot(dx,dz)<q.n*sharp()};
  const kids=q=>{const h=q.n/2;return[get(q.x,q.z,h),get(q.x+h,q.z,h),get(q.x,q.z+h,h),get(q.x+h,q.z+h,h)]};
  function plan(){tick++;want=[];const add=q=>{if(!q.o){const dx=q.x+q.n/2-lastX,dz=q.z+q.n/2-lastZ;want.push([Math.hypot(dx,dz)-q.n*3,q])}if(split(q))kids(q).forEach(add)};for(const[a,b]of root)add(get(a,b,8192));want.sort((a,b)=>b[0]-a[0]);for(const[k,q]of nodes)if(tick-q.t>12){if(q.o){group.remove(q.o);q.o.geometry.dispose()}nodes.delete(k)}show()}
  function show(){for(const q of nodes.values())if(q.o)q.o.visible=false;const go=q=>{if(split(q)){const k=kids(q);if(k.every(e=>e.o)){k.forEach(go);return}}if(q.o)q.o.visible=true};for(const[a,b]of root)go(get(a,b,8192))}
  function make(ms){if(!want.length)return;const t=performance.now();do{const q=want.pop()[1];if(!q.o)q.o=build(q.x,q.z,q.n)}while(want.length&&performance.now()-t<ms);show()}

  /* ---- trees: every one the scan counted. Close ones as models, the rest as pictures of the same models ---- */
  const near={value:new T.Vector3(1e9,0,95)};let cells=[],models=[],byCell=new Map();
  const cardM=new T.MeshBasicMaterial({map:K.RT.texture,alphaTest:.36});cardM.customProgramCacheKey=()=>'scancards';cardM.onBeforeCompile=s=>{s.uniforms.nr=near;s.uniforms.eyeP={value:cam.position};s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float cellNo;uniform vec3 nr,eyeP;').replace('#include <uv_vertex>','float cx=mod(cellNo,4.),cy=1.-floor(cellNo/4.);vUv=vec2((cx+uv.x)/4.,(cy+uv.y)/2.);')
    .replace('#include <project_vertex>','vec3 o=instanceMatrix[3].xyz,f=eyeP-o,r=normalize(vec3(f.z,0.,-f.x));float hd=step(nr.z,distance(o.xz,nr.xy));vec4 mvPosition=viewMatrix*vec4(o+1.136*hd*(r*position.x*length(instanceMatrix[0].xyz)+vec3(0.,position.y*length(instanceMatrix[1].xyz),0.)),1.);gl_Position=projectionMatrix*mvPosition;')};
  const cardG=new T.PlaneGeometry(1,1).translate(0,.5,0),mx=new T.Matrix4(),qt=new T.Quaternion(),up=new T.Vector3(0,1,0),ps=new T.Vector3(),sc=new T.Vector3(),white=new T.Color(1,1,1),CS=128;
  /* which model suits a tree: its measured height and crown decide the shape */
  function look(t){const[,,h,r,k]=t,snow=P===SEASONS.winter,a=r/Math.max(h,1);let m,w,c;if(k===1){if(h>13&&a>.17){m=2;w=r/.27;c=pal.pine}else{m=3;w=r/.25;c=pal.fir}w=clamp(w,h*.42,h*1.15)}else if(snow){m=4;w=clamp(r/.4,h*.45,h*1.1);c=pal.leaf[t.q*5|0]}else if(h<4.5){m=5;w=clamp(r/.5,h*.6,h*1.5);c=pal.leaf[(t.q*97|0)%5]}else{const edge=roadDist(t[0],t[1])<11||canopy(t[0],t[1])<7;m=edge?7:a<.1?6:a<.2?2:t.q<.5?0:1;w=clamp(r/(m===6?.17:m===2?.26:m===7?.3:.36),h*.5,h*1.25);c=pal.leaf[(t.q*97|0)%5]}t.m=m;t.w=w;t.c=c}
  function plant(){for(const c of cells){group.remove(c);c.geometry.dispose();c.dispose()}for(const m of models)if(m){for(const o of m)if(o){group.remove(o);o.geometry.dispose();o.dispose()}}cells=[];byCell=new Map();for(const t of S.trees){look(t);push(byCell,Math.floor(t[0]/CS)*4096+Math.floor(t[1]/CS),t)}
    const dull=new T.Color();for(const l of byCell.values()){const g=new T.BufferGeometry();for(const a in cardG.attributes)g.setAttribute(a,cardG.attributes[a]);g.setIndex(cardG.index);const o=new T.InstancedMesh(g,cardM,l.length),no=new Float32Array(l.length);let y0=1e9,y1=-1e9,x=0,z=0;l.forEach((t,i)=>{mx.makeScale(t.w,t[2],t.w);mx.setPosition(t[0],t.y,t[1]);o.setMatrixAt(i,mx);o.setColorAt(i,dull.copy(t.c).multiplyScalar(pal.card));no[i]=t.m;y0=Math.min(y0,t.y);y1=Math.max(y1,t.y+t[2]);x+=t[0];z+=t[1]});
      g.setAttribute('cellNo',new T.InstancedBufferAttribute(no,1));const cx=(Math.floor(l[0][0]/CS)+.5)*CS,cz=(Math.floor(l[0][1]/CS)+.5)*CS;g.boundingSphere=new T.Sphere(new T.Vector3(cx,(y0+y1)/2,cz),CS*.72+(y1-y0)/2);o.userData={x:cx,z:cz};o.frustumCulled=true;group.add(o);cells.push(o)}
    const cap=1400;models=K.KIND.map(k=>[[k.leaf,k.m,true],[k.trunk,K.M.bark,false]].map(([geo,m,leaf])=>{if(!geo)return null;const g=new T.BufferGeometry();for(const a in geo.attributes)g.setAttribute(a,geo.attributes[a]);if(geo.index)g.setIndex(geo.index);const o=new T.InstancedMesh(g,m,cap);if(leaf){o.setColorAt(0,white)}o.count=0;o.castShadow=o.receiveShadow=true;o.frustumCulled=false;if(m.shadow)o.customDepthMaterial=m.shadow;group.add(o);return o}))}
  let tx=1e9,tz=1e9,tr=0;
  function trees(force){const r=[60,75,90,110,140][K.paintLevel()];for(const c of cells){const d=Math.hypot(c.userData.x-lastX,c.userData.z-lastZ);c.visible=d<1000&&d>r-95}if(!force&&Math.hypot(tx-lastX,tz-lastZ)<9&&tr===r)return;tx=lastX;tz=lastZ;tr=r;const n=K.KIND.map(()=>0),a0=Math.floor((tx-r)/CS),b0=Math.floor((tz-r)/CS);
    for(let a=a0;a<=(tx+r)/CS;a++)for(let b=b0;b<=(tz+r)/CS;b++)for(const t of byCell.get(a*4096+b)||[]){const dx=t[0]-tx,dz=t[1]-tz;if(dx*dx+dz*dz>=r*r)continue;const[lf,tk]=models[t.m],i=n[t.m];if(i>=1400)continue;n[t.m]++;qt.setFromAxisAngle(up,t.q*50);mx.compose(ps.set(t[0],t.y,t[1]),qt,sc.set(t.w,t[2],t.w));lf.setMatrixAt(i,mx);lf.setColorAt(i,t.c);if(tk){const w=Math.min(t.w,t[2]*.72);mx.compose(ps,qt,sc.set(w,t[2],w));tk.setMatrixAt(i,mx)}}
    models.forEach((m,k)=>m.forEach(o=>{if(!o)return;o.count=n[k];o.visible=n[k]>0;o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true}));near.value.set(tx,tz,r)}
  

  /* ---- road, water, buildings, signs and guardrails: all in place once, shown as they come near ---- */
  let group=null,fixed=[];
  const nr=i=>{const p=Math.max(0,i-1),q=Math.min(R.n-1,i+1),dx=R.x[q]-R.x[p],dz=R.z[q]-R.z[p],l=Math.hypot(dx,dz)||1;return[-dz/l,dx/l]};
  const at=(i,o,y)=>{const n=nr(i);return[R.x[i]+n[0]*o,R.y[i]+R.bank[i]*clamp(o,-HW-1,HW+1)+y,R.z[i]+n[1]*o]};
  const inside=(l,d)=>(l||[]).some(e=>d>=e[0]&&d<=e[1]);
  const put=(o,far)=>{const g=o.geometry;if(g&&!g.boundingSphere)g.computeBoundingSphere();const s=o.isGroup?{center:o.position,radius:3}:g.boundingSphere;fixed.push({o,x:s.center.x,z:s.center.z,r:s.radius+far});group.add(o)};
  const bend=i=>{const a=nr(clamp(i-5,0,R.n-1)),b=nr(clamp(i+5,0,R.n-1));return a[0]*b[1]-a[1]*b[0]}; // above zero: turning right
  function road(){const tar=C(P.road),sho=C(P.shoulder),yel=C('#d9a02f'),wht=C('#e4e2da'),done=new Map(),B2=[];
    // the way back lies on the way out for most of the ride: draw it once
    const key=(x,z)=>Math.floor(x/20)+','+Math.floor(z/20),skip=new Uint8Array(R.n);for(let i=0;i<R.n;i++){const X=Math.floor(R.x[i]/20),Z=Math.floor(R.z[i]/20);let m=9;for(let a=X-1;a<=X+1;a++)for(let b=Z-1;b<=Z+1;b++)for(const k of done.get(a+','+b)||[])if(i-k>40)m=Math.min(m,Math.hypot(R.x[k]-R.x[i],R.z[k]-R.z[i]));if(m<2.9)skip[i]=1;push(done,key(R.x[i],R.z[i]),i)}
    for(let a=0;a<R.n-1;a+=40){const rd=new K.Land(),vg=new K.Land(),ln=new Geo();for(let i=a;i<Math.min(R.n-1,a+40);i++){if(skip[i]&&skip[i+1])continue;const d=i*STEP,strip=(g,o1,y1,o2,y2,c,k)=>g.quad(at(i,o1,y1),at(i,o2,y2),at(i+1,o2,y2),at(i+1,o1,y1),c,k),lot=s=>LOOK.inSite(...LOOK.xz(at(i,6*s,0)));strip(rd,-HW,0,HW,0,tar,1);
        for(const s of[-1,1])if(!lot(s)){strip(rd,HW*s,0,(HW+.3)*s,-.03,sho);strip(vg,(HW+.3)*s,-.03,(HW+1.1)*s,-.4,pal.verge)}
        if(!inside(S.props.bare,d)){if(!(lot(1)&&lot(-1)))strip(ln,-.06,.02,.06,.02,yel);if(inside(S.props.edge,d))for(const s of[-1,1])if(bend(i)*s>.1)strip(ln,3.12*s,.02,3.22*s,.02,wht)}}
      if(rd.p.length){const m=rd.mesh(K.roadM);m.receiveShadow=true;put(m,1500)}if(vg.p.length)put(vg.mesh(K.groundM),500);if(ln.p.length){const m=ln.mesh(false);m.material=lineMat;m.renderOrder=1;put(m,500)}}}
  function water(){const g=new Geo(),c=C(P===SEASONS.winter?'#dbe6ee':P===SEASONS.autumn?'#4b6d82':'#3a6f92');S.water.forEach(([,o,holes],i)=>{const y=S.lv[i];if(y===null)return;const V=l=>l.map(q=>new T.Vector2(q[0],q[1])),a=V(o),h=holes.map(V),all=a.concat(...h);for(const f of T.ShapeUtils.triangulateShape(a,h)){const[p,q,r]=f.map(k=>all[k]),up=(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x)<0;g.tri(...(up?[p,q,r]:[p,r,q]).flatMap(e=>[e.x,y,e.y]),c)}});if(!g.p.length)return;const m=g.mesh(false),n=m.geometry.attributes.normal;for(let i=0;i<n.count;i++)n.setXYZ(i,0,1,0);m.material=K.waterM;m.frustumCulled=false;group.add(m)}
  const wood=()=>P===SEASONS.winter?'#eef2f6':null;
  function buildings(){for(const b of S.build){const g=new Geo(),o=b.outline,n=o.length,q=h2(o[0][0]|0,o[0][1]|0),wall=C(b.use==='house'?'#b9a78c':['#5b4636','#6e5642','#4a3b30'][q*3|0]),top=C(wood()||['#4a4a4b','#5a4a40','#575d5f'][(q*31|0)%3]),win=C('#2b3b4a'),y0=b.base-.8,cx=o.reduce((s,v)=>s+v[0],0)/n,cz=o.reduce((s,v)=>s+v[1],0)/n;let e=b.eave,r=b.ridge;const L=b.roof==='gable'&&b.ridge_line?b.ridge_line:null;if(r-e>5)e=r-4;
      const lift=(x,z)=>{if(!L)return e;const dx=L[1][0]-L[0][0],dz=L[1][1]-L[0][1],l=Math.hypot(dx,dz)||1,d=Math.abs((x-L[0][0])*dz-(z-L[0][1])*dx)/l;return d<.6?r:e};
      for(let i=0;i<n;i++){const a=o[i],c=o[(i+1)%n],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l<.3)continue;g.quad([a[0],y0,a[1]],[c[0],y0,c[1]],[c[0],e,c[1]],[a[0],e,a[1]],wall);
        const ux=(c[0]-a[0])/l,uz=(c[1]-a[1])/l,sg=((a[0]+c[0])/2-cx)*uz-((a[1]+c[1])/2-cz)*ux>0?1:-1,ox=uz*sg*.05,oz=-ux*sg*.05;if(l>3&&e-b.base>1.9)for(let k=0,m=Math.max(1,Math.floor(l/3.4));k<m;k++){const s=(k+.5)*l/m,y=b.base+1;g.quad([a[0]+ux*(s-.5)+ox,y,a[1]+uz*(s-.5)+oz],[a[0]+ux*(s+.5)+ox,y,a[1]+uz*(s+.5)+oz],[a[0]+ux*(s+.5)+ox,y+.9,a[1]+uz*(s+.5)+oz],[a[0]+ux*(s-.5)+ox,y+.9,a[1]+uz*(s-.5)+oz],win)}
        if(L){// each eave wall slopes up to the ridge; each end wall gets its triangle
          const mx0=(a[0]+c[0])/2,mz0=(a[1]+c[1])/2,A=L[0],B=L[1],dA=Math.hypot(A[0]-mx0,A[1]-mz0),dB=Math.hypot(B[0]-mx0,B[1]-mz0),par=Math.abs(ux*(B[0]-A[0])+uz*(B[1]-A[1]))/(Math.hypot(B[0]-A[0],B[1]-A[1])||1)>.7,f=(A[0]-a[0])*ux+(A[1]-a[1])*uz<(B[0]-a[0])*ux+(B[1]-a[1])*uz,p=f?A:B,q2=f?B:A;
          if(par)g.quad([a[0]+ox*6,e-.1,a[1]+oz*6],[c[0]+ox*6,e-.1,c[1]+oz*6],[q2[0],r,q2[1]],[p[0],r,p[1]],top);else{const t=dA<dB?A:B;g.tri(a[0],e,a[1],c[0],e,c[1],t[0],r-.05,t[1],wall)}}}
      if(!L){const v=o.map(p=>new T.Vector2(p[0],p[1])),hy=p=>{if(b.roof!=='shed')return r>e+.2&&b.roof==='complex'?(e+r)/2:e;const a=o[0],c=o[1],l=Math.hypot(c[0]-a[0],c[1]-a[1])||1,w=Math.max(...o.map(s=>Math.abs((s[0]-a[0])*(c[1]-a[1])-(s[1]-a[1])*(c[0]-a[0]))/l))||1;return mix(e,Math.min(r,e+w*.45),Math.abs((p.x-a[0])*(c[1]-a[1])-(p.y-a[1])*(c[0]-a[0]))/l/w)};for(const f of T.ShapeUtils.triangulateShape(v,[]))g.tri(...f.flatMap(i=>[v[i].x,hy(v[i])+.05,v[i].y]),top);for(let i=0;i<n;i++){const a=v[i],c=v[(i+1)%n];g.quad([a.x,e-.02,a.y],[c.x,e-.02,c.y],[c.x,hy(c)+.05,c.y],[a.x,hy(a)+.05,a.y],wall)}}
      put(g.mesh(true),700)}}
  /* signs, as the photos show them */
  const tex=new Map(),panel=(key,w,h,f)=>{if(!tex.has(key))tex.set(key,new T.MeshLambertMaterial({map:K.paint(w,h,f),alphaTest:.5,side:T.DoubleSide}));return tex.get(key)};
  const F='Arial,sans-serif',SIGN={
    speed:n=>[.6,.75,2,panel('s'+n,192,240,(x,w,h)=>{x.fillStyle='#1d211f';x.fillRect(0,0,w,h);x.strokeStyle='#e9e9e4';x.lineWidth=5;x.strokeRect(9,9,w-18,h-18);x.fillStyle='#fff';x.textAlign='center';x.font='800 26px '+F;x.fillText('MAXIMUM',w/2,52);x.font='800 116px '+F;x.fillText(n,w/2,158);x.font='700 34px '+F;x.fillText('km/h',w/2,208)})],
    max:n=>[.6,.75,2.1,panel('m'+n,192,240,(x,w,h)=>{x.fillStyle='#f4f4f0';x.fillRect(0,0,w,h);x.strokeStyle='#111';x.lineWidth=6;x.strokeRect(9,9,w-18,h-18);x.fillStyle='#111';x.textAlign='center';x.font='800 28px '+F;x.fillText('MAXIMUM',w/2,62);x.font='800 124px '+F;x.fillText(n,w/2,186)})],
    diamond:t=>[.85,.85,2,panel('d'+(t||''),256,256,(x,w)=>{x.clearRect(0,0,w,w);x.translate(w/2,w/2);x.rotate(Math.PI/4);x.fillStyle='#f0b01e';x.fillRect(-88,-88,176,176);x.strokeStyle='#171717';x.lineWidth=6;x.strokeRect(-78,-78,156,156);x.rotate(-Math.PI/4);if(t==='turtle'){x.fillStyle='#171717';x.beginPath();x.ellipse(0,0,44,28,0,0,7);x.fill();x.beginPath();x.arc(54,-6,12,0,7);x.fill();for(const e of[-26,24])x.fillRect(e,20,12,16)}})],
    stop:()=>[.75,.75,2.2,panel('stop',256,256,(x,w)=>{x.clearRect(0,0,w,w);const o=(r,c)=>{x.fillStyle=c;x.beginPath();for(let i=0;i<8;i++){const a=(i+.5)*Math.PI/4;x.lineTo(w/2+Math.cos(a)*r,w/2+Math.sin(a)*r)}x.fill()};o(126,'#fff');o(116,'#b8141b');x.fillStyle='#fff';x.textAlign='center';x.font='800 62px '+F;x.fillText('ARRÊT',w/2,150)})],
    chevron:f=>[.6,.9,1.6,panel('c'+(f>0),128,192,(x,w,h)=>{x.fillStyle='#f0b01e';x.fillRect(0,0,w,h);if(f<0){x.translate(w,0);x.scale(-1,1)}x.strokeStyle='#151515';x.lineWidth=34;x.beginPath();x.moveTo(26,-6);x.lineTo(92,h/2);x.lineTo(26,h+6);x.stroke()})],
    info:()=>[1.5,1,1.6,panel('info',384,256,(x,w,h)=>{x.fillStyle='#26221f';x.fillRect(0,0,w,h);x.fillStyle='#d6d2c6';for(let i=0;i<5;i++)x.fillRect(34,52+i*34,w-90-i*36,9)})],
    board:(a,b)=>[2.4,1.05,1.7,panel('b'+a,1024,448,(x,w,h)=>{x.fillStyle='#17302f';x.fillRect(0,0,w,h);x.fillStyle='#5fa52f';x.beginPath();x.moveTo(0,0);x.lineTo(w*.42,0);x.lineTo(w*.35,46);x.lineTo(0,46);x.fill();x.fillStyle='#fff';[a,b].forEach((t,c)=>t.split('|').forEach((l,i)=>{let s=74;do{x.font='800 '+s+'px '+F;s-=3}while(x.measureText(l).width>w/2-60);x.fillText(l,40+c*w/2,150+i*88)}));x.fillStyle='#b9bfba';x.fillRect(0,330,w,h-330)})]};
  function signs(){const dark=C('#2b2723');const stand=(d,s,[W,H,y,m],o=4.9)=>{const i=clamp(Math.round(d/STEP),1,R.n-2),p=at(i,s*(o+W/2-.4),0),g=new T.Group(),a=new T.Mesh(new T.PlaneGeometry(W,H),m),ry=Math.atan2(-(R.x[i+1]-R.x[i-1]),-(R.z[i+1]-R.z[i-1]));p[1]=height(p[0],p[2]);a.position.y=y;a.castShadow=true;g.add(a);for(const e of W>1.2?[-W*.42,W*.42]:[0]){const q=new T.Mesh(postGeo,postM);q.scale.set(1.1,(y+H*.4+.3)/2.6,1.1);q.position.set(e,(y+H*.4+.3)/2-.3,-.07);q.castShadow=true;g.add(q)}g.position.set(...p);g.rotation.y=ry;put(g,350)};
    for(const[d,s,k,...r]of S.props.signs||[])stand(d,s,SIGN[k](...r),k==='board'?5.6:4.9);for(let k=1;k*1000<R.len;k++)stand(k*1000,1,[.9,.56,1.7,kmSign(k)],4.7);
    // toilet and ticket huts: black boards, red gable roof and door; map shelters: dark frame, park map
    for(const[x,z,k,t]of S.props.huts||[]){const g=new Geo(),y=Math.min(height(x-1,z),height(x+1,z),height(x,z+1),height(x,z-1)),n=nearest(x,z,4),ry=n?Math.atan2(R.x[n.i|0]-x,R.z[n.i|0]-z):t;if(k==='hut')g.stamp(HUT,x,y-.1,z,1,1,ry,[C('#24211f'),C(P===SEASONS.winter?'#eef2f6':'#93231d'),C('#a3281f'),C('#1c5fa8')]);else g.stamp(KIOSK,x,y-.1,z,1,1,ry,[dark,C('#3f6b46'),C('#cfd9c2')]);put(g.mesh(true),450)}}
  const HUT=shape([[box(1.9,2.5,1.9,0,1.25,0),0],[roof(2.6,1.05,2.7,2.45),1],[box(.85,2,.06,0,1.05,.96),2],[box(.22,.22,.05,.62,1.6,.96),3]]),KIOSK=shape([[box(.14,2.7,.14,-1.5,1.35,0),0],[box(.14,2.7,.14,1.5,1.35,0),0],[box(3.4,.12,1.3,0,2.75,.1).rotateX(.08),0],[box(3.5,.1,.08,0,2.74,.78),1],[box(2.3,1.3,.07,0,1.45,0),2]]);
  const postM=new T.MeshLambertMaterial({color:C('#2f2a26')});
  /* W-beam guardrails where the photos show them */
  function rails(){for(const[a,b,s,k]of S.props.rails||[]){const g=new Geo(),beam=C(k==='dark'?'#3f3b39':'#a9afb2'),pc=C(k==='steel'?'#8b9296':'#6a4a36'),cap=C(k==='wood'?'#ddd8cc':'#6a4a36'),i0=Math.floor(a/STEP),i1=Math.ceil(b/STEP),pt=(i,o,y)=>{const p=at(i,s*o,0);p[1]=Math.max(p[1]-.25,height(p[0],p[2]))+y;return p},prof=[[.44,0],[.52,.06],[.6,0],[.68,.06],[.76,0]];
      for(let i=i0;i<=i1;i++){const p=pt(i,4.75,0),n=nr(i),r=Math.atan2(-n[1],n[0]);g.stamp(RP,p[0],p[1]-.4,p[2],1,1,r,[pc,cap]);if(i===i1)break;for(let q=0;q<4;q++)g.quad(pt(i,4.6-prof[q][1],prof[q][0]),pt(i+1,4.6-prof[q][1],prof[q][0]),pt(i+1,4.6-prof[q+1][1],prof[q+1][0]),pt(i,4.6-prof[q+1][1],prof[q+1][0]),beam)}put(g.mesh(true),450)}}
  const RP=shape([[box(.17,1.1,.2,0,.55,0),0],[box(.18,.1,.21,0,1.12,0),1]]);
  function walls(){for(const[k,l]of S.props.walls||[]){if(R.site&&l.some(q=>LOOK.inSite(q[0],q[1])))continue;const p=line(l.flat(),2),v=[],u=[];let d=0;const T4=p.map(q=>{const a=height(q[0]+q[2]*1.3,q[1]+q[3]*1.3),b=height(q[0]-q[2]*1.3,q[1]-q[3]*1.3);return[Math.max(a,b)+(k==='wall'?.75:.45),Math.min(a,b)-.5]});
      for(let i=0;i+1<p.length;i++){const a=p[i],b=p[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]),u0=d/4,u1=(d+L)/4;d+=L;const Q=(q,o,y)=>[q[0]+q[2]*o,y,q[1]+q[3]*o],f=(A,B,C1,D,U)=>{v.push(...A,...B,...C1,...A,...C1,...D);u.push(...U[0],...U[1],...U[2],...U[0],...U[2],...U[3])};for(const o of[-.25,.25])f(Q(a,o,T4[i][1]),Q(b,o,T4[i+1][1]),Q(b,o,T4[i+1][0]),Q(a,o,T4[i][0]),[[u0,T4[i][1]],[u1,T4[i+1][1]],[u1,T4[i+1][0]],[u0,T4[i][0]]]);f(Q(a,-.3,T4[i][0]),Q(b,-.3,T4[i+1][0]),Q(b,.3,T4[i+1][0]),Q(a,.3,T4[i][0]),[[u0,0],[u1,0],[u1,.2],[u0,.2]])}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.computeVertexNormals();const o=new T.Mesh(g,K.stoneM);o.castShadow=o.receiveShadow=true;put(o,500)}}
  /* side roads and small mapped things, one 200 m square at a time */
  function sides(){if(!useMap||!MAP.ch)return;for(const[k,c]of MAP.ch){if(!c.roads.length&&!c.nodes.length)continue;const[a,b]=k.split(',').map(Number);if(roadDist((a+.5)*CH,(b+.5)*CH)>420)continue;const g=new Geo(),ex=[];g.RD=new K.Land();g.TR=null;putMap(g,{...c,water:[],build:[]},ex);const ty=c.nodes.length?700:600;if(g.p.length)put(g.mesh(true),ty);if(g.RD.p.length)put(g.RD.mesh(K.roadM),ty)}}
  /* grass along the edge and low plants under the trees: the scan can't see these, so they are only a texture for the ground close by */
  let brush=null,brushAt=-1e9;const tuftG=K.cards([0,1].map(i=>({o:[0,.5,0],a:[Math.cos(i*1.57),0,Math.sin(i*1.57)],b:[0,.5,0],c:[0,-3,0],k:1})));
  const paved=(x,z)=>S.pave.some(p=>x>p.x0&&x<p.x1&&z>p.z0&&z<p.z1&&p.in(x,z));
  function verge(i0){if(brush){scene.remove(brush);brush.children.forEach(o=>{o.geometry.dispose();o.dispose()})}brush=new T.Group();brushAt=i0;scene.add(brush);if(P===SEASONS.winter)return;const a=Math.max(0,i0-10),b=Math.min(R.n-1,i0+34),tu=[],fe=[],tint=new T.Color();
    for(let i=a;i<b;i++)for(const s of[-1,1]){if(LOOK.inSite(...LOOK.xz(at(i,6*s,0))))continue;for(let k=0;k<4;k++){const q=h2(i*3+k,s*11+k),p=at(i,s*(3.95+2.6*q*q),0),j=h2(i+k*9,s)*4.4;p[0]+=nr(i)[1]*j;p[2]-=nr(i)[0]*j;const n=nearest(p[0],p[2]);if(n&&n.d<3.85||nearRoad(p[0],p[2],.6)||paved(p[0],p[2]))continue;const h=.14+.34*q*q;tu.push({x:p[0],y:n&&n.d<4.7?n.y-.12:height(p[0],p[2])-.03,z:p[2],w:.4+h*.6,h,r:q*20,c:tint.copy(pal.verge).multiplyScalar(1.4+.7*h2(i,k)).clone()})}
      for(let k=0;k<5;k++){const q=h2(i*5+k,s*17+k*3),p=at(i,s*(5.9+9*q*q),0);if(q>.9||nearRoad(p[0],p[2],2)||canopy(p[0],p[2])<4||paved(p[0],p[2]))continue;const n=nearest(p[0],p[2]);if(n&&n.d<5.8)continue;const y=height(p[0],p[2]),sl=Math.abs(height(p[0]+1,p[2])-y)+Math.abs(height(p[0],p[2]+1)-y);if(sl>1)continue;fe.push({x:p[0],y:y-.08,z:p[2],w:.8+1.1*h2(k,i),h:.5+1.1*h2(i,k*3),r:q*40,c:pal.leaf[(i+k)%5]})}}
    const ball=new T.Sphere(new T.Vector3(R.x[a+b>>1],R.y[a+b>>1],R.z[a+b>>1]),140);if(tu.length)brush.add(K.inst(tuftG,K.tuftM,tu,ball));if(fe.length)brush.add(K.inst(K.KIND[5].leaf,K.M.leaf,fe,ball,true))}

  function clear(){if(group){scene.remove(group);group.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry&&o.geometry!==postGeo)o.geometry.dispose()});group=null}if(brush){scene.remove(brush);brush=null}nodes.clear();want=[];cells=[];models=[];fixed=[]}
  /* everything again: a new ride or a new season */
  function dressed(){clear();if(!R||!R.scan)return;group=new T.Group();scene.add(group);const sn=P===SEASONS.winter,dim=(c,k)=>c.clone().multiplyScalar(k);
    pal={verge:C(P.verge),mud:C(sn?'#cfd9e2':'#4b4a3a'),water:C(sn?'#dbe6ee':'#5d8296'),fir:C(P.fir),pine:C(sn?P.fir:'#5c7a4c'),leaf:P.leaf.map(h=>P===SEASONS.summer?C(h).clone().multiply(new T.Color(.70,.84,.82)):C(h)),lit:sn?0:1,card:sn?1.15:1.12};
    const field=sn?['#f1f4f7','#e9eef4','#dfe6ee','#f4f6f8']:P===SEASONS.autumn?['#a99a5c','#8f8a52','#7c8350','#b59f63']:['#87996a','#768d62','#98a175','#a7a27c'];field.forEach((h,i)=>fc[i].set(C(h).r,C(h).g,C(h).b));
    const far=C(P.low);scene.fog.near=500;scene.fog.far=21000;sky.material.uniforms.fo.value=0;cam.far=26000;cam.updateProjectionMatrix();
    // paved places drawn by hand from the map and the pictures: the ground dips under them
    S.pave=[];const poly=p=>({x0:Math.min(...p.map(q=>q[0])),x1:Math.max(...p.map(q=>q[0])),z0:Math.min(...p.map(q=>q[1])),z1:Math.max(...p.map(q=>q[1])),in:(x,z)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if(p[i][1]>z!==p[j][1]>z&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;return c}});
    if(R.site)S.pave.push(poly(R.site.paved));if(useMap)for(const a of MAP.areas)if(a[0]==='parking'){const p=[];for(let i=0;i<a[1][0].length;i+=2)p.push([a[1][0][i],a[1][0][i+1]]);S.pave.push(poly(p))}
    root=[];const x0=Math.floor((R.box[0]-15000)/8192)*8192,z0=Math.floor((R.box[2]-15000)/8192)*8192;for(let x=x0;x<R.box[1]+15000;x+=8192)for(let z=z0;z<R.box[3]+15000;z+=8192)root.push([x,z]);
    lastX=lastZ=tx=tz=1e9;brushAt=-1e9;road();water();buildings();signs();rails();walls();sides();plant()}
  /* called every frame */
  function step(x,z,all){if(!R.scan||!group)return;if(all||Math.hypot(x-lastX,z-lastZ)>7){lastX=x;lastZ=z;plan();for(const f of fixed)f.o.visible=Math.hypot(f.x-x,f.z-z)<f.r;trees(all)}const i=Math.round(st.d/STEP);if(Math.abs(i-brushAt)>=8)verge(i);make(all?1e9:3)}
  return{open,setup,land,onto,height,tilt,dressed,step,flush:()=>make(1e9),get S(){return S},stat:()=>({nodes:[...nodes.values()].filter(q=>q.o&&q.o.visible).length,built:nodes.size,wait:want.length})};
})();
