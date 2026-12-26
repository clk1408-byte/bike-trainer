"""What every step for the ride on Mallorca shares: places, the course and the open map's shapes, in the ride's own metres (x east, z south).
Folders come from the environment: ML_RAW (downloads), ML_OUT (the package)."""
import collections, gzip, json, math, os, pickle, struct, time
import numpy as np, pyproj, rasterio, shapely
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Point, Polygon, box
RAW, OUT = (os.path.join(os.environ[k], "") for k in ("ML_RAW", "ML_OUT"))
for d in ("scan", "add", "d"): os.makedirs(OUT + d, exist_ok=True)
_W = pyproj.Transformer.from_crs(4326, 25831, always_xy=True)
_M = pickle.load(open(RAW + "match.pkl", "rb"))           # the route, a point every 5 m on the middle of the mapped road
E0 = int(_M[0][0, 0] // 512 * 512); N0 = int(_M[0][0, 1] // 512 * 512) + 512
def ll2xz(lon, lat): e, n = _W.transform(lon, lat); return np.asarray(e) - E0, N0 - np.asarray(n)
def xz2ll(x, z): return _W.transform(np.asarray(x) + E0, N0 - np.asarray(z), direction="INVERSE")
flip = lambda p: np.c_[p[:, 0] - E0, N0 - p[:, 1]]
def osm():
    """nodes {id: (x, z, tags)}, ways {id: (node ids, tags)}, relations"""
    N, W, R = pickle.load(open(RAW + "osm.pkl", "rb")); return {k: (a - E0, N0 - b, t) for k, (a, b, t) in N.items()}, W, R
def shapes(N, W, R, want):
    """areas whose tags pass want(tags): [(polygon, tags)], from closed ways and from relations with holes"""
    out = []
    pts = lambda q: [N[i][:2] for i in q if i in N]
    for q, t in W.values():
        if q[0] == q[-1] and len(q) > 3 and want(t):
            p = pts(q)
            if len(p) > 3: g = Polygon(p).buffer(0); out += [(e, t) for e in getattr(g, "geoms", [g]) if e.area > .5]
    for t, m in R.values():
        if t.get("type") != "multipolygon" or not want(t): continue
        L = {k: [LineString(pts(W[r][0])) for ty, r, ro in m if ty == "way" and (ro == "inner") == (k == 1) and r in W and len(pts(W[r][0])) > 1] for k in (0, 1)}
        a = shapely.unary_union(list(shapely.ops.polygonize(shapely.unary_union(L[0])))) if L[0] else Polygon()
        if L[1]: a = a.difference(shapely.unary_union(list(shapely.ops.polygonize(shapely.unary_union(L[1])))))
        out += [(e, t) for e in getattr(a, "geoms", [a]) if e.geom_type == "Polygon" and e.area > .5]
    return out
import shapely.ops
def raster(f, x, z, order=1):
    """values of a GeoTIFF at spots of the ride"""
    with rasterio.open(f) as s:
        a = s.read(1); X, Y = pyproj.Transformer.from_crs(4326, s.crs, always_xy=True).transform(*xz2ll(x, z)); c, r = ~s.transform * (np.asarray(X), np.asarray(Y))
        return nd.map_coordinates(a.astype("f4") if order else a, [r - .5, c - .5], order=order, mode="nearest", cval=np.nan)
