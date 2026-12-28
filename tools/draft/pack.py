"""Turns what the sources found into the files the app reads: the course, the map beside it and <name>-scan.bin (tools/world_scan.js reads it)."""
import base64, gzip, json, math, struct
import cv2
import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from geo import inside
from route import STEP, smooth
import route as R
r1 = lambda v: round(float(v), 1); gz = lambda b: gzip.compress(b, 9, mtime=0)
# highway kind: width of the whole road in m, vehicles an hour each way, km/h, unpaved
ROADS = {"motorway": (14, 700, 100, 0), "trunk": (10, 450, 90, 0), "primary": (9, 260, 70, 0), "secondary": (8, 160, 65, 0), "tertiary": (7, 80, 55, 0), "unclassified": (6, 25, 50, 0), "residential": (6.5, 40, 40, 0),
         "living_street": (5, 10, 20, 0), "service": (4, 5, 20, 0), "track": (3, 0, 20, 1), "raceway": (10, 0, 30, 0), "cycleway": (3, 0, 20, 0), "path": (1.8, 0, 15, 1), "footway": (1.8, 0, 6, 0), "pedestrian": (6, 0, 10, 0), "bridleway": (2, 0, 10, 1), "steps": (2, 0, 4, 0)}

def kind_of(t): h = t.get("highway", ""); return h.replace("_link", "")
def number(v):
    try: return float(str(v).split()[0].replace(",", ".")) * (1.609 if "mph" in str(v) else 1)
    except (ValueError, IndexError): return None

def pack(a, step):
    """heights as differences of differences, two bytes apart, and one bit for 'none' (see tools/scan_kit.py)"""
    bad = ~np.isfinite(a); f = np.nan_to_num(a)
    if bad.any() and not bad.all(): f = f.ravel()[np.maximum.accumulate(np.where(bad.ravel(), 0, np.arange(a.size)))].reshape(a.shape)
    q = np.round(f / step).astype(np.int64); p = np.pad(q, ((1, 0), (1, 0))); d = (q - p[1:, :-1] - p[:-1, 1:] + p[:-1, :-1]) & 0xffff
    return (d & 255).astype("u1").tobytes() + (d >> 8).astype("u1").tobytes() + np.packbits(bad.ravel(), bitorder="little").tobytes()

class Osm:
    """the open map in the ride's metres"""
    def __init__(s, ctx):
        o = ctx.data.get("osm") or {"nodes": {}, "ways": []}; ids = list(o["nodes"])
        P = ctx.frame.xz(*np.array([o["nodes"][i][:2] for i in ids]).T) if ids else []; s.at = dict(zip(ids, P))
        s.ways = []
        for w in o["ways"]:
            q = [s.at[n] for n in w["nodes"] if n in s.at]
            if len(q) > 1: s.ways.append((np.array(q), w["tags"], w["id"]))
        s.points = [(s.at[i], t) for i, (_, _, t) in o["nodes"].items() if t]
    def lines(s, f): return [(q, t) for q, t, _ in s.ways if f(t)]
    def areas(s, f): return [(q, t) for q, t, _ in s.ways if len(q) > 3 and np.allclose(q[0], q[-1]) and f(t)]

def raster(polys, x0, z0, nx, nz, step, lines=()):
    """a mask of the grid: inside the polygons, or within width/2 of the lines"""
    m = np.zeros((nz, nx), np.uint8)
    to = lambda p: np.round((np.asarray(p) - [x0, z0]) / step).astype(np.int32)
    hit = lambda p, pad: p[:, 0].max() + pad > x0 and p[:, 0].min() - pad < x0 + nx * step and p[:, 1].max() + pad > z0 and p[:, 1].min() - pad < z0 + nz * step
    for p in polys:
        if hit(p, 0): cv2.fillPoly(m, [to(p)], 1)
    for p, w in lines:
        if hit(p, w): cv2.polylines(m, [to(p)], False, 1, max(1, int(round(w / step))))
    return m.astype(bool)

# ---------- the course itself
def course(ctx, osm):
    """the line (with laps), its height, width, rider's place and names"""
    C, under = R.snap(ctx.route.lap, [(n, q) for n, (q, t, i) in enumerate(osm.ways) if kind_of(t) in ROADS and (i in ctx.route.ways if ctx.route.ways else kind_of(t) not in ("footway", "steps", "path"))])
    loop = R.is_loop(C); n = len(C)
    tags = [osm.ways[i][1] if i >= 0 else {} for i in under]
    # heights
    g = ctx.data.get("elevation"); source = "none: the road is flat"
    if g:
        H = np.array([g.grid(x, z, 1, 1, 1)[0, 0] for x, z in C], float); fine = bool(g.fine)
        source = "laser scan" if fine else "30 m model"
    else:
        e = ctx.route.lap_ele
        H = np.where(np.isfinite(e), e, np.nanmean(e)) if np.isfinite(e).any() else np.full(n, 10.); fine = False
        if np.isfinite(e).any(): source = "the .gpx file"
    deck = np.array([t.get("bridge", "no") != "no" or t.get("tunnel", "no") != "no" for t in tags])
    if deck.any() and not deck.all(): H = np.interp(np.arange(n), np.where(~deck)[0], H[~deck])
    H = smooth(H, 6 if fine else 14, loop); H = smooth(H, 4 if fine else 8, loop)
    # width
    W = np.full(n, 6.)
    for i, t in enumerate(tags):
        k = kind_of(t); w = number(t.get("width")) or (number(t.get("lanes")) or 0) * 3.3 or ROADS.get(k, (6,))[0]
        W[i] = min(14, max(3.5, w))
    W = smooth(W, 8, loop)
    names = [t.get("name", "") for t in tags]
    return C, H, W, tags, names, loop, source

# ---------- water
def water(ctx, osm, grid, lo, hi, step=6.):
    nx, nz = int((hi[0] - lo[0]) // step) + 1, int((hi[1] - lo[1]) // step) + 1
    cover = ctx.data.get("landcover")
    m = raster([q for q, t in osm.areas(lambda t: t.get("natural") == "water" or t.get("waterway") == "riverbank" or t.get("water"))], lo[0], lo[1], nx, nz, step,
               [(q, 4) for q, t in osm.lines(lambda t: t.get("waterway") in ("river", "canal") and t.get("tunnel", "no") == "no")])
    if cover: m |= cover.grid(lo[0], lo[1], nx, nz, step) == 80
    return m, (nx, nz)

def water_pieces(ctx, m, lo, step, ground, near, level):
    """flat pieces no larger than a kilometre, so a river can fall along the way"""
    out = []; B = int(1024 // step)
    heights = ground.grid(lo[0], lo[1], m.shape[1], m.shape[0], step) if ground else np.full(m.shape, level, "f4")
    for j in range(0, m.shape[0], B):
        for i in range(0, m.shape[1], B):
            sub = m[j:j + B + 1, i:i + B + 1]
            if sub.sum() * step * step < 200 or not near(lo[0] + (i + B / 2) * step, lo[1] + (j + B / 2) * step, 2600): continue
            h = heights[j:j + B + 1, i:i + B + 1]
            cs, tree = cv2.findContours(np.pad(sub, 1).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
            for n, c in enumerate(cs):
                if tree[0][n][3] >= 0 or cv2.contourArea(c) * step * step < 200: continue
                part = np.zeros((sub.shape[0] + 2, sub.shape[1] + 2), np.uint8); cv2.drawContours(part, cs, n, 1, -1)
                inner = part[1:-1, 1:-1].astype(bool) & sub
                if not inner.any(): continue
                ring = lambda c: [[r1(lo[0] + (i + p[0][0] - 1) * step), r1(lo[1] + (j + p[0][1] - 1) * step)] for p in cv2.approxPolyDP(c, .8, True)]
                holes = [ring(cs[k]) for k in range(len(cs)) if tree[0][k][3] == n and cv2.contourArea(cs[k]) * step * step > 150]
                o = ring(c)
                if len(o) > 2: out.append({"height": r1(np.percentile(h[inner], 30)), "outline": o, "holes": [q for q in holes if len(q) > 2]})
    return out

# ---------- the whole scan
class Road:
    """the course every metre, for how far a spot is from it and how high the road is there"""
    def __init__(s, C, H, W):
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(C, axis=0).T))]; t = np.arange(0, d[-1], 1.5)
        s.P = np.c_[np.interp(t, d, C[:, 0]), np.interp(t, d, C[:, 1])]; s.H = np.interp(t, d, H); s.W = np.interp(t, d, W) / 2; s.T = cKDTree(s.P)
    def at(s, x, z, reach=60.):
        """distance, road height and half width for every spot of a grid"""
        d, i = s.T.query(np.c_[x.ravel(), z.ravel()], distance_upper_bound=reach); ok = i < len(s.P); i = np.minimum(i, len(s.P) - 1)
        return np.where(ok, d, reach).reshape(x.shape), s.H[i].reshape(x.shape), s.W[i].reshape(x.shape)
    def near(s, x, z, r): return s.T.query([x, z], distance_upper_bound=r)[0] < r

def terrain(ground, road, wet, x0, z0, n, step):
    """ground that meets the road: at the road's height beside it, the land's height a little farther, and low under water"""
    h = ground.grid(x0, z0, n, n, step).astype(float) if ground else None
    X, Z = np.meshgrid(x0 + np.arange(n) * step, z0 + np.arange(n) * step); d, y, hw = road.at(X, Z)
    if h is None:
        h = np.where(d < 60, y, road.H.mean())
    k = np.clip((d - hw - 1.5) / 14, 0, 1); k = k * k * (3 - 2 * k); h = (y - .15) * (1 - k) + h * k
    if wet is not None:
        m, lo, ws = wet; i = np.clip(((X - lo[0]) / ws).astype(int), 0, m.shape[1] - 1); j = np.clip(((Z - lo[1]) / ws).astype(int), 0, m.shape[0] - 1)
        under = m[j, i] & (d > hw + 2.5); h = np.where(under, h - np.clip((d - hw - 2.5) / 4, 0, 1) * 1.6, h)
    return h, d

def trees_in(ctx, osm, road, x0, z0, blocked, conifer, rng):
    """one tree for every crown the canopy shows: x, z, height, crown, kind"""
    g = ctx.data.get("elevation"); n = 512
    canopy = g.above(x0, z0, n, n, 1) if g else None
    if canopy is None and ctx.data.get("canopy"): canopy = ctx.data["canopy"].grid(x0, z0, n, n, 1)
    if canopy is None:   # no heights: trees where the land cover has woods
        cover = ctx.data.get("landcover")
        if not cover: return np.zeros((0, 5))
        c = cover.grid(x0, z0, n, n, 1); canopy = np.where(c == 10, 6 + 6 * rng.random((n // 8, n // 8)).repeat(8, 0).repeat(8, 1), 0)
        xs, zs = np.meshgrid(np.arange(3, n, 7), np.arange(3, n, 7)); x = np.clip(xs + rng.integers(-2, 3, xs.shape), 0, n - 1).ravel(); z = np.clip(zs + rng.integers(-2, 3, zs.shape), 0, n - 1).ravel(); k = canopy[z, x] > 0; x, z = x[k], z[k]
    else:
        canopy = np.where(blocked, 0, canopy); s = nd.gaussian_filter(canopy.astype("f4"), 1.0)
        z, x = np.nonzero((s > 2.2) & (s >= nd.maximum_filter(s, 5)))
    if not len(x): return np.zeros((0, 5))
    h = nd.maximum_filter(canopy, 3)[z, x]; X, Z = x0 + x + .5, z0 + z + .5
    d = road.T.query(np.c_[X, Z])[0]
    cover_frac = nd.uniform_filter((canopy > 2).astype("f4"), 9)[z, x]
    crown = np.clip(.9 + 2.6 * cover_frac + .05 * h, 1, 5.5)
    keep = ~blocked[z, x] & (d <= 600) & ((d <= 260) | (h > 5)) & (h > 2)
    kind = np.where(rng.random(len(x)) < conifer, 1, 2)
    return np.c_[X, Z, np.clip(h, 2, 35), crown, kind][keep]

def buildings(ctx, osm, road):
    """outlines from the map, and Overture's where the map has none: [outline, height or None, use]"""
    out = [(q[:-1], (number(t.get("height")) or (number(t.get("building:levels")) or 0) * 3.1) or None, t.get("building", "yes")) for q, t in osm.areas(lambda t: t.get("building", "no") != "no")]
    have = cKDTree(np.array([o.mean(0) for o, _, _ in out])) if out else None
    for ring, h in ctx.data.get("buildings") or []:
        if len(ring) > 3 and (have is None or have.query(ring.mean(0))[0] > 6): out.append((ring[:-1], h, "yes"))
    keep = []
    for o, h, use in out:
        x, z = o[:, 0], o[:, 1]; area = abs(np.dot(x, np.roll(z, -1)) - np.dot(z, np.roll(x, -1))) / 2; d, i = road.T.query(o.mean(0))
        if area < 12 or d > 700 or road.T.query(o)[0].min() < road.W[i] + 2: continue
        keep.append((o, h, use, area))
    return keep

KINDS = {"house": "house", "detached": "detached", "semidetached_house": "house", "terrace": "house", "residential": "apartments", "apartments": "apartments", "hotel": "apartments", "commercial": "commercial", "retail": "commercial", "office": "commercial", "school": "commercial", "industrial": "barn", "barn": "barn", "farm_auxiliary": "barn", "garage": "garage", "garages": "garage", "shed": "shed", "greenhouse": "greenhouse"}

def build_map(ctx, osm, road, ground, C, loop, bld, lo, hi):
    m = {"box": [r1(lo[0]), r1(hi[0]), r1(lo[1]), r1(hi[1])], "nodes": [], "poles": [], "water": [], "names": [], "turns": [], "junctions": [], "scene": {"items": [], "crowd": [], "trees": [], "crops": [], "mown": []}, "joined": 0}
    build = []
    for o, h, use, area in bld:
        kind = KINDS.get(use) or ("commercial" if area > 420 else "garage" if area < 45 else "yes")
        base = float(np.min([ground.grid(x, z, 1, 1, 1)[0, 0] for x, z in o[:: max(1, len(o) // 4)]])) if ground else float(road.H[road.T.query(o.mean(0))[1]])
        h = h or {"house": 5.5, "detached": 6, "apartments": 9, "commercial": 6, "barn": 6, "garage": 3, "shed": 2.8}.get(kind, 5)
        y = {"h": r1(max(2.4, min(h, 60) * .78)), "y": r1(base), "r": 0 if area > 300 or h > 11 else 1.6}
        if not y["r"]: y["flat"] = 1
        build.append([kind, "", [r1(v) for p in o for v in p], y])
    m["build"] = build
    roads = []
    for q, t in osm.lines(lambda t: kind_of(t) in ROADS and t.get("tunnel", "no") == "no"):
        if road.T.query(q)[0].min() > 500: continue
        k = kind_of(t); d = road.T.query(q)[0]
        # the parts that are not the course itself
        cut = np.flatnonzero(np.diff(np.r_[0, (d > 4).astype(int), 0])).reshape(-1, 2)
        for a, b in cut:
            p = q[max(0, a - 1):b + 1]
            if len(p) > 1: roads.append([r1(number(t.get("width")) or ROADS[k][0]), ROADS[k][3] or int(t.get("surface") in ("gravel", "dirt", "unpaved", "ground", "compacted", "fine_gravel")), t.get("name", ""), [r1(v) for pt in p for v in pt]])
    m["roads"] = roads
    areas = []
    for cls, f in (("parking", lambda t: t.get("amenity") == "parking"), ("wood", lambda t: t.get("natural") == "wood" or t.get("landuse") == "forest"), ("farmland", lambda t: t.get("landuse") == "farmland"), ("grass", lambda t: t.get("landuse") in ("grass", "meadow") or t.get("leisure") == "park"), ("residential", lambda t: t.get("landuse") == "residential")):
        areas += [[cls, [[r1(v) for p in q for v in p]]] for q, t in osm.areas(f) if road.T.query(q)[0].min() < 700]
    m["areas"] = areas
    return m

def life(ctx, osm, road, C, D, W, tags, loop_free):
    """traffic, people and animals for tools/world_hills.js, from the kind of road, what lies beside it and what has been seen there"""
    pop = (ctx.data.get("population") or {}).get("per_km2"); n = len(C); length = float(D[-1])
    busy = 1. if pop is None else float(np.clip(.45 + .28 * math.log10(1 + pop / 50), .45, 1.6))
    def spans(values):
        out = []
        for i, v in enumerate(values):
            if out and out[-1][2] == v: out[-1][1] = r1(D[i])
            else: out.append([r1(D[i]) if out else 0, r1(D[i]), v])
        out[-1][1] = 99999
        return out
    kinds = [kind_of(t) or "residential" for t in tags]
    # a race track, a cycle path and the like carry no cars
    cars = [0 if k in ("raceway", "cycleway", "path", "footway", "pedestrian", "bridleway") or t.get("motor_vehicle") == "no" else int(round(ROADS.get(k, ROADS["residential"])[1] * busy / 10) * 10) for k, t in zip(kinds, tags)]
    speed = [int(number(t.get("maxspeed")) or ROADS.get(k, ROADS["residential"])[2]) for k, t in zip(kinds, tags)]
    # people walk where a pavement or path runs beside the road
    walk = []; feet = [q for q, t in osm.lines(lambda t: t.get("highway") in ("footway", "path", "pedestrian", "cycleway") and t.get("tunnel", "no") == "no")]
    if feet:
        P = np.concatenate([R.resample(q, step=3)[0] for q in feet if len(q) > 1 and np.hypot(*np.diff(q, axis=0).T).sum() > 3]); T = cKDTree(P); g = np.gradient(C, axis=0); g /= np.hypot(*g.T)[:, None] + 1e-9; nrm = np.c_[-g[:, 1], g[:, 0]]
        for side in (1, -1):
            off = np.full(n, np.nan)
            for i in range(n):
                for j in T.query_ball_point(C[i], 22):
                    v = P[j] - C[i]; across, along = v @ nrm[i] * side, v @ g[i]
                    if W[i] / 2 + 1.8 < across < 20 and abs(along) < 3 and not across >= off[i]: off[i] = across
            ok = np.isfinite(off); q = np.flatnonzero(np.diff(np.r_[0, ok.astype(int), 0])).reshape(-1, 2)
            walk += [[r1(D[a]), r1(D[b - 1]), r1(side * float(np.median(off[a:b])))] for a, b in q if D[b - 1] - D[a] > 60]
    spots, look = [], None
    for p, t in osm.points:
        if t.get("tourism") == "viewpoint" and road.near(p[0], p[1], 70):
            d = road.P[road.T.query(p)[1]]; spots.append([[r1(p[0] + a), r1(p[1] + a * .3)] for a in np.arange(-4, 5, 2.)]); look = [r1(2 * p[0] - d[0]), r1(2 * p[1] - d[1])]
    seen = " ".join((q["name"] + " " + q["latin"]).lower() for g in (ctx.data.get("species") or {}).values() for q in g)
    cover = ctx.data.get("landcover"); wild = np.array([cover.grid(x - 60, z - 60, 13, 13, 10).ravel() if cover else np.zeros(169) for x, z in C[::10]])
    wild = np.isin(wild, (10, 20, 90)).mean(1) > .3 if cover else np.zeros(len(wild), bool)
    q = np.flatnonzero(np.diff(np.r_[0, wild.astype(int), 0])).reshape(-1, 2); woods = [(float(D[a * 10]), float(D[min(n - 1, b * 10 - 1)])) for a, b in q if b - a > 3]
    animals = [k for k, words in (("deer", ("odocoileus", "deer", "capreolus", "cerf", "elk")), ("turkey", ("meleagris", "wild turkey")), ("chipmunk", ("tamias", "chipmunk", "squirrel", "sciurus")), ("goat", ("oreamnos", "mountain goat", "capra ibex"))) if any(w in seen for w in words)]
    beasts = [[k, r1(a), r1(b)] for k in animals for a, b in woods]
    far = 100000
    return {"rail": [v for i in range(40) for v in (far + i * 6, far)], "cross": [], "walk": walk, "spots": spots, "look": look or [0, 0], "speed": spans(speed), "flow": spans(cars), "beasts": beasts}, {"busy": busy, "animals": animals, "cars_km": round(sum(1 for c in cars if c) * STEP / 1000, 1), "walk_km": round(sum(b - a for a, b, _ in walk) / 1000, 1), "viewpoints": len(spots)}

def extras(ctx, osm, road, C, D, tags, names):
    """bridges, power lines, guard rails and street names"""
    n = len(C); g = np.gradient(C, axis=0); T = cKDTree(C)
    q = np.flatnonzero(np.diff(np.r_[0, np.array([t.get("bridge", "no") != "no" for t in tags]).astype(int), 0])).reshape(-1, 2)
    props = {"signs": [], "decks": [[r1(D[a]), r1(D[b - 1])] for a, b in q if b - a > 1]}
    wires = [[1 if t.get("power") == "line" else 0, [[r1(v) for v in p] for p in (l if t.get("power") == "line" else R.resample(l, step=40)[0])]] for l, t in osm.lines(lambda t: t.get("power") in ("line", "minor_line")) if road.T.query(R.resample(l, step=20)[0])[0].min() < 150]
    if wires: props["wires"] = wires
    rails = []
    for l, t in osm.lines(lambda t: t.get("barrier") in ("guard_rail", "jersey_barrier")):
        p = R.resample(l, step=4)[0]; d, i = T.query(p)
        for side in (1, -1):
            s = np.sign(g[i, 0] * (p[:, 1] - C[i, 1]) - g[i, 1] * (p[:, 0] - C[i, 0]))
            k = np.sort(i[(d < 12) & (s == side)])
            for run in np.split(k, np.where(np.diff(k) > 4)[0] + 1) if len(k) else []:
                if len(run) > 3: rails.append([r1(D[run[0]]), r1(D[run[-1]]), side, "steel"])
    if rails: props["rails"] = rails
    over = []
    for l, t in osm.lines(lambda t: t.get("bridge", "no") != "no" and kind_of(t) in ROADS):
        p = R.resample(l, step=3)[0]; d, i = T.query(p); k = int(np.argmin(d))
        u = p[min(k + 1, len(p) - 1)] - p[max(k - 1, 0)]; v = g[i[k]]
        if d[k] < 3 and abs(u @ v) / (np.hypot(*u) * np.hypot(*v) + 1e-9) < .6: over.append({"l": [[r1(x) for x in pt] for pt in l], "y": None, "w": 9.6 if ROADS[kind_of(t)][0] >= 7 else 3.4, "k": "road" if ROADS[kind_of(t)][0] >= 7 else "foot"})
    if over: props["over"] = over
    out = []
    for i, nm in enumerate(names):
        if out and out[-1][2] == nm: out[-1][1] = r1(D[i])
        else: out.append([r1(D[i]), r1(D[i]), nm])
    return props, [q for q in out if q[2] and q[1] - q[0] > 80]

def data_url(b): return "data:application/octet-stream;base64," + base64.b64encode(b).decode()

def build(ctx, say=print, tree_room=110000):
    osm = Osm(ctx); ground = ctx.data.get("elevation")
    say("  the course")
    C1, H1, W1, tags1, names1, loop, hsource = course(ctx, osm)
    laps = ctx.route.laps
    if laps > 1 and not loop: C1, H1, W1, tags1, names1 = [np.concatenate([a, a[::-1]]) if isinstance(a, np.ndarray) else a + a[::-1] for a in (C1, H1, W1, tags1, names1)]; loop = True; ctx.note("The line is not a loop, so each lap goes there and back.")
    rep = lambda a: (np.concatenate([a] + [a[1:]] * (laps - 1)) if isinstance(a, np.ndarray) else a + a[1:] * (laps - 1))
    C, H, W, tags, names = rep(C1), rep(H1), rep(W1), rep(tags1), rep(names1)
    D = np.r_[0, np.cumsum(np.hypot(*np.diff(C, axis=0).T))]
    road = Road(C1, H1, W1)
    conifer = .3
    plants = (ctx.data.get("species") or {}).get("Plantae", [])
    if plants:
        con = sum(p["seen"] for p in plants if any(w in (p["name"] + p["latin"]).lower() for w in ("pine", "spruce", "fir", "cedar", "picea", "pinus", "abies", "thuja", "larix", "juniper", "cypress")))
        leaf = sum(p["seen"] for p in plants if any(w in (p["name"] + p["latin"]).lower() for w in ("maple", "oak", "birch", "poplar", "aspen", "acer", "quercus", "betula", "populus", "willow", "salix", "ash", "elm", "linden")))
        if con + leaf > 20: conifer = float(np.clip(con / (con + leaf), .05, .9))
    say("  water and buildings")
    lo, hi = C.min(0) - 1700, C.max(0) + 1700; ws = 6. if max(hi - lo) < 15000 else 12.
    wm, _ = water(ctx, osm, ground, lo, hi, ws); wet = (wm, lo, ws)
    pieces = water_pieces(ctx, wm, lo, ws, ground, road.near, float(H.mean()) - 1)
    bld = buildings(ctx, osm, road)
    say("  ground and trees")
    # squares of 512 m round the road, and how near the road comes to each
    cells = []
    for ix in range(int(lo[0] // 512), int(hi[0] // 512) + 1):
        for iz in range(int(lo[1] // 512), int(hi[1] // 512) + 1):
            x, z = np.meshgrid(ix * 512 + np.arange(0, 513, 32.), iz * 512 + np.arange(0, 513, 32.)); d = max(0, road.T.query(np.c_[x.ravel(), z.ravel()])[0].min() - 23)
            if d <= 1500: cells.append((d, ix, iz))
    cells.sort()
    tiles, parts, T = [], [], []
    lines = [(q, (number(t.get("width")) or ROADS[kind_of(t)][0]) + 2) for q, t in osm.lines(lambda t: kind_of(t) in ROADS)] + [(C1, float(W1.max()) + 3)]
    hard = [o for o, _, _, _ in bld] + [q for q, t in osm.areas(lambda t: t.get("amenity") == "parking" or t.get("leisure") == "pitch")]
    ptrees = np.array([p for p, t in osm.points if t.get("natural") == "tree"]).reshape(-1, 2)
    for count, (d, ix, iz) in enumerate(cells):
        x0, z0 = ix * 512, iz * 512; e = {"x": ix, "z": iz}; part = {}
        def add(k, b): part[k] = b; e[k] = len(b)
        fine = d <= 620
        h8, dist8 = terrain(ground, road, wet, x0, z0, 65, 8); base = float(math.floor(h8.min()) - 20); e["b"] = base
        h8 = np.where(dist8 < 1500, h8, np.nan) if d > 1000 else h8
        can = np.zeros((65, 65), "u1")
        if fine:
            for g, n, step, reach in (("g1", 513, 1, 40), ("g2", 257, 2, 150)):
                if d > reach: continue
                v, q = terrain(ground, road, wet, x0, z0, n, step); v = np.where(q <= reach, v, np.nan)
                if g == "g1":
                    X, Z = np.meshgrid(x0 + np.arange(n), z0 + np.arange(n))
                    q = road.at(X, Z)[0]; v = np.where(q <= reach, v, np.nan)
                add(g, gz(pack(v - base, .05)))
            blocked = raster(hard, x0, z0, 512, 512, 1, lines) | raster([], x0, z0, 512, 512, 1)
            i = np.clip(((x0 + np.arange(512) - lo[0]) / ws).astype(int), 0, wm.shape[1] - 1); j = np.clip(((z0 + np.arange(512) - lo[1]) / ws).astype(int), 0, wm.shape[0] - 1); wet_here = wm[np.ix_(j, i)]; blocked |= wet_here
            rng = np.random.default_rng(abs(ix * 7919 + iz * 104729) + 1)
            t = trees_in(ctx, osm, road, x0, z0, blocked, conifer, rng)
            own = ptrees[(ptrees[:, 0] // 512 == ix) & (ptrees[:, 1] // 512 == iz)]
            if len(own): t = np.r_[t, np.c_[own, rng.uniform(5, 11, len(own)), rng.uniform(1.6, 3.2, len(own)), np.where(rng.random(len(own)) < conifer, 1, 2)]]
            if len(t): T.append(t)
            small = wet_here[2::4, 2::4]
            if small.any(): add("w", gz(np.packbits(small.ravel(), bitorder="little").tobytes()))
            above = ground.above(x0, z0, 513, 513, 1) if ground else None
            if above is None and ctx.data.get("canopy"): above = ctx.data["canopy"].grid(x0, z0, 513, 513, 1)
            if above is not None:
                above = np.where(raster(hard, x0, z0, 513, 513, 1), 0, above)
                can = np.round(np.clip(nd.maximum_filter(nd.uniform_filter(np.where(above > 2, above, 0), 5), 3)[::8, ::8], 0, 40) * 4).astype("u1")
        elif ctx.data.get("landcover"):
            can = np.where(ctx.data["landcover"].grid(x0, z0, 65, 65, 8) == 10, 44, 0).astype("u1")
        add("g8", gz(pack(h8 - base, .05) + can.tobytes()))
        tiles.append(e); parts.append(part)
        if count % 10 == 9: say("    %d of %d squares" % (count + 1, len(cells)))
    T = np.concatenate(T) if T else np.zeros((0, 5))
    # keep the drawing within what a phone can show: all near the road, fewer the farther out
    near = road.T.query(T[:, :2])[0] if len(T) else np.zeros(0)
    room = int(min(tree_room, 3200 * len(C1) * STEP / 1000 + 6000))
    found = len(T)
    if len(T) > room:
        weight = 1 / (1 + (near / 60) ** 2) + .03; keep = np.argsort(np.random.default_rng(3).random(len(T)) ** (1 / weight))[::-1][:room]; T = T[np.sort(keep)]
    say("  %d trees%s" % (len(T), " of %d found" % found if found > len(T) else ""))
    for e, part in zip(tiles, parts):
        a = T[(T[:, 0] // 512 == e["x"]) & (T[:, 1] // 512 == e["z"])][:3000] if len(T) else T
        if len(a):
            part["t"] = gz(struct.pack("<I", len(a)) + b"".join(np.clip(np.round((a[:, c] - o) * m), 0, top).astype(ty).tobytes() for c, o, m, top, ty in ((0, e["x"] * 512, 10, 5119, "<u2"), (1, e["z"] * 512, 10, 5119, "<u2"), (2, 0, 4, 255, "u1"), (3, 0, 10, 255, "u1"), (4, 0, 1, 3, "u1"), (4, 0, 1, 3, "u1")))); e["t"] = len(part["t"])
    body = [part[k] for part in parts for k in ("g8", "g2", "g1", "t", "w") if k in part]   # the order the app reads them in
    say("  the hills far away")
    far = {}; cover = ctx.data.get("landcover")
    for name, step, a, b in (("far40", 40, 1300, 4500), ("far120", 120, 4200, 12000)):
        x0, x1 = [int(v // step * step) for v in (C[:, 0].min() - b, C[:, 0].max() + b + step)]; z0, z1 = [int(v // step * step) for v in (C[:, 1].min() - b, C[:, 1].max() + b + step)]
        nx, nz = (x1 - x0) // step + 1, (z1 - z0) // step + 1
        h = ground.grid(x0, z0, nx, nz, step).astype(float) if ground else np.full((nz, nx), float(H.mean()))
        c = cover.grid(x0, z0, nx, nz, step) if cover else np.zeros((nz, nx), "u1")
        X, Z = np.meshgrid(x0 + np.arange(nx) * step, z0 + np.arange(nz) * step); d = road.T.query(np.c_[X[::4, ::4].ravel(), Z[::4, ::4].ravel()])[0].reshape(X[::4, ::4].shape); d = d.repeat(4, 0).repeat(4, 1)[:nz, :nx]
        cv = np.select([c == 80, c == 10, c == 50, np.isin(c, (40, 30))], [3, 1, 4, 2], 6).astype("u1")
        h = np.where(c == 80, h - (3 if step == 40 else 10), h); bad = (d < a) | (d > b); h = np.where(bad, np.nan, h); cv[bad] = 0
        far[name] = {"x0": x0, "z0": z0, "step": step, "cols": nx, "rows": nz}
        data = gz(pack(h, .25) + (cv.tobytes() if name == "far40" else b"")); far[name]["n"] = len(data); body.append(data)
        if name == "far120": data = gz(cv.tobytes()); far[name]["c"] = len(data); body.append(data)
    head = gz(json.dumps({"tiles": tiles, "far": far, "water": [[w["height"], w["outline"], w["holes"]] for w in pieces], "build": []}, separators=(",", ":")).encode())
    scan = b"SCN1" + struct.pack("<I", len(head)) + head + b"".join(body)
    say("  the map beside the road")
    mp = build_map(ctx, osm, road, ground, C, loop, bld, C.min(0) - 900, C.max(0) + 900)
    mp["life"], lf = life(ctx, osm, road, C, D, W, tags, loop)
    props, street = extras(ctx, osm, road, C, D, tags, names)
    mp["names"] = street
    mp["credit"] = ". ".join(ctx.credits)
    length = float(D[-1]); track = all(kind_of(t) == "raceway" for t in tags1 if t) and any(tags1)
    half = [int(round((w / 2 + 1) * 100)) for w in W]
    end = r1(length + 10)
    ride = {"name": ctx.name, "theme": "forest", "flat": False, "version": 1, "scan": None, "lane": r1(min(2.2, max(1.2, float(np.median(W)) / 2 - 1.6))),
            "pts": [[round(float(x), 2), round(float(z), 2), round(float(h), 2)] for (x, z), h in zip(C, H)], "bank": [0] * len(C), "half": half,
            "road": {"edge": [[0, end, "one"]], "centre": [[0, end, "solid" if not track else "dash"]], "gaps": [[0, end, 9]] if track else []},
            "props": props, "turns": [], "back": [], "fine": [], "names": street, "signs": [], "looks": []}
    ups = float(np.maximum(np.diff(H), 0).sum())
    summary = {"length_km": round(length / 1000, 2), "lap_km": round(float(np.hypot(*np.diff(C1, axis=0).T).sum()) / 1000, 2), "laps": laps, "loop": bool(loop), "climb_m": round(ups), "lowest_m": round(float(H.min())), "highest_m": round(float(H.max())), "heights_from": hsource,
               "trees": len(T), "trees_found": found, "conifer_share": round(conifer, 2), "buildings": len(mp["build"]), "side_roads": len(mp["roads"]), "water_pieces": len(pieces), "guard_rails": len(props.get("rails", [])), "power_lines": len(props.get("wires", [])), "bridges_on_course": len(props["decks"]), "bridges_over": len(props.get("over", [])),
               "lamps": sum(1 for p, t in osm.points if t.get("highway") == "street_lamp" and road.near(p[0], p[1], 40)), "benches": sum(1 for p, t in osm.points if t.get("amenity") == "bench" and road.near(p[0], p[1], 40)), "traffic_signs": sum(1 for p, t in osm.points if ("traffic_sign" in t or t.get("highway") in ("stop", "traffic_signals")) and road.near(p[0], p[1], 30)),
               "road_kinds": sorted({kind_of(t) or "not on a mapped road" for t in tags1}), "off_map_share": round(sum(1 for t in tags1 if not t) / max(1, len(tags1)), 3), **lf}
    ride["scan"] = data_url(scan)
    return ride, mp, scan, summary, (C1, H1, W1, tags1, loop)
