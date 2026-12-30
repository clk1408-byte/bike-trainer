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
home; tap Settings; tap "Use my own Strava key instead"; s 01-own-key
tap "Send a problem report"; s 02-report 5; back; back; s 03-after-report 3
home; tap Set; adb shell input text 250; tap Save
tap "Choose a route"; s 04-picker 60; tap Back; s 05-picker-back 4
tap "Choose a route"; sleep 60; adb shell input tap 540 1440; s 06-world 90
tap Leaderboard; sleep 4; tap Close; s 07-board-closed 4
tap "Start ride"; s 08-box 4; tap Close
home; tap Running; tap "Choose a route"; sleep 60; adb shell input tap 540 1440; s 09-run-world 90
tap "Start run"; s 10-run-box 4; tap "Try it without a treadmill"; s 11-run-try 30
press finish; sleep 8; s 12-run-finished
tap "Free run"; tap Start; tap "Try it without a treadmill"; s 13-run-live 10; press finish; sleep 6
home; tap Cycling; tap "Free ride"; tap Start; tap "Try it without a trainer"; s 14-free-live 10
echo "crashes: $(adb logcat -d -b crash | grep -c $A)" >> shots/result.txt
cat shots/result.txt
python3 -m pip install -q pillow >/dev/null 2>&1
for f in shots/*.png; do python3 -c 'import sys;from PIL import Image;i=Image.open(sys.argv[1]).convert("RGB");i.thumbnail((640,640));i.save("/tmp/s.jpg",quality=55)' "$f"; echo "PIC $(basename $f .png) $(base64 -w0 /tmp/s.jpg)"; done
