#!/usr/bin/env python3
"""Looks for dead links: web addresses in the code and pages that no longer answer, and links between files here that point
to nothing. Only a clear "gone" (404, 410, or a site name that no longer exists) counts; a site that refuses a robot or is
slow is listed as not checked. Ends with 1 when something is dead, so GitHub says so. Changes nothing."""
import concurrent.futures
import os
import re
import socket
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request

TEXT = (".md", ".html", ".js", ".java", ".py", ".sh", ".ps1", ".xml", ".bat")
# made from other files here (checked at their source), or kept only for the record
SKIP = ("docs/", "android/assets/", "tools/old/", "test/", "tools/check_links.py")
# not pages anyone opens: our own machines, made-up examples, and addresses that only answer a program with the right question
NOT_PAGES = re.compile(r"localhost|127\.0\.0\.1|192\.168\.|\bexample\.|\.ts\.net|//[a-z]$|w3\.org|schemas\.android|strava\.com/(api|oauth)|topografix\.com/GPX/|raw\.githubusercontent\.com/.*/(apk/|server/?)$|\$|//clk1408-byte\.github\.io/?$|gpxrideworld\.com/strava-hook$")
URL = re.compile(r"https?://[^\s\"'`<>\[\]{}|\\^]+")


def files():
    out = subprocess.run(["git", "ls-files"], capture_output=True, text=True, check=True).stdout.split("\n")
    return [f for f in out if f.endswith(TEXT) and not f.startswith(SKIP)]


def addresses(text):
    """Whole addresses only: one that code goes on to add to (ends in = or /, or holds %s) is left out."""
    for m in URL.finditer(text):
        u, after = m.group().rstrip(".,;:!*"), text[m.end():m.end() + 1]
        while u.endswith(")") and u.count(")") > u.count("("): u = u[:-1].rstrip(".,;:!*")  # the bracket around it, not part of it
        if u.endswith(("=", "/", "-", "?", "&")) and after in "\"'`{": continue
        if after in "{" or "%s" in u or "%d" in u or "…" in u or NOT_PAGES.search(u) or "." not in urllib.parse.urlsplit(u).netloc: continue
        yield u


def ask(url):
    """"ok", "dead: why" or "unchecked: why"."""
    for method in ("HEAD", "GET"):
        r = urllib.request.Request(url, method=method, headers={"User-Agent": "link-check/1.0", "Accept": "*/*"})
        try:
            with urllib.request.urlopen(r, timeout=25): return "ok"
        except urllib.error.HTTPError as e:
            why = e.code
            if method == "GET": return ("dead: " if why in (404, 410) else "unchecked: ") + str(why)
        except (OSError, ValueError) as e:
            if isinstance(getattr(e, "reason", None), socket.gaierror): return "dead: no such site"
            why = type(e).__name__
    return "unchecked: " + str(why)


def main():
    found, broken = {}, []
    for f in files():
        with open(f, encoding="utf-8", errors="replace") as h: text = h.read()
        for u in addresses(text): found.setdefault(u, set()).add(f)
        if f.endswith(".md"):  # links from one file here to another
            for target in re.findall(r"\]\(([^)#?\s]+)", text):
                if not re.match(r"[a-z]+:", target) and not os.path.exists(os.path.join(os.path.dirname(f), target)):
                    broken.append("%s points to %s, which is not there" % (f, target))
    with concurrent.futures.ThreadPoolExecutor(8) as pool: answers = dict(zip(found, pool.map(ask, found)))
    dead = sorted(u for u, a in answers.items() if a.startswith("dead"))
    unsure = sorted(u for u, a in answers.items() if a.startswith("unchecked"))
    print("## Dead links\n%d addresses looked at.\n" % len(found))
    for line in broken: print("- " + line)
    for u in dead: print("- %s (%s), in %s" % (u, answers[u][6:], ", ".join(sorted(found[u]))))
    if not broken and not dead: print("None found.")
    if unsure:
        print("\n<details><summary>%d could not be checked</summary>\n" % len(unsure))
        for u in unsure: print("- %s (%s)" % (u, answers[u][11:]))
        print("\n</details>")
    return 1 if broken or dead else 0


if __name__ == "__main__":
    sys.exit(main())
