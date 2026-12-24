"""The title, ride photos and the leaderboard on the laptop page, with a real group server. Needs playwright."""
import functools, http.server, json, os, re, subprocess, sys, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"
BLE = re.search(r'BLE = """(.*?)"""', open(here + "/web_page.py").read(), re.S).group(1).replace("\\n", "\n").replace("%%", "%")
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
gs = subprocess.Popen([sys.executable, here + "/../server/ride_server.py", "18094"], stdout=subprocess.PIPE); gs.stdout.readline(); n = 0
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
state = lambda g: json.loads(g.evaluate("App.state()"))
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        c = b.new_context(viewport={"width": 1280, "height": 720}, accept_downloads=True); c.add_init_script(BLE.replace("%s", '"tacx"', 1)); bad = []
        def pi(r):
            try: r.fulfill(response=r.fetch(url=r.request.url.replace("https://ride.example.ts.net", "http://127.0.0.1:18094")))
            except Exception: r.abort()
        c.route("https://ride.example.ts.net/**", pi)
        g = c.new_page(); g.on("pageerror", lambda e: bad.append(str(e))); g.add_init_script("window.__hold=1;window.__watts=900")
        g.goto("http://127.0.0.1:%d/" % srv.server_port, wait_until="commit"); g.wait_for_selector("#splash", timeout=60000); check("title", g.inner_text("#splash h1") == "GPX Ride World" and g.title() == "GPX Ride World"); g.screenshot(path=out + "/x-title.png")
        g.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('splash').hidden", timeout=180000); draw = "()=>{for(let i=0;i<20;i++)rideWorld.place(.05);rideWorld.render()}"
        g.click("#s-close"); g.click("#lb"); g.wait_for_timeout(400); check("empty board", "first place is free" in g.inner_text("#board")); g.keyboard.press("Escape"); check("board closes", not g.is_visible("#board"))
        g.click("[data-p=numbers].pre"); g.fill("#s-name", "Ann"); g.press("#s-name", "Tab"); g.fill("#s-link", "https://ride.example.ts.net/r/TESTGROUP2"); g.click("#s-join"); g.click("#s-tb"); g.wait_for_function("JSON.parse(App.state()).ready", timeout=30000); g.click("#s-close")
        # a short road in place of the lookout climb, so a whole lap takes a minute and a half
        key = g.input_value("#pick"); g.evaluate("k=>App.route(JSON.stringify({key:k,name:'Champlain Lookout climb',y:Array(241).fill(100),vmax:Array(241).fill(30),d:0}))", key); g.click("[data-p=start]"); g.wait_for_function("JSON.parse(App.state()).d>20", timeout=30000); g.evaluate(draw)
        g.click("#kp"); g.wait_for_timeout(12000); g.click("#kp")
        g.click("#shot"); g.evaluate("rideWorld.app.photo('front','Half way',true)"); g.evaluate("rideWorld.app.photo('road','Highest point: 342 m',true)"); check("told", "Photo taken" in g.inner_text("#tell"))
        g.wait_for_function("JSON.parse(App.state()).ask", timeout=150000); g.wait_for_function("document.getElementById('ask').innerText.includes('with your pauses')&&document.getElementById('ask').innerText.includes('You are 1st on the leaderboard')", timeout=15000); g.screenshot(path=out + "/x-ask.png"); s = state(g); check("lap", s["board"]["top"][0]["name"] == "Ann" and s["board"]["top"][0]["w"] > 600 and s["last"]["secs"] - s["last"]["moving"] >= 11 and s["board"]["top"][0]["secs"] == s["last"]["secs"] and not g.is_visible("#lb"), (s["last"], s["board"]))
        g.click("[data-p=done]"); g.wait_for_selector("text=Photos (3)"); g.click("text=Photos (3)"); g.wait_for_function("[...document.querySelectorAll('#photos img')].length===3&&[...document.querySelectorAll('#photos img')].every(i=>i.naturalWidth>600)"); g.screenshot(path=out + "/x-photos.png")
        for i in range(3):
            with g.expect_download() as d: g.click("#photos .g button >> nth=%d" % i)
            d.value.save_as(out + "/x-photo%d.jpg" % i)
        check("photo name", d.value.suggested_filename.startswith("GPX Ride World Champlain") and d.value.suggested_filename.endswith(" 3.jpg"), d.value.suggested_filename); g.click("#photos header button"); g.wait_for_function("!document.getElementById('photos')")
        import urllib.request
        for i, (name, secs) in enumerate((("Bob <i>", 70), ("Eve", 95), ("Dan", 110))): urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:18094/board/TESTGROUP2", json.dumps({"id": "b%07d" % i, "name": name, "key": key, "secs": secs + 12, "len": 1200, "w": 200, "at": 1.79e9}).encode()))
        g.click("#s-close"); g.click("#lb"); g.wait_for_function("document.querySelectorAll('#board tbody tr').length===4", timeout=10000); check("order and text only", g.inner_text("#board tbody tr >> nth=0").startswith("1\tBob <i>"), g.inner_text("#board")); check("yours marked", "Ann" in g.inner_text("#board .me")); g.evaluate(draw); g.screenshot(path=out + "/x-board.png")
        for w, h in ((412, 915), (915, 412)): g.set_viewport_size({"width": w, "height": h}); g.wait_for_timeout(500); g.evaluate(draw); g.screenshot(path=out + "/x-phone%d.png" % w); check("board fits", g.evaluate("(()=>{const r=document.getElementById('board').getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()"))
        gs.kill(); g.keyboard.press("Escape"); g.click("#lb"); g.wait_for_function("document.getElementById('board').innerText.includes('Your own best laps')", timeout=15000); check("without the Pi", g.locator("#board tbody tr").count() == 1)
        check("no page errors", not bad, bad); b.close()
finally: gs.kill()
print("Title, photos and leaderboard: %d checks passed" % n)
