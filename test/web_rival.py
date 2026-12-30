"""Bike weight, the ghost rider, race mode and the steep climb on the laptop page, with a made-up trainer. Needs playwright."""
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
state = lambda g: json.loads(g.evaluate("App.state()")); cfg = lambda g: json.loads(g.evaluate("localStorage['biketrainer.settings']")); draw = "async()=>{for(let i=0;i<60;i++){rideWorld.app.step(.05);rideWorld.place(.05);if(i%6===5)await new Promise(r=>setTimeout(r))};rideWorld.render()}"   # with breathers: a page that stands still for some seconds on a slow computer hears no trainer, pauses the ride, and Silvio leaves
# The ride's one-second clock runs in a worker. When drawing freezes the page for some seconds, the worker's ticks queue up and all run before the
# made-up trainer is heard again: the app takes it for silent, pauses, and calls Silvio off. With the page's own timer (the app's fallback) they don't pile up.
PAGE_CLOCK = "window.Worker=function(){throw Error('the page keeps the time')}"
def choose(g, k): g.eval_on_selector("#pick", "(s,k)=>{s.value=k;s.dispatchEvent(new Event('change'))}", k); g.wait_for_function("k=>document.getElementById('msg').hidden&&rideWorld.app.key().startsWith(k)", arg=k, timeout=180000); g.wait_for_timeout(500)
def far(g):   # if he is never seen far ahead, say what the ride was doing
    try: g.wait_for_function("window.__far&&__far.ghost.d-__far.d>150&&__far.ghost.v>__far.v+5", timeout=90000)
    except Exception: raise AssertionError("never saw Silvio far ahead: %s" % {k: v for k, v in state(g).items() if k in ("phase", "time", "d", "v", "watts", "ghost", "message")} + " farthest: %s" % g.evaluate("window.__far&&{d:__far.d,v:__far.v,ghost:__far.ghost}")) from None
def sent(g, page): return [w for k, w in g.evaluate("__w") if w.startswith(page)]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    bad = []
    def page():   # each its own laptop: in the same browser the second window finds the first one's ride, saved as it goes, and rightly asks to finish that first
        c = b.new_context(viewport={"width": 1280, "height": 720}); c.add_init_script(BLE.replace("%s", '"tacx"', 1)); c.add_init_script("window.__hold=1;window.__watts=200"); c.add_init_script(PAGE_CLOCK); g = c.new_page(); g.on("pageerror", lambda e: bad.append(str(e))); g.goto("http://127.0.0.1:%d/?ghost" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden", timeout=180000); return g
    # race mode on the triathlon course, and its steepest climb at 100 W: slow, but never standing still. It rides on in its own window during the rest
    r = page(); r.click("#s-tb"); r.wait_for_function("JSON.parse(App.state()).ready", timeout=30000); r.click("#s-close"); choose(r, "tremblant"); r.click("#opt"); check("off until you choose it", r.inner_text("#race") == "Race mode: off"); r.click("#race"); r.wait_for_timeout(400); check("no drafting, no ghost", "off in race mode" in r.inner_text("#draft") and "off in race mode" in r.inner_text("#ghosts"), r.inner_text("#menu")); check("remembered", cfg(r)["race"] is True); r.evaluate(draw); r.screenshot(path=out + "/v-menu.png"); r.click("#menux")
    r.evaluate("rideWorld.seek(72250)"); r.evaluate("window.__watts=100"); r.click("[data-p=start]"); r.wait_for_function("JSON.parse(App.state()).time>5", timeout=60000); check("no time before two minutes", r.inner_text("#fin b") == "–")
    g = page()
    # the weight of the bike: 18 lbs, or your own
    g.click("#s-ulb"); check("18 lbs to begin with", g.input_value("#s-bike") == "18", g.input_value("#s-bike")); g.click("#s-ukg"); check("in kg", g.input_value("#s-bike") == "8.2"); g.click("#s-ulb"); check("the unit changes nothing", g.input_value("#s-bike") == "18")
    g.fill("#s-bike", "22.5"); g.press("#s-bike", "Tab"); check("kept", abs(cfg(g)["bike"] - 10.206) < .001 and g.input_value("#s-bike") == "22.5", cfg(g)); g.fill("#s-bike", "500"); g.press("#s-bike", "Tab"); check("not a car", cfg(g)["bike"] == 30); g.fill("#s-bike", "20"); g.press("#s-bike", "Tab"); g.screenshot(path=out + "/v-setup.png")
    g.click("#s-tb"); g.wait_for_function("JSON.parse(App.state()).ready", timeout=30000); g.click("#s-close"); choose(g, "parkway"); g.evaluate("rideWorld.seek(3000)"); g.click("#opt"); check("race mode only for the race", not g.is_visible("#race") and g.inner_text("#ghosts") == "Silvio: on"); g.click("#menux")
    g.click("[data-p=start]"); g.wait_for_function("JSON.parse(App.state()).d>3010", timeout=60000)
    try: g.wait_for_function("['a4094f0537','a4094f0532'].every(p=>__w.some(w=>w[1].startsWith(p)))", timeout=15000)
    except Exception: raise AssertionError("the trainer was not told the weights: %s" % g.evaluate("JSON.stringify({sent:__w.slice(0,12).map(w=>w[1]),n:__w.length,state:JSON.parse(App.state()),hidden:document.hidden,setup:JSON.parse(localStorage['biketrainer.settings']||'{}')})")) from None
    w = sent(g, "a4094f0537")[0]; check("the trainer knows both weights", int(w[16:17], 16) + (int(w[18:20], 16) << 4) == round(20 / 2.20462 * 20) and int(w[10:12], 16) + 256 * int(w[12:14], 16) == 7500, w)
    w = sent(g, "a4094f0532")[0]; check("and feels the air of the road", int(w[18:20], 16) == 39, w)
    # the ghost: comes from behind, races, and leaves
    g.wait_for_function("(JSON.parse(App.state()).ghost||{}).state===1", timeout=60000); s = state(g); check("20 to 30 W above the average", 215 <= s["ghost"]["w"] <= 232 and s["ghost"]["d"] < s["d"], s["ghost"]); g.wait_for_timeout(400); check("said so", "Silvio is behind you" in g.inner_text("#rival"))
    g.evaluate("()=>{window.__said=[];const c=CanvasRenderingContext2D.prototype,f=c.fillText;c.fillText=function(t){window.__said.push(String(t));return f.apply(this,arguments)}}"); g.wait_for_function("(JSON.parse(App.state()).ghost||{}).state===2", timeout=60000); g.wait_for_timeout(9000); g.evaluate(draw); check("on the road, and not in the group", g.evaluate("!!rideWorld.app.where('ghost')") and not g.is_visible("#pals") and not g.is_visible("#zone")); check("the sign fits", "left" in g.inner_text("#rival"), g.inner_text("#rival")); names = g.evaluate("()=>{rideWorld.place(.05);rideWorld.render();return window.__said}"); check("Silvio, always and only", "Silvio" in names and "Silvio" in g.inner_text("#rival") and "ghost" not in (" ".join(names) + g.inner_text("body")).lower(), names); g.evaluate("rideWorld.setView(0)"); g.evaluate(draw); g.screenshot(path=out + "/v-ghost.png"); check("no shelter behind it", state(g)["shelter"] == 0)
    g.set_viewport_size({"width": 412, "height": 915}); g.wait_for_timeout(500); g.evaluate(draw); g.screenshot(path=out + "/v-ghost-phone.png"); check("the sign fits a phone", g.evaluate("(()=>{const e=document.getElementById('rival'),r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&e.scrollWidth<=e.clientWidth})()")); g.set_viewport_size({"width": 1280, "height": 720})
    # winning, in a window that draws nothing before: on a slow computer the pictures above can stop the page for so long that the trainer seems silent, the ride pauses and the ghost is called off
    g.context.close(); g = page(); g.click("#s-tb"); g.wait_for_function("JSON.parse(App.state()).ready", timeout=30000); g.click("#s-close"); choose(g, "parkway"); g.evaluate("rideWorld.seek(3000)"); g.click("[data-p=start]"); g.wait_for_function("(JSON.parse(App.state()).ghost||{}).state===2", timeout=120000)
    g.evaluate("window.__watts=500"); g.wait_for_function("(JSON.parse(App.state()).ghost||{}).won", timeout=150000); g.wait_for_timeout(300); check("won", "You beat Silvio" in g.inner_text("#rival")); g.evaluate(draw); g.screenshot(path=out + "/v-won.png"); g.wait_for_function("!JSON.parse(App.state()).ghost", timeout=30000); g.wait_for_timeout(500); g.evaluate(draw); check("gone", not g.evaluate("!!rideWorld.app.where('ghost')") and not g.is_visible("#rival"))
    # and when you don't beat him: no message, he rides out of sight
    g.close(); g = page(); g.click("#s-tb"); g.wait_for_function("JSON.parse(App.state()).ready", timeout=30000); g.click("#s-close"); choose(g, "parkway"); g.evaluate("rideWorld.seek(3000)"); g.click("[data-p=start]"); g.wait_for_function("(JSON.parse(App.state()).ghost||{}).state===2", timeout=120000); g.evaluate("setInterval(()=>{const a=JSON.parse(App.state()),f=window.__far;if(a.ghost&&a.ghost.state===3&&(!f||a.ghost.d-a.d>f.ghost.d-f.d))window.__far=a},200)")   # the farthest he got, noted by the page from before he leaves: a slow computer can't miss it
    g.evaluate("window.__watts=60"); g.wait_for_function("(JSON.parse(App.state()).ghost||{}).state===3", timeout=150000); g.wait_for_timeout(600); s = state(g)
    check("not a word when you lose", not s["ghost"]["won"] and not s["ghost"]["title"] and not g.is_visible("#rival"), s["ghost"]); g.evaluate(draw); check("still on the road", g.evaluate("!!rideWorld.app.where('ghost')")); g.evaluate("rideWorld.setView(0)"); g.evaluate(draw); g.screenshot(path=out + "/v-lost.png")
    far(g); s = g.evaluate("window.__far"); check("far away", s["ghost"]["d"] - s["d"] > 150 and s["ghost"]["v"] > s["v"] + 5, s); check("silent to the end", not g.is_visible("#rival")); g.evaluate(draw); g.screenshot(path=out + "/v-far.png"); g.wait_for_function("!JSON.parse(App.state()).ghost", timeout=30000); check("and gone", not g.is_visible("#rival"))
    r.bring_to_front(); r.wait_for_function("JSON.parse(App.state()).finish>0", timeout=240000); r.wait_for_timeout(400); s = state(r)
    check("still climbing", s["v"] > .5 and s["d"] > 72350, s); check("a finish time", re.fullmatch(r"[\d:]+\d\d", r.inner_text("#fin b")), r.inner_text("#fin")); check("no ghost here", "ghost" not in s); r.evaluate(draw); r.screenshot(path=out + "/v-race.png")
    check("no page errors", not bad, bad); b.close()
print("Bike weight, ghost rider and race mode: %d checks passed" % n)
