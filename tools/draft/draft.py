#!/usr/bin/env python3
"""From a route to a rideable draft, with one command and without Claude.

  python draft.py ride.gpx                                     a recorded or drawn route
  python draft.py --track "Circuit Gilles Villeneuve" --near 45.50,-73.53 --laps 5
  python draft.py --via "40.768,-73.981;40.797,-73.949;40.768,-73.981" --name "Central Park" --laps 2
  python draft.py                                              asks
  python preview.py drafts/NAME                                ride it in the browser, or take pictures (--pictures)

It writes drafts/NAME/: NAME-ride.json (the draft), scene.json (all it found, with where each thing came from) and report.md.
Nothing in the app or in its rides is changed."""
import argparse, datetime, json, os, re, sys, time, traceback
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import geo, route, pack, report, sources
from sources import osm as osm_source

class Line:
    def __init__(s, C, ele, laps):
        s.lap, s.lap_ele, s.laps = C, ele, laps
        s.C = np.concatenate([C] + [C[1:]] * (laps - 1)); s.ele = np.concatenate([ele] + [ele[1:]] * (laps - 1)); s.D = np.r_[0, np.cumsum(np.hypot(*np.diff(s.C, axis=0).T))]

class Context:
    def __init__(s, name, frame, line, web, month):
        s.name, s.frame, s.route, s.web, s.month = name, frame, line, web, month
        s.data, s.sources, s.notes, s.credits, s.share = {}, [], [], [], {}
    def note(s, t):
        if t not in s.notes: s.notes.append(t); print("    note: " + t)

def month_of(v):
    if v is None: m = datetime.date.today().month; return m if 5 <= m <= 10 else 7
    names = {"spring": 5, "summer": 7, "autumn": 10, "fall": 10, "winter": 1}
    return names.get(v.lower(), None) or int(v)

def the_line(a, web):
    """the frame and the line of one lap, from the .gpx or from the map"""
    own = None   # for a named track: the map's ways that are it, so nothing running beside it is taken for it
    if a.gpx:
        P, title = route.read_gpx(a.gpx); name = a.name or title or os.path.splitext(os.path.basename(a.gpx))[0]; how = "the .gpx file " + os.path.basename(a.gpx)
    elif a.track:
        name = a.name or a.track
        if a.near:
            lat, lon = map(float, a.near.split(",")); d = .03; o = osm_source.area(web, (lon - d * 1.4, lat - d, lon + d * 1.4, lat + d))
        else:
            q = '[out:json][timeout:120];way["highway"]["name"="%s"];(._;>;);out;' % a.track.replace('"', "")
            try: j = web.json("https://overpass-api.de/api/interpreter", data={"data": q}, timeout=180)
            except Exception as e: raise SystemExit("The map could not be searched by name (%s). Add --near LAT,LON, a place close to it." % str(e)[:80])
            o = {"nodes": {e["id"]: (e["lat"], e["lon"], {}) for e in j["elements"] if e["type"] == "node"}, "ways": [{"id": e["id"], "nodes": e["nodes"], "tags": e.get("tags") or {}} for e in j["elements"] if e["type"] == "way"]}
        P, own = route.trace_name(o, a.track); how = "traced on the map: " + a.track
    else:
        via = [tuple(map(float, p.split(","))) for p in a.via.split(";") if p.strip()]; name = a.name or "Traced ride"
        la, lo = np.array(via).T; o = osm_source.area(web, (lo.min() - .012, la.min() - .009, lo.max() + .012, la.max() + .009))
        frame = geo.Frame(*via[0]); P = route.trace_via(o, frame, via); how = "traced on the map through %d points" % len(via)
    frame = geo.Frame(P[0, 0], P[0, 1]); XZ = frame.xz(P[:, 0], P[:, 1]); ele = P[:, 2]
    if np.isfinite(ele).any(): ele = np.interp(np.arange(len(ele)), np.where(np.isfinite(ele))[0], ele[np.isfinite(ele)])
    else: ele = np.zeros(len(P)) * np.nan
    C, ele = route.resample(XZ, ele)
    if a.reverse: C, ele = C[::-1], ele[::-1]
    if len(C) < 40: raise SystemExit("That route is too short to ride (under 200 m).")
    length = (len(C) - 1) * route.STEP * a.laps
    if length > 150000: raise SystemExit("That is %.0f km: more than this draft builder is made for (150 km)." % (length / 1000))
    line = Line(C, ele, a.laps); line.ways = own
    return name, frame, line, how

def slug(t): return re.sub(r"[^a-z0-9]+", "-", route.plain(t)).strip("-") or "ride"

def build(a):
    out = None; web = geo.Web(a.cache)
    print("The route ..."); name, frame, line, how = the_line(a, web)
    out = a.out or os.path.join("drafts", slug(name)); os.makedirs(out, exist_ok=True)
    ctx = Context(name, frame, line, web, month_of(a.month)); ctx.how = how
    print("  %s: %.2f km in %d lap(s)" % (name, line.D[-1] / 1000, a.laps))
    import importlib
    skip = set((a.skip or "").split(","))
    for key in sources.ORDER:
        t = time.time(); rec = {"name": key, "status": "left out", "found": "", "credit": ""}
        ctx.sources.append(rec)
        if key in skip: continue
        print("%s ..." % key, flush=True)
        try:
            mod = importlib.import_module("sources." + key); rec["found"] = mod.fetch(ctx); rec["status"] = "read"; rec["credit"] = mod.CREDIT
            if mod.CREDIT: ctx.credits.append(mod.CREDIT)
        except Exception as e:
            rec["status"] = "failed"; rec["found"] = "%s: %s" % (type(e).__name__, str(e)[:160]); ctx.data.pop(key, None)
            if a.verbose: traceback.print_exc()
        print("  %s: %s (%.0f s)" % (rec["status"], rec["found"], time.time() - t), flush=True)
    if "osm" not in ctx.data: ctx.note("The open map could not be read: no buildings, side roads or water from it, and the line is not moved onto the road.")
    print("Building ...")
    ride, mp, scan, summary, lap = pack.build(ctx, tree_room=a.trees)
    s = slug(name)
    open(os.path.join(out, s + "-ride.json"), "w", encoding="utf-8").write(json.dumps({"pack": 1, "name": name, "route": ride, "map": mp}, ensure_ascii=False, separators=(",", ":")))
    report.write(out, ctx, summary, lap, len(scan))
    print("Done: %s\n  %s-ride.json (%.1f MB), report.md, scene.json\nRide it:  python %s %s" % (out, s, os.path.getsize(os.path.join(out, s + "-ride.json")) / 1e6, os.path.join(HERE, "preview.py"), out))
    return out

def ask(a):
    v = input("Drag a .gpx file here, or type the name of a track or road: ").strip().strip('"')
    if v.lower().endswith(".gpx"): a.gpx = v
    else:
        a.track = v; a.near = input("A place close to it, as latitude,longitude (Enter to search the whole world): ").strip() or None
    a.laps = int(input("Laps [1]: ").strip() or 1); a.name = input("Name of the ride (Enter for the file's or the track's): ").strip() or None

def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("gpx", nargs="?"); p.add_argument("--track", help="name of a track or road on the map"); p.add_argument("--near", help="lat,lon near the track"); p.add_argument("--via", help="'lat,lon;lat,lon;...': along the roads through these")
    p.add_argument("--laps", type=int, default=1); p.add_argument("--reverse", action="store_true"); p.add_argument("--name"); p.add_argument("--month", help="1-12, or spring, summer, autumn, winter")
    p.add_argument("--out"); p.add_argument("--cache", default=os.path.join("drafts", ".cache")); p.add_argument("--skip", help="sources to leave out, with commas: " + ",".join(sources.ORDER)); p.add_argument("--trees", type=int, default=110000, help="most trees to draw"); p.add_argument("--verbose", action="store_true")
    a = p.parse_args(argv)
    if not (a.gpx or a.track or a.via): ask(a)
    if a.laps < 1 or a.laps > 40: raise SystemExit("Laps: 1 to 40.")
    build(a)

if __name__ == "__main__": main()
