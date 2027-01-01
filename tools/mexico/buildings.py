"""Mexico City: Overture buildings near the route -> ov.pkl. python buildings.py DRAFT.json LAT0 LON0 OUT.pkl  (draft tool on sys.path: DRAFT_TOOLS)
Kept by distance: low ones beside the road, tall ones further, towers from far."""
import json, os, pickle, sys
import numpy as np
sys.path.insert(0, os.environ.get("DRAFT_TOOLS", "/tmp/dt/tools/draft"))
import pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.compute as pc, geo
from sources import buildings as B
from scipy.spatial import cKDTree
draft, lat0, lon0, out = sys.argv[1:5]
fr = geo.Frame(float(lat0), float(lon0))
line = np.array([q[:2] for q in json.load(open(draft))["route"]["pts"]], float); tree = cKDTree(line)
web = geo.Web("/tmp/dt/drafts/.cache")
s3 = fs.S3FileSystem(anonymous=True, region="us-west-2", connect_timeout=20, request_timeout=200, proxy_options=os.environ["HTTPS_PROXY"], tls_ca_file_path=os.environ.get("SSL_CERT_FILE"))
rel = B.release(web); w, s, e, n = fr.bbox(line, 1700)
got = {}
for kind in ("building", "building_part"):
    d = ds.dataset("overturemaps-us-west-2/release/%s/theme=buildings/type=%s/" % (rel, kind), filesystem=s3, format="parquet")
    f = (pc.field("bbox", "xmin") < e) & (pc.field("bbox", "xmax") > w) & (pc.field("bbox", "ymin") < n) & (pc.field("bbox", "ymax") > s)
    want = ["id", "geometry", "height", "min_height", "num_floors", "has_parts", "building_id", "names", "bbox"]
    keep, seen = [], 0
    for batch in d.to_batches(filter=f, columns=[c for c in want if c in d.schema.names]):
        rows = batch.to_pylist(); seen += len(rows)
        if not rows: continue
        bb = [r["bbox"] for r in rows]
        xz = fr.xz(np.array([(b["ymin"] + b["ymax"]) / 2 for b in bb]), np.array([(b["xmin"] + b["xmax"]) / 2 for b in bb]))
        dist = tree.query(xz)[0]
        for r, dd in zip(rows, dist):
            h = r.get("height") or (r.get("num_floors") or 0) * 3.4
            if not (dd < 220 or dd < 300 and h >= 28 or dd < 1600 and h >= 80 or r.get("names") and dd < 200 and h >= 18): continue
            r["rings"] = [fr.xz(q[:, 1], q[:, 0]) for q in B.wkb_rings(r.pop("geometry"))]
            r["name"] = ((r.pop("names", None) or {}) or {}).get("primary"); r.pop("bbox")
            keep.append(r)
    got[kind] = keep; print(kind, len(keep), "of", seen, flush=True)
pickle.dump(got, open(out, "wb"))
