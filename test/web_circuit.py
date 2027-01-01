"""Circuit Gilles Villeneuve: an ordinary day until the last lap, then the crowd and the finish; the racing car once, never through the rider or the others. Needs playwright."""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); n = 0
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
def check(what, ok, more=""):
    global n
    assert ok, "%s %s" % (what, more)
    n += 1
# the whole ride at 29 km/h without drawing: the car, how near it comes to the rider and to anybody else, and when the crowd is there
RIDE = """()=>{const w=rideWorld,C=w.circuit,O=w.company,L=w.R.len,lap=w.R.circuit.lap;let cars=0,was=false,hit=1e9,through=0,early=0,first=null,by=null;w.st.v=8;
  for(let d=1;d<L;d+=.8){w.st.d=w.st.real=d;O.step(.1);C.step(.1);const c=C.lane();if(!by&&C.car&&C.car.heard&&C.car.d>=w.st.d)by={k:C.car.heard.k,late:C.car.t-C.car.heard.at-w.samples.peak[C.car.heard.k]};if(!!c&&!was){cars++;first=d}was=!!c;const my=w.app.where().o;
    if(c){if(Math.abs(c.d-d)<4)hit=Math.min(hit,Math.abs(c.o-my));for(const p of O.list())if(Math.abs(p.d-c.d)<2&&Math.abs(p.o-c.o)<1.4)through++}
    if(d<L-lap&&C.fans&&C.fans.visible)early++}
  w.st.d=w.st.real=L;C.step(.1);return{by,cars,first:first/lap,hit,through,early,crowd:!!(C.fans&&C.fans.visible),done:C.done}}"""
# from the road surface straight up, right across the track, all round the lap: how low any bridge comes, and how many places one passes over
BRIDGES = """()=>{const w=rideWorld,R=w.R,T=THREE,ray=new T.Raycaster(),lap=R.circuit.lap;let low=1e9,at=null,over=0;
  for(let from=0;from<lap;from+=400){w.seek(from+200);w.place(.05);w.scan.flush();const decks=[];w.scene.traverse(o=>{if(o.userData.over){o.material.side=T.DoubleSide;decks.push(o)}});
    for(let d=from;d<from+400&&d<lap;d+=2){const i=Math.round(d/5),nx=R.z[i]-R.z[i+1],nz=R.x[i+1]-R.x[i],n=Math.hypot(nx,nz)||1;let any=false;
      for(const o of[-6,-3,0,3,6]){ray.set(new T.Vector3(R.x[i]+nx/n*o,R.y[i]-.3,R.z[i]+nz/n*o),new T.Vector3(0,1,0));const h=ray.intersectObjects(decks)[0];if(h){any=true;if(h.distance-.3<low){low=h.distance-.3;at=d}}}if(any)over++}}
  return{low,at,over}}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    g = b.new_page(viewport={"width": 960, "height": 540}); bad = []; g.on("pageerror", lambda e: bad.append(str(e)))
    g.add_init_script("window.__hold=1;localStorage['biketrainer.settings']=JSON.stringify({key:'villeneuve'});localStorage['gpxride.state']=JSON.stringify({pick:'villeneuve',season:'summer'})")
    g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden", timeout=180000); g.evaluate("document.querySelector('#s-close')?.click()")
    check("five laps", g.evaluate("[rideWorld.R.circuit.laps,Math.round(rideWorld.R.len/rideWorld.R.circuit.lap)]") == [5, 5])
    b_ = g.evaluate(BRIDGES); print(b_); check("the mapped bridges pass over the track", b_["over"] > 3, b_); check("and clear the riders", b_["low"] > 4, b_)
    g.evaluate("()=>{rideWorld.seek(0);rideWorld.place(.05)}")
    # sounds: a long day of them round the whole lap. None comes back soon, birds are the fewer part, each from a place near enough to be heard
    sounds = g.evaluate("""()=>{const R=rideWorld.R,S=rideWorld.sound,out=[];for(let i=0;i<3000;i++){const k=(i*7)%(R.circuit.lap/5|0),q=S.island(k);if(q)out.push({...q,d:Math.hypot(q.at[0]-R.x[k],q.at[1]-R.z[k])})}
      const h=(e,o)=>S.heardAt(e,o,20,200);return{out,missing:[...new Set(out.map(q=>q.name))].filter(n=>!(n in rideWorld.samples.rms)),near:h(10,0),mid:h(60,0),far:h(150,0),gone:h(201,0),left:h(30,-30),right:h(30,30),behind:h(-60,0)}}""")
    names = [q["name"] for q in sounds["out"]]; birds = sum(q["bird"] for q in sounds["out"]) / len(names)
    check("many different sounds", len(set(names)) >= 16, sorted(set(names))); check("none comes back soon", all(n not in names[max(0, i - 7):i] for i, n in enumerate(names)))
    check("birds are the fewer part", birds < .4, birds); check("all of them recorded", not sounds["missing"], sounds["missing"]); check("every one near enough to hear", all(q["d"] < q["range"] for q in sounds["out"]))
    check("quieter the farther off, then silent", sounds["near"]["k"] == 1 > sounds["mid"]["k"] > sounds["far"]["k"] > 0 == sounds["gone"]["k"], sounds)
    check("from its own side", sounds["left"]["pan"] < -.4 and sounds["right"]["pan"] > .4, sounds); check("duller far off and behind", sounds["near"]["cut"] > sounds["far"]["cut"] and sounds["mid"]["cut"] > sounds["behind"]["cut"], sounds)
    heard = g.evaluate("""()=>{const w=rideWorld,S=w.sound,v={};for(let i=0;i<1500;i++){const q=S.island((i*7)%(w.R.circuit.lap/5|0));if(q)v[q.name]=q.v}return{top:Math.max(...Object.values(v)),at:w.circuit.at,boat:w.circuit.shell(0,0)}}""")
    check("soft, well under a car going by", heard["top"] <= .008, heard["top"]); check("the horn has its ship and the oars their boat", heard["at"]["ship"] and heard["boat"], heard)
    g.evaluate("async()=>{await rideWorld.samples.ready}")
    r = g.evaluate(RIDE); print(r)
    check("its loudest moment as it passes", r["by"] and abs(r["by"]["late"]) < 1, r)
    check("the car comes by once", r["cars"] == 1, r); check("not on the first or last lap", 1 <= r["first"] < 4, r); check("never through the rider", r["hit"] > 2, r); check("nor through the others", r["through"] == 0, r)
    check("no crowd before the last lap", r["early"] == 0, r); check("a crowd and a finish at the end", r["crowd"] and r["done"], r)
    g.evaluate("()=>{rideWorld.seek(5);rideWorld.place(.05)}"); check("riding on over the line: the party is still there behind", g.evaluate("rideWorld.circuit.done&&rideWorld.circuit.fans.visible"))
    g.evaluate("()=>{rideWorld.seek(100);rideWorld.place(.05)}"); check("back on an ordinary lap", not g.evaluate("rideWorld.circuit.fans&&rideWorld.circuit.fans.visible"))
    check("no page errors", not bad, bad); b.close()
print("Circuit: %d checks passed" % n)
