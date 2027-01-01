"""The Palm, Dubai: Overture buildings and land -> overture.pkl for build.py.  python3 tools/dubai/fetch.py DRAFT_TOOLS_DIR CACHE_DIR OUT.pkl"""
import os, sys, pickle, numpy as np
sys.path.insert(0, sys.argv[1])
import pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.compute as pc, geo
from sources import buildings as B
rel = B.release(geo.Web(sys.argv[2]))
s3 = fs.S3FileSystem(anonymous=True, region="us-west-2", connect_timeout=20, request_timeout=300, proxy_options=os.environ.get("HTTPS_PROXY"), tls_ca_file_path=os.environ.get("SSL_CERT_FILE"))
def get(theme, kind, box, keepf=None):
    w, s, e, n = box
    d = ds.dataset("overturemaps-us-west-2/release/%s/theme=%s/type=%s/" % (rel, theme, kind), filesystem=s3, format="parquet")
    f = (pc.field("bbox", "xmin") < e) & (pc.field("bbox", "xmax") > w) & (pc.field("bbox", "ymin") < n) & (pc.field("bbox", "ymax") > s)
    if keepf is not None: f = f & keepf
    cols = ["id", "geometry", "height", "min_height", "num_floors", "building_id", "names", "subtype"]
    out = []
    for b in d.to_batches(filter=f, columns=[c for c in cols if c in d.schema.names]):
        for r in b.to_pylist():
            g = r.pop("geometry"); r["name"] = (r.pop("names", None) or {}).get("primary")
            r["rings"] = [np.c_[q[:, 0], q[:, 1]] for q in B.wkb_rings(g)]   # lon, lat
            out.append(r)
    print(kind, len(out), flush=True); return out
pickle.dump({"near": get("buildings", "building", (55.103, 25.092, 55.160, 25.146)), "parts": get("buildings", "building_part", (55.103, 25.092, 55.160, 25.146)),
             "tall": get("buildings", "building", (55.08, 25.05, 55.33, 25.24), pc.field("height") >= 70),
             "land": get("base", "land", (55.06, 25.04, 55.23, 25.20), pc.field("subtype") == "land")}, open(sys.argv[3], "wb"))
