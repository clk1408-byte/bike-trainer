"""What every ride builder needs from a scan package (format version 1): places, ground heights, trees, water, and writing <ride>-scan.bin.
<ride>-scan.bin: 'SCN1', length of the list (uint32), the list (gzipped JSON), then gzipped blocks one after another."""
import gzip, json, math, os, re, struct
import cv2
import numpy as np
from scipy.spatial import cKDTree
from check_course import Geo
J = lambda p: json.load(open(p, encoding="utf-8")); hyp = lambda v: np.hypot(v[..., 0], v[..., 1]); arc = lambda p: np.r_[0, np.cumsum(hyp(np.diff(np.asarray(p)[:, :2], axis=0)))]
r1 = lambda v: round(float(v), 1); gz = lambda b: gzip.compress(b, 9, mtime=0); CON, BRO = r"pine|spruce|hemlock|cedar|conifer|tamarack", r"birch|maple|oak|poplar|aspen|beech|hardwood|broadleaf|willow|ash|elm|apple"
def dens(l, st=2):
    l = np.array(l, float)[:, :2]; r = []
    for a, b in zip(l, l[1:]): n = max(1, int(hyp(b - a) / st)); r += [a + (b - a) * k / n for k in range(n)]
    return np.array(r + [l[-1]])
def normals(C): n = np.gradient(C, axis=0); return np.c_[-n[:, 1], n[:, 0]] / np.maximum(hyp(n), 1e-6)[:, None]
def poly_has(o, p): return cv2.pointPolygonTest(np.array(o, np.float32)[:, :2].reshape(-1, 1, 2), (float(p[0]), float(p[1])), False) >= 0

class Scan:
    def __init__(s, folder, add):
        s.B, s.ADD = folder.rstrip("/") + "/", add.rstrip("/") + "/"; s.index, s.course, s.extra = (J(s.B + f + ".json") for f in ("index", "course", "extras")); s.sides, s.edges = J(s.ADD + "sides.json"), J(s.ADD + "edges.json")
        s.geo = Geo(s.index); s.kept = {}; s.base = s.index.get("tile_base") or s.index.get("height_base") or 0; assert s.geo.ok and (s.geo.err or 0) < .3, "check points are %.2f m off" % s.geo.err
        s.Q = np.array(s.course["points"], float); s.deck = np.zeros(len(s.Q), bool)
        for b in s.course.get("bridges") or []: s.deck[b["from_point"]:b["to_point"] + 1] = True
    def tile(s, g, k, n):
        if (g, k) not in s.kept:
            f = s.B + "%s/%d_%d.bin" % (g, *k); s.kept[g, k] = None
            if os.path.exists(f):
                r = np.frombuffer(gzip.open(f).read(), np.uint8); q = n * n; d = (r[:q].astype(np.uint16) | r[q:2 * q].astype(np.uint16) << 8).reshape(n, n)
                s.kept[g, k] = np.cumsum(np.cumsum(d, 0, dtype=np.uint16), 1, dtype=np.uint16).astype(np.int16) * .05 + s.base, np.unpackbits(r[2 * q:2 * q + (q + 7) // 8], bitorder="little")[:q].reshape(n, n)
        return s.kept[g, k]
    def ground(s, x, z):
        k = (math.floor(x / 512), math.floor(z / 512))
        for g, n, w in (("g1", 513, 1), ("g2", 257, 2), ("g8", 65, 8)):
            t = s.tile(g, k, n)
            if t is None: continue
            u, v = (x - k[0] * 512) / w, (z - k[1] * 512) / w; c, r = min(int(u), n - 2), min(int(v), n - 2)
            if t[1][r:r + 2, c:c + 2].any(): continue
            a, b = u - c, v - r; h = t[0]; return (h[r, c] * (1 - a) + h[r, c + 1] * a) * (1 - b) + (h[r + 1, c] * (1 - a) + h[r + 1, c + 1] * a) * b
        raise ValueError("no ground at %s" % ((x, z),))
    def follow(s, C):
        """for each point of a course: where it lies on the package's own course, going the same way: (point number with a fraction, metres off)"""
        Q = s.Q[:, :2]; t = cKDTree(Q); v = np.gradient(C, axis=0); w = np.gradient(Q, axis=0); n = np.zeros(len(C)); off = np.zeros(len(C))
        for i, p in enumerate(C):
            _, k = t.query(p, k=min(24, len(Q))); g = [j for j in k if v[i] @ w[j] > 0] or list(k); j = g[0]; best = (1e9, j)
            for a in (j - 1, j):
                if a < 0 or a + 1 >= len(Q): continue
                u = Q[a + 1] - Q[a]; f = np.clip((p - Q[a]) @ u / max(u @ u, 1e-9), 0, 1); best = min(best, (float(hyp(Q[a] + f * u - p)), a + f))
            off[i], n[i] = best
        return n, off
    # ---- trees: x, z, height, crown, kind (0 not known, 1 conifer, 2 broadleaf), and the tile
    def trees(s):
        r = []
        for t in s.index["tiles"]:
            if "t" not in t["files"]: continue
            k = (t["ix"], t["iz"]); raw = gzip.open(s.B + "t/%d_%d.bin" % k).read(); m = struct.unpack("<I", raw[:4])[0]; a = np.frombuffer(raw[4:4 + 4 * m], "<u2"); o = np.frombuffer(raw[4 + 4 * m:], np.uint8).reshape(4, m)
            r.append(np.c_[a[:m] * .1 + k[0] * 512, a[m:] * .1 + k[1] * 512, o[0] * .25, o[1] * .1, o[2], o[3], np.full(m, k[0]), np.full(m, k[1])])
        return np.concatenate(r)
    def kinds(s, T):
        """kinds the satellite left open: from the 8 m conifer share, else like the neighbours"""
        con = {}
        for t in s.index["tiles"]:
            f = s.ADD + "c8/%d_%d.bin" % (t["ix"], t["iz"])
            if os.path.exists(f): con[t["ix"], t["iz"]] = np.frombuffer(gzip.open(f).read(), np.uint8).reshape(65, 65)
        kn = T[:, 4] > 0; kt = cKDTree(T[kn, :2]) if kn.any() else None
        for n in np.where(~kn)[0]:
            x, z = T[n, :2]; g = con.get((T[n, 6], T[n, 7])); v = g[int(round((z - T[n, 7] * 512) / 8)), int(round((x - T[n, 6] * 512) / 8))] if g is not None else 255
            if v < 101 or kt is None: T[n, 4] = 1 if 50 < v < 101 else 2; continue
            d, i = kt.query([x, z], k=5, distance_upper_bound=30); q = T[kn, 4][i[np.isfinite(d)]]; T[n, 4] = 1 if (q == 1).sum() > (q == 2).sum() else 2
        return T
    def photo_kinds(s, T, notes, C, way_back=None):
        """what the notes from the photos say about trees. way_back: the way out only, for a ride that comes back along the same road"""
        nrm = normals(C); tn = cKDTree(C); to = cKDTree(C[:way_back]) if way_back else tn; changed = 0
        for n in notes["notes"]:
            if "tree" not in n["type"] and n["type"] not in ("forest", "house", "houses", "farm", "woods", "woodlot", "hedge") or "from" not in n: continue
            t = n["detail"].lower(); a, b = s.geo.xz(*np.array([n["from"], n.get("to") or n["from"]], float).T)
            if tn.query([a, b])[0].max() > 40: continue
            w = np.linspace(0, 1, max(2, int(hyp(b - a) / 15)))[:, None]; d, _ = cKDTree(a + (b - a) * w).query(T[:, :2]); near = np.where(d < 45)[0]
            if not len(near): continue
            j = to.query(T[near, :2])[1]; side = ((T[near, :2] - C[j]) * nrm[j]).sum(1) * (-1 if way_back and n["km"] * 1000 > notes["length_km"] * 500 else 1); want = {"L": -1, "R": 1}.get(n["side"], 0)
            if want: near = near[side * want > 0]
            if not len(near): continue
            pick = []; m = re.search(r"\b(single|lone|big|tall|round)\b[^,;]{0,24}?(" + CON + "|" + BRO + ")", t)
            if m: pick = [(near[np.argmax(T[near, 2])], 1 if re.search(CON, m.group(2)) else 2)]
            elif re.search(CON, t) and not re.search(BRO, t): pick = [(i, 1) for i in near if T[i, 2] > 4]
            elif re.search(BRO, t) and not re.search(CON, t): pick = [(i, 2) for i in near]
            for i, k in pick: changed += T[i, 4] != k; T[i, 4] = k
        return T, changed
    # ---- water: lakes at their level, sloping rivers as level pieces; nothing that would lie on the road
    def water(s, C, W, deck):
        lev = {w["index_in_water"]: w["pieces"] for w in J(s.ADD + "water_levels.json")["water"]} if os.path.exists(s.ADD + "water_levels.json") else {}; wat = []
        for n, w in enumerate(s.index["water"]):
            if len(w["outline"]) < 3: continue
            if w["height"] is not None: wat.append({"height": w["height"], "outline": w["outline"], "holes": w.get("holes") or []})
            elif n in lev: wat += [{"height": p["level"], "outline": p["outline"], "holes": p.get("holes") or []} for p in lev[n] if len(p["outline"]) > 2]
            else: wat.append({"height": None, "outline": w["outline"], "holes": w.get("holes") or []})
        dry = cKDTree(C[~deck]); dn = np.where(~deck)[0]; D = C[~deck][::4]
        def onroad(w):
            d, j = dry.query(dens(w["outline"] + w["outline"][:1], 3)); o = np.array(w["outline"])[:, :2]; lo, hi = o.min(0), o.max(0)
            big = cv2.contourArea(o.astype(np.float32)) > 2e5   # a road along the shore of a lake does not lie in it
            return not big and (d < W[dn[j]] + 1.5).sum() > 2 or any(poly_has(o, p) for p in D[(D >= lo).all(1) & (D <= hi).all(1)])
        r = [w for w in wat if not onroad(w)]; print("water: %d pieces, %d left out because they lie on the road" % (len(r), len(wat) - len(r))); return r
    def write(s, path, T, water, build=(), crops=False):
        blobs, LL = [], []
        def add(raw): blobs.append(raw); return len(raw)
        for t in s.index["tiles"]:
            k = (t["ix"], t["iz"]); e = {"x": k[0], "z": k[1]} | ({"b": s.base} if s.base else {})
            for g in ("g8", "g2", "g1"):
                if g in t["files"]: e[g] = add(open(s.B + "%s/%d_%d.bin" % (g, *k), "rb").read())
            a = T[(T[:, 6] == k[0]) & (T[:, 7] == k[1])]
            if len(a): e["t"] = add(gz(struct.pack("<I", len(a)) + np.round((a[:, 0] - k[0] * 512) * 10).astype("<u2").tobytes() + np.round((a[:, 1] - k[1] * 512) * 10).astype("<u2").tobytes() + b"".join(np.round(a[:, 2 + n] * q).astype(np.uint8).tobytes() for n, q in enumerate((4, 10, 1, 1)))))
            m = np.zeros((512, 512), np.uint8)   # wet ground, as 4 m cells
            for w in water: cv2.fillPoly(m, [np.round(np.array(o)[:, :2] - [k[0] * 512, k[1] * 512]).astype(np.int32) for o in [w["outline"]] + w["holes"]], 1)
            m = m[2::4, 2::4]
            if m.any(): e["w"] = add(gz(np.packbits(m.ravel(), bitorder="little").tobytes()))
            LL.append(e)
        far = {f: {k: s.index["far"][f][k] for k in ("x0", "z0", "step", "cols", "rows")} | {"n": add(open(s.B + f + ".bin", "rb").read())} | ({"c": add(open(s.ADD + "far120_cover.bin", "rb").read())} if f == "far120" else {}) for f in ("far40", "far120")}
        H = {"tiles": LL, "far": far, "water": [[w["height"], w["outline"], w["holes"]] for w in water], "build": list(build)}
        if crops:
            fl = J(s.ADD + "fields.json")["fields"]; al = np.concatenate([np.array(x["outline"]) for x in fl]); x0, z0 = np.floor(al.min(0) / 16) * 16; w_, h_ = (np.ceil((al.max(0) - [x0, z0]) / 16) + 1).astype(int); g = np.zeros((h_, w_), np.uint8)
            for x in fl: m = np.zeros_like(g); cv2.fillPoly(m, [np.round((np.array(o) - [x0, z0]) / 16).astype(np.int32) for o in [x["outline"]] + (x.get("holes") or [])], 1); g[m > 0] = {147: 1, 158: 2, 146: 3, 145: 3, 134: 3, 122: 4}.get(x["code"], 5)
            H["crop"] = {"x0": float(x0), "z0": float(z0), "w": int(g.shape[1]), "h": int(g.shape[0]), "n": add(gz(g.tobytes()))}
        head = gz(json.dumps(H, separators=(",", ":")).encode()); open(path, "wb").write(b"SCN1" + struct.pack("<I", len(head)) + head + b"".join(blobs))
