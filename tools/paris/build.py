"""Paris along the Seine: a recorded run, closed along the river -> the app's ride files.
python3 tools/paris/build.py tools/paris/run.csv OVERTURE.pkl DRAFT_TOOLS_DIR OUT_DIR   (tools/ on PYTHONPATH)
run.csv: lat, lon, height above the sea, a point about every 150 m. OVERTURE.pkl: made by tools/paris/fetch.py.
Positions in the output are metres (x east, z south). Heights are above the river."""
import json, math, pickle, random, sys, zlib
import numpy as np, cv2, shapely
from shapely.ops import unary_union, transform
from scipy.spatial import cKDTree
from scipy.ndimage import uniform_filter1d, gaussian_filter
SRC, OV, DRAFT, OUT = sys.argv[1:5]
sys.path.insert(0, DRAFT); import geo, pack

RIVER = 27.0   # the Seine, metres above the sea
G = np.loadtxt(SRC, delimiter=",")
fr = geo.Frame(G[0, 0], G[0, 1]); rnd = random.Random(83)
def xz(la, lo): return np.asarray(fr.xz(np.asarray(la, float), np.asarray(lo, float)))
def at1(la, lo): return xz([la], [lo])[0]
ov = pickle.load(open(OV, "rb"))
def metres(w): return transform(lambda x, y: tuple(xz(y, x).T), shapely.from_wkb(w))
def dense(q, step):
    D = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; s = np.arange(0, D[-1], step)
    return np.c_[np.interp(s, D, q[:, 0]), np.interp(s, D, q[:, 1])], s

# ---- the line: the run's points, drawn onto the mapped streets where one runs the same way close by
roads = []
for r in ov["road"]:
    if r["subtype"] == "road": roads.append((r, metres(r["wkb"])))
seg_a, seg_b = [], []
for r, g in roads:
    if r["class"] not in ("trunk", "primary", "secondary", "tertiary", "residential", "unclassified", "living_street", "pedestrian"): continue
    if "tunnel" in str(r.get("road_flags")): continue
    q = np.array(g.coords)
    seg_a.extend(q[:-1]); seg_b.extend(q[1:])
A, B = np.array(seg_a), np.array(seg_b); V = B - A; L2 = (V ** 2).sum(1) + 1e-9
mid = cKDTree((A + B) / 2)
g = xz(G[:, 0], G[:, 1]); gd = np.r_[0, np.cumsum(np.hypot(*np.diff(g, axis=0).T))]
s = np.arange(0, gd[-1], 5.0); P = np.c_[np.interp(s, gd, g[:, 0]), np.interp(s, gd, g[:, 1])]
alt = np.interp(s, gd, G[:, 2]); n = len(P)
off = np.zeros_like(P); hit = np.zeros(n, bool)
for i, p in enumerate(P):
    d = P[(i + 4) % n] - P[i - 4]; d /= np.linalg.norm(d) + 1e-9
    c = mid.query_ball_point(p, 120)
    if not c: continue
    a, v = A[c], V[c]; u = np.clip(((p - a) * v).sum(1) / L2[c], 0, 1); q = a + v * u[:, None]
    dist = np.hypot(*(q - p).T); cos = np.abs(v @ d) / np.sqrt(L2[c]); ok = (dist < 14) & (cos > .9)
    if ok.any(): j = np.where(ok)[0][np.argmin(dist[ok])]; off[i] = q[j] - p; hit[i] = True
for c in (0, 1):
    w = np.flatnonzero(hit); off[:, c] = uniform_filter1d(np.interp(np.arange(n), w, off[w, c]), 15, mode="wrap")
Q = P + off
for _ in range(3): Q = np.c_[uniform_filter1d(Q[:, 0], 5, mode="wrap"), uniform_filter1d(Q[:, 1], 5, mode="wrap")]
C, D = dense(np.r_[Q, Q[:1]], 5.0); n = len(C); L = float(D[-1])
H = uniform_filter1d(np.interp(D, np.r_[0, np.cumsum(np.hypot(*np.diff(Q, axis=0).T))], alt), 25, mode="wrap") - RIVER
H = np.maximum(H, 3.5)
onT = cKDTree(C)
print("length %.0f m, on mapped streets %d%%" % (L, 100 * hit.mean()))

# ---- the river and its basins
water = []
for r in ov["water"]:
    if r["subtype"] not in ("river", "water", "canal"): continue
    q = metres(r["wkb"])
    if q.geom_type in ("Polygon", "MultiPolygon") and q.area > 1500 and q.distance(shapely.LineString(C[::10])) < 1500: water.append(q)
river = unary_union(water).buffer(0)
polys = list(river.geoms) if river.geom_type == "MultiPolygon" else [river]
lo = C.min(0) - 2000; hi = C.max(0) + 2000
def mask(res, geoms):
    m = np.zeros((int((hi[1] - lo[1]) / res) + 2, int((hi[0] - lo[0]) / res) + 2), np.uint8)
    for q in geoms:
        cv2.fillPoly(m, [np.round((np.array(q.exterior.coords) - lo) / res).astype(np.int32)], 1)
        for h in q.interiors: cv2.fillPoly(m, [np.round((np.array(h.coords) - lo) / res).astype(np.int32)], 0)
    return m
WS = 3.0; wet = mask(WS, polys)
def look(m, res, X, Z):
    i = np.clip(((X - lo[0]) / res).astype(int), 0, m.shape[1] - 1); j = np.clip(((Z - lo[1]) / res).astype(int), 0, m.shape[0] - 1); return m[j, i] > 0

# ---- the land: level with the way beside it, and the Chaillot hill at Trocadero
CS = 20.0
gx = np.arange(lo[0], hi[0] + CS, CS); gz = np.arange(lo[1], hi[1] + CS, CS); GX, GZ = np.meshgrid(gx, gz)
_, k = onT.query(np.c_[GX.ravel(), GZ.ravel()], k=1); land = gaussian_filter(H[np.minimum(k, n - 1)].reshape(GX.shape), 4)
hill = at1(48.86300, 2.28700)
land = np.maximum(land, 7 + 27 * np.clip((430 - np.hypot(GX - hill[0], GZ - hill[1])) / 230, 0, 1))
def land_at(X, Z):
    i = np.clip((X - lo[0]) / CS, 0, len(gx) - 1.001); j = np.clip((Z - lo[1]) / CS, 0, len(gz) - 1.001); a = i.astype(int); b = j.astype(int); u = i - a; v = j - b
    return (land[b, a] * (1 - u) + land[b, a + 1] * u) * (1 - v) + (land[b + 1, a] * (1 - u) + land[b + 1, a + 1] * u) * v
class Ground:
    fine = []
    def grid(s, x0, z0, nx, nz, step):
        X, Z = np.meshgrid(x0 + np.arange(nx) * step, z0 + np.arange(nz) * step); return np.where(look(wet, WS, X, Z), -1.5, land_at(X, Z)).astype("f4")
    def above(s, *a): return None
class Cover:
    def grid(s, x0, z0, nx, nz, step):
        X, Z = np.meshgrid(x0 + np.arange(nx) * step, z0 + np.arange(nz) * step); return np.where(look(wet, WS, X, Z), 80, 50).astype("u1")
onbr = look(wet, WS, C[:, 0], C[:, 1])
br = [(float(D[a]), float(D[b - 1])) for a, b in np.flatnonzero(np.diff(np.r_[0, onbr.astype(np.int8), 0])).reshape(-1, 2) if D[b - 1] - D[a] > 30]
print("the way crosses the water at", [(round(a), round(b)) for a, b in br])
wide = cv2.dilate(wet, np.ones((7, 7), np.uint8))
plain = pack.terrain
def terrain(ground, rd, wet_, x0, z0, m, step):
    h, d = plain(ground, rd, wet_, x0, z0, m, step)
    X, Z = np.meshgrid(x0 + np.arange(m) * step, z0 + np.arange(m) * step)
    return np.where(look(wet, WS, X, Z) | look(wide, WS, X, Z) & (d > 18), -1.5, h), d   # the water stays level right up to the quay walls, and under the bridges
pack.terrain = terrain

# ---- the draft tool writes the ground; the line, its height and width are ours
class Line: lap = C; laps = 1
class Ctx:
    route = Line(); data = {"elevation": Ground(), "landcover": Cover()}; credits = []; name = "Paris along the Seine"
    def note(s, t): print(t)
    sources = []
pack.course = lambda ctx, osm: (C, H, np.full(n, 7.0), [{"bridge": "yes"} if onbr[i] else {} for i in range(n)], [""] * n, True, "ours")
class Osm:
    def __init__(s, ctx): s.ways, s.points, s.nodes = [], [], {}
    def lines(s, f): return []
    def areas(s, f): return []
pack.Osm = Osm
pack.extras = lambda ctx, osm, road_, C_, D_, tags, names: ({"signs": [], "decks": [[round(a, 1), round(b, 1)] for a, b in br]}, [])
pack.life = lambda ctx, osm, road_, C_, D_, W_, tags, loop: ({}, {})
ride, mp, scan, summary, _ = pack.build(Ctx(), tree_room=0)

def flat(q): return [round(float(v), 1) for v in np.asarray(q).ravel()]
# ---- the quay walls: the water's edge, with the land's height at each corner
walls = []
edge = river.buffer(-9.0)   # the walls stand a little out in the water, hiding the slope of the ground behind them
for q in (edge.geoms if edge.geom_type == "MultiPolygon" else [edge]):
    for ring in [shapely.geometry.polygon.orient(q).exterior, *shapely.geometry.polygon.orient(q).interiors]:
        p = np.array(shapely.segmentize(ring.simplify(2.5), 8).coords); d, j = onT.query(p)
        run = []
        top = np.array([min([float(land_at(q[0], q[1]))] + [float(H[k_]) for k_ in onT.query_ball_point(q, 55)]) for q in p])
        for i in range(len(p)):
            if 11 < d[i] < 900: run += [round(float(p[i, 0]), 1), round(float(p[i, 1]), 1), round(float(top[i]), 2)]
            if (not 11 < d[i] < 900 or i == len(p) - 1) and run:
                if len(run) > 3: walls.append(run)
                run = []

# ---- beside the quay walls: where a stretch of the way runs along the river, what lies on the water there
def beside(d0, d1, step, side=-1):
    for d_ in np.arange(d0, d1, step):
        i = int(np.searchsorted(D, d_)) % n; t = C[(i + 3) % n] - C[i - 3]; t = t / (np.linalg.norm(t) or 1); out = np.array([-t[1], t[0]]) * side
        o = next((o for o in np.arange(10.0, 90.0, 1.5) if look(wet, WS, *(C[i] + out * o))), None)
        if o is not None: yield i, t, out, o
edge_in = river.buffer(-9.0)
def afloat(q, r=0.0): return edge_in.contains(shapely.Point(q))
moored, kayaks, swans, lower = [], [], [], []
for d0, d1 in ((4300, 5200), (6900, 7750), (8100, 9300), (10900, 11500)):
    for i, t, out, o in beside(d0, d1, 44):
        q = C[i] + out * (o + 14.5)
        if afloat(q) and rnd.random() < .8: moored.append(flat(q) + [round(math.atan2(t[0], t[1]), 2), int(rnd.random() * 5)])
for i, t, out, o in beside(15000, 15750, 9):
    for _ in range(2):
        q = C[i] + out * (o + rnd.uniform(11, 34)) + t * rnd.uniform(-5, 5)
        if afloat(q): kayaks.append(flat(q) + [round(math.atan2(t[0], t[1]) + rnd.uniform(-.25, .25), 2), int(rnd.random() * 6)])
for d0 in (900, 11850, 15350):
    for i, t, out, o in beside(d0, d0 + 30, 11):
        q = C[i] + out * (o + rnd.uniform(10, 13))
        if afloat(q): swans.append(flat(q) + [round(rnd.uniform(0, 6.28), 2)])
for d0, d1 in ((800, 1250), (9400, 10900), (11500, 12800), (14700, 15700)):   # low paved quays at the water's edge
    run = []
    for i, t, out, o in beside(d0, d1, 12):
        k_ = next((k_ for k_ in np.arange(0.0, 16.0, .5) if edge_in.contains(shapely.Point(C[i] + out * (o + k_)))), None)
        if k_ is None or onbr[i]:
            if len(run) > 3: lower.append(run)
            run = []; continue
        run = run + flat(C[i] + out * (o + k_))  + flat(out)
    if len(run) > 7: lower.append(run)

# ---- the bridges: the named ones, from where their carriageways cross the water
by = {}
for r, g_ in roads:
    nm = r["name"] or ""
    if nm.startswith(("Pont", "Passerelle")) and g_.intersects(river): by.setdefault(nm.split(" - ")[0], []).append(np.array(g_.coords))
bridges = []
for nm, l in by.items():
    q = np.concatenate([dense(x, 3.0)[0] for x in l if len(x) > 1 and np.hypot(*np.diff(x, axis=0).T).sum() > 3])
    c = q.mean(0); u = np.linalg.svd(q - c)[2][0]; v = np.array([-u[1], u[0]])
    t = np.arange(((q - c) @ u).min() - 60, ((q - c) @ u).max() + 60, 2.0); side = float(np.median((q - c) @ v))
    over = look(wet, WS, *(c + t[:, None] * u + side * v).T)
    if not over.any() or onT.query(c)[0] > 1600: continue
    t0, t1 = t[over].min() - 4, t[over].max() + 4
    a, b = c + u * t0 + v * side, c + u * t1 + v * side
    wid = float(np.clip(np.percentile((q - c) @ v, 97) - np.percentile((q - c) @ v, 3) + 5, 9, 36))
    kind = "birhakeim" if "Bir" in nm else "green" if "Grenelle" in nm or "Mirabeau" in nm else "brown" if "au Double" in nm else "foot" if nm.startswith("Passerelle") or "Arts" in nm else "alexandre" if "Alexandre" in nm else "stone"
    mine = onT.query(c + np.linspace(t0, t1, 12)[:, None] * u + side * v)[0].max() < 25   # the way itself goes over it
    ha, hb = (float(H[onT.query(q_)[1]]) - .25 for q_ in (a, b)) if mine else (float(land_at(*a)), float(land_at(*b)))
    if mine:   # the deck of a ridden bridge never stands above the way on it
        under = H[onT.query_ball_point((a + b) / 2, np.linalg.norm(b - a) / 2)]
        ha, hb = min(ha, float(under.min()) + .3), min(hb, float(under.min()) + .3)
    bridges.append([kind, int(mine)] + flat([a, b]) + [round(wid, 1), round(ha, 2), round(hb, 2)])
    print("  bridge", nm, kind, round(float(np.hypot(*(b - a)))), "m", "(ridden)" if mine else "")

# ---- the buildings at their mapped places
tower = at1(48.858370, 2.294481); chaillot = at1(48.86225, 2.28790)   # the parvis between the two wings, drawn by hand
STONE = [0xe6dcc4, 0xddd0b4, 0xeae3d2, 0xd8c9aa, 0xe2d6bd, 0xcfc4ac]; ZINC = [0x7d858d, 0x6f7780, 0x8a9096, 0x666d77]
blocks = []
OURS = ("Cathédrale Notre-Dame de Paris", "Musée d'Orsay", "Grand Palais", "Cathédrale Saint-Louis des Invalides", "Sainte-Chapelle")   # drawn by hand
# big houses built round courtyards: a wing along each side, so the courts stay open. [height]
COURTS = {"Palais du Louvre": 21, "Institut de France": 18, "Hôtel des Invalides": 17, "Hôtel de la Monnaie": 18, "Palais Bourbon": 16}
def wings(q, h, col, roofcol):
    for ring in [q.exterior, *q.interiors]:
        p = np.array(ring.simplify(3.0).coords)
        for a, b in zip(p[:-1], p[1:]):
            l = np.hypot(*(b - a))
            if l < 9: continue
            m = np.array([-(b - a)[1], (b - a)[0]]) / l
            if not q.contains(shapely.Point((a + b) / 2 + m * 2)): m = -m
            r = np.array([a, b, b + m * 13, a + m * 13])
            if onT.query(r)[0].min() < 6: continue
            if np.dot(r[:, 0], np.roll(r[:, 1], -1)) - np.dot(r[:, 1], np.roll(r[:, 0], -1)) < 0: r = r[::-1]
            blocks.append([h, col, roofcol, 3, 1] + flat(r))
# every mapped building, as [outline, height, name, id]; those over the line are trimmed back from it
way = shapely.LineString(onT.data).buffer(5.5)
cand = []
for b in ov["building"]:
    q = metres(b["wkb"]); nm = b.get("name") or ""
    if q.geom_type == "MultiPolygon": q = max(q.geoms, key=lambda x: x.area)
    p = np.array(q.exterior.coords)[:-1]; c = p.mean(0); area = q.area; seed = zlib.crc32(b["id"].encode())
    if len(p) < 3: continue
    h = b.get("height") or ((b.get("num_floors") or 0) * 3.1 + 2 if b.get("num_floors") else None) or (3.5 + seed % 2 if area < 120 else 16 + seed % 6)
    cand.append([q, float(h), nm, seed, p, c, area])

# ---- which of them a rider can see: rays from eye height all along the way, each going on until something taller hides what is behind
CELL_, FAR = 2.0, 800.0
o_ = onT.data.min(0) - FAR - 20; n_ = ((onT.data.max(0) + FAR + 20 - o_) / CELL_).astype(int) + 1
ids = np.zeros((n_[1], n_[0]), np.int32); tops = np.zeros((n_[1], n_[0]), np.float32)
for i, (q, h, nm, seed, p, c, area) in enumerate(cand):
    px = np.round((p - o_) / CELL_).astype(np.int32)
    if px.max(0)[0] < 0 or px.max(0)[1] < 0 or px.min(0)[0] >= n_[0] or px.min(0)[1] >= n_[1]: continue
    cv2.fillPoly(ids, [px], i + 1); cv2.fillPoly(tops, [px], h + float(land_at(c[0], c[1])))
ang = np.linspace(0, 2 * math.pi, 1440, endpoint=False); rr_ = np.arange(6.0, FAR, CELL_)
ox = (np.cos(ang)[:, None] * rr_ / CELL_).astype(np.float32); oy = (np.sin(ang)[:, None] * rr_ / CELL_).astype(np.float32)
hits = np.zeros(len(cand) + 1, np.int64); seen_from = [[] for _ in cand]
samples = dense(np.array(shapely.LineString(onT.data).coords), 1)[0][::1] if False else onT.data
step_ = max(1, int(round(20 / np.median(np.hypot(*np.diff(onT.data, axis=0).T)))))
for s_, eye in zip(onT.data[::step_], H[::step_] + 4.0):   # the camera rides a little above the rider
    ix = np.clip((ox + (s_[0] - o_[0]) / CELL_).astype(np.int32), 0, n_[0] - 1); iy = np.clip((oy + (s_[1] - o_[1]) / CELL_).astype(np.int32), 0, n_[1] - 1)
    slope = (tops[iy, ix] - np.float32(eye)) / rr_.astype(np.float32)
    before = np.maximum.accumulate(np.c_[np.full(len(ang), -1.0, np.float32), slope[:, :-1]], axis=1)
    got = ids[iy, ix][slope > before + .002]; got = got[got > 0]
    count = np.bincount(got, minlength=len(cand) + 1); hits += count
    for i in np.nonzero(count >= 2)[0]: seen_from[i - 1].append(s_)

stats = {"seen": 0, "in": 0, "front": 0}
for i, (q, h, nm, seed, p, c, area) in enumerate(cand):
    if nm in OURS: continue
    if nm in COURTS:
        for p_ in (q.geoms if q.geom_type == "MultiPolygon" else [q]): wings(p_, COURTS[nm], 0xe3d3ac, 0x626a75)
        continue
    if np.hypot(*(c - tower)) < 95 or np.hypot(*(c - chaillot)) < 150: continue   # those are drawn by hand in tools/world_paris.js
    d = onT.query(p)[0].min()
    if d < 5.5:
        q = q.difference(way)
        if q.is_empty: continue
        if q.geom_type != "Polygon": q = max(getattr(q, "geoms", [q]), key=lambda x: x.area)
        if q.geom_type != "Polygon" or q.area < 40: continue
    seen = len(seen_from[i]) > 0
    stats["seen"] += seen
    if not seen and not (d <= 60) and not h > 45: continue
    if area < 40 or look(wet, WS, c[0], c[1]) and area < 400: continue
    stats["in"] += 1; stats["front"] += d <= 130
    near_ = d <= 130
    if near_ or area > 1500:
        p = np.array(q.simplify(1.6 if near_ else 4.0).exterior.coords)[:-1]
        if len(p) > 20: p = p[:: len(p) // 20 + 1]
    else:   # farther off: its own real outline, made plain
        p = cv2.boxPoints(cv2.minAreaRect(p.astype(np.float32))).astype(float)
        if q.area < .68 * shapely.Polygon(p).area: p = np.array(q.simplify(4.0).exterior.coords)[:-1]
    if len(p) < 3: continue
    x, y = p.T
    if np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)) < 0: p = p[::-1]
    modern = h > 40
    roof = int(11 < h < 30 and area > 90 and d <= 260 and np.hypot(*(c - chaillot)) > 230)   # the slate roofs of the old streets
    col = [0x9db2c2, 0xb9bfc2, 0x8fa0ae][seed % 3] if modern else STONE[seed % len(STONE)]
    # the towers of the left bank downstream, as they show from the river: one red, two of dark glass, a grey pair
    col = {"Tour Totem": 0xa4573f, "Tour Reflets": 0x49535e, "Tour Seine": 0x414a55, "Tour Keller": 0xc3c3bf, "Tour Perspective 2": 0xc3c3bf, "Perspective 1": 0xc3c3bf}.get(nm, col)
    kind = 3 if near_ else 1
    if not near_ and not roof and seen_from[i] and len(p) <= 24:   # far and flat topped: only the walls that can be seen are drawn
        eyes = np.array(seen_from[i]); mask = 0
        for k_ in range(len(p)):
            a_, b_ = p[k_], p[(k_ + 1) % len(p)]; nrm = np.array([b_[1] - a_[1], a_[0] - b_[0]])
            if ((eyes - (a_ + b_) / 2) @ nrm > 0).any(): mask |= 1 << k_
        roof = 2 + 2 * mask
    zinc = ZINC[seed % 4] if roof == 1 or (roof == 0 or roof > 1) and 11 < h < 30 else 0xb9b2a4
    blocks.append([round(float(h), 1), col, zinc, kind, roof] + flat(p))
print("buildings seen from the way %d, put in %d (%d within 130 m)" % (stats["seen"], stats["in"], stats["front"]))

# ---- parks and gardens
green = []
for r in ov["green"]:
    if r["class"] not in ("park", "garden", "grass", "village_green", "recreation_ground", "meadow") and r["subtype"] not in ("park",): continue
    q = metres(r["wkb"])
    for p in (q.geoms if q.geom_type == "MultiPolygon" else [q] if q.geom_type == "Polygon" else []):
        if p.area < 150 or onT.query(np.array(p.exterior.coords))[0].min() > 500: continue
        p = p.simplify(2.0).difference(river)
        for p_ in (p.geoms if p.geom_type == "MultiPolygon" else [p]):
            if p_.geom_type == "Polygon" and p_.area > 120: green.append([flat(np.array(x.coords)[:-1]) for x in [p_.exterior, *p_.interiors] if len(x.coords) > 3])

# ---- plane trees: rows along both sides of the way, and dotted through the parks
built = np.zeros((int(hi[1] - lo[1]) + 2, int(hi[0] - lo[0]) + 2), np.uint8)
for r_ in blocks: cv2.fillPoly(built, [np.round(np.array(r_[5:]).reshape(-1, 2) - lo).astype(np.int32)], 1); cv2.polylines(built, [np.round(np.array(r_[5:]).reshape(-1, 2) - lo).astype(np.int32)], True, 1, 5)
for r, g_ in roads:
    if r["class"] in ("trunk", "primary", "secondary", "tertiary", "residential", "pedestrian") and "tunnel" not in str(r.get("road_flags")):
        cv2.polylines(built, [np.round(np.array(g_.coords) - lo).astype(np.int32)], False, 1, 8)
clear = [(at1(48.857575, 2.347125), 13), (at1(48.862455, 2.31858), 45), (at1(48.86550, 2.32112), 60), (at1(48.85295, 2.34990), 70), (at1(48.85000, 2.27972), 14), (tower, 100), (at1(48.86005, 2.29215), 40), (at1(48.86100, 2.28990), 70), (chaillot, 140), (at1(48.85925, 2.29310), 14)]
trees = []
def plant(q, k=0):
    if look(built, 1.0, q[0], q[1]) or look(wet, WS, q[0], q[1]) or onT.query(q)[0] < 7 or any(np.hypot(*(q - c)) < r for c, r in clear): return
    t = np.hypot(*(q - tower))   # the tower stands clear of the trees: a thin row by the quay, open ground behind
    if t < 650 and (onT.query(q)[0] > 11 or rnd.random() < .4): return
    trees.extend([round(float(q[0]), 1), round(float(q[1]), 1), k])
for i in range(0, n, 2):
    if onbr[i]: continue
    t = C[(i + 2) % n] - C[i - 2]; t = t / (np.linalg.norm(t) or 1); right = np.array([-t[1], t[0]])
    for o in (-8.5, 8.5, -15, 15):
        if abs(o) > 10 and i % 4: continue
        plant(C[i] + right * (o + rnd.uniform(-.6, .6)) + t * rnd.uniform(-1, 1))
for g_ in green:
    q = np.array(g_[0]).reshape(-1, 2); poly = shapely.Polygon(q)
    if not poly.is_valid or onT.query(q)[0].min() > 220: continue
    x0, z0, x1, z1 = poly.bounds
    for x in np.arange(x0 + 4, x1, 19.0):
        for z in np.arange(z0 + 4, z1, 19.0):
            p = np.array([x + rnd.uniform(-2, 2), z + rnd.uniform(-2, 2)])
            if poly.contains(shapely.Point(p)) and onT.query(p)[0] < 250: plant(p, 1)

marks = {k: flat(at1(*v)) for k, v in {"tower": (48.858370, 2.294481), "fountain": (48.86100, 2.28990), "chaillot": (48.86225, 2.28790), "carousel": (48.85925, 2.29310),
    "nd0": (48.85325, 2.34878), "nd1": (48.85265, 2.35105), "orsay0": (48.86068, 2.32440), "orsay1": (48.85925, 2.32845), "gp0": (48.86715, 2.31232), "gp1": (48.86520, 2.31258),
    "invalides": (48.85506, 2.31252), "institut": (48.85722, 2.33703), "obelisk": (48.86550, 2.32112), "fount0": (48.86636, 2.32128), "fount1": (48.86466, 2.32096),
    "liberty": (48.85000, 2.27972), "chapelle0": (48.85543, 2.34455), "chapelle1": (48.85535, 2.34540), "tower0": (48.85620, 2.34385), "tower1": (48.85662, 2.34492),
    "tower2": (48.85668, 2.34522), "clock": (48.85636, 2.34622), "hotel": (48.85641, 2.35195), "arc": (48.86172, 2.33291), "portico": (48.862455, 2.31858), "palmier": (48.857575, 2.347125)}.items()}
ride.update(name="Paris along the Seine", theme="the banks of the Seine on a sunny car-free Sunday", season="summer", version=1,
            road={"edge": [[0, round(L + 10, 1), "none"]], "centre": [[0, round(L + 10, 1), "none"]], "gaps": []},
            half=[500] * len(ride["pts"]), lane=1.5, weekend={"ends": []},
            fine=[[round(L - .1, 1), round(L - .1, 1)], [round(L - 4, 1), round(L, 1)]],   # where the people on the way turn round
            paris={"moored": moored, "kayaks": kayaks, "swans": swans, "lower": lower, "books": [[1850, 2700], [12900, 15600]], "walls": walls, "bridges": bridges, "blocks": blocks, "green": green, "trees": trees, "marks": marks,
                   "over": [[round(a), round(b)] for a, b in br]})
ride["props"] = {"signs": [], "bare": [], "decks": [[round(a, 1), round(b, 1)] for a, b in br], "rails": [], "wires": []}
mp["build"], mp["roads"], mp["areas"], mp["names"] = [], [], [], []
mp.pop("life", None)
mp["credit"] = "Map data: OpenStreetMap contributors, ODbL. Buildings, water and streets: Overture Maps Foundation, ODbL."
open(OUT + "/paris-scan.bin", "wb").write(scan); ride["scan"] = "paris-scan.bin"
for name, o in (("paris.json", ride), ("paris-map.json", mp)):
    open(OUT + "/" + name, "w").write(json.dumps(o, ensure_ascii=False, separators=(",", ":")))
print("moored %d, kayaks %d, swans %d, low quays %d" % (len(moored), len(kayaks), len(swans), len(lower)))
print("buildings %d, walls %d, bridges %d, green %d, trees %d, scan %.1f MB" % (len(blocks), len(walls), len(bridges), len(green), len(trees) // 3, len(scan) / 1e6))
