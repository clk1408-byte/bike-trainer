/* ---------- the old road in Bolivia as it is: broken stone, two worn tracks, mud, puddles, moss, gullies and a bitten-off edge ----------
   What lies where comes from the photos and two ride videos (road.json); the exact place of each stone or puddle is made up. For the eye only: the ridden line and the heights stay. */
const ROUGH=(()=>{
  /* until this metre (from La Cumbre): mud, coarse stones, wet, moss, tan; 0 to 1 */
  const S=[[31801,.1,.95,.2,.85,0],[33215,.1,.8,.1,.7,0],[33338,0,.3,0,.1,0],[34045,.15,.65,.15,.35,.1],[34430,.1,.6,.3,.2,.1],[34660,.9,.65,.75,0,.4],[34816,.3,.6,.9,.1,0],[34985,.15,.6,.3,.2,0],[35065,.95,.45,1,0,.2],[35282,.3,.65,.9,.1,0],[38973,.35,.7,.5,.2,0],[39052,.25,.75,.3,.15,.2],[39122,.3,.65,1,.1,0],[39247,.05,.5,.1,.05,.1],[40429,.2,.7,.2,.15,.2],[40702,0,.35,0,0,.3],[41722,.12,.55,.15,.15,.3],[42214,.25,.75,1,.15,0],[44829,.15,.85,.2,.15,.4],[45039,.1,1,.2,0,.3],[45330,.1,.55,.1,.15,.3],[45485,.3,.85,.9,.05,.1],[46405,.1,.55,.1,.1,.3],[46670,.05,1,.1,0,.1],[47019,.1,.6,.05,.05,.6],[49261,.12,.7,.1,.1,.3],[51584,.3,.7,.2,.1,.3],[54337,.2,.5,.1,.05,.7],[55082,.05,.35,.05,.05,.7],[59441,.12,.35,.05,.05,.9],[59583,.2,.95,1,0,.2],[99999,.15,.35,.05,.05,.9]];
  const up=()=>R.y[0]<R.y[R.n-1],DN=d=>up()?R.len-d:d;
  const kind=d=>{const w=DN(d);let i=0;while(S[i][0]<w)i++;const a=S[i],b=S[Math.min(S.length-1,i+1)],f=sm(a[0]-12,a[0]+12,w)*(a[0]-w<12?1:0),p=S[Math.max(0,i-1)],g=i?1-sm(p[0]-12,p[0]+12,w):0;const v=[1,2,3,4,5].map(k=>g>0?mix(a[k],p[k],g):mix(a[k],b[k],f)),q=slide(d);return q?[v[0]*(1-q),mix(v[1],1.35,q),v[2]*(1-.6*q),v[3]*(1-q),mix(v[4],tan(d),q)]:ford(v,DN(d))};
  /* the shallow river at 59.51 km (video and photos): water from edge to edge, stones showing */
  const ford=(v,w)=>{const q=1-sm(7,14,Math.abs(w-59510));if(q>0){v[0]*=1-q;v[1]=mix(v[1],.75,q);v[2]=mix(v[2],2.7,q);v[3]*=1-q}return v};
  const sway=d=>.12*Math.sin(d*.043)+.08*Math.sin(d*.017+2);
  /* the slides, placed on the satellite picture of October 2024: middle and half length along the road, and how tan the rubble is */
  const SL=[[46448,36,.1],[46838,42,.8]],slide=d=>{const w=DN(d);let m=0;for(const[c,h]of SL)m=Math.max(m,1-sm(h-9,h+9,Math.abs(w-c)));return m},tan=d=>{const w=DN(d);for(const[c,h,t]of SL)if(Math.abs(w-c)<h+9)return t;return w<31366?.3:kind(d)[4]};
  let bp=null,bR=null;const bare=(x,z)=>{if(bR!==R){bR=R;bp=[];for(let i=1;i<R.n-1;i++)if(slide(i*STEP)>.5){const a=R.x[i+1]-R.x[i-1],b=R.z[i+1]-R.z[i-1],l=Math.hypot(a,b)||1;bp.push([R.x[i],R.z[i],a/l,b/l])}}for(const[a,b,u,v]of bp){const p=x-a,q=z-b;if(Math.abs(p*u+q*v)<4&&Math.abs(p*v-q*u)<58)return true}return false};
  /* half of the driven width: 3.2 to 4 m most of the way, more where the ledge itself is wide */
  const drv=(d,w)=>{const q=DN(d),n=1.8+.2*noise(q/70,3)+.06*noise(q/19,8);return Math.min(w-.12,w>2.75?Math.max(n,w*.84):n)};
  /* loose broken stones on gravel, drawn once: r light on the stones, g the gravel under them, b a number for each stone (it shows where the road is stony enough), a where a stone lies */
  let tx=null;const tex=()=>{if(tx)return tx;const N=1024,o=new Uint8Array(N*N*4),M=N-1;let sd=5;const R1=()=>{sd=Math.imul(sd^sd>>>15,2246822519)+0x9e3779b9|0;let t=sd^sd>>>13;t=Math.imul(t,3266489917);return((t^t>>>16)>>>0)/4294967296};
    for(let i=0;i<N*N;i++)o[i*4+1]=62+R1()*50;
    const stone=(X,Y,r,ch,id)=>{const n=5+(R1()*3|0),A=[],t0=R1()*6.283,sq=.6+.4*R1(),ta=R1()*3.14,ca=Math.cos(ta),sa=Math.sin(ta),tone=.62+.38*R1(),bev=r*(.2+.35*R1()),q=Math.ceil(r*1.5)+2;for(let i=0;i<n;i++){const t=t0+(i+.6*R1())*6.283/n;A.push([Math.cos(t),Math.sin(t),r*(.72+.3*R1())])}
      for(let y=-q;y<=q;y++)for(let x=-q;x<=q;x++){const f=(e,g)=>{const u=e*ca+g*sa,v=(g*ca-e*sa)/sq;let d=-1e9,m=0;for(let i=0;i<n;i++){const p=A[i][0]*u+A[i][1]*v-A[i][2];if(p>d){d=p;m=i}}return[d,m]},[d,m]=f(x,y),k=(((Y+y)&M)*N+((X+x)&M))*4;if(d<0){let l=.8;if(d>-bev){const e=A[m][0]*ca-A[m][1]*sa/sq,g=A[m][0]*sa+A[m][1]*ca/sq;l=.68-.36*(e*.6+g*.8)/Math.hypot(e,g)}const c=255*clamp(l*tone+(R1()-.5)*.09,0,1)*(d>-1?.75:1);if(ch){o[k]=c;o[k+2]=id;o[k+3]=255}else o[k+1]=c}
        else{const e=f(x-r*.16-1,y-r*.2-1)[0];if(e<0){if(ch){if(!o[k+3]){o[k]=22;o[k+2]=id;o[k+3]=150}}else o[k+1]*=.55}}}};
    for(let i=0;i<9000;i++)stone(R1()*N|0,R1()*N|0,2.2+4.5*R1()*R1(),0,0);
    for(let i=0;i<2300;i++){const u=i/2300;stone(R1()*N|0,R1()*N|0,5+30*Math.pow(1-u,7)+3*R1(),1,8+240*R1()|0)}
    const t=new T.DataTexture(o,N,N,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return tx=t};
  /* plain random numbers: one look-up for each soft pattern, which is much lighter for a phone than working them out */
  const damp={value:0}; // how wet the cloud makes the road, set by world_bolivia.js
  let nx=null;const nz=()=>{if(nx)return nx;const o=new Uint8Array(65536*4);for(let i=0;i<65536;i++)o[i*4]=o[i*4+1]=o[i*4+2]=h2(i&255,(i>>8)*3+1)*255,o[i*4+3]=255;const t=new T.DataTexture(o,256,256,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return nx=t};
  const mat=new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6});mat.customProgramCacheKey=()=>'roughroad';
  mat.onBeforeCompile=s=>{s.uniforms.st={value:tex()};s.uniforms.nz={value:nz()};s.uniforms.uW=damp;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 rc;attribute vec4 rk;attribute vec3 rt;varying vec4 vR,vK;varying vec3 vT;varying vec3 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvR=rc;vK=rk;vT=rt;vW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader=LOOK.kit.oneSide(s.fragmentShader).replace('#include <common>',`#include <common>
varying vec4 vR,vK;varying vec3 vT;varying vec3 vW;uniform sampler2D st,nz;uniform float uW;
float h21(vec2 p){p=mod(p,vec2(1009.,991.));vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(nz,(mod(i,256.)+f+.5)/256.).r;}`).replace('#include <color_fragment>',`
float o=vR.x,d=vR.y,w=vR.z,B=vR.w,ao=abs(o),sd=sign(o);vec2 q=vec2(d,o),u=vec2(vT.z,o);float far=length(vW-cameraPosition),nr=1.-smoothstep(45.,130.,far);
float n1=vn(vec2(d*.11,o*.55+7.)),n2=vn(vec2(d*.43,o*1.3+31.)),n3=vn(q*3.1),n4=vn(q*8.3),nL=vn(vec2(d*.031,5.)),nS=vn(vec2(d*.9,sd*3.+11.)),nT=vn(vec2(d*3.3,sd*5.+2.));
/* bitten edge */
float drop=vT.y*sd>0.?1.:0.,bite=drop*(.8*smoothstep(.5,.95,vn(vec2(d*.16,77.)))+.22*nS)+.2*nT;if(ao>B-bite)discard;
/* stones: the same drawing twice, turned and at another size, mixed by large patches so that no repeat shows */
vec4 s1=texture2D(st,u*.31),s2=texture2D(st,u.yx*.21+vec2(.37,.6)),sf=texture2D(st,vec2(-u.y,u.x)*.83);float k=smoothstep(.42,.58,vn(q*.31)*.8+.2*n4);vec4 s=mix(s1,s2,k);float gv=mix(s.g,sf.g,.45);
float sway=.12*sin(d*.043)+.08*sin(d*.017+2.),off=o-sway,track=exp(-pow((abs(off)-.85)/(.22+.1*n1),2.))*(.7+.45*nL),mid=exp(-pow(off/.4,2.));
float e=ao-w-.45*(nS-.5)-.25*(nT-.5)-.3*(n1-.5),verge=smoothstep(-.12,.3,e);
float cs=clamp(vK.y*(.25+1.1*n1*n1+.55*n2)*(1.-.8*track)+.16*mid*vK.y+.22*verge,0.,1.),far1=smoothstep(14.,40.,far),pres=mix(step(s.b,cs)*smoothstep(.25,.7,s.a),cs*.6,far1);
vec3 grey=mix(vec3(.200,.190,.172),vec3(.31,.245,.165),vT.x),dirt=mix(vec3(.125,.108,.088),vec3(.235,.165,.095),vT.x);
vec3 col=mix(dirt,grey,clamp(.25+.75*n2+.25*(n1-.5),0.,1.))*mix(.95,.18+2.*gv,mix(.45,1.,nr))*(.8+.4*n4*n3+.2*n1);col=mix(col,col*vec3(1.18,1.13,1.05)+.012,track);
vec3 stone=mix(vec3(.215,.215,.21),vec3(.30,.255,.19),clamp(vT.x+fract(s.b*37.)*.7-.25,0.,1.))*(.02+1.6*s.r*s.r+.15*s.r);col=mix(col,stone,pres);
/* washed-out channels: they come and go, wander and carry coarse stones */
float gl=(vn(vec2(d*.06,51.))-.5)*2.4*w+.25*(n3-.5),ga=smoothstep(.5,.62,vn(vec2(d*.05,91.)))*(1.-verge),gx=abs(off-gl)+.16*(n4-.5),gu=ga*smoothstep(.26*n2+.12,.02,gx);col=mix(col,mix(dirt*(.25+.9*gv),stone,step(s.b,.75)*smoothstep(.25,.7,s.a)*.8),gu*.8);
/* potholes: one here and there */
float pc=floor(d/6.5),ph=h21(vec2(pc,3.)),px=(h21(vec2(pc,9.))-.5)*1.7*w,pd=(fract(d/6.5)-.5)*6.5+(ph-.5)*2.,pr=.22+.34*h21(vec2(pc,21.)),hd=length(vec2((o-px)/pr,pd/(pr*1.4)))+.7*(n3-.5)+.35*(n4-.5),hole=ph>.45?smoothstep(1.05,.7,hd):0.;col*=1.-.5*hole;
/* mud, water and moss */
float mud=smoothstep(.62,.84,n1*.5+n2*.22+vK.x*.52+.1*track+.14*(n4-.5))*(1.-.6*verge);vec3 mc=vec3(.105,.070,.040)*(.45+1.1*gv+.35*n3);col=mix(col,mc,mud*(1.-.6*pres)*.9);
float wet=clamp(vK.z*(.45+.8*nL)*(.6+.6*n1)+.3*mud+.6*uW*(.55+.7*n1),0.,1.);col*=1.-.48*wet;
float pool=smoothstep(.72,.755,.36*vn(vec2(d*.62,o*.9+61.))+.22*n2+.24*max(vK.z,vK.x)+.09*track+.34*hole*max(vK.z,.45)+.1*(n3-.5)+.05*(n4-.5))*(1.-verge)*(1.-pres*.8);
vec3 vd=normalize(cameraPosition-vW);float fr=.05+.95*pow(1.-clamp(vd.y,0.,1.),5.);col=mix(col,mix(vec3(.05,.038,.025),vec3(.21,.235,.245),clamp(fr*(.7+.8*vn(vec2(d*1.9+n4,o*5.5))),0.,.85)),pool*.92);
float ms=smoothstep(.55,.8,.45*n2+.3*n3+.12*n4+vK.w*(.5*mid+.34)+.05*verge)*(1.-track*.9)*(1.-pool);col=mix(col,vec3(.115,.118,.030)*(.4+1.3*gv),ms*.8*(1.-.6*pres));
/* the verge: grass, earth and stones up to the edge */
float gr=smoothstep(.30,.52,n2*.45+n3*.4+n4*.15+.1*vK.w-.22*step(.95,vK.y)+.1*verge*smoothstep(.2,.7,e)+.13*drop*step(vK.y,.97));vec3 vc=mix(dirt*(.35+1.1*gv),mix(vec3(.052,.078,.018),vec3(.11,.115,.035),n3)*(.3+1.4*gv),gr);col=mix(col,mix(vc,stone,pres*(.75-.45*gr)),verge*.95);
float di=(1.-drop)*smoothstep(.26,.06,abs(ao-w-.62-.2*(nS-.5)))*(.55+.45*n1);col*=1.-.55*di;col*=1.-.6*drop*smoothstep(.2,0.,B-bite-ao);col*=.84+.32*nL;diffuseColor.rgb=col;`)};
  /* one piece of road, a to b (samples): flat strips; all detail is in the material */
  function piece(e,a,b){const{at,WD}=e,base=Math.floor(a*STEP/400+.001)*400,p=[],n=[],rc=[],rk=[],rt=[],ix=[],F=[-1,-.5,0,.5,1];for(let i=a;i<=b;i++){const d=i*STEP,w=WD[i],B=w+.72,k=kind(d),v=drv(d,w),W=DN(d),out=up()?1:-1;for(const f of F){const o=f*B,ed=Math.abs(f)===1;p.push(...at(i,o,ed?-.03:0));n.push(0,1,0);rc.push(o,W,v,B);rk.push(k[0],k[1],k[2],k[3]);rt.push(k[4],out,d-base)}}
    for(let i=0;i<b-a;i++){const s=i*5,t=s+5;for(let c=0;c<4;c++)ix.push(s+c,s+c+1,t+c+1,s+c,t+c+1,t+c)}
    const g=new T.BufferGeometry();for(const[k,v,m]of[['position',p,3],['normal',n,3],['rc',rc,4],['rk',rk,4],['rt',rt,3]])g.setAttribute(k,new T.Float32BufferAttribute(v,m));g.setIndex(ix);const o=new T.Mesh(g,mat);o.receiveShadow=true;return o}
  /* how far the drop side is bitten off at d, as the shader draws it (vn, bite). Stones and grass stay on what is left of the road, unless the ground beside it is just as high */
  const vn=(x,y)=>{const o=nz().image.data,i=Math.floor(x),j=Math.floor(y),q=(a,b)=>o[((b%256+256)%256*256+(a%256+256)%256)*4]/255;let f=x-i,g=y-j;f=f*f*(3-2*f);g=g*g*(3-2*g);return mix(mix(q(i,j),q(i+1,j),f),mix(q(i,j+1),q(i+1,j+1),f),g)};
  const rim=(d,w,s)=>w+.72-.8*sm(.5,.95,vn(d*.16,77))-.22*vn(d*.9,s*3+11)-.2*vn(d*3.3,s*5+2);
  /* loose stones and grass near the rider: stones off the tracks, more at the foot of the wall */
  let rockG=null;const rock=()=>{if(rockG)return rockG;const g=new T.IcosahedronGeometry(.5,0),p=g.attributes.position,m=new Map();for(let i=0;i<p.count;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(2)).join();if(!m.has(k))m.set(k,.7+.5*h2(m.size,5));const f=m.get(k);p.setXYZ(i,p.getX(i)*f,p.getY(i)*f*.72,p.getZ(i)*f*1.15)}g.computeVertexNormals();return rockG=g};
  const rockM=LOOK.kit.rockM;
  function near(i0,a,b,at,WD,tu,zone,height){const l=[],c=new T.Color(),g1=C('#6b6962').clone(),g2=C('#7f705a').clone();for(let i=a;i<b;i++){const d=i*STEP;let s0='';for(const[x,s]of R.andes.surf)if(x<=d)s0=s;if(s0!=='gravel'||DN(d)<31360)continue;const w=WD[i],v=drv(d,w),k=kind(d),out=up()?1:-1,held=(o,f,r)=>{if(o*out<w-.55)return o;const q0=at(i,o,0),q1=at(i+1,o,0),q=q0.map((v,j)=>mix(v,q1[j],f)),e=rim(d+f*STEP,mix(w,WD[i+1],f),out)-.06-r;return o*out<e||height(q[0],q[2])>q[1]-.3?o:out*(e-.3*h2(i,r*99|0))},D=Math.round(DN(d)/STEP),close=i-i0<20;
      const put=(o,j,h,wd,sink)=>{const f=j;o=held(o,f,wd*.4);const q=at(i,o,0),r=at(i+1,o,0);l.push({x:mix(q[0],r[0],f),y:mix(q[1],r[1],f)+h*.5-h*sink,z:mix(q[2],r[2],f),w:wd,h:h*1.3,r:h2(D*7+l.length,3)*40,c:c.copy(g1).lerp(g2,clamp(k[4]*.8+.3*h2(l.length,D),0,1)).multiplyScalar((1.5+1.3*h2(l.length,9))*(1-.35*k[2])).clone()})};
      const n=close?Math.round(5+13*k[1]):Math.round(3*k[1]);for(let q=0;q<n;q++){const f=h2(D*31+q,1),o=(h2(D*31+q,2)*2-1)*(w+.4);if(Math.abs(Math.abs(o-sway(d))-.85)<.27&&f>.12||Math.abs(o+Math.min(w-.9,w*.45,.95))<.28)continue;const z=.05+.13*Math.pow(h2(D*31+q,4),2.2);put(o,f,z,z*(1+.5*h2(q,D)),.35)}
      const m=Math.round((close?3:1.5)*(.4+k[1])*(k[1]>1.1?2.6:1));for(let q=0;q<m;q++){const z=.14+(k[1]>1.1?.75:.42)*Math.pow(h2(D*17+q,6),2.5);put(-out*(v+.12+(w+.35-v)*h2(D*17+q,7)),h2(D*17+q,5),z,z*1.2,.3)}
      if(tu)for(const s of[-1,1])for(let q=0;q<(k[1]>.95&&k[3]<.01?2:s===out?9:7);q++){const f=h2(D*13+q,s*3+8),o=held(s*(v+.12+(w+.75-v)*Math.sqrt(h2(D*13+q,s*3+9))),f,.12),p=at(i,o,0),r=at(i+1,o,0),h=.16+.42*h2(D*13+q,s+12)*(s===out?.8:1.15);tu.push({x:mix(p[0],r[0],f),y:mix(p[1],r[1],f)-.09,z:mix(p[2],r[2],f),w:h*(.8+.6*h2(q,D)),h,r:h2(q,D+3)*30,rough:1,c:c.copy(zone(p[1],h2(q,D)<.6)).multiplyScalar(1.05+.6*h2(q,D+1)).clone()})}}
    return l}
  /* bare rock: tilted slabs with cracks, ledges with shadow under them, loose rubble where a slide comes down. For the wall's own shader */
  const wall=`{vec2 p=vU.xy;float n5=vz(p*.09),n6=vz(p*.35+9.),n7=vz(p*1.7),n8=vz(p*6.),dip=vK2.w,cd=cos(dip),sd=sin(dip);
vec2 q=mat2(cd,-sd,sd,cd)*p+vec2(n6-.5,(n5-.5)*2.6+(n6-.5)*.8+(n7-.5)*.14);
q+=(vec2(n8,vz(p*6.+17.))-.5)*vec2(.34,.13);q.y+=.42*sin(q.y*1.3)+.2*sin(q.y*3.1+n5*4.);
float L=q.y/.95,l0=floor(L),lf=L-l0,j1=h22(vec2(l0,3.)),J=q.x/(2.2+4.5*j1)+j1*7.,b0=floor(J),jf=J-b0,t1=h22(vec2(l0,b0+11.)),t2=h22(vec2(b0+5.,l0));
float L2=q.y/.21+t1*3.,l2=floor(L2),lg=L2-l2,J2=q.x/(.5+2.2*h22(vec2(l2,7.)))+l2*.37,b2=floor(J2),t3=h22(vec2(l2+1.,b2)),nf=1.-smoothstep(25.,110.,dist2),op=smoothstep(.25,.7,n6*.6+n7*.4);
float seam=mix(1.,smoothstep(0.,.10+.22*n7,lf),.45+.5*op)*mix(1.,smoothstep(0.,.05+.05*n8,min(jf,1.-jf)*(1.+j1)),t2*op),fine=mix(1.,smoothstep(-.1,.4,lg),(.3+.45*n6)*nf);
float g1=r1*.6+r2*.4,sh=(.66+.5*t1)*(.84+.32*mix(.5,t3,nf))*mix(.5,1.08,smoothstep(0.,.75,1.-lf+.5*(n7-.5)))*mix(.22,1.,seam)*mix(.5,1.08,fine)*mix(.45,1.55,clamp((g1-.44)*3.2+.45+.6*(n8-.5),0.,1.))*mix(1.,.45+1.1*smoothstep(.36,.62,texture2D(ra,p*.83+vec2(.3,.1)).g)+.3*(vz(p*19.)-.5),1.-smoothstep(5.,26.,dist2))*(1.-.35*smoothstep(.5,.8,vz(vec2(p.x*.7,p.y*.05+3.)))*(.4+vK2.y));
vec3 rc=mix(vec3(.150,.135,.118),vec3(.29,.235,.165),clamp(vK2.x+.35*(t2-.5),0.,1.));rc=mix(rc,vec3(.20,.12,.07),.45*smoothstep(.72,.9,vz(p*vec2(.22,.05)+31.))*(1.-vK2.y));rc*=sh*(1.-.5*vK2.y*(.6+.6*n5));
if(vK2.z>.01){vec4 r1=texture2D(st2,p*.23),r2=texture2D(st2,p.yx*.071+.4);float c1=smoothstep(.3,.7,r1.a)*step(r1.b,.8);vec3 sc=mix(vec3(.20,.195,.185),vec3(.31,.265,.20),vK2.x)*mix(.35+1.1*r1.g,.1+1.5*r1.r,c1)*(.55+.8*r2.r*r2.a+.2*n6);rc=mix(rc,sc,smoothstep(.35,.65,vK2.z+.7*(n6-.5)));}
rock=rc;k=max(k,(1.-smoothstep(3300.,3800.,p.y))*(1.-vK2.x*.6)*smoothstep(.62,.86,n6*.5+.35*n7+.3*(1.-seam)+.12*vK2.y));}`,wallHead=`varying vec4 vK2;uniform sampler2D st2,nz2;float h22(vec2 p){return texture2D(nz2,(mod(p,256.)+.5)/256.).r;}float vz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(nz2,(mod(i,256.)+f+.5)/256.).r;}`;
  return{damp,slide,tan,dip:d=>{const w=DN(d),t=w>46300&&w<46700?.58:w>44800&&w<45060?.33:.11;return up()?-t:t},wet:d=>DN(d)<31366?.1:Math.min(1,kind(d)[2]),bare,wall,wallHead,nz,tex,piece,near,rock,rockM,kind,drv}
})();
