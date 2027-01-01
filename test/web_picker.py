"""The world picker (laptop and phone) and the pop-up for a browser that can't reach a trainer. Needs playwright."""
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); n = 0; out = sys.argv[1] if len(sys.argv) > 1 and os.path.isdir(sys.argv[1]) else None
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
def serve(d):
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + d)); threading.Thread(target=srv.serve_forever, daemon=True).start(); return "http://127.0.0.1:%d/" % srv.server_port
def check(what, ok, more=""):
    global n
    assert ok, "%s %s" % (what, more)
    n += 1
WEB, APP = serve("/../docs"), serve("/../android/assets/world")
PHONE = """window.__hold=1;window.__a={riding:false,ready:true,run:false,pals:[],choose:1,me:{kg:75,bike:8.165,ftp:200}};window.__pressed=[];
window.App=new Proxy({},{get:(_,k)=>k==='before'?undefined:k==='state'?()=>JSON.stringify(window.__a):k==='saved'?()=>0:k==='press'?w=>__pressed.push(w):()=>{}})"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    def open_(url, init, w=1100, h=800):
        c = b.new_context(viewport={"width": w, "height": h}); c.add_init_script(init); g = c.new_page(); g.bad = []; g.on("pageerror", lambda e: g.bad.append(str(e))); g.on("response", lambda r: g.bad.append(r.url) if r.status == 404 else None); g.goto(url)
        g.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden", timeout=180000); return g
    cards = lambda g: g.eval_on_selector_all("#worlds .card", "a=>a.map(c=>c.dataset.k)")
    pictures = "Promise.all([...document.querySelectorAll('#worlds img')].map(i=>{i.loading='eager';return i.decode().then(()=>i.naturalWidth>300)})).then(a=>a.every(Boolean))"
    card = lambda g, k: g.inner_text('#worlds .card[data-k="%s"]' % k)
    g = open_(WEB, "window.__hold=1")
    check("no pop-up in the tests' browser", g.locator("#nobt").count() == 0); check("not open by itself", not g.is_visible("#worlds"))
    g.click("#s-worlds"); check("opens from the setup page", g.is_visible("#worlds") and not g.is_visible("#setup")); k = cards(g); check("every world but the running track", len(k) == 15 and k[0] == "dubai" and "athens" not in k, k)
    check("every picture", g.evaluate(pictures)); check("no power buttons", g.locator("#w-power").count() == 0); check("times from FTP, and says how to fit them", "FTP of 200 W" in g.inner_text("#w-note") and "Set your own" in g.inner_text("#w-note"), g.inner_text("#w-note")); t = card(g, "moraine"); check("figures", "90.9 km" in t and "1203 m" in t and " h " in t, t)
    if out: g.screenshot(path=out + "/picker-laptop.png")
    g.click("#w-back"); slow = t; g.click("#s-set"); g.fill("#s-w", "320"); g.locator("#s-w").blur(); g.click("#s-back2"); g.click("#s-worlds"); check("more FTP, less time", slow != card(g, "moraine") and "FTP of 320 W" in g.inner_text("#w-note") and "Set your own" not in g.inner_text("#w-note"), slow)
    g.click('#w-sort [data-v="time"]'); check("shortest first", cards(g)[0] == "velodrome", cards(g)); g.click('#w-sort [data-v="climb"]'); check("flattest first", cards(g)[0] == "velodrome" and cards(g)[-1] == "bolivia-up", cards(g))
    g.keyboard.press("Escape"); check("Escape closes it", not g.is_visible("#worlds")); g.evaluate("document.querySelector('#keys [data-p=numbers]').click()"); g.click("#s-worlds")
    g.click('#worlds .card[data-k="champlain"]' if g.evaluate("rideWorld.app.key()") != "champlain" else '#worlds .card[data-k="parkway"]'); want = g.evaluate("document.getElementById('pick').value")
    check("closes on a choice", not g.is_visible("#worlds")); g.wait_for_function("k=>rideWorld.app.key().startsWith(k)&&document.getElementById('msg').hidden", arg=want, timeout=180000); check("and that ride opens", True)
    g.evaluate("document.querySelector('#keys [data-p=numbers]').click()"); g.click("#s-worlds"); g.click("#w-back"); check("Back returns to setup", g.is_visible("#setup") and not g.is_visible("#worlds"))
    g.click("#s-close"); check("no ride list on the road view", not g.is_visible("#pick")); g.evaluate("document.querySelector('#keys [data-p=numbers]').click()")
    g.evaluate("document.getElementById('pick').add(new Option('My own loop','own'))"); g.click("#s-worlds"); check("a route of your own is in the picker", cards(g)[-1] == "own" and "My own loop" in card(g, "own"), cards(g)); g.click("#w-back"); check("no page errors", not g.bad, g.bad); g.context.close()
    g = open_(APP, PHONE, 390, 844); g.wait_for_selector("#worlds", state="visible", timeout=30000); check("phone: opens from Choose a route", len(cards(g)) == 15 and "athens" not in cards(g)); check("phone: pictures", g.evaluate(pictures)); check("phone: fits", g.evaluate("document.getElementById('worlds').scrollWidth") <= 390)
    if out: g.screenshot(path=out + "/picker-phone.png")
    g.click("#w-back"); check("phone: Back goes home", g.evaluate("__pressed") == ["numbers"]); g.wait_for_timeout(700); check("phone: stays closed", not g.is_visible("#worlds"))
    g.evaluate("()=>{__a.choose=2;__a.run=true}"); g.wait_for_selector("#worlds", state="visible", timeout=30000); check("running: no velodrome, own pace", "velodrome" not in cards(g) and "your pace" not in card(g, "parkway") and "comfortable 5 km of 35:00" in g.inner_text("#w-note"), cards(g))
    srcs = g.eval_on_selector_all("#worlds img", "a=>a.map(i=>i.getAttribute('src'))"); check("running: a runner in the pictures", sorted(s for s in srcs if s.startswith("pic-run-")) == sorted("pic-run-%s.jpg" % k for k in ("amsterdam", "bolivia", "bolivia-up", "frank-kenny", "parkway", "tremblant", "villeneuve")), srcs); check("running: the pictures load", g.evaluate(pictures))
    for v in ("time", "climb", "level"): g.click('#w-sort [data-v="%s"]' % v); check("running: the track is first, sorted by " + v, cards(g)[0] == "athens" and len(cards(g)) == 15, cards(g))
    g.evaluate("__a.riding=true"); g.wait_for_selector("#worlds", state="hidden", timeout=30000); check("closes when a ride starts", True); check("no page errors on the phone", not g.bad, g.bad); g.context.close()
    # no world is loaded, drawn or heard until one is chosen (__defer: as outside the tests)
    def fresh(url, init, w, h):
        c = b.new_context(viewport={"width": w, "height": h}); c.add_init_script(init); g = c.new_page(); g.bad = []; g.got = []; g.on("pageerror", lambda e: g.bad.append(str(e))); g.on("request", lambda r: g.got.append(r.url.split("/")[-1])); g.goto(url); g.wait_for_function("window.worlds&&document.getElementById('msg').hidden", timeout=60000); g.wait_for_timeout(1500); return g
    state = lambda g: __import__("json").loads(g.evaluate("App.state()"))
    rides = lambda g: sorted({u for u in g.got if u.endswith((".json", ".bin")) and u not in ("manifest.json", "build.json")})
    none = lambda g: not rides(g) and g.evaluate("!rideWorld.R")
    # while the page is still opening it says nothing about building a road: a plain dark screen, then the picker
    c = b.new_context(viewport={"width": 390, "height": 844}); c.add_init_script(PHONE + ";window.__defer=1"); g = c.new_page(); g.route("**/three.min.js", lambda r: None); g.goto(APP, wait_until="commit"); g.wait_for_selector("#msg", state="attached"); g.wait_for_timeout(500)
    check("phone: nothing about a road while opening", g.inner_text("body").find("Building") < 0 and g.evaluate("(m=>!m.hidden&&!m.textContent&&m.offsetHeight>=800&&document.elementFromPoint(195,780)===m)(document.getElementById('msg'))")); c.close()
    loaded = lambda g, k: g.wait_for_function("k=>rideWorld.R&&rideWorld.app.key().startsWith(k)&&document.getElementById('msg').hidden", arg=k, timeout=180000)
    only = lambda g, k: all(u.startswith(k) for u in rides(g))
    g = fresh(APP, PHONE + ";window.__defer=1", 390, 844); check("phone: picker with no world behind it", g.is_visible("#worlds") and none(g), rides(g))
    g.click('#worlds .card[data-k="parkway"]'); loaded(g, "parkway"); check("phone: only the chosen world loads", only(g, "parkway"), rides(g))
    g.mouse.click(5, 5); g.evaluate("rideWorld.render()"); g.evaluate("()=>{__a.choose=2}"); g.wait_for_selector("#worlds", state="visible", timeout=30000); g.wait_for_timeout(600); check("phone: the picker stops the world's sound", g.evaluate("worlds.sounds.every(a=>a.state!=='running')"))
    check("phone: no page errors", not g.bad, g.bad); g.context.close()
    g = fresh(WEB, "window.__hold=1;window.__defer=1", 1100, 800); check("laptop: opens with no world", g.is_visible("#setup") and none(g), rides(g))
    g.click("#s-worlds"); g.wait_for_timeout(1000); check("laptop: none while choosing", none(g), rides(g)); g.click('#worlds .card[data-k="parkway"]'); loaded(g, "parkway"); check("laptop: only the chosen world loads", only(g, "parkway"), rides(g))
    check("laptop: no page errors", not g.bad, g.bad); g.context.close()
    g = fresh(WEB, "window.__hold=1;window.__defer=1", 1100, 800); check("no way to an empty road", not g.is_visible("#s-close")); g.keyboard.press("Escape"); g.wait_for_timeout(1000); check("and Escape loads nothing", g.is_visible("#setup") and none(g), rides(g)); g.context.close()
    # Try it: a world to choose first, then a practice ride on it; Back and Home lead to the current pages
    g = fresh(WEB, "window.__hold=1;window.__defer=1", 1100, 800); riding = "JSON.parse(App.state()).riding"
    g.click("#s-worlds"); g.click("#w-try"); g.wait_for_selector("#worlds", state="visible"); check("try it: asks which world", none(g), rides(g)); g.click("#w-back"); check("try it: Back from the picker is the home page", g.is_visible("#s-worlds") and not state(g)["demo"])
    g.click("#s-worlds"); g.click("#w-try"); g.click('#worlds .card[data-k="parkway"]'); loaded(g, "parkway"); g.wait_for_function(riding, timeout=90000); check("try it: rides the chosen world", only(g, "parkway") and state(g)["demo"], rides(g))
    g.click("#kw", force=True); g.wait_for_selector("#worlds", state="visible"); check("try it: Back offers the worlds again", not state(g)["riding"])
    g.click('#worlds [aria-current="true"]'); g.wait_for_function(riding, timeout=60000); check("try it: the same world again", True)
    g.wait_for_selector("#keys button.go[data-p=numbers]", state="visible"); g.click("#keys button.go[data-p=numbers]", force=True); g.wait_for_selector("#setup", state="visible"); check("try it: Home ends it, on the full home page", g.is_visible("#s-worlds") and g.is_visible("#s-work") and not g.is_visible("#s-now") and not state(g)["demo"])
    g.click("#s-close"); g.wait_for_selector("#keys button.pre[data-p=worlds]", state="visible"); g.click("#keys button.pre[data-p=worlds]", force=True); check("before a ride: Back offers the worlds", g.is_visible("#worlds"))
    check("no page errors after it", not g.bad, g.bad); g.context.close()
    g = fresh(APP, PHONE + ";window.__defer=1;__a.choose=0;__a.key='parkway'", 390, 844); loaded(g, "parkway"); check("an unfinished ride still opens its world", not g.is_visible("#worlds") and only(g, "parkway"), rides(g)); g.context.close()
    # a browser with no Bluetooth
    NO = "window.__hold=1;window.__popup=1;Object.defineProperty(navigator,'bluetooth',{value:undefined});Object.defineProperty(navigator,'userAgent',{get:()=>'%s'})"
    for ua, want, not_ in (("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15", "Microsoft Edge", "Bluefy"),
                           ("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1", "Bluefy", "Edge"),
                           ("Mozilla/5.0 (Android 14; Mobile; rv:126.0) Gecko/126.0 Firefox/126.0", "Google Chrome", "Edge")):
        g = open_(WEB + "#join=abc", NO % ua, 390, 844); check("pop-up", g.is_visible("#nobt")); t = g.inner_text("#nobt"); check("right advice", want in t and not_ not in t, t)
        if out: g.screenshot(path=out + "/popup.png")
        g.click("#nobt button.main"); g.wait_for_timeout(300); check("link copied or shown", g.inner_text("#nobt button.main") == "Copied" or g.input_value("#nobt input").startswith(WEB))
        g.click("#nobt button:not(.main)"); g.wait_for_selector("#nobt", state="detached", timeout=10000); check("look around", g.is_visible("#setup")); check("no page errors", not g.bad, g.bad); g.context.close()
    b.close()
print("World picker and browser pop-up: %d checks passed" % n)
