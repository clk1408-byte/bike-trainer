"""The short main page and the Settings page: what is where, the rider's details asked once, running without weights, and Try it. Needs playwright."""
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); n = 0
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
def check(what, ok, more=""):
    global n
    assert ok, "%s %s" % (what, more)
    n += 1
def cfg(g): return g.evaluate("JSON.parse(localStorage['biketrainer.settings']||'{}')")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    g = b.new_page(viewport={"width": 1280, "height": 720}); bad = []; g.on("pageerror", lambda e: bad.append(str(e)))
    g.add_init_script("window.__hold=1"); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden", timeout=180000); g.wait_for_selector("#opening", state="detached", timeout=60000)
    check("the main page is short", not any(g.is_visible(i) for i in ("#s-name", "#s-w", "#s-tell", "#s-seen")) and not g.is_visible("#s-strava") and g.is_visible("#s-help"))
    g.click("#s-help"); check("help with connecting", "treadmill console" in g.inner_text("#help")); g.click("#help button")
    g.click("#s-set"); check("settings", g.is_visible("#s-w") and g.is_visible("#s-def") and not g.is_visible("#s-easy") and not g.is_visible("#s-worlds")); g.keyboard.press("Escape"); check("Escape goes back", g.is_visible("#s-worlds"))
    g.click("#s-run"); g.click("#s-set"); check("running asks no weight or FTP", g.is_visible("#s-easy") and g.input_value("#s-easy") == "35:00" and not any(g.is_visible(i) for i in ("#s-kg", "#s-bike", "#s-w")) and g.inner_text("#s-kit") == "Choose Runner")
    g.fill("#s-easy", "30:00"); g.press("#s-easy", "Tab"); c = cfg(g); check("kept, and the guided runs use it", c["easy5k"] == 1800 and abs(c["run5k"] - 12.66) < .01, c); g.click("#s-back2")
    g.click("#s-worlds"); check("times from it", "30:00" in g.inner_text("#w-note")); g.click("#w-try"); check("try it is chosen here", "Try it" in g.inner_text("#worlds h2") and json.loads(g.evaluate("App.state()"))["practice"]); g.click("#w-try"); check("and can be undone", not json.loads(g.evaluate("App.state()"))["practice"]); g.click("#w-back")
    check("no errors", not bad, bad); b.close()
print("settings page: %d checks passed" % n)
