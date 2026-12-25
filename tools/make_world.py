#!/usr/bin/env python3
"""Turns tools/world_base.html (the first "GPX Ride World" page) and tools/world_*.js into the page inside the app.
Usage: tools/make_world.py   ->  android/assets/world/index.html          (tools/build.sh builds this and the laptop page)
Each change must match exactly once, so a changed original stops here instead of half-working."""
import re
import sys

import os
s = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "world_base.html"), encoding="utf-8").read()

def sub(a, b):
    global s
    if s.count(a) != 1: sys.exit("Expected once, found %d: %s" % (s.count(a), a[:90]))
    s = s.replace(a, b)

# Nothing from the internet
s, n = re.subn(r'<link rel="stylesheet" href="https://fonts[^>]*>\n', "", s); assert n == 1
sub("https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js", "three.min.js")
sub('accept=".gpx,application/gpx+xml,text/xml" ', "")
s, n = re.subn(r'(<option value="champlain">[^<]*</option>)', r'\1<option value="frank-kenny">Frank Kenny Road</option><option value="tremblant">Mont-Tremblant 70.3</option><option value="bolivia">Death Road, Bolivia</option><option value="bolivia-up">Death Road, uphill</option>', s); assert n == 1
sub("if(matchMedia('(prefers-reduced-motion:reduce)').matches)run(false);", "")

# The app decides speed and position
sub("function physics(dt){", "function physics(dt){return APP.step(dt);")
sub("load(src,d??(store.get('pos')||{})[k]??0);save()}", "load(src,d??App.saved(k));save()}")
sub("dress();drawStatic();seek(d||0)}", "dress();drawStatic();seek(d||0);APP.loaded()}")
sub("st.k=null;say('');place(0);hud()}", "st.k=null;say('');place(0);hud();App.seek(st.d)}")
sub("async function openFile(f){if(!f)return;", "async function openFile(f){if(!f)return;if(/\\.json$/i.test(f.name))return APP.importPack(f);")
sub("run(true);save()}catch(e){say(e.message||'That file could not be read.')", "save()}catch(e){say(e.message||'That file could not be read.')")
sub("setPixelRatio(Math.min(devicePixelRatio||1,1.75))", "setPixelRatio(Math.min(devicePixelRatio||1,1.5))")
sub("$('nc').textContent=", "if(!APP.on())$('nc').textContent=")
sub("document.fonts&&document.fonts.ready.then(drawStatic);\n", "")

here = __file__.rsplit("/", 1)[0]

# ---- Look: see world_look.js ----
def suball(a, b, n):
    global s
    if s.count(a) != n: sys.exit("Expected %d, found %d: %s" % (n, s.count(a), a[:90]))
    s = s.replace(a, b)
sub("/* fields: an angled patchwork of farm lots */", "/*LOOK*/\n/* fields: an angled patchwork of farm lots */")
sub("const g=new Geo(),x0=ci*CH,z0=cj*CH,L=[];", "const g=new Geo(),GR=new LOOK.Land(),WA=new Geo(),x0=ci*CH,z0=cj*CH,L=[];g.TR=[];g.RD=new LOOK.Land();")
suball("g.tri(X,a.h,Z,", "GR.tri(X,a.h,Z,", 4)
sub("g.quad([X,L,Z]", "WA.quad([X,L,Z]")
sub("const s0=(.94+.1*h2(X,Z))*row;", "GR.k=open?0:sm(8.5,15,dm);const s0=(.94+.1*h2(X,Z))*(open?row:1);")
sub("col=C(P.fields[e]);row=e===1||e===2?((j+i)&1?.93:1):1}else if(k===12)", "col=C(P===S.summer?['#7f9a3f','#5f8f3a','#9aa352','#6f9a45'][e]:P.fields[e]);crop=e<2?-1:0;row=1}else if(k===12)")
sub("row=1;if(dm>=14){if(k===2)", "row=1;if(dm>=(k<2?8:14)){if(k===2)")
sub("t=f<.2?4:f<.42?0:f<.6?1:f<.72?2:3;", "t=f<.2?4:f<.42?0:f<.6?1:f<.72?2:3;let crop=0;")
sub("blue=C(snow?'#c9d9e4':'#4f86a3');", "blue=C(snow?'#c9d9e4':'#56716c');")
sub("const sh=(.94+.1*h2(X,Z))*row;", "GR.k=inBox(mx,mz)&&MAP.cls(mx,mz)===2&&dm>14?.8:crop;const sh=(.94+.1*h2(X,Z))*row;")
sub("const m=g.mesh(true);for(const e of extra)m.add(e);scene.add(m);return m}", "const m=g.mesh(true);for(const e of extra)m.add(e);LOOK.finish(m,GR,WA,g.RD,g.TR,ci,cj);scene.add(m);return m}")
suball("scene.remove(m);m.geometry.dispose()", "scene.remove(m);LOOK.drop(m)", 2)
sub("g.quad(E(a,-h,t),E(a,h,t),E(b,h,t),E(b,-h,t),d?dirt:w<2?walk:tar,k)", "(d||w<2?g:g.RD).quad(E(a,-h,t),E(a,h,t),E(b,h,t),E(b,-h,t),d?dirt:w<2?walk:tar,k)")
sub("for(const[a,b,w,d]of c.roads){", "for(const[a,b,w,d]of c.roads){if(LOOK.inSite(a[0],a[1])||LOOK.inSite(b[0],b[1]))continue;")
sub("for(const[t,nm]of R.signs){", "for(const[t,nm]of R.signs){if(R.site&&Math.abs(t-R.site.lane[0])<60)continue;")
# at a lookout the camera rises enough to see over the wall
sub("look.y-=Math.abs(pan)*1.1}}", "look.y-=Math.abs(pan)*(R.site?1.5:1.1);if(R.site)eye.y+=1.3*Math.abs(pan)*(1-sm(60,120,Math.abs(st.d-R.site.lane[0]-40)))}}")
sub("for(const s of[-1,1]){Z(3.5*s,-.13,4.6*s,-.2,sc);", "for(const s of[-1,1]){if(R.site&&LOOK.inSite(...LOOK.xz(E(i,6*s,0))))continue;Z(3.5*s,-.13,4.6*s,-.2,sc);")
sub("const x=samp(R.x,st.d),y=samp(R.y,st.d),z=samp(R.z,st.d),i=Math.round(st.d/STEP);", "let x=samp(R.x,st.d),y=samp(R.y,st.d),z=samp(R.z,st.d);const i=Math.round(st.d/STEP),U=APP.turning(dt);")
sub("yaw=Math.atan2(samp(R.x,b)-samp(R.x,a),samp(R.z,b)-samp(R.z,a));", "yaw=U?U[3]:Math.atan2(samp(R.x,b)-samp(R.x,a),samp(R.z,b)-samp(R.z,a));if(U){x=U[0];y=U[1];z=U[2]}")
sub("const s=Math.sin(st.yaw),c=Math.cos(st.yaw),g=slope(st.d),", "const s=Math.sin(st.yaw),c=Math.cos(st.yaw),g=U?0:slope(st.d),")
# denser woods beside the road
sub("if(dm>5&&!view&&!open)for(let n=0;n<(far?1:2);n++){if(h2(X+n,Z+n*3)>(far?.66:n?.62:.97))continue;", "if(dm>5&&!view&&!open)for(let n=0;n<(far?1:dm<42?5:3);n++){if(h2(X+n,Z+n*3)>(far?.8:n?.7:.97))continue;")
# road: textured asphalt, grass to the edge, solid centre line in the park
sub("const a=Math.max(0,i0-60),b=Math.min(R.n-1,i0+270),g=new Geo(),", "const a=Math.max(0,i0-60),b=Math.min(R.n-1,i0+270),g=new LOOK.Land(),RD=new LOOK.Land(),")
sub("strip(g,-3.5,0,3.5,0,road,.97+.06*h2(i,1));for(const s of[-1,1]){strip(g,3.5*s,0,4.6*s,-.06,sho);strip(g,4.6*s,-.06,10*s,-.75,ver)}",
    "strip(RD,-3.5,0,3.5,0,road,1);const lot=s=>LOOK.inSite(...LOOK.xz(at(i,6*s,0)));for(const s of[-1,1]){if(lot(s))continue;const w=R.forest?3.72:4.5;strip(RD,3.5*s,0,w*s,-.03,sho);strip(g,w*s,-.03,10*s,-.75,ver)}")
sub("if(i%3!==2)strip(d,-.07,.025,.07,.025,yel);for(const s of[-1,1])strip(d,3.08*s,.025,3.2*s,.025,wht);", "if((R.forest||i%3!==2)&&!PLACES.quiet(i)&&!(lot(1)&&lot(-1)))strip(d,-.06,.025,.06,.025,yel);for(const s of[-1,1])if(!R.forest&&!PLACES.quiet(i))strip(d,3.08*s,.025,3.2*s,.025,wht);")
sub("yel=C('#e6b62c')", "yel=C('#d9a02f')")
sub("for(let k=0;k<4;k++){const s=k&1?1:-1,o=s*(5+4*h2(i,k+3))", "for(let k=0;k<0;k++){const s=k&1?1:-1,o=s*(5+4*h2(i,k+3))")
sub("const m1=g.mesh(false),m2=d.mesh(false),m3=pr.mesh(true);", "const m1=g.mesh(LOOK.groundM),m2=d.mesh(false),m3=pr.mesh(true);{const r=RD.mesh(LOOK.roadM);r.userData.own=true;roadG.add(r)}LOOK.roadside(roadG,a,b,at,nr);")
sub("for(const l of R.looks)if(l[5])for(let i=a;i<b;i++)", "if(!R.site)for(const l of R.looks)if(l[5])for(let i=a;i<b;i++)")
sub("P===S.autumn?'#5f87a0':'#4f8fb5'),e=", "P===S.autumn?'#4b6d82':'#3a6f92'),e=")
sub("y-=carve(x,z)*sm(9,24,d);", "y-=carve(x,z)*sm(5,13,d);") # streams run right up to the bridge
# lookout, valley, light
sub("names:src.names||[]};", "names:src.names||[],site:src.site,picnic:src.picnic};LOOK.setSite(src.site);")
sub("  return{b:B,d,h:y};\n", "  if(R.site)y=LOOK.flat(x,z,B,y);y=PLACES.flat(x,z,B,y);\n  return{b:B,d,h:y};\n")
sub("farMesh.frustumCulled=false;farMesh.userData.y=y;scene.add(farMesh)}", "farMesh.frustumCulled=false;farMesh.userData.y=y;LOOK.valley(farMesh);scene.add(farMesh)}")
sub("if(R)buildFar();st.k=null;roadAt=-1e9}", "LOOK.bake();if(R){buildFar();LOOK.buildSite();LOOK.buildLots();PLACES.build()}st.k=null;roadAt=-1e9}")
sub("const k=Math.floor(x/CH)+','+Math.floor(z/CH);if(k!==st.k){st.k=k;stream(x,z,420)}\n}", "LOOK.near(x,z);PLACES.near(x,z);const k=Math.floor(x/CH)+','+Math.floor(z/CH);if(k!==st.k){st.k=k;stream(x,z,420)}\n}")
sub("torso.forEach(o=>o.visible=st.view!==1);", "APP.riders(dt,ox,y,oz);")
# riders: drawn in world_places.js, so the page's own simple one goes
sub("/* ---------- Ride ---------- */", "bike.clear();wheels.length=legs.length=0;\n/* ---------- Ride ---------- */")
# places
sub("function load(src,d){const mine=!!MAP;useMap=false;buildRoute(src);", "function load(src,d){const mine=!!MAP;useMap=false;buildRoute(src);PLACES.setup(src);")
sub("*(l[5]?1:.75);if(w>0)", "*(l[5]?1:l[6]?.75:.25);if(w>0)")
# hydro poles on the side the map shows, name boards and gravestones
sub("if(i%9===0&&!R.forest){const p=at(i,8.2,-.5);", "if(i%9===0&&!R.forest&&!PLACES.quiet(i,40)){const po=8.2*PLACES.pole(i),p=at(i,po,-.5);")
sub("const e=i+9<=R.n-1?at(i+9,8.2,-.5):null;", "const e=i+9<=R.n-1&&!PLACES.quiet(i+9,40)&&PLACES.pole(i+9)*po>0?at(i+9,po,-.5):null;")
sub("for(const[k,x,z]of c.nodes){let y=", "for(const[k,x,z,nt]of c.nodes){if(k==='label'){extra.push(PLACES.label(nt,x,z));continue}if(k==='grave'){g.stamp(BOXP,x,ground(x,z)-.35,z,1.5,.95,1.2,[C(h2(x,z)<.5?'#8e9091':'#6f6d6c')]);continue}let y=")
sub("setPixelRatio(Math.min(devicePixelRatio||1,1.5))", "setPixelRatio(LOOK.ratio())")
sub("last=now;if(!R)return;", "last=now;if(!R)return;LOOK.pace(dt,now);")
sub("ren.outputEncoding=T.sRGBEncoding;", "ren.outputEncoding=T.sRGBEncoding;ren.toneMapping=T.ACESFilmicToneMapping;ren.toneMappingExposure=1.12;")
sub('<option value="autumn">Autumn</option><option value="summer">Summer</option>', '<option value="summer">Summer</option><option value="autumn">Autumn</option>')
sub("let P=S.autumn;", "Object.assign(S.summer,{top:'#7ea6c9',low:'#dfe5e6',sun:'#fff1d6',sky:'#dfeaf2',gnd:'#7c8a55',si:1.4,verge:'#728c45',fields:['#8fae4e','#6f9a43','#a3a45c','#7ba348','#5d8a3c'],leaf:['#86a83c','#97b646','#76983a','#a6c052','#7f9f45'],fir:'#4a6e48',road:'#77727a',shoulder:'#8f8768'});Object.assign(S.autumn,{road:'#827d80',shoulder:'#8f8262',si:1.35});let P=S.summer;")
sub("P=S[$('season').value]||S.autumn;", "P=S[$('season').value]||S.summer;")
# sky: thin cloud and haze, and beyond the valley a far shore of blue hills
sub("g:{value:new T.Color()}}", "g:{value:new T.Color()},fl:{value:new T.Color()},fo:{value:0}}")
sub("gl_FragColor=vec4(c,1.);\\n#include <encodings_fragment>", "if(fo>.5){float az=atan(n.z,n.x);float hl=.0035+.0042*(sin(az*2.3+.6)*.5+.5)+.0022*sin(az*5.1+2.)+.0011*sin(az*13.7)+.0005*sin(az*37.);c=mix(fl,c,smoothstep(hl-.0015,hl+.0015,n.y));c=mix(c,fl*1.06,smoothstep(-.012,-.03,n.y));}gl_FragColor=vec4(c,1.);\\n#include <encodings_fragment>")
sub("hillMat.color.copy(C(P.hill))", "sky.material.uniforms.fl.value.copy(C(P===S.winter?'#b9c6d2':P===S.autumn?'#a9aca0':'#9db0b2')).lerp(low,.25);sky.material.uniforms.fo.value=R&&R.forest?1:0;hillMat.color.copy(C(P.hill))")
sub("float d=max(dot(n,s),0.);", "vec2 q=n.xz/(n.y+.14)*1.1;float cl=0.,am=.5;for(int i=0;i<4;i++){vec2 w=floor(q),f=fract(q);f=f*f*(3.-2.*f);cl+=am*mix(mix(hs(w),hs(w+vec2(1.,0.)),f.x),mix(hs(w+vec2(0.,1.)),hs(w+vec2(1.,1.)),f.x),f.y);q=q*2.1+vec2(3.7,1.3);am*=.5;}c=mix(c,mix(b,vec3(1.),.55),smoothstep(.42,.85,cl)*smoothstep(.02,.3,n.y)*.75);float d=max(dot(n,s),0.);")
sub("fragmentShader:'uniform vec3 a,b,s,g;varying vec3 v;void main(){", "fragmentShader:'uniform vec3 a,b,s,g,fl;uniform float fo;varying vec3 v;float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}void main(){")
s = s.replace("/*LOOK*/", open(here + "/world_joints.js", encoding="utf-8").read() + open(here + "/world_look.js", encoding="utf-8").read().replace("nearG(", "near(") + open(here + "/world_places.js", encoding="utf-8").read() + open(here + "/world_farm.js", encoding="utf-8").read() + open(here + "/world_traffic.js", encoding="utf-8").read() + open(here + "/world_crowd.js", encoding="utf-8").read() + open(here + "/world_wildlife.js", encoding="utf-8").read() + "const SEASONS=S;\n" + open(here + "/world_andes.js", encoding="utf-8").read() + open(here + "/world_bolivia.js", encoding="utf-8").read() + open(here + "/world_scan.js", encoding="utf-8").read())
# side roads near a spot: looked up in small squares, because a long ride has thousands of pieces
sub("const c=useMap&&MAP.ch.get(i+','+j);if(c)for(const s of c.roads){", "const c=useMap&&H.get(i*65536+j);if(c)for(const s of c){")
sub("function nearRoad(x,z,r,back){const a=Math.floor(x/CH),b=Math.floor(z/CH);let m=r,f=null;for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){", "function nearRoad(x,z,r,back){if(!useMap||!MAP)return null;let H=MAP.rh;if(!H){H=MAP.rh=new Map();for(const c of MAP.ch.values())for(const s of c.roads){const k=Math.floor((s[0][0]+s[1][0])/64)*65536+Math.floor((s[0][1]+s[1][1])/64);const l=H.get(k);l?l.push(s):H.set(k,[s])}}const e=r+8,a=Math.floor((x-e)/32),b=Math.floor((z-e)/32),a1=Math.floor((x+e)/32),b1=Math.floor((z+e)/32);let m=r,f=null;for(let i=a;i<=a1;i++)for(let j=b;j<=b1;j++){")
# ---- Open farm roads (Frank Kenny Road): see world_farm.js ----
sub('<option value="winter">Winter</option></select>', '<option value="winter">Winter</option></select>\n   <select id="traffic" aria-label="Traffic" hidden><option value="off">Traffic: off</option><option value="light">Traffic: light</option><option value="normal">Traffic: more</option></select><button id="carsound" hidden>Car sound: on</button>')
sub("site:src.site,picnic:src.picnic};", "site:src.site,picnic:src.picnic,road:src.road,lane:src.lane};")
sub("PLACES.build()}st.k=null", "PLACES.build();FARM.build();TRAFFIC.clear();TRAFFIC.show();CROWD.show();WILD.clear();BOLIVIA.clear();BOLIVIA.show()}st.k=null")
sub("PLACES.near(x,z);const k=", "PLACES.near(x,z);FARM.near();const k=")
sub("strip(RD,-3.5,0,3.5,0,road,1);const lot=s", "strip(RD,-3.5,0,3.5,0,road,1);if(R.road){for(const s of[-1,1]){strip(RD,3.5*s,0,FARM.TAR*s,-.01,C(P===S.winter?'#8a8d92':'#83827f'));strip(RD,FARM.TAR*s,-.01,FARM.GRAV*s,-.05,C(P===S.winter?'#d6dbe1':'#8f8d89'));strip(g,FARM.GRAV*s,-.05,FARM.OUT*s,-.76,ver)}FARM.lines(d,i,at,strip,yel,wht);if(!i||i%200)continue}const lot=s")
sub("for(const s of[-1,1]){if(lot(s))continue;const w=R.forest", "for(const s of[-1,1]){if(R.road||lot(s))continue;const w=R.forest")
sub("if((R.forest||i%3!==2)&&!PLACES.quiet(i)", "if(!R.road&&(R.forest||i%3!==2)&&!PLACES.quiet(i)")
sub("for(const s of[-1,1])if(!R.forest&&!PLACES.quiet(i))strip", "for(const s of[-1,1])if(!R.road&&!R.forest&&!PLACES.quiet(i))strip")
sub("if(i%9===0&&!R.forest&&!PLACES", "if(i%9===0&&!R.road&&!R.forest&&!PLACES")
sub("if(i&&i%200===0){const p=at(i,5.6,0)", "if(i&&i%200===0){const p=at(i,R.road?8:5.6,0)")
sub("const p=at(i,6.4,0);roadG.add(board(nm", "const p=at(i,R.road?9:6.4,0);roadG.add(board(nm")
sub("if(useMap){for(const[t,nm]of MAP.turns){", "if(useMap&&!R.road){for(const[t,nm]of MAP.turns){")
sub("LOOK.roadside(roadG,a,b,at,nr);m2", "LOOK.roadside(roadG,a,b,at,nr);if(R.road&&FARM.on())FARM.verge(roadG,a,b,at,nr,i0);m2")
sub("Z(-3.5,-.13,3.5,-.13,rc);", "const wd=R.road?2.5:0;Z(-3.5-wd,-.13,3.5+wd,-.13,rc);")
sub("Z(3.5*s,-.13,4.6*s,-.2,sc);Z(4.6*s,-.2,10*s,-.9,vc)", "Z((3.5+wd)*s,-.13,(4.6+wd)*s,-.2,sc);Z((4.6+wd)*s,-.2,(10+wd*.7)*s,-.9,vc)")
sub("for(let i=a;i<b;i++){const strip=", "for(const i of FARM.idx(a,b,i0)){const strip=")
# crops and woods
sub("else{col=C(P.verge);row=1.06}}", "else{col=C(P.verge);row=1.06}if(k<2||k===4||k===5){const fc=FARM.cellCol(mx,mz);if(fc&&dm>8.5){col=fc[0];crop=fc[1]?-1:0;row=1}else if(R.road)crop=0}}")
sub("if(k===2&&dm>7)for(let n=0;n<(far?1:2);n++){if(h2(X+n,Z+n*3)>(far?.6:n?.5:.95))continue;", "if(k===2&&R.road&&dm>9&&dm<34)for(let n=0;n<4;n++){const bx=X+h2(X+n,Z)*Q,bz=Z+h2(Z+n,X)*Q,c=C(P.leaf[(h2(X+n,Z-n)*97|0)%5]);if(land(bx,bz).d>12&&!nearRoad(bx,bz,2))g.stamp(PROP.bush,bx,ground(bx,bz)-.2,bz,1.1+h2(n,X),1.1+1.2*h2(n,Z),n,[c,c])}if(k===2&&dm>7)for(let n=0;n<(far?1:R.road&&dm<60?3:2);n++){if(h2(X+n,Z+n*3)>(far?R.road?.9:.6:n?R.road?.75:.5:.95))continue;")
# side roads meet the wider road at its edge
sub("return[x,roadY(x,z)+o,z]},t=w<3", "return[x,roadY(x,z)+o-(R.road?.046*(1-sm(8,14,land(x,z).d)):0),z]},t=w<3")
sub("if(la<3.4&&lb<3.4)continue;", "const tail=MAP.joined||R.road&&Math.hypot(b[0]-R.x[R.n-1],b[1]-R.z[R.n-1])<26&&(b[0]-R.x[R.n-1])*(R.x[R.n-1]-R.x[R.n-4])+(b[1]-R.z[R.n-1])*(R.z[R.n-1]-R.z[R.n-4])>-30;if(la<3.4&&lb<3.4&&!tail)continue;")
sub("for(const[a,b,w,d]of c.roads){if(LOOK", "for(const[a,b,w,d]of c.roads){if(LOOK") if 0 else None
sub("if(la<4.6&&lb<4.6&&w>5)continue;", "if(la<4.6&&lb<4.6&&w>5&&!tail||R.road&&la<6.2&&lb<6.2&&!tail)continue;")
sub("sm(4.6,17,l.d))};", "sm(R.road?7:4.6,R.road?20:17,l.d))};")
sub("d?dirt:w<2?walk:tar,k)", "d?R.road&&w>5?C(snow?'#cfd2d4':'#8b8780'):dirt:w<2?walk:tar,k)")
sub("(d||w<2?g:g.RD).quad", "((d&&!(R.road&&w>5))||w<2?g:g.RD).quad")
sub("else if(k==='stop')g.stamp(STOP,", "else if(k==='stop'&&R.road)g.stamp(STOP,X,Math.max(y,ground(X,Z)-.1),Z,1,1,ry,[steel,C('#c3202b')]);else if(k==='stop')g.stamp(STOP,")
sub("for(let i=a;i<b;i++)if(MAP.rails.has(i))for", "for(let i=a;i<b;i++)if(MAP.rails.has(i)&&!R.road)for")
sub("for(const s of[-1,1])g.quad(E(a,s*h,t),E(a,s*(h+.9),-.7),E(b,s*(h+.9),-.7),E(b,s*h,t),sho,.95)}", "for(const s of[-1,1])if(R.road&&w>4){const v=C(P.verge),gv=R.scan&&!R.turn&&!snow?C(P.road).clone().multiplyScalar(1.07):C(snow?'#d6dbe1':'#8f8d89');if(Math.min(la,lb)<9){g.RD.quad(E(a,s*h,t),E(a,s*(h+.8),t-.02),E(b,s*(h+.8),t-.02),E(b,s*h,t),gv,1);continue}g.RD.quad(E(a,s*h,t),E(a,s*(h+.8),t-.05),E(b,s*(h+.8),t-.05),E(b,s*h,t),gv,1);(g.VG=g.VG||new LOOK.Land()).quad(E(a,s*(h+.8),t-.05),E(a,s*(h+3.4),-.8),E(b,s*(h+3.4),-.8),E(b,s*(h+.8),t-.05),v,1)}else g.quad(E(a,s*h,t),E(a,s*(h+.9),-.7),E(b,s*(h+.9),-.7),E(b,s*h,t),sho,.95)}")
sub("LOOK.finish(m,GR,WA,g.RD,g.TR,ci,cj);", "LOOK.finish(m,GR,WA,g.RD,g.TR,ci,cj);if(g.VG)m.add(g.VG.mesh(LOOK.groundM));")
# buildings with their own colours
sub("const[kind,name,p]=b,n=p.length/2,", "const sy=b[3]||{};if(sy.hide)return;const[kind,name,p]=b,n=p.length/2,")
sub("const wall=C(kind==='cabin'", "const wall=C(sy.w?sy.w:kind==='cabin'")
sub("top=C(snow?'#eef2f6':glass", "top=C(snow?'#eef2f6':sy.t?sy.t:glass")
sub("const h=church?7:glass", "const h=sy.h?sy.h:church?7:glass")
sub("[x1,y+h,z1],[x0,y+h,z0],wall);", "[x1,y+h,z1],[x0,y+h,z0],wall);if(FARM.face(g,sy,[x0,z0,x1,z1],l,y,h,sg,Wd,L))continue;")
sub("g.tri(...W(a,d,y+h-.1),...W(a,e,y+h-.1),...W(a,t,ry-.15),wall);g.tri(...W(c,d,y+h-.1),...W(c,e,y+h-.1),...W(c,t,ry-.15),wall);", "const gb=sy.gc?C(sy.gc):wall;g.tri(...W(a,d,y+h-.1),...W(a,e,y+h-.1),...W(a,t,ry-.15),gb);g.tri(...W(c,d,y+h-.1),...W(c,e,y+h-.1),...W(c,t,ry-.15),gb);")
sub("$('osm').hidden=!useMap}", "$('osm').hidden=!useMap;$('osm').textContent='Map data © OpenStreetMap contributors'+(MAP&&MAP.credit?'. '+MAP.credit:'')}")
# ---- Tremblant: real mountains, rivers that fall along their way, a course that crosses itself ----
sub("if(k0<1)y-=carve(x,z)", "if(MAP&&useMap&&MAP.dem){const D=demH(x,z),q=sm(18,125,d),lt=inBox(x,z)?MAP.cls(x,z)===16?.25:1:1;y=mix(B-.5-.3*sm(17,24,d),D+lt*sm(20,90,d)*(noise(x/75,z/75)*1.7+noise(x/21,z/21)*.7),q);if(d<27)y=Math.min(y,B-.45+Math.max(0,d-18)*.3);if(inBox(x,z)){const g=near(MAP.wd,x,z);if(g<5){const L=near(MAP.lv,x,z);y=g<.55?L-1.6:Math.max(L+.12*g,mix(L+.35*g,y,sm(0,5,g)))}}}\n  if(k0<1)y-=carve(x,z)")
sub("let MAP=null,useMap=false;", "let MAP=null,useMap=false;\nconst demH=(x,z)=>{const D=MAP.dem,u=clamp((x-D.x0)/D.c,0,D.w-1.01),v=clamp((z-D.z0)/D.c,0,D.h-1.01),i=u|0,j=v|0,a=u-i,b=v-j,k=j*D.w+i,A=D.a;return mix(mix(A[k],A[k+1],a),mix(A[k+D.w],A[k+D.w+1],a),b)/4};")
sub("const M=MAP,key=", "if(MAP.dem&&!MAP.dem.a){const s=atob(MAP.dem.d),n=s.length/2,a=new Int16Array(n);for(let i=0;i<n;i++)a[i]=s.charCodeAt(i*2)|s.charCodeAt(i*2+1)<<8;MAP.dem.a=a;MAP.dem.d=''}const M=MAP,key=")
sub("M.wid=new Uint8Array(w*h);", "M.wid=new Uint16Array(w*h);")
sub("lakes.forEach((a,n)=>{x.clearRect(0,0,w,h);poly(a[1]);const d=x.getImageData(0,0,w,h).data;for(let i=0;i<g.length;i++)if(d[i*4+3]>127){M.wid[i]=n+1;M.wd[i]=0}});",
    "lakes.forEach((a,n)=>{let u0=1e9,u1=0,v0=1e9,v1=0;for(const p of a[1])for(let i=0;i<p.length;i+=2){const u=p[i]/Q-i0,v=p[i+1]/Q-j0;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)}u0=clamp(Math.floor(u0),0,w-1);v0=clamp(Math.floor(v0),0,h-1);const W=clamp(Math.ceil(u1)-u0+1,1,w-u0),H=clamp(Math.ceil(v1)-v0+1,1,h-v0);x.clearRect(u0,v0,W,H);poly(a[1]);const d=x.getImageData(u0,v0,W,H).data;for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(d[(j*W+i)*4+3]>(M.levels?70:127)){const k=(j+v0)*w+i+u0;M.wid[k]=n+1;M.wd[k]=0}});")
sub("if(R.forest){ // water level", "if(M.levels){spread(w,h,M.wd,M.wid);let a=new Float32Array(w*h);for(let i=0;i<a.length;i++)a[i]=M.wid[i]?M.levels[M.wid[i]-1]:0;for(let n=0;n<8;n++){const b=a.slice();for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){const k=j*w+i;if(M.wd[k]>9)continue;b[k]=(a[k]*2+a[k-1]+a[k+1]+a[k-w]+a[k+w])/6}a=b}M.lv=a;M.level=[]}else if(R.forest){ // water level")
sub("if(L!==undefined){const wc=", "if(L!==undefined||MAP.lv){const wc=")
sub("WA.quad([X,L,Z],[X,L,Z+Q],[X+Q,L,Z+Q],[X+Q,L,Z],wc,e)", "if(MAP.lv){const V=(x,z)=>[x,near(MAP.lv,x,z),z];WA.quad(V(X,Z),V(X,Z+Q),V(X+Q,Z+Q),V(X+Q,Z),wc,e)}else WA.quad([X,L,Z],[X,L,Z+Q],[X+Q,L,Z+Q],[X+Q,L,Z],wc,e)")
# meadows and fields in the valley, no trees on the shoulder of a wide road
sub("else if(mc===11)col=C(sn?'#dde4ea':'#8a8a4a');else row=1.08}", "else if(mc===11)col=C(sn?'#dde4ea':'#8a8a4a');else if(R.road&&mc===5)col=C(sn?'#eef2f6':'#7fa04a');else if(R.road&&mc===16&&dm>36&&!sn){col=C(P.fields[t]).clone().lerp(C(P.verge),.35);row=1}else row=1.08}")
sub("else plant(tx,tz,pine,1.3,8.6)}", "else plant(tx,tz,pine,1.3,R.road?12.5:8.6)}")
sub("GR.k=open?0:sm(8.5,15,dm);const s0", "if(MAP&&MAP.dem&&!open&&dm>70){const u=sm(70,130,dm);col=col.clone().lerp(C(q<.3?P.fir:P.leaf[(q*97|0)%5]).clone().multiplyScalar(P===S.winter?1:.62),u)}GR.k=open?0:sm(8.5,15,dm)*(MAP&&MAP.dem?1-sm(70,130,dm):1);const s0")
sub("if(dm<13&&q>.8){const bx", "if(dm<13&&q>.8&&!R.road){const bx")
# far ground: what the map shows, and the ski runs down to the village
sub("H+=9+h2(i,j)*7;k=h2(i,j*5)<.22?C(P.fir):C(P.leaf[h2(i*5,j)*5|0])}", "const mc=inBox(X,Z)&&MAP.dem?MAP.cls(X,Z):0;if(mc===12){H+=1.7;k=C(P===S.winter?'#dbe6ee':'#5d8296')}else if(mc===16||mc===5)k=C(P===S.winter?'#eef2f6':'#8c9a5c');else{H+=9+h2(i,j)*7;k=h2(i,j*5)<(MAP&&MAP.dem?.34:.22)?C(P.fir):C(P.leaf[h2(i*5,j)*5|0]);if(MAP&&MAP.dem&&P!==S.winter)k=k.clone().multiplyScalar(.6)}}")
sub("LOOK.valley(farMesh);scene.add(farMesh)}", "if(MAP&&MAP.dem&&useMap){runs()}else LOOK.valley(farMesh);scene.add(farMesh)}\nlet runG=null;function runs(){if(runG){scene.remove(runG);runG.children.forEach(m=>m.geometry.dispose())}runG=null;if(!MAP||!MAP.runs||!useMap||!farMesh)return;runG=new T.Group();const m=7600,x0=R.box[0]-m,z0=R.box[2]-m,w=Math.ceil((R.box[1]-R.box[0]+2*m)/FC),Y=farMesh.userData.y,top=(x,z)=>{const u=(x-x0)/FC,v=(z-z0)/FC,i=u|0,j=v|0,a=u-i,b=v-j,k=j*(w+1)+i,p=Y[k],q=Y[k+w+2];return(b>a?p+(Y[k+w+1]-p)*(b-a)+(q-p)*a:p+(Y[k+1]-p)*(a-b)+(q-p)*b)+7},c=C(P===S.winter?'#f4f7fa':'#93a565');\n  for(const[wd,p]of MAP.runs){const l=line(p,40);for(let s=0;s<l.length-1;s+=6){const g=new Geo();for(let i=s;i<Math.min(l.length-1,s+6);i++){const a=l[i],b=l[i+1],E=(q,o)=>{const x=q[0]+q[2]*o,z=q[1]+q[3]*o;return[x,top(x,z),z]};for(const[o,e]of[[-wd/2,0],[0,wd/2]])g.quad(E(a,o),E(a,e),E(b,e),E(b,o),c,.95+.1*h2(i,s))}const M2=g.mesh(false);M2.userData.at=l[Math.min(l.length-1,s+3)];runG.add(M2)}}scene.add(runG)}")
sub("function duck(x,z){if(!farMesh)return;", "function duck(x,z){if(!farMesh)return;if(runG)for(const m of runG.children){const q=m.userData.at;m.visible=Math.hypot(q[0]-x,q[1]-z)>1500}")
sub("function buildFar(){if(farMesh){", "function buildFar(){if(runG){scene.remove(runG);runG.children.forEach(m=>m.geometry.dispose());runG=null}if(farMesh){")
# you ride on the paved shoulder there
sub("ox=x-c*1.5,oz=z+s*1.5; // ride on the right-hand side", "off=U&&U[4]?0:APP.offset(dt,U),ox=x-c*off,oz=z+s*off; // ride on the right-hand side, on the shoulder where there is one")
# ---- Smooth turns: riders follow their own fine line, and the road is not rounded off there ----
sub("LOOK.setSite(src.site);", "for(const k of['x','z']){const A=k==='x'?x:z;for(let i=0;i<r.n;i++){let w=0;for(const f of src.fine||[]){const d=i*STEP,e=Math.max(f[0]-d,d-f[1],0);w=Math.max(w,1-sm(35,75,e))}if(w)r[k][i]=mix(r[k][i],A[i],w)}}LOOK.setSite(src.site);")
sub("function place(dt){\n", "function place(dt){\n  st.real=st.d;st.d=FARM.warp(st.d);\n")
sub("Math.min(1,dt*4*Math.max(1,st.fast*.7));st.yaw+=ds;", "Math.min(1,dt*(U&&U[4]?11:4)*Math.max(1,st.fast*.7));st.yaw+=ds;")
sub("const bendMax=d=>{", "const bendMax=d=>{for(const f of R.fine||[])if(f[2]==='u'&&d>f[0]-20&&d<f[1]+20)return 7;")
sub("st.k=k;stream(x,z,420)}\n}", "st.k=k;stream(x,z,420)}\n  st.d=st.real;\n}")
sub("for(const[a,b,w,d]of c.roads){", "for(const[a,b,w,d]of c.roads){if(d===2)continue; // drawn as part of an intersection\n    ")
# separate white clouds over open country
sub("c=mix(c,mix(b,vec3(1.),.55),smoothstep(.42,.85,cl)*smoothstep(.02,.3,n.y)*.75);", "if(fo<.5&&fo>.2){vec2 u=n.xz/(n.y+.16)*2.1+vec2(4.3,1.7);float e=0.,k=0.,m=.5;for(int i=0;i<4;i++){vec2 w=floor(u),f=fract(u);f=f*f*(3.-2.*f);float z=mix(mix(hs(w),hs(w+vec2(1.,0.)),f.x),mix(hs(w+vec2(0.,1.)),hs(w+vec2(1.,1.)),f.x),f.y);e+=m*z;if(i<2)k+=m*z;u=u*2.13+vec2(1.7,9.2);m*=.5;}float o=smoothstep(.51,.60,e)*smoothstep(.0,.1,n.y);c=mix(c,mix(vec3(1.),vec3(.70,.75,.82),smoothstep(.50,.80,e)*.75),o*.93);}else c=mix(c,mix(b,vec3(1.),.55),smoothstep(.42,.85,cl)*smoothstep(.02,.3,n.y)*.75);")
sub("P=S[$('season').value]||S.summer;const low", "P=S[$('season').value]||S.summer;FARM.palette();const low")
sub("hills.visible=!R.forest;", "hills.visible=!R.forest&&!R.road;")
sub("if(fo>.5){float az", "if(fo>.2){float az")
sub("sky.material.uniforms.fo.value=R&&R.forest?1:0;", "sky.material.uniforms.fo.value=R&&R.forest?1:R&&R.road&&P!==S.winter?.3:0;if(R&&R.road&&P!==S.winter){sky.material.uniforms.a.value.copy(C('#3f7fc4'));sky.material.uniforms.b.value.copy(C('#d6e5ee'));scene.fog.color.copy(C('#d6e5ee'));sky.material.uniforms.fl.value.copy(C(P===S.autumn?'#8f9478':'#7d9680'))}LOOK.CK.value=R&&R.road?.18:1;")
sub("</style></head><body>", open(here + "/world_app.css", encoding="utf-8").read() + '</style></head><body class="app">')
sub('<div id="nums">\n', '<div id="nums">\n' + open(here + "/world_app.html", encoding="utf-8").read())
sub("window.rideWorld={", open(here + "/world_app.js", encoding="utf-8").read() + "window.rideWorld={cam,scene,ren,app:APP,crowd:CROWD,wild:WILD,RIDER,traffic:TRAFFIC,bolivia:BOLIVIA,joints:JOINTS,bolivia:BOLIVIA,")
# ---- finer ground beside a highway (Route 117), and more spruce there ----
sub("const inBox=(x,z)=>", "const fineW=(x,z)=>{const D=MAP.fine;return D?sm(0,160,Math.min(x-D.x0,D.x0+(D.w-1)*D.c-x,z-D.z0,D.z0+(D.h-1)*D.c-z)):0},fineH=(x,z)=>{const D=MAP.fine,u=clamp((x-D.x0)/D.c,0,D.w-1.01),v=clamp((z-D.z0)/D.c,0,D.h-1.01),i=u|0,j=v|0,a=u-i,b=v-j,k=j*D.w+i,A=D.a;return mix(mix(A[k],A[k+1],a),mix(A[k+D.w],A[k+D.w+1],a),b)/16};\nconst inBox=(x,z)=>")
sub("if(MAP.dem&&!MAP.dem.a){const s=atob(MAP.dem.d),n=s.length/2,a=new Int16Array(n);for(let i=0;i<n;i++)a[i]=s.charCodeAt(i*2)|s.charCodeAt(i*2+1)<<8;MAP.dem.a=a;MAP.dem.d=''}", "for(const D of[MAP.dem,MAP.fine])if(D&&!D.a){const s=atob(D.d),n=s.length/2,a=new Int16Array(n);for(let i=0;i<n;i++)a[i]=s.charCodeAt(i*2)|s.charCodeAt(i*2+1)<<8;D.a=a;D.d=''}")
sub("if(d<27)y=Math.min(y,B-.45+Math.max(0,d-18)*.3);", "if(d<27)y=Math.min(y,B-.45+Math.max(0,d-18)*.3);if(MAP.fine){const w=fineW(x,z);if(w>0){let f=fineH(x,z)+sm(30,80,d)*(noise(x/60,z/60)*1.3+noise(x/19,z/19)*.6);if(d<20)f=Math.min(f,B-.5-.25*sm(16,20,d));y=mix(y,f,w)}}")
sub("pine=h2(X+n,Z-7)<.12+.3*(noise(X/260,Z/260)>.25);", "pine=h2(X+n,Z-7)<(MAP&&MAP.fine&&fineW(X,Z)>.4?MAP.fine.pine:.12+.3*(noise(X/260,Z/260)>.25));")
sub("  MAP=null;if(maps[k]){", "  {const had=useMap;useMap=false;MAP=null;if(had)await 0}if(maps[k]){")
# ---- rides from a laser scan: see world_scan.js. Their ground, trees, water, road and roadside replace the drawn ones ----
sub("function land(x,z){ //", "function land(x,z){if(R.scan)return SCAN.land(x,z);//")
sub("function ground(x,z){", "function ground(x,z){if(R.scan)return SCAN.height(x,z);")
sub("const roadY=(x,z)=>{", "const roadY=(x,z)=>{if(R.scan)return SCAN.onto(x,z);")
sub("x:gauss(x,2.4),z:gauss(z,2.4),e:gauss(e,12),", "x:gauss(x,src.scan?.8:2.4),z:gauss(z,src.scan?.8:2.4),e:gauss(e,src.scan?3.2:12),scan:src.scan,")
sub("for(let i=0;i<r.n;i++)r.y[i]=land(r.x[i],r.z[i]).b;\n  r.y=gauss(r.y,3);", "if(src.scan){r.y.set(r.e);SCAN.setup(src)}else{for(let i=0;i<r.n;i++)r.y[i]=land(r.x[i],r.z[i]).b;r.y=gauss(r.y,3)}")
sub("function buildRoad(i0){\n", "function buildRoad(i0){\n  if(R.scan){if(roadG){scene.remove(roadG);roadG.children.forEach(m=>{if(m.userData.own)m.geometry.dispose()});roadG=null}roadAt=i0;return}\n")
sub("function stream(x,z,all){", "function stream(x,z,all){if(R.scan){if(all&&!st.near)SCAN.step(x,z,true);st.near=1;return}")
sub("LOOK.bake();if(R){buildFar();", "BOLIVIA.plants();LOOK.bake();cam.far=16000;cam.updateProjectionMatrix();SCAN.dressed();if(R){if(!R.scan)buildFar();else{if(farMesh){scene.remove(farMesh);farMesh.geometry.dispose();farMesh=null}hills.visible=false}")
sub("function seek(d){", "function seek(d){st.near=0;")
sub("LOOK.near(x,z);PLACES.near(x,z);", "LOOK.near(x,z);PLACES.near(x,z);if(R.scan)SCAN.step(x,z);")
sub("bike.position.set(ox,y,oz);", "bike.position.set(ox,y+SCAN.tilt(st.d,off),oz);")
sub("  load(src,d??App.saved(k));save()}", "  if(src.scan)await SCAN.open(src.scan,src.pts[0]);load(src,d??App.saved(k));save()}")
sub("rideWorld={cam,scene,ren,", "rideWorld={cam,scene,ren,scan:SCAN,")
sub("||R.forest||!inBox(...b.m))continue;", "||R.forest||R.scan||!inBox(...b.m))continue;") # no guessed garden trees where the scan counted the real ones
sub("rise=church?Wd*.75:clamp(", "rise=sy.r!=null?sy.r:church?Wd*.75:clamp(")
sub("y=ground(mx,mz)-.05,lo=y-1.2;", "y=(sy.y!=null?sy.y:ground(mx,mz))-.05,lo=y-1.2;")
s = s.replace("C(P.road)", "C(roadC())"); sub("function land(x,z){if(R.scan)", "const roadC=()=>R&&R.scan&&!R.road&&P===SEASONS.summer?'#7c7b7c':P.road;\nfunction land(x,z){if(R.scan)")
# ---- friends on the hill profile and on the map
sub("x.fillRect(clamp(X-1.5,0,c.width/k-3),0,3,c.height);", "x.fillRect(clamp(X-1.5,0,c.width/k-3),0,3,c.height);APP.marks(x,c.width/k,c.height/k);")
sub("const[a,b]=mapT(st.d);x.fillStyle='#e2521d'", "APP.dots(x,mapT);const[a,b]=mapT(st.d);x.fillStyle='#e2521d'")
# ---- the top of the screen holds only the choice of route and the small map; the scenery is always the real map ----
i = s.index('<div id="sign">'); j = s.index('</div>\n <canvas id="map"', i); box = s[i:j]; pickhtml = box[box.index("<select id=\"pick\""):box.index("</select>") + 9]; osm = box[box.index('<a id="osm"'):box.index("</a>") + 4]
s = s[:i] + '<div id="sign">' + pickhtml + '<div hidden>' + box[len('<div id="sign">'):].replace(pickhtml, "") + "</div></div>\n <div id=\"corner\"><canvas id=\"map\"" + s[j + len('</div>\n <canvas id="map"'):]
k = s.index("</canvas>", s.index('id="corner"')) + 9; s = s[:k] + "</div>" + s[k:]
sub("realMap(store.get('real')!==false)}", "realMap(true)}")
i = s.index("addEventListener('dragover'"); j = s.index("\n", i); s = s[:i] + "for(const e of['dragover','drop'])addEventListener(e,x=>x.preventDefault());" + s[j:]
# ---- blue throughout the interface; road signs in the scenery keep their own colours ----
BLUE = [("#0a5a3c", "#174a8c"), ("#0b7a4b", "#0f62c9"), ("#fffdf6", "#f7faff"), ("#e9e6d8", "#dfe8f4"), ("#14201c", "#13202f"), ("255,253,246", "247,250,255"), ("244,241,230", "240,246,254"), ("20,32,28", "19,32,47"), ("120,240,170", "130,190,255"), ("10,90,60", "20,70,140")]
i = s.index("</style>")
def blue(t):
    for a, b in BLUE: t = t.replace(a, b)
    return t
s = blue(s[:i]) + s[i:]
sub("load(src,d??App.saved(k))", "load(src,(typeof d==='function'?d(src):d)??App.saved(APP.key(src)))")   # a start place can depend on the course's version
sub("async function choose(k,d){pick=k;", "async function choose(k,d){for(const o of Object.keys(extra))if(o!==k&&!/^(pack-|own)/.test(o)){delete extra[o];if(mapFile[o])maps[o]=mapFile[o]}pick=k;")   # one ride in memory at a time; the files stay on the device
i = s.index("/* ---------- Dashboard ---------- */"); j = s.index("function realMap", i); s = s[:i] + blue(s[i:j]).replace("#6b8f78", "#7e97b5").replace("#3f83ad", "#2f86d6") + s[j:]
assert "http" not in re.sub(r"https://www\.openstreetmap\.org/copyright", "", s)
open(here + "/../android/assets/world/index.html", "w", encoding="utf-8").write(s)
print("World page:", len(s) // 1024, "KB")
