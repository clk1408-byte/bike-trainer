"""Drafting with two laptops in one group, on the laptop page with a real group server and a slow connection: the one behind gets it, the one in front never does. Needs playwright."""
import functools, http.server, json, os, re, subprocess, sys, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"; n = 0
BLE = re.search(r'BLE = """(.*?)"""', open(here + "/web_page.py").read(), re.S).group(1).replace("\\n", "\n").replace("%%", "%")
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
gs = subprocess.Popen([sys.executable, here + "/../server/ride_server.py", "18096"], stdout=subprocess.PIPE); gs.stdout.readline()
# The ride's one-second clock runs in a worker. When drawing freezes the page for some seconds, the worker's ticks queue up and all run before the
# made-up trainer is heard again: the app takes it for silent, pauses, and calls Silvio off. With the page's own timer (the app's fallback) they don't pile up.
PAGE_CLOCK = "window.Worker=function(){throw Error('the page keeps the time')}"
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
state = lambda g: json.loads(g.evaluate("App.state()")); SLOW = "const f=fetch;window.fetch=async(u,o)=>{const slow=String(u).includes('ride.example'),wait=()=>slow&&new Promise(r=>setTimeout(r,150));await wait();const a=await f(u,o);await wait();return a}"
now = lambda g: (lambda r: (json.loads(r[0]), r[1]))(g.evaluate("[App.state(),Date.now()]"))
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]); bad = []
        def pi(r):
            try: r.fulfill(response=r.fetch(url=r.request.url.replace("https://ride.example.ts.net", "http://127.0.0.1:18096")))
            except Exception: r.abort()
        def rider(name):
            c = b.new_context(viewport={"width": 1280, "height": 720}); c.add_init_script("try{if(!localStorage['biketrainer.settings'])localStorage['biketrainer.settings']='{\"mine\":true}'}catch(e){}"); c.add_init_script(BLE.replace("%s", '"tacx"', 1)); c.add_init_script("window.__hold=1;window.__watts=200"); c.add_init_script(PAGE_CLOCK); c.add_init_script(SLOW); c.route("https://ride.example.ts.net/**", pi)
            g = c.new_page(); g.on("pageerror", lambda e: bad.append(str(e))); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden", timeout=180000)
            g.click("#s-set"); g.fill("#s-name", name); g.press("#s-name", "Tab"); g.fill("#s-link", "https://ride.example.ts.net/r/DRAFTING22"); g.click("#s-join"); g.click("#s-back2"); g.click("#s-tb"); g.wait_for_function("JSON.parse(App.state()).ready", timeout=60000); g.click("#s-close")
            g.eval_on_selector("#pick", "(s,k)=>{s.value=k;s.dispatchEvent(new Event('change'))}", "parkway"); g.wait_for_function("document.getElementById('msg').hidden&&rideWorld.app.key().startsWith('parkway')", timeout=180000); g.wait_for_timeout(500); return g
        ann, bob = rider("Ann"), rider("Bob")
        ann.evaluate("rideWorld.seek(3012)"); bob.evaluate("rideWorld.seek(3000)")
        for g in (ann, bob): g.click("[data-p=start]")
        front, back, gaps = [], [], []
        for i in range(120):   # Bob holds a wheel 5 m behind Ann by pedalling more or less
            (a, ta), (c, tc) = now(ann), now(bob); gap = a["d"] + a["v"] * (a["age"] + tc - ta) / 1000 - c["d"] - c["v"] * c["age"] / 1000; bob.evaluate("w=>window.__watts=w", max(60, min(450, round(175 + 15 * (gap - 5) + 40 * (a["v"] - c["v"]))))); ann.wait_for_timeout(500)
            if i >= 50: front.append(a.get("shelter", 0)); back.append(c.get("shelter", 0)); gaps.append(round(gap, 1))
        print("metres Ann is in front", min(gaps), "to", max(gaps), "| drafting: Ann", sum(s > 0 for s in front), "Bob", sum(s > 0 for s in back), "of", len(front), flush=True)
        check("Bob stayed behind", min(gaps) > 1.5 and max(gaps) < 11, gaps)
        check("never a draft for the one in front", not any(front), front); check("the one behind drafts", sum(s > .05 for s in back) > .7 * len(back), back)
        check("no page errors", not bad, bad[:3]); b.close()
finally: gs.kill()
print("Drafting in a group: %d checks passed" % n)
