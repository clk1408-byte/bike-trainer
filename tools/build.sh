#!/bin/sh
# Builds everything that is made from other files here: the 3D page for the app, then the laptop version in docs/.
# Needs only Python 3. The rides themselves (android/assets/world/<ride>*.json, .bin) come from tools/build_rides.sh.
set -e
cd "$(dirname "$0")/.."
python3 tools/make_world.py
python3 tools/make_about.py
python3 tools/make_web.py
