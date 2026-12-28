"""Tree heights: the Meta and World Resources Institute canopy map, about 1 m, from satellite pictures. Used where there is no laser surface."""
import math
import numpy as np
from geo import open_rasters, warp
NAME, CREDIT = "canopy", "Trees: Meta and World Resources Institute High Resolution Canopy Height, CC BY 4.0"

def quadkeys(box, z=9):
    w, s, e, n = box; t = lambda lat, lon: (int((lon + 180) / 360 * 2 ** z), int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * 2 ** z))
    (x0, y0), (x1, y1) = t(n, w), t(s, e)
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            yield "".join(str(((x >> i) & 1) + 2 * ((y >> i) & 1)) for i in range(z - 1, -1, -1))

class Canopy:
    def __init__(s, frame, files): s.frame, s.files = frame, files
    def grid(s, x0, z0, nx, nz, step):
        a = np.nan_to_num(warp(s.frame, s.files, x0, z0, nx, nz, step, nodata=255)); a[a > 60] = 0; return a

def fetch(ctx):
    files = open_rasters(["https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/%s.tif" % q for q in quadkeys(ctx.frame.bbox(ctx.route.C, 700))])
    if not files: raise RuntimeError("no canopy tile there")
    ctx.data[NAME] = Canopy(ctx.frame, files)
    g = ctx.data.get("elevation")
    return "%d tile(s)%s" % (len(files), "; the laser surface is used first" if g and g.surface else "")
