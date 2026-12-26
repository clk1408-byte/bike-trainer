#!/usr/bin/env python3
"""Builds one ride for the app, the same way for every ride.
Usage: tools/build_ride.py <ride> <folder with the ride data>        then tools/ride_versions.py and tools/build.sh

What it reads:
  tools/rides/<ride>.json          the settings a person decided. Block "app" is for this script (see tools/rides/README.md)
  tools/rides/lines/<ride>.json    the course: latitude and longitude, about every 5 m
  tools/rides/scenes/<ride>.json   what stands along it (signs, fences, crops, road lines, lookouts...), each at a place, never at a distance
  <data>/<ride>/scan, add, cross   the scan package, its additions, its streams and crossings. notes.json: what the photos show (for the trees)
Then tools/pave.py joins the course, side roads and junctions into one pavement."""
import json, math, os, re, subprocess, sys
import numpy as np
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)) + "/"; sys.path.insert(0, HERE)
from ride_places import Line, remap
from scan_kit import J, Scan, arc, dens, hyp, normals, poly_has, r1
OUT = HERE + "../android/assets/world/"

def buildings(sc, app, C, W, looks, fills):
    """measured shapes, with the look the photos gave them"""
    unsure = {u["id"]: u for u in J(sc.ADD + "roofs_unsure.json")["roofs"]}; bs = [x for f in sorted(os.listdir(sc.B + "b")) for x in J(sc.B + "b/" + f)]; ctr = np.array([np.mean(b["outline"], 0) for b in bs]); tb = cKDTree(ctr); tn = cKDTree(C)
    if app["buildings"] == "plain": return [{k: x[k] for k in ("id", "outline", "base", "eave", "ridge", "roof", "ridge_line", "use")} for x in bs]
    town = app["buildings"] == "town"; look = {}; gone = set()
    for x, z, *t in looks.get("known", []): look[int(tb.query([x, z])[1])] = t
    for p in looks.get("left_out", []): gone.add(int(tb.query(p)[1]))
    use = {"detached": "detached", "terrace": "house", "garage": "garage", "barn": "barn", "stable": "barn", "shed": "shed", "greenhouse": "greenhouse", "school": "commercial", "residential": "apartments"} | ({"apartments": "apartments", "hotel": "apartments", "commercial": "commercial", "retail": "commercial"} if town else {}); r = []
    for n, b in enumerate(bs):
        o = b["outline"]; c = ctr[n]; area = abs(sum(a[0] * q[1] - q[0] * a[1] for a, q in zip(o, o[1:] + o[:1]))) / 2; u = unsure.get(b["id"]); eave, ridge = (u["guess"]["eave"], u["guess"]["ridge"]) if u else (b["eave"], b["ridge"]); d, j = tn.query(c)
        if n in gone or area < 9 or d < W[j] + (2 if town else 3) or any(poly_has(f, c) for f in fills): continue
        s = look.get(n) or [None, "", {}]; y = dict(s[2]); y["h"] = round(max(1.9, eave - b["base"]), 1); y["y"] = b["base"]; y["r"] = round(max(0, ridge - eave), 1) if b["roof"] in ("gable", "hip") else 0
        kind = s[0] or use.get(b["use"], ("commercial" if area > 420 else "garage" if area < 45 else "yes") if town else "barn" if area > 230 else "garage" if area < 60 else "yes")
        if b["roof"] == "flat" and area > 90: y["flat"] = 1
        if b["roof"] == "complex": y["r"] = round(min(4.5 if town and area > 500 else 3.2, max(1.2, ridge - eave)), 1)
        if b["roof"] == "shed": y["r"] = round(min(1.6, ridge - eave), 1)
        r.append([kind, s[1], [round(v, 1) for p in o for v in p], y])
    return r + looks.get("added", [])

def widths(sc, L, C, n, off, R, hwy):
    """how wide the firm road is, from its two edges in the scan; narrow where the course is a single lane (ramps, roundabouts, turns)"""
    N = len(C); kd = L.d; tn = cKDTree(C); e = sc.edges; k = np.round(n).astype(int); w = np.array([(e["left_m"][a] + e["right_m"][a]) / 2 if o < .7 and e["left_m"][a] is not None and e["right_m"][a] is not None else np.nan for a, o in zip(k, off)])
    w = np.array([np.nanmedian(w[max(0, i - 8):i + 9]) if np.isfinite(w[max(0, i - 8):i + 9]).any() else np.nan for i in range(N)]); ok = np.isfinite(w); wide = np.clip(np.interp(np.arange(N), np.where(ok)[0], w[ok]), 5.3, 6.9)
    near = np.full(N, 99.)   # how far off the other lanes are
    for i in range(N):
        q = [j for j in tn.query_ball_point(C[i], 40) if abs(j - i) > 24]
        if q: near[i] = hyp(C[q] - C[i]).min()
    turn = [t for t in R["turns"] if not any(t[0] - 9 < f[0] < t[1] + 9 for f in R.get("fine") or [])]; c = {k: (a, b) for a, b, k in reversed(R["road"]["centre"])}; J0, J1 = c["rev"][0], c["oneway"][1]   # where the course leaves the two-way road, and joins it again
    big = np.array([hwy[0] + 5 < d < hwy[1] - 5 and not any(a - 30 < d < b + 30 for a, b in turn[1:-1]) for d in kd]); lane = (near > 2.8) & (near < 26) & ~big & ((kd < J0) | (kd > J1))
    for a, b in turn: lane |= (kd > a - 5) & (kd < b + 5)
    lane |= (kd > J0 - 10) & (kd < J0 + 25); W = np.where(lane, np.minimum(3.9, np.maximum(2.9, np.where(near < 26, near / 2 + .4, 3.9))), wide); h = np.hanning(13)[1:-1]; W = np.convolve(np.pad(W, 5, "edge"), h / h.sum(), "valid")
    lone = lane | np.array([any(a - 6 < d < b + 6 for a, b in turn) for d in kd]); lone[-1] = False; q = np.flatnonzero(np.diff(np.r_[0, lone.astype(int), 0])).reshape(-1, 2); return W, [[r1(kd[a]), r1(kd[b - 1])] for a, b in q if b - a > 1]

def both_ways(L, C, fine):
    """stretches ridden there and back on the same road: [from, to, metres on the way out where 'from' lies]"""
    N = len(C); tn = cKDTree(C); same = np.full(N, -1); r = []; i = 0; tip = [(a + b) / 2 for a, b, k in fine if k == "u"]
    for i in range(N):
        q = [j for j in tn.query_ball_point(C[i], 2.8) if i - j > 40]
        if q: same[i] = min(q, key=lambda j: hyp(C[j] - C[i]))
    i = 0
    while i < N:
        if same[i] < 0: i += 1; continue
        j = i
        while j + 1 < N and same[j + 1] >= 0 and abs(same[j + 1] - same[j] + 1) < 4 and abs((same[i] - same[j + 1]) - (j + 1 - i)) < 2: j += 1
        if j - i > 6: r.append([r1(L.d[i]), r1(L.d[j]), r1(L.d[same[i]])])
        i = j + 1
    return r

def build(ride, data, out=OUT):
    s = J(HERE + "rides/%s.json" % ride); app = s["app"]
    if app.get("package") == "profiles": import profile_kit; return profile_kit.build(ride, s, data.rstrip("/") + "/" + ride + "/", out)
    if app.get("package") == "dutch": import dutch_kit; return dutch_kit.build(ride, s, data.rstrip("/") + "/" + ride + "/", out)
    scene = J(HERE + "rides/scenes/%s.json" % ride); D = data.rstrip("/") + "/" + ride + "/"; sc = Scan(D + "scan", D + "add"); o = sc.index["origin"]; assert (o["E0"], o["N0"]) == (scene["origin"]["E0"], scene["origin"]["N0"]), "the scan has another origin than the scene"
    ll = np.array(J(HERE + "rides/" + s["line"]["file"])["points"], float); C = sc.geo.xz(ll[:, 0], ll[:, 1]); L = Line(C, sc.geo); N = len(C); print("%s: %.0f m, %d points" % (s["name"], L.len, N))
    if abs(L.len / 1000 - s["length_km"]) > .06: print("  LOOK: the settings say %.2f km" % s["length_km"])
    n, off = sc.follow(C); k = np.round(n).astype(int); deck = (off < 6) & sc.deck[k]; nearb = np.array([sc.deck[max(0, a - 5):a + 6].any() for a in k]) & (off < 6)
    H = [float(np.interp(a, np.arange(len(sc.Q)), sc.Q[:, 2])) if e < .7 or b else sc.ground(*p) for p, a, e, b in zip(C, n, off, nearb)]
    lean = np.array([(sc.edges["lean"][a] or 0) if e < 6 else 0 for a, e in zip(k, off)], float); lean = np.convolve(np.pad(lean, 3, "edge"), np.array([1, 2, 3, 4, 3, 2, 1]) / 16, "valid")
    R, M = scene["ride"], scene["map"]
    if scene.get("carving"): v = scene["carving"]; M["carving"] = {k: q for k, q in J(HERE + "rides/carvings/" + v["file"]).items() if k != "about"} | {"view": [[r1(L.at(a)), r1(L.at(b))] for a, b in v["view"]]}   # a carved mountain, and from where to where the camera turns to it
    remap(R, M, lambda p: r1(L.at(p))); R.update(name=s["name"], scan=ride + "-scan.bin", pts=[[round(float(x), 2), round(float(z), 2), round(h, 2)] for (x, z), h in zip(C, H)], bank=[round(float(v) * 1000) for v in lean]); P = R.setdefault("props", {})
    W = np.full(N, float(app.get("edge_m", 6)))
    if app.get("both_ways") == "find": R["back"] = both_ways(L, C, R.get("fine") or [])
    if app.get("widths") == "measured": W, gaps = widths(sc, L, C, n, off, R, R["hwy"]); R["half"] = [int(round(v * 100)) for v in W]; R["road"]["gaps"] = gaps
    elif app.get("widths") == "steps":
        for a, b, w in R.pop("wide"): W[(L.d >= L.at(a) - 1) & (L.d <= L.at(b) + 1)] = w
        W = np.convolve(np.pad(W, 6, "edge"), np.ones(13) / 13, "valid"); R["half"] = [int(round(v * 100)) for v in W]
    elif isinstance(app.get("widths"), (int, float)): W = np.full(N, float(app["widths"])); R["road"]["gaps"] = list(R["road"].get("bare", [])); R["half"] = [int(round(v * 100)) for v in W]
    q = np.flatnonzero(np.diff(np.r_[0, deck.astype(int), 0])).reshape(-1, 2); P["decks"] = [[r1(L.d[a]), r1(L.d[b - 1])] for a, b in q if b - a > 1]
    tn = cKDTree(C); fills = [np.array(j["fill"], float).reshape(-1, 2) / 10 for j in M.get("junctions") or []]
    if app.get("overpasses"):
        P["over"] = []; have = []
        for v in sc.course.get("overpasses") or []:
            m = np.mean(v["line"], 0)
            if any(hyp(m - h) < 20 for h in have): continue
            have.append(m); w = 9.6 if v["kind"] == "tertiary" else 3.4; P["over"].append({"l": v["line"], "y": v["deck_height"], "w": w, "k": "road" if w > 5 else "foot"})
    if app.get("power_lines"):
        P["wires"] = []
        for v in sc.extra["power_lines"]:
            a = np.array(v["line"], float); big = v["kind"] == "line"; q = a if big else dens(a, 40)
            if tn.query(dens(a, 20))[0].min() < (300 if big else 130): P["wires"].append([1 if big else 0, [[r1(p[0]), r1(p[1])] for p, d in zip(q, tn.query(q)[0]) if d < 1500]])
    if app.get("parking") == "map": M["areas"] = [["parking", [[r1(v) for p in a["outline"] for v in p]]] for a in sc.sides["areas"] if a["kind"] == "parking"]
    M.setdefault("roads", []); M["water"] = []; b = buildings(sc, app, C, W, scene.get("buildings") or {}, fills); M["build"] = [] if app["buildings"] == "plain" else b
    T = sc.trees(); n0 = len(T); e, j = tn.query(T[:, :2]); c, d, cr = app["tree_clear"]; ok = (e > W[j] + c) & ~((e < d) & (T[:, 3] < cr))
    if app.get("infill"):
        # [share, from, to]: a height map with a few metres to a pixel shows only the tallest trees of a stand. Smaller ones are put between them, where at least two others stand close
        sh, near, far = app["infill"]; rg = np.random.default_rng(7); kt = cKDTree(T[:, :2]); q = np.where((e > near) & (e < far) & (kt.query(T[:, :2], 3)[0][:, 2] < 14))[0]; q = q[rg.random(len(q)) < sh]
        A = T[q].copy(); an = rg.random(len(q)) * 2 * np.pi; ra = 3 + 4.5 * rg.random(len(q)); A[:, 0] += np.cos(an) * ra; A[:, 1] += np.sin(an) * ra; k = .5 + .42 * rg.random(len(q)); A[:, 2] *= k; A[:, 3] *= .75 + .25 * k
        solid = [np.array(v[2], float).reshape(-1, 2) for v in b if isinstance(v, list)]
        solid += [np.array(a["outline"], float) for a in sc.sides["areas"]] + [np.array(w["outline"], float) for w in sc.extra.get("water", []) if "outline" in w]
        g = (kt.query(A[:, :2])[0] > 2.2) & (tn.query(A[:, :2])[0] > near)
        for f in solid:
            lo, hi = f.min(0), f.max(0)
            for i in np.where(g & (A[:, :2] >= lo).all(1) & (A[:, :2] <= hi).all(1))[0]: g[i] = not poly_has(f, A[i, :2])
        A = A[g]; A[:, 6:8] = np.floor(A[:, :2] / 512); T = np.r_[T, A]; ee, _ = tn.query(A[:, :2]); e = np.r_[e, ee]; ok = np.r_[ok, np.ones(len(A), bool)]
    for f in fills + [np.array(q, float) for q in scene.get("no_trees") or []]: lo, hi = f.min(0), f.max(0); q = np.where(ok & (T[:, :2] >= lo).all(1) & (T[:, :2] <= hi).all(1))[0]; ok[[i for i in q if poly_has(f, T[i, :2])]] = False
    if app.get("trees") == "pines": T[(T[:, 4] == 0), 4] = 1; R["pines"] = 1   # where the satellite can't tell, it is a pine
    T = sc.kinds(T[ok]); ch = 0
    if os.path.exists(D + "notes.json"): T, ch = sc.photo_kinds(T, J(D + "notes.json"), C, int(np.argmin(abs(L.d - R["turn"][0]))) if app.get("out_and_back") else None)
    print("trees: %d of %d, kinds %s, %d told by photos; buildings %d" % (len(T), n0, np.bincount(T[:, 4].astype(int)).tolist(), ch, len(b)))
    sc.write(out + ride + "-scan.bin", T, sc.water(C, W, deck), b if app["buildings"] == "plain" else (), app.get("crops"))
    for f, v in ((".json", R), ("-map.json", M)): json.dump(v, open(out + ride + f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    return R, M, sc

if __name__ == "__main__":
    ride, data = sys.argv[1:3]; build(ride, data); D = data.rstrip("/") + "/" + ride + "/"
    if J(HERE + "rides/%s.json" % ride)["app"].get("package") not in ("profiles", "dutch"): subprocess.run([sys.executable, HERE + "pave.py", ride, "-" if J(HERE + "rides/%s.json" % ride)["app"].get("roads") == "scene" else D + "add/sides.json", D + "cross"], check=True)
    for e in (".json", "-map.json", "-scan.bin"): print("  %-24s %6d KB" % (ride + e, os.path.getsize(OUT + ride + e) // 1024))
