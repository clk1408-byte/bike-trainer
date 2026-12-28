"""How many people live round the route: WorldPop, 1 km squares, 2020. It sets how many people and cars the draft shows."""
import numpy as np
from geo import open_rasters, warp
NAME, CREDIT = "population", "Population: WorldPop, CC BY 4.0"
URL = "https://data.worldpop.org/GIS/Population/Global_2000_2020/2020/0_Mosaicked/ppp_2020_1km_Aggregated.tif"

def fetch(ctx):
    f = open_rasters([URL])
    if not f: raise RuntimeError("the population map could not be opened")
    P = ctx.route.C[::100]; v = [warp(ctx.frame, f, p[0], p[1], 1, 1, 1000, "nearest")[0, 0] for p in P]
    d = float(np.nanmean(v)) if np.isfinite(v).any() else 0.
    ctx.data[NAME] = {"per_km2": round(d)}
    return "about %d people per square km" % d
