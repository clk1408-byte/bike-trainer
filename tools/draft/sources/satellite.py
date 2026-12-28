"""How green it is in the month of the ride: Sentinel-2 satellite pictures (Copernicus), found through earth-search."""
import datetime, json
import numpy as np
from geo import open_rasters, warp
NAME, CREDIT = "satellite", "Season colour: modified Copernicus Sentinel data"

def fetch(ctx):
    year = datetime.date.today().year - 1; m = ctx.month; box = ctx.frame.bbox(ctx.route.C, 300)
    q = {"collections": ["sentinel-2-l2a"], "bbox": box, "datetime": "%d-%02d-01T00:00:00Z/%d-%02d-28T23:59:59Z" % (year, m, year, m), "query": {"eo:cloud_cover": {"lt": 25}}, "limit": 40}
    import urllib.request
    r = json.loads(urllib.request.urlopen(urllib.request.Request("https://earth-search.aws.element84.com/v1/search", json.dumps(q).encode(), {"Content-Type": "application/json", "User-Agent": "gpx-ride-draft/1.0"}), timeout=60).read())["features"]
    if not r: raise RuntimeError("no clear picture in that month")
    P = ctx.route.C[::10]; lo, hi = P.min(0) - 200, P.max(0) + 200; n = (np.ceil((hi - lo) / 20) + 1).astype(int)
    for it in sorted(r, key=lambda f: f["properties"]["eo:cloud_cover"])[:4]:
        f = [open_rasters([it["assets"][b]["href"]]) for b in ("red", "nir")]
        red, nir = [warp(ctx.frame, x, lo[0], lo[1], n[0], n[1], 20, nodata=0) for x in f]
        ok = np.isfinite(red) & np.isfinite(nir)
        if ok.mean() > .6: break
    else: raise RuntimeError("the pictures of that month don't cover the route")
    v = ((nir - red) / (nir + red + 1e-6))[ok]; land = v[v > .05]
    g = float(np.median(land)) if len(land) else 0.
    ctx.data[NAME] = {"greenness": round(g, 2), "date": it["properties"]["datetime"][:10]}
    return "greenness %.2f on %s (%s)" % (g, ctx.data[NAME]["date"], "lush" if g > .55 else "green" if g > .35 else "dry or bare")
