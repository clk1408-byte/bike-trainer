/* ---------- Christian, who challenges a runner now and then (Chaser.java, web/core.js decide; this is only how he looks): a white cap worn backwards,
   a white shirt, a black running vest with a blue drinking tube, and a small beard on the chin. Drawn here from scratch, no photo is used ---------- */
const CHASER=(()=>{
  function body(){const{walker,F}=WEEKEND.kit,B=walker(1,{run:1}),HAIR=3,black=F(24),white=F(4),blue=F(34),y=1.645,z=.117; // y, z: the middle of the head
    /* the vest: a panel on the back, a strap over each shoulder, one across the chest, and a bottle pocket */
    B.slab(.25,.3,.06,[0,1.25,-.095],black,{},.14);B.slab(.18,.05,.065,[0,1.17,-.11],F(25),{},.14);
    for(const s of[-1,1]){B.slab(.065,.33,.035,[s*.092,1.26,.175],black,{},.14);B.rod([s*.092,1.42,.19],[s*.1,1.49,.07],.026,.026,black,{},6);B.rod([s*.1,1.49,.07],[s*.092,1.39,-.09],.026,.026,black,{},6)}
    B.slab(.2,.024,.02,[0,1.24,.198],black);B.slab(.07,.13,.05,[-.092,1.19,.19],black,{},.14);
    /* the blue tube, from the back over the right shoulder to the chest */
    const tube=[[-.12,1.36,-.14],[-.132,1.5,.02],[-.125,1.45,.205],[-.08,1.29,.225],[-.025,1.31,.21]];for(let i=1;i<tube.length;i++)B.rod(tube[i-1],tube[i],.014,.014,blue,{},6);
    /* the cap, backwards: the gap above its strap shows at the forehead, the peak sticks out behind */
    B.ball([0,y+.041,z-.014],.122,white,[.94,.95,1.07],{},1);B.slab(.075,.034,.012,[0,y+.062,z+.11],HAIR);B.slab(.085,.009,.014,[0,y+.046,z+.116],white);B.slab(.115,.015,.095,[0,y+.035,z-.175],white,{},-.25);
    /* the beard on the chin */
    B.slab(.038,.032,.018,[0,y-.083,z+.08],F(35));return B}
  function make(){const{mat,shade}=WEEKEND.kit,g=body().geo();for(const[n,v]of[['iPal',[4,24,16,21]],['iRun',[0,0,0,0]]]){const a=new T.InstancedBufferAttribute(new Float32Array(v),4);a.setUsage(T.DynamicDrawUsage);g.setAttribute(n,a)}
    const m=new T.InstancedMesh(g,mat,1),o=new T.Group();m.setMatrixAt(0,new T.Matrix4());m.frustumCulled=false;m.castShadow=true;m.customDepthMaterial=shade;o.add(m);let stride=2;
    return{key:'christian',g:o,run(dt,v){if(v>.3)stride=(stride+(dt||0)*(7.5+v*.4))%6.28318;const r=g.attributes.iRun;r.setX(0,stride);r.needsUpdate=true;m.position.y=v>.3?.05*Math.abs(Math.sin(stride)):0}}}
  return{make}})();
