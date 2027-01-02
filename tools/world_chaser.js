/* ---------- Christian, who challenges a runner now and then (Chaser.java, web/core.js decide; this is only how he looks). He dresses for the place,
   and always has his small beard. In Dubai: a white cap worn backwards, a white shirt and a black running vest with a blue drinking tube. The body and
   stride are world_runner.js's. Drawn here from scratch, no photo is used, and no brands ---------- */
const CHASER=(()=>{
  const black='#141517',white='#f3f2ec';
  /* by ride: shirt, shorts, hat ('back', 'cap', 'visor', 'beanie', 'band') and its colour, vest, long sleeves, long tights, sunglasses.
     A ride that is not listed gets the Dubai outfit */
  const DUBAI={shirt:white,shorts:black,hat:'back',hatC:white,vest:black};
  const OUTFITS={dubai:DUBAI,
    parkway:{shirt:'#d22f2f',shorts:black,hat:'cap',hatC:white},
    'frank-kenny':{shirt:'#e7b93c',shorts:'#2b2f35',hat:'cap',hatC:black},
    amsterdam:{shirt:'#ff7a1a',shorts:black,hat:'band',hatC:white,sleeves:true},
    velodrome:{shirt:'#1e9be8',shorts:'#17305c',hat:'band',hatC:black},
    bolivia:{shirt:'#2f8f8b',shorts:black,hat:'beanie',hatC:'#b8242c',sleeves:true,tights:true,vest:black},
    'bolivia-up':{shirt:'#6a4c93',shorts:black,hat:'beanie',hatC:'#e7b93c',sleeves:true,tights:true,vest:black},
    champlain:{shirt:'#b4551f',shorts:black,hat:'cap',hatC:'#1f4f4a',sleeves:true},
    pollenca:{shirt:'#7fc7e8',shorts:'#17305c',hat:'visor',hatC:white,shades:true},
    rushmore:{shirt:'#1f3a6c',shorts:'#6b4a34',hat:'cap',hatC:'#b8242c'},
    tremblant:{shirt:'#c8e022',shorts:black,hat:'beanie',hatC:black,sleeves:true,tights:true},
    moraine:{shirt:'#b8242c',shorts:black,hat:'beanie',hatC:'#d9dcdc',sleeves:true,tights:true,vest:'#3a3f46'},
    villeneuve:{shirt:white,shorts:'#b8242c',hat:'visor',hatC:'#b8242c'},
    'central-park':{shirt:'#5d6266',shorts:black,hat:'cap',hatC:'#17305c',shades:true},
    'mexico-city':{shirt:'#e0457b',shorts:black,hat:'visor',hatC:white,shades:true},
    athens:{shirt:'#1f6fc0',shorts:white,hat:'band',hatC:white},
    paris:{shirt:'#17305c',shorts:white,hat:'back',hatC:'#b8242c'}};
  const gear=o=>(B,cap)=>{
    if(o.vest){ /* a panel on the back, a strap over each shoulder, one across the chest, a bottle pocket, and a drinking tube over the right shoulder */
      B.slab(.25,.3,.05,[0,1.29,-.1],o.vest,1);B.slab(.18,.05,.055,[0,1.21,-.112],'#5d6266',1);
      for(const s of[-1,1]){B.slab(.055,.25,.025,[s*.092,1.33,.112],o.vest,1,-.08);B.rod([s*.092,1.45,.102],[s*.1,1.505,.01],.022,o.vest,1);B.rod([s*.1,1.505,.01],[s*.092,1.43,-.1],.022,o.vest,1)}
      B.slab(.2,.022,.018,[0,1.3,.122],o.vest,1);B.slab(.07,.12,.045,[-.092,1.25,.125],o.vest,1);
      const tube=[[-.12,1.4,-.125],[-.13,1.525,0],[-.12,1.47,.11],[-.08,1.36,.132],[-.025,1.37,.124]];for(let i=1;i<tube.length;i++)B.rod(tube[i-1],tube[i],.012,'#1e9be8',1)}
    const c=o.hatC,ring=(y,r,t)=>{const g=new T.TorusGeometry(r,t,5,20);g.rotateX(Math.PI/2-.2);g.scale(.95,1,1.06);g.translate(0,y,.008);B.add(g,c,2)};
    if(o.hat==='back'){ /* the gap above its strap shows at the forehead, the peak sticks out behind */
      cap(1.668,.006,.108,[.95,1.08,1.05],c,1.5,-.2);B.slab(.085,.012,.014,[0,1.685,.117],c,2);B.slab(.11,.014,.085,[0,1.655,-.138],c,2,-.25)}
    else if(o.hat==='cap'){cap(1.668,.006,.108,[.95,1.08,1.05],c,1.5,-.2);B.slab(.11,.012,.085,[0,1.698,.14],c,2,.08)}
    else if(o.hat==='visor'){ring(1.692,.096,.012);B.slab(.115,.01,.085,[0,1.7,.138],c,2,.08)}
    else if(o.hat==='beanie'){cap(1.668,.002,.11,[.95,1.18,1.05],c,1.55,-.28);ring(1.69,.1,.012);B.ball([0,1.795,-.03],.028,[1,1,1],c,2)}
    else ring(1.69,.096,.012);
    if(o.shades){for(const s of[-1,1]){B.slab(.04,.022,.008,[s*.031,1.662,.113],black,2);B.slab(.006,.006,.105,[s*.083,1.664,.062],black,2)}B.slab(.024,.005,.006,[0,1.668,.114],black,2)}
    /* the beard on the chin */
    B.ball([0,1.573,.082],.022,[1.1,.85,.7],'#6b4a34',2)};
  function make(ride){const o=OUTFITS[ride]||DUBAI,r=RUNNER.make({shirt:o.shirt,shorts:o.shorts,hair:'#5b3a22',sleeves:o.sleeves,tights:o.tights,gear:gear(o)});return{key:'christian',g:r.g,run:r.run}}
  return{make,OUTFITS}})();
