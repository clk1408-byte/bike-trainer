"""Sights near the route that are worth building by hand: the open map's own, and Wikidata's."""
import urllib.parse
import numpy as np
from scipy.spatial import cKDTree
NAME, CREDIT = "landmarks", "Landmarks: OpenStreetMap contributors; Wikidata (CC0)"

def fetch(ctx):
    T = cKDTree(ctx.route.C); found = {}
    def add(name, what, x, z, src, links=0):
        if any(w in (what + " " + (name or "")).lower() for w in ("event", "grand prix", "championship", "world's fair", "exposition", "season", "edition", "company", "organization", "election", "disambiguation", "city", "town", "municipality", "neighbourhood")): return
        d, i = T.query([x, z])
        if d < 900 and name and name not in found: found[name] = {"name": name, "what": what, "m_from_road": int(d), "at_km": round(float(ctx.route.D[i]) / 1000, 1), "from": src, "known": links}
    o = ctx.data.get("osm")
    if o:
        N = o["nodes"]
        for tags, ids in [(w["tags"], w["nodes"]) for w in o["ways"]] + [(t, [k]) for k, (_, _, t) in N.items() if t]:
            what = tags.get("historic") or (tags.get("tourism") if tags.get("tourism") in ("attraction", "viewpoint", "museum", "artwork") else None) or (tags.get("man_made") if tags.get("man_made") in ("tower", "lighthouse", "obelisk", "water_tower") else None) or ("bridge" if tags.get("man_made") == "bridge" else None)
            q = [N[i][:2] for i in ids if i in N]
            if what and q: x, z = ctx.frame.xz(*np.mean(q, 0))[0]; add(tags.get("name"), what, x, z, "map")
    w, s, e, n = ctx.frame.bbox(ctx.route.C, 900)
    q = 'SELECT ?i ?iLabel ?c ?links ?tLabel WHERE { SERVICE wikibase:box { ?i wdt:P625 ?c. bd:serviceParam wikibase:cornerSouthWest "Point(%f %f)"^^geo:wktLiteral. bd:serviceParam wikibase:cornerNorthEast "Point(%f %f)"^^geo:wktLiteral. } ?i wikibase:sitelinks ?links. FILTER(?links>2) OPTIONAL { ?i wdt:P31 ?t. } SERVICE wikibase:label { bd:serviceParam wikibase:language "en,fr". } } LIMIT 300' % (w, s, e, n)
    try:
        for r in ctx.web.json("https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": q, "format": "json"}))["results"]["bindings"]:
            lon, lat = map(float, r["c"]["value"][6:-1].split()); x, z = ctx.frame.xz(lat, lon)[0]
            add(r["iLabel"]["value"], r.get("tLabel", {}).get("value", ""), x, z, "Wikidata", int(r["links"]["value"]))
        src = "the map and Wikidata"
    except Exception as ex:
        ctx.note("Wikidata could not be read (%s): landmarks are from the map only." % str(ex)[:80]); src = "the map"
    ctx.data[NAME] = sorted(found.values(), key=lambda q: (-q["known"], q["m_from_road"]))[:25]
    return "%d from %s" % (len(ctx.data[NAME]), src)
