#!/bin/sh
# Every ride from its data, then the pages. Usage: tools/build_rides.sh <folder with the ride data> [ride ...]
set -e
D=$1; shift; cd "$(dirname "$0")/.."
[ $# -gt 0 ] || set -- $(cd tools/rides && ls *.json | sed 's/\.json$//')
for r in "$@"; do python3 tools/build_ride.py "$r" "$D"; done
python3 tools/ride_versions.py
sh tools/build.sh
