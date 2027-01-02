#!/usr/bin/env bash
# Rides that are downloaded when chosen, in a running emulator. The last app that carried every ride is installed, a ride is
# recorded and the FTP set, and the small app is installed over it: both must still be there. Then a ride is downloaded from
# the real addresses, ridden without internet, asked for without internet when it isn't there, and all of them fetched.
set -uo pipefail
cd "$(dirname "$0")/.."; mkdir -p shots; A=ca.clk.biketrainer; W=$(mktemp -d); bad=0
FULL=213c0f6b7f229b6ce22f9384bb6656ac262c1817  # version 2.0 as first built, with all the rides inside
say() { if [ "$1" = 0 ]; then echo "  ok    $2"; else echo "  WRONG $2"; bad=1; fi | tee -a shots/roads.txt; [ "$1" = 0 ] || bad=1; }
shot() { adb exec-out screencap -p > "shots/$1.png"; }
dump() { for i in 1 2 3 4 5; do adb shell rm -f /sdcard/u.xml; timeout 20 adb shell uiautomator dump /sdcard/u.xml > /dev/null 2>&1; adb shell cat /sdcard/u.xml 2>/dev/null | grep -q "hierarchy" && { adb shell cat /sdcard/u.xml; return 0; }; sleep 2; done; return 1; }
# Several looks: the road page's words only show up to the emulator some seconds after its first look. Not a pipe either:
# grep -q would cut it short, and pipefail call that a failure
has() { local i x; for i in 1 2 3 4 5; do x=$(dump); grep -qF "$1" <<< "$x" && return 0; sleep 3; done; return 1; }
texts() { echo "  on the screen:"; dump | grep -o ' text="[^"]\+"' | head -30; }
tap() { # a pattern for the whole text; scrolls down until found
  for i in 1 2 3 4 5 6 7 8 9 10; do
    P=$(dump | T="$1" python3 -c '
import os,re,sys
m=re.search(r"text=\"(?:%s)\"[^>]*?bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]\"" % os.environ["T"], sys.stdin.read(), re.I)
if m:
    a=list(map(int,m.groups())); print((a[0]+a[2])//2,(a[1]+a[3])//2)')
    [ -n "$P" ] && { adb shell input tap $P; sleep 2; return 0; }; adb shell input swipe 500 1700 500 900 300; sleep 1
  done; say 1 "found: $1"; shot roads-missing; dump | grep -o ' text="[^"]\+"' | head -30; return 1
}
open() { adb shell am force-stop $A; sleep 2; adb shell am start -n $A/.MainActivity --ez demo true > /dev/null; sleep 6; }
press() { adb shell am start -n $A/.MainActivity --es press $1 > /dev/null; sleep 2; }
world() { press world; sleep 30; adb shell input tap 540 1440; sleep ${1:-90}; }  # the first world in the list
roads() { adb shell "ls /data/data/$A/files/roads 2>/dev/null"; }
net() { adb shell cmd connectivity airplane-mode $1; sleep 8; }

git fetch -q --depth 1 origin $FULL || { say 1 "the old app's source can be fetched"; exit 1; }
git worktree add -q "$W/old" FETCH_HEAD
cp apk/BikeTrainer.apk "$W/keep.apk"; [ -f apk/version.json ] && cp apk/version.json "$W/keep.json"
. test/throwaway_key.sh
(cd "$W/old" && GITHUB_RUN_NUMBER=1 bash android/build.sh > "$W/build.txt" 2>&1) || { cat "$W/build.txt"; exit 1; }
cp "$W/old/apk/BikeTrainer.apk" "$W/full.apk"
GITHUB_RUN_NUMBER=2 bash android/build.sh > "$W/build.txt" 2>&1 || { cat "$W/build.txt"; exit 1; }
grep "Rides downloaded" "$W/build.txt"; cp apk/BikeTrainer.apk "$W/small.apk"
cp android/build/assets/world/rides.txt "$W/rides.txt"; cp "$W/keep.apk" apk/BikeTrainer.apk; [ -f "$W/keep.json" ] && cp "$W/keep.json" apk/version.json
echo "app with every ride: $(stat -c %s "$W/full.apk") bytes, app now: $(stat -c %s "$W/small.apk") bytes" | tee -a shots/roads.txt
[ $(stat -c %s "$W/small.apk") -lt 8000000 ]; say $? "the app is under 8 MB"
# both addresses really hold the files this app expects
for base in $(awk '$1=="from"{print $2}' "$W/rides.txt"); do
  n=0; all=0; while read -r ride f size sha; do [ "$ride" = from ] && continue; all=$((all+1))
    [ "$(curl -fsSL --max-time 120 "$base$f" | sha256sum | cut -d' ' -f1)" = "$sha" ] && n=$((n+1)); done < "$W/rides.txt"
  echo "  $base has $n of $all files as listed" | tee -a shots/roads.txt
  case $base in *githubusercontent*) [ $n = $all ]; say $? "GitHub has every file of this build";; esac
done

adb uninstall $A > /dev/null 2>&1; adb root > /dev/null; sleep 3
adb install -g "$W/full.apk" > /dev/null; open
tap Set; adb shell input text 243; tap Save
tap "Free ride"; tap Start; sleep 15; press finish; sleep 4; tap Done
rides=$(adb shell "ls /data/data/$A/files/rides | wc -l" | tr -d '\r'); [ "$rides" -ge 1 ]; say $? "a ride is recorded in the old app"
adb install -r -g "$W/small.apk" > /dev/null; say $? "the small app installs over it"
open; tap Settings; has "243 W"; say $? "the settings are still there"; open
[ "$(adb shell "ls /data/data/$A/files/rides | wc -l" | tr -d '\r')" = "$rides" ]; say $? "and so is the recorded ride"
[ -z "$(roads)" ]; say $? "no ride downloaded yet"
world; shot 40-ride-downloaded; roads | grep -q "^set-"; say $? "choosing a ride downloads it"
got=$(roads | grep -m1 "^set-"); echo "  downloaded: $got" | tee -a shots/roads.txt
net enable; open; world 60; shot 41-offline-kept
! has "has to be downloaded"; say $? "without internet the downloaded ride opens"
press start; sleep 30; shot 42-offline-ride; has "Pause"; say $? "and can be ridden"; press finish; sleep 4
adb shell am force-stop $A; adb shell "rm -r /data/data/$A/files/roads"
open; world 30; shot 43-offline-missing; has "has to be downloaded once" || { texts; false; }; say $? "without internet a ride that isn't there says so"
net disable; sleep 10; tap "Try again"; sleep 60; roads | grep -q "^set-"; say $? "try again downloads it"; shot 44-try-again
open; tap Settings; tap 'Download all rides [(][^"]*'
for i in $(seq 40); do has "All rides are on this phone" && break; sleep 5; done
has "All rides are on this phone"; say $? "download all rides"; shot 45-all-rides
[ "$(roads | grep -c '^set-')" = "$(awk '$1!="from"{print $1}' "$W/rides.txt" | sort -u | wc -l)" ]; say $? "every ride is noted as complete"
adb logcat -d -b crash | grep -q $A && { adb logcat -d -b crash | tail -40; say 1 "no crash"; }
adb uninstall $A > /dev/null; git worktree remove --force "$W/old"
exit $bad
