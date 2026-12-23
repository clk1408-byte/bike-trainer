#!/usr/bin/env python3
"""Turns the "GPX Ride World" page into the version inside the app.
Usage: tools/make_world.py path/to/index.html   ->  android/assets/world/index.html
Each change must match exactly once, so a changed original stops here instead of half-working."""
import re
import sys

s = open(sys.argv[1], encoding="utf-8").read()

def sub(a, b):
    global s
    if s.count(a) != 1: sys.exit("Expected once, found %d: %s" % (s.count(a), a[:90]))
    s = s.replace(a, b)

# Nothing from the internet, and no built-in private route
s, n = re.subn(r'<link rel="stylesheet" href="https://fonts[^>]*>\n', "", s); assert n == 1
s, n = re.subn(r'<script type="application/json" id="route">.*?</script>\n', "", s, flags=re.S); assert n == 1
s, n = re.subn(r'<meta name="claude:search"[^>]*>\n', "", s); assert n == 1
sub("https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js", "three.min.js")
s, n = re.subn(r'<option value="home">[^<]*</option>', "", s); assert n == 1
s, n = re.subn(r'<button id="jump" hidden>[^<]*</button>', '<button id="jump" hidden></button>', s); assert n == 1
sub('accept=".gpx,application/gpx+xml,text/xml" ', "")
sub("let pick='home';const extra={},maps={home:'map.json',champlain:'champlain-map.json'};", "let pick='champlain';const extra={},maps={champlain:'champlain-map.json'};")
sub("else if(k==='home')src={...JSON.parse($('route').textContent),home:1};", "")
s, n = re.subn(r"  if\(s\.pick&&store\.get\('seenChamplain'\)\).*?\n.*?await choose\('home',41900\)\}\}\n", "  await APP.begin(s);\n", s, flags=re.S); assert n == 1
sub("if(matchMedia('(prefers-reduced-motion:reduce)').matches)run(false);", "")

# The app decides speed and position
sub("function physics(dt){", "function physics(dt){return APP.step(dt);")
sub("load(src,d??(store.get('pos')||{})[k]??0);save()}", "load(src,d??App.saved(k));save()}")
sub("dress();drawStatic();seek(d||0)}", "dress();drawStatic();seek(d||0);APP.loaded()}")
sub("st.k=null;say('');place(0);hud()}", "st.k=null;say('');place(0);hud();App.seek(st.d)}")
sub("async function openFile(f){if(!f)return;", "async function openFile(f){if(!f)return;if(/\\.json$/i.test(f.name))return APP.importPack(f);")
sub("run(true);save()}catch(e){say(e.message||'That file could not be read.')", "save()}catch(e){say(e.message||'That file could not be read.')")
sub("setPixelRatio(Math.min(devicePixelRatio||1,1.75))", "setPixelRatio(Math.min(devicePixelRatio||1,1.5))")
sub("$('nc').textContent=", "if(!APP.on())$('nc').textContent=")
sub("document.fonts&&document.fonts.ready.then(drawStatic);\n", "")

here = __file__.rsplit("/", 1)[0]
sub("</style></head><body>", open(here + "/world_app.css", encoding="utf-8").read() + '</style></head><body class="app">')
sub('<div id="nums">\n', '<div id="nums">\n' + open(here + "/world_app.html", encoding="utf-8").read())
sub("window.rideWorld={", open(here + "/world_app.js", encoding="utf-8").read() + "window.rideWorld={")
assert "http" not in re.sub(r"https://www\.openstreetmap\.org/copyright", "", s)
open(here + "/../android/assets/world/index.html", "w", encoding="utf-8").write(s)
print("World page:", len(s) // 1024, "KB")
