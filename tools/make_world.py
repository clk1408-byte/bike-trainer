#!/usr/bin/env python3
"""Puts the 3D page together: tools/world_page.html with the style sheet and the parts it names, in that order.
Usage: tools/make_world.py   ->  android/assets/world/index.html          (tools/build.sh builds this and the laptop page)
A line "/*@ world_look.js */" becomes that file. Nothing else is changed on the way, so what you read in the parts is what runs."""
import os, re
H = os.path.dirname(os.path.abspath(__file__)) + "/"; rd = lambda f: open(H + f, encoding="utf-8").read(); used = []
def part(m): used.append(m[1]); return rd(m[1])
s = re.sub(r"/\*@ ([\w.]+) \*/\n?(?=/\*@|</)", part, rd("world_page.html"))
left = {f for f in os.listdir(H) if re.fullmatch(r"world_\w+\.(js|css)", f)} - set(used); assert not left and "/*@" not in s, "not in the page: %s" % sorted(left)
assert "http" not in re.sub(r"https://www\.openstreetmap\.org/copyright", "", s), "the page must work without internet"
open(H + "../android/assets/world/index.html", "w", encoding="utf-8").write(s); print("World page:", len(s) // 1024, "KB from", len(used), "parts")
