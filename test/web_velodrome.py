"""The velodrome on the laptop page, with a made-up trainer: the race shows, stays within the drawing limits, and leaves nothing behind. Needs playwright."""
import functools, http.server, json, os, re, sys, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"
BLE = re.search(r'BLE = """(.*?)"""', open(here + "/web_page.py").read(), re.S).group(1).replace("\\n", "\n").replace("%%", "%")
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start(); n = 0
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
state = lambda g: json.loads(g.evaluate("App.state()"))
draw = "async(n)=>{for(let i=0;i<n;i++){rideWorld.app.step(.05);rideWorld.place(.05);if(i%6===5)await new Promise(r=>setTimeout(r))};rideWorld.render()}"
def choose(g, k): g.eval_on_selector("#pick", "(s,k)=>{s.value=k;s.dispatchEvent(new Event('change'))}", k); g.wait_for_function("k=>document.getElementById('msg').hidden&&rideWorld.app.key().startsWith(k)", arg=k, timeout=180000); g.wait_for_timeout(500)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    c = b.new_context(viewport={"width": 1280, "height": 720}, service_workers="block"); c.add_init_script("try{if(!localStorage['biketrainer.settings'])localStorage['biketrainer.settings']='{\"mine\":true,\"easy5k\":2100}'}catch(e){}"); c.add_init_script(BLE.replace("%s", '"tacx"', 1)); c.add_init_script("window.__hold=1;window.__watts=190"); g = c.new_page(); bad = []; g.on("pageerror", lambda e: bad.append(str(e)))
    g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden", timeout=180000)
    g.click("#s-tb"); g.wait_for_function("JSON.parse(App.state()).ready", timeout=30000); g.click("#s-close"); choose(g, "velodrome")
    check("30 laps of 250 m", g.evaluate("rideWorld.R.len") == 7500); g.evaluate(draw, 5); g.screenshot(path=out + "/velo-start.png")
    g.click("[data-p=start]"); g.wait_for_function("JSON.parse(App.state()).time>40", timeout=120000); g.evaluate(draw, 40); s = state(g)
    check("racing seven", s["track"]["state"] == 1 and len(s["track"]["field"]) == 7 and "laps to go" in s["track"]["title"], s.get("track")); check("on the screen", "of 8" in g.inner_text("#velo")); g.screenshot(path=out + "/velo-race.png")
    i = g.evaluate("rideWorld.info()"); check("within the drawing limits", i["triangles"] < 350000 and i["calls"] <= 260, i)
    g.click("[data-p=finish]"); g.click("#s-close"); choose(g, "champlain"); check("nothing left behind", not g.is_visible("#velo") and g.evaluate("!document.body.classList.contains('velo')&&!rideWorld.scene.background"))
    check("no errors", not bad, bad)
    print("Velodrome: %d checks passed" % n)
