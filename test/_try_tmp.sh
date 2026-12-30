#!/usr/bin/env bash
set -uo pipefail
mkdir -p shots
A=ca.clk.biketrainer
eval "$(sed -n '/^shot()/,/^press()/p' test/screens.sh)"
back() { adb shell input keyevent BACK; sleep 2; }
texts() { timeout 20 adb shell uiautomator dump /sdcard/u.xml > /dev/null 2>&1; echo "TEXTS $1: $(adb shell cat /sdcard/u.xml | grep -oE 'text="[^"]+"' | cut -c6- | tr '\n' ' ' | cut -c1-600)"; }
s() { sleep ${2:-1}; shot $1; texts $1; }
home() { adb shell am force-stop $A; adb shell am start -n $A/.MainActivity >/dev/null; sleep 6; adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb shell cat /sdcard/u.xml | grep -q 'text="Later"' && tap Later; }
adb install -r -g apk/BikeTrainer.apk; adb logcat -c
home; s 01-home
tap Set; s 02-ftp; tap Cancel
tap Find; s 03-find; tap Cancel; sleep 1; s 04-after-find
home; tap "Tempo 4 x 8 min"; s 05-workout; tap Back; s 06-back
home; tap Join; s 07-group; back; home
tap History; s 08-history; tap Back
home; tap Settings; s 09-settings; tap "Choose Rider"; s 10-rider; back
tap "Send a problem report"; s 11-report 3; back; back
home; tap Settings; tap "Connect Strava"; s 12-strava 6; back; back
home; tap Running; s 13-running
tap "Choose a route"; s 14-run-picker 30
adb shell input tap 540 1440; s 15-run-world 90
tap Options; s 16-options; tap Close; tap Leaderboard; s 17-board 5; tap Close
tap "Start run"; s 18-run-box 3; tap Close; tap Back; s 19-back-from-world 3
home; tap Cycling; tap "Choose a route"; sleep 30; tap Back; s 20-picker-back 3
echo "crashes: $(adb logcat -d -b crash | grep -c $A)" >> shots/result.txt
cat shots/result.txt
python3 -m pip install -q pillow >/dev/null 2>&1
for f in shots/*.png; do python3 -c 'import sys;from PIL import Image;i=Image.open(sys.argv[1]).convert("RGB");i.thumbnail((640,640));i.save("/tmp/s.jpg",quality=55)' "$f"; echo "PIC $(basename $f .png) $(base64 -w0 /tmp/s.jpg)"; done
