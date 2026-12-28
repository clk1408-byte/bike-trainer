"""Ground heights. In Canada the government's 1 m laser scan where it has one (with the surface on top of it, for tree heights);
everywhere else, and in the gaps, the Copernicus 30 m model (which counts roofs and tree tops as ground)."""
import json, math
import numpy as np
from geo import open_rasters, warp
NAME, CREDIT = "elevation", "Heights: Natural Resources Canada HRDEM (Open Government Licence - Canada) where used; Copernicus DEM GLO-30, ESA"
HRDEM = "https://canelevation-dem.s3.ca-central-1.amazonaws.com/"

def copernicus(box):
    w, s, e, n = box; out = []
    for la in range(math.floor(s), math.floor(n) + 1):
        for lo in range(math.floor(w), math.floor(e) + 1):
            t = "Copernicus_DSM_COG_10_%s%02d_00_%s%03d_00_DEM" % ("N" if la >= 0 else "S", abs(la), "E" if lo >= 0 else "W", abs(lo))
            out.append("https://copernicus-dem-30m.s3.amazonaws.com/%s/%s.tif" % (t, t))
    return out

def hrdem(ctx, box):
    """names of the 1 m tiles that touch the box"""
    w, s, e, n = box
    if not (41 < s < 84 and -141 < w < -52): return []
    from rasterio.warp import transform_bounds
    l, b, r, t = transform_bounds("EPSG:4326", "EPSG:3979", w, s, e, n)
    out = []
    for f in ctx.web.json(HRDEM + "mosaic_tile_index.geojson")["features"]:
        q = np.array(f["geometry"]["coordinates"][0] if f["geometry"]["type"] == "Polygon" else f["geometry"]["coordinates"][0][0])
        if q[:, 0].min() < r and q[:, 0].max() > l and q[:, 1].min() < t and q[:, 1].max() > b: out.append(f["properties"]["id"])
    return out

class Ground:
    def __init__(s, frame, fine, surface, coarse): s.frame, s.fine, s.surface, s.coarse = frame, fine, surface, coarse
    def grid(s, x0, z0, nx, nz, step):
        h = warp(s.frame, s.fine, x0, z0, nx, nz, step) if s.fine and step < 25 else np.full((nz, nx), np.nan, "f4")
        if np.isnan(h).any(): h = np.where(np.isnan(h), warp(s.frame, s.coarse, x0, z0, nx, nz, step), h)
        return np.where(np.isnan(h), 0, h)   # no tile: open sea
    def above(s, x0, z0, nx, nz, step):
        """what stands on the ground (surface less ground), or None where there is no scan"""
        if not s.surface: return None
        a = warp(s.frame, s.surface, x0, z0, nx, nz, step) - warp(s.frame, s.fine, x0, z0, nx, nz, step)
        return None if np.isnan(a).mean() > .5 else np.clip(np.nan_to_num(a), 0, 60)

def fetch(ctx):
    box = ctx.frame.bbox(ctx.route.C, 16000); near = ctx.frame.bbox(ctx.route.C, 1600)
    coarse = open_rasters(copernicus(box))
    if not coarse: raise RuntimeError("no Copernicus height tile could be opened")
    fine, surface = [], []
    try:
        ids = hrdem(ctx, near)
        fine = open_rasters([HRDEM + "hrdem-mosaic-1m/%s-mosaic-1m-dtm.tif" % i for i in ids])
        surface = open_rasters([HRDEM + "hrdem-mosaic-1m/%s-mosaic-1m-dsm.tif" % i for i in ids])
    except Exception as e: ctx.note("The Canadian 1 m scan could not be read (%s): heights are the 30 m model." % str(e)[:80])
    g = ctx.data[NAME] = Ground(ctx.frame, fine, surface, coarse)
    C = ctx.route.C[::10]; share = 0.
    if fine: share = float(np.mean([np.isfinite(warp(ctx.frame, fine, p[0], p[1], 1, 1, 1)[0, 0]) for p in C[::max(1, len(C) // 60)]]))
    g.share = share
    if share < .02: g.fine, g.surface = [], []; return "Copernicus 30 m model (no 1 m scan here)"
    return "1 m laser scan along %d%% of the route, Copernicus 30 m elsewhere" % round(share * 100)
