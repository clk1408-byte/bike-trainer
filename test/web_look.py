"""The laptop screens without a trainer: route choice alone at the top, Choose Rider, kg and lbs, and legs that stop when paused. Needs playwright."""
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
    g = b.new_page(viewport={"width": 1366, "height": 768}); bad = []; g.on("pageerror", lambda e: bad.append(str(e))); g.on("response", lambda r: bad.append(r.url) if r.status == 404 else None)
    g.add_init_script("window.__hold=1"); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden!==false||window.rideWorld&&rideWorld.R", timeout=180000)
    # as a rider opens it, no world is loaded: the title must not sit there waiting for one (it did, for 20 s)
    c = b.new_context(viewport={"width": 1366, "height": 768}); h = c.new_page(); h.goto("http://127.0.0.1:%d/" % srv.server_port)
    h.wait_for_selector("#opening", state="detached", timeout=10000); check("one title, then the menu", h.locator("#splash").count() == 0); check("the menu shows without a world", h.is_visible("#s-worlds") and not h.evaluate("!!rideWorld.R")); c.close()
    cfg = lambda: json.loads(g.evaluate("localStorage['biketrainer.settings']||'{}'"))
    g.click("#s-set"); g.fill("#s-kg", "80"); g.press("#s-kg", "Tab"); check("kg kept", cfg()["kg"] == 80); g.click("#s-ulb"); check("shown in lbs", g.input_value("#s-kg") == "176.5", g.input_value("#s-kg"))
    g.fill("#s-kg", "165"); g.press("#s-kg", "Tab"); check("lbs stored as kg", abs(cfg()["kg"] - 74.84) < .02, cfg()); check("still 165", g.input_value("#s-kg") == "165"); g.click("#s-ukg"); check("back to kg", g.input_value("#s-kg") == "74.8")
    g.screenshot(path=out + "/look-setup.png"); g.click("#s-kit"); check("ten riders", g.locator("#riders .g button").count() == 10); g.wait_for_function("[...document.querySelectorAll('#riders img')].every(i=>i.complete&&i.naturalWidth>100)"); g.screenshot(path=out + "/look-riders.png")
    g.click("#riders [data-kit=violet]"); g.wait_for_function("!document.getElementById('riders')", timeout=5000); check("window closed", g.locator("#riders").count() == 0); check("rider kept", cfg()["kit"] == "violet"); check("rider named", g.inner_text("#s-kitn") == "Violet"); g.click("#s-back2")
    check("tab icon and opening picture", g.evaluate("Promise.all([...document.querySelectorAll(\"link[rel*=icon]\")].map(l=>fetch(l.href).then(r=>r.ok))).then(a=>a.length===5&&a.every(Boolean))")); g.wait_for_selector("#opening", state="detached", timeout=60000); g.click("#s-close"); g.evaluate("()=>{for(let i=0;i<20;i++)rideWorld.place(.05);rideWorld.render()}"); check("nothing at the top left", g.locator("#sign button:visible").count() == 0 and not g.locator("#pick").is_visible()); check("the map stays on the right", g.evaluate("document.getElementById('map').getBoundingClientRect().left>innerWidth/2")); check("no note on the map", not g.locator("#osm").is_visible()); check("no credit line on the home page, only the About link", g.locator("#s-credit").count() == 0 and g.locator("#setup a[href*=openstreetmap]").count() == 0 and g.locator("a[href=\"about.html\"]").count() >= 1); g.screenshot(path=out + "/look-road.png")
    g.evaluate("document.querySelector('#s-worlds').click();document.querySelector('#w-try').click();document.querySelector('#worlds [aria-current=true]').click()"); g.wait_for_function("JSON.parse(App.state()).moving", timeout=20000); turn = "()=>{const a=rideWorld.st.crank;for(let i=0;i<40;i++){rideWorld.app.step(.05);rideWorld.place(.05)}return rideWorld.st.crank-a}"
    g.wait_for_timeout(1500); check("legs turn", g.evaluate(turn) > 3); g.click("#kp"); g.wait_for_timeout(700); check("legs rest when paused", g.evaluate(turn) == 0); g.click("#kp"); g.wait_for_timeout(1500); check("and turn again", g.evaluate(turn) > 3)
    # the frame rate: off at first, and less detail when the device can't keep up
    check("readout off", not g.is_visible("#speed")); g.click("#opt"); g.click("#speedo"); check("readout on", g.is_visible("#speed") and "frames a second" in g.inner_text("#speed") and "MB" in g.inner_text("#speed"), g.inner_text("#speed")); g.keyboard.press("Escape"); lev = "rideWorld.app.speed.level"
    run = lambda ms, frames: g.evaluate("([ms,n])=>{let t=performance.now();for(let i=0;i<n;i++)rideWorld.app.pace(ms/1000,t+=ms)}", [ms, frames])
    check("starts in the middle", g.evaluate(lev) == 5); run(28, 400); check("30 frames or more: no change", g.evaluate(lev) == 5); run(33.4, 900); check("an even 30: no change", g.evaluate(lev) == 5); run(40, 75); check("3 s of 25 frames: still waits", g.evaluate(lev) == 5); run(40, 76); check("6 s of 25 frames: one step less", g.evaluate(lev) == 4); run(90, 900); check("11 frames: least detail", g.evaluate(lev) == 1); g.evaluate("()=>{rideWorld.place(.05);rideWorld.render()}"); g.screenshot(path=out + "/look-least.png")
    run(16.7, 3000); check("60 frames: all of it", g.evaluate(lev) == 7, g.evaluate(lev)); g.evaluate("()=>{rideWorld.place(.05);rideWorld.render()}"); g.wait_for_timeout(2300); g.screenshot(path=out + "/look-most.png"); run(40, 151); a = g.evaluate(lev); run(16.7, 15000); check("does not swing back, not in 4 minutes", a == 6 and g.evaluate(lev) == 6, (a, g.evaluate(lev))); check("remembers its step", g.evaluate("localStorage['gpxride.detail']") == "5")
    # the phone's page, with a stand-in for the app: no title over it, the route choice is there at once, and the road shows when it is built
    f = b.new_page(viewport={"width": 412, "height": 870}); f.add_init_script("window.__hold=1"); f.on("pageerror", lambda e: bad.append(str(e))); f.add_init_script("window.App=new Proxy({},{get:(_,k)=>k==='before'?undefined:k==='state'?()=>'{\"riding\":false,\"ready\":true,\"pals\":[]}':k==='saved'?()=>0:()=>{}})")
    app = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../android/assets/world")); threading.Thread(target=app.serve_forever, daemon=True).start()
    f.goto("http://127.0.0.1:%d/" % app.server_port, wait_until="commit"); f.wait_for_selector("[data-p=start]", timeout=60000); check("phone: the ride screen at once, no title", not f.is_visible("#pick") and f.locator("#splash").count() == 0); f.screenshot(path=out + "/look-phone-first.png")
    f.wait_for_function("document.getElementById('view').style.visibility===''", timeout=180000); check("phone: then the road", f.is_visible("#view") and not f.is_visible("#msg") and f.locator("#splash").count() == 0); f.evaluate("()=>{rideWorld.place(.05);rideWorld.render()}"); f.screenshot(path=out + "/look-phone.png"); f.close()
    check("no page errors", not bad, bad); b.close()
print("Laptop screens: %d checks passed" % n)
