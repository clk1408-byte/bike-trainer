#!/bin/sh
# All three rides from their scan folders, then the joined roads. Usage: tools/build_rides.sh <folder with the scans> <folder with the photo notes>
# (Champlain and Frank Kenny Road are packed with pack_scan.py and pack_farm_scan.py; see the top of each file.)
S=$1; N=$2; cd "$(dirname "$0")/.."
python3 tools/pack_race_scan.py $S/tr2/tremblant $S/add2/tremblant $S/old/tremblant.json $S/old/tremblant-map.json $N/tremblant-notes.json $S/tr2/tremblant/course.json
python3 tools/pave.py tremblant $S/add2/tremblant/sides.json $S/sc/tremblant/tremblant
