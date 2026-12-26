"""What people made along the route, square by square, for tools/world_dutch.js: streets, pavements, beaches, pools, houses, piers, boats, parked cars, lamps,
stone walls. The places come from OpenStreetMap and Overture; what no map says (where a car stands, a dry stone wall along a lane, a boat at a pier) is filled in by rule.
python3 town.py [ix,iz ...]          after ground.py. Writes d/<ix>_<iz>.bin and town.json"""
from ml import *
import land, sys, re
from multiprocessing import Pool
import pyarrow.parquet as pq
co = json.load(open(OUT + "course.json")); Q = np.array(co["points"]); C, Y = Q[:, :2], Q[:, 2]; HF = np.array(co["half"]); KC = cKDTree(C); LINE = LineString(C); S = land.shore()
R10 = lambda v: np.round(np.asarray(v) * 10).astype(int); step = lambda P, o: [int(v) for v in np.diff(R10(np.asarray(P) - o), axis=0, prepend=[[0] * len(P[0])]).ravel()]
WIDE = dict(primary=4.7, secondary=3.5, tertiary=3.2, residential=2.7, living_street=2.5, unclassified=2.5, service=1.9, track=1.3, primary_link=2.6, secondary_link=2.6, tertiary_link=2.6)
def ground(P):
    """height at spots, from the finished squares"""
    global _G
    P = np.asarray(P, float).reshape(-1, 2); o = np.full(len(P), np.nan)
    for i, j in {(int(a // 512), int(b // 512)) for a, b in P}:
        k = (P[:, 0] // 512 == i) & (P[:, 1] // 512 == j)
        for g, st, w in (("g1", 1, 513), ("g2", 2, 257), ("g8", 8, 65)):
            if (g, i, j) not in _G:
                f = OUT + "scan/%s/%d_%d.bin" % (g, i, j)
                if os.path.exists(f): b = gzip.open(f).read(); n = w * w; d = np.frombuffer(b[:n], "u1").astype(int) + 256 * np.frombuffer(b[n:2 * n], "u1").astype(int); v = np.cumsum(np.cumsum(d.reshape(w, w), 0), 1) & 65535; v = np.where(v > 32767, v - 65536, v) * .05; v[np.unpackbits(np.frombuffer(b[2 * n:2 * n + (n + 7) // 8], "u1"), bitorder="little")[:n].reshape(w, w) > 0] = np.nan; _G[g, i, j] = v
                else: _G[g, i, j] = None
            v = _G[g, i, j]; q = k & np.isnan(o)
            if v is not None and q.any(): o[q] = nd.map_coordinates(v, [(P[q, 1] - j * 512) / st, (P[q, 0] - i * 512) / st], order=1, mode="nearest")
    return np.nan_to_num(o)
_G = {}

# ---- houses
def houses():
    """every building within 2.5 km: outline, ground, top, look. Looks: 1 old town, stone 2 village street 3 villa 4 flats 5 hotel 6 new villa 8 shed 9 hall 10 church 11 roof on posts"""
    t = pq.read_table(RAW + "building.parquet", columns=["geometry", "height", "num_floors", "class"]); g = shapely.transform(shapely.force_2d(shapely.from_wkb(t["geometry"].to_pylist())), lambda p: np.c_[ll2xz(p[:, 0], p[:, 1])]); o = []; N, W, R = osm(); old = [e.buffer(60) for e, _ in shapes(N, W, R, lambda t: t.get("historic") == "citywalls" or t.get("barrier") == "city_wall")]; wall = [Point(N[i][:2]) for q, t in W.values() if "city_wall" in t.get("barrier", "") or t.get("historic") == "citywalls" for i in q if i in N]; hull = shapely.convex_hull(shapely.union_all([p for p in wall if p.distance(LINE) < 700])); shapely.prepare(hull)
    pray = shapely.STRtree([e for e, _ in shapes(N, W, R, lambda t: t.get("amenity") == "place_of_worship" or t.get("building") in ("church", "chapel", "cathedral"))])
    for p, h, f, c in zip(g, t["height"].to_pylist(), t["num_floors"].to_pylist(), t["class"].to_pylist()):
        for e in getattr(p, "geoms", [p]):
            e = Polygon(e.exterior); a = e.area
            if a < 9: continue
            m = np.array(e.centroid.coords[0]); d = float(KC.query(m)[0])
            if d > 2500: continue
            r = np.random.default_rng(int(abs(m[0] * 31 + m[1] * 17))); town = shapely.contains_xy(hull, *m); church = len(pray.query(e, predicate="intersects")) > 0 and a > 60; H = max(h or 0, (f or 0) * 3. + .8 if f else 0)
            if not H: H = 2.9 if a < 40 else (6.4 if r.random() < .6 else 3.8) if a < 260 else 6.8 if a < 600 else 9.5
            if c in ("hotel", "apartments"): H = max(H, 9.8 if a > 250 else 6.6)
            if a > 45 and c != "roof": H = max(H, 3.6 if r.random() < .35 else 6.2 if town or a > 85 else 4.6)
            st = 10 if church else 9 if c in ("industrial", "warehouse", "retail", "commercial") and a > 250 else 11 if c == "roof" else 8 if a < 40 else 1 if town else 5 if c == "hotel" or a > 900 and H > 8 else 4 if c == "apartments" or a > 330 and H > 6 else 2 if c in ("terrace", "residential") and a < 150 else 6 if r.random() < .22 else 3
            if st == 10: H = max(H, 8 if a < 250 else 13)
            o.append((e, m, d, min(H, 34), st))
    G = np.array([v[0] for v in o]); M = np.array([v[1] for v in o]); return dict(g=G, m=M, d=np.array([v[2] for v in o]), h=np.array([v[3] for v in o]), st=np.array([v[4] for v in o]), y=ground(M))
def seen(a):
    """rays over the roofs from spots along the route: the farthest spot each building is seen from"""
    P, Z, I, T, x0, z0 = a; r = [3.]
    while r[-1] < 1500: r.append(r[-1] + max(2.5, r[-1] * .012))
    r = np.array(r); b = np.arange(0, 2 * np.pi, .008); dx, dz = np.cos(b)[:, None] * r, np.sin(b)[:, None] * r; best = {}
    for x, z, y in P:
        u, v = np.clip(((x + dx - x0) / 3).astype(int), 0, T.shape[1] - 1), np.clip(((z + dz - z0) / 3).astype(int), 0, T.shape[0] - 1); s = (T[v, u] - y) / r; m = np.maximum.accumulate(s, 1); k = (s >= np.c_[np.full((len(b), 1), -9.), m[:, :-1]]) & (I[v, u] > 0); i, q = I[v, u][k], np.broadcast_to(r, k.shape)[k]
        for n in np.argsort(q): best[i[n]] = max(best.get(i[n], 0), q[n])
    return best

def cut(gs, k): return shapely.unary_union(gs).buffer(0) if gs else Polygon()
def load():
    f = OUT + "near.pkl"
    if os.path.exists(f): return pickle.load(open(f, "rb"))
    t0 = time.time(); N, W, R = osm(); L = shapely.simplify(LINE, 1); shapely.prepare(L); H = houses(); x0, z0 = C.min(0) - 1600; w, h = ((C.max(0) + 1600 - [x0, z0]) / 3).astype(int); tf = rasterio.Affine(3, 0, x0, 0, 3, z0); o = np.argsort(H["y"] + H["h"]); I = rasterio.features.rasterize([(H["g"][n], n + 1) for n in o], out_shape=(h, w), transform=tf, dtype="int32"); x, z = np.meshgrid(x0 + np.arange(0, w, 4) * 3., z0 + np.arange(0, h, 4) * 3.); T = nd.zoom(np.nan_to_num(ground(np.c_[x.ravel(), z.ravel()])).reshape(x.shape), 4, order=0)[:h, :w]; T = np.pad(T, ((0, h - T.shape[0]), (0, w - T.shape[1])), mode="edge").astype("f4"); T = np.where(I > 0, np.r_[0, H["y"] + H["h"]][I], T).astype("f4"); J = np.array_split(np.c_[C, Y + 2.4][::5], 24)
    far = np.zeros(len(H["g"]) + 1)
    with Pool(4) as p:
        for b in p.imap_unordered(seen, [(j, None, I, T, x0, z0) for j in J]):
            for n, e in b.items(): far[n] = max(far[n], e)
    H["seen"] = far[1:]; keep = (H["d"] < 170) | (H["seen"] > 0) & (H["d"] < 420) | (H["seen"] > 0) & (H["h"] > 8.5) & (H["d"] < 1300); H = {k: v[keep] for k, v in H.items()}; print("houses", len(H["g"]), "of", len(keep), round(time.time() - t0), flush=True)
    near = lambda g, m: g.distance(L) < m
    roads, walk, other, wlk = [], [], [], []
    for q, t in W.values():
        k = t.get("highway"); p = [N[i][:2] for i in q if i in N]
        if len(p) < 2 or not k or t.get("tunnel") == "yes": continue
        l = LineString(p)
        if not near(l, 230 if k in WIDE else 130): continue
        if k in ("pedestrian", "footway") and (t.get("area") == "yes" or q[0] == q[-1] and k == "pedestrian") and len(p) > 3: walk.append(Polygon(p).buffer(0)); continue
        if k in WIDE:
            wd = WIDE[k] * (.8 if t.get("oneway") == "yes" and k not in ("primary",) else 1); un = t.get("surface") in ("gravel", "compacted", "dirt", "ground", "unpaved", "fine_gravel", "sand") or k == "track"; roads.append((l, wd, k, un, t))
        elif k in ("pedestrian", "footway", "steps", "cycleway", "path"): wlk.append((l.buffer(2.6 if k == "pedestrian" else 1.3 if k == "cycleway" else .9, cap_style="flat"), 1 if k == "cycleway" else 14 if k == "path" or t.get("surface") in ("gravel", "compacted", "dirt", "ground", "unpaved", "sand") else 4))
    own = cut([LineString(C[a:min(a + 60, len(C))]).buffer(float(HF[a:a + 60].mean()) + .25) for a in range(0, len(C) - 1, 59)], 0)
    tar = cut([l.buffer(w, join_style="round") for l, w, k, un, t in roads if not un] + [own], 0); dirt = cut([l.buffer(w) for l, w, k, un, t in roads if un], 0).difference(tar); B = shapely.STRtree(H["g"]); dens = cKDTree(H["m"][H["h"] > 3])
    def town(l): m = np.array(l.interpolate(.5, normalized=True).coords[0]); return len(dens.query_ball_point(m, 70)) >= 9
    side = cut([l.buffer(w + 1.9, cap_style="flat") for l, w, k, un, t in roads if not un and k not in ("service", "track") and town(l)] + [LineString(C[a:a + 9]).buffer(float(HF[a]) + 2.1, cap_style="flat") for a in range(0, len(C) - 2, 8) if len(dens.query_ball_point(C[a], 70)) >= 9], 0); sand = cut([g for g, t in shapes(N, W, R, lambda t: t.get("natural") in ("beach", "sand")) if near(g, 400)], 0); park = [g for g, t in shapes(N, W, R, lambda t: t.get("amenity") == "parking" and t.get("parking") != "underground") if near(g, 200)]; P = []; used = tar
    def lay(g, k, m=200):
        nonlocal used
        g = g.difference(used).buffer(0); P.append((g, k)); used = shapely.unary_union([used, g])
    P.append((tar, 1)); lay(cut([g for g, t in shapes(N, W, R, lambda t: t.get("leisure") == "swimming_pool") if near(g, 220)], 0), 18); lay(cut(park, 0), 5); lay(cut([g for g, t in shapes(N, W, R, lambda t: t.get("leisure") in ("pitch", "track")) if near(g, 200)], 0), 19); lay(cut([g for g, k in wlk if k == 1], 0), 1); lay(cut(walk + [g for g, k in wlk if k == 4], 0).buffer(0), 4); lay(side, 4); lay(dirt, 14); lay(cut([g for g, k in wlk if k == 14], 0), 14); lay(sand, 20)
    print("ground laid", round(time.time() - t0), flush=True); yard = cut([shapely.buffer(g, 5.) for g, d, s in zip(H["g"], H["d"], H["st"]) if d < 200 and s != 8], 0); lay(yard, 8)
    lay(cut([g for g, t in shapes(N, W, R, lambda t: t.get("landuse") in ("grass", "recreation_ground", "village_green") or t.get("leisure") in ("park", "garden", "playground")) if near(g, 200)], 0), 9); lay(cut([g for g, t in shapes(N, W, R, lambda t: t.get("landuse") == "farmland") if near(g, 400)], 0), 12); lay(cut([g for g, t in shapes(N, W, R, lambda t: t.get("landuse") in ("meadow", "orchard") or t.get("natural") == "grassland") if near(g, 400)], 0), 11)
    zone = shapely.simplify(L, 20).buffer(260); P = [(g.intersection(zone), k) for g, k in P]; print("laid", round(time.time() - t0), flush=True)
    nodes = {k: np.array([[a, b] for a, b, t in N.values() if t and f(t) and KC.query([a, b])[0] < 160]).reshape(-1, 2) for k, f in dict(lamp=lambda t: t.get("highway") == "street_lamp", bollard=lambda t: t.get("barrier") == "bollard", bench=lambda t: t.get("amenity") == "bench", bin=lambda t: t.get("amenity") == "waste_basket", abri=lambda t: t.get("highway") == "bus_stop", rack=lambda t: t.get("amenity") == "bicycle_parking", tree=lambda t: t.get("natural") == "tree", shade=lambda t: t.get("amenity") == "shelter", eat=lambda t: t.get("amenity") in ("restaurant", "cafe", "bar", "ice_cream", "pub", "fast_food") or "shop" in t).items()}
    lines = {k: [(LineString([N[i][:2] for i in q if i in N]), t) for q, t in W.values() if f(t) and len([i for i in q if i in N]) > 1] for k, f in dict(pier=lambda t: t.get("man_made") in ("pier", "quay"), wall=lambda t: t.get("barrier") in ("wall", "retaining_wall"), hedge=lambda t: t.get("barrier") == "hedge", fort=lambda t: t.get("barrier") == "city_wall" or t.get("historic") == "citywalls", coast=lambda t: t.get("natural") == "coastline").items()}; lines = {k: [(g, t) for g, t in v if near(g, 700)] for k, v in lines.items()}
    r = dict(H=H, P=P, roads=[(l, w, k, un, town(l), t.get("name", "")) for l, w, k, un, t in roads], park=park, nodes=nodes, lines=lines, tar=tar, side=side, sand=sand); pickle.dump(r, open(f, "wb"), 4); print("near", round(time.time() - t0), flush=True); return r

def rings(g, o, tol, small):
    r = []
    for p in getattr(g, "geoms", [g]):
        if p.geom_type != "Polygon" or p.area < small: continue
        p = shapely.simplify(p, tol)
        if p.is_empty or p.geom_type != "Polygon": continue
        r.append([step(np.array(q.coords)[:-1], o) for q in [p.exterior] + [i for i in p.interiors if Polygon(i).area > small]])
    return r
def fronts(A):
    """lamps, stone walls and garden walls, drives, cars at the kerb, all along the streets: what the maps leave out"""
    f = OUT + "along.pkl"
    if os.path.exists(f): return pickle.load(open(f, "rb"))
    rng = np.random.default_rng(7); H = A["H"]; HT = shapely.STRtree(H["g"]); TT = A["tar"]; shapely.prepare(TT); SD = shapely.unary_union([g for g, k in A["P"] if k in (4, 14, 18, 5, 19, 20)]); shapely.prepare(SD); out = dict(lamp=[], car=[], wall=[], drive=[], fence=[]); own = [(LineString(C[a:a + 41]), float(HF[a:a + 41].mean()), "own", False, None, "") for a in range(0, len(C) - 20, 40)]; dens = cKDTree(H["m"][H["h"] > 3])
    for l, w, k, un, tw, nm in own + A["roads"]:
        if un or k == "service" or l.length < 12: continue
        if k != "own":   # not a second time along the course itself
            m = l.interpolate(.5, normalized=True)
            if KC.query([m.x, m.y])[0] < 6: continue
        n = int(l.length / 2); s = np.linspace(0, l.length, n + 1); q = shapely.get_coordinates(shapely.line_interpolate_point(l, s)); v = np.gradient(q, axis=0); v /= np.hypot(*v.T)[:, None] + 1e-9; nn = np.c_[-v[:, 1], v[:, 0]]; near = KC.query(q)[0] < 150; tn = np.array([len(b) for b in dens.query_ball_point(q, 60)]); busy = tn >= 7
        for sd in (1, -1):
            for i in range(0, n, 14):   # a lamp every 28 m, on one side
                if sd == (1 if int(abs(q[0, 0])) % 2 else -1) and busy[i] and near[i]: out["lamp"].append([*(q[i] + nn[i] * sd * (w + 1.5)), math.atan2(-nn[i, 1] * sd, -nn[i, 0] * sd)])
            o = w + (2.15 if tn.mean() >= 7 else 1.3); e = q + nn * sd * o; free = ~shapely.contains_xy(TT, e[:, 0], e[:, 1]) & (land.at(S, "s", e[:, 0], e[:, 1]) > 6) & (land.at(S, "b", e[:, 0], e[:, 1]) > 6) & near; hit = np.zeros(len(e), bool); hit[HT.query(shapely.points(e), predicate="dwithin", distance=1.4)[0]] = True; open_ = shapely.contains_xy(SD, *(q + nn * sd * (o + .9)).T); free &= ~hit & ~open_; back = q + nn * sd * (o + 9); bh = np.zeros(len(e), bool); bh[HT.query(shapely.points(back), predicate="dwithin", distance=9)[0]] = True
            i = 0
            while i < n:
                if not free[i]: i += 1; continue
                j = i
                while j < n and free[j]: j += 1
                a = i
                while a < j - 3:   # a wall with a gate every so often; behind the gate a drive
                    b = min(j, a + int(rng.integers(7, 14) if bh[a:j].any() else rng.integers(20, 60))); town = tn[a:b].mean() >= 7; kind = 2 if town else 1; put = rng.random() < (.66 if town and bh[a:b].any() else .45 if not town and k in ("own", "unclassified", "residential") and w < 3 else .0)
                    if put and b - a > 2: out["wall"].append([kind, round(float(rng.uniform(.8, 1.4) if town else rng.uniform(.85, 1.25)), 2), e[a:b + 1 if b < len(e) else b].tolist()])
                    if b < j - 2 and bh[min(b + 1, n)] or not put and bh[a]: c = min(b + 1, n); out["drive"].append([*e[c], *(nn[c] * sd), k == "own", float(KC.query(e[c])[0])])
                    a = b + 2
                i = j
            if tn.mean() >= 6 and k in ("residential", "tertiary", "secondary", "living_street") and w > 2.1:
                for i in range(2, n - 2, 3):
                    if near[i] and KC.query(q[i])[0] < 110 and rng.random() < .33 and sd == 1: p = q[i] + nn[i] * sd * (w - .95); d = KC.query(p)[0]; ok = d > 4.6 and not hit[i]; a = math.atan2(v[i, 1], v[i, 0]); ok and out["car"].append([*p, math.degrees(a)])
    pickle.dump(out, open(f, "wb"), 4); return out
def lots(A):
    """rows of cars on the car parks, with room left between the rows to drive, and the free places in them"""
    rng = np.random.default_rng(11); cs, free = [], []
    for g in A["park"]:
        r = np.array(shapely.minimum_rotated_rectangle(g).exterior.coords); e1, e2 = r[1] - r[0], r[2] - r[1]; e1, e2 = (e1, e2) if np.hypot(*e1) > np.hypot(*e2) else (e2, e1); l1, l2 = np.hypot(*e1), np.hypot(*e2)
        if l2 < 4 or l1 < 6: continue
        e1, e2 = e1 / l1, e2 / l2; c = r[:4].mean(0); inn = shapely.buffer(g, -.9); shapely.prepare(inn); rows = [0.] if l2 < 9 else [q for n in range(int((l2 - 5) // 16) + 1) for q in (-l2 / 2 + 2.9 + 16 * n, -l2 / 2 + 2.9 + 16 * n + 10.6) if q < l2 / 2 - 2.4]; rate = rng.uniform(.4, .75)
        for o in rows:
            for f in np.arange(-l1 / 2 + 1.6, l1 / 2 - 1.4, 2.65):
                p = c + e1 * f + e2 * o; q = [p + e2 * 2, p - e2 * 2]
                if not all(shapely.contains_xy(inn, *t) for t in q): continue
                v = e2 if rng.random() < .5 else -e2; a = math.degrees(math.atan2(v[1], v[0])); (cs if rng.random() < rate else free).append([*p, a + rng.normal(0, 1.4)])
    return cs, free
def boats(A):
    """boats at both sides of the piers, and at anchor in the bays"""
    rng = np.random.default_rng(3); o = []; pier = []
    for g, t in A["lines"]["pier"]:
        p = np.array(g.coords); ar = Polygon(p).buffer(0) if g.is_ring and len(p) > 3 else None
        if ar is not None and ar.area > 5: pier.append(ar if ar.geom_type == "Polygon" else max(ar.geoms, key=lambda e: e.area)); r = np.array(shapely.minimum_rotated_rectangle(ar).exterior.coords); e = sorted([(np.hypot(*(r[1] - r[0])), 0), (np.hypot(*(r[2] - r[1])), 1)]); k = e[1][1]; ax = LineString([(r[k] + r[(k + 3) % 4]) / 2, (r[k + 1] + r[(k + 2) % 4]) / 2]); wd = e[0][0] / 2
        else: ax = g; wd = 1.1; pier.append(g.buffer(1.1, cap_style="flat"))
        if ax.length < 14: continue
        for s in np.arange(4, ax.length - 2, 4.6):
            a, b = np.array(ax.interpolate(s).coords[0]), np.array(ax.interpolate(min(s + .5, ax.length)).coords[0]); u = (b - a) / (np.hypot(*(b - a)) + 1e-9); n = np.array([-u[1], u[0]])
            for sd in (1, -1):
                l = rng.uniform(6.5, 12.5); c = a + n * sd * (wd + .7 + l / 2); f = a + n * sd * (wd + 1 + l)
                if rng.random() < .24 or land.at(S, "s", [c[0], f[0]], [c[1], f[1]]).max() > -2.5: continue
                o.append([*c, math.degrees(math.atan2(n[1] * sd, n[0] * sd)), l, l * .31, 1.2])
    P = shapely.STRtree(pier); o = [b for b in o if not len(P.query(Point(b[:2]), predicate="intersects"))]; keep = []
    for b in o:
        if all(math.hypot(b[0] - k[0], b[1] - k[1]) > 3.4 for k in keep[-160:]): keep.append(b)
    n0 = len(keep); tries = 0; spots = []
    while len(spots) < 240 and tries < 9000:   # at anchor, bow into the same wind
        tries += 1; i = rng.integers(0, len(C)); a = rng.uniform(0, 6.283); r = rng.uniform(70, 420); p = C[i] + [math.cos(a) * r, math.sin(a) * r]; s = float(land.at(S, "s", p[0], p[1]))
        if s > -45 or KC.query(p)[0] < 60 or any(math.hypot(p[0] - q[0], p[1] - q[1]) < 26 for q in spots): continue
        km = i * .005; m = 1 if km < 4.2 or 30.6 < km else .16 if km < 8.6 or 25.6 < km < 30.7 else .75
        if rng.random() > m: continue
        l = float(rng.choice([4.6, 5.5, 7.5, 9.5, 11.5, 13.])); spots.append([*p, 118 + rng.normal(0, 9), l, l * .32, 1.2])
    print("boats", n0, "at piers", len(spots), "at anchor"); return keep + spots, pier

def one(t):
    ix, iz = t; o = np.array([ix * 512, iz * 512]); bx = box(*o, *(o + 512)); D = {}; inn = lambda q: (np.asarray(q)[:, 0] // 512 == ix) & (np.asarray(q)[:, 1] // 512 == iz); H = A["H"]; st = collections.Counter(); l = []
    for g, k in A["P"]:
        g = shapely.clip_by_rect(g, *o, *(o + 512)) if not g.is_empty else g
        if g.is_empty: continue
        for e in getattr(g, "geoms", [g]):
            if e.geom_type == "Polygon": d = e.distance(LINES); l += [[k, *r] for r in rings(e, o, .12 if d < 30 and k != 8 else .4 if k != 8 else .6, 1.5 if k != 8 else 12)]
    if l: D["p"] = l[::-1]
    hs = []
    for n in np.flatnonzero(inn(H["m"])):
        g = shapely.simplify(H["g"][n], .3); g = g if g.geom_type == "Polygon" and not g.is_empty else H["g"][n]; g = shapely.geometry.polygon.orient(Polygon(g.exterior), 1.); P = np.array(g.exterior.coords)[:-1]
        if len(P) < 3 or len(P) > 120: continue
        s = int(H["st"][n]); rng = np.random.default_rng(int(abs(P[0, 0] * 7 + P[0, 1] * 3))); y = ground(P); y0 = float(max(np.percentile(y, 30), .8)); top = y0 + H["h"][n]; r = np.array(shapely.minimum_rotated_rectangle(g).exterior.coords); a, b = r[1] - r[0], r[2] - r[1]; a, b = (a, b) if np.hypot(*a) > np.hypot(*b) else (b, a); sb = float(np.hypot(*b)); full = g.area / max(np.hypot(*a) * sb, 1); pitched = sb < 17 and full > .55 and (s in (1, 2, 3, 10) and rng.random() < (.9 if s != 3 else .74) or s == 8 and rng.random() < .5); rise = min(sb / 2 * .34, 3.) if pitched else 0; ev = top - rise * .5; rd = top + rise * .5; c = r[:4].mean(0)
        if s == 10: ev, rd = top - rise * .3, top + rise * .7
        Q2 = np.roll(P, -1, 0); L = np.hypot(*(Q2 - P).T); nn = np.c_[(Q2 - P)[:, 1], -(Q2 - P)[:, 0]] / np.maximum(L, .01)[:, None]; mid = (P + Q2) / 2; code = np.ones(len(P), int); hit = np.zeros((3, len(P)))
        for f, q in enumerate((.25, .5, .75)):
            i, j = HT.query(shapely.points(P + (Q2 - P) * q + nn * .4), predicate="within"); hit[f, i] = np.where(j == n, 0, H["y"][j] + H["h"][j])
        code[(hit > ev - .7).all(0)] = 0; d = float(H["d"][n])
        if d < 260 and s not in (8, 9, 11):
            fr = shapely.contains_xy(NEARROAD, *(mid + nn * 3.).T) & (L > 2.4) & (code > 0); road = RT.nearest(Point(P.mean(0))); rp = np.array(shapely.shortest_line(Point(P.mean(0)), ROADL[road]).coords)[1]; v = rp - P.mean(0); v = v / (np.hypot(*v) + 1e-9)
            if not fr.any(): e = np.where((L > 2.6) & (code > 0), nn @ v + L * .02, -9); fr[int(np.argmax(e))] = e.max() > 0
            i = np.flatnonzero(fr); code[i] = 2
            if len(EAT.data) and s in (1, 2, 4, 5):
                for m in i:
                    if L[m] > 3.5 and EAT.query(mid[m])[0] < 7: code[m] = 3
        if s == 11: code[:] = 0
        hs.append([s, int(round(y0 * 10)), int(round(ev * 10)), int(round(rd * 10)), int(round(math.degrees(math.atan2(a[1], a[0])))), *(int(v) for v in R10(c - o)), int(max(min(H["seen"][n], (rd - y0) * 95), 30) // 10), 2000, "".join(map(str, code)), step(P, o)]); st["houses"] += 1; st["corners"] += len(P)
        if s == 10 and g.area > 90:   # a square bell tower at one end
            u = a / np.hypot(*a); m = c + u * (np.hypot(*a) / 2 - 2.6); w = np.array([-u[1], u[0]]) * 2.3; q = np.array([m + u * 2.3 + w, m - u * 2.3 + w, m - u * 2.3 - w, m + u * 2.3 - w]); q = np.array(shapely.geometry.polygon.orient(Polygon(q), 1.).exterior.coords)[:-1]; hs.append([10, int(y0 * 10), int((top + 6.5) * 10), int((top + 6.5) * 10), 0, 0, 0, hs[-1][7], 2000, "1111", step(q, o)])
    if hs: D["h"] = hs
    dk = []
    for g in PIER:
        c = np.array(g.representative_point().coords[0])
        if not inn(c[None])[0]: continue
        P = np.array(shapely.segmentize(shapely.geometry.polygon.orient(shapely.simplify(Polygon(g.exterior), .15), 1.), 6.).exterior.coords)[:-1]; h = np.maximum(.95, np.minimum(ground(P), 1.4)); dk.append([[int(v) for v in np.diff(np.c_[R10(P - o), R10(h)], axis=0, prepend=[[0, 0, 0]]).ravel()], "0" * len(P)])
    if dk: D["k"] = dk
    qs = []
    for g, _ in A["lines"]["coast"]:
        for s in np.arange(0, g.length, 24.):
            m = g.interpolate(min(s + 12, g.length)); m = np.array([m.x, m.y])
            if not inn(m[None])[0] or KC.query(m)[0] > 170 or land.at(S, "b", m[0], m[1]) < 14: continue
            P = shapely.get_coordinates(shapely.simplify(shapely.ops.substring(g, s, min(s + 24, g.length)), .3))
            if len(P) > 1: qs.append([1, 0, 1, [int(v) for v in np.diff(np.c_[R10(P - o), np.full(len(P), 10)], axis=0, prepend=[[0, 0, 0]]).ravel()]])
    if qs: D["q"] = qs
    dc = lambda L, f: [f(q) for q in L if q[0] // 512 == ix and q[1] // 512 == iz]; X = lambda q: [int(v) for v in R10(np.array(q[:2]) - o)]
    b = [[*X(q), int(round(q[2])), int(q[3] * 10), int(q[4] * 10), int(q[5] * 10), 0] for q in BO if q[0] // 512 == ix and q[1] // 512 == iz and KC.query(q[:2])[0] < 480]
    if b: D["b"] = b
    for k, L in dict(c=CARS, lamp=[[a, b_, math.degrees(r)] for a, b_, r in AL["lamp"]]).items():
        v = dc(L, lambda q: [*X(q), int(round(q[2])), 0])
        if v: D[k] = v
    for k in ("bollard", "bench", "bin", "abri", "rack"):
        v = []
        for q in A["nodes"][k]:
            if q[0] // 512 == ix and q[1] // 512 == iz: e = C[KC.query(q)[1]] - q; v.append([*X(q), int(round(math.degrees(math.atan2(e[1], e[0])) + (90 if k != "lamp" else 0))), 30])
        if v: D[k] = v
    pf = OUT + "add/palm_%d_%d.npy" % (ix, iz); pm = np.load(pf)[:, :3].tolist() if os.path.exists(pf) else []; rng = np.random.default_rng(abs(ix * 71 + iz)); pm += [[*q, float(rng.uniform(5, 10))] for q in A["nodes"]["tree"] if q[0] // 512 == ix and q[1] // 512 == iz]
    v = [[*X(q), int(q[2] * 10)] for q in pm if KC.query(q[:2])[0] > HF[KC.query(q[:2])[1]] + 1.0 and not shapely.contains_xy(A["tar"], q[0], q[1])]
    if v: D["palm"] = v
    wl = [[k, int(h * 100), step(p, o)] for k, h, p in AL["wall"] if p[0][0] // 512 == ix and p[0][1] // 512 == iz and len(p) > 1]
    for k, ty, h in (("wall", 1, 110), ("fort", 3, 560)):
        for g, t in A["lines"][k]:
            m = g.coords[0]
            if m[0] // 512 == ix and m[1] // 512 == iz:
                for part in cutroad(g): wl.append([ty, h, step(np.array(part.coords), o)])
    if wl: D["wall"] = wl
    v = [r[0] for g, t in A["lines"]["hedge"] if inn([g.coords[0]])[0] for r in rings(g.buffer(.45, cap_style="flat"), o, .2, .5)]
    if v: D["hedge"] = v
    u = []; s = shapely.clip_by_rect(A["sand"], *o, *(o + 512))
    if not s.is_empty:   # straw sunshades where the map has them, and coloured umbrellas in rows on the wider beaches
        gx, gy = np.meshgrid(np.arange(o[0], o[0] + 512, 3.6), np.arange(o[1], o[1] + 512, 3.6)); q = np.c_[gx.ravel(), gy.ravel()] + rng.uniform(-.5, .5, (gx.size, 2)); k = shapely.contains_xy(s.buffer(-1.6), q[:, 0], q[:, 1]); q = q[k]; sh = land.at(S, "s", q[:, 0], q[:, 1]); d = KC.query(q)[0] if len(q) else np.zeros(0); k = (sh > 5) & (d > 7) & (d < 170) & (rng.random(len(q)) < .13 + .22 * (nd_noise(q) > .55)); u += [[*X(p), int(rng.integers(1, 5)), int(rng.integers(0, 360))] for p in q[k]]
    u += [[*X(p), 0, 0] for p in A["nodes"]["shade"] if p[0] // 512 == ix and p[1] // 512 == iz]
    for p in A["nodes"]["eat"]:   # café tables under a parasol, between the door and the road
        d, i = KC.query(p)
        if p[0] // 512 != ix or p[1] // 512 != iz or d > 70: continue
        e = (C[i] - p) / max(d, .1); w = np.array([-e[1], e[0]]); q = np.array([p + e * a + w * b_ for a in np.arange(0, 15, 2.9) for b_ in (-4.4, -1.5, 1.5, 4.4)]); k = ~shapely.contains_xy(NEARROAD, q[:, 0], q[:, 1]) & (KC.query(q)[0] > HF[KC.query(q)[1]] + 2.2) & (land.at(S, "s", q[:, 0], q[:, 1]) > 3); k[HT.query(shapely.points(q), predicate="dwithin", distance=1.3)[0]] = False
        u += [[*X(v), 5, int(rng.integers(0, 360))] for v in q[k][:5]]; st["cafe"] += int(k.sum() > 0)
    if u: D["umb"] = u
    if not any(D.values()): return ix, iz, 0, st
    b = gzip.compress(json.dumps(D, separators=(",", ":")).encode(), 9, mtime=0); open(OUT + "d/%d_%d.bin" % (ix, iz), "wb").write(b)
    for k, v in D.items(): st["z_" + k] += len(gzip.compress(json.dumps(v, separators=(",", ":")).encode())); st["n_" + k] += len(v)
    return ix, iz, len(b), st
nd_noise = lambda q: .5 + .5 * np.sin(q[:, 0] / 23) * np.cos(q[:, 1] / 31)
def cutroad(g):
    r = g.difference(ROADCUT); return [e for e in getattr(r, "geoms", [r]) if e.geom_type == "LineString" and e.length > 1.5]
if __name__ == "__main__":
    t0 = time.time(); A = load(); AL = fronts(A); print("along", {k: len(v) for k, v in AL.items()}, round(time.time() - t0), flush=True); lot, free = lots(A); CARS = lot + AL["car"]; BO, PIER = boats(A); LINES = shapely.simplify(LINE, 1); HT = shapely.STRtree(A["H"]["g"]); ROADL = [l for l, w, k, un, tw, nm in A["roads"]] + [LineString(C[a:a + 41]) for a in range(0, len(C) - 20, 40)]; RT = shapely.STRtree(ROADL); NEARROAD = A["tar"].buffer(1.2); shapely.prepare(NEARROAD); ROADCUT = A["tar"].buffer(1.); EAT = cKDTree(A["nodes"]["eat"])
    json.dump(dict(drive=[[round(float(v), 2) for v in q] for q in AL["drive"]], free=[[round(float(v), 1) for v in q] for q in free], lots=[[round(v, 1) for v in (g.centroid.x, g.centroid.y)] + [round(g.area)] for g in A["park"]]), open(OUT + "town.json", "w"))
    import shutil; full = len(sys.argv) < 2
    if full: shutil.rmtree(OUT + "d"); os.makedirs(OUT + "d")
    lo, hi = (C.min(0) - 1400) // 512, (C.max(0) + 1400) // 512; J = [(a, b) for a in range(int(lo[0]), int(hi[0]) + 1) for b in range(int(lo[1]), int(hi[1]) + 1) if full or "%d,%d" % (a, b) in sys.argv[1:]]; tot = collections.Counter(); n = 0; print("ready", round(time.time() - t0), flush=True)
    with Pool(4) as p:
        for a, b, m, s in p.imap_unordered(one, J, chunksize=2): tot.update(s); tot["bytes"] += m; n += m > 0
    print("squares", n, dict(tot), round(time.time() - t0), "s")
