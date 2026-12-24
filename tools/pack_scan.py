#!/usr/bin/env python3
"""Turns one ride of laser-scan data (format version 1) into the files the 3D page loads.
Usage: tools/pack_scan.py <scan folder> <old ride .json> <old map .json> <notes .json>  ->  android/assets/world/<ride>.json, -map.json, -scan.bin
<ride>-scan.bin: 'SCN1', length of the list (uint32), the list (gzipped JSON), then the scan's own gzipped tiles one after another."""
import gzip, json, math, os, re, struct, sys
import numpy as np
from scipy.spatial import cKDTree

B, OLD, OLDMAP, NOTES = sys.argv[1:5]
B = B.rstrip("/") + "/"
OUT = os.path.dirname(os.path.abspath(__file__)) + "/../android/assets/world/"
J = lambda p: json.load(open(p, encoding="utf-8"))
I, course, extra, old, omap, notes = J(B + "index.json"), J(B + "course.json"), J(B + "extras.json"), J(OLD), J(OLDMAP), J(NOTES)
ride = I["ride"]; P = np.array(course["points"], float); D = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]
E0, N0 = I["origin"]["E0"], I["origin"]["N0"]

# ---- lat/lon to the scan's metres (WGS 84 -> NAD83(CSRS), then UTM 18N), as index.json says
def ecef(la, lo, h, a, f):
    e = f * (2 - f); n = a / math.sqrt(1 - e * math.sin(la) ** 2)
    return np.array([(n + h) * math.cos(la) * math.cos(lo), (n + h) * math.cos(la) * math.sin(lo), (n * (1 - e) + h) * math.sin(la)])
def geo(X, a, f):
    e = f * (2 - f); p = math.hypot(X[0], X[1]); la = math.atan2(X[2], p * (1 - e))
    for _ in range(8): n = a / math.sqrt(1 - e * math.sin(la) ** 2); h = p / math.cos(la) - n; la = math.atan2(X[2], p * (1 - e * n / (n + h)))
    return la, math.atan2(X[1], X[0])
def utm(la, lo, a=6378137., f=1 / 298.257222101):
    n = f / (2 - f); K = a / (1 + n) * (1 + n ** 2 / 4 + n ** 4 / 64); al = [n / 2 - 2 * n ** 2 / 3 + 5 * n ** 3 / 16, 13 * n ** 2 / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240]
    s = 2 * math.sqrt(n) / (1 + n); t = math.sinh(math.atanh(math.sin(la)) - s * math.atanh(s * math.sin(la))); d = lo - math.radians(-75); x = math.atan2(t, math.cos(d)); y = math.atanh(math.sin(d) / math.sqrt(1 + t * t))
    return 500000 + .9996 * K * (y + sum(al[j] * math.cos(2 * (j + 1) * x) * math.sinh(2 * (j + 1) * y) for j in range(3))), .9996 * K * (x + sum(al[j] * math.sin(2 * (j + 1) * x) * math.cosh(2 * (j + 1) * y) for j in range(3)))
_t = np.array([-.991, 1.9072, .5129]); _x, _y, _z = [math.radians(v / 3600) for v in (-.0257899075194932, -.0096500989602704, -.0116599432323421)]; _m = np.array([[1, _z, -_y], [-_z, 1, _x], [_y, -_x, 1]])
def conv(lat, lon):
    la, lo = geo(np.linalg.solve(_m, ecef(math.radians(lat), math.radians(lon), 0, 6378137., 1 / 298.257223563) - _t), 6378137., 1 / 298.257222101); e, n = utm(la, lo); return e - E0, -(n - N0)
off = max(math.hypot(conv(*c["lat_lon"])[0] - c["x"], conv(*c["lat_lon"])[1] - c["z"]) for c in I["check_points"])
print("check points within %.3f m" % off); assert off < .3

# ---- the older map is in metres on a slightly different plane: line its roads up with the scanned course
dense = np.concatenate([a + (b - a) * np.linspace(0, 1, 5, endpoint=False)[:, None] for a, b in zip(P[:, :2], P[1:, :2])]); tree = cKDTree(dense)
one = lambda p: np.c_[p, np.ones(len(p))]
def fit(pts, A, rounds, share):
    for _ in range(rounds):
        d, i = tree.query(one(pts) @ A.T); k = d < np.percentile(d, share); X, *_ = np.linalg.lstsq(one(pts[k]), dense[i[k]], rcond=None); A = X.T
    return A, np.percentile(d[k], [50, 95])
A = np.array([[1, 0, P[0, 0]], [0, 1, P[0, 1]]]); A, _ = fit(np.array(old["pts"])[:, :2], A, 60, 85)
rd = []
for w, dirt, name, p in omap["roads"]:
    p = np.array(p).reshape(-1, 2)
    if w >= 6:
        for a, b in zip(p, p[1:]): rd += [a + (b - a) * t for t in np.linspace(0, 1, max(2, int(np.hypot(*(b - a)) / 4)))]
rd = np.array(rd); d, _ = tree.query(one(rd) @ A.T); A, e = fit(rd[d < 6], A, 30, 95)
print("old map lines up within %.2f m (typical), %.2f m (95%%)" % tuple(e))
def flat(p, nd=1): q = one(np.array(p, float).reshape(-1, 2)) @ A.T; return [round(float(v), nd) for v in q.ravel()]
def pairs(l): return [[round(float(v), 2) for v in q] for q in one(np.array(l, float)) @ A.T]

oldP = one(np.array(old["pts"])[:, :2]) @ A.T; oldD = np.r_[0, np.cumsum(np.hypot(*np.diff(oldP, axis=0).T))]; Ptree = cKDTree(P[:, :2])
def along(x, z, guess, slack=1200):
    """metres along the course nearest to a point, on the leg being ridden"""
    k = np.abs(D - guess) < slack; i = np.where(k)[0]; q = i[np.argmin(np.hypot(P[i, 0] - x, P[i, 1] - z))]; return float(D[q])
def newd(d):
    d = min(d, oldD[-1]); return round(along(np.interp(d, oldD, oldP[:, 0]), np.interp(d, oldD, oldP[:, 1]), d * D[-1] / oldD[-1]))

# ---- ride file
R = {"name": old["name"], "theme": old["theme"], "flat": False, "scan": ride + "-scan.bin", "pts": [[round(v, 2) for v in p] for p in P.tolist()]}
R["names"] = [[newd(a) if a else 0, newd(b), t] for a, b, t in old["names"]]; R["names"][-1][1] = round(D[-1]) + 5
v = np.array(old["looks"][-1][1:3]) @ A[:, :2].T; v /= np.hypot(*v)
R["looks"] = []
for l in old["looks"]:
    q = pairs([[l[3], l[4]]])[0]; v = np.array(l[1:3]) @ A[:, :2].T; v /= np.hypot(*v); R["looks"].append([newd(l[0]), round(float(v[0]), 3), round(float(v[1]), 3), *q, l[5]] + l[6:])
s = old["site"]; S = dict(s)
for k in ("paved", "wall", "island"): S[k] = pairs(s[k])
for k in ("sign", "noentry", "bin"): S[k] = pairs([s[k][:2]])[0] + [s[k][2]]
S["lane"] = [newd(d) for d in s["lane"]]; R["site"] = S
R["picnic"] = [pairs([p[:2]])[0] + p[2:] for p in old.get("picnic", [])]

# ---- map file: side roads, parking and small things; ground, water, trees and buildings now come from the scan
M = {k: v for k, v in omap.items()}
c = np.array(flat([omap["box"][0], omap["box"][2], omap["box"][1], omap["box"][3]])); M["box"] = [c[0], c[2], c[1], c[3]]
M["roads"] = [[w, dirt, n, flat(p)] for w, dirt, n, p in omap["roads"]]; M["water"] = []; M["build"] = []
M["areas"] = [[a[0], [flat(r) for r in a[1]]] for a in omap["areas"] if a[0] == "parking"]
M["nodes"] = [[n[0], *flat(n[1:3]), *n[3:]] for n in omap["nodes"] if n[0] in ("stop", "info", "bench", "tower")]
M["names"] = [[newd(a) if a else 0, newd(b), t] for a, b, t in omap["names"]]; M["names"][-1][1] = round(D[-1]) + 5
M["turns"] = [[newd(d), t] for d, t in omap["turns"]]
M["credit"] = "Ground, trees and buildings: contains information licensed under the Open Government Licence - Canada (Natural Resources Canada; Agriculture and Agri-Food Canada). Tree kinds: contains modified Copernicus Sentinel data 2024-2025. Roadside details noted from photos by Mapillary contributors, CC BY-SA 4.0."

# ---- what the photos show beside the road (signs, guardrails, huts), placed by lat/lon and leg
props = J(os.path.dirname(os.path.abspath(__file__)) + "/%s_props.json" % ride); byk = {}
for n in notes["notes"]:
    if "from" in n: byk.setdefault(round(n["km"], 2), n)
nk = np.array(sorted(byk)); nd = []
for k in nk: x, z = conv(*byk[k]["from"]); nd.append(along(x, z, k * 1000 * D[-1] / (notes["length_km"] * 1000), 700))
at = lambda km: float(np.interp(km, nk, nd))
half = D[-1] / 2; out = np.where(D < half * 1.0)[0]
rails = []
for a, b, side, look in props["rails"]:
    a, b = at(a), at(b)
    for sd in ([1, -1] if side == "both" else [1 if side == "R" else -1]): rails.append([round(a), round(b), sd, look])
R["props"] = {"rails": rails, "signs": [[round(at(k)), 1 if sd == "R" else -1, t, *r] for k, sd, t, *r in props["signs"]], "edge": [[round(at(a)), round(at(b))] for a, b in props["edge"]], "bare": [[round(at(a)), round(at(b))] for a, b in props["bare"]],
    "huts": [[*[round(v, 1) for v in (lambda q, b: (q[0] + math.sin(math.radians(b)) * m, q[1] - math.cos(math.radians(b)) * m))(conv(*ll), brg)], kind, turn] for ll, brg, m, kind, turn in props["huts"]],
    "walls": [[w["kind"], w["line"]] for w in extra["walls"]]}

# ---- trees: kinds the satellite could not tell, and what the photo notes say
TX = []; tiles = {}
for t in I["tiles"]:
    if "t" not in t["files"]: continue
    k = (t["ix"], t["iz"]); raw = gzip.open(B + "t/%d_%d.bin" % k).read(); m = struct.unpack("<I", raw[:4])[0]; q = np.frombuffer(raw[4:4 + 4 * m], "<u2"); o = np.frombuffer(raw[4 + 4 * m:], np.uint8).reshape(4, m)
    TX.append(np.c_[q[:m] * .1 + k[0] * 512, q[m:] * .1 + k[1] * 512, o[0] * .25, o[1] * .1, o[2], o[3], np.full(m, k[0]), np.full(m, k[1])])
T = np.concatenate(TX); n0 = len(T); kd, _ = tree.query(T[:, :2]); T = T[(kd > 4.5) & ~((kd < 9) & (T[:, 3] < .7))]; print("trees", n0, "->", len(T), "kinds", np.bincount(T[:, 4].astype(int)))
known = T[:, 4] > 0; kt = cKDTree(T[known, :2]); dd, ii = kt.query(T[~known, :2], k=7, distance_upper_bound=40); kk = np.r_[T[known, 4], 0][ii]; con = (kk == 1).sum(1); bro = (kk == 2).sum(1); T[~known, 4] = np.where(con > bro, 1, 2)
nr = np.array([[-(P[min(i + 1, len(P) - 1), 1] - P[max(i - 1, 0), 1]), P[min(i + 1, len(P) - 1), 0] - P[max(i - 1, 0), 0]] for i in range(len(P))]); nr /= np.hypot(*nr.T)[:, None]
CON, BRO = r"pine|spruce|hemlock|cedar|conifer|tamarack", r"birch|maple|oak|poplar|aspen|beech|hardwood|broadleaf"; changed = 0
for n in notes["notes"]:
    if n["type"] not in ("trees", "tree", "forest", "junction", "rock", "bank") or "from" not in n: continue
    t = n["detail"].lower(); a = at(n["km"]) - 25; b = at(n.get("km_to", n["km"])) + 25; idx = np.where((D >= a) & (D <= b))[0]; ct = cKDTree(P[idx, :2]); d, j = ct.query(T[:, :2]); near = np.where(d < 26)[0]
    side = ((T[near, 0] - P[idx[j[near]], 0]) * nr[idx[j[near]], 0] + (T[near, 1] - P[idx[j[near]], 1]) * nr[idx[j[near]], 1]); want = {"L": -1, "R": 1}.get(n["side"], 0)
    near = near[(side * want > 0) if want else np.ones(len(near), bool)]
    if not len(near): continue
    pick = []
    if re.search(r"\b(single|lone|big|tall)\b[^,;]{0,24}(" + CON + ")", t): pick = [(near[np.argmax(T[near, 2])], 1)]
    elif re.search(CON, t) and not re.search(BRO, t) and n["type"] in ("trees", "forest"): pick = [(i, 1) for i in near if T[i, 2] > 5]
    elif re.search(BRO, t) and not re.search(CON, t) and n["type"] in ("trees", "forest") or "no conifers" in t: pick = [(i, 2) for i in near]
    for i, k in pick: changed += T[i, 4] != k; T[i, 4] = k
print("tree kinds settled:", np.bincount(T[:, 4].astype(int)), "changed by photo notes:", changed)
blobs, L = [], []

# ---- how the road leans to the side, from the 1 m ground 2.7 m either side of the centre
G1 = {}
def g1(k):
    if k not in G1:
        f = B + "g1/%d_%d.bin" % k; G1[k] = None
        if os.path.exists(f):
            r = np.frombuffer(gzip.open(f).read(), np.uint8); n = 513 * 513; d = (r[:n].astype(np.uint16) | r[n:2 * n].astype(np.uint16) << 8).reshape(513, 513); G1[k] = np.cumsum(np.cumsum(d, 0, dtype=np.uint16), 1, dtype=np.uint16).astype(np.int16) * .05
    return G1[k]
def ground(x, z):
    k = (math.floor(x / 512), math.floor(z / 512)); h = g1(k)
    if h is None: return None
    u, v = x - k[0] * 512, z - k[1] * 512; c, r = int(u), int(v); a, b = u - c, v - r; return (h[r, c] * (1 - a) + h[r, c + 1] * a) * (1 - b) + (h[r + 1, c] * (1 - a) + h[r + 1, c + 1] * a) * b
bank = []
for i in range(len(P)):
    l, r = (ground(P[i, 0] + nr[i, 0] * s, P[i, 1] + nr[i, 1] * s) for s in (-2.7, 2.7)); bank.append(0 if l is None or r is None else max(-.1, min(.1, (r - l) / 5.4)))
bank = np.convolve(np.pad(bank, 3, "edge"), np.array([1, 2, 3, 4, 3, 2, 1]) / 16, "valid"); R["bank"] = [round(float(v) * 1000) for v in bank]; print("side lean: typical %.1f%%, most %.1f%%" % (np.median(abs(bank)) * 100, abs(bank).max() * 100))
def add(raw): blobs.append(raw); return len(raw)
gz = lambda b: gzip.compress(b, 9, mtime=0)

# ---- lakes and ponds as 4 m cells, so the ground can dip under the water
wat = [w for w in I["water"] if len(w["outline"]) > 2]
import cv2
def wet(ix, iz):
    g = np.zeros((128 * 4, 128 * 4), np.uint8)
    for w in wat:
        o = np.array(w["outline"]); lo, hi = o.min(0), o.max(0)
        if hi[0] < ix * 512 or lo[0] > ix * 512 + 512 or hi[1] < iz * 512 or lo[1] > iz * 512 + 512: continue
        cv2.fillPoly(g, [np.round(np.array(r) - [ix * 512, iz * 512]).astype(np.int32) for r in [w["outline"]] + (w.get("holes") or [])], 1)
    return g[2::4, 2::4]
for t in I["tiles"]:
    k = (t["ix"], t["iz"]); e = {"x": k[0], "z": k[1]}
    for g in ("g8", "g2", "g1"):
        if g in t["files"]: e[g] = add(open(B + "%s/%d_%d.bin" % (g, *k), "rb").read())
    q = T[(T[:, 6] == k[0]) & (T[:, 7] == k[1])]
    if len(q): e["t"] = add(gz(struct.pack("<I", len(q)) + np.round((q[:, 0] - k[0] * 512) * 10).astype("<u2").tobytes() + np.round((q[:, 1] - k[1] * 512) * 10).astype("<u2").tobytes() + b"".join(np.round(q[:, 2 + i] * s).astype(np.uint8).tobytes() for i, s in enumerate((4, 10, 1, 1)))))
    w = wet(*k)
    if w.any(): e["w"] = add(gz(np.packbits(w.ravel(), bitorder="little").tobytes()))
    L.append(e)
far = {}
for f in ("far40", "far120"): far[f] = {k: I["far"][f][k] for k in ("x0", "z0", "step", "cols", "rows")} | {"n": add(open(B + f + ".bin", "rb").read())}
# the far hills come without a cover code: very flat, wide and low is the river; slopes are the wooded hills; the rest is farmland
from scipy import ndimage as nd
f = I["far"]["far120"]; h, w = f["rows"], f["cols"]; r = np.frombuffer(gzip.open(B + "far120.bin").read(), np.uint8); n = h * w; d = (r[:n].astype(np.uint16) | r[n:2 * n].astype(np.uint16) << 8).reshape(h, w); H = np.cumsum(np.cumsum(d, 0, dtype=np.uint16), 1, dtype=np.uint16).astype(np.int16) * .25
lab, k = nd.label((nd.maximum_filter(H, 3) - nd.minimum_filter(H, 3)) <= .25); size = np.r_[0, nd.sum(np.ones_like(H), lab, range(1, k + 1))]; riv = (size[lab] >= 25) & (H > 30); riv = nd.binary_dilation(riv, iterations=1)
gy, gx = np.gradient(nd.gaussian_filter(H, 1), 120); cov = np.where(riv, 3, np.where(np.hypot(gx, gy) > .045, 1, 2)).astype(np.uint8); far["far120"]["c"] = add(gz(cov.tobytes()))
b = [x for f in sorted(os.listdir(B + "b")) for x in J(B + "b/" + f)]
b = [{k: x[k] for k in ("id", "outline", "base", "eave", "ridge", "roof", "ridge_line", "use")} for x in b]
head = gz(json.dumps({"tiles": L, "far": far, "water": [[w["height"], w["outline"], w.get("holes") or []] for w in wat], "build": b}, separators=(",", ":")).encode())
open(OUT + ride + "-scan.bin", "wb").write(b"SCN1" + struct.pack("<I", len(head)) + head + b"".join(blobs))
json.dump(R, open(OUT + ride + ".json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); json.dump(M, open(OUT + ride + "-map.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
for f in ("-scan.bin", ".json", "-map.json"): print(ride + f, os.path.getsize(OUT + ride + f) // 1024, "KB")
