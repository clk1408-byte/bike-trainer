#!/usr/bin/env python3
"""Ride a draft in the browser with the laptop version of the app, or take pictures of it. The app's files are not changed.

  python preview.py drafts/NAME               opens http://127.0.0.1:8765 in your browser (Chrome or Edge can reach a trainer)
  python preview.py drafts/NAME --pictures    takes pictures along the route and checks the drawing limits (needs: pip install playwright)"""
import argparse, functools, glob, http.server, json, os, sys, threading, webbrowser
HERE = os.path.dirname(os.path.abspath(__file__)); DOCS = os.path.join(HERE, "..", "..", "docs")
SEASON = {12: "winter", 1: "winter", 2: "winter", 9: "autumn", 10: "autumn", 11: "autumn"}
LIMITS = {"triangles": 350000, "draw calls": 260, "MB held": 300}   # the project's own (test/web_limits.py)
LOADER = """<script>(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));while(!(window.rideWorld&&rideWorld.R))await w(300);
const s=await(await fetch('draft.json')).blob();const q=document.getElementById('season');if(q)q.value='%s';
await rideWorld.app.importPack(new File([s],'draft.json'));window.draftLoaded=1})();</script>"""

def serve(draft, season, port):
    pack = open(draft, "rb").read()
    page = open(os.path.join(DOCS, "index.html"), encoding="utf-8").read(); at = page.rindex("</body>"); page = (page[:at] + LOADER % season + page[at:]).encode()
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(s, *a): pass
        def send(s, b, t): s.send_response(200); s.send_header("Content-Type", t); s.send_header("Content-Length", str(len(b))); s.send_header("Cache-Control", "no-store"); s.end_headers(); s.wfile.write(b)
        def do_GET(s):
            p = s.path.split("?")[0]
            if p in ("/", "/index.html"): return s.send(page, "text/html; charset=utf-8")
            if p == "/draft.json": return s.send(pack, "application/json")
            if p == "/sw.js": return s.send_error(404)   # nothing is kept for offline use
            super().do_GET()
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(Q, directory=DOCS)); return srv

def pictures(folder, url, shots):
    from playwright.sync_api import sync_playwright
    os.makedirs(os.path.join(folder, "pictures"), exist_ok=True); out = []
    with sync_playwright() as p:
        k = {"args": ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]}
        if os.environ.get("CHROME"): b = p.chromium.launch(executable_path=os.environ["CHROME"], **k)
        else:
            try: b = p.chromium.launch(channel="chrome", **k)
            except Exception: b = p.chromium.launch(**k)
        g = b.new_page(viewport={"width": 1280, "height": 720}); bad = []; g.on("pageerror", lambda e: bad.append(str(e)))
        g.add_init_script("window.__hold=1"); g.goto(url); g.wait_for_function("window.draftLoaded", timeout=600000)
        g.evaluate("()=>{const s=document.getElementById('s-close');if(s)s.click()}"); g.wait_for_timeout(1500)
        length = g.evaluate("rideWorld.R.len")
        for i, f in enumerate(shots):
            d = f * length
            info = g.evaluate("d=>{const W=rideWorld;W.seek(d);for(let i=0;i<60;i++){W.app.step(.05);W.place(.05)}W.scan.flush&&W.scan.flush();for(let i=0;i<20;i++)W.place(.05);W.render();return W.info()}", d)
            g.wait_for_timeout(600); g.evaluate("()=>{rideWorld.place(.05);rideWorld.render()}")
            f_ = os.path.join(folder, "pictures", "%d-km%.1f.jpg" % (i + 1, d / 1000)); g.screenshot(path=f_, type="jpeg", quality=88)
            out.append({"picture": os.path.basename(f_), "km": round(d / 1000, 1), "triangles": info["triangles"], "draw calls": info["calls"]})
        b.close()
    return out, bad

def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); a.add_argument("folder"); a.add_argument("--pictures", action="store_true"); a.add_argument("--port", type=int, default=8765); a.add_argument("--at", help="where the pictures are taken, shares of the ride: 0.02,0.1"); a = a.parse_args()
    found = glob.glob(os.path.join(a.folder, "*-ride.json"))
    if not found: sys.exit("No *-ride.json in " + a.folder)
    month = json.load(open(os.path.join(a.folder, "scene.json"), encoding="utf-8"))["month"]
    srv = serve(found[0], SEASON.get(month, "summer"), 0 if a.pictures else a.port); url = "http://127.0.0.1:%d/" % srv.server_port
    if not a.pictures:
        print("Ride the draft at %s  (Ctrl+C ends)" % url); webbrowser.open(url)
        try: srv.serve_forever()
        except KeyboardInterrupt: return
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    shots, errors = pictures(a.folder, url, [float(x) for x in a.at.split(",")] if a.at else [.005, .04, .08, .12, .16, .5])
    over = ["%s: %d %s (limit %d)" % (s["picture"], s[k], k, v) for s in shots for k, v in LIMITS.items() if s.get(k, 0) > v]
    json.dump({"shots": shots, "over": over, "page_errors": errors}, open(os.path.join(a.folder, "pictures", "check.json"), "w"), indent=1)
    with open(os.path.join(a.folder, "report.md"), "a", encoding="utf-8") as f:
        f.write("\n## Drawing check\n\nAt %d places: at most %d triangles (limit %d) and %d draw calls (limit %d). %s %s\n" % (len(shots), max(s["triangles"] for s in shots), LIMITS["triangles"], max(s["draw calls"] for s in shots), LIMITS["draw calls"], "Over the limit: " + "; ".join(over) if over else "Within the limits.", "Page errors: " + "; ".join(errors[:3]) if errors else "No page errors."))
    for s in shots: print(s)
    print("over:", over or "nothing", "errors:", errors[:3] or "none"); srv.shutdown()

if __name__ == "__main__": main()
