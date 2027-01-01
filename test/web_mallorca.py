"""Port de Pollença and the headland of La Victòria: the ride opens, the bay is wet, the road is dry, and delivery trucks turn up often enough without ever filling the street. Needs playwright."""
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
n = 0
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    g = b.new_page(viewport={"width": 640, "height": 400}); bad = []; g.on("pageerror", lambda e: bad.append(str(e))); g.on("console", lambda m: bad.append(m.text) if "NaN" in m.text or "Shader Error" in m.text or "Square:" in m.text else None)
    g.add_init_script("window.__hold=1;localStorage['biketrainer.settings']=JSON.stringify({key:'pollenca'});localStorage['gpxride.state']=JSON.stringify({pick:'pollenca'})")
    g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R&&rideWorld.R.dutch", timeout=170000); g.evaluate("document.querySelector('#s-close')?.click()")
    r = json.loads(g.evaluate("JSON.stringify({name:rideWorld.R.name,len:rideWorld.R.len,up:rideWorld.R.up,lo:rideWorld.R.lo,hi:rideWorld.R.hi})")); check("the ride", r["name"] == "Port de Pollença, Mallorca" and abs(r["len"] - 34700) < 60 and 250 < r["up"] < 420 and r["lo"] > .5 and 110 < r["hi"] < 145, r)
    LOOK = """d=>{const W=rideWorld;W.seek(d);for(let i=0;i<20;i++)W.place(.05);W.scan.flush();W.render();const s=W.dutch.stat();return{...s,off:W.app.where().o,half:W.scan.half(d),tri:W.info().triangles,calls:W.info().calls}}"""
    for km, what in ((.1, "the start"), (2.4, "the seafront"), (6, "the bay road"), (9.7, "Alcúdia"), (12.7, "the marina"), (15.96, "the hermitage"), (18.15, "the headland"), (24, "Alcúdia again"), (34.5, "the finish")):
        q = g.evaluate(LOOK, km * 1000); check(what + ": there", q["held"] > 8 and q["parts"] > 15 and q["wait"] == 0, q); check(what + ": on the road, to the right", 0 <= q["off"] < q["half"], q); check(what + ": people", q["folk"] >= 5, q); check(what + ": not too much to draw", q["tri"] < 350000 and q["calls"] < 260, q)
    # the trucks that stand still, seen from the saddle every 20 m: ahead, within 170 m, and not in a crowd
    t = g.evaluate("""()=>{const W=rideWorld,R=W.R,all=[...R.dutch.med.stand,...R.dutch.med.odd];let seen=0,n=0,most=0,gap=0,worst=0,where=0;for(let d=40;d<R.len-80;d+=20){const i=Math.round(d/5),j=i+4,ux=R.x[j]-R.x[i],uz=R.z[j]-R.z[i],l=Math.hypot(ux,uz)||1;let c=0;for(const t of all){const x=t[0]-R.x[i],z=t[1]-R.z[i],D=Math.hypot(x,z);if(D<170&&(x*ux+z*uz)/l>D*.8)c++}n++;if(c){seen++;gap=0}else{gap+=20;if(gap>worst){worst=gap;where=d}}most=Math.max(most,c)}
      let near=1e9;for(const t of all){for(let i=0;i<R.n;i++){const D=Math.hypot(t[0]-R.x[i],t[1]-R.z[i]);near=Math.min(near,D-W.scan.half(i*5))}}return{all:all.length,share:seen/n,most,worst,where,near}}""")
    print("trucks standing:", {k: round(v, 2) for k, v in t.items()})
    check("enough trucks", t["all"] > 60 and t["share"] > .3 and t["worst"] < 1500, t); check("not too many at once", t["most"] <= 6 and t["share"] < .8, t); check("none on the road", t["near"] > 1, t)
    # and those that drive: ride 6 km and count them; nobody leaves the road or drives through the rider
    q = g.evaluate("""()=>{const W=rideWorld;W.seek(4300);const m0=W.dutch.trucks();let off=0,hit=99,cars=0;for(let i=0;i<7500;i++){W.st.d+=.8;W.st.v=8;W.place(.1);const o=W.app.where().o;for(const c of W.dutch.cars()){off=Math.max(off,Math.abs(c.o)-W.scan.half(c.d));if(Math.abs(c.d-W.st.d)<c.len)hit=Math.min(hit,Math.abs(c.o-o));cars=Math.max(cars,c.k[0]==='c'?W.dutch.cars().length:cars)}}return{met:W.dutch.trucks()-m0,off,hit,cars}}""")
    print("on the road in 6 km:", q); check("trucks drive too", 2 <= q["met"] <= 6, q); check("cars stay on the road", q["off"] < 1.2, q); check("cars leave the rider room", q["hit"] > 1, q); check("traffic", 2 <= q["cars"] <= 12, q)
    # a car that has passed gets away: put one just ahead of a rider who is quicker than it likes to drive. It used to hang there for ever, and two that met in one place stayed inside each other
    q = g.evaluate("""()=>{const W=rideWorld;W.seek(11000);for(let i=0;i<20;i++)W.place(.05);const l=W.dutch.cars(),me=W.st.d;const c=[0,1].map(()=>({d:me+10,dir:1,k:'c0',c:null,o:-.8,v:7,f:.82,yaw:null,len:2.3,seg:[0,15000]}));l.length=0;l.push(...c);let same=0;for(let i=0;i<300;i++){W.st.d+=.95;W.st.v=9.5;W.place(.1);if(i>60&&Math.abs(c[0].d-c[1].d)<c[0].len+c[1].len-.5)same++}return{n:c.length,ahead:c.map(q=>Math.round(q.d-W.st.d)),same}}""")
    print("passing:", q); check("two cars to try", q["n"] == 2, q); check("a car that passes gets away", min(q["ahead"]) > 30, q); check("no car inside another", q["same"] == 0, q)
    for s in ("winter", "autumn"): g.evaluate("s=>{const e=document.getElementById('season');e.value=s;e.dispatchEvent(new Event('change',{bubbles:true}))}", s); g.wait_for_timeout(400); q = g.evaluate(LOOK, 9700); check(s, q["parts"] > 20, q)
    check("no page errors", not bad, bad[:2]); b.close()
print("Mallorca ride: %d checks passed" % n)
