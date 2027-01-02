"""The route pages for search engines: every route has one, they are in the sitemap with their canonical addresses, every link
and picture on them is there, they say nothing about surprises or credits, and "Ride it" opens the app with that route.
Needs playwright."""
import functools, html.parser, http.server, json, os, re, sys, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); R = here + "/../"; D = R + "docs/"; out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"; n = 0
SITE = "https://gpxrideworld.com/"
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
class Q(http.server.SimpleHTTPRequestHandler):   # like Cloudflare and GitHub Pages: /about is about.html
    def log_message(s, *a): pass
    def translate_path(s, p):
        f = super().translate_path(p)
        return f + ".html" if not os.path.exists(f) and os.path.exists(f + ".html") else f
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=D)); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = "http://127.0.0.1:%d/" % srv.server_port

rides = {f[:-5] for f in os.listdir(R + "tools/rides") if f.endswith(".json")} | {"bolivia-up", "velodrome", "athens"}
have = {f[:-5] for f in os.listdir(D + "routes") if f != "index.html"}
check("every ride has a page", have == rides, have ^ rides)
sitemap = re.findall("<loc>(.*?)</loc>", open(D + "sitemap.xml").read())
want = [SITE + p for p in ["", "about", "routes/", "what-you-need"] + ["routes/" + k for k in rides]]
check("the sitemap has them all", sorted(sitemap) == sorted(want), set(sitemap) ^ set(want))
class Links(html.parser.HTMLParser):
    def handle_starttag(s, tag, a): s.found += [v for k, v in a if k in ("href", "src") and tag in ("a", "img", "link")]
titles, texts = [], []
for path in ["routes/", "what-you-need"] + ["routes/" + k for k in sorted(rides)]:
    page = open(D + (path + "index.html" if path.endswith("/") else path + ".html"), encoding="utf-8").read()
    check("canonical " + path, '<link rel="canonical" href="%s">' % (SITE + path) in page)
    titles.append(re.search("<title>(.*?)</title>", page).group(1)); texts.append(re.search('name="description" content="(.*?)"', page).group(1))
    check("no surprises or credits on " + path, not re.search(r"(?i)surprise|easter|silvio|\bUPS\b|credit|CC BY|©|Kevin|\bMike\b|\bChris\b", page), path)
    l = Links(); l.found = []; l.feed(page)
    for u in l.found:
        if u.startswith("http"): continue
        f = os.path.normpath(os.path.join(D, os.path.dirname(path), u.split("?")[0]))
        check("link %s on %s" % (u, path), os.path.isfile(f) or os.path.isfile(f + ".html") or os.path.isfile(f + "/index.html"))
check("titles and descriptions differ", len(set(titles)) == len(titles) and len(set(texts)) == len(texts))

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for k, sport in (("frank-kenny", "ride"), ("athens", "run")):
        c = b.new_context(viewport={"width": 1100, "height": 800}); c.add_init_script("window.__hold=1"); g = c.new_page(); errors = []; g.on("pageerror", lambda e: errors.append(str(e)))
        g.goto(URL + "routes/" + k); g.screenshot(path=out + "/route_%s.png" % k, full_page=True)
        g.click("a.go"); g.wait_for_function("window.rideWorld && rideWorld.R && App.state && document.getElementById('msg').hidden", timeout=180000)
        g.wait_for_function("document.getElementById('pick').value===%s" % json.dumps(k), timeout=60000)
        check(k + " is the route", {"frank-kenny": "Frank Kenny", "athens": "Athen"}[k] in g.evaluate("rideWorld.R.name||''"), g.evaluate("Object.keys(rideWorld.R)"))
        check(k + " says so", "is chosen" in g.inner_text("#s-msg"), g.inner_text("#s-msg"))
        check(k + " sport", g.get_attribute("#s-run", "aria-pressed") == str(sport == "run").lower())
        check(k + " the address is plain again", "route=" not in g.url and not errors, (g.url, errors))
        c.close()
    g = b.new_page(); g.goto(URL + "what-you-need"); g.screenshot(path=out + "/what_you_need.png", full_page=True)
    b.close()
print("route pages:", n, "checks passed")
