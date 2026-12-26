"""Ground, trees and far land of a ride in the Netherlands, from the AHN laser scan, in the squares the app reads (see tools/scan_kit.py).
python3 ground.py            needs nl.py's folders. Writes g1 g2 g8 t c8 far40 far120 and tiles.pkl"""
from nl import *
import shutil
from skimage.segmentation import watershed
from multiprocessing import Pool
from shapely import contains_xy
A = RAW + "ahn/"; ND = 1e4
KF = cKDTree(np.vstack([C[:-1] + (C[1:] - C[:-1]) * f for f in (0, .2, .4, .6, .8)])); dist = lambda x, z: KF.query(np.c_[np.ravel(x), np.ravel(z)])[0].reshape(np.shape(x))

def pack(h, step):
    bad = ~np.isfinite(h); f = np.nan_to_num(h)
    if bad.any() and not bad.all(): v = np.maximum.accumulate(np.where(bad.ravel(), 0, np.arange(h.size))); f = np.nan_to_num(h).ravel()[v].reshape(h.shape)
    q = np.round(f / step).astype(np.int64); p = np.pad(q, ((1, 0), (1, 0))); d = (q - p[1:, :-1] - p[:-1, 1:] + p[:-1, :-1]) & 0xffff
    return (d & 255).astype("u1").tobytes() + (d >> 8).astype("u1").tobytes() + np.packbits(bad.ravel(), bitorder="little").tobytes()
def save(rel, b): z = gzip.compress(b, 9, mtime=0); open(OUT + rel, "wb").write(z); return len(z)

def window(x0, y0, x1, y1, lay):
    """native half-metre cells of a window in Dutch coordinates (whole metres), nan where the scan has nothing"""
    o = np.full((int(y1 - y0) * 2, int(x1 - x0) * 2), np.nan, "f4")
    for a in range(int(x0 // 500) * 500, int(x1), 500):
        for b in range(int(y0 // 500) * 500, int(y1), 500):
            f = A + "%s_%d_%d.tif" % (lay, a, b)
            if not os.path.exists(f): continue
            v = rasterio.open(f).read(1); v = np.where(v > ND, np.nan, v); u0, u1, w0, w1 = max(a, x0), min(a + 500, x1), max(b, y0), min(b + 500, y1)
            o[int(y1 - w1) * 2:int(y1 - w0) * 2, int(u0 - x0) * 2:int(u1 - x0) * 2] = v[int(b + 500 - w1) * 2:int(b + 500 - w0) * 2, int(u0 - a) * 2:int(u1 - a) * 2]
    return o
def half(a):
    with warnings.catch_warnings(): warnings.simplefilter("ignore"); return np.nanmean(a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2), (1, 3))
def fill(g):
    """holes under houses: the ground round them, smoothly"""
    m = np.isfinite(g); r = np.where(m, g, 0.); done = m.copy(); w = m.astype("f4"); out = np.where(m, g, np.nan)
    for s in (1.5, 4, 10, 25, 60):
        if done.all(): break
        k = nd.gaussian_filter(w, s, truncate=3); v = nd.gaussian_filter(r, s, truncate=3) / np.maximum(k, 1e-6); t = ~done & (k > .02); out[t] = v[t]; done |= t
    return np.where(np.isfinite(out), out, np.nanmedian(g) if m.any() else np.nan)
def disk(r): n = int(np.ceil(r)); y, x = np.mgrid[-n:n + 1, -n:n + 1]; return x * x + y * y <= r * r + .01

def trees(ix, iz, ab, tr, bt):
    """crowns in the height above ground, and the town's own list of trees where it has one"""
    h = np.nan_to_num(ab); sm = nd.gaussian_filter(h, .8); rad = np.clip(1.1 + .11 * sm, 1.2, 4.2); top = np.zeros(h.shape, bool)
    for lo, r in ((1.2, 1.5), (1.75, 2.), (2.25, 2.5), (2.75, 3.), (3.25, 3.6), (3.75, 4.2)): mx = nd.maximum_filter(sm, footprint=disk(r)); k = (rad >= lo) & (rad < lo + .5); top |= k & (sm >= mx) & (sm > 2.2)
    lab, n = nd.label(top, np.ones((3, 3))); P = np.zeros((0, 4))
    if n:
        R = np.arange(1, n + 1); cen = np.array(nd.center_of_mass(sm, lab, R)); seg = watershed(-sm, lab, mask=sm > 1.6); pk = nd.maximum(h, seg, R); area = np.bincount(seg.ravel(), (h > .4 * np.r_[0, pk][seg]).ravel().astype(float), n + 1)[1:]; P = np.c_[tr(cen), pk, np.sqrt(area / np.pi)]
        ci = (cen[:, 0].astype(int), cen[:, 1].astype(int)); solid = nd.uniform_filter((h > .5 * np.maximum(sm, .1)).astype("f4"), 3)[ci]; P = P[(area >= 3) & (pk < 38) & (solid > .5)]
    if len(P) == 0: return P
    known = bt.query(P[:, :2])[0] if bt else np.full(len(P), 99.); d = dist(P[:, 0], P[:, 1]); q = P[:, :2]
    road = near_poly(PAVED, q, .3); water = near_poly(WATER, q, -.8); deck = near_poly(DECKS, q, 1.)
    ok = (P[:, 0] // 512 == ix) & (P[:, 1] // 512 == iz) & (d >= 2.4) & (d <= 600) & ~deck & ~(water & (known > 5)) & ~(road & (P[:, 2] < 4.6) & (known > 3)) & ~((P[:, 3] < 1.1) & (P[:, 2] > 5) & (known > 3))
    ok &= (d <= 260) | (P[:, 2] > 5)
    return P[ok]

def one(t):
    ix, iz, dm = t; fl = {}; x0, z0 = ix * 512, iz * 512; info = {}
    if dm <= 620:
        cx, cy = to_rd([x0 - 40, x0 + 552, x0 - 40, x0 + 552], [z0 - 40, z0 - 40, z0 + 552, z0 + 552]); a, b, c, d = np.floor(min(cx)), np.floor(min(cy)), np.ceil(max(cx)), np.ceil(max(cy)); g5, s5 = window(a, b, c, d, "dtm"), window(a, b, c, d, "dsm"); g, s = half(g5), half(s5); n = g.shape; tf = from_origin(a, d, 1, 1)
        bx = box(a, b, c, d); w = [(WRD[i], WLEV[i]) for i in WTREE.query(bx) if WRD[i].intersects(bx)]; W = features.rasterize([(p.buffer(.3), l) for p, l in w], out_shape=n, transform=tf, fill=-99., dtype="float32") if w else np.full(n, -99., "f4")
        g = fill(g); g = np.where(W > -90, W - .75, g); hs = [BRD[i] for i in BTREE.query(bx)]; H = features.rasterize([(p.buffer(1.2), 1) for p in hs], out_shape=n, transform=tf) > 0 if hs else np.zeros(n, bool); ab = np.where(H, 0, np.nan_to_num(s) - np.where(W > -90, W, g)); ab[~np.isfinite(s)] = 0; ab = np.clip(ab, 0, 60)
        def at(F, x, z): e, y = to_rd(x, z); return nd.map_coordinates(F, [d - y - .5, e - a - .5], order=1, mode="nearest")
        for k, st, reach in (("g1", 1, 40), ("g2", 2, 150)):
            x, z = np.meshgrid(x0 + np.arange(0, 513., st), z0 + np.arange(0, 513., st)); q = dist(x, z)
            if q.min() > reach: continue
            h = at(g, x, z); h[q > reach] = np.nan; fl[k] = save("scan/%s/%d_%d.bin" % (k, ix, iz), pack(h, .05))
        def tr(cen): e, y = a + cen[:, 1] + .5, d - cen[:, 0] - .5; return np.c_[from_rd(e, y)]
        near = TTREE.query_ball_point([x0 + 256, z0 + 256], 420); T = trees(ix, iz, ab, tr, cKDTree(TP[near]) if near else None); info["trees"] = len(T)
        if len(T):
            qx = np.round((T[:, 0] - x0) * 10).astype(int); T = T[np.lexsort((T[:, 1], qx))]; cl = lambda v, lo, hi: np.clip(np.round(v), lo, hi); m = len(T); k = np.full(m, 2, "u1")
            fl["t"] = save("scan/t/%d_%d.bin" % (ix, iz), struct.pack("<I", m) + b"".join(v.tobytes() for v in (cl((T[:, 0] - x0) * 10, 0, 5120).astype("<u2"), cl((T[:, 1] - z0) * 10, 0, 5120).astype("<u2"), cl(T[:, 2] * 4, 0, 255).astype("u1"), cl(T[:, 3] * 10, 5, 255).astype("u1"), k, k)))
    x, z = np.meshgrid(x0 + np.arange(0, 513., 8), z0 + np.arange(0, 513., 8)); q = dist(x, z)
    if q.min() <= 1500:
        e, y = to_rd(x, z); h = MID["dtm"](e, y); s = MID["dsm"](e, y); can = np.clip(np.nan_to_num(s - h), 0, 40); p = np.c_[x.ravel(), z.ravel()]; can[near_poly(BUILT, p, 2.).reshape(x.shape)] = 0; can[can < 2.5] = 0; h[q > 1500] = np.nan; can[~np.isfinite(h)] = 0
        fl["g8"] = save("scan/g8/%d_%d.bin" % (ix, iz), pack(h, .05) + np.round(can * 4).astype("u1").tobytes()); save("add/c8/%d_%d.bin" % (ix, iz), np.where(can > 0, 0, 255).astype("u1").tobytes())
    return ix, iz, fl, info

class Coarse:
    """a grid of the whole neighbourhood, holes (water) filled from their edges"""
    def __init__(s, lay, st):
        fs = {tuple(map(int, re.findall(r"_(\d+)", os.path.basename(p)))): p for p in glob.glob(A + "%s%d_*.tif" % (lay, st))}; n = rasterio.open(next(iter(fs.values()))).shape[0]; S = n * st; s.x0 = min(a for a, _ in fs); s.y1 = max(b for _, b in fs) + S; W = (max(a for a, _ in fs) + S - s.x0) // st; H = (s.y1 - min(b for _, b in fs)) // st; s.a = np.full((H, W), np.nan, "f4"); s.st = st
        for (a, b), p in fs.items(): v = rasterio.open(p).read(1); r, c = (s.y1 - b - S) // st, (a - s.x0) // st; s.a[r:r + n, c:c + n] = np.where(v > ND, np.nan, v)
        s.hole = np.isnan(s.a)
    def __call__(s, e, y, order=1): return nd.map_coordinates(s.a, [(s.y1 - np.asarray(y)) / s.st - .5, (np.asarray(e) - s.x0) / s.st - .5], order=order, mode="nearest")
MID = {}
def coarse():
    for k in ("dtm", "dsm"): MID[k] = Coarse(k, 4)
    g = MID["dtm"]; t = from_origin(g.x0, g.y1, 4, 4); W = features.rasterize([(p, l) for p, l in zip(WRD, WLEV)], out_shape=g.a.shape, transform=t, fill=-99., dtype="float32"); g.a = np.where(W > -90, W - .4, g.a); idx = nd.distance_transform_edt(np.isnan(g.a), return_distances=False, return_indices=True); g.a = g.a[tuple(idx)]; MID["dsm"].a = np.where(np.isnan(MID["dsm"].a) | (W > -90), g.a, MID["dsm"].a)

if __name__ == "__main__":
    t0 = time.time(); coarse(); print("coarse", round(time.time() - t0), flush=True)
    for d in ("scan/g1", "scan/g2", "scan/g8", "scan/t", "add/c8"): shutil.rmtree(OUT + d, ignore_errors=True); os.makedirs(OUT + d)
    T = []
    for ix in range(int(C[:, 0].min() // 512) - 4, int(C[:, 0].max() // 512) + 5):
        for iz in range(int(C[:, 1].min() // 512) - 4, int(C[:, 1].max() // 512) + 5):
            x, z = np.meshgrid(ix * 512 + np.arange(0, 513, 64.), iz * 512 + np.arange(0, 513, 64.)); d = max(dist(x, z).min() - 46, 0)
            if d <= 1500: T.append((ix, iz, d))
    if len(sys.argv) > 1: T = [t for t in T if "%d,%d" % t[:2] in sys.argv[1:]]
    with Pool(4) as p: R = p.map(one, T, chunksize=2)
    R = [r for r in R if r[2]]; pickle.dump(R, open(OUT + "tiles.pkl", "wb")); import collections; tot = collections.Counter()
    for r in R: tot.update(r[2])
    print("squares", len(R), "bytes", dict(tot), "trees", sum(r[3].get("trees", 0) for r in R), round(time.time() - t0), "s", flush=True)
    if len(sys.argv) > 1: sys.exit()
    # far land: 40 m to 5 km, 120 m to 15 km, with what covers it (1 woods, 2 open, 3 water, 4 town)
    G, S = Coarse("dtm", 20), Coarse("dsm", 20); wet = nd.uniform_filter(G.hole.astype("f4"), 3); far = {}
    idx = nd.distance_transform_edt(G.hole, return_distances=False, return_indices=True); GF = G.a[tuple(idx)]; s = np.where(np.isnan(S.a), GF, S.a); up = np.clip(s - GF, 0, 60); up[G.hole & ~np.isnan(S.a)] = 0; hole_built = nd.uniform_filter((G.hole & ~np.isnan(S.a)).astype("f4"), 3); G.a = GF; sm = (GF + np.where(nd.uniform_filter(up, 3) > 3, up, 0)).astype("f4")
    with rasterio.open(DATA + "satellite_summer.tif") as f: v = f.read().astype(float); ndwi = (v[1] - v[3]) / np.maximum(v[1] + v[3], 1); nir = v[3]; st = f.transform
    U = lambda x, z: (np.asarray(x) + E0, N0 - np.asarray(z))
    for name, s_, lo, hi in (("far40", 40, 1300, 5000), ("far120", 120, 4800, 15000)):
        x0, x1 = [int(q // s_ * s_) for q in (C[:, 0].min() - hi, C[:, 0].max() + hi + s_)]; z0, z1 = [int(q // s_ * s_) for q in (C[:, 1].min() - hi, C[:, 1].max() + hi + s_)]; x, z = np.meshgrid(np.arange(x0, x1 + 1., s_), np.arange(z0, z1 + 1., s_)); d = dist(x, z); e, y = to_rd(x, z)
        g = nd.map_coordinates(sm, [(G.y1 - y) / 20 - .5, (e - G.x0) / 20 - .5], order=1, mode="nearest"); g = np.minimum(g, GF[0, 0] * 0 + 30); hole = nd.map_coordinates(wet, [(G.y1 - y) / 20 - .5, (e - G.x0) / 20 - .5], order=0, mode="nearest"); blt = nd.map_coordinates(hole_built, [(G.y1 - y) / 20 - .5, (e - G.x0) / 20 - .5], order=0, mode="nearest"); u = nd.map_coordinates(nd.uniform_filter(up, 3), [(G.y1 - y) / 20 - .5, (e - G.x0) / 20 - .5], order=0, mode="nearest")
        E, N = U(x, z); w = nd.map_coordinates(ndwi, [(st.f - N) / 10 - .5, (E - st.c) / 10 - .5], order=0, cval=-1)
        cv = np.where(blt > .25, 4, np.where((hole > .8) | (w > .1), 3, np.where(u > 5, 1, 2))).astype("u1"); g[(d < lo) | (d > hi)] = np.nan; cv[np.isnan(g)] = 0; wl = cv == 3; g[wl] = np.minimum(g[wl], np.nanmedian(g[wl]) if wl.any() else 0)
        far[name] = dict(x0=x0, z0=z0, step=s_, cols=x.shape[1], rows=x.shape[0], from_m=lo, to_m=hi); b = pack(g, .25); print(name, np.bincount(cv.ravel(), minlength=5))
        if name == "far40": save("scan/far40.bin", b + cv.tobytes())
        else: save("scan/far120.bin", b); save("add/far120_cover.bin", cv.tobytes())
    json.dump(far, open(OUT + "far.json", "w")); print("done", round(time.time() - t0), "s")
