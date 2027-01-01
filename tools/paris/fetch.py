"""Paris: Overture buildings, water, roads and parks -> overture.pkl for build.py.  python3 tools/paris/fetch.py DRAFT_TOOLS_DIR CACHE_DIR OUT.pkl"""
import os, sys, pickle, numpy as np
sys.path.insert(0, sys.argv[1])
import pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.compute as pc, geo
from sources import buildings as B
rel = B.release(geo.Web(sys.argv[2]))
s3 = fs.S3FileSystem(anonymous=True, region="us-west-2", connect_timeout=20, request_timeout=300, proxy_options=os.environ.get("HTTPS_PROXY"), tls_ca_file_path=os.environ.get("SSL_CERT_FILE"))
BOX = (2.255, 48.832, 2.385, 48.874)
def get(theme, kind, cols, keepf=None):
    w, s, e, n = BOX
    d = ds.dataset("overturemaps-us-west-2/release/%s/theme=%s/type=%s/" % (rel, theme, kind), filesystem=s3, format="parquet")
    f = (pc.field("bbox", "xmin") < e) & (pc.field("bbox", "xmax") > w) & (pc.field("bbox", "ymin") < n) & (pc.field("bbox", "ymax") > s)
    if keepf is not None: f = f & keepf
    out = []
    for b in d.to_batches(filter=f, columns=[c for c in ["id", "geometry", "names"] + cols if c in d.schema.names]):
        for r in b.to_pylist():
            g = r.pop("geometry"); r["name"] = (r.pop("names", None) or {}).get("primary"); r["wkb"] = bytes(g); out.append(r)
    print(kind, len(out), flush=True); return out
H = ["height", "min_height", "num_floors", "building_id", "roof_shape", "has_parts"]
pickle.dump({"building": get("buildings", "building", H), "part": get("buildings", "building_part", H),
             "water": get("base", "water", ["subtype", "class"]), "green": get("base", "land_use", ["subtype", "class"]),
             "road": get("transportation", "segment", ["subtype", "class", "road_flags"])}, open(sys.argv[3], "wb"))
