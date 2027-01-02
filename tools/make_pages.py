"""The pages search engines can find: one for each route in the world picker, a list of them, and "What you need".
Called by tools/make_web.py. A route gets its page by itself, from the picker's own list (tools/world_picker.js) and figures
(tools/world_picker_data.js); what works with the app is taken from the About page. Nothing here is written twice."""
import html, json, os, re, shutil

WORD = ["", "Easy", "Moderate", "Hard", "Very hard", "Extreme"]
RIDE_ONLY, RUN_ONLY = {"velodrome"}, {"athens"}
CSS = """body{margin:0;background:#12233f;color:#eef3fb;font:17px/1.55 system-ui,sans-serif}main{max-width:760px;margin:0 auto;padding:16px}
a{color:#9cc8ff}nav{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:15px}h1{line-height:1.2;margin:18px 0 2px}.place{margin:0;color:#b6c6e0}
img{display:block;width:100%;height:auto;border-radius:12px;margin:14px 0}dl{display:flex;flex-wrap:wrap;gap:8px 34px}dt{font-size:13px;color:#b6c6e0}dd{margin:0;font-size:21px;font-weight:700}
svg{width:100%;height:60px}polyline{fill:none;stroke:#9cc8ff;stroke-width:2;vector-effect:non-scaling-stroke}
.go{display:inline-block;background:#2f7cf0;color:#fff;font-weight:700;font-size:20px;text-decoration:none;border-radius:10px;padding:13px 34px}
.cards{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px}.cards img{margin:0 0 4px}.cards small{display:block;color:#b6c6e0}"""


def routes(R):
    rd = lambda p: open(R + p, encoding="utf-8").read()
    listed = rd("tools/world_picker.js").split("const LIST=[", 1)[1].split("];", 1)[0]
    data = json.loads(re.search(r"const PICKER_DATA=(.*);", rd("tools/world_picker_data.js")).group(1))["rides"]
    out = [dict(k=k, name=name, place=place, level=int(level), line=line, data=data.get(k))
           for k, name, place, level, line in re.findall(r"\['([\w-]+)','([^']*)','([^']*)',(\d),'([^']*)'\]", listed)]
    assert len(out) == listed.count("['"), "a route in the picker's list could not be read"
    return out


def make(R, OUT, SITE, head):
    """Writes the pages into OUT and returns their addresses (after SITE), for the sitemap."""
    E = html.escape

    def page(path, up, title, text, picture, body):
        h = head(SITE + path, E(title), E(text))
        if picture: h = h.replace(SITE + "share.jpg", SITE + picture).replace('content="1200"', 'content="640"').replace('content="630"', 'content="360"')
        h = re.sub(r'(property="og:image:alt" content=")[^"]*', lambda m: m.group(1) + E(title), h)
        nav = '<nav><a href="%s">GPX Ride World</a><a href="%sroutes/">All routes</a><a href="%swhat-you-need">What you need</a><a href="%sabout">About</a></nav>' % (up or "./", up, up, up)
        name = path + "index.html" if path.endswith("/") else path + ".html"
        open(OUT + name, "w", encoding="utf-8").write(
            '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            '<title>%s</title>%s<meta name="theme-color" content="#174a8c"><link rel="icon" href="%sfavicon.ico"><style>%s</style></head>\n'
            "<body><main>%s\n%s\n</main></body></html>\n" % (E(title), h, up, CSS, nav, body))
        return path

    shutil.rmtree(OUT + "routes", ignore_errors=True); os.makedirs(OUT + "routes")
    every, cards, made = routes(R), [], []
    for r in every:
        k, name, place, d = r["k"], r["name"], r["place"], r["data"]
        assert os.path.exists(OUT + "pic-%s.jpg" % k), "no picker picture for " + k
        sport = "ride" if k in RIDE_ONLY else "run" if k in RUN_ONLY else "ride and run"
        km, up = ("%s km" % d["km"], "%s m" % d["up"]) if d else ("400 m", "0 m")
        facts = [("Distance" if d else "One lap", km), ("Climbing", up)] + ([("Difficulty", WORD[r["level"]])] if r["level"] else [])
        title = "%s, %s: indoor %s | GPX Ride World" % (name, place, sport)
        how = {"ride": "on a smart trainer", "run": "on a treadmill", "ride and run": "on a smart trainer or treadmill"}[sport]
        text = "%s %s, %s climbing. %s it free indoors %s." % (r["line"], km, up, "Run" if sport == "run" else "Ride", how)
        body = '<h1>%s</h1><p class="place">%s</p>' % (E(name), E(place))
        body += '<img src="../pic-%s.jpg" width="640" height="360" alt="%s, as it looks in the app">' % (k, E(name))
        body += "<p>%s</p><dl>%s</dl>" % (E(r["line"]), "".join("<div><dt>%s</dt><dd>%s</dd></div>" % f for f in facts))
        if d: body += '<svg viewBox="0 0 300 40" preserveAspectRatio="none" role="img" aria-label="Hill profile"><polyline points="%s"/></svg>' % d["pts"]
        body += '<p><a class="go" href="../?route=%s">%s it</a></p>' % (k, "Run" if sport == "run" else "Ride")
        body += ("<p>GPX Ride World is a free community app for %s real routes indoors %s, on a laptop or Android phone. No ads, no account. "
                 'You can also try it without either. <a href="../what-you-need">See what you need</a>.</p>'
                 % ({"ride": "riding", "run": "running", "ride and run": "riding and running"}[sport], how))
        made.append(page("routes/" + k, "../", title, text, "pic-%s.jpg" % k, body))
        cards.append('<li><a href="%s"><img src="../pic-%s.jpg" width="640" height="360" loading="lazy" alt="">%s</a><small>%s · %s · %s climbing</small></li>' % (k, k, E(name), E(place), km, up))
    made.insert(0, page("routes/", "../", "Indoor cycling and running routes | GPX Ride World",
                        "%d real routes to ride or run indoors, free: distance, climbing and a picture of each." % len(every), "",
                        '<h1>Routes</h1><p>Real places to ride or run indoors, free.</p><ul class="cards">%s</ul>' % "".join(cards)))
    works = open(R + "android/assets/about.html", encoding="utf-8").read().split('<h2 id="works">', 1)[1].split("<h2", 1)[0].split("</h2>", 1)[1].strip()
    made.append(page("what-you-need", "", "What you need: smart trainer, treadmill, laptop or phone | GPX Ride World",
                     "What GPX Ride World works with: smart trainers, Bluetooth treadmills, foot pods, heart rate straps, laptops and Android phones.", "",
                     "<h1>What you need</h1><ul><li><b>To ride:</b> a smart trainer.</li><li><b>To run:</b> a treadmill or a foot pod.</li>"
                     "<li><b>To see it:</b> a laptop or an Android phone.</li></ul><h2>What works with it</h2>" + works +
                     '<p>The app is free, with no ads and no account. You can look around and try a route without a trainer or treadmill.</p>'
                     '<p><a class="go" href="./">Open GPX Ride World</a></p>'))
    return made
