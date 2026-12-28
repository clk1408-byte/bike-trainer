"""Plants and animals seen near the route in that month: iNaturalist (with common names) and GBIF.
The app can draw deer, goats, turkeys and chipmunks beside the road, and conifers and leaf trees; the rest goes in the report."""
import json, urllib.parse
NAME, CREDIT = "species", "Species sightings: iNaturalist and GBIF contributors"
GROUPS = {"Mammalia": 359, "Aves": 212, "Plantae": None}

def inat(ctx, box):
    w, s, e, n = box; out = {}
    for g in GROUPS:
        u = "https://api.inaturalist.org/v1/observations/species_counts?" + urllib.parse.urlencode({"nelat": n, "nelng": e, "swlat": s, "swlng": w, "month": ctx.month, "iconic_taxa": g, "quality_grade": "research", "per_page": 60})
        out[g] = [{"name": r["taxon"].get("preferred_common_name") or r["taxon"]["name"], "latin": r["taxon"]["name"], "seen": r["count"], "from": "iNaturalist"} for r in ctx.web.json(u)["results"]]
    return out

def gbif(ctx, box):
    w, s, e, n = box; out = {}
    for g, key in GROUPS.items():
        q = {"decimalLatitude": "%f,%f" % (s, n), "decimalLongitude": "%f,%f" % (w, e), "month": ctx.month, "limit": 0, "facet": "speciesKey", "facetLimit": 15}
        q.update({"classKey": key} if key else {"kingdomKey": 6})
        r = ctx.web.json("https://api.gbif.org/v1/occurrence/search?" + urllib.parse.urlencode(q))
        out[g] = []
        for c in (r["facets"][0]["counts"] if r.get("facets") else []):
            sp = ctx.web.json("https://api.gbif.org/v1/species/%s" % c["name"])
            out[g].append({"name": sp.get("vernacularName") or sp.get("canonicalName"), "latin": sp.get("canonicalName"), "seen": c["count"], "from": "GBIF"})
    return out

def fetch(ctx):
    box = ctx.frame.bbox(ctx.route.C, 2000); out = {g: [] for g in GROUPS}; got = []
    for src, f in (("iNaturalist", inat), ("GBIF", gbif)):
        try:
            for g, l in f(ctx, box).items():
                have = {q["latin"] for q in out[g]}; out[g] += [q for q in l if q["latin"] not in have]
            got.append(src)
        except Exception as e: ctx.note("%s could not be read (%s)." % (src, str(e)[:80]))
    if not got: raise RuntimeError("neither iNaturalist nor GBIF answered")
    ctx.data[NAME] = out
    return "%d mammals, %d birds, %d plants, from %s" % (len(out["Mammalia"]), len(out["Aves"]), len(out["Plantae"]), " and ".join(got))
