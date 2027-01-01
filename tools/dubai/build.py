"""The Palm, Dubai: the outer crescent's seaside boardwalk -> the app's ride files.
python3 tools/dubai/build.py LINE.gpx OSM_CACHE_DIR OVERTURE.pkl DRAFT_TOOLS_DIR OUT_DIR
LINE.gpx: a recorded run, a point about every 100 m. OSM_CACHE_DIR: OpenStreetMap XML round the line (the private draft tool's
cache after one run on LINE.gpx). OVERTURE.pkl: made by tools/dubai/fetch.py. Positions in the output are metres (x east, z south)."""
import glob, json, math, os, pickle, random, re, sys, zlib, base64
import xml.etree.ElementTree as ET
import numpy as np, cv2
from scipy.spatial import cKDTree
SRC, CACHE, OV, DRAFT, OUT = sys.argv[1:6]
sys.path.insert(0, DRAFT); import geo, pack

G = np.array([tuple(map(float, m)) for m in re.findall(r'lat="([-\d.]+)" lon="([-\d.]+)"', open(SRC).read())])
fr = geo.Frame(*G[0]); rnd = random.Random(63)
def xz(ll): ll = np.array(ll, float); return fr.xz(ll[:, 0], ll[:, 1])
def xzl(q): return fr.xz(q[:, 1], q[:, 0])   # Overture: lon, lat

nodes, ways = {}, {}
for f in glob.glob(CACHE + "/*"):
    if b"<osm" not in open(f, "rb").read(200): continue
    x = ET.parse(f).getroot()
    for n in x.findall("node"): nodes[n.get("id")] = (float(n.get("lat")), float(n.get("lon")))
    for w in x.findall("way"): ways[w.get("id")] = ([n.get("ref") for n in w.findall("nd")], {c.get("k"): c.get("v") for c in w.findall("tag")})
def way_xz(refs):
    q = [nodes[n] for n in refs if n in nodes]
    return xz(q) if q else np.zeros((0, 2))
def dense(q, step=2.0):
    D = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; s = np.arange(0, D[-1], step)
    return np.c_[np.interp(s, D, q[:, 0]), np.interp(s, D, q[:, 1])], D[-1]

# ---- the line: on the mapped boardwalk, and on the road where the run crossed the two bridges
walk, road, deck = [], [], []
for refs, t in ways.values():
    q = way_xz(refs)
    if len(q) < 2: continue
    h = t.get("highway", "")
    if h in ("footway", "path") and re.search("Boardwalk|Broadwalk", t.get("name", "") + t.get("name:en", "")): walk.append(dense(q)[0])
    if h.replace("_link", "") in ("primary", "secondary", "tertiary") and t.get("bridge", "no") != "no": deck.append(dense(q)[0])
W, K = cKDTree(np.concatenate(walk)), cKDTree(np.concatenate(deck))
P, _ = dense(xz(G), 5.0)
Q = P.copy(); onbr = np.zeros(len(P), bool)
dw, iw = W.query(P); dk, ik = K.query(P)
for i in range(len(P)):
    if dw[i] < 30: Q[i] = W.data[iw[i]]
    elif dk[i] < 30: Q[i] = K.data[ik[i]]; onbr[i] = True
from scipy.ndimage import uniform_filter1d, binary_closing
for _ in range(2): Q = np.c_[uniform_filter1d(Q[:, 0], 5, mode="nearest"), uniform_filter1d(Q[:, 1], 5, mode="nearest")]
C, L = dense(Q, 5.0)
D = np.r_[0, np.cumsum(np.hypot(*np.diff(C, axis=0).T))]; L = float(D[-1]); n = len(C)
onbr = binary_closing(onbr[np.minimum(cKDTree(Q).query(C)[1], len(Q) - 1)], iterations=6)
br = [(float(D[a]), float(D[b - 1])) for a, b in np.flatnonzero(np.diff(np.r_[0, onbr.astype(np.int8), 0])).reshape(-1, 2) if D[b - 1] - D[a] > 100]
print("length %.0f m, bridges" % L, [(round(a), round(b)) for a, b in br])

# ---- heights above the sea (the water lies at -1.5): the boardwalk level, and a hump over each bridge, as the run's watch saw them
H = np.full(n, 1.2)
for a, b in br:
    t = np.clip((D - (a - 20)) / (b - a + 40), 0, 1); H += 5.6 * np.sin(np.pi * t) ** 2

ov = pickle.load(open(OV, "rb"))
# ---- land and sea, from the coastline
polys = [[xzl(r) for r in q["rings"]] for q in ov["land"]]
lo = C.min(0) - 14500; ws = 6.0; size = int((C.max(0) - C.min(0) + 29000).max() // ws) + 1
land = np.zeros((size, size), np.uint8)
for rings in polys: cv2.fillPoly(land, [np.round((rings[0] - lo) / ws).astype(np.int32)], 1)
onT = cKDTree(C)
T_ = C[np.minimum(np.arange(n) + 2, n - 1)] - C[np.maximum(np.arange(n) - 2, 0)]; T_ = T_ / np.linalg.norm(T_, axis=1)[:, None]
def at_land(X, Z):
    i = np.clip(np.round((X - lo[0]) / ws).astype(int), 0, size - 1); j = np.clip(np.round((Z - lo[1]) / ws).astype(int), 0, size - 1); out = land[j, i] > 0
    d, k = onT.query(np.c_[np.ravel(X), np.ravel(Z)], distance_upper_bound=45); ok = k < n; k = np.minimum(k, n - 1)
    right = -T_[k, 1] * (np.ravel(X) - C[k, 0]) + T_[k, 0] * (np.ravel(Z) - C[k, 1])
    return out & ~(ok & (right < -7)).reshape(np.shape(X))   # the sea comes up to the rocks, just left of the way
class Ground:
    fine = []
    def grid(s, x0, z0, nx, nz, step):
        X, Z = np.meshgrid(x0 + np.arange(nx) * step, z0 + np.arange(nz) * step); return np.where(at_land(X, Z), 0.9, -2.6).astype("f4")
    def above(s, *a): return None
class Cover:
    def grid(s, x0, z0, nx, nz, step):
        X, Z = np.meshgrid(x0 + np.arange(nx) * step, z0 + np.arange(nz) * step); return np.where(at_land(X, Z), 50, 80).astype("u1")

# ---- under a bridge there is water, not a bank
def over_water(x, z):
    _, i = onT.query(np.c_[x.ravel(), z.ravel()]); i = np.minimum(i, n - 1)
    return (onbr[i] & ~at_land(x.ravel(), z.ravel())).reshape(x.shape)
plain = pack.terrain
def terrain(ground, rd, wet, x0, z0, m, step):
    h, d = plain(ground, rd, wet, x0, z0, m, step)
    X, Z = np.meshgrid(x0 + np.arange(m) * step, z0 + np.arange(m) * step)
    # left of the way the bank drops at once, so the rocks and the water show past the rail
    _, k = onT.query(np.c_[X.ravel(), Z.ravel()]); k = np.minimum(k, n - 1)
    right = (-T_[k, 1] * (X.ravel() - C[k, 0]) + T_[k, 0] * (Z.ravel() - C[k, 1])).reshape(X.shape)
    bank = H[k].reshape(X.shape) - .2 - np.clip(-right - 3.6, 0, None) * .6
    h = np.where((right < -3.4) & (d < 40), np.minimum(h, np.maximum(bank, -3.2)), h)
    return np.where(over_water(X, Z), -3.2, h), d
pack.terrain = terrain

# ---- the draft tool writes the ground; the line, its height and width are ours
class Line: lap = C; laps = 1
class Ctx:
    route = Line(); data = {"elevation": Ground(), "landcover": Cover()}; credits = []; name = "The Palm, Dubai"
    def note(s, t): print(t)
    sources = []
pack.course = lambda ctx, osm: (C, H, np.full(n, 6.0), [{"bridge": "yes"} if onbr[i] else {} for i in range(n)], [""] * n, False, "ours")
class Osm:
    def __init__(s, ctx): s.ways, s.points, s.nodes = [], [], {}
    def lines(s, f): return []
    def areas(s, f): return []
pack.Osm = Osm
pack.extras = lambda ctx, osm, road_, C_, D_, tags, names: ({"signs": [], "decks": [[round(a, 1), round(b, 1)] for a, b in br]}, [])
pack.life = lambda ctx, osm, road_, C_, D_, W_, tags, loop: ({}, {})
ride, mp, scan, summary, _ = pack.build(Ctx(), tree_room=0)

# ---- the roads beside the way: Crescent Road's carriageways, and the others near by
roads = []
for refs, t in ways.values():
    h = t.get("highway", "").replace("_link", "")
    if h not in ("trunk", "primary", "secondary", "tertiary", "residential", "unclassified", "service") or t.get("tunnel", "no") != "no": continue
    q = way_xz(refs)
    if len(q) < 2: continue
    p, ln = dense(q, 6.0)
    if len(p) < 2: continue
    d = onT.query(p)[0]
    big = h in ("trunk", "primary", "secondary", "tertiary")
    if d.min() > (900 if big else 160) or (h == "service" and ln < 60): continue
    roads.append([1 if big else 0] + [round(float(v), 1) for v in np.r_[p[::2], p[-1:]].ravel()])

# how far to the right the nearest big road runs, every 20 m (0: none near)
big = np.concatenate([dense(np.array(r[1:]).reshape(-1, 2), 3.0)[0] for r in roads if r[0] and len(r) > 3]); BT = cKDTree(big)
ro = []
for s_ in np.arange(0, L, 20.0):
    i = min(n - 1, int(np.searchsorted(D, s_))); right = np.array([-T_[i, 1], T_[i, 0]]); best = 0
    for o in np.arange(7.0, 45.0, 1.0):
        if BT.query(C[i] + right * o)[0] < 2.5: best = float(o); break
    ro.append(best)

# ---- buildings. Heights the map lacks are estimates by kind of place
HOTEL = [((25.0990, 55.1310), 15, 0xe6d3ad, 0xb5654a), ((25.0985, 55.1240), 28, 0xe3cfa8, 0x6f8a83), ((25.0988, 55.1200), 25, 0xe9d6b4, 0xb98a64),
         ((25.1010, 55.1150), 22, 0xf0e8da, 0xcfc7b6), ((25.1065, 55.1118), 27, 0xf6f5f1, 0xd8d8d4), ((25.1082, 55.1100), 30, 0xf4f3ef, 0xcfd0cd),
         ((25.1115, 55.1095), 23, 0xefe3cb, 0x8f9a8c), ((25.1150, 55.1095), 27, 0xeee7d8, 0x8b8f92), ((25.1230, 55.1105), 18, 0xd9b48c, 0xb98a64),
         ((25.1403, 55.1350), 20, 0xd8c4a4, 0x6d5340), ((25.1405, 55.1415), 30, 0xf0ede6, 0xcfc9bd), ((25.1347, 55.1505), 24, 0xf4f0e8, 0xbfc4c6),
         ((25.1365, 55.1495), 22, 0xdcc6a0, 0xc6b394), ((25.1290, 55.1533), 14, 0xe4c79a, 0x5b4030), ((25.1225, 55.1537), 26, 0xefe6d4, 0xd6cbb6)]
H_AT = [(xz([h[0]])[0], h[1], h[2], h[3]) for h in HOTEL]
atl = xz([(25.1304, 55.1170)])[0]; royal = xz([(25.1382, 55.1277)])[0]; ptower = xz([(25.1139, 55.1399)])[0]
blocks, tall, parents = [], [], {q.get("building_id") for q in ov["parts"]}
def area(q): return abs(float(np.dot(q[:, 0], np.roll(q[:, 1], -1)) - np.dot(q[:, 1], np.roll(q[:, 0], -1)))) / 2
for b in ov["near"] + ov["parts"]:
    q = xzl(b["rings"][0])
    if np.allclose(q[0], q[-1]): q = q[:-1]
    if len(q) < 3: continue
    c = q.mean(0); d, i = onT.query(c); a = area(q)
    part = "building_id" in b and b.get("building_id")
    h = b.get("height") or (b.get("num_floors") or 0) * 3.3
    if not part and b["id"] in parents: continue
    if np.hypot(*(c - atl)) < 210 and a > 500: continue    # Atlantis is drawn by hand in tools/world_palm.js
    if np.hypot(*(c - ptower)) < 45 and h > 150: continue  # and so is the Palm's tower
    if a < 40 or d > 1700 or onT.query(q)[0].min() < 7: continue
    seed = zlib.crc32(b["id"].encode())
    if np.hypot(*(c - royal)) < 240 and (part or h > 60):  # its stacked blocks are mapped one by one
        blocks.append([round(h or 40), round(float(b.get("min_height") or 0)), 0xd9d6cd, 1, 0] + [round(float(v), 1) for v in q.ravel()]); continue
    hp = next((x for x in sorted(H_AT, key=lambda x: np.hypot(*(c - x[0]))) if np.hypot(*(c - x[0])) < 260 and d < 330 and a > 260), None)
    if hp: h = h or hp[1] * rnd.uniform(.82, 1.05); col, roof = hp[2], hp[3]
    else:
        col = [0xe8d8bc, 0xefe6d6, 0xdcc3a0, 0xd9b99a, 0xf1ece2][seed % 5]; roof = [0xb4664a, 0xa85a40, 0xc27a56, 0xcfc4b0][seed % 4] if a < 600 else 0xc9c1b2
        h = h or (7 + seed % 3 if a < 500 else 11 + seed % 8)
    if d > 220:   # far off: a plain box each
        if a < 120 and d > 700: continue
        q = cv2.boxPoints(cv2.minAreaRect(q.astype(np.float32))).astype(float)
    else:
        if len(q) > 14: q = cv2.approxPolyDP(q.astype(np.float32), 1.5, True)[:, 0].astype(float)
        if len(q) > 24: q = q[:: len(q) // 24 + 1]
    if len(q) < 3: continue
    style = 1 if h >= 55 else 0
    if style and not hp: col = [0x9db7c9, 0xcfd8dc, 0xbcc9ce, 0xd9d2c4][seed % 4]
    blocks.append([round(float(h), 1), 0, col, style, roof] + [round(float(v), 1) for v in q.ravel()])

# ---- the skyline across the water: the towers of the Marina and of the city, as plain prisms. [height, x, z, w, d, angle]
sky = []
for b in ov["tall"]:
    q = xzl(b["rings"][0]); c = q.mean(0); h = float(b["height"])
    if onT.query(c)[0] < 1700 or np.hypot(*(c - xz([(25.1412, 55.1856)])[0])) < 150 or np.hypot(*(c - xz([(25.197197, 55.274376)])[0])) < 200 or np.hypot(*(c - xz([(25.08, 55.1238)])[0])) < 180: continue
    if area(q) < 150: continue
    (cx, cz), (w, d), ang = cv2.minAreaRect(q.astype(np.float32))
    sky.append([round(h), round(float(cx)), round(float(cz)), round(max(14, min(w, 60))), round(max(14, min(d, 60))), round(math.radians(ang), 2)])

# ---- gardens between the road and the lagoon: where palms may stand
built = [np.array(b[5:]).reshape(-1, 2) for b in blocks]
lo2 = C.min(0) - 250; W2, H2 = (C.max(0) - C.min(0) + 500).astype(int)
mask = np.zeros((H2, W2), np.uint8)
for q in built: cv2.fillPoly(mask, [np.round(q - lo2).astype(np.int32)], 1); cv2.polylines(mask, [np.round(q - lo2).astype(np.int32)], True, 1, 5)
for r in roads: cv2.polylines(mask, [np.round(np.array(r[1:]).reshape(-1, 2) - lo2).astype(np.int32)], False, 1, 14 if r[0] else 7)
garden = []
def right_of(i):
    t = C[min(i + 2, n - 1)] - C[max(i - 2, 0)]; t = t / (np.linalg.norm(t) or 1); return np.array([-t[1], t[0]])
for i in range(0, n, 2):
    if onbr[i]: continue
    for _ in range(2):
        q = C[i] + right_of(i) * rnd.uniform(26, 130) + (rnd.uniform(-5, 5), rnd.uniform(-5, 5))
        x, z = (q - lo2).astype(int)
        if 0 <= x < W2 and 0 <= z < H2 and not mask[z, x] and at_land(q[0], q[1]) and onT.query(q)[0] > 24: garden.extend([round(float(q[0]), 1), round(float(q[1]), 1)])

marks = {k: [round(float(v)) for v in xz([p])[0]] for k, p in {"atlantis": (25.13085, 55.11715), "royal": (25.1382, 55.1277), "burj": (25.141291, 55.185339),
         "khalifa": (25.197197, 55.274376), "wheel": (25.08, 55.12375), "ptower": (25.1139, 55.1399)}.items()}
ride.update(name="The Palm, Dubai", theme="a seaside boardwalk in the early morning", season="summer", version=1,
            road={"edge": [[0, round(L + 10, 1), "none"]], "centre": [[0, round(L + 10, 1), "none"]], "gaps": []},
            half=[400] * len(ride["pts"]), lane=1.2, weekend={"ends": []},
            fine=[[round(L - .1, 1), round(L - .1, 1)], [round(L - 4, 1), round(L, 1)]],   # where the people on the way turn round
            palm={"bridges": [[round(a), round(b)] for a, b in br], "roads": roads, "blocks": blocks, "sky": sky, "garden": garden, "ro": ro, "marks": marks})
bare, at_ = [], 0.0   # no centre line on the planks; the road over the bridges keeps its yellow one
for a, b in br: bare.append([at_, round(a, 1)]); at_ = round(b, 1)
bare.append([at_, round(L + 10, 1)])
ride["props"] = {"signs": [], "bare": bare, "decks": [[round(a, 1), round(b, 1)] for a, b in br], "rails": [], "wires": []}
mp["build"], mp["roads"], mp["areas"], mp["names"], mp["water"] = [], [], [], [], mp.get("water", [])
mp.pop("life", None)
mp["credit"] = ("Map data: OpenStreetMap contributors, ODbL. Buildings and coastline: Overture Maps Foundation, ODbL.")
open(OUT + "/dubai-scan.bin", "wb").write(scan); ride["scan"] = "dubai-scan.bin"
for name, o in (("dubai.json", ride), ("dubai-map.json", mp)):
    open(OUT + "/" + name, "w").write(json.dumps(o, ensure_ascii=False, separators=(",", ":")))
print("buildings %d, towers far off %d, roads %d, garden palms %d, scan %.1f MB" % (len(blocks), len(sky), len(roads), len(garden) // 2, len(scan) / 1e6))
