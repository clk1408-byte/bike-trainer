#!/usr/bin/env bash
# Drives the app in an emulator by tapping buttons by their text.
set -uo pipefail
mkdir -p shots
A=ca.clk.biketrainer
shot() { adb exec-out screencap -p > "shots/$1.png"; }
tap() { # text, exact match; scrolls down until found
  for i in 1 2 3 4 5 6 7 8; do
    timeout 20 adb shell uiautomator dump /sdcard/u.xml > /dev/null 2>&1
    P=$(adb shell cat /sdcard/u.xml | T="$1" python3 -c '
import os,re,sys
m=re.search(r"text=\"%s\"[^>]*?bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]\"" % re.escape(os.environ["T"]), sys.stdin.read())
if m:
    a=list(map(int,m.groups())); print((a[0]+a[2])//2,(a[1]+a[3])//2)')
    [ -n "$P" ] && { adb shell input tap $P; sleep 2; return 0; }
    adb shell input swipe 500 1700 500 900 300; sleep 1
  done
  echo "NOT FOUND: $1" | tee -a shots/result.txt; return 1
}
dump() { # the screen as it is now: an old dump is never read, and the moving road can need a few tries
  for i in 1 2 3 4 5; do
    adb shell rm -f /sdcard/u.xml; timeout 20 adb shell uiautomator dump /sdcard/u.xml > /dev/null 2>&1
    adb shell cat /sdcard/u.xml 2>/dev/null | grep -q "<hierarchy\|<?xml" && { adb shell cat /sdcard/u.xml; return 0; }
  done; echo "NO DUMP" >> shots/result.txt; return 1; }
see() { dump | grep -qiF "text=\"$1\""; } # without scrolling
choose() { # a button of a box: waits for it, and never swipes, which could close the box
  for i in 1 2 3 4 5; do
    P=$(dump | T="$1" python3 -c '
import os,re,sys
m=re.search(r"text=\"%s\"[^>]*?bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]\"" % re.escape(os.environ["T"]), sys.stdin.read(), re.I)
if m:
    a=list(map(int,m.groups())); print((a[0]+a[2])//2,(a[1]+a[3])//2)')
    [ -n "$P" ] && { adb shell input tap $P; sleep 2; return 0; }
    sleep 2
  done
  echo "NOT FOUND: $1" | tee -a shots/result.txt; return 1
}
expect() { see "$1" || echo "MISSING: $1 ($2)" | tee -a shots/result.txt; }
unwanted() { ! see "$1" || echo "UNWANTED: $1 ($2)" | tee -a shots/result.txt; }
back() { adb shell input keyevent 4; sleep 3; }
press() { adb shell am start -n $A/.MainActivity --es press $1 > /dev/null; sleep 1; }
adb install -r -g apk/BikeTrainer.apk
adb logcat -c
adb shell am start -n $A/.MainActivity --ez demo true; sleep 5
shot 1-home
adb shell input swipe 500 1700 500 700 600; sleep 2; shot 1b-home-lower; adb shell input swipe 500 700 500 2100 150; sleep 2   # the rest of the home screen
tap Settings; tap Change; adb shell input keyevent 123 67 67 67; adb shell input text 250; tap Save; tap Back
tap "Tempo 4 x 8 min"; shot 2-workout
tap Start; sleep 12; shot 3-warmup
press skip; sleep 14; press harder; sleep 3; shot 4-interval
press pause; sleep 2; shot 5-paused
press resume; sleep 6; press finish; sleep 3; shot 6-summary
tap Done; tap "FTP test 20 min"; shot 7-ftp
tap Start; for i in 1 2 3 4 5 6 7 8; do press skip; done; sleep 8; shot 8-free
press finish; sleep 3
tap Done; tap Settings; shot 9-settings
# Strava's own "Connect with Strava" button: scrolls until it is on the screen
for i in 1 2 3 4 5 6 7 8; do dump | grep -q 'content-desc="Connect with Strava"' && break; adb shell input swipe 500 1700 500 1100 400; sleep 1; done
dump | grep -q 'content-desc="Connect with Strava"' || echo "MISSING: Connect with Strava (Settings)" | tee -a shots/result.txt
shot 9b-settings-strava
tap Back; tap History; shot 10-history
tap Back; tap Join; shot 18-group
# Virtual ride. The emulator draws 3D in software, so give it time.
tap Back
press world; for i in 1 2 3; do shot 11-world-first-$i; done   # right after "Choose a route": the route list, never a second title
sleep 30; shot 11-world
adb shell input tap 540 1440; sleep 85; shot 11-world-chosen   # the first world in the list: nothing loads before this
press start; sleep 45; shot 12-world-ride
press end; sleep 25; shot 16-ask-again; press again; sleep 12; shot 17-again
# Back during a ride in a world asks, and never shows the plain numbers
back; shot 13-world-leave; expect "Leave the ride?" "back swipe"; unwanted "3D view" "back swipe"
back; unwanted "Leave the ride?" "back again keeps riding"
back; choose "Pause"; back; shot 13b-world-leave-paused; unwanted "Pause" "already paused"; choose "Back to the ride"
press resume; sleep 2
# Android closes the app's screen while you are away: coming back goes to the road
adb shell settings put global always_finish_activities 1; adb shell input keyevent 3; sleep 3
adb shell am start -n $A/.MainActivity --ez demo true; sleep 8; shot 13c-world-return; unwanted "3D view" "coming back"
adb shell settings put global always_finish_activities 0
press finish; sleep 4; shot 14-world-summary
# A workout seen in the 3D view
tap Done; tap "Tempo 4 x 8 min"; tap Start; sleep 5
press world; sleep 50; shot 15-world-erg
press finish; sleep 4; tap Done
# The app is killed in the middle of a virtual ride, and goes on at the same place
press world; sleep 30; adb shell input tap 540 1440; sleep 85; press start; sleep 40; shot 19-before-crash
adb shell am force-stop $A; sleep 2; adb shell am start -n $A/.MainActivity --ez demo true; sleep 5; shot 20-after-crash
tap Continue; sleep 75; shot 21-continued
press finish; sleep 4; tap Done; tap Settings
# "Try it", with the app opened normally: a world to choose, a practice ride on it, and nothing saved
adb shell am force-stop $A; sleep 2; adb shell am start -n $A/.MainActivity; sleep 6
tap "Choose a route"; sleep 30; choose "Try it without a trainer"; shot 22-try-choose
adb shell input tap 540 1440; sleep 100; shot 23-try-riding
back; shot 24-try-leave; expect "Leave the ride?" "Try it"; choose "Keep riding"
# "Try it" has its own Back button on the road: it asks too, and Leave goes to the worlds
press worlds; sleep 2; shot 24b-try-back-button; expect "Leave the ride?" "Try it Back button"; choose "Leave"; sleep 30; shot 24c-try-other-world
adb shell input tap 540 1440; sleep 100
press finish; sleep 6; shot 25-try-finished
# Start with no trainer: the connect box opens where you are, and offers Try it
tap "Free ride"; tap Start; sleep 3; shot 26-connect-box; tap Close
adb shell uiautomator dump /sdcard/u.xml > /dev/null 2>&1
adb logcat -d -b crash > shots/crash.txt
adb logcat -d | grep -iE "AndroidRuntime|FATAL|$A" | tail -80 > shots/log.txt
adb logcat -d | grep -iE "CONSOLE|WebGL" | tail -30 > shots/web.txt
if grep -qE "^(MISSING|UNWANTED|NOT FOUND: (Pause|Back to the ride|Keep riding|Leave)|NO DUMP)" shots/result.txt 2>/dev/null; then cat shots/result.txt; exit 1; fi
if grep -q "$A" shots/crash.txt; then echo "CRASHED" | tee -a shots/result.txt; cat shots/crash.txt; exit 1; fi
echo "No crash" | tee -a shots/result.txt
adb logcat -d | grep -F "chromium" | grep -iE "console|error" | tail -30 > shots/web.txt
