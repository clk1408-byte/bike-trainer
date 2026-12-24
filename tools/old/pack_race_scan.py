#!/usr/bin/env python3
"""Puts the Mont-Tremblant 70.3 course onto its laser scan. The course itself is the scan's own (two carriageways on Route 117); from the older ride only race day is kept:
the arch, flags, aid stations, cones and spectators, matched by place. Signs, guardrails, lamps and barriers come from the photo notes, by lat/lon. Nothing else is made up.
Usage: tools/pack_race_scan.py <scan folder> <additions folder> <old ride .json> <old map .json> <notes .json> <overpasses .json>"""
import gzip, json, math, os, re, struct, sys
import cv2
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)) + "/"; OUT = HERE + "../android/assets/world/"
B, ADD, OLD, OLDMAP, NOTES, OVER = [a.rstrip("/") + ("/" if i < 2 else "") for i, a in enumerate(sys.argv[1:7])]
J = lambda p: json.load(open(p, encoding="utf-8"))
I, course, extra, sides, edges, old, omap, notes = J(B + "index.json"), J(B + "course.json"), J(B + "extras.json"), J(ADD + "sides.json"), J(ADD + "edges.json"), J(OLD), J(OLDMAP), J(NOTES)
ride = I["ride"]; E0, N0 = I["origin"]["E0"], I["origin"]["N0"]; hyp = lambda v: np.hypot(v[..., 0], v[..., 1]); arc = lambda p: np.r_[0, np.cumsum(hyp(np.diff(np.asarray(p)[:, :2], axis=0)))]
src = open(HERE + "pack_scan.py", encoding="utf-8").read(); exec(src[src.index("def ecef("):src.index("off = max(math")])   # lat/lon -> the scan's metres
src = open(HERE + "pack_farm_scan.py", encoding="utf-8").read(); exec(src[src.index("def dens("):src.index("# ---- the older ride lies")])   # dens, gz, tile, ground
r1 = lambda v: round(float(v), 1)

# ---- course: the scan's points, heights and lean as they are
P = np.array(course["points"], float); sys.path.insert(0, HERE); from reroute import splice
# where the scan's line leaves the road (it cut two corners, took a bulge, and went round the fountain clockwise) it goes back onto the mapped one
for l in sides["lines"]:   # one piece of that ring has no one-way mark on the map
    q = np.array(l["line"], float)
    if l["kind"] == "primary" and not l["oneway"] and l["name"] is None and hyp(q - [-150, 320]).min() < 45: l["ring"] = True
P, was = splice(P, sides["lines"], [(235, 385), (525, 665), (1262, 1352), (71010, 71275), (89420, 89492), (89620, 89775)], ground, turns=[(10650, 10688)])
X119 = 1260   # the leg to exit 119 (from km 10) that the older ride and the photo notes don't have
at_old = np.full(len(course["points"]), -1); at_old[was[was >= 0]] = np.where(was >= 0)[0]; NI = lambda i: int(at_old[i]) if at_old[i] >= 0 else int(np.argmin(np.where(was >= 0, abs(was - i), 1e9))); pick = lambda v: [v[i] if i >= 0 else None for i in was]
for k in ("left_m", "right_m", "lean"): edges[k] = pick(edges[k])
for b in course["bridges"]: b["from_point"], b["to_point"] = NI(b["from_point"]), NI(b["to_point"])
C = P[:, :2]; N = len(P); kd = arc(P); L = kd[-1]; tnew = cKDTree(C); at_d = lambda d: int(np.clip(np.searchsorted(kd, d), 0, N - 1))
nrm = np.gradient(C, axis=0); nrm = np.c_[-nrm[:, 1], nrm[:, 0]] / np.maximum(hyp(nrm), 1e-6)[:, None]
fill = lambda v: np.interp(np.arange(N), np.where(np.isfinite(v))[0], v[np.isfinite(v)]); smooth = lambda v, n: np.convolve(np.pad(v, n, "edge"), np.hanning(2 * n + 3)[1:-1] / np.hanning(2 * n + 3)[1:-1].sum(), "valid")
lean = smooth(np.array([v or 0 for v in edges["lean"]], float), 3)
turn = [tuple(float(kd[NI(v // 5)]) for v in t) for t in ((10650, 10688), (35000, 35045), (60340, 60392))]; v_ = np.diff(C, axis=0); tip = next(float(kd[i]) for i in range(15900, 16250) if v_[i] @ v_[i - 1] < -.6 * hyp(v_[i]) * hyp(v_[i - 1])); hair = (tip - 6, tip + 6)   # two turns across the median, and the one on the road itself
# how wide the firm road is: both edges, a running middle value; narrow where the course is a single lane (ramps, roundabouts, the turns)
wd = np.array([np.nan if a is None or b is None else (a + b) / 2 for a, b in zip(edges["left_m"], edges["right_m"])]); wd = np.array([np.nanmedian(wd[max(0, i - 8):i + 9]) if np.isfinite(wd[max(0, i - 8):i + 9]).any() else np.nan for i in range(N)])
wide = np.clip(fill(wd), 5.3, 6.9)
near = np.full(N, 99.)   # how far off the other lanes are
for i in range(N):
    k = [j for j in tnew.query_ball_point(C[i], 40) if abs(j - i) > 24]
    if k: near[i] = hyp(C[k] - C[i]).min()
on117 = np.array([(turn[0][1] + 5 < d < turn[2][0] - 5) and not (turn[1][0] - 30 < d < turn[1][1] + 30) for d in kd]); JL = kd[NI(2004)]; JR = kd[NI(12400)]   # where Montée Ryan meets the service road, out and back
one = (near > 2.8) & (near < 26) & ~on117 & ((kd < JL) | (kd > JR)); lane = one.copy()
for a, b in turn: lane |= (kd > a - 5) & (kd < b + 5)
lane |= (kd > JL - 10) & (kd < JL + 25)
W_ = np.where(lane, np.minimum(3.9, np.maximum(2.9, np.where(near < 26, near / 2 + .4, 3.9))), wide); W_ = smooth(W_, 5); R_w = [int(round(v * 100)) for v in W_]
back = []; i = 0   # stretches ridden both ways: [from, to, metres on the way out where 'from' lies]
same = np.full(N, -1)
for i in range(N):
    k = [j for j in tnew.query_ball_point(C[i], 2.8) if i - j > 40]
    if k: same[i] = min(k, key=lambda j: hyp(C[j] - C[i]))
i = 0
while i < N:
    if same[i] < 0: i += 1; continue
    j = i
    while j + 1 < N and same[j + 1] >= 0 and abs(same[j + 1] - same[j] + 1) < 4 and abs((same[i] - same[j + 1]) - (j + 1 - i)) < 2: j += 1
    if j - i > 6: back.append([r1(kd[i]), r1(kd[j]), r1(kd[same[i]])])
    i = j + 1
back = [b if not (b[0] < tip + 60 < b[1] + 60 and b[0] < tip + 60) else b for b in back]
print("length %.0f m; %d stretches ridden both ways, %.1f km; %d%% single lane" % (L, len(back), sum(b[1] - b[0] for b in back) / 1000, 100 * lane.mean()))
def out(d, o=0, way=1):   # one place, told on the way out
    for b in back:
        if b[0] < d <= b[1]: return b[2] - (d - b[0]), -o, -way
    return d, o, way

# ---- older ride -> this one, for the race-day things only
la, lo = 46.209524, -74.5861188; W0 = 2 * math.pi * 6378137 * math.cos(math.radians(46.15)); op = np.array(old["pts"])[:, :2]; od = arc(op)
def backll(x, z): y = math.asinh(math.tan(math.radians(la))) / math.pi / 2 - z / W0; return math.degrees(math.atan(math.sinh(y * 2 * math.pi))), lo + x / W0 * 360
A0 = np.array([conv(*backll(*p)) for p in op[::20]]); X, *_ = np.linalg.lstsq(np.c_[np.ones(len(A0)), op[::20]], A0, rcond=None); q = np.c_[np.ones(len(op)), op] @ X
for t in (25, 15, 10, 8, 6, 5, 5, 5):
    d, i = tnew.query(q); n = nrm[i]; e = ((C[i] - q) * n).sum(1); k = d < t; G = np.c_[n[:, :1], n[:, :1] * q / 1e4, n[:, 1:], n[:, 1:] * q / 1e4]; s, *_ = np.linalg.lstsq(G[k], e[k], rcond=None); q = q + np.c_[s[0] + q @ s[1:3] / 1e4, s[3] + q @ s[4:6] / 1e4]
anc = np.array([(0, 0), (10055, 10030 + X119), (33878, turn[1][0] + 20), (49915, 49713 + X119), (53815, 53613 + X119), (57747, 57455 + X119), (59506, turn[2][0] + 25), (60500, 60100 + X119), (61335, 60870 + X119), (70600, 70135 + X119), (79556, tip), (od[-1], L)]).T
def T(v):
    g = np.interp(v, *anc); p = np.array([np.interp(v, od, q[:, 0]), np.interp(v, od, q[:, 1])]); k = np.where(abs(kd - g) < 350)[0]; j = k[np.argmin(hyp(C[k] - p) + abs(kd[k] - g) * .01)]; return float(kd[j]) if hyp(C[j] - p) < 45 else float(g)
def oback(v):   # the older ride's place on the way out -> the same place on the way back
    for b in old["back"]:
        e = b[2] - v
        if 0 <= e <= b[1] - b[0]: return b[0] + e
items = []
def put(t, d, o, way=1): d, o, way = out(d, o, way); return [t[0], r1(d), r1(o)] + t[3:], way
side = lambda d, extra_=1.9: float(W_[at_d(d)]) + extra_
for t in omap["scene"]["items"]:
    k = t[0]
    if k == "arch": items.append(["arch", 12])
    elif k == "flag": items.append(["flag", r1(T(t[1])), math.copysign(max(9.6, side(T(t[1]))), t[2]), t[3]])
    elif k == "fence" and t[4] == "crowd" and t[2] <= 300: items.append(["fence", 16, 300, math.copysign(6.9, t[3]), "crowd"])
    elif k in ("box", "sign", "fence") and (t[-1] == "crowd" or k == "sign" and t[3] == "aid" or k == "box" and t[1] not in (14969, 14974, 14979, 14984, 15370.5)):
        o = t[3] if k == "fence" else t[2]; v = t[1]
        if o < 0 and v > 10000: v = oback(v); 
        if v is None: continue
        d = T(v)
        if k == "fence": e = T(v + (t[2] - t[1]) * (1 if o > 0 else -1)); a, b = sorted((d, e)); (a1, o1, _), (b1, _, _) = out(a, abs(o)), out(b, abs(o)); items.append(["fence", r1(min(a1, b1)), r1(max(a1, b1)), r1(o1), "crowd"])
        else:
            n, way = put([k, 0, 0] + list(t[3:]), d, abs(o) + (.3 if abs(o) < 9 else 0))
            if k == "sign": n[4] = way
            items.append(n)
for a, b in turn[1:]:
    for d in np.arange(a - 90, a - 4, 5): items.append(["cone", r1(d), -3.7])
    for d in (a - 260, a - 110): items.append(["sign", r1(d), r1(side(d)), "uturn", 1])
for d in np.arange(tip - 85, tip - 9, 5): items.append(["cone", r1(d), 0])
for d in (tip - 260, tip - 110): items.append(["sign", r1(d), r1(side(d)), "uturn", 1])
crowd = []
for c in omap["scene"]["crowd"]:
    d = T(c[0]); d, o, _ = out(d, c[1]); e_ = max(c[5], r1(W_[at_d(d)] - .9)); s_ = int(math.copysign(1, o)); j_ = at_d(d)
    def clear(s_, e_): dd, jj = tnew.query(C[j_] + nrm[j_] * s_ * (e_ + np.linspace(0, 2, 5))[:, None]); return np.all(dd > np.minimum(W_[jj], 6) - 1.1)
    best = next(((a_, b_) for b_ in (e_, e_ + 1.5, e_ + 3) for a_ in (s_, -s_) if clear(a_, b_)), None)
    if best: crowd.append([r1(d), best[0]] + c[2:5] + [r1(best[1])])

# ---- what the photos show: signs, guardrails, median barriers, lamps
def place(n, key="from"):   # lat/lon -> metres on the leg the note belongs to
    p = np.array(conv(*(n.get(key) or n["from"]))); g = n["km"] * 1000 + (X119 if 10.04 < n["km"] < 79.8 else 0); k = np.where(abs(kd - g) < 900)[0]; j = k[np.argmin(hyp(C[k] - p) + abs(kd[k] - g) * .03)]; return float(kd[j])
SGN = [(r"diamond.*(side.?road|side road|crossroad diamonds r)|side.?road.*diamond", "sideroad"), (r"crossroad", "junct"), (r"(deer|moose)", "moose"), (r"(bicycle|bike|cycle).*diamond|diamond.*(bike|bicycle)|bikes diamond", "cycle"), (r"slippery", "slip"), (r"tractor", "tractor"), (r"curve.*diamond|diamond.*curve", "curve"),
       (r"merge", "merge"), (r"pedestrian", "ped"), (r"maximum 90|speed sign \(90|white speed sign", "v90"), (r"maximum 70", "v70"), (r"maximum 50", "v50"), (r"lane-use", "lanes"), (r"yield", "yield"), (r"exit gore", "gore126"), (r"117 sud|shield 117 sud", "r117s"), (r"117 nord", "r117n"), (r"(route shield|117 shield|shields? 117|trans-canada|green shield)", "r117"), (r"km marker", "km"), (r"for-sale|real-estate", "avendre"), (r"arret|stop sign", "arret"), (r"hazard plate", "objm"), (r"chevron", "chevr"), (r"falling rocks", "rocks")]
BRAND = r"fairmont|microtel|scandinav|sunstar|casino|parkbridge|chateau beauvallon|union"; used = 0; skipped = []
def panel(t):   # a sign whose words the photos show: colour, rows
    m = re.search(r'"([^"]{4,})"', t)
    if not m: return None
    col = "blue" if re.search(r"\bblue\b", t) else "brown" if "brown" in t else "green" if "green" in t else "white"; rows = [x.strip(" ^<>-.") for x in re.split(r"\s*/\s*|,", m.group(1))]; rows = [re.sub(r"\(\?\)|\?|\(.*?\)|->|<-|\^", "", x).strip() for x in rows]
    rows = [x for x in rows if len(x) > 1 and not re.fullmatch(r"[\d,. ]*(km|sur.*)", x.lower()) and not re.search(BRAND, x.lower()) and "red strip" not in x]
    if not rows: return None
    ex_ = re.search(r"(?:yellow (?:exit patch |patch exit no\. )?|exit no\. |\b)(1[1-4]\d)\b", t) if col == "green" and "exit" in t.lower() else None; return ["panel", 0, 0, col, rows[:4], ex_.group(1) if ex_ else ""]
def signs_of(t):
    p = panel(t); r = [p] if p else []; low = t.lower()
    for x in re.split(r"[;,]", low):
        if p and re.search(r'"', x): continue
        for rx, k in SGN:
            if re.search(rx, x): r.append(["sign", 0, 0, k]); break
    if not r:
        for rx, k in SGN:
            if re.search(rx, low): r = [["sign", 0, 0, k]]; break
    return r[:2]
for n in notes["notes"]:
    if "from" not in n or n.get("certainty") == "guessed": continue
    k, t, s = n["type"], n["detail"], n["side"]; a = place(n); b = place(n, "to"); a, b = min(a, b), max(a, b)
    if k in ("sign", "signs"):
        got = signs_of(t)
        if not got: skipped.append(t[:60]); continue
        for h, g in enumerate(got):
            for w in ({"L": [-1], "R": [1], "both": [1, -1], "median": [-1]}.get(s, [1])):
                d = a + h * 14
                if near[at_d(d)] < 20 and w < 0 and not on117[at_d(d)] and lane[at_d(d)]: continue
                big = g[0] == "panel"; g = list(g)
                if g[0] == "sign" and g[3] == "km": g = ["panel", 0, 0, "km", [str(round(109.3 + (d - X119) / 1000)) if d < turn[1][0] else str(round(143 - (d - turn[1][0]) / 1012))], ""]
                it, way = put(g, d, w * side(d, 2.6 if big else 1.5)); it += [way] if g[0] == "panel" else [way]; items.append(it); used += 1
    elif k == "rail":
        if b - a < 30: b = a + 60; a -= 20
        solid = re.search(r"concrete barrier|concrete median barrier", t); lst = {"both": [1, -1], "R": [1], "L": [-1], "median": [-1]}.get(s, [1])
        split_ = None
        if solid and s == "median":
            m = re.search(r"(\d\d\.\d+)\s*-\s*(\d\d\.\d+)", t); split_ = (float(m.group(1)) * 1000 + X119, float(m.group(2)) * 1000 + X119) if m else (a + 120, b + 500)
            items.append(["barrier", r1(split_[0]), r1(split_[1]), -round(side(a, .5), 1), .85, "#b9b5ab"]); b = min(b, split_[0])
        for w in lst:
            if b - a < 12: continue
            run = [out(v, w * side((a + b) / 2, .45))[:2] for v in np.r_[np.arange(a, b, 5.), b]]; j_ = 0   # split where the course starts or stops sharing its road with the way out
            for q_ in range(1, len(run) + 1):
                if q_ == len(run) or abs(run[q_][0] - run[q_ - 1][0]) > 8:
                    a1, b1 = sorted((run[j_][0], run[q_ - 1][0])); o1 = run[j_][1]; j_ = q_
                    if b1 - a1 > 10: items.append(["fence", r1(a1), r1(b1), r1(o1), "beam"])
    elif k == "lamps" or k == "ramp" and "lamp" in t:
        b = max(b, a + 260)
        for d in np.arange(a - 60, b, 65):
            for w in ([1, -1] if s == "both" and not on117[at_d(d)] else [1]): it, _ = put(["lamp", 0, 0, None, 1.4 if on117[at_d(d)] else 1], d, w * side(d, 1.6)); items.append(it)
print("signs from the photos: %d placed, %d notes without a sign we can draw" % (used, len(skipped))); print("   ", skipped[:40])
for a, b in ((turn[0][1] + 40, 11610), (58410, 58740), (turn[2][1] + 30, 60880)): items.append(["barrier", r1(a), r1(b), -round(side((a + b) / 2, .5), 1), .85, "#b9b5ab"])
for a, b in ((11320, 11620), (turn[2][1] + 40, 60940)):
    for d in np.arange(a, b, 60): items.append(["lamp", r1(d), -r1(side(d, 1.4)), None, 1.4])
# one sign for one place: notes repeat things
keep = []; seen = {}
for t in items:
    if t[0] == "sign" and t[3] != "aid":
        k = (t[3], t[2] > 0)
        if any(abs(t[1] - v) < 90 for v in seen.get(k, [])): continue
        seen.setdefault(k, []).append(t[1])
    keep.append(t)
items = keep

# ---- bridges we ride over, and the ones that cross above
deck = np.zeros(N, bool); decks = []
for b in course["bridges"]:
    a, c = b["from_point"], b["to_point"]; deck[a:c + 1] = True; decks.append([r1(kd[a]), r1(kd[c])]); d1, d2 = out(kd[a])[0], out(kd[c])[0]
    if out(kd[a])[2] < 0: continue
    for s in (1, -1): items.append(["barrier", r1(min(d1, d2) - 4), r1(max(d1, d2) + 4), round(s * (side((kd[a] + kd[c]) / 2, .02)), 1), .95, "#b8b2a6"])
over = []; have = []
for o in J(OVER)["overpasses"]:
    m = np.mean(o["line"], 0)
    if any(hyp(m - h) < 20 for h in have): continue
    have.append(m); wide_ = 9.6 if o["kind"] == "tertiary" else 3.4; over.append({"l": o["line"], "y": o["deck_height"], "w": wide_, "k": "road" if wide_ > 5 else "foot"})

# ---- roads
WID = {"trunk": 10.6, "trunk_link": 6, "primary": 8, "primary_link": 5.5, "secondary": 7.4, "secondary_link": 5.5, "tertiary": 7, "unclassified": 6, "residential": 6.2, "living_street": 5, "service": 3.8, "track": 3, "cycleway": 2.8, "path": 1.5, "footway": 1.7, "pedestrian": 3, "busway": 6}; roads = []
for l in sides["lines"]:
    k = l["kind"]
    if k not in WID or k in ("path", "footway") and arc(l["line"])[-1] > 900: continue
    a = np.array(l["line"], float); pts = dens(a, 4); far, jj = tnew.query(pts); wd_ = l["width_m"] or WID[k]
    if l["oneway"] and k in ("primary", "secondary", "tertiary"): wd_ = min(wd_, 6)
    dirt = 1 if l["surface"] and re.search("gravel|unpaved|dirt|ground|compacted|earth", l["surface"]) or k == "track" else 0; run = []
    if l["bridge"] and any(np.min(hyp(pts - np.mean(o["l"], 0))) < 25 for o in over): continue
    for p, e, j in zip(pts, far, jj):
        ok = e >= W_[j] - .5 or deck[j] and not k.startswith("trunk")
        if k in ("trunk", "primary", "secondary", "tertiary") and e < W_[j] + 3.2 and not deck[j]: # the course's own road, drawn a second time by the map
            v = np.gradient(pts, axis=0)[int(np.argmin(hyp(pts - p)))]; v /= max(hyp(v), 1e-6); ok = ok and abs(v @ nrm[j]) > .45
        if ok: run.append(p)
        else:
            if len(run) > 1: roads.append([round(wd_, 1), dirt, l["name"] or "", [r1(v) for q_ in run for v in q_]])
            run = []
    if len(run) > 1: roads.append([round(wd_, 1), dirt, l["name"] or "", [r1(v) for q_ in run for v in q_]])
wires = []
for l in extra["power_lines"]:
    a = np.array(l["line"], float); big = l["kind"] == "line"; pts = dens(a, 40) if not big else a; e = tnew.query(dens(a, 20))[0]
    if e.min() < (300 if big else 130): wires.append([1 if big else 0, [[r1(p[0]), r1(p[1])] for p, dd in zip(pts, tnew.query(pts)[0]) if dd < 1500]])

# ---- buildings
unsure = {u["id"]: u for u in J(ADD + "roofs_unsure.json")["roofs"]}; bs = [x for f in sorted(os.listdir(B + "b")) for x in J(B + "b/" + f)]; ctr = np.array([np.mean(b["outline"], 0) for b in bs]); tb = cKDTree(ctr)
om = np.array([np.r_[1, np.array(b[2], float).reshape(-1, 2).mean(0)] for b in omap["build"]]) @ X; e, k = tb.query(om); style = {kk: b for b, dd, kk in zip(omap["build"], e, k) if dd < 12}
build = []
for n, b in enumerate(bs):
    o = b["outline"]; c = ctr[n]; area = abs(sum(a[0] * q_[1] - q_[0] * a[1] for a, q_ in zip(o, o[1:] + o[:1]))) / 2; u = unsure.get(b["id"]); eave, ridge = (u["guess"]["eave"], u["guess"]["ridge"]) if u else (b["eave"], b["ridge"]); s = style.get(n); y = dict(s[3]) if s and len(s) > 3 else {}
    y.pop("hide", None); dd, j = tnew.query(c)
    if area < 9 or dd < W_[j] + 2: continue
    y["h"] = round(max(1.9, eave - b["base"]), 1); y["y"] = b["base"]; y["r"] = round(max(0, ridge - eave), 1) if b["roof"] in ("gable", "hip") else 0
    kind = s[0] if s else {"detached": "detached", "terrace": "house", "garage": "garage", "barn": "barn", "shed": "shed", "greenhouse": "greenhouse", "school": "commercial", "residential": "apartments", "apartments": "apartments", "hotel": "apartments", "commercial": "commercial", "retail": "commercial"}.get(b["use"], "commercial" if area > 420 else "garage" if area < 45 else "yes")
    if b["roof"] == "flat" and area > 90: y["flat"] = 1
    if b["roof"] == "complex": y["r"] = round(min(4.5 if area > 500 else 3.2, max(1.2, ridge - eave)), 1)
    if b["roof"] == "shed": y["r"] = round(min(1.6, ridge - eave), 1)
    build.append([kind, s[1] if s else "", [round(v, 1) for p in o for v in p], y])
print("buildings %d, %d with what the older map knew about them" % (len(build), len(style)))

# ---- the ride's files
road = old["road"]; TT = lambda v: r1(T(v)); centre = [[0, 10030, "double"]]; two = [[a, b, k] for a, b, k in road["centre"] if k != "oneway"]
centre = [[TT(a), TT(b), k] for a, b, k in two if b <= 10030 or a >= 70600]; centre += [[r1(JL), r1(turn[0][1]), "rev"], [r1(turn[0][1]), r1(JR), "oneway"]]
gaps = []; i = 0; lone = lane | np.array([any(a - 6 < d < b + 6 for a, b in turn) for d in kd]); lone[-1] = False
while i < N:
    if lone[i]:
        j = i
        while j + 1 < N and lone[j + 1]: j += 1
        if j > i: gaps.append([r1(kd[i]), r1(kd[j])])
        i = j
    i += 1
R = {"name": old["name"], "theme": old["theme"], "flat": False, "scan": ride + "-scan.bin", "pts": [[round(float(v), 2) for v in p] for p in P], "bank": [round(float(v) * 1000) for v in lean], "half": R_w, "hwy": [r1(turn[0][1]), r1(turn[2][0])], "lane": old["lane"], "signs": [],
     "turns": [list(t) for t in turn] + [[r1(hair[0] - 2), r1(hair[1] + 2)]], "fine": [[r1(hair[0]), r1(hair[1]), "u"]], "back": back, "road": {"edge": [[0, r1(turn[0][1]), "one"], [r1(turn[0][1]), r1(JR), "right"], [r1(JR), r1(L) + 5, "one"]], "centre": centre, "gaps": gaps}, "props": {"decks": decks, "over": over, "wires": wires, "signs": []}}
M = {k: v for k, v in omap.items() if k not in ("dem", "fine", "levels", "runs")}
ob = np.array([[1, omap["box"][a], omap["box"][b]] for a in (0, 1) for b in (2, 3)]) @ X; park = [["parking", [[r1(v) for p in a["outline"] for v in p]]] for a in sides["areas"] if a["kind"] == "parking"]
M.update(box=[r1(ob[:, 0].min()), r1(ob[:, 0].max()), r1(ob[:, 1].min()), r1(ob[:, 1].max())], roads=roads, water=[], areas=park, build=build, nodes=[], poles=[], turns=[], junctions=[], scene={"items": items, "crowd": crowd, "trees": [], "crops": [], "mown": [[0, 1330, 1], [0, 1330, -1]], "poles": []})
nm = {}; M["names"] = [[TT(a) if a else 0, TT(b), t] for a, b, t in omap["names"]]; M["names"][-1][1] = r1(L) + 5; M["names"] = [x for n in M["names"] for x in ([n[:1] + [r1(JL), n[2]], [r1(JL), r1(turn[0][1]), "Voie de service, Route 117"]] if n[2] == "Montée Ryan" and n[0] < 5000 else [[r1(turn[0][1])] + n[1:]] if n[2] == "Route 117 Nord" else [n])]; R["names"] = old.get("names", [])
M["credit"] = "Ground, trees and buildings: contains information licensed under the Open Government Licence - Canada (Natural Resources Canada; Agriculture and Agri-Food Canada). Tree kinds: contains modified Copernicus Sentinel data 2024-2025. Roadside details noted from photos by Mapillary contributors, CC BY-SA 4.0."

# ---- trees
TX = []
for t in I["tiles"]:
    if "t" not in t["files"]: continue
    k = (t["ix"], t["iz"]); raw = gzip.open(B + "t/%d_%d.bin" % k).read(); m = struct.unpack("<I", raw[:4])[0]; a = np.frombuffer(raw[4:4 + 4 * m], "<u2"); o = np.frombuffer(raw[4 + 4 * m:], np.uint8).reshape(4, m); TX.append(np.c_[a[:m] * .1 + k[0] * 512, a[m:] * .1 + k[1] * 512, o[0] * .25, o[1] * .1, o[2], o[3], np.full(m, k[0]), np.full(m, k[1])])
Tr = np.concatenate(TX); n0 = len(Tr); e, j = tnew.query(Tr[:, :2]); Tr = Tr[(e > W_[j] + .9) & ~((e < 22) & (Tr[:, 3] < .8))]
seg = src[src.index("con = {}\n"):src.index("CON, BRO =")]; exec(seg)
tout = tnew; exec(src[src.index("CON, BRO ="):src.index("# ---- brooks:")].replace("notes[\"length_km\"] * 500", "9e9"))

# ---- one file; sloping rivers as level pieces
blobs, LL = [], []
def add(raw): blobs.append(raw); return len(raw)
lev = {w_["index_in_water"]: w_["pieces"] for w_ in J(ADD + "water_levels.json")["water"]}; wat = []
for n, w_ in enumerate(I["water"]):
    if len(w_["outline"]) < 3: continue
    if w_["height"] is not None: wat.append({"height": w_["height"], "outline": w_["outline"], "holes": w_.get("holes") or []})
    else: wat += [{"height": p["level"], "outline": p["outline"], "holes": p.get("holes") or []} for p in lev.get(n, []) if len(p["outline"]) > 2]
dry = cKDTree(C[~deck]); dn = np.where(~deck)[0]; n1 = len(wat)
def onroad(w_): dd, j = dry.query(dens(w_["outline"] + w_["outline"][:1], 3)); return (dd < W_[dn[j]] + 1.5).sum() > 2 or any(cv2.pointPolygonTest(np.array(w_["outline"], np.float32).reshape(-1, 1, 2), (float(p[0]), float(p[1])), False) > 0 for p in C[~deck][::4] if abs(p[0] - w_["outline"][0][0]) < 900 and abs(p[1] - w_["outline"][0][1]) < 900)
gone = [w_ for w_ in wat if onroad(w_)]; wat = [w_ for w_ in wat if not any(w_ is g_ for g_ in gone)]; print("water pieces %d, %d dropped because they lie on the road:" % (len(wat), len(gone)), [(r1(kd[tnew.query(np.mean(g_["outline"], 0))[1]]), g_["height"]) for g_ in gone])
z = src[src.index("def wet(ix, iz):"):src.index("head = gz(")]; exec(z)
head = gz(json.dumps({"tiles": LL, "far": far, "water": [[w_["height"], w_["outline"], w_["holes"]] for w_ in wat], "build": [], "crop": {"x0": float(x0), "z0": float(z0), "w": int(g.shape[1]), "h": int(g.shape[0]), "n": add(gz(g.tobytes()))}}, separators=(",", ":")).encode())
open(OUT + ride + "-scan.bin", "wb").write(b"SCN1" + struct.pack("<I", len(head)) + head + b"".join(blobs))
json.dump(R, open(OUT + ride + ".json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); json.dump(M, open(OUT + ride + "-map.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
for f in ("-scan.bin", ".json", "-map.json"): print(ride + f, os.path.getsize(OUT + ride + f) // 1024, "KB")
import collections; print(collections.Counter(t[0] for t in items), "roads", len(roads), "wires", len(wires), "gaps", len(gaps), "over", len(over)); print("back", back[:40])
