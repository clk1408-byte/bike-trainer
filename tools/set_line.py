#!/usr/bin/env python3
"""A new course line for a ride: from a .gpx, or from the course in the scan package. The scene needs no change: it holds places, and lands on the new line by itself.
Usage: tools/set_line.py <ride> <folder with the ride data> [new.gpx]   then build_ride.py. Shows where the line moved, and what no longer finds the course."""
import json, os, re, sys
import numpy as np
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)) + "/"; sys.path.insert(0, HERE)
from ride_places import Line, remap
from scan_kit import J, Scan, arc, hyp
ride, data = sys.argv[1:3]; s = J(HERE + "rides/%s.json" % ride); D = data.rstrip("/") + "/" + ride + "/"; sc = Scan(D + "scan", D + "add"); F = HERE + "rides/" + s["line"]["file"]
C = sc.geo.xz(*np.array(re.findall(r'<trkpt lat="([-\d.]+)" lon="([-\d.]+)"', open(sys.argv[3], encoding="utf-8").read()), float).T) if len(sys.argv) > 3 else sc.Q[:, :2]
C = C[np.r_[True, hyp(np.diff(C, axis=0)) > .05]]; d = arc(C)
if np.median(np.diff(d)) > 5.3 or np.diff(d).max() > 6.5: t = np.linspace(0, d[-1], int(round(d[-1] / 5)) + 1); C = np.c_[np.interp(t, d, C[:, 0]), np.interp(t, d, C[:, 1])]
new = Line(C, sc.geo)
if os.path.exists(F):
    o = np.array(J(F)["points"], float); old = Line(sc.geo.xz(o[:, 0], o[:, 1]), sc.geo); e = cKDTree(C).query(old.xy)[0]; k = np.where(e > 3)[0]; print("%.0f m -> %.0f m" % (old.len, new.len))
    for q in np.split(k, np.where(np.diff(k) > 8)[0] + 1) if len(k) else []: print("  moved up to %4.1f m at km %.2f to %.2f" % (e[q].max(), old.d[q[0]] / 1000, old.d[q[-1]] / 1000))
    sn = J(HERE + "rides/scenes/%s.json" % ride); lost = []
    def f(p):
        try: return new.at(p)
        except ValueError: lost.append((p, round(old.at(p)))); return p
    remap(sn["ride"], sn["map"], f); print("  every place finds the new line" if not lost else "  %d places are more than 30 m from the new line: %s" % (len(lost), lost[:12]))
json.dump({"points": [[round(v, 7) for v in new.ll(*p)] for p in C]}, open(F, "w"), separators=(",", ":")); print("written:", F)
