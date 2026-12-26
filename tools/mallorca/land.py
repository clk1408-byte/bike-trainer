"""The bare ground: Copernicus GLO-30 (30 m, taken by radar from space, so it holds trees and houses), with the woods and towns taken off again."""
from ml import *
F = RAW + "cop3.tif"; _g = None
def grid():
    """the whole surroundings in 20 m squares"""
    global _g
    if _g is None:
        f = OUT + "land20.pkl"
        if os.path.exists(f): _g = pickle.load(open(f, "rb"))
        else:
            C = flip(_M[0]); x0, x1, z0, z1 = [int(v // 20 * 20) for v in (C[:, 0].min() - 16000, C[:, 0].max() + 16000, C[:, 1].min() - 16000, C[:, 1].max() + 16000)]; x, z = np.meshgrid(np.arange(x0, x1, 20.), np.arange(z0, z1, 20.)); h = raster(F, x, z); lo, _ = xz2ll(x, z); h = np.where(lo < 3.0002, raster(RAW + "cop2.tif", x, z), h)
            low = nd.gaussian_filter(nd.minimum_filter(h, 7), 3); fine = nd.gaussian_filter(h, 1.1); wd = np.zeros_like(h)
            import glob
            for t in sorted(glob.glob(RAW + "chm_*.tif")):   # woods: most of the height of the crowns
                with rasterio.open(t) as s: a = s.read(1, out_shape=(s.height // 16, s.width // 16), resampling=rasterio.enums.Resampling.average).astype("f4"); X, Y = pyproj.Transformer.from_crs(4326, s.crs, always_xy=True).transform(*xz2ll(x, z)); c, r = ~s.transform * (X, Y); wd = np.maximum(wd, nd.map_coordinates(np.where(a > 60, 0, a), [r / 16 - .5, c / 16 - .5], order=1, cval=0))
            k = np.clip((low - 6) / 14, 0, 1); g = low * (1 - k) + (fine - .7 * nd.gaussian_filter(wd, 1)) * k; _g = dict(x0=x0, z0=z0, g=np.maximum(g, 0).astype("f4"), top=h.astype("f4")); pickle.dump(_g, open(f, "wb"), 4)
    return _g
_M = __import__("ml")._M
def raw(x, z): G = grid(); return nd.map_coordinates(G["g"], [(np.asarray(z) - G["z0"]) / 20, (np.asarray(x) - G["x0"]) / 20], order=1, mode="nearest")
# ---- the shore: the open map's coastline near the route, the satellite's land cover beyond it
def shore():
    """distance to the shore in 3 m squares, above zero on land; and how far a spot is from a beach"""
    f = OUT + "shore.pkl"
    if os.path.exists(f): return pickle.load(open(f, "rb"))
    C = flip(_M[0]); N, W, R = osm(); st = 3; x0, x1, z0, z1 = C[:, 0].min() - 1900, C[:, 0].max() + 1900, C[:, 1].min() - 1900, C[:, 1].max() + 1900; x, z = np.meshgrid(np.arange(x0, x1, st), np.arange(z0, z1, st)); sea = nd.zoom(cover(x[::3, ::3], z[::3, ::3]) == 80, 3, order=0)[:x.shape[0], :x.shape[1]]; sea = np.pad(sea, ((0, x.shape[0] - sea.shape[0]), (0, x.shape[1] - sea.shape[1])), mode="edge")
    lab, n = nd.label(sea); size = np.bincount(lab.ravel()); sea = (size[lab] > 200000 / st / st) & (lab > 0)
    P, D = [], []
    for q, t in W.values():
        if t.get("natural") != "coastline": continue
        p = np.array([N[i][:2] for i in q if i in N])
        for a, b in zip(p, p[1:]): m = max(1, int(np.hypot(*(b - a)) / 2)); k = np.linspace(0, 1, m, endpoint=False)[:, None]; P.append(a + (b - a) * k + (b - a) * .5 / m); D.append(np.repeat((b - a)[None], m, 0))
    P, D = np.vstack(P), np.vstack(D); kd = cKDTree(P); near = np.zeros(x.shape, bool); i, j = ((P[:, 1] - z0) / st).round().astype(int), ((P[:, 0] - x0) / st).round().astype(int); ok = (i >= 0) & (j >= 0) & (i < x.shape[0]) & (j < x.shape[1]); near[i[ok], j[ok]] = True; near = nd.distance_transform_edt(~near) * st < 75
    q = np.c_[x[near], z[near]]; v = np.zeros(len(q)); d, k = kd.query(q, k=5)
    for c in range(5): e = q - P[k[:, c]]; v += np.sign(D[k[:, c], 0] * e[:, 1] - D[k[:, c], 1] * e[:, 0]) / (d[:, c] + .5)   # land lies to the left of a coastline: with z pointing south that is a cross product below zero
    sea[near] = v > 0; lab, n = nd.label(~sea); size = np.bincount(lab.ravel()); sea |= (size[lab] < 60) & (lab > 0)
    s = np.where(sea, -nd.distance_transform_edt(sea), nd.distance_transform_edt(~sea)) * st; B = [g for g, t in shapes(N, W, R, lambda t: t.get("natural") in ("beach", "sand"))]; m = rasterio.features.rasterize([(g, 1) for g in B], out_shape=x.shape, transform=rasterio.Affine(st, 0, x0 - st / 2, 0, st, z0 - st / 2)); b = np.minimum(nd.distance_transform_edt(m == 0) * st, 250); r = dict(x0=x0, z0=z0, st=st, s=s.astype("f4"), b=b.astype("f4"), beach=m.astype(bool)); pickle.dump(r, open(f, "wb"), 4); return r
import rasterio.features
def cover(x, z):
    """ESA WorldCover class: 10 trees 20 shrub 30 grass 40 crops 50 built 60 bare 80 water 90 marsh"""
    a = raster(RAW + "wc3.tif", x, z, 0); b = raster(RAW + "wc0.tif", x, z, 0); lo, _ = xz2ll(x, z); return np.where(lo < 3, b, a)
def at(S, k, x, z):
    x, z = np.asarray(x, float), np.asarray(z, float); v = nd.map_coordinates(S[k], [np.atleast_1d((z - S["z0"]) / S["st"]), np.atleast_1d((x - S["x0"]) / S["st"])], order=1, mode="nearest"); return v if x.ndim else float(v[0])
