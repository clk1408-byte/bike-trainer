"""The laptop page as Cloudflare sends it: docs/ is served by wrangler, so docs/_headers applies, and the browser sees it under
its real name, gpxrideworld.com. Nothing the page needs may be refused by those headers: the made-up Bluetooth trainer, a
ride's files, the sound clock, saving a ride, the Pi, open roads, Strava sign-in, the music, the move from the old address
and the offline helper. Then the open-roads Worker's limits. Needs playwright, and Node with npx (or set WRANGLER)."""
import json, os, re, signal, subprocess, sys, tempfile, time, urllib.error, urllib.parse, urllib.request
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"; n = 0
BLE = re.search(r'BLE = """(.*?)"""', open(here + "/web_page.py").read(), re.S).group(1).replace("\\n", "\n").replace("%%", "%")
SITE, OLD, PI = "https://gpxrideworld.com", "https://clk1408-byte.github.io", "https://homepi.tail8d2acd.ts.net:8443"
PORT, LIVEPORT = 18788, 18789
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
local = urllib.request.build_opener(urllib.request.ProxyHandler({}))
def start(cwd, port, *args):
    w = subprocess.Popen(([os.environ["WRANGLER"]] if os.environ.get("WRANGLER") else ["npx", "--yes", "wrangler@4"]) + ["dev", "--port", str(port), "--ip", "127.0.0.1", "--persist-to", tempfile.mkdtemp(), *args], cwd=cwd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    for _ in range(240):
        try: local.open("http://127.0.0.1:%d/" % port, timeout=3); return w
        except OSError: time.sleep(.5)
    stop(w); raise SystemExit("wrangler did not start")
def stop(w): os.killpg(w.pid, signal.SIGTERM); w.wait()
def get(url, **head):
    try:
        with local.open(urllib.request.Request(url, headers=head), timeout=30) as r: return r.status, r.headers, r.read()
    except urllib.error.HTTPError as e: return e.code, e.headers, b""

site = start(here + "/..", PORT, "--assets", "docs", "--compatibility-date", "2026-12-01")
live = None
try:
    base = "http://127.0.0.1:%d" % PORT
    for path in ("/", "/about", "/move", "/sw.js", "/champlain.json", "/pic-champlain.jpg", "/moved.json"):
        s, h, _ = get(base + path)
        check("security headers on " + path, s == 200 and "frame-ancestors 'none'" in (h["Content-Security-Policy"] or "") and h["X-Content-Type-Options"] == "nosniff" and h["Referrer-Policy"] == "no-referrer", (s, dict(h)))
        cache = h["Cache-Control"] or ""
        if path.startswith("/pic-"): check("pictures are kept a day", cache == "public, max-age=86400", cache)
        elif path == "/moved.json": check("the move's sign is never kept", cache == "no-store" and h["Access-Control-Allow-Origin"] == OLD, dict(h))
        else: check("asked again every time: " + path, "max-age=0" in cache and "must-revalidate" in cache, cache)

    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-proxy-server", "--autoplay-policy=no-user-gesture-required",
            "--host-resolver-rules=MAP gpxrideworld.com ~NOTFOUND, MAP *.gpxrideworld.com ~NOTFOUND"])   # the real site is never asked: everything comes from here
        errors, refused, asked, sockets, signed = [], [], [], [], []
        def serve(route):   # the real names, answered by wrangler with its own headers
            u = urllib.parse.urlsplit(route.request.url); path = u.path.replace("/bike-trainer/docs", "") or "/"
            s, h, body = get(base + path + ("?" + u.query if u.query else ""))
            if s in (301, 307, 308): return route.fulfill(status=s, headers={"Location": (SITE if u.netloc != "clk1408-byte.github.io" else OLD + "/bike-trainer/docs") + h["Location"]})
            head = {k: v for k, v in h.items() if k.lower() not in ("content-length", "content-encoding", "transfer-encoding", "connection")}
            if u.netloc == "clk1408-byte.github.io": head = {"Content-Type": h["Content-Type"]}   # GitHub Pages has none of these
            route.fulfill(status=s, headers=head, body=body)
        def pi(route):
            asked.append(route.request.url)
            body = route.request.post_data or ""
            if '"connect"' in body: signed.append(1)
            answer = {"connected": bool(signed), "client": "123", "name": "Kay"} if "/strava" in route.request.url else {"courses": [], "boards": {}, "riders": []}
            route.fulfill(status=200, body=json.dumps(answer), content_type="application/json", headers={"Access-Control-Allow-Origin": "*"})
        def strava(route):
            q = dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(route.request.url).query)); asked.append("strava " + q["redirect_uri"])
            back = q["redirect_uri"] + "?" + urllib.parse.urlencode({"state": q["state"], "code": "abc", "scope": "read,activity:write"})
            route.fulfill(status=200, content_type="text/html", body="<script>location.replace(%s)</script>" % json.dumps(back))   # a 302 here would be followed to the real site
        def roads(ws):
            sockets.append(ws.url)
            ws.on_message(lambda m: ws.send(json.dumps({"riders": [{"id": "abcdef0123", "name": "Bo", "kit": "grey", "key": json.loads(m).get("key", ""), "d": 3010, "v": 5, "lap": 0, "w": 1, "riding": True, "age": 0}], "dots": []} if "key" in m else {})))
        def context(**kw):
            c = b.new_context(viewport={"width": 1280, "height": 720}, accept_downloads=True, **kw)
            c.add_init_script("window.__hold=1;document.addEventListener('securitypolicyviolation',e=>console.error('REFUSED '+e.violatedDirective+' '+e.blockedURI))")
            c.on("console", lambda m: refused.append(m.text) if "REFUSED" in m.text or "Content Security Policy" in m.text or "Permissions policy" in m.text else None)
            return c
        def routed():
            c = context(service_workers="block"); c.add_init_script(BLE.replace("%s", '"tacx"', 1))
            c.route("**/*", lambda r: r.abort()); c.route(SITE + "/**", serve); c.route(OLD + "/**", serve); c.route(PI + "/**", pi)
            c.route("https://www.strava.com/**", strava); c.route("https://live.gpxrideworld.com/**", lambda r: r.fulfill(status=200, body='{"online":3}', content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}))
            c.route_web_socket("wss://live.gpxrideworld.com/live", roads)
            return c
        state = lambda g: json.loads(g.evaluate("App.state()"))
        def until(g, js, what, t=180):   # asked from outside: Playwright's wait_for_function needs eval, which the page may not use
            end = time.time() + t
            while time.time() < end:
                try:
                    if g.evaluate(js): return
                except Exception: pass   # the page is on its way to another address
                g.wait_for_timeout(250)
            raise AssertionError("%s: %s %s %s" % (what, state(g), refused[:5], errors[:5]))

        c = routed(); g = c.new_page(); g.on("pageerror", lambda e: errors.append(str(e)))
        g.goto(SITE + "/"); until(g, "window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden", "the page starts")
        until(g, "(e=>e&&!e.hidden&&e.textContent==='Athletes online: 3')(document.getElementById('s-online'))", "athletes online")
        g.click("#s-tb"); until(g, "JSON.parse(App.state()).ready", "Bluetooth trainer connects"); g.click("#s-hb"); until(g, "JSON.parse(App.state()).hr===131", "heart strap"); g.click("#s-close")
        g.eval_on_selector("#pick", "(s,k)=>{s.value=k;s.dispatchEvent(new Event('change'))}", "champlain"); until(g, "document.getElementById('msg').hidden&&rideWorld.app.key().startsWith('champlain')", "a ride's files arrive")
        g.click("[data-p=start]"); g.click("#you-go")   # a first ride asks about the rider
        until(g, "JSON.parse(App.state()).tell===true", "says who can see you"); g.click("#tellme [data-p=seen]")
        until(g, "(s=>s.d>12&&s.pals&&s.pals.length===1)(JSON.parse(App.state()))", "rides, with another rider on the road")
        check("open roads socket allowed", sockets == ["wss://live.gpxrideworld.com/live"], sockets)
        g.evaluate("()=>{for(let i=0;i<10;i++)rideWorld.place(.05);rideWorld.render()}"); g.screenshot(path=out + "/headers-ride.png")
        until(g, "JSON.parse(App.state()).time>12", "long enough"); g.click("[data-p=finish]"); g.wait_for_selector("#s-rides button")
        with g.expect_download() as d: g.click("#s-rides button")
        check("a ride can be saved as a file", d.value.suggested_filename.endswith(".fit"))
        check("the Pi is reached", any(u.startswith(PI + "/trainer") for u in asked), asked)
        check("the boards answer", g.evaluate("fetch('%s/world',{method:'POST',body:'{}',headers:{'Content-Type':'text/plain'}}).then(r=>r.ok)" % PI))
        g.evaluate("fetch('central-park-music.json').then(r=>r.json())")
        g.click("#s-sc"); g.click("#rq-yes")   # the ride record is asked about first
        until(g, "location.search===''&&document.getElementById('s-sv')&&document.getElementById('s-sv').textContent==='Connected'", "Strava sign-in there and back")
        check("Strava is told the new address", "strava " + SITE + "/" in asked and any(u.startswith(PI + "/strava") for u in asked), asked)
        g.close()
        # the move: the old address opens the new one and hands everything over, which needs the two windows to talk
        g = c.new_page(); g.on("pageerror", lambda e: errors.append(str(e))); g.goto(OLD + "/bike-trainer/docs/"); g.wait_for_selector("#s-move", timeout=180000)
        g.wait_for_selector("#opening", state="detached")
        with g.expect_popup() as w: g.click("#s-move button.main")
        w.value.wait_for_selector("#go:not([hidden])", timeout=60000)
        until(g, "document.querySelector('#s-move').innerText.includes('are at gpxrideworld.com')", "the move ends"); check("moved from the old address", True)
        c.close()

        # the offline helper, which sends its own requests under the same rules (127.0.0.1 counts as secure)
        c = context(); g = c.new_page(); g.on("pageerror", lambda e: errors.append(str(e)))
        g.goto(base + "/"); until(g, "!!(window.rideWorld&&rideWorld.R&&navigator.serviceWorker.controller)", "offline helper starts")
        g.eval_on_selector("#pick", "(s,k)=>{s.value=k;s.dispatchEvent(new Event('change'))}", "parkway"); until(g, "caches.open('world-files').then(c=>c.match(new URL('set-parkway',location.href))).then(Boolean)", "a ride is kept")
        c.set_offline(True); g.reload(); until(g, "!!(window.rideWorld&&rideWorld.R)", "opens without internet"); check("offline", True); c.close()
        check("nothing was refused", not refused, refused[:8]); check("no page errors", not errors, errors[:5]); b.close()

    # open roads: one address may ask only so often, and a socket that hurries is closed
    live = start(here + "/../live", LIVEPORT)
    count = "http://127.0.0.1:%d/online" % LIVEPORT
    codes = [get(count, **{"CF-Connecting-IP": "203.0.113.7"})[0] for _ in range(150)]
    check("asking is limited", codes[:100] == [200] * 100 and 429 in codes, (codes.count(200), codes.count(429)))
    check("nor passed on to the Pi", get("http://127.0.0.1:%d/strava-hook" % LIVEPORT, **{"CF-Connecting-IP": "203.0.113.7"})[0] == 429)
    check("another address is not held up", get(count, **{"CF-Connecting-IP": "203.0.113.8"})[0] == 200)
    js = """
const url = 'ws://127.0.0.1:%d/live', wait = ms => new Promise(k => setTimeout(k, ms));
const rider = JSON.stringify({ id: 'abcdef012345', name: 'A', kit: 'grey', key: 'champlain', d: 1, v: 1, lap: 0, w: 0, riding: true });
async function run(message, times, gap) {
  const w = new WebSocket(url); let closed = 0, got = 0; w.onclose = e => closed = e.code; w.onmessage = () => got++;
  await new Promise((ok, no) => { w.onopen = ok; w.onerror = no; });
  for (let i = 0; i < times && !closed; i++) { w.send(message); await wait(gap); }
  await wait(500); const r = [closed, got]; w.close(); return r;
}
console.log(JSON.stringify([await run(rider, 100, 5), await run('{"here":true}', 100, 5), await run(rider, 40, 1000)]));
process.exit(0);""" % LIVEPORT
    flood, here_flood, normal = json.loads(subprocess.run(["node", "--input-type=module", "-e", js], capture_output=True, text=True, timeout=120, check=True).stdout)
    check("a flood is cut off", flood[0] == 1008 and flood[1] <= 31, flood)
    check("a flood of 'here' too", here_flood[0] == 1008, here_flood)
    check("once a second rides on", normal == [0, 40], normal)
finally:
    stop(site)
    if live: stop(live)
print("Headers and limits: %d checks passed" % n)
