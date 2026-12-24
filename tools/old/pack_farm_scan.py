#!/usr/bin/env python3
"""Moves an open-road ride (Frank Kenny Road) onto its laser scan: the course, everything placed along it, and the scan's own ground, trees and buildings.
Usage: tools/pack_farm_scan.py <scan folder> <additions folder> <old ride .json> <old map .json> <notes .json>  ->  android/assets/world/<ride>.json, -map.json, -scan.bin (see pack_scan.py for the file's layout)"""
import gzip, json, math, os, re, struct, sys
import cv2
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)) + "/"; OUT = HERE + "../android/assets/world/"
B, ADD, OLD, OLDMAP, NOTES = [a.rstrip("/") + ("/" if i < 2 else "") for i, a in enumerate(sys.argv[1:6])]
J = lambda p: json.load(open(p, encoding="utf-8"))
I, course, extra, sides, edges, old, omap, notes = J(B + "index.json"), J(B + "course.json"), J(B + "extras.json"), J(ADD + "sides.json"), J(ADD + "edges.json"), J(OLD), J(OLDMAP), J(NOTES)
ride = I["ride"]; E0, N0 = I["origin"]["E0"], I["origin"]["N0"]; hyp = lambda v: np.hypot(v[..., 0], v[..., 1]); arc = lambda p: np.r_[0, np.cumsum(hyp(np.diff(np.asarray(p)[:, :2], axis=0)))]
src = open(HERE + "pack_scan.py", encoding="utf-8").read(); exec(src[src.index("def ecef("):src.index("off = max(math")])   # lat/lon -> the scan's metres
def dens(l, st=2):
    l = np.array(l, float); r = []
    for a, b in zip(l, l[1:]): n = max(1, int(hyp(b - a) / st)); r += [a + (b - a) * k / n for k in range(n)]
    return np.array(r + [l[-1]])
gz = lambda b: gzip.compress(b, 9, mtime=0)

# ---- ground heights
GR = {}
def tile(g, k, n):
    if (g, k) not in GR:
        f = B + "%s/%d_%d.bin" % (g, *k); GR[g, k] = None
        if os.path.exists(f):
            r = np.frombuffer(gzip.open(f).read(), np.uint8); q = n * n; d = (r[:q].astype(np.uint16) | r[q:2 * q].astype(np.uint16) << 8).reshape(n, n)
            GR[g, k] = np.cumsum(np.cumsum(d, 0, dtype=np.uint16), 1, dtype=np.uint16).astype(np.int16) * .05, np.unpackbits(r[2 * q:2 * q + (q + 7) // 8], bitorder="little")[:q].reshape(n, n)
    return GR[g, k]
def ground(x, z):
    k = (math.floor(x / 512), math.floor(z / 512))
    for g, n, s in (("g1", 513, 1), ("g2", 257, 2), ("g8", 65, 8)):
        t = tile(g, k, n)
        if t is None: continue
        u, v = (x - k[0] * 512) / s, (z - k[1] * 512) / s; c, r = min(int(u), n - 2), min(int(v), n - 2)
        if t[1][r:r + 2, c:c + 2].any(): continue
        a, b = u - c, v - r; h = t[0]; return (h[r, c] * (1 - a) + h[r, c + 1] * a) * (1 - b) + (h[r + 1, c] * (1 - a) + h[r + 1, c + 1] * a) * b
    raise ValueError("no ground at %s" % ((x, z),))

# ---- the older ride lies on a Mercator plane about its own start: find that start, by laying its course over the scanned one
P = np.array(course["points"], float); PD = arc(P); half = int(np.argmax(hyp(P[:, :2] - P[0, :2]))); fine = dens(P[:, :2], 1); tq = cKDTree(fine)
W0 = 2 * math.pi * 6378137 * math.cos(math.radians(45.406)); la, lo = 45.4719402, -75.4399728
def back(x, z): y = math.asinh(math.tan(math.radians(la))) / math.pi / 2 - z / W0; return math.degrees(math.atan(math.sinh(y * 2 * math.pi))), lo + x / W0 * 360
gx, gz_ = np.meshgrid(np.linspace(-800, 8000, 6), np.linspace(-900, 15300, 9)); G = np.c_[gx.ravel(), gz_.ravel()]
F = lambda q: np.c_[np.ones(len(q)), q[:, 0] / 1e4, q[:, 1] / 1e4, (q[:, 0] / 1e4) ** 2, q[:, 0] * q[:, 1] / 1e8, (q[:, 1] / 1e4) ** 2, (q[:, 1] / 1e4) ** 3]
X, *_ = np.linalg.lstsq(F(G), np.array([conv(*back(*g)) for g in G]), rcond=None); op = np.array(old["pts"])[:, :2]; q0 = F(op) @ X
f = lambda s: np.minimum(tq.query(q0 + s)[0], 6); r = min((least_squares(f, [a, b]) for a in (-12, -4, 4) for b in (-10, 0, 10)), key=lambda r: r.cost); X[0] += r.x
q = F(op) @ X; od = arc(op); d, i = tq.query(q); print("old course over scanned course: %.2f m typical; %d%% within 3 m" % (np.median(d), 100 * (d < 3).mean()))
# snap to the scanned centre line where they run together; the U-turn at Rockdale Road and the roundabout keep their own shape
# (and so do the turning lanes at Colonial Road, where the scanned course follows the map's slip lanes): there the sideways shift is carried across from both ends
free = (od > old["turn"][0] - 12) & (od < old["turn"][1] + 12) | (od > old["ring"][0] - 1) & (od < old["ring"][1] + 1); o1 = np.where(od <= old["turn"][0], od, old["back"][0][2] - (od - old["back"][0][0])); free |= (d > 8) | (o1 > 5880) & (o1 < 6330)
off = fine[i] - q; w = np.ones(len(q)); sh = np.c_[[np.interp(od, od[~free], off[~free, k]) for k in (0, 1)]].T; g = np.exp(-(np.arange(-6, 7) / 3) ** 2 / 2); g /= g.sum(); sh = np.c_[[np.convolve(np.pad(sh[:, k], 6, "edge"), g, "valid") for k in (0, 1)]].T; new = q + sh
nd = arc(new); T = lambda v: float(np.interp(v, od, nd)); L = nd[-1]; print("length %.0f -> %.0f m" % (od[-1], L))
kd = np.arange(0, L, 5); C = np.c_[np.interp(kd, nd, new[:, 0]), np.interp(kd, nd, new[:, 1])]; tnew = cKDTree(C)
# heights: the scan's own course where it has one (it knows the bridge decks), else the ground
d, i = cKDTree(P[:, :2]).query(C); back_leg = kd > L / 2; H, lean, deck = [], [], []
br = np.zeros(len(P), bool)
for b in course["bridges"]: br[b["from_point"]:b["to_point"] + 1] = True
for n, (x, z) in enumerate(C):
    on = d[n] < 6; cand = np.arange(half, len(P)) if back_leg[n] else np.arange(half); k = cand[np.argmin(hyp(P[cand, :2] - C[n]))]
    H.append(P[k, 2] if on and br[max(0, k - 5):k + 6].any() else ground(x, z)); lean.append((edges["lean"][k] or 0) if on else 0); deck.append(bool(on and br[k]))
lean = np.convolve(np.pad(lean, 3, "edge"), np.array([1, 2, 3, 4, 3, 2, 1]) / 16, "valid")

# ---- places along the way: metres on the old course -> metres on the new one, pinned at every crossing the map names
Lp = {}
for l in sides["lines"]:
    if l["name"] and "Frank Kenny" not in l["name"]: Lp.setdefault(l["name"].lower(), []).append(dens(l["line"], 1))
tn = int(np.argmin(abs(kd - T(old["turn"][0])))); tout = cKDTree(C[:tn]); pins = [(-950, T(0) - 950), (0, 0)]
for a, name in omap["turns"]:
    if a > old["turn"][0]: break
    best = None
    for k, v in Lp.items():
        if k[:7] != name.lower()[:7]: continue
        for l in v:
            e, j = tout.query(l); m = int(np.argmin(e))
            if e[m] < 14 and abs(kd[j[m]] - T(a)) < 45: best = min(best or (99, 0), (e[m], kd[j[m]]))
    if best: pins.append((a, best[1])); print("  %-28s %6.0f -> %6.0f (%+.0f)" % (name, a, best[1], best[1] - T(a)))
pins += [(old["turn"][0], T(old["turn"][0])), (old["turn"][0] + 400, T(old["turn"][0]) + 400)]; pa, pb = np.array(pins).T
W = lambda v: round(float(np.interp(v, pa, pb) if v > -950 else v), 1)
def Wany(v):   # places given for either leg
    if v <= old["turn"][0]: return W(v)
    b = old["back"][0]; return round(T(b[0]) + T(b[2]) - W(b[2] - (v - b[0])), 1) if v < b[1] else round(T(v), 1)
two = lambda t: [t[0], W(t[1]), W(t[2])] + t[3:]; onep = lambda t: [t[0], W(t[1])] + t[2:]
scene = omap["scene"]; S = {"items": [two(t) if t[0] in ("fence", "lot", "seeds", "dash", "hatch", "cliff", "barrier") else onep(t) for t in scene["items"]], "trees": [], "crops": [[W(c[0]), W(c[1])] + c[2:] for c in scene["crops"]], "mown": [[W(c[0]), W(c[1]), c[2]] for c in scene["mown"]]}

R = {"name": old["name"], "theme": old["theme"], "flat": False, "scan": ride + "-scan.bin", "pts": [[round(float(x), 2), round(float(z), 2), round(float(h), 2)] for (x, z), h in zip(C, H)], "bank": [round(float(v) * 1000) for v in lean]}
tt = [round(T(v), 1) for v in old["turn"]]; b0 = old["back"][0]; R["turn"] = tt; R["back"] = [[tt[1], round(T(b0[1]), 1), tt[0]]]; R["ring"] = [round(T(v), 1) for v in old["ring"]]; R["fine"] = [[round(T(a), 1), round(T(b), 1), k] for a, b, k in old["fine"]]; R["turns"] = [[round(T(a), 1), round(T(b), 1)] for a, b in old["turns"]]
R["signs"] = []; ro = old["road"]; R["road"] = {"edge": [[W(a), W(b), k] for a, b, k in ro["edge"]], "centre": [[W(a), W(b), k] for a, b, k in ro["centre"]], "gaps": [[W(a), W(b), s] for a, b, s in ro["gaps"]]}
for k in set(old) - set(R): R[k] = old[k]
dk = np.where(deck)[0]; spans = np.split(dk, np.where(np.diff(dk) > 1)[0] + 1) if len(dk) else []; R["props"] = {"signs": [[W(9122) - 60, 1, "name", "Bear Brook"], [Wany(25437) - 60, 1, "name", "Bear Brook"]], "brooks": [], "decks": [[int(s[0]) * 5, int(s[-1]) * 5] for s in spans]}

# ---- hydro poles where the scan saw them; the photos say which side carries the line, and gaps are filled at the same spacing
nrm = np.gradient(C, axis=0); nrm = np.c_[-nrm[:, 1], nrm[:, 0]] / hyp(nrm)[:, None]; sm = np.array(extra["small_things_in_rows"]); e, j = tout.query(sm[:, :2]); o = ((sm[:, :2] - C[j]) * nrm[j]).sum(1); seen = sorted((float(kd[a]), float(b)) for a, b, c in zip(j, o, e) if 9 < c < 20)
poles = []
for a, b, s in [[W(p[0]), W(p[1]), p[2]] for p in omap["poles"] if p[1] < old["turn"][1]]:
    here = [q for q in seen if a - 20 <= q[0] <= b + 20 and q[1] * s > 0]; keep = []
    for q in here:
        if not keep or q[0] - keep[-1][0] > 18: keep.append(q)
    off = float(np.median([abs(q[1]) for q in here])) if len(here) > 2 else 14.6; pts = [q[0] for q in keep]; at = [a + 10] + pts + [b - 10]; row = [(p, 1) for p in pts]
    for u, v in zip(at, at[1:]):
        n = int(round((v - u) / 46)); row += [(u + (v - u) * k / n, 0) for k in range(1, n)] if n > 1 else []
    poles.append([[round(p, 1), round(s * next((abs(q[1]) for q in keep if q[0] == p), off), 1)] for p, _ in sorted(row)])
print("poles: %d seen by the scan, %d drawn" % (len(seen), sum(map(len, poles)))); S["poles"] = [p for p in poles if len(p) > 1]

# ---- intersections: same shapes, moved onto the crossing they belong to
def shift(c):
    c = (F(np.array([c], float)) @ X)[0]; x = float(kd[tout.query(c)[1]]); g = min(range(len(pa)), key=lambda k: abs(np.interp(pa[k], od, nd) - x)); t = np.interp(pa[g], od, nd); mv = np.zeros(2)
    if 100 < pa[g] < old["turn"][0] - 100 and abs(t - x) < 60: mv = C[int(np.argmin(abs(kd - pb[g])))] - C[int(np.argmin(abs(kd - t)))]
    return c, mv
rot = np.array([[X[1, 0], X[1, 1]], [X[2, 0], X[2, 1]]]) / 1e4; rot /= math.sqrt(abs(np.linalg.det(rot)))   # row vectors: v @ rot
joins = []
for j in omap["junctions"]:
    c, mv = shift(j["c"]); c = c + mv; ci = np.round(c); dv = c - ci
    rel = lambda a: [int(round(v)) for v in ((np.array(a, float).reshape(-1, 2) @ rot) + dv * 20).ravel()]
    ab = lambda a: (np.array(a, float) - j["c"]) @ rot + c
    n = {"c": [int(ci[0]), int(ci[1])], "road": rel(j["road"]), "edge": rel(j["edge"]), "path": rel(j["path"]), "kerb": j["kerb"], "isl": [[k, rel(a), rel(b)] for k, a, b in j["isl"]], "rim": [rel(a) for a in j["rim"]], "paint": {k: rel(v) for k, v in j["paint"].items()},
         "fill": [int(round(v * 10)) for v in ab(np.array(j["fill"], float).reshape(-1, 2) / 10).ravel()], "items": []}
    turn = math.degrees(math.atan2(rot[1, 0], rot[1, 1]))
    for h, it in j["items"]: p = ab([h[0], h[1]]); n["items"].append([[round(float(p[0]), 1), round(float(p[1]), 1), round(h[2] + turn, 1)], it])
    joins.append(n); print("  junction at %s moved %.1f m" % (n["c"], hyp(mv)))
fills = [np.array(n["fill"], float).reshape(-1, 2) / 10 for n in joins]; inside = lambda p: any(cv2.pointPolygonTest(f.astype(np.float32).reshape(-1, 1, 2), (float(p[0]), float(p[1])), False) >= 0 for f in fills)

# ---- side roads from the map, cut where an intersection shape already draws them
WID = {"secondary": 7, "tertiary": 7, "unclassified": 6, "residential": 6.5, "secondary_link": 5, "motorway": 7.4, "motorway_link": 5, "service": 3.6, "track": 3, "cycleway": 2.6, "path": 1.6, "footway": 1.6, "pedestrian": 2}; roads = []; rail = None
for l in sides["lines"]:
    k = l["kind"]; a = np.array(l["line"], float)
    if k == "railway": continue
    if k not in WID: continue
    pts = dens(a, 4); far = tnew.query(pts)[0]
    if k.startswith("secondary") and "Frank Kenny" in (l["name"] or "") and np.median(far) < 5: continue
    wd = l["width_m"] or max(WID[k], (l["lanes"] or 0) * 3.4 if k in ("secondary", "tertiary", "motorway") else 0); dirt = 1 if l["surface"] and re.search("gravel|unpaved|dirt|ground|compacted|earth", l["surface"]) or k == "track" else 0; run = []
    for p, e in zip(pts, far):
        if inside(p) or e < 5.6:
            if len(run) > 1: roads.append([round(wd, 1), dirt, l["name"] or "", [round(float(v), 1) for q in run for v in q]])
            run = []
        else: run.append(p)
    if len(run) > 1: roads.append([round(wd, 1), dirt, l["name"] or "", [round(float(v), 1) for q in run for v in q]])
rl = [l for l in sides["lines"] if l["kind"] == "railway"]
if rl: a = max(rl, key=lambda l: -tnew.query(dens(l["line"], 3))[0].min() * 1000 + arc(l["line"])[-1]); rail = [round(float(v), 1) for p in a["line"] for v in p]; e, k = tout.query(dens(a["line"], 1)); real = float(kd[k[np.argmin(e)]]); print("  railway crosses at %.0f; the scene has it at %.0f" % (real, W(14236.9)))

# ---- buildings: measured shapes, with the look the photos gave them
unsure = {u["id"]: u for u in J(ADD + "roofs_unsure.json")["roofs"]}; bs = [x for f in sorted(os.listdir(B + "b")) for x in J(B + "b/" + f)]; ctr = np.array([np.mean(b["outline"], 0) for b in bs]); tb = cKDTree(ctr)
mid = lambda p: np.array(p, float).reshape(-1, 2).mean(0); om = F(np.array([mid(b[2]) for b in omap["build"]])) @ X; e, k = tb.query(om); g = e < 16; mv = np.median(ctr[k[g]] - om[g], 0); e, k = tb.query(om + mv); print("  old buildings line up after %s m: %.1f m typical" % (mv.round(1).tolist(), np.median(e[e < 12])))
style = {}; lone = []
for b, dd, kk, p in zip(omap["build"], e, k, om + mv):
    if dd < 7: style[kk] = b
    elif len(b) > 3 and not b[3].get("hide"): lone.append((b, p))
solid = [np.append(C[int(np.argmin(abs(kd - W(t[1]))))] + nrm[int(np.argmin(abs(kd - W(t[1]))))] * t[2], 14 if t[0] == "dome" else 8) for t in scene["items"] if t[0] in ("silo", "dome", "box")]
build = []
for n, b in enumerate(bs):
    o = b["outline"]; c = ctr[n]; area = abs(sum(a[0] * q[1] - q[0] * a[1] for a, q in zip(o, o[1:] + o[:1]))) / 2; u = unsure.get(b["id"]); eave, ridge = (u["guess"]["eave"], u["guess"]["ridge"]) if u else (b["eave"], b["ridge"]); s = style.get(n); y = dict(s[3]) if s and len(s) > 3 else {}
    if b["id"].startswith("s") and any(hyp(c - v[:2]) < v[2] for v in solid) or area < 9 or inside(c) or tnew.query(c)[0] < 9: continue
    y["h"] = round(max(1.9, eave - b["base"]), 1); y["y"] = b["base"]; y["r"] = round(max(0, ridge - eave), 1) if b["roof"] in ("gable", "hip") else 0
    kind = s[0] if s else {"detached": "detached", "terrace": "house", "garage": "garage", "barn": "barn", "stable": "barn", "shed": "shed", "greenhouse": "greenhouse", "school": "commercial", "residential": "apartments"}.get(b["use"], "barn" if area > 230 else "garage" if area < 60 else "yes")
    if b["roof"] == "flat" and area > 90: y["flat"] = 1
    if b["roof"] == "complex": y["r"] = round(min(3.2, max(1.2, ridge - eave)), 1)
    if b["roof"] == "shed": y["r"] = round(min(1.6, ridge - eave), 1)
    build.append([kind, s[1] if s else "", [round(v, 1) for p in o for v in p], y])
for b, p in lone:
    if not inside(p): build.append([b[0], b[1], [round(float(v), 1) for q_ in F(np.array(b[2], float).reshape(-1, 2)) @ X + mv for v in q_], b[3]])
print("  buildings: %d (%d with a look from the photos, %d not in the scan)" % (len(build), len(style), len(lone)))

M = {k: v for k, v in omap.items() if k not in ("dem", "fine")}; allp = lambda p: [round(float(v), 1) for q_ in F(np.array(p, float).reshape(-1, 2)) @ X + mv for v in q_]
c = allp([omap["box"][0], omap["box"][2], omap["box"][1], omap["box"][3]]); M["box"] = [c[0], c[2], c[1], c[3]]; M.update(roads=roads, water=[], build=build, scene=S, junctions=joins, poles=[]); M["areas"] = [[a[0], [allp(p) for p in a[1]]] for a in omap["areas"] if a[0] not in ("water",)]
M["nodes"] = [[n[0], *allp(n[1:3]), *n[3:]] for n in omap["nodes"] if n[0] != "stop" or not inside(allp(n[1:3]))]; M["names"] = [[0, round(L) + 5, omap["names"][0][2]]]; M["turns"] = [[round(Wany(a)), t] for a, t in omap["turns"]]
if rail: M["rail"] = rail
M["credit"] = "Contains information licensed under the Open Government Licence – City of Ottawa. Ground, trees and buildings: contains information licensed under the Open Government Licence - Canada (Natural Resources Canada; Agriculture and Agri-Food Canada). Tree kinds: contains modified Copernicus Sentinel data 2024-2025. Roadside details noted from photos by Mapillary contributors, CC BY-SA 4.0."

# ---- trees
TX = []
for t in I["tiles"]:
    if "t" not in t["files"]: continue
    k = (t["ix"], t["iz"]); raw = gzip.open(B + "t/%d_%d.bin" % k).read(); m = struct.unpack("<I", raw[:4])[0]; a = np.frombuffer(raw[4:4 + 4 * m], "<u2"); o = np.frombuffer(raw[4 + 4 * m:], np.uint8).reshape(4, m); TX.append(np.c_[a[:m] * .1 + k[0] * 512, a[m:] * .1 + k[1] * 512, o[0] * .25, o[1] * .1, o[2], o[3], np.full(m, k[0]), np.full(m, k[1])])
Tr = np.concatenate(TX); n0 = len(Tr); e = tnew.query(Tr[:, :2])[0]; ok = (e > 7.6) & ~((e < 22) & (Tr[:, 3] < .8)); ok &= ~np.array([inside(p) for p in Tr[:, :2]]); Tr = Tr[ok]
con = {}
for t in I["tiles"]:
    f = ADD + "c8/%d_%d.bin" % (t["ix"], t["iz"])
    if os.path.exists(f): con[t["ix"], t["iz"]] = np.frombuffer(gzip.open(f).read(), np.uint8).reshape(65, 65)
kn = Tr[:, 4] > 0; kt = cKDTree(Tr[kn, :2])
for n in np.where(~kn)[0]:
    x, z = Tr[n, :2]; g = con.get((Tr[n, 6], Tr[n, 7])); v = g[int(round((z - Tr[n, 7] * 512) / 8)), int(round((x - Tr[n, 6] * 512) / 8))] if g is not None else 255
    if v < 101: Tr[n, 4] = 1 if v > 50 else 2; continue
    dd, ii = kt.query([x, z], k=5, distance_upper_bound=30); near = Tr[kn, 4][ii[np.isfinite(dd)]]; Tr[n, 4] = 1 if (near == 1).sum() > (near == 2).sum() else 2
CON, BRO = r"pine|spruce|hemlock|cedar|conifer|tamarack", r"birch|maple|oak|poplar|aspen|beech|hardwood|broadleaf|willow|ash|elm|apple"; changed = 0; no = 0
for n in notes["notes"]:
    if "tree" not in n["type"] and n["type"] not in ("house", "houses", "farm", "woods", "woodlot", "hedge") or "from" not in n: continue
    t = n["detail"].lower(); a = np.array(conv(*n["from"])); b = np.array(conv(*(n.get("to") or n["from"]))); far = tnew.query([a, b])[0].max()
    if far > 40: continue
    s = np.linspace(0, 1, max(2, int(hyp(b - a) / 15)))[:, None]; dd, j = cKDTree(a + (b - a) * s).query(Tr[:, :2]); near = np.where(dd < 45)[0]
    back_ = n["km"] * 1000 > notes["length_km"] * 500; jj = tout.query(Tr[near, :2])[1] if len(near) else []; side = ((Tr[near, :2] - C[jj]) * nrm[jj]).sum(1) * (-1 if back_ else 1) if len(near) else np.zeros(0); want = {"L": -1, "R": 1}.get(n["side"], 0)
    if want: near = near[side * want > 0]
    if not len(near): continue
    pick = []; m = re.search(r"\b(single|lone|big|tall|round)\b[^,;]{0,24}?(" + CON + "|" + BRO + ")", t)
    if m: pick = [(near[np.argmax(Tr[near, 2])], 1 if re.search(CON, m.group(2)) else 2)]
    elif re.search(CON, t) and not re.search(BRO, t): pick = [(i_, 1) for i_ in near if Tr[i_, 2] > 4]
    elif re.search(BRO, t) and not re.search(CON, t): pick = [(i_, 2) for i_ in near]
    for i_, k in pick: changed += Tr[i_, 4] != k; Tr[i_, 4] = k
print("trees %d -> %d, kinds %s, %d changed by photo notes" % (n0, len(Tr), np.bincount(Tr[:, 4].astype(int)), changed))

# ---- brooks: the older map's streams, laid in the lowest ground the scan has beside them
for w_, p in omap["water"]:
    if w_ < 5: continue
    l = dens(np.array(allp(p)).reshape(-1, 2), 5); l = l[:-1] if len(l) > 4 else l; run = []
    if len(l) < 5: continue
    t_ = np.gradient(l, axis=0); n_ = np.c_[-t_[:, 1], t_[:, 0]] / np.maximum(hyp(t_), 1e-6)[:, None]; best = []
    for a, b in zip(l, n_):
        try: hs = [ground(*(a + b * k)) for k in range(-9, 10)]
        except ValueError: best.append(None); continue
        k = int(np.argmin(np.array(hs) + .02 * abs(np.arange(-9, 10)))); best.append([*(a + b * (k - 9)), hs[k]])
    if any(b is None for b in best) or tnew.query(l)[0].min() > 900: continue
    b = np.array(best); g = np.ones(7) / 7; b = np.c_[[np.convolve(np.pad(b[:, k], 3, "edge"), g, "valid") for k in range(3)]].T; R["props"]["brooks"].append([w_, [[round(float(v), 2) for v in x] for x in b]])
print("brooks:", len(R["props"]["brooks"]))

# ---- one file with everything the scan gives
blobs, LL = [], []
def add(raw): blobs.append(raw); return len(raw)
wat = [w_ for w_ in I["water"] if len(w_["outline"]) > 2]
def wet(ix, iz):
    g = np.zeros((512, 512), np.uint8)
    for w_ in wat: cv2.fillPoly(g, [np.round(np.array(r_) - [ix * 512, iz * 512]).astype(np.int32) for r_ in [w_["outline"]] + (w_.get("holes") or [])], 1)
    return g[2::4, 2::4]
for t in I["tiles"]:
    k = (t["ix"], t["iz"]); e = {"x": k[0], "z": k[1]}
    for g in ("g8", "g2", "g1"):
        if g in t["files"]: e[g] = add(open(B + "%s/%d_%d.bin" % (g, *k), "rb").read())
    a = Tr[(Tr[:, 6] == k[0]) & (Tr[:, 7] == k[1])]
    if len(a): e["t"] = add(gz(struct.pack("<I", len(a)) + np.round((a[:, 0] - k[0] * 512) * 10).astype("<u2").tobytes() + np.round((a[:, 1] - k[1] * 512) * 10).astype("<u2").tobytes() + b"".join(np.round(a[:, 2 + n] * s).astype(np.uint8).tobytes() for n, s in enumerate((4, 10, 1, 1)))))
    m = wet(*k)
    if m.any(): e["w"] = add(gz(np.packbits(m.ravel(), bitorder="little").tobytes()))
    LL.append(e)
far = {f: {k: I["far"][f][k] for k in ("x0", "z0", "step", "cols", "rows")} | {"n": add(open(B + f + ".bin", "rb").read())} | ({"c": add(open(ADD + "far120_cover.bin", "rb").read())} if f == "far120" else {}) for f in ("far40", "far120")}
fl = J(ADD + "fields.json")["fields"]; al = np.concatenate([np.array(x["outline"]) for x in fl]); x0, z0 = np.floor(al.min(0) / 16) * 16; w_, h_ = (np.ceil((al.max(0) - [x0, z0]) / 16) + 1).astype(int); g = np.zeros((h_, w_), np.uint8)
for x in fl:
    m = np.zeros_like(g); cv2.fillPoly(m, [np.round((np.array(r_) - [x0, z0]) / 16).astype(np.int32) for r_ in [x["outline"]] + (x.get("holes") or [])], 1); g[m > 0] = {147: 1, 158: 2, 146: 3, 145: 3, 134: 3, 122: 4}.get(x["code"], 5)
head = gz(json.dumps({"tiles": LL, "far": far, "water": [[w_["height"], w_["outline"], w_.get("holes") or []] for w_ in wat], "build": [], "crop": {"x0": float(x0), "z0": float(z0), "w": int(g.shape[1]), "h": int(g.shape[0]), "n": add(gz(g.tobytes()))}}, separators=(",", ":")).encode())
open(OUT + ride + "-scan.bin", "wb").write(b"SCN1" + struct.pack("<I", len(head)) + head + b"".join(blobs))
json.dump(R, open(OUT + ride + ".json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); json.dump(M, open(OUT + ride + "-map.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
for f in ("-scan.bin", ".json", "-map.json"): print(ride + f, os.path.getsize(OUT + ride + f) // 1024, "KB")
