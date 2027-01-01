"""The laptop page keeps the app and the rides that were opened: what is fetched again after an update, and what opens without internet. Needs playwright."""
import collections, functools, http.server, json, os, re, shutil, sys, tempfile, threading, hashlib
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); D = tempfile.mkdtemp() + "/site"; shutil.copytree(here + "/../docs", D); got = collections.Counter(); up = True; n = 0
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
    def do_GET(s):
        if not up: s.close_connection = True; s.connection.close(); return
        f = s.path.split("?")[0].lstrip("/") or "index.html"; super().do_GET(); got[f] += s.code == 200 and not s.path.startswith("/favicon")
    def send_response(s, code, *a): s.code = code; super().send_response(code, *a)
    def copyfile(s, a, b):
        try: super().copyfile(a, b)
        except (BrokenPipeError, ConnectionResetError): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=D)); threading.Thread(target=srv.serve_forever, daemon=True).start(); URL = "http://127.0.0.1:%d/" % srv.server_port
def check(what, ok, more=""):
    global n; n += 1; assert ok, "%s %s" % (what, more)
def change(f):
    """a new version on the server in which one file differs"""
    p = D + "/" + f; b = open(p, "rb").read(); old = hashlib.sha256(b).hexdigest()[:12]; b = b.replace(b'"name":"', b'"name":"New ', 1) if f.endswith(".json") else b + b"\n<!-- new -->"; open(p, "wb").write(b)
    s = open(D + "/sw.js").read(); assert s.count(old) == 1, f; open(D + "/sw.js", "w").write(s.replace(old, hashlib.sha256(b).hexdigest()[:12]))
rides = lambda: sorted(f for f, k in got.items() if k and re.search(r"champlain|frank|tremblant", f) and not f.startswith("pic-"))   # the picker's pictures belong to the app, not to a ride
sets = lambda k: [k + e for e in ("-map.json", "-scan.bin", ".json")]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    c = b.new_context(viewport={"width": 700, "height": 420}); c.add_init_script("window.__hold=1;window.__stay=1"); g = c.new_page(); bad = []; g.on("pageerror", lambda e: bad.append(str(e)))
    ready = lambda: g.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden", timeout=180000)
    kept = lambda k: g.wait_for_function("async k=>{const c=await caches.open('world-files');for(const q of await c.keys())if(q.url.endsWith('set-'+k))return 1}", arg=k, timeout=60000)
    def pick(k): g.click("#s-close") if g.is_visible("#s-close") else None; g.evaluate("k=>{const q=document.getElementById('pick');q.value=k;q.dispatchEvent(new Event('change'))}", k); g.wait_for_timeout(300); g.wait_for_function("k=>document.getElementById('msg').hidden&&rideWorld.app.key().startsWith(k)", arg=k, timeout=180000); return g.evaluate("rideWorld.R.name")
    def update(): # what the browser does by itself now and then
        g.evaluate("""async()=>{const r=await navigator.serviceWorker.getRegistration(),t=Date.now();const was=navigator.serviceWorker.controller;await r.update();while((r.installing||r.waiting||navigator.serviceWorker.controller===was)&&Date.now()-t<30000)await new Promise(k=>setTimeout(k,100))}""")
    g.goto(URL); ready(); kept("champlain"); check("only the first ride is fetched", rides() == sets("champlain"), rides())
    got.clear(); g.reload(); ready(); check("nothing twice", not rides() and not got["three.min.js"] and not got["index.html"], got)
    pick("frank-kenny"); kept("frank-kenny"); check("a chosen ride is fetched once", rides() == sets("frank-kenny") and max(got[f] for f in rides()) == 1, got)
    got.clear(); pick("champlain"); pick("frank-kenny"); check("and then stays", not rides(), got)
    # one ride changes on the server
    change("champlain.json"); update(); g.reload(); ready(); check("the other ride is not fetched again", not [f for f in rides() if "frank" in f or "trembl" in f], got); check("nor the app", not got["three.min.js"], got)
    name = pick("champlain"); check("the changed ride is new, and only its changed file came", name.startswith("New ") and [f for f in rides()] == ["champlain.json"], (name, got))
    # the app changes, the rides do not
    got.clear(); change("index.html"); update(); g.reload(); ready(); check("only the app", not rides() and got["index.html"] >= 1 and g.evaluate("fetch('./').then(r=>r.text()).then(t=>t.includes('<!-- new -->'))"), got)
    # another ride changes, and then the internet is gone before it was fetched
    pick("champlain"); change("frank-kenny.json"); update(); up = False; got.clear(); g.reload(); ready(); check("opens without internet", g.evaluate("rideWorld.R.name").startswith("New "))
    check("a ride kept earlier opens, from its old files", pick("frank-kenny") == "Frank Kenny Road", g.evaluate("rideWorld.R.name"))
    g.evaluate("k=>{const q=document.getElementById('pick');q.value=k;q.dispatchEvent(new Event('change'))}", "tremblant"); g.wait_for_selector("text=could not be loaded", timeout=30000); check("a ride never opened says so", True)
    up = True; g.wait_for_timeout(300); check("and opens once there is internet", "Tremblant" in pick("tremblant")); c.close()
    # Death Road down and up share their files: opening one is enough to have it without internet, and the other then only fetches its own small file
    c = b.new_context(viewport={"width": 700, "height": 420}); c.add_init_script("window.__hold=1;window.__stay=1"); g = c.new_page(); g.goto(URL); ready(); g.wait_for_function("navigator.serviceWorker.controller", timeout=60000); got.clear(); pick("bolivia-up"); kept("bolivia-up"); check("the ride up fetches the shared files once", got["bolivia-scan.bin"] == 1 and got["bolivia-map.json"] == 1, got)
    up = False; g.reload(); ready(); check("the ride up opens without internet", pick("bolivia-up") == "Death Road, uphill", g.evaluate("rideWorld.R.name")); up = True; got.clear(); pick("bolivia"); check("the ride down then fetches nothing big", not got["bolivia-scan.bin"], got); c.close()
    # someone coming from 1.30, whose helper kept everything in one store per version
    c = b.new_context(viewport={"width": 700, "height": 420}); c.add_init_script("window.__hold=1;window.__stay=1"); g = c.new_page(); new = open(D + "/sw.js").read(); files = ["./"] + re.findall(r'"([\w./-]+)": "[0-9a-f]{12}"', new); files.remove("index.html"); files = sorted(set(files))
    open(D + "/sw.js", "w").write("const V='ride-0123',F=%s;self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>e.respondWith(caches.open(V).then(c=>c.match(e.request)).then(r=>r||fetch(e.request))))" % json.dumps(files))
    g.goto(URL); ready(); g.wait_for_function("caches.has('ride-0123')", timeout=30000); g.wait_for_function("navigator.serviceWorker.controller", timeout=60000); open(D + "/sw.js", "w").write(new); got.clear(); update(); g.reload(); ready(); pick("tremblant"); check("nothing is fetched twice after 1.30", not rides() and not got["three.min.js"], got); check("the old store is gone", g.evaluate("caches.keys()") == ["world-files"])
    c.close()
    # a new version opens by itself, once: from a page that knows how, and from an older page that does not. Not when somebody is already using the page
    def index(f): s = open(D + "/index.html", encoding="utf-8").read(); h = hashlib.sha256(s.encode()).hexdigest()[:12]; s = f(s); open(D + "/index.html", "w", encoding="utf-8").write(s); w = open(D + "/sw.js").read(); assert w.count(h) == 1; open(D + "/sw.js", "w").write(w.replace(h, hashlib.sha256(s.encode()).hexdigest()[:12]))
    old = lambda s: s + "<!-- v1 -->"; older = lambda s: re.sub(r"ask\(\); document", "document", s.replace("if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener", "if (0) navigator.serviceWorker.addEventListener")) + "<!-- v1 -->" # like 1.58: does not ask, does not open again
    for how, was in (("waiting", old), ("touched", old), ("riding", old), ("riding, older page", older), ("waiting, older page", older)):
        keepit = open(D + "/index.html", encoding="utf-8").read(); index(was); c = b.new_context(viewport={"width": 700, "height": 420}); c.add_init_script("window.__hold=1;{const p=ServiceWorkerContainer.prototype,r=p.register;p.register=function(...a){return r.apply(this,a).then(x=>new Promise(f=>setTimeout(()=>f(x),%d)))}}" % (9000 if how == "waiting" else 0)); g = c.new_page(); g.goto(URL); ready(); g.wait_for_function("navigator.serviceWorker.controller", timeout=60000) # waiting: also when the helper answers late, as on a slow computer
        if "older" not in how and how != "riding": g.goto("about:blank"); index(lambda s: keepit + "<!-- v2 -->") # the new version comes when the page is opened, without help from this test
        opened = [0]; g.on("domcontentloaded", lambda *a: opened.__setitem__(0, opened[0] + 1)); v2 = "[...document.childNodes,...document.body.childNodes].some(n=>n.nodeType===8&&n.data===' v2 ')"
        if how in ("waiting", "touched"): g.goto(URL)
        if how == "waiting":
            try: g.wait_for_function(v2, timeout=60000)
            except Exception: print("  waiting:", opened, g.evaluate("navigator.serviceWorker.getRegistration().then(async r=>JSON.stringify({c:navigator.serviceWorker.controller&&navigator.serviceWorker.controller.state,i:r.installing&&r.installing.state,w:r.waiting&&r.waiting.state,ready:!!(window.rideWorld&&rideWorld.R),renewed:sessionStorage.getItem('renewed'),hidden:document.hidden,box:!document.getElementById('s-new').hidden,keys:(await(await caches.open('world-files')).keys()).filter(q=>q.url.includes('index.html')).length}))"), dict(got), flush=True); raise
            ready(); g.wait_for_timeout(5000); check("a page that nobody uses opens the new version by itself, once", opened[0] == 2, opened)
        elif how == "touched": g.evaluate("dispatchEvent(new Event('pointerdown'))"); g.wait_for_timeout(12000); check("somebody who is using the page is not interrupted", opened[0] == 1, opened)
        else:
            if "riding" in how: g.evaluate("document.querySelector('#s-worlds').click();document.querySelector('#w-try').click();document.querySelector('#worlds [aria-current=true]').click()"); g.wait_for_timeout(3000)
            index(lambda s: keepit + "<!-- v2 -->"); g.evaluate("""async()=>{const r=await navigator.serviceWorker.getRegistration(),w=navigator.serviceWorker.controller,t=Date.now();await r.update();while(navigator.serviceWorker.controller===w&&Date.now()-t<30000)await new Promise(f=>setTimeout(f,200))}"""); g.wait_for_timeout(4000)
            check("%s: the page stays when a new version comes" % how, opened[0] == 0 and not g.evaluate(v2) and g.evaluate("navigator.serviceWorker.controller.state") == "activated", opened)
        c.close(); index(lambda s: keepit)
    # no 3D: a plain sentence
    c = b.new_context(viewport={"width": 700, "height": 420}, service_workers="block"); c.add_init_script("HTMLCanvasElement.prototype.getContext=(f=>function(k,...a){return /webgl/.test(k)?null:f.call(this,k,...a)})(HTMLCanvasElement.prototype.getContext)"); g = c.new_page(); g.goto(URL); g.wait_for_selector("text=can't draw 3D", timeout=30000); check("says that there is no 3D", True); c.close()
    # a ride that never comes: after a while a word and a button
    c = b.new_context(viewport={"width": 700, "height": 420}, service_workers="block"); c.add_init_script("window.__hold=1;{const f=setTimeout;window.setTimeout=(g,t,...a)=>f(g,t===45000?3000:t,...a)}"); g = c.new_page(); g.goto(URL); ready(); c.route("**/tremblant-scan.bin", lambda r: None); g.evaluate("()=>{const q=document.getElementById('pick');q.value='tremblant';q.dispatchEvent(new Event('change'))}"); g.wait_for_selector("text=Try again", timeout=30000); check("offers to try again", "taking very long" in g.inner_text("#msg")); c.close()
    check("no page errors", not bad, bad); b.close()
print("Laptop without internet: %d checks passed" % n)
