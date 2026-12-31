#!/usr/bin/env python3
"""Central Park: the ride opens in summer with its skyline and hand-modelled buildings, the carriages and cabs move,
no carriage is driven through the rider, and nothing goes wrong on the page. Needs playwright."""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
DOCS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs")
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=DOCS)); threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []
def check(ok, what):
    print(("ok   " if ok else "FAIL ") + what)
    if not ok: bad.append(what)
with sync_playwright() as p:
    exe = os.environ.get("CHROME")
    b = p.chromium.launch(executable_path=exe, args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
    g = b.new_page(viewport={"width": 640, "height": 360}); errors = []; g.on("pageerror", lambda e: errors.append(str(e)))
    g.add_init_script("window.__hold=1;localStorage['biketrainer.settings']=JSON.stringify({key:'central-park'});localStorage['gpxride.state']=JSON.stringify({pick:'central-park'})")
    g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R&&rideWorld.R.park", timeout=170000); g.wait_for_timeout(8000)
    r = g.evaluate("()=>({name:rideWorld.R.name,len:rideWorld.R.len,season:document.getElementById('season')&&document.getElementById('season').value,fronts:rideWorld.R.park.fronts.length,blocks:rideWorld.R.park.blocks.length})")
    check(r["name"] == "Central Park" and abs(r["len"] - 9765) < 60, "the loop is loaded (%.0f m)" % r["len"])
    check(r["season"] == "summer", "it opens in summer")
    check(r["fronts"] >= 20 and r["blocks"] > 3000, "buildings: %d by hand, %d more" % (r["fronts"], r["blocks"]))
    near = g.evaluate("""()=>{const W=rideWorld,half=W.R.len;let cab=0,buggy=0,moved=0,hit=0;for(const d0 of[8300,8900,9400]){W.seek(d0);const start=new Map();
      for(let i=0;i<900;i++){W.st.d+=6*.05;W.app.step(.05);W.place(.05);for(const c of W.park.pedicabs)if(Math.abs(c.d-W.st.d)<1.5&&Math.abs(c.o-W.app.where().o)<1)hit++;
        for(const c of W.park.buggies){buggy=Math.max(buggy,W.park.buggies.length);if(!start.has(c))start.set(c,c.d);if(Math.abs(c.d-W.st.d)<1.5&&Math.abs(c.o-W.app.where().o)<1.1)hit++}}
      for(const[c,d]of start)if(Math.abs(c.d-d)>5)moved++;cab=Math.max(cab,W.park.cabs.length)}return{cab,buggy,moved,hit}}""")
    check(near["cab"] > 0, "yellow cabs on the streets (%d)" % near["cab"])
    check(near["buggy"] > 0 and near["moved"] > 0, "horse carriages on the southern part, moving")
    check(near["hit"] == 0, "no carriage or pedicab is ridden through (%d steps)" % near["hit"])
    # the quartet: silent far off, a song as you come by, louder when close, and another song the next time round
    ride = """async d=>{const W=rideWorld;W.seek(d);for(let i=0;i<60;i++){W.app.step(.05);W.place(.05);await new Promise(r=>setTimeout(r,50))}const n=W.park.life.now();return n}"""
    far = g.evaluate(ride, 8500); check(not far["song"] and not far["level"], "no music far from the quartet")
    edge = g.evaluate(ride, 9250); g.wait_for_timeout(1500); near = g.evaluate(ride, 9330)
    check(near["song"] and near["level"] > edge["level"] > 0, "a song by the quartet (%s), louder close by (%.2f, %.2f)" % (near["song"], edge["level"], near["level"]))
    away = g.evaluate(ride, 8500); check(not away["song"], "it ends once they are left behind")
    again = g.evaluate(ride, 9330); check(again["song"] and again["song"] != near["song"], "a different song the next time (%s)" % again["song"])
    band = {"study": ["sax"], "sidewalk": ["vibes"], "spring": [], "backbay": ["guitar"]}
    check(all(n["band"] == band.get(n["song"]) for n in (near, again)), "the band matches the song (%s, %s)" % (near["band"], again["band"]))
    check(not errors, "no page errors %s" % errors[:2])
    b.close()
sys.exit(1 if bad else 0)
