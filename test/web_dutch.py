"""Amsterdam, Edam, Purmerend: the ride opens, houses, streets, water and people stand round the rider, squares behind are let go, and nobody rides off the path. Needs playwright."""
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"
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
    g.add_init_script("window.__hold=1;localStorage['biketrainer.settings']=JSON.stringify({key:'amsterdam'});localStorage['gpxride.state']=JSON.stringify({pick:'amsterdam'})")
    g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R&&rideWorld.R.dutch", timeout=170000); g.evaluate("document.querySelector('#s-close')?.click()")
    r = json.loads(g.evaluate("JSON.stringify({name:rideWorld.R.name,len:rideWorld.R.len,up:rideWorld.R.up,lo:rideWorld.R.lo,hi:rideWorld.R.hi})")); check("the ride", r["name"] == "Amsterdam, Edam, Purmerend" and abs(r["len"] - 40565) < 60 and r["up"] < 160 and r["lo"] > -4 and r["hi"] < 14, r)
    # the rider swings left of the middle to pass a slower cyclist, so where they keep is read once they have stopped and are back in their place
    LOOK = """d=>{const W=rideWorld;W.seek(d);for(let i=0;i<20;i++)W.place(.05);const passing=W.app.where().o;W.st.v=0;for(let i=0;i<60;i++)W.place(.05);W.scan.flush();W.render();const R=W.R,s=W.dutch.stat(),o=W.app.where().o,h=W.scan.half(d);return{...s,off:o,passing,half:h,on:W.dutch.klass(...['x','z'].map(k=>R[k][Math.round(d/5)]))}}"""
    held = []
    for km, what in ((.1, "the canals"), (6.6, "over the IJ"), (12, "the meadows"), (19.72, "Monnickendam"), (23, "the dike"), (27.2, "Volendam"), (31.6, "Edam"), (40.3, "Purmerend")):
        q = g.evaluate(LOOK, km * 1000); held.append(q["held"]); check(what + ": there", q["held"] > 8 and q["parts"] > 15 and q["wait"] == 0, q); check(what + ": on the path, to the right", 0 <= q["off"] < q["half"], q); check(what + ": on the path while passing", abs(q["passing"]) < q["half"], q); check(what + ": people", q["folk"] >= 3, q)
    check("squares behind are let go", max(held) < 75, held)
    q = g.evaluate("""()=>{const W=rideWorld;W.seek(300);let far=0;for(let i=0;i<900;i++){W.st.d+=.4;W.st.v=8;W.place(.05);const f=W.dutch.folk().filter(p=>!p.walk);for(const p of f)far=Math.max(far,Math.abs(p.o)-W.scan.half(p.d))}return[W.st.d,far]}"""); check("cyclists stay on the path", q[1] < .35, q)
    # cars, trams, trains, boats and animals: they are there, they give way to the rider, and no car drives in a canal
    DRIVE = """([d,n])=>{const W=rideWorld,L=W.dutchlife,D=W.dutch,R=W.R,o={kinds:{},live:{},sails:0,hit:0,wet:0,jump:0,guest:0};let last=new Map();W.seek(d);for(let i=0;i<n;i++){const v=i%600>540?1:8;W.st.d+=v*.05;W.st.v=v;W.place(.05);const me=W.st.real??W.st.d,k=Math.floor(me/5),f=me/5-k,a=W.app.where().o,dx=R.x[k+1]-R.x[k],dz=R.z[k+1]-R.z[k],l=Math.hypot(dx,dz),x=R.x[k]+dx*f-dz/l*a,z=R.z[k]+dz*f+dx/l*a,s=L.stat();
      const over=(X,Z,Y,yaw,len)=>{const q=(x-X)*Math.sin(yaw)+(z-Z)*Math.cos(yaw),b=(x-X)*Math.cos(yaw)-(z-Z)*Math.sin(yaw);return Math.abs(b)<1.3&&Math.abs(q)<len&&Math.abs(Y-R.y[k])<2.5};for(const c of L.go()){o.kinds[c.type]=1;if(c.k===3)continue;if(over(c.x,c.z,c.y,c.yaw,2.6)||c.seg.some(s=>over(s[0],s[1],s[3],s[2],3)))o.hit++;if(i%20===0&&!c.k&&D.klass(c.x,c.z)===16&&D.deckAt(c.x,c.z)===null)o.wet++;const p=last.get(c.id);if(p&&Math.hypot(c.x-p[0],c.z-p[1])>c.v*.05+.3)o.jump++;last.set(c.id,[c.x,c.z])}
      if(s.guest){o.guest++;if(s.guest.x!==undefined&&Math.abs(s.guest.d-me)<3&&Math.hypot(s.guest.x-x,s.guest.z-z)<1.4)o.hit++}o.sails=Math.max(o.sails,s.sails);Object.assign(o.live,s.live)}return o}"""
    kinds, live = set(), set()
    for km, steps in ((.3, 1800), (3, 900), (21.6, 1200), (24, 500), (36.8, 900)):
        q = g.evaluate(DRIVE, [km * 1000, steps]); kinds |= set(q["kinds"]) | ({"guest"} if q["guest"] else set()) | ({"sail"} if q["sails"] else set()); live |= set(q["live"]); check("km %s: nothing drives over the rider" % km, q["hit"] == 0, q); check("km %s: no car in the water" % km, q["wet"] < 6, q); check("km %s: nothing jumps" % km, q["jump"] == 0, q)
    check("what moves", {"van", "tram", "train", "sloop", "guest", "sail"} <= kinds and kinds & {"car0", "car1", "car2"}, kinds); check("what lives there", {"duck", "coot", "goose"} <= live, live)
    for s in ("winter", "autumn"): g.evaluate("s=>{const e=document.getElementById('season');e.value=s;e.dispatchEvent(new Event('change',{bubbles:true}))}", s); g.wait_for_timeout(400); q = g.evaluate(LOOK, 19720); check(s, q["parts"] > 20, q); check(s + ": sails", (g.evaluate(DRIVE, [21600, 60])["sails"] > 0) == (s == "autumn"))
    check("no page errors", not bad, bad[:2]); b.close()
print("Dutch ride: %d checks passed" % n)
