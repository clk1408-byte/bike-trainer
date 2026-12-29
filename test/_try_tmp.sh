#!/usr/bin/env bash
set -uo pipefail
mkdir -p shots
A=ca.clk.biketrainer
eval "$(sed -n '/^shot()/,/^press()/p' test/screens.sh)"
adb install -r -g apk/BikeTrainer.apk; adb logcat -c
adb shell am start -n $A/.MainActivity; sleep 8
tap Later
shot a-home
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
for f in shots/*.png; do convert "$f" -resize 360x800 -quality 60 /tmp/s.jpg; echo "PIC $(basename $f .png) $(base64 -w0 /tmp/s.jpg)"; done
