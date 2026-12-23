#!/usr/bin/env python3
"""Turns the "GPX Ride World" page into the version inside the app.
Usage: tools/make_world.py path/to/index.html   ->  android/assets/world/index.html
Each change must match exactly once, so a changed original stops here instead of half-working."""
import re
import sys

s = open(sys.argv[1], encoding="utf-8").read()

def sub(a, b):
    global s
    if s.count(a) != 1: sys.exit("Expected once, found %d: %s" % (s.count(a), a[:90]))
    s = s.replace(a, b)

# Nothing from the internet, and no built-in private route
s, n = re.subn(r'<link rel="stylesheet" href="https://fonts[^>]*>\n', "", s); assert n == 1
s, n = re.subn(r'<script type="application/json" id="route">.*?</script>\n', "", s, flags=re.S); assert n == 1
s, n = re.subn(r'<meta name="claude:search"[^>]*>\n', "", s); assert n == 1
sub("https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js", "three.min.js")
s, n = re.subn(r'<option value="home">[^<]*</option>', "", s); assert n == 1
s, n = re.subn(r'<button id="jump" hidden>[^<]*</button>', '<button id="jump" hidden></button>', s); assert n == 1
sub('accept=".gpx,application/gpx+xml,text/xml" ', "")
sub("let pick='home';const extra={},maps={home:'map.json',champlain:'champlain-map.json'};", "let pick='champlain';const extra={},maps={champlain:'champlain-map.json','frank-kenny':'frank-kenny-map.json'};")
s, n = re.subn(r'(<option value="champlain">[^<]*</option>)', r'\1<option value="frank-kenny">Frank Kenny Road</option>', s); assert n == 1
sub("else if(k==='home')src={...JSON.parse($('route').textContent),home:1};", "")
s, n = re.subn(r"  if\(s\.pick&&store\.get\('seenChamplain'\)\).*?\n.*?await choose\('home',41900\)\}\}\n", "  await APP.begin(s);\n", s, flags=re.S); assert n == 1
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
s = s.replace("/*LOOK*/", open(here + "/world_look.js", encoding="utf-8").read().replace("nearG(", "near(") + open(here + "/world_places.js", encoding="utf-8").read())
sub("</style></head><body>", open(here + "/world_app.css", encoding="utf-8").read() + '</style></head><body class="app">')
sub('<div id="nums">\n', '<div id="nums">\n' + open(here + "/world_app.html", encoding="utf-8").read())
sub("window.rideWorld={", open(here + "/world_app.js", encoding="utf-8").read() + "window.rideWorld={cam,scene,ren,")
assert "http" not in re.sub(r"https://www\.openstreetmap\.org/copyright", "", s)
open(here + "/../android/assets/world/index.html", "w", encoding="utf-8").write(s)
print("World page:", len(s) // 1024, "KB")
