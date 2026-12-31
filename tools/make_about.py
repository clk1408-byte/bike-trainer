#!/usr/bin/env python3
"""The About page (about, privacy, deleting data, credits): tools/about/about.html with the list of recordings from
credits/sounds.md, so a new sound is credited by itself. The phone shows android/assets/about.html; make_web.py copies it to docs/."""
import html, os, re
R = os.path.dirname(os.path.abspath(__file__)) + "/../"
LIC = {"CC0": "CC0", "CC BY 3.0": '<a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>', "CC BY 4.0": '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>'}
rows = re.findall(r"^\| ([^|]+) \| \[(\d+)\]\((https://freesound\.org/s/\d+/)\) \| ([^|]+) \| ([^|]+) \|$", open(R + "credits/sounds.md", encoding="utf-8").read(), re.M)
assert rows, "no sounds found in credits/sounds.md"
items = "\n".join('<li>%s: <a href="%s">%s</a> by %s, %s</li>' % (html.escape(what.strip()), url, n, html.escape(by.strip()), LIC[lic.strip()]) for what, n, url, by, lic in rows)
page = open(R + "tools/about/about.html", encoding="utf-8").read()
assert page.count("<!--SOUNDS-->") == 1
open(R + "android/assets/about.html", "w", encoding="utf-8").write(page.replace("<!--SOUNDS-->", items))
