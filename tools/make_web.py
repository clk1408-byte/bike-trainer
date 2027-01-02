#!/usr/bin/env python3
"""Builds docs/, the laptop version that GitHub Pages serves: the app's 3D page plus web/ (Bluetooth, ride, setup screen)."""
import hashlib, json, os, shutil
import make_pages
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
VERSION = rd("android/version.txt").strip()
PAGE = hashlib.sha256((VERSION + h + rd("web/core.js") + rd("web/ride.js") + rd("web/move.js")).encode()).hexdigest()[:6]
sub('<script src="three.min.js"></script>', "<script>window.LAPTOP=1;window.BUILD='%s';window.VERSION='%s';\n" % (PAGE, VERSION) + rd("web/core.js") + rd("web/ride.js") + rd("web/move.js") + '</script>\n<script src="three.min.js"></script>')
# what search engines and shared links show. After PAGE, so that a change of wording is not a new version of the app. SITE is the
# main address: the old one (GitHub Pages) serves these same files, and this points search engines to the new one without
# moving anybody, whose saved rides are at the old address
SITE = "https://gpxrideworld.com/"
TITLE = "GPX Ride World: free indoor cycling and running on real routes around the world"
ABOUT = "Ride and run real routes indoors with a smart trainer or treadmill, on a laptop or Android phone. A free community app, never for sale. No ads, no account."
def head(url, title, text):
    meta = (("property", "og:type", "website"), ("property", "og:site_name", "GPX Ride World"), ("property", "og:url", url), ("property", "og:title", title),
            ("property", "og:description", text), ("property", "og:image", SITE + "share.jpg"), ("property", "og:image:width", "1200"), ("property", "og:image:height", "630"),
            ("property", "og:image:alt", "GPX Ride World: pictures of rides in Amsterdam, Mallorca, Banff and Bolivia"), ("name", "twitter:card", "summary_large_image"))
    return '<meta name="description" content="%s"><link rel="canonical" href="%s">' % (text, url) + "".join('<meta %s="%s" content="%s">' % m for m in meta)
sub("<title>GPX Ride World</title>", "<title>%s</title>" % TITLE + head(SITE, TITLE, ABOUT))
sub("new T.WebGLRenderer({canvas:$('view')", "new T.WebGLRenderer({powerPreference:'high-performance',canvas:$('view')")
open(OUT + "index.html", "w", encoding="utf-8").write(h)
RIDES = sorted(f[:-5] for f in os.listdir(R + "tools/rides") if f.endswith(".json"))
UP = [k for k in RIDES if os.path.exists(R + W + k + "-up.json")]   # rides that can also be ridden the other way, from the same files
MUSIC = [k for k in RIDES if os.path.exists(R + W + k + "-music.json")]   # songs played at a place on the ride
files = ["three.min.js"] + sorted(f for f in os.listdir(R + W) if f.startswith("pic-")) + [k + e for k in RIDES for e in (".json", "-map.json", "-scan.bin")] + [k + "-up.json" for k in UP] + [k + "-music.json" for k in MUSIC] + ["riders/" + f for f in sorted(os.listdir(R + W + "riders"))]
os.makedirs(OUT + "riders", exist_ok=True)
for f in files: shutil.copyfile(R + W + f, OUT + f)
about = rd("android/assets/about.html"); assert about.count("<title>About GPX Ride World</title>") == 1
open(OUT + "about.html", "w", encoding="utf-8").write(about.replace("</title>", "</title>" + head(SITE + "about", "About GPX Ride World", "What GPX Ride World works with, your privacy, deleting your data, and sources and credits."), 1)); files.append("about.html")
json.dump({"name": "GPX Ride World", "short_name": "Ride World", "start_url": "./", "scope": "./", "display": "standalone", "background_color": "#1a407e", "theme_color": "#174a8c",
           "icons": [{"src": "ride-%d.png" % n, "sizes": "%dx%d" % (n, n), "type": "image/png"} for n in (192, 512)] + [{"src": "ride-mask-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}, open(OUT + "manifest.json", "w"), indent=1)
art = sorted(os.listdir(R + "web/art"))   # icons and opening picture, from tools/make_art.py
for f in art: shutil.copyfile(R + "web/art/" + f, OUT + f)
files += ["index.html", "manifest.json"] + art

def offline(out):
    """sw.js: which files belong to the app and which to each ride, each with a fingerprint"""
    mark = lambda f: hashlib.sha256(open(out + f, "rb").read()).hexdigest()[:12]; rides = {k: {k + e: mark(k + e) for e in (".json", "-map.json", "-scan.bin")} for k in RIDES}
    for k in MUSIC: rides[k][k + "-music.json"] = mark(k + "-music.json")
    for k in UP: rides[k + "-up"] = {k + "-up.json": mark(k + "-up.json"), **rides[k]}
    app = {f: mark(f) for f in files if not any(f in v for v in rides.values())}; t = rd("web/sw.js"); a = "const APP = {}, RIDES = {},"; assert t.count(a) == 1
    open(out + "sw.js", "w", encoding="utf-8").write(t.replace(a, "const APP = %s, RIDES = %s," % (json.dumps(app), json.dumps(rides)))); return hashlib.sha256(json.dumps([app, rides]).encode()).hexdigest()[:12]
v = offline(OUT)
# the build number of this page, written by the main build (.github/workflows/build-app.yml) once it has one; not part of
# the offline copy, so that it can change after the page is made
try: had = json.load(open(OUT + "build.json")).get("page")
except (OSError, ValueError): had = None
if had != PAGE: open(OUT + "build.json", "w").write(json.dumps({"page": PAGE, "build": None}) + "\n")
# the move to gpxrideworld.com, which Cloudflare serves from this folder: the page that receives a rider's things, and the sign
# that the new address is live, which the old one is allowed to read
move = rd("web/move.html"); assert move.count("<title>") == 1
open(OUT + "move.html", "w", encoding="utf-8").write(move.replace("<title>", '<meta name="robots" content="noindex"><title>'))
open(OUT + "moved.json", "w").write('{"app":"gpx-ride-world"}\n')
# What Cloudflare sends with the files (GitHub Pages ignores this). The page may run only its own scripts, but may talk to any
# https or wss address: a group link can point at anybody's own server. No Cross-Origin-Opener-Policy: the move from the old
# address needs the two windows to talk. The app's files are checked with the server every time (Cloudflare's default), so a new
# version arrives at once; only pictures and icons may be kept for a day.
CSP = ("default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; "
       "connect-src 'self' https: wss: data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'")
EVERY = {"Content-Security-Policy": CSP, "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer",
         "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()"}
PICTURES = ["/pic-*", "/riders/*", "/splash*", "/ride-*.png", "/tab-*.png", "/favicon.ico", "/share.jpg"]
rules = [("/*", EVERY), ("/moved.json", {"Access-Control-Allow-Origin": "https://clk1408-byte.github.io", "Cache-Control": "no-store"})]
rules += [(p, {"Cache-Control": "public, max-age=86400"}) for p in PICTURES]
open(OUT + "_headers", "w").write("".join(p + "\n" + "".join("  %s: %s\n" % h for h in head.items()) for p, head in rules))
open(OUT + ".nojekyll", "w").close()
# for search engines (not part of the offline copy). Cloudflare serves about.html as /about.
shutil.copyfile(R + "tools/share.jpg", OUT + "share.jpg")
open(OUT + "robots.txt", "w").write("User-agent: *\nAllow: /\nSitemap: %ssitemap.xml\n" % SITE)
pages = make_pages.make(R, OUT, SITE, head)   # a page for each route, and "What you need"
open(OUT + "sitemap.xml", "w").write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                     + "".join("<url><loc>%s</loc></url>\n" % (SITE + p) for p in ["", "about"] + pages) + "</urlset>\n")
print("docs: %d KB, version %s" % (sum(os.path.getsize(OUT + f) for f in files) // 1024, v))
