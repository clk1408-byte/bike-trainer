"""Places along a course that survive a change of the line. A place is written as "lat,lon>heading": the spot, and the way the course goes there
(so out and back are told apart). When a course goes past twice the same way, "#2" follows. "start", "start-900" and "end+5" are what they say.
Line(xy, geo).name(d) -> place;  Line(xy, geo).at(place) -> metres along the course. remap() does it for everything in a ride's files."""
import math
import numpy as np
PAIR = ("fence", "lot", "seeds", "dash", "hatch", "cliff", "barrier")   # scene items with a from and a to

class Line:
    def __init__(s, xy, geo):
        s.xy = np.asarray(xy, float)[:, :2]; s.v = np.diff(s.xy, axis=0); s.l = np.hypot(*s.v.T); s.d = np.r_[0, np.cumsum(s.l)]; s.len = float(s.d[-1]); s.geo = geo; s.h = np.degrees(np.arctan2(s.v[:, 0], -s.v[:, 1])) % 360
    def point(s, d): return np.array([np.interp(d, s.d, s.xy[:, k]) for k in (0, 1)])
    def ll(s, x, z):
        p = np.array([s.geo.ll(x, z)]).T.astype(float); return s._fine(x, z, p)
    def _fine(s, x, z, p):   # geo.ll rounds to 0.1 m: two more digits
        a, b = float(p[0, 0]), float(p[1, 0])
        for _ in range(3): q = s.geo.xz(a, b)[0]; a += (q[1] - z) / 110900; b += (x - q[0]) / (111300 * math.cos(math.radians(a)))
        return round(a, 7), round(b, 7)
    def spots(s, x, z, h=None, near=30.):
        """every time the course goes past, in the given direction: [(metres, off)]"""
        p = np.array([x, z]); t = np.clip(((p - s.xy[:-1]) * s.v).sum(1) / np.maximum(s.l ** 2, 1e-9), 0, 1); e = np.hypot(*(s.xy[:-1] + t[:, None] * s.v - p).T); ok = e < near
        if h is not None: ok &= abs((s.h - h + 180) % 360 - 180) < 60
        k = np.where(ok)[0]; r = []
        for q in np.split(k, np.where(np.diff(s.d[k]) > 60)[0] + 1) if len(k) else []: i = q[np.argmin(e[q])]; r.append((float(s.d[i] + t[i] * s.l[i]), float(e[i])))
        return r
    def name(s, d):
        d = float(d)
        if d <= .05: return "start" if d > -.05 else "start%+.10g" % round(d, 1)
        if d >= s.len - .05: return "end" if d < s.len + .05 else "end%+.10g" % round(d - s.len, 1)
        x, z = s.point(d); i = min(int(np.searchsorted(s.d, d, "right")) - 1, len(s.h) - 1); h = round(s.h[i]) % 360; la, lo = s.ll(x, z); l = s.spots(x, z, h); m = [k for k, q in enumerate(l) if abs(q[0] - d) < 4]
        best = min(range(len(l)), key=lambda k: l[k][1] + (k > 0) * 8)
        return "%.7f,%.7f>%d" % (la, lo, h) + ("" if m and best == m[0] else "#%d" % (m[0] + 1) if m else "?")
    def at(s, t):
        if not isinstance(t, str): raise ValueError("not a place: %r" % (t,))
        for w, b in (("start", 0.), ("end", s.len)):
            if t.startswith(w): return b + float(t[len(w):] or 0)
        t, _, n = t.partition("#"); a, _, h = t.partition(">"); la, lo = map(float, a.split(",")); x, z = s.geo.xz(la, lo)[0]; l = s.spots(x, z, float(h) if h else None)
        if not l: raise ValueError("the course does not go past %s that way" % t)
        return l[int(n) - 1][0] if n else min(l, key=lambda q: q[1] + (q is not l[0]) * 8)[0]

def remap(R, M, f):
    """every distance in a ride file and a map file through f"""
    def each(l, *ks):
        for t in l or []:
            for k in ks: t[k] = f(t[k])
    def own(o, k):
        if o and o.get(k): o[k] = [f(v) for v in o[k]]
    p = R.get("props") or {}; each(R.get("names"), 0, 1); each(R.get("looks"), 0); own(R.get("site"), "lane"); each(p.get("rails"), 0, 1); each(p.get("signs"), 0); each(p.get("edge"), 0, 1); each(p.get("bare"), 0, 1)
    for k in ("turn", "ring", "hwy"): own(R, k)
    each(R.get("back"), 0, 1, 2); each(R.get("fine"), 0, 1); each(R.get("turns"), 0, 1)
    for k in ("edge", "centre", "gaps", "bare"): each((R.get("road") or {}).get(k), 0, 1)
    each(M.get("names"), 0, 1); each(M.get("turns"), 0); s = M.get("scene") or {}
    for t in s.get("items") or []: each([t], *((1, 2) if t[0] in PAIR else (1,)))
    each(s.get("crowd"), 0); each(s.get("crops"), 0, 1); each(s.get("mown"), 0, 1)
    for row in s.get("poles") or []: each(row, 0)
