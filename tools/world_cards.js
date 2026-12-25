/* ---------- Place cards: a line or two about where you are, for a few seconds, at six places on Death Road (Options, "Place cards"). Every fact has its source in credits/bolivia-cards.md ---------- */
const CARDS=(()=>{
  /* metres from La Cumbre, name, going down, going up when that is different */
  const L=[[0,'La Cumbre, 4,640 m','The air here is about 40% thinner than at the sea. Before the descent many people pour a little alcohol on the ground, for Pachamama, Mother Earth.','The top. Yolosa lies 3,440 m below you, and the air here is about 40% thinner than at the sea.'],
    [31380,'The old road, 3,150 m','Built in the 1930s, much of it by Paraguayan prisoners of war. In places it is less than 3 m wide. Traffic keeps left, so that drivers can see the edge.','The old road ends here. Since 2006 most traffic takes the new road ahead of you.'],
    [34548,'A memorial','Crosses along this road stand where people lost their lives.'],
    [39167,'Postcard Corner, 2,560 m','The classic photo of this road is taken here. In places the drop beside it is about 600 m.'],
    [42400,'The falls, 2,300 m','Water comes down the cliff onto the road. Warm, damp air rises from the lowlands, cools here and turns to cloud. The forest lives on it.'],
    [61208,'Yolosa, 1,200 m','You came down 3,440 m, from the high pass to the warm valley. The town of Coroico lies on the hill above.','La Cumbre is 61 km away and 3,440 m higher. The town of Coroico lies on the hill behind you.']];
  const SHOW=7,box=document.createElement('div'),b=document.createElement('b'),p=document.createElement('p');box.id='card';box.setAttribute('role','status');box.append(b,p);document.body.append(box);
  const css=document.createElement('style');css.textContent='#card{position:fixed;left:12px;top:112px;width:min(320px,calc(100vw - 24px));box-sizing:border-box;padding:10px 14px;border-radius:12px;background:rgba(16,24,32,.82);color:#fff;font-size:15px;line-height:1.35;pointer-events:none;opacity:0;visibility:hidden;transition:opacity .6s,visibility .6s;z-index:3}#card.on{opacity:1;visibility:visible}#card b{display:block;font-size:16px;margin-bottom:2px}#card p{margin:0}';document.head.append(css);
  let show=store.get('cards')!==false,last=null,left=0,seen=new Set(),ride=null;const but=document.createElement('button');but.id='placecards';const say=()=>{but.textContent='Place cards: '+(show?'on':'off');but.setAttribute('aria-pressed',show)},hide=()=>{left=0;box.classList.remove('on')};say();but.onclick=()=>{show=!show;store.set('cards',show);if(!show)hide();say()};
  /* called with every picture; dt in seconds. A card comes 40 m before its place, once in a ride, and only when you ride there: a jump along the course shows none */
  function step(dt){if(R!==ride){ride=R;last=null;seen=new Set();hide()}if(left>0&&(left-=dt)<=0)hide();if(!show||!(R&&R.andes))return;const up=R.y[0]<R.y[R.n-1],d=st.d,was=last;last=d;if(was===null)return;if(Math.abs(d-was)>30){if(d<was)seen=new Set();hide();return}if(d<=was)return;
    L.forEach((c,i)=>{const at=clamp((up?R.len-c[0]:c[0])-40,5,R.len-60);if(seen.has(i)||was>=at||d<at)return;seen.add(i);b.textContent=c[1];p.textContent=up&&c[3]||c[2];box.classList.add('on');left=SHOW})}
  return{step,but,list:L,box};
})();
