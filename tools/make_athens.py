#!/usr/bin/env python3
"""The view from the stadium track: the Acropolis, Philopappos hill and Lycabettus, from real data.
Usage: tools/make_athens.py <folder>   ->  tools/world_athens.js   (only needed when the hills change)
The folder holds what was downloaded (needs numpy, tifffile and imagecodecs):
  dem.tif    Copernicus DEM GLO-30, tile N37_00_E023_00 (s3 copernicus-dem-30m)
  acro.osm   api.openstreetmap.org/api/0.6/map?bbox=23.7225,37.9695,23.7300,37.9735
  phil.osm   ...bbox=23.7195,37.9665,23.7225,37.9690
  lyc.osm    ...bbox=23.7410,37.9800,23.7460,37.9835
Each hill is kept in its own frame: x to the right and z towards you, as seen from the middle of the stadium, in
metres at true size; y is the height above the stadium floor. Where each stands on the screen is in world_stadium.js."""
import json, math, os, sys, xml.etree.ElementTree as ET
import numpy as np, tifffile

SRC = sys.argv[1] + "/"
DEM = tifffile.imread(SRC + "dem.tif"); DH, DW = DEM.shape
FLOOR, STAD = 85.0, (37.96827, 23.74108)
M_LAT, M_LON = 110950.0, 111320.0 * math.cos(math.radians(37.973))


def elev(lat, lon):
    x, y = (lon - 23.0) * DW, (38.0 - lat) * DH
    i, j = int(y), int(x); fy, fx = y - i, x - j
    return float(DEM[i, j] * (1 - fy) * (1 - fx) + DEM[i + 1, j] * fy * (1 - fx) + DEM[i, j + 1] * (1 - fy) * fx + DEM[i + 1, j + 1] * fy * fx)


def load(f):
    r = ET.parse(SRC + f).getroot()
    nodes = {n.get("id"): (float(n.get("lat")), float(n.get("lon"))) for n in r.iter("node")}
    ways = {w.get("id"): [nodes[i.get("ref")] for i in w.findall("nd") if i.get("ref") in nodes] for w in r.findall("way")}
    tags = lambda e: {t.get("k"): t.get("v") for t in e.findall("tag")}
    return r, ways, tags


class Frame:
    def __init__(self, lat, lon):
        self.lat, self.lon = lat, lon
        self.b = math.atan2((lon - STAD[1]) * M_LON, (lat - STAD[0]) * M_LAT)  # the way you look to see it

    def xz(self, p):
        e, n = (p[1] - self.lon) * M_LON, (p[0] - self.lat) * M_LAT
        return (e * math.cos(self.b) - n * math.sin(self.b), -(e * math.sin(self.b) + n * math.cos(self.b)))

    def ll(self, x, z):
        e, n = x * math.cos(self.b) - z * math.sin(self.b), -x * math.sin(self.b) - z * math.cos(self.b)
        return (self.lat + n / M_LAT, self.lon + e / M_LON)


r1 = lambda v: round(float(v), 1)
flat = lambda pts: [r1(c) for p in pts for c in p]


def inside(p, poly):
    c = False
    for (ax, ay), (bx, by) in zip(poly, poly[1:] + poly[:1]):
        if (ay > p[1]) != (by > p[1]) and p[0] < (bx - ax) * (p[1] - ay) / (by - ay) + ax:
            c = not c
    return c


def seg_dist(p, a, b):
    ax, ay = a; dx, dy = b[0] - ax, b[1] - ay
    t = max(0, min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy or 1)))
    return math.hypot(p[0] - ax - t * dx, p[1] - ay - t * dy)


def simplify(pts, tol):
    if len(pts) < 3:
        return pts
    d = [seg_dist(p, pts[0], pts[-1]) for p in pts[1:-1]]
    i = int(np.argmax(d)) + 1
    if d[i - 1] <= tol:
        return [pts[0], pts[-1]]
    return simplify(pts[:i + 1], tol)[:-1] + simplify(pts[i:], tol)


def ring_simplify(pts, tol):
    if pts[0] == pts[-1]:
        pts = pts[:-1]
    if len(pts) < 5:
        return pts
    k = max(range(len(pts)), key=lambda i: math.dist(pts[0], pts[i]))
    return simplify(pts[:k + 1], tol)[:-1] + simplify(pts[k:] + pts[:1], tol)[:-1]


def grid(fr, wx, wz, step, lower=None):
    nx, nz = int(2 * wx / step) + 1, int(2 * wz / step) + 1
    h = []
    for j in range(nz):
        for i in range(nx):
            x, z = -wx + i * step, -wz + j * step
            v = elev(*fr.ll(x, z)) - FLOOR
            if lower:
                v = lower(x, z, v)
            # sinks into the city at its edge, so that no hill ends in a wall
            edge = max(abs(x) / wx, abs(z) / wz)
            if edge > .72:
                v *= max(0, 1 - (edge - .72) / .28)
            h.append(int(round(v * 2)))
    return {"x0": -wx, "z0": -wz, "s": step, "nx": nx, "nz": nz, "h": h}  # half metres


# ---------- the Acropolis ----------
root, ways, tags = load("acro.osm")
A = Frame(37.9715, 23.7263)
rels = {(tags(r).get("name:en") or ""): r for r in root.findall("relation")}


def rings(rel, role):
    seg = [list(ways[m.get("ref")]) for m in rel.findall("member") if m.get("type") == "way" and m.get("role") == role and m.get("ref") in ways]
    out = []
    while seg:
        cur = seg.pop(0)
        while cur[0] != cur[-1]:
            for k, s in enumerate(seg):
                if s[0] == cur[-1]:
                    cur += s[1:]; seg.pop(k); break
                if s[-1] == cur[-1]:
                    cur += s[::-1][1:]; seg.pop(k); break
            else:
                break
        out.append(cur)
    return out


outer = max(rings(rels["Acropolis walls"], "outer"), key=len)
# the wall is mapped as a thin band, open at the gate: its outer face is the run of points that shuts in the most ground
band = [A.xz(p) for p in outer[:-1]]; twice = band + band
area = lambda q: abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1]))) / 2
best = max((area(twice[i:i + n]), i, n) for i in range(len(band)) for n in range(len(band) // 4, len(band) * 3 // 4))
wall = simplify(twice[best[1]:best[1] + best[2]], 1.2)
# even steps along the wall, for the rock under it
ring = []
for a, b in zip(wall, wall[1:] + wall[:1]):
    n = max(1, int(math.dist(a, b) // 9))
    ring += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n)]
if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1])) < 0:
    ring = ring[::-1]


def east(p):  # metres east of the middle, to give the top its real slope up from the gate
    return (A.ll(*p)[1] - A.lon) * M_LON


PLAT = [(-170, 137), (-130, 142), (-80, 146), (-20, 149), (30, 151), (90, 150), (160, 148)]
plat = lambda p: float(np.interp(east(p), [a for a, _ in PLAT], [b for _, b in PLAT])) - FLOOR
foot = lambda p: elev(*A.ll(*p)) - FLOOR


def under(x, z, v):  # the ground stays below the walls and inside them
    d = min(seg_dist((x, z), a, b) for a, b in zip(ring, ring[1:] + ring[:1]))
    base = plat((x, z)) - 16
    if inside((x, z), ring):
        return min(v, base)
    return min(v, base + max(0, d - 12) * .3) if d < 45 else v


acro = grid(A, 290, 270, 11, under)
acro["ring"] = [[r1(x), r1(z), r1(plat((x, z))), r1(max(0, min(plat((x, z)) - 14, foot((x, z)))))] for x, z in ring]

# the buildings: every part that is mapped in three dimensions
NAMES = {"Parthenon": 151, "Erechtheum": 148, "Propylaea": 145, "Athena Nike Temple": 143}
boxes = {}
for w in root.findall("way"):
    n = tags(w).get("name:en")
    if n in NAMES:
        boxes[n] = [A.xz(p) for p in ways[w.get("id")]]
for n in ("Propylaea", "Athena Nike Temple"):
    boxes[n] = [A.xz(p) for ring_ in rings(rels[n], "outer") for p in ring_]


def num(v, d=None):
    try:
        return float(str(v).split()[0])
    except (ValueError, IndexError):
        return d


parts, seen = [], {k: 0 for k in NAMES}
items = [(w, [ways[w.get("id")]], []) for w in root.findall("way")] + [(r, rings(r, "outer"), rings(r, "inner")) for r in root.findall("relation")]
for el, outs, inns in items:
    t = tags(el)
    if "building:part" not in t or t["building:part"] == "no" or not outs or len(outs[0]) < 4:
        continue
    for out in outs:
        pts = [A.xz(p) for p in out]
        cx, cz = np.mean(pts, 0)
        if not inside((cx, cz), ring):
            continue
        near = None
        for n, b in boxes.items():
            xs, zs = [p[0] for p in b], [p[1] for p in b]
            d = math.hypot(max(min(xs) - cx, 0, cx - max(xs)), max(min(zs) - cz, 0, cz - max(zs)))
            if d < 6 and (near is None or d < near[0]):
                near = (d, n)
        base = (NAMES[near[1]] - FLOOR) if near else plat((cx, cz))
        if near:
            seen[near[1]] += 1
        y1 = num(t.get("height"), 5.0); y0 = num(t.get("min_height"), 0.0)
        if y1 <= y0:
            continue
        xs, zs = [p[0] for p in pts], [p[1] for p in pts]
        size = max(max(xs) - min(xs), max(zs) - min(zs))
        col = (t.get("building:colour") or "").lower()
        p = {"y": [r1(base + y0), round(base + y1, 2)]}
        if size < 3 and len(pts) > 8:  # a column drum or capital
            p["c"] = [r1(cx), r1(cz), round(size / 2, 2)]
        else:
            q = ring_simplify(pts, .12 if size < 3 else .35)
            if len(q) < 3:
                continue
            p["p"] = [flat(q)] + [flat(ring_simplify([A.xz(v) for v in h], .35)) for h in inns if h]
            rh = num(t.get("roof:height"))
            if near and near[1] == "Parthenon" and t.get("roof:shape") == "skillion" and rh and not t.get("roof:direction"):
                p["g"] = r1(rh)  # half a gable: falls away from the middle line of the temple
            if t.get("roof:shape") == "skillion" and rh and t.get("roof:direction"):
                d = math.radians(num(t["roof:direction"], 0))  # downhill, from north
                e, n_ = math.sin(d), math.cos(d)
                p["r"] = [r1(rh), round(e * math.cos(A.b) - n_ * math.sin(A.b), 3), round(-(e * math.sin(A.b) + n_ * math.cos(A.b)), 3)]
        if near and near[1] == "Parthenon":
            p["t"] = 1
        parts.append(p)

# the other temples and the gate are mapped as outlines only: walls to their real height, and the porches that tell the Erechtheum apart
def block(pts, y0, y1, holes=()):
    parts.append({"y": [r1(y0), r1(y1)], "p": [flat(ring_simplify(pts, .3))] + [flat(ring_simplify(h, .3)) for h in holes]})


for n, high in (("Propylaea", 8.5), ("Athena Nike Temple", 6.5)):
    for q in rings(rels[n], "outer"):
        block([A.xz(v) for v in q], NAMES[n] - FLOOR - 1, NAMES[n] - FLOOR + high)
ere = [w for w in root.findall("way") if tags(w).get("name:en") == "Erechtheum"][0]
pts = ring_simplify([A.xz(p) for p in ways[ere.get("id")]], .3); base = NAMES["Erechtheum"] - FLOOR
block(pts, base - 3, base + 7.5); block(pts, base + 7.5, base + 8.3)
ll = [A.ll(*p) for p in pts]; lat = [p[0] for p in ll]; lon = [p[1] for p in ll]
at = lambda e, n: A.xz((min(lat) + n / M_LAT, min(lon) + e / M_LON))  # metres east and north of its south-west corner
E, N_ = (max(lon) - min(lon)) * M_LON, (max(lat) - min(lat)) * M_LAT
for k in range(6):  # the six Ionic columns of the east porch
    x, z = at(E + 1, N_ * .2 + k * N_ * .11)
    parts.append({"y": [r1(base), r1(base + 6.6)], "c": [r1(x), r1(z), .36]})
for e, n in [(E * .22 + k * 2.1, 0) for k in range(4)] + [(E * .22, 2), (E * .22 + 6.3, 2)]:  # the caryatids
    x, z = at(e, n - 1.5)
    for y0, y1, r in ((0, 1.8, .7), (1.8, 2.8, .3), (2.8, 3.6, .42), (3.6, 4.1, .24)):
        parts.append({"y": [r1(base + y0), r1(base + y1)], "c": [r1(x), r1(z), r]})
block([at(E * .22 - 1, -2.6), at(E * .22 + 7.4, -2.6), at(E * .22 + 7.4, 1.5), at(E * .22 - 1, 1.5)], base + 4.1, base + 5)
acro["parts"] = parts
acro["base"] = NAMES["Parthenon"] - FLOOR


def trees(fr, g, n, seed, keep):
    rnd = np.random.default_rng(seed); out = []
    while len(out) < n:
        x, z = rnd.uniform(g["x0"] * .9, -g["x0"] * .9), rnd.uniform(g["z0"] * .9, -g["z0"] * .9)
        i, j = (x - g["x0"]) / g["s"], (z - g["z0"]) / g["s"]
        a, b = int(i), int(j); fx, fz = i - a, j - b; h, nx = g["h"], g["nx"]
        y = ((h[b * nx + a] * (1 - fx) + h[b * nx + a + 1] * fx) * (1 - fz) + (h[(b + 1) * nx + a] * (1 - fx) + h[(b + 1) * nx + a + 1] * fx) * fz) / 2
        if keep(x, z, y):
            out.append([int(round(x)), r1(y), int(round(z))])
    return out


acro["trees"] = trees(A, acro, 1300, 1, lambda x, z, y: not inside((x, z), ring) and min(math.dist((x, z), p) for p in ring) > 16 and y < plat((x, z)) - 18)

# ---------- Philopappos hill and its monument ----------
P = Frame(37.96738, 23.72137)
phil = grid(P, 190, 190, 13)
proot, pways, ptags = load("phil.osm")
m = [P.xz(p) for p in pways["442128059"]]
phil["mon"] = {"p": flat(ring_simplify(m, .3)), "y": r1(elev(P.lat, P.lon) - FLOOR)}
phil["trees"] = trees(P, phil, 700, 2, lambda x, z, y: math.hypot(x, z) > 28)

# ---------- Lycabettus ----------
L = Frame(37.98185, 23.74340)
lyc = grid(L, 400, 330, 16)
lroot, lways, ltags = load("lyc.osm")
blocks = []
for w in lroot.findall("way"):
    t = ltags(w); pts = [L.xz(p) for p in lways[w.get("id")]]
    if "building" not in t or len(pts) < 4:
        continue
    cx, cz = np.mean(pts, 0)
    if math.hypot(cx, cz) < 70:
        blocks.append({"p": flat(ring_simplify(pts, .5)), "y": r1(elev(*L.ll(cx, cz)) - FLOOR)})
lyc["blocks"] = blocks
lyc["top"] = r1(elev(L.lat, L.lon) - FLOOR)
lyc["trees"] = trees(L, lyc, 1500, 3, lambda x, z, y: 25 < y < lyc["top"] - 30)

out = os.path.dirname(os.path.abspath(__file__)) + "/world_athens.js"
with open(out, "w") as f:
    f.write("/* ---------- Made by tools/make_athens.py, do not edit. The Acropolis, Philopappos hill and Lycabettus: shapes (c) OpenStreetMap contributors (ODbL),\n"
            "   heights from the Copernicus DEM GLO-30 ---------- */\nconst ATHENS=" + json.dumps({"acro": acro, "phil": phil, "lyc": lyc}, separators=(",", ":")) + ";\n")
print("parts", len(parts), seen, "ring", len(ring), "lyc buildings", len(blocks), "KB", os.path.getsize(out) // 1024, "top", lyc["top"])
