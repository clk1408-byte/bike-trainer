#!/usr/bin/env python3
"""No loose road ends: every end of every side road must touch the course, a joined shape or another road, unless the map itself ends there.
test/road_ends.json lists where the map itself ends. After new map data, write it again: test/roads.py <folder with the scans> --save"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + "/../tools"); from joints import full
import numpy as np, shapely
from shapely.geometry import LineString, Point, Polygon
R = os.path.dirname(os.path.abspath(__file__)) + "/../android/assets/world/"; S = sys.argv[1] if len(sys.argv) > 1 else None; bad = 0
F = os.path.dirname(os.path.abspath(__file__)) + "/road_ends.json"; known = {} if S else json.load(open(F)); new = {}
for ride in ("champlain", "frank-kenny", "tremblant", "parkway", "moraine", "rushmore"):
    r, m = (full(json.load(open(R + ride + e + ".json", encoding="utf-8"))) for e in ("", "-map")); P = np.array(r["pts"])[:, :2]; w = max(r["half"]) / 100 if "half" in r else 6 if r.get("road") else 3.5; shapes = [LineString(P[i:i + 21]).buffer(w) for i in range(0, len(P) - 1, 20)]
    for j in m["junctions"]:
        for f in j.get("fills") or ([j["fill"]] if j.get("fill") else []):
            if len(f) > 6: shapes.append(Polygon(np.array(f).reshape(-1, 2) / 10).buffer(0))
    n0 = len(shapes); L = [(x[0], np.array(x[3]).reshape(-1, 2)) for x in m["roads"]]; shapes += [LineString(q).buffer(x / 2) for x, q in L] + [LineString(o["l"]).buffer(o["w"] / 2) for o in (r.get("props") or {}).get("over", [])]; T = shapely.STRtree(shapes); raw = None; ends = 0; loose = []
    for a in m.get("areas", []):
        if a[0] == "parking": shapes.append(Polygon(np.array(a[1][0]).reshape(-1, 2)).buffer(1))
    T = shapely.STRtree(shapes); f = "%s/add-%s/%s/sides.json" % (S, ride, ride)
    if S and os.path.exists(f): # where the map itself ends
        q = [np.array(l["line"], float) for l in json.load(open(f))["lines"]]; raw = np.array([e for l in q for e in (l[0], l[-1])])
    if not S: raw = np.array(known[ride] or [[1e9, 1e9]], float)
    new[ride] = []
    course = shapely.STRtree([LineString(P[i:i + 21]) for i in range(0, len(P) - 1, 20)])
    for k, (x, q) in enumerate(L):
        if x < 3.4: continue
        for e in (q[0], q[-1]):
            ends += 1; p = Point(*e); hit = [i for i in T.query(p.buffer(.8), predicate="intersects") if i != n0 + k]
            if hit: continue
            d = course.geometries[course.nearest(p)].distance(p)
            if raw is not None and np.hypot(*(raw - e).T).min() < 1.5:
                if d < 420: new[ride].append([round(float(v), 1) for v in e])
                continue
            if d < 415: loose.append((round(d), [round(float(v)) for v in e], x))
    print("%s: %d road ends, %d loose" % (ride, ends, len(loose)), sorted(loose)[:8]); bad += len(loose)
# Death Road's buildings: none stands in a road (tools/road_clear.py bolivia repairs it)
import gzip, struct; from road_clear import Road, houses
b = open(R + "bolivia-scan.bin", "rb").read(); n = struct.unpack("<I", b[4:8])[0]; B = json.loads(gzip.decompress(b[8:8 + n]))["build"]; r = json.load(open(R + "bolivia.json", encoding="utf-8"))
_, c = houses(Road(r["pts"], r["half"]), B, [(x[0], x[3]) for x in json.load(open(R + "bolivia-map.json", encoding="utf-8"))["roads"]]); print("bolivia: %d buildings, on a road: %s" % (len(B), c or "none")); bad += sum(c.values())
if "--save" in sys.argv: json.dump(new, open(F, "w"), separators=(",", ":"))
sys.exit(1 if bad else 0)
