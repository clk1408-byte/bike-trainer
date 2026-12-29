#!/usr/bin/env bash
set -uo pipefail
mkdir -p shots
A=ca.clk.biketrainer
eval "$(sed -n '/^shot()/,/^press()/p' test/screens.sh)"
adb install -r -g apk/BikeTrainer.apk; adb logcat -c
adb shell am start -n $A/.MainActivity; sleep 8
tap Later
shot a-home
dump() { timeout 20 adb shell uiautomator dump /sdcard/u.xml > /dev/null 2>&1; echo "TEXTS $1: $(adb shell cat /sdcard/u.xml | grep -oE 'text="[^"]+"' | cut -c6- | tr '\n' ' ')"; }
dump home
tap "Try it"; sleep 40; shot b-choose
adb shell input tap 540 1440; sleep 110; shot c-riding
tap Back; sleep 30; shot d-back
adb shell input tap 540 1440; sleep 60; shot e-again
press numbers; sleep 4; shot f-numbers
press finish; sleep 8; shot g-finished
tap History; shot h-history
echo "crashes: $(adb logcat -d -b crash | grep -c $A)" >> shots/result.txt
adb logcat -d | grep -E "Route:|State:|FATAL|AndroidRuntime" | tail -20 >> shots/result.txt
cat shots/result.txt
python3 -m pip install -q pillow >/dev/null 2>&1
for f in shots/*.png; do python3 -c 'import sys;from PIL import Image;i=Image.open(sys.argv[1]).convert("RGB");i.thumbnail((720,720));i.save("/tmp/s.jpg",quality=60)' "$f"; echo "PIC $(basename $f .png) $(base64 -w0 /tmp/s.jpg)"; done
