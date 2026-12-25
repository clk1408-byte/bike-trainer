#!/usr/bin/env bash
# Tests the laptop page and all three rides in a real browser. Needs Chrome, Python 3 with playwright, numpy, scipy and shapely.
# test/run_web.sh [folder for the pictures]        CHROME=/path/to/chrome when it is somewhere else
set -euo pipefail
cd "$(dirname "$0")/.."; out=${1:-build-test/web}; mkdir -p "$out"
sh tools/build.sh > /dev/null; git diff --quiet -- docs android/assets/world || { echo "docs/ or the app's 3D page is older than its sources. Run tools/build.sh and commit."; git status --short | head; exit 1; }
python3 test/roads.py
python3 test/test_check_course.py | tail -1
for r in tools/rides/*.json; do python3 tools/ride_settings.py "$r"; done
for t in web_scan web_offline web_page web_look web_extras web_strava web_bolivia web_joints web_group web_cards web_sound web_limits; do echo "== $t"; python3 test/$t.py "$out"; done
echo "== web_update"; python3 test/web_update.py docs same
node test/steady.js tools/world_look.js
echo "All browser tests passed"
