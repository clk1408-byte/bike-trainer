"""A ride package without a laser scan: cross-sections (profiles) beside the road, an 8 m ground close by and coarser ones further out (the Bolivia package, December 2026).
Writes the same files as build_ride.py. In <ride>-scan.bin a tile near the road carries "p": the page makes its 1 m ground itself, from the block "prof" (tools/world_andes.js)."""
import gzip, json, math, os, struct
import numpy as np
from scipy.spatial import cKDTree
from check_course import Geo
from ride_places import Line
from scan_kit import J, arc, gz, hyp, r1
MAT = ["none", "asphalt", "blocks", "concrete", "gravel", "earth", "grass", "plants", "moss", "rock", "wet_rock", "scree"]

def grid(b, r, c, step=.25):
    n = r * c; u = np.frombuffer(b, np.uint8); d = u[:n].astype(np.uint16) | u[n:2 * n].astype(np.uint16) << 8; h = np.cumsum(np.cumsum(d.reshape(r, c), 0, dtype=np.uint16), 1, dtype=np.uint16).astype(np.int16) * step; q = (n + 7) // 8
    return h, np.unpackbits(u[2 * n:2 * n + q], bitorder="little")[:n].reshape(r, c).astype(bool), u[2 * n + q:].reshape(r, c)
def pack(h, mask, extra):   # h in whole steps
    d = np.diff(np.diff(np.pad(h.astype(np.int32), ((1, 0), (1, 0))), axis=0), axis=1) & 0xffff; return gz((d & 255).astype(np.uint8).tobytes() + (d >> 8).astype(np.uint8).tobytes() + np.packbits(mask.ravel(), bitorder="little").tobytes() + extra.astype(np.uint8).tobytes())
def planes(a): a = np.asarray(a).astype("<u2" if np.asarray(a).min() >= 0 and np.asarray(a).max() > 32767 else "<i2"); b = np.frombuffer(a.tobytes(), np.uint8).reshape(-1, 2); return b[:, 0].tobytes() + b[:, 1].tobytes()

class Profiles:
    """the ground beside the road, from the cross-sections; beyond their outer ends the 8 m ground"""
    def __init__(s, B, shelves=()):
        P = J(B + "profiles.json")["profiles"]; s.P = P; s.d = np.array([p["d_m"] for p in P]); s.c = np.array([p["centre"] for p in P], float); s.o = np.zeros((len(P), 2, 12)); s.h = np.zeros((len(P), 2, 12)); s.m = np.zeros((len(P), 2, 12), np.uint8)
        for i, p in enumerate(P):
            for k, w in enumerate(("left", "right")): q = np.array(p[w], float); s.o[i, k] = np.maximum.accumulate(q[:, 0]); s.h[i, k] = q[:, 1]; s.m[i, k] = [MAT.index(m) for m in p["material_" + w]]
        # a second road beside and below this one: a level shelf in the slope, as wide as that road, sinking away from the join and coming back
        for b in shelves:
            l = np.array(b["line"], float); u = np.linspace(0, 1, 600); la = arc(l); lp = np.stack([np.interp(u * la[-1], la, l[:, k]) for k in (0, 1)], 1)
            for i, p in enumerate(P):
                e = hyp(lp - s.c[i, :2]); j = int(e.argmin()); w = 1 if (lp[j] - s.c[i, :2]) @ np.array(p["right_dir"]) > 0 else 0; r = b["width"] / 2 + .4; o = e[j]
                if not b["from"] < s.d[i] < b["to"] or w != b["right"] or o < s.o[i, w, 0] + r + 1.5: continue
                y = -b["drop"] * min(1, (o - 7) / 8) if o > 7 else 0; O, H, M = s.o[i, w].copy(), s.h[i, w].copy(), s.m[i, w].copy(); ie = s.o[i, w, 0] + .6; outer = O[-1]; f = lambda q: float(np.interp(q, O, H))
                no = np.array([O[0], ie, (ie + o - r) / 2, o - r - .3, o - r, o + r + 1.7, o + r + 6, *np.linspace(o + r + 11, outer, 5)]); nh = np.array([H[0], H[0] - .05, y * .5, y - .05, y, y, min(y - .5, f(o + r + 6)), *(min(y - 1, f(q)) for q in no[7:])])
                k = np.clip(np.searchsorted(O, no), 0, 11); s.o[i, w], s.h[i, w], s.m[i, w] = no, nh, M[k]; s.m[i, w, 3:6] = MAT.index("gravel")
        # a wall never ends in one step: beside a lower place it comes down (or a drop starts) over a few metres, .8 m per metre of road
        for _ in range(2):
            for r in (range(1, len(P)), range(len(P) - 2, -1, -1)):
                q = 1 if r.step < 0 else -1
                for i in r: s.h[i, :, 1:9] = np.minimum(s.h[i, :, 1:9], s.h[i + q, :, 1:9] + s.c[i + q, 2] - s.c[i, 2] + 1 + .8 * abs(s.d[i] - s.d[i + q]))
        a, b = s.c[:-1, :2], s.c[1:, :2]; n = 6; s.dense = np.concatenate([a + (b - a) * f for f in np.arange(n) / n]); s.seg = np.tile(np.arange(len(a)), n); s.tree = cKDTree(s.dense); s.near8 = {}
        for f in os.listdir(B + "n"): k = tuple(int(v) for v in f[:-4].split("_")); s.near8[k] = grid(gzip.open(B + "n/" + f).read(), 65, 65)
        I = J(B + "index.json")["grids"]; s.g = {k: (v, *grid(gzip.open(B + k + ".bin").read(), v["rows"], v["cols"])) for k, v in I.items()}
    def coarse(s, x, z):
        k = (math.floor(x / 512), math.floor(z / 512)); t = s.near8.get(k); L = [((x - k[0] * 512) / 8, (z - k[1] * 512) / 8, t[0], t[1])] if t else []
        L += [((x - v["x0"]) / v["step"], (z - v["z0"]) / v["step"], h, m) for v, h, m, _ in s.g.values()]
        for u, v, h, m in L:
            c, r = int(math.floor(u)), int(math.floor(v))
            if c < 0 or r < 0 or c > h.shape[1] - 2 and u > h.shape[1] - 1 or r > h.shape[0] - 2 and v > h.shape[0] - 1: continue
            c, r = min(c, h.shape[1] - 2), min(r, h.shape[0] - 2)
            if m[r:r + 2, c:c + 2].any(): continue
            a, b = u - c, v - r; return (h[r, c] * (1 - a) + h[r, c + 1] * a) * (1 - b) + (h[r + 1, c] * (1 - a) + h[r + 1, c + 1] * a) * b
        return None
    def ground(s, x, z):
        g = s.coarse(x, z); e, k = s.tree.query([x, z])
        if e > 66: return g
        best = (1e9,)
        for i in {s.seg[k] - 1, s.seg[k], s.seg[k] + 1}:
            if not 0 <= i < len(s.c) - 1: continue
            a, b = s.c[i, :2], s.c[i + 1, :2]; v = b - a; t = min(1, max(0, (np.array([x, z]) - a) @ v / (v @ v))); p = np.array([x, z]) - a - v * t; best = min(best, (float(hyp(p)), i, t, 1 if v[0] * p[1] - v[1] * p[0] > 0 else 0))
        o, i, t, w = best; q = [np.interp(o, s.o[j, w], s.h[j, w]) + s.c[j, 2] for j in (i, i + 1)]; end = s.o[i, w, -1] * (1 - t) + s.o[i + 1, w, -1] * t
        if o > end: return g
        h = q[0] * (1 - t) + q[1] * t; f = min(1, max(0, (o - end + 6) / 6)); f = f * f * (3 - 2 * f); return h * (1 - f) + (g if g is not None else h) * f

def climbs(line, ground):
    """a side road without the bits where the map takes it straight up or down a cliff: real ones do not climb more than 40%"""
    n = max(1, round(line.length / 6)); q = np.array([line.interpolate(k / n, normalized=True).coords[0] for k in range(n + 1)]); h = np.array([v if (v := ground(*p)) is not None else np.nan for p in q]); bad = np.abs(np.diff(h)) / (line.length / n) > .4
    if not bad.any(): return [np.array(line.coords)]
    out = []; a = 0
    for k in [*np.flatnonzero(bad), n]:
        if (k - a) * line.length / n > 30: out.append(q[a:k + 1])
        a = k + 1
    return out
def side_roads(roads, C, W, tunnel, WID, paved_, ground):
    """the other roads of the map, cut where the course's own surface lies, and without the bits of highway that lead into the tunnel (drawn with its mouths)"""
    from shapely.geometry import LineString; from shapely import STRtree; from shapely.ops import unary_union
    band = [LineString(C[i:i + 9]).buffer(float(W[i:i + 9].mean()) - .5, cap_style=2) for i in range(0, len(C) - 1, 8)]; T = STRtree(band); r = []; ends = [np.array(tunnel[0][:2]), np.array(tunnel[-1][:2])]
    for x in roads:
        p = np.array([q[:2] for q in x["line"]], float)
        if x.get("tunnel") or arc(p)[-1] < 90 and any(hyp(p - e).min() < 6 for e in ends): continue
        g = LineString(p); h = T.query(g, "intersects"); g = g.difference(unary_union([band[k] for k in h])) if len(h) else g; w = x["width_m"] or WID.get(x["kind"], 3.5)
        for q in getattr(g, "geoms", [g]):
            for q in climbs(q, ground) if q.geom_type == "LineString" and q.length > 3 else []: r.append([w, 0 if x["surface"] in paved_ or x["kind"] in ("trunk", "primary") else 1, x["name"] or "", [r1(v) for v in q.ravel()]])
    return r

def build(ride, s, D, out):
    B = D + "scan/"; I = J(B + "index.json"); geo = Geo(I); app = s["app"]; 
    mr = {str(r["id"]): r for r in J(B + "map.json")["roads"]}; sh = []
    for x in s["app"].get("shelves", []):
        g = mr[x["map_id"]]; g["width_m"] = x["width"]; g["surface"] = "asphalt"; ds = [q["d_m"] for q in g["joins_course"]]; sh.append(dict(line=[q[:2] for q in g["line"]], width=x["width"], drop=x["drop"], right=1 if x["side"] == "right" else 0, **{"from": min(ds), "to": max(ds)}))
    P = Profiles(B, sh); co = J(B + "course.json"); Q = co["points"]; C = np.array([q[:2] for q in Q], float); L = Line(C, geo); qd = np.array([q[3] for q in Q]); N = len(C); print("%s: %.0f m, %d points" % (s["name"], L.len, N))
    dd = lambda d: r1(np.interp(d, qd, L.d))
    # the course: surfaces, keep side, lines, rails
    surf = []; keep = [[0, 0]]
    for d, q in zip(L.d, Q):
        if not surf or surf[-1][1] != q[6]: surf.append([r1(d), q[6]])
    j = dd(I["old_road_starts_at_d_m"]); keep = [[0, "r"], [j, "l"]]
    lines = [[dd(x["from_d_m"]), dd(x["to_d_m"]), x["lines"]] for x in J(B + "road.json")["stretches"]]; bars = [[x["type"], [[round(v, 1) for v in p[:2]] for p in x["line"]]] for x in J(B + "barriers.json")["barriers"]]
    R = {"name": s["name"], "theme": "forest", "flat": False, "version": s["version"], "scan": ride + "-scan.bin", "pts": [[round(q[0], 2), round(q[1], 2), round(q[2], 2)] for q in Q], "bank": [0] * N, "half": [int(round(q[4] * 50)) for q in Q], "andes": {"surf": surf, "keep": keep, "lines": lines, "bars": bars, "tunnel": co["tunnel"]["line"], "zones": [[z["from_m"], z["to_m"]] for z in J(B + "zones.json")["zones"]], "falls": [{**{k: f[k] for k in ("line", "width_top_m", "width_bottom_m", "threads", "flow_dry")}, "d_m": dd(f["d_m"]), "wet_road": f["wet_road"] and {"from_d_m": dd(f["wet_road"]["from_d_m"]), "to_d_m": dd(f["wet_road"]["to_d_m"]), "across": f["wet_road"]["across"]}} for f in J(B + "waterfalls.json")["waterfalls"]], "signs": [[x["type"], x["text"] or "", *x["xz"], x["height_m"], 1 if "down" in x["faces"] and "coming" not in x["faces"] else 0, 1 if x["side"] == "over the road" else 0] for x in J(B + "signs.json")]},
         "names": [[0, j, "Highway to the old road"], [j, r1(L.len) + 5, "The old road, Camino de la Muerte"]], "looks": [], "props": {"decks": [[dd(b["from_d_m"]), dd(b["to_d_m"])] for b in co["bridges"]]}}
    mp = {**J(B + "map.json"), "roads": list(mr.values())}; WID = {"trunk": 8, "primary": 8, "secondary": 7, "tertiary": 6, "unclassified": 4.5, "residential": 4.5, "track": 3, "service": 4, "path": 1.4, "footway": 1.4}; paved_ = ("asphalt", "paved", "concrete", "paving_stones", "sett")
    M = {"box": [r1(v) for v in (C[:, 0].min(), C[:, 0].max(), C[:, 1].min(), C[:, 1].max())], "roads": side_roads(mp["roads"], C, np.array([q[4] / 2 for q in Q]), co["tunnel"]["line"], WID, paved_, P.ground),
         "water": [], "areas": [], "build": [], "nodes": [], "names": R["names"], "turns": [], "junctions": [], "credit": app["credit"]}
    R["andes"]["streams"] = [[w["width_m"], [r1(v) for q in w["line"] for v in q[:2]]] for w in mp["water"] if w["kind"] in ("stream", "river") and min(hyp(C - q[:2]).min() for q in w["line"]) < 350]
    R["andes"]["beds"] = [[r1(v) for q in a["outline"] for v in q[:2]] for a in mp.get("river_areas", []) if min(hyp(C - q[:2]).min() for q in a["outline"]) < 900]; print("streams %d, river beds %d" % (len(R["andes"]["streams"]), len(R["andes"]["beds"])))
    obj = J(B + "objects.json"); bl = []
    for b in obj["buildings"]:
        e = b["eave"] or b["base"] + (b.get("height_m") or 2.8); bl.append({"id": b["id"], "outline": b["outline"], "base": b["base"], "eave": round(e, 2), "ridge": round(b["ridge"] or e + .9, 2), "roof": "shed" if b["roof"] == "unknown" else b["roof"], "ridge_line": b.get("ridge_line"), "use": b["use"], "colour": b.get("roof_colour")})
    # tiles
    blobs, LL = [], []
    def add(raw): blobs.append(raw); return len(raw)
    touch = {(math.floor((x + a) / 512), math.floor((z + b) / 512)) for x, z in P.dense for a in (-62, 0, 62) for b in (-62, 0, 62)}; nt = 0
    for t in I["tiles"]:
        k = (t["ix"], t["iz"]); h, m, cov = P.near8[k]; base = math.floor(h[~m].min() / 50) * 50 if (~m).any() else 0; assert h[~m].max() - base < 1600; e = {"x": k[0], "z": k[1], "b": base}; T = None
        if "t" in t["files"]:
            raw = gzip.open(B + "t/%d_%d.bin" % k).read(); n = struct.unpack("<I", raw[:4])[0]; a = np.frombuffer(raw[4:4 + 4 * n], "<u2"); o = np.frombuffer(raw[4 + 4 * n:], np.uint8).reshape(4, n); T = a[:n] * .1 + k[0] * 512, a[n:] * .1 + k[1] * 512, o
        can = np.zeros((65, 65)); hh = np.where(m, 0, h - base)
        if T is not None:
            u, v = np.round((T[0] - k[0] * 512) / 8).astype(int), np.round((T[1] - k[1] * 512) / 8).astype(int); np.maximum.at(can, (v, u), T[2][0] / 4 * .8)
        can = np.where((cov == 1) & (can < 3), 6, can); e["g8"] = add(pack(np.round(hh / .05), m, np.clip(np.round(can * 4), 0, 255)))
        if k in touch: e["p"] = 1
        if T is not None:
            y = np.array([P.ground(x, z) for x, z in zip(T[0], T[1])], float); nt += n; e["t"] = add(gz(struct.pack("<I", n) + np.round((T[0] - k[0] * 512) * 10).astype("<u2").tobytes() + np.round((T[1] - k[1] * 512) * 10).astype("<u2").tobytes() + T[2].tobytes())); e["y"] = add(gz(planes(np.clip(np.round((y - base) * 10), 0, 65535).astype(np.int64))))
        LL.append(e)
    far = {}
    for a, b in (("far40", "near30"), ("far120", "far120"), ("far500", "far500")): v = I["grids"][b]; far[a] = {q: v[q] for q in ("x0", "z0", "step", "cols", "rows")} | {"n": add(open(B + b + ".bin", "rb").read())}
    c = np.round(P.c[:, :2] * 20).astype(np.int64); h = np.round((P.c[:, 2] - 2900) * 20).astype(np.int64); o = np.round(P.o * 20).astype(np.int64).reshape(len(c), -1); q = np.round(P.h * 20).astype(np.int64).reshape(len(c), -1); df = lambda a: np.diff(np.vstack([a[:1] * 0, a]), axis=0).T.ravel()
    f4 = lambda a: np.asarray(a, "<f4").tobytes(); raw = f4(P.c[:, 0]) + f4(P.c[:, 1]) + f4(P.c[:, 2]) + f4(P.d) + planes(df(o)) + planes(df(q)) + P.m.reshape(len(c), -1).T.tobytes(); cuts = []   # the short piece of highway between the course and each tunnel mouth, cut into the hill
    for t_ in (co["tunnel"]["line"][0], co["tunnel"]["line"][-1]):
        k = int(np.argmin(hyp(C - t_[:2]))); a_ = C[k]; u = np.array(t_[:2]) - a_; w = u / max(hyp(u), 1e-6); cuts.append([r1(v) for v in (*(a_ - w * 2), Q[k][2], *(np.array(t_[:2]) + w * 1.5), Q[k][2], 4.4)])
    pr = {"n": len(c), "z": add(gz(raw)), "cuts": cuts}
    lakes = [[w["level"], w["outline"], w.get("holes") or []] for w in mp["lakes"] if len(w["outline"]) > 2]
    head = gz(json.dumps({"tiles": LL, "far": far, "prof": pr, "water": lakes, "build": bl}, separators=(",", ":")).encode()); open(out + ride + "-scan.bin", "wb").write(b"SCN1" + struct.pack("<I", len(head)) + head + b"".join(blobs))
    if app.get("other_way"): json.dump({"of": ride, "name": app["other_way"]}, open(out + ride + "-up.json", "w", encoding="utf-8"), ensure_ascii=False)
    for f, v in ((".json", R), ("-map.json", M)): json.dump(v, open(out + ride + f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("trees %d, tiles %d (%d beside the road), profiles %d in %d KB" % (nt, len(LL), sum("p" in e for e in LL), len(c), pr["z"] // 1024))
