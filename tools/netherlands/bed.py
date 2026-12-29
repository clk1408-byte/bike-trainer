"""How far the roadbed reaches to each side of the path: the streets and pavements that lie level with it, on the same embankment or the same bridge.
tools/world_dutch.js and tools/world_scan.js hold the ground, bridge decks, vehicles and people to the path's height that far, so the road beside the
rider does not dip, fold or grow humps out of the laser scan's noise (a bridge or a train over the road, a dike, a ramp).
Usage: python3 bed.py [folder with amsterdam.json and amsterdam-scan.bin]     (default: android/assets/world). Writes dutch.bed into the ride file."""
import gzip, json, os, struct, sys
import numpy as np
import shapely
from shapely.geometry import Polygon

FAR, STEP = 32., .4                        # how far out the roadbed may reach, and how finely it is measured (m)
PAVED = {1, 2, 3, 4, 5, 6, 7, 14, 15}      # asphalt, bricks, tiles, parking, tram rails, gravel, concrete (tools/netherlands/town.py)
GAP = 3.2                                  # a verge or a kerb strip this wide still belongs to the road

def blocks(path):
    """what the scan file holds, square by square"""
    b = open(path, "rb").read(); n = struct.unpack("<I", b[4:8])[0]; head = json.loads(gzip.decompress(b[8:8 + n])); p = 8 + n
    for t in head["tiles"]:
        o = {}
        for k in ("g8", "g2", "g1", "t", "w", "d"):
            if k in t: o[k] = b[p:p + t[k]]; p += t[k]
        yield t["x"], t["z"], o

def grid(z, w):
    r = np.frombuffer(gzip.decompress(z), np.uint8); n = w * w; d = r[:n].astype(np.int64) | r[n:2 * n].astype(np.int64) << 8
    q = np.cumsum(np.cumsum(d.reshape(w, w), axis=1), axis=0) & 0xffff; q = np.where(q > 32767, q - 65536, q) * .05
    q[np.unpackbits(r[2 * n:], bitorder="little")[:n].reshape(w, w) > 0] = np.nan; return q

def ring(l, x0, z0): return np.cumsum(np.array(l, float).reshape(-1, 2), axis=0) / 10 + [x0, z0]

def load(path):
    low, high, decks, ground = [], [], [], {}
    for ix, iz, o in blocks(path):
        if "g1" in o: ground[ix, iz] = grid(o["g1"], 513)
        if "d" not in o: continue
        D = json.loads(gzip.decompress(o["d"])); x0, z0 = ix * 512, iz * 512
        for k, *rs in D.get("p", []):
            if (k % 20 if k > 20 else k) not in PAVED: continue
            r = [ring(q, x0, z0) for q in rs]
            if len(r[0]) < 3: continue
            g = shapely.make_valid(Polygon(r[0], [h for h in r[1:] if len(h) > 2])); (high if k > 20 else low).append(g)
        for l, _ in D.get("k", []):
            q = np.cumsum(np.array(l, float).reshape(-1, 3), axis=0) / 10 + [x0, z0, 0]
            if len(q) > 2: decks.append((shapely.make_valid(Polygon(q[:, :2])), q))
    return low, high, decks, ground

def height(ground, p):
    h = np.full(len(p), np.nan); t = np.floor(p / 512).astype(int)
    for k in set(map(tuple, t)):
        if k not in ground: continue
        m = (t == k).all(1); u = np.clip(np.round(p[m] - np.array(k) * 512).astype(int), 0, 512); h[m] = ground[k][u[:, 1], u[:, 0]]
    return h

def measure(folder, ride="amsterdam"):
    R = json.load(open(folder + ride + ".json", encoding="utf-8")); Q = np.array(R["pts"]); C, Y = Q[:, :2], Q[:, 2]; n = len(C)
    low, high, decks, ground = load(folder + ride + "-scan.bin")
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(C, axis=0).T))]; up = np.zeros(n, bool)
    for a, b in R["props"].get("decks", []): up |= (d >= a - 30) & (d <= b + 30)          # on a bridge, or on the way up to it
    v = np.gradient(C, axis=0); v /= np.hypot(*v.T)[:, None]; N = np.c_[-v[:, 1], v[:, 0]]   # to the right
    off = np.arange(STEP, FAR + .01, STEP); m = len(off); LT, HT, DT = shapely.STRtree(low), shapely.STRtree(high), shapely.STRtree([g for g, _ in decks])
    def inside(tree, p):
        o = np.zeros(len(p), bool); o[tree.query(shapely.points(p), predicate="intersects")[0]] = True; return o
    out = np.zeros((n, 2))
    for side, s in enumerate((-1, 1)):
        P = (C[:, None] + N[:, None] * (off * s)[None, :, None]).reshape(-1, 2); yy = np.repeat(Y, m); U = np.repeat(up, m)
        paved = inside(LT, P); h = height(ground, P)
        # decks: those level with the path belong to its bridge; those well above it are something passing over
        a, b = DT.query(shapely.points(P), predicate="intersects"); level, over = np.zeros(len(P), bool), np.zeros(len(P), bool)
        for i, j in zip(a, b):
            q = decks[j][1]; dy = q[np.argmin(((q[:, :2] - P[i]) ** 2).sum(1)), 2] - yy[i]
            if abs(dy) < 2.6: level[i] = True
            elif dy >= 2.6: over[i] = True
        paved |= U & (inside(HT, P) | level)
        paved, h, level, over = (q.reshape(n, m) for q in (paved, h, level, over))
        roofed = np.array([over[max(0, i - 5):i + 6].any() for i in range(n)])          # a bridge or a railway passes over here
        for i in range(n):
            last = 0.
            for k, o in enumerate(off):
                rel = h[i, k] - Y[i]
                if not up[i] and rel < -2.5: break                                      # another road, down below
                if rel > 2. and not roofed[i] and not level[i, k]: break                # another road, up a bank
                if paved[i, k]: last = o
                elif o - last > GAP: break
            out[i, side] = last
    # one odd spot does not make the roadbed wider or narrower
    for side in (0, 1):
        a = np.array([np.median(out[max(0, i - 3):i + 4, side]) for i in range(n)]); out[:, side] = np.minimum(a, np.array([a[max(0, i - 1):i + 2].min() for i in range(n)]) + 2)
    half = np.array(R["half"]) / 100
    out = np.where(out > half[:, None] + .2, out + .5, 0)
    return R, np.round(out * 10).astype(int)

def write(folder, ride="amsterdam"):
    R, o = measure(folder, ride); R["dutch"]["bed"] = [int(v) for v in o.ravel()]
    json.dump(R, open(folder + ride + ".json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    w = o / 10; print("bed: left median %.1f m, right median %.1f m, widest %.1f m" % (np.median(w[:, 0]), np.median(w[:, 1]), w.max()))

if __name__ == "__main__":
    write(os.path.join(sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__)) + "/../../android/assets/world", ""))
