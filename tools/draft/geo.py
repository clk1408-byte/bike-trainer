"""Places, downloads and rasters for the draft builder. The ride's own metres: x east, z south, from a UTM origin."""
import hashlib, json, math, os, sys, time, urllib.parse, urllib.request
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
from check_course import Geo, utm
AGENT = "gpx-ride-draft/1.0"

class Frame:
    def __init__(s, lat, lon):
        s.zone, s.south = int((lon + 180) // 6) + 1, lat < 0; e, n = utm(np.array([lat]), np.array([lon]), s.zone, s.south)
        s.E0, s.N0 = int(e[0] // 512 * 512), int(n[0] // 512 * 512 + 512)
        s.geo = Geo({"crs": "UTM zone %d %s" % (s.zone, "S" if s.south else "N"), "origin": {"E0": s.E0, "N0": s.N0}})
        s.crs = "EPSG:%d" % ((32700 if s.south else 32600) + s.zone)
    def xz(s, lat, lon): return s.geo.xz(lat, lon)
    def ll(s, x, z): return s.geo.ll(x, z)
    def bbox(s, P, pad):
        """(west, south, east, north) in degrees round points of the ride"""
        lo, hi = P.min(0) - pad, P.max(0) + pad; q = np.array([s.ll(x, z) for x in (lo[0], hi[0]) for z in (lo[1], hi[1])])
        return float(q[:, 1].min()), float(q[:, 0].min()), float(q[:, 1].max()), float(q[:, 0].max())

class Web:
    """every answer is kept, so a second run downloads nothing"""
    def __init__(s, cache): s.cache = cache; os.makedirs(cache, exist_ok=True)
    def get(s, url, data=None, timeout=60, tries=3, headers=None):
        f = os.path.join(s.cache, hashlib.sha256((url + "|" + str(data)).encode()).hexdigest()[:24])
        if os.path.exists(f): return open(f, "rb").read()
        for i in range(tries):
            try:
                r = urllib.request.urlopen(urllib.request.Request(url, data=urllib.parse.urlencode(data).encode() if data else None, headers={"User-Agent": AGENT, **(headers or {})}), timeout=timeout).read()
                open(f + ".part", "wb").write(r); os.replace(f + ".part", f); return r
            except urllib.error.HTTPError as e:
                if e.code < 500 and e.code != 429 or i == tries - 1: raise
            except Exception:
                if i == tries - 1: raise
            time.sleep(3 * (i + 1))
    def json(s, url, **k): return json.loads(s.get(url, **k))

def gdal_env():
    os.environ.setdefault("GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR"); os.environ.setdefault("CPL_VSIL_CURL_ALLOWED_EXTENSIONS", ".tif,.geojson,.vrt"); os.environ.setdefault("VSI_CACHE", "TRUE"); os.environ.setdefault("GDAL_HTTP_MAX_RETRY", "3"); os.environ.setdefault("GDAL_HTTP_RETRY_DELAY", "2")
    if os.environ.get("SSL_CERT_FILE"): os.environ.setdefault("CURL_CA_BUNDLE", os.environ["SSL_CERT_FILE"])

def open_rasters(urls):
    """the ones of these that exist, opened; a missing tile (open sea) is not an error"""
    gdal_env(); import rasterio
    out = []
    for u in urls:
        try: out.append(rasterio.open(u if os.path.exists(u) else "/vsicurl/" + u))
        except rasterio.errors.RasterioIOError: pass
    return out

def warp(frame, files, x0, z0, nx, nz, step, how="bilinear", nodata=None):
    """values of the rasters on the grid x0+i*step, z0+j*step; NaN where none of them has any"""
    import rasterio
    from rasterio.enums import Resampling
    from rasterio.transform import Affine
    from rasterio.warp import reproject
    out = np.full((nz, nx), np.nan, "f4"); tr = Affine(step, 0, frame.E0 + x0 - step / 2, 0, -step, frame.N0 - z0 + step / 2)
    for f in files:
        a = np.full((nz, nx), np.nan, "f4")
        reproject(rasterio.band(f, 1), a, src_nodata=f.nodata if nodata is None else nodata, dst_transform=tr, dst_crs=frame.crs, dst_nodata=np.nan, resampling=getattr(Resampling, how), init_dest_nodata=True)
        out = np.where(np.isnan(out), a, out)
        if not np.isnan(out).any(): break
    return out

def inside(ring, P):
    from check_course import inside as f
    return f(ring, P)
