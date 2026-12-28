"""The open map: roads and paths, water, woods, buildings, trees, power lines, lamps, guard rails, signs, benches, viewpoints and sights."""
import json, urllib.parse
import xml.etree.ElementTree as ET
import numpy as np
NAME, CREDIT = "osm", "Map data: OpenStreetMap contributors, ODbL"
TAGS = ["highway", "building", "natural", "waterway", "water", "landuse", "leisure", "tourism", "historic", "man_made", "power", "barrier", "amenity", "railway", "traffic_sign", "bridge", "tunnel", "sport"]

def merge(into, nodes, ways):
    into["nodes"].update(nodes); into["ways"].update(ways)

def from_overpass(web, box):
    q = "[out:json][timeout:120][bbox:%f,%f,%f,%f];(way[~'^(%s)$'~'.'];node[~'^(natural|highway|tourism|historic|man_made|amenity|traffic_sign|power)$'~'.'];);out body;>;out skel qt;" % (box[1], box[0], box[3], box[2], "|".join(TAGS))
    j = web.json("https://overpass-api.de/api/interpreter", data={"data": q}, timeout=180, tries=2)
    nodes, ways = {}, {}
    for e in j["elements"]:
        if e["type"] == "node": nodes[e["id"]] = (e["lat"], e["lon"], e.get("tags") or nodes.get(e["id"], (0, 0, {}))[2])
        elif e["type"] == "way" and e.get("nodes"): ways[e["id"]] = {"nodes": e["nodes"], "tags": e.get("tags") or {}}
    return nodes, ways

def from_api(web, box, depth=0):
    """the map server itself, in small pieces: slower, but there when Overpass is busy"""
    w, s, e, n = box
    if (e - w > .03 or n - s > .025) and depth < 8:
        mx, my = (w + e) / 2, (s + n) / 2; nodes, ways = {}, {}
        for b in ((w, s, mx, my), (mx, s, e, my), (w, my, mx, n), (mx, my, e, n)):
            a, c = from_api(web, b, depth + 1); nodes.update(a); ways.update(c)
        return nodes, ways
    r = ET.fromstring(web.get("https://api.openstreetmap.org/api/0.6/map?bbox=%f,%f,%f,%f" % box, timeout=120))
    tags = lambda x: {t.get("k"): t.get("v") for t in x.findall("tag")}
    nodes = {int(x.get("id")): (float(x.get("lat")), float(x.get("lon")), tags(x)) for x in r.findall("node")}
    ways = {int(x.get("id")): {"nodes": [int(q.get("ref")) for q in x.findall("nd")], "tags": tags(x)} for x in r.findall("way")}
    return nodes, {k: v for k, v in ways.items() if any(t in v["tags"] for t in TAGS)}

def boxes(web, box):
    """one box: Overpass first, the map server when that fails"""
    try: return from_overpass(web, box) + ("Overpass",)
    except Exception: return from_api(web, box) + ("map server",)

def area(web, box):
    nodes, ways, how = boxes(web, box)
    return {"nodes": nodes, "ways": [{"id": k, **v} for k, v in ways.items()], "how": how}

def fetch(ctx):
    """pieces of about a kilometre along the line, so a long route asks for no more than it needs"""
    C = ctx.route.C; cells = set()
    for p in C[::20]:
        for dx in (-350, 0, 350):
            for dz in (-350, 0, 350): cells.add((int((p[0] + dx) // 1400), int((p[1] + dz) // 1400)))
    todo = sorted(cells); runs = []
    for c in todo:   # neighbours in a row are asked for together
        if runs and runs[-1][-1][0] == c[0] and c[1] - runs[-1][-1][1] == 1 and len(runs[-1]) < 3: runs[-1].append(c)
        else: runs.append([c])
    nodes, ways = {}, {}; how = set(); api = False
    for r in runs:
        P = np.array([[r[0][0] * 1400, r[0][1] * 1400], [r[0][0] * 1400 + 1400, r[-1][1] * 1400 + 1400]], float); box = ctx.frame.bbox(P, 0)
        if api: n, w = from_api(ctx.web, box); h = "map server"
        else: n, w, h = boxes(ctx.web, box); api = h == "map server"
        how.add(h); nodes.update(n); ways.update(w)
    ctx.data[NAME] = {"nodes": nodes, "ways": [{"id": k, **v} for k, v in ways.items()]}
    return "%d ways and %d points from %s" % (len(ways), len(nodes), " and ".join(sorted(how)))
