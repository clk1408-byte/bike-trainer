"""More building outlines and heights: Overture Maps (the open map plus outlines found by computer in satellite pictures)."""
import os, re, urllib.parse
import numpy as np
NAME, CREDIT = "buildings", "Buildings: Overture Maps Foundation (ODbL)"
HOST = "overturemaps-us-west-2.s3.amazonaws.com"

def release(web):
    x = web.get("https://%s/?list-type=2&prefix=release/&delimiter=/" % HOST).decode()
    return sorted(re.findall(r"<Prefix>release/([^<]+)/</Prefix>", x))[-1]

def fetch(ctx):
    import pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.compute as pc
    proxy = os.environ.get("HTTPS_PROXY")
    k = {"proxy_options": proxy} if proxy else {}
    if os.environ.get("SSL_CERT_FILE"): k["tls_ca_file_path"] = os.environ["SSL_CERT_FILE"]
    try: s3 = fs.S3FileSystem(anonymous=True, region="us-west-2", connect_timeout=20, request_timeout=120, **k)
    except TypeError: k.pop("tls_ca_file_path", None); s3 = fs.S3FileSystem(anonymous=True, region="us-west-2", **k)
    d = ds.dataset("overturemaps-us-west-2/release/%s/theme=buildings/type=building/" % release(ctx.web), filesystem=s3, format="parquet")
    w, s, e, n = ctx.frame.bbox(ctx.route.C, 450)
    f = (pc.field("bbox", "xmin") < e) & (pc.field("bbox", "xmax") > w) & (pc.field("bbox", "ymin") < n) & (pc.field("bbox", "ymax") > s)
    t = d.to_table(filter=f, columns=["geometry", "height", "num_floors"])
    out = []
    for g, h, fl in zip(t["geometry"].to_pylist(), t["height"].to_pylist(), t["num_floors"].to_pylist()):
        for ring in wkb_rings(g):
            out.append((ctx.frame.xz(ring[:, 1], ring[:, 0]), h or (fl * 3.0 if fl else None)))
    ctx.data[NAME] = out
    return "%d outlines" % len(out)

def wkb_rings(b):
    """outer rings of a polygon or multipolygon in well-known binary"""
    import struct
    def poly(o):
        le = "<" if b[o] else ">"; typ, n = struct.unpack_from(le + "II", b, o + 1); o += 9; dims = 2 + (typ // 1000 in (1, 2)) + (typ // 1000 == 3) * 2; typ %= 1000; rings = []
        if typ == 6:
            for _ in range(n): r, o = poly(o); rings += r
            return rings, o
        for i in range(n):
            m = struct.unpack_from(le + "I", b, o)[0]; o += 4
            if i == 0: rings.append(np.frombuffer(b, le + "f8", m * dims, o).reshape(m, dims)[:, :2])
            o += 8 * dims * m
        return rings, o
    return poly(0)[0]
