/* ---------- A carved mountain: four heads in granite, at the place the scene file gives them. Two versions, one for near and one for far.
   Where they come into view the camera turns toward them for a moment, as at a lookout ---------- */
const CARVE=(()=>{
  let kept=null,shown=null,lift=0,snow={value:0};const NEAR=850,SEEN=9000,MAXTURN=1.5,on=()=>!!(R&&useMap&&MAP&&MAP.carving);
  const SKY=SUN.clone();
  async function mesh(e,m){const b=Uint8Array.from(atob(e.z),c=>c.charCodeAt(0)),r=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),n=e.n,q=new Uint16Array(r,0,3*n),d=new Int8Array(r,6*n,3*n),a=new Uint8Array(r,9*n,n),t=new Uint16Array(r.slice(10*n)),p=new Float32Array(3*n),v=new Int8Array(3*n),c=new Uint8Array(3*n),x=new Uint16Array(3*e.t);
    for(let i=0;i<n;i++)for(let k=0;k<3;k++){p[3*i+k]=e.lo[k]+q[k*n+i]/65535*(e.hi[k]-e.lo[k]);v[3*i+k]=d[k*n+i];c[3*i+k]=a[i]}for(let i=0;i<e.t;i++)for(let k=0;k<3;k++)x[3*i+k]=t[k*e.t+i];
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(v,3,true));g.setAttribute('color',new T.BufferAttribute(c,3,true));g.setIndex(new T.BufferAttribute(x,1));g.computeBoundingSphere();const o=new T.Mesh(g,m);o.matrixAutoUpdate=false;return o}
  /* weathered granite: pale, speckled, with dark streaks where water runs down, and snow on what faces up */
  const stone=()=>new T.MeshLambertMaterial({color:C('#b9b0a3'),vertexColors:true,side:T.DoubleSide,onBeforeCompile:s=>{s.uniforms.snow=snow;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vQ;varying float vU;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=position;vU=normal.y;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vQ;varying float vU;uniform float snow;float hq(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float nq(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hq(i),hq(i+vec3(1,0,0)),f.x),mix(hq(i+vec3(0,1,0)),hq(i+vec3(1,1,0)),f.x),f.y),mix(mix(hq(i+vec3(0,0,1)),hq(i+vec3(1,0,1)),f.x),mix(hq(i+vec3(0,1,1)),hq(i+vec3(1,1,1)),f.x),f.y),f.z);}')
     .replace('#include <color_fragment>','float sh=vColor.r;diffuseColor.rgb*=.16+.84*sh*sqrt(sh);float n1=nq(vQ*.09),n2=nq(vQ*.9),n3=nq(vec3(vQ.x*.55,vQ.y*.05,vQ.z*.55));diffuseColor.rgb*=.80+.22*n1+.18*n2;float low=smoothstep(-34.,-60.,vQ.y);diffuseColor.rgb*=1.-(.10+.22*low)*smoothstep(.55,.85,n3);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.06,.97,.86),low*n1);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.95),snow*smoothstep(.45,.8,vU+.15*n2));')}});
  function clear(){if(shown){for(const m of shown.l)scene.remove(m);shown=null}}
  function show(){clear();snow.value=P===S.winter?1:0;if(!on())return;const K=MAP.carving;
    if(!kept||kept.K!==K){if(kept)for(const m of kept.l||[]){m.geometry.dispose()}const me=kept={K,l:null},mat=stone();Promise.all([mesh(K.near,mat),mesh(K.far,mat)]).then(l=>{for(const m of l){m.position.set(...K.at);m.rotation.y=K.turn;m.scale.setScalar(K.scale||1);m.updateMatrix();m.name='carving'}me.l=l;if(kept===me&&on()&&MAP.carving===K)put(me)}).catch(e=>console.warn('Carving: '+e));return}
    if(kept.l)put(kept)}
  function put(k){clear();shown=k;for(const m of k.l)scene.add(m);swap()}
  /* a slight zoom while the camera looks at them */
  let zoom=0;const lens=()=>{const z=st.view>1?0:lift;if(Math.abs(z-zoom)<.004&&(z||!zoom))return;zoom=z;cam.fov=(cam.aspect<1?74:60)*(1-.24*z);cam.updateProjectionMatrix()};
  function swap(){lens();if(!shown)return;const a=shown.K.at,d=Math.hypot(cam.position.x-a[0],cam.position.z-a[2]);shown.l[0].visible=d<NEAR;shown.l[1].visible=d>=NEAR&&d<SEEN}
  /* how far the camera turns at this place: only while the heads can be seen, and never all the way round */
  function pan(){lift=0;if(!on()||!shown||st.view>1)return 0;let w=0;for(const[a,b]of MAP.carving.view||[])w=Math.max(w,sm(a-70,a+30,st.d)*(1-sm(b-30,b+70,st.d)));if(!w)return 0;const a=shown.K.at;let t=Math.atan2(a[0]-samp(R.x,st.d),a[2]-samp(R.z,st.d))-st.yaw;t-=Math.round(t/6.28319)*6.28319;w*=1-sm(1.75,2.3,Math.abs(t));lift=w;return clamp(t,-MAXTURN,MAXTURN)*w}
  /* and up, so that the heads stand in the upper half of the picture */
  function aim(eye,look){if(!lift||!shown)return;const a=shown.K.at,up=Math.atan2(a[1]-eye.y,Math.hypot(a[0]-eye.x,a[2]-eye.z))-(st.view?.12:.17),y=eye.y+Math.hypot(look.x-eye.x,look.z-eye.z)*Math.tan(up);look.y+=(y-look.y)*lift}
  return{show,step:swap,pan,aim,sun:()=>{const K=on()&&MAP.carving.sun;SUN.copy(K?V(...K).normalize():SKY)}};
})();
