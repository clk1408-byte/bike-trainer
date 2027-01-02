"""Ten riders to a group, ten looks to choose from, and changing to another ride while the picture is running (no __hold), on the laptop page with a real group server. Needs playwright."""
import functools, http.server, json, os, re, subprocess, sys, threading, time, urllib.request
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"; n = 0
BLE = re.search(r'BLE = """(.*?)"""', open(here + "/web_page.py").read(), re.S).group(1).replace("\\n", "\n").replace("%%", "%")
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
gs = subprocess.Popen([sys.executable, here + "/../server/ride_server.py", "18093"], stdout=subprocess.PIPE); gs.stdout.readline()
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
state = lambda g: json.loads(g.evaluate("App.state()"))
def others(k, stop):
    while not stop.is_set():
        for i in range(k[0]): urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:18093/r/TENRIDERS2", json.dumps({"id": "e%07d" % i, "name": "R%d" % i, "kit": "sky" if i == 0 else "grey", "key": "frank-kenny", "d": 100 + i, "v": 5, "lap": 0, "w": 150, "riding": True}).encode())).read()
        stop.wait(2)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        c = b.new_context(viewport={"width": 1280, "height": 720}); c.add_init_script("try{if(!localStorage['biketrainer.settings'])localStorage['biketrainer.settings']='{\"mine\":true}'}catch(e){}"); c.add_init_script(BLE.replace("%s", '"tacx"', 1)); bad = []
        def pi(r):
            try: r.fulfill(response=r.fetch(url=r.request.url.replace("https://ride.example.ts.net", "http://127.0.0.1:18093")))
            except Exception: r.abort()
        c.route("https://ride.example.ts.net/**", pi); url = "http://127.0.0.1:%d/" % srv.server_port
        g = c.new_page(); g.on("pageerror", lambda e: bad.append(str(e))); g.add_init_script("window.__hold=1;window.__watts=200"); g.goto(url); g.wait_for_function("window.rideWorld&&rideWorld.R", timeout=180000)
        # ten looks; the old eleventh is still shown to whoever has it
        g.click("#s-set"); g.click("#s-kit"); looks = g.evaluate("[...document.querySelectorAll('#riders .g button')].map(b=>b.dataset.kit)"); check("ten looks", len(looks) == 10 and "sky" not in looks, looks); g.wait_for_timeout(300); g.screenshot(path=out + "/g-looks.png"); g.click("#riders header button"); g.click("#s-back2")
        g.evaluate("()=>{const s=JSON.parse(localStorage['biketrainer.settings']||'{}');s.kit='sky';window.onbeforeunload=null;localStorage['biketrainer.settings']=JSON.stringify(s)}"); old = c.new_page(); old.add_init_script("window.__hold=1"); old.goto(url); old.wait_for_function("window.rideWorld&&rideWorld.R", timeout=180000); check("the old look stays", old.inner_text("#s-kitn") == "Sky" and old.evaluate("!!rideWorld.RIDER.KITS.sky")); old.close()
        # nine others: there is room for you. Ten others: a clear word, and riding alone still works
        k = [10]; stop = threading.Event(); t = threading.Thread(target=others, args=(k, stop), daemon=True); t.start(); time.sleep(1)
        g.click("#s-set"); g.fill("#s-name", "Ann"); g.press("#s-name", "Tab"); g.fill("#s-link", "https://ride.example.ts.net/r/TENRIDERS2"); g.click("#s-join"); g.wait_for_function("JSON.parse(App.state()).group==='This group is full (10 riders)'", timeout=20000); check("the 11th is told", "This group is full (10 riders)" in g.inner_text("body")); check("and sees nobody", state(g)["pals"] == []); g.click("#s-back2")
        g.click("#s-tb"); g.wait_for_function("JSON.parse(App.state()).ready", timeout=60000); g.click("#s-close"); g.click("[data-p=start]"); g.wait_for_function("JSON.parse(App.state()).d>5", timeout=60000); check("rides alone", state(g)["moving"])
        check("no ride menu during a ride", not g.is_visible("#pick")); g.click("[data-p=pause]") if g.locator("[data-p=pause]").count() else None; g.wait_for_timeout(700); check("nor in a pause", not g.is_visible("#pick"))
        k[0] = 9; g.wait_for_function("JSON.parse(App.state()).group==='Connected'", timeout=40000); check("a place is free when somebody leaves", len(state(g)["pals"]) == 9); stop.set(); g.close()
        # changing rides with the picture running, on a computer that draws slowly
        w = c.new_page(); w.on("pageerror", lambda e: bad.append(str(e))); w.add_init_script("window.__watts=0"); w.goto(url); w.wait_for_function("window.worlds&&!document.getElementById('opening')", timeout=240000); w.click("#s-worlds"); w.click('#worlds .card[data-k="champlain"]'); w.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden", timeout=240000)   # no world loads until one is chosen
        for ride, name in (("bolivia", "Death Road, Bolivia"), ("tremblant", None)):
            a = time.time(); w.evaluate("k=>{const p=document.getElementById('pick');p.value=k;p.dispatchEvent(new Event('change'))}", ride); w.wait_for_function("k=>document.getElementById('msg').hidden&&rideWorld.app.key().startsWith(k)", arg=ride, timeout=90000); s = time.time() - a; check("another ride opens while the picture runs", s < 60, s); print("%s opened in %.0f s with the picture running" % (ride, s), flush=True)
        f = w.evaluate("()=>new Promise(r=>{const a=rideWorld.info().frame;let n=0;const t=setInterval(()=>{if(rideWorld.info().frame>a||++n>200){clearInterval(t);r(rideWorld.info().frame-a)}},100)})"); check("the picture runs again", f > 0, f); w.close()
        # as a hurried rider: three rides chosen in a second, Start before the road is there, and the finish
        h = c.new_page(); h.on("pageerror", lambda e: bad.append(str(e))); h.add_init_script("window.__hold=1;window.__watts=250"); h.goto(url); h.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden", timeout=180000); choose = "k=>{const p=document.getElementById('pick');p.value=k;p.dispatchEvent(new Event('change'))}"
        h.click("#s-tb"); h.wait_for_function("JSON.parse(App.state()).ready", timeout=60000); h.click("#s-close")
        for ride in ("tremblant", "champlain", "bolivia-up"): h.evaluate(choose, ride); h.wait_for_timeout(200)
        early = h.evaluate("(%s,document.querySelector('[data-p=start]').click(),[JSON.parse(App.state()).riding,document.getElementById('msg').textContent])" % ("(" + choose + ")('bolivia')")); check("Start waits for the road", not early[0] and "starts as soon as" in early[1], early); h.wait_for_function("JSON.parse(App.state()).d>8", timeout=120000)
        check("the last choice counts, on the screen and in the ride", h.evaluate("[document.getElementById('pick').value,rideWorld.app.key(),JSON.parse(App.state()).key,rideWorld.R.name]") == ["bolivia"] * 3 + ["Death Road, Bolivia"], h.evaluate("[document.getElementById('pick').value,rideWorld.app.key(),JSON.parse(App.state()).key,rideWorld.R.name]")); h.click("[data-p=finish]"); h.wait_for_timeout(800)
        if h.is_visible("#s-close"): h.click("#s-close")
        h.evaluate("rideWorld.seek(rideWorld.R.len-60)"); h.click("[data-p=start]"); h.wait_for_selector("#ask:not([hidden])", timeout=90000); h.wait_for_timeout(2500); said = h.inner_text("#ask"); check("the finish gives a real time and speed", "NaN" not in said and "again" in said, said)
        h.click("[data-p=again]"); h.wait_for_function("(a=>a.moving&&a.d<200&&a.d>5)(JSON.parse(App.state()))", timeout=60000); h.wait_for_timeout(13000); h.click("[data-p=finish]"); h.wait_for_selector("#s-rides button")
        with h.expect_download() as d: h.click("#s-rides button")
        d.value.save_as(out + "/again.fit"); import fitdecode; up = [m.get_value("total_ascent") for m in fitdecode.FitReader(out + "/again.fit") if isinstance(m, fitdecode.FitDataMessage) and m.name == "session"]; check("back to the start is no climb", up and up[0] < 60, up)
        # Champlain ends where it starts: the next lap is under way while the question is up, and nothing stops
        if h.is_visible("#s-close"): h.click("#s-close")
        h.evaluate(choose, "champlain"); h.wait_for_function("rideWorld.app.key()==='champlain.2'&&document.getElementById('msg').hidden", timeout=180000); h.evaluate("rideWorld.seek(rideWorld.R.len-60)"); h.click("[data-p=start]"); h.wait_for_selector("#ask:not([hidden])", timeout=90000)
        d1 = state(h); h.wait_for_timeout(3000); d2 = state(h); check("the ride goes on behind the question", d1["moving"] and d2["moving"] and not d2["paused"] and d1["lap"] == d2["lap"] == 1 and d2["d"] > d1["d"] and d2["dist"] > d1["dist"], (d1, d2)); h.screenshot(path=out + "/g-again.png")
        h.click("[data-p=again]"); h.wait_for_selector("#ask", state="hidden", timeout=30000); d3 = state(h); check("yes: the same lap goes on", d3["moving"] and d3["lap"] == 1 and d3["d"] >= d2["d"], (d2, d3))
        h.evaluate("rideWorld.seek(0)"); h.click("[data-p=finish]"); h.wait_for_timeout(800)
        # a ride that can't be fetched: the one that was there comes back
        x = b.new_context(service_workers="block"); x.route("**/tremblant-scan.bin", lambda r: r.abort()); y = x.new_page(); y.add_init_script("window.__hold=1"); y.goto(url); y.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden", timeout=180000)
        y.evaluate(choose, "tremblant"); y.wait_for_selector("text=could not be loaded", timeout=120000); check("the old ride is back", y.evaluate("[document.getElementById('pick').value,rideWorld.app.key().split('.')[0]]") == ["champlain"] * 2 and y.evaluate("()=>{rideWorld.place(.05);rideWorld.render();return true}"), y.evaluate("[document.getElementById('pick').value,rideWorld.app.key()]"))
        check("no errors", not bad, bad[:3]); b.close()
finally: gs.kill()
print("Groups of ten and changing rides: %d checks passed" % n)
