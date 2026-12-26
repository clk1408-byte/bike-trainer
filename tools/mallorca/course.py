"""The course: the middle of the road, its width, surface and height, where the rider keeps, and which parts are ridden there and back.
python3 course.py            first step. Writes course.json and line.npy"""
from ml import *
import land
P, _, w, k = _M = __import__("ml")._M; P = flip(P); n = len(P); NO, WY, RL = osm(); tg = [WY[k[i]][1] for i in w]
def along(p): return np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
# the two places where the route turns on the spot
E = np.gradient(P, axis=0); hd = np.arctan2(E[:, 1], E[:, 0]); turn = []
for i in range(20, n - 20):
    a, b = P[i] - P[i - 6], P[i + 6] - P[i]; c = a @ b / (np.hypot(*a) * np.hypot(*b) + 1e-9)
    if np.hypot(*(P[i + 5] - P[i - 5])) < 9 and (not turn or i - turn[-1][0] > 20): turn.append([i, 0])
    if turn and i - turn[-1][0] < 12:
        q = np.hypot(*(P[i + 5] - P[i - 5]))
        if q < turn[-1][1] or not turn[-1][1]: turn[-1] = [i, q]
turn = [i for i, _ in turn]; print("turns at km", [round(i * .005, 2) for i in turn])
# even out the corners, but not across a turn
S = P.copy(); cuts = [0, *turn, n]
for a, b in zip(cuts, cuts[1:]): S[a:b] = nd.gaussian_filter1d(P[a:b], 1.1, axis=0, mode="nearest")
# the way back lies exactly on the way out where both use one road
kd = cKDTree(S); D = np.zeros((n, 2)); own = np.zeros(n, bool); back = np.full(n, -1.)
for i in range(turn[0], n):
    q = [j for j in kd.query_ball_point(S[i], 11) if j < i - 1 and back[j] < 0 and E[j] @ E[i] < -.7 * np.hypot(*E[i]) * np.hypot(*E[j])]
    if not q: continue
    j = min(q, key=lambda j: np.hypot(*(S[j] - S[i]))); best = None
    for a in (j - 1, j):
        if a < 0 or a + 1 >= n: continue
        v = S[a + 1] - S[a]; t = np.clip((S[i] - S[a]) @ v / (v @ v + 1e-9), 0, 1); p = S[a] + v * t; e = np.hypot(*(p - S[i]))
        if best is None or e < best[0]: best = (e, p, a + t)
    D[i] = best[1] - S[i]; back[i] = best[2]
on = back >= 0; on = nd.binary_opening(nd.binary_closing(on, iterations=2), iterations=6) & (back >= 0)
idx = np.flatnonzero(on); near = idx[np.clip(np.searchsorted(idx, np.arange(n)), 0, len(idx) - 1)]; prev = idx[np.clip(np.searchsorted(idx, np.arange(n)) - 1, 0, len(idx) - 1)]
C = S.copy()
for i in range(turn[0], n):
    if on[i]: C[i] = S[i] + D[i]; continue
    for j in (near[i], prev[i]): f = abs(i - j) / 14; C[i] += D[j] * (0 if f >= 1 else .5 + .5 * np.cos(np.pi * f))
# points 5 m apart again
def even(v): d = along(C); m = np.r_[True, np.diff(d) > 1e-3]; s = np.linspace(0, d[-1], int(round(d[-1] / 5)) + 1); return np.interp(s, d[m], v[m]) if v.dtype.kind == "f" else v[m][np.abs(np.searchsorted(d[m], s, side="left").clip(0, m.sum() - 1))]
d0 = along(C); T = [d0[i] for i in turn]; C2 = np.c_[even(C[:, 0]), even(C[:, 1])]; on2 = even(on.astype(int)); w2 = even(np.asarray(w)); tg = [WY[k[i]][1] for i in w2]; n = len(C2); d = along(C2); print("km %.2f" % (d[-1] / 1000), "largest step", np.hypot(*np.diff(C2, axis=0).T).max().round(1), "there and back %.0f%%" % (on2.mean() * 100))
# width and where the rider keeps, from the kind of road
half, keep, one, kind = np.zeros(n), np.zeros(n), np.zeros(n, int), []
for i, t in enumerate(tg):
    h, nm, o = t.get("highway"), t.get("name", ""), t.get("oneway") == "yes"; main = "2220" in t.get("ref", "") and h in ("secondary", "primary") and not o; kind.append("main" if main else h)
    half[i] = (3.9 if "lemanya" in nm else 4.7) if main else 3.3 if o and "asseig" in nm or o and "londres" in nm.lower() else 3.1 if h in ("secondary", "tertiary") and not o else 2.9 if o and h != "residential" else 2.6 if h in ("residential", "secondary_link") else 2.3
    if "ictòria" in nm: half[i] = 2.8
    if "width" in t:
        try: half[i] = np.clip(float(t["width"]) / 2, 2, 5)
        except ValueError: pass
    one[i] = o; keep[i] = half[i] - .95 if main else half[i] * (.5 if not o else .45)
sm = lambda v, s: nd.gaussian_filter1d(nd.median_filter(v, 9, mode="nearest"), s, mode="nearest"); half, keep = sm(half, 3), sm(keep, 4)
# one height for one spot, whichever way it is ridden: first the ground along the road, smoothed, then the way back takes the way out's
g = land.raw(C2[:, 0], C2[:, 1]); y = np.maximum(nd.median_filter(g, 9, mode="nearest"), 1.25); hill = np.clip((nd.gaussian_filter1d(y, 30) - 5) / 12, 0, 1); y = nd.gaussian_filter1d(y, 14, mode="nearest") * (1 - hill) + nd.gaussian_filter1d(y, 11, mode="nearest") * hill
t0 = cKDTree(C2)
def calm(y):   # no steeper than 13 %
    for _ in range(4000):
        s = np.diff(y); e = s - np.clip(s, -.65, .65)
        if abs(e).max() < .005: break
        y = y.copy(); y[:-1] += e * .3; y[1:] -= e * .3
    return y
y = calm(y)
o = np.flatnonzero(~on2.astype(bool) | (np.arange(n) < T[0] / 5)); q = cKDTree(C2[o])
for _ in range(3):
    m = np.array([np.mean(y[l]) for l in t0.query_ball_point(C2, 4.)]); y = nd.gaussian_filter1d(m, 1.5, mode="nearest")
y = calm(y); r1, i1 = q.query(C2); r2 = (on2 > 0) & (r1 < 5) & (np.arange(n) > T[0] / 5); y = np.where(r2, y[o][i1], y); y = np.maximum(y, 1.2)
runs = lambda v: np.flatnonzero(np.diff(np.r_[0, np.asarray(v, int), 0])).reshape(-1, 2)
B = []
for a, b in runs(on2):
    r, j = t0.query(C2[a:b], k=8, distance_upper_bound=9); f = [min([int(e) for e in row if e < n and e < a + (0 if a * 5 > T[0] + 60 else 0) + i and abs(e - (a + i)) > 2] or [-1]) for i, row in enumerate(j)]; B.append([round(a * 5 + 0., 1), round((b - 1) * 5., 1), round(float(max(f)) * 5, 1)])
json.dump(dict(origin=[E0, N0], points=[[round(float(v), 2) for v in (*c, a)] for c, a in zip(C2, y)], half=[round(float(v), 2) for v in half], keep=[round(float(v), 2) for v in keep], surface=[1] * n, edge=[[1, 1]] * n, cycle=[0] * n, oneway=[int(v) for v in one], deck=[0] * n, main=[int(k == "main") for k in kind], turns=[round(t, 1) for t in T], back=B, names=[t.get("name", "") for t in tg]), open(OUT + "course.json", "w"))
np.save(OUT + "line.npy", np.c_[C2, y, half])
sl = np.diff(y) / 5; print("heights", y.min().round(1), y.max().round(1), "climb", np.maximum(0, np.diff(y)).sum().round(), "steepest", (abs(sl).max() * 100).round(1), "back", B)
