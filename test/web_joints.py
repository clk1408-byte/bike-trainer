"""Junction shapes: what the page unpacks is exactly what tools/joints.py packed, number for number. Needs playwright."""
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here + "/../tools"); from joints import full, pack, unpack
odd = [{"c": [1, -2], "a": [], "b": [0, 0, 0, 0, 0, 0], "d": [9000000, -9000000, 5, 6, 9000000, -9000000], "e": [1, 2, 3, 4, 5, 6, -40000], "f": [["x", [7, 7, 7, 8, 7, 7], [1.5, 2]]], "g": None}]; assert unpack(pack(odd)) == odd
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome")); g = b.new_page(); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld", timeout=180000)
    JS = "async M=>{const P=v=>ArrayBuffer.isView(v)?Array.from(v):Array.isArray(v)?v.map(P):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,w])=>[k,P(w)])):v;return JSON.stringify(P((await rideWorld.joints.open(M)).junctions))}"
    assert json.loads(g.evaluate(JS, {"jx": pack(odd)})) == odd; n = 0
    for f in sorted(os.listdir(here + "/../docs")):
        if f.endswith("-map.json"):
            M = json.load(open(here + "/../docs/" + f, encoding="utf-8"))
            if "jx" in M: assert json.loads(g.evaluate(JS, {"jx": M["jx"]})) == full(M)["junctions"], f; n += 1
    b.close(); print("Junction shapes of %d rides: the page unpacks the same numbers" % n)
