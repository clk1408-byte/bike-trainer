"""Past the far turning place of the parkway: the museum, the airfield and the biplanes are there near that end only, the planes fly
and stay well clear of the road, and no woods stand on the roofs. Needs playwright."""
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
def check(what, ok, more=""):
    assert ok, "%s %s" % (what, more)
    print("ok", what, more)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    g = b.new_page(viewport={"width": 1280, "height": 720}); bad = []; g.on("pageerror", lambda e: bad.append(str(e)))
    g.add_init_script("window.__hold=1;localStorage['biketrainer.settings']=JSON.stringify({key:'parkway'});localStorage['gpxride.state']=JSON.stringify({pick:'parkway',season:'summer'})")
    g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R", timeout=180000)
    go = "d=>{const w=rideWorld;w.seek(d);for(let i=0;i<10;i++)w.place(.05);w.scan.flush();w.render();const a=w.airfield.group();return!!a&&a.visible}"
    check("nothing built at the other end", not g.evaluate(go, 500))
    check("there on the way to the far turning place", g.evaluate(go, 7340))
    g.screenshot(path=out + "/airfield.png")
    r = g.evaluate("""()=>{const w=rideWorld,A=w.airfield,R=w.R,all=A.route().all;let near=1e9,low=1e9,top=0;
      for(let s=0;s<all;s+=4){const p=A.at(s);low=Math.min(low,p.y-w.scan.height(p.x,p.z));top=Math.max(top,p.y);for(let i=0;i<R.n;i+=2){const d=Math.hypot(R.x[i]-p.x,R.z[i]-p.z,R.y[i]-p.y);if(d<near)near=d}}
      const a=A.fliers().map(m=>m.position.clone());for(let i=0;i<40;i++)w.place(.05);return{near,low,top,n:a.length,moved:Math.min(...A.fliers().map((m,i)=>m.position.distanceTo(a[i]))),
      roof:w.scan&&[[-4960,-180],[-4915,-20]].map(([x,z])=>A.covers(x,z)),open:A.covers(-4500,-150)}}""")
    check("three biplanes, flying", r["n"] == 3 and r["moved"] > 20, r["moved"])
    check("they keep well away from the road", r["near"] > 100, r["near"])
    check("and never go into the ground", r["low"] > .5, r["low"])
    check("no woods on the museum's roofs, and the rest untouched", all(r["roof"]) and not r["open"])
    check("gone again far away", not g.evaluate(go, 3000))
    check("no errors", not bad, bad)
