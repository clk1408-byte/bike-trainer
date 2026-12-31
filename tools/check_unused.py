#!/usr/bin/env python3
"""Looks for code that nothing seems to use: functions and constants whose name appears only where they are made, and files
no other file mentions. A simple count of names, so it can be wrong both ways: read each one before removing anything.
It only reports, and changes nothing."""
import collections
import os
import re
import subprocess

CODE = (".js", ".java", ".py", ".sh", ".ps1", ".html", ".xml", ".yml", ".css", ".json", ".md")
MADE = ("docs/", "android/assets/", "apk/", "tools/old/", "tools/rides/scenes/")  # built from other files, or kept for the record
# found by the system or by a name put together in code, so nothing writes their names out
BY_ITSELF = re.compile(r"^(\.github/|credits/|README|android/res/|server/courses\.json|tools/rides/[^/]+\.json|test/.*(Test|web_)|.*\.md$)")
# names the system calls
CALLED = re.compile(r"^(main|on[A-Z]\w*|do_[A-Z]+|log_message|shouldInterceptRequest|shouldOverrideUrlLoading|run|toString|equals|hashCode)$")
MADE_AS = [re.compile(p, re.M) for p in (
    r"\bfunction\s+([A-Za-z_]\w{2,})",                                  # JavaScript
    r"\b(?:const|let)\s+([A-Za-z_]\w{2,})\s*=",
    r"^\s*def\s+([A-Za-z_]\w{2,})",                                     # Python
    r"^\s*(?:(?:private|public|protected|static|final|synchronized)\s+)+[\w<>\[\], ]+?\s+([A-Za-z_]\w{2,})\s*\(",  # Java
)]


def main():
    all_files = subprocess.run(["git", "ls-files"], capture_output=True, text=True, check=True).stdout.split("\n")
    text = {}
    for f in all_files:
        if f.endswith(CODE) and not f.startswith(MADE):
            with open(f, encoding="utf-8", errors="replace") as h: text[f] = h.read()
    words = collections.Counter(w for t in text.values() for w in re.findall(r"[A-Za-z_]\w*", t))
    names = sorted({(f, m.group(1)) for f, t in text.items() if f.endswith((".js", ".java", ".py")) and not f.startswith("test/")
                    for p in MADE_AS for m in p.finditer(t) if words[m.group(1)] == 1 and not CALLED.match(m.group(1))})
    everything = "\n".join(text.values())
    lone = [f for f in all_files if f and not f.startswith(MADE) and not BY_ITSELF.match(f)
            and not any(re.search(r"(?<![\w-])%s(?![\w-])" % re.escape(n), "\n".join(t for g, t in text.items() if g != f) if n in text.get(f, "") else everything)
                        for n in (os.path.basename(f), os.path.splitext(os.path.basename(f))[0]))]
    print("## Code that looks unused\nA hint only: check each before removing it.\n")
    print("### Named but never used")
    print("\n".join("- `%s` in %s" % (n, f) for f, n in names) or "None found.")
    print("\n### Files nothing mentions")
    print("\n".join("- " + f for f in lone) or "None found.")


if __name__ == "__main__":
    main()
