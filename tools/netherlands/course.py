"""The course of a ride in the Netherlands: the middle of the path the route takes, how wide and of what it is made, its height (on a bridge: the deck's), and where on it the rider keeps.
python3 course.py            after town.py. Writes course.json"""
from nl import *
from ground import window
import town
if __name__ == "__main__":
    t0 = time.time(); town.load(); PV = [p for p in pickle.load(open(OUT + "near.pkl", "rb"))[1] if p[4] >= 5 and p[1] < 8 or p[1] in (14, 15) and p[3] < 4]; tags = pickle.load(open(RAW + "osm.pkl", "rb")); W = (tags["ways"] if isinstance(tags, dict) else tags[1]); tg = [W[w][1] if w in W else {} for w in WAY]; n = len(C)
    bridge = np.array([t.get("bridge", "no") != "no" for t in tg]); tun = np.array([t.get("tunnel", "no") != "no" for t in tg]); cyc = np.array([t.get("highway") in ("cycleway", "path", "footway", "pedestrian") for t in tg])
    wd = [(g, p) for g, p in bgt("wegdeel")]; T = shapely.STRtree([g for g, _ in wd]); cl = np.array([{"fietspad": 1, "voetpad": 3, "voetgangersgebied": 3, "voetpad op trap": 3, "parkeervlak": 4}.get(p.get("bgt-functie"), 2) for _, p in wd]); lev = np.array([int(p.get("relatieveHoogteligging", "0") or 0) for _, p in wd]); sf = np.array([town.surface("wegdeel", p) for _, p in wd])
    def cross(C):
        v = np.gradient(C, axis=0); v = nd.gaussian_filter1d(v, 1, axis=0, mode="nearest"); N = np.c_[-v[:, 1], v[:, 0]] / np.hypot(*v.T)[:, None]; o = np.arange(-7, 7.01, .2); m = len(o); q = (C[:, None] + N[:, None] * o[None, :, None]).reshape(-1, 2); a, b = T.query(shapely.points(q), predicate="within"); K = np.zeros(len(q), int); S = np.zeros(len(q), int); key = np.full(len(q), -99)
        up = np.repeat(bridge, m); s = np.where(up[a], lev[b], -np.abs(lev[b])) * 10 - (cl[b] != np.repeat(np.where(cyc, 1, 2), m)[a]); od = np.argsort(s, kind="stable"); K[a[od]] = cl[b[od]]; S[a[od]] = sf[b[od]]; K, S = K.reshape(-1, m), S.reshape(-1, m); mid = m // 2; L, R, su = np.full(len(C), np.nan), np.full(len(C), np.nan), np.zeros(len(C), int)
        for i in range(len(C)):
            for c in (0, 1, -1, 2, -2, 3, -3):   # the path itself may lie a little beside the mapped line
                k = K[i, mid + c]
                if k in (1, 2) and (k == 1) == bool(cyc[i]): break
            else:
                c = 0; k = K[i, mid]
                if not k: continue
            j = mid + c
            while j < m - 1 and K[i, j + 1] == k: j += 1
            R[i] = o[j] + .1; j = mid + c
            while j > 0 and K[i, j - 1] == k: j -= 1
            L[i] = o[j] - .1; su[i] = S[i, mid + c]
        global SIDES
        SIDES = np.array([[(0 if K[i, k] and (K[i, k] == 3) == False and K[i, k] != 4 else 1 if K[i, k] else 2) for k in (max(0, int((L[i] + 7) / .2) - 1), min(m - 1, int((R[i] + 7) / .2) + 2))] if np.isfinite(L[i]) else [1, 1] for i in range(len(C))]); return L, R, su, N
    L, R, su, N = cross(C); w = (R - L) / 2; mid = (R + L) / 2
    med = lambda v, k: np.array([np.nanmedian(v[max(0, i - k):i + k + 1]) if np.isfinite(v[max(0, i - k):i + k + 1]).any() else np.nan for i in range(n)]); fillin = lambda v: np.interp(np.arange(n), np.where(np.isfinite(v))[0], v[np.isfinite(v)])
    lim = np.where(cyc, 2.6, 3.6); w = np.where(w > lim + 1.5, np.nan, w); mid = np.where(np.isfinite(w), mid, np.nan); w = fillin(med(w, 5)); mid = nd.gaussian_filter1d(np.clip(fillin(med(mid, 5)), -1, 1), 4); half = np.clip(nd.gaussian_filter1d(np.minimum(w, lim), 2), .85, 3.6); C2 = C + N * mid[:, None]
    # on a narrow bridge the path keeps clear of its railings
    o = np.arange(-4, 4.01, .1); room = np.full(n, 9.)
    for i in np.flatnonzero(bridge):
        ins = np.zeros(len(o), bool); ins[np.unique(town.DKT.query(shapely.points(C2[i] + N[i] * o[:, None]), predicate="within")[0])] = True
        if ins[40]: out = o[~ins]; room[i] = min(out[out > 0].min(initial=9), -out[out < 0].max(initial=-9)) - .3
    half = np.maximum(.7, np.minimum(half, nd.minimum_filter1d(room, 5)))
    # surface: 1 dark asphalt 2 red asphalt 3 clinkers 4 tiles 7 old brick 15 concrete, the commonest within 40 m
    s2 = np.array([collections.Counter(q[q > 0].tolist()).most_common(1)[0][0] if (q := su[max(0, i - 4):i + 5]).max() > 0 else 0 for i in range(n)]); last = 1
    for i in range(n): last = s2[i] = s2[i] or last
    # heights
    e, y = to_rd(*C2.T); H = np.full((n, 5), np.nan); D = H.copy(); cache = {}
    def cell(lay, a, b):
        if (lay, a, b) not in cache: f = RAW + "ahn/%s_%d_%d.tif" % (lay, a, b); v = rasterio.open(f).read(1) if os.path.exists(f) else np.full((1000, 1000), 1e9); cache[lay, a, b] = np.where(v > 1e4, np.nan, v)
        return cache[lay, a, b]
    for i in range(n):
        for j, (dx, dy) in enumerate(((0, 0), (.7, 0), (-.7, 0), (0, .7), (0, -.7))):
            E, Y = e[i] + dx, y[i] + dy; a, b = int(E // 500) * 500, int(Y // 500) * 500; r, c = int((b + 500 - Y) * 2), int((E - a) * 2); r = min(max(r, 0), 999); c = min(c, 999); H[i, j] = cell("dtm", a, b)[r, c]; D[i, j] = cell("dsm", a, b)[r, c]
    with warnings.catch_warnings(): warnings.simplefilter("ignore"); h = np.nanmedian(H, 1); t = np.nanpercentile(D, 25, axis=1)
    up = np.zeros(n, bool); q = np.array([DKi for DKi in town.DKT.query(shapely.points(C2), predicate="within")[0]], int); up[q] = True; grown = nd.binary_dilation(up, iterations=2); osmb = nd.binary_dilation(bridge, iterations=2); deck = up & osmb | (bridge & ~np.isfinite(h)); print("under or on a deck", up.sum(), "bridge in the map", bridge.sum(), "used", deck.sum(), "tunnel", tun.sum(), "no ground", (~np.isfinite(h)).sum())
    y1 = np.where(deck & np.isfinite(t), t, h); y1[up & ~deck & ~np.isfinite(h)] = np.nan; y1 = fillin(y1); m5 = nd.median_filter(y1, 5, mode="nearest"); y1 = np.where(abs(y1 - m5) > .35, m5, y1); y1 = nd.gaussian_filter1d(y1, 1.6, mode="nearest")
    for a_, b_ in np.flatnonzero(np.diff(np.r_[0, nd.binary_closing(deck, iterations=8).astype(int), 0])).reshape(-1, 2):   # a long bridge has one even line; posts, cars and railings do not count
        L_ = b_ - a_; big = L_ > 100
        if L_ > 14: a_, b_ = max(0, a_ - 6), min(n, b_ + 10); v = nd.gaussian_filter1d(nd.median_filter(y1[a_:b_], 31 if big else 7, mode="nearest"), 7 if big else 1.6, mode="nearest"); f = np.clip(np.minimum(np.arange(b_ - a_), np.arange(b_ - a_)[::-1]) / (8 if big else 3), 0, 1); y1[a_:b_] = v * f + y1[a_:b_] * (1 - f)
    # where the rider keeps: in the right half of a two-way path or a street, near the middle of a narrow one
    one = np.array([t.get("oneway") == "yes" or t.get("oneway:bicycle") == "yes" for t in tg]); keep = np.where(one & cyc, .12 * half, np.where(half < 1.05, .25 * half, .48 * half)); keep = nd.gaussian_filter1d(np.minimum(keep, 1.7), 3)
    json.dump(dict(origin=[E0, N0], points=[[round(float(v), 2) for v in (*c, a)] for c, a in zip(C2, y1)], half=[round(float(v), 2) for v in half], keep=[round(float(v), 2) for v in keep], surface=[int(v) for v in s2], edge=[[int(np.median(SIDES[max(0, i - 2):i + 3, k])) for k in (0, 1)] for i in range(n)], cycle=[int(v) for v in cyc], oneway=[int(v) for v in one], deck=[int(v) for v in deck], way=[int(v or 0) for v in WAY]), open(OUT + "course.json", "w"))
    q = np.flatnonzero(np.diff(np.r_[0, deck.astype(int), 0])).reshape(-1, 2); print("points", n, "km", round(np.hypot(*np.diff(C2, axis=0).T).sum() / 1000, 2), "heights", y1.min().round(1), y1.max().round(1), "climb", np.maximum(0, np.diff(y1)).sum().round(), "steepest %", (abs(np.gradient(y1)) / 5 * 100).max().round(1), "half", np.percentile(half, [1, 25, 50, 75, 99]).round(2), "surfaces", dict(collections.Counter(s2.tolist())), "shift", np.percentile(abs(mid), [50, 90]).round(2), round(time.time() - t0)); print("bridges km:", [(round(a * .005, 2), int((b - a) * 5)) for a, b in q])
