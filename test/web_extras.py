"""The title, ride photos and the leaderboard on the laptop page, with a real group server. Needs playwright."""
import functools, http.server, json, os, re, shutil, subprocess, sys, tempfile, threading, urllib.request
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"
BLE = re.search(r'BLE = """(.*?)"""', open(here + "/web_page.py").read(), re.S).group(1).replace("\\n", "\n").replace("%%", "%")
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
state_dir = tempfile.mkdtemp(); server = tempfile.mkdtemp() + "/server"; shutil.copytree(here + "/../server", server)
# a copy of the server that knows the short test road
known = json.load(open(server + "/courses.json")); known.update({k: [1200, 30] for k in ("champlain", "champlain.2", "tremblant", "parkway", "athens", "velodrome", "a-new-ride.2")}); json.dump(known, open(server + "/courses.json", "w"))
gs = subprocess.Popen([sys.executable, server + "/ride_server.py", "18094"], stdout=subprocess.PIPE, env=dict(os.environ, STATE_DIRECTORY=state_dir)); gs.stdout.readline(); n = 0
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
state = lambda g: json.loads(g.evaluate("App.state()"))
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        c = b.new_context(viewport={"width": 1280, "height": 720}, accept_downloads=True); c.add_init_script("try{if(!localStorage['biketrainer.settings'])localStorage['biketrainer.settings']='{\"mine\":true}'}catch(e){}"); c.add_init_script(BLE.replace("%s", '"tacx"', 1)); c.add_init_script("window.__world='https://ride.example.ts.net/world'"); bad = []
        def pi(r):
            try: r.fulfill(response=r.fetch(url=r.request.url.replace("https://ride.example.ts.net", "http://127.0.0.1:18094")))
            except Exception: r.abort()
        c.route("https://ride.example.ts.net/**", pi)
        g = c.new_page(); g.on("pageerror", lambda e: bad.append(str(e))); g.add_init_script("window.__hold=1;window.__watts=650")
        g.goto("http://127.0.0.1:%d/" % srv.server_port, wait_until="commit"); g.wait_for_selector("#opening", timeout=60000); check("title", g.get_attribute("#opening img", "src") == "splash-name.webp" and g.title().startswith("GPX Ride World") and g.get_attribute("link[rel=canonical]", "href") == "https://gpxrideworld.com/"); g.screenshot(path=out + "/x-title.png")
        g.wait_for_function("window.rideWorld&&rideWorld.R&&!document.getElementById('opening')", timeout=180000); draw = "()=>{for(let i=0;i<20;i++)rideWorld.place(.05);rideWorld.render()}"
        g.click("#s-close"); g.click("#lb"); g.wait_for_function("document.getElementById('board').innerText.includes('first place is free')", timeout=10000)
        check("on by default, under a made-up name", re.search(r"Your laps show as Rider \d{3}\.", g.inner_text("#board")) and g.locator("#board .join").count() == 0, g.inner_text("#board")); g.screenshot(path=out + "/x-empty.png"); g.keyboard.press("Escape"); check("board closes", not g.is_visible("#board"))
        g.click("[data-p=numbers].pre"); g.click("#s-set"); g.fill("#s-name", "Ann"); g.press("#s-name", "Tab"); g.fill("#s-link", "https://ride.example.ts.net/r/TESTGROUP2"); g.click("#s-join"); g.click("#s-back2"); g.click("#s-tb"); g.wait_for_function("JSON.parse(App.state()).ready", timeout=30000); g.click("#s-close")
        # a short road in place of the lookout climb, so a whole lap takes a minute and a half
        key = g.evaluate("rideWorld.app.key()"); check("the course has a version", key == "champlain.2", key); g.evaluate("k=>App.route(JSON.stringify({key:k,name:'Champlain Lookout climb',y:Array(241).fill(100),vmax:Array(241).fill(30),d:0}))", key); g.click("[data-p=start]"); g.wait_for_function("JSON.parse(App.state()).d>20", timeout=30000); g.evaluate(draw)
        g.click("#kp"); g.wait_for_timeout(12000); g.click("#kp")
        # two others in the group: one on the old course, one on this one. Only the second is on the road with you
        post = lambda path, j: urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:18094" + path, json.dumps(j).encode())).read()
        for i, k in enumerate(("champlain", key)): post("/r/TESTGROUP2", {"id": "f%07d" % i, "name": "Old" if i == 0 else "New", "kit": "grey", "key": k, "d": state(g)["d"] + 40, "v": 5, "lap": 0, "w": 150, "riding": True})
        g.wait_for_function("JSON.parse(App.state()).pals.length===2", timeout=8000); g.wait_for_timeout(400); g.evaluate(draw); check("riders on another version of the course are not placed here", g.evaluate("[!!rideWorld.app.where('f0000000'),!!rideWorld.app.where('f0000001')]") == [False, True])
        g.click("#shot"); g.evaluate("rideWorld.app.photo('front','Half way',true)"); g.evaluate("rideWorld.app.photo('road','Highest point: 342 m',true)"); check("told", "Photo taken" in g.inner_text("#tell"))
        g.wait_for_function("JSON.parse(App.state()).ask", timeout=150000); g.wait_for_function("document.getElementById('ask').innerText.includes('with your pauses')&&document.getElementById('ask').innerText.includes('You are 1st on the leaderboard')", timeout=15000); g.screenshot(path=out + "/x-ask.png"); s = state(g); check("lap", s["board"]["top"][0]["name"] == "Ann" and s["board"]["top"][0]["w"] > 500 and s["last"]["secs"] - s["last"]["moving"] >= 11 and s["board"]["top"][0]["secs"] == s["last"]["secs"] and not g.is_visible("#lb"), (s["last"], s["board"]))
        g.wait_for_function("JSON.parse(localStorage.getItem('biketrainer.lapout')).list.length===0", timeout=15000); mine = g.evaluate("JSON.parse(localStorage.getItem('biketrainer.laplog')).list"); kept = [json.loads(x) for x in open(state_dir + "/laps.log")]
        check("lap summary", len(mine) == 1 and len(kept) == 1 and mine[0]["w"] == kept[0]["w"] == s["last"]["w"] and kept[0]["secs"] == s["last"]["secs"] and mine[0]["kg"] == 75 and mine[0]["app"].startswith("web ") and not {"hr", "kg", "bike"} & set(kept[0]), (mine, kept))
        g.click("[data-p=done]"); g.wait_for_selector("text=Photos (3)"); g.click("text=Photos (3)"); g.wait_for_function("[...document.querySelectorAll('#photos img')].length===3&&[...document.querySelectorAll('#photos img')].every(i=>i.naturalWidth>600)"); g.screenshot(path=out + "/x-photos.png")
        for i in range(3):
            with g.expect_download() as d: g.click("#photos .g button >> nth=%d" % i)
            d.value.save_as(out + "/x-photo%d.jpg" % i)
        check("photo name", d.value.suggested_filename.startswith("GPX Ride World Champlain") and d.value.suggested_filename.endswith(" 3.jpg"), d.value.suggested_filename); g.click("#photos header button"); g.wait_for_function("!document.getElementById('photos')")
        for i, (name, secs) in enumerate((("Bob <i>", 70), ("Eve", 95), ("Dan", 110))): post("/world", {"id": "%032x" % (i + 1), "name": name, "key": key, "secs": secs + 12, "len": 1200, "w": 200, "at": 1.79e9})
        g.click("#s-close"); g.click("#lb"); g.wait_for_function("document.querySelectorAll('#board tbody tr').length===4", timeout=10000); check("order and text only", g.inner_text("#board tbody tr >> nth=0").startswith("1\tBob <i>"), g.inner_text("#board")); check("yours marked", "Ann" in g.inner_text("#board .me")); g.evaluate(draw); g.screenshot(path=out + "/x-board.png")
        for w, h in ((412, 915), (915, 412)): g.set_viewport_size({"width": w, "height": h}); g.wait_for_timeout(500); g.evaluate(draw); g.screenshot(path=out + "/x-phone%d.png" % w); check("board fits", g.evaluate("(()=>{const r=document.getElementById('board').getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()"))
        for k, on in [(o, True) for o in g.evaluate("[...document.querySelectorAll('#pick option')].map(o=>o.value)")] + [("a-new-ride.2", True), ("own", False), ("pack-mine", False)]:
            g.evaluate("k=>App.board(k)", k); g.wait_for_function("k=>{const b=JSON.parse(App.state()).board;return b.key===k&&b.note!=='Loading…'}", arg=k, timeout=10000); check("shared leaderboard: " + k, bool(state(g)["board"].get("shared")) == on, state(g)["board"])
        rows = lambda: [x["name"] for x in json.loads(post("/world", {"key": key}))["top"]]
        check("on everybody's board", "Ann" in rows(), rows()); g.keyboard.press("Escape"); g.click("[data-p=numbers].pre"); g.click("#s-set"); g.uncheck("#s-world"); g.click("#s-back2")
        for i in range(50):
            if "Ann" not in rows(): break
            g.wait_for_timeout(200)
        check("turning it off takes you off", "Ann" not in rows(), rows()); g.click("#s-set"); g.check("#s-world"); g.click("#s-back2"); g.wait_for_timeout(1500); check("and back on, the saved lap returns", "Ann" in rows(), rows()); g.click("#s-close")
        gs.kill(); g.click("#lb"); g.wait_for_function("document.getElementById('board').innerText.includes('Your own best laps')", timeout=15000); check("without the Pi", g.locator("#board tbody tr").count() == 1)
        g.keyboard.press("Escape"); g.evaluate("(()=>{const s=JSON.parse(localStorage.getItem('biketrainer.settings'));s.world='no';localStorage.setItem('biketrainer.settings',JSON.stringify(s))})()")
        # a ride cut short on the old course: it can be saved, but not continued on the new line
        g.evaluate("""()=>new Promise((ok,no)=>{const q=indexedDB.open('biketrainer',1);q.onsuccess=()=>{const d=q.result,t=d.transaction(['rides','active'],'readwrite'),r=t.objectStore('rides').getAll();r.onsuccess=()=>{const a=t.objectStore('active'),x=r.result[0];a.clear();a.add({name:x.name,plan:x.plan||[0,0]});a.add(x.samples.slice(0,30));a.add({place:[5000,600,90000,0,0,1,'champlain']})};t.oncomplete=ok;t.onerror=no}})""")
        c.route("https://ride.example.ts.net/**", lambda r: r.abort()); g.set_viewport_size({"width": 1280, "height": 720}); g.reload(); g.wait_for_selector("#s-set", timeout=90000); g.click("#s-set"); check("turned off stays off", not g.is_checked("#s-world")); g.click("#s-back2"); g.wait_for_selector("text=cut short", timeout=90000); g.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden", timeout=180000)
        check("opens at the start of the new course", g.evaluate("rideWorld.st.d") == 0 and g.input_value("#pick") == "champlain", (g.evaluate("[rideWorld.st.d,rideWorld.app.key(),App.state()]"), g.input_value("#pick"))); g.click("#s-tb"); g.wait_for_function("JSON.parse(App.state()).ready", timeout=30000); g.click("#s-bc"); g.wait_for_selector("text=That route has changed", timeout=15000)
        check("no page errors", not bad, bad); b.close()
finally: gs.kill()
print("Title, photos and leaderboard: %d checks passed" % n)
