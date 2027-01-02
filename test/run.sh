#!/usr/bin/env bash
# Tests the plain-Java core on any computer with Java 8+ and Python 3.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf build-test && mkdir -p build-test
S=android/src/ca/clk/biketrainer
javac -source 8 -target 8 -nowarn -Xlint:-options -d build-test $S/Fec.java $S/Ble.java $S/Smart.java $S/Treadmill.java $S/Plan.java $S/Erg.java $S/World.java $S/Track.java $S/Ghost.java $S/Chaser.java $S/Ride.java $S/FitWriter.java $S/Roads.java test/*.java
java -cp build-test ca.clk.biketrainer.FecTest
java -cp build-test ca.clk.biketrainer.SmartTest
java -cp build-test ca.clk.biketrainer.RoadsTest
java -cp build-test ca.clk.biketrainer.CoreTest build-test/sample.fit
python3 -c "import fitdecode" 2>/dev/null || pip install -q --break-system-packages fitdecode
python3 test/check_fit.py build-test/sample.fit
python3 test/check_hills.py build-test/hills.fit
python3 tools/ride_versions.py
# the phone app keeps one ride and lists the others: every file is in one of the two, and none is over the website's 25 MB
rm -rf build-test/assets && cp -r android/assets build-test/assets && python3 android/pack_rides.py build-test/assets test
python3 -c "import sys; big=[l for l in open('build-test/assets/world/rides.txt') if len(l.split())==4 and int(l.split()[2])>25e6]; sys.exit(str(big) if big else 0)"
python3 test/server_test.py
python3 test/strava_test.py
java -cp build-test ca.clk.biketrainer.WebCross build-test
node test/web_core.js build-test
