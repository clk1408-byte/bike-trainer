"""Builds a ride in the Netherlands from the package that tools/netherlands makes: ground and trees from the laser scan, and one block per square
with the streets, water, houses, bridges and boats, which tools/world_dutch.js unpacks as the rider comes near. Called by build_ride.py."""
import gzip, json, math, os, pickle, struct, sys
import numpy as np
import pyproj
from scipy.spatial import cKDTree
import road_clear
J = lambda p: json.load(open(p, encoding="utf-8")); gz = lambda b: gzip.compress(b, 9, mtime=0); r1 = lambda v: round(float(v), 1)

def build(ride, s, D, out):
    app, co = s["app"], J(D + "course.json"); Q = np.array(co["points"]); C = Q[:, :2]; N = len(C); d = np.r_[0, np.cumsum(np.hypot(*np.diff(C, axis=0).T))]; W = np.array(co["half"]); L = d[-1]; print("%s: %.0f m, %d points" % (s["name"], L, N))
    if abs(L / 1000 - s["length_km"]) > .06: print("  LOOK: the settings say %.2f km" % s["length_km"])
    def runs(v): r = [[0, v[0]]]; [r.append([r1(a), b]) for a, b, c in zip(d[1:], v[1:], v) if b != c]; return r
    deck = np.array(co["deck"]); q = np.flatnonzero(np.diff(np.r_[0, deck, 0])).reshape(-1, 2)
    tr = pyproj.Transformer.from_crs(4326, 25831, always_xy=True); E0, N0 = co["origin"]; tn = cKDTree(C)
    def xz(la, lo): e, n = tr.transform(lo, la); return r1(e - E0), r1(N0 - n)
    X = J(D + "extra.json") if os.path.exists(D + "extra.json") else None   # a ride that tells its places in metres along it (tools/mallorca/extra.py)
    along = lambda la, lo: r1(d[tn.query(xz(la, lo))[1]]); nm = [(along(a, b), t) for a, b, t in app.get("names", [])]; assert nm == sorted(nm), nm
    def beside(la, lo):   # on the right side of the path, facing whoever comes
        i = min(int(tn.query(xz(la, lo))[1]), N - 2); v = C[i + 1] - C[max(i - 1, 0)]; v = v / np.hypot(*v); p = C[i] + np.array([-v[1], v[0]]) * (W[i] + 1.3); return [r1(p[0]), r1(p[1]), round(math.atan2(-v[0], -v[1]), 2)]
    mills = [[*xz(a, b), h, base, .6 + n * 1.9, kind] for n, (a, b, h, base, kind) in enumerate(app.get("mills", []))]; R = {"name": s["name"], "theme": "dutch", "flat": False, "version": s["version"], "scan": ride + "-scan.bin", "lane": 1, "pts": [[round(float(v), 2) for v in p] for p in Q], "bank": [0] * N, "half": [int(round(v * 100)) for v in W],
         "dutch": {"keep": [int(round(v * 100)) for v in co["keep"]], "surf": runs(co["surface"]), "edge": "".join(str(a * 3 + b) for a, b in co["edge"]), "cycle": runs([a + 2 * b for a, b in zip(co["cycle"], co["oneway"])]), "mills": mills, "moor": [[*(int(round(v * 10)) for v in xz(a, b)), d, int(l * 10), int(w * 10), int(h * 10), int(y * 100), m] for a, b, d, l, w, h, y, m in app.get("moored", [])], "at": [[x, z, 1] for x, z, *_ in mills], **({"lanes": J(D + "lanes.json")} if os.path.exists(D + "lanes.json") else {}), "places": [[*beside(a, b), t, u] for a, b, t, u in app.get("places", [])], "busy": [[*xz(a, b), r, v] for a, b, r, v in app.get("busy", [])], "old": [[*xz(a, b), r] for a, b, r in app.get("old", [])]},
         "names": [[a, b, t] for (a, t), b in zip(nm, [q[0] for q in nm[1:]] + [r1(L + 5)])], "looks": [], "signs": [], "props": {"decks": [[r1(d[a]), r1(d[b - 1])] for a, b in q if b - a > 1]}}
    if X: R.update(X["top"]); R["dutch"].update({k: X[k] for k in ("mills", "places", "busy", "edge", "med")}); R["dutch"]["at"] = [[x, z, 1] for x, z, *_ in X["mills"]]
    M = {"box": [r1(v) for v in (C[:, 0].min(), C[:, 0].max(), C[:, 1].min(), C[:, 1].max())], "roads": [], "water": [], "areas": [], "build": [], "nodes": [], "names": R["names"], "turns": [], "junctions": [], "credit": app["credit"]}
    blobs, LL, nt, road = [], [], 0, road_clear.Road(Q, R["half"]) if X else None
    def add(b): blobs.append(b); return len(b)
    have = {t[:2]: t[2] for t in pickle.load(open(D + "tiles.pkl", "rb"))}; town = {tuple(map(int, f[:-4].split("_"))) for f in os.listdir(D + "d")}
    for k in sorted(set(have) | town):
        e = {"x": k[0], "z": k[1]}; fl = have.get(k, {})
        for g in ("g8", "g2", "g1"):
            if g in fl: e[g] = add(open(D + "scan/%s/%d_%d.bin" % (g, *k), "rb").read())
        if "t" in fl:
            raw = gzip.open(D + "scan/t/%d_%d.bin" % k).read(); n = struct.unpack("<I", raw[:4])[0]; a = np.frombuffer(raw[4:4 + 4 * n], "<u2").reshape(2, n); o = np.frombuffer(raw[4 + 4 * n:], np.uint8).reshape(4, n); x, z = a * .1 + np.array(k)[:, None] * 512; h, j = tn.query(np.c_[x, z]); ok = (h > W[j] + .7) & ~((h < W[j] + 2.6) & (o[0] * .25 < 4)); nt += int(ok.sum())
            if ok.any(): e["t"] = add(gz(struct.pack("<I", int(ok.sum())) + a[:, ok].tobytes() + o[:, ok].tobytes()))
        if k in town:
            b = open(D + "d/%d_%d.bin" % k, "rb").read()
            if X: b = road_clear.pack(road_clear.clear(road, json.loads(gzip.decompress(b)), (k[0] * 512, k[1] * 512), {}))   # Mallorca's map put things on the road
            e["d"] = add(b)
        LL.append(e)
    f = J(D + "far.json"); far = {g: {k: f[g][k] for k in ("x0", "z0", "step", "cols", "rows")} | {"n": add(open(D + "scan/%s.bin" % g, "rb").read())} | ({"c": add(open(D + "add/far120_cover.bin", "rb").read())} if g == "far120" else {}) for g in ("far40", "far120")}
    sea = {"sea": X["sea"] | {"n": add(open(D + "add/sea.bin", "rb").read())}} if X else {}
    head = gz(json.dumps({"tiles": LL, "far": far, "water": [], "build": []} | sea, separators=(",", ":")).encode()); open(out + ride + "-scan.bin", "wb").write(b"SCN1" + struct.pack("<I", len(head)) + head + b"".join(blobs))
    for g, v in ((".json", R), ("-map.json", M)): json.dump(v, open(out + ride + g, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    if not X:   # how far the streets beside the path are held level with it (Mallorca has none)
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + "/netherlands"); import bed; bed.write(out, ride)
    print("trees %d, squares %d, with a town block %d" % (nt, len(LL), len(town)))
