"""Everything about the ride that is told in metres along it, and the delivery trucks that stand still: on drives, at the kerb and on car parks, spread evenly over the ride.
python3 extra.py            after town.py. Writes extra.json, which tools/dutch_kit.py packs"""
from ml import *
import land, town
co = json.load(open(OUT + "course.json")); Q = np.array(co["points"]); C, HF = Q[:, :2], np.array(co["half"]); n = len(C); L = (n - 1) * 5.; KC = cKDTree(C); A = town.load(); T = json.load(open(OUT + "town.json")); H = A["H"]; S = land.shore(); rng = np.random.default_rng(20)
NAMES = [(0, "Port de Pollença"), (1630, "Port de Pollença, the seafront"), (3270, "Passeig d'Alemanya"), (4220, "The bay road, Ma-2220"), (8120, "Barcarès"), (8780, "Lanes to Alcúdia"), (9430, "Alcúdia, the old town"), (10500, "Camí de l'Hort dels Moros"), (12120, "Mal Pas and Bonaire"), (13510, "The coast to La Victòria"), (14620, "The climb to the hermitage"), (15900, "Ermita de la Victòria"), (16710, "The Cap des Pinar road"), (18420, "Back towards La Victòria"), (20250, "The coast from La Victòria"), (22230, "Mal Pas and Bonaire"), (23000, "To Alcúdia"), (24180, "Alcúdia, the old town"), (25370, "Lanes to Barcarès"), (26680, "The bay road, Ma-2220"), (30520, "Passeig d'Alemanya"), (31480, "Port de Pollença, the seafront"), (33210, "Port de Pollença")]
NAMES = [[a, b, t] for (a, t), b in zip(NAMES, [q[0] for q in NAMES[1:]] + [L + 5])]
dens = cKDTree(H["m"][H["h"] > 3]); town_ = np.array([len(q) for q in dens.query_ball_point(C, 75)]); intown = nd.median_filter(town_, 41) >= 7
def rect(x, z, deg, l=7.2, w=2.5): a = math.radians(deg); u = np.array([math.cos(a), math.sin(a)]); v = np.array([-u[1], u[0]]); p = np.array([x, z]); return Polygon([p + u * l / 2 + v * w / 2, p - u * l / 2 + v * w / 2, p - u * l / 2 - v * w / 2, p + u * l / 2 - v * w / 2])
AL = pickle.load(open(OUT + "along.pkl", "rb")); solid = shapely.STRtree(list(H["g"][H["st"] != 11]) + [LineString(p).buffer(.25) for _, _, p in AL["wall"] if len(p) > 1] + [g.buffer(.5) for k in ("wall", "fort") for g, _ in A["lines"][k]]); ROAD = shapely.simplify(LineString(C), .3)
def clear(g, m=.6): return ROAD.distance(g) > float(HF[KC.query(np.array(g.centroid.coords[0]))[1]]) + m and not len(solid.query(g, predicate="intersects")) and all(land.at(S, "s", *p) > 1 for p in np.array(g.exterior.coords)[:4]) if True else False
cand = []
for x, z, nx, nz, own, d in T["drive"]:   # nose to the street, or backed in the other way round
    if d > 60: continue
    a = math.degrees(math.atan2(nz, nx))
    for o in (4.3, 5.2, 3.9):
        p = (x + nx * o, z + nz * o)
        if clear(rect(*p, a)): cand.append([*p, a + (180 if rng.random() < .7 else 0) + rng.normal(0, 2), "drive", 1.0 if own else 1.3]); break
for x, z, a in T["free"]:
    if KC.query([x, z])[0] < 95 and clear(rect(x, z, a)): cand.append([x, z, a, "lot", 1.2])
for l, w, k, un, tw, nm in A["roads"]:   # at the kerb of a side street, two wheels on the pavement
    if un or k not in ("residential", "tertiary", "living_street", "unclassified", "service") or l.length < 40: continue
    for s in np.arange(12, l.length - 10, 11.):
        a, b = np.array(l.interpolate(s).coords[0]), np.array(l.interpolate(s + .5).coords[0]); d = KC.query(a)[0]
        if not 9 < d < 75: continue
        u = (b - a) / .5; v = np.array([-u[1], u[0]])
        for sd in (1, -1):
            p = a + v * sd * (w - .7); g = rect(*p, math.degrees(math.atan2(u[1], u[0])))
            if clear(g, 1.2): cand.append([*p, math.degrees(math.atan2(u[1], u[0])) + (0 if sd > 0 else 180), "kerb", 1.35])
for i in range(20, n - 20, 5):   # beside the road itself, where there is room off it
    v = C[i + 1] - C[i - 1]; v = v / np.hypot(*v); m = np.array([-v[1], v[0]])
    for sd in (1, -1):
        p = C[i] + m * sd * (HF[i] + 2.2); g = rect(*p, math.degrees(math.atan2(v[1], v[0])))
        if clear(g, .55) and land.at(S, "s", *p) > 4: cand.append([*p, math.degrees(math.atan2(v[1], v[0])) + (0 if sd > 0 else 180), "side", 1.7])
def level(c):   # all four wheels on the ground
    a = math.radians(c[2]); u = np.array([math.cos(a), math.sin(a)]); v = np.array([-u[1], u[0]]); p = np.array(c[:2]); y = town.ground(np.array([p + u * 2.4 + v, p + u * 2.4 - v, p - u * 2.4 + v, p - u * 2.4 - v])); return abs(y[0] - y[1]) < .3 and abs(y[2] - y[3]) < .3 and abs(y[0] - y[2]) < .7
cand = [c for c in cand if level(c)]
print("places a truck could stand", collections.Counter(c[3] for c in cand))
# choose: walk along the ride, and wherever the last one is far enough behind take the best place ahead; one place serves the way out and the way back
P = np.array([c[:2] for c in cand]); d, _ = KC.query(P); pas = KC.query_ball_point(P, 62); got = []; at = np.array([], float)   # metres at which a chosen truck is passed
want = lambda s: 275 if intown[int(min(s // 5, n - 1))] else 480
s = 60.
while s < L - 60:
    gap = want(s)
    if len(at) and np.min(np.abs(at - s)) < gap * .62: s += 25; continue
    best = None
    for k in KC.query_ball_point(C[int(s // 5)], 70):
        pass
    near = np.flatnonzero(np.hypot(*(P - C[int(s // 5)]).T) < 62)
    for k in near:
        if any(np.hypot(*(P[k] - np.array(g[:2]))) < 55 for g in got): continue
        kinds = [g[3] for g in got[-3:]]; c = cand[k][4] + .5 * kinds.count(cand[k][3]) + abs(d[k] - 11) / 40 + rng.random() * .35
        if best is None or c < best[0]: best = (c, k)
    if best is None: s += 25; continue
    k = best[1]; got.append(cand[k]); i = np.array(sorted(pas[k])); r = np.split(i, np.flatnonzero(np.diff(i) > 30) + 1); at = np.r_[at, [float(np.mean(q)) * 5 for q in r if len(q)]]; s += 40
print("standing", len(got), collections.Counter(g[3] for g in got))
# ---- a few stand where no delivery truck has any business. Not told to the riders: they are there to be found
def at(km, off):
    i = int(km * 200); v = C[min(i + 1, n - 1)] - C[i - 1]; v = v / np.hypot(*v); return C[i] + np.array([-v[1], v[0]]) * off, math.degrees(math.atan2(v[1], v[0]))
odd = []
def out(p, deg, k=0, y=None, f=""): odd.append([round(float(p[0]), 1), round(float(p[1]), 1), round(float(deg) % 360), k, None if y is None else round(float(y), 2), f])
def seaward(km, dist):
    """a spot on the water, `dist` metres off the shore"""
    best = None
    for off in range(-420, 421, 4):
        p, a = at(km, off); s = float(land.at(S, "s", p[0], p[1]))
        if s < 0 and (best is None or abs(-s - dist) + abs(off) * .02 < best[0]): best = (abs(-s - dist) + abs(off) * .02, p, a)
    return best[1], best[2]
def flat_roof(km, reach):
    """a roof big and flat enough, that can be seen from the road"""
    q = []
    for i in np.flatnonzero(np.hypot(*(H["m"] - C[int(km * 200)]).T) < reach):
        g = H["g"][i]
        if H["st"][i] in (4, 5, 6) and g.area > 170 and shapely.buffer(g, -2.4).area > 25 and 5 < H["h"][i] < 14: q.append((H["d"][i] + 3 * H["h"][i], i))
    return min(q)[1] if q else None
p, a = seaward(4.45, 34); out(p, a + 20, 0, .35, "raft")
for km in (3.05, 32.0): 
    i = flat_roof(km, 150)
    if i is not None:
        r = np.array(shapely.minimum_rotated_rectangle(H["g"][i]).exterior.coords); e = max(r[1] - r[0], r[2] - r[1], key=lambda v: np.hypot(*v)); out(np.array(shapely.buffer(H["g"][i], -2.4).representative_point().coords[0]), math.degrees(math.atan2(e[1], e[0])), 0, H["y"][i] + H["h"][i] + .02)
sand = [(abs(o), *at(2.55, o)) for o in range(-120, 121, 3)]; sand = [q for q in sand if shapely.contains_xy(A["sand"].buffer(-5), *q[1])]
if sand: q = min(sand); out(q[1], q[2] + 75, 0)
p, a = seaward(5.7, 48); out(p, a - 35, 0, -.55, "ring")
p, a = seaward(7.2, 9); out(p, a + 90, 0, -.95)
def field(km0, km1, lo=14, hi=48):
    """open ground beside the road, away from walls and houses"""
    b = None
    for km in np.arange(km0, km1, .05):
        for off in (*range(lo, hi, 4), *range(-lo, -hi, -4)):
            p, a = at(km, off); g = rect(*p, a + 40, 12, 9)
            if clear(g, 6) and (b is None or abs(off) < b[0]) and not len(CR.query_ball_point(p, 6)): b = (abs(off), p, a)
    return b and b[1:]
tr = []
for q in pickle.load(open(OUT + "tiles.pkl", "rb")):
    f = OUT + "scan/t/%d_%d.bin" % q[:2]
    if os.path.exists(f): b = gzip.open(f).read(); m = struct.unpack("<I", b[:4])[0]; v = np.frombuffer(b[4:4 + 4 * m], "<u2").reshape(2, m).T * .1; tr.append(v + [q[0] * 512, q[1] * 512])
CR = cKDTree(np.vstack(tr))
for a0, b0, k, f, da in ((8.85, 9.35, 1, "bales", 0), (10.8, 11.9, 0, "sheep", 30), (23.3, 24.05, 1, "ruin", 0), (25.5, 26.2, 0, "", 130)):
    q = field(a0, b0)
    if q is None: print("no room at", a0); continue
    p, a = q; y = None if f != "bales" else float(town.ground(p)[0]) + 1.3; out(p, a + da, k, y, f)
pool = [g for g, k in A["P"] if k == 18]; pool = [e for g in pool for e in getattr(g, "geoms", [g])]; best = None
seen = lambda c, i: sum(not len(solid.query(LineString([C[min(max(i + k, 0), n - 1)], c]), predicate="intersects")) for k in (-12, -9, -6, -3, 3, 6, 9, 12)) >= 3
for g in pool:
    c = np.array(g.centroid.coords[0]); e, i = KC.query(c)
    if g.area > 45 and e < 75 and seen(c, i) and (best is None or e < best[0]): best = (e, g, c)
if best: r = np.array(shapely.minimum_rotated_rectangle(best[1]).exterior.coords); e = max(r[1] - r[0], r[2] - r[1], key=lambda v: np.hypot(*v)); out(best[2], math.degrees(math.atan2(e[1], e[0])), 1, float(town.ground(best[2])[0]) - 1.25)
F = [(g, t) for g, t in A["lines"]["fort"] if g.is_ring and 30 < g.length < 90 and KC.query(np.array(g.centroid.coords[0]))[0] < 45]
if F: g = min(F, key=lambda q: KC.query(np.array(q[0].centroid.coords[0]))[0])[0]; c = np.array(g.centroid.coords[0]); out(c, 35, 1, float(town.ground(c)[0]) + 6.4)
goats = []
def herd(p, m, r):
    for i in range(m): a, q = rng.uniform(0, 6.28), r * math.sqrt(rng.random()); goats.append([round(float(p[0] + math.cos(a) * q), 1), round(float(p[1] + math.sin(a) * q), 1), round(float(rng.uniform(0, 6.28)), 2)])
for km, k, f in ((15.05, 0, "goat"), (17.35, 1, "goat"), (20.6, 0, "")):   # on a ledge in the hills
    b = None
    for off in (*range(-26, -8, 2), *range(8, 27, 2)):
        p, a = at(km, off); h = town.ground(np.array([p, p + [3, 0], p - [3, 0], p + [0, 3], p - [0, 3]])); sl = np.ptp(h)
        if b is None or sl + abs(off) * .05 < b[0]: b = (sl + abs(off) * .05, p, a)
    y = float(town.ground(b[1])[0]); out(b[1], b[2] + 25, k, None, "")
    if f: goats.append([round(float(b[1][0]), 1), round(float(b[1][1]), 1), 1.1, round(y + (3.12 if not k else 2.7), 2)]); herd(b[1] + np.array([0, 6]), 5, 5)
p, a = seaward(29.2, 70); out(p, a + 15, 0, 26, "chute")
p, a = seaward(13.95, 30); out(p, a + 60, 1, .35, "raft")
for km in np.arange(14.2, 19.6, .38):   # the wild goats of the headland
    p, a = at(km + rng.uniform(-.1, .1), rng.choice([-1, 1]) * rng.uniform(6.5, 13)); herd(p, int(rng.integers(1, 5)), 4.5)
for o in list(odd):
    if o[5] == "sheep": o[5] = ""; SHEEP = [[round(float(o[0] + math.cos(t) * r), 1), round(float(o[1] + math.sin(t) * r), 1), round(float(rng.uniform(0, 6.28)), 2)] for t, r in zip(np.linspace(0, 6.1, 13), rng.uniform(4.5, 8.5, 13))]
goats = [g for g in goats if KC.query(g[:2])[0] > HF[KC.query(g[:2])[1]] + 1.2]
for o in odd: print("  odd", o, "km", round(KC.query(o[:2])[1] * .005, 2), "off", round(KC.query(o[:2])[0]))
kites = [[*(round(float(v), 1) for v in seaward(km, d)[0]), round(math.radians(seaward(km, d)[1]), 2), r] for km, d, r in ((5.0, 120, 70), (5.25, 190, 95), (5.6, 150, 80), (6.1, 230, 110), (6.5, 140, 75), (28.4, 200, 90), (7.6, 170, 85))]; pl, _ = seaward(2.2, 900)
runs = lambda v: [[int(a) * 5, int(b) * 5] for a, b in np.flatnonzero(np.diff(np.r_[0, np.asarray(v, int), 0])).reshape(-1, 2)]
mills = [[round(a, 1), round(b, 1), 11.5, 0, .6 + i * 1.9, "tower"] for i, (a, b, t) in enumerate(v for v in osm()[0].values() if v[2].get("man_made") == "windmill" and KC.query(v[:2])[0] < 400)]
places = [["Port de Pollença", "Pollença", 34500], ["Alcúdia", "", 9150], ["Mal Pas", "Alcúdia", 12150], ["Alcúdia", "", 24000], ["Port de Pollença", "Pollença", 30480]]; PL = []
for t, u, d in places: i = int(d / 5); v = C[i + 1] - C[i - 1]; v = v / np.hypot(*v); p = C[i] + np.array([-v[1], v[0]]) * (HF[i] + 1.4); PL.append([round(float(p[0]), 1), round(float(p[1]), 1), round(math.atan2(-v[0], -v[1]), 2), t, u])
busy = [[round(float(C[int(k * 200)][0]), 1), round(float(C[int(k * 200)][1]), 1), r, b] for k, r, b in ((1.0, 900, .8), (2.4, 1100, 1.), (3.6, 600, .8), (9.9, 800, .8), (12.7, 500, .75), (24.6, 700, .8))]
T2 = co["turns"]
json.dump(dict(top=dict(names=NAMES, fine=[[t - 3, t + 3, "u"] for t in T2], turns=[[t - 3, t + 3] for t in T2], back=co["back"]), mills=mills, places=PL, busy=busy, edge="".join("4" if t else "8" for t in intown), sea=json.load(open(OUT + "sea.json")),
    med=dict(skip=[[a, b] for a, b, _ in co["back"]], main=runs(co["main"]), stand=[[round(float(g[0]), 1), round(float(g[1]), 1), round(float(g[2]) % 360), int(rng.random() < .35)] for g in got], odd=odd, goats=goats, sheep=SHEEP if "SHEEP" in globals() else [], kites=kites, plane=[round(float(v), 1) for v in pl] + [1500])), open(OUT + "extra.json", "w"), ensure_ascii=False)
