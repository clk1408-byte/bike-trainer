/* ---------- The ghost rider and race mode: what you see of them. The ride itself decides (Ghost.java, web/core.js) ---------- */
const RIVAL=(()=>{
  let race=false,ghosts=true,A={};const raceB=document.createElement('button'),ghostB=document.createElement('button');raceB.id='race';ghostB.id='ghosts';
  const paint=()=>{raceB.textContent='Race mode: '+(race?'on':'off');raceB.setAttribute('aria-pressed',race);raceB.hidden=pick!=='tremblant';ghostB.textContent='Silvio: '+(on()?'off in race mode':ghosts?'on':'off');ghostB.setAttribute('aria-pressed',ghosts&&!on());ghostB.disabled=on()};
  const on=()=>race&&pick==='tremblant',tell=(k,v)=>{if(typeof App!=='undefined'&&App.option)App.option(k,v)};
  raceB.onclick=()=>{race=!race;A.race=race;tell('race',race);paint()};ghostB.onclick=()=>{ghosts=!ghosts;A.ghosts=ghosts;tell('ghost',ghosts);paint()};
  const box=document.createElement('div');box.id='rival';box.hidden=true;box.setAttribute('role','status');box.innerHTML='<b></b><span></span>';document.body.append(box);
  const fin=document.createElement('div');fin.id='fin';fin.hidden=true;fin.innerHTML='<b></b>predicted finish';$('nc').parentNode.after(fin);
  /* the numbers as they come in, four times a second. The ghost joins the others on the road, on the map and on the hill profile */
  function update(a,key,time){A=a;if(a.race!==undefined)race=!!a.race;if(a.ghosts!==undefined)ghosts=!!a.ghosts;paint();
    fin.hidden=!(a.riding&&on());if(!fin.hidden){const t=a.finish>0?time(a.finish):'–';if(fin.firstChild.textContent!==t)fin.firstChild.textContent=t}
    const g=a.ghost;box.hidden=!g||!g.title;if(!g)return;box.className=g.state===3?'won':'';if(box.children[0].textContent!==g.title)box.children[0].textContent=g.title;if(box.children[1].textContent!==g.text)box.children[1].textContent=g.text;
    a.pals=[...(a.pals||[]),{id:'ghost',name:'Silvio',kit:'ghost',key,d:g.d,v:g.v,lap:a.lap||0,w:g.w,riding:true,age:a.age||0}]}
  /* drawn in full like a friend close by, where the scenery leaves room for it: about 25,000 triangles with the shadow */
  const room=was=>{const i=ren.info.render;return i.triangles<(was?345000:315000)&&i.calls<(was?250:225)};
  paint();return{raceB,ghostB,update,room,on,here:()=>!!A.ghost};
})();
