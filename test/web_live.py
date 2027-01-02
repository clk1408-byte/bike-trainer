"""Open roads on the laptop page, with the real Worker (live/worker.js) run here by wrangler: riders see each other with no group,
nothing is shared before they were told, start together, hide me, the count on the home page, and a ride that is untouched when it is off.
Needs playwright, and Node with npx (wrangler is fetched; or set WRANGLER=/path/to/wrangler)."""
import functools, http.server, json, os, re, shutil, signal, subprocess, sys, tempfile, threading, time, urllib.request
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"; n = 0
BLE = re.search(r'BLE = """(.*?)"""', open(here + "/web_page.py").read(), re.S).group(1).replace("\\n", "\n").replace("%%", "%")
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
PORT = 18787; COUNT = "http://127.0.0.1:%d/online" % PORT; WS = "ws://127.0.0.1:%d/live" % PORT
def worker(*extra):
    state = tempfile.mkdtemp()
    w = subprocess.Popen(([os.environ["WRANGLER"]] if os.environ.get("WRANGLER") else ["npx", "--yes", "wrangler@4"]) + ["dev", "--port", str(PORT), "--ip", "127.0.0.1", "--persist-to", state, *extra], cwd=here + "/../live", stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    for _ in range(240):
        try: online(); return w
        except OSError: time.sleep(.5)
    stop(w); raise SystemExit("the Worker did not start")
def stop(w): os.killpg(w.pid, signal.SIGTERM); w.wait()
local = urllib.request.build_opener(urllib.request.ProxyHandler({}))
def online(): return json.load(local.open(COUNT, timeout=3))["online"]
state = lambda g: json.loads(g.evaluate("App.state()"))
def until(g, js, t=90000):
    try: g.wait_for_function("(a=>%s)(JSON.parse(App.state()))" % js, timeout=t)
    except Exception: raise AssertionError("never %s: %s" % (js, {k: v for k, v in state(g).items() if k in ("riding", "d", "v", "message", "pals", "group", "together", "count", "tell", "ghost")})) from None
PAGE_CLOCK = "window.Worker=function(){throw Error('the page keeps the time')}"   # as in web_together.py
def hook(method, q="", body=None):
    try:
        with local.open(urllib.request.Request("http://127.0.0.1:%d/strava-hook%s" % (PORT, q), body, method=method), timeout=5) as r: return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e: return e.code, None
def strava_notices():
    """Strava's notices come to the Worker, which passes those about an athlete on to the real ride server."""
    T = tempfile.mkdtemp(); os.makedirs(T + "/c"); os.makedirs(T + "/s"); json.dump({"id": "1", "secret": "s3cret" * 5, "group": "G"}, open(T + "/c/strava", "w"))
    json.dump({"k": {"access": "a", "refresh": "r", "expires": 0, "athlete": "42"}}, open(T + "/s/strava.json", "w"))
    sys.path.insert(0, here + "/../server"); import ride_strava
    pi = subprocess.Popen([sys.executable, here + "/../server/ride_server.py", "18788"], stdout=subprocess.PIPE, env=dict(os.environ, CREDENTIALS_DIRECTORY=T + "/c", STATE_DIRECTORY=T + "/s", STRAVA_SITE="http://127.0.0.1:1"))
    pi.stdout.readline(); w = worker("--var", "HOOK:http://127.0.0.1:18788/strava-hook", "--var", "LIVE:off")
    try:
        q = "?hub.mode=subscribe&hub.challenge=abc&hub.verify_token="
        check("Strava's proof is passed on, riding off or not", hook("GET", q + ride_strava.hook_token("s3cret" * 5)) == (200, {"hub.challenge": "abc"}))
        check("a wrong proof is refused", hook("GET", q + "guess")[0] == 403)
        gone = {"object_type": "athlete", "updates": {"authorized": "false"}, "owner_id": 42}
        check("news of activities is dropped", hook("POST", body=json.dumps(dict(gone, object_type="activity")).encode()) == (200, {}) and not os.path.exists(T + "/s/notices.json"))
        check("a notice reaches the ride server", hook("POST", body=json.dumps(gone).encode()) == (200, {}) and json.load(open(T + "/s/notices.json")) == ["42"])
        check("nonsense is refused", hook("POST", body=b"{")[0] == 400)
        pi.kill(); pi.wait(); check("ride server off: Strava is told to try again", hook("POST", body=json.dumps(gone).encode())[0] == 502)
    finally: pi.kill(); stop(w)

strava_notices()
w = worker()
try:
    if shutil.which("javac"):   # the phone's own WebSocket, against the same Worker
        classes = tempfile.mkdtemp(); subprocess.run(["javac", "-encoding", "UTF-8", "-d", classes, here + "/../android/src/ca/clk/biketrainer/LiveSocket.java", here + "/live/LiveTest.java"], check=True, capture_output=True)
        check("the phone's socket", "ok" in subprocess.run(["java", "-cp", classes, "ca.clk.biketrainer.LiveTest", WS], check=True, capture_output=True, text=True, timeout=60).stdout)
        time.sleep(13)   # its riders are gone
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-proxy-server"]); bad = []
        def rider(name, query="", watts=0, choose=True):
            c = b.new_context(viewport={"width": 1280, "height": 720}); c.add_init_script("try{if(!localStorage['biketrainer.settings'])localStorage['biketrainer.settings']='{\"mine\":true}'}catch(e){}"); c.add_init_script(BLE.replace("%s", '"tacx"', 1)); c.add_init_script("window.__hold=1;window.__watts=%d;window.__live='%s'" % (watts, WS)); c.add_init_script(PAGE_CLOCK)
            g = c.new_page(); g.on("pageerror", lambda e: bad.append(str(e))); g.goto("http://127.0.0.1:%d/%s" % (srv.server_port, query)); g.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden", timeout=180000)
            g.click("#s-set"); g.fill("#s-name", name); g.press("#s-name", "Tab"); g.click("#s-back2")
            if choose:
                g.click("#s-tb"); g.wait_for_function("JSON.parse(App.state()).ready", timeout=60000); g.click("#s-close")
                g.eval_on_selector("#pick", "(s,k)=>{s.value=k;s.dispatchEvent(new Event('change'))}", "parkway"); g.wait_for_function("document.getElementById('msg').hidden&&rideWorld.app.key().startsWith('parkway')", timeout=180000); g.wait_for_timeout(500); g.evaluate("rideWorld.seek(3000)")
            return g
        eye = rider("Eye", choose=False); eye.click("#s-set"); check("home page: the group is gone", eye.is_visible("#s-open") and not eye.is_visible("#s-grp")); eye.click("#s-back2"); check("nobody on, nothing said", not eye.is_visible("#s-online") and online() == 0)
        ann, bob = rider("Ann", "?ghost"), rider("Bob")
        for g in (ann, bob): g.click("[data-p=start]")
        for g in (ann, bob): until(g, "a.tell===true", 20000)
        ann.wait_for_timeout(3000); check("nothing is shared before the rider is told", online() == 0, online()); ann.screenshot(path=out + "/l-told.png")
        for g in (ann, bob): g.click("#tellme [data-p=seen]")
        until(ann, "a.pals&&a.pals.length===1&&a.pals[0].name==='Bob'"); until(bob, "a.pals&&a.pals[0]&&a.pals[0].name==='Ann'"); check("two are counted", online() == 2, online())
        check("no watts leave a rider", state(bob)["pals"][0]["w"] in (0, 1))
        until(ann, "a.together===true"); until(bob, "a.together===true"); ann.screenshot(path=out + "/l-waiting.png"); ann.click("#meet button")
        until(bob, "a.count>0&&a.count<=10"); until(ann, "a.count>0"); bob.wait_for_selector("#meet b:visible"); bob.screenshot(path=out + "/l-count.png"); until(bob, "a.count===0", 20000); until(bob, "a.count===undefined", 20000)
        ann.evaluate("window.__watts=200"); bob.evaluate("window.__watts=200"); until(ann, "a.d>20&&a.pals[0]&&a.pals[0].riding"); until(bob, "a.d>20&&a.pals[0]&&a.pals[0].riding&&a.pals[0].w===1")
        check("once rolling, no start button", "together" not in state(ann))
        # Silvio comes to one of them and both see him; he is in nobody's list
        until(ann, "a.ghost&&a.ghost.state>0", 120000); until(bob, "a.ghost&&a.ghost.state>0", 20000); check("still only Ann in the list", [x["name"] for x in state(bob)["pals"]] == ["Ann"])
        eye.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); eye.wait_for_function("(e=>!e.hidden&&e.textContent==='Athletes online: 2')(document.getElementById('s-online'))", timeout=90000); eye.screenshot(path=out + "/l-home.png")
        # hidden: gone from the other's road, still counted
        bob.evaluate("App.press('unseen')"); until(ann, "a.pals.length===0", 30000); until(bob, "!a.pals||a.pals.length===0", 10000); bob.wait_for_timeout(2000); check("still counted", online() == 2, online())
        bob.evaluate("App.press('seen')"); until(ann, "a.pals.length===1", 30000)
        bob.click("[data-p=finish]"); until(ann, "a.pals.length===0", 30000); check("finished riders leave the count", online() == 1, online())
        # the live part goes away: the ride carries on
        stop(w); d = state(ann)["d"]; ann.wait_for_timeout(8000); s = state(ann); check("rides on", s["riding"] and s["d"] > d + 10, (d, s["d"])); check("and nothing is said", not s.get("group") and not s.get("pals"), s)
        # and switched off from the Cloudflare side
        w = worker("--var", "LIVE:off"); ann.wait_for_timeout(35000); s = state(ann); check("switched off", s["riding"] and not s.get("pals") and "dots" not in s and online() == 0, s)
        check("no page errors", not bad, bad[:3]); b.close()
finally: stop(w)
print("Open roads: %d checks passed" % n)
