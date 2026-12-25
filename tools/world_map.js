/* ---------- Real map: roads, water, woods and buildings from OpenStreetMap, in metres from the route's start ---------- */
let MAP=null,useMap=false;
const demH=(x,z)=>{const D=MAP.dem,u=clamp((x-D.x0)/D.c,0,D.w-1.01),v=clamp((z-D.z0)/D.c,0,D.h-1.01),i=u|0,j=v|0,a=u-i,b=v-j,k=j*D.w+i,A=D.a;return mix(mix(A[k],A[k+1],a),mix(A[k+D.w],A[k+D.w+1],a),b)/4};
const fineW=(x,z)=>{const D=MAP.fine;return D?sm(0,160,Math.min(x-D.x0,D.x0+(D.w-1)*D.c-x,z-D.z0,D.z0+(D.h-1)*D.c-z)):0},fineH=(x,z)=>{const D=MAP.fine,u=clamp((x-D.x0)/D.c,0,D.w-1.01),v=clamp((z-D.z0)/D.c,0,D.h-1.01),i=u|0,j=v|0,a=u-i,b=v-j,k=j*D.w+i,A=D.a;return mix(mix(A[k],A[k+1],a),mix(A[k+D.w],A[k+D.w+1],a),b)/16};
const inBox=(x,z)=>useMap&&x>MAP.box[0]&&x<MAP.box[1]&&z>MAP.box[2]&&z<MAP.box[3];
const mapped=(x,z)=>useMap?sm(0,260,Math.min(x-MAP.box[0],MAP.box[1]-x,z-MAP.box[2],MAP.box[3]-z)):0; // fades to invented hills at the edge
const CLS=['','farmland','wood','yard','residential','grass','farmyard','cemetery','quarry','vineyard','parking','wet','water','rink','industrial','religious','clear'];
const push=(m,k,v)=>{const l=m.get(k);l?l.push(v):m.set(k,[v])};
const cell=(x,z)=>clamp(Math.floor(z/Q)-MAP.j0,0,MAP.gh-1)*MAP.gw+clamp(Math.floor(x/Q)-MAP.i0,0,MAP.gw-1);
function near(G,x,z){const u=clamp(x/Q-MAP.i0-.5,0,MAP.gw-1.01),v=clamp(z/Q-MAP.j0-.5,0,MAP.gh-1.01),i=u|0,j=v|0,k=j*MAP.gw+i,a=u-i,b=v-j;return mix(mix(G[k],G[k+1],a),mix(G[k+MAP.gw],G[k+MAP.gw+1],a),b)} // cells to the nearest water or road
function spread(w,h,D,id){const f=(k,o,c)=>{if(D[o]+c<D[k]){D[k]=D[o]+c;if(id)id[k]=id[o]}};for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=j*w+i;if(i)f(k,k-1,1);if(j){f(k,k-w,1);if(i)f(k,k-w-1,1.414);if(i<w-1)f(k,k-w+1,1.414)}}for(let j=h-1;j>=0;j--)for(let i=w-1;i>=0;i--){const k=j*w+i;if(i<w-1)f(k,k+1,1);if(j<h-1){f(k,k+w,1);if(i<w-1)f(k,k+w+1,1.414);if(i)f(k,k+w-1,1.414)}}return D}
function carve(x,z){let b=0;const X=Math.floor(x/60),Z=Math.floor(z/60);for(let i=X-1;i<=X+1;i++)for(let j=Z-1;j<=Z+1;j++)for(const s of MAP.wh.get(i+','+j)||[]){const d=Math.hypot(s[0]-x,s[1]-z),r=s[2]/2;b=Math.max(b,(s[2]>5?1.7:.95)*(1-sm(r,r+13,d)))}return b}
function line(p,step){const o=[];for(let i=2;i<p.length;i+=2){const l=Math.hypot(p[i]-p[i-2],p[i+1]-p[i-1]),n=Math.max(1,Math.ceil(l/step));for(let k=0;k<n;k++)o.push([mix(p[i-2],p[i],k/n),mix(p[i-1],p[i+1],k/n)])}o.push([p[p.length-2],p[p.length-1]]);
  return o.map((q,i)=>{const a=o[Math.max(0,i-1)],b=o[Math.min(o.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[q[0],q[1],-(b[1]-a[1])/l,(b[0]-a[0])/l]})}
function prepMap(){
  for(const D of[MAP.dem,MAP.fine])if(D&&!D.a){const s=atob(D.d),n=s.length/2,a=new Int16Array(n);for(let i=0;i<n;i++)a[i]=s.charCodeAt(i*2)|s.charCodeAt(i*2+1)<<8;D.a=a;D.d=''}const M=MAP,key=(x,z)=>Math.floor(x/CH)+','+Math.floor(z/CH);M.wh=new Map();M.ch=new Map();useMap=true;
  const at=(x,z)=>{const k=key(x,z);return M.ch.get(k)||M.ch.set(k,{roads:[],water:[],build:[],nodes:[]}).get(k)};
  // land cover, one value per 12.5 m ground cell
  const i0=Math.floor(M.box[0]/Q),j0=Math.floor(M.box[2]/Q),w=Math.ceil(M.box[1]/Q)-i0,h=Math.ceil(M.box[3]/Q)-j0,g=new Uint8Array(w*h),c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});
  const lay=(cls,draw)=>{x.clearRect(0,0,w,h);x.fillStyle='#f00';draw();const d=x.getImageData(0,0,w,h).data;for(let i=0;i<g.length;i++)if(d[i*4+3]>127)g[i]=cls};
  const poly=rs=>{x.beginPath();for(const p of rs){for(let i=0;i<p.length;i+=2)x[i?'lineTo':'moveTo'](p[i]/Q-i0,p[i+1]/Q-j0);x.closePath()}x.fill('evenodd')};
  const mid=p=>{let a=0,b=0;for(let i=0;i<p.length;i+=2){a+=p[i];b+=p[i+1]}return[a/p.length*2,b/p.length*2]};
  M.i0=i0;M.j0=j0;M.gw=w;M.gh=h;M.rd=new Float32Array(w*h).fill(99);for(const[rw,,,p]of M.roads)if(rw>3)for(const q of line(p,6)){const a=Math.floor(q[0]/Q)-i0,b=Math.floor(q[1]/Q)-j0;if(a>=0&&b>=0&&a<w&&b<h)M.rd[b*w+a]=0}spread(w,h,M.rd);
  for(const n of['clear','farmland','vineyard','residential','wood','farmyard','industrial','religious','grass','cemetery','quarry','wet','parking','rink','water']){
    if(n==='farmyard')lay(3,()=>{for(const b of M.build){const q=mid(b[2]);x.beginPath();x.arc(q[0]/Q-i0,q[1]/Q-j0,24/Q,0,7);x.fill()}});
    lay(CLS.indexOf(n),()=>{for(const a of M.areas)if(a[0]===n)poly(a[1])})}
  M.wid=new Uint16Array(w*h);M.wd=new Float32Array(w*h).fill(99);const lakes=M.areas.filter(a=>a[0]==='water'),lv=[];
  lakes.forEach((a,n)=>{let u0=1e9,u1=0,v0=1e9,v1=0;for(const p of a[1])for(let i=0;i<p.length;i+=2){const u=p[i]/Q-i0,v=p[i+1]/Q-j0;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)}u0=clamp(Math.floor(u0),0,w-1);v0=clamp(Math.floor(v0),0,h-1);const W=clamp(Math.ceil(u1)-u0+1,1,w-u0),H=clamp(Math.ceil(v1)-v0+1,1,h-v0);x.clearRect(u0,v0,W,H);poly(a[1]);const d=x.getImageData(u0,v0,W,H).data;for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(d[(j*W+i)*4+3]>(M.levels?70:127)){const k=(j+v0)*w+i+u0;M.wid[k]=n+1;M.wd[k]=0}});
  if(M.levels){spread(w,h,M.wd,M.wid);let a=new Float32Array(w*h);for(let i=0;i<a.length;i++)a[i]=M.wid[i]?M.levels[M.wid[i]-1]:0;for(let n=0;n<8;n++){const b=a.slice();for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){const k=j*w+i;if(M.wd[k]>9)continue;b[k]=(a[k]*2+a[k-1]+a[k+1]+a[k-w]+a[k+w])/6}a=b}M.lv=a;M.level=[]}else if(R.forest){ // water level: no depths or heights in the map, so sit each lake low in its surroundings and below the road
    lakes.forEach((a,n)=>{const l=[];let rb=1/0;for(let i=0;i<g.length;i++)if(M.wid[i]===n+1){const q=land((i%w+i0+.5)*Q,((i/w|0)+j0+.5)*Q);l.push(q.h);if(q.d<70)rb=Math.min(rb,q.b)}l.sort((p,q)=>p-q);if(l.length)lv[n+1]=Math.min(l[l.length*.12|0]-1,rb-2.5)});
    spread(w,h,M.wd,M.wid);M.level=lv}
  M.cls=(X,Z)=>{const i=Math.floor(X/Q)-i0,j=Math.floor(Z/Q)-j0;return i<0||j<0||i>=w||j>=h?0:g[j*w+i]};
  for(const[w,p]of M.water){const l=line(p,7);for(let i=0;i<l.length;i++){push(M.wh,Math.floor(l[i][0]/60)+','+Math.floor(l[i][1]/60),[l[i][0],l[i][1],w]);if(i&&inBox(l[i][0],l[i][1]))at(l[i][0],l[i][1]).water.push([l[i-1],l[i],w])}}
  for(const[w,dirt,name,p]of M.roads){const l=line(p,6);for(let i=1;i<l.length;i++)if(inBox(l[i][0],l[i][1]))at(l[i][0],l[i][1]).roads.push([l[i-1],l[i],w,dirt])}
  M.build.forEach((b,i)=>{const q=mid(b[2]);b.m=q;b.id=i;if(!inBox(...q))return;at(...q).build.push(b)});
  for(const n of M.nodes)if(inBox(n[1],n[2]))at(n[1],n[2]).nodes.push(n);
  // garden trees are a guess: the map has the houses, not what grows beside them
  for(const b of M.build){if(!/detached|house|yes|farm/.test(b[0])||R.forest||R.scan||!inBox(...b.m))continue;for(let k=0;k<3;k++){const a=h2(b.id,k)*6.28,r=12+h2(b.id,k+7)*13,X=b.m[0]+Math.cos(a)*r,Z=b.m[1]+Math.sin(a)*r;if(M.build.some(o=>Math.hypot(o.m[0]-X,o.m[1]-Z)<10.5)||nearRoad(X,Z,5.5)||land(X,Z).d<8)continue;at(X,Z).nodes.push(['yard',X,Z])}}
}
function nearRoad(x,z,r,back){if(!useMap||!MAP)return null;let H=MAP.rh;if(!H){H=MAP.rh=new Map();for(const c of MAP.ch.values())for(const s of c.roads){const k=Math.floor((s[0][0]+s[1][0])/64)*65536+Math.floor((s[0][1]+s[1][1])/64);const l=H.get(k);l?l.push(s):H.set(k,[s])}}const e=r+8,a=Math.floor((x-e)/32),b=Math.floor((z-e)/32),a1=Math.floor((x+e)/32),b1=Math.floor((z+e)/32);let m=r,f=null;for(let i=a;i<=a1;i++)for(let j=b;j<=b1;j++){const c=useMap&&H.get(i*65536+j);if(c)for(const s of c){const d=Math.hypot((s[0][0]+s[1][0])/2-x,(s[0][1]+s[1][1])/2-z)-s[2]/2;if(d<m){m=d;f=s}}}return f}

