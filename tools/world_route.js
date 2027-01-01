let PRACTICE=false; // "Try it": a plain ride, with none of the surprises
{
const $=i=>document.getElementById(i),T=window.THREE;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const say=t=>{$('msg').textContent=t||'';$('msg').hidden=!t};
const store={get(k){try{return JSON.parse(localStorage.getItem('gpxride.'+k))}catch(e){return null}},set(k,v){try{localStorage.setItem('gpxride.'+k,JSON.stringify(v))}catch(e){}}};
if(!T){say('The 3D library did not load. Check the connection and reload.');throw Error('no three')}

/* ---------- Route: GPX -> metres -> an even 5 m path ---------- */
const STEP=5,MASS=85,CRR=.004,CDA=.32,RHO=1.2;
let R=null; // {name,n,x,z,e,y,len,up,hash,coarse}
function parseGpx(text){
  const doc=new DOMParser().parseFromString(text,'text/xml');
  let p=[...doc.getElementsByTagNameNS('*','trkpt')];if(p.length<2)p=[...doc.getElementsByTagNameNS('*','rtept')];
  if(p.length<2)throw Error('That file has no track or route in it.');
  const nm=[...doc.getElementsByTagNameNS('*','trk'),...doc.getElementsByTagNameNS('*','rte')].map(t=>[...t.children].find(c=>c.localName==='name')).find(Boolean);
  const la0=+p[0].getAttribute('lat'),lo0=+p[0].getAttribute('lon'),k=111195,c=Math.cos(la0*Math.PI/180);
  let any=false;
  const pts=p.map(q=>{const e=q.getElementsByTagNameNS('*','ele')[0];const v=e?parseFloat(e.textContent):NaN;if(!isNaN(v))any=true;
    return[(+q.getAttribute('lon')-lo0)*k*c,-(+q.getAttribute('lat')-la0)*k,v]}).filter(q=>isFinite(q[0])&&isFinite(q[1]));
  let last=(pts.find(q=>!isNaN(q[2]))||[0,0,0])[2];for(const q of pts){if(isNaN(q[2]))q[2]=last;last=q[2]}
  return{name:nm?nm.textContent.trim():'',pts,flat:!any};
}
function gauss(a,s){const r=Math.ceil(s*2.5),w=[];for(let i=-r;i<=r;i++)w.push(Math.exp(-i*i/(2*s*s)));
  const o=new Float64Array(a.length),n=a.length;for(let i=0;i<n;i++){const q=Math.min(r,i,n-1-i);let t=0,u=0;for(let j=-q;j<=q;j++){t+=a[i+j]*w[j+r];u+=w[j+r]}o[i]=t/u}return o}
function buildRoute(src){
  const P=src.pts,x=[],z=[],e=[];let carry=0;
  if(src.velo)VELO.line(x,z,e);else for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<.01)continue;
    let s=carry;for(;s<d;s+=STEP){const t=s/d;x.push(mix(a[0],b[0],t));z.push(mix(a[1],b[1],t));e.push(mix(a[2],b[2],t))}carry=s-d}
  if(x.length<40)throw Error('That route is too short to ride.');
  const r={name:src.name||'My route',flat:src.flat,n:x.length,velo:src.velo,x:src.velo?Float64Array.from(x):gauss(x,src.scan?.8:2.4),z:src.velo?Float64Array.from(z):gauss(z,src.scan?.8:2.4),e:src.velo?Float64Array.from(e):gauss(e,src.scan?3.2:12),scan:src.scan,hash:new Map(),forest:src.theme==='forest'||src.theme==='rockies',rocky:src.rocky,edge:src.edge,looks:src.looks||[],signs:src.signs||[],names:src.names||[],site:src.site,picnic:src.picnic,road:src.road,lane:src.lane,circuit:src.circuit,park:src.park};for(const k of['x','z']){const A=k==='x'?x:z;for(let i=0;i<r.n;i++){let w=0;for(const f of src.fine||[]){const d=i*STEP,e=Math.max(f[0]-d,d-f[1],0);w=Math.max(w,1-sm(35,75,e))}if(w)r[k][i]=mix(r[k][i],A[i],w)}}LOOK.setSite(src.site);if(src.stadium){r.stadium=1;r.x=Float64Array.from(x);r.z=Float64Array.from(z)} // a track keeps its exact shape

  for(let i=0;i<r.n;i++){const k=Math.floor(r.x[i]/60)+','+Math.floor(r.z[i]/60);(r.hash.get(k)||r.hash.set(k,[]).get(k)).push(i)}
  // coarse field: broad lie of the land away from the road
  let x0=1/0,x1=-1/0,z0=1/0,z1=-1/0;for(let i=0;i<r.n;i++){x0=Math.min(x0,r.x[i]);x1=Math.max(x1,r.x[i]);z0=Math.min(z0,r.z[i]);z1=Math.max(z1,r.z[i])}
  r.box=[x0,x1,z0,z1];x0-=1700;x1+=1700;z0-=1700;z1+=1700;
  const c=Math.max(120,(x1-x0)/150,(z1-z0)/150),w=Math.ceil((x1-x0)/c)+2,h=Math.ceil((z1-z0)/c)+2,E=new Float32Array(w*h),D=new Float32Array(w*h),st=Math.max(12,Math.floor(r.n/700));
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){let s=0,q=0,m=1/0;const X=x0+i*c,Z=z0+j*c;for(let k=0;k<r.n;k+=st){const dx=r.x[k]-X,dz=r.z[k]-Z,d=dx*dx+dz*dz;if(d<m)m=d;const g=1/(d*d+1e8);s+=g*r.e[k];q+=g}E[j*w+i]=s/q;D[j*w+i]=Math.sqrt(m)}
  r.co={x0,z0,c,w,h,E,D};R=r;
  r.y=new Float64Array(r.n);if(src.velo){}else if(src.scan){r.y.set(r.e);SCAN.setup(src)}else{for(let i=0;i<r.n;i++)r.y[i]=land(r.x[i],r.z[i]).b;r.y=gauss(r.y,3)}
  r.len=(r.n-1)*STEP;r.up=0;let lo=r.y[0],hi=lo;for(let i=1;i<r.n;i++){r.up+=Math.max(0,r.y[i]-r.y[i-1]);lo=Math.min(lo,r.y[i]);hi=Math.max(hi,r.y[i])}r.lo=lo;r.hi=hi;
}
const lakeView=(x,z)=>{let k=1;for(const l of R.looks)if(l[6]){const e=x-l[3],f=z-l[4],o=e*l[1]+f*l[2];if(o>-20&&o<700)k=Math.min(k,sm(45,130,Math.abs(e*l[2]-f*l[1])-o*.35))}return k}; // keep the ground low between a lookout and its lake
function edgeU(x,z){let b=1e18,s=-1;const E=R.edge;for(let i=1;i<E.length;i++){const a=E[i-1],dx=E[i][0]-a[0],dz=E[i][1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1),px=x-a[0]-t*dx,pz=z-a[1]-t*dz,d=px*px+pz*pz;if(d<b){b=d;s=dx*pz-dz*px<0?1:-1}}return Math.sqrt(b)*s}
const h2=(a,b)=>{let h=Math.imul(a|0,374761393)^Math.imul(b|0,668265263);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
function noise(x,z){const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return mix(mix(h2(i,j),h2(i+1,j),a),mix(h2(i,j+1),h2(i+1,j+1),a),b)*2-1}
const roadC=()=>R&&R.scan&&!R.road&&P===SEASONS.summer?'#7c7b7c':P.road;
function land(x,z){if(R.stadium)return{b:0,d:0,h:0};if(R.scan)return SCAN.land(x,z);// b: height at road level, d: metres to the road, h: ground height
  const c=R.co,u=clamp((x-c.x0)/c.c,0,c.w-1.001),v=clamp((z-c.z0)/c.c,0,c.h-1.001),i=u|0,j=v|0,a=u-i,b=v-j,k=j*c.w+i;
  const bl=A=>mix(mix(A[k],A[k+1],a),mix(A[k+c.w],A[k+c.w+1],a),b);
  let s=0,q=0,m=14400;const X=Math.floor(x/60),Z=Math.floor(z/60);
  for(let gx=X-2;gx<=X+2;gx++)for(let gz=Z-2;gz<=Z+2;gz++){const l=R.hash.get(gx+','+gz);if(l)for(const n of l){const dx=R.x[n]-x,dz=R.z[n]-z,d=dx*dx+dz*dz;if(d<14400){if(d<m)m=d;const g=Math.exp(-d/2200);s+=g*R.e[n];q+=g}}}
  const d=m<14400?Math.sqrt(m):Math.max(120,bl(c.D)),e=.02,B=(s+e*bl(c.E))/(q+e);
  const k0=1-.93*mapped(x,z);
  let y=B+k0*(sm(20,190,d)*(noise(x/520,z/520)*9+noise(x/140+9,z/140)*2.2)+sm(350,1300,d)*(14+noise(x/800+3,z/800)*16))-.4*(1-sm(17,27,d));
  if(R.forest){y+=sm(16,130,d)*(noise(x/330+5,z/330)*13+Math.abs(noise(x/90,z/90))*5)*(useMap?sm(.4,5,near(MAP.rd,x,z)):1)*lakeView(x,z);if(R.edge){const k=sm(-6,300,edgeU(x,z))*sm(13,60,d);if(k>0)y=mix(y,72+noise(x/700,z/700)*4,k)}
    if(useMap&&MAP.level&&inBox(x,z)){const g=near(MAP.wd,x,z);if(g<6){const L=MAP.level[MAP.wid[cell(x,z)]];if(L!==undefined)y=g<.55?L-1.6:Math.max(L+.12*g,mix(L+.3*g,y,sm(0,6,g)))}}}
  if(MAP&&useMap&&MAP.dem){const D=demH(x,z),q=sm(18,125,d),lt=inBox(x,z)?MAP.cls(x,z)===16?.25:1:1;y=mix(B-.5-.3*sm(17,24,d),D+lt*sm(20,90,d)*(noise(x/75,z/75)*1.7+noise(x/21,z/21)*.7),q);if(d<27)y=Math.min(y,B-.45+Math.max(0,d-18)*.3);if(MAP.fine){const w=fineW(x,z);if(w>0){let f=fineH(x,z)+sm(30,80,d)*(noise(x/60,z/60)*1.3+noise(x/19,z/19)*.6);if(d<20)f=Math.min(f,B-.5-.25*sm(16,20,d));y=mix(y,f,w)}}if(inBox(x,z)){const g=near(MAP.wd,x,z);if(g<5){const L=near(MAP.lv,x,z);y=g<.55?L-1.6:Math.max(L+.12*g,mix(L+.35*g,y,sm(0,5,g)))}}}
  if(k0<1)y-=carve(x,z)*sm(5,13,d);
  if(R.site)y=LOOK.flat(x,z,B,y);y=PLACES.flat(x,z,B,y);
  return{b:B,d,h:y};
}

