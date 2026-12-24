#!/usr/bin/env python3
"""Each course has a version (in tools/rides/<ride>.json). Riders and laps on different versions are never mixed, so the number must go up when the course changes:
when the line moves more than 8 m somewhere, or the length changes by more than 5 m. Smaller repairs keep the number.
tools/ride_versions.py           checks that no course changed under the same number (also run by the automatic tests)
tools/ride_versions.py --raise   gives every changed ride the next number, here and in its ride file (then run tools/build.sh)"""
import json, os, re, sys
H = os.path.dirname(os.path.abspath(__file__)); F = H + "/rides/versions/lines.json"; W = H + "/../android/assets/world/"
RIDES = sorted(f[:-5] for f in os.listdir(H + "/rides") if f.endswith(".json")); version = lambda ride: json.load(open("%s/rides/%s.json" % (H, ride), encoding="utf-8"))["version"]

def mark(r):   # the course every 25 m, and its length
    p = r["pts"]; return {"m": round(sum(((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5 for a, b in zip(p, p[1:])), 1), "xz": [round(v) for q in p[::5] for v in q[:2]]}
def moved(a, b):
    if abs(a["m"] - b["m"]) > 5: return True
    p, q = (list(zip(o["xz"][::2], o["xz"][1::2])) for o in (a, b))
    for i, (x, z) in enumerate(p):
        l = q[max(0, i - 3):i + 5]
        if min(off(x, z, *u, *v) for u, v in zip(l, l[1:])) > 8: return True
    return False
def off(x, z, a, b, c, d): l = (c - a) ** 2 + (d - b) ** 2 or 1; t = max(0, min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / l)); return ((x - a - t * (c - a)) ** 2 + (z - b - t * (d - b)) ** 2) ** .5

if __name__ == "__main__":
    V = json.load(open(F)) if os.path.exists(F) else {}; bad = []
    for ride in RIDES:
        r = json.load(open(W + ride + ".json", encoding="utf-8")); now = mark(r); v = version(ride); old = V.get(ride)
        if old and old["version"] == v == r.get("version") and not moved(now, old): continue
        if "--raise" not in sys.argv: bad.append(ride); continue
        if old and moved(now, old) and v <= old["version"]:
            v = old["version"] + 1; p = "%s/rides/%s.json" % (H, ride); s = open(p, encoding="utf-8").read(); s, n = re.subn(r'("version": *)\d+', r"\g<1>%d" % v, s, count=1); assert n == 1; open(p, "w", encoding="utf-8").write(s)
        V[ride] = {"version": v, **now}; r["version"] = v; json.dump(r, open(W + ride + ".json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); print(ride, "is version", v)
    if "--raise" in sys.argv: os.makedirs(os.path.dirname(F), exist_ok=True); json.dump(V, open(F, "w"), separators=(",", ":"))
    if bad: sys.exit("The course of %s changed. Run tools/ride_versions.py --raise, then tools/build.sh." % ", ".join(bad))
    print("Ride versions:", ", ".join("%s %d" % (k, version(k)) for k in RIDES))
