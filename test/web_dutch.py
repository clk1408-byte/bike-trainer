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
    LOOK = """d=>{const W=rideWorld;W.seek(d);for(let i=0;i<20;i++)W.place(.05);W.scan.flush();W.render();const R=W.R,s=W.dutch.stat(),o=W.app.where().o,h=W.scan.half(d);return{...s,off:o,half:h,on:W.dutch.klass(...['x','z'].map(k=>R[k][Math.round(d/5)]))}}"""
    held = []
    for km, what in ((.1, "the canals"), (6.6, "over the IJ"), (12, "the meadows"), (19.72, "Monnickendam"), (23, "the dike"), (27.2, "Volendam"), (31.6, "Edam"), (40.3, "Purmerend")):
        q = g.evaluate(LOOK, km * 1000); held.append(q["held"]); check(what + ": there", q["held"] > 8 and q["parts"] > 15 and q["wait"] == 0, q); check(what + ": on the path, to the right", 0 <= q["off"] < q["half"], q); check(what + ": people", q["folk"] >= 3, q)
    check("squares behind are let go", max(held) < 75, held)
    q = g.evaluate("""()=>{const W=rideWorld;W.seek(300);let far=0;for(let i=0;i<900;i++){W.st.d+=.4;W.st.v=8;W.place(.05);const f=W.dutch.folk().filter(p=>!p.walk);for(const p of f)far=Math.max(far,Math.abs(p.o)-W.scan.half(p.d))}return[W.st.d,far]}"""); check("cyclists stay on the path", q[1] < .35, q)
    for s in ("winter", "autumn"): g.evaluate("s=>{const e=document.getElementById('season');e.value=s;e.dispatchEvent(new Event('change',{bubbles:true}))}", s); g.wait_for_timeout(400); q = g.evaluate(LOOK, 19720); check(s, q["parts"] > 20, q)
    check("no page errors", not bad, bad[:2]); b.close()
print("Dutch ride: %d checks passed" % n)
