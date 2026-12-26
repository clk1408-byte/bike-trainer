"""How heavy is a ride for a slow processor? Chrome slows its own processor 4 and 6 times; the ride moves on at an even 30 frames a second of ride time, however long a frame really takes.
Measured: from opening the page to the first picture; the processor time of a frame (typical, 1 in 20, worst) at full and at lowest detail; draw calls with the shadows counted; and what the time goes to.
NOT measured: the graphics card, and what its driver adds for each draw call. The draw commands are counted and then dropped (DRAW=1 carries them out).
test/slow_device.py [ride ...]      SLOW=1,4,6   FRAMES=400   PROFILE=1"""
import collections, functools, http.server, json, os, statistics, sys, threading, time
from playwright.sync_api import sync_playwright
DOCS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs")
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=DOCS)); threading.Thread(target=srv.serve_forever, daemon=True).start()
SPOTS = {"amsterdam": (100, 19720, 27200), "bolivia": (9000, 37200, 59000), "tremblant": (60, 9600, 61000), "champlain": (3600, 12000), "frank-kenny": (11300, 21300), "parkway": (62, 3172, 7500), "pollenca": (2400, 9700, 15500), "moraine": (20345, 34600, 49300), "rushmore": (16700, 36300, 40300)}
INIT = """if(!%s)for(const f of ["drawArrays","drawElements","drawArraysInstanced","drawElementsInstanced"])WebGL2RenderingContext.prototype[f]=function(){};
window.__q=[];window.__real=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>{if(window.__pump)return __q.push(f);return __real(f)};
localStorage['biketrainer.settings']=JSON.stringify({key:'%s'});localStorage['gpxride.state']=JSON.stringify({pick:'%s'});"""
START = """d=>{const s0=App.state.bind(App);window.__d=d;App.state=()=>{const s=JSON.parse(s0());s.d=window.__d;s.v=9;s.moving=true;s.watts=180;return JSON.stringify(s)};rideWorld.seek(d);window.__pump=1;window.__now=performance.now()}"""
RUN = """async([n,step,v])=>{const T=[],C=[],I=rideWorld.ren.info;I.autoReset=false;for(let i=0;i<n;i++){__now+=step;__d+=v*step/1000;const q=__q;__q=[];I.reset();const a=performance.now();for(const f of q)f(__now);T.push(performance.now()-a);C.push([I.render.calls,I.render.triangles]);await new Promise(r=>setTimeout(r,step>40?0:4))}I.autoReset=true;return[T,C]}"""
pc = lambda l, q: sorted(l)[min(len(l) - 1, int(len(l) * q))]
rides = sys.argv[1:] or ["bolivia", "tremblant"]; N = int(os.environ.get("FRAMES", 400))
with sync_playwright() as p:
    for ride in rides:
        for slow in [int(v) for v in os.environ.get("SLOW", "1,4,6").split(",")]:
            b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
            g = b.new_page(viewport={"width": 480, "height": 216}); g.add_init_script(INIT % ("true" if os.environ.get("DRAW") else "false", ride, ride)); c = g.context.new_cdp_session(g); c.send("Emulation.setCPUThrottlingRate", {"rate": slow})
            a = time.time(); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R&&rideWorld.app.key().startsWith('%s')&&rideWorld.info().calls>20" % ride, timeout=240000); opening = time.time() - a
            g.evaluate("document.querySelector('#s-close')?.click()"); out = []
            for low in (0, 1):
                T, C = [], []
                for k, d in enumerate(SPOTS[ride]):
                    g.evaluate(START, d); g.wait_for_timeout(300)
                    if low and not k: g.evaluate(RUN, [330, 70, 0])   # 14 frames a second for a while: the page itself goes down to its lowest detail
                    g.evaluate(RUN, [40, 33.2, 9])
                    if os.environ.get("PROFILE") and not low: c.send("Profiler.enable"); c.send("Profiler.setSamplingInterval", {"interval": 500}); c.send("Profiler.start")
                    t, q = g.evaluate(RUN, [N, 33.2, 9]); T += t; C += q
                    if os.environ.get("PROFILE") and not low:
                        P = c.send("Profiler.stop")["profile"]; json.dump(P, open("/tmp/prof-%s-%d-%d.json" % (ride, slow, d), "w"))
                out.append("%s detail: %5.1f / %5.1f / %5.1f ms, over 33 ms %d%%, calls with shadows %d, triangles %s" % ("lowest" if low else "start ", statistics.median(T), pc(T, .95), max(T), 100 * sum(v > 33 for v in T) / len(T), max(v[0] for v in C), format(max(v[1] for v in C), ",")))
            b.close(); print("%-11s %dx slower: open to first picture %.1f s\n    %s" % (ride, slow, opening, "\n    ".join(out)), flush=True)
