"""A new version comes while the page is open: is it opened by itself when nobody is busy, and NEVER when somebody is?
Chrome looks for a new version when it likes, up to minutes after opening, so the moment is chosen here: with nobody busy, with a name being typed, in the middle of a ride.
test/web_update.py OLD_DOCS NEW_DOCS       NEW_DOCS = "same": the old one with a mark, as the next version will be.
A page up to app 1.58 can't tell the helper whether somebody rides, so it is never opened again; its next opening brings the new version."""
import functools, hashlib, http.server, os, re, shutil, sys, tempfile, threading, time
from playwright.sync_api import sync_playwright
OLD, NEW = sys.argv[1:3]; KNOWS = "'renewed'" in open(OLD + "/index.html", encoding="utf-8").read(); D = tempfile.mkdtemp() + "/docs"; bad = 0; n = 0
def say(ok, what, more=""):
    global bad, n; n += 1; bad += not ok; print("  %s %s %s" % ("ok   " if ok else "WRONG", what, more), flush=True)
def serve(src, mark):
    shutil.rmtree(D, ignore_errors=True); shutil.copytree(src, D); f = D + "/index.html"; s = open(f, encoding="utf-8").read(); h = hashlib.sha256(s.encode()).hexdigest()[:12]; s += "<script>window.VER='%s'</script>" % mark
    open(f, "w", encoding="utf-8").write(s); w = open(D + "/sw.js", encoding="utf-8").read(); assert w.count(h) == 1; open(D + "/sw.js", "w", encoding="utf-8").write(w.replace(h, hashlib.sha256(s.encode()).hexdigest()[:12]))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
    def end_headers(s): s.send_header("Cache-Control", "max-age=600"); super().end_headers()
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=D)); threading.Thread(target=srv.serve_forever, daemon=True).start(); U = "http://127.0.0.1:%d/" % srv.server_port
LOOK = "navigator.serviceWorker.getRegistration().then(r=>{r.update()})"; READY = "window.worlds&&document.getElementById('msg').hidden"  # no world loads until one is chosen
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for case in ("untouched", "Setup, name typed", "in a ride"):
        serve(OLD, "one"); c = b.new_context(viewport={"width": 900, "height": 412}); err = []; nxt = lambda: serve(OLD if NEW == "same" else NEW, "two")
        c.add_init_script("Object.defineProperty(navigator,'bluetooth',{value:{getAvailability:async()=>true}})")   # a browser that can reach a trainer: no pop-up over the page
        c.add_init_script("if(!localStorage['gpxride.state'])localStorage['gpxride.state']=JSON.stringify({pick:'champlain'})")
        g = c.new_page(); g.goto(U, timeout=120000); g.wait_for_function(READY, timeout=240000); g.wait_for_function("navigator.serviceWorker.controller", timeout=90000); g.wait_for_timeout(4000); g.close()
        if case == "untouched": nxt()
        g = c.new_page(); g.on("pageerror", lambda e: err.append(str(e)[:120])); opened = [0]; g.on("domcontentloaded", lambda *a: opened.__setitem__(0, opened[0] + 1)); t0 = time.time(); g.goto(U, timeout=120000)
        if case == "untouched":
            end = time.time() + 40; looked = False
            while time.time() < end and opened[0] < 2:
                g.wait_for_timeout(500)
                if not looked and time.time() > end - 25: # Chrome may look much later than this; here it looks now
                    looked = True
                    try: g.evaluate(LOOK)
                    except Exception: pass
            g.wait_for_timeout(8000)
        else:
            g.wait_for_function(READY, timeout=120000)
            if "name" in case: (g.click("#s-set"), g.fill("#s-name", "Ann Test"), g.click("#s-back2"))
            else: g.evaluate("document.querySelector('#s-worlds').click();document.querySelector('#w-try').click();document.querySelector('#worlds [aria-current=true]').click()"); g.wait_for_function("JSON.parse(App.state()).moving", timeout=30000)
            if "name" in case: g.click("#s-up"); g.wait_for_function("document.getElementById('s-upt').textContent.includes('newest')", timeout=30000); say(not g.is_visible("#s-new"), case + ": nothing newer, and Check for updates says so")
            nxt(); d0 = g.evaluate("JSON.parse(App.state()).d"); g.evaluate(LOOK); g.wait_for_timeout(20000)
        g.wait_for_function(READY, timeout=120000); g.wait_for_timeout(2000); v = g.evaluate("window.VER"); more = "(opened %d times, version %s)" % (opened[0], v)
        got = g.evaluate("navigator.serviceWorker.getRegistration().then(r=>caches.open('world-files')).then(c=>c.keys()).then(l=>l.filter(q=>q.url.includes('index.html')).length)")
        if case == "untouched": say((opened[0], v) == ((2, "two") if KNOWS else (1, "one")), case + (": opens by itself, once" if KNOWS else ": an old page stays as it is"), more)
        elif "name" in case: say(opened[0] == 1 and g.input_value("#s-name") == "Ann Test", case + ": left alone, the name stays", more); say(g.is_visible("#s-nb"), case + ": the Update button is there")
        else:
            s = g.evaluate("(()=>{const s=JSON.parse(App.state());return[s.moving,s.d]})()"); say(opened[0] == 1 and s[0] and s[1] > d0, "in a ride: it goes on", more + " %.0f to %.0f m" % (d0, s[1] or 0)); say(not g.is_visible("#s-nb"), "in a ride: no Update button")
        if opened[0] == 1: # the next opening must bring it
            g.evaluate("window.onbeforeunload=null"); g.on("dialog", lambda d: d.accept()); by = "name" in case and KNOWS
            if by: g.evaluate("window.__old=1"); g.click("#s-nb"); g.wait_for_function("!window.__old", timeout=60000)
            else: g.goto(U, timeout=120000)
            g.wait_for_function(READY, timeout=120000); say(g.evaluate("window.VER") == "two", "    %s brings the new version" % ("Update now" if by else "the next opening"))
        if err: say(False, "errors", err)
        c.close()
    b.close()
print("New version: %d checks, %d wrong" % (n, bad)); sys.exit(bool(bad))
