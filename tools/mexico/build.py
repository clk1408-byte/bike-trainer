"""Mexico City, the Sunday ride: draft pack + open-map data -> the app's ride files. Run line.py and buildings.py first.
python build.py DRAFT.json BUILDINGS.pkl LINE.gpx OSM_CACHE_DIR OUT_DIR
All positions in the output are in the draft's metres (x east, z south)."""
import base64, glob, json, math, os, pickle, random, re, sys, zlib
import xml.etree.ElementTree as ET
import numpy as np, cv2
from scipy.spatial import cKDTree
sys.path.insert(0, os.environ.get("DRAFT_TOOLS", "/tmp/dt/tools/draft"))
import geo
draft, ovf, gpx, cache, out = sys.argv[1:6]
p = json.load(open(draft)); r, m = p["route"], p["map"]; ov = pickle.load(open(ovf, "rb"))
first = re.search(r'lat="([-\d.]+)" lon="([-\d.]+)"', open(gpx).read()); fr = geo.Frame(float(first[1]), float(first[2]))
def xz(la, lo): return fr.xz(np.array(la, float), np.array(lo, float))
def at1(la, lo): return [round(float(v), 1) for v in xz([la], [lo])[0]]
line = np.array([q[:2] for q in r["pts"]], float); D = np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))]; L = float(D[-1]); T = cKDTree(line)
half = np.clip(np.array(r["half"], float) / 100, 2.75, 6.0); rnd = random.Random(80)

# ---- where things are: the landmarks, drawn by hand in tools/world_mexico.js
MARKS = {"angel": (19.427003, -99.167668), "diana": (19.425124, -99.171637), "ahuehuete": (19.4289, -99.1636), "cuauhtemoc": (19.431085, -99.159015),
         "mujeres": (19.4331, -99.1547), "caballito": (19.436104, -99.14941), "tlaloc": (19.425116, -99.185189), "voladores": (19.425703, -99.184062),
         "cibeles": (19.420022, -99.166314), "castle": (19.4204, -99.1817), "basilica": (19.4845, -99.1173), "ruins": (19.4513, -99.1374), "estela": (19.422938, -99.175855)}
marks = {k: at1(*v) for k, v in MARKS.items()}
CLEAR = {"angel": 45, "diana": 18, "ahuehuete": 20, "cuauhtemoc": 14, "mujeres": 24, "caballito": 12, "tlaloc": 24, "voladores": 24, "cibeles": 14, "castle": 130, "basilica": 90, "ruins": 60, "estela": 14}

# ---- the sections of the ride, by street name: how each is dressed
def kind(name):
    if "Reforma Norte" in name: return "norte"
    if "Reforma" in name: return "reforma"
    if "Guadalupe" in name: return "calzada"
    if re.search("Durango|Salamanca|Sevilla|Mazatl|Alfonso|Nuevo Le|Oaxaca|Florencia|Monterrey|Chapultepec|Rubens|Poussin", name): return "leafy"
    return "avenue"
S = np.arange(0, L, 20.0); sec = [None] * len(S)
for a, b, n in r["names"]:
    for i in range(int(a // 20), min(len(S), int(b // 20) + 1)): sec[i] = kind(n)
for i in range(len(S)):
    if sec[i] is None: sec[i] = sec[i - 1] if i else "leafy"
for i in range(len(S)):
    if sec[i] == "reforma" and 17300 <= S[i] <= 23100: sec[i] = "park"   # along the woods of Chapultepec

# ---- where the ride comes back along itself: how far to the side the other way is, and which stretch was dressed already
off, again = [], []
for s in S:
    i = min(len(line) - 1, int(np.searchsorted(D, s))); d = line[min(i + 2, len(line) - 1)] - line[max(i - 2, 0)]; d = d / (np.linalg.norm(d) or 1)
    c = [j for j in T.query_ball_point(line[i], 30) if abs(D[j] - D[i]) > 300]
    o = None
    if c:
        j = min(c, key=lambda j: np.hypot(*(line[j] - line[i]))); v = line[j] - line[i]; o = round(float(-d[1] * v[0] + d[0] * v[1]), 1)
    off.append(o); again.append(int(any(D[j] < D[i] for j in c)))

# ---- the open map round the route
nodes, ways, tags = {}, {}, {}
for f in glob.glob(cache + "/*"):
    if b"<osm" not in open(f, "rb").read(200): continue
    x = ET.parse(f).getroot()
    for n in x.findall("node"):
        nodes[n.get("id")] = (float(n.get("lat")), float(n.get("lon")))
        t = {c.get("k"): c.get("v") for c in n.findall("tag")}
        if t: tags[n.get("id")] = t
    for w in x.findall("way"): ways[w.get("id")] = ([n.get("ref") for n in w.findall("nd")], {c.get("k"): c.get("v") for c in w.findall("tag")})
def way_xz(refs):
    q = [nodes[n] for n in refs if n in nodes]
    return xz([a for a, b in q], [b for a, b in q]) if q else np.zeros((0, 2))

# bronze statues and modern sculptures beside the road
stat = []
def sculpture(t, c):
    if t.get("historic") not in ("memorial", "statue", "monument") and t.get("tourism") != "artwork": return
    if re.search("Independencia|Diana|Caballito|Cuauht[eé]moc$|Mural|Tlaloc|Tláloc|Letras", t.get("name", "")): return
    d, i = T.query(c)
    if d > half[i] + 45 or d < half[i] + .8: return
    if any(np.hypot(c[0] - s[0], c[1] - s[1]) < 7 for s in stat): return
    if any(np.hypot(*(c - marks[k])) < CLEAR[k] for k in CLEAR): return
    stat.append([round(float(c[0]), 1), round(float(c[1]), 1), int(t.get("artwork_type") in ("sculpture", "installation"))])
for i, t in tags.items():
    if i in nodes: sculpture(t, xz([nodes[i][0]], [nodes[i][1]])[0])
for refs, t in ways.values():
    q = way_xz(refs)
    if len(q): sculpture(t, q.mean(0))

# ---- a one-metre picture of what trees and barriers must keep off: buildings and the other roads
lo = line.min(0) - 200; hi = line.max(0) + 200; W_, H_ = int(hi[0] - lo[0]), int(hi[1] - lo[1])
built = np.zeros((H_, W_), np.uint8); road = np.zeros((H_, W_), np.uint8)
px = lambda q: np.round(q - lo).astype(np.int32)
for b in ov["building"]: cv2.fillPoly(built, [px(b["rings"][0])], 1); cv2.polylines(built, [px(b["rings"][0])], True, 1, 3)
ROADS = ("motorway", "trunk", "primary", "secondary", "tertiary", "residential", "unclassified")
streets = []
for refs, t in ways.values():
    h = t.get("highway", "").replace("_link", "")
    if h not in ROADS or t.get("tunnel") == "yes" or t.get("bridge") == "yes": continue
    q = way_xz(refs)
    if len(q) < 2: continue
    cv2.polylines(road, [px(q)], False, 1, 7 if h in ("residential", "unclassified") else 9); streets.append((q, h))
def hit(mask, x, z):
    i, j = int(round(x - lo[0])), int(round(z - lo[1]))
    return 0 <= i < W_ and 0 <= j < H_ and mask[j, i]

# police: a barrier where a side street reaches the closed road
def along(s): return np.array([np.interp(s, D, line[:, 0]), np.interp(s, D, line[:, 1])])
cross = []
for q, h in streets:
    for a, b in zip(q, q[1:]):
        (da, ia), (db, ib) = T.query(a), T.query(b); i = ia if da < db else ib
        k = int(min(len(S) - 1, D[i] // 20)); wide = sec[k] in ("reforma", "park", "norte")
        want = 24.0 if wide else half[i] + 4.5
        if (da - want) * (db - want) >= 0: continue
        f = (da - want) / (da - db); c = a + (b - a) * f; v = (b - a) / (np.linalg.norm(b - a) or 1)
        _, j = T.query(c); t = line[min(j + 2, len(line) - 1)] - line[max(j - 2, 0)]; t = t / (np.linalg.norm(t) or 1)
        if abs(float(v @ t)) > .55: continue   # runs alongside, not in
        if any(np.hypot(c[0] - o[0], c[1] - o[1]) < (60 if wide else 45) for o in cross): continue
        if any(np.hypot(*(c - marks[k_])) < CLEAR[k_] + 8 for k_ in CLEAR): continue
        cross.append([round(float(c[0]), 1), round(float(c[1]), 1), round(float(v[0]), 2), round(float(v[1]), 2)])

# ---- street trees, row by row along the parts not dressed yet. 0 shade tree, 1 jacaranda, 2 palm
ROWS = {"reforma": ([3.2, 10], 6.5, .2, .04), "park": ([3.2, 9, 16], 7.5, .08, .03), "norte": ([3.2, 9], 8, .1, .03), "calzada": ([2.5, 8], 8, .06, .06),
        "leafy": ([2.4], 8, .18, .08), "avenue": ([3.0], 13, .08, .05)}
trees = []; near = {}
def plant(x, z, k):
    key = (int(x // 4), int(z // 4))
    for a in range(-1, 2):
        for b in range(-1, 2):
            if any((x - u) ** 2 + (z - v) ** 2 < 16 for u, v in near.get((key[0] + a, key[1] + b), ())): return
    near.setdefault(key, []).append((x, z)); trees.extend([round(x * 10), round(z * 10), k])
for k, s0 in enumerate(S):
    if again[k]: continue
    rows, step, jac, palm = ROWS[sec[k]]; other = off[k] if off[k] is not None and -26 < off[k] < -8 else (-15.0 if sec[k] in ("reforma", "park", "norte") else 0.0)
    for row, dist in enumerate(rows):
        s = s0 + (row * 2.7) % step
        while s < s0 + 20:
            i = min(len(line) - 1, int(np.searchsorted(D, s))); c = along(s); t = along(min(L, s + 3)) - along(max(0, s - 3)); t = t / (np.linalg.norm(t) or 1); right = np.array([-t[1], t[0]])
            for o in (half[i] + dist, other - half[i] - dist):
                q = c + right * (o + rnd.uniform(-.8, .8)) + t * rnd.uniform(-.6, .6); dr, j = T.query(q)
                if dr < half[j] + 1.6 or hit(built, *q) or (o > half[i] + 4 or o < other - half[i] - 4) and hit(road, *q): continue
                if any(np.hypot(*(q - marks[k_])) < CLEAR[k_] + 3 for k_ in CLEAR): continue
                if other and other + half[i] - 1 < o < -half[i] + 1: continue
                u = rnd.random(); plant(float(q[0]), float(q[1]), 1 if u < jac else 2 if u < jac + palm else 0)
            s += step

# ---- green ground and the woods: what the satellite land cover calls trees or grass, near the way
def green_ground():
    import rasterio
    la = np.array([19.35, 19.35, 19.50, 19.50]); lo_ = np.array([-99.22, -99.10, -99.22, -99.10])
    back = np.linalg.lstsq(np.c_[xz(la, lo_), np.ones(4)], np.c_[la, lo_], rcond=None)[0]   # metres -> degrees, near enough at this size
    url = "/vsicurl/https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N18W102_Map.tif"
    os.environ.setdefault("CURL_CA_BUNDLE", os.environ.get("SSL_CERT_FILE", ""))
    step = 8; x = np.arange(lo[0], hi[0], step); z = np.arange(lo[1], hi[1], step); X, Z = np.meshgrid(x, z)
    ll = np.c_[X.ravel(), Z.ravel(), np.ones(X.size)] @ back
    with rasterio.open(url) as f:
        rows_, cols = rasterio.transform.rowcol(f.transform, ll[:, 1], ll[:, 0]); rows_, cols = np.array(rows_), np.array(cols)
        win = rasterio.windows.Window(cols.min(), rows_.min(), cols.max() - cols.min() + 1, rows_.max() - rows_.min() + 1)
        a = f.read(1, window=win)
    c = a[rows_ - rows_.min(), cols - cols.min()].reshape(X.shape)
    d = T.query(np.c_[X.ravel(), Z.ravel()], distance_upper_bound=260)[0].reshape(X.shape)
    return x, z, ((c == 10) | (c == 30)) & (d < 250), c == 10, d
gx, gz, green, wood, gd = green_ground()
wrng = random.Random(81)
for j, i in zip(*np.nonzero(green & wood & (gd > 14) & (gd < 110))):
    if wrng.random() < .45:
        x_, z_ = float(gx[i]) + wrng.uniform(-3, 3), float(gz[j]) + wrng.uniform(-3, 3)
        _, k = T.query((x_, z_))
        if hit(built, x_, z_) or hit(road, x_, z_) or any(np.hypot(x_ - marks[m_][0], z_ - marks[m_][1]) < CLEAR[m_] + 3 for m_ in CLEAR): continue
        o_ = off[min(len(S) - 1, int(D[k] // 20))]
        if math.hypot(x_ - line[k][0], z_ - line[k][1]) < 30 and (o_ is None or o_ < -8): continue   # the avenue's own rows and its other side
        plant(x_, z_, 0)
runs = []   # [z, x from, x to] of green squares, 8 m each
for j in range(green.shape[0]):
    w = np.flatnonzero(np.diff(np.r_[0, green[j].astype(np.int8), 0]))
    for a_, b_ in zip(w[::2], w[1::2]): runs.extend([int(j), int(a_), int(b_)])
print("green runs", len(runs) // 3)

# ---- buildings
STONE = [0xd8dadc, 0xe6e4de, 0xc9bfae, 0xb9a58c, 0xd6cfc0, 0xa89c8c, 0xc8a98a, 0xb7b4ad, 0xe0d8c8, 0x9c8f86, 0xbfa58f, 0xcfc4ae]
GLASS = [0x8fb4d2, 0x5d6f80, 0x9fc0d8, 0x4a3f3c, 0x6e98b0, 0x394654, 0xb4c8d4]
# houses on the ordinary streets are painted
PAINT = [0xd9c3a0, 0xc9745a, 0xe3d3b4, 0xb7c3b0, 0xd7a36a, 0xe8e2d4, 0xa9b7c4, 0xc98f86, 0xd9c36e, 0xcdc7bd, 0x8f9a8c, 0xbfa58f]
# the towers people know by sight: colour and whether it reads as glass. No names or logos are drawn
NAMED = {"Torre Mayor": (0x6e8f9e, 1), "Torre BBVA": (0xb47a52, 1), "Torre Reforma": (0x8d8578, 0), "Chapultepec Uno": (0x7f93a6, 1),
         "Torre Libertad": (0x93a8b8, 1), "HSBC": (0x6d7f8c, 1), "Bolsa Mexicana de Valores": (0x5e7f92, 1), "Estela de Luz": (0xd9d4c4, 0)}
rows, parents = [], {t["building_id"] for t in ov["building_part"] if t.get("building_id")}
named_at = [(b["rings"][0].mean(0), NAMED[b["name"]]) for b in ov["building"] if b["name"] in NAMED]
for kind_ in ("building", "building_part"):
    for b in ov[kind_]:
        if kind_ == "building" and b["id"] in parents: continue
        h = b.get("height") or (b.get("num_floors") or 0) * 3.4
        seed = zlib.crc32(b["id"].encode()); q = b["rings"][0]
        if np.allclose(q[0], q[-1]): q = q[:-1]
        if len(q) < 3: continue
        c = q.mean(0); d, i = T.query(c); hh = h or 6.5 + seed % 4 * 3.0
        if len(q) > 14: q = cv2.approxPolyDP(q.astype(np.float32), 1.2, True)[:, 0].astype(float)
        if len(q) > 24: q = q[:: len(q) // 24 + 1]
        if len(q) < 3: continue
        if T.query(q)[0].min() < half[i] + .8 and hh < 60: continue   # nothing on the road
        if any(np.hypot(*(c - marks[k])) < CLEAR[k] for k in CLEAR): continue
        if d > 75 and hh < 28:   # the streets behind: a plain block each, and only the ones big enough to be seen
            if cv2.contourArea(q.astype(np.float32)) < 110 or b.get("min_height"): continue
            q = cv2.boxPoints(cv2.minAreaRect(q.astype(np.float32))).astype(float)
            if T.query(q)[0].min() < 20: continue
        look = next((v for at, v in named_at if np.hypot(*(c - at)) < 45 and hh > 40), NAMED.get(b["name"]))
        k = int(min(len(S) - 1, D[i] // 20)); old = sec[k] in ("leafy", "avenue", "calzada")
        glass = look[1] if look else int(hh > 55 or (hh > 25 and seed % 3 == 0))
        pal = GLASS if glass else PAINT if old and hh < 16 else STONE
        col = look[0] if look else pal[seed % len(pal)]
        if np.hypot(*(c - at1(19.4281, -99.1678))) < 40 and hh > 12: glass, col = 1, 0x2f7d68
        rows.append([round(hh, 1), round(float(b.get("min_height") or 0), 1), col, glass] + [round(float(v), 1) for v in q.ravel()])

# ---- the ride's files
m["build"] = []; m.pop("life", None)   # no cars: the roads are closed to them
def by_fountain(w):
    o = np.array(w[1] if isinstance(w, list) else w.get("o"), float)
    return any(np.hypot(*(o.mean(0) - marks[k])) < 40 for k in ("angel", "diana", "cibeles"))
m["water"] = [w for w in m.get("water", []) if not by_fountain(w)]
r["name"] = "Mexico City"; r["season"] = "summer"; r["props"]["rails"] = []; r["props"]["wires"] = []
r["road"] = {"edge": [[0, round(L, 1), "one"]], "centre": [[0, round(L, 1), "none"]], "gaps": []}
r["weekend"] = {"ends": []}
r["fine"] = [[round(L - 0.1, 1), round(L - 0.1, 1)], [round(L - 4, 1), round(L, 1)]]   # where the people on the road turn round
secs = []
for k, s in enumerate(S):
    if secs and secs[-1][2] == sec[k]: secs[-1][1] = round(float(s + 20))
    else: secs.append([round(float(s)), round(float(s + 20)), sec[k]])
r["mex"] = {"blocks": rows, "statues": stat, "cross": cross, "marks": marks, "sec": secs, "w": [round(float(half[min(len(half) - 1, int(np.searchsorted(D, s)))]), 1) for s in S], "off": off, "again": "".join(map(str, again)), "trees": trees, "green": {"x0": round(float(gx[0]), 1), "z0": round(float(gz[0]), 1), "step": 8, "runs": runs}}
m["credit"] = ("Map data: OpenStreetMap contributors, ODbL. Heights: Copernicus DEM GLO-30, ESA. Land cover: ESA WorldCover 2021, CC BY 4.0. "
               "Buildings: Overture Maps Foundation, ODbL.")
open(out + "/mexico-city-scan.bin", "wb").write(base64.b64decode(r["scan"].split(",", 1)[1])); r["scan"] = "mexico-city-scan.bin"
for name, o in (("mexico-city.json", r), ("mexico-city-map.json", m)):
    open(out + "/" + name, "w").write(json.dumps(o, ensure_ascii=False, separators=(",", ":")))
print("length %.0f m, buildings %d, statues %d, barriers %d, trees %d" % (L, len(rows), len(stat), len(cross), len(trees) // 3), {k: sum(b - a for a, b, n in secs if n == k) for k in ROWS})
