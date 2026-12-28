#!/usr/bin/env python3
"""The draft builder without any download: a made-up town is built and read back. Run: python tools/draft/test_draft.py"""
import base64, gzip, json, math, os, struct, sys, tempfile
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import draft, geo, check_course, pack, report, route
from sources import buildings, sun

n = 0
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)

# a loop of about 1.2 km, a street along one side of it, a house, a pond, a path, a power line
frame = geo.Frame(45.5, -75.6)
def ll(x, z): la, lo = frame.ll(x, z); return la, lo
nodes, ways, ids = {}, [], [0]
def way(pts, **tags):
    q = []
    for x, z in pts:
        ids[0] += 1; la, lo = ll(x, z); nodes[ids[0]] = (la, lo, {}); q.append(ids[0])
    if pts[0] == pts[-1]: q[-1] = q[0]
    ways.append({"id": len(ways) + 1, "nodes": q, "tags": tags})
loop = [(0, 0), (400, 0), (400, 200), (0, 200), (0, 0)]
way(loop, highway="residential", name="Oval Road", maxspeed="40")
way([(20, 40), (32, 40), (32, 52), (20, 52), (20, 40)], building="house")
way([(150, 60), (250, 60), (250, 140), (150, 140), (150, 60)], natural="water")
way([(10, -9), (390, -9)], highway="footway")
way([(-40, -30), (450, -30)], power="line")
nodes[10001] = (*ll(200, -5), {"highway": "street_lamp"})
osm = {"nodes": nodes, "ways": ways}

# names, chains and tracing
check("accents and hyphens don't matter", route.plain("Circuit Gilles-Villeneuve") == route.plain("circuit gilles villeneuve"))
check("ways are joined into one loop", route.chains([([1, 2, 3], True), ([3, 4, 1], True)])[0] in ([1, 2, 3, 4, 1], [3, 4, 1, 2, 3]))
P, own = route.trace_name(osm, "oval road"); check("traced by name", own == {1} and len(P) == 5)
Q = route.trace_via(osm, frame, [ll(5, 0), ll(400, 195)]); d = np.hypot(*np.diff(frame.xz(Q[:, 0], Q[:, 1]), axis=0).T).sum(); check("traced through points", 590 < d <= 610, d)
with tempfile.TemporaryDirectory() as tmp:
    g = os.path.join(tmp, "a.gpx"); open(g, "w").write('<gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Oval</name><trkseg>' + "".join('<trkpt lat="%f" lon="%f"><ele>50</ele></trkpt>' % ll(x, z) for x, z in loop) + "</trkseg></trk></gpx>")
    class A: gpx, name, track, via, reverse, laps = g, None, None, None, False, 3
    name, fr, line, how = draft.the_line(A, None)
    check("the file's name", name == "Oval"); check("three laps", abs(line.D[-1] - 3600) < 15, line.D[-1])
    ctx = draft.Context(name, fr, line, None, 7); ctx.how = how; frame = fr
    la = {k: (*fr.ll(*fr.xz(v[0], v[1])[0]), v[2]) for k, v in nodes.items()}
    ctx.data["osm"] = {"nodes": la, "ways": ways}
    ride, mp, scan, s, lap = pack.build(ctx, say=lambda t: None)
    check("length with laps", abs(s["length_km"] - 3.6) < .02, s["length_km"]); check("a loop", s["loop"])
    check("one point per 5 m", abs(len(ride["pts"]) - 721) <= 3, len(ride["pts"])); check("half widths and lean for each", len(ride["half"]) == len(ride["bank"]) == len(ride["pts"]))
    check("height from the file", abs(ride["pts"][100][2] - 50) < .5)
    check("scan file", scan[:4] == b"SCN1"); m = struct.unpack("<I", scan[4:8])[0]; H = json.loads(gzip.decompress(scan[8:8 + m])); at = 8 + m
    near = 0
    for t in H["tiles"]:   # in the order the app reads them
        for k, side in (("g8", 65), ("g2", 257), ("g1", 513), ("t", 0), ("w", 0)):
            if k not in t: continue
            raw = gzip.decompress(scan[at:at + t[k]]); at += t[k]
            if side:
                h = check_course.grid(raw, side, side, .05)[0] + t["b"]; ok = np.isfinite(h)
                if k == "g1" and ok.any(): near += 1; check("ground near the road at its height", abs(np.nanmedian(h) - 49.85) < .3, np.nanmedian(h))
    check("ground in 1 m squares", near > 0)
    for f in ("far40", "far120"):
        at += H["far"][f]["n"] + H["far"][f].get("c", 0)
    check("nothing left over", at == len(scan), (at, len(scan)))
    check("water piece", H["water"] and abs(H["water"][0][0] - 50) < 2)
    check("house", s["buildings"] == 1 and mp["build"][0][0] == "house"); check("power line", s["power_lines"] == 1); check("lamp counted", s["lamps"] == 1)
    life = mp["life"]; check("cars on a street", life["flow"][0][2] > 0 and life["speed"][0][2] == 40, life["flow"]); check("walkers where the path is", life["walk"] and abs(abs(life["walk"][0][2]) - 9) < 2, life["walk"])
    check("the ride file is plain numbers", json.dumps({"r": ride, "m": mp}, allow_nan=False))
    ctx.sources.append({"name": "osm", "status": "read", "found": "made up", "credit": ""}); report.write(tmp, ctx, s, lap, len(scan))
    text = open(os.path.join(tmp, "report.md"), encoding="utf-8").read(); check("report", "## Real data" in text and "## Guessed" in text and "## Missing" in text)
    json.load(open(os.path.join(tmp, "scene.json"), encoding="utf-8"))

# a line that does not close goes there and back
C, _ = route.resample(np.array([(0., 0.), (300., 0.)])); ln = draft.Line(C, np.full(len(C), 50.), 2); ln.ways = None
ctx = draft.Context("Straight", geo.Frame(45.5, -75.6), ln, None, 7); r = pack.build(ctx, say=lambda t: None)[3]; check("there and back, twice", abs(r["length_km"] - 1.2) < .02, r["length_km"])

ring = np.array([[0., 0.], [0., 1.], [1., 1.], [0., 0.]]); w = b"\x01" + struct.pack("<II", 3, 1) + struct.pack("<I", 4) + ring.astype("<f8").tobytes()
check("outline from well-known binary", np.allclose(buildings.wkb_rings(w)[0], ring))
up, az = sun.position(45.5, -75.6, 6, 17.0); check("noon sun in June", 65 < up < 70 and 165 < az < 200, (up, az))
print("Draft builder: %d checks passed" % n)
