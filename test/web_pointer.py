"""The mouse pointer rests out of sight over the 3D view, comes back when it moves, and stays over buttons. Needs playwright."""
import functools, http.server, os, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); n = 0
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    g = b.new_page(viewport={"width": 1200, "height": 700}); bad = []; g.on("pageerror", lambda e: bad.append(str(e)))
    g.add_init_script("window.__hold=1"); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R", timeout=180000)
    # the home page is over the view here: take it and the other windows away, so that the view is what the pointer is on
    g.evaluate("for(const e of document.querySelectorAll('#join,#setup'))e.remove();document.getElementById('view').style.visibility='visible'")
    cur = lambda x, y: g.evaluate("([x,y])=>getComputedStyle(document.elementFromPoint(x,y)).cursor", [x, y])
    on = g.evaluate("([x,y])=>document.elementFromPoint(x,y).id", [600, 300]); check("the view is under the pointer", on == "view", on)
    g.mouse.move(600, 300); check("there while moving", cur(600, 300) != "none")
    g.wait_for_timeout(1000); check("still there after a second", cur(600, 300) != "none")
    g.wait_for_timeout(1600); check("gone at rest", cur(600, 300) == "none", cur(600, 300))
    g.mouse.move(640, 320); check("back when it moves", cur(640, 320) != "none")
    g.wait_for_timeout(2600); check("gone again", cur(640, 320) == "none")
    # a button keeps its pointer however long it rests there
    box = g.evaluate("(()=>{const r=[...document.querySelectorAll('button')].map(e=>e.getBoundingClientRect()).find(r=>r.width&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.tagName==='BUTTON');return r&&[r.x+r.width/2,r.y+r.height/2]})()")
    check("a button to rest on", box)
    g.mouse.move(*box); g.wait_for_timeout(2600); check("kept over a button", cur(*box) != "none", cur(*box))
    check("no errors", not bad, bad)
    b.close()
print("Mouse pointer: %d checks passed" % n)
