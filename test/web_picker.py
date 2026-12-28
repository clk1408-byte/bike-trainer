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
    g.click("#s-worlds"); check("opens from the setup page", g.is_visible("#worlds") and not g.is_visible("#setup")); k = cards(g); check("every world", len(k) == 12 and k[0] == "parkway" and k[-1] == "athens", k)
    check("every picture", g.evaluate(pictures)); check("own power first", "Yours, 140 W" in g.inner_text("#w-power"), g.inner_text("#w-power")); t = card(g, "moraine"); check("figures", "90.9 km" in t and "1203 m" in t and " h " in t, t)
    if out: g.screenshot(path=out + "/picker-laptop.png")
    g.click('#w-power [data-v="100"]'); slow = card(g, "moraine"); g.click('#w-power [data-v="250"]'); check("more power, less time", slow != card(g, "moraine"), slow)
    g.click('#w-sort [data-v="time"]'); check("shortest first", cards(g)[0] == "velodrome", cards(g)); g.click('#w-sort [data-v="climb"]'); check("flattest first", cards(g)[0] == "velodrome" and cards(g)[-2] == "bolivia-up", cards(g))
    g.click('#worlds .card[data-k="athens"]'); check("the stadium says it is for running", g.is_visible("#worlds") and "running" in g.inner_text("#w-note"))
    g.keyboard.press("Escape"); check("Escape closes it", not g.is_visible("#worlds")); g.evaluate("document.querySelector('#keys [data-p=numbers]').click()"); g.click("#s-worlds")
    g.click('#worlds .card[data-k="champlain"]' if g.evaluate("rideWorld.app.key()") != "champlain" else '#worlds .card[data-k="parkway"]'); want = g.evaluate("document.getElementById('pick').value")
    check("closes on a choice", not g.is_visible("#worlds")); g.wait_for_function("k=>rideWorld.app.key().startsWith(k)&&document.getElementById('msg').hidden", arg=want, timeout=180000); check("and that ride opens", True)
    g.evaluate("document.querySelector('#keys [data-p=numbers]').click()"); g.click("#s-worlds"); g.click("#w-back"); check("Back returns to setup", g.is_visible("#setup") and not g.is_visible("#worlds")); check("no page errors", not g.bad, g.bad); g.context.close()
    g = open_(APP, PHONE, 390, 844); g.wait_for_selector("#worlds", state="visible", timeout=30000); check("phone: opens from Choose a route", len(cards(g)) == 12); check("phone: pictures", g.evaluate(pictures)); check("phone: fits", g.evaluate("document.getElementById('worlds').scrollWidth") <= 390)
    if out: g.screenshot(path=out + "/picker-phone.png")
    g.click("#w-back"); check("phone: Back goes home", g.evaluate("__pressed") == ["numbers"]); g.wait_for_timeout(700); check("phone: stays closed", not g.is_visible("#worlds"))
    g.evaluate("()=>{__a.choose=2;__a.run=true}"); g.wait_for_selector("#worlds", state="visible", timeout=30000); check("running: no velodrome, own pace", "velodrome" not in cards(g) and "your pace" in card(g, "parkway") and not g.is_visible("#w-power"), cards(g))
    g.evaluate("__a.riding=true"); g.wait_for_selector("#worlds", state="hidden", timeout=30000); check("closes when a ride starts", True); check("no page errors on the phone", not g.bad, g.bad); g.context.close()
    # a browser with no Bluetooth
    NO = "window.__hold=1;window.__popup=1;Object.defineProperty(navigator,'bluetooth',{value:undefined});Object.defineProperty(navigator,'userAgent',{get:()=>'%s'})"
    for ua, want, not_ in (("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15", "Opera", "Bluefy"),
                           ("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1", "Bluefy", "Opera"),
                           ("Mozilla/5.0 (Android 14; Mobile; rv:126.0) Gecko/126.0 Firefox/126.0", "Google Chrome", "Edge")):
        g = open_(WEB + "#join=abc", NO % ua, 390, 844); check("pop-up", g.is_visible("#nobt")); t = g.inner_text("#nobt"); check("right advice", want in t and not_ not in t, t)
        if out: g.screenshot(path=out + "/popup.png")
        g.click("#nobt button.main"); g.wait_for_timeout(300); check("link copied or shown", g.inner_text("#nobt button.main") == "Copied" or g.input_value("#nobt input").startswith(WEB))
        g.click("#nobt button:not(.main)"); g.wait_for_selector("#nobt", state="detached", timeout=10000); check("look around", g.is_visible("#setup")); check("no page errors", not g.bad, g.bad); g.context.close()
    b.close()
print("World picker and browser pop-up: %d checks passed" % n)
