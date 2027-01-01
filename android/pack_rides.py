#!/usr/bin/env python3
"""Takes the rides out of a copy of the app's assets, except one that always works, and writes assets/world/rides.txt:
the files the app downloads when a ride is chosen (Roads.java), with their sizes and fingerprints, and where from.
Usage: pack_rides.py ASSETS_COPY COMMIT [ADDRESS ...]     addresses given replace the usual two (tests)"""
import hashlib, os, sys

INSIDE = "champlain"  # the ride the app opens with and falls back to
W = os.path.join(sys.argv[1], "world"); commit = sys.argv[2]
# The website has the newest files and costs nothing. GitHub keeps the files of exactly this build for ever, so an app
# that wasn't updated still finds its own after a ride has changed.
FROM = sys.argv[3:] or ["https://gpxrideworld.com/", "https://raw.githubusercontent.com/clk1408-byte/bike-trainer/%s/android/assets/world/" % commit]
ENDS = (".json", "-map.json", "-scan.bin")
have = set(os.listdir(W)); rides = sorted(f[:-len("-scan.bin")] for f in have if f.endswith("-scan.bin"))
sets = {k: [k + e for e in ENDS + ("-music.json",) if k + e in have] for k in rides}
sets.update({k + "-up": sets[k] for k in rides if k + "-up.json" in have})  # the other way round: the same files, its own small one stays in the app
assert INSIDE in sets
inside = set(sets.pop(INSIDE))
lines = ["from " + a for a in FROM]
for k, files in sorted(sets.items()):
    for f in files:
        if f not in inside:
            b = open(os.path.join(W, f), "rb").read(); lines.append("%s %s %d %s" % (k, f, len(b), hashlib.sha256(b).hexdigest()))
gone = {f for files in sets.values() for f in files} - inside
mb = sum(os.path.getsize(os.path.join(W, f)) for f in gone) / 1e6
for f in gone: os.remove(os.path.join(W, f))
left = [f for f in os.listdir(W) if f.endswith((".json", ".bin")) and not f.startswith(INSIDE) and not f.endswith("-up.json")]
assert not left, "neither packed nor downloaded: %s" % left
open(os.path.join(W, "rides.txt"), "w").write("\n".join(lines) + "\n")
print("Rides downloaded when chosen: %d (%.0f MB). In the app: %s" % (len(sets), mb, INSIDE))
