"""How many people live round the route: Meta's High Resolution Settlement Layer, people in squares of about 30 m; judged from the
buildings where it has no figure. It sets how many cars the draft shows."""
import numpy as np
from geo import open_rasters
NAME, CREDIT = "population", "Population: High Resolution Population Density Maps by Meta and CIESIN, CC BY 4.0"
URL = "https://dataforgood-fb-data.s3.amazonaws.com/hrsl-cogs/hrsl_general/hrsl_general-latest.vrt"

def fetch(ctx):
    f = open_rasters([URL])
    if not f: raise RuntimeError("the population map could not be opened")
    from rasterio.windows import from_bounds
    C = ctx.route.C[:: max(1, len(ctx.route.C) // 25)]; per = []
    for x, z in C:   # the square kilometre round a spot; squares with nobody in them hold no number
        w, s, e, n = ctx.frame.bbox(np.array([[x, z]]), 500)
        a = f[0].read(1, window=from_bounds(w, s, e, n, f[0].transform), boundless=True, fill_value=np.nan)
        per.append(float(np.nansum(a)))
    d = float(np.mean(per)); how = "counted"
    if d < 1:   # the map has no figure for some countries, Canada among them: judge from how much floor the buildings have
        bld = ctx.data.get("buildings")
        if not bld: raise RuntimeError("no population figure for this country, and no buildings to judge from")
        P = ctx.route.C; km2 = float(np.prod(P.max(0) - P.min(0) + 900)) / 1e6
        area = lambda r: abs(np.dot(r[:, 0], np.roll(r[:, 1], -1)) - np.dot(r[:, 1], np.roll(r[:, 0], -1))) / 2
        d = sum(area(r - r.mean(0)) * max(1, (h or 6) / 3) for r, h in bld) / 70 / km2; how = "judged from the buildings (no figure for this country)"
    ctx.data[NAME] = {"per_km2": round(d), "from": how}
    return "about %d people per square km, %s" % (d, how)
