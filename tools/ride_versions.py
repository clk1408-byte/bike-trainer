#!/usr/bin/env python3
"""Each course has a version. Riders and laps on different versions are never mixed, so the number must go up when the line changes.
tools/ride_versions.py           checks that no line changed under the same number (also run by the automatic tests)
tools/ride_versions.py --raise   gives every changed ride the next number, here and in its ride file (then run tools/build.sh)"""
import hashlib, json, os, sys
H = os.path.dirname(os.path.abspath(__file__)); F = H + "/ride_versions.json"; W = H + "/../android/assets/world/"

def line(r):
    """the course to the nearest 2 m, every 50 m: small repairs of the data keep the number, another way to ride does not"""
    return hashlib.sha256(json.dumps([len(r["pts"]) // 20] + [[round(p[0] / 2), round(p[1] / 2)] for p in r["pts"][::10]]).encode()).hexdigest()[:16]

if __name__ == "__main__":
    V = json.load(open(F)); bad = []
    for ride, v in V.items():
        r = json.load(open(W + ride + ".json", encoding="utf-8")); now = line(r)
        if now != v["line"] or r.get("version") != v["version"]:
            if "--raise" not in sys.argv: bad.append(ride); continue
            if v["line"] and now != v["line"]: v["version"] += 1
            v["line"] = now; r["version"] = v["version"]; json.dump(r, open(W + ride + ".json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); print(ride, "is now version", v["version"])
    if "--raise" in sys.argv: json.dump(V, open(F, "w"), indent=1); open(F, "a").write("\n")
    if bad: sys.exit("The course line of %s changed. Run tools/ride_versions.py --raise, then tools/build.sh." % ", ".join(bad))
    print("Ride versions:", ", ".join("%s %d" % (k, v["version"]) for k, v in V.items()))
