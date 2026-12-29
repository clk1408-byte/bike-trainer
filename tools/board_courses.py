#!/usr/bin/env python3
"""Writes server/courses.json, what the shared leaderboard on the Pi accepts: each course's length in metres and the
fastest time it believes, in seconds. Run it after a course is added or changed (test/server_test.py checks the
versions). Needs playwright: the courses are read from the built page in docs/, exactly as riders get them.
The fastest time is 550 W all the way, a 60 kg rider and bike, a full slipstream and the road's cornering limits,
less 5%: far beyond anybody, so no real lap is turned away."""
import functools, http.server, json, math, os, threading
from playwright.sync_api import sync_playwright
H = os.path.dirname(os.path.abspath(__file__)); OUT = H + "/../server/courses.json"
STEP, G, CRR, CDA, WALK, WATTS, KG, SHELTER = 5, 9.81, .004, .32, 1.2, 550, 60, .3


def seconds(h, lim):
    n, length = len(h), (len(h) - 1) * STEP

    def at(a, d):
        f = max(0, min(n - 1.001, d / STEP)); i = int(f)
        return a[i] + (a[i + 1] - a[i]) * (f - i)

    d, v, t, dt = 0.0, 4.0, 0.0, .5
    while d < length:
        a, b = max(0, d - 12), min(length, d + 12)
        slope = (at(h, b) - at(h, a)) / (b - a)
        air = 1.225 * (1 - 2.25577e-5 * max(0, min(6000, at(h, d)))) ** 4.2559
        drag = KG * G * (CRR + math.sin(math.atan(slope))) + .5 * air * CDA * v * v * (1 - SHELTER)
        v = max(.5, min(25, v + (WATTS * .975 / max(v, WALK) - drag) / KG * dt))
        m = at(lim, d + v * 1.6)
        if v > m: v = max(m, v - 3 * dt)
        d += v * dt; t += dt
    return length, t


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def courses():
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=H + "/../docs"))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    out = {}
    with sync_playwright() as p:
        args = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
        b = p.chromium.launch(executable_path=os.environ.get("CHROME"), args=args)
        g = b.new_page(); g.goto("http://127.0.0.1:%d/" % srv.server_port)
        g.wait_for_function("window.rideWorld&&typeof App==='object'", timeout=180000)
        g.evaluate("window.__sent=[];App.route=j=>__sent.push(JSON.parse(j))")
        for k in g.eval_on_selector_all("#pick option", "o=>o.map(q=>q.value)"):
            if k in ("velodrome", "athens"): continue  # a track of its own; a running track
            g.evaluate("k=>{__sent=[];const s=document.getElementById('pick');s.value=k;s.dispatchEvent(new Event('change'))}", k)
            g.wait_for_function("k=>__sent.some(q=>q.key===k||q.key.startsWith(k+'.'))", arg=k, timeout=300000)
            j = g.evaluate("__sent[__sent.length-1]")
            length, t = seconds(j["y"], j["vmax"])
            out[j["key"]] = [length, int(t * .95)]
            print(j["key"], out[j["key"]], flush=True)
        b.close()
    out["velodrome"] = [7500, 390]  # 30 laps of the 250 m track
    return out


if __name__ == "__main__":
    c = courses()
    with open(OUT, "w") as f: f.write("{\n" + ",\n".join('"%s": %s' % (k, json.dumps(v)) for k, v in sorted(c.items())) + "\n}\n")
