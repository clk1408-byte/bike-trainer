#!/usr/bin/env python3
"""Nothing stands on the road you ride. The maps the towns are made from put some lamps, walls, cars and house corners on it
(mostly where a side street's things reach across the course). Small things there are taken away, walls get a gap, and a
house is moved back. dutch_kit.py calls clear() for the rides that need it; run by hand it repairs a ride that is already built:
tools/road_clear.py pollenca"""
import gzip, json, os, struct, sys
import numpy as np
from scipy.spatial import cKDTree

# how far each thing reaches from its own middle, in metres
POINTS = {"lamp": .25, "bollard": .15, "bench": .8, "bin": .35, "abri": 1.2, "rack": .8, "c": 1.0, "b": 1.0, "palm": .3, "umb": 1.2}
LINES = {"wall": 2, "q": 3}   # numbers per point in the packed line, which is the last item
EDGE, HOUSE = .15, .5   # free room beside the road; a house has shutters and balconies
IN_LANE = .3   # a building with more than this part of it in a side road stands in the road (less is the map being a little out)


class Road:
    def __init__(s, pts, half):
        P = np.array(pts, float)[:, :2]; d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; t = np.arange(0, d[-1], .25)
        s.q = np.c_[np.interp(t, d, P[:, 0]), np.interp(t, d, P[:, 1])]; s.h = np.interp(t, d, np.array(half, float) / 100); s.t = cKDTree(s.q); s.wide = s.h.max()

    def room(s, p):
        """metres from each point to the edge of the road (below 0: on it), and the nearest spot of the middle line"""
        p = np.atleast_2d(p); d, i = s.t.query(p); r = d - s.h[i]
        for k in np.flatnonzero(r < s.wide + 3):   # another pass of the course may be wider
            j = s.t.query_ball_point(p[k], s.wide + 6)
            if j:
                e = np.hypot(*(s.q[j] - p[k]).T) - s.h[j]; a = int(np.argmin(e)); r[k], i[k] = e[a], j[a]
        return r, s.q[i]


def along(P, step):
    l = np.hypot(*np.diff(P[:, :2], axis=0).T); d = np.r_[0, np.cumsum(l)]; t = np.unique(np.r_[d, np.arange(0, d[-1], step)])
    return np.stack([np.interp(t, d, P[:, k]) for k in range(P.shape[1])], 1)


def clear(road, D, o, count):
    """one square's block D, whose places are in tenths of a metre from the corner o"""
    o = np.asarray(o, float)
    for k, reach in POINTS.items():
        if k not in D: continue
        r, _ = road.room(o + np.array([q[:2] for q in D[k]]) / 10); keep = [q for q, v in zip(D[k], r) if v >= reach + EDGE]
        count[k] = count.get(k, 0) + len(D[k]) - len(keep); D[k] = keep
    for k, n in LINES.items():
        if k not in D: continue
        out = []
        for q in D[k]:
            P = np.array(q[-1], float).reshape(-1, n).cumsum(0) / 10
            if len(P) < 2: out.append(q); continue
            A = along(P, .5); r, _ = road.room(o + A[:, :2]); bad = r < EDGE + .25
            if not bad.any(): out.append(q); continue
            count[k] = count.get(k, 0) + 1
            ends = np.flatnonzero(np.diff(np.r_[0, (~bad).astype(int), 0])).reshape(-1, 2)
            for a, b in ends:
                if b - a < 3: continue
                v = np.round(A[a:b] * 10).astype(int); keep = [0] + [i for i in range(1, len(v) - 1) if i % 4 == 0 or abs((v[i, 0] - v[i - 1, 0]) * (v[i + 1, 1] - v[i, 1]) - (v[i, 1] - v[i - 1, 1]) * (v[i + 1, 0] - v[i, 0])) > 3] + [len(v) - 1]
                out.append(q[:-1] + [[int(x) for x in np.diff(v[keep], axis=0, prepend=[[0] * n]).ravel()]])
        D[k] = out
    if "hedge" in D:   # closed outlines; one that reaches the road is left out
        keep = []
        for q in D["hedge"]:
            F = np.array(q, float).reshape(-1, 2).cumsum(0) / 10
            if road.room(o + along(np.vstack([F, F[:1]]), .5))[0].min() >= EDGE: keep.append(q)
        count["hedge"] = count.get("hedge", 0) + len(D["hedge"]) - len(keep); D["hedge"] = keep
    if "h" in D:
        out = []
        for q in D["h"]:
            F = np.array(q[10], float).reshape(-1, 2).cumsum(0) / 10; moved = np.zeros(2)
            for turn in range(6):
                A = along(np.vstack([F, F[:1]]) + moved, .4); r, m = road.room(o + A); i = int(np.argmin(r))
                if r[i] >= HOUSE: break
                v = o + A[i] - m[i]; l = np.hypot(*v)
                if l < .05: v = o + F.mean(0) + moved - m[i]; l = np.hypot(*v) or 1
                moved = moved + v / l * (HOUSE - r[i] + .1)
            else:
                count["house taken away"] = count.get("house taken away", 0) + 1; continue
            if moved.any():
                s = np.round(moved * 10).astype(int); count["house moved"] = count.get("house moved", 0) + 1
                q = list(q); q[5] += int(s[0]); q[6] += int(s[1]); q[10] = list(q[10]); q[10][0] += int(s[0]); q[10][1] += int(s[1])
            out.append(q)
        D["h"] = out
    return D


def houses(road, build, side):
    """the list of buildings at the head of a ride's scan (Death Road): one that stands in a side road (given as [width, line]) is taken
    away, one that reaches the road you ride is moved back. A roof on posts may span the road."""
    from shapely.geometry import LineString, Polygon
    lanes = [LineString(np.array(p).reshape(-1, 2)).buffer(w / 2, cap_style=2) for w, p in side if len(p) > 2]; out = []; count = {}
    for b in build:
        if b["use"] != "roof":
            F = np.array(b["outline"], float); g = Polygon(F).buffer(0)
            if any(g.intersection(l).area > IN_LANE * g.area for l in lanes):
                count["taken out of a side road"] = count.get("taken out of a side road", 0) + 1; continue
            moved = np.zeros(2)
            for turn in range(6):
                A = along(np.vstack([F, F[:1]]) + moved, .4); r, m = road.room(A); i = int(np.argmin(r))
                if r[i] >= HOUSE: break
                v = A[i] - m[i]; moved = moved + v / (np.hypot(*v) or 1) * (HOUSE - r[i] + .1)
            if moved.any():
                count["house moved"] = count.get("house moved", 0) + 1; b = dict(b, outline=np.round(F + moved, 2).tolist())
                if b.get("ridge_line"): b["ridge_line"] = np.round(np.array(b["ridge_line"]) + moved, 2).tolist()
        out.append(b)
    return out, count


pack = lambda D: gzip.compress(json.dumps(D, separators=(",", ":")).encode(), 9, mtime=0)


def repair(ride, W):
    R = json.load(open(W + ride + ".json", encoding="utf-8")); road = Road(R["pts"], R["half"]); path = W + ride + "-scan.bin"; b = open(path, "rb").read()
    assert b[:4] == b"SCN1"; n = struct.unpack("<I", b[4:8])[0]; head = json.loads(gzip.decompress(b[8:8 + n])); pos = 8 + n; out = []; count = {}
    if head.get("build"):
        side = [(r[0], r[3]) for r in json.load(open(W + ride + "-map.json", encoding="utf-8"))["roads"]]
        head["build"], n2 = houses(road, head["build"], side); count.update(n2)
    # the blocks lie in the order they were added: square by square, then the far ground
    for e in head["tiles"]:
        for g in ("g8", "g2", "g1", "t", "d"):
            if g not in e: continue
            blob = b[pos:pos + e[g]]; pos += e[g]
            if g == "d":
                D = json.loads(gzip.decompress(blob)); was = json.dumps(D); clear(road, D, (e["x"] * 512, e["z"] * 512), count)
                if json.dumps(D) != was: blob = pack(D); e[g] = len(blob)
            out.append(blob)
    h = gzip.compress(json.dumps(head, separators=(",", ":")).encode(), 9, mtime=0)
    open(path, "wb").write(b"SCN1" + struct.pack("<I", len(h)) + h + b"".join(out) + b[pos:])
    print(ride, {k: v for k, v in count.items() if v})


if __name__ == "__main__":
    for ride in sys.argv[1:] or ["pollenca"]: repair(ride, os.path.dirname(os.path.abspath(__file__)) + "/../android/assets/world/")
