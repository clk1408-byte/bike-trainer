"""The line of the ride: from a .gpx, or traced on the open map (a named track or road, or through points), then cut every 5 m and ridden in laps."""
import heapq, math, re, unicodedata
import numpy as np
from scipy.spatial import cKDTree
STEP = 5.0

def read_gpx(path):
    """points (lat, lon, height or NaN) and the name in the file"""
    import xml.etree.ElementTree as ET
    r = ET.parse(path).getroot(); tag = lambda e: e.tag.split("}")[-1]
    pts = [e for e in r.iter() if tag(e) == "trkpt"] or [e for e in r.iter() if tag(e) == "rtept"]
    if len(pts) < 2: raise SystemExit("That file has no track or route in it: " + path)
    out = []
    for p in pts:
        ele = next((c.text for c in p if tag(c) == "ele"), None)
        out.append((float(p.get("lat")), float(p.get("lon")), float(ele) if ele else np.nan))
    name = next((c.text for e in r.iter() if tag(e) in ("trk", "rte") for c in e if tag(c) == "name" and c.text), "")
    return np.array(out), name.strip()

def plain(t):
    """a name without accents, hyphens or capitals, to compare"""
    return " ".join(re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFKD", t or "").encode("ascii", "ignore").decode().lower()).split())

def chains(ways):
    """ways joined end to end, following their direction; longest first. ways: [(node ids, oneway)]"""
    left = [list(q) for q, _ in ways]; one = [o for _, o in ways]; used = [False] * len(left); out = []
    order = sorted(range(len(left)), key=lambda i: -len(left[i]))
    for i in order:
        if used[i]: continue
        used[i] = True; c = left[i][:]
        while c[0] != c[-1]:
            j = next((j for j in order if not used[j] and left[j][0] == c[-1]), None)
            if j is not None: c += left[j][1:]; used[j] = True; continue
            j = next((j for j in order if not used[j] and not one[j] and left[j][-1] == c[-1]), None)
            if j is not None: c += left[j][::-1][1:]; used[j] = True; continue
            break
        out.append(c)
    return sorted(out, key=len, reverse=True)

def trace_name(osm, name):
    """the track or road of this name; a closed one if there is one. Returns lat/lon points and the ids of the ways of that name"""
    want = plain(name); N = osm["nodes"]
    hit = [w for w in osm["ways"] if "highway" in w["tags"] and want in {plain(w["tags"].get(k)) for k in ("name", "name:en", "name:fr", "alt_name", "ref")}]
    if not hit: raise SystemExit("The map has no road or track called %r there." % name)
    race = [w for w in hit if w["tags"]["highway"] == "raceway"] or hit
    cs = chains([([n for n in w["nodes"] if n in N], w["tags"].get("oneway") == "yes") for w in race])
    length = lambda c: sum(math.hypot(N[a][0] - N[b][0], (N[a][1] - N[b][1]) * math.cos(math.radians(N[a][0]))) for a, b in zip(c, c[1:]))
    closed = [c for c in cs if c[0] == c[-1]]; best = max(closed or cs, key=length)
    return np.array([(N[n][0], N[n][1], np.nan) for n in best]), {w["id"] for w in race}

def trace_via(osm, frame, via):
    """along mapped roads through the points given, the short way, respecting one-ways"""
    N = osm["nodes"]; G = {}; cost = {"motorway": 4, "trunk": 2, "primary": 1.2, "footway": 2, "steps": 50, "path": 1.6, "service": 1.3, "track": 1.6}
    ids = list({n for w in osm["ways"] if "highway" in w["tags"] for n in w["nodes"] if n in N}); P = frame.xz(*np.array([N[n][:2] for n in ids]).T); X = dict(zip(ids, P))
    for w in osm["ways"]:
        h = w["tags"].get("highway")
        if not h or h in ("proposed", "construction", "motorway"): continue
        q = [n for n in w["nodes"] if n in X]; one = w["tags"].get("oneway") in ("yes", "1", "true") or w["tags"].get("junction") == "roundabout"
        for a, b in zip(q, q[1:]):
            d = float(np.hypot(*(X[a] - X[b]))) * cost.get(h, 1); G.setdefault(a, []).append((b, d))
            G.setdefault(b, []).append((a, d * (30 if one else 1)))
    on = list(G); T = cKDTree(np.array([X[n] for n in on])); stops = []
    for lat, lon in via:
        d, i = T.query(frame.xz(lat, lon)[0])
        if d > 150: raise SystemExit("No mapped road within 150 m of %.5f,%.5f" % (lat, lon))
        stops.append(on[i])
    path = [stops[0]]
    for a, b in zip(stops, stops[1:]):
        dist, back, q = {a: 0}, {}, [(0, a)]
        while q:
            d, u = heapq.heappop(q)
            if u == b: break
            if d > dist[u]: continue
            for v, c in G.get(u, []):
                if d + c < dist.get(v, 1e18): dist[v] = d + c; back[v] = u; heapq.heappush(q, (d + c, v))
        if b not in back and a != b: raise SystemExit("No way by road between two of the points")
        leg = [b]
        while leg[-1] != a: leg.append(back[leg[-1]])
        path += leg[::-1][1:]
    return np.array([(N[n][0], N[n][1], np.nan) for n in path])

def resample(P, extra=None, step=STEP):
    """points every `step` m along P; extra columns come along"""
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; k = np.r_[True, np.diff(d) > .01]; d, P = d[k], P[k]; t = np.linspace(0, d[-1], max(2, int(round(d[-1] / step)) + 1))
    Q = np.c_[np.interp(t, d, P[:, 0]), np.interp(t, d, P[:, 1])]
    return Q, None if extra is None else np.interp(t, d, np.asarray(extra, float)[k])

def smooth(a, n, loop):
    """running mean over 2n+1 points; round the join on a loop"""
    if n < 1: return a
    a = np.asarray(a, float); p = np.concatenate([a[-n - 1:-1], a, a[1:n + 1]]) if loop else np.concatenate([np.repeat(a[:1], n, 0), a, np.repeat(a[-1:], n, 0)])
    w = np.hanning(2 * n + 3)[1:-1]; w /= w.sum()
    return np.convolve(p, w, "valid") if a.ndim == 1 else np.stack([np.convolve(p[:, i], w, "valid") for i in range(a.shape[1])], 1)

def is_loop(C): return float(np.hypot(*(C[0] - C[-1]))) < 40 and len(C) > 60

def snap(C, lines, reach=9.0):
    """move the line onto the middle of the mapped road it runs along. lines: [(N x 2, index)]. Returns line, index of the road under each point (-1: none)"""
    pts, tan, ix = [], [], []
    for n, l in lines:
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(l, axis=0).T))]
        if d[-1] < 2: continue
        t = np.arange(0, d[-1], 2.); q = np.c_[np.interp(t, d, l[:, 0]), np.interp(t, d, l[:, 1])]
        if len(q) > 1: g = np.gradient(q, axis=0); pts.append(q); tan.append(g / (np.hypot(*g.T)[:, None] + 1e-9)); ix += [n] * len(q)
    under = np.full(len(C), -1); off = np.zeros((len(C), 2))
    if not pts: return C, under
    pts, tan, ix = np.concatenate(pts), np.concatenate(tan), np.array(ix); T = cKDTree(pts); g = np.gradient(C, axis=0); g /= np.hypot(*g.T)[:, None] + 1e-9
    _, J = T.query(C, k=min(12, len(pts)), distance_upper_bound=reach)
    for i, near in enumerate(np.atleast_2d(J)):
        for j in near:
            if j < len(pts) and abs(g[i] @ tan[j]) > .8:
                v = pts[j] - C[i]; off[i] = v - (v @ tan[j]) * tan[j]; under[i] = ix[j]; break
    return C + smooth(off, 4, is_loop(C)), under
