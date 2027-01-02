"""Christian, the runner's challenger, on the laptop page with a made-up treadmill: on a long road and on the 400 m track. Needs playwright."""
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
draw = "async()=>{for(let i=0;i<40;i++){rideWorld.app.step(.05);rideWorld.place(.05);if(i%6===5)await new Promise(r=>setTimeout(r))};rideWorld.render()}"
PAGE_CLOCK = "window.Worker=function(){throw Error('the page keeps the time')}"   # as in web_rival.py
def choose(g, k): g.eval_on_selector("#pick", "(s,k)=>{s.value=k;s.dispatchEvent(new Event('change'))}", k); g.wait_for_function("k=>document.getElementById('msg').hidden&&rideWorld.app.key().startsWith(k)", arg=k, timeout=180000); g.wait_for_timeout(500)
is_state = lambda g, s, t=200: g.wait_for_function("s=>(JSON.parse(App.state()).ghost||{}).state===s", arg=s, timeout=t * 1000)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    bad = []
    for key in sys.argv[2:] or ["parkway", "athens"]:
        c = b.new_context(viewport={"width": 1280, "height": 720}); c.add_init_script("try{if(!localStorage['biketrainer.settings'])localStorage['biketrainer.settings']='{\"mine\":true,\"easy5k\":2100}'}catch(e){}"); c.add_init_script(BLE.replace("%s", '"mill"', 1)); c.add_init_script("window.__hold=1;window.__belt=14"); c.add_init_script(PAGE_CLOCK); g = c.new_page(); g.on("pageerror", lambda e: bad.append(str(e))); g.goto("http://127.0.0.1:%d/?ghost" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden", timeout=180000)
        g.click("#s-run"); g.click("#s-mb"); g.wait_for_function("JSON.parse(App.state()).ready", timeout=30000); g.click("#s-close"); choose(g, key)
        g.click("#opt"); check("his own switch", g.inner_text("#ghosts") == "Christian: on", g.inner_text("#ghosts")); g.click("#menux")
        g.click("[data-p=start]"); is_state(g, 1); s = state(g); check("behind, a little faster", s["ghost"]["runner"] and "14." in s["ghost"]["text"] and "Christian is behind you" == s["ghost"]["title"], s["ghost"])
        pace = float(re.search(r"([\d.]+) km/h", s["ghost"]["text"]).group(1)); check("by a button press or a few", 14.35 <= pace <= 14.85, pace)
        is_state(g, 2); g.wait_for_timeout(4000); g.evaluate(draw); check("on the road", g.evaluate("!!rideWorld.app.where('ghost')") and "Beat Christian" in g.inner_text("#rival"), g.inner_text("#rival")); g.screenshot(path=out + "/chaser-%s.png" % key)
        g.evaluate("window.__belt=%s" % (pace + 1.5)); g.wait_for_function("(JSON.parse(App.state()).ghost||{}).won", timeout=180000); g.wait_for_timeout(400); check("won", "You beat Christian" in g.inner_text("#rival"), g.inner_text("#rival"))
        g.click("#opt"); g.click("#ghosts"); check("switched off", g.inner_text("#ghosts") == "Christian: off"); g.click("#menux"); g.wait_for_function("!JSON.parse(App.state()).ghost", timeout=20000); g.wait_for_timeout(500); g.evaluate(draw); check("gone", not g.evaluate("!!rideWorld.app.where('ghost')"))
        check("nothing is ever sent to the belt", not g.evaluate("__w")); c.close()
    check("no page errors", not bad, bad); b.close()
print("Christian on the treadmill: %d checks passed" % n)
