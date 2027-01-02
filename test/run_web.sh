#!/usr/bin/env bash
# Tests the laptop page and all three rides in a real browser. Needs Chrome, Python 3 with playwright, numpy, scipy and shapely.
# test/run_web.sh [folder for the pictures]        CHROME=/path/to/chrome when it is somewhere else
set -euo pipefail
cd "$(dirname "$0")/.."; out=${1:-build-test/web}; mkdir -p "$out"
sh tools/build.sh > /dev/null; git diff --quiet -- docs android/assets/world || { echo "docs/ or the app's 3D page is older than its sources. Run tools/build.sh and commit."; git status --short | head; exit 1; }
python3 test/roads.py
python3 test/test_check_course.py | tail -1
for r in tools/rides/*.json; do python3 tools/ride_settings.py "$r"; done
python3 -c "import fitdecode" 2>/dev/null || pip install -q --break-system-packages fitdecode
node test/steady.js tools/world_look.js
node test/web_badges.js
echo "== web_update"; python3 test/web_update.py docs same
for t in web_group web_scan web_offline web_page web_look web_extras web_strava web_bolivia web_dutch web_mallorca web_joints web_cards web_sound web_drafting web_places web_credits web_surprise web_rockies web_hills web_rival web_chaser web_signs web_company web_airfield web_circuit web_picker web_velodrome web_park web_move web_phone_rides web_limits web_settings web_pointer web_routes; do echo "== $t"; python3 test/$t.py "$out"; done
echo "== web_together"; python3 test/web_together.py "$out"
echo "== web_live"; python3 test/web_live.py "$out"
echo "== account"; python3 test/account_test.py
echo "== web_account"; python3 test/web_account.py "$out"
echo "== phone_record"; python3 test/phone_record.py
echo "== web_headers"; python3 test/web_headers.py "$out"
echo "All browser tests passed"
