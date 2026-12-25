#!/usr/bin/env python3
"""Ground, trees and satellite pictures for a ride in the United States, in the same files the Canadian build reads.

  python fetch_convert.py RIDE.gpx RAW_FOLDER DATA_FOLDER [scan|coarse|sat]      (no last word: everything)

RAW_FOLDER holds what was downloaded, all from open data on Amazon's servers:
  dem/*.tif   USGS 3DEP 1 m bare ground (prd-tnm, StagedProducts/Elevation/1m)
  n??.tif     USGS 3DEP 1/3 arc-second (10 m) bare ground, for the hills far away
  chm/*.tif   Meta and World Resources Institute canopy height, version 2 (dataforgood-fb-data): trees, about 1 m, from satellite pictures
DATA_FOLDER gets scan1m/, mid4m_*.tif, far20m_*.tif, satellite_*.tif, crops.tif (empty: no crop map is used).
There is no laser scan of the trees here, so tree places and heights are estimates."""
import glob, json, os, re, sys, urllib.request
import numpy as np, pyproj, rasterio
from concurrent.futures import ProcessPoolExecutor
from rasterio.enums import Resampling
from rasterio.transform import Affine
from rasterio.warp import reproject
GPX, RAW, OUT = sys.argv[1:4]; WHAT = sys.argv[4:] or ["scan", "coarse", "sat"]; L = "EPSG:3979"; os.makedirs(OUT + "/scan1m", exist_ok=True)
pts = np.array([[float(re.search(r'lon="([-\d.]+)', m)[1]), float(re.search(r'lat="([-\d.]+)', m)[1])] for m in re.findall(r"<trkpt[^>]*>", open(GPX, encoding="utf-8").read())])
lx, ly = pyproj.Transformer.from_crs(4326, L, always_xy=True).transform(pts[:, 0], pts[:, 1])
SAT = json.load(open(RAW + "/satellite.json"))        # {"summer": item, "bare-trees": item}: names of Sentinel-2 scenes on earth-search

def warp(files, band_type, tr, shape, how, src_nodata=None):
    out = np.full(shape, np.nan, "f4")
    for f in files:
        with rasterio.open(f) as s:
            a = np.full(shape, np.nan, "f4"); nd = src_nodata if src_nodata is not None else s.nodata
            reproject(rasterio.band(s, 1), a, src_nodata=nd, dst_transform=tr, dst_crs=L, dst_nodata=np.nan, resampling=how, init_dest_nodata=True, warp_mem_limit=512)
        out = np.where(np.isnan(out), a, out)
    return out
def ground_files(): return sorted(glob.glob(RAW + "/dem/*.tif"))
def tree_files(): return sorted(glob.glob(RAW + "/chm/*.tif"))
def touching(files, box):
    o = []
    for f in files:
        with rasterio.open(f) as s: b = rasterio.warp.transform_bounds(s.crs, L, *s.bounds)
        if b[0] < box[2] and b[2] > box[0] and b[1] < box[3] and b[3] > box[1]: o.append(f)
    return o
def scan(ab):
    """2 km blocks, cut into the 500 m files of the Canadian scan: ground in cm above a base, height of what stands on it in dm"""
    a, b, want = ab; tr = Affine(1, 0, a, 0, -1, b + 2000); box = (a, b, a + 2000, b + 2000); sh = (2000, 2000)
    g = warp(touching(ground_files(), box), "f4", tr, sh, Resampling.bilinear); h = np.nan_to_num(warp(touching(tree_files(), box), "f4", tr, sh, Resampling.bilinear, 255)); n = 0
    for i in range(4):
        for j in range(4):
            x, y = a + 500 * i, b + 500 * j
            if (x, y) not in want: continue
            s = (slice(1500 - 500 * j, 2000 - 500 * j), slice(500 * i, 500 * i + 500)); G = g[s]
            if np.isnan(G).all(): continue
            base = float(np.floor(np.nanmin(G))); q = np.where(np.isnan(G), 65535, np.round((np.nan_to_num(G, nan=base) - base) * 100)).astype("u2"); t = np.where(np.isnan(G), 65535, np.round(h[s] * 10)).astype("u2")
            with rasterio.open(f"{OUT}/scan1m/h_{x}_{y}.tif", "w", driver="GTiff", width=500, height=500, count=2, dtype="uint16", crs=L, transform=Affine(1, 0, x, 0, -1, y + 500), compress="deflate") as d: d.write(np.stack([q, t])); d.update_tags(ground_base_m=str(base))
            n += 1
    return n
def coarse(name, step, reach, files):
    x0, x1 = [int(v // step * step) for v in (lx.min() - reach, lx.max() + reach)]; y0, y1 = [int(v // step * step) for v in (ly.min() - reach, ly.max() + reach)]; tr = Affine(step, 0, x0, 0, -step, y1); sh = ((y1 - y0) // step, (x1 - x0) // step)
    g = warp(files, "f4", tr, sh, Resampling.average); h = np.nan_to_num(warp(tree_files(), "f4", tr, sh, Resampling.average, 255))
    for k, v in (("ground", g), ("surface", g + h)):
        q = np.where(np.isnan(v), 65535, np.round(v * 20 + 2000)); assert np.nanmax(v) < 3000
        with rasterio.open(f"{OUT}/{name}_{k}.tif", "w", driver="GTiff", width=sh[1], height=sh[0], count=1, dtype="uint16", crs=L, transform=tr, compress="deflate") as d: d.write(q.astype("u2"), 1)
    print(name, sh, "no ground:", float(np.isnan(g).mean().round(3)), flush=True)
def sat(kind):
    it = json.load(urllib.request.urlopen("https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/" + SAT[kind])); u = pyproj.Transformer.from_crs(4326, it["properties"].get("proj:epsg") or int(str(it["properties"]["proj:code"]).split(":")[1]), always_xy=True); e, n = u.transform(pts[:, 0], pts[:, 1]); o = []
    for b in ("red", "green", "blue", "nir"):
        with rasterio.open(it["assets"][b]["href"]) as s: w = s.window(e.min() - 5500, n.min() - 5500, e.max() + 5500, n.max() + 5500).round_offsets().round_lengths(); o.append(s.read(1, window=w)); tr = s.window_transform(w); crs = s.crs
    with rasterio.open(f"{OUT}/satellite_{kind}.tif", "w", driver="GTiff", width=o[0].shape[1], height=o[0].shape[0], count=4, dtype="uint16", crs=crs, transform=tr, compress="deflate") as d: d.write(np.stack(o).astype("u2"))
    print("satellite", kind, o[0].shape, flush=True)
def job(j): return j[0](*j[1:])
if __name__ == "__main__":
    J = []
    if "coarse" in WHAT: J += [(coarse, "far20m", 20, 15600, sorted(glob.glob(RAW + "/n??.tif"))), (coarse, "mid4m", 4, 2300, ground_files())]
    if "sat" in WHAT: J += [(sat, "summer"), (sat, "bare-trees")]
    if "scan" in WHAT:
        d = np.r_[0, np.cumsum(np.hypot(np.diff(lx), np.diff(ly)))]; t = np.arange(0, d[-1], 50); X, Y = np.interp(t, d, lx), np.interp(t, d, ly); W = {}
        for x, y in zip(X, Y):
            for a in range(int((x - 1150) // 500), int((x + 1150) // 500) + 1):
                for b in range(int((y - 1150) // 500), int((y + 1150) // 500) + 1): W.setdefault((a * 500 // 2000 * 2000, b * 500 // 2000 * 2000), set()).add((a * 500, b * 500))
        print(len(W), "blocks", sum(map(len, W.values())), "files", flush=True); J += [(scan, (a, b, w)) for (a, b), w in W.items()]
    with ProcessPoolExecutor(3) as ex: r = list(ex.map(job, J))
    print("scan files written:", sum(v for v in r if v)); tr = Affine(30, 0, float(lx.min() - 6000), 0, -30, float(ly.max() + 6000))
    with rasterio.open(OUT + "/crops.tif", "w", driver="GTiff", width=int((np.ptp(lx) + 12000) / 30), height=int((np.ptp(ly) + 12000) / 30), count=1, dtype="uint8", crs=L, transform=tr, compress="deflate") as d: d.write(np.zeros((d.height, d.width), "u1"), 1)
