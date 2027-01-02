"""The move to gpxrideworld.com: the old address hands its rides and settings to the new one. Both are served here from docs/
under their real names. Also: the offline helper on a host that redirects *.html, as Cloudflare does. Needs playwright."""
import functools, http.server, json, mimetypes, os, sys, threading, time, urllib.parse
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); DOCS = here + "/../docs"; out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"
OLD, NEW = "https://clk1408-byte.github.io", "https://gpxrideworld.com"
n = 0
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
live = [False]
def serve(route):
    u = urllib.parse.urlsplit(route.request.url); old = u.netloc == urllib.parse.urlsplit(OLD).netloc
    if not old and not live[0]:   # today: the domain only forwards
        return route.fulfill(status=200, body="forwards", content_type="text/html")
    f = u.path[len("/bike-trainer/docs/"):] if old else u.path[1:]; f = f or "index.html"
    if not os.path.isfile(os.path.join(DOCS, f)): return route.fulfill(status=404, body="")
    head = {"Content-Type": mimetypes.guess_type(f)[0] or "application/octet-stream"}
    if f == "moved.json":   # what docs/_headers asks Cloudflare for
        rule = ""
        for l in open(DOCS + "/_headers").read().splitlines():
            if not l.startswith(" "): rule = l
            elif rule in ("/*", "/moved.json"): head.update([l.strip().split(": ", 1)])
    route.fulfill(status=200, body=open(os.path.join(DOCS, f), "rb").read(), headers=head)

SEED = """async () => {
 localStorage['biketrainer.settings'] = JSON.stringify({ id: 'oldid', worldId: 'w1', rider: 'r1', name: 'Kay', ftp: 251, kg: 81 });
 localStorage['biketrainer.laps'] = JSON.stringify({ champlain: [{ at: 1, secs: 100, kmh: 30 }] });
 localStorage['gpxride.route'] = JSON.stringify({ name: 'Mine' });
 localStorage['other.thing'] = 'stays';
 const open = (name, make) => new Promise(ok => { const q = indexedDB.open(name, 1); q.onupgradeneeded = () => make(q.result); q.onsuccess = () => ok(q.result); });
 const a = await open('biketrainer', d => { d.createObjectStore('rides', { keyPath: 'start' }); d.createObjectStore('active', { autoIncrement: true }); });
 const t = a.transaction('rides', 'readwrite'); for (const s of [1000, 2000]) t.objectStore('rides').put({ start: s, name: 'Ride ' + s, samples: Array.from({ length: 20000 }, (_, i) => [s + i * 1000, 200, 90, 30, i, 140, 0, i, null]), photos: [{ blob: new Blob(['jpeg' + s], { type: 'image/jpeg' }), text: 'p' }] });
 await new Promise(ok => t.oncomplete = ok); a.close();
 const b = await open('rides', d => d.createObjectStore('packs')); const u = b.transaction('packs', 'readwrite'); u.objectStore('packs').put({ pack: 1, name: 'Home', route: { pts: [] } }, 'Home'); await new Promise(ok => u.oncomplete = ok); b.close();
}"""
HAVE = """async () => {
 const open = name => new Promise(ok => { const q = indexedDB.open(name); q.onsuccess = () => ok(q.result); });
 const all = async (base, s) => { const d = await open(base), q = d.transaction(s).objectStore(s).getAll(); await new Promise(ok => q.transaction.oncomplete = ok); d.close(); return q.result; };
 const rides = await all('biketrainer', 'rides');
 return { rides: rides.map(r => r.start), samples: rides.map(r => r.samples.length), photo: rides.length && await rides[0].photos[0].blob.text(), packs: (await all('rides', 'packs')).map(p => p.name),
   cfg: JSON.parse(localStorage['biketrainer.settings']), laps: JSON.parse(localStorage['biketrainer.laps'] || '{}'), state: localStorage['gpxride.state'], other: localStorage['other.thing'] || null };
}"""

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=os.environ.get("CHROME") or None, args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    cx = br.new_context(viewport={"width": 1280, "height": 800}, service_workers="block")
    cx.add_init_script("window.__hold=1")
    cx.route("**/*", lambda r: r.abort()); cx.route(OLD + "/**", serve); cx.route(NEW + "/**", serve)
    g = cx.new_page(); errors = []; g.on("pageerror", lambda e: errors.append(str(e)))
    at = OLD + "/bike-trainer/docs/"
    g.goto(at); g.wait_for_selector("#s-worlds")
    time.sleep(1); check("quiet until the new address is live", g.locator("#s-move").count() == 0)
    g.evaluate(SEED)
    live[0] = True; g.reload(); g.wait_for_selector("#s-move"); g.wait_for_selector("#opening", state="detached"); g.screenshot(path=out + "/move-offer.png")
    # the new address already has a visit of its own, with a better lap
    fresh = cx.new_page(); fresh.goto(NEW + "/"); fresh.wait_for_selector("#s-old")
    fresh.evaluate("localStorage['biketrainer.laps'] = JSON.stringify({ champlain: [{ at: 2, secs: 90, kmh: 33 }] })"); fresh.close()
    with g.expect_popup() as w: g.click("#s-move button.main")
    m = w.value; m.on("pageerror", lambda e: errors.append(str(e))); m.wait_for_selector("#go:not([hidden])")
    check("says what arrived", "2 saved rides" in m.inner_text("#said"), m.inner_text("#said"))
    g.wait_for_function("document.querySelector('#s-move').innerText.includes('are at gpxrideworld.com')")
    got = m.evaluate(HAVE)
    check("rides", got["rides"] == [1000, 2000] and got["samples"] == [20000, 20000] and got["photo"] == "jpeg1000", got)
    check("imported routes", got["packs"] == ["Home"], got)
    c = got["cfg"]; check("settings: the old ones count", (c["id"], c["worldId"], c["rider"], c["name"], c["ftp"], c["kg"]) == ("oldid", "w1", "r1", "Kay", 251, 81), c)
    check("laps of both", [l["at"] for l in got["laps"]["champlain"]] == [2, 1], got["laps"])
    check("world choice and imported route", got["state"] == g.evaluate("localStorage['gpxride.state']") and '"Mine"' in m.evaluate("localStorage['gpxride.route']"), got); check("nothing else is taken", got["other"] is None)
    check("nothing is removed at the old address", g.evaluate(HAVE)["rides"] == [1000, 2000])
    m.click("#go"); m.wait_for_selector("#s-worlds"); check("the app there has them", m.input_value("#s-name") == "Kay" and "Ride 2000" in m.inner_text("#s-rides")); check("no way-back line once moved", m.locator("#s-old").count() == 0)
    # again, after a change on each side: the new settings stay, a new ride comes over
    m.click("#s-set"); m.fill("#s-name", "New name"); m.press("#s-name", "Tab"); m.click("#s-back2")
    g.evaluate("""async () => { const d = await new Promise(ok => { const q = indexedDB.open('biketrainer'); q.onsuccess = () => ok(q.result); }); const t = d.transaction('rides', 'readwrite'); t.objectStore('rides').put({ start: 3000, name: 'Later', samples: Array.from({ length: 20 }, (_, i) => [3000 + i * 1000, 200, 90, 30, i, 140, 0, i, null]), photos: [] }); await new Promise(ok => t.oncomplete = ok); d.close(); }""")
    with g.expect_popup() as w: g.click("#s-move button.txt")
    w.value.wait_for_selector("#go:not([hidden])"); time.sleep(3); m.wait_for_selector("#s-worlds"); got = m.evaluate(HAVE)   # the open tab starts itself again
    check("again: the new ride", got["rides"] == [1000, 2000, 3000], got["rides"]); check("again: newer settings stay", got["cfg"]["name"] == "New name", got["cfg"])
    # someone else's window gets nothing and gives nothing
    alone = cx.new_page(); alone.goto(NEW + "/move.html"); alone.wait_for_selector("#go:not([hidden])"); check("opened by itself", "old address" in alone.inner_text("#said"))
    check("no page errors", not errors, errors)
    cx.close()

    # Cloudflare sends /index.html on to /: the offline helper must still install and serve the app without internet
    class Pretty(http.server.SimpleHTTPRequestHandler):
        def log_message(s, *a): pass
        def do_GET(s):
            path = s.path.split("?")[0]
            if path.endswith(".html"):
                s.send_response(308); s.send_header("Location", path[:-len("index.html")] if path.endswith("/index.html") else path[:-5]); s.end_headers(); return
            if not os.path.exists(DOCS + path) and os.path.isfile(DOCS + path + ".html"): s.path = path + ".html"
            super().do_GET()
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Pretty, directory=DOCS)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    cx = br.new_context(); cx.add_init_script("window.__hold=1"); g = cx.new_page(); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_selector("#s-worlds")
    g.wait_for_function("navigator.serviceWorker.controller", timeout=60000)
    cx.set_offline(True); g.reload(); g.wait_for_selector("#s-worlds"); check("opens without internet", "Choose a world" in g.inner_text("#s-worlds"))
    br.close()
print("web_move: %d checks passed" % n)
