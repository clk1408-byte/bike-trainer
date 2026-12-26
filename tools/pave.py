#!/usr/bin/env python3
"""Joins roads. Wherever a side road, a ramp or the other lane meets the course, or side roads meet each other, the pavement between them becomes one shape:
rounded corners, no slivers of grass, no loose ends. The course's own strip stays as it is; what is made here fits against its edge.
Usage: tools/pave.py <ride> <map lines .json or -> [gap]  (rewrites roads, junctions and line gaps in android/assets/world/<ride>*.json)"""
import json, math, os, re, sys
import numpy as np, shapely
from scipy.spatial import cKDTree
from shapely.geometry import LineString, MultiPoint, Point, Polygon, box
from shapely.ops import unary_union
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from junction import polys, tris
from joints import full, small
OUT = HERE + "/../android/assets/world/"; ride, SRC = sys.argv[1], sys.argv[2]; EXTRA = sys.argv[3] + "/" if len(sys.argv) > 3 else None; J = lambda p: json.load(open(p, encoding="utf-8")); R, M = J(OUT + ride + ".json"), full(J(OUT + ride + "-map.json"))
hyp = lambda v: np.hypot(v[..., 0], v[..., 1]); arc = lambda p: np.r_[0, np.cumsum(hyp(np.diff(np.asarray(p)[:, :2], axis=0)))]
def dens(l, st):
    l = np.array(l, float); r = []
    for a, b in zip(l, l[1:]): n = max(1, int(math.ceil(hyp(b - a) / st))); r += [a + (b - a) * k / n for k in range(n)]
    return np.array(r + [l[-1]])
P = np.array(R["pts"], float)
def as_drawn(P):
    """the app takes the line every 5 m and softens it a little (buildRoute): the same here, or a sharp turn leaves a sliver of grass between the course and the pavement beside it"""
    d = np.r_[0, np.cumsum(hyp(np.diff(P[:, :2], axis=0)))]; t = np.arange(0, d[-1], 5.); A = np.c_[np.interp(t, d, P[:, 0]), np.interp(t, d, P[:, 1])]; w = np.exp(-np.arange(-2, 3) ** 2 / 1.28); B = A.copy()
    B[2:-2] = sum(w[j + 2] * A[2 + j:len(A) - 2 + j] for j in range(-2, 3)) / w.sum()
    for f in R.get("fine") or []:
        k = np.clip(1 - np.clip((np.maximum(np.maximum(f[0] - t, t - f[1]), 0) - 35) / 40, 0, 1), 0, 1); k = (k * k * (3 - 2 * k))[:, None]; B = B * (1 - k) + A * k
    u = np.linspace(0, len(t) - 1, len(P)); return np.c_[np.interp(u, np.arange(len(t)), B[:, 0]), np.interp(u, np.arange(len(t)), B[:, 1])]
C = as_drawn(P) if R.get("scan") else P[:, :2]; kd = arc(P); N = len(P); farm = bool(R.get("road")); wide = bool(R.get("half"))
W = np.array(R["half"]) / 100 if wide else np.full(N, 6.0 if farm else 3.5); OUTER = W + (0 if wide else 1.0 if farm else .3)
nrm = np.gradient(C, axis=0); nrm = np.c_[-nrm[:, 1], nrm[:, 0]] / np.maximum(hyp(nrm), 1e-6)[:, None]; tree = cKDTree(C)
deck = np.zeros(N, bool)
for a, b in (R.get("props") or {}).get("decks", []): deck[(kd >= a - 4) & (kd <= b + 4)] = True
def skipd(d): return bool(R.get("ring")) and (d >= R["ring"][0] - 1 or R["turn"][0] - 1 < d < R["turn"][1])   # drawn as whole shapes already

# ---- the course as a band, in short overlapping pieces
def band(w): # exact edges of what the app draws
    out = []
    for a in range(0, N - 1, 12):
        k = [i for i in range(a, min(N, a + 13)) if not skipd(kd[i])]
        if len(k) < 2: continue
        p = Polygon(np.r_[C[k] + nrm[k] * w[k][:, None], (C[k] - nrm[k] * w[k][:, None])[::-1]]); out.append(p if p.is_valid else p.buffer(0))
    return out
strips = band(W); ST = shapely.STRtree(strips); core = lambda g: unary_union([strips[i] for i in ST.query(g)]).buffer(0)

# ---- the other roads
old = [Polygon(np.array(j["fill"], float).reshape(-1, 2) / 10).buffer(0) for j in M.get("junctions") or [] if not j.get("auto")]; keepj = [j for j in M.get("junctions") or [] if not j.get("auto")]; O = unary_union(old) if old else Polygon()
WID = {"trunk": 10.6, "trunk_link": 5.6, "motorway": 7.4, "motorway_link": 5.6, "primary": 7.6, "primary_link": 5.5, "secondary": 7.2, "secondary_link": 5.5, "tertiary": 7, "unclassified": 6, "residential": 6.2, "living_street": 5, "service": 4, "track": 3, "cycleway": 2.8, "path": 1.5, "footway": 1.7, "pedestrian": 3, "busway": 6}
L = []
if SRC == "-":
    if "roads0" not in M: M["roads0"] = M["roads"]
    for w, dirt, name, p in M["roads0"]: L.append({"p": np.array(p, float).reshape(-1, 2), "w": w, "dirt": dirt, "name": name, "kind": "service" if w < 5 else "tertiary", "one": False, "over": False})
else:
    for l in J(SRC)["lines"]:
        k = l["kind"]
        if k not in WID or k in ("path", "footway") and arc(l["line"])[-1] > 900: continue
        w = l["width_m"] or (max(WID[k], (l["lanes"] or 0) * 3.4) if farm and not wide and k in ("secondary", "tertiary", "motorway") else WID[k])
        if l["oneway"] and k in ("primary", "secondary", "tertiary"): w = min(w, 6)
        L.append({"p": np.array(l["line"], float), "w": float(w), "dirt": int(bool(l["surface"] and re.search("gravel|unpaved|dirt|ground|compacted|earth", l["surface"]) or k == "track")), "name": l["name"] or "", "kind": k, "one": bool(l["oneway"]), "over": bool(l["bridge"] or l["tunnel"]), "tun": bool(l["tunnel"])})
# leave out what is the course itself: beside it and along it. Every piece that stays is lengthened back into the course, so nothing ends short of it
v_ = np.diff(C, axis=0); ends_ = {0, 1, 2, N - 3, N - 2, N - 1} | {i + k for i in range(1, N - 1) if v_[i] @ v_[i - 1] < -.5 * hyp(v_[i]) * hyp(v_[i - 1]) for k in range(-3, 4)}   # where the course stops or turns round on the road, the road itself goes on
pieces = []
for l in L:
    q = dens(l["p"], 3); e, j = tree.query(q)
    if len(q) < 2: continue
    t = np.gradient(q, axis=0); t /= np.maximum(hyp(t), 1e-6)[:, None]; along = np.abs((t * nrm[j]).sum(1)) < .42; big = l["w"] >= 5.4
    own = big & (e < W[j] + (4 if l["kind"] not in ("service", "trunk_link") else 1.5)) & along if big else e < W[j] - .6
    if not big: own = own | (e < W[j] + .8) & along
    under = deck[j] & (e < W[j] + 9)
    own &= ~under; n = len(q); i = 0
    while i < n:
        if own[i]: i += 1; continue
        k = i
        while k + 1 < n and not own[k + 1]: k += 1
        a, b = i, k
        for _ in range(14 if big else 2):
            if a > 0 and (e[a] > (.8 if int(j[a]) in ends_ else W[j[a]] - 1) or i - a < 2): a -= 1
            if b < n - 1 and (e[b] > (.8 if int(j[b]) in ends_ else W[j[b]] - 1) or b - k < 2): b += 1
        s = q[a:b + 1]
        if arc(s)[-1] > 5:
            for end in (0, -1): # a map line that stops just short of the course is carried on to it
                d, jj = tree.query(s[end])
                if W[jj] - 1 < d < W[jj] + 7 and not deck[jj]: s = np.vstack([C[jj], s]) if end == 0 else np.vstack([s, C[jj]])
            pieces.append({**l, "p": s, "under": bool(under[i:k + 1].any())})
        i = k + 1
if not O.is_empty: pieces = [x for x in pieces if not (x["kind"].endswith("_link") and LineString(x["p"]).distance(O) < 25)]   # turning lanes the drawn intersections already have
# bridges beside the course get a deck between their two ends; tunnels are left out
pr = R.setdefault("props", {}); pr["over"] = [o for o in pr.get("over", []) if "y" in o]; rest_ = []
for x in pieces:
    if not x["over"]: rest_.append(x); continue
    g = LineString(x["p"]); d = tree.query(np.array(g.interpolate(.5, normalized=True).coords[0]))[0]
    if x["tun"] or x["under"] or not O.is_empty and g.distance(O) < 5 or any(LineString(o["l"]).distance(g) < 15 and x["w"] < 9 for o in pr["over"]): continue
    if g.length < 9 or d > 420: x["over"] = False; rest_.append(x); continue
    pr["over"].append({"l": [[round(float(v), 1) for v in p] for p in x["p"]], "w": x["w"] + (.8 if x["w"] > 3 else .3), "k": "road" if x["w"] > 3.2 else "foot"})
pieces = rest_
solid = [x for x in pieces if not x["dirt"] and x["w"] >= 3.4 and not x["over"] and x["kind"] not in ("cycleway", "path", "footway", "pedestrian")]
shape_ = lambda x: LineString(x["p"]).buffer(x["w"] / 2, cap_style=2, join_style=1, quad_segs=6)
for x in solid:
    x["g"] = shape_(x)
    if x["under"]: x["g"] = x["g"].difference(unary_union([Point(*C[i]).buffer(W[i] + 6) for i in np.where(deck)[0] if x["g"].distance(Point(*C[i])) < 20] or [Polygon()]))
rings = []   # roundabouts as the scan measured them, and the streams the course crosses
if EXTRA:
    for b in J(EXTRA + "roundabouts.json")["roundabouts"]:
        c = Point(*b["centre"]); g = c.buffer(b["outer_radius_m"], quad_segs=16).difference(c.buffer(b["inner_radius_m"], quad_segs=16)); rings.append((c, b)); solid.append({"g": g, "p": np.array(g.exterior.coords), "w": 8.0, "dirt": 0, "name": "", "kind": "ring", "one": True, "over": False, "under": False})
    br = []
    for t in J(EXTRA + "streams.json")["streams"]:
        l = np.array(t["line"], float)
        if t["width_m"] > 15 or len(l) < 3: continue
        br.append([round(max(1.2, t["width_m"] * 1.1), 1), [[round(float(v), 2) for v in p] for p in l]])
    R.setdefault("props", {})["brooks"] = br; print("  streams", len(br), "roundabouts", len(rings))
for a in R.get("apron") or []:   # open pavement as the scan shows it: the scene gives its outline
    g = Polygon(a["fill"], a.get("holes") or []).buffer(0); solid.append({"g": g, "p": np.array(a["fill"], float), "w": 8.0, "dirt": 0, "name": "", "kind": "apron", "one": True, "over": False, "under": False})
SG = shapely.STRtree([x["g"] for x in solid])

# ---- where things meet
discs = []; fil = []; near_ = lambda p: tree.query(p)
for n, x in enumerate(solid):
    # with the course
    c = core(x["g"]); hit = x["g"].intersection(c) if not c.is_empty else Polygon()
    for h in polys(hit):
        p = np.array(h.representative_point().coords[0]); j = near_(p)[1]
        if deck[j]: continue
        r = 7 if x["w"] >= 5.4 else 4; D = h.buffer(26 if x["w"] >= 5.4 else 14); loc = unary_union([c, x["g"]]).intersection(D.buffer(14)); fil.append(loc.buffer(r, quad_segs=8).buffer(-r, quad_segs=8).intersection(D).difference(O.buffer(.2))); discs.append(D)
    # with each other
    for m in SG.query(x["g"]):
        if m <= n: continue
        y = solid[m]; h = x["g"].intersection(y["g"])
        if h.is_empty or h.area < .5: continue
        for h1 in polys(h):
            p = np.array(h1.centroid.coords[0]); d, j = near_(p)
            if d > 420 or h1.length > 160 and h1.area > 300: continue
            r = 6 if min(x["w"], y["w"]) >= 5.4 else 3; D = h1.buffer(15 if r == 6 else 8); loc = unary_union([x["g"], y["g"]]).intersection(D.buffer(12)); fil.append(loc.buffer(r, quad_segs=6).buffer(-r, quad_segs=6).intersection(D).difference(O.buffer(.2))); discs.append(D)
hwy = np.zeros(N, bool)
for a, b, k in (R.get("road") or {}).get("centre", []):
    if k == "oneway": hwy |= (kd >= a) & (kd < b)
if R.get("hwy"): hwy &= (kd > R["hwy"][0] + 5) & (kd < R["hwy"][1] - 5)
rv = next(([a, b] for a, b, k in (R.get("road") or {}).get("centre", []) if k == "rev"), None)   # a one-way road, ridden both ways on race day: its own white dashes stay
if rv: hwy |= (kd >= rv[0]) & (kd <= rv[1]) | (kd > R["hwy"][1] + 40) & (kd < next(b for a, b, k in R["road"]["centre"] if k == "oneway"))
near = np.full(N, 99.); other = np.full(N, -1)   # lanes of the course beside each other
for i in range(N):
    k = [j for j in tree.query_ball_point(C[i], 24) if abs(kd[j] - kd[i]) > 100]
    if k: o = min(k, key=lambda j: hyp(C[j] - C[i])); near[i] = hyp(C[o] - C[i]); other[i] = o
    if k and R.get("apron") and abs((C[o] - C[i]) @ nrm[i]) < .3: near[i] = abs((C[o] - C[i]) @ nrm[i])   # the way back on the same line, its points between those of the way out
legs = (near > 2.4) & (near < 2 * W + 6) & ~np.array([skipd(d) for d in kd]); i = 0
for i in np.where(legs)[0]: discs.append(Point(*C[i]).buffer(W[i] + 9, quad_segs=3))
for a, b in R.get("turns", []) if wide else []:
    for i in np.where((kd > a - 20) & (kd < b + 20))[0]: discs.append(Point(*C[i]).buffer(24, quad_segs=3))
discs += [x["g"].buffer(3) for x in solid if x["kind"] == "apron"]
Z = unary_union(discs).buffer(1); print(ride, "meeting places:", len(discs), "in", len(polys(Z)), "areas")

# ---- one pavement
CELL = 120; joins = []; blocks = {}
for z in polys(Z):
    x0, z0, x1, z1 = z.bounds
    for a in range(int(x0 // CELL), int(x1 // CELL) + 1):
        for b in range(int(z0 // CELL), int(z1 // CELL) + 1): blocks.setdefault((a, b), []).append(z)
FT = shapely.STRtree(fil) if fil else None; edgeof = {}
for (a, b), zs in blocks.items():
    cell = box(a * CELL, b * CELL, (a + 1) * CELL, (b + 1) * CELL); big = cell.buffer(30); zz = unary_union(zs).intersection(big)
    if zz.intersection(cell).is_empty: continue
    c = core(big); allp = [c] + [solid[i]["g"] for i in SG.query(big)] + ([fil[i] for i in FT.query(big)] if fil else []); U = unary_union(allp).intersection(big).buffer(0)
    U = U.buffer(2, quad_segs=5).buffer(-2, quad_segs=5); U = unary_union([Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area > 30]) for p in polys(U)]).union(O.intersection(big)); edgeof[a, b] = U
    zc = zz.intersection(cell); cut = c.buffer(-.25); rest = U.difference(cut).difference(O.buffer(-.1)).intersection(zc); rest = unary_union([p for p in polys(rest.simplify(.04)) if p.area > .3])
    if rest.is_empty: continue
    skirt = U.buffer(3.2, quad_segs=4).difference(U).difference(core(big).buffer(2.2)).intersection(zc).simplify(.06); m = np.round(np.array(rest.centroid.coords[0])).astype(int); T = lambda t: [int(round((v - m[k % 2]) * 20)) for r in t for q in r for k, v in enumerate(q[:2])]
    rim = []; bare = core(big).buffer(.35) if R.get("apron") else None   # the course has its own edge there
    for p in polys(U):
        for ring in [p.exterior, *p.interiors]:
            g = LineString(ring.coords).intersection(zc.buffer(3)); g = g.difference(bare) if bare is not None else g
            for s in getattr(g, "geoms", [g]):
                if s.geom_type == "LineString" and s.length > .5:
                    q = np.array(s.simplify(.06).coords); i = len(q) // 2; d = q[i] - q[i - 1]; d = d / max(hyp(d), 1e-6)
                    if U.contains(Point(*((q[i] + q[i - 1]) / 2 + np.array([-d[1], d[0]]) * .2))): q = q[::-1]   # the pavement stays on one side
                    rim.append(T([q]))
    fills = []
    for p in polys(rest.buffer(1.15, join_style=2)):
        f = list(p.exterior.simplify(.15).coords); s = f[0]
        for h in p.interiors: q = list(h.coords); f += q + [s]
        fills.append([int(round(v * 10)) for q in f for v in q])
    joins.append({"auto": 1, "c": m.tolist(), "road": T(tris(rest, 2.5 if any(x["g"].intersects(cell) for x in solid if x["kind"] == "apron") else 6)), "edge": T(tris(skirt, 7)), "path": [], "kerb": 0, "isl": [], "rim": rim, "paint": {}, "fills": fills, "items": []})

# ---- side roads: what the joined shapes already show is taken off them
ZP = shapely.prepared.prep(Z); roads = []; marks = []
for x in pieces:
    keep = LineString(x["p"]); paved = any(x is s for s in solid)
    if not O.is_empty: keep = keep.difference(O)
    if paved: keep = keep.difference(Z.buffer(-.6))
    else:
        mid = [i for i in ST.query(keep.buffer(1))]; keep = keep.difference(unary_union([strips[i] for i in mid]).buffer(-.7)) if mid else keep
        for a in solid:
            if a["kind"] == "apron": keep = keep.difference(a["g"].buffer(-.3))
    for s in getattr(keep, "geoms", [keep]):
        if s.geom_type != "LineString" or s.length < .8: continue
        q = np.array(s.simplify(.12).coords); roads.append([round(x["w"], 1), x["dirt"], x["name"], [round(float(v), 1) for p in q for v in p]])
    if paved and x["kind"] in ("trunk", "motorway", "primary", "secondary", "tertiary") and (x["kind"] in ("trunk", "motorway") or not x["one"]) and arc(x["p"])[-1] > 60: marks.append(x)
print("  side road pieces", len(M["roads"]), "->", len(roads), "joined shapes", len(joins), "triangles", sum(len(j["road"]) for j in joins) // 6)

# ---- lines: an edge line opens where a road comes in
MO = shapely.STRtree([x["g"].buffer(2.2, cap_style=2) for x in solid if x["kind"] not in ("trunk", "motorway")])
mouth = lambda p: len(MO.query(Point(*p), predicate="intersects")) > 0
def boundary(p):
    k = (int(p[0] // CELL), int(p[1] // CELL)); U = edgeof.get(k); return U.boundary.distance(Point(*p)) if U is not None else None
own = lambda a: hyp(C - np.array(a["own"][:2])) < a["own"][2]
SINGLE = (R.get("road") or {}).get("single", 4.6)   # half a road's width under which it is a single lane
gaps = []; bz = lambda i: ZP.contains(Point(*C[i])) or ZP.intersects(Point(*C[i]).buffer(W[i] + 1))
if farm:
    back = R["back"]
    def isback(d):
        for b in back:
            if b[0] < d <= b[1]: return b
    tr = wide & (near > .6) & (near < 3.2) & ~hwy   # two lanes drawing apart or together: their lines are painted below
    flag = {1: np.zeros(N, bool), -1: np.zeros(N, bool), 0: np.zeros(N, bool)}
    for i in range(N):
        if skipd(kd[i]): continue
        if tr[i]: flag[0][i] = True
        if not bz(i): continue
        for s in (1, -1):
            for f in (0, .5):
                k = min(N - 1, i + (1 if f else 0)); p = (C[i] * (1 - f) + C[k] * f) + nrm[i] * s * 3.45; 
                if mouth(p) or near[i] < 90 and near[i] > (2.9 if wide else 2.4) and not hwy[i] and hyp(p - C[other[i]]) < W[other[i]] - .4: flag[s][i] = True
        if rv and (rv[0] - 8 < kd[i] < rv[0] + 45 or rv[1] - 45 < kd[i] < rv[1] + 8 or min(hyp(C[i] - C[int(np.searchsorted(kd, v))]) for v in rv) < 45): flag[0][i] = True   # no lane line through the mouth of the service road or the crossing to the highway
        if .6 < near[i] < 2 * W[i] + 1.2 and not hwy[i]: flag[0][i] = True   # two lanes side by side: the line lies between them
        if W[i] < SINGLE: flag[0][i] = flag[1][i] = flag[-1][i] = True   # a single lane gets its own lines below
    g0 = [g for g in (R["road"].get("gaps0") or R["road"]["gaps"])]; R["road"]["gaps0"] = g0; g0 = R["road"].get("bare", []) if wide else g0   # bare: where the scene wants no lines at all
    for s, f in flag.items():
        bi = np.array([next((n + 1 for n, b in enumerate(back) if b[0] < d + 2.5 <= b[1]), 0) for d in kd]); cut = np.where(f, bi + 1, 0); e = [(u, v) for u, v in zip(np.r_[0, np.flatnonzero(np.diff(cut)) + 1], np.r_[np.flatnonzero(np.diff(cut)) + 1, N]) if cut[u]]
        for a, b in e:
            d0, d1 = kd[a] - .1, kd[min(b, N - 1)] - .1; k = isback(kd[a] + 2.5); k2 = k; w = s
            if k: d0, d1 = sorted((k[2] - (d0 - k[0]), k2[2] - (d1 - k2[0]))); w = -s
            gaps.append([round(d0, 1), round(d1, 1)] + ([w] if s else [9]))
    for a in R.get("apron") or []:   # near open pavement the scene paints every line itself
        f = np.flatnonzero(own(a) & np.array([not isback(d + .1) for d in kd]))
        for g in np.split(f, np.flatnonzero(np.diff(f) > 1) + 1) if len(f) else []: gaps.append([round(kd[g[0]] - .1, 1) if g[0] else -5, round(kd[g[-1]] + .1, 1)])
    R["road"]["gaps"] = g0 + gaps
# where the pavement goes on beside the course, the course's own grass edge is left out
opn = []; prepU = {k: shapely.prepared.prep(u) for k, u in edgeof.items()}
def paved_at(p): u = prepU.get((int(p[0] // CELL), int(p[1] // CELL))); return u is not None and u.intersects(Point(*p))
for s in (1, -1):
    f = np.array([bz(i) and not skipd(kd[i]) and paved_at(C[i] + nrm[i] * s * (OUTER[i] + (.2 if R.get("apron") else .55))) for i in range(N)]); e = np.flatnonzero(np.diff(np.r_[0, f.astype(int), 0]))
    for a, b in e.reshape(-1, 2): opn.append([round(kd[a] - 3, 1), round(kd[b - 1] + 3, 1), s])
R.setdefault("props", {})["open"] = opn
# signs, lamps and people never stand on the pavement: moved out to its edge, or left out where there is none near
if M.get("scene"):
    def spot(d, o):
        i = int(np.clip(np.searchsorted(kd, d), 0, N - 1)); return C[i] + nrm[i] * o
    keep = []; moved = 0
    for t in M["scene"]["items"]:
        if t[0] in ("sign", "panel", "lamp", "flag", "box") and isinstance(t[2], (int, float)) and abs(t[2]) > 4 and t[1] >= 0 and t[-1] != "keep":
            for e in np.arange(0, 9, .75):
                if not paved_at(spot(t[1], t[2] + math.copysign(e, t[2]))): break
            else: moved += 1; continue
            if e: moved += 1; t = t[:2] + [round(float(t[2] + math.copysign(e + .8, t[2])), 1)] + t[3:]
        keep.append(t)
    M["scene"]["items"] = keep; cr = []
    for c in M["scene"].get("crowd") or []:
        for e in np.arange(0, 9, .75):
            if not paved_at(spot(c[0], c[1] * (c[5] + e))) and not paved_at(spot(c[0], c[1] * (c[5] + e + 1.6))): cr.append(c[:5] + [round(float(c[5] + e), 1)]); moved += e > 0; break
    if M["scene"].get("crowd"): M["scene"]["crowd"] = cr
    print("  things moved off the pavement:", moved)
# painted here: edges of single lanes, the line between two lanes that ride side by side, and lines on the bigger side roads
paint = {"w": [], "y": []}
def ribbon(q, c, w=.12, on=0, off=0):
    if len(q) < 2: return
    s = LineString(q)
    if s.length < 1: return
    if not on: paint[c].append(s.buffer(w / 2, cap_style=2)); return
    d = 0
    while d + on <= s.length: paint[c].append(shapely.ops.substring(s, d, d + on).buffer(w / 2, cap_style=2)); d += on + off
mine = np.any([own(a) for a in R.get("apron") or []] or [np.zeros(N, bool)], axis=0)
for a, b in (R.get("road") or {}).get("bare", []): mine |= (kd >= a) & (kd <= b)
if farm and wide:
    for s, c in ((1, "w"), (-1, "y")):
        run = []
        for i in range(N):
            o = min(3.45, W[i] - .75); p = C[i] + nrm[i] * s * o; ok = W[i] < SINGLE and near[i] > 2.9; d = (boundary(p) if boundary(p) is not None else 1.) if ok else None; ok = ok and not mouth(p) and hyp(p - C[other[i]]) > W[other[i]] - .4 and d is not None and d > .15 and not mine[i]
            if ok: run.append(p)
            else: ribbon(run, c); run = []
        ribbon(run, c)
    run = []
    for i in range(N):   # the double line runs on until the lanes part
        j = other[i]; ok = not mine[i] and .6 < near[i] < 2 * W[i] + 1.2 and not hwy[i] and j > i and nrm[i] @ nrm[j] < 0
        if ok:
            p = (C[i] + C[j]) / 2; d = boundary(p); ok = d > 1.2 if d is not None else near[i] < 2.4
        if ok: run.append(p)
        else:
            for o in (-.14, .14):
                if len(run) > 2: t = np.gradient(np.array(run), axis=0); t /= np.maximum(hyp(t), 1e-6)[:, None]; ribbon(np.array(run) + np.c_[-t[:, 1], t[:, 0]] * o, "y", .11)
            run = []
for c, b in rings: paint["y"].append(c.buffer(b["inner_radius_m"] + .75, quad_segs=16).difference(c.buffer(b["inner_radius_m"] + .63, quad_segs=16)))
for a in R.get("apron") or []:
    for c, k in (("w", "white"), ("y", "yellow")):
        for l in a.get(k) or []: ribbon(np.array(l, float), c)
MT = shapely.STRtree([x["g"] for x in marks]) if marks else None
CB = band(OUTER + .6); CBT = shapely.STRtree(CB)
for n, x in enumerate(marks):
    q = x["p"]; q = dens(q, 5); t = np.gradient(q, axis=0); t /= np.maximum(hyp(t), 1e-6)[:, None]; r = np.c_[-t[:, 1], t[:, 0]]; g = x["g"].buffer(.3)
    block = [CB[i] for i in CBT.query(g)] + [solid[m]["g"].buffer(2.5, cap_style=2) for m in SG.query(g) if solid[m] is not x and solid[m]["w"] >= 5.4 and 4 < solid[m]["g"].intersection(x["g"]).area and not (solid[m]["name"] == x["name"] and solid[m]["kind"] == x["kind"] and min(hyp(solid[m]["p"][u] - x["p"][v]) for u in (0, -1) for v in (0, -1)) < 2)]
    B = unary_union(block) if block else Polygon()
    if not O.is_empty: B = B.union(O)
    def lay(o, c, on=0, off=0, w=.11):
        s = LineString(q + r * o).difference(B)
        for h in getattr(s, "geoms", [s]):
            if h.geom_type == "LineString" and h.length > 4:
                m = tree.query(np.array(h.interpolate(.5, normalized=True).coords[0]))[0]
                if m < 460: ribbon(np.array(h.coords), c, w, on, off)
    if x["kind"] in ("trunk", "motorway"): lay(0, "w", 3, 6); lay(3.45, "w"); lay(-3.45, "y")
    elif x["one"]: lay(x["w"] / 2 - .5, "w"); lay(-x["w"] / 2 + .5, "y")
    elif x["w"] >= 6.9 or x["kind"] in ("primary", "secondary", "tertiary"):
        for o in (-.14, .14): lay(o, "y")
        lay(x["w"] / 2 - .35, "w"); lay(-x["w"] / 2 + .35, "w")
cells = {}
for c, l in paint.items():
    for g in l:
        for p in polys(g):
            x0, z0, x1, z1 = p.bounds
            for a in range(int(x0 // CELL), int(x1 // CELL) + 1):
                for b in range(int(z0 // CELL), int(z1 // CELL) + 1):
                    h = p.intersection(box(a * CELL, b * CELL, (a + 1) * CELL, (b + 1) * CELL))
                    if not h.is_empty: cells.setdefault((a, b), {"w": [], "y": []})[c].append(h)
for (a, b), pc in cells.items():
    m = [int((a + .5) * CELL), int((b + .5) * CELL)]; T = lambda t: [int(round((v - m[k % 2]) * 20)) for r in t for q in r for k, v in enumerate(q[:2])]
    joins.append({"auto": 1, "c": m, "road": [], "edge": [], "path": [], "kerb": 0, "isl": [], "rim": [], "paint": {c: T(tris(unary_union(l), 2 if R.get("apron") else 6)) for c, l in pc.items() if l}, "fills": [], "items": []})
# a gravel lane or path mapped across a parking lot is just the lot's own pavement there: cut away, so no tan strips lie on it
lots = [shapely.make_valid(Polygon(np.array(a[1][0]).reshape(-1, 2))).buffer(.6) for a in M.get("areas") or [] if a[0] == "parking" and len(a[1][0]) >= 6]
if lots:
    LT = shapely.STRtree(lots); cut = []; nc = 0
    for r_ in roads:
        g = LineString(np.array(r_[3]).reshape(-1, 2)) if r_[1] or r_[0] < 3 else None; h = LT.query(g, "intersects") if g is not None else []
        if not len(h): cut.append(r_); continue
        nc += 1; g = g.difference(unary_union([lots[k] for k in h]))
        for q in getattr(g, "geoms", [g]):
            if q.geom_type == "LineString" and q.length > 2.5: cut.append([*r_[:3], [round(float(v), 1) for v in np.array(q.coords).ravel()]])
    roads = cut; print("  paths cut off parking lots", nc)
M["roads"] = roads; M["junctions"] = keepj + joins; M["joined"] = 1
R["version"] = J(HERE + "/rides/%s.json" % ride)["version"]   # goes up when the course changes: see tools/ride_versions.py
for f, d in (("", R), ("-map", small(M))): json.dump(d, open(OUT + ride + f + ".json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("  gaps", len(gaps), "paint cells", len(cells), "map file", os.path.getsize(OUT + ride + "-map.json") // 1024, "KB")
