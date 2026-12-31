#!/usr/bin/env python3
"""Every credit is on the About page and nowhere else (Christian, Dec 31): not in the worlds, Options, the picker or any other screen, phone or laptop.
And the About page names every source that the rides' map files and credits/sounds.md name.
test/web_credits.py [folder for the pictures]   Needs playwright."""
import functools, glob, html, http.server, json, os, re, sys, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); top = here + "/../"; n = 0
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
rd = lambda p: open(p, encoding="utf-8").read()
CREDIT = re.compile(r"©|&copy;|\\u00a9|freesound|OpenStreetMap|CC[ -]BY|Creative Commons|Copernicus|Mapillary|Overture|Open Government Licen|World Resources|Map data|sounds from|photos? by", re.I)
# what the app can show: its sources without their comments (the samples are recordings, not words)
code = lambda t: re.sub(r"(?m)(^|[\s;{}])//.*$", r"\1", re.sub(r"/\*.*?\*/|<!--.*?-->", "", t, flags=re.S))
files = [f for f in glob.glob(top + "tools/world_*") + glob.glob(top + "web/*.js") + glob.glob(top + "web/*.html") + glob.glob(top + "android/src/**/*.java", recursive=True) + glob.glob(top + "android/res/**/*.xml", recursive=True) if not f.endswith("world_samples.js")]
found = [(os.path.relpath(f, top), line.strip()[:120]) for f in files for line in code(rd(f)).split("\n") if CREDIT.search(line)]
check("no credit in the app's own screens", len(files) > 40 and not found, found)
about = html.unescape(re.sub(r"<[^>]+>", " ", rd(top + "android/assets/about.html")))
SOURCES = ["OpenStreetMap", "Overture", "Natural Resources Canada", "Agriculture and Agri-Food Canada", "City of Ottawa", "Sentinel", "WorldCover", "Copernicus DEM", "World Resources Institute", "Mapillary", "PsamatheM", "Mad Walker", "Solo World Traveler", "Javier", "AW3D30", "JAXA", "INPE", "Geological Survey", "BGT", "BAG", "AHN", "3DBAG", "geodee", "CIESIN", "iNaturalist", "GBIF", "Wikidata"]
named = " ".join(json.loads(rd(f)).get("credit", "") for f in glob.glob(top + "android/assets/world/*-map.json"))
missing = [s for s in SOURCES if s in named and s not in about]; check("every source a map file names is on the About page", not missing, missing)
who = re.findall(r"^\| [^|]+ \| \[\d+\]\([^)]+\) \| ([^|]+) \|", rd(top + "credits/sounds.md"), re.M)
missing = [w.strip() for w in who if w.strip() not in about]; check("every recording's maker is on the About page", who and not missing, missing)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=top + "docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
# every word on the page, shown or folded away
WORDS = "(()=>{const b=document.body.cloneNode(true);b.querySelectorAll('script,style').forEach(e=>e.remove());return b.textContent})()"
with sync_playwright() as p:
    exe = os.environ.get("CHROME"); b = p.chromium.launch(**({"executable_path": exe} if exe else {}), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--mute-audio"])
    g = b.new_page(viewport={"width": 900, "height": 700}); bad = []; g.on("pageerror", lambda e: bad.append(str(e)))
    g.add_init_script("window.__hold=1"); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld")
    check("none on the first screen", not CREDIT.search(g.evaluate(WORDS)), CREDIT.findall(g.evaluate(WORDS)))
    for key in ("parkway", "tremblant", "villeneuve"):
        g.eval_on_selector("#pick", "(s,k)=>{s.value=k;s.dispatchEvent(new Event('change'))}", key); g.wait_for_function("k=>rideWorld.R&&document.getElementById('msg').hidden&&document.getElementById('pick').value===k", arg=key, timeout=120000)
        text = g.evaluate(WORDS); check(key + ": none in the world or its Options", "Sound of the place" in text and not CREDIT.search(text), CREDIT.findall(text))
    if len(sys.argv) > 1:
        g.set_viewport_size({"width": 900, "height": 900}); g.add_style_tag(content="#start,#opening,#setup,.sheet{display:none!important}"); g.evaluate("rideWorld.place(.05);rideWorld.render()"); g.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Options').click()"); g.screenshot(path=sys.argv[1] + "/credits-options.png")
        g.goto("http://127.0.0.1:%d/about.html" % srv.server_port); g.evaluate("document.getElementById('credits').open=true"); g.screenshot(path=sys.argv[1] + "/credits-about.png", full_page=True)
    check("no errors", not bad, bad); b.close()
print("Credits: %d checks passed" % n)
