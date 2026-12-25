"""What every step for a ride in the Netherlands shares: places, the course, the land register's shapes.
Folders come from the environment: NL_RAW (downloads), NL_DATA (gpx, satellite), NL_OUT (the package)."""
import collections, glob, gzip, json, math, os, pickle, re, struct, sys, time, warnings
import numpy as np, pyproj, rasterio, shapely
from rasterio import features
from rasterio.transform import from_origin
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Point, Polygon, box
RAW, DATA, OUT = (os.path.join(os.environ[k], "") for k in ("NL_RAW", "NL_DATA", "NL_OUT"))
_L = pickle.load(open(RAW + "line.pkl", "rb")); E0 = int(_L["C"][0, 0] // 512 * 512); N0 = int(_L["C"][0, 1] // 512 * 512) + 512; C = np.c_[_L["C"][:, 0] - E0, N0 - _L["C"][:, 1]]; WAY = _L["way"]
_A = pyproj.Transformer.from_crs(25831, 28992, always_xy=True); _B = pyproj.Transformer.from_crs(28992, 25831, always_xy=True); _W = pyproj.Transformer.from_crs(4326, 25831, always_xy=True)
def to_rd(x, z): e, n = _A.transform(np.asarray(x, float) + E0, N0 - np.asarray(z, float)); return np.asarray(e), np.asarray(n)
def from_rd(e, n): x, y = _B.transform(e, n); return np.asarray(x) - E0, N0 - np.asarray(y)
def ll2xz(lon, lat): x, y = _W.transform(lon, lat); return np.asarray(x) - E0, N0 - np.asarray(y)
def xz2ll(x, z): return _W.transform(np.asarray(x) + E0, N0 - np.asarray(z), direction="INVERSE")
flip = lambda g: shapely.transform(g, lambda p: np.c_[p[:, 0] - E0, N0 - p[:, 1]]); rd = lambda g: shapely.transform(g, lambda p: np.c_[to_rd(p[:, 0], p[:, 1])])
def bgt(kind):
    """[(shape in the ride's metres, what the register says)]"""
    r = pickle.load(open(RAW + "bgt_%s.pkl" % kind, "rb")); return list(zip(flip([g for g, _ in r]), [p for _, p in r]))
_EDGE = {}
def near_poly(T, q, m):
    """which spots lie in (or within m metres of) a shape of a tree; m below zero: at least that far inside"""
    o = np.zeros(len(q), bool)
    if T is None or not len(q): return o
    pts = shapely.points(q); a = T.query(pts if m <= 0 else shapely.buffer(pts, m), predicate="intersects")
    if m < 0 and len(a[0]): 
        if id(T) not in _EDGE: _EDGE[id(T)] = shapely.boundary(T.geometries); shapely.prepare(_EDGE[id(T)])
        k = ~shapely.dwithin(_EDGE[id(T)][a[1]], pts[a[0]], -m); o[a[0][k]] = True
    else: o[a[0]] = True
    return o
def _shared():
    f = OUT + "shared.pkl"
    if os.path.exists(f): return pickle.load(open(f, "rb"))
    import pyarrow.parquet as pq
    W = [g for g, p in bgt("waterdeel") if g.area > 6 and p.get("bgt-type") != "greppel, droge sloot"]; lev = water_levels(W); B = shapely.from_wkb(pq.read_table(RAW + "pand.parquet", columns=["geom"])["geom"].to_pylist()); B = flip(shapely.transform(shapely.force_2d(B), lambda p: np.c_[_B.transform(p[:, 0], p[:, 1])])); k = cKDTree(C).query(shapely.get_coordinates(shapely.centroid(B)))[0]
    r = dict(W=W, lev=lev, B=list(B[k < 720]), Bfar=list(B[k < 1700]), paved=[g for g, p in bgt("wegdeel")], decks=[g for g, p in bgt("overbruggingsdeel") if p.get("relatieveHoogteligging", "0") != "0" and p.get("typeOverbruggingsdeel", "dek") == "dek"], trees=np.array([g.coords[0] for g, p in bgt("vegetatieobject") if g.geom_type == "Point"])); pickle.dump(r, open(f, "wb"), 4); return r
def water_levels(W):
    """Dutch water stands still behind its dams: one level for all water that joins, from the lowest ground beside it"""
    t = shapely.STRtree(W); n = len(W)
    lev = np.full(n, np.nan); cache = {}
    def cell(a, b):
        if (a, b) not in cache:
            f = RAW + "ahn/dtm_%d_%d.tif" % (a, b); cache[a, b] = None
            if os.path.exists(f): v = rasterio.open(f).read(1); cache[a, b] = np.where(v > 1e4, np.nan, v)
        return cache[a, b]
    for i, g in enumerate(W):
        o = g.exterior if g.geom_type == "Polygon" else max(g.geoms, key=lambda p: p.area).exterior; m = max(12, min(240, int(o.length / 1.5))); p = shapely.get_coordinates(shapely.line_interpolate_point(shapely.LineString(o.coords), np.linspace(0, 1, m, endpoint=False), normalized=True)); e, y = to_rd(p[:, 0], p[:, 1]); v = []
        for a, b in {(int(a // 500) * 500, int(b // 500) * 500) for a, b in zip(e, y)}:
            c = cell(a, b)
            if c is None: continue
            k = (e >= a) & (e < a + 500) & (y >= b) & (y < b + 500); u, w = ((e[k] - a) * 2).astype(int), ((b + 500 - y[k]) * 2).astype(int)
            for du in (-1, 0, 1):
                for dw in (-1, 0, 1): v.append(c[np.clip(w + dw, 0, 999), np.clip(u + du, 0, 999)])
        v = np.concatenate(v) if v else np.array([]); v = v[np.isfinite(v)]
        if len(v) > 5: lev[i] = np.percentile(v, 6)
    # water that joins
    a, b = t.query(W, predicate="dwithin", distance=.6); par = list(range(n))
    def root(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for i, j in zip(a, b):
        if i < j and (not np.isfinite(lev[i] + lev[j]) or abs(lev[i] - lev[j]) < .45): par[root(i)] = root(j)
    g = collections.defaultdict(list)
    for i in range(n): g[root(i)].append(i)
    for l in g.values(): v = lev[l]; k = np.isfinite(v); w = np.array([W[i].length for i in l]); lev[l] = np.median(np.repeat(v[k], np.maximum(1, (w[k] / 20).astype(int)))) if k.any() else -1.5
    print("water", n, "joined into", len(g), "levels", np.percentile(lev, [1, 10, 50, 90, 99]).round(2)); return lev
os.makedirs(OUT + "scan", exist_ok=True); os.makedirs(OUT + "add", exist_ok=True)
S_ = _shared(); WATER = shapely.STRtree(S_["W"]); WLEV = S_["lev"]; BUILT = shapely.STRtree(S_["B"]); PAVED = shapely.STRtree(S_["paved"]); DECKS = shapely.STRtree(S_["decks"]); TP = S_["trees"]; TTREE = cKDTree(TP); WRD = rd(S_["W"]); WTREE = shapely.STRtree(WRD); BRD = rd(S_["B"]); BTREE = shapely.STRtree(BRD)
