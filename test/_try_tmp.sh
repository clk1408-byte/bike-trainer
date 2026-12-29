#!/usr/bin/env bash
set -uo pipefail
mkdir -p shots
A=ca.clk.biketrainer
eval "$(sed -n '/^shot()/,/^press()/p' test/screens.sh)"
adb install -r -g apk/BikeTrainer.apk; adb logcat -c
adb shell am start -n $A/.MainActivity; sleep 10
adb shell uiautomator dump /sdcard/u.xml > /dev/null 2>&1; adb shell cat /sdcard/u.xml | grep -q 'text="Later"' && tap Later
tap Set; adb shell input text 250; tap Save
tap "Choose a route"; sleep 30
adb shell input tap 540 1440; sleep 100
tap "Start ride"; sleep 4; shot a-box
tap Find; sleep 4; shot b-find
tap Cancel; sleep 3; shot c-box-again
tap "Try it without a trainer"; sleep 40; shot d-try-riding
press finish; sleep 8; shot e-finished
tap "Free ride"; tap Start; sleep 3; shot f-workout-box
tap "Try it without a trainer"; sleep 8; shot g-workout-live
echo "crashes: $(adb logcat -d -b crash | grep -c $A)" >> shots/result.txt
cat shots/result.txt
python3 -m pip install -q pillow >/dev/null 2>&1
for f in shots/*.png; do python3 -c 'import sys;from PIL import Image;i=Image.open(sys.argv[1]).convert("RGB");i.thumbnail((720,720));i.save("/tmp/s.jpg",quality=60)' "$f"; echo "PIC $(basename $f .png) $(base64 -w0 /tmp/s.jpg)"; done
