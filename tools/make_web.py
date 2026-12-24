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
sub("<title>GPX Ride World</title>", '<title>GPX Ride World</title><link rel="manifest" href="manifest.json"><link rel="icon" href="favicon.ico" sizes="16x16 32x32 48x48"><link rel="icon" type="image/png" sizes="32x32" href="tab-32.png"><link rel="icon" type="image/png" sizes="96x96" href="tab-96.png"><link rel="icon" type="image/png" sizes="192x192" href="ride-192.png"><link rel="apple-touch-icon" href="ride-touch-180.png"><meta name="theme-color" content="#174a8c"><meta name="referrer" content="no-referrer">')
sub("</style>", rd("web/ride.css") + "</style>")
sub('</style></head><body class="app">', '</style></head><body class="app">\n' + rd("web/opening.html"))
sub('<script src="three.min.js"></script>', "<script>window.LAPTOP=1;\n" + rd("web/core.js") + rd("web/ride.js") + '</script>\n<script src="three.min.js"></script>')
sub("new T.WebGLRenderer({canvas:$('view')", "new T.WebGLRenderer({powerPreference:'high-performance',canvas:$('view')")
open(OUT + "index.html", "w", encoding="utf-8").write(h)
files = ["three.min.js", "champlain.json", "champlain-map.json", "champlain-scan.bin", "frank-kenny.json", "frank-kenny-map.json", "frank-kenny-scan.bin", "tremblant-scan.bin", "tremblant.json", "tremblant-map.json"] + ["riders/" + f for f in sorted(os.listdir(R + W + "riders"))]
os.makedirs(OUT + "riders", exist_ok=True)
for f in files: shutil.copyfile(R + W + f, OUT + f)
json.dump({"name": "GPX Ride World", "short_name": "Ride World", "start_url": "./", "scope": "./", "display": "standalone", "background_color": "#1a407e", "theme_color": "#174a8c",
           "icons": [{"src": "ride-%d.png" % n, "sizes": "%dx%d" % (n, n), "type": "image/png"} for n in (192, 512)] + [{"src": "ride-mask-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}, open(OUT + "manifest.json", "w"), indent=1)
art = sorted(os.listdir(R + "web/art"))   # icons and opening picture, from tools/make_art.py
for f in art: shutil.copyfile(R + "web/art/" + f, OUT + f)
files += ["index.html", "manifest.json"] + art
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
