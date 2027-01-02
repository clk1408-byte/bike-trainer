"""Two laptops in one group see the same ghost rider, on the laptop page with a real group server. Needs playwright."""
import functools, http.server, json, os, re, subprocess, sys, threading, urllib.request
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"; n = 0
BLE = re.search(r'BLE = """(.*?)"""', open(here + "/web_page.py").read(), re.S).group(1).replace("\\n", "\n").replace("%%", "%")
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
gs = subprocess.Popen([sys.executable, here + "/../server/ride_server.py", "18094"], stdout=subprocess.PIPE); gs.stdout.readline()
# The ride's one-second clock runs in a worker. When drawing freezes the page for some seconds, the worker's ticks queue up and all run before the
# made-up trainer is heard again: the app takes it for silent, pauses, and calls Silvio off. With the page's own timer (the app's fallback) they don't pile up.
PAGE_CLOCK = "window.Worker=function(){throw Error('the page keeps the time')}"
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
state = lambda g: json.loads(g.evaluate("App.state()")); ghost = lambda g: state(g).get("ghost") or {}
draw = "async()=>{for(let i=0;i<60;i++){rideWorld.app.step(.05);rideWorld.place(.05);if(i%6===5)await new Promise(r=>setTimeout(r))};rideWorld.render()}"   # with breathers, as in web_rival.py: the trainer has to be heard
def until(g, js, t=150000):
    try: g.wait_for_function("(a=>{const G=a.ghost||{};return %s})(JSON.parse(App.state()))" % js, timeout=t)
    except Exception: raise AssertionError("never %s: %s" % (js, {k: v for k, v in state(g).items() if k in ("phase", "time", "d", "v", "watts", "ghost", "message", "pals")})) from None
def seen():
    """What the server passes on, to somebody who only looks."""
    return json.load(urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:18094/r/TOGETHER22", json.dumps({"id": "0000000000", "name": "Eye", "kit": "grey", "key": "", "d": 0, "v": 0, "riding": False}).encode())))["riders"]
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]); bad = []
        def pi(r):
            try: r.fulfill(response=r.fetch(url=r.request.url.replace("https://ride.example.ts.net", "http://127.0.0.1:18094")))
            except Exception: r.abort()
        def rider(name, first):
            c = b.new_context(viewport={"width": 1280, "height": 720}); c.add_init_script("try{if(!localStorage['biketrainer.settings'])localStorage['biketrainer.settings']='{\"mine\":true}'}catch(e){}"); c.add_init_script(BLE.replace("%s", '"tacx"', 1)); c.add_init_script("window.__hold=1;window.__watts=200"); c.add_init_script(PAGE_CLOCK); c.route("https://ride.example.ts.net/**", pi)
            g = c.new_page(); g.on("pageerror", lambda e: bad.append(str(e))); g.goto("http://127.0.0.1:%d/%s" % (srv.server_port, "?ghost" if first else "")); g.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden", timeout=180000)
            g.click("#s-set"); g.fill("#s-name", name); g.press("#s-name", "Tab"); g.fill("#s-link", "https://ride.example.ts.net/r/TOGETHER22"); g.click("#s-join"); g.click("#s-back2"); g.click("#s-tb"); g.wait_for_function("JSON.parse(App.state()).ready", timeout=60000); g.click("#s-close")
            g.eval_on_selector("#pick", "(s,k)=>{s.value=k;s.dispatchEvent(new Event('change'))}", "parkway"); g.wait_for_function("document.getElementById('msg').hidden&&rideWorld.app.key().startsWith('parkway')", timeout=180000); g.wait_for_timeout(500); g.evaluate("rideWorld.seek(3000)"); return g
        ann, bob = rider("Ann", True), rider("Bob", False)
        for g in (ann, bob): g.click("[data-p=start]")
        until(ann, "G.state===1"); until(bob, "G.state===1", 15000); a, c = ghost(ann), ghost(bob); check("the same one, from behind", a["w"] == c["w"] and abs(a["d"] - c["d"]) < 25 and c["d"] < state(bob)["d"], (a, c)); bob.wait_for_timeout(400); check("both are told", "Silvio is behind you" in ann.inner_text("#rival") and "Silvio is behind you" in bob.inner_text("#rival"))
        until(ann, "G.state===2"); until(bob, "G.state===2", 15000); ann.wait_for_timeout(4000); a, c = ghost(ann), ghost(bob); check("side by side on both screens", abs(a["d"] - c["d"]) < 15 and abs(a["left"] - c["left"]) < 5, (a, c))
        check("one rider extra, in nobody's list", [x["name"] for x in state(bob)["pals"]] == ["Ann"] and [x["name"] for x in state(ann)["pals"]] == ["Bob"], state(bob)["pals"]); check("only one on the server", sorted(x["name"] for x in seen() if x["riding"]) == ["Ann", "Bob", "Silvio"], seen())
        # Ann beats him and Bob doesn't. Set that going before the pictures, and have each page note what it sees: on a slow computer the drawing can outlast the race and the ride away
        note = """()=>{const rival=()=>{const e=document.getElementById('rival');return e.getClientRects().length?e.innerText:''};
          setInterval(()=>{const a=JSON.parse(App.state()),G=a.ghost;if(!G||G.state!==3)return;if(!window.__end)setTimeout(()=>window.__end={ghost:G,rival:rival()},600);if(!window.__on&&G.left<20)window.__on={ghost:G,v:a.v,d:a.d,rival:rival()}},200)}"""
        for g in (ann, bob): g.evaluate(note)
        ann.evaluate("window.__watts=450"); bob.evaluate("window.__watts=120")
        for g, f in ((ann, "ann"), (bob, "bob")): g.evaluate(draw); check("on the road", g.evaluate("!!rideWorld.app.where('ghost')")); g.screenshot(path=out + "/t-%s.png" % f)
        def noted(g, k):
            try: g.wait_for_function("window." + k, timeout=150000)
            except Exception: raise AssertionError("never saw %s: %s" % (k, {n: v for n, v in state(g).items() if n in ("phase", "time", "d", "v", "watts", "ghost", "message", "pals")})) from None
            return g.evaluate("window." + k)
        a, c = noted(ann, "__end"), noted(bob, "__end"); check("Ann won", a["ghost"]["won"] and "You beat Silvio" in a["rival"], a); check("not a word for Bob", not c["ghost"]["won"] and not c["rival"], c)
        a, c = noted(ann, "__on"), noted(bob, "__on"); check("he rides on, for Bob", c["ghost"]["v"] > c["v"] + 3 and c["ghost"]["d"] > c["d"] + 60, c); check("the message has gone", not a["rival"], a)
        until(ann, "!G.state", 60000); until(bob, "!G.state", 30000); check("gone for both", not ann.is_visible("#rival") and not bob.is_visible("#rival"))
        check("no page errors", not bad, bad[:3]); b.close()
finally: gs.kill()
print("The ghost rider in a group: %d checks passed" % n)
