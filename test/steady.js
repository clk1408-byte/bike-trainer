// one hour of riding on invented devices, with the page's own code for the detail
const fs=require('fs'),src=fs.readFileSync(process.argv[2],'utf8');const a=src.indexOf('  const LEVELS=[['),b=src.indexOf('  /* many small still things');const body=src.slice(a,b);
function make(ratio,store){const f=new Function('devicePixelRatio','sun','ren','size','wind','console','localStorage',body+';return{pace,speed,ratio,L:()=>LEVELS[q],q:()=>q}');return f(ratio,{},{setPixelRatio(){}},()=>{},{value:0},{log(){}},{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=String(v)})}
let seed=1;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
// ms a frame: cpu+calls, pixels (per unit of sharpness squared), shadows, far things
const DEV={'fast phone':[3,1.6,2.5,2,120],'middle phone':[7,3.5,6,4,60],'weak in pixels':[6,9,5,4,60],'weak in draw calls':[15,1.5,14,9,60],'just at 30':[10,4.5,10,6,60],'very weak':[22,9,18,12,60],'gets hot':[5,3,5,4,60]};
for(const[n,[cpu,px,sh,far,hz]]of Object.entries(DEV)){const store={};for(const ride of[1,2]){const L=make(2.6,store);let t=0,ch=0,shc=0,lq=L.q(),bad=0,first=null,ls=L.L()[1],sum=0,good=0;const q0=lq,v=1000/hz;
  while(t<3600e3){const l=L.L(),hot=n==='gets hot'?1+Math.min(1.2,t/1800e3):1,place=1+.18*Math.sin(t/47e3)+.1*Math.sin(t/11e3);let ms=(cpu+px*L.ratio()**2+sh*l[1]+far*l[4])*hot*place*(.94+.12*rnd());if(rnd()<.004)ms+=40;ms=Math.max(1,Math.ceil(ms/v-.02))*v;t+=ms;L.pace(Math.min(.1,ms/1000),t);
    if(ms>34)bad+=ms;if(L.q()!==lq){ch++;lq=L.q();if(l[1]!==L.L()[1])shc++}
    sum+=ms;good=ms>34?0:good+ms;if(first===null&&good>4000)first=(t-4000)/1000}
  console.log(n.padEnd(20),'ride',ride,'starts at',q0+1,'| steady after',(first??-1).toFixed(0).padStart(4),'s | under 30:',(bad/36e3).toFixed(1).padStart(5),'% of the hour | changes',String(ch).padStart(3),', shadows on/off',String(shc).padStart(3),'| ends at',lq+1)}}
