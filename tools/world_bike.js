/* ---------- Bike and rider ---------- */
const bike=new T.Group();scene.add(bike);const unit=new T.CylinderGeometry(1,1,1,8),up=new T.Vector3(0,1,0),V=(x,y,z)=>new T.Vector3(x,y,z);
const pm=h=>new T.MeshLambertMaterial({color:C(h)}),M={frame:pm('#c4410f'),dark:pm('#22262a'),skin:pm('#d9a07c'),kit:pm('#0e6b8a'),white:pm('#f5f2e8'),steel:pm('#aab2b6')};
const limb=(m,r)=>{const o=new T.Mesh(unit,m);o.userData.r=r;o.castShadow=true;bike.add(o);return o};
const tmp=V();const span=(o,a,b)=>{tmp.subVectors(b,a);const l=tmp.length();o.position.addVectors(a,b).multiplyScalar(.5);o.scale.set(o.userData.r,l,o.userData.r);o.quaternion.setFromUnitVectors(up,tmp.normalize())};
const tube=(m,r,a,b)=>span(limb(m,r),V(...a),V(...b));
const BB=[0,.28,-.06],ST=[0,.8,-.2],HD=[0,.82,.36],HB=[0,.66,.4];
tube(M.frame,.022,BB,ST);tube(M.frame,.022,ST,HD);tube(M.frame,.027,BB,HB);tube(M.frame,.024,HB,HD);tube(M.steel,.015,ST,[0,.93,-.235]);
for(const s of[-.05,.05]){tube(M.frame,.012,[s,.34,-.5],BB);tube(M.frame,.011,[s,.34,-.5],ST);tube(M.dark,.014,[s,.34,.5],HB)}
tube(M.dark,.016,HD,[0,.93,.42]);tube(M.dark,.016,[-.21,.93,.44],[.21,.93,.44]);for(const s of[-.21,.21]){tube(M.dark,.017,[s,.93,.44],[s,.95,.55]);tube(M.dark,.015,[s,.93,.54],[s,.8,.5])}
{const s=new T.Mesh(new T.BoxGeometry(.13,.045,.27),M.dark);s.position.set(0,.95,-.24);bike.add(s)}
const wheels=[-.5,.5].map(z=>{const w=new T.Group();const t=new T.Mesh(new T.TorusGeometry(.325,.017,6,28),M.dark);t.castShadow=true;w.add(t);for(let i=0;i<7;i++){const s=new T.Mesh(new T.BoxGeometry(.004,.62,.004),M.steel);s.rotation.z=i*Math.PI/7;w.add(s)}const h=new T.Group();h.rotation.y=Math.PI/2;h.add(w);h.position.set(0,.34,z);bike.add(h);return w});
const HIP=V(0,1.0,-.2),SH=V(0,1.4,.2);
{const n0=bike.children.length;const t=limb(M.kit,.15);span(t,V(0,.98,-.22),V(0,1.42,.2));t.scale.x=.17;t.scale.z=.12;const h=new T.Mesh(new T.SphereGeometry(.105,10,8),M.skin);h.position.set(0,1.58,.32);const c=new T.Mesh(new T.SphereGeometry(.135,10,6,0,6.3,0,1.75),M.white);c.scale.set(.88,.9,1.2);c.position.set(0,1.61,.3);h.castShadow=c.castShadow=true;bike.add(h,c);tube(M.skin,.05,[0,1.42,.2],[0,1.52,.29]);var torso=bike.children.slice(n0);
 for(const s of[-1,1]){tube(M.kit,.045,[.17*s,1.38,.19],[.24*s,1.17,.32]);tube(M.skin,.034,[.24*s,1.17,.32],[.21*s,.97,.53])}}
const legs=[-1,1].map(s=>({s,th:limb(M.dark,.07),sh:limb(M.skin,.047),ft:limb(M.white,.042),cr:limb(M.steel,.014)}));
function pose(cr){for(const l of legs){const a=cr+(l.s>0?Math.PI:0),px=.1*l.s,pd=V(px,BB[1]+Math.cos(a)*.17,BB[2]+Math.sin(a)*.17),an=V(px,pd.y+.1,pd.z-.09),h=V(.09*l.s,HIP.y,HIP.z),d=Math.min(h.distanceTo(an),.859),A=.43,B=.43,q=(A*A-B*B+d*d)/(2*d),k=Math.sqrt(Math.max(0,A*A-q*q)),u=an.clone().sub(h).normalize(),f=V(0,-u.z,u.y);if(f.z<0)f.negate();const kn=h.clone().addScaledVector(u,q).addScaledVector(f,k);
  span(l.th,h,kn);span(l.sh,kn,an);span(l.ft,an,V(px,pd.y+.015,pd.z+.09));span(l.cr,V(px*.6,BB[1],BB[2]),V(px*.6,pd.y,pd.z))}}

bike.clear();wheels.length=legs.length=0;
