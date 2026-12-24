"""Performance limits of every ride (Overseer's STATUS.md, 2026-12-24): triangles, draw calls, page memory and download, at places spread over the ride, and once more with 11 other riders in view.
test/web_limits.py [out folder, not used] [ride ...]   No graphics card is needed: these are counts, not speeds."""
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..") + "/"; DOCS = ROOT + "docs"
LIM = {"triangles": 350000, "calls": 260, "memory": 300, "download": 12}
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=DOCS)); threading.Thread(target=srv.serve_forever, daemon=True).start()
RIDES = sys.argv[2:] or sorted(f[:-5] for f in os.listdir(ROOT + "tools/rides") if f.endswith(".json"))
bad = []
with sync_playwright() as p:
    for ride in RIDES:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--js-flags=--expose-gc"])
        g = b.new_page(viewport={"width": 640, "height": 400}); err = []; g.on("pageerror", lambda e: err.append(str(e)[:200]))
        g.add_init_script("window.__hold=1;localStorage['biketrainer.settings']=JSON.stringify({key:'%s'});localStorage['gpxride.state']=JSON.stringify({pick:'%s'})" % (ride, ride)); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R", timeout=170000)
        c = g.context.new_cdp_session(g); L = g.evaluate("rideWorld.R.len"); top = {"triangles": 0, "calls": 0, "memory": 0}; where = {}
        N = int(os.environ.get("SPOTS", 14))
        for k in range(N):
            d = L * (k + .5) / N
            for riders in ((0, 11) if k % 4 == 1 else (0,)):
                r = g.evaluate("""([d,n])=>{rideWorld.seek(d);if(n&&rideWorld.group)rideWorld.group(n);for(let i=0;i<14;i++)rideWorld.place(.05);rideWorld.scan&&rideWorld.scan.flush();rideWorld.render();const i=rideWorld.info();return[i.triangles,i.calls]}""", [d, riders])
                for n, v in zip(("triangles", "calls"), r):
                    n += " with 11 riders" if riders else ""
                    if v > top.get(n, 0): top[n] = v; where[n] = round(d)
            g.evaluate("gc()"); u = c.send("Runtime.getHeapUsage"); m = (u["usedSize"] + u.get("embedderHeapUsedSize", 0) + u.get("backingStorageSize", 0)) / 1e6
            if m > top["memory"]: top["memory"] = round(m); where["memory"] = round(d)
        W = DOCS; top["download"] = round(sum(os.path.getsize(os.path.join(W, f)) for f in os.listdir(W) if f in (ride + ".json", ride + "-map.json", ride + "-scan.bin")) / 1e6, 1)
        b.close(); print("%-12s" % ride, "  ".join("%s %s%s" % (n, format(v, ","), " at %.1f km" % (where[n] / 1000) if n in where else "") for n, v in top.items()), *err, flush=True)
        bad += ["%s: %s %s, limit %s" % (ride, n, format(v, ","), format(LIM[n.split()[0]], ",")) for n, v in top.items() if v > LIM[n.split()[0]]] + err
print("Within the limits" if not bad else "Over the limits:\n  " + "\n  ".join(bad)); sys.exit(1 if bad and "--report" not in os.environ.get("LIMITS", "") else 0)
