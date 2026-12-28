"""scene.json (everything found, with its source) and report.md (what is real, what is guessed, what is missing)."""
import json, os
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
NOT_USED = [("Weather wind", "you ruled it out"), ("Constant birdsong", "you ruled it out"), ("Street photos (Mapillary)", "needs an account key, and judging them needs a person or Claude"), ("Bird call recordings (Xeno-canto)", "many are not free to use"), ("Plant trait and soil databases", "too coarse, or nothing in the app could show the difference")]

def write(out, ctx, s, lap, scan_bytes):
    C1, H1, W1, tags, loop = lap
    by = {r["name"]: r for r in ctx.sources}; got = lambda k: k in ctx.data
    scene = {"name": ctx.name, "line": ctx.how, "month": ctx.month, "summary": s, "sources": ctx.sources, "notes": ctx.notes,
             "found": {k: ctx.data.get(k) for k in ("species", "weather", "sun", "population", "satellite", "landmarks") if got(k)}, "land_cover_share": {k: round(v, 3) for k, v in ctx.share.items()},
             "from": {"course": ctx.how, "heights": s["heights_from"], "width": "map tags, else by kind of road", "side_roads": "osm", "buildings": "osm" + (" + Overture" if got("buildings") else ""), "water": "osm" + (" + WorldCover" if got("landcover") else ""),
                      "trees": "laser surface" if got("elevation") and ctx.data["elevation"].surface else "canopy map" if got("canopy") else "land cover" if got("landcover") else "none", "traffic": "estimated from kind of road and population", "animals": "species sightings + land cover", "season_and_sky": "weather history"}}
    json.dump(scene, open(os.path.join(out, "scene.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    L = ["# %s: draft ride" % ctx.name, "",
         "%.2f km (%d lap%s of %.2f km), %d m of climbing, %d to %d m above the sea. Line: %s. Month: %s." % (s["length_km"], s["laps"], "s" if s["laps"] > 1 else "", s["lap_km"], s["climb_m"], s["lowest_m"], s["highest_m"], ctx.how, MONTHS[ctx.month - 1]), ""]
    if ctx.notes or any(r["status"] == "failed" for r in ctx.sources):
        L += ["## Look at these", ""] + ["- **%s failed:** %s" % (r["name"], r["found"]) for r in ctx.sources if r["status"] == "failed"] + ["- " + n for n in ctx.notes] + [""]
    real = ["The line: %s" % ctx.how + (", moved onto the middle of the mapped road" if got("osm") else ""), "Heights: %s" % s["heights_from"]]
    if got("osm"): real += ["%d side roads and paths, %d guard rails, %d power lines, %d bridges on the course and %d over it (open map)" % (s["side_roads"], s["guard_rails"], s["power_lines"], s["bridges_on_course"], s["bridges_over"]), "%d building outlines near the road" % s["buildings"]]
    if s["water_pieces"]: real.append("Water: %d pieces, from the open map and the satellite land cover" % s["water_pieces"])
    if s["trees"]: real.append("Trees: %d drawn where crowns were measured or woods mapped%s" % (s["trees"], " (%d found; the far ones are thinned so a phone can draw them)" % s["trees_found"] if s["trees_found"] > s["trees"] else ""))
    guess = ["Road width: from the map's width or lanes, else usual for that kind of road", "Building heights without a tag, all roofs and all colours", "Tree kinds tree by tree (%d%% conifer overall%s)" % (round(s["conifer_share"] * 100), ", from species sightings" if got("species") else ", a plain guess"),
             "Traffic: %.1f km of the ride has cars; how many comes from the kind of road%s" % (s["cars_km"], " and %d people per km2" % ctx.data["population"]["per_km2"] if got("population") else " (no population figure)"), "People on foot: only where a path or pavement is mapped beside the road (%.1f km)" % s["walk_km"],
             "Animals: %s" % (", ".join(s["animals"]) + " in wooded stretches, because they have been seen there" if s["animals"] else "none (none of the ones the app can draw has been seen, or there are no woods, or sightings could not be read)")]
    missing = []
    if s["off_map_share"] > .02: missing.append("%d%% of the line is on no mapped road" % round(s["off_map_share"] * 100))
    for k, v in (("lamps", "street lamps"), ("benches", "benches"), ("traffic_signs", "traffic signs and lights")):
        if s[k]: missing.append("%d %s are mapped beside the road; the draft can't draw them yet" % (s[k], v))
    missing += ["Real signs, building looks, fences, kerbs, road markings and surface colours: these need photos and a person", "The sky and light are the app's own for the season; the sun is not placed", "Runners and inline skaters, and the things that make the place itself (see landmarks)"]
    L += ["## Real data", ""] + ["- " + t for t in real] + ["", "## Guessed", ""] + ["- " + t for t in guess] + ["", "## Missing", ""] + ["- " + t for t in missing] + [""]
    L += ["## Worth building by hand", ""]
    lm = ctx.data.get("landmarks") or []
    L += ["- %s (%s), %d m from the road at km %.1f" % (q["name"], q["what"] or "sight", q["m_from_road"], q["at_km"]) for q in lm[:15]] or ["- Nothing found in the data."]
    L += ["", "## Season, sky and life", ""]
    if got("weather"):
        w = ctx.data["weather"]; L.append("- Usual %s: %d to %d C, cloud %d%%, clear days %d%%, wet days %d%%, snow days %d%%." % (MONTHS[ctx.month - 1], w["low_c"], w["high_c"], w["cloud_percent"], w["clear_days_percent"], w["wet_days_percent"], w["snow_days_percent"]))
    if got("sun"): L.append("- Sun at noon on the 15th: %d degrees up." % ctx.data["sun"]["noon"]["height_deg"])
    if got("satellite"): L.append("- Greenness on %s: %.2f (above 0.55 lush, under 0.35 dry or bare)." % (ctx.data["satellite"]["date"], ctx.data["satellite"]["greenness"]))
    if got("species"):
        for g, label in (("Mammalia", "Animals"), ("Aves", "Birds"), ("Plantae", "Plants")):
            l = ctx.data["species"].get(g) or []
            if l: L.append("- %s seen nearby: %s." % (label, ", ".join(q["name"] for q in l[:10])))
    L.append("- Sounds: the app makes them from who is near (cars, bikes, people, animals); nothing constant is added.")
    L += ["", "## Sources", "", "| Source | Result | What it gave |", "|---|---|---|"] + ["| %s | %s | %s |" % (r["name"], r["status"], r["found"].replace("|", "/")) for r in ctx.sources]
    L += ["", "Left out on purpose: " + "; ".join("%s (%s)" % p for p in NOT_USED) + ".", "", "Credits: " + ". ".join(ctx.credits) + ".", "", "Draft file: %.1f MB of ground, trees and water." % (scan_bytes / 1e6), ""]
    open(os.path.join(out, "report.md"), "w", encoding="utf-8").write("\n".join(L))
