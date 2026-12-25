/* ---------- junction shapes, packed by tools/joints.py: "jx" in a map becomes "junctions" again, as whole-number arrays that take little memory ---------- */
const JOINTS={async open(M){if(!M||!M.jx)return M;const s=atob(M.jx),z=new Uint8Array(s.length);for(let i=0;i<z.length;i++)z[i]=s.charCodeAt(i);delete M.jx;
  const b=new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),at={h:0,s:0},rd=k=>{let v=0,m=1,c;do{c=b[at[k]++];v+=(c&127)*m;m*=128}while(c>127);return v},un=v=>v%2?-(v+1)/2:v/2;
  let n=rd('h');const tree=JSON.parse(new TextDecoder().decode(b.subarray(at.h,at.h+n)));at.h+=n;const k=rd('h'),l=[];n=rd('h');at.s=at.h+n;
  for(let j=0;j<k;j++){const m=rd('h'),c=m>>1,a=new Int32Array(c);let hi=0;if(m&1){const X=[],Z=[];let x=0,y=0;for(let i=0;i<c;i+=2){const e=rd('h');if(!e){x+=un(rd('s'));y+=un(rd('s'));X.push(x);Z.push(y);a[i]=x;a[i+1]=y}else{a[i]=X[X.length-e];a[i+1]=Z[Z.length-e]}}}else{let x=0;for(let i=0;i<c;i++)a[i]=x+=un(rd('s'))}
    for(const v of a)hi=Math.max(hi,Math.abs(v));l.push(hi<32768?Int16Array.from(a):a)}
  const walk=v=>{if(!v||typeof v!=='object')return v;if(Array.isArray(v))return v.map(walk);if('$'in v)return l[v.$];for(const q in v)v[q]=walk(v[q]);return v};M.junctions=walk(tree);return M}};
