#!/usr/bin/env python3
"""Builds docs/, the laptop version that GitHub Pages serves: the app's 3D page plus web/ (Bluetooth, ride, setup screen)."""
import hashlib, json, os, re, shutil
R = os.path.dirname(os.path.abspath(__file__)) + "/../"; OUT = R + "docs/"
rd = lambda p: open(R + p, encoding="utf-8").read()
os.makedirs(OUT, exist_ok=True); W = "android/assets/world/"
h = rd(W + "index.html")
def sub(a, b):
    global h
    assert h.count(a) == 1, (h.count(a), a[:80]); h = h.replace(a, b)
sub("<title>GPX Ride World</title>", '<title>GPX Ride World</title><link rel="manifest" href="manifest.json"><link rel="icon" href="icon-192.png"><meta name="theme-color" content="#174a8c"><meta name="referrer" content="no-referrer">')
sub("</style>", rd("web/ride.css") + "</style>")
sub('<script src="three.min.js"></script>', "<script>window.LAPTOP=1;\n" + rd("web/core.js") + rd("web/ride.js") + '</script>\n<script src="three.min.js"></script>')
sub("new T.WebGLRenderer({canvas:$('view')", "new T.WebGLRenderer({powerPreference:'high-performance',canvas:$('view')")
open(OUT + "index.html", "w", encoding="utf-8").write(h)
files = ["three.min.js", "champlain.json", "champlain-map.json", "champlain-scan.bin", "frank-kenny.json", "frank-kenny-map.json", "tremblant.json", "tremblant-map.json"] + ["riders/" + f for f in sorted(os.listdir(R + W + "riders"))]
os.makedirs(OUT + "riders", exist_ok=True)
for f in files: shutil.copyfile(R + W + f, OUT + f)
json.dump({"name": "GPX Ride World", "short_name": "Ride World", "start_url": "./", "scope": "./", "display": "standalone", "background_color": "#cfdde0", "theme_color": "#174a8c",
           "icons": [{"src": "icon-%d.png" % n, "sizes": "%dx%d" % (n, n), "type": "image/png"} for n in (192, 512)]}, open(OUT + "manifest.json", "w"), indent=1)
if not os.path.exists(OUT + "icon-512.png"):
    from PIL import Image, ImageDraw
    n = 1024; i = Image.new("RGB", (n, n), "#174a8c"); d = ImageDraw.Draw(i)
    d.polygon([(0, 760), (300, 430), (470, 600), (720, 300), (1024, 640), (1024, 1024), (0, 1024)], fill="#dfe8f4"); d.polygon([(430, 1024), (560, 1024), (742, 470), (722, 470)], fill="#14201c")
    d.ellipse((770, 110, 900, 240), fill="#f2b632")
    for s in (192, 512): i.resize((s, s), Image.LANCZOS).save(OUT + "icon-%d.png" % s)
files += ["index.html", "manifest.json", "icon-192.png", "icon-512.png"]
v = hashlib.sha256(b"".join(open(OUT + f, "rb").read() for f in files)).hexdigest()[:12]
open(OUT + "sw.js", "w").write("""// Keeps the whole app on this laptop: opens without internet, and fetches a new version only when there is one.
const V='ride-%s',F=%s;
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('ride-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(caches.open(V).then(c=>c.match(u.pathname.endsWith('/')?'./':e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
""" % (v, json.dumps(["./"] + [f for f in files if f != "index.html"])))
open(OUT + ".nojekyll", "w").close()
print("docs: %d KB, version %s" % (sum(os.path.getsize(OUT + f) for f in files) // 1024, v))
