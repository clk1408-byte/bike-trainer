"""Every building that can be seen from the loop, with its height and shape. Run after convert.py:
python3 tools/park_skyline.py OVERTURE.pkl OUT_DIR     (OVERTURE.pkl from overture.py: Overture Maps buildings and building parts, in the ride's metres)
Heights and outlines come from the open map (in New York mostly the city's own measurements). Towers of the Central Park West
buildings and the Dakota's roof are added by hand (guesses). The buildings listed in FRONTS are passed on as outlines and drawn by hand. Needs numpy."""
import json, math, pickle, sys, zlib
import numpy as np
ov, out = sys.argv[1:3]
O = pickle.load(open(ov, "rb"))
route = json.load(open(out + "/central-park.json")); xz = np.array([q[:2] for q in route["pts"]], float)
eye = np.array([q[2] for q in route["pts"]], float) + 1.3

def area(r): return abs(np.sum(r[:, 0] * np.roll(r[:, 1], -1) - np.roll(r[:, 0], -1) * r[:, 1])) / 2
def simplify(r, tol):
    if len(r) > 1 and np.allclose(r[0], r[-1]): r = r[:-1]
    r = list(r)
    while len(r) > 4:   # drop the corner that matters least, while it matters less than tol
        P = np.array(r); a, b = np.roll(P, 1, 0), np.roll(P, -1, 0); d = b - a
        e = np.abs(d[:, 0] * (P[:, 1] - a[:, 1]) - d[:, 1] * (P[:, 0] - a[:, 0])) / np.maximum(np.hypot(*d.T), .01)
        i = int(np.argmin(e))
        if e[i] > tol: break
        r.pop(i)
    return np.array(r)

def colour(r, h, key):
    q = zlib.crc32(key.encode())
    c = r.get("facade_color")
    if c and len(c) == 7: return int(c[1:], 16), 1 if h > 90 and int(c[5:], 16) > int(c[1:3], 16) + 12 else 0
    m = r.get("facade_material") or ""
    if m == "glass": return [0x7592a4, 0x5f7f96, 0x8ba3b0][q % 3], 1
    if m in ("brick",): return [0x9a5a44, 0xa9694e][q % 2], 0
    if m in ("limestone", "stone", "concrete"): return [0xcfc3a8, 0xbdb6a6][q % 2], 0
    if h > 170: return [0x7f98ab, 0x66839b, 0x98aab4, 0x55697c][q % 4], 1
    if h > 60: return [0xcbbd9f, 0xb89c7c, 0xa4664e, 0xd6cfc0, 0x8f9fab, 0xc2aa88][q % 6], 0
    return [0xa4664e, 0x8e5a45, 0xc4ae8c, 0xd3c9b5, 0x7d5443, 0xb9a488][q % 6], 0

parts = {}
for p in O["building_part"]: parts.setdefault(p["building_id"], []).append(p)
SPECIAL = {"The San Remo": (64, 2, 122), "The Majestic": (66, 2, 105), "The Century": (66, 2, 105), "El Dorado": (64, 2, 105), "The Beresford": (52, 3, 72), "The Dakota": None, "Guggenheim Museum": None}
# buildings modelled one by one from photos (world_park_fronts.js): the start of the open map's id -> which model
FRONTS = {"61e025db": "majestic", "d170e9ae": "dakota", "9f8d18c5": "langham", "044bf859": "sanremo", "6171e468": "kenilworth",
          "891b1ad2": "church", "e322031d": "historical", "afc7bd3f": "museum"}
fronts = []
B = []   # h, base, colour, glass, roof (0 flat, 1 point, 2 dome), roof height, ring
def add(ring, h, lo, col, glass, roof=0, rh=0): B.append([float(h), float(lo), col, glass, roof, float(rh), ring])
for r in O["building"]:
    name = r.get("name") or ""
    if name == "Guggenheim Museum": continue   # drawn by hand in world_park.js
    h = r.get("height") or (r.get("num_floors") or 0) * 3.2 or 9.0
    ring = r["rings"][0]; a = area(ring)
    key = FRONTS.get(r["id"][:8]) or ("beresford" if name == "The Beresford" else None)
    if key:
        q = simplify(ring, 1.6 if key == "museum" else .9)
        if np.sum(q[:, 0] * np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1) * q[:, 1]) < 0: q = q[::-1]
        fronts.append([key, round(float(h), 1)] + [round(float(v), 1) for v in q.ravel()])
        add(ring, h, 0, None, 0); continue   # still hides what is behind it
    if name in SPECIAL and h > 40:
        if name == "The Dakota":
            add(ring, 34, 0, 0xb39a78, 0); add(ring, 51, 34, 0x5f8272, 0, 1, 17); continue
        base, n, top = SPECIAL[name]; add(ring, base, 0, 0xc9b79a if name != "The Century" else 0xb8a384, 0)
        c = ring.mean(0); u, s, vt = np.linalg.svd(ring - c); long_, short = vt[0], vt[1]
        if long_[1] < 0: long_ = -long_
        if short[0] < 0: short = -short          # towards the park (east)
        t = (ring - c) @ long_; e = (ring - c) @ short; half, deep = (t.max() - t.min()) / 2, (e.max() - e.min()) / 2
        for k in ([-1, 1] if n == 2 else [-1, 0, 1]):
            m = c + long_ * k * half * .5 + short * deep * (.35 if k else -.2); w = min(8.0, deep * .5)
            sq = lambda g: np.array([m + long_ * i * g + short * j * g for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
            add(sq(w), top - 14, base, 0xc9b79a, 0); add(sq(w * .7), top - 6, top - 14, 0xd8cbb2, 0); add(sq(w * .5), top + 6, top - 6, 0x7fa393, 0, 2 if name != "The Beresford" else 1, 12)
        continue
    if h > 50 and np.hypot(*(ring.mean(0) - route["park"]["marks"]["plaza"])) < 45:   # the white château with its green roof
        add(ring, h - 14, 0, 0xe8e4da, 0); add(ring, h - 12, h - 14, 0x6f9c87, 0, 1, 12); continue
    pp = parts.get(r["id"]) if r.get("has_parts") else None
    if pp:
        covered = 0
        for i, p in enumerate(pp):
            ph = p.get("height") or (p.get("num_floors") or 0) * 3.2
            if not ph: continue
            ring_p = p["rings"][0]; covered += area(ring_p)
            col, gl = colour(p if p.get("facade_color") or p.get("facade_material") else r, h, r["id"])
            shape = p.get("roof_shape") or "flat"
            rs = 2 if shape in ("dome", "onion") else 1 if shape in ("pyramidal", "cone") else 0
            add(ring_p, ph, min(p.get("min_height") or 0, ph - .5), col, gl, rs, (p.get("roof_height") or min(12, ph * .1)) if rs else 0)
        if covered >= a * .6: continue
        h = min(h, 25)
    col, gl = colour(r, h, r["id"]); add(ring, h, 0, col, gl)

# what can be seen: from a point every 40 m, nearest first, against the skyline of everything nearer
BINS = 1440; seen = np.zeros(len(B), bool); closest = np.full(len(B), 1e9)
cent = np.array([b[6].mean(0) for b in B]); rad = np.array([np.hypot(*(b[6] - c).T).max() for b, c in zip(B, cent)])
top = np.array([b[0] for b in B]); ground = float(np.median(eye)) - 1.3
pts = [np.asarray(b[6]) for b in B]
for v in range(0, len(xz), 8):
    p = xz[v]; dist = np.hypot(*(cent - p).T); near = dist - rad
    cand = np.where((near < 3800) & ((top + ground - eye[v]) / np.maximum(dist, 1) > .02))[0]
    cand = cand[np.argsort(near[cand])]; horizon = np.full(BINS, -1.0)
    for i in cand:
        d = pts[i] - p; ang = np.arctan2(d[:, 1], d[:, 0]); mid = math.atan2(cent[i][1] - p[1], cent[i][0] - p[0])
        rel = (ang - mid + math.pi) % (2 * math.pi) - math.pi
        lo, hi = (rel.min() + mid) / (2 * math.pi) * BINS, (rel.max() + mid) / (2 * math.pi) * BINS
        k = np.arange(math.floor(lo), math.ceil(hi) + 1) % BINS
        far = max(8, np.hypot(*d.T).min()); el = (ground + top[i] - eye[v]) / far
        if (el > horizon[k] + .004).any():
            seen[i] = True; closest[i] = min(closest[i], max(0, near[i]))
        k2 = np.arange(math.ceil(lo), math.floor(hi)) % BINS
        if len(k2) and B[i][1] < 3: horizon[k2] = np.maximum(horizon[k2], el)

rows, tris = [], 0
for i, (h, lo, col, gl, rs, rh, ring) in enumerate(B):
    if not seen[i] or col is None: continue
    d = closest[i]; a = area(ring)
    if d > 400 and a < 80 and h < 100: continue
    if d > 900 and h < 45 or d > 1800 and h < 80: continue
    q = simplify(ring, .8 if d < 250 else 2.5 if d < 900 else 5.0)
    if len(q) < 3: continue
    if np.sum(q[:, 0] * np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1) * q[:, 1]) < 0: q = q[::-1]   # all go the same way round
    # walls that face no part of the road are never seen; nor are flat roofs well above it
    e = np.roll(q, -1, 0) - q; nrm = np.c_[e[:, 1], -e[:, 0]]; mid = q + e / 2
    mask = "".join("1" if ((xz[::4] - m) @ n > 0).any() else "0" for m, n in zip(mid, nrm))
    lid = 1 if rs == 0 and h < 24 else 0
    tris += mask.count("1") * 2 + (len(q) - 2) * lid + (len(q) if rs else 0)
    rows.append([round(h, 1), round(lo, 1), col, gl, rs, round(rh, 1), mask, lid] + [round(float(v), 1) for v in q.ravel()])
print("buildings and parts", len(B), "seen", int(seen.sum()), "kept", len(rows), "triangles", tris)
route["park"]["blocks"] = rows
route["park"]["fronts"] = fronts
print("modelled by hand:", " ".join(sorted(f[0] for f in fronts)))
open(out + "/central-park.json", "w", encoding="utf-8").write(json.dumps(route, ensure_ascii=False, separators=(",", ":")))
m = json.load(open(out + "/central-park-map.json")); m["build"] = []
open(out + "/central-park-map.json", "w", encoding="utf-8").write(json.dumps(m, ensure_ascii=False, separators=(",", ":")))
