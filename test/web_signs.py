"""Curve signs point the way the road goes. Needs playwright."""
import functools, http.server, json, os, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); n = 0
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
def check(what, ok, more=""):
    global n
    assert ok, "%s %s" % (what, more)
    n += 1
# metres along the way out and the bend after it, read off the map: 1 right, -1 left
BENDS = {"frank-kenny": ((20.4, -1), (15594.9, -1)), "tremblant": ((53190.7, 1), (66254.9, 1), (76998.9, 1), (71957, -1)), "bolivia": ((5610, 1), (13990, -1), (19810, -1))}
# the sign 18 m ahead is in the picture: a flat panel within 1 m of its place is shown
SEEN = """()=>{const w=rideWorld,R=w.R,s=R.andes.signs.find(q=>/black bend arrow/.test(q[0]));w.seek(5590);for(let i=0;i<200;i++)w.place(.05);const i=5590/5;for(let k=0;k<400;k++)w.scan.step(R.x[i],R.z[i]);let hit=false;
  w.scene.updateMatrixWorld(true);w.scene.traverseVisible(o=>{if(o.isMesh&&o.geometry.type==='PlaneGeometry'){const e=o.matrixWorld.elements;let v=true;for(let p=o;p;p=p.parent)v=v&&p.visible;if(v&&Math.hypot(e[12]-s[2],e[14]-s[3])<1)hit=true}});return hit}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for ride, places in BENDS.items():
        g = b.new_page(viewport={"width": 640, "height": 400}); bad = []; g.on("pageerror", lambda e: bad.append(str(e)))
        g.add_init_script("window.__hold=1;localStorage['biketrainer.settings']=JSON.stringify({key:'%s'});localStorage['gpxride.state']=JSON.stringify({pick:'%s',season:'summer'})" % (ride, ride)); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R", timeout=180000)
        for d, way in places: got = g.evaluate("d=>rideWorld.bendAhead(d)", d); check("%s at %s" % (ride, d), got == way, got)
        g.evaluate("d=>{const w=rideWorld;w.seek(d);w.scan.flush();for(let i=0;i<5;i++)w.place(.05);w.scan.flush();w.render()}", max(0, places[0][0] - 30))
        if ride == "bolivia": check("the signs of Death Road can be seen", g.evaluate(SEEN))
        check("no page errors", not bad, bad); g.close()
    b.close()
first = [t for t in json.load(open(here + "/../docs/frank-kenny-map.json"))["scene"]["items"] if t[0] == "sign"][0]
check("the first sign on Frank Kenny is a curve sign", first[3] == "curve", first)
print("Curve signs: %d checks passed" % n)
