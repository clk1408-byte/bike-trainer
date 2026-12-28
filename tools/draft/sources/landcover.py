"""What covers the ground: ESA WorldCover, 10 m squares from satellite radar and pictures."""
import math
import numpy as np
from geo import open_rasters, warp
NAME, CREDIT = "landcover", "Land cover: ESA WorldCover 2021, CC BY 4.0"
CODES = {10: "trees", 20: "shrubs", 30: "grass", 40: "crops", 50: "built", 60: "bare", 70: "snow", 80: "water", 90: "wetland", 95: "mangrove", 100: "moss"}

class Cover:
    def __init__(s, frame, files): s.frame, s.files = frame, files
    def grid(s, x0, z0, nx, nz, step): return np.nan_to_num(warp(s.frame, s.files, x0, z0, nx, nz, step, "nearest", nodata=0)).astype("u1")

def fetch(ctx):
    w, s, e, n = ctx.frame.bbox(ctx.route.C, 16000); urls = []
    for la in range(math.floor(s / 3) * 3, math.floor(n / 3) * 3 + 1, 3):
        for lo in range(math.floor(w / 3) * 3, math.floor(e / 3) * 3 + 1, 3):
            urls.append("https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_%s%02d%s%03d_Map.tif" % ("N" if la >= 0 else "S", abs(la), "E" if lo >= 0 else "W", abs(lo)))
    files = open_rasters(urls)
    if not files: raise RuntimeError("no WorldCover tile could be opened")
    c = ctx.data[NAME] = Cover(ctx.frame, files); P = ctx.route.C[::20]; lo, hi = P.min(0) - 300, P.max(0) + 300; a = c.grid(lo[0], lo[1], int((hi[0] - lo[0]) // 10) + 1, int((hi[1] - lo[1]) // 10) + 1, 10)
    u, k = np.unique(a[a > 0], return_counts=True); ctx.share = {CODES.get(int(i), str(i)): float(j) / max(1, k.sum()) for i, j in zip(u, k)}
    return "round the route: " + ", ".join("%s %d%%" % (n_, round(v * 100)) for n_, v in sorted(ctx.share.items(), key=lambda q: -q[1])[:4])
