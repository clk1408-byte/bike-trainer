"""Ground, trees and far land in the squares the app reads (see tools/scan_kit.py): heights every 1, 2 and 8 m that run smoothly into the road, the shore and the
sea floor from the coastline, and every tree crown the canopy map (Meta and WRI, about 1 m) shows.
python3 ground.py            after course.py. Writes scan/, add/, tiles.pkl, far.json"""
from ml import *
import land, shutil, sys
from skimage.segmentation import watershed
from multiprocessing import Pool
co = json.load(open(OUT + "course.json")); Q = np.array(co["points"]); C, Y = Q[:, :2], Q[:, 2]; H = np.array(co["half"]); FI = np.vstack([np.c_[C[:-1] + (C[1:] - C[:-1]) * f, Y[:-1] + (Y[1:] - Y[:-1]) * f, H[:-1]] for f in (0, .2, .4, .6, .8)]); KF = cKDTree(FI[:, :2])
S = land.shore(); land.grid(); CH = [rasterio.open(p).name for p in sorted(__import__("glob").glob(RAW + "chm_*.tif"))]
dist = lambda x, z: KF.query(np.c_[np.ravel(x), np.ravel(z)])[0].reshape(np.shape(x))
BASE = land.raw(FI[:, 0], FI[:, 1])
TH = FI[::10]; KT = cKDTree(TH[:, :2]); TB = np.maximum(BASE[::10], .9)   # a point about every 10 m: where two legs of a hairpin lie close, both count, so no step stands between them

def spread(q, e):
    """road height and road height above the land, each smoothed over all the road within 160 m"""
    y, dy = np.zeros(len(q)), np.zeros(len(q)); n = e < 162
    if n.any(): d, i = KT.query(q[n], k=60); w = 1 / (d + 1.) ** 4; w /= w.sum(1)[:, None]; y[n], dy[n] = (TH[i, 2] * w).sum(1), ((TH[i, 2] - TB[i]) * w).sum(1)
    return y, dy

def height(x, z):
    """ground that meets the road: near it the road's height, farther off the land's, with the difference fading out over 160 m"""
    h = land.raw(x, z); s, b = land.at(S, "s", x, z), land.at(S, "b", x, z); h = np.maximum(h, .9); q = np.c_[np.ravel(x), np.ravel(z)]; d, i = KF.query(q, k=4); w = 1 / (d + .5) ** 2; w /= w.sum(1)[:, None]; y = (FI[i, 2] * w).sum(1).reshape(h.shape); e = d[:, 0].reshape(h.shape); far_y, dy = [v.reshape(h.shape) for v in spread(q, d[:, 0])]; hw = FI[i[:, 0], 3].reshape(h.shape)
    m = np.clip((e - hw - 1) / 4, 0, 1); y = y * (1 - m) + far_y * m; f = np.clip((160 - e) / 130, 0, 1); f = f * f * (3 - 2 * f); h = np.maximum(h + dy * f, .7); k = np.clip((e - hw - 1.2) / 13, 0, 1); k = k * k * (3 - 2 * k); road = (y - .1) * (1 - k) + h * k
    soft = np.clip(1 - b / 30, 0, 1); lim = (.15 + np.maximum(s, 0) * .055) * soft + (.95 + np.maximum(s, 0) * .35 + np.maximum(s - 25, 0) * 2) * (1 - soft); h = np.minimum(np.where(e < hw + 1.5, road, np.minimum(road, np.maximum(lim, np.where(e < 13, road, 0)))), road)
    return np.where((s < 0) & (e > hw + .8), np.maximum(-(.3 + -s * (.03 * soft + .07 * (1 - soft)) + .5 * (1 - soft)), -7), h)
def pack(h, step):
    bad = ~np.isfinite(h); f = np.nan_to_num(h)
    if bad.any() and not bad.all(): v = np.maximum.accumulate(np.where(bad.ravel(), 0, np.arange(h.size))); f = np.nan_to_num(h).ravel()[v].reshape(h.shape)
    q = np.round(f / step).astype(np.int64); p = np.pad(q, ((1, 0), (1, 0))); d = (q - p[1:, :-1] - p[:-1, 1:] + p[:-1, :-1]) & 0xffff
    return (d & 255).astype("u1").tobytes() + (d >> 8).astype("u1").tobytes() + np.packbits(bad.ravel(), bitorder="little").tobytes()
def save(rel, b): z = gzip.compress(b, 9, mtime=0); open(OUT + rel, "wb").write(z); return len(z)
def disk(r): n = int(np.ceil(r)); y, x = np.mgrid[-n:n + 1, -n:n + 1]; return x * x + y * y <= r * r + .01
def crowns(x0, z0, n):
    """height of the crowns in 1 m squares; the map's own places are true to a metre or two"""
    x, z = np.meshgrid(x0 + np.arange(n) + .5, z0 + np.arange(n) + .5); o = np.zeros((n, n), "f4")
    for f in CH:
        with rasterio.open(f) as s:
            X, Y = pyproj.Transformer.from_crs(4326, s.crs, always_xy=True).transform(*xz2ll(x, z)); c, r = ~s.transform * (X, Y); a0, b0, a1, b1 = int(c.min()) - 2, int(r.min()) - 2, int(c.max()) + 3, int(r.max()) + 3
            if a1 < 0 or b1 < 0 or a0 > s.width or b0 > s.height: continue
            a = s.read(1, window=rasterio.windows.Window(a0, b0, a1 - a0, b1 - b0), boundless=True, fill_value=0).astype("f4"); a[a > 60] = 0; o = np.maximum(o, nd.map_coordinates(a, [r - b0 - .5, c - a0 - .5], order=1, cval=0))
    return o
def built():
    """houses, pools and streets, where no tree stands"""
    f = OUT + "built.pkl"
    if os.path.exists(f): return pickle.load(open(f, "rb"))
    import pyarrow.parquet as pq
    t = pq.read_table(RAW + "building.parquet", columns=["geometry"]); g = shapely.transform(shapely.force_2d(shapely.from_wkb(t["geometry"].to_pylist())), lambda p: np.c_[ll2xz(p[:, 0], p[:, 1])]); g = [e for q in g for e in getattr(q, "geoms", [q])]; N, W, R = osm(); road = []
    for q, t in W.values():
        h = t.get("highway")
        if h in ("primary", "secondary", "tertiary", "residential", "service", "unclassified", "living_street", "primary_link", "secondary_link", "tertiary_link", "pedestrian"):
            p = [N[i][:2] for i in q if i in N]
            if len(p) > 1: road.append(LineString(p).buffer(2.4))
    pool = [e for e, _ in shapes(N, W, R, lambda t: t.get("leisure") in ("swimming_pool", "pitch"))]; r = (g, road + pool); pickle.dump(r, open(f, "wb"), 4); return r
BG, BR = built(); BT, RT = shapely.STRtree([shapely.buffer(g, 1.) for g in BG]), shapely.STRtree(BR)
def one(t):
    ix, iz, dm = t; fl = {}; x0, z0 = ix * 512, iz * 512; info = {}; bx = box(x0 - 40, z0 - 40, x0 + 552, z0 + 552); tf = rasterio.Affine(1, 0, x0 - 40, 0, 1, z0 - 40); n = 592
    mask = lambda T: (lambda l: rasterio.features.rasterize([(g, 1) for g in l], out_shape=(n, n), transform=tf) > 0 if len(l) else np.zeros((n, n), bool))([T.geometries[i] for i in T.query(bx)])
    h = crowns(x0 - 40, z0 - 40, n); B, R_ = mask(BT), mask(RT); x, z = np.meshgrid(x0 - 40 + np.arange(n) + .5, z0 - 40 + np.arange(n) + .5); wet = land.at(S, "s", x, z) < 3; h[B | wet] = 0
    if dm <= 620:
        for k, st, reach in (("g1", 1, 40), ("g2", 2, 150)):
            a, b = np.meshgrid(x0 + np.arange(0, 513., st), z0 + np.arange(0, 513., st)); q = dist(a, b)
            if q.min() > reach: continue
            v = height(a, b); v[q > reach] = np.nan; fl[k] = save("scan/%s/%d_%d.bin" % (k, ix, iz), pack(v, .05))
        sm = nd.gaussian_filter(h, .9); rad = np.clip(1.3 + .14 * sm, 1.4, 4.2); top = np.zeros(h.shape, bool)
        for lo, r in ((1.2, 1.5), (1.75, 2.), (2.25, 2.5), (2.75, 3.), (3.25, 3.6), (3.75, 4.2)): mx = nd.maximum_filter(sm, footprint=disk(r)); k = (rad >= lo) & (rad < lo + .5); top |= k & (sm >= mx) & (sm > 2.)
        lab, m = nd.label(top, np.ones((3, 3))); P = np.zeros((0, 6))
        if m:
            I = np.arange(1, m + 1); cen = np.array(nd.center_of_mass(sm, lab, I)); seg = watershed(-sm, lab, mask=sm > 1.5); pk = nd.maximum(h, seg, I); area = np.bincount(seg.ravel(), (h > .4 * np.r_[0, pk][seg]).ravel().astype(float), m + 1)[1:]; X, Z = x0 - 40 + cen[:, 1] + .5, z0 - 40 + cen[:, 0] + .5; ci = (cen[:, 0].astype(int), cen[:, 1].astype(int)); woods = nd.uniform_filter((h > 2).astype("f4"), 61)[ci]; d = dist(X, Z); rng = np.random.default_rng(abs(ix * 7919 + iz)); u = rng.random(m); town = nd.uniform_filter((B | R_).astype("f4"), 81)[ci] > .12
            kind = np.where(u < np.where(woods > .45, .93, np.where(town, .34, .5)), 1, 2); palm = town & (woods < .45) & (u > .72) & (pk > 2.6) & (d < 260); pk = np.where(palm, np.clip(pk * 1.15, 4, 11), np.clip(pk, 1.8, 24)); kind[palm] = 3
            ok = (X // 512 == ix) & (Z // 512 == iz) & (area >= 3) & (d <= 600) & ~R_[ci] & ((d <= 260) | (pk > 4.5)); P = np.c_[X, Z, pk, np.clip(np.sqrt(area / np.pi), .7, 6), kind, d][ok]
        if q.min() <= 330:   # the canopy map shows a pine wood as a few big crowns: fill in the trees between them
            gx, gz = np.meshgrid(x0 + np.arange(2.5, 512, 5.), z0 + np.arange(2.5, 512, 5.)); rng = np.random.default_rng(abs(ix * 104729 + iz)); gx, gz = [np.clip(v + rng.uniform(-2.1, 2.1, v.shape), x0, x0 + 511.9) if v is gx else np.clip(v + rng.uniform(-2.1, 2.1, v.shape), z0, z0 + 511.9) for v in (gx, gz)]; c = ((gz - z0 + 40).astype(int), (gx - x0 + 40).astype(int)); d = dist(gx, gz); near = cKDTree(P[:, :2]).query(np.c_[gx.ravel(), gz.ravel()])[0].reshape(gx.shape) if len(P) else np.full(gx.shape, 99.); w = land.cover(gx, gz) == 10; full = nd.uniform_filter((h > 2).astype("f4"), 41)[c]
            ok = (w & (full > .06) | (full > .5)) & ~(nd.maximum_filter(B | R_, 5)[c]) & (land.at(S, "s", gx, gz) > 6) & (near > 3.4) & (d > 9) & (d < 330) & (rng.random(gx.shape) < np.where(d < 120, .8, .5)); m = int(ok.sum()); t_ = rng.uniform(4.5, 10.5, m); P = np.r_[P, np.c_[gx[ok], gz[ok], t_, t_ * rng.uniform(.24, .36, m), np.where(rng.random(m) < .85, 1, 2), d[ok]]]
        pl = P[P[:, 4] == 3]; np.save(OUT + "add/palm_%d_%d.npy" % (ix, iz), pl); P = P[P[:, 4] < 3]; info["trees"], info["palms"] = len(P), len(pl)
        if len(P):
            P = P[np.lexsort((P[:, 1], np.round((P[:, 0] - x0) * 10)))]; cl = lambda v, lo, hi: np.clip(np.round(v), lo, hi); m = len(P); k = P[:, 4].astype("u1"); fl["t"] = save("scan/t/%d_%d.bin" % (ix, iz), struct.pack("<I", m) + b"".join(v.tobytes() for v in (cl((P[:, 0] - x0) * 10, 0, 5119).astype("<u2"), cl((P[:, 1] - z0) * 10, 0, 5119).astype("<u2"), cl(P[:, 2] * 4, 0, 255).astype("u1"), cl(P[:, 3] * 10, 5, 255).astype("u1"), k, k)))
    a, b = np.meshgrid(x0 + np.arange(0, 513., 8), z0 + np.arange(0, 513., 8)); q = dist(a, b)
    if q.min() <= 1500:
        v = height(a, b); v[q > 1500] = np.nan; can = nd.maximum_filter(nd.uniform_filter(np.where(h > 2, h, 0), 5), 3)[40:553:8, 40:553:8]; can = np.where(can < 2.2, 0, np.clip(can, 0, 40)); can[~np.isfinite(v)] = 0; fl["g8"] = save("scan/g8/%d_%d.bin" % (ix, iz), pack(v, .05) + np.round(can * 4).astype("u1").tobytes())
    return ix, iz, fl, info
if __name__ == "__main__":
    t0 = time.time()
    for d in ("scan/g1", "scan/g2", "scan/g8", "scan/t"): shutil.rmtree(OUT + d, ignore_errors=True); os.makedirs(OUT + d)
    T = []
    for ix in range(int(C[:, 0].min() // 512) - 4, int(C[:, 0].max() // 512) + 5):
        for iz in range(int(C[:, 1].min() // 512) - 4, int(C[:, 1].max() // 512) + 5):
            x, z = np.meshgrid(ix * 512 + np.arange(0, 513, 64.), iz * 512 + np.arange(0, 513, 64.)); d = max(dist(x, z).min() - 46, 0)
            if d <= 1500: T.append((ix, iz, d))
    if len(sys.argv) > 1: T = [t for t in T if "%d,%d" % t[:2] in sys.argv[1:]]
    with Pool(4) as p: R = p.map(one, T, chunksize=2)
    R = [r for r in R if r[2]]; tot = collections.Counter()
    for r in R: tot.update(r[2]); tot.update(r[3])
    print("squares", len(R), dict(tot), round(time.time() - t0), "s", flush=True)
    if len(sys.argv) > 1: raise SystemExit
    pickle.dump(R, open(OUT + "tiles.pkl", "wb")); far = {}
    for name, s_, lo, hi in (("far40", 40, 1300, 5000), ("far120", 120, 4800, 15000)):   # the hills across the bay; what covers them: 1 woods 2 fields 3 water 4 town 6 scrub and rock
        x0, x1 = [int(q // s_ * s_) for q in (C[:, 0].min() - hi, C[:, 0].max() + hi + s_)]; z0, z1 = [int(q // s_ * s_) for q in (C[:, 1].min() - hi, C[:, 1].max() + hi + s_)]; x, z = np.meshgrid(np.arange(x0, x1 + 1., s_), np.arange(z0, z1 + 1., s_)); d = dist(x, z); c = land.cover(x, z); G = land.grid(); g = nd.map_coordinates(nd.maximum_filter(G["g"], 3 if s_ > 40 else 1), [(z - G["z0"]) / 20, (x - G["x0"]) / 20], order=1, mode="nearest"); sea = (c == 80) & (g < 3) | (c == 0) & (g < .5); g = np.where(sea, -7 if s_ == 40 else -30, np.maximum(g, 1.))
        cv = np.where(sea, 3, np.where(c == 10, 1, np.where(c == 50, 4, np.where(np.isin(c, (40, 30)) & (g < 90), 2, 6)))).astype("u1"); bad = (d < lo) | (d > hi); g[bad] = np.nan; cv[bad] = 0; far[name] = dict(x0=x0, z0=z0, step=s_, cols=x.shape[1], rows=x.shape[0]); b = pack(g, .25); print(name, np.bincount(cv.ravel(), minlength=7), np.nanmax(g).round())
        if name == "far40": save("scan/far40.bin", b + cv.tobytes())
        else: save("scan/far120.bin", b); save("add/far120_cover.bin", cv.tobytes())
    json.dump(far, open(OUT + "far.json", "w"))
    x0, z0 = int(C[:, 0].min()) - 1800, int(C[:, 1].min()) - 1800; w, h_ = [int((v + 3600) // 14) for v in np.ptp(C, axis=0)]; x, z = np.meshgrid(x0 + np.arange(w) * 14., z0 + np.arange(h_) * 14.); s, b = land.at(S, "s", x, z), land.at(S, "b", x, z)   # how shallow the sea is: 255 at the shore, 0 far out; on sand it stays shallow longer
    v = np.where(s > 0, 255, 255 * np.exp(s / (45 + 130 * np.clip(1 - b / 250, 0, 1)))); n = save("add/sea.bin", v.astype("u1").tobytes()); json.dump(dict(x0=x0, z0=z0, step=14, cols=w, rows=h_), open(OUT + "sea.json", "w")); print("sea", w, h_, n, round(time.time() - t0), "s")
