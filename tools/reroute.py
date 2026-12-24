"""Puts stretches of a course back on the mapped road: the way a rider may go, along one-way lanes and counter-clockwise round a roundabout."""
import heapq
import numpy as np
hyp = lambda v: np.hypot(v[..., 0], v[..., 1]); arc = lambda p: np.r_[0, np.cumsum(hyp(np.diff(np.asarray(p)[:, :2], axis=0)))]
NO = ("path", "footway", "cycleway", "steps", "track", "railway", "pedestrian")
def graph(lines, near, r=260):
    V, E = [], {}; key = {}
    def node(p):
        k = (round(p[0], 1), round(p[1], 1))
        if k not in key: key[k] = len(V); V.append(p)
        return key[k]
    for l in lines:
        if l["kind"] in NO: continue
        q = np.array(l["line"], float)
        if hyp(q - near).min() > r: continue
        one = l["oneway"]; closed = hyp(q[0] - q[-1]) < 1 and arc(q)[-1] < 220
        if not one: # a piece of a ring that lost its one-way mark: both its ends touch one-way pieces that go on along the same circle
            one = bool(l.get("ring"))
        pts = [q[0]]
        for a, b in zip(q, q[1:]): n = max(1, int(hyp(b - a) / 3)); pts += [a + (b - a) * k / n for k in range(1, n + 1)]
        for a, b in zip(pts, pts[1:]):
            i, j, d = node(a), node(b), float(hyp(b - a)); E.setdefault(i, []).append((j, d))
            if not one: E.setdefault(j, []).append((i, d))
    V = np.array(V)   # map pieces that end a step short of each other still meet
    for i in range(len(V)):
        if i not in E:
            for j in np.where((hyp(V - V[i]) < 4) & (hyp(V - V[i]) > 0))[0]: E.setdefault(i, []).append((int(j), float(hyp(V[j] - V[i])) + 1))
    return V, E
def route(lines, a, b, da, db):
    """from a to b; da, db: the way the course heads there"""
    V, E = graph(lines, (np.asarray(a) + b) / 2)
    def pick(p, h, out):
        best = None
        for i in np.argsort(hyp(V - p))[:60]:
            if hyp(V[i] - p) > 14: break
            for j, d in E.get(int(i), []) if out else [(k, d) for k in E for j_, d in E[k] if j_ == i]:
                t = (V[j] - V[i]) if out else (V[i] - V[j]); c = float(t @ h) / max(d, 1e-6); s = hyp(V[i] - p) + 12 * (1 - c)
                if c > .5 and (best is None or s < best[0]): best = (s, int(i))
        return best[1] if best else int(np.argmin(hyp(V - p)))
    s, g = pick(np.asarray(a, float), da, True), pick(np.asarray(b, float), db, False); D = {s: 0}; prev = {}; h = [(0, s)]
    while h:
        d, i = heapq.heappop(h)
        if i == g: break
        if d > D[i]: continue
        for j, w in E.get(i, []):
            if d + w < D.get(j, 1e9): D[j] = d + w; prev[j] = i; heapq.heappush(h, (d + w, j))
    if g not in D: raise SystemExit("no way through from %s to %s" % (a, b))
    p = [g]
    while p[-1] != s: p.append(prev[p[-1]])
    return V[p[::-1]]
def uturn(p, q, h, g, n=9):
    """a round turn from p (heading h) to q (heading g)"""
    q0 = q; q = q - g * max(0, (p - q) @ h)   # both ends level with each other, so that the bend is a half circle
    k = .67 * max(hyp(q - p), 9); t = np.linspace(0, 1, n)[1:-1, None]; a, b = p + h * k, q - g * k; r = (1 - t) ** 3 * p + 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3 * q; m = int(hyp(q0 - q) // 5); return np.vstack([r, *[q + g * 5 * v for v in range(m)]]) if m else r
def splice(P, lines, spans, ground, soft=2.2, turns=()):
    """P: x, z, height every 5 m. spans: metres. Returns the new points and, for each, which old point it came from (-1: new)"""
    kd = arc(P); out, src = [], []; last = 0
    for a, b in sorted([*spans, *turns]):
        i, j = int(np.searchsorted(kd, a)), int(np.searchsorted(kd, b)); ha, hb = P[i, :2] - P[i - 3, :2], P[j + 3, :2] - P[j, :2]
        if (a, b) in turns:
            r = uturn(P[i - 1, :2], P[j + 1, :2], ha / hyp(ha), hb / hyp(hb)); out += list(P[last:i]); src += list(range(last, i)); out += [np.r_[p, ground(*p)] for p in r]; src += [-2] * len(r); last = j + 1; continue
        r = route(lines, P[i, :2], P[j, :2], ha / hyp(ha), hb / hyp(hb)); q = [r[0]]
        for u, v in zip(r, r[1:]):
            if hyp(v - q[-1]) > .3: q.append(v)
        r = np.array(q); d = arc(r); n = max(3, int(round(d[-1] / 5))); t = np.linspace(0, d[-1], n); r = np.c_[np.interp(t, d, r[:, 0]), np.interp(t, d, r[:, 1])]
        while len(r) > 4 and (r[0] - P[i - 1, :2]) @ ha < 1: r = r[1:]
        while len(r) > 4 and (P[j + 1, :2] - r[-1]) @ hb < 1: r = r[:-1]
        print("  course put on the mapped road: %.0f to %.0f m, was up to %.0f m off, %.0f -> %.0f m" % (a, b, max(hyp(r - p).min() for p in P[i:j, :2]), b - a, d[-1]))
        out += list(P[last:i]); src += list(range(last, i)); out += [np.r_[p, ground(*p)] for p in r]; src += [-1] * len(r); last = j + 1
    out += list(P[last:]); src += list(range(last, len(P))); Q = np.array(out); src = np.array(src)
    # soften the joins and the corners, then even steps of 5 m again
    near = np.zeros(len(Q)); new = np.where(src == -1)[0]
    for k in new: near[max(0, k - 6):k + 7] = 1
    w = np.exp(-(np.arange(-6, 7) / soft) ** 2 / 2); w /= w.sum(); S = np.c_[[np.convolve(np.pad(Q[:, k], 6, "edge"), w, "valid") for k in range(3)]].T; Q = np.where(near[:, None] > 0, S, Q)
    d = arc(Q); t = np.arange(0, d[-1], 5.0); idx = np.clip(np.searchsorted(d, t), 0, len(Q) - 1); return np.c_[[np.interp(t, d, Q[:, k]) for k in range(3)]].T, src[idx]
