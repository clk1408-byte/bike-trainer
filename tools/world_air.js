/* ---------- Air: on Death Road the light changes with the height, slowly, over kilometres. Thin blue air and hard light at 4,600 m, grey-green and soft in the cloud forest, warm haze at the bottom.
   And at three places the camera moves out over the edge and looks down (Options, "Views over the edge") ---------- */
const AIR=(()=>{
  /* height, top of the sky, horizon and haze, sun and its strength, light from the sky and its strength, light from the ground, how far you can see */
  const Z=[[1200,'#6f9fc0','#f0d6a4','#ffeccb',1.7,'#eceade',1.0,'#8f9550',.62],[1750,'#7aa3bb','#e6dcba','#fff0d6',1.5,'#e6e9e0',1.02,'#7c8a50',.70],[2500,'#8ca6b2','#cfd8d4','#eef0e4',1.10,'#dde6e3',1.15,'#66754f',.62],[3200,'#7da0ba','#ccd9dc','#f5f2e4',1.2,'#d3e0e6',1.0,'#66704e',.80],[3800,'#4f8cc4','#cbdce8','#fff8ea',1.45,'#c9dcef',.72,'#837d60',1.15],[4600,'#1b58a8','#aecbe8','#ffffff',1.78,'#b4d0f2',.54,'#8f8672',1.7]];
  let T9=null,was=false,far=1;const on=()=>!!(R&&R.andes)&&P!==S.winter,a=new T.Color(),b=new T.Color();
  const at=y=>{if(!T9)T9=Z.map(z=>z.map(v=>typeof v==='string'?C(v).clone():v));let i=0;while(i<T9.length-2&&T9[i+1][0]<y)i++;const p=T9[i],q=T9[i+1],f=sm(0,1,clamp((y-p[0])/(q[0]-p[0]),0,1));return(k,o)=>typeof p[k]==='number'?mix(p[k],q[k],f):o.copy(p[k]).lerp(q[k],f)};
  function step(){if(!on()){if(was){was=false;far=1;hemi.intensity=.62}return}was=true;const g=at(samp(R.y,clamp(st.d,0,R.len))),u=sky.material.uniforms;
    g(1,u.a.value);g(2,u.b.value);scene.fog.color.copy(u.b.value).multiplyScalar(.93);u.fl.value.copy(u.b.value);g(3,sun.color);u.g.value.copy(sun.color);sun.intensity=g(4);g(5,hemi.color);hemi.intensity=g(6);g(7,hemi.groundColor);far=g(8)}
  /* ---- over the edge ---- places as metres from La Cumbre: the ledge at Balconcillo, the open edge at 36.5 km, Postcard Corner */
  const EDGE=[34420,36500,39170],LONG=46;let show=store.get('edge')!==false;const but=document.createElement('button');but.id='edgeviews';const say=()=>{but.textContent='Views over the edge: '+(show?'on':'off');but.setAttribute('aria-pressed',show)};say();but.onclick=()=>{show=!show;store.set('edge',show);say()};
  const lean=()=>{if(!show||!(R&&R.andes)||st.view!==0)return 0;const w=R.y[0]<R.y[R.n-1]?R.len-st.d:st.d;let k=0;for(const e of EDGE)k=Math.max(k,1-sm(LONG*.3,LONG,Math.abs(w-e)));return k};
  /* x, z: the rider; s, c: which way he looks. The old road has its drop on the left going down */
  function edge(eye,look,x,y,z,s,c){const k=lean();if(!k)return 0;const o=R.y[0]<R.y[R.n-1]?-1:1,ex=c*o,ez=-s*o,e=k*k*(3-2*k);
    eye.x+=ex*.8*e-s*3*e;eye.z+=ez*.8*e-c*3*e;eye.y+=4.4*e;look.x+=(x+ex*8+s*14-look.x)*e;look.z+=(z+ez*8+c*14-look.z)*e;look.y+=(y-6-look.y)*e;eye.y=Math.max(eye.y,land(eye.x,eye.z).h+1.6);return e}
  return{step,edge,but,far:()=>far,lit:on,places:EDGE};
})();
