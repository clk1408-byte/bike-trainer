"""Where cars, trams, trains and boats move beside a ride in the Netherlands: the middle lines of streets, rails and canals from OpenStreetMap, joined into a net.
python3 lanes.py            after course.py. Writes lanes.json: nodes are numbers, an edge is [kind, from, to, one way, on a bridge, km/h, [[how far along it crosses the ride's path, how far along the ride], ...], [x, z, dx, dz, ...] in decimetres]
Stretches where the ride itself runs in the street are left out: nothing may drive over the riders."""
from nl import *
ROAD = {"motorway": 100, "trunk": 80, "primary": 50, "secondary": 50, "tertiary": 45, "unclassified": 40, "residential": 30, "motorway_link": 60, "trunk_link": 50, "primary_link": 45, "secondary_link": 45, "tertiary_link": 40}
REACH = {0: 380, 1: 380, 2: 650, 3: 420}; NEAR = 260                      # how far from the path each kind is kept; no loose ends closer than this
def kind(t):
    if t.get("tunnel", "no") != "no" or t.get("covered", "no") != "no": return None
    if t.get("highway") in ROAD and t.get("access") not in ("no", "private") and t.get("motor_vehicle") not in ("no", "private"): return 0
    if t.get("railway") == "tram" and t.get("service") is None: return 1
    if t.get("railway") == "rail" and t.get("service") is None: return 2
    if t.get("waterway") in ("canal", "river", "fairway") and t.get("boat") != "no": return 3
if __name__ == "__main__":
    P, W = pickle.load(open(RAW + "osm.pkl", "rb"))[:2]; co = json.load(open(OUT + "course.json")); Q = np.array(co["points"])[:, :2]; H = np.array(co["half"]); D = np.r_[0, np.cumsum(np.hypot(*np.diff(Q, axis=0).T))]; T = cKDTree(Q)
    dense = np.linspace(0, D[-1], int(D[-1])); QD = np.c_[np.interp(dense, D, Q[:, 0]), np.interp(dense, D, Q[:, 1])]; HD = np.interp(dense, D, H); TD = cKDTree(QD); VD = np.gradient(QD, axis=0); VD /= np.hypot(*VD.T)[:, None]
    ways = [(k, r, t) for r, t in W.values() for k in [kind(t)] if k is not None and len(r) > 1]; ids = sorted({n for _, r, _ in ways for n in r if n in P}); ll = np.array([P[n] for n in ids]); X = np.column_stack(ll2xz(ll[:, 0], ll[:, 1])); at = {n: i for i, n in enumerate(ids)}; far = T.query(X)[0]
    use = collections.Counter((k, n) for k, r, _ in ways for n in r); wet = shapely.union_all([g for g in S_["W"] if g.area > 150]); shapely.prepare(wet); E = []; gone = collections.Counter()
    for k, r, t in ways:
        r = [at[n] for n in r if n in at]; cut = [0] + [i for i in range(1, len(r) - 1) if use[k, ids[r[i]]] > 1] + [len(r) - 1]
        one = 1 if t.get("oneway") in ("yes", "1", "true") or t.get("junction") == "roundabout" or t.get("highway") == "motorway" or k == 1 and t.get("oneway") != "no" else 0
        if t.get("oneway") == "-1": r = r[::-1]; cut = [len(r) - 1 - c for c in cut][::-1]; one = 1
        try: v = min(100, int(t.get("maxspeed", "")))
        except ValueError: v = ROAD.get(t.get("highway"), 0)
        v = {1: 35, 2: 80, 3: 6}.get(k, v)
        for a, b in zip(cut, cut[1:]):
            q = r[a:b + 1]
            if min(far[q]) > REACH[k] or b <= a: continue
            g = shapely.LineString(X[q])
            if g.length < .5: continue
            s = np.arange(0, g.length, 1.); p = shapely.get_coordinates(shapely.line_interpolate_point(g, s)); dd, j = TD.query(p); cross = []
            if k == 3:
                if (~shapely.contains_properly(wet, shapely.points(p))).mean() > .1 or np.median(shapely.distance(shapely.points(p), wet.boundary)) < 3.2: gone["narrow"] += 1; continue
            else:
                room = HD[j] + (1.5 if one or k else 2.9); hit = np.flatnonzero(dd < room); run = 0
                if len(hit):
                    u = np.gradient(p, axis=0) if len(p) > 1 else np.zeros_like(p); u /= np.maximum(np.hypot(*u.T), 1e-6)[:, None]; al = np.abs((u * VD[j]).sum(1)) > .8; run = int((al & (dd < room)).sum())
                if run > 9: gone["shared"] += 1; continue
                for c in np.split(hit, np.flatnonzero(np.diff(hit) > 1) + 1) if len(hit) else []: m = c[dd[c].argmin()]; cross.append([round(float(s[m]), 1), round(float(dense[j[m]]), 1)])
            E.append([k, q[0], q[-1], one, int(t.get("bridge", "no") != "no"), v, cross, shapely.get_coordinates(shapely.simplify(g, .35))])
    while True:                                                           # nothing drives into a dead end in sight
        n = collections.Counter((e[0], x) for e in E for x in e[1:3]); k = [e for e in E if not any(n[e[0], x] == 1 and far[x] < NEAR for x in e[1:3])]
        if len(k) == len(E): break
        gone["loose"] += len(E) - len(k); E = k
    no = {x: i for i, x in enumerate(sorted({x for e in E for x in e[1:3]}))}; out = []
    for k, a, b, one, br, v, cr, g in E: g = np.round(g * 10).astype(int); out.append([k, no[a], no[b], one, br, v, cr, np.r_[g[:1], np.diff(g, axis=0)].ravel().tolist()])
    s = json.dumps(out, separators=(",", ":")); open(OUT + "lanes.json", "w").write(s); m = np.zeros((4, len(D)), bool)
    for k, *_, g in E: i = T.query(shapely.get_coordinates(shapely.segmentize(shapely.LineString(g), 5)), distance_upper_bound=90)[1]; m[k, i[i < len(D)]] = True
    print("%d edges, %d nodes, %d KB, left out %s" % (len(out), len(no), len(s) // 1024, dict(gone)), collections.Counter(e[0] for e in out), "within 90 m of the ride, by km:"); [print(k, "".join("%d" % min(9, 10 * m[i, int(a):int(a) + 200].mean()) for a in range(0, len(D), 200))) for i, k in enumerate(("cars", "trams", "trains", "boats"))]
