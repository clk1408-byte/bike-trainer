#!/usr/bin/env python3
"""The park quartet's four songs, chosen by Christian: recordings by Kevin MacLeod (incompetech.com), CC BY 4.0, see
credits/sounds.md. Cuts an excerpt of each, long enough for a rider going by, mono with soft ends, and writes
android/assets/world/central-park-music.json: {song: mp3 in base64}.
Usage: tools/park_quartet.py FOLDER   (the folder holds the downloaded mp3 files; needs ffmpeg)"""
import base64, json, os, subprocess, sys, tempfile
SECS = 90
SONGS = {"study": "Study And Relax", "sidewalk": "Sidewalk Shade", "spring": "Shades of Spring", "backbay": "Backbay Lounge"}
SRC = sys.argv[1]; TMP = tempfile.mkdtemp()
DEST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "android", "assets", "world", "central-park-music.json")
out = {}
for key, title in SONGS.items():
    mp3 = os.path.join(TMP, key + ".mp3")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", os.path.join(SRC, title + ".mp3"), "-t", str(SECS), "-map", "0:a",
                    "-af", "loudnorm=I=-18:TP=-2,afade=t=in:d=0.5,afade=t=out:st=%d:d=4" % (SECS - 4),
                    "-ac", "1", "-ar", "32000", "-b:a", "48k", mp3], check=True)
    out[key] = base64.b64encode(open(mp3, "rb").read()).decode()
json.dump(out, open(DEST, "w"))
